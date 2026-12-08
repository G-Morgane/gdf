-- Suivi des faucons d'Invocation de faucon : deux medaillons. Libre : medaillon plein qui brille.
-- Faucon invoque : medaillon grise avec le compte a rebours, qui se remplit par le bas jusqu'au retour du faucon.
-- Seuls 2 faucons vivent en meme temps : un 3e remplace celui qui expire le plus tot.
-- /chi faucon            deverrouille ou verrouille le cadre (glisser pour le deplacer)
-- /chi faucon duree 18   duree d'un faucon en secondes (18 par defaut, celle de l'infobulle)
-- /chi faucon taille 1.5 grossit les medaillons (1.25 par defaut)
-- /chi faucon reset      remet le cadre a sa place par defaut
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"
local SPELL_ID = 1293527 -- Invocation de faucon (rang 4) : son nom localise couvre tous les rangs
local MAX = 2
local SIZE = 52

local function db()
  ChasseurIconesDB = ChasseurIconesDB or {}
  ChasseurIconesDB.faucons = ChasseurIconesDB.faucons or {}
  return ChasseurIconesDB.faucons
end
local function duration() return db().duree or 18 end

local function spellName(id)
  if GetSpellInfo then return (GetSpellInfo(id)) end
  local info = C_Spell and C_Spell.GetSpellInfo(id)
  return info and info.name
end
-- Avec un nom, GetSpellInfo ne repond que pour un sort connu du personnage
local function knows(name)
  if not name then return false end
  if GetSpellInfo then return GetSpellInfo(name) ~= nil end
  return C_Spell and C_Spell.GetSpellInfo(name) ~= nil
end

local falconName
local expires = {} -- [1..MAX] = GetTime() de fin, ou nil si vide

-- Cadre ---------------------------------------------------------------------------------------------------------
local frame = CreateFrame("Frame", "ChasseurIconesFaucons", UIParent)
frame:SetSize(SIZE * MAX + 6 * (MAX - 1), SIZE)
frame:SetMovable(true)
frame:SetClampedToScreen(true)
frame:RegisterForDrag("LeftButton")
frame:SetScript("OnDragStart", function(self) if not db().verrou then return end self:StartMoving() end)
frame:SetScript("OnDragStop", function(self)
  self:StopMovingOrSizing()
  local point, _, rel, x, y = self:GetPoint()
  db().pos = { point, rel, x, y }
end)
frame:Hide()

local bg = frame:CreateTexture(nil, "BACKGROUND")
bg:SetPoint("TOPLEFT", -4, 4); bg:SetPoint("BOTTOMRIGHT", 4, -4)
bg:SetColorTexture(0, 0, 0, .45)
bg:Hide() -- visible seulement deverrouille, pour reperer le cadre

local function place()
  frame:SetScale(db().taille or 1.25)
  frame:ClearAllPoints()
  local p = db().pos
  if p then frame:SetPoint(p[1], UIParent, p[2], p[3], p[4]) else frame:SetPoint("CENTER", UIParent, "CENTER", 0, -180) end
end

local slots = {}
for i = 1, MAX do
  local s = CreateFrame("Frame", nil, frame)
  s:SetSize(SIZE, SIZE)
  s:SetPoint("LEFT", frame, "LEFT", (i - 1) * (SIZE + 6), 0)
  s.vide = s:CreateTexture(nil, "ARTWORK")
  s.vide:SetAllPoints(); s.vide:SetTexture(PATH .. "faucon-vide")
  -- Faucon invoque : medaillon grise et assombri (la partie pas encore revenue)
  s.vide:SetDesaturated(true)
  s.vide:SetVertexColor(.6, .6, .6)
  s.vide:SetAlpha(.75)
  s.plein = s:CreateTexture(nil, "ARTWORK", nil, 1)
  s.plein:SetAllPoints(); s.plein:SetTexture(PATH .. "faucon-plein")
  -- Libre : le medaillon plein, avec un reflet qui pulse doucement ; invoque, il se remplit par le bas avec le temps
  s.glow = s:CreateTexture(nil, "ARTWORK", nil, 2)
  s.glow:SetAllPoints(s.plein); s.glow:SetTexture(PATH .. "faucon-plein"); s.glow:SetBlendMode("ADD")
  s.time = s:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
  s.time:SetPoint("BOTTOM", s, "BOTTOM", 0, 4)
  s.time:SetShadowOffset(1, -1)
  slots[i] = s
