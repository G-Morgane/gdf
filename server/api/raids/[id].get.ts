import { desc, eq } from 'drizzle-orm'

/**
 * Detail d'un raid : inscriptions (avec le perso relie) et feuille de raid.
 * Feuille = derniere composition enregistree, sinon proposition calculee a la volee par l'optimiseur.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const db = useDb()
  const raid = await db.query.raidEvents.findFirst({ where: eq(schema.raidEvents.id, id) })
  if (!raid) throw createError({ statusCode: 404, statusMessage: 'Raid inconnu' })
  const [signups, compositions] = await Promise.all([
    loadSignups(id),
    db.select().from(schema.raidCompositions).where(eq(schema.raidCompositions.eventId, id)).orderBy(desc(schema.raidCompositions.createdAt)).limit(5)
  ])

  const { public: pub, discordGuildId } = useRuntimeConfig()
  // Places : reglees par un officier pour ce raid, sinon valeur par defaut de la guilde
  const raidSize = raid.raidSize ?? pub.raidSize
  const saved = compositions[0]
  const proposal = saved ? null : optimizeComposition(raidCandidates(signups), { raidSize })
  const groups = sheetGroups(saved?.groups ?? proposal!.groups, signups)
  const placed = groups.flatMap(g => g.members)
  // Un officier peut placer quelqu'un de la reserve, des incertains ou des absents : il sort alors de ces listes
  const placedNames = new Set(placed.map(m => m.name))
  const notPlaced = signups.filter(s => !placedNames.has(s.name))
  // Debordement : inscrits presents sans place (plus d'inscrits que de places), mis en reserve par l'optimiseur
  const overflow = new Set(saved?.bench ?? proposal!.bench)

  const { raw, ...rest } = raid
  return {
    raid: rest,
    // Le message Raid-Helper porte l'id de l'evenement, dans le salon (ou fil) de l'evenement
    discordUrl: discordGuildId && raid.channelId ? `https://discord.com/channels/${discordGuildId}/${raid.channelId}/${raid.id}` : null,
    signups,
    sheet: {
      source: saved ? 'saved' as const : 'auto' as const,
      groups,
      raidSize,
      raidSizeIsDefault: raid.raidSize == null,
      targets: roleTargets(raidSize),
      counts: {
        members: placed.length,
        tanks: placed.filter(m => m.role === 'Tank').length,
        healers: placed.filter(m => m.role === 'Healer').length,
        dps: placed.filter(m => m.role === 'Melee' || m.role === 'Ranged').length
      },
      // Inscrits presents ni places ni en debordement : classe inconnue
      unplaced: signups.filter(s => (!s.status || ['primary', 'late'].includes(s.status)) && !placed.some(m => m.name === s.name) && !overflow.has(s.name)),
      // Reserve : mis en reserve sur Raid-Helper, plus le debordement (overflow = true)
      reserve: [
        ...notPlaced.filter(s => isReserve(s.status)).map(s => ({ ...s, overflow: false })),
        ...notPlaced.filter(s => overflow.has(s.name) && !isReserve(s.status)).map(s => ({ ...s, overflow: true }))
      ],
      tentative: notPlaced.filter(s => isTentative(s.status)),
      absent: notPlaced.filter(s => isAbsent(s.status))
    },
    compositions
  }
})
