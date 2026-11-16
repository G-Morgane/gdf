-- ForeverGuildExport : collecte roster, equipement, metiers, recettes.
-- /fge          ouvre la fenetre d'export (copier le JSON)
-- /fge scan     force un scan du roster et du personnage
-- /fge butin    nombre d'objets de raid notes ; /fge purge les efface (apres upload)
-- Compatible API moderne (C_TradeSkillUI) avec repli sur l'API Classic (GetTradeSkillInfo).
local ADDON, ns = ...

ForeverGuildExportDB = ForeverGuildExportDB or { version = 1, roster = {}, characters = {} }
ForeverGuildExportDB.loot = ForeverGuildExportDB.loot or {}

local SLOTS = {
  [1] = 'HEAD', [2] = 'NECK', [3] = 'SHOULDER', [4] = 'SHIRT', [5] = 'CHEST', [6] = 'WAIST', [7] = 'LEGS', [8] = 'FEET',
  [9] = 'WRIST', [10] = 'HANDS', [11] = 'FINGER_1', [12] = 'FINGER_2', [13] = 'TRINKET_1', [14] = 'TRINKET_2',
  [15] = 'BACK', [16] = 'MAIN_HAND', [17] = 'OFF_HAND', [18] = 'RANGED', [19] = 'TABARD'
}

local function playerKey()
  local name, realm = UnitFullName('player')
  return name, (realm and realm ~= '' and realm) or GetRealmName() or 'forever'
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
local function scanEquipment()
  local c = currentCharacter()
  c.equipment = {}
  local total, count = 0, 0
  for slot = 1, 19 do
    local link = GetInventoryItemLink('player', slot)
    if link and slot ~= 4 and slot ~= 19 then
      local itemName, _, quality, _, _, _, _, _, _, _, _ = GetItemInfo(link)
      local itemId = tonumber(link:match('item:(%d+)'))
      local ilvl = GetDetailedItemLevelInfo and GetDetailedItemLevelInfo(link) or select(4, GetItemInfo(link))
      -- Stats brutes du jeu (cles ITEM_MOD_*_SHORT, RESISTANCE*_NAME), converties cote serveur
      local stats = GetItemStats and GetItemStats(link) or nil
      c.equipment[#c.equipment + 1] = { slot = SLOTS[slot], itemId = itemId or 0, name = itemName or '', itemLevel = ilvl, quality = quality, link = link, stats = stats }
      if ilvl then total = total + ilvl; count = count + 1 end
    end
  end
  if count > 0 then c.averageItemLevel = total / count end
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
    elseif C_TradeSkillUI.GetTradeSkillLine then
      local _, name = C_TradeSkillUI.GetTradeSkillLine()
      professionName = name
    end
    if not professionName then return end
    local list = {}
    for _, recipeId in ipairs(C_TradeSkillUI.GetAllRecipeIDs()) do
      local info = C_TradeSkillUI.GetRecipeInfo(recipeId)
      if info and info.learned then
        local itemLink = C_TradeSkillUI.GetRecipeItemLink and C_TradeSkillUI.GetRecipeItemLink(recipeId)
        list[#list + 1] = { professionName = professionName, recipeId = recipeId, recipeName = info.name, itemId = itemLink and tonumber(itemLink:match('item:(%d+)')) or nil }
      end
    end
    setRecipes(c, professionName, list)
    print('|cff33ff99FGE|r ' .. professionName .. ' : ' .. #list .. ' recette(s)')
  elseif GetNumTradeSkills then
    local professionName = GetTradeSkillLine()
    if not professionName or professionName == 'UNKNOWN' then return end
    local list = {}
    for i = 1, GetNumTradeSkills() do
      local name, kind = GetTradeSkillInfo(i)
      if name and kind ~= 'header' then
        local link = GetTradeSkillItemLink(i)
        list[#list + 1] = { professionName = professionName, recipeName = name, itemId = link and tonumber(link:match('item:(%d+)')) or nil }
      end
    end
    setRecipes(c, professionName, list)
    print('|cff33ff99FGE|r ' .. professionName .. ' : ' .. #list .. ' recette(s)')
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
  print('|cff33ff99FGE|r roster : ' .. #roster .. ' membre(s)')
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
    if link then return UnitName('player'), link end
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

-- ---------- export ----------
local function buildPayload()
  local characters = {}
  for _, c in pairs(ForeverGuildExportDB.characters) do characters[#characters + 1] = c end
  return { version = 1, roster = ForeverGuildExportDB.roster, characters = characters, loot = ForeverGuildExportDB.loot }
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
local ev = CreateFrame('Frame')
ev:RegisterEvent('PLAYER_LOGIN')
ev:RegisterEvent('PLAYER_EQUIPMENT_CHANGED')
ev:RegisterEvent('GUILD_ROSTER_UPDATE')
ev:RegisterEvent('SKILL_LINES_CHANGED')
ev:RegisterEvent('TRADE_SKILL_SHOW')
ev:RegisterEvent('TRADE_SKILL_LIST_UPDATE')
ev:RegisterEvent('TRADE_SKILL_UPDATE')
ev:RegisterEvent('PLAYER_LOGOUT')
ev:RegisterEvent('CHAT_MSG_LOOT')
ev:SetScript('OnEvent', function(_, event, ...)
  if event == 'CHAT_MSG_LOOT' then onLoot(...)
  elseif event == 'PLAYER_LOGIN' then
    C_Timer.After(5, function()
      scanEquipment(); scanProfessionLevels()
      if C_GuildInfo and C_GuildInfo.GuildRoster then C_GuildInfo.GuildRoster() elseif GuildRoster then GuildRoster() end
    end)
  elseif event == 'PLAYER_EQUIPMENT_CHANGED' or event == 'PLAYER_LOGOUT' then scanEquipment()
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
  elseif msg == 'purge' then
    ForeverGuildExportDB.loot = {}
    print('|cff33ff99FGE|r butin note efface')
  else
    showExport()
  end
end
