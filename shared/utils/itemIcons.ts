/** Image d'une icone Wowhead (objet, sort ou talent) : small 18 px, medium 36 px, large 56 px. */
export const itemIconUrl = (icon: string, size: 'small' | 'medium' | 'large' = 'large') =>
  `https://wow.zamimg.com/images/wow/icons/${size}/${icon}.jpg`
