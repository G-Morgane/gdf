import { asc, getTableColumns, sql } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const { officerNote, ...cols } = getTableColumns(schema.characters)
  const rows = await db.select({
    ...cols,
    bisTotal: sql<number>`(select count(*) from ${schema.bisEntries} b where b.character_id = "characters"."id")`,
    bisObtained: sql<number>`(select count(*) from ${schema.bisEntries} b where b.character_id = "characters"."id" and b.obtained_at is not null)`,
    awards: sql<number>`(select count(*) from ${schema.lootAwards} a where a.character_id = "characters"."id" and a.status = 'confirmed')`,
    lastAwardAt: sql<string | null>`(select max(a.awarded_at) from ${schema.lootAwards} a where a.character_id = "characters"."id" and a.status = 'confirmed')`
  }).from(schema.characters).orderBy(asc(schema.characters.guildRankIndex), asc(schema.characters.name))
  return rows.map(r => ({ ...r, bisTotal: Number(r.bisTotal), bisObtained: Number(r.bisObtained), awards: Number(r.awards) }))
})
