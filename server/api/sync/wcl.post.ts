/**
 * Declenche manuellement la synchro Warcraft Logs (sinon tache cron toutes les 30 min).
 * Corps optionnel { code } (code ou URL du rapport) : importe ce rapport seul, sans WCL_GUILD_ID.
 */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const body = await readBody<{ code?: string } | null>(event).catch(() => null)
  if (body?.code) {
    const code = body.code.match(/reports\/([A-Za-z0-9]+)/)?.[1] ?? body.code.trim()
    if (!/^[A-Za-z0-9]{16}$/.test(code)) throw createError({ statusCode: 400, statusMessage: 'Code de rapport invalide' })
    return { result: { code, ...(await syncWclReport(code)) } }
  }
  return runTask('sync:wcl')
})
