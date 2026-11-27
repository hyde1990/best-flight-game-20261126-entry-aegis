// AEGIS TEMPEST — 2D canvas HUD (drawing only).
// Hangar screen (3 aircraft cards), play HUD (lit gauge cluster with
// airspeed/altitude/heading dials, FUEL/DMG/ICE bars, ILS indicator,
// mission line, message banner, warnings), complete/over screens.
// Dial geometry (drawn in the bottom-right corner) is the layout
// contract: do not change the coordinates without updating the render
// code — the dials must not overlap the gauge bars above them.
import { MISSIONS, PROFILES } from './AegisConfig.js';

function dial(ctx, cx, cy, r, label, value, min, max, unit) {
  ctx.save();
  ctx.translate(cx, cy);
  // Face: dark glass with a warm rim so the cluster reads as lit
  // instruments against the pale sky, not as dead black circles.
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12,18,32,0.82)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffc25e';
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i += 1) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
    ctx.lineTo(Math.cos(a) * (r - 11), Math.sin(a) * (r - 11));
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ff5e3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * (r - 13), Math.sin(a) * (r - 13));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), 0, 8);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#ffc25e';
  ctx.fillText(label, 0, -r + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(unit, 0, r - 9);
  ctx.restore();
}

function bar(ctx, x, y, w, h, label, frac, color, danger) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,32,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = danger ? '#ff3b30' : color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${Math.round(frac * 100)}`, x + 6, y + h - 6);
  ctx.restore();
}

function drawHangar(ctx, w, h, selectedProfile, missions) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,14,28,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('AEGIS TEMPEST', w / 2, 76);
  ctx.fillStyle = '#ffc25e';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('ARCTIC FJORD AURORA — 3D TACTICAL FLIGHT SIMULATOR', w / 2, 106);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Four sorties. One fjord. Pick your aircraft — then fly.', w / 2, 132);
  // Aircraft cards.
  const cardW = 300;
  const cardH = 210;
  const gap = 24;
  const total = cardW * 3 + gap * 2;
  const x0 = (w - total) / 2;
  const y0 = 168;
  Object.keys(PROFILES).forEach((key, i) => {
    const p = PROFILES[key];
    const x = x0 + i * (cardW + gap);
    const sel = key === selectedProfile;
    ctx.fillStyle = sel ? 'rgba(255,194,94,0.22)' : 'rgba(12,18,32,0.72)';
    ctx.fillRect(x, y0, cardW, cardH);
    ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeStyle = sel ? '#ffc25e' : 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x, y0, cardW, cardH);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(p.name, x + cardW / 2, y0 + 36);
    ctx.fillStyle = '#ffc25e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(p.blurb, x + cardW / 2, y0 + 62);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`LAND |vy| ≤ ${p.landVyMax} m/s · DMG ×${p.damageSensitivity}`, x + cardW / 2, y0 + 92);
    ctx.fillText(`LAND SPD ≤ ${p.landSpeedMax} m/s · CTR ±${p.landCentreTol} m`, x + cardW / 2, y0 + 112);
    // Stat bars: speed / handling / fuel burn.
    const stats = [
      ['SPD', p.maxSpeed / 90],
      ['AGILITY', p.pitchRate / 2.4],
      ['EFFICIENCY', 1 - p.fuelCruise / 1.2],
    ];
    stats.forEach(([label, frac], si) => {
      const by = y0 + 148 + si * 18;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 16, by + 3);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 96, by - 7, 180, 8);
      ctx.fillStyle = '#37d67a';
      ctx.fillRect(x + 96, by - 7, 180 * Math.max(0, Math.min(1, frac)), 8);
    });
    ctx.fillStyle = sel ? '#ffc25e' : 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sel ? '◉ SELECTED — press ENTER' : `press ${i + 1}`, x + cardW / 2, y0 + cardH - 12);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('1 / 2 / 3 — select aircraft    ·    ENTER — fly    ·    W/S pitch   A/D roll   SHIFT boost   SPACE drop / pickup', w / 2, y0 + cardH + 34);
  ctx.fillStyle = '#ffc25e';
  ctx.font = 'bold 14px system-ui, sans-serif';
  const missionLine = missions.map((m) => `M${m.id} ${m.name}`).join('   ·   ');
  ctx.fillText(missionLine, w / 2, y0 + cardH + 62);
  ctx.restore();
}

export function drawHud(ctx, w, h, state) {
  const { aircraft, world, profile, screen, selectedProfile, message, messageTimer, time } = state;
  if (screen === 'title') {
    drawHangar(ctx, w, h, selectedProfile, MISSIONS);
    return;
  }
  if (screen === 'complete') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,14,28,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#37d67a';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('ALL SORTIES COMPLETE', w / 2, h / 2 - 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`SCORE ${world.score}   ·   TIME ${world.time.toFixed(1)}s   ·   ${profile.name}`, w / 2, h / 2 + 8);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('R — fly again    ·    1/2/3 — change aircraft', w / 2, h / 2 + 44);
    ctx.restore();
    return;
  }
  if (screen === 'over') {
    ctx.save();
    ctx.fillStyle = 'rgba(40,8,8,0.62)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('AIRFRAME LOST', w / 2, h / 2 - 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(world.overReason || '', w / 2, h / 2 + 4);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`SCORE ${world.score}   ·   R — fly again`, w / 2, h / 2 + 40);
    ctx.restore();
    return;
  }
  // ---- play HUD ----
  const mission = MISSIONS[world.mission];
  // Score + mission, top-left.
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,32,0.78)';
  ctx.fillRect(12, 12, 360, 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(12.5, 12.5, 359, 63);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`SCORE ${world.score}`, 26, 42);
  ctx.fillStyle = '#ffc25e';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`M${mission.id} — ${mission.name}`, 26, 64);
  ctx.restore();
  // Gauge bars, top-right (above the dials so nothing overlaps).
  const bw = 180;
  const bx = w - bw - 16;
  bar(ctx, bx, 14, bw, 20, 'FUEL', aircraft.fuel / 100, '#37d67a', aircraft.fuel < 20);
  bar(ctx, bx, 40, bw, 20, 'DMG', aircraft.damage / 100, '#ff5e3a', aircraft.damage > 60);
  bar(ctx, bx, 66, bw, 20, 'ICE', aircraft.ice, '#2fd4ff', aircraft.ice > 0.6);
  // Objective line under the mission card.
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,32,0.72)';
  const objText = state.objectiveText || '';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const ow = ctx.measureText(objText).width + 28;
  ctx.fillRect(12, 84, ow, 30);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(objText, 26, 104);
  ctx.restore();
  // Gauge cluster: airspeed / altitude / heading dials, bottom-right.
  // Centres (W-210, H-100) and (W-110, H-100) with radius 46 — the
  // layout contract: the top-right bars end at y=86, the dials span
  // y=574..666, and the heading strip sits at y=676..700, so all three
  // groups fit inside the 720 px frame without overlapping.
  const dy = h - 100;
  dial(ctx, w - 210, dy, 46, 'AIRSPEED', aircraft.speed, 0, 100, 'm/s');
  dial(ctx, w - 110, dy, 46, 'ALTITUDE', aircraft.y, 0, 120, 'm');
  // Heading compass strip under the dials.
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,32,0.78)';
  ctx.fillRect(w - 260, dy + 56, 244, 24);
  ctx.fillStyle = '#ffc25e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const deg = Math.round(((aircraft.heading * 180) / Math.PI) % 360 + 360) % 360;
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}°`, w - 138, dy + 73);
  ctx.restore();
  // ILS indicator: localizer (left/right) + glideslope (up/down) cross
  // while on a landing approach.
  if (state.ilsData) {
    const { localizer, glideslope } = state.ilsData;
    const ix = w - 138;
    const iy = h - 210;
    ctx.save();
    ctx.fillStyle = 'rgba(12,18,32,0.78)';
    ctx.fillRect(ix - 60, iy - 60, 120, 120);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(ix - 59.5, iy - 59.5, 119, 119);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(ix, iy - 50);
    ctx.lineTo(ix, iy + 50);
    ctx.moveTo(ix - 50, iy);
    ctx.lineTo(ix + 50, iy);
    ctx.stroke();
    ctx.fillStyle = '#2fd4ff';
    ctx.beginPath();
    ctx.arc(ix + localizer * 44, iy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix, iy + glideslope * 44, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ILS', ix, iy - 66);
    ctx.restore();
  }
  // Warnings, centre-bottom.
  const warnings = [];
  if (aircraft.fuel < 20) warnings.push('LOW FUEL');
  if (aircraft.damage > 60) warnings.push('AIRFRAME DAMAGE');
  if (aircraft.ice > 0.6) warnings.push('ICE BUILDUP — SPEED LOSS');
  if (aircraft.damage >= 25) warnings.push('ENGINE DAMAGE — YAW DRIFT');
  if (warnings.length > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(120,10,10,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    const wt = warnings.join('   ·   ');
    const ww = ctx.measureText(wt).width + 28;
    ctx.fillRect((w - ww) / 2, h - 120, ww, 30);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(wt, w / 2, h - 100);
    ctx.restore();
  }
  // Message banner, top-centre. The world carries the message as a plain
  // string with a countdown timer; the banner shows while it runs.
  if (message && messageTimer > 0) {
    ctx.save();
    ctx.font = 'bold 20px system-ui, sans-serif';
    const mw = ctx.measureText(message).width + 36;
    ctx.fillStyle = 'rgba(12,18,32,0.82)';
    ctx.fillRect((w - mw) / 2, 96, mw, 38);
    ctx.fillStyle = '#ffc25e';
    ctx.textAlign = 'center';
    ctx.fillText(message, w / 2, 121);
    ctx.restore();
  }
}
