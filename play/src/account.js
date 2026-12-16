// Compte GameBank : se connecter pour garder sa progression en ligne et la retrouver sur un autre appareil.
// Même compte que la GameBank (même site firetaleshy.github.io : la session « gb-session » est partagée).
const BASE = 'https://gamebank-gamma.vercel.app/api';
const SESSION = 'gb-session';
const META = 'onepixel-cloud'; // { email, at, dirty } : version en ligne sur laquelle repose la sauvegarde de l'appareil

let token = null, user = null;
try { const s = JSON.parse(localStorage.getItem(SESSION) || 'null'); if (s && s.token) { token = s.token; user = s.user; } } catch { /* stockage indisponible */ }

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const changed = () => {
  try { if (token) localStorage.setItem(SESSION, JSON.stringify({ token, user })); else localStorage.removeItem(SESSION); } catch { /* rien */ }
  listeners.forEach((fn) => fn(user));
};
export const current = () => user;

function meta() { try { return JSON.parse(localStorage.getItem(META) || 'null') || {}; } catch { return {}; } }
function setMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch { /* rien */ } }

async function api(path, { method = 'GET', body, keepalive = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  let r;
  try { r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined, keepalive }); }
  catch { throw Object.assign(new Error('Impossible de joindre le serveur. Vérifie ta connexion internet.'), { offline: true }); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && token && !path.startsWith('/auth')) { token = null; user = null; changed(); }
  if (!r.ok && r.status !== 409) throw Object.assign(new Error(data.error || 'Le serveur n\'a pas pu traiter la demande.'), { status: r.status });
  return { status: r.status, ...data };
}

export async function login(email, password) {
  const d = await api('/auth', { method: 'POST', body: { action: 'login', email, password } });
  token = d.token; user = d.user; changed(); return user;
}
export async function register(name, email, password) {
  const d = await api('/auth', { method: 'POST', body: { action: 'register', name, email, password } });
  token = d.token; user = d.user; changed(); return user;
}
export function logout() { token = null; user = null; setMeta({}); changed(); }
/** Vérifie que la session est toujours valable (sans rien casser hors ligne). */
export async function refresh() {
  if (!token) return;
  try { const d = await api('/auth'); if (!d.user) { token = null; user = null; } else user = d.user; changed(); } catch { /* hors ligne */ }
}

/** Compte host (équipe) : toujours demandé au serveur, jamais déduit de ce qui est enregistré sur l'appareil. */
export async function isHost() {
  if (!token) return false;
  const d = await api('/auth');
  if (d.user) { user = d.user; changed(); }
  return d.user?.admin === true;
}

/**
 * Synchronise. Renvoie :
 *  { kind: 'pushed' } la progression de l'appareil est en ligne ;
 *  { kind: 'pull', save } la version en ligne est plus récente : l'appliquer ;
 *  { kind: 'conflict', save, at } les deux ont changé : au joueur de choisir.
 */
export async function sync(localSave, { dirty = false } = {}) {
  if (!user) return { kind: 'off' };
  const m = meta();
  const mine = m.email === user.email;
  const d = await api('/onepixel?cloud=1');
  if (!d.save) return push(localSave, 0);
  if (mine && d.at === m.at) return dirty || m.dirty ? push(localSave, d.at) : { kind: 'same' };
  if (mine && !m.dirty && !dirty) { setMeta({ email: user.email, at: d.at, dirty: false }); return { kind: 'pull', save: d.save }; }
  // appareil jamais lié à ce compte, ou progression des deux côtés
  if ((localSave.rolls || 0) === 0) { setMeta({ email: user.email, at: d.at, dirty: false }); return { kind: 'pull', save: d.save }; }
  return { kind: 'conflict', save: d.save, at: d.at };
}
/** Enregistre en ligne (base = version en ligne connue ; force = écraser après un choix du joueur). */
export async function push(localSave, base = meta().at || 0, { force = false, keepalive = false } = {}) {
  if (!user) return { kind: 'off' };
  const d = await api('/onepixel', { method: 'POST', body: { action: 'cloud-save', save: localSave, base, force }, keepalive });
  if (d.status === 409) return { kind: 'conflict', save: d.save, at: d.at };
  setMeta({ email: user.email, at: d.at, dirty: false });
  return { kind: 'pushed', at: d.at };
}
export function markDirty() { const m = meta(); if (user && !m.dirty) setMeta({ ...m, email: m.email || user.email, dirty: true }); }
export function adopt(at) { setMeta({ email: user.email, at, dirty: false }); }
