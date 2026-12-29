(()=>{
const G=id=>document.getElementById(id),N='C C# D D# E F F# G G# A A# B'.split(' ');
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const rnd=a=>a[Math.random()*a.length|0],day=(n=0)=>{const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString('sv')};
const MODES={gam:'🎼 Gam',akor:'🎸 Akor',gecis:'🔁 Geçiş',kulak:'👂 Kulak',mikrofon:'🎤 Mikrofon',metronom:'♩ Metronom'};
const days=load('al.days',{}),weak=load('al.weak',{});
const slot=m=>((days[day()]??={s:0,q:0,r:0}).m??={})[m]??={s:0,q:0,r:0};
let dirty=0;
const PR=window.PR={
 tick(d,m='gam'){slot(m).s+=d;days[day()].s+=d;if((dirty+=d)>3){dirty=0;save('al.days',days)}},
 answer(key,ok,m='akor'){const a=slot(m),t=days[day()];a.q++;t.q++;if(ok){a.r++;t.r++}const w=(weak[key]||0)+(ok?-1:2);if(w>0)weak[key]=Math.min(w,6);else delete weak[key];save('al.days',days);save('al.weak',weak)},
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
function pitch(b,sr){b=b.subarray(0,4096);const lo=sr/700|0,hi=sr/75|0,n=b.length-hi,r=[];let best=0;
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

/* akor modunda sesle kontrol */
let hold=0;
const voice=G('voice');
voice.onclick=async()=>{if(voice.classList.contains('on')){micStop();voice.classList.remove('on');return}
 voice.classList.add('on');if(!await micStart(({level,db,sr})=>{const c=window.APP?.cur();if(c?.kind!=='chord'||c.q!=='bas'){hold=0;return}
  hold=level>.01&&isChord(db,sr,c.name)?hold+1:0;if(hold>5){hold=0;if(window.APP.hit())window.showToast?.('✔ '+c.name+' doğru')}}))voice.classList.remove('on')};
const voiceOff=()=>{if(voice.classList.contains('on'))voice.click()};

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
stat(){let sel='all';
 const val=(i,m,k)=>{const d=days[day(i)];return (m==='all'?d?.[k]:d?.m?.[m]?.[k])||0},sum=(a,b,m,k)=>{let t=0;for(let i=a;i<b;i++)t+=val(i,m,k);return t};
 const cell=(a,b,m)=>{const q=sum(a,b,m,'q');return Math.round(sum(a,b,m,'s')/60)+' dk'+(q?` · %${Math.round(100*sum(a,b,m,'r')/q)}`:'')};
 function draw(){let streak=0;const ok=i=>val(i,'all','s')>=60||val(i,'all','q')>0;for(let i=ok(0)?0:1;ok(i);i++)streak++;
  side.innerHTML='<b>Grafikte göster</b><div class="chips">'+Object.entries({all:'Hepsi',...MODES}).map(([k,v])=>`<button class="${k===sel?'on':''}" data-v="${k}">${v}</button>`).join('')+'</div>';
  const max=Math.max(60,...Array.from({length:14},(_,i)=>val(i,sel,'s')));
  page.innerHTML=`<h3>🔥 ${streak} günlük seri</h3><div class="scroll"><table><tr><th>Mod</th><th>Bugün</th><th>Son 7 gün</th><th>Önceki 7</th><th>Fark</th></tr>${Object.entries(MODES).map(([m,t])=>{const f=Math.round((sum(0,7,m,'s')-sum(7,14,m,'s'))/60);return `<tr><td>${t}</td><td>${cell(0,1,m)}</td><td>${cell(0,7,m)}</td><td>${cell(7,14,m)}</td><td>${f>0?'▲ +':f<0?'▼ ':''}${f} dk</td></tr>`}).join('')}</table></div><p>Son 14 gün</p><div class="prBars">${Array.from({length:14},(_,k)=>13-k).map(i=>`<i title="${day(i)}: ${Math.round(val(i,sel,'s')/60)} dk" style="height:${100*val(i,sel,'s')/max}%"></i>`).join('')}</div><p id="wk"></p>`;
  G('wk').textContent='Zorlandıkların: '+(Object.entries(weak).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k])=>k.replace(/^(mic|kulak):/,'')).join(', ')||'henüz yok')}
 side.onclick=e=>{const v=e.target.dataset.v;if(v){sel=v;draw()}};draw()}
};
const playing=()=>G('play').textContent.includes('Duraklat');
const mark=t=>document.querySelectorAll('#prNav button').forEach(b=>b.classList.toggle('on',b.dataset.pr===t));
function close(){if(!view)return;leave();leave=()=>{};view='';page.hidden=side.hidden=true;side.onclick=null;document.body.classList.remove('pr-open');mark()}
function show(t){if(playing())G('play').click();close();voiceOff();view=t;page.hidden=side.hidden=false;document.body.classList.add('pr-open');views[t]();mark(t)}
document.addEventListener('click',e=>{const t=e.target.closest('[data-pr]');if(t)show(t.dataset.pr);else if(e.target.closest('[data-tab],[data-go]')){close();voiceOff()}},true);
addEventListener('keydown',e=>{if(view&&e.key!=='Escape')e.stopPropagation()},true);
let last=Date.now();setInterval(()=>{const n=Date.now(),d=Math.min(2,(n-last)/1000);last=n;if(document.hidden||playing())return;
 const m=view==='kulak'&&G('end')?'kulak':view==='mikrofon'&&stream?'mikrofon':view==='gecis'&&onBeat?'gecis':met?'metronom':null;if(m)PR.tick(d,m)},1000);
})();
