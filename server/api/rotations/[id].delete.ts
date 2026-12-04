import { eq } from 'drizzle-orm'

/** L'auteur ou un officier retire une rotation. */
export default defineEventHandler(async (event) => {
  const { row } = await editableRow(event, schema.rotations)
  await useDb().delete(schema.rotations).where(eq(schema.rotations.id, row.id))
  return { ok: true }
})
