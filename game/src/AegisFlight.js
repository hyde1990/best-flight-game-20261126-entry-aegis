// AEGIS TEMPEST — parameterised flight model (pure, no three.js).
// One model, three tunings (see AegisConfig PROFILES): thrust from the
// throttle, quadratic drag, climb from pitch, banked turns from roll,
// stall below min speed, fuel burn, damage degrade, ice drag, and the
// asymmetric-thrust yaw drift of a damaged engine. All angles in radians;
// heading 0 = +Z (north, up the fjord).
import { PROFILES, WORLD } from './AegisConfig.js';

export function makeAircraft(profileKey) {
  const p = PROFILES[profileKey];
  return {
    profile: profileKey,
    x: 0,
    y: 30,
    z: 0,
    heading: 0,
    pitch: 0, // + = nose up
    roll: 0, // + = bank right
    speed: p.cruiseSpeed,
    throttle: 0.7,
    fuel: WORLD.fuelStart,
    damage: 0,
    ice: 0, // 0..1 ice buildup
    boostTimer: 0,
    boostCooldown: 0,
    vy: 0,
    stalled: false,
    crashed: false,
    landed: false,
  };
}

// input: { pitch: -1..1 (stick: + = pull up), roll: -1..1 (+ = right),
//          throttle: 0..1, boost: bool, drop: bool }
export function stepFlight(a, input, dt, heightAt, inStorm) {
  const p = PROFILES[a.profile];
  const dmg = a.damage / 100;
  const pitchAuth = 1 - p.pitchLoss * dmg;
  const iceDrag = 1 + WORLD.iceDrag * a.ice;
  const speedCap = p.maxSpeed * (1 - p.speedLoss * dmg) * (1 - WORLD.iceSpeedLoss * a.ice);

  // Throttle + boost (afterburner).
  a.throttle = input.throttle;
  if (a.boostCooldown > 0) a.boostCooldown -= dt;
  let thrust = a.throttle * p.maxThrust;
  if (input.boost && a.boostCooldown <= 0 && a.fuel > 0) {
    thrust += p.boostSpeed * 0.9;
    a.boostTimer = 0.6;
    a.boostCooldown = WORLD.boostCooldown;
  }
  if (a.boostTimer > 0) a.boostTimer -= dt;

  // Fuel: empty tank = no thrust, glide only. Ice grows over time, faster
  // in the storm; it never shrinks on its own — only landings and refuels
  // clear it (the world module does that).
  const climbing = input.pitch > 0.15;
  let burn = p.fuelCruise + (climbing ? p.fuelClimb - p.fuelCruise : 0);
  if (input.boost && a.boostTimer > 0) burn += p.fuelBoost;
  a.fuel = Math.max(0, a.fuel - burn * dt);
  if (a.fuel <= 0) thrust = 0;
  const iceRate = inStorm ? WORLD.iceStormRate : WORLD.iceCalmRate;
  a.ice = Math.min(1, a.ice + iceRate * dt);

  // Speed: thrust minus quadratic drag (ice makes it worse), capped by
  // the damaged, iced top speed.
  const drag = p.dragK * iceDrag * a.speed * a.speed;
  a.speed += (thrust - drag) * dt;
  if (a.speed > speedCap) a.speed = speedCap;
  if (a.speed < 0) a.speed = 0;

  // Pitch and roll follow the stick, damped toward the commanded value.
  const targetPitch = input.pitch * 0.45 * pitchAuth;
  const targetRoll = input.roll * 1.1; // max bank ~63 deg
  a.pitch += (targetPitch - a.pitch) * Math.min(1, p.pitchRate * dt);
  a.roll += (targetRoll - a.roll) * Math.min(1, p.rollRate * dt);

  // Banked turn: heading rate = g * tan(roll) / speed. A damaged engine
  // (damage >= 25) yaws the aircraft toward the dead engine — the pilot
  // (or the autopilot) must hold opposite bank to stay on course.
  a.heading += (Math.tan(a.roll) * p.turnG) / Math.max(a.speed, 8) * dt;
  if (a.damage >= 25) {
    a.heading += 0.06 * (a.damage / 100) * dt;
  }

  // Vertical speed: climb from pitch while fast enough; stall sinks.
  a.stalled = a.speed < p.minSpeed;
  if (a.stalled) {
    a.vy = -p.stallSink;
  } else {
    a.vy = a.speed * Math.sin(a.pitch) * p.climbRate;
    if (a.fuel <= 0 && a.pitch > 0) a.vy = Math.min(0, a.vy); // glide only
  }

  // Move.
  const dx = Math.sin(a.heading) * a.speed * dt;
  const dz = Math.cos(a.heading) * a.speed * dt;
  a.x += dx;
  a.z += dz;
  a.y += a.vy * dt;

  // Terrain collision is resolved by the caller (needs damage + events);
  // this returns the ground clearance for it.
  const ground = heightAt(a.x, a.z);
  return { ground, clearance: a.y - ground };
}

export function addDamage(a, amount) {
  const p = PROFILES[a.profile];
  a.damage = Math.min(WORLD.damageFail, a.damage + amount * p.damageSensitivity);
  if (a.damage >= WORLD.damageFail) a.crashed = true;
  return a.damage;
}

export function refuel(a, amount) {
  a.fuel = Math.min(WORLD.fuelStart, a.fuel + amount);
  return a.fuel;
}

export function repair(a, amount) {
  a.damage = Math.max(0, a.damage - amount);
  return a.damage;
}

export function clearIce(a) {
  a.ice = 0;
  return a.ice;
}
