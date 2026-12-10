/* Wallet data. The balance always comes from the server, never from localStorage. */
import { esc } from '../utils.js';
import { WALLET_URL, FUND_URL, LOOKUP_URL, DAY_MS } from '../config.js';

const mock = () => ({
  address: '0x03843f8h348hf4h3fj',
  balance: 499,
  history: [
    { id: 'm3', t: Date.now(), amount: 20, label: 'Practice reward' },
    { id: 'm2', t: Date.now() - DAY_MS, amount: -21, label: 'CBT mock' },
    { id: 'm1', t: Date.now() - 3 * DAY_MS, amount: 500, label: 'Wallet funded' }
  ]
});

export const isMock = !WALLET_URL;

export async function fetchWallet() {
  if (isMock) return mock();
  const res = await fetch(WALLET_URL, { credentials: 'include' });
  if (!res.ok) throw new Error(`Wallet request failed (${res.status})`);
  const data = await res.json();
  if (!Number.isFinite(data.balance)) throw new Error('Bad wallet response');
  return { ...data, history: Array.isArray(data.history) ? data.history : [] };
}

export const MOCK_FRIEND = '0xfriend0000000001';

/* Returns { username, avatar }, or null when no wallet has that address. */
export async function lookupWallet(address) {
  if (!LOOKUP_URL) return address === MOCK_FRIEND ? { username: 'sampleFriend', avatar: '' } : null;
  const res = await fetch(`${LOOKUP_URL}?address=${encodeURIComponent(address)}`, { credentials: 'include' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Lookup failed');
  return res.json();
}

export const txRow = h => `<li class="tx"><span>${esc(h.label)}<small>${new Date(h.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><b class="${h.amount > 0 ? 'in' : ''}">${h.amount > 0 ? '+' : '−'}${Math.abs(h.amount).toLocaleString()}</b></li>`;

export async function startFunding(coins, to) {
  if (!FUND_URL) throw new Error('Payments aren’t connected yet.');
  const res = await fetch(FUND_URL, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coins, to })
  });
  const url = res.ok && (await res.json()).checkoutUrl;
  if (!url || !url.startsWith('https://')) throw new Error('Couldn’t start payment. Try again.');
  location.assign(url);
}
