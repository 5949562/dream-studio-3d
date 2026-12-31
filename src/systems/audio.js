import { state } from '../core/state.js';

let audioCtx = null;
let masterGain = null;
let lowFilter = null;
let highFilter = null;
let beatInterval = null;
let beatStep = 0;

export const mpc2DPadEls = [];

export function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AC();
  lowFilter = audioCtx.createBiquadFilter();
  lowFilter.type = 'lowshelf';
  lowFilter.frequency.value = 140;
  highFilter = audioCtx.createBiquadFilter();
  highFilter.type = 'lowpass';
  highFilter.frequency.value = 9200;
  masterGain = audioCtx.createGain();
  masterGain.gain.value = state.knobVol * 0.7;
  lowFilter.connect(highFilter);
  highFilter.connect(masterGain);
  masterGain.connect(audioCtx.destination);
  updateAudioParams();
}

export function updateAudioParams() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  masterGain.gain.setTargetAtTime(state.knobVol * state.faderLevels[5] * 0.85, now, 0.03);
  lowFilter.gain.setTargetAtTime((state.knobGain - 0.5) * 24, now, 0.03);
  highFilter.frequency.setTargetAtTime(500 + Math.pow(state.knobFilter, 2) * 17500, now, 0.03);
}

export function triggerKick(s = 1) {
  initAudio();
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.frequency.setValueAtTime(145, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
  g.gain.setValueAtTime(0.95 * state.faderLevels[0] * s, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
  osc.connect(g); g.connect(lowFilter); osc.start(t); osc.stop(t + 0.34);
  state.audioLevel = Math.min(1, state.audioLevel + 0.7);
}

export function triggerSnare(s = 1) {
  initAudio();
  const t = audioCtx.currentTime;
  const bufSize = Math.floor(audioCtx.sampleRate * 0.18);
  const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
  const n = audioCtx.createBufferSource(); n.buffer = buf;
  const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.65 * state.faderLevels[1] * s, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  n.connect(bp); bp.connect(g); g.connect(lowFilter); n.start(t);
  state.audioLevel = Math.min(1, state.audioLevel + 0.55);
}

export function triggerHat(open = false) {
  initAudio();
  const t = audioCtx.currentTime;
  const dur = open ? 0.24 : 0.06;
  const bufSize = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.3));
  const n = audioCtx.createBufferSource(); n.buffer = buf;
  const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7600;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.32 * state.faderLevels[2], t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  n.connect(hp); hp.connect(g); g.connect(lowFilter); n.start(t);
  state.audioLevel = Math.min(1, state.audioLevel + 0.25);
}

export function trigger808(freq = 55) {
  initAudio();
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 1.4, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
  g.gain.setValueAtTime(0.75 * state.faderLevels[3], t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
  osc.connect(g); g.connect(lowFilter); osc.start(t); osc.stop(t + 0.6);
  state.audioLevel = Math.min(1, state.audioLevel + 0.6);
}

export function triggerChord(freqs = [261.6, 311.1, 392.0, 466.2]) {
  initAudio();
  const t = audioCtx.currentTime;
  freqs.forEach(f => {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14 * state.faderLevels[4], t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    osc.connect(g); g.connect(lowFilter); osc.start(t); osc.stop(t + 0.88);
  });
  state.audioLevel = Math.min(1, state.audioLevel + 0.45);
}

export function flash2DMpcPad(idx) {
  const el = mpc2DPadEls[idx % 16];
  if (!el) return;
  el.classList.add('hit');
  setTimeout(() => el.classList.remove('hit'), 120);
}

export function toggleBeat(flash3DMpcPad) {
  initAudio();
  state.beatPlaying = !state.beatPlaying;
  const b1 = document.getElementById('btn-beat-toggle');
  if (state.beatPlaying) {
    b1.textContent = '⏹ 停止節拍';
    b1.classList.remove('bg-emerald-600/80', 'hover:bg-emerald-500');
    b1.classList.add('bg-rose-600/85', 'hover:bg-rose-500');
    beatStep = 0;
    beatInterval = setInterval(() => {
      const s = beatStep % 16;
      if (s === 0 || s === 7 || s === 10) { triggerKick(); flash3DMpcPad(0); flash2DMpcPad(0); }
      if (s === 4 || s === 12) { triggerSnare(); flash3DMpcPad(1); flash2DMpcPad(1); }
      if (s % 2 === 0) { triggerHat(s === 14); flash3DMpcPad(2); flash2DMpcPad(s === 14 ? 3 : 2); }
      if (s === 0) { triggerChord([220, 261.6, 329.6, 392]); flash3DMpcPad(8); flash2DMpcPad(8); }
      if (s === 8) { triggerChord([196, 246.9, 293.7, 349.2]); flash3DMpcPad(9); flash2DMpcPad(9); }
      if (s === 0 || s === 10) { trigger808(s === 0 ? 55 : 49); flash2DMpcPad(4); }
      beatStep++;
    }, 165);
  } else {
    b1.textContent = '▶ 示範節拍';
    b1.classList.remove('bg-rose-600/85', 'hover:bg-rose-500');
    b1.classList.add('bg-emerald-600/80', 'hover:bg-emerald-500');
    clearInterval(beatInterval);
  }
}
