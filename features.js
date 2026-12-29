(()=>{
const G=id=>document.getElementById(id),N='C C# D D# E F F# G G# A A# B'.split(' ');
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const rnd=a=>a[Math.random()*a.length|0],day=(n=0)=>{const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString('sv')};
/* ilerleme ve zayıf noktalar */
const days=load('al.days',{}),weak=load('al.weak',{});
const today=()=>days[day()]??={s:0,q:0,r:0};
let dirty=0;
const PR=window.PR={
 tick(d){today().s+=d;if((dirty+=d)>3){dirty=0;save('al.days',days)}},
 answer(key,ok){const t=today();t.q++;if(ok)t.r++;const w=(weak[key]||0)+(ok?-1:2);if(w>0)weak[key]=Math.min(w,6);else delete weak[key];save('al.days',days);save('al.weak',weak)},
 weigh:pool=>pool.flatMap(x=>Array(1+Math.min(weak[x.name]||0,4)).fill(x))
};
addEventListener('pagehide',()=>save('al.days',days));
/* ses */
let ac;const ctx=()=>{ac??=new AudioContext();ac.resume();return ac};
function tone(midi,at=0,len=1,type='triangle',vol=.18){const c=ctx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type=type;o.frequency.value=440*2**((midi-69)/12);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(c.destination);o.start(t);o.stop(t+len)}
/* sayfa ve metronom */
const page=G('prPage'),body=()=>page;
let stream,raf,run=0,view='',met=null,onBeat=null;
function stopPage(){run++;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;if(onBeat){onBeat=null;metStop()}}
const bpm=()=>Math.min(260,Math.max(30,+G('bpm').value||80));
function metStop(){clearInterval(met);met=null;G('metGo').classList.remove('on');G('metBeat').textContent=''}
function metStart(){metStop();const c=ctx();let next=c.currentTime+.1,i=0;G('metGo').classList.add('on');
 const id=met=setInterval(()=>{while(next<c.currentTime+.1){const n=i++,wait=next-c.currentTime;tone(n%4?76:88,wait,.06,'square',.12);setTimeout(()=>{if(met!==id)return;G('metBeat').textContent=n%4+1;onBeat?.(n)},wait*1000);next+=60/bpm()}},25)}
G('bpm').value=load('al.bpm',80);G('bpm').onchange=()=>{G('bpm').value=bpm();save('al.bpm',bpm())};
G('metGo').onclick=()=>met?metStop():metStart();
G('met').addEventListener('click',e=>{const d=+e.target.dataset.bpm;if(d){G('bpm').value=bpm()+d;G('bpm').onchange()}});
let chords={};
const loadChords=async()=>{try{chords={...(load('al.chords',null)??await(await fetch('akorlar.json')).json())}}catch{}};
const find=n=>chords[n]?n:Object.keys(chords).find(k=>k.split(' (')[0]===n);
const views={
prog(){body().innerHTML=`<p>Akorlar <input id="seq" value="${load('al.seq','Am E A').replace(/"/g,'')}"></p><p>Akor başına vuruş <input id="per" type="number" min="1" max="16" value="4"></p>`+'<p>Tempo, üstteki metronomdan ayarlanır.</p>'+'<button id="go">▶ Başlat / Durdur</button><h2 id="beat"></h2><canvas id="prCv" width="412" height="480" hidden></canvas>';
 G('go').onclick=async()=>{if(onBeat){onBeat=null;return metStop()}const id=run;await loadChords();if(id!==run||onBeat)return;
  const seq=G('seq').value.trim().split(/[\s,]+/),bad=seq.filter(n=>!find(n));
  if(bad.length)return G('beat').textContent='Bulunamadı: '+bad.join(', ');
  save('al.seq',seq.join(' '));
  onBeat=n=>{const per=Math.max(1,+G('per').value||4),k=Math.floor(n/per),name=seq[k%seq.length],key=find(name);
   G('beat').textContent=`${name} · ${n%per+1}  (sıradaki: ${seq[(k+1)%seq.length]})`;
   const cv=G('prCv'),x=cv.getContext('2d'),css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();cv.hidden=false;x.clearRect(0,0,412,480);chordDraw(x,chords[key],key,{card:css('--sec'),bd:css('--bd'),fg:css('--fg')},false)};metStart()}},
ear(){body().innerHTML='<p><select id="mode"><option value="nota">Nota</option><option value="aralik">Aralık</option><option value="akor">Akor türü</option></select> <button id="new">Yeni soru</button> <button id="rep">🔊 Tekrar çal</button></p><p id="hint"></p><div class="bar" id="ch4"></div><h2 id="beat"></h2>';
 let ans,play=()=>{},done=true;
 const IV={'Küçük 2':1,'Büyük 2':2,'Küçük 3':3,'Büyük 3':4,'Tam 4':5,'Tam 5':7,'Büyük 6':9,'Oktav':12},CH={'Majör':[0,4,7],'Minör':[0,3,7],'7':[0,4,7,10],'Eksik':[0,3,6]};
 G('new').onclick=()=>{const m=G('mode').value,all=m==='nota'?N:Object.keys(m==='aralik'?IV:CH);
  ans=rnd(all);done=false;const root=m==='nota'?60+N.indexOf(ans):52+(Math.random()*12|0);
  play=m==='nota'?()=>tone(root):m==='aralik'?()=>{tone(root);tone(root+IV[ans],.7)}:()=>CH[ans].forEach((s,i)=>tone(root+s,i*.05,1.6));
  const o=new Set([ans]);while(o.size<4)o.add(rnd(all));
  G('hint').textContent=m==='nota'?'Hangi nota?':'Ne duyuyorsun?';G('beat').textContent='';
  G('ch4').replaceChildren(...[...o].sort(()=>Math.random()-.5).map(v=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>{if(done)return;done=true;PR.answer('kulak:'+v,v===ans);if(v!==ans){PR.answer('kulak:'+ans,false)}G('beat').textContent=v===ans?'✔ Doğru':'✘ Doğrusu: '+ans};return b}));play()};
 G('rep').onclick=()=>play();G('mode').onchange=()=>{done=true;G('ch4').replaceChildren();play=()=>{}}},
mic(){body().innerHTML='<p>Gösterilen notayı gitarda çal. Sessiz bir ortam iyi olur.</p><h2 id="beat"></h2><p id="hint"></p><button id="go">🎤 Başlat / Durdur</button> <button id="skipN">Atla</button>';
 let target,hits=0,wait=0;
 const ask=()=>{const s=Math.random()*6|0,f=Math.random()*12|0,m=[64,59,55,50,45,40][s]+f;target={m,key:`mic:${s+1}. tel ${N[m%12]}`};G('beat').textContent=`${s+1}. telde ${N[m%12]}`;hits=0};
 G('skipN').onclick=()=>{if(stream){PR.answer(target.key,false);ask()}};
 G('go').onclick=async()=>{if(stream)return stopPage();const id=run;
  try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});if(id!==run||stream){s.getTracks().forEach(t=>t.stop());return}stream=s}catch{return G('hint').textContent='Mikrofona erişilemedi.'}
  const c=ctx(),an=c.createAnalyser();an.fftSize=4096;c.createMediaStreamSource(stream).connect(an);const buf=new Float32Array(4096);ask();
  const loop=()=>{if(id!==run)return;raf=requestAnimationFrame(loop);an.getFloatTimeDomainData(buf);
   const m=pitch(buf,c.sampleRate);if(performance.now()<wait)return;
   G('hint').textContent=m?'Duyulan: '+N[m%12]+(Math.floor(m/12)-1):'…';
   hits=m===target.m?hits+1:0;if(hits>6){PR.answer(target.key,true);wait=performance.now()+1200;G('hint').textContent='✔ Doğru!';ask()}};loop()}},
