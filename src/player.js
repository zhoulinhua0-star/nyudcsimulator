// player.js: the student and the camera.
//
// - WASD / arrows walk relative to the camera, Shift runs, Space jumps, V switches the camera. On touch screens the
//   left half of the screen is a floating stick and the right half turns the view.
// - Velocity eases toward what the keys ask for, so starts, stops and turns are soft. Step phase advances by the
//   distance walked, so feet never slide.
// - Camera: 'auto' and 'third' ride a boom over the shoulder that slides in smoothly when a wall is in the way and
//   becomes a first-person view when there is no room; 'first' is always at eye height.
import * as THREE from 'three';
import { palette, solidMaterial, paint } from './look.js';

const R = 0.35, WALK = 4.0, RUN = 8.2, STRIDE = 1.45, BOOM = 4.6, EYE = 1.62;

// A simple low-poly person: limbs hang from pivots so they can swing.
export function makePerson({ top = palette.nyu, legs = '#23252c', skin = '#d9a784', hair = '#2a2220', pack = '#1c1d22' } = {}) {
  const mat = solidMaterial(), g = new THREE.Group();
  const part = (w, h, d, col, x, y, z) => { const geo = new THREE.BoxGeometry(w, h, d).translate(x, y, z); geo.deleteAttribute('uv'); return new THREE.Mesh(paint(geo, col), mat); };
  const body = new THREE.Group();
  body.add(part(0.44, 0.58, 0.25, top, 0, 1.17, 0), part(0.4, 0.2, 0.24, legs, 0, 0.83, 0), part(0.24, 0.26, 0.24, skin, 0, 1.62, 0),
    part(0.26, 0.1, 0.26, hair, 0, 1.78, 0), part(0.26, 0.2, 0.06, hair, 0, 1.68, 0.12), part(0.34, 0.42, 0.16, pack, 0, 1.2, 0.2),
    part(0.3, 0.14, 0.3, top, 0, 1.47, 0.03));
  const limb = (w, h, col, x, y, tip) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(part(w, h, w, col, 0, -h / 2, 0)); if (tip) p.add(part(w * 1.02, 0.1, w * 1.5, tip, 0, -h + 0.05, -w * 0.2)); body.add(p); return p; };
  const limbs = { armL: limb(0.13, 0.6, top, -0.29, 1.43), armR: limb(0.13, 0.6, top, 0.29, 1.43), legL: limb(0.17, 0.75, legs, -0.11, 0.75, '#e9e9ea'), legR: limb(0.17, 0.75, legs, 0.11, 0.75, '#e9e9ea') };
  g.add(body);
  return { group: g, body, limbs };
}

