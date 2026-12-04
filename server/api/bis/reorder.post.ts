import { z } from 'zod'
import { and, eq, inArray } from 'drizzle-orm'

/** Nouvel ordre de priorite d'une liste BiS de case : le premier id devient la priorite 1. */
const Body = z.object({ characterId: z.number().int(), ids: z.array(z.number().int()).min(1).max(99) })

export default defineEventHandler(async (event) => {
  const { characterId, ids } = await readValidatedBody(event, Body.parse)
  await requireCharacterEditor(event, characterId)
  const db = useDb()
  const rows = await db.select({ id: schema.bisEntries.id }).from(schema.bisEntries)
    .where(and(eq(schema.bisEntries.characterId, characterId), inArray(schema.bisEntries.id, ids)))
  if (rows.length !== new Set(ids).size) throw createError({ statusCode: 400, statusMessage: 'Objet absent de la liste BiS' })
  await db.transaction(async tx => {
    for (const [i, id] of ids.entries()) await tx.update(schema.bisEntries).set({ rank: i + 1 }).where(eq(schema.bisEntries.id, id))
  })
  return { ok: true }
})
