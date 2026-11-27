// AEGIS TEMPEST — procedural WebAudio (isolated module).
// Engine hum (oscillator, pitch follows throttle) + wind noise
// (filtered noise buffer, gain follows airspeed). Everything is created
// on first user gesture; any failure is swallowed — the game runs fine
// silently. Never initialised during staged screenshots.
let ctx = null;
let engine = null;
let engineGain = null;
let windGain = null;
let windFilter = null;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.12;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    engine.connect(lp);
    lp.connect(engineGain);
    engineGain.connect(master);
    engine.start();
    // Wind: looped noise buffer through a low-pass filter.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 500;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    src.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    src.start();
  } catch (err) {
    ctx = null;
  }
}

export function updateAudio(aircraft, playing) {
  if (!ctx || !engine || !windGain) return;
  try {
    const target = playing ? 0.05 + aircraft.throttle * 0.10 : 0.0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    engine.frequency.setTargetAtTime(45 + aircraft.throttle * 55, ctx.currentTime, 0.1);
    const wind = playing ? Math.min(0.16, (aircraft.speed / 100) * 0.16) : 0.0;
    windGain.gain.setTargetAtTime(wind, ctx.currentTime, 0.2);
    windFilter.frequency.setTargetAtTime(300 + aircraft.speed * 8, ctx.currentTime, 0.2);
  } catch (err) {
    // Audio must never break the game loop.
  }
}
