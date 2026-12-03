/** Stats d'objet, partagees entre l'app et le serveur. Valeurs entieres, cle absente = 0. */
export const STAT_DEFS = [
  { key: 'armor', label: 'Armure', primary: true },
  { key: 'strength', label: 'Force', primary: true },
  { key: 'agility', label: 'Agilité', primary: true },
  { key: 'stamina', label: 'Endurance', primary: true },
  { key: 'intellect', label: 'Intelligence', primary: true },
  { key: 'spirit', label: 'Esprit', primary: true },
  { key: 'attackPower', label: 'Puissance d\'attaque' },
  { key: 'rangedAttackPower', label: 'Puissance d\'attaque à distance' },
  { key: 'spellPower', label: 'Dégâts et soins des sorts' },
  { key: 'healing', label: 'Soins' },
  // rating : le jeu (addon, Battle.net) donne un score ; au niveau 60, 10 de toucher = 1 %, 14 de critique = 1 %...
  { key: 'hit', label: 'Toucher (%)', rating: 10 },
  { key: 'spellHit', label: 'Toucher des sorts (%)', rating: 8 },
  { key: 'crit', label: 'Coups critiques (%)', rating: 14 },
  { key: 'spellCrit', label: 'Critique des sorts (%)', rating: 14 },
  { key: 'defense', label: 'Défense' },
  { key: 'dodge', label: 'Esquive (%)', rating: 12 },
  { key: 'parry', label: 'Parade (%)', rating: 20 },
  { key: 'block', label: 'Blocage (%)', rating: 5 },
  { key: 'blockValue', label: 'Valeur de blocage' },
  { key: 'mp5', label: 'Mana toutes les 5 s' },
  { key: 'fireResistance', label: 'Résistance au Feu' },
  { key: 'natureResistance', label: 'Résistance à la Nature' },
  { key: 'frostResistance', label: 'Résistance au Givre' },
  { key: 'shadowResistance', label: 'Résistance à l\'Ombre' },
  { key: 'arcaneResistance', label: 'Résistance aux Arcanes' }
] as const

export type StatKey = typeof STAT_DEFS[number]['key']
export type ItemStats = Partial<Record<StatKey, number>>
export const STAT_KEYS = STAT_DEFS.map(d => d.key) as StatKey[]

/** Lignes de stats non nulles, dans l'ordre d'affichage. */
export function statLines(stats?: ItemStats | null) {
  return STAT_DEFS.filter(d => stats?.[d.key]).map(d => ({ ...d, value: stats![d.key]! }))
}

/** Ecart BiS moins porte, pour chaque stat presente d'un cote ou de l'autre. */
export function statDiff(next?: ItemStats | null, current?: ItemStats | null) {
  return STAT_DEFS.map(d => ({ ...d, value: (next?.[d.key] ?? 0) - (current?.[d.key] ?? 0) })).filter(d => d.value !== 0)
}

/** Libelle facon jeu : « +12 Force », « 450 Armure », « +1,5 % Coups critiques » (score converti en pourcentage). */
export function formatStat(key: StatKey, value: number, signed = false) {
  const def: { label: string, rating?: number } = STAT_DEFS.find(d => d.key === key)!
  const sign = signed || key !== 'armor' ? (value > 0 ? '+' : '') : ''
  if (def.rating) {
    const pct = (value / def.rating).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
    return `${sign}${pct} % ${def.label.replace(' (%)', '')}`
  }
  return `${sign}${value} ${def.label}`
}

