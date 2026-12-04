import { z } from 'zod'
import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import raw from '../data/classData.json'
import { BUILD_KIND_KEYS, ROTATION_KIND_KEYS, compactPoints, isValidBuild, type BuildKind, type ClassData, type RotationKind } from '../../shared/utils/talents'

/** Arbres de talents et techniques d'une classe (WARRIOR, MAGE...), importes de Wowhead en francais. */
export const classData = (className: string): ClassData | null => (raw.classes as Record<string, ClassData>)[className] ?? null

const notes = z.string().trim().max(6000).nullish().transform(v => v || null)
const title = z.string().trim().min(2, 'Titre trop court').max(100)

export const BuildBody = z.object({
  title, notes,
  kind: z.enum(BUILD_KIND_KEYS as [BuildKind, ...BuildKind[]]),
  points: z.record(z.string(), z.number().int().min(0).max(5)),
  featured: z.boolean().optional() // officiers seulement
})

const step = z.object({ spellId: z.number().int().positive(), note: z.string().trim().max(200).optional().transform(v => v || undefined) })
export const RotationBody = z.object({
  title, notes,
  kind: z.enum(ROTATION_KIND_KEYS as [RotationKind, ...RotationKind[]]),
  opener: z.array(step).max(20).default([]),
  priority: z.array(step).max(25).default([]),
  featured: z.boolean().optional()
})

/** Build valide pour la classe (regles du calculateur), sinon 400. Renvoie les points sans les zeros. */
export function checkedPoints(className: string, points: Record<string, number>) {
  const data = classData(className)
  const clean = compactPoints(points)
  if (!data || !Object.keys(clean).length || !isValidBuild(data.trees, clean)) throw createError({ statusCode: 400, statusMessage: 'Build de talents invalide' })
  return clean
}

/** Rotation avec des sorts de la classe seulement, et au moins une etape. */
export function checkRotation(className: string, r: z.infer<typeof RotationBody>) {
  const ids = new Set(classData(className)?.spells.map(s => s.id))
  if (!r.opener.length && !r.priority.length) throw createError({ statusCode: 400, statusMessage: 'Ajoute au moins un sort' })
  if (![...r.opener, ...r.priority].every(s => ids.has(s.spellId))) throw createError({ statusCode: 400, statusMessage: 'Sort inconnu pour cette classe' })
}

/** Page classe x spe de la requete (?classe=&spe= ou corps), sinon 404. */
export function pageOf(classe: unknown, spe: unknown) {
  const page = guidePage(String(classe ?? ''), String(spe ?? ''))
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Classe ou spé inconnue' })
  return page
}

/** Build ou rotation modifiable par l'utilisateur (auteur ou officier), sinon 404 / 403. */
export async function editableRow(event: H3Event, table: typeof schema.talentBuilds | typeof schema.rotations) {
  const user = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const [row] = await useDb().select({ id: table.id, className: table.className, authorId: table.authorId, featured: table.featured })
    .from(table).where(eq(table.id, id))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Introuvable' })
  if (row.authorId !== user.id && !user.isOfficer) throw createError({ statusCode: 403, statusMessage: 'Seul l\'auteur ou un officier peut le modifier' })
  return { user, row }
}
