import { desc, eq } from 'drizzle-orm'

/** Journal des attributions, le plus recent d'abord. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const limit = Math.min(500, Number(getQuery(event).limit ?? 100))
  return useDb().select({
    id: schema.lootAwards.id, status: schema.lootAwards.status, origin: schema.lootAwards.origin, zone: schema.lootAwards.zone, kind: schema.lootAwards.kind, note: schema.lootAwards.note, score: schema.lootAwards.score,
    awardedAt: schema.lootAwards.awardedAt, awardedBy: schema.lootAwards.awardedBy,
    itemId: schema.items.id, characterId: schema.characters.id, itemName: schema.items.name, itemLevel: schema.items.itemLevel, quality: schema.items.quality, slot: schema.items.slot,
    characterName: schema.characters.name, className: schema.characters.className, eventTitle: schema.raidEvents.title
  }).from(schema.lootAwards)
    .innerJoin(schema.items, eq(schema.items.id, schema.lootAwards.itemId))
    .innerJoin(schema.characters, eq(schema.characters.id, schema.lootAwards.characterId))
    .leftJoin(schema.raidEvents, eq(schema.raidEvents.id, schema.lootAwards.eventId))
    .orderBy(desc(schema.lootAwards.awardedAt)).limit(limit)
})
