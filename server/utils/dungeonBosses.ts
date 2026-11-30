/**
 * Donjons Classic : nom affiche et boss (noms anglais Wowhead) vers zone.
 * Sert quand la page BiS cite le boss sans sa zone. Les zones vues sur d'autres pages completent cette table.
 */
export const DUNGEON_NAMES: Record<number, string> = {
  209: 'Donjon d\'Ombrecroc', 491: 'Kraal de Tranchebauge', 717: 'La Prison', 718: 'Cavernes des Lamentations', 719: 'Profondeurs de Brassenoire',
  721: 'Gnomeregan', 722: 'Souilles de Tranchebauge', 796: 'Monastère Écarlate', 1176: 'Zul\'Farrak', 1337: 'Uldaman', 1477: 'Temple englouti',
  1581: 'Les Mortemines', 1583: 'Pic Rochenoire', 1584: 'Profondeurs de Rochenoire', 2017: 'Stratholme', 2057: 'Scholomance',
  2100: 'Maraudon', 2437: 'Gouffre de Ragefeu', 2557: 'Hache-Tripes'
}

const BOSSES: Record<number, string[]> = {
  1584: ['High Interrogator Gerstahn', 'Lord Roccor', 'Houndmaster Grebmar', 'Gorosh the Dervish', 'Grizzle', 'Eviscerator', 'Ok\'thor the Breaker', 'Anub\'shiah', 'Hedrum the Creeper',
    'Pyromancer Loregrain', 'Lord Incendius', 'Warder Stilgiss', 'Verek', 'Fineous Darkvire', 'Bael\'Gar', 'General Angerforge', 'Golem Lord Argelmach', 'Hurley Blackbreath',
    'Plugger Spazzring', 'Ribbly Screwspigot', 'Phalanx', 'Ambassador Flamelash', 'Panzor the Invincible', 'Magmus', 'Emperor Dagran Thaurissan', 'Princess Moira Bronzebeard',
    'Gloom\'rel', 'Doom\'rel', 'Watchman Doomgrip', 'Lord Ironhide', 'Shadowforge Flame Keeper'],
  1583: ['Highlord Omokk', 'Shadow Hunter Vosh\'gajin', 'War Master Voone', 'Mother Smolderweb', 'Urok Doomhowl', 'Quartermaster Zigris', 'Halycon', 'Gizrul the Slavener',
    'Overlord Wyrmthalak', 'Spirestone Butcher', 'Spirestone Battle Lord', 'Spirestone Lord Magus', 'Ghok Bashguud', 'Bannok Grimaxe', 'Crystal Fang', 'Burning Felguard',
    'Pyroguard Emberseer', 'Solakar Flamewreath', 'Jed Runewatcher', 'Goraluk Anvilcrack', 'Warchief Rend Blackhand', 'Gyth', 'The Beast', 'General Drakkisath', 'Lord Valthalak'],
  2017: ['Fras Siabi', 'The Unforgiven', 'Timmy the Cruel', 'Malor the Zealous', 'Cannon Master Willey', 'Archivist Galford', 'Balnazzar', 'Grand Crusader Dathrohan',
    'Hearthsinger Forresten', 'Skul', 'Stonespine', 'Postmaster Malown', 'Magistrate Barthilas', 'Nerub\'enkan', 'Baroness Anastari', 'Maleki the Pallid',
    'Ramstein the Gorger', 'Baron Rivendare', 'Black Guard Swordsmith', 'Crimson Hammersmith', 'Sothos', 'Jarien'],
  2057: ['Kirtonos the Herald', 'Jandice Barov', 'Rattlegore', 'Marduk Blackpool', 'Vectus', 'Ras Frostwhisper', 'Instructor Malicia', 'Doctor Theolen Krastinov',
    'Lorekeeper Polkelt', 'The Ravenian', 'Lord Alexei Barov', 'Lady Illucia Barov', 'Darkmaster Gandling', 'Kormok', 'Death Knight Darkreaver'],
  2557: ['Pusillin', 'Zevrim Thornhoof', 'Hydrospawn', 'Lethtendris', 'Alzzin the Wildshaper', 'Isalien', 'Tendris Warpwood', 'Illyanna Ravenoak', 'Magister Kalendris',
    'Immol\'thar', 'Prince Tortheldrin', 'Guard Mol\'dar', 'Stomper Kreeg', 'Guard Fengus', 'Guard Slip\'kik', 'Captain Kromcrush', 'Cho\'Rush the Observer', 'King Gordok',
    'Tsu\'zee', 'Lord Hel\'nurath'],
  2100: ['Noxxion', 'Razorlash', 'Lord Vyletongue', 'Celebras the Cursed', 'Landslide', 'Tinkerer Gizlock', 'Rotgrip', 'Princess Theradras', 'Meshlok the Harvester'],
  1477: ['Shade of Eranikus', 'Avatar of Hakkar', 'Jammal\'an the Prophet', 'Atal\'alarion', 'Dreamscythe', 'Weaver', 'Hazzas', 'Morphaz', 'Ogom the Wretched'],
  1176: ['Chief Ukorz Sandscalp', 'Gahz\'rilla', 'Witch Doctor Zum\'rah', 'Antu\'sul', 'Hydromancer Velratha', 'Shadowpriest Sezz\'ziz', 'Theka the Martyr', 'Sergeant Bly', 'Ruuzlu', 'Nekrum Gutchewer'],
  1337: ['Archaedas', 'Ironaya', 'Galgann Firehammer', 'Grimlok', 'Obsidian Sentinel', 'Ancient Stone Keeper', 'Revelosh', 'Baelog']
}

/** Nom de boss (minuscules) vers zone de donjon. */
export const BOSS_ZONES: Record<string, number> = Object.fromEntries(
  Object.entries(BOSSES).flatMap(([zone, names]) => names.map(n => [n.toLowerCase(), Number(zone)]))
)
