// AEGIS TEMPEST — mission flow + scoring (pure).
// Four sorties, each an ordered list of objectives: rings, parcel drop,
// checkpoints, evacuee pickup, strip landings. The world engine walks
// the objectives one at a time; stepWorld consumes the flight step result
// and returns events. Landings that end a sortie (ice strip, coastal
// runway) refuel and relaunch the aircraft automatically; only the final
// harbour landing ends the route.
import { MISSIONS, RING_RADIUS, GATE_RADIUS, SCORES, WORLD } from './AegisConfig.js';
import { PROFILES } from './AegisConfig.js';
import { addDamage, refuel, repair, clearIce } from './AegisFlight.js';
import { fjordHeight } from './AegisTerrain.js';

export const EVENT_RING = 1;
export const EVENT_MISSION = 2;
export const EVENT_DROP = 4;
export const EVENT_LANDED = 8;
export const EVENT_CRASH = 16;
export const EVENT_OVER = 32;
export const EVENT_PICKUP = 64;

export function makeWorld() {
  return {
    mission: 0, // index into MISSIONS
    objective: 0, // index into the mission's objectives
    ringsPassed: 0,
    score: 0,
    dropped: false,
    dropResult: null, // 'hit' | 'miss'
    pickedUp: false,
    over: false,
    complete: false,
    overReason: '',
    message: '',
    messageTimer: 0,
    time: 0,
  };
}

function missionDone(world, aircraft, bonus) {
  world.score += bonus;
  refuel(aircraft, WORLD.fuelRefuel);
  repair(aircraft, WORLD.damageRepair);
  aircraft.ice = Math.max(0, aircraft.ice - 0.5);
  world.mission += 1;
  world.objective = 0;
  world.ringsPassed = 0;
  world.dropped = false;
  world.message = `MISSION ${world.mission} COMPLETE +${bonus}`;
  world.messageTimer = 3;
  // Mission 4 opens with a damaged engine: one-engine emergency, the
  // asymmetric thrust of which the pilot must hold against all sortie.
  const next = MISSIONS[world.mission];
  if (next && next.startDamage) {
    aircraft.damage = Math.max(aircraft.damage, next.startDamage);
    world.message = 'ENGINE DAMAGE — ONE ENGINE OUT!';
    world.messageTimer = 4;
  }
  return EVENT_MISSION;
}

function crash(world, aircraft, reason) {
  world.over = true;
  world.overReason = reason;
  world.message = reason;
  return EVENT_CRASH | EVENT_OVER;
}

function advanceObjective(world, aircraft) {
  const m = MISSIONS[world.mission];
  world.objective += 1;
  if (world.objective >= m.objectives.length) {
    return missionDone(world, aircraft, m.bonus);
  }
  return 0;
}

