// Astro Atlas — every pixel the player sees: parallax starfield, nebulae,
// planets with atmosphere and rings, the ship, the HUD, the log, the minimap,
// and the title / workshop / mission-end screens.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, UPGRADES, RANKS } from './config.js';
import { makeRng, clamp, formatTime } from './random.js';
import { sector, chartPercent, chartDone, scanRange, nearStation, nearGate, nearestScannable } from './world.js';

function radialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function createRenderer(world) {
  const rng = makeRng(world.seed * 331 + 7);
  // Screen-space parallax layers: stars wrap around the view as the camera moves.
  const starLayers = [0.15, 0.35, 0.6].map((factor, li) => ({
    factor,
    stars: Array.from({ length: 90 + li * 60 }, () => ({
      x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
      r: rng.range(0.5, 1.4 + li * 0.5), tw: rng.range(0, Math.PI * 2),
    })),
  }));
  const nebulae = Array.from({ length: 7 }, (_, i) => ({
    x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
    r: rng.range(260, 520),
    sprite: radialSprite(256, [[0, world.sectors[i % 3].nebula[i % 3] + '55'], [0.6, world.sectors[i % 3].nebula[(i + 1) % 3] + '22'], [1, '#00000000']]),
  }));
  // Deep-space backdrop gradient, painted once.
  const bg = document.createElement('canvas');
  bg.width = VIEW_W;
  bg.height = VIEW_H;
  const b = bg.getContext('2d');
  const grad = b.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a0f24');
  grad.addColorStop(1, '#120a24');
  b.fillStyle = grad;
  b.fillRect(0, 0, VIEW_W, VIEW_H);

  const renderer = {
    camera: { x: 0, y: 0 },
    draw(ctx, input, time) {
      const s = sector(world);
      const ship = world.ship;
      // Camera follows the ship; on the title screen it drifts slowly.
      if (world.state === 'title') {
        const t = time * 0.03;
        renderer.camera.x = (Math.sin(t) * 0.5 + 0.5) * (WORLD_W - VIEW_W);
        renderer.camera.y = (Math.cos(t * 0.7) * 0.5 + 0.5) * (WORLD_H - VIEW_H);
      } else {
        renderer.camera.x = clamp(ship.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
        renderer.camera.y = clamp(ship.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
      }
      const cam = renderer.camera;
      ctx.drawImage(bg, 0, 0);
      // Nebulae, slow parallax.
      for (const n of nebulae) {
        const nx = (((n.x - cam.x * 0.12) % (VIEW_W + 600)) + VIEW_W + 600) % (VIEW_W + 600) - 300;
        const ny = (((n.y - cam.y * 0.12) % (VIEW_H + 600)) + VIEW_H + 600) % (VIEW_H + 600) - 300;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(n.sprite, nx - n.r / 2, ny - n.r / 2, n.r, n.r);
      }
      ctx.globalAlpha = 1;
      // Star layers, twinkling.
      for (const layer of starLayers) {
        for (const st of layer.stars) {
          const sx = (((st.x - cam.x * layer.factor) % VIEW_W) + VIEW_W) % VIEW_W;
          const sy = (((st.y - cam.y * layer.factor) % VIEW_H) + VIEW_H) % VIEW_H;
          ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 1.4 + st.tw));
          ctx.fillStyle = '#dfe9ff';
          ctx.fillRect(sx, sy, st.r, st.r);
        }
      }
      ctx.globalAlpha = 1;

      drawSectorBodies(ctx, world, cam, time);
      drawShip(ctx, world, cam, time);
      drawParticles(ctx, world, cam);
      if (world.scanPulse) drawScanPulse(ctx, world, cam);
      drawHud(ctx, world, time);
      drawLog(ctx, world);
      drawMinimap(ctx, world);
      drawPrompt(ctx, world, input);
      if (world.banner) drawBanner(ctx, world);
      if (world.state === 'title') drawTitle(ctx, world, time);
      if (world.state === 'workshop') drawWorkshop(ctx, world, input);
      if (world.state === 'paused') drawCenterOverlay(ctx, 'PAUSED', 'Press P to resume · R to restart');
      if (world.state === 'over') drawEndScreen(ctx, world);
    },
  };
  return renderer;
}

