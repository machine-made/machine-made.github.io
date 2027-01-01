'use strict';
/* The opening: a black hole. Light paths come from the table in bh.js, so each pixel needs three look-ups, not a march. */
const HEROES = {};
HEROES.blackhole = (R) => {
  const gl = R.gl,
    nov = gl.createVertexArray(),
    T = BH.tables(),
    lin = !!gl.getExtension('OES_texture_float_linear'),
    an = gl.getExtension('EXT_texture_filter_anisotropic');
  const RI = 6,
    RO = 21,
    TP = 5400,
    SPEED = 17; /* inner and outer edge of the disc, peak temperature (K), time: units of M per second */
  const tex = (w, h, IF, F, TY, d, wrap, f) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, IF, w, h, 0, F, TY, d);
    for (const [a, b] of [
      [gl.TEXTURE_MIN_FILTER, f || gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, wrap],
      [gl.TEXTURE_WRAP_T, wrap],
    ])
      gl.texParameteri(gl.TEXTURE_2D, a, b);
    return x;
  };
  const fl = (w, h, d) => tex(w, h, lin ? gl.R32F : gl.R16F, gl.RED, gl.FLOAT, d, gl.CLAMP_TO_EDGE);
  const tU = fl(BH.NB, BH.NP, T.U),
    /* a path that falls in never reaches the sky, so the shader never reads its angle */ E = T.E.map((e) =>
      e < 0 ? T.E[BH.NB / 2] : e,
    );
  const tE = fl(BH.NB, 1, E),
    tC = fl(BH.NB, 1, new Float32Array(BH.NB)),
    phiC = new Float32Array(BH.NB);
  /* temperature by radius, colour by temperature */
  const NT = 512,
    te = new Float32Array(NT),
    fm = BH.flux(9.551);
  for (let i = 0; i < NT; i++) te[i] = (BH.flux(RI + ((RO + 1 - RI) * i) / (NT - 1)) / fm) ** 0.25;
  const tT = fl(NT, 1, te);
  const NK = 256,
    K = new Float32Array(NK * 4),
    y0 = BH.planck(6500)[1];
  for (let i = 0; i < NK; i++) {
    const c = BH.planck(1000 + 15000 * (i / (NK - 1)));
    for (let k = 0; k < 3; k++) K[i * 4 + k] = Math.max(0, c[k] / y0);
    K[i * 4 + 3] = 1;
  }
  const tK = tex(NK, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, K, gl.CLAMP_TO_EDGE);
  const S = 512,
    nz = new Uint8Array(S * S * 2),
    r = rng(7);
  for (let k = 0; k < 2; k++) {
    const f = new Float32Array(S * S);
    let a = 1;
    for (let n = 8; n <= 256; n *= 2) {
      const g = new Float32Array(n * n).map(() => r());
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const X = (x / S) * n,
            Y = (y / S) * n,
            i = X | 0,
            j = Y | 0;
          let u = X - i,
            v = Y - j;
          u = u * u * (3 - 2 * u);
          v = v * v * (3 - 2 * v);
          const I = (i + 1) % n,
            J = ((j + 1) % n) * n,
            q = j * n;
          f[y * S + x] += a * ((g[q + i] * (1 - u) + g[q + I] * u) * (1 - v) + (g[J + i] * (1 - u) + g[J + I] * u) * v);
        }
      a *= 0.62;
    }
    let lo = 9,
      hi = 0;
    for (const v of f) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    for (let i = 0; i < S * S; i++) nz[i * 2 + k] = (255 * (f[i] - lo)) / (hi - lo);
  }
  const tN = tex(S, S, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, nz, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const pg = R.prog(
    `#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(u,0,1);}`,
    `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;in vec2 u;out vec4 o;
uniform sampler2D tU,tE,tC,tT,tK,tN;uniform vec3 eye,X,Y,Z;uniform vec2 f,s,px;uniform float t,gain,dot_;uniform int ns;uniform vec4 spot[3];
const float BC=5.196152422706632,PI=3.14159265359,RI=${RI}.,RO=${RO}.;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/* stars: points on the sky, seen through the bent paths */
vec3 sky(vec3 d,vec3 A,vec3 B,float base){float aa=dot(A,A),bb=dot(B,B),ab=dot(A,B),det=max(aa*bb-ab*ab,1e-20),mag=clamp(base/sqrt(det),0.,5.),big=max(aa,bb);vec3 c=vec3(0);vec3 q=abs(d);float fc;vec2 p;
 if(q.x>q.y&&q.x>q.z){p=d.yz/d.x;fc=d.x>0.?1.:2.;}else if(q.y>q.z){p=d.xz/d.y;fc=d.y>0.?3.:4.;}else{p=d.xy/d.z;fc=d.z>0.?5.:6.;}
 for(int i=0;i<2;i++){float k=i==0?34.:88.;vec2 id=floor(p*k);float a=h1(vec3(id,fc+float(i)*7.));if(a<(i==0?.86:.9))continue;vec2 w=(id+.5+(vec2(h1(vec3(id,fc+20.)),h1(vec3(id,fc+30.)))-.5)*.62)/k;vec3 z=fc<2.5?vec3(1,w.x,w.y):fc<4.5?vec3(w.x,1,w.y):vec3(w.x,w.y,1);z=normalize(z)*(mod(fc,2.)>.5?1.:-1.);vec3 e=z-d;vec2 v=vec2(dot(A,e),dot(B,e));v=vec2(bb*v.x-ab*v.y,aa*v.y-ab*v.x)/det;float m=h1(vec3(id,fc+40.)),fx=(i==0?2.6:1.1)*(.14+m*m*m*m*1.3);float tw=1.+.3*sin(t*(.12+.2*m)+m*90.);
  c+=mix(vec3(1.,.80,.62),vec3(.66,.86,1.),h1(vec3(id,fc+50.)))*fx*tw*mag*exp(-dot(v,v)/(dot_*(1.+m)))*(1.-smoothstep(.3,1.2,sqrt(big)*k));}
 /* a faint band of far light, so the bending shows */
 vec3 n=normalize(vec3(.38,.86,-.34));float y=dot(d,n);float g;vec2 e=vec2(d.x+d.y*.6,d.z-d.y*.4);g=textureLod(tN,e*.42,1.).r*.6+textureLod(tN,e*1.3+.3,1.).g*.4;c+=vec3(.30,.46,.56)*exp(-y*y*9.)*pow(g,3.2)*.26;return c;}
vec3 ray(vec2 q){vec3 d=normalize(X*q.x+Y*q.y-Z);float D=length(eye);vec3 C=eye/D,cr=cross(C,d);float sa=length(cr),ct=sqrt(1.-2./D),b=max(sa*D/ct,1e-4);vec3 e=normalize(d-C*dot(d,C));
 float w=b/BC-1.,x=clamp(.5+.5*sign(w)*pow(abs(w)/(w<0.?.9999:${BH.WM}.),.2),0.,1.),pc=textureLod(tC,vec2(x,.5),0.).r,Ly=-cr.y/sa*b;
 vec3 c=vec3(0);float a=1.;float d0=atan(abs(C.y),-e.y*sign(C.y));
 /* all differences between pixels first, before any branch */
 vec2 QP[3],QX[3],QY[3];vec3 QR[3];
 for(int i=0;i<3;i++){float dl=d0+float(i)*PI,ph=dl+pc,uu=textureLod(tU,vec2(x,(ph/${BH.PM}*${BH.NP - 1}.+.5)/${BH.NP}.),0.).r,r=1./max(uu,.001);vec2 P=(C.xz*cos(dl)+e.xz*sin(dl))*r;QP[i]=P;QX[i]=dFdx(P);QY[i]=dFdy(P);QR[i]=vec3(r,uu,max(fwidth(r),1e-4));}
 float dl=textureLod(tE,vec2(max(x,.501),.5),0.).r-pc;vec3 v=C*cos(dl)+e*sin(dl),vx=dFdx(v),vy=dFdy(v);
 for(int i=0;i<3;i++){float r=QR[i].x,uu=QR[i].y,wr=QR[i].z;vec2 P=QP[i],Px=QX[i],Py=QY[i];
  float cov=smoothstep(RI-wr,RI+wr,r)*(1.-smoothstep(RO*.56,RO,r))*(1.-smoothstep(1.5,7.,wr));if(uu<.04||cov<=0.||r<=3.)continue; /* no circular orbit at r = 3 or less */
  float om=pow(r,-1.5),g=sqrt(1.-3./r)/(ct*(1.-om*Ly)),an=atan(P.y,P.x);
  /* gas pattern: carried round by the true orbital speed; two copies fade in turn, so it never winds up */
  vec2 gx=vec2((P.x*Px.y-P.y*Px.x)/(r*r),dot(P,Px)/r),gy=vec2((P.x*Py.y-P.y*Py.x)/(r*r),dot(P,Py)/r);float n=0.,m=0.;
  for(int j=0;j<2;j++){float L=230.,q0=t/L+float(j)*.5,fr=fract(q0),tt=(fr-.5)*L,k=1.-abs(2.*fr-1.),se=floor(q0)*.37+float(j)*.5;vec2 sc=vec2(.15915,.062),z=vec2(an+om*tt+log(r)*1.5,r);mat2 J=mat2(1.,0.,-1.5*om/r*tt+1.5/r,1.);vec2 jx=J*gx,jy=J*gy;
   vec2 v1=vec2(2.,1.)*sc,v2=vec2(5.,4.2)*sc;float n1=textureGrad(tN,z*v1+vec2(se,se),jx*v1,jy*v1).r,n2=textureGrad(tN,z*v2+vec2(se*1.7,se),jx*v2,jy*v2).g;n+=k*(n1*.62+n2*.5);m+=k*k;}
  n=clamp((n-.56)/sqrt(m)*1.55+.5,0.,1.35);
  /* light lines: bright streaks, one lane per orbit, each lane turning at its own true speed */
  float ln=0.;for(int j=0;j<2;j++){float kl=j==0?1.9:4.3,y=r*kl,id=floor(y),h=h1(vec3(id,float(j)*9.+2.,4.)),h2=h1(vec3(id,float(j)*9.+5.,8.)),nn=2.+floor(h2*2.99),rc=(id+.5)/kl,xx=fract((an+pow(rc,-1.5)*t)*.159155*nn+h*7.),wy=wr*kl,q=(fract(y)-.5)/(.095+wy*.6);
   float len=j==0?3.6:5.5;ln+=step(.34,h)*(.35+h2)*exp(-q*q)*(.13/(.095+wy*.6))*(exp(-xx*len)*smoothstep(0.,.012,xx))*(j==0?1.:.75);}
  float T=textureLod(tT,vec2(((r-RI)/(RO+1.-RI)*511.+.5)/512.,.5),0.).r,hot=0.;
  for(int j=0;j<3;j++){vec4 S=spot[j];float da=mod(an-S.y+PI,2.*PI)-PI;float tail=da>0.?S.z*2.6:S.z;hot+=S.w*exp(-pow((r-S.x)/(S.z*2.1),2.)-pow(da*S.x/(tail*4.),2.));}
  T*=1.+.22*(n-.5)+.26*hot+.20*min(ln,1.5);vec3 K=textureLod(tK,vec2(((T*${TP}.*g-1000.)/15000.*255.+.5)/256.,.5),0.).rgb;
  float em=(.07+.62*n*n+.7*hot+8.5*ln);c+=a*cov*em*K*.95;a*=1.-cov*clamp(.55+.6*n,0.,.97);}
 if(b>BC&&a>.02)c+=a*sky(v,vx,vy,px.x*px.y);
 return c;}
void main(){vec2 q=(u+s)/f;vec3 c=vec3(0);if(ns==1)c=ray(q);else{for(int i=0;i<ns;i++){vec2 j=i==0?vec2(-.125,-.375):i==1?vec2(.375,-.125):i==2?vec2(-.375,.125):vec2(.125,.375);if(ns==2)j=i==0?vec2(.25,.25):vec2(-.25,-.25);vec3 k=ray(q+j*px);c+=k/(1.+max(k.r,max(k.g,k.b))*.35);}c/=float(ns);c/=max(1.-max(c.r,max(c.g,c.b))*.35,.12);}o=vec4(min(c,vec3(24.))*gain,1.);}`,
  );
  let t = 0,
    cam_,
    D_ = 0;
  const SP = [
      { r: 7.4, a: 2.2, s: 0.62, t0: 0, L: 420 },
      { r: 9.6, a: 5.2, s: 0.8, t0: -120, L: 520 },
      { r: 13, a: 0.6, s: 0.95, t0: -60, L: 640 },
    ],
    ran = rng(3);
  const Ds = () => Math.hypot(...cam_.eye) * 2;
  const run = (c, V, cam, w, h, gain) => {
    cam_ = cam;
    const z = norm(sub(cam.eye, cam.at)),
      x = norm(cross([0, 1, 0], z)),
      y = cross(z, x),
      k = 1 / Math.tan(cam.fov / 2),
      u = pg.u,
      D = Ds();
    gl.useProgram(pg.p);
    if (Math.abs(D - D_) > 1e-4) {
      D_ = D;
      const lim = (D / Math.sqrt(1 - 2 / D)) * 0.97;
      for (let i = 0; i < BH.NB; i++) phiC[i] = BH.start(Math.min(lim, BH.bOf((i + 0.5) / BH.NB)), D);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, tC);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BH.NB, 1, gl.RED, gl.FLOAT, phiC);
    }
    [
      ['tU', tU],
      ['tE', tE],
      ['tC', tC],
      ['tT', tT],
      ['tK', tK],
      ['tN', tN],
    ].forEach(([n, q], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, q);
      gl.uniform1i(u[n], i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3f(u.eye, ...cam.eye.map((q) => q * 2));
    gl.uniform3f(u.X, ...x);
    gl.uniform3f(u.Y, ...y);
    gl.uniform3f(u.Z, ...z);
    gl.uniform2f(u.f, (k * h) / w, k);
    gl.uniform2f(u.s, -(cam.sx || 0), -(cam.sy || 0));
    gl.uniform2f(u.px, (2 * w) / h / k / w, 2 / k / h);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.gain, gain);
    gl.uniform1f(u.dot_, 0.55 * Math.max(1, (h / 900) ** 2));
    gl.uniform1i(u.ns, w * h > 2.15e6 || self.ns < 2 ? 1 : 2);
    gl.uniform4fv(
      u['spot[0]'],
      SP.flatMap((q) => [q.r, q.a, q.s, q.k || 0]),
    );
    gl.bindVertexArray(nov);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* where on the sky does the camera see the disc point (r, angle)? Solve for the light path that joins them. */
  const seen = (r, a) => {
    if (!cam_) return [0, 0, 0];
    const e2 = cam_.eye.map((q) => q * 2),
      D = Math.hypot(...e2),
      C = e2.map((q) => q / D),
      P = [Math.cos(a), 0, Math.sin(a)],
      de = Math.acos(dot(C, P)),
      e = norm(add(P, C, -dot(C, P)));
    let lo = 0.01,
      hi = Math.min(38, D * 0.95);
    for (let i = 0; i < 34; i++) {
      const b = (lo + hi) / 2;
      BH.u(T, b, BH.start(b, D) + de) > 1 / r ? (lo = b) : (hi = b);
    }
    const sa = (lo * Math.sqrt(1 - 2 / D)) / D,
      ca = Math.sqrt(1 - sa * sa),
      d = add(
        C.map((q) => -q * ca),
        e,
        sa,
      );
    return add(cam_.eye, d, D / 2);
  };
  const yw = () => Math.atan2(cam_ ? cam_.eye[2] : 1, cam_ ? cam_.eye[0] : 0);
  const step = (dt) => {
    t += dt * SPEED;
    for (const s of SP) {
      s.a -= dt * SPEED * s.r ** -1.5;
      const p = (t - s.t0) / s.L;
      if (p >= 1) {
        s.t0 = t;
        s.a = ran() * 6.28;
        s.k = 0;
      } else s.k = Math.sin(Math.PI * p) ** 2 * (1 + 0.12 * Math.sin(t * 0.35 + s.r));
    }
  };
  const self = {
    ns: 2,
    cap: 3.5e6 /* measured: under 15 ms a frame on a Radeon 610M */,
    step,
    settle() {
      for (let i = 0; i < 300; i++) step(0.04);
    },
    hit() {
      const s = SP[0];
      s.t0 = t - s.L * 0.25;
    },
    items: () => [{ run }],
    spots: SP,
    seen,
    view: {
      yaw: 0.3,
      pit: 0.14,
      pmin: 0.05,
      D: 26.5,
      at: [0, 0, 0],
      sx: 0.27,
      eye2: [1.2, 1.5, 8],
      at2: [0, 0, 0],
      nar: 31,
      sy: 0.27,
      ky: 0.24,
    },
    marks: [
      {
        t: 'Bent light',
        s: 'the back of the disc, seen over the top',
        a: () => seen(11, yw() + Math.PI),
        dx: 190,
        dy: -60,
      },
      {
        t: 'Coming towards us',
        s: 'so its light turns brighter and bluer',
        a: () => seen(12, yw() + 1.45),
        lx: 0.2,
        ly: 0.3,
      },
      {
        t: 'Hot spot',
        s: 'gas at 0.43 of the speed of light',
        a: () => seen(SP[0].r, SP[0].a),
        h: 1,
        k: () => Math.min(1, SP[0].k * 3),
        dx: 230,
        dy: 999,
      },
    ],
  };
  return self;
};
