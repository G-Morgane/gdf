import { and, desc, eq } from 'drizzle-orm'
import { recommend, tension } from '../../utils/loot'

/** Fiche objet : demandeurs, historique d'attribution et recommandation classee. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const item = await db.query.items.findFirst({ where: eq(schema.items.id, id) })
  if (!item) throw createError({ statusCode: 404, statusMessage: 'Objet inconnu' })

  const [wishers, awards, candidates] = await Promise.all([
    db.select({ id: schema.bisEntries.id, rank: schema.bisEntries.rank, note: schema.bisEntries.note, obtainedAt: schema.bisEntries.obtainedAt, name: schema.characters.name, className: schema.characters.className, specName: schema.characters.specName })
      .from(schema.bisEntries).innerJoin(schema.characters, eq(schema.characters.id, schema.bisEntries.characterId))
      .where(eq(schema.bisEntries.itemId, id)).orderBy(schema.bisEntries.rank, schema.characters.name),
    db.select({ id: schema.lootAwards.id, kind: schema.lootAwards.kind, note: schema.lootAwards.note, awardedAt: schema.lootAwards.awardedAt, awardedBy: schema.lootAwards.awardedBy, score: schema.lootAwards.score, name: schema.characters.name, className: schema.characters.className })
      .from(schema.lootAwards).innerJoin(schema.characters, eq(schema.characters.id, schema.lootAwards.characterId))
      .where(and(eq(schema.lootAwards.itemId, id), eq(schema.lootAwards.status, 'confirmed'))).orderBy(desc(schema.lootAwards.awardedAt)),
    candidatesFor(item)
  ])
  const open = wishers.filter(w => !w.obtainedAt).length
  return { item, wishers, awards, recommendations: recommend(item, candidates), tension: tension(open) }
})
