/**
 * Genere le pack d'icones de l'addon Plume : une icone peinte par sort de chasseur.
 * Silhouettes : game-icons.net (CC BY 3.0, deja en devDependency via @iconify-json/game-icons), posees sur un fond
 * peint par ecole (degrade, grain, vignette). Rendu par Chrome headless (aucune dependance en plus), puis ecrit en TGA
 * 32 bits 64x64, le format que le jeu lit dans un addon.
 *
 * Usage : bun scripts/hunter-icons.ts
 * Sorties : addon/Plume/Icons/*.tga, addon/Plume/Data.lua, addon/Plume/apercu.html
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import gameIcons from '@iconify-json/game-icons/icons.json'

const OUT = join(import.meta.dir, '..', 'addon', 'Plume')
const SIZE = 64

// Palettes par ecole : fond clair au centre, fond, bord sombre, silhouette (haut, bas), halo
type Palette = { bgL: string, bg: string, bgD: string, fgL: string, fg: string, glow: string }
const P: Record<string, Palette> = {
  tir: { bgL: '#a8743a', bg: '#5a3418', bgD: '#1e0f06', fgL: '#fff3d6', fg: '#d9a95c', glow: '#ffd27a' },
  arcane: { bgL: '#8a5ad6', bg: '#3c1f6e', bgD: '#120626', fgL: '#f4e8ff', fg: '#c79bff', glow: '#d7a8ff' },
  poison: { bgL: '#6f9a2e', bg: '#2f4a12', bgD: '#0d1805', fgL: '#f4ffd0', fg: '#b6e05a', glow: '#c8ff6a' },
  viper: { bgL: '#2f8f92', bg: '#124448', bgD: '#041618', fgL: '#e2fffb', fg: '#6fe0d4', glow: '#7ff5ff' },
  sang: { bgL: '#b8402e', bg: '#5e1610', bgD: '#1e0504', fgL: '#ffe6d6', fg: '#ff8a5c', glow: '#ff6a3a' },
  feu: { bgL: '#e0782a', bg: '#7a2a0c', bgD: '#240802', fgL: '#fff6c8', fg: '#ffb43a', glow: '#ffcf4a' },
  givre: { bgL: '#5aa0d8', bg: '#1c4a7a', bgD: '#06162a', fgL: '#ffffff', fg: '#a8dcff', glow: '#bfe8ff' },
  aspect: { bgL: '#4f9a6a', bg: '#1d4a30', bgD: '#06180e', fgL: '#f2fff0', fg: '#9be0a8', glow: '#b8ffc0' },
  bete: { bgL: '#a0623a', bg: '#4e2a14', bgD: '#180a04', fgL: '#ffeedd', fg: '#e8a56c', glow: '#ffb070' },
  acier: { bgL: '#6c7a8c', bg: '#2c3440', bgD: '#0c1016', fgL: '#ffffff', fg: '#b9c6d6', glow: '#d6e4ff' },
  piste: { bgL: '#9c8a5c', bg: '#4a3f24', bgD: '#16120a', fgL: '#fff8e2', fg: '#e0cb92', glow: '#ffe9a8' },
  or: { bgL: '#c89a2c', bg: '#6a4a0c', bgD: '#201404', fgL: '#fffbe0', fg: '#ffd75a', glow: '#ffe680' }
}

// id = rang 1 du sort (le nom localise sert ensuite pour tous les rangs), fichier, silhouette, palette, badge eventuel
// id : sort (rang 1) ; token : ordre de la barre du familier (PET_ACTION_ATTACK...), sans id de sort
// names : noms exacts du sort quand on n'a pas d'id fiable (sort ou monture propre a Forever)
type Spell = { id?: number, token?: string, names?: string[], alias?: string[], file: string, label: string, glyph: string, pal: keyof typeof P, badge?: string }
const SPELLS: Spell[] = [
  // Tirs
  { id: 75, file: 'tir-automatique', label: 'Tir automatique', glyph: 'pocket-bow', pal: 'tir' },
  { id: 3044, file: 'tir-des-arcanes', label: 'Tir des arcanes', glyph: 'energy-arrow', pal: 'arcane' },
  { id: 19434, file: 'visee', label: 'Visée', glyph: 'crosshair-arrow', pal: 'sang' },
  { id: 34120, names: ['Tir assuré'], file: 'tir-assure', label: 'Tir assuré', glyph: 'heavy-arrow', pal: 'acier' },
  { id: 2643, file: 'fleches-multiples', label: 'Flèches multiples', glyph: 'imbricated-arrows', pal: 'tir' },
  { id: 1510, file: 'salve', label: 'Salve', glyph: 'arrow-cluster', pal: 'arcane' },
  { id: 5116, file: 'trait-de-choc', label: 'Trait de choc', glyph: 'broadhead-arrow', pal: 'givre' },
  { id: 19503, file: 'fleche-de-dispersion', label: 'Flèche de dispersion', glyph: 'interleaved-arrows', pal: 'acier' },
  { id: 34490, names: ['Tir bâillonnant'], file: 'tir-baillonnant', label: 'Tir bâillonnant', glyph: 'silenced', pal: 'arcane' },
  { id: 19801, file: 'tir-tranquillisant', label: 'Tir tranquillisant', glyph: 'chemical-arrow', pal: 'poison' },
  { id: 20736, file: 'tir-provocateur', label: 'Tir provocateur', glyph: 'angry-eyes', pal: 'sang' },
  { id: 3045, file: 'tir-rapide', label: 'Tir rapide', glyph: 'fast-arrow', pal: 'feu' },
  { id: 19506, file: 'aura-de-precision', label: 'Aura de précision', glyph: 'bullseye', pal: 'or' },
  { id: 1130, file: 'marque-du-chasseur', label: 'Marque du chasseur', glyph: 'targeted', pal: 'sang' },
  { id: 1543, file: 'fusee-eclairante', label: 'Fusée éclairante', glyph: 'cross-flare', pal: 'feu' },
  { id: 34477, names: ['Détournement'], file: 'detournement', label: 'Détournement', glyph: 'branch-arrow', pal: 'arcane' },
  { id: 1293527, file: 'invocation-de-faucon', label: 'Invocation de faucon', glyph: 'eagle-emblem', pal: 'arcane' }, // sort propre a Forever, id du rang 4
  // Piqures
  { id: 1978, file: 'morsure-de-serpent', label: 'Morsure de serpent', glyph: 'sand-snake', pal: 'poison' },
  { id: 3043, file: 'piqure-de-scorpide', label: 'Piqûre de scorpide', glyph: 'scorpion-tail', pal: 'poison' },
  { id: 3034, file: 'morsure-de-vipere', label: 'Morsure de vipère', glyph: 'snake-tongue', pal: 'viper' },
  { id: 19386, names: ['Piqûre de wyverne'], file: 'piqure-de-wyverne', label: 'Piqûre de wyverne', glyph: 'wyvern', pal: 'arcane' },
  // Aspects
  { id: 13165, names: ['Aspect du faucon'], file: 'aspect-du-faucon', label: 'Aspect du faucon', glyph: 'eagle-head', pal: 'feu' },
  { id: 13163, file: 'aspect-du-singe', label: 'Aspect du singe', glyph: 'monkey', pal: 'aspect' },
  { id: 5118, file: 'aspect-du-guepard', label: 'Aspect du guépard', glyph: 'saber-toothed-cat-head', pal: 'or' },
  { id: 13159, file: 'aspect-de-la-meute', label: 'Aspect de la meute', glyph: 'wolf-head', pal: 'acier' },
  { id: 34074, file: 'aspect-de-la-vipere', label: 'Aspect de la vipère', glyph: 'rattlesnake', pal: 'viper' },
  { id: 13161, file: 'aspect-de-la-bete', label: 'Aspect de la bête', glyph: 'bear-head', pal: 'bete' },
  { id: 20043, file: 'aspect-de-la-nature', label: 'Aspect de la nature', glyph: 'wolf-howl', pal: 'aspect' },
  // Pieges
  { id: 1499, file: 'piege-givrant', label: 'Piège givrant', glyph: 'frozen-body', pal: 'givre', badge: 'wolf-trap' },
  { id: 13809, file: 'piege-de-givre', label: 'Piège de givre', glyph: 'snowflake-2', pal: 'givre', badge: 'wolf-trap' },
  { id: 13795, file: 'piege-dimmolation', label: "Piège d'immolation", glyph: 'flame', pal: 'feu', badge: 'wolf-trap' },
  { id: 13813, file: 'piege-explosif', label: 'Piège explosif', glyph: 'bright-explosion', pal: 'feu', badge: 'wolf-trap' },
  { id: 34600, names: ['Piège à serpents'], file: 'piege-a-serpents', label: 'Piège à serpents', glyph: 'snake-jar', pal: 'poison', badge: 'wolf-trap' },
  // Melee et survie
  { id: 2973, file: 'attaque-du-raptor', label: 'Attaque du raptor', glyph: 'claw-slashes', pal: 'sang' },
  { id: 1495, file: 'morsure-de-la-mangouste', label: 'Morsure de la mangouste', glyph: 'fangs', pal: 'bete' },
  { id: 2974, file: 'coupure-d-ailes', label: "Coupure d'ailes", glyph: 'feathered-wing', pal: 'acier' },
  { id: 19306, file: 'contre-attaque', label: 'Contre-attaque', glyph: 'shield-reflect', pal: 'sang' },
  { id: 781, file: 'desengagement', label: 'Désengagement', glyph: 'dodge', pal: 'aspect' },
  { id: 19263, file: 'dissuasion', label: 'Dissuasion', glyph: 'arrows-shield', pal: 'acier' },
  { id: 5384, file: 'feindre-la-mort', label: 'Feindre la mort', glyph: 'tombstone', pal: 'acier' },
  { id: 23989, file: 'promptitude', label: 'Promptitude', glyph: 'hunting-horn', pal: 'or' },
  // Familier et betes
  { id: 883, file: 'appel-du-familier', label: 'Appel du familier', glyph: 'whistle', pal: 'bete' },
  { id: 2641, file: 'renvoyer-le-familier', label: 'Renvoyer le familier', glyph: 'paw-print', pal: 'acier' },
  { id: 982, file: 'ressusciter-le-familier', label: 'Ressusciter le familier', glyph: 'paw', pal: 'or' },
  { id: 136, file: 'guerison-du-familier', label: 'Guérison du familier', glyph: 'paw-heart', pal: 'aspect' },
  { id: 6991, file: 'nourrir-le-familier', label: 'Nourrir le familier', glyph: 'meat', pal: 'bete' },
  { id: 19574, file: 'courroux-bestial', label: 'Courroux bestial', glyph: 'beast-eye', pal: 'sang' },
  { id: 19577, file: 'intimidation', label: 'Intimidation', glyph: 'direwolf', pal: 'bete' },
  { id: 34026, names: ['Ordre de tuer'], file: 'ordre-de-tuer', label: 'Ordre de tuer', glyph: 'bestial-fangs', pal: 'sang' },
  { id: 1515, file: 'apprivoiser-une-bete', label: 'Apprivoiser une bête', glyph: 'boar', pal: 'bete' },
  { id: 1462, file: 'connaissance-des-betes', label: 'Connaissance des bêtes', glyph: 'owl', pal: 'piste' },
  { id: 1002, file: 'oeil-de-la-bete', label: 'Œil de la bête', glyph: 'raven', pal: 'arcane' },
  { id: 1513, file: 'effrayer-une-bete', label: 'Effrayer une bête', glyph: 'boar-tusks', pal: 'acier' },
  // Barre du familier : ordres et techniques du familier
  { token: 'PET_ACTION_ATTACK', file: 'familier-attaque', label: 'Attaque (familier)', glyph: 'lion', pal: 'sang' },
  { token: 'PET_ACTION_FOLLOW', file: 'familier-suivre', label: 'Suis (familier)', glyph: 'paw-print', pal: 'piste' },
  { token: 'PET_ACTION_WAIT', file: 'familier-reste', label: 'Reste (familier)', glyph: 'sitting-dog', pal: 'or' },
  { token: 'PET_MODE_DEFENSIVE', alias: ['PET_MODE_DEFENSIVEASSIST'], file: 'familier-defensif', label: 'Défensif (familier)', glyph: 'round-shield', pal: 'acier' },
  { token: 'PET_MODE_PASSIVE', file: 'familier-passif', label: 'Passif (familier)', glyph: 'night-sleep', pal: 'aspect' },
  { token: 'PET_MODE_ASSIST', file: 'familier-aide', label: 'Aide (familier, clients récents)', glyph: 'bow-arrow', pal: 'tir' },
  { token: 'PET_MODE_AGGRESSIVE', file: 'familier-agressif', label: 'Agressif (familier)', glyph: 'bestial-fangs', pal: 'sang' },
  { id: 2649, file: 'grondement', label: 'Grondement', glyph: 'wolf-howl', pal: 'or' },
  { id: 17253, file: 'morsure', label: 'Morsure', glyph: 'fangs', pal: 'bete' },
  { id: 16827, file: 'griffe', label: 'Griffe', glyph: 'claw-slashes', pal: 'or' },
  { id: 23099, file: 'celerite', label: 'Célérité', glyph: 'run', pal: 'aspect' },
  // Race et montures
  { id: 20580, file: 'camouflage-dans-l-ombre', label: "Camouflage dans l'ombre", glyph: 'hood', pal: 'arcane' },
  { names: ["Sabre-de-l'aube rayé", "Sabre-de-l’aube rayé", "Invocation de Sabre-de-l'aube rayé"], file: 'sabre-de-l-aube-raye', label: "Sabre-de-l'aube rayé (monture)", glyph: 'saber-toothed-cat-head', pal: 'or' },
  // Pistage
  { id: 1494, file: 'pistage-betes', label: 'Pistage des bêtes', glyph: 'paw-print', pal: 'piste', badge: 'footprint' },
  { id: 19883, file: 'pistage-humanoides', label: 'Pistage des humanoïdes', glyph: 'human-target', pal: 'piste', badge: 'footprint' },
  { id: 19884, file: 'pistage-morts-vivants', label: 'Pistage des morts-vivants', glyph: 'shambling-zombie', pal: 'piste', badge: 'footprint' },
  { id: 19885, file: 'pistage-camoufles', label: 'Pistage des camouflés', glyph: 'semi-closed-eye', pal: 'piste', badge: 'footprint' },
  { id: 19880, file: 'pistage-elementaires', label: 'Pistage des élémentaires', glyph: 'ice-golem', pal: 'piste', badge: 'footprint' },
  { id: 19878, file: 'pistage-demons', label: 'Pistage des démons', glyph: 'horned-skull', pal: 'piste', badge: 'footprint' },
  { id: 19882, file: 'pistage-geants', label: 'Pistage des géants', glyph: 'giant', pal: 'piste', badge: 'footprint' },
  { id: 19879, file: 'pistage-draconiens', label: 'Pistage des draconiens', glyph: 'dragon-head', pal: 'piste', badge: 'footprint' },
  // Paladin : sceaux et jugements
  { id: 20271, file: 'jugement', label: 'Jugement', glyph: 'gavel', pal: 'or' },
  { id: 1310994, file: 'jugement-rapide', label: 'Jugement rapide', glyph: 'lightning-arc', pal: 'or' }, // talent propre a Forever
  { id: 21084, file: 'sceau-de-piete', label: 'Sceau de piété', glyph: 'broadsword', pal: 'or' },
  { id: 21082, file: 'sceau-du-croise', label: 'Sceau du Croisé', glyph: 'wingfoot', pal: 'or' },
  { id: 20164, file: 'sceau-de-justice', label: 'Sceau de justice', glyph: 'scales', pal: 'or' },
  { id: 20165, file: 'sceau-de-lumiere', label: 'Sceau de lumière', glyph: 'sun', pal: 'or' },
  { id: 20166, file: 'sceau-de-sagesse', label: 'Sceau de sagesse', glyph: 'spell-book', pal: 'or' },
  { id: 20375, file: 'sceau-d-autorite', label: "Sceau d'autorité", glyph: 'crown', pal: 'or' },
  { id: 20423, file: 'sceau-de-fureur', label: 'Sceau de fureur', glyph: 'checked-shield', pal: 'or' }, // sceau propre a Forever
  // Paladin : benedictions (les superieures ont trois rayons sous le dessin)
  { id: 19740, file: 'benediction-de-puissance', label: 'Bénédiction de puissance', glyph: 'fist', pal: 'or' },
  { id: 25782, file: 'benediction-de-puissance-superieure', label: 'Bénédiction de puissance supérieure', glyph: 'fist', pal: 'or' },
  { id: 20217, file: 'benediction-des-rois', label: 'Bénédiction des rois', glyph: 'fleur-de-lys', pal: 'or' },
  { id: 25898, file: 'benediction-des-rois-superieure', label: 'Bénédiction des rois supérieure', glyph: 'fleur-de-lys', pal: 'or' },
  { id: 19742, file: 'benediction-de-sagesse', label: 'Bénédiction de sagesse', glyph: 'holy-grail', pal: 'or' },
  { id: 25894, file: 'benediction-de-sagesse-superieure', label: 'Bénédiction de sagesse supérieure', glyph: 'holy-grail', pal: 'or' },
  { id: 1022, file: 'benediction-de-protection', label: 'Bénédiction de protection', glyph: 'visored-helm', pal: 'or' },
  { id: 1044, file: 'benediction-de-liberte', label: 'Bénédiction de liberté', glyph: 'breaking-chain', pal: 'or' },
  // Paladin : auras
  { id: 465, file: 'aura-de-devotion', label: 'Aura de dévotion', glyph: 'breastplate', pal: 'or' },
  { id: 7294, file: 'aura-de-vindicte', label: 'Aura de vindicte', glyph: 'thorny-vine', pal: 'or' },
  { id: 19746, file: 'aura-de-concentration', label: 'Aura de concentration', glyph: 'crystal-eye', pal: 'or' },
  { id: 20218, file: 'aura-de-saintete', label: 'Aura de sainteté', glyph: 'sun-radiations', pal: 'or' },
  { id: 19876, file: 'aura-de-resistance-a-l-ombre', label: "Aura de résistance à l'Ombre", glyph: 'moon', pal: 'or' },
  { id: 19891, file: 'aura-de-resistance-au-feu', label: 'Aura de résistance au Feu', glyph: 'fire-shield', pal: 'or' },
  { id: 19888, file: 'aura-de-resistance-au-givre', label: 'Aura de résistance au Givre', glyph: 'ice-shield', pal: 'or' },
  // Paladin : soins et protection (le client ecrit parfois les noms sans accent initial : on donne les deux)
  { id: 635, file: 'lumiere-sacree', label: 'Lumière sacrée', glyph: 'holy-symbol', pal: 'or' },
  { id: 19750, names: ['Éclair lumineux', 'Eclair lumineux'], file: 'eclair-lumineux', label: 'Éclair lumineux', glyph: 'sparkles', pal: 'or' },
  { id: 20473, file: 'horion-sacre', label: 'Horion sacré', glyph: 'sparkles', pal: 'or' },
  { id: 1310911, file: 'vigile-de-lumiere', label: 'Vigile de Lumière', glyph: 'lantern', pal: 'or' }, // talent propre a Forever
  { id: 1328548, file: 'serment-de-lumiere', label: 'Serment de lumière', glyph: 'linked-rings', pal: 'or' }, // talent propre a Forever
  { id: 20216, file: 'faveur-divine', label: 'Faveur divine', glyph: 'feather', pal: 'or' },
  { id: 633, file: 'imposition-des-mains', label: 'Imposition des mains', glyph: 'healing', pal: 'or' },
  { id: 498, file: 'protection-divine', label: 'Protection divine', glyph: 'cape', pal: 'or' },
  { id: 642, file: 'bouclier-divin', label: 'Bouclier divin', glyph: 'bubble-field', pal: 'or' },
  { id: 1311015, file: 'rempart-de-templier', label: 'Rempart de templier', glyph: 'castle', pal: 'or' }, // talent propre a Forever
  { id: 19752, file: 'intervention-divine', label: 'Intervention divine', glyph: 'angel-wings', pal: 'or' },
  { id: 1152, file: 'purification', label: 'Purification', glyph: 'water-drop', pal: 'or' },
  { id: 4987, names: ['Épuration', 'Epuration'], file: 'epuration', label: 'Épuration', glyph: 'divided-spiral', pal: 'or' },
  { id: 7328, file: 'redemption', label: 'Rédemption', glyph: 'angel-outfit', pal: 'or' },
  { id: 1310897, file: 'voix-de-la-verite', label: 'Voix de la vérité', glyph: 'ringing-bell', pal: 'or' }, // sort propre a Forever
  // Paladin : combat
  { id: 10333, file: 'frappe-sacree', label: 'Frappe sacrée', glyph: 'sword-brandish', pal: 'or' }, // sort propre a Forever
  { id: 1311087, file: 'sentence-sacree', label: 'Sentence sacrée', glyph: 'winged-sword', pal: 'or' }, // talent propre a Forever
  { id: 1310735, file: 'courroux-descelle', label: 'Courroux descellé', glyph: 'wax-seal', pal: 'or' }, // talent propre a Forever
  { id: 20925, file: 'bouclier-sacre', label: 'Bouclier sacré', glyph: 'round-shield', pal: 'or' },
  { id: 1328544, file: 'serment-du-bouclier', label: 'Serment du bouclier', glyph: 'cracked-shield', pal: 'or' }, // talent propre a Forever (passif)
  { id: 26573, file: 'consecration', label: 'Consécration', glyph: 'sundial', pal: 'or' },
  { id: 879, file: 'exorcisme', label: 'Exorcisme', glyph: 'skull-crack', pal: 'or' },
  { id: 2812, file: 'colere-divine', label: 'Colère divine', glyph: 'sun-radiations', pal: 'or' },
  { id: 853, file: 'marteau-de-la-justice', label: 'Marteau de la justice', glyph: 'gavel', pal: 'or' },
  { id: 24275, file: 'marteau-de-courroux', label: 'Marteau de courroux', glyph: 'thor-hammer', pal: 'or' },
  { id: 20066, file: 'repentir', label: 'Repentir', glyph: 'prayer', pal: 'or' },
  { id: 25780, file: 'fureur-vertueuse', label: 'Fureur vertueuse', glyph: 'fire-punch', pal: 'or' },
  // Paladin : utilitaires et montures (les montures aussi par leur nom, posees depuis le journal des montures)
  { id: 2878, file: 'renvoi-des-morts-vivants', label: 'Renvoi des morts-vivants', glyph: 'divert', pal: 'or' },
  { id: 5502, file: 'detection-des-morts-vivants', label: 'Détection des morts-vivants', glyph: 'crosshair', pal: 'or' },
  { id: 13819, names: ["Invocation d'un cheval de guerre", 'Invocation d’un cheval de guerre', 'Cheval de guerre'], file: 'cheval-de-guerre', label: 'Invocation d\'un cheval de guerre', glyph: 'horse-head', pal: 'or' },
  { id: 23214, names: ['Invocation de destrier', 'Destrier'], file: 'destrier', label: 'Invocation de destrier', glyph: 'horse-head', pal: 'or' }
]

const icons = (gameIcons as { icons: Record<string, { body: string }> }).icons
function glyph(name: string) {
  const g = icons[name]
  if (!g) throw new Error(`Silhouette inconnue : ${name}`)
  return g.body
}

function svgFor(s: Spell, seed: number) {
  const c = P[s.pal]!
  const body = glyph(s.glyph)
  const fg = body.replaceAll('currentColor', 'url(#fg)')
  const halo = body.replaceAll('currentColor', c.glow)
  const scale = s.badge ? 0.7 : 0.78
  const off = (512 - 512 * scale) / 2
  const dy = s.badge ? -22 : 0
  const badge = s.badge
    ? `<g transform="translate(318 318) scale(.33)"><circle cx="256" cy="256" r="250" fill="${c.bgD}" stroke="${c.fg}" stroke-width="22"/>`
      + `<g transform="translate(72 72) scale(.72)">${glyph(s.badge).replaceAll('currentColor', c.fgL)}</g></g>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${SIZE}" height="${SIZE}">
<defs>
  <radialGradient id="bg" cx="46%" cy="38%" r="75%"><stop offset="0" stop-color="${c.bgL}"/><stop offset=".55" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bgD}"/></radialGradient>
  <linearGradient id="fg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${c.fgL}"/><stop offset="1" stop-color="${c.fg}"/></linearGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="4" seed="${seed}"/>
    <feColorMatrix values="0 0 0 0 1  0 0 0 0 .92  0 0 0 0 .8  0 0 0 -1.6 1.05"/></filter>
  <filter id="grain2" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="${seed + 7}"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.2"/></filter>
  <filter id="halo" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="20"/></filter>
  <filter id="ombre" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="6" dy="12" stdDeviation="8" flood-color="#000" flood-opacity=".85"/></filter>
  <radialGradient id="vignette" cx="50%" cy="50%" r="72%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
</defs>
<rect width="512" height="512" fill="url(#bg)"/>
<rect width="512" height="512" filter="url(#grain)" opacity=".35"/>
<rect width="512" height="512" filter="url(#grain2)" opacity=".3"/>
<g transform="translate(${off} ${off + dy}) scale(${scale})">
  <g filter="url(#halo)" opacity=".75">${halo}</g>
  <g filter="url(#ombre)" stroke="${c.bgD}" stroke-width="14" stroke-linejoin="round" paint-order="stroke">${fg}</g>
</g>
${badge}
<rect width="512" height="512" fill="url(#vignette)"/>
<rect x="10" y="10" width="492" height="492" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="6"/>
<rect x="4" y="4" width="504" height="504" fill="none" stroke="#000" stroke-opacity=".8" stroke-width="10"/>
</svg>`
}

// Rendu : une page qui dessine chaque SVG dans un canevas et ecrit les pixels en base64, lue par --dump-dom
const svgs = SPELLS.map((s, i) => svgFor(s, 11 + i * 3))
const work = join(tmpdir(), `chasseur-icones-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'rendu.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const svgs = ${JSON.stringify(svgs)};
const load = s => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))) });
(async () => {
  const out = [];
  for (const s of svgs) {
    const img = await load(s);
    const c = document.createElement('canvas'); c.width = c.height = ${SIZE};
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, ${SIZE}, ${SIZE});
    const d = x.getImageData(0, 0, ${SIZE}, ${SIZE}).data;
    let b = ''; for (let k = 0; k < d.length; k += 8192) b += String.fromCharCode.apply(null, d.subarray(k, k + 8192));
    out.push(btoa(b));
  }
  document.getElementById('o').textContent = JSON.stringify(out);
})().catch(e => { document.getElementById('o').textContent = 'ERREUR ' + e });
</script></body></html>`)

const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
]
const browser = browsers.find(existsSync)
if (!browser) throw new Error('Chrome ou Edge introuvable pour le rendu')
const run = Bun.spawnSync([browser, '--headless=new', '--disable-gpu', '--virtual-time-budget=30000', '--dump-dom', pathToFileURL(page).href])
const dom = run.stdout.toString()
const m = dom.match(/<pre id="o">([^<]*)<\/pre>/)
if (!m || !m[1]!.startsWith('[')) throw new Error(`Rendu echoue : ${m?.[1]?.slice(0, 200) ?? dom.slice(0, 200)}`)
const pixels: string[] = JSON.parse(m[1]!)
rmSync(work, { recursive: true, force: true })

// TGA non compresse, 32 bits BGRA, origine en haut a gauche
function tga(rgba: Buffer) {
  const h = Buffer.alloc(18)
  h[2] = 2; h.writeUInt16LE(SIZE, 12); h.writeUInt16LE(SIZE, 14); h[16] = 32; h[17] = 0x28
  const px = Buffer.alloc(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = rgba[i + 3]! }
  return Buffer.concat([h, px])
}
// Les icones peintes a la main (decoupees par hunter-icons-slice.ts, notees dans perso.json) ne sont jamais ecrasees
const persoPath = join(OUT, 'perso.json')
const perso: Record<string, string> = existsSync(persoPath) ? JSON.parse(readFileSync(persoPath, 'utf8')) : {}
mkdirSync(join(OUT, 'Icons'), { recursive: true })
SPELLS.forEach((s, i) => {
  if (!perso[s.file]) writeFileSync(join(OUT, 'Icons', `${s.file}.tga`), tga(Buffer.from(pixels[i]!, 'base64')))
})

// Table des sorts pour l'addon
const lua = [
  '-- Genere par scripts/hunter-icons.ts : ne pas modifier a la main.',
  '-- Id du rang 1 de chaque sort -> fichier dans Icons\\ (le nom localise du sort couvre ensuite tous ses rangs).',
  'local _, ns = ...',
  'ns.SPELLS = {',
  ...SPELLS.filter(s => s.id).map(s => `  [${s.id}] = "${s.file}", -- ${s.label}`),
  '}',
  '-- Sorts reperes directement par leur nom localise (sans id fiable)',
  'ns.NAMES = {',
  ...SPELLS.filter(s => s.names).flatMap(s => s.names!.map(n => `  ["${n}"] = "${s.file}", -- ${s.label}`)),
  '}',
  '-- Ordres de la barre du familier (jetons de GetPetActionInfo, pas des sorts)',
  'ns.PET_TOKENS = {',
  ...SPELLS.filter(s => s.token).flatMap(s => [s.token!, ...(s.alias ?? [])].map(t => `  ${t} = "${s.file}", -- ${s.label}`)),
  '}',
  ''
].join('\n')
writeFileSync(join(OUT, 'Data.lua'), lua)

// Planche d'apercu (ouvrable dans un navigateur)
const cell = (s: Spell, i: number) => {
  const src = perso[s.file]
    ? (existsSync(join(OUT, "art", `${s.file}-teinte.png`)) ? `art/${s.file}-teinte.png` : `art/${s.file}.png`)
    : `data:image/svg+xml;base64,${Buffer.from(svgs[i]!.replace(`width="${SIZE}" height="${SIZE}"`, 'width="96" height="96"')).toString('base64')}`
  return `<figure class="${perso[s.file] ? 'perso' : ''}"><img src="${src}"><figcaption>${s.label}</figcaption></figure>`
}
writeFileSync(join(OUT, 'apercu.html'), `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Chasseur Icônes : aperçu</title>
<style>body{background:#14110d;color:#e8dcc4;font:14px Georgia,serif;margin:24px}h1{font-weight:normal}
main{display:grid;grid-template-columns:repeat(auto-fill,120px);gap:16px}figure{margin:0;text-align:center}
img{width:96px;height:96px;border-radius:6px;box-shadow:0 2px 8px #000}figcaption{font-size:12px;margin-top:6px}.perso img{outline:2px solid #c9a24a}</style></head>
<body><h1>Chasseur Icônes : ${SPELLS.length} sorts, ${SPELLS.filter(s => perso[s.file]).length} peints à la main (cadre doré)</h1><main>${SPELLS.map(cell).join('')}</main>
<p>Silhouettes : game-icons.net (Lorc, Delapouite et contributeurs), CC BY 3.0.</p></body></html>`)

console.log(`${SPELLS.length} icones ecrites dans ${join(OUT, 'Icons')}`)
