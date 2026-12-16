// Mode fluide : les grandes animations sont des petites vidéos calculées d'avance (dossier play/fx). La tablette n'a plus qu'à
// les lire, ce que sa puce vidéo fait sans effort. L'explosion est toujours à 3 secondes.
export const BOOM = 3;
const films = new Map(); // nom → promesse d'une adresse locale (vidéo entière en mémoire : aucune attente au moment de jouer)
export function film(name) {
  let f = films.get(name);
  if (!f) {
    f = fetch(`fx/${name}.mp4`).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => URL.createObjectURL(b));
    f.catch(() => films.delete(name));
    films.set(name, f);
  }
  return f;
}
/** Charge d'avance, une par une, sans gêner le jeu. */
export async function preload(names) { for (const n of names) { try { await film(n); } catch { return; } await new Promise((r) => setTimeout(r, 400)); } }
/**
 * Joue une vidéo dans `box`. onBoom : au moment de l'explosion (ou tout de suite si la vidéo ne peut pas se lire).
 * Renvoie { skip, stop }.
 */
export function play(box, name, { rate = 1, onBoom }) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.disableRemotePlayback = true; v.className = 'film';
  box.prepend(v);
  let done = false, timer = 0, poll = 0;
  const boom = () => { if (done) return; done = true; clearTimeout(timer); clearInterval(poll); onBoom(); };
  const fail = () => { v.remove(); boom(); };
  timer = setTimeout(() => { if (v.readyState < 2) fail(); }, 2500); // pas encore téléchargée : on n'attend pas plus
  film(name).then((url) => {
    if (done) return;
    v.onerror = fail; v.src = url; v.playbackRate = rate;
    v.play().then(() => { v.playbackRate = rate; poll = setInterval(() => { if (v.currentTime >= BOOM - 0.04) boom(); }, 40); }, fail);
    setTimeout(() => { if (!done && v.currentTime < 0.1) fail(); }, 3500);
  }, fail);
  return {
    skip() { if (done) return; try { if (v.currentTime < BOOM) v.currentTime = BOOM; } catch { /* rien */ } boom(); },
    stop() { done = true; clearTimeout(timer); clearInterval(poll); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); },
  };
}
