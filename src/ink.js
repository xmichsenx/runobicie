// Ręcznie "malowane" tekstury + materiał toon z tuszem i kreskowaniem.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- pędzle ----------
function inkStroke(ctx, pts, w, color = '#100c14') {
  // linia o zmiennej grubości, jak pociągnięcie stalówką
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    const t = i / (pts.length - 1);
    const ww = w * 0.5 * (0.18 + Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.12)), 0.7));
    nx = (nx / l) * ww; ny = (ny / l) * ww;
    L.push([pts[i][0] + nx, pts[i][1] + ny]);
    R.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  R.reverse().forEach((p) => ctx.lineTo(p[0], p[1]));
  ctx.closePath();
  ctx.fill();
}

function wander(r, x, y, ang, len, n, wob) {
  const pts = [[x, y]];
  for (let i = 0; i < n; i++) {
    ang += (r() - 0.5) * wob;
    x += (Math.cos(ang) * len) / n;
    y += (Math.sin(ang) * len) / n;
    pts.push([x, y]);
  }
  return pts;
}

function blob(ctx, r, x, y, rad, color) {
  const n = 11;
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = rad * (0.6 + r() * 0.6);
    p.push([x + Math.cos(a) * k, y + Math.sin(a) * k * 0.8]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    i ? ctx.quadraticCurveTo(a[0], a[1], mx, my) : ctx.moveTo(mx, my);
  }
  ctx.quadraticCurveTo(p[0][0], p[0][1], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
  ctx.fill();
}

function hatch(ctx, r, x, y, ang, len, n, gap, w, color) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = 0; i < n; i++) {
    const l = len * (0.5 + r() * 0.6) * (1 - i / (n * 1.6));
    const ox = x - dy * i * gap + (r() - 0.5) * gap, oy = y + dx * i * gap + (r() - 0.5) * gap;
    inkStroke(ctx, [[ox, oy], [ox + dx * l * 0.5, oy + dy * l * 0.5 + (r() - 0.5) * 2], [ox + dx * l, oy + dy * l]], w, color);
  }
}

function paint(size, seed, base, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const r = rng(seed);
  // element rysowany 9x z przesunięciem => tekstura kafelkuje się bez szwów
  const wrap = (draw) => {
    const s = Math.floor(r() * 1e9);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      ctx.save();
      ctx.translate(i * size, j * size);
      draw(rng(s));
      ctx.restore();
    }
  };
  fn(ctx, r, wrap, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const INK = '#140f18';

function weather(wrap, r, S, n, dark, light) {
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, rad = S * (0.03 + r() * 0.1);
    const col = r() < 0.5 ? dark : light;
    wrap((q) => blob(wrap.ctx, q, x, y, rad, col));
  }
}

function crackSet(ctx, wrap, r, S, n, w) {
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, a = r() * 6.28, len = S * (0.08 + r() * 0.2);
    wrap((q) => {
      const p = wander(q, x, y, a, len, 9, 1.3);
      inkStroke(ctx, p.map(([u, v]) => [u + w * 0.7, v + w * 0.8]), w * 0.8, 'rgba(255,250,235,.75)');
      inkStroke(ctx, p, w, INK);
      const b = p[4];
      inkStroke(ctx, wander(q, b[0], b[1], a + 0.9, len * 0.4, 5, 1), w * 0.7, INK);
    });
  }
}

