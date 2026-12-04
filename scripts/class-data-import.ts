/**
 * Importe les donnees de classes de WoW: Forever depuis Wowhead (en francais) dans server/data/classData.json :
 * - arbres de talents (positions, rangs, descriptions par rang, prerequis), fichier de donnees du calculateur Wowhead ;
 * - techniques de chaque classe (nom, icone, niveau), via les infobulles de sorts, pour les rotations.
 * Ce sont les donnees du jeu (noms et effets des sorts), pas les textes des guides.
 *
 * Usage : bun scripts/class-data-import.ts [--sans-sorts]
 * Les infobulles sont mises en cache (scripts/.cache/spell-tooltips.json) : relancer reprend la ou ca s'est arrete.
 * Wowhead bloque vite les rafales : une requete toutes les 500 ms.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const UA = 'Mozilla/5.0 (guild tool)'
const NETHER = 'https://nether.wowhead.com/forever/fr'
const CACHE = 'scripts/.cache/spell-tooltips.json'
const OUT = 'server/data/classData.json'
const DELAY_MS = 500

// Classes Wowhead (id) vers nos classes, et arbres (description Wowhead) vers nos slugs de spe
const CLASS_IDS: Record<string, string> = { 1: 'WARRIOR', 2: 'PALADIN', 3: 'HUNTER', 4: 'ROGUE', 5: 'PRIEST', 7: 'SHAMAN', 8: 'MAGE', 9: 'WARLOCK', 11: 'DRUID' }
const TREES: Record<string, [className: string, specSlug: string]> = {
  WarriorArms: ['WARRIOR', 'arms'], WarriorFury: ['WARRIOR', 'fury'], WarriorProtection: ['WARRIOR', 'protection'],
  PaladinHoly: ['PALADIN', 'holy'], PaladinProtection: ['PALADIN', 'protection'], PaladinCombat: ['PALADIN', 'retribution'],
  HunterBeastMastery: ['HUNTER', 'beast-mastery'], HunterMarksmanship: ['HUNTER', 'marksmanship'], HunterSurvival: ['HUNTER', 'survival'],
  RogueAssassination: ['ROGUE', 'assassination'], RogueCombat: ['ROGUE', 'combat'], RogueSubtlety: ['ROGUE', 'subtlety'],
  PriestDiscipline: ['PRIEST', 'discipline'], PriestHoly: ['PRIEST', 'holy'], PriestShadow: ['PRIEST', 'shadow'],
  ShamanElementalCombat: ['SHAMAN', 'elemental'], ShamanEnhancement: ['SHAMAN', 'enhancement'], ShamanRestoration: ['SHAMAN', 'restoration'],
  MageArcane: ['MAGE', 'arcane'], MageFire: ['MAGE', 'fire'], MageFrost: ['MAGE', 'frost'],
  WarlockCurses: ['WARLOCK', 'affliction'], WarlockSummoning: ['WARLOCK', 'demonology'], WarlockDestruction: ['WARLOCK', 'destruction'],
  DruidBalance: ['DRUID', 'balance'], DruidFeralCombat: ['DRUID', 'feral'], DruidRestoration: ['DRUID', 'restoration']
}

/** Texte d'infobulle Wowhead en texte simple : commentaires de pluriel retires, retours a la ligne gardes. */
const clean = (s: string) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;| /g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').trim()

/** Objet JSON passe a WH.setPageData dans un fichier de donnees Wowhead. */
function pageData(js: string) {
  const start = js.indexOf('{')
  let depth = 0, inStr = false, i = start
  for (; i < js.length; i++) {
    const c = js[i]
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false } else if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) break
  }
  return JSON.parse(js.slice(start, i + 1))
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function get(url: string) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) return res
    if (attempt >= 4 || (res.status !== 403 && res.status !== 429 && res.status < 500)) throw new Error(`${res.status} ${url}`)
    console.log(`  ${res.status}, nouvel essai dans ${30 * attempt} s`)
    await sleep(30_000 * attempt)
  }
}

const data = pageData(await (await get(`${NETHER}/data/talents-classic`)).text())

