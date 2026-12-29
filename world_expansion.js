/* THE HOLLOW CROWN — WORLD SYSTEMS EXPANSION
 * Additive systems; original campaign scenes and endings remain untouched.
 * All persistent state is stored in the existing local save object.
 */
(function(){
"use strict";
const tabs=["Companions","Quests","World","Codex","Workshop","Settings"];
const factions=[
 {id:"wardens",name:"The Roadwardens",home:"Emberford",desc:"Keepers of roads, ferries and safe passage.",good:"They share route warnings and offer safer travel.",bad:"Their patrols refuse to guide you."},
 {id:"conclave",name:"The Ember Conclave",home:"Greyhall",desc:"Smiths, scholars and keepers of old craft.",good:"They teach useful recipes and offer rare materials.",bad:"Their workshops remain closed to you."},
 {id:"tidebound",name:"The Tidebound",home:"Saltmarrow",desc:"Sailors, healers and the people of the coast.",good:"They provide aid and coastal supplies.",bad:"Their harbours become difficult to use."},
 {id:"freefolk",name:"The Free Companies",home:"Port Gilden",desc:"Carters, mercenaries and independent traders.",good:"They offer contracts and better market prices.",bad:"Their merchants charge more."}
];
const questSeeds=[
 {id:"road",title:"The Broken Mile",place:"Emberford",faction:"wardens",intro:"A section of the old road has become unsafe. A courier vanished, and the Roadwardens disagree about what happened.",clues:["A wheel rut ends abruptly beside a stand of alder.","The courier's satchel contains a dry leaf despite the rain.","A witness heard a second set of footsteps keeping pace."],choices:[
  {label:"Track the courier's trail",ability:"WIS",dc:12,result:"You find the courier sheltering with an injured traveller. Both are brought home safely.",rep:2,fac:2,loot:"Wayfarer's Token"},
  {label:"Question the toll keeper",ability:"CHA",dc:13,result:"The toll keeper admits to taking a bribe. The courier is found before nightfall.",rep:1,fac:1,gold:35},
  {label:"Follow the tracks into the ravine",foe:"bandit",result:"You recover the satchel and expose the ambush. The Roadwardens are grateful, though the courier is badly shaken.",rep:0,fac:1,gold:45}
 ]},
 {id:"embers",title:"Ashes in the Ledger",place:"Greyhall",faction:"conclave",intro:"A smith's supply ledger has been altered. The missing materials were meant for a public repair project.",clues:["The ink is newer than the paper around it.","A forge worker has been buying food for a household they do not live with.","The missing stock includes more copper than a weapon would require."],choices:[
  {label:"Compare the ledger with the forge tally",ability:"INT",dc:13,result:"You prove the materials were diverted to repair a miners' lift. The theft is repaid and the lift is saved.",rep:2,fac:2,loot:"Copperleaf Charm"},
  {label:"Offer the worker a chance to explain",ability:"CHA",dc:12,result:"The worker confesses and shows you the repaired lift. The Conclave agrees to settle the matter privately.",rep:1,fac:1,gold:30},
  {label:"Confront the foreman",foe:"orc",result:"The foreman is driven out and the stock is recovered, but the workers remain wary of outsiders.",rep:-1,fac:-1,gold:55}
 ]},
 {id:"tide",title:"A Light Below the Breakwater",place:"Saltmarrow",faction:"tidebound",intro:"A blue light has appeared beneath the breakwater. Fishermen are refusing to sail, and the chapel bell rings without a hand on its rope.",clues:["The light brightens when the tide turns.","A strip of sailcloth is caught on the lower stones.","The chapel records mention a promise made by the old harbour master."],choices:[
  {label:"Read the chapel's harbour records",ability:"INT",dc:13,result:"You discover the light marks a safe channel. The bell is restored as a warning for dangerous tides.",rep:2,fac:2,loot:"Tideglass Pendant"},
  {label:"Ask the oldest fisher to guide you",ability:"WIS",dc:12,result:"The fisher recognises an old signal and helps you calm the frightened crews.",rep:1,fac:1,gold:40},
  {label:"Descend beneath the breakwater",foe:"skeleton",result:"You retrieve a sealed brass lamp from the stones. The danger is gone, but the mystery remains.",rep:0,fac:1,gold:50}
 ]},
 {id:"company",title:"The Missing Contract",place:"Port Gilden",faction:"freefolk",intro:"A caravan contract has disappeared between two counting houses. Both sides claim the other is trying to avoid payment.",clues:["The wax seal was warmed, not broken.","The ink on the receipt runs in the direction of the harbour.","A stable hand remembers a horse with a blue ribbon."],choices:[
  {label:"Reconstruct the route from receipts",ability:"INT",dc:12,result:"You find the contract in a cargo office and reveal a simple clerical error before it becomes a feud.",rep:2,fac:2,gold:60},
  {label:"Mediate between the two merchants",ability:"CHA",dc:14,result:"You negotiate a fair settlement. Both merchants agree to honour the contract.",rep:1,fac:1,loot:"Company Signet"},
  {label:"Search the harbour warehouses",foe:"bandit",result:"You recover the contract from a hired thief. The merchants pay you, but neither admits fault.",rep:0,fac:0,gold:75}
 ]}
];
const discoveries=[
 {id:"mossbell",place:"Mirewood",name:"The Bell Under Roots",kind:"relic",text:"A small bronze bell hangs beneath a root arch. Its clapper is wrapped in green thread. The sound is almost too soft to hear, but the forest seems to settle when it rings.",reward:"Mossbell Fragment"},
 {id:"forgeglyph",place:"Greyhall",name:"The Unfinished Inscription",kind:"lore",text:"A line of dwarven script has been cut into a support pillar and deliberately left unfinished. The missing word is not a name but a verb: 'to remember'.",reward:""},
 {id:"saltsteps",place:"Saltmarrow",name:"The Salt Stair",kind:"cache",text:"At low water, pale steps appear beneath the chapel cliff. A small watertight case rests behind the third stone.",reward:"Tideglass Pendant"},
 {id:"windchime",place:"Aeralis",name:"The Wind's Measure",kind:"lore",text:"A set of tiny brass chimes marks the wind between the towers. Their pattern changes when the city shifts, like a quiet instrument measuring strain.",reward:""},
 {id:"oldmile",place:"Emberford",name:"The First Milestone",kind:"history",text:"Beneath moss and old chalk is a milestone bearing three different dates. Someone kept updating it long after the road was abandoned.",reward:"Wayfarer's Token"},
 {id:"glassbird",place:"Glasshollow",name:"The Glass Bird",kind:"relic",text:"A bird-shaped prism sits in a niche. It catches no light until you turn it toward the open sky.",reward:"Starglass Focus"},
 {id:"moonwell",place:"Moonwell",name:"The Quiet Pool",kind:"sanctuary",text:"The water is perfectly still. A reflection appears a heartbeat after you move, as if the pool is remembering you.",reward:"Moonmilk Pendant"},
 {id:"undertide",place:"Vell Undertide",name:"The Drowned Archive",kind:"lore",text:"Waxed tablets lie in a sealed niche. Their marks describe tides, trade and a city that changed its name more than once.",reward:""}
];
const gearDefs={
 "Wayfarer's Token":{slot:"charm",ac:1,desc:"A roadwarden token; +1 AC while equipped."},
 "Copperleaf Charm":{slot:"charm",chk:1,desc:"A smith's copperleaf charm; +1 to checks."},
 "Tideglass Pendant":{slot:"charm",spell:1,desc:"A sea-glass focus; +1 spell damage."},
 "Company Signet":{slot:"charm",chk:2,desc:"A recognised merchant seal; +2 to checks."},
 "Mossbell Fragment":{slot:"relic",ac:1,desc:"A fragment that steadies the hand; +1 AC."},
 "Starglass Focus":{slot:"focus",spell:2,desc:"A clear prism; +2 spell damage."},
 "Moonmilk Pendant":{slot:"charm",chk:1,desc:"A cool pendant; +1 to ability checks while equipped."},
 "Warden's Brigandine":{slot:"body",ac:2,desc:"Reinforced road armour; +2 AC."},
 "Conclave Hammer":{slot:"weapon",dmg:2,desc:"A balanced forge hammer; +2 weapon damage."},
 "Tidebound Mantle":{slot:"body",ac:1,spell:1,desc:"A salt-resistant mantle; +1 AC and +1 spell damage."},
 "Free Company Blade":{slot:"weapon",dmg:3,desc:"A reliable caravan blade; +3 weapon damage."}
};
const recipes=[
 {id:"brig",name:"Warden's Brigandine",cost:{iron:2,leather:2},need:"wardens",desc:"A sturdy body armour."},
 {id:"hammer",name:"Conclave Hammer",cost:{iron:3,wood:1},need:"conclave",desc:"A balanced weapon."},
 {id:"mantle",name:"Tidebound Mantle",cost:{cloth:2,salt:2},need:"tidebound",desc:"A protective coastal mantle."},
 {id:"blade",name:"Free Company Blade",cost:{iron:2,wood:2},need:"freefolk",desc:"A dependable travel weapon."}
];
const oldStory=story;
const oldDraw=draw;
const oldGear=gear;
function init(){
 S.relationships=S.relationships||{};
 S.factions=S.factions||{wardens:0,conclave:0,tidebound:0,freefolk:0};
 S.world=S.world||{lastDay:S.day||1,weather:"Clear",event:"",events:[],rumours:[],npc:{}};
 S.quests=S.quests||{active:[],done:[],failed:[]};
 S.discoveries=S.discoveries||[];
 S.codex=S.codex||[];
 S.materials=S.materials||{iron:0,wood:0,leather:0,cloth:0,salt:0};
 S.equipment=S.equipment||{weapon:"",body:"",charm:"",focus:"",relic:""};
 S.settings=S.settings||{audio:false,contrast:false,largeText:false};
 S.lastCompanionDay=S.lastCompanionDay||{};
 S.journalTags=S.journalTags||[];
 S.worldEventsSeen=S.worldEventsSeen||[];
 if(S.pal)S.relationships[S.pal]=S.relationships[S.pal]||0;
}
function safe(t){return esc(String(t));}
function gainFaction(id,n,why){
 init();let f=S.factions[id]||0;S.factions[id]=Math.max(-5,Math.min(10,f+n));
 note("Standing with "+id+" changed by "+(n>0?"+":"")+n+". "+why);
}
function tier(v){return v>=7?"Honoured":v>=4?"Trusted":v>=1?"Known":v<=-3?"Hostile":"Unproven";}
function companionScore(n){return S.relationships[n]||0;}
function bondName(v){return v>=8?"Devoted":v>=5?"Close":v>=2?"Warming":v<=-2?"Strained":"Guarded";}
function relationshipCard(){
 if(!S.pal)return '<section class="exp-card"><h3>No companion travelling</h3><p>Companions can be recruited in Emberford. Your relationships develop through time, decisions and shared experiences.</p></section>';
 const p=S.pal,v=companionScore(p),moments=COMPANION_MOMENTS[p]||["Your companion watches the road in thoughtful silence."];
 let h='<section class="exp-card"><h3>'+safe(p)+'</h3><p>'+safe(PALS[p]||"A fellow traveller.")+'</p><p><b>Relationship:</b> '+bondName(v)+' ('+v+'/10)</p><p class="dim">Trust develops through shared time and decisions. It is not a combat stat.</p>';
 h+=btn("Talk privately",function(){
  const idx=Math.abs(v)%moments.length;
  scene(moments[idx],[["Share something of your own",function(){S.relationships[p]=Math.min(10,(S.relationships[p]||0)+1);S.lastCompanionDay[p]=S.day;note(p+" and I shared a personal moment.");say(p+" seems a little more at ease.");go()}],["Ask about their past",function(){S.relationships[p]=Math.min(10,(S.relationships[p]||0)+1);S.lastCompanionDay[p]=S.day;S.codex.push(p+": "+moments[(idx+1)%moments.length]);note("Learned something more about "+p+".");go()}],["Give them space",go]]);
 });
 if(v>=3&&!S.companionQuestDone?.[p])h+=btn("Ask about a personal matter",function(){startCompanionQuest(p)});
 h+="</section>";return h;
}
function startCompanionQuest(p){
 S.companionQuestDone=S.companionQuestDone||{};
 const tales={
 Brannoc:["Brannoc has been carrying a folded note for days. It bears a name he has not spoken aloud.","The note asks for a meeting at a roadside shrine. Brannoc admits he is afraid the person will refuse to hear him.","At the shrine, Brannoc reads the note aloud. He does not ask for forgiveness; he asks to be understood."],
 Sefi:["Sefi recognises an insignia on a passing traveller and stops joking.","The insignia belongs to someone Sefi once cheated to escape a dangerous bargain. Sefi wants to return what was taken.","The meeting is tense. Sefi gives back the keepsake and accepts that trust will take longer than a single apology."],
 Ilvara:["Ilvara finds a sapling growing through blackened soil and stays beside it longer than usual.","She asks you to help gather seeds from the surviving grove before the next hard frost.","The seeds are planted in a sheltered hollow. Ilvara says the forest may not return as it was, but it can still become something living."]
 };
 const steps=tales[p]||["Your companion has something personal to settle.","They ask you to accompany them and hear the full story.","Together, you help them make a difficult choice."];
 scene(steps[0],[["Ask them to tell you more",function(){
  scene(steps[1],[["Offer practical help (WIS DC 12)",function(){
   const ok=check(4,12,"Understanding the situation");
   scene(ok?"Your patience helps reveal a way forward. "+steps[2]:"The first approach does not work, but your companion appreciates that you stayed.",[["Stand beside them",function(){S.relationships[p]=Math.min(10,(S.relationships[p]||0)+2);S.companionQuestDone[p]=true;S.codex.push("Personal chapter — "+p+": "+steps[2]);note("Completed a personal chapter with "+p+".");xp(300);gainFaction("wardens",1,"Supported a companion.");say(p+" trusts you more after the journey.");go()}],["Give them time",go]]);
  }],["Listen without trying to solve it",function(){S.relationships[p]=Math.min(10,(S.relationships[p]||0)+1);scene(steps[2],[["Stay with them until it is done",function(){S.relationships[p]=Math.min(10,(S.relationships[p]||0)+1);S.companionQuestDone[p]=true;S.codex.push("Personal chapter — "+p+": "+steps[2]);note("Completed a personal chapter with "+p+".");xp(250);say(p+" remembers that you listened.");go()}],["Leave the decision to them",go]])}]] );
 }],["Not now",go]]);
}
function questPanel(){
 let h='<h2>Quest journal</h2><p class="dim">Investigations, choices and outcomes. Quest entries persist in your save.</p>';
 const active=S.quests.active;
 if(!active.length)h+='<p>No active investigations.</p>';
 active.forEach(q=>{h+='<section class="exp-card"><h3>'+safe(q.title)+'</h3><p>'+safe(q.intro)+'</p><p class="dim">Location: '+safe(q.place)+' · Clues: '+q.clues.length+'</p>'+q.clues.map((c,i)=>'<p>• '+safe(c)+'</p>').join('')+btn("Resolve investigation",function(){resolveQuest(q.id)})+'</section>'});
 h+='<h3>Available work</h3>';
 questSeeds.forEach(q=>{if(S.quests.done.includes(q.id)||active.some(a=>a.id===q.id))return;h+='<section class="exp-card"><h3>'+safe(q.title)+'</h3><p>'+safe(q.intro)+'</p><p class="dim">'+safe(q.place)+' · '+safe(factions.find(f=>f.id===q.faction).name)+'</p>'+btn("Accept investigation",function(){S.quests.active.push(JSON.parse(JSON.stringify(q)));note("Accepted: "+q.title+".");go()})+'</section>'});
 if(S.quests.done.length)h+='<h3>Completed</h3>'+S.quests.done.map(x=>'<p>'+safe(questSeeds.find(q=>q.id===x)?.title||x)+'</p>').join('');
 return h;
}
function resolveQuest(id){
 const q=S.quests.active.find(x=>x.id===id);if(!q)return;
 scene(q.intro+" You have gathered enough evidence to decide how to proceed.",q.choices.map((c,i)=>[c.label,function(){
  if(c.foe){fight(c.foe,"expquest:"+id+":"+i);return}
  const ability=A.indexOf(c.ability),ok=check(ability,c.dc,c.label);
  finishQuest(q,c,ok);
 }]).concat([["Leave it unresolved",go]]));
}
function finishQuest(q,c,success){
 if(!success){say("Your first approach fails. You can return to the investigation and try another route.");note("A lead in "+q.title+" did not resolve.");go();return}
 S.quests.active=S.quests.active.filter(x=>x.id!==q.id);S.quests.done.push(q.id);
 S.rep+=c.rep||0;gainFaction(q.faction,c.fac||0,q.title);
 if(c.gold)S.gold+=c.gold;
 if(c.loot)awardGear(c.loot);
 note("Resolved "+q.title+": "+c.result);S.codex.push(c.result);xp(200);say(c.result);go();
}
function awardGear(name){
 if(gearDefs[name]){S.gearOwned=S.gearOwned||[];if((S.items||[]).includes(name)){say("You already own "+name+" as a rare item.");return;}if(!S.gearOwned.includes(name))S.gearOwned.push(name);say("Acquired "+name+".");}
 else give(name);
}
const oldAfter=after;
after=function(w){
 if(typeof w==="string"&&w.indexOf("expquest:")===0){
  const bits=w.split(":"),q=S.quests.active.find(x=>x.id===bits[1]),c=q&&q.choices[+bits[2]];
  if(q&&c){S.quests.active=S.quests.active.filter(x=>x.id!==q.id);S.quests.done.push(q.id);S.rep+=c.rep||0;gainFaction(q.faction,c.fac||0,q.title);if(c.gold)S.gold+=c.gold;if(c.loot)awardGear(c.loot);note("Resolved "+q.title+": "+c.result);S.codex.push(c.result);xp(200);say(c.result);}
  return;
 }
 oldAfter(w);
};
function discoverAt(place){
 const pool=discoveries.filter(x=>x.place===place&&!S.discoveries.includes(x.id));
 if(!pool.length){say("You search carefully but find no new trace.");return go()}
 const x=pool[0];
 scene("You notice something unusual: "+x.name+". "+x.text,[["Investigate closely",function(){
  const ok=check(4,12,"Careful observation");
  if(ok){S.discoveries.push(x.id);S.codex.push(x.name+": "+x.text);note("Discovered "+x.name+".");if(x.reward)awardGear(x.reward);S.materials.iron++;S.materials.wood++;xp(100);say("Discovery recorded in your codex.");}
  else say("You cannot make sense of it yet. The discovery remains here.");
  go();
 }],["Mark it on the map and move on",function(){S.codex.push("Unresolved lead: "+x.name+" at "+x.place);note("Marked a lead at "+place+".");go()}],["Leave it alone",go]]);
}
function worldTick(){
 init();if(S.world.lastDay===S.day)return;
 const delta=Math.max(1,S.day-S.world.lastDay);
 for(let d=0;d<Math.min(delta,5);d++){
  const events=[
   ["Rain","A steady rain has made the roads slow. Travellers gather around sheltered doorways."],
   ["Market","A travelling market has arrived. Merchants are buying raw materials."],
   ["Festival","A local festival brings music and food into the streets."],
   ["Rumour","A rumour spreads about a sealed room somewhere beyond the main road."],
   ["Quiet","The settlement is unusually quiet. People seem occupied with private concerns."]
  ];
  const e=events[(S.day+d)%events.length];S.world.weather=e[0];S.world.event=e[1];S.world.events.unshift({day:S.day+d,name:e[0],text:e[1]});S.world.events=S.world.events.slice(0,12);
 }
 S.world.lastDay=S.day;save();
}
const puzzles=[
 {id:"root-song",place:"Mirewood",title:"The Root-Song",riddle:"Three stones hum when rain touches them. One answers only when the others fall silent. Which do you touch last?",choices:["The stone nearest the stream","The stone beneath the oldest root","The stone that makes no sound"],answer:2,clue:"The forest rewards attention to what is absent.",reward:"Mossbell Fragment"},
 {id:"forge-measure",place:"Greyhall",title:"The Forge Measure",riddle:"The inscription asks what grows lighter when shared, but heavier when hidden.",choices:["Iron","A secret","A burden"],answer:2,clue:"The old miners valued what a crew could carry together.",reward:"Conclave Hammer"},
 {id:"salt-vow",place:"Saltmarrow",title:"The Harbour Vow",riddle:"The bell asks what must be returned before a safe passage can be granted.",choices:["A name","A coin","A weapon"],answer:0,clue:"The chapel records speak often of names and remembrance.",reward:"Tideglass Pendant"}
];
function puzzlePanel(){
 S.puzzlesSolved=S.puzzlesSolved||[];
 const p=puzzles.find(x=>x.place===S.at&&!S.puzzlesSolved.includes(x.id));
 if(!p)return "";
 return '<section class="exp-card"><h3>Environmental puzzle: '+safe(p.title)+'</h3><p>'+safe(p.riddle)+'</p>'+p.choices.map((choice,i)=>btn(choice,function(){
  if(i===p.answer){S.puzzlesSolved.push(p.id);S.codex.push(p.title+": "+p.clue);note("Solved the "+p.title+".");awardGear(p.reward);xp(150);say("The mechanism settles into place. "+p.clue);go()}
  else{say("The mechanism gives a low, uncertain click. That answer does not seem right.");S.codex.push("Puzzle clue — "+p.title+": "+p.clue);go()}
 }))+'</section>';
}
function worldPanel(){
 worldTick();
 const phase=typeof phaseOfDay==="function"?phaseOfDay():"Morning",seasons=["Thaw","Greenrise","High Sun","Falling Leaves"],season=seasons[Math.floor((S.day-1)/7)%4];
 let h=puzzlePanel()+'<h2>The living world</h2><section class="exp-card"><h3>Day '+S.day+' · '+(typeof clockLabel==="function"?clockLabel():"08:00")+' · '+phase+' · '+season+'</h3><p>'+safe(S.world.weather)+'</p><p>'+safe(S.world.event||"The day passes without unusual news.")+'</p></section>';
 const locals=LOCAL_PEOPLE[S.at]||[];
 if(locals.length){const local=locals[(S.day-1)%locals.length];const routine=phase==="Dawn"||phase==="Morning"?"is opening up for the day":phase==="Afternoon"?"is busy with the day's work":phase==="Dusk"||phase==="Evening"?"is preparing to close up":"has gone quiet for the night";h+='<section class="exp-card"><h3>Local rhythm</h3><p>'+safe(local[0])+' '+routine+'. '+safe(local[1])+'</p></section>'}
 h+='<h3>Faction standing</h3>';
 factions.forEach(f=>{const v=S.factions[f.id]||0;h+='<section class="exp-card"><b>'+safe(f.name)+'</b><p>'+safe(f.desc)+'</p><p>'+tier(v)+' · '+v+'/10</p><div class="meter"><span style="width:'+Math.max(0,Math.min(100,(v+5)*100/15))+'%"></span></div><p class="dim">'+safe(v>=4?f.good:v<=-2?f.bad:"Your reputation with this group is still developing.")+'</p></section>'});
 h+='<h3>Recent events</h3>'+S.world.events.slice(0,6).map(e=>'<p><b>Day '+e.day+' — '+safe(e.name)+'</b><br>'+safe(e.text)+'</p>').join('');
 h+='<h3>Discoveries</h3><p>'+S.discoveries.length+' of '+discoveries.length+' recorded.</p>';
 if(discoveries.some(x=>x.place===S.at&&!S.discoveries.includes(x.id)))h+=btn("Search this area for a discovery",function(){discoverAt(S.at)});
 h+=btn("Record a rumour",function(){const r=["A ferryman says the river remembers every name spoken above it.","A merchant claims a sealed road opens only after a storm.","Someone has been leaving fresh flowers at an abandoned milestone.","A child insists the old bell rings when nobody is listening."];const x=r[S.day%r.length];S.codex.push("Rumour: "+x);note(x);say(x);go()});
 return h;
}
function codexPanel(){
 let h='<h2>Codex &amp; field journal</h2><div class="exp-card"><h3>Campaign record</h3><p>Day '+S.day+' · '+S.seen.length+' places visited · '+S.discoveries.length+' discoveries · '+S.quests.done.length+' investigations resolved.</p><svg viewBox="0 0 320 118" role="img" aria-label="Illustrated journal landscape" width="100%"><rect width="320" height="118" rx="8" fill="#182c31"/><path d="M0 90 L52 38 86 74 130 20 184 78 232 32 320 88 V118 H0Z" fill="#42615a"/><path d="M0 100 Q70 72 142 98 T320 90 V118 H0Z" fill="#a17b4c"/><circle cx="260" cy="27" r="13" fill="#e9d59b"/><path d="M26 96 L42 78 56 96 M214 94 L228 70 244 94" stroke="#e7d6a5" stroke-width="2" fill="none"/></svg></div>';
 h+='<h3>Places remembered</h3>'+S.seen.map(p=>'<p>• '+safe(p)+'</p>').join('');
 h+='<h3>Discoveries</h3>'+S.discoveries.map(id=>{const x=discoveries.find(z=>z.id===id);return x?'<section class="exp-card"><b>'+safe(x.name)+'</b><p>'+safe(x.text)+'</p></section>':''}).join('');
 h+='<h3>Knowledge gathered</h3>'+S.codex.slice().reverse().map(x=>'<p>'+safe(x)+'</p>').join('');
 h+='<h3>Personal notes</h3><textarea id="expnote" rows="3" placeholder="Record a theory, clue or memory..."></textarea>'+btn("Add journal entry",function(){const v=$("expnote").value.trim();if(v){note(v);S.journalTags.push({day:S.day,text:v});go() }});
 h+='<h3>Quest history</h3>'+S.journal.slice().reverse().slice(0,35).map(x=>'<p>'+safe(x)+'</p>').join('');
 return h;
}
function workshopPanel(){
 let h='<h2>Workshop &amp; equipment</h2><p class="dim">Materials are earned through exploration and quests. Crafted equipment is optional and does not replace your existing rare items.</p>';
 h+='<section class="exp-card"><h3>Materials</h3><p>Iron: '+S.materials.iron+' · Wood: '+S.materials.wood+' · Leather: '+S.materials.leather+' · Cloth: '+S.materials.cloth+' · Salt: '+S.materials.salt+'</p>'+btn("Gather local materials",function(){const m=["iron","wood","leather","cloth","salt"],k=m[(S.day+S.at.length)%m.length];S.materials[k]+=1+Math.floor(Math.random()*2);note("Gathered "+k+" in "+S.at+".");say("Collected "+k+".");go()})+'</section>';
 h+='<h3>Crafting recipes</h3>';
 recipes.forEach(r=>{const f=S.factions[r.need]||0,has=Object.keys(r.cost).every(k=>S.materials[k]>=r.cost[k]);h+='<section class="exp-card"><b>'+safe(r.name)+'</b><p>'+safe(r.desc)+'</p><p class="dim">'+Object.entries(r.cost).map(x=>x[0]+": "+x[1]).join(" · ")+' · '+factions.find(x=>x.id===r.need).name+' standing '+f+'</p>'+btn(has&&f>=1?"Craft":"Requires materials and faction standing",function(){if(!has||f<1)return;Object.entries(r.cost).forEach(x=>S.materials[x[0]]-=x[1]);awardGear(r.name);go()})+'</section>'});
 h+='<h3>Owned equipment</h3>';
 S.gearOwned=S.gearOwned||[];
 S.gearOwned.forEach(n=>{const g=gearDefs[n];if(!g||!Object.prototype.hasOwnProperty.call(S.equipment,g.slot))return;const equipped=S.equipment[g.slot]===n;h+='<section class="exp-card"><b>'+safe(n)+'</b><p>'+safe(g.desc)+'</p>'+btn(equipped?"Unequip":"Equip",function(){if(equipped)S.equipment[g.slot]="";else S.equipment[g.slot]=n;note((equipped?"Unequipped ":"Equipped ")+n+".");go()})+'</section>'});
 h+='<h3>Currently equipped</h3>'+Object.entries(S.equipment).map(x=>'<p>'+safe(x[0])+': '+safe(x[1]||"None")+'</p>').join('');
 return h;
}
function settingsPanel(){
 return '<h2>Settings</h2><section class="exp-card"><h3>Presentation</h3><p>Text size and contrast are stored with your save.</p>'+btn(S.settings.largeText?"Use standard text size":"Use larger text",function(){S.settings.largeText=!S.settings.largeText;applySettings();go()})+btn(S.settings.contrast?"Use standard contrast":"Increase contrast",function(){S.settings.contrast=!S.settings.contrast;applySettings();go()})+'</section><section class="exp-card"><h3>Ambient sound</h3><p class="dim">Optional, locally generated ambience. No audio files or network requests.</p>'+btn(S.settings.audio?"Turn ambient sound off":"Enable ambient sound",function(){S.settings.audio=!S.settings.audio;applyAudio();go()})+'</section><section class="exp-card"><h3>Save safety</h3><p>Use the existing Save tab to export a full backup code. Keep a copy outside Safari before clearing browser data or changing devices.</p>'+btn("Open save and backup",function(){tab="Save";draw()})+'</section>';
}
let audioCtx=null,osc=null,gain=null;
function applyAudio(){
 if(!S.settings.audio){try{if(gain)gain.gain.setTargetAtTime(0,audioCtx.currentTime,.2)}catch(e){}return}
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  audioCtx=audioCtx||new AC();if(audioCtx.state==="suspended")audioCtx.resume();
  if(!osc){osc=audioCtx.createOscillator();gain=audioCtx.createGain();osc.type="sine";osc.frequency.value=110;gain.gain.value=0;osc.connect(gain);gain.connect(audioCtx.destination);osc.start()}
  const tones={Emberford:110,Mirewood:92,Greyhall:82,Saltmarrow:130,Aeralis:147,"Khaz Morun":98,Sylvaneth:123,"Port Gilden":117,"Vell Undertide":73,Glasshollow:165,Moonwell:139,"Ashen Spire":65};
  osc.frequency.setTargetAtTime(tones[S.at]||110,audioCtx.currentTime,.8);
  gain.gain.setTargetAtTime(.012,audioCtx.currentTime,.5);
 }catch(e){S.settings.audio=false}
}
function applySettings(){
 document.body.style.fontSize=S.settings.largeText?"19px":"17px";
 document.documentElement.style.setProperty("--line",S.settings.contrast?"#7f8f88":"#b7c2bb");
}
gear=function(k){
 let total=oldGear(k);
 if(S&&S.equipment){Object.values(S.equipment).forEach(function(name){const g=gearDefs[name];if(g&&g[k]&&!(S.items||[]).includes(name))total+=g[k]})}
 if(k==="ac"&&(S.factions.wardens||0)>=4)total+=1;
 if(k==="chk"&&(S.factions.conclave||0)>=4)total+=1;
 if(k==="spell"&&(S.factions.tidebound||0)>=4)total+=1;
 if(k==="dmg"&&(S.factions.freefolk||0)>=4)total+=1;
 return total;
};
function enhancedStory(){
 let h=oldStory();
 if(!S||S.dead||S.fight||draft.scene||S.over||tab!=="Story")return h;
 h+='<section class="exp-card"><h3>Campaign status</h3><p>Day '+S.day+' · '+S.quests.active.length+' active investigations · '+S.discoveries.length+' discoveries · '+tier(S.factions.wardens||0)+' Roadwarden standing</p>'+btn("Open quest journal",function(){tab="Quests";draw()})+btn("Review companion",function(){tab="Companions";draw()})+'</section>';
 return h;
}
function enhancedDraw(){
 if(S)init();
 if(S&&tabs.includes(tab)){
  acts=[];let h;
  if(tab==="Companions")h='<h2>Companions</h2>'+relationshipCard()+'<h3>Relationship principles</h3><p>Trust is earned through conversations, choices and shared experiences. A companion may become more open over time; no single interaction guarantees loyalty.</p>';
  else if(tab==="Quests")h=questPanel();
  else if(tab==="World")h=worldPanel();
  else if(tab==="Codex")h=codexPanel();
  else if(tab==="Workshop")h=workshopPanel();
  else h=settingsPanel();
  $("m").innerHTML=h;
 }else oldDraw();
 if(S){
  const all=["Story","Hero","Map","Journal","Companions","Quests","World","Codex","Workshop","Save","Settings"];
  $("n").innerHTML=all.map(t=>'<button aria-label="'+t+'" onclick="tab=\''+t+'\';msg=[];draw();window.scrollTo(0,0)">'+t+'</button>').join("");
 }
}
story=enhancedStory;
draw=enhancedDraw;
const style=document.createElement("style");
style.textContent='.exp-card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:13px;margin:12px 0}.exp-card h3{margin-top:0}.meter{height:8px;background:var(--line);border-radius:8px;overflow:hidden}.meter span{display:block;height:100%;background:var(--hot)}#n{overflow-x:auto;justify-content:flex-start;gap:3px}#n button{flex:0 0 auto;min-width:66px;padding:9px 7px;font-size:13px}main button{min-height:44px}';
document.head.appendChild(style);
if(S){init();applySettings();if(S.settings.audio)applyAudio()}
draw();
})();