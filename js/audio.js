// audio.js — WebAudio engine: synthesis, filter chain, bypass, WAV upload

import { fadeParam } from './utils.js';

let ctx = null;

// Nodes
let sourceSum = null;
let dryGain = null;
let wetGain = null;
let masterGain = null;
let roundFilter = null;
let padGain = null;
let noiseGain = null;
let wavGain = null;
let padLPF = null;

// Sources
let oscillators = [];
let noiseSource = null;
let wavSource = null;
let wavBuffer = null;
let userWavBuffers = []; // multiple uploaded WAVs
let currentWavIndex = 0;

const PAD_BASE_FREQ = 100;
const EXCERPT_DURATION = 12; // seconds

export function initAudio() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  // Master output
  masterGain = ctx.createGain();
  masterGain.gain.value = 0.8;
  masterGain.connect(ctx.destination);

  // Dry/wet paths
  dryGain = ctx.createGain();
  dryGain.gain.value = 0.0001; // start with processed (wet) active
  dryGain.connect(masterGain);

  wetGain = ctx.createGain();
  wetGain.gain.value = 1.0;
  wetGain.connect(masterGain);

  // Source sum
  sourceSum = ctx.createGain();
  sourceSum.gain.value = 1.0;
  sourceSum.connect(dryGain); // dry path (bypass)

  // Filter chain (default passthrough)
  roundFilter = ctx.createBiquadFilter();
  roundFilter.type = 'allpass';
  sourceSum.connect(roundFilter);
  roundFilter.connect(wetGain);

  // Pad: 3 detuned saws → padGain → padLPF → sourceSum
  padGain = ctx.createGain();
  padGain.gain.value = 1.0;
  padLPF = ctx.createBiquadFilter();
  padLPF.type = 'lowpass';
  padLPF.frequency.value = 3000;
  padLPF.Q.value = 0.5;
  padGain.connect(padLPF);
  padLPF.connect(sourceSum);

  // Noise → noiseGain → sourceSum
  noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.08;
  noiseGain.connect(sourceSum);

  // WAV → wavGain → sourceSum
  wavGain = ctx.createGain();
  wavGain.gain.value = 0.0001;
  wavGain.connect(sourceSum);

  // Create noise buffer
  createNoiseBuffer();
}

function createNoiseBuffer() {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 2; // 2 seconds
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseSource = ctx.createBufferSource();
  noiseSource.buffer = buffer;
  noiseSource.loop = true;
  noiseSource.connect(noiseGain);
}

function startPadOscillators() {
  // Stop existing
  oscillators.forEach(o => { try { o.stop(); } catch (e) {} });
  oscillators = [];

  const detunes = [0, 5, -5]; // cents-like via freq offset
  const freqs = [PAD_BASE_FREQ, PAD_BASE_FREQ * 1.005, PAD_BASE_FREQ * 0.995];

  freqs.forEach(freq => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(padGain);
    osc.start();
    oscillators.push(osc);
  });
}

export async function resumeAudio() {
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
}

export function startRound(filterConfig) {
  // Configure the filter for this round
  roundFilter.type = filterConfig.type;
  roundFilter.frequency.value = filterConfig.frequency || 1000;
  if (filterConfig.Q != null) {
    roundFilter.Q.value = filterConfig.Q;
  }
  if (filterConfig.gain != null) {
    roundFilter.gain.value = filterConfig.gain;
  }

  // Reset bypass to processed (wet)
  dryGain.gain.value = 0.0001;
  wetGain.gain.value = 1.0;

  // Determine source: WAV or synth
  const hasWav = userWavBuffers.length > 0;

  if (hasWav) {
    // Use WAV source
    fadeParam(padGain.gain, 0.0001, 0.02, ctx);
    fadeParam(noiseGain.gain, 0.0001, 0.02, ctx);
    fadeParam(wavGain.gain, 1.0, 0.02, ctx);

    // Stop previous WAV source
    if (wavSource) {
      try { wavSource.stop(); } catch (e) {}
    }

    // Cycle through uploaded WAVs
    const buffer = userWavBuffers[currentWavIndex % userWavBuffers.length];
    currentWavIndex++;

    wavSource = ctx.createBufferSource();
    wavSource.buffer = buffer;
    // Loop if short, or just play first 12s
    if (buffer.duration < EXCERPT_DURATION) {
      wavSource.loop = true;
    }
    wavSource.connect(wavGain);
    wavSource.start();
    if (buffer.duration >= EXCERPT_DURATION) {
      // Will be stopped by stopRound
    }
  } else {
    // Use synth sources
    fadeParam(padGain.gain, 1.0, 0.02, ctx);
    fadeParam(noiseGain.gain, 0.08, 0.02, ctx);
    fadeParam(wavGain.gain, 0.0001, 0.02, ctx);

    startPadOscillators();
    // Re-create and start noise
    if (noiseSource) {
      try { noiseSource.stop(); } catch (e) {}
    }
    createNoiseBuffer();
    noiseSource.start();
  }

  // Fade master in
  fadeParam(masterGain.gain, 0.8, 0.05, ctx);
}

export function stopRound() {
  // Fade master out
  fadeParam(masterGain.gain, 0.0001, 0.1, ctx);

  // Stop sources after fade
  setTimeout(() => {
    oscillators.forEach(o => { try { o.stop(); } catch (e) {} });
    oscillators = [];
    if (noiseSource) {
      try { noiseSource.stop(); } catch (e) {}
      noiseSource = null;
    }
    if (wavSource) {
      try { wavSource.stop(); } catch (e) {}
      wavSource = null;
    }
  }, 150);
}

export function setBypass(active) {
  if (!ctx) return;
  if (active) {
    // Dry signal
    fadeParam(wetGain.gain, 0.0001, 0.02, ctx);
    fadeParam(dryGain.gain, 1.0, 0.02, ctx);
  } else {
    // Processed signal
    fadeParam(dryGain.gain, 0.0001, 0.02, ctx);
    fadeParam(wetGain.gain, 1.0, 0.02, ctx);
  }
}

export async function loadUserWavFiles(files) {
  userWavBuffers = [];
  currentWavIndex = 0;
  for (const file of files) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      userWavBuffers.push(audioBuffer);
    } catch (e) {
      console.warn(`Could not decode ${file.name}:`, e);
    }
  }
  return userWavBuffers.length;
}

export function clearUserWav() {
  userWavBuffers = [];
  currentWavIndex = 0;
}

export function hasUserWav() {
  return userWavBuffers.length > 0;
}

export function getContext() {
  return ctx;
}
