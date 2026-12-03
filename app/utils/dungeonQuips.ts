/**
 * Phrases de taverne pour pousser a emmener quelqu'un en donjon. {name} : le joueur, {item} : l'objet vise.
 * Pas de pronom genre : on repete le nom ou on tourne la phrase autrement.
 */
const GUIDE_QUIPS = [
  'Soudoie {name} avec une pinte : {item} l\'attend là-bas.',
  'Traîne {name} là-bas, {item} lui manque !',
  'Promets un ragoût à {name} et glisse que {item} tombe ici.',
  '{name} lorgne sur {item} depuis des semaines. Une invitation et c\'est plié.',
  'Sans {name}, {item} finira chez un inconnu. Invite vite !',
  '{name} paierait sa tournée pour {item}.',
  'Va taper à la porte de {name} : {item} n\'attend qu\'une invitation.',
  'Tire {name} de son tabouret, {item} est au bout du couloir.'
]
/** Objet de la liste BiS perso : le joueur l'a choisi lui-meme */
const LIST_QUIPS = [
  'C\'est écrit noir sur blanc dans la liste BiS de {name} : {item}. Pas d\'excuse !',
  '{name} a coché {item} dans sa liste BiS. Plus qu\'à aller le chercher !',
  'La liste BiS de {name} réclame {item}. Sors les chaînes.',
  '{name} en rêve la nuit : {item}, tout en haut de sa liste BiS.'
]

export type QuipPart = { text: string } | { name: true } | { item: true }

/** Choix stable (meme phrase a chaque affichage) selon le joueur et le donjon. */
function pick<T>(list: T[], seed: string): T {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return list[h % list.length]!
}

/** Phrase decoupee en morceaux : texte, nom du joueur, objet (a afficher avec son infobulle). */
export function dungeonQuip(name: string, zoneId: number, fromList: boolean): QuipPart[] {
  const tpl = pick(fromList ? LIST_QUIPS : GUIDE_QUIPS, `${name}:${zoneId}`)
  return tpl.split(/(\{name\}|\{item\})/).filter(Boolean).map(p => p === '{name}' ? { name: true as const } : p === '{item}' ? { item: true as const } : { text: p })
}
