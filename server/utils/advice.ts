/**
 * Moteur de regles : transforme les performances d'un joueur sur une fenetre de combats
 * (un rapport, ou les derniers raids) en conseils lisibles, chacun avec un score d'impact.
 * Deterministe et explicable. Un LLM peut venir en surcouche pour rediger, pas pour juger.
 */
import { hasElixirCoverage } from './consumables'
import { cooldownLabel, median, type PerfDetails } from './gameplay'

export interface FightPerf {
  encounterName?: string | null
  parsePercent?: number | null
  activePercent?: number | null
  deaths: number
  details: PerfDetails
}

export interface PlayerWindow {
  characterName: string
  className?: string | null
  specName?: string | null
  role?: string | null
  fights: FightPerf[]
}

export type Severity = 'info' | 'warning' | 'critical'

export interface Advice {
  characterName: string
  severity: Severity
  rule: string
  /** Constat chiffre */
  message: string
  /** Action concrete pour s'ameliorer */
  tip: string
  /** 0 a 100 : estimation de ce que le joueur gagne a corriger ce point */
  impact: number
}

export interface AdviceContext {
  medianParse: number
  medianParseByClass: Record<string, number>
}

const CLASS_PLURAL: Record<string, string> = {
  WARRIOR: 'Guerriers', PALADIN: 'Paladins', HUNTER: 'Chasseurs', ROGUE: 'Voleurs', PRIEST: 'Prêtres',
  SHAMAN: 'Chamans', MAGE: 'Mages', WARLOCK: 'Démonistes', DRUID: 'Druides'
}

/** Base de rotation par classe, reprise dans les conseils de performance */
const CLASS_TIPS: Record<string, string> = {
  WARRIOR: 'Garder Sanguinaire et Tourbillon en recharge, Frappe héroïque seulement au-dessus de 50 de rage.',
  ROGUE: 'Maintenir Débiter en permanence, finir à 5 points de combo, ne jamais rester à 100 d\'énergie.',
  MAGE: 'Enchaîner les sorts sans pause, Évocation quand la mana baisse, gemme de mana avant la potion.',
  HUNTER: 'Garder le Tir automatique actif, placer Visée et Tir des arcanes entre deux tirs, rester à portée.',
  WARLOCK: 'Trait de l\'ombre en continu, Connexion plutôt que boire, malédiction assignée posée dès le pull.',
  PRIEST: 'Anticiper les dégâts : soins lancés avant les pics, Soins rapides réservés aux urgences.',
  DRUID: 'Récupération sur les tanks en continu, annuler les soins devenus inutiles en fin d\'incantation.',
  SHAMAN: 'Salve de guérison sur les groupes blessés, totems replacés après chaque déplacement du raid.',
  PALADIN: 'Lumière sacrée au rang adapté, Éclair lumineux pour l\'efficience, Bénédictions maintenues.'
}

const pct = (v: number) => `${Math.round(v * 100)} %`
const avg = (values: number[]) => values.length ? values.reduce((s, v) => s + v, 0) / values.length : null

