// Fluidité : le jeu se mesure tout seul. Si l'appareil peine plus de deux secondes, il passe en « mode fluide » et s'en souvient.
const KEY = 'onepixel-fluide'; // '1' ou '0' : choisi par le joueur · 'auto' : trouvé par le jeu
let stored = null; try { stored = localStorage.getItem(KEY); } catch { /* stockage privé */ }
export const perf = { lite: stored === '1' || stored === 'auto', onChange: null };
const apply = () => document.documentElement.classList.toggle('lite', perf.lite);
apply();
export function setLite(on, how = on ? '1' : '0') {
  perf.lite = on; stored = how; debt = 0;
  try { localStorage.setItem(KEY, how); } catch { /* rien */ }
  apply(); perf.onChange?.();
}
let debt = 0;
/** À appeler à chaque image avec sa durée en secondes. */
export function note(dt) {
  if (perf.lite || stored === '0' || dt <= 0 || dt > 0.6 || document.hidden) return;
  debt = Math.max(0, debt + (dt > 1 / 38 ? dt : -dt * 0.6));
  if (debt > 2) setLite(true, 'auto');
}
