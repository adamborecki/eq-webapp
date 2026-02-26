// rounds.js — Round generator: picks filter, distractors, answer slots

import { pick, shuffle } from './utils.js';

// Filter pools by difficulty
const SIMPLE_FILTERS = [
  { type: 'lowpass',  freq: 800,  gain: null, Q: 0.7,  label: 'Low-pass Filter',     mnemonic: null, curveId: 'lp' },
  { type: 'highpass', freq: 800,  gain: null, Q: 0.7,  label: 'High-pass Filter',    mnemonic: null, curveId: 'hp' },
  { type: 'peaking',  freq: 250,  gain: 12,   Q: 1.5,  label: 'Bell Boost — 250 Hz', mnemonic: 'Oo', curveId: 'bell' },
  { type: 'peaking',  freq: 4000, gain: 12,   Q: 1.5,  label: 'Bell Boost — 4 kHz',  mnemonic: 'Ee', curveId: 'bell' },
];

const ADVANCED_FILTERS = [
  ...SIMPLE_FILTERS,
  { type: 'bandpass',  freq: 1000, gain: null, Q: 2.0,  label: 'Band-pass Filter',       mnemonic: null, curveId: 'bp' },
  { type: 'lowshelf',  freq: 300,  gain: 12,   Q: null, label: 'Low Shelf Boost',        mnemonic: null, curveId: 'ls-boost' },
  { type: 'lowshelf',  freq: 300,  gain: -12,  Q: null, label: 'Low Shelf Cut',          mnemonic: null, curveId: 'ls-cut' },
  { type: 'highshelf', freq: 3000, gain: 12,   Q: null, label: 'High Shelf Boost',       mnemonic: null, curveId: 'hs-boost' },
  { type: 'highshelf', freq: 3000, gain: -12,  Q: null, label: 'High Shelf Cut',         mnemonic: null, curveId: 'hs-cut' },
  { type: 'peaking',   freq: 500,  gain: 12,   Q: 1.5,  label: 'Bell Boost — 500 Hz',   mnemonic: 'O',  curveId: 'bell' },
  { type: 'peaking',   freq: 1000, gain: 12,   Q: 1.5,  label: 'Bell Boost — 1 kHz',    mnemonic: 'Ah', curveId: 'bell' },
  { type: 'peaking',   freq: 2000, gain: 12,   Q: 1.5,  label: 'Bell Boost — 2 kHz',    mnemonic: 'A',  curveId: 'bell' },
  { type: 'peaking',   freq: 250,  gain: -12,  Q: 1.5,  label: 'Bell Cut — 250 Hz',     mnemonic: 'Oo', curveId: 'bell-cut' },
  { type: 'peaking',   freq: 500,  gain: -12,  Q: 1.5,  label: 'Bell Cut — 500 Hz',     mnemonic: 'O',  curveId: 'bell-cut' },
  { type: 'peaking',   freq: 1000, gain: -12,  Q: 1.5,  label: 'Bell Cut — 1 kHz',      mnemonic: 'Ah', curveId: 'bell-cut' },
  { type: 'peaking',   freq: 2000, gain: -12,  Q: 1.5,  label: 'Bell Cut — 2 kHz',      mnemonic: 'A',  curveId: 'bell-cut' },
  { type: 'peaking',   freq: 4000, gain: -12,  Q: 1.5,  label: 'Bell Cut — 4 kHz',      mnemonic: 'Ee', curveId: 'bell-cut' },
];

function getPool(difficulty) {
  return difficulty === 'advanced' ? ADVANCED_FILTERS : SIMPLE_FILTERS;
}

/**
 * Generate round data.
 * Returns { correctSlot, choices, activeFilter }
 * - choices: array of 3, each { type, freq, gain, Q, label, mnemonic, curveId }
 * - activeFilter: the filter config to apply to audio
 * - correctSlot: 0, 1, or 2
 */
export function generateRound(difficulty, roundIndex, previousRounds) {
  const pool = getPool(difficulty);

  // Pick correct answer, avoiding repeat of last round's correct
  let candidates = [...pool];
  if (previousRounds.length > 0) {
    const lastCorrect = previousRounds[previousRounds.length - 1];
    candidates = candidates.filter(f => f.label !== lastCorrect.label);
    if (candidates.length < 3) candidates = [...pool]; // fallback
  }
  const correct = pick(candidates);

  // Pick 2 distractors — different labels from correct
  const distractorPool = pool.filter(f => f.label !== correct.label);
  const shuffled = shuffle([...distractorPool]);

  // Try to pick distractors with different types for variety
  const distractors = [];
  const usedTypes = new Set([correct.type + (correct.gain || '')]);

  for (const f of shuffled) {
    if (distractors.length >= 2) break;
    const key = f.type + (f.gain || '');
    if (!usedTypes.has(key)) {
      distractors.push(f);
      usedTypes.add(key);
    }
  }
  // Fill remaining if we couldn't find different types
  for (const f of shuffled) {
    if (distractors.length >= 2) break;
    if (!distractors.includes(f)) {
      distractors.push(f);
    }
  }

  // Assign to 3 slots randomly
  const choices = shuffle([correct, distractors[0], distractors[1]]);
  const correctSlot = choices.indexOf(correct);

  return {
    correctSlot,
    choices,
    activeFilter: {
      type: correct.type,
      frequency: correct.freq,
      gain: correct.gain,
      Q: correct.Q,
    },
  };
}
