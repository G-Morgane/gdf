import { and, desc, eq, gte, inArray, isNotNull, isNull, lt } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { averageItemLevel, equipItem, sameItem, type Candidate, type LootItem } from './loot'
import type { ItemStats } from '../../shared/utils/stats'

/** Nombre de raids passes pris en compte pour la presence. */
const ATTENDANCE_EVENTS = 6

/** Officier, ou proprietaire Discord du personnage. */
export async function requireCharacterEditor(event: H3Event, characterId: number) {
  const user = await requireUser(event)
  if (user.isOfficer) return user
  const c = await useDb().query.characters.findFirst({ where: eq(schema.characters.id, characterId) })
  if (c?.ownerDiscordId !== user.id) throw createError({ statusCode: 403, statusMessage: 'Réservé aux officiers ou au joueur' })
  return user
}

/** Presence sur les derniers raids passes, par perso (inscriptions reliees au roster, cf. signupLinks). */
export async function attendanceByCharacter(): Promise<Record<number, { present: number, total: number }>> {
  const db = useDb()
  const events = await db.select({ id: schema.raidEvents.id }).from(schema.raidEvents)
    .where(lt(schema.raidEvents.startAt, new Date())).orderBy(desc(schema.raidEvents.startAt)).limit(ATTENDANCE_EVENTS)
  if (!events.length) return {}
  const signups = await db.select({ characterId: schema.raidSignups.characterId, status: schema.raidSignups.status }).from(schema.raidSignups)
    .where(and(inArray(schema.raidSignups.eventId, events.map(e => e.id)), isNotNull(schema.raidSignups.characterId)))
  const out: Record<number, { present: number, total: number }> = {}
  for (const s of signups) {
    const a = (out[s.characterId!] ??= { present: 0, total: events.length })
    if (s.status === 'primary' || s.status === 'late') a.present++
  }
  return out
}

/** Noms francais des fiches Wowhead importees, par id du jeu (pour reconnaitre un objet porte). */
export async function frNamesOf(ids: Array<number | null>): Promise<Map<number, string>> {
  const wanted = [...new Set(ids.filter((id): id is number => !!id))]
  if (!wanted.length) return new Map()
  const rows = await useDb().select({ id: schema.wowheadItems.wowItemId, name: schema.wowheadItems.name }).from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, wanted))
  return new Map(rows.filter(r => r.name).map(r => [r.id, r.name!]))
}

/**
 * Candidats pour un objet : joueurs qui l'ont en BiS (non obtenu), plus les joueurs des memes classes
 * que ces demandeurs (ils peuvent le porter, il sera propose s'il ameliore leur stuff).
 */
export async function candidatesFor(item: LootItem): Promise<Candidate[]> {
  const db = useDb()
  const wishes = await db.select({ characterId: schema.bisEntries.characterId, rank: schema.bisEntries.rank, className: schema.characters.className })
    .from(schema.bisEntries).innerJoin(schema.characters, eq(schema.characters.id, schema.bisEntries.characterId))
    .where(and(eq(schema.bisEntries.itemId, item.id), isNull(schema.bisEntries.obtainedAt)))
  const obtained = await db.select({ characterId: schema.bisEntries.characterId }).from(schema.bisEntries)
    .where(and(eq(schema.bisEntries.itemId, item.id), isNotNull(schema.bisEntries.obtainedAt)))
  const classes = [...new Set(wishes.map(w => w.className).filter((c): c is string => Boolean(c)))]
  // Rang dans la liste de la case ; anneaux et bijoux : les deux premiers sont des BiS (deux cases)
  const top = item.slot === 'FINGER' || item.slot === 'TRINKET' ? 2 : 1
  const rankBy = Object.fromEntries(wishes.map(w => [w.characterId, Math.max(1, w.rank - top + 1)]))
  const excluded = new Set(obtained.map(o => o.characterId))

  const chars = await db.select().from(schema.characters)
  // Deja porte au dernier scan : rien a lui donner
  const known = { ...item, frName: (await frNamesOf([item.wowItemId])).get(item.wowItemId ?? 0) ?? null }
  for (const c of chars) if (c.equipment.some(e => sameItem(known, e))) excluded.add(c.id)
  const pool = chars.filter(c => !excluded.has(c.id) && (rankBy[c.id] != null || (c.className && classes.includes(c.className))))
  if (!pool.length) return []

  const since = new Date(Date.now() - 42 * 86400000)
  const [awards, attendance] = await Promise.all([
    db.select({ characterId: schema.lootAwards.characterId, awardedAt: schema.lootAwards.awardedAt }).from(schema.lootAwards)
      .where(and(inArray(schema.lootAwards.characterId, pool.map(c => c.id)), gte(schema.lootAwards.awardedAt, since), eq(schema.lootAwards.status, 'confirmed'))),
    attendanceByCharacter()
  ])
  return pool.map(c => ({
    characterId: c.id, name: c.name, className: c.className, specName: c.specName, isMain: c.isMain, equipment: c.equipment,
    bisRank: rankBy[c.id] ?? null,
    awards: awards.filter(a => a.characterId === c.id).map(a => a.awardedAt),
    attendance: attendance[c.id] ?? { present: 0, total: 0 }
  }))
}

