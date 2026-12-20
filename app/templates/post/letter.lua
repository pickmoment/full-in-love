local utf8 = require("utf8")
-- main.lua에서 require("letter")로 이 규칙들을 불러와요.
local letter = {}

function letter.greet(name)
  return "..."
end

function letter.reveal(text, elapsed)
  return text
end

function letter.choose(choice)
  return "대답을 기다리고 있어요."
end

function letter.pack(bag)
  return
end

function letter.deliver(bag)
  return false
end

function letter.ending(delivered, bag)
  return "우체국 문을 닫았어요."
end

return letter
