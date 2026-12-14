import { desc, eq, sql } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const reports = await db.select().from(schema.logReports).where(isCountedReport()).orderBy(desc(schema.logReports.startAt)).limit(50)
  const stats = await db.select({
    reportCode: schema.playerPerformances.reportCode,
    avgParse: sql<number>`avg(${schema.playerPerformances.parsePercent})`,
    deaths: sql<number>`sum(${schema.playerPerformances.deaths})`,
    players: sql<number>`count(distinct ${schema.playerPerformances.characterName})`
  }).from(schema.playerPerformances).groupBy(schema.playerPerformances.reportCode)
  const byCode = Object.fromEntries(stats.map(s => [s.reportCode, s]))
  return reports.map(({ raw, ...r }) => {
    const fights = ((raw as any)?.fights ?? []) as Array<{ kill: boolean }>
    return { ...r, kills: fights.filter(f => f.kill).length, wipes: fights.filter(f => !f.kill).length, avgParse: Number(byCode[r.code]?.avgParse ?? 0), deaths: Number(byCode[r.code]?.deaths ?? 0), players: Number(byCode[r.code]?.players ?? 0) }
  })
})
