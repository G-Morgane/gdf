/**
 * Uploader automatique : surveille le fichier SavedVariables de l'addon ForeverGuildExport et
 * l'importe directement dans la base (DATABASE_URL, Supabase en prod) des que le jeu le reecrit
 * (deconnexion, /reload). Aucun serveur Nuxt necessaire.
 *
 * Usage : bun scripts/addon-sync.ts [--once] [fichier SavedVariables...]
 * Sans fichier : tous les comptes de WOW_DIR (par defaut /Applications/World of Warcraft/_forever_).
 * Lance au demarrage du Mac par scripts/install-addon-sync.sh (launchd).
 */
import { existsSync, readdirSync, statSync, watchFile } from 'node:fs'
import { join } from 'node:path'
import { readSavedVariables, toPayload } from './lib/savedVariables.mjs'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) { console.error('DATABASE_URL manquant'); process.exit(1) }

// Le code d'import vient du serveur Nitro, qui compte sur des auto-imports : on les fournit ici
const g = globalThis as Record<string, unknown>
g.useRuntimeConfig = () => ({ databaseUrl })
const dbModule = await import('../server/utils/db')
g.useDb = dbModule.useDb
g.schema = dbModule.schema
const { ingestAddonPayload } = await import('../server/utils/addonIngest')

const WOW_DIR = process.env.WOW_DIR ?? '/Applications/World of Warcraft/_forever_'
const args = process.argv.slice(2)
const once = args.includes('--once')
const log = (...m: unknown[]) => console.log(new Date().toLocaleString('fr-FR'), ...m)

function defaultFiles() {
  const accounts = join(WOW_DIR, 'WTF', 'Account')
  if (!existsSync(accounts)) return []
  return readdirSync(accounts)
    .map(a => join(accounts, a, 'SavedVariables', 'ForeverGuildExport.lua'))
    .filter(f => existsSync(join(f, '..')))
}

const files = args.filter(a => !a.startsWith('--'))
const targets = files.length ? files : defaultFiles()
if (!targets.length) { console.error(`Aucun dossier de compte trouve dans ${WOW_DIR}/WTF/Account`); process.exit(1) }

const synced = new Map<string, number>() // fichier -> mtime importe
const running = new Set<string>()

async function sync(file: string) {
  if (running.has(file) || !existsSync(file)) return
  const mtime = statSync(file).mtimeMs
  if (synced.get(file) === mtime) return
  running.add(file)
  try {
    const db = readSavedVariables(file)
    if (!db) { log('Pas de donnees ForeverGuildExport dans', file); return }
    const r = await ingestAddonPayload(toPayload(db))
    synced.set(file, mtime)
    log(`Importe : ${r.roster} membres du roster, ${r.characters} perso(s), ${r.members} stuff(s) de membres, ${r.loot.created} butin(s) a valider`)
  } catch (e) {
    // On reessaie au prochain passage (base injoignable, fichier en cours d'ecriture...)
    // Drizzle enveloppe l'erreur Postgres (« Failed query: ... ») : la cause utile est dans e.cause
    const err = e instanceof Error ? ((e.cause as Error | undefined)?.message ?? e.message) : String(e)
    log('Echec de l\'import :', err.split('\n')[0])
  } finally { running.delete(file) }
}

for (const f of targets) await sync(f)
if (once) process.exit(0)

log('Surveillance de', targets.join(', '))
for (const f of targets) {
  // Le jeu ecrit le fichier d'un bloc a la deconnexion ou au /reload : on laisse 3 s avant de lire
  watchFile(f, { interval: 5000 }, () => setTimeout(() => sync(f), 3000))
}
// Filet de securite : nouvel essai toutes les 10 min (base injoignable au moment de l'ecriture)
setInterval(() => targets.forEach(sync), 10 * 60 * 1000)
