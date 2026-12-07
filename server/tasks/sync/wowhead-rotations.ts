import { and, eq } from 'drizzle-orm'
import { WOWHEAD_ROTATIONS_AUTHOR, fetchWowheadRotations, wowheadRotationPages, type WowheadRotation } from '../../utils/wowheadRotations'

/** Pause entre deux pages : Wowhead bloque (403 CloudFront) les rafales de requetes. */
const DELAY_MS = 4000

export default defineTask({
  meta: { name: 'sync:wowhead-rotations', description: 'Importe les rotations des guides Wowhead (WoW: Forever) de chaque spécialisation' },
  async run() {
    const db = useDb()
    const T = schema.rotations
    let total = 0
    const failed: string[] = []
    // Une page par spe (deux pour le druide farouche) : les rotations Wowhead d'une spe sont remplacees ensemble
    const bySpec = new Map<string, ReturnType<typeof wowheadRotationPages>>()
    for (const p of wowheadRotationPages()) bySpec.set(`${p.className}/${p.specSlug}`, [...(bySpec.get(`${p.className}/${p.specSlug}`) ?? []), p])

    let first = true
    for (const pages of bySpec.values()) {
      const found: Array<WowheadRotation & { url: string }> = []
      let ok = true
      for (const page of pages) {
        if (!first) await new Promise(r => setTimeout(r, DELAY_MS))
        first = false
        try {
          found.push(...(await fetchWowheadRotations(page)).map(r => ({ ...r, url: page.url })))
        } catch (e: any) {
          ok = false
          failed.push(`${page.classSlug}/${page.specSlug} (${e?.statusCode ?? e?.message})`)
          if (e?.statusCode === 403) return { result: `Bloqué par Wowhead après ${total} rotations. Échecs : ${failed.join(', ')}` }
        }
      }
      // Page illisible ou vide : on garde les rotations deja en base plutot que de les effacer
      if (!ok || !found.length) { if (ok) failed.push(`${pages[0]!.classSlug}/${pages[0]!.specSlug} (aucune rotation)`); continue }

      const { className, specSlug } = pages[0]!
      const where = and(eq(T.className, className), eq(T.specSlug, specSlug), eq(T.authorId, WOWHEAD_ROTATIONS_AUTHOR))
      // La mise en avant d'un officier suit la rotation (meme titre) d'un import a l'autre
      const featured = new Set((await db.select({ title: T.title }).from(T).where(and(where, eq(T.featured, true)))).map(r => r.title))
      await db.transaction(async (tx) => {
        await tx.delete(T).where(where)
        await tx.insert(T).values(found.map(r => ({
          className, specSlug, title: r.title, kind: r.kind, opener: r.opener, priority: r.priority, featured: featured.has(r.title),
          notes: null,
          authorId: WOWHEAD_ROTATIONS_AUTHOR, authorName: 'Guide Wowhead', sourceUrl: r.url
        })))
      })
      total += found.length
    }
    return { result: `${total} rotations Wowhead importées${failed.length ? `. Sans rotation : ${failed.join(', ')}` : ''}` }
  }
})
