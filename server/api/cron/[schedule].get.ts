/**
 * Taches planifiees sur Vercel (plan gratuit : une execution par jour). Vercel appelle ces routes
 * avec « Authorization: Bearer CRON_SECRET ». En local, les scheduledTasks de nuxt.config font le meme travail.
 */
const SCHEDULES: Record<string, string[]> = {
  daily: ['sync:raidhelper', 'sync:blizzard', 'sync:wcl', 'sync:wowhead-items'],
  weekly: ['sync:wowhead']
}

export default defineEventHandler(async (event) => {
  const secret = process.env.CRON_SECRET
  if (!secret || getHeader(event, 'authorization') !== `Bearer ${secret}`) throw createError({ statusCode: 401 })
  const tasks = SCHEDULES[getRouterParam(event, 'schedule') ?? '']
  if (!tasks) throw createError({ statusCode: 404 })
  const results: Record<string, unknown> = {}
  // Une tache en echec (API externe injoignable) n'empeche pas les suivantes
  for (const t of tasks) results[t] = await runTask(t).then(r => r.result, e => `echec : ${e instanceof Error ? e.message : e}`)
  return results
})
