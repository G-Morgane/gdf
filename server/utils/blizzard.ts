/**
 * Client Battle.net. Le namespace Forever n'existe pas encore (sept. 2026) :
 * renseigner BLIZZARD_NAMESPACE_PROFILE des que Blizzard le publie
 * (attendu sous une forme type profile-forever-eu, a verifier).
 * Doc : https://community.developer.battle.net/documentation/world-of-warcraft/profile-apis
 */
let cachedToken: { value: string, expiresAt: number } | null = null

async function getToken(): Promise<string> {
  const { blizzard } = useRuntimeConfig()
  if (!blizzard.clientId) throw createError({ statusCode: 500, statusMessage: 'BLIZZARD_CLIENT_ID manquant' })
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const body = new URLSearchParams({ grant_type: 'client_credentials' })
  const res = await $fetch<{ access_token: string, expires_in: number }>('https://oauth.battle.net/token', {
    method: 'POST',
    body,
    headers: { Authorization: 'Basic ' + Buffer.from(`${blizzard.clientId}:${blizzard.clientSecret}`).toString('base64') }
  })
  cachedToken = { value: res.access_token, expiresAt: Date.now() + res.expires_in * 1000 }
  return cachedToken.value
}

export function blizzardReady(): boolean {
  const { blizzard } = useRuntimeConfig()
  return Boolean(blizzard.clientId && blizzard.namespaceProfile && blizzard.realmSlug && blizzard.guildSlug)
}

async function get<T>(path: string): Promise<T> {
  const { blizzard } = useRuntimeConfig()
  const token = await getToken()
  return $fetch<T>(`https://${blizzard.region}.api.blizzard.com${path}`, {
    query: { namespace: blizzard.namespaceProfile, locale: 'fr_FR' },
    headers: { Authorization: `Bearer ${token}` }
  })
}

export interface BlizzardRosterMember {
  character: { name: string, level: number, playable_class: { id: number }, playable_race: { id: number }, realm: { slug: string } }
  rank: number
}

export async function fetchGuildRoster() {
  const { blizzard } = useRuntimeConfig()
  return get<{ members: BlizzardRosterMember[] }>(`/data/wow/guild/${blizzard.realmSlug}/${blizzard.guildSlug}/roster`)
}

export async function fetchCharacterProfile(name: string) {
  const { blizzard } = useRuntimeConfig()
  return get<Record<string, any>>(`/profile/wow/character/${blizzard.realmSlug}/${name.toLowerCase()}`)
}

export async function fetchCharacterEquipment(name: string) {
  const { blizzard } = useRuntimeConfig()
  return get<{ equipped_items: Array<Record<string, any>> }>(`/profile/wow/character/${blizzard.realmSlug}/${name.toLowerCase()}/equipment`)
}

/** Existe en Retail, incertain en Forever. Renvoie null si 404. */
export async function fetchCharacterProfessions(name: string) {
  const { blizzard } = useRuntimeConfig()
  try {
    return await get<{ primaries?: Array<Record<string, any>>, secondaries?: Array<Record<string, any>> }>(`/profile/wow/character/${blizzard.realmSlug}/${name.toLowerCase()}/professions`)
  } catch (e: any) {
    if (e?.statusCode === 404) return null
    throw e
  }
}

/** playable_class id vers classFileName. */
export const CLASS_BY_ID: Record<number, string> = {
  1: 'WARRIOR', 2: 'PALADIN', 3: 'HUNTER', 4: 'ROGUE', 5: 'PRIEST', 7: 'SHAMAN', 8: 'MAGE', 9: 'WARLOCK', 11: 'DRUID'
}