/** Retrouve un objet par id, ou le cree a partir de son nom (saisie libre). */
export async function resolveItem(input: { itemId?: number, itemName?: string, slot?: string | null, itemLevel?: number | null, source?: string | null }) {
  const db = useDb()
  if (input.itemId) {
    const found = await db.query.items.findFirst({ where: eq(schema.items.id, input.itemId) })
    if (!found) throw createError({ statusCode: 404, statusMessage: 'Objet inconnu' })
    return found
  }
  const name = input.itemName?.trim()
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Objet manquant' })
  const [row] = await db.insert(schema.items).values({ name, slot: input.slot ?? null, itemLevel: input.itemLevel ?? null, source: input.source ?? null, quality: 4 })
    .onConflictDoUpdate({ target: schema.items.name, set: { name } }).returning()
  return row!
}

/** Effets d'une attribution confirmee : BiS coche obtenu, objet equipe sur la fiche (si demande). */
export async function applyAwardEffects(characterId: number, item: LootItem, equip: boolean) {
  const db = useDb()
  await db.update(schema.bisEntries).set({ obtainedAt: new Date() })
    .where(and(eq(schema.bisEntries.characterId, characterId), eq(schema.bisEntries.itemId, item.id)))
  if (!equip || !item.slot) return
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.id, characterId) })
  if (!character) return
  const equipment = equipItem(character.equipment, item)
  await db.update(schema.characters).set({ equipment, averageItemLevel: averageItemLevel(equipment), updatedAt: new Date() })
    .where(eq(schema.characters.id, characterId))
}

/** equipLoc du jeu (GetItemInfo) vers nos emplacements d'objet. */
const SLOT_BY_EQUIP_LOC: Record<string, string> = {
  INVTYPE_HEAD: 'HEAD', INVTYPE_NECK: 'NECK', INVTYPE_SHOULDER: 'SHOULDER', INVTYPE_CLOAK: 'BACK', INVTYPE_CHEST: 'CHEST', INVTYPE_ROBE: 'CHEST',
  INVTYPE_WRIST: 'WRIST', INVTYPE_HAND: 'HANDS', INVTYPE_WAIST: 'WAIST', INVTYPE_LEGS: 'LEGS', INVTYPE_FEET: 'FEET', INVTYPE_FINGER: 'FINGER',
  INVTYPE_TRINKET: 'TRINKET', INVTYPE_WEAPON: 'MAIN_HAND', INVTYPE_WEAPONMAINHAND: 'MAIN_HAND', INVTYPE_2HWEAPON: 'TWO_HAND',
  INVTYPE_WEAPONOFFHAND: 'OFF_HAND', INVTYPE_SHIELD: 'OFF_HAND', INVTYPE_HOLDABLE: 'OFF_HAND', INVTYPE_RANGED: 'RANGED',
  INVTYPE_RANGEDRIGHT: 'RANGED', INVTYPE_THROWN: 'RANGED', INVTYPE_RELIC: 'RANGED'
}

