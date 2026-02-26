// state.js — Finite state machine + event bus + game store

// --- Event Bus ---
const listeners = {};

export function on(event, fn) {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(fn);
}

export function off(event, fn) {
  if (!listeners[event]) return;
  listeners[event] = listeners[event].filter(f => f !== fn);
}

export function emit(event, data) {
  if (listeners[event]) {
    listeners[event].forEach(fn => fn(data));
  }
}

// --- States ---
export const States = {
  SETUP: 'SETUP',
  ROUND_STARTING: 'ROUND_STARTING',
  ROUND_ACTIVE: 'ROUND_ACTIVE',
  ROUND_REVEAL: 'ROUND_REVEAL',
  ROUND_DONE: 'ROUND_DONE',
  SESSION_RESULTS: 'SESSION_RESULTS',
};

const VALID_TRANSITIONS = {
  [States.SETUP]:           [States.ROUND_STARTING],
  [States.ROUND_STARTING]:  [States.ROUND_ACTIVE],
  [States.ROUND_ACTIVE]:    [States.ROUND_REVEAL],
  [States.ROUND_REVEAL]:    [States.ROUND_DONE],
  [States.ROUND_DONE]:      [States.ROUND_STARTING, States.SESSION_RESULTS],
  [States.SESSION_RESULTS]: [States.SETUP],
};

// --- Store ---
export const store = {
  currentState: States.SETUP,

  // Config
  difficulty: 'simple',
  playerCount: 1,
  totalRounds: 10,

  // Session
  currentRound: 0,
  roundStartTime: 0,
  bypassActive: false,

  // Current round
  roundData: null,

  // Players
  players: [],
};

export function resetStore(config = {}) {
  store.difficulty = config.difficulty || 'simple';
  store.playerCount = config.playerCount || 1;
  store.totalRounds = config.totalRounds || 10;
  store.currentRound = 0;
  store.bypassActive = false;
  store.roundData = null;
  store.players = [];
  for (let i = 0; i < 3; i++) {
    store.players.push({
      name: `P${i + 1}`,
      score: 0,
      answers: [],
      currentStreak: 0,
      bestStreak: 0,
      answeredThisRound: false,
      selectedSlot: -1,
    });
  }
}

// --- Transition ---
export function transition(newState) {
  const from = store.currentState;
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed || !allowed.includes(newState)) {
    console.warn(`Invalid transition: ${from} → ${newState}`);
    return false;
  }
  store.currentState = newState;
  emit('state:changed', { from, to: newState });
  emit(`state:${newState.toLowerCase().replace(/_/g, '-')}`);
  return true;
}

export function getState() {
  return store.currentState;
}

// Initialize store with defaults
resetStore();
