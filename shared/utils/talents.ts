/**
 * Calculateur de talents et rotations internes (coin des classes). Les donnees viennent de
 * server/data/classData.json (scripts/class-data-import.ts), servies par /api/class-data/<classe>.
 * Les regles sont ici pour que le calculateur et l'API valident les builds de la meme facon.
 */
export interface Talent {
  id: number, row: number, col: number, icon: string, name: string, nameEn: string
  ranks: number, spellId: number, desc: string[], requires: { id: number, qty: number }[], requiredPoints: number
}
export interface TalentTree { id: number, specSlug: string, talents: Talent[] }
export interface ClassSpell { id: number, name: string, icon: string, level: number }
export interface ClassData { trees: TalentTree[], spells: ClassSpell[] }

/** Points de talent au niveau 60 (un par niveau a partir du 10). */
export const MAX_TALENT_POINTS = 51
/** Points a depenser dans un arbre pour debloquer chaque palier. */
export const POINTS_PER_ROW = 5

export const BUILD_KINDS = {
  raid: 'Raid', donjon: 'Donjons', leveling: 'Leveling', pvp: 'JcJ', farm: 'Farm et solo', autre: 'Autre'
} as const
export type BuildKind = keyof typeof BUILD_KINDS
export const BUILD_KIND_KEYS = Object.keys(BUILD_KINDS) as BuildKind[]

export const ROTATION_KINDS = {
  mono: 'Mono-cible', multi: 'Multi-cibles', aoe: 'Zone (AoE)', tank: 'Tanking', soins: 'Soins', autre: 'Autre'
} as const
export type RotationKind = keyof typeof ROTATION_KINDS
export const ROTATION_KIND_KEYS = Object.keys(ROTATION_KINDS) as RotationKind[]

export type TalentPoints = Record<number | string, number>

const rank = (points: TalentPoints, id: number) => points[id] ?? 0

/** Points depenses dans un arbre, en tout ou avant un palier. */
export function treePoints(tree: TalentTree, points: TalentPoints, belowRow = Infinity) {
  return tree.talents.reduce((t, x) => t + (x.row < belowRow ? rank(points, x.id) : 0), 0)
}
export const totalPoints = (trees: TalentTree[], points: TalentPoints) => trees.reduce((t, tree) => t + treePoints(tree, points), 0)

/** Repartition « 31/20/0 », dans l'ordre des arbres. */
export const pointsSplit = (trees: TalentTree[], points: TalentPoints) => trees.map(t => treePoints(t, points)).join('/')

/** On peut ajouter un point : palier debloque, prerequis au maximum, rang et total pas depasses. */
export function canAdd(tree: TalentTree, talent: Talent, points: TalentPoints, total: number) {
  if (total >= MAX_TALENT_POINTS || rank(points, talent.id) >= talent.ranks) return false
  if (treePoints(tree, points, talent.row) < talent.row * POINTS_PER_ROW) return false
  return talent.requires.every(r => rank(points, r.id) >= r.qty)
}

/** Le build respecte les regles (paliers, prerequis, rangs, total) : sert a valider apres un retrait, et cote serveur. */
export function isValidBuild(trees: TalentTree[], points: TalentPoints) {
  if (totalPoints(trees, points) > MAX_TALENT_POINTS) return false
  const known = new Map(trees.flatMap(tree => tree.talents.map(t => [t.id, { t, tree }] as const)))
  for (const [id, n] of Object.entries(points)) {
    if (!n) continue
    const entry = known.get(Number(id))
    if (!entry || !Number.isInteger(n) || n < 0 || n > entry.t.ranks) return false
    if (treePoints(entry.tree, points, entry.t.row) < entry.t.row * POINTS_PER_ROW) return false
    if (!entry.t.requires.every(r => rank(points, r.id) >= r.qty)) return false
  }
  return true
}

/** On peut retirer un point si le build reste valide sans lui. */
export function canRemove(trees: TalentTree[], talent: Talent, points: TalentPoints) {
  const n = rank(points, talent.id)
  return n > 0 && isValidBuild(trees, { ...points, [talent.id]: n - 1 })
}

/** Build sans les talents a 0, cles en chaine (format stocke en base). */
export const compactPoints = (points: TalentPoints) =>
  Object.fromEntries(Object.entries(points).filter(([, n]) => n > 0)) as Record<string, number>
