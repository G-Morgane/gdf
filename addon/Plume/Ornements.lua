-- Ornements a la place des griffons de la barre d'action principale : jusqu'a quatre angles autour du bloc des barres.
-- Chaque angle (hg, hd, bg, bd : haut gauche, haut droite, bas gauche, bas droite) recoit un dessin, retourne tout seul
-- pour epouser son coin. Les reglages sont gardes par classe (chasseur : plume et lion ; paladin : ailes et lys).
-- /chi ornements                deverrouille ou fixe les ornements (glisser pour les deplacer)
-- /chi ornements taille 1.3     taille par rapport a la hauteur du bloc des barres
-- /chi ornements hg cache       cache un angle ; /chi ornements hg montre : le remet
-- /chi ornements hg lys         change le dessin d'un angle (aile, aile-ornee, lys, plume, lion)
-- /chi ornements hg miroir v    retourne un angle en plus du sens automatique (h, v, hv, aucun)
-- /chi ornements liste          etat de chaque angle
-- /chi ornements reset          revient aux reglages de la classe ; /chi ornements off : griffons d'origine
local ADDON, ns = ...
local PATH = "Interface\\AddOns\\" .. ADDON .. "\\Icons\\"
local PAD = 4 -- les traits passent juste a l'exterieur des boutons

-- Dessins : position du croisement des deux tiges en fraction depuis le coin haut gauche, et coin que le dessin epouse
-- tel qu'il est peint (mesures par scripts/plume-ornement.ts)
local DESSINS = {
  plume = { file = "ornement-gauche", fx = .185, fy = .86, nat = "BOTTOMLEFT" },
  lion = { file = "ornement-droite", fx = .62, fy = .208, nat = "TOPRIGHT" },
  aile = { file = "ornement-aile", fx = .159, fy = .278, nat = "TOPLEFT" },
  ["aile-ornee"] = { file = "ornement-aile-ornee", fx = .173, fy = .344, nat = "TOPLEFT" },
  lys = { file = "ornement-lys", fx = .117, fy = .744, nat = "BOTTOMLEFT" }
}
local NOMS = { "aile", "aile-ornee", "lys", "plume", "lion" }
local COINS = { hg = "TOPLEFT", hd = "TOPRIGHT", bg = "BOTTOMLEFT", bd = "BOTTOMRIGHT" }
local ORDRE = { "hg", "hd", "bg", "bd" }
local LIBELLE = { hg = "haut gauche", hd = "haut droite", bg = "bas gauche", bd = "bas droite" }

-- Reglages par defaut de chaque classe (un angle absent est cache)
local DEFAUT = {
  PALADIN = { taille = 1, coins = { hg = "aile", hd = "aile", bg = "lys", bd = "lys" } },
  autre = { taille = 1.25, coins = { bg = "plume", hd = "lion" } }
}

local function classe() return select(2, UnitClass("player")) or "autre" end
local function defaut() return DEFAUT[classe()] or DEFAUT.autre end

local function db()
  PlumeDB = PlumeDB or {}
  local d = PlumeDB.ornements or {}
  PlumeDB.ornements = d
  d.classes = d.classes or {}
  -- Anciennes positions (deux ornements du chasseur, avant les quatre angles)
  if d.gauche or d.droite or d.taille then
    local h = d.classes.HUNTER or {}
    d.classes.HUNTER = h
    h.pos = h.pos or {}
    h.pos.bg, h.pos.hd, h.taille = h.pos.bg or d.gauche, h.pos.hd or d.droite, h.taille or d.taille
    d.gauche, d.droite, d.taille = nil, nil, nil
  end
  return d
end
local function reglages()
  local d = db()
  local c = d.classes[classe()] or {}
  d.classes[classe()] = c
  c.pos = c.pos or {}
  c.coins = c.coins or {} -- par angle : { dessin = "lys", cache = true, miroir = "v" }
  return c
