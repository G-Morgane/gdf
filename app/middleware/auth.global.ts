export default defineNuxtRouteMiddleware((to) => {
  if (useRuntimeConfig().public.authDisabled) return
  const { loggedIn } = useUserSession()
  if (to.path === '/login') return
  if (!loggedIn.value) return navigateTo('/login')
})
