/** Image d'une icone d'objet Wowhead (nom renvoye par /api/items/icons). */
export const itemIconUrl = (icon: string, size: 'medium' | 'large' = 'large') =>
  `https://wow.zamimg.com/images/wow/icons/${size}/${icon}.jpg`
