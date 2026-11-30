import { z } from 'zod'
import { eq } from 'drizzle-orm'

/**
 * Ajoute a la liste BiS d'un personnage le premier objet de chaque emplacement de la liste Wowhead
 * (les deux premiers pour anneaux et bijoux). N'ecrase rien : les objets deja dans sa liste sont gardes tels quels.
 */
const Body = z.object({ characterId: z.number().int() })

export default defineEventHandler(async (event) => {
  const { characterId } = await readValidatedBody(event, Body.parse)
  await requireCharacterEditor(event, characterId)
  const db = useDb()
  const c = await db.query.characters.findFirst({ where: eq(schema.characters.id, characterId) })
  const spec = wowheadSpec(c?.className, c?.specName)
  if (!c || !spec) throw createError({ statusCode: 400, statusMessage: 'Spécialisation sans liste Wowhead' })
  const rows = (await loadSpecBis(spec.key))[spec.key] ?? []
  if (!rows.length) throw createError({ statusCode: 400, statusMessage: 'Liste Wowhead pas encore importée' })

  const bySlot: Record<string, SpecBisRow[]> = {}
  for (const r of rows) (bySlot[r.slot] ??= []).push(r)
  const picks = Object.entries(bySlot).flatMap(([slot, list]) => list.sort((a, b) => a.position - b.position).slice(0, slot === 'FINGER' || slot === 'TRINKET' ? 2 : 1))

  const existing = await db.select({ itemId: schema.bisEntries.itemId }).from(schema.bisEntries).where(eq(schema.bisEntries.characterId, characterId))
  const have = new Set(existing.map(e => e.itemId))
  const toAdd = picks.filter(p => !have.has(p.item.id))
  if (toAdd.length) {
    await db.insert(schema.bisEntries).values(toAdd.map(p => ({ characterId, itemId: p.item.id, rank: 1, note: `Wowhead ${p.rankLabel}` }))).onConflictDoNothing()
  }
  return { added: toAdd.length, skipped: picks.length - toAdd.length }
})
