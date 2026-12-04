import { eq } from 'drizzle-orm'

/** L'auteur ou un officier retire une ressource. */
export default defineEventHandler(async (event) => {
  const { row } = await editableResource(event)
  await useDb().delete(schema.classResources).where(eq(schema.classResources.id, row.id))
  return { ok: true }
})
