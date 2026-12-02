// hud.js — everything drawn on top of the world: the race HUD (lap,
// speed, position, time, minimap) kept off the road, the countdown
// lights, the title / pause / results screens and their buttons.

import { formatRaceTime, ordinal } from './util.js';
import { trackBounds, trackSamples } from './track.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(12,16,22,${alpha === undefined ? 0.72 : alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = `${weight || 700} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// Minimap: the whole circuit shrunk into a corner panel, with a dot
// per car and a chequered flag at the start line.
export function drawMinimap(ctx, racers, x, y, w, h) {
  const bounds = trackBounds();
  const scale = Math.min(w / (bounds.maxX - bounds.minX), h / (bounds.maxY - bounds.minY));
  const ox = x + (w - (bounds.maxX - bounds.minX) * scale) / 2;
  const oy = y + (h - (bounds.maxY - bounds.minY) * scale) / 2;
  const mapX = (wx) => ox + (wx - bounds.minX) * scale;
  const mapY = (wy) => oy + (wy - bounds.minY) * scale;
  panel(ctx, x - 8, y - 8, w + 16, h + 16, 0.6);
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const samples = trackSamples();
  ctx.moveTo(mapX(samples[0].x), mapY(samples[0].y));
  for (let i = 1; i < samples.length; i += 2) ctx.lineTo(mapX(samples[i].x), mapY(samples[i].y));
  ctx.closePath();
  ctx.stroke();
  // Start line marker.
  const s0 = samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX(s0.x) - 4, mapY(s0.y) - 4, 8, 8);
  for (const racer of racers) {
    ctx.fillStyle = racer.car.color;
    ctx.strokeStyle = racer.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = racer.isPlayer ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(mapX(racer.car.x), mapY(racer.car.y), racer.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  text(ctx, 'CRIMSON RIDGE', x + w / 2, y + h + 26, 11, 'rgba(255,255,255,0.75)', 'center', 600);
}

export function drawHud(ctx, race, player, speedKmh) {
  const pad = 18;
  // Top-left: lap and position.
  panel(ctx, pad, pad, 210, 86);
  text(ctx, `LAP ${Math.min(player.lap, 3)}/3`, pad + 16, pad + 32, 26, '#ffffff', 'left');
  const posColor = player.position === 1 ? '#ffd166' : '#ffffff';
  text(ctx, ordinal(player.position), pad + 16, pad + 68, 22, posColor, 'left');
  text(ctx, 'POSITION', pad + 96, pad + 68, 12, 'rgba(255,255,255,0.65)', 'left', 600);
  // Top-centre: race time and best lap.
  panel(ctx, VIEW_W / 2 - 130, pad, 260, 62);
  text(ctx, formatRaceTime(race.raceTime), VIEW_W / 2, pad + 32, 24, '#ffffff', 'center');
  const best = player.bestLap === null ? 'BEST —' : `BEST ${formatRaceTime(player.bestLap)}`;
  text(ctx, best, VIEW_W / 2, pad + 52, 12, 'rgba(255,255,255,0.7)', 'center', 600);
  // Top-right: speed, big and readable.
  panel(ctx, VIEW_W - pad - 200, pad, 200, 86);
  text(ctx, String(Math.round(speedKmh)), VIEW_W - pad - 24, pad + 58, 44, '#ffffff', 'right');
  text(ctx, 'km/h', VIEW_W - pad - 100, pad + 58, 15, 'rgba(255,255,255,0.7)', 'right', 600);
  text(ctx, 'SPEED', VIEW_W - pad - 24, pad + 26, 12, 'rgba(255,255,255,0.65)', 'right', 600);
  // Speed bar under the number.
  const barW = 168;
  const ratio = Math.min(1, speedKmh / 205);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - pad - 16 - barW, pad + 70, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = ratio > 0.85 ? '#ff5a3c' : ratio > 0.6 ? '#ffd166' : '#4ade80';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - pad - 16 - barW, pad + 70, barW * ratio, 6, 3);
  ctx.fill();
  // Minimap bottom-right.
  drawMinimap(ctx, race.racers, VIEW_W - 218, VIEW_H - 178, 180, 138);
  // Centre flash message (FINAL LAP, WRONG WAY, ...).
  if (race.message && race.messageTime > 0) {
    const alpha = Math.min(1, race.messageTime);
    ctx.globalAlpha = alpha;
    text(ctx, race.message, VIEW_W / 2, 150, 34, '#ffd166', 'center');
    ctx.globalAlpha = 1;
  }
  // Off-track warning.
  if (player.car.offTrack && race.phase === 'racing') {
    text(ctx, 'OFF TRACK — SLOW DOWN', VIEW_W / 2, VIEW_H - 24, 18, '#ffb454', 'center');
  }
  if (player.wrongWay && race.phase === 'racing') {
    text(ctx, 'WRONG WAY!', VIEW_W / 2, 190, 30, '#ff5a3c', 'center');
  }
}

