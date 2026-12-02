// race.js — the race itself: countdown, lap counting through the
// checkpoint gates, positions, best laps and finish times. Pure logic:
// no canvas, no DOM, safe to import from Node tests.

import { GATE_COUNT, trackLength } from './track.js';
import { formatRaceTime } from './util.js';

export const RACE_PHASES = ['title', 'countdown', 'racing', 'paused', 'finished'];

export function makeRacer(car, isPlayer) {
  return {
    car,
    isPlayer: !!isPlayer,
    lap: 1,
    nextGate: 1,
    gatesPassed: 0,
    totalProgress: 0,
    lapStartTime: 0,
    bestLap: null,
    lastLap: null,
    lapTimes: [],
    finishTime: null,
    finished: false,
    wrongWay: false,
    position: isPlayer ? 4 : 1,
  };
}

export function makeRace(racers) {
  return {
    phase: 'title',
    racers,
    raceTime: 0,
    countdownTime: 0,
    countdownStep: 3,
    message: '',
    messageTime: 0,
    trackLength: trackLength(),
  };
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdownTime = 0;
  race.countdownStep = 3;
  race.raceTime = 0;
  for (const racer of race.racers) {
    racer.lap = 1;
    racer.nextGate = 1;
    racer.gatesPassed = 0;
    racer.totalProgress = racer.car.distanceAlongTrack;
    racer.lapStartTime = 0;
    racer.bestLap = null;
    racer.lastLap = null;
    racer.lapTimes = [];
    racer.finishTime = null;
    racer.finished = false;
    racer.wrongWay = false;
  }
  race.message = '';
  race.messageTime = 0;
}

export function beginRacing(race) {
  race.phase = 'racing';
  race.raceTime = 0;
  for (const racer of race.racers) racer.lapStartTime = 0;
}

export function showMessage(race, text, seconds) {
  race.message = text;
  race.messageTime = seconds || 2;
}

// Advance lap/checkpoint logic for one racer after it moved.
// Returns 'lap' when a lap completes, 'finish' when the race is done.
export function updateRacerProgress(race, racer, dt) {
  if (racer.finished) return null;
  const car = racer.car;
  const length = race.trackLength;

  // Gate passing: the next gate's arc position, crossed between the
  // previous and current sample positions (handles the wrap).
  const prevS = racer.lastS === undefined ? car.distanceAlongTrack : racer.lastS;
  const gateS = (racer.nextGate / GATE_COUNT) * length;
  if (crossedArc(prevS, car.distanceAlongTrack, gateS, length)) {
    racer.nextGate = (racer.nextGate + 1) % GATE_COUNT;
    racer.gatesPassed += 1;
  }
  racer.lastS = car.distanceAlongTrack;

  // Total progress for positions: laps completed plus distance this lap.
  const lapBase = (racer.lap - 1) * length;
  racer.totalProgress = lapBase + car.distanceAlongTrack;

  // Wrong way: the car is moving backwards along the track.
  const moved = car.distanceAlongTrack - prevS;
  const wrappedMoved = moved > length / 2 ? moved - length : moved < -length / 2 ? moved + length : moved;
  racer.wrongWay = wrappedMoved < -1.5 && car.speed > 40;

  // Start/finish crossing with every gate passed banks the lap: gates
  // 1..7 sit between the starts, so 7 passed gates is a full lap.
  const startS = 0;
  if (crossedArc(prevS, car.distanceAlongTrack, startS, length) && racer.gatesPassed >= GATE_COUNT - 1) {
    const lapTime = race.raceTime - racer.lapStartTime;
    racer.lapTimes.push(lapTime);
    racer.lastLap = lapTime;
    if (racer.bestLap === null || lapTime < racer.bestLap) racer.bestLap = lapTime;
    racer.gatesPassed = 0;
    racer.nextGate = 1;
    racer.lap += 1;
    racer.lapStartTime = race.raceTime;
    if (racer.lap > 3) {
      racer.finished = true;
      racer.finishTime = race.raceTime;
      return 'finish';
    }
    return 'lap';
  }
  return null;
}

// True when moving from prevS to curS (forward) passes targetS on a loop.
export function crossedArc(prevS, curS, targetS, length) {
  const moved = curS - prevS;
  const forward = moved > length / 2 ? moved - length : moved < -length / 2 ? moved + length : moved;
  if (forward <= 0) return false;
  if (prevS <= targetS && curS >= targetS) return true;
  // Wrap case: prev near the end, cur near the start, target at 0.
  if (prevS > curS && (targetS >= prevS || targetS <= curS)) return true;
  return false;
}

export function updatePositions(race) {
  const order = [...race.racers].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.totalProgress - a.totalProgress;
  });
  order.forEach((racer, i) => {
    racer.position = i + 1;
  });
  return order;
}

export function playerRacer(race) {
  return race.racers.find((r) => r.isPlayer);
}

export function resultsTable(race) {
  const order = updatePositions(race);
  return order.map((racer) => ({
    name: racer.car.name,
    color: racer.car.color,
    position: racer.position,
    isPlayer: racer.isPlayer,
    finishTime: racer.finishTime,
    finishText: racer.finishTime === null ? '—' : formatRaceTime(racer.finishTime),
    bestLap: racer.bestLap,
    bestLapText: racer.bestLap === null ? '—' : formatRaceTime(racer.bestLap),
    laps: Math.min(racer.lap, 3),
  }));
}

export { formatRaceTime };
