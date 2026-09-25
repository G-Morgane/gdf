import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

const bodySchema = z.object({
  raidSize: z.number().int().min(5).max(40).optional(),
  save: z.boolean().default(false)
})

/** Propose une composition a partir des inscrits Raid-Helper. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const body = bodySchema.parse(await readBody(event).catch(() => ({})))
  const { public: pub } = useRuntimeConfig()
  const db = useDb()

  const signups = await db.select().from(schema.raidSignups)
    .where(eq(schema.raidSignups.eventId, id))
  const present = signups.filter(s => !s.status || ['primary', 'bench', 'late', 'tentative'].includes(s.status))
  const candidates = present
    .filter(s => s.className)
    .map(s => ({
      name: s.name,
      className: normalizeClass(s.className!) ?? 'UNKNOWN',
      specName: s.specName ?? undefined,
      role: s.role ?? inferRole(s.className!, s.specName ?? undefined)
    }))
    .filter(c => !['ABSENCE', 'BENCH', 'LATE', 'TENTATIVE'].includes(c.className))

  const result = optimizeComposition(candidates, { raidSize: body.raidSize ?? pub.raidSize })

  if (body.save) {
    if (!user.isOfficer) throw createError({ statusCode: 403, statusMessage: 'Reserve aux officiers' })
    await db.insert(schema.raidCompositions).values({
      eventId: id, groups: result.groups, bench: result.bench, score: result.score, createdBy: user.id
    })
  }
  return result
})
