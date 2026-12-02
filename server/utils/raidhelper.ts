import { z } from 'zod'

/**
 * Client Raid-Helper API v4.
 * Doc : https://raid-helper.dev/documentation/api
 * - GET /api/v4/events/:id           sans auth
 * - GET /api/v4/servers/:id/events   header Authorization: <api key serveur, via /apikey>
 * - GET /api/v4/comps/:id            sans auth, PATCH avec auth
 */
const BASE = 'https://raid-helper.xyz/api/v4'

const unixOrIso = z.union([z.number(), z.string()]).transform((v) => {
  if (typeof v === 'number') return new Date(v * 1000)
  const n = Number(v)
  return Number.isFinite(n) ? new Date(n * 1000) : new Date(v)
})

export const rhSignupSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  userId: z.union([z.string(), z.number()]).transform(String).optional(),
  name: z.string(),
  className: z.string().optional(),
  specName: z.string().optional(),
  status: z.string().optional(),
  position: z.number().optional(),
  entryTime: unixOrIso.optional()
}).passthrough()

export const rhEventSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  title: z.string().default('Sans titre'),
  description: z.string().optional().nullable(),
  startTime: unixOrIso,
  endTime: unixOrIso.optional().nullable(),
  leaderName: z.string().optional().nullable(),
  channelId: z.union([z.string(), z.number()]).transform(String).optional(),
  templateId: z.union([z.string(), z.number()]).transform(String).optional().nullable(),
  signUps: z.array(rhSignupSchema).default([])
}).passthrough()

export type RhEvent = z.infer<typeof rhEventSchema>
export type RhSignup = z.infer<typeof rhSignupSchema>

function headers() {
  const { raidHelper } = useRuntimeConfig()
  if (!raidHelper.apiKey) throw createError({ statusCode: 500, statusMessage: 'RAIDHELPER_API_KEY manquant' })
  return { Authorization: raidHelper.apiKey }
}

/**
 * Liste (donnees generales) des evenements du serveur, a partir de RAIDHELPER_SINCE.
 * Le serveur Discord garde tout son historique (raids d'autres versions du jeu depuis 2019) : sans ce filtre,
 * chaque synchro detaillerait des centaines d'evenements sans rapport avec Forever.
 */
export async function fetchServerEvents(): Promise<Array<{ id: string }>> {
  const { raidHelper } = useRuntimeConfig()
  const res = await $fetch<Record<string, unknown>>(`${BASE}/servers/${raidHelper.serverId}/events`, { headers: headers() })
  const list = (res.postedEvents ?? res.events ?? []) as Array<Record<string, unknown>>
  const since = Date.parse(raidHelper.since)
  return list
    .filter(e => !Number.isFinite(since) || Number(e.startTime) * 1000 >= since)
    .map(e => ({ id: String(e.id) }))
}

/** Detail complet d'un evenement, sign-ups inclus. */
export async function fetchEvent(eventId: string): Promise<RhEvent> {
  const res = await $fetch<unknown>(`${BASE}/events/${eventId}`)
  return rhEventSchema.parse(res)
}

/** Detail d'une comp du comp tool. */
export async function fetchComp(compId: string) {
  return $fetch<Record<string, unknown>>(`${BASE}/comps/${compId}`)
}

/** Classes Raid-Helper (texte) vers classFileName Blizzard. */
export function normalizeClass(name?: string): string | null {
  if (!name) return null
  const key = name.toLowerCase().replace(/[^a-z]/g, '')
  const map: Record<string, string> = {
    warrior: 'WARRIOR', guerrier: 'WARRIOR',
    paladin: 'PALADIN',
    hunter: 'HUNTER', chasseur: 'HUNTER',
    rogue: 'ROGUE', voleur: 'ROGUE',
    priest: 'PRIEST', pretre: 'PRIEST',
    shaman: 'SHAMAN', chaman: 'SHAMAN',
    mage: 'MAGE',
    warlock: 'WARLOCK', demoniste: 'WARLOCK',
    druid: 'DRUID', druide: 'DRUID'
  }
  return map[key] ?? name.toUpperCase()
}

/** Deduit le role depuis la spe (Raid-Helper met souvent le role dans className quand la spe est vide). */
/** Role choisi a l'inscription Raid-Helper (« Tanks », « Healers », « Melee », « Ranged »). */
export function roleFromRaidHelper(roleName?: string | null): string | null {
  const map: Record<string, string> = { tanks: 'Tank', tank: 'Tank', healers: 'Healer', healer: 'Healer', melee: 'Melee', ranged: 'Ranged' }
  return roleName ? map[roleName.toLowerCase()] ?? null : null
}

export function inferRole(className?: string, specName?: string): string {
  const s = `${className ?? ''} ${specName ?? ''}`.toLowerCase()
  if (/tank|protection|guardian|bear/.test(s)) return 'Tank'
  if (/heal|holy|restoration|resto|discipline/.test(s)) return 'Healer'
  if (/arms|fury|combat|assassination|subtlety|feral|enhancement|retribution|melee/.test(s)) return 'Melee'
  if (/mage|warlock|balance|shadow|elemental|hunter|marksman|beast|survival|ranged|frost|fire|arcane|affliction|demonology|destruction/.test(s)) return 'Ranged'
  return 'Ranged'
}
