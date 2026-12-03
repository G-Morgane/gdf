import { eq, sql } from 'drizzle-orm'
import { tension, wornSlot } from '../../utils/loot'

/** Catalogue d'objets avec la demande : joueurs en attente (BiS ni obtenu ni porte), deja servis, attributions. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select({
    id: schema.items.id, name: schema.items.name, slot: schema.items.slot, itemLevel: schema.items.itemLevel,
    quality: schema.items.quality, source: schema.items.source,
    awards: sql<number>`(select count(*) from ${schema.lootAwards} a where a.item_id = "items"."id" and a.status = 'confirmed')`,
    lastAwardAt: sql<string | null>`(select max(a.awarded_at) from ${schema.lootAwards} a where a.item_id = "items"."id" and a.status = 'confirmed')`
  }).from(schema.items).orderBy(schema.items.name)

  // Demande : un BiS coche obtenu ou deja porte au dernier scan est servi, sinon le joueur attend l'objet
  const entries = await db.select({ itemId: schema.bisEntries.itemId, rank: schema.bisEntries.rank, obtainedAt: schema.bisEntries.obtainedAt, wowItemId: schema.items.wowItemId, name: schema.items.name, equipment: schema.characters.equipment })
    .from(schema.bisEntries).innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId)).innerJoin(schema.characters, eq(schema.characters.id, schema.bisEntries.characterId))
  const frNames = await frNamesOf(entries.map(e => e.wowItemId))
  const demand = new Map<number, { wishers: number, topWishers: number, served: number }>()
  for (const e of entries) {
    const d = demand.get(e.itemId) ?? { wishers: 0, topWishers: 0, served: 0 }
    if (e.obtainedAt || wornSlot({ ...e, frName: frNames.get(e.wowItemId ?? 0) }, e.equipment)) d.served++
    else { d.wishers++; if (e.rank === 1) d.topWishers++ }
    demand.set(e.itemId, d)
  }
  return rows.map((r) => {
    const d = demand.get(r.id) ?? { wishers: 0, topWishers: 0, served: 0 }
    return { ...r, ...d, awards: Number(r.awards), tension: tension(d.wishers) }
  })
})
