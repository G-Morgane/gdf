/**
 * Buffs et affaiblissements apportes par la composition d'un raid, regles de WoW: Forever (pas Classic) :
 * - build du 15 octobre 2026 : Cri de guerre, Aura de precision, Meneur de la meute, Aura de selenien et les totems
 *   Force de la terre, Grace de l'air, Furie-des-vents, Langue de feu et Resistance au feu touchent tout le raid ;
 *   Grace de l'air se cumule avec Furie-des-vents (deux totems d'air : deux chamans).
 * - notes officielles du 2 novembre 2026 : Salut et Benediction de lumiere retires ; Meneur de la meute redonne
 *   tous les types de critique et ne se cumule pas avec l'Aura de selenien.
 * Restent de groupe : auras de paladin, Pacte de sang, Fontaine de mana.
 * Sources : wowhead.com/forever/news/...-383456 et ...-383704.
 * Raid : un joueur suffit pour tout le raid (a portee). Groupe : il en faut un dans chaque groupe.
 * Les spes viennent de Raid-Helper, en anglais (« Holy1 », « Feral »...).
 */
interface BuffMember { name: string, className: string, specName?: string | null }

interface BuffDef {
  key: string
  label: string
  icon: string
  kind: 'buff' | 'debuff'
  scope: 'raid' | 'group'
  /** Classe, et spe si le sort vient d'un talent */
  className: string
  specs?: string[]
  /** Plusieurs sorts du meme type (benedictions, maledictions, totems d'air) : un joueur par sort */
  count?: number
  /** Nom de ces sorts au pluriel, pour l'explication du compteur */
  unit?: string
  /** Portee en metres (buffs de raid a portee) */
  range?: number
  /** Qui l'apporte, en toutes lettres (« un druide Équilibre ») */
  who: string
  /** Ce que ca donne */
  effect: string
}

export const RAID_BUFFS: BuffDef[] = [
  { key: 'fort', label: 'Robustesse', icon: 'i-game-icons-heart-plus', kind: 'buff', scope: 'raid', className: 'PRIEST', who: 'un prêtre', effect: 'Endurance en plus.' },
  { key: 'spirit', label: 'Esprit divin', icon: 'i-game-icons-angel-outfit', kind: 'buff', scope: 'raid', className: 'PRIEST', who: 'un prêtre (sort de base sur Forever, plus un talent)', effect: 'Esprit en plus, donc plus de régénération de mana.' },
  { key: 'int', label: 'Intelligence des Arcanes', icon: 'i-game-icons-brain', kind: 'buff', scope: 'raid', className: 'MAGE', who: 'un mage', effect: 'Intelligence en plus (mana et critique des sorts).' },
  { key: 'motw', label: 'Marque du fauve', icon: 'i-game-icons-paw-print', kind: 'buff', scope: 'raid', className: 'DRUID', who: 'un druide', effect: 'Toutes les caractéristiques, armure et résistances en plus.' },
  { key: 'bless', label: 'Bénédictions', icon: 'i-game-icons-holy-symbol', kind: 'buff', scope: 'raid', className: 'PALADIN', count: 3, unit: 'bénédictions', who: 'un paladin par bénédiction', effect: 'Puissance (puissance d\'attaque), Sagesse (mana), Rois (+10 % de caractéristiques). Une seule bénédiction par paladin sur chaque joueur. Salut et Lumière ont été retirées de Forever.' },
  { key: 'shout', label: 'Cri de guerre', icon: 'i-game-icons-shouting', kind: 'buff', scope: 'raid', range: 20, className: 'WARRIOR', who: 'un guerrier', effect: 'Puissance d\'attaque en mêlée (valeur réduite sur Forever, Cri de guerre amélioré compris).' },
  { key: 'totems', label: 'Totems', icon: 'i-game-icons-totem', kind: 'buff', scope: 'raid', range: 30, className: 'SHAMAN', count: 2, unit: 'totems d\'air', who: 'un chaman par totem d\'air', effect: 'Force de la terre, Langue de feu, Résistance au feu, et en air Grâce de l\'air ou Furie-des-vents. Les deux totems d\'air se cumulent sur Forever, mais un chaman n\'en pose qu\'un : il en faut deux.' },
  { key: 'manaspring', label: 'Fontaine de mana', icon: 'i-game-icons-crystal-ball', kind: 'buff', scope: 'group', className: 'SHAMAN', who: 'un chaman', effect: 'Régénération de mana. Reste un totem de groupe sur Forever.' },
  { key: 'aura', label: 'Aura de paladin', icon: 'i-game-icons-aura', kind: 'buff', scope: 'group', className: 'PALADIN', who: 'un paladin', effect: 'Dévotion (armure), Vindicte (dégâts renvoyés), Concentration. Les auras de résistance au feu, au givre et à l\'ombre touchent tout le raid.' },
  { key: 'lotp', label: 'Meneur de la meute', icon: 'i-game-icons-wolf-howl', kind: 'buff', scope: 'raid', range: 45, className: 'DRUID', specs: ['feral', 'guardian'], who: 'un druide farouche', effect: '+3 % de critique (tous types). Ne se cumule pas avec l\'Aura de sélénien.' },
  { key: 'moonkin', label: 'Aura de sélénien', icon: 'i-game-icons-owl', kind: 'buff', scope: 'raid', range: 45, className: 'DRUID', specs: ['balance'], who: 'un druide Équilibre', effect: '+3 % de critique des sorts. Ne se cumule pas avec Meneur de la meute, qui donne déjà ce bonus.' },
  { key: 'trueshot', label: 'Aura de précision', icon: 'i-game-icons-target-arrows', kind: 'buff', scope: 'raid', range: 45, className: 'HUNTER', specs: ['marksmanship'], who: 'un chasseur Précision', effect: 'Puissance d\'attaque à distance (jusqu\'à +100) : surtout pour les chasseurs.' },
  { key: 'pact', label: 'Pacte de sang', icon: 'i-game-icons-imp', kind: 'buff', scope: 'group', className: 'WARLOCK', who: 'un démoniste (diablotin)', effect: 'Endurance en plus.' },
  { key: 'sunder', label: 'Fracasser armure', icon: 'i-game-icons-broken-shield', kind: 'debuff', scope: 'raid', className: 'WARRIOR', who: 'un guerrier', effect: 'Baisse l\'armure du boss (5 fois), pour toute la mêlée.' },
  { key: 'curses', label: 'Malédictions', icon: 'i-game-icons-cursed-star', kind: 'debuff', scope: 'raid', className: 'WARLOCK', count: 2, unit: 'malédictions', who: 'un démoniste par malédiction', effect: 'Éléments (+10 % de dégâts magiques, toutes écoles sur Forever), Témérité (moins d\'armure). Une seule malédiction par démoniste sur le boss.' },
  { key: 'ff', label: 'Lucioles', icon: 'i-game-icons-fairy', kind: 'debuff', scope: 'raid', className: 'DRUID', who: 'un druide', effect: 'Baisse l\'armure du boss.' },
  { key: 'scorch', label: 'Brûlure améliorée', icon: 'i-game-icons-fire-ray', kind: 'debuff', scope: 'raid', className: 'MAGE', specs: ['fire'], who: 'un mage Feu (talent)', effect: '+15 % de dégâts de feu sur le boss.' },
  { key: 'weave', label: 'Tissage de l\'ombre', icon: 'i-game-icons-shadow-grasp', kind: 'debuff', scope: 'raid', className: 'PRIEST', specs: ['shadow'], who: 'un prêtre Ombre (talent)', effect: '+15 % de dégâts d\'ombre sur le boss.' },
  { key: 'judge', label: 'Jugements', icon: 'i-game-icons-gavel', kind: 'debuff', scope: 'raid', className: 'PALADIN', who: 'un paladin', effect: 'Jugement de sagesse : rend du mana à qui frappe le boss.' },
  { key: 'mark', label: 'Marque du chasseur', icon: 'i-game-icons-on-target', kind: 'debuff', scope: 'raid', className: 'HUNTER', who: 'un chasseur', effect: 'Puissance d\'attaque à distance contre le boss.' }
]

