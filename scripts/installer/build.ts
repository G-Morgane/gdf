/**
 * Construit dist/Installer-ForeverGuildExport.exe : un seul fichier a partager, sans rien a installer,
 * qui installe ou met a jour l'addon (embarque) dans WoW Forever et active l'envoi automatique au site.
 * Usage : bun run addon:installer   (a relancer a chaque changement de l'addon)
 * Lit dans .env : ADDON_UPLOAD_TOKEN (le meme que sur Vercel) et, si besoin, INSTALLER_SITE_URL.
 * Le jeton est embarque dans l'exe : quelqu'un de motive peut l'en extraire. S'il fuit, en changer
 * sur Vercel et dans .env, puis repartager un nouvel exe.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const ADDON = 'ForeverGuildExport'
const SRC = join(ROOT, 'addon', ADDON)

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})
const files = Object.fromEntries(walk(SRC).map(p => [relative(SRC, p).replaceAll('\\', '/'), readFileSync(p).toString('base64')]))
const token = process.env.ADDON_UPLOAD_TOKEN
if (!token || token.length < 24 || /change|exemple|example/i.test(token)) {
  console.error('ADDON_UPLOAD_TOKEN manquant ou provisoire dans .env : mets-y un vrai jeton (le meme que sur Vercel)')
  process.exit(1)
}
const siteUrl = (process.env.INSTALLER_SITE_URL ?? 'https://gdf-ashy.vercel.app').replace(/\/$/, '')
const version = readFileSync(join(SRC, `${ADDON}.toc`), 'utf8').match(/^## Version:\s*(.+)$/m)?.[1]?.trim() ?? '?'

writeFileSync(join(import.meta.dir, 'addon-files.gen.ts'), `// Genere par scripts/installer/build.ts : ne pas modifier
export const ADDON_NAME = ${JSON.stringify(ADDON)}
export const ADDON_VERSION = ${JSON.stringify(version)}
export const UPLOAD_URL = ${JSON.stringify(siteUrl)}
export const UPLOAD_TOKEN = ${JSON.stringify(token)}
export const ADDON_FILES: Record<string, string> = ${JSON.stringify(files, null, 2)}
`)

// Version script (PowerShell) : pour les PC ou le Controle intelligent des applications bloque l'exe non signe.
// UTF-8 avec BOM et fins de ligne Windows, sinon Windows PowerShell 5.1 abime les accents.
const template = readFileSync(join(import.meta.dir, 'install-addon.ps1'), 'utf8').replace(/\r\n/g, '\n')
const fileLines = Object.entries(files).map(([rel, b64]) => `  '${rel}' = '${b64}'`).join('\n')
const values: Record<string, string> = { __ADDON_VERSION__: version, __UPLOAD_URL__: siteUrl, __UPLOAD_TOKEN__: token }
const script = template
  .replace('  # __ADDON_FILES__', () => fileLines)
  .replace(/__(ADDON_VERSION|UPLOAD_URL|UPLOAD_TOKEN)__/g, m => values[m]!.replaceAll('\'', '\'\''))
mkdirSync(join(ROOT, 'dist'), { recursive: true })
const ps1 = join(ROOT, 'dist', `Installer-${ADDON}.ps1`)
writeFileSync(ps1, '﻿' + script.replace(/\n/g, '\r\n'))

const out = join(ROOT, 'dist', `Installer-${ADDON}.exe`)
const proc = Bun.spawnSync([process.execPath, 'build', join(import.meta.dir, 'install-addon.ts'),
  '--compile', '--target=bun-windows-x64', '--minify', '--outfile', out], { stdout: 'inherit', stderr: 'inherit' })
if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1)
console.log(`\n${Object.keys(files).length} fichiers de l'addon ${version} embarques, envoi vers ${siteUrl}\n-> ${out}\n-> ${ps1}`)
