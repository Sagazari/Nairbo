'use strict';
// Peças prontas e revisão do mapa: Luau fixo que o Scup manda o Rustudio rodar, em vez de inventar do zero.

// Carro com rodas em constraints. A frente é -Z. Os atributos SentidoMotor e SentidoDirecao invertem o lado se o teste pedir.
const CAR = (x, z) => `local model = Instance.new("Model")
model.Name = "CarroPronto"
local origin = CFrame.new(${x}, 0, ${z})
local function part(name, size, offset, color, props)
  local p = Instance.new("Part")
  p.Name = name
  p.Size = size
  p.CFrame = origin * CFrame.new(offset)
  p.Color = color
  p.Material = Enum.Material.SmoothPlastic
  p.TopSurface = Enum.SurfaceType.Smooth
  p.BottomSurface = Enum.SurfaceType.Smooth
  for k, v in props or {} do p[k] = v end
  p.Parent = model
  return p
end
local function weld(a, b)
  local w = Instance.new("WeldConstraint")
  w.Part0, w.Part1 = a, b
  w.Parent = a
end
local paint = Color3.fromRGB(226, 87, 28)
local dark = Color3.fromRGB(24, 24, 28)
local glass = Color3.fromRGB(150, 195, 230)
local chassis = part("Chassi", Vector3.new(6, 1, 12), Vector3.new(0, 2, 0), dark)
model.PrimaryPart = chassis
local seat = Instance.new("VehicleSeat")
seat.Name = "Motorista"
seat.Size = Vector3.new(2, 0.6, 2)
seat.CFrame = origin * CFrame.new(0, 2.8, 0.5)
seat.Color = dark
seat.HeadsUpDisplay = false
seat.MaxSpeed = 55
seat.Parent = model
weld(chassis, seat)
local body = {
  part("Capo", Vector3.new(6, 1.2, 3.6), Vector3.new(0, 3.1, -4.2), paint),
  part("Traseira", Vector3.new(6, 1.6, 2.8), Vector3.new(0, 3.3, 4.6), paint),
  part("PortaEsquerda", Vector3.new(0.4, 1.4, 5.6), Vector3.new(-2.8, 3.2, 0.4), paint),
  part("PortaDireita", Vector3.new(0.4, 1.4, 5.6), Vector3.new(2.8, 3.2, 0.4), paint),
  part("Parabrisa", Vector3.new(5.6, 1.8, 0.2), Vector3.new(0, 4.6, -2.3), glass, { Transparency = 0.5 }),
  part("FarolEsquerdo", Vector3.new(1.2, 0.5, 0.2), Vector3.new(-2, 3.1, -6.05), Color3.fromRGB(255, 244, 200), { Material = Enum.Material.Neon }),
  part("FarolDireito", Vector3.new(1.2, 0.5, 0.2), Vector3.new(2, 3.1, -6.05), Color3.fromRGB(255, 244, 200), { Material = Enum.Material.Neon }),
  part("LanternaEsquerda", Vector3.new(1.2, 0.5, 0.2), Vector3.new(-2, 3.5, 6.05), Color3.fromRGB(230, 30, 30), { Material = Enum.Material.Neon }),
  part("LanternaDireita", Vector3.new(1.2, 0.5, 0.2), Vector3.new(2, 3.5, 6.05), Color3.fromRGB(230, 30, 30), { Material = Enum.Material.Neon }),
}
for _, p in body do
  p.Massless = true
  p.CanCollide = p.Name ~= "Parabrisa"
  weld(chassis, p)
end
local function attach(parent, worldPos, axis, secondary)
  local a = Instance.new("Attachment")
  a.Parent = parent
  a.Position = parent.CFrame:PointToObjectSpace(worldPos)
  a.Axis = axis
  a.SecondaryAxis = secondary
  return a
end
local function hinge(name, a0, a1, parent)
  local h = Instance.new("HingeConstraint")
  h.Name = name
  h.Attachment0, h.Attachment1 = a0, a1
  h.Parent = parent
  return h
end
local right, up = Vector3.new(1, 0, 0), Vector3.new(0, 1, 0)
local radius = 1.3
for _, spec in { { "DE", -3.7, -4 }, { "DD", 3.7, -4 }, { "TE", -3.7, 4 }, { "TD", 3.7, 4 } } do
  local name, wx, wz = spec[1], spec[2], spec[3]
  local wheel = part("Roda" .. name, Vector3.new(1, radius * 2, radius * 2), Vector3.new(wx, radius, wz), dark, { Shape = Enum.PartType.Cylinder, Material = Enum.Material.Rubber })
  wheel.CustomPhysicalProperties = PhysicalProperties.new(1, 1.6, 0.2, 100, 1)
  local carrier = chassis
  if string.sub(name, 1, 1) == "D" then
    local knuckle = part("Manga" .. name, Vector3.new(0.4, 0.4, 0.4), Vector3.new(wx * 0.84, radius, wz), dark, { CanCollide = false })
    local pos = knuckle.Position
    local steer = hinge("Direcao" .. name, attach(chassis, pos, up, right), attach(knuckle, pos, up, right), chassis)
    steer.ActuatorType = Enum.ActuatorType.Servo
    steer.ServoMaxTorque = 1000000
    steer.AngularSpeed = 4
    steer.TargetAngle = 0
    carrier = knuckle
  end
  local at = wheel.Position
  local axle = hinge("Eixo" .. name, attach(carrier, at, right, up), attach(wheel, at, right, up), chassis)
  if string.sub(name, 1, 1) == "T" then
    axle.ActuatorType = Enum.ActuatorType.Motor
    axle.MotorMaxTorque = 100000
    axle.AngularVelocity = 0
  end
end
local script = Instance.new("Script")
script.Name = "Dirigir"
script.Source = [==[
local model = script.Parent
local chassis = model:WaitForChild("Chassi")
local seat = model:WaitForChild("Motorista")
local radius, maxAngle = 1.3, 28
if model:GetAttribute("SentidoMotor") == nil then model:SetAttribute("SentidoMotor", -1) end
if model:GetAttribute("SentidoDirecao") == nil then model:SetAttribute("SentidoDirecao", -1) end

seat:GetPropertyChangedSignal("Occupant"):Connect(function()
  local human = seat.Occupant
  local player = human and game.Players:GetPlayerFromCharacter(human.Parent)
  if player then chassis:SetNetworkOwner(player) else chassis:SetNetworkOwnershipAuto() end
end)

game:GetService("RunService").Heartbeat:Connect(function()
  local speed = seat.MaxSpeed * (seat.ThrottleFloat < 0 and 0.5 or 1)
  local spin = seat.ThrottleFloat * speed / radius * model:GetAttribute("SentidoMotor")
  local angle = seat.SteerFloat * maxAngle * model:GetAttribute("SentidoDirecao")
  for _, c in chassis:GetChildren() do
    if c:IsA("HingeConstraint") then
      if c.ActuatorType == Enum.ActuatorType.Motor then c.AngularVelocity = spin
      elseif c.ActuatorType == Enum.ActuatorType.Servo then c.TargetAngle = angle end
    end
  end
end)
]==]
script.Parent = model
model.Parent = workspace
return { criado = model:GetFullName(), frente = "-Z (faróis brancos)", proximo = "testar com studio_testar e studio_testar_carro" }`;

