// Arena: ruiny akademii magii pośrodku pustkowia.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkMat, rng } from './ink.js';
import { World } from './physics.js';
import { L_SKY, L_FX } from './pipeline.js';
import { createMage } from './mage.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function jitter(geo, amt, seed = 1) {
  // przesuwa wierzchołki; te same pozycje dostają to samo przesunięcie, więc bryła się nie rozpada
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  const h = (x, y, z, k) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 11.13 + seed * 3.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < p.count; i++) {
    const x = +p.getX(i).toFixed(3), y = +p.getY(i).toFixed(3), z = +p.getZ(i).toFixed(3);
    p.setXYZ(i, x + h(x, y, z, 1) * amt * 2, y + h(x, y, z, 2) * amt * 2, z + h(x, y, z, 3) * amt * 2);
  }
  g.computeVertexNormals();
  return g;
}

class Batch {
  constructor() { this.m = new Map(); }
  add(key, geo, x = 0, y = 0, z = 0, ry = 0, color = 0xffffff, rx = 0, rz = 0, s = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : s);
    g.applyMatrix4(M);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!this.m.has(key)) this.m.set(key, []);
    this.m.get(key).push(g);
  }
  build(mats, scene) {
    for (const [k, gs] of this.m) {
      const me = new THREE.Mesh(mergeGeometries(gs), mats[k].mat);
      me.castShadow = mats[k].cast !== false; me.receiveShadow = true;
      scene.add(me);
    }
  }
}

function gothicPanel(w, h, holeW, holeH, depth, brokenSeed) {
  const s = new THREE.Shape();
  const r = rng(brokenSeed);
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * (0.85 + r() * 0.3));
  for (let i = 1; i < 6; i++) { const x = w / 2 - (w * i) / 6; s.lineTo(x + 0.25, h * (0.8 + r() * 0.36)); s.lineTo(x - 0.1, h * (0.8 + r() * 0.36)); }
  s.lineTo(-w / 2, h * (0.85 + r() * 0.3));
  if (holeW) {
    const p = new THREE.Path(), a = holeW / 2, b = 1.1;
    p.moveTo(-a, b); p.lineTo(-a, b + holeH * 0.55);
    p.quadraticCurveTo(-a, b + holeH * 0.85, 0, b + holeH);
    p.quadraticCurveTo(a, b + holeH * 0.85, a, b + holeH * 0.55);
    p.lineTo(a, b);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function tower(b, x, y, z, r, h, seed, roofCol) {
  b.add('far', jitter(new THREE.CylinderGeometry(r, r * 1.12, h, 9, 5), r * 0.05, seed), x, y + h / 2, z, 0, 0xc9a9a0);
  b.add('far', jitter(new THREE.CylinderGeometry(r * 1.3, r * 1.05, r * 0.7, 9), r * 0.04, seed), x, y + h, z, 0, 0xb39aa6);
  b.add('roof', jitter(new THREE.ConeGeometry(r * 1.45, r * 4.2, 9, 3), r * 0.1, seed), x, y + h + r * 2.4, z, seed, roofCol, 0, Math.sin(seed) * 0.05);
  for (let i = 0; i < 5; i++) {
    const a = seed * 2 + i * 1.26, yy = y + h * (0.45 + 0.1 * (i % 5));
    b.add('win', new THREE.BoxGeometry(r * 0.26, r * 0.62, r * 0.2), x + Math.sin(a) * r * 1.03, yy, z + Math.cos(a) * r * 1.03, a);
  }
}

function skyMesh() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform float time;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03+17.; a*=.5; } return s; }
      vec3 S(float r, float g, float b){ return pow(vec3(r,g,b), vec3(2.2)); }
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        float hb = h + (fbm(d.xz*3.) - .5) * .05;
        vec3 c = mix(S(1.,.80,.50), S(.98,.62,.42), smoothstep(-.02,.09,hb));
        c = mix(c, S(.42,.74,.72), smoothstep(.07,.26,hb));
        c = mix(c, S(.10,.44,.56), smoothstep(.22,.55,hb));
        c = mix(c, S(.07,.20,.38), smoothstep(.5,.95,hb));
        // rozbity księżyc
        vec3 md = normalize(vec3(-.55,.50,-.72)), mu = normalize(cross(md, vec3(0,1,0))), mv = cross(mu, md);
        vec2 m = vec2(dot(d,mu), dot(d,mv)) / .2; float mr = length(m);
        if (dot(d,md) > 0. && mr < 1.35) {
          float crack = abs(m.x*.8 + m.y*.35 + (vn(m*5.)-.5)*.35 - .25);
          float body = step(mr, 1.) * step(.045 + .05*max(0.,m.y+.4), crack);
          float cr = 0.;
          for(int i=0;i<7;i++){ vec2 q = vec2(h2(vec2(float(i),1.)), h2(vec2(float(i),7.)))*1.5-.75; float rr=.09+.13*h2(vec2(float(i),3.)); cr = max(cr, smoothstep(rr, rr-.02, length(m-q))); }
          float sh = step(.12, dot(m, normalize(vec2(-.8,-.6))) + (vn(m*7.)-.5)*.2 - .2);
          vec3 mc = mix(S(.98,.93,.84), S(.80,.72,.74), cr*.8); mc = mix(mc, S(.45,.45,.60), sh*.85);
          float hat = step(.55, abs(fract((m.x+m.y)*11.)-.5)*2.); mc *= 1. - hat*sh*.25;
          c = mix(c, mc, body);
          float ol = smoothstep(.035,.0, abs(mr-1.)) + smoothstep(.03,.0,abs(crack-(.045+.05*max(0.,m.y+.4))))*step(mr,1.);
          c = mix(c, S(.1,.08,.16), clamp(ol,0.,1.)*.9);
        }
        // chmury: płaskie plamy z tuszem na krawędzi
        if (h > .02) {
          vec2 p = d.xz / (h + .22) * 1.5 + vec2(time*.004, 0.);
          float f = fbm(p*1.2 + vec2(3.,8.)), g = fbm(p*1.2 + vec2(3.,8.) + vec2(.06,-.10));
          float th = .54, cl = smoothstep(th, th+.012, f);
          vec3 cc = mix(S(1.,.93,.80), S(.95,.62,.50), step(.0, g-f+.012));
          cc = mix(cc, S(1.,.98,.92), step(.62, f));
          float fade = smoothstep(.03,.16,h);
          c = mix(c, cc, cl*.92*fade);
          c = mix(c, S(.13,.10,.20), (smoothstep(.014,.0,abs(f-th)) * (.4+.6*vn(p*9.)))*.85*fade);
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), m);
  s.layers.set(L_SKY); s.frustumCulled = false; s.renderOrder = -1;
  return s;
}

