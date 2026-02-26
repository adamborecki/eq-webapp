// ui.js — DOM rendering, screen management, timer, scores

import { store, on, emit, States } from './state.js';
import { handleCardClick } from './input.js';
import { playReveal, resetReveal } from './reveal.js';
import { computeSessionStats } from './scoring.js';

// Key labels per player
const KEY_LABELS = [
  ['A', 'S', 'D'],
  ['J', 'K', 'L'],
  ['\u2190', '\u2193', '\u2192'],
];

let timerAnimation = null;

// --- Screen Management ---
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

// --- Setup Screen ---
function renderSetup() {
  showScreen('screen-setup');
}

// --- Round Screen ---
function renderRound() {
  showScreen('screen-round');
  const { roundData, currentRound, totalRounds, playerCount } = store;
  if (!roundData) return;

  // Round counter
  const counter = document.getElementById('round-counter');
  if (counter) counter.textContent = `Round ${currentRound + 1} / ${totalRounds}`;

  // Render cards
  const cards = document.querySelectorAll('.card');
  cards.forEach((card, i) => {
    resetReveal(card);
    card.classList.remove('correct', 'wrong', 'selected-p0', 'selected-p1', 'selected-p2', 'dimmed');
    const choice = roundData.choices[i];

    // Front: choice label + key hints for each active player
    const front = card.querySelector('.card-front');
    let keyHints = '';
    for (let p = 0; p < playerCount; p++) {
      keyHints += `<span class="key-hint p${p}">${KEY_LABELS[p][i]}</span>`;
    }
    // Show the answer option name so players know what they're choosing
    const choiceLabel = choice.label.replace(/ — .*/, ''); // e.g. "Bell Boost" without freq
    front.innerHTML = `
      <div class="choice-label">${choiceLabel}</div>
      <div class="key-hints">${keyHints}</div>
    `;

    // Back: answer content
    const back = card.querySelector('.card-back');
    const freqText = choice.freq ? formatFreq(choice.freq) : '';
    const mnemonicText = choice.mnemonic ? `"${choice.mnemonic}"` : '';
    back.innerHTML = `
      <div class="answer-content">
        <div class="curve-icon ${choice.curveId}"></div>
        <div class="filter-type">${choice.label}</div>
        ${freqText ? `<div class="freq-label">${freqText}</div>` : ''}
        ${mnemonicText ? `<div class="mnemonic">${mnemonicText}</div>` : ''}
      </div>
    `;
  });

  // Reset bypass indicator
  updateBypassIndicator(false);

  // Start timer
  startTimer();

  // Update scores
  updateScores();
}

function formatFreq(freq) {
  if (freq >= 1000) return `${freq / 1000} kHz`;
  return `${freq} Hz`;
}

function startTimer() {
  const bar = document.getElementById('timer-fill');
  if (!bar) return;

  // Reset
  bar.style.animation = 'none';
  bar.offsetHeight; // force reflow
  bar.style.animation = 'timer-drain 15s linear forwards';

  if (timerAnimation) clearTimeout(timerAnimation);
}

function stopTimer() {
  const bar = document.getElementById('timer-fill');
  if (bar) {
    bar.style.animationPlayState = 'paused';
  }
}

// --- Bypass Indicator ---
function updateBypassIndicator(active) {
  const indicator = document.getElementById('bypass-indicator');
  if (!indicator) return;
  indicator.classList.toggle('active', active);
  indicator.querySelector('.bypass-label').textContent = active ? 'BYPASS' : 'EQ ON';
}

// --- Player Answer Visual ---
function showPlayerSelection(playerIndex, slot) {
  const cards = document.querySelectorAll('.card');
  cards[slot]?.classList.add(`selected-p${playerIndex}`);
}

// --- Reveal ---
async function doReveal() {
  stopTimer();
  const { roundData } = store;
  if (!roundData) return;

  const cards = document.querySelectorAll('.card');

  // Dim non-correct cards
  cards.forEach((card, i) => {
    if (i !== roundData.correctSlot) {
      card.classList.add('dimmed');
    }
  });

  // Mark wrong selections
  store.players.forEach((p, pi) => {
    if (pi >= store.playerCount) return;
    if (p.answeredThisRound && p.selectedSlot !== roundData.correctSlot) {
      cards[p.selectedSlot]?.classList.add('wrong');
    }
  });

  // Animate reveal on correct card
  const correctCard = cards[roundData.correctSlot];
  correctCard.classList.add('correct');
  await playReveal(correctCard);
}

// --- Scores ---
function updateScores() {
  const strip = document.getElementById('score-strip');
  if (!strip) return;

  let html = '';
  for (let i = 0; i < store.playerCount; i++) {
    const p = store.players[i];
    const streak = p.currentStreak > 1 ? ` <span class="streak">${p.currentStreak}\u{1F525}</span>` : '';
    html += `<div class="score-badge p${i}"><span class="player-name">${p.name}</span><span class="player-score">${p.score}</span>${streak}</div>`;
  }
  strip.innerHTML = html;
}

// --- Results Screen ---
function renderResults() {
  showScreen('screen-results');
  const container = document.getElementById('results-content');
  if (!container) return;

  let html = '<h2>Game Over</h2><div class="results-grid">';

  for (let i = 0; i < store.playerCount; i++) {
    const stats = computeSessionStats(store.players[i]);
    html += `
      <div class="result-card p${i}">
        <h3>${store.players[i].name}</h3>
        <div class="stat-row"><span>Score</span><span class="stat-value">${stats.score}</span></div>
        <div class="stat-row"><span>Accuracy</span><span class="stat-value">${stats.accuracy}%</span></div>
        <div class="stat-row"><span>Best Streak</span><span class="stat-value">${stats.bestStreak}</span></div>
        <div class="stat-row"><span>Avg Response</span><span class="stat-value">${stats.avgResponseTime}s</span></div>
        <div class="stat-row"><span>Correct</span><span class="stat-value">${stats.totalCorrect} / ${stats.totalRounds}</span></div>
      </div>
    `;
  }

  html += '</div><button id="btn-play-again" class="btn btn-primary">Play Again</button>';
  container.innerHTML = html;

  document.getElementById('btn-play-again').addEventListener('click', () => {
    emit('action:play-again');
  });
}

// --- Init ---
export function initUI() {
  // State subscriptions
  on('state:setup', renderSetup);
  on('state:round-active', renderRound);
  on('state:round-reveal', doReveal);
  on('state:session-results', renderResults);
  on('bypass:changed', updateBypassIndicator);
  on('player:answered', ({ playerIndex, slot }) => {
    showPlayerSelection(playerIndex, slot);
    updateScores();
  });

  // Card click handlers
  document.querySelectorAll('.card').forEach((card, i) => {
    card.addEventListener('click', () => handleCardClick(i));
  });

  // Mobile bypass button
  const bypassBtn = document.getElementById('btn-bypass');
  if (bypassBtn) {
    bypassBtn.addEventListener('click', () => {
      emit('action:bypass-toggle');
    });
  }
}
