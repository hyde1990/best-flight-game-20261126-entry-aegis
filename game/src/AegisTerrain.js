// AEGIS TEMPEST — procedural Arctic fjord terrain (pure).
// A frozen channel winds along +Z; fjord walls rise with distance from
// it, glaciers cap the heights, low-poly pines dot the lower slopes. The
// three strips (ice strip, coastal runway, harbour) and the start pad are
// flattened so landings are fair. Colours are one polar-sunrise style:
// pale ice, blue-shadowed snow, dark rock, white glacier.
import { makeValueNoise } from './AegisRandom.js';
import { ICE_STRIP, RUNWAY, HARBOR } from './AegisConfig.js';

const noise = makeValueNoise(1);

export function fjordChannelX(z) {
  return 20 * Math.sin(z * 0.0035) + 8 * Math.sin(z * 0.011 + 1.3);
}

export function fjordHeight(x, z) {
  const ax = Math.abs(x - fjordChannelX(z));
  const wall = Math.max(0, ax - 60);
  // Fjord walls: steep past |x| ~ 60 from the channel, up to ~140 m,
  // craggy, not smooth dunes — the height is modulated by noise.
  const crag = 0.7 + 0.3 * (noise(x * 0.02 + 11, z * 0.02 + 5) + 1);
  const wallH = (wall * wall * 0.011 + Math.max(0, ax - 170) * 0.35) * crag;
  const bumps = noise(x, z) * (3 + Math.min(24, wall * 0.32));
  let h = 2 + wallH + bumps;
  // Carve the frozen channel: a 3 m deep cut ~18 m wide along the
  // channel, so the ice ribbon sits in a visible bed.
  const rx = x - fjordChannelX(z);
  h -= 3 * Math.exp(-(rx * rx) / 81);
  // Flatten the strips and the start pad: blend factor 0 inside the rect,
  // 1 outside it (14 m margin). Each strip's flat zone extends 60 m
  // upstream of its threshold as an approach apron: the fjord floor bumps
  // by up to ~5 m, and an aircraft on the glide slope at y 4 over
  // unflattened ground 20 m short of the strip strikes a bump and dies
  // before ever reaching the ice.
  const flatT = (cx, halfW, z0, z1, margin) => {
    const dx = Math.max(0, Math.abs(x - cx) - halfW);
    const dz = Math.max(0, Math.max(z0 - z, z - z1));
    return Math.min(1, Math.sqrt(dx * dx + dz * dz) / margin);
  };
  const t = Math.min(
    flatT(RUNWAY.x, RUNWAY.halfWidth, RUNWAY.z0 - 60, RUNWAY.z1, 14),
    flatT(ICE_STRIP.x, ICE_STRIP.halfWidth, ICE_STRIP.z0 - 60, ICE_STRIP.z1, 12),
    flatT(HARBOR.x, HARBOR.halfWidth, HARBOR.z0 - 60, HARBOR.z1, 14),
    flatT(0, 18, -40, 40, 12),
  );
  h *= t;
  return h;
}

// Colour for a terrain vertex, by height and slope.
export function fjordColor(x, z, out) {
  const h = fjordHeight(x, z);
  const hx = fjordHeight(x + 3, z) - fjordHeight(x - 3, z);
  const hz = fjordHeight(x, z + 3) - fjordHeight(x, z - 3);
  const slope = Math.sqrt(hx * hx + hz * hz) / 6;
  let r;
  let g;
  let b;
  if (h < 3) {
    r = 0.82;
    g = 0.9;
    b = 0.95; // pale frozen channel ice
  } else if (h < 14) {
    // Snowfield: patches of blue-shadowed snow and pale rock, so it never
    // reads as one flat sheet.
    const t = (noise(x * 0.02 + 31, z * 0.02 + 17) + 1) / 2;
    r = 0.86 + 0.08 * t;
    g = 0.89 + 0.05 * t;
    b = 0.94 - 0.06 * t;
  } else if (h < 45) {
    r = 0.42;
    g = 0.47;
    b = 0.55; // dark fjord rock
  } else if (h < 85) {
    r = 0.55;
    g = 0.58;
    b = 0.64; // grey rock
  } else {
    r = 0.95;
    g = 0.96;
    b = 0.98; // glacier white
  }
  const shade = 1 - Math.min(0.28, slope * 0.14);
  const patch = 0.85 + 0.3 * ((noise(x * 0.05 + 3, z * 0.05 + 9) + 1) / 2);
  out[0] = r * shade * patch;
  out[1] = g * shade * patch;
  out[2] = b * shade * patch;
  return out;
}

// Deterministic pine placements on the lower slopes, clear of the channel
// and the strips. Returns [{x, z, s}] with s the tree scale.
export function pineSpots(count) {
  const rand = makeSeededPineRandom();
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = (rand() - 0.5) * 1100;
    const z = -100 + rand() * 2500;
    const h = fjordHeight(x, z);
    const nearChannel = Math.abs(x - fjordChannelX(z)) < 26;
    const nearStrip =
      (Math.abs(x - ICE_STRIP.x) < 22 && z > ICE_STRIP.z0 - 20 && z < ICE_STRIP.z1 + 20) ||
      (Math.abs(x - RUNWAY.x) < 24 && z > RUNWAY.z0 - 20 && z < RUNWAY.z1 + 20) ||
      (Math.abs(x - HARBOR.x) < 24 && z > HARBOR.z0 - 20 && z < HARBOR.z1 + 20);
    if (h < 3 || h > 40 || nearChannel || nearStrip) continue;
    spots.push({ x, z, s: 0.8 + rand() * 0.9 });
  }
  return spots;
}

import { makeSeededRandom } from './AegisRandom.js';
function makeSeededPineRandom() {
  return makeSeededRandom(77);
}
