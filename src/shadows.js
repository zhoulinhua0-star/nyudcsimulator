// shadows.js: one cast-shadow map from the sun (or moon), following the player. Everything on layer 0 casts; the
// sky, glass and ground sit on layer 1 and only receive. Materials read it through sunShadow() in look.js.
import * as THREE from 'three';
import { U, SHADOW_SIZE } from './look.js';

export const NO_CAST = 1; // layer for things that must not cast

export function createShadows(renderer, scene) {
  const HALF = 130, DIST = 400;
  const target = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthBuffer: true, depthTexture: new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE) });
  target.texture.minFilter = target.texture.magFilter = THREE.NearestFilter;
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
  const cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, DIST * 2);
  cam.layers.set(0);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const centre = new THREE.Vector3();
  U.uShadowMap.value = target.depthTexture;
  let on = true, frame = 0;
  return {
    get on() { return on; },
    set on(v) { on = v; if (!v) U.uShadowK.value = 0; },
    update(focus) {
      if (!on) return;
      // strength: fades out when the light is low on the horizon (very long shadows) and softens under the moon
      const el = U.uSunDir.value.y;
      U.uShadowK.value = THREE.MathUtils.smoothstep(el, 0.07, 0.2) * (1 - 0.45 * U.uNight.value);
      if (frame++ % 2) return; // every other frame is plenty for a walking pace
      centre.set(Math.round(focus.x / 4) * 4, 0, Math.round(focus.z / 4) * 4); // snapped, so the map does not crawl
      cam.position.copy(centre).addScaledVector(U.uSunDir.value, DIST);
      cam.lookAt(centre); cam.updateMatrixWorld();
      U.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const old = renderer.getRenderTarget(), bg = scene.background;
      scene.overrideMaterial = depth; scene.background = null;
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
      renderer.setRenderTarget(old); scene.overrideMaterial = null; scene.background = bg;
    },
  };
}
