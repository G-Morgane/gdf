import { BOSS_ZONES, DUNGEON_NAMES } from './dungeonBosses'

/**
 * Listes BiS Wowhead (WoW: Forever), une page par specialisation.
 * Le HTML brut contient le markup du guide ([h3], [table], [item=N], [npc=N], [zone=N])
 * et les noms dans les blocs WH.Gatherer.addData : pas besoin de navigateur.
 */

export type Role = 'Tank' | 'Healer' | 'Melee' | 'Ranged'

export interface WowheadSpec {
  key: string // slug Wowhead "classe/spe"
  className: string
  role: Role
  aliases: string[] // noms de spe acceptes (FR et EN, en minuscules sans accents)
  page?: string // page du guide Wowhead quand ce n'est pas « bis-gear »
  wowtbc?: string // page wowtbc.gg quand ce n'est pas « spe-classe »
}

export const WOWHEAD_SPECS: WowheadSpec[] = [
  { key: 'warrior/arms', className: 'WARRIOR', role: 'Melee', aliases: ['arms', 'armes'] },
  { key: 'warrior/fury', className: 'WARRIOR', role: 'Melee', aliases: ['fury', 'fureur'] },
  { key: 'warrior/protection', className: 'WARRIOR', role: 'Tank', aliases: ['protection', 'prot'] },
  { key: 'paladin/holy', className: 'PALADIN', role: 'Healer', aliases: ['holy', 'sacre'] },
  { key: 'paladin/protection', className: 'PALADIN', role: 'Tank', aliases: ['protection', 'prot'] },
  { key: 'paladin/retribution', className: 'PALADIN', role: 'Melee', aliases: ['retribution', 'vindicte', 'ret'] },
  { key: 'hunter/beast-mastery', className: 'HUNTER', role: 'Ranged', aliases: ['beast mastery', 'maitrise des betes', 'bm'] },
  { key: 'hunter/marksmanship', className: 'HUNTER', role: 'Ranged', aliases: ['marksmanship', 'precision', 'mm'] },
  { key: 'hunter/survival', className: 'HUNTER', role: 'Ranged', aliases: ['survival', 'survie'] },
  { key: 'rogue/assassination', className: 'ROGUE', role: 'Melee', aliases: ['assassination', 'assassinat'] },
  { key: 'rogue/combat', className: 'ROGUE', role: 'Melee', aliases: ['combat'] },
  { key: 'rogue/subtlety', className: 'ROGUE', role: 'Melee', aliases: ['subtlety', 'finesse'] },
  { key: 'priest/discipline', className: 'PRIEST', role: 'Healer', aliases: ['discipline'] },
  { key: 'priest/holy', className: 'PRIEST', role: 'Healer', aliases: ['holy', 'sacre'] },
  { key: 'priest/shadow', className: 'PRIEST', role: 'Ranged', aliases: ['shadow', 'ombre'] },
  { key: 'shaman/elemental', className: 'SHAMAN', role: 'Ranged', aliases: ['elemental', 'elementaire'] },
  { key: 'shaman/enhancement', className: 'SHAMAN', role: 'Melee', aliases: ['enhancement', 'amelioration'] },
  { key: 'shaman/restoration', className: 'SHAMAN', role: 'Healer', aliases: ['restoration', 'restauration', 'resto'] },
  { key: 'mage/arcane', className: 'MAGE', role: 'Ranged', aliases: ['arcane', 'arcanes'] },
  { key: 'mage/fire', className: 'MAGE', role: 'Ranged', aliases: ['fire', 'feu'] },
  { key: 'mage/frost', className: 'MAGE', role: 'Ranged', aliases: ['frost', 'givre'] },
  { key: 'warlock/affliction', className: 'WARLOCK', role: 'Ranged', aliases: ['affliction'] },
  { key: 'warlock/demonology', className: 'WARLOCK', role: 'Ranged', aliases: ['demonology', 'demonologie'] },
  { key: 'warlock/destruction', className: 'WARLOCK', role: 'Ranged', aliases: ['destruction'] },
  { key: 'druid/balance', className: 'DRUID', role: 'Ranged', aliases: ['balance', 'equilibre'] },
  { key: 'druid/feral', className: 'DRUID', role: 'Melee', aliases: ['feral', 'farouche', 'combat farouche'], page: 'bis-gear-dps', wowtbc: 'feral-dps-druid' },
  { key: 'druid/restoration', className: 'DRUID', role: 'Healer', aliases: ['restoration', 'restauration', 'resto'] }
]

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Spe Wowhead d'un personnage, ou null si la spe n'est pas saisie ou pas couverte. */
export function wowheadSpec(className?: string | null, specName?: string | null): WowheadSpec | null {
  if (!className || !specName) return null
  const n = normalize(specName)
  return WOWHEAD_SPECS.find(s => s.className === className && s.aliases.includes(n)) ?? null
}

