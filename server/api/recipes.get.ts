import { and, eq, isNotNull, ne, notInArray, or, sql, type SQL } from 'drizzle-orm'
import type { Reagent } from '../db/schema'

/** Minuscules sans accents, cote base (pas besoin de l'extension unaccent) */
const ACCENTS = 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ'
const PLAIN = 'aaaaaaceeeeiiiinooooouuuuyyoaAAAAAACEEEEIIIINOOOOOUUUUY'
const flat = (col: SQL | unknown) => sql`lower(translate(${col}, ${ACCENTS}, ${PLAIN}))`
const flatJs = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Recettes des metiers : celles que la guilde connait (artisans), puis celles du catalogue que personne n'a encore
 * (crafters vide, known=false), sauf celles que Forever n'a pas. Objet fabrique, composants, noms francais / anglais.
 * ?profession=Alchimie : tout le livre de ce metier. ?q=crusader ou ?q=croisé (2 lettres minimum) : recherche
 * dans le nom du jeu, le nom anglais et le nom francais de Wowhead, sans tenir compte des accents.
 */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const { q = '', profession = '' } = getQuery(event) as { q?: string, profession?: string }
  const term = q.trim()
  if (!profession && term.length < 2) return []
  const filters: SQL[] = [ne(schema.recipes.professionName, '')]
  if (profession) filters.push(eq(schema.recipes.professionName, profession))
  if (term.length >= 2) {
    const like = `%${flatJs(term).replace(/[%_]/g, '')}%`
    filters.push(or(
      sql`${flat(schema.recipes.recipeName)} like ${like}`,
      sql`${flat(schema.recipeSpells.nameEn)} like ${like}`,
      sql`${flat(schema.recipeSpells.nameFr)} like ${like}`
    )!)
  }

  const query = () => useDb().select({
    recipeName: schema.recipes.recipeName,
    professionName: schema.recipes.professionName,
    recipeId: schema.recipes.recipeId,
    itemId: schema.recipes.itemId,
    icon: schema.wowheadItems.icon,
    quality: schema.wowheadItems.quality,
    spellIcon: schema.recipeSpells.icon,
    nameEn: schema.recipeSpells.nameEn,
    reagents: schema.recipeSpells.reagents,
    effect: schema.recipeSpells.effect,
    learnedAt: schema.recipeSpells.learnedAt,
    characterName: schema.characters.name,
    className: schema.characters.className
  }).from(schema.recipes)
    .innerJoin(schema.characters, eq(schema.characters.id, schema.recipes.characterId))
    .leftJoin(schema.wowheadItems, eq(schema.wowheadItems.wowItemId, schema.recipes.itemId))
    .leftJoin(schema.recipeSpells, eq(schema.recipeSpells.spellId, schema.recipes.recipeId))
    .where(and(...filters))
    .limit(3000)

  let rows = await query()
  // Livre d'un metier : les fiches manquantes sont lues tout de suite (une quarantaine au plus), puis la page les montre
  if (profession) {
    const missing = rows.filter(r => r.recipeId && !r.reagents).map(r => r.recipeId!)
    if (missing.length && await ensureRecipeSpells(missing, 40)) rows = await query()
  } else {
    // Recherche : les fiches manquantes de toute la guilde se completent en arriere-plan (noms anglais pour la suite)
    event.waitUntil(useDb().selectDistinct({ id: schema.recipes.recipeId }).from(schema.recipes)
      .leftJoin(schema.recipeSpells, eq(schema.recipeSpells.spellId, schema.recipes.recipeId))
      .where(and(isNotNull(schema.recipes.recipeId), sql`${schema.recipeSpells.spellId} is null`)).limit(40)
      .then(r => ensureRecipeSpells(r.map(x => x.id!), 40)).catch(() => {}))
  }

  type Out = { recipeName: string, nameEn: string | null, professionName: string, recipeId: number | null, itemId: number | null, icon: string | null, quality: number | null, reagents: Reagent[], effect: string | null, learnedAt: number | null, sources: number[] | null, known: boolean, crafters: Array<{ name: string, className: string | null }> }
  const grouped = new Map<string, Out>()
  for (const r of rows) {
    const key = `${r.professionName}::${r.recipeName}`
    let g = grouped.get(key)
    if (!g) {
      grouped.set(key, g = {
        recipeName: r.recipeName, nameEn: r.nameEn, professionName: r.professionName, recipeId: r.recipeId, itemId: r.itemId,
        icon: r.icon ?? r.spellIcon, quality: r.quality, reagents: r.reagents ?? [], effect: r.itemId ? null : r.effect,
        learnedAt: r.learnedAt, sources: null, known: true, crafters: []
      })
    }
    if (!g.crafters.some(c => c.name === r.characterName)) g.crafters.push({ name: r.characterName, className: r.className })
  }
  // Catalogue : les recettes que personne n'a, sauf celles que Forever n'a pas (forever=false)
  const knownIds = [...new Set(rows.map(r => r.recipeId).filter((id): id is number => !!id))]
  const knownNames = new Set([...grouped.values()].map(g => `${g.professionName}::${flatJs(g.recipeName)}`))
  const cat: SQL[] = [isNotNull(schema.recipeSpells.professionName), sql`${schema.recipeSpells.forever} is not false`]
  if (profession) cat.push(eq(schema.recipeSpells.professionName, profession))
  if (term.length >= 2) {
    const like = `%${flatJs(term).replace(/[%_]/g, '')}%`
    cat.push(or(sql`${flat(schema.recipeSpells.nameFr)} like ${like}`, sql`${flat(schema.recipeSpells.nameEn)} like ${like}`)!)
  }
  if (knownIds.length) cat.push(notInArray(schema.recipeSpells.spellId, knownIds))
  const catalog = await useDb().select({
    spellId: schema.recipeSpells.spellId, nameFr: schema.recipeSpells.nameFr, nameEn: schema.recipeSpells.nameEn,
    professionName: schema.recipeSpells.professionName, itemId: schema.recipeSpells.itemId, quality: schema.recipeSpells.quality,
    spellIcon: schema.recipeSpells.icon, icon: schema.wowheadItems.icon, itemQuality: schema.wowheadItems.quality,
    reagents: schema.recipeSpells.reagents, effect: schema.recipeSpells.effect, learnedAt: schema.recipeSpells.learnedAt, sources: schema.recipeSpells.sources
  }).from(schema.recipeSpells)
    .leftJoin(schema.wowheadItems, eq(schema.wowheadItems.wowItemId, schema.recipeSpells.itemId))
    .where(and(...cat)).limit(profession ? 1500 : 60)
  const unknown: Out[] = catalog
    .filter(c => c.nameFr && !knownNames.has(`${c.professionName}::${flatJs(c.nameFr)}`))
    .map(c => ({
      recipeName: c.nameFr!, nameEn: c.nameEn, professionName: c.professionName!, recipeId: c.spellId, itemId: c.itemId,
      icon: c.icon ?? c.spellIcon, quality: c.itemQuality ?? c.quality, reagents: c.reagents ?? [], effect: c.itemId ? null : c.effect,
      learnedAt: c.learnedAt, sources: c.sources, known: false, crafters: []
    }))

  // Connues d'abord ; puis du plus haut niveau requis au plus bas, comme le livre du jeu
  return [...grouped.values(), ...unknown].sort((a, b) => Number(b.known) - Number(a.known)
    || (b.learnedAt ?? 0) - (a.learnedAt ?? 0) || (b.quality ?? 1) - (a.quality ?? 1) || a.recipeName.localeCompare(b.recipeName, 'fr'))
})
