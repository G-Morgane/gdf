import { DUNGEON_NAMES } from './dungeonBosses'
import type { ItemStats, StatKey } from '../../shared/utils/stats'

/**
 * Fiche d'un objet chez Wowhead (en francais), pour la table wowhead_items.
 * 1. XML Forever (forever/fr/item=N&xml) : icone, qualite et provenance (« sourcemore » : boss et zone, recette, quete).
 * 2. Page objet Classic en secours, quand le XML ne dit pas qui donne l'objet (marchand, butin sans detail, quete sans zone).
 *    Les pages objet Forever sont refusees (403) ; la page Classic couvre les objets d'origine (id < 200000).
 * Les zones sont nommees par l'infobulle de zone Wowhead (en francais), mise en cache.
 */

const UA = { 'User-Agent': 'Mozilla/5.0 (guild tool)' }

export type ItemSourceType = 'craft' | 'drop' | 'container' | 'pvp' | 'quest' | 'vendor' | 'world' | 'other'

export interface WowheadItemInfo {
  wowItemId: number
  name: string | null
  icon: string | null
  quality: number | null
  itemLevel: number | null
  binding: string | null
  stats: ItemStats | null
  sourceType: ItemSourceType | null
  sourceName: string | null
  zoneId: number | null
  zoneName: string | null
  found: boolean
}

/** Wowhead refuse (403/429) : on arrete la serie, la suite reprendra au prochain passage. */
export class WowheadBlockedError extends Error {}

const RAID_NAMES: Record<number, string> = {
  1977: 'Zul\'Gurub', 2159: 'Repaire d\'Onyxia', 2677: 'Repaire de l\'Aile noire', 2717: 'Cœur du Magma',
  3428: 'Temple d\'Ahn\'Qiraj', 3429: 'Ruines d\'Ahn\'Qiraj', 3456: 'Naxxramas'
}
const OTHER_ZONES: Record<number, string> = { 2597: 'Vallée d\'Alterac', 3277: 'Goulet des Chanteguerres', 3358: 'Bassin d\'Arathi' }
/** Nom francais d'une zone (infobulle Wowhead), garde un mois en cache. */
const wowheadZoneName = defineCachedFunction(async (zoneId: number): Promise<string | null> => {
  const res = await fetch(`https://nether.wowhead.com/forever/fr/tooltip/zone/${zoneId}`, { headers: UA })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Wowhead ${res.status} pour la zone ${zoneId}`)
  return ((await res.json()) as { name?: string }).name?.trim() || null
}, { name: 'wowhead-zone-fr', getKey: (zoneId: number) => String(zoneId), maxAge: 60 * 60 * 24 * 30 })

/** Nom d'une zone : nos noms de donjons et raids, sinon Wowhead. */
export async function zoneLabel(zoneId: number | null | undefined): Promise<string | null> {
  if (zoneId == null || zoneId <= 0) return null
  return DUNGEON_NAMES[zoneId] ?? RAID_NAMES[zoneId] ?? OTHER_ZONES[zoneId] ?? await wowheadZoneName(zoneId).catch(() => null)
}

const SKILLS: Record<number, string> = {
  164: 'Forge', 165: 'Travail du cuir', 171: 'Alchimie', 197: 'Couture', 202: 'Ingénierie', 333: 'Enchantement', 185: 'Cuisine', 755: 'Joaillerie'
}

interface SourceMore { n?: string, t?: number, ti?: number, z?: number, s?: number, bd?: number }

/** Cles de jsonEquip (XML Wowhead) vers nos cles de stats ; les scores sont ceux du jeu, comme l'addon. */
const EQUIP_KEYS: Record<string, StatKey> = {
  armor: 'armor', str: 'strength', agi: 'agility', sta: 'stamina', int: 'intellect', spi: 'spirit',
  atkpwr: 'attackPower', rgdatkpwr: 'rangedAttackPower', splpwr: 'spellPower', spldmg: 'spellPower', splheal: 'healing',
  hitrtng: 'hit', splhitrtng: 'spellHit', critstrkrtng: 'crit', splcritstrkrtng: 'spellCrit',
  defrtng: 'defense', dodgertng: 'dodge', parryrtng: 'parry', blockrtng: 'block', block: 'blockValue', manargn: 'mp5',
  firres: 'fireResistance', natres: 'natureResistance', frores: 'frostResistance', shares: 'shadowResistance', arcres: 'arcaneResistance'
}
function equipStats(json: Record<string, unknown>): ItemStats {
  const out: ItemStats = {}
  for (const [k, v] of Object.entries(json)) {
    const key = EQUIP_KEYS[k]
    if (key && typeof v === 'number' && v) out[key] = (out[key] ?? 0) + v
  }
  return out
}

const cdata = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tag}>`))?.[1] ?? null

