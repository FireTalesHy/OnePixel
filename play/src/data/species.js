import { WORLDS } from './worlds.js';
import { RARITIES } from './rarities.js';

// 700 pixels : chaque monde × (6 + 8) types × 10 couleurs. La rareté de chaque pixel est fixée par une graine
// (même catalogue pour tous les joueurs). Les 300 premiers ne changent jamais (sauvegardes) ;
// les 400 de l'extension ont leur propre graine. Répartition par monde : 16/13/11/8/6/3/2/1 puis 21/17/15/11/8/4/3/1.
const PER_WORLD = [16, 13, 11, 8, 6, 3, 2, 1];
const PER_WORLD_EXTRA = [21, 17, 15, 11, 8, 4, 3, 1];
const TRANSCENDENT_NAMES = { city: 'Pixel Source', frozen: 'Zéro Absolu', inferno: 'Noyau Primordial', space: 'Singularité', ancient: 'Premier Octet' };
const TRANSCENDENT_EXTRA = { city: 'Bit Originel', frozen: 'Hiver Éternel', inferno: 'Cœur du Volcan', space: 'Big Bang', ancient: 'Dernier Glyphe' };
const DIVINE_PREFIX = ['Prime', 'Éternel'];
const MYTHIC_PREFIX = ['Grand', 'Ancestral', 'Royal'];

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function batch(list, extra) {
  WORLDS.forEach((w, wi) => {
    const rarities = [];
    (extra ? PER_WORLD_EXTRA : PER_WORLD).forEach((n, i) => { for (let k = 0; k < n; k++) rarities.push(RARITIES[i].id); });
    const rng = seeded(extra ? 5000 + wi * 91 : 1000 + wi * 77);
    for (let i = rarities.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rarities[i], rarities[j]] = [rarities[j], rarities[i]]; }
    let k = 0, div = 0, myth = 0;
    for (const t of extra ? w.extraTypes : w.types) {
      for (const c of w.colors) {
        const rarity = rarities[k];
        let name = `${t.name} ${c.name}`;
        if (rarity === 'transcendent') name = (extra ? TRANSCENDENT_EXTRA : TRANSCENDENT_NAMES)[w.id];
        else if (rarity === 'divine') name = `${t.name} ${DIVINE_PREFIX[div++ % 2]} ${c.name}`;
        else if (rarity === 'mythic') name = `${MYTHIC_PREFIX[myth++ % 3]} ${t.name} ${c.name}`;
        list.push({ id: `${w.id}-${t.id}-${c.id}`, n: extra ? 300 + wi * 80 + k + 1 : wi * 60 + k + 1, world: w.id, type: t.id, typeName: t.name,
          pattern: t.pattern, shape: t.shape || 'square', tag: t.tag, color: c.hex, colorName: c.name, group: c.group, rarity, name, extra });
        k++;
      }
    }
  });
}
function build() {
  const list = [];
  batch(list, false);
  batch(list, true);
  return list;
}

export const SPECIES = build();
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const speciesOf = (world, rarity) => SPECIES.filter((s) => s.world === world && s.rarity === rarity);
