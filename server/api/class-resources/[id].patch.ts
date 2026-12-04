import { eq } from 'drizzle-orm'

/** L'auteur ou un officier corrige une ressource ; seul un officier change l'epingle. */
export default defineEventHandler(async (event) => {
  const { user, row } = await editableResource(event)
  const parsed = ResourceBody.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Modification invalide' })
  const r = parsed.data
  const guide = GUIDE_CLASSES[row.className]
  // « Toutes les spes » decoche sur une ressource de classe : elle va a la spe de la page d'ou on la modifie
  const specSlug = r.allSpecs ? null : (row.specSlug ?? guide?.specs.find(s => s.slug === getQuery(event).spe)?.slug ?? guide?.specs[0]?.slug ?? null)
  const [updated] = await useDb().update(schema.classResources).set({
    category: r.category, title: r.title, url: r.url, body: r.body, specSlug,
    pinned: user.isOfficer && r.pinned !== undefined ? r.pinned : row.pinned, updatedAt: new Date()
  }).where(eq(schema.classResources.id, row.id)).returning()
  return updated
})
