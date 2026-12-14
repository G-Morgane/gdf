import { eq, asc, desc } from 'drizzle-orm'
import { summarize, windowsFrom } from '../../utils/advice'

const avgOf = (xs: number[]) => xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null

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
  const byPlayer: Record<string, { characterName: string, className: string | null, specName: string | null, role: string | null, metric: string, fights: number, parsed: number, avgParse: number | null, bestParse: number | null, avgAmount: number, deaths: number, activePercent: number, flask: boolean, food: boolean }> = {}
  for (const p of perfs) {
    const a = (byPlayer[p.characterName] ??= { characterName: p.characterName, className: p.className, specName: p.specName, role: p.role, metric: p.metric, fights: 0, parsed: 0, avgParse: 0, bestParse: null, avgAmount: 0, deaths: 0, activePercent: 0, flask: true, food: true })
    a.fights++
    // pas de parse sur un wipe : la moyenne ne porte que sur les combats classes
    if (p.parsePercent != null) {
      a.parsed++
      a.avgParse! += p.parsePercent
      a.bestParse = Math.max(a.bestParse ?? 0, p.parsePercent)
    }
    a.avgAmount += p.amount ?? 0
    a.deaths += p.deaths
    a.activePercent += p.activePercent ?? 0
    a.flask &&= Boolean((p.details as any).flask)
    a.food &&= Boolean((p.details as any).food)
  }
  const summaries = Object.fromEntries(windowsFrom(perfs).map(w => [w.characterName, summarize(w)]))
  const players = Object.values(byPlayer).map((a) => {
    const s = summaries[a.characterName]!
    const { parsed, ...rest } = a
    return {
      ...rest, avgParse: parsed ? Math.round(a.avgParse! / parsed) : null, avgAmount: Math.round(a.avgAmount / a.fights), activePercent: Math.round(a.activePercent / a.fights),
      consumables: s.consumables,
      cooldownUsage: s.cooldowns.length ? Math.round(100 * s.cooldowns.reduce((t, c) => t + c.casts, 0) / s.cooldowns.reduce((t, c) => t + c.possible, 0)) : null,
      avoidRatio: s.avoidable ? Math.round(s.avoidable.ratio * 10) / 10 : null
    }
  }).sort((a, b) => (b.avgParse ?? -1) - (a.avgParse ?? -1))

  const fights = (((report.raw as any)?.fights ?? []) as Array<{ id: number, name: string, kill: boolean, startTime: number, endTime: number }>).map(f => ({
    ...f, durationSec: Math.round((f.endTime - f.startTime) / 1000),
    avgParse: avgOf(perfs.filter(p => p.fightId === f.id && p.parsePercent != null).map(p => p.parsePercent!)),
    deaths: perfs.filter(p => p.fightId === f.id).reduce((s, p) => s + p.deaths, 0)
  }))

  const { raw, ...rest } = report
  return { report: rest, fights, players, perfs, advice }
})
