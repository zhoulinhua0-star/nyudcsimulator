// online.js: other real people in the building. There is no game server: browsers find each other through public
// relays and then talk directly (WebRTC, via the trystero library), which is why it is opt-in: peers can see each
// other's IP address. What is shared is small: a name, a look, and where you are a few times a second.
// The world itself (mattresses, glass, doors) is not shared; each player has their own.
import * as THREE from 'three';
import { makePerson, pose } from './figure.js';

const HEX = /^#[0-9a-f]{6}$/i, STYLES = ['short', 'long', 'bun', 'afro', 'bald'];
// never trust what arrives: only known keys, only colours that are colours, a short plain name
export function cleanLook(o = {}) {
  const c = (v, d) => (typeof v === 'string' && HEX.test(v) ? v : d);
  return { name: String(o.name || 'Student').replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 20) || 'Student', top: c(o.top, '#57068c'), legs: c(o.legs, '#23252c'), skin: c(o.skin, '#d9a784'), hair: c(o.hair, '#2a2220'),
    style: STYLES.includes(o.style) ? o.style : 'short', hood: o.hood !== false, build: o.build === 0.92 || o.build === 1.06 ? o.build : 1 };
}
export function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.font = '600 44px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(10,6,18,0.75)'; x.strokeText(text, 256, 50); x.fillStyle = '#ffffff'; x.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true })); s.scale.set(1.5, 0.28, 1); s.position.y = 2.02; s.layers.set(1);
  return s;
}

// what someone just said, floating over their head; and how to take a tag away again without leaking its picture
export function speechTag(text) { const s = nameTag(text.length > 34 ? text.slice(0, 33) + '…' : text); s.position.y = 2.34; s.scale.set(2.3, 0.43, 1); return s; }
export function dropTag(parent, s) { parent.remove(s); s.material.map?.dispose(); s.material.dispose(); }

export async function createOnline({ scene, interior, me, onCount, onChat, toast }) {
  let lib;
  try { lib = await import('https://esm.sh/trystero@0.21.6'); } catch (e) { console.warn('online: could not load', e); toast('Online play is unavailable right now. You are playing solo.'); return null; }
  const room = lib.joinRoom({ appId: 'nyudcsimulator-l-street' }, 'campus'), peers = new Map();
  const [sendLook, onLook] = room.makeAction('look'), [sendAt, onAt] = room.makeAction('at'), [sendChat, getChat] = room.makeAction('chat');
  const tidy = t => String(t ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 140);
  // take something out of the scene and give back what it held on the graphics card: a figure's own shapes, a tag's
  // or a bubble's picture. (Figures share one material, so that stays.) Without this every message and every change
  // of clothes would stay in memory for good.
  const drop = (parent, o) => { parent.remove(o); o.traverse(n => { if (n.isMesh) { if (!n.geometry.userData.shared) n.geometry.dispose(); } else if (n.isSprite) { n.material.map?.dispose(); n.material.dispose(); } }); };
  const bubble = (p, text) => { if (p.bubble) drop(p.g, p.bubble); p.bubble = speechTag(text); p.g.add(p.bubble); p.bubbleUntil = performance.now() + 5000; };
  getChat((t, id) => { // at most two lines a second from anyone: a peer is a stranger's browser, and can send as fast as it likes
    const p = peers.get(id), text = tidy(t), now = performance.now(); if (!p || !text || now - p.heard < 500) return;
    p.heard = now; bubble(p, text); onChat(p.name, text);
  });
  const count = () => onCount(peers.size + 1);
  const put = (id, look) => {
    const old = peers.get(id); if (old) drop(scene, old.g);
    const L = cleanLook(look), fig = makePerson(L), g = new THREE.Group(); g.add(fig.group, nameTag(L.name)); g.visible = false; scene.add(g);
    peers.set(id, { g, fig, name: L.name, at: old?.at || null, heard: old?.heard || 0, phase: 0, amp: 0, seen: false });
    if (!old) { toast(`${L.name} is on campus.`); count(); }
  };
  room.onPeerJoin(id => sendLook(me.look(), id));
  room.onPeerLeave(id => { const p = peers.get(id); if (p) { drop(scene, p.g); peers.delete(id); toast(`${p.name} left.`); count(); } });
  onLook((look, id) => put(id, look));
  onAt((a, id) => { const p = peers.get(id); if (p && Array.isArray(a) && a.length >= 7 && a.length <= 12 && a.every(Number.isFinite)) p.at = a; });
  count();
  let clock = 0;
  return {
    get count() { return peers.size + 1; },
    relook() { sendLook(me.look()); },
    say(text) { const t = tidy(text); if (t) { sendChat(t); onChat(cleanLook(me.look()).name, t, true); } },
    leave() { try { room.leave(); } catch { /* already gone */ } for (const p of peers.values()) drop(scene, p.g); peers.clear(); },
    update(dt) {
      if ((clock += dt) > 0.11) { clock = 0; sendAt(me.at()); } // about nine times a second
      for (const p of peers.values()) {
        if (p.bubble && performance.now() > p.bubbleUntil) { drop(p.g, p.bubble); p.bubble = null; }
        const a = p.at; if (!a) continue; // [x, y, z, yaw, speed, level or -9 outside, flags]
        if (!p.seen) { p.g.position.set(a[0], a[1], a[2]); p.seen = true; }
        const k = 1 - Math.exp(-dt * 9), moved = Math.hypot(a[0] - p.g.position.x, a[2] - p.g.position.z);
        p.g.position.x += (a[0] - p.g.position.x) * k; p.g.position.y += (a[1] - p.g.position.y) * k; p.g.position.z += (a[2] - p.g.position.z) * k;
        p.fig.group.rotation.y += Math.atan2(Math.sin(a[3] - p.fig.group.rotation.y), Math.cos(a[3] - p.fig.group.rotation.y)) * Math.min(1, dt * 10);
        const sp = Math.min(9, a[4]); p.phase = (p.phase + sp * dt / 2.9) % 1; p.amp += ((moved > 6 ? 0 : Math.min(1, sp / 4)) - p.amp) * Math.min(1, dt * 8);
        pose(p.fig, { phase: p.phase, amp: p.amp, run: sp > 5, carry: (a[6] & 1) === 1, t: performance.now() / 1000 });
        p.g.visible = a[5] < -5 ? true : !!interior.levels[a[5]]?.group.visible; // indoors: only if that floor is the one being drawn
      }
    },
  };
}
