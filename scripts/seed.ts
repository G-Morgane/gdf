/**
 * Donnees de demonstration : une guilde fictive, ses raids, ses logs.
 * bun run db:seed   (vide les tables puis reinsère)
 */
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../server/db/schema'
import { generateAdvice, windowsFrom } from '../server/utils/advice'
import { checkConsumables } from '../server/utils/consumables'
import { AVOIDABLE_ABILITIES, CLASS_COOLDOWNS, cooldownUsage, median, type PerfDetails } from '../server/utils/gameplay'
import type { CompositionMember, EquipmentItem } from '../server/db/schema'
import { averageItemLevel, equipItem } from '../server/utils/loot'
import type { ItemStats } from '../shared/utils/stats'

const url = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL manquant')
const client = postgres(url, { ssl: /supabase/.test(url) ? 'require' : undefined, prepare: false, max: 1 })
const db = drizzle(client, { schema })

// PRNG deterministe pour des donnees stables entre deux seeds
let seed = 42
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const between = (a: number, b: number) => a + rand() * (b - a)
const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)]!
const daysAgo = (d: number, h = 20) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 0, 0, 0); return t }

type Role = 'Tank' | 'Healer' | 'Melee' | 'Ranged'
interface Member { name: string, className: string | null, spec: string | null, role: Role | null, level: number, rankIndex: number, race: string | null, professions: Array<[string, number, number]>, note?: string }

const RANKS = ['Maître de guilde', 'Officier', 'Raider', 'Membre', 'Incertain', 'Reroll'] // Incertain = pas de coche "sur ?" sur la feuille

