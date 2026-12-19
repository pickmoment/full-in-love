-- The 11.5 compat port stops its main loop on some native I/O errors.
-- Match desktop error returns before entering those calls.
do
  local fs = love.filesystem
  local function openError(name, mode)
    if type(name) ~= "string" then return end
    if mode == "r" then
      if not fs.getInfo(name, "file") then
        return "Could not open file " .. name .. ". Does not exist."
      end
    elseif mode == "w" or mode == "a" then
      local parent = name:match("^(.+)/[^/]+$")
      if name == "" or name:match("/$") or name:find("%z") or name:find("\\", 1, true)
          or ("/"..name.."/"):find("/../", 1, true) or fs.getInfo(name, "directory")
          or (parent and not fs.getInfo(parent, "directory")) then
        return "Could not open file " .. name .. " (not found)"
      end
    end
  end
  local function checked(fn, mode)
    return function(name, ...)
      local err = openError(name, mode or (...))
      if err then return nil, err end
      return fn(name, ...)
    end
  end
  local read, lines, newFileData = fs.read, fs.lines, fs.newFileData
  function fs.read(first, second, ...)
    local err = openError(type(second) == "string" and second or first, "r")
    if err then return nil, err end
    return read(first, second, ...)
  end
  function fs.newFileData(name, ...)
    if select("#", ...) == 0 then
      local err = openError(name, "r")
      if err then return nil, err end
    end
    return newFileData(name, ...)
  end
  function fs.lines(name)
    local err = openError(name, "r")
    if err then error(err, 2) end
    return lines(name)
  end
  fs.load = checked(fs.load, "r")
  fs.write, fs.append = checked(fs.write, "w"), checked(fs.append, "a")
  fs.newFile = checked(fs.newFile)
  local methods = getmetatable(fs.newFile("main.lua")).__index
  local open = methods.open
  function methods:open(mode)
    local err = openError(self:getFilename(), mode)
    if err then return nil, err end
    return open(self, mode)
  end
end