end
local function dessinDe(c, key)
  local r = c.coins[key]
  if r and r.cache then return nil end
  return (r and r.dessin) or defaut().coins[key]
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
  local f = CreateFrame("Frame", "PlumeOrnement" .. key, UIParent)
  f:SetFrameStrata("MEDIUM")
  f:SetFrameLevel(20)
  f.tex = f:CreateTexture(nil, "ARTWORK")
  f.tex:SetAllPoints()
  f.bg = f:CreateTexture(nil, "BACKGROUND")
  f.bg:SetAllPoints(); f.bg:SetColorTexture(0, 0, 0, .35); f.bg:Hide()
  f:SetMovable(true)
  f:SetClampedToScreen(false)
  f:RegisterForDrag("LeftButton")
  f:SetScript("OnDragStart", function(self) if db().verrou then self:StartMoving() end end)
  f:SetScript("OnDragStop", function(self)
    self:StopMovingOrSizing()
    reglages().pos[key] = { self:GetLeft(), self:GetTop() } -- position libre, en coordonnees UIParent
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
  local c = reglages()
  local size = (t - b) * (c.taille or defaut().taille)
  for key, corner in pairs(COINS) do
    local o = DESSINS[dessinDe(c, key) or ""]
    local f = frames[key]
    if not o then
      if f then f:Hide() end
    else
      f = f or makeFrame(key)
      -- Retourne le dessin vers son coin, puis applique le miroir demande en plus
      local m = (c.coins[key] and c.coins[key].miroir) or ""
      local fh = (o.nat:find("LEFT") ~= nil) ~= (corner:find("LEFT") ~= nil)
      local fv = (o.nat:find("TOP") ~= nil) ~= (corner:find("TOP") ~= nil)
      if m:find("h") then fh = not fh end
      if m:find("v") then fv = not fv end
      f.tex:SetTexture(PATH .. o.file)
      f.tex:SetTexCoord(fh and 1 or 0, fh and 0 or 1, fv and 1 or 0, fv and 0 or 1)
      local fx, fy = fh and 1 - o.fx or o.fx, fv and 1 - o.fy or o.fy
      f:SetSize(size, size)
      f:ClearAllPoints()
      local saved = c.pos[key]
      if saved then
        f:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", saved[1], saved[2])
      else
        local ax = corner:find("LEFT") and l - PAD or r + PAD
        local ay = corner:find("TOP") and t + PAD or b - PAD
        f:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", ax - fx * size, ay + fy * size)
      end
      f:EnableMouse(d.verrou and true or false)
      f.bg:SetShown(d.verrou and true or false)
      f:Show()
    end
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

local function etat(c, key)
  local r = c.coins[key] or {}
  local nom = dessinDe(c, key)
  if not nom then return LIBELLE[key] .. " : cache" end
  local m = r.miroir and (", miroir " .. r.miroir) or ""
  return LIBELLE[key] .. " : " .. nom .. m .. (c.pos[key] and ", deplace" or "")
end

-- Reglage d'un angle : cache, montre, miroir, ou nom d'un dessin
local function coinCommand(key, val, say)
  local c = reglages()
  local r = c.coins[key] or {}
  c.coins[key] = r
  local cmd, arg = (val or ""):match("^(%S*)%s*(.-)$")
  if cmd == "cache" then
    r.cache = true
  elseif cmd == "montre" then
    r.cache = nil
    if not dessinDe(c, key) then say("choisis un dessin : /chi ornements " .. key .. " " .. table.concat(NOMS, " | ")); return end
  elseif cmd == "miroir" then
    if arg == "aucun" or arg == "" then r.miroir = nil
    elseif arg == "h" or arg == "v" or arg == "hv" or arg == "vh" then r.miroir = arg
    else say("miroir : h, v, hv ou aucun."); return end
  elseif DESSINS[cmd] then
    r.dessin, r.cache = cmd, nil
    c.pos[key] = nil -- le croisement change de place : on recale l'angle
  else
    say("/chi ornements " .. key .. " cache | montre | miroir h|v|hv|aucun | " .. table.concat(NOMS, " | ")); return
  end
  say(etat(c, key) .. ".")
end

function ns.OrnementCommand(args, say)
  local d = db()
  local cmd, val = (args or ""):match("^(%S*)%s*(.-)$")
  if COINS[cmd] then
    coinCommand(cmd, val, say)
  elseif cmd == "liste" then
    local c = reglages()
    for _, key in ipairs(ORDRE) do say(etat(c, key)) end
    say(("taille %.2f ; dessins : %s."):format(c.taille or defaut().taille, table.concat(NOMS, ", ")))
  elseif cmd == "taille" then
    local c = reglages()
    local n = tonumber(val)
    if n and n > 0 then c.taille = n; say(("ornements : taille %.2f."):format(n)) else say("taille actuelle : " .. (c.taille or defaut().taille)) end
  elseif cmd == "reset" then
    d.classes[classe()] = nil; say("ornements remis aux reglages de la classe.")
  elseif cmd == "off" then
    d.off = true; say("griffons d'origine remis.")
  elseif cmd == "on" then
    d.off = nil; say("ornements affiches.")
  elseif cmd == "" then
    d.verrou = not d.verrou
    say(d.verrou and "ornements deverrouilles : glisse-les, puis /chi ornements pour les fixer." or "ornements fixes.")
  else
    say("/chi ornements [hg | hd | bg | bd] [cache | montre | miroir | dessin], ou liste, taille N, reset, off, on.")
  end
  layout()
end