const MEMBERS: Member[] = [
  // Roster reel (feuille de guilde). sur = confirme. Classe absente = inconnue pour l'instant.
  { name: 'Belz', className: 'WARRIOR', spec: 'Protection', role: 'Tank', level: 60, rankIndex: 0, race: 'Human', professions: [['Forge', 300, 300], ['Minage', 300, 300]], note: 'GM, main tank' },
  { name: 'Pyro', className: 'WARRIOR', spec: 'Fury', role: 'Melee', level: 60, rankIndex: 1, race: 'Dwarf', professions: [['Forge', 285, 300], ['Minage', 300, 300]] },
  { name: 'Portish', className: 'PALADIN', spec: 'Holy', role: 'Healer', level: 60, rankIndex: 2, race: 'Human', professions: [['Enchantement', 300, 300], ['Couture', 260, 300]] },
  { name: 'Sha', className: 'HUNTER', spec: 'Marksmanship', role: 'Ranged', level: 60, rankIndex: 2, race: 'NightElf', professions: [['Travail du cuir', 300, 300], ['Dépeçage', 300, 300]] },
  { name: 'Ulmoo', className: 'ROGUE', spec: 'Combat', role: 'Melee', level: 60, rankIndex: 2, race: 'Human', professions: [['Ingénierie', 300, 300], ['Minage', 300, 300]] },
  { name: 'Elvi', className: 'PRIEST', spec: 'Holy', role: 'Healer', level: 60, rankIndex: 1, race: 'Human', professions: [['Couture', 300, 300], ['Enchantement', 300, 300]], note: 'Lead heal' },
  { name: 'Farah', className: 'WARRIOR', spec: 'Fury', role: 'Melee', level: 58, rankIndex: 2, race: 'Gnome', professions: [['Minage', 280, 300], ['Dépeçage', 250, 300]] },
  { name: 'Skill', className: null, spec: null, role: null, level: 47, rankIndex: 3, race: null, professions: [] },
  { name: 'Skenz', className: null, spec: null, role: null, level: 52, rankIndex: 3, race: null, professions: [] },
  { name: 'Cegar', className: null, spec: null, role: null, level: 39, rankIndex: 3, race: null, professions: [] },
  { name: 'Vali', className: null, spec: null, role: null, level: 55, rankIndex: 3, race: null, professions: [] },
  { name: 'Vejo', className: 'PRIEST', spec: 'Shadow', role: 'Ranged', level: 60, rankIndex: 2, race: 'Dwarf', professions: [['Couture', 290, 300], ['Secourisme', 300, 300]] },
  { name: 'Chip', className: 'SHAMAN', spec: 'Restoration', role: 'Healer', level: 56, rankIndex: 4, race: 'Troll', professions: [['Herboristerie', 300, 300], ['Alchimie', 270, 300]] },
  { name: 'Grymn', className: null, spec: null, role: null, level: 28, rankIndex: 4, race: null, professions: [] },
  { name: 'Xam', className: null, spec: null, role: null, level: 34, rankIndex: 4, race: null, professions: [] },
  { name: 'Tata', className: 'SHAMAN', spec: 'Enhancement', role: 'Melee', level: 60, rankIndex: 2, race: 'Orc', professions: [['Travail du cuir', 265, 300], ['Dépeçage', 300, 300]] },
  { name: 'Gulliver', className: null, spec: null, role: null, level: 44, rankIndex: 3, race: null, professions: [] },
  { name: 'Balk', className: null, spec: null, role: null, level: 50, rankIndex: 3, race: null, professions: [] },
  { name: 'Xyt', className: 'PALADIN', spec: 'Holy', role: 'Healer', level: 54, rankIndex: 4, race: 'Dwarf', professions: [['Alchimie', 220, 300], ['Herboristerie', 240, 300]] },
  { name: 'Burg', className: null, spec: null, role: null, level: 41, rankIndex: 3, race: null, professions: [] },
  { name: 'Mue', className: 'ROGUE', spec: 'Assassination', role: 'Melee', level: 57, rankIndex: 4, race: 'Undead', professions: [['Travail du cuir', 240, 300], ['Dépeçage', 260, 300]] },
  { name: 'Eckté', className: 'PRIEST', spec: 'Holy', role: 'Healer', level: 60, rankIndex: 2, race: 'Human', professions: [['Couture', 300, 300], ['Enchantement', 250, 300]] },
  { name: 'Youyou', className: 'WARRIOR', spec: 'Protection', role: 'Tank', level: 59, rankIndex: 4, race: 'Tauren', professions: [['Forge', 250, 300], ['Minage', 290, 300]] },
  { name: 'Raillardo', className: null, spec: null, role: null, level: 22, rankIndex: 4, race: null, professions: [] },
  { name: 'Mjol', className: 'SHAMAN', spec: 'Elemental', role: 'Ranged', level: 58, rankIndex: 4, race: 'Troll', professions: [['Ingénierie', 230, 300], ['Minage', 300, 300]] },
  { name: 'Etienne', className: 'DRUID', spec: 'Feral', role: 'Tank', level: 60, rankIndex: 4, race: 'Tauren', professions: [['Herboristerie', 300, 300], ['Alchimie', 300, 300]] },
  { name: 'Selé', className: 'DRUID', spec: 'Restoration', role: 'Healer', level: 57, rankIndex: 4, race: 'NightElf', professions: [['Travail du cuir', 210, 300], ['Dépeçage', 280, 300]] },
  { name: 'Lady', className: 'MAGE', spec: 'Fire', role: 'Ranged', level: 60, rankIndex: 4, race: 'Human', professions: [['Couture', 300, 300], ['Enchantement', 275, 300]] },
  { name: 'Meal', className: 'MAGE', spec: 'Frost', role: 'Ranged', level: 60, rankIndex: 2, race: 'Gnome', professions: [['Couture', 300, 300], ['Alchimie', 300, 300]] },
  { name: 'Feyde', className: 'ROGUE', spec: 'Combat', role: 'Melee', level: 60, rankIndex: 2, race: 'Undead', professions: [['Ingénierie', 300, 300], ['Minage', 300, 300]] }
]

const SET_NAME: Record<string, string> = { SHAMAN: 'Tempête', WARRIOR: 'Valeur', PALADIN: 'Lumière', HUNTER: 'Traqueur', ROGUE: 'Ombre', PRIEST: 'Dévotion', MAGE: 'Arcaniste', WARLOCK: 'Vil Sorcier', DRUID: 'Sauvage' }
const SLOTS: Array<[string, string]> = [
  ['HEAD', 'Heaume'], ['NECK', 'Amulette'], ['SHOULDER', 'Espauliers'], ['BACK', 'Cape'], ['CHEST', 'Cuirasse'], ['WRIST', 'Brassards'],
  ['HANDS', 'Gantelets'], ['WAIST', 'Ceinturon'], ['LEGS', 'Jambières'], ['FEET', 'Bottes'], ['FINGER_1', 'Anneau'], ['FINGER_2', 'Sceau'],
  ['TRINKET_1', 'Talisman'], ['TRINKET_2', 'Idole'], ['MAIN_HAND', 'Arme'], ['OFF_HAND', 'Main gauche'], ['RANGED', 'À distance']
]
const WEAPONS: Record<string, [string, string, string]> = {
  WARRIOR: ['Marteau du Tonnerre', 'Bouclier de Sombrefer', 'Arc de chasse'], PALADIN: ['Masse de Lumière', 'Pavois du Croisé', 'Libram de Vérité'],
  HUNTER: ['Lance du Chasseur', 'Dague de dépeçage', 'Arc long de Rhok'], ROGUE: ['Lame de l\'Écorcheur', 'Dague du Sang-noir', 'Arbalète de Sombrefer'],
  PRIEST: ['Bâton de Prière', '', 'Baguette de Lueur'], SHAMAN: ['Masse des Esprits', 'Bouclier totémique', 'Totem de la Terre'], MAGE: ['Bâton d\'Arcaniste', 'Orbe d\'Ombregivre', 'Baguette d\'Améthyste'],
  WARLOCK: ['Bâton de Nécromancie', 'Grimoire des Ombres', 'Baguette de Tourment'], DRUID: ['Bâton de la Lune', '', 'Idole de Cénarius']
}

