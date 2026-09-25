/**
 * OAuth Discord via nuxt-auth-utils.
 * Variables : NUXT_OAUTH_DISCORD_CLIENT_ID / NUXT_OAUTH_DISCORD_CLIENT_SECRET.
 * Redirect URI a declarer sur Discord : <origin>/auth/discord
 * Acces limite aux membres du serveur DISCORD_GUILD_ID.
 */
export default defineOAuthDiscordEventHandler({
  config: { scope: ['identify', 'guilds', 'guilds.members.read'] },
  async onSuccess(event, { user, tokens }) {
    const { discordGuildId, discordOfficerRoleId } = useRuntimeConfig()
    const auth = { Authorization: `Bearer ${tokens.access_token}` }

    if (discordGuildId) {
      const guilds = await $fetch<Array<{ id: string }>>('https://discord.com/api/users/@me/guilds', { headers: auth })
      if (!guilds.some(g => g.id === discordGuildId)) {
        throw createError({ statusCode: 403, statusMessage: 'Tu n\'es pas membre du Discord de la guilde' })
      }
    }

    let isOfficer = false
    if (discordGuildId && discordOfficerRoleId) {
      const member = await $fetch<{ roles: string[] }>(`https://discord.com/api/users/@me/guilds/${discordGuildId}/member`, { headers: auth }).catch(() => null)
      isOfficer = member?.roles.includes(discordOfficerRoleId) ?? false
    }

    const db = useDb()
    await db.insert(schema.users).values({
      id: user.id, username: user.global_name ?? user.username, avatar: user.avatar, isOfficer
    }).onConflictDoUpdate({
      target: schema.users.id,
      set: { username: user.global_name ?? user.username, avatar: user.avatar, isOfficer, lastLoginAt: new Date() }
    })

    await setUserSession(event, {
      user: { id: user.id, username: user.global_name ?? user.username, avatar: user.avatar, isOfficer }
    })
    return sendRedirect(event, '/')
  },
  onError(event, error) {
    console.error('Discord OAuth error', error)
    return sendRedirect(event, '/login?error=oauth')
  }
})
