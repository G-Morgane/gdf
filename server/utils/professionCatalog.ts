/**
 * Catalogue complet des recettes d'un metier, lu sur les listes Wowhead Classic (les listes Forever sont refusees, 403).
 * Une page par langue : /classic/fr/spells/<professions|secondary-skills>/<metier>, et la meme en anglais.
 * Forever a change des recettes : chaque fiche est ensuite verifiee sur l'infobulle Forever (colonne forever,
 * sync:recipe-spells) qui donne les noms et composants de Forever, ou ecarte la recette si Forever ne l'a pas.
 * Chaque page porte « listviewspells = [...] » (les sorts) et « WH.Gatherer.addData(3, ...) » (objets : nom, icone, qualite).
 * Les recettes de Season of Discovery (seasonId) et les rangs du metier (sans composants) sont ecartes.
 * Sans dependance a Nitro : sert aussi aux scripts.
 */
import type { Reagent } from '../db/schema'

/**
 * Metiers qui ont des recettes, nom francais du jeu -> page Wowhead et identifiant de competence.
 * Seuls les sorts qui portent cette competence sont gardes (une mauvaise page renvoie une liste fourre-tout).
 */
export const CATALOG_PROFESSIONS: Record<string, { path: string, skill: number }> = {
  'Alchimie': { path: 'professions/alchemy', skill: 171 },
  'Forge': { path: 'professions/blacksmithing', skill: 164 },
  'Enchantement': { path: 'professions/enchanting', skill: 333 },
  'Ingénierie': { path: 'professions/engineering', skill: 202 },
  'Travail du cuir': { path: 'professions/leatherworking', skill: 165 },
  'Couture': { path: 'professions/tailoring', skill: 197 },
  'Minage': { path: 'professions/mining', skill: 186 },
  'Cuisine': { path: 'secondary-skills/cooking', skill: 185 },
  'Secourisme': { path: 'secondary-skills/first-aid', skill: 129 }
}

export interface CatalogRecipe {
  spellId: number
  professionName: string
  nameFr: string
  nameEn: string | null
  icon: string | null
  itemId: number | null
  quality: number | null
  reagents: Reagent[]
  learnedAt: number | null
  skillColors: number[] | null
  trainer: boolean
  sources: number[] | null
}

const UA = { 'User-Agent': 'Mozilla/5.0 (guild tool)' }

async function page(path: string, lang: 'fr' | 'en') {
  const res = await fetch(`https://www.wowhead.com/classic${lang === 'fr' ? '/fr' : ''}/spells/${path}`, { headers: UA })
  if (!res.ok) throw new Error(`Wowhead ${res.status} pour ${path} (${lang})`)
  return await res.text()
}

/** Le tableau JavaScript « listviewspells = [...]; » : objets aux cles parfois sans guillemets */
function spells(html: string): any[] {
  const start = html.indexOf('listviewspells =')
  if (start < 0) return []
  const from = html.indexOf('[', start)
  const to = html.indexOf('];', from) + 1
  return JSON.parse(html.slice(from, to).replace(/([{,])([a-zA-Z_]\w*):/g, '$1"$2":'))
}

/** Objets cites par la page (composants, objets fabriques) : id -> nom, icone, qualite */
function items(html: string, lang: 'fr' | 'en'): Map<number, { name: string, icon: string | null, quality: number | null }> {
  const out = new Map()
  const marker = 'WH.Gatherer.addData(3, '
  let at = html.indexOf(marker)
  while (at >= 0) {
    const from = html.indexOf('{', at)
    const to = html.indexOf(');', from)
    try {
      const data = JSON.parse(html.slice(from, to)) as Record<string, any>
      for (const [id, it] of Object.entries(data)) {
        const name = lang === 'fr' ? it.name_frfr : it.name_enus
        if (name) out.set(Number(id), { name, icon: it.icon ?? null, quality: it.quality ?? null })
      }
    } catch { /* bloc illisible : ignore */ }
    at = html.indexOf(marker, to)
  }
  return out
}

export async function fetchProfessionCatalog(professionName: string): Promise<CatalogRecipe[]> {
  const def = CATALOG_PROFESSIONS[professionName]
  if (!def) return []
  const fr = await page(def.path, 'fr')
  const en = await page(def.path, 'en')
  const frItems = items(fr, 'fr'), enItems = items(en, 'en')
  const enNames = new Map(spells(en).map(s => [s.id as number, s.name as string]))
  return spells(fr)
    .filter(s => !s.seasonId && Array.isArray(s.reagents) && s.reagents.length && Array.isArray(s.skill) && s.skill.includes(def.skill))
    .map((s) => {
      const itemId = Array.isArray(s.creates) ? Number(s.creates[0]) || null : null
      const made = itemId ? frItems.get(itemId) : undefined
      return {
        spellId: s.id,
        professionName,
        nameFr: s.name,
        nameEn: enNames.get(s.id) ?? null,
        icon: made?.icon?.toLowerCase() ?? null,
        itemId,
        quality: made?.quality ?? null,
        reagents: (s.reagents as [number, number][]).map(([id, count]) => ({
          itemId: id, count, name: frItems.get(id)?.name ?? enItems.get(id)?.name ?? `Objet ${id}`, nameEn: enItems.get(id)?.name
        })),
        // Seuil orange, comme pour Forever (foreverCatalogRows)
        learnedAt: Array.isArray(s.colors) ? Math.max(1, s.colors[0]) : typeof s.learnedat === 'number' && s.learnedat < 9999 ? s.learnedat : null,
        skillColors: Array.isArray(s.colors) ? s.colors : null,
        trainer: Array.isArray(s.source) && s.source.includes(6),
        sources: Array.isArray(s.source) ? s.source : null
      }
    })
}

/**
 * Catalogue Forever lu dans un navigateur (les pages Forever de Wowhead sont protegees contre les requetes de serveur) :
 * recipes = [spellId, metier, nomFr, nomEn, objetFabrique, niveau, couleurs, formateur, [[objet, nombre]], statut Forever, sources]
 * items = { id: [nomFr, nomEn, icone, qualite] }. Fait foi : noms et composants de Forever, forever=true.
 */
export type ForeverCatalog = {
  recipes: Array<[number, string, string, string | null, number | null, number | null, number[] | null, boolean, Array<[number, number]>, string | null, (number[] | null)?]>
  items: Record<string, [string | null, string | null, string | null, number | null]>
}

export function foreverCatalogRows(data: ForeverCatalog) {
  const item = (id: number | null) => id ? data.items[String(id)] : undefined
  return data.recipes
    .filter(r => Array.isArray(r) && typeof r[0] === 'number' && CATALOG_PROFESSIONS[r[1]] && r[2])
    .map(([spellId, professionName, nameFr, nameEn, itemId, learnedAt, colors, trainer, reagents, _status, sources]) => ({
      spellId,
      professionName,
      nameFr,
      nameEn,
      itemId: itemId || null,
      icon: item(itemId)?.[2]?.toLowerCase() ?? null,
      quality: item(itemId)?.[3] ?? null,
      reagents: reagents.map(([id, count]) => ({ itemId: id, count, name: item(id)?.[0] ?? item(id)?.[1] ?? `Objet ${id}`, nameEn: item(id)?.[1] ?? undefined })),
      // Le niveau requis est le seuil orange ; Forever le met a 0 pour une recette de depart (et donne alors le jaune)
      learnedAt: colors?.length ? Math.max(1, colors[0]!) : learnedAt,
      skillColors: colors,
      trainer,
      sources: Array.isArray(sources) ? sources : null,
      forever: true,
      found: true,
      fetchedAt: new Date()
    }))
}
