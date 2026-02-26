// reveal.js — Reveal animation orchestrator

import { pick, wait } from './utils.js';

const REVEAL_TYPES = ['scratch', 'fog', 'shutter', 'flip'];

/**
 * Play a random reveal animation on the given card element.
 * Resolves when animation completes.
 */
export async function playReveal(cardEl) {
  const type = pick(REVEAL_TYPES);

  // Add revealing class + specific animation type
  cardEl.classList.add('revealing', `reveal-${type}`);

  // Wait for animation to finish (with safety timeout)
  await Promise.race([
    new Promise(resolve => {
      cardEl.addEventListener('animationend', resolve, { once: true });
    }),
    wait(2000),
  ]);

  // Lock in revealed state
  cardEl.classList.remove('revealing');
  cardEl.classList.add('revealed');

  return type;
}

/**
 * Reset a card's reveal state.
 */
export function resetReveal(cardEl) {
  cardEl.classList.remove('revealing', 'revealed');
  REVEAL_TYPES.forEach(t => cardEl.classList.remove(`reveal-${t}`));
}
