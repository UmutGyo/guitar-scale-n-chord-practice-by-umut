(async()=>{
const json=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw 0;return r.json()});
let DATA;
try{const [s,c]=await Promise.all([json('gamlar.json'),json('akorlar.json')]);DATA={scales:s,chords:c}}
catch{document.getElementById('capMain').textContent='gamlar.json ve akorlar.json okunamadı. Siteyi GitHub Pages ya da yerel sunucu üzerinden aç.';return}
const N='C C# D D# E F F# G G# A A# B'.split(' '),OP=[4,11,7,2,9,4],G=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const IN='gitarDB:alistirma_akorlar';
const incoming=()=>Object.fromEntries(Object.values(load(IN,{})).map(x=>[x.name,x.data]));
let scales=[...new Map([...DATA.scales,...load('al.scales',[])].map(x=>[x.name,x])).values()],chords={...load('al.chords',DATA.chords),...incoming()};
if(chords['A5 (2)']?.string_states[4]==='X')delete chords['A5 (2)'].dots['4,3'];
const card=(cv,c,name)=>{const k=2;cv.width=412*k;cv.height=480*k;const x=cv.getContext('2d');x.setTransform(k,0,0,k,0,0);const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();chordDraw(x,c,name,{card:css('--sec'),bd:css('--bd'),fg:css('--fg')},false)};
function library(){const q=G('libq').value.trim().toLowerCase();G('libgrid').replaceChildren(...Object.entries(chords).filter(([n])=>n.toLowerCase().includes(q)).map(([n,c])=>{const v=document.createElement('canvas');card(v,c,n);v.tabIndex=0;v.onclick=()=>zoom(n);v.onkeydown=e=>{if(e.key==='Enter')zoom(n)};return v}))}
let zoomed;
function zoom(n){zoomed=n;card(document.getElementById('bigcv'),chords[n],n);const d=document.getElementById('big');if(!d.open)d.showModal()}
function step(k){const q=G('libq').value.trim().toLowerCase(),l=Object.keys(chords).filter(n=>n.toLowerCase().includes(q));zoom(l[(l.indexOf(zoomed)+k+l.length)%l.length])}
const SHAPES={Am:['4,2 2,3 3,3',9,'m'],A:['2,3 3,3 4,3',9,''],Em:['1,3 2,3',4,'m'],E:['1,3 2,3 3,2',4,''],Am7:['2,3 4,2',9,'m7'],A7:['2,3 4,3',9,'7'],E7:['1,3 3,2',4,'7']};
const norm=a=>a.split(' ').sort().join(' ');
function barreList(){const out=[],bad=[];
 for(const [key,c] of Object.entries(chords)){
  if(!c.barres?.some(b=>b.fret===1&&b.from_s===0&&b.to_s===5))continue;
  const sig=norm(Object.keys(c.dots).join(' '));
  for(const [shape,[pat,base,suf]] of Object.entries(SHAPES)){
   if(sig!==norm(pat)||(base===9)!==(c.string_states[0]==='X'))continue;
   const name=N[(base+c.start_fret)%12]+suf;
   if(name===key.split(' (')[0])out.push({kind:'chord',shape,name,fret:c.start_fret,c});else bad.push(key);
  }
 }
 return {out,bad};
}
const def={tab:'gam',types:['Minor Pentatonik'],roots:[...N],mods:['1','2','3','4','5'],shapes:['Am','A','Em','E'],qs:['nedir','bas'],oct:false,diag:true,sec:30,beep:true};
const S=Object.assign(def,load('al.set',{}));
const full=(s,b)=>OP.every((_,i)=>{let n=0;for(let f=b.from;f<=b.to;f++)if(s.data.notes[i+','+f])n++;return n>=2&&n<=3});
function scalePool(){const out=[];
 for(const s of scales){
  const root=s.name.split(' ')[0],type=s.name.slice(root.length+1).replace(' Gam','');
  if(!S.types.includes(type)||!S.roots.includes(root))continue;
  const by={};
  for(const b of s.data.brackets||[]){const m=/Mod\s*(\d+)/.exec(b.label);if(m&&S.mods.includes(m[1])&&full(s,b))(by[m[1]]??=[]).push(b)}
  for(const [m,list] of Object.entries(by)){
   const main=list.find(b=>!b.label.includes('Oktav'))||list[0];
   for(const b of S.oct?list:[main]){
    const o=S.oct?(/\(([+-]1 Oktav)\)/.exec(b.label)?.[0]||''):'';
    out.push({kind:'mode',s,b,title:`${root} ${type.replace('Minor','Minör')} · Mod ${m} ${o}`});
   }
  }
  if(S.diag)for(const d of s.data.diags||[])out.push({kind:'diag',s,cells:d.cells.map(String),title:`${root} ${type.replace('Minor','Minör')} · Diagonal`});
 }
 return out;
}
function chordPool(){return barreList().out.filter(x=>S.shapes.includes(x.shape)).flatMap(x=>S.qs.map(q=>({...x,q,title:q==='nedir'?`${x.fret}. perdeden ${x.shape} tutuşu ile basılan akor nedir?`:`${x.name} akorunu ${x.shape} tutuşuyla bas`})))}
if(![10,15,20,25,30].includes(S.sec))S.sec=30;
const micOn=()=>G('voice').classList.contains('on'),dur=()=>micOn()?30:S.sec,isScale=()=>cur?.kind==='mode'||cur?.kind==='diag',item=()=>cur.kind==='chord'?cur.name:cur.title.trim();
let heard=new Set(),cycled=false;
const fresh=()=>{heard.clear();cycled=false};
const targets=()=>cur.kind==='diag'?cur.cells:Object.keys(cur.s.data.notes).filter(k=>{const f=+k.split(',')[1];return f>=cur.b.from&&f<=cur.b.to});
const flush=()=>{if(cur&&micOn()&&isScale()&&!cycled&&heard.size)window.PR?.add('gam',item(),'e',targets().filter(k=>!heard.has(k)).length)};
let bag=[],cur=null,left=0,run=false,shown=false,last=0,picked=null,opts=[],ac;
const cv=G('fb');
function draw(){
 const chord=cur?.kind==='chord',see=chord&&(shown||picked);
 G('ch').hidden=!see;cv.parentElement.hidden=!cur||chord;
 if(see)card(G('ch'),cur.c,cur.name);
 if(chord)return;
 const dpr=(devicePixelRatio||1)*(window.UIZ||1),w=cv.clientWidth,h=cv.clientHeight;if(!w)return;
 cv.width=w*dpr;cv.height=h*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);
 const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim(),fg=css('--fg')||'#ddd';
 let lo=0,hi=22,dots={};
 if(cur?.kind==='mode'){lo=cur.b.from;hi=cur.b.to;for(const [k,v] of Object.entries(cur.s.data.notes)){const f=+k.split(',')[1];dots[k]={c:v[0],a:f>=lo&&f<=hi?1:.13}}}
 if(cur?.kind==='diag'){cur.cells.forEach((k,i)=>dots[k]={c:cur.s.data.notes[k]?.[0]||'#FF2A2A',a:1,t:i+1});const f=cur.cells.map(k=>+k.split(',')[1]);lo=Math.min(...f);hi=Math.max(...f)}
 let a=0,b=22;if(w<700&&cur&&Object.keys(dots).length){a=Math.max(0,lo-1);b=Math.min(22,Math.max(hi+1,a+6))}
 const L=26,T=20,cw=(w-L-6)/(b-a+1),rh=(h-T-30)/5,X=f=>L+(f-a+.5)*cw,Y=s=>T+s*rh,r=Math.min(cw*.42,rh*.4,15);
 g.textAlign='center';g.textBaseline='middle';g.strokeStyle=fg;
 for(let f=a;f<=b;f++){g.globalAlpha=f===0?.9:.3;g.lineWidth=f===0?5:1.5;g.beginPath();g.moveTo(L+(f-a+1)*cw,Y(0));g.lineTo(L+(f-a+1)*cw,Y(5));g.stroke();
  g.globalAlpha=[3,5,7,9,12,15,17,19,21].includes(f)?1:.45;g.fillStyle=fg;g.font='12px system-ui';g.fillText(f,X(f),h-12)}
 OP.forEach((p,s)=>{g.globalAlpha=.55;g.lineWidth=1+s*.35;g.beginPath();g.moveTo(L,Y(s));g.lineTo(w-6,Y(s));g.stroke();g.globalAlpha=1;g.fillText(s?N[p]:'e',11,Y(s))});
 for(const [k,d] of Object.entries(dots)){const [s,f]=k.split(',').map(Number);if(f<a||f>b)continue;g.globalAlpha=d.a;g.font=`700 ${Math.round(r*.95)}px system-ui`;
  if(d.x){g.fillStyle='#EF4444';g.fillText('✕',X(f),Y(s));continue}
  const off=heard.has(k),col=off?'#6B7280':d.c;if(off)g.globalAlpha=.4;g.fillStyle=col;g.beginPath();g.arc(X(f),Y(s),r,0,7);g.fill();g.fillStyle=col.toUpperCase()==='#FFE600'?'#000':'#fff';g.fillText(d.t??N[(OP[s]+f)%12],X(f),Y(s))}
 g.globalAlpha=1;
}
let count=0,right=0,asked=0,time=0;
const stats=()=>{G('stats').innerHTML=count?[['Soru',count],['Doğru',right+'/'+asked],['Süre',Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')]].map(([k,v])=>`<span><strong>${v}</strong>${k}</span>`).join(''):''};
const ring=()=>G('ring').style.setProperty('--p',cur&&!shown?100*left/dur():0);
function ui(){
 G('home').hidden=!!cur;G('ring').hidden=!cur;G('fb').parentElement.hidden=!cur;stats();
 G('capMain').textContent=cur?cur.title:(count?'Çalışma özeti':'Bugün ne çalışıyoruz?');
 G('clock').textContent=cur?(shown?'Cevap':Math.ceil(left)+' sn'):'';
 ring();
 G('play').textContent=run?'⏸ Duraklat':cur?'▶ Devam':'▶ Başlat';
 G('reveal').hidden=!(cur?.kind==='chord'&&!shown);
 const q=cur?.kind==='chord'&&cur.q==='nedir';
 G('answers').innerHTML=q?opts.map(o=>`<button data-a="${o}" class="${(picked||shown)&&o===cur.name?'ok':o===picked?'no':''}">${o}</button>`).join(''):'';
 G('note').textContent=q&&(picked||shown)?`Cevap: ${cur.name}`+(picked?(picked===cur.name?' · Doğru':' · Yanlış'):''):'';
 draw();
}
function beep(){if(!S.beep)return;try{ac??=new AudioContext();const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=880;v.gain.value=.15;o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.15)}catch{}}
function next(){
 flush();
 const pool=S.tab==='gam'?scalePool():chordPool();
 if(!pool.length){cur=null;run=false;ui();G('note').textContent='Bu seçimlerle soru yok. Soldan en az bir gam/tutuş, ton ve mod seç.';return}
 if(!bag.length)bag=(window.PR?.weigh(pool)??pool).sort(()=>Math.random()-.5);
 cur=bag.pop();count++;left=dur();fresh();window.PR?.add(S.tab,item(),'n');shown=false;picked=null;
 if(cur.q==='nedir'){const suf=SHAPES[cur.shape][2];opts=[cur.name,...N.map(n=>n+suf).filter(n=>n!==cur.name).sort(()=>Math.random()-.5).slice(0,3)].sort(()=>Math.random()-.5)}
 beep();ui();
}
function reveal(){shown=true;left=5;ui()}
setInterval(()=>{const t=performance.now(),d=(t-last)/1000;last=t;if(!run||!cur)return;time+=d;if(!document.hidden)window.PR?.tick(Math.min(d,2),S.tab,item());left-=d;
 if(left<=0){if(cur.kind==='chord'&&!shown)reveal();else next();return}
 if(!shown){G('clock').textContent=Math.ceil(left)+' sn';ring();stats()}},100);
G('play').onclick=()=>{run=!run;if(run&&!cur)next();else ui()};
G('skip').onclick=()=>next();
G('again').onclick=()=>{if(cur){left=dur();shown=false;picked=null;fresh();ui()}};
G('reveal').onclick=reveal;
G('answers').onclick=e=>{const a=e.target.dataset.a;if(a&&!picked&&!shown){picked=a;asked++;if(a===cur.name)right++;window.PR?.answer(cur.name,a===cur.name,'akor');reveal()}};
function panel(){
 const chips=(key,list,labels=list)=>'<div class="chips">'+list.map((v,i)=>`<label class="chk"><input type="checkbox" data-k="${key}" value="${v}" ${S[key].includes(v)?'checked':''}> ${labels[i]}</label>`).join('')+'</div>';
 const tog=(k,t)=>`<label class="chk"><input type="checkbox" data-b="${k}" ${S[k]?'checked':''}> ${t}</label>`;
 G('opts').innerHTML=(S.tab==='gam'?
  '<b>Gam türü</b>'+chips('types',['Minor Pentatonik','Majör Pentatonik','Majör','Minör'],['Minör pentatonik','Majör pentatonik','Majör','Minör'])+'<b>Tonlar</b>'+chips('roots',N)+'<b>Modlar</b>'+chips('mods',['1','2','3','4','5'])+tog('oct','Oktav')+tog('diag','Diagonal')
  :'<b>Bareli tutuşlar</b>'+chips('shapes',Object.keys(SHAPES))+'<b>Soru tipi</b>'+chips('qs',['nedir','bas'],['Akor nedir?','Akoru bas'])+(barreList().bad.length?`<small>Adı notalarıyla uyuşmadığı için sorulmayan: ${barreList().bad.join(', ')}</small>`:''))
  +`<b>Süre (saniye)</b><div class="chips">${[10,15,20,25,30].map(v=>`<button data-sec="${v}" class="${v===S.sec?'on':''}">${v}</button>`).join('')}</div><small>Mikrofon açıkken süre 30 sn olur.</small>`+tog('beep','Geçişte ses çal');
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
}
function reset(){save('al.set',S);bag=[];cur=null;run=false;ui()}
G('opts').onchange=e=>{const t=e.target,{k,b}=t.dataset;
 if(k)S[k]=t.checked?[...S[k],t.value]:S[k].filter(v=>v!==t.value);
 else if(b)S[b]=t.checked;
 reset()};
G('opts').onclick=e=>{const v=+e.target.dataset.sec;if(v){S.sec=v;reset();panel()}};
G('tabs').onclick=e=>{const t=e.target.dataset.tab;if(t){S.tab=t;reset();panel()}};
G('import').onclick=()=>G('file').click();
G('file').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());
 if(Array.isArray(d)&&d.every(x=>x.name&&x.data?.notes)){const m=new Map(scales.map(x=>[x.name,x]));d.forEach(x=>m.set(x.name,x));scales=[...m.values()];save('al.scales',scales)}
 else if(Object.values(d).every(x=>x.string_states&&x.dots)){chords={...chords,...d};save('al.chords',chords)}else throw 0;
 reset();panel();library();window.showToast?.('Dosya yüklendi')}catch{window.showToast?.('Bu dosya gam ya da akor JSON’u değil')}e.target.value=''};
