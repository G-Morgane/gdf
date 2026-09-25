import type { CompositionGroup, CompositionMember } from '../db/schema'

/**
 * Optimiseur de groupes pour raid type Classic (buffs de groupe).
 * Heuristique : placement glouton puis recherche locale par echanges.
 * Score = somme des synergies de groupe + repartition des soigneurs/tanks.
 */
export interface OptimizeOptions {
  raidSize: number          // 20, 25, 40
  groupSize?: number        // 5 par defaut
  minTanks?: number
  minHealers?: number
}

const GROUP_SIZE = 5

// Synergies (classe ou spe qui apporte un buff de groupe -> classes qui en profitent)
const PARTY_BUFFS: Array<{ provider: (m: CompositionMember) => boolean, beneficiary: (m: CompositionMember) => boolean, weight: number, label: string }> = [
  { label: 'Cri de guerre', provider: m => m.className === 'WARRIOR', beneficiary: m => m.role === 'Melee' || m.role === 'Tank', weight: 2 },
  { label: 'Chef de la meute', provider: m => m.className === 'DRUID' && /feral|farouche|guardian/i.test(m.specName ?? ''), beneficiary: m => m.role === 'Melee' || /hunter/i.test(m.className), weight: 3 },
  { label: 'Aura de selenien', provider: m => m.className === 'DRUID' && /balance|equilibre/i.test(m.specName ?? ''), beneficiary: m => m.role === 'Ranged' && !/hunter/i.test(m.className), weight: 3 },
  { label: 'Etreinte vampirique', provider: m => m.className === 'PRIEST' && /shadow|ombre/i.test(m.specName ?? ''), beneficiary: m => m.className === 'WARLOCK' || m.className === 'MAGE', weight: 2 },
  { label: 'Visee sure', provider: m => m.className === 'HUNTER', beneficiary: m => m.role === 'Melee', weight: 1 },
  { label: 'Totems', provider: m => m.className === 'SHAMAN', beneficiary: m => m.role === 'Melee' || m.role === 'Ranged', weight: 2 },
  { label: 'Fureur sanguinaire du chaman amel.', provider: m => m.className === 'SHAMAN' && /enhancement|amelioration/i.test(m.specName ?? ''), beneficiary: m => m.role === 'Melee', weight: 3 }
]

export function scoreGroup(group: CompositionMember[]): number {
  let score = 0
  for (const buff of PARTY_BUFFS) {
    const hasProvider = group.some(buff.provider)
    if (!hasProvider) continue
    score += buff.weight * group.filter(m => buff.beneficiary(m) && !buff.provider(m)).length
  }
  // Un soigneur par groupe est apprecie, deux ou plus sont un gaspillage
  const healers = group.filter(m => m.role === 'Healer').length
  if (healers === 1) score += 2
  if (healers > 2) score -= 2 * (healers - 2)
  // Melee entre eux, casters entre eux
  const melee = group.filter(m => m.role === 'Melee').length
  const ranged = group.filter(m => m.role === 'Ranged').length
  if (melee > 0 && ranged > 0) score -= Math.min(melee, ranged)
  return score
}

export function scoreComposition(groups: CompositionGroup[]): number {
  return groups.reduce((s, g) => s + scoreGroup(g.members), 0)
}

function rolePriority(m: CompositionMember): number {
  return m.role === 'Tank' ? 0 : m.role === 'Healer' ? 1 : 2
}

export interface OptimizeResult {
  groups: CompositionGroup[]
  bench: string[]
  score: number
  warnings: string[]
}

export function optimizeComposition(candidates: CompositionMember[], opts: OptimizeOptions): OptimizeResult {
  const groupSize = opts.groupSize ?? GROUP_SIZE
  const groupCount = Math.ceil(opts.raidSize / groupSize)
  const warnings: string[] = []

  // 1. Selection des retenus : tanks puis soigneurs puis dps, dans l'ordre d'inscription
  const sorted = [...candidates].sort((a, b) => rolePriority(a) - rolePriority(b))
  const selected = sorted.slice(0, opts.raidSize)
  const bench = sorted.slice(opts.raidSize).map(m => m.name)

  const tanks = selected.filter(m => m.role === 'Tank').length
  const healers = selected.filter(m => m.role === 'Healer').length
  const minTanks = opts.minTanks ?? (opts.raidSize >= 40 ? 3 : 2)
  const minHealers = opts.minHealers ?? Math.round(opts.raidSize * 0.25)
  if (tanks < minTanks) warnings.push(`Seulement ${tanks} tank(s) pour ${minTanks} attendu(s)`)
  if (healers < minHealers) warnings.push(`Seulement ${healers} soigneur(s) pour ${minHealers} attendu(s)`)

  // 2. Placement glouton : chaque membre va dans le groupe non plein qui maximise le gain
  const groups: CompositionGroup[] = Array.from({ length: groupCount }, (_, i) => ({ index: i + 1, members: [] }))
  const order = [...selected].sort((a, b) => {
    // Les fournisseurs de buffs d'abord pour ancrer les groupes
    const pa = PARTY_BUFFS.some(buff => buff.provider(a)) ? 0 : 1
    const pb = PARTY_BUFFS.some(buff => buff.provider(b)) ? 0 : 1
    return pa - pb || rolePriority(a) - rolePriority(b)
  })
  for (const member of order) {
    let best = -1
    let bestGain = -Infinity
    for (const g of groups) {
      if (g.members.length >= groupSize) continue
      const gain = scoreGroup([...g.members, member]) - scoreGroup(g.members)
      // Prefere les groupes moins remplis a gain egal
      const tie = -g.members.length * 0.01
      if (gain + tie > bestGain) { bestGain = gain + tie; best = g.index - 1 }
    }
    if (best >= 0) groups[best]!.members.push(member)
  }

  // 3. Recherche locale : echanges entre groupes tant que le score monte
  let improved = true
  let iterations = 0
  while (improved && iterations < 200) {
    improved = false
    iterations++
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const gi = groups[i]!, gj = groups[j]!
        for (let a = 0; a < gi.members.length; a++) {
          for (let b = 0; b < gj.members.length; b++) {
            const before = scoreGroup(gi.members) + scoreGroup(gj.members)
            const mi = [...gi.members], mj = [...gj.members]
            ;[mi[a], mj[b]] = [mj[b]!, mi[a]!]
            const after = scoreGroup(mi) + scoreGroup(mj)
            if (after > before) {
              gi.members = mi; gj.members = mj; improved = true
            }
          }
        }
      }
    }
  }

  return { groups, bench, score: scoreComposition(groups), warnings }
}
