/**
 * Metiers de WoW Classic tels que le jeu les nomme en francais (nom remonte par l'addon), avec leur icone
 * (silhouette game-icons) et leur famille. Un metier inconnu de cette liste (propre a Forever) s'affiche quand meme.
 */
export type ProfessionKind = 'craft' | 'gather' | 'secondary'

export interface ProfessionDef { name: string, icon: string, kind: ProfessionKind, tint: string }

export const PROFESSIONS: ProfessionDef[] = [
  { name: 'Alchimie', icon: 'i-game-icons-potion-ball', kind: 'craft', tint: '#4f7a2a' },
  { name: 'Forge', icon: 'i-game-icons-anvil-impact', kind: 'craft', tint: '#5a5f68' },
  { name: 'Enchantement', icon: 'i-game-icons-magic-swirl', kind: 'craft', tint: '#6a3f9a' },
  { name: 'Ingénierie', icon: 'i-game-icons-gears', kind: 'craft', tint: '#8a5a1c' },
  { name: 'Travail du cuir', icon: 'i-game-icons-leather-armor', kind: 'craft', tint: '#7a4524' },
  { name: 'Couture', icon: 'i-game-icons-sewing-needle', kind: 'craft', tint: '#9a3a4a' },
  { name: 'Herboristerie', icon: 'i-game-icons-herbs-bundle', kind: 'gather', tint: '#3f7a3a' },
  { name: 'Minage', icon: 'i-game-icons-mining', kind: 'gather', tint: '#6a5038' },
  { name: 'Dépeçage', icon: 'i-game-icons-bowie-knife', kind: 'gather', tint: '#7a3a2a' },
  { name: 'Cuisine', icon: 'i-game-icons-cooking-pot', kind: 'secondary', tint: '#a0601c' },
  { name: 'Secourisme', icon: 'i-game-icons-bandage-roll', kind: 'secondary', tint: '#a02a2a' },
  { name: 'Pêche', icon: 'i-game-icons-fishing-pole', kind: 'secondary', tint: '#2a5a8a' }
]

export const PROFESSION_KIND_LABELS: Record<ProfessionKind, string> = {
  craft: 'Artisanat', gather: 'Récolte', secondary: 'Métiers secondaires'
}

/**
 * Icones peintes (public/metiers/<slug>.webp, decoupees par scripts/profession-icons.ts).
 * Les metiers de la planche absents de Classic (joaillerie, calligraphie, menuiserie) servent si Forever les ajoute.
 */
const PAINTED = new Set(['alchimie', 'forge', 'enchantement', 'ingenierie', 'travail-du-cuir', 'couture', 'herboristerie', 'minage', 'depecage', 'cuisine', 'peche', 'joaillerie', 'calligraphie', 'menuiserie'])
export const professionImage = (name: string) => {
  const slug = professionSlug(name)
  return PAINTED.has(slug) ? `/metiers/${slug}.webp` : null
}

/**
 * Provenance d'une recette selon Wowhead (champ « source » des listes de sorts), au format « ou l'apprendre ».
 * Les autres codes (et une provenance absente) ne sont pas montres.
 */
export const RECIPE_SOURCES: Record<number, string> = {
  6: 'maître de métier',
  5: 'marchand',
  2: 'butin',
  4: 'quête',
  7: 'découverte',
  10: 'connue d\'office',
  11: 'événement mondial',
  12: 'haut fait'
}
/** Libelle des provenances connues d'une recette, du plus courant au plus rare ; null si aucune. */
export const recipeSourceLabel = (sources?: number[] | null) => {
  const labels = Object.entries(RECIPE_SOURCES).filter(([code]) => sources?.includes(Number(code))).map(([, l]) => l)
  return labels.length ? labels.join(' ou ') : null
}

/** Niveau maximal d'un metier sur Classic (artisan). */
export const PROFESSION_MAX_SKILL = 300

