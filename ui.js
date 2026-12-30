// iPhone interface, action time costs and save safety. Load this last.
(()=>{
const css=document.createElement('style');css.textContent=`
html{-webkit-text-size-adjust:100%}body{padding:env(safe-area-inset-top) max(12px,env(safe-area-inset-right)) calc(92px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
button{touch-action:manipulation;min-height:48px;-webkit-tap-highlight-color:transparent}input,select,textarea{font-size:17px}
#top{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--hot);border-radius:12px;padding:4px 14px;margin:8px 0 14px}
#list button{display:block;width:100%;margin:8px 0;padding:12px 14px;border-radius:10px}#list button:active{border-color:var(--hot)}
details{margin:14px 0}summary{min-height:44px;line-height:44px;color:var(--hot)}
nav{z-index:20;padding-left:6px;padding-right:6px}nav>button{min-width:0}
#sheet{position:fixed;left:0;right:0;bottom:calc(62px + env(safe-area-inset-bottom));max-height:60vh;overflow:auto;background:var(--bg);border-top:2px solid var(--hot);padding:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;z-index:19}#sheet[hidden]{display:none}`;
document.head.appendChild(css);
const sheet=document.createElement('div');sheet.id='sheet';sheet.hidden=true;document.body.appendChild(sheet);

// save safety: recover, version, back up
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const valid=x=>x&&Array.isArray(x.st)&&Array.isArray(x.journal);
const raw=get(KEY);let recovered=false;
if(raw&&!valid(S)){put(KEY+'_corrupt',raw);try{const b=JSON.parse(get(KEY+'_backup'));if(valid(b)){S=b;recovered=true}else S=null}catch(e){S=null}}
if(S&&!S.v){put(KEY+'_premigration',JSON.stringify(S));S.v=2}
if(recovered)say('Your save was damaged, so the last backup was restored.');
function slotsUI(){const box=document.createElement('div');box.innerHTML='<h3>Save slots</h3>';
for(let i=1;i<=3;i++){let x=null;try{x=JSON.parse(get(KEY+'_slot'+i))}catch(e){}
const add=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;box.appendChild(b)};
add(`Save to slot ${i}${x?` (replaces ${x.name}, day ${x.day})`:''}`,()=>{if(!x||confirm('Replace this slot?')){put(KEY+'_slot'+i,JSON.stringify(S));draw()}});
if(valid(x))add(`Load slot ${i}: ${x.name}, level ${x.lv}, day ${x.day}`,()=>{if(confirm('Load this slot? The current game is replaced.')){S=x;draft={};msg=[];tab='Story';save();draw()}})}
return box}

// each action has its own time cost, in minutes
const COSTS=[[/long rest|at the inn|sleep/i,480],[/short rest|craft/i,60],[/investigat|meal|eat and drink/i,30],[/listen|help with|story/i,15],[/search|explore|buy/i,10],[/^(not yet|step back|leave|back)/i,0]];
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 window.nextCost=(COSTS.find(c=>c[0].test(b.textContent))||[0,5])[1];
 if(b.closest('#m')&&tab==='Story')setTimeout(()=>scrollTo(0,0))},true);

function shortRest(){if(S.shortDay!==S.day){S.shortDay=S.day;S.shorts=0}
 if(S.shorts>=2){say('You cannot benefit from another short rest today.');return go()}
 S.shorts++;const n=Math.max(1,d(C[S.cls][0])+sm(2));S.hp=Math.min(S.max,S.hp+n);S.wind=1;if(S.cls==='Warlock')S.used=[0,0,0];say(`You rest for an hour and recover ${n} HP.`);go()}

// story screen: what happened on top, choices below, extras folded away
function arrange(){const m=$('m');if(!S||tab!=='Story')return;
 const top=document.createElement('div'),list=document.createElement('div'),more=document.createElement('details');top.id='top';list.id='list';more.innerHTML='<summary>Supplies, people and more</summary>';top.setAttribute('aria-live','polite');
 [...m.children].forEach(el=>{if(el.matches('button,h3,label,input,select,textarea'))list.appendChild(el);
  else if(el.matches('section,.life-panel,.exp-card'))more.appendChild(el);else top.appendChild(el)});
 if(!S.fight&&!S.dead&&!draft.scene&&!draft.ask&&!S.over&&S.hp<S.max){const b=document.createElement('button');b.textContent='Short rest (1 hour)';b.onclick=()=>{msg=[];shortRest()};list.appendChild(b)}
 m.append(top,list);if(more.children.length>1)m.appendChild(more)}
function tidyNav(){const n=$('n'),all=[...n.children],main=['Story','Town','Pack','Map'];sheet.innerHTML='';sheet.hidden=true;if(!all.length)return;
 all.forEach(b=>{if(!main.includes(b.textContent))sheet.appendChild(b)});
 [...n.children].forEach(b=>b.setAttribute('aria-current',b.textContent===tab?'page':'false'));
 const more=document.createElement('button');more.textContent='More';more.onclick=()=>{sheet.hidden=!sheet.hidden};n.appendChild(more)}
const prev=draw;
draw=function(){prev();arrange();if(S&&tab==='Save')$('m').appendChild(slotsUI());tidyNav();
 if(valid(S)){S.v=2;put(KEY+'_backup',JSON.stringify(S))}};
draw();
})();