let T = null;
export function textures() {
  if (T) return T;
  T = {};
  T.stone = paint(1024, 11, '#dcd6cc', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    weather(wrap, r, S, 40, 'rgba(120,105,130,.16)', 'rgba(255,248,225,.28)');
    crackSet(ctx, wrap, r, S, 9, 6);
    for (let i = 0; i < 16; i++) {
      const x = r() * S, y = r() * S, a = 0.8 + (r() - 0.5) * 0.3;
      wrap((q) => hatch(ctx, q, x, y, a, 70, 7, 11, 3.2, 'rgba(25,18,34,.75)'));
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * S, y = r() * S, k = 2 + r() * 5;
      wrap((q) => { blob(ctx, q, x + 2, y + 2, k, 'rgba(255,250,235,.7)'); blob(ctx, q, x, y, k, INK); });
    }
  });

  const bricks = (seed, rows, cols, inkW) => paint(1024, seed, '#2a2130', (ctx, r, wrap, S) => {
    const h = S / rows;
    for (let j = 0; j < rows; j++) {
      const w = S / cols, off = (j % 2) * w * 0.5;
      for (let i = 0; i < cols; i++) {
        const x = i * w + off, y = j * h, shade = r(), warm = r();
        const L = Math.round(178 + shade * 62);
        const g = inkW * (0.6 + r() * 0.8);
        wrap((q) => {
          const jx = () => (q() - 0.5) * inkW * 1.6;
          const c = [[x + g + jx(), y + g + jx()], [x + w / 2, y + g + jx()], [x + w - g + jx(), y + g + jx()], [x + w - g + jx(), y + h - g + jx()], [x + w / 2, y + h - g + jx()], [x + g + jx(), y + h - g + jx()]];
          ctx.fillStyle = `rgb(${L + warm * 12},${L - 2},${L - 8 - warm * 16})`;
          ctx.beginPath(); c.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill();
          ctx.save(); ctx.clip();
          for (let k = 0; k < 3; k++) blob(ctx, q, x + q() * w, y + q() * h, w * 0.22, q() < 0.5 ? 'rgba(110,90,125,.2)' : 'rgba(255,245,215,.3)');
          // jasna krawędź u góry, kreskowanie u dołu - podpis stylu
          inkStroke(ctx, [[x + g * 2, y + g + 5], [x + w * 0.5, y + g + 4], [x + w * 0.9, y + g + 6]], 6, 'rgba(255,252,238,.85)');
          hatch(ctx, q, x + w * (0.3 + q() * 0.5), y + h - g - 26, 1.0, 34, 8, 10, 3, 'rgba(22,16,30,.8)');
          if (q() < 0.35) inkStroke(ctx, wander(q, x + q() * w, y + g, 1.2, h * 0.7, 7, 1.4), 5, INK);
          ctx.restore();
        });
      }
    }
  });
  T.brick = bricks(21, 6, 3, 8);
  T.slab = bricks(33, 3, 3, 7);

  T.rock = paint(1024, 41, '#d9cdbf', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    for (let j = 0; j < 12; j++) {
      const y = (j / 12) * S, hh = S / 12;
      ctx.fillStyle = j % 3 === 0 ? 'rgba(120,70,80,.28)' : j % 3 === 1 ? 'rgba(255,240,205,.3)' : 'rgba(180,120,90,.18)';
      ctx.fillRect(0, y, S, hh);
    }
    weather(wrap, r, S, 26, 'rgba(120,80,100,.18)', 'rgba(255,240,205,.26)');
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, l = S * (0.12 + r() * 0.3), w = 4 + r() * 8;
      wrap((q) => {
        const p = wander(q, x, y, 1.57, l, 10, 0.8);
        inkStroke(ctx, p.map(([u, v]) => [u + w * 0.8, v]), w * 0.8, 'rgba(255,246,220,.7)');
        inkStroke(ctx, p, w, INK);
      });
    }
    for (let i = 0; i < 12; i++) {
      const x = r() * S, y = (Math.floor(r() * 12) / 12) * S, l = S * (0.2 + r() * 0.3);
      wrap((q) => inkStroke(ctx, wander(q, x, y, 0, l, 9, 0.35), 6, INK));
    }
    for (let i = 0; i < 12; i++) {
      const x = r() * S, y = r() * S;
      wrap((q) => hatch(ctx, q, x, y, 1.1, 60, 8, 12, 3.5, 'rgba(22,16,30,.75)'));
    }
  });

  T.sand = paint(1024, 51, '#e6d6bd', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    weather(wrap, r, S, 30, 'rgba(170,110,90,.16)', 'rgba(255,248,220,.3)');
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, l = S * (0.05 + r() * 0.12);
      wrap((q) => inkStroke(ctx, wander(q, x, y, 0.1, l, 7, 0.5), 3.5, 'rgba(60,30,40,.7)'));
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * S, y = r() * S, k = 3 + r() * 6;
      wrap((q) => blob(ctx, q, x, y, k, 'rgba(50,28,40,.8)'));
    }
  });

  T.wood = paint(512, 61, '#d8c6ae', (ctx, r, wrap, S) => {
    for (let i = 0; i < 4; i++) {
      const x = (i / 4) * S, L = r();
      ctx.fillStyle = `rgba(${L < 0.5 ? '90,50,40' : '255,235,190'},${0.1 + r() * 0.2})`;
      ctx.fillRect(x, 0, S / 4, S);
      wrap((q) => { inkStroke(ctx, [[x + 5, -10], [x + 6, S / 2], [x + 5, S + 10]], 6, 'rgba(255,245,215,.7)'); ctx.fillStyle = INK; ctx.fillRect(x - 3, 0, 6 + q() * 2, S); });
      for (let k = 0; k < 7; k++) {
        const gx = x + 12 + r() * (S / 4 - 24), gy = r() * S, l = 60 + r() * 200;
        wrap((q) => inkStroke(ctx, wander(q, gx, gy, 1.57, l, 8, 0.18), 2.6, 'rgba(40,20,26,.8)'));
      }
    }
  });

  T.metal = paint(512, 71, '#d4d4da', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    weather(wrap, r, S, 18, 'rgba(110,70,60,.24)', 'rgba(255,255,255,.4)');
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, a = 0.7 + (r() - 0.5) * 0.5, l = 20 + r() * 80;
      wrap((q) => { const p = wander(q, x, y, a, l, 4, 0.2); inkStroke(ctx, p.map(([u, v]) => [u + 2, v + 2]), 2.5, '#fff'); inkStroke(ctx, p, 2.6, 'rgba(20,14,26,.85)'); });
    }
    for (let i = 0; i < 10; i++) { const x = r() * S, y = r() * S; wrap((q) => blob(ctx, q, x, y, 5 + q() * 6, 'rgba(24,16,28,.8)')); }
  });

  T.cloth = paint(512, 81, '#e2dede', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    weather(wrap, r, S, 16, 'rgba(60,30,90,.16)', 'rgba(255,255,255,.26)');
    for (let i = 0; i < 13; i++) {
      const x = r() * S, y = r() * S, l = 90 + r() * 170;
      wrap((q) => {
        const p = wander(q, x, y, 1.57 + (q() - 0.5) * 0.3, l, 8, 0.3);
        inkStroke(ctx, p.map(([u, v]) => [u + 5, v]), 4, 'rgba(255,255,255,.5)');
        inkStroke(ctx, p, 5, 'rgba(18,10,26,.88)');
      });
    }
    for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; wrap((q) => hatch(ctx, q, x, y, 0.9, 40, 7, 8, 2.4, 'rgba(18,10,26,.8)')); }
  });

  T.skin = paint(512, 91, '#ece6e2', (ctx, r, wrap, S) => {
    wrap.ctx = ctx;
    weather(wrap, r, S, 14, 'rgba(180,70,60,.16)', 'rgba(255,255,240,.3)');
    for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; wrap((q) => hatch(ctx, q, x, y, 0.8, 34, 6, 9, 2.4, 'rgba(40,14,24,.75)')); }
  });
  return T;
}

