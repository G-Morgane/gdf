#!/bin/sh
# Installe l'uploader automatique de l'addon comme tache de fond macOS (launchd) :
# demarre avec la session, redemarre s'il s'arrete, importe le SavedVariables a chaque /reload ou deconnexion.
# La base cible est DATABASE_URL du fichier .env du projet (Supabase).
# Desinstaller : sh scripts/install-addon-sync.sh --uninstall
set -e
LABEL=fr.gdf.addon-sync
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/gdf-addon-sync.log"
DIR="$(cd "$(dirname "$0")/.." && pwd)"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
if [ "$1" = "--uninstall" ]; then rm -f "$PLIST"; echo "Uploader desinstalle"; exit 0; fi

BUN="$(command -v bun || echo "$HOME/.bun/bin/bun")"
[ -x "$BUN" ] || { echo "bun introuvable"; exit 1; }
[ -f "$DIR/.env" ] || { echo "Fichier .env manquant dans $DIR (DATABASE_URL)"; exit 1; }

mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>$BUN</string><string>--env-file=$DIR/.env</string><string>$DIR/scripts/addon-sync.ts</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>60</integer>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
PLIST
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Uploader installe ($LABEL). Journal : $LOG"
