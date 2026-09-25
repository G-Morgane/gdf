import { asc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select().from(schema.characters).orderBy(asc(schema.characters.guildRankIndex), asc(schema.characters.name))
  return rows.map(({ officerNote, ...c }) => c)
})
