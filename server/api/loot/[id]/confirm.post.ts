import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { recommend } from '../../../utils/loot'

const Body = z.object({
  equip: z.boolean().default(true),
  kind: z.enum(['bis', 'upgrade', 'offspec']).optional()
})

/** Valide un butin detecte par l'addon : il devient une attribution comme une autre. */
export default defineEventHandler(async (event) => {
  const user = await requireOfficer(event)
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, Body.parse)
  const db = useDb()
  const award = await db.query.lootAwards.findFirst({ where: eq(schema.lootAwards.id, id) })
  if (!award) throw createError({ statusCode: 404, statusMessage: 'Attribution inconnue' })
  if (award.status !== 'pending') throw createError({ statusCode: 409, statusMessage: 'Déjà validée' })
  const item = (await db.query.items.findFirst({ where: eq(schema.items.id, award.itemId) }))!
  // Score calcule avant de cocher le BiS, comme pour une attribution manuelle
  const reco = recommend(item, await candidatesFor(item)).find(r => r.characterId === award.characterId)
  const [row] = await db.update(schema.lootAwards).set({ status: 'confirmed', kind: body.kind ?? award.kind, score: reco?.score ?? null, awardedBy: user.username })
    .where(eq(schema.lootAwards.id, id)).returning()
  await applyAwardEffects(award.characterId, item, body.equip)
  return row
})
