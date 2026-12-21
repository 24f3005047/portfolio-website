/*
  Everything outside the canvas in scene.js: the menu, the switches, the screen
  recordings, the way sections arrive, and the game.
*/
(() => {
  'use strict';

  const D = window.FIELD_DATA;
  if (!D) return;                                     // start.js then shows the page without scripts

  const root = document.documentElement;
  root.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------ the address remembers a choice */

  const asked = new URLSearchParams(location.search);
  const remember = (key, value, usual) => {
    try {
      const url = new URL(location.href);
      if (value === usual) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
      history.replaceState(history.state, '', url);
    } catch { /* a page opened from a folder has no address to change */ }
  };

  /* ------------------------------------------------------------ menu */

  const bar = $('.bar');
  const scene = $('#top');
  const hero = $('.hero');
  const foot = $('.foot');
  const places = [['#contact', $('#contact')], ['#about', $('#about')], ['#work', $('#work')]];
  const theme = $('meta[name="theme-color"]');
  const grounds = [[$('.clothes'), '#2a0b5e'], [$('.nail'), '#ff8f97'], [$('.contact'), '#f3ebe2'], [$('.day'), '#ebeff0'], [$('.reel'), '#000000']];
  let lastY = scrollY;
  let waiting = 0;

  // The menu steps aside while you read on and returns when you scroll back up.
  const menu = () => {
    waiting = 0;
    const y = scrollY;
    bar.classList.toggle('is-solid', scene.getBoundingClientRect().bottom < innerHeight + 4);
    // 0.41 is where dark letters become easier to read than light ones against the sunrise.
    root.classList.toggle('is-day', y > hero.offsetHeight * (root.classList.contains('gl') ? 0.41 : 0.9));
    const day = root.classList.contains('is-day');
    if (Math.abs(y - lastY) > 5) {
      bar.classList.toggle('is-away', y > lastY && y > innerHeight * 1.1);
      lastY = y;
    }
    // The browser's own bar, and what shows when you pull past either end, follow the scene.
    const ground = grounds.find(([el]) => { const r = el.getBoundingClientRect(); return r.top <= 1 && r.bottom > 1; });
    const open = bar.classList.contains('is-solid') && !bar.classList.contains('is-away');
    const tone = !day ? '#081626' : open || !ground ? '#e8eef1' : ground[1];
    if (theme.content !== tone) theme.content = tone;
    const below = foot.getBoundingClientRect().top < innerHeight ? 'var(--dusk)' : day ? '' : 'var(--night)';
    if (root.style.backgroundColor !== below) root.style.backgroundColor = below;
    const here = places.find(([, el]) => el.getBoundingClientRect().top < innerHeight * 0.5);
    $$('nav a', bar).forEach((a) => {
      if (here && a.hash === here[0]) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', () => { waiting = waiting || requestAnimationFrame(menu); }, { passive: true });
  menu();

  /* ------------------------------------------------------------ the reader's place */

  // Turning a phone or resizing the window makes every part taller or shorter. What you were looking
  // at then comes back to the same height in the window. scene.js calls keep() when the scene changes.
  const LINE = 0.3;                                   // where the eye is, from the top of the window
  const parts = [hero, $('.sorted'), $('.lead-in')];
  const RESTS = [0, 1.35, 2.55];                      // where each part of the live scene stands still, in screens
  const blocks = [...parts, ...$$('.reel video, .reel img, .reel p, .reel h3, .log__notes, .day h2, .day h3, .day p, .day img, .day canvas, .tools, .contact h2, .contact p, .foot p')];
  const live = () => root.classList.contains('gl');
  const shapeNow = () => `${root.clientWidth} ${hero.offsetHeight} ${live()}`;
  let place = null, shape = shapeNow(), changed = -1e9, touched = 0, marking = 0;
  // A phone that turns also moves the page by itself, up to half a second later. Until then, or until
  // a finger takes over, its position says nothing about the reader.
  const handheld = matchMedia('(hover: none)');
  ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach((type) => addEventListener(type, () => { touched = performance.now(); }, { passive: true }));
  const settling = () => handheld.matches && performance.now() - changed < 1000 && touched < changed;

  const mark = () => {
    if (settling()) {
      marking = setTimeout(mark, 400);
      return;
    }
    if (shapeNow() !== shape || (place && Math.abs(scrollY - place.y) < 2)) return;
    const line = innerHeight * LINE;
    if (live() && scene.getBoundingClientRect().bottom > line) {
      place = { turn: scrollY / hero.offsetHeight, y: scrollY };
      return;
    }
    let least = Infinity;
    for (const el of blocks) {
      const r = el.getBoundingClientRect();
      const away = line < r.top ? r.top - line : Math.max(0, line - r.bottom);
      if (!r.height || away >= least) continue;
      least = away;
      place = { el, share: clamp((line - r.top) / r.height), beyond: line < r.top ? -away : away, y: scrollY };
    }
  };

  const put = () => {
    const { el, turn } = place, screen = hero.offsetHeight;
    let y;
    if (el && !(live() && parts.includes(el))) {
      const r = el.getBoundingClientRect();
      y = scrollY + r.top + r.height * place.share + place.beyond - innerHeight * LINE;
    } else if (el) y = RESTS[parts.indexOf(el)] * screen;
    else if (live()) y = turn * screen;
    else y = scrollY + parts[turn < 0.6 ? 0 : turn < 1.82 ? 1 : 2].getBoundingClientRect().top;
    try {
      scrollTo({ top: y, behavior: 'instant' });
    } catch {                                           // Safari before 15.4 knows no 'instant'
      root.style.scrollBehavior = 'auto';
      scrollTo(0, y);
      root.style.scrollBehavior = '';
    }
    place.y = scrollY;
  };

  const keep = () => {
    const now = shapeNow();
    if (now === shape) return;
    shape = now;
    changed = performance.now();
    if (!place) return;
    put();
    [150, 450, 900].forEach((wait) => setTimeout(() => { if (settling() && shapeNow() === shape) put(); }, wait));
  };
  addEventListener('resize', keep);
  addEventListener('scroll', () => { clearTimeout(marking); marking = setTimeout(mark, 120); }, { passive: true });

  /* ------------------------------------------------------------ switches */

  // Slides the dark pill under whichever button is pressed.
  $$('.segment').forEach((el) => {
    const place = () => {
      const on = $('[aria-pressed="true"]', el);
      el.style.setProperty('--before', `${on.offsetLeft}px`);
      el.style.setProperty('--after', `${el.offsetWidth - on.offsetLeft - on.offsetWidth}px`);
    };
    new MutationObserver(place).observe(el, { subtree: true, attributeFilter: ['aria-pressed'] });
    // When the window changes size the pill jumps to its place. It slides only when you choose.
    new ResizeObserver(() => {
      el.classList.remove('is-ready');
      place();
      el.getBoundingClientRect();
      el.classList.add('is-ready');
    }).observe(el);
    place();
    el.classList.add('is-ready');
  });

  // Charts. scene.js does the work, and reads the address when it starts; this keeps it in step.
  $$('[data-sort]').forEach((b) => b.addEventListener('click', () => remember('sort', b.dataset.sort, 'language')));

  // Trekking Management: one app, three people.
  const tabs = $$('[data-role-tab]');
  const setRole = (role) => {
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.roleTab === role)));
    $$('.trek__roles [data-role]').forEach((p) => p.classList.toggle('is-on', p.dataset.role === role));
    $$('.trek__screens [data-role]').forEach((img) => {
      // The old screen stays underneath until the new one has covered it.
      img.classList.toggle('was-on', img.classList.contains('is-on') && img.dataset.role !== role);
      img.classList.toggle('is-on', img.dataset.role === role);
    });
  };
  tabs.forEach((b) => b.addEventListener('click', () => {
    setRole(b.dataset.roleTab);
    remember('role', b.dataset.roleTab, 'trekker');
  }));
  if (tabs.some((b) => b.dataset.roleTab === asked.get('role'))) setRole(asked.get('role'));

  /* ------------------------------------------------------------ screen recordings */

  // They run by themselves while they are on screen. If the visitor asked their device for less
  // motion, the first picture stays instead.
  $$('.film video').forEach((video) => {
    let inView = false;
    const follow = () => {
      if (!inView || document.hidden || still.matches) return video.pause();
      // A browser that is saving power may refuse. The film then starts with the next touch.
      video.play().catch(() => ['pointerup', 'touchend'].forEach((type) => addEventListener(type, follow, { once: true })));
    };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) video.preload = 'auto'; }, { rootMargin: '700px' }).observe(video);
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; follow(); }, { threshold: 0.3 }).observe(video);
    document.addEventListener('visibilitychange', follow);
    still.addEventListener('change', follow);
  });

  /* ------------------------------------------------------------ arrivals */

  const arriving = $$('[data-reveal]');
  arriving.forEach((el) => {
    const group = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
    el.style.setProperty('--i', group.indexOf(el));
  });
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    seen.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  arriving.forEach((el) => seen.observe(el));
  root.classList.add('reveals');

  /* ------------------------------------------------------------ stone, paper, scissors */

  const board = $('.play__board canvas');
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const COLOURS = ['#d06a08', '#1f5f8f', '#12293c', '#2a8c7d'];      // HTML, CSS, JavaScript, Python
  const lang = bytes(D.lang);
  const GAME = D.game;                                // the project whose lines draw the shapes
  // One dot for each line of the game, in the colour of its language.
  const tint = [...bytes(D.project)].flatMap((p, i) => (p === GAME ? [lang[i]] : [])).sort();
  const COUNT = tint.length;

  // Each shape is COUNT points in a box from -1 to 1.
  const stone = () => Array.from({ length: COUNT }, (_, k) => {
    const a = k * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt((k + 0.5) / COUNT) * (1 + 0.07 * Math.cos(2 * a + 0.7) + 0.05 * Math.cos(3 * a - 1.1));
    return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.8 + 0.1];
  });

  // A sheet with a folded corner: full rows, less a small triangle.
  const paper = () => {
    let best = null;
    for (let c = 8; c < 15; c++) for (let r = 8; r < 15; r++) for (let f = 2; f < 5; f++) {
      const over = c * r - (f * (f + 1)) / 2 - COUNT;
      const score = over * 10 + Math.abs(c - r);
      if (over >= 0 && (!best || score < best.score)) best = { c, r, f, score };
    }
    const { c, r, f } = best, out = [];
    for (let y = 0; y < r; y++) for (let x = 0; x < c - Math.max(0, f - y); x++) {
      out.push([(x / (c - 1) - 0.5) * 1.42, (y / (r - 1) - 0.5) * 1.84]);
    }
    return out.slice(0, COUNT);
  };

  const scissors = () => {
    const lines = [];
    for (const s of [1, -1]) {
      const blade = (from, to) => lines.push([(t) => [s * (from[0] + (to[0] - from[0]) * t), from[1] + (to[1] - from[1]) * t], Math.hypot(to[0] - from[0], to[1] - from[1])]);
      blade([-0.46, -0.98], [-0.1, 0.12]);
      blade([-0.46, -0.98], [0.03, 0.04]);
      blade([0.0, 0.1], [0.24, 0.5]);
      lines.push([(t) => [s * (0.4 + 0.27 * Math.cos(t * Math.PI * 2)), 0.72 + 0.27 * Math.sin(t * Math.PI * 2)], 0.27 * Math.PI * 2]);
    }
    const whole = lines.reduce((sum, [, l]) => sum + l, 0);
    const out = [];
    let want = 0;
    lines.forEach(([at, l]) => {
      want += (l / whole) * COUNT;
      const n = Math.round(want) - out.length;
      for (let k = 0; k < n; k++) out.push(at((k + 0.5) / n));
    });
    return out;
  };

  const SHAPES = [stone(), paper(), scissors()];
  const NAMES = ['stone', 'paper', 'scissors'];
  const WINS = { 0: 2, 1: 0, 2: 1 };                                  // stone beats scissors, and so on
  const HOW = ['Stone blunts scissors.', 'Paper covers stone.', 'Scissors cut paper.'];

  const ctx = board.getContext('2d');
  const sides = $$('.play__side');
  const hand = (shape) => ({ from: SHAPES[shape], to: SHAPES[shape], at: -1e9, fade: 1, fadeTo: 1 });
  const hands = [hand(0), hand(2)];
  const DURATION = 760;
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);
  let drawing = 0;

  const where = (h, k, now) => {
    const wait = ((k * 37) % COUNT) / COUNT * 0.34;
    const t = easeOut(clamp((now - h.at) / DURATION * 1.34 - wait));
    const [ax, ay] = h.from[k], [bx, by] = h.to[k];
    const arc = Math.sin(t * Math.PI) * 0.16;
    return [ax + (bx - ax) * t + arc * Math.sin(k * 2.4), ay + (by - ay) * t + arc * Math.cos(k * 2.4)];
  };

  const paint = (now) => {
    drawing = 0;
    const w = board.clientWidth, h = board.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (board.width !== Math.round(w * dpr) || board.height !== Math.round(h * dpr)) {
      board.width = Math.round(w * dpr);
      board.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let busy = false;
    hands.forEach((one, side) => {
      // Each shape stands above its own score.
      const x0 = sides[side].offsetLeft - board.offsetLeft + sides[side].offsetWidth / 2, y0 = h * 0.5;
      const size = Math.min(h * 0.46, (side ? w - x0 : x0) * 0.93);
      one.fade += (one.fadeTo - one.fade) * (still.matches ? 1 : 0.14);
      if (Math.abs(one.fadeTo - one.fade) > 0.01 || now - one.at < DURATION) busy = true;
      ctx.globalAlpha = one.fade;
      for (let k = 0; k < COUNT; k++) {
        const [x, y] = where(one, k, now);
        ctx.fillStyle = COLOURS[tint[k]];
        ctx.beginPath();
        ctx.arc(x0 + x * size, y0 + y * size, size * 0.044, 0, 7);
        ctx.fill();
      }
    });
    if (busy) redraw();
  };
  const redraw = () => { drawing = drawing || requestAnimationFrame(paint); };
  new ResizeObserver(redraw).observe(board);

  const morph = (side, shape) => {
    const one = hands[side], now = performance.now();
    one.from = SHAPES[0].map((_, k) => where(one, k, now));
    one.to = SHAPES[shape];
    one.at = still.matches ? -1e9 : now;
    one.fadeTo = 1;
    redraw();
  };

  const score = { you: 0, computer: 0, draws: 0 };
  const say = $('.play__say');
  const format = new Intl.NumberFormat('en-IN');
  const post = (share = 1, base = { you: 0, computer: 0, draws: 0 }) => Object.keys(score).forEach((key) => {
    $(`[data-score="${key}"]`).textContent = format.format(Math.round(base[key] + (score[key] - base[key]) * share));
  });
  const any = () => Math.floor(Math.random() * 3);
  const judge = (you, computer) => (you === computer ? 'draws' : WINS[you] === computer ? 'you' : 'computer');

  let timer = 0, counting = 0;
  const interrupt = () => { clearTimeout(timer); cancelAnimationFrame(counting); };
  $$('[data-throw]').forEach((b) => b.addEventListener('click', () => {
    const you = +b.dataset.throw, computer = any(), result = judge(you, computer);
    interrupt();
    post();
    morph(0, you);
    morph(1, computer);
    score[result]++;
    timer = setTimeout(() => {
      hands[0].fadeTo = result === 'computer' ? 0.26 : 1;
      hands[1].fadeTo = result === 'you' ? 0.26 : 1;
      redraw();
      post();
      say.textContent = result === 'draws'
        ? `You both picked ${NAMES[you]}. Nobody wins.`
        : `${HOW[result === 'you' ? you : computer]} ${result === 'you' ? 'You win.' : 'The computer wins.'}`;
    }, still.matches ? 0 : 560);
  }));

  // Both sides pick at random, so each result should come close to a third.
  $('[data-many]').addEventListener('click', () => {
    interrupt();
    const base = { ...score }, rounds = { you: 0, computer: 0, draws: 0 };
    for (let i = 0; i < 1000; i++) rounds[judge(any(), any())]++;
    Object.keys(score).forEach((key) => { score[key] += rounds[key]; });
    say.textContent = 'Playing…';
    const t0 = performance.now(), LONG = still.matches ? 1 : 1500;
    let shown = -1;
    const run = (now) => {
      const t = clamp((now - t0) / LONG);
      post(t, base);
      const step = Math.floor(t * 4);
      if (step !== shown) { shown = step; morph(0, any()); morph(1, any()); }
      if (t < 1) {
        counting = requestAnimationFrame(run);
        return;
      }
      say.textContent = `You won ${rounds.you}, lost ${rounds.computer} and drew ${rounds.draws}. Chance gives about a third each.`;
    };
    counting = requestAnimationFrame(run);
  });

  window.PAGE = { keep };                             // everything here is ready; see start.js
})();
