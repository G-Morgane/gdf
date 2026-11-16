import { and, eq } from 'drizzle-orm'

/** Annule une attribution (ou rejette un butin detecte) : retire l'historique et rouvre le BiS. Le stuff de la fiche n'est pas modifie. */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const [award] = await db.delete(schema.lootAwards).where(eq(schema.lootAwards.id, id)).returning()
  if (!award) throw createError({ statusCode: 404, statusMessage: 'Attribution inconnue' })
  // Un butin detecte jamais valide n'a rien coche : on ne rouvre le BiS que pour une attribution confirmee
  if (award.status === 'confirmed') await db.update(schema.bisEntries).set({ obtainedAt: null })
    .where(and(eq(schema.bisEntries.characterId, award.characterId), eq(schema.bisEntries.itemId, award.itemId)))
  return { ok: true }
})
