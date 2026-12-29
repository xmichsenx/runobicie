// Efekty: cząsteczki komiksowe, fale uderzeniowe, pioruny, odłamki, światła, runy.
import * as THREE from 'three';
import { L_FX } from './pipeline.js';
import { SHAPES, resample } from './shapes.js';
import { inkMat } from './ink.js';
import { jitter } from './arena.js';

export const SH = { PUFF: 0, GLOW: 1, STAR: 2, SHARD: 3, BURST: 4, CROSS: 5 };
const MAX = 2600;
const _c = new THREE.Color(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const rnd = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(scene) {
    this.scene = scene; this.t = 0;
    // --- cząsteczki ---
    const g = new THREE.BufferGeometry();
    const A = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a.array; };
    this.pos = A('position', 3); this.col = A('col', 4); this.dat = A('dat', 4); // dat: rozmiar, kształt, obrót, additive
    this.g = g; this.P = []; this.n = 0;
    this.pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { H: { value: 800 } },
      vertexShader: `attribute vec4 col, dat; varying vec4 vC, vD; uniform float H;
        void main(){ vC = col; vD = dat; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(1000., dat.x * smoothstep(.35, 3.4, -mv.z) * H * projectionMatrix[1][1] * .5 / max(.05, -mv.z)); }`,
      fragmentShader: `varying vec4 vC, vD;
        float h(float n){ return fract(sin(n*91.7)*4375.5); }
        void main(){
          vec2 p = gl_PointCoord * 2. - 1.; float s = sin(vD.z), c = cos(vD.z); p = mat2(c,-s,s,c) * p;
          float r = length(p), a = 0., ink = 0.; vec3 col = vC.rgb; int k = int(vD.y + .5); float an = atan(p.y, p.x);
          if (k == 0) { float R = .74 + .15 * abs(sin(an*4. + vD.z*2.)) + .08*sin(an*2. + vD.z); a = step(r, R); ink = step(R - .13, r); col *= p.y + p.x*.4 > .1 ? .62 : 1.; }
          else if (k == 1) { a = pow(max(0., 1. - r), 2.2); }
          else if (k == 2) { float d = pow(abs(p.x), .55) + pow(abs(p.y), .55); a = step(d, .95); col = mix(col, vec3(1.) * max(max(col.r,col.g),col.b), step(d, .55)); }
          else if (k == 3) { float d = abs(p.x)*3.2 + abs(p.y); a = step(d, .95); ink = step(.68, d); }
          else if (k == 4) { float sec = floor(an / .5236 + .5), f = abs(an / .5236 + .5 - sec - .5) * 2.; float R = mix(.62 + .36*h(mod(sec,12.)+floor(vD.z*7.)), .45, f); a = step(r, R); ink = step(R - .09, r); col = mix(col * 2.2 + .25, col, step(R*.52, r)); }
          else { a = step(min(abs(p.x), abs(p.y)), .24) * step(max(abs(p.x), abs(p.y)), .85); ink = a * step(.14, min(abs(p.x), abs(p.y))); }
          a *= vC.a; if (a < .01) discard;
          col = mix(col, vec3(.015,.01,.02), ink);
          gl_FragColor = vec4(col * a, a * (1. - vD.w));
        }`,
    });
    const pts = new THREE.Points(g, this.pm); pts.frustumCulled = false; pts.layers.set(L_FX); pts.renderOrder = 5; scene.add(pts);

    // --- fale ---
    this.rings = Array.from({ length: 12 }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, s: { value: 0 } },
        vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 u; uniform vec3 c; uniform float k, s;
          void main(){ float r = length(u), a = atan(u.y,u.x); float w = .2*(1.-k)+.015; float j = sin(a*13.+s)*.02 + sin(a*29.+s*2.)*.015;
            float d = abs(r - (.9 - w) + j); if (d > w || k >= 1.) discard; float ink = step(w*.62, d); gl_FragColor = vec4(mix(c*1.7, vec3(.015,.01,.02), ink), 1.); }`,
      }));
      m.layers.set(L_FX); m.visible = false; scene.add(m); return { m, t: 1, dur: 1, r: 1 };
    });
    // --- odłamki z konturem ---
    const D = 70;
    this.deb = { n: D, i: 0, list: Array.from({ length: D }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3(), s: 0 })) };
    this.deb.mesh = new THREE.InstancedMesh(jitter(new THREE.DodecahedronGeometry(1, 0), 0.25, 4), inkMat({ tex: 'stone', color: 0xffffff, local: true, scale: 0.4 }), D);
    this.deb.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(D * 3).fill(1), 3);
    this.deb.mesh.frustumCulled = false; this.deb.mesh.castShadow = true; scene.add(this.deb.mesh);
    // --- światła ---
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.6); scene.add(l); return { l, i: 0, d: 1 }; });
    this.li = 0;
    // --- pioruny ---
    this.bolts = Array.from({ length: 6 }, () => {
      const mk = (c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(28 * 2 * 3), 3)); const ix = []; for (let i = 0; i < 27; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthWrite: false, transparent: true, fog: false })); m.frustumCulled = false; m.layers.set(L_FX); m.visible = false; scene.add(m); return m; };
      const o = { a: mk(new THREE.Color(0.02, 0.01, 0.04)), b: mk(new THREE.Color(2.2, 1.5, 4)), c: mk(new THREE.Color(5, 5, 6)), life: 0, from: new THREE.Vector3(), to: new THREE.Vector3() };
      o.a.renderOrder = 6; o.b.renderOrder = 7; o.c.renderOrder = 8; return o;
    });
    // --- ślady po wybuchach ---
    const sc = document.createElement('canvas'); sc.width = sc.height = 256; const x = sc.getContext('2d'); x.translate(128, 128);
    for (let k = 0; k < 2; k++) { x.fillStyle = k ? 'rgba(18,10,22,.95)' : 'rgba(40,18,24,.6)'; x.beginPath(); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283, r = (i % 2 ? rnd(80, 122) : rnd(45, 66)) * (k ? 0.72 : 1); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); }
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    this.scorch = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.layers.set(L_FX); m.visible = false; scene.add(m); return m; });
    this.sci = 0;
  }

  emit(o) {
    const n = o.n ?? 1;
    for (let i = 0; i < n; i++) {
      if (this.P.length >= MAX) return;
      const s = o.spread ?? 0;
      _v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (_v.lengthSq() > 1) _v.normalize();
      const ps = o.jit ?? 0;
      this.P.push({
        x: o.pos.x + rnd(-ps, ps), y: o.pos.y + rnd(-ps, ps), z: o.pos.z + rnd(-ps, ps),
        vx: (o.vel?.x ?? 0) + _v.x * s, vy: (o.vel?.y ?? 0) + _v.y * s, vz: (o.vel?.z ?? 0) + _v.z * s,
        c: Array.isArray(o.color) ? o.color[(Math.random() * o.color.length) | 0] : o.color, k: o.bright ?? 1, s0: (o.size ?? 0.2) * rnd(0.7, 1.3), s1: o.size1 ?? 0, life: 0, max: (o.life ?? 0.5) * rnd(0.7, 1.3),
        sh: o.shape ?? 0, r: rnd(0, 6.28), vr: rnd(-1, 1) * (o.spin ?? 2), add: o.add ?? 0, g: o.grav ?? 0, dr: o.drag ?? 0, a: o.alpha ?? 1, fade: o.fade ?? 0,
      });
    }
  }
  ring(pos, r, color, dur = 0.4, normal = null) {
    const o = this.rings.reduce((a, b) => (b.t / b.dur > a.t / a.dur ? b : a));
    o.t = 0; o.dur = dur; o.r = r; o.face = !normal; o.m.position.copy(pos); o.m.visible = true; o.m.material.uniforms.c.value.set(color); o.m.material.uniforms.s.value = Math.random() * 9;
    if (normal) o.m.quaternion.setFromUnitVectors(_v.set(0, 0, 1), normal);
  }
  light(pos, color, i = 40, d = 0.3) { const o = this.lights[this.li++ % 3]; o.l.position.copy(pos); o.l.color.set(color); o.i = i; o.d = d; o.t = 0; }
  debris(pos, n, color, speed = 6, size = 0.12) {
    for (let i = 0; i < n; i++) { const d = this.deb.list[this.deb.i]; d.life = rnd(1.4, 2.6); d.p.copy(pos); d.v.set(rnd(-1, 1), rnd(0.3, 1.4), rnd(-1, 1)).multiplyScalar(speed * rnd(0.5, 1)); d.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); d.s = size * rnd(0.5, 1.5); this.deb.mesh.setColorAt(this.deb.i, _c.set(color)); this.deb.i = (this.deb.i + 1) % this.deb.n; }
    this.deb.mesh.instanceColor.needsUpdate = true;
  }
  mark(pos, normal, size) {
    const m = this.scorch[this.sci++ % this.scorch.length]; m.visible = true; m.position.set(pos.x + normal.x * 0.015, pos.y + normal.y * 0.015, pos.z + normal.z * 0.015);
    m.quaternion.setFromUnitVectors(_v.set(0, 0, 1), normal); m.rotateZ(Math.random() * 6); m.scale.setScalar(size);
  }
  lightning(a, b, life = 0.32) { const o = this.bolts.reduce((p, q) => (q.life < p.life ? q : p)); o.from.copy(a); o.to.copy(b); o.life = life; o.tick = 0; }

  explosion(pos, r, color, color2) {
    this.emit({ pos, color, size: r * 1.9, size1: r * 2.3, life: 0.16, shape: SH.BURST, bright: 1.6, spin: 0 });
    this.emit({ pos, n: 16, color: [color, color2], spread: r * 3.6, size: r * 0.42, size1: 0, life: 0.55, shape: SH.PUFF, drag: 4, bright: 1.4 });
    this.emit({ pos, n: 9, color: [0x4a3a4a, 0x6a5560], spread: r * 1.8, size: r * 0.34, size1: r * 0.5, life: 0.95, shape: SH.PUFF, drag: 3, grav: -2.4, fade: 0 });
    this.emit({ pos, n: 18, color: color2, spread: r * 6, size: 0.22, life: 0.55, shape: SH.STAR, drag: 2, grav: 7, bright: 2 });
    this.ring(pos, r * 1.35, color, 0.38); this.light(pos, color, 65, 0.4);
  }

  update(dt, cam, H) {
    this.t += dt; this.pm.uniforms.H.value = H;
    let w = 0; const P = this.P;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; p.life += dt; if (p.life >= p.max) continue;
      const d = Math.exp(-p.dr * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.g > 0) { p.y = 0.03; p.vy *= -0.4; }
      p.r += p.vr * dt; P[w] = p;
      const t = p.life / p.max;
      _c.set(p.c);
      this.pos[w * 3] = p.x; this.pos[w * 3 + 1] = p.y; this.pos[w * 3 + 2] = p.z;
      this.col[w * 4] = _c.r * p.k; this.col[w * 4 + 1] = _c.g * p.k; this.col[w * 4 + 2] = _c.b * p.k; this.col[w * 4 + 3] = p.a * (p.fade ? 1 - t : 1);
      let s = p.s0 + (p.s1 - p.s0) * t; if (p.s1 > p.s0) s *= t > 0.75 ? (1 - t) * 4 : 1;
      this.dat[w * 4] = s; this.dat[w * 4 + 1] = p.sh; this.dat[w * 4 + 2] = p.r; this.dat[w * 4 + 3] = p.add; w++;
    }
    P.length = w; this.g.setDrawRange(0, w);
    for (const k of ['position', 'col', 'dat']) this.g.attributes[k].needsUpdate = true;

    for (const o of this.rings) if (o.m.visible) { o.t += dt; const k = o.t / o.dur; if (k >= 1) o.m.visible = false; const e = 1 - (1 - Math.min(1, k)) ** 3; o.m.scale.setScalar(Math.max(0.01, o.r * e)); o.m.material.uniforms.k.value = k; if (o.face) o.m.quaternion.copy(cam.quaternion); }
    for (const o of this.lights) if (o.i) { o.t += dt; o.l.intensity = o.i * Math.max(0, 1 - o.t / o.d); if (o.t > o.d) { o.i = 0; o.l.intensity = 0; } }
    const M = new THREE.Matrix4();
    this.deb.list.forEach((d, i) => {
      if (d.life > 0) { d.life -= dt; d.v.y -= 18 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < d.s * 0.6) { d.p.y = d.s * 0.6; d.v.y *= -0.35; d.v.x *= 0.7; d.v.z *= 0.7; } d.q.premultiply(_q.setFromAxisAngle(d.ax, Math.min(12, d.v.length() * 1.5) * dt)); }
      const s = d.life > 0 ? d.s * Math.min(1, d.life * 3) : 0; M.compose(d.p, d.q, _v.set(s, s, s)); this.deb.mesh.setMatrixAt(i, M);
    });
    this.deb.mesh.instanceMatrix.needsUpdate = true;
    for (const o of this.bolts) {
      const on = o.life > 0; o.a.visible = o.b.visible = o.c.visible = on; if (!on) continue;
      o.life -= dt; o.tick -= dt; if (o.tick > 0) continue; o.tick = 0.045;
      const dir = new THREE.Vector3().subVectors(o.to, o.from), L = dir.length(); dir.divideScalar(L || 1);
      const mid = new THREE.Vector3().addVectors(o.from, o.to).multiplyScalar(0.5).sub(cam.position);
      const side = new THREE.Vector3().crossVectors(dir, mid).normalize(), up = new THREE.Vector3().crossVectors(dir, side);
      const pts = []; for (let i = 0; i < 28; i++) { const t = i / 27, a = Math.sin(t * Math.PI) ** 0.4 * Math.min(1.1, L * 0.07); pts.push(new THREE.Vector3().lerpVectors(o.from, o.to, t).addScaledVector(side, rnd(-a, a)).addScaledVector(up, rnd(-a, a) * 0.6)); }
      const lifeK = Math.min(1, o.life / 0.16);
      for (const [m, w0] of [[o.a, 0.17], [o.b, 0.105], [o.c, 0.045]]) {
        const p = m.geometry.attributes.position; pts.forEach((q, i) => { const ww = w0 * lifeK * Math.min(1, q.distanceTo(cam.position) / 5) * (0.5 + Math.sin((i / 27) * Math.PI) * 0.6 + (i % 3 === 0 ? 0.3 : 0)); p.setXYZ(i * 2, q.x + side.x * ww, q.y + side.y * ww, q.z + side.z * ww); p.setXYZ(i * 2 + 1, q.x - side.x * ww, q.y - side.y * ww, q.z - side.z * ww); }); p.needsUpdate = true;
      }
    }
  }
  clear() { this.P.length = 0; for (const o of this.bolts) { o.life = 0; o.a.visible = o.b.visible = o.c.visible = false; } for (const o of this.rings) o.m.visible = false; for (const m of this.scorch) m.visible = false; }
}

// runa rysowana w powietrzu przez bota – telegraf, z którego gracz odczytuje zaklęcie
export function makeRune(shape, color) {
  const pts = resample(SHAPES[shape], 64), g = new THREE.Group();
  const rib = (w, z, c, order) => {
    const pos = [], ix = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(63, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx = (nx / l) * w; ny = (ny / l) * w; pos.push(p[0] - 0.5 + nx, 0.5 - p[1] - ny, z, p[0] - 0.5 - nx, 0.5 - p[1] + ny, z); if (i < 63) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix);
    const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false })); m.layers.set(L_FX); m.renderOrder = order; g.add(m); return m;
  };
  const c = new THREE.Color(color);
  const a = rib(0.085, 0, new THREE.Color(0.02, 0.01, 0.03), 9), b = rib(0.052, 0.002, c.clone().multiplyScalar(1.9), 10), d = rib(0.017, 0.004, c.clone().lerp(new THREE.Color(1, 1, 1), 0.7).multiplyScalar(3), 11);
  g.visible = false;
  g.userData.draw = (t) => { const n = Math.max(1, Math.round(t * 63)) * 6; for (const m of [a, b, d]) m.geometry.setDrawRange(0, n); const p = pts[Math.min(63, Math.round(t * 63))]; return p; };
  return g;
}
