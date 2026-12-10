/* views/wallet.js — balance, "+N coins" badge, fund and history dialogs */
import { $ } from '../utils.js';
import { COIN_PACKS } from '../config.js';
import { fetchWallet, startFunding, isMock, lookupWallet, txRow, MOCK_FRIEND } from '../services/wallet.js';

const HIDE_KEY = 'jambpq-hide-balance';
let wallet = null;
let forFriend = false;
let friend = null;          // { address, username } once looked up
let timer;
let hidden = false;
try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch (e) { /* start visible */ }

function render() {
  const text = hidden ? '••••' : wallet ? wallet.balance.toLocaleString() : '–';
  document.querySelectorAll('[data-balance]').forEach(el => { el.textContent = text; });
  $('eyeBtn').setAttribute('aria-pressed', hidden);
  $('eyeBtn').setAttribute('aria-label', hidden ? 'Show balance' : 'Hide balance');
}

export async function loadWallet() {
  try {
    wallet = await fetchWallet();
    $('walletNote').textContent = isMock ? 'Sample balance until the server is connected.' : '';
    render();
  }
  catch (e) { $('walletNote').textContent = 'Couldn’t load your wallet. Reload the page to try again.'; }
}

function openHistory() {
  const list = wallet ? [...wallet.history].sort((a, b) => b.t - a.t) : [];
  $('historyList').innerHTML = list.length
    ? list.slice(0, 3).map(txRow).join('')
    : `<li class="empty">${wallet ? 'No coin activity yet. Fund your wallet to get started.' : 'History is unavailable. Reload the page to try again.'}</li>`;
  $('historyDlg').showModal();
}

/* ---------- Buying for a friend ---------- */
const packsEnabled = () => document.querySelectorAll('[data-coins]').forEach(b => { b.disabled = forFriend && !friend; });

function clearFriend(message) {
  friend = null;
  $('friendCard').hidden = true;
  $('friendMsg').textContent = message;
  $('fundHint').textContent = forFriend ? 'Choose how many coins to send.' : 'Choose how many coins to buy.';
  packsEnabled();
}

const idleMessage = () => (isMock ? `Sample mode: try ${MOCK_FRIEND}` : 'We’ll show their name before you pay.');

async function findFriend(address) {
  let found;
  try { found = await lookupWallet(address); }
  catch (e) { found = undefined; }
  if (!forFriend || $('friendAddress').value.trim() !== address) return;   // stale reply
  if (!found) return clearFriend(found === null ? 'No wallet found with that address.' : 'Couldn’t check that address. Edit it to try again.');
  friend = { address, username: found.username };
  const pic = /^(https:|data:image\/)/.test(found.avatar || '') ? found.avatar : '';
  $('friendPic').hidden = !pic;
  if (pic) $('friendPic').src = pic;
  $('friendInitial').hidden = !!pic;
  $('friendInitial').textContent = found.username.charAt(0).toUpperCase();
  $('friendName').textContent = found.username;
  $('friendCard').hidden = false;
  $('friendMsg').textContent = '';
  $('fundHint').textContent = `Choose how many coins to send to ${found.username}.`;
  packsEnabled();
}

function setRecipient(isFriend) {
  forFriend = isFriend;
  clearTimeout(timer);
  document.querySelectorAll('[data-for]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.for === 'friend') === isFriend));
  $('friendBox').hidden = !isFriend;
  $('myAddress').hidden = isFriend || !wallet?.address;
  $('myAddress').lastElementChild.textContent = 'Copy my wallet address';
  $('friendAddress').value = '';
  $('fundStatus').hidden = true;
  clearFriend(idleMessage());
}

export function initWallet() {
  $('myAddress').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(wallet.address); $('myAddress').lastElementChild.textContent = 'Address copied'; }
    catch (e) { $('myAddress').lastElementChild.textContent = wallet.address; }
  });
  document.querySelectorAll('[data-for]').forEach(b => b.addEventListener('click', () => setRecipient(b.dataset.for === 'friend')));
  $('friendAddress').addEventListener('input', () => {
    clearTimeout(timer);
    const address = $('friendAddress').value.trim();
    clearFriend(address ? 'Checking…' : idleMessage());
    if (!address) return;
    if (wallet && address === wallet.address) return clearFriend('That’s your own wallet. Choose “Myself” instead.');
    timer = setTimeout(() => findFriend(address), 400);
  });
  $('packs').innerHTML = COIN_PACKS.map(n => `<button class="btn ghost" type="button" data-coins="${n}">${n.toLocaleString()} coins</button>`).join('');

  document.querySelectorAll('[data-fund]').forEach(b => b.addEventListener('click', () => {
    setRecipient(false);
    $('fundDlg').showModal();
  }));
  $('coinChip').addEventListener('click', openHistory);
  $('historyBtn').addEventListener('click', openHistory);
  $('eyeBtn').addEventListener('click', () => {
    hidden = !hidden;
    try { localStorage.setItem(HIDE_KEY, hidden ? '1' : '0'); } catch (e) { /* not saved */ }
    render();
  });
  $('reloadBtn').addEventListener('click', async () => {
    $('reloadBtn').disabled = true;
    await loadWallet();
    $('reloadBtn').disabled = false;
  });
  render();

  $('packs').addEventListener('click', async e => {
    const btn = e.target.closest('[data-coins]');
    if (!btn) return;
    if (forFriend && !friend) return;
    btn.disabled = true;
    try { await startFunding(+btn.dataset.coins, forFriend ? friend.address : undefined); }
    catch (err) { $('fundStatus').textContent = err.message; $('fundStatus').hidden = false; }
    btn.disabled = false;
  });

  ['fundDlg', 'historyDlg'].forEach(id => $(id).addEventListener('click', e => {
    if (e.target === $(id) || e.target.closest('[data-close]')) $(id).close();
  }));
}
