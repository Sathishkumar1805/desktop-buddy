'use strict';
// The heroes offered in the tray, in menu order. `base` is the hero a recoloured one is built from.
const ORIGINALS = [
  { id: 'comet', name: 'Comet' },
  { id: 'fern', name: 'Fern' },
  { id: 'pixel', name: 'Pixel' },
  { id: 'tide', name: 'Tide' },
  { id: 'ember', name: 'Ember' },
  { id: 'bolt', name: 'Bolt' },
  { id: 'nova', name: 'Nova' },
  { id: 'bramble', name: 'Bramble' },
  { id: 'zip', name: 'Zip' },
];

// Recoloured heroes: the same characters, with their colours turned around the colour wheel.
const RECOLOURS = [
  { id: 'maple', name: 'Maple', base: 'fern', hue: -90 },
  { id: 'frost', name: 'Frost', base: 'ember', hue: 180 },
  { id: 'dusk', name: 'Dusk', base: 'zip', hue: 150 },
];

const list = [...ORIGINALS, ...RECOLOURS];
list.ORIGINALS = ORIGINALS;
list.RECOLOURS = RECOLOURS;

/**
 * A hero from a file in the heroes folder, e.g. rusty.json:
 * { "name": "Rusty", "base": "pixel", "hue": 40, "saturation": 1.1, "lightness": 1 }
 * Returns a hero, or null if the file is not usable.
 */
function customHero(fileName, json) {
  const slug = String(fileName).replace(/\.json$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  if (!slug || !json || typeof json !== 'object') return null;
  if (!ORIGINALS.some((h) => h.id === json.base)) return null;
  const number = (v, fallback, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
  const name = typeof json.name === 'string' && json.name.trim() ? json.name.trim().slice(0, 20) : slug;
  return {
    id: `custom-${slug}`,
    name,
    base: json.base,
    hue: number(json.hue, 0, -180, 180),
    sat: number(json.saturation, 1, 0.3, 1.6),
    light: number(json.lightness, 1, 0.6, 1.4),
    custom: true,
  };
}

module.exports = list;
module.exports.customHero = customHero;
