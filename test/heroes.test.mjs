import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { shiftColor } from '../src/renderer/tint.mjs';
import { DANCES, applyDance } from '../src/renderer/moves.mjs';
import { pose } from '../src/renderer/pose.mjs';

const require = createRequire(import.meta.url);
const HEROES = require('../src/heroes');

test('there are the nine originals and recoloured heroes built from them', () => {
  assert.equal(HEROES.ORIGINALS.length, 9);
  for (const h of HEROES.RECOLOURS) {
    assert.ok(HEROES.ORIGINALS.some((o) => o.id === h.base), h.id);
    assert.ok(Number.isFinite(h.hue));
  }
  assert.equal(new Set(HEROES.map((h) => h.id)).size, HEROES.length, 'unique ids');
});

test('a hero file is checked and tidied', () => {
  const ok = HEROES.customHero('Rusty Bot.json', { name: 'Rusty', base: 'pixel', hue: 40, saturation: 9, lightness: 0.1 });
  assert.deepEqual([ok.id, ok.name, ok.base, ok.hue, ok.sat, ok.light], ['custom-rusty-bot', 'Rusty', 'pixel', 40, 1.6, 0.6]);
  assert.equal(HEROES.customHero('x.json', { base: 'dragon' }), null, 'unknown base');
  assert.equal(HEROES.customHero('x.json', null), null);
  assert.equal(HEROES.customHero('!!!.json', { base: 'zip' }), null, 'no usable name');
  assert.equal(HEROES.customHero('a.json', { base: 'zip', name: 'N'.repeat(99) }).name.length, 20);
  assert.equal(HEROES.customHero('a.json', { base: 'zip', hue: 'red' }).hue, 0);
});

test('shifting colours turns bright colours and leaves skin, white and ink alone', () => {
  assert.equal(shiftColor('#ffd1ae', { hue: 90 }), '#ffd1ae', 'skin stays');
  assert.equal(shiftColor('#e0a47c', { hue: -90 }), '#e0a47c', 'Fern skin stays');
  assert.notEqual(shiftColor('#e08a58', { hue: 180 }), '#e08a58', 'fox orange still shifts');
  assert.equal(shiftColor('#ffffff', { hue: 90 }), '#ffffff');
  assert.equal(shiftColor('#241338', { hue: 90 }), '#241338', 'ink stays');
  assert.notEqual(shiftColor('#8fd63f', { hue: 150 }), '#8fd63f');
  assert.equal(shiftColor('#8fd63f', { hue: 0 }), '#8fd63f');
  assert.equal(shiftColor('#8fd63f', { hue: 360 }), shiftColor('#8fd63f', { hue: 0 }));
});

test('every hero has a dance, and it stays in a sane range', () => {
  for (const { id } of HEROES.ORIGINALS) assert.equal(typeof DANCES[id], 'function', id);
  for (const { id } of HEROES.ORIGINALS) {
    assert.deepEqual(applyDance(pose(500), id, 0), pose(500), `${id} does nothing at zero`);
    for (let t = 0; t < 4000; t += 113) {
      const p = applyDance(pose(t), id, 1);
      for (const key of ['armL', 'armR', 'bob', 'lean', 'headTilt', 'headTurn', 'yaw', 'legSwing']) {
        assert.ok(Number.isFinite(p[key]), `${id} ${key} at ${t}`);
      }
      assert.ok(Math.abs(p.armL) < 3.2 && Math.abs(p.armR) < 3.2, `${id} arms at ${t}`);
      assert.ok(p.bob > -0.2 && p.bob < 0.7, `${id} bob at ${t}`);
    }
  }
});
