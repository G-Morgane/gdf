import { eq } from 'drizzle-orm'
import { z } from 'zod'

const bodySchema = z.object({
  raidSize: z.number().int().min(5).max(40).optional(),
  save: z.boolean().default(false)
})

/** Propose une composition a partir des inscrits Raid-Helper (reserve et incertains exclus). */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const body = bodySchema.parse(await readBody(event).catch(() => ({})))
  const { public: pub } = useRuntimeConfig()
  const db = useDb()

  // Memes regles que la feuille de raid (server/utils/raidSheet.ts) : presents, classe completee par le perso relie
  const signups = await loadSignups(id)
  const candidates = raidCandidates(signups)

  const raid = await db.query.raidEvents.findFirst({ where: eq(schema.raidEvents.id, id), columns: { raidSize: true } })
  const result = optimizeComposition(candidates, { raidSize: body.raidSize ?? raid?.raidSize ?? pub.raidSize })

  if (body.save) {
    if (!user.isOfficer) throw createError({ statusCode: 403, statusMessage: 'Reserve aux officiers' })
    await db.insert(schema.raidCompositions).values({
      eventId: id, groups: result.groups, bench: result.bench, score: result.score, createdBy: user.id
    })
  }
  // Groupes enrichis (avatar du perso relie) pour l'apercu dans la feuille de raid
  return { ...result, groups: sheetGroups(result.groups, signups) }
})
