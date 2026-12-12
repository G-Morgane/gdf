-- ForeverGuildExport : collecte roster, equipement, talents, metiers, recettes, de soi et des membres de guilde.
-- /fge          ouvre la fenetre d'export (copier le JSON)
-- /fge scan     force un scan du roster et du personnage
-- /fge butin    nombre d'objets de raid notes ; /fge purge les efface (apres upload)
-- /fge membres nombre de membres de guilde connus (recus d'un autre addon ou inspectes)
-- /fge inspect  active ou coupe l'inspection automatique des membres de guilde a portee
-- /fge reinspect reinspecte tout de suite les membres a portee (sans attendre le delai de 30 min)
-- Rien a faire pour les membres : l'addon partage leurs donnees tout seul (voir « membres de guilde »).
-- Compatible API moderne (C_TradeSkillUI) avec repli sur l'API Classic (GetTradeSkillInfo).
local ADDON, ns = ...

-- Le client Forever range les fonctions d'objet dans C_Item (API moderne) : repli sur les deux
local C_Item = C_Item or {}
local GetItemInfo = GetItemInfo or C_Item.GetItemInfo
local GetItemStats = GetItemStats or C_Item.GetItemStats
local GetDetailedItemLevelInfo = GetDetailedItemLevelInfo or C_Item.GetDetailedItemLevelInfo

-- Le jeu charge les donnees sauvegardees APRES l'execution de ce fichier (ADDON_LOADED) :
-- les champs manquants sont donc completes ici et de nouveau a ADDON_LOADED.
local function initDB()
  ForeverGuildExportDB = ForeverGuildExportDB or {}
  local db = ForeverGuildExportDB
  -- Version 2 : noms complets (prenom + nom). Les donnees de personnages d'avant sont refaites automatiquement.
  if (db.version or 1) < 2 then db.characters = {}; db.members = {} end
  db.version = 2
  db.roster = db.roster or {}
  db.characters = db.characters or {}
  db.loot = db.loot or {}
  db.members = db.members or {}
  db.inspected = nil -- ancien format
  db.debugTalents = nil
  if db.inspectEnabled == nil then db.inspectEnabled = true end
end
initDB()

local SLOTS = {
  [1] = 'HEAD', [2] = 'NECK', [3] = 'SHOULDER', [4] = 'SHIRT', [5] = 'CHEST', [6] = 'WAIST', [7] = 'LEGS', [8] = 'FEET',
  [9] = 'WRIST', [10] = 'HANDS', [11] = 'FINGER_1', [12] = 'FINGER_2', [13] = 'TRINKET_1', [14] = 'TRINKET_2',
  [15] = 'BACK', [16] = 'MAIN_HAND', [17] = 'OFF_HAND', [18] = 'RANGED', [19] = 'TABARD'
}

-- Sur Forever, les personnages ont un prenom et un nom (« Shaelin Galathynius ») : UnitFullName renvoie
-- les deux morceaux comme si le nom de famille etait le royaume. On recolle le nom complet, et le royaume
-- vaut 'forever' comme dans le roster de guilde (dont les noms n'ont pas de suffixe -Royaume).
local function unitIdentity(unit)
  local first, second = UnitFullName(unit)
  if not first then return nil end
  local realm = GetNormalizedRealmName and GetNormalizedRealmName()
  if second and second ~= '' and second ~= realm then return first .. ' ' .. second, 'forever' end
  return first, 'forever'
end

local function playerKey()
  return unitIdentity('player')
end

local function currentCharacter()
  local name, realm = playerKey()
  local key = name .. '-' .. realm
  local db = ForeverGuildExportDB.characters
  db[key] = db[key] or { name = name, realm = realm, equipment = {}, professions = {}, recipes = {} }
  local c = db[key]
  local _, classFile = UnitClass('player')
  local _, raceFile = UnitRace('player')
  c.className = classFile
  c.race = raceFile
  c.level = UnitLevel('player')
  c.exportedAt = GetServerTime and GetServerTime() or time()
  return c
end

-- ---------- equipement ----------
-- Lit l'equipement d'une unite ('player', ou un joueur en cours d'inspection).
-- Renvoie aussi le nombre d'objets pas encore en cache. A l'inspection, le jeu donne l'id de chaque objet
-- (GetInventoryItemID) avant son lien, qui n'arrive qu'une fois l'objet en cache : un objet sans lien est
-- garde avec son seul id (nom, niveau et stats completes a l'export par enrichEquipment) et compte comme manquant.
local GetInventoryItemID = GetInventoryItemID
local function readEquipment(unit)
  local equipment, total, count, missing = {}, 0, 0, 0
  for slot = 1, 19 do
    if slot ~= 4 and slot ~= 19 then
      local link = GetInventoryItemLink(unit, slot)
      local itemId = link and tonumber(link:match('item:(%d+)')) or (GetInventoryItemID and GetInventoryItemID(unit, slot))
      if itemId then
        local itemName, quality, ilvl, stats
        if link then
          local _
          itemName, _, quality = GetItemInfo(link)
          ilvl = GetDetailedItemLevelInfo and GetDetailedItemLevelInfo(link) or select(4, GetItemInfo(link))
          -- Stats brutes du jeu (cles ITEM_MOD_*_SHORT, RESISTANCE*_NAME), converties cote serveur
          stats = GetItemStats and GetItemStats(link) or nil
        else
          local _
          itemName, _, quality, ilvl = GetItemInfo(itemId)
        end
        if not link or not itemName then missing = missing + 1 end
        equipment[#equipment + 1] = { slot = SLOTS[slot], itemId = itemId, name = itemName or (link and link:match('%[(.-)%]')) or '', itemLevel = ilvl, quality = quality, link = link, stats = stats }
        if ilvl then total = total + ilvl; count = count + 1 end
      end
    end
  end
  return equipment, count > 0 and total / count or nil, missing
end

local function scanEquipment()
  local c = currentCharacter()
  local equipment, avg = readEquipment('player')
  -- A la deconnexion le jeu ne renvoie deja plus les objets portes : un scan vide n'efface rien
  if #equipment == 0 then return end
  c.equipment = equipment
  if avg then c.averageItemLevel = avg end
end

-- ---------- metiers (niveaux) ----------
local function scanProfessionLevels()
  local c = currentCharacter()
  c.professions = {}
  if GetProfessions then
    local p1, p2, _, fishing, cooking, firstAid = GetProfessions()
    for _, idx in ipairs({ p1, p2, fishing, cooking, firstAid }) do
      if idx then
        local name, _, skill, maxSkill, _, _, skillLine = GetProfessionInfo(idx)
        c.professions[#c.professions + 1] = { name = name, skillLineId = skillLine, skill = skill, maxSkill = maxSkill }
      end
    end
  elseif GetNumSkillLines then
    -- API Classic : parcours de la fenetre de competences
    for i = 1, GetNumSkillLines() do
      local name, isHeader, _, rank, _, _, maxRank = GetSkillLineInfo(i)
      if not isHeader and maxRank and maxRank > 1 and rank then
        c.professions[#c.professions + 1] = { name = name, skill = rank, maxSkill = maxRank }
      end
    end
  end
end

-- ---------- recettes (fenetre de metier ouverte) ----------
local function setRecipes(c, professionName, list)
  local kept = {}
  for _, r in ipairs(c.recipes) do if r.professionName ~= professionName then kept[#kept + 1] = r end end
  for _, r in ipairs(list) do kept[#kept + 1] = r end
  c.recipes = kept
end

local function scanTradeSkill()
  local c = currentCharacter()
  if C_TradeSkillUI and C_TradeSkillUI.GetAllRecipeIDs then
    local professionName
    if C_TradeSkillUI.GetBaseProfessionInfo then
      local info = C_TradeSkillUI.GetBaseProfessionInfo()
      professionName = info and info.professionName
    end
    -- Nom vide a la premiere ouverture de la fenetre (donnees pas encore chargees) : autre API, sinon rien
    if (not professionName or professionName == '') and C_TradeSkillUI.GetTradeSkillLine then
      local _, name = C_TradeSkillUI.GetTradeSkillLine()
      professionName = name
    end
    if (not professionName or professionName == '') and GetTradeSkillLine then
      professionName = GetTradeSkillLine()
    end
    if not professionName or professionName == '' or professionName == 'UNKNOWN' then return end
    local list = {}
    for _, recipeId in ipairs(C_TradeSkillUI.GetAllRecipeIDs()) do
      local info = C_TradeSkillUI.GetRecipeInfo(recipeId)
      if info and info.learned then
        local itemLink = C_TradeSkillUI.GetRecipeItemLink and C_TradeSkillUI.GetRecipeItemLink(recipeId)
        list[#list + 1] = { professionName = professionName, recipeId = recipeId, recipeName = info.name, itemId = itemLink and tonumber(itemLink:match('item:(%d+)')) or nil }
      end
    end
    setRecipes(c, professionName, list)
  elseif GetNumTradeSkills then
    local professionName = GetTradeSkillLine()
    if not professionName or professionName == 'UNKNOWN' then return end
    local list = {}
    for i = 1, GetNumTradeSkills() do
      local name, kind = GetTradeSkillInfo(i)
      if name and kind ~= 'header' then
        local link = GetTradeSkillItemLink(i)
        -- Lien de la recette (« enchant:20034 ») : id du sort, qui donne la fiche Wowhead (composants, nom anglais)
        local recipeLink = GetTradeSkillRecipeLink and GetTradeSkillRecipeLink(i)
        list[#list + 1] = {
          professionName = professionName, recipeName = name,
          recipeId = recipeLink and tonumber(recipeLink:match('enchant:(%d+)')) or nil,
          itemId = link and tonumber(link:match('item:(%d+)')) or nil
        }
      end
    end
    setRecipes(c, professionName, list)
  end
end

-- ---------- roster de guilde ----------
local function scanRoster()
  if not IsInGuild() then return end
  local n = GetNumGuildMembers()
  if not n or n == 0 then return end
  local roster = {}
  for i = 1, n do
    local fullName, rank, rankIndex, level, _, _, note, officerNote, online, _, classFile, _, _, _, _, _, guid = GetGuildRosterInfo(i)
    if fullName then
      local name, realm = strsplit('-', fullName)
      local lastOnline
      if online then lastOnline = GetServerTime and GetServerTime() or time()
      elseif GetGuildRosterLastOnline then
        local years, months, days, hours = GetGuildRosterLastOnline(i)
        if years then lastOnline = (GetServerTime and GetServerTime() or time()) - (((years * 365 + months * 30 + days) * 24 + hours) * 3600) end
      end
      roster[#roster + 1] = { name = name, realm = realm or 'forever', className = classFile, level = level, rank = rank, rankIndex = rankIndex, note = note, officerNote = officerNote, lastOnline = lastOnline }
    end
  end
  ForeverGuildExportDB.roster = roster
end

-- ---------- butin de raid ----------
-- Lit les messages de butin du chat (« X recoit le butin : [objet] ») en raid et note les objets
-- de qualite epique ou plus. Le site les propose ensuite comme attributions a valider.
local LOOT_MIN_QUALITY = 4
local LOOT_MAX_ENTRIES = 500

-- Format localise du jeu (ex. LOOT_ITEM) vers motif Lua ; gere %s, %d et les formes positionnelles %1$s
local function toPattern(fmt)
  if not fmt then return nil end
  local p = fmt:gsub('([%(%)%.%+%-%*%?%[%]%^%$])', '%%%1')
  -- apres echappement, « %1$s » est devenu « %1%$s »
  p = p:gsub('%%%d%%%$s', '(.+)'):gsub('%%s', '(.+)'):gsub('%%%d%%%$d', '(%%d+)'):gsub('%%d', '(%%d+)')
  return '^' .. p .. '$'
end
local LOOT_OTHER = { toPattern(LOOT_ITEM_MULTIPLE), toPattern(LOOT_ITEM) }
local LOOT_SELF = { toPattern(LOOT_ITEM_SELF_MULTIPLE), toPattern(LOOT_ITEM_SELF) }

local function parseLoot(msg)
  for _, pat in ipairs(LOOT_SELF) do
    local link = pat and msg:match(pat)
    if link then return (playerKey()), link end
  end
  for _, pat in ipairs(LOOT_OTHER) do
    local who, link = nil, nil
    if pat then who, link = msg:match(pat) end
    if who and link then return who, link end
  end
end

local function onLoot(msg)
  if not IsInRaid() then return end
  local _, instanceType = IsInInstance()
  if instanceType ~= 'raid' then return end
  local who, link = parseLoot(msg)
  if not who or not link or not link:find('|Hitem:') then return end
  local name, _, quality, ilvl, _, _, _, _, equipLoc = GetItemInfo(link)
  quality = quality or (C_Item and C_Item.GetItemQualityByID and C_Item.GetItemQualityByID(link))
  if (quality or 0) < LOOT_MIN_QUALITY then return end
  local zone = GetInstanceInfo()
  local list = ForeverGuildExportDB.loot
  list[#list + 1] = {
    player = strsplit('-', who), itemId = tonumber(link:match('item:(%d+)')), name = name or link:match('%[(.-)%]') or '',
    quality = quality, itemLevel = ilvl, equipLoc = equipLoc, zone = zone,
    at = GetServerTime and GetServerTime() or time(), stats = GetItemStats and GetItemStats(link) or nil
  }
  while #list > LOOT_MAX_ENTRIES do table.remove(list, 1) end
end

-- ---------- talents ----------
-- Points par arbre. isInspect = true pour l'unite inspectee (si le client le permet).
local function readTalents(isInspect)
  local out = {}
  if not GetNumTalentTabs or not GetTalentTabInfo then return out end
  local okN, n = pcall(GetNumTalentTabs, isInspect)
  if not okN or not n then return out end
  local total = 0
  for i = 1, n do
    local r = { pcall(GetTalentTabInfo, i, isInspect) }
    if r[1] then
      -- Classic : name, icon, pointsSpent ; API moderne : id, name, description, icon, pointsSpent
      local name, points
      if type(r[2]) == 'string' then name, points = r[2], r[4] else name, points = r[3], r[6] end
      if name and type(points) == 'number' then out[#out + 1] = { name = name, points = points }; total = total + points end
    end
  end
  if total == 0 then return {} end
  return out
end

-- Specialisation (systeme de talents moderne du client Forever) : nom localise, ex. « Précision »
-- Specialisation deduite des talents. Sur Forever, le jeu n'a qu'une spe par classe (« Chasseur ») et un
-- seul arbre de talents moderne (C_Traits) qui reprend les trois arbres Classic cote a cote :
-- on regroupe les noeuds par colonne (posX) en trois branches, la branche la plus remplie donne la spe.
local BRANCHES = {
  WARRIOR = { 'Armes', 'Fureur', 'Protection' }, PALADIN = { 'Sacré', 'Protection', 'Vindicte' },
  HUNTER = { 'Maîtrise des bêtes', 'Précision', 'Survie' }, ROGUE = { 'Assassinat', 'Combat', 'Finesse' },
  PRIEST = { 'Discipline', 'Sacré', 'Ombre' }, SHAMAN = { 'Élémentaire', 'Amélioration', 'Restauration' },
  MAGE = { 'Arcanes', 'Feu', 'Givre' }, WARLOCK = { 'Affliction', 'Démonologie', 'Destruction' },
  DRUID = { 'Équilibre', 'Combat farouche', 'Restauration' }
}
local BRANCH_GAP = 1500 -- ecart horizontal minimal entre deux branches (les colonnes d'une branche sont espacees de 600)

local function specFromTraits(configID, classFile)
  local names = classFile and BRANCHES[classFile]
  if not names or not configID or not C_Traits then
    ForeverGuildExportDB.specError = 'classe=' .. tostring(classFile) .. ' config=' .. tostring(configID) .. ' C_Traits=' .. tostring(C_Traits)
    return nil
  end
  local ok, spec = pcall(function()
    local info = C_Traits.GetConfigInfo(configID)
    if not info or not info.treeIDs then return nil end
    local nodes = {}
    for _, treeID in ipairs(info.treeIDs) do
      for _, nodeID in ipairs(C_Traits.GetTreeNodes(treeID)) do
        local n = C_Traits.GetNodeInfo(configID, nodeID)
        if n and n.ID and n.ID ~= 0 and n.posX then nodes[#nodes + 1] = { x = n.posX, rank = n.ranksPurchased or n.activeRank or 0 } end
      end
    end
    table.sort(nodes, function(p, q) return p.x < q.x end)
    local clusters, cur = {}, nil
    for _, n in ipairs(nodes) do
      if not cur or n.x - cur.last > BRANCH_GAP then cur = { count = 0, points = 0 }; clusters[#clusters + 1] = cur end
      cur.count, cur.points, cur.last = cur.count + 1, cur.points + n.rank, n.x
    end
    -- Les noeuds isoles (position aberrante) ne forment pas une branche
    local branches = {}
    for _, c in ipairs(clusters) do if c.count >= 3 then branches[#branches + 1] = c end end
    if #branches ~= 3 then error(#nodes .. ' noeud(s), ' .. #branches .. ' branche(s)') end
    local best, bestPoints = nil, 0
    for i, c in ipairs(branches) do if c.points > bestPoints then best, bestPoints = i, c.points end end
    return best and names[best]
  end)
  -- Raison d'un echec, gardee dans le fichier sauvegarde pour diagnostic
  ForeverGuildExportDB.specError = (not ok) and tostring(spec) or (not spec and 'aucun point') or nil
  return ok and spec or nil
end

-- unit = 'player', ou l'unite inspectee (apres INSPECT_READY)
local function readSpec(unit)
  local _, classFile = UnitClass(unit)
  local configID
  if unit == 'player' then
    configID = C_ClassTalents and C_ClassTalents.GetActiveConfigID and C_ClassTalents.GetActiveConfigID()
  else
    configID = Constants and Constants.TraitConsts and Constants.TraitConsts.INSPECT_TRAIT_CONFIG_ID or -1
  end
  return specFromTraits(configID, classFile)
end

local function scanTalents()
  local c = currentCharacter()
  local t = readTalents(false)
  if #t > 0 then c.talents = t end
  c.spec = readSpec('player') or c.spec
end

-- ---------- membres de guilde ----------
-- Deux sources, sans aucune action des joueurs :
-- 1. Diffusion : chaque addon envoie a la guilde (canal d'addon, invisible) le stuff, les talents,
--    les metiers et les recettes de son personnage, a la connexion, apres un changement de stuff,
--    et quand un autre addon le demande. Tout addon qui recoit stocke : n'importe quel export
--    contient donc toute la guilde vue par l'addon.
-- 2. Inspection : pour les membres sans addon, inspection un par un quand ils sont a portee
--    (groupe, raid, cible, survol), hors combat. Le serveur limite les inspections.
local PREFIX = 'FGE1'
local INSPECT_INTERVAL = 2
local INSPECT_REFRESH = 30 * 60
local INSPECT_PARTIAL_REFRESH = 2 * 60 -- stuff incomplet (objets pas en cache) : on reinspecte vite
local INSPECT_RETRIES = 5 -- relectures espacees de INSPECT_RETRY_DELAY en attendant le cache
local INSPECT_RETRY_DELAY = 0.7
local INSPECT_TIMEOUT = 10
local SEND_INTERVAL = 1.2 -- le jeu limite les messages d'addon a environ un par seconde
local CHUNK = 230
local REPLY_COOLDOWN = 5 * 60

local function now() return GetServerTime and GetServerTime() or time() end

local function memberRecord(name, realm)
  local key = name .. '-' .. realm
  local db = ForeverGuildExportDB.members
  db[key] = db[key] or { name = name, realm = realm }
  return db[key]
end

-- Complete nom, qualite, niveau d'objet et stats des objets recus par id (cache client).
local function enrichEquipment(equipment)
  local total, count = 0, 0
  for _, e in ipairs(equipment) do
    if e.itemId and e.itemId > 0 and (not e.name or e.name == '' or not e.quality) then
      local name, link, quality, ilvl = GetItemInfo(e.itemId)
      if name then
        e.name, e.quality, e.itemLevel, e.link = name, quality, ilvl, link
        e.stats = GetItemStats and GetItemStats(link) or nil
      end
    end
    if e.itemLevel then total = total + e.itemLevel; count = count + 1 end
  end
  return count > 0 and total / count or nil
end

-- Encodage compact : champs separes par ^, entrees par ~, valeurs par #
local function encodeSelf(full)
  local c = currentCharacter()
  local f = { 'V=1', 'L=' .. (c.level or 0), 'C=' .. (c.className or ''), 'R=' .. (c.race or ''), 'S=' .. c.exportedAt, 'Z=' .. (c.spec or '') }
  local list = {}
  for _, t in ipairs(c.talents or {}) do list[#list + 1] = t.name .. '#' .. t.points end
  f[#f + 1] = 'T=' .. table.concat(list, '~')
  list = {}
  for _, e in ipairs(c.equipment or {}) do
    local enchant = e.link and e.link:match('item:%d+:(%d*)') or ''
    list[#list + 1] = e.slot .. '#' .. e.itemId .. '#' .. enchant
  end
  f[#f + 1] = 'E=' .. table.concat(list, '~')
  list = {}
  for _, p in ipairs(c.professions or {}) do list[#list + 1] = p.name .. '#' .. (p.skill or 0) .. '#' .. (p.maxSkill or 0) end
  f[#f + 1] = 'P=' .. table.concat(list, '~')
  if full then
    list = {}
    for _, r in ipairs(c.recipes or {}) do list[#list + 1] = r.professionName .. '#' .. r.recipeName .. '#' .. (r.itemId or '') .. '#' .. (r.recipeId or '') end
    f[#f + 1] = 'X=' .. table.concat(list, '~')
  end
  return table.concat(f, '^')
end

local function entries(v)
  local out = {}
  if not v or v == '' then return out end
  for entry in v:gmatch('[^~]+') do
    local parts = {}
    for part in (entry .. '#'):gmatch('([^#]*)#') do parts[#parts + 1] = part end
    out[#out + 1] = parts
  end
  return out
end

local function decodeMember(sender, body)
  local name, realm = strsplit('-', sender)
  if name == playerKey() then return end -- notre propre envoi renvoye par le canal
  realm = realm or 'forever'
  local fields = {}
  for k, v in body:gmatch('(%u)=([^%^]*)') do fields[k] = v end
  local m = memberRecord(name, realm)
  local ts = tonumber(fields.S) or now()
  m.level = tonumber(fields.L) or m.level
  if fields.C and fields.C ~= '' then m.className = fields.C end
  if fields.R and fields.R ~= '' then m.race = fields.R end
  if fields.Z and fields.Z ~= '' then m.spec = fields.Z end
  if fields.T then
    m.talents = {}
    for _, p in ipairs(entries(fields.T)) do m.talents[#m.talents + 1] = { name = p[1], points = tonumber(p[2]) or 0 } end
  end
  if fields.E then
    m.equipment = {}
    for _, p in ipairs(entries(fields.E)) do
      local enchant = p[3] ~= '' and p[3] or nil
      m.equipment[#m.equipment + 1] = { slot = p[1], itemId = tonumber(p[2]) or 0, name = '', enchant = enchant }
    end
    m.averageItemLevel = enrichEquipment(m.equipment)
  end
  if fields.P then
    m.professions = {}
    for _, p in ipairs(entries(fields.P)) do m.professions[#m.professions + 1] = { name = p[1], skill = tonumber(p[2]) or 0, maxSkill = tonumber(p[3]) or 0 } end
  end
  if fields.X then
    m.recipes = {}
    for _, p in ipairs(entries(fields.X)) do m.recipes[#m.recipes + 1] = { professionName = p[1], recipeName = p[2], itemId = tonumber(p[3]), recipeId = tonumber(p[4] or '') } end
  end
  m.exportedAt, m.via, m.hasAddon = ts, 'addon', true
end

-- File d'envoi : un message toutes les SEND_INTERVAL secondes
local outbox, msgSeq, lastFullSent = {}, 0, 0
local function sendTick()
  local msg = table.remove(outbox, 1)
  if msg and IsInGuild() then C_ChatInfo.SendAddonMessage(PREFIX, msg, 'GUILD') end
end

local function broadcastSelf(full)
  if not IsInGuild() then return end
  scanEquipment(); scanTalents()
  local body = encodeSelf(full)
  msgSeq = (msgSeq % 999) + 1
  local n = math.ceil(#body / CHUNK)
  -- Un envoi plus recent remplace les morceaux pas encore partis
  for i = #outbox, 1, -1 do if outbox[i]:sub(1, 1) == 'D' then table.remove(outbox, i) end end
  for i = 1, n do outbox[#outbox + 1] = 'D' .. msgSeq .. ':' .. i .. ':' .. n .. ':' .. body:sub((i - 1) * CHUNK + 1, i * CHUNK) end
  if full then lastFullSent = GetTime() end
end

local inbox = {}
local function onAddonMessage(prefix, msg, channel, sender)
  if prefix ~= PREFIX or channel ~= 'GUILD' then return end
  local me = playerKey()
  if sender == me or strsplit('-', sender) == me then return end
  if msg == 'Q' then
    -- Un autre addon demande les donnees : reponse etalee pour ne pas saturer le canal
    if GetTime() - lastFullSent > REPLY_COOLDOWN then
      lastFullSent = GetTime()
      C_Timer.After(5 + math.random() * 40, function() broadcastSelf(true) end)
    end
    return
  end
  local seq, i, n, chunk = msg:match('^D(%d+):(%d+):(%d+):(.*)$')
  if not seq then return end
  local k = sender .. ':' .. seq
  local buf = inbox[k] or { parts = {}, got = 0, at = GetTime() }
  inbox[k] = buf
  i, n = tonumber(i), tonumber(n)
  if not buf.parts[i] then buf.parts[i] = chunk; buf.got = buf.got + 1 end
  if buf.got == n then
    inbox[k] = nil
    decodeMember(sender, table.concat(buf.parts))
  end
  -- Purge des envois incomplets
  for key, b in pairs(inbox) do if GetTime() - b.at > 120 then inbox[key] = nil end end
end

-- Inspection
local pending -- { unit, guid, startedAt, retried }

-- Joueurs inspectables : cible, survol, focus, groupe ou raid, et tous ceux qui ont une barre de nom
-- affichee (nameplateN : il faut afficher les noms des joueurs amicaux, Maj+V par defaut).
local function candidateUnits()
  local units = { 'target', 'mouseover', 'focus' }
  if IsInRaid() then for i = 1, 40 do units[#units + 1] = 'raid' .. i end
  else for i = 1, 4 do units[#units + 1] = 'party' .. i end end
  if C_NamePlate and C_NamePlate.GetNamePlates then
    for _, plate in ipairs(C_NamePlate.GetNamePlates() or {}) do
      if plate.namePlateUnitToken then units[#units + 1] = plate.namePlateUnitToken end
    end
  else
    for i = 1, 40 do units[#units + 1] = 'nameplate' .. i end
  end
  return units
end

local function unitKey(unit)
  local name, realm = unitIdentity(unit)
  if not name then return nil end
  return name .. '-' .. realm, name, realm
end

local function canInspectNow(unit)
  if not UnitExists(unit) or not UnitIsPlayer(unit) or UnitIsUnit(unit, 'player') then return false end
  if not UnitIsInMyGuild or not UnitIsInMyGuild(unit) then return false end
  if not CanInspect(unit) or not CheckInteractDistance(unit, 1) then return false end
  local key = unitKey(unit)
  local prev = key and ForeverGuildExportDB.members[key]
  local refresh = prev and prev.partial and INSPECT_PARTIAL_REFRESH or INSPECT_REFRESH
  return key ~= nil and not (prev and now() - (prev.exportedAt or 0) < refresh)
end

local function finishInspect()
  pending = nil
  ClearInspectPlayer()
end

local function storeInspect()
  local unit = pending.unit
  if UnitGUID(unit) ~= pending.guid then return finishInspect() end
  local equipment, avg, missing = readEquipment(unit)
  -- Objets pas encore en cache : le client les charge petit a petit, on relit plusieurs fois
  pending.tries = (pending.tries or 0) + 1
  if missing > 0 and pending.tries <= INSPECT_RETRIES then
    -- Demande le chargement des objets connus par leur seul id
    if C_Item.RequestLoadItemDataByID then
      for _, e in ipairs(equipment) do if not e.link then pcall(C_Item.RequestLoadItemDataByID, e.itemId) end end
    end
    local guid = pending.guid
    C_Timer.After(INSPECT_RETRY_DELAY, function() if pending and pending.guid == guid then storeInspect() end end)
    return
  end
  if #equipment > 0 then
    local _, name, realm = unitKey(unit)
    local m = memberRecord(name, realm)
    local _, classFile = UnitClass(unit)
    local _, raceFile = UnitRace(unit)
    m.className, m.race, m.level, m.equipment, m.averageItemLevel, m.exportedAt = classFile, raceFile, UnitLevel(unit), equipment, avg, now()
    -- Toujours des objets sans lien : on garde ce qu'on a et on repassera plus tot
    m.partial = missing > 0 or nil
    local talents = readTalents(true)
    if #talents > 0 then m.talents = talents end
    m.spec = readSpec(unit) or m.spec
    if not m.hasAddon then m.via = 'inspect' end
  end
  finishInspect()
end

local function inspectTick()
  if not ForeverGuildExportDB.inspectEnabled or InCombatLockdown() then return end
  if pending then
    if now() - pending.startedAt > INSPECT_TIMEOUT then finishInspect() end
    return
  end
  -- Ne pas voler l'inspection que le joueur a ouverte lui-meme
  if InspectFrame and InspectFrame:IsShown() then return end
  for _, unit in ipairs(candidateUnits()) do
    if canInspectNow(unit) then
      pending = { unit = unit, guid = UnitGUID(unit), startedAt = now() }
      NotifyInspect(unit)
      return
    end
  end
end

local function memberCounts()
  local total, viaAddon = 0, 0
  for _, m in pairs(ForeverGuildExportDB.members) do
    total = total + 1
    if m.hasAddon then viaAddon = viaAddon + 1 end
  end
  return total, viaAddon
end

-- ---------- export ----------
local function buildPayload()
  local characters = {}
  for _, c in pairs(ForeverGuildExportDB.characters) do characters[#characters + 1] = c end
  local members = {}
  for _, m in pairs(ForeverGuildExportDB.members) do
    if m.equipment then
      local avg = enrichEquipment(m.equipment)
      if avg then m.averageItemLevel = avg end
    end
    members[#members + 1] = m
  end
  return { version = 1, roster = ForeverGuildExportDB.roster, characters = characters, members = members, loot = ForeverGuildExportDB.loot }
end

local frame
local function showExport()
  if not frame then
    frame = CreateFrame('Frame', 'ForeverGuildExportFrame', UIParent, 'BackdropTemplate')
    frame:SetSize(600, 400)
    frame:SetPoint('CENTER')
    frame:SetBackdrop({ bgFile = 'Interface/Tooltips/UI-Tooltip-Background', edgeFile = 'Interface/Tooltips/UI-Tooltip-Border', tile = true, tileSize = 16, edgeSize = 16, insets = { left = 4, right = 4, top = 4, bottom = 4 } })
    frame:SetBackdropColor(0, 0, 0, 0.9)
    frame:SetMovable(true); frame:EnableMouse(true); frame:RegisterForDrag('LeftButton')
    frame:SetScript('OnDragStart', frame.StartMoving); frame:SetScript('OnDragStop', frame.StopMovingOrSizing)
    local title = frame:CreateFontString(nil, 'OVERLAY', 'GameFontNormal')
    title:SetPoint('TOP', 0, -10); title:SetText('Forever Guild Export : Ctrl+A, Ctrl+C, puis colle sur le site')
    local close = CreateFrame('Button', nil, frame, 'UIPanelCloseButton'); close:SetPoint('TOPRIGHT', -4, -4)
    local scroll = CreateFrame('ScrollFrame', nil, frame, 'UIPanelScrollFrameTemplate')
    scroll:SetPoint('TOPLEFT', 12, -32); scroll:SetPoint('BOTTOMRIGHT', -30, 12)
    local edit = CreateFrame('EditBox', nil, scroll)
    edit:SetMultiLine(true); edit:SetFontObject(ChatFontNormal); edit:SetWidth(540); edit:SetAutoFocus(true)
    edit:SetScript('OnEscapePressed', function() frame:Hide() end)
    scroll:SetScrollChild(edit)
    frame.edit = edit
  end
  frame.edit:SetText(ns.toJSON(buildPayload()))
  frame.edit:HighlightText()
  frame:Show()
end

-- ---------- evenements ----------
local equipTimer
local ev = CreateFrame('Frame')
-- Un evenement inconnu du client fait echouer RegisterEvent : on les enregistre un par un
for _, name in ipairs({ 'ADDON_LOADED', 'PLAYER_LOGIN', 'PLAYER_EQUIPMENT_CHANGED', 'GUILD_ROSTER_UPDATE', 'SKILL_LINES_CHANGED', 'TRADE_SKILL_SHOW',
  'TRADE_SKILL_LIST_UPDATE', 'TRADE_SKILL_UPDATE', 'PLAYER_LOGOUT', 'CHAT_MSG_LOOT', 'INSPECT_READY', 'CHAT_MSG_ADDON', 'CHARACTER_POINTS_CHANGED', 'PLAYER_SPECIALIZATION_CHANGED', 'TRAIT_CONFIG_UPDATED' }) do
  pcall(ev.RegisterEvent, ev, name)
end
ev:SetScript('OnEvent', function(_, event, ...)
  if event == 'ADDON_LOADED' then
    if ... == ADDON then initDB() end
  elseif event == 'CHAT_MSG_LOOT' then onLoot(...)
  elseif event == 'CHAT_MSG_ADDON' then onAddonMessage(...)
  elseif event == 'CHARACTER_POINTS_CHANGED' or event == 'PLAYER_SPECIALIZATION_CHANGED' or event == 'TRAIT_CONFIG_UPDATED' then scanTalents()
  elseif event == 'INSPECT_READY' then
    if pending and ... == pending.guid then storeInspect() end
  elseif event == 'PLAYER_LOGIN' then
    initDB()
    C_Timer.After(5, function()
      scanEquipment(); scanProfessionLevels(); scanTalents()
      if C_GuildInfo and C_GuildInfo.GuildRoster then C_GuildInfo.GuildRoster() elseif GuildRoster then GuildRoster() end
    end)
    C_ChatInfo.RegisterAddonMessagePrefix(PREFIX)
    C_Timer.NewTicker(INSPECT_INTERVAL, inspectTick)
    C_Timer.NewTicker(SEND_INTERVAL, sendTick)
    -- Apres le chargement : on envoie nos donnees et on demande celles des autres
    C_Timer.After(20, function()
      broadcastSelf(true)
      if IsInGuild() then table.insert(outbox, 'Q') end
    end)
  elseif event == 'PLAYER_EQUIPMENT_CHANGED' then
    scanEquipment()
    -- Plusieurs changements d'affilee (changement de set) : un seul envoi, sans les recettes
    if not equipTimer then equipTimer = C_Timer.NewTimer(30, function() equipTimer = nil; broadcastSelf(false) end) end
  elseif event == 'PLAYER_LOGOUT' then scanEquipment(); scanTalents()
  elseif event == 'SKILL_LINES_CHANGED' then scanProfessionLevels()
  elseif event == 'GUILD_ROSTER_UPDATE' then scanRoster()
  else C_Timer.After(0.5, scanTradeSkill) end
end)

SLASH_FOREVERGUILDEXPORT1 = '/fge'
SlashCmdList.FOREVERGUILDEXPORT = function(msg)
  msg = (msg or ''):lower()
  if msg == 'scan' then
    scanEquipment(); scanProfessionLevels(); scanTradeSkill()
    if C_GuildInfo and C_GuildInfo.GuildRoster then C_GuildInfo.GuildRoster() elseif GuildRoster then GuildRoster() end
    print('|cff33ff99FGE|r scan termine')
  elseif msg == 'butin' then
    print('|cff33ff99FGE|r ' .. #ForeverGuildExportDB.loot .. ' objet(s) de raid note(s)')
  elseif msg == 'membres' then
    local total, viaAddon = memberCounts()
    print('|cff33ff99FGE|r ' .. total .. ' membre(s) connu(s), dont ' .. viaAddon .. ' avec l\'addon ; inspection ' .. (ForeverGuildExportDB.inspectEnabled and 'activee' or 'desactivee'))
  elseif msg == 'inspect' then
    ForeverGuildExportDB.inspectEnabled = not ForeverGuildExportDB.inspectEnabled
    print('|cff33ff99FGE|r inspection des membres ' .. (ForeverGuildExportDB.inspectEnabled and 'activee' or 'desactivee'))
  elseif msg == 'reinspect' then
    -- Oublie les delais : tous les membres a portee seront reinspectes des maintenant
    for _, m in pairs(ForeverGuildExportDB.members) do if not m.hasAddon then m.exportedAt = 0 end end
    print('|cff33ff99FGE|r les membres a portee vont etre reinspectes (un toutes les ' .. INSPECT_INTERVAL .. ' s)')
  elseif msg == 'purge' then
    ForeverGuildExportDB.loot = {}
    print('|cff33ff99FGE|r butin note efface')
  else
    showExport()
  end
end
