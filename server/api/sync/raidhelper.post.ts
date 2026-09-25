/** Declenche manuellement la synchro Raid-Helper (sinon tache cron toutes les 15 min). */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  return runTask('sync:raidhelper')
})
