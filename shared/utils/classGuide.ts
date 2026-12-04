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

/**
 * Guides de reference par spe : liens vers Wowhead, wowtbc.gg et Kami Labs (pages WoW: Forever), affiches en tete
 * de chaque page classe x spe. Adresses verifiees a la main le 4 dec. 2026 ; on renvoie vers les sites, sans recopier
 * leurs textes (ils restent a jour, et ce sont leurs contenus).
 */
type Role = 'dps' | 'tank' | 'healer'
const ROLES: Record<string, Role> = {
  'warrior/protection': 'tank', 'paladin/protection': 'tank',
  'paladin/holy': 'healer', 'priest/discipline': 'healer', 'priest/holy': 'healer', 'shaman/restoration': 'healer', 'druid/restoration': 'healer'
}
// Pages « build » de Kami Labs (en francais) : slug de la spe, puis variantes hybrides rangees sous la spe la plus proche
const KAMI_BUILDS: Record<string, [slug: string, label?: string][]> = {
  'warrior/arms': [['guerrier-armes']], 'warrior/fury': [['guerrier-fureur']],
  'warrior/protection': [['guerrier-protection'], ['guerrier-fureur-protection', 'Fureur-Protection']],
  'paladin/holy': [['paladin-sacre'], ['paladin-sacre-protection', 'Sacré-Protection'], ['paladin-shockadin', 'Shockadin']],
  'paladin/protection': [['paladin-protection']],
  'paladin/retribution': [['paladin-vindicte'], ['paladin-vindicte-protection', 'Vindicte-Protection']],
  'hunter/beast-mastery': [['chasseur-maitrise-des-betes']], 'hunter/marksmanship': [['chasseur-precision']], 'hunter/survival': [['chasseur-survie']],
  'rogue/assassination': [['voleur-assassinat']], 'rogue/combat': [['voleur-combat']], 'rogue/subtlety': [['voleur-finesse']],
  'priest/discipline': [['pretre-discipline']], 'priest/holy': [['pretre-sacre'], ['pretre-chatiment', 'Châtiment']],
  'priest/shadow': [['pretre-ombre-shadow-magic']],
  'shaman/elemental': [['chaman-elementaire'], ['chaman-elehance', 'Élé-Amélio']], 'shaman/enhancement': [['chaman-amelioration']],
  'shaman/restoration': [['chaman-restauration']],
  'mage/arcane': [['mage-arcane']], 'mage/fire': [['mage-feu']], 'mage/frost': [['mage-givre'], ['mage-givrefeu', 'Givrefeu']],
  'warlock/affliction': [['demoniste-affliction']], 'warlock/demonology': [['demoniste-demonologie']], 'warlock/destruction': [['demoniste-destruction']],
  'druid/balance': [['druide-equilibre']], 'druid/feral': [['druide-farouche'], ['druide-gardien', 'Gardien (tank)']], 'druid/restoration': [['druide-restauration']]
}

export interface GuideSource { site: string, lang: 'FR' | 'EN', links: { label: string, url: string }[] }

/** Liens de reference d'une page classe x spe, par site. Le druide farouche a ses guides DPS et tank. */
export function guideSources(classSlug: string, specSlug: string): GuideSource[] {
  const key = `${classSlug}/${specSlug}`
  const feral = key === 'druid/feral'
  const wh = `https://www.wowhead.com/forever/guide/classes/${key}`
  const whRoles: Role[] = feral ? ['dps', 'tank'] : [ROLES[key] ?? 'dps']
  const tag = (r: Role) => feral ? (r === 'tank' ? ' (tank)' : ' (DPS)') : ''
  const tbcSpecs = feral ? [['feral-dps-druid', ' (DPS)'], ['feral-tank-druid', ' (tank)']] : [[`${specSlug}-${classSlug}`, '']]
  const tbc = 'https://wowtbc.gg/warcraftforever'
  return [
    {
      site: 'Wowhead', lang: 'EN', links: [
        ...whRoles.flatMap(r => [
          { label: `Guide${tag(r)}`, url: `${wh}/overview-pve-${r}` },
          { label: `Talents${tag(r)}`, url: `${wh}/talent-builds-pve-${r}` },
          { label: `Rotation${tag(r)}`, url: `${wh}/rotation-cooldowns-pve-${r}` }
        ]),
        { label: 'Liste BiS', url: `${wh}/${feral ? 'bis-gear-dps' : 'bis-gear'}` }
      ]
    },
    {
      site: 'wowtbc.gg', lang: 'EN', links: [
        ...tbcSpecs.map(([s, t]) => ({ label: `Guide et rotation${t}`, url: `${tbc}/class-guides/${s}/` })),
        { label: 'Calculateur de talents', url: `${tbc}/talent-calculator/${classSlug}/` },
        { label: 'Liste BiS', url: `${tbc}/bis-list/${tbcSpecs[0]![0]}/` }
      ]
    },
    {
      site: 'Kami Labs', lang: 'FR', links: [
        ...(KAMI_BUILDS[key] ?? []).map(([s, label]) => ({ label: label ? `Build ${label}` : 'Build et talents', url: `https://kami-labs.fr/wow-forever/build-${s}-wow-forever/` })),
        { label: 'Macros', url: 'https://kami-labs.fr/macros-wow-forever/' },
        { label: 'Addons', url: 'https://kami-labs.fr/addons-wow-forever/' }
      ]
    }
  ]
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
