import { z } from 'zod'
import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { RESOURCE_CATEGORIES, RESOURCE_CATEGORY_KEYS, type ResourceCategory } from '../../shared/utils/classGuide'

/** Lien http(s) seulement : pas de javascript: ni de data: dans une page que toute la guilde ouvre. */
const httpUrl = z.string().trim().max(2000).url().refine(u => /^https?:\/\//i.test(u), 'Lien http ou https attendu')

export const ResourceBody = z.object({
  category: z.enum(RESOURCE_CATEGORY_KEYS as [ResourceCategory, ...ResourceCategory[]]),
  title: z.string().trim().min(2, 'Titre trop court').max(140),
  url: z.union([httpUrl, z.literal('')]).nullish().transform(v => v || null),
  body: z.string().trim().max(8000).nullish().transform(v => v || null),
  allSpecs: z.boolean().default(false), // vaut pour toutes les spes de la classe
  pinned: z.boolean().optional() // officiers seulement
}).superRefine((r, ctx) => {
  const needs = RESOURCE_CATEGORIES[r.category].needs
  if (needs === 'url' && !r.url) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Il faut un lien pour cette rubrique' })
  if (needs === 'body' && !r.body) ctx.addIssue({ code: 'custom', path: ['body'], message: 'Il faut un texte pour cette rubrique' })
  if (!r.url && !r.body) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Il faut un lien ou un texte' })
})

/** Ressource modifiable par l'utilisateur (auteur ou officier), sinon 404 / 403. */
export async function editableResource(event: H3Event) {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const row = await useDb().query.classResources.findFirst({ where: eq(schema.classResources.id, id) })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Ressource inconnue' })
  if (row.authorId !== user.id && !user.isOfficer) throw createError({ statusCode: 403, statusMessage: 'Seul l\'auteur ou un officier peut la modifier' })
  return { user, row }
}
