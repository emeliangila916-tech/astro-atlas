// Astro Atlas — the world: sectors, bodies, the ship, resources and the log.
// One world per seed; surveying a body or collecting a relic is a one-way
// change, and the chart percentage is the mission's progress bar.

import {
  SECTORS, PLANET_TYPES, TIME_LIMIT, FUEL_MAX, HULL_MAX,
  PLANET_CREDIT, ANOMALY_CREDIT, RELIC_CREDIT,
} from './config.js';
import { makeRng, clamp, dist } from './random.js';

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const sectors = SECTORS.map((def) => {
    const planets = def.planets.map((p, i) => ({
      ...p,
      palette: PLANET_TYPES[p.type],
      surveyed: false,
      craters: Array.from({ length: 7 }, () => ({
        a: rng.range(0, Math.PI * 2),
        d: rng.range(0.15, 0.75) * p.r,
        r: rng.range(0.06, 0.16) * p.r,
      })),
      bands: p.type === 'gas' || p.type === 'storm'
        ? Array.from({ length: 5 }, (_, b) => ({ y: -0.6 + b * 0.3, w: rng.range(0.1, 0.2) }))
        : [],
      key: `p${def.id}-${i}`,
    }));
    const anomalies = def.anomalies.map((a, i) => ({ ...a, scanned: false, phase: rng.range(0, Math.PI * 2), key: `a${def.id}-${i}` }));
    const relics = def.relics.map((r, i) => ({ ...r, taken: false, phase: rng.range(0, Math.PI * 2), key: `r${def.id}-${i}` }));
    // Asteroid drifters: seeded polygons that slowly tumble through the sector.
    const asteroids = Array.from({ length: 14 }, (_, i) => {
      const verts = Array.from({ length: 8 }, (_, v) => {
        const a = (v / 8) * Math.PI * 2;
        const rr = rng.range(0.6, 1) * 16;
        return { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
      });
      return {
        x: rng.range(120, 2480), y: rng.range(120, 1680),
        vx: rng.range(-14, 14), vy: rng.range(-14, 14),
        rot: rng.range(0, Math.PI * 2), vr: rng.range(-0.4, 0.4),
        verts, r: 16, key: `k${def.id}-${i}`,
      };
    });
    return { ...def, planets, anomalies, relics, asteroids };
  });

  const totalChart = sectors.reduce((n, s) => n + s.planets.length + s.anomalies.length + s.relics.length, 0);

  const world = {
    seed,
    sectors,
    totalChart,
    sectorIndex: 0,
    ship: { x: 1300, y: 1250, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL_MAX,
    fuelMax: FUEL_MAX,
    hull: HULL_MAX,
    hullMax: HULL_MAX,
    timeLeft: TIME_LIMIT,
    credits: 0,
    score: 0,
    upgrades: {},
    log: [],
    scanPulse: null, // {x, y, t}
    banner: null, // {text, sub, t}
    particles: [],
    state: 'title', // title | playing | workshop | paused | over
    overReason: null, // win | time | hull | stranded
    rank: null,
    stats: { surveyed: 0, anomalies: 0, relics: 0, jumps: 0, scans: 0 },
    muted: false,
  };
  logLine(world, 'Mission start — chart the three sectors of the Deep Field.');
  logLine(world, 'Survey planets, scan anomalies, recover 12 relics.');
  return world;
}

// --- queries ---------------------------------------------------------------

export function sector(world) {
  return world.sectors[world.sectorIndex];
}

export function chartDone(world) {
  let done = 0;
  for (const s of world.sectors) {
    done += s.planets.filter((p) => p.surveyed).length;
    done += s.anomalies.filter((a) => a.scanned).length;
    done += s.relics.filter((r) => r.taken).length;
  }
  return done;
}

export function chartPercent(world) {
  return Math.round((chartDone(world) / world.totalChart) * 100);
}

export function scanRange(world) {
  return world.upgrades.scanner ? 150 : 95;
}

export function nearestScannable(world) {
  const s = sector(world);
  const { x, y } = world.ship;
  const range = scanRange(world);
  let best = null;
  let bestD = Infinity;
  for (const p of s.planets) {
    if (p.surveyed) continue;
    const d = dist(x, y, p.x, p.y) - p.r;
    if (d <= range && d < bestD) { best = { kind: 'planet', body: p }; bestD = d; }
  }
  for (const a of s.anomalies) {
    if (a.scanned) continue;
    const d = dist(x, y, a.x, a.y) - 26;
    if (d <= range && d < bestD) { best = { kind: 'anomaly', body: a }; bestD = d; }
  }
  return best;
}

export function nearStation(world) {
  const s = sector(world);
  return dist(world.ship.x, world.ship.y, s.station.x, s.station.y) <= 110;
}

export function nearGate(world) {
  const s = sector(world);
  return dist(world.ship.x, world.ship.y, s.gate.x, s.gate.y) <= 110;
}

// --- actions ---------------------------------------------------------------

export function logLine(world, text) {
  world.log.push(text);
  if (world.log.length > 9) world.log.shift();
}

export function addParticles(world, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    world.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0.6 + Math.random() * 0.5, color });
  }
}

