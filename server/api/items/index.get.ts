import { sql } from 'drizzle-orm'
import { tension } from '../../utils/loot'

/** Catalogue d'objets avec la demande : joueurs en attente (BiS non obtenu), deja servis, attributions. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select({
    id: schema.items.id, name: schema.items.name, slot: schema.items.slot, itemLevel: schema.items.itemLevel,
    quality: schema.items.quality, source: schema.items.source,
    wishers: sql<number>`(select count(*) from ${schema.bisEntries} b where b.item_id = "items"."id" and b.obtained_at is null)`,
    topWishers: sql<number>`(select count(*) from ${schema.bisEntries} b where b.item_id = "items"."id" and b.obtained_at is null and b.rank = 1)`,
    served: sql<number>`(select count(*) from ${schema.bisEntries} b where b.item_id = "items"."id" and b.obtained_at is not null)`,
    awards: sql<number>`(select count(*) from ${schema.lootAwards} a where a.item_id = "items"."id" and a.status = 'confirmed')`,
    lastAwardAt: sql<string | null>`(select max(a.awarded_at) from ${schema.lootAwards} a where a.item_id = "items"."id" and a.status = 'confirmed')`
  }).from(schema.items).orderBy(schema.items.name)
  return rows.map(r => {
    const wishers = Number(r.wishers)
    return { ...r, wishers, topWishers: Number(r.topWishers), served: Number(r.served), awards: Number(r.awards), tension: tension(wishers) }
  })
})
