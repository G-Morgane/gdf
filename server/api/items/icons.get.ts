import { z } from 'zod'
import { wowheadItemIcon } from '../../utils/wowheadIcons'

const querySchema = z.object({
  ids: z.string().transform(s => [...new Set(s.split(',').map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 60))
})

/** Noms d'icones Wowhead par id d'objet du jeu : { [itemId]: 'inv_helmet_09' | null }. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { ids } = await getValidatedQuery(event, querySchema.parse)
  const entries = await Promise.all(ids.map(async id => [id, await wowheadItemIcon(id).catch((e) => { console.warn(`[icons] objet ${id} :`, e?.cause ?? e); return null })] as const))
  return Object.fromEntries(entries) as Record<number, string | null>
})
