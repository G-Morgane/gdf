import { itemSourceLabel } from '../../utils/wowheadItems'
import { eq, desc, sql, inArray, and } from 'drizzle-orm'
import { buildContext, summarize, topAdvice, windowsFrom } from '../../utils/advice'
import { replacedItem } from '../../utils/loot'
import type { ConsumableCheck } from '../../utils/consumables'
import type { DeathEvent } from '../../utils/gameplay'

/** Nombre de rapports recents pris en compte pour l'analyse et le top 3 */
const ANALYSIS_REPORTS = 4

/** Provenance lisible : « Ragnaros, Cœur du Magma », « Quête : ... », « Artisanat »... */
function describeSource(o: { sourceType: string, sourceName: string | null, zoneName: string | null }) {
  switch (o.sourceType) {
    case 'craft': return 'Artisanat'
    case 'pvp': return 'JcJ'
    case 'quest': return o.sourceName && o.sourceName !== 'Quête' ? `Quête : ${o.sourceName}` : 'Quête'
    case 'reputation': return o.sourceName ? `Réputation : ${o.sourceName}` : 'Réputation'
    default: return [o.sourceName, o.zoneName].filter((v, i, a) => v && a.indexOf(v) === i).join(', ') || null
  }
}

const PROFESSIONS_FR: Record<string, string> = {
  Alchemy: 'Alchimie', Blacksmithing: 'Forge', Enchanting: 'Enchantement', Engineering: 'Ingénierie',
  Leatherworking: 'Travail du cuir', Tailoring: 'Couture', Jewelcrafting: 'Joaillerie', Cooking: 'Cuisine'
}
const REP_FR: Record<string, string> = { Friendly: 'Amical', Honored: 'Honoré', Revered: 'Révéré', Exalted: 'Exalté' }
/** Nettoie un libelle importe (faction vide « (Alliance) ( ) », « Exalted with - », « Drop » sans detail) */
function tidySource(text: string | null) {
  if (!text) return null
  let t = text.replace(/\((Alliance|Horde)\)|\(\s*\)/g, '').replace(/\s+with\s*-?\s*$/, '').replace(/[\s,:-]+$/, '').replace(/\s{2,}/g, ' ').trim()
  t = t.replace(/\b(Friendly|Honored|Revered|Exalted)\b/, m => REP_FR[m]!)
  if (PROFESSIONS_FR[t]) return `Artisanat (${PROFESSIONS_FR[t]})`
  if (!t || /^(drop|butin|unknown|inconnue?)$/i.test(t) || /^(Réputation|Quête) :$/.test(t)) return null
  return t
}

