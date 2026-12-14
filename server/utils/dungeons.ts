import { and, eq } from 'drizzle-orm'
import type { EquipmentItem } from '../db/schema'
import { DUNGEON_ZONES, type Role } from './wowheadBis'
import { sameItem } from './loot'
import { DUNGEON_NAMES } from './dungeonBosses'

/** Ligne de liste BiS de spe, avec l'objet du catalogue. */
export interface SpecBisRow {
  slot: string
  position: number
  rankLabel: string
  sourceType: string
  sourceName: string | null
  zoneId: number | null
  zoneName: string | null
  note: string | null
  item: { id: number, name: string, quality: number | null, wowItemId: number | null, itemLevel?: number | null, frName?: string | null, stats?: Partial<Record<string, number>> | null }
}

export interface Upgrade extends Omit<SpecBisRow, 'note'> {
  current: EquipmentItem | null // objet porte le plus faible de l'emplacement, null si case vide
  value: number
}

export interface DungeonPriority {
  zoneId: number
  zoneName: string
  score: number
  slots: number // emplacements ameliores
  bosses: string[]
  upgrades: Upgrade[]
}

/** Cases du personnage pour un emplacement de liste. */
const CASES: Record<string, string[]> = { FINGER: ['FINGER_1', 'FINGER_2'], TRINKET: ['TRINKET_1', 'TRINKET_2'], TWO_HAND: ['MAIN_HAND'] }
const casesOf = (slot: string) => CASES[slot] ?? [slot]

/** Poids du rang affiche par Wowhead (BiS, Great, Good, Optional...). */
export function rankWeight(label: string) {
  if (/bis/i.test(label)) return 3
  if (/great/i.test(label)) return 2
  if (/good/i.test(label)) return 1.5
  return 1
}

// Forever refait certains objets sous un autre id : on reconnait aussi l'objet porte par son nom francais (fiche Wowhead)
const isWorn = (row: SpecBisRow, e: EquipmentItem) => sameItem(row.item, e)

/** Spes qui jouent sur les stats physiques (agilite, force, puissance d'attaque). */
export const isPhysicalSpec = (spec: { key: string, role: Role, className: string }) => spec.role === 'Melee' || spec.key === 'warrior/protection' || spec.className === 'HUNTER'

/** Objet de lanceur de sorts (puissance des sorts ou soins, sans agilite ni puissance d'attaque) : inutile a une spe physique. */
export const isCasterItem = (stats: Partial<Record<string, number>> | null | undefined) =>
  !!stats && !!(stats.spellPower || stats.healing) && !stats.agility && !stats.attackPower

/**
 * Objets de la liste de spe meilleurs que ce que le personnage porte.
 * Par emplacement : on repere la place dans la liste des objets portes ; tout objet classe plus haut est une amelioration.
 * Anneaux et bijoux : deux cases, le seuil est la place du second objet porte.
 */
export function upgradesFor(equipment: EquipmentItem[], rows: SpecBisRow[], physical = false): Upgrade[] {
  const bySlot: Record<string, SpecBisRow[]> = {}
  for (const r of rows) (bySlot[r.slot] ??= []).push(r)
  for (const list of Object.values(bySlot)) list.sort((a, b) => a.position - b.position)

  // Armes : on ne compare que la configuration jouee (deux mains, ou une main + main gauche)
  const mainHand = equipment.find(e => e.slot === 'MAIN_HAND')
  const wears2H = mainHand ? (bySlot.TWO_HAND ?? []).some(r => isWorn(r, mainHand)) || (!equipment.some(e => e.slot === 'OFF_HAND') && !(bySlot.MAIN_HAND ?? []).some(r => isWorn(r, mainHand))) : false
  const skip = new Set<string>()
  if (bySlot.TWO_HAND && bySlot.MAIN_HAND && mainHand) {
    if (wears2H) { skip.add('MAIN_HAND'); skip.add('OFF_HAND') } else skip.add('TWO_HAND')
  }

  const out: Upgrade[] = []
  for (const [slot, list] of Object.entries(bySlot)) {
    if (skip.has(slot)) continue
    const cases = casesOf(slot)
    const worn = cases.map(c => equipment.find(e => e.slot === c) ?? null)
    const wornPositions = list.filter(r => worn.some(w => w && isWorn(r, w))).map(r => r.position)
    const threshold = wornPositions.length >= cases.length ? Math.max(...wornPositions) : Infinity
    const empty = worn.some(w => w === null)
    const current = empty ? null : [...worn].sort((a, b) => (a!.itemLevel ?? 0) - (b!.itemLevel ?? 0))[0]!
    for (const r of list) {
      if (r.position >= threshold || worn.some(w => w && isWorn(r, w)) || (physical && isCasterItem(r.item.stats))) continue
      const { note: _note, ...row } = r
      out.push({ ...row, current, value: rankWeight(r.rankLabel) + (empty ? 1 : 0) })
    }
  }
  return out.sort((a, b) => b.value - a.value || a.position - b.position)
}

export type GearLevel = 'bis' | 'near' | 'meh' | 'bad'
export interface GearRank { level: GearLevel, label: string }

/** Listes du guide ou chercher l'objet d'une case du personnage. */
const LISTS_OF: Record<string, string[]> = { FINGER_1: ['FINGER'], FINGER_2: ['FINGER'], TRINKET_1: ['TRINKET'], TRINKET_2: ['TRINKET'], MAIN_HAND: ['MAIN_HAND', 'TWO_HAND'] }

