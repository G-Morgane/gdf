import { gte } from 'drizzle-orm'

/**
 * Premier vrai raid logge sur Forever (13 dec. 2026). Tout rapport plus ancien (donnees de demo du seed)
 * est ignore partout : liste des logs, accueil, trophees, fiches, preparation des raids, synchro.
 */
export const LOGS_SINCE = new Date('2026-12-13T00:00:00+01:00')

/** Condition Drizzle sur log_reports : rapport a prendre en compte */
export const isCountedReport = () => gte(schema.logReports.startAt, LOGS_SINCE)
