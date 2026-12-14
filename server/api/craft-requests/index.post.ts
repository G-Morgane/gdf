import { z } from 'zod'

const Body = z.object({
  recipeName: z.string().trim().min(2, 'Nom de l\'objet trop court').max(120),
  professionName: z.string().trim().max(60).nullish(),
  wowItemId: z.number().int().positive().nullish(),
  quantity: z.number().int().min(1).max(200).default(1),
  note: z.string().trim().max(500).nullish(),
  forCharacter: z.string().trim().max(40).nullish()
})

/** Un membre passe commande d'un objet a fabriquer. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = Body.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Commande invalide' })
  const b = parsed.data
  const [row] = await useDb().insert(schema.craftRequests).values({
    recipeName: b.recipeName, professionName: b.professionName || null, wowItemId: b.wowItemId ?? null, quantity: b.quantity,
    note: b.note || null, forCharacter: b.forCharacter || null, requesterId: user.id, requesterName: user.username
  }).returning()
  // Annonce dans le salon des commandes, sans faire attendre la page
  event.waitUntil(syncCraftMessage(row!, getRequestURL(event).origin))
  return row
})
