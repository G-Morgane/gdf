import { pgTable, text, integer, timestamp, jsonb, boolean, serial, uniqueIndex, index, real } from 'drizzle-orm/pg-core'
import type { PerfDetails } from '../utils/gameplay'
import type { ItemStats } from '../../shared/utils/stats'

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
  specName: text('spec_name'), // specialisation jouee en raid (saisie a la main, sinon deduite des talents)
  avatar: text('avatar'), // portrait choisi (shared/utils/avatars), sinon attribue selon la classe
  talents: jsonb('talents').$type<TalentTree[]>(), // points par arbre, remontes par l'addon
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

/** Composant d'une recette : objet du jeu et quantite. */
export interface Reagent { itemId: number, name: string, nameEn?: string, count: number }

/**
 * Toutes les recettes des metiers, connues ou non de la guilde (sort de metier), importees de Wowhead :
 * - catalogue Classic par metier (sync:profession-recipes) : metier, objet fabrique, niveau requis, formateur ;
 * - infobulle Forever pour une recette remontee par l'addon (sync:recipe-spells), y compris celles propres a Forever.
 * Nom francais et anglais pour la recherche, composants, et effet (enchantements, qui ne fabriquent pas d'objet).
 */
export const recipeSpells = pgTable('recipe_spells', {
  spellId: integer('spell_id').primaryKey(),
  nameFr: text('name_fr'),
  nameEn: text('name_en'),
  icon: text('icon'),
  reagents: jsonb('reagents').$type<Reagent[]>().notNull().default([]),
  effect: text('effect'), // texte de l'effet en francais (enchantements)
  professionName: text('profession_name'), // nom francais du metier (catalogue)
  itemId: integer('item_id'), // objet fabrique
  quality: integer('quality'), // qualite de l'objet fabrique
  learnedAt: integer('learned_at'), // niveau de metier requis
  skillColors: jsonb('skill_colors').$type<number[]>(), // niveaux orange, jaune, vert, gris
  trainer: boolean('trainer'), // apprise chez un maitre de metier
  sources: jsonb('sources').$type<number[]>(), // provenance selon Wowhead (RECIPE_SOURCES) ; vide ou null : inconnue
  forever: boolean('forever'), // verifiee sur l'infobulle Forever : true (noms et composants de Forever), false (Forever ne l'a pas), null (pas encore)
  found: boolean('found').notNull().default(true),
  fetchedAt: timestamp('fetched_at').notNull().defaultNow()
}, t => [index('recipe_spells_name_en').on(t.nameEn), index('recipe_spells_profession').on(t.professionName)])

/**
 * Commandes d'artisanat : un membre demande un objet, un artisan s'en charge puis le marque livre.
 * status : open (personne ne s'en charge) | accepted | done | cancelled.
 */
export const craftRequests = pgTable('craft_requests', {
  id: serial('id').primaryKey(),
  professionName: text('profession_name'), // metier de la recette (null : objet saisi a la main, metier inconnu)
  recipeName: text('recipe_name').notNull(),
  wowItemId: integer('wow_item_id'),
  quantity: integer('quantity').notNull().default(1),
  note: text('note'),
  forCharacter: text('for_character'), // perso qui recevra l'objet (texte libre, souvent le main du demandeur)
  requesterId: text('requester_id').notNull(),
  requesterName: text('requester_name').notNull(),
  status: text('status').notNull().default('open'),
  crafterId: text('crafter_id'), // compte Discord de l'artisan qui s'en charge
  crafterName: text('crafter_name'),
  discordMessageId: text('discord_message_id'), // message du salon des commandes (webhook), modifie quand la commande avance
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [index('craft_requests_status').on(t.status, t.createdAt)])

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
  raidSize: integer('raid_size'), // places en raid reglees par un officier (sinon RAID_SIZE) ; jamais ecrase par la synchro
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
  signedAt: timestamp('signed_at'),
  // Perso du roster correspondant (pseudo Discord != nom du perso) ; linkLocked = choisi a la main, garde a la synchro
  characterId: integer('character_id').references(() => characters.id, { onDelete: 'set null' }),
  linkLocked: boolean('link_locked').notNull().default(false)
}, t => [index('raid_signups_event').on(t.eventId), index('raid_signups_character').on(t.characterId)])

