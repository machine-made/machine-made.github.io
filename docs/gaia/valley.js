// A perspective view of a fictional Alpine valley. The same cross sections
// define the dry terrain, the channel and the floodplain in both forecasts.
window.makeValley = function makeValley() {
  const { sin, cos, abs, pow, max, min } = Math;
  const land = document.createElement('canvas');
  land.width = land.height = 1500;
  const g = land.getContext('2d');
  g.scale(1.5, 1.5);
  const rows = 180;
  function section(t) {
    const scale = 0.14 + 0.86 * t;
    return {
      centre: 500 + scale * (94 * sin(13 * t) + 38 * cos(22 * t)),
      bottom: 300 + 564 * t,
      bank: scale * (35 + 7 * sin(t * 24)),
      plain: scale * (146 + 33 * cos(t * 18) + 10 * sin(t * 47)),
      scale,
    };
  }
  const valley = Array.from({ length: rows + 1 }, (_, j) => section(j / rows));
  const sky = g.createLinearGradient(0, 20, 0, 410);
  sky.addColorStop(0, '#05070a');
  sky.addColorStop(0.54, '#133440');
  sky.addColorStop(1, '#3d6374');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1000, 1000);

  // Each ridge occludes the ones behind it. Fine strata follow the relief.
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      s = valley[j];
    g.beginPath();
    for (let x = -5; x <= 1005; x += 3) {
      const d = abs(x - s.centre),
        u = x / 1000;
      const slope = max(0, (d - s.plain) / 400);
      const rock =
        0.67 +
        0.21 * sin(16 * u + 7 * t) +
        0.13 * cos(27 * u - 19 * t) +
        0.06 * sin(66 * u + 47 * t) +
        0.037 * sin(144 * u - 71 * t) +
        0.023 * cos(x * 0.36 + 83 * t) +
        0.01 * sin(1.11 * x + 103 * t);
      const peak = (232 + 95 * cos(19 * t + sin(9 * u))) * pow(slope, 0.68) * rock;
      const floor = 5 * s.scale * min(1, d / s.plain) ** 2;
      const y = s.bottom - peak - floor;
      g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(111,204,212,' + (0.16 + 0.21 * (1 - t)) + ')';
    g.lineWidth = 1;
    g.stroke();
    g.lineTo(1005, 1000);
    g.lineTo(-5, 1000);
    g.fillStyle = 'rgb(' + (5 + 9 * (1 - t)) + ',' + (17 + 32 * (1 - t)) + ',' + (23 + 40 * (1 - t)) + ')';
    g.fill();
  }

  function ribbon(ctx, width, fill) {
    ctx.beginPath();
    for (let k = 0; k < 2; k++)
      for (let j = 0; j <= rows; j++) {
        const i = k ? rows - j : j,
          s = valley[i];
        ctx.lineTo(s.centre + (k ? -1 : 1) * width(s, i), s.bottom);
      }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ribbon(g, (s) => s.bank + 2, '#dbb993');
  ribbon(g, (s) => s.bank, '#06181f');

  // Small settlements give the viewer a fixed sense of scale.
  for (const [row, side] of [
    [94, -1],
    [132, 1],
    [151, -1],
  ]) {
    for (let n = 0; n < 44; n++) {
      const s = valley[row + ((n * 7) % 15)];
      const x = s.centre + side * (s.bank + (26 + 63 * (0.5 + 0.5 * sin(n * 9))) * s.scale);
      g.fillStyle = n % 4 ? '#809999' : '#e5c492';
      g.fillRect(x, s.bottom, 4 * s.scale, 3 * s.scale);
    }
  }
  // The water surface widens rapidly once it passes the bank.
  function draw(ctx, level, clock, storm = 0) {
    ctx.save();
    ctx.drawImage(land, 0, 0, 1000, 1000);
    const excess = level / forecast.bank - 1;
    const over = max(0, min(1, excess / 0.022));
    function extent(s, i) {
      const channel = s.bank * max(0.18, 1 + excess * 2.6);
      return min(channel, s.bank) + over * (s.plain - s.bank) * (0.77 + 0.09 * sin(i * 0.42) + 0.08 * cos(i * 0.79));
    }
    ribbon(ctx, extent, over ? '#2289a5' : '#247590');
    ctx.clip();
    for (let n = 0; n < 72; n++) {
      const p = (2 * n) / 71 - 1;
      ctx.beginPath();
      for (let i = 0; i <= rows; i++) {
        const s = valley[i];
        const dx = (p + 0.018 * sin(i * 0.47 + 8 * p)) * extent(s, i);
        ctx.lineTo(s.centre + dx, s.bottom);
      }
      ctx.setLineDash([3 + (n % 7), 8 + (n % 13)]);
      ctx.lineDashOffset = -clock * (20 + (n % 13));
      ctx.strokeStyle = n % 5 ? '#8ae5e590' : '#dffeff';
      ctx.lineWidth = n % 5 ? 0.8 : 1.4;
      ctx.stroke();
    }
    ctx.restore();
    if (storm > 0) {
      ctx.save();
      ctx.globalAlpha *= storm;
      ctx.strokeStyle = '#afdef05c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 760; i++) {
        const y = (i * 113.79 + clock * (400 + (i % 131))) % 790;
        const x = (i * 247.09 - y * 0.14 + 1000) % 1000;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y + 13);
      }
      ctx.stroke();
      ctx.restore();
    }
    const fade = ctx.createLinearGradient(0, 0, 0, 1000);
    fade.addColorStop(0, '#05070a');
    fade.addColorStop(0.19, '#05070a00');
    fade.addColorStop(0.75, '#05070a00');
    fade.addColorStop(0.88, '#05070a');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 1000, 1000);
    return [valley[138].centre, valley[138].bottom];
  }
  return draw;
};