// --- world-space bodies ----------------------------------------------------

function drawSectorBodies(ctx, world, cam, time) {
  const s = sector(world);
  const ox = -cam.x;
  const oy = -cam.y;
  // Jump gate.
  const g = s.gate;
  ctx.save();
  ctx.translate(g.x + ox, g.y + oy);
  ctx.strokeStyle = '#8ef2ff';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 64, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 3);
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 46, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#cfe9ff';
  ctx.beginPath(); ctx.arc(-52, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(52, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JUMP GATE', g.x + ox, g.y + oy + 84);

  // Space station.
  const st = s.station;
  ctx.save();
  ctx.translate(st.x + ox, st.y + oy);
  ctx.rotate(Math.sin(time * 0.4) * 0.03);
  ctx.fillStyle = '#2a3450';
  ctx.strokeStyle = '#7fa8d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 34;
    const py = Math.sin(a) * 34;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ff5a5a' : '#5a1a1a';
  ctx.beginPath(); ctx.arc(24, -20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-24, 20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('STATION · 空间站', st.x + ox, st.y + oy + 56);

  // Planets.
  for (const p of s.planets) drawPlanet(ctx, p, ox, oy, time);
  // Anomalies.
  for (const a of s.anomalies) {
    if (a.scanned) continue;
    const x = a.x + ox;
    const y = a.y + oy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.8 + a.phase);
    ctx.strokeStyle = '#c9a7ff';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, 14 + k * 9, k * 1.2, k * 1.2 + Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e6d9ff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('? ' + a.name, x, y - 44);
  }
  // Relics.
  for (const r of s.relics) {
    if (r.taken) continue;
    const x = r.x + ox;
    const y = r.y + oy;
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + r.phase);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.6 + r.phase);
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 18 * pulse;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255, 215, 106, ${0.5 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 20 + 6 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Asteroids.
  for (const a of s.asteroids) {
    const x = a.x + ox;
    const y = a.y + oy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6e6a63';
    ctx.strokeStyle = '#8d8880';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    a.verts.forEach((v, i) => { if (i === 0) ctx.moveTo(v.x, v.y); else ctx.lineTo(v.x, v.y); });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Scan-range ring around the ship when a target is near.
  const target = nearestScannable(world);
  if (target && world.state === 'playing') {
    ctx.strokeStyle = 'rgba(126, 226, 168, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(target.body.x + ox, target.body.y + oy, (target.body.r || 26) + scanRange(world), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawPlanet(ctx, p, ox, oy, time) {
  const x = p.x + ox;
  const y = p.y + oy;
  const [deep, base, light] = p.palette.colors;
  ctx.save();
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, p.r * 0.7, x, y, p.r * 1.45);
  glow.addColorStop(0, light + '44');
  glow.addColorStop(1, '#00000000');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, p.r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  // Ring behind.
  if (p.palette.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.32);
    ctx.strokeStyle = p.palette.ring;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 1.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Sphere.
  const grad = ctx.createRadialGradient(x - p.r * 0.35, y - p.r * 0.4, p.r * 0.1, x, y, p.r);
  grad.addColorStop(0, light);
  grad.addColorStop(0.45, base);
  grad.addColorStop(1, deep);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.fill();
  // Surface detail, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const c of p.craters) {
    ctx.beginPath();
    ctx.arc(x + Math.cos(c.a) * c.d, y + Math.sin(c.a) * c.d, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of p.bands) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x - p.r, y + b.y * p.r, p.r * 2, b.w * p.r);
  }
  // Night side.
  const night = ctx.createLinearGradient(x - p.r, y - p.r, x + p.r, y + p.r);
  night.addColorStop(0, '#00000000');
  night.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = night;
  ctx.fillRect(x - p.r, y - p.r, p.r * 2, p.r * 2);
  ctx.restore();
  // Ring front half.
  if (p.palette.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.32);
    ctx.strokeStyle = p.palette.ring;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 1.7, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Label + surveyed mark.
  ctx.fillStyle = p.surveyed ? '#7ee2a8' : '#e8f0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((p.surveyed ? '✓ ' : '') + p.name, x, y - p.r - 12);
  ctx.fillStyle = '#b9c6e0';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(p.zh, x, y + p.r + 18);
}

