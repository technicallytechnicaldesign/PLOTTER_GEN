const KEY='plg-wander',PENS={one:f=>f[0]>0&&f[0]<3&&!f[1]&&!f[2],blacks:f=>f[0]>1&&!f[1]&&!f[2],colour:f=>!!f[1],blade:f=>!!f[2]},TIME={short:f=>f[3]<10,middle:f=>f[3]>=10&&f[3]<25,long:f=>f[3]>=25};
const load=()=>{try{const m=JSON.parse(localStorage.getItem(KEY));if(m&&typeof m==='object')return {visits:+m.visits||0,shown:Array.isArray(m.shown)?m.shown:[],opened:m.opened&&typeof m.opened==='object'?m.opened:{},last:m.last||null}}catch{}return {visits:0,shown:[],opened:{},last:null}};
export function createWander({root,sheets,moods,data,open,launch,esc,reduced}){
 const {scenes,twists}=data.story,facts=data.facts,memory=load(),byId=new Map(sheets.map(s=>[s.id,s])),moodOf=id=>moods.filter(m=>m.studios.includes(id)).map(m=>m.id);
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(memory))}catch{}};
 let trail=[],result=null,stop=false,salt=Math.random(),counted=false;
 const pool=sheets.filter(s=>facts[s.id]),noise=id=>{let h=salt*1e9|0;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return((h^h>>>15)>>>0)/4294967296};
 const pickOf=(scene,id)=>scenes[scene].choices.find(c=>c.id===id),answer=topic=>trail.find(t=>scenes[t.scene]?.topic===topic),chosen=t=>t.scene?pickOf(t.scene,t.id):twists.find(x=>x.id===t.id);
 const sceneNow=()=>{if(stop)return null;if(!trail.length)return'door';const last=trail.at(-1),c=chosen(last);if(!last.scene||c.end)return null;if(c.next)return c.next;if(!answer('pens'))return'pens';if(trail[0].id==='potfirst'&&!trail.some(t=>t.scene==='door'&&t.id!=='potfirst'))return'door';if(!answer('time'))return'time';return null};
 const tests=()=>{const list=[],twist=trail.findLast(t=>!t.scene);
  const time=answer('time'),pens=answer('pens');
  if(time&&TIME[time.id]&&!['quick','big'].includes(twist?.id))list.push({name:'the clock',f:s=>TIME[time.id](facts[s.id])});
  if(pens&&PENS[pens.id])list.push({name:'the pen pot',f:s=>PENS[pens.id](facts[s.id])});
  if(twist){const from=byId.get(twist.from),f=facts[from.id],mine=moodOf(from.collection.id),def=chosen(twist);
   list.push({name:'the request',f:twist.id==='quick'?s=>facts[s.id][3]<f[3]*.7:twist.id==='big'?s=>facts[s.id][3]>f[3]*1.4:def.mood?s=>moodOf(s.collection.id).includes(def.mood):twist.id==='odd'?s=>!moodOf(s.collection.id).some(m=>mine.includes(m)):s=>s.collection.id!==from.collection.id&&moodOf(s.collection.id).filter(m=>mine.includes(m)).length>=Math.min(2,mine.length)});}
  else for(const t of trail){const c=chosen(t);if(c.s)list.push({name:'the route',f:s=>c.s.includes(s.collection.id)})}
  return list};
 const fits=()=>{const shown=new Set(trail.map(t=>t.from).filter(Boolean)),list=tests(),dropped=[];let left=list,out=pool.filter(s=>!shown.has(s.id)&&left.every(t=>t.f(s)));while(!out.length&&left.length){dropped.push(left[0].name);left=left.slice(1);out=pool.filter(s=>!shown.has(s.id)&&left.every(t=>t.f(s)))}return {out,dropped}};
 const score=s=>noise(s.id)*2-(memory.shown.includes(s.id)?2:0)+Math.min(1.2,(memory.opened[s.collection.id]||0)*.4);
 const ranked=list=>{const seen={};return [...list].sort((a,b)=>score(b)-score(a)).map(s=>[s,(seen[s.collection.id]=(seen[s.collection.id]||0)+1)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])};
 const line=s=>{const [p,c,b,m]=facts[s.id],bits=[];if(p)bits.push(p===1?'1 pen':p+' pens');if(c)bits.push('colour');if(b)bits.push('blade');bits.push(m<1?'under 1 m of line':Math.round(m)+' m of line');return bits.join(' / ')};
 const join=a=>a.length<2?a[0]||'':a.slice(0,-1).join(', ')+' and '+a.at(-1);
 const reason=(s,dropped)=>{const out=[],route=trail.filter(t=>t.scene).map(chosen).filter(c=>c.why),twist=trail.findLast(t=>!t.scene);
  if(twist){const from=byId.get(twist.from);out.push({like:`Same sort of thing as ${from.title}, different drawer.`,quick:`Less line than ${from.title}.`,big:`More line than ${from.title}. Get comfortable.`,daft:'You wanted dafter. This is dafter.',spooky:'You wanted spookier. Leave a light on.',calm:'You wanted calmer. Breathe out.',odd:`As far from ${from.title} as the pile goes.`}[twist.id])}
  else if(route.length)out.push(`You ${join(route.map(c=>c.why))}.`);
  if(!out.length)out.push('No questions asked.');
  if(dropped.length)out.push(`Nothing fitted all of that, so I ignored ${join(dropped)}.`);
  if(answer('pens')?.id==='one'&&facts[s.id][0]>1)out.push('The sheet uses two line weights, but one pen will do.');
  const n=memory.opened[s.collection.id]||0;if(n>1)out.push(`You keep going back to ${s.collection.name}, too.`);
  return out.join(' ')};
 const greeting=()=>{const h=new Date().getHours(),was=memory.last&&byId.get(memory.last);if(was)return `You again. Last time you left with ${was.title}.`;if(h>=23||h<5)return 'It is late. One sheet, then bed.';if(h<9)return 'Early. Is there coffee?';return scenes.door.text};
 function finish(){const {out,dropped}=fits(),order=ranked(out.length?out:pool),unseen=order.filter(s=>!memory.shown.includes(s.id)),secret=trail.at(-1)?.id==='secret',first=(secret&&unseen[0])||order[0];
  const near=moodOf(first.collection.id),second=order.find(s=>s.collection.id!==first.collection.id)||order.find(s=>s!==first)||ranked(pool).find(s=>s!==first&&moodOf(s.collection.id).some(m=>near.includes(m))),wild=ranked(pool).find(s=>s!==first&&s!==second&&!memory.shown.includes(s.id)&&!moodOf(s.collection.id).some(m=>near.includes(m)))||ranked(pool).find(s=>s!==first&&s!==second);
  result={first,second,wild,why:reason(first,dropped)};memory.shown=[...memory.shown.filter(i=>i!==first.id),first.id].slice(-120);memory.last=first.id;if(!counted){counted=true;memory.visits++}save()}
 const wobble=n=>{const pts=[];for(let i=0;i<n;i++)pts.push([14+i*72,22+[0,-9,7,-5,10,-8][i%6]]);return pts};
 function map(){const pts=wobble(trail.length+1+(result?0:1)),d=k=>pts.slice(0,k).map((p,i)=>{if(!i)return`M${p}`;const q=pts[i-1],s=i%2?11:-11;return`C${q[0]+24},${q[1]+s} ${p[0]-24},${p[1]-s} ${p}`}).join(' '),W=pts.at(-1)[0]+22,here=trail.length;
  return `<svg class="wander-line" viewBox="0 0 ${W} 44" width="${W}" height="44" aria-hidden="true">${result?'':`<path class="ahead" d="${d(here+2)}"/>`}<path class="walked" pathLength="1" d="${d(here+1)}"/>${pts.slice(0,here+1).map((p,i)=>`<circle class="${i===here?'here':''}" cx="${p[0]}" cy="${p[1]}" r="${i===here?6:3.5}"/>`).join('')}${result?'':`<text x="${pts.at(-1)[0]}" y="${pts.at(-1)[1]+5}">?</text>`}</svg>`}
 const thumb=(s,cls='')=>`<img class="${cls}" src="${esc(s.image)}" alt="" loading="lazy" width="760" height="880">`;
 function view(focus){
  const scene=sceneNow();if(!scene&&!result)finish();if(scene)result=null;
  const {out}=fits(),head=result?'':scene==='door'&&!trail.length?greeting():scenes[scene].text;
  const crumbs=trail.length?`<ol class="wander-crumbs">${trail.map((t,i)=>`<li><button data-back="${i}" aria-label="Go back to before: ${esc(chosen(t).label)}">${esc(chosen(t).label)}</button></li>`).join('')}</ol>`:'';
  let body='';
  if(scene){const month=new Date().getMonth()+1,list=scenes[scene].choices.filter(c=>(!c.months||c.months.includes(month))&&(!c.back||(memory.visits>1&&!trail.length))&&!(c.id==='potfirst'&&trail.length)),used=new Set();
   const live=list.map(c=>{trail.push({scene,id:c.id});const f=fits();trail.pop();const n=f.dropped.length?0:f.out.length,free=ranked(f.out).filter(x=>!used.has(x.id)),s=c.back?null:free.find(x=>c.face?.includes(x.collection.id))||free[0];if(s)used.add(s.id);return {c,n,s}});
   body=`<h3 class="wander-text" tabindex="-1">${esc(head)}</h3><div class="wander-choices">${live.filter(x=>x.n||x.c.any||x.c.back).map(({c,n,s})=>`<button class="wander-choice${c.back?' new-door':''}" data-go="${esc(c.id)}">${s?thumb(s):'<i aria-hidden="true">?</i>'}<span><b>${esc(c.label)}</b><small>${esc(c.note)}</small></span></button>`).join('')}</div><div class="wander-foot"><span>${out.length} sheets still in the running</span>${trail.length?'<button data-now>Just show me something</button><button data-restart>Start over</button>':`<button data-now>Skip it, pick one for me</button>${memory.shown.length?'<button data-forget>Forget me</button>':''}`}</div>`}
  else{const {first,second,wild,why}=result,side=(s,t)=>s?`<button class="wander-side" data-sheet="${esc(s.id)}">${thumb(s)}<span><small>${t}</small><b>${esc(s.title)}</b><small>${esc(s.collection.name)} / ${esc(line(s))}</small></span></button>`:'';
   body=`<div class="wander-result"><button class="wander-main" data-sheet="${esc(first.id)}" aria-label="Look at ${esc(first.title)}">${thumb(first)}</button><div class="wander-says"><p class="eyebrow">${esc(first.collection.name)}</p><h3 class="wander-text" tabindex="-1">${esc(first.title)}</h3><p>${esc(why)}</p><p class="wander-facts">${esc(line(first))}</p><div class="wander-act"><a class="button primary" data-made="${esc(first.id)}" href="${esc(launch(first))}">Make this one ↗</a><button class="button" data-sheet="${esc(first.id)}">Have a look</button></div><div class="wander-twists" role="group" aria-label="Keep wandering"><span>Or keep walking</span>${twists.map(t=>`<button data-twist="${t.id}">${esc(t.label)}</button>`).join('')}</div></div><div class="wander-sides">${side(second,'Next door')}${side(wild,'Wild card')}</div></div><div class="wander-foot"><button data-back="${trail.length-1}">Back a step</button><button data-restart>Start over</button></div>`}
  root.innerHTML=`<div class="wander-map">${map()}${crumbs}</div>${body}`;
  if(focus){const h=root.querySelector('.wander-text');h.focus({preventScroll:true});const top=root.getBoundingClientRect().top;if(top<120||top>innerHeight*.6)root.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'})}
 }
 const opened=id=>{const s=byId.get(id);memory.opened[s.collection.id]=(memory.opened[s.collection.id]||0)+1;memory.last=id;save();return s};
 root.onclick=e=>{const b=e.target.closest('button,a');if(!b)return;const d=b.dataset;
  if(d.go){trail.push({scene:sceneNow(),id:d.go});result=null;view(true)}
  else if(d.twist){const from=result.first.id;stop=false;trail=[...trail.filter(t=>t.scene),...trail.filter(t=>!t.scene).slice(-3),{id:d.twist,from}];result=null;finish();view(true)}
  else if(d.back!==undefined){if(stop&&+d.back===trail.length-1)stop=false;else{stop=false;trail=trail.slice(0,Math.max(0,+d.back))}result=null;view(true)}
  else if(d.now!==undefined){stop=true;view(true)}
  else if(d.restart!==undefined){trail=[];result=null;stop=false;salt=Math.random();view(true)}
  else if(d.forget!==undefined){Object.assign(memory,{visits:0,shown:[],opened:{},last:null});try{localStorage.removeItem(KEY)}catch{}view(true)}
  else if(d.sheet)open(opened(d.sheet));
  else if(d.made)opened(d.made)};
 view(false);
 return {refresh:()=>view(false)};
}