async function get(url: string) {
  const res = await fetch(url, { headers: UA })
  if (res.status === 403 || res.status === 429) throw new WowheadBlockedError(`Wowhead ${res.status}`)
  if (!res.ok) throw new Error(`Wowhead ${res.status} (${url})`)
  return res.text()
}

/** XML Forever : fiche de base et provenance quand Wowhead la detaille. */
export async function fetchForeverItem(wowItemId: number): Promise<WowheadItemInfo> {
  const xml = await get(`https://www.wowhead.com/forever/fr/item=${wowItemId}&xml`)
  const empty: WowheadItemInfo = { wowItemId, name: null, icon: null, quality: null, itemLevel: null, binding: null, stats: null, sourceType: null, sourceName: null, zoneId: null, zoneName: null, found: false }
  if (!/<item id=/.test(xml)) return empty
  let json: Record<string, any> = {}
  try { json = JSON.parse(`{${cdata(xml, 'json') ?? ''}}`) } catch { /* fiche sans json : on garde le reste */ }
  const icon = xml.match(/<icon[^>]*>([\w-]+)<\/icon>/)?.[1]?.toLowerCase() ?? null
  const info: WowheadItemInfo = {
    ...empty, found: true, name: cdata(xml, 'name')?.replace(/^\[(.*)\]$/, '$1') ?? null, icon, // [Nom] : pas encore traduit
    quality: Number(xml.match(/<quality id="(\d+)"/)?.[1] ?? NaN) || null,
    itemLevel: Number(xml.match(/<level>(\d+)<\/level>/)?.[1] ?? NaN) || null,
    // Liaison : texte qui suit le marqueur <!--bo--> de l'infobulle (« Lié quand équipé »)
    binding: cdata(xml, 'htmlTooltip')?.match(/<!--bo-->(?:<br\s*\/?>)?([^<]+)/)?.[1]?.trim() || null,
    stats: (() => { try { return equipStats(JSON.parse(`{${cdata(xml, 'jsonEquip') ?? ''}}`)) } catch { return {} } })()
  }
  const codes: number[] = json.source ?? []
  const more: SourceMore = (json.sourcemore as SourceMore[] | undefined)?.[0] ?? {}
  const zoneId = more.z ?? null
  const zone = { zoneId, zoneName: await zoneLabel(zoneId) }
  if (codes.includes(1)) return { ...info, sourceType: 'craft', sourceName: more.s ? SKILLS[more.s] ?? null : null }
  if (more.t === 3 && more.n) return { ...info, sourceType: 'container', sourceName: more.n } // dans un sac ou un coffre
  if (codes.includes(2)) {
    if (more.n) return { ...info, sourceType: 'drop', sourceName: more.n, ...zone }
    return { ...info, sourceType: json.commondrop ? 'world' : 'drop', ...zone }
  }
  if (codes.includes(4)) return { ...info, sourceType: 'quest', sourceName: more.t === 5 ? more.n ?? null : null, ...zone }
  if (codes.includes(5)) return { ...info, sourceType: 'vendor', sourceName: more.n ?? null, ...zone }
  if (codes.includes(3)) return { ...info, sourceType: 'pvp' }
  return { ...info, sourceType: codes.length ? 'other' : null }
}

