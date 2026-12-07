-- Ornements a la place des griffons de la barre d'action principale.
-- Gauche (la plume) : son angle se cale au coin bas gauche du bloc des barres ; droite (le lion) : au coin haut droit.
-- /chi ornements          deverrouille ou fixe les ornements (glisser pour les deplacer)
-- /chi ornements taille 1.3   taille par rapport a la hauteur du bloc des barres (1.25 par defaut)
-- /chi ornements reset    revient au placement automatique ; /chi ornements off : griffons d'origine
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"
local PAD = 4 -- les traits passent juste a l'exterieur des boutons

-- Position de l'angle (croisement des deux tiges) dans chaque image, en fraction depuis le coin haut gauche
local ORN = {
  gauche = { file = "ornement-gauche", fx = .185, fy = .86, corner = "BOTTOMLEFT" },
  droite = { file = "ornement-droite", fx = .62, fy = .208, corner = "TOPRIGHT" }
}

local function db()
  ChasseurIconesDB = ChasseurIconesDB or {}
  ChasseurIconesDB.ornements = ChasseurIconesDB.ornements or {}
  return ChasseurIconesDB.ornements
end

-- Griffons d'origine : interface classique, puis interface recente
local function gryphons()
  local list = { MainMenuBarLeftEndCap, MainMenuBarRightEndCap }
  local art = MainMenuBarArtFrame
  if art then list[#list + 1] = art.LeftEndCap; list[#list + 1] = art.RightEndCap end
  local caps = MainMenuBar and MainMenuBar.EndCaps
  if caps then list[#list + 1] = caps.LeftEndCap; list[#list + 1] = caps.RightEndCap end
  return list
end
local function showGryphons(show)
  for _, g in pairs(gryphons()) do if g and g.SetAlpha then g:SetAlpha(show and 1 or 0) end end
end

-- Rectangle des barres Blizzard du bas, dans le repere de UIParent
local BLOCK = { "ActionButton", "MultiBarBottomLeftButton", "MultiBarBottomRightButton" }
local function barBlock()
  local ui = UIParent:GetEffectiveScale()
  local l, b, r, t
  for _, prefix in ipairs(BLOCK) do
    for i = 1, 12 do
      local btn = _G[prefix .. i]
      if btn and btn:IsVisible() and btn:GetLeft() then
        local s = btn:GetEffectiveScale() / ui
        local bl, bb, br, bt = btn:GetLeft() * s, btn:GetBottom() * s, btn:GetRight() * s, btn:GetTop() * s
        l = l and math.min(l, bl) or bl; b = b and math.min(b, bb) or bb
        r = r and math.max(r, br) or br; t = t and math.max(t, bt) or bt
      end
    end
  end
  return l, b, r, t
end

local frames = {}
local function makeFrame(key)
  local o = ORN[key]
  local f = CreateFrame("Frame", "ChasseurIconesOrnement" .. key, UIParent)
  f:SetFrameStrata("MEDIUM")
  f:SetFrameLevel(20)
  f.tex = f:CreateTexture(nil, "ARTWORK")
  f.tex:SetAllPoints()
  f.tex:SetTexture(PATH .. o.file)
  f.bg = f:CreateTexture(nil, "BACKGROUND")
  f.bg:SetAllPoints(); f.bg:SetColorTexture(0, 0, 0, .35); f.bg:Hide()
  f:SetMovable(true)
  f:SetClampedToScreen(false)
  f:RegisterForDrag("LeftButton")
  f:SetScript("OnDragStart", function(self) if db().verrou then self:StartMoving() end end)
  f:SetScript("OnDragStop", function(self)
    self:StopMovingOrSizing()
    db()[key] = { self:GetLeft(), self:GetTop() } -- position libre, en coordonnees UIParent
  end)
  frames[key] = f
  return f
end

local function layout()
  local d = db()
  if d.off then
    for _, f in pairs(frames) do f:Hide() end
    showGryphons(true)
    return
  end
  local l, b, r, t = barBlock()
  if not l then return end -- barres cachees ou remplacees par un autre addon : on reessaiera
  showGryphons(false)
  local size = (t - b) * (d.taille or 1.25)
  for key, o in pairs(ORN) do
    local f = frames[key] or makeFrame(key)
    f:SetSize(size, size)
    f:ClearAllPoints()
    local saved = d[key]
    if saved then
      f:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", saved[1], saved[2])
    elseif o.corner == "BOTTOMLEFT" then
      f:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", l - PAD - o.fx * size, b - PAD + o.fy * size)
    else
      f:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", r + PAD - o.fx * size, t + PAD + o.fy * size)
    end
    f:EnableMouse(d.verrou and true or false)
    f.bg:SetShown(d.verrou and true or false)
    f:Show()
  end
end

local function later() C_Timer.After(.2, layout) end

local ev = CreateFrame("Frame")
ev:RegisterEvent("PLAYER_ENTERING_WORLD")
ev:RegisterEvent("UI_SCALE_CHANGED")
ev:RegisterEvent("DISPLAY_SIZE_CHANGED")
ev:RegisterEvent("ACTIONBAR_SHOWGRID")
ev:RegisterEvent("ACTIONBAR_HIDEGRID")
pcall(ev.RegisterEvent, ev, "EDIT_MODE_LAYOUTS_UPDATED") -- mode edition des clients recents
ev:SetScript("OnEvent", function(_, event)
  if event == "PLAYER_ENTERING_WORLD" then
    db().verrou = nil
    C_Timer.After(1, layout) -- les barres finissent de se placer apres l'entree en jeu
  end
  later()
end)
-- Barres du bas affichees ou masquees dans les options : le bloc change de taille
for _, name in ipairs({ "MultiBarBottomLeft", "MultiBarBottomRight" }) do
  local bar = _G[name]
  if bar then bar:HookScript("OnShow", later); bar:HookScript("OnHide", later) end
end

function ns.OrnementCommand(args, say)
  local d = db()
  local cmd, val = (args or ""):match("^(%S*)%s*(.-)$")
  if cmd == "taille" then
    local n = tonumber(val)
    if n and n > 0 then d.taille = n; say(("ornements : taille %.2f."):format(n)) else say("taille actuelle : " .. (d.taille or 1.25)) end
  elseif cmd == "reset" then
    d.gauche, d.droite, d.taille = nil, nil, nil; say("ornements remis au placement automatique.")
  elseif cmd == "off" then
    d.off = true; say("griffons d'origine remis.")
  elseif cmd == "on" then
    d.off = nil; say("ornements affiches.")
  else
    d.verrou = not d.verrou
    say(d.verrou and "ornements deverrouilles : glisse-les, puis /chi ornements pour les fixer." or "ornements fixes.")
  end
  layout()
end
