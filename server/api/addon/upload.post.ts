import { z } from 'zod'
import { desc, eq, sql } from 'drizzle-orm'
import { statsFromWowApi } from '#shared/utils/stats'

// json.lua serialise une table vide en [] : des stats vides arrivent donc en tableau
const rawStats = z.preprocess(v => (Array.isArray(v) ? {} : v), z.record(z.string(), z.number()).optional())

/**
 * Reception de l'export de l'addon ForeverGuildExport.
 * Deux sources : le script scripts/upload-addon.mjs (jeton) ou un collage dans la page /import (session).
 */
const equipmentSchema = z.object({
  slot: z.string(), itemId: z.number(), name: z.string(), itemLevel: z.number().optional(), quality: z.number().optional(), enchant: z.string().optional(), link: z.string().optional(),
  stats: rawStats
}).transform(e => ({ ...e, stats: statsFromWowApi(e.stats) }))
const characterSchema = z.object({
  name: z.string(),
  realm: z.string().default('forever'),
  className: z.string().optional(),
  race: z.string().optional(),
  level: z.number().optional(),
  averageItemLevel: z.number().optional(),
  equipment: z.array(equipmentSchema).default([]),
  professions: z.array(z.object({ name: z.string(), skillLineId: z.number().optional(), skill: z.number(), maxSkill: z.number() })).default([]),
  recipes: z.array(z.object({ professionName: z.string(), recipeId: z.number().optional(), recipeName: z.string(), itemId: z.number().optional() })).default([]),
  talents: z.array(z.object({ name: z.string(), points: z.number() })).default([]),
  exportedAt: z.number().optional()
})
/** Autres membres de guilde vus par l'addon : recus d'un autre addon (via addon) ou inspectes (via inspect). */
const memberSchema = characterSchema.extend({ via: z.enum(['addon', 'inspect']).default('inspect') })
const rosterSchema = z.object({
  name: z.string(), realm: z.string().default('forever'), className: z.string().optional(), level: z.number().optional(),
  rank: z.string().optional(), rankIndex: z.number().optional(), note: z.string().optional(), officerNote: z.string().optional(), lastOnline: z.number().optional()
})
const lootSchema = z.object({
  player: z.string(), itemId: z.number().optional(), name: z.string().min(1), quality: z.number().optional(), itemLevel: z.number().optional(),
  equipLoc: z.string().optional(), zone: z.string().optional(), at: z.number(), stats: rawStats
}).transform(l => ({ ...l, stats: statsFromWowApi(l.stats) }))
export const addonPayloadSchema = z.object({
  version: z.number().default(1),
  roster: z.array(rosterSchema).default([]),
  characters: z.array(characterSchema).default([]),
  members: z.array(memberSchema).default([]),
  loot: z.array(lootSchema).default([])
})

type CharacterPayload = z.infer<typeof characterSchema>

/** Specialisation deduite des talents : l'arbre le plus rempli. */
const specFromTalents = (talents: CharacterPayload['talents']) => {
  const top = [...talents].sort((a, b) => b.points - a.points)[0]
  return top && top.points > 0 ? top.name : undefined
}

