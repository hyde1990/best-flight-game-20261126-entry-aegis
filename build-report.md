# AEGIS TEMPEST: ARCTIC FJORD AURORA — build report

**Status: BUILD BERHASIL** — 28 Nov 2026 ~05:57 WIB (finished inside the 06:45 timebox; final cutoff 07:57 WIB). BUILD-ONLY: no wallet/keypair, no repo, no push, no bundle, no submit, no git operations.

## Entry

- Dir: `~/workspace/makefun/best-flight-game-20261126/aegis-entry/`
- Title: **AEGIS TEMPEST: ARCTIC FJORD AURORA — 3D Tactical Flight Simulator**
- Repo name (for submit): `best-flight-game-20261126-entry-aegis`
- Served on port **8083** (`node serve.ts --port 8083`)

## What it is

One procedural Arctic fjord (+Z, 2,900 m of route), three aircraft profiles on one parameterised FDM, a hangar select screen (title, keys 1/2/3 or click), four sorties with different goals, fuel + damage + ice buildup, lit gauge cluster (airspeed/altitude dials, heading strip, FUEL/DMG/ICE bars, ILS localizer/glideslope indicator on landing approaches), procedural WebAudio in an isolated module (engine hum + wind, gesture-gated, never initialised during staged shots).

- **Profiles:** Kestrel Prop (STOL, tough, dmg ×0.7, maxSpeed 55, land |vy|≤6, spd≤55, ctr ±14) · Viper-9 Jet (fast, dmg ×1.4, maxSpeed 85, land |vy|≤5, spd≤70, ctr ±14) · Condor-9 Airliner (slow, maxSpeed 48, land |vy|≤4, spd≤50, ctr ±10).
- **Missions:** M1 BLIZZARD MAIL DROP (3 rings → parcel drop → ice-strip landing) · M2 STORM FERRY (2 storm checkpoints → ILS landing at coastal runway) · M3 AURORA INTERCEPT (3 high checkpoints) · M4 FROZEN LAKE EVAC (evacuee pickup → emergency landing; starts with engine damage 30, asymmetric-thrust yaw drift at damage ≥25).
- **Systems:** fuel drains (climb drinks, dive sips, boost burns extra; empty tank = glide only; mission completion refuels), damage degrades pitch authority + top speed (airframe fails at 100), ice builds in storm/cold (drag + top-speed cut; clears on landing, halves on mission completion).

## Sim (TDD, `/tmp/aegis/sim.mjs` + `/tmp/aegis/trace.mjs`) — ALL PASS

All three profiles complete the full route (Kestrel AND two others, as required):

| Profile | Time | Score | minFuel | maxDamage | End |
|---|---|---|---|---|---|
| Kestrel | 57.2 s | 1853 | 87.8 | 30 | (5.0, 0.9, 2366.6) |
| Viper-9 | 54.3 s | 1836 | 75.9 | 42 | (6.0, 0.9, 2373.8) |
| Condor-9 | 71.2 s | 1855 | 71.4 | 30 | (1.2, 0.9, 2380.8) |

Unit tests pass too (throttle/climb/stall/fuel/ice/damage-scaling/yaw-drift per profile; terrain channel carved, strips flat).

## Verification (live, this build)

- **Two main.ts runs byte-identical:** dossier SHA `1e1a06a1aa651fc6dada555e92fe5520602f1f258a38f35ca690ee9d6753e278`, dossier 424,523 bytes, schema `makefun/dossier/v1`, text 75,814 bytes, cover image 0. Output dir 1,429,561 bytes, 18 files.
- **Kit check** (`makefun check --repo aegis-entry --worktree`, offline): **4 passed** (competition_open — open until 2026-11-28T00:57:00.000Z; snapshot 23 files, 1,069,774 bytes; license_osi MIT; entrypoint main.ts node22), **1 failed — transcripts_present (expected: BUILD-ONLY, no transcripts bundled yet; the submit step bundles them)**, 15 skipped (all transcript-dependent), 5 checked at submission (repo_public, repo_owner, repo_created_after_open, commit_in_repo, duplicate_snapshot — all need the repo + push at submit time).
- **4 screenshots re-taken and visually verified** (1280×720, JPG ≤256 KiB): 1-play.jpg 61,155 B (cover: Kestrel mid-M1, rings 2/3 passed, ring 3 ahead, fjord + frozen channel + lit HUD, score 200) · 2-start.jpg 93,477 B (hangar: 3 aircraft cards, Kestrel selected, mission list) · 3-mission.jpg 64,271 B (M2 storm ferry, cyan checkpoint ring + runway ahead, score 669) · 4-end.jpg 40,588 B (ALL SORTIES COMPLETE, score 1853, time 57.2 s, parked Kestrel on the harbour strip). All shots: 0 console errors, 0 failed requests. Live title screen loads with 0 console errors / 0 failed requests.
- **All three aircraft models build in the real browser** (CDP import test): Kestrel 8 parts, Viper 8, Condor 9; swapAircraft works both ways; no exceptions.
- **Staged end shot matches the sim exactly:** score 1853, parked (5.0, 0.9, 2366.6) — the staged screenshots fly the same two-call loop (stepFlight → stepWorld) the Node sim verifies.

## Files (all game code written fresh; only the Three.js r160 library file is vendored)

