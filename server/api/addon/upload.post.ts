/**
 * Reception de l'export de l'addon ForeverGuildExport.
 * Sources : l'uploader scripts/addon-sync.ts ou scripts/upload-addon.mjs (jeton), ou un collage dans la page /import (session).
 */
export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user && !useRuntimeConfig().authDisabled) requireAddonToken(event)
  return ingestAddonPayload(await readBody(event))
})
