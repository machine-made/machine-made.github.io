{
  const $ = (i) => document.getElementById(i),
    f1 = (x) => x.toFixed(1);
  const time = (n) => ROWS.find((r) => r.n === n)?.ms;
  /* nine languages: checks on, checks off, new layout */
  const LANG = [
    ['C', 0, time('C (GCC)'), 'C'],
    ['C++', 0, time('C++ (GCC)')],
    ['Fortran', time('Fortran (GCC), bounds checks'), time('Fortran (GCC)')],
    ['Rust', time('Rust'), time('Rust, unsafe indexing'), 'Rust'],
    ['Odin', time('Odin'), time('Odin, no bounds checks')],
    ['Mojo', time('Mojo'), time('Mojo, no bounds checks')],
    ['Blood', time('Blood'), 0, 'Blood'],
    ['Go', time('Go'), 0],
    ['Goose', time('Goose'), 0],
  ];
  const LO = 30,
    HI = 65,
    x = (v) => (100 * (v - LO)) / (HI - LO),
    ticks = [30, 40, 50, 60];
  const grid = ticks.map((t) => `<s style="left:${x(t)}%"></s>`).join(''),
    cell = (v) => (v ? `<b>${f1(v)}</b>` : '<b class="z">–</b>');
  $('dots').innerHTML =
    '<div class="dot hd"><span></span><span></span><b>checks on</b><b>checks off</b><b>new layout</b></div>' +
    LANG.map(([n, on, off, key]) => {
      const now = key ? SHAPES[key].generated[1] : 0,
        old = [on, off].filter(Boolean);
      const tip = `${n}: ${[on && `${f1(on)} ms with checks`, off && `${f1(off)} ms ${on ? 'without' : 'with no'} checks`].filter(Boolean).join(', ')} (24 December)${now ? `, ${f1(now)} ms with the new layout (25 December)` : ''}`;
      const line = (a, b, c) => (b > a ? `<u class="${c}" style="left:${x(a)}%;width:${x(b) - x(a)}%"></u>` : '');
      return `<div class="dot"><span>${n}</span><span class="pl" title="${tip}">${grid}${now ? line(now, Math.min(...old), 'r') : ''}${line(Math.min(...old), Math.max(...old), '')}${on ? `<i class="d on" style="left:${x(on)}%;background:var(--bg)"></i>` : ''}${off ? `<i class="d off" style="left:${x(off)}%"></i>` : ''}${now ? `<i class="d new" style="left:${x(now)}%"></i>` : ''}</span>${cell(on)}${cell(off)}${cell(now)}</div>`;
    }).join('') +
    `<div class="dot" style="border:0;height:26px"><span></span><span class="ax">${ticks.map((t) => `<span style="left:${x(t)}%">${t}${t === 30 ? ' ms' : ''}</span>`).join('')}</span></div>`;
  /* bytes of one entry */
  const field = (from, bytes, y, fill, ink, name) =>
    `<rect x="${from * 40}" y="${y}" width="${bytes * 40 - 3}" height="34" fill="${fill}"/><path d="${Array.from({ length: bytes - 1 }, (_, i) => `M${(from + i + 1) * 40 - 1.5} ${y + 28}v6`).join('')}" stroke="#05070a" stroke-width="2"/><text x="${from * 40 + 10}" y="${y + 21}" font-size="15" font-family="Sans,sans-serif" fill="${ink}">${name}</text>`;
  $('b1').innerHTML =
    field(0, 8, 22, '#26343c', '#eaf3f6', 'value') +
    field(8, 4, 22, '#8fc3d6', '#05070a', 'column number') +
    field(0, 8, 92, '#26343c', '#eaf3f6', 'value') +
    field(8, 2, 92, '#ff5238', '#05070a', 'column');
  /* switches */
  const SW = {
    C: [
      ['IDX16', '1. Short column numbers'],
      ['ROWS', '3. One record per row'],
      ['AHEAD', '4. Touch the next row'],
      ['REM32', '5. Shorter division'],
    ],
    Rust: [
      ['idx16', '1. Short column numbers'],
      ['fixed', '2. Table of 65,536 places'],
      ['rows', '3. One record per row'],
      ['ahead', '4. Touch the next row'],
      ['rem32', '5. Shorter division'],
    ],
  };
  const key = (l, on) => [l.toLowerCase(), ...SW[l].map(([k]) => k).filter((k) => on.has(k))].join('+'),
    get = (l, on) => STEPS[key(l, on)];
  const bar = (name, v, max, c, unit = ' ms') =>
    `<div class="lad"><span>${name}</span><i class="${c}" style="width:${(100 * v) / max}%"></i><b>${f1(v)}${unit}</b></div>`;
  let lang = 'Rust',
    on = new Set(['idx16', 'fixed']);
  function controls() {
    $('sw').innerHTML =
      `<label${STEPS.c ? '' : ' hidden style="display:none"'}>Language <select id="sl"><option>Rust</option><option>C</option></select></label>` +
      SW[lang].map(([k, n]) => `<label><input type="checkbox" value="${k}">${n}</label>`).join('');
    $('sl').value = lang;
    $('sl').onchange = (e) => {
      lang = e.target.value;
      on = new Set(lang === 'C' ? ['IDX16'] : ['idx16', 'fixed']);
      controls();
    };
    for (const b of $('sw').querySelectorAll('input'))
      b.onchange = () => {
        b.checked ? on.add(b.value) : on.delete(b.value);
        if (b.value === 'fixed' && b.checked) on.add('idx16');
        if (b.value === 'idx16' && !b.checked) on.delete('fixed');
        show();
      };
    show();
  }
  function show() {
    for (const b of $('sw').querySelectorAll('input')) b.checked = on.has(b.value);
    const none = get(lang, new Set()),
      all = get(lang, new Set(SW[lang].map(([k]) => k))),
      me = get(lang, on),
      max = Math.max(none.ms[1], me.ms[1]);
    const p = 100 * (me.ms[1] / none.ms[1] - 1);
    $('swout').innerHTML =
      bar(`Plain ${lang}`, none.ms[1], max, 'q') +
      bar('Your choice', me.ms[1], max, 'r') +
      bar('All changes', all.ms[1], max, 'q');
    $('swcap').textContent =
      `Your choice ${Math.abs(p) < 1 ? 'takes as long as' : 'needs ' + Math.abs(p).toFixed(0) + '% ' + (p < 0 ? 'less' : 'more') + ' time than'} plain ${lang}.` +
      (me.c.instructions && Math.abs(me.c.instructions / none.c.instructions - 1) > 0.02
        ? ` It runs ${me.c.instructions.toFixed(0)} million instructions instead of ${none.c.instructions.toFixed(0)}.`
        : '') +
      ' ' +
      STEPNOTE +
      (lang === 'C'
        ? ' C jumps between two speeds, about 8% apart, from one start to the next, so small differences here mean nothing.'
        : '');
  }
  if (Object.keys(STEPS).length) controls();
  else $('fsw').hidden = true;
  const chain = SW.Rust.map(([k]) => k);
  $('steps').innerHTML =
    '<thead><tr><th>Rust</th><th class="n">Time, ms</th><th class="n">Instructions, millions</th><th class="n">Cache misses, millions</th></tr></thead><tbody>' +
    ['Plain', ...SW.Rust.map(([, n]) => '+ ' + n)]
      .map((n, i) => {
        const s = get('Rust', new Set(chain.slice(0, i)));
        return `<tr><th>${n}</th><td class="n">${f1(s.ms[1])}</td><td class="n">${s.c.instructions.toFixed(0)}</td><td class="n">${f1(s.c['cache-misses'])}</td></tr>`;
      })
      .join('') +
    '</tbody>';
  /* other tables */
  const NAME = {
    generated: ['20,000 × 20,000', '60 entries per row'],
    large: ['60,000 × 200,000', '40 entries per row'],
    dense: ['4,000 × 100', 'every entry'],
    gap: ['4,000 × 100', 'one entry missing'],
  };
  $('shapes').innerHTML =
    '<thead><tr><th>Table</th>' +
    Object.keys(SHAPES)
      .map((l) => `<th class="n">${l}</th>`)
      .join('') +
    '</tr></thead><tbody>' +
    Object.entries(NAME)
      .map(
        ([k, [a, b]]) =>
          `<tr><th>${a}<br><span class="sm">${b}</span></th>` +
          Object.values(SHAPES)
            .map((s) => {
              const [p, q] = s[k];
              return `<td class="n">${f1(p)} → <span class="lt">${f1(q)}</span><br><span class="sm">−${(100 * (1 - q / p)).toFixed(0)}%</span></td>`;
            })
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody>';
  const nice = (n) =>
    n
      .replace('unsafe indexing', 'checks off')
      .replace('no bounds checks', 'checks off')
      .replace(', bounds checks', ', checks on')
      .replace('Rust (Blaze)', 'Rust, Blaze compiler');
  $('all').innerHTML =
    '<thead><tr><th>Version</th><th class="n">Time, ms</th><th class="n">Memory, MB</th><th class="n">Program, KB</th><th class="n">Rebuild, s</th><th class="n">Lines of code</th></tr></thead><tbody>' +
    ROWS.map(
      (r) =>
        `<tr><th>${nice(r.n)}</th><td class="n">${r.ms.toLocaleString('en-US', { minimumFractionDigits: 1 })}</td><td class="n">${r.mb}</td><td class="n">${r.kb.toLocaleString('en-US')}</td><td class="n">${r.re.toFixed(2)}</td><td class="n">${r.loc}</td></tr>`,
    ).join('') +
    '</tbody>';
  /* the reader's machine */
  const BUILDS = [
    'Plain C',
    '+ short column numbers',
    '+ one record per row',
    '+ touch the next row',
    '+ shorter division',
  ];
  const mine = (ms) => {
    const m = ms ? Math.max(...ms) : 1;
    $('mine').innerHTML = BUILDS.map((n, i) =>
      ms ? bar(n, ms[i], m, i ? 'r' : 'q') : `<div class="lad"><span>${n}</span><i style="width:0"></i><b>–</b></div>`,
    ).join('');
  };
  mine();
  $('run').onclick = () => {
    $('run').disabled = true;
    $('ver').textContent = 'Making the table…';
    let last;
    const stop = (s) => {
      $('ver').textContent = s;
      $('run').disabled = false;
      $('run').textContent = 'Measure again';
      w?.terminate();
    };
    let w;
    try {
      w = new Worker('worker.js');
    } catch {
      return stop('This browser could not start the programs.');
    }
    w.onerror = () => stop('This browser could not start the programs.');
    w.onmessage = ({ data: m }) => {
      if (m.error) return stop('This browser could not run the programs.');
      if (m.ms) {
        last = m.ms;
        mine(last);
        $('ver').textContent = `Round ${m.round} of ${m.rounds}`;
      }
      if (m.done) {
        const p = 100 * (last[4] / last[0] - 1);
        stop(
          `With all changes the program needs ${Math.abs(p).toFixed(0)}% ${p < 0 ? 'less' : 'more'} time than plain C on this machine. ` +
            (m.same === m.n
              ? 'All five return the same 20,000 numbers, to the last bit.'
              : `Only ${m.same.toLocaleString('en-US')} of 20,000 numbers agree, which should not happen.`),
        );
      }
    };
    w.postMessage(0);
  };
  /* code */
  $('lang').innerHTML = Object.keys(CODE)
    .map((k) => `<option>${k}</option>`)
    .join('');
  const read = () => {
    $('code').textContent = CODE[$('lang').value];
    $('code').scrollTop = 0;
  };
  $('lang').onchange = read;
  read();
}
