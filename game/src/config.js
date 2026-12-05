// Astro Atlas — tuning constants, sector maps, bodies and upgrades.
// Every number here is a design decision: fuel and time pressure, the price of
// a scan, and what a finished star chart is worth.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

export const TIME_LIMIT = 420; // mission seconds on the clock
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const THRUST = 300; // px per second squared
export const MAX_SPEED = 285;
export const DRAG = 0.55; // exponential damping per second
export const THRUST_FUEL = 6; // fuel per second of thrust
export const SCAN_FUEL = 3; // fuel per scan
export const SCAN_RANGE = 95; // base scan radius in px
export const JUMP_FUEL = 15; // fuel per sector jump
export const DOCK_RANGE = 110;
export const GATE_RANGE = 110;

export const PLANET_CREDIT = 40;
export const ANOMALY_CREDIT = 60;
export const RELIC_CREDIT = 150;
export const REFUEL_COST = 20; // credits for +50 fuel at a station
export const REFUEL_AMOUNT = 50;
export const RESCUE_COST = 50; // emergency refuel when the tank hits zero

// Planet palettes: [deep, base, light]. `ring` adds a ringed giant.
export const PLANET_TYPES = {
  terran: { colors: ['#0b3d2e', '#1f7a4d', '#7ee2a8'], ring: null },
  desert: { colors: ['#5a2f0e', '#c07a2a', '#f2c078'], ring: null },
  ice: { colors: ['#274b63', '#7fb8d8', '#e8f6ff'], ring: null },
  lava: { colors: ['#3d0a06', '#c22e12', '#ffb347'], ring: null },
  gas: { colors: ['#4a2c5e', '#9a6bb5', '#e6c9f5'], ring: '#d8b25a' },
  crystal: { colors: ['#0e3a4a', '#2aa8b5', '#aef3ff'], ring: null },
  rock: { colors: ['#33302b', '#7a7268', '#c9bfae'], ring: null },
  ocean: { colors: ['#062a52', '#1668b4', '#7fd0ff'], ring: null },
  toxic: { colors: ['#2c3d0a', '#7a9a1e', '#d8f26a'], ring: null },
  barren: { colors: ['#2b2b33', '#5e5e6e', '#a9a9bd'], ring: null },
  storm: { colors: ['#3d1a2e', '#a83a6e', '#ff9ecf'], ring: '#f2e6ff' },
  garden: { colors: ['#123f2a', '#3fae6a', '#c2ffd9'], ring: null },
};

