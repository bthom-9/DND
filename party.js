// Prologue, earned companions, party loyalty. Load after talk.js.
(()=>{
// place, meeting, [approach, ability, DC] x2, their reason to join, values mercy?, personal request [text, ability]
const C8={Brannoc:['Greyhall','A dwarf is wedged under a fallen beam, humming calmly.',['Heave the beam off',0,12],['Talk him through freeing himself',4,12],'“I owe a debt now. I pay mine walking beside people.”',true,['Brannoc asks you to help him word an apology to the clan he left.',5]],
Sefi:['Port Gilden','A halfling’s hand is halfway into your pack.',['Catch her wrist',1,13],['Offer to split a meal instead',5,12],'“Somebody I robbed wants me dead. You look like good cover.”',false,['Sefi needs a ledger lifted before it names her friends.',1]],
Ilvara:['Mirewood','An arrow lands a finger’s width from your boot.',['Stand still and name yourself',4,12],['Spot where she is hiding',3,13],'“Whatever burned my forest went your way.”',true,['Ilvara finds burnt bark and asks you to read it with her.',3]],
Torvek:['Khaz Morun','A goliath is losing an argument with three toll keepers.',['Stand at his side',0,13],['Settle the sum fairly',3,12],'“You paid into my account. I keep count.”',false,['Torvek wants a witness while he faces the clan that exiled him.',5]],
Nyx:['Aeralis','A tiefling lamplighter is being blamed for a snapped chain.',['Argue her innocence',5,13],['Show how the chain really broke',3,13],'“Nobody has ever checked before blaming me.”',true,['Nyx asks you to follow her down a stair she fears.',4]],
Orrin:['Sylvaneth','A gnome is chasing his own map as it redraws itself.',['Catch the map',1,12],['Work out its pattern',3,13],'“It keeps drawing you. I want to know why.”',true,['Orrin’s map shows his old workshop, erased. He wants it found.',3]],
Calla:['Saltmarrow','A singer stands waist-deep in the tide, not moving.',['Wade in after her',0,12],['Join her song',5,12],'“You did not tell me to stop looking.”',true,['Calla hears her sister’s voice in a shell and asks you to listen.',4]],
Rook:['Emberford','A glass knight kneels at a king’s broken statue.',['Kneel beside him',4,13],['Name the crest on the plinth',3,13],'“I served someone once. I would like to choose this time.”',false,['Rook asks you to stand guard while he forces an old memory.',2]]};
const find=n=>S.party.find(x=>x.name==n),lead=()=>{S.pal=S.party[0]?.name||''};
function ensureVitals(c){
 let changed=false,level=Math.max(1,Math.min(12,Math.floor(Number(S.lv)||1)));
 if(!Number.isFinite(Number(c.maxHp))||Number(c.maxHp)<=0){c.maxHp=10+3*level;if(!Number.isFinite(Number(c.hp)))c.hp=c.maxHp;c.combatLevel=level;changed=true}
 else{const prior=Math.max(1,Math.floor(Number(c.combatLevel)||level)),gain=Math.max(0,level-prior)*3;if(gain){c.maxHp+=gain;if(Number(c.hp)>0)c.hp+=gain;changed=true}if(Number(c.combatLevel)!==level){c.combatLevel=level;changed=true}}
 if(!Number.isFinite(Number(c.hp))){c.hp=c.maxHp;changed=true}
 const hp=Math.max(0,Math.min(Number(c.maxHp),Number(c.hp)));if(hp!==Number(c.hp)){c.hp=hp;changed=true}
 const defaults={ac:12,speed:30,dexterity:10,attackBonus:2+(typeof prof==='function'?prof():2),damageDice:1,damageSides:6,damageBonus:2};
 Object.keys(defaults).forEach(k=>{if(!Number.isFinite(Number(c[k]))){c[k]=defaults[k];changed=true}});
 const status=Number(c.hp)>0?'active':'unconscious';if(c.combatStatus!==status){c.combatStatus=status;changed=true}
 return changed
}
function setup(){if(!S.party){S.party=S.pal?[{name:S.pal,ok:1}]:[];S.met={};S.lastRep=S.rep;if(S.journal.length>2)S.intro=1}S.met??={};let changed=false;S.party.forEach(c=>{if(c&&ensureVitals(c))changed=true});if(changed)save()}
function meet(n){draft.npc=n;const [place,text,a,b,why,mercy]=C8[n],m=S.met[n]??={stage:0,day:0};m.day=S.day;
if(m.stage==0){const tryIt=([t,ab,dc])=>[`${t} (${A[ab]})`,()=>{if(check(ab,dc,t)){m.stage=1;note(`Met ${n} at ${place}. We parted on good terms.`);say(`${n} will remember this. You may cross paths again in ${place}.`)}else{say(`${n} shrugs you off. Perhaps another day.`)}go()}];
scene(text,[tryIt(a),tryIt(b),['Leave them be',go]])}
else{const join=t=>()=>{if(S.party.length>=3){say('Your party is full. They will wait here.');return go()}S.party.push(ensureVitals({name:n,ok:t}));m.stage=2;lead();note(`${n} joined me.`);say(`${n} joins your party.`);go()};
scene(`${n} finds you again. ${why} Then: “What are you really after?”`,[['“To protect people.”',mercy?join(1):()=>{say(`“Noble. That gets people killed.” ${n} will think about it.`);go()}],['“To finish this, whatever it takes.”',mercy?()=>{say(`${n} studies you. “Ask me again when you know what that costs.”`);go()}:join(1)],['“I don’t know yet.” (Charisma)',()=>{if(check(5,12,'Honesty'))join(0)();else{say('They are not convinced yet.');go()}}]])}}
function encounter(){if(S.fight||S.dead||draft.scene||S.party.length>=3)return;
const n=Object.keys(C8).find(n=>C8[n][0]==S.at&&!find(n)&&(S.met[n]?.day??-9)<=S.day-2);if(n&&(S.met[n]||d(10)<=7))meet(n)}
function ask(c){const [t,ab]=C8[c.name][6];tab='Story';scene(t,[[`Help (${A[ab]} DC 13)`,()=>{c.asked=S.day;if(check(ab,13,'Loyalty')){c.loyal=1;c.ok+=2;xp(200);note(`Stood by ${c.name}. Their loyalty is mine: +2 damage.`)}else say(`It goes badly, but ${c.name} thanks you for trying.`);go()}],['Not now',go]])}
function panel(){let h=`<h2>Party (${S.party.length} of 3)</h2>`;if(!S.party.length)h+='<p>You travel alone. Companions are met on the road, and trust is earned.</p>';
S.party.forEach(c=>{ensureVitals(c);const mood=c.loyal?'devoted':c.ok>=3?'trusting':c.ok>=0?'watchful':'unhappy',status=c.combatStatus==='unconscious'?'Unconscious':'Active';h+=`<h3>${c.name}</h3><p>${PALS[c.name]||'Companion'}. Mood: ${mood}.</p><p class="dim">HP: ${c.hp}/${c.maxHp} · AC: ${c.ac} · ${status}</p>`;
if(c.talked!=S.day)h+=btn(`Talk with ${c.name}`,()=>{c.talked=S.day;c.ok++;say(pick(mood=='unhappy'?['“I did not sign up for this.”','“We need to agree on what we are.”']:['“I keep thinking about home.”','“You did better today than you think.”','“If it goes wrong up there, do not wait for me.”']));tab='Story';save();draw()});
if(c.ok>=3&&!c.loyal&&c.asked!=S.day)h+=btn(`${c.name} has something to ask`,()=>ask(c));
h+=btn(`Part ways with ${c.name}`,()=>{if(confirm('Part ways?')){S.party=S.party.filter(x=>x!=c);S.met[c.name]={stage:1,day:S.day};lead();save();draw()}})});return h}
const oldGear=gear;gear=function(k){return oldGear(k)+(k=='dmg'&&S.party?.some(c=>c.loyal)?2:0)};
// approval follows what you do
function judge(){const delta=Math.sign(S.rep-(S.lastRep??S.rep));S.lastRep=S.rep;if(!delta)return;
S.party=S.party.filter(c=>{c.ok+=C8[c.name][5]?delta:(delta<0?1:0);if(c.ok>-3)return true;note(`${c.name} left, unable to stand by my choices.`);say(`${c.name} leaves the party.`);S.met[c.name]={stage:1,day:S.day+5};return false});lead()}
function prologue(){const b=S.bg||{},end=t=>()=>{S.intro=1;say(t);note(t);go()};
draft.scene=[`Dusk, and rain. You walk into Emberford alone, far from ${b.home||'home'}, carrying the memory of ${esc(b.who||'someone you miss')}. The river steams although the night is cold. Ahead, a cart has tipped into the ditch and its driver is shouting.`,
[['Put your shoulder to the cart (Strength)',()=>{const ok=check(0,10,'Lift');S.rep+=ok?1:0;end(ok?'The cart comes free. The driver says Rosa at the inn feeds anyone who helps.':'You slip, but the driver thanks you for stopping and points you to Rosa’s inn.')()}],
['Ask what spooked the horse',end('“Light under the water,” the driver whispers. Rosa at the inn has heard the same.')],
['Walk on to the inn',end('You keep your head down. Behind you the shouting fades. The inn is warm, strangely warm underfoot.')]]]}
const prev=draw;draw=function(){if(S){setup();judge();if(!S.intro&&!draft.scene&&!S.fight)prologue()}prev();if(!S)return;
document.querySelectorAll('#m button').forEach(b=>{if(b.textContent.startsWith('Recruit '))b.remove()});
if(tab=='Party'){acts=[];$('m').innerHTML=panel()}
if(tab=='Story'&&S.party.length>1){const p=$('top')?.querySelector('p.dim');if(p)p.textContent+=', and '+S.party.slice(1).map(c=>c.name).join(' and ')}
const t=document.createElement('button');t.textContent='Party';t.onclick=()=>{tab='Party';msg=[];draw();scrollTo(0,0)};$('sheet')?.appendChild(t);
if(tab=='Story'&&!S.fight&&!draft.scene&&!draft.ask&&S.intro&&S.lastAt!==S.at){S.lastAt=S.at;encounter();save()}};
draw();
})();
