import { z } from 'zod'

/** Officier : choisit le perso d'une inscription Raid-Helper (verrouille, et retenu pour ce compte Discord). */
const bodySchema = z.object({ characterId: z.number().int().nullable() })

export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const { characterId } = bodySchema.parse(await readBody(event))
  return setSignupCharacter(getRouterParam(event, 'id')!, characterId)
})
