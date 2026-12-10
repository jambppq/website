import { $ } from './utils.js';
import { fetchWallet, txRow } from './services/wallet.js';

let all = [];
function render(filter) {
  const list = all.filter(h => filter === 'all' || (filter === 'in') === (h.amount > 0));
  $('list').innerHTML = list.length ? list.map(txRow).join('') : '<li class="empty">Nothing here yet.</li>';
}

document.querySelectorAll('[data-f]').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b === btn));
  render(btn.dataset.f);
}));

try {
  all = (await fetchWallet()).history.sort((a, b) => b.t - a.t);
  render(document.querySelector('[data-f][aria-pressed="true"]').dataset.f);
} catch (e) {
  $('list').innerHTML = '<li class="empty">Couldn’t load your history. Reload the page to try again.</li>';
}
