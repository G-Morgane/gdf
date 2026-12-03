/**
 * Buffs et affaiblissements apportes par la composition d'un raid (Classic).
 * Raid : un seul joueur de la classe suffit pour tout le raid. Groupe : il en faut un dans chaque groupe.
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
  /** Plusieurs sorts du meme type (benedictions, maledictions) : un joueur par sort */
  count?: number
  hint: string
}

export const RAID_BUFFS: BuffDef[] = [
  { key: 'fort', label: 'Robustesse', icon: 'i-game-icons-heart-plus', kind: 'buff', scope: 'raid', className: 'PRIEST', hint: 'Prêtre' },
  { key: 'spirit', label: 'Esprit divin', icon: 'i-game-icons-angel-outfit', kind: 'buff', scope: 'raid', className: 'PRIEST', specs: ['discipline'], hint: 'Prêtre Discipline' },
  { key: 'int', label: 'Intelligence des Arcanes', icon: 'i-game-icons-brain', kind: 'buff', scope: 'raid', className: 'MAGE', hint: 'Mage' },
  { key: 'motw', label: 'Marque du fauve', icon: 'i-game-icons-paw-print', kind: 'buff', scope: 'raid', className: 'DRUID', hint: 'Druide' },
  { key: 'bless', label: 'Bénédictions', icon: 'i-game-icons-holy-symbol', kind: 'buff', scope: 'raid', className: 'PALADIN', count: 4, hint: 'Un paladin par bénédiction : Puissance, Sagesse, Rois, Salut' },
  { key: 'shout', label: 'Cri de guerre', icon: 'i-game-icons-shouting', kind: 'buff', scope: 'group', className: 'WARRIOR', hint: 'Guerrier dans le groupe' },
  { key: 'totems', label: 'Totems', icon: 'i-game-icons-totem', kind: 'buff', scope: 'group', className: 'SHAMAN', hint: 'Chaman dans le groupe (Force de la terre, Grâce de l\'air, Furie-des-vents)' },
  { key: 'aura', label: 'Aura de paladin', icon: 'i-game-icons-aura', kind: 'buff', scope: 'group', className: 'PALADIN', hint: 'Paladin dans le groupe (Dévotion, Vindicte...)' },
  { key: 'lotp', label: 'Meneur de la meute', icon: 'i-game-icons-wolf-howl', kind: 'buff', scope: 'group', className: 'DRUID', specs: ['feral', 'guardian'], hint: 'Druide farouche dans le groupe (critique des mêlées)' },
  { key: 'moonkin', label: 'Aura de sélénien', icon: 'i-game-icons-owl', kind: 'buff', scope: 'group', className: 'DRUID', specs: ['balance'], hint: 'Druide Équilibre dans le groupe (critique des sorts)' },
  { key: 'trueshot', label: 'Aura de précision', icon: 'i-game-icons-target-arrows', kind: 'buff', scope: 'group', className: 'HUNTER', specs: ['marksmanship'], hint: 'Chasseur Précision dans le groupe' },
  { key: 'pact', label: 'Pacte de sang', icon: 'i-game-icons-imp', kind: 'buff', scope: 'group', className: 'WARLOCK', hint: 'Démoniste dans le groupe (diablotin)' },
  { key: 'sunder', label: 'Fracasser armure', icon: 'i-game-icons-broken-shield', kind: 'debuff', scope: 'raid', className: 'WARRIOR', hint: 'Guerrier' },
  { key: 'curses', label: 'Malédictions', icon: 'i-game-icons-cursed-star', kind: 'debuff', scope: 'raid', className: 'WARLOCK', count: 2, hint: 'Un démoniste par malédiction : Éléments, Témérité' },
  { key: 'ff', label: 'Lucioles', icon: 'i-game-icons-fairy', kind: 'debuff', scope: 'raid', className: 'DRUID', hint: 'Druide' },
  { key: 'scorch', label: 'Brûlure améliorée', icon: 'i-game-icons-fire-ray', kind: 'debuff', scope: 'raid', className: 'MAGE', specs: ['fire'], hint: 'Mage Feu' },
  { key: 'weave', label: 'Tissage de l\'ombre', icon: 'i-game-icons-shadow-grasp', kind: 'debuff', scope: 'raid', className: 'PRIEST', specs: ['shadow'], hint: 'Prêtre Ombre' },
  { key: 'judge', label: 'Jugements', icon: 'i-game-icons-gavel', kind: 'debuff', scope: 'raid', className: 'PALADIN', hint: 'Paladin (Sagesse, Lumière)' },
  { key: 'mark', label: 'Marque du chasseur', icon: 'i-game-icons-on-target', kind: 'debuff', scope: 'raid', className: 'HUNTER', hint: 'Chasseur' }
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
