'use strict';
/* Light around a black hole that does not rotate (Schwarzschild). Units: G = c = M = 1.
   Path of light:   (du/dphi)^2 = 1/b^2 - u^2 + 2u^3,  so  u'' = 3u^2 - u,  with u = 1/r.
   Every path depends on one number, b. One table u(b, phi) holds them all, for any camera. */
const BH = {
  BC: Math.sqrt(27),
  NB: 512,
  NP: 768,
  PM: 10.4,
  WM: 7,
  /* b axis: very fine next to the critical path, where light circles the hole */
  bOf(x) {
    const s = 2 * x - 1;
    return BH.BC * (1 + Math.sign(s) * (s < 0 ? 0.9999 : BH.WM) * Math.abs(s) ** 5);
  },
  xOf(b) {
    const w = b / BH.BC - 1;
    return 0.5 + 0.5 * Math.sign(w) * Math.pow(Math.abs(w) / (w < 0 ? 0.9999 : BH.WM), 0.2);
  },
  /* one path from far away. cb(phi,u) at each table step; returns the angle at which it leaves, or -1 */
  path(b, n, h, cb, sub = 4) {
    let u = 0,
      v = 1 / b,
      out = -1;
    const k = h / sub,
      f = (u) => 3 * u * u - u;
    for (let i = 0; i < n; i++) {
      if (cb) cb(i, u);
      for (let j = 0; j < sub; j++) {
        if (u > 1) {
          u = 1;
          v = 0;
          continue;
        }
        if (u < -0.2) {
          continue;
        }
        const a1 = f(u),
          u2 = u + (v * k) / 2,
          v2 = v + (a1 * k) / 2,
          a2 = f(u2),
          u3 = u + (v2 * k) / 2,
          v3 = v + (a2 * k) / 2,
          a3 = f(u3),
          u4 = u + v3 * k,
          v4 = v + a3 * k,
          a4 = f(u4),
          n1 = u + (k * (v + 2 * v2 + 2 * v3 + v4)) / 6;
        if (out < 0 && n1 <= 0 && i + j > 0) {
          out = (i * sub + j) * k;
          let x = u / (u - n1);
          for (let q = 0; q < 4; q++) {
            const s = x * k,
              U = u + v * s + (a1 * s * s) / 2 + (v * (6 * u - 1) * s ** 3) / 6;
            x -= U / (v + a1 * s) / k;
          }
          out += x * k;
        }
        u = n1;
        v += (k * (a1 + 2 * a2 + 2 * a3 + a4)) / 6;
      }
    }
    return out;
  },
  tables() {
    const { NB, NP, PM } = BH,
      U = new Float32Array(NB * NP),
      E = new Float32Array(NB),
      h = PM / (NP - 1);
    for (let i = 0; i < NB; i++) E[i] = BH.path(BH.bOf((i + 0.5) / NB), NP, h, (j, u) => (U[j * NB + i] = u), 3);
    /* paths next to the critical one circle for longer than the table: follow them until they leave */ for (
      let i = 0;
      i < NB;
      i++
    ) {
      const b = BH.bOf((i + 0.5) / NB);
      if (E[i] < 0 && b > BH.BC) E[i] = BH.path(b, NP * 5, h, null, 3);
    }
    return { U, E };
  },
  u(T, b, p) {
    const { NB, NP, PM } = BH,
      x = Math.min(NB - 1.001, Math.max(0, BH.xOf(b) * NB - 0.5)),
      y = Math.min(NP - 1.001, (p / PM) * (NP - 1)),
      i = x | 0,
      j = y | 0,
      f = x - i,
      g = y - j,
      A = T.U;
    return (
      (A[j * NB + i] * (1 - f) + A[j * NB + i + 1] * f) * (1 - g) +
      (A[(j + 1) * NB + i] * (1 - f) + A[(j + 1) * NB + i + 1] * f) * g
    );
  },
  /* angle a path has turned when it comes in to radius r (Gauss-Legendre) */
  start(b, r) {
    const X = [0.1488743389816312, 0.4333953941292472, 0.6794095682990244, 0.8650633666889845, 0.9739065285171717],
      W = [0.2955242247147529, 0.2692667193099963, 0.219086362515982, 0.1494513491505806, 0.0666713443086881];
    const uc = 1 / r;
    let s = 0;
    for (let i = 0; i < 5; i++)
      for (const g of [-1, 1]) {
        const u = uc * (0.5 + 0.5 * g * X[i]);
        s += W[i] / Math.sqrt(1 / (b * b) - u * u + 2 * u * u * u);
      }
    return (s * uc) / 2;
  },
  /* Heat leaving a thin disc, doi.org/10.1086/152990, zero spin, zero torque at r = 6. Scaled by 3 Mdot/8 pi */
  flux(r) {
    if (r <= 6) return 0;
    const x = Math.sqrt(r),
      a = Math.sqrt(3),
      b = Math.sqrt(6);
    return (x - b + (a / 2) * Math.log(((x + a) * (b - a)) / ((x - a) * (b + a)))) / ((x * x - 3) * x ** 5);
  },
  /* colour of a hot body, CIE 1931 (fits: Simple Analytic Approximations to the CIE XYZ Color Matching Functions, JCGT 2013), linear sRGB, relative to Y at 6500 K */
  planck(T) {
    const g = (l, m, a, b) => Math.exp(-0.5 * ((l - m) * (l < m ? a : b)) ** 2);
    let X = 0,
      Y = 0,
      Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const B = 1e13 / (l / 100) ** 5 / (Math.exp(1.438777e7 / (l * T)) - 1);
      X +=
        B *
        (1.056 * g(l, 599.8, 0.0264, 0.0323) + 0.362 * g(l, 442, 0.0624, 0.0374) - 0.065 * g(l, 501.1, 0.049, 0.0382));
      Y += B * (0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322));
      Z += B * (1.217 * g(l, 437, 0.0845, 0.0278) + 0.681 * g(l, 459, 0.0385, 0.0725));
    }
    return [
      3.2406 * X - 1.5372 * Y - 0.4986 * Z,
      -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
      0.0557 * X - 0.204 * Y + 1.057 * Z,
    ];
  },
};
if (typeof module != 'undefined') module.exports = BH;
