import { eq, desc, sql, inArray, and } from 'drizzle-orm'
import { buildContext, summarize, topAdvice, windowsFrom } from '../../utils/advice'
import { replacedItem } from '../../utils/loot'
import type { ConsumableCheck } from '../../utils/consumables'
import type { DeathEvent } from '../../utils/gameplay'

/** Nombre de rapports recents pris en compte pour l'analyse et le top 3 */
const ANALYSIS_REPORTS = 4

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
  const bisList = bis.map(b => {
    const current = replacedItem(b.item, character.equipment)
    const equipped = character.equipment.some(e => e.name.toLowerCase() === b.item.name.toLowerCase())
    return { ...b, current: current ?? null, ilvlGain: !equipped && b.item.itemLevel != null && current ? b.item.itemLevel - (current.itemLevel ?? 0) : null, equipped }
  })
  const canEdit = user.isOfficer || character.ownerDiscordId === user.id

  return { canEdit, bis: bisList, awards, character, professions: profs, recipes: recs, snapshots, performances, advice: adviceRows, analysis, bossHistory, recentFights, lastRaidRank }
})
