import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { ITEM_SLOTS } from '../../utils/loot'
import { STAT_KEYS, type StatKey } from '#shared/utils/stats'

const Body = z.object({
  name: z.string().trim().min(1).optional(),
  slot: z.enum(ITEM_SLOTS).nullish(),
  itemLevel: z.number().int().positive().nullish(),
  quality: z.number().int().min(0).max(5).nullish(),
  source: z.string().trim().nullish(),
  stats: z.partialRecord(z.enum(STAT_KEYS as [StatKey, ...StatKey[]]), z.number().int()).optional(),
  wowItemId: z.number().int().positive().nullish(),
})

export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, Body.parse)
  const [row] = await useDb().update(schema.items).set(body).where(eq(schema.items.id, id)).returning()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Objet inconnu' })
  return row
})
