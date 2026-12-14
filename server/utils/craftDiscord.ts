import { eq, inArray } from 'drizzle-orm'

/**
 * Annonce des commandes d'artisanat dans le salon Discord des commandes (webhook DISCORD_CRAFT_WEBHOOK_URL).
 * Un message par commande : poste a la commande en mentionnant les artisans dont le compte Discord est connu,
 * puis modifie a chaque etape (prise en charge, livree, annulee). Sans webhook configure, rien ne part.
 * Une erreur Discord ne bloque jamais la commande : elle est seulement journalisee.
 */
type CraftRequest = typeof schema.craftRequests.$inferSelect

const webhookUrl = () => String(useRuntimeConfig().discordCraftWebhookUrl ?? '').trim()
/** Compte Discord reel (le compte fictif « dev » sans authentification n'est pas un utilisateur Discord) */
const isDiscordId = (id: string | null | undefined): id is string => !!id && /^\d{15,22}$/.test(id)
const mention = (id: string | null | undefined, fallback: string) => isDiscordId(id) ? `<@${id}>` : `**${fallback}**`

/** Comptes Discord des personnages : proprietaire du perso, liaisons apprises et inscriptions Raid-Helper liees au perso. */
export async function discordIdsOfCharacters(names: string[]) {
  const out = new Map<string, string[]>()
  if (!names.length) return out
  const db = useDb()
  const chars = await db.select({ id: schema.characters.id, name: schema.characters.name, owner: schema.characters.ownerDiscordId })
    .from(schema.characters).where(inArray(schema.characters.name, names))
  const charIds = chars.map(c => c.id)
  const links = chars.length
    ? [
        ...await db.select({ characterId: schema.discordCharacters.characterId, discordId: schema.discordCharacters.discordUserId })
          .from(schema.discordCharacters).where(inArray(schema.discordCharacters.characterId, charIds)),
        // Inscriptions Raid-Helper liees au perso
        ...await db.selectDistinct({ characterId: schema.raidSignups.characterId, discordId: schema.raidSignups.discordUserId })
          .from(schema.raidSignups).where(inArray(schema.raidSignups.characterId, charIds))
      ]
    : []
  for (const c of chars) {
    const ids = new Set([c.owner, ...links.filter(l => l.characterId === c.id).map(l => l.discordId)].filter(isDiscordId))
    if (ids.size) out.set(c.name, [...ids])
  }
  return out
}

/** labels : un artisan par entree, sa mention Discord si son compte est connu, sinon son nom en gras */
function body(r: CraftRequest, labels: string[], siteUrl: string) {
  const what = `${r.quantity > 1 ? `${r.quantity} × ` : ''}**${r.recipeName}**`
  const who = `${mention(r.requesterId, r.requesterName)}${r.forCharacter ? ` (pour ${r.forCharacter})` : ''}`
  const lines = [`⚒️ Commande : ${what}${r.professionName ? ` · ${r.professionName}` : ''}`, `Demandée par ${who}`]
  if (r.note) lines.push(`> ${r.note.replace(/\n/g, '\n> ')}`)
  switch (r.status) {
    case 'open':
      lines.push(labels.length ? `Peuvent la faire : ${labels.join(', ')}` : '_Aucun artisan connu pour cette recette._')
      break
    case 'accepted': lines.push(`🔨 ${mention(r.crafterId, r.crafterName ?? '?')} s'en charge`); break
    case 'done': lines.push(`✅ Livrée${r.crafterName ? ` par ${mention(r.crafterId, r.crafterName)}` : ''}`); break
    case 'cancelled': lines.push('~~Annulée~~'); break
  }
  lines.push(`<${siteUrl}/professions?onglet=commandes>`)
  return lines.join('\n')
}

/** Petite ligne qui notifie, sous le message de la commande (modifier un message ne notifie personne). */
function pingLine(r: CraftRequest, to: 'requester' | 'crafters', ids: string[]) {
  const who = ids.map(id => `<@${id}>`).join(' ')
  if (to === 'crafters') return `${who} la commande **${r.recipeName}** attend de nouveau un artisan`
  return `${who} ta commande **${r.recipeName}** : ${r.status === 'done' ? 'livrée ✅' : r.status === 'accepted' ? `${r.crafterName ?? 'un artisan'} s'en charge 🔨` : 'mise à jour'}`
}

/**
 * Poste le message de la commande (la premiere fois, en notifiant les artisans) ou le met a jour.
 * ping : qui prevenir de ce changement (le demandeur quand on la prend ou la livre, les artisans quand elle se libere).
 */
export async function syncCraftMessage(r: CraftRequest, siteUrl: string, ping?: 'requester' | 'crafters') {
  const url = webhookUrl()
  if (!url) return
  try {
    let crafterIds: string[] = []
    const labels: string[] = []
    if (r.status === 'open') {
      const index = await findCrafters(r.wowItemId ? [r.wowItemId] : [], [r.recipeName])
      const crafters = craftersOf(index, r.wowItemId, r.recipeName)
      const ids = await discordIdsOfCharacters(crafters.map(c => c.name))
      crafterIds = [...new Set(crafters.flatMap(c => ids.get(c.name) ?? []))].filter(id => id !== r.requesterId)
      // Un compte Discord peut jouer plusieurs artisans : une seule mention ; sans compte connu, le nom du perso
      const seen = new Set<string>()
      for (const c of crafters) {
        const id = ids.get(c.name)?.[0]
        if (id && seen.has(id)) continue
        if (id) seen.add(id)
        labels.push(id ? `<@${id}> (${c.name})` : `**${c.name}**`)
      }
    }
    const content = body(r, labels, siteUrl)
    if (!r.discordMessageId) {
      // Premiere annonce (ou commande passee avant que le webhook existe) : les artisans sont notifies
      const msg = await $fetch<{ id: string }>(url, { method: 'POST', query: { wait: 'true' }, body: { content, allowed_mentions: { parse: [], users: crafterIds.slice(0, 100) } } })
      await useDb().update(schema.craftRequests).set({ discordMessageId: msg.id }).where(eq(schema.craftRequests.id, r.id))
      return
    }
    await $fetch(`${url}/messages/${r.discordMessageId}`, { method: 'PATCH', body: { content, allowed_mentions: { parse: [], users: [] } } })
    const targets = ping === 'requester' ? [r.requesterId].filter(isDiscordId) : ping === 'crafters' ? crafterIds : []
    if (targets.length) {
      await $fetch(url, { method: 'POST', body: { content: pingLine(r, ping!, targets), allowed_mentions: { parse: [], users: targets.slice(0, 100) } } })
    }
  } catch (e: any) {
    console.warn(`[craft-discord] commande ${r.id} :`, e?.data?.message ?? e?.message ?? e)
  }
}
