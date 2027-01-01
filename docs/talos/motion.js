(() => {
  const hero = document.querySelector('.hero'),
    field = hero.querySelector('.field');
  const canvas = field.querySelector('canvas');
  const gl =
    typeof body !== 'undefined' &&
    typeof heartbeat !== 'undefined' &&
    canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return; // the still picture stays

  const { P, skin, parent, kids, kind, reach, radius, time: arrival, between, route } = body;
  const byId = (id) => document.getElementById(id);
  const motion = byId('motion'),
    slider = byId('time'),
    call = byId('call');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI,
    CUTS = 3;
  // The pressure was recorded on a finger. The wave travels at 10 m/s, so it left the heart 0.11 s earlier.
  const WAVE = 10,
    LEAD = 1.1 / WAVE,
    PAST = 12;
  const START = 0.2; // the pressure is high, so the still picture is bright

  /* ---------- drawing ---------- */
  // Every piece of vessel or blood is a strip between two points: [x,y,z, x,y,z, radius, reach, colour, light, and the
  // direction the skin faces, x,y,z].
  const SIZE = 13;
  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float; precision highp int;\n' + text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(
    program,
    shader(
      gl.VERTEX_SHADER,
      `
    layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 q; layout(location=3) in vec3 skin;
    uniform vec4 frame; uniform vec2 size, turn; uniform float pulse[${PAST}], dim, squeeze; uniform int mode;
    out vec3 ink; out vec2 at; flat out float len, wide;
    uniform float breath;
    vec3 spin(vec3 p) { return vec3(p.x*turn.x + p.z*turn.y, p.y, p.z*turn.x - p.x*turn.y); }
    vec3 breathe(vec3 p, float lung) {             // the same movement as body.breathe
      float wide = abs(p.x), c = (p.y - 1.3)/.13, chest = exp(-c*c), arm = smoothstep(.15, .2, wide);
      float side = mix(.08*min(wide, .155)*chest, .007*smoothstep(.9, 1.2, p.y), arm) + lung*.04*wide;
      float lift = .007*mix(smoothstep(1.15, 1.42, p.y), 1., arm)*(1. - smoothstep(1.46, 1.58, p.y))
                 - lung*.022*(1. - smoothstep(1.19, 1.36, p.y));
      return p + breath*vec3(sign(p.x)*side, lift, .014*chest*(1. - arm)*smoothstep(-.08, .08, p.z));
    }
    vec3 see(vec3 p) {
      vec3 h = p - vec3(.016,1.265,.035);          // the heart draws together as it empties
      p -= h*squeeze*.16*exp(-dot(h,h)/.0028);
      p = breathe(p, mode < 3 ? q.z : 0.);
      p.y -= frame.w;
      p = spin(p);
      float s = frame.z * 3.4/(3.4 - p.z);
      return vec3(frame.xy + p.xy*s, p.z);
    }
    void main() {
      vec3 u = see(a), v = see(b);
      vec2 d = v.xy - u.xy; len = length(d); d = len > 1e-3 ? d/len : vec2(1,0);
      // The pressure at this distance from the heart. It lights the vessel and widens it.
      float back = clamp(q.y*${(100 / WAVE).toFixed(1)}, 0., ${PAST - 1}.01);
      int i = int(back);
      float wave = mix(pulse[i], pulse[min(i+1, ${PAST - 1})], fract(back));
      float r = q.x*frame.z*(1. + .12*wave), px = size.y/820.;
      wide = mode == 0 ? max(r, .62*px) : mode == 1 ? r*2.6 + 5.*px : mode == 4 ? q.x*max(.75, .95*px) : q.x;
      vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      float pad = wide*1.6 + 1.;
      at = vec2(mix(-pad, len+pad, c.x), mix(-pad, pad, c.y));
      vec2 xy = u.xy + d*at.x + vec2(-d.y,d.x)*at.y;
      gl_Position = vec4(xy/size*2. - 1., 0, 1);
      // Light falls on the skin from the upper left, so the shape can be read. The far side stays dark.
      float depth = clamp(.55 + 2.6*u.z, .16, 1.);
      if (dot(skin, skin) > .1) {
        vec3 n = spin(normalize(skin));
        float edge = 1. - abs(n.z);
        depth = mix(.1, .2 + 1.15*pow(max(dot(n, normalize(vec3(-.5,.5,.72))), 0.), 1.6) + .55*edge*edge*edge, smoothstep(-.3, .15, n.z));
      }
      float big = clamp(q.x/.0125, 0., 1.);
      vec3 red = mix(vec3(.80,.20,.12), vec3(1.,.50,.33), sqrt(big)), ice = mix(vec3(.30,.48,.57), vec3(.75,.88,.93), sqrt(big));
      vec3 base = mix(red, ice, q.z);
      if (mode == 0) ink = base*depth*(.3 + .56*sqrt(big))*(.72 + .85*wave);
      else if (mode == 1) ink = base*depth*(.03 + .17*big)*(.5 + 1.4*wave);
      else ink = mix(vec3(1.,.72,.6), vec3(.84,.95,1.), q.z)*depth*q.w;
      if (mode == 4) ink = vec3(.62,.78,.86)*pow(depth, 1.5)*q.w;
      if (mode == 3) ink = q.z < .5 ? vec3(1.,.42,.28) : vec3(.72,.92,1.);
      else ink *= dim;
    }`,
    ),
  );
  gl.attachShader(
    program,
    shader(
      gl.FRAGMENT_SHADER,
      `
    in vec3 ink; in vec2 at; flat in float len, wide; out vec4 o; uniform int mode;
    void main() {
      float x = at.x - clamp(at.x, 0., len), d = length(vec2(x, at.y))/wide;
      // A branch overlaps its neighbour at each joint, so the ends are cut square there.
      if (mode < 2 && (at.x < 0. || at.x >= len)) discard;
      o = vec4(ink*(mode == 1 ? exp(-d*d*2.2) - .0036 : smoothstep(1.3, .45, d)), 1);
    }`,
    ),
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
    throw Error(gl.getProgramInfoLog(program));
  const at = Object.fromEntries(
    ['frame', 'size', 'turn', 'pulse', 'dim', 'squeeze', 'breath', 'mode'].map((n) => [
      n,
      gl.getUniformLocation(program, n),
    ]),
  );
  const strips = () => {
    const array = gl.createVertexArray(),
      buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [
      [0, 3, 0],
      [1, 3, 12],
      [2, 4, 24],
      [3, 3, 40],
    ].forEach(([i, n, from]) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 4 * SIZE, from);
      gl.vertexAttribDivisor(i, 1);
    });
    return {
      array,
      count: 0,
      set(data, count = data.length / SIZE) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        this.count = count;
      },
    };
  };

  const curve = []; // the points of each vessel, used by the blood inside it
  const pieces = [];
  for (let n = 0; n < P.length; n++) {
    if (parent[n] < 0) {
      curve.push(null);
      continue;
    }
    const from = parent[n],
      c = [P[from]];
    for (let i = 1; i <= CUTS; i++) {
      c.push(between(n, i / CUTS));
      const r = i / CUTS,
        near = kids[from].length > 1 ? radius[n] : radius[from];
      pieces.push(
        ...c[i - 1],
        ...c[i],
        near + (radius[n] - near) * r,
        reach[from] + (reach[n] - reach[from]) * r,
        kind[n],
        1,
        ...skin[n],
      );
    }
    curve.push(c);
  }
  const vessels = strips(),
    blood = strips(),
    trail = strips(),
    shell = strips();
  vessels.set(new Float32Array(pieces));
  shell.set(
    new Float32Array(body.surface.flatMap(([p, out]) => [...p, ...p, p[1] > 1.55 ? 0.6 : 0.8, 0, 1, 0.95, ...out])),
  );

  /* ---------- blood ---------- */
  // Where a parcel is, a given time after it left the heart along a route.
  const spot = (n, t) => {
    const from = parent[n],
      f = Math.max(0, Math.min(1, (t - arrival[from]) / (arrival[n] - arrival[from]))) * CUTS;
    const i = Math.min(CUTS - 1, Math.floor(f)),
      a = curve[n][i],
      b = curve[n][i + 1];
    return [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * (f - i));
  };
  const ends = P.map((_, n) => n).filter((n) => !kids[n].length && parent[n] >= 0);
  // Parcels leave the heart at even intervals, so each vessel holds them in proportion to its volume.
  const parcels = [];
  for (let i = 0; i < 5200; i++) {
    const way = route(ends[(i * 7) % ends.length]),
      life = arrival[way.at(-1)],
      spin = i * 2.39996;
    const off = Math.sqrt((i * 0.618) % 1) * 0.62;
    parcels.push({
      way,
      life,
      phase: ((i * 0.7548777) % 1) * life,
      step: 1,
      near: 1,
      off: [off * Math.cos(spin), off * Math.sin(spin * 0.7), off * Math.sin(spin)],
    });
  }
  const drops = new Float32Array(parcels.length * SIZE);
  function flow(t) {
    // Near the heart the blood surges and stops with each beat. The large arteries stretch
    // and smooth the flow, so it is almost steady in the small ones.
    const big = heartbeat.heartAhead(t + LEAD),
      small = heartbeat.smallAhead(t + LEAD);
    let k = 0;
    for (const p of parcels) {
      const s = (t + p.phase + small + (big - small) * p.near + p.life) % p.life;
      if (arrival[p.way[p.step - 1]] > s) p.step = 1;
      while (p.step < p.way.length - 1 && arrival[p.way[p.step]] < s) p.step++;
      const n = p.way[p.step],
        a = spot(n, s),
        b = spot(n, s + 0.028),
        r = radius[n];
      p.near += (r / body.AORTA - p.near) * 0.1;
      for (let j = 0; j < 3; j++) {
        drops[k + j] = a[j] + p.off[j] * r;
        drops[k + 3 + j] = b[j] + p.off[j] * r;
      }
      drops.set(skin[n], k + 10);
      drops[k + 6] = dot;
      drops[k + 7] = 0;
      drops[k + 8] = kind[n];
      drops[k + 9] = 0.5 + ((9 * r) / body.AORTA) * 0.05;
      k += SIZE;
    }
    blood.set(drops);
  }

  /* ---------- the story: two parcels that part at a fork ---------- */
  // Each goes to the end that blood reaches first in its region.
  const soonest = (test) =>
    ends.filter((n) => !kind[n] && test(P[n])).reduce((a, b) => (arrival[b] < arrival[a] ? b : a));
  const tracers = [
    { name: 'A', way: route(soonest((p) => p[0] > 0.01 && p[1] > 1.75 && p[2] > 0)) },
    { name: 'B', way: route(soonest((p) => p[0] > 0.22 && p[1] < 0.83)) },
  ];
  const last = Math.min(...tracers.map((t) => arrival[t.way.at(-1)]));
  const meet = tracers[0].way.filter((n) => tracers[1].way.includes(n)).pop(),
    fork = arrival[meet] / last;
  const scenes = [
    ['Side by side', 'Two small parcels of blood leave the heart together.'],
    ['The stream divides', 'At the arch of the aorta, A rises to the head. B continues to the arm.'],
    [
      'Two journeys',
      'A has reached the scalp. B is still on its way to the hand. They left together, and their paths have little in common.',
    ],
  ];
  const middle = fork + (1 - fork) * 0.3;
  function follow({ way }, t) {
    const line = [],
      colour = way === tracers[0].way ? 0 : 1,
      side = colour ? -1 : 1;
    let k = 1,
      lastPoint,
      length = 0;
    for (; k < way.length; k++) {
      const n = way[k];
      for (let i = 1; i <= 2; i++) {
        const end = Math.min(t, arrival[parent[n]] + ((arrival[n] - arrival[parent[n]]) * i) / 2),
          p = spot(n, end);
        p[0] += side * radius[n] * 0.35;
        if (lastPoint) line.push(...lastPoint, ...p, 1.25 * dot, 0, colour, 1, 0, 0, 0);
        lastPoint = p;
      }
      length =
        reach[parent[n]] +
        (reach[n] - reach[parent[n]]) * Math.min(1, (t - arrival[parent[n]]) / (arrival[n] - arrival[parent[n]]));
      if (arrival[n] >= t) break;
    }
    line.push(...lastPoint, ...lastPoint, 4 * dot, 0, colour, 1, 0, 0, 0);
    return { line, point: lastPoint, length };
  }

  let width,
    height,
    dot = 1,
    view,
    scene = -1,
    time = START,
    trace = false,
    playing = !calm.matches;
  let visible = false,
    frame = 0,
    lastTick;

  const angle = () => (trace ? -0.1 : -0.32 + 0.3 * Math.sin((tau * time) / 34));
  function see(point, lung) {
    // the same projection as in the shader, in CSS pixels from the top left
    const [x, y, z] = body.breathe(point, heartbeat.breath(time), lung);
    const c = Math.cos(angle()),
      s = Math.sin(angle()),
      depth = z * c - x * s;
    const k = (view[2] * 3.4) / (3.4 - depth),
      scale = canvas.width / width;
    return [(view[0] + (x * c + z * s) * k) / scale, height - (view[1] + (y - view[3]) * k) / scale];
  }

  function chapter(index) {
    scene = index;
    byId('chapter').textContent = 'Two paths, ' + (scene + 1) + ' of 3';
    byId('scene-title').textContent = scenes[scene][0];
    byId('narrative').textContent = scenes[scene][1];
    const focused = document.activeElement;
    byId('prev').disabled = scene === 0;
    byId('next').hidden = scene === 2;
    byId('read').hidden = scene !== 2;
    if (focused === byId('next') && scene === 2) byId('read').focus({ preventScroll: true });
    if (focused === byId('read') && scene !== 2) byId('next').focus({ preventScroll: true });
    if (focused === byId('prev') && scene === 0) byId('next').focus({ preventScroll: true });
  }

  // Names with a line to the organ they belong to.
  const notes = [...call.querySelectorAll('div')].map((div) => ({
    div,
    point: div.dataset.at.split(',').map(Number),
    x: Number(div.dataset.x),
    y: Number(div.dataset.y),
    lung: Number('lung' in div.dataset),
    path: call.querySelector('svg').appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')),
    ring: call.querySelector('svg').appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'circle')),
  }));
  function name() {
    if (!call.offsetWidth) return;
    for (const n of notes) {
      const [x, y] = see(n.point, n.lung),
        X = (n.x * view[2] * width) / canvas.width + (view[0] * width) / canvas.width,
        Y = n.y * height;
      const left = n.x < 0,
        hot = n.div.classList.contains('hot');
      n.div.style.transform = `translate(${X}px,${Y - 10}px)` + (left ? ' translateX(-100%)' : '');
      n.path.setAttribute('d', `M${X + (left ? 8 : -8)} ${Y}h${left ? 14 : -14}L${x} ${y}`);
      n.ring.setAttribute('cx', x);
      n.ring.setAttribute('cy', y);
      n.ring.setAttribute('r', 3.5);
      n.path.classList.toggle('hot', hot);
      n.ring.classList.toggle('hot', hot);
    }
  }

  // The recorded signals, running like a monitor. The newest value is the dot on the right.
  const signal = byId('signal'),
    rate = byId('rate'),
    PACE = 36; // CSS pixels a second
  const traces = [...signal.querySelectorAll('canvas')].map((strip) => ({
    strip,
    pen: strip.getContext('2d'),
    read: heartbeat[strip.dataset.of],
    colour: strip.dataset.colour,
  }));
  function monitor() {
    if (!signal.offsetWidth) return;
    for (const { strip, pen, read, colour } of traces) {
      const w = (strip.width = 2 * strip.clientWidth),
        h = (strip.height = 2 * strip.clientHeight),
        end = w - 8;
      const y = (t) => h - 7 - (h - 14) * read(t);
      const ink = pen.createLinearGradient(0, 0, w, 0);
      ink.addColorStop(0, colour + '00');
      ink.addColorStop(0.3, colour);
      pen.beginPath();
      for (let x = 0; x <= end; x++) pen.lineTo(x, y(time - (end - x) / 2 / PACE));
      pen.strokeStyle = ink;
      pen.lineWidth = 2.6;
      pen.lineJoin = 'round';
      pen.stroke();
      pen.beginPath();
      pen.arc(end, y(time), 6, 0, tau);
      pen.fillStyle = colour;
      pen.fill();
    }
    const now = Math.round(heartbeat.rate(time)) + '/min';
    if (rate.textContent !== now) rate.textContent = now;
  }

  const draw = (what, mode) => {
    gl.uniform1i(at.mode, mode);
    gl.bindVertexArray(what.array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, what.count);
  };
  function paint() {
    if (!width || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(5 / 255, 7 / 255, 10 / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); // light adds up, but never clips
    gl.uniform4fv(at.frame, view);
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform2f(at.turn, Math.cos(angle()), Math.sin(angle()));
    gl.uniform1fv(
      at.pulse,
      Array.from({ length: PAST }, (_, i) => heartbeat.pressure(time + LEAD - i / 100)),
    );
    gl.uniform1f(at.squeeze, heartbeat.squeeze(time + LEAD));
    gl.uniform1f(at.breath, heartbeat.breath(time));
    gl.uniform1f(at.dim, trace ? 0.42 : 1);
    draw(shell, 4);
    draw(vessels, 1);
    draw(vessels, 0);
    flow(time);
    draw(blood, 2);
    if (!trace) {
      monitor();
      return name();
    }

    const now = tracers.map((t) => follow(t, time));
    trail.set(new Float32Array(now.flatMap((f) => f.line)));
    draw(trail, 3);
    const fraction = time / last,
      index = fraction >= 1 ? 2 : fraction > fork ? 1 : 0;
    if (index !== scene) chapter(index);
    const said = now.map((f, i) => {
      const [x, y] = see(f.point),
        id = tracers[i].name.toLowerCase();
      byId('mark-' + id).style.transform = `translate(${x + (i ? 12 : -34)}px,${y - 11}px)`;
      return (byId(id).textContent = tracers[i].name + ' ' + Math.round(100 * f.length) + ' cm');
    });
    slider.value = Math.round(fraction * Number(slider.max));
    slider.setAttribute('aria-valuetext', time.toFixed(1) + ' seconds, ' + said.join(', '));
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width) return;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    // On a wide screen the text stands on the left and the body on the right.
    const beside = innerWidth > 700,
      size = Math.min(canvas.height / 1.13, canvas.width * (beside ? 0.7 : 1.06));
    // The top of the head stays clear of the menu.
    view = [
      canvas.width * (beside ? 0.665 : 0.5),
      canvas.height - (beside ? 74 : 12) * scale - 0.56 * size,
      size,
      1.285,
    ];
    dot = Math.max(0.75, (canvas.height / 820) * 0.95);
    signal.style.setProperty('--x', (view[0] + 0.3 * size) / scale + 'px'); // in line with the word Heart
    paint();
  }

  function tick(timestamp) {
    frame = 0;
    if (lastTick !== undefined) time += Math.min((timestamp - lastTick) / 1000, 0.08);
    lastTick = timestamp;
    if (trace && time >= last) {
      time = last;
      playing = false;
      sync();
    }
    paint();
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastTick = undefined;
    motion.classList.toggle('paused', !playing);
    const label = trace && time === last ? 'Replay story' : playing ? 'Pause motion' : 'Play motion';
    motion.setAttribute('aria-label', label);
    motion.title = label;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function showStory(open) {
    trace = open;
    time = open ? 0 : START;
    scene = -1;
    byId('story').hidden = !open;
    hero.classList.toggle('tracing', open);
    paint();
    sync();
    byId(open ? 'scene-title' : 'start').focus({ preventScroll: true });
  }

  function seek(fraction) {
    time = fraction * last;
    playing = false;
    paint();
    sync();
  }

  byId('start').onclick = () => showStory(true);
  byId('close').onclick = () => showStory(false);
  byId('next').onclick = () => seek(scene === 0 ? middle : 1);
  byId('prev').onclick = () => seek(scene === 2 ? middle : 0);
  slider.oninput = () => seek(Number(slider.value) / Number(slider.max));
  motion.onclick = () => {
    if (trace && time === last) time = 0;
    playing = !playing;
    paint();
    sync();
  };
  hero.addEventListener('keydown', (event) => {
    if (!trace || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Escape') showStory(false);
    if (event.target === slider) return;
    if (event.key === 'ArrowRight' && scene < 2) byId('next').click();
    if (event.key === 'ArrowLeft' && scene > 0) byId('prev').click();
  });
  canvas.addEventListener('webglcontextlost', () => {
    if (trace) showStory(false);
    playing = false;
    sync();
    hero.classList.remove('live');
    byId('start').hidden = motion.hidden = true;
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  calm.addEventListener('change', () => {
    if (calm.matches) {
      playing = false;
      sync();
    }
  });
  hero.classList.add('live');
  byId('start').hidden = motion.hidden = false;
  resize();
  sync();
})();
