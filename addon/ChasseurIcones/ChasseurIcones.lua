-- ChasseurIcones : remplace les icones des sorts du chasseur par le pack peint de l'addon.
-- Barres d'action (Blizzard, Bartender, Dominos, ElvUI), grimoire, buffs et debuffs (joueur, cible, focus, familier).
-- /chi          active ou coupe le pack
-- /chi verif    liste les sorts que le client ne reconnait pas (id a corriger dans scripts/hunter-icons.ts)
-- Les sorts sont reperes par leur nom localise : un seul id (rang 1) couvre tous les rangs.
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"

ChasseurIconesDB = ChasseurIconesDB or {}
local function enabled() return ChasseurIconesDB.enabled ~= false end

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
local byName, missing = {}, {}
local function build()
  wipe(byName); wipe(missing)
  for id, file in pairs(ns.SPELLS) do
    local name = spellName(id)
    if name then byName[name] = PATH .. file else missing[#missing + 1] = id end
  end
end
build()

local function iconForName(name)
  if name and enabled() then return byName[name] end
end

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
  if kind == "macro" and GetMacroSpell then
    -- Seulement si la macro affiche l'icone du sort (« ? ») : une icone choisie a la main reste
    local spell = GetMacroSpell(id)
    if type(spell) == "string" then spell = select(7, GetSpellInfo(spell)) end
    if spell and GetActionTexture(slot) == spellTexture(spell) then return iconForName(spellName(spell)) end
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
f:RegisterEvent("SPELLS_CHANGED")
f:RegisterEvent("UNIT_AURA")
f:RegisterEvent("PLAYER_TARGET_CHANGED")
if FocusFrame then f:RegisterEvent("PLAYER_FOCUS_CHANGED") end
f:SetScript("OnEvent", function(_, event, arg)
  if event == "UNIT_AURA" then
    if AURA_FRAMES[arg] then later(arg) end
  elseif event == "PLAYER_TARGET_CHANGED" then later("target")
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
  if BuffFrame_Update then BuffFrame_Update() end
  if TargetFrame and TargetFrame_UpdateAuras and UnitExists("target") then TargetFrame_UpdateAuras(TargetFrame) end
  refreshAuras()
end

-- Commandes ------------------------------------------------------------------------------------------------------
local function say(msg) print("|cffabd473Chasseur Icones|r : " .. msg) end
SLASH_CHASSEURICONES1 = "/chi"
SLASH_CHASSEURICONES2 = "/chasseuricones"
SlashCmdList.CHASSEURICONES = function(msg)
  msg = (msg or ""):lower():match("^%s*(.-)%s*$")
  if msg == "verif" then
    local n = 0
    for _ in pairs(byName) do n = n + 1 end
    say(n .. " sorts reconnus.")
    if #missing > 0 then say("inconnus du client : " .. table.concat(missing, ", ")) end
  elseif msg == "" or msg == "on" or msg == "off" then
    if msg == "" then ChasseurIconesDB.enabled = not enabled() else ChasseurIconesDB.enabled = msg == "on" end
    refreshAll()
    say(enabled() and "pack active." or "pack coupe, icones d'origine.")
  else
    say("/chi pour activer ou couper, /chi verif pour verifier les sorts.")
  end
end
