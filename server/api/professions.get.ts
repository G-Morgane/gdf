import { and, eq, isNotNull, ne, sql } from 'drizzle-orm'

/**
 * Atelier de la guilde : chaque metier (meme sans artisan) avec ses artisans, leur niveau, le nombre de recettes connues
 * de la guilde et le nombre de recettes du catalogue (toutes celles du metier, sauf celles que Forever n'a pas).
 * Les metiers du catalogue (shared/utils/professions) viennent d'abord, dans leur ordre ; ceux propres a Forever ensuite.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const [rows, counts, totals] = await Promise.all([
    db.select({
      name: schema.professions.name,
      skill: schema.professions.skill,
      maxSkill: schema.professions.maxSkill,
      characterName: schema.characters.name,
      className: schema.characters.className,
      isMain: schema.characters.isMain,
      updatedAt: schema.professions.updatedAt
    }).from(schema.professions).innerJoin(schema.characters, eq(schema.characters.id, schema.professions.characterId)),
    db.select({ name: schema.recipes.professionName, n: sql<number>`count(distinct ${schema.recipes.recipeName})::int` })
      .from(schema.recipes).where(ne(schema.recipes.professionName, '')).groupBy(schema.recipes.professionName),
    db.select({ name: schema.recipeSpells.professionName, n: sql<number>`count(*)::int` }).from(schema.recipeSpells)
      .where(and(isNotNull(schema.recipeSpells.professionName), sql`${schema.recipeSpells.forever} is not false`)).groupBy(schema.recipeSpells.professionName)
  ])

  const names = [...PROFESSIONS.map(p => p.name), ...new Set(rows.map(r => r.name).filter(n => !PROFESSIONS.some(p => p.name === n)))]
  return names.map((name) => {
    const artisans = rows.filter(r => r.name === name).sort((a, b) => b.skill - a.skill || a.characterName.localeCompare(b.characterName))
    return {
      name,
      slug: professionSlug(name),
      kind: professionDef(name).kind,
      artisans: artisans.map(({ name: _n, ...a }) => a),
      maxed: artisans.filter(a => a.skill >= PROFESSION_MAX_SKILL).length,
      recipeCount: counts.find(c => c.name === name)?.n ?? 0,
      catalogCount: totals.find(c => c.name === name)?.n ?? 0
    }
  })
})
