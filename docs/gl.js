'use strict';
/* Small x-ray renderer: additive shells, lines and points, with glow. No library. */
const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  persp(f, as, n, fa, sx = 0, sy = 0) {
    const t = 1 / Math.tan(f / 2);
    return new Float32Array([
      t / as,
      0,
      0,
      0,
      0,
      t,
      0,
      0,
      -sx,
      -sy,
      (fa + n) / (n - fa),
      -1,
      0,
      0,
      (2 * fa * n) / (n - fa),
      0,
    ]);
  },
  look(e, c) {
    let z = norm(sub(e, c)),
      x = norm(cross([0, 1, 0], z)),
      y = cross(z, x);
    return new Float32Array([
      x[0],
      y[0],
      z[0],
      0,
      x[1],
      y[1],
      z[1],
      0,
      x[2],
      y[2],
      z[2],
      0,
      -dot(x, e),
      -dot(y, e),
      -dot(z, e),
      1,
    ]);
  },
  rotY(a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  },
  rotX(a, p = [0, 0, 0]) {
    const c = Math.cos(a),
      s = Math.sin(a),
      [x, y, z] = p;
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, x, y, z, 1]);
  },
  id: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm = (a) => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* Geometry collector. Vertex = position, normal, a (alpha or point size), hot (0 ice, 1 red). */
class Geo {
  constructor(seed = 1) {
    this.T = [];
    this.L = [];
    this.P = [];
    this.hot = [];
    this.r = rng(seed);
  }
  g() {
    return Math.sqrt(-2 * Math.log(this.r() + 1e-9)) * Math.cos(6.2832 * this.r());
  }
  line(a, b, k = 0.5, h = 0) {
    this.L.push(...a, 0, 0, 1, k, h, ...b, 0, 0, 1, k, h);
    return this;
  }
  path(p, k = 0.5, h = 0, close) {
    if (h) this.hot.push(p);
    for (let i = 1; i < p.length; i++) this.line(p[i - 1], p[i], k, h);
    if (close) this.line(p[p.length - 1], p[0], k, h);
    return this;
  }
  pt(a, s = 1, h = 0) {
    this.P.push(...a, 0, 0, 1, s, h);
    return this;
  }
  tri(a, b, c, k = 1, h = 0, n) {
    n = n || Array(3).fill(norm(cross(sub(b, a), sub(c, a))));
    this.T.push(...a, ...n[0], k, h, ...b, ...n[1], k, h, ...c, ...n[2], k, h);
    return this;
  }
  quad(a, b, c, d, k = 1, h = 0) {
    return this.tri(a, b, c, k, h).tri(a, c, d, k, h);
  }
  box(c, s, k = 0.5, h = 0, dust = 0) {
    const [x, y, z] = c,
      [X, Y, Z] = s.map((v) => v / 2),
      v = [];
    for (let i = 0; i < 8; i++) v.push([x + (i & 1 ? X : -X), y + (i & 2 ? Y : -Y), z + (i & 4 ? Z : -Z)]);
    for (const f of [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 3, 7, 5],
    ])
      this.quad(...f.map((i) => v[i]), k, h);
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ])
      this.line(v[a], v[b], k, h);
    for (let i = 0; i < dust; i++) {
      const q = [this.r() - 0.5, this.r() - 0.5, this.r() - 0.5],
        m = i % 3;
      q[m] = Math.sign(q[m]) * 0.5;
      this.pt([x + q[0] * s[0], y + q[1] * s[1], z + q[2] * s[2]], 0.5 + this.r() * 0.6, h);
    }
    return this;
  }
  /* surface of revolution; prof = [[radius, along]...], ax = 0,1,2 */
  lathe(c, prof, ax = 1, seg = 40, k = 1, h = 0, rings = 1) {
    const at = (r, u, t) => {
      const p = [r * Math.cos(t), r * Math.sin(t)],
        o = [0, 0, 0];
      o[ax] = u;
      o[(ax + 1) % 3] = p[0];
      o[(ax + 2) % 3] = p[1];
      return add(c, o);
    };
    const nr = (i, t) => {
      const a = prof[Math.max(0, i - 1)],
        b = prof[Math.min(prof.length - 1, i + 1)],
        dr = b[0] - a[0],
        du = b[1] - a[1],
        l = Math.hypot(dr, du) || 1,
        o = [0, 0, 0];
      o[ax] = -dr / l;
      o[(ax + 1) % 3] = (du / l) * Math.cos(t);
      o[(ax + 2) % 3] = (du / l) * Math.sin(t);
      return o;
    };
    for (let i = 0; i < prof.length; i++)
      for (let j = 0; j < seg; j++) {
        const t = (j / seg) * 6.28319,
          u = ((j + 1) / seg) * 6.28319,
          [r, a] = prof[i];
        if (rings && i % rings == 0) this.line(at(r, a, t), at(r, a, u), 0.35 * k, h);
        if (i) {
          const [r0, a0] = prof[i - 1],
            A = at(r0, a0, t),
            B = at(r0, a0, u),
            C = at(r, a, u),
            D = at(r, a, t),
            n = [nr(i - 1, t), nr(i - 1, u), nr(i, u), nr(i, t)];
          this.tri(A, B, C, k, h, [n[0], n[1], n[2]]).tri(A, C, D, k, h, [n[0], n[2], n[3]]);
        }
      }
    return this;
  }
  ring(c, r, ax = 1, seg = 64, k = 0.5, h = 0, from = 0, to = 1) {
    const p = [];
    for (let j = 0; j <= seg; j++) {
      const t = (from + ((to - from) * j) / seg) * 6.28319,
        o = [0, 0, 0];
      o[(ax + 1) % 3] = r * Math.cos(t);
      o[(ax + 2) % 3] = r * Math.sin(t);
      p.push(add(c, o));
    }
    return this.path(p, k, h);
  }
}

const VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in float a;layout(location=3)in float h;
uniform mat4 V,M;uniform vec3 eye;uniform float px;uniform int mode;out vec3 N,W,O;out float A,H;
void main(){vec4 w=M*vec4(p,1.);W=w.xyz;O=p;N=mode==3?n:mat3(M)*n;A=a;H=h;gl_Position=V*w;gl_PointSize=mode==2?clamp(a*px/gl_Position.w,1.,60.):1.;}`;
const FS = `#version 300 es
precision highp float;precision highp int;in vec3 N,W,O;in float A,H;uniform vec3 eye;uniform int mode;uniform float gain,scan,head,contour,t;uniform vec2 fog,cloth;uniform sampler2D tex;out vec4 o;
const vec3 ICE=vec3(.60,.83,.92),DEEP=vec3(.16,.33,.42),RED=vec3(1.,.20,.10);
void main(){float d=distance(eye,W),f=1.-.8*smoothstep(fog.x,fog.y,d);vec3 c;float k;
 if(mode==0){vec3 v=normalize(eye-W);float q=1.-abs(dot(normalize(N),v));float y=O.y*contour,e=fwidth(y);float l=(1.-smoothstep(0.,1.4*e+.05,abs(fract(y)-.5)))*(1.-smoothstep(.35,.8,e));
  k=(.035+.55*pow(q,2.6)+.13*l)*A;c=mix(DEEP,ICE,clamp(q*1.1+.2*l,0.,1.));}
 else if(mode==1){k=A;c=mix(DEEP,ICE,clamp(A*1.6,0.,1.));}
 else if(mode==2){vec2 g=gl_PointCoord-.5;k=1.-smoothstep(.12,.5,length(g));c=ICE;k*=.75;}
 else{float col=N.x*cloth.x,row=head-N.y;vec2 s=texture(tex,vec2(N.x,row/cloth.y)).rg;float fd=1.-smoothstep(.28,.7,max(fwidth(col),fwidth(row)));
  float wf=mix(.72,1.-pow(abs(fract(row)*2.-1.),2.),fd),wp=mix(.5,1.-pow(abs(fract(col)*2.-1.),2.),fd);
  k=mix(.12*wp+.03,1.15*wf,s.r);c=mix(mix(DEEP,ICE,.35+.65*s.r),RED*1.25,s.g);k*=(1.-smoothstep(125.,182.,N.y))*A;}
 float b=exp(-pow((W.y-scan)*7.,2.));k*=gain*(1.+1.8*b);c=mix(c,RED,H);
 /* signs of life: a pulse runs along the red parts, single points glimmer */
 if(t>0.){float w=fract(dot(O,vec3(.42,.55,.31))-t*.34);k*=1.+H*(1.5*exp(-pow((w-.5)*9.,2.))-.18);if(mode==2)k*=1.+.55*sin(t*1.7+dot(O,vec3(91.,47.,63.)));}
 o=vec4(c*k*f*(1.+H*.5),1.);}`;
const QV = `#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,0,1);}`;
const BL = `#version 300 es
precision highp float;in vec2 u;uniform sampler2D t;uniform vec2 d;uniform vec2 s;out vec4 o;void main(){vec2 q=u*s;vec3 c=texture(t,q).rgb*.227;c+=(texture(t,q+d*1.385).rgb+texture(t,q-d*1.385).rgb)*.316;c+=(texture(t,q+d*3.231).rgb+texture(t,q-d*3.231).rgb)*.0703;o=vec4(c,1);}`;
const CO = `#version 300 es
precision highp float;in vec2 u;uniform sampler2D t,b,b2;uniform float sd;out vec4 o;float r(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2))+sd)*43758.5);}
void main(){vec3 c=texture(t,u).rgb+texture(b,u).rgb*.55+texture(b2,u).rgb*.5;c=1.-exp(-c*1.35);c+=(r(gl_FragCoord.xy)-.5)*.018;o=vec4(vec3(.018,.028,.034)+c,1);}`;

