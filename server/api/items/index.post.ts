import { z } from 'zod'
import { ITEM_SLOTS } from '../../utils/loot'
import { STAT_KEYS, type StatKey } from '#shared/utils/stats'

const Body = z.object({
  name: z.string().trim().min(1),
  slot: z.enum(ITEM_SLOTS).nullish(),
  itemLevel: z.number().int().positive().nullish(),
  quality: z.number().int().min(0).max(5).nullish(),
  source: z.string().trim().nullish(),
  stats: z.partialRecord(z.enum(STAT_KEYS as [StatKey, ...StatKey[]]), z.number().int()).optional(),
  wowItemId: z.number().int().positive().nullish(),
})

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const body = await readValidatedBody(event, Body.parse)
  const db = useDb()
  const existing = await db.query.items.findFirst({ where: (i, { eq }) => eq(i.name, body.name) })
  if (existing) throw createError({ statusCode: 409, statusMessage: 'Objet déjà au catalogue' })
  const [row] = await db.insert(schema.items).values({ ...body, quality: body.quality ?? 4 }).returning()
  return row
})