/** Persos joues par un compte Discord, appris des liaisons d'inscriptions (sert aux raids suivants). */
export const discordCharacters = pgTable('discord_characters', {
  discordUserId: text('discord_user_id').notNull(),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [uniqueIndex('discord_characters_pair').on(t.discordUserId, t.characterId)])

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
  details: jsonb('details').$type<PerfDetails>().notNull().default({})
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
  tip: text('tip'),
  impact: real('impact').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow()
})

/** Catalogue d'objets de raid, alimente a la saisie (BiS, stuff, attributions). */
export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slot: text('slot'), // HEAD, FINGER, TRINKET, MAIN_HAND... (FINGER/TRINKET couvrent les deux emplacements)
  itemLevel: integer('item_level'),
  quality: integer('quality'),
  source: text('source'), // boss ou origine (Ragnaros, Artisanat...)
  wowItemId: integer('wow_item_id'),
  stats: jsonb('stats').$type<ItemStats>().notNull().default({}),
  createdAt: timestamp('created_at').notNull().defaultNow()
}, t => [uniqueIndex('items_name').on(t.name)])

/**
 * Fiches d'objets importees de Wowhead (XML Forever, page Classic en secours), une par id d'objet du jeu.
 * Lues une fois puis servies depuis la base : icones et provenance sans rappeler Wowhead.
 */
export const wowheadItems = pgTable('wowhead_items', {
  wowItemId: integer('wow_item_id').primaryKey(),
  name: text('name'),
  icon: text('icon'),
  quality: integer('quality'),
  itemLevel: integer('item_level'),
  binding: text('binding'), // « Lié quand ramassé », « Lié quand équipé »... (texte du jeu, en francais)
  stats: jsonb('stats').$type<ItemStats>(), // memes cles et memes scores que l'addon (14 de critique = 1 %)
  sourceType: text('source_type'), // craft | drop | container | pvp | quest | vendor | world | other (null : inconnue)
  sourceName: text('source_name'), // boss, marchand, quete, ou metier pour l'artisanat
  zoneId: integer('zone_id'),
  zoneName: text('zone_name'),
  found: boolean('found').notNull().default(true), // false : objet inconnu de Wowhead, on ne redemande pas
  fetchedAt: timestamp('fetched_at').notNull().defaultNow()
})

