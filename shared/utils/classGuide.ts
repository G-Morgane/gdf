/**
 * Coin des classes : une page par classe x spe, adresse /classes/<classe>/<spe> (slugs Wowhead, ex. warrior/arms).
 * Les spes sont dans le meme ordre que CLASS_SPECS (app/composables/useWow.ts).
 */
export const GUIDE_CLASSES: Record<string, { slug: string, specs: { slug: string, name: string }[] }> = {
  WARRIOR: { slug: 'warrior', specs: [{ slug: 'arms', name: 'Armes' }, { slug: 'fury', name: 'Fureur' }, { slug: 'protection', name: 'Protection' }] },
  PALADIN: { slug: 'paladin', specs: [{ slug: 'holy', name: 'Sacré' }, { slug: 'protection', name: 'Protection' }, { slug: 'retribution', name: 'Vindicte' }] },
  HUNTER: { slug: 'hunter', specs: [{ slug: 'beast-mastery', name: 'Maîtrise des bêtes' }, { slug: 'marksmanship', name: 'Précision' }, { slug: 'survival', name: 'Survie' }] },
  ROGUE: { slug: 'rogue', specs: [{ slug: 'assassination', name: 'Assassinat' }, { slug: 'combat', name: 'Combat' }, { slug: 'subtlety', name: 'Finesse' }] },
  PRIEST: { slug: 'priest', specs: [{ slug: 'discipline', name: 'Discipline' }, { slug: 'holy', name: 'Sacré' }, { slug: 'shadow', name: 'Ombre' }] },
  SHAMAN: { slug: 'shaman', specs: [{ slug: 'elemental', name: 'Élémentaire' }, { slug: 'enhancement', name: 'Amélioration' }, { slug: 'restoration', name: 'Restauration' }] },
  MAGE: { slug: 'mage', specs: [{ slug: 'arcane', name: 'Arcanes' }, { slug: 'fire', name: 'Feu' }, { slug: 'frost', name: 'Givre' }] },
  WARLOCK: { slug: 'warlock', specs: [{ slug: 'affliction', name: 'Affliction' }, { slug: 'demonology', name: 'Démonologie' }, { slug: 'destruction', name: 'Destruction' }] },
  DRUID: { slug: 'druid', specs: [{ slug: 'balance', name: 'Équilibre' }, { slug: 'feral', name: 'Farouche' }, { slug: 'restoration', name: 'Restauration' }] }
}

/** Encre de la couleur de classe sur parchemin ; pretre (blanc) et voleur (jaune) plus fonces pour rester lisibles. */
export const classInk = (color: string, className: string) =>
  `color-mix(in srgb, ${color} ${className === 'PRIEST' || className === 'ROGUE' ? 28 : 55}%, #2a1206)`

/** Classe et spe d'une adresse /classes/<classe>/<spe>, ou null si inconnues. */
export function guidePage(classSlug?: string, specSlug?: string) {
  const entry = Object.entries(GUIDE_CLASSES).find(([, c]) => c.slug === classSlug)
  if (!entry) return null
  const spec = entry[1].specs.find(s => s.slug === specSlug)
  return spec ? { className: entry[0], classSlug: entry[1].slug, specSlug: spec.slug, specName: spec.name } : null
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/-/g, ' ').trim()
// Abreviations courantes saisies a la main (meme idee que les alias de server/utils/wowheadBis.ts)
const SPEC_ALIASES: Record<string, string[]> = {
  protection: ['prot'], restoration: ['resto'], retribution: ['ret'], 'beast-mastery': ['bm'], marksmanship: ['mm'],
  feral: ['combat farouche', 'feral'], holy: ['sacre'], arcane: ['arcane']
}
/** Slug de la spe jouee par un personnage (spe saisie en francais ou en anglais), ou null. */
export function specSlugOf(className?: string | null, specName?: string | null) {
  const c = className ? GUIDE_CLASSES[className] : undefined
  if (!c || !specName) return null
  const n = fold(specName)
  return c.specs.find(s => fold(s.name) === n || fold(s.slug) === n || SPEC_ALIASES[s.slug]?.includes(n))?.slug ?? null
}

/** Rubriques d'une page : ordre d'affichage, icone, et ce que la proposition attend (lien, texte, ou l'un des deux). */
export const RESOURCE_CATEGORIES = {
  guide: { label: 'Guides', icon: 'i-game-icons-open-book', needs: 'url', hint: 'Guide écrit (Wowhead, Icy Veins, Google Doc...)' },
  rotation: { label: 'Rotation', icon: 'i-game-icons-cycle', needs: 'any', hint: 'Priorité de sorts, ouverture, cycle à suivre' },
  talents: { label: 'Talents', icon: 'i-game-icons-skills', needs: 'any', hint: 'Lien vers un calculateur de talents, et pourquoi ce choix' },
  macro: { label: 'Macros', icon: 'i-game-icons-scroll-unfurled', needs: 'body', hint: 'Le texte de la macro, à copier tel quel dans le jeu' },
  tip: { label: 'Conseils', icon: 'i-game-icons-light-bulb', needs: 'body', hint: 'Une astuce, une erreur à éviter, un réglage' },
  addon: { label: 'Addons et WeakAuras', icon: 'i-game-icons-gears', needs: 'any', hint: 'Addon utile ou chaîne d\'import WeakAura' },
  simulator: { label: 'Simulateurs et outils', icon: 'i-game-icons-abacus', needs: 'url', hint: 'Simulateur, calculateur de stats, comparateur' },
  video: { label: 'Vidéos', icon: 'i-game-icons-film-strip', needs: 'url', hint: 'Vidéo YouTube, Twitch...' },
  discord: { label: 'Discords', icon: 'i-simple-icons-discord', needs: 'url', hint: 'Lien d\'invitation du Discord de classe' }
} as const

export type ResourceCategory = keyof typeof RESOURCE_CATEGORIES
export const RESOURCE_CATEGORY_KEYS = Object.keys(RESOURCE_CATEGORIES) as ResourceCategory[]
