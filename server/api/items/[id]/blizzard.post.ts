import { eq } from 'drizzle-orm'
import { qualityFromBlizzard, statsFromBlizzard } from '#shared/utils/stats'

/** Complete la fiche objet depuis l'API Blizzard (stats, iLvl, qualite, emplacement) a partir de son id WoW. */
export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()
  const item = await db.query.items.findFirst({ where: eq(schema.items.id, id) })
  if (!item) throw createError({ statusCode: 404, statusMessage: 'Objet inconnu' })
  if (!item.wowItemId) throw createError({ statusCode: 400, statusMessage: 'Renseigne d\'abord l\'id WoW de l\'objet' })
  if (!useRuntimeConfig().blizzard.namespaceStatic) throw createError({ statusCode: 400, statusMessage: 'API Blizzard non configurée (BLIZZARD_NAMESPACE_STATIC)' })
  const data = await fetchItem(item.wowItemId)
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Objet introuvable chez Blizzard' })
  const preview = data.preview_item ?? {}
  const [row] = await db.update(schema.items).set({
    stats: statsFromBlizzard(preview),
    itemLevel: data.level ?? item.itemLevel,
    quality: qualityFromBlizzard(data.quality?.type) ?? item.quality,
    slot: item.slot ?? SLOT_BY_INVENTORY_TYPE[data.inventory_type?.type ?? ''] ?? null
  }).where(eq(schema.items.id, id)).returning()
  return row
})
