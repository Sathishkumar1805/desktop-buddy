// Small helpers for building soft toy-like characters from simple shapes.
import * as THREE from '../../node_modules/three/build/three.module.js';

export { THREE };

const materials = new Map();

export function toy(color, extra = {}) {
  const key = `${color}:${JSON.stringify(extra)}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...extra }));
  }
  return materials.get(key);
}

export function mesh(geometry, color, { at, scale, rotate, extra } = {}) {
  const m = new THREE.Mesh(geometry, toy(color, extra));
  if (at) m.position.set(...at);
  if (scale) m.scale.set(...scale);
  if (rotate) m.rotation.set(...rotate);
  return m;
}

export const ball = (color, r, options) => mesh(new THREE.SphereGeometry(r, 32, 24), color, options);

export const capsule = (color, r, length, options) =>
  mesh(new THREE.CapsuleGeometry(r, length, 8, 20), color, options);

/** A patch of a sphere facing forward (+z): masks, hair, belts. */
export function patch(color, r, width, top, bottom, options = {}) {
  const geometry = new THREE.SphereGeometry(
    r, 48, 16, Math.PI / 2 - width / 2, width, top, bottom - top);
  return mesh(geometry, color, { ...options, extra: { side: THREE.DoubleSide } });
}

export function group(at, ...children) {
  const g = new THREE.Group();
  if (at) g.position.set(...at);
  g.add(...children);
  return g;
}