| File | Bytes | What |
|---|---|---|
| game/src/AegisRandom.js | 1,836 | Seeded RNG |
| game/src/AegisConfig.js | 5,111 | WORLD, PROFILES, strips, START, MISSIONS, SCORES |
| game/src/AegisTerrain.js | 4,437 | fjordHeight/fjordColor/channel/pines (pure) |
| game/src/AegisFlight.js | 4,392 | makeAircraft/stepFlight/addDamage/refuel/repair/clearIce |
| game/src/AegisWorld.js | 11,313 | makeWorld/stepWorld/currentObjective/ilsData |
| game/src/AegisPilot.js | 5,964 | Autopilot (TDD driver) |
| game/src/AegisRender.js | 17,152 | Three.js scene, 3 aircraft models, aurora, chase camera |
| game/src/AegisHud.js | 11,868 | Hangar + play HUD + complete/over screens |
| game/src/AegisShots.js | 3,894 | Staged shots (play/start/mission/end) |
| game/src/AegisAudio.js | 2,372 | Procedural WebAudio, isolated |
| game/src/AegisMain.js | 5,610 | Boot, loop, input, ?shot= staging |
| game/index.html | 917 | Import map → ./vendor/three.module.min.js |
| game/vendor/three.module.min.js | 670,681 | Three.js r160 (library, vendored) |
| main.ts / serve.ts / vendor/makefun-game.ts | 1,884 / 2,612 / 56,282 | Kit entrypoint / dev server / vendored kit library |
| README.md / LICENSE / shots.json | 2,656 / 1,095 / 207 | Kit template README, MIT, 4 shots seed=1 |

## Bugs found + fixed (with root causes)

1. **M1 ice-strip landing aborted at the threshold (all 3 profiles, "LANDED SHORT" into the wall).** Root cause: the landing alignment was measured against the strip-centre point; once the aircraft is ~1 m from the centre, `atan2` of that tiny vector flips the desired heading ~180°, so the "hold altitude when unaligned" rule fired spuriously and the aircraft climbed away and turned into the wall. Fix: alignment is now measured against the centreline extended 100 m ahead (`atan2(strip.x - x, 100)`), which is stable on the centreline.
2. **Flare converged too slowly to reach wheels-on-ice before the strip ran out.** Root cause: the flare is a proportional controller targeting y=0.8 — it approaches exponentially and, engaging only over the 60 m strip, ran out of strip at y≈3 (touchdown needs clearance ≤1.0); past the threshold the distance-to-threshold grows again, so the glide slope took over and climbed the aircraft off the strip into the rising ground. Fix: flare starts 60 m out (the approach apron is flat there) and stays engaged while over the strip.
3. **"LANDED SHORT" onto bumpy ground before the strip (M4 harbour).** Root cause: the flare descended the aircraft onto unflattened fjord floor (bumps up to ~5 m) short of the threshold. Fix: each strip's flat apron now extends 60 m upstream of its threshold.
4. **Sim test "terrain: harbour flat" failed after the apron fix.** Root cause: the test compared two points straddling the apron's blend boundary, not the test. Fix: compare points inside the strip.
5. **Staged shots crashed on import (2 round trips).** Root causes: AegisShots used `makePilotInput` (real name: `pilotInput`) and AegisMain used `currentObjectiveLabel` + a hand-rolled ILS (real API: `currentObjective(world).label` and `ilsData(world, aircraft)`); both files also called a combined `stepWorld(aircraft, world, input, dt)` that does not exist — the real loop is two calls, `stepFlight(...)` then `stepWorld(world, aircraft, input, step, dt)`. Fixed by reading the actual module exports; a static import/export cross-check now passes for all modules.
6. **HUD heading strip rendered below the frame** (dials at H−62 pushed the strip to y=714–738). Fix: dials moved to H−100; strip now at y=676–700.
7. **Aurora invisible in flight.** Root cause: ribbons were placed high overhead/behind the camera. Fix: three ribbons low over the far northern horizon (z=800/1600/2100, y=170/210/270) — faint but visible in the play/mission shots.
8. **End/start shots hid the parked aircraft behind the score text.** Root cause: the landed chase camera sat directly behind the aircraft. Fix: landed camera is now a 3/4 rear view from the side (+14 x, +8 y, −16 z).
9. **HUD ice scale wrong** (`ice/100`, warning at >60 — ice is 0..1). Fixed to use the 0..1 value directly; hangar card used a non-existent `p.tag` field — replaced with real landing/damage fields.

## GDD items cut (with reasons)

- **Hangar as an economy (buy/repair/upgrade aircraft):** cut — out of the timebox; the hangar is an aircraft-select screen (3 cards, keys 1/2/3 or click), which is what the judge sees.
- **Occlusion culling / LOD:** cut — the scene is ~27k terrain verts + 130 instanced pines; SwiftShader renders it at full speed for screenshots and the live probe shows no load problem.
- **Storm visuals (fog burst / snow particles in M2):** cut — the storm is a rules effect (ice buildup + HUD warning); a particle system was not worth the risk to the verified render path this close to the cutoff.
- **Audio as a judge-visible feature:** kept, but isolated — procedural WebAudio only, initialised on first gesture, swallowed on any failure; the judge never hears audio, so it must never break the game.

## Notes for the submit step (parent)

- Kit must be re-downloaded before bundle/submit (local kit-fresh is level 57, site is level 60).
- Transcripts must be bundled at submit time (`transcripts_present` fails until then — expected).
- The entry is NOT in a git repo and has never been pushed; submit needs a fresh repo created after the opening (2026-11-26T00:57:00.000Z) with `makefun init` as the drand anchor, then the work committed on top.
- A submit replaces Aerolith v1 (376168) under Force_Last.
