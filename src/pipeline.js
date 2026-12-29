// Render: kolor (MSAA) + normalne/głębia -> kontury tuszem -> efekty -> bloom -> grading -> FXAA
import * as THREE from 'three';

export const L_SOLID = 0, L_FX = 1, L_SKY = 2;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Pipeline {
  constructor(renderer) {
    this.r = renderer;
    this.scale = 1;
    const T = THREE;
    this.color = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.norm = new T.WebGLRenderTarget(4, 4, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    this.norm.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.comp = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
    this.b1 = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.b2 = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.ldr = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.normalMat = new T.MeshNormalMaterial({ side: T.DoubleSide });

    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qs = new T.Scene();
    this.qs.add(this.quad);

    const mat = (uniforms, fragmentShader, extra = {}) =>
      new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, ...extra });

    this.edge = mat({
      tC: { value: this.color.texture }, tN: { value: this.norm.texture }, tD: { value: this.norm.depthTexture },
      px: { value: new T.Vector2() }, res: { value: new T.Vector2() }, nf: { value: new T.Vector2() }, fogC: { value: new T.Color() }, w: { value: 1.6 },
    }, /* glsl */`
      varying vec2 vUv; uniform sampler2D tC, tN, tD; uniform vec2 px, res, nf; uniform vec3 fogC; uniform float w;
      float iz(vec2 u){ float d = texture2D(tD, u).x; return ((nf.y - nf.x) * -d + nf.y) / (nf.x * nf.y); } // 1/z: liniowe na płaszczyznach
      vec3 N(vec2 u){ return texture2D(tN, u).xyz * 2.0 - 1.0; }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float depth = texture2D(tD, vUv).x;
        gl_FragDepth = depth;
        float k = res.y / 1080.0;
        vec2 q = vUv * res / k;
        float press = vn(q / 34.0);
        vec2 u = vUv + (vec2(vn(q / 13.0), vn(q / 13.0 + 71.0)) - .5) * px * 1.6 * k;
        float c = iz(u);
        // grubiej z bliska, cieniej w oddali
        float thick = w * k * (0.75 + press * 0.7) * mix(.62, 1.15, smoothstep(.015, .14, c));
        thick = max(thick, 0.8);
        vec2 a = vec2(px.x, 0.0) * thick, b = vec2(0.0, px.y) * thick, d1 = px * thick * .75, d2 = vec2(px.x, -px.y) * thick * .75;
        float e1 = abs(iz(u+a) + iz(u-a) - 2.0*c), e2 = abs(iz(u+b) + iz(u-b) - 2.0*c);
        float e3 = abs(iz(u+d1) + iz(u-d1) - 2.0*c), e4 = abs(iz(u+d2) + iz(u-d2) - 2.0*c);
        float mx = max(c, max(max(iz(u+a), iz(u-a)), max(iz(u+b), iz(u-b))));
        float eD = smoothstep(.035, .09, max(max(e1, e2), max(e3, e4)) / mx);
        vec3 n0 = N(u);
        float nn = max(max(1.0 - dot(N(u+a), n0), 1.0 - dot(N(u-a), n0)), max(1.0 - dot(N(u+b), n0), 1.0 - dot(N(u-b), n0)));
        float eN = smoothstep(.28, .6, nn) * step(.0001, mx) * smoothstep(.004, .02, mx);
        float e = max(eD, eN * .92);
        vec3 col = texture2D(tC, vUv).rgb;
        float dist = 1.0 / max(mx, 1e-4);
        vec3 ink = mix(vec3(.012, .008, .018), fogC * .55, smoothstep(45.0, 330.0, dist));
        gl_FragColor = vec4(mix(col, ink, e * mix(1.0, .75, smoothstep(60.0, 300.0, dist))), 1.0);
      }`, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth });

    this.bright = mat({ t: { value: this.comp.texture }, px: { value: new T.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = vec3(0.);
        for(int i=0;i<4;i++){ vec2 o = vec2(i==0||i==2?-1.:1., i<2?-1.:1.); c += min(texture2D(t, vUv + o*px).rgb, vec3(6.)); }
        c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.0, 1.9, l), 1.); }`);
    this.blur = mat({ t: { value: null }, d: { value: new T.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t, vUv).rgb * .2; float s=.2;
        for(int i=1;i<7;i++){ float w = exp(-float(i*i)/14.) * .2; c += (texture2D(t, vUv+d*float(i)*1.3).rgb + texture2D(t, vUv-d*float(i)*1.3).rgb)*w; s += 2.*w; }
        gl_FragColor = vec4(c/s, 1.); }`);
    this.grade = mat({
      t: { value: this.comp.texture }, b: { value: this.b1.texture }, res: { value: new T.Vector2() },
      hurt: { value: 0 }, frost: { value: 0 }, low: { value: 0 }, flash: { value: new T.Vector4(0, 0, 0, 0) }, time: { value: 0 }, aberr: { value: 0 },
    }, /* glsl */`
      varying vec2 vUv; uniform sampler2D t, b; uniform vec2 res; uniform float hurt, frost, low, time, aberr; uniform vec4 flash;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      vec3 knee(vec3 c){ return mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c)); }
      void main(){
        vec2 p = vUv - .5; vec2 off = p * aberr * .02;
        vec3 c = vec3(texture2D(t, vUv + off).r, texture2D(t, vUv).g, texture2D(t, vUv - off).b);
        c += texture2D(b, vUv).rgb * .55;
        c = knee(c);
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = max(mix(vec3(l), c, 1.16 - low * .7), 0.);
        c = pow(c, vec3(1./2.2));
        c = mix(c, c*c*(3.-2.*c), .32);
        // komiksowa winieta: poszarpany tusz na brzegach
        vec2 asp = vec2(res.x/res.y, 1.);
        float r = length(p * vec2(1.0, .92)) * 1.42;
        float ang = atan(p.y, p.x);
        float jag = vn(vec2(ang * 16., 3.)) * .5 + vn(vec2(ang * 47., 9.)) * .5;
        c *= 1. - .34 * smoothstep(.62, 1.05, r);
        float hv = smoothstep(1.02 - hurt * .42 + jag * .22, 1.08 - hurt * .30 + jag * .22, r) * step(.01, hurt);
        c = mix(c, vec3(.62, .02, .05), hv * min(1., hurt * 1.6) * .85);
        float fv = smoothstep(.98 - frost * .3 + jag * .25, 1.1 - frost * .2 + jag * .25, r) * step(.01, frost);
        c = mix(c, vec3(.72, .93, 1.), fv * frost * .8);
        c = mix(c, flash.rgb, flash.a);
        gl_FragColor = vec4(c, 1.);
      }`);
    this.fxaa = mat({ t: { value: this.ldr.texture }, px: { value: new T.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      float L(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
      void main(){
        vec3 m = texture2D(t, vUv).rgb;
        float nw=L(texture2D(t,vUv+vec2(-1,-1)*px).rgb), ne=L(texture2D(t,vUv+vec2(1,-1)*px).rgb), sw=L(texture2D(t,vUv+vec2(-1,1)*px).rgb), se=L(texture2D(t,vUv+px).rgb), mm=L(m);
        float lo=min(mm,min(min(nw,ne),min(sw,se))), hi=max(mm,max(max(nw,ne),max(sw,se)));
        vec2 d = vec2(-((nw+ne)-(sw+se)), ((nw+sw)-(ne+se)));
        float red = max((nw+ne+sw+se)*.03125, .0078);
        d = clamp(d / (min(abs(d.x),abs(d.y)) + red), -8., 8.) * px;
        vec3 A = .5*(texture2D(t, vUv+d*(1./3.-.5)).rgb + texture2D(t, vUv+d*(2./3.-.5)).rgb);
        vec3 B = A*.5 + .25*(texture2D(t, vUv-d*.5).rgb + texture2D(t, vUv+d*.5).rgb);
        float lb = L(B);
        gl_FragColor = vec4((lb<lo||lb>hi) ? A : B, 1.);
      }`);
  }

  resize(w, h) {
    this.w = w; this.h = h;
    const pr = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale;
    const W = Math.max(8, Math.round(w * pr)), H = Math.max(8, Math.round(h * pr));
    this.r.setPixelRatio(1);
    this.r.setSize(W, H, false);
    for (const t of [this.color, this.norm, this.comp, this.ldr]) t.setSize(W, H);
    const bw = Math.max(4, W >> 2), bh = Math.max(4, H >> 2);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh);
    this.edge.uniforms.px.value.set(1 / W, 1 / H);
    this.edge.uniforms.res.value.set(W, H);
    this.bright.uniforms.px.value.set(1 / W, 1 / H);
    this.grade.uniforms.res.value.set(W, H);
    this.fxaa.uniforms.px.value.set(1 / W, 1 / H);
    this.bp = [1 / bw, 1 / bh];
  }

  pass(m, target) {
    this.quad.material = m;
    this.r.setRenderTarget(target);
    this.r.render(this.qs, this.cam);
  }

  render(scene, camera) {
    const r = this.r;
    r.autoClear = true;
    r.shadowMap.needsUpdate = true;
    r.setClearColor(0x000000, 1);
    camera.layers.set(L_SOLID); camera.layers.enable(L_SKY);
    r.setRenderTarget(this.color);
    r.render(scene, camera);

    camera.layers.set(L_SOLID);
    scene.overrideMaterial = this.normalMat;
    r.setClearColor(0x8080ff, 1);
    r.setRenderTarget(this.norm);
    r.render(scene, camera);
    scene.overrideMaterial = null;

    this.edge.uniforms.nf.value.set(camera.near, camera.far);
    if (scene.fog) this.edge.uniforms.fogC.value.copy(scene.fog.color);
    this.pass(this.edge, this.comp);

    r.autoClear = false;
    camera.layers.set(L_FX);
    r.render(scene, camera);
    r.autoClear = true;

    this.pass(this.bright, this.b1);
    for (const s of [1, 2]) {
      this.blur.uniforms.t.value = this.b1.texture; this.blur.uniforms.d.value.set(this.bp[0] * s, 0); this.pass(this.blur, this.b2);
      this.blur.uniforms.t.value = this.b2.texture; this.blur.uniforms.d.value.set(0, this.bp[1] * s); this.pass(this.blur, this.b1);
    }
    this.pass(this.grade, this.ldr);
    this.pass(this.fxaa, null);
    camera.layers.set(L_SOLID);
  }
}
