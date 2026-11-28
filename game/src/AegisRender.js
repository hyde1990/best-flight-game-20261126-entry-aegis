// AEGIS TEMPEST — Three.js scene (render only).
// Arctic fjord terrain from the pure height function, frozen channel
// ribbon, three strips, rings/checkpoints/drop and pickup zones, low-poly
// pines (instanced), aurora ribbons, polar-sunrise light + fog, chase
// camera, one aircraft per profile built from primitives. No game logic
// lives here.
import * as THREE from 'three';
import { MISSIONS, GATE_RADIUS, RING_RADIUS, ICE_STRIP, RUNWAY, HARBOR, PROFILES } from './AegisConfig.js';
import { fjordHeight, fjordColor, fjordChannelX, pineSpots } from './AegisTerrain.js';
import { makeSeededRandom } from './AegisRandom.js';

const TERRAIN = { x0: -700, x1: 700, z0: -400, z1: 2500, segX: 140, segZ: 190 };

function buildTerrain(scene) {
  const w = TERRAIN.x1 - TERRAIN.x0;
  const d = TERRAIN.z1 - TERRAIN.z0;
  const geo = new THREE.PlaneGeometry(w, d, TERRAIN.segX, TERRAIN.segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = [0, 0, 0];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) + (TERRAIN.x0 + TERRAIN.x1) / 2;
    const z = pos.getZ(i) + (TERRAIN.z0 + TERRAIN.z1) / 2;
    pos.setY(i, fjordHeight(x, z));
    fjordColor(x, z, c);
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.position.set((TERRAIN.x0 + TERRAIN.x1) / 2, 0, (TERRAIN.z0 + TERRAIN.z1) / 2);
  scene.add(mesh);
}

function buildChannel(scene) {
  // Frozen channel ribbon following the fjord's sine, 26 m wide, hugging
  // the carved channel floor. DoubleSide: the ribbon's winding makes its
  // front face point down in places, and a backface-culled ribbon is
  // invisible from the chase camera.
  const pts = [];
  const idx = [];
  let n = 0;
  for (let z = -100; z <= 2500; z += 20) {
    const cx = fjordChannelX(z);
    const yl = fjordHeight(cx - 13, z) + 0.5;
    const yr = fjordHeight(cx + 13, z) + 0.5;
    pts.push(cx - 13, yl, z, cx + 13, yr, z);
    if (n > 0) {
      const a = (n - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    n += 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: 0x8ec8e8, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  );
  scene.add(mesh);
}

function buildStrip(scene, strip, color) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(strip.halfWidth * 2, strip.z1 - strip.z0),
    new THREE.MeshLambertMaterial({ color }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(strip.x, 0.2, (strip.z0 + strip.z1) / 2);
  g.add(deck);
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, strip.z1 - strip.z0 - 16),
    new THREE.MeshBasicMaterial({ color: 0xf5f5f5 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set(strip.x, 0.3, (strip.z0 + strip.z1) / 2);
  g.add(line);
  for (const z of [strip.z0 + 4, strip.z1 - 4]) {
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(strip.halfWidth * 2 - 4, 3),
      new THREE.MeshBasicMaterial({ color: 0xf5f5f5 }),
    );
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(strip.x, 0.3, z);
    g.add(bar);
  }
  scene.add(g);
  return g;
}

function ringMesh(radius, color) {
  return new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.9, 10, 40),
    new THREE.MeshBasicMaterial({ color }),
  );
}

function buildPines(scene) {
  const spots = pineSpots(130);
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 2.5, 6);
  const coneGeo = new THREE.ConeGeometry(2.2, 7, 8);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3423 });
  const coneMat = new THREE.MeshLambertMaterial({ color: 0x1e4d2e });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  spots.forEach((spot, i) => {
    const y = fjordHeight(spot.x, spot.z);
    m.compose(v.set(spot.x, y + 1.2 * spot.s, spot.z), q, s.set(spot.s, spot.s, spot.s));
    trunks.setMatrixAt(i, m);
    m.compose(v.set(spot.x, y + (2.5 + 3.0) * spot.s, spot.z), q, s.set(spot.s, spot.s, spot.s));
    cones.setMatrixAt(i, m);
  });
  scene.add(trunks);
  scene.add(cones);
}

