import { eq, inArray, ne, or, sql } from 'drizzle-orm'

export interface Crafter { name: string, className: string | null }

/**
 * Artisans de la guilde qui savent fabriquer ces objets : par id d'objet fabrique (recette scannee par l'addon),
 * ou a defaut par nom (recette d'une ancienne version de l'addon, sans lien d'objet).
 * Renvoie deux index : par id d'objet et par nom en minuscules.
 */
export async function findCrafters(itemIds: number[], names: string[] = []) {
  const ids = [...new Set(itemIds.filter(n => n > 0))]
  const lower = [...new Set(names.map(n => n.toLowerCase()))]
  const byId = new Map<number, Crafter[]>()
  const byName = new Map<string, Crafter[]>()
  if (!ids.length && !lower.length) return { byId, byName }
  const conds = []
  if (ids.length) conds.push(inArray(schema.recipes.itemId, ids))
  if (lower.length) conds.push(inArray(sql`lower(${schema.recipes.recipeName})`, lower))
  const rows = await useDb().select({
    itemId: schema.recipes.itemId, recipeName: schema.recipes.recipeName, name: schema.characters.name, className: schema.characters.className
  }).from(schema.recipes).innerJoin(schema.characters, eq(schema.characters.id, schema.recipes.characterId))
    .where(sql`${ne(schema.recipes.professionName, '')} and (${or(...conds)})`)
  const add = <K>(map: Map<K, Crafter[]>, key: K, c: Crafter) => {
    const list = map.get(key) ?? []
    if (!list.some(x => x.name === c.name)) list.push(c)
    map.set(key, list)
  }
  for (const r of rows) {
    const c = { name: r.name, className: r.className }
    if (r.itemId) add(byId, r.itemId, c)
    add(byName, r.recipeName.toLowerCase(), c)
  }
  return { byId, byName }
}

/** Artisans d'un objet : par id, sinon par nom. */
export function craftersOf(index: Awaited<ReturnType<typeof findCrafters>>, itemId: number | null | undefined, name: string) {
  return (itemId && index.byId.get(itemId)) || index.byName.get(name.toLowerCase()) || []
}