/** Agregats d'une fenetre de combats, aussi renvoyes tels quels a la fiche joueur */
export function summarize(w: PlayerWindow) {
  const fights = w.fights
  const n = fights.length
  const withCons = fights.filter(f => f.details.consumables)
  const rate = (pred: (f: FightPerf) => boolean, list = withCons) => list.length ? list.filter(pred).length / list.length : null
  const weaponKnown = withCons.filter(f => f.details.consumables!.weapon != null)
  const longKills = withCons.filter(f => f.details.kill && (f.details.durationSec ?? 0) >= 90)

  const cds: Record<string, { name: string, label: string, casts: number, possible: number }> = {}
  for (const f of fights) for (const c of f.details.cooldowns ?? []) {
    const a = (cds[c.name] ??= { name: c.name, label: cooldownLabel(c.name), casts: 0, possible: 0 })
    a.casts += c.casts
    a.possible += c.possible
  }
  // Un cooldown jamais lance sur la periode = talent probablement absent, on ne le juge pas
  const cooldowns = Object.values(cds).filter(c => c.casts > 0).map(c => ({ ...c, usage: Math.min(1, c.casts / c.possible) }))

  const deathEvents = fights.flatMap(f => (f.details.deathEvents ?? []).map(d => ({ ...d, encounterName: f.encounterName ?? null })))
  const deathsByAbility: Record<string, number> = {}
  for (const d of deathEvents) deathsByAbility[d.ability] = (deathsByAbility[d.ability] ?? 0) + 1

  const avoidFights = fights.filter(f => f.details.avoidable && f.details.avoidable.raidMedian > 0)
  const avoidAbilities: Record<string, number> = {}
  for (const f of avoidFights) if (f.details.avoidable!.topAbility) avoidAbilities[f.details.avoidable!.topAbility] = (avoidAbilities[f.details.avoidable!.topAbility] ?? 0) + 1
  const avoidSum = avoidFights.reduce((s, f) => s + f.details.avoidable!.amount, 0)
  const avoidMedianSum = avoidFights.reduce((s, f) => s + f.details.avoidable!.raidMedian, 0)

  return {
    fights: n,
    avgParse: avg(fights.map(f => f.parsePercent).filter((v): v is number => v != null)),
    avgActive: avg(fights.map(f => f.activePercent).filter((v): v is number => v != null)),
    deaths: fights.reduce((s, f) => s + f.deaths, 0),
    earlyDeaths: deathEvents.filter(d => d.pct < 0.5).length,
    deathsByAbility: Object.entries(deathsByAbility).sort((a, b) => b[1] - a[1]).map(([ability, count]) => ({ ability, count })),
    deathEvents,
    consumables: {
      analysed: withCons.length,
      elixirs: rate(f => hasElixirCoverage(f.details.consumables!)),
      flask: rate(f => f.details.consumables!.flask),
      food: rate(f => f.details.consumables!.food),
      weapon: rate(f => f.details.consumables!.weapon === true, weaponKnown),
      potionOnLongKills: rate(f => f.details.consumables!.potions + f.details.consumables!.protection > 0, longKills),
      longKills: longKills.length,
      potionsUsed: withCons.reduce((s, f) => s + f.details.consumables!.potions + f.details.consumables!.protection, 0)
    },
    cooldowns,
    avoidable: avoidFights.length ? { ratio: avoidSum / avoidMedianSum, fights: avoidFights.length, topAbility: Object.entries(avoidAbilities).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null } : null,
    overheal: avg(fights.map(f => f.details.overhealPercent).filter((v): v is number => v != null))
  }
}

export type WindowSummary = ReturnType<typeof summarize>

type RuleResult = Omit<Advice, 'characterName' | 'severity'>
interface Rule { id: string, apply: (s: WindowSummary, w: PlayerWindow, ctx: AdviceContext) => Omit<RuleResult, 'rule'> | null }

const cap = (v: number, max = 60) => Math.max(0, Math.min(max, Math.round(v)))