export interface DetectedLoot { player: string, itemId?: number, name: string, quality?: number, itemLevel?: number, equipLoc?: string, zone?: string, at: number, stats: ItemStats }

/** Fenetre de dedoublonnage : plusieurs raideurs avec l'addon voient le meme butin. */
const DEDUP_MS = 15 * 60 * 1000

/**
 * Transforme le butin vu en jeu en attributions a valider. Ignore les joueurs inconnus et les doublons
 * (meme joueur, meme objet, a moins de 15 min). Relie au raid Raid-Helper qui couvre l'heure du butin.
 */
export async function ingestDetectedLoot(loot: DetectedLoot[]) {
  const db = useDb()
  const result = { created: 0, duplicates: 0, unknownPlayers: [] as string[] }
  if (!loot.length) return result
  const chars = await db.select({ id: schema.characters.id, name: schema.characters.name }).from(schema.characters)
  const byName = Object.fromEntries(chars.map(c => [c.name.toLowerCase(), c.id]))
  const events = await db.select({ id: schema.raidEvents.id, startAt: schema.raidEvents.startAt, endAt: schema.raidEvents.endAt }).from(schema.raidEvents)

  for (const l of loot) {
    const characterId = byName[l.player.split('-')[0]!.toLowerCase()] // nom sans le royaume
    if (!characterId) { if (!result.unknownPlayers.includes(l.player)) result.unknownPlayers.push(l.player); continue }
    const at = new Date(l.at * 1000)

    // Objet : par id WoW, sinon par nom ; complete les infos manquantes
    let item = (l.itemId ? await db.query.items.findFirst({ where: eq(schema.items.wowItemId, l.itemId) }) : undefined)
      ?? await db.query.items.findFirst({ where: eq(schema.items.name, l.name) })
    const info = { wowItemId: l.itemId ?? null, quality: l.quality ?? null, itemLevel: l.itemLevel ?? null, slot: SLOT_BY_EQUIP_LOC[l.equipLoc ?? ''] ?? null, stats: l.stats }
    if (!item) {
      [item] = await db.insert(schema.items).values({ name: l.name, source: l.zone ?? null, ...info }).returning()
    } else {
      const fill = Object.fromEntries(Object.entries(info).filter(([k, v]) => v != null && (k === 'stats' ? !Object.keys(item!.stats).length && Object.keys(v as object).length : item![k as keyof typeof item] == null)))
      if (Object.keys(fill).length) [item] = await db.update(schema.items).set(fill).where(eq(schema.items.id, item.id)).returning()
    }

    const near = await db.select({ id: schema.lootAwards.id }).from(schema.lootAwards).where(and(
      eq(schema.lootAwards.characterId, characterId), eq(schema.lootAwards.itemId, item!.id),
      gte(schema.lootAwards.awardedAt, new Date(at.getTime() - DEDUP_MS)), lt(schema.lootAwards.awardedAt, new Date(at.getTime() + DEDUP_MS))
    )).limit(1)
    if (near.length) { result.duplicates++; continue }

    const ev = events.find(e => at.getTime() >= e.startAt.getTime() - 3600_000 && at.getTime() <= (e.endAt ?? new Date(e.startAt.getTime() + 5 * 3600_000)).getTime() + 3600_000)
    const wish = await db.query.bisEntries.findFirst({ where: and(eq(schema.bisEntries.characterId, characterId), eq(schema.bisEntries.itemId, item!.id), isNull(schema.bisEntries.obtainedAt)) })
    await db.insert(schema.lootAwards).values({
      itemId: item!.id, characterId, eventId: ev?.id ?? null, kind: wish ? 'bis' : 'upgrade', status: 'pending', origin: 'addon',
      zone: l.zone ?? null, awardedBy: 'addon', awardedAt: at
    })
    result.created++
  }
  return result
}
