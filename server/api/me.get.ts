export default defineEventHandler(async (event) => {
  if (useRuntimeConfig().authDisabled) return DEV_USER
  const session = await getUserSession(event)
  return session.user ?? null
})
