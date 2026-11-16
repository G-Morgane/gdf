import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { recommend } from '../../utils/loot'

const Body = z.object({
  itemId: z.number().int(),
  characterId: z.number().int(),
  kind: z.enum(['bis', 'upgrade', 'offspec']).optional(),
  note: z.string().trim().nullish(),
  eventId: z.string().nullish(),
  equip: z.boolean().default(true) // met a jour le stuff du joueur
})

/** Attribue un objet : garde l'historique, coche le BiS obtenu, equipe l'objet sur la fiche. */
export default defineEventHandler(async (event) => {
  const user = await requireOfficer(event)
  const body = await readValidatedBody(event, Body.parse)
  const db = useDb()
  const item = await db.query.items.findFirst({ where: eq(schema.items.id, body.itemId) })
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.id, body.characterId) })
  if (!item || !character) throw createError({ statusCode: 404, statusMessage: 'Objet ou personnage inconnu' })

  const reco = recommend(item, await candidatesFor(item)).find(r => r.characterId === character.id)
  const [award] = await db.insert(schema.lootAwards).values({
    itemId: item.id, characterId: character.id, eventId: body.eventId ?? null,
    kind: body.kind ?? reco?.kind ?? 'offspec', score: reco?.score ?? null, note: body.note ?? null, awardedBy: user.username
  }).returning()

  await applyAwardEffects(character.id, item, body.equip)
  return award
})