/** Enregistre l'etat d'un personnage (stuff, talents, metiers, recettes) et un snapshot. */
async function saveCharacter(c: CharacterPayload, source: string) {
  const db = useDb()
  const talents = c.talents.length ? c.talents : undefined
  const [row] = await db.insert(schema.characters).values({
    name: c.name, realm: c.realm, className: c.className, race: c.race, level: c.level, averageItemLevel: c.averageItemLevel,
    equipment: c.equipment, talents, specName: talents && specFromTalents(talents), source: 'addon', updatedAt: new Date()
  }).onConflictDoUpdate({
    target: [schema.characters.name, schema.characters.realm],
    set: {
      className: c.className, race: c.race, level: c.level, averageItemLevel: c.averageItemLevel, equipment: c.equipment.length ? c.equipment : undefined,
      talents,
      // La spe saisie a la main reste prioritaire
      specName: talents ? sql`coalesce(${schema.characters.specName}, ${specFromTalents(talents) ?? null})` : undefined,
      updatedAt: new Date()
    }
  }).returning({ id: schema.characters.id })
  const characterId = row!.id

  await db.insert(schema.characterSnapshots).values({
    characterId, level: c.level, averageItemLevel: c.averageItemLevel, equipment: c.equipment, professions: c.professions, source,
    takenAt: c.exportedAt ? new Date(c.exportedAt * 1000) : new Date()
  })

  for (const p of c.professions) {
    await db.insert(schema.professions).values({ characterId, name: p.name, skillLineId: p.skillLineId, skill: p.skill, maxSkill: p.maxSkill, updatedAt: new Date() })
      .onConflictDoUpdate({ target: [schema.professions.characterId, schema.professions.name], set: { skill: p.skill, maxSkill: p.maxSkill, skillLineId: p.skillLineId, updatedAt: new Date() } })
  }
  for (const r of c.recipes) {
    await db.insert(schema.recipes).values({ characterId, professionName: r.professionName, recipeId: r.recipeId, recipeName: r.recipeName, itemId: r.itemId, updatedAt: new Date() })
      .onConflictDoUpdate({ target: [schema.recipes.characterId, schema.recipes.professionName, schema.recipes.recipeName], set: { recipeId: r.recipeId, itemId: r.itemId, updatedAt: new Date() } })
  }
}

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user && !useRuntimeConfig().authDisabled) requireAddonToken(event)

  const payload = addonPayloadSchema.parse(await readBody(event))
  const db = useDb()
  let rosterCount = 0
  let characterCount = 0

  for (const r of payload.roster) {
    await db.insert(schema.characters).values({
      name: r.name, realm: r.realm, className: r.className, level: r.level, guildRank: r.rank, guildRankIndex: r.rankIndex,
      note: r.note, officerNote: r.officerNote, source: 'addon', lastSeenAt: r.lastOnline ? new Date(r.lastOnline * 1000) : null, updatedAt: new Date()
    }).onConflictDoUpdate({
      target: [schema.characters.name, schema.characters.realm],
      set: { className: r.className, level: r.level, guildRank: r.rank, guildRankIndex: r.rankIndex, note: r.note, officerNote: r.officerNote, lastSeenAt: r.lastOnline ? new Date(r.lastOnline * 1000) : undefined, updatedAt: new Date() }
    })
    rosterCount++
  }

  for (const c of payload.characters) {
    await saveCharacter(c, 'addon')
    characterCount++
  }

  // Membres vus par l'addon : on ne garde que ce qui est plus recent que le dernier etat connu
  const own = new Set(payload.characters.map(c => c.name.toLowerCase()))
  let memberCount = 0
  for (const m of payload.members) {
    if (own.has(m.name.toLowerCase()) || !m.exportedAt) continue
    const [existing] = await db.select({ id: schema.characters.id, name: schema.characters.name, realm: schema.characters.realm }).from(schema.characters)
      .where(sql`lower(${schema.characters.name}) = ${m.name.toLowerCase()}`).limit(1)
    if (existing) {
      const [last] = await db.select({ takenAt: schema.characterSnapshots.takenAt }).from(schema.characterSnapshots)
        .where(eq(schema.characterSnapshots.characterId, existing.id)).orderBy(desc(schema.characterSnapshots.takenAt)).limit(1)
      if (last && last.takenAt.getTime() >= m.exportedAt * 1000) continue
    }
    // Nom et royaume tels que deja connus en base (le roster et l'addon ne les ecrivent pas toujours pareil)
    await saveCharacter({ ...m, name: existing?.name ?? m.name, realm: existing?.realm ?? m.realm }, m.via === 'addon' ? 'addon-guild' : 'inspect')
    memberCount++
  }

  const loot = await ingestDetectedLoot(payload.loot)
  return { roster: rosterCount, characters: characterCount, members: memberCount, loot }
})
