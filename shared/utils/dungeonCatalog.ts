/**
 * Donjons a 5 de Forever (guide Wowhead « Dungeons Overview for Forever », patch 1.60.1, mis a jour le 26/11/2026) :
 * niveaux Forever, lieu et boss. Nombre de boss des donjons Classic et durees : estimations.
 * Les donjons nouveaux ont leur zone Wowhead (16xxx) ; leurs boss viennent du guide et des pages de zone.
 */
export interface DungeonInfo {
  zoneId: number
  /** Autres ids Wowhead de la meme instance */
  aliases?: number[]
  name: string
  minLevel: number
  maxLevel: number
  location: string
  /** Duree estimee d'un tour complet en minutes, groupe au niveau */
  minutes: number
  bosses: number
  /** Ailes, cle, taille de groupe... */
  wings?: string
  /** Nouveau dans Forever (absent de Classic) */
  isNew?: boolean
}

export const DUNGEON_CATALOG: DungeonInfo[] = [
  { zoneId: 16919, name: 'La Salle des Thanes', minLevel: 13, maxLevel: 18, location: 'Forgefer (sous la ville)', minutes: 45, bosses: 4, isNew: true },
  { zoneId: 2437, name: 'Gouffre de Ragefeu', minLevel: 13, maxLevel: 18, location: 'Orgrimmar (Faille de l\'Ombre)', minutes: 25, bosses: 4 },
  { zoneId: 16611, name: 'Ruines de Lordaeron', minLevel: 15, maxLevel: 20, location: 'Clairières de Tirisfal (au-dessus de Fossoyeuse)', minutes: 60, bosses: 6, isNew: true },
  { zoneId: 718, name: 'Cavernes des Lamentations', minLevel: 15, maxLevel: 25, location: 'Les Tarides', minutes: 60, bosses: 8 },
  { zoneId: 1581, name: 'Les Mortemines', minLevel: 18, maxLevel: 23, location: 'Marche de l\'Ouest (Ruisselune)', minutes: 60, bosses: 6 },
  { zoneId: 209, name: 'Donjon d\'Ombrecroc', minLevel: 22, maxLevel: 30, location: 'Forêt des Pins-Argentés', minutes: 50, bosses: 8 },
  { zoneId: 717, name: 'La Prison', minLevel: 22, maxLevel: 30, location: 'Hurlevent (quartier des canaux)', minutes: 35, bosses: 5 },
  { zoneId: 16732, name: 'Excavations : les Paluns', minLevel: 24, maxLevel: 29, location: 'Les Paluns (site de fouilles de Whelgar)', minutes: 40, bosses: 3, isNew: true },
  { zoneId: 719, name: 'Profondeurs de Brassenoire', minLevel: 24, maxLevel: 32, location: 'Orneval (rivage de Zoram)', minutes: 60, bosses: 8 },
  { zoneId: 16544, aliases: [16560], name: 'Cité de Dalaran', minLevel: 28, maxLevel: 33, location: 'Montagnes d\'Alterac', minutes: 75, bosses: 8, isNew: true },
  { zoneId: 796, name: 'Monastère Écarlate', minLevel: 28, maxLevel: 45, location: 'Clairières de Tirisfal', minutes: 120, bosses: 9, wings: '4 ailes : Cimetière 28-38, Bibliothèque 29-39, Armurerie 32-42, Cathédrale 35-45' },
  { zoneId: 721, name: 'Gnomeregan', minLevel: 29, maxLevel: 38, location: 'Dun Morogh', minutes: 75, bosses: 5 },
  { zoneId: 491, name: 'Kraal de Tranchebauge', minLevel: 30, maxLevel: 40, location: 'Les Tarides (sud)', minutes: 45, bosses: 5 },
  { zoneId: 16550, name: 'La Cité submergée', minLevel: 35, maxLevel: 40, location: 'Strangleronce (entrée sous l\'eau, au large)', minutes: 60, bosses: 6, isNew: true },
  { zoneId: 722, name: 'Souilles de Tranchebauge', minLevel: 37, maxLevel: 46, location: 'Les Tarides (extrême sud)', minutes: 45, bosses: 4 },
  { zoneId: 16842, name: 'Bastion Krol\'dok', minLevel: 40, maxLevel: 45, location: 'Riverglades (collines, côte est des Royaumes de l\'Est)', minutes: 60, bosses: 6, isNew: true },
  { zoneId: 1337, name: 'Uldaman', minLevel: 42, maxLevel: 52, location: 'Terres ingrates', minutes: 75, bosses: 8 },
  { zoneId: 1176, name: 'Zul\'Farrak', minLevel: 44, maxLevel: 54, location: 'Tanaris', minutes: 60, bosses: 8 },
  { zoneId: 2100, name: 'Maraudon', minLevel: 45, maxLevel: 57, location: 'Désolace', minutes: 90, bosses: 8, wings: 'Grotte violette 45-53, Caverne orange 45-53, Chutes de Chanteterre 48-57' },
  { zoneId: 16620, name: 'Prison d\'Alcaz', minLevel: 48, maxLevel: 53, location: 'Marécage d\'Âprefange (île d\'Alcaz, nord-est)', minutes: 60, bosses: 6, isNew: true },
  { zoneId: 1477, name: 'Temple d\'Atal\'Hakkar', minLevel: 50, maxLevel: 60, location: 'Marais des Chagrins', minutes: 75, bosses: 8 },
  { zoneId: 1584, name: 'Profondeurs de Rochenoire', minLevel: 52, maxLevel: 60, location: 'Gorge des Vents brûlants (mont Rochenoire)', minutes: 150, bosses: 20, wings: 'souvent en plusieurs sorties (prison, Thaurissan), groupe de 5 maximum' },
  { zoneId: 16554, name: 'Repaire des Noiregueules', minLevel: 55, maxLevel: 60, location: 'Azshara (derrière les portes des Furbolgs, au nord)', minutes: 75, bosses: 7, isNew: true },
  { zoneId: 1583, name: 'Pic Rochenoire', minLevel: 55, maxLevel: 60, location: 'Gorge des Vents brûlants (mont Rochenoire)', minutes: 150, bosses: 15, wings: 'bas 55-60 (5 joueurs), haut 58-60 (10 joueurs, Sceau d\'ascension)' },
  { zoneId: 16667, name: 'La Terrasse du Façonneur', minLevel: 58, maxLevel: 60, location: 'Cratère d\'Un\'Goro (près du Refuge des Marshal)', minutes: 60, bosses: 6, isNew: true },
  { zoneId: 2557, name: 'Hache-tripes', minLevel: 58, maxLevel: 60, location: 'Feralas', minutes: 120, bosses: 16, wings: '3 ailes (Est, Ouest, Nord), Clé en croissant pour Ouest et Nord' },
  { zoneId: 2057, name: 'Scholomance', minLevel: 58, maxLevel: 60, location: 'Maleterres de l\'Ouest (sous Caer Darrow)', minutes: 90, bosses: 13, wings: 'groupe de 5 maximum' },
  { zoneId: 2017, name: 'Stratholme', minLevel: 58, maxLevel: 60, location: 'Maleterres de l\'Est', minutes: 90, bosses: 15, wings: '2 côtés (écarlate, mort-vivant), 45 min chacun, groupe de 5 maximum' }
]

export const DUNGEON_BY_ZONE: Record<number, DungeonInfo> = Object.fromEntries(
  DUNGEON_CATALOG.flatMap(d => [d.zoneId, ...(d.aliases ?? [])].map(id => [id, d]))
)
export const isDungeonZone = (zoneId: number | null | undefined) => zoneId != null && zoneId in DUNGEON_BY_ZONE

/** Tranches de niveau du guide Wowhead Forever (par niveau minimum conseille). */
export const DUNGEON_BANDS = [
  { label: 'Niveaux 10 à 20', max: 19 },
  { label: 'Niveaux 20 à 30', max: 29 },
  { label: 'Niveaux 30 à 40', max: 39 },
  { label: 'Niveaux 40 à 50', max: 49 },
  { label: 'Niveaux 50 à 60', max: 60 }
]

/** « 1 h 30 », « 45 min » */
export function dungeonDuration(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`
}
