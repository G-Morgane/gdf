import { eq, max } from 'drizzle-orm'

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
  const upgrades = upgradesFor(character.equipment, lists[spec.key] ?? [])
  return {
    spec: spec.key, role: spec.role, url: wowheadUrl(spec.key), syncedAt: sync?.at ?? null, imported: (lists[spec.key] ?? []).length > 0,
    upgrades, dungeons: dungeonPriorities(upgrades), others: upgrades.filter(u => u.sourceType !== 'dungeon')
  }
})
