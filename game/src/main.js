// Astro Atlas — the loop: physics, missions, screens, and the deterministic
// shot poses plus a scripted self-test the maker runs headless.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, THRUST, MAX_SPEED, DRAG, THRUST_FUEL, JUMP_FUEL, REFUEL_COST, REFUEL_AMOUNT, UPGRADES } from './config.js';
import { clamp, dist } from './random.js';
import {
  buildWorld, sector, surveyNearest, collectRelics, jumpSector, buyUpgrade,
  refuel, emergencyRefuel, endMission, damageHull, nearStation, nearGate,
  nearestScannable, logLine, resetWorld, chartPercent,
} from './world.js';
import { createInput, thrustVector } from './input.js';
import { createRenderer } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || null;
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const world = buildWorld(seed);
const input = createInput(canvas);
const renderer = createRenderer(world);

// --- tiny procedural sound (WebAudio, no files) -----------------------------
let audioCtx = null;
function beep(freq, dur = 0.08, type = 'sine', gain = 0.05) {
  if (world.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; a game without it still plays */ }
}

// --- state transitions -------------------------------------------------------

function startMission() {
  resetWorld(world);
  world.state = 'playing';
  world.banner = { text: sector(world).name, sub: sector(world).nameZh, t: 0 };
  logLine(world, 'Launch confirmed. Good hunting, Cartographer.');
  beep(520, 0.12, 'sine', 0.06);
}

function openWorkshop() {
  world.state = 'workshop';
  beep(660, 0.06, 'sine', 0.04);
}

function closeWorkshop() {
  world.state = 'playing';
  input.clearPressed();
}

// --- per-frame update --------------------------------------------------------

let lastHit = -10;
let elapsed = 0;

function update(dt) {
  elapsed += dt;
  // Particles and pulses always animate.
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.t -= dt;
  }
  world.particles = world.particles.filter((p) => p.t > 0);
  if (world.scanPulse) {
    world.scanPulse.t += dt * 1.1;
    if (world.scanPulse.t > 1) world.scanPulse = null;
  }
  if (world.banner) {
    world.banner.t += dt;
    if (world.banner.t > 2.8) world.banner = null;
  }

  if (world.state === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter') || input.consumeClick()) startMission();
    return;
  }
  if (world.state === 'over') {
    if (input.wasPressed('KeyR')) startMission();
    return;
  }
  if (world.state === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) { world.state = 'playing'; input.clearPressed(); }
    if (input.wasPressed('KeyR')) startMission();
    return;
  }
  if (world.state === 'workshop') {
    if (input.wasPressed('KeyE') || input.wasPressed('Escape')) closeWorkshop();
    const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
    UPGRADES.forEach((u, i) => {
      if (input.wasPressed(keys[i])) {
        const ok = buyUpgrade(world, u.id, u.cost, (w) => {
          if (u.id === 'tank') { w.fuelMax = 150; w.fuel = Math.min(150, w.fuel + 50); }
          if (u.id === 'hull') { w.hullMax = 160; w.hull = Math.min(160, w.hull + 60); }
        });
        if (ok) beep(880, 0.1, 'triangle', 0.06);
      }
    });
    if (input.wasPressed('Digit5')) {
      if (refuel(world, REFUEL_COST, REFUEL_AMOUNT)) beep(700, 0.08, 'sine', 0.05);
    }
    if (input.wasPressed('KeyR')) startMission();
    return;
  }

  // --- playing ---
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    endMission(world, 'time');
    return;
  }
  if (input.wasPressed('KeyM')) world.muted = !world.muted;
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) { world.state = 'paused'; input.clearPressed(); return; }
  if (input.wasPressed('KeyR')) { startMission(); return; }

  // Thrust.
  const tv = thrustVector(input);
  const ship = world.ship;
  const thrustMul = world.upgrades.engine ? 1.25 : 1;
  const fuelMul = world.upgrades.engine ? 0.6 : 1;
  ship.thrusting = false;
  if ((tv.x !== 0 || tv.y !== 0) && world.fuel > 0) {
    ship.vx += tv.x * THRUST * thrustMul * dt;
    ship.vy += tv.y * THRUST * thrustMul * dt;
    ship.thrusting = true;
    world.fuel = Math.max(0, world.fuel - THRUST_FUEL * fuelMul * dt);
  }
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.x = clamp(ship.x + ship.vx * dt, 24, WORLD_W - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 24, WORLD_H - 24);

  // Fuel rescue.
  if (world.fuel <= 0 && world.state === 'playing') {
    world.fuel = 0;
    emergencyRefuel(world);
    if (world.state !== 'playing') return;
  }

  // Scan by key or by clicking a body.
  if (input.wasPressed('Space')) {
    if (surveyNearest(world)) beep(980, 0.12, 'sine', 0.06);
  }
  const click = input.consumeClick();
  if (click) {
    const wx = click.x + renderer.camera.x;
    const wy = click.y + renderer.camera.y;
    const s = sector(world);
    let hit = null;
    for (const p of s.planets) {
      if (!p.surveyed && dist(wx, wy, p.x, p.y) <= p.r + 26) hit = p;
    }
    for (const a of s.anomalies) {
      if (!a.scanned && dist(wx, wy, a.x, a.y) <= 46) hit = a;
    }
    if (hit) {
      // Fly the click onto the body: if it is in scan range, survey it.
      const d = dist(ship.x, ship.y, hit.x, hit.y) - (hit.r || 26);
      if (d <= (world.upgrades.scanner ? 150 : 95)) {
        if (surveyNearest(world)) beep(980, 0.12, 'sine', 0.06);
      } else {
        logLine(world, `${hit.name} is out of scan range — fly closer.`);
      }
    }
  }

  // Dock / jump.
  if (input.wasPressed('KeyE')) {
    if (nearStation(world)) openWorkshop();
    else if (nearGate(world)) {
      if (jumpSector(world)) beep(440, 0.2, 'sawtooth', 0.04);
    }
  }

  // Relics, asteroids, sector drift.
  collectRelics(world);
  if (world.state !== 'playing') return;
  const s = sector(world);
  for (const a of s.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 60) a.x = WORLD_W - 60;
    if (a.x > WORLD_W - 60) a.x = 60;
    if (a.y < 60) a.y = WORLD_H - 60;
    if (a.y > WORLD_H - 60) a.y = 60;
    if (elapsed - lastHit > 0.6 && dist(ship.x, ship.y, a.x, a.y) < a.r + 14) {
      lastHit = elapsed;
      damageHull(world, 10);
      ship.vx = (ship.x - a.x) * 4;
      ship.vy = (ship.y - a.y) * 4;
      addImpact(world, ship.x, ship.y);
      beep(160, 0.15, 'square', 0.06);
    }
  }

  // Status line for screen readers (frozen after a self-test, so its report stays readable).
  if (!world.selfTestDone) {
    statusEl.textContent = `Sector ${s.name}. Fuel ${Math.round(world.fuel)}, time ${Math.round(world.timeLeft)} seconds, chart ${chartPercent(world)} percent, ${world.credits} credits.`;
  }
}

