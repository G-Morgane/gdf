/**
 * Construit les installeurs de l'addon ForeverGuildExport, dans dist/ :
 *  - Installer-ForeverGuildExport.exe et .ps1 : version membres, a partager. Installe ou met a jour l'addon
 *    (embarque) dans WoW Forever, sans envoi ni jeton : l'addon partage les infos du joueur avec la guilde en jeu.
 *  - Officier-ForeverGuildExport.ps1 : addon + envoi automatique au site, pour un ou deux postes d'officier
 *    qui recoivent les infos de toute la guilde. Contient le jeton : a ne pas partager.
 * Usage : bun run addon:installer   (a relancer a chaque changement de l'addon)
 * Lit dans .env : ADDON_UPLOAD_TOKEN (le meme que sur Vercel) et, si besoin, INSTALLER_SITE_URL.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const ADDON = 'ForeverGuildExport'
const SRC = join(ROOT, 'addon', ADDON)
const DIST = join(ROOT, 'dist')

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})
const files = Object.fromEntries(walk(SRC).map(p => [relative(SRC, p).replaceAll('\\', '/'), readFileSync(p).toString('base64')]))
const token = process.env.ADDON_UPLOAD_TOKEN?.trim() ?? ''
const tokenOk = token.length >= 24 && !/change|exemple|example/i.test(token)
const siteUrl = (process.env.INSTALLER_SITE_URL ?? 'https://gdf-ashy.vercel.app').replace(/\/$/, '')
const version = readFileSync(join(SRC, `${ADDON}.toc`), 'utf8').match(/^## Version:\s*(.+)$/m)?.[1]?.trim() ?? '?'
mkdirSync(DIST, { recursive: true })

// Exe : version membres, sans jeton
writeFileSync(join(import.meta.dir, 'addon-files.gen.ts'), `// Genere par scripts/installer/build.ts : ne pas modifier
export const ADDON_NAME = ${JSON.stringify(ADDON)}
export const ADDON_VERSION = ${JSON.stringify(version)}
export const UPLOAD_URL = ${JSON.stringify(siteUrl)}
export const UPLOAD_TOKEN = ''
export const ADDON_FILES: Record<string, string> = ${JSON.stringify(files, null, 2)}
`)

// Scripts PowerShell : pour les PC ou le Controle intelligent des applications bloque l'exe non signe.
// UTF-8 avec BOM et fins de ligne Windows, sinon Windows PowerShell 5.1 abime les accents.
const template = readFileSync(join(import.meta.dir, 'install-addon.ps1'), 'utf8').replace(/\r\n/g, '\n')
const fileLines = Object.entries(files).map(([rel, b64]) => `  '${rel}' = '${b64}'`).join('\n')
function writeScript(name: string, uploadToken: string) {
  const values: Record<string, string> = { __ADDON_VERSION__: version, __UPLOAD_URL__: siteUrl, __UPLOAD_TOKEN__: uploadToken }
  const script = template
    .replace('  # __ADDON_FILES__', () => fileLines)
    .replace(/__(ADDON_VERSION|UPLOAD_URL|UPLOAD_TOKEN)__/g, m => values[m]!.replaceAll('\'', '\'\''))
  const out = join(DIST, name)
  try {
    writeFileSync(out, '﻿' + script.replace(/\n/g, '\r\n'))
  } catch (e) {
    // Ex. antivirus qui garde bloque l'emplacement d'un ancien fichier mis en quarantaine
    console.error(`Impossible d'ecrire ${out} (${(e as NodeJS.ErrnoException).code}) : verifier la quarantaine de l'antivirus`)
    return null
  }
  return out
}
const members = writeScript(`Installer-${ADDON}.ps1`, '')
const officer = tokenOk ? writeScript(`Officier-${ADDON}.ps1`, token) : null

const exe = join(DIST, `Installer-${ADDON}.exe`)
const proc = Bun.spawnSync([process.execPath, 'build', join(import.meta.dir, 'install-addon.ts'),
  '--compile', '--target=bun-windows-x64', '--minify', '--outfile', exe], { stdout: 'inherit', stderr: 'inherit' })
if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)

console.log(`\n${Object.keys(files).length} fichiers de l'addon ${version} embarques`)
console.log(`Membres (a partager) :\n-> ${exe}${members ? `\n-> ${members}` : ''}`)
if (officer) console.log(`Officier (envoi vers ${siteUrl}, contient le jeton : ne pas partager) :\n-> ${officer}`)
else if (tokenOk) console.log('Pas de version officier : le fichier n\'a pas pu etre ecrit (voir plus haut)')
else console.log('Pas de version officier : ADDON_UPLOAD_TOKEN manquant ou provisoire dans .env (le meme que sur Vercel)')