function buildAircraft(profileKey) {
  const p = PROFILES[profileKey];
  const g = new THREE.Group();
  const main = new THREE.MeshLambertMaterial({ color: p.color });
  const trim = new THREE.MeshLambertMaterial({ color: p.trim });
  const dark = new THREE.MeshLambertMaterial({ color: 0x22242a });
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd8ef });
  if (profileKey === 'kestrel') {
    // Bush plane: short fat fuselage, big prop, high wing.
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 4.4, 12), main);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.6, 12), trim);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 3.0;
    g.add(nose);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 10), dark);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.z = 4.1;
    g.add(spinner);
    const prop = new THREE.Group();
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.08), dark);
      blade.position.y = s * 1.2;
      prop.add(blade);
    }
    prop.position.z = 4.05;
    g.add(prop);
    g.userData.prop = prop;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 1.8), trim);
    wing.position.set(0, 0.55, 0.3);
    g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.0), trim);
    tail.position.set(0, 0.2, -2.1);
    g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 1.1), main);
    fin.position.set(0, 0.85, -2.1);
    g.add(fin);
  } else if (profileKey === 'viper') {
    // Interceptor: long needle nose, swept delta wings, twin tails.
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 6.5, 10), main);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 10), trim);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 4.4;
    g.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.14, 2.6), trim);
    wing.position.set(0, -0.1, -0.6);
    wing.rotation.y = 0.35;
    g.add(wing);
    const wing2 = wing.clone();
    wing2.rotation.y = -0.35;
    g.add(wing2);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 1.0), main);
      fin.position.set(s * 0.9, 0.7, -2.9);
      fin.rotation.z = s * -0.25;
      g.add(fin);
    }
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 8), dark);
    burner.rotation.x = Math.PI / 2;
    burner.position.z = -3.5;
    g.add(burner);
  } else {
    // Airliner: long fuselage, low swept wings, twin jets, tall tail.
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 8.5, 14), trim);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), trim);
    nose.scale.set(1, 1, 1.6);
    nose.position.z = 4.4;
    g.add(nose);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 8.5, 14, 1, true, 0, Math.PI), main);
    stripe.rotation.x = Math.PI / 2;
    stripe.rotation.z = Math.PI;
    g.add(stripe);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13, 0.2, 2.2), trim);
    wing.position.set(0, -0.3, 0.5);
    g.add(wing);
    for (const s of [-1, 1]) {
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.0, 10), dark);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(s * 3.2, -0.7, 0.8);
      g.add(engine);
    }
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 1.6), main);
    fin.position.set(0, 1.3, -4.0);
    g.add(fin);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 1.2), trim);
    tail.position.set(0, 0.4, -4.0);
    g.add(tail);
  }
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), glass);
  canopy.scale.set(0.9, 0.7, 1.6);
  canopy.position.set(0, 0.55, 1.2);
  g.add(canopy);
  g.rotation.order = 'YXZ';
  return g;
}

function buildClouds(scene) {
  const rand = makeSeededRandom(7);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 14; i += 1) {
    const cl = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < puffs; j += 1) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(6 + rand() * 9, 10, 8), mat);
      s.position.set((rand() - 0.5) * 30, (rand() - 0.5) * 4, (rand() - 0.5) * 14);
      s.scale.y = 0.45;
      cl.add(s);
    }
    cl.position.set((rand() - 0.5) * 900, 130 + rand() * 70, -200 + rand() * 2400);
    scene.add(cl);
  }
}

