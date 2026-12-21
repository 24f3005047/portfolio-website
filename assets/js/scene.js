/*
  Runs the canvas in field.js. Scrolling sets the hour, the buttons choose a chart,
  and the pointer lights up a line of code.

  Scrolling itself is always the browser's own. Only the picture eases after it.

  T is how far the page has scrolled, in screens:
    0.0  night, the hills
    0.3  first light, mist rises
    1.2  the charts, held in place
    1.9  the dots leave for the statue
    2.5  Krishna Fiber, held in place
    2.9  the page moves on
*/
(() => {
  'use strict';

  const F = window.FIELD;
  if (!F || !window.STATUE || !window.PAGE) return;   // start.js then shows still pictures

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const { N, D, clamp, mix, smooth, still } = F;

  const top = $('#top');
  const end = $('#contact');
  const stages = { top: $('.stage', top), end: $('.stage', end) };
  const name = $('.name');
  const hero = $('.hero');
  const note = $('.hero__note');
  const sorted = $('.sorted__in');
  const chart = $('.chart');
  const lead = $('.lead-in__in');
  const figure = $('.lead-in__figure');
  const sky = Object.fromEntries($$('.sky i', top).map((el) => [el.dataset.hour, el]));
  let quietly = still.matches;                        // the visitor asked for less motion
  still.addEventListener('change', () => { quietly = still.matches; });
  const calm = () => quietly;
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const number = new Intl.NumberFormat('en-IN');

  // Sets a style only when it changes, so a resting frame asks nothing of the browser.
  const written = new Map();
  const put = (el, prop, value) => {
    if (!written.has(el)) written.set(el, {});
    const own = written.get(el);
    if (own[prop] === value) return;
    own[prop] = value;
    el.style.setProperty(prop, value);
  };

  /* ------------------------------------------------------------ the three charts */

  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const order = {};                                   // the lines of each column, disc and bar
  const sortLines = () => {
    if (order.hour) return;
    const all = Array.from({ length: N }, (_, i) => i);
    const byLanguage = (a, b) => F.lang[a] - F.lang[b] || a - b;
    order.language = D.languages.map((_, l) => all.filter((i) => F.lang[i] === l));
    order.project = D.discs.map((own) => all.filter((i) => own.includes(F.project[i])).sort(byLanguage));
    order.hour = Array.from({ length: 24 }, (_, h) => all.filter((i) => F.hour[i] === h).sort(byLanguage));
  };

  // Largest dot spacing that fits every stack into the box.
  const fitPitch = (counts, columnW, h, most) => {
    const tallest = Math.max(...counts);
    for (let g = most; g > 0.5; g -= g > 2 ? 0.05 : 0.02) {
      const per = Math.max(1, Math.floor(columnW / g));
      if (Math.ceil(tallest / per) * g <= h) return g;
    }
    return 0.5;
  };

  // The largest value, up to `most`, that still fits. It always ends after 20 steps.
  const largest = (most, fits) => {
    if (fits(most)) return most;
    let low = 0.02, high = most;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    return low;
  };
  const sum = (list) => list.reduce((s, v) => s + v, 0);

  const labelsFor = (view) => $(`.labels[data-view="${view}"]`);

  const layouts = {
    language(w, h) {
      const xy = new Float32Array(N * 2);
      const gap = w < 560 ? 12 : Math.min(72, w * 0.045);
      const cw = (w - gap * 3) / 4;
      const head = w < 560 ? 44 : 56;
      const g = fitPitch(order.language.map((a) => a.length), cw, h - head, Math.max(9, w / 150));
      const per = Math.max(1, Math.floor(cw / g));
      const labels = order.language.map((list, c) => {
        const x0 = c * (cw + gap);
        list.forEach((i, k) => {
          xy[i * 2] = x0 + ((k % per) + 0.5) * g;
          xy[i * 2 + 1] = h - (Math.floor(k / per) + 0.5) * g;
        });
        return { x: x0, y: h - Math.ceil(list.length / per) * g };
      });
      return { xy, labels, dot: g * 0.74 };
    },

    // One disc for each project, five at most: the smallest may share one. Its area is the number of lines.
    project(w, h) {
      const xy = new Float32Array(N * 2);
      const count = order.project.map((a) => a.length);
      const rank = count.map((_, i) => i).sort((a, b) => count[b] - count[a]);
      const R = rank.map((p) => Math.sqrt(count[p]));
      const list = labelsFor('project');
      const names = rank.map((p) => $(`[data-index="${p}"]`, list));
      const wide = () => names.map((li) => li.offsetWidth);

      // All names side by side, each on one line, if there is room. If not, the largest disc
      // goes above the others in a tall box, or where wrapped names would touch.
      list.classList.remove('is-wrapped', 'is-stacked');
      let gap = clamp(w * 0.035, 14, 56);
      const full = wide();
      const level = sum(full) + gap * (rank.length - 1) <= w * 0.92 && h < w;
      list.classList.toggle('is-wrapped', !level);
      const stacked = !level && (h > w * 0.62 || sum(wide()) + 12 * (rank.length - 1) > w);
      const wrapped = !level && !(stacked && sum(full.slice(1)) + gap * (rank.length - 2) <= w);
      list.classList.toggle('is-stacked', stacked);
      list.classList.toggle('is-wrapped', wrapped);

      const slots = wide(), tall = names.map((li) => li.offsetHeight + 9);
      const row = rank.map((_, i) => i).slice(stacked ? 1 : 0);
      gap = Math.min(gap, (w - sum(row.map((i) => slots[i]))) / (row.length - 1));
      const slot = (i, c) => Math.max(2 * R[i] * c, slots[i]);
      const across = (c) => sum(row.map((i) => slot(i, c))) + gap * (row.length - 1);
      const down = (c) => Math.max(...row.map((i) => tall[i] + 2 * R[i] * c)) + (stacked ? tall[0] + 2 * R[0] * c + 16 : 0);
      const c = largest((stacked ? w * 0.74 : h) / (2 * R[0]), (v) => across(v) <= w + 0.5 && down(v) <= h);

      const place = [[R[0] * c, tall[0] + R[0] * c]];
      const base = stacked ? down(c) : h;
      const spare = (w - across(c)) / (row.length - 1);
      let x = 0;
      for (const i of row) {
        place[i] = [x + R[i] * c, base - R[i] * c];
        x += slot(i, c) + gap + spare;
      }
      const labels = [];
      rank.forEach((p, i) => {
        order.project[p].forEach((k, n) => {
          const r = c * Math.sqrt(n + 0.5), a = n * GOLDEN;
          xy[k * 2] = place[i][0] + Math.cos(a) * r;
          xy[k * 2 + 1] = place[i][1] + Math.sin(a) * r;
        });
        labels[p] = { x: place[i][0] - R[i] * c, y: place[i][1] - R[i] * c };
      });
      return { xy, labels, dot: c * Math.sqrt(Math.PI) * 0.76 };
    },

    hour(w, h) {
      const xy = new Float32Array(N * 2);
      const foot = 34, head = w < 560 ? 40 : 48;
      const cell = w / 24;
      const cw = cell * (w < 560 ? 0.8 : 0.72);
      const g = fitPitch(order.hour.map((a) => a.length), cw, h - foot - head, Math.max(7, w / 190));
      const per = Math.max(1, Math.floor(cw / g));
      const labels = [];
      // The day starts at 6 in the morning, so a night of work stays in one piece.
      for (let s = 0; s < 24; s++) {
        const hr = (s + 6) % 24;
        const x0 = s * cell + (cell - per * g) / 2;
        order.hour[hr].forEach((i, k) => {
          xy[i * 2] = x0 + ((k % per) + 0.5) * g;
          xy[i * 2 + 1] = h - foot - (Math.floor(k / per) + 0.5) * g;
        });
        labels[hr] = { x: s * cell + cell / 2, y: h - foot - Math.ceil(order.hour[hr].length / per) * g };
      }
      return { xy, labels, dot: g * 0.76 };
    },
  };

  /* ------------------------------------------------------------ the statue */

  // Pairs every line of the lead project (Krishna Fiber) with a dot at the same height in the statue,
  // so the dots move together and their paths rarely cross.
  let statue = null;
  const castStatue = () => {
    const M = window.STATUE;
    if (!M || statue) return;
    const at = new Uint16Array(bytes(M.xy).buffer);
    const radius = bytes(M.r);
    const own = order.project.find((list) => F.project[list[0]] === D.lead);
    const disc = own.map((i, n) => ({ i, x: Math.cos(n * GOLDEN) * Math.sqrt(n + 0.5), y: Math.sin(n * GOLDEN) * Math.sqrt(n + 0.5) }));
    const dots = own.map((_, n) => {
      const k = Math.floor((n * M.count) / own.length);
      return { x: at[k * 2] / 65535, y: at[k * 2 + 1] / 65535, r: radius[k] / 100 };
    });
    const inRows = (list) => {
      list.sort((a, b) => a.y - b.y);
      const out = [];
      for (let s = 0; s < list.length; s += 64) out.push(...list.slice(s, s + 64).sort((a, b) => a.x - b.x));
      return out;
    };
    const from = inRows(disc), to = inRows(dots);
    const seat = new Float32Array(N * 3);
    from.forEach((d, k) => seat.set([to[k].x, to[k].y, to[k].r], d.i * 3));
    statue = { seat, px: new Float32Array(N * 3), ratio: M.width / M.height, top: 0, height: 1 };
  };

  const layoutStatue = () => {
    if (!statue) return;
    const inner = lead.getBoundingClientRect(), f = figure.getBoundingClientRect();
    const h = Math.min(f.height, f.width / statue.ratio), w = h * statue.ratio;
    const x0 = f.left - inner.left + (f.width - w) / 2, y0 = f.bottom - inner.top - h;
    const { seat, px } = statue;
    for (let i = 0; i < N * 3; i += 3) {
      if (!seat[i + 2]) continue;
      px[i] = x0 + seat[i] * w;
      px[i + 1] = y0 + seat[i + 1] * h;
      px[i + 2] = Math.max(0.5, seat[i + 2] * 0.0031 * w);
    }
    statue.top = y0;
    statue.height = h;
    F.upload(2, px);
  };

  /* ------------------------------------------------------------ state */

  const S = {
    view: 'language', made: {}, morph: 1, morphAt: 0, dotFrom: 4, dotTo: 4, origin: [0, 0],
    T: 0, E: 0, cast: 0, lit: 0,
    cam: [0, 0], pointer: [0, 0], torch: [-999, -999], torchOn: 0, inside: false, hover: null, held: false,
    quiet: [-9, -9, 0, 0], words: [0, 0], where: 'top', W: 1, H: 1, screen: 1,
    time: 0, sway: 0,
    raf: 0, last: 0, start: 0, pace: 0.016, frames: 0, quick: 0, raised: 0, cap: 2, flat: null, lost: false,
  };

  const layoutCharts = () => {
    const w = chart.clientWidth, h = chart.clientHeight;
    if (!w || !h) return;
    const inner = sorted.getBoundingClientRect(), box = chart.getBoundingClientRect();
    S.origin = [box.left - inner.left, box.top - inner.top];
    for (const view of Object.keys(layouts)) {
      const L = (S.made[view] = layouts[view](w, h));
      const key = view === 'hour' ? 'hour' : 'index';
      $$('li', labelsFor(view)).forEach((li) => {
        const at = L.labels[+li.dataset[key]];
        li.style.setProperty('--x', at.x.toFixed(1) + 'px');
        li.style.setProperty('--y', at.y.toFixed(1) + 'px');
      });
    }
    const now = S.made[S.view];
    F.upload(0, now.xy);
    F.upload(1, now.xy);
    S.dotFrom = S.dotTo = now.dot;
    S.morph = 1;
  };

  const show = (view) => {
    if (!layouts[view]) return;
    const from = S.made[S.view];
    const changed = view !== S.view;
    S.view = view;
    sorted.dataset.shown = view;
    $$('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === view)));
    $$('[data-view]', sorted).forEach((el) => el.classList.toggle('is-on', el.dataset.view === view));
    if (!changed || !S.made[view]) return;
    closePeek();
    F.upload(0, from.xy);
    F.upload(1, S.made[view].xy);
    S.dotFrom = from.dot;
    S.dotTo = S.made[view].dot;
    S.morph = calm() ? 1 : 0;
    S.morphAt = performance.now();
    wake();
  };
  $$('[data-sort]').forEach((b) => b.addEventListener('click', () => show(b.dataset.sort)));

  /* ------------------------------------------------------------ size */

  // The story needs a window that can hold each part still while you scroll. If the window is
  // too small (a page zoomed to 300%, say), in print, or if the canvas is lost, the same page
  // flows normally and still pictures take the canvas's place.
  const setFlat = (flat) => {
    if (flat === S.flat) return;
    S.flat = flat;
    root.classList.toggle('gl', !flat);
    root.classList.toggle('no-gl', flat);
    if (!flat) return;
    [name, hero, sorted, lead, ...Object.values(sky)].forEach((el) => el.removeAttribute('style'));
    written.clear();
    closePeek();
  };
  // The text may spill out of its grid row, so its own height counts, not the row's.
  const bottom = (el) => el.offsetTop + Math.max(el.offsetHeight, el.scrollHeight);
  const fits = () => [[sorted, $('.sorted__say')], [lead, $('.lead-in__text')]].every(([panel, text]) => bottom(text) <= panel.clientHeight)
    && chart.clientWidth > 200 && chart.clientHeight > 110 && figure.clientHeight > 90;

  // The hills stand where the stylesheet puts them, or lower if the buttons would touch the name.
  const horizon = () => {
    root.style.removeProperty('--horizon');
    const usual = parseFloat(getComputedStyle(root).getPropertyValue('--horizon'));
    const size = parseFloat(getComputedStyle(name).fontSize);
    const capitals = name.offsetTop + size * (name.offsetHeight < size * 1.5 ? 0.15 : 0.1);
    const buttons = $('.actions', hero);
    const missing = buttons.offsetTop + buttons.offsetHeight + Math.max(16, size * 0.2) - capitals;
    if (missing <= 0) return usual;
    const lower = Math.min(0.9, usual + missing / S.screen);
    root.style.setProperty('--horizon', lower.toFixed(4));
    return lower;
  };
  let lay = [0.6, 1.02, 0.1, 0.25];

  // The charts and the statue are worked out once for each window size: in small steps after the
  // hills have appeared, or all at once if you get there first.
  let planned = '', later = 0, todo = [];
  const plan = (now) => {
    clearTimeout(later);
    later = 0;
    while (todo.length) {
      todo.shift()();
      if (now !== true && todo.length) {
        later = setTimeout(plan, 60);
        return;
      }
    }
  };

  const measure = (force) => {
    const stage = stages[S.where];
    if (!force && stage.clientWidth === S.W && stage.clientHeight === S.H) return;
    setFlat(false);
    if (S.lost || !fits()) setFlat(true);
    window.PAGE.keep();                               // the visitor stays where they were
    const w = S.W = stage.clientWidth, h = S.H = stage.clientHeight;
    S.screen = hero.offsetHeight;
    if (S.flat) {
      horizon();
      return;
    }
    F.resize(w, h, S.cap);
    if (S.where !== 'top') {
      const box = end.getBoundingClientRect(), buttons = $$('.button', end).map((el) => el.getBoundingClientRect());
      S.words = [Math.max(...buttons.map((r) => r.right)) - box.left, Math.max(...buttons.map((r) => r.bottom)) - box.top];
      return;
    }
    const far = horizon() * S.screen / h;             // the stage is taller than the first view while a phone shows its bars
    // The far hills hide the feet of the letters, never more than half of them.
    const letters = parseFloat(getComputedStyle(name).fontSize);
    lay = h / w > 1.2 ? [far, 0.98, 0.055, 0.13] : [far, Math.max(1.02, far + 0.36), Math.min(0.1, 0.55 * letters / h), 0.25];
    const n = note.getBoundingClientRect(), t = hero.getBoundingClientRect();
    S.quiet = [n.left - 6, n.top - t.top - 6, n.width + 12, n.height + 12];
    const size = `${w} ${h} ${document.fonts.status}`;
    if (size !== planned) {
      planned = size;
      todo = [sortLines, castStatue, layoutCharts, layoutStatue];
    }
    if (S.made[S.view] || scrollY > S.screen * 0.2) plan(true);
    else later = later || setTimeout(plan, 500);
  };

  /* ------------------------------------------------------------ where the canvas lives */

  // Which of the two scenes is in the window, or about to be.
  const near = { top: true, end: false };
  const lookout = new IntersectionObserver((entries) => {
    entries.forEach((e) => { near[e.target === top ? 'top' : 'end'] = e.isIntersecting; });
    wake();
  }, { rootMargin: '0px 0px 25% 0px' });
  lookout.observe(top);
  lookout.observe(end);
  const settle = () => {
    const want = near.end ? 'end' : 'top';
    if (want === S.where) return;
    S.where = want;
    stages[want].insertBefore(F.canvas, $('.ring', stages[want]));
    closePeek();
    measure(true);
  };

  /* ------------------------------------------------------------ one frame */

  const opening = (now, ease, time) => {
    const want = clamp(scrollY / S.screen, 0, 6);
    S.T += (want - S.T) * ease(9);
    if (Math.abs(want - S.T) < 0.0005) S.T = want;
    const T = S.T;
    if (later && T > 0.12) plan(true);
    const day = smooth(0.02, 0.94, T);
    S.morph = S.morph < 1 ? clamp((now - S.morphAt) / 1500) : 1;
    S.cast = calm() ? Number(T > 2) : clamp((T - 1.86) / 0.62);
    const torch = T < 0.4 && S.inside ? (S.hover ? 1 : 0.55) : 0;
    S.torchOn += (torch - S.torchOn) * ease(6);

    const picture = {
      lay, time, quiet: S.quiet,
      cam: [S.cam[0] + S.sway, S.cam[1], calm() ? 0 : smooth(0, 1.2, T) * 1.1],
      tone: F.along(F.MORNING, day),
      torch: [S.torch[0], S.torch[1], S.torchOn, 190],
      hills: T > 1 ? 0 : 1,
      mist: T > 1 ? 0 : calm() ? smooth(0.5, 0.9, T) : smooth(0.26, 0.98, T),
      go: calm() ? Number(T > 0.6) : clamp((T - 0.36) / 0.78),
      ink: smooth(0.3, 0.74, T),
      chart: [S.origin[0], S.origin[1], mix(S.dotFrom, S.dotTo, smooth(0, 1, S.morph))],
      cast: [S.cast, statue ? statue.top : 0, statue ? statue.height : 1],
      morph: S.morph, lit: S.lit, flock: false,
    };
    // Once, early on, every effect is drawn and at once painted over. A graphics card is slow
    // the first time it meets an effect, and this way nobody sees that.
    if (!S.warm && now - S.start > 700) {
      S.warm = true;
      F.draw({ ...picture, mist: 0.5, go: 0.5, ink: 0.5, morph: 0.5, cast: [0.5, 0, 1] });
      F.draw({ ...picture, go: 1, ink: 1, flock: true });
    }
    F.draw(picture);

    const panel = (el, here) => {
      put(el, 'opacity', here.toFixed(3));
      el.classList.toggle('is-here', here > 0.5);
    };
    const drift = calm() ? 0 : Math.min(T, 1) * S.screen;
    put(name, 'transform', `translate3d(0, ${(drift * 0.22).toFixed(1)}px, 0)`);
    put(hero, 'transform', `translate3d(0, ${(drift * -0.08).toFixed(1)}px, 0)`);
    put(name, 'opacity', T < 1 ? '1' : '0');      // by now the mist has covered it
    panel(hero, 1 - smooth(0.02, 0.22, T));
    panel(sorted, smooth(0.95, 1.08, T) * (1 - smooth(1.76, 1.88, T)));
    panel(lead, smooth(2.1, 2.34, T));
    put(sorted, '--named', smooth(1.04, 1.16, T).toFixed(3));
    put(sky.first, 'opacity', smooth(0, 0.34, day).toFixed(3));
    put(sky.sunrise, 'opacity', smooth(0.26, 0.62, day).toFixed(3));
    put(sky.day, 'opacity', smooth(0.58, 0.92, day).toFixed(3));
    if (S.hover) readable() ? placePeek() : closePeek();

    // Lamps twinkle and mist drifts. Ink stands still, so the loop may rest once every light is on.
    if (T !== want || S.morph < 1 || S.lit < 1) return true;
    return T < 1.16;
  };

  const evening = (ease, time) => {
    const want = clamp(1 - end.getBoundingClientRect().top / S.H, 0, 1.6);
    S.E += (want - S.E) * ease(7);
    if (Math.abs(want - S.E) < 0.0005) S.E = want;
    const small = S.W < 720 || S.H > S.W;
    // The birds fly beside the words, or below them in a narrow window. From their centre they reach about
    // 1.65 times `size` to each side, and 0.85 times up and down.
    const [right, bottom] = S.words;
    const size = small
      ? Math.min(S.W * 0.3, (S.H * 0.82 - bottom) / 1.7)
      : Math.min(S.W * 0.17, S.H * 0.32, (S.W - right - 30) / 3);
    const centre = small
      ? [S.W * 0.5, Math.max(S.H * 0.58, bottom + 20 + size * 0.85)]
      : [Math.max(S.W * 0.68, right + 30 + size * 1.65), S.H * 0.4];
    F.draw({
      lay: small ? [0.76, 1.03, 0.05, 0.1] : [0.7, 1.05, 0.09, 0.17],
      time, quiet: [-9, -9, 0, 0],
      cam: [S.cam[0] + S.sway, S.cam[1], calm() ? 0 : (1 - smooth(0, 1, S.E)) * -0.22],
      tone: F.HOURS.dusk,
      torch: [-999, -999, 0, 190],
      hills: 1, mist: 0,
      go: calm() ? 1 : clamp((S.E - 0.35) / 0.75),
      ink: 1,
      chart: [...centre, size],
      cast: [0, 0, 1],
      morph: 1, lit: 1, flock: true,
    });
    return true;                                       // the birds never rest
  };

  // On a slow machine, draw fewer pixels. If that does not speed things up, the browser is
  // holding the frame rate down itself, to save battery say, and the full sharpness returns.
  // If the machine was only busy for a while, it returns in steps, twice at most.
  const keepPace = (dt) => {
    if (dt > 0.1 || dt < 0.003 || S.paced) return;
    S.pace += (dt - S.pace) * 0.06;
    if (++S.frames < 60) return;
    S.frames = 0;
    const was = S.before;
    S.quick = S.pace < 1 / 48 ? S.quick + 1 : 0;
    if (S.pace > 1 / 42 && S.cap > 1) {
      S.before = was || { cap: S.cap, pace: S.pace };
      S.cap = Math.max(1, Math.min(S.cap, window.devicePixelRatio || 1) - 0.5);
    } else if (was && S.pace > was.pace * 0.86) {
      S.cap = was.cap;
      S.paced = true;
    } else {
      S.before = null;
      if (S.cap >= Math.min(2, window.devicePixelRatio || 1) || S.quick < 4 || S.raised === 2) return;
      S.cap = Math.min(2, S.cap + 0.5);
      S.quick = 0;
      S.raised++;
    }
    F.resize(S.W, S.H, S.cap);
  };

  const frame = (now) => {
    S.raf = 0;
    if (S.flat || document.hidden || !(near.top || near.end)) return;
    const gap = (now - S.last) / 1000;
    const dt = clamp(gap, 0.001, 0.05);
    S.last = now;
    S.start = S.start || now;                          // the first frame anyone sees
    settle();
    const ease = (k) => (calm() ? 1 : 1 - Math.exp(-dt * k));
    S.time += dt;                                      // the clock of all that moves by itself
    const time = calm() ? 12 : S.time;
    S.sway = calm() ? 0 : Math.sin(time * 0.11) * 0.22;
    S.lit = calm() ? 1 : clamp((now - S.start - 150) / 2300);
    S.cam[0] += ((calm() ? 0 : S.pointer[0]) - S.cam[0]) * ease(3);
    S.cam[1] += ((calm() ? 0 : S.pointer[1]) - S.cam[1]) * ease(3);

    if (!calm()) keepPace(gap);                        // before drawing: a new size empties the canvas
    const lively = S.where === 'top' ? opening(now, ease, time) : evening(ease, time);
    if (lively && !calm()) S.raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (S.raf) return;
    S.last = performance.now();
    S.raf = requestAnimationFrame(frame);
  };

  /* ------------------------------------------------------------ reading a line */

  const peek = $('.peek');
  const ring = $('.ring');
  const code = $('code', peek);
  const source = $('span', peek);
  const saying = $('#line-spoken');
  let lines = null, loading = null, failed = false;

  // The code itself is a separate file, fetched the first time you ask for a line.
  const loadLines = () => {
    loading = loading || new Promise((done) => {
      failed = false;
      const s = document.createElement('script');
      s.src = 'assets/js/lines.js';
      s.onload = () => { lines = window.FIELD_LINES.split('\n'); done(); };
      s.onerror = () => { failed = true; loading = null; done(); };
      document.head.append(s);
    });
    return loading;
  };

  const lineNo = new Uint16Array(N);
  const fileOf = new Uint8Array(N);
  {
    const step = new Uint16Array(bytes(D.step).buffer);
    let i = 0;
    D.files.forEach(([, , count], f) => {
      for (let k = 0, n = 0; k < count; k++, i++) {
        lineNo[i] = n += step[i];
        fileOf[i] = f;
      }
    });
  }

  // The same arithmetic as terrain() in field.js.
  const hillSpot = (x, d, h, v) => {
    const rise = calm() ? 0 : smooth(0, 1.2, S.T) * 1.1;
    let y = mix(lay[0], lay[1], Math.pow(d, 1.28)) * S.H;
    y -= h * mix(lay[2], lay[3], d) * S.H;
    y += v * mix(0.045, 0.12, d) * S.H;
    y -= rise * S.H * mix(0.02, 0.7, Math.pow(d, 1.15));
    y -= S.cam[1] * mix(1, 12, d);
    const px = (x - 0.5) * S.W * mix(1.1, 1.2, d) * (1 + rise * 0.3 * d);
    return [px + S.W / 2 - (S.cam[0] + S.sway) * mix(3, 36, d), y];
  };

  const state = () => (S.T < 0.3 ? 'hills' : S.T > 1.14 && S.T < 1.78 && S.morph === 1 ? 'chart' : statue && S.cast === 1 ? 'statue' : '');
  const readable = () => S.where === 'top' && state() !== '' && S.lit > 0.6;

  const spot = (i) => {
    const s = state();
    if (s === 'hills') return hillSpot(F.hill[i * 4], F.hill[i * 4 + 1], F.hill[i * 4 + 2], F.hill[i * 4 + 3]);
    if (s === 'statue') return statue.px[i * 3 + 2] ? [statue.px[i * 3], statue.px[i * 3 + 1]] : null;
    const { xy } = S.made[S.view];
    return [S.origin[0] + xy[i * 2], S.origin[1] + xy[i * 2 + 1]];
  };

  // Is a light behind a nearer ridge?
  const behind = (i, x, y) => {
    for (let q = Math.floor(i / F.PER) + 1; q < F.RIDGES; q++) {
      const d = q / (F.RIDGES - 1);
      const a = hillSpot(0, d, 0, 0)[0], b = hillSpot(1, d, 0, 0)[0];
      const t = clamp((x - a) / (b - a)) * (F.PER - 1);
      const k = q * F.PER + Math.floor(t);
      if (k + 1 >= N) continue;
      if (hillSpot(0, d, mix(F.heights[k], F.heights[k + 1], t % 1), 0)[1] < y - 1) return true;
    }
    return false;
  };

  const nearest = (mx, my, reach) => {
    const hills = state() === 'hills';
    const found = [];
    for (let i = 0; i < N; i++) {
      const at = spot(i);
      if (!at) continue;
      const q = (at[0] - mx) ** 2 + (at[1] - my) ** 2;
      if (q < reach * reach) found.push([q, i, at]);
    }
    found.sort((a, b) => a[0] - b[0]);
    const hit = found.slice(0, 24).find(([, i, [x, y]]) => !hills || !behind(i, x, y));
    return hit ? hit[1] : null;
  };

  const describe = (i) => {
    const text = lines ? lines[i] : '';
    const [p, path] = D.files[fileOf[i]];
    code.textContent = lines ? text || 'This line stays private.' : failed ? 'This line did not load. Try again.' : 'Loading the line…';
    code.classList.toggle('is-note', !text);
    source.textContent = `${path.split('/').pop()}, line ${number.format(lineNo[i])} · ${D.projects[p]}`;
  };
  const placePeek = () => {
    const [x, y] = spot(S.hover.i);
    const w = peek.offsetWidth, h = peek.offsetHeight;
    let left = x + 18 + w > S.W - 16 ? x - w - 18 : x + 18;
    let up = y - h - 14;
    if (state() === 'statue') {
      // Nothing may cover the statue, so its lines are read under the text beside it.
      const stage = stages.top.getBoundingClientRect(), t = $('.lead-in__text').getBoundingClientRect();
      left = t.left - stage.left;
      up = t.bottom - stage.top + 26;
    }
    peek.style.transform = `translate3d(${clamp(left, 12, Math.max(12, S.W - w - 12)).toFixed(1)}px, ${clamp(up, 80, S.H - h - 12).toFixed(1)}px, 0)`;
    ring.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };
  function closePeek() {
    S.hover = null;
    S.held = false;
    peek.classList.remove('is-on');
    ring.classList.remove('is-on');
  }
  const openPeek = (i) => {
    if (i === null) return closePeek();
    if (S.hover && S.hover.i === i) return;
    S.hover = { i };
    describe(i);
    placePeek();
    peek.classList.add('is-on');
    ring.classList.add('is-on');
    loadLines().then(() => {
      if (!S.hover || S.hover.i !== i) return;
      describe(i);
      placePeek();
    });
    wake();
  };

  const local = (e) => {
    const r = stages.top.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const reach = () => (state() === 'hills' ? 26 : 14);

  let looking = 0, here = null;
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    S.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    S.inside = true;
    here = e;
    if (looking || S.where !== 'top' || scrollY > S.screen * 4) return;
    looking = requestAnimationFrame(() => {
      looking = 0;
      const [x, y] = local(here);
      const busy = here.target.closest && here.target.closest('a, button, header');
      const hit = readable() && !busy ? nearest(x, y, reach()) : null;
      // A line chosen with the button stays until you point at another light.
      if (S.held && hit === null) return;
      S.held = false;
      S.torch = [x, y];
      openPeek(hit);
      wake();
    });
  }, { passive: true });
  root.addEventListener('pointerleave', () => { S.inside = false; closePeek(); });

  // Touch: tap near a light or a dot.
  $('.over').addEventListener('click', (e) => {
    if (e.target.closest('a, button') || !readable() || state() === 'statue') return;
    const [x, y] = local(e), hit = nearest(x, y, 34);
    openPeek(hit);
    if (hit === null) return;
    S.torch = [x, y];
    S.inside = true;
  });

  $('[data-pick]').addEventListener('click', async () => {
    await loadLines();
    for (let tries = 0; tries < 600; tries++) {
      const i = Math.floor(Math.random() * N);
      if (F.length[i] < 14 || (lines && !lines[i])) continue;
      const [x, y] = spot(i);
      const [left, top, w, h] = S.quiet, covered = x > left && x < left + w && y > top && y < top + h;
      if (x < 40 || x > S.W - 40 || y > S.H * 0.82 || covered || behind(i, x, y)) continue;
      openPeek(i);
      S.held = true;
      S.torch = [x, y];
      S.inside = true;
      saying.textContent = `${source.textContent}: ${code.textContent}`;
      break;
    }
  });

  /* ------------------------------------------------------------ keyboard */

  // Tabbing into a panel that has faded out brings it back.
  const bring = (panel, at) => panel.addEventListener('focusin', () => {
    if (!S.flat && !panel.classList.contains('is-here')) scrollTo({ top: S.screen * at, behavior: calm() ? 'instant' : 'smooth' });
  });
  bring(hero, 0);
  bring(sorted, 1.3);
  bring(lead, 2.55);

  /* ------------------------------------------------------------ start */

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); wake(); });
  document.addEventListener('visibilitychange', wake);
  const goFlat = () => { setFlat(true); window.PAGE.keep(); };
  addEventListener('field:lost', () => { S.lost = true; goFlat(); });
  addEventListener('field:restored', () => {
    S.lost = false;
    planned = '';                                     // the new canvas knows no positions yet
    measure(true);
    wake();
  });
  addEventListener('beforeprint', goFlat);
  addEventListener('afterprint', () => { measure(true); wake(); });
  still.addEventListener('change', wake);
  document.fonts.ready.then(() => { measure(true); wake(); });

  measure(true);
  S.T = clamp(scrollY / S.screen, 0, 6);
  const asked = new URLSearchParams(location.search).get('sort');
  show(Object.keys(layouts).includes(asked) ? asked : S.view);
  wake();
  window.SCENE = { S, show, wake };
})();
