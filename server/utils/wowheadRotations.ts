import type { RotationStep } from '../db/schema'
import { ROTATION_KINDS, type RotationKind } from '../../shared/utils/talents'
import { classData } from './classData'
import rotationNotes from '../data/rotationNotes.json'
import { wowheadTalentPages } from './wowheadTalents'

/**
 * Rotations des guides Wowhead WoW: Forever (pages rotation-cooldowns-pve-dps / -tank / -healer).
 * On garde la suite des sorts de chaque liste (ouverture, mono-cible, zone...) rattaches aux techniques de la classe,
 * avec une courte condition reformulee quand on la reconnait (« dès que disponible », « sous 20 % »...).
 * Les explications restent sur Wowhead : la page de la spe renvoie vers le guide.
 */
export const WOWHEAD_ROTATIONS_AUTHOR = 'wowhead'

export const wowheadRotationPages = () => wowheadTalentPages().map(p => ({ ...p, url: p.url.replace('talent-builds-pve-', 'rotation-cooldowns-pve-') }))

const UA = { 'User-Agent': 'Mozilla/5.0 (guild tool)' }

/**
 * Conditions redigees en francais pour les lignes des guides (server/data/rotationNotes.json), cle = ligne du guide
 * normalisee. Une ligne nouvelle ou modifiee sur Wowhead retombe sur la condition reconnue automatiquement.
 */
const LINE_NOTES = rotationNotes as Record<string, string>
/** Ligne de guide normalisee : balises [spell=...] gardees, mise en forme retiree, minuscules. */
export const lineKey = (raw: string) => raw.replace(/\[(?!spell=)[^\]]*\]/gi, ' ').replace(/\[spell=(\d+)[^\]]*\]/gi, '[spell=$1]').toLowerCase().replace(/\s+/g, ' ').trim()
/** Pour l'outil de redaction : collecte des lignes rencontrees */
export let DUMP: Array<{ page: string, key: string }> | null = null
export const startDump = () => { DUMP = [] }

/** Nom francais d'un sort Wowhead (n'importe quel rang), pour le rattacher aux techniques de la classe. */
const spellNames = new Map<number, string | null>()
async function spellName(id: number) {
  if (!spellNames.has(id)) {
    await new Promise(r => setTimeout(r, 300))
    const t = await $fetch<{ name?: string }>(`https://nether.wowhead.com/forever/fr/tooltip/spell/${id}`, { headers: UA }).catch(() => null)
    spellNames.set(id, t?.name ?? null)
  }
  return spellNames.get(id)!
}

