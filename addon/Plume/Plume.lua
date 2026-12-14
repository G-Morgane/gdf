-- Plume : remplace les icones des sorts du chasseur et du paladin par le pack peint de l'addon.
-- Barres d'action (Blizzard, Bartender, Dominos, ElvUI), grimoire, buffs et debuffs (joueur, cible, focus, familier).
-- /chi          active ou coupe le pack
-- /chi verif    liste les sorts que le client ne reconnait pas (id a corriger dans scripts/hunter-icons.ts)
-- Les sorts sont reperes par leur nom localise : un seul id (rang 1) couvre tous les rangs.
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"

PlumeDB = PlumeDB or {}
local function enabled() return PlumeDB.enabled ~= false end

-- API d'avant et d'apres 11.0
local function spellName(id)
  if not id then return end
  if GetSpellInfo then return (GetSpellInfo(id)) end
  local info = C_Spell and C_Spell.GetSpellInfo(id)
  return info and info.name
end
local function spellTexture(id)
  if GetSpellTexture then return GetSpellTexture(id) end
  return C_Spell and C_Spell.GetSpellTexture(id)
end
local function auraInfo(unit, index, filter)
  if UnitAura then
    local name, icon = UnitAura(unit, index, filter)
    return name, icon
  end
  local a = C_UnitAuras and C_UnitAuras.GetAuraDataByIndex(unit, index, filter)
  if a then return a.name, a.icon end
end