function buildAurora(scene) {
  // Two animated aurora ribbons: long planes with a shader that mixes
  // green into violet along the band and waves it with time. Additive,
  // unlit — they read as light in the sky, not as geometry.
  const ribbons = [];
  // The ribbons hang far to the north, low over the horizon: from the
  // chase camera they sit a few degrees above the fjord's far wall, so
  // they are visible in flight instead of hanging overhead out of
  // frame. (ShaderMaterial ignores scene fog, so they stay vivid at
  // distance while the terrain fades into it.)
  const defs = [
    { y: 170, z: 800, w: 1700, h: 150, c1: [0.1, 1.0, 0.45], c2: [0.55, 0.25, 1.0], speed: 0.11 },
    { y: 210, z: 1600, w: 1800, h: 170, c1: [0.15, 0.9, 0.7], c2: [0.4, 0.4, 1.0], speed: 0.07 },
    { y: 270, z: 2100, w: 1600, h: 130, c1: [0.1, 1.0, 0.6], c2: [0.6, 0.3, 1.0], speed: 0.09 },
  ];
  for (const d of defs) {
    const geo = new THREE.PlaneGeometry(d.w, d.h, 48, 8);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uC1: { value: new THREE.Vector3(...d.c1) },
        uC2: { value: new THREE.Vector3(...d.c2) },
        uSpeed: { value: d.speed },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSpeed;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.y += sin(pos.x * 0.004 + uTime * uSpeed * 3.0) * 22.0;
          pos.y += cos(pos.x * 0.009 - uTime * uSpeed * 2.0) * 10.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSpeed;
        uniform vec3 uC1;
        uniform vec3 uC2;
        varying vec2 vUv;
        void main() {
          float band = sin(vUv.x * 14.0 + uTime * uSpeed * 2.0) * 0.5 + 0.5;
          vec3 col = mix(uC1, uC2, band);
          float alpha = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          alpha *= 0.55 + 0.25 * sin(vUv.x * 9.0 - uTime * uSpeed * 4.0);
          gl_FragColor = vec4(col, alpha * 0.6);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, d.y, d.z);
    scene.add(mesh);
    ribbons.push(mesh);
  }
  return ribbons;
}

export function buildScene(profileKey) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fa3c8);
  scene.fog = new THREE.Fog(0x9db1cc, 350, 1900);
  // Polar sunrise: low warm sun from the east, cold blue hemisphere.
  const sun = new THREE.DirectionalLight(0xffd9a0, 1.7);
  sun.position.set(400, 140, -300);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x9db8e8, 0x5a6a80, 0.95));
  buildTerrain(scene);
  buildChannel(scene);
  buildStrip(scene, ICE_STRIP, 0x7d94a8);
  buildStrip(scene, RUNWAY, 0x33363c);
  buildStrip(scene, HARBOR, 0x33363c);
  buildPines(scene);
  buildClouds(scene);
  const aurora = buildAurora(scene);

  const rings = [];
  for (const ring of MISSIONS[0].objectives[0].rings) {
    const mesh = ringMesh(RING_RADIUS, 0xff8c1a);
    mesh.position.set(ring.x, ring.y, ring.z);
    scene.add(mesh);
    rings.push(mesh);
  }
  const checkpoints = [];
  for (const m of [MISSIONS[1], MISSIONS[2]]) {
    for (const o of m.objectives) {
      if (o.type !== 'checkpoint') continue;
      const mesh = ringMesh(GATE_RADIUS, 0x2fd4ff);
      mesh.position.set(o.point.x, o.point.y, o.point.z);
      scene.add(mesh);
      checkpoints.push({ mesh, mission: m.id - 1, objective: m.objectives.indexOf(o) });
    }
  }
  // Drop zone: flat ring + translucent disc on the snow.
  const zone = MISSIONS[0].objectives[1].zone;
  const dz = new THREE.Mesh(
    new THREE.RingGeometry(zone.radius - 2, zone.radius, 40),
    new THREE.MeshBasicMaterial({ color: 0xffe14d, side: THREE.DoubleSide }),
  );
  dz.rotation.x = -Math.PI / 2;
  dz.position.set(zone.x, 1.0, zone.z);
  scene.add(dz);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(zone.radius, 40),
    new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(zone.x, 0.9, zone.z);
  scene.add(disc);
  // Pickup zone: green ring + disc on the frozen lake.
  const pz = MISSIONS[3].objectives[0].zone;
  const pzRing = new THREE.Mesh(
    new THREE.RingGeometry(pz.radius - 2, pz.radius, 40),
    new THREE.MeshBasicMaterial({ color: 0x37d67a, side: THREE.DoubleSide }),
  );
  pzRing.rotation.x = -Math.PI / 2;
  pzRing.position.set(pz.x, 1.0, pz.z);
  scene.add(pzRing);

  const aircraft = buildAircraft(profileKey);
  scene.add(aircraft);
  const camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.1, 5000);
  return { scene, camera, aircraft, rings, checkpoints, zoneMesh: dz, pickupMesh: pzRing, aurora };
}

