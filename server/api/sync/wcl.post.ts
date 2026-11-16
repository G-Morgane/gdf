/** Declenche manuellement la synchro Warcraft Logs (sinon tache cron toutes les 30 min). */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  return runTask('sync:wcl')
})
