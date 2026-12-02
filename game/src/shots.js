// shots.js — deterministic staging for screenshots and play-testing.
// A `shot` query parameter puts the game into a fixed, readable scene:
//   ?shot=title   — title screen over the starting grid
//   ?shot=race    — mid-race on lap 2, player 2nd, rivals alongside
//   ?shot=drift   — player drifting through the east hairpin
//   ?shot=results — the results screen after a finished race
// ?autodrive=1 hands the player's car to the same AI that drives the
// rivals, so a whole race can be simulated headlessly.

import { placeCarOnTrack } from './car.js';
import { driveRival } from './rivals.js';
import { beginRacing, showMessage, startCountdown, updatePositions } from './race.js';
import { sampleAt, trackLength } from './track.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot') || '',
    autodrive: params.get('autodrive') === '1',
  };
}

// Put all four cars on the grid in race order, ready for a countdown.
export function resetToGrid(game) {
  const length = trackLength();
  placeCarOnTrack(game.player.car, length - 40, -28);
  const slots = [
    { s: length - 40, lateral: 28 },
    { s: length - 135, lateral: -28 },
    { s: length - 135, lateral: 28 },
  ];
  game.rivals.forEach((racer, i) => {
    placeCarOnTrack(racer.car, slots[i].s, slots[i].lateral);
  });
  for (const racer of game.race.racers) {
    racer.lap = 1;
    racer.nextGate = 1;
    racer.gatesPassed = 0;
    racer.lastS = racer.car.distanceAlongTrack;
    racer.totalProgress = racer.car.distanceAlongTrack;
    racer.finishTime = null;
    racer.finished = false;
    racer.bestLap = null;
    racer.lastLap = null;
    racer.lapTimes = [];
  }
  game.race.raceTime = 0;
  game.race.message = '';
  game.race.messageTime = 0;
  game.freezeShot = false;
  game.renderer.skidMarks.length = 0;
  game.renderer.particles.length = 0;
  game.renderer.cameraX = game.player.car.x;
  game.renderer.cameraY = game.player.car.y;
}

// Seed a few skid marks through a corner so the drift shot reads.
function seedSkidMarks(game, sCentre, count) {
  for (let i = 0; i < count; i++) {
    const s = sCentre - i * 14;
    const p = sampleAt(s);
    const nx = -Math.sin(p.heading);
    const ny = Math.cos(p.heading);
    const off = -18 + (i % 2) * 36;
    const x = p.x + nx * off;
    const y = p.y + ny * off;
    const ahead = sampleAt(s + 14);
    const ax = ahead.x + nx * off;
    const ay = ahead.y + ny * off;
    game.renderer.addSkidMark(x, y, ax, ay);
    game.renderer.skidMarks[game.renderer.skidMarks.length - 1].life = 1;
  }
}

export function applyShotPreset(game, shot) {
  const length = trackLength();
  const race = game.race;
  if (shot === 'title') {
    resetToGrid(game);
    race.phase = 'title';
    return;
  }
  if (shot === 'race') {
    resetToGrid(game);
    // Lap 2, on the long start straight, player 2nd behind Vex.
    const base = length * 0.98;
    placeCarOnTrack(game.player.car, base - 120, -14);
    placeCarOnTrack(game.rivals[0].car, base + 55, 18);
    placeCarOnTrack(game.rivals[1].car, base - 40, -30);
    placeCarOnTrack(game.rivals[2].car, base - 190, 24);
    game.player.car.speed = 580;
    game.player.car.vx = Math.cos(game.player.car.angle) * 580;
    game.player.car.vy = Math.sin(game.player.car.angle) * 580;
    game.rivals[0].car.speed = 560;
    // Freeze the staged battle: the autopilot would close the gaps and
    // the cars would trade paint before the screenshot.
    game.freezeShot = true;
    race.phase = 'racing';
    race.raceTime = 74.213;
    game.player.lap = 2;
    game.player.lapStartTime = 38.4;
    game.player.bestLap = 35.812;
    game.player.lastLap = 35.812;
    game.player.nextGate = 2;
    game.player.gatesPassed = 1;
    game.rivals[0].lap = 2;
    game.rivals[1].lap = 2;
    game.rivals[2].lap = 2;
    game.rivals[0].totalProgress = length + base + 55;
    game.player.totalProgress = length + base - 120;
    game.rivals[1].totalProgress = length + base - 40;
    game.rivals[2].totalProgress = length + base - 190;
    for (const racer of race.racers) racer.lastS = racer.car.distanceAlongTrack;
    updatePositions(race);
    showMessage(race, 'LAP 2/3', 2.5);
    return;
  }
  if (shot === 'drift') {
    resetToGrid(game);
    // East hairpin (around 38% of the lap): player sliding through it.
    const hairpin = length * 0.38;
    placeCarOnTrack(game.player.car, hairpin, 26);
    game.player.car.angle += 0.7;
    game.player.car.speed = 430;
    game.player.car.drifting = true;
    game.player.car.vx = Math.cos(game.player.car.angle - 0.4) * 430;
    game.player.car.vy = Math.sin(game.player.car.angle - 0.4) * 430;
    placeCarOnTrack(game.rivals[0].car, hairpin - 60, -24);
    placeCarOnTrack(game.rivals[1].car, hairpin + 120, 10);
    placeCarOnTrack(game.rivals[2].car, hairpin - 260, 26);
    seedSkidMarks(game, hairpin - 40, 26);
    // Freeze the staged drift: the autopilot would straighten the car
    // out before the screenshot, so this scene renders exactly as set.
    game.freezeShot = true;
    race.phase = 'racing';
    race.raceTime = 52.486;
    game.player.lap = 1;
    game.player.lapStartTime = 0;
    game.player.bestLap = null;
    game.player.nextGate = 3;
    game.player.gatesPassed = 2;
    game.rivals[0].lap = 1;
    game.rivals[1].lap = 1;
    game.rivals[2].lap = 1;
    game.player.totalProgress = hairpin;
    game.rivals[0].totalProgress = hairpin - 60;
    game.rivals[1].totalProgress = hairpin + 120;
    game.rivals[2].totalProgress = hairpin - 260;
    for (const racer of race.racers) racer.lastS = racer.car.distanceAlongTrack;
    updatePositions(race);
    return;
  }
  if (shot === 'results') {
    resetToGrid(game);
    race.phase = 'finished';
    race.raceTime = 112.438;
    const finishTimes = [112.438, 113.902, 115.617, 118.204];
    const order = [game.player, game.rivals[0], game.rivals[1], game.rivals[2]];
    order.forEach((racer, i) => {
      racer.finishTime = finishTimes[i];
      racer.finished = true;
      racer.bestLap = [36.204, 37.118, 36.902, 38.431][i];
      racer.lap = 3;
      racer.position = i + 1;
    });
    return;
  }
}

// Autopilot: drive the player's car with the rival AI (used by
// ?autodrive=1 headless play-tests). Returns rival-style controls.
export function autopilotControls(game, dt) {
  const def = { topSpeed: 640, acceleration: 420, grip: 6.5, turnRate: 2.9, pace: 1.0, lane: -14 };
  const playerProgress = game.player.totalProgress;
  return driveRival(game.player.car, def, playerProgress, dt);
}

export { beginRacing, startCountdown };
