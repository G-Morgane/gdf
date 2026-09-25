-- Encodeur JSON minimal (tables Lua -> texte). Les tableaux sont detectes par #t > 0.
local ADDON, ns = ...

local function escape(s)
  return s:gsub('[%c"\\]', function(c)
    if c == '"' then return '\\"' elseif c == '\\' then return '\\\\'
    elseif c == '\n' then return '\\n' elseif c == '\r' then return '\\r' elseif c == '\t' then return '\\t'
    else return string.format('\\u%04x', c:byte()) end
  end)
end

local function encode(v, out)
  local t = type(v)
  if t == 'nil' then out[#out + 1] = 'null'
  elseif t == 'boolean' then out[#out + 1] = v and 'true' or 'false'
  elseif t == 'number' then out[#out + 1] = (v ~= v or v == math.huge or v == -math.huge) and 'null' or string.format('%.14g', v)
  elseif t == 'string' then out[#out + 1] = '"' .. escape(v) .. '"'
  elseif t == 'table' then
    if #v > 0 or next(v) == nil then
      out[#out + 1] = '['
      for i = 1, #v do if i > 1 then out[#out + 1] = ',' end encode(v[i], out) end
      out[#out + 1] = ']'
    else
      out[#out + 1] = '{'
      local first = true
      for k, val in pairs(v) do
        if not first then out[#out + 1] = ',' end
        first = false
        out[#out + 1] = '"' .. escape(tostring(k)) .. '":'
        encode(val, out)
      end
      out[#out + 1] = '}'
    end
  end
end

ns.toJSON = function(v)
  local out = {}
  encode(v, out)
  return table.concat(out)
end
