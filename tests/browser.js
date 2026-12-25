/* checks the page in Chromium: motion, pause, layout, the pictures without WebGL. Needs the playwright package.
   AXE=axe.min.js also runs axe-core. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const D=path.join(__dirname,'..','docs');
const ty={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'},GL=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
let bad=0;const A=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++};
const s=http.createServer((q,r)=>{let f=path.join(D,q.url.split('?')[0]);if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':ty[path.extname(f)]});fs.createReadStream(f).pipe(r)}).listen(0,async()=>{const u=`http://localhost:${s.address().port}/`;
const watch=(p,n)=>{p.on('pageerror',e=>A(0,`${n}: ${e.message}`));p.on('response',r=>r.status()>399&&A(0,`${n}: ${r.status()} ${r.url()}`));p.on('request',r=>!r.url().startsWith(u)&&!/^(data|blob):/.test(r.url())&&A(0,`${n}: asks another site for ${r.url()}`))};
const over=p=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
const b=await chromium.launch({args:GL});
for(const rm of['no-preference','reduce']){const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:rm}),p=await c.newPage();watch(p,rm);await p.goto(u);await p.waitForTimeout(3000);
 const diff=()=>p.evaluate(async()=>{const c=document.getElementById('loom'),g=()=>{const k=document.createElement('canvas');k.width=100;k.height=200;const x=k.getContext('2d');x.drawImage(c,0,0,100,200);return x.getImageData(0,0,100,200).data};const a=g();await new Promise(r=>setTimeout(r,1500));const b=g();let m=0;for(let i=0;i<a.length;i++)m+=Math.abs(a[i]-b[i])>12;return m});
 const d1=await diff();await p.click('#stop');await p.waitForTimeout(600);const d2=await diff();const l=await p.getAttribute('#stop','aria-label');await p.click('#stop');const d3=await diff();
 A(d1>50&&d3>50,`${rm}: the opening moves (${d1}, ${d3})`);A(d2==0&&l=='Play motion',`${rm}: pause stops it (${d2})`);await c.close()}
{const p=await b.newPage({viewport:{width:1280,height:800}});watch(p,'widths');await p.goto(u);await p.waitForTimeout(2500);
 const pages=await p.$('#demos')?['','#demos']:[''];
 for(const h of pages){await p.evaluate(h=>{location.hash=h||'#home'},h);for(const w of[320,390,561,701,768,1024,1280,1920]){await p.setViewportSize({width:w,height:800});await p.waitForTimeout(250);const o=await over(p);A(o<=0,`${h||'home'} at ${w}: no sideways scroll (${o})`)}
  if(process.env.AXE){await p.setViewportSize({width:1280,height:800});await p.waitForTimeout(400);await p.addScriptTag({content:fs.readFileSync(process.env.AXE,'utf8')});const v=await p.evaluate(()=>axe.run().then(r=>r.violations.map(v=>v.id+' '+v.nodes.length+' '+v.nodes[0].html.slice(0,90))));A(!v.length,`${h||'home'}: axe ${v.join('; ')||'0 violations'}`)}}
 await p.setViewportSize({width:390,height:844});const small=await p.evaluate(()=>{location.hash='#home';return new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('a')].filter(a=>{const b=a.getBoundingClientRect();return b.width&&b.height<43.5&&!a.closest('h3,h2')}).map(a=>a.textContent)),400))});A(!small.length,`links are at least 44 px high at 390 (${small})`)}
await b.close();
const n=await chromium.launch({args:['--disable-gpu','--disable-3d-apis']}),q=await n.newPage({viewport:{width:1280,height:800}});watch(q,'no WebGL');await q.goto(u);await q.waitForTimeout(1500);await q.evaluate(()=>scrollTo(0,9e9));await q.waitForTimeout(500);
const im=await q.evaluate(()=>[document.body.classList.contains('no'),[...document.querySelectorAll('img.o')].filter(i=>i.naturalWidth).length,document.querySelectorAll('.k').length]);A(im[0]&&im[1]==im[2]&&im[1],`without WebGL every card shows its picture (${im[1]} of ${im[2]})`);await n.close();s.close();if(bad)process.exit(1);console.log('PASS')});
