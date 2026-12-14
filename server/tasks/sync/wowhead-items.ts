import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { completeFromClassic, fetchForeverItem, needsClassic, WowheadBlockedError } from '../../utils/wowheadItems'

/** Pause entre deux requetes : Wowhead bloque les rafales. */
const DELAY_MS = 2500
/** Objets lus par passage : la tache tourne toutes les heures et complete la table petit a petit. */
const PER_RUN = 80
const pause = () => new Promise(r => setTimeout(r, DELAY_MS))

export default defineTask({
  meta: { name: 'sync:wowhead-items', description: 'Importe en base les fiches Wowhead (icone, provenance) des objets portes et du catalogue' },
  async run({ payload }) {
    const db = useDb()
    // payload.ids : objets a lire en premier (ex. ceux d'une page qu'on vient d'ouvrir)
    const first = Array.isArray(payload?.ids) ? (payload.ids as unknown[]).map(Number).filter(n => n > 0) : []
    const [chars, catalog, crafted, known] = await Promise.all([
      db.select({ equipment: schema.characters.equipment }).from(schema.characters),
      db.select({ id: schema.items.wowItemId }).from(schema.items).where(isNotNull(schema.items.wowItemId)),
      // Objets fabriques par les recettes connues (icones de l'atelier des metiers)
      db.selectDistinct({ id: schema.recipes.itemId }).from(schema.recipes).where(isNotNull(schema.recipes.itemId)),
      // Fiches deja la, sauf celles d'avant l'ajout des stats (a relire)
      db.select({ id: schema.wowheadItems.wowItemId }).from(schema.wowheadItems).where(isNotNull(schema.wowheadItems.stats))
    ])
    const have = new Set(known.map(k => k.id))
    const notFound = await db.select({ id: schema.wowheadItems.wowItemId }).from(schema.wowheadItems).where(and(eq(schema.wowheadItems.found, false), isNull(schema.wowheadItems.stats)))
    for (const n of notFound) have.add(n.id)
    const wanted = new Set([...chars.flatMap(c => c.equipment.map(e => e.itemId)), ...catalog.map(c => c.id!), ...RAID_CRAFTS.map(r => r.itemId), ...crafted.map(c => c.id!)])
    const todo = [...new Set([...first, ...wanted])].filter(id => id > 0 && !have.has(id)).slice(0, PER_RUN)

    let done = 0
    let stop: string | null = null
    for (const [i, id] of todo.entries()) {
      if (i) await pause()
      try {
        let info = await fetchForeverItem(id)
        if (needsClassic(info)) {
          await pause()
          info = await completeFromClassic(info).catch((e) => { if (e instanceof WowheadBlockedError) throw e; return info })
        }
        await db.insert(schema.wowheadItems).values({ ...info, fetchedAt: new Date() })
          .onConflictDoUpdate({ target: schema.wowheadItems.wowItemId, set: { ...info, fetchedAt: new Date() } })
        done++
      } catch (e: any) {
        if (e instanceof WowheadBlockedError) { stop = e.message; break } // bloque : on reprendra au prochain passage
        console.warn(`[wowhead-items] objet ${id} :`, e?.message ?? e)
      }
    }
    const left = [...wanted].filter(id => id > 0 && !have.has(id)).length - done
    return { result: `${done} fiche(s) importée(s), ${left} restante(s)${stop ? `. Arrêt : ${stop}` : ''}` }
  }
})
