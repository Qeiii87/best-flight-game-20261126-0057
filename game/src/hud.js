// Island Courier — the HUD. Lit instruments on dark glass: altitude, speed, heading,
// fuel, damage, throttle, score and the leg's ring count. Everything is drawn, never
// text in the DOM, so the screenshots carry the instruments with them.
import { VIEW } from './config.js';

function panel(ctx, x, y, w, h) {
  // Nearly opaque: a cloud drifting behind the instruments must not show
  // through and muddy the labels.
  ctx.fillStyle = 'rgba(10, 18, 30, 0.9)';
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, color = '#8cd8ff') {
  ctx.fillStyle = color;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size = 26) {
  ctx.fillStyle = '#f2f7ff';
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
}

function compass(ctx, heading, cx, y) {
  ctx.save();
  ctx.fillStyle = '#f2f7ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const marks = [
    [0, 'N'],
    [45, 'NE'],
    [90, 'E'],
    [135, 'SE'],
    [180, 'S'],
    [225, 'SW'],
    [270, 'W'],
    [315, 'NW'],
  ];
  for (const [deg, name] of marks) {
    let d = ((deg - heading + 540) % 360) - 180;
    const x = cx + d * 1.15;
    if (Math.abs(d) > 130) continue;
    ctx.globalAlpha = 1 - Math.abs(d) / 150;
    ctx.fillText(name, x, y);
  }
  ctx.restore();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - 18);
  ctx.lineTo(cx + 6, y - 18);
  ctx.lineTo(cx, y - 10);
  ctx.closePath();
  ctx.fill();
}

export function drawHud(ctx, state) {
  const { plane, missions, score, time } = state;
  const altFt = Math.max(0, Math.round(plane.y * 3));
  const speedKts = Math.round(plane.speed * 0.9);
  const vsFpm = Math.round(plane.vy * 30);
  const heading = Math.round(plane.heading);

  // Top-left: the three flight instruments.
  panel(ctx, 18, 16, 430, 86);
  label(ctx, 'ALTITUDE', 34, 36);
  value(ctx, `${altFt}`, 34, 66);
  label(ctx, 'FT', 118, 66, '#c8d6e5');
  label(ctx, 'SPEED', 178, 36);
  value(ctx, `${speedKts}`, 178, 66);
  label(ctx, 'KTS', 252, 66, '#c8d6e5');
  label(ctx, 'HEADING', 316, 36);
  value(ctx, `${String(heading).padStart(3, '0')}°`, 316, 66, 26);
  compass(ctx, heading, 234, 96);

  // Top-right: score, leg and rings.
  panel(ctx, VIEW.width - 268, 16, 250, 86);
  label(ctx, 'SCORE', VIEW.width - 252, 36);
  value(ctx, `${score}`, VIEW.width - 252, 66);
  label(ctx, `LEG ${missions.legIndex + 1} / 3`, VIEW.width - 152, 36, '#ffd27a');
  const left = missions.ringsLeft();
  label(ctx, `RINGS ${3 - left} / 3`, VIEW.width - 152, 66, left === 0 ? '#7dff9a' : '#c8d6e5');

  // Bottom-left: fuel and damage.
  panel(ctx, 18, VIEW.height - 92, 300, 76);
  label(ctx, 'FUEL', 34, VIEW.height - 66);
  bar(ctx, 34, VIEW.height - 58, 268, 12, plane.fuel / 100, plane.fuel < 25 ? '#ff5d4d' : '#ffb347');
  label(ctx, 'DAMAGE', 34, VIEW.height - 26);
  bar(ctx, 34, VIEW.height - 18, 268, 12, plane.damage / 100, plane.damage > 60 ? '#ff5d4d' : '#7dff9a');

  // Bottom-right: throttle and vertical speed.
  panel(ctx, VIEW.width - 268, VIEW.height - 92, 250, 76);
  label(ctx, 'THROTTLE', VIEW.width - 252, VIEW.height - 66);
  bar(ctx, VIEW.width - 252, VIEW.height - 58, 218, 12, plane.throttle, '#8cd8ff');
  label(ctx, `V/S ${vsFpm >= 0 ? '+' : ''}${vsFpm} FPM`, VIEW.width - 252, VIEW.height - 26, vsFpm > 200 ? '#ff9a8a' : '#c8d6e5');

  // Low fuel warning, blinking.
  if (plane.fuel < 25 && Math.floor(time * 2) % 2 === 0) {
    ctx.fillStyle = '#ff5d4d';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — LAND AT THE NEXT STRIP', VIEW.width / 2, 132);
  }
}
