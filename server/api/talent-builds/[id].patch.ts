import { eq } from 'drizzle-orm'

/** L'auteur ou un officier modifie un build ; seul un officier le met en avant. */
export default defineEventHandler(async (event) => {
  const { user, row } = await editableRow(event, schema.talentBuilds)
  const parsed = BuildBody.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Build invalide' })
  const b = parsed.data
  const [updated] = await useDb().update(schema.talentBuilds).set({
    title: b.title, kind: b.kind, notes: b.notes, points: checkedPoints(row.className, b.points),
    featured: user.isOfficer && b.featured !== undefined ? b.featured : row.featured, updatedAt: new Date()
  }).where(eq(schema.talentBuilds.id, row.id)).returning()
  return updated
})
