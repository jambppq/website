/* ==========================================================================
   views/details-dialog.js — "Your details" modal

   Fields:   1 profile picture · 2 username · 3 UTME date · 4 subjects 2–4
   Flow:     open → edit (validated live) → Save → "Saving…" → "Saved" → closes
   Opened by: clicking the name in the greeting, or "Set your UTME details".

   Sections in this file
     1. elements + small helpers      4. UTME date
     2. profile picture               5. subjects
     3. username                      6. open / close / submit
   ========================================================================== */

import { $, dayKey, daysAgo } from '../utils.js';
import { ELECTIVES, USERNAME_MIN, USERNAME_MAX, UTME_MAX_DAYS_AHEAD } from '../config.js';
import { store } from '../state.js';
import { CustomSelect } from '../components/custom-select.js';
import { DatePicker } from '../components/date-picker.js';
import { getSubjectIcon } from '../data/subject-icons.js';
import { validateAvatar, uploadAvatar } from '../services/avatar-upload.js';
import { saveProfile } from '../services/profile.js';

/* ---------- 1. Elements + helpers ---------- */
const dialog = $('detailsDlg');
const form = $('detailsForm');
const fields = $('dlgFields');
const saveBtn = $('saveBtn');
const cancelBtn = $('cancelBtn');

const AVATAR_HINT = 'JPG, PNG or WebP · up to 5 MB';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let saving = false;
let onSaved = () => {};     // set by initDetailsDialog

/** Show (or clear, with '') a red message under a field. */
function setError(id, message) {
  const el = $(id);
  el.textContent = message;
  el.hidden = !message;
}
const clearAllErrors = () => ['avatarError', 'nameError', 'dateError', 'subjectError', 'dlgError'].forEach(id => setError(id, ''));

/** Save button states: 'idle' | 'loading' | 'success' */
function setSaveState(state) {
  saveBtn.dataset.state = state;
  saveBtn.querySelector('.btn-label').textContent = { idle: 'Save', loading: 'Saving…', success: 'Saved' }[state];
  $('dlgLive').textContent = { idle: '', loading: 'Saving your details', success: 'Your details were saved' }[state];
  saving = state !== 'idle';
  fields.disabled = saving;
  cancelBtn.disabled = saving;
}

/* ---------- 2. Profile picture ---------- */
let avatarJob = null;      // running upload: { promise, abort }
let uploading = false;
let uploadedUrl = null;    // result of a finished upload this session (null = unchanged)
let previewUrl = '';       // blob: URL for the instant preview

function showAvatar(src) {
  $('avatarPreview').hidden = !src;
  $('avatarFallback').hidden = !!src;
  if (src) $('avatarPreview').src = src;
}
function setAvatarStatus(text, ok = false) {
  const el = $('avatarStatus');
  el.textContent = text;
  el.classList.toggle('is-ok', ok);
}
function revokePreview() { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = ''; }

async function startAvatarUpload(file) {
  setError('avatarError', '');
  const problem = validateAvatar(file);
  if (problem) return setError('avatarError', problem);

  if (avatarJob) avatarJob.abort();                       // a newer pick replaces a running upload
  revokePreview();
  previewUrl = URL.createObjectURL(file);
  showAvatar(previewUrl);                                 // preview appears instantly…

  uploading = true;
  uploadedUrl = null;
  $('avatarProgress').hidden = false;
  $('avatarProgress').textContent = '0%';
  setAvatarStatus('Uploading…');

  const job = avatarJob = uploadAvatar(file, {            // …while the upload starts straight away
    onProgress: pct => { $('avatarProgress').textContent = `${pct}%`; setAvatarStatus(`Uploading… ${pct}%`); }
  });

  try {
    uploadedUrl = await job.promise;
    setAvatarStatus('Photo uploaded', true);
  } catch (err) {
    if (err.name === 'AbortError') return;
    showAvatar(store.data.avatar);                        // fall back to the saved picture
    revokePreview();
    setError('avatarError', err.message);
    setAvatarStatus(AVATAR_HINT);
  } finally {
    if (avatarJob === job) { uploading = false; $('avatarProgress').hidden = true; }
  }
}

function initAvatar() {
  $('avatarBtn').addEventListener('click', () => $('avatarInput').click());
  $('avatarInput').addEventListener('change', () => {
    const file = $('avatarInput').files[0];
    $('avatarInput').value = '';                          // lets the same file be picked again
    if (file) startAvatarUpload(file);
  });
}

/* ---------- 3. Username (letters + numbers only) ---------- */
const sanitizeUsername = value => value.replace(/[^A-Za-z0-9]/g, '');

