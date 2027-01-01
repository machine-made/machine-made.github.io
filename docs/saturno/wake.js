// How a small moon disturbs the edges of the gap it travels in.
// Each particle feels the gravity of Saturn and of the moon, in the plane of the rings (Hill's equations).
// Collisions and the particles' own gravity are left out. Lengths are in km. x points away from Saturn, y along the
// orbit, and the moon stays at the origin. Time is in units of (orbital period) / 2π.
const wake = (() => {
  const orbit = 136506, // distance of Daphnis from the centre of Saturn
    mass = 1.2e-13, // mass of Daphnis divided by the mass of Saturn
    inner = -21, // the edges of the Keeler Gap, measured from the orbit of Daphnis
    outer = 16,
    reach = 1800; // how far along the gap we calculate, on each side
  const pull = mass * orbit ** 3;

  // Follow one particle that arrives at a distance b from the moon's orbit. Calls see(time, x, y, vx, vy) at each step.
  function follow(b, see, strength = pull, from = reach) {
    const side = b > 0 ? 1 : -1;
    let t = 0,
      s = [b, side * from, 0, -1.5 * b];
    const rate = ([x, y, u, v]) => {
      const g = strength / Math.hypot(x, y) ** 3;
      return [u, v, 2 * v + (3 - g) * x, -2 * u - g * y];
    };
    const ahead = (a, k, h) => a.map((value, i) => value + h * k[i]);
    see(t, ...s);
    while (s[1] * side > -from) {
      const h = Math.min(0.1, 0.004 * Math.hypot(s[0], s[1]));
      const k1 = rate(s),
        k2 = rate(ahead(s, k1, h / 2)),
        k3 = rate(ahead(s, k2, h / 2)),
        k4 = rate(ahead(s, k3, h));
      s = s.map((value, i) => value + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
      t += h;
      see(t, ...s);
    }
  }

  // Everything the picture needs: how crowded the ring is at each point, and a table of paths for the moving grains.
  function make({ wide = 2048, high = 512, span = 90, lanes = 180, samples = 768, width = 48 } = {}) {
    const crowd = new Float32Array(wide * high),
      paths = new Float32Array(2 * width * 2 * samples),
      times = new Float32Array(2 * width);
    for (const side of [0, 1]) {
      const edge = side ? outer : inner,
        far = side ? span + 12 : -span - 12;
      let before = null,
        last = 0;
      for (let lane = 0; lane <= lanes; lane++) {
        // The lanes are closer together near the edge, where the moon pulls hardest.
        const b = edge + (far - edge) * (lane / lanes) ** 1.5;
        const row = new Float32Array(wide * 2);
        let old = null;
        follow(b, (_, x, y, __, v) => {
          if (old) {
            const a = ((old[1] + reach) / (2 * reach)) * wide - 0.5,
              c = ((y + reach) / (2 * reach)) * wide - 0.5;
            for (let i = Math.max(0, Math.ceil(Math.min(a, c))); i <= Math.min(wide - 1, Math.max(a, c)); i++) {
              const f = (i - a) / (c - a);
              row[2 * i] = old[0] + f * (x - old[0]);
              row[2 * i + 1] = old[2] + f * (v - old[2]);
            }
          }
          old = [x, y, v];
        });
        // The same number of particles passes every point between two lanes, so narrow or slow places are crowded.
        if (before)
          for (let i = 0; i < wide; i++) {
            const a = before[2 * i],
              c = row[2 * i],
              low = Math.min(a, c),
              top = Math.max(a, c);
            const flow = Math.abs(1.5 * ((b + last) / 2) * (b - last)),
              speed = Math.abs(before[2 * i + 1] + row[2 * i + 1]) / 2;
            const cell = (2 * span) / high,
              p = (low + span) / cell,
              q = (top + span) / cell;
            const thin = Math.max(q - p, 1e-3);
            for (let j = Math.max(0, Math.floor(p)); j <= Math.min(high - 1, Math.floor(p + thin)); j++) {
              const share = (Math.min(j + 1, p + thin) - Math.max(j, p)) / thin;
              crowd[j * wide + i] += (share * flow) / (speed * cell);
            }
          }
        before = row;
        last = b;
      }
      for (let lane = 0; lane < width; lane++) {
        const b = edge + (far - edge) * ((lane + 0.5) / width) ** 1.5,
          track = [];
        follow(b, (t, x, y) => track.push([t, x, y]));
        const end = track[track.length - 1][0],
          index = side * width + lane;
        times[index] = end;
        for (let n = 0, j = 0; n < samples; n++) {
          const t = (end * n) / (samples - 1);
          while (j < track.length - 2 && track[j + 1][0] < t) j++;
          const [t0, x0, y0] = track[j],
            [t1, x1, y1] = track[j + 1],
            f = (t - t0) / (t1 - t0);
          paths.set([x0 + f * (x1 - x0), y0 + f * (y1 - y0)], 2 * (n * 2 * width + index));
        }
      }
    }
    return { crowd, wide, high, span, paths, times, samples, lanes: 2 * width };
  }
  return { orbit, mass, inner, outer, reach, pull, follow, make };
})();
if (typeof module !== 'undefined') module.exports = wake;