// Entregas com dinheiro, salvamento e placar na tela.
const DELIVERY = (x, z) => `local folder = Instance.new("Folder")
folder.Name = "Entregas"
folder.Parent = workspace
local function pad(name, offset, color, title)
  local p = Instance.new("Part")
  p.Name = name
  p.Anchored = true
  p.Size = Vector3.new(8, 0.4, 8)
  p.Position = Vector3.new(${x}, 0.2, ${z}) + offset
  p.Color = color
  p.Material = Enum.Material.Neon
  p.Transparency = 0.35
  p.Parent = folder
  local prompt = Instance.new("ProximityPrompt")
  prompt.ActionText = title
  prompt.HoldDuration = 0.4
  prompt.MaxActivationDistance = 14
  prompt.RequiresLineOfSight = false
  prompt.Parent = p
end
pad("Coleta", Vector3.new(0, 0, 0), Color3.fromRGB(226, 87, 28), "Pegar pacote")
pad("Entrega1", Vector3.new(60, 0, 0), Color3.fromRGB(60, 190, 110), "Entregar")
pad("Entrega2", Vector3.new(0, 0, 60), Color3.fromRGB(60, 190, 110), "Entregar")
pad("Entrega3", Vector3.new(-60, 0, -30), Color3.fromRGB(60, 190, 110), "Entregar")

local server = Instance.new("Script")
server.Name = "Entregas"
server.Source = [==[
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local folder = workspace:WaitForChild("Entregas")
local ok, store = pcall(function() return DataStoreService:GetDataStore("Dinheiro_v1") end)
local loaded, jobs = {}, {}

local function join(player)
  local stats = Instance.new("Folder")
  stats.Name = "leaderstats"
  local money = Instance.new("IntValue")
  money.Name = "Dinheiro"
  money.Parent = stats
  stats.Parent = player
  if not ok then return end
  local read, saved = pcall(function() return store:GetAsync(player.UserId) end)
  if read then
    loaded[player] = true
    money.Value += saved or 0
  end
end
local function save(player)
  local stats = player:FindFirstChild("leaderstats")
  if not (loaded[player] and stats) then return end
  local amount = stats.Dinheiro.Value
  pcall(function() store:SetAsync(player.UserId, amount) end)
end
Players.PlayerAdded:Connect(join)
for _, player in Players:GetPlayers() do task.spawn(join, player) end
Players.PlayerRemoving:Connect(function(player) save(player) loaded[player], jobs[player] = nil, nil end)
game:BindToClose(function() for _, player in Players:GetPlayers() do save(player) end end)

local targets = { folder.Entrega1, folder.Entrega2, folder.Entrega3 }
folder.Coleta.ProximityPrompt.Triggered:Connect(function(player)
  if jobs[player] then return end
  jobs[player] = targets[math.random(#targets)]
  player:SetAttribute("Destino", jobs[player].Name)
end)
for _, target in targets do
  target.ProximityPrompt.Triggered:Connect(function(player)
    local stats = player:FindFirstChild("leaderstats")
    if jobs[player] ~= target or not stats then return end
    jobs[player] = nil
    player:SetAttribute("Destino", nil)
    stats.Dinheiro.Value += 25 + math.floor((target.Position - folder.Coleta.Position).Magnitude / 4)
  end)
end
]==]
server.Parent = game:GetService("ServerScriptService")

local gui = Instance.new("ScreenGui")
gui.Name = "Placar"
gui.ResetOnSpawn = false
local function label(name, y, size, text)
  local l = Instance.new("TextLabel")
  l.Name = name
  l.AnchorPoint = Vector2.new(0.5, 0)
  l.Position = UDim2.new(0.5, 0, 0, y)
  l.Size = UDim2.new(0.6, 0, 0, size + 22)
  l.BackgroundColor3 = Color3.fromRGB(20, 20, 24)
  l.BackgroundTransparency = 0.15
  l.TextColor3 = Color3.new(1, 1, 1)
  l.Font = Enum.Font.GothamBold
  l.TextSize = size
  l.TextWrapped = true
  l.Text = text
  local corner = Instance.new("UICorner")
  corner.CornerRadius = UDim.new(0, 14)
  corner.Parent = l
  local limit = Instance.new("UISizeConstraint")
  limit.MaxSize = Vector2.new(320, 100)
  limit.Parent = l
  l.Parent = gui
end
label("Dinheiro", 8, 22, "R$ 0")
label("Missao", 56, 16, "Pegue um pacote na plataforma laranja")
local client = Instance.new("LocalScript")
client.Source = [==[
local player = game.Players.LocalPlayer
local gui = script.Parent
local money = player:WaitForChild("leaderstats"):WaitForChild("Dinheiro")
local function draw()
  gui.Dinheiro.Text = "R$ " .. money.Value
  local destination = player:GetAttribute("Destino")
  gui.Missao.Text = destination and ("Leve o pacote até " .. destination) or "Pegue um pacote na plataforma laranja"
end
money.Changed:Connect(draw)
player:GetAttributeChangedSignal("Destino"):Connect(draw)
draw()
]==]
client.Parent = gui
gui.Parent = game:GetService("StarterGui")
return { criado = "workspace.Entregas, ServerScriptService.Entregas, StarterGui.Placar", aviso = "o salvamento só funciona com o jogo publicado e o acesso a API ligado" }`;

