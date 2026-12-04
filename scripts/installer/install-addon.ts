/**
 * Installeur Windows de l'addon ForeverGuildExport, compile en .exe par scripts/installer/build.ts.
 * Trouve le dossier de WoW Forever (Battle.net, dossiers habituels, sinon le demande),
 * puis installe ou met a jour l'addon, embarque dans l'exe (addon-files.gen.ts, genere au build).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { ADDON_FILES, ADDON_NAME, ADDON_VERSION } from './addon-files.gen'

const c = { gold: '\x1b[33m', green: '\x1b[32m', red: '\x1b[31m', dim: '\x1b[2m', bold: '\x1b[1m', off: '\x1b[0m' }
const say = (m = '') => console.log(m)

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

function installedVersion(addonDir: string): string | null {
  try { return readFileSync(join(addonDir, `${ADDON_NAME}.toc`), 'utf8').match(/^## Version:\s*(.+)$/m)?.[1]?.trim() ?? '?' } catch { return null }
}

function gameRunning(): boolean {
  // Le client Forever tourne sous Wow.exe (dans _forever_)
  try { return /^wow\.exe\s/im.test(Bun.spawnSync(['tasklist', '/FI', 'IMAGENAME eq Wow.exe', '/NH']).stdout.toString()) } catch { return false }
}

function install(forever: string) {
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
  return { target, before, count: readdirSync(target).length }
}

function main() {
  say(`${c.bold}${c.gold}Forever Guild Export ${ADDON_VERSION}${c.off} — installation de l'addon de la guilde`)
  say()
  const forever = findForever() ?? askForever()
  if (!forever) { say(`${c.red}Installation annulée : dossier du jeu introuvable.${c.off}`); return false }
  say(`Jeu trouvé : ${c.dim}${forever}${c.off}`)

  const { target, before, count } = install(forever)
  say()
  if (before === ADDON_VERSION) say(`${c.green}✔ Addon réinstallé${c.off} (version ${ADDON_VERSION}, ${count} fichiers)`)
  else if (before) say(`${c.green}✔ Addon mis à jour${c.off} : ${before} → ${ADDON_VERSION}`)
  else say(`${c.green}✔ Addon installé${c.off} (version ${ADDON_VERSION})`)
  say(`${c.dim}${target}${c.off}`)
  say()
  if (gameRunning()) say(`${c.gold}Le jeu est ouvert : relance-le complètement pour charger l'addon${before ? ' (ou /reload si seule une petite mise à jour)' : ''}.${c.off}`)
  else say('Lance le jeu : l\'addon est actif dès la connexion, il n\'y a rien d\'autre à faire.')
  say(`${c.dim}Vérifier en jeu : /fge${c.off}`)
  return true
}

let ok = false
try { ok = main() } catch (e) {
  say(`${c.red}Erreur : ${(e as Error).message}${c.off}`)
  if ((e as NodeJS.ErrnoException).code === 'EPERM' || (e as NodeJS.ErrnoException).code === 'EACCES') {
    say('Windows refuse l\'écriture : relance l\'installeur avec un clic droit > Exécuter en tant qu\'administrateur.')
  }
}
say()
prompt('Appuie sur Entrée pour fermer.')
process.exit(ok ? 0 : 1)
