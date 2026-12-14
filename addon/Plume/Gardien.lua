-- Alertes du paladin tank : bandeau quand Fureur vertueuse manque, sablier de Longanimite, charges de Bouclier sacre
-- et de Redoute. Chaque bloc n'apparait que s'il a quelque chose a dire (Bouclier sacre reste visible, eteint, s'il est
-- connu). Les auras sont lues par leur nom localise (tire de l'id), avec le nom francais en secours.
-- /chi gardien              deverrouille ou fixe le cadre (glisser pour le deplacer)
-- /chi gardien fureur combat | toujours | jamais   quand afficher le bandeau (en combat ou en groupe par defaut)
-- /chi gardien test         montre tous les blocs 15 s, pour les placer
-- /chi gardien cache | reset
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"

local function spellName(id, fallback)
  local n
  if GetSpellInfo then n = GetSpellInfo(id)
  elseif C_Spell and C_Spell.GetSpellInfo then local i = C_Spell.GetSpellInfo(id); n = i and i.name end
  return n or fallback
end
local function knows(name)
  if not name then return false end
  if GetSpellInfo then return GetSpellInfo(name) ~= nil end
  return C_Spell and C_Spell.GetSpellInfo(name) ~= nil
end

local N = {} -- noms localises, lus a la connexion
local function loadNames()
  N.fureur = spellName(25780, "Fureur vertueuse")
  N.bouclier = spellName(20925, "Bouclier sacré")
  N.longanimite = spellName(25771, "Longanimité")
  N.redoute = spellName(20128, "Redoute") -- l'effet du talent, pas le talent
end

-- Aura du joueur par son nom : charges (0 si le client n'en donne pas), fin, duree
local function aura(name, filter)
  if not name then return nil end
  if C_UnitAuras and C_UnitAuras.GetAuraDataBySpellName then
    local a = C_UnitAuras.GetAuraDataBySpellName("player", name, filter)
    if a then return a.applications or 0, a.expirationTime or 0, a.duration or 0 end
    return nil
  end
  for i = 1, 40 do
    local n, _, count, _, dur, exp = UnitAura("player", i, filter)
    if not n then return nil end
    if n == name then return count or 0, exp or 0, dur or 0 end
  end
end

local function db()
  PlumeDB = PlumeDB or {}
  PlumeDB.gardien = PlumeDB.gardien or {}
  return PlumeDB.gardien
end

local GOLD, GREY = { 1, .85, .55 }, { .7, .7, .72 }
local function text(parent, font, size, color)
  local t = parent:CreateFontString(nil, "OVERLAY", font)
  if size then local f, _, fl = t:GetFont(); t:SetFont(f, size, fl) end
  t:SetTextColor(unpack(color or GOLD)); t:SetShadowOffset(1, -1)
  return t
end
local function panel(parent, w, h)
  local p = CreateFrame("Frame", nil, parent)
  p:SetSize(w, h)
  p.bg = p:CreateTexture(nil, "BACKGROUND"); p.bg:SetAllPoints(); p.bg:SetColorTexture(.08, .09, .13, .72)
  p:Hide()
  return p
end
local function remaining(exp) local s = exp - GetTime(); return s > 0 and s or 0 end
local function secs(s) return s >= 10 and ("%d s"):format(s) or ("%.1f s"):format(s) end

-- Cadre -------------------------------------------------------------------------------------------------------------
local frame = CreateFrame("Frame", "PlumeGardien", UIParent)
frame:SetSize(480, 136)
frame:SetMovable(true)
frame:SetClampedToScreen(true)
frame:RegisterForDrag("LeftButton")
frame:SetScript("OnDragStart", function(self) if db().verrou then self:StartMoving() end end)
frame:SetScript("OnDragStop", function(self)
  self:StopMovingOrSizing()
  local point, _, rel, x, y = self:GetPoint()
  db().pos = { point, rel, x, y }
end)
frame.bg = frame:CreateTexture(nil, "BACKGROUND", nil, -1)
frame.bg:SetAllPoints(); frame.bg:SetColorTexture(0, 0, 0, .4); frame.bg:Hide()
frame:Hide()

local function place()
  frame:ClearAllPoints()
  local p = db().pos
  if p then frame:SetPoint(p[1], UIParent, p[2], p[3], p[4]) else frame:SetPoint("CENTER", UIParent, "CENTER", 0, -120) end
end

-- Bandeau Fureur vertueuse absente
local banner = panel(frame, 300, 64)
banner:SetPoint("TOP")
banner.bg:SetColorTexture(.28, .07, .08, .85)
banner.icon = banner:CreateTexture(nil, "ARTWORK"); banner.icon:SetSize(60, 60)
banner.icon:SetPoint("LEFT", 6, 0); banner.icon:SetTexture(PATH .. "gardien-fureur-absente")
banner.title = text(banner, "GameFontNormalLarge", 15, { 1, .62, .5 })
banner.title:SetPoint("TOPLEFT", banner.icon, "TOPRIGHT", 10, -10)
banner.sub = text(banner, "GameFontHighlight", 12, { .95, .8, .75 })
banner.sub:SetPoint("TOPLEFT", banner.title, "BOTTOMLEFT", 0, -6)

-- Longanimite
local forb = panel(frame, 150, 62)
forb:SetPoint("TOPLEFT", frame, "TOPLEFT", 0, -72)
forb.icon = forb:CreateTexture(nil, "ARTWORK"); forb.icon:SetSize(52, 52)
forb.icon:SetPoint("LEFT", 2, 0); forb.icon:SetTexture(PATH .. "gardien-sablier")
forb.title = text(forb, "GameFontNormal", 12); forb.title:SetPoint("TOPLEFT", forb.icon, "TOPRIGHT", 2, -2)
forb.time = text(forb, "GameFontNormalLarge", 20); forb.time:SetPoint("TOPLEFT", forb.title, "BOTTOMLEFT", 0, -3)
forb.sub = text(forb, "GameFontHighlightSmall", 10, GREY); forb.sub:SetPoint("TOPLEFT", forb.time, "BOTTOMLEFT", 0, -3)

-- Bouclier sacre : 4 charges
local shield = panel(frame, 150, 62)
shield:SetPoint("TOP", frame, "TOP", 0, -72)
shield.title = text(shield, "GameFontNormal", 12); shield.title:SetPoint("TOPLEFT", 8, -6)
shield.time = text(shield, "GameFontNormal", 12); shield.time:SetPoint("TOPRIGHT", -8, -6)
shield.pips = {}
for i = 1, 4 do
  local t = shield:CreateTexture(nil, "ARTWORK"); t:SetSize(28, 28)
  t:SetPoint("BOTTOMLEFT", 12 + (i - 1) * 33, 6); t:SetTexture(PATH .. "gardien-bouclier")
  shield.pips[i] = t
end

-- Redoute : 5 blocages et la barre du temps
local redoubt = panel(frame, 150, 62)
redoubt:SetPoint("TOPRIGHT", frame, "TOPRIGHT", 0, -72)
redoubt.title = text(redoubt, "GameFontNormal", 12); redoubt.title:SetPoint("TOPLEFT", 8, -6)
redoubt.time = text(redoubt, "GameFontNormal", 12); redoubt.time:SetPoint("TOPRIGHT", -8, -6)
redoubt.pips = {}
for i = 1, 5 do
  local t = redoubt:CreateTexture(nil, "ARTWORK"); t:SetSize(16, 16)
  t:SetPoint("LEFT", redoubt, "TOPLEFT", 8 + (i - 1) * 18, -32); t:SetTexture(PATH .. "gardien-gemme")
  redoubt.pips[i] = t
end
redoubt.count = text(redoubt, "GameFontNormalLarge", 15, { 1, 1, 1 }); redoubt.count:SetPoint("RIGHT", redoubt, "TOPRIGHT", -8, -32)
redoubt.bar = redoubt:CreateTexture(nil, "ARTWORK", nil, 2); redoubt.bar:SetSize(140, 9)
redoubt.bar:SetPoint("BOTTOM", 0, 5); redoubt.bar:SetTexture(PATH .. "gardien-barre")
-- Le remplissage passe entre les deux tiges de la barre (de 11,5 % a 88,3 % en largeur, 31 a 69 % en hauteur)
redoubt.fill = redoubt:CreateTexture(nil, "ARTWORK", nil, 1)
redoubt.fill:SetColorTexture(.85, .68, .36, .95)
redoubt.fill:SetPoint("LEFT", redoubt.bar, "LEFT", 140 * .115, 0)
redoubt.fill:SetHeight(9 * .38)
local FILL_W = 140 * (.883 - .115)

local function lit(t, on)
  t:SetDesaturated(not on)
  if on then t:SetVertexColor(1, 1, 1); t:SetAlpha(1) else t:SetVertexColor(.45, .45, .5); t:SetAlpha(.7) end
end

banner.title:SetText("FUREUR VERTUEUSE ABSENTE")
banner.sub:SetText("Réactive Fureur vertueuse")
forb.title:SetText("Longanimité")
forb.sub:SetText("Rempart, Bouclier divin")
shield.title:SetText("Bouclier sacré")
redoubt.title:SetText("Redoute")

-- Mise a jour ---------------------------------------------------------------------------------------------------
local testUntil = 0
local function fureurWanted()
  local mode = db().fureur or "combat"
  if mode == "jamais" then return false end
  if mode == "toujours" then return true end
  return InCombatLockdown() or IsInGroup()
end

local function update()
  local now = GetTime()
  local test = now < testUntil
  local d = db()

  -- Fureur vertueuse
  local missing = knows(N.fureur) and not aura(N.fureur, "HELPFUL") and fureurWanted()
  banner:SetShown(test or missing)

  -- Longanimite (affaiblissement)
  local _, fexp = aura(N.longanimite, "HARMFUL")
  if test then fexp = now + 37 end
  if fexp then
    local s = remaining(fexp)
    forb.time:SetText(("%d:%02d"):format(math.floor(s / 60), math.floor(s % 60)))
    forb:Show()
  else forb:Hide() end

  -- Bouclier sacre
  local sc, sexp = aura(N.bouclier, "HELPFUL")
  if test then sc, sexp = 2, now + 6.4 end
  if sexp or knows(N.bouclier) then
    local n = sexp and (sc > 0 and sc or 4) or 0 -- sans compte de charges lisible, on les montre toutes
    for i, t in ipairs(shield.pips) do lit(t, i <= n) end
    shield.time:SetText(sexp and sexp > 0 and secs(remaining(sexp)) or "")
    shield:Show()
  else shield:Hide() end

  -- Redoute
  local rc, rexp, rdur = aura(N.redoute, "HELPFUL")
  if test then rc, rexp, rdur = 3, now + 7.2, 10 end
  if rexp then
    local n = rc > 0 and rc or 5
    for i, t in ipairs(redoubt.pips) do lit(t, i <= n) end
    redoubt.count:SetText(n .. " / 5")
    local s = remaining(rexp)
    redoubt.time:SetText(rexp > 0 and secs(s) or "")
    local frac = (rdur and rdur > 0) and s / rdur or 1
    redoubt.fill:SetWidth(math.max(FILL_W * frac, .01))
    redoubt:Show()
  else redoubt:Hide() end

  frame.bg:SetShown(d.verrou and true or false)
end

local function refreshShown()
  local d = db()
  local paladin = select(2, UnitClass("player")) == "PALADIN"
  frame:SetShown(not d.cache and (paladin or d.verrou or GetTime() < testUntil))
  frame:EnableMouse(d.verrou and true or false)
  if d.verrou then testUntil = math.max(testUntil, GetTime() + 3600) elseif testUntil > GetTime() + 60 then testUntil = 0 end
end

local elapsed = 0
frame:SetScript("OnUpdate", function(_, dt)
  elapsed = elapsed + dt
  if elapsed < .1 then return end
  elapsed = 0
  update()
  if testUntil > 0 and GetTime() >= testUntil then testUntil = 0; refreshShown() end
end)

local ev = CreateFrame("Frame")
ev:RegisterEvent("PLAYER_LOGIN")
ev:SetScript("OnEvent", function()
  loadNames()
  db().verrou = nil -- toujours verrouille a la connexion
  place()
  refreshShown()
end)

-- Commande /chi gardien (appelee par Plume.lua) ------------------------------------------------------------------
function ns.GardienCommand(args, say)
  local d = db()
  local cmd, val = (args or ""):match("^(%S*)%s*(.-)$")
  if cmd == "fureur" then
    if val == "combat" or val == "toujours" or val == "jamais" then d.fureur = val end
    say("bandeau Fureur vertueuse : " .. (d.fureur or "combat") .. " (combat = en combat ou en groupe).")
  elseif cmd == "test" then
    testUntil = GetTime() + 15; say("alertes de test pendant 15 s.")
  elseif cmd == "cache" then
    d.cache = not d.cache; say(d.cache and "alertes du paladin cachees." or "alertes du paladin affichees.")
  elseif cmd == "reset" then
    d.pos = nil; place(); say("alertes du paladin remises en place.")
  else
    d.verrou = not d.verrou
    say(d.verrou and "alertes deverrouillees (tous les blocs montres) : glisse-les, puis /chi gardien pour les fixer." or "alertes fixees.")
  end
  refreshShown()
end