export function createPlayer({ camera, dom, world }) {
  const pos = new THREE.Vector3(), vel = new THREE.Vector3();
  const st = { sip: 0, boost: 1, jumpV: 5.2, auto: null, noclip: false, carry: false, yaw: 0, camYaw: 0, camPitch: -0.12, vy: 0, ground: true, phase: 0, amp: 0, boom: BOOM, mode: 'auto', punch: 0, active: false, slow: 1 };
  const keys = new Set(), touch = { x: 0, y: 0, id: null, ox: 0, oy: 0, look: null, lx: 0, ly: 0 };
  const person = makePerson(), rig = person.group, L = person.limbs;

  // ---- input
  const jump = () => { if (st.active && st.ground) { st.vy = st.jumpV; st.ground = false; } };
  addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); jump(); } });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', e => {
    if (document.pointerLockElement !== dom || !st.active) return;
    st.camYaw -= e.movementX * 0.0023;
    st.camPitch = Math.min(1.1, Math.max(-1.25, st.camPitch - e.movementY * 0.0023));
  });
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  dom.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !st.active) return;
    if (e.clientX < innerWidth * 0.45 && touch.id === null) {
      touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY;
      stick.style.left = `${e.clientX}px`; stick.style.top = `${e.clientY}px`; stick.classList.add('on'); knob.style.transform = '';
    } else if (touch.look === null) { touch.look = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; }
  });
  dom.addEventListener('pointermove', e => {
    if (e.pointerId === touch.id) {
      let dx = e.clientX - touch.ox, dy = e.clientY - touch.oy; const d = Math.hypot(dx, dy), m = 56;
      if (d > m) { dx *= m / d; dy *= m / d; }
      touch.x = dx / m; touch.y = dy / m; knob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === touch.look) {
      st.camYaw -= (e.clientX - touch.lx) * 0.005; st.camPitch = Math.min(1.1, Math.max(-1.25, st.camPitch - (e.clientY - touch.ly) * 0.005));
      touch.lx = e.clientX; touch.ly = e.clientY;
    }
  });
  const end = e => {
    if (e.pointerId === touch.id) { touch.id = null; touch.x = touch.y = 0; stick.classList.remove('on'); }
    if (e.pointerId === touch.look) touch.look = null;
  };
  dom.addEventListener('pointerup', end); dom.addEventListener('pointercancel', end);

  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3(), pivot = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3();
  function update(dt) {
    dt = Math.min(dt, 0.05);
    fwd.set(-Math.sin(st.camYaw), 0, -Math.cos(st.camYaw)); right.set(-fwd.z, 0, fwd.x);
    want.set(0, 0, 0);
    let run = false;
    if (st.active) {
      const k = c => keys.has(c);
      const mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + touch.x;
      const mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) - touch.y;
      want.addScaledVector(fwd, mz).addScaledVector(right, mx);
      const len = want.length();
      run = k('ShiftLeft') || k('ShiftRight') || Math.hypot(touch.x, touch.y) > 0.92;
      if (len > 0.05) want.multiplyScalar(Math.min(1, len) / len * (run ? RUN : WALK) * st.slow * st.boost); else want.set(0, 0, 0);
    }
    if (st.auto) { // walking itself somewhere (into an elevator, say): straight to the spot, then report back
      const dx = st.auto.x - pos.x, dz = st.auto.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 0.07) { pos.x = st.auto.x; pos.z = st.auto.z; vel.set(0, 0, 0); want.set(0, 0, 0); const done = st.auto.done; st.auto = null; done?.(); }
      else { want.set(dx / d, 0, dz / d).multiplyScalar(Math.min(WALK * 0.75, d / dt)); vel.copy(want); }
    }
    vel.lerp(want, 1 - Math.exp(-dt * (want.lengthSq() ? 9 : 12))); // ease in, ease out a little quicker
    const x0 = pos.x, z0 = pos.z;
    pos.x += vel.x * dt; pos.z += vel.z * dt;
    if (!st.noclip) world.collide(pos, R);
    const g = world.groundAt(pos.x, pos.z, pos.y);
    st.vy -= 15 * dt; pos.y += st.vy * dt;
    if (pos.y <= g) { pos.y = g; st.vy = 0; st.ground = true; }
    else if (st.ground && pos.y - g < 0.45 && st.vy <= 0) pos.y = g;
    else st.ground = false;

    const moved = Math.hypot(pos.x - x0, pos.z - z0), speed = moved / dt;
    const first = st.mode === 'first';
    if (first) st.yaw = st.camYaw;
    else if (speed > 0.3 && vel.lengthSq() > 0.09) { const a = Math.atan2(-vel.x, -vel.z); st.yaw += Math.atan2(Math.sin(a - st.yaw), Math.cos(a - st.yaw)) * Math.min(1, dt * 11); }
    st.phase = (st.phase + moved / (STRIDE * (speed > WALK * 1.2 ? 1.55 : 1) * 2)) % 1;
    st.amp += (Math.min(1, speed / WALK) - st.amp) * Math.min(1, dt * 10);
    st.punch = Math.max(0, st.punch - dt * 3.2);
    const sw = Math.sin(st.phase * Math.PI * 2) * st.amp, runK = speed > WALK * 1.2 ? 1.25 : 1, t = performance.now() / 1000;
    rig.position.copy(pos); rig.rotation.y = st.yaw;
    person.body.position.y = st.ground ? Math.abs(Math.cos(st.phase * Math.PI * 2)) * 0.045 * st.amp + Math.sin(t * 1.6) * 0.006 * (1 - st.amp) : 0.03;
    person.body.rotation.x = -0.09 * st.amp * runK;
    L.legL.rotation.x = sw * 0.75 * runK; L.legR.rotation.x = -sw * 0.75 * runK;
    L.armL.rotation.x = -sw * 0.6 * runK; L.armR.rotation.x = sw * 0.6 * runK - Math.sin(st.punch * Math.PI) * 2.1;
    L.armL.rotation.z = -0.06; L.armR.rotation.z = 0.06;
    if (st.sip > 0) { L.armR.rotation.x = -1.62 * Math.min(1.12, st.sip); L.armR.rotation.z = -0.5 * Math.min(1, st.sip); person.body.rotation.x = 0.1 * Math.max(0, st.sip - 0.6) * 2.5; } // hand to mouth, head back
    if (st.carry) L.armL.rotation.x = L.armR.rotation.x = -2.95; // both arms up, holding it overhead
    if (!st.ground) { L.legL.rotation.x = 0.5; L.legR.rotation.x = -0.3; L.armL.rotation.x = L.armR.rotation.x = -0.9; }

    // camera
    pivot.set(pos.x, pos.y + EYE, pos.z);
    dir.set(Math.sin(st.camYaw) * Math.cos(st.camPitch), -Math.sin(st.camPitch), Math.cos(st.camYaw) * Math.cos(st.camPitch));
    let free = first ? 0 : (world.boom?.() ?? BOOM) * (run && speed > WALK ? 1.1 : 1);
    for (let d = 0.25; d <= free; d += 0.2) { p.copy(pivot).addScaledVector(dir, d); if (world.solid(p.x, p.y, p.z)) { free = Math.max(0, d - 0.45); break; } }
    if (st.mode === 'auto' && free < 1.0) free = 0; // auto: no room for a body in front of the lens, so go to the eyes
    st.boom += (free - st.boom) * (1 - Math.exp(-dt * (free < st.boom ? 16 : 3.5)));
    camera.position.copy(pivot).addScaledVector(dir, st.boom);
    if (st.boom < 0.3) camera.position.addScaledVector(fwd, 0.12);
    camera.rotation.set(st.camPitch, st.camYaw, 0, 'YXZ');
    rig.visible = st.boom > 0.75;
    const fov = (camera.aspect < 1 ? 74 : 56) + (run && speed > WALK ? 4 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  }

  return {
    rig, pos, vel, state: st, update, jump, fwd, limbs: L,
    go(x, z, y = 0.6) { pos.set(x, world.groundAt(x, z, y), z); vel.set(0, 0, 0); st.vy = 0; st.ground = true; },
    look(yaw, pitch = st.camPitch) { st.camYaw = yaw; st.camPitch = pitch; },
  };
}
