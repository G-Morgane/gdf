import { sql } from 'drizzle-orm'

/**
 * Serveur de dev seulement : recoit le catalogue Forever extrait dans un navigateur sur wowhead.com/forever
 * (formulaire POST, champ « data ») et l'enregistre dans recipe_spells. Absent en production.
 */
export default defineEventHandler(async (event) => {
  if (!import.meta.dev) throw createError({ statusCode: 404 })
  setResponseHeader(event, 'Access-Control-Allow-Origin', '*')
  setResponseHeader(event, 'Access-Control-Allow-Private-Network', 'true')
  setResponseHeader(event, 'Access-Control-Allow-Headers', 'content-type')
  // Le navigateur demande d'abord la permission (page publique vers localhost)
  if (event.method === 'OPTIONS') return ''
  if (event.method !== 'POST') throw createError({ statusCode: 405 })
  // Formulaire poste depuis wowhead.com (champ « data ») : seule voie que le navigateur laisse passer vers localhost
  const form = getRequestHeader(event, 'content-type')?.includes('form')
  const raw = form ? String((await readBody<{ data?: string }>(event))?.data ?? '') : await readRawBody(event, 'utf8')
  const rows = foreverCatalogRows(JSON.parse(raw || '{}'))
  const db = useDb()
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200)
    await db.insert(schema.recipeSpells).values(batch).onConflictDoUpdate({
      target: schema.recipeSpells.spellId,
      set: {
        ...Object.fromEntries(['professionName', 'nameFr', 'nameEn', 'itemId', 'quality', 'reagents', 'learnedAt', 'skillColors', 'trainer', 'sources', 'forever', 'found', 'fetchedAt']
          .map(k => [k, sql.raw(`excluded."${(schema.recipeSpells as any)[k].name}"`)])),
        icon: sql`coalesce(excluded.icon, ${schema.recipeSpells.icon})`
      }
    })
  }
  const counts = Object.entries(Object.groupBy(rows, r => r.professionName)).map(([k, v]) => `${k} ${v!.length}`).join(', ')
  if (form) {
    setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    return `<!doctype html><meta charset="utf-8"><title>Catalogue Forever importé</title><body style="font:16px sans-serif;padding:2rem;background:#d9b98a"><h1>${rows.length} recettes Forever importées</h1><p>${counts}</p>`
  }
  return { imported: rows.length, counts }
})