export const professionDef = (name: string): ProfessionDef =>
  PROFESSIONS.find(p => p.name === name) ?? { name, icon: 'i-game-icons-hammer-nails', kind: 'craft', tint: '#6a4426' }

/** Slug d'URL d'un metier (« Travail du cuir » -> « travail-du-cuir »). */
export const professionSlug = (name: string) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const CRAFT_STATUS_LABELS: Record<string, string> = {
  open: 'En attente', accepted: 'En cours', done: 'Livrée', cancelled: 'Annulée'
}

/**
 * Consommables et pieces fabriquees qui comptent en raid : sert a reperer ceux que personne ne sait faire.
 * Le nom vient de la fiche Wowhead (en francais) une fois importee ; celui-ci sert en attendant.
 */
export interface RaidCraft { itemId: number, name: string, profession: string, group: string }

export const RAID_CRAFTS: RaidCraft[] = [
  { itemId: 13510, name: 'Flacon des Titans', profession: 'Alchimie', group: 'Flacons' },
  { itemId: 13511, name: 'Flacon de sagesse distillée', profession: 'Alchimie', group: 'Flacons' },
  { itemId: 13512, name: 'Flacon de pouvoir suprême', profession: 'Alchimie', group: 'Flacons' },
  { itemId: 13513, name: 'Flacon de résistance chromatique', profession: 'Alchimie', group: 'Flacons' },
  { itemId: 13452, name: 'Élixir de la mangouste', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 9206, name: 'Élixir des géants', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 13454, name: 'Élixir des arcanes supérieur', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 9264, name: 'Élixir de puissance de l\'ombre', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 21546, name: 'Élixir de puissance de feu supérieure', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 13445, name: 'Élixir de défense supérieure', profession: 'Alchimie', group: 'Élixirs' },
  { itemId: 13444, name: 'Potion de mana majeure', profession: 'Alchimie', group: 'Potions' },
  { itemId: 13446, name: 'Potion de soins majeure', profession: 'Alchimie', group: 'Potions' },
  { itemId: 13442, name: 'Potion de rage puissante', profession: 'Alchimie', group: 'Potions' },
  { itemId: 5634, name: 'Potion de liberté d\'action', profession: 'Alchimie', group: 'Potions' },
  { itemId: 13457, name: 'Potion de protection contre le feu supérieure', profession: 'Alchimie', group: 'Protections' },
  { itemId: 13459, name: 'Potion de protection contre l\'ombre supérieure', profession: 'Alchimie', group: 'Protections' },
  { itemId: 13458, name: 'Potion de protection contre la nature supérieure', profession: 'Alchimie', group: 'Protections' },
  { itemId: 20749, name: 'Huile de sorcier brillante', profession: 'Enchantement', group: 'Armes' },
  { itemId: 20748, name: 'Huile de mana brillante', profession: 'Enchantement', group: 'Armes' },
  { itemId: 12404, name: 'Pierre à aiguiser dense', profession: 'Forge', group: 'Armes' },
  { itemId: 12643, name: 'Pierre de lest dense', profession: 'Forge', group: 'Armes' },
  { itemId: 18262, name: 'Pierre à aiguiser élémentaire', profession: 'Forge', group: 'Armes' },
  { itemId: 13928, name: 'Calmar grillé', profession: 'Cuisine', group: 'Nourriture' },
  { itemId: 13931, name: 'Soupe d\'aileron de nuit', profession: 'Cuisine', group: 'Nourriture' },
  { itemId: 20452, name: 'Boulettes du désert fumées', profession: 'Cuisine', group: 'Nourriture' },
  { itemId: 18641, name: 'Dynamite dense', profession: 'Ingénierie', group: 'Explosifs' },
  { itemId: 15993, name: 'Grenade en thorium', profession: 'Ingénierie', group: 'Explosifs' },
  { itemId: 10646, name: 'Charge de sapeur gobelin', profession: 'Ingénierie', group: 'Explosifs' },
  { itemId: 14530, name: 'Bandage épais en étoffe runique', profession: 'Secourisme', group: 'Soins' }
]
