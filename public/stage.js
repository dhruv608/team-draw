/* Draw screen. Moved from the single-file version; the draw itself (who goes to which team, the leaders)
   is decided on the server, so the hidden balancing data never reaches this page. Progress is saved to the
   server after every pick, so a refresh or another device carries on from the same place. */
(()=>{
const D=JSON.parse(document.getElementById('draw-data').textContent);
const COLORS=['#ff6b5e','#ff9f43','#ffd400','#7bd88f','#2ec4b6','#4da3ff','#8c9bff','#c084fc','#ff7eb6','#d4d4d4'];
const color=i=>COLORS[i]||`hsl(${(i*47)%360} 80% 65%)`;
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ABORT=Symbol('abort');

let names=[],absent=[],teamCount=D.teamCount,plan=[],idx=0,teams=[],busy=false,running=false,skip=false,gen=0,sound=true,leaders=[],leaderState=0,speedVal=1;

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// read live on every step, so changing speed mid-draw takes effect right away
const speed=()=>speedVal*(reduce?.3:1);

/* server calls */
async function api(action,body={}){
  const res=await fetch(`/api/draws/${D.slug}/${action}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json().catch(()=>({}));
  if(res.status===401){location.href='/login?next='+encodeURIComponent(location.pathname);throw new Error('Not logged in')}
  if(!res.ok)throw new Error(data.error||'Something went wrong');
  return data;
}
// saves are queued so they reach the server in order; a failed save is retried with the next one
let saving=Promise.resolve(),saveFailed=false;
function saveState(){
  const body={idx,leadersShown:leaderState===2?teamCount:leadersShown()};
  saving=saving.then(()=>api('progress',body)).then(()=>{if(saveFailed){saveFailed=false;toast('Saved again')}},()=>{if(!saveFailed){saveFailed=true;toast('Not saved. Check the internet')}});
}
const leadersShown=()=>{let n=0;while(n<teamCount&&(leaders[n]||!teams[n]||!teams[n].members.length))n++;return leaders.some(Boolean)?n:0};
function applyView(v){names=v.names;absent=v.absent;plan=v.plan;teamCount=v.teamCount}

function updateSub(){
  const per=Math.floor(names.length/teamCount),extra=names.length%teamCount;
  $('sub').textContent=`${names.length} students · ${teamCount} teams · ${extra?per+'–'+(per+1):per} per team · fully random`;
  $('total').textContent=names.length;
}
function render(){
  updateSub();
  const box=$('teams');box.innerHTML='';teams=[];
  for(let t=0;t<teamCount;t++){
    const el=document.createElement('div');el.className='team';el.style.setProperty('--c',color(t));
    el.innerHTML=`<div class="th"><span class="tn">Team ${t+1}</span><span class="tc">0</span></div><ul></ul>`;
    box.appendChild(el);teams.push({el,list:el.querySelector('ul'),count:el.querySelector('.tc'),members:[]});
  }
  const chips=$('chips');chips.innerHTML='';
  names.forEach(n=>chips.appendChild(makeChip(n)));
  renderAbsent();updateProgress();
}
function makeChip(n){
  const c=document.createElement('span');c.className='chip';c.dataset.name=n;c.append(n);
  const x=document.createElement('button');x.type='button';x.className='x';x.textContent='×';
  x.setAttribute('aria-label','Remove '+n);x.title='Remove '+n;x.onclick=()=>removeStudent(c);
  c.appendChild(x);return c;
}
// batch students left out of this draw, each with a button to bring them back
function renderAbsent(){
  const box=$('absent');box.innerHTML='';box.hidden=!absent.length;
  if(!absent.length)return;
  const h=document.createElement('span');h.textContent='Removed:';box.appendChild(h);
  absent.forEach(n=>{
    const c=document.createElement('span');c.className='chip out';c.append(n);
    const b=document.createElement('button');b.type='button';b.className='back';b.textContent='↺ Add back';
    b.setAttribute('aria-label','Add back '+n);b.onclick=()=>addBack(n);
    c.appendChild(b);box.appendChild(c);
  });
}
// remove an absent student, or bring one back; the server re-spreads everyone still waiting so teams stay even
async function changeRoster(op,name){
  busy=true;
  try{
    await saving;
    const v=await api('roster',{...op,idx});
    const keep=idx;applyView(v);
    if(keep===0){render();setReadyText()}
    else{
      if(op.remove){const c=[...$('chips').children].find(c=>c.dataset.name===name&&!c.classList.contains('gone'));if(c)c.remove()}
      else $('chips').appendChild(makeChip(name));
      updateSub();renderAbsent();updateProgress();
    }
    toast(op.remove?name+' removed':name+' is back');
  }catch(e){toast(e.message)}
  finally{busy=false}
}
function removeStudent(c){
  const name=c.dataset.name;
  if(busy||running||c.classList.contains('picked')||c.classList.contains('gone')){toast('Wait for this pick to finish');return}
  if(names.length<=teamCount){toast('Need at least one student per team');return}
  changeRoster({remove:name},name);
}
function addBack(name){
  if(busy||running){toast('Wait for this pick to finish');return}
  if(leaderState>0||leaders.some(Boolean)){toast('Leaders already picked. Reset the draw to add '+name);return}
  changeRoster({add:name},name);
}
function chipFor(name){const all=[...$('chips').children];return all.find(c=>c.dataset.name===name&&c.classList.contains('picked'))||all.find(c=>c.dataset.name===name&&!c.classList.contains('gone'))}

function updateProgress(){
  $('drawn').textContent=idx;$('bar').style.width=(names.length?idx/names.length*100:0)+'%';
  $('poolTitle').textContent=`Waiting to be drawn (${names.length-idx})`;
  const done=idx>=plan.length;
  $('phase').textContent=done?(leaderState===2?'Leaders chosen':leaderState===1?'Picking leaders':'Teams complete'):`Round ${Math.floor(idx/teamCount)+1} of ${Math.ceil(plan.length/teamCount)}`;
  $('startBtn').hidden=done;$('oneBtn').hidden=done;$('skipBtn').hidden=done;
  $('oneBtn').disabled=running;
  $('copyBtn').hidden=!done||!plan.length;
  $('imgBtn').hidden=!done||!plan.length;
  $('finalBtn').hidden=!done||!plan.length;
  $('leaderBtn').hidden=!done||!plan.length||leaderState!==0;
  $('skipLeadBtn').hidden=!done||!plan.length||leaderState===2;
  $('leaderBtn').querySelector('.lbl').textContent=leaders.some(Boolean)?'Continue picking leaders':'Pick team leaders';
}

/* sound */
let ac;
function beep(f,d,type='square',g=.04){
  if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  const o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.value=f;v.gain.value=g;
  v.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(v).connect(out());o.start();o.stop(ac.currentTime+d)}catch(e){}
}
// shared output: a little room reverb and a compressor so the hits sound full instead of thin
let master=null;
function out(){
  if(master)return master;
  const len=Math.floor(ac.sampleRate*1.1),ir=ac.createBuffer(2,len,ac.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.5)}
  const rev=ac.createConvolver(),wet=ac.createGain(),comp=ac.createDynamicsCompressor();
  rev.buffer=ir;wet.gain.value=.16;comp.threshold.value=-16;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.15;
  master=ac.createGain();master.connect(comp);master.connect(rev);rev.connect(wet).connect(comp);comp.connect(ac.destination);
  return master;
}
// dhol-style hits built from pitch-dropping oscillators: low "dhum", sharp "tak"
function drum(f0,f1,d,g,type='sine',delay=0){
  if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  const t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain();o.type=type;
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(v).connect(out());o.start(t);o.stop(t+d+.02)}catch(e){}
}
// filtered noise burst: the skin "slap" that makes the hits sound like a real dhol, plus a cymbal "tssh"
let noiseBuf=null;
function slap(dl=0,g=.25,f=2500,d=.06){
  if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  if(!noiseBuf){noiseBuf=ac.createBuffer(1,ac.sampleRate*.5,ac.sampleRate);const ch=noiseBuf.getChannelData(0);for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1}
  const t=ac.currentTime+dl,s=ac.createBufferSource(),bp=ac.createBiquadFilter(),v=ac.createGain();
  s.buffer=noiseBuf;bp.type='bandpass';bp.frequency.value=f;bp.Q.value=1.2;
  v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.connect(bp).connect(v).connect(out());s.start(t);s.stop(t+d+.02)}catch(e){}
}
// bass head: deep body + a short overtone for the stick attack + skin thud
const dhum=(dl=0,g=.55)=>{drum(165,58,.55,g,'sine',dl);drum(330,120,.09,g*.35,'triangle',dl);slap(dl,g*.35,260,.07)};
// treble head: bright crack with a ring
const tak=(dl=0,g=.12)=>{drum(1050,620,.07,g,'triangle',dl);drum(2100,1500,.03,g*.4,'sine',dl);slap(dl,g*2.6,3400,.045);slap(dl,g*1.2,7000,.02)};
const tick=()=>{drum(950,600,.05,.05,'triangle');slap(0,.1,3800,.03)};
// KBC-style "dhak dhak": soft, low lub-dub, no skin noise
const thump=(dl,g)=>{drum(78,42,.24,g,'sine',dl);drum(150,70,.045,g*.3,'triangle',dl)};
const heart=()=>{thump(0,.85);thump(.19,.6)};
// bhangra-style "dhum, tak-tak, dhum, tak, DHUM + tssh" with a slight swing
const dholHit=()=>{dhum(0);tak(.15);tak(.23,.09);dhum(.3);tak(.45);dhum(.6,.8);tak(.6,.1);slap(.6,.2,8500,.5)};
const ding=hi=>{if(hi)dholHit();else if(!playClip(SND.student)){dhum(0,.45);tak(.1)}};

/* meme sounds: mp3s in public/sounds (student, team, leader, done, chalo, aayein, khatam, meme1..meme15).
   Anything missing falls back to the built-in dhol. */
const SND={},MEMES=[];let clip=null;
function probe(path,ok){const a=new Audio();a.preload='auto';a.addEventListener('canplaythrough',()=>ok(a),{once:true});a.src=path}
{
  // only the clips that exist; add a name here after putting its mp3 in public/sounds
  ['leader','done','chalo','aayein','khatam'].forEach(n=>probe(`/sounds/${n}.mp3`,a=>{SND[n]=a}));
}
function playClip(a){
  if(!sound||!a)return false;
  try{if(clip)clip.pause();clip=a;a.currentTime=0;a.play().catch(()=>{});return true}catch(e){return false}
}
// team and leader reveals pick randomly from their own clip plus all meme clips
function sfx(kind){
  const pool=(kind==='done'?[SND.done]:[SND[kind],...MEMES]).filter(Boolean);
  if(!playClip(pool.length?any(pool):null))dholHit();
}

// slows down like a slot machine: each step waits longer than the last
async function roulette(steps,dur,onStep,W){
  const w=[...Array(steps)].map((_,k)=>1+9*Math.pow(k/steps,3)),sum=w.reduce((a,b)=>a+b,0);
  for(let k=0;k<steps;k++){onStep(k===steps-1);if(k<steps-1){k>steps*.7?heart():tick();await W(dur*w[k]/sum)}}
}

async function fly(name,t,W){
  if(reduce)return;
  const a=$('bigname').getBoundingClientRect(),b=teams[t].list.getBoundingClientRect();
  const f=document.createElement('div');f.className='flyer';f.textContent=name;document.body.appendChild(f);
  const x0=a.left+a.width/2,y0=a.top+a.height/2,x1=b.left+b.width/2,y1=b.bottom-12;
  const anim=f.animate([
    {transform:`translate(${x0}px,${y0}px) translate(-50%,-50%) scale(1.3)`},
    {transform:`translate(${x1}px,${y1}px) translate(-50%,-50%) scale(.7)`,opacity:.5}
  ],{duration:750*speed(),easing:'cubic-bezier(.5,0,.2,1)'});
  // timeout backstop: a paused or throttled page can leave the animation unfinished
  try{await Promise.race([anim.finished,sleep(750*speed()+300)])}catch(e){}f.remove();await W(0);
}

/* reaction pop-ups on the board (desi memes) */
const JOIN=['Moye moye 😢','Bahut hard, bahut hard 🔥','Mujhe toh pehle se pata tha 🗿','Kya scene hai bhai 🔥','Bhai ki toh lag gayi 😭','Jhakaas entry 😎','Ye dukh kaahe khatam nahi hota 😭','Kismat ho toh aisi ✨','Bhai ne game palat diya 💥','Ab aayega maza 🔥','Kuch toh gadbad hai, Daya 🕵️','Thoda adjust kar lena bhai 😅','Full paisa vasool 💸','Bhai tu toh gaya 💀','Kya kismat hai yaar 😭'];
const LEAD=['Mogambo khush hua 😈','Apun hi bhagwan hai 👑','Main hoon na 😎','Picture abhi baaki hai 🎬','Sabka baap aa gaya 👑','Ab iski chalegi 😤','Boss ban gaya bhai 🗿','Monitor wali feeling 😎','Ab tu hi sambhal 😅','Kursi mil gayi 👑','Sarkar aa gayi 🔥','Ab sab iski sunenge 📢'];
const any=a=>a[Math.floor(Math.random()*a.length)];
function react(text){
  const s=document.querySelector('.stage'),d=document.createElement('div');d.className='react';d.textContent=text;
  d.style.left=(22+Math.random()*56)+'%';d.style.setProperty('--r',(Math.random()*10-5).toFixed(1)+'deg');
  s.appendChild(d);setTimeout(()=>d.remove(),2200);
}
function place(name,t){
  const T=teams[t];T.members.push(name);
  const li=document.createElement('li');li.textContent=name;T.list.appendChild(li);
  T.count.textContent=T.members.length;T.el.classList.remove('bump');void T.el.offsetWidth;T.el.classList.add('bump');
  const c=chipFor(name);if(c){c.classList.remove('picked');c.classList.add('gone')}
}

function showTeam(t){const to=$('toteam');to.style.setProperty('--c',color(t));to.className='toteam on';to.textContent='Team '+(t+1)}

async function drawOne(){
  if(busy||idx>=plan.length)return;busy=true;
  const g=gen,W=ms=>sleep(ms*speed()).then(()=>{if(g!==gen)throw ABORT});
  const {name,team}=plan[idx],big=$('bigname'),to=$('toteam');
  try{
    const left=plan.slice(idx).map(p=>p.name);
    $('slabel').textContent='Picking a student…';to.className='toteam';to.innerHTML='&nbsp;';
    big.className='bigname spin';
    let last='';
    await roulette(left.length>1?22:2,2200,end=>{
      if(end){big.textContent=name;return}
      let n;do{n=left[Math.floor(Math.random()*left.length)]}while(left.length>2&&n===last);last=n;big.textContent=n;
    },W);
    big.className='bigname land';
    // about 1 in 3 picks gets a surprise clip ("chalo" or "aayein") instead of the usual hit
    const surprise=[SND.chalo,SND.aayein].filter(Boolean);
    if(!(surprise.length&&Math.random()<.33&&playClip(any(surprise))))ding(false);
    const c=chipFor(name);if(c)c.classList.add('picked');
    await W(700);

    $('slabel').textContent=`${name.split(' ')[0]} is joining…`;
    let prev=-1;$('teams').classList.add('spot');
    await roulette(18,1900,end=>{
      let t=end?team:Math.floor(Math.random()*teamCount);
      if(!end&&teamCount>1)while(t===prev)t=Math.floor(Math.random()*teamCount);
      if(prev>=0)teams[prev].el.classList.remove('hot');teams[t].el.classList.add('hot');prev=t;
      showTeam(t);
    },W);
    to.classList.add('land');sfx('team');
    await W(650);
    await fly(name,team,W);
    teams[team].el.classList.remove('hot');$('teams').classList.remove('spot');
    place(name,team);idx++;updateProgress();saveState();
    react(any(JOIN));
    $('slabel').textContent=`${name} → Team ${team+1}`;
  }catch(e){if(e!==ABORT)throw e}
  finally{teams.forEach(T=>T.el.classList.remove('hot'));$('teams').classList.remove('spot');busy=false}
  if(g!==gen)return;
  if(skip)revealRest();else if(idx>=plan.length)finish();
}

// big 3, 2, 1, GO! with dhol hits, once, before the very first pick
let counted=false;
async function countdown(){
  if(counted||idx>0)return;counted=true;busy=true;
  const g=gen,el=$('countdown'),n=$('cdNum');el.hidden=false;
  try{
    for(const s of ['3','2','1','GO!']){
      if(g!==gen)break;
      n.textContent=s;n.className='cd-num';void n.offsetWidth;n.className='cd-num pop'+(s==='GO!'?' go':'');
      if(s==='GO!')dholHit();else{dhum(0,.6);tak(.08)}
      await sleep(s==='GO!'?900:850);
    }
  }finally{el.hidden=true;busy=false}
}

async function auto(){
  if(running){running=false;setStart('Continue');updateProgress();return}
  running=true;setStart('Pause',true);updateProgress();
  const g=gen;
  await countdown();
  while(running&&g===gen&&idx<plan.length){await drawOne();if(running&&idx<plan.length)await sleep(900*speed())}
  if(g===gen){running=false;setStart('Continue');updateProgress()}
}
function showFinal(){
  const grid=$('finalGrid');grid.style.setProperty('--cols',Math.min(5,teamCount));grid.replaceChildren();
  teams.forEach((T,i)=>{
    const card=document.createElement('div');card.className='fcard';card.style.setProperty('--c',color(i));card.style.setProperty('--i',i);
    const h=document.createElement('div');h.className='fh';h.textContent='Team '+(i+1);card.appendChild(h);
    if(leaders[i]){
      const l=document.createElement('div');l.className='flead';
      l.innerHTML='<svg viewBox="0 0 48 30" aria-hidden="true"><path d="M3 27 7 7l10 9 7-14 7 14 10-9 4 20z" fill="currentColor"/></svg><div><small>Leader</small><b></b></div>';
      l.querySelector('b').textContent=leaders[i];card.appendChild(l);
    }
    const ul=document.createElement('ul');
    T.members.filter(m=>m!==leaders[i]).forEach(m=>{const li=document.createElement('li');li.textContent=m;ul.appendChild(li)});
    card.appendChild(ul);grid.appendChild(card);
  });
  $('final').hidden=false;$('finalClose').focus();
}
function setStart(label,playing=false){$('startBtn').querySelector('.lbl').textContent=label;$('startBtn').classList.toggle('playing',playing)}

function revealRest(){
  skip=false;running=false;
  while(idx<plan.length){place(plan[idx].name,plan[idx].team);idx++}
  saveState();
  updateProgress();finish();
}
function finish(){
  running=false;
  $('slabel').textContent='The draw is complete. Next: pick the team leaders';
  const b=$('bigname');b.className='bigname land';b.textContent='All teams ready!';
  $('toteam').className='toteam';$('toteam').innerHTML='&nbsp;';updateProgress();
  sfx('done');confetti();
}

// leaders the server chose, kept after the first ask so the slow reveal and "reveal all" agree
let chosenLeaders=null;
// skip the suspense: every team's leader at once, before or in the middle of the one-by-one reveal
async function revealLeaders(){
  if(idx<plan.length||leaderState===2)return;
  if(busy&&leaderState!==1)return;
  gen++;busy=true;
  try{await saving;chosenLeaders=chosenLeaders||(await api('leaders')).leaders}catch(e){toast(e.message);busy=false;return}
  $('reveal').hidden=true;$('teams').classList.remove('spot');
  teams.forEach((T,t)=>{
    T.el.classList.remove('hot');[...T.list.children].forEach(li=>li.classList.remove('cand'));
    const n=chosenLeaders[t];if(!n)return;leaders[t]=n;
    const li=[...T.list.children].find(l=>l.textContent===n);if(li)li.classList.add('leader');
  });
  leaderState=2;busy=false;saveState();
  const big=$('bigname');big.className='bigname land';big.textContent='Leaders chosen!';
  $('slabel').textContent='Every team has a leader';$('toteam').className='toteam';$('toteam').innerHTML='&nbsp;';
  updateProgress();
  if(!playClip(SND.khatam))sfx('done');confetti();
  const g=gen;setTimeout(()=>{if(g===gen&&leaderState===2)showFinal()},1500);
}

// after the draw: one team at a time, a light runs over its members and stops on the leader the server chose
async function pickLeaders(){
  if(busy||idx<plan.length||leaderState!==0)return;busy=true;
  let chosen;
  try{await saving;chosen=chosenLeaders=chosenLeaders||(await api('leaders')).leaders}catch(e){toast(e.message);busy=false;return}
  leaderState=1;updateProgress();
  // leader picks always run at Normal speed, whatever speed the team draw used
  const g=gen,W=ms=>sleep(ms*(reduce?.3:1)).then(()=>{if(g!==gen)throw ABORT});
  const big=$('bigname');
  try{
    for(let t=0;t<teamCount;t++){
      const T=teams[t],lis=[...T.list.children];if(!lis.length||leaders[t])continue;
      const pick=Math.max(0,T.members.indexOf(chosen[t]));
      T.el.classList.add('hot');$('teams').classList.add('spot');
      $('slabel').textContent=`Team ${t+1} ki baari…`;
      showTeam(t);
      big.className='bigname spin';big.textContent='???';
      await W(1200);
      $('slabel').textContent=`Team ${t+1} leader is…`;
      let prev=-1;
      await roulette(Math.max(16,lis.length*4),3200,end=>{
        let k=end?pick:Math.floor(Math.random()*lis.length);
        if(!end&&lis.length>1)while(k===prev)k=Math.floor(Math.random()*lis.length);
        if(prev>=0)lis[prev].classList.remove('cand');lis[k].classList.add('cand');prev=k;
        big.textContent=T.members[k];
      },W);
      lis[pick].classList.remove('cand');lis[pick].classList.add('leader');leaders[t]=T.members[pick];saveState();
      big.className='bigname land';dhum(0,.4);
      $('slabel').textContent=`Team ${t+1} leader`;
      await W(450);
      await leaderReveal(T.members[pick],t,T.members,W);
      react(any(LEAD));
      await W(1800);
      T.el.classList.remove('hot');$('teams').classList.remove('spot');
    }
    leaderState=2;saveState();
    $('slabel').textContent='Every team has a leader';
    big.className='bigname land';big.textContent='Leaders chosen!';$('toteam').className='toteam';$('toteam').innerHTML='&nbsp;';
    if(!playClip(SND.khatam))sfx('done');confetti();
    setTimeout(()=>{if(g===gen&&leaderState===2)showFinal()},3000);
  }catch(e){if(e!==ABORT)throw e;if(g===gen)leaderState=0}
  finally{teams.forEach(T=>T.el.classList.remove('hot'));$('teams').classList.remove('spot');$('reveal').hidden=true;busy=false;if(g===gen)updateProgress()}
}

// full-screen role reveal; plays sounds/leader.mp3 when present (e.g. a role-reveal sound), else a built-in chord
async function leaderReveal(name,t,members,W){
  const r=$('reveal'),shh=$('shh'),rv=$('rv'),crew=$('rvCrew');
  r.style.setProperty('--c',color(t));r.classList.remove('lit');
  shh.hidden=false;rv.hidden=true;r.hidden=false;
  const leaderClip=!!SND.leader&&playClip(SND.leader);
  if(!leaderClip)slap(0,.35,5200,.9);
  await W(1100);
  $('rvSub').textContent=`There is 1 leader among Team ${t+1}`;
  // leader sits in the centre column of a 3-column grid, so it stays dead centre whatever the side names' widths
  const others=members.filter(m=>m!==name),half=Math.ceil(others.length/2);
  const chip=m=>{const s=document.createElement('span');s.textContent=m;return s};
  const L=document.createElement('div'),M=document.createElement('div'),R=document.createElement('div');
  L.className='side l';M.className='mid';R.className='side r';
  others.slice(0,half).forEach(m=>L.appendChild(chip(m)));
  others.slice(half).forEach(m=>R.appendChild(chip(m)));
  M.innerHTML='<svg viewBox="0 0 48 30" aria-hidden="true"><path d="M3 27 7 7l10 9 7-14 7 14 10-9 4 20z" fill="currentColor"/></svg>';
  const me=chip(name);me.className='me';M.appendChild(me);
  crew.replaceChildren(L,M,R);
  shh.hidden=true;rv.hidden=false;void r.offsetWidth;r.classList.add('lit');
  if(!leaderClip){[110,130.8,164.8].forEach(f=>drum(f,f*.97,1.8,.1,'triangle'));dhum(0,.7);slap(0,.25,500,.6)}
  await W(3000);
  r.hidden=true;
}

function confetti(){
  if(reduce)return;const cv=$('confetti'),x=cv.getContext('2d');cv.hidden=false;
  cv.width=innerWidth;cv.height=innerHeight;
  // two confetti cannons fire up from the bottom corners in the team colours; paper strips flutter as they fall
  const H=cv.height,Wd=cv.width,P=[];
  for(const side of [0,1])for(let i=0;i<70;i++){
    const ang=(side?-1:1)*(.25+Math.random()*.45),sp=13+Math.random()*9;
    P.push({x:side?Wd+10:-10,y:H+10,vx:Math.sin(ang)*sp,vy:-Math.cos(ang)*sp*(H/800),w:7+Math.random()*6,h:3+Math.random()*3,a:Math.random()*6,spin:.1+Math.random()*.2,c:color(Math.floor(Math.random()*Math.min(10,teamCount)))});
  }
  const t0=performance.now(),DUR=3800;
  (function f(t){x.clearRect(0,0,Wd,H);const k=(t-t0)/DUR;
    x.globalAlpha=k<.7?1:Math.max(0,(1-k)/.3);
    P.forEach(p=>{p.vx*=.985;p.vy=Math.min(p.vy*.985+.25,3.2);p.x+=p.vx+Math.sin(p.a)*.6;p.y+=p.vy;p.a+=p.spin;
      x.save();x.translate(p.x,p.y);x.rotate(p.a);x.scale(1,Math.cos(p.a*1.7));x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()});
    if(k<1)requestAnimationFrame(f);else{x.globalAlpha=1;cv.hidden=true}})(t0);
}

function toast(m){const d=document.createElement('div');d.className='toast';d.textContent=m;document.body.appendChild(d);setTimeout(()=>d.remove(),1800)}
function copyTeams(){
  const txt=teams.map((T,i)=>`Team ${i+1}: ${T.members.map(n=>n===leaders[i]?n+' (Leader)':n).join(', ')}`).join('\n');
  const fallback=()=>{const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('Teams copied')}catch(e){toast('Select and copy manually')}ta.remove()};
  try{navigator.clipboard.writeText(txt).then(()=>toast('Teams copied'),fallback)}catch(e){fallback()}
}

/* teams image: drawn straight onto a canvas so it can be saved or pasted into WhatsApp */
function rr(x,X,Y,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(X,Y,w,h,r);else x.rect(X,Y,w,h)}
function fit(x,t,w){if(x.measureText(t).width<=w)return t;while(t.length>1&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'}
async function makeImage(){
  try{await document.fonts.ready}catch(e){}
  const v=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const DISP='"Big Shoulders Display", Impact, sans-serif',BODY='"IBM Plex Sans", Arial, sans-serif',MONO='"IBM Plex Mono", Consolas, monospace';
  const cols=Math.min(5,teamCount),rows=Math.ceil(teamCount/cols);
  const W=1600,pad=40,gap=20,cw=(W-pad*2-gap*(cols-1))/cols,hh=56,lh=40,top=150;
  const maxM=Math.max(1,...teams.map(T=>T.members.length)),ch=hh+16+maxM*lh+8;
  const H=top+rows*ch+(rows-1)*gap+pad;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  x.fillStyle=v('--bg');x.fillRect(0,0,W,H);
  x.fillStyle=v('--fg');x.font=`900 64px ${DISP}`;x.fillText(fit(x,D.name.toUpperCase(),W-pad*2),pad,pad+56);
  x.fillStyle=v('--muted');x.font=`500 22px ${MONO}`;
  x.fillText(`${D.batch} · ${names.length} students · ${teamCount} teams · ${new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}`,pad,pad+94);
  teams.forEach((T,i)=>{
    const X=pad+(i%cols)*(cw+gap),Y=top+Math.floor(i/cols)*(ch+gap),col=color(i);
    x.fillStyle=v('--panel');rr(x,X,Y,cw,ch,10);x.fill();
    x.fillStyle=col;rr(x,X,Y,cw,hh,[10,10,0,0]);x.fill();
    x.fillStyle=v('--ink');x.font=`900 32px ${DISP}`;x.fillText('TEAM '+(i+1),X+16,Y+40);
    x.font=`600 18px ${MONO}`;x.textAlign='right';x.fillText(T.members.length,X+cw-16,Y+37);x.textAlign='left';
    T.members.forEach((m,k)=>{
      const y=Y+hh+16+k*lh,lead=m===leaders[i];
      x.fillStyle=lead?col:v('--panel2');rr(x,X+12,y,cw-24,lh-6,4);x.fill();
      if(!lead){x.fillStyle=col;x.fillRect(X+12,y,4,lh-6)}
      x.fillStyle=lead?v('--ink'):v('--fg');x.font=`${lead?700:500} 19px ${BODY}`;
      x.fillText(fit(x,m,cw-24-(lead?100:28)),X+26,y+23);
      if(lead){
        x.font=`600 13px ${MONO}`;const tw=x.measureText('LEADER').width;
        x.fillStyle=v('--ink');rr(x,X+cw-24-tw-12,y+7,tw+12,20,3);x.fill();
        x.fillStyle=col;x.fillText('LEADER',X+cw-24-tw-6,y+22);
      }
    });
  });
  return cv;
}
let imgCanvas=null;
async function showImage(){
  imgCanvas=await makeImage();
  $('teamImg').src=imgCanvas.toDataURL('image/png');$('imgModal').hidden=false;$('closeImg').focus();
}
// inside Claude the viewer's save prompt handles it; on Vercel or a local file a normal link download works
async function downloadImage(){
  const dl=window.claude?.use?await window.claude.use('downloads'):null;
  if(dl){
    const blob=await new Promise(res=>imgCanvas.toBlob(res,'image/png'));
    try{await dl.save({filename:'teams.png',data:blob});toast('Image saved')}
    catch(e){if(e&&e.code!=='declined')toast('Download not available here. Right-click the image instead')}
    return;
  }
  const a=document.createElement('a');a.href=$('teamImg').src;a.download='teams.png';
  document.body.appendChild(a);a.click();a.remove();
}
function copyImage(){
  const bad=()=>toast('Copy not allowed here. Right-click the image instead');
  try{
    const blob=new Promise(res=>imgCanvas.toBlob(res,'image/png'));
    navigator.clipboard.write([new ClipboardItem({'image/png':blob})]).then(()=>toast('Image copied. Paste it in WhatsApp'),bad);
  }catch(e){bad()}
}

function toggleFullscreen(){
  const no=()=>toast('Full screen is blocked here. Press F11 instead');
  try{
    if(document.fullscreenElement)document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(no);
    else no();
  }catch(e){no()}
}

function setReadyText(){
  setStart('Start the draw');$('slabel').textContent='Press Start when the class is ready';
  $('bigname').className='bigname';$('bigname').textContent="Who's first?";$('toteam').className='toteam';$('toteam').innerHTML='&nbsp;';
}
// a fresh random draw for the same students (the server makes the new order)
async function reset(){
  if(idx>0&&!confirm('Start a new random draw? The teams picked so far will be cleared.'))return;
  gen++;running=false;skip=false;busy=true;
  try{
    await saving;applyView(await api('reset'));
    counted=false;idx=0;leaders=[];chosenLeaders=null;leaderState=0;render();setReadyText();updateProgress();
  }catch(e){toast(e.message)}
  finally{busy=false}
}

// rebuild the board from the server's saved state: picks so far and leaders revealed
function restore(){
  applyView(D);
  gen++;running=false;skip=false;busy=false;idx=0;leaders=[];leaderState=0;render();
  while(idx<D.idx&&idx<plan.length){place(plan[idx].name,plan[idx].team);idx++}
  counted=idx>0;
  D.leaders.forEach((n,t)=>{
    if(!n||!teams[t])return;leaders[t]=n;
    const li=[...teams[t].list.children].find(l=>l.textContent===n);if(li)li.classList.add('leader');
  });
  if(idx>=plan.length&&D.leadersShown>=teamCount)leaderState=2;
  if(idx===0){setReadyText();updateProgress();return}
  setStart('Continue');
  $('slabel').textContent=leaderState===2?'Teams and leaders are all set':'Carry on from where you stopped';
  $('bigname').className='bigname';$('bigname').textContent=leaderState===2?'All set!':'Welcome back!';$('toteam').className='toteam';$('toteam').innerHTML='&nbsp;';
  updateProgress();
}

$('batchTitle').textContent=D.batch;$('drawTitle').textContent=$('finalTitle').textContent=D.name;
document.title=D.name+' · Team Draw';
restore();

$('startBtn').onclick=auto;
$('oneBtn').onclick=async()=>{if(running||busy)return;await countdown();drawOne()};
$('skipBtn').onclick=()=>{if(busy){skip=true;running=false}else revealRest()};
$('resetBtn').onclick=reset;
$('copyBtn').onclick=copyTeams;
$('leaderBtn').onclick=pickLeaders;
$('skipLeadBtn').onclick=revealLeaders;
$('imgBtn').onclick=showImage;
$('dlBtn').onclick=downloadImage;
$('cpImgBtn').onclick=copyImage;
$('closeImg').onclick=()=>{$('imgModal').hidden=true};
$('imgModal').onclick=e=>{if(e.target===$('imgModal'))$('imgModal').hidden=true};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){
  // Esc closes the top-most layer first: image, then final screen, then present mode
  if(!$('imgModal').hidden)$('imgModal').hidden=true;
  else if(!$('final').hidden)$('final').hidden=true;
  else setPresent(false);
}});
$('finalBtn').onclick=showFinal;
$('finalClose').onclick=()=>{$('final').hidden=true};
$('finalImg').onclick=showImage;
function setPresent(on){
  document.body.classList.toggle('present',on);
  $('presentBtn').querySelector('.lbl').textContent=on?'Exit present':'Present';$('presentBtn').setAttribute('aria-pressed',on);
}
$('presentBtn').onclick=()=>setPresent(!document.body.classList.contains('present'));
$('fsBtn').onclick=toggleFullscreen;
$('linkBtn').onclick=()=>{
  const url=location.origin+'/r/'+D.slug;
  try{navigator.clipboard.writeText(url).then(()=>toast('Result link copied'),()=>prompt('Copy this link',url))}catch(e){prompt('Copy this link',url)}
};
document.addEventListener('fullscreenchange',()=>{$('fsBtn').textContent=document.fullscreenElement?'Exit full screen':'Full screen'});
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{
  speedVal=parseFloat(b.dataset.s);
  document.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x===b));
});
$('soundBtn').onclick=()=>{sound=!sound;$('soundBtn').textContent='Sound: '+(sound?'on':'off');$('soundBtn').setAttribute('aria-pressed',sound)};
})();