const KITS = { carro: CAR, entregas: DELIVERY };

const MAP_CHECK = `local found = { flutuando = {}, soltas = {}, sem_acabamento = {} }
local count = { flutuando = 0, soltas = 0, sem_acabamento = 0, pecas = 0 }
local function add(kind, part)
  count[kind] += 1
  if #found[kind] < 12 then table.insert(found[kind], part:GetFullName()) end
end
local default = Color3.fromRGB(163, 162, 165)
for _, p in workspace:GetDescendants() do
  if p:IsA("BasePart") and not p:IsA("Terrain") and not p:FindFirstAncestorWhichIsA("Tool") then
    local model = p:FindFirstAncestorWhichIsA("Model")
    if not (model and model:FindFirstChildWhichIsA("Humanoid")) then
      count.pecas += 1
      if count.pecas > 3000 then break end
      if p.Color == default and p.Material == Enum.Material.Plastic and p.Transparency < 1 then add("sem_acabamento", p) end
      if not p.Anchored then
        if #p:GetJoints() == 0 then add("soltas", p) end
      else
        local params = OverlapParams.new()
        params.FilterType = Enum.RaycastFilterType.Exclude
        params.FilterDescendantsInstances = { p }
        if #workspace:GetPartBoundsInBox(p.CFrame, p.Size + Vector3.new(0.6, 0.6, 0.6), params) == 0 then add("flutuando", p) end
      end
    end
  end
end
return { total = count, exemplos = found }`;

const safe = (n, fallback) => (Number.isFinite(Number(n)) && n !== '' && n !== null ? Math.max(-5000, Math.min(5000, Math.round(Number(n)))) : fallback);
const kitCode = (name, x, z) => (Object.hasOwn(KITS, name) ? KITS[name](safe(x, 0), safe(z, 0)) : null);

module.exports = { kitCode, MAP_CHECK };
