// player.js: the student and the camera.
//
// - WASD / arrows walk relative to the camera, Shift runs, Space jumps, V switches the camera. On touch screens the
//   left half of the screen is a floating stick and the right half turns the view.
// - Velocity eases toward what the keys ask for, so starts, stops and turns are soft. Step phase advances by the
//   distance walked, so feet never slide.
// - Camera: 'auto' and 'third' ride a boom over the shoulder that slides in smoothly when a wall is in the way and
//   becomes a first-person view when there is no room; 'first' is always at eye height.
import * as THREE from 'three';
import { makePerson, pose } from './figure.js';

// Jumping: a held press goes about a metre up, a tap is a hop (the rise is cut short on release), and there is one more
// jump to be had in the air. A press just before landing, or just after walking off an edge, still counts.
const JUMP = 4.4, AIR_JUMP = 4.0, CUT = 1.6, COYOTE = 0.12, BUFFER = 0.12, HEAD = 1.8, CRASH = 6.0, DIVE = 0.5;
const G = 9.81, BIKE = 6.2, BIKE_FAST = 10.5, R = 0.35, WALK = 4.0, RUN = 8.2, STRIDE = 1.45, BOOM = 4.6, EYE = 1.62;

export { makePerson };

export function createPlayer({ camera, dom, world, look, keymap = () => ({ fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space' }) }) {
  const pos = new THREE.Vector3(), vel = new THREE.Vector3();
  const st = { tumble: 0, lying: 0, impact: 0, dip: 0, crash: 0, ride: null, lean: 0, crank: 0, speed: 0, sip: 0, boost: 1, jumpV: JUMP, jumpBoost: 1, jumps: 0, coyote: 0, buffer: 0, held: false, rising: false, tuck: 0, noAir: false, camDrop: 0, dive: null, flat: 0, greet: 0, wave: false, reach: 0, auto: null, noclip: false, carry: false, yaw: 0, camYaw: 0, camPitch: -0.12, vy: 0, ground: true, phase: 0, amp: 0, boom: BOOM, mode: 'auto', punch: 0, active: false, slow: 1 };
  const keys = new Set(), touch = { x: 0, y: 0, id: null, ox: 0, oy: 0, look: null, lx: 0, ly: 0 };
  let person = makePerson(look); const rig = new THREE.Group(); rig.add(person.group);

  // ---- input
  const jump = () => { if (st.active && !st.ride && !st.lying && !st.auto) { st.buffer = BUFFER; st.held = true; } }; // the press; update() decides what it becomes
  const jumpEnd = () => { st.held = false; if (st.rising && st.vy > CUT) st.vy = CUT; };                              // the release: let go early and it is a hop
  const launch = (v, air) => { st.vy = st.held ? v : Math.max(CUT, v * 0.62); st.ground = false; st.coyote = st.buffer = 0; st.rising = true; if (air) { st.jumps++; st.tuck = 1; } };
  addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); if (e.target?.tagName === 'INPUT') return; if (e.code === keymap().jump) { e.preventDefault(); jump(); } });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === keymap().jump) jumpEnd(); });
  addEventListener('blur', () => { keys.clear(); jumpEnd(); });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement !== dom || !st.active) return;
    st.camYaw -= e.movementX * 0.0023;
    st.camPitch = Math.min(1.1, Math.max(-1.25, st.camPitch - e.movementY * 0.0023));
  });
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  dom.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !st.active) return;
    if (e.clientX < innerWidth * 0.45 && touch.id === null) {
      touch.id = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; try { dom.setPointerCapture(e.pointerId); } catch { /* an old browser: the window listeners below still hear the finger lift */ }
      stick.style.left = `${e.clientX}px`; stick.style.top = `${e.clientY}px`; stick.classList.add('on'); knob.style.transform = '';
    } else if (touch.look === null) { touch.look = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; try { dom.setPointerCapture(e.pointerId); } catch { /* as above */ } }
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
  // A finger that comes up over a button or a message, or that the browser takes for itself (a text selection in an
  // in-app browser, a system gesture), must still let go of the stick: hear it end anywhere, and when the page loses the
  // screen or the focus, let go of everything. Otherwise the stick stays on, dead, and no new touch can take it.
  const letGo = () => { touch.id = null; touch.look = null; touch.x = touch.y = 0; stick.classList.remove('on'); };
  addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); dom.addEventListener('lostpointercapture', end);
  addEventListener('blur', letGo); addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  addEventListener('touchend', e => { if (!e.touches.length) letGo(); }, { passive: true, capture: true }); addEventListener('touchcancel', letGo, { passive: true, capture: true }); // no finger is on the glass: nothing can be held

  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3(), pivot = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3();
  function update(dt) {
    dt = Math.min(dt, 0.05);
    fwd.set(-Math.sin(st.camYaw), 0, -Math.cos(st.camYaw)); right.set(-fwd.z, 0, fwd.x);
    want.set(0, 0, 0);
    let run = false;
    if (st.active) {
      const k = c => keys.has(c);
      const km = keymap(), mx = (k(km.right) || k('ArrowRight') ? 1 : 0) - (k(km.left) || k('ArrowLeft') ? 1 : 0) + touch.x;
      const mz = (k(km.fwd) || k('ArrowUp') ? 1 : 0) - (k(km.back) || k('ArrowDown') ? 1 : 0) - touch.y;
      want.addScaledVector(fwd, mz).addScaledVector(right, mx);
      const len = want.length();
      run = k(km.run) || k('ShiftRight') || Math.hypot(touch.x, touch.y) > 0.92;
      if (len > 0.05) want.multiplyScalar(Math.min(1, len) / len * (run && !(st.hurt > 0) ? RUN : WALK) * st.slow * st.boost * (st.hurt > 0 ? 0.62 : 1) * (1 - 0.75 * st.dip)); /* hurt: a limp, and no running, until it wears off */ else want.set(0, 0, 0);
    }
    const x0 = pos.x, z0 = pos.z;
    if (st.dive) { // head first through an opening too low to walk through: up to it, flat, through, and out the other side
      const d = st.dive; d.t = Math.min(1, d.t + dt / DIVE); const e = d.t * d.t * (3 - 2 * d.t), up = Math.min(1, d.t / 0.45);
      pos.x = d.x0 + (d.x - d.x0) * e; pos.z = d.z0 + (d.z - d.z0) * e; pos.y = d.y0 + (d.y - d.y0) * up * (2 - up);
      st.flat = Math.min(1, d.t / 0.3); st.vy = 0; st.ground = false; st.rising = false; st.yaw = d.dir > 0 ? Math.PI : 0; vel.set(0, 0, d.dir * 2.4);
      if (d.t >= 1) st.dive = null;
    } else {
      if (st.auto) { // walking itself somewhere (into an elevator, say): straight to the spot, then report back
        const dx = st.auto.x - pos.x, dz = st.auto.z - pos.z, d = Math.hypot(dx, dz), a = st.auto;
        // It always arrives. Whatever the game is waiting on this walk for (an elevator's doors, a card reader), it must not wait
        // for ever because something stood in the way: no nearer for most of a second, or too long altogether, and you are simply there.
        a.t = (a.t || 0) + dt; if (a.best === undefined || d < a.best - 0.015) { a.best = d; a.stall = 0; } else a.stall = (a.stall || 0) + dt;
        if (d < 0.07 || a.stall > 0.7 || a.t > 7) { pos.x = st.auto.x; pos.z = st.auto.z; vel.set(0, 0, 0); want.set(0, 0, 0); const done = st.auto.done; st.auto = null; done?.(); }
        else { want.set(dx / d, 0, dz / d).multiplyScalar(Math.min(WALK * 0.75, d / dt)); vel.copy(want); }
      }
      if (st.ride && !st.auto) { // on the bike. Real numbers: about 2 m/s2 of push from the legs, brakes near 6 m/s2, a slow coast
        // down, turning limited by grip (sideways acceleration under ~4.5 m/s2), and the lean angle a turn at that speed needs.
        const b = st.ride, goal = want.length(), top = run ? (b.fast || BIKE_FAST) : (b.top || BIKE); let rate = 0;
        if (goal > 0.1) {
          const a = Math.atan2(-want.x, -want.z), d = Math.atan2(Math.sin(a - st.yaw), Math.cos(a - st.yaw));
          if (Math.abs(d) > 2.2 && st.speed > 0.6) st.speed = Math.max(0, st.speed - 6.2 * dt);            // pulling back: brake
          else { const grip = b.stand ? 3.4 : 4.5, to = Math.sign(d) * Math.min(Math.abs(d) * 4, Math.min(2.4, grip / Math.max(st.speed, 0.8))); st.steer = (st.steer || 0) + (to - (st.steer || 0)) * Math.min(1, dt * 7); rate = st.steer; st.yaw += rate * dt; /* the turn is eased into, as a hand turns a bar: not thrown over all at once; and a scooter's small wheels hold less than a bike's */ st.speed += Math.max(-1.2 * dt, Math.min(top - st.speed, 2.1 * dt)); }
        } else { st.steer = (st.steer || 0) * Math.max(0, 1 - dt * 6); st.speed = Math.max(0, st.speed - (0.3 + 0.012 * st.speed * st.speed) * dt); }                 // coasting: rolling drag plus air
        st.lean += (-Math.atan(st.speed * rate / G) - st.lean) * Math.min(1, dt * 4);
        st.pushing = goal > 0.1 && st.speed < 2.6; if (b.fork) b.fork.rotation.y = Math.max(-0.5, Math.min(0.5, rate * 0.9 / Math.max(st.speed, 1.6))); // the bar turns with the steering; from a standstill you kick off
        want.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)).multiplyScalar(st.speed); vel.copy(want);
        st.crank += st.speed * dt * (goal > 0.1 ? 2.4 : 0.3); for (const w of b.wheels) w.rotation.x -= st.speed * dt / 0.34;
      } else
      vel.lerp(want, 1 - Math.exp(-dt * (!st.ground ? (st.glide ? 2.4 : 0.9) : want.lengthSq() ? 9 : 12))); // ease in, ease out a little quicker; in the air you keep the momentum you left the ground with
      pos.x += vel.x * dt; pos.z += vel.z * dt;
      if (!st.ground && !st.ride && !st.noclip && world.crash && Math.hypot(vel.x, vel.z) >= CRASH) world.crash(pos, z0); // through the glass, action-film style
      if (!st.noclip) world.collide(pos, st.ride ? 0.5 : R);
      if (!st.noclip && world.solid(pos.x, pos.y + 1, pos.z) && !world.solid(x0, pos.y + 1, z0)) { pos.x = x0; pos.z = z0; } // wedged between two things that each pushed you into the other: you simply do not go there
      if (st.ride && world.noRide(pos)) { pos.x = x0; pos.z = z0; st.speed *= 0.2; } // bikes stay outside
      if (st.ride && st.speed > 5.2 && Math.hypot(pos.x - x0, pos.z - z0) < st.speed * dt * 0.35) st.crash = st.speed; // rode into something solid, fast
      let g = world.groundAt(pos.x, pos.z, pos.y);
      if (st.flat) { // after a dive: stay flat until there is room to stand
        const room = world.ceilingAt(pos.x, pos.z, pos.y) - pos.y, target = st.ground ? 0 : Math.max(0, Math.min(1, (HEAD + 0.15 - room) / 0.5));
        st.flat += Math.max(-dt * 5, Math.min(dt * 8, target - st.flat)); if (st.flat < 0.01) st.flat = 0;
      }
      const head = (HEAD + (st.carry ? 0.45 : 0)) * (1 - st.flat) + 0.6 * st.flat; // a mattress on your head makes you taller; flat out, you are not tall at all
      // in the air, something lower than your head is a wall: a door header, the edge of the canopy. You stop, drop, and walk under.
      if (!st.noclip && pos.y > g + 0.05 && pos.y + head > world.ceilingAt(pos.x, pos.z, pos.y) + 0.02) { pos.x = x0; pos.z = z0; vel.x *= 0.2; vel.z *= 0.2; g = world.groundAt(pos.x, pos.z, pos.y); }
      st.buffer = Math.max(0, st.buffer - dt); st.coyote = st.ground ? COYOTE : Math.max(0, st.coyote - dt);
      if (st.buffer > 0 && st.active && !st.ride && !st.auto) {
        if (st.ground || (st.coyote > 0 && !st.noAir)) launch(st.jumpV * st.jumpBoost, false);
        else if (st.jumps < 1 && !st.noAir) launch(AIR_JUMP, true);
      }
      const feet = pos.y;
      if (st.glide && st.vy < 0) st.vy += (-st.glide - st.vy) * Math.min(1, dt * 4.2); else st.vy -= G * dt; // under a canopy you sink at its speed, eased into: the jolt of it opening, not a wall
      pos.y += st.vy * dt;
      if (st.vy <= 0) st.rising = false;
      const c = st.noclip ? Infinity : world.ceilingAt(pos.x, pos.z, feet);
      if (pos.y + head > c) { pos.y = Math.max(g, c - head); if (st.vy > 0) st.vy = 0; } // a ceiling stops a jump the way the ground stops a fall; under something as low as your head there is no jumping at all
      if (pos.y <= g) { if (!st.ground && st.vy < -3.6) { st.impact = -st.vy; st.dip = Math.min(1, -st.vy / 11); } pos.y = g; st.vy = 0; st.ground = true; st.jumps = 0; st.rising = false; } // landing: the speed you hit at decides what it costs
      else if (st.ground && pos.y - g < 0.45 && st.vy <= 0) { pos.y = g; st.vy = 0; }
      else st.ground = false;
      if (!st.ground && !st.noclip && !st.ride) world.collide(pos, R); // in the air your height has just changed, and what you fit through depends on it: falling past the edge of a floor, the wall below the window is in the way now, not next frame

      if (!st.ground && !st.noclip && !st.ride && !st.carry && world.slot) { const g = world.slot(pos, want); if (g) { const dir = Math.sign(g.z - pos.z); st.dive = { t: 0, x0: pos.x, y0: pos.y, z0: pos.z, x: pos.x, y: g.y0 + 0.08, z: g.z + dir * (dir > 0 ? 0.75 : 1.15), dir }; } }
    }
    const moved = Math.hypot(pos.x - x0, pos.z - z0), speed = moved / dt;
    const first = st.mode === 'first';
    if (first) st.yaw = st.camYaw;
    else if (!st.ride && speed > 0.3 && vel.lengthSq() > 0.09) { const a = Math.atan2(-vel.x, -vel.z); st.yaw += Math.atan2(Math.sin(a - st.yaw), Math.cos(a - st.yaw)) * Math.min(1, dt * 11); }
    st.runK = (st.runK || 0) + ((speed > WALK * 1.2 && !st.ride ? 1 : 0) - (st.runK || 0)) * Math.min(1, dt * 7); /* a walk becomes a run over a few steps */
    st.phase = (st.phase + moved / (STRIDE * (1 + 0.7 * st.runK) * 2)) % 1;
    st.amp += (Math.min(1, speed / WALK) - st.amp) * Math.min(1, dt * 10);
    if (st.hurt > 0) st.hurt = Math.max(0, st.hurt - dt);
    st.punch = Math.max(0, st.punch - dt * 3.2); st.tuck = Math.max(0, st.tuck - dt * 2.4); st.greet = Math.max(0, st.greet - dt * 1.3); st.dip = Math.max(0, st.dip - dt * 1.5);
    const t = performance.now() / 1000;
    rig.position.copy(pos); rig.rotation.set(0, st.yaw + (st.twirl || 0), st.ride ? st.lean : 0, 'YXZ');
    pose(person, { phase: st.phase, amp: st.ride ? 0 : st.amp /* on a scooter you stand still while the street goes by: no stride */, run: st.runK, air: !st.ground && !st.ride, hang: st.glide && !st.ground ? 1 : 0, tuck: st.tuck, flat: st.flat, greet: st.greet, wave: st.wave, reach: st.reach, ride: st.ride && !st.ride.stand ? st.crank : null, scoot: st.ride && st.ride.stand ? { v: st.speed, bar: st.ride.fork ? st.ride.fork.rotation.y : 0, push: st.pushing ? 1 : 0, lean: st.lean } : null, carry: st.carry, punch: st.punch, sip: st.sip, t });

    // camera
    person.body.position.y -= st.dip * 0.24; person.limbs.shinL.rotation.x -= st.dip * 0.7; person.limbs.shinR.rotation.x -= st.dip * 0.7; person.limbs.legL.rotation.x += st.dip * 0.5; person.limbs.legR.rotation.x += st.dip * 0.5; // knees take the landing
    { const up = st.ground || st.ride ? 0 : Math.max(0, pos.y - world.groundAt(pos.x, pos.z, pos.y + 0.1)), k = 1 / (1 + up * 0.5); person.shadow.visible = !st.lying && !st.tumble && !st.flat; if (st.hop > 0) { st.hop = Math.max(0, st.hop - dt * 2.8); const k = Math.sin(st.hop * Math.PI); person.body.position.y += 0.26 * k; person.limbs.legL.rotation.x += 0.5 * k; person.limbs.shinL.rotation.x -= 0.9 * k; person.limbs.legR.rotation.x += 0.3 * k; person.limbs.shinR.rotation.x -= 0.7 * k; } /* a hop on the spot, for when you are held in place (hopscotch) */ person.shadow.position.y = 0.02 - up; person.shadow.scale.setScalar(k); } // in a jump the shadow stays on the floor and draws in
    person.group.rotation.x = st.lying ? -Math.PI / 2 * st.lying : st.tumble; person.group.position.y = st.lying ? 0.14 * st.lying : st.tumble ? 0.5 : 0; // head over heels in the air, flat on the pavement after
    if (st.flat) { person.group.rotation.x = -Math.PI / 2 * st.flat; person.group.position.y = 0.3 * st.flat; } person.group.position.z = 0.9 * st.flat; // a dive: flat, head first, the body centred on where you are
    pivot.set(pos.x, pos.y + EYE - st.dip * 0.3 - st.lying * 1.0 - st.flat * 1.1 + (st.lift || 0), pos.z); // (lift: under a parachute the camera looks at the middle of the whole thing, person and cloth)
    dir.set(Math.sin(st.camYaw) * Math.cos(st.camPitch), -Math.sin(st.camPitch), Math.cos(st.camYaw) * Math.cos(st.camPitch));
    // jumping under a ceiling: the camera stays below it and lets the figure rise in the frame, instead of following it up into the plaster
    const cap = world.ceilingAt(pos.x, pos.z, pos.y) - 0.34 - Math.max(0, dir.y) * st.boom, over = !st.ground && Number.isFinite(cap) ? Math.max(0, pivot.y - cap) : 0;
    st.camDrop = over > st.camDrop ? over : st.camDrop + (over - st.camDrop) * Math.min(1, dt * 9); pivot.y -= st.camDrop;
    let free = first && !world.carBoom ? 0 : world.carBoom || (world.boom?.() ?? (st.ride ? BOOM * 1.25 : BOOM)) * (run && speed > WALK ? 1.1 : 1);
    for (let d = 0.15, reach = free; ; d += 0.1) { const at = Math.min(d, reach); p.copy(pivot).addScaledVector(dir, at); if (world.solid(p.x, p.y, p.z)) { free = Math.max(0, at - 0.45); break; } if (at === reach) break; } // every 10 cm, and the far end itself: a table edge is thinner than a stride
    if (st.boom > free + 0.2) st.boom = free + 0.2; // never a frame with the lens in the wall: easing is for looks, this is for the plaster
    if (st.mode === 'auto' && free < 1.0) free = 0; // auto: no room for a body in front of the lens, so go to the eyes
    st.boom += (free - st.boom) * (1 - Math.exp(-dt * (free < st.boom ? 16 : 3.5)));
    camera.position.copy(pivot).addScaledVector(dir, st.boom);
    while (st.boom > 0 && world.solid(camera.position.x, camera.position.y, camera.position.z)) { st.boom = Math.max(0, st.boom - 0.15); camera.position.copy(pivot).addScaledVector(dir, st.boom); } // the last word: wherever the easing left it, the lens does not end a frame inside something (the corner of a wardrobe can sit between two samples)
    if (st.boom < 0.3) { camera.position.addScaledVector(fwd, 0.12); if (world.solid(camera.position.x, camera.position.y, camera.position.z)) camera.position.addScaledVector(fwd, -0.12); }
    camera.rotation.set(st.camPitch, st.camYaw, 0, 'YXZ');
    rig.visible = st.boom > 0.75 && !st.hidden; // (hidden: sitting in a car)
    const fov = (camera.aspect < 1 ? 74 : 56) + (run && speed > WALK ? 4 : 0) + (st.ride ? st.speed * 0.7 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  }

  return {
    rig, pos, vel, state: st, update, jump, jumpEnd, fwd, get limbs() { return { ...person.limbs, hand: person.handR }; },
    setLook(o) { rig.remove(person.group); person.group.traverse(n => { if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose(); }); person = makePerson(o); rig.add(person.group); }, // the old figure's shapes go back to the graphics card
    go(x, z, y = 0.6) { pos.set(x, world.groundAt(x, z, y), z); vel.set(0, 0, 0); st.vy = 0; st.ground = true; },
    look(yaw, pitch = st.camPitch) { st.camYaw = yaw; st.camPitch = pitch; },
  };
}