-- Nom localise -> chemin de l'icone peinte
local byName, byTexture, missing = {}, {}, {}
local function build()
  wipe(byName); wipe(byTexture); wipe(missing)
  for id, file in pairs(ns.SPELLS) do
    local name = spellName(id)
    if name then byName[name] = PATH .. file else missing[#missing + 1] = id end
    -- Icone d'origine du sort : filet de securite pour les macros dont le sort n'est pas reconnu par son nom
    local tex = spellTexture(id)
    if tex then byTexture[tex] = PATH .. file end
  end
  for name, file in pairs(ns.NAMES or {}) do byName[name] = PATH .. file end
end
build()

local function iconForName(name)
  if name and enabled() then return byName[name] end
end
ns.iconForName, ns.spellName = iconForName, spellName -- utilises par OPie.lua

-- Barres d'action ----------------------------------------------------------------------------------------------
local function buttonSlot(b)
  if b._state_type then return b._state_type == "action" and b._state_action or nil end -- LibActionButton
  if b.action and b.action ~= 0 then return b.action end
  if ActionButton_GetPagedID then
    local ok, slot = pcall(ActionButton_GetPagedID, b)
    if ok then return slot end
  end
end

local function iconForAction(slot)
  if not slot or not HasAction(slot) then return end
  local kind, id = GetActionInfo(slot)
  if kind == "spell" then return iconForName(spellName(id)) end
  -- Monture posee depuis le journal des montures (clients qui l'ont)
  if kind == "summonmount" and C_MountJournal and C_MountJournal.GetMountInfoByID then
    local name, spellID = C_MountJournal.GetMountInfoByID(id)
    return iconForName(name) or iconForName(spellName(spellID))
  end
  if kind == "macro" then
    local name, spell = ns.macroSpell(id)
    if not name then
      local tex = GetActionTexture(slot)
      return enabled() and tex and byTexture[tex] or nil
    end
    -- /chi macros perso : garder les icones choisies a la main (seules les macros « ? » changent)
    if PlumeDB.macrosPerso and spell and GetActionTexture(slot) ~= spellTexture(spell) then return end
    return iconForName(name)
  end
end

-- Sort d'une macro : d'abord ce que le jeu en dit (GetMacroSpell suit les conditions [mod], [@cible]...),
-- sinon lecture du texte : premier sort connu du pack apres /cast, /lancer, /use, /castsequence...
local MACRO_CMDS = { cast = true, lancer = true, use = true, utiliser = true, castsequence = true, castrandom = true }
function ns.macroSpell(index)
  if GetMacroSpell then
    local s = GetMacroSpell(index)
    local name = type(s) == "number" and spellName(s) or (type(s) == "string" and s or nil)
    if name and byName[name] then return name, type(s) == "number" and s or nil end
  end
  local body = GetMacroInfo and select(3, GetMacroInfo(index))
  if not body then return end
  for line in body:gmatch("[^\r\n]+") do
    local cmd, rest = line:match("^%s*/(%a+)%s+(.+)$")
    if cmd and MACRO_CMDS[cmd:lower()] then
      for option in rest:gmatch("[^;]+") do
        option = option:gsub("%b[]", ""):gsub("reset=%S+", "")
        for item in option:gmatch("[^,]+") do
          local n = item:gsub("%(.-%)", ""):gsub("^[%s!]+", ""):gsub("%s+$", "")
          if byName[n] then return n end
        end
      end
    end
  end
end

local busy = false
local buttons = {}
local function iconRegion(b)
  local name = b:GetName()
  return b.icon or b.Icon or (name and _G[name .. "Icon"])
end

local function updateButton(b)
  local icon = iconRegion(b)
  if not icon then return end
  local slot = buttonSlot(b)
  local tex = iconForAction(slot)
  busy = true
  if tex then icon:SetTexture(tex)
  elseif slot and HasAction(slot) then icon:SetTexture(GetActionTexture(slot)) end
  busy = false
end

local function hookButton(b)
  if not b or buttons[b] then return end
  local icon = iconRegion(b)
  if not icon then return end
  buttons[b] = true
  -- Chaque fois que l'interface repose l'icone d'origine, on remet la notre par-dessus
  hooksecurefunc(icon, "SetTexture", function(self)
    if busy then return end
    local tex = iconForAction(buttonSlot(b))
    if tex then busy = true; self:SetTexture(tex); busy = false end
  end)
  updateButton(b)
end

local BARS = {
  { "ActionButton", 12 }, { "BonusActionButton", 12 }, { "MultiBarBottomLeftButton", 12 }, { "MultiBarBottomRightButton", 12 },
  { "MultiBarRightButton", 12 }, { "MultiBarLeftButton", 12 }, { "MultiBar5Button", 12 }, { "MultiBar6Button", 12 },
  { "MultiBar7Button", 12 }, { "BT4Button", 180 }, { "DominosActionButton", 168 }
}
local function scanButtons()
  for _, bar in ipairs(BARS) do
    for i = 1, bar[2] do hookButton(_G[bar[1] .. i]) end
  end
  for bar = 1, 15 do -- ElvUI
    for i = 1, 12 do hookButton(_G["ElvUI_Bar" .. bar .. "Button" .. i]) end
  end
end
local function refreshButtons()
  for b in pairs(buttons) do updateButton(b) end
end

-- Grimoire (interface classique) ---------------------------------------------------------------------------------
local function updateSpellButton(self)
  local name = self:GetName()
  local label = self.SpellName or (name and _G[name .. "SpellName"])
  local icon = self.IconTexture or (name and _G[name .. "IconTexture"])
  if not label or not icon or not self:IsShown() then return end
  local tex = iconForName(label:GetText())
  if tex then icon:SetTexture(tex) end
end
if SpellButton_UpdateButton then hooksecurefunc("SpellButton_UpdateButton", updateSpellButton) end
local function refreshSpellbook()
  if SpellBookFrame and SpellBookFrame:IsShown() and SpellBookFrame_Update then SpellBookFrame_Update() end
end

-- Barre du familier ------------------------------------------------------------------------------------------------
-- Ordres (Attaque, Suis...) reperes par leur jeton PET_ACTION_*, techniques (Morsure, Griffe...) par leur nom
local function updatePetBar()
  if not enabled() or not GetPetActionInfo then return end
  for i = 1, NUM_PET_ACTION_SLOTS or 10 do
    local b = _G["PetActionButton" .. i]
    local icon = b and iconRegion(b)
    local name = GetPetActionInfo(i)
    if icon and name then
      local token = ns.PET_TOKENS and ns.PET_TOKENS[name]
      local tex = token and PATH .. token or byName[name]
      if tex then icon:SetTexture(tex) end
    end
  end
end
if PetActionBar_Update then hooksecurefunc("PetActionBar_Update", updatePetBar) end
if PetActionBar and PetActionBar.Update then hooksecurefunc(PetActionBar, "Update", updatePetBar) end
local function refreshPetBar()
  if PetActionBar_Update and PetActionBarFrame then PetActionBar_Update(PetActionBarFrame)
  elseif PetActionBar and PetActionBar.Update then PetActionBar:Update() end
  updatePetBar()
end

-- Buffs et debuffs -----------------------------------------------------------------------------------------------
-- On compare la texture affichee a celle de chaque aura de l'unite : insensible a l'ordre et aux auras filtrees.
local function auraMap(unit)
  local map = {}
  for _, filter in ipairs({ "HELPFUL", "HARMFUL" }) do
    for i = 1, 40 do
      local name, icon = auraInfo(unit, i, filter)
      if not name then break end
      local tex = iconForName(name)
      if tex and icon then map[icon] = tex end
    end
  end
  return map
end

local function swapIcons(map, prefix, count)
  for i = 1, count do
    local b = _G[prefix .. i]
    if not b then break end
    local icon = iconRegion(b)
    if icon and b:IsShown() then
      local tex = map[icon:GetTexture()]
      if tex then icon:SetTexture(tex) end
    end
  end
end

local AURA_FRAMES = {
  player = { { "BuffButton", 32 }, { "DebuffButton", 16 } },
  target = { { "TargetFrameBuff", 32 }, { "TargetFrameDebuff", 40 } },
  focus = { { "FocusFrameBuff", 32 }, { "FocusFrameDebuff", 40 } },
  pet = { { "PetFrameBuff", 16 }, { "PetFrameDebuff", 16 } }
}
local function refreshAuras(unit)
  if not enabled() then return end
  for u, frames in pairs(AURA_FRAMES) do
    if (not unit or unit == u) and UnitExists(u) then
      local map = auraMap(u)
      if next(map) then
        for _, f in ipairs(frames) do swapIcons(map, f[1], f[2]) end
      end
    end
  end
end

-- Apres les mises a jour de Blizzard, et une image plus tard en filet de securite
if BuffFrame_Update then hooksecurefunc("BuffFrame_Update", function() refreshAuras("player") end) end
if AuraButton_Update then hooksecurefunc("AuraButton_Update", function() refreshAuras("player") end) end
if TargetFrame_UpdateAuras then
  hooksecurefunc("TargetFrame_UpdateAuras", function(self) refreshAuras(self and self.unit or "target") end)
end
if RefreshDebuffs then hooksecurefunc("RefreshDebuffs", function(_, unit) if unit == "pet" then refreshAuras("pet") end end) end

local pending = {}
local function later(unit)
  if pending[unit] then return end
  pending[unit] = true
  C_Timer.After(0, function() pending[unit] = nil; refreshAuras(unit) end)
end

-- Evenements -----------------------------------------------------------------------------------------------------
local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:RegisterEvent("PLAYER_ENTERING_WORLD")
f:RegisterEvent("ACTIONBAR_SLOT_CHANGED")
f:RegisterEvent("ACTIONBAR_PAGE_CHANGED")
f:RegisterEvent("UPDATE_BONUS_ACTIONBAR")
f:RegisterEvent("UPDATE_MACROS")
f:RegisterEvent("MODIFIER_STATE_CHANGED") -- macros a [mod] : le sort lance change avec Maj, Ctrl, Alt
f:RegisterEvent("SPELLS_CHANGED")
f:RegisterEvent("UNIT_AURA")
f:RegisterEvent("PLAYER_TARGET_CHANGED")
f:RegisterEvent("PET_BAR_UPDATE")
f:RegisterEvent("UNIT_PET")
if FocusFrame then f:RegisterEvent("PLAYER_FOCUS_CHANGED") end
f:SetScript("OnEvent", function(_, event, arg)
  if event == "UNIT_AURA" then
    if AURA_FRAMES[arg] then later(arg) end
  elseif event == "PLAYER_TARGET_CHANGED" then later("target"); C_Timer.After(0, refreshButtons)
  elseif event == "MODIFIER_STATE_CHANGED" then C_Timer.After(0, refreshButtons)
  elseif event == "PET_BAR_UPDATE" or event == "UNIT_PET" then
    C_Timer.After(0, updatePetBar) -- apres la mise a jour de Blizzard
  elseif event == "PLAYER_FOCUS_CHANGED" then later("focus")
  elseif event == "ACTIONBAR_SLOT_CHANGED" then
    C_Timer.After(0, refreshButtons)
  else
    if event == "PLAYER_LOGIN" or event == "SPELLS_CHANGED" then build() end
    scanButtons() -- les barres d'addons se creent parfois apres le chargement
    C_Timer.After(0, refreshButtons)
    later("player")
  end
end)

local function refreshAll()
  refreshButtons()
  refreshSpellbook()
  refreshPetBar()
  if BuffFrame_Update then BuffFrame_Update() end
  if TargetFrame and TargetFrame_UpdateAuras and UnitExists("target") then TargetFrame_UpdateAuras(TargetFrame) end
  refreshAuras()
end

-- Commandes ------------------------------------------------------------------------------------------------------
local function say(msg) print("|cffabd473Plume|r : " .. msg) end
SLASH_PLUME1 = "/chi"
SLASH_PLUME2 = "/plume"
SlashCmdList.PLUME = function(msg)
  msg = (msg or ""):lower():match("^%s*(.-)%s*$")
  local sub, rest = msg:match("^(%S+)%s*(.-)$")
  if sub == "faucon" and ns.FauconCommand then
    ns.FauconCommand(rest, say)
  elseif (sub == "ornements" or sub == "griffons") and ns.OrnementCommand then
    ns.OrnementCommand(rest, say)
  elseif sub == "gardien" and ns.GardienCommand then
    ns.GardienCommand(rest, say)
  elseif sub == "opie" and ns.OPieCommand then
    ns.OPieCommand(rest, say)
  elseif msg == "macros perso" or msg == "macros tout" then
    PlumeDB.macrosPerso = msg == "macros perso"
    refreshAll()
    say(PlumeDB.macrosPerso and "macros : seules celles a icone « ? » changent." or "macros : toutes celles qui lancent un sort du pack changent.")
  elseif msg == "macros" then
    -- Diagnostic : chaque macro posee sur une barre, le sort trouve, et si l'icone est remplacee
    local n = 0
    for slot = 1, 180 do
      local kind, id = GetActionInfo(slot)
      if kind == "macro" then
        n = n + 1
        local mname = GetMacroInfo(id) or ("#" .. tostring(id))
        local raw = GetMacroSpell and GetMacroSpell(id)
        local found = ns.macroSpell(id)
        say(("case %d « %s » : jeu=%s, trouve=%s, icone=%s, %s"):format(slot, mname, tostring(raw), tostring(found), tostring(GetActionTexture(slot)),
          iconForAction(slot) and "|cff40ff40remplacee|r" or "|cffff6060inchangee|r"))
      end
    end
    if n == 0 then say("aucune macro sur les barres.") end
  elseif msg == "familier" then
    -- Noms internes des cases de la barre du familier : pour reconnaitre un ordre que l'addon ne connait pas
    for i = 1, NUM_PET_ACTION_SLOTS or 10 do
      local name, a, b = GetPetActionInfo(i)
      if name then
        local tex = type(a) == "string" and a or (type(b) == "string" and b) or ""
        local known = (ns.PET_TOKENS[name] or byName[name]) and "|cff40ff40ok|r" or "|cffff6060inconnu|r"
        say(("case %d : %s %s %s"):format(i, name, tostring(tex), known))
      end
    end
  elseif msg == "verif" then
    local n = 0
    for _ in pairs(byName) do n = n + 1 end
    say(n .. " sorts reconnus.")
    if #missing > 0 then say("inconnus du client : " .. table.concat(missing, ", ")) end
  elseif msg == "" or msg == "on" or msg == "off" then
    if msg == "" then PlumeDB.enabled = not enabled() else PlumeDB.enabled = msg == "on" end
    refreshAll()
    say(enabled() and "pack active." or "pack coupe, icones d'origine.")
  else
    say("/chi pour activer ou couper, /chi verif pour verifier les sorts, /chi macros pour le detail des macros (macros tout | macros perso),/chi faucon [duree N | reset | cache | test] pour le suivi des faucons, /chi ornements [liste | taille N | reset | off | on | hg|hd|bg|bd cache|montre|miroir|dessin] pour les ornements de la barre, /chi gardien [fureur combat|toujours|jamais | test | cache | reset] pour les alertes du paladin tank, /chi opie [nom du sort] pour verifier les anneaux d'OPie.")
  end
end
