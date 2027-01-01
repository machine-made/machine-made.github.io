'use strict';
{
  const G = SITE.groups;
  const $ = (i) => document.getElementById(i),
    el = (t, c, x) => {
      const e = document.createElement(t);
      if (c) e.className = c;
      if (x != null) e.textContent = x;
      return e;
    },
    link = (h, x) => {
      const a = el('a', '', x);
      a.href = h;
      return a;
    };
  /* calm: no camera moves. The scene itself keeps moving until someone presses pause. */
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    cards = [];
  let still = false,
    dirty = 1;
  for (const [t, L, f] of G) {
    const s = el('section', 'g'),
      c = el('div', 'c ' + (f || ''));
    s.append(el('h2', '', t), c);
    for (const [n, l, p, g, d, own] of L) {
      const k = el('article', 'k'),
        i = el('div'),
        b = el('div', 't'),
        h = el('h3'),
        m = el('div', 'm'),
        o = el('canvas', 'o'),
        q = el('canvas', 'n');
      o.setAttribute('aria-hidden', 'true');
      q.setAttribute('aria-hidden', 'true');
      h.append(link(own || SITE.url + n, n));
      m.append(el('span', '', g));
      if (d)
        m.append(link(d == 1 ? '#demos' : d, d == 1 ? 'See the demo' : /atlas/.test(d) ? 'Open it' : 'Read the docs'));
      b.append(h, el('p', '', l), el('p', 'p', p), m);
      i.append(o, q, b);
      k.append(i);
      c.append(k);
      holes(q, n);
      cards.push({ n, k, o, q, vis: false, on: false, a: cards.length * 0.7, s: -9 });
    }
    $('soft').append(s);
  }
  $('list').remove();
  /* the project name in IBM card code */
  function holes(c, n, at = -1) {
    const x = c.getContext('2d'),
      W = n.length * 6,
      H = 12 * 4;
    if (c.width != W * 2) {
      c.width = W * 2;
      c.height = H * 2;
      c.style.width = W + 'px';
      c.style.height = H + 'px';
      x.scale(2, 2);
    }
    x.clearRect(0, 0, W, H);
    [...n].forEach((ch, i) => {
      const on = hollerith(ch);
      for (let r = 0; r < 12; r++) {
        const h = on.includes(r);
        x.fillStyle = h ? (i == at ? '#ff5238' : '#d6eef6') : i == at ? '#8fa1aa' : '#2b3a42';
        h ? x.fillRect(i * 6 + 1, r * 4, 3, 3.2) : x.fillRect(i * 6 + 2, r * 4 + 1, 1, 1);
      }
    });
  }
  function route() {
    const d = !!$('demos') && location.hash == '#demos';
    if ($('demos')) $('demos').hidden = !d;
    $('home').hidden = d;
    document
      .querySelectorAll('nav a[href^="#"]')
      .forEach((a) =>
        (a.hash == '#demos') == d ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
      );
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  route();
  const R = (() => {
    try {
      return makeRenderer();
    } catch (e) {
      console.error(e);
      return null;
    }
  })();
  /* the pictures take over when the scene cannot start, or fails later */
  const off = () => document.body.classList.contains('no'),
    flat = () => {
      if (off()) return;
      document.body.classList.add('no');
      for (const c of cards) {
        const im = new Image();
        im.src = 'img/' + c.n + '.jpg';
        im.alt = '';
        im.className = 'o';
        im.style.cssText = 'object-fit:contain;mix-blend-mode:screen';
        c.o.replaceWith(im);
      }
    };
  $('stop').addEventListener('click', () => {
    still = !still;
    dirty = 1;
    if (!still) for (const c of cards) if (c.on) c.s = -1.7;
    $('stop').setAttribute('aria-pressed', still);
    $('stop').setAttribute('aria-label', still ? 'Play motion' : 'Pause motion');
  });
  const safe = (f) => (x) => {
    if (!off())
      try {
        f(x);
      } catch (e) {
        console.error(e);
        flat();
      }
  };
  if (R) R.cv.addEventListener('webglcontextlost', flat);
  if (!R) flat();
  else
    Promise.race([
      Promise.all([document.fonts.load('600 40px Weft'), document.fonts.load('700 90px Sans')]),
      new Promise((r) => setTimeout(r, 2500)),
    ])
      .catch(() => {})
      .then(start)
      .catch((e) => {
        console.error(e);
        flat();
      });
  function start() {
    const made = {},
      cv = $('loom'),
      cx = cv.getContext('2d', { alpha: false });
    let hero_, key, C;
    let W = 0,
      H = 0,
      dpr = 1,
      mx = 0,
      my = 0,
      ex = 0,
      ey = 0,
      q = 1,
      last = performance.now(),
      fr = 0,
      slow = 0,
      rr = 0,
      clock = 0,
      lock = 0,
      was = 0,
      avg = 0.03;
    const size = () => {
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W) return;
      dpr =
        Math.min(devicePixelRatio || 1, 2, Math.sqrt(((hero_ && hero_.cap) || 3.2e6) / (W * H)), R.max / W, R.max / H) *
        q;
      const nw = Math.round(W * dpr),
        nh = Math.round(H * dpr);
      if (cv.width != nw || cv.height != nh) {
        cv.width = nw;
        cv.height = nh;
        if (hero_ && C) hero();
      }
      for (const c of cards) {
        const r = c.o.getBoundingClientRect(),
          d = Math.min(devicePixelRatio || 1, 2);
        if (r.width && (c.r != r.width || c.rh != r.height)) {
          c.r = r.width;
          c.rh = r.height;
          c.w = c.o.width = Math.round(r.width * d);
          c.h = c.o.height = Math.round((r.width * d * c.o.offsetHeight) / c.o.offsetWidth);
          c.x = c.o.getContext('2d', { alpha: false });
          c.dirty = 1;
        }
      }
    };
    const ro = new ResizeObserver(safe(size));
    ro.observe(document.body);
    ro.observe(cv);
    addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType == 'mouse') {
          mx = e.clientX / innerWidth - 0.5;
          my = e.clientY / innerHeight - 0.5;
        }
      },
      { passive: true },
    );
    const io = new IntersectionObserver(
      (L) =>
        L.forEach((e) => {
          const c = cards.find((c) => c.k == e.target);
          c.vis = e.isIntersecting;
          c.dirty = 1;
        }),
      { rootMargin: '80px' },
    );
    cards.forEach((c) => {
      io.observe(c.k);
      const f = (v) => () => {
        c.on = v;
        c.dirty = 1;
        if (v && !still) c.s = -1.7;
      };
      c.k.addEventListener('pointerenter', f(true));
      c.k.addEventListener('pointerleave', f(false));
      c.k.addEventListener('focusin', f(true));
      c.k.addEventListener('focusout', f(false));
    });
    function pick(k) {
      if (!made[k]) made[k] = HEROES[k](R);
      key = k;
      hero_ = made[k];
      if (calm) hero_.settle();
      q = 1;
      slow = 0;
      marks();
      dirty = 1;
      size();
    }
    cv.addEventListener('click', () => {
      if (!still) hero_.hit();
    });
    /* callouts */
    const svg = document.querySelector('#call svg'),
      NS = 'http://www.w3.org/2000/svg';
    function marks() {
      svg.replaceChildren();
      $('call')
        .querySelectorAll('div')
        .forEach((d) => d.remove());
      C = hero_.marks.map((c) => {
        const g = document.createElementNS(NS, 'g'),
          p = document.createElementNS(NS, 'path'),
          o = document.createElementNS(NS, 'circle'),
          d = el('div', c.h ? 'h' : '');
        o.setAttribute('r', '4');
        g.append(p, o);
        if (c.h) g.setAttribute('class', 'h');
        svg.append(g);
        d.append(el('b', '', c.t), el('span', '', c.s));
        $('call').append(d);
        return { ...c, p, o, d };
      });
    }
    const mix = (a, b, t) => a + (b - a) * t,
      mv = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
    function hero() {
      const nar = W < 760,
        run = $('run').getBoundingClientRect(),
        p = Math.min(1, Math.max(0, -run.top / Math.max(1, run.height - H))),
        e = calm ? 0 : p * p * (3 - 2 * p);
      const v = hero_.view,
        sw = calm ? 0 : 1,
        yaw = v.yaw + sw * (ex * 0.6 + (v.sway || 0.16) * Math.sin(clock * 0.16)),
        pit = Math.max(v.pmin || -9, v.pit + sw * (ey * (v.ky || 0.4) + 0.022 * Math.sin(clock * 0.19))),
        D = nar
          ? Math.min(v.nar * 1.25, Math.max(v.nar, ((v.nar * 0.46 * H) / W) * 1.05))
          : v.D * Math.max(1, (1.5 * H) / W),
        at = v.at,
        eye = [
          at[0] + D * Math.sin(yaw) * Math.cos(pit),
          at[1] + D * Math.sin(pit),
          at[2] + D * Math.cos(yaw) * Math.cos(pit),
        ];
      const E2 = mv(eye, v.eye2, e),
        cam = {
          eye: E2,
          at: mv(at, v.at2, e),
          fov: 0.56,
          dist: Math.max(2, Math.hypot(...sub(E2, mv(at, v.at2, e)))),
          sx: mix(nar ? 0 : v.sx, 0, e),
          sy: mix(nar ? v.sy : 0, 0, e),
        };
      const V = R.draw(hero_.items(), cam, cx, cv.width, cv.height, {
        gain: 1 - 0.3 * e,
        sd: fr % 97,
        pt: 0.3,
        t: clock,
      });
      $('lead').style.opacity = Math.max(0, 1 - p * 2.6);
      $('lead').style.visibility = p > 0.4 ? 'hidden' : '';
      $('call').style.opacity = Math.max(0, 1 - p * 4);
      if (p < 0.3)
        for (const c of C) {
          c.d.style.display = c.p.parentNode.style.display = nar ? 'none' : '';
          if (nar) continue;
          if (c.k) {
            const k = c.k();
            c.d.style.opacity = c.p.parentNode.style.opacity = k;
            if (k < 0.02) continue;
          }
          const P = project(V, c.a(), W, H),
            tw = c.d.offsetWidth;
          let X = c.lx ? W * c.lx : P[0] + c.dx,
            Y = c.lx ? H * c.ly : P[1] + c.dy;
          if (!c.lx) {
            X = Math.max(W * 0.4, Math.min(X, W - tw - 32));
            Y = Math.max(100, Math.min(Y, H - 150));
          }
          const up = c.lx,
            xe = X + tw;
          c.p.setAttribute(
            'd',
            up
              ? `M${P[0].toFixed(1)} ${P[1].toFixed(1)}L${(xe + 26).toFixed(1)} ${Y.toFixed(1)}H${(xe + 8).toFixed(1)}`
              : `M${P[0].toFixed(1)} ${P[1].toFixed(1)}L${(X - 26).toFixed(1)} ${Y.toFixed(1)}H${(X - 8).toFixed(1)}`,
          );
          c.o.setAttribute('cx', P[0]);
          c.o.setAttribute('cy', P[1]);
          c.d.style.transform = `translate(${X}px,${Y - 10}px)`;
        }
    }
    const bead = (() => {
      const g = new Geo(1);
      g.pt([0, 0, 0], 7, 1).pt([0, 0, 0], 3, 0);
      return R.mesh(g);
    })();
    function card(c, dt) {
      if (!c.w) return;
      if (!c.m) {
        const g = new Geo(c.n.length * 7 + 3);
        MODELS[c.n](g);
        c.m = R.mesh(g);
        c.go = g.hot.filter((p) => p.length > 7);
      }
      if (!still) {
        c.a += dt * (c.on ? 1.1 : 0.22);
        if (c.s > -5) {
          c.s += dt * 2.6;
          if (c.s > 2) c.s = -9;
        }
      }
      const flat = SITE.flat.includes(c.n),
        yaw = flat ? ((SITE.turn && SITE.turn[c.n]) || 0.22) + 0.36 * Math.sin(c.a * 0.8) : c.a,
        pit = SITE.pit[c.n] ?? 0.24,
        D = 5.4;
      const it = [{ m: c.m }];
      if (!still)
        c.go.forEach((p, i) => {
          const u = (clock * 0.22 + i * 0.37) % 1.25;
          if (u < 1) {
            const j = u * (p.length - 1),
              a = p[j | 0],
              b = p[Math.min(p.length - 1, (j | 0) + 1)],
              q = add(a, sub(b, a), j % 1);
            it.push({
              m: bead,
              M: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...q, 1]),
              gain: Math.min(1, 8 * u, 8 * (1 - u)) * 1.6,
            });
          }
        });
      R.draw(
        it,
        {
          eye: [D * Math.sin(yaw) * Math.cos(pit), D * Math.sin(pit), D * Math.cos(yaw) * Math.cos(pit)],
          at: [0, 0, 0],
          fov: 0.58,
          dist: D,
        },
        c.x,
        c.w,
        c.h,
        { gain: c.on ? 1.35 : 1, scan: c.s, sd: fr % 89, pt: 0.42, t: still ? 0 : clock + c.n.length },
      );
    }
    const frame = safe((now) => {
      const raw = (now - last) / 1000,
        dt = Math.min(0.05, raw);
      last = now;
      if (!still) {
        fr++;
        clock += dt;
      }
      if (!$('home').hidden) {
        ex += (mx - ex) * Math.min(1, dt * 4);
        ey += (my - ey) * Math.min(1, dt * 4);
        if ($('run').getBoundingClientRect().bottom > 0 && W) {
          if (!still || dirty) {
            if (!still) hero_.step(dt);
            hero();
            dirty = 0;
          }
          /* drop resolution once or twice on slow devices */
          /* a phone that saves battery shows 30 frames whatever we draw: if less detail brings nothing, put it back */
          if (!lock && raw > 0.022 && raw < 0.4) {
            avg += (raw - avg) * 0.1;
            if (++slow > 40) {
              slow = 0;
              if (was && avg > was * 0.85) {
                lock = 1;
                q = Math.min(1, q / 0.75);
                size();
              } else if (q > 0.5) {
                was = avg;
                q *= 0.75;
                size();
              }
            }
          } else if (slow > 0) slow -= 0.5;
        }
        const vis = cards.filter((c) => c.vis);
        /* the card reader goes over each name, one letter at a time */ if (!still)
          for (const c of vis) {
            const at = ((clock * 7 + c.n.length * 5) | 0) % (c.n.length + 16);
            if (at != c.at) {
              c.at = at;
              holes(c.q, c.n, at);
            }
          }
        if (vis.length) {
          const n = Math.min(vis.length, 3);
          for (let i = 0; i < vis.length; i++) {
            const c = vis[i];
            c.acc = still ? 0 : (c.acc || 0) + dt;
            const turn = (((i - rr) % vis.length) + vis.length) % vis.length < n;
            if (c.on || c.dirty || (turn && !still)) {
              card(c, c.acc);
              c.acc = 0;
              c.dirty = 0;
            }
          }
          rr = (rr + n) % vis.length;
        }
      }
      requestAnimationFrame(frame);
    });
    addEventListener(
      'scroll',
      () => {
        dirty = 1;
      },
      { passive: true },
    );
    pick(Object.keys(HEROES)[0]);
    requestAnimationFrame(frame);
  }
}
