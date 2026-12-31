/* THE HOLLOW CROWN — EXCLUSIVE EXPLORE / DIALOGUE / COMBAT SCREENS
 * Presentation-only adapter. Game rules and action callbacks remain in their owning systems.
 * Loaded after every gameplay/UI module so each redraw is projected into one active mode.
 */
(()=>{
"use strict";
const css=document.createElement("style");
css.textContent=`
.hc-mode-screen{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-areas:none!important;gap:12px;align-content:start;min-height:100%;padding:4px 0 18px}
.hc-mode-screen>#top,.hc-mode-screen>#list,.hc-mode-screen>#encounter,.hc-mode-screen>#support{grid-area:auto!important;width:100%;min-width:0;box-sizing:border-box;margin:0}
.hc-mode-screen>#encounter{position:static!important;top:auto!important;z-index:0}
.hc-mode-screen>.hc-dm-composer{position:relative;z-index:1}
.hc-mode-screen>#top{background:linear-gradient(145deg,#202d25f2,#17221df2);border:1px solid #52604d;border-top:3px solid var(--hot);border-radius:14px;padding:clamp(14px,3vw,24px);box-shadow:var(--shadow)}
.hc-mode-screen>#list{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;background:#1a241e;border:1px solid var(--line);border-radius:14px;padding:14px;align-content:start}
.hc-mode-screen>#list button{width:100%;min-height:50px;margin:0;text-align:left;border-radius:10px}
.hc-dm-composer{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:stretch;background:#111b17;border:1px solid #59654f;border-radius:12px;padding:10px;width:100%;box-sizing:border-box}
.hc-dm-composer input{min-width:0;margin:0;min-height:48px;background:var(--card);border-radius:8px}
.hc-dm-composer button{width:auto;min-width:76px;margin:0;text-align:center;min-height:48px;border-radius:8px}
.hc-dm-composer:focus-within{border-color:var(--hot);box-shadow:0 0 0 2px #e6bd7033}
.hc-mode-screen>.hc-dm-composer{grid-column:1/-1}
@media(max-width:420px){.hc-dm-composer{grid-template-columns:minmax(0,1fr)}.hc-dm-composer button{width:100%}}
.hc-mode-screen .hc-screen-title{margin:0 0 8px;color:#e6bd70}
.hc-mode-screen .hc-screen-subtitle{color:var(--dim);font-size:.92rem;margin:0 0 12px}
.hc-area-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.hc-area-card{min-height:92px!important;display:flex;flex-direction:column;justify-content:center;gap:3px;text-align:left!important;padding:13px!important;background:linear-gradient(145deg,#2b382d,#1b261f)!important;border:1px solid #59654f!important}
.hc-area-card strong{color:#e6bd70;font-size:1rem}
.hc-area-card small{color:var(--dim);font-size:.82rem;font-weight:400}
.hc-area-back{background:transparent!important;border-style:dashed!important;min-height:42px!important}
.hc-dialogue-screen>#top{max-width:820px;margin:0 auto;width:100%;text-align:left}
.hc-dialogue-portrait{display:block;width:clamp(112px,30vw,168px);height:auto;image-rendering:pixelated;border:2px solid #bd9147;border-radius:10px;box-shadow:0 10px 24px #0008;margin:8px auto 16px}
.hc-dialogue-speaker{text-align:center;margin:0 0 12px}
.hc-dialogue-text{font-size:clamp(1.08rem,2.4vw,1.25rem);line-height:1.75;white-space:pre-wrap}
.hc-dialogue-screen>#list{max-width:820px;margin:0 auto;width:100%}
.hc-combat-screen>#top{border-top-color:var(--danger)}
.hc-combat-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
.hc-combat-head h2{margin:0}
.hc-combat-hp{font-variant-numeric:tabular-nums;color:var(--dim);white-space:nowrap}
.hc-combat-track{height:9px;border-radius:9px;background:#080d0a;border:1px solid #52604d;overflow:hidden;margin:6px 0 12px}
.hc-combat-track>i{display:block;height:100%;background:#b95e51}
.hc-combat-targets{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px}
.hc-combat-targets h3{flex-basis:100%;margin:0;color:#e6bd70}
.hc-combat-targets button{flex:1 1 130px;min-width:0;margin:0}
.hc-combat-targets .hc-target-active{border-color:#d4a95d;background:#3b3322}
.hc-combat-targets button:disabled{opacity:.45}
.hc-combat-player>i{background:#78ad8b}
.hc-combat-screen>#support{display:grid;gap:10px}
.hc-combat-screen>#support>[data-hc-combat-rules]{margin:0}
.hc-combat-screen>#encounter:empty{display:none}
.hc-combat-screen>#encounter [data-hc-combat="1"]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.hc-combat-screen>#encounter [data-hc-combat="1"] button{margin:0;min-width:0;text-align:center}
.hc-combat-groups{display:grid;gap:12px}
.hc-combat-group h3{margin:2px 0 5px;color:#e6bd70}
.hc-combat-group>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.hc-combat-group button{min-width:0}
.hc-mode-screen [data-hc-delve="1"]{margin:0!important}
.hc-mode-screen [data-hc-market="1"]{margin-top:0!important}
@media(max-width:520px){.hc-area-grid{grid-template-columns:minmax(0,1fr)}.hc-combat-group>div{grid-template-columns:minmax(0,1fr)}.hc-combat-head{grid-template-columns:minmax(0,1fr)}}
`;
document.head.appendChild(css);
let areaPlace=null,selectedArea=null,wasDelving=false;
const $=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const isDelving=()=>!!(S&&S.core&&S.core.delve&&S.core.delve.active);
const isTown=()=>!!(S&&(S.at==="Emberford"||(typeof CITY!=="undefined"&&!!CITY[S.at])||(typeof SECRET!=="undefined"&&!!SECRET[S.at])));
const currentPlace=()=>isDelving()&&window.HC&&HC.delve&&HC.delve.currentLocationLabel?HC.delve.currentLocationLabel(S):S.at;
const AREA_LABELS={inn:"Inn & Tavern",market:"Market",square:"Town Square",outskirts:"Outskirts",gate:"Town Gate",entrance:"Dungeon Entrance"};
function locationBannerLabel(){
 const detail=isDelving()?String(currentPlace()||"Underground"):AREA_LABELS[selectedArea];
 if(window.HC&&HC.location&&typeof HC.location.current==="function")return HC.location.current(S,detail).label;
 const place=String((S&&S.at)||"Unknown location");
 return detail?place+" — "+detail:place;
}
function syncLocationBanner(){
 if(!S)return;
 if(isDelving()){
  const top=document.querySelector("#top");
  if(top){
   [...top.querySelectorAll("h2,p")].forEach(el=>{
    const value=el.textContent.trim();
    if(value===String(S.at||"")||/^You are in\b/i.test(value))el.remove();
   });
  }
 }
 const title=document.querySelector("#bar b");
 if(!title)return;
 const armor=typeof ac==="function"?ac():"—";
 title.textContent=locationBannerLabel()+" · "+S.hp+"/"+S.max+" HP · AC "+armor+" · "+S.gold+" gp";
}
function collect(id){const el=$(id);return el?[...el.querySelectorAll("button")]:[]}
function category(label){
 const t=String(label||"").trim(),low=t.toLowerCase();
 let routes=[];try{routes=typeof near==="function"?near(S.at):[]}catch(e){}
 if(routes.includes(t)||/world map|open map|travel to /.test(low))return "gate";
 if(/rest|sleep|inn|camp|eat|drink|meal|food|water|provision/.test(low))return "inn";
 if(/buy|sell|trade|market|shop|purchase|merchant/.test(low))return "market";
 if(/speak|talk|chat|greet|look for work|quest|chapter|side story|personal|recruit|companion|contract|report back|ask /.test(low))return "square";
 if(/search|explor|rumou?r|treasure|shard|scout|investigat|hidden|delve|track/.test(low))return "outskirts";
 return "outskirts";
}
function setMenuVisibility(mode){
 const menu=$("bar")?.querySelector('button[aria-label="Open menu"]');
 if(menu)menu.hidden=(mode==="dialogue"||mode==="combat");
 const side=$("side");if(side&&(mode==="dialogue"||mode==="combat"))side.classList.remove("open");
}
function screenShell(mode,nodes){
 const m=$("m");m.replaceChildren();
 const screen=make("div","hc-scene-grid hc-mode-screen "+(mode==="dialogue"?"hc-dialogue-screen":mode==="combat"?"hc-combat-screen":"hc-explore-screen"));
 screen.id="scene-layout";screen.dataset.hcMode=mode;
 nodes.forEach(n=>{if(n)screen.appendChild(n)});
 m.appendChild(screen);setMenuVisibility(mode);
}
function panelNodes(){
 const m=$("m");
 const top=m.querySelector("#top"),list=m.querySelector("#list"),enc=m.querySelector("#encounter"),support=m.querySelector("#support");
 let composer=m.querySelector("#top form.hc-dm-composer")||m.querySelector("form.hc-dm-composer");
 // The scene adapter owns the composer fallback. This keeps typed actions available
 // even when the legacy renderer suppresses its own composer during a transient state.
 if(!composer&&window.HC_OFFLINE_DM&&typeof window.HC_OFFLINE_DM.play==="function"){
  composer=make("form","dm hc-dm-composer");
  const input=make("input"),send=make("button","","Do it");
  input.placeholder="What do you do?";input.setAttribute("aria-label","What do you do?");input.enterKeyHint="send";
  send.type="submit";send.className="dm";
  composer.append(input,send);
  composer.addEventListener("submit",event=>{
   event.preventDefault();
   window.HC_OFFLINE_DM.play(input.value);
  });
 }
 return {top,list,enc,support,composer};
}
function dialogueMode(nodes){
 const {top,list,composer}=nodes;if(!top||!list)return;
 if(composer)composer.remove();
 if(typeof top.onclick==="function")top.click();
 const source=Array.isArray(draft.scene)?draft.scene:[String(draft.scene||""),[]];
 const line=String(source[0]||"");
 const existing=top.querySelector("[data-hc-scene-dialogue],.hc-scene-dialogue")||make("p","hc-dialogue-text",line);
 existing.classList.add("hc-dialogue-text");
 const portrait=typeof window.portrait==="function"&&draft.npc?window.portrait(draft.npc):null;
 const title=make("h2","hc-dialogue-speaker",draft.npc||"A moment");
 top.replaceChildren(title);
 if(portrait){portrait.classList.add("hc-dialogue-portrait");top.appendChild(portrait)}
 top.appendChild(existing);
 list.replaceChildren(make("h3","hc-screen-title","Choose your response"));
 const choices=Array.isArray(source[1])?source[1]:[];
 choices.forEach(choice=>{
  if(!choice||typeof choice[1]!=="function")return;
  const b=make("button","",String(choice[0]||"Continue"));b.type="button";
  b.addEventListener("click",()=>choice[1]());list.appendChild(b);
 });
 screenShell("dialogue",[top,list,composer]);
}
function combatMode(nodes){
 const {top,list,enc,support,composer}=nodes;if(!top||!list)return;
 if(composer)composer.remove();
 const F=S.fight||{},foeData=window.HC_COMBAT_DATA&&window.HC_COMBAT_DATA.FOES&&window.HC_COMBAT_DATA.FOES[F.key],enemies=window.HC&&HC.combatRules&&HC.combatRules.enemies?HC.combatRules.enemies(S):(F.enemies||[F]),target=F.targetEnemyId||((enemies[0]||{}).id),selected=enemies.find(e=>e.id===target)||enemies[0]||F,enemy=String(selected.n||selected.name||selected.key||"Opponent"),maxEnemy=Math.max(1,Number(selected.max)||Number(selected.top)||(foeData&&Number(foeData[1]))||Number(selected.hp)||1),enemyHp=Math.max(0,Number(selected.hp)||0);
 const head=make("div","hc-combat-head");
 const h=make("h2","",enemy);const hp=make("div","hc-combat-hp",enemyHp+" / "+maxEnemy+" HP");head.append(h,hp);
 const bar=make("div","hc-combat-track");const fill=make("i");fill.style.width=Math.max(0,Math.min(100,enemyHp/maxEnemy*100))+"%";bar.appendChild(fill);
 const targetPicker=make("section","hc-combat-targets");if(enemies.length>1){targetPicker.appendChild(make("h3","","Targets"));enemies.forEach(e=>{const b=make("button",e.id===target?"hc-target-active":"",e.n+" · "+Math.max(0,Number(e.hp)||0)+"/"+(Number(e.max)||Number(e.hp)||1)+" HP");b.disabled=!!e.defeated||Number(e.hp)<=0;b.addEventListener("click",()=>{if(window.HC&&HC.combatRules)HC.combatRules.selectTarget(S,e.id);if(typeof save==="function")save();if(typeof draw==="function")draw()});targetPicker.appendChild(b)});}
 const player=make("div","hc-combat-player");const ph=make("div","hc-combat-hp",S.name+" · "+S.hp+" / "+S.max+" HP · AC "+(typeof ac==="function"?ac():"—"));player.appendChild(ph);
 const pbar=make("div","hc-combat-track");pbar.classList.add("hc-combat-player");const pf=make("i");pf.style.width=Math.max(0,Math.min(100,(Number(S.hp)||0)/Math.max(1,Number(S.max)||1)*100))+"%";pbar.appendChild(pf);player.appendChild(pbar);
 const logs=top.querySelector(".log");
 top.replaceChildren(head,bar,player);if(enemies.length>1)top.appendChild(targetPicker);if(logs)top.appendChild(logs);
 const rule=support&&support.querySelector("[data-hc-combat-rules]");
 support?.replaceChildren();if(rule)support.appendChild(rule);
 const tactics=enc&&enc.querySelector('[data-hc-combat="1"]');
 enc?.replaceChildren();if(tactics){const wrap=make("section","","");wrap.appendChild(tactics);enc.appendChild(wrap)}
 list.replaceChildren(make("h3","hc-screen-title","Combat actions"));
 const sourceButtons=nodes._combatButtons||[];
 const groups=[
  ["Actions",/attack|weapon|strike|guard|shove|feint|grapple|help|hide|search|ready/i],
  ["Spells",/cast |fire bolt|magic missile|burning hands|healing word|cure wounds|shield of faith|eldritch|ray of frost|sacred flame|vicious mockery|thunderwave|scorching ray|shatter|moonbeam|fireball|lightning bolt|call lightning|spirit guardians|vampiric touch/i],
  ["Bonus actions and items",/rage|second wind|potion|healing|bonus/i],
  ["Movement and turn",/dash|sprint|disengage|withdraw|dodge|move |flee|run|end turn|death save|interact/i]
 ];
 const buckets=groups.map(()=>[]);
 sourceButtons.forEach(b=>{const label=b.textContent.trim();let index=groups.findIndex(g=>g[1].test(label));if(index<0)index=0;buckets[index].push(b)});
 buckets.forEach((items,i)=>{if(!items.length)return;const section=make("section","hc-combat-group");section.appendChild(make("h3","",groups[i][0]));const row=make("div");items.forEach(b=>row.appendChild(b));section.appendChild(row);list.appendChild(section)});
 if(enc&&enc.children.length)enc.hidden=false;else if(enc)enc.hidden=true;
 if(support&&support.children.length)support.hidden=false;else if(support)support.hidden=true;
 screenShell("combat",[top,enc,list,support,composer]);
}
function areaButton(parent,key,label,description){
 const b=make("button","hc-area-card");const strong=make("strong","",label),small=make("small","",description);b.append(strong,small);b.addEventListener("click",()=>{selectedArea=key;draw()});parent.appendChild(b);
}
function exploreMode(nodes){
 const {top,list,enc,composer}=nodes;if(!top||!list)return;
 const delving=isDelving();
 if(areaPlace!==S.at||wasDelving!==delving){areaPlace=S.at;selectedArea=null}
 wasDelving=delving;
 const buttons=collect("list").filter(b=>b.textContent.trim()&&!b.disabled);
 const buckets={inn:[],market:[],square:[],outskirts:[],gate:[]};
 buttons.forEach(b=>{const key=category(b.textContent);buckets[key].push(b)});
 const cta=enc&&enc.querySelector("[data-hc-delve-cta]");
 let delvePanel=$("m").querySelector("[data-hc-delve]");
 if(delving&&!delvePanel&&window.HC&&HC.delve&&typeof HC.delve.renderPanelHtml==="function"){
  const holder=document.createElement("div");
  holder.innerHTML=HC.delve.renderPanelHtml(S);
  delvePanel=holder.querySelector("[data-hc-delve]");
 }
 if(delving||delvePanel){
  const encounter=enc||make("section");
  encounter.id="encounter";
  encounter.hidden=false;
  encounter.style.display="block";
  encounter.removeAttribute("hidden");
  if(delvePanel){
   delvePanel.hidden=false;
   delvePanel.style.display="block";
   delvePanel.removeAttribute("hidden");
   if(!encounter.contains(delvePanel))encounter.replaceChildren(delvePanel);
  }
  const roomActions=buttons.filter(b=>!delvePanel||!delvePanel.contains(b));
  list.replaceChildren(make("h3","hc-screen-title","Explore this area"));
  roomActions.forEach(b=>list.appendChild(b));
  screenShell("explore",[top,encounter,list,composer]);
  return;
 }
 if(!selectedArea){
  list.replaceChildren(make("h2","hc-screen-title","Where do you want to go?"));
  const grid=make("div","hc-area-grid");
  const areas=isTown()?[
   ["inn","Inn & tavern","Rest, food and shelter"],
   ["market","Market","Buy, sell and trade"],
   ["square","Town square","People, work and local stories"],
   ["outskirts","Outskirts","Search, investigate and explore"],
   ["gate","Town gate","Travel to another discovered place"]
  ]:[
   ["inn","Camp","Rest and manage provisions"],
   ["square","Nearby people","Speak with people you encounter"],
   ["outskirts","Surroundings","Search and investigate this area"],
   ["gate","Trail","Travel to another discovered place"]
  ];
  areas.forEach(a=>areaButton(grid,...a));
  if(cta)areaButton(grid,"entrance","Discovered entrance","An entrance you have already found");
  list.appendChild(grid);
  if(enc){enc.hidden=true}
  screenShell("explore",[top,list,composer]);
  return;
 }
 const names={inn:isTown()?"Inn & tavern":"Camp",market:"Market",square:isTown()?"Town square":"Nearby people",outskirts:isTown()?"Outskirts":"Surroundings",gate:isTown()?"Town gate":"Trail",entrance:"Dungeon entrance"};
 list.replaceChildren();
 const back=make("button","hc-area-back","← Back to areas");back.addEventListener("click",()=>{selectedArea=null;draw()});list.appendChild(back);
 list.appendChild(make("h2","hc-screen-title",names[selectedArea]||"Explore"));
 if(selectedArea==="entrance"){
  if(cta){list.appendChild(cta)}
  else list.appendChild(make("p","dim","There is no discovered entrance here."));
 }else{
  buckets[selectedArea].forEach(b=>list.appendChild(b));
  if(selectedArea==="outskirts"&&window.HC&&HC.delve&&typeof HC.delve.isEntranceDiscovered==="function"&&!HC.delve.isEntranceDiscovered(S,S.at)){
   S.delveSearches=S.delveSearches&&typeof S.delveSearches==="object"?S.delveSearches:{};
   const searchedToday=S.delveSearches[S.at]===S.day;
   if(!searchedToday){
    const search=make("button","","Search for a hidden entrance (Wisdom DC 14)");
    search.addEventListener("click",()=>{
     S.delveSearches=S.delveSearches&&typeof S.delveSearches==="object"?S.delveSearches:{};
     S.delveSearches[S.at]=S.day;
     if(typeof advanceWorldTime==="function")advanceWorldTime(30,"Searching for a hidden entrance.");
     const found=typeof check==="function"&&check(4,14,"Search for a hidden entrance");
     if(found&&HC.delve.discoverEntrance(S,S.at).ok){
      if(typeof note==="function")note("Discovered a dungeon entrance at "+S.at+".");
      if(typeof say==="function")say("You uncover a concealed entrance nearby. It is now marked as a known place on your map.");
     }else if(typeof say==="function")say("You find no sign of a hidden entrance here today.");
     if(typeof save==="function")save();draw();
    });
    list.appendChild(search);
   }else list.appendChild(make("p","dim","You have searched this area today. There are no further leads."));
  }
  if(selectedArea==="outskirts"&&cta){
   const enter=make("button","","Go to the discovered dungeon entrance");enter.addEventListener("click",()=>{selectedArea="entrance";draw()});list.appendChild(enter);
  }
  if(selectedArea==="market"&&window.HC&&HC.trade&&typeof HC.trade.renderMarketHtml==="function"){
   const market=document.createElement("div");market.innerHTML=HC.trade.renderMarketHtml(S,S.at);if(market.firstElementChild)list.appendChild(market.firstElementChild);
  }
  if(selectedArea==="gate"){
   const map=make("button","","Open the world map");map.addEventListener("click",()=>{selectedArea=null;tab="Map";msg=[];draw()});list.appendChild(map);
  }
  if(!buckets[selectedArea].length&&!(selectedArea==="market"&&list.querySelector("[data-hc-market]"))&&selectedArea!=="gate")list.appendChild(make("p","dim","Nothing requires your attention here right now."));
 }
 if(enc){enc.hidden=true}
 screenShell("explore",[top,list,composer]);
}
// Combat supersedes an interrupted conversation; do not restore stale dialogue after the fight.
function dismissDialogueForCombat(){
 if(typeof draft==="object"&&draft){draft.scene=null;draft.npc=null;draft.ask=null}
}
if(typeof window.fight==="function"&&!window.fight.__hcSceneWrapped){
 const originalFight=window.fight;
 const wrappedFight=function(){dismissDialogueForCombat();return originalFight.apply(this,arguments)};
 wrappedFight.__hcSceneWrapped=true;
 window.fight=wrappedFight;
}
if(window.HC&&HC.delve&&typeof HC.delve.startCombatEncounter==="function"&&!HC.delve.startCombatEncounter.__hcSceneWrapped){
 const originalDelveCombat=HC.delve.startCombatEncounter;
 const wrappedDelveCombat=function(){dismissDialogueForCombat();return originalDelveCombat.apply(this,arguments)};
 wrappedDelveCombat.__hcSceneWrapped=true;
 HC.delve.startCombatEncounter=wrappedDelveCombat;
}
const previous=window.draw;
if(typeof previous!=="function")return;
window.draw=function(){
 previous();
 if(!S)return;
 if(S.fight&&tab!=="Story")tab="Story";
 // An active delve is the current scene, even if a stale or previous tab is selected.
 // Keep its Explore/Dialogue shell mounted rather than returning to the legacy tab layout.
 if(tab!=="Story"&&!isDelving()){setMenuVisibility("explore");syncLocationBanner();return}
 const nodes=panelNodes();
 if(nodes.top&&nodes.list){
  if(S.fight){
   nodes._combatButtons=[...nodes.list.querySelectorAll("button")];
   combatMode(nodes);
  }else if(Array.isArray(draft.scene)&&!draft.ask){
   dialogueMode(nodes);
  }else exploreMode(nodes);
 }
 syncLocationBanner();
};
window.HC_SCENE_UI={version:1,get mode(){return S&&S.fight?"combat":Array.isArray(draft.scene)&&!draft.ask?"dialogue":"explore"},get area(){return selectedArea}};
window.draw();
})();
