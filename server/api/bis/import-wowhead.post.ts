import { z } from 'zod'
import { eq } from 'drizzle-orm'

/**
 * Remplit la liste BiS d'un personnage avec le premier objet de chaque emplacement de la liste Wowhead
 * (les deux premiers pour anneaux et bijoux). Remplace un import precedent, garde les objets ajoutes a la main.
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

  return fillBisList(characterId, picks.map(p => ({ itemId: p.item.id, note: `Wowhead ${p.rankLabel}` })))
})
