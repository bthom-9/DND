/* THE HOLLOW CROWN — RESPONSIVE PRESENTATION SHELL
 * Keeps the active scene, encounter map, and current choices in one layout.
 * Load last so the shell can arrange the completed game UI without changing game state.
 */
(()=>{
const css=document.createElement('style');css.textContent=`
:root{
 --bg:#101713;--card:#1b2520;--card-raised:#243129;--ink:#eee7d4;--dim:#a8b09e;
 --line:#455447;--hot:#d5a34d;--hot-soft:#8d6933;--teal:#7eb5a1;--danger:#cf7168;
 --shadow:0 12px 32px #0008;--radius:14px
}
html{color-scheme:dark;-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% -18%,#344537 0,#17221b 43%,#0d130f 100%);color:var(--ink);font:16px/1.55 Georgia,"Times New Roman",serif;padding:env(safe-area-inset-top) max(14px,env(safe-area-inset-right)) calc(92px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
main{width:min(100%,1240px);max-width:1240px;margin:0 auto;padding:clamp(8px,2vw,22px) 0 20px}
h1,h2,h3,h4{font-family:Georgia,"Times New Roman",serif;color:#e6bd70;line-height:1.2;letter-spacing:.015em}
h1{font-size:clamp(1.7rem,4vw,2.5rem)}h2{font-size:clamp(1.35rem,3vw,1.85rem);margin:.25em 0 .55em}h3{font-size:1.05rem;margin:1em 0 .45em}
p{margin:.55em 0}.dim{color:var(--dim);font-size:.9rem}
button,input,select,textarea{font:inherit;color:var(--ink);background:#202c24;border:1px solid #536252;border-radius:9px;padding:11px 13px;box-sizing:border-box}
button{min-height:46px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer;transition:background .14s,border-color .14s,transform .14s}
button:hover{background:#2b3b30;border-color:var(--hot)}button:active{transform:translateY(1px);background:#344535}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #f0c875;outline-offset:2px}
button:disabled{opacity:.42;cursor:not-allowed}
input,select,textarea{width:100%;min-height:44px}label{display:block;color:var(--dim);margin:8px 0}
.log{border-left:3px solid var(--hot);background:#0d140f88;border-radius:0 9px 9px 0;padding:5px 12px;margin:10px 0}
#top,#list,#encounter,#support{min-width:0}
.hc-scene-grid{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(300px,.82fr);grid-template-areas:"story encounter" "actions support";align-items:start;gap:16px}
#top{grid-area:story;background:linear-gradient(145deg,#202d25f2,#17221df2);border:1px solid #52604d;border-top:3px solid var(--hot);border-radius:var(--radius);padding:clamp(14px,2vw,22px);box-shadow:var(--shadow);min-height:120px}
#encounter{grid-area:encounter;background:linear-gradient(160deg,#1c2822,#131b17);border:1px solid #53604b;border-radius:var(--radius);padding:12px;box-shadow:var(--shadow)}
#list{grid-area:actions;background:#1a241e;border:1px solid var(--line);border-radius:var(--radius);padding:14px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-content:start}
#list:empty{display:none}#list .hc-panel-title{grid-column:1/-1;margin:0 0 2px}
#list button{width:100%;margin:0;text-align:left;min-height:54px;border-radius:10px;background:linear-gradient(135deg,#2a382c,#202a23);border-color:#56634f}
#list button:hover{border-color:var(--hot);background:linear-gradient(135deg,#384832,#26342a)}
#top [data-hc-scene-dialogue]{font-size:1.08rem;line-height:1.65;color:#f1e9d5}
#support{grid-area:support;display:grid;gap:12px}
#support>section,#support>.life-panel,#support>.exp-card{background:#1a241e;border:1px solid var(--line);border-radius:12px;padding:12px}
#encounter:empty{display:none}
#encounter [data-hc-combat="1"]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:8px 0}
#encounter [data-hc-combat="1"] button{margin:0;min-width:0;text-align:center;padding:9px 5px}
[data-hc-delve="1"]{margin:0!important;padding:12px!important;border:1px solid #8d6933!important;border-radius:12px!important;background:linear-gradient(145deg,#1a211c,#101612)!important}
[data-hc-delve="1"] svg{max-width:100%;height:auto}
[data-hc-delve-map="1"]{display:block;width:100%;height:auto;min-height:180px;image-rendering:pixelated}
[data-hc-delve="1"] button{min-height:42px;padding:8px 11px;font-size:.91rem}
[data-hc-delve="1"] p{line-height:1.45}
[data-hc-delve-cta="1"]{margin:0!important}
[data-hc-delve-cta="1"] button{width:100%;background:linear-gradient(135deg,#4a3820,#2b2b20);border-color:var(--hot)}
[data-hc-hud="1"]{background:#0e1712!important;border-color:#465647!important;color:#d4d8c7!important;line-height:1.45}
[data-hc-hud="1"] span{white-space:normal}
#top>svg[data-hc-interior]{width:100%;height:auto;min-height:74px;border-radius:10px!important;border-color:#4a5a49!important;margin-bottom:12px!important;image-rendering:pixelated}
#top .dice-panel{max-width:440px}
.pix{width:100%;max-width:850px;margin:12px auto 18px;border:5px solid #241b12!important;outline:2px solid #bd9147;box-shadow:0 16px 40px #0009, inset 0 0 0 2px #e2bd70}
.pix canvas{width:100%;height:auto;image-rendering:pixelated;display:block}
.pix button{z-index:2}.pix span{font-size:clamp(9px,1.1vw,12px);padding:3px 5px;box-shadow:0 2px 8px #0009}
nav{position:fixed;z-index:30;left:0;right:0;bottom:0;display:flex;gap:5px;justify-content:center;background:#101812f2;border-top:1px solid #53604b;backdrop-filter:blur(16px);padding:7px max(8px,env(safe-area-inset-right)) calc(7px + env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
nav>button{flex:1;max-width:180px;min-width:0;min-height:48px;padding:8px 5px;font:600 13px/1.2 system-ui,sans-serif;text-align:center;background:#1d2921;border-color:#3c4a3c}
nav>button[aria-current="page"]{color:#171b13;background:linear-gradient(180deg,#e5bd70,#bd8d42);border-color:#f0d28b}
#sheet{position:fixed;left:8px;right:8px;bottom:calc(66px + env(safe-area-inset-bottom));max-height:60vh;overflow:auto;background:#17221b;border:1px solid #657052;border-radius:14px;padding:10px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;z-index:29;box-shadow:var(--shadow)}
#sheet[hidden]{display:none}#sheet button{width:100%;margin:0}
details{margin:14px 0}summary{min-height:44px;line-height:44px;color:var(--hot)}
@media(max-width:760px){
 body{font-size:16px;padding-left:max(10px,env(safe-area-inset-left));padding-right:max(10px,env(safe-area-inset-right))}
 main{padding-top:8px}
 .hc-scene-grid{grid-template-columns:minmax(0,1fr);grid-template-areas:"story" "encounter" "actions" "support";gap:11px}
 #top{padding:13px;min-height:0}
 #encounter{padding:9px}
 #list{grid-template-columns:minmax(0,1fr);padding:11px;gap:7px}
 #list button{min-height:48px}
 .pix{border-width:3px!important;outline-width:1px}
 #top>svg[data-hc-interior]{min-height:64px}
}
@media(min-width:761px){
 #top{position:relative}
 #encounter{position:sticky;top:12px}
 #list button{font-size:.97rem}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{transition:none!important;animation:none!important}}
`;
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

// Arrange the current Story state into four always-visible, purpose-built zones.
function arrange(){
 const m=$('m');if(!S||tab!=='Story')return;
 const grid=document.createElement('div'),top=document.createElement('section'),actions=document.createElement('section'),encounter=document.createElement('section'),support=document.createElement('div');
 grid.id='scene-layout';grid.className='hc-scene-grid';
 top.id='top';actions.id='list';encounter.id='encounter';support.id='support';
 actions.setAttribute('aria-label','Available actions');encounter.setAttribute('aria-label','Active encounter and dungeon');
 top.setAttribute('aria-live','polite');
 const nodes=[...m.childNodes];
 nodes.forEach(el=>{
  if(el.nodeType!==1){if(el.textContent&&el.textContent.trim())top.appendChild(el);return}
  if(el.matches('[data-hc-delve],[data-hc-combat],[data-hc-delve-cta]'))encounter.appendChild(el);
  else if(el.matches('button,h3,label,input,select,textarea'))actions.appendChild(el);
  else if(el.matches('section,.life-panel,.exp-card,[data-hc-boards]'))support.appendChild(el);
  else top.appendChild(el);
 });
 // Dialogue and choices are explicitly projected into their dedicated panels.
 // This guards against legacy render wrappers that otherwise leave the scene text detached.
 if(Array.isArray(draft.scene)){
  const dialogue=String(draft.scene[0]||"");
  if(dialogue){
   const existing=[...top.children].find((el)=>el.tagName==='P'&&el.textContent.trim()===dialogue);
   if(existing)existing.dataset.hcSceneDialogue='1';
   else{
    const p=document.createElement('p');p.dataset.hcSceneDialogue='1';p.textContent=dialogue;p.style.display='block';top.appendChild(p);
   }
  }
  const options=Array.isArray(draft.scene[1])?draft.scene[1]:[];
  options.forEach((choice)=>{
   const label=String(choice&&choice[0]||"").trim();
   if(!label||[...actions.querySelectorAll('button')].some(b=>b.textContent.trim()===label))return;
   const b=document.createElement('button');b.type='button';b.textContent=label;
   if(typeof choice[1]==='function')b.onclick=choice[1];
   actions.appendChild(b);
  });
 }
 if(actions.children.length){
  const heading=document.createElement('h3');heading.className='hc-panel-title';heading.textContent=draft.scene?'Choose an approach':(S.fight?'Combat actions':'Available actions');actions.prepend(heading);
 }
 if(encounter.children.length){
  if(!S.fight&&!S.core?.delve?.active&&!encounter.querySelector('[data-hc-delve-cta]')){
   const heading=document.createElement('h3');heading.textContent='Encounter';encounter.prepend(heading);
  }
 }
 if(!S.fight&&!S.dead&&!draft.scene&&!draft.ask&&!S.over&&S.hp<S.max){
  const b=document.createElement('button');b.textContent='Short rest (1 hour)';b.onclick=()=>{msg=[];shortRest()};actions.appendChild(b);
 }
 grid.append(top);
 if(encounter.children.length)grid.append(encounter);
 if(actions.children.length)grid.append(actions);
 if(support.children.length)grid.append(support);
 m.appendChild(grid);
}
function tidyNav(){const n=$('n'),all=[...n.children],main=['Story','Town','Pack','Map'];sheet.innerHTML='';sheet.hidden=true;if(!all.length)return;
 all.forEach(b=>{if(!main.includes(b.textContent))sheet.appendChild(b)});
 [...n.children].forEach(b=>b.setAttribute('aria-current',b.textContent===tab?'page':'false'));
 const more=document.createElement('button');more.textContent='More';more.onclick=()=>{sheet.hidden=!sheet.hidden};n.appendChild(more)}
const prev=draw;
draw=function(){prev();arrange();if(S&&tab==='Save')$('m').appendChild(slotsUI());tidyNav();
 if(valid(S)){S.v=2;put(KEY+'_backup',JSON.stringify(S))}};
draw();
})();