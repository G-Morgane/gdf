import { eq, inArray, max } from 'drizzle-orm'
import { itemSourceLabel } from '../../utils/wowheadItems'

/** Ameliorations d'un personnage selon la liste Wowhead de sa spe, et donjons a faire en priorite. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const name = getRouterParam(event, 'name')!
  const db = useDb()
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.name, name) })
  if (!character) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })
  const spec = wowheadSpec(character.className, character.specName)
  if (!spec) return { spec: null, url: null, syncedAt: null, upgrades: [], dungeons: [], others: [] }

  const [lists, [sync]] = await Promise.all([
    loadSpecBis(spec.key),
    db.select({ at: max(schema.specBis.syncedAt) }).from(schema.specBis).where(eq(schema.specBis.specKey, spec.key))
  ])
  // Fiche Wowhead importee (nom francais, niveau d'objet, stats) : infobulle de comparaison avec l'objet porte
  const raw = upgradesFor(character.equipment, lists[spec.key] ?? [], isPhysicalSpec(spec))
  const ids = [...new Set(raw.map(u => u.item.wowItemId).filter((id): id is number => !!id))]
  const fiches = ids.length ? await db.select().from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, ids)) : []
  const byId = new Map(fiches.filter(f => f.found).map(f => [f.wowItemId, f]))
  const upgrades = raw.map((u) => {
    const f = u.item.wowItemId ? byId.get(u.item.wowItemId) : undefined
    return {
      ...u,
      info: f
        ? { name: f.name, quality: f.quality, itemLevel: f.itemLevel, stats: f.stats, binding: f.binding, source: itemSourceLabel(f), bossFr: f.sourceType === 'drop' ? f.sourceName : null }
        : null
    }
  })
  return {
    spec: spec.key, role: spec.role, url: wowheadUrl(spec.key), syncedAt: sync?.at ?? null, imported: (lists[spec.key] ?? []).length > 0,
    upgrades, dungeons: dungeonPriorities(upgrades), others: upgrades.filter(u => u.sourceType !== 'dungeon')
  }
})
