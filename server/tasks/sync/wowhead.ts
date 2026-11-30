import { eq, sql } from 'drizzle-orm'

/** Pause entre deux pages : Wowhead bloque (403 CloudFront) les rafales de requetes. */
const DELAY_MS = 4000

export default defineTask({
  meta: { name: 'sync:wowhead', description: 'Importe les listes BiS Wowhead (WoW: Forever) de chaque specialisation' },
  async run() {
    const db = useDb()
    const pages: Array<{ key: string, rows: ParsedBisRow[] }> = []
    const failed: string[] = []
    for (const [i, spec] of WOWHEAD_SPECS.entries()) {
      if (i) await new Promise(r => setTimeout(r, DELAY_MS))
      try {
        const rows = await fetchWowheadBis(spec.key)
        if (rows.length) pages.push({ key: spec.key, rows })
        else failed.push(`${spec.key} (vide)`)
      } catch (e: any) {
        failed.push(`${spec.key} (${e?.statusCode ?? e?.message})`)
        if (e?.statusCode === 403) break // bloque : inutile d'insister, les listes deja en base restent
      }
    }
    applyLearnedZones(pages.flatMap(p => p.rows))

    // Catalogue d'objets : un objet par nom, on complete sans ecraser une saisie existante
    const itemIds = new Map<number, number>()
    const unique = new Map<number, ParsedBisRow>()
    for (const r of pages.flatMap(p => p.rows)) if (!unique.has(r.wowItemId) || (r.zoneName && !unique.get(r.wowItemId)!.zoneName)) unique.set(r.wowItemId, r)
    for (const r of unique.values()) {
      const source = r.sourceName ? (r.zoneName ? `${r.sourceName} (${r.zoneName})` : r.sourceName) : null
      const [row] = await db.insert(schema.items).values({ name: r.itemName, slot: r.slot, quality: r.quality, wowItemId: r.wowItemId, source })
        .onConflictDoUpdate({
          target: schema.items.name,
          set: {
            wowItemId: sql`coalesce(${schema.items.wowItemId}, excluded.wow_item_id)`,
            slot: sql`coalesce(${schema.items.slot}, excluded.slot)`,
            quality: sql`coalesce(${schema.items.quality}, excluded.quality)`,
            source: sql`coalesce(${schema.items.source}, excluded.source)`
          }
        }).returning({ id: schema.items.id })
      itemIds.set(r.wowItemId, row!.id)
    }

    for (const p of pages) {
      await db.transaction(async (tx) => {
        await tx.delete(schema.specBis).where(eq(schema.specBis.specKey, p.key))
        await tx.insert(schema.specBis).values(p.rows.map(r => ({
          specKey: p.key, slot: r.slot, position: r.position, rankLabel: r.rankLabel, itemId: itemIds.get(r.wowItemId)!,
          sourceType: r.sourceType, sourceName: r.sourceName, zoneId: r.zoneId, zoneName: r.zoneName, note: r.note
        }))).onConflictDoNothing()
      })
    }
    return { result: `${pages.length}/${WOWHEAD_SPECS.length} spé(s) importée(s), ${unique.size} objet(s)${failed.length ? `. Échecs : ${failed.join(', ')}` : ''}` }
  }
})
