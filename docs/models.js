'use strict';
/* One object per project. Each one shows what the software does. Everything fits a sphere of radius about 1.3. */
const MODELS = {
  'minuit2-rs'(g) {
    const F = (x, z) =>
        0.3 * (x * x + z * z) +
        0.13 * Math.sin(3.1 * x + 0.6) * Math.cos(2.7 * z) -
        0.75 * Math.exp(-2.6 * ((x + 0.25) ** 2 + (z - 0.2) ** 2)),
      N = 46,
      R = 1.35,
      P = (i, j) => {
        const x = (i / N - 0.5) * 2 * R,
          z = (j / N - 0.5) * 2 * R;
        return [x, F(x, z) - 0.22, z];
      };
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= N; j++) {
        const a = P(i, j),
          e = 1 - 0.75 * Math.max(Math.abs(i / N - 0.5), Math.abs(j / N - 0.5)) * 2;
        if (i < N) g.line(a, P(i + 1, j), 0.32 * e);
        if (j < N) g.line(a, P(i, j + 1), 0.32 * e);
        if (i < N && j < N) g.quad(a, P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), 0.8 * e);
      }
    let x = 1.15,
      z = -1.05,
      p = [];
    for (let i = 0; i < 300; i++) {
      if (i % 9 == 0) p.push([x, F(x, z) - 0.2, z]);
      const e = 1e-3;
      x -= (0.035 * (F(x + e, z) - F(x - e, z))) / (2 * e);
      z -= (0.035 * (F(x, z + e) - F(x, z - e))) / (2 * e);
    }
    g.path(p, 1.6, 1);
    p.forEach((q, i) => g.pt(q, i == p.length - 1 ? 5 : 2, 1));
  },
  'libsvm-rs'(g) {
    const R = (t, f) => 0.78 + 0.13 * Math.sin(3 * t) * Math.sin(f) + 0.1 * Math.cos(2 * f + 1),
      S = (t, f, k = 1) => {
        const r = R(t, f) * k;
        return [r * Math.sin(f) * Math.cos(t), r * Math.cos(f), r * Math.sin(f) * Math.sin(t)];
      },
      n = 44,
      m = 26;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = [(i / n) * 6.2832, ((i + 1) / n) * 6.2832],
          b = [(j / m) * 3.1416, ((j + 1) / m) * 3.1416],
          q = [S(a[0], b[0]), S(a[1], b[0]), S(a[1], b[1]), S(a[0], b[1])];
        g.tri(q[0], q[1], q[2], 1, 0, [q[0], q[1], q[2]].map(norm)).tri(
          q[0],
          q[2],
          q[3],
          1,
          0,
          [q[0], q[2], q[3]].map(norm),
        );
      }
    for (let i = 0; i < 900; i++) {
      const t = g.r() * 6.2832,
        f = Math.acos(2 * g.r() - 1),
        k = i < 380 ? 0.82 * Math.cbrt(g.r()) : 1.2 + 0.45 * g.r() ** 1.6;
      g.pt(S(t, f, k), i < 380 ? 1.7 : 1.2);
    }
    for (let i = 0; i < 15; i++) {
      const t = g.r() * 6.2832,
        f = Math.acos(2 * g.r() - 1),
        k = i % 2 ? 1.13 : 0.9;
      g.pt(S(t, f, k), 4, 1).line(S(t, f, k), S(t, f, 1), 1, 1);
    }
  },
  'liblinear-rs'(g) {
    const n = norm([0.8, 0.45, 0.25]),
      u = norm(cross(n, [0, 1, 0])),
      v = cross(n, u),
      P = (a, b, c = 0) => add(add(add([0, 0, 0], u, a), v, b), n, c);
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16 - 0.5) * 2.1;
      g.line(P(a, -1.05), P(a, 1.05), 0.28).line(P(-1.05, a), P(1.05, a), 0.28);
    }
    g.quad(P(-1.05, -1.05), P(1.05, -1.05), P(1.05, 1.05), P(-1.05, 1.05), 2.2);
    for (let i = 0; i < 1100; i++) {
      const s = i % 2 ? 1 : -1;
      g.pt(P(g.g() * 0.38, g.g() * 0.38, s * (0.16 + Math.abs(g.g()) * 0.42)), i % 2 ? 1.7 : 0.9);
    }
    g.line(P(0, 0), P(0, 0, 1.15), 2, 1);
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * 6.28;
      g.line(P(0, 0, 1.15), P(0.06 * Math.cos(t), 0.06 * Math.sin(t), 0.98), 1.4, 1);
    }
    g.pt(P(0, 0), 4, 1);
  },
  'osqp-rs'(g) {
    const f = (1 + 5 ** 0.5) / 2,
      q = [];
    for (const a of [-1, 1]) for (const b of [-f, f]) q.push([0, a, b], [a, b, 0], [b, 0, a]);
    const v = q.map((p, i) => norm(p).map((c, k) => c * (1.12 + 0.16 * Math.sin(i * 2.4 + k)))),
      E = (a, b) => Math.hypot(...sub(q[a], q[b])) < 2.05;
    for (let a = 0; a < 12; a++)
      for (let b = a + 1; b < 12; b++)
        if (E(a, b)) {
          g.line(v[a], v[b], 0.95);
          for (let c = b + 1; c < 12; c++)
            if (E(a, c) && E(b, c)) {
              g.tri(v[a], v[b], v[c], 1.3);
              for (let i = 0; i < 34; i++) {
                let s = g.r(),
                  t = g.r();
                if (s + t > 1) {
                  s = 1 - s;
                  t = 1 - t;
                }
                g.pt(add(add(v[a], sub(v[b], v[a]), s), sub(v[c], v[a]), t), 0.6);
              }
            }
        }
    v.forEach((p) => g.pt(p, 2));
    const T = v[4],
      c = T.map((x) => x * 0.15),
      w = norm(sub(T, c)),
      u = norm(cross(w, [0.3, 1, 0.1])),
      k = cross(w, u),
      L = Math.hypot(...sub(T, c));
    for (let i = 1; i <= 7; i++)
      for (const s of [u, k, norm(add(u, k))]) {
        const e = i / 7,
          p = [];
        for (let j = 0; j <= 60; j++) {
          const t = (j / 60) * 6.2832;
          p.push(add(add(c, w, L * e * Math.cos(t)), s, L * 0.52 * e * Math.sin(t)));
        }
        g.path(p, 0.12 + 0.3 * e * e);
      }
    g.pt(T, 6, 1).pt(c, 2.2);
    g.line(c, T, 1.2, 1);
  },
  'nebula-quanta'(g) {
    for (let i = 0; i < 5200; i++) {
      const r = 1.4 * Math.pow(g.r(), 0.75),
        a = (i % 2) * 3.1416 + r * 3.4 + g.g() * (0.34 - 0.12 * r),
        h = g.g() * 0.05 * (1.5 - r);
      g.pt([r * Math.cos(a), h, r * Math.sin(a)], 0.55 + g.r() * (1.3 - r * 0.6));
    }
    for (let i = 0; i < 900; i++) {
      const r = 0.24 * Math.abs(g.g());
      const t = g.r() * 6.28,
        f = Math.acos(2 * g.r() - 1);
      g.pt([r * Math.sin(f) * Math.cos(t), r * Math.cos(f) * 0.75, r * Math.sin(f) * Math.sin(t)], 1);
    }
    const cell = (x, z, s, d) => {
      const y = -0.02;
      g.path(
        [
          [x, y, z],
          [x + s, y, z],
          [x + s, y, z + s],
          [x, y, z + s],
        ],
        0.12 + 0.05 * d,
        0,
        true,
      );
      if (d < 5 && Math.hypot(x + s / 2, z + s / 2) < s * 0.95)
        for (const a of [0, s / 2]) for (const b of [0, s / 2]) cell(x + a, z + b, s / 2, d + 1);
    };
    cell(-1.4, -1.4, 2.8, 0);
    g.pt([0, 0, 0], 7, 1);
  },
  'nanochat-rs'(g) {
    const X = (i, l) => [(i - 4.5) * 0.27, (l - 1.5) * 0.62, 0],
      R = (i, l) => {
        const a = (i - 4.5) * 0.42;
        return [1.35 * Math.sin(a), (l - 1.5) * 0.62, 1.35 * Math.cos(a) - 1];
      };
    for (let l = 0; l < 4; l++)
      for (let i = 0; i < 10; i++) {
        const p = R(i, l);
        l
          ? g.lathe(
              p,
              [...Array(7)].map((_, k) => [0.075 * Math.sin((k / 6) * 3.1416), -0.075 * Math.cos((k / 6) * 3.1416)]),
              1,
              14,
              1.6,
              0,
              0,
            )
          : g.box(p, [0.11, 0.11, 0.11], 0.9);
        if (l < 3)
          for (let j = 0; j < 10; j++) {
            if (j > i + 0 && l == 0) continue;
            const w = Math.exp(-((i - j) ** 2) / 9) * (0.4 + 0.6 * g.r());
            if (w < 0.16) continue;
            const q = R(i, l + 1),
              s = R(j, l),
              c = [];
            for (let k = 0; k <= 18; k++) {
              const t = k / 18,
                e = t * t * (3 - 2 * t);
              c.push([s[0] + (q[0] - s[0]) * e, s[1] + (q[1] - s[1]) * t, s[2] + (q[2] - s[2]) * e]);
            }
            const h = l == 1 && i == 6 && (j == 3 || j == 4 || j == 6) ? 1 : 0;
            g.path(c, h ? 1.5 : w * 0.45, h);
          }
      }
    g.pt(R(6, 2), 6, 1);
  },
  alexandria(g) {
    /* the Pharos: square, octagon, cylinder, fire */
    const tier = (s, y0, y1, w0, w1, k) => {
      const p = (i, y, w) => {
        const a = ((i + 0.5) / s) * 6.2832;
        return [w * Math.cos(a), y, w * Math.sin(a)];
      };
      for (let i = 0; i < s; i++) {
        g.quad(p(i, y0, w0), p(i + 1, y0, w0), p(i + 1, y1, w1), p(i, y1, w1), 1.7);
        g.line(p(i, y0, w0), p(i, y1, w1), 0.8);
        for (let r = 0; r <= k; r++) {
          const t = r / k,
            w = w0 + (w1 - w0) * t,
            y = y0 + (y1 - y0) * t;
          g.line(p(i, y, w), p(i + 1, y, w), r % k ? 0.2 : 0.9);
          if (r < k && r % 2)
            for (let c = 1; c < (s == 4 ? 6 : 3); c++) {
              const n = s == 4 ? 6 : 3,
                A = p(i, y, w),
                B = p(i + 1, y, w),
                q = add(A, sub(B, A), c / n);
              g.pt(q, 1.5).line(q, add(q, [0, 0.05, 0]), 0.9);
            }
        }
      }
    };
    tier(4, -1.25, -1.1, 1.0, 1.0, 1);
    tier(4, -1.1, -0.05, 0.56, 0.47, 14);
    tier(4, -0.05, 0, 0.55, 0.55, 1);
    tier(8, 0, 0.55, 0.33, 0.28, 8);
    tier(8, 0.55, 0.59, 0.34, 0.34, 1);
    tier(20, 0.59, 0.86, 0.17, 0.16, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      g.line([0.15 * Math.cos(a), 0.86, 0.15 * Math.sin(a)], [0.15 * Math.cos(a), 1.03, 0.15 * Math.sin(a)], 1);
    }
    g.lathe(
      [0, 1.03, 0],
      [
        [0.19, 0],
        [0.13, 0.08],
        [0.05, 0.13],
        [0, 0.2],
      ],
      1,
      20,
      1.5,
    );
    g.pt([0, 0.94, 0], 9, 1);
    for (let i = 0; i < 46; i++) {
      const a = 0.35 + g.g() * 0.05,
        b = g.g() * 0.035;
      g.line([0, 0.94, 0], [1.6 * Math.cos(a), 0.94 + b * 1.6, 1.6 * Math.sin(a)], 0.2, 1);
    }
    for (let i = 0; i < 420; i++) {
      const a = g.r() * 6.28,
        r = 0.75 + g.r() * 0.75;
      g.pt([r * Math.cos(a), -1.25 + 0.02 * Math.sin(r * 22), r * Math.sin(a)], 0.7);
    }
  },
  'bun-do'(g) {
    const H = [
      0.1, 0.24, 0.12, 0.4, 0.18, 0.1, 0.06, 0.3, 0.16, 0.5, 0.22, 0.34, 0.08, 0.06, 0.14, 0.62, 0.2, 0.28, 0.44, 0.1,
      0.06, 0.26, 0.12, 0.36, 0.95, 0.16, 0.08, 0.06, 0.1, 0.2, 0.14, 0.3, 0.1, 0.06, 0.06,
    ];
    H.forEach((h, i) => {
      const x = ((i % 7) - 3) * 0.36,
        z = (((i / 7) | 0) - 2) * 0.36,
        r = i == 24 ? 1 : 0;
      g.box([x, -0.4 + h / 2, z], [0.29, h, 0.29], r ? 1.5 : 0.75, r, r ? 30 : 9);
    });
    for (let i = 0; i <= 7; i++) g.line([(i - 3.5) * 0.36, -0.42, -0.9], [(i - 3.5) * 0.36, -0.42, 0.9], 0.2);
    for (let i = 0; i <= 5; i++) g.line([-1.26, -0.42, (i - 2.5) * 0.36], [1.26, -0.42, (i - 2.5) * 0.36], 0.2);
  },
  'fortran-lsp'(g) {
    const card = (z, y, tilt, h, k) => {
      const P = (x, v) => [x, y + v * Math.cos(tilt), z + v * Math.sin(tilt)],
        o = [P(-1.1, -0.48), P(1.1, -0.48), P(1.1, 0.48), P(-0.95, 0.48), P(-1.1, 0.34)];
      g.path(o, k, 0, true);
      g.quad(o[0], o[1], o[2], o[4], k * 1.4);
      return P;
    };
    for (let i = 0; i < 26; i++) card(-0.95 + i * 0.052, -0.35, 0.12, 0, 0.22 + 0.012 * i);
    const P = card(0.75, 0.32, 0.2, 1, 1.3);
    const t = 'PROGRAM HELLO; PRINT 1; END';
    for (let r = 0; r < 12; r++)
      for (let c = 0; c < 34; c++) {
        const x = -0.98 + c * 0.0594,
          v = 0.38 - r * 0.069,
          on = hollerith(t[c] || ' ').includes(r);
        const h = c == 16;
        if (on) {
          const q = [
            P(x - 0.014, v - 0.024),
            P(x + 0.014, v - 0.024),
            P(x + 0.014, v + 0.024),
            P(x - 0.014, v + 0.024),
          ];
          g.path(q, 1.5, h ? 1 : 0, true).quad(...q, 7, h ? 1 : 0);
        } else if ((r + c) % 2 == 0) g.pt(P(x, v), 0.45);
      }
    g.line(P(-0.98 + 16 * 0.0594, -0.48), P(-0.98 + 16 * 0.0594, 0.62), 1.3, 1);
  },
  'pi-effort'(g) {
    g.lathe(
      [0, 0, -0.1],
      [
        [0, 0.42],
        [0.42, 0.42],
        [0.5, 0.36],
        [0.56, 0.1],
        [0.62, 0],
        [0.78, -0.02],
        [0.8, -0.1],
        [0, -0.12],
      ],
      2,
      64,
      1.2,
    );
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 6.2832;
      g.line([0.5 * Math.cos(a), 0.5 * Math.sin(a), 0.26], [0.58 * Math.cos(a), 0.58 * Math.sin(a), -0.05], 0.55);
    }
    for (let i = 0; i <= 60; i++) {
      const a = 3.93 - (i / 60) * 4.71,
        b = i % 10 == 0 ? 0.24 : 0.11,
        h = i > 48 ? 1 : 0;
      g.line(
        [0.93 * Math.cos(a), 0.93 * Math.sin(a), -0.1],
        [(0.93 + b) * Math.cos(a), (0.93 + b) * Math.sin(a), -0.1],
        i % 10 == 0 ? 1.3 : 0.6,
        h,
      );
    }
    g.ring([0, 0, -0.1], 0.93, 2, 80, 0.4);
    const a = 3.93 - 0.8 * 4.71;
    g.line([0.1 * Math.cos(a), 0.1 * Math.sin(a), 0.33], [0.47 * Math.cos(a), 0.47 * Math.sin(a), 0.33], 2.4, 1).pt(
      [0.44 * Math.cos(a), 0.44 * Math.sin(a), 0.33],
      5,
      1,
    );
    g.ring([0, 0, -0.1], 1.25, 2, 90, 0.15);
  },
  'pi-rethread'(g) {
    g.lathe(
      [-0.55, -0.1, 0],
      [
        [0.09, -0.85],
        [0.55, -0.85],
        [0.55, -0.72],
        [0.3, -0.68],
        [0.3, 0.68],
        [0.55, 0.72],
        [0.55, 0.85],
        [0.09, 0.85],
      ],
      1,
      40,
      1,
    );
    const p = [];
    for (let i = 0; i < 1500; i++) {
      const t = i / 1500,
        y = -0.66 + 1.3 * Math.abs(((t * 5) % 2) - 1),
        r = 0.34 + 0.1 * t;
      p.push([-0.55 + r * Math.cos(i * 0.21), y - 0.1, r * Math.sin(i * 0.21)]);
    }
    g.path(p, 0.35);
    const N = [],
      s = p[p.length - 1];
    for (let i = 0; i <= 70; i++) {
      const t = i / 70,
        e = [0.72, 0.62, 0.1];
      N.push([
        s[0] + (e[0] - s[0]) * t + 0.16 * Math.sin(t * 9),
        s[1] + (e[1] - s[1]) * t + 0.55 * Math.sin(t * 3.1416) * (1 - t * 0.6),
        s[2] + (e[2] - s[2]) * t + 0.35 * Math.sin(t * 6.28),
      ]);
    }
    g.path(N, 1.6, 1);
    const q = [
      [0, -1.2],
      [0.018, -1],
      [0.032, 0.3],
      [0.045, 0.6],
      [0.045, 0.72],
      [0.02, 0.82],
      [0, 0.84],
    ];
    g.lathe([0.72, -0.05, 0.1], q, 1, 12, 2.2, 0, 0);
    g.line([0.72, -1.2, 0.1], [0.72, 0.55, 0.1], 1.2);
    g.path(
      [...Array(25)].map((_, i) => [
        0.72 + 0.03 * Math.cos((i / 24) * 6.28),
        0.62 + 0.09 * Math.sin((i / 24) * 6.28),
        0.1,
      ]),
      1.6,
    );
  },
  tex2speech(g) {
    const pr = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      pr.push([0.05 + 0.95 * t ** 3.4, -1.25 + 1.55 * t]);
    }
    g.lathe([0, 0, 0], pr, 2, 56, 1.15);
    for (let j = 0; j < 18; j++) {
      const a = (j / 18) * 6.2832;
      g.path(
        pr.map(([r, z]) => [r * Math.cos(a), r * Math.sin(a), z]),
        0.22,
      );
    }
    for (let k = 0; k < 6; k++) {
      const z = 0.42 + k * 0.17,
        p = [];
      for (let j = 0; j <= 150; j++) {
        const a = (j / 150) * 6.2832,
          r = 0.95 - 0.1 * k + 0.05 * Math.sin(a * (5 + k * 2)) * Math.sin(a * 2 + k);
        p.push([r * Math.cos(a), r * Math.sin(a), z]);
      }
      g.path(p, k == 2 ? 1.5 : 0.6 - 0.07 * k, k == 2 ? 1 : 0);
    }
  },
  'pdf-next'(g) {
    sheet(g, -0.75, -0.32, -0.5, 0.45);
    sheet(g, 0.62, -0.18, -0.35, 0.45);
    sheet(g, -0.03, 0.06, 0.35, 1, 6);
  },
  'vscode-pdf-next'(g) {
    g.box([0, 0, -0.12], [2.5, 1.75, 0.1], 0.7);
    g.line([-1.25, 0.68, -0.05], [1.25, 0.68, -0.05], 0.7);
    for (let i = 0; i < 3; i++) g.ring([-1.13 + i * 0.1, 0.78, -0.05], 0.03, 2, 14, 0.9);
    for (let i = 0; i < 17; i++) {
      const y = 0.55 - i * 0.08,
        x = -1.12 + [0, 0.08, 0.08, 0.16, 0.16, 0.08, 0][i % 7];
      g.line([x, y, -0.05], [x + 0.25 + 0.42 * g.r(), y, -0.05], i == 9 ? 1.8 : 0.55, i == 9 ? 1 : 0);
    }
    g.line([-0.18, 0.68, -0.05], [-0.18, -0.87, -0.05], 0.5);
    sheet(g, 0.55, -0.12, 0.32, 1, 7, 0.82);
  },
  'vscode-diff-next'(g) {
    const n = 21,
      r = [...Array(n)].map(() => 0.35 + 0.55 * g.r());
    for (const s of [-1, 1]) {
      const P = (x, y) => [s * 0.72 + x * 0.86, y, s * x * 0.42 * -1 + 0.05];
      g.quad(P(-0.55, -1.12), P(0.55, -1.12), P(0.55, 1.12), P(-0.55, 1.12), 1.1).path(
        [P(-0.55, -1.12), P(0.55, -1.12), P(0.55, 1.12), P(-0.55, 1.12)],
        0.8,
        0,
        true,
      );
      for (let i = 0; i < n; i++) {
        const y = 1 - i * 0.1,
          k = i > 11 && i < 15 ? 1 : 0;
        g.line(
          P(-0.46, y),
          P(-0.46 + r[(i + (s > 0 && i > 11 ? 3 : 0)) % n], y),
          k && s > 0 ? 1.7 : 0.65,
          k && s > 0 ? 1 : 0,
        );
      }
    }
    for (let i = 0; i < n - 3; i += 1) {
      const a = 1 - i * 0.1,
        b = 1 - (i > 11 ? i + 3 : i) * 0.1,
        p = [];
      if (b < -1.05) continue;
      for (let k = 0; k <= 16; k++) {
        const t = k / 16,
          e = t * t * (3 - 2 * t);
        p.push([-0.26 + 0.52 * t, a + (b - a) * e, -0.15 + 0.42 * Math.sin(t * 3.14) * 0.35]);
      }
      g.path(p, 0.3, 0);
    }
  },
  type(g) {
    const c = document.createElement('canvas'),
      S = 84;
    c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    x.font = '700 100px Sans';
    x.textAlign = 'center';
    x.fillText('a', S / 2, 70);
    const d = x.getImageData(0, 0, S, S).data,
      on = (i, j) => i >= 0 && j >= 0 && i < S && j < S && d[(j * S + i) * 4 + 3] > 127,
      k = 2.9 / S,
      P = (i, j, z) => [(i - S / 2) * k, (S * 0.52 - j) * k, z];
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        if (!on(i, j)) continue;
        const e = !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
        if (e) for (let z = 0; z <= 9; z++) g.pt(P(i, j, -0.3 + z * 0.066), z == 0 || z == 9 ? 1.9 : 0.8);
        else if ((i + j) % 3 == 0) g.pt(P(i, j, 0.3), 0.75).pt(P(i, j, -0.3), 0.5);
      }
    for (let i = -4; i <= 4; i++)
      g.line([i * 0.32, -1.25, -0.34], [i * 0.32, 1.25, -0.34], 0.2).line(
        [-1.3, i * 0.3, -0.34],
        [1.3, i * 0.3, -0.34],
        0.2,
      );
    const b = P(0, 70, 0)[1];
    g.line([-1.35, b, 0.32], [1.35, b, 0.32], 1.5, 1).pt([-1.35, b, 0.32], 4, 1).pt([1.35, b, 0.32], 4, 1);
  },
};
function sheet(g, x, y, z, k, hot = -1, s = 1) {
  const W = 0.56 * s,
    H = 0.8 * s,
    B = (u, v) => [x + u, y + v, z + 0.13 * s * Math.sin((u / W) * 1.4 + 0.5)],
    n = 14;
  for (let i = 0; i < n; i++) {
    const a = -W + (2 * W * i) / n,
      b = a + (2 * W) / n;
    g.quad(B(a, -H), B(b, -H), B(b, H), B(a, H), 1.5 * k);
    g.line(B(a, -H), B(b, -H), 0.9 * k).line(B(a, H), B(b, H), 0.9 * k);
  }
  g.line(B(-W, -H), B(-W, H), 0.9 * k).line(B(W, -H), B(W, H), 0.9 * k);
  const row = (v, e, h) => {
    const p = [];
    for (let i = 0; i <= 10; i++) p.push(B(-W * 0.78 + (W * 1.56 * e * i) / 10, v));
    g.path(p, (h ? 1.9 : 0.6) * k, h ? 1 : 0);
  };
  for (let i = 0; i < 8; i++) row(H * 0.8 - i * 0.085 * s, i == 0 ? 0.5 : i % 4 == 3 ? 0.6 : 1, i == hot);
  const q = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    q.push(B(-W * 0.72 + W * 1.44 * t, -H * 0.55 + 0.24 * s * Math.sin(t * 7) * Math.exp(-t * 2) + 0.12 * s * t));
  }
  g.path(q, 1.2 * k);
  g.path([B(-W * 0.78, -H * 0.18), B(-W * 0.78, -H * 0.88), B(W * 0.78, -H * 0.88)], 0.7 * k);
}
/* IBM card code: rows 0..11 are 12, 11, 0, 1..9 */
function hollerith(c) {
  c = c.toUpperCase();
  const n = 'ABCDEFGHI'.indexOf(c),
    m = 'JKLMNOPQR'.indexOf(c),
    s = 'STUVWXYZ'.indexOf(c);
  if (n >= 0) return [0, 3 + n];
  if (m >= 0) return [1, 3 + m];
  if (s >= 0) return [2, 4 + s];
  if (c >= '0' && c <= '9') return [2 + +c];
  if (c == '-') return [1];
  if (c == ';') return [1, 5 + 3, 8 + 2];
  return [];
}
