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
        const isStatusOnly = ['Absence', 'Bench', 'Late', 'Tentative'].includes(s.className ?? '')
        await db.insert(schema.raidSignups).values({
          id: s.id, eventId: ev.id, discordUserId: s.userId ?? null, name: s.name,
          className: isStatusOnly ? null : s.className ?? null, specName: s.specName ?? null,
          role: isStatusOnly ? null : inferRole(s.className, s.specName),
          status: s.status ?? (isStatusOnly ? s.className!.toLowerCase() : 'primary'),
          position: s.position ?? null, signedAt: s.entryTime ?? null
        }).onConflictDoUpdate({
          target: schema.raidSignups.id,
          set: { name: s.name, className: isStatusOnly ? null : s.className ?? null, specName: s.specName ?? null, role: isStatusOnly ? null : inferRole(s.className, s.specName), status: s.status ?? (isStatusOnly ? s.className!.toLowerCase() : 'primary'), position: s.position ?? null }
        })
      }
      imported++
    }
    return { result: `${imported} evenement(s) importe(s)` }
  }
})
