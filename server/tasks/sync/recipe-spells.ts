import { isNotNull } from 'drizzle-orm'

/** Recettes lues par passage : l'API d'infobulles Wowhead est legere, mais on reste raisonnable. */
const PER_RUN = 300

export default defineTask({
  meta: { name: 'sync:recipe-spells', description: 'Fiches Wowhead Forever des recettes : celles des membres, puis vérification du catalogue Classic' },
  async run() {
    const rows = await useDb().selectDistinct({ id: schema.recipes.recipeId }).from(schema.recipes).where(isNotNull(schema.recipes.recipeId))
    const added = await ensureRecipeSpells(rows.map(r => r.id!), PER_RUN)
    const checked = await verifyCatalogOnForever(Math.max(0, PER_RUN - added))
    return { result: `${added} fiche(s) de recette importée(s), ${checked} recette(s) du catalogue vérifiée(s) sur Forever` }
  }
})