/** Donnees d'une liste « new Listview({ id: '...', data: [...] }) » d'une page objet. */
function listview(html: string, id: string): any[] {
  const at = html.indexOf(`id: '${id}'`)
  if (at < 0) return []
  const start = html.indexOf('data: [', at)
  if (start < 0) return []
  let depth = 0, inStr = false, esc = false
  for (let i = start + 6; i < html.length; i++) {
    const ch = html[i]
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue }
    if (ch === '"') inStr = true
    else if (ch === '[') depth++
    else if (ch === ']' && --depth === 0) {
      try { return JSON.parse(html.slice(start + 6, i + 1)) } catch { return [] }
    }
  }
  return []
}

/** Page objet Classic : qui le lache (boss d'abord, sinon le plus frequent), qui le vend, quelle quete le donne. */
export async function completeFromClassic(info: WowheadItemInfo): Promise<WowheadItemInfo> {
  const html = await get(`https://www.wowhead.com/classic/fr/item=${info.wowItemId}`)
  const zoneOf = async (z?: number | null) => ({ zoneId: z ?? null, zoneName: await zoneLabel(z) })
  if (info.sourceType === 'vendor' || info.sourceType === 'other' || info.sourceType == null) {
    const vendor = listview(html, 'sold-by')[0]
    if (vendor?.name) return { ...info, sourceType: 'vendor', sourceName: vendor.name, ...await zoneOf(vendor.location?.[0]) }
  }
  if (info.sourceType === 'quest') {
    const quest = listview(html, 'reward-from')[0]
    // category : zone de la quete (negatif pour les quetes de classe ou de metier)
    if (quest?.name) return { ...info, sourceName: quest.name, ...(info.zoneId ? {} : await zoneOf(quest.category > 0 ? quest.category : null)) }
  }
  if (info.sourceType === 'drop') {
    const npcs = listview(html, 'dropped-by')
    const npc = npcs.find(n => n.boss) ?? (npcs.length && npcs.length <= 3 ? npcs.sort((a, b) => (b.count ?? 0) - (a.count ?? 0))[0] : null)
    if (npc?.name) return { ...info, sourceName: npc.name, ...await zoneOf(npc.location?.[0]) }
    if (npcs.length > 3) return { ...info, sourceType: 'world' }
  }
  return info
}

/** Le XML suffit-il, ou faut-il la page Classic ? */
export const needsClassic = (i: WowheadItemInfo) => i.found && i.wowItemId < 200000
  && ((i.sourceType === 'drop' && !i.sourceName) || (i.sourceType === 'vendor' && !i.sourceName) || (i.sourceType === 'quest' && !i.sourceName) || i.sourceType === 'other')

/** Provenance lisible : « Houndmaster Grebmar, Profondeurs de Rochenoire », « Artisanat (Couture) »... */
export function itemSourceLabel(i: { sourceType: string | null, sourceName: string | null, zoneName: string | null }): string | null {
  const where = (name: string | null) => [name, i.zoneName].filter(Boolean).join(', ') || null
  switch (i.sourceType) {
    case 'craft': return i.sourceName ? `Artisanat (${i.sourceName})` : 'Artisanat'
    case 'drop': return where(i.sourceName) ?? 'Butin'
    case 'container': return i.sourceName ? `Contenu de : ${i.sourceName}` : null
    case 'world': return i.zoneName ? `Butin, ${i.zoneName}` : 'Butin du monde'
    case 'quest': return i.sourceName ? `Quête : ${where(i.sourceName)}` : i.zoneName ? `Quête, ${i.zoneName}` : 'Quête'
    case 'vendor': return i.sourceName ? `Marchand : ${where(i.sourceName)}` : 'Marchand'
    case 'pvp': return 'JcJ'
    default: return null
  }
}
