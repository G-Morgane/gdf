/** Un membre publie une rotation (ouverture + priorites) pour une spe. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const raw = await readBody(event)
  const page = pageOf(raw?.classe, raw?.spe)
  const parsed = RotationBody.safeParse(raw)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Rotation invalide' })
  const r = parsed.data
  checkRotation(page.className, r)
  const [row] = await useDb().insert(schema.rotations).values({
    className: page.className, specSlug: page.specSlug, title: r.title, kind: r.kind, notes: r.notes,
    opener: r.opener, priority: r.priority, featured: user.isOfficer ? (r.featured ?? false) : false,
    authorId: user.id, authorName: user.username
  }).returning()
  return row
})
