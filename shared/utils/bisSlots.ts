/**
 * Listes BiS par case : une liste par groupe d'emplacements. Anneaux et bijoux partagent une liste pour
 * leurs deux cases (les deux premiers sont les BiS), armes a deux mains et main droite se disputent la main droite.
 */

/** Groupe de liste d'un emplacement d'objet (TWO_HAND va avec la main droite). */
export const bisGroupOfItem = (itemSlot?: string | null) => !itemSlot ? null : itemSlot === 'TWO_HAND' ? 'MAIN_HAND' : itemSlot

/** Groupe de liste d'une case du personnage (FINGER_2 -> FINGER). */
export const bisGroupOfCase = (caseSlot: string) => caseSlot.startsWith('FINGER') ? 'FINGER' : caseSlot.startsWith('TRINKET') ? 'TRINKET' : caseSlot

/** Cases du personnage couvertes par un groupe. */
export const bisGroupCases = (group: string) => group === 'FINGER' ? ['FINGER_1', 'FINGER_2'] : group === 'TRINKET' ? ['TRINKET_1', 'TRINKET_2'] : [group]

/** Emplacements d'objet acceptes dans un groupe. */
export const bisGroupItemSlots = (group: string) => group === 'MAIN_HAND' ? ['MAIN_HAND', 'TWO_HAND'] : [group]

/** Emplacement d'objet d'une case portee (pour creer au catalogue l'objet porte). */
export const itemSlotOfCase = (caseSlot: string) => bisGroupOfCase(caseSlot)