// Stats plausibles : budget selon l'iLvl et l'emplacement, reparti selon le profil du joueur
const SLOT_WEIGHT: Record<string, number> = { HEAD: 1, CHEST: 1, LEGS: 1, TWO_HAND: 1.4, MAIN_HAND: 0.8, SHOULDER: 0.75, HANDS: 0.75, WAIST: 0.75, FEET: 0.75, WRIST: 0.55, BACK: 0.55, NECK: 0.55, FINGER: 0.55, FINGER_1: 0.55, FINGER_2: 0.55, TRINKET: 0.5, TRINKET_1: 0.5, TRINKET_2: 0.5, OFF_HAND: 0.5, RANGED: 0.4 }
const ARMOR_SLOTS = ['HEAD', 'SHOULDER', 'CHEST', 'WRIST', 'HANDS', 'WAIST', 'LEGS', 'FEET', 'BACK']
type Profile = 'tank' | 'melee' | 'caster' | 'healer' | 'hunter'
const PROFILE_STATS: Record<Profile, Array<[keyof ItemStats, number]>> = {
  tank: [['stamina', 0.45], ['strength', 0.3], ['defense', 0.25]],
  melee: [['strength', 0.4], ['agility', 0.3], ['stamina', 0.3]],
  caster: [['intellect', 0.35], ['stamina', 0.25], ['spellPower', 0.4]],
  healer: [['intellect', 0.35], ['spirit', 0.2], ['healing', 0.45]],
  hunter: [['agility', 0.5], ['stamina', 0.3], ['intellect', 0.2]]
}
function statsFor(slot: string, ilvl: number, profile: Profile | null): ItemStats {
  const out: ItemStats = {}
  const budget = ilvl * 0.55 * (SLOT_WEIGHT[slot] ?? 0.6)
  for (const [k, share] of PROFILE_STATS[profile ?? 'melee']) out[k] = Math.max(1, Math.round(budget * share * between(0.8, 1.2) * (k === 'healing' ? 2 : 1)))
  if (ARMOR_SLOTS.includes(slot)) out.armor = Math.round(ilvl * (profile === 'tank' ? 9 : profile === 'caster' || profile === 'healer' ? 2.5 : 5) * (SLOT_WEIGHT[slot] ?? 0.6))
  if (profile !== 'caster' && profile !== 'healer' && (slot === 'FINGER_1' || slot === 'TRINKET_1') && rand() < 0.5) out.hit = 1
  if ((profile === 'caster') && rand() < 0.3) out.spellCrit = 1
  return out
}
const profileOf = (role: string | null, className: string | null): Profile | null => !role ? null : role === 'Tank' ? 'tank' : role === 'Healer' ? 'healer' : role === 'Melee' ? 'melee' : className === 'HUNTER' ? 'hunter' : 'caster'

function equipmentFor(m: Member, ilvlBoost: number): { items: EquipmentItem[], avg: number } {
  if (m.level < 50 || !m.className) return { items: [], avg: 0 }
  const items: EquipmentItem[] = []
  let total = 0
  for (const [slot, base] of SLOTS) {
    let name = `${base} de ${SET_NAME[m.className]}`
    if (slot === 'MAIN_HAND') name = WEAPONS[m.className]![0]
    if (slot === 'OFF_HAND') { name = WEAPONS[m.className]![1]; if (!name) continue }
    if (slot === 'RANGED') name = WEAPONS[m.className]![2]
    const quality = rand() < 0.35 ? 4 : 3
    const ilvl = Math.round(between(m.level - 8, m.level + 3) + (quality === 4 ? 6 : 0) + ilvlBoost)
    items.push({ slot, itemId: 10000 + Math.floor(rand() * 9000), name, itemLevel: ilvl, quality, stats: statsFor(slot, ilvl, profileOf(m.role, m.className)) })
    total += ilvl
  }
  return { items, avg: total / items.length }
}