interface RecentFight {
  id: number, reportCode: string, title: string | null, startAt: Date | null, encounterName: string | null, kill: boolean | null, durationSec: number | null
  parsePercent: number | null, amount: number | null, activePercent: number | null, deaths: number, deathEvents: DeathEvent[]
  consumables: ConsumableCheck | null, cooldownUsage: number | null, avoidRatio: number | null, overhealPercent: number | null
}

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const name = getRouterParam(event, 'name')!
  const db = useDb()
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.name, name) })
  if (!character) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })

  const [profs, recs, snapshots, perfRows, adviceRows, bis, awards] = await Promise.all([
    db.select().from(schema.professions).where(eq(schema.professions.characterId, character.id)),
    db.select().from(schema.recipes).where(eq(schema.recipes.characterId, character.id)),
    db.select().from(schema.characterSnapshots).where(eq(schema.characterSnapshots.characterId, character.id)).orderBy(desc(schema.characterSnapshots.takenAt)).limit(30),
    db.select({
      reportCode: schema.playerPerformances.reportCode, title: schema.logReports.title, startAt: schema.logReports.startAt, metric: schema.playerPerformances.metric,
      avgParse: sql<number>`avg(${schema.playerPerformances.parsePercent})`, bestParse: sql<number>`max(${schema.playerPerformances.parsePercent})`,
      deaths: sql<number>`sum(${schema.playerPerformances.deaths})`, activePercent: sql<number>`avg(${schema.playerPerformances.activePercent})`
    }).from(schema.playerPerformances).innerJoin(schema.logReports, eq(schema.logReports.code, schema.playerPerformances.reportCode))
      .where(eq(schema.playerPerformances.characterName, character.name))
      .groupBy(schema.playerPerformances.reportCode, schema.logReports.title, schema.logReports.startAt, schema.playerPerformances.metric)
      .orderBy(desc(schema.logReports.startAt)),
    db.select().from(schema.performanceAdvice).where(eq(schema.performanceAdvice.characterName, character.name)).orderBy(desc(schema.performanceAdvice.createdAt)),
    db.select({ id: schema.bisEntries.id, rank: schema.bisEntries.rank, note: schema.bisEntries.note, obtainedAt: schema.bisEntries.obtainedAt, item: schema.items })
      .from(schema.bisEntries).innerJoin(schema.items, eq(schema.items.id, schema.bisEntries.itemId))
      .where(eq(schema.bisEntries.characterId, character.id)).orderBy(schema.bisEntries.rank, schema.items.name),
    db.select({ id: schema.lootAwards.id, kind: schema.lootAwards.kind, note: schema.lootAwards.note, awardedAt: schema.lootAwards.awardedAt, item: schema.items })
      .from(schema.lootAwards).innerJoin(schema.items, eq(schema.items.id, schema.lootAwards.itemId))
      .where(and(eq(schema.lootAwards.characterId, character.id), eq(schema.lootAwards.status, 'confirmed'))).orderBy(desc(schema.lootAwards.awardedAt))
  ])
  if (!user.isOfficer) character.officerNote = null
  const performances = perfRows.map(r => ({ ...r, avgParse: Math.round(Number(r.avgParse)), bestParse: Number(r.bestParse), deaths: Number(r.deaths), activePercent: Math.round(Number(r.activePercent)) }))

  // Analyse sur les derniers raids : contexte guilde (medianes par classe) calcule sur les memes rapports
  const recentCodes = performances.slice(0, ANALYSIS_REPORTS).map(p => p.reportCode)
  let analysis = null
  let recentFights: RecentFight[] = []
  let lastRaidRank: { rank: number, of: number, metric: string } | null = null
  if (recentCodes.length) {
    const rows = await db.select().from(schema.playerPerformances).where(inArray(schema.playerPerformances.reportCode, recentCodes))
    const windows = windowsFrom(rows)
    const mine = windows.find(w => w.characterName === character.name)
    if (mine) analysis = { reports: recentCodes.length, fights: mine.fights.length, summary: summarize(mine), top: topAdvice(mine, buildContext(windows), 3) }

    // Detail combat par combat, du plus recent au plus ancien
    const reportInfo = Object.fromEntries(performances.map(p => [p.reportCode, { title: p.title, startAt: p.startAt }]))
    recentFights = rows.filter(r => r.characterName === character.name)
      .sort((x, y) => recentCodes.indexOf(x.reportCode) - recentCodes.indexOf(y.reportCode) || x.fightId - y.fightId)
      .map((r): RecentFight => {
        const d = r.details
        const cds = d.cooldowns?.filter(cd => cd.possible > 0 && (mine?.fights.some(f => f.details.cooldowns?.some(x => x.name === cd.name && x.casts > 0)) ?? false)) ?? []
        return {
          id: r.id, reportCode: r.reportCode, ...reportInfo[r.reportCode]!, encounterName: r.encounterName, kill: d.kill ?? null, durationSec: d.durationSec ?? null,
          parsePercent: r.parsePercent, amount: r.amount, activePercent: r.activePercent, deaths: r.deaths, deathEvents: d.deathEvents ?? [],
          consumables: d.consumables ?? null,
          cooldownUsage: cds.length ? Math.round(100 * Math.min(1, cds.reduce((t, c) => t + c.casts, 0) / cds.reduce((t, c) => t + c.possible, 0))) : null,
          avoidRatio: d.avoidable?.raidMedian ? Math.round(10 * d.avoidable.amount / d.avoidable.raidMedian) / 10 : null,
          overhealPercent: d.overhealPercent ?? null
        }
      })

    // Rang dans la guilde au dernier raid, parmi les joueurs de meme metrique (dps ou soins)
    const last = recentCodes[0]!
    const metric = rows.find(r => r.characterName === character.name && r.reportCode === last)?.metric
    const avgBy: Record<string, number[]> = {}
    for (const r of rows) if (r.reportCode === last && r.metric === metric && r.parsePercent != null) (avgBy[r.characterName] ??= []).push(r.parsePercent)
    const ranking = Object.entries(avgBy).map(([n, v]) => [n, v.reduce((t, x) => t + x, 0) / v.length] as const).sort((x, y) => y[1] - x[1])
    const pos = ranking.findIndex(([n]) => n === character.name)
    if (pos >= 0) lastRaidRank = { rank: pos + 1, of: ranking.length, metric: metric ?? 'dps' }
  }

  // Historique de parse par boss, du plus ancien au plus recent
  const bossRows = await db.select({ encounterName: schema.playerPerformances.encounterName, parsePercent: schema.playerPerformances.parsePercent, startAt: schema.logReports.startAt, reportCode: schema.playerPerformances.reportCode })
    .from(schema.playerPerformances).innerJoin(schema.logReports, eq(schema.logReports.code, schema.playerPerformances.reportCode))
    .where(and(eq(schema.playerPerformances.characterName, character.name), sql`${schema.playerPerformances.parsePercent} is not null`))
    .orderBy(schema.logReports.startAt)
  const bossHistory: Record<string, Array<{ startAt: Date | null, parse: number, reportCode: string }>> = {}
  for (const r of bossRows) (bossHistory[r.encounterName ?? '?'] ??= []).push({ startAt: r.startAt, parse: Math.round(r.parsePercent!), reportCode: r.reportCode })

  // Pour chaque BiS : objet porte qui serait remplace et gain d'iLvl, selon le stuff actuel
  // Un BiS porte au dernier scan est obtenu : reconnu par id du jeu, nom anglais ou nom francais (fiche Wowhead)
  const bisIds = [...new Set(bis.map(b => b.item.wowItemId).filter((id): id is number => !!id))]
  const frNames = new Map((bisIds.length ? await db.select({ id: schema.wowheadItems.wowItemId, name: schema.wowheadItems.name }).from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, bisIds)) : [])
    .map(f => [f.id, f.name?.toLowerCase()]))
  const worn = (item: typeof bis[number]['item']) => character.equipment.some(e => (item.wowItemId != null && e.itemId === item.wowItemId)
    || e.name.toLowerCase() === item.name.toLowerCase() || (item.wowItemId != null && e.name.toLowerCase() === frNames.get(item.wowItemId)))
  const newlyWorn = bis.filter(b => !b.obtainedAt && worn(b.item))
  if (newlyWorn.length) {
    const now = new Date()
    await db.update(schema.bisEntries).set({ obtainedAt: now }).where(inArray(schema.bisEntries.id, newlyWorn.map(b => b.id)))
    for (const b of newlyWorn) b.obtainedAt = now
  }
  const bisList = bis.map(b => {
    const current = replacedItem(b.item, character.equipment)
    const equipped = worn(b.item)
    return { ...b, current: current ?? null, ilvlGain: !equipped && b.item.itemLevel != null && current ? b.item.itemLevel - (current.itemLevel ?? 0) : null, equipped }
  })
  const canEdit = user.isOfficer || character.ownerDiscordId === user.id

  // Provenance des objets portes, pour leur infobulle
  const wowIds = [...new Set(character.equipment.map(e => e.itemId).filter(id => id > 0))]
  const equipmentSources: Record<number, string> = {}
  const equipmentBindings: Record<number, string> = {}
  if (wowIds.length) {
    const catalog = await db.select({ id: schema.items.id, wowItemId: schema.items.wowItemId, source: schema.items.source })
      .from(schema.items).where(inArray(schema.items.wowItemId, wowIds))
    const origins = catalog.length
      ? await db.select({ itemId: schema.specBis.itemId, sourceType: schema.specBis.sourceType, sourceName: schema.specBis.sourceName, zoneName: schema.specBis.zoneName })
        .from(schema.specBis).where(inArray(schema.specBis.itemId, catalog.map(c => c.id)))
      : []
    // D'abord la fiche Wowhead importee en base (en francais), sinon la liste BiS, sinon la source saisie au catalogue
    const imported = await db.select().from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, wowIds))
    for (const w of imported) {
      const t = itemSourceLabel(w)
      if (t) equipmentSources[w.wowItemId] = t
      if (w.binding) equipmentBindings[w.wowItemId] = w.binding
    }
    for (const c of catalog) {
      const o = origins.find(x => x.itemId === c.id)
      const text = o ? tidySource(describeSource(o)) : null
      if (c.wowItemId && text && !equipmentSources[c.wowItemId]) equipmentSources[c.wowItemId] = text
    }
    for (const c of catalog) if (c.wowItemId && !equipmentSources[c.wowItemId]) { const t = tidySource(c.source); if (t) equipmentSources[c.wowItemId] = t }
  }

  // Place des objets portes dans le guide Wowhead de la spe (BiS, proche, a remplacer)
  const spec = wowheadSpec(character.className, character.specName)
  const gear = spec ? gearRanks(character.equipment, (await loadSpecBis(spec.key))[spec.key] ?? []) : {}

  return { canEdit, gearRanks: gear, equipmentSources, equipmentBindings, bis: bisList, awards, character, professions: profs, recipes: recs, snapshots, performances, advice: adviceRows, analysis, bossHistory, recentFights, lastRaidRank }
})
