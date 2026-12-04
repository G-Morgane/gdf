/**
 * Exe Windows de la guilde, compile par scripts/installer/build.ts (addon et adresse du site embarques).
 *
 *  - Sans argument (double-clic) : trouve WoW Forever, installe ou met a jour l'addon ForeverGuildExport.
 *    Si un jeton d'envoi est embarque (pas dans la version membres, voir build.ts), installe aussi l'envoi
 *    automatique : copie de l'exe dans %LOCALAPPDATA%\ForeverGuildExport, lance discretement a l'ouverture
 *    de session Windows (cle Run de l'utilisateur, sans fenetre).
 *  - --sync : l'envoi automatique. Surveille le fichier de l'addon de chaque compte WoW et l'envoie au site
 *    des que le jeu le reecrit (/reload, deconnexion) ; nouvel essai toutes les 10 min en cas d'echec.
 *  - --once : un seul envoi des fichiers modifies, puis s'arrete (tests).
 *  - --desinstaller : arrete et retire l'envoi automatique (l'addon reste installe).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, appendFileSync, watchFile } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { readSavedVariables, toPayload } from '../lib/savedVariables.mjs'
import { ADDON_FILES, ADDON_NAME, ADDON_VERSION, UPLOAD_TOKEN, UPLOAD_URL } from './addon-files.gen'

const c = { gold: '\x1b[33m', green: '\x1b[32m', red: '\x1b[31m', dim: '\x1b[2m', bold: '\x1b[1m', off: '\x1b[0m' }
const say = (m = '') => console.log(m)

// Envoi automatique : emplacement, demarrage avec Windows
const DATA = join(process.env.LOCALAPPDATA ?? join(process.env.USERPROFILE ?? 'C:\\', 'AppData', 'Local'), ADDON_NAME)
const SYNC_NAME = 'gdf-sync.exe'
const SYNC_EXE = join(DATA, SYNC_NAME)
const LAUNCHER = join(DATA, 'lancer.vbs')
const CONFIG = join(DATA, 'config.json')
const STATE = join(DATA, 'envois.json')
const LOG = join(DATA, 'journal.txt')
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const RUN_VALUE = 'GDF ForeverGuildExport'

// ---------- Dossier du jeu ----------

/** Dossier _forever_ a partir de ce que la personne colle : racine WoW, _forever_, Interface ou AddOns. */
function toForeverDir(input: string): string | null {
  let p = resolve(input.trim().replace(/^"|"$/g, ''))
  for (let i = 0; i < 4; i++) {
    if (/[\\/]_forever_$/i.test(p) && existsSync(p)) return p
    if (existsSync(join(p, '_forever_'))) return join(p, '_forever_')
    const up = dirname(p)
    if (up === p) break
    p = up
  }
  return null
}