function makeRenderer() {
  const cv = document.createElement('canvas'),
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const hf = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'),
    IF = hf ? gl.RGBA16F : gl.RGBA8,
    TY = hf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const a = gl.getActiveUniform(p, i).name;
      u[a] = gl.getUniformLocation(p, a);
    }
    return { p, u };
  };
  const can = [IF, gl.DEPTH_COMPONENT24].map((f) => [
      ...(gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || []),
    ]),
    samples = (n) => Math.max(0, ...can[0].filter((c) => c <= n && can[1].includes(c))),
    max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const S = prog(VS, FS),
    B = prog(QV, BL),
    C = prog(QV, CO),
    empty = gl.createVertexArray();
  const buf = (data, dyn) => {
    const vao = gl.createVertexArray(),
      b = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const d = data instanceof Float32Array ? data : new Float32Array(data);
    gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [
      [3, 0],
      [3, 12],
      [1, 24],
      [1, 28],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o);
    });
    gl.bindVertexArray(null);
    return { vao, b, n: d.length / 8 };
  };
  const mesh = (g) => ({ T: g.T.length && buf(g.T), L: g.L.length && buf(g.L), P: g.P.length && buf(g.P) });
  const update = (m, arr, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr, 0, n);
    m.n = n / 8;
  };
  const tex = (w, h, t, f) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, IF, w, h, 0, gl.RGBA, TY, null);
    for (const [a, b] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, a, b);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    return { x, fb, w, h };
  };
  const sets = new Map(),
    drop = (s) => {
      for (const k of ['r', 'a', 'b', 'c', 'd']) (gl.deleteTexture(s[k].x), gl.deleteFramebuffer(s[k].fb));
      gl.deleteRenderbuffer(s.rb);
      if (s.z) gl.deleteRenderbuffer(s.z);
      gl.deleteFramebuffer(s.ms);
    };
  const target = (w, h, deep, ns = 4) => {
    const k = w + 'x' + h + (deep ? 'd' : '') + ns;
    if (sets.has(k)) {
      const s = sets.get(k);
      sets.delete(k);
      sets.set(k, s);
      return s;
    }
    if (sets.size > 3) {
      const [k0, s0] = sets.entries().next().value;
      drop(s0);
      sets.delete(k0);
    }
    const ms = gl.createFramebuffer(),
      rb = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples(ns), IF, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    let z = null;
    if (deep) {
      z = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, z);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples(ns), gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    }
    const q = (n) => [Math.max(2, w >> n), Math.max(2, h >> n)],
      s = { ms, rb, z, r: tex(w, h), a: tex(...q(2)), b: tex(...q(2)), c: tex(...q(4)), d: tex(...q(4)) };
    for (const f of [ms, s.r.fb, s.a.fb, s.c.fb]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE) {
        drop(s);
        throw Error(`no ${w} by ${h} drawing surface on this device`);
      }
    }
    sets.set(k, s);
    return s;
  };
  const pass = (P, dst, srcs, set) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst ? dst.w : set.w, dst ? dst.h : set.h);
    gl.useProgram(P.p);
    srcs.forEach(([n, x], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.uniform1i(P.u[n], i);
    });
    if (set.d) gl.uniform2f(P.u.d, ...set.d);
    if (P.u.s) gl.uniform2f(P.u.s, 1, 1);
    if (P.u.sd) gl.uniform1f(P.u.sd, set.sd || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* items: [{m:mesh, M:matrix, gain}] ; result is copied to a 2D canvas */
  const draw = (items, cam, ctx, w, h, o = {}) => {
    if (cv.width < w) cv.width = w;
    if (cv.height < h) cv.height = h;
    const deep = items.some((i) => i.deep),
      s = target(w, h, deep, o.ns),
      V = M4.mul(M4.persp(cam.fov, w / h, 0.1, 80, cam.sx || 0, cam.sy || 0), M4.look(cam.eye, cam.at));
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.ms);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | (deep ? gl.DEPTH_BUFFER_BIT : 0));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(S.p);
    const u = S.u;
    gl.uniformMatrix4fv(u.V, false, V);
    gl.uniform3f(u.eye, ...cam.eye);
    gl.uniform1f(u.px, h * 0.014 * (o.pt || 1) * cam.dist);
    gl.uniform1f(u.scan, o.scan ?? -99);
    gl.uniform2f(u.fog, cam.dist * 0.75, cam.dist * 1.6);
    gl.uniform1f(u.contour, o.contour || 12);
    gl.uniform1i(u.tex, 0);
    gl.uniform1f(u.t, o.t || 0);
    for (const it of items) {
      if (it.run) {
        it.run(gl, V, cam, w, h, o.gain || 1);
        gl.useProgram(S.p);
        continue;
      }
      gl.uniformMatrix4fv(u.M, false, it.M || M4.id);
      gl.uniform1f(u.gain, (it.gain ?? 1) * (o.gain || 1));
      for (const [k, md, pr] of [
        ['T', 0, gl.TRIANGLES],
        ['L', 1, gl.LINES],
        ['P', 2, gl.POINTS],
        ['C', 3, gl.TRIANGLES],
      ]) {
        const b = it.m[k];
        if (!b || !b.n) continue;
        if (md == 3) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, it.tex);
          gl.uniform1f(u.head, it.head);
          gl.uniform2f(u.cloth, it.cols, it.rows);
        }
        gl.uniform1i(u.mode, md);
        gl.bindVertexArray(b.vao);
        gl.drawArrays(pr, 0, b.n);
      }
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.r.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(empty);
    pass(B, s.a, [['t', s.r.x]], { d: [2 / w, 2 / h] });
    pass(B, s.b, [['t', s.a.x]], { d: [1 / s.a.w, 0] });
    pass(B, s.a, [['t', s.b.x]], { d: [0, 1 / s.a.h] });
    pass(B, s.c, [['t', s.a.x]], { d: [1 / s.a.w, 1 / s.a.h] });
    pass(B, s.d, [['t', s.c.x]], { d: [1.4 / s.c.w, 0] });
    pass(B, s.c, [['t', s.d.x]], { d: [0, 1.4 / s.c.h] });
    pass(
      C,
      null,
      [
        ['t', s.r.x],
        ['b', s.a.x],
        ['b2', s.c.x],
      ],
      { w, h, sd: o.sd },
    );
    ctx.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h);
    return V;
  };
  return { gl, cv, max, samples, prog, mesh, buf, update, draw };
}
const project = (V, p, w, h) => {
  const x = V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12],
    y = V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13],
    k = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15];
  return [((x / k) * 0.5 + 0.5) * w, (0.5 - (y / k) * 0.5) * h];
};
