import { and, desc, eq } from 'drizzle-orm'

/** Rotations d'une page classe x spe (?classe=warrior&spe=arms), celles mises en avant d'abord. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const page = pageOf(q.classe, q.spe)
  const T = schema.rotations
  return useDb().select().from(T).where(and(eq(T.className, page.className), eq(T.specSlug, page.specSlug))).orderBy(desc(T.featured), desc(T.createdAt))
})
