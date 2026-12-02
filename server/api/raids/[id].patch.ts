import { eq } from 'drizzle-orm'
import { z } from 'zod'

/** Officier : nombre de places du raid (5 a 40), ou null pour revenir a la valeur par defaut de la guilde. */
const bodySchema = z.object({ raidSize: z.number().int().min(5).max(40).nullable() })

export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const id = getRouterParam(event, 'id')!
  const { raidSize } = await readValidatedBody(event, bodySchema.parse)
  const [row] = await useDb().update(schema.raidEvents).set({ raidSize }).where(eq(schema.raidEvents.id, id))
    .returning({ id: schema.raidEvents.id, raidSize: schema.raidEvents.raidSize })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Raid inconnu' })
  return row
})