const RECIPES: Record<string, string[]> = {
  Alchimie: ['Flacon du Titan', 'Élixir de Mangouste', 'Potion de mana majeure', 'Élixir des Sages', 'Potion de vie majeure', 'Huile de feu', 'Transmutation : Arcanite', 'Potion de protection contre le Feu supérieure', 'Élixir de force gigantesque'],
  Forge: ['Marteau du Tonnerre', 'Lame de l\'Écorcheur', 'Bouclier de Sombrefer', 'Heaume de Sombrefer', 'Gantelets d\'Arcanite', 'Barre d\'arcanite', 'Pierre à aiguiser dense', 'Bottes de Sombrefer', 'Faucheuse d\'arcanite'],
  Enchantement: ['Enchantement de cape (Résistance au Feu supérieure)', 'Enchantement d\'arme (Cruciforme)', 'Enchantement de bottes (Rapidité mineure)', 'Enchantement de gants (Agilité supérieure)', 'Enchantement de torse (Statistiques supérieures)', 'Enchantement de brassards (Force supérieure)', 'Enchantement d\'arme (Puissance des sorts)'],
  Couture: ['Sac en tisse-mage', 'Robe de Tisse-mage', 'Sac de soie runique', 'Cape de Tisse-ombre', 'Robe de l\'Archimage', 'Capuche de Tisse-mage', 'Sac de Fil-de-lune', 'Manteau de Tisse-ombre'],
  'Travail du cuir': ['Kit d\'armure en cuir épais', 'Tunique de Sombre-écaille', 'Bottes de Vif-écaille', 'Kit d\'armure en cuir robuste', 'Gants de peau de dragon noir', 'Cuirasse de Vif-écaille', 'Pantalon de peau de dragon vert'],
  Ingénierie: ['Bombe à fragmentation en thorium', 'Lunettes de Gnome', 'Dynamite du Bout-du-monde', 'Grenade de fer', 'Chapeau à hélice de Gnome', 'Lunettes du Maître ingénieur', 'Réflecteur de sort de goblin'],
  Cuisine: ['Ragoût de Sombre-Nez', 'Tourte de sanglier', 'Poisson-pierre grillé', 'Dessert de Voyageur', 'Sushi de Hardigras'],
  Secourisme: ['Bandage en tisse-rune lourd', 'Bandage en tisse-rune'],
  Minage: ['Fonte du thorium', 'Fonte de l\'arcanite', 'Fonte du mithril']
}

// Specs du seed (anglais, comme Raid-Helper) vers les noms affiches dans l'app
const SPEC_FR: Record<string, string> = {
  Protection: 'Protection', Fury: 'Fureur', Holy: 'Sacré', Marksmanship: 'Précision', Combat: 'Combat', Shadow: 'Ombre', Restoration: 'Restauration',
  Enhancement: 'Amélioration', Assassination: 'Assassinat', Elemental: 'Élémentaire', Feral: 'Farouche', Fire: 'Feu', Frost: 'Givre'
}

