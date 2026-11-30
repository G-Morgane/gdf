export const CLASS_LABELS: Record<string, string> = {
  WARRIOR: 'Guerrier', PALADIN: 'Paladin', HUNTER: 'Chasseur', ROGUE: 'Voleur', PRIEST: 'Prêtre',
  SHAMAN: 'Chaman', MAGE: 'Mage', WARLOCK: 'Démoniste', DRUID: 'Druide'
}

export const CLASS_COLORS: Record<string, string> = {
  WARRIOR: '#C69B6D', PALADIN: '#F48CBA', HUNTER: '#AAD372', ROGUE: '#FFF468', PRIEST: '#FFFFFF',
  SHAMAN: '#0070DD', MAGE: '#3FC7EB', WARLOCK: '#8788EE', DRUID: '#FF7C0A'
}

export function useWow() {
  const classLabel = (c?: string | null) => (c ? CLASS_LABELS[c] ?? c : '?')
  const classColor = (c?: string | null) => (c ? CLASS_COLORS[c] ?? '#999' : '#999')
  const formatDate = (d?: string | Date | null) => d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : ''
  return { classLabel, classColor, formatDate }
}

/** Specialisations par classe (noms affiches, saisis tels quels en base). */
export const CLASS_SPECS: Record<string, string[]> = {
  WARRIOR: ['Armes', 'Fureur', 'Protection'], PALADIN: ['Sacré', 'Protection', 'Vindicte'], HUNTER: ['Maîtrise des bêtes', 'Précision', 'Survie'],
  ROGUE: ['Assassinat', 'Combat', 'Finesse'], PRIEST: ['Discipline', 'Sacré', 'Ombre'], SHAMAN: ['Élémentaire', 'Amélioration', 'Restauration'],
  MAGE: ['Arcanes', 'Feu', 'Givre'], WARLOCK: ['Affliction', 'Démonologie', 'Destruction'], DRUID: ['Équilibre', 'Farouche', 'Restauration']
}

/** Emplacements d'objet (catalogue), alignes sur ITEM_SLOTS cote serveur. */
export const ITEM_SLOT_LABELS: Record<string, string> = {
  HEAD: 'Tête', NECK: 'Cou', SHOULDER: 'Épaules', BACK: 'Dos', CHEST: 'Torse', WRIST: 'Poignets', HANDS: 'Mains', WAIST: 'Taille',
  LEGS: 'Jambes', FEET: 'Pieds', FINGER: 'Doigt', TRINKET: 'Bijou', MAIN_HAND: 'Une main', TWO_HAND: 'Deux mains', OFF_HAND: 'Main gauche', RANGED: 'À distance'
}

/** Cases du personnage (stuff porte). */
export const GEAR_SLOT_LABELS: Record<string, string> = {
  HEAD: 'Tête', NECK: 'Cou', SHOULDER: 'Épaules', BACK: 'Dos', CHEST: 'Torse', WRIST: 'Poignets', HANDS: 'Mains', WAIST: 'Taille',
  LEGS: 'Jambes', FEET: 'Pieds', FINGER_1: 'Doigt 1', FINGER_2: 'Doigt 2', TRINKET_1: 'Bijou 1', TRINKET_2: 'Bijou 2',
  MAIN_HAND: 'Main droite', OFF_HAND: 'Main gauche', RANGED: 'À distance'
}

export const QUALITY_COLORS = ['#9d9d9d', '#ffffff', '#1eff00', '#0070dd', '#a335ee', '#ff8000']

export const TENSION_STYLE: Record<string, { label: string, color: 'error' | 'warning' | 'info' | 'neutral' }> = {
  forte: { label: 'Forte tension', color: 'error' }, moyenne: { label: 'Tension moyenne', color: 'warning' },
  faible: { label: 'Faible', color: 'info' }, aucune: { label: 'Aucune demande', color: 'neutral' }
}

export const AWARD_KINDS: Record<string, string> = { bis: 'BiS', upgrade: 'Amélioration', offspec: 'Hors spé' }

/** Message d'erreur lisible depuis une erreur $fetch. */
export const errorMessage = (e: any) => e?.data?.statusMessage ?? e?.statusMessage ?? e?.message ?? 'Erreur inconnue'

/** Origine d'un objet dans les listes BiS Wowhead. */
export const SOURCE_TYPE_LABELS: Record<string, string> = {
  dungeon: 'Donjon', raid: 'Raid', world: 'Monde', craft: 'Artisanat', quest: 'Quête', pvp: 'JcJ', reputation: 'Réputation', other: 'Autre'
}

export const ROLE_LABELS: Record<string, string> = { Tank: 'Tank', Healer: 'Soigneur', Melee: 'Mêlée', Ranged: 'Distance' }
export const ROLE_ICONS: Record<string, string> = { Tank: 'i-game-icons-checked-shield', Healer: 'i-game-icons-healing', Melee: 'i-game-icons-broadsword', Ranged: 'i-game-icons-pocket-bow' }
