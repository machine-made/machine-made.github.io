/* the black hole of the opening against independent answers. Lengths in units of GM/c^2, zero spin. */
const B=require('../docs/bh.js');const fs=require('fs'),path=require('path'),vm=require('vm');const T=B.tables();
let bad=0;const A=(v,lim,m)=>{const ok=v<lim;console.log(ok?'ok  ':'FAIL',m,v.toExponential(1),'limit',lim);if(!ok)bad++};
// 1 the smallest impact parameter that escapes is sqrt(27). Limit: the RK4 error of a path that circles for 50 rad
let lo=5,hi=5.4;for(let i=0;i<45;i++){const m=(lo+hi)/2;B.path(m,2600,.02,null,4)>0?hi=m:lo=m}A(Math.abs(hi-Math.sqrt(27)),1e-9,'critical impact parameter');
// 2 bending of light against direct quadrature of the exact integral. Limit: the midpoint rule with 2e5 points is good to 1e-10
const K=b=>{let a=0,c=1/3;for(let i=0;i<200;i++){const m=(a+c)/2;1/(b*b)-m*m+2*m**3>0?a=m:c=m}const u0=(a+c)/2;let s=0;const n=200000;for(let i=0;i<n;i++){const x=(i+.5)/n,u=u0*(1-x*x);s+=2*Math.sqrt(u0)/Math.sqrt((u0+u)-2*(u0*u0+u0*u+u*u))}return 2*s/n};
A(Math.max(...[5.2,5.25,5.5,6,8,12,20,30].map(b=>Math.abs(B.path(b,4000,.01,null,4)-K(b)))),1e-8,'bending angle');
// 3 the table the page reads, against the path itself, over the disc. Limit: linear interpolation; 0.2 % of a radius is below one pixel
let e=0,seen=0;const r=(s=>()=>(s=Math.imul(s^s>>>15,2246822519)+1|0,((s^s>>>13)>>>0)/4294967296))(5);for(let i=0;i<4000;i++){const b=B.bOf(.12+.86*r()),n=100+Math.floor(r()*860);let u;B.path(b,n+1,.01,(j,v)=>{if(j==n)u=v},4);if(u>1/26&&u<1/6){seen++;e=Math.max(e,Math.abs(B.u(T,b,n*.01)/u-1))}}A(seen>500?e:Infinity,2e-3,`disc radius read from the table (${seen} points)`);
// 3b every path that escapes has the angle at which it leaves, also next to the critical one; the angle falls as b grows
let miss=0;for(let i=B.NB/2;i<B.NB;i++)if(!(T.E[i]>Math.PI)||(i>B.NB/2&&T.E[i]>=T.E[i-1]))miss++;A(miss,1,'escape angles that are missing or out of order');
for(const i of[262,270,290])A(Math.abs(T.E[i]-K(B.bOf((i+.5)/B.NB))),1e-4,'escape angle next to the critical path'); // the shader needs 1e-3 rad, one pixel
// 4 disc heat: closed form against the conservation law. Limit: central differences with step 1e-5 give about 1e-9
const Om=r=>r**-1.5,En=r=>(1-2/r)/Math.sqrt(1-3/r),L=r=>Math.sqrt(r)/Math.sqrt(1-3/r),d=(f,r)=>(f(r+1e-5)-f(r-1e-5))/2e-5;let m=0;for(const R of[7,9.55,12,20,40]){const n=20000;let s=0;for(let i=0;i<n;i++){const q=6+(R-6)*(i+.5)/n;s+=(En(q)-Om(q)*L(q))*d(L,q)}m=Math.max(m,Math.abs(-d(Om,R)/(En(R)-Om(R)*L(R))**2/R*s*(R-6)/n/(4*Math.PI)/(3/(8*Math.PI)*B.flux(R))-1))}A(m,1e-7,'disc heat');
// 5 a light ray marched in space, without the table, hits the disc point the page draws. Limit: table error seen at a grazing angle
const src=['gl.js','bh.js'].map(f=>fs.readFileSync(path.join(__dirname,'../docs',f),'utf8').replace("'use strict';",'')).join('\n')+fs.readFileSync(path.join(__dirname,'../docs/hero.js'),'utf8').replace("'use strict';",'')+`
;const T0=BH.tables();const eyeU=[23*Math.sin(.3)*Math.cos(.14),23*Math.sin(.14),23*Math.cos(.3)*Math.cos(.14)];
const gl=new Proxy({},{get:(t,k)=>k=='getExtension'?()=>({}):()=>({})});const R={gl,prog:()=>({p:0,u:new Proxy({},{get:()=>0})})};
const H=HEROES.blackhole(R);H.items()[0].run(gl,null,{eye:eyeU,at:[0,0,0],fov:.56},100,100,1);
let W=0;for(const r of[6.2,8,11,15,20])for(let a=0;a<6.28;a+=.4){const q=H.seen(r,a),e=eyeU.map(v=>v*2);let p=e,v=norm(sub(q,eyeU)),C=norm(e),hit=0;
 // locally seen direction to coordinate direction of the path: tan(local)=sqrt(1-2/D)... handled by conserving b
 const D=Math.hypot(...e),sa=Math.hypot(...cross(C,v)),b=sa*D/Math.sqrt(1-2/D),pe=norm(sub(v,C.map(x=>x*dot(v,C))));const u0=1/D,du=Math.sqrt(1/(b*b)-u0*u0+2*u0**3);/* in 3D form x''=-3 h2 x/r^5 with M=1, h=b, |v|inf=1 */
 const vr=-du*b,vt=b/D;v=add(C.map(x=>x*vr),pe,vt);const h2=b*b,ac=x=>{const r=Math.hypot(...x),k=-3*h2/r**5;return x.map(c=>c*k)};
 for(let i=0;i<60000;i++){const h=.0025*Math.hypot(...p),k1=ac(p),p2=add(p,v,h/2),v2=add(v,k1,h/2),k2=ac(p2),p3=add(p,v2,h/2),v3=add(v,k2,h/2),k3=ac(p3),p4=add(p,v3,h),v4=add(v,k3,h),k4=ac(p4);const n=p.map((x,i)=>x+h/6*(v[i]+2*v2[i]+2*v3[i]+v4[i]));v=v.map((x,i)=>x+h/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i]));if(p[1]*n[1]<0){const f=p[1]/(p[1]-n[1]);hit=add(p,sub(n,p),f);break}p=n;if(Math.hypot(...p)<2)break}
 const er=hit?Math.hypot(hit[0]-r*Math.cos(a),hit[2]-r*Math.sin(a)):9;W=Math.max(W,er/r)}
globalThis.miss=W;`;global.window=global;vm.runInThisContext(src);A(globalThis.miss,5e-3,'disc point against a marched ray');
if(bad)process.exit(1);console.log('PASS')
