import { asc, eq } from 'drizzle-orm'
import { summarize, windowsFrom } from '../utils/advice'
import { hasElixirCoverage } from '../utils/consumables'

/** Boss geants pour le titre de Tueur de geant */
const GIANTS = ['Ragnaros', 'Golemagg', 'Garr', 'Sulfuron', 'Gruul', 'Magtheridon', 'Patchwerk', 'Maexxna']
/** Boss consideres comme des dragons pour le titre de Pourfendeur de dragons */
const DRAGONS = ['Onyxia', 'Nefarian', 'Vaelastrasz', 'Chromaggus', 'Flamegor', 'Ebonroc', 'Firemaw', 'Razorgore', 'Ysondre', 'Lethon', 'Emeriss', 'Taerar']

interface Trophy {
  id: string
  title: string
  /** Titre affiche avant le nom (Grand Champion Belz) ou apres (Belz l'Immortel) */
  placement: 'prefix' | 'suffix'
  description: string
  icon: string
  /** gold : titre d'honneur, funny : titre pour rire */
  kind: 'gold' | 'funny'
  winner: { name: string, className: string | null } | null
  value: string
}

/** Salle des trophees : dix titres calcules sur toutes les performances loggees de la saison. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const db = useDb()
  const rows = await db.select({ p: schema.playerPerformances, startAt: schema.logReports.startAt })
    .from(schema.playerPerformances).innerJoin(schema.logReports, eq(schema.logReports.code, schema.playerPerformances.reportCode))
    .where(isCountedReport())
    .orderBy(asc(schema.logReports.startAt))
  const perfs = rows.map(r => r.p)
  if (!perfs.length) return { trophies: [] as Trophy[], reports: 0 }

  const reportCodes = [...new Set(perfs.map(p => p.reportCode))]
  const players = windowsFrom(perfs).map(w => ({ w, s: summarize(w), reports: new Set(perfs.filter(p => p.characterName === w.characterName).map(p => p.reportCode)).size }))
  const pct = (v: number) => `${Math.round(v * 100)} %`

  /** Gagnant selon un score (le plus haut gagne), en ignorant les joueurs sans score */
  function best<T extends { w: { characterName: string, className?: string | null } }>(list: T[], score: (x: T) => number | null, value: (x: T, v: number) => string) {
    let top: { x: T, v: number } | null = null
    for (const x of list) {
      const v = score(x)
      if (v == null || Number.isNaN(v)) continue
      if (!top || v > top.v) top = { x, v }
    }
    return top ? { winner: { name: top.x.w.characterName, className: top.x.w.className ?? null }, value: value(top.x, top.v) } : { winner: null, value: '' }
  }

  // Assez de combats pour que le titre ait du sens
  const regulars = players.filter(x => x.s.fights >= 5)
  const dps = regulars.filter(x => x.w.role !== 'Healer' && x.w.role !== 'Tank')
  const healers = regulars.filter(x => x.w.role === 'Healer')
  const tanks = regulars.filter(x => x.w.role === 'Tank')

  const bestParseOn = (name: string, bosses: string[]) => {
    const l = perfs.filter(p => p.characterName === name && bosses.includes(p.encounterName ?? '') && p.parsePercent != null)
    return l.length ? Math.max(...l.map(p => p.parsePercent!)) : null
  }
  // Progression : parse moyen du dernier raid moins celui du premier raid du joueur
  const progress = (name: string) => {
    const mine = perfs.filter(p => p.characterName === name && p.parsePercent != null)
    const codes = reportCodes.filter(c => mine.some(p => p.reportCode === c))
    if (codes.length < 2) return null
    const avgOf = (code: string) => { const l = mine.filter(p => p.reportCode === code); return l.reduce((t, p) => t + p.parsePercent!, 0) / l.length }
    return avgOf(codes.at(-1)!) - avgOf(codes[0]!)
  }
  const cooldownUsage = (x: typeof players[number]) => {
    const cds = x.s.cooldowns.filter(c => c.possible > 0)
    return cds.length ? cds.reduce((t, c) => t + c.casts, 0) / cds.reduce((t, c) => t + c.possible, 0) : null
  }
  const consumableScore = (x: typeof players[number]) => {
    const withCons = x.w.fights.filter(f => f.details.consumables)
    if (withCons.length < 5) return null
    return withCons.reduce((t, f) => {
      const c = f.details.consumables!
      return t + (hasElixirCoverage(c) ? 1 : 0) + (c.food ? 1 : 0) + (c.weapon ? 1 : 0) + Math.min(1, c.potions + c.protection)
    }, 0) / (withCons.length * 4)
  }

  const trophies: Trophy[] = [
    {
      id: 'strongest', title: 'Grand Champion', placement: 'prefix', kind: 'gold', icon: 'i-game-icons-muscle-up',
      description: 'Meilleur parse moyen en DPS sur la saison.',
      ...best(dps, x => x.s.avgParse, (_, v) => `parse ${Math.round(v)}`)
    },
    {
      id: 'healer', title: 'Héraut de la Lumière', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-holy-symbol',
      description: 'Meilleur parse moyen chez les soigneurs.',
      ...best(healers, x => x.s.avgParse, (_, v) => `parse ${Math.round(v)}`)
    },
    {
      id: 'tank', title: 'le Rempart', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-checked-shield',
      description: 'Le tank qui meurt le moins, départagé au parse.',
      ...best(tanks, x => -x.s.deaths / x.s.fights + (x.s.avgParse ?? 0) / 10000, x => `${x.s.deaths} mort(s) en ${x.s.fights} combats`)
    },
    {
      id: 'giantslayer', title: 'Tueur de Géant', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-giant',
      description: 'Meilleur parse sur un colosse (Ragnaros, Golemagg, Garr et compagnie).',
      ...best(players, x => bestParseOn(x.w.characterName, GIANTS), (_, v) => `parse ${Math.round(v)}`)
    },
    {
      id: 'dragonslayer', title: 'Pourfendeur de Dragons', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-dragon-head',
      description: 'Meilleur parse sur un dragon (Onyxia, Nefarian et compagnie).',
      ...best(players, x => bestParseOn(x.w.characterName, DRAGONS), (_, v) => `parse ${Math.round(v)}`)
    },
    {
      id: 'assiduous', title: 'l\'Infatigable', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-sands-of-time',
      description: 'Présent au plus grand nombre de raids et de combats.',
      ...best(players, x => x.reports * 1000 + x.s.fights, x => `${x.reports}/${reportCodes.length} raids, ${x.s.fights} combats`)
    },
    {
      id: 'immortal', title: 'l\'Immortel', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-angel-wings',
      description: 'Le plus de combats enchaînés sans jamais mourir.',
      ...best(regulars.filter(x => x.s.deaths === 0), x => x.s.fights, x => `${x.s.fights} combats, 0 mort`)
    },
    {
      id: 'gourmet', title: 'Grand Alchimiste', placement: 'prefix', kind: 'gold', icon: 'i-game-icons-cauldron',
      description: 'Flacon, nourriture, huile et potion : le plus discipliné sur les consommables.',
      ...best(players, consumableScore, (_, v) => `${pct(v)} des consommables`)
    },
    {
      id: 'ascendant', title: 'l\'Ascendant', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-comet-spark',
      description: 'Plus forte progression de parse entre son premier et son dernier raid.',
      ...best(regulars, x => progress(x.w.characterName), (_, v) => `${v >= 0 ? '+' : ''}${Math.round(v)} points`)
    },
    {
      id: 'relentless', title: 'l\'Implacable', placement: 'suffix', kind: 'gold', icon: 'i-game-icons-sword-spin',
      description: 'Meilleur temps d\'activité : il ne s\'arrête jamais de taper.',
      ...best(dps, x => x.s.avgActive, (_, v) => `${Math.round(v)} % d'activité`)
    },
    {
      id: 'floor', title: 'Ami de l\'Esprit Guérisseur', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-ghost',
      description: 'Le plus de morts par combat. L\'Esprit Guérisseur lui garde une place au chaud.',
      ...best(regulars, x => x.s.deaths / x.s.fights, x => `${x.s.deaths} mort(s), surtout ${x.s.deathsByAbility[0]?.ability ?? 'le hasard'}`)
    },
    {
      id: 'lava', title: 'le Danseur de Lave', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-lava',
      description: 'Le plus de dégâts évitables encaissés. Il aime rester dans le feu.',
      ...best(regulars, x => x.s.avoidable?.ratio ?? null, x => `${x.s.avoidable!.ratio.toFixed(1).replace('.', ',')} × la médiane du raid`)
    },
    {
      id: 'early', title: 'Pionnier du Cimetière', placement: 'prefix', kind: 'funny', icon: 'i-game-icons-tombstone',
      description: 'Le plus de morts avant la moitié du combat. Toujours le premier arrivé.',
      ...best(regulars.filter(x => x.s.earlyDeaths > 0), x => x.s.earlyDeaths, x => `${x.s.earlyDeaths} mort(s) avant la mi-combat`)
    },
    {
      id: 'sleepwalker', title: 'le Somnambule', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-sleepy',
      description: 'Le temps d\'activité le plus bas. Il médite entre deux sorts.',
      ...best(dps, x => x.s.avgActive == null ? null : -x.s.avgActive, (_, v) => `${Math.round(-v)} % d'activité`)
    },
    {
      id: 'forgetful', title: 'Gardien des Cooldowns', placement: 'prefix', kind: 'funny', icon: 'i-game-icons-hourglass',
      description: 'Le moins bon usage des gros cooldowns. Il les garde pour une grande occasion.',
      ...best(regulars, x => { const u = cooldownUsage(x); return u == null ? null : -u }, (_, v) => `${pct(-v)} des cooldowns utilisés`)
    },
    {
      id: 'hungry', title: 'le Ventre Creux', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-meat',
      description: 'Le plus souvent sans buff de nourriture au pull.',
      ...best(regulars, x => x.s.consumables.food == null ? null : -x.s.consumables.food, (_, v) => `nourri sur ${pct(-v)} des combats`)
    },
    {
      id: 'sober', title: 'l\'Abstinent', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-potion-ball',
      description: 'Le plus souvent sans flacon ni élixirs. Il joue au naturel.',
      ...best(regulars, x => x.s.consumables.elixirs == null ? null : -x.s.consumables.elixirs, (_, v) => `flacon sur ${pct(-v)} des combats`)
    },
    {
      id: 'blunt', title: 'à la Lame Émoussée', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-shattered-sword',
      description: 'Le plus souvent sans huile, pierre ni poison sur l\'arme.',
      ...best(regulars, x => x.s.consumables.weapon == null ? null : -x.s.consumables.weapon, (_, v) => `arme préparée ${pct(-v)} du temps`)
    },
    {
      id: 'generous', title: 'le Trop Généreux', placement: 'suffix', kind: 'funny', icon: 'i-game-icons-heart-plus',
      description: 'Le plus d\'overheal chez les soigneurs. Les tanks sont pleins, mais au cas où.',
      ...best(healers, x => x.s.overheal, (_, v) => `${Math.round(v)} % d'overheal`)
    },
    {
      id: 'grey', title: 'Collectionneur de Gris', placement: 'prefix', kind: 'funny', icon: 'i-game-icons-stone-pile',
      description: 'Le parse moyen le plus bas. La couleur grise lui va si bien.',
      ...best(regulars, x => x.s.avgParse == null ? null : -x.s.avgParse, (_, v) => `parse ${Math.round(-v)}`)
    }
  ]

  return { trophies, reports: reportCodes.length }
})
