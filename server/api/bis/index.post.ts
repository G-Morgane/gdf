import { z } from 'zod'
import { and, eq, inArray, max } from 'drizzle-orm'
import { ITEM_SLOTS } from '../../utils/loot'
import { bisGroupOfItem, bisGroupItemSlots } from '../../../shared/utils/bisSlots'

/**
 * Ajoute un objet a la liste BiS d'un personnage, en fin de liste de sa case (sauf rang donne).
 * L'objet vient du catalogue (itemId), d'un nom saisi, ou de l'objet porte (wowItemId + nom) : cree au catalogue s'il manque.
 */
const Body = z.object({
  characterId: z.number().int(),
  itemId: z.number().int().optional(),
  wowItemId: z.number().int().positive().optional(),
  itemName: z.string().trim().optional(),
  slot: z.enum(ITEM_SLOTS).nullish(),
  itemLevel: z.number().int().positive().nullish(),
  quality: z.number().int().min(0).max(7).nullish(),
  source: z.string().trim().nullish(),
  rank: z.number().int().min(1).max(99).optional(),
  note: z.string().trim().nullish()
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, Body.parse)
  await requireCharacterEditor(event, body.characterId)
  const db = useDb()
  let item = body.itemId || !body.wowItemId ? null : await db.query.items.findFirst({ where: eq(schema.items.wowItemId, body.wowItemId) })
  if (!item && body.wowItemId && body.itemName) {
    const [row] = await db.insert(schema.items).values({
      name: body.itemName, wowItemId: body.wowItemId, slot: body.slot ?? null, itemLevel: body.itemLevel ?? null, quality: body.quality ?? 4, source: body.source ?? null
    }).onConflictDoUpdate({ target: schema.items.name, set: { name: body.itemName } }).returning()
    item = row!
  }
  item ??= await resolveItem(body)

  // Sans rang : derniere place de la liste de sa case
  let rank = body.rank
  if (rank == null) {
    const group = bisGroupOfItem(item.slot)
    const [last] = group
      ? await db.select({ rank: max(schema.bisEntries.rank) }).from(schema.bisEntries).innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId))
        .where(and(eq(schema.bisEntries.characterId, body.characterId), inArray(schema.items.slot, bisGroupItemSlots(group))))
      : []
    rank = (last?.rank ?? 0) + 1
  }
  const [row] = await db.insert(schema.bisEntries).values({ characterId: body.characterId, itemId: item.id, rank, note: body.note ?? null })
    .onConflictDoUpdate({ target: [schema.bisEntries.characterId, schema.bisEntries.itemId], set: { rank, ...(body.note !== undefined && { note: body.note }) } })
    .returning()
  return { ...row, item }
})
