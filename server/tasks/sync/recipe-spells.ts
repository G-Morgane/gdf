import { isNotNull } from 'drizzle-orm'

/** Recettes lues par passage : l'API d'infobulles Wowhead est legere, mais on reste raisonnable. */
const PER_RUN = 300

export default defineTask({
  meta: { name: 'sync:recipe-spells', description: 'Importe les fiches Wowhead des recettes connues (noms FR et EN, composants)' },
  async run() {
    const rows = await useDb().selectDistinct({ id: schema.recipes.recipeId }).from(schema.recipes).where(isNotNull(schema.recipes.recipeId))
    const done = await ensureRecipeSpells(rows.map(r => r.id!), PER_RUN)
    return { result: `${done} fiche(s) de recette importée(s)` }
  }
})
