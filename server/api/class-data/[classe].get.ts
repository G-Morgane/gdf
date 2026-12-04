/** Arbres de talents et techniques d'une classe (/api/class-data/warrior), pour le calculateur et les rotations. */
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const entry = Object.entries(GUIDE_CLASSES).find(([, c]) => c.slug === getRouterParam(event, 'classe'))
  const data = entry && classData(entry[0])
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Classe inconnue' })
  setHeader(event, 'Cache-Control', 'private, max-age=3600')
  return data
})
