import { pgTable, text, integer, timestamp, jsonb, boolean, serial, uniqueIndex, index, real } from 'drizzle-orm/pg-core'

/** Utilisateurs Discord autorises (membres du serveur de la guilde). */
export const users = pgTable('users', {
  id: text('id').primaryKey(), // Discord user id
  username: text('username').notNull(),
  avatar: text('avatar'),
  isOfficer: boolean('is_officer').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  lastLoginAt: timestamp('last_login_at').notNull().defaultNow()
})

/** Etat courant d'un personnage de la guilde. */
export const characters = pgTable('characters', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  realm: text('realm').notNull().default('forever'),
  className: text('class_name'), // WARRIOR, MAGE, ... (classFileName Blizzard)
  race: text('race'),
  level: integer('level'),
  guildRank: text('guild_rank'),
  guildRankIndex: integer('guild_rank_index'),
  note: text('note'),
  officerNote: text('officer_note'),
  ownerDiscordId: text('owner_discord_id').references(() => users.id),
  isMain: boolean('is_main').notNull().default(false),
  averageItemLevel: real('average_item_level'),
  equipment: jsonb('equipment').$type<EquipmentItem[]>().notNull().default([]),
  source: text('source').notNull().default('addon'), // addon | blizzard
  lastSeenAt: timestamp('last_seen_at'),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [uniqueIndex('characters_name_realm').on(t.name, t.realm)])

/** Historique : un snapshot par import, sert a tracer l'evolution. */
export const characterSnapshots = pgTable('character_snapshots', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  takenAt: timestamp('taken_at').notNull().defaultNow(),
  level: integer('level'),
  averageItemLevel: real('average_item_level'),
  equipment: jsonb('equipment').$type<EquipmentItem[]>().notNull().default([]),
  professions: jsonb('professions').$type<ProfessionInfo[]>().notNull().default([]),
  source: text('source').notNull()
}, t => [index('snapshots_character_taken').on(t.characterId, t.takenAt)])

export const professions = pgTable('professions', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), // Alchimie, Forge, ...
  skillLineId: integer('skill_line_id'),
  skill: integer('skill').notNull().default(0),
  maxSkill: integer('max_skill').notNull().default(0),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [uniqueIndex('professions_character_name').on(t.characterId, t.name)])

export const recipes = pgTable('recipes', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  professionName: text('profession_name').notNull(),
  recipeId: integer('recipe_id'), // spell id ou recipe id selon API
  recipeName: text('recipe_name').notNull(),
  itemId: integer('item_id'),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [
  uniqueIndex('recipes_character_recipe').on(t.characterId, t.professionName, t.recipeName),
  index('recipes_name').on(t.recipeName)
])

/** Evenements Raid-Helper synchronises. */
export const raidEvents = pgTable('raid_events', {
  id: text('id').primaryKey(), // Raid-Helper event id
  title: text('title').notNull(),
  description: text('description'),
  startAt: timestamp('start_at').notNull(),
  endAt: timestamp('end_at'),
  leaderName: text('leader_name'),
  channelId: text('channel_id'),
  templateId: text('template_id'),
  raw: jsonb('raw').notNull(),
  syncedAt: timestamp('synced_at').notNull().defaultNow()
}, t => [index('raid_events_start').on(t.startAt)])

export const raidSignups = pgTable('raid_signups', {
  id: text('id').primaryKey(), // Raid-Helper signup id
  eventId: text('event_id').notNull().references(() => raidEvents.id, { onDelete: 'cascade' }),
  discordUserId: text('discord_user_id'),
  name: text('name').notNull(),
  className: text('class_name'),
  specName: text('spec_name'),
  role: text('role'), // Tank | Healer | Melee | Ranged
  status: text('status'), // primary | bench | late | tentative | absence
  position: integer('position'),
  signedAt: timestamp('signed_at')
}, t => [index('raid_signups_event').on(t.eventId)])

/** Composition proposee par l'optimiseur (ou editee a la main). */
export const raidCompositions = pgTable('raid_compositions', {
  id: serial('id').primaryKey(),
  eventId: text('event_id').notNull().references(() => raidEvents.id, { onDelete: 'cascade' }),
  groups: jsonb('groups').$type<CompositionGroup[]>().notNull(),
  bench: jsonb('bench').$type<string[]>().notNull().default([]),
  score: real('score'),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at').notNull().defaultNow()
})

/** Rapports Warcraft Logs. */
export const logReports = pgTable('log_reports', {
  code: text('code').primaryKey(),
  title: text('title'),
  zoneName: text('zone_name'),
  startAt: timestamp('start_at'),
  endAt: timestamp('end_at'),
  eventId: text('event_id').references(() => raidEvents.id),
  raw: jsonb('raw'),
  syncedAt: timestamp('synced_at').notNull().defaultNow()
})

export const playerPerformances = pgTable('player_performances', {
  id: serial('id').primaryKey(),
  reportCode: text('report_code').notNull().references(() => logReports.code, { onDelete: 'cascade' }),
  fightId: integer('fight_id').notNull(),
  encounterName: text('encounter_name'),
  characterName: text('character_name').notNull(),
  className: text('class_name'),
  specName: text('spec_name'),
  role: text('role'),
  metric: text('metric').notNull(), // dps | hps
  amount: real('amount'),
  parsePercent: real('parse_percent'),
  ilvlParsePercent: real('ilvl_parse_percent'),
  deaths: integer('deaths').notNull().default(0),
  activePercent: real('active_percent'),
  details: jsonb('details').$type<Record<string, unknown>>().notNull().default({})
}, t => [
  index('perf_report_fight').on(t.reportCode, t.fightId),
  index('perf_character').on(t.characterName)
])

/** Conseils generes par le moteur de regles. */
export const performanceAdvice = pgTable('performance_advice', {
  id: serial('id').primaryKey(),
  reportCode: text('report_code').notNull().references(() => logReports.code, { onDelete: 'cascade' }),
  characterName: text('character_name').notNull(),
  severity: text('severity').notNull(), // info | warning | critical
  rule: text('rule').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow()
})

// ----- types partages -----
export interface EquipmentItem {
  slot: string
  itemId: number
  name: string
  itemLevel?: number
  quality?: number
  enchant?: string
  link?: string
}

export interface ProfessionInfo {
  name: string
  skillLineId?: number
  skill: number
  maxSkill: number
}

export interface CompositionMember {
  name: string
  className: string
  specName?: string
  role: string
}

export interface CompositionGroup {
  index: number
  members: CompositionMember[]
}
