import { eq } from 'drizzle-orm'

/** L'auteur ou un officier modifie une rotation ; seul un officier la met en avant. */
export default defineEventHandler(async (event) => {
  const { user, row } = await editableRow(event, schema.rotations)
  const parsed = RotationBody.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Rotation invalide' })
  const r = parsed.data
  checkRotation(row.className, r)
  const [updated] = await useDb().update(schema.rotations).set({
    title: r.title, kind: r.kind, notes: r.notes, opener: r.opener, priority: r.priority,
    featured: user.isOfficer && r.featured !== undefined ? r.featured : row.featured, updatedAt: new Date()
  }).where(eq(schema.rotations.id, row.id)).returning()
  return updated
})
