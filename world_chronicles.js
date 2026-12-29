/* THE HOLLOW CROWN — CHRONICLES & WORLD LORE
 * Additive narrative layer. Uses the existing save object and scene system.
 * No existing campaign scenes or endings are replaced.
 */
(function(){
"use strict";
if(typeof S==="undefined"||typeof scene!=="function"||typeof btn!=="function"||typeof go!=="function")return;
const chapters=[
 {id:"ledger",place:"Greyhall",title:"The Names in the Ash",stages:[
  {title:"A page that would not burn",text:"A young archive assistant waits beside a cold furnace. She has found a ledger page that survived a fire which consumed the rest of its volume. The names are ordinary: quarry hands, cooks, porters, children. Beside each is a small mark resembling a crown with its points turned inward. The assistant says the page was hidden inside a wall before the fire. She does not know who hid it, only that someone has been asking after it.",choices:[
   {label:"Study the marks (INT DC 12)",ability:"INT",dc:12,result:"The marks are not ownership signs. They record people who were moved out of the city before a disaster.",codex:"The inward crown was used to mark people protected by an unnamed evacuation network."},
   {label:"Ask who has been asking (CHA DC 12)",ability:"CHA",dc:12,result:"The assistant describes a polite visitor with a miner's hands and a scholar's vocabulary. He asked for the page, not the names.",codex:"Someone is searching for records of the old evacuation network."},
   {label:"Promise to keep the page safe",result:"The assistant gives you the page, wrapped in oilcloth. Trust, for now, is the only key you have.",codex:"A surviving ledger page has been entrusted to you."}
  ]},
  {title:"The empty shift",text:"The names lead to a disused lift. Its shift board lists a crew that never clocked out. A faded note says the lift was sealed by order of the city, but the date is wrong by eleven years. A retired hauler remembers the crew: they were sent below to widen a passage, then quietly removed from every record.",choices:[
   {label:"Compare the shift board with the old tally (INT DC 13)",ability:"INT",dc:13,result:"The dates reveal that the crew opened a second route beneath the official mine. The route was used to move families out unseen.",codex:"A hidden passage beneath Greyhall once served as an evacuation route."},
   {label:"Ask the retired hauler what he remembers (WIS DC 12)",ability:"WIS",dc:12,result:"He remembers carrying children in empty ore carts. He asks that their names not become another public spectacle.",codex:"The hidden route carried families, not treasure."},
   {label:"Leave the records undisturbed",result:"You make a careful copy and leave the original where it was found.",codex:"A private copy of the Greyhall shift record is in your journal."}
  ]},
  {title:"A debt without a creditor",text:"The trail ends at a small memorial with no inscription. Someone has left fresh lamp oil and a clean cup of water. The archive assistant joins you. She believes the city owes the forgotten crew a public remembrance, but fears that exposing the passage could endanger people still using it.",choices:[
   {label:"Publish the names, but conceal the route",result:"The memorial receives its names. The passage remains protected, and the city must face the people it erased.",rep:1,codex:"Greyhall's forgotten workers are remembered without exposing the hidden route."},
   {label:"Keep the names private and protect the living",result:"You agree to preserve the page in the archive under seal. The assistant accepts that remembrance need not always be public.",rep:0,codex:"The Greyhall ledger is sealed for the safety of those who may still depend on its secret."},
   {label:"Give the page to the Conclave (CHA DC 13)",ability:"CHA",dc:13,result:"The Conclave accepts responsibility for the memorial and promises not to investigate the passage.",rep:2,codex:"The Conclave has taken stewardship of the Greyhall memorial."}
  ]}
 ]},
 {id:"bell",place:"Saltmarrow",title:"The Bell That Kept Time",stages:[
  {title:"A sound out of season",text:"At the chapel, the bell rings once although the rope hangs still. Sister Anwen says the sound has returned every year on the same evening. The harbour records call it a signal, but the signal's meaning was scraped away. An old fisher insists it once marked the safe return of boats carrying people who had no names in the harbour book.",choices:[
   {label:"Inspect the bell frame (WIS DC 12)",ability:"WIS",dc:12,result:"A narrow groove in the frame matches the shape of a tide marker. The bell was designed to be rung by a rising counterweight, not a person.",codex:"The chapel bell once worked as part of a tide-powered signal."},
   {label:"Read the harbour records (INT DC 12)",ability:"INT",dc:12,result:"The signal coincided with the arrival of unregistered boats during a period of coastal raids.",codex:"The bell marked the safe arrival of boats omitted from official records."},
   {label:"Listen to the fisher's account",result:"The fisher remembers the bell as a promise: if it rang, someone had made it home.",codex:"For one generation, the chapel bell meant that the missing had returned."}
  ]},
  {title:"The keeper's mark",text:"A rusted mechanism lies below the breakwater. Its brass plate bears the same inward crown found in the Greyhall ledger. A second mark has been scratched beside it: a simple wave. The mechanism is jammed with shells and a strip of blue sailcloth.",choices:[
   {label:"Clear the mechanism carefully (DEX DC 12)",ability:"DEX",dc:12,result:"The counterweight moves again. Beneath the corrosion is a list of names, each followed by a small wave.",codex:"The breakwater mechanism carries names of people once brought safely ashore."},
   {label:"Ask the Tidebound to help",result:"Two harbour workers recognise the mark and help free the mechanism. They ask you not to turn the names into a public list.",codex:"The Tidebound recognise the old safe-harbour mark."},
   {label:"Take a rubbing of the plate",result:"You preserve the markings without disturbing the mechanism.",codex:"A rubbing of the breakwater's old brass plate has been made."}
  ]},
  {title:"The names carried by water",text:"Sister Anwen brings a bundle of letters from the chapel loft. They were written by people who arrived on those boats and never learned who had helped them. The letters are addressed only to 'the keeper of the light'. Anwen asks whether the names should be read aloud at the harbour or kept with the chapel records.",choices:[
   {label:"Read the names at the harbour",result:"The bell rings in the sea wind. The names are heard by the living, and the harbour agrees to keep the old signal working.",rep:1,codex:"Saltmarrow publicly remembered those once welcomed without question."},
   {label:"Preserve the letters in the chapel",result:"The letters are placed beside the bell's records. Anwen says the chapel will keep the promise, even if the town never hears the names.",rep:0,codex:"The chapel keeps the names entrusted to it."},
   {label:"Ask the harbour crews to choose",result:"The crews choose a yearly reading, with no demand that anyone explain why a name matters.",rep:2,codex:"Saltmarrow establishes a yearly remembrance for those brought safely ashore."}
  ]}
 ]},
 {id:"map",place:"Port Gilden",title:"The Cartographer's Debt",stages:[
  {title:"A map with no coast",text:"A map seller offers you a chart that shows Port Gilden before the harbour wall was built. The coastline is accurate, but several streets are drawn where the sea now lies. In the margin, a cartographer has written: 'A map is not a promise that the land will stay.' The seller says the chart was left as payment by someone who never returned.",choices:[
   {label:"Examine the paper and ink (INT DC 12)",ability:"INT",dc:12,result:"The chart was updated over decades by different hands. The coastline is a record of retreat, not a single survey.",codex:"An old Port Gilden chart records generations of coastal change."},
   {label:"Ask the seller about the previous owner (CHA DC 12)",ability:"CHA",dc:12,result:"The seller remembers a quiet cartographer who paid debts by drawing routes for people fleeing danger.",codex:"A cartographer once mapped escape routes for people in need."},
   {label:"Buy the map",result:"The seller accepts a modest payment and admits the chart has been waiting for someone willing to read it.",codex:"You acquired an old map of Port Gilden's changing coast."}
  ]},
  {title:"The road beneath the quay",text:"A mark on the chart points beneath the oldest quay. Behind a stack of broken pilings, you find a stone stair descending to a dry chamber. Its walls are covered in route marks: wells, barns, ferry landings and places where a traveller could sleep without being asked their name.",choices:[
   {label:"Trace the route marks (INT DC 13)",ability:"INT",dc:13,result:"The marks form a network linking the coast to the inland passage beneath Greyhall. The routes were designed to keep people moving without drawing attention.",codex:"The coastal routes connect to the hidden passage beneath Greyhall."},
   {label:"Look for signs of recent use (WIS DC 12)",ability:"WIS",dc:12,result:"Fresh wax and a recently replaced lantern wick show that someone still maintains the chamber.",codex:"Someone continues to maintain the old route chamber."},
   {label:"Leave a fresh lantern and withdraw",result:"You leave a small light for whoever comes next. The chamber is not yours to claim.",codex:"The old route chamber has been left ready for another traveller."}
  ]},
  {title:"The cartographer's final note",text:"A final note is tucked behind the chart's wooden backing. It is addressed to no one. The cartographer writes that routes are made by people, not rulers; that every border looks permanent until someone needs to cross it; and that a debt can be repaid by leaving a way open. The note ends with a small inward crown.",choices:[
   {label:"Give the chart to the Roadwardens",result:"The Roadwardens agree to maintain the route as a refuge, not a toll road.",rep:2,codex:"The Roadwardens inherit the cartographer's duty to keep a refuge route open."},
   {label:"Leave the chart in the chamber",result:"You return the map to its hiding place. The route remains unclaimed and available to those who need it.",rep:0,codex:"The cartographer's chart remains hidden for future travellers."},
   {label:"Copy the map and share it carefully",result:"You make copies for trusted hands. The route becomes harder to erase, but no single faction controls it.",rep:1,codex:"Copies of the refuge map are held by several trusted people."}
  ]}
 ]}
];
function init(){S.chronicles=S.chronicles||{};S.chronicleLore=S.chronicleLore||[];S.chronicleChoices=S.chronicleChoices||{};}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function current(){init();return chapters.find(c=>c.place===S.at&&((S.chronicles[c.id]||0)<c.stages.length));}
function record(text){S.chronicleLore.push(text);S.codex=S.codex||[];S.codex.push(text);if(typeof note==="function")note(text);}
function start(c){const n=S.chronicles[c.id]||0,st=c.stages[n];scene(st.title+". "+st.text,st.choices.map((choice,i)=>[choice.label,()=>resolve(c,st,choice,i)]).concat([["Return later",go]]));}
function resolve(c,st,choice,i){
 let success=true;
 if(choice.ability&&typeof check==="function"){const ab=A.indexOf(choice.ability);success=check(ab,choice.dc,choice.label);}
 if(!success){say("You do not find a clear answer. The lead remains open; you can return and try another approach.");return go();}
 S.chronicles[c.id]=(S.chronicles[c.id]||0)+1;
 S.chronicleChoices[c.id]=S.chronicleChoices[c.id]||[];
 S.chronicleChoices[c.id].push(i);
 record(st.title+": "+choice.codex);
 if(choice.rep&&typeof gainFaction==="function"){
  const faction=c.id==="ledger"?"conclave":c.id==="bell"?"tidebound":"wardens";
  gainFaction(faction,choice.rep,"Completed a chapter of "+c.title+".");
 } else if(choice.rep&&S.factions){const f=c.id==="ledger"?"conclave":c.id==="bell"?"tidebound":"wardens";S.factions[f]=Math.max(-5,Math.min(10,(S.factions[f]||0)+choice.rep));}
 if(typeof xp==="function")xp(125);
 if(S.chronicles[c.id]>=c.stages.length){S.chronicleLore.push("Completed chronicle: "+c.title);if(typeof note==="function")note("Completed chronicle: "+c.title+".");}
 say(choice.result);
 go();
}
function panel(){
 init();const c=current();if(!c)return "";
 const n=S.chronicles[c.id]||0,st=c.stages[n];
 return '<section class="chronicle-card"><div class="chronicle-kicker">WORLD CHRONICLE · '+(n+1)+' / '+c.stages.length+'</div><h3>'+esc(c.title)+'</h3><p>'+esc(st.title)+'</p><p class="dim">A story thread has surfaced here. Its next chapter will become available as you follow the trail.</p>'+btn("Continue chronicle",()=>start(c))+'</section>';
}
const previous=story;
story=function(){const base=previous();if(!S||S.dead||S.fight||draft.scene||S.over||tab!=="Story")return base;return base+panel();};
const style=document.createElement("style");
style.textContent=".chronicle-card{background:var(--card);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:10px;padding:13px;margin:14px 0}.chronicle-kicker{font-size:.72em;letter-spacing:.12em;opacity:.7;font-weight:700;margin-bottom:5px}.chronicle-card h3{margin:4px 0 8px}.chronicle-card p{margin:6px 0}";
document.head.appendChild(style);
draw();
})();