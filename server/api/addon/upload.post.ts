import { parseSavedVariables, toPayload } from '~~/scripts/lib/savedVariables.mjs'

/**
 * Reception de l'export de l'addon ForeverGuildExport.
 * Sources : l'installeur Windows (exe ou script PowerShell), scripts/addon-sync.ts ou scripts/upload-addon.mjs (jeton),
 * ou un collage dans la page /import (session).
 * Corps : le JSON de l'export, ou le fichier SavedVariables brut (text/plain), lu ici.
 */
export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user && !useRuntimeConfig().authDisabled) requireAddonToken(event)
  const body = await readBody(event)
  if (typeof body === 'string' && /ForeverGuildExportDB\s*=/.test(body)) {
    const db = parseSavedVariables(body)
    if (!db) throw createError({ statusCode: 400, statusMessage: 'Fichier de l\'addon vide' })
    return ingestAddonPayload(toPayload(db))
  }
  return ingestAddonPayload(body)
})
