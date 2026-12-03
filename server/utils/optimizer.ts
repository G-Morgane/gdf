import type { CompositionGroup, CompositionMember } from '../db/schema'

/**
 * Optimiseur de groupes pour raid WoW: Forever (buffs qui ne touchent que le groupe).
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

// Utilise du mana (tout sauf guerrier, voleur et druide farouche)
const usesMana = (m: CompositionMember) => m.className !== 'WARRIOR' && m.className !== 'ROGUE' && !(m.className === 'DRUID' && /feral|farouche|guardian/i.test(m.specName ?? ''))

// Synergies de groupe (classe ou spe qui apporte un buff de groupe -> joueurs qui en profitent).
// Sur WoW: Forever, Cri de guerre, Aura de precision, Meneur de la meute, Aura de selenien et la plupart des totems
// touchent tout le raid (build du 15 octobre 2026) : ils ne comptent plus pour le placement. Restent de groupe :
// Fontaine de mana, auras de paladin, Pacte de sang, Etreinte vampirique et Inspiration sombre (pretre Ombre),
// Arbre de vie (druide Restauration). Cf. app/utils/raidBuffs.ts pour l'affichage.
const PARTY_BUFFS: Array<{ provider: (m: CompositionMember) => boolean, beneficiary: (m: CompositionMember) => boolean, weight: number, label: string }> = [
  { label: 'Fontaine de mana', provider: m => m.className === 'SHAMAN', beneficiary: usesMana, weight: 2 },
  { label: 'Aura de paladin', provider: m => m.className === 'PALADIN', beneficiary: m => m.role === 'Melee' || m.role === 'Tank', weight: 2 },
  { label: 'Pacte de sang', provider: m => m.className === 'WARLOCK', beneficiary: () => true, weight: 1 },
  { label: 'Etreinte vampirique et Inspiration sombre', provider: m => m.className === 'PRIEST' && /shadow|ombre/i.test(m.specName ?? ''), beneficiary: usesMana, weight: 2 },
  { label: 'Arbre de vie', provider: m => m.className === 'DRUID' && /restoration|restauration/i.test(m.specName ?? ''), beneficiary: m => m.role === 'Tank' || m.role === 'Melee', weight: 1 }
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
