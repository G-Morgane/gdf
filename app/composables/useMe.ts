/** Utilisateur courant : session Discord, ou utilisateur fictif officier quand AUTH_DISABLED=true. */
export function useMe() {
  const { public: { authDisabled } } = useRuntimeConfig()
  const { loggedIn, user, clear } = useUserSession()
  const me = computed<{ id: string, username: string, avatar: string | null, isOfficer: boolean } | null>(() => {
    if (authDisabled) return { id: 'dev', username: 'Dev (sans auth)', avatar: null, isOfficer: true }
    return (user.value as any) ?? null
  })
  return { me, loggedIn: computed(() => authDisabled || loggedIn.value), clear, authDisabled }
}