export const RULES: Rule[] = [
  {
    id: 'consumables-elixirs',
    apply: (s) => {
      const r = s.consumables.elixirs
      if (r == null || r > 0.8) return null
      return {
        impact: cap(15 + 45 * (1 - r)),
        message: `Flacon ou élixirs absents sur ${pct(1 - r)} des combats.`,
        tip: 'Avant chaque boss : un flacon, ou au moins un élixir adapté à ton rôle. Les élixirs durent 1 h, les relancer à la pause.'
      }
    }
  },
  {
    id: 'consumables-food',
    apply: (s) => {
      const r = s.consumables.food
      if (r == null || r > 0.75) return null
      return {
        impact: cap(10 + 25 * (1 - r)),
        message: `Pas de buff de nourriture sur ${pct(1 - r)} des combats.`,
        tip: 'Manger avant le pull : Bien nourri dure 15 min, le relancer après les longues séries de trash.'
      }
    }
  },
  {
    id: 'consumables-weapon',
    apply: (s) => {
      const r = s.consumables.weapon
      if (r == null || r > 0.7) return null
      return {
        impact: cap(10 + 25 * (1 - r)),
        message: `Arme sans huile, pierre ou poison sur ${pct(1 - r)} des combats.`,
        tip: 'Huile de sorcier ou de mana pour les lanceurs de sorts, pierre à aiguiser pour le corps à corps, poisons pour les voleurs. Elles durent 30 min.'
      }
    }
  },
  {
    id: 'consumables-potions',
    apply: (s, w) => {
      const r = s.consumables.potionOnLongKills
      if (r == null || s.consumables.longKills < 2 || w.role === 'Tank' || r >= 0.5) return null
      const caster = w.role === 'Healer' || ['MAGE', 'WARLOCK', 'PRIEST'].includes(w.className ?? '')
      return {
        impact: cap(12 + 25 * (1 - r)),
        message: `Aucune potion utilisée sur ${pct(1 - r)} des kills de plus de 90 s.`,
        tip: caster
          ? 'Potion de mana dès 2 500 mana manquants, puis rune démoniaque à la recharge suivante : deux utilisations par long combat.'
          : 'Potion de rage puissante ou de soins au premier creux, pierre de soins si la vie passe sous 30 %.'
      }
    }
  },
  {
    id: 'activity',
    apply: (s, w) => {
      if (s.avgActive == null || w.role === 'Healer' || s.avgActive >= 85) return null
      return {
        impact: cap((85 - s.avgActive) * 1.5, 50),
        message: `Temps d'activité moyen à ${Math.round(s.avgActive)} %, objectif 85 % et plus.`,
        tip: `Toujours avoir un sort ou une attaque en cours, utiliser les instantanés pendant les déplacements. ${CLASS_TIPS[w.className ?? ''] ?? ''}`.trim()
      }
    }
  },
  {
    id: 'cooldowns',
    apply: (s) => {
      const worst = s.cooldowns.filter(c => c.possible >= 2 && c.usage < 0.7).sort((a, b) => a.usage - b.usage)[0]
      if (!worst) return null
      return {
        impact: cap((1 - worst.usage) * 40, 40),
        message: `${worst.label} utilisé ${worst.casts} fois sur ${worst.possible} possibles.`,
        tip: `Lancer ${worst.label} dès le pull puis à chaque recharge, sauf si le raid lead demande de le garder pour une phase précise.`
      }
    }
  },
  {
    id: 'deaths-repeated',
    apply: (s) => {
      const top = s.deathsByAbility[0]
      if (!top || top.count < 2) return null
      // « Melee » chez WCL : les coups blancs du boss ou des adds, pas une mecanique a part
      if (top.ability === 'Melee') {
        return {
          impact: cap(20 + 10 * top.count, 50),
          message: `Mort ${top.count} fois sous les coups au corps à corps.`,
          tip: 'Hors tank, rester hors de portée du boss et des adds ; en tank, garder un défensif pour les pics et prévenir les soigneurs.'
        }
      }
      return {
        impact: cap(20 + 10 * top.count, 50),
        message: `Mort ${top.count} fois sur ${top.ability}.`,
        tip: `Revoir la mécanique ${top.ability} (placement, timing, défensif) avec le raid lead : c'est la même erreur qui revient.`
      }
    }
  },
  {
    id: 'deaths-early',
    apply: (s) => {
      if (!s.earlyDeaths) return null
      return {
        impact: cap(25 + 15 * s.earlyDeaths, 55),
        message: `${s.earlyDeaths} mort(s) avant la moitié du combat.`,
        tip: 'Une mort tôt coûte tout le reste du combat : jouer prudemment au pull, potion ou pierre de soins sous 30 % de vie.'
      }
    }
  },
  {
    id: 'deaths',
    apply: (s) => {
      if (!s.fights || s.earlyDeaths || (s.deathsByAbility[0]?.count ?? 0) >= 2) return null
      const r = s.deaths / s.fights
      if (r < 0.2) return null
      return {
        impact: cap(15 + 50 * r, 45),
        message: `${s.deaths} mort(s) sur ${s.fights} combats.`,
        tip: 'Garder un œil sur sa vie en fin de combat et utiliser les défensifs de la classe avant de tomber.'
      }
    }
  },
  {
    id: 'avoidable',
    apply: (s) => {
      if (!s.avoidable || s.avoidable.ratio < 1.5) return null
      return {
        impact: cap(10 + (s.avoidable.ratio - 1) * 15, 45),
        message: `Dégâts évitables ${s.avoidable.ratio.toFixed(1).replace('.', ',')} fois au-dessus de la médiane du raid${s.avoidable.topAbility ? `, surtout ${s.avoidable.topAbility}` : ''}.`,
        tip: 'Se déplacer dès l\'annonce de la mécanique : ces dégâts coûtent de la mana aux soigneurs et des morts au raid.'
      }
    }
  },
  {
    id: 'overheal',
    apply: (s, w) => {
      if (w.role !== 'Healer' || s.overheal == null || s.overheal <= 35) return null
      return {
        impact: cap((s.overheal - 35) * 1.3, 40),
        message: `Overheal moyen de ${Math.round(s.overheal)} %.`,
        tip: 'Annuler l\'incantation si la cible est déjà pleine, baisser le rang du sort sur les petits dégâts, se répartir les cibles avec les autres soigneurs.'
      }
    }
  },
  {
    id: 'parse-vs-class',
    apply: (s, w, ctx) => {
      if (s.avgParse == null) return null
      const ref = ctx.medianParseByClass[w.className ?? ''] ?? ctx.medianParse
      const gap = ref - s.avgParse
      if (gap < 12) return null
      const who = CLASS_PLURAL[w.className ?? ''] ? `les ${CLASS_PLURAL[w.className!]}` : 'la guilde'
      return {
        impact: cap(gap * 0.7, 40),
        message: `Parse moyen ${Math.round(s.avgParse)} contre ${Math.round(ref)} pour ${who} de la guilde.`,
        tip: `Comparer son log avec le meilleur de sa classe sur le même boss (onglet Casts sur Warcraft Logs). ${CLASS_TIPS[w.className ?? ''] ?? ''}`.trim()
      }
    }
  }
]

