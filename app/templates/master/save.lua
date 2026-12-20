-- 게임 상태만 저장합니다. 문자열을 Lua 코드로 실행하지 않습니다.
local save = {}
function save.encode(root)
  local parts, seen, count = {}, {}, 0
  local function put(token) parts[#parts+1] = token end
  local function write(value)
    local kind = type(value)
    if kind == "boolean" then put(value and "T" or "F")
    elseif kind == "number" then put("N"..string.format("%.17g",value)..":")
    elseif kind == "string" then put("S"..#value..":"..value)
    elseif seen[value] then put("R"..seen[value]..":")
    elseif kind == "table" then
      count=count+1
      seen[value]=count
      put("{")
      for k,v in pairs(value) do write(k) write(v) end
      put("}")
    else error("저장할 수 없는 값 "..kind) end
  end
  write(root)
  return table.concat(parts)
end

function save.decode(text)
  local pos, objects = 1, {}
  local function read(depth)
    assert(depth < 100)
    local token=text:sub(pos,pos)
    pos=pos+1
    if token=="T" then return true end
    if token=="F" then return false end
    if token=="{" then
      local result={}
      objects[#objects+1]=result
      while text:sub(pos,pos)~="}" do
        local key=read(depth+1)
        result[key]=read(depth+1)
      end
      pos=pos+1
      return result
    end
    local stop=assert(text:find(":",pos,true))
    local n=assert(tonumber(text:sub(pos,stop-1)))
    pos=stop+1
    if token=="N" then return n end
    if token=="R" then return assert(objects[n]) end
    assert(token=="S" and n>=0 and n%1==0 and n<=#text-pos+1)
    pos=pos+n
    return text:sub(pos-n,pos-1)
  end
  local result=read(0)
  assert(pos==#text+1 and type(result)=="table")
  return result
end
return save
