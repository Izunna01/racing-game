// rivals.js — the AI drivers. Each rival chases a look-ahead point on the
// centreline, brakes for the corner ahead, and runs its own pace and
// handling so the field stays close for a whole race. A little
// rubber-banding keeps a rival from vanishing up the road or falling
// a lap behind: it gains a touch when behind the player, loses a touch
// when far ahead.

import { clamp } from './util.js';
import { cornerSpeedAt, sampleAt, trackLength } from './track.js';
import { steerToward } from './car.js';

export const RIVAL_DEFS = [
  { name: 'Vex', color: '#19c2b8', accent: '#0b6e68', topSpeed: 632, acceleration: 415, grip: 6.7, turnRate: 2.85, pace: 1.0, lane: 20 },
  { name: 'Blitz', color: '#8b5cf6', accent: '#4c2a9e', topSpeed: 648, acceleration: 398, grip: 6.2, turnRate: 2.7, pace: 0.985, lane: -42 },
  { name: 'Nova', color: '#84cc16', accent: '#4d7c0f', topSpeed: 618, acceleration: 432, grip: 7.1, turnRate: 3.05, pace: 0.995, lane: 46 },
];

// Rubber-band: rivals near the player's pace, never processional.
function rubberBandFactor(rivalProgress, playerProgress, length) {
  const gap = rivalProgress - playerProgress;
  if (gap < -length * 0.06) return 1.045;
  if (gap < -length * 0.02) return 1.02;
  if (gap > length * 0.06) return 0.96;
  if (gap > length * 0.02) return 0.98;
  return 1;
}

// Controls for one rival this step: { throttle, brake, steer }.
export function driveRival(car, def, playerProgress, dt) {
  const length = trackLength();
  const s = car.distanceAlongTrack;
  const speed = car.speed;

  // Look ahead further the faster we go, and aim at a point a touch
  // inside the corner: the racing line cuts the apex. Each rival holds
  // its own lane across the road so the field spreads out instead of
  // stacking on the centreline.
  const lookAhead = clamp(90 + speed * 0.42, 90, 420);
  const target = sampleAt(s + lookAhead);
  const lane = def.lane || 0;
  const laneX = target.x - Math.sin(target.heading) * lane;
  const laneY = target.y + Math.cos(target.heading) * lane;
  const steer = steerToward(car, laneX, laneY);

  // Corner speed from the bend ahead, scaled by this rival's pace and
  // the rubber band against the player.
  const want = cornerSpeedAt(s, def.topSpeed) * def.pace * rubberBandFactor(car.distanceAlongTrack, playerProgress, length);
  let throttle = 0;
  let brake = 0;
  if (speed < want) throttle = 1;
  else if (speed > want + 26) brake = 1;
  else throttle = 0.25;

  // Nudge off the centreline a little per rival so they do not stack.
  void dt;
  return { throttle, brake, steer };
}

// Where a rival should sit on the grid: staggered rows behind the line.
export function gridSlot(index) {
  // index 0 is the player (pole). Rivals fill rows behind, alternating sides.
  const row = Math.floor((index + 1) / 2);
  const side = index % 2 === 0 ? -1 : 1;
  return { s: -row * 95, lateral: side * 30 };
}
