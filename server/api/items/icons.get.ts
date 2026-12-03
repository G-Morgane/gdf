import { z } from 'zod'
import { inArray } from 'drizzle-orm'
import { wowheadItemIcon } from '../../utils/wowheadIcons'

const querySchema = z.object({
  ids: z.string().transform(s => [...new Set(s.split(',').map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 60))
})

/** Noms d'icones Wowhead par id d'objet du jeu : { [itemId]: 'inv_helmet_09' | null }. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { ids } = await getValidatedQuery(event, querySchema.parse)
  // Fiches deja importees (sync:wowhead-items) ; Wowhead n'est appele que pour les autres
  const stored = ids.length
    ? await useDb().select({ id: schema.wowheadItems.wowItemId, icon: schema.wowheadItems.icon }).from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, ids))
    : []
  const known = new Map(stored.filter(r => r.icon).map(r => [r.id, r.icon]))
  const entries = await Promise.all(ids.map(async id => [id, known.get(id) ?? await wowheadItemIcon(id).catch((e) => { console.warn(`[icons] objet ${id} :`, e?.cause ?? e); return null })] as const))
  return Object.fromEntries(entries) as Record<number, string | null>
})