// stepWorld(world, aircraft, input, step, dt): step = { ground, clearance }
// from stepFlight. input.drop = parcel-drop key pressed this step.
export function stepWorld(world, aircraft, input, step, dt) {
  world.time += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.over || world.complete) return 0;
  let events = 0;

  const m = MISSIONS[world.mission];
  if (!m) return events;
  const obj = m.objectives[world.objective];
  if (!obj) return events;

  // Terrain strike: clearance <= 0 means we hit the ground. During a
  // landing objective the landing branch below decides (gentle / hard /
  // short) instead.
  if (step.clearance <= 0 && !aircraft.landed && obj.type !== 'land') {
    addDamage(aircraft, WORLD.damageTerrain);
    if (aircraft.crashed) return crash(world, aircraft, 'TERRAIN STRIKE — AIRFRAME LOST');
    // Bounce back up: a glancing strike, not a full stop.
    aircraft.y = step.ground + 2;
    aircraft.vy = Math.abs(aircraft.vy) * 0.5;
    aircraft.speed *= 0.8;
    world.message = 'TERRAIN STRIKE! DAMAGE +' + WORLD.damageTerrain;
    world.messageTimer = 2;
    return events;
  }

  if (obj.type === 'rings') {
    const ring = obj.rings[world.ringsPassed];
    if (ring) {
      // A ring left behind is missed, not chased: flying back for it
      // would turn the aircraft into the fjord wall. Skip to the next.
      if (aircraft.z > ring.z + 20) {
        world.ringsPassed += 1;
        world.message = `RING ${world.ringsPassed}/3 MISSED`;
        world.messageTimer = 2;
        if (world.ringsPassed >= obj.rings.length) {
          events |= advanceObjective(world, aircraft);
        }
        return events;
      }
      const dx = aircraft.x - ring.x;
      const dy = aircraft.y - ring.y;
      const dz = aircraft.z - ring.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // Passing the ring plane close to centre counts; clipping the post
      // (within the ring's outer edge but off-centre) damages instead.
      if (Math.abs(dz) < 6 && Math.sqrt(dx * dx + dy * dy) < RING_RADIUS) {
        world.ringsPassed += 1;
        world.score += SCORES.ring;
        events |= EVENT_RING;
        world.message = `RING ${world.ringsPassed}/3 +${SCORES.ring}`;
        world.messageTimer = 2;
        if (world.ringsPassed >= obj.rings.length) {
          events |= advanceObjective(world, aircraft);
        }
      } else if (Math.abs(dz) < 4 && Math.sqrt(dx * dx + dy * dy) < RING_RADIUS + 4) {
        addDamage(aircraft, WORLD.damageRingPost);
        if (aircraft.crashed) return crash(world, aircraft, 'RING POST — AIRFRAME LOST');
        world.message = 'RING POST! DAMAGE +' + WORLD.damageRingPost;
        world.messageTimer = 2;
        // Push the aircraft past the ring so the post cannot hit twice.
        aircraft.z = ring.z + 8;
      }
    }
  } else if (obj.type === 'drop') {
    if (!world.dropped && input.drop) {
      world.dropped = true;
      const dx = aircraft.x - obj.zone.x;
      const dz = aircraft.z - obj.zone.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist <= obj.zone.radius && aircraft.y < 60) {
        world.dropResult = 'hit';
        world.score += SCORES.drop;
        events |= EVENT_DROP;
        world.message = `PARCEL ON TARGET +${SCORES.drop}`;
        world.messageTimer = 2;
        events |= advanceObjective(world, aircraft);
      } else {
        world.dropResult = 'miss';
        world.message = 'PARCEL MISSED — FLY THE ZONE AGAIN';
        world.messageTimer = 2;
        world.dropped = false; // may retry
      }
    }
  } else if (obj.type === 'checkpoint') {
    const pt = obj.point;
    const dx = aircraft.x - pt.x;
    const dy = aircraft.y - pt.y;
    const dz = aircraft.z - pt.z;
    if (Math.sqrt(dx * dx + dy * dy + dz * dz) < GATE_RADIUS) {
      world.score += SCORES.checkpoint;
      events |= EVENT_RING;
      world.message = `CHECKPOINT +${SCORES.checkpoint}`;
      world.messageTimer = 2;
      events |= advanceObjective(world, aircraft);
    }
  } else if (obj.type === 'pickup') {
    const dx = aircraft.x - obj.zone.x;
    const dz = aircraft.z - obj.zone.z;
    if (Math.sqrt(dx * dx + dz * dz) <= obj.zone.radius && aircraft.y < 40) {
      world.pickedUp = true;
      world.score += SCORES.pickup;
      events |= EVENT_PICKUP;
      world.message = `EVACUEES ABOARD +${SCORES.pickup}`;
      world.messageTimer = 2;
      events |= advanceObjective(world, aircraft);
    }
  } else if (obj.type === 'land') {
    const strip = obj.strip;
    const p = PROFILES[aircraft.profile];
    // Touchdown: on the strip rect, gentle vertical speed, slow enough.
    // Clearance <= 1.0 counts: the aircraft's origin is its centre, so
    // ~1 m of clearance is wheels on the ice, not a fly-over. The rect
    // carries a shoulder: touching down on the edge line is a landing.
    const onStrip =
      Math.abs(aircraft.x - strip.x) <= p.landCentreTol &&
      aircraft.z >= strip.z0 &&
      aircraft.z <= strip.z1;
    if (step.clearance <= 1.0 && onStrip) {
      if (Math.abs(aircraft.vy) <= p.landVyMax && aircraft.speed <= p.landSpeedMax) {
        const soft = Math.max(0, SCORES.softLanding - Math.floor(Math.abs(aircraft.vy) * 12));
        world.score += soft;
        aircraft.landed = true;
        // Parked centre height: 0.9 m, not 0 — the origin is the fuselage
        // centre and the low wing sits 0.1 m below it, so y = 0 buries the
        // wing under the ice and only the fin and prop show.
        aircraft.y = 0.9;
        aircraft.vy = 0;
        aircraft.speed = 0;
        aircraft.heading = 0;
        aircraft.roll = 0;
        aircraft.pitch = 0;
        clearIce(aircraft);
        events |= EVENT_LANDED;
        world.message = `TOUCHDOWN +${soft}`;
        world.messageTimer = 4;
        events |= advanceObjective(world, aircraft);
        if (obj.final) {
          world.complete = true;
          world.message = `TOUCHDOWN +${soft} — ROUTE COMPLETE`;
        } else {
          // Sortie landings relaunch: the route continues up the fjord.
          aircraft.y = step.ground + 4;
          aircraft.speed = PROFILES[aircraft.profile].cruiseSpeed;
          aircraft.vy = 0;
          aircraft.landed = false;
        }
      } else {
        addDamage(aircraft, WORLD.damageHardLanding);
        if (aircraft.crashed) return crash(world, aircraft, 'HARD LANDING — AIRFRAME LOST');
        world.message = 'HARD LANDING! DAMAGE +' + WORLD.damageHardLanding;
        world.messageTimer = 2;
        aircraft.y = step.ground + 2;
        aircraft.vy = 0;
        aircraft.speed *= 0.6;
      }
    } else if (step.clearance <= 0.5 && !onStrip) {
      // Landed short of the strip: a terrain strike, handled here.
      addDamage(aircraft, WORLD.damageTerrain);
      if (aircraft.crashed) return crash(world, aircraft, 'LANDED SHORT — AIRFRAME LOST');
      world.message = 'LANDED SHORT OF THE STRIP!';
      world.messageTimer = 2;
      aircraft.y = step.ground + 2;
      aircraft.vy = 0;
      aircraft.speed *= 0.6;
    }
  }

  return events;
}