export const wowheadUrl = (key: string) => `https://www.wowhead.com/forever/guide/classes/${key}/${WOWHEAD_SPECS.find(s => s.key === key)?.page ?? 'bis-gear'}`

/** Titres de section [h3 toc=...] vers emplacement d'objet (ITEM_SLOTS). */
const SECTION_SLOTS: Record<string, string> = {
  'Head': 'HEAD', 'Neck': 'NECK', 'Shoulders': 'SHOULDER', 'Back': 'BACK', 'Chest': 'CHEST', 'Wrists': 'WRIST', 'Hands': 'HANDS',
  'Waist': 'WAIST', 'Legs': 'LEGS', 'Feet': 'FEET', 'Rings': 'FINGER', 'Trinkets': 'TRINKET', '1H Weapons': 'MAIN_HAND',
  '2H Weapons': 'TWO_HAND', 'Weapons': 'TWO_HAND' /* guide farouche : batons et masses a deux mains */, 'Offhands': 'OFF_HAND', 'Off-hands': 'OFF_HAND', 'Shields': 'OFF_HAND', 'Ranged': 'RANGED', 'Ranged Weapons': 'RANGED',
  'Wands': 'RANGED', 'Idols': 'RANGED', 'Librams': 'RANGED', 'Totems': 'RANGED', 'Relics': 'RANGED'
}

/** Zones de donjon Classic (ids Wowhead). */
export const DUNGEON_ZONES = new Set([209, 491, 717, 718, 719, 721, 722, 796, 1176, 1337, 1477, 1581, 1583, 1584, 2017, 2057, 2100, 2437, 2557])
/** Zones de raid Classic. */
export const RAID_ZONES = new Set([1977, 2159, 2677, 2717, 3428, 3429, 3456])

export type SourceType = 'dungeon' | 'raid' | 'world' | 'craft' | 'quest' | 'pvp' | 'reputation' | 'other'

export interface ParsedBisRow {
  slot: string
  position: number // ordre dans la table (0 = meilleur)
  rankLabel: string // BiS, Great, Good, Optional...
  wowItemId: number
  itemName: string
  quality: number | null
  sourceType: SourceType
  sourceName: string | null // boss, ou texte de la source
  zoneId: number | null
  zoneName: string | null
  note: string | null
}

interface Names { items: Record<string, { name_enus?: string, quality?: number }>, npcs: Record<string, { name_enus?: string }>, zones: Record<string, { name_enus?: string }>, quests: Record<string, { name_enus?: string }> }

/** Lit l'objet JSON d'un bloc WH.Gatherer.addData(type, ...). */
export function gathererData(html: string, type: number): Record<string, any> {
  const out: Record<string, any> = {}
  const re = new RegExp(`WH\\.Gatherer\\.addData\\(${type},\\s*\\d+,\\s*`, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const start = m.index + m[0].length
    // Recherche de l'accolade fermante en tenant compte des chaines
    let depth = 0, inStr = false, esc = false, end = -1
    for (let i = start; i < html.length; i++) {
      const ch = html[i]
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue }
      if (ch === '"') inStr = true
      else if (ch === '{') depth++
      else if (ch === '}' && --depth === 0) { end = i + 1; break }
    }
    if (end < 0) continue
    try { Object.assign(out, JSON.parse(html.slice(start, end))) } catch { /* bloc illisible, ignore */ }
  }
  return out
}

const stripTags = (s: string) => s.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim()

