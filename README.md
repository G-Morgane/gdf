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
| Logs, gameplay, consommables, conseils | Warcraft Logs API v2 | synchro `sync:wcl` prête (toutes les 30 min), non testée contre l'API réelle avant l'ouverture du site Forever (9 déc. 2026) |

## Analyse des performances

Pour chaque joueur et chaque combat, la synchro WCL stocke dans `player_performances.details` : consommables au pull (flacon, élixirs, nourriture, arme) et potions lancées, usage des cooldowns majeurs, morts (moment et capacité), dégâts évitables comparés à la médiane du raid, overheal. Le moteur `server/utils/advice.ts` en tire des conseils notés par impact. La fiche joueur affiche le top 3 sur les 4 derniers raids.

## Addon

Copier `addon/ForeverGuildExport` dans `World of Warcraft/_forever_/Interface/AddOns/`.

Installeur Windows à partager avec la guilde : `bun run addon:installer` produit `dist/Installer-ForeverGuildExport.exe`, un seul fichier sans rien à installer (environ 110 Mo, 52 Mo zippé). Au double-clic, il trouve WoW Forever (chemin connu de Battle.net, sinon dossiers habituels, sinon il le demande), installe ou met à jour l'addon qu'il embarque, puis active l'envoi automatique : une copie de l'exe dans `%LOCALAPPDATA%\ForeverGuildExport`, lancée sans fenêtre à l'ouverture de session Windows, envoie le fichier de l'addon au site (`/api/addon/upload`, jeton `ADDON_UPLOAD_TOKEN`) à chaque `/reload` ou déconnexion, avec un nouvel essai toutes les 10 min. Journal : `%LOCALAPPDATA%\ForeverGuildExport\journal.txt`. Désinstaller l'envoi : `Installer-ForeverGuildExport.exe --desinstaller`. Le build lit `ADDON_UPLOAD_TOKEN` (et `INSTALLER_SITE_URL`, par défaut https://gdf-ashy.vercel.app) dans `.env` et les embarque dans l'exe : si le jeton fuit, le changer sur Vercel et dans `.env` puis repartager un nouvel exe. À reconstruire à chaque changement de l'addon. Non signé : Windows SmartScreen affiche « Windows a protégé votre ordinateur », il faut cliquer « Informations complémentaires » puis « Exécuter quand même ».

Si le Contrôle intelligent des applications de Windows 11 bloque l'exe (on ne peut pas passer outre), partager plutôt `dist/Installer-ForeverGuildExport.ps1`, produit par la même commande. Il fait la même chose (addon embarqué, envoi automatique) sans exe : clic droit sur le fichier, puis « Exécuter avec PowerShell ». L'envoi passe alors par `%LOCALAPPDATA%\ForeverGuildExport\gdf-sync.ps1`, lancé sans fenêtre à l'ouverture de session. Pour désinstaller l'envoi : `powershell -ExecutionPolicy Bypass -File Installer-ForeverGuildExport.ps1 -Desinstaller`. Ce script envoie le fichier SavedVariables brut, et c'est le serveur qui le lit. Avec Norton 360 (et sans doute Avast ou AVG, qui partagent son moteur), l'envoi lancé par l'installeur est gelé en silence, et le journal n'affiche rien après l'installation. Sa protection comportementale bloque l'enchaînement « écriture au démarrage de Windows, puis PowerShell masqué », et une exclusion de dossier n'y change rien. L'envoi démarre normalement à l'ouverture de session suivante, puisque c'est alors Windows qui le lance : il suffit de se déconnecter et se reconnecter, ou de redémarrer, une fois après l'installation.

En jeu :

- ouvrir la fenêtre de guilde et chaque fenêtre de métier pour déclencher les scans
- `/fge` ouvre une fenêtre avec l'export JSON à coller sur la page Import de l'app
- `/fge scan` force un scan
- `/fge membres` nombre de membres de guilde connus ; `/fge inspect` coupe ou relance l'inspection

Membres de guilde, sans rien à faire de leur côté une fois l'addon installé :

- chaque addon diffuse à la guilde (canal d'addon, invisible) le stuff, les talents, les métiers et les recettes de son personnage : à la connexion, 30 s après un changement de stuff, et quand un autre addon le demande. Tout addon qui reçoit stocke ces données, donc un seul export contient toute la guilde
- pour les membres sans addon, inspection automatique (une toutes les 2 s, hors combat) de ceux qui sont à portée : groupe, raid, cible, survol. Ça ne donne que le stuff et, selon le client, les talents
- à l'import, un membre n'est mis à jour que si ses données sont plus récentes que le dernier état connu. La spé est déduite de l'arbre de talents le plus rempli si elle n'a pas été saisie à la main

Uploader automatique (Mac de la personne qui joue avec l'addon) : `bun run addon:sync:install` installe une tâche de fond macOS (launchd) qui surveille `WTF/Account/*/SavedVariables/ForeverGuildExport.lua` et l'importe directement dans la base du `.env` (Supabase) à chaque `/reload` ou déconnexion, avec un nouvel essai toutes les 10 min en cas d'échec. Journal : `~/Library/Logs/gdf-addon-sync.log`. Désinstaller : `sh scripts/install-addon-sync.sh --uninstall`. Dossier du jeu différent : variable `WOW_DIR`.

Alternative sans navigateur : `ADDON_UPLOAD_TOKEN=... node scripts/upload-addon.mjs <chemin SavedVariables> http://localhost:3000`.

## Structure

```
app/            pages, layout, composables
server/api/     endpoints (roster, characters, professions, recipes, raids, addon upload, sync)
server/tasks/   tâches cron Nitro (sync:raidhelper, sync:blizzard)
server/utils/   clients API (raidhelper, blizzard, wcl, wclSync), optimiseur, analyse (consumables, gameplay), moteur de conseils (advice)
server/db/      schéma Drizzle
addon/          addon Lua
scripts/        upload SavedVariables
```

## À faire

- Au premier rapport Forever : vérifier la forme des réponses WCL (tables, auras CombatantInfo, `filterExpression`) dans `server/utils/wclSync.ts`.
- Compléter les noms Forever dans `server/utils/consumables.ts` (consommables) et `server/utils/gameplay.ts` (cooldowns, capacités évitables par boss).
- Lier personnages et comptes Discord (main/reroll).
- Poster la composition dans Raid-Helper via le comp tool (`PATCH /comps/:id`).
- Historique de présence via `GET /servers/:id/attendance`.