// ----- Talents -----
const classes: Record<string, { trees: any[], spells: any[] }> = {}
for (const cls of Object.values(CLASS_IDS)) classes[cls] = { trees: [], spells: [] }
for (const [treeId, tree] of Object.entries<any>(data.trees)) {
  const target = TREES[tree.description]
  if (!target) { console.warn('Arbre inconnu :', tree.description); continue }
  const [cls, specSlug] = target
  const talents = Object.values<any>(data.talents[treeId] ?? {}).map(t => ({
    id: t.id, row: t.row, col: t.col, icon: t.icon, name: t.name, nameEn: t.nameEnus,
    ranks: t.ranks.length, spellId: t.ranks[0],
    desc: Object.keys(t.descriptions ?? {}).sort((a, b) => +a - +b).map(k => clean(t.descriptions[k])),
    requires: (t.requires ?? []).map((r: any) => ({ id: r.id, qty: r.qty })), requiredPoints: t.requiredPoints ?? 0
  })).sort((a, b) => a.row - b.row || a.col - b.col)
  classes[cls]!.trees.push({ id: +treeId, specSlug, talents })
}
const SPEC_ORDER: Record<string, string[]> = {
  WARRIOR: ['arms', 'fury', 'protection'], PALADIN: ['holy', 'protection', 'retribution'], HUNTER: ['beast-mastery', 'marksmanship', 'survival'],
  ROGUE: ['assassination', 'combat', 'subtlety'], PRIEST: ['discipline', 'holy', 'shadow'], SHAMAN: ['elemental', 'enhancement', 'restoration'],
  MAGE: ['arcane', 'fire', 'frost'], WARLOCK: ['affliction', 'demonology', 'destruction'], DRUID: ['balance', 'feral', 'restoration']
}
for (const [cls, c] of Object.entries(classes)) c.trees.sort((a, b) => SPEC_ORDER[cls]!.indexOf(a.specSlug) - SPEC_ORDER[cls]!.indexOf(b.specSlug))
console.log('Talents :', Object.entries(classes).map(([c, v]) => `${c} ${v.trees.map(t => t.talents.length).join('/')}`).join(', '))

// ----- Techniques (rotations) -----
if (!process.argv.includes('--sans-sorts')) {
  mkdirSync('scripts/.cache', { recursive: true })
  const cache: Record<string, { name: string, icon: string } | null> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}
  const ids = Object.values<any[]>(data.abilities).flat().map(a => a.id)
  const todo = [...new Set(ids)].filter(id => !(id in cache))
  console.log(`Techniques : ${ids.length} rangs, ${todo.length} infobulles a recuperer (~${Math.ceil(todo.length * DELAY_MS / 60000)} min)`)
  for (const [i, id] of todo.entries()) {
    try {
      const tt = await (await get(`${NETHER}/tooltip/spell/${id}`)).json() as { name?: string, icon?: string }
      cache[id] = tt.name ? { name: tt.name, icon: tt.icon ?? 'inv_misc_questionmark' } : null
    } catch (e) { console.warn(`  sort ${id} : ${(e as Error).message}`); cache[id] = null }
    if (i % 25 === 24 || i === todo.length - 1) { writeFileSync(CACHE, JSON.stringify(cache)); console.log(`  ${i + 1}/${todo.length}`) }
    await sleep(DELAY_MS)
  }
  // Un sort par nom : le rang le plus haut (niveau le plus eleve), pour l'icone et l'identifiant de l'infobulle
  for (const [classId, list] of Object.entries<any[]>(data.abilities)) {
    const cls = CLASS_IDS[classId]
    if (!cls) continue
    const byName = new Map<string, { id: number, name: string, icon: string, level: number }>()
    for (const a of list) {
      const tt = cache[a.id]
      if (!tt) continue
      const prev = byName.get(tt.name)
      if (!prev || a.level > prev.level) byName.set(tt.name, { id: a.id, name: tt.name, icon: tt.icon, level: a.level })
    }
    // Les talents actifs (Frappe mortelle, Combustion...) ne sont pas dans la liste des techniques apprises
    for (const tree of classes[cls]!.trees) for (const t of tree.talents) {
      if (t.ranks === 1 && !byName.has(t.name) && /lorsqu.il est activ|instantan|incantation|temps de recharge/i.test(t.desc[0] ?? '')) {
        byName.set(t.name, { id: t.spellId, name: t.name, icon: t.icon, level: 10 + t.row * 5 })
      }
    }
    // Les talents passifs a plusieurs rangs (Maitrise tactique...) figurent aussi dans les techniques : rien a lancer
    for (const tree of classes[cls]!.trees) for (const t of tree.talents) if (t.ranks > 1) byName.delete(t.name)
    classes[cls]!.spells = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }
  console.log('Techniques :', Object.entries(classes).map(([c, v]) => `${c} ${v.spells.length}`).join(', '))
} else if (existsSync(OUT)) {
  // Garde les techniques deja importees
  const prev = JSON.parse(readFileSync(OUT, 'utf8'))
  for (const cls of Object.keys(classes)) classes[cls]!.spells = prev.classes?.[cls]?.spells ?? []
}

mkdirSync('server/data', { recursive: true })
writeFileSync(OUT, JSON.stringify({ importedAt: new Date().toISOString(), source: 'wowhead.com/forever/fr', classes }))
console.log(`Ecrit : ${OUT}`)
