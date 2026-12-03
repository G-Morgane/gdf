import { z } from 'zod'
import { eq } from 'drizzle-orm'

/**
 * Remplit la liste BiS d'un personnage avec la liste wowtbc.gg de sa spe (phase pre-raid).
 * Remplace un import precedent, garde les objets ajoutes a la main.
 */
const Body = z.object({ characterId: z.number().int() })

export default defineEventHandler(async (event) => {
  const { characterId } = await readValidatedBody(event, Body.parse)
  await requireCharacterEditor(event, characterId)
  const db = useDb()
  const c = await db.query.characters.findFirst({ where: eq(schema.characters.id, characterId) })
  const spec = wowheadSpec(c?.className, c?.specName)
  if (!c || !spec) throw createError({ statusCode: 400, statusMessage: 'Choisis d\'abord la spécialisation du personnage' })
  const picks = await fetchWowtbcBis(spec)
  const items = []
  for (const p of picks) items.push({ itemId: await catalogItem(p), note: 'wowtbc.gg BiS' })
  return fillBisList(characterId, items)
})
