// Orthographic globe centred on the eastern Atlantic. These currents illustrate
// the idea of a flow field. They are not observations or a weather simulation.
const atmosphere = (() => {
  const rad = Math.PI / 180;
  const tilt = 28 * rad,
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  function project(lon, lat) {
    const a = (lon + 14) * rad,
      b = lat * rad;
    const z = Math.cos(b) * Math.cos(a),
      y = Math.sin(b);
    return [Math.cos(b) * Math.sin(a), s * z - c * y, c * z + s * y];
  }
  function unproject(x, y) {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    return [Math.atan2(x, c * z + s * y) / rad - 14, Math.asin(s * z - c * y) / rad];
  }

  // Longitude, latitude, radius in degrees, signed circulation.
  const eddies = [
    [-38, 45, 10, 2.9],
    [-8, 62, 7, -1.6],
    [37, 40, 8, 1.8],
    [-72, 23, 7, -1.9],
    [-25, 12, 6, 1.6],
    [3, -19, 9, -2.6],
    [44, -13, 7, 2.1],
    [-46, -35, 12, 2.6],
    [-80, 58, 11, -2.4],
    [73, 55, 12, -2.3],
    [23, 70, 6, 1.5],
  ];
  function path(lon, lat, n) {
    const points = [];
    for (let i = 0; i <= n; i++) {
      const [x, y, z] = project(lon, lat);
      if (z <= 0 || Math.abs(lat) > 85) break;
      points.push(x, y);
      const scale = Math.cos(lat * rad);
      let u = -0.6 * Math.cos((lat - 6 * Math.sin(lon * 0.07)) * 0.067);
      let v = 0.21 * Math.sin(0.12 * lon + 0.08 * lat) + 0.11 * Math.cos(0.19 * lat - 0.17 * lon);
      for (const [a, b, r, k] of eddies) {
        const dx = ((lon - a) * scale) / r,
          dy = (lat - b) / r,
          d = dx * dx + dy * dy;
        if (d > 10) continue;
        const w = k * Math.exp(-0.72 * d);
        u -= w * (dy + 0.12 * dx);
        v += w * (dx - 0.12 * dy);
      }
      lon += (0.35 * u) / scale;
      lat += 0.35 * v;
    }
    return points;
  }
  return { project, unproject, path };
})();
if (typeof module !== 'undefined') module.exports = atmosphere;
