import type { RouteLocationRaw } from 'vue-router'

/**
 * Livre de la guilde (pages /roster) : le registre puis les fiches perso, chaque onglet est une double page.
 * La scene (pages/roster.vue) dessine le livre, les coins a tourner et les marque-pages ; la page affichee
 * dit ou menent les coins via useBookNav.
 */
export const BOOK_TABS = [
  { id: 'apercu', label: 'Aperçu', icon: 'i-game-icons-visored-helm', color: '#8b2a22' },
  { id: 'butin', label: 'BiS et butin', icon: 'i-game-icons-chest', color: '#a8741f' },
  { id: 'donjons', label: 'Donjons', icon: 'i-game-icons-dungeon-gate', color: '#3d5f3a' },
  { id: 'combats', label: 'Combats', icon: 'i-game-icons-crossed-swords', color: '#2f4a6b' },
  { id: 'carnet', label: 'Carnet', icon: 'i-game-icons-scroll-unfurled', color: '#5b3a6b' }
] as const
export type BookTab = typeof BOOK_TABS[number]['id']

export interface BookNav {
  prev: RouteLocationRaw | null
  next: RouteLocationRaw | null
  prevLabel?: string
  nextLabel?: string
  /** Pied des deux pages : le chapitre a gauche, la section a droite */
  foot?: [string, string]
}
export const useBookNav = () => useState<BookNav>('book-nav', () => ({ prev: null, next: null }))
/** Recherche ecrite dans le registre (gardee en tournant les pages ; une lettre tapee n'importe ou y mene) */
export const useRegistreSearch = () => useState('book-registre-search', () => '')
/** Derniere double page du registre ouverte : y revenir depuis une fiche */
export const useRegistrePage = () => useState('book-registre-page', () => 0)
