/**
 * Client Warcraft Logs API v2 (GraphQL, client credentials, 3 600 points/heure).
 * Doc : https://www.warcraftlogs.com/api/docs
 * Le site Forever de WCL n'ouvrira qu'avec les premiers raids (9 dec. 2026) :
 * l'URL de base est parametrable pour basculer le moment venu.
 */
const OAUTH_URL = 'https://www.warcraftlogs.com/oauth/token'
// L'API www sert aussi les rapports et classements Forever (zone 3003). forever.warcraftlogs.com/api exige
// d'inscrire la cle aux nouvelles limites de debit (profil WCL) : WCL_API_URL permet d'y basculer
const API_URL = process.env.WCL_API_URL ?? 'https://www.warcraftlogs.com/api/v2/client'

let cachedToken: { value: string, expiresAt: number } | null = null

async function getToken(): Promise<string> {
  const { wcl } = useRuntimeConfig()
  if (!wcl.clientId) throw createError({ statusCode: 500, statusMessage: 'WCL_CLIENT_ID manquant' })
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const res = await $fetch<{ access_token: string, expires_in: number }>(OAUTH_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
    headers: { Authorization: 'Basic ' + Buffer.from(`${wcl.clientId}:${wcl.clientSecret}`).toString('base64') }
  })
  cachedToken = { value: res.access_token, expiresAt: Date.now() + res.expires_in * 1000 }
  return cachedToken.value
}

export async function wclQuery<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const token = await getToken()
  const res = await $fetch<{ data: T, errors?: Array<{ message: string }> }>(API_URL, {
    method: 'POST',
    body: { query, variables },
    headers: { Authorization: `Bearer ${token}` }
  })
  if (res.errors?.length) throw createError({ statusCode: 502, statusMessage: res.errors.map(e => e.message).join('; ') })
  return res.data
}

export const GUILD_REPORTS_QUERY = /* GraphQL */ `
  query GuildReports($guildId: Int, $userId: Int, $limit: Int!) {
    reportData {
      reports(guildID: $guildId, userID: $userId, limit: $limit) {
        data { code title startTime endTime zone { name } }
      }
    }
  }
`

export const REPORT_FIGHTS_QUERY = /* GraphQL */ `
  query ReportFights($code: String!) {
    reportData {
      report(code: $code) {
        code title startTime endTime zone { name }
        fights(killType: Encounters) { id name kill difficulty startTime endTime friendlyPlayers bossPercentage averageItemLevel }
        masterData { actors(type: "Player") { id name type subType } abilities { gameID name } }
      }
    }
  }
`

/**
 * Tout ce qu'il faut pour analyser un combat, en une requete (alias GraphQL) :
 * tables degats/soins/morts, buffs au pull (CombatantInfo), sorts lances filtres
 * sur les potions et cooldowns, degats evitables si le boss en a une liste.
 */
export function fightDetailsQuery(castFilter: string, avoidFilter: string | null) {
  return /* GraphQL */ `
    query FightDetails($code: String!, $fightIds: [Int]!) {
      reportData {
        report(code: $code) {
          damage: table(fightIDs: $fightIds, dataType: DamageDone)
          healing: table(fightIDs: $fightIds, dataType: Healing)
          deaths: table(fightIDs: $fightIds, dataType: Deaths)
          combatants: events(fightIDs: $fightIds, dataType: CombatantInfo, limit: 1000) { data }
          casts: events(fightIDs: $fightIds, dataType: Casts, hostilityType: Friendlies, limit: 10000, filterExpression: ${JSON.stringify(castFilter)}) { data nextPageTimestamp }
          ${avoidFilter ? `avoidable: table(fightIDs: $fightIds, dataType: DamageTaken, filterExpression: ${JSON.stringify(avoidFilter)})` : ''}
        }
      }
    }
  `
}

/** Rankings par joueur pour un combat (parse %, amount). metric = dps | hps */
export const FIGHT_RANKINGS_QUERY = /* GraphQL */ `
  query FightRankings($code: String!, $fightIds: [Int]!, $metric: ReportRankingMetricType!) {
    reportData {
      report(code: $code) {
        rankings(fightIDs: $fightIds, playerMetric: $metric)
      }
    }
  }
`

export const FIGHT_TABLE_QUERY = /* GraphQL */ `
  query FightTable($code: String!, $fightIds: [Int]!, $dataType: TableDataType!) {
    reportData {
      report(code: $code) {
        table(fightIDs: $fightIds, dataType: $dataType)
      }
    }
  }
`