function classifySource(cell: string, names: Names, knownZones: Record<string, number>): Pick<ParsedBisRow, 'sourceType' | 'sourceName' | 'zoneId' | 'zoneName'> {
  // Crochet ouvrant parfois oublie dans le guide ("npc=9816]")
  const zone = cell.match(/zone=(\d+)/)
  const npc = cell.match(/npc=(\d+)/)
  const npcName = npc ? names.npcs[npc[1]!]?.name_enus ?? null : null
  const zoneId = zone ? Number(zone[1]) : npcName ? knownZones[npcName.toLowerCase()] ?? null : null
  const zoneName = zoneId != null ? DUNGEON_NAMES[zoneId] ?? names.zones[zoneId]?.name_enus ?? null : null
  const text = stripTags(cell).replace(/^npc=\d+\]\s*/, '')
  if (npc || zone) {
    const sourceType: SourceType = zoneId != null ? zoneType(zoneId) : 'world'
    return { sourceType, sourceName: npcName ?? (text || null), zoneId, zoneName }
  }
  const quest = cell.match(/quest=(\d+)/)
  if (quest) return { sourceType: 'quest', sourceName: names.quests[quest[1]!]?.name_enus ?? 'Quête', zoneId: null, zoneName: null }
  if (/\[(spell|skill)=/.test(cell) || /\[item=/.test(cell)) return { sourceType: 'craft', sourceName: 'Artisanat', zoneId: null, zoneName: null }
  if (/pvp/i.test(text)) return { sourceType: 'pvp', sourceName: text || 'PvP', zoneId: null, zoneName: null }
  if (/quest/i.test(text)) return { sourceType: 'quest', sourceName: text, zoneId: null, zoneName: null }
  if (/\[faction=/.test(cell) || /reputation|exalted|revered|honored/i.test(text)) return { sourceType: 'reputation', sourceName: text || 'Réputation', zoneId: null, zoneName: null }
  if (/world drop/i.test(text)) return { sourceType: 'world', sourceName: 'Butin aléatoire', zoneId: null, zoneName: null }
  return { sourceType: 'other', sourceName: text || null, zoneId: null, zoneName: null }
}

/** Extrait les tables principales (hors "Other options") de chaque emplacement. */
export function parseBisPage(rawHtml: string, knownZones: Record<string, number> = BOSS_ZONES): ParsedBisRow[] {
  const names: Names = { items: gathererData(rawHtml, 3), npcs: gathererData(rawHtml, 1), zones: gathererData(rawHtml, 7), quests: gathererData(rawHtml, 5) }
  // Le markup est une chaine JS echappee
  const html = rawHtml.replace(/\\r\\n|\\n/g, '\n').replace(/\\\//g, '/').replace(/\\"/g, '"')
  const rows: ParsedBisRow[] = []
  const sections = html.split('[h3 toc="').slice(1)
  for (const section of sections) {
    const title = section.slice(0, section.indexOf('"'))
    const slot = SECTION_SLOTS[title]
    if (!slot) continue
    const end = section.indexOf('[/h3]')
    const body = section.slice(end)
    const tableStart = body.indexOf('[table')
    const toggler = body.indexOf('[toggler')
    if (tableStart < 0 || (toggler >= 0 && toggler < tableStart)) continue
    const table = body.slice(tableStart, body.indexOf('[/table]', tableStart))
    let position = 0
    const seen = new Set<number>()
    for (const tr of table.split('[tr]').slice(1)) {
      const cells = [...tr.matchAll(/\[td[^\]]*\]([\s\S]*?)\[\/td\]/g)].map(c => c[1]!)
      if (!cells.length || /\[td background=/.test(tr)) continue // en-tete
      const hasRank = cells.length >= 3
      const itemCell = hasRank ? cells[1]! : cells[0]!
      const sourceCell = hasRank ? cells[2]! : cells[1] ?? ''
      const id = itemCell.match(/\[item=(\d+)/)
      if (!id) continue
      const wowItemId = Number(id[1])
      if (seen.has(wowItemId)) continue
      seen.add(wowItemId)
      const info = names.items[wowItemId]
      const small = itemCell.match(/\[small\]([\s\S]*?)\[\/small\]/)
      rows.push({
        slot, position: position++, rankLabel: hasRank ? stripTags(cells[0]!) || 'Optional' : 'Optional', wowItemId,
        itemName: info?.name_enus ?? `Objet ${wowItemId}`, quality: info?.quality ?? null,
        ...classifySource(sourceCell, names, knownZones), note: small ? stripTags(small[1]!) || null : null
      })
    }
  }
  return rows
}

/** Classe une zone : donjon, raid ou monde exterieur. */
const zoneType = (zoneId: number): SourceType => DUNGEON_ZONES.has(zoneId) ? 'dungeon' : RAID_ZONES.has(zoneId) ? 'raid' : 'world'

/**
 * Complete les lignes sans zone avec les boss localises sur d'autres pages
 * (un guide cite la zone, un autre seulement le boss).
 */
export function applyLearnedZones(rows: ParsedBisRow[]) {
  const learned: Record<string, { id: number, name: string | null }> = {}
  for (const r of rows) if (r.zoneId != null && r.sourceName) learned[r.sourceName.toLowerCase()] ??= { id: r.zoneId, name: r.zoneName }
  for (const r of rows) {
    const z = r.zoneId == null && r.sourceName ? learned[r.sourceName.toLowerCase()] : undefined
    if (z) Object.assign(r, { zoneId: z.id, zoneName: DUNGEON_NAMES[z.id] ?? z.name, sourceType: zoneType(z.id) })
  }
}

/** Telecharge et parse la page BiS d'une spe. */
export async function fetchWowheadBis(key: string): Promise<ParsedBisRow[]> {
  const html = await $fetch<string>(wowheadUrl(key), { responseType: 'text', headers: { 'User-Agent': 'Mozilla/5.0 (guild tool)' } })
  return parseBisPage(html)
}
