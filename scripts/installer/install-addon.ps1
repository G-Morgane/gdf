<#
  Forever Guild Export : installe l'addon de la guilde dans WoW Forever.
  Version officier (jeton d'envoi embarque) : active aussi l'envoi automatique au site, pour toute la guilde.
  Version membres (sans jeton) : l'addon seul, qui partage les infos du joueur avec la guilde en jeu.

  Utilisation : clic droit sur le fichier > Executer avec PowerShell.
    -Desinstaller : arrete et retire l'envoi automatique (l'addon reste installe)
    -Once         : un seul envoi des fichiers modifies (tests)
    -Sync         : l'envoi automatique lui-meme (lance a l'ouverture de session Windows)

  Modele : scripts/installer/build.ts remplace les valeurs __...__ et la liste des fichiers de l'addon.
#>
param([switch]$Sync, [switch]$Once, [switch]$Desinstaller)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
# Pas de barre de progression : inutile dans la console invisible de la surveillance, et plus rapide
$ProgressPreference = 'SilentlyContinue'

$AddonName = 'ForeverGuildExport'
$AddonVersion = '__ADDON_VERSION__'
$UploadUrl = '__UPLOAD_URL__'
$UploadToken = '__UPLOAD_TOKEN__'
$AddonFiles = [ordered]@{
  # __ADDON_FILES__
}

$Data = Join-Path $env:LOCALAPPDATA $AddonName
$SyncScript = Join-Path $Data 'gdf-sync.ps1'
$ConfigFile = Join-Path $Data 'config.json'
$StateFile = Join-Path $Data 'envois.json'
$LogFile = Join-Path $Data 'journal.txt'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$RunValue = 'GDF ForeverGuildExport'

function Write-Color([string]$Text, [string]$Color = 'Gray') { Write-Host $Text -ForegroundColor $Color }

# ---------- Dossier du jeu ----------

# Dossier _forever_ a partir de ce que la personne colle : racine WoW, _forever_, Interface ou AddOns
function Resolve-Forever([string]$Path) {
  $p = $Path.Trim().Trim('"')
  # Battle.net ecrit des / : chemin Windows propre pour le journal et config.json
  try { $p = [IO.Path]::GetFullPath($p) } catch { return $null }
  for ($i = 0; $i -lt 4 -and $p; $i++) {
    if ([IO.Path]::GetFileName($p) -eq '_forever_' -and (Test-Path -LiteralPath $p)) { return $p }
    $f = [IO.Path]::Combine($p, '_forever_')
    if (Test-Path -LiteralPath $f) { return $f }
    $p = [IO.Path]::GetDirectoryName($p)
  }
  return $null
}

function Find-Forever {
  $candidates = @()
  # Battle.net note les dossiers d'installation en clair dans product.db
  $db = Join-Path $env:ProgramData 'Battle.net\Agent\product.db'
  if (Test-Path -LiteralPath $db) {
    $text = [Text.Encoding]::GetEncoding(28591).GetString([IO.File]::ReadAllBytes($db))
    $candidates += [regex]::Matches($text, '[A-Za-z]:[\\/][^\x00-\x1f"]{3,200}') | ForEach-Object { $_.Value } | Where-Object { $_ -match 'world of warcraft' }
  }
  foreach ($drive in 'C', 'D', 'E', 'F', 'G', 'H') {
    foreach ($base in 'Program Files (x86)', 'Program Files', '', 'Games', 'Jeux', 'Blizzard', 'Battle.net') {
      $candidates += [IO.Path]::Combine("${drive}:\", $base, 'World of Warcraft')
    }
  }
  foreach ($c in $candidates) {
    try { $f = Resolve-Forever $c; if ($f) { return $f } } catch {}
  }
  return $null
}

function Read-Forever {
  Write-Color "Je n'ai pas trouvé World of Warcraft Forever tout seul." Yellow
  Write-Host 'Colle le chemin du dossier du jeu (par exemple D:\Jeux\World of Warcraft), puis Entrée.'
  for ($i = 0; $i -lt 3; $i++) {
    $answer = Read-Host 'Dossier du jeu'
    if (-not $answer) { return $null }
    $f = Resolve-Forever $answer
    if ($f) { return $f }
    Write-Color "Pas de dossier _forever_ dans « $answer ». Réessaie." Red
  }
  return $null
}

# ---------- Addon ----------

function Get-InstalledVersion([string]$Dir) {
  $toc = Join-Path $Dir "$AddonName.toc"
  if (-not (Test-Path -LiteralPath $toc)) { return $null }
  $m = Select-String -LiteralPath $toc -Pattern '^## Version:\s*(.+)$' | Select-Object -First 1
  if ($m) { return $m.Matches[0].Groups[1].Value.Trim() } else { return '?' }
}

function Install-Addon([string]$Forever) {
  $target = Join-Path $Forever "Interface\AddOns\$AddonName"
  $before = Get-InstalledVersion $target
  # Remplace le dossier : pas de vieux fichiers qui trainent d'une version precedente
  if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
  foreach ($rel in $AddonFiles.Keys) {
    $file = Join-Path $target $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $file -Parent) | Out-Null
    [IO.File]::WriteAllBytes($file, [Convert]::FromBase64String($AddonFiles[$rel]))
  }
  return @{ Target = $target; Before = $before }
}

