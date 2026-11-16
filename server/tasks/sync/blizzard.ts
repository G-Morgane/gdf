import { qualityFromBlizzard, statsFromBlizzard } from '#shared/utils/stats'
import { eq } from 'drizzle-orm'

export default defineTask({
  meta: { name: 'sync:blizzard', description: 'Importe le roster et les personnages depuis Battle.net' },
  async run() {
    if (!blizzardReady()) return { result: 'skipped: namespace Forever non configure (BLIZZARD_*)' }
    const db = useDb()
    const roster = await fetchGuildRoster()
    let updated = 0
    for (const m of roster.members) {
      const name = m.character.name
      const [profile, equipment] = await Promise.all([
        fetchCharacterProfile(name).catch(() => null),
        fetchCharacterEquipment(name).catch(() => null)
      ])
      const items = (equipment?.equipped_items ?? []).map(i => ({
        slot: i.slot?.type ?? '', itemId: i.item?.id ?? 0, name: i.name ?? '', itemLevel: i.level?.value, quality: qualityFromBlizzard(i.quality?.type),
        stats: statsFromBlizzard(i)
      }))
      const [row] = await db.insert(schema.characters).values({
        name, realm: m.character.realm.slug, className: CLASS_BY_ID[m.character.playable_class.id] ?? null,
        level: m.character.level, guildRankIndex: m.rank, averageItemLevel: profile?.average_item_level ?? null,
        equipment: items, source: 'blizzard', lastSeenAt: profile?.last_login_timestamp ? new Date(profile.last_login_timestamp) : null, updatedAt: new Date()
      }).onConflictDoUpdate({
        target: [schema.characters.name, schema.characters.realm],
        set: { level: m.character.level, guildRankIndex: m.rank, averageItemLevel: profile?.average_item_level ?? null, equipment: items, source: 'blizzard', updatedAt: new Date() }
      }).returning({ id: schema.characters.id })
      await db.insert(schema.characterSnapshots).values({
        characterId: row!.id, level: m.character.level, averageItemLevel: profile?.average_item_level ?? null, equipment: items, source: 'blizzard'
      })
      updated++
    }
    return { result: `${updated} personnage(s) mis a jour` }
  }
})
