import { eq, asc, desc } from 'drizzle-orm'
import { summarize, windowsFrom } from '../../utils/advice'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const code = getRouterParam(event, 'code')!
  const db = useDb()
  const report = await db.query.logReports.findFirst({ where: eq(schema.logReports.code, code) })
  if (!report) throw createError({ statusCode: 404, statusMessage: 'Rapport inconnu' })
  const [perfs, advice] = await Promise.all([
    db.select().from(schema.playerPerformances).where(eq(schema.playerPerformances.reportCode, code)).orderBy(asc(schema.playerPerformances.fightId)),
    db.select().from(schema.performanceAdvice).where(eq(schema.performanceAdvice.reportCode, code)).orderBy(desc(schema.performanceAdvice.impact))
  ])

  // Agregat par joueur
  const byPlayer: Record<string, { characterName: string, className: string | null, specName: string | null, role: string | null, metric: string, fights: number, avgParse: number, bestParse: number, avgAmount: number, deaths: number, activePercent: number, flask: boolean, food: boolean }> = {}
  for (const p of perfs) {
    const a = (byPlayer[p.characterName] ??= { characterName: p.characterName, className: p.className, specName: p.specName, role: p.role, metric: p.metric, fights: 0, avgParse: 0, bestParse: 0, avgAmount: 0, deaths: 0, activePercent: 0, flask: true, food: true })
    a.fights++
    a.avgParse += p.parsePercent ?? 0
    a.bestParse = Math.max(a.bestParse, p.parsePercent ?? 0)
    a.avgAmount += p.amount ?? 0
    a.deaths += p.deaths
    a.activePercent += p.activePercent ?? 0
    a.flask &&= Boolean((p.details as any).flask)
    a.food &&= Boolean((p.details as any).food)
  }
  const summaries = Object.fromEntries(windowsFrom(perfs).map(w => [w.characterName, summarize(w)]))
  const players = Object.values(byPlayer).map((a) => {
    const s = summaries[a.characterName]!
    return {
      ...a, avgParse: Math.round(a.avgParse / a.fights), avgAmount: Math.round(a.avgAmount / a.fights), activePercent: Math.round(a.activePercent / a.fights),
      consumables: s.consumables,
      cooldownUsage: s.cooldowns.length ? Math.round(100 * s.cooldowns.reduce((t, c) => t + c.casts, 0) / s.cooldowns.reduce((t, c) => t + c.possible, 0)) : null,
      avoidRatio: s.avoidable ? Math.round(s.avoidable.ratio * 10) / 10 : null
    }
  }).sort((a, b) => b.avgParse - a.avgParse)

  const fights = (((report.raw as any)?.fights ?? []) as Array<{ id: number, name: string, kill: boolean, startTime: number, endTime: number }>).map(f => ({
    ...f, durationSec: Math.round((f.endTime - f.startTime) / 1000),
    avgParse: Math.round(perfs.filter(p => p.fightId === f.id).reduce((s, p, _, arr) => s + (p.parsePercent ?? 0) / arr.length, 0)),
    deaths: perfs.filter(p => p.fightId === f.id).reduce((s, p) => s + p.deaths, 0)
  }))

  const { raw, ...rest } = report
  return { report: rest, fights, players, perfs, advice }
})
