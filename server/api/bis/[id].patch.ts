import { eq } from 'drizzle-orm'
import { z } from 'zod'

const Body = z.object({
  rank: z.number().int().min(1).max(99).optional(),
  note: z.string().trim().nullish(),
  obtained: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, Body.parse)
  const db = useDb()
  const entry = await db.query.bisEntries.findFirst({ where: eq(schema.bisEntries.id, id) })
  if (!entry) throw createError({ statusCode: 404, statusMessage: 'Entrée inconnue' })
  await requireCharacterEditor(event, entry.characterId)
  const { obtained, ...rest } = body
  const [row] = await db.update(schema.bisEntries).set({ ...rest, ...(obtained === undefined ? {} : { obtainedAt: obtained ? new Date() : null }) })
    .where(eq(schema.bisEntries.id, id)).returning()
  return row
})