function validateUsername(value) {
  if (!value) return 'Enter a username.';
  if (!/^[A-Za-z0-9]+$/.test(value)) return 'Only letters and numbers are allowed.';
  if (value.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`;
  if (value.length > USERNAME_MAX) return `Use at most ${USERNAME_MAX} characters.`;
  return '';
}

function setNameError(message) {
  setError('nameError', message);
  $('nameInput').setAttribute('aria-invalid', String(!!message));
}

function initUsername() {
  const input = $('nameInput');
  input.addEventListener('input', () => {
    const raw = input.value;
    const clean = sanitizeUsername(raw);
    if (clean !== raw) {                                  // strip bad characters as they are typed
      const caret = input.selectionStart - (raw.length - clean.length);
      input.value = clean;
      input.setSelectionRange(caret, caret);
      setNameError('Only letters and numbers are allowed.');
    } else {
      setNameError('');
    }
  });
}

/* ---------- 4. UTME date ---------- */
const datePicker = new DatePicker({ root: $('datePicker'), label: 'UTME date', placeholder: 'Pick your UTME date' });
datePicker.onChange = () => setError('dateError', '');

/* ---------- 5. Subjects 2–4 ---------- */
let picks = [];                                           // current choice per select

const subjectSelects = [0, 1, 2].map(i => new CustomSelect({
  root: $(`subjectField${i}`),
  label: `Subject ${i + 2}`,
  onChange: value => { picks[i] = value; setError('subjectError', ''); refreshSubjectOptions(); }
}));

/** Rebuild every menu so a subject chosen in one select is greyed out in the others. */
function refreshSubjectOptions() {
  subjectSelects.forEach((select, i) => {
    const names = ELECTIVES.includes(picks[i]) ? ELECTIVES : [picks[i], ...ELECTIVES];   // keep an older saved subject visible
    select.setOptions(names.map(name => {
      const takenElsewhere = picks.some((p, j) => j !== i && p === name);
      return { value: name, label: name, iconHtml: getSubjectIcon(name).svg, disabled: takenElsewhere, meta: takenElsewhere ? 'Taken' : '' };
    }), picks[i]);
  });
}

/* ---------- 6. Open / close / submit ---------- */
export function openDetails(focus = 'name') {
  if (typeof dialog.showModal !== 'function') return;     // very old browsers

  clearAllErrors();
  setSaveState('idle');
  $('avatarProgress').hidden = true;
  setAvatarStatus(AVATAR_HINT);
  uploading = false; uploadedUrl = null; avatarJob = null;
  showAvatar(store.data.avatar);

  $('nameInput').value = sanitizeUsername(store.data.name);   // older names with spaces become one word
  setNameError('');

  const today = new Date();
  datePicker.setRange(dayKey(today), dayKey(daysAgo(-UTME_MAX_DAYS_AHEAD)));
  datePicker.setValue(store.data.examDate);
  datePicker.close();

  picks = [...store.data.combo];
  refreshSubjectOptions();

  dialog.showModal();
  (focus === 'date' ? datePicker.button : $('nameInput')).focus();
}

/** Returns the first invalid field's focus target, or null when everything is fine. */
function validate() {
  let firstBad = null;
  const nameProblem = validateUsername($('nameInput').value);
  setNameError(nameProblem);
  if (nameProblem) firstBad = $('nameInput');

  if (new Set(picks).size < picks.length) {
    setError('subjectError', 'Choose three different subjects.');
    firstBad = firstBad || subjectSelects[0].button;
  }
  return firstBad;
}

async function submit(e) {
  e.preventDefault();
  if (saving) return;
  setError('dlgError', '');

  if (uploading) return setError('dlgError', 'Your photo is still uploading. Please wait a moment.');
  const firstBad = validate();
  if (firstBad) return firstBad.focus();

  setSaveState('loading');
  try {
    await saveProfile({
      name: $('nameInput').value,
      avatar: uploadedUrl ?? store.data.avatar,
      examDate: datePicker.value,
      combo: [...picks]
    });
    setSaveState('success');
    onSaved();                                            // refresh the page behind the dialog
    await wait(900);                                      // let the "Saved ✓" state be seen
    dialog.close();
  } catch (err) {
    setSaveState('idle');
    setError('dlgError', err.message || 'Something went wrong. Please try again.');
  }
}

/** `onSave` runs after a successful save so the page can re-render. */
export function initDetailsDialog({ onSave }) {
  onSaved = onSave;

  initAvatar();
  initUsername();

  form.addEventListener('submit', submit);
  cancelBtn.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', e => { if (saving) e.preventDefault(); });   // Esc is ignored while saving
  dialog.addEventListener('close', () => {                                       // tidy up however it was closed
    if (avatarJob && uploading) avatarJob.abort();
    revokePreview();
    datePicker.close();
    setSaveState('idle');
  });

  $('name').addEventListener('click', () => openDetails('name'));
  $('setDate').addEventListener('click', () => openDetails('date'));
}
