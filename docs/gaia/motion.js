(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const hero = document.querySelector('.hero');
  const view = $('view'),
    ctx = view.getContext('2d'),
    earth = $('earth');
  const story = $('story'),
    motion = $('motion'),
    slider = $('time'),
    legend = $('legend');
  if (!ctx) return;
  const { sin, cos, PI, max, min, round } = Math;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x) => max(0, min(1, x));
  function ease(x) {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  }
  let moving = !reduced.matches,
    resumeGlobe = moving,
    visible = true,
    frame = 0,
    last = 0;
  let clock = 0,
    position = 0,
    scene = -1,
    valley,
    entryTilt = 0;
  const scenes = [
    [
      0,
      'The living Earth.',
      'Over the Atlantic, winds carry moisture towards the Alps. Imagine following that air for two days.',
      'North Atlantic · Illustration',
    ],
    [
      170,
      'One possible future.',
      'Rain falls over an Alpine valley. The river rises until water spills across its banks.',
      'Swiss Alps · Two days later',
    ],
    [
      390,
      'What did this depend on?',
      'Freeze the forecast here. Which patch of air, two days earlier, mattered most to the height of this river?',
      'Predicted river level',
    ],
    [
      520,
      'The adjoint of Earth.',
      'Start at the river and work backwards through the forecast. The brighter the gold, the more the predicted level responds to a small change in moisture there.',
      'Sensitivity to moisture',
    ],
    [
      790,
      'Two possible futures.',
      'Take 5% of the moisture out of the bright patch. In this model the river was so close to overflowing that the change keeps it inside its banks.',
      'Same winds · Two forecasts',
    ],
  ];

  function project(lon, lat) {
    const [x, y] = atmosphere.project(lon, lat);
    return [500 + 498 * x, 500 + 498 * y];
  }
  const alps = project(7.5, 46.3);
  const trails = [];
  for (let n = 0; n < 1900; n++) {
    const x = Math.random() * 2 - 1,
      y = Math.random() * 2 - 1;
    if (x * x + y * y > 0.995) continue;
    const points = atmosphere.path(...atmosphere.unproject(x, y), 80);
    if (points.length > 32) trails.push({ points, start: Math.random(), speed: 0.08 + Math.random() * 0.13 });
  }
  function air(t) {
    ctx.strokeStyle = '#adf6ff';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    for (const trail of trails) {
      const p = trail.points,
        phase = (trail.start + t * trail.speed) % 1;
      const head = Math.floor(phase * (p.length / 2 - 1)) * 2;
      ctx.globalAlpha = 0.72 * sin(phase * PI);
      ctx.beginPath();
      for (let i = max(0, head - 12); i <= head; i += 2) ctx.lineTo(500 + 498 * p[i], 500 + 498 * p[i + 1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Precompute a ribbon of adjoint weights in projected coordinates.
  const { steps, width, sensitivity, location } = forecast;
  const ribbon = sensitivity.map((row, k) =>
    Array.from(row, (weight, i) => {
      const [x, y] = project(...location(k / steps, i));
      return { x, y, weight };
    }),
  );
  // Keep the time-independent glow off the animation path. Only its
  // leading edge changes as the adjoint moves west in the fourth scene.
  function paintWeights(g, edge, strength) {
    g.strokeStyle = '#ee7114';
    g.lineWidth = 6;
    g.globalCompositeOperation = 'lighter';
    for (let k = steps - 1; k >= Math.floor(edge); k--) {
      const alpha = clamp((k + 1 - edge) / 5);
      for (let i = 0; i < width; i++) {
        const a = ribbon[k][i],
          b = ribbon[k + 1][i];
        const gain = a.weight * alpha;
        if (gain < 0.05) continue;
        g.globalAlpha = strength * gain * gain;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  const glow = document.createElement('canvas');
  glow.width = 1000;
  glow.height = 800;
  const glowCtx = glow.getContext('2d');
  glowCtx.setTransform(2, 0, 0, 2, -340, -200);
  paintWeights(glowCtx, 0, 0.085);

  function trace(progress, t, teaser) {
    const edge = (1 - progress) * steps;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (teaser) ctx.drawImage(glow, 170, 100, 500, 400);
    else paintWeights(ctx, edge, 0.19);
    // Thin streaks follow the same converging air strips as the forecast.
    for (let n = 0; n < 230; n++) {
      const phase = (n * 0.618 + t * 0.17) % 1;
      const k0 = round(steps * (1 - phase));
      if (k0 < edge) continue;
      const start = ((n * 97) % 161) - 80;
      ctx.beginPath();
      for (let k = k0; k <= min(steps, k0 + 10); k++) {
        const index = round(80 + start * 0.978 ** k);
        const a = ribbon[k][index];
        ctx.lineTo(a.x, a.y);
      }
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#ffbe6e';
      ctx.globalAlpha = sensitivity[0][80 + start] * (teaser ? 0.37 : 0.83) * sin(phase * PI);
      ctx.stroke();
    }
    if (!teaser && progress > 0.92) {
      ctx.globalAlpha = ease((progress - 0.92) / 0.08);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffdf8c';
      ctx.beginPath();
      for (const p of ribbon[0]) if (p.weight >= 0.5) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  function marker(x, y, t) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 42);
    halo.addColorStop(0, '#ff69379c');
    halo.addColorStop(1, '#ff4c1800');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 42, y - 42, 84, 84);
    ctx.strokeStyle = '#ff7350';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 14 + 2 * sin(3 * t), 0, 2 * PI);
    ctx.stroke();
    ctx.fillStyle = '#ff6940';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * PI);
    ctx.fill();
  }
  function globe(t, tilt, zoom, back, teaser = false) {
    ctx.save();
    // Roll about the viewing axis, keeping the wind and overlay registered.
    ctx.translate(500, 500);
    ctx.scale(zoom, zoom);
    ctx.rotate(tilt);
    const focus = 1 - 1 / zoom;
    ctx.translate(-500 - focus * (alps[0] - 500), -500 - focus * (alps[1] - 500));
    ctx.drawImage(earth, 0, 0, 1000, 1000);
    if (back > 0 && !teaser) {
      ctx.fillStyle = 'rgba(3,9,16,.48)';
      ctx.beginPath();
      ctx.arc(500, 500, 499, 0, 2 * PI);
      ctx.fill();
    } else air(t);
    if (back > 0) trace(back, t, teaser);
    else if (position < 210) {
      // Follow the same stream eastwards before the valley comes into view.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 1450; j++) {
        const q = (j * 0.6180339) % 1,
          u = (j * 0.7548777) % 1;
        const k = round(steps * clamp(position / 183 - 0.24 * q + 0.06 * sin(j * 37)));
        const i = round(80 + (u - 0.5) * 120 * 0.978 ** k);
        const { x, y } = ribbon[k][i];
        ctx.fillStyle = 'rgba(155,223,255,' + 0.07 * sin(PI * q) * sin(PI * u) + ')';
        ctx.beginPath();
        ctx.arc(x + 2 * sin(j), y + 3 * cos(j), 2 + 5 * q, 0, 2 * PI);
        ctx.fill();
      }
      ctx.restore();
    }
    marker(...alps, t);
    ctx.restore();
  }
  function text(str, x, y, colour) {
    ctx.textAlign = 'center';
    ctx.font = '500 33px Sans, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(str, x, y);
  }
  function flood(strength, storm, t, freeze) {
    const level = forecast.high * (0.73 + 0.27 * strength);
    const [x, y] = valley(ctx, level, t, storm);
    if (freeze > 0) {
      const g = ctx.createRadialGradient(x, y, 24, x, y, 415);
      g.addColorStop(0, 'rgba(5,7,10,0)');
      g.addColorStop(1, 'rgba(5,7,10,' + 0.82 * freeze + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1000, 1000);
      marker(x, y, 0);
    }
  }
  function compare(u) {
    const f = ease(u / 0.78);
    for (let i = 0; i < 2; i++) {
      const x = i ? 753 : 247;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 244, 0, 488, 1000);
      ctx.clip();
      ctx.translate(x - 500, 0);
      valley(ctx, (i ? forecast.low : forecast.high) * (0.73 + 0.27 * f), u * 9, 0.6 * sin(PI * f));
      ctx.restore();
      text(i ? '5% less moisture' : 'Original forecast', x, 90, '#eaf3f6');
      if (f === 1) text(i ? 'Within the banks' : 'Flooded', x, 852, i ? '#99e5ea' : '#ff957c');
    }
  }
  function render() {
    const w = view.width;
    ctx.setTransform(w / 1000, 0, 0, w / 1000, 0, 0);
    ctx.clearRect(0, 0, 1000, 1000);
    if (story.hidden) {
      globe(clock, 0.055 * sin(clock * 0.16), 1, 1, true);
      return;
    }
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, 1000, 1000);
    const p = position;
    // Each transition is a pure function of the scrubber, including pauses.
    if (p < 210) {
      const f = ease((p - 95) / 115);
      globe(clock + p * 0.032, entryTilt * (1 - f), 1 + 4 * f * f, 0);
    }
    if (p >= 170 && p < 565) {
      ctx.save();
      ctx.globalAlpha = ease((p - 170) / 40);
      flood(ease((p - 206) / 168), sin(PI * clamp((p - 175) / 213)), min(390, p) * 0.035, ease((p - 390) / 38));
      ctx.restore();
    }
    if (p >= 520 && p < 790) {
      const z = ease((p - 520) / 76);
      ctx.fillStyle = 'rgba(5,7,10,' + ease((p - 520) / 45) + ')';
      ctx.fillRect(0, 0, 1000, 1000);
      if (p >= 545) {
        globe(p * 0.035, 0, 1.35 + 3 * (1 - z), clamp((p - 570) / 183));
        ctx.fillStyle = 'rgba(5,7,10,' + (1 - ease((p - 545) / 22)) + ')';
        ctx.fillRect(0, 0, 1000, 1000);
      }
    }
    if (p >= 790) compare((p - 790) / 210);
    if (p > 777 && p < 805) {
      ctx.fillStyle = 'rgba(5,7,10,' + ease(p < 790 ? (p - 777) / 13 : (805 - p) / 15) + ')';
      ctx.fillRect(0, 0, 1000, 1000);
    }
  }
  function resize() {
    const w = max(1, min(1600, round(view.clientWidth * min(2, devicePixelRatio))));
    if (view.width !== w || view.height !== w) view.width = view.height = w;
    render();
  }
  function setPosition(value) {
    position = min(1000, max(0, value));
    const selected = scenes.findLastIndex((s) => position >= s[0]);
    slider.value = round(position);
    if (selected !== scene) {
      scene = selected;
      const [, title, copy, caption] = scenes[scene];
      $('chapter').textContent = '0' + (scene + 1) + ' / 05';
      $('scene-title').textContent = title;
      $('narrative').textContent = copy;
      $('prev').disabled = scene === 0;
      $('next').textContent = scene === 4 ? 'Replay ↺' : 'Next →';
      legend.textContent = caption;
    }
    slider.setAttribute('aria-valuetext', scenes[scene][1] + ' ' + round(position / 10) + '%');
    render();
  }
  function tick(now) {
    const dt = last ? min(0.1, (now - last) / 1000) : 0;
    if (!last || dt >= 1 / 30) {
      last = now;
      if (story.hidden) {
        clock += dt;
        render();
      } else {
        setPosition(position + dt * 25);
        if (position === 1000) return play(false);
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function play(on) {
    moving = on;
    cancelAnimationFrame(frame);
    last = 0;
    motion.classList.toggle('paused', !on);
    motion.setAttribute('aria-label', on ? 'Pause motion' : 'Play motion');
    if (on && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  motion.onclick = () => {
    if (!moving && !story.hidden && position === 1000) setPosition(0);
    play(!moving);
  };
  function goTo(index) {
    play(false);
    // Land on the key frame so every chapter also works without motion.
    setPosition([60, 380, 470, 777, 1000][index]);
    $('scene-title').focus({ preventScroll: true });
  }
  $('prev').onclick = () => goTo(scene - 1);
  $('next').onclick = () => {
    if (scene < 4) return goTo(scene + 1);
    setPosition(0);
    play(!reduced.matches);
    $('scene-title').focus({ preventScroll: true });
  };
  slider.oninput = () => {
    play(false);
    setPosition(Number(slider.value));
  };
  $('start').onclick = () => {
    resumeGlobe = moving;
    entryTilt = 0.055 * sin(clock * 0.16);
    if (!valley) valley = makeValley();
    hero.classList.add('tracing');
    story.hidden = legend.hidden = false;
    setPosition(0);
    resize();
    play(resumeGlobe && !reduced.matches);
    $('scene-title').focus({ preventScroll: true });
    if (hero.getBoundingClientRect().top < 0) hero.scrollIntoView();
  };
  function exit() {
    hero.classList.remove('tracing');
    story.hidden = legend.hidden = true;
    resize();
    play(resumeGlobe);
    $('start').focus({ preventScroll: true });
  }
  $('close').onclick = exit;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !story.hidden) exit();
  });
  reduced.addEventListener('change', (e) => {
    if (e.matches) {
      resumeGlobe = false;
      play(false);
    }
  });
  function init() {
    resize();
    hero.classList.add('live');
    motion.hidden = $('start').hidden = false;
    document.addEventListener('visibilitychange', () => play(moving));
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play(moving);
    }).observe(hero);
    window.addEventListener('resize', resize);
    play(moving);
  }
  if (earth.complete && earth.naturalWidth) init();
  else earth.addEventListener('load', init, { once: true });
})();
