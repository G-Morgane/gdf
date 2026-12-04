import { eq } from 'drizzle-orm'

/** L'auteur ou un officier retire un build. */
export default defineEventHandler(async (event) => {
  const { row } = await editableRow(event, schema.talentBuilds)
  await useDb().delete(schema.talentBuilds).where(eq(schema.talentBuilds.id, row.id))
  return { ok: true }
})
