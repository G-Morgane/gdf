import { z } from 'zod'
import type { CompositionMember } from '../../../db/schema'

/**
 * Officier : enregistre une composition organisee a la main (glisser-deposer sur la feuille de raid).
 * Les membres sont reconstruits a partir des inscriptions (classe completee par le perso relie) ;
 * reserve = inscrits presents non places.
 */
const bodySchema = z.object({
  groups: z.array(z.object({ index: z.number().int().min(1).max(8), signupIds: z.array(z.string()).max(5) })).max(8)
})

export default defineEventHandler(async (event) => {
  const user = await requireOfficer(event)
  const id = getRouterParam(event, 'id')!
  const { groups } = await readValidatedBody(event, bodySchema.parse)
  const signups = await loadSignups(id)
  const byId = new Map(signups.map(s => [s.id, s]))

  const used = new Set<string>()
  const built = groups.map(g => ({
    index: g.index,
    members: g.signupIds.map((sid): CompositionMember => {
      const s = byId.get(sid)
      if (!s) throw createError({ statusCode: 400, statusMessage: `Inscription inconnue : ${sid}` })
      if (used.has(sid)) throw createError({ statusCode: 400, statusMessage: `${s.name} est place deux fois` })
      used.add(sid)
      const rh = s.className ? normalizeClass(s.className) : null
      const className = (rh && rh !== 'TANK' && rh !== 'UNKNOWN' ? rh : s.characterClass) ?? 'UNKNOWN'
      const specName = s.specName ?? s.character?.specName ?? undefined
      return { name: s.name, className, role: s.role ?? inferRole(className, specName), ...(specName ? { specName } : {}) }
    })
  })).filter(g => g.members.length)

  const bench = signups.filter(s => (!s.status || ['primary', 'late'].includes(s.status)) && !used.has(s.id)).map(s => s.name)
  await useDb().insert(schema.raidCompositions).values({
    eventId: id, groups: built, bench, score: scoreComposition(built), createdBy: user.id
  })
  return { ok: true }
})
