/* checks the files of the page: links, pictures, fonts, words. No network, no browser. */
const fs=require('fs'),path=require('path'),vm=require('vm');const D=path.join(__dirname,'..','docs'),rd=f=>fs.readFileSync(path.join(D,f),'utf8');
let bad=0;const A=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}};
const L=JSON.parse(fs.readFileSync(path.join(__dirname,'links.json')));
const box=vm.createContext({});vm.runInContext(rd('site.js')+';this.SITE=SITE',box);const SITE=box.SITE;
const html=rd('index.html'),nf=rd('404.html'),llms=rd('llms.txt'),projects=SITE.groups.flatMap(g=>g[1]);
/* every project: a public repository from links.json, a 3D object, a picture, a line in llms.txt */
const models=rd('models.js');
for(const p of projects){const[n]=p,u=p[5]||SITE.url+n;A(L.links.includes(u),`${u} is not in tests/links.json`);A(new RegExp(`^'?${n}'?\\(g\\)`,'m').test(models),`${n} has no object in models.js`);A(fs.existsSync(path.join(D,'img',n+'.jpg')),`img/${n}.jpg is missing`);A(llms.includes(`[${n}](${u})`),`llms.txt does not list ${n}`)}
A(new Set(projects.map(p=>p[0])).size==projects.length,'a project is listed twice');
/* no address outside links.json, in any text file */
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const text=walk(D).filter(f=>/\.(html|js|txt|svg)$/.test(f)&&!/OFL/.test(f));
for(const f of text){const t=fs.readFileSync(f,'utf8');for(const m of t.matchAll(/https?:\/\/[^\s"'`)<>]+/g))A(L.links.includes(m[0])||L.plain.includes(m[0]),`${path.relative(D,f)}: ${m[0]} is not in tests/links.json`);
 for(const w of L.words)A(!new RegExp(w,'i').test(t),`${path.relative(D,f)}: holds a word that must not be there: ${w}`)}
/* files that the page loads exist, and come from this site */
const SELF='https://machine-made.github.io';
for(const[f,t]of[['index.html',html],['404.html',nf]])for(const m of t.matchAll(/(?:src|href)="([^"#]+)"|url\(["']?([^"')]+)["']?\)/g)){const u=m[1]||m[2];const at=new URL(u,SELF);if(at.origin!=SELF||/^https?:/.test(u)){const tag=(t.slice(0,m.index).match(/<[^<>]*$/)||[''])[0];A(!m[2]&&(/^<a\s/.test(tag)||/^<link\s[^>]*rel="canonical"/.test(tag)),`${f} loads ${u} from another site`);A(L.links.includes(at.href)||L.links.includes(at.href.replace(/\/$/,'')),`${f}: ${at.href} is not in tests/links.json`);continue}/* the address as a browser resolves it, so that ../ cannot reach a file that is not published */const f2=decodeURIComponent(at.pathname);A(fs.existsSync(path.join(D,f2=='/'?'index.html':f2)),`${f}: ${u} is missing`)}
for(const m of html.matchAll(/<img [^>]*>/g))A(/alt="[^"]+"/.test(m[0]),'a picture has no text for screen readers');
for(const f of['title>','name="description"','rel="canonical"','property="og:image"'])A(html.includes(f),`index.html has no ${f}`);
/* the demos live on their own page */
const at=html.indexOf('<div id="demos"'),demos=at<0?'':html.slice(at,html.indexOf('</main>',at)),pages=L.links.filter(u=>/vercel\.app/.test(u));
A(at>0&&pages.length==4&&pages.every(u=>demos.includes(`href="${u}"`)),'the demos page does not link the four demos');A(!/vercel\.app/.test(html.replace(demos,'')),'the home page links a demo outside the demos page');
/* every font ships its licence */
for(const f of fs.readdirSync(path.join(D,'fonts')).filter(f=>/\.woff2$/.test(f)))A(fs.existsSync(path.join(D,'fonts',`mm-${f.slice(0,-6)}-OFL.txt`)),`the font ${f} has no licence file`);
for(const[p,u]of Object.entries(L.redirects||{}))A(rd(p+'/index.html').includes(`content="0; url=${u}"`),`/${p}/ must forward to ${u}`);
/* MM_DENY_FILE: names kept outside this repository, one per line, that no file may hold */
const chars=t=>t.replace(/&#x([0-9a-f]+);?|&#(\d+);?/gi,(m,h,d)=>{const c=h?parseInt(h,16):+d;return c<=0x10ffff?String.fromCodePoint(c):m});
/* as written, and as a reader sees it: markup goes before the characters are decoded, so that text like &#60;b&#62; stays */
const plain=t=>[t,chars(t),chars(t.replace(/<[^>]*>/g,''))].join('\n');
A(plain('<p>&#60;&#98;locked&#62;</p>').includes('<blocked>')&&plain('blo<b>cked</b>').includes('blocked'),'the deny check does not see text as a reader does');
if(process.env.MM_DENY_FILE){const all=[...walk(D).map(f=>[path.relative(D,f),/\.(html|js|txt|svg)$/.test(f)?plain(fs.readFileSync(f,'utf8')):'']),['the text of the cards',JSON.stringify(SITE)]];
 for(const w of fs.readFileSync(process.env.MM_DENY_FILE,'utf8').split('\n').map(w=>w.trim().toLowerCase()).filter(w=>w&&w[0]!='#'))for(const[n,x]of all)A(!(n+'\n'+x).toLowerCase().includes(w),`${n}: holds a name from the deny file`)}
/* a name like abc-rs is a repository: only the ones on the public list may be on the page */
const known=new Set(L.links.map(u=>u.split('/').pop().toLowerCase())),secret=x=>[...(x+'\n'+chars(x.replace(/<[^>]*>/g,' '))).matchAll(/(?<![\w.-])[\w.-]*\w-rs(?![\w-])/gi)].map(m=>m[0]).filter(n=>!known.has(n.toLowerCase()));
for(const x of['9private-rs','PRIVATE-rs','private.minuit2-rs','<p>unlisted&#45;rs</p>'])A(secret(x).length,`the name check misses ${x}`);A(!secret('minuit2-rs, https://github.com/machine-made/osqp-rs.').length,'the name check refuses a public name');
for(const[n,x]of[...text.map(f=>[path.relative(D,f),fs.readFileSync(f,'utf8')]),['the text of the cards',JSON.stringify(SITE)]])for(const m of secret(x))A(false,`${n}: ${m} is not a public project`);
if(bad)process.exit(1);console.log('PASS',projects.length,'projects,',text.length,'text files, every link known, every file present');