end

local function render(now)
  local any = false
  for i, s in ipairs(slots) do
    local left = expires[i] and expires[i] - now
    if left and left <= 0 then expires[i] = nil; left = nil end
    if left then
      any = true
      local frac = math.min(math.max(1 - left / duration(), 0), 1) -- part deja ecoulee
      s.plein:SetTexCoord(0, 1, 1 - frac, 1)
      s.plein:ClearAllPoints()
      s.plein:SetPoint("BOTTOMLEFT"); s.plein:SetPoint("BOTTOMRIGHT")
      s.plein:SetHeight(math.max(SIZE * frac, .01))
      s.plein:SetAlpha(.55)
      s.glow:Hide()
      s.time:SetText(left >= 10 and tostring(math.floor(left)) or ("%.1f"):format(left))
      if left < 4 then s.time:SetTextColor(1, .35, .25) else s.time:SetTextColor(1, .92, .6) end
    else
      s.plein:SetTexCoord(0, 1, 0, 1)
      s.plein:ClearAllPoints(); s.plein:SetAllPoints()
      s.plein:SetAlpha(1)
      s.glow:SetAlpha(.12 + .18 * (1 + math.sin(now * 3)) / 2)
      s.glow:Show()
      s.time:SetText("")
    end
  end
  return any
end

local elapsed = 0
frame:SetScript("OnUpdate", function(_, dt)
  elapsed = elapsed + dt
  if elapsed < .05 then return end
  elapsed = 0
  render(GetTime())
end)

local function summon()
  local now = GetTime()
  local slot
  for i = 1, MAX do if not expires[i] or expires[i] <= now then slot = i; break end end
  if not slot then -- deux faucons deja la : le plus proche de la fin est remplace
    slot = 1
    for i = 2, MAX do if expires[i] < expires[slot] then slot = i end end
  end
  expires[slot] = now + duration()
  render(now)
end

local function refreshShown()
  local d = db()
  if d.cache then frame:Hide() return end
  if knows(falconName) or d.verrou then frame:Show() else frame:Hide() end
  if d.verrou then bg:Show(); frame:EnableMouse(true) else bg:Hide(); frame:EnableMouse(false) end
end

-- Evenements -----------------------------------------------------------------------------------------------------
local ev = CreateFrame("Frame")
ev:RegisterEvent("PLAYER_LOGIN")
ev:RegisterEvent("SPELLS_CHANGED")
ev:RegisterUnitEvent("UNIT_SPELLCAST_SUCCEEDED", "player")
ev:RegisterEvent("PLAYER_DEAD")
ev:SetScript("OnEvent", function(_, event, _, _, spellID)
  if event == "UNIT_SPELLCAST_SUCCEEDED" then
    if falconName and spellName(spellID) == falconName then summon() end
  elseif event == "PLAYER_DEAD" then
    wipe(expires); render(GetTime())
  else
    falconName = spellName(SPELL_ID)
    db().verrou = nil -- toujours verrouille a la connexion
    place()
    refreshShown()
    render(GetTime())
  end
end)

-- Commande /chi faucon (appelee par ChasseurIcones.lua) ------------------------------------------------------------
function ns.FauconCommand(args, say)
  local d = db()
  local cmd, val = (args or ""):match("^(%S*)%s*(.-)$")
  if cmd == "duree" then
    local n = tonumber(val)
    if n and n > 0 then d.duree = n; say(("faucons : %d s."):format(n)) else say("duree actuelle : " .. duration() .. " s.") end
  elseif cmd == "taille" then
    local n = tonumber(val)
    if n and n > 0 then d.taille = n; place(); say(("faucons : taille %.2f."):format(n)) else say("taille actuelle : " .. (d.taille or 1.25)) end
  elseif cmd == "reset" then
    d.pos = nil; place(); say("cadre des faucons remis en place.")
  elseif cmd == "cache" then
    d.cache = not d.cache; say(d.cache and "cadre des faucons cache." or "cadre des faucons affiche.")
  elseif cmd == "test" then
    summon(); say("faucon de test invoque.")
  else
    d.verrou = not d.verrou
    say(d.verrou and "cadre des faucons deverrouille : glisse-le, puis /chi faucon pour le fixer." or "cadre des faucons fixe.")
  end
  if not falconName then say("sort Invocation de faucon introuvable (id " .. SPELL_ID .. ").") end
  refreshShown()
end
