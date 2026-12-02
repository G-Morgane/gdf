import { and, eq, inArray } from 'drizzle-orm'
import { normalizeClass } from './raidhelper'

/**
 * Rapprochement inscription Raid-Helper -> perso du roster.
 * Les inscriptions portent le pseudo Discord (« Bourla », « 🌯Elvidora🌯 », « David/Ylva ») alors que le roster
 * connait les persos sous leur nom complet Forever (« Bourla Nhuss »).
 */
export interface RosterChar { id: number, name: string, className: string | null, level: number | null, isMain: boolean }
export interface SignupToLink { name: string, className: string | null, discordUserId: string | null }

/** Minuscules, sans accents ni emojis ni ponctuation. */
export const normalizeName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim()

const MIN_PREFIX = 4
const MIN_COMMON = 5 // debut commun pour les pseudos voisins (« Skillzin » / « Skillzia »)
const CLASSES = new Set(['WARRIOR', 'PALADIN', 'HUNTER', 'ROGUE', 'PRIEST', 'SHAMAN', 'MAGE', 'WARLOCK', 'DRUID'])

const commonPrefix = (a: string, b: string) => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** Mots du pseudo : « Faràh / Tankînette » -> ['farah', 'tankinette'], « Sha 🦄 » -> ['sha']. */
function tokens(name: string) {
  return normalizeName(name.replace(/[/|&+,]/g, ' ')).split(/\s+/).filter(t => t.length >= 3)
}

/** Le plus haut niveau, puis le main : un raid se joue au niveau maximum. */
const best = (list: RosterChar[]) => [...list].sort((a, b) => (b.level ?? 0) - (a.level ?? 0) || Number(b.isMain) - Number(a.isMain))[0]

/**
 * Perso le plus probable, ou null si rien de sur.
 * 1. Persos deja relies a ce compte Discord (choix manuels precedents), departages par la classe.
 * 2. Un mot du nom exact (prenom ou nom), puis prefixe d'au moins 4 lettres dans un sens ou l'autre
 *    (« Skenza » -> « Skenz », « Belzedar » -> « Belze »), puis debut commun d'au moins 5 lettres,
 *    en filtrant par classe si l'inscription la donne.
 *    Plusieurs mots (« David/Ylva ») : chacun est essaye, le plus haut niveau l'emporte.
 */
export function matchSignup(signup: SignupToLink, roster: RosterChar[], linkedIds: number[] = []): RosterChar | null {
  // Raid-Helper met parfois un role (« Tank ») a la place de la classe : on ne garde qu'une vraie classe
  const raw = signup.className ? normalizeClass(signup.className) : null
  const cls = raw && CLASSES.has(raw) ? raw : null
  const sameClass = (c: RosterChar) => !cls || !c.className || c.className === cls

  const linked = roster.filter(c => linkedIds.includes(c.id))
  if (linked.length) {
    const fit = linked.filter(sameClass)
    return best(fit.length ? fit : linked)!
  }

  const words = tokens(signup.name)
  if (!words.length) return null
  const names = roster.map(c => {
    const parts = normalizeName(c.name).split(' ')
    return { c, first: parts[0] ?? '', parts, full: parts.join('') }
  })
  const isPrefix = (w: string, n: string) => (w.length >= MIN_PREFIX || n.length >= MIN_PREFIX) && Math.min(w.length, n.length) >= 3 && (n.startsWith(w) || w.startsWith(n))
  const rules = {
    // prenom ou nom complet colle, avant le nom de famille (partage par une famille de persos : « Raillardo »)
    first: (w: string, n: typeof names[number]) => w === n.first || w === n.full,
    // nom de famille seul (« Portish » -> « Palheal Portish »)
    other: (w: string, n: typeof names[number]) => n.parts.includes(w),
    prefix: (w: string, n: typeof names[number]) => isPrefix(w, n.first),
    common: (w: string, n: typeof names[number]) => commonPrefix(w, n.first) >= MIN_COMMON
  }

  for (const tier of ['first', 'other', 'prefix', 'common'] as const) {
    const hits = names.filter(n => sameClass(n.c) && words.some(w => rules[tier](w, n)))
    if (!hits.length) continue
    // Un seul mot du pseudo : il faut un candidat unique (sinon ambigu) ; plusieurs mots : le plus haut niveau
    if (words.length === 1 && new Set(hits.map(h => h.c.id)).size > 1) {
      const top = best(hits.map(h => h.c))!
      const sameLevel = hits.filter(h => (h.c.level ?? 0) === (top.level ?? 0))
      return sameLevel.length === 1 ? top : null
    }
    return best(hits.map(h => h.c))!
  }
  return null
}

/** Relie les inscriptions (non verrouillees) d'evenements a leur perso. Renvoie le nombre de liens poses. */
export async function linkSignups(eventIds: string[]) {
  if (!eventIds.length) return { linked: 0, unlinked: 0 }
  const db = useDb()
  const [roster, signups, known] = await Promise.all([
    db.select({ id: schema.characters.id, name: schema.characters.name, className: schema.characters.className, level: schema.characters.level, isMain: schema.characters.isMain }).from(schema.characters),
    db.select().from(schema.raidSignups).where(and(inArray(schema.raidSignups.eventId, eventIds), eq(schema.raidSignups.linkLocked, false))),
    db.select().from(schema.discordCharacters)
  ])
  const byDiscord = new Map<string, number[]>()
  for (const k of known) byDiscord.set(k.discordUserId, [...(byDiscord.get(k.discordUserId) ?? []), k.characterId])

  let linked = 0
  for (const s of signups) {
    const match = matchSignup(s, roster, s.discordUserId ? byDiscord.get(s.discordUserId) : [])
    if (match) linked++
    if ((match?.id ?? null) !== s.characterId) {
      await db.update(schema.raidSignups).set({ characterId: match?.id ?? null }).where(eq(schema.raidSignups.id, s.id))
    }
  }
  return { linked, unlinked: signups.length - linked }
}

/** Liaison manuelle (officier) : verrouillee, et retenue pour ce compte Discord. */
export async function setSignupCharacter(signupId: string, characterId: number | null) {
  const db = useDb()
  const [s] = await db.update(schema.raidSignups).set({ characterId, linkLocked: characterId != null })
    .where(eq(schema.raidSignups.id, signupId)).returning()
  if (!s) throw createError({ statusCode: 404, statusMessage: 'Inscription inconnue' })
  if (characterId != null && s.discordUserId) {
    await db.insert(schema.discordCharacters).values({ discordUserId: s.discordUserId, characterId })
      .onConflictDoUpdate({ target: [schema.discordCharacters.discordUserId, schema.discordCharacters.characterId], set: { updatedAt: new Date() } })
  }
  return s
}