function addImpact(world, x, y) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    world.particles.push({ x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, t: 0.5, color: '#ff8a7a' });
  }
}

// --- deterministic shot poses -------------------------------------------------

function poseShot(kind) {
  if (kind === 'start') {
    world.state = 'title';
    return;
  }
  if (kind === 'play') {
    // A rich mid-game frame in the Ember Belt, beside the ringed giant.
    world.sectorIndex = 1;
    const s = sector(world);
    world.state = 'playing';
    world.credits = 640;
    world.score = 640;
    world.fuel = 72;
    world.timeLeft = 283;
    world.hull = 84;
    s.planets[0].surveyed = true;
    s.planets[2].surveyed = true;
    s.anomalies[0].scanned = true;
    s.relics[0].taken = true;
    s.relics[2].taken = true;
    world.stats.surveyed = 2;
    world.stats.anomalies = 1;
    world.stats.relics = 2;
    world.stats.scans = 3;
    const giant = s.planets[1]; // Ashen Ring, the ringed gas giant
    world.ship.x = giant.x - 190;
    world.ship.y = giant.y + 120;
    world.ship.vx = 40;
    world.ship.vy = -12;
    world.ship.angle = Math.atan2(-12, 40);
    world.scanPulse = { x: giant.x, y: giant.y, t: 0.25 };
    logLine(world, 'Surveyed Molten Core — A world that never finished cooling. (+40 cr)');
    logLine(world, 'Surveyed Crystal Shard — A planet of singing crystal. (+40 cr)');
    logLine(world, 'Anomaly scanned: Dark Surge — strange readings logged (+60 cr)');
    logLine(world, 'Relic recovered: Void Tear (+150 cr)');
    logLine(world, 'Relic recovered: Tidal Heart (+150 cr)');
    return;
  }
  if (kind === 'workshop') {
    world.state = 'workshop';
    world.credits = 640;
    world.fuel = 72;
    world.hull = 84;
    world.timeLeft = 301;
    world.upgrades.engine = true;
    const s = sector(world);
    world.ship.x = s.station.x + 150;
    world.ship.y = s.station.y;
    logLine(world, 'Docked at Aurora Reach station.');
    return;
  }
  if (kind === 'end') {
    // A completed chart: everything surveyed, then the win screen.
    for (const sec of world.sectors) {
      sec.planets.forEach((p) => { p.surveyed = true; });
      sec.anomalies.forEach((a) => { a.scanned = true; });
      sec.relics.forEach((r) => { r.taken = true; });
    }
    world.stats = { surveyed: 12, anomalies: 6, relics: 12, jumps: 2, scans: 18 };
    world.credits = 2140;
    world.score = 2140;
    world.timeLeft = 96;
    world.fuel = 41;
    world.state = 'playing';
    endMission(world, 'win');
  }
}

