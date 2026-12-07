/**
 * Taches planifiees sur Vercel. L'offre gratuite n'autorise qu'un passage par jour et par cron : deux crons
 * (matin et soir) font les memes synchros, et le soir du lundi ajoute les listes BiS Wowhead.
 * Vercel appelle ces routes avec « Authorization: Bearer CRON_SECRET ». En local, les scheduledTasks de nuxt.config font ce travail.
 */
const DAILY = ['sync:raidhelper', 'sync:blizzard', 'sync:wcl', 'sync:wowhead-items']
const SCHEDULES: Record<string, () => string[]> = {
  morning: () => DAILY,
  evening: () => new Date().getUTCDay() === 1 ? ['sync:wowhead', ...DAILY] : DAILY
}

export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (!secret || getHeader(event, 'authorization') !== `Bearer ${secret}`) throw createError({ statusCode: 401 })
  const tasks = SCHEDULES[getRouterParam(event, 'schedule') ?? '']?.()
  if (!tasks) throw createError({ statusCode: 404 })
  const results: Record<string, unknown> = {}
  // Une tache en echec (API externe injoignable) n'empeche pas les suivantes
  for (const t of tasks) results[t] = await runTask(t).then(r => r.result, e => `echec : ${e instanceof Error ? e.message : e}`)
  return results
})
