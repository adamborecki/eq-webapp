// utils.js — Pure helper functions

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Smoothly ramp an AudioParam to a target value.
 * Uses exponentialRamp (never ramps to 0 — uses floor of 0.0001).
 * @param {AudioParam} param
 * @param {number} target
 * @param {number} duration - seconds
 * @param {AudioContext} ctx
 */
export function fadeParam(param, target, duration = 0.02, ctx) {
  const now = ctx.currentTime;
  const safeTarget = Math.max(target, 0.0001);
  param.cancelScheduledValues(now);
  param.setValueAtTime(Math.max(param.value, 0.0001), now);
  param.exponentialRampToValueAtTime(safeTarget, now + duration);
}
