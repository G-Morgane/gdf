import { z } from 'zod'
import { ITEM_SLOTS } from '../../utils/loot'

/** Ajoute un objet a la liste BiS d'un personnage (cree l'objet s'il n'existe pas encore). */
const Body = z.object({
  characterId: z.number().int(),
  itemId: z.number().int().optional(),
  itemName: z.string().trim().optional(),
  slot: z.enum(ITEM_SLOTS).nullish(),
  itemLevel: z.number().int().positive().nullish(),
  source: z.string().trim().nullish(),
  rank: z.number().int().min(1).max(5).default(1),
  note: z.string().trim().nullish()
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, Body.parse)
  await requireCharacterEditor(event, body.characterId)
  const item = await resolveItem(body)
  const [row] = await useDb().insert(schema.bisEntries).values({ characterId: body.characterId, itemId: item.id, rank: body.rank, note: body.note ?? null })
    .onConflictDoUpdate({ target: [schema.bisEntries.characterId, schema.bisEntries.itemId], set: { rank: body.rank, note: body.note ?? null } })
    .returning()
  return { ...row, item }
})