export function surveyNearest(world) {
  if (world.state !== 'playing') return false;
  const target = nearestScannable(world);
  if (!target) return false;
  if (world.fuel < 3) return false;
  world.fuel -= 3;
  world.stats.scans++;
  world.scanPulse = { x: target.body.x, y: target.body.y, t: 0 };
  if (target.kind === 'planet') {
    target.body.surveyed = true;
    world.stats.surveyed++;
    world.credits += PLANET_CREDIT;
    world.score += PLANET_CREDIT;
    logLine(world, `Surveyed ${target.body.name} — ${target.body.blurb} (+${PLANET_CREDIT} cr)`);
    addParticles(world, target.body.x, target.body.y, '#7ee2a8', 18);
  } else {
    target.body.scanned = true;
    world.stats.anomalies++;
    world.credits += ANOMALY_CREDIT;
    world.score += ANOMALY_CREDIT;
    logLine(world, `Anomaly scanned: ${target.body.name} — strange readings logged (+${ANOMALY_CREDIT} cr)`);
    addParticles(world, target.body.x, target.body.y, '#c9a7ff', 18);
  }
  checkChartComplete(world);
  return true;
}

export function collectRelics(world) {
  if (world.state !== 'playing') return;
  const s = sector(world);
  for (const r of s.relics) {
    if (r.taken) continue;
    if (dist(world.ship.x, world.ship.y, r.x, r.y) < 34) {
      r.taken = true;
      world.stats.relics++;
      world.credits += RELIC_CREDIT;
      world.score += RELIC_CREDIT;
      logLine(world, `Relic recovered: ${r.name} (+${RELIC_CREDIT} cr)`);
      addParticles(world, r.x, r.y, '#ffd76a', 26);
      checkChartComplete(world);
    }
  }
}

export function jumpSector(world) {
  if (world.state !== 'playing' || !nearGate(world)) return false;
  if (world.fuel < 15) return false;
  world.fuel -= 15;
  world.stats.jumps++;
  world.sectorIndex = (world.sectorIndex + 1) % world.sectors.length;
  const s = sector(world);
  world.ship.x = s.station.x;
  world.ship.y = s.station.y + 260;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.banner = { text: s.name, sub: s.nameZh, t: 0 };
  logLine(world, `Jumped to ${s.name} (${s.nameZh}).`);
  addParticles(world, world.ship.x, world.ship.y, s.accent, 30);
  return true;
}

export function buyUpgrade(world, id, cost, apply) {
  if (world.upgrades[id] || world.credits < cost) return false;
  world.credits -= cost;
  world.upgrades[id] = true;
  apply(world);
  logLine(world, `Workshop: installed ${id}.`);
  return true;
}

export function refuel(world, cost, amount) {
  if (world.credits < cost || world.fuel >= world.fuelMax) return false;
  world.credits -= cost;
  world.fuel = Math.min(world.fuelMax, world.fuel + amount);
  logLine(world, `Refuelled +${amount} fuel at the station.`);
  return true;
}

export function emergencyRefuel(world) {
  if (world.credits >= 50) {
    world.credits -= 50;
    world.fuel = 40;
    logLine(world, 'Tank dry — emergency refuel dispatched (-50 cr, +40 fuel).');
    return true;
  }
  endMission(world, 'stranded');
  return false;
}

export function checkChartComplete(world) {
  if (world.state === 'playing' && chartDone(world) >= world.totalChart) {
    endMission(world, 'win');
  }
}

export function endMission(world, reason) {
  if (world.state === 'over') return;
  world.state = 'over';
  world.overReason = reason;
  const chart = chartPercent(world);
  const timeBonus = reason === 'win' ? Math.round(world.timeLeft) * 2 : 0;
  const chartBonus = chart * 10;
  const relicBonus = world.stats.relics * 25;
  world.score += chartBonus + relicBonus + timeBonus;
  world.finalBonus = { chartBonus, relicBonus, timeBonus };
  const score = world.score;
  world.rank = score >= 3500 ? 'S' : score >= 2800 ? 'A' : score >= 2000 ? 'B' : 'C';
  const label = { win: 'Chart complete — the Deep Field is mapped!', time: 'Mission clock expired.', hull: 'Hull breached — the ship is lost.', stranded: 'Stranded with an empty tank.' }[reason];
  logLine(world, label);
}

export function damageHull(world, amount) {
  if (world.state !== 'playing') return;
  const dmg = world.upgrades.hull ? Math.ceil(amount / 2) : amount;
  world.hull = clamp(world.hull - dmg, 0, world.hullMax);
  if (world.hull <= 0) endMission(world, 'hull');
}

export function resetWorld(world) {
  const fresh = buildWorld(world.seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}
