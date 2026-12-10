/* ==========================================================================
   config.js — every setting a developer is likely to change lives here.
   ========================================================================== */

export const PRACTICE_URL = '/view/';          // receives ?subject=&year=&mode=practice|cbt
export const STORE_KEY = 'jambpq-dashboard-v1';       // localStorage key (shared with the practice page)

export const ENGLISH = 'Use of English';              // compulsory in UTME
export const DEFAULT_COMBO = ['Mathematics', 'Physics', 'Chemistry'];

/* Years we have questions for. The year menu is built from this range. */
export const FIRST_YEAR = 2020;
export const LAST_YEAR = 2025;

/* Subjects a candidate can choose as electives (everything except English).
   Names MUST match the subject names used by the rest of the site. */
export const ELECTIVES = [
  'Agriculture science', 'Arabic', 'Art', 'Biology', 'Chemistry',
  'Christian religious studies', 'Commerce', 'Computer studies', 'Economics',
  'French', 'Geography', 'Government', 'Hausa', 'History', 'Home-Economics',
  'Igbo', 'Islamic-Studies', 'Literature-In-English', 'Mathematics', 'Music',
  'Physical and Health Education', 'Physics', 'Principles of Accounts', 'Yoruba'
];

export const DAY_MS = 864e5;

/* Open the page with ?demo to preview sample data (nothing is saved). */
export const DEMO = new URLSearchParams(location.search).has('demo');

/* ---------- Profile ("Your details" dialog) ---------- */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;                       // letters + numbers only

export const UTME_MAX_DAYS_AHEAD = 730;               // how far ahead the date picker allows

/* Profile picture.
   AVATAR_UPLOAD_URL = ''  -> the (resized) photo is kept on this device only.
   AVATAR_UPLOAD_URL = '/api/avatar' -> photo is POSTed as multipart field "avatar"
                          and the server must answer JSON: { "url": "https://…" } */
export const AVATAR_UPLOAD_URL = '';
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;      // picked file limit (we resize before sending)
export const AVATAR_SIZE = 256;                       // final square size in px

/* ---------- Wallet ----------
   WALLET_URL = '' uses the mock wallet in services/wallet.js.
   GET  WALLET_URL -> { address, balance, history: [{ id, t, amount, label }] }
   POST FUND_URL { coins } -> { checkoutUrl }   (the SERVER sets the price and credits the coins) */
export const WALLET_URL = '';
export const FUND_URL = '';                 // POST { coins, to? } (to = friend's wallet address)
export const LOOKUP_URL = '';               // GET ?address= -> { username, avatar }
export const COIN_PACKS = [100, 250, 500, 1000];
