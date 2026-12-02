/* ==========================================================================
   date-picker.js — accessible calendar picker (replaces <input type="date">)

   USAGE
     const picker = new DatePicker({
       root: el, label: 'UTME date', placeholder: 'Pick a date',
       min: '2026-11-13', max: '2028-11-13',          // optional, 'YYYY-MM-DD'
       onChange: value => { … }                        // 'YYYY-MM-DD' or '' (cleared)
     });
     picker.value;  picker.setValue('2027-05-09');  picker.setRange(min, max);  picker.close();

   KEYBOARD (inside the calendar)
     ← → ↑ ↓ move by day/week · Home/End start/end of week · PageUp/PageDown month · Esc close
   The calendar opens IN the page flow (not floating) so it never gets clipped inside a modal.
   Weeks start on Monday. Styles: css/date-picker.css
   ========================================================================== */

import { dayKey } from '../utils.js';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const parse = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthStart = d => new Date(d.getFullYear(), d.getMonth(), 1);
const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
function addMonths(d, n) {                                        // keeps the day, clamped (31 Jan + 1 month → 28/29 Feb)
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return target;
}
const longDate = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

let instanceCount = 0;

export class DatePicker {
  constructor({ root, label, placeholder = 'Pick a date', min = '', max = '', onChange = () => {} }) {
    this.root = root;
    this.placeholder = placeholder;
    this.min = min;
    this.max = max;
    this.onChange = onChange;
    this.value = '';
    this.view = monthStart(new Date());     // month being shown
    this.focusDate = new Date();            // day that owns keyboard focus

    const id = `dpicker-${++instanceCount}`;
    this.ids = { text: `${id}-text`, panel: `${id}-panel` };

    root.classList.add('dpicker');
    root.innerHTML = `
      <button class="dpicker-btn" type="button" aria-haspopup="dialog" aria-expanded="false"
              aria-controls="${this.ids.panel}" aria-label="${label}" aria-describedby="${this.ids.text}">
        <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>
        <span class="dpicker-text" id="${this.ids.text}"></span>
        <svg class="dpicker-chevron" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg>
      </button>
      <div class="dpicker-panel" id="${this.ids.panel}" role="dialog" aria-label="${label}: choose a date" hidden>
        <div class="dpicker-head">
          <button class="dpicker-nav" type="button" data-nav="-1" aria-label="Previous month"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
          <span class="dpicker-title" aria-live="polite"></span>
          <button class="dpicker-nav" type="button" data-nav="1" aria-label="Next month"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
        </div>
        <div class="dpicker-weekdays" aria-hidden="true">${WEEKDAYS.map(w => `<span>${w}</span>`).join('')}</div>
        <div class="dpicker-grid"></div>
        <div class="dpicker-foot"><button class="dpicker-clear" type="button">Clear date</button></div>
      </div>`;

    this.button = root.querySelector('.dpicker-btn');
    this.textEl = root.querySelector('.dpicker-text');
    this.panel = root.querySelector('.dpicker-panel');
    this.titleEl = root.querySelector('.dpicker-title');
    this.grid = root.querySelector('.dpicker-grid');
    this.prevBtn = root.querySelector('[data-nav="-1"]');
    this.nextBtn = root.querySelector('[data-nav="1"]');
    this.clearBtn = root.querySelector('.dpicker-clear');

    this.renderButton();
    this.bindEvents();
  }

  /* ---------- Public API ---------- */
  setValue(value) { this.value = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''; this.renderButton(); }
  setRange(min = '', max = '') { this.min = min; this.max = max; }
  isOpen() { return !this.panel.hidden; }

  open() {
    const start = this.value ? parse(this.value) : new Date();
    this.focusDate = this.clamp(start);
    this.view = monthStart(this.focusDate);
    this.panel.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
    this.render();
    this.focusDay();
  }

  close({ returnFocus = false } = {}) {
    this.panel.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
    if (returnFocus) this.button.focus();
  }

