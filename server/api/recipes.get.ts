import { eq, ilike } from 'drizzle-orm'

/** Recherche de recette : qui sait fabriquer X ? */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { q = '' } = getQuery(event) as { q?: string }
  const db = useDb()
  const query = db.select({
    recipeName: schema.recipes.recipeName,
    professionName: schema.recipes.professionName,
    recipeId: schema.recipes.recipeId,
    itemId: schema.recipes.itemId,
    characterName: schema.characters.name,
    className: schema.characters.className
  }).from(schema.recipes).innerJoin(schema.characters, eq(schema.characters.id, schema.recipes.characterId))
  const rows = q.length >= 2 ? await query.where(ilike(schema.recipes.recipeName, `%${q}%`)).limit(300) : []

  const grouped: Record<string, { recipeName: string, professionName: string, crafters: Array<{ name: string, className: string | null }> }> = {}
  for (const r of rows) {
    const key = `${r.professionName}::${r.recipeName}`
    grouped[key] ??= { recipeName: r.recipeName, professionName: r.professionName, crafters: [] }
    grouped[key].crafters.push({ name: r.characterName, className: r.className })
  }
  return Object.values(grouped)
})
