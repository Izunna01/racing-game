// car.js — arcade car physics shared by the player and the AI rivals.
// A car has a velocity vector; steering turns the heading, grip pulls the
// velocity back toward the heading, and hard steering at speed breaks
// grip into a drift that leaves skid marks. Off-track running caps speed.

import { angleDifference, clamp, wrapAngle } from './util.js';
import { nearestOnTrack, sampleAt, trackLength, TRACK_WIDTH } from './track.js';

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 22;

export function makeCar(options) {
  return {
    name: options.name,
    color: options.color,
    accent: options.accent || '#ffffff',
    // Handling character: higher top speed, slower through corners, etc.
    topSpeed: options.topSpeed || 640,
    acceleration: options.acceleration || 420,
    grip: options.grip || 6.5,
    turnRate: options.turnRate || 2.9,
    x: options.x || 0,
    y: options.y || 0,
    angle: options.angle || 0,
    vx: 0,
    vy: 0,
    speed: 0,
    drifting: false,
    offTrack: false,
    scrape: 0,
    distanceAlongTrack: options.distanceAlongTrack || 0,
    lateralOffset: 0,
  };
}

// Place a car on the grid: arc distance s along the track, lateral offset
// across the road, facing the track direction.
export function placeCarOnTrack(car, s, lateral) {
  const length = trackLength();
  const wrapped = ((s % length) + length) % length;
  const p = sampleAt(wrapped);
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.heading;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.distanceAlongTrack = wrapped;
  car.lateralOffset = lateral;
}

// One physics step. controls: { throttle 0..1, brake 0..1, steer -1..1 }.
export function updateCarPhysics(car, controls, dt) {
  const onTrack = nearestOnTrack(car.x, car.y);
  car.offTrack = onTrack.distance > TRACK_WIDTH / 2 + 4;
  car.distanceAlongTrack = onTrack.s;
  car.lateralOffset = onTrack.lateral;

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const rightX = -forwardY;
  const rightY = forwardX;
  const lateralSpeed = car.vx * rightX + car.vy * rightY;

  const surfaceGrip = car.offTrack ? 2.1 : car.grip;
  const topSpeed = car.offTrack ? car.topSpeed * 0.55 : car.topSpeed;

  // Steering: sharper at low speed, and weaker the faster you go.
  const speedFactor = clamp(1 - Math.abs(forwardSpeed) / (topSpeed * 1.6), 0.35, 1);
  const steerInput = clamp(controls.steer, -1, 1);
  const turning = steerInput * car.turnRate * speedFactor * (forwardSpeed >= 0 ? 1 : -1);
  car.angle = wrapAngle(car.angle + turning * dt * clamp(Math.abs(forwardSpeed) / 60, 0, 1));

  // Throttle / brake / drag along the heading.
  let newForward = forwardSpeed;
  if (controls.throttle > 0) {
    newForward += car.acceleration * controls.throttle * dt * (car.offTrack ? 0.45 : 1);
  }
  if (controls.brake > 0) {
    newForward -= (forwardSpeed > 0 ? 900 : 420) * controls.brake * dt;
  }
  // Rolling drag and the off-track rumble that bleeds speed.
  newForward -= newForward * (car.offTrack ? 0.9 : 0.22) * dt;
  newForward = clamp(newForward, -160, topSpeed);

  // Grip pulls velocity toward the heading; the leftover lateral slide
  // is the drift. Hard steering at speed keeps more slide: a drift.
  const hardTurn = Math.abs(steerInput) > 0.75 && Math.abs(forwardSpeed) > 320;
  const gripNow = hardTurn ? surfaceGrip * 0.45 : surfaceGrip;
  const newLateral = lateralSpeed * Math.exp(-gripNow * dt);
  car.drifting = hardTurn && Math.abs(newLateral) > 55;

  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const rx = -ny;
  const ry = nx;
  car.vx = nx * newForward + rx * newLateral;
  car.vy = ny * newForward + ry * newLateral;
  car.speed = Math.hypot(car.vx, car.vy);

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Refresh the track position after moving.
  const after = nearestOnTrack(car.x, car.y);
  car.distanceAlongTrack = after.s;
  car.lateralOffset = after.lateral;
  car.offTrack = after.distance > TRACK_WIDTH / 2 + 4;
  if (car.scrape > 0) car.scrape = Math.max(0, car.scrape - dt * 3);
}

// Push two overlapping cars apart and trade a little speed: a scrape.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = CAR_LENGTH * 0.82;
  if (dist >= minDist || dist === 0) return false;
  const push = (minDist - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const alongA = a.vx * nx + a.vy * ny;
  const alongB = b.vx * nx + b.vy * ny;
  const swap = (alongA - alongB) * 0.35;
  a.vx -= nx * swap;
  a.vy -= ny * swap;
  b.vx += nx * swap;
  b.vy += ny * swap;
  a.scrape = 1;
  b.scrape = 1;
  return true;
}

// Steering angle (radians) between the car's heading and a target point.
export function steerToward(car, targetX, targetY) {
  const want = Math.atan2(targetY - car.y, targetX - car.x);
  return clamp(angleDifference(car.angle, want) * 1.6, -1, 1);
}
