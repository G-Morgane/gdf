import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const entry = await db.query.bisEntries.findFirst({ where: eq(schema.bisEntries.id, id) })
  if (!entry) throw createError({ statusCode: 404, statusMessage: 'Entrée inconnue' })
  await requireCharacterEditor(event, entry.characterId)
  await db.delete(schema.bisEntries).where(eq(schema.bisEntries.id, id))
  return { ok: true }
})