function drawShip(ctx, world, cam, time) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame.
  if (ship.thrusting && world.state === 'playing') {
    const flick = 14 + Math.random() * 10;
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(0.5, '#ff9a3d');
    grad.addColorStop(1, '#ff5a3d00');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowColor = '#7fd0ff';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#dfe9ff';
  ctx.strokeStyle = '#5a7fb5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1a6fb5';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.t / 1.1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScanPulse(ctx, world, cam) {
  const p = world.scanPulse;
  if (!p) return;
  const r = p.t * 320;
  ctx.strokeStyle = `rgba(126, 226, 168, ${Math.max(0, 0.9 - p.t)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x - cam.x, p.y - cam.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(126, 226, 168, ${Math.max(0, 0.5 - p.t * 0.5)})`;
  ctx.beginPath();
  ctx.arc(p.x - cam.x, p.y - cam.y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
}

// --- screen-space HUD ------------------------------------------------------

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6, 12, 26, ${alpha})`;
  ctx.strokeStyle = 'rgba(127, 168, 216, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 4);
  ctx.fill();
}

function drawHud(ctx, world, time) {
  const s = sector(world);
  panel(ctx, 12, 12, VIEW_W - 24, 52, 0.66);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FUEL', 28, 30);
  const fuelFrac = world.fuel / world.fuelMax;
  bar(ctx, 72, 22, 150, 14, fuelFrac, fuelFrac > 0.5 ? '#3fce7a' : fuelFrac > 0.25 ? '#ffb347' : '#ff5a5a');
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(world.fuel)} / ${world.fuelMax}`, 228, 30);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('HULL', 300, 30);
  bar(ctx, 348, 22, 110, 14, world.hull / world.hullMax, '#5aa8ff');
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(world.hull)}`, 464, 30);
  ctx.fillStyle = world.timeLeft < 60 ? '#ff8a7a' : '#e8f0ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`◷ ${formatTime(world.timeLeft)}`, 520, 30);
  // Chart progress, centre.
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('CHART', 640, 30);
  const pct = chartPercent(world);
  bar(ctx, 700, 22, 170, 14, pct / 100, '#c9a7ff');
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${pct}%  ${chartDone(world)}/${world.totalChart}`, 876, 30);
  // Credits + relics, right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`◆ ${world.credits} cr`, 1120, 30);
  ctx.fillStyle = '#7ee2a8';
  ctx.fillText(`⬡ ${world.stats.relics}/12`, 1228, 30);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Sector tag under the bar.
  ctx.fillStyle = s.accent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${s.name} · ${s.nameZh}`, 28, 84);
  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(232, 240, 255, 0.6)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD / ←↑→↓ thrust · SPACE scan · E dock / jump · P pause · R restart · M mute', 28, VIEW_H - 16);
}

function drawLog(ctx, world) {
  const x = VIEW_W - 292;
  const y = 78;
  const w = 280;
  const h = 216;
  panel(ctx, x, y, w, h, 0.66);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG · 发现日志', x + 12, y + 20);
  ctx.strokeStyle = 'rgba(127, 168, 216, 0.3)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 30);
  ctx.lineTo(x + w - 12, y + 30);
  ctx.stroke();
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '11.5px system-ui, sans-serif';
  const lines = world.log.slice(-8);
  lines.forEach((line, i) => {
    const text = line.length > 44 ? line.slice(0, 43) + '…' : line;
    ctx.fillText(text, x + 12, y + 52 + i * 20);
  });
}

function drawMinimap(ctx, world) {
  const s = sector(world);
  const w = 200;
  const h = 140;
  const x = VIEW_W - w - 12;
  const y = VIEW_H - h - 36;
  panel(ctx, x, y, w, h, 0.66);
  const sx = (wx) => x + 8 + (wx / WORLD_W) * (w - 16);
  const sy = (wy) => y + 8 + (wy / WORLD_H) * (h - 16);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(s.name.toUpperCase(), x + 10, y + 14);
  for (const p of s.planets) {
    ctx.fillStyle = p.surveyed ? '#3fce7a' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of s.relics) {
    if (r.taken) continue;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(sx(r.x), sy(r.y), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of s.anomalies) {
    if (a.scanned) continue;
    ctx.fillStyle = '#c9a7ff';
    ctx.beginPath();
    ctx.arc(sx(a.x), sy(a.y), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7fa8d8';
  ctx.fillRect(sx(s.station.x) - 3, sy(s.station.y) - 3, 6, 6);
  ctx.strokeStyle = '#8ef2ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx(s.gate.x), sy(s.gate.y), 5, 0, Math.PI * 2);
  ctx.stroke();
  // The ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPrompt(ctx, world, input) {
  if (world.state !== 'playing') return;
  let text = null;
  const target = nearestScannable(world);
  if (target) {
    text = `[SPACE] Survey ${target.body.name} · 扫描${target.body.zh} (−${3} fuel)`;
  } else if (nearStation(world)) {
    text = '[E] Dock at the station — workshop & refuel · 停靠空间站';
  } else if (nearGate(world)) {
    text = '[E] Jump to the next sector (−15 fuel) · 跃迁下一个星区';
  }
  if (!text) return;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 28;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 64;
  panel(ctx, x, y, w, 32, 0.8);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y + 21);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const a = b.t < 0.4 ? b.t / 0.4 : b.t > 2.2 ? Math.max(0, 1 - (b.t - 2.2) / 0.6) : 1;
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(b.text, VIEW_W / 2, 300);
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(b.sub, VIEW_W / 2, 336);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// --- overlays ----------------------------------------------------------------

function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(3, 6, 16, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawCenterOverlay(ctx, title, sub) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 28);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world, time) {
  dim(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd0ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   ·   S P A C E   E X P L O R A T I O N', VIEW_W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('ASTRO ATLAS', VIEW_W / 2, 248);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('星图远征 · Chart the Deep Field', VIEW_W / 2, 292);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Three sectors. Twelve planets. Six anomalies. Twelve relics. One ship, one clock.', VIEW_W / 2, 340);
  ctx.fillText('Survey every world, recover every relic, and bring the chart home.', VIEW_W / 2, 366);
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'WASD / Arrow keys — thrust · SPACE — scan a nearby world',
    'E — dock at a station / jump through a gate · P — pause · R — restart',
    'Fuel burns when you thrust. The mission clock never stops.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 420 + i * 26));
  ctx.fillStyle = `rgba(255, 233, 168, ${0.65 + 0.35 * Math.sin(time * 3)})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('— Press ENTER to launch —', VIEW_W / 2, 540);
  ctx.textAlign = 'left';
}