# ---------- Envoi automatique : installation ----------

function Stop-Sync {
  Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*gdf-sync.ps1*' -and $_.ProcessId -ne $PID } |
    ForEach-Object {
      $parent = Get-CimInstance Win32_Process -Filter "ProcessId = $($_.ParentProcessId)" -ErrorAction SilentlyContinue
      Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
      # Et la console invisible (conhost --headless) des premieres versions de l'installeur
      if ($parent -and $parent.Name -eq 'conhost.exe') { Stop-Process -Id $parent.ProcessId -Force -ErrorAction SilentlyContinue }
      # Attendre la vraie fin : sinon la nouvelle surveillance trouve le verrou encore pris
      Wait-Process -Id $_.ProcessId -Timeout 10 -ErrorAction SilentlyContinue
    }
}

function Get-SyncCommand {
  # PowerShell masque (au plus un bref clignotement a l'ouverture de session). Pas conhost --headless :
  # Windows y gele le processus au bout de quelques secondes (tous ses threads suspendus)
  "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$SyncScript`" -Sync"
}

function Install-Sync([string]$Forever) {
  Stop-Sync
  New-Item -ItemType Directory -Force -Path $Data | Out-Null
  if ($PSCommandPath -ne $SyncScript) { Copy-Item -LiteralPath $PSCommandPath -Destination $SyncScript -Force }
  Unblock-File -LiteralPath $SyncScript -ErrorAction SilentlyContinue
  @{ forever = $Forever } | ConvertTo-Json | Set-Content -LiteralPath $ConfigFile -Encoding UTF8
  Set-ItemProperty -Path $RunKey -Name $RunValue -Value (Get-SyncCommand)
  Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$SyncScript`" -Sync" -WindowStyle Hidden
}

function Uninstall-Sync {
  Stop-Sync
  Remove-ItemProperty -Path $RunKey -Name $RunValue -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 500
  if (Test-Path -LiteralPath $Data) { Remove-Item -LiteralPath $Data -Recurse -Force }
}

# ---------- Envoi automatique : surveillance ----------

function Write-Log([string]$Text) {
  try {
    if ((Test-Path -LiteralPath $LogFile) -and (Get-Item -LiteralPath $LogFile).Length -gt 1MB) { Clear-Content -LiteralPath $LogFile }
    Add-Content -LiteralPath $LogFile -Value "$(Get-Date -Format 'dd/MM/yyyy HH:mm:ss') $Text" -Encoding UTF8
  } catch {}
  if ($Once) { Write-Host $Text }
}

function Send-File([string]$File) {
  try {
    $bytes = [IO.File]::ReadAllBytes($File)
    $r = Invoke-RestMethod -Uri "$UploadUrl/api/addon/upload" -Method Post -UseBasicParsing -TimeoutSec 60 `
      -Headers @{ Authorization = "Bearer $UploadToken" } -ContentType 'text/plain; charset=utf-8' -Body $bytes
    Write-Log "Envoyé : $($r.roster) membres du roster, $($r.characters) perso(s), $($r.members) stuff(s) de membres, $($r.loot.created) butin(s)"
    return $true
  } catch {
    $status = $null
    try { $status = [int]$_.Exception.Response.StatusCode } catch {}
    if ($status) { Write-Log "Envoi refusé ($status) : $($_.ErrorDetails.Message)" } else { Write-Log "Échec de l'envoi : $($_.Exception.Message)" }
    return $false
  }
}

