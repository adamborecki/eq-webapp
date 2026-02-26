// main.js — Bootstrap: wires all modules together

import { store, resetStore, transition, on, emit, getState, States } from './state.js';
import { initAudio, resumeAudio, startRound, stopRound, setBypass, loadUserWavFiles, clearUserWav, hasUserWav } from './audio.js';
import { initInput, enableInput, disableInput } from './input.js';
import { initUI } from './ui.js';
import { generateRound } from './rounds.js';
import { scoreAnswer, updatePlayerStats } from './scoring.js';
import { wait } from './utils.js';

// --- Init ---
initAudio();
initUI();
initInput();

// --- Round lifecycle ---
let roundTimerId = null;
const previousRounds = [];

on('state:round-starting', async () => {
  const roundData = generateRound(store.difficulty, store.currentRound, previousRounds);
  store.roundData = roundData;
  store.bypassActive = false;

  // Reset players for this round
  store.players.forEach(p => {
    p.answeredThisRound = false;
    p.selectedSlot = -1;
  });

  await wait(400);
  transition(States.ROUND_ACTIVE);
});

on('state:round-active', () => {
  enableInput();
  store.roundStartTime = performance.now();
  startRound(store.roundData.activeFilter);

  // 15-second timer
  roundTimerId = setTimeout(() => {
    // Time's up — unanswered players get 0
    store.players.forEach((p, i) => {
      if (i >= store.playerCount) return;
      if (!p.answeredThisRound) {
        updatePlayerStats(p, {
          round: store.currentRound,
          slot: -1,
          correct: false,
          points: 0,
          responseTime: 15000,
        });
      }
    });
    transition(States.ROUND_REVEAL);
  }, 15000);
});

on('state:round-reveal', async () => {
  disableInput();
  clearTimeout(roundTimerId);
  try { stopRound(); } catch (e) { console.warn('stopRound error:', e); }

  // Record this round's correct answer to avoid repeats
  previousRounds.push(store.roundData.choices[store.roundData.correctSlot]);

  // UI handles the reveal animation via its own subscription
  // Wait for reveal to finish + pause
  await wait(2500);

  transition(States.ROUND_DONE);
});

on('state:round-done', async () => {
  store.currentRound++;
  await wait(600);

  if (store.currentRound >= store.totalRounds) {
    transition(States.SESSION_RESULTS);
  } else {
    transition(States.ROUND_STARTING);
  }
});

// --- Player answer ---
on('action:player-answer', ({ playerIndex, slot }) => {
  if (getState() !== States.ROUND_ACTIVE) return;
  const player = store.players[playerIndex];
  if (player.answeredThisRound) return;

  const elapsed = performance.now() - store.roundStartTime;
  const isCorrect = slot === store.roundData.correctSlot;
  const points = scoreAnswer(elapsed, isCorrect);

  player.answeredThisRound = true;
  player.selectedSlot = slot;
  updatePlayerStats(player, {
    round: store.currentRound,
    slot,
    correct: isCorrect,
    points,
    responseTime: elapsed,
  });

  emit('player:answered', { playerIndex, slot, isCorrect, points });

  // Check if all active players answered
  const allAnswered = store.players
    .slice(0, store.playerCount)
    .every(p => p.answeredThisRound);

  if (allAnswered) {
    clearTimeout(roundTimerId);
    setTimeout(() => transition(States.ROUND_REVEAL), 300);
  }
});

// --- Bypass toggle ---
on('action:bypass-toggle', () => {
  if (getState() !== States.ROUND_ACTIVE) return;
  store.bypassActive = !store.bypassActive;
  setBypass(store.bypassActive);
  emit('bypass:changed', store.bypassActive);
});

// --- Play again ---
on('action:play-again', () => {
  previousRounds.length = 0;
  transition(States.SETUP);
});

// --- Setup form ---
document.getElementById('btn-start').addEventListener('click', async () => {
  await resumeAudio();

  const difficulty = document.querySelector('input[name="difficulty"]:checked')?.value || 'simple';
  const playerCount = parseInt(document.querySelector('input[name="players"]:checked')?.value || '1', 10);
  const totalRounds = parseInt(document.getElementById('round-count')?.value || '10', 10);

  resetStore({ difficulty, playerCount, totalRounds });
  transition(States.ROUND_STARTING);
});

// --- WAV upload ---
const dropZone = document.getElementById('drop-zone');
if (dropZone) {
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });
  dropZone.addEventListener('drop', async (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');

    // Init audio context if needed (needs user gesture)
    await resumeAudio();

    const files = [...e.dataTransfer.files].filter(f =>
      f.type.startsWith('audio/') || f.name.match(/\.(wav|mp3|ogg|flac|aiff|m4a)$/i)
    );
    if (files.length === 0) return;

    const count = await loadUserWavFiles(files);
    const label = dropZone.querySelector('.drop-label');
    if (label) {
      label.textContent = `${count} audio file${count !== 1 ? 's' : ''} loaded`;
    }
    dropZone.classList.add('has-files');
  });

  // Also support click-to-browse
  const fileInput = document.getElementById('file-input');
  dropZone.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async (e) => {
    await resumeAudio();
    const files = [...e.target.files];
    if (files.length === 0) return;
    const count = await loadUserWavFiles(files);
    const label = dropZone.querySelector('.drop-label');
    if (label) {
      label.textContent = `${count} audio file${count !== 1 ? 's' : ''} loaded`;
    }
    dropZone.classList.add('has-files');
  });

  // Clear button
  const clearBtn = document.getElementById('btn-clear-wav');
  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      clearUserWav();
      const label = dropZone.querySelector('.drop-label');
      if (label) label.textContent = 'Drop audio files here or click to browse';
      dropZone.classList.remove('has-files');
      if (fileInput) fileInput.value = '';
    });
  }
}
