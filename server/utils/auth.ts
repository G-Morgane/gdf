import type { H3Event } from 'h3'

export interface SessionUser {
  id: string
  username: string
  avatar: string | null
  isOfficer: boolean
}

/** Utilisateur fictif quand AUTH_DISABLED=true (dev sans Discord). */
export const DEV_USER: SessionUser = { id: 'dev', username: 'Dev', avatar: null, isOfficer: true }

/** Renvoie l'utilisateur connecte ou 401. */
export async function requireUser(event: H3Event): Promise<SessionUser> {
  if (useRuntimeConfig().authDisabled) return DEV_USER
  const session = await requireUserSession(event)
  return session.user as SessionUser
}

/** Renvoie l'utilisateur connecte s'il est officier, sinon 403. */
export async function requireOfficer(event: H3Event): Promise<SessionUser> {
  const user = await requireUser(event)
  if (!user.isOfficer) throw createError({ statusCode: 403, statusMessage: 'Reserve aux officiers' })
  return user
}

/** Jeton partage pour le script d'upload de l'addon (pas de session navigateur). */
export function requireAddonToken(event: H3Event) {
  // Espaces ou retour a la ligne colles avec la valeur (variables Vercel) : sans importance
  const expected = String(useRuntimeConfig().addonUploadToken ?? '').trim()
  const header = getHeader(event, 'authorization') ?? ''
  const token = header.replace(/^Bearer\s+/i, '').trim()
  if (!expected) throw createError({ statusCode: 401, statusMessage: 'Jeton addon non configure sur le serveur (ADDON_UPLOAD_TOKEN)' })
  if (token !== expected) throw createError({ statusCode: 401, statusMessage: 'Jeton addon invalide' })
}
