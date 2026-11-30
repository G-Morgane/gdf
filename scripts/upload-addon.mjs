#!/usr/bin/env node
/**
 * Envoie le SavedVariables de l'addon vers l'app sans passer par le jeu ni le navigateur.
 * Usage : node scripts/upload-addon.mjs "<WoW>/_forever_/WTF/Account/<COMPTE>/SavedVariables/ForeverGuildExport.lua" [http://localhost:3000]
 * Variables : ADDON_UPLOAD_TOKEN (meme valeur que sur le serveur).
 */
import { readFileSync } from 'node:fs'

const [file, base = process.env.APP_URL ?? 'http://localhost:3000'] = process.argv.slice(2)
if (!file) { console.error('Chemin du fichier SavedVariables requis'); process.exit(1) }
const token = process.env.ADDON_UPLOAD_TOKEN
if (!token) { console.error('ADDON_UPLOAD_TOKEN manquant'); process.exit(1) }

// Conversion Lua table -> JSON : suffisant pour la structure ecrite par l'addon (chaines, nombres, booleens, tables).
function luaToJson(src) {
  const body = src.slice(src.indexOf('=') + 1)
  let out = body
    .replace(/--[^\n]*/g, '')
    .replace(/\[\s*"((?:[^"\\]|\\.)*)"\s*\]\s*=/g, '"$1":')
    .replace(/\[\s*(\d+)\s*\]\s*=/g, '"$1":')
    .replace(/(\w+)\s*=\s*(?=[{"\d\-tfn])/g, '"$1":')
    .replace(/,(\s*[}\]])/g, '$1')
  const parsed = JSON.parse(out.replace(/\{\s*\}/g, '[]'))
  // Tables indexees par nombre -> tableaux
  const fix = (v) => {
    if (Array.isArray(v)) return v.map(fix)
    if (v && typeof v === 'object') {
      const keys = Object.keys(v)
      if (keys.length && keys.every(k => /^\d+$/.test(k))) return keys.sort((a, b) => a - b).map(k => fix(v[k]))
      return Object.fromEntries(keys.map(k => [k, fix(v[k])]))
    }
    return v
  }
  return fix(parsed)
}

const db = luaToJson(readFileSync(file, 'utf8'))
const payload = { version: db.version ?? 1, roster: db.roster ?? [], characters: Object.values(db.characters ?? {}), members: Object.values(db.members ?? {}), loot: Object.values(db.loot ?? {}) }
const res = await fetch(`${base}/api/addon/upload`, {
  method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
})
console.log(res.status, await res.text())
