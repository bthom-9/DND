/* Persistent time, economy, survival and encumbrance systems. */
(function(){
"use strict";
if(typeof S==="undefined"||typeof draw!=="function")return;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function initSystems(){
 if(!S)return;
 S.time=S.time&&typeof S.time==="object"?S.time:{};
 if(!Number.isFinite(S.time.elapsed)){
  const day=Math.max(1,Number(S.day)||1);
  S.time.elapsed=(day-1)*1440+480;
 }
 S.time.elapsed=Math.max(0,Math.floor(S.time.elapsed));
 S.time.minute=S.time.elapsed%1440;
 S.day=1+Math.floor(S.time.elapsed/1440);
 const legacyRations=S.travel&&Number.isFinite(Number(S.travel.provisions))?Math.max(0,Number(S.travel.provisions)):6;
 S.food=Number.isFinite(S.food)?Math.max(0,S.food):legacyRations;
 S.water=Number.isFinite(S.water)?Math.max(0,S.water):legacyRations;
 S.inventory=Array.isArray(S.inventory)?S.inventory:[];
 S.economyLog=Array.isArray(S.economyLog)?S.economyLog:[];
 if(!Number.isFinite(S.lastGold))S.lastGold=Number(S.gold)||0;
 S.carryCapacity=Number.isFinite(S.carryCapacity)?S.carryCapacity:Math.max(30,(Number(S.st&&S.st[0])||10)*15);
 if(S.travel)S.travel.provisions=Math.min(S.food,S.water);
}
function clockLabel(){
 initSystems();const m=S.time.minute,h=Math.floor(m/60),mi=m%60;
 return String(h).padStart(2,"0")+":"+String(mi).padStart(2,"0");
}
function phase(){
 const h=Math.floor(S.time.minute/60);
 return h<5?"Late night":h<7?"Dawn":h<12?"Morning":h<17?"Afternoon":h<20?"Dusk":h<22?"Evening":"Night";
}
function advanceWorldTime(minutes,reason){
 initSystems();
 if(window.HC&&HC.time){
  const summary=HC.time.advance(S,minutes,reason,{
   onDay(day){
    if(window.HC&&HC.world){
     HC.world.tickDay(day,S);
     return;
    }
    if(S.world&&Array.isArray(S.world.events)){
     const events=[["Rain","Rain slows the roads; people seek shelter."],["Market","A travelling market arrives."],["Festival","A local festival fills the streets."],["Rumour","A rumour spreads along the trade roads."],["Quiet","The settlement settles into an unusually quiet day."]];
     const e=events[(day-1)%events.length];S.world.weather=e[0];S.world.event=e[1];S.world.events.unshift({day,name:e[0],text:e[1]});S.world.events=S.world.events.slice(0,12);
    }
   }
  });
  if(summary&&summary.daysPassed>0){
   if(summary.hungry&&typeof say==="function")say("Days without food: "+summary.hungry+". You feel weak.");
   if(summary.thirsty&&typeof say==="function")say("Days without water: "+summary.thirsty+". You are dehydrated.");
   if(typeof note==="function")note("Time passes: "+summary.daysPassed+" day(s). "+(reason||""));
  }
  if(typeof save==="function")save();
  return summary;
 }
 const oldDay=S.day;S.time.elapsed+=Math.max(0,Math.floor(minutes));S.time.minute=S.time.elapsed%1440;S.day=1+Math.floor(S.time.elapsed/1440);
 const passed=S.day-oldDay;
 if(passed>0){
  for(let i=1;i<=passed;i++){
   if(S.food>0)S.food--;else S.hp=Math.max(1,(S.hp||1)-2);
   if(S.water>0)S.water--;else S.hp=Math.max(1,(S.hp||1)-3);
  }
 }
 if(S.travel)S.travel.provisions=Math.min(S.food,S.water);
 if(S.world)S.world.lastDay=S.day;
 if(typeof save==="function")save();
}
const foodWeight=1,waterWeight=2;
const itemWeights={"Phoenix Feather":0.1,"Tide Charm":0.5,"Moonmilk Pendant":0.2,"Mossbell Fragment":0.5,"Conclave Hammer":8,"Tideglass Pendant":0.2};
function weight(){
 initSystems();
 if(window.HC&&HC.inventory)return HC.inventory.weight(S);
 let w=S.food*foodWeight+S.water*waterWeight+(S.potions||0)*0.5+(S.gold||0)*0.02;
 (S.items||[]).forEach(n=>w+=itemWeights[n]??2);
 (S.gearOwned||[]).forEach(n=>{if(!(S.items||[]).includes(n))w+=5});
 const mw={iron:2,wood:1,leather:0.5,cloth:0.2,salt:0.5};
 Object.keys(mw).forEach(k=>w+=(S.materials&&S.materials[k]||0)*mw[k]);
 (S.inventory||[]).forEach(x=>w+=(Number(x.weight)||1)*(Number(x.qty)||1));
 return Math.round(w*10)/10;
}
function addLog(t){S.economyLog.unshift({day:S.day,time:clockLabel(),text:t});S.economyLog=S.economyLog.slice(0,50);if(typeof note==="function")note(t)}
function recordGold(){const now=Number(S.gold)||0,delta=now-(Number(S.lastGold)||0);if(delta){addLog((delta>0?"Received ":"Spent ")+Math.abs(delta)+" gold.");S.lastGold=now;save()}}
function addItem(name,qty,unitWeight,type){
 initSystems();const id=String(name).toLowerCase().replace(/[^a-z0-9]+/g,"-");
 let x=S.inventory.find(v=>v.id===id);if(x)x.qty+=qty;else S.inventory.push({id,name,qty,weight:unitWeight,type:type||"gear"});
 addLog("Added "+qty+" × "+name+" to inventory.");
}
function consume(field,n,label){
 initSystems();if(S[field]<n)return false;S[field]-=n;addLog("Used "+n+" "+label+".");if(S.travel)S.travel.provisions=Math.min(S.food,S.water);return true;
}
function buySupplies(kind){
 initSystems();
 const catalog={rations:{name:"Food rations",cost:4,qty:3,weight:1},water:{name:"Waterskin refill",cost:2,qty:3,weight:2},potion:{name:"Healing potion",cost:25,qty:1,weight:.5}};
 const x=catalog[kind];if(!x)return;
 if(S.gold<x.cost){say("Not enough gold.");return}
 S.gold-=x.cost;S.lastGold=S.gold;
 if(kind==="rations")S.food+=x.qty;
 else if(kind==="water")S.water+=x.qty;
 else S.potions=(S.potions||0)+1;
 if(S.travel)S.travel.provisions=Math.min(S.food,S.water);
 addLog("Purchased "+x.name+" for "+x.cost+" gold.");window.nextCost=(window.HC&&HC.ACTION_COSTS.buy_supplies)||10;go();
}
function useSupplies(){
 initSystems();scene("Consume one food ration and one water unit? This takes 15 minutes.",[
 ["Eat and drink",function(){if(!consume("food",1,"food ration")){say("You have no food rations.");return go()}if(!consume("water",1,"water unit")){S.food++;say("You have no water. The ration is retained.");return go()}advanceWorldTime(15,"A meal and water break.");go()}],
 ["Cancel",go]
 ]);
}
function resourcesPanel(){
 initSystems();const w=weight(),cap=S.carryCapacity,over=w>cap;
 return '<section class="life-panel"><small>CHARACTER RESOURCES</small><p><b>Day '+S.day+' · '+clockLabel()+' · '+phase()+'</b></p><p>Gold: <b>'+S.gold+'</b> · Food: <b>'+S.food+'</b> rations · Water: <b>'+S.water+'</b> units</p><p>Carry weight: <b>'+w.toFixed(1)+' / '+cap+' lb</b> '+(over?'<b class="overload">OVER CAPACITY</b>':'')+'</p></section>';
}
function suppliesPanel(){
 initSystems();const w=weight(),cap=S.carryCapacity;
 let h='<h2>Inventory &amp; supplies</h2>'+resourcesPanel();
 h+='<section class="life-panel"><h3>Food and water</h3><p>Food rations: '+S.food+' · Water units: '+S.water+'</p>'+btn("Eat and drink (15 minutes)",useSupplies)+btn("Buy 3 food rations (4 gold)",()=>buySupplies("rations"))+btn("Refill water: 3 units (2 gold)",()=>buySupplies("water"))+'</section>';
 h+='<section class="life-panel"><h3>Money and carrying capacity</h3><p>Gold: '+S.gold+' gp · Each coin contributes 0.02 lb.</p><p>Current load: '+w.toFixed(1)+' lb of '+cap+' lb capacity.</p><p class="dim">Capacity is 15 lb per point of Strength, with a 30 lb minimum. Food, water, potions, treasure, equipment, materials and coins all count.</p></section>';
 h+='<section class="life-panel"><h3>Carried items</h3>';
 if(!S.inventory.length&&!(S.items||[]).length&&!(S.gearOwned||[]).length)h+='<p>No carried items recorded yet.</p>';
 S.inventory.forEach(x=>h+='<p>'+x.qty+' × '+x.name+' · '+(x.weight*x.qty).toFixed(1)+' lb</p>');
 (S.items||[]).forEach(n=>h+='<p>'+n+' · '+(itemWeights[n]??2)+' lb</p>');
 (S.gearOwned||[]).forEach(n=>{if(!(S.items||[]).includes(n))h+='<p>'+n+' · 5 lb (estimated)</p>'});
 h+='<p>Healing potions: '+(S.potions||0)+' · '+(((S.potions||0)*.5).toFixed(1))+' lb</p></section>';
 h+='<section class="life-panel"><h3>Materials</h3><p>Iron '+(S.materials.iron||0)+' · Wood '+(S.materials.wood||0)+' · Leather '+(S.materials.leather||0)+' · Cloth '+(S.materials.cloth||0)+' · Salt '+(S.materials.salt||0)+'</p></section>';
 h+='<section class="life-panel"><h3>Recent transactions</h3>'+(S.economyLog.length?S.economyLog.slice(0,20).map(x=>'<p>Day '+x.day+' · '+x.time+' — '+esc(x.text)+'</p>').join(""):'<p>No transactions recorded.</p>')+'</section>';
 return h;
}
const oldGo=go;
go=function(){initSystems();recordGold();const cost=Number.isFinite(Number(window.nextCost))?Number(window.nextCost):0;window.nextCost=undefined;if(cost>0)advanceWorldTime(cost,"");oldGo()};
const oldTurn=turn;
turn=function(action){const before=Number(S.gold)||0;advanceWorldTime(1,"A combat round.");oldTurn(action);if((Number(S.gold)||0)!==before){recordGold();save()}};
const oldDraw=draw;
draw=function(){
 initSystems();oldDraw();
 if(!S)return;
 const nav=$("n");
 if(nav&&!nav.innerHTML.includes("Supplies"))nav.innerHTML+='<button onclick="tab=\'Supplies\';msg=[];draw();window.scrollTo(0,0)">Supplies</button>';
 if(tab==="Supplies")$("m").innerHTML=suppliesPanel();
 else if(tab==="Hero")$("m").innerHTML+=resourcesPanel();
 else if(tab==="Story")$("m").innerHTML=resourcesPanel()+$("m").innerHTML;
};
initSystems();
window.advanceWorldTime=advanceWorldTime;
window.clockLabel=clockLabel;
window.phaseOfDay=phase;
const style=document.createElement("style");style.textContent=".overload{color:#b3261e}.life-panel{line-height:1.45}.life-panel h3{margin-top:0}";document.head.appendChild(style);
draw();
})();