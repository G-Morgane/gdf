/** Niveau minimum pour viser le stuff de donjon niveau 60. */
const MIN_LEVEL = 55

/**
 * Vue guilde : pour chaque donjon, les membres qui y gagnent quelque chose, et un groupe de 5 propose.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const [chars, lists] = await Promise.all([db.select().from(schema.characters), loadSpecBis()])

  const members: GroupMember[] = []
  const unmapped: Array<{ name: string, className: string | null, specName: string | null }> = []
  const needs = new Map<number, { zoneName: string, entries: Array<GroupMember & { slots: number, items: Array<{ id: number, name: string, quality: number | null, boss: string | null }> }> }>()

  for (const c of chars) {
    if (c.level != null && c.level < MIN_LEVEL) continue
    const spec = wowheadSpec(c.className, c.specName)
    if (!spec || !lists[spec.key]) { if (c.className) unmapped.push({ name: c.name, className: c.className, specName: c.specName }); continue }
    const member: GroupMember = { name: c.name, className: c.className, specName: c.specName, role: spec.role, score: 0, helper: false }
    members.push(member)
    for (const d of dungeonPriorities(upgradesFor(c.equipment, lists[spec.key]!, isPhysicalSpec(spec)))) {
      const z = needs.get(d.zoneId) ?? needs.set(d.zoneId, { zoneName: d.zoneName, entries: [] }).get(d.zoneId)!
      z.entries.push({ ...member, score: d.score, slots: d.slots, items: d.upgrades.map(u => ({ id: u.item.id, name: u.item.name, quality: u.item.quality, boss: u.sourceName })) })
    }
  }

  const dungeons = [...needs.entries()].map(([zoneId, z]) => {
    const entries = z.entries.sort((a, b) => b.score - a.score)
    return {
      zoneId, zoneName: z.zoneName, players: entries.length, score: entries.reduce((s, e) => s + e.score, 0), entries,
      group: suggestGroup(entries, members)
    }
  }).sort((a, b) => b.score - a.score)

  return { dungeons, unmapped, imported: Object.keys(lists).length }
})
