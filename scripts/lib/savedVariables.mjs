/**
 * Lecture du fichier SavedVariables de l'addon ForeverGuildExport (format Lua ecrit par le jeu).
 * Petit parseur du sous-ensemble utilise par WoW : chaines, nombres, booleens, nil, tables.
 */
import { readFileSync } from 'node:fs'

export function parseLuaTable(src) {
  let i = 0
  const ws = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++
      if (src.startsWith('--', i)) { while (i < src.length && src[i] !== '\n') i++ } else return
    }
  }
  const fail = msg => { throw new Error(`SavedVariables illisible (${msg}) a la position ${i}`) }
  const string = () => {
    const q = src[i++]
    let out = ''
    while (src[i] !== q) {
      if (i >= src.length) fail('chaine non fermee')
      if (src[i] === '\\') {
        const c = src[++i]
        if (/\d/.test(c)) { const m = src.slice(i).match(/^\d{1,3}/)[0]; out += String.fromCharCode(Number(m)); i += m.length; continue }
        out += { n: '\n', t: '\t', r: '\r', '\n': '\n' }[c] ?? c
        i++
      } else out += src[i++]
    }
    i++
    return out
  }
  const value = () => {
    ws()
    const c = src[i]
    if (c === '{') return table()
    if (c === '"' || c === "'") return string()
    const m = src.slice(i).match(/^(-?(?:0x[\da-f]+|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|true|false|nil)/i)
    if (!m) fail(`valeur inattendue « ${src.slice(i, i + 20)} »`)
    i += m[0].length
    return m[0] === 'true' ? true : m[0] === 'false' ? false : m[0] === 'nil' ? null : Number(m[0])
  }
  const table = () => {
    i++ // {
    const obj = {}
    let n = 1
    let arrayLike = true
    for (;;) {
      ws()
      if (src[i] === '}') { i++; break }
      let key
      if (src[i] === '[') { i++; key = value(); ws(); if (src[i++] !== ']') fail('] attendu'); ws(); if (src[i++] !== '=') fail('= attendu') }
      else {
        const m = src.slice(i).match(/^([A-Za-z_]\w*)\s*=(?!=)/)
        if (m) { key = m[1]; i += m[0].length }
      }
      const v = value()
      if (key === undefined) key = n++
      if (typeof key !== 'number') arrayLike = false
      obj[key] = v
      ws()
      if (src[i] === ',' || src[i] === ';') i++
    }
    const keys = Object.keys(obj)
    // Tables indexees 1..n : tableau ; table vide : tableau (comme json.lua cote addon)
    if (arrayLike && keys.every((k, idx) => Number(k) === idx + 1)) return keys.map(k => obj[k])
    return obj
  }
  return { value }
}

/** Contenu de ForeverGuildExportDB, ou null si le fichier ne le contient pas. */
export function readSavedVariables(file) {
  return parseSavedVariables(readFileSync(file, 'utf8'))
}

/** Meme chose a partir du texte du fichier (envoye tel quel par l'installeur PowerShell). */
export function parseSavedVariables(src) {
  const m = src.match(/ForeverGuildExportDB\s*=\s*/)
  if (!m) return null
  const p = parseLuaTable(src.slice(m.index + m[0].length))
  return p.value()
}

/** Charge a envoyer a l'import, dans le meme format que l'export /fge. */
export function toPayload(db) {
  const list = v => (Array.isArray(v) ? v : Object.values(v ?? {}))
  return { version: db.version ?? 1, roster: list(db.roster), characters: list(db.characters), members: list(db.members), loot: list(db.loot) }
}
