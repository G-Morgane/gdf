import { and, eq, ilike, inArray, isNull, or } from 'drizzle-orm'

/**
 * Ce qui manque a la guilde cote artisanat :
 * - raid : consommables et pieces de raid (RAID_CRAFTS) avec ceux qui savent les faire ;
 * - bis : pieces fabriquees des listes BiS des membres, pas encore obtenues, avec qui les veut et qui sait les faire.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()

  const bisRows = await db.select({
    itemName: schema.items.name,
    wowItemId: schema.items.wowItemId,
    itemSource: schema.items.source,
    quality: schema.items.quality,
    whName: schema.wowheadItems.name,
    icon: schema.wowheadItems.icon,
    whQuality: schema.wowheadItems.quality,
    sourceType: schema.wowheadItems.sourceType,
    sourceName: schema.wowheadItems.sourceName,
    characterName: schema.characters.name,
    className: schema.characters.className
  }).from(schema.bisEntries)
    .innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId))
    .innerJoin(schema.characters, eq(schema.characters.id, schema.bisEntries.characterId))
    .leftJoin(schema.wowheadItems, eq(schema.wowheadItems.wowItemId, schema.items.wowItemId))
    .where(and(isNull(schema.bisEntries.obtainedAt), or(eq(schema.wowheadItems.sourceType, 'craft'), ilike(schema.items.source, 'artisanat%'))))

  const raidSheets = await db.select({ id: schema.wowheadItems.wowItemId, name: schema.wowheadItems.name, icon: schema.wowheadItems.icon, quality: schema.wowheadItems.quality })
    .from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, RAID_CRAFTS.map(r => r.itemId)))

  const index = await findCrafters(
    [...RAID_CRAFTS.map(r => r.itemId), ...bisRows.map(b => b.wowItemId ?? 0)],
    [...RAID_CRAFTS.map(r => r.name), ...bisRows.map(b => b.itemName)]
  )

  const raid = RAID_CRAFTS.map((r) => {
    const sheet = raidSheets.find(s => s.id === r.itemId)
    return { ...r, name: sheet?.name ?? r.name, icon: sheet?.icon ?? null, quality: sheet?.quality ?? 1, crafters: craftersOf(index, r.itemId, sheet?.name ?? r.name) }
  })

  const bis = new Map<string, { name: string, wowItemId: number | null, icon: string | null, quality: number | null, profession: string | null, wantedBy: Crafter[], crafters: Crafter[] }>()
  for (const b of bisRows) {
    const name = b.whName ?? b.itemName
    let g = bis.get(name)
    if (!g) {
      const profession = b.sourceType === 'craft' && b.sourceName ? b.sourceName : null
      bis.set(name, g = { name, wowItemId: b.wowItemId, icon: b.icon, quality: b.whQuality ?? b.quality, profession, wantedBy: [], crafters: craftersOf(index, b.wowItemId, b.itemName) })
    }
    if (!g.wantedBy.some(w => w.name === b.characterName)) g.wantedBy.push({ name: b.characterName, className: b.className })
  }

  return { raid, bis: [...bis.values()].sort((a, b) => a.crafters.length - b.crafters.length || b.wantedBy.length - a.wantedBy.length) }
})
