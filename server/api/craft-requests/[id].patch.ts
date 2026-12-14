import { eq } from 'drizzle-orm'
import { z } from 'zod'

const Body = z.object({ action: z.enum(['accept', 'release', 'done', 'cancel', 'reopen']) })

/**
 * Suivi d'une commande :
 * - accept : un membre s'en charge (commande en attente) ;
 * - release : l'artisan la rend (elle repasse en attente) ;
 * - done : l'artisan ou le demandeur la marque livree ;
 * - cancel / reopen : le demandeur l'annule ou la relance.
 * Un officier peut tout faire.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const parsed = Body.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Action inconnue' })
  const { action } = parsed.data
  const db = useDb()
  const [row] = await db.select().from(schema.craftRequests).where(eq(schema.craftRequests.id, id)).limit(1)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Commande introuvable' })

  const isRequester = row.requesterId === user.id
  const isCrafter = row.crafterId === user.id
  const deny = () => { throw createError({ statusCode: 403, statusMessage: 'Cette commande n\'est pas la tienne' }) }
  const wrong = () => { throw createError({ statusCode: 409, statusMessage: 'La commande a changé entre-temps, recharge la page' }) }

  let set: Partial<typeof schema.craftRequests.$inferInsert>
  switch (action) {
    case 'accept':
      if (row.status !== 'open') wrong()
      set = { status: 'accepted', crafterId: user.id, crafterName: user.username }
      break
    case 'release':
      if (row.status !== 'accepted') wrong()
      if (!isCrafter && !user.isOfficer) deny()
      set = { status: 'open', crafterId: null, crafterName: null }
      break
    case 'done':
      if (row.status !== 'open' && row.status !== 'accepted') wrong()
      if (!isCrafter && !isRequester && !user.isOfficer) deny()
      // Livree sans que personne ne l'ait prise : celui qui la marque est l'artisan (sauf le demandeur lui-meme)
      set = { status: 'done', ...(!row.crafterId && !isRequester ? { crafterId: user.id, crafterName: user.username } : {}) }
      break
    case 'cancel':
      if (row.status !== 'open' && row.status !== 'accepted') wrong()
      if (!isRequester && !user.isOfficer) deny()
      set = { status: 'cancelled' }
      break
    case 'reopen':
      if (row.status !== 'cancelled' && row.status !== 'done') wrong()
      if (!isRequester && !user.isOfficer) deny()
      set = { status: 'open', crafterId: null, crafterName: null }
      break
  }
  const [updated] = await db.update(schema.craftRequests).set({ ...set!, updatedAt: new Date() }).where(eq(schema.craftRequests.id, id)).returning()
  // Message du salon mis a jour ; le demandeur est prevenu quand on la prend ou la livre (sauf s'il le fait lui-meme),
  // les artisans quand elle se libere
  const ping = (action === 'accept' || action === 'done') && !isRequester ? 'requester' : action === 'release' || action === 'reopen' ? 'crafters' : undefined
  event.waitUntil(syncCraftMessage(updated!, getRequestURL(event).origin, ping))
  return updated
})
