// Posting talks to the backend on this computer. There is no sign-in yet, so the screen exists only here.
export const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname);
const API = import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8400';

async function call(method, path, body, type) {
  let res;
  try {
    res = await fetch(API + path, { method, body, headers: type ? { 'content-type': type } : {} });
  } catch { throw new Error('offline'); }
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || String(res.status));
  return data;
}
const json = (method, path, body) => call(method, path, JSON.stringify(body), 'application/json');

export const me = () => call('GET', '/posting');
export const readPost = text => json('POST', '/posts/read', { text });
export const sendPost = (id, post) => (id ? json('PATCH', '/posts/' + id, post) : json('POST', '/posts', post));
export const deletePost = id => call('DELETE', '/posts/' + id);

/** Makes a photo small enough to keep, then sends it. Drawing it again also drops what the camera wrote inside, such as where it was. */
export async function sendPhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#fff';
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.drawImage(image, 0, 0, canvas.width, canvas.height);
  const small = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .85));
  return call('POST', '/photos', small, 'image/jpeg');
}