export function drawCountdown(ctx, step) {
  const cx = VIEW_W / 2;
  const cy = 250;
  const lights = [0, 1, 2];
  for (let i = 0; i < 3; i++) {
    const lit = step <= 2 - i;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(cx - 90 + i * 90, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const label = step > 0 ? String(step) : 'GO!';
  text(ctx, label, cx, cy + 110, 64, step > 0 ? '#ffffff' : '#4ade80', 'center');
  text(ctx, 'GET READY — ARROWS / WASD TO DRIVE', cx, cy + 150, 16, 'rgba(255,255,255,0.8)', 'center', 600);
}

export function drawButton(ctx, rect, label, hovered) {
  ctx.fillStyle = hovered ? '#ffb454' : '#ff7a1a';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 8, 22, '#1a1206', 'center');
}

export function titleLayout() {
  return {
    startButton: { x: VIEW_W / 2 - 130, y: 520, w: 260, h: 62 },
    howButton: { x: VIEW_W / 2 - 130, y: 596, w: 260, h: 46 },
  };
}

export function drawTitle(ctx, input, showHow) {
  // Dim the world behind the title.
  ctx.fillStyle = 'rgba(8,12,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'SUNSET RIDGE GP', VIEW_W / 2, 150, 64, '#ffffff', 'center');
  text(ctx, 'CRIMSON RIDGE CIRCUIT  •  3 LAPS  •  4 CARS', VIEW_W / 2, 196, 18, '#ffd166', 'center', 600);
  text(ctx, 'Out-brake the field through the hairpins. First across the line wins.', VIEW_W / 2, 232, 16, 'rgba(255,255,255,0.85)', 'center', 600);
  // The four cars, lined up by colour.
  const cars = [
    { name: 'COMET — YOU', color: '#ff7a1a', accent: '#ffd166' },
    { name: 'VEX', color: '#19c2b8', accent: '#0b6e68' },
    { name: 'BLITZ', color: '#8b5cf6', accent: '#4c2a9e' },
    { name: 'NOVA', color: '#84cc16', accent: '#4d7c0f' },
  ];
  cars.forEach((car, i) => {
    const x = VIEW_W / 2 - 300 + i * 200;
    const y = 330;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(38, -15);
    ctx.lineTo(-36, -15);
    ctx.lineTo(-46, -8);
    ctx.lineTo(-46, 8);
    ctx.lineTo(-36, 15);
    ctx.lineTo(38, 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-36, -3, 70, 6);
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.roundRect(-6, -10, 16, 20, 4);
    ctx.fill();
    ctx.restore();
    text(ctx, car.name, x, y + 58, 15, '#ffffff', 'center');
  });
  const layout = titleLayout();
  drawButton(ctx, layout.startButton, 'START RACE', input.hoverInside(layout.startButton));
  if (showHow) {
    panel(ctx, VIEW_W / 2 - 330, 420, 660, 84, 0.85);
    text(ctx, 'STEER  ← → or A / D      ACCELERATE  ↑ or W      BRAKE  ↓ or S', VIEW_W / 2, 452, 15, '#ffffff', 'center', 600);
    text(ctx, 'P pause    R restart    M mute    Brake early for the hairpins!', VIEW_W / 2, 480, 14, 'rgba(255,255,255,0.85)', 'center', 600);
  } else {
    drawButton(ctx, layout.howButton, 'HOW TO PLAY', input.hoverInside(layout.howButton));
  }
  text(ctx, 'A complete original racing game — no downloads, no network.', VIEW_W / 2, 668, 13, 'rgba(255,255,255,0.6)', 'center', 600);
}

export function drawPause(ctx, input) {
  ctx.fillStyle = 'rgba(8,12,18,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 260, 56, '#ffffff', 'center');
  text(ctx, 'P or Escape to resume  •  R to restart', VIEW_W / 2, 306, 17, 'rgba(255,255,255,0.85)', 'center', 600);
  const resumeButton = { x: VIEW_W / 2 - 130, y: 350, w: 260, h: 60 };
  const restartButton = { x: VIEW_W / 2 - 130, y: 428, w: 260, h: 60 };
  drawButton(ctx, resumeButton, 'RESUME', input.hoverInside(resumeButton));
  drawButton(ctx, restartButton, 'RESTART', input.hoverInside(restartButton));
  return { resumeButton, restartButton };
}

export function drawResults(ctx, race, input) {
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = race.racers.find((r) => r.isPlayer);
  const won = player.position === 1;
  text(ctx, won ? 'YOU WIN!' : `FINISHED ${ordinal(player.position).toUpperCase()}`, VIEW_W / 2, 110, 52, won ? '#ffd166' : '#ffffff', 'center');
  text(ctx, 'CRIMSON RIDGE CIRCUIT — 3 LAPS', VIEW_W / 2, 150, 16, 'rgba(255,255,255,0.8)', 'center', 600);
  const rows = race.racers
    .slice()
    .sort((a, b) => a.position - b.position);
  const tableX = VIEW_W / 2 - 360;
  const tableY = 190;
  panel(ctx, tableX, tableY, 720, 280, 0.8);
  text(ctx, 'POS', tableX + 24, tableY + 36, 14, 'rgba(255,255,255,0.6)', 'left', 600);
  text(ctx, 'DRIVER', tableX + 100, tableY + 36, 14, 'rgba(255,255,255,0.6)', 'left', 600);
  text(ctx, 'TOTAL TIME', tableX + 400, tableY + 36, 14, 'rgba(255,255,255,0.6)', 'left', 600);
  text(ctx, 'BEST LAP', tableX + 560, tableY + 36, 14, 'rgba(255,255,255,0.6)', 'left', 600);
  rows.forEach((racer, i) => {
    const y = tableY + 78 + i * 48;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      ctx.fillRect(tableX + 8, y - 26, 704, 42);
    }
    ctx.fillStyle = racer.car.color;
    ctx.beginPath();
    ctx.arc(tableX + 82, y - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, ordinal(racer.position), tableX + 24, y, 20, racer.isPlayer ? '#ffd166' : '#ffffff', 'left');
    text(ctx, `${racer.car.name}${racer.isPlayer ? ' (YOU)' : ''}`, tableX + 104, y, 20, '#ffffff', 'left');
    const total = racer.finishTime === null ? '—' : formatRaceTime(racer.finishTime);
    text(ctx, total, tableX + 400, y, 20, '#ffffff', 'left');
    const best = racer.bestLap === null ? '—' : formatRaceTime(racer.bestLap);
    text(ctx, best, tableX + 560, y, 20, '#ffffff', 'left');
  });
  const againButton = { x: VIEW_W / 2 - 130, y: 510, w: 260, h: 60 };
  drawButton(ctx, againButton, 'RACE AGAIN', input.hoverInside(againButton));
  return { againButton };
}

export { VIEW_W, VIEW_H };
