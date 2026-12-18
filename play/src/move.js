// Les anciennes copies du jeu (Vercel) renvoient vers le vrai site, en emportant la partie du joueur.
// La partie voyage derrière le « # » de l'adresse : elle n'est jamais envoyée à un serveur.
export const SITE = 'https://firetaleshy.github.io/OnePixel';
const KEY = 'onepixel-save-v1', SEEN = 'onepixel-moved';

export const isCopy = (host) => /^onepixel[a-z0-9-]*\.vercel\.app$/.test(host);
export const hasProgress = (s) => !!s && typeof s === 'object' && (Number(s.rolls) > 0 || (Array.isArray(s.inv) && s.inv.length > 0));

const b64 = (bytes) => { let t = ''; for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Texte de la sauvegarde -> morceau d'adresse (g = compressé, p = brut pour les vieux navigateurs). */
export async function pack(json) {
  const bytes = new TextEncoder().encode(json);
  return typeof CompressionStream === 'function' ? 'g' + b64(await through(bytes, new CompressionStream('gzip'))) : 'p' + b64(bytes);
}
/** Morceau d'adresse -> sauvegarde, ou null si elle est abîmée. Les textes sont débarrassés de tout ce qui ressemble à du HTML. */
export async function unpack(t) {
  try {
    let bytes = unb64(t.slice(1));
    if (t[0] === 'g') bytes = await through(bytes, new DecompressionStream('gzip'));
    const s = JSON.parse(new TextDecoder().decode(bytes), (k, v) => (typeof v === 'string' ? v.replace(/[<>"'`&]/g, '') : v));
    return hasProgress(s) ? s : null;
  } catch { return null; }
}

/** Sur une copie : adresse du vrai site, avec la partie s'il y en a une. */
export async function target(loc, json) {
  let s = null;
  try { s = JSON.parse(json); } catch { /* rien à emporter */ }
  const path = loc.pathname.replace(/index\.html$/, '');
  if (!hasProgress(s)) return SITE + path + loc.search + loc.hash;
  return `${SITE}/play/${loc.search}#save=${await pack(json)}`;
}
export async function leave() {
  try {
    const url = await target(location, localStorage.getItem(KEY));
    if (url.length < 1.9e6) { location.replace(url); return; } // au-delà, les navigateurs refusent l'adresse
  } catch { /* stockage interdit : on laisse jouer ici */ }
  document.documentElement.style.visibility = '';
}

/** Sur le vrai site : la partie apportée par une copie, une seule fois. */
export async function arrive() {
  const m = /^#save=([gp][\w-]+)$/.exec(location.hash);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  let seen = '';
  try { seen = localStorage.getItem(SEEN) || ''; } catch { /* rien */ }
  const s = await unpack(m[1]);
  if (!s) return null;
  const j = JSON.stringify(s);
  let x = 5381; for (let i = 0; i < j.length; i++) x = (x * 33 ^ j.charCodeAt(i)) >>> 0;
  const mark = `${j.length}-${x}`;
  return seen === mark ? null : { save: s, done: () => { try { localStorage.setItem(SEEN, mark); } catch { /* rien */ } } };
}
