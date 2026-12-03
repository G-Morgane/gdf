/**
 * Avatars de personnage : portraits peints, un fichier par portrait dans public/avatars/<planche>-<n>.webp.
 * Chaque portrait est rattache aux classes qu'il evoque (bouclier, arc et familier, dague, lune...).
 * Sans choix du joueur, on attribue un portrait de sa classe, de sa race si possible, toujours le meme pour un perso.
 */
export type WowClass = 'WARRIOR' | 'PALADIN' | 'HUNTER' | 'ROGUE' | 'PRIEST' | 'SHAMAN' | 'MAGE' | 'WARLOCK' | 'DRUID'

export interface AvatarSheet { id: string, label: string, races: string[], portraits: WowClass[][] }

/** Planches, dans l'ordre des cases (gauche a droite, haut en bas). */
export const AVATAR_SHEETS: AvatarSheet[] = [
  {
    id: 'ne', label: 'Elfes de la nuit', races: ['NightElf'],
    portraits: [
      ['WARRIOR', 'PALADIN'], ['WARRIOR'], ['HUNTER'], ['HUNTER'], ['ROGUE'],
      ['ROGUE'], ['PRIEST'], ['PRIEST'], ['DRUID', 'SHAMAN'], ['DRUID']
    ]
  },
  {
    id: 'gn', label: 'Gnomes', races: ['Gnome'],
    portraits: [
      ['WARRIOR', 'PALADIN'], ['WARRIOR'], ['ROGUE'], ['ROGUE'], ['MAGE', 'PRIEST'],
      ['PRIEST', 'PALADIN'], ['MAGE'], ['MAGE', 'WARLOCK'], ['WARLOCK'], ['WARLOCK']
    ]
  },
  {
    id: 'hu', label: 'Humains', races: ['Human'],
    portraits: [
      ['WARRIOR', 'PALADIN'], ['WARRIOR'], ['PALADIN'], ['PALADIN'], ['HUNTER'], ['HUNTER'], ['ROGUE'],
      ['ROGUE'], ['PRIEST'], ['PRIEST'], ['MAGE'], ['MAGE'], ['WARLOCK'], ['WARLOCK']
    ]
  },
  {
    id: 'dw', label: 'Nains', races: ['Dwarf'],
    portraits: [
      ['WARRIOR'], ['WARRIOR'], ['PALADIN'], ['PALADIN', 'WARRIOR'], ['HUNTER'], ['HUNTER'],
      ['ROGUE'], ['ROGUE'], ['PRIEST'], ['PRIEST'], ['SHAMAN'], ['SHAMAN']
    ]
  },
  {
    // Eolides (race de WoW Forever ; prefixe de fichier « he » garde). Identifiant de race du jeu pas encore vu :
    // variantes probables, a corriger quand l'addon remontera un Eolide (colonne characters.race)
    id: 'he', label: 'Éolides', races: ['Eolide', 'Eolides', 'HighElf'],
    portraits: [
      ['WARRIOR', 'PALADIN'], ['PALADIN', 'WARRIOR'], ['HUNTER'], ['HUNTER'], ['ROGUE'],
      ['ROGUE'], ['MAGE'], ['MAGE'], ['DRUID', 'SHAMAN', 'HUNTER'], ['DRUID', 'SHAMAN']
    ]
  }
]

export interface Avatar { id: string, sheet: string, classes: WowClass[] }

export const AVATARS: Avatar[] = AVATAR_SHEETS.flatMap(s => s.portraits.map((classes, i) => ({ id: `${s.id}-${i + 1}`, sheet: s.id, classes })))
const AVATAR_IDS = new Set(AVATARS.map(a => a.id))

export const isAvatarId = (id: unknown): id is string => typeof id === 'string' && AVATAR_IDS.has(id)
// Version des fichiers : a incrementer quand une planche est redecoupee (sinon le cache garde l'ancien portrait)
const AVATAR_VERSION = 2
export const avatarUrl = (id: string) => `/avatars/${id}.webp?v=${AVATAR_VERSION}`
/** Meme personnage en pied (public/avatars/full/<id>.webp), pour le centre de la fenetre d'equipement */
export const fullAvatarUrl = (id: string) => `/avatars/full/${id}.webp?v=${AVATAR_VERSION}`

/**
 * Taille des races en pied, relative aux elfes de la nuit (les plus grands) : chaque image remplit sa hauteur,
 * on reduit donc la figure selon sa planche pour garder les proportions du jeu.
 */
const FIGURE_HEIGHT: Record<string, number> = { ne: 1, hu: 0.87, he: 0.87, dw: 0.72, gn: 0.58 }
export const figureHeight = (id: string) => FIGURE_HEIGHT[id.split('-')[0]!] ?? 0.87

/** Petit hachage stable : le meme perso garde le meme portrait par defaut. */
function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

/**
 * Portrait par defaut : ceux de la classe et de la race, sinon ceux de la classe, sinon n'importe lequel.
 * `seed` (nom ou id du perso) choisit parmi les candidats, de facon stable.
 */
export function defaultAvatar(seed: string | number, className?: string | null, race?: string | null): string {
  const ofClass = AVATARS.filter(a => className && a.classes.includes(className as WowClass))
  const sheet = race ? AVATAR_SHEETS.find(s => s.races.includes(race))?.id : undefined
  const ofRace = ofClass.filter(a => a.sheet === sheet)
  const pool = ofRace.length ? ofRace : ofClass.length ? ofClass : AVATARS
  return pool[hash(String(seed)) % pool.length]!.id
}

/** Portrait affiche : celui choisi s'il est valide, sinon celui par defaut. */
export const characterAvatar = (c: { name: string, avatar?: string | null, className?: string | null, race?: string | null }) =>
  isAvatarId(c.avatar) ? c.avatar : defaultAvatar(c.name, c.className, c.race)
