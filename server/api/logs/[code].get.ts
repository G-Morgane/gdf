import { eq, asc, desc, inArray } from 'drizzle-orm'
import { summarize, windowsFrom } from '../../utils/advice'
import type { PerfDetails } from '../../utils/gameplay'

interface RawFight { id: number, name: string, kill: boolean, startTime: number, endTime: number, bossPercentage?: number | null, averageItemLevel?: number | null }
interface Who { characterName: string, className: string | null }

const avgOf = (xs: number[]) => xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null
// WCL nomme « Melee » les coups blancs du boss
const abilityLabel = (a: string) => a === 'Melee' ? 'Corps à corps' : a

/**
 * Chronique d'une soiree de raid : vue d'ensemble, progression boss par boss (vie restante a chaque wipe),
 * causes de mort, hauts faits, tableau des joueurs, classement sur chaque kill et conseils.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const code = getRouterParam(event, 'code')!
  const db = useDb()
  const report = await db.query.logReports.findFirst({ where: eq(schema.logReports.code, code) })
  if (!report || (report.startAt && report.startAt < LOGS_SINCE)) throw createError({ statusCode: 404, statusMessage: 'Rapport inconnu' })
  const [perfs, advice] = await Promise.all([
    db.select().from(schema.playerPerformances).where(eq(schema.playerPerformances.reportCode, code)).orderBy(asc(schema.playerPerformances.fightId)),
    db.select().from(schema.performanceAdvice).where(eq(schema.performanceAdvice.reportCode, code)).orderBy(desc(schema.performanceAdvice.impact))
  ])
  const names = [...new Set(perfs.map(p => p.characterName))]
  const roster = names.length
    ? await db.select({ name: schema.characters.name, avatar: schema.characters.avatar, race: schema.characters.race }).from(schema.characters).where(inArray(schema.characters.name, names))
    : []
  const portrait = new Map(roster.map(c => [c.name, c]))
  const details = (p: typeof perfs[number]) => (p.details ?? {}) as PerfDetails

  // ---- Combats, regroupes par boss dans l'ordre de la soiree ----
  const rawFights = (((report.raw as any)?.fights ?? []) as RawFight[])
  const fights = rawFights.map((f) => {
    const mine = perfs.filter(p => p.fightId === f.id)
    const deathsInFight = mine.flatMap(p => (details(p).deathEvents ?? []).map(d => ({ characterName: p.characterName, className: p.className, atSec: d.atSec, ability: abilityLabel(d.ability) })))
      .sort((a, b) => a.atSec - b.atSec)
    return {
      id: f.id, name: f.name, kill: f.kill,
      durationSec: Math.round((f.endTime - f.startTime) / 1000),
      bossPercent: f.kill ? 0 : f.bossPercentage ?? null,
      deaths: deathsInFight.length,
      firstDeath: deathsInFight[0] ?? null,
      avgParse: avgOf(mine.filter(p => p.parsePercent != null).map(p => p.parsePercent!))
    }
  })
  const bosses: Array<{ name: string, killed: boolean, pulls: typeof fights, bestPercent: number | null, killDurationSec: number | null, wipeSec: number }> = []
  for (const f of fights) {
    let b = bosses.find(x => x.name === f.name)
    if (!b) bosses.push(b = { name: f.name, killed: false, pulls: [], bestPercent: null, killDurationSec: null, wipeSec: 0 })
    b.pulls.push(f)
    if (f.kill) { b.killed = true; b.killDurationSec = f.durationSec } else b.wipeSec += f.durationSec
    if (f.bossPercent != null) b.bestPercent = Math.min(b.bestPercent ?? 100, f.bossPercent)
  }

  // ---- Causes de mort et premiers a tomber ----
  const allDeaths = fights.flatMap(f => perfs.filter(p => p.fightId === f.id).flatMap(p => (details(p).deathEvents ?? []).map(d => ({ ...d, characterName: p.characterName }))))
  const causes = new Map<string, { ability: string, count: number, victims: Set<string> }>()
  for (const d of allDeaths) {
    const label = abilityLabel(d.ability)
    const c = causes.get(label) ?? { ability: label, count: 0, victims: new Set<string>() }
    c.count++
    c.victims.add(d.characterName)
    causes.set(label, c)
  }
  const deathCauses = [...causes.values()].sort((a, b) => b.count - a.count).slice(0, 8).map(c => ({ ability: c.ability, count: c.count, victims: [...c.victims] }))
  const firstFalls = new Map<string, Who & { count: number }>()
  for (const f of fights) {
    if (!f.firstDeath) continue
    const w = firstFalls.get(f.firstDeath.characterName) ?? { characterName: f.firstDeath.characterName, className: f.firstDeath.className, count: 0 }
    w.count++
    firstFalls.set(w.characterName, w)
  }

  // ---- Joueurs ----
  const byPlayer: Record<string, { characterName: string, className: string | null, specName: string | null, role: string | null, metric: string, fights: number, parsed: number, parseSum: number, bestParse: number | null, amountSum: number, killAmounts: number[], deaths: number, activeSum: number, potions: number }> = {}
  for (const p of perfs) {
    const a = (byPlayer[p.characterName] ??= { characterName: p.characterName, className: p.className, specName: p.specName, role: p.role, metric: p.metric, fights: 0, parsed: 0, parseSum: 0, bestParse: null, amountSum: 0, killAmounts: [], deaths: 0, activeSum: 0, potions: 0 })
    a.fights++
    // pas de parse sur un wipe : la moyenne ne porte que sur les combats classes
    if (p.parsePercent != null) {
      a.parsed++
      a.parseSum += p.parsePercent
      a.bestParse = Math.max(a.bestParse ?? 0, p.parsePercent)
    }
    a.amountSum += p.amount ?? 0
    if (details(p).kill && p.amount != null) a.killAmounts.push(p.amount)
    a.deaths += p.deaths
    a.activeSum += p.activePercent ?? 0
    const c = details(p).consumables
    if (c) a.potions += c.potions + c.protection
  }
  const summaries = Object.fromEntries(windowsFrom(perfs).map(w => [w.characterName, summarize(w)]))
  const players = Object.values(byPlayer).map((a) => {
    const s = summaries[a.characterName]!
    const pic = portrait.get(a.characterName)
    return {
      characterName: a.characterName, className: a.className, specName: a.specName, role: a.role, metric: a.metric,
      avatar: pic?.avatar ?? null, race: pic?.race ?? null,
      fights: a.fights, avgParse: a.parsed ? Math.round(a.parseSum / a.parsed) : null, bestParse: a.bestParse,
      avgAmount: Math.round(a.amountSum / a.fights), killAmount: a.killAmounts.length ? Math.round(a.killAmounts.reduce((t, x) => t + x, 0) / a.killAmounts.length) : null,
      deaths: a.deaths, activePercent: Math.round(a.activeSum / a.fights), potions: a.potions,
      firstFalls: firstFalls.get(a.characterName)?.count ?? 0,
      consumables: s.consumables,
      cooldownUsage: s.cooldowns.length ? Math.round(100 * s.cooldowns.reduce((t, c) => t + c.casts, 0) / s.cooldowns.reduce((t, c) => t + c.possible, 0)) : null,
      avoidRatio: s.avoidable ? Math.round(s.avoidable.ratio * 10) / 10 : null
    }
  }).sort((a, b) => (b.avgParse ?? -1) - (a.avgParse ?? -1))

  // ---- Classement sur chaque kill ----
  const kills = fights.filter(f => f.kill).map(f => ({
    id: f.id, name: f.name, durationSec: f.durationSec,
    rows: perfs.filter(p => p.fightId === f.id).map(p => ({ characterName: p.characterName, className: p.className, role: p.role, metric: p.metric, amount: Math.round(p.amount ?? 0), parse: p.parsePercent, deaths: p.deaths }))
      .sort((a, b) => b.amount - a.amount)
  }))

  // ---- Hauts faits de la soiree ----
  const pick = <T>(list: T[], score: (x: T) => number | null) => list.map(x => [x, score(x)] as const).filter(([, v]) => v != null).sort((a, b) => b[1]! - a[1]!)[0]
  const highlights: Array<{ key: string, title: string, caption: string, characterName: string, className: string | null, value: string }> = []
  const add = (key: string, title: string, caption: string, found: readonly [typeof players[number], number | null] | undefined, value: (v: number) => string) => {
    if (found) highlights.push({ key, title, caption, characterName: found[0].characterName, className: found[0].className, value: value(found[1]!) })
  }
  const dps = players.filter(p => p.metric === 'dps' && p.role !== 'Tank')
  add('blade', 'Lame la plus affûtée', 'Meilleur parse DPS', pick(dps, p => p.bestParse), v => `${v} %`)
  add('fury', 'Bras le plus lourd', 'Plus gros DPS moyen sur les kills', pick(dps, p => p.killAmount), v => `${v} DPS`)
  add('hands', 'Mains de la Lumière', 'Meilleur parse soigneur', pick(players.filter(p => p.role === 'Healer'), p => p.bestParse), v => `${v} %`)
  add('wall', 'Le Rempart', 'Meilleur parse tank', pick(players.filter(p => p.role === 'Tank'), p => p.bestParse), v => `${v} %`)
  add('alive', 'Increvable', 'Le moins de morts de la soirée', pick(players, p => -p.deaths), v => `${-v} mort${-v > 1 ? 's' : ''}`)
  add('alchemist', 'Alchimiste de la tablée', 'Le plus de potions et runes', pick(players, p => p.potions || null), v => `${v} gorgées`)
  add('first', 'Premier au tapis', 'Le plus souvent premier mort d\'un pull', pick(players, p => p.firstFalls || null), v => `${v} fois`)

  // ---- Vue d'ensemble ----
  const startMs = report.startAt?.getTime() ?? 0
  const endMs = report.endAt?.getTime() ?? startMs
  const ilvls = rawFights.map(f => f.averageItemLevel).filter((v): v is number => v != null)
  const overview = {
    durationSec: Math.round((endMs - startMs) / 1000),
    combatSec: fights.reduce((s, f) => s + f.durationSec, 0),
    wipeSec: fights.filter(f => !f.kill).reduce((s, f) => s + f.durationSec, 0),
    pulls: fights.length,
    kills: fights.filter(f => f.kill).length,
    wipes: fights.filter(f => !f.kill).length,
    bosses: bosses.length,
    bossesKilled: bosses.filter(b => b.killed).length,
    deaths: allDeaths.length,
    players: players.length,
    avgParse: avgOf(perfs.filter(p => p.parsePercent != null).map(p => p.parsePercent!)),
    avgItemLevel: ilvls.length ? Math.round(10 * ilvls.reduce((s, x) => s + x, 0) / ilvls.length) / 10 : null
  }

  const { raw, ...rest } = report
  return { report: rest, overview, bosses, deathCauses, highlights, players, kills, perfs, advice }
})
