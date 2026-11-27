// AEGIS TEMPEST — tuning, aircraft profiles, missions, strips, scoring.
// The fjord runs along +Z from the start pad (z 0) to the harbour strip
// (z ~2290). Three aircraft share one flight model; each profile retunes
// it. Missions are ordered objective lists so the world engine walks them
// one at a time; every position is fixed, never random, so sim, render
// and autopilot always agree exactly.
export const WORLD = {
  seed: 1,
  fuelStart: 100,
  fuelRefuel: 25, // on mission completion
  damageFail: 100, // airframe failure = crash
  damageRepair: 15, // per mission completed
  damageTerrain: 45, // hard terrain strike (before profile sensitivity)
  damageHardLanding: 30, // touchdown over the soft limit
  damageRingPost: 20, // clipping a ring post
  iceStormRate: 0.02, // per second inside the storm (mission 2)
  iceCalmRate: 0.004, // per second elsewhere
  iceDrag: 0.6, // drag multiplier at ice 1.0
  iceSpeedLoss: 0.15, // top-speed loss at ice 1.0
  boostCooldown: 5, // seconds
};

// One flight model, three tunings. Sensitivity multiplies every damage
// amount the aircraft takes; landing limits are the ILS tolerances.
export const PROFILES = {
  kestrel: {
    key: 'kestrel',
    name: 'KESTREL PROP',
    blurb: 'STOL bush plane · tough · short strips',
    color: 0xd23c2e,
    trim: 0xf2ede4,
    maxSpeed: 55,
    cruiseSpeed: 42,
    maxThrust: 16,
    dragK: 0.004,
    minSpeed: 15,
    stallSink: 14,
    climbRate: 0.9,
    pitchRate: 1.6,
    rollRate: 3.2,
    turnG: 9.81,
    fuelCruise: 0.5,
    fuelClimb: 1.1,
    fuelBoost: 2.0,
    boostSpeed: 22,
    damageSensitivity: 0.7,
    pitchLoss: 0.4,
    speedLoss: 0.3,
    landVyMax: 6,
    landSpeedMax: 55,
    landCentreTol: 14,
  },
  viper: {
    key: 'viper',
    name: 'VIPER-9 JET',
    blurb: 'Interceptor · fast · thirsty · fragile',
    color: 0x2e5fd2,
    trim: 0xffe14d,
    maxSpeed: 85,
    cruiseSpeed: 62,
    maxThrust: 26,
    dragK: 0.003,
    minSpeed: 22,
    stallSink: 18,
    climbRate: 0.8,
    pitchRate: 1.3,
    rollRate: 3.6,
    turnG: 9.81,
    fuelCruise: 1.1,
    fuelClimb: 1.9,
    fuelBoost: 3.5,
    boostSpeed: 34,
    damageSensitivity: 1.4,
    pitchLoss: 0.45,
    speedLoss: 0.3,
    landVyMax: 5,
    landSpeedMax: 70,
    landCentreTol: 14,
  },
  condor: {
    key: 'condor',
    name: 'CONDOR-9 AIRLINER',
    blurb: 'Heavy transport · slow · ILS precision',
    color: 0x3a7a4a,
    trim: 0xeef2f8,
    maxSpeed: 48,
    cruiseSpeed: 38,
    maxThrust: 12,
    dragK: 0.005,
    minSpeed: 20,
    stallSink: 12,
    climbRate: 0.7,
    pitchRate: 1.0,
    rollRate: 2.2,
    turnG: 9.81,
    fuelCruise: 1.0,
    fuelClimb: 1.6,
    fuelBoost: 2.5,
    boostSpeed: 16,
    damageSensitivity: 1.0,
    pitchLoss: 0.35,
    speedLoss: 0.25,
    landVyMax: 4,
    landSpeedMax: 50,
    landCentreTol: 10,
  },
};

export const PROFILE_ORDER = ['kestrel', 'viper', 'condor'];

export const RING_RADIUS = 12;
export const GATE_RADIUS = 20;

// Strips: flat ice/runway the height function flattens for. The ice strip
// is mission 1's short field; the coastal runway is mission 2's ILS base;
// the harbour strip is the final emergency landing.
export const ICE_STRIP = { x: -18, z0: 900, z1: 960, halfWidth: 10, y: 0 };
export const RUNWAY = { x: 25, z0: 1400, z1: 1500, halfWidth: 12, y: 0 };
export const HARBOR = { x: 0, z0: 2360, z1: 2420, halfWidth: 12, y: 0 };
export const START = { x: 0, y: 30, z: 0, heading: 0 };

export const MISSIONS = [
  {
    id: 1,
    name: 'BLIZZARD MAIL DROP',
    goal: 'Thread the rings, drop the parcel, land the ice strip',
    objectives: [
      {
        type: 'rings',
        rings: [
          { x: -30, y: 30, z: 250 },
          { x: 26, y: 38, z: 450 },
          { x: -10, y: 32, z: 650 },
        ],
      },
      { type: 'drop', zone: { x: -18, y: 0, z: 820, radius: 26 } },
      { type: 'land', strip: ICE_STRIP, final: false },
    ],
    bonus: 100,
  },
  {
    id: 2,
    name: 'STORM FERRY',
    goal: 'Ferry the cargo through the storm, ILS landing',
    storm: true,
    objectives: [
      { type: 'checkpoint', point: { x: -20, y: 40, z: 1060 } },
      { type: 'checkpoint', point: { x: 25, y: 36, z: 1200 } },
      { type: 'land', strip: RUNWAY, final: false },
    ],
    bonus: 150,
  },
  {
    id: 3,
    name: 'AURORA INTERCEPT',
    goal: 'High-speed checkpoint run under the aurora',
    objectives: [
      { type: 'checkpoint', point: { x: -30, y: 60, z: 1750 } },
      { type: 'checkpoint', point: { x: 30, y: 95, z: 1900 } },
      { type: 'checkpoint', point: { x: -10, y: 55, z: 2050 } },
    ],
    bonus: 150,
  },
  {
    id: 4,
    name: 'FROZEN LAKE EVAC',
    goal: 'Pick up the evacuees, land the burning plane on one engine',
    startDamage: 30, // one-engine emergency: asymmetric thrust from here
    objectives: [
      { type: 'pickup', zone: { x: 0, y: 0, z: 2200, radius: 30 } },
      { type: 'land', strip: HARBOR, final: true },
    ],
    bonus: 200,
  },
];

export const SCORES = { ring: 100, drop: 100, checkpoint: 100, pickup: 150, softLanding: 100 };
