/* ==========================================================================
   services/profile.js — saves the profile. Async on purpose so the dialog can
   show loading → success → error. Rolls back in-memory data if saving fails.
   ========================================================================== */

import { store } from '../state.js';

const MIN_FEEDBACK_MS = 500;                       // so "Saving…" never just flashes
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** patch: { name, examDate, combo, avatar } */
export async function saveProfile(patch) {
  const snapshot = { ...store.data };
  const work = (async () => {
    // HOOK: when a backend exists, `await fetch('/api/profile', …)` here.
    Object.assign(store.data, patch);
    if (!store.save()) throw new Error('Couldn’t save your details. Your browser is blocking site storage.');
  })();

  try {
    await Promise.all([work, wait(MIN_FEEDBACK_MS)]);
  } catch (err) {
    store.data = snapshot;                         // roll back
    throw err;
  }
}
