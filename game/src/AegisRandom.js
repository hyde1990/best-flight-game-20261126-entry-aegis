// AEGIS TEMPEST — deterministic random + smooth value noise (pure).
// mulberry32 PRNG feeds a shuffled permutation grid; value noise is
// bilinear interpolation over that grid with smoothstep, stacked in 3
// octaves. Same (x, z) always gives the same value for a given seed — the
// terrain, the pines and the aurora all agree between sim and render.
export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeValueNoise(seed) {
  const rand = makeSeededRandom(seed);
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) table[i] = i;
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = table[i];
    table[i] = table[j];
    table[j] = tmp;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i += 1) perm[i] = table[i & 255];

  function lattice(ix, iz) {
    return perm[(perm[ix & 255] + iz) & 255] / 255;
  }
  function ease(t) {
    return t * t * (3 - 2 * t);
  }
  function layer(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const a = lattice(ix, iz);
    const b = lattice(ix + 1, iz);
    const c = lattice(ix, iz + 1);
    const d = lattice(ix + 1, iz + 1);
    const ux = ease(fx);
    const uz = ease(fz);
    const v = a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
    return v * 2 - 1;
  }
  return function fbm(x, z) {
    return (
      layer(x * 0.011, z * 0.011) * 0.6 +
      layer(x * 0.029 + 5.1, z * 0.029 + 8.7) * 0.28 +
      layer(x * 0.074 + 2.3, z * 0.074 + 4.9) * 0.12
    );
  };
}