/** Cles de GetItemStats (addon) vers nos cles. */
const WOW_API_KEYS: Record<string, StatKey> = {
  RESISTANCE0_NAME: 'armor', ITEM_MOD_STRENGTH_SHORT: 'strength', ITEM_MOD_AGILITY_SHORT: 'agility', ITEM_MOD_STAMINA_SHORT: 'stamina',
  ITEM_MOD_INTELLECT_SHORT: 'intellect', ITEM_MOD_SPIRIT_SHORT: 'spirit', ITEM_MOD_ATTACK_POWER_SHORT: 'attackPower',
  ITEM_MOD_RANGED_ATTACK_POWER_SHORT: 'rangedAttackPower', ITEM_MOD_SPELL_POWER_SHORT: 'spellPower', ITEM_MOD_SPELL_DAMAGE_DONE_SHORT: 'spellPower',
  ITEM_MOD_SPELL_HEALING_DONE_SHORT: 'healing', ITEM_MOD_HIT_RATING_SHORT: 'hit', ITEM_MOD_HIT_SPELL_RATING_SHORT: 'spellHit',
  ITEM_MOD_CRIT_RATING_SHORT: 'crit', ITEM_MOD_CRIT_SPELL_RATING_SHORT: 'spellCrit', ITEM_MOD_DEFENSE_SKILL_RATING_SHORT: 'defense',
  ITEM_MOD_DODGE_RATING_SHORT: 'dodge', ITEM_MOD_PARRY_RATING_SHORT: 'parry', ITEM_MOD_BLOCK_RATING_SHORT: 'block', ITEM_MOD_BLOCK_VALUE_SHORT: 'blockValue',
  ITEM_MOD_MANA_REGENERATION_SHORT: 'mp5', ITEM_MOD_POWER_REGEN0_SHORT: 'mp5',
  RESISTANCE2_NAME: 'fireResistance', RESISTANCE3_NAME: 'natureResistance', RESISTANCE4_NAME: 'frostResistance',
  RESISTANCE5_NAME: 'shadowResistance', RESISTANCE6_NAME: 'arcaneResistance'
}

/** Types de stats de l'API Blizzard (stats[].type.type) vers nos cles. */
const BLIZZARD_KEYS: Record<string, StatKey> = {
  STRENGTH: 'strength', AGILITY: 'agility', STAMINA: 'stamina', INTELLECT: 'intellect', SPIRIT: 'spirit',
  ATTACK_POWER: 'attackPower', RANGED_ATTACK_POWER: 'rangedAttackPower', SPELL_POWER: 'spellPower', SPELL_HEALING: 'healing',
  HIT_RATING: 'hit', SPELL_HIT_RATING: 'spellHit', CRIT_RATING: 'crit', SPELL_CRIT_RATING: 'spellCrit', DEFENSE_SKILL_RATING: 'defense',
  DODGE_RATING: 'dodge', PARRY_RATING: 'parry', BLOCK_RATING: 'block', BLOCK_VALUE: 'blockValue', MANA_REGENERATION: 'mp5',
  FIRE_RESISTANCE: 'fireResistance', NATURE_RESISTANCE: 'natureResistance', FROST_RESISTANCE: 'frostResistance',
  SHADOW_RESISTANCE: 'shadowResistance', ARCANE_RESISTANCE: 'arcaneResistance'
}

export function statsFromWowApi(raw?: Record<string, number> | null): ItemStats {
  const out: ItemStats = {}
  for (const [k, v] of Object.entries(raw ?? {})) { const key = WOW_API_KEYS[k]; if (key && v) out[key] = (out[key] ?? 0) + Math.round(v) }
  return out
}

/** `item` d'un objet equipe (profil) ou `preview_item` (donnees de jeu) de l'API Blizzard. */
export function statsFromBlizzard(item?: { stats?: Array<{ type?: { type?: string }, value?: number, is_negated?: boolean }>, armor?: { value?: number } } | null): ItemStats {
  const out: ItemStats = {}
  if (item?.armor?.value) out.armor = item.armor.value
  for (const s of item?.stats ?? []) {
    const key = BLIZZARD_KEYS[s.type?.type ?? '']
    if (key && s.value && !s.is_negated) out[key] = (out[key] ?? 0) + s.value
  }
  return out
}

const QUALITY_BY_TYPE: Record<string, number> = { POOR: 0, COMMON: 1, UNCOMMON: 2, RARE: 3, EPIC: 4, LEGENDARY: 5 }
/** Qualite Blizzard (« EPIC ») vers l'indice du jeu. */
export const qualityFromBlizzard = (type?: string) => type ? QUALITY_BY_TYPE[type] : undefined
