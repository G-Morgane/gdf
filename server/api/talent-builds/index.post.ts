/** Un membre enregistre un build compose sur le calculateur : publie tout de suite. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const raw = await readBody(event)
  const page = pageOf(raw?.classe, raw?.spe)
  const parsed = BuildBody.safeParse(raw)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Build invalide' })
  const b = parsed.data
  const [row] = await useDb().insert(schema.talentBuilds).values({
    className: page.className, specSlug: page.specSlug, title: b.title, kind: b.kind, notes: b.notes,
    points: checkedPoints(page.className, b.points), featured: user.isOfficer ? (b.featured ?? false) : false,
    authorId: user.id, authorName: user.username
  }).returning()
  return row
})
