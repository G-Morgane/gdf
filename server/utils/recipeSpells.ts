import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import type { Reagent } from '../db/schema'

/**
 * Fiche d'une recette (sort de metier) via l'API d'infobulles Wowhead, base Forever :
 * nom francais (locale=2) et anglais, icone, composants (« Composants: » dans l'infobulle) et effet.
 * Un sort inconnu de Wowhead (404) donne found=false, pour ne pas le redemander.
 */
const UA = { 'User-Agent': 'Mozilla/5.0 (guild tool)' }

async function tooltip(spellId: number, locale: 'fr' | 'en') {
  const res = await fetch(`https://nether.wowhead.com/forever/tooltip/spell/${spellId}${locale === 'fr' ? '?locale=2' : ''}`, { headers: UA })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Wowhead ${res.status} pour le sort ${spellId}`)
  return await res.json() as { name?: string, icon?: string, tooltip?: string }
}

const decode = (s: string) => s.replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, '\'').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const text = (html: string) => decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()

/** Composants : le bloc qui suit « Composants: » / « Reagents: », une entree par lien d'objet, quantite entre parentheses. */
export function parseReagents(html: string): Array<{ itemId: number, name: string, count: number }> {
  const block = html.match(/(?:Composants|Reagents)\s*:\s*<br\s*\/?>\s*<div[^>]*>([\s\S]*?)<\/div>/i)?.[1]
  if (!block) return []
  const out: Array<{ itemId: number, name: string, count: number }> = []
  for (const m of block.matchAll(/<a href="[^"]*?item=(\d+)[^"]*">([^<]+)<\/a>(?:\s|&nbsp;)*(?:\((\d+)\))?/g)) {
    out.push({ itemId: Number(m[1]), name: decode(m[2]!), count: m[3] ? Number(m[3]) : 1 })
  }
  return out
}

/** Effet decrit dans l'infobulle (premier <div class="q">), surtout pour les enchantements. */
const parseEffect = (html: string) => {
  const m = html.match(/<div class="q">([\s\S]*?)<\/div>/)
  return m ? text(m[1]!) || null : null
}

export async function fetchRecipeSpell(spellId: number): Promise<typeof schema.recipeSpells.$inferInsert> {
  const fr = await tooltip(spellId, 'fr')
  if (!fr?.name) return { spellId, found: false, forever: false, reagents: [], fetchedAt: new Date() }
  const en = await tooltip(spellId, 'en').catch(() => null)
  const frReagents = parseReagents(fr.tooltip ?? '')
  const enReagents = parseReagents(en?.tooltip ?? '')
  const reagents: Reagent[] = frReagents.map(r => ({ ...r, nameEn: enReagents.find(e => e.itemId === r.itemId)?.name }))
  return {
    spellId,
    nameFr: decode(fr.name),
    nameEn: en?.name ? decode(en.name) : null,
    icon: fr.icon && /^[\w-]+$/.test(fr.icon) ? fr.icon.toLowerCase() : null,
    reagents,
    effect: parseEffect(fr.tooltip ?? ''),
    found: true,
    forever: true,
    fetchedAt: new Date()
  }
}

/**
 * Importe les fiches manquantes parmi ces sorts (au plus `max`, 4 en parallele) et les enregistre.
 * Renvoie le nombre de fiches importees ; une erreur reseau laisse le sort pour un prochain passage.
 */
export async function ensureRecipeSpells(spellIds: number[], max = 40) {
  const ids = [...new Set(spellIds.filter(n => n > 0))]
  if (!ids.length) return 0
  const db = useDb()
  const have = new Set((await db.select({ id: schema.recipeSpells.spellId }).from(schema.recipeSpells).where(inArray(schema.recipeSpells.spellId, ids))).map(r => r.id))
  const todo = ids.filter(id => !have.has(id)).slice(0, max)
  let done = 0
  for (let i = 0; i < todo.length; i += 4) {
    const batch = await Promise.all(todo.slice(i, i + 4).map(id => fetchRecipeSpell(id).catch((e) => { console.warn(`[recipe-spells] sort ${id} :`, e?.message ?? e); return null })))
    for (const row of batch) {
      if (!row) continue
      await db.insert(schema.recipeSpells).values(row).onConflictDoUpdate({ target: schema.recipeSpells.spellId, set: row })
      done++
    }
  }
  return done
}

/**
 * Verifie sur l'infobulle Forever les recettes du catalogue Classic pas encore verifiees (au plus `max`, 4 en parallele) :
 * Forever a change des recettes, ses noms et composants remplacent ceux de Classic (l'icone de l'objet reste) ;
 * une recette inconnue de Forever est marquee forever=false et n'est plus montree.
 */
export async function verifyCatalogOnForever(max = 300) {
  const db = useDb()
  const todo = await db.select({ id: schema.recipeSpells.spellId }).from(schema.recipeSpells)
    .where(and(isNotNull(schema.recipeSpells.professionName), isNull(schema.recipeSpells.forever))).limit(max)
  let done = 0
  for (let i = 0; i < todo.length; i += 4) {
    const batch = await Promise.all(todo.slice(i, i + 4).map(t => fetchRecipeSpell(t.id).catch((e) => { console.warn(`[recipe-spells] sort ${t.id} :`, e?.message ?? e); return null })))
    for (const f of batch) {
      if (!f) continue
      const set = f.found
        ? { nameFr: f.nameFr, nameEn: f.nameEn ?? undefined, reagents: f.reagents, effect: f.effect, forever: true }
        : { forever: false }
      await db.update(schema.recipeSpells).set(set).where(eq(schema.recipeSpells.spellId, f.spellId))
      done++
    }
  }
  return done
}