// --- scripted self-test -------------------------------------------------------

const testErrors = [];
window.addEventListener('error', (e) => testErrors.push(String(e.message || e.error)));

function runSelfTest() {
  const results = [];
  const check = (step, ok, detail) => results.push({ step, ok: !!ok, detail: detail || '' });
  try {
    // 1. Launch from the title screen.
    input.pressed.add('Enter');
    update(0.016);
    check('launch', world.state === 'playing', `state=${world.state}`);
    // 2. Survey a planet.
    const p0 = sector(world).planets[0];
    world.ship.x = p0.x + p0.r + 40;
    world.ship.y = p0.y;
    world.ship.vx = 0; world.ship.vy = 0;
    const before = world.credits;
    const surveyed = surveyNearest(world);
    check('survey-planet', surveyed && p0.surveyed && world.credits === before + 40, `surveyed=${p0.surveyed} credits=${world.credits}`);
    // 3. Scan an anomaly.
    const a0 = sector(world).anomalies[0];
    world.ship.x = a0.x + 40;
    world.ship.y = a0.y;
    const scanned = surveyNearest(world);
    check('scan-anomaly', scanned && a0.scanned, `scanned=${a0.scanned}`);
    // 4. Collect a relic by flying over it.
    const r0 = sector(world).relics[0];
    world.ship.x = r0.x;
    world.ship.y = r0.y;
    collectRelics(world);
    check('collect-relic', r0.taken, `taken=${r0.taken}`);
    // 5. Thrust physics: hold D for 30 frames, the ship must move and burn fuel.
    const fx = world.ship.x;
    const ff = world.fuel;
    input.keys.add('KeyD');
    for (let i = 0; i < 30; i++) update(0.016);
    input.keys.delete('KeyD');
    check('thrust', world.ship.x > fx + 5 && world.fuel < ff, `moved=${(world.ship.x - fx).toFixed(1)} fuel ${ff.toFixed(1)}→${world.fuel.toFixed(1)}`);
    // 6. Workshop: dock, buy an upgrade, refuel.
    const st = sector(world).station;
    world.ship.x = st.x + 40;
    world.ship.y = st.y;
    world.ship.vx = 0; world.ship.vy = 0;
    world.credits = 500;
    input.pressed.add('KeyE');
    update(0.016);
    check('open-workshop', world.state === 'workshop', `state=${world.state}`);
    input.pressed.add('Digit1');
    update(0.016);
    check('buy-upgrade', !!world.upgrades.engine && world.credits === 380, `engine=${!!world.upgrades.engine} credits=${world.credits}`);
    input.pressed.add('Digit5');
    update(0.016);
    check('refuel', world.fuel > 0, `fuel=${world.fuel.toFixed(1)}`);
    input.pressed.add('KeyE');
    update(0.016);
    check('close-workshop', world.state === 'playing', `state=${world.state}`);
    // 7. Jump through the gate to the next sector.
    const g = sector(world).gate;
    world.ship.x = g.x;
    world.ship.y = g.y;
    world.ship.vx = 0; world.ship.vy = 0;
    const si = world.sectorIndex;
    input.pressed.add('KeyE');
    update(0.016);
    check('jump-sector', world.sectorIndex === (si + 1) % 3, `sector=${world.sectorIndex}`);
    // 8. Finish the chart: mark everything done and confirm the win screen.
    for (const sec of world.sectors) {
      sec.planets.forEach((p) => { p.surveyed = true; });
      sec.anomalies.forEach((a) => { a.scanned = true; });
      sec.relics.forEach((r) => { r.taken = true; });
    }
    world.state = 'playing';
    endMission(world, 'win');
    check('mission-win', world.state === 'over' && world.overReason === 'win' && !!world.rank, `state=${world.state} rank=${world.rank} score=${world.score}`);
    // 9. Restart from the end screen.
    input.pressed.add('KeyR');
    update(0.016);
    check('restart', world.state === 'playing' && world.credits === 0, `state=${world.state}`);
  } catch (err) {
    results.push({ step: 'exception', ok: false, detail: String(err && err.stack || err) });
  }
  const failed = results.filter((r) => !r.ok);
  const errors = testErrors.slice();
  const report = { pass: failed.length === 0 && errors.length === 0, results, errors };
  world.selfTestDone = true;
  statusEl.textContent = 'SELFTEST ' + JSON.stringify(report);
  document.title = 'SELFTEST ' + (report.pass ? 'PASS' : 'FAIL');
}

// --- boot ---------------------------------------------------------------------

if (shot) poseShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.draw(ctx, input, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (selftest) {
  setTimeout(runSelfTest, 400);
}
