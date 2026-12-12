// Desert Mirage — sounds made only with WebAudio oscillators.
// No audio files, no network: each effect is a short pitched sweep.
let audioContext = null;
let soundEnabled = true;

export function setSoundEnabled(enabled) {
  soundEnabled = enabled;
}

export function isSoundEnabled() {
  return soundEnabled;
}

function getContext() {
  if (audioContext) return audioContext;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  audioContext = new AudioCtx();
  return audioContext;
}

function tone(freqFrom, freqTo, durationMs, type, gainValue, delayMs) {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const start = ctx.currentTime + (delayMs || 0) / 1000;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freqFrom, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + durationMs / 1000);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + durationMs / 1000 + 0.05);
}

export function playSound(eventName) {
  if (eventName === 'step') tone(220, 180, 70, 'triangle', 0.08, 0);
  else if (eventName === 'quicksand') tone(160, 60, 260, 'sawtooth', 0.07, 0);
  else if (eventName === 'scarab') {
    tone(660, 660, 90, 'sine', 0.12, 0);
    tone(880, 880, 120, 'sine', 0.12, 90);
    tone(1320, 1320, 160, 'sine', 0.1, 200);
  } else if (eventName === 'oasis') {
    tone(520, 980, 220, 'sine', 0.1, 0);
    tone(780, 1180, 220, 'sine', 0.08, 110);
  } else if (eventName === 'shift') tone(90, 55, 420, 'sawtooth', 0.09, 0);
  else if (eventName === 'bump') tone(120, 90, 90, 'square', 0.06, 0);
  else if (eventName === 'sealed') tone(300, 210, 180, 'square', 0.07, 0);
  else if (eventName === 'dry') tone(320, 70, 500, 'sawtooth', 0.1, 0);
  else if (eventName === 'win') {
    tone(523, 523, 140, 'triangle', 0.13, 0);
    tone(659, 659, 140, 'triangle', 0.13, 140);
    tone(784, 784, 140, 'triangle', 0.13, 280);
    tone(1046, 1046, 320, 'triangle', 0.13, 420);
  } else if (eventName === 'hint') tone(740, 940, 130, 'sine', 0.09, 0);
}

export function unlockAudio() {
  getContext();
}
