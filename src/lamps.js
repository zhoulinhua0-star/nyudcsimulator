// lamps.js: street lamps. One instanced pole and one instanced head for the whole map; the heads glow at night and
// the pools of light on the pavement come from the lamp texture painted in ground.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, paint, solidMaterial, glowMaterial } from './look.js';
import { NO_CAST } from './shadows.js';

export function buildLamps(lamps) {
  const group = new THREE.Group();
  if (!lamps.length) return group;
  const pole = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.07, 0.11, 7.4, 8).translate(0, 3.7, 0), palette.metal),
    paint(new THREE.BoxGeometry(1.5, 0.09, 0.09).translate(0.7, 7.35, 0), palette.metal),
    paint(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8).translate(0, 0.25, 0), palette.metal),
  ].map(g => { g.deleteAttribute('uv'); return g; }));
  const head = new THREE.BoxGeometry(0.62, 0.1, 0.26).translate(1.3, 7.26, 0);
  const poles = new THREE.InstancedMesh(pole, solidMaterial(), lamps.length);
  const heads = new THREE.InstancedMesh(head, glowMaterial('#d9d9d2', '#ffe2a8'), lamps.length);
  const m = new THREE.Matrix4();
  lamps.forEach(([x, z, a], i) => { m.makeRotationY(a).setPosition(x, 0, z); poles.setMatrixAt(i, m); heads.setMatrixAt(i, m); });
  poles.frustumCulled = heads.frustumCulled = false;
  heads.layers.set(NO_CAST);
  group.add(poles, heads);
  return group;
}
