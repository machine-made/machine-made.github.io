// A teaching model. At each eastward step, a strip of moist air narrows
// and mixes across the wind. All quantities are dimensionless.
const forecast = (() => {
  const steps = 96,
    width = 161,
    mid = (width - 1) / 2;
  const strip = (fn) => Float64Array.from({ length: width }, (_, i) => fn(i - mid));

  // Transport and its transpose use exactly the same flux weights.
  function transport(input, transpose) {
    const out = new Float64Array(width);
    for (let i = 0; i < width; i++) {
      const target = mid + 0.978 * (i - mid);
      const j = Math.floor(target),
        f = target - j;
      if (transpose) out[i] = (1 - f) * input[j] + f * input[j + 1];
      else {
        out[j] += (1 - f) * input[i];
        out[j + 1] += f * input[i];
      }
    }
    return out;
  }

  // The model river level is a weighted sum of arriving moisture.
  // Start with its derivative at the valley and propagate it upstream.
  const sensitivity = [];
  sensitivity[steps] = strip((y) => Math.exp(-0.5 * (y / 3.2) ** 2));
  for (let k = steps; k > 0; k--) sensitivity[k - 1] = transport(sensitivity[k], true);

  function level(initial) {
    let air = initial;
    for (let k = 0; k < steps; k++) air = transport(air, false);
    return air.reduce((sum, q, i) => sum + q * sensitivity[steps][i], 0);
  }
  const initial = strip((y) => Math.exp(-0.5 * ((y + 14) / 24) ** 2) + 0.37 * Math.exp(-0.5 * ((y - 29) / 12) ** 2));
  const highlighted = sensitivity[0].map((v) => (v >= 0.5 * sensitivity[0][mid] ? 1 : 0));
  const drier = initial.map((v, i) => (highlighted[i] ? v * 0.95 : v));
  const high = level(initial),
    low = level(drier);
  // Choose a near-bankfull river to make the threshold visible.
  const bank = (high + low) / 2;

  // Coordinates of the idealised flow, from the Atlantic to the Alps.
  function location(t, i) {
    const u = (i - mid) / mid,
      q = 1 - t;
    return [
      7.5 - 60 * q + u * q * 5 * Math.cos(t * 7),
      46.3 + 6 * Math.sin(t * 5.6) * q - 6 * q + u * 24 + q * 3 * Math.sin(u * 6 + t * 8) + 2 * Math.sin(t * 10) * q,
    ];
  }
  return { steps, width, sensitivity, location, high, low, bank, level, initial, drier };
})();
if (typeof module !== 'undefined') module.exports = forecast;
