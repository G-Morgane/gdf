import { eq, desc, asc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const db = useDb()
  const raid = await db.query.raidEvents.findFirst({ where: eq(schema.raidEvents.id, id) })
  if (!raid) throw createError({ statusCode: 404, statusMessage: 'Raid inconnu' })
  const [signups, compositions] = await Promise.all([
    db.select().from(schema.raidSignups).where(eq(schema.raidSignups.eventId, id)).orderBy(asc(schema.raidSignups.position)),
    db.select().from(schema.raidCompositions).where(eq(schema.raidCompositions.eventId, id)).orderBy(desc(schema.raidCompositions.createdAt)).limit(5)
  ])
  const { raw, ...rest } = raid
  return { raid: rest, signups, compositions }
})
