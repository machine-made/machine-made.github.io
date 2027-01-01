// Runs five builds of the C solver in turn on one made-up problem and times them.
importScripts('wasm.js');
const L = 20000,
  N = 20000,
  PER = 60,
  ROUNDS = 7;
function problem() {
  let a = 7;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const truth = Float64Array.from({ length: N }, () => rnd() - 0.5);
  const y = new Float64Array(L),
    start = new BigUint64Array(L + 1),
    col = new Uint32Array(L * PER),
    val = new Float64Array(L * PER);
  for (let i = 0; i < L; i++) {
    let s = 0;
    for (let k = 0; k < PER; k++) {
      const j = Math.floor(((k + rnd()) * N) / PER),
        v = rnd() - 0.5;
      col[i * PER + k] = j;
      val[i * PER + k] = v;
      s += v * truth[j];
    }
    y[i] = s > 0 ? 1 : -1;
    start[i + 1] = BigInt((i + 1) * PER);
  }
  return { y, start, col, val };
}
onmessage = async () => {
  try {
    const d = problem(),
      all = [];
    for (const text of WASM) {
      const {
        instance: { exports: m },
      } = await WebAssembly.instantiate(
        Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
        {},
      );
      m.setup(L, N, L * PER, 1, 0.01);
      const b = m.memory.buffer;
      new Float64Array(b, m.ptr(0), L).set(d.y);
      new BigUint64Array(b, m.ptr(1), L + 1).set(d.start);
      new Float64Array(b, m.ptr(2), L * PER).set(d.val);
      new Uint32Array(b, m.ptr(3), L * PER).set(d.col);
      all.push({ m, t: [] });
    }
    // The browser compiles twice: quickly, then well. Run and wait until the good version is in use.
    for (let i = 0; i < 2; i++) {
      for (const { m } of all) m.run();
      await new Promise((r) => setTimeout(r, 400));
    }
    for (let r = 1; r <= ROUNDS; r++) {
      for (const x of all) {
        const t = performance.now();
        x.m.run();
        x.t.push(performance.now() - t);
      }
      postMessage({ round: r, rounds: ROUNDS, ms: all.map(({ t }) => [...t].sort((p, q) => p - q)[t.length >> 1]) });
    }
    const out = all.map(({ m }) => new BigUint64Array(m.memory.buffer, m.weights(), N));
    postMessage({
      done: true,
      n: N,
      same: Math.min(
        ...out.map((w) => {
          let n = 0;
          for (let i = 0; i < N; i++) n += w[i] === out[0][i];
          return n;
        }),
      ),
    });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