G('restore').onclick=()=>{try{localStorage.removeItem(IN);localStorage.removeItem('al.scales');localStorage.removeItem('al.chords')}catch{}scales=DATA.scales;chords=DATA.chords;reset();panel();library()};
new ResizeObserver(draw).observe(cv);addEventListener('themechange',draw);document.addEventListener('themechange',draw);
G('bLib').onclick=()=>{run=false;ui();G('lib').showModal();library()};
G('bigP').onclick=()=>step(-1);G('bigN').onclick=()=>step(1);
G('big').onclick=e=>{if(e.target===G('big')||e.target.id==='bigX')G('big').close()};
G('big').onkeydown=e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)};
G('libClose').onclick=()=>G('lib').close();G('libq').oninput=library;
addEventListener('storage',e=>{if(e.key===IN){Object.assign(chords,incoming());bag=[];panel();library();window.showToast?.('Akor sitesinden akor geldi')}});
G('finish').onclick=()=>{flush();cur=null;run=false;bag=[];ui()};
G('home').onclick=e=>{const t=e.target.closest('[data-go]')?.dataset.go;if(!t)return;S.tab=t;bag=[];count=right=asked=time=0;panel();run=true;next()};
window.APP={cur:()=>cur,
 micChanged(){fresh();if(cur&&!shown)left=dur();ui()},
 wrong(m){if(!isScale()||targets().some(k=>{const [s,f]=k.split(',').map(Number);return [64,59,55,50,45,40][s]+f===m}))return;window.PR?.add('gam',item(),'x')},
 note(m){if(!isScale()||cycled)return;const all=targets(),hit=all.filter(k=>{const [s,f]=k.split(',').map(Number);return !heard.has(k)&&[64,59,55,50,45,40][s]+f===m});if(!hit.length)return;
  hit.forEach(k=>heard.add(k));window.PR?.add('gam',item(),'h',hit.length);
  if(all.every(k=>heard.has(k))){heard.clear();cycled=true;window.PR?.add('gam',item(),'c');window.showToast?.('✔ Tüm notalar çalındı')}draw()},hit(){if(cur?.kind!=='chord'||cur.q!=='bas'||shown)return false;asked++;right++;window.PR?.answer(cur.name,true,'akor');reveal();return true}};
panel();ui();
})();
