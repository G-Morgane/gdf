import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { WOWHEAD_TALENTS_AUTHOR } from '../../utils/wowheadTalents'

/**
 * Builds de talents d'une page classe x spe (?classe=warrior&spe=arms) : ceux mis en avant d'abord,
 * puis les builds des guides Wowhead dans l'ordre du guide, puis ceux des membres du plus recent au plus ancien.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const page = pageOf(q.classe, q.spe)
  const T = schema.talentBuilds
  return useDb().select().from(T).where(and(eq(T.className, page.className), eq(T.specSlug, page.specSlug))).orderBy(
    desc(T.featured), desc(sql`${T.authorId} = ${WOWHEAD_TALENTS_AUTHOR}`),
    asc(sql`case when ${T.authorId} = ${WOWHEAD_TALENTS_AUTHOR} then ${T.id} end`), desc(T.createdAt)
  )
})
