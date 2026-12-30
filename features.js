(()=>{
const G=id=>document.getElementById(id),N='C C# D D# E F F# G G# A A# B'.split(' ');
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const rnd=a=>a[Math.random()*a.length|0],day=(n=0)=>{const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString('sv')};
const MODES={gam:'🎼 Gam',akor:'🎸 Akor',gecis:'🔁 Geçiş',kulak:'👂 Kulak',mikrofon:'🎤 Mikrofon',metronom:'♩ Metronom'};
const days=load('al.days',{}),weak=load('al.weak',{});
const slot=m=>((days[day()]??={s:0,q:0,r:0}).m??={})[m]??={s:0,q:0,r:0};
let dirty=0;
const bucket=(m,it)=>(slot(m).it??={})[it]??={s:0,q:0,r:0,n:0};
const PR=window.PR={
 add(m,it,f,v=1){const b=bucket(m,it);b[f]=(b[f]||0)+v;save('al.days',days)},
 tick(d,m='gam',it){slot(m).s+=d;if(it)bucket(m,it).s+=d;days[day()].s+=d;if((dirty+=d)>3){dirty=0;save('al.days',days)}},
 answer(key,ok,m='akor'){const a=slot(m),t=days[day()];const b=bucket(m,key.replace(/^(mic|kulak):/,''));b.q++;if(ok)b.r++;a.q++;t.q++;if(ok){a.r++;t.r++}const w=(weak[key]||0)+(ok?-1:2);if(w>0)weak[key]=Math.min(w,6);else delete weak[key];save('al.days',days);save('al.weak',weak)},
 weigh:p=>p.flatMap(x=>Array(1+Math.min(weak[x.name]||0,4)).fill(x))
};
addEventListener('pagehide',()=>save('al.days',days));
let ac;const ctx=()=>{ac??=new AudioContext();ac.resume();return ac};
function tone(midi,at=0,len=1,type='triangle',vol=.18){const c=ctx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type=type;o.frequency.value=440*2**((midi-69)/12);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(c.destination);o.start(t);o.stop(t+len)}

/* metronom */
let met=null,onBeat=null;
const bpm=()=>Math.min(260,Math.max(30,+G('bpm').value||80));
function metStop(){clearInterval(met);met=null;G('metGo').classList.remove('on');G('metBeat').textContent=''}
function metStart(){metStop();const c=ctx();let next=c.currentTime+.1,i=0;G('metGo').classList.add('on');
 const id=met=setInterval(()=>{while(next<c.currentTime+.1){const n=i++,wait=next-c.currentTime;tone(n%4?76:88,wait,.06,'square',.12);setTimeout(()=>{if(met!==id)return;G('metBeat').textContent=n%4+1;onBeat?.(n)},wait*1000);next+=60/bpm()}},25)}
G('bpm').value=load('al.bpm',80);G('bpm').onchange=()=>{G('bpm').value=bpm();save('al.bpm',bpm())};
G('metGo').onclick=()=>met?metStop():metStart();
G('met').addEventListener('click',e=>{const d=+e.target.dataset.bpm;if(d){G('bpm').value=bpm()+d;G('bpm').onchange()}});

/* akorlar */
let chords={};
const ready=(async()=>{try{chords={...(load('al.chords',null)??await(await fetch('akorlar.json')).json())}}catch{}})();
const Q={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],'5':[0,7]};
const parse=n=>{const x=/^([A-G]#?)(m7|m|7|5)?(?![\w#])/.exec(n);return x&&{root:N.indexOf(x[1]),q:x[2]||''}};
const drawChord=(cv,k)=>{const x=cv.getContext('2d'),css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();x.clearRect(0,0,412,480);chordDraw(x,chords[k],k,{card:css('--sec'),bd:css('--bd'),fg:css('--fg')},false)};

/* mikrofon */
let stream,an,raf,mid=0;
function micStop(){mid++;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null}
async function micStart(frame){micStop();const id=mid;let s;
 try{s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch{window.showToast?.('Mikrofona erişilemedi');return false}
 if(id!==mid){s.getTracks().forEach(t=>t.stop());return false}
 stream=s;const c=ctx();an=c.createAnalyser();an.fftSize=8192;an.smoothingTimeConstant=.5;c.createMediaStreamSource(s).connect(an);
 const buf=new Float32Array(8192),db=new Float32Array(4096);
 const loop=()=>{if(id!==mid)return;raf=requestAnimationFrame(loop);an.getFloatTimeDomainData(buf);an.getFloatFrequencyData(db);
  const level=Math.sqrt(buf.reduce((a,v)=>a+v*v,0)/buf.length);frame({level,buf,db,sr:c.sampleRate})};loop();return true}
function pitch(b,sr,top=700){b=b.subarray(0,4096);const lo=sr/top|0,hi=sr/75|0,n=b.length-hi,r=[];let best=0;
 for(let l=lo;l<=hi;l++){let a=0,p=0;for(let i=0;i<n;i+=2){a+=b[i]*b[i+l];p+=b[i]*b[i]+b[i+l]*b[i+l]}r[l]=2*a/p;best=Math.max(best,r[l])}
 if(best<.8)return 0;let l=lo+1;while(l<hi&&!(r[l]>.9*best&&r[l]>=r[l-1]&&r[l]>=r[l+1]))l++;
 return l<hi?Math.round(69+12*Math.log2(sr/l/440)):0}
/* akor tanıma: 12 notalık enerji profili ile şablon benzerliği */
function isChord(db,sr,name){const t=parse(name);if(!t)return false;const c=Array(12).fill(0);
 for(let i=1;i<db.length;i++){const f=i*sr/8192;if(f<75||f>1200||db[i]<-75)continue;c[((Math.round(69+12*Math.log2(f/440))%12)+12)%12]+=10**(db[i]/20)}
 const len=Math.hypot(...c);if(!len)return false;
 const score=(r,q)=>Q[q].reduce((a,s)=>a+c[(r+s)%12],0)/len/Math.sqrt(Q[q].length);
 let best=0;for(let r=0;r<12;r++)for(const q in Q)best=Math.max(best,score(r,q));
 const s=score(t.root,t.q);return s>.65&&s>=best-.05}

/* sesle kontrol: akor tanıma + gam notalarını dinleme */
let hold=0,lastQ,prev=0,skip=0;
const voice=G('voice'),changed=()=>window.APP?.micChanged();
voice.onclick=async()=>{if(voice.classList.contains('on')){micStop();voice.classList.remove('on');changed();return}
 voice.classList.add('on');lastQ=null;const ok=await micStart(({level,buf,db,sr})=>{const c=window.APP?.cur(),now=performance.now();if(!c)return;
  if(c!==lastQ){lastQ=c;skip=now+450;hold=0}if(now<skip)return; /* geçiş sesini duyma */
  if(c.kind==='chord'){if(c.q!=='bas')return;hold=level>.01&&isChord(db,sr,c.name)?hold+1:0;if(hold>5){hold=0;if(window.APP.hit())window.showToast?.('✔ '+c.name+' doğru')}return}
  const m=level>.01?pitch(buf,sr,1400):0;hold=m&&m===prev?hold+1:0;prev=m;if(hold===4)window.APP.note(m);if(hold===10)window.APP.wrong(m)});
 if(!ok)voice.classList.remove('on');changed()};
const voiceOff=()=>{if(voice.classList.contains('on'))voice.click()};

/* mikrofon açıkken ekran kapanmasın (akort dahil tüm mikrofon kullanımları) */
const tracks=new Set(),md=navigator.mediaDevices;let lock=null,busy=false;
if(md?.getUserMedia){const gum=md.getUserMedia.bind(md);md.getUserMedia=async c=>{const s=await gum(c);s.getAudioTracks().forEach(t=>tracks.add(t));return s}}
setInterval(async()=>{tracks.forEach(t=>t.readyState==='ended'&&tracks.delete(t));if(busy)return;busy=true;
 try{if(tracks.size&&!document.hidden){if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}else if(lock){await lock.release();lock=null}}catch{}busy=false},1000);

/* sayfalar */
const page=G('prPage'),side=G('prOpts');let view='',leave=()=>{};
const chips=(cls,list,on)=>'<div class="chips">'+list.map(v=>`<button class="${cls}${on?.(v)?' on':''}" data-v="${v}">${v}</button>`).join('')+'</div>';
const score=(r,q)=>`<div class="prStat"><span><b>${r}</b>Doğru</span><span><b>${q-r}</b>Yanlış / atlanan</span><span><b>${q?Math.round(100*r/q):0}%</b>Başarı</span></div>`;
const views={
gecis(){let seq=load('al.seqv',['Am','E','A']),root='A',per=load('al.per',4),on=false;
 const stop=()=>{if(on){on=false;onBeat=null;metStop()}G('go').textContent='▶ Geçişi başlat';G('go').classList.remove('live')};
 const opts=()=>{side.innerHTML='<b>Kök nota</b>'+chips('rt',N,v=>v===root)+'<b>Akora dokun, sıraya eklensin</b>'+chips('add',Object.keys(chords).filter(k=>parse(k)?.root===N.indexOf(root)))+`<b>Akor başına vuruş</b>${chips('per',[1,2,4,8],v=>v===per)}`};
 const list=()=>{G('seq').innerHTML=seq.map((k,i)=>`<button data-i="${i}" title="Çıkar">${k} ✕</button>`).join('')||'<small>Soldan akor seç</small>';save('al.seqv',seq)};
 page.innerHTML='<h3>Akor sırası</h3><div id="seq" class="prRow"></div><div class="prRow"><button id="go" class="big"></button></div><h2 id="beat"></h2><canvas id="prCv" width="412" height="480" hidden></canvas>';
 stop();ready.then(()=>{if(view!=='gecis')return;seq=seq.filter(k=>chords[k]);opts();list()});
 side.onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;if(b.className.startsWith('rt'))root=v;else if(b.className.startsWith('per'))save('al.per',per=+v);else{stop();seq.push(v);list()}opts()};
 G('seq').onclick=e=>{const i=e.target.dataset.i;if(i!==undefined){stop();seq.splice(i,1);list()}};
 G('go').onclick=()=>{if(on)return stop();if(!seq.length)return;on=true;G('go').textContent='⏹ Durdur';G('go').classList.add('live');
  onBeat=n=>{const k=Math.floor(n/per),name=seq[k%seq.length];G('beat').textContent=`${name}  ${n%per+1}/${per}  → ${seq[(k+1)%seq.length]}`;G('prCv').hidden=false;drawChord(G('prCv'),name)};metStart()};
 leave=stop},
kulak(){let type=load('al.ear','Nota'),q=0,r=0,ans=null,play=()=>{},timer,live=false;
 const IV={'Küçük 2':1,'Büyük 2':2,'Küçük 3':3,'Büyük 3':4,'Tam 4':5,'Tam 5':7,'Büyük 6':9,'Oktav':12},CH={'Majör':[0,4,7],'Minör':[0,3,7],'7':[0,4,7,10],'Eksik':[0,3,6]};
 const opts=()=>side.innerHTML='<b>Soru türü</b>'+chips('t',['Nota','Aralık','Akor'],v=>v===type);
 const idle=html=>{live=false;ans=null;clearTimeout(timer);page.innerHTML=html+'<div class="prRow"><button id="go" class="big">▶ Başlat</button></div>';G('go').onclick=start};
 function next(){const all=type==='Nota'?N:Object.keys(type==='Aralık'?IV:CH),a=ans=rnd(all),root=type==='Nota'?60+N.indexOf(a):52+(Math.random()*12|0);
  play=type==='Nota'?()=>tone(root):type==='Aralık'?()=>{tone(root);tone(root+IV[a],.7)}:()=>CH[a].forEach((s,i)=>tone(root+s,i*.05,1.6));
  const o=new Set([a]);while(o.size<4)o.add(rnd(all));
  G('beat').textContent='?';G('ch4').innerHTML=[...o].sort(()=>Math.random()-.5).map(v=>`<button data-v="${v}">${v}</button>`).join('');G('sc').innerHTML=score(r,q);play()}
 function done(v){if(!live||!ans)return;const ok=v===ans;q++;if(ok)r++;PR.answer('kulak:'+ans,ok,'kulak');
  G('beat').textContent=ok?'✔ Doğru':'✘ '+ans;G('ch4').querySelectorAll('button').forEach(b=>{b.disabled=true;if(b.dataset.v===ans)b.className='ok';else if(b.dataset.v===v)b.className='no'});
  G('sc').innerHTML=score(r,q);ans=null;timer=setTimeout(next,ok?900:1900)}
 function start(){live=true;q=r=0;page.innerHTML='<div id="sc"></div><h2 id="beat"></h2><div id="ch4"></div><div class="prRow"><button id="rep">🔊 Tekrar dinle</button><button id="sk">⏭ Atla</button><button id="end">⏹ Bitir</button></div>';
  G('ch4').onclick=e=>{if(e.target.dataset.v)done(e.target.dataset.v)};G('rep').onclick=()=>play();G('sk').onclick=()=>done(null);
  G('end').onclick=()=>idle('<h3>Oturum özeti</h3>'+score(r,q));next()}
 side.onclick=e=>{const v=e.target.dataset.v;if(v){save('al.ear',type=v);opts();idle('<h3>Kulak eğitimi</h3>')}};
 opts();idle('<h3>Kulak eğitimi</h3><p>Sesi dinle, doğru cevabı seç.</p>');leave=()=>{live=false;clearTimeout(timer)}},
mikrofon(){let type=load('al.mictype','Telde nota'),q=0,r=0,T=null,hits=0,wait=0,t0=0;
 const opts=()=>side.innerHTML='<b>Ne çalışacaksın?</b>'+chips('t',['Telde nota','Serbest nota','Akor'],v=>v===type);
 const idle=html=>{micStop();page.innerHTML=html+'<div class="prRow"><button id="go" class="big">🎤 Dinlemeyi başlat</button></div>';G('go').onclick=start};
 function next(){const s=Math.random()*6|0,m=[64,59,55,50,45,40][s]+(Math.random()*12|0);
  if(type==='Akor'){const k=rnd(Object.keys(chords).filter(k=>/^[A-G]#?(m|7)?$/.test(k)));T={chord:k,label:k+' akoru',key:'mic:'+k}}
  else T=type==='Telde nota'?{m,label:`${s+1}. telde ${N[m%12]}`,key:`mic:${s+1}. tel ${N[m%12]}`}:{pc:m%12,label:N[m%12],key:'mic:'+N[m%12]};
  hits=0;t0=performance.now();G('beat').textContent=T.label;G('sc').innerHTML=score(r,q)}
 function done(ok){q++;if(ok)r++;PR.answer(T.key,ok,'mikrofon');G('hint').textContent=ok?`✔ Doğru (${((performance.now()-t0)/1000).toFixed(1)} sn)`:'Atlandı: '+T.label;wait=performance.now()+1200;next()}
 async function start(){await ready;if(view!=='mikrofon')return;q=r=0;
  page.innerHTML='<p class="live-tag">● Mikrofon dinliyor</p><div class="meter"><i id="lvl"></i></div><div id="sc"></div><h2 id="beat"></h2><p id="heard"></p><p id="hint"></p><div class="prRow"><button id="sk">⏭ Atla</button><button id="end">⏹ Bitir</button></div>';
  G('sk').onclick=()=>T&&done(false);G('end').onclick=()=>idle('<h3>Oturum özeti</h3>'+score(r,q));T=null;
  const ok=await micStart(({level,buf,db,sr})=>{G('lvl').style.width=Math.min(100,level*600)+'%';if(!T||performance.now()<wait)return;
   const m=level>.01?pitch(buf,sr):0;G('heard').textContent=m&&!T.chord?'Duyulan: '+N[m%12]+(Math.floor(m/12)-1):'';
   const hit=T.chord?level>.01&&isChord(db,sr,T.chord):m&&(T.m?m===T.m:m%12===T.pc);hits=hit?hits+1:0;if(hits>5)done(true)});
  if(ok)next();else if(view==='mikrofon'&&G('end'))idle('<p>Mikrofon açılamadı.</p>')}
 side.onclick=e=>{const v=e.target.dataset.v;if(v){save('al.mictype',type=v);opts();idle('<h3>Mikrofonla çal</h3>')}};
 opts();idle('<h3>Mikrofonla çal</h3><p>Soldan çalışma türünü seç, başlat ve istenen sesi gitarda çal.</p>');leave=micStop},
stat(){let sel=null,range=7;
 const rec=(i,m)=>{const d=days[day(i)];return m?d?.m?.[m]:d},dates=Object.keys(days).sort();
 const span=dates.length?Math.round((new Date(day())-new Date(dates[0]))/864e5)+1:1;
 const agg=(a,b,m)=>{const o={s:0,q:0,r:0,g:0,best:0};for(let i=a;i<b;i++){const x=rec(i,m);if(!x||!(x.s||x.q))continue;o.s+=x.s;o.q+=x.q;o.r+=x.r;o.g++;o.best=Math.max(o.best,x.s)}return o};
 const tm=s=>s<60?Math.round(s)+' sn':s<3600?Math.round(s/60)+' dk':Math.floor(s/3600)+' sa '+Math.round(s%3600/60)+' dk';
 const pc=o=>o.q?'%'+Math.round(100*o.r/o.q):'–';
 const table=(h,rows)=>`<div class="scroll"><table><tr>${h.map(v=>`<th>${v}</th>`).join('')}</tr>${rows}</table></div>`;
 const tr=(c,a='')=>`<tr ${a}>${c.map(v=>`<td>${v}</td>`).join('')}</tr>`;
 const bars=m=>{const max=Math.max(60,...Array.from({length:14},(_,i)=>rec(i,m)?.s||0));return `<p>Son 14 gün</p><div class="prBars">${Array.from({length:14},(_,k)=>{const i=13-k,s=rec(i,m)?.s||0;return `<i title="${day(i)}: ${tm(s)}" style="height:${100*s/max}%"></i>`}).join('')}</div>`};
 const periods=m=>table(['Dönem','Süre','Aktif gün','Gün ort.','En uzun gün','Soru','Doğru / yanlış','Başarı'],[['Bugün',0,1],['Son 7 gün',0,7],['Önceki 7',7,14],['Son 30 gün',0,30],['Tümü',0,span]].map(([n,a,b])=>{const o=agg(a,b,m);return tr([n,tm(o.s),o.g,tm(o.g?o.s/o.g:0),tm(o.best),o.q,o.r+' / '+(o.q-o.r),pc(o)])}).join(''));
 const items=m=>{const all={};for(let i=0;i<(range||span);i++)for(const [k,v] of Object.entries(rec(i,m)?.it||{})){const o=all[k]??={last:day(i)};for(const f in v)o[f]=(o[f]||0)+v[f]}
  const list=Object.entries(all).sort((a,b)=>(b[1].s-a[1].s)||(b[1].q-a[1].q)),g=m==='gam';
  return '<div class="chips">'+[[7,'7 gün'],[30,'30 gün'],[0,'Tümü']].map(([v,n])=>`<button data-rg="${v}" class="${v===range?'on':''}">${n}</button>`).join('')+'</div>'+(list.length?table(['Çalışılan','Süre',...(g?['Gelme','Duyulan nota','Tam tur']:['Soru','Doğru','Başarı']),'Son'],list.map(([k,o])=>tr([k,o.s?tm(o.s):'–',...(g?[o.n||0,o.h||0,o.c||0]:[o.q||o.n||0,o.r||0,pc(o)]),o.last.slice(5)])).join('')):'<p>Bu dönemde ayrıntı kaydı yok.</p>')};
 const worst=n=>{const all={};for(let i=0;i<(n||span);i++)for(const [k,v] of Object.entries(rec(i,'gam')?.it||{})){const o=all[k]??={h:0,x:0,e:0};for(const f in o)o[f]+=v[f]||0}
  const list=Object.entries(all).filter(([,o])=>o.x+o.e).sort((a,b)=>(b[1].x+b[1].e)-(a[1].x+a[1].e)).slice(0,5);
  return '<h3>En çok hata yaptığın gam ve modlar</h3>'+(list.length?table(['Gam · mod','Yanlış nota','Kaçırılan','Hata oranı'],list.map(([k,o])=>tr([k,o.x,o.e,'%'+Math.round(100*(o.x+o.e)/(o.h+o.x+o.e))])).join('')):'<p>Henüz hata kaydı yok. Gam çalışırken 🎤 Sesle kontrol açıksa burada görünür.</p>')};
 function draw(){let streak=0;const ok=i=>{const x=rec(i);return x&&(x.s>=60||x.q>0)};for(let i=ok(0)?0:1;ok(i);i++)streak++;
  side.innerHTML='<b>Ayrıntı</b><div class="chips">'+[['', 'Genel'],...Object.entries(MODES)].map(([k,v])=>`<button class="${k===(sel||'')?'on':''}" data-m="${k}">${v}</button>`).join('')+'</div>';
  const hard=Object.entries(weak).filter(([k])=>!sel||(sel==='kulak'?k.startsWith('kulak:'):sel==='mikrofon'?k.startsWith('mic:'):sel==='akor'&&!k.includes(':'))).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k])=>k.replace(/^(mic|kulak):/,'')).join(', ');
  page.innerHTML=(sel?`<div class="prRow"><button data-m="">‹ Genel</button></div><h3>${MODES[sel]}</h3>${periods(sel)}${bars(sel)}${items(sel)}${sel==='gam'?worst(range):''}`
   :`<h3>🔥 ${streak} günlük seri</h3><p>Ayrıntı için bir moda dokun.</p>${table(['Mod','Bugün','Son 7 gün','Önceki 7','Fark','Toplam','Başarı'],Object.entries(MODES).map(([m,n])=>{const a=agg(0,7,m),f=Math.round((a.s-agg(7,14,m).s)/60),all=agg(0,span,m);return tr([n+' ›',tm(agg(0,1,m).s),tm(a.s),tm(agg(7,14,m).s),(f>0?'▲ +':f<0?'▼ ':'')+f+' dk',tm(all.s),pc(all)],`data-m="${m}" tabindex="0" style="cursor:pointer"`)}).join(''))}${worst(0)}${periods()}${bars()}`)
   +(hard?`<p>Zorlandıkların: ${hard}</p>`:'')}
 const pick=e=>{const b=e.target.closest('[data-m],[data-rg]');if(!b)return;if(b.dataset.rg!==undefined)range=+b.dataset.rg;else sel=b.dataset.m||null;draw()};
 side.onclick=page.onclick=pick;page.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='TR')pick(e)};draw();leave=()=>{page.onclick=page.onkeydown=null}}
};
const playing=()=>G('play').textContent.includes('Duraklat');
const mark=t=>document.querySelectorAll('#prNav button').forEach(b=>b.classList.toggle('on',b.dataset.pr===t));
function close(){if(!view)return;leave();leave=()=>{};view='';page.hidden=side.hidden=true;side.onclick=null;document.body.classList.remove('pr-open');mark()}
function show(t){if(playing())G('play').click();close();voiceOff();view=t;page.hidden=side.hidden=false;document.body.classList.add('pr-open');views[t]();mark(t)}
document.addEventListener('click',e=>{const t=e.target.closest('[data-pr]');if(t)show(t.dataset.pr);else if(e.target.closest('[data-tab],[data-go]')){close();voiceOff()}},true);
addEventListener('keydown',e=>{if(view&&e.key!=='Escape')e.stopPropagation()},true);
let last=Date.now();setInterval(()=>{const n=Date.now(),d=Math.min(2,(n-last)/1000);last=n;if(document.hidden||playing())return;
 const m=view==='kulak'&&G('end')?'kulak':view==='mikrofon'&&stream?'mikrofon':view==='gecis'&&onBeat?'gecis':met?'metronom':null;if(m)PR.tick(d,m,m==='gecis'?load('al.seqv',[]).join(' → '):m==='metronom'?bpm()+' BPM':'Tür: '+load(m==='kulak'?'al.ear':'al.mictype',m==='kulak'?'Nota':'Telde nota'))},1000);
})();
