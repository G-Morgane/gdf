import { sql } from 'drizzle-orm'

/** Pause entre deux metiers : deux pages Wowhead chacun. */
const DELAY_MS = 2000

export default defineTask({
  meta: { name: 'sync:profession-recipes', description: 'Importe toutes les recettes de chaque métier depuis Wowhead Classic (connues ou non de la guilde), vérifiées ensuite sur Forever' },
  async run() {
    const db = useDb()
    const done: string[] = []
    const failed: string[] = []
    for (const [i, name] of Object.keys(CATALOG_PROFESSIONS).entries()) {
      if (i) await new Promise(r => setTimeout(r, DELAY_MS))
      try {
        const list = await fetchProfessionCatalog(name)
        for (const r of list) {
          const row = { ...r, found: true, fetchedAt: new Date() }
          // Fiche deja verifiee sur Forever (liste Forever ou infobulle) : rien n'est remplace, Forever a change
          // noms, composants et niveaux ; sinon tout vient de Classic, en attendant la verification
          const keep = <T>(col: T, value: unknown) => sql`case when ${schema.recipeSpells.forever} is true then ${col} else ${value} end`
          await db.insert(schema.recipeSpells).values(row).onConflictDoUpdate({
            target: schema.recipeSpells.spellId,
            set: {
              professionName: keep(schema.recipeSpells.professionName, r.professionName),
              itemId: keep(schema.recipeSpells.itemId, r.itemId),
              quality: keep(schema.recipeSpells.quality, r.quality),
              learnedAt: keep(schema.recipeSpells.learnedAt, r.learnedAt),
              skillColors: keep(schema.recipeSpells.skillColors, r.skillColors ? sql`${JSON.stringify(r.skillColors)}::jsonb` : null),
              trainer: keep(schema.recipeSpells.trainer, r.trainer),
              sources: keep(schema.recipeSpells.sources, r.sources ? sql`${JSON.stringify(r.sources)}::jsonb` : null),
              icon: sql`coalesce(${r.icon}, ${schema.recipeSpells.icon})`,
              nameFr: keep(schema.recipeSpells.nameFr, r.nameFr),
              nameEn: keep(schema.recipeSpells.nameEn, r.nameEn),
              reagents: keep(schema.recipeSpells.reagents, sql`${JSON.stringify(r.reagents)}::jsonb`),
              fetchedAt: keep(schema.recipeSpells.fetchedAt, new Date())
            }
          })
        }
        done.push(`${name} ${list.length}`)
      } catch (e: any) {
        failed.push(`${name} (${e?.message ?? e})`)
      }
    }
    return { result: `Recettes importées : ${done.join(', ') || 'aucune'}${failed.length ? `. Échecs : ${failed.join(', ')}` : ''}` }
  }
})
