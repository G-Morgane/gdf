import { asc, eq, getTableColumns, sql } from 'drizzle-orm'
import { wornSlot } from '../utils/loot'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const { officerNote, ...cols } = getTableColumns(schema.characters)
  const rows = await db.select({
    ...cols,
    bisTotal: sql<number>`(select count(*) from ${schema.bisEntries} b where b.character_id = "characters"."id")`,
    awards: sql<number>`(select count(*) from ${schema.lootAwards} a where a.character_id = "characters"."id" and a.status = 'confirmed')`,
    lastAwardAt: sql<string | null>`(select max(a.awarded_at) from ${schema.lootAwards} a where a.character_id = "characters"."id" and a.status = 'confirmed')`
  }).from(schema.characters).orderBy(asc(schema.characters.guildRankIndex), asc(schema.characters.name))
  // BiS obtenus : coches a la main, ou portes au dernier scan (meme regle que la fiche)
  const entries = await db.select({ characterId: schema.bisEntries.characterId, obtainedAt: schema.bisEntries.obtainedAt, wowItemId: schema.items.wowItemId, name: schema.items.name })
    .from(schema.bisEntries).innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId))
  const frNames = await frNamesOf(entries.map(e => e.wowItemId))
  const equipment = new Map(rows.map(r => [r.id, r.equipment]))
  const obtained: Record<number, number> = {}
  for (const e of entries) {
    if (e.obtainedAt || wornSlot({ ...e, frName: frNames.get(e.wowItemId ?? 0) }, equipment.get(e.characterId) ?? [])) obtained[e.characterId] = (obtained[e.characterId] ?? 0) + 1
  }
  return rows.map(r => ({ ...r, bisTotal: Number(r.bisTotal), bisObtained: obtained[r.id] ?? 0, awards: Number(r.awards) }))
})
