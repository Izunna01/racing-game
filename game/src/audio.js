// audio.js — every sound is synthesised with WebAudio: no audio files.
// An engine hum that follows speed, a filtered-noise skid, countdown
// beeps and a finish chime. Everything starts on the first user gesture.

export function makeAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    engineFilter: null,
    skidGain: null,
    skidSource: null,
    started: false,
  };

  function ensureContext() {
    if (audio.ctx) return audio.ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
    // Engine: two detuned sawtooths through a low-pass filter.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    audio.engineOsc2 = audio.ctx.createOscillator();
    audio.engineOsc2.type = 'square';
    audio.engineOsc2.frequency.value = 30;
    audio.engineFilter = audio.ctx.createBiquadFilter();
    audio.engineFilter.type = 'lowpass';
    audio.engineFilter.frequency.value = 700;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(audio.engineFilter);
    audio.engineOsc2.connect(audio.engineFilter);
    audio.engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    // Skid: looped white noise through a band-pass filter.
    const noiseLength = audio.ctx.sampleRate;
    const noiseBuffer = audio.ctx.createBuffer(1, noiseLength, audio.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    audio.skidSource = audio.ctx.createBufferSource();
    audio.skidSource.buffer = noiseBuffer;
    audio.skidSource.loop = true;
    const skidFilter = audio.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    skidFilter.Q.value = 0.8;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSource.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    audio.skidSource.start();
    return audio.ctx;
  }

  // Call from any user gesture (key, click) so the browser allows sound.
  audio.unlock = function unlockAudio() {
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    audio.started = true;
  };

  audio.setMuted = function setMuted(muted) {
    audio.muted = muted;
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
  };

  // Engine pitch and volume follow speed; called every frame.
  audio.updateEngine = function updateEngine(speed, topSpeed, racing) {
    if (!audio.ctx || audio.muted || !racing) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return;
    }
    const ratio = Math.min(1, Math.max(0, speed / topSpeed));
    const freq = 55 + ratio * 210;
    audio.engineOsc.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.05);
    audio.engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 3, audio.ctx.currentTime, 0.05);
    audio.engineFilter.frequency.setTargetAtTime(500 + ratio * 1800, audio.ctx.currentTime, 0.08);
    audio.engineGain.gain.setTargetAtTime(0.045 + ratio * 0.05, audio.ctx.currentTime, 0.08);
  };

  audio.updateSkid = function updateSkid(drifting, offTrack) {
    if (!audio.ctx || audio.muted) return;
    const level = drifting ? 0.11 : offTrack ? 0.05 : 0;
    audio.skidGain.gain.setTargetAtTime(level, audio.ctx.currentTime, 0.06);
  };

  function beep(frequency, duration, when, volume) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime + (when || 0);
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume || 0.22, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  audio.countdownBeep = function countdownBeep(final) {
    audio.unlock();
    beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, final ? 0.28 : 0.2);
  };

  audio.scrape = function scrapeSound() {
    if (!audio.ctx || audio.muted) return;
    beep(180, 0.12, 0, 0.12);
  };

  audio.lapChime = function lapChime() {
    audio.unlock();
    beep(660, 0.16, 0, 0.2);
    beep(880, 0.24, 0.12, 0.2);
  };

  audio.finishFanfare = function finishFanfare() {
    audio.unlock();
    beep(523, 0.18, 0, 0.22);
    beep(659, 0.18, 0.16, 0.22);
    beep(784, 0.18, 0.32, 0.22);
    beep(1047, 0.5, 0.48, 0.26);
  };

  return audio;
}
