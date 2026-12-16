// Fluidité : le jeu se mesure tout seul. Si l'appareil peine plus de deux secondes, il passe en « mode fluide » et s'en souvient.
const KEY = 'onepixel-fluide2'; // '1' ou '0' : choisi par le joueur · 'auto' : trouvé par le jeu
let stored = null; try { stored = localStorage.getItem(KEY); } catch { /* stockage privé */ }
// tablette, ou puce modeste annoncée par l'appareil : mode fluide dès le départ
const tablet = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) >= 590;
const modest = tablet || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || false;
export const perf = { lite: stored === '1' || stored === 'auto' || (stored === null && modest), onChange: null };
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
  if (perf.lite || stored === '0' || dt <= 0 || dt > 4 || document.hidden) return; // au-delà de 4 s : l'appareil était en veille
  debt = Math.max(0, debt + (dt > 1 / 38 ? Math.min(dt, 1) : -dt * 0.6));
  if (debt > 2) setLite(true, 'auto');
}
