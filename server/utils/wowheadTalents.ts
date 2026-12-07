import { GUIDE_CLASSES } from '../../shared/utils/classGuide'
import { isValidBuild, totalPoints, type BuildKind, type TalentTree } from '../../shared/utils/talents'
import { classData } from './classData'

/**
 * Builds de talents des guides Wowhead WoW: Forever (pages talent-builds-pve-dps / -tank / -healer).
 * On ne garde que les points (balises [talent=classe/code]) et le titre de la section : les explications
 * restent sur Wowhead, la page de la spe renvoie vers le guide.
 */
export const WOWHEAD_TALENTS_AUTHOR = 'wowhead'

type Role = 'dps' | 'tank' | 'healer'
const HEALERS = new Set(['paladin/holy', 'priest/discipline', 'priest/holy', 'shaman/restoration', 'druid/restoration'])
const TANKS = new Set(['warrior/protection', 'paladin/protection'])

/** Pages de guide a lire : une par spe, deux pour le druide farouche (DPS et tank). */
export function wowheadTalentPages() {
  const pages: Array<{ className: string, classSlug: string, specSlug: string, role: Role, url: string }> = []
  for (const [className, c] of Object.entries(GUIDE_CLASSES)) {
    for (const s of c.specs) {
      const key = `${c.slug}/${s.slug}`
      const roles: Role[] = key === 'druid/feral' ? ['dps', 'tank'] : [HEALERS.has(key) ? 'healer' : TANKS.has(key) ? 'tank' : 'dps']
      for (const role of roles) pages.push({ className, classSlug: c.slug, specSlug: s.slug, role, url: `https://www.wowhead.com/forever/guide/classes/${key}/talent-builds-pve-${role}` })
    }
  }
  return pages
}

/** Titre de section Wowhead (« PvE Raid Build », « Open World and Leveling ») vers notre categorie et un titre en francais. */
function sectionOf(heading: string): { kind: BuildKind, title: string } {
  const h = heading.toLowerCase()
  const raid = h.includes('raid'), dungeon = h.includes('dungeon')
  if (h.includes('pvp')) return { kind: 'pvp', title: 'JcJ' }
  if (raid && dungeon) return { kind: 'raid', title: 'Raid et donjons' }
  if (h.includes('hybrid')) return { kind: 'autre', title: 'Hybride' }
  if (raid) return { kind: 'raid', title: 'Raid' }
  if (dungeon) return { kind: 'donjon', title: 'Donjons' }
  if (h.includes('level')) return { kind: 'leveling', title: 'Leveling' }
  if (/open ?world|solo|farm/.test(h)) return { kind: 'farm', title: 'Monde ouvert' }
  return { kind: 'autre', title: 'Variante' }
}

/**
 * Code de build Wowhead (« v230303213002-050530045122100231 ») vers nos points.
 * Chaque arbre est une suite de rangs dans l'ordre des talents (palier puis colonne), arbres separes par « - ».
 * Le debut du code porte un prefixe de longueur variable : on garde la lecture valide qui depense le plus de points.
 */
export function decodeWowheadBuild(code: string, trees: TalentTree[]): Record<string, number> | null {
  const body = code.replace(/^v/, '')
  const ordered = trees.map(t => [...t.talents].sort((a, b) => a.row - b.row || a.col - b.col))
  let best: Record<string, number> | null = null
  let bestTotal = 0
  for (let skip = 0; skip <= 10; skip++) {
    const parts = body.slice(skip).split('-')
    if (parts.length > trees.length || parts.some(p => /\D/.test(p))) continue
    const points: Record<string, number> = {}
    let fits = true
    parts.forEach((p, ti) => [...p].forEach((d, i) => {
      const n = Number(d)
      if (!n) return
      const talent = ordered[ti]![i]
      if (!talent || n > talent.ranks) fits = false
      else points[talent.id] = n
    }))
    if (!fits || !isValidBuild(trees, points)) continue
    const total = totalPoints(trees, points)
    if (total > bestTotal) { best = points; bestTotal = total }
  }
  return best
}

export interface WowheadBuild { title: string, kind: BuildKind, points: Record<string, number>, section: string }

/** Builds en double retires (meme repartition des points), titres numerotes quand plusieurs se ressemblent. */
export function dedupeBuilds<B extends WowheadBuild>(builds: B[]): B[] {
  const seen = new Set<string>()
  const unique = builds.filter((b) => {
    const key = JSON.stringify(Object.entries(b.points).sort())
    return !seen.has(key) && !!seen.add(key)
  })
  const count: Record<string, number> = {}
  for (const b of unique) count[b.title] = (count[b.title] ?? 0) + 1
  const n: Record<string, number> = {}
  return unique.map(b => count[b.title]! > 1 ? { ...b, title: `${b.title} ${(n[b.title] = (n[b.title] ?? 0) + 1)}` } : b)
}

/** Builds d'une page de guide : chaque balise [talent=...] avec le titre de la section ou elle se trouve. */
export async function fetchWowheadTalentBuilds(page: ReturnType<typeof wowheadTalentPages>[number]): Promise<WowheadBuild[]> {
  const data = classData(page.className)
  if (!data) return []
  const html = await $fetch<string>(page.url, { headers: { 'User-Agent': 'Mozilla/5.0 (guild tool)' }, responseType: 'text' })
  if (!/WoW: ?Forever|Forever - Wowhead/.test(html.match(/<title>([^<]*)/)?.[1] ?? '')) return [] // page absente : Wowhead renvoie vers un autre jeu
  // Le texte du guide est dans le HTML en balises Wowhead, avec les « / » echappes
  const markup = html.replace(/\\\//g, '/').replace(/\\"/g, '"')
  const re = /\[h2[^\]]*toc="([^"]+)"[^\]]*\]|\[talent=[a-z]+\/([\w-]+?)(?:_[^/\]]*)?(?:\/[^\]]*)?\]/g
  const out: WowheadBuild[] = []
  let section = ''
  for (const m of markup.matchAll(re)) {
    if (m[1]) { section = m[1]; continue }
    const points = decodeWowheadBuild(m[2]!, data.trees)
    if (!points) continue
    const { kind, title } = sectionOf(section)
    // Le druide farouche a deux guides : on precise ceux du guide tank
    out.push({ title: page.role === 'tank' && page.specSlug === 'feral' ? `${title} (tank)` : title, kind, points, section })
  }
  return out
}