// Butin de raid : [nom, emplacement, iLvl, boss, profils interesses]
type Want = 'tank' | 'melee' | 'caster' | 'healer' | 'hunter'
const LOOT: Array<[string, string, number, string, Want[]]> = [
  ['Talisman de rage ardente', 'TRINKET', 66, 'Lucifron', ['melee', 'hunter']],
  ['Anneau du Seigneur du feu', 'FINGER', 71, 'Ragnaros', ['caster']],
  ['Cape du Cœur ardent', 'BACK', 66, 'Magmadar', ['melee', 'tank']],
  ['Bracelets de Magmadar', 'WRIST', 66, 'Magmadar', ['healer']],
  ['Lame du Majordome', 'MAIN_HAND', 70, 'Majordome Executus', ['melee']],
  ['Bâton de Sulfuron', 'TWO_HAND', 70, 'Sulfuron', ['caster', 'healer']],
  ['Heaume de Domination', 'HEAD', 68, 'Golemagg', ['tank']],
  ['Collier de Gehennas', 'NECK', 66, 'Gehennas', ['healer']],
  ['Jambières de Shazzrah', 'LEGS', 66, 'Shazzrah', ['caster']],
  ['Ceinture de Geddon', 'WAIST', 66, 'Baron Geddon', ['caster', 'healer']],
  ['Écaille d\'Onyxia', 'TRINKET', 75, 'Onyxia', ['melee', 'tank', 'hunter']],
  ['Bottes de Garr', 'FEET', 66, 'Garr', ['tank']],
  ['Arc du Cœur du Magma', 'RANGED', 68, 'Garr', ['hunter']],
  ['Épaulières de Ragnaros', 'SHOULDER', 76, 'Ragnaros', ['melee', 'tank', 'hunter']],
  ['Mantelet de Ragnaros', 'SHOULDER', 76, 'Ragnaros', ['caster', 'healer']],
  ['Gantelets de Vaelastrasz', 'HANDS', 75, 'Vaelastrasz', ['healer']],
  ['Anneau de Sang-noir', 'FINGER', 70, 'Majordome Executus', ['melee', 'hunter']]
]
const wantOf = (m: Member): Want | null => !m.role ? null : m.role === 'Tank' ? 'tank' : m.role === 'Healer' ? 'healer' : m.role === 'Melee' ? 'melee' : m.className === 'HUNTER' ? 'hunter' : 'caster'

const BOSSES = ['Lucifron', 'Magmadar', 'Gehennas', 'Garr', 'Baron Geddon', 'Shazzrah', 'Sulfuron', 'Golemagg', 'Majordome Executus', 'Ragnaros']

