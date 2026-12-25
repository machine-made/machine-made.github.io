/* checks the page in Chromium: motion, pause, layout, the pictures without WebGL. Needs the playwright package.
   AXE=axe.min.js also runs axe-core. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..','docs');
const ty={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'},GL=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
let bad=0;const A=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++};
const s=http.createServer((q,r)=>{let f=path.resolve(D,'.'+path.posix.normalize('/'+decodeURIComponent(q.url.split('?')[0])));if(f!=D&&!f.startsWith(D+path.sep)){r.writeHead(403);return r.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':ty[path.extname(f)]});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1',()=>main().catch(e=>A(0,e.stack)).finally(async()=>{for(const b of open)await b.close().catch(()=>{});s.close();if(bad)process.exit(1);console.log('PASS')}));
const open=[],start=async args=>{const b=await chromium.launch({args});open.push(b);return b};
async function main(){const u=`http://127.0.0.1:${s.address().port}/`;
const watch=(p,n)=>{p.on('pageerror',e=>A(0,`${n}: ${e.message}`));p.on('response',r=>r.status()>399&&A(0,`${n}: ${r.status()} ${r.url()}`));p.on('request',r=>!r.url().startsWith(u)&&!/^(data|blob):/.test(r.url())&&A(0,`${n}: asks another site for ${r.url()}`))};
const over=p=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
const b=await start(GL);
for(const rm of['no-preference','reduce']){const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:rm}),p=await c.newPage();watch(p,rm);await p.goto(u);await p.waitForTimeout(3000);
 /* a 100 by 200 copy; counts RGBA bytes that change by more than 12 of 255, so film grain (at most 5) does not count as motion */
 const diff=()=>p.evaluate(async()=>{const c=document.getElementById('loom'),g=()=>{const k=document.createElement('canvas');k.width=100;k.height=200;const x=k.getContext('2d');x.drawImage(c,0,0,100,200);return x.getImageData(0,0,100,200).data};const a=g();await new Promise(r=>setTimeout(r,1500));const b=g();let m=0;for(let i=0;i<a.length;i++)m+=Math.abs(a[i]-b[i])>12;return m});
 const d1=await diff();await p.click('#stop');await p.waitForTimeout(600);const px=()=>p.evaluate(()=>document.getElementById('loom').toDataURL()),g1=await px(),d2=await diff(),g2=await px();const l=await p.getAttribute('#stop','aria-label');await p.click('#stop');const d3=await diff();
 /* 50 bytes is 0.06 % of the copy: far below the thousands that real motion gives */A(d1>50&&d3>50,`${rm}: the opening moves (${d1}, ${d3})`);A(d2==0&&l=='Play motion',`${rm}: pause stops it (${d2})`);A(g1==g2,`${rm}: pause stops the film grain too`);await c.close()}
{const p=await b.newPage({viewport:{width:1280,height:800}});watch(p,'widths');await p.goto(u);await p.waitForTimeout(2500);
 const pages=await p.$('#demos')?['','#demos']:[''];
 for(const h of pages){await p.evaluate(h=>{location.hash=h||'#home'},h);for(const w of[320,390,561,701,768,1024,1280,1920]){await p.setViewportSize({width:w,height:800});await p.waitForTimeout(250);const o=await over(p);A(o<=0,`${h||'home'} at ${w}: no sideways scroll (${o})`)}
  if(process.env.AXE){await p.setViewportSize({width:1280,height:800});await p.waitForTimeout(400);await p.addScriptTag({content:fs.readFileSync(process.env.AXE,'utf8')});const v=await p.evaluate(()=>axe.run().then(r=>r.violations.map(v=>v.id+' '+v.nodes.length+' '+v.nodes[0].html.slice(0,90))));A(!v.length,`${h||'home'}: axe ${v.join('; ')||'0 violations'}`)}}
 await p.setViewportSize({width:390,height:844});const small=await p.evaluate(()=>{location.hash='#home';return new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('a')].filter(a=>{const b=a.getBoundingClientRect();return b.width&&b.height<43.5/* 44 px, less half a pixel of layout rounding */&&!a.closest('h3,h2')}).map(a=>a.textContent)),400))});A(!small.length,`links are at least 44 px high at 390 (${small})`)}
await b.close();
const n=await start(['--disable-gpu','--disable-3d-apis']),q=await n.newPage({viewport:{width:1280,height:800}});watch(q,'no WebGL');await q.goto(u);await q.waitForTimeout(1500);await q.evaluate(()=>scrollTo(0,9e9));await q.waitForTimeout(500);
const im=await q.evaluate(()=>[document.body.classList.contains('no'),[...document.querySelectorAll('img.o')].filter(i=>i.naturalWidth).length,document.querySelectorAll('.k').length]);A(im[0]&&im[1]==im[2]&&im[1],`without WebGL every card shows its picture (${im[1]} of ${im[2]})`);
/* a scene that fails to start, or is lost later, must also end in pictures */
const z=await start(GL),shown=p=>p.evaluate(()=>document.body.classList.contains('no')&&document.querySelectorAll('.k').length>0&&[...document.querySelectorAll('.k')].every(k=>{const i=k.querySelector('img.o');return i&&i.naturalWidth}));
for(const[m,init]of[
 ['fails to start',()=>{const f=WebGL2RenderingContext.prototype.createVertexArray;let i=0;WebGL2RenderingContext.prototype.createVertexArray=function(){if(++i>1){window.hit=1;throw Error('test: the scene fails')}return f.call(this)}}],
 ['gets no drawing surface',()=>{WebGL2RenderingContext.prototype.checkFramebufferStatus=function(){window.hit=1;return this.FRAMEBUFFER_UNSUPPORTED}}],
 ['is lost while it runs',()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){const g=f.call(this,t,o);if(t=='webgl2'&&g)setTimeout(()=>{window.hit=!document.body.classList.contains('no');g.getExtension('WEBGL_lose_context').loseContext()},2500);return g}}]]){
 const k=await z.newPage();await k.addInitScript(init);await k.goto(u);await k.waitForTimeout(4500);A(await k.evaluate(()=>!!window.hit)&&await shown(k),`a scene that ${m} gives way to the pictures`);await k.close()}
/* pause works before the scene starts; the headline is on the first screen of a phone held sideways */
{const k=await z.newPage({viewport:{width:667,height:375}});watch(k,'sideways');await k.addInitScript(()=>{document.fonts.load=()=>new Promise(()=>{})});await k.goto(u);await k.click('#stop');await k.waitForTimeout(4000);const g=()=>k.evaluate(()=>document.getElementById('loom').toDataURL()),a=await g();await k.waitForTimeout(800);A(a==await g()&&a.length>5000,'a pause before the scene starts holds');
 A(await k.evaluate(()=>{const h=document.querySelector('h1').getBoundingClientRect(),p=document.querySelector('#lead p').getBoundingClientRect();return h.top>=64&&p.bottom<=innerHeight}),'the headline fits on a phone held sideways')}
/* without the project list the page still links to it as text */
{const k=await z.newPage();await k.route('**/site.js',r=>r.abort());await k.goto(u);A(await k.isVisible('#list a[href="llms.txt"]'),'the list as text is linked when a script does not load')}}