/** Condition d'une ligne du guide, reformulee en francais quand on la reconnait (sinon rien). */
function condition(text: string): string | undefined {
  const t = text.toLowerCase()
  const parts: string[] = []
  if (/\b(maintain|keep up|keep .* up|always maintain)\b/.test(t)) parts.push('à maintenir')
  if (/on cooldown|whenever (it is|it's) (up|available)|every time it'?s? ready/.test(t)) parts.push('dès que disponible')
  const pct = t.match(/below (\d+) ?%/)
  if (pct) parts.push(`cible sous ${pct[1]} %`)
  const res = t.match(/(below|under|above|over|at least) (\d+) (rage|energy|mana|combo points?)/)
  if (res) {
    const what = { rage: 'de rage', energy: "d'énergie", mana: 'de mana', 'combo point': 'points de combo', 'combo points': 'points de combo' }[res[3]!]
    parts.push(`${/below|under/.test(res[1]!) ? 'sous' : 'au-dessus de'} ${res[2]} ${what}`)
  }
  const targets = t.match(/(\d+) or more (targets|enemies|mobs)/)
  if (targets) parts.push(`${targets[1]} cibles ou plus`)
  if (/pre-?pull|before (the )?pull/.test(t)) parts.push('avant le pull')
  return parts.length ? parts.join(', ') : undefined
}

/** Section du guide (onglet ou titre) vers notre categorie. */
function kindOf(context: string, role: string): RotationKind {
  const c = context.toLowerCase()
  if (role === 'healer' && !/damage|dps/.test(c)) return 'soins'
  if (/aoe|multi|group|party|raid-target|cleave/.test(c)) return /cleave|multi/.test(c) && !/aoe/.test(c) ? 'multi' : 'aoe'
  if (role === 'tank') return 'tank'
  return 'mono'
}

export interface WowheadRotation { title: string, kind: RotationKind, opener: RotationStep[], priority: RotationStep[] }

type Page = ReturnType<typeof wowheadRotationPages>[number]

/** Rotations d'une page de guide : la plus longue liste de chaque section, l'ouverture rattachee a la premiere rotation. */
export async function fetchWowheadRotations(page: Page): Promise<WowheadRotation[]> {
  const data = classData(page.className)
  if (!data) return []
  const html = await $fetch<string>(page.url, { headers: UA, responseType: 'text' })
  if (!/WoW: ?Forever|Forever - Wowhead/.test(html.match(/<title>([^<]*)/)?.[1] ?? '')) return []
  const markup = html.replace(/\\\//g, '/').replace(/\\"/g, '"').replace(/\\r\\n|\\n/g, '\n')
  // Le guide commence au premier titre ; les sections « Cooldowns » et suivantes ne sont pas des rotations
  const start = markup.indexOf('[h2')
  const end = markup.search(/\[h2[^\]]*toc="[^"]*(cooldown|consumable|macro|talent|stat)/i)
  const guide = markup.slice(start, end > start ? end : undefined)

  // Sections : onglet, sinon titre h3 ou sous-titre ; chaque liste (ol, ul, frise) est rattachee a la derniere section
  const sections: Array<{ name: string, lists: Array<Array<{ id: number, text: string, key: string }>> }> = []
  const re = /\[tab name="([^"]+)"\]|\[h3[^\]]*\]([\s\S]*?)\[\/h3\]|\[minor-heading[^\]]*\]([\s\S]*?)\[\/minor-heading\]|\[(ol|ul)\]([\s\S]*?)\[\/\4\]|\[rotation-timeline\]([\s\S]*?)\[\/rotation-timeline\]/gi
  let inTab = false
  for (const m of guide.matchAll(re)) {
    const heading = m[1] ?? m[2] ?? m[3]
    if (heading != null) {
      const name = heading.replace(/\[[^\]]*\]/g, '').replace(/ (DPS )?Rotation for .*$| for .* in WoW.*$/i, '').trim()
      if (m[1]) { inTab = true; sections.push({ name, lists: [] }) }
      else if (!inTab || /open|pull/i.test(name)) sections.push({ name, lists: [] })
      continue
    }
    if (!sections.length) sections.push({ name: 'Rotation', lists: [] })
    const steps = m[5] != null
      ? [...m[5].matchAll(/\[li\]([\s\S]*?)\[\/li\]/gi)].map(li => ({ id: Number(li[1]!.match(/\[spell=(\d+)/i)?.[1]), text: li[1]!.replace(/\[[^\]]*\]/g, ' '), key: lineKey(li[1]!) }))
      : [...m[6]!.matchAll(/\[rt-step(?:-group)?=(\d+)([^\]]*)\]/gi)].map(s => ({ id: Number(s[1]), text: s[2]!.includes('prepull') ? 'prepull' : '', key: lineKey(s[0]!) }))
    sections.at(-1)!.lists.push(steps.filter(s => s.id))
  }

  // Sorts du guide (tous rangs) vers les techniques de la classe, par nom francais
  const byName = new Map(data.spells.map(s => [s.name.toLowerCase(), s.id]))
  const known = new Set(data.spells.map(s => s.id))
  async function toSteps(list: Array<{ id: number, text: string, key: string }>): Promise<RotationStep[]> {
    const out: RotationStep[] = []
    for (const s of list) {
      const id = known.has(s.id) ? s.id : byName.get((await spellName(s.id))?.toLowerCase() ?? '')
      if (!id || out.length >= 25) continue
      if (DUMP) DUMP.push({ page: page.url, key: s.key })
      const note = LINE_NOTES[s.key] ?? condition(s.text)
      out.push(note ? { spellId: id, note } : { spellId: id })
    }
    return out
  }

  const rotations: WowheadRotation[] = []
  let opener: RotationStep[] = []
  for (const sec of sections) {
    const longest = sec.lists.sort((a, b) => b.length - a.length)[0]
    if (!longest || longest.length < 2) continue
    const steps = await toSteps(longest)
    if (steps.length < 2) continue
    if (/open|pull/i.test(sec.name)) { if (!opener.length) opener = steps.slice(0, 20); continue }
    const kind = kindOf(sec.name, page.role)
    // Variante : texte entre parentheses du guide, ou cible des soins (une personne, le groupe)
    const variant = sec.name.match(/\(([^)]+)\)/)?.[1]
      ?? (kind === 'soins' ? (/group|aoe|multi|party|raid/i.test(sec.name) ? 'groupe' : /single|tank/i.test(sec.name) ? 'mono-cible' : undefined) : undefined)
    const tank = page.role === 'tank' && page.specSlug === 'feral' && kind !== 'tank' ? ' (tank)' : ''
    rotations.push({ title: `${ROTATION_KINDS[kind]}${tank}${variant ? ` (${variant})` : ''}`, kind, opener: [], priority: steps })
  }
  // Titres en double (meme categorie sans variante) : numerotes
  const count: Record<string, number> = {}
  for (const r of rotations) count[r.title] = (count[r.title] ?? 0) + 1
  const n: Record<string, number> = {}
  for (const r of rotations) if (count[r.title]! > 1) r.title = `${r.title} ${(n[r.title] = (n[r.title] ?? 0) + 1)}`
  if (opener.length && rotations[0]) rotations[0].opener = opener
  return rotations
}
