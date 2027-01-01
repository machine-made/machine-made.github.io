{
  const $ = (i) => document.getElementById(i),
    cv = $('pat'),
    g = cv.getContext('2d');
  /* the pattern: x² + xy + y² modulo n */
  function draw() {
    const n = +$('n').value,
      w = cv.clientWidth,
      h = cv.clientHeight,
      d = Math.min(devicePixelRatio || 1, 2),
      s = w < 600 ? 11 : 14;
    if (!w) return;
    $('no').textContent = n;
    cv.width = w * d;
    cv.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    const X = Math.ceil(w / s / 2),
      Y = Math.ceil(h / s / 2);
    for (const zero of [false, true]) {
      g.fillStyle = zero ? '#ff5238' : '#8fc3d6';
      g.beginPath();
      for (let y = -Y; y <= Y; y++)
        for (let x = -X; x <= X; x++) {
          const v = (x * x + x * y + y * y) % n;
          if ((v === 0) !== zero) continue;
          const r = zero ? s * 0.36 : (s * 0.4 * v) / n,
            a = w / 2 + x * s,
            b = h / 2 + y * s;
          g.moveTo(a + r, b);
          g.arc(a, b, r, 0, 7);
        }
      g.fill();
    }
  }
  $('n').oninput = draw;
  const ro = new ResizeObserver(draw);
  ro.observe(cv);
  /* before and after, from the article's own data */
  const x = (v) => (100 * (v - 30)) / 25,
    rows = Object.entries(SHAPES).map(([l, s]) => [l, ...s.generated]);
  $('mini').innerHTML =
    rows
      .map(
        ([l, a, b]) =>
          `<div class="mr"><span>${l}</span><span class="pl"><u class="r" style="left:${x(b)}%;width:${x(a) - x(b)}%"></u><i class="d off" style="left:${x(a)}%"></i><i class="d new" style="left:${x(b)}%"></i><em style="left:${x(a)}%">${a.toFixed(1)}</em><em class="r" style="left:${x(b)}%">${b.toFixed(1)}</em></span></div>`,
      )
      .join('') +
    '<div class="key"><span><i class="d off"></i>plain, ms</span><span><i class="d new"></i>new layout, ms</span></div>';
  $('mini').setAttribute(
    'aria-label',
    'Milliseconds, plain then new layout. ' + rows.map(([l, a, b]) => `${l} ${a} to ${b}`).join(', '),
  );
}
