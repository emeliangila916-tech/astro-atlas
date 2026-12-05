[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/emeliangila916-tech/astro-atlas/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/emeliangila916-tech/astro-atlas/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Astro Atlas — Chart the Deep Field

A space exploration game for [make.fun's "Make the best space exploration game" competition](https://make.fun/bounty/best-space-exploration-game-20261204-1200) (`best-space-exploration-game-20261204-1200`): fly a survey ship through three sectors, scan planets and anomalies, recover 12 relics, and complete the star chart before the mission clock runs out. Pure HTML + canvas + ES modules, zero network, runs offline from static files.

## How it plays

- **Explore 3 sectors** — Aurora Reach （极光星域）, Ember Belt （余烬星带）, Hollow Deep （幽深星渊）, each with 4 planets, 2 anomalies, 4 relics, a space station and a jump gate.
- **Survey & scan** — fly close to a planet or anomaly and press Space (or click it) to survey it: credits, chart progress and a log entry.
- **Recover relics** — 12 glowing relics hidden across the sectors; fly over one to collect it (+150 credits).
- **Manage fuel and time** — thrust burns fuel, the mission clock runs 7:00. Run dry and an emergency refuel costs 50 credits; run out of credits too and the mission ends stranded.
- **Ship workshop** — dock at a station (E) to buy Engine Mk-II, Scanner Mk-II, a bigger fuel tank and hull plating, or refuel.
- **Jump gates** — fly to a gate and press E to jump to the next sector (−15 fuel).
- **Hazards** — drifting asteroids damage the hull on impact; hull at zero ends the mission.
- **Score** — credits + chart bonus + relic bonus + time bonus, ranked S / A / B / C on the mission-complete screen.

## Controls

- **WASD / Arrow keys** — thrust (with inertia)
- **Space** — scan a nearby planet or anomaly (clicking one works too)
- **E** — dock at a station / jump through a gate; in the workshop, **1–4** buy upgrades, **5** refuels
- **P** — pause · **R** — restart · **M** — mute

## Files

- `game/index.html` — the page; `game/src/` holds the game, one file per job: `config.js` (tuning, sectors, upgrades), `random.js` (seeded RNG), `world.js` (sectors, ship, resources, log, scoring), `input.js` (keyboard + mouse), `render.js` (starfield, planets, ship, HUD, log, minimap, screens), `main.js` (loop, physics, state machine).
- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — make.fun's vendored dossier library.
- `screenshots/` — 4 real renders of the game (title, mid-flight by the ringed giant, workshop, mission complete).
- `LICENSE` — MIT.

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

## Local test

The game ships with a scripted self-test that plays a whole mission headless
(launch, survey, scan, collect, thrust, workshop, refuel, jump, win, restart)
and reports PASS/FAIL in the page title:

```sh
# with game/ served on :8080, in headless Chrome:
#   .../chrome --headless=new --dump-dom "http://localhost:8080/?selftest=1"
```

12/12 steps pass with zero console errors (2026-12-05). A full chart clear
scores ~3,600 (Rank S).
