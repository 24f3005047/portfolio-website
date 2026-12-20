/*
  The hills, the lights, the charts, the statue and the birds.

  One WebGL2 canvas, no libraries. Every point is one real line of code
  (assets/js/data.js, written by tools/build_data.py). The same points are:
    1. lights on the hills        (opening)
    2. dots in three charts       (sorted)
    3. the statue                 (Sangam Fabricators; only that project's lines)
    4. birds over the hills       (contact)

  The hills are real too: each ridge is a run of consecutive lines, and it rises
  where that code is indented more deeply. Far ridges are the oldest project.

  Units are CSS pixels everywhere; the shaders convert at the end.
*/
(() => {
  'use strict';

  const D = window.FIELD_DATA;
  const canvas = document.getElementById('field');
  if (!D || !canvas) return;

  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fail = () => root.classList.add('no-gl');

  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: (window.devicePixelRatio || 1) < 2,
    powerPreference: 'high-performance',
  });
  if (!gl) return fail();

  /* ------------------------------------------------------------ data */

  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const N = D.total;
  const lang = bytes(D.lang);
  const project = bytes(D.project);
  const hour = bytes(D.hour);
  const indent = bytes(D.indent);
  const length = bytes(D.length);

  // Small, repeatable random numbers: the scene looks the same on every visit.
  let seed = 20281;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  /* ------------------------------------------------------------ hills */

  const RIDGES = 18;
  const PER = Math.ceil(N / RIDGES);

  const blur = (src, radius) => {
    const out = new Float32Array(src.length), reach = radius * 2;
    const bell = Float32Array.from({ length: reach * 2 + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * radius * radius)));
    for (let i = 0; i < src.length; i++) {
      let sum = 0, weight = 0;
      for (let j = Math.max(0, i - reach), last = Math.min(src.length - 1, i + reach); j <= last; j++) {
        const w = bell[j - i + reach];
        sum += src[j] * w;
        weight += w;
      }
      out[i] = sum / weight;
    }
    return out;
  };
  const depthOf = Float32Array.from(indent, (v) => Math.min(v, 22) / 22);
  const broad = blur(depthOf, 22);
  const fine = blur(depthOf, 4);

  const heights = new Float32Array(N);
  for (let r = 0; r < RIDGES; r++) {
    const phase = r * 2.399;
    for (let i = 0; i < PER; i++) {
      const k = r * PER + i;
      if (k >= N) break;
      const x = i / (PER - 1);
      const form =
        0.5 +
        0.3 * Math.sin(x * 5.1 + phase) +
        0.2 * (1 - 2 * Math.abs(Math.sin(x * 4.7 + phase * 1.7)));
      heights[k] = clamp(0.5 * form + 0.6 * broad[k] + 0.34 * fine[k], 0, 1.35);
    }
  }

  const ridgeVerts = new Float32Array(RIDGES * PER * 2 * 4);
  for (let r = 0, o = 0; r < RIDGES; r++) {
    for (let i = 0; i < PER; i++) {
      const k = Math.min(r * PER + i, N - 1);
      for (let v = 0; v < 2; v++) {
        ridgeVerts[o++] = i / (PER - 1);
        ridgeVerts[o++] = r / (RIDGES - 1);
        ridgeVerts[o++] = heights[k];
        ridgeVerts[o++] = v;
      }
    }
  }

  // x, depth, height, how far down the slope
  const hill = new Float32Array(N * 4);
  // random, language, brightness, hour order
  const trait = new Float32Array(N * 4);
  for (let k = 0; k < N; k++) {
    const r = Math.floor(k / PER);
    hill[k * 4] = ((k % PER) + (rnd() - 0.5) * 0.9) / (PER - 1);
    hill[k * 4 + 1] = r / (RIDGES - 1);
    hill[k * 4 + 2] = heights[k];
    hill[k * 4 + 3] = Math.pow(rnd(), 1.5);
    trait[k * 4] = rnd();
    trait[k * 4 + 1] = lang[k];
    trait[k * 4 + 2] = clamp(length[k] / 90, 0.12, 1);
    trait[k * 4 + 3] = rnd();
  }

  /* ------------------------------------------------------------ shaders */

  const TERRAIN = `
    uniform vec2 uRes;
    uniform vec4 uLay;   // far line, near line, far height, near height (share of the stage)
    uniform vec4 uCam;   // x, y, rise, time
    vec2 terrain(float x, float d, float h, float v) {
      float y = mix(uLay.x, uLay.y, pow(d, 1.28)) * uRes.y;
      y -= h * mix(uLay.z, uLay.w, d) * uRes.y;
      y += v * mix(.045, .12, d) * uRes.y;
      y -= uCam.z * uRes.y * mix(.02, .7, pow(d, 1.15));
      y -= uCam.y * mix(1., 12., d);
      float px = (x - .5) * uRes.x * mix(1.1, 1.2, d) * (1. + uCam.z * .3 * d);
      return vec2(px + uRes.x * .5 - uCam.x * mix(3., 36., d), y);
    }
    vec4 clip(vec2 p) { return vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }
  `;

  const RIDGE_VS = `#version 300 es
    layout(location=0) in vec4 a;
    ${TERRAIN}
    out float vD; out float vDown; out vec2 vP;
    void main() {
      vec2 p = terrain(a.x, a.y, a.z, 0.);
      float foot = uRes.y * mix(.2, .5, a.y);
      vDown = a.w * foot;
      p.y += vDown;
      vD = a.y; vP = p;
      gl_Position = clip(p);
    }`;

  const RIDGE_FS = `#version 300 es
    precision highp float;
    in float vD; in float vDown; in vec2 vP;
    uniform vec3 uFar, uNear, uHaze, uRim;
    uniform vec4 uTorch;  // x, y, strength, radius
    uniform float uFade, uUnit;
    out vec4 o;
    void main() {
      vec3 c = mix(uFar, uNear, pow(vD, .82));
      float haze = smoothstep(0., mix(.07, .2, vD), vDown / uUnit);
      c = mix(c, uHaze, haze * mix(.66, .36, vD) * (1. - smoothstep(.72, 1., vD)));
      c += uRim * exp(-vDown / mix(2., 5., vD)) * mix(1., .45, vD);
      float g = exp(-dot(vP - uTorch.xy, vP - uTorch.xy) / (uTorch.w * uTorch.w));
      c += vec3(.2, .125, .05) * g * uTorch.z * mix(.5, 1., vD) * exp(-vDown / (uUnit * .12));
      o = vec4(c, 1.) * uFade;
    }`;

  const POINT_VS = `#version 300 es
    layout(location=0) in vec4 a;      // x, depth, height, slope
    layout(location=1) in vec4 t;      // random, language, brightness, random
    layout(location=2) in vec2 p0;
    layout(location=3) in vec2 p1;
    layout(location=4) in vec3 p2;     // the statue: x, y, dot radius (0 = not part of it)
    ${TERRAIN}
    uniform vec3 uNight[4];
    uniform vec3 uDay[4];
    uniform vec4 uTorch;
    uniform vec4 uChart;   // origin x, y, dot size, morph
    uniform vec4 uQuiet;   // x, y, width, height: lights stay dim behind these words
    uniform vec4 uCast;    // progress, then the top and height of the statue
    uniform vec3 uInkC;
    uniform float uGo, uInk, uDpr, uLit, uPass, uFlock, uSize;
    out vec3 vC; out float vA; out float vCore; out float vHalo; out float vInk; out float vWing;

    float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }

    vec2 flock(vec3 r, float time) {
      // A murmuration is a wide, thin ribbon that twists. Where it turns edge-on it looks dark.
      float s = time * .17;
      float far = sqrt(-2. * log(max(r.x, 1e-4)));
      vec2 g = vec2(cos(r.y * 6.2831), sin(r.y * 6.2831)) * min(far, 2.7);
      float x = 1.45 * sin((r.z - .5) * 2.9) + g.y * .05;
      float body = sqrt(max(0., 1. - x * x / 2.25));
      float twist = x * 1.5 + s * 1.5 + .7 * sin(s * .8 + x);
      float y = .34 * sin(x * 1.5 + s * 1.2) + .12 * sin(x * 3.4 - s * 2.1);
      y += (g.x * .27 * cos(twist) + g.y * .045) * mix(.25, 1., body);
      x += g.x * .16 * sin(twist) * body;
      float lean = .28 * sin(s * .7) - .16;
      vec2 c = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * vec2(x, y);
      c += vec2(.14 * sin(s * .9), .07 * cos(s * .73));
      return c + .014 * vec2(sin(time * 1.9 + r.x * 60.), cos(time * 1.6 + r.y * 60.));
    }

    void main() {
      float d = a.y;
      vec2 hillP = terrain(a.x, d, a.z, a.w);

      // Each light leaves in its own time, near hills first.
      float wait = t.x * .5 + (1. - d) * .18;
      float go = ease((uGo * 1.68 - wait));
      float m = ease(uChart.w * 1.45 - t.w * .45);

      vec2 target = mix(p0, p1, m) + uChart.xy;
      if (uFlock > .5) {
        target = uChart.xy + flock(vec3(t.x, t.w, pow(a.w, .667)), uCam.w) * uChart.z;
      }
      // The statue is built from its base upwards. Lines of other projects sink away.
      float own = step(.001, p2.z);
      float up = clamp((uCast.y + uCast.z - p2.y) / max(uCast.z, 1.), 0., 1.);
      float cut = own * ease(uCast.x * 1.72 - (up * .46 + t.x * .26));
      target = mix(target, p2.xy, cut);
      target += sin(cut * 3.14159) * vec2(sin(t.x * 44.) * 34., -16. - 46. * t.w);
      float sunk = (1. - own) * uCast.x;
      target.y += sunk * sunk * 70.;

      vec2 p = mix(hillP, target, go);
      float lift = sin(go * 3.14159);
      p += lift * vec2(sin(t.x * 37. + go * 3.) * 46., -60. - 90. * t.w);
      p += sin(m * 3.14159) * step(uFlock, .5) * vec2(sin(t.x * 51.), cos(t.w * 47.)) * 22.;

      // Two passes: on the hills (hidden by nearer ridges), then in the air (on top).
      float air = smoothstep(0., .05, go);
      float show = uPass < .5 ? 1. - air : air;

      float near = exp(-dot(p - uTorch.xy, p - uTorch.xy) / (uTorch.w * uTorch.w)) * uTorch.z;
      float flick = 1. + .16 * sin(uCam.w * (.6 + t.w * 1.5) + t.x * 60.) * (1. - uInk);
      float on = smoothstep(0., .12, uLit * 1.12 - (t.w * .55 + (1. - d) * .45));

      float lamp = mix(.75, 1.75, d) * mix(.72, 1.5, t.z) * (1. + near * .9) * uSize;
      float dotR = uFlock > .5 ? mix(1.2, 2.7, t.w * t.w) * uSize : mix(uChart.z * .5, p2.z, cut);
      float core = mix(lamp * .8, dotR, go);
      float halo = mix(lamp * mix(4.6, 5.4, d), core + .75, max(go, uInk));
      vCore = core * uDpr; vHalo = halo * uDpr;
      gl_PointSize = max(2., 2. * halo * uDpr + 1.);

      int li = int(t.y + .5);
      vC = mix(mix(uNight[li], uDay[li], uInk), uInkC, cut);
      vA = show * on * mix(mix(.34, 1., d * .6 + t.z * .4) * flick + near * .5, 1., max(go, uInk));
      vec2 away = max(max(uQuiet.xy - p, p - uQuiet.xy - uQuiet.zw), 0.);
      vA *= mix(mix(.05, 1., smoothstep(4., 64., length(away))), 1., max(go, uInk));
      vA *= 1. - smoothstep(0., .3, sunk);
      vInk = max(go, uInk);
      vWing = uFlock > .5 ? smoothstep(.02, .2, go) * (1. + .7 * sin(uCam.w * (8. + 4. * t.x) + t.w * 40.)) : -1.;
      gl_Position = vA < .004 ? vec4(2., 2., 0., 1.) : clip(p);
    }`;

  const POINT_FS = `#version 300 es
    precision highp float;
    in vec3 vC; in float vA; in float vCore; in float vHalo; in float vInk; in float vWing;
    uniform float uInk;
    out vec4 o;
    void main() {
      float r = length(gl_PointCoord - .5) * (2. * vHalo + 1.);
      float core = 1. - smoothstep(vCore - .6, vCore + .6, r);
      float glow = pow(max(0., 1. - r / vHalo), 2.6) * .42 * (1. - vInk);
      float a = (core + glow * (1. - core)) * vA;
      if (vWing > 0.) {
        // A bird: two wings that beat.
        vec2 q = (gl_PointCoord - .5) * (2. * vHalo + 1.) / max(vCore, 1.);
        float wing = 1. - smoothstep(.12, .12 + 1.5 / max(vCore, 1.), abs(q.y + (abs(q.x) - .45) * (vWing - .6) * .8));
        a = wing * (1. - smoothstep(.8, 1.15, abs(q.x))) * vA;
      }
      // At night light adds up; by day the same dot is ink.
      o = vec4(vC * a, a * mix(.25, 1., uInk));
    }`;

  const MIST_VS = `#version 300 es
    void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  const MIST_FS = `#version 300 es
    precision highp float;
    uniform vec2 uRes; uniform vec4 uCam; uniform vec3 uMistC; uniform float uMist, uDpr;
    out vec4 o;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / uDpr / uRes.y;
      vec2 q = vec2(uv.x * 1.6 + uCam.w * .02, uv.y * 4.2 - uCam.w * .012);
      float n = noise(q) * .6 + noise(q * 2.3 + 7.) * .28 + noise(q * 5.1 + 3.) * .12;
      float edge = uMist * 2.1 - .55;
      float a = 1. - smoothstep(edge - .42, edge + .5, uv.y + (n - .5) * .5);
      a = max(a * smoothstep(0., .12, uMist), smoothstep(.86, 1., uMist));
      o = vec4(uMistC, 1.) * a;
    }`;

  // All programs start compiling together; asking for the result is what takes time.
  const start = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  };
  const finish = (p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(log || gl.getProgramInfoLog(p) || 'shader');
    }
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };

  let ridge, point, mist, ridgeVao, pointVao, emptyVao, buf0, buf1, buf2;

  const build = () => {
    [ridge, point, mist] = [[RIDGE_VS, RIDGE_FS], [POINT_VS, POINT_FS], [MIST_VS, MIST_FS]].map((s) => start(...s)).map(finish);
    const buffer = (data, loc, size, usage = gl.STATIC_DRAW) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    ridgeVao = gl.createVertexArray();
    gl.bindVertexArray(ridgeVao);
    buffer(ridgeVerts, 0, 4);
    pointVao = gl.createVertexArray();
    gl.bindVertexArray(pointVao);
    buffer(hill, 0, 4);
    buffer(trait, 1, 4);
    buf0 = buffer(new Float32Array(N * 2), 2, 2, gl.DYNAMIC_DRAW);
    buf1 = buffer(new Float32Array(N * 2), 3, 2, gl.DYNAMIC_DRAW);
    buf2 = buffer(new Float32Array(N * 3), 4, 3, gl.DYNAMIC_DRAW);
    emptyVao = gl.createVertexArray();
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  try {
    build();
  } catch (e) {
    console.warn('The hills could not be drawn:', e.message);
    return fail();
  }

  /* ------------------------------------------------------------ colour of the hour */

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const tone = (far, near, haze, rim) => ({ far: hex(far), near: hex(near), haze: hex(haze), rim: hex(rim) });
  const HOURS = {
    night: tone('#33587a', '#081522', '#3f688b', '#1b3346'),
    first: tone('#6f95ad', '#14303f', '#9dbac8', '#2c4552'),
    sunrise: tone('#b9ccd4', '#3d6271', '#dfe6e6', '#38362f'),
    day: tone('#dbe5e9', '#a9c0ca', '#e8eef1', '#0c0d0e'),
    dusk: tone('#b9868a', '#1c2338', '#e3aa8c', '#3b2a22'),
  };
  const blend = (a, b, t) => {
    const out = {};
    for (const key in a) out[key] = a[key].map((v, i) => mix(v, b[key][i], t));
    return out;
  };
  const along = (stops, p) => {
    for (let i = 1; i < stops.length; i++) {
      if (p <= stops[i][0]) return blend(stops[i - 1][1], stops[i][1], smooth(stops[i - 1][0], stops[i][0], p));
    }
    return stops[stops.length - 1][1];
  };
  const MORNING = [[0, HOURS.night], [0.3, HOURS.first], [0.58, HOURS.sunrise], [0.85, HOURS.day]];

  // HTML, CSS, JavaScript, Python: as lamps at night, as ink by day.
  const NIGHT = new Float32Array(['#ffbe62', '#ffe0a3', '#ff9d5c', '#bfe6ff'].flatMap(hex));
  const DAY = new Float32Array(['#d06a08', '#1f5f8f', '#12293c', '#2a8c7d'].flatMap(hex));
  const BIRD = new Float32Array(['#1b2338', '#1b2338', '#1b2338', '#1b2338'].flatMap(hex));
  const MIST = hex('#e8eef1');
  const INK = hex('#12293c');

  window.FIELD = {
    N, D, lang, project, hour, length, hill, trait, RIDGES, PER, heights,
    gl, canvas, still, clamp, mix, smooth, rnd,
    draw, upload, resize, HOURS, MORNING, along, blend, NIGHT, DAY, BIRD, MIST,
  };

  /* ------------------------------------------------------------ drawing */

  let W = 1, H = 1, dpr = 1, cap = 2;

  function resize(w, h, maxDpr = cap) {
    cap = maxDpr;
    W = w; H = h;
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
  }

  // 0: where the dots come from, 1: where they go, 2: the statue.
  function upload(which, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, [buf0, buf1, buf2][which]);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  }

  // s: one frame, described in plain numbers. See scene.js.
  function draw(s) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const shared = (u) => {
      gl.uniform2f(u.uRes, W, H);
      gl.uniform4f(u.uLay, s.lay[0], s.lay[1], s.lay[2], s.lay[3]);
      gl.uniform4f(u.uCam, s.cam[0], s.cam[1], s.cam[2], s.time);
      gl.uniform4f(u.uTorch, s.torch[0], s.torch[1], s.torch[2], s.torch[3]);
    };

    gl.useProgram(ridge.p);
    shared(ridge.u);
    gl.uniform3fv(ridge.u.uFar, s.tone.far);
    gl.uniform3fv(ridge.u.uNear, s.tone.near);
    gl.uniform3fv(ridge.u.uHaze, s.tone.haze);
    gl.uniform3fv(ridge.u.uRim, s.tone.rim);
    gl.uniform1f(ridge.u.uFade, s.hills);
    gl.uniform1f(ridge.u.uUnit, H);

    gl.useProgram(point.p);
    shared(point.u);
    gl.uniform3fv(point.u.uNight, NIGHT);
    gl.uniform3fv(point.u.uDay, s.flock ? BIRD : DAY);
    gl.uniform4f(point.u.uChart, s.chart[0], s.chart[1], s.chart[2], s.morph);
    gl.uniform1f(point.u.uGo, s.go);
    gl.uniform1f(point.u.uInk, s.ink);
    gl.uniform1f(point.u.uDpr, dpr);
    gl.uniform1f(point.u.uLit, s.lit);
    gl.uniform1f(point.u.uSize, clamp(W / 1440, 0.62, 1.3));
    gl.uniform4f(point.u.uQuiet, s.quiet[0], s.quiet[1], s.quiet[2], s.quiet[3]);
    gl.uniform1f(point.u.uFlock, s.flock ? 1 : 0);
    gl.uniform4f(point.u.uCast, s.cast[0], s.cast[1], s.cast[2], 0);
    gl.uniform3fv(point.u.uInkC, INK);

    if (s.hills > 0.002) {
      for (let r = 0; r < RIDGES; r++) {
        gl.useProgram(ridge.p);
        gl.bindVertexArray(ridgeVao);
        gl.drawArrays(gl.TRIANGLE_STRIP, r * PER * 2, PER * 2);
        if (s.go < 0.999) {
          gl.useProgram(point.p);
          gl.bindVertexArray(pointVao);
          if (r === 0) gl.uniform1f(point.u.uPass, 0);
          gl.drawArrays(gl.POINTS, r * PER, Math.min(PER, N - r * PER));
        }
      }
    }

    if (s.mist > 0.002) {
      gl.useProgram(mist.p);
      gl.bindVertexArray(emptyVao);
      gl.uniform2f(mist.u.uRes, W, H);
      gl.uniform4f(mist.u.uCam, 0, 0, 0, s.time);
      gl.uniform3fv(mist.u.uMistC, MIST);
      gl.uniform1f(mist.u.uMist, s.mist);
      gl.uniform1f(mist.u.uDpr, dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    if (s.go > 0.001) {
      gl.useProgram(point.p);
      gl.bindVertexArray(pointVao);
      gl.uniform1f(point.u.uPass, 1);
      gl.drawArrays(gl.POINTS, 0, N);
    }
    gl.bindVertexArray(null);
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    window.dispatchEvent(new Event('field:lost'));
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      build();
      window.dispatchEvent(new Event('field:restored'));
    } catch (e) { /* keep the still picture */ }
  });
})();
