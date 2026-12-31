/* The Hollow Crown — persistent grid tactics for combat. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root&&root.HC&&root.document)api.attach(root.HC,root);
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const WIDTH=12,HEIGHT=8,CELL_FEET=5,WALLS=[{x:5,y:0},{x:5,y:1},{x:5,y:2}],COVER=[{x:7,y:2},{x:7,y:3},{x:8,y:5},{x:8,y:6},{x:9,y:2}];
 const key=(x,y)=>x+","+y,inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<WIDTH&&y<HEIGHT;
 function attach(HC,env){
  env=env||(typeof window!=="undefined"?window:globalThis);
  if(HC.tactics&&HC.tactics.__gridTactics)return HC.tactics;
  const emit=(n,p)=>{if(HC.bus&&typeof HC.bus.emit==="function")HC.bus.emit(n,p)};
  function initialize(s){
   const c=s&&s.fight&&s.fight.combat;if(!c)return null;if(c.tacticalMap&&c.tacticalMap.version===1)return c.tacticalMap;
   const units={hero:{id:"hero",name:s.name||"You",kind:"hero",x:1,y:4}};
   const party=Array.isArray(s.party)&&s.party.length?s.party:(s.pal?[{name:s.pal}]:[]);
   party.forEach((p,i)=>{if(!p||!p.name||p.status==="departed"||p.active===false||p.combatStatus==="unconscious"||Number(p.hp)<=0)return;const a=c.order.find(v=>v.id==="companion:"+i);if(a)units[a.id]={id:a.id,name:p.name,kind:"companion",x:1,y:Math.max(0,3-i)}});
   const foes=Array.isArray(s.fight.enemies)?s.fight.enemies:[];
   const spawn=[{x:10,y:2},{x:10,y:4},{x:10,y:6},{x:9,y:7},{x:11,y:1},{x:9,y:0}];foes.filter(e=>!e.defeated&&Number(e.hp)>0).forEach((e,i)=>{const p=spawn[i%spawn.length];units[e.id]={id:e.id,name:e.n||e.name||"Enemy",kind:"enemy",x:p.x,y:p.y}});
   c.tacticalMap={version:1,width:WIDTH,height:HEIGHT,cellFeet:CELL_FEET,units,walls:WALLS.map(p=>({...p})),cover:COVER.map(p=>({...p})),selectedActor:"hero"};
   emit("combat:map_initialized",{width:WIDTH,height:HEIGHT,cellFeet:CELL_FEET,units:Object.keys(units).length});return c.tacticalMap;
  }
  function mapFor(s){const c=s&&s.fight&&s.fight.combat;return c&&(c.tacticalMap||initialize(s))}
  function unit(s,id){const m=mapFor(s);return m&&m.units[id||"hero"]||null}
  function blocked(m,x,y){return m.walls.some(p=>p.x===x&&p.y===y)||m.cover.some(p=>p.x===x&&p.y===y)}
  function occupied(m,x,y,except){return Object.values(m.units).some(u=>u.id!==except&&u.x===x&&u.y===y)}
  function path(m,start,goal,id){
   const q=[{x:start.x,y:start.y,path:[]}],seen=new Set([key(start.x,start.y)]);
   while(q.length){const cur=q.shift();if(cur.x===goal.x&&cur.y===goal.y)return cur.path;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=cur.x+dx,y=cur.y+dy,k=key(x,y);
     if(!inside(x,y)||seen.has(k)||blocked(m,x,y)||occupied(m,x,y,id))continue;
     seen.add(k);q.push({x,y,path:cur.path.concat([{x,y}])});
    }
   }return null;
  }
  function moveTo(s,x,y,id){
   const c=s&&s.fight&&s.fight.combat,m=mapFor(s),actor=id||"hero",u=m&&m.units[actor];
   if(!c||!m||!u||c.currentActor!==actor||!c.actorResources||!c.actorResources[actor])return {ok:false,reason:"It is not this character's turn."};
   if(!inside(x,y)||blocked(m,x,y)||occupied(m,x,y,actor))return {ok:false,reason:"That space is blocked."};
   const route=path(m,u,{x,y},actor);if(!route)return {ok:false,reason:"No clear path to that space."};
   const feet=route.length*CELL_FEET,r=c.actorResources[actor];if(feet>Number(r.movement||0))return {ok:false,reason:"Not enough movement remaining."};
   if(!route.length)return {ok:true,feet:0,path:[]};const from={x:u.x,y:u.y};u.x=x;u.y=y;r.movement-=feet;
   emit("combat:position_changed",{actor,from,to:{x,y},feet,remaining:r.movement,path:route});
   if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();return {ok:true,feet,path:route,remaining:r.movement};
  }
  function distance(s,a,b){const x=typeof a==="string"?unit(s,a):a,y=typeof b==="string"?unit(s,b):b;return x&&y?Math.max(Math.abs(x.x-y.x),Math.abs(x.y-y.y))*CELL_FEET:Infinity}
  function lineOfSight(s,a,b){
   const m=mapFor(s),u=typeof a==="string"?unit(s,a):a,v=typeof b==="string"?unit(s,b):b;if(!m||!u||!v)return false;
   let x=u.x,y=u.y,dx=Math.abs(v.x-u.x),dy=Math.abs(v.y-u.y),sx=u.x<v.x?1:-1,sy=u.y<v.y?1:-1,err=dx-dy;
   while(!(x===v.x&&y===v.y)){const e=2*err;if(e>-dy){err-=dy;x+=sx}if(e<dx){err+=dx;y+=sy}if(x===v.x&&y===v.y)break;if(m.walls.some(p=>p.x===x&&p.y===y))return false}return true;
  }
  function coverTo(s,from,to){
   const m=mapFor(s),a=typeof from==="string"?unit(s,from):from,b=typeof to==="string"?unit(s,to):to;
   if(!m||!a||!b||!lineOfSight(s,a,b))return "blocked";
   let x=a.x,y=a.y,dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),sx=a.x<b.x?1:-1,sy=a.y<b.y?1:-1,err=dx-dy,intersections=0;
   while(!(x===b.x&&y===b.y)){
    const e=2*err;if(e>-dy){err-=dy;x+=sx}if(e<dx){err+=dx;y+=sy}
    if(x===b.x&&y===b.y)break;
    if(m.cover.some(p=>p.x===x&&p.y===y))intersections++;
   }
   const adjacentCover=m.cover.some(p=>Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=1&&Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y))>1);
   if(adjacentCover)return "half";
   if(intersections>=2)return "three-quarters";
   if(intersections===1)return "half";
   return "none";
  }
  function approach(s,actorId,targetId,reach){
   const m=mapFor(s),c=s&&s.fight&&s.fight.combat,actor=actorId||c&&c.currentActor,target=targetId||"hero",from=m&&m.units[actor],to=m&&m.units[target],r=c&&c.actorResources&&c.actorResources[actor],maxReach=Math.max(CELL_FEET,Number(reach)||CELL_FEET);
   if(!m||!c||!from||!to||!r||c.currentActor!==actor)return {ok:false,reason:"The combatant cannot move now."};
   if(distance(s,actor,target)<=maxReach)return {ok:true,moved:false,alreadyInReach:true,remaining:r.movement};
   const candidates=[];
   for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
    if(blocked(m,x,y)||occupied(m,x,y,actor))continue;
    const route=path(m,from,{x,y},actor);if(!route)continue;
    const feet=route.length*CELL_FEET;if(feet>Number(r.movement||0))continue;
    const targetDistance=Math.max(Math.abs(x-to.x),Math.abs(y-to.y))*CELL_FEET;
    const cover=coverTo(s,target,{x,y}),coverScore=cover==="three-quarters"?2:cover==="half"?1:0;
    candidates.push({x,y,feet,route,targetDistance,coverScore});
   }
   // Prefer a square in melee reach; otherwise advance to the closest reachable
   // square so distant enemies make progress over successive turns.
   candidates.sort((a,b)=>(a.targetDistance<=maxReach?0:1)-(b.targetDistance<=maxReach?0:1)
    ||a.targetDistance-b.targetDistance||a.feet-b.feet||b.coverScore-a.coverScore||a.y-b.y||a.x-b.x);
   if(!candidates.length)return {ok:false,reason:"No reachable square is available within movement.",blocked:true};
   const best=candidates[0],result=moveTo(s,best.x,best.y,actor);
   return Object.assign({moved:!!result.ok,goal:{x:best.x,y:best.y},cover:coverTo(s,target,{x:best.x,y:best.y})},result);
  }
  function renderHtml(s){
   const m=mapFor(s),c=s&&s.fight&&s.fight.combat;if(!m||!c)return "";const at={};Object.values(m.units).forEach(u=>{at[key(u.x,u.y)]=u});let cells="";
   for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
    const u=at[key(x,y)],wall=m.walls.some(p=>p.x===x&&p.y===y),cover=m.cover.some(p=>p.x===x&&p.y===y),glyph=u?(u.kind==="hero"?"H":u.kind==="companion"?"A":u.kind==="downed"?"D":"E"):(wall?"■":cover?"▧":"·"),label=u?u.name+(u.kind==="downed"?" (unconscious)":""):(wall?"Wall":cover?"Cover":"Move to "+(x+1)+","+(y+1)),can=!u&&!wall&&!cover&&c.currentActor==="hero";
    cells+='<button type="button" aria-label="'+String(label).replace(/[&<>"]/g,"")+'" title="'+String(label).replace(/[&<>"]/g,"")+'" '+(can?'onclick="if(window.HC&&HC.tactics){HC.tactics.moveTo(S,'+x+','+y+');}"':"disabled")+' style="min-width:0;aspect-ratio:1;border:1px solid #625b4e;border-radius:3px;padding:0;background:'+(u?(u.kind==="hero"?"#245d78":u.kind==="enemy"?"#873b36":u.kind==="downed"?"#56514a":"#80652e"):wall?"#39352f":cover?"#726b59":"#1d2828")+';color:#f6edda;font-weight:700;font-size:clamp(10px,2.8vw,15px)">'+glyph+'</button>';
   }
   const hero=m.units.hero,pending=c.pendingOpportunityAttack;
   const reactionPrompt=pending?'<aside data-hc-opportunity-prompt="1" style="margin:8px 0;padding:10px;border:1px solid var(--accent,#b89a63);border-radius:8px"><strong>Opportunity attack</strong><p>'+String(pending.name||"Enemy").replace(/[&<>"]/g,"")+' is leaving your reach. Spend your reaction?</p><button type="button" onclick="HC.combatRules.resolveOpportunityAttack(S,true)">Make attack</button> <button type="button" onclick="HC.combatRules.resolveOpportunityAttack(S,false)">Decline</button></aside>':"";
   const heroResources=c.actorResources&&c.actorResources.hero||{},dashControl=c.currentActor==="hero"?'<div style="display:flex;gap:8px;align-items:center;margin:8px 0"><button type="button" data-hc-dash="1" '+(heroResources.action?'':'disabled')+' onclick="if(window.HC&&HC.combatRules){HC.combatRules.dash(S)}">Dash (+'+(Number(s.speed)||30)+' ft movement)</button><span class="dim">Action: '+(heroResources.action?'available':'used')+'</span></div>':"";
   return '<section data-hc-tactical-map="1" style="margin:12px 0;padding:10px;border:1px solid var(--line,#665);border-radius:12px;background:var(--card,#20201d)"><h3 style="margin:0 0 6px">Tactical map</h3>'+reactionPrompt+dashControl+'<p class="dim" style="margin:0 0 8px">Grid: 5 ft per square · Hero: '+(hero.x+1)+','+(hero.y+1)+' · Tap an empty square to move</p><div role="group" aria-label="Combat map" style="display:grid;grid-template-columns:repeat('+m.width+',minmax(0,1fr));gap:2px;touch-action:manipulation">'+cells+'</div><p class="dim" style="font-size:.82em;margin:7px 0 0">H Hero · A Ally · D Downed ally · E Enemy · ■ Wall · ▧ Cover · Movement remaining: '+(heroResources.movement||0)+' ft</p></section>';
  }
  const api={__gridTactics:true,width:WIDTH,height:HEIGHT,cellFeet:CELL_FEET,initialize,moveTo,approach,unit,distance,lineOfSight,coverTo,renderHtml,canTarget:(s,a,b,r)=>distance(s,a,b)<=Number(r)&&lineOfSight(s,a,b)};
  HC.tactics=api;return api;
 }
 return {attach,WIDTH,HEIGHT,CELL_FEET};
});
