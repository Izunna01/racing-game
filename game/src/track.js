// track.js — the Crimson Ridge Circuit: a closed-loop track built from a
// Catmull-Rom spline through hand-placed control points, sampled into a
// dense centreline with length, heading and curvature at every sample.
// Pure geometry: no DOM, safe to import from Node tests.

import { clamp, distanceToSegment, wrapAngle } from './util.js';

export const TRACK_NAME = 'Crimson Ridge Circuit';
export const TRACK_WIDTH = 132;
export const TOTAL_LAPS = 3;

// Control points of the circuit (world units, y grows downwards).
// Shape: long start straight along the bottom, a tight hairpin at the
// east end, a fast top sweep, an S-section, then a west hairpin home.
const CONTROL_POINTS = [
  { x: 620, y: 1820 },
  { x: 1500, y: 1840 },
  { x: 2350, y: 1800 },
  { x: 2860, y: 1700 },
  { x: 3060, y: 1380 },
  { x: 2920, y: 1020 },
  { x: 2560, y: 760 },
  { x: 2050, y: 580 },
  { x: 1560, y: 620 },
  { x: 1180, y: 860 },
  { x: 1330, y: 1160 },
  { x: 980, y: 1380 },
  { x: 560, y: 1240 },
  { x: 380, y: 1520 },
  { x: 460, y: 1760 },
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k++) {
      raw.push(catmullRomPoint(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative length and heading per sample.
  const samples = raw.map((p) => ({ x: p.x, y: p.y, s: 0, heading: 0, curvature: 0 }));
  const count = samples.length;
  let total = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.s = total;
    total += seg;
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    samples[i].heading = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const dHeading = wrapAngle(next.heading - prev.heading);
    const ds = Math.max(1, next.s - prev.s >= 0 ? next.s - prev.s : next.s + total - prev.s);
    samples[i].curvature = dHeading / ds;
  }
  return { samples, length: total };
}

const centreline = buildCentreline();

export function trackLength() {
  return centreline.length;
}

export function trackSamples() {
  return centreline.samples;
}

export function trackBounds() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of centreline.samples) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = TRACK_WIDTH + 320;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

// Sample at arc distance s (wraps around the loop).
export function sampleAt(s) {
  const { samples, length } = centreline;
  let d = ((s % length) + length) % length;
  // Binary search over cumulative lengths.
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const segLen = b.s > a.s ? b.s - a.s : b.s + length - a.s;
  const t = segLen > 0 ? clamp((d - a.s) / segLen, 0, 1) : 0;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: a.heading + wrapAngle(b.heading - a.heading) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    index: lo,
    s: d,
  };
}

// Nearest centreline sample to (x, y): coarse scan over every 4th sample,
// then refine locally. Returns arc distance, lateral offset and heading.
export function nearestOnTrack(x, y) {
  const { samples, length } = centreline;
  const count = samples.length;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < count; i += 4) {
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  for (let k = -6; k <= 6; k++) {
    const i = (best + k + count) % count;
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const a = samples[best];
  const b = samples[(best + 1) % count];
  const seg = distanceToSegment(x, y, a.x, a.y, b.x, b.y);
  let s = a.s + seg.t * Math.hypot(b.x - a.x, b.y - a.y);
  if (s >= length) s -= length;
  // Lateral offset: positive = left of the driving direction.
  const hx = Math.cos(a.heading);
  const hy = Math.sin(a.heading);
  const lateral = (seg.x - x) * -hy + (seg.y - y) * hx;
  return { s, distance: seg.distance, lateral, heading: a.heading, index: best };
}

// Recommended cornering speed at arc distance s: slower where the track
// bends hardest. Used by the AI and by the braking-zone hint.
export function cornerSpeedAt(s, topSpeed) {
  const ahead = sampleAt(s + 260);
  const bend = Math.abs(ahead.curvature);
  const factor = clamp(1 - bend * 620, 0.42, 1);
  return topSpeed * factor;
}

// Checkpoint gates: 8 evenly spaced gates around the lap, gate 0 being
// the start/finish line. A lap only counts after every gate is passed
// in order, so cutting a corner cannot bank a lap.
export const GATE_COUNT = 8;

export function gatePosition(gateIndex) {
  const s = (gateIndex / GATE_COUNT) * centreline.length;
  const p = sampleAt(s);
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  const half = TRACK_WIDTH / 2;
  return {
    s,
    x1: p.x - nx * half,
    y1: p.y - ny * half,
    x2: p.x + nx * half,
    y2: p.y + ny * half,
    cx: p.x,
    cy: p.y,
    heading: p.heading,
  };
}
