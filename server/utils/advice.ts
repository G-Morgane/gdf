/**
 * Moteur de regles : transforme les performances d'un rapport en conseils lisibles.
 * Deterministe et explicable. Un LLM peut venir en surcouche pour rediger, pas pour juger.
 */
export interface PerformanceInput {
  characterName: string
  className?: string | null
  specName?: string | null
  role?: string | null
  metric: string
  parsePercent?: number | null
  deaths: number
  activePercent?: number | null
  details: Record<string, unknown>
}

export interface Advice {
  characterName: string
  severity: 'info' | 'warning' | 'critical'
  rule: string
  message: string
}

export interface Rule {
  id: string
  apply: (p: PerformanceInput, ctx: { medianParse: number }) => Advice | null
}

export const RULES: Rule[] = [
  {
    id: 'deaths',
    apply: (p) => {
      if (p.deaths === 0) return null
      return {
        characterName: p.characterName,
        severity: p.deaths >= 3 ? 'critical' : 'warning',
        rule: 'deaths',
        message: `${p.deaths} mort(s) sur le rapport. Verifier les mecaniques evitables et l'usage des consommables defensifs.`
      }
    }
  },
  {
    id: 'activity',
    apply: (p) => {
      if (p.activePercent == null || p.role === 'Healer') return null
      if (p.activePercent >= 85) return null
      return {
        characterName: p.characterName,
        severity: p.activePercent < 70 ? 'critical' : 'warning',
        rule: 'activity',
        message: `Temps d'activite a ${Math.round(p.activePercent)} %. Objectif 85 % et plus : reduire les temps morts entre les sorts, anticiper les deplacements.`
      }
    }
  },
  {
    id: 'parse-vs-guild',
    apply: (p, ctx) => {
      if (p.parsePercent == null) return null
      if (p.parsePercent >= ctx.medianParse - 15) return null
      return {
        characterName: p.characterName,
        severity: 'info',
        rule: 'parse-vs-guild',
        message: `Parse ${Math.round(p.parsePercent)} % contre une mediane guilde de ${Math.round(ctx.medianParse)} %. Comparer la rotation et le stuff avec les meilleurs de la meme classe.`
      }
    }
  },
  {
    id: 'consumables',
    apply: (p) => {
      const flask = p.details.flask as boolean | undefined
      const food = p.details.food as boolean | undefined
      if (flask === undefined && food === undefined) return null
      const missing = [flask === false ? 'flacon/elixirs' : null, food === false ? 'nourriture' : null].filter(Boolean)
      if (!missing.length) return null
      return {
        characterName: p.characterName,
        severity: 'warning',
        rule: 'consumables',
        message: `Consommables absents : ${missing.join(', ')}.`
      }
    }
  }
]

export function generateAdvice(perfs: PerformanceInput[]): Advice[] {
  const parses = perfs.map(p => p.parsePercent).filter((v): v is number => v != null).sort((a, b) => a - b)
  const medianParse = parses.length ? parses[Math.floor(parses.length / 2)]! : 50
  const out: Advice[] = []
  for (const p of perfs) {
    for (const rule of RULES) {
      const a = rule.apply(p, { medianParse })
      if (a) out.push(a)
    }
  }
  return out
}
