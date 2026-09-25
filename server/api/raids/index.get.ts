import { desc, eq, count } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select({
    id: schema.raidEvents.id,
    title: schema.raidEvents.title,
    startAt: schema.raidEvents.startAt,
    endAt: schema.raidEvents.endAt,
    leaderName: schema.raidEvents.leaderName,
    signups: count(schema.raidSignups.id)
  }).from(schema.raidEvents)
    .leftJoin(schema.raidSignups, eq(schema.raidSignups.eventId, schema.raidEvents.id))
    .groupBy(schema.raidEvents.id)
    .orderBy(desc(schema.raidEvents.startAt))
    .limit(50)
  return rows
})
