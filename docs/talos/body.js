// Blood flow through the arteries in body-data.js. Lengths in metres, times in seconds.
// Every end receives the same flow. Radii follow Murray's law: r^3 is proportional to flow.
const body = (() => {
  const FLOW = 5e-3 / 60; // m^3/s, a resting heart
  const AORTA = 0.0125; // m, radius at the heart
  const LEG = 330; // ends that stand for each leg below the picture

  const open = (text) => new DataView(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
  const view = open(bodyData.tree),
    { right, legs } = bodyData,
    root = 0;
  const P = [],
    parent = [],
    kind = [],
    reach = [],
    skin = []; // kind 0 to the body, 1 to the lungs
  for (let n = 0; n < view.byteLength / 11; n++) {
    const p = [0, 2, 4].map((i) => view.getInt16(11 * n + i, true) / 1e4),
      from = view.getUint16(11 * n + 6, true);
    P.push(p);
    skin.push([8, 9, 10].map((i) => view.getInt8(11 * n + i) / 127)); // where the skin faces, zero for a deep vessel
    parent.push(from === 65535 ? -1 : from);
    kind.push(from === 65535 ? Number(n === right) : kind[from]);
    reach.push(from === 65535 ? 0 : reach[from] + Math.hypot(...p.map((v, i) => v - P[from][i])));
  }

  // The surface of the body: dots, each with the direction the skin faces.
  const dust = open(bodyData.surface),
    surface = [];
  for (let k = 0; k < dust.byteLength; k += 9)
    surface.push([
      [0, 2, 4].map((i) => dust.getInt16(k + i, true) / 1e4),
      [6, 7, 8].map((i) => dust.getInt8(k + i) / 127),
    ]);

  // A parent always comes before its children, so one pass back adds up the flow.
  const count = P.length,
    share = new Float64Array(count),
    kids = P.map(() => []);
  for (let n = 1; n < count; n++) if (parent[n] >= 0) kids[parent[n]].push(n);
  for (let n = count - 1; n >= 0; n--) {
    if (legs.includes(n)) share[n] += LEG;
    else if (!kids[n].length) share[n] = 1;
    if (parent[n] >= 0) share[parent[n]] += share[n];
  }
  const total = [share[root], share[right]];
  const radius = P.map((_, n) => AORTA * Math.cbrt(share[n] / total[kind[n]]));
  const speed = P.map((_, n) => (FLOW * share[n]) / total[kind[n]] / (Math.PI * radius[n] ** 2));
  const time = new Float64Array(count); // for blood at the mean speed of each vessel
  for (let n = 0; n < count; n++)
    if (parent[n] >= 0) time[n] = time[parent[n]] + (reach[n] - reach[parent[n]]) / speed[n];

  // A smooth curve between a node and its parent. At a fork a branch leaves along the parent vessel.
  const next = kids.map((list) => list.reduce((a, b) => (a < 0 || share[b] > share[a] ? b : a), -1));
  function between(n, t) {
    const b = P[parent[n]],
      c = P[n],
      a = parent[parent[n]] >= 0 ? P[parent[parent[n]]] : b,
      d = next[n] >= 0 ? P[next[n]] : c;
    const l = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    const m = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1,
      o = Math.hypot(d[0] - b[0], d[1] - b[1], d[2] - b[2]) || 1;
    const u = t * t * (3 - 2 * t),
      v = (l * t * (1 - t) * (1 - t)) / m,
      w = (l * t * t * (t - 1)) / o;
    return [0, 1, 2].map((i) => b[i] + (c[i] - b[i]) * u + (c[i] - a[i]) * v + (d[i] - b[i]) * w);
  }
  function route(n) {
    const r = [];
    for (; n >= 0; n = parent[n]) r.push(n);
    return r.reverse();
  }

  // Where a point moves as the chest fills, from 0 (empty) to 1 (full). The ribs push the skin out
  // and forward, the shoulders rise and carry the arms, and the lungs also grow sideways and down.
  // The shader in motion.js does the same for every point it draws.
  const ease = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  function breathe([x, y, z], full, lung = 0) {
    const wide = Math.abs(x),
      chest = Math.exp(-(((y - 1.3) / 0.13) ** 2)),
      arm = ease(0.15, 0.2, wide);
    const out = (1 - arm) * 0.08 * Math.min(wide, 0.155) * chest + arm * 0.007 * ease(0.9, 1.2, y) + lung * 0.04 * wide;
    const lift =
      0.007 * (arm + (1 - arm) * ease(1.15, 1.42, y)) * (1 - ease(1.46, 1.58, y)) -
      lung * 0.022 * (1 - ease(1.19, 1.36, y));
    return [
      x + full * Math.sign(x) * out,
      y + full * lift,
      z + full * 0.014 * chest * (1 - arm) * ease(-0.08, 0.08, z),
    ];
  }
  return {
    P,
    skin,
    surface,
    parent,
    kids,
    kind,
    reach,
    share,
    total,
    radius,
    speed,
    time,
    root,
    right,
    between,
    route,
    breathe,
    FLOW,
    AORTA,
  };
})();
