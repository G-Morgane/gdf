export default defineTask({
  meta: { name: 'sync:wcl', description: 'Importe les rapports Warcraft Logs de la guilde et calcule les conseils' },
  async run() {
    const { wcl } = useRuntimeConfig()
    if (!wcl.clientId || (!wcl.guildId && !wcl.userId)) return { result: 'skipped: WCL_* manquants' }
    const codes = await syncWcl()
    return { result: `${codes.length} rapport(s) synchronise(s)${codes.length ? ` : ${codes.join(', ')}` : ''}` }
  }
})