/** « Holy1 » devient « holy », « Beast Mastery » reste lisible */
const specOf = (m: BuffMember) => (m.specName ?? '').toLowerCase().replace(/\d+$/, '').trim()
const provides = (b: BuffDef, m: BuffMember) => m.className === b.className && (!b.specs || b.specs.includes(specOf(m)))

export interface BuffStatus {
  def: BuffDef
  /** Joueurs qui l'apportent */
  providers: string[]
  /** Raid : sorts couverts sur `of` ; groupe : groupes couverts sur `of` */
  have: number
  of: number
  /** Groupes sans le buff (portee groupe) */
  missingGroups: number[]
}

/** Explication du compteur, pour l'infobulle : pourquoi « 0/3 », « 2/4 »... */
export function buffExplain(b: BuffStatus): string[] {
  const d = b.def
  const lines: string[] = []
  if (d.scope === 'group') {
    lines.push(`Buff de groupe : il ne touche que le groupe de celui qui le lance. Il faut ${d.who} dans chacun des ${b.of} groupe${b.of > 1 ? 's' : ''} rempli${b.of > 1 ? 's' : ''}.`)
    lines.push(`${b.have}/${b.of} : couvert dans ${b.have} groupe${b.have > 1 ? 's' : ''} sur ${b.of}.`)
    if (b.missingGroups.length) lines.push(`Manque dans : groupe${b.missingGroups.length > 1 ? 's' : ''} ${b.missingGroups.join(', ')}.`)
  } else if (d.count) {
    lines.push(`Il faut ${d.who}, ${d.count} en tout.`)
    lines.push(`${b.have}/${b.of} : ${b.providers.length} joueur${b.providers.length > 1 ? 's' : ''} pour ${d.count} ${d.unit}.`)
  } else {
    lines.push(`${d.kind === 'buff' ? 'Pour tout le raid' : 'Sur le boss, pour tout le raid'} : ${d.who} suffit.`)
  }
  if (d.range) lines.push(`Touche tout le raid à ${d.range} m ou moins (buff de groupe en Classic, de raid sur Forever).`)
  lines.push(b.providers.length ? `Apporté par ${b.providers.join(', ')}.` : 'Personne dans les groupes pour l\'apporter.')
  return lines
}

/** Etat de chaque buff pour les groupes donnes (groupes vides ignores). */
export function raidBuffs(groups: Array<{ index: number, members: BuffMember[] }>): BuffStatus[] {
  const filled = groups.filter(g => g.members.length)
  return RAID_BUFFS.map((def) => {
    const providers = filled.flatMap(g => g.members.filter(m => provides(def, m)).map(m => m.name))
    if (def.scope === 'raid') {
      const of = def.count ?? 1
      return { def, providers, have: Math.min(of, providers.length), of, missingGroups: [] }
    }
    const missingGroups = filled.filter(g => !g.members.some(m => provides(def, m))).map(g => g.index)
    return { def, providers, have: filled.length - missingGroups.length, of: filled.length, missingGroups }
  })
}