function runeDecal() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); x.translate(512, 512);
  const r = rng(5);
  const ring = (rad, w) => { x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * 6.2832, k = rad + (r() - 0.5) * 3; x.lineTo(Math.cos(a) * k, Math.sin(a) * k); } x.stroke(); };
  for (const [col, off] of [['#140f18', 0], ['#ffb52e', 1]]) {
    x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
    const e = off ? 0 : 11;
    ring(480, 16 + e); ring(400, 8 + e); ring(220, 9 + e);
    for (let k = 0; k < 2; k++) { x.lineWidth = 11 + e; x.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3) * 6.2832 + k * Math.PI - Math.PI / 2; x.lineTo(Math.cos(a) * 396, Math.sin(a) * 396); } x.stroke(); }
    const q = rng(9);
    for (let i = 0; i < 18; i++) {
      x.save(); x.rotate((i / 18) * 6.2832); x.translate(0, -440); x.lineWidth = 7 + e; x.beginPath();
      x.moveTo(-12, 20); x.lineTo(-12 + q() * 24, -20); x.lineTo(14, q() * 24 - 8); if (q() < 0.6) x.lineTo(-14, 6); x.stroke(); x.restore();
    }
  }
  // starta farba
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { x.beginPath(); x.ellipse((r() - 0.5) * 1000, (r() - 0.5) * 1000, 2 + r() * 11, 1 + r() * 5, r() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildArena(scene) {
  const R = 24, world = new World(R), b = new Batch(), r = rng(77);
  const stone = 0xe8c9a0, stoneD = 0xc9a58c, violet = 0xa891b0;

  // --- podłoga i środek ---
  b.add('slab', new THREE.CircleGeometry(R + 1.4, 64), 0, 0, 0, 0, 0xe0b98a, -Math.PI / 2);
  b.add('brick', jitter(new THREE.CylinderGeometry(5.6, 5.8, 0.36, 28, 1), 0.02, 3), 0, 0.18, 0, 0, 0xd6bfae);
  world.cyl(0, 0, 0, 5.65, 0.36);
  const dec = new THREE.Mesh(new THREE.CircleGeometry(5.1, 48), new THREE.MeshToonMaterial({ map: runeDecal(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }));
  dec.rotation.x = -Math.PI / 2; dec.position.y = 0.372; dec.receiveShadow = true; dec.layers.set(L_SKY); dec.renderOrder = 2;
  scene.add(dec);

  // --- filary ---
  const pillar = (x, z, h, broken, seed) => {
    b.add('brick', jitter(new THREE.BoxGeometry(2.3, 0.5, 2.3, 2, 1, 2), 0.04, seed), x, 0.25, z, seed, stoneD);
    world.cyl(x, 0, z, 1.12, 0.5);
    b.add('stone', jitter(new THREE.CylinderGeometry(0.78, 0.9, h, 10, Math.ceil(h / 1.3)), 0.055, seed), x, 0.5 + h / 2, z, seed, stone);
    for (let i = 1; i < h / 2.2; i++) b.add('stone', jitter(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 10), 0.03, seed + i), x, 0.5 + i * 2.1, z, seed * i, stoneD);
    world.cyl(x, 0, z, 0.92, h + 0.5);
    if (broken) {
      for (let i = 0; i < 4; i++) b.add('stone', jitter(new THREE.DodecahedronGeometry(0.42, 0), 0.12, seed + i * 3), x + Math.sin(i * 2 + seed) * 0.35, h + 0.45, z + Math.cos(i * 2 + seed) * 0.35, i, stone);
    } else {
      b.add('brick', jitter(new THREE.BoxGeometry(2.4, 0.6, 2.4, 2, 1, 2), 0.05, seed + 9), x, h + 0.8, z, seed, stoneD);
      b.add('stone', jitter(new THREE.ConeGeometry(0.8, 1.3, 6), 0.06, seed), x, h + 1.7, z, 0, violet);
    }
  };
  pillar(6.2, 8.8, 6.4, false, 1); pillar(-6.2, 8.8, 3.1, true, 2); pillar(6.2, -8.8, 3.3, true, 3); pillar(-6.2, -8.8, 6.4, false, 4);
  pillar(8.4, 0, 2.1, true, 5); pillar(-8.4, 0, 2.3, true, 6);

  // --- niskie murki ---
  const low = (x, z, w, yaw, seed) => {
    b.add('brick', jitter(new THREE.BoxGeometry(w, 1.15, 0.7, Math.ceil(w * 1.2), 2, 1), 0.07, seed), x, 0.57, z, yaw, stone);
    world.box(x, 0, z, w, 1.15, 0.72, yaw);
  };
  low(-3.6, 9.2, 2.8, 0.25, 11); low(3.6, -9.2, 2.8, 0.25, 12); low(11, 13, 3.2, 0.8, 13); low(-11, -13, 3.2, 0.8, 14); low(-12, 13, 2.6, -0.8, 15); low(12, -13, 2.6, -0.8, 16);

  // --- podwyższenia ze schodami ---
  for (const s of [-1, 1]) {
    b.add('brick', jitter(new THREE.BoxGeometry(6, 1.6, 9, 5, 1, 7), 0.05, 20 + s), s * 17.4, 0.8, 0, 0, stone);
    b.add('slab', jitter(new THREE.BoxGeometry(6.3, 0.18, 9.3, 5, 1, 7), 0.03, 30 + s), s * 17.4, 1.61, 0, 0, stoneD);
    world.box(s * 17.4, 0, 0, 6.2, 1.7, 9.2);
    for (let i = 0; i < 4; i++) {
      const h = 1.36 - i * 0.34, x = s * (14.05 - i * 0.55);
      b.add('brick', jitter(new THREE.BoxGeometry(0.62, h, 4), 0.02, i + 40), x, h / 2, 0, 0, stoneD);
      world.box(x, 0, 0, 0.62, h, 4);
    }
    for (const z of [-3.6, 3.6]) {
      b.add('brick', jitter(new THREE.BoxGeometry(0.7, 1, 1.7, 1, 1, 2), 0.05, z + s), s * 14.7, 2.2, z, 0, stone);
      world.box(s * 14.7, 1.6, z, 0.7, 1.1, 1.7);
    }
  }

  // --- mur zewnętrzny ---
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2, x = Math.sin(a) * (R + 1.1), z = Math.cos(a) * (R + 1.1), w = (2 * Math.PI * (R + 1.1)) / N;
    const win = i % 2 === 0;
    b.add('brick', gothicPanel(w - 0.5, win ? 7.4 : 5.2 + r() * 1.4, win ? 2.7 : 0, 4.1, 0.9, i + 3), x, -0.1, z, a, [stone, 0xe0bb98, 0xd9b6a4][i % 3]);
    const a2 = (i / N) * Math.PI * 2, bx = Math.sin(a2) * (R + 0.9), bz = Math.cos(a2) * (R + 0.9), bh = 6.5 + r() * 2.5;
    b.add('stone', jitter(new THREE.BoxGeometry(1.15, bh, 1.7, 1, 4, 1), 0.07, i), bx, bh / 2, bz, a2, stoneD);
    b.add('stone', jitter(new THREE.ConeGeometry(1.05, 1.9, 4), 0.06, i), bx, bh + 0.9, bz, a2 + 0.785, violet);
  }

  // gruz
  for (let i = 0; i < 60; i++) {
    const a = r() * 6.28, d = 20 + r() * 3.6, s = 0.12 + r() * 0.4;
    if (Math.abs(Math.cos(a) * d) < 6) continue;
    b.add('stone', jitter(new THREE.DodecahedronGeometry(s, 0), s * 0.2, i), Math.sin(a) * d, s * 0.4, Math.cos(a) * d, r() * 6, i % 2 ? stone : stoneD);
  }
  // skrzynie i księgi
  for (const [x, z, yaw, s] of [[-19, 9.5, 0.3, 1.3], [-18, 10.8, 0.9, 0.95], [19, -9.5, 0.4, 1.3], [17.6, -10.6, 1.1, 0.95], [4, 20.5, 0.5, 1.1], [-4, -20.5, 0.2, 1.1]]) {
    b.add('wood', new THREE.BoxGeometry(s, s, s), x, s / 2, z, yaw, 0xc98a4c);
    for (const k of [-1, 1]) for (const q of [0.08, s - 0.08]) b.add('metal', new THREE.BoxGeometry(s * 1.06, 0.14, 0.14), x + Math.sin(yaw) * k * s * 0.5, q, z + Math.cos(yaw) * k * s * 0.5, yaw, 0x8a7f8c);
    world.box(x, 0, z, s, s, s, yaw);
    ['#b3263a', '#2a7f8f', '#d9a12b'].forEach((c, i) => b.add('cloth', new THREE.BoxGeometry(0.42, 0.1, 0.3), x + i * 0.03, s + 0.05 + i * 0.1, z, yaw + i * 0.6, c));
  }

  // --- krajobraz ---
  b.add('sand', new THREE.CircleGeometry(420, 48), 0, -0.6, 0, 0, 0xe39a58, -Math.PI / 2);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 6.283 + r() * 0.15, d = 85 + r() * 190, rad = 9 + r() * 20, h = 14 + r() * 46;
    if (Math.abs(Math.sin(a) * d - 25) < 45 && Math.cos(a) < -0.5 && d < 170) continue;
    b.add('rock', jitter(new THREE.CylinderGeometry(rad * 0.72, rad, h, 11, 5), rad * 0.09, i), Math.sin(a) * d, h / 2 - 1, Math.cos(a) * d, r() * 6, [0xe07a44, 0xd66a4a, 0xe89a5a][i % 3]);
    if (i % 2) b.add('rock', jitter(new THREE.CylinderGeometry(rad * 0.4, rad * 0.62, h * 0.35, 9, 2), rad * 0.07, i + 50), Math.sin(a) * d, h * 1.15, Math.cos(a) * d, 0, 0xf0a868);
  }
  // lewitujące skały
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 50 + r() * 70, s = 3 + r() * 5;
    b.add('rock', jitter(new THREE.ConeGeometry(s, s * 2.2, 8, 3), s * 0.12, i + 90), Math.sin(a) * d, 26 + r() * 22, Math.cos(a) * d, 0, 0xc97a58, Math.PI);
  }
  // akademia na płaskowyżu
  const cx = 25, cz = -135;
  b.add('rock', jitter(new THREE.CylinderGeometry(38, 50, 26, 16, 4), 2.5, 7), cx, 12, cz, 0, 0xd87848);
  b.add('far', jitter(new THREE.BoxGeometry(40, 20, 16, 5, 3, 2), 0.6, 2), cx, 34, cz, 0, 0xc4a3a0);
  b.add('roof', jitter(new THREE.CylinderGeometry(0.4, 12, 13, 4, 2), 0.4, 3), cx, 50, cz, Math.PI / 4, 0x4b7f8c, 0, 0, V(2.1, 1, 0.8));
  for (let i = 0; i < 7; i++) b.add('win', new THREE.BoxGeometry(2, 6, 0.6), cx - 15 + i * 5, 35, cz + 8.3);
  tower(b, cx, 24, cz - 6, 6, 58, 1, 0x3f7685); tower(b, cx - 22, 24, cz + 3, 4.6, 34, 2, 0x8b4a6a); tower(b, cx + 22, 24, cz + 3, 5, 42, 3, 0x3f7685);
  tower(b, cx - 32, 20, cz - 4, 3.4, 24, 4, 0x3f7685); tower(b, cx + 33, 20, cz - 6, 3.6, 28, 5, 0x8b4a6a); tower(b, cx + 9, 24, cz + 9, 3, 30, 6, 0x8b4a6a);

  b.build({
    slab: { mat: inkMat({ tex: 'slab', vertexColors: true, scale: 0.17, rim: 0, hatchFreq: 5 }) },
    brick: { mat: inkMat({ tex: 'brick', vertexColors: true, scale: 0.27, rim: 0.1 }) },
    stone: { mat: inkMat({ tex: 'stone', vertexColors: true, scale: 0.3, rim: 0.25 }) },
    wood: { mat: inkMat({ tex: 'wood', vertexColors: true, scale: 0.7, rim: 0.2 }) },
    metal: { mat: inkMat({ tex: 'metal', vertexColors: true, scale: 0.8 }) },
    cloth: { mat: inkMat({ tex: 'cloth', vertexColors: true, scale: 1.5 }) },
    sand: { mat: inkMat({ tex: 'sand', vertexColors: true, scale: 0.05, rim: 0, hatch: 0 }), cast: false },
    rock: { mat: inkMat({ tex: 'rock', vertexColors: true, scale: 0.028, rim: 0.15, hatchFreq: 0.5 }), cast: false },
    far: { mat: inkMat({ tex: 'brick', vertexColors: true, scale: 0.05, rim: 0.15, hatchFreq: 0.8 }), cast: false },
    roof: { mat: inkMat({ tex: 'wood', vertexColors: true, scale: 0.06, rim: 0.2, hatchFreq: 0.8 }), cast: false },
    win: { mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.4) }), cast: false },
  }, scene);

  // --- sztandary (falują) ---
  const flags = [];
  const flagCols = [0xc2273d, 0x1f8a8c, 0xe0a020, 0x7a3fa0];
  for (let i = 0; i < 11; i++) {
    const a = ((i * 2 + 1.5) / N) * Math.PI * 2;
    const g = new THREE.PlaneGeometry(1.7, 3.6, 5, 10);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -1.79) p.setY(k, p.getY(k) + (Math.abs(p.getX(k)) < 0.4 ? 0.55 : -0.1));
    const m = new THREE.Mesh(g, inkMat({ tex: 'cloth', color: flagCols[i % 4], local: true, scale: 0.5, side: THREE.DoubleSide }));
    m.position.set(Math.sin(a) * (R + 0.45), 3.4, Math.cos(a) * (R + 0.45));
    m.rotation.y = a + Math.PI; m.castShadow = true; m.receiveShadow = true;
    m.userData.base = p.array.slice();
    const star = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.5, 6), inkMat({ tex: 'cloth', color: 0xffe2a0, local: true, scale: 0.6 }));
    star.position.set(0, 0.5, 0.25); m.add(star);
    scene.add(m); flags.push(m);
  }

  // --- posągi założycieli ---
  for (const [x, z, y] of [[-15, -33, 0.42], [15, -33, -0.42], [-15, 33, Math.PI - 0.42], [15, 33, Math.PI + 0.42]]) {
    const st = createMage({ stone: true, head: x < 0 ? 'hat' : 'hood' });
    st.group.scale.setScalar(6.2); st.group.position.set(x, 1, z); st.group.rotation.y = y;
    st.update(0.016, { speed: 0, cast: 1, grounded: true, t: x });
    st.group.traverse((o) => { o.castShadow = false; });
    scene.add(st.group);
  }

  // --- świece ---
  const NC = 46;
  const wax = new THREE.InstancedMesh(jitter(new THREE.CylinderGeometry(0.07, 0.085, 0.5, 7, 2), 0.008), inkMat({ tex: 'skin', color: 0xfff0d0, scale: 1 }), NC);
  const flame = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.24, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.4) }), NC);
  const cand = [];
  for (let i = 0; i < NC; i++) { const a = r() * 6.28, d = 4 + r() * 18; cand.push([Math.sin(a) * d, 4.6 + r() * 3.6, Math.cos(a) * d, r() * 6.28]); }
  wax.frustumCulled = flame.frustumCulled = false;
  scene.add(wax, flame);

  // --- wybuchowe beczki ---
  const barrels = [];
  const TYPES = { fire: { c: 0xd8402a, g: new THREE.Color(3, 1.1, 0.2) }, ice: { c: 0x2f8fc0, g: new THREE.Color(0.7, 2.2, 3) }, shock: { c: 0x6a48b8, g: new THREE.Color(1.6, 1.1, 3) } };
  const pos = [[3.6, -12.6, 'fire'], [-3.6, 12.6, 'fire'], [10.8, 7, 'shock'], [-10.8, -7, 'shock'], [11, -6.6, 'ice'], [-11, 6.6, 'ice'], [17.5, 2.8, 'fire'], [-17.5, -2.8, 'fire']];
  const bodyG = new THREE.LatheGeometry([[0.0, 0], [0.4, 0], [0.47, 0.25], [0.5, 0.55], [0.47, 0.85], [0.4, 1.1], [0.0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const hoop = new THREE.TorusGeometry(0.49, 0.045, 5, 16);
  for (const [x, z, type] of pos) {
    const g = new THREE.Group(), T = TYPES[type];
    const bm = new THREE.Mesh(bodyG, inkMat({ tex: 'wood', color: T.c, local: true, scale: 0.9 }));
    g.add(bm);
    for (const y of [0.25, 0.85]) { const h = new THREE.Mesh(hoop, inkMat({ tex: 'metal', color: 0x4a4350, local: true, scale: 1 })); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 12), new THREE.MeshBasicMaterial({ color: T.g })); lid.position.y = 1.1; g.add(lid);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.05), new THREE.MeshBasicMaterial({ color: T.g })); const a = i * 2.094; s.position.set(Math.sin(a) * 0.49, 0.55, Math.cos(a) * 0.49); s.rotation.set(0, a, 0.785, 'YXZ'); g.add(s); }
    const y = world.ground(x, z, 5);
    g.position.set(x, y, z);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    scene.add(g);
    const bar = { g, type, x, y, z, dead: false, timer: 0 };
    bar.col = world.cyl(x, y, z, 0.5, 1.12, { barrel: bar });
    barrels.push(bar);
  }

  const sky = skyMesh(); scene.add(sky);

  // --- światło ---
  scene.fog = new THREE.Fog(new THREE.Color(0.86, 0.52, 0.33), 60, 420);
  const sun = new THREE.DirectionalLight(0xffdfae, 3.5);
  sun.position.set(26, 34, 18); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 95 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 1.2;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x8fb6d8, 0x9a5a78, 1.35));

  const M = new THREE.Matrix4();
  let t = 0;
  const arena = {
    world, barrels, R,
    reset() { for (const b of barrels) { b.dead = b.col.dead = false; b.g.visible = true; b.g.scale.setScalar(1); } },
    update(dt) {
      t += dt; sky.material.uniforms.time.value = t;
      flags.forEach((f, i) => {
        const p = f.geometry.attributes.position, B = f.userData.base;
        for (let k = 0; k < p.count; k++) { const y = 1.8 - B[k * 3 + 1]; p.setZ(k, 0.06 + Math.max(0, Math.sin(t * 2.1 + y * 1.6 + i + B[k * 3] * 0.8) * 0.5 + 0.5) * 0.11 * y); }
        p.needsUpdate = true; f.geometry.computeVertexNormals();
      });
      cand.forEach(([x, y, z, o], i) => {
        const yy = y + Math.sin(t * 0.8 + o) * 0.22;
        M.makeTranslation(x, yy, z); wax.setMatrixAt(i, M);
        const s = 1 + Math.sin(t * 13 + o * 9) * 0.16; M.makeScale(1, s, 1).setPosition(x, yy + 0.35, z); flame.setMatrixAt(i, M);
      });
      wax.instanceMatrix.needsUpdate = flame.instanceMatrix.needsUpdate = true;
      for (const b of barrels) if (b.dead) {
        b.timer -= dt;
        if (b.timer <= 0) { b.dead = b.col.dead = false; b.g.visible = true; b.grow = 0; }
      } else if (b.grow < 1) { b.grow = Math.min(1, b.grow + dt * 3); b.g.scale.setScalar(0.2 + 0.8 * b.grow); }
    },
  };
  return arena;
}
