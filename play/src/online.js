// Classement en ligne (API hébergée avec la GameBank sur Vercel). Tout échoue en douceur hors ligne.
export const API = 'https://gamebank-gamma.vercel.app/api/onepixel';
export const BOARDS = [
  { id: 'rarest', name: 'Pixel le plus rare', unit: (e) => e.bestName || '—' },
  { id: 'collection', name: 'Pixels Rare ou mieux', unit: (e) => `${Number(e.score).toLocaleString('fr-FR')} pixels` },
  { id: 'evolved', name: 'Fusions', unit: (e) => `${Number(e.score).toLocaleString('fr-FR')} fusions` },
  { id: 'recipes', name: 'Anomalies trouvées', unit: (e) => `${Number(e.score).toLocaleString('fr-FR')} anomalies` },
  { id: 'generations', name: 'Générations', unit: (e) => `${Number(e.score).toLocaleString('fr-FR')}` },
];

async function call(path, opts = {}, ms = 8000, base = API) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(base + path, { ...opts, signal: ctl.signal, headers: { 'content-type': 'application/json' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || `HTTP ${r.status}`), { status: r.status });
    return j;
  } finally { clearTimeout(t); }
}

/** Identité anonyme : un id public et une clé secrète créés sur l'appareil. */
export function ensureIdentity(s) {
  const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  if (!/^[a-f0-9]{16}$/.test(s.id)) s.id = rnd(8);
  if (!/^[a-f0-9]{32}$/.test(s.key)) s.key = rnd(16);
}

export const submit = (s, summary) => call('', { method: 'POST', body: JSON.stringify({ action: 'submit', id: s.id, key: s.key, ...summary }) });
export const sendGens = (n) => call('', { method: 'POST', body: JSON.stringify({ action: 'gen', n }) });
export const board = (id, me) => call(`?board=${id}${me ? `&me=${me}` : ''}`);
export const profile = (id) => call(`?profile=${id}`);
export const community = () => call('?community=1');
// ---------- duels (tirages faits par le serveur) ----------
const DUEL = API.replace('onepixel', 'duel');
export const duel = (s, action, extra = {}) => call('', { method: 'POST', body: JSON.stringify({ id: s.id, key: s.key, name: s.name, action, ...extra }) }, 8000, DUEL);
export const duelGet = (q) => call(`?${new URLSearchParams(q)}`, {}, 8000, DUEL);
