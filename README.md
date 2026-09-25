# Forever Guild App

Outil de guilde pour WoW Forever : roster, stuff, métiers et recettes, raids Raid-Helper avec groupes optimisés, analyses Warcraft Logs.

## Stack

Nuxt 4 + Nitro, Nuxt UI, Postgres via Drizzle, auth Discord (nuxt-auth-utils). Tâches cron Nitro pour les synchros.

## Démarrer

```bash
cp .env.example .env      # remplir Discord, Raid-Helper, jeton addon
docker compose up -d      # Postgres local (inutile avec Supabase)
bun install
bun run db:push           # crée les tables
bun run dev
```

### Base sur Supabase

Créer un projet sur https://supabase.com, puis dans Project Settings > Database copier deux chaînes :

- pooler **Transaction** (port 6543) dans `DATABASE_URL`, utilisée par l'app
- pooler **Session** (port 5432) dans `DATABASE_DIRECT_URL`, utilisée par `db:push` et les migrations

Le pooler transaction n'accepte pas les prepared statements : le client les désactive automatiquement quand l'URL contient `pooler.supabase.com:6543`. Le plan gratuit met le projet en pause après 7 jours sans requête, l'app hébergée avec sa synchro Raid-Helper toutes les 15 min suffit à le garder actif.

Discord : créer une application sur https://discord.com/developers/applications, ajouter la redirect URI `http://localhost:3000/auth/discord`, copier client id/secret dans `.env`. Renseigner `DISCORD_GUILD_ID` (id du serveur) pour limiter l'accès aux membres, et `DISCORD_OFFICER_ROLE_ID` pour les droits officier.

Raid-Helper : `/apikey` dans le Discord donne la clé, `RAIDHELPER_SERVER_ID` est l'id du serveur Discord.

## Sources de données

| Donnée | Source | État |
|---|---|---|
| Roster, niveaux, classes, notes | addon ForeverGuildExport | prêt |
| Équipement, métiers, recettes connues | addon ForeverGuildExport | prêt |
| Roster, profils, stuff | Battle.net API | client prêt, namespace Forever pas encore publié par Blizzard |
| Raids et inscriptions | Raid-Helper API v4 | prêt, sync toutes les 15 min |
| Groupes optimisés | `server/utils/optimizer.ts` | prêt, heuristique buffs Classic |
| Logs et conseils | Warcraft Logs API v2 | client + règles prêts, synchro à brancher à l'ouverture du site Forever (9 déc. 2026) |

## Addon

Copier `addon/ForeverGuildExport` dans `World of Warcraft/_forever_/Interface/AddOns/`. En jeu :

- ouvrir la fenêtre de guilde et chaque fenêtre de métier pour déclencher les scans
- `/fge` ouvre une fenêtre avec l'export JSON à coller sur la page Import de l'app
- `/fge scan` force un scan

Alternative sans navigateur : `ADDON_UPLOAD_TOKEN=... node scripts/upload-addon.mjs <chemin SavedVariables> http://localhost:3000`.

## Structure

```
app/            pages, layout, composables
server/api/     endpoints (roster, characters, professions, recipes, raids, addon upload, sync)
server/tasks/   tâches cron Nitro (sync:raidhelper, sync:blizzard)
server/utils/   clients API (raidhelper, blizzard, wcl), optimiseur, moteur de conseils
server/db/      schéma Drizzle
addon/          addon Lua
scripts/        upload SavedVariables
```

## À faire

- Brancher `sync:wcl` (rapports guilde, rankings par joueur, table consommables) quand WCL ouvre Forever.
- Lier personnages et comptes Discord (main/reroll).
- Poster la composition dans Raid-Helper via le comp tool (`PATCH /comps/:id`).
- Historique de présence via `GET /servers/:id/attendance`.
