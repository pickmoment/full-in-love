-- 에셋 탭에서 섬의 지형, 보석 판정 영역, 여행자 그림과 보상을 바꿔 보세요.
local island = require("assets.island")
local party = require("assets.party")
local hud = require("assets.hud")
local guide = require("assets.guide")
local reward = require("assets.reward")
local lantern = require("assets.lantern")
local x, y, count, finished, target, music

local function restart()
    island:load()
    x, y = island.start.x, island.start.y
    count, finished, target = 0, false, nil
    hud:setValue("gems", 0)
    guide:start("welcome")
end

function love.load()
    love.graphics.setFont(love.graphics.newFont("assets/ko.ttf", 16))
    party:load()
    hud:load()
    guide:load()
    lantern:load()
    reward:load()
    music = love.audio.newSource("assets/moon.wav", "stream")
    music:setLooping(true)
    music:setVolume(0.24)
    music:play()
    restart()
end

function love.keypressed(key)
    if finished and key == "return" then restart()
    elseif guide.current and (key == "return" or key == "space") then guide:advance() end
end

function love.mousepressed(mx, my, button)
    if button ~= 1 then return end
    if finished then restart()
    elseif guide.current then guide:advance()
    else target = { x = mx + island.camera.x, y = my + island.camera.y } end
end

local function move(dt)
    local down = love.keyboard.isDown
    local dx = (down("right") and 1 or 0) - (down("left") and 1 or 0)
    local dy = (down("down") and 1 or 0) - (down("up") and 1 or 0)
    if dx ~= 0 or dy ~= 0 then target = nil end
    if target then dx, dy = target.x - x, target.y - y end
    local length = math.sqrt(dx*dx + dy*dy)
    if length == 0 then return end
    local step = math.min(dt, 0.05) * party:get("traveler").amount
    if target then
        step = math.min(step, length)
        if step == length then target = nil end
    end
    local nx, ny = x + dx*step/length, y + dy*step/length
    if not island:isBlocked(nx, y) then x = nx end
    if not island:isBlocked(x, ny) then y = ny end
    island:lookAt(x, y)
end

function love.update(dt)
    island:update(dt)
    reward:update(dt)
    guide:update(dt)
    if guide.current or finished then return end
    move(dt)
    for index, gem in ipairs(island.objects) do
        local box = island:hitbox(index)
        if gem.image and box and x >= box.x and x < box.x + box.w
            and y >= box.y and y < box.y + box.h then
            gem.image = nil
            count = count + 1
            hud:setValue("gems", count)
            reward:play(island:toScreen(x, y))
            if count == hud.byId.gems.max then
                finished = true
                guide:start("win")
            end
        end
    end
end

function love.draw()
    island:draw()
    local px, py = island:toScreen(x, y)
    lantern.x, lantern.y = px, py
    lantern:draw()
    love.graphics.setColor(1,1,1)
    party:draw("traveler", math.floor(px)-16, math.floor(py)-26)
    reward:draw()
    hud:draw()
    guide:draw()
end
