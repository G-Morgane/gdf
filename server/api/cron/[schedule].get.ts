/**
 * Taches planifiees sur Vercel. L'offre gratuite n'autorise qu'un passage par jour et par cron : deux crons
 * (matin et soir) font les memes synchros. Les imports des guides Wowhead (environ 2 minutes chacun) sont
 * repartis pour rester sous la limite de duree : lundi matin les talents, lundi soir les listes BiS, mardi matin les rotations, mercredi matin le catalogue des recettes.
 * Vercel appelle ces routes avec « Authorization: Bearer CRON_SECRET ». En local, les scheduledTasks de nuxt.config font ce travail.
 */
const DAILY = ['sync:raidhelper', 'sync:blizzard', 'sync:wcl', 'sync:wowhead-items', 'sync:recipe-spells']
const SCHEDULES: Record<string, () => string[]> = {
  morning: () => ({ 1: ['sync:wowhead-talents'], 2: ['sync:wowhead-rotations'], 3: ['sync:profession-recipes'] } as Record<number, string[]>)[new Date().getUTCDay()]?.concat(DAILY) ?? DAILY,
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
