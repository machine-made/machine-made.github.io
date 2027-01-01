// A recorded heartbeat that repeats, from heartbeat-data.js. Times in seconds.
const heartbeat = (() => {
  const { length, beats } = heartbeatData;
  const open = (name) => {
    const { low, high, data } = heartbeatData[name];
    return Float64Array.from(atob(data), (c) => low + ((high - low) * c.charCodeAt(0)) / 255);
  };
  // The value of a signal at any time, with a straight line between two samples.
  const read = (values) => (t) => {
    const f = ((((t / length) % 1) + 1) % 1) * values.length,
      i = Math.floor(f) % values.length;
    return values[i] + (values[(i + 1) % values.length] - values[i]) * (f % 1);
  };
  const scaled = (name) => {
    // from 0 at the smallest value to 1 at the largest
    const v = open(name),
      low = Math.min(...v),
      high = Math.max(...v);
    return read(v.map((x) => (x - low) / (high - low)));
  };
  // How far, in seconds, a surging flow is ahead of a steady one with the same mean.
  const ahead = (name) => {
    const v = open(name),
      mean = v.reduce((a, b) => a + b) / v.length,
      step = length / v.length;
    const gain = new Float64Array(v.length);
    for (let i = 1; i < v.length; i++) gain[i] = gain[i - 1] + ((v[i] + v[i - 1]) / 2 / mean - 1) * step;
    return read(gain);
  };
  function rate(t) {
    // beats a minute, from the two beats around this time
    const s = ((t % length) + length) % length,
      next = beats.findIndex((b) => b > s);
    const a = next > 0 ? beats[next - 1] : beats.at(-1) - (next < 0 ? 0 : length),
      b = next < 0 ? beats[0] + length : beats[next];
    return 60 / (b - a);
  }
  return {
    length,
    beats,
    rate,
    ecg: scaled('ecg'),
    pressure: scaled('pressure'),
    breath: scaled('breath'),
    squeeze: scaled('squeeze'),
    heartAhead: ahead('inflow'),
    smallAhead: ahead('drain'),
  };
})();
