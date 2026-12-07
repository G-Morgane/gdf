import { and, eq } from 'drizzle-orm'
import { WOWHEAD_TALENTS_AUTHOR, dedupeBuilds, fetchWowheadTalentBuilds, wowheadTalentPages } from '../../utils/wowheadTalents'

/** Pause entre deux pages : Wowhead bloque (403 CloudFront) les rafales de requetes. */
const DELAY_MS = 4000

export default defineTask({
  meta: { name: 'sync:wowhead-talents', description: 'Importe les builds de talents des guides Wowhead (WoW: Forever) de chaque spécialisation' },
  async run() {
    const db = useDb()
    const T = schema.talentBuilds
    let builds = 0
    const failed: string[] = []
    // Une page par spe (deux pour le druide farouche) : les builds Wowhead d'une spe sont remplaces ensemble
    const bySpec = new Map<string, ReturnType<typeof wowheadTalentPages>>()
    for (const p of wowheadTalentPages()) bySpec.set(`${p.className}/${p.specSlug}`, [...(bySpec.get(`${p.className}/${p.specSlug}`) ?? []), p])

    let first = true
    for (const pages of bySpec.values()) {
      let found: Array<Awaited<ReturnType<typeof fetchWowheadTalentBuilds>>[number] & { url: string }> = []
      let ok = true
      for (const page of pages) {
        if (!first) await new Promise(r => setTimeout(r, DELAY_MS))
        first = false
        try {
          found.push(...(await fetchWowheadTalentBuilds(page)).map(b => ({ ...b, url: page.url })))
        } catch (e: any) {
          ok = false
          failed.push(`${page.classSlug}/${page.specSlug} (${e?.statusCode ?? e?.message})`)
          if (e?.statusCode === 403) return { result: `Bloqué par Wowhead après ${builds} builds. Échecs : ${failed.join(', ')}` }
        }
      }
      // Page illisible ou vide : on garde les builds deja en base plutot que de les effacer
      if (!ok || !found.length) { if (ok) failed.push(`${pages[0]!.classSlug}/${pages[0]!.specSlug} (aucun build)`); continue }

      found = dedupeBuilds(found)
      const { className, specSlug } = pages[0]!
      const where = and(eq(T.className, className), eq(T.specSlug, specSlug), eq(T.authorId, WOWHEAD_TALENTS_AUTHOR))
      // La mise en avant d'un officier suit le build (meme titre) d'un import a l'autre
      const featured = new Set((await db.select({ title: T.title }).from(T).where(and(where, eq(T.featured, true)))).map(r => r.title))
      await db.transaction(async (tx) => {
        await tx.delete(T).where(where)
        await tx.insert(T).values(found.map(b => ({
          className, specSlug, title: b.title, kind: b.kind, points: b.points, featured: featured.has(b.title),
          notes: 'Build tiré du guide Wowhead. Le guide explique ses choix et les talents à adapter selon le groupe.',
          authorId: WOWHEAD_TALENTS_AUTHOR, authorName: 'Guide Wowhead', sourceUrl: b.url
        })))
      })
      builds += found.length
    }
    return { result: `${builds} builds Wowhead importés${failed.length ? `. Sans build : ${failed.join(', ')}` : ''}` }
  }
})
