// Les grandes animations sont des petites vidéos calculées d'avance (dossier play/fx, sources dans tools/films) : l'appareil n'a
// plus qu'à les lire, ce que sa puce vidéo fait sans effort. Les textes (incantation, montée) suivent l'heure de la vidéo.
const films = new Map(); // nom → promesse d'une adresse locale (vidéo entière en mémoire : aucune attente au moment de jouer)
export function film(name) {
  let f = films.get(name);
  if (!f) {
    f = fetch(`fx/${name}.mp4?v=3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => URL.createObjectURL(b));
    f.catch(() => films.delete(name));
    films.set(name, f);
  }
  return f;
}
/** Charge d'avance, une par une, sans gêner le jeu. */
export async function preload(names) { for (const n of names) { try { await film(n); } catch { return; } await new Promise((r) => setTimeout(r, 400)); } }
/**
 * Joue un film dans `box`. onTick(seconde) : régulièrement jusqu'à l'explosion. onBoom : à l'explosion (seconde `boom`).
 * Si la vidéo manque ou ne se lit pas, l'horloge avance quand même : les textes et le résultat s'affichent.
 */
export function play(box, name, { boom, rate = 1, wait = 6000, onTick, onBoom }) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.disableRemotePlayback = true; v.className = 'film';
  box.prepend(v);
  let done = false, over = false, t0 = 0, jump = 0, ok = false;
  const alone = () => { if (!t0 && !over) { t0 = performance.now(); v.remove(); } }; // sans vidéo
  const late = setTimeout(() => { if (!ok) alone(); }, wait);
  film(name).then((url) => {
    if (over || t0) return;
    v.onerror = alone; v.src = url; v.playbackRate = rate;
    v.play().then(() => { ok = true; v.playbackRate = rate; }, alone);
  }, alone);
  const tick = setInterval(() => {
    const t = t0 ? ((performance.now() - t0) / 1000) * rate + jump : ok ? v.currentTime : 0;
    if (t >= boom - 0.04 || (ok && !t0 && v.ended)) { if (!done) { done = true; clearInterval(tick); clearTimeout(late); onBoom(); } } else onTick?.(t);
  }, 45);
  return {
    skip() { if (done) return; if (t0) jump = boom; else try { v.currentTime = boom; } catch { /* rien */ } if (!ok && !t0) { alone(); jump = boom; } },
    stop() { over = done = true; clearInterval(tick); clearTimeout(late); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); },
  };
}
