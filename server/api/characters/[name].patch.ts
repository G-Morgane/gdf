import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { averageItemLevel } from '../../utils/loot'

const Gear = z.object({
  slot: z.string(),
  name: z.string().trim().min(1),
  itemLevel: z.number().int().positive().optional(),
  quality: z.number().int().min(0).max(5).optional(),
  itemId: z.number().int().default(0)
})
const Body = z.object({
  className: z.string().nullish(),
  specName: z.string().trim().nullish(),
  isMain: z.boolean().optional(),
  /** Case a modifier : objet, ou null pour la vider */
  gear: z.object({ slot: z.string(), item: Gear.omit({ slot: true }).nullable() }).optional()
})

/** Edition de la fiche : classe, spe, main/reroll, et stuff case par case. */
export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'name')!
  const db = useDb()
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.name, name) })
  if (!character) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })
  await requireCharacterEditor(event, character.id)
  const { gear, ...rest } = await readValidatedBody(event, Body.parse)

  const patch: Partial<typeof schema.characters.$inferInsert> = { ...rest, updatedAt: new Date() }
  if (gear) {
    const equipment = character.equipment.filter(e => e.slot !== gear.slot)
    if (gear.item) equipment.push({ slot: gear.slot, ...gear.item })
    patch.equipment = equipment
    patch.averageItemLevel = averageItemLevel(equipment)
  }
  const [row] = await db.update(schema.characters).set(patch).where(eq(schema.characters.id, character.id)).returning()
  return row
})