function drawWorkshop(ctx, world, input) {
  dim(ctx, 0.6);
  const x = (VIEW_W - 680) / 2;
  const y = 110;
  panel(ctx, x, y, 680, 520, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('SHIP WORKSHOP · 飞船工坊', VIEW_W / 2, y + 44);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Credits: ◆ ${world.credits} cr    Fuel: ${Math.round(world.fuel)} / ${world.fuelMax}    Hull: ${Math.round(world.hull)} / ${world.hullMax}`, VIEW_W / 2, y + 74);
  // Upgrade cards, two columns.
  UPGRADES.forEach((u, i) => {
    const cx = x + 24 + (i % 2) * 326;
    const cy = y + 100 + Math.floor(i / 2) * 118;
    const owned = !!world.upgrades[u.id];
    const afford = world.credits >= u.cost;
    panel(ctx, cx, cy, 302, 100, owned ? 0.5 : 0.85);
    ctx.textAlign = 'left';
    ctx.fillStyle = owned ? '#7ee2a8' : '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${u.name} · ${u.zh}`, cx + 14, cy + 28);
    ctx.fillStyle = '#b9c6e0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(u.desc, cx + 14, cy + 52);
    ctx.fillStyle = owned ? '#7ee2a8' : afford ? '#ffd76a' : '#8a94a8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(owned ? '✓ INSTALLED' : `[${i + 1}] BUY — ${u.cost} cr`, cx + 14, cy + 80);
  });
  // Refuel row.
  const ry = y + 344;
  panel(ctx, x + 24, ry, 632, 64, 0.85);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Refuel +50 · 补充燃料', x + 40, ry + 28);
  ctx.fillStyle = '#b9c6e0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Station tanks are always full — 20 credits a fill.', x + 40, ry + 48);
  ctx.fillStyle = world.credits >= 20 && world.fuel < world.fuelMax ? '#ffd76a' : '#8a94a8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('[5] REFUEL — 20 cr', x + 656 - 16, ry + 40);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1–4 to buy, 5 to refuel · E / ESC to undock', VIEW_W / 2, y + 448);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, world) {
  dim(ctx, 0.68);
  const win = world.overReason === 'win';
  const titles = {
    win: 'MISSION COMPLETE',
    time: 'TIME EXPIRED',
    hull: 'SHIP LOST',
    stranded: 'STRANDED',
  };
  const subs = {
    win: 'The Deep Field is fully charted. The Atlas is yours.',
    time: 'The mission clock ran out with the chart unfinished.',
    hull: 'The hull gave out among the asteroids.',
    stranded: 'Out of fuel, out of credits, out of road.',
  };
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#7ee2a8' : '#ff8a7a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(titles[world.overReason] || 'MISSION OVER', VIEW_W / 2, 150);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(subs[world.overReason] || '', VIEW_W / 2, 184);
  // Rank letter.
  const rankDef = RANKS.find((r) => world.score >= r.min);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText(`RANK ${world.rank}`, VIEW_W / 2, 300);
  ctx.fillStyle = '#c9d6ee';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(rankDef ? rankDef.label : '', VIEW_W / 2, 330);
  // Stats grid.
  const b = world.finalBonus || { chartBonus: 0, relicBonus: 0, timeBonus: 0 };
  const rows = [
    [`Planets surveyed · 勘测星球`, `${world.stats.surveyed} / 12`],
    [`Anomalies scanned · 扫描异常`, `${world.stats.anomalies} / 6`],
    [`Relics recovered · 回收遗物`, `${world.stats.relics} / 12`],
    [`Chart complete · 星图完成度`, `${chartPercent(world)}%`],
    [`Sector jumps · 跃迁次数`, `${world.stats.jumps}`],
    [`Chart bonus · 星图奖励`, `+${b.chartBonus}`],
    [`Relic bonus · 遗物奖励`, `+${b.relicBonus}`],
    [`Time bonus · 时间奖励`, `+${b.timeBonus}`],
  ];
  const gx = VIEW_W / 2 - 260;
  const gy = 380;
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const ry = gy + i * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9c6e0';
    ctx.fillText(r[0], gx, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(r[1], gx + 520, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE · ${world.score}`, VIEW_W / 2, gy + rows.length * 26 + 44);
  ctx.fillStyle = `rgba(255, 233, 168, ${0.65 + 0.35 * Math.sin(Date.now() / 300)})`;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('— Press R to fly again —', VIEW_W / 2, gy + rows.length * 26 + 84);
  ctx.textAlign = 'left';
}
