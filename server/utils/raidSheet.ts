import { asc, eq } from 'drizzle-orm'
import type { CompositionGroup, CompositionMember } from '../db/schema'
import { inferRole, normalizeClass } from './raidhelper'

/**
 * Inscriptions d'un raid et feuille de raid (groupes, reserve, incertains), partagees par la page du raid
 * et l'optimiseur pour appliquer les memes regles.
 */

// Classes a un seul role : pas besoin de la spe
const SINGLE_ROLE: Record<string, string> = { MAGE: 'Ranged', WARLOCK: 'Ranged', HUNTER: 'Ranged', ROGUE: 'Melee' }

/** Role absent de Raid-Helper (pas de classe choisie) : deduit du perso relie si la spe ou la classe suffit. */
function roleFromCharacter(className: string | null, specName: string | null) {
  if (!className) return null
  if (specName) return inferRole(className, specName)
  return SINGLE_ROLE[className] ?? null
}

/** Statuts Raid-Helper : places dans les groupes, ou listes a part. */
const IN_RAID = ['primary', 'late']
export const isReserve = (status: string | null) => status === 'bench'
export const isTentative = (status: string | null) => status === 'tentative'
export const isAbsent = (status: string | null) => status === 'absence'

/** Inscriptions avec le perso relie (nom, classe, spe, avatar, race) et le role deduit si besoin. */
export async function loadSignups(eventId: string) {
  const rows = await useDb().select({
    signup: schema.raidSignups,
    character: {
      name: schema.characters.name, className: schema.characters.className, specName: schema.characters.specName,
      avatar: schema.characters.avatar, race: schema.characters.race
    }
  }).from(schema.raidSignups).leftJoin(schema.characters, eq(schema.characters.id, schema.raidSignups.characterId))
    .where(eq(schema.raidSignups.eventId, eventId)).orderBy(asc(schema.raidSignups.position))
  return rows.map(({ signup: s, character }) => {
    const c = character?.name ? character : null
    return {
      ...s,
      character: c,
      characterName: c?.name ?? null,
      characterClass: c?.className ?? null,
      role: s.role ?? roleFromCharacter(c?.className ?? null, s.specName ?? c?.specName ?? null)
    }
  })
}
export type RaidSignup = Awaited<ReturnType<typeof loadSignups>>[number]

/**
 * Candidats aux groupes : inscrits presents (pas reserve, incertain ni absent) dont on connait la classe.
 * Raid-Helper ne donne pas toujours la classe (ou met un role, « Tank ») : on complete avec le perso relie.
 */
export function raidCandidates(signups: RaidSignup[]): CompositionMember[] {
  const out: CompositionMember[] = []
  for (const s of signups) {
    if (s.status && !IN_RAID.includes(s.status)) continue
    const rhClass = s.className ? normalizeClass(s.className) : null
    const className = rhClass && rhClass !== 'TANK' && rhClass !== 'UNKNOWN' ? rhClass : s.characterClass
    if (!className) continue
    const specName = s.specName ?? s.character?.specName ?? undefined
    out.push({ name: s.name, className, role: s.role ?? inferRole(className, specName), ...(specName ? { specName } : {}) })
  }
  return out
}

/** Cibles par role pour une taille de raid (40 : 4 tanks, 8 soigneurs, 28 DPS). */
export function roleTargets(raidSize: number) {
  const tanks = Math.max(1, Math.round(raidSize / 10))
  const healers = Math.max(1, Math.round(raidSize / 5))
  return { tanks, healers, dps: raidSize - tanks - healers }
}

/** Membre de groupe enrichi pour l'affichage (avatar du perso relie). */
export function sheetGroups(groups: CompositionGroup[], signups: RaidSignup[]) {
  const byName = new Map(signups.map(s => [s.name, s]))
  return groups.map(g => ({
    index: g.index,
    members: g.members.map((m) => {
      const s = byName.get(m.name)
      return { ...m, signupId: s?.id ?? null, character: s?.character ?? null }
    })
  }))
}