/** Liste BiS voulue par un personnage. rank 1 = priorite la plus haute. */
export const bisEntries = pgTable('bis_entries', {
  id: serial('id').primaryKey(),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  itemId: integer('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  rank: integer('rank').notNull().default(1),
  note: text('note'),
  obtainedAt: timestamp('obtained_at'),
  createdAt: timestamp('created_at').notNull().defaultNow()
}, t => [uniqueIndex('bis_character_item').on(t.characterId, t.itemId), index('bis_item').on(t.itemId)])

/** Listes BiS de reference par specialisation, importees depuis les guides Wowhead. */
export const specBis = pgTable('spec_bis', {
  id: serial('id').primaryKey(),
  specKey: text('spec_key').notNull(), // slug Wowhead "warlock/destruction"
  slot: text('slot').notNull(), // ITEM_SLOTS
  position: integer('position').notNull(), // ordre dans la table du guide, 0 = meilleur
  rankLabel: text('rank_label').notNull(), // BiS, Great, Good, Optional...
  itemId: integer('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  sourceType: text('source_type').notNull(), // dungeon | raid | world | craft | quest | pvp | reputation | other
  sourceName: text('source_name'), // boss ou origine
  zoneId: integer('zone_id'),
  zoneName: text('zone_name'),
  note: text('note'),
  syncedAt: timestamp('synced_at').notNull().defaultNow()
}, t => [uniqueIndex('spec_bis_spec_slot_item').on(t.specKey, t.slot, t.itemId), index('spec_bis_spec').on(t.specKey)])

/** Historique des attributions de butin. */
export const lootAwards = pgTable('loot_awards', {
  id: serial('id').primaryKey(),
  itemId: integer('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  characterId: integer('character_id').notNull().references(() => characters.id, { onDelete: 'cascade' }),
  eventId: text('event_id').references(() => raidEvents.id, { onDelete: 'set null' }),
  kind: text('kind').notNull().default('bis'), // bis | upgrade | offspec
  status: text('status').notNull().default('confirmed'), // confirmed | pending (detecte par l'addon, a valider)
  origin: text('origin').notNull().default('manual'), // manual | addon
  zone: text('zone'),
  score: real('score'), // score de recommandation au moment de l'attribution
  note: text('note'),
  awardedBy: text('awarded_by'),
  awardedAt: timestamp('awarded_at').notNull().defaultNow()
}, t => [index('awards_character').on(t.characterId), index('awards_item').on(t.itemId)])

/**
 * Coin des classes : liens, macros, conseils proposes par les membres pour une classe x spe.
 * specSlug null : vaut pour toutes les spes de la classe. Publie tout de suite ; l'auteur ou un officier modifie et supprime,
 * un officier epingle en haut de la rubrique.
 */
export const classResources = pgTable('class_resources', {
  id: serial('id').primaryKey(),
  className: text('class_name').notNull(), // WARRIOR, MAGE, ...
  specSlug: text('spec_slug'), // slug Wowhead de la spe (arms, fury...), null = toute la classe
  category: text('category').notNull(), // RESOURCE_CATEGORIES (shared/utils/classGuide.ts)
  title: text('title').notNull(),
  url: text('url'),
  body: text('body'), // texte de la macro, du conseil, de la rotation
  pinned: boolean('pinned').notNull().default(false),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [index('class_resources_class_spec').on(t.className, t.specSlug)])

/**
 * Builds de talents composes par les membres sur le calculateur interne (page classe x spe).
 * points : rang par identifiant de talent (donnees server/data/classData.json), dans les trois arbres de la classe.
 */
export const talentBuilds = pgTable('talent_builds', {
  id: serial('id').primaryKey(),
  className: text('class_name').notNull(),
  specSlug: text('spec_slug').notNull(),
  title: text('title').notNull(),
  kind: text('kind').notNull(), // BUILD_KINDS (shared/utils/talents.ts) : raid, donjon, leveling...
  points: jsonb('points').$type<Record<string, number>>().notNull(),
  notes: text('notes'),
  featured: boolean('featured').notNull().default(false), // mis en avant par un officier
  authorId: text('author_id').notNull(), // « wowhead » pour les builds importes des guides
  authorName: text('author_name').notNull(),
  sourceUrl: text('source_url'), // guide d'ou vient le build importe
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [index('talent_builds_class_spec').on(t.className, t.specSlug)])

/** Une etape de rotation : un sort de la classe (identifiant Wowhead) et quand le lancer. */
export interface RotationStep { spellId: number, note?: string }

/** Rotations par priorites ecrites par les membres : ouverture puis liste de priorites, par situation. */
export const rotations = pgTable('rotations', {
  id: serial('id').primaryKey(),
  className: text('class_name').notNull(),
  specSlug: text('spec_slug').notNull(),
  title: text('title').notNull(),
  kind: text('kind').notNull(), // ROTATION_KINDS : mono-cible, multi-cibles...
  opener: jsonb('opener').$type<RotationStep[]>().notNull().default([]),
  priority: jsonb('priority').$type<RotationStep[]>().notNull().default([]),
  notes: text('notes'),
  featured: boolean('featured').notNull().default(false),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  sourceUrl: text('source_url'), // guide d'ou vient la rotation importee
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
}, t => [index('rotations_class_spec').on(t.className, t.specSlug)])

// ----- types partages -----
/** Points depenses dans un arbre de talents (nom localise du jeu). */
export interface TalentTree { name: string, points: number }

export interface EquipmentItem {
  slot: string
  itemId: number
  name: string
  itemLevel?: number
  quality?: number
  enchant?: string
  link?: string
  stats?: ItemStats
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
