// AEGIS TEMPEST — autopilot (pure, no three.js).
// Proportional steering toward the current objective: bank into the
// heading error, pitch toward the target altitude, throttle for the phase.
// Used by the Node sim AND by the ?shot= staging, so both fly the same
// line. On landing objectives it flies the ILS glide slope (altitude
// proportional to distance from the threshold, then a flare), and it
// holds bank against the asymmetric-thrust yaw drift of a damaged engine
// because the heading error itself drives the roll.
import { PROFILES, RUNWAY } from './AegisConfig.js';
import { currentObjective } from './AegisWorld.js';

export function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function pilotInput(aircraft, world) {
  const obj = currentObjective(world);
  const dx = obj.x - aircraft.x;
  const dz = obj.z - aircraft.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const desiredHeading = Math.atan2(dx, dz);
  const headingErr = wrapAngle(desiredHeading - aircraft.heading);

  const input = { pitch: 0, roll: 0, throttle: 0.85, boost: false, drop: false };

  // Bank into the turn; steeper when far off-heading. The gain is high
  // because at 60+ m/s a gentle bank cannot line up a ring 250 m out —
  // and because a damaged engine yaws the nose, the bank must hold
  // against a constant heading error in mission 4.
  input.roll = Math.max(-1, Math.min(1, headingErr * 3.0));

  // Pitch toward the target altitude. The gain is small so the descent
  // rate stays gentle near the ground (landing needs |vy| <= 6, less for
  // the Condor). If the target is behind us, climb to a safe altitude
  // first: turning around at low altitude over the fjord walls is how
  // aircraft die — a missed zone is flown again from above, not chased
  // through the rocks.
  const altTarget = Math.abs(headingErr) > 1.2 ? Math.max(obj.y, 60) : obj.y;
  const altErr = altTarget - aircraft.y;
  input.pitch = Math.max(-1, Math.min(1, altErr * 0.03));

  // The landing objective is the current one when the label names a strip.
  const landing = obj.label.includes('STRIP');
  if (landing) {
    const m = world.mission;
    const strip = m === 0 ? { x: -18, z0: 900 } : m === 1 ? { x: RUNWAY.x, z0: RUNWAY.z0 } : { x: 0, z0: 2360 };
    const toThreshold = Math.hypot(strip.x - aircraft.x, strip.z0 - aircraft.z);
    // Alignment is measured against the centreline extended 100 m ahead,
    // not the strip centre point: at the centre the point target's heading
    // flips wildly (atan2 of a ~1 m vector), which spuriously aborts the
    // landing — the aircraft climbs away and flies into the wall.
    const alignErr = wrapAngle(Math.atan2(strip.x - aircraft.x, 100) - aircraft.heading);
    // Over the strip (or just before its threshold) the aircraft flares,
    // whatever the distance to the threshold point is: past the threshold
    // that distance grows again, so a distance test alone hands control
    // back to the glide slope, which climbs the aircraft off the strip
    // and into the rising ground past its end. The flare starts 60 m out:
    // the approach apron is flat there, so descending early is safe, and
    // the flare's exponential approach needs the full 60 m + strip to
    // reach wheels-on-the-ice (y <= 1) before the strip runs out.
    const overStrip = aircraft.z >= strip.z0 - 5 && aircraft.z <= strip.z1;
    if (Math.abs(alignErr) > 0.5 && !overStrip) {
      // Still turning onto the centreline: hold altitude and keep
      // turning, do not dive at the strip — diving through a hard turn is
      // how the Viper flew into the fjord wall short of the ice strip.
      input.pitch = Math.max(-1, Math.min(1, (Math.max(aircraft.y, 20) - aircraft.y) * 0.05));
      input.throttle = 0.5;
    } else if (toThreshold < 60 || overStrip) {
      // Flare: settle to ~0.8 m (wheels on the ice at clearance <= 1.0).
      input.pitch = Math.max(-1, Math.min(1, (0.8 - aircraft.y) * 0.08));
      input.throttle = 0.4;
    } else {
      // Fly a shallow glide slope to the threshold, not a dive at it.
      // From the last objective the threshold is ~200 m out; diving
      // straight at y=2 touches down ~100 m short. The slope holds
      // altitude proportional to distance, then flares over the strip.
      // The floor is 4 m: the slope never brings the aircraft below 4 m
      // before the threshold, so the fjord bumps cannot reach it.
      const glideAlt = Math.max(4, Math.min(30, toThreshold * 0.08));
      input.pitch = Math.max(-1, Math.min(1, (glideAlt - aircraft.y) * 0.05));
      input.throttle = toThreshold > 300 ? 0.6 : 0.4;
    }
  } else if (world.mission === 0 && world.objective === 1) {
    // Parcel drop: descend to the zone first, then drop over the centre.
    // The drop fires anywhere inside the zone radius (26 m), not just on
    // the centre dot — a point trigger at 60 m/s is unhittable.
    if (dist < 26 && aircraft.y < 60) input.drop = true;
    if (dist < 150) input.throttle = 0.5;
  } else if (world.mission === 3 && world.objective === 0) {
    // Evac pickup: descend to the frozen lake first.
    if (dist < 150) input.throttle = 0.5;
  } else {
    // Slow down near the objective: rings and checkpoints need a precise
    // line — at 60+ m/s the turn rate cannot correct in time.
    input.throttle = dist < 500 ? 0.5 : 0.85;
  }

  // Speed discipline: the Viper never slows at half throttle (its drag is
  // too low — equilibrium at throttle 0.5 is still ~66 m/s), so near an
  // objective the autopilot must idle the throttle. Without it the
  // aircraft arrives at rings and strips too fast to turn, overshoots the
  // line, and dives into the wall short of the strip.
  const approachSpeed = landing ? 42 : 45;
  if (dist < 400 && aircraft.speed > approachSpeed) {
    input.throttle = Math.min(input.throttle, 0.15);
  }

  return input;
}