async function main() {
  console.log('Vidage des tables')
  await db.delete(schema.lootAwards); await db.delete(schema.bisEntries); await db.delete(schema.items)
  await db.delete(schema.performanceAdvice); await db.delete(schema.playerPerformances); await db.delete(schema.logReports)
  await db.delete(schema.raidCompositions); await db.delete(schema.raidSignups); await db.delete(schema.raidEvents)
  await db.delete(schema.recipes); await db.delete(schema.professions); await db.delete(schema.characterSnapshots); await db.delete(schema.characters)

  console.log('Personnages')
  const ids: Record<string, number> = {}
  for (const m of MEMBERS) {
    const current = equipmentFor(m, 0)
    const [row] = await db.insert(schema.characters).values({
      name: m.name, realm: 'forever', className: m.className, specName: m.spec ? SPEC_FR[m.spec] ?? m.spec : null, isMain: m.rankIndex !== 5, race: m.race, level: m.level, guildRank: RANKS[m.rankIndex], guildRankIndex: m.rankIndex,
      note: m.note ?? m.spec ?? 'Classe à confirmer', averageItemLevel: current.avg || null, equipment: current.items, source: 'addon',
      lastSeenAt: daysAgo(Math.floor(between(0, m.rankIndex >= 4 ? 20 : 4)), Math.floor(between(8, 23))), updatedAt: daysAgo(0)
    }).returning({ id: schema.characters.id })
    ids[m.name] = row!.id

    // Historique : 6 semaines de progression
    for (let w = 6; w >= 0; w--) {
      const level = Math.max(1, Math.min(m.level, Math.round(m.level - w * between(1, 4))))
      const eq = level >= 50 && m.className ? equipmentFor({ ...m, level }, -w * 1.5) : { items: [], avg: 0 }
      await db.insert(schema.characterSnapshots).values({ characterId: ids[m.name]!, takenAt: daysAgo(w * 7, 21), level, averageItemLevel: eq.avg || null, equipment: w === 0 ? current.items : eq.items, professions: m.professions.map(([name, skill, maxSkill]) => ({ name, skill: Math.max(1, skill - w * 20), maxSkill })), source: 'addon' })
    }

    for (const [name, skill, maxSkill] of m.professions) {
      await db.insert(schema.professions).values({ characterId: ids[m.name]!, name, skill, maxSkill })
      const pool = RECIPES[name] ?? []
      const known = pool.filter(() => rand() < skill / maxSkill * 0.8)
      for (const recipeName of known) await db.insert(schema.recipes).values({ characterId: ids[m.name]!, professionName: name, recipeName, recipeId: 20000 + Math.floor(rand() * 5000) })
    }
    if (m.level >= 50 && m.className) {
      await db.insert(schema.professions).values({ characterId: ids[m.name]!, name: 'Cuisine', skill: Math.round(between(150, 300)), maxSkill: 300 })
      for (const recipeName of RECIPES.Cuisine!.filter(() => rand() < 0.5)) await db.insert(schema.recipes).values({ characterId: ids[m.name]!, professionName: 'Cuisine', recipeName })
    }
  }

  console.log('Raids')
  const raiders = MEMBERS.filter(m => m.className && m.level >= 55)
  const events = [
    { id: 'demo-mc-1', title: 'Cœur du Magma, full clear', days: 21, leader: 'Belz', past: true },
    { id: 'demo-ony-1', title: 'Onyxia', days: 10, leader: 'Pyro', past: true },
    { id: 'demo-mc-2', title: 'Cœur du Magma, semaine 2', days: 7, leader: 'Belz', past: true },
    { id: 'demo-mc-3', title: 'Cœur du Magma', days: -3, leader: 'Belz', past: false },
    { id: 'demo-bwl-1', title: 'Repaire de l\'Aile noire, découverte', days: -8, leader: 'Elvi', past: false }
  ]
  for (const ev of events) {
    const start = daysAgo(ev.days, 20)
    const end = new Date(start.getTime() + 3.5 * 3600 * 1000)
    await db.insert(schema.raidEvents).values({ id: ev.id, title: ev.title, description: 'Rendez-vous 19h45 devant l\'instance, flacons et nourriture obligatoires.', startAt: start, endAt: end, leaderName: ev.leader, channelId: '0', templateId: 'wowclassic', raw: {} })
    let pos = 0
    for (const m of raiders) {
      const r = rand()
      const status = r < 0.78 ? 'primary' : r < 0.86 ? 'bench' : r < 0.92 ? 'tentative' : 'absence'
      await db.insert(schema.raidSignups).values({ id: `${ev.id}-${m.name}`, eventId: ev.id, discordUserId: null, name: m.name, className: status === 'absence' ? null : m.className, specName: m.spec, role: status === 'absence' ? null : m.role, status, position: ++pos, signedAt: daysAgo(ev.days + Math.floor(between(1, 5)), Math.floor(between(9, 22))) })
    }
  }
  // Composition enregistree pour le dernier raid passe
  const comp = raiders.filter(m => m.level >= 57).slice(0, 20)
  const groups = Array.from({ length: 4 }, (_, i) => ({ index: i + 1, members: comp.slice(i * 5, i * 5 + 5).map<CompositionMember>(m => ({ name: m.name, className: m.className!, specName: m.spec ?? undefined, role: m.role! })) }))
  await db.insert(schema.raidCompositions).values({ eventId: 'demo-mc-2', groups, bench: raiders.filter(m => !comp.includes(m)).map(m => m.name), score: 61, createdBy: 'dev', createdAt: daysAgo(8, 18) })

  console.log('Logs')
  // Profils de joueurs : niveau, discipline consommables, usage des cooldowns, attention aux mecaniques
  interface Traits { skill: number, cons: number, cds: number, aware: number }
  const TRAITS: Record<string, Traits> = {
    Belz: { skill: 82, cons: 0.95, cds: 0.8, aware: 0.9 }, Ulmoo: { skill: 93, cons: 0.95, cds: 0.9, aware: 0.9 },
    Meal: { skill: 88, cons: 0.9, cds: 0.85, aware: 0.35 }, Lady: { skill: 84, cons: 0.9, cds: 0.3, aware: 0.85 },
    Elvi: { skill: 90, cons: 0.95, cds: 0.9, aware: 0.9 }, Feyde: { skill: 86, cons: 0.3, cds: 0.85, aware: 0.85 },
    Farah: { skill: 38, cons: 0.5, cds: 0.4, aware: 0.5 }, Mue: { skill: 42, cons: 0.6, cds: 0.5, aware: 0.4 },
    Xyt: { skill: 45, cons: 0.4, cds: 0.6, aware: 0.7 }, Mjol: { skill: 52, cons: 0.7, cds: 0.3, aware: 0.6 }
  }
  const participants = raiders.filter(m => m.level >= 57)
  const traits: Record<string, Traits> = {}
  const talents: Record<string, string[]> = {}
  for (const m of participants) {
    traits[m.name] = TRAITS[m.name] ?? { skill: between(50, 80), cons: between(0.6, 0.95), cds: between(0.5, 0.95), aware: between(0.55, 0.95) }
    const cds = CLASS_COOLDOWNS[m.className!] ?? []
    talents[m.name] = cds.filter((_, i) => i === 0 || rand() < 0.5).map(c => c.name)
  }

  const reports = [
    { code: 'demoMC1xKz', title: 'Cœur du Magma, full clear', days: 21, eventId: 'demo-mc-1', zone: 'Cœur du Magma', bosses: BOSSES },
    { code: 'demoONY1aB', title: 'Onyxia', days: 10, eventId: 'demo-ony-1', zone: 'Repaire d\'Onyxia', bosses: ['Onyxia'] },
    { code: 'demoMC2pQr', title: 'Cœur du Magma, semaine 2', days: 7, eventId: 'demo-mc-2', zone: 'Cœur du Magma', bosses: BOSSES }
  ]
  for (const rep of reports) {
    const start = daysAgo(rep.days, 20)
    const fights = rep.bosses.map((name, i) => {
      const dur = Math.round(between(name === 'Ragnaros' || name === 'Onyxia' ? 300 : 120, name === 'Ragnaros' || name === 'Onyxia' ? 480 : 330))
      return { id: i + 1, name, kill: !(rep.days === 21 && name === 'Ragnaros'), startTime: i * 15 * 60 * 1000, endTime: i * 15 * 60 * 1000 + dur * 1000 }
    })
    await db.insert(schema.logReports).values({ code: rep.code, title: rep.title, zoneName: rep.zone, startAt: start, endAt: new Date(start.getTime() + 3 * 3600 * 1000), eventId: rep.eventId, raw: { fights } })
    const perfs: Array<typeof schema.playerPerformances.$inferInsert> = []
    for (const f of fights) {
      const durationSec = Math.round((f.endTime - f.startTime) / 1000)
      const avoidList = AVOIDABLE_ABILITIES[f.name] ?? []
      const fightPerfs: typeof perfs = []
      for (const m of participants) {
        const t = traits[m.name]!
        const isHeal = m.role === 'Healer'
        const parse = Math.max(1, Math.min(99, Math.round(t.skill + between(-15, 12) + (rep.days === 7 ? 4 : 0))))
        const amount = isHeal ? Math.round(parse * 4.5 + between(80, 160)) : m.role === 'Tank' ? Math.round(parse * 2 + between(60, 120)) : Math.round(parse * 6 + between(150, 300))

        // Consommables : buffs au pull + potions lancees
        const flask = rand() < t.cons * 0.8
        const auras = [
          flask ? (isHeal ? 'Distilled Wisdom' : 'Flask of the Titans') : null,
          !flask && rand() < t.cons ? (isHeal || m.role === 'Ranged' ? 'Greater Arcane Elixir' : 'Elixir of the Mongoose') : null,
          !flask && rand() < t.cons * 0.9 ? 'Elixir of Fortitude' : null,
          rand() < t.cons + 0.1 ? 'Well Fed' : null
        ].filter((a): a is string => Boolean(a))
        const casts: string[] = []
        if (durationSec >= 90 && m.role !== 'Tank' && rand() < t.cons) casts.push(isHeal || m.role === 'Ranged' ? 'Restore Mana' : 'Mighty Rage')
        if (durationSec >= 240 && rand() < t.cons * 0.7) casts.push(isHeal ? 'Demonic Rune' : 'Healthstone')
        if ((f.name === 'Ragnaros' || f.name === 'Baron Geddon') && rand() < t.cons * 0.8) casts.push('Fire Protection')
        // Cooldowns : chaque talent lance selon la discipline du joueur
        for (const name of talents[m.name] ?? []) {
          const cd = CLASS_COOLDOWNS[m.className!]!.find(c => c.name === name)!.cd
          const possible = Math.max(1, Math.floor(Math.max(0, durationSec - 10) / cd) + 1)
          const n = Math.max(rand() < 0.15 ? 0 : 1, Math.round(possible * Math.min(1, t.cds + between(-0.15, 0.1))))
          for (let i = 0; i < n; i++) casts.push(name)
        }
        const consumables = checkConsumables(auras, casts, rand() < t.cons + 0.05)

        // Morts : les joueurs peu attentifs tombent plus tot, souvent sur la meme mecanique
        const deathEvents: PerfDetails['deathEvents'] = []
        if (rand() < (1 - t.aware) * 0.35) {
          const pct = t.aware < 0.6 ? between(0.1, 0.55) : between(0.45, 0.98)
          const ability = avoidList.length && (t.aware < 0.5 || rand() < 0.5) ? avoidList[0]! : pick(['Melee', 'Lava Burst', 'Fireball', 'Shadow Bolt'])
          deathEvents.push({ atSec: Math.round(pct * durationSec), pct, ability })
        }
        const details: PerfDetails = {
          kill: f.kill, durationSec, consumables,
          flask: consumables.flask || (consumables.battleElixir && consumables.guardianElixir), food: consumables.food,
          cooldowns: cooldownUsage(m.className, casts, durationSec).filter(c => (talents[m.name] ?? []).includes(c.name)),
          deathEvents,
          avoidable: avoidList.length ? { amount: Math.round(2500 * (1.7 - t.aware) * between(0.6, 1.4)), raidMedian: 0, topAbility: pick(avoidList) } : undefined,
          overhealPercent: isHeal ? Math.round(between(15, 30) + (1 - t.skill / 100) * 35) : null
        }
        fightPerfs.push({
          reportCode: rep.code, fightId: f.id, encounterName: f.name, characterName: m.name, className: m.className, specName: m.spec, role: m.role,
          metric: isHeal ? 'hps' : 'dps', amount, parsePercent: parse, ilvlParsePercent: Math.min(99, parse + Math.round(between(0, 10))), deaths: deathEvents.length,
          activePercent: Math.round(isHeal ? between(70, 95) : Math.min(99, t.skill + between(-5, 15))),
          details
        })
      }
      const avoidMedian = median(fightPerfs.map(p => p.details!.avoidable?.amount ?? 0))
      for (const p of fightPerfs) if (p.details!.avoidable) p.details!.avoidable.raidMedian = avoidMedian
      perfs.push(...fightPerfs)
    }
    await db.insert(schema.playerPerformances).values(perfs)
    const advice = generateAdvice(windowsFrom(perfs))
    if (advice.length) await db.insert(schema.performanceAdvice).values(advice.map(a => ({ ...a, reportCode: rep.code, createdAt: start })))
    console.log(`  ${rep.code}: ${perfs.length} perfs, ${advice.length} conseils`)
  }

  console.log('Butin')
  const itemIds: Record<string, number> = {}
  const lootStats: Record<string, ItemStats> = {}
  for (const [name, slot, itemLevel, source, wants] of LOOT) {
    lootStats[name] = statsFor(slot, itemLevel, wants[0]!)
    const [row] = await db.insert(schema.items).values({ name, slot, itemLevel, source, quality: 4, stats: lootStats[name] }).returning({ id: schema.items.id })
    itemIds[name] = row!.id
  }
  // Listes BiS : chaque raider veut les objets de son profil, priorite 1 a 3
  const pastEvents = ['demo-mc-1', 'demo-ony-1', 'demo-mc-2']
  const pastDays = [21, 10, 7]
  let awarded = 0
  for (const m of raiders) {
    const want = wantOf(m)
    if (!want) continue
    const wanted = LOOT.filter(l => l[4].includes(want))
    for (const [name, , , , ] of wanted) {
      const rank = rand() < 0.5 ? 1 : rand() < 0.6 ? 2 : 3
      // Environ un objet sur cinq deja recu lors des raids passes
      const gotIt = rand() < 0.2
      const e = Math.floor(rand() * 3)
      await db.insert(schema.bisEntries).values({ characterId: ids[m.name]!, itemId: itemIds[name]!, rank, obtainedAt: gotIt ? daysAgo(pastDays[e]!, 22) : null, createdAt: daysAgo(28) })
      if (gotIt) {
        await db.insert(schema.lootAwards).values({ itemId: itemIds[name]!, characterId: ids[m.name]!, eventId: pastEvents[e]!, kind: 'bis', awardedBy: 'Belz', awardedAt: daysAgo(pastDays[e]!, 22) })
        const char = await db.query.characters.findFirst({ where: (c, { eq }) => eq(c.id, ids[m.name]!) })
        const [, slot, itemLevel] = LOOT.find(l => l[0] === name)!
        const equipment = equipItem(char!.equipment, { id: itemIds[name]!, name, slot, itemLevel, quality: 4, wowItemId: null, stats: lootStats[name] })
        await db.update(schema.characters).set({ equipment, averageItemLevel: averageItemLevel(equipment) }).where(eq(schema.characters.id, ids[m.name]!))
        awarded++
      }
    }
  }
  console.log(`  ${LOOT.length} objets, ${awarded} attributions`)

  console.log('Termine')
  await client.end()
}

main().catch(async (e) => { console.error(e); await client.end(); process.exit(1) })
