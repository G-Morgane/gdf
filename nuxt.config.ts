export default defineNuxtConfig({
  compatibilityDate: '2026-09-01',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', 'nuxt-auth-utils', '@vueuse/nuxt'],
  css: ['~/assets/css/main.css', '~/assets/css/spec-sheet.css'],
  // Interface facon jeu : toujours en sombre
  colorMode: { preference: 'dark', fallback: 'dark' },
  runtimeConfig: {
    authDisabled: process.env.AUTH_DISABLED === 'true',
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://guild:guild@localhost:5432/guild',
    discordGuildId: process.env.DISCORD_GUILD_ID ?? '',
    discordOfficerRoleId: process.env.DISCORD_OFFICER_ROLE_ID ?? '',
    raidHelper: {
      apiKey: process.env.RAIDHELPER_API_KEY ?? '',
      serverId: process.env.RAIDHELPER_SERVER_ID ?? '',
      // Evenements importes a partir de cette date (sortie de WoW Forever) ; le serveur Discord a un long historique
      since: process.env.RAIDHELPER_SINCE ?? '2026-11-01'
    },
    blizzard: {
      clientId: process.env.BLIZZARD_CLIENT_ID ?? '',
      clientSecret: process.env.BLIZZARD_CLIENT_SECRET ?? '',
      region: process.env.BLIZZARD_REGION ?? 'eu',
      namespaceProfile: process.env.BLIZZARD_NAMESPACE_PROFILE ?? '',
      namespaceStatic: process.env.BLIZZARD_NAMESPACE_STATIC ?? '',
      realmSlug: process.env.BLIZZARD_REALM_SLUG ?? '',
      guildSlug: process.env.BLIZZARD_GUILD_SLUG ?? ''
    },
    wcl: {
      clientId: process.env.WCL_CLIENT_ID ?? '',
      clientSecret: process.env.WCL_CLIENT_SECRET ?? '',
      guildId: process.env.WCL_GUILD_ID ?? '',
      // Repli sans guilde WCL : rapports de cet uploadeur (id du profil WCL)
      userId: process.env.WCL_USER_ID ?? ''
    },
    addonUploadToken: process.env.ADDON_UPLOAD_TOKEN ?? '',
    // Webhook du salon des commandes d'artisanat (vide : pas d'annonce sur Discord)
    discordCraftWebhookUrl: process.env.DISCORD_CRAFT_WEBHOOK_URL ?? '',
    public: {
      authDisabled: process.env.AUTH_DISABLED === 'true',
      guildName: process.env.GUILD_NAME ?? 'Ma guilde',
      raidSize: Number(process.env.RAID_SIZE ?? 40)
    }
  },
  nitro: {
    experimental: { tasks: true },
    // Synchros periodiques. Sur Vercel elles deviennent des crons, et l'offre gratuite (Hobby) refuse plus d'un
    // passage par jour : on ne les active la-bas qu'avec VERCEL_CRONS=true (offre Pro)
    scheduledTasks: process.env.VERCEL && process.env.VERCEL_CRONS !== 'true' ? {} : {
      '*/15 * * * *': ['sync:raidhelper'],
      '0 */6 * * *': ['sync:blizzard'],
      '*/30 * * * *': ['sync:wcl'],
      '0 5 * * 1': ['sync:wowhead'], // listes BiS : une fois par semaine suffit
      '30 4 * * 1': ['sync:wowhead-talents'], // builds de talents des guides : idem
      '30 4 * * 2': ['sync:wowhead-rotations'], // rotations des guides : idem
      '30 4 * * 3': ['sync:profession-recipes'], // catalogue des recettes de chaque metier : idem
      '20 * * * *': ['sync:wowhead-items'], // fiches d'objets : quelques dizaines par heure, seulement les nouvelles
      '40 * * * *': ['sync:recipe-spells'] // fiches des recettes (noms FR et EN, composants) : seulement les nouvelles
    }
  }
})
