import { and, desc, eq, inArray } from 'drizzle-orm'

/**
 * Pret pour le raid : pour chaque inscrit relie a un perso, ce que montrent le dernier scan de l'addon
 * (enchantements, niveau d'objet, date) et le dernier raid logge (flacon ou elixirs, nourriture).
 */

/** Cases ou un enchantement est attendu (tete, epaules et jambes : enchantements de reputation, pas comptes). */
const ENCHANT_SLOTS = ['BACK', 'CHEST', 'WRIST', 'HANDS', 'FEET', 'MAIN_HAND']

/** Le lien d'objet du jeu porte l'enchantement en 2e champ : |Hitem:12345:1508:...| */
const enchantOf = (link?: string) => Number(link?.match(/Hitem:\d+:(\d*)/)?.[1] || 0)

export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const names = [...new Set((await loadSignups(id)).map(s => s.characterName).filter((n): n is string => !!n))]
  if (!names.length) return {}
  const db = useDb()
  const [chars, perfs] = await Promise.all([
    db.select({ name: schema.characters.name, equipment: schema.characters.equipment, averageItemLevel: schema.characters.averageItemLevel, updatedAt: schema.characters.updatedAt })
      .from(schema.characters).where(inArray(schema.characters.name, names)),
    db.select({ characterName: schema.playerPerformances.characterName, reportCode: schema.playerPerformances.reportCode, title: schema.logReports.title, details: schema.playerPerformances.details })
      .from(schema.playerPerformances).innerJoin(schema.logReports, eq(schema.logReports.code, schema.playerPerformances.reportCode))
      .where(and(inArray(schema.playerPerformances.characterName, names), isCountedReport())).orderBy(desc(schema.logReports.startAt))
  ])

  const out: Record<string, {
    itemLevel: number | null, scanDays: number | null, missingEnchants: string[]
    lastRaid: { title: string | null, elixirs: boolean, food: boolean } | null
  }> = {}
  for (const c of chars) {
    // Dernier raid logge : un seul combat avec flacon (ou les deux elixirs) ou nourriture suffit
    const mine = perfs.filter(p => p.characterName === c.name)
    const last = mine.filter(p => p.reportCode === mine[0]?.reportCode && p.details.consumables)
    out[c.name] = {
      itemLevel: c.averageItemLevel,
      scanDays: c.equipment.length ? Math.floor((Date.now() - c.updatedAt.getTime()) / 86_400_000) : null,
      missingEnchants: c.equipment.length ? ENCHANT_SLOTS.filter((s) => { const e = c.equipment.find(x => x.slot === s); return !!e?.link && !enchantOf(e.link) }) : [],
      lastRaid: last.length
        ? { title: last[0]!.title, elixirs: last.some(p => hasElixirCoverage(p.details.consumables!)), food: last.some(p => p.details.consumables!.food) }
        : null
    }
  }
  return out
})
