/**
 * Catalogue des consommables de raid, reconnus par le nom des auras et des sorts
 * tels que WCL les renvoie (anglais, noms Classic). Les auras viennent des
 * evenements CombatantInfo (buffs actifs au pull), les potions des Casts.
 * A completer quand Forever ajoutera ses propres consommables.
 */
export type ConsumableKind = 'flask' | 'battleElixir' | 'guardianElixir' | 'food' | 'potion' | 'protection'

export interface ConsumableCheck {
  flask: boolean
  battleElixir: boolean
  guardianElixir: boolean
  food: boolean
  /** Huile, pierre a aiguiser, poison : null si l'equipement n'est pas connu */
  weapon: boolean | null
  potions: number
  protection: number
  names: string[]
}

export const CONSUMABLE_LABELS: Record<ConsumableKind | 'weapon', string> = {
  flask: 'Flacon',
  battleElixir: 'Élixir de bataille',
  guardianElixir: 'Élixir de gardien',
  food: 'Nourriture',
  weapon: 'Huile ou pierre',
  potion: 'Potion',
  protection: 'Potion de protection'
}

/** Auras presentes au pull */
const AURA_PATTERNS: Array<[Exclude<ConsumableKind, 'potion' | 'protection'>, RegExp]> = [
  ['flask', /flask|supreme power|distilled wisdom|chromatic resistance/i],
  ['battleElixir', /mongoose|elixir of (the )?giants|arcane elixir|shadow power|firepower|frost power|greater agility|brute force|firewater|juju (power|might)|rage of ages|strike of the scorpok/i],
  ['guardianElixir', /fortitude|superior defense|greater armor|troll'?s blood|elixir of the sages|mana regeneration|spirit of zanza|greater intellect/i],
  ['food', /well fed|increased (stamina|agility|intellect|spirit|strength)|dirge|sagefish|nightfin|runn tum|gordok green grog|rumsey/i]
]

/** Sorts lances pendant le combat (casts) : potions, runes, pierres de soins */
export const POTION_CASTS = [
  'Restore Mana', 'Healing Potion', 'Major Healing Potion', 'Healthstone', 'Major Healthstone', 'Demonic Rune', 'Dark Rune',
  'Mighty Rage', 'Free Action', 'Living Action', 'Restoration', 'Limited Invulnerability', 'Greater Stoneshield'
]
export const PROTECTION_CASTS = ['Fire Protection', 'Frost Protection', 'Shadow Protection', 'Nature Protection', 'Arcane Protection', 'Holy Protection']

export function classifyAura(name: string): Exclude<ConsumableKind, 'potion' | 'protection'> | null {
  for (const [kind, re] of AURA_PATTERNS) if (re.test(name)) return kind
  return null
}

/**
 * auraNames : noms des auras au pull. castNames : noms des sorts lances pendant le combat.
 * weaponEnchanted : arme principale avec enchantement temporaire (gear[].temporaryEnchant), null si inconnu.
 */
export function checkConsumables(auraNames: string[], castNames: string[], weaponEnchanted: boolean | null): ConsumableCheck {
  const out: ConsumableCheck = { flask: false, battleElixir: false, guardianElixir: false, food: false, weapon: weaponEnchanted, potions: 0, protection: 0, names: [] }
  for (const name of auraNames) {
    const kind = classifyAura(name)
    if (!kind) continue
    out[kind] = true
    out.names.push(name)
  }
  for (const name of castNames) {
    if (PROTECTION_CASTS.includes(name)) out.protection++
    else if (POTION_CASTS.includes(name)) out.potions++
  }
  return out
}

/** Un flacon remplace les deux elixirs */
export function hasElixirCoverage(c: Pick<ConsumableCheck, 'flask' | 'battleElixir' | 'guardianElixir'>) {
  return c.flask || (c.battleElixir && c.guardianElixir)
}
