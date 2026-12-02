import { eq, inArray, notInArray, and } from 'drizzle-orm'

export default defineTask({
  meta: { name: 'sync:raidhelper', description: 'Importe les evenements et inscriptions Raid-Helper' },
  async run() {
    const { raidHelper } = useRuntimeConfig()
    if (!raidHelper.apiKey || !raidHelper.serverId) return { result: 'skipped: RAIDHELPER_* manquants' }
    const db = useDb()
    const list = await fetchServerEvents()
    let imported = 0
    for (const { id } of list) {
      const ev = await fetchEvent(id).catch((e) => { console.warn('Raid-Helper event', id, e?.message); return null })
      if (!ev) continue
      await db.insert(schema.raidEvents).values({
        id: ev.id, title: ev.title, description: ev.description ?? null, startAt: ev.startTime, endAt: ev.endTime ?? null,
        leaderName: ev.leaderName ?? null, channelId: ev.channelId ?? null, templateId: ev.templateId ?? null, raw: ev, syncedAt: new Date()
      }).onConflictDoUpdate({
        target: schema.raidEvents.id,
        set: { title: ev.title, description: ev.description ?? null, startAt: ev.startTime, endAt: ev.endTime ?? null, leaderName: ev.leaderName ?? null, raw: ev, syncedAt: new Date() }
      })
      const ids = ev.signUps.map(s => s.id)
      if (ids.length) {
        await db.delete(schema.raidSignups).where(and(eq(schema.raidSignups.eventId, ev.id), notInArray(schema.raidSignups.id, ids)))
      } else {
        await db.delete(schema.raidSignups).where(eq(schema.raidSignups.eventId, ev.id))
      }
      for (const s of ev.signUps) {
        // Raid-Helper met status « primary » pour tout le monde : le vrai statut (absence, reserve, incertain,
        // retard) est dans le champ classe. Le role choisi (roleName) reste renseigne meme en reserve.
        const isStatusOnly = ['Absence', 'Bench', 'Late', 'Tentative'].includes(s.className ?? '')
        const status = isStatusOnly ? s.className!.toLowerCase() : (s.status ?? 'primary')
        const className = isStatusOnly ? null : s.className ?? null
        const role = roleFromRaidHelper(s.roleName as string | undefined) ?? (className ? inferRole(className, s.specName) : null)
        const values = { name: s.name, className, specName: s.specName ?? null, role, status, position: s.position ?? null }
        await db.insert(schema.raidSignups).values({
          id: s.id, eventId: ev.id, discordUserId: s.userId ?? null, ...values, signedAt: s.entryTime ?? null
        }).onConflictDoUpdate({ target: schema.raidSignups.id, set: values })
      }
      imported++
    }
    // Pseudos Discord -> persos du roster (refait a chaque synchro : le roster evolue ; les choix manuels sont gardes)
    const links = await linkSignups(list.map(e => e.id))
    return { result: `${imported} evenement(s) importe(s), ${links.linked} inscrit(s) relie(s) a un perso, ${links.unlinked} sans perso` }
  }
})
