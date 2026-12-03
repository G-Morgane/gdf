import type { EquipmentItem } from '../db/schema'
import type { ItemStats } from '../../shared/utils/stats'

/** Emplacements d'objet saisissables. FINGER et TRINKET couvrent les deux cases du personnage. */
export const ITEM_SLOTS = ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'WRIST', 'HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER', 'TRINKET', 'MAIN_HAND', 'TWO_HAND', 'OFF_HAND', 'RANGED'] as const

/** Cases d'equipement concernees par un emplacement d'objet. */
export function equipSlots(slot?: string | null): string[] {
  if (!slot) return []
  if (slot === 'FINGER') return ['FINGER_1', 'FINGER_2']
  if (slot === 'TRINKET') return ['TRINKET_1', 'TRINKET_2']
  if (slot === 'TWO_HAND') return ['MAIN_HAND']
  return [slot]
}

export interface LootItem { id: number, name: string, slot: string | null, itemLevel: number | null, quality: number | null, wowItemId: number | null, stats?: ItemStats }

/** Objet reconnu dans le stuff porte : par id du jeu, nom anglais, ou nom francais de la fiche Wowhead (Forever a refait des objets sous de nouveaux ids). */
export interface Recognizable { wowItemId: number | null, name: string, frName?: string | null }

export interface Candidate {
  characterId: number
  name: string
  className: string | null
  specName: string | null
  isMain: boolean
  equipment: EquipmentItem[]
  bisRank: number | null // null = pas dans sa liste BiS
  awards: Date[] // dates des objets deja recus
  attendance: { present: number, total: number }
}

export interface ScorePart { label: string, points: number }
export interface Recommendation {
  characterId: number
  name: string
  className: string | null
  specName: string | null
  kind: 'bis' | 'upgrade'
  score: number
  parts: ScorePart[]
  current: EquipmentItem | null // objet remplace (le plus faible si deux cases)
  ilvlGain: number | null
}

const DAY = 86400000

/** Objet porte qui serait remplace : le plus faible des cases concernees, ou null si case vide. */
export function replacedItem(item: LootItem, equipment: EquipmentItem[]): EquipmentItem | null | undefined {
  const slots = equipSlots(item.slot)
  if (!slots.length) return undefined // emplacement inconnu : on ne sait pas comparer
  const worn = slots.map(s => equipment.find(e => e.slot === s) ?? null)
  if (worn.some(w => w === null)) return null
  return worn.sort((a, b) => (a!.itemLevel ?? 0) - (b!.itemLevel ?? 0))[0]!
}

export function sameItem(item: Recognizable, e: EquipmentItem) {
  const worn = e.name.toLowerCase()
  return (item.wowItemId != null && e.itemId === item.wowItemId) || worn === item.name.toLowerCase() || (!!item.frName && worn === item.frName.toLowerCase())
}
/** Case ou l'objet est porte (FINGER_2, MAIN_HAND...), ou null. */
export const wornSlot = (item: Recognizable, equipment: EquipmentItem[]) => equipment.find(e => sameItem(item, e))?.slot ?? null

/**
 * Classe les candidats pour un objet. Chaque critere donne des points lisibles (affiches a l'ecran) :
 * priorite BiS, gain d'iLvl sur le stuff actuel, butin deja recu recemment, presence en raid, main ou reroll.
 */
export function recommend(item: LootItem, candidates: Candidate[], now = new Date()): Recommendation[] {
  const out: Recommendation[] = []
  for (const c of candidates) {
    if (c.equipment.some(e => sameItem(item, e))) continue // deja porte
    const parts: ScorePart[] = []
    const current = replacedItem(item, c.equipment)
    const gain = item.itemLevel != null && current ? item.itemLevel - (current.itemLevel ?? 0) : null

    if (c.bisRank != null) parts.push({ label: `BiS priorité ${c.bisRank}`, points: c.bisRank === 1 ? 40 : c.bisRank === 2 ? 30 : 20 })
    else if (gain == null || gain <= 0) continue // hors BiS : seulement si vraie amelioration

    if (current === null) parts.push({ label: 'Emplacement vide', points: 25 })
    else if (gain != null) parts.push({ label: `${gain >= 0 ? '+' : ''}${gain} iLvl sur ${current!.name}`, points: Math.round(Math.max(-20, Math.min(25, gain * 1.5))) })

    const recent = c.awards.filter(d => now.getTime() - d.getTime() <= 14 * DAY).length
    const older = c.awards.filter(d => { const age = now.getTime() - d.getTime(); return age > 14 * DAY && age <= 42 * DAY }).length
    if (recent) parts.push({ label: `${recent} objet(s) reçu(s) ces 2 semaines`, points: -12 * recent })
    if (older) parts.push({ label: `${older} objet(s) reçu(s) le mois d'avant`, points: -6 * older })
    if (!c.awards.length) parts.push({ label: 'Rien reçu depuis 6 semaines', points: 8 })

    if (c.attendance.total) {
      const rate = c.attendance.present / c.attendance.total
      parts.push({ label: `Présence ${c.attendance.present}/${c.attendance.total}`, points: Math.round(20 * rate) })
    }
    if (!c.isMain) parts.push({ label: 'Reroll', points: -25 })

    out.push({
      characterId: c.characterId, name: c.name, className: c.className, specName: c.specName,
      kind: c.bisRank != null ? 'bis' : 'upgrade',
      score: parts.reduce((t, p) => t + p.points, 0), parts, current: current ?? null, ilvlGain: gain
    })
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

/** Niveau de tension d'un objet selon le nombre de joueurs qui l'attendent encore. */
export function tension(openWishers: number): 'forte' | 'moyenne' | 'faible' | 'aucune' {
  return openWishers >= 6 ? 'forte' : openWishers >= 3 ? 'moyenne' : openWishers >= 1 ? 'faible' : 'aucune'
}

/** iLvl moyen recalcule apres une modification manuelle du stuff (chemise et tabard exclus). */
export function averageItemLevel(equipment: EquipmentItem[]): number | null {
  const worn = equipment.filter(e => e.slot !== 'SHIRT' && e.slot !== 'TABARD' && e.itemLevel)
  return worn.length ? worn.reduce((t, e) => t + e.itemLevel!, 0) / worn.length : null
}

/** Place un objet dans la case qu'il remplace (la plus faible pour anneaux et bijoux). */
export function equipItem(equipment: EquipmentItem[], item: LootItem): EquipmentItem[] {
  const slots = equipSlots(item.slot)
  if (!slots.length) return equipment
  const target = slots.find(s => !equipment.some(e => e.slot === s))
    ?? slots.map(s => equipment.find(e => e.slot === s)!).sort((a, b) => (a.itemLevel ?? 0) - (b.itemLevel ?? 0))[0]!.slot
  const next = equipment.filter(e => e.slot !== target && !(item.slot === 'TWO_HAND' && e.slot === 'OFF_HAND'))
  next.push({ slot: target, itemId: item.wowItemId ?? 0, name: item.name, itemLevel: item.itemLevel ?? undefined, quality: item.quality ?? 4, stats: item.stats })
  return next
}