export const SECTORS = [
  {
    id: 0,
    name: 'Aurora Reach',
    nameZh: '极光星域',
    nebula: ['#123a5e', '#1a2a5e', '#0e2a3a'],
    accent: '#7fd0ff',
    station: { x: 1300, y: 900 },
    gate: { x: 2420, y: 220 },
    planets: [
      { name: 'Verdant Prime', zh: '翠绿主星', type: 'terran', x: 420, y: 420, r: 64, blurb: 'A garden world under two moons.' },
      { name: 'Rusty Dune', zh: '锈色沙丘', type: 'desert', x: 1050, y: 300, r: 52, blurb: 'Iron deserts, buried rivers.' },
      { name: 'Ice Veil', zh: '冰封面纱', type: 'ice', x: 1980, y: 620, r: 58, blurb: 'A frozen ocean with a warm heart.' },
      { name: 'Ember Moon', zh: '余烬卫星', type: 'lava', x: 620, y: 1380, r: 44, blurb: 'A volcanic moon, still cooling.' },
    ],
    anomalies: [
      { name: 'Quantum Tide', zh: '量子潮汐', x: 1600, y: 1150 },
      { name: 'Gravity Ripple', zh: '引力涟漪', x: 900, y: 800 },
    ],
    relics: [
      { name: 'Pioneer Astrolabe', zh: '先驱者星盘', x: 350, y: 1000 },
      { name: 'Lost Crown', zh: '失落王冠', x: 2200, y: 1400 },
      { name: 'Ancient Compass', zh: '远古罗盘', x: 1500, y: 350 },
      { name: 'Stargate Key', zh: '星门钥匙', x: 700, y: 1650 },
    ],
  },
  {
    id: 1,
    name: 'Ember Belt',
    nameZh: '余烬星带',
    nebula: ['#4a1a12', '#3a1428', '#2a1a0e'],
    accent: '#ffb347',
    station: { x: 1300, y: 900 },
    gate: { x: 180, y: 220 },
    planets: [
      { name: 'Molten Core', zh: '熔核星', type: 'lava', x: 480, y: 380, r: 60, blurb: 'A world that never finished cooling.' },
      { name: 'Ashen Ring', zh: '灰环巨行星', type: 'gas', x: 1300, y: 480, r: 86, blurb: 'A ringed giant of ash and gold.' },
      { name: 'Crystal Shard', zh: '水晶碎星', type: 'crystal', x: 2100, y: 900, r: 50, blurb: 'A planet of singing crystal.' },
      { name: 'Hollow Rock', zh: '空心岩星', type: 'rock', x: 900, y: 1450, r: 48, blurb: 'Hollow — something lived inside.' },
    ],
    anomalies: [
      { name: 'Dark Surge', zh: '暗物质涌泉', x: 1750, y: 1450 },
      { name: 'Solar Eye', zh: '太阳风暴眼', x: 600, y: 900 },
    ],
    relics: [
      { name: 'Void Tear', zh: '虚空之泪', x: 400, y: 1200 },
      { name: 'Watcher Eye', zh: '守望者之眼', x: 2300, y: 400 },
      { name: 'Tidal Heart', zh: '潮汐之心', x: 1150, y: 1150 },
      { name: 'Stellar Shard', zh: '恒星碎片', x: 2050, y: 1500 },
    ],
  },
  {
    id: 2,
    name: 'Hollow Deep',
    nameZh: '幽深星渊',
    nebula: ['#120e2e', '#1e123a', '#0a1a2e'],
    accent: '#c9a7ff',
    station: { x: 1300, y: 900 },
    gate: { x: 2420, y: 1580 },
    planets: [
      { name: 'Abyss Eye', zh: '深渊之眼', type: 'storm', x: 500, y: 500, r: 72, blurb: 'A storm that watches you back.' },
      { name: 'Pale Wraith', zh: '苍白幽灵星', type: 'ice', x: 1400, y: 320, r: 54, blurb: 'Pale, silent, and very old.' },
      { name: 'Thorn World', zh: '荆棘星', type: 'toxic', x: 2150, y: 1000, r: 56, blurb: 'Beautiful spores, deadly air.' },
      { name: 'Silent Harbor', zh: '寂静港湾', type: 'ocean', x: 800, y: 1500, r: 62, blurb: 'A calm ocean at the edge of the dark.' },
    ],
    anomalies: [
      { name: 'Time Rift', zh: '时空裂隙', x: 1700, y: 1300 },
      { name: 'Ghost Signal', zh: '幽灵信号', x: 1000, y: 700 },
    ],
    relics: [
      { name: 'Ghost Beacon', zh: '幽灵信标', x: 300, y: 900 },
      { name: 'Royal Scepter', zh: '王者权杖', x: 2250, y: 700 },
      { name: 'Hourglass', zh: '时间沙漏', x: 1300, y: 1600 },
      { name: 'Genesis Ember', zh: '创世火种', x: 650, y: 250 },
    ],
  },
];

export const UPGRADES = [
  { id: 'engine', name: 'Engine Mk-II', zh: '引擎 Mk-II', cost: 120, desc: 'Thrust +25%, fuel use ×0.6' },
  { id: 'scanner', name: 'Scanner Mk-II', zh: '扫描仪 Mk-II', cost: 100, desc: 'Scan range 95 → 150' },
  { id: 'tank', name: 'Fuel Tank +50', zh: '燃料舱 +50', cost: 90, desc: 'Max fuel 100 → 150, refuel +50 now' },
  { id: 'hull', name: 'Hull Plating', zh: '船体装甲', cost: 80, desc: 'Max hull 100 → 160, asteroid damage halved' },
];

export const RANKS = [
  { min: 3500, letter: 'S', label: 'Legendary Cartographer' },
  { min: 2800, letter: 'A', label: 'Master Surveyor' },
  { min: 2000, letter: 'B', label: 'Seasoned Explorer' },
  { min: 0, letter: 'C', label: 'Rookie Pilot' },
];
