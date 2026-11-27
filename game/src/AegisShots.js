// AEGIS TEMPEST — staged shots for the dossier screenshots.
// Each shot places the aircraft/world in a chosen moment, lets the
// physics settle (never to completion), then renders one frame with the
// camera snapped to the chase position. The loop never advances past the
// staged moment, so the frame is deterministic. The title shot renders
// the hangar over the parked Kestrel. Audio is never initialised here
// (no user gesture), so screenshots are silent and deterministic.
// The staging loop is the same two-call loop the Node sim verifies:
// flight first (returns the ground/clearance step), then the mission
// rules on top of it.
import { makeAircraft, stepFlight } from './AegisFlight.js';
import { makeWorld, stepWorld } from './AegisWorld.js';
import { fjordHeight } from './AegisTerrain.js';
import { pilotInput } from './AegisPilot.js';

function flyStep(a, w, dt) {
  const input = pilotInput(a, w);
  const s = stepFlight(a, input, dt, fjordHeight, w.mission === 1);
  stepWorld(w, a, input, s, dt);
}

function flyUntil(a, w, cond, maxTicks, dt) {
  let ticks = 0;
  while (!cond(w, a) && ticks < maxTicks) {
    flyStep(a, w, dt);
    ticks += 1;
  }
  return ticks;
}

function flyFor(a, w, count, dt) {
  for (let i = 0; i < count; i += 1) flyStep(a, w, dt);
}

function copyState(dst, src, w) {
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.heading = src.heading;
  dst.pitch = src.pitch;
  dst.roll = src.roll;
  dst.speed = src.speed;
  dst.throttle = src.throttle;
  dst.fuel = src.fuel;
  dst.damage = src.damage;
  dst.ice = src.ice;
  dst.landed = src.landed;
  dst.profile = src.profile;
}

function copyWorld(dst, src) {
  dst.mission = src.mission;
  dst.objective = src.objective;
  dst.ringsPassed = src.ringsPassed;
  dst.score = src.score;
  dst.time = src.time;
  dst.hasParcel = src.hasParcel;
  dst.complete = src.complete;
  dst.over = src.over;
  dst.message = src.message;
  dst.messageTimer = src.messageTimer;
}

export function stageShot(shot, aircraft, world, dt) {
  if (shot === 'start') {
    // Title/hangar: parked Kestrel on the ice strip, camera snaps
    // behind it, hangar cards drawn by the HUD. Do NOT step the world:
    // the aircraft must stay parked.
    aircraft.x = -18;
    aircraft.y = 0.9;
    aircraft.z = 930;
    aircraft.heading = 0;
    aircraft.speed = 0;
    aircraft.landed = true;
    world.screen = 'title';
    return { time: 3.0, snap: true };
  }
  if (shot === 'play') {
    // Cover: mid-mission 1 — two rings passed, the third ahead, the
    // fjord + aurora behind. Fly the autopilot to the third ring, then
    // hold position (never completing the mission).
    const a = makeAircraft('kestrel');
    const w = makeWorld();
    flyUntil(a, w, (ww) => ww.ringsPassed >= 2, 1200, dt);
    copyState(aircraft, a, w);
    copyWorld(world, w);
    world.screen = 'playing';
    return { time: 5.0, snap: true };
  }
  if (shot === 'mission') {
    // Mission 2 — storm ferry: the aircraft is inside the storm,
    // ice building, checkpoint ahead. Fly the autopilot until mission
    // 2 starts, then a few seconds into the storm.
    const a = makeAircraft('kestrel');
    const w = makeWorld();
    flyUntil(a, w, (ww) => ww.mission >= 1, 2400, dt);
    flyFor(a, w, 240, dt);
    copyState(aircraft, a, w);
    copyWorld(world, w);
    world.screen = 'playing';
    return { time: 5.0, snap: true };
  }
  if (shot === 'end') {
    // End: the full route flown to completion with the Kestrel, parked
    // on the harbour strip, "ALL SORTIES COMPLETE" on screen.
    const a = makeAircraft('kestrel');
    const w = makeWorld();
    flyUntil(a, w, (ww) => ww.complete || ww.over, 7200, dt);
    copyState(aircraft, a, w);
    copyWorld(world, w);
    world.screen = w.complete ? 'complete' : 'over';
    return { time: 5.0, snap: true };
  }
  return { time: 3.0, snap: true };
}
