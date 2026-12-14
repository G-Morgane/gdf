-- Anneaux d'OPie : les sorts du pack y prennent aussi leur icone peinte.
-- OPie (ActionBook) demande l'icone d'un sort a un gestionnaire enregistre pour son id ; on en pose un par sort du pack,
-- pour l'id du rang 1 et pour celui du rang le plus haut connu (celui qu'OPie utilise quand la part vise le nom du sort).
-- Pack coupe (/chi off) : le gestionnaire ne renvoie rien et OPie reprend l'icone d'origine.
-- Methode non documentee d'ActionBook : si une version d'OPie la retire, Plume ne fait simplement rien ici.
local _, ns = ...

local function actionBook()
  local book = OPie and OPie.ActionBook
  local AB = book and book.compatible and book:compatible(2, 0)
  local hum = AB and AB.HUM
  if hum and type(hum.SetSpellIconOverride) == "function" then return AB, hum end
end

local function override(id) return ns.iconForName(ns.spellName(id)) end

local done = {}
local function register()
  local AB, hum = actionBook()
  if not AB then return end
  for id in pairs(ns.SPELLS) do
    local name = ns.spellName(id)
    local top = name and GetSpellInfo and select(7, GetSpellInfo(name)) -- rang le plus haut connu du personnage
    for _, sid in ipairs({ id, top }) do
      if sid and not done[sid] then
        hum:SetSpellIconOverride(sid, override)
        done[sid] = true
      end
    end
  end
  if AB.NotifyObservers then AB:NotifyObservers("spell") end
end

local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:RegisterEvent("SPELLS_CHANGED") -- nouveau rang appris : son id rejoint la liste
f:SetScript("OnEvent", function() pcall(register) end)

-- /chi opie [nom du sort] : etat du branchement, et pour un sort, les ids enregistres et l'icone renvoyee a OPie
function ns.OPieCommand(args, say)
  local AB = actionBook()
  if not AB then say("OPie absent ou sans remplacement d'icones : rien a brancher."); return end
  local n = 0
  for _ in pairs(done) do n = n + 1 end
  say(("OPie branche : %d ids de sorts enregistres."):format(n))
  if not args or args == "" then return end
  local name, _, _, _, _, _, top = GetSpellInfo(args)
  if not name then say("« " .. args .. " » : sort inconnu du personnage (nom exact, accents compris)."); return end
  local ids = {}
  for sid in pairs(done) do if ns.spellName(sid) == name then ids[#ids + 1] = sid end end
  table.sort(ids)
  say(("%s : rang connu %s, ids enregistres %s, icone %s"):format(name, tostring(top),
    #ids > 0 and table.concat(ids, ", ") or "aucun", tostring(ns.iconForName(name))))
  if top and not done[top] then say("|cffff6060le rang connu n'est pas enregistre : OPie garde l'icone d'origine.|r") end
end