stat(){const sum=(a,b,k)=>{let t=0;for(let i=a;i<b;i++)t+=days[day(i)]?.[k]||0;return t},ok=i=>{const d=days[day(i)];return d&&(d.s>=60||d.q>0)};
 let streak=0;for(let i=ok(0)?0:1;ok(i);i++)streak++;
 const min=s=>Math.round(s/60)+' dk',pct=(a,b)=>{const q=sum(a,b,'q');return q?'%'+Math.round(100*sum(a,b,'r')/q):'–'};
 const row=(t,a,b,c,d)=>{const x=sum(a,b,'s'),y=sum(c,d,'s'),f=Math.round((x-y)/60);return `<tr><td>${t}</td><td>${min(x)} · ${pct(a,b)}</td><td>${min(y)} · ${pct(c,d)}</td><td>${f>0?'▲ +':f<0?'▼ ':''}${f} dk</td></tr>`};
 const max=Math.max(60,...Array.from({length:14},(_,i)=>sum(i,i+1,'s')));
 const bars=Array.from({length:14},(_,k)=>13-k).map(i=>`<i title="${day(i)}: ${min(sum(i,i+1,'s'))}" style="height:${100*sum(i,i+1,'s')/max}%"></i>`).join('');
 const w=Object.entries(weak).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k])=>k.replace(/^(mic|kulak):/,''));
 body().innerHTML=`<h2>🔥 ${streak} günlük seri</h2><table><tr><th></th><th>Şimdi</th><th>Önceki</th><th>Fark</th></tr>${row('Bugün / dün',0,1,1,2)}${row('Son 7 gün / önceki 7',0,7,7,14)}</table><p>Son 14 gün</p><div class="prBars">${bars}</div><p>Zorlandıkların: <span id="wk"></span></p>`;
 G('wk').textContent=w.join(', ')||'henüz yok'}
};
function pitch(b,sr){let e=0;for(const v of b)e+=v*v;if(Math.sqrt(e/b.length)<.01)return 0;
 const lo=sr/700|0,hi=sr/75|0,n=b.length-hi,r=[];let best=0;
 for(let l=lo;l<=hi;l++){let a=0,p=0;for(let i=0;i<n;i+=2){a+=b[i]*b[i+l];p+=b[i]*b[i]+b[i+l]*b[i+l]}r[l]=2*a/p;best=Math.max(best,r[l])}
 if(best<.8)return 0;let l=lo+1;while(l<hi&&!(r[l]>.9*best&&r[l]>=r[l-1]&&r[l]>=r[l+1]))l++;
 return l<hi?Math.round(69+12*Math.log2(sr/l/440)):0}
const playing=()=>G('play').textContent.includes('Duraklat');
function close(){if(!view)return;stopPage();view='';page.hidden=true;document.body.classList.remove('pr-open');document.querySelectorAll('#prNav button').forEach(b=>b.classList.remove('on'))}
function show(t){if(playing())G('play').click();close();view=t;page.hidden=false;document.body.classList.add('pr-open');views[t]();document.querySelectorAll('#prNav button').forEach(b=>b.classList.toggle('on',b.dataset.pr===t))}
document.addEventListener('click',e=>{const t=e.target.closest('[data-pr]');if(t)show(t.dataset.pr);else if(e.target.closest('[data-tab],[data-go]'))close()},true);
addEventListener('keydown',e=>{if(view&&e.key!=='Escape')e.stopPropagation()},true);
let last=Date.now();setInterval(()=>{const n=Date.now();if((met||stream||view==='ear')&&!playing()&&!document.hidden)PR.tick(Math.min(2,(n-last)/1000));last=n},1000);
})();
