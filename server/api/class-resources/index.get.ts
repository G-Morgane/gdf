import { and, desc, eq, isNull, or, sql } from 'drizzle-orm'

/**
 * Sans parametre : nombre de ressources par classe et par spe (accueil du coin des classes).
 * Avec ?classe=warrior&spe=arms : les ressources de la page, celles de la spe et celles de toute la classe.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const q = getQuery(event)
  if (!q.classe) {
    const rows = await db.select({ className: schema.classResources.className, specSlug: schema.classResources.specSlug, n: sql<number>`count(*)` })
      .from(schema.classResources).groupBy(schema.classResources.className, schema.classResources.specSlug)
    return { counts: rows.map(r => ({ ...r, n: Number(r.n) })) }
  }
  const page = guidePage(String(q.classe), String(q.spe ?? ''))
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Classe ou spé inconnue' })
  const T = schema.classResources
  const resources = await db.select().from(T)
    .where(and(eq(T.className, page.className), or(eq(T.specSlug, page.specSlug), isNull(T.specSlug))))
    .orderBy(desc(T.pinned), desc(T.createdAt))
  return { page, resources }
})