export function swapAircraft(view, profileKey) {
  view.scene.remove(view.aircraft);
  view.aircraft = buildAircraft(profileKey);
  view.scene.add(view.aircraft);
  return view.aircraft;
}

const _fwd = { x: 0, z: 0 };
export function updateScene(view, aircraft, world, dt, time, snap) {
  const { camera } = view;
  view.aircraft.position.set(aircraft.x, aircraft.y, aircraft.z);
  view.aircraft.rotation.y = aircraft.heading;
  view.aircraft.rotation.x = -aircraft.pitch;
  view.aircraft.rotation.z = -aircraft.roll;
  if (view.aircraft.userData.prop) {
    view.aircraft.userData.prop.rotation.z += dt * (4 + aircraft.throttle * 22);
  }
  // Ring state: passed rings are hidden — a ring the aircraft just flew
  // through sits at the camera and would fill the frame as a green donut.
  const rings = MISSIONS[0].objectives[0].rings;
  for (let i = 0; i < view.rings.length; i += 1) {
    const passed = world.ringsPassed > i;
    view.rings[i].visible = world.mission === 0 && world.objective === 0 && !passed;
  }
  for (const cp of view.checkpoints) {
    cp.mesh.visible = world.mission === cp.mission && world.objective === cp.objective;
  }
  view.zoneMesh.visible = world.mission === 0 && world.objective === 1;
  view.pickupMesh.visible = world.mission === 3 && world.objective === 0;
  // Aurora shimmer: time-driven, but the staged stills render one frame
  // after staging, so the aurora is frozen at a fixed time there.
  for (const ribbon of view.aurora) {
    ribbon.material.uniforms.uTime.value = time;
  }
  // Chase camera: behind and above, smoothed in live play; snapped for
  // staged screenshots (a single rendered frame never lets the lerp
  // converge, so the camera would sit at the world origin). Once landed,
  // a 3/4 rear view from the side: straight behind, the parked aircraft
  // hides behind the score text and reads as a red blob on the strip.
  _fwd.x = Math.sin(aircraft.heading);
  _fwd.z = Math.cos(aircraft.heading);
  let cx, cy, cz;
  if (aircraft.landed) {
    cx = aircraft.x + 14;
    cy = aircraft.y + 8;
    cz = aircraft.z - 16;
  } else {
    const back = 15;
    const up = 5;
    cx = aircraft.x - _fwd.x * back;
    cy = aircraft.y + up;
    cz = aircraft.z - _fwd.z * back;
  }
  if (snap) {
    camera.position.set(cx, cy, cz);
  } else {
    camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 4);
    camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 4);
    camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 4);
  }
  if (aircraft.landed) {
    camera.lookAt(aircraft.x, aircraft.y + 1, aircraft.z);
  } else {
    camera.lookAt(aircraft.x + _fwd.x * 24, aircraft.y - 1, aircraft.z + _fwd.z * 24);
  }
  // Camera shake (live play only): a damaged airframe shudders and a
  // stalled aircraft buffets. Staged screenshots (snap) stay deterministic.
  if (!snap && !aircraft.landed) {
    const shake = aircraft.damage >= 30 ? 0.5 : (aircraft.stalled ? 0.35 : 0);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      camera.position.z += (Math.random() - 0.5) * shake;
    }
  }
}
