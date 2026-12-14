import { desc, sql, gte, eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const [rosterStats] = await db.select({
    members: sql<number>`count(*)`,
    level60: sql<number>`count(*) filter (where ${schema.characters.level} >= 60)`,
    avgIlvl: sql<number>`avg(${schema.characters.averageItemLevel}) filter (where ${schema.characters.level} >= 60)`,
    activeWeek: sql<number>`count(*) filter (where ${schema.characters.lastSeenAt} > now() - interval '7 days')`
  }).from(schema.characters)
  const nextRaids = await db.select({ id: schema.raidEvents.id, title: schema.raidEvents.title, startAt: schema.raidEvents.startAt, leaderName: schema.raidEvents.leaderName, signups: sql<number>`count(${schema.raidSignups.id}) filter (where ${schema.raidSignups.status} = 'primary')` })
    .from(schema.raidEvents).leftJoin(schema.raidSignups, eq(schema.raidSignups.eventId, schema.raidEvents.id))
    .where(gte(schema.raidEvents.startAt, new Date())).groupBy(schema.raidEvents.id).orderBy(schema.raidEvents.startAt).limit(3)
  const lastReport = await db.query.logReports.findFirst({ where: isCountedReport(), orderBy: desc(schema.logReports.startAt) })
  let lastReportStats = null
  let topPlayers: Array<{ characterName: string, className: string | null, avgParse: number }> = []
  let advice: Array<{ characterName: string, severity: string, message: string }> = []
  if (lastReport) {
    const [s] = await db.select({ avgParse: sql<number>`avg(${schema.playerPerformances.parsePercent})`, deaths: sql<number>`sum(${schema.playerPerformances.deaths})` })
      .from(schema.playerPerformances).where(eq(schema.playerPerformances.reportCode, lastReport.code))
    const fights = ((lastReport.raw as any)?.fights ?? []) as Array<{ kill: boolean }>
    lastReportStats = { code: lastReport.code, title: lastReport.title, startAt: lastReport.startAt, avgParse: Math.round(Number(s?.avgParse ?? 0)), deaths: Number(s?.deaths ?? 0), kills: fights.filter(f => f.kill).length, wipes: fights.filter(f => !f.kill).length }
    topPlayers = (await db.select({ characterName: schema.playerPerformances.characterName, className: schema.playerPerformances.className, avgParse: sql<number>`avg(${schema.playerPerformances.parsePercent})` })
      .from(schema.playerPerformances).where(eq(schema.playerPerformances.reportCode, lastReport.code))
      .groupBy(schema.playerPerformances.characterName, schema.playerPerformances.className).orderBy(desc(sql`avg(${schema.playerPerformances.parsePercent})`)).limit(5))
      .map(p => ({ ...p, avgParse: Math.round(Number(p.avgParse)) }))
    advice = await db.select({ characterName: schema.performanceAdvice.characterName, severity: schema.performanceAdvice.severity, message: schema.performanceAdvice.message })
      .from(schema.performanceAdvice).where(eq(schema.performanceAdvice.reportCode, lastReport.code))
      .orderBy(sql`case ${schema.performanceAdvice.severity} when 'critical' then 0 when 'warning' then 1 else 2 end`).limit(6)
  }
  const professionCoverage = await db.select({ name: schema.professions.name, crafters: sql<number>`count(*) filter (where ${schema.professions.skill} >= 300)`, total: sql<number>`count(*)` })
    .from(schema.professions).groupBy(schema.professions.name).orderBy(schema.professions.name)
  return {
    roster: { members: Number(rosterStats?.members ?? 0), level60: Number(rosterStats?.level60 ?? 0), avgIlvl: Math.round(Number(rosterStats?.avgIlvl ?? 0)), activeWeek: Number(rosterStats?.activeWeek ?? 0) },
    nextRaids: nextRaids.map(r => ({ ...r, signups: Number(r.signups) })),
    lastReport: lastReportStats, topPlayers, advice,
    professionCoverage: professionCoverage.map(p => ({ ...p, crafters: Number(p.crafters), total: Number(p.total) }))
  }
})
