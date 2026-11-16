import { z } from 'zod'

const Body = z.object({
  name: z.string().trim().min(2),
  className: z.string().nullish(),
  specName: z.string().trim().nullish(),
  isMain: z.boolean().default(true),
  level: z.number().int().min(1).max(60).nullish()
})

/** Ajout manuel d'un joueur (sans passer par l'addon). */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const body = await readValidatedBody(event, Body.parse)
  const db = useDb()
  const existing = await db.query.characters.findFirst({ where: (c, { eq }) => eq(c.name, body.name) })
  if (existing) throw createError({ statusCode: 409, statusMessage: 'Ce personnage existe déjà' })
  const [row] = await db.insert(schema.characters).values({ ...body, level: body.level ?? 60, source: 'manuel' }).returning()
  return row
})