// ---------- materiał ----------
let gradient = null;
function ramp() {
  if (gradient) return gradient;
  const v = [0, 0, 0, 0, 90, 200, 255, 255];
  gradient = new THREE.DataTexture(new Uint8Array(v), v.length, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

/**
 * @param {object} o tex: nazwa tekstury, color, scale: powtórzenia na metr,
 * local: mapowanie w przestrzeni obiektu (dla ruchomych rzeczy), rim: siła światła konturowego
 */
export function inkMat({ tex = 'stone', color = 0xffffff, scale = 0.3, local = false, rim = 0.35, hatch = 1, vertexColors = false, side = THREE.FrontSide, emissive = 0x000000, hatchFreq = 9 } = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp(), vertexColors, side, emissive });
  const map = textures()[tex];
  m.onBeforeCompile = (s) => {
    s.uniforms.uTex = { value: map };
    s.uniforms.uTS = { value: scale };
    s.uniforms.uRim = { value: rim };
    s.uniforms.uHatch = { value: hatch };
    s.uniforms.uHF = { value: hatchFreq };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        ${local ? 'vTP = position; vTN = normal;' : `
        vec4 twp = vec4(transformed, 1.0); vec3 twn = normal;
        #ifdef USE_INSTANCING
          twp = instanceMatrix * twp; twn = mat3(instanceMatrix) * twn;
        #endif
        vTP = (modelMatrix * twp).xyz; vTN = mat3(modelMatrix) * twn;`}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTP; varying vec3 vTN;
        uniform sampler2D uTex; uniform float uTS, uRim, uHatch, uHF;`)
      .replace('#include <map_fragment>', `
        vec3 tb = pow(abs(normalize(vTN)), vec3(7.0)); tb /= (tb.x + tb.y + tb.z);
        vec3 tp = vTP * uTS;
        diffuseColor.rgb *= texture2D(uTex, vec2(tp.z, -tp.y)).rgb * tb.x + texture2D(uTex, tp.xz).rgb * tb.y + texture2D(uTex, vec2(tp.x, -tp.y)).rgb * tb.z;`)
      .replace('#include <opaque_fragment>', `
        {
          float base = dot(diffuseColor.rgb, vec3(.333)) + 1e-3;
          float lit = clamp(dot(reflectedLight.directDiffuse, vec3(.333)) / base * 1.15, 0.0, 1.0);
          // kreskowanie w cieniu, zakotwiczone w świecie
          float hc = tb.x > .5 ? vTP.z + vTP.y : (tb.y > .5 ? vTP.x + vTP.z : vTP.x + vTP.y);
          float wob = sin(vTP.x * 5.1 + vTP.y * 3.7) * .1 + sin(vTP.z * 6.3 - vTP.y * 2.9) * .1;
          float fw = fwidth(hc * uHF);
          float hh = abs(fract(hc * uHF + wob) - .5) * 2.0;
          float line = smoothstep(.62 - fw * 1.5, .62 + fw * 1.5, hh) * clamp(1.4 - fw * 2.2, 0.0, 1.0);
          float shade = 1.0 - smoothstep(.08, .5, lit);
          outgoingLight *= 1.0 - line * shade * .42 * uHatch;
          vec3 vv = normalize(vViewPosition);
          float fr = 1.0 - max(dot(normalize(normal), vv), 0.0);
          outgoingLight += smoothstep(.66, .74, fr) * uRim * (.25 + lit) * (diffuseColor.rgb + .12);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'ink' + (local ? 'L' : 'W');
  return m;
}
