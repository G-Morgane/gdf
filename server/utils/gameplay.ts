/**
 * Metriques de gameplay calculees par joueur et par combat, stockees dans
 * player_performances.details. Fonctions pures : le sync WCL et le seed les partagent.
 */
import type { ConsumableCheck } from './consumables'

export interface CooldownUse { name: string, casts: number, possible: number }
export interface DeathEvent { atSec: number, pct: number, ability: string }

export interface PerfDetails {
  kill?: boolean
  durationSec?: number
  consumables?: ConsumableCheck
  cooldowns?: CooldownUse[]
  deathEvents?: DeathEvent[]
  /** Degats evitables subis, compares a la mediane du raid sur le meme combat */
  avoidable?: { amount: number, raidMedian: number, topAbility?: string }
  overhealPercent?: number | null
  // Raccourcis lus par les anciens ecrans
  flask?: boolean
  food?: boolean
}

/**
 * Cooldowns offensifs ou de soin a utiliser des que possible (noms Classic, secondes).
 * Talents : un cooldown n'est evalue que si le joueur l'a lance au moins une fois sur la periode.
 */
export const CLASS_COOLDOWNS: Record<string, Array<{ name: string, cd: number, label: string }>> = {
  WARRIOR: [{ name: 'Death Wish', cd: 180, label: 'Souhait mortel' }, { name: 'Sweeping Strikes', cd: 30, label: 'Attaques circulaires' }],
  ROGUE: [{ name: 'Blade Flurry', cd: 120, label: 'Déluge de lames' }, { name: 'Adrenaline Rush', cd: 300, label: 'Poussée d\'adrénaline' }, { name: 'Cold Blood', cd: 180, label: 'Sang froid' }],
  MAGE: [{ name: 'Arcane Power', cd: 180, label: 'Pouvoir des arcanes' }, { name: 'Combustion', cd: 180, label: 'Combustion' }, { name: 'Presence of Mind', cd: 180, label: 'Présence spirituelle' }],
  HUNTER: [{ name: 'Rapid Fire', cd: 300, label: 'Tir rapide' }, { name: 'Bestial Wrath', cd: 120, label: 'Courroux bestial' }],
  WARLOCK: [{ name: 'Amplify Curse', cd: 180, label: 'Malédiction amplifiée' }],
  PRIEST: [{ name: 'Inner Focus', cd: 180, label: 'Focalisation intérieure' }, { name: 'Power Infusion', cd: 180, label: 'Infusion de puissance' }],
  DRUID: [{ name: 'Innervate', cd: 360, label: 'Innervation' }, { name: 'Nature\'s Swiftness', cd: 180, label: 'Rapidité de la nature' }],
  SHAMAN: [{ name: 'Elemental Mastery', cd: 180, label: 'Maîtrise élémentaire' }, { name: 'Nature\'s Swiftness', cd: 180, label: 'Rapidité de la nature' }, { name: 'Mana Tide Totem', cd: 300, label: 'Totem de vague de mana' }],
  PALADIN: [{ name: 'Divine Favor', cd: 120, label: 'Faveur divine' }]
}
export const RACIAL_COOLDOWNS = [{ name: 'Blood Fury', cd: 120, label: 'Fureur sanguinaire' }, { name: 'Berserking', cd: 180, label: 'Berserker' }]

export const ALL_COOLDOWN_NAMES = [...new Set([...Object.values(CLASS_COOLDOWNS).flat(), ...RACIAL_COOLDOWNS].map(c => c.name))]

export function cooldownLabel(name: string) {
  return [...Object.values(CLASS_COOLDOWNS).flat(), ...RACIAL_COOLDOWNS].find(c => c.name === name)?.label ?? name
}

/** Nombre d'utilisations possibles sur le combat : une au pull, puis une par recharge */
export function possibleCasts(durationSec: number, cd: number) {
  return Math.max(1, Math.floor(Math.max(0, durationSec - 10) / cd) + 1)
}

export function cooldownUsage(className: string | null | undefined, castNames: string[], durationSec: number): CooldownUse[] {
  const list = [...(className ? CLASS_COOLDOWNS[className] ?? [] : []), ...RACIAL_COOLDOWNS]
  return list
    .map(c => ({ name: c.name, casts: castNames.filter(n => n === c.name).length, possible: possibleCasts(durationSec, c.cd) }))
    .filter(c => c.casts > 0 || (className && CLASS_COOLDOWNS[className]?.some(x => x.name === c.name)))
}

/**
 * Capacites evitables par boss (noms WCL anglais). Liste vide = pas d'analyse pour ce boss.
 * A remplir pour les raids Forever au fil des tentatives.
 */
export const AVOIDABLE_ABILITIES: Record<string, string[]> = {
  'Baron Geddon': ['Inferno', 'Living Bomb'],
  Ragnaros: ['Lava Burst', 'Wrath of Ragnaros'],
  Shazzrah: ['Arcane Explosion'],
  Magmadar: ['Lava Bomb'],
  Gehennas: ['Rain of Fire'],
  Lucifron: ['Impending Doom'],
  Onyxia: ['Flame Breath', 'Tail Sweep', 'Eruption']
}

export function median(values: number[]) {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}
