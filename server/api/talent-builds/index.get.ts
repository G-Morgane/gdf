import { and, desc, eq } from 'drizzle-orm'

/** Builds de talents d'une page classe x spe (?classe=warrior&spe=arms), ceux mis en avant d'abord. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const page = pageOf(q.classe, q.spe)
  const T = schema.talentBuilds
  return useDb().select().from(T).where(and(eq(T.className, page.className), eq(T.specSlug, page.specSlug))).orderBy(desc(T.featured), desc(T.createdAt))
})