// Distance from the aircraft to the current objective (for the HUD line
// and the autopilot). Returns { x, y, z, label }.
export function currentObjective(world) {
  const m = MISSIONS[world.mission];
  if (!m) return { x: 0, y: 30, z: 2300, label: 'ROUTE COMPLETE' };
  const obj = m.objectives[world.objective];
  if (!obj) return { x: 0, y: 30, z: 2300, label: 'ROUTE COMPLETE' };
  if (obj.type === 'rings') {
    const r = obj.rings[Math.min(world.ringsPassed, obj.rings.length - 1)];
    return { x: r.x, y: r.y, z: r.z, label: `RING ${world.ringsPassed + 1}/3` };
  }
  if (obj.type === 'drop') return { x: obj.zone.x, y: 25, z: obj.zone.z, label: 'DROP ZONE' };
  if (obj.type === 'checkpoint') {
    return { x: obj.point.x, y: obj.point.y, z: obj.point.z, label: 'CHECKPOINT' };
  }
  if (obj.type === 'pickup') return { x: obj.zone.x, y: 20, z: obj.zone.z, label: 'EVAC ZONE' };
  const s = obj.strip;
  return { x: s.x, y: 2, z: (s.z0 + s.z1) / 2, label: obj.final ? 'HARBOUR STRIP' : 'LANDING STRIP' };
}

// ILS data for the HUD: only on a landing objective, within 600 m of the
// strip threshold. Returns null otherwise.
export function ilsData(world, aircraft) {
  const m = MISSIONS[world.mission];
  if (!m) return null;
  const obj = m.objectives[world.objective];
  if (!obj || obj.type !== 'land') return null;
  const s = obj.strip;
  const toThreshold = Math.hypot(s.x - aircraft.x, s.z0 - aircraft.z);
  if (toThreshold > 600 || aircraft.z > s.z1) return null;
  const localizer = Math.max(-1, Math.min(1, (aircraft.x - s.x) / 30));
  const glideTarget = Math.max(2, toThreshold * 0.08);
  const glideslope = Math.max(-1, Math.min(1, (aircraft.y - glideTarget) / 25));
  return { localizer, glideslope, dist: toThreshold };
}
