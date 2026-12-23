// Recolour a hero: shift the hue of its bright, colourful parts. Skin, whites and
// dark outlines are left alone, so a recoloured hero still has a natural face.
import { THREE } from './parts.mjs';

/** The shifted colour as a hex string, or the same colour if it should stay put. */
export function shiftColor(hex, { hue = 0, sat = 1, light = 1 } = {}) {
  const color = new THREE.Color(hex);
  const hsl = {};
  color.getHSL(hsl, THREE.SRGBColorSpace);
  const skin = hsl.h * 360 >= 15 && hsl.h * 360 <= 40 && hsl.s <= 0.66 && hsl.l >= 0.6 && hsl.l <= 0.8;
  if (skin || hsl.s < 0.25 || hsl.l < 0.15 || hsl.l > 0.78) return `#${color.getHexString()}`;
  color.setHSL((hsl.h + hue / 360 + 1) % 1, Math.min(1, hsl.s * sat), Math.min(0.78, hsl.l * light), THREE.SRGBColorSpace);
  return `#${color.getHexString()}`;
}

/** Give every shifted part its own material, because materials are shared between heroes. */
export function tint(root, shift) {
  if (!shift.hue && shift.sat === 1 && shift.light === 1) return root;
  const copies = new Map();
  root.traverse((object) => {
    const old = object.material;
    if (!old || !old.color) return;
    if (!copies.has(old)) {
      const copy = old.clone();
      copy.color.set(shiftColor(`#${old.color.getHexString()}`, shift));
      copies.set(old, copy);
    }
    object.material = copies.get(old);
  });
  return root;
}