/**
 * Place de chaque objet porte dans le guide de sa spe : BiS, presque BiS (Great), loin dans la liste (Good, Option)
 * ou absent du guide. Les cases sans liste dans le guide (chemise, tabard...) ne sont pas notees.
 */
export function gearRanks(equipment: EquipmentItem[], rows: SpecBisRow[]): Record<string, GearRank> {
  const bySlot: Record<string, SpecBisRow[]> = {}
  for (const r of rows) (bySlot[r.slot] ??= []).push(r)
  const out: Record<string, GearRank> = {}
  for (const e of equipment) {
    const lists = (LISTS_OF[e.slot] ?? [e.slot]).filter(l => bySlot[l]?.length)
    if (!lists.length) continue
    const row = lists.flatMap(l => bySlot[l]!).filter(r => isWorn(r, e)).sort((a, b) => rankWeight(b.rankLabel) - rankWeight(a.rankLabel))[0]
    if (!row) out[e.slot] = { level: 'bad', label: 'Absent du guide de la spé' }
    else if (/bis/i.test(row.rankLabel)) out[e.slot] = { level: 'bis', label: 'BiS du guide' }
    else if (/great/i.test(row.rankLabel)) out[e.slot] = { level: 'near', label: 'Presque BiS' }
    else out[e.slot] = { level: 'meh', label: 'Loin dans la liste du guide' }
  }
  return out
}

/**
 * Donjons classes par interet : pour chaque emplacement on ne compte que la meilleure amelioration
 * qu'offre le donjon (un seul objet par case suffit), puis on additionne.
 */
export function dungeonPriorities<U extends Upgrade>(upgrades: U[]): Array<DungeonPriority & { upgrades: U[] }> {
  const byZone = new Map<number, U[]>()
  for (const u of upgrades) if (u.zoneId != null && (u.sourceType === 'dungeon' || DUNGEON_ZONES.has(u.zoneId))) (byZone.get(u.zoneId) ?? byZone.set(u.zoneId, []).get(u.zoneId)!).push(u)
  const out: Array<DungeonPriority & { upgrades: U[] }> = []
  for (const [zoneId, list] of byZone) {
    const best: Record<string, number> = {}
    for (const u of list) best[u.slot] = Math.max(best[u.slot] ?? 0, u.value)
    out.push({
      zoneId, zoneName: DUNGEON_NAMES[zoneId] ?? list[0]!.zoneName ?? `Zone ${zoneId}`, score: Object.values(best).reduce((s, v) => s + v, 0), slots: Object.keys(best).length,
      bosses: [...new Set(list.map(u => u.sourceName).filter((b): b is string => !!b))], upgrades: list
    })
  }
  return out.sort((a, b) => b.score - a.score || b.slots - a.slots)
}

/** Listes BiS de reference, par spe. */
export async function loadSpecBis(specKey?: string): Promise<Record<string, SpecBisRow[]>> {
  const db = useDb()
  const rows = await db.select({
    specKey: schema.specBis.specKey, slot: schema.specBis.slot, position: schema.specBis.position, rankLabel: schema.specBis.rankLabel,
    sourceType: schema.specBis.sourceType, sourceName: schema.specBis.sourceName, zoneId: schema.specBis.zoneId, zoneName: schema.specBis.zoneName, note: schema.specBis.note,
    item: { id: schema.items.id, name: schema.items.name, quality: schema.items.quality, wowItemId: schema.items.wowItemId, itemLevel: schema.items.itemLevel, frName: schema.wowheadItems.name, stats: schema.wowheadItems.stats }
  }).from(schema.specBis).innerJoin(schema.items, eq(schema.items.id, schema.specBis.itemId))
    // Fiche Wowhead importee : nom francais (objet refait par Forever) et stats (tri par role)
    .leftJoin(schema.wowheadItems, and(eq(schema.wowheadItems.wowItemId, schema.items.wowItemId), eq(schema.wowheadItems.found, true)))
    .where(specKey ? eq(schema.specBis.specKey, specKey) : undefined)
  const out: Record<string, SpecBisRow[]> = {}
  for (const { specKey: k, ...r } of rows) (out[k] ??= []).push(r)
  return out
}

export interface GroupMember { name: string, className: string | null, specName: string | null, role: Role, score: number, helper: boolean }

/**
 * Groupe de 5 pour un donjon : 1 tank, 1 soigneur, 3 DPS, en priorite ceux qui y gagnent le plus.
 * Si aucun tank ou soigneur n'y gagne rien, on propose quelqu'un qui accompagne (helper).
 */
export function suggestGroup(beneficiaries: GroupMember[], pool: GroupMember[]): GroupMember[] {
  const group: GroupMember[] = []
  const pick = (role: (r: Role) => boolean, n: number) => {
    const taken = new Set(group.map(m => m.name))
    const fromNeed = beneficiaries.filter(m => role(m.role) && !taken.has(m.name)).slice(0, n)
    group.push(...fromNeed)
    if (fromNeed.length < n) {
      const used = new Set(group.map(m => m.name))
      group.push(...pool.filter(m => role(m.role) && !used.has(m.name)).slice(0, n - fromNeed.length).map(m => ({ ...m, score: 0, helper: true })))
    }
  }
  pick(r => r === 'Tank', 1)
  pick(r => r === 'Healer', 1)
  pick(r => r === 'Melee' || r === 'Ranged', 3)
  return group
}