/** Dossiers d'installation connus de Battle.net (product.db contient les chemins en clair). */
function battleNetDirs(): string[] {
  const db = join(process.env.ProgramData ?? 'C:\\ProgramData', 'Battle.net', 'Agent', 'product.db')
  try {
    const text = new TextDecoder('latin1').decode(readFileSync(db))
    return [...new Set(text.match(/[A-Za-z]:[\\/][^\x00-\x1f"]{3,200}/g) ?? [])].filter(p => /world of warcraft/i.test(p))
  } catch { return [] }
}

function commonDirs(): string[] {
  const out: string[] = []
  for (const drive of 'CDEFGH') {
    for (const base of ['Program Files (x86)', 'Program Files', '', 'Games', 'Jeux', 'Blizzard', 'Battle.net']) {
      out.push(join(`${drive}:\\`, base, 'World of Warcraft'))
    }
  }
  return out
}

function findForever(): string | null {
  for (const dir of [...battleNetDirs(), ...commonDirs()]) {
    const f = toForeverDir(dir)
    if (f) return f
  }
  return null
}

function askForever(): string | null {
  say(`${c.gold}Je n'ai pas trouvé World of Warcraft Forever tout seul.${c.off}`)
  say('Colle le chemin du dossier du jeu (par exemple D:\\Jeux\\World of Warcraft), puis Entrée.')
  for (let i = 0; i < 3; i++) {
    const answer = prompt('Dossier du jeu :')
    if (!answer) return null
    const f = toForeverDir(answer)
    if (f) return f
    say(`${c.red}Pas de dossier _forever_ dans « ${answer} ». Réessaie.${c.off}`)
  }
  return null
}

// ---------- Addon ----------

function installedVersion(addonDir: string): string | null {
  try { return readFileSync(join(addonDir, `${ADDON_NAME}.toc`), 'utf8').match(/^## Version:\s*(.+)$/m)?.[1]?.trim() ?? '?' } catch { return null }
}

function gameRunning(): boolean {
  // Le client Forever tourne sous Wow.exe (dans _forever_)
  try { return /^wow\.exe\s/im.test(Bun.spawnSync(['tasklist', '/FI', 'IMAGENAME eq Wow.exe', '/NH']).stdout.toString()) } catch { return false }
}

function installAddon(forever: string) {
  const addons = join(forever, 'Interface', 'AddOns')
  const target = join(addons, ADDON_NAME)
  const before = installedVersion(target)
  mkdirSync(addons, { recursive: true })
  // Remplace le dossier : pas de vieux fichiers qui trainent d'une version precedente
  if (existsSync(target) && statSync(target).isDirectory()) rmSync(target, { recursive: true, force: true })
  for (const [rel, b64] of Object.entries(ADDON_FILES)) {
    const file = join(target, rel)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, Buffer.from(b64, 'base64'))
  }
  return { target, before }
}

// ---------- Envoi automatique : installation ----------

const reg = (...args: string[]) => Bun.spawnSync(['reg', ...args], { stdout: 'pipe', stderr: 'pipe' })

function stopSync() {
  Bun.spawnSync(['taskkill', '/IM', SYNC_NAME, '/F'], { stdout: 'pipe', stderr: 'pipe' })
}

function installSync(forever: string) {
  stopSync()
  mkdirSync(DATA, { recursive: true })
  if (resolve(process.execPath).toLowerCase() !== SYNC_EXE.toLowerCase()) {
    // L'ancien exe vient d'etre arrete : Windows peut garder le fichier verrouille un court instant
    for (let i = 0; ; i++) {
      try { copyFileSync(process.execPath, SYNC_EXE); break } catch (e) { if (i >= 10) throw e; Bun.sleepSync(300) }
    }
  }
  writeFileSync(CONFIG, JSON.stringify({ forever }, null, 2))
  // wscript lance l'exe sans fenetre de console
  writeFileSync(LAUNCHER, `CreateObject("WScript.Shell").Run """${SYNC_EXE}"" --sync", 0, False\r\n`)
  const r = reg('add', RUN_KEY, '/v', RUN_VALUE, '/t', 'REG_SZ', '/d', `wscript.exe "${LAUNCHER}"`, '/f')
  if (r.exitCode !== 0) throw new Error(`Démarrage automatique non enregistré : ${r.stderr.toString().trim()}`)
  Bun.spawn(['wscript.exe', LAUNCHER], { stdout: 'ignore', stderr: 'ignore' }).unref()
}

function uninstallSync() {
  stopSync()
  reg('delete', RUN_KEY, '/v', RUN_VALUE, '/f')
  Bun.sleepSync(500)
  rmSync(DATA, { recursive: true, force: true })
}

// ---------- Envoi automatique : surveillance ----------

function log(...m: unknown[]) {
  const line = `${new Date().toLocaleString('fr-FR')} ${m.join(' ')}\n`
  try {
    if (existsSync(LOG) && statSync(LOG).size > 1_000_000) writeFileSync(LOG, '')
    appendFileSync(LOG, line)
  } catch {}
  if (process.stdout.isTTY) process.stdout.write(line)
}

function savedVariablesFiles(forever: string): string[] {
  const accounts = join(forever, 'WTF', 'Account')
  if (!existsSync(accounts)) return []
  return readdirSync(accounts)
    .map(a => join(accounts, a, 'SavedVariables', `${ADDON_NAME}.lua`))
    .filter(f => existsSync(dirname(f)))
}

function syncLoop(once: boolean) {
  mkdirSync(DATA, { recursive: true })
  let forever: string | null = null
  try { forever = JSON.parse(readFileSync(CONFIG, 'utf8')).forever } catch {}
  forever ??= findForever()
  if (!forever) { log('Dossier du jeu inconnu : relance l\'installeur.'); process.exit(1) }

  // Une seule surveillance a la fois (ouverture de session + relance de l'installeur)
  if (!once) {
    const running = Bun.spawnSync(['tasklist', '/FI', `IMAGENAME eq ${SYNC_NAME}`, '/NH']).stdout.toString()
    if ((running.match(new RegExp(SYNC_NAME.replace('.', '\\.'), 'gi')) ?? []).length > 1) process.exit(0)
  }

  let sent: Record<string, number> = {}
  try { sent = JSON.parse(readFileSync(STATE, 'utf8')) } catch {}
  const busy = new Set<string>()

  async function upload(file: string) {
    if (busy.has(file) || !existsSync(file)) return
    const mtime = statSync(file).mtimeMs
    if (sent[file] === mtime) return
    busy.add(file)
    try {
      const db = readSavedVariables(file)
      if (!db) { log('Pas encore de données de l\'addon dans', file); return }
      const res = await fetch(`${UPLOAD_URL}/api/addon/upload`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'authorization': `Bearer ${UPLOAD_TOKEN}` },
        body: JSON.stringify(toPayload(db)),
        signal: AbortSignal.timeout(60_000)
      })
      const text = await res.text()
      if (!res.ok) { log(`Envoi refusé (${res.status}) :`, text.slice(0, 200)); return }
      sent[file] = mtime
      writeFileSync(STATE, JSON.stringify(sent, null, 2))
      let r: any = {}
      try { r = JSON.parse(text) } catch {}
      log(`Envoyé : ${r.roster ?? '?'} membres du roster, ${r.characters ?? '?'} perso(s), ${r.members ?? '?'} stuff(s) de membres, ${r.loot?.created ?? 0} butin(s)`)
    } catch (e) {
      // Pas de reseau, site indisponible, fichier en cours d'ecriture : on reessaie au prochain passage
      log('Échec de l\'envoi :', (e as Error).message)
    } finally { busy.delete(file) }
  }

  let files = savedVariablesFiles(forever)
  const watched = new Set<string>()
  const watchAll = () => {
    for (const f of files) {
      if (watched.has(f)) continue
      watched.add(f)
      // Le jeu ecrit le fichier d'un bloc au /reload ou a la deconnexion : on laisse 3 s avant de lire
      watchFile(f, { interval: 5000 }, () => setTimeout(() => upload(f), 3000))
    }
  }

  return (async () => {
    for (const f of files) await upload(f)
    if (once) return
    log(`Surveillance de ${files.length} compte(s) dans ${forever}`)
    watchAll()
    // Filet de securite et nouveaux comptes : toutes les 10 min
    setInterval(() => {
      files = savedVariablesFiles(forever!)
      watchAll()
      files.forEach(upload)
    }, 10 * 60 * 1000)
  })()
}

// ---------- Installation interactive ----------

function main() {
  say(`${c.bold}${c.gold}Forever Guild Export ${ADDON_VERSION}${c.off} — addon de la guilde et envoi automatique au site`)
  say()
  const forever = findForever() ?? askForever()
  if (!forever) { say(`${c.red}Installation annulée : dossier du jeu introuvable.${c.off}`); return false }
  say(`Jeu trouvé : ${c.dim}${forever}${c.off}`)

  const { target, before } = installAddon(forever)
  say()
  if (before === ADDON_VERSION) say(`${c.green}✔ Addon réinstallé${c.off} (version ${ADDON_VERSION})`)
  else if (before) say(`${c.green}✔ Addon mis à jour${c.off} : ${before} → ${ADDON_VERSION}`)
  else say(`${c.green}✔ Addon installé${c.off} (version ${ADDON_VERSION})`)
  say(`${c.dim}${target}${c.off}`)

  if (UPLOAD_TOKEN) {
    installSync(forever)
    say(`${c.green}✔ Envoi automatique au site activé${c.off} ${c.dim}(${UPLOAD_URL})${c.off}`)
    say(`${c.dim}Il démarre avec Windows, sans fenêtre, et envoie tes infos à chaque /reload ou déconnexion.${c.off}`)
    say(`${c.dim}Journal : ${LOG}${c.off}`)
  } else {
    // Version membres : l'addon partage les infos en jeu, un officier les envoie au site pour toute la guilde
    say(`${c.dim}L'addon partage tes infos (stuff, talents, métiers) avec la guilde en jeu : rien d'autre à installer.${c.off}`)
  }
  say()
  if (gameRunning()) say(`${c.gold}Le jeu est ouvert : relance-le complètement pour charger l'addon${before ? ' (ou /reload si seule une petite mise à jour)' : ''}.${c.off}`)
  else say('Lance le jeu : tout se fait tout seul, il n\'y a rien d\'autre à faire.')
  return true
}

function uninstall() {
  uninstallSync()
  say(`${c.green}✔ Envoi automatique arrêté et retiré.${c.off} L'addon reste installé dans le jeu (à supprimer de Interface\\AddOns si besoin).`)
  return true
}

const args = process.argv.slice(2)
if ((args.includes('--sync') || args.includes('--once')) && !UPLOAD_TOKEN) {
  say('Cette version installe seulement l\'addon : l\'envoi au site se fait depuis le poste d\'un officier.')
  process.exit(1)
} else if (args.includes('--sync') || args.includes('--once')) {
  await syncLoop(args.includes('--once'))
  if (args.includes('--once')) process.exit(0)
} else {
  let ok = false
  try { ok = args.includes('--desinstaller') ? uninstall() : main() } catch (e) {
    say(`${c.red}Erreur : ${(e as Error).message}${c.off}`)
    if (['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) {
      say('Windows refuse l\'écriture : ferme le jeu, puis relance l\'installeur (clic droit > Exécuter en tant qu\'administrateur si ça persiste).')
    }
  }
  say()
  prompt('Appuie sur Entrée pour fermer.')
  process.exit(ok ? 0 : 1)
}
