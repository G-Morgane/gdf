/**
 * Construit dist/Installer-ForeverGuildExport.exe : un seul fichier a partager, sans rien a installer,
 * qui installe ou met a jour l'addon (embarque) dans WoW Forever.
 * Usage : bun run addon:installer   (a relancer a chaque changement de l'addon)
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const ADDON = 'ForeverGuildExport'
const SRC = join(ROOT, 'addon', ADDON)

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})
const files = Object.fromEntries(walk(SRC).map(p => [relative(SRC, p).replaceAll('\\', '/'), readFileSync(p).toString('base64')]))
const version = readFileSync(join(SRC, `${ADDON}.toc`), 'utf8').match(/^## Version:\s*(.+)$/m)?.[1]?.trim() ?? '?'

writeFileSync(join(import.meta.dir, 'addon-files.gen.ts'), `// Genere par scripts/installer/build.ts : ne pas modifier
export const ADDON_NAME = ${JSON.stringify(ADDON)}
export const ADDON_VERSION = ${JSON.stringify(version)}
export const ADDON_FILES: Record<string, string> = ${JSON.stringify(files, null, 2)}
`)

const out = join(ROOT, 'dist', `Installer-${ADDON}.exe`)
const proc = Bun.spawnSync([process.execPath, 'build', join(import.meta.dir, 'install-addon.ts'),
  '--compile', '--target=bun-windows-x64', '--minify', '--outfile', out], { stdout: 'inherit', stderr: 'inherit' })
if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)
console.log(`\n${Object.keys(files).length} fichiers de l'addon ${version} embarques -> ${out}`)
