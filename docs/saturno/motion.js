(() => {
  const hero = document.querySelector('.hero'),
    field = hero.querySelector('.field'),
    canvas = field.querySelector('canvas');
  const gl =
    typeof rings !== 'undefined' &&
    typeof wake !== 'undefined' &&
    canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return; // the still picture stays

  const $ = (id) => document.getElementById(id);
  const motion = $('motion'),
    story = $('story'),
    mark = $('mark'),
    answer = $('answer'),
    distance = $('distance');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, PI, min, max, round, exp, log, abs } = Math;
  const R = wake.orbit,
    OUTER = 136770, // the outer edge of the A ring, km
    GRAINS = 15000,
    HOURS = 14.29; // one orbit of Daphnis

  /* ---------- drawing ---------- */
  // The camera looks from so far away that lines of sight are parallel. Every position is measured from one point of
  // the gap, so the same formulas hold from the whole planet down to a few kilometres.
  const common = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform vec2 size, focus, turn, tilt;  // tilt = sine and cosine of the height of the camera above the rings
  uniform float k, near, moon;           // pixels per km, 0 (planet) to 1 (gap), position of the moon along the gap
  uniform sampler2D light, crowd, paths;
  const float R = ${R}., A = 60268., FLAT = .90204;
  const vec3 SUN = vec3(-.655, -.66, .366);
  // How far inside (< 1) the outline of Saturn a ray passes, and whether Saturn lies ahead along it.
  vec2 meets(vec3 p, vec3 way) {
    p.z /= FLAT; way.z /= FLAT; way = normalize(way); p /= A;
    float b = dot(p, way);
    return vec2(sqrt(max(0., dot(p, p) - b*b)), b);
  }
  float lit(vec3 p) { vec2 m = meets(p, SUN); return m.y > 0. ? 1. : smoothstep(.99, 1.012, m.x); }
  float through(float r, float blur) {
    return textureLod(light, vec2((r - ${rings.start}.)/${rings.step}. + .5, .5)/vec2(${rings.count}., 1.), blur).r;
  }
  vec3 tint(float thick) { return mix(vec3(.27,.50,.59), vec3(.80,.92,.94), smoothstep(.0, .95, thick)); }
  `;
  const back = `
  out vec4 o;
  void main() {
    vec2 px = (gl_FragCoord.xy - focus)/k;
    vec2 v = vec2(px.x*turn.x + px.y*turn.y, px.y*turn.x - px.x*turn.y);
    vec3 eye = vec3(0., -tilt.y, tilt.x), c = vec3(.0196,.0275,.0392);
    // Where this line of sight crosses the plane of the rings.
    float w = v.y/tilt.x, r = length(vec2(v.x - R, w)), x = (v.x*(v.x - 2.*R) + w*w)/(r + R), along = R*atan(-w, R - v.x);
    float perpx = length(vec2((v.x - R)/r, w/r/tilt.x))/k; // km across the ring for one pixel
    float inside = smoothstep(${rings.start}. - perpx, ${rings.start}. + perpx, r)*smoothstep(${OUTER}. + perpx, ${OUTER}. - perpx, r);
    float T = through(r, log2(max(1., perpx/${rings.step}.)));
    float thick = 1. - pow(T, 1.7);
    // Close to the gap the measurement is too coarse, and the calculated wake takes over.
    float close = near*smoothstep(88., 52., abs(x));
    if (close > 0.) {
      float s = texture(crowd, vec2((along - moon)/${2 * wake.reach}. + .5, x/180. + .5)).r;
      thick = mix(thick, 1. - exp(-.50*s), close);
    }
    vec3 ring = vec3(v.x - R, w, 0.);
    // Saturn. Find where the line of sight meets the flattened globe.
    vec3 p = vec3(v.x - R, v.y*tilt), q = vec3(p.xy, p.z/FLAT)/A, d = vec3(eye.xy, eye.z/FLAT);
    float dd = dot(d, d), b = dot(q, d)/dd, h = b*b - (dot(q, q) - 1.)/dd;
    float front = 1.;
    if (h > 0.) {
      float t = -b + sqrt(h);
      vec3 n = q + t*d, at = vec3(n.xy, n.z*FLAT)*A;
      vec3 up = normalize(vec3(n.xy, n.z/FLAT));
      float rim = smoothstep(0., .03, h*dd), face = dot(up, eye), day = max(0., dot(up, SUN));
      // The rings hide the Sun from a band of the globe.
      float s = -at.z/SUN.z, rr = length(at.xy + s*SUN.xy);
      float shade = s > 0. && rr > ${rings.start}. && rr < ${OUTER}. ? pow(through(rr, 2.), 1.5) : 1.;
      day *= shade;
      float lat = asin(clamp(n.z, -1., 1.))*57.2958;
      float fine = fwidth(lat), line = abs(fract(lat/4. + .5) - .5)*4./max(fine, 1e-4);
      float mesh = (1. - smoothstep(.3, 1.3, line))*smoothstep(2.4, .8, fine);
      c = vec3(.006,.016,.022) + vec3(.050,.135,.165)*day + vec3(.16,.34,.40)*mesh*(.10 + day)
        + vec3(.25,.55,.64)*pow(1. - face, 3.5)*(.05 + 1.1*day);
      c = mix(vec3(.0196,.0275,.0392), c, rim);
      // The rings pass in front of the lower half and behind the upper half.
      front = at.y*tilt.y - at.z*tilt.x < w*tilt.y ? 1. - rim : 1.;
    }
    float cover = inside*front*mix(1., .985, near);
    float shine = mix(lit(ring), 1., near);
    vec3 colour = tint(thick)*thick*mix(.52, .80, near)*(.035 + .965*shine);
    c = mix(c, c*(1. - thick) + colour, cover);
    // The path of the moon: a thin red line around the whole planet.
    float path = exp(-pow((r - R)/perpx/.75, 2.))*(1. - smoothstep(.0, .5, near))*front;
    c += vec3(1.,.28,.17)*path*(.25 + .75*shine);
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/255.;
    o = vec4(c, 1.);
  }`;
  // Each grain is a short line along its path: a whole orbit seen from afar, or a path through the gap up close.
  const grain = `
  layout(location=0) in vec4 a;
  uniform float clock, drift; uniform int mode;
  out vec2 at; out vec3 ink; flat out float len;
  vec2 see(vec3 p) { vec2 v = vec2(p.x, dot(p.yz, tilt))*k; return focus + vec2(v.x*turn.x - v.y*turn.y, v.x*turn.y + v.y*turn.x); }
  vec2 step_(int lane, float u) {
    float n = u*SAMPLES; int i = int(n);
    return mix(texelFetch(paths, ivec2(lane, i), 0).xy, texelFetch(paths, ivec2(lane, i + 1), 0).xy, fract(n));
  }
  void main() {
    vec2 u, v; float shine;
    if (mode == 0) {
      float turnAt = a.y + clock*${((2 * PI) / HOURS).toFixed(5)}*pow(R/a.x, 1.5), tail = .012 + .03*a.z;
      vec3 p = vec3(cos(turnAt), sin(turnAt), 0.)*a.x, q = vec3(cos(turnAt - tail), sin(turnAt - tail), 0.)*a.x;
      vec2 m = meets(p, vec3(0., -tilt.y, tilt.x));
      shine = (.04 + .96*lit(p))*(m.y < 0. && m.x < 1. ? 0. : 1.)*(.25 + .75*a.w)*(1. - smoothstep(.1, .7, near));
      p.x += R; q.x += R; u = see(p); v = see(q);
      ink = vec3(.80,.94,1.)*shine*.34;
    } else {
      int lane = int(a.x);
      float along = fract(a.y + clock*drift/a.w);
      vec2 p = step_(lane, along), q = step_(lane, max(0., along - .0011));
      p.y += moon; q.y += moon;
      // x is measured away from Saturn and y along the orbit, which curves slightly.
      u = see(vec3(-p.x + p.y*p.y/2./R, -p.y, 0.)); v = see(vec3(-q.x + q.y*q.y/2./R, -q.y, 0.));
      shine = smoothstep(.6, 1., near)*(.3 + .7*a.z)*smoothstep(0., .02, along)*smoothstep(1., .98, along);
      ink = vec3(.86,.96,1.)*shine*.75;
    }
    vec2 d = v - u; len = length(d); d = len > 1e-3 ? d/len : vec2(1., 0.);
    float wide = .5*max(1., size.y/760.) + 1.;
    vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    at = vec2(mix(-wide, len + wide, c.x), mix(-wide, wide, c.y));
    vec2 xy = u + d*at.x + vec2(-d.y, d.x)*at.y;
    gl_Position = shine > .004 ? vec4(xy/size*2. - 1., 0., 1.) : vec4(2., 2., 2., 1.);
  }`;
  const spark = `
  in vec2 at; in vec3 ink; flat in float len; out vec4 o;
  void main() {
    float w = .5*max(1., size.y/760.), d = length(vec2(at.x - clamp(at.x, 0., len), at.y));
    o = vec4(ink*smoothstep(w + .6, w - .4, d)*(1. - .8*clamp(at.x/max(len, 1.), 0., 1.)), 1.);
  }`;
  // Daphnis: 8.6 km across, flattened, lit by the Sun.
  const body = `
  out vec4 o; uniform float show;
  void main() {
    vec2 px = (gl_FragCoord.xy - focus)/k;
    vec2 v = vec2(px.x*turn.x + px.y*turn.y, px.y*turn.x - px.x*turn.y);
    v.y += moon*tilt.x;
    vec2 q = v/vec2(4.3, 3.4); float d = length(q), blur = 1.5/k/3.4;
    vec3 n = vec3(q, sqrt(max(0., 1. - dot(q, q))));
    vec3 sun = normalize(vec3(SUN.x, dot(SUN.yz, tilt), dot(SUN, vec3(0., -tilt.y, tilt.x))));
    float solid = smoothstep(1. + blur, 1. - blur, d)*show;
    vec3 c = vec3(1.,.42,.30)*(.12 + 1.1*max(0., dot(n, sun)));
    vec3 halo = vec3(1.,.25,.14)*(.50*exp(-max(0., d - 1.)*1.3) + .05*exp(-max(0., d - 1.)*.30))*show;
    o = vec4(c*solid + halo*(1. - solid), solid);
  }`;
  const cover = `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1)*4. - 1., 0., 1.); }`;

  const calculated = wake.make();
  function build(vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, common + text.replaceAll('SAMPLES', calculated.samples - 1.001));
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    const at = {};
    for (const name of 'size focus turn tilt k near moon light crowd paths clock drift mode show'.split(' '))
      at[name] = gl.getUniformLocation(program, name);
    return { program, at };
  }
  const scene = build(cover, back),
    dust = build(grain, spark),
    daphnis = build(cover, body);

  const texture = (unit, filter, load) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    load();
  };
  const light = Uint8Array.from(atob(rings.light), (c) => c.charCodeAt(0));
  texture(0, gl.LINEAR_MIPMAP_LINEAR, () => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, rings.count, 1, 0, gl.RED, gl.UNSIGNED_BYTE, light);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  texture(1, gl.LINEAR, () => {
    const { crowd, wide, high } = calculated;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide, high, 0, gl.RED, gl.FLOAT, crowd);
  });
  texture(2, gl.NEAREST, () => {
    const { paths, lanes, samples } = calculated;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, lanes, samples, 0, gl.RG, gl.FLOAT, paths);
  });

  // Grains: [distance, angle, length, brightness] seen from afar, [path, start, brightness, duration] up close.
  // The same seed gives the same picture each time.
  let seed = 7;
  const chance = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const far = new Float32Array(4 * GRAINS),
    close = new Float32Array(4 * GRAINS);
  for (let i = 0; i < GRAINS; i++) {
    let n;
    do n = Math.floor(rings.count * chance());
    while (chance() > 1.05 - light[n] / 255);
    far.set([rings.start + n * rings.step, 2 * PI * chance(), chance(), chance() ** 2], 4 * i);
    const lane = Math.floor(calculated.lanes * chance());
    close.set([lane, chance(), chance() ** 2, calculated.times[lane]], 4 * i);
  }
  const buffers = [far, close].map((data) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    return vao;
  });
  const empty = gl.createVertexArray();

  /* ---------- camera ---------- */
  let width = 1,
    height = 1,
    clock = 3, // hours
    zoom = 0, // 0 shows the planet, 1 shows the gap
    target = 0,
    reveal = 0,
    uncovered = false,
    place = 0.66, // where the moon is, as a part of the width of the picture
    moving = !calm.matches,
    visible = true,
    frame = 0,
    last = 0;
  const mix = (a, b, f) => a + (b - a) * f,
    ease = (f) => f * f * f * (f * (6 * f - 15) + 10);
  const narrow = () => width < 1.25 * height;
  const gapAt = () => (narrow() ? 0.5 : 0.31); // height of the gap in the picture, from the top
  const across = () => 480 + 0.6 * min(1600, width); // km along the gap that fit in the picture
  function camera() {
    const f = ease(zoom),
      small = narrow();
    const k0 = (small ? 0.485 * width : min(0.43 * width, 0.8 * height)) / OUTER,
      k1 = ((small ? 0.3 : 0.27) * height) / (wake.outer - wake.inner);
    const centre = small ? [0.5 * width, 0.5 * height] : [0.655 * width, 0.54 * height];
    const k = exp(mix(log(k0), log(k1), f));
    const turn = mix(-0.3, -PI / 2, ease(min(1, zoom * 1.25)));
    const sine = mix(0.3, width / across() / k1, f);
    const start = [centre[0] - R * k0 * cos(0.3), centre[1] + R * k0 * sin(0.3)];
    // The gap is not symmetric about the orbit of the moon, so its middle sits a little lower.
    const end = [0.5 * width, (1 - gapAt()) * height - ((wake.outer + wake.inner) / 2) * k1];
    return { f, k, k1, turn, sine, focus: [mix(start[0], end[0], f), mix(start[1], end[1], f)] };
  }
  const offset = () => -(place - 0.5) * across(); // the orbit runs to the left

  function use({ program, at }, view) {
    gl.useProgram(program);
    gl.uniform2f(at.size, width, height);
    gl.uniform2f(at.focus, ...view.focus);
    gl.uniform2f(at.turn, cos(view.turn), sin(view.turn));
    gl.uniform2f(at.tilt, view.sine, Math.sqrt(1 - view.sine ** 2));
    gl.uniform1f(at.k, view.k);
    gl.uniform1f(at.near, max(0, min(1, log(view.k / 0.15) / log(view.k1 / 0.15))));
    gl.uniform1f(at.moon, offset());
    gl.uniform1i(at.light, 0);
    gl.uniform1i(at.crowd, 1);
    gl.uniform1i(at.paths, 2);
    return at;
  }
  function render() {
    const view = camera();
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    use(scene, view);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const at = use(dust, view);
    gl.uniform1f(at.drift, (2 * PI) / HOURS);
    const amount = narrow() ? 0.45 : 1;
    for (const mode of [0, 1]) {
      if (mode ? zoom < 0.5 : zoom > 0.8) continue;
      gl.uniform1i(at.mode, mode);
      gl.uniform1f(at.clock, clock * (mode ? 3 : 1));
      gl.bindVertexArray(buffers[mode]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, round(GRAINS * amount * (mode ? 0.8 : 1)));
    }
    if (reveal > 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(empty);
      const look = use(daphnis, view);
      gl.uniform1f(look.show, reveal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ---------- the game ---------- */
  const guess = () => 0.04 + 0.92 * (mark.value / 1000); // the mark, as a part of the width
  const miss = () => round(abs(guess() - place) * across());
  function label() {
    const km = round((guess() - 0.5) * across());
    mark.setAttribute('aria-valuetext', `${abs(km)} km ${km < 0 ? 'left' : 'right'} of the middle`);
    hero.style.setProperty('--mark', guess() * 100 + '%');
  }
  function layout() {
    const { k1 } = camera();
    hero.style.setProperty('--gap', gapAt() * 100 + '%');
    hero.style.setProperty('--wide', ((wake.outer - wake.inner) * k1) / height);
    hero.style.setProperty('--from', min(guess(), place) * 100 + '%');
    hero.style.setProperty('--length', abs(guess() - place) * 100 + '%');
    label();
  }
  function tell(title, ...lines) {
    $('scene-title').textContent = title;
    $('narrative').replaceChildren(
      ...lines.map((line) => Object.assign(document.createElement('p'), { textContent: line })),
    );
  }
  function hide(next) {
    uncovered = false;
    reveal = 0;
    hero.classList.remove('found');
    mark.disabled = false;
    if (next) {
      // Somewhere new, and not where the mark is.
      const before = place;
      do place = mix(0.22, 0.8, Math.random());
      while (abs(place - before) < 0.12);
    }
    tell(
      'We have hidden a moon.',
      'It travels inside this gap in Saturn’s rings, 37 km wide. We took it out of the picture. The edges still ripple.',
      'Where is it? Drag the red line.',
    );
    answer.textContent = 'Uncover the moon';
    layout();
    render();
  }
  function uncover() {
    uncovered = true;
    zoom = target;
    arrive();
    mark.disabled = true;
    const km = miss();
    tell(
      km < 15 ? 'You found it.' : `You were ${km} km away.`,
      'This is Daphnis, about 8 km across. Ripples gave it away before anyone had seen it.',
      'Most worlds cannot be uncovered. How would we know that we are right?',
    );
    distance.textContent = km < 15 ? '' : km + ' km';
    answer.textContent = 'Hide it again';
    hero.classList.add('found');
    layout();
    if (!moving) reveal = 1;
    render();
    $('scene-title').focus({ preventScroll: true });
  }
  answer.onclick = () => {
    if (uncovered) {
      hide(true);
      mark.focus({ preventScroll: true });
    } else uncover();
  };
  mark.oninput = () => layout();
  $('start').onclick = () => {
    hero.classList.add('near');
    story.hidden = false;
    mark.hidden = false;
    target = 1;
    resize();
    hide(false);
    travel();
    $('scene-title').focus({ preventScroll: true });
    if (hero.getBoundingClientRect().top < 0) hero.scrollIntoView();
  };
  function exit() {
    hero.classList.remove('near', 'found', 'there');
    story.hidden = mark.hidden = true;
    target = reveal = 0;
    uncovered = false;
    resize();
    travel();
    $('start').focus({ preventScroll: true });
  }
  $('close').onclick = exit;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !story.hidden) exit();
  });

  /* ---------- time ---------- */
  function resize() {
    const sharp = min(2, devicePixelRatio, 2200 / field.clientWidth);
    width = max(1, round(field.clientWidth * sharp));
    height = max(1, round(field.clientHeight * sharp));
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    layout();
    render();
  }
  function arrive() {
    hero.classList.toggle('there', target === 1 && zoom === 1);
  }
  function tick(now) {
    const dt = last ? min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (moving) clock += 0.3 * dt;
    zoom = target > zoom ? min(target, zoom + dt / 5.5) : max(target, zoom - dt / 2.2);
    if (uncovered) reveal = min(1, reveal + dt / 0.9);
    arrive();
    render();
    frame = 0;
    run();
  }
  // Draw while something moves: the grains, the camera, or the moon as it appears.
  function run() {
    const busy = moving || zoom !== target || (uncovered && reveal < 1);
    if (busy && visible && !document.hidden) frame ||= requestAnimationFrame(tick);
    else {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
  }
  function travel() {
    if (calm.matches) zoom = target;
    arrive();
    render();
    run();
  }
  function play(on) {
    moving = on;
    motion.classList.toggle('paused', !on);
    motion.setAttribute('aria-label', on ? 'Pause motion' : 'Play motion');
    run();
  }
  motion.onclick = () => play(!moving);
  calm.addEventListener('change', (e) => e.matches && play(false));
  canvas.addEventListener('webglcontextlost', () => {
    if (!story.hidden) exit();
    hero.classList.remove('live');
    motion.hidden = $('start').hidden = true;
    visible = false;
  });
  document.addEventListener('visibilitychange', run);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !gl.isContextLost();
    run();
  }).observe(hero);
  window.addEventListener('resize', resize);
  resize();
  hero.classList.add('live');
  motion.hidden = $('start').hidden = false;
  play(moving);
})();
