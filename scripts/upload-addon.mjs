#!/usr/bin/env node
/**
 * Envoie le SavedVariables de l'addon vers l'app sans passer par le jeu ni le navigateur.
 * Usage : node scripts/upload-addon.mjs "<WoW>/_forever_/WTF/Account/<COMPTE>/SavedVariables/ForeverGuildExport.lua" [http://localhost:3000]
 * Variables : ADDON_UPLOAD_TOKEN (meme valeur que sur le serveur).
 */
import { readSavedVariables, toPayload } from './lib/savedVariables.mjs'

const [file, base = process.env.APP_URL ?? 'http://localhost:3000'] = process.argv.slice(2)
if (!file) { console.error('Chemin du fichier SavedVariables requis'); process.exit(1) }
const token = process.env.ADDON_UPLOAD_TOKEN
if (!token) { console.error('ADDON_UPLOAD_TOKEN manquant'); process.exit(1) }

const payload = toPayload(readSavedVariables(file))
const res = await fetch(`${base}/api/addon/upload`, {
  method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
})
console.log(res.status, await res.text())