const severityOf = (impact: number): Severity => impact >= 40 ? 'critical' : impact >= 20 ? 'warning' : 'info'

/** Medianes de parse de la guilde, globales et par classe, sur un ensemble de fenetres */
export function buildContext(windows: PlayerWindow[]): AdviceContext {
  const byClass: Record<string, number[]> = {}
  const all: number[] = []
  for (const w of windows) {
    const p = summarize(w).avgParse
    if (p == null) continue
    all.push(p)
    if (w.className) (byClass[w.className] ??= []).push(p)
  }
  return {
    medianParse: all.length ? median(all) : 50,
    // Il faut au moins 2 joueurs de la classe pour que la comparaison ait un sens
    medianParseByClass: Object.fromEntries(Object.entries(byClass).filter(([, v]) => v.length >= 2).map(([k, v]) => [k, median(v)]))
  }
}

/** Tous les conseils d'un joueur, du plus impactant au moins impactant */
export function adviseWindow(w: PlayerWindow, ctx: AdviceContext): Advice[] {
  const s = summarize(w)
  const out: Advice[] = []
  for (const rule of RULES) {
    const r = rule.apply(s, w, ctx)
    if (r && r.impact > 0) out.push({ characterName: w.characterName, rule: rule.id, severity: severityOf(r.impact), ...r })
  }
  return out.sort((a, b) => b.impact - a.impact)
}

/** Les n conseils les plus utiles pour un joueur */
export function topAdvice(w: PlayerWindow, ctx: AdviceContext, n = 3): Advice[] {
  return adviseWindow(w, ctx).slice(0, n)
}

/** Conseils de tout un rapport, une fenetre par joueur */
export function generateAdvice(windows: PlayerWindow[]): Advice[] {
  const ctx = buildContext(windows)
  return windows.flatMap(w => adviseWindow(w, ctx))
}

/** Regroupe des lignes de performance (une par joueur et par combat) en une fenetre par joueur */
export function windowsFrom(perfs: Array<{ characterName: string, className?: string | null, specName?: string | null, role?: string | null, deaths?: number | null, details?: PerfDetails | null } & Omit<FightPerf, 'deaths' | 'details'>>): PlayerWindow[] {
  const by: Record<string, PlayerWindow> = {}
  for (const p of perfs) {
    const w = (by[p.characterName] ??= { characterName: p.characterName, className: p.className, specName: p.specName, role: p.role, fights: [] })
    w.fights.push({ encounterName: p.encounterName, parsePercent: p.parsePercent, activePercent: p.activePercent, deaths: p.deaths ?? 0, details: p.details ?? {} })
  }
  return Object.values(by)
}
