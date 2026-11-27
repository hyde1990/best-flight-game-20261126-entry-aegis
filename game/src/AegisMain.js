// AEGIS TEMPEST — boot, loop, input, ?shot= staging.
// The game runs on Three.js (vendored) over a procedural Arctic fjord;
// the flight model and mission flow are pure modules shared with the
// Node sim, so the staged screenshots fly the same rules as live play.
import * as THREE from 'three';
import { PROFILES } from './AegisConfig.js';
import { makeAircraft, stepFlight } from './AegisFlight.js';
import { makeWorld, stepWorld, currentObjective, ilsData } from './AegisWorld.js';
import { fjordHeight } from './AegisTerrain.js';
import { buildScene, updateScene, swapAircraft } from './AegisRender.js';
import { drawHud } from './AegisHud.js';
import { stageShot } from './AegisShots.js';
import { initAudio, updateAudio } from './AegisAudio.js';

const W = 1280;
const H = 720;
const STEP = 1 / 60;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const webgl = document.getElementById('webgl');
const hud = document.getElementById('hud');
const hudCtx = hud.getContext('2d');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: webgl, antialias: true });
} catch (e) {
  document.title = 'WEBGL UNAVAILABLE';
  window.__webglInfo = 'ERROR:' + (e && e.message);
  throw e;
}
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);

let selectedProfile = 'kestrel';
const view = buildScene(selectedProfile);
let aircraft = makeAircraft(selectedProfile);
let world = makeWorld();

let screen = 'title';
let time = 0;
let last = performance.now();
let acc = 0;

const keys = {};
function readInput() {
  return {
    pitch: (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0),
    roll: (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0),
    throttle: keys.KeyX ? 0.35 : keys.KeyC ? 1 : 0.75,
    boost: !!(keys.ShiftLeft || keys.ShiftRight),
    drop: !!keys.Space,
  };
}

function stepOnce(dt) {
  if (screen !== 'playing') return;
  const input = readInput();
  // Flight first (returns the ground/clearance step the world needs),
  // then the mission rules on top of it — the same two-call loop the
  // Node sim verifies.
  const s = stepFlight(aircraft, input, dt, fjordHeight, world.mission === 1);
  stepWorld(world, aircraft, input, s, dt);
  if (world.complete) screen = 'complete';
  else if (world.over) screen = 'over';
}

function render() {
  updateScene(view, aircraft, world, 1 / 60, time, !!shotName);
  renderer.render(view.scene, view.camera);
  drawHud(hudCtx, W, H, {
    aircraft,
    world,
    profile: PROFILES[selectedProfile],
    screen,
    selectedProfile,
    message: world.message,
    messageTimer: world.messageTimer,
    time: world.time,
    objectiveText: currentObjective(world).label,
    ilsData: ilsData(world, aircraft),
  });
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  acc += dt;
  while (acc >= STEP) {
    stepOnce(STEP);
    acc -= STEP;
  }
  render();
  updateAudio(aircraft, screen === 'playing');
  if (!window.__shotReady) window.__shotReady = true;
  if (!shotName) requestAnimationFrame(frame);
}

function selectProfile(key) {
  if (screen !== 'title') return;
  if (!PROFILES[key] || key === selectedProfile) return;
  selectedProfile = key;
  swapAircraft(view, key);
  aircraft = makeAircraft(key);
  world = makeWorld();
}

function startPlay() {
  if (screen !== 'title') return;
  screen = 'playing';
  time = 0;
  world = makeWorld();
  aircraft = makeAircraft(selectedProfile);
  initAudio();
}

addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'Enter' && screen === 'title') startPlay();
  if (e.code === 'Digit1') selectProfile('kestrel');
  if (e.code === 'Digit2') selectProfile('viper');
  if (e.code === 'Digit3') selectProfile('condor');
  if (e.code === 'KeyR' && (screen === 'complete' || screen === 'over')) {
    location.reload();
  }
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
webgl.addEventListener('click', (e) => {
  initAudio();
  if (screen !== 'title') return;
  // Hangar card hit-test (same layout as the HUD's hangar cards):
  // 3 cards, 300x210, gap 24, starting y=168, centred.
  const rect = webgl.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  const cardW = 300;
  const cardH = 210;
  const gap = 24;
  const x0 = (W - (cardW * 3 + gap * 2)) / 2;
  const y0 = 168;
  if (y >= y0 && y <= y0 + cardH) {
    for (let i = 0; i < 3; i += 1) {
      const cx = x0 + i * (cardW + gap);
      if (x >= cx && x <= cx + cardW) {
        selectProfile(['kestrel', 'viper', 'condor'][i]);
        return;
      }
    }
  }
  startPlay();
});

// Staged screenshots: run the real rules forward synchronously, render
// one frame, freeze. Live play runs the rAF loop instead.
if (shotName) {
  const staged = stageShot(shotName, aircraft, world, STEP);
  screen = world.screen;
  time = staged.time;
  render();
  window.__shotReady = true;
  window.__gameState = {
    screen,
    mission: world.mission,
    score: world.score,
    fuel: aircraft.fuel,
    damage: aircraft.damage,
    ice: aircraft.ice,
    rings: world.ringsPassed,
    complete: world.complete,
    over: world.over,
    aircraft: { x: aircraft.x, y: aircraft.y, z: aircraft.z },
    camera: { x: view.camera.position.x, y: view.camera.position.y, z: view.camera.position.z },
  };
} else {
  window.__gameState = { screen, mission: 0, score: 0 };
  requestAnimationFrame(frame);
}
