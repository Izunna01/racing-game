// main.js — Sunset Ridge GP: bootstrap, the game loop and the race state
// machine (title -> countdown -> racing -> paused -> finished). Wires
// track, cars, rivals, race logic, input, audio, rendering and the HUD.

import { makeCar, placeCarOnTrack, updateCarPhysics, collideCars } from './car.js';
import { driveRival, RIVAL_DEFS } from './rivals.js';
import { GATE_COUNT, TOTAL_LAPS, TRACK_NAME, trackLength } from './track.js';
import {
  beginRacing,
  makeRace,
  makeRacer,
  playerRacer,
  showMessage,
  startCountdown,
  updatePositions,
  updateRacerProgress,
} from './race.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeRenderer } from './render.js';
import {
  drawCountdown,
  drawHud,
  drawPause,
  drawResults,
  drawTitle,
  titleLayout,
  VIEW_H,
  VIEW_W,
} from './hud.js';
import { applyShotPreset, autopilotControls, readShotParams, resetToGrid } from './shots.js';

export const GAME_NAME = 'Sunset Ridge GP';
export const KMH_PER_PX = 0.34;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();
const renderer = makeRenderer(canvas);

const playerCar = makeCar({
  name: 'Comet',
  color: '#ff7a1a',
  accent: '#ffd166',
  topSpeed: 640,
  acceleration: 430,
  grip: 6.6,
  turnRate: 2.95,
});
const rivalCars = RIVAL_DEFS.map((def) => makeCar(def));
const racers = [
  makeRacer(playerCar, true),
  ...rivalCars.map((car) => makeRacer(car, false)),
];
const player = racers[0];
const rivals = racers.slice(1);
const race = makeRace(racers);

const game = { player, rivals, race, renderer, canvas };
window.__game = game;

let showHow = false;
let lastTime = 0;
let pausedPhase = 'racing';

resetToGrid(game);

function speedKmh(car) {
  return Math.abs(car.speed) * KMH_PER_PX;
}

function startRace() {
  audio.unlock();
  resetToGrid(game);
  startCountdown(race);
  audio.countdownBeep(false);
}

function finishRace() {
  race.phase = 'finished';
  audio.finishFanfare();
  audio.updateEngine(0, 1, false);
  // Rivals that have not finished get a projected time from their pace:
  // remaining distance at their recent average speed.
  for (const racer of racers) {
    if (racer.finished) continue;
    const remaining = (TOTAL_LAPS - racer.lap) * race.trackLength + (race.trackLength - racer.car.distanceAlongTrack);
    const avgSpeed = Math.max(240, racer.car.speed * 0.9 + 180);
    racer.finishTime = race.raceTime + remaining / avgSpeed;
    racer.finished = true;
  }
  updatePositions(race);
}

function updateCountdown(dt) {
  race.countdownTime += dt;
  const step = 3 - Math.floor(race.countdownTime);
  if (step !== race.countdownStep) {
    race.countdownStep = step;
    if (step > 0) audio.countdownBeep(false);
    else {
      audio.countdownBeep(true);
      beginRacing(race);
      showMessage(race, 'GO!', 1);
    }
  }
}

function updateRacing(dt) {
  race.raceTime += dt;
  if (race.messageTime > 0) race.messageTime -= dt;

  // Player controls (or the autopilot when ?autodrive=1 or a shot runs).
  const shotMode = game.shotMode;
  const controls = shotMode || game.autodrive ? autopilotControls(game, dt) : input.poll();
  updateCarPhysics(playerCar, controls, dt);
  if (playerCar.drifting) {
    const rear = rearWheelPoints(playerCar);
    renderer.addSkidMark(rear.left.x, rear.left.y, rear.left.px, rear.left.py);
    renderer.addSkidMark(rear.right.x, rear.right.y, rear.right.px, rear.right.py);
  }
  if (playerCar.offTrack && Math.abs(playerCar.speed) > 120) {
    renderer.addDust(playerCar.x, playerCar.y);
  }

  // Rivals chase the racing line.
  for (let i = 0; i < rivals.length; i++) {
    const racer = rivals[i];
    const def = RIVAL_DEFS[i];
    const rivalControls = driveRival(racer.car, def, player.totalProgress, dt);
    updateCarPhysics(racer.car, rivalControls, dt);
  }

  // Car-to-car contact: sparks only when a scrape starts, not every
  // frame the cars stay in touch.
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const wasScraping = racers[i].car.scrape > 0 || racers[j].car.scrape > 0;
      if (collideCars(racers[i].car, racers[j].car) && !wasScraping) {
        renderer.addSparks((racers[i].car.x + racers[j].car.x) / 2, (racers[i].car.y + racers[j].car.y) / 2, 6);
        renderer.shake = Math.max(renderer.shake, 0.5);
        audio.scrape();
      }
    }
  }

  // Laps, gates, positions.
  for (const racer of racers) {
    const event = updateRacerProgress(race, racer, dt);
    if (event === 'lap' && racer.isPlayer) {
      audio.lapChime();
      if (racer.lap === TOTAL_LAPS) showMessage(race, 'FINAL LAP', 2.5);
      else showMessage(race, `LAP ${racer.lap}/3`, 2);
    }
    if (event === 'finish' && racer.isPlayer) {
      finishRace();
      return;
    }
  }
  updatePositions(race);

  // Engine and skid audio follow the player.
  audio.updateEngine(playerCar.speed, playerCar.topSpeed, true);
  audio.updateSkid(playerCar.drifting, playerCar.offTrack);
  if (playerCar.offTrack && Math.abs(playerCar.speed) > 200) renderer.shake = Math.max(renderer.shake, 0.25);
}

