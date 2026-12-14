import { desc, eq, gte, inArray, or } from 'drizzle-orm'

/** Commandes d'artisanat : en attente et en cours, plus celles livrees ou annulees depuis 30 jours. Chacune avec ses artisans possibles. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000)
  const rows = await useDb().select().from(schema.craftRequests)
    .where(or(inArray(schema.craftRequests.status, ['open', 'accepted']), gte(schema.craftRequests.updatedAt, since)))
    .orderBy(desc(schema.craftRequests.createdAt))
    .limit(300)
  const index = await findCrafters(rows.map(r => r.wowItemId ?? 0), rows.map(r => r.recipeName))
  const icons = await iconsOf(rows.map(r => r.wowItemId ?? 0))
  return rows.map(r => ({ ...r, icon: (r.wowItemId && icons.get(r.wowItemId)) || null, crafters: craftersOf(index, r.wowItemId, r.recipeName) }))
})

async function iconsOf(ids: number[]) {
  const list = [...new Set(ids.filter(n => n > 0))]
  if (!list.length) return new Map<number, string | null>()
  const db = useDb()
  const [items, spells] = await Promise.all([
    db.select({ id: schema.wowheadItems.wowItemId, icon: schema.wowheadItems.icon }).from(schema.wowheadItems).where(inArray(schema.wowheadItems.wowItemId, list)),
    // En secours : icone de la recette qui fabrique l'objet
    db.selectDistinct({ id: schema.recipes.itemId, icon: schema.recipeSpells.icon }).from(schema.recipes)
      .innerJoin(schema.recipeSpells, eq(schema.recipeSpells.spellId, schema.recipes.recipeId)).where(inArray(schema.recipes.itemId, list))
  ])
  const out = new Map<number, string | null>(spells.map(s => [s.id!, s.icon]))
  for (const i of items) if (i.icon) out.set(i.id, i.icon)
  return out
}
