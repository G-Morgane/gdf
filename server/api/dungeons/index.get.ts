import { eq, inArray } from 'drizzle-orm'
import type { Role } from '../../utils/wowheadBis'
import { wornSlot } from '../../utils/loot'

/** Niveau minimum pour viser le stuff de donjon niveau 60. */
const MIN_LEVEL = 55
/** Poids d'un objet de la liste BiS perso (choisi par le joueur) : plus fort qu'un objet « Great » du guide */
const LIST_WEIGHT = 3

interface NeedItem {
  id: number, wowItemId: number | null, name: string, quality: number | null, boss: string | null, inList: boolean, slot: string | null
  icon?: string | null, itemLevel?: number | null, binding?: string | null, stats?: ItemStats | null
}
type Entry = GroupMember & { avatar: string | null, race: string | null, slots: number, items: NeedItem[] }

/**
 * Vue guilde : pour chaque donjon, les membres qui y cherchent un objet, et un groupe de 5 propose.
 * Deux sources : le guide Wowhead de la spe (objets meilleurs que le stuff porte) et la liste BiS perso
 * (objets ni obtenus ni portes qui tombent dans ce donjon).
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const [chars, lists, bis] = await Promise.all([
    db.select().from(schema.characters),
    loadSpecBis(),
    db.select({ characterId: schema.bisEntries.characterId, obtainedAt: schema.bisEntries.obtainedAt, item: { id: schema.items.id, name: schema.items.name, quality: schema.items.quality, wowItemId: schema.items.wowItemId, slot: schema.items.slot, stats: schema.items.stats } })
      .from(schema.bisEntries).innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId))
  ])
  // Provenance des objets des listes perso (fiche Wowhead importee : zone et boss)
  const wowIds = [...new Set(bis.map(b => b.item.wowItemId).filter((id): id is number => !!id))]
  const fiches = new Map((wowIds.length
    ? await db.select({ id: schema.wowheadItems.wowItemId, name: schema.wowheadItems.name, zoneId: schema.wowheadItems.zoneId, zoneName: schema.wowheadItems.zoneName, sourceName: schema.wowheadItems.sourceName })
      .from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, wowIds))
    : []).map(f => [f.id, f]))

  const members: GroupMember[] = []
  const unmapped: Array<{ name: string, className: string | null, specName: string | null }> = []
  const needs = new Map<number, { zoneName: string, entries: Map<string, Entry> }>()
  const zone = (zoneId: number, zoneName: string) => needs.get(zoneId) ?? needs.set(zoneId, { zoneName, entries: new Map() }).get(zoneId)!

  for (const c of chars) {
    if (c.level != null && c.level < MIN_LEVEL) continue
    const spec = wowheadSpec(c.className, c.specName)
    const member: GroupMember = { name: c.name, className: c.className, specName: c.specName, role: (spec?.role ?? '') as Role, score: 0, helper: false }
    if (spec && lists[spec.key]) {
      members.push(member)
      for (const d of dungeonPriorities(upgradesFor(c.equipment, lists[spec.key]!, isPhysicalSpec(spec)))) {
        zone(d.zoneId, d.zoneName).entries.set(c.name, {
          ...member, avatar: c.avatar, race: c.race, score: d.score, slots: d.slots,
          items: d.upgrades.map(u => ({ id: u.item.id, wowItemId: u.item.wowItemId, name: u.item.name, quality: u.item.quality, boss: u.sourceName, inList: false, slot: u.slot, stats: u.item.stats as ItemStats | null }))
        })
      }
    } else if (c.className) unmapped.push({ name: c.name, className: c.className, specName: c.specName })

    // Liste BiS perso : ce qui reste a obtenir et tombe dans un donjon
    for (const b of bis) {
      if (b.characterId !== c.id || b.obtainedAt) continue
      const f = b.item.wowItemId ? fiches.get(b.item.wowItemId) : undefined
      if (!f?.zoneId || !DUNGEON_ZONES.has(f.zoneId)) continue
      if (wornSlot({ ...b.item, frName: f.name }, c.equipment)) continue
      const z = zone(f.zoneId, DUNGEON_NAMES[f.zoneId] ?? f.zoneName ?? `Zone ${f.zoneId}`)
      const e = z.entries.get(c.name) ?? z.entries.set(c.name, { ...member, avatar: c.avatar, race: c.race, score: 0, slots: 0, items: [] }).get(c.name)!
      const known = e.items.find(i => i.id === b.item.id)
      if (known) known.inList = true
      else { e.items.push({ id: b.item.id, wowItemId: b.item.wowItemId, name: b.item.name, quality: b.item.quality, boss: f.sourceName, inList: true, slot: b.item.slot, stats: b.item.stats }); e.slots++ }
      e.score += LIST_WEIGHT
    }
  }

  // Fiches Wowhead de tous les objets affiches : icone, nom francais, niveau, liaison et stats pour l'infobulle
  const shownIds = [...new Set([...needs.values()].flatMap(z => [...z.entries.values()].flatMap(e => e.items.map(i => i.wowItemId))).filter((id): id is number => !!id))]
  const cards = new Map((shownIds.length
    ? await db.select({ id: schema.wowheadItems.wowItemId, name: schema.wowheadItems.name, icon: schema.wowheadItems.icon, itemLevel: schema.wowheadItems.itemLevel, binding: schema.wowheadItems.binding, stats: schema.wowheadItems.stats })
      .from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, shownIds))
    : []).map(f => [f.id, f]))
  for (const z of needs.values()) for (const e of z.entries.values()) for (const i of e.items) {
    const card = i.wowItemId ? cards.get(i.wowItemId) : undefined
    if (!card) continue
    Object.assign(i, { name: card.name ?? i.name, icon: card.icon, itemLevel: card.itemLevel, binding: card.binding, stats: card.stats && Object.keys(card.stats).length ? card.stats : i.stats })
  }

  const dungeons = [...needs.entries()].map(([zoneId, z]) => {
    // Objets de la liste perso en tete
    const entries = [...z.entries.values()].map(e => ({ ...e, items: e.items.sort((a, b) => Number(b.inList) - Number(a.inList)) })).sort((a, b) => b.score - a.score)
    return {
      zoneId, zoneName: z.zoneName, players: entries.length, score: entries.reduce((s, e) => s + e.score, 0), entries,
      group: suggestGroup(entries.filter(e => members.some(m => m.name === e.name)), members)
    }
  }).sort((a, b) => b.score - a.score)

  // Tous les personnages et leur niveau : qui peut faire un donjon de sa tranche
  const roster = chars.filter(c => c.level != null).map(c => ({ name: c.name, className: c.className, level: c.level!, role: (wowheadSpec(c.className, c.specName)?.role ?? '') as Role | '' }))

  return { dungeons, unmapped, roster, imported: Object.keys(lists).length }
})