function rearWheelPoints(car) {
  const rearX = car.x - Math.cos(car.angle) * 14;
  const rearY = car.y - Math.sin(car.angle) * 14;
  const nx = -Math.sin(car.angle);
  const ny = Math.cos(car.angle);
  const px = car.x - Math.cos(car.angle) * 20;
  const py = car.y - Math.sin(car.angle) * 20;
  return {
    left: { x: rearX + nx * 9, y: rearY + ny * 9, px: px + nx * 9, py: py + ny * 9 },
    right: { x: rearX - nx * 9, y: rearY - ny * 9, px: px - nx * 9, py: py - ny * 9 },
  };
}

function handleMenus() {
  if (input.wasPressed('mute')) audio.setMuted(!audio.muted);
  if (race.phase === 'title') {
    const layout = titleLayout();
    if (input.wasPressed('confirm') || input.clickedInside(layout.startButton)) {
      audio.unlock();
      startRace();
    } else if (input.clickedInside(layout.howButton)) {
      showHow = !showHow;
    }
    return;
  }
  if (race.phase === 'countdown') {
    if (input.wasPressed('restart')) startRace();
    return;
  }
  if (race.phase === 'racing') {
    if (input.wasPressed('pause')) {
      pausedPhase = 'racing';
      race.phase = 'paused';
      audio.updateEngine(0, 1, false);
    } else if (input.wasPressed('restart')) {
      startRace();
    }
    return;
  }
  if (race.phase === 'paused') {
    if (input.wasPressed('pause')) race.phase = pausedPhase;
    else if (input.wasPressed('restart')) startRace();
    return;
  }
  if (race.phase === 'finished') {
    if (input.wasPressed('confirm') || input.wasPressed('restart')) startRace();
  }
}

function handlePauseButtons() {
  if (race.phase !== 'paused') return;
  const buttons = drawPauseButtonsState();
  if (input.clickedInside(buttons.resumeButton)) race.phase = pausedPhase;
  if (input.clickedInside(buttons.restartButton)) startRace();
}

let pauseButtons = null;
function drawPauseButtonsState() {
  return pauseButtons;
}

function frame(timestamp) {
  const dt = Math.min(0.05, lastTime === 0 ? 0.016 : (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  handleMenus();
  if (race.phase === 'countdown') updateCountdown(dt);
  else if (race.phase === 'racing' && !game.freezeShot) updateRacing(dt);
  renderer.updateEffects(dt);

  // Draw.
  if (race.phase === 'finished') {
    renderer.drawWorld(racers, playerCar, VIEW_W, VIEW_H, dt);
    pauseButtons = null;
    const resultsButtons = drawResults(ctx, race, input);
    if (input.clickedInside(resultsButtons.againButton)) startRace();
  } else if (race.phase === 'paused') {
    renderer.drawWorld(racers, playerCar, VIEW_W, VIEW_H, dt);
    pauseButtons = drawPause(ctx, input);
    handlePauseButtons();
  } else {
    renderer.drawWorld(racers, playerCar, VIEW_W, VIEW_H, dt);
    if (race.phase === 'title') {
      drawTitle(ctx, input, showHow);
    } else {
      drawHud(ctx, race, player, speedKmh(playerCar));
      if (race.phase === 'countdown') drawCountdown(ctx, Math.max(0, race.countdownStep));
    }
  }

  input.endFrame();
  requestAnimationFrame(frame);
}

// Shot staging: ?shot=title|race|drift|results runs the game straight
// into that scene (with the autopilot driving, so it stays alive).
const params = readShotParams();
game.autodrive = params.autodrive;
game.shotMode = params.shot !== '';
if (params.shot) {
  applyShotPreset(game, params.shot);
  if (params.shot === 'race' || params.shot === 'drift') game.autodrive = true;
}

// Debug hook for headless play-tests: window.__game exposes the state.
requestAnimationFrame(frame);

export { TRACK_NAME, GATE_COUNT };
