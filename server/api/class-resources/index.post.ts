import { z } from 'zod'

const Body = z.object({ classe: z.string(), spe: z.string() }).passthrough()

/** Un membre ajoute un lien, une macro ou un conseil : publie tout de suite. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const raw = await readBody(event)
  const where = Body.parse(raw)
  const page = guidePage(where.classe, where.spe)
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Classe ou spé inconnue' })
  const parsed = ResourceBody.safeParse(raw)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Proposition invalide' })
  const r = parsed.data
  const [row] = await useDb().insert(schema.classResources).values({
    className: page.className, specSlug: r.allSpecs ? null : page.specSlug, category: r.category, title: r.title, url: r.url, body: r.body,
    pinned: user.isOfficer ? (r.pinned ?? false) : false, authorId: user.id, authorName: user.username
  }).returning()
  return row
})
