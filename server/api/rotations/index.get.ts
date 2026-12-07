import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { WOWHEAD_ROTATIONS_AUTHOR } from '../../utils/wowheadRotations'

/**
 * Rotations d'une page classe x spe (?classe=warrior&spe=arms) : celles mises en avant d'abord, puis celles
 * des guides Wowhead dans l'ordre du guide, puis celles des membres du plus recent au plus ancien.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const page = pageOf(q.classe, q.spe)
  const T = schema.rotations
  return useDb().select().from(T).where(and(eq(T.className, page.className), eq(T.specSlug, page.specSlug))).orderBy(
    desc(T.featured), desc(sql`${T.authorId} = ${WOWHEAD_ROTATIONS_AUTHOR}`),
    asc(sql`case when ${T.authorId} = ${WOWHEAD_ROTATIONS_AUTHOR} then ${T.id} end`), desc(T.createdAt)
  )
})
