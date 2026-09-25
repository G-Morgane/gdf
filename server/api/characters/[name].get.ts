import { eq, desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const name = getRouterParam(event, 'name')!
  const db = useDb()
  const character = await db.query.characters.findFirst({ where: eq(schema.characters.name, name) })
  if (!character) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })

  const [profs, recs, snapshots] = await Promise.all([
    db.select().from(schema.professions).where(eq(schema.professions.characterId, character.id)),
    db.select().from(schema.recipes).where(eq(schema.recipes.characterId, character.id)),
    db.select().from(schema.characterSnapshots).where(eq(schema.characterSnapshots.characterId, character.id)).orderBy(desc(schema.characterSnapshots.takenAt)).limit(30)
  ])
  if (!user.isOfficer) character.officerNote = null
  return { character, professions: profs, recipes: recs, snapshots }
})
