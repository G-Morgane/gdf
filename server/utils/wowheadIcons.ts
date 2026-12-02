/**
 * Icones d'objets via l'API d'infobulles Wowhead (base WoW: Forever, qui couvre aussi les objets propres a Forever).
 * Le nom d'icone (ex. inv_helmet_09) donne l'image sur le CDN de Wowhead : voir itemIconUrl (shared/utils).
 * Resultat mis en cache par objet : un objet inconnu de Wowhead (404) donne null, une erreur reseau n'est pas cachee.
 */
export const wowheadItemIcon = defineCachedFunction(async (wowItemId: number): Promise<string | null> => {
  const res = await fetch(`https://nether.wowhead.com/forever/tooltip/item/${wowItemId}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Wowhead ${res.status} pour l'objet ${wowItemId}`)
  const data = await res.json() as { icon?: string }
  return data.icon && /^[\w-]+$/.test(data.icon) ? data.icon.toLowerCase() : null
}, {
  name: 'wowhead-item-icon',
  getKey: (wowItemId: number) => String(wowItemId),
  maxAge: 60 * 60 * 24 * 30
})
