import { and, eq, inArray, isNull, like, or } from 'drizzle-orm'
import { bisGroupOfItem } from '../../shared/utils/bisSlots'
import type { WowheadSpec } from './wowheadBis'

/**
 * Listes BiS de wowtbc.gg (WoW: Forever), une page par specialisation.
 * Site Gatsby : la liste est dans le page-data.json de la page, pas besoin de lire le HTML.
 */
const UA = 'Mozilla/5.0 (guild tool)'

/** Cle wowtbc d'une ligne de liste vers emplacement d'objet (ITEM_SLOTS). */
const WOWTBC_SLOTS: Record<string, string> = {
  'head': 'HEAD', 'neck': 'NECK', 'shoulder': 'SHOULDER', 'back': 'BACK', 'chest': 'CHEST', 'wrist': 'WRIST', 'hands': 'HANDS',
  'waist': 'WAIST', 'legs': 'LEGS', 'feet': 'FEET', 'finger 1': 'FINGER', 'finger 2': 'FINGER', 'trinket 1': 'TRINKET', 'trinket 2': 'TRINKET',
  'weapon': 'MAIN_HAND', 'off hand': 'OFF_HAND', 'ranged': 'RANGED'
}

/** Page wowtbc d'une spe : « hunter/marksmanship » devient « marksmanship-hunter ». */
export const wowtbcSlug = (spec: WowheadSpec) => { if (spec.wowtbc) return spec.wowtbc; const [cls, s] = spec.key.split('/'); return `${s}-${cls}` }
export const wowtbcUrl = (spec: WowheadSpec) => `https://wowtbc.gg/warcraftforever/bis-list/${wowtbcSlug(spec)}/`

export interface WowtbcPick { slot: string, wowItemId: number, name: string }

/** BiS de la phase « pre-raid » : le premier objet non alternatif de chaque ligne (deux anneaux, deux bijoux). */
export async function fetchWowtbcBis(spec: WowheadSpec): Promise<WowtbcPick[]> {
  const res = await fetch(`https://wowtbc.gg/page-data/warcraftforever/bis-list/${wowtbcSlug(spec)}/page-data.json`, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw createError({ statusCode: 502, statusMessage: `wowtbc.gg ne répond pas (${res.status})` })
  const data = await res.json() as { result?: { pageContext?: { bisList?: Record<string, { gear?: Record<string, Array<{ id: number, name: string, alternative?: boolean }>> }> } } }
  const gear = data.result?.pageContext?.bisList?.['pre-raid']?.gear
  if (!gear) throw createError({ statusCode: 502, statusMessage: 'Liste wowtbc.gg illisible' })
  const picks: WowtbcPick[] = []
  for (const [key, list] of Object.entries(gear)) {
    const slot = WOWTBC_SLOTS[key]
    const best = list.find(i => !i.alternative) ?? list[0]
    if (slot && best?.id && !picks.some(p => p.wowItemId === best.id)) picks.push({ slot, wowItemId: best.id, name: best.name })
  }
  return picks
}

/** Objet du catalogue pour un id du jeu : retrouve par id, puis par nom, sinon cree (qualite et niveau depuis la fiche Wowhead importee). */
export async function catalogItem(pick: WowtbcPick): Promise<number> {
  const db = useDb()
  const [byId] = await db.select({ id: schema.items.id, name: schema.items.name }).from(schema.items).where(eq(schema.items.wowItemId, pick.wowItemId)).limit(1)
  if (byId) {
    // Objet importe sans nom par le guide Wowhead : on reprend celui de wowtbc
    if (!byId.name.trim()) await db.update(schema.items).set({ name: pick.name }).where(eq(schema.items.id, byId.id)).catch(() => {})
    return byId.id
  }
  const [fiche] = await db.select().from(schema.wowheadItems).where(eq(schema.wowheadItems.wowItemId, pick.wowItemId)).limit(1)
  const [created] = await db.insert(schema.items).values({
    name: pick.name, slot: pick.slot, wowItemId: pick.wowItemId, quality: fiche?.quality ?? null, itemLevel: fiche?.itemLevel ?? null, stats: fiche?.stats ?? {}
  }).onConflictDoNothing().returning({ id: schema.items.id })
  if (created) return created.id
  const [byName] = await db.select({ id: schema.items.id }).from(schema.items).where(eq(schema.items.name, pick.name)).limit(1)
  return byName!.id
}

/**
 * Remplit la liste BiS d'un personnage depuis un guide. Les objets ajoutes par un import precedent (Wowhead ou wowtbc)
 * et pas encore obtenus sont remplaces ; les objets ajoutes a la main et ceux deja obtenus sont gardes.
 */
export async function fillBisList(characterId: number, picks: Array<{ itemId: number, note: string }>) {
  const db = useDb()
  const auto = or(like(schema.bisEntries.note, 'Wowhead%'), like(schema.bisEntries.note, 'wowtbc%'))
  const removed = await db.delete(schema.bisEntries)
    .where(and(eq(schema.bisEntries.characterId, characterId), isNull(schema.bisEntries.obtainedAt), auto))
    .returning({ itemId: schema.bisEntries.itemId })
  const kept = await db.select({ itemId: schema.bisEntries.itemId }).from(schema.bisEntries).where(eq(schema.bisEntries.characterId, characterId))
  const have = new Set(kept.map(e => e.itemId))
  const toAdd = picks.filter((p, i) => !have.has(p.itemId) && picks.findIndex(q => q.itemId === p.itemId) === i)
  // Rangs dans l'ordre du guide, case par case, apres les objets gardes
  const slots = toAdd.length ? await db.select({ id: schema.items.id, slot: schema.items.slot }).from(schema.items).where(inArray(schema.items.id, toAdd.map(p => p.itemId))) : []
  const keptRanks = await db.select({ rank: schema.bisEntries.rank, slot: schema.items.slot }).from(schema.bisEntries)
    .innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId)).where(eq(schema.bisEntries.characterId, characterId))
  const next: Record<string, number> = {}
  for (const k of keptRanks) { const g = bisGroupOfItem(k.slot) ?? ''; next[g] = Math.max(next[g] ?? 0, k.rank) }
  const rankOf = (itemId: number) => { const g = bisGroupOfItem(slots.find(s => s.id === itemId)?.slot) ?? ''; return next[g] = (next[g] ?? 0) + 1 }
  if (toAdd.length) await db.insert(schema.bisEntries).values(toAdd.map(p => ({ characterId, itemId: p.itemId, rank: rankOf(p.itemId), note: p.note }))).onConflictDoNothing()
  return { added: toAdd.length, replaced: removed.length, kept: picks.length - toAdd.length }
}

