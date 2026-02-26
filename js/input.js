// input.js — Keyboard and touch input dispatcher

import { store, getState, States, emit } from './state.js';

const KEY_MAP = {
  // Player 1
  'a': { player: 0, slot: 0 },
  's': { player: 0, slot: 1 },
  'd': { player: 0, slot: 2 },
  // Player 2
  'j': { player: 1, slot: 0 },
  'k': { player: 1, slot: 1 },
  'l': { player: 1, slot: 2 },
  // Player 3
  'ArrowLeft':  { player: 2, slot: 0 },
  'ArrowDown':  { player: 2, slot: 1 },
  'ArrowRight': { player: 2, slot: 2 },
};

let enabled = false;
const heldKeys = new Set();

function handleKeyDown(e) {
  if (!enabled) return;
  if (getState() !== States.ROUND_ACTIVE) return;

  // Bypass toggle
  if (e.code === 'Space') {
    e.preventDefault();
    emit('action:bypass-toggle');
    return;
  }

  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  // Prevent key repeat
  if (heldKeys.has(key)) return;
  heldKeys.add(key);

  const mapping = KEY_MAP[key];
  if (!mapping) return;
  e.preventDefault();

  // Ignore keys for inactive players
  if (mapping.player >= store.playerCount) return;

  // Ignore if player already answered
  if (store.players[mapping.player].answeredThisRound) return;

  emit('action:player-answer', { playerIndex: mapping.player, slot: mapping.slot });
}

function handleKeyUp(e) {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  heldKeys.delete(key);
}

export function initInput() {
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
}

export function enableInput() {
  enabled = true;
  heldKeys.clear();
}

export function disableInput() {
  enabled = false;
  heldKeys.clear();
}

// Card click/tap handler — registered by ui.js on each card
export function handleCardClick(slot) {
  if (!enabled) return;
  if (getState() !== States.ROUND_ACTIVE) return;

  // On touch/click, always P1
  const playerIndex = 0;
  if (store.players[playerIndex].answeredThisRound) return;

  emit('action:player-answer', { playerIndex, slot });
}