  /* ---------- Helpers ---------- */
  isDisabled(key) { return (this.min && key < this.min) || (this.max && key > this.max); }   // ISO strings compare correctly

  clamp(date) {
    const key = dayKey(date);
    if (this.min && key < this.min) return parse(this.min);
    if (this.max && key > this.max) return parse(this.max);
    return date;
  }

  focusDay() { const el = this.grid.querySelector('[tabindex="0"]'); if (el) el.focus(); }

  /** Move keyboard focus to `date`, switching month if needed. */
  moveFocus(date) {
    this.focusDate = this.clamp(date);
    if (!sameMonth(this.focusDate, this.view)) this.view = monthStart(this.focusDate);
    this.render();
    this.focusDay();
  }

  select(key) {
    this.value = key;
    this.renderButton();
    this.close({ returnFocus: true });
    this.onChange(key);
  }

  /* ---------- Rendering ---------- */
  renderButton() {
    this.textEl.textContent = this.value ? longDate(parse(this.value)) : this.placeholder;
    this.textEl.classList.toggle('is-placeholder', !this.value);
    this.clearBtn.disabled = !this.value;
  }

  render() {
    const year = this.view.getFullYear();
    const month = this.view.getMonth();
    this.titleEl.textContent = `${MONTHS[month]} ${year}`;

    // Disable month arrows when the whole neighbouring month is out of range
    this.prevBtn.disabled = !!this.min && dayKey(new Date(year, month, 0)) < this.min;
    this.nextBtn.disabled = !!this.max && dayKey(new Date(year, month + 1, 1)) > this.max;

    const todayKey = dayKey(new Date());
    const focusKey = dayKey(this.focusDate);
    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;          // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let html = '<span class="dpicker-blank"></span>'.repeat(leadingBlanks);
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const key = dayKey(date);
      const classes = ['dpicker-day', key === this.value && 'is-selected', key === todayKey && 'is-today'].filter(Boolean).join(' ');
      html += `<button type="button" class="${classes}" data-date="${key}" tabindex="${key === focusKey ? 0 : -1}"
                 aria-label="${longDate(date)}" aria-pressed="${key === this.value}"${this.isDisabled(key) ? ' disabled' : ''}>${day}</button>`;
    }
    this.grid.innerHTML = html;
  }

  /* ---------- Events ---------- */
  bindEvents() {
    this.button.addEventListener('click', () => (this.isOpen() ? this.close() : this.open()));

    this.panel.addEventListener('click', e => {
      const day = e.target.closest('.dpicker-day');
      if (day) return this.select(day.dataset.date);

      const nav = e.target.closest('[data-nav]');
      if (nav) {
        this.focusDate = this.clamp(addMonths(this.focusDate, Number(nav.dataset.nav)));
        this.view = monthStart(addMonths(this.view, Number(nav.dataset.nav)));
        return this.render();
      }

      if (e.target.closest('.dpicker-clear')) {
        this.value = '';
        this.renderButton();
        this.close({ returnFocus: true });
        this.onChange('');
      }
    });

    this.panel.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return this.close({ returnFocus: true }); }   // don't close the dialog too
      if (!e.target.closest('.dpicker-day')) return;                                                                   // arrows only inside the grid
      const d = this.focusDate;
      const moves = {
        ArrowLeft: () => addDays(d, -1), ArrowRight: () => addDays(d, 1),
        ArrowUp: () => addDays(d, -7), ArrowDown: () => addDays(d, 7),
        Home: () => addDays(d, -((d.getDay() + 6) % 7)), End: () => addDays(d, 6 - ((d.getDay() + 6) % 7)),
        PageUp: () => addMonths(d, -1), PageDown: () => addMonths(d, 1)
      };
      if (moves[e.key]) { e.preventDefault(); this.moveFocus(moves[e.key]()); }
    });

    document.addEventListener('click', e => { if (this.isOpen() && !this.root.contains(e.target)) this.close(); });
  }
}
