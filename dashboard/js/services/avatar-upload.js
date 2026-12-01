/* ==========================================================================
   services/avatar-upload.js — validate, resize and upload a profile picture

   const job = uploadAvatar(file, { onProgress: pct => … });
   job.promise → resolves with the picture URL (server URL, or a data: URL when
                 AVATAR_UPLOAD_URL is empty)   | rejects with a user-friendly Error
   job.abort() → cancels (promise rejects with error.name === 'AbortError')
   ========================================================================== */

import { AVATAR_UPLOAD_URL, AVATAR_MAX_BYTES, AVATAR_TYPES, AVATAR_SIZE } from '../config.js';

/** Returns an error message, or '' when the file is acceptable. */
export function validateAvatar(file) {
  if (!AVATAR_TYPES.includes(file.type)) return 'Use a JPG, PNG or WebP image.';
  if (file.size > AVATAR_MAX_BYTES) return `That image is too large. The maximum is ${AVATAR_MAX_BYTES / 1048576} MB.`;
  return '';
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image couldn’t be read. Try a different photo.')); };
    img.src = url;
  });
}

/** Centre-crop to a square and shrink to AVATAR_SIZE (keeps uploads small and consistent). */
async function toSquareJpeg(file) {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';                                          // transparent PNGs get a white background
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Couldn’t process that image.'))), 'image/jpeg', 0.85));
}

const blobToDataUrl = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Couldn’t process that image.'));
  reader.readAsDataURL(blob);
});

const abortError = () => Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });

export function uploadAvatar(file, { onProgress = () => {} } = {}) {
  let aborted = false;
  let xhr = null;

  function sendToServer(blob) {
    return new Promise((resolve, reject) => {
      xhr = new XMLHttpRequest();
      xhr.open('POST', AVATAR_UPLOAD_URL);
      xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) return reject(new Error(`Upload failed (error ${xhr.status}). Please try again.`));
        try {
          const { url } = JSON.parse(xhr.responseText);
          if (typeof url === 'string' && url) return resolve(url);
        } catch (e) { /* fall through */ }
        reject(new Error('The server sent an unexpected reply. Please try again.'));
      };
      xhr.onerror = () => reject(new Error('Network problem. Check your connection and try again.'));
      xhr.onabort = () => reject(abortError());
      const body = new FormData();
      body.append('avatar', blob, 'avatar.jpg');
      xhr.send(body);
    });
  }

  const promise = (async () => {
    const blob = await toSquareJpeg(file);
    if (aborted) throw abortError();
    if (!AVATAR_UPLOAD_URL) { onProgress(100); return blobToDataUrl(blob); }   // keep on this device
    return sendToServer(blob);
  })();

  return { promise, abort() { aborted = true; if (xhr) xhr.abort(); } };
}
