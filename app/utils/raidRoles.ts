/** Places visees par role pour un raid de `size` joueurs : 1 tank pour 10, 1 soigneur pour 5, le reste en DPS. */
export function raidRoleTargets(size: number) {
  const tanks = Math.max(1, Math.round(size / 10))
  const healers = Math.max(1, Math.round(size / 5))
  return { tanks, healers, dps: size - tanks - healers }
}

/** Joueurs places par role, d'apres les groupes de la feuille de raid. */
export function raidRoleCounts(members: Array<{ role: string }>) {
  return {
    tanks: members.filter(m => m.role === 'Tank').length,
    healers: members.filter(m => m.role === 'Healer').length,
    dps: members.filter(m => m.role === 'Melee' || m.role === 'Ranged').length
  }
}
