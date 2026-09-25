import { eq } from 'drizzle-orm'

/** Vue metiers : chaque metier avec les personnages qui l'ont et leur niveau. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select({
    name: schema.professions.name,
    skill: schema.professions.skill,
    maxSkill: schema.professions.maxSkill,
    characterName: schema.characters.name,
    className: schema.characters.className
  }).from(schema.professions).innerJoin(schema.characters, eq(schema.characters.id, schema.professions.characterId))

  const byProfession: Record<string, typeof rows> = {}
  for (const r of rows) (byProfession[r.name] ??= []).push(r)
  for (const list of Object.values(byProfession)) list.sort((a, b) => b.skill - a.skill)
  return byProfession
})