function Start-SyncLoop {
  New-Item -ItemType Directory -Force -Path $Data | Out-Null
  # Une seule surveillance a la fois (ouverture de session + relance de l'installeur)
  $mutex = New-Object Threading.Mutex($false, 'Local\GDF-ForeverGuildExport-sync')
  if (-not $Once) {
    $owned = $false
    # Verrou abandonne par une surveillance arretee de force (reinstallation) : il nous revient
    try { $owned = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owned = $true }
    if (-not $owned) { return }
  }

  $forever = $null
  try { $forever = (Get-Content -LiteralPath $ConfigFile -Raw | ConvertFrom-Json).forever } catch {}
  if (-not $forever) { $forever = Find-Forever }
  if (-not $forever) { Write-Log "Dossier du jeu inconnu : relance l'installeur."; return }

  $sent = @{}
  try { (Get-Content -LiteralPath $StateFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $sent[$_.Name] = [string]$_.Value } } catch {}
  $retryAt = @{}
  if (-not $Once) { Write-Log "Surveillance des comptes dans $forever" }

  while ($true) {
    $files = Get-ChildItem -Path (Join-Path $forever "WTF\Account\*\SavedVariables\$AddonName.lua") -ErrorAction SilentlyContinue
    foreach ($f in $files) {
      $stamp = [string]$f.LastWriteTimeUtc.Ticks
      if ($sent[$f.FullName] -eq $stamp) { continue }
      # Le jeu ecrit le fichier d'un bloc au /reload ou a la deconnexion : on attend qu'il soit stable
      if (-not $Once -and ((Get-Date).ToUniversalTime() - $f.LastWriteTimeUtc).TotalSeconds -lt 3) { continue }
      # Apres un echec (pas de reseau, site indisponible), nouvel essai 10 min plus tard
      if ($retryAt[$f.FullName] -and (Get-Date) -lt $retryAt[$f.FullName]) { continue }
      if (Send-File $f.FullName) {
        $sent[$f.FullName] = $stamp
        $retryAt.Remove($f.FullName)
        $sent | ConvertTo-Json | Set-Content -LiteralPath $StateFile -Encoding UTF8
      } else {
        $retryAt[$f.FullName] = (Get-Date).AddMinutes(10)
      }
    }
    if ($Once) { return }
    Start-Sleep -Seconds 5
  }
}

# ---------- Installation interactive ----------

function Invoke-Install {
  Write-Color "Forever Guild Export $AddonVersion — addon de la guilde$(if ($UploadToken) { ' et envoi automatique au site' })" Yellow
  Write-Host ''
  $forever = Find-Forever
  if (-not $forever) { $forever = Read-Forever }
  if (-not $forever) { Write-Color 'Installation annulée : dossier du jeu introuvable.' Red; return }
  Write-Color "Jeu trouvé : $forever" DarkGray

  $r = Install-Addon $forever
  Write-Host ''
  if ($r.Before -eq $AddonVersion) { Write-Color "✔ Addon réinstallé (version $AddonVersion)" Green }
  elseif ($r.Before) { Write-Color "✔ Addon mis à jour : $($r.Before) → $AddonVersion" Green }
  else { Write-Color "✔ Addon installé (version $AddonVersion)" Green }
  Write-Color $r.Target DarkGray

  if ($UploadToken) {
    Install-Sync $forever
    Write-Color "✔ Envoi automatique au site activé ($UploadUrl)" Green
    Write-Color "Il démarre avec Windows, sans fenêtre, et envoie les infos de la guilde à chaque /reload ou déconnexion." DarkGray
    Write-Color "Journal : $LogFile" DarkGray
  } else {
    # Version membres : l'addon partage les infos en jeu, un officier les envoie au site pour toute la guilde
    Write-Color "L'addon partage tes infos (stuff, talents, métiers) avec la guilde en jeu : rien d'autre à installer." DarkGray
  }
  Write-Host ''
  if (Get-Process -Name Wow -ErrorAction SilentlyContinue) {
    Write-Color "Le jeu est ouvert : relance-le complètement pour charger l'addon." Yellow
  } else {
    Write-Host "Lance le jeu : tout se fait tout seul, il n'y a rien d'autre à faire."
  }
}

if (($Sync -or $Once) -and -not $UploadToken) {
  Write-Host "Cette version installe seulement l'addon : l'envoi au site se fait depuis le poste d'un officier."
} elseif ($Sync -or $Once) {
  Start-SyncLoop
} else {
  try {
    if ($Desinstaller) {
      Uninstall-Sync
      Write-Color "✔ Envoi automatique arrêté et retiré. L'addon reste installé dans le jeu." Green
    } else {
      Invoke-Install
    }
  } catch {
    Write-Color "Erreur : $($_.Exception.Message)" Red
    Write-Host 'Si Windows refuse l''écriture : ferme le jeu et relance le script.'
  }
  Write-Host ''
  Read-Host 'Appuie sur Entrée pour fermer' | Out-Null
}
