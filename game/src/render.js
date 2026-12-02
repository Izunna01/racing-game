// render.js — draws the world: grass and scenery, the asphalt circuit
// with kerbs and the chequered start line, skid marks, the four cars
// (each with its own silhouette and livery), sparks and dust, and the
// speed lines that sell velocity. Canvas 2D only.

import { CAR_LENGTH, CAR_WIDTH } from './car.js';
import { GATE_COUNT, gatePosition, trackSamples, TRACK_WIDTH } from './track.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    ctx,
    // Skid marks: fading pairs of rear-wheel streaks.
    skidMarks: [],
    particles: [],
    cameraX: 0,
    cameraY: 0,
    zoom: 1,
    shake: 0,
  };

  renderer.addSkidMark = function addSkidMark(x1, y1, x2, y2) {
    renderer.skidMarks.push({ x1, y1, x2, y2, life: 1 });
    if (renderer.skidMarks.length > 420) renderer.skidMarks.splice(0, renderer.skidMarks.length - 420);
  };

  renderer.addSparks = function addSparks(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      renderer.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, color: color || '#ffd166', size: 2 + Math.random() * 2 });
    }
  };

  renderer.addDust = function addDust(x, y) {
    renderer.particles.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.7, color: '#b09a7a', size: 4 + Math.random() * 4 });
  };

  renderer.updateEffects = function updateEffects(dt) {
    for (const m of renderer.skidMarks) m.life -= dt * 0.12;
    renderer.skidMarks = renderer.skidMarks.filter((m) => m.life > 0);
    for (const p of renderer.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
      p.life -= dt;
    }
    renderer.particles = renderer.particles.filter((p) => p.life > 0);
    if (renderer.shake > 0) renderer.shake = Math.max(0, renderer.shake - dt * 3);
  };

  function drawTrackPath(path2d) {
    const samples = trackSamples();
    path2d.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) path2d.lineTo(samples[i].x, samples[i].y);
    path2d.closePath();
  }

  function drawGrassAndScenery(view) {
    // Grass base.
    ctx.fillStyle = '#3f7a37';
    ctx.fillRect(view.x, view.y, view.w, view.h);
    // Mown stripes across the whole field.
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    const stripe = 260;
    const startStripe = Math.floor(view.y / stripe) * stripe;
    for (let y = startStripe; y < view.y + view.h; y += stripe * 2) {
      ctx.fillRect(view.x, y, view.w, stripe);
    }
    // Deterministic trees: a fixed grid, skipped where the road runs.
    ctx.fillStyle = '#2c5c28';
    const spacing = 340;
    const ox = Math.floor(view.x / spacing) * spacing;
    const oy = Math.floor(view.y / spacing) * spacing;
    for (let gx = ox; gx < view.x + view.w; gx += spacing) {
      for (let gy = oy; gy < view.y + view.h; gy += spacing) {
        const hash = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
        if (hash < 0.45) continue;
        const tx = gx + hash * 180;
        const ty = gy + ((hash * 7919) % 1) * 180;
        ctx.beginPath();
        ctx.arc(tx, ty, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#37702f';
        ctx.beginPath();
        ctx.arc(tx - 7, ty - 7, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2c5c28';
      }
    }
  }

  function drawRoad() {
    const path = new Path2D();
    drawTrackPath(path);
    // Outer kerb (red/white edge is drawn as two strokes below).
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c8c8c8';
    ctx.lineWidth = TRACK_WIDTH + 16;
    ctx.stroke(path);
    ctx.strokeStyle = '#33383f';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke(path);
    // Centre dashes.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 44]);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }

  function drawStartLine() {
    const gate = gatePosition(0);
    const squares = 8;
    const sq = TRACK_WIDTH / squares;
    // Across the road (gate line) and along it (driving direction).
    const acrossX = (gate.x2 - gate.x1) / TRACK_WIDTH;
    const acrossY = (gate.y2 - gate.y1) / TRACK_WIDTH;
    const alongX = Math.cos(gate.heading);
    const alongY = Math.sin(gate.heading);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < squares; i++) {
        ctx.fillStyle = (i + row) % 2 === 0 ? '#f5f5f5' : '#141414';
        const bx = gate.x1 + acrossX * i * sq + alongX * row * 9;
        const by = gate.y1 + acrossY * i * sq + alongY * row * 9;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(gate.heading);
        ctx.fillRect(0, 0, 9, sq + 0.5);
        ctx.restore();
      }
    }
    // "START" painted on the road just past the line.
    ctx.save();
    ctx.translate(gate.cx + Math.cos(gate.heading) * 70, gate.cy + Math.sin(gate.heading) * 70);
    ctx.rotate(gate.heading);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', 0, 0);
    ctx.restore();
  }

  function drawSkidMarks() {
    ctx.lineCap = 'round';
    for (const m of renderer.skidMarks) {
      ctx.strokeStyle = `rgba(18,18,18,${(0.5 * m.life).toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const L = CAR_LENGTH;
    const W = CAR_WIDTH;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 3, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: nose, cabin and tail give each car its silhouette.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 8, -W / 2);
    ctx.lineTo(-L / 2 + 6, -W / 2);
    ctx.lineTo(-L / 2, -W / 2 + 5);
    ctx.lineTo(-L / 2, W / 2 - 5);
    ctx.lineTo(-L / 2 + 6, W / 2);
    ctx.lineTo(L / 2 - 8, W / 2);
    ctx.closePath();
    ctx.fill();
    // Racing stripe down the middle.
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L / 2 + 4, -3.5, L - 14, 7);
    // Cockpit and windscreen.
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.roundRect(-6, -W / 2 + 4, 16, W - 8, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,210,255,0.75)';
    ctx.beginPath();
    ctx.roundRect(8, -W / 2 + 5, 7, W - 10, 3);
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 5, W + 4);
    // Headlights.
    ctx.fillStyle = '#fff8c9';
    ctx.fillRect(L / 2 - 3, -W / 2 + 2, 3, 4);
    ctx.fillRect(L / 2 - 3, W / 2 - 6, 3, 4);
    // Player marker: a small chevron above the car.
    if (isPlayer) {
      ctx.rotate(-car.angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -W / 2 - 16);
      ctx.lineTo(-8, -W / 2 - 26);
      ctx.lineTo(8, -W / 2 - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', 0, -W / 2 - 28);
    }
    // Scrape flash when two cars touch.
    if (car.scrape > 0) {
      ctx.globalAlpha = car.scrape * 0.7;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.strokeRect(-L / 2 - 3, -W / 2 - 3, L + 6, W + 6);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of renderer.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines(view, speedRatio) {
    if (speedRatio < 0.55) return;
    const alpha = (speedRatio - 0.55) * 0.9;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + speedRatio;
      const r1 = 300 + ((i * 97) % 160);
      const r2 = r1 + 40 + speedRatio * 60;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  // Draw the whole world for one frame. Camera centres on the player car.
  renderer.drawWorld = function drawWorld(racers, playerCar, viewW, viewH, dt) {
    const speedRatio = Math.min(1, playerCar.speed / playerCar.topSpeed);
    const targetZoom = 1.15 - speedRatio * 0.28;
    renderer.zoom += (targetZoom - renderer.zoom) * Math.min(1, dt * 3);
    const zoom = renderer.zoom;
    const tx = playerCar.x;
    const ty = playerCar.y;
    renderer.cameraX += (tx - renderer.cameraX) * Math.min(1, dt * 5);
    renderer.cameraY += (ty - renderer.cameraY) * Math.min(1, dt * 5);
    if (renderer.cameraX === 0 && renderer.cameraY === 0) {
      renderer.cameraX = tx;
      renderer.cameraY = ty;
    }
    const shakeX = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake * 10 : 0;
    const shakeY = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake * 10 : 0;
    const viewWWorld = viewW / zoom;
    const viewHWorld = viewH / zoom;
    const view = {
      x: renderer.cameraX - viewWWorld / 2 + shakeX,
      y: renderer.cameraY - viewHWorld / 2 + shakeY,
      w: viewWWorld,
      h: viewHWorld,
    };

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.scale(zoom, zoom);
    ctx.translate(-view.x, -view.y);
    drawGrassAndScenery(view);
    drawRoad();
    drawStartLine();
    drawSkidMarks();
    // Cars furthest back first so overlaps read correctly.
    const sorted = [...racers].sort((a, b) => a.car.y - b.car.y);
    for (const racer of sorted) drawCar(racer.car, racer.isPlayer);
    drawParticles();
    drawSpeedLines(view, speedRatio);
    ctx.restore();
  };

  renderer.drawCar = drawCar;
  return renderer;
}

export { GATE_COUNT };
