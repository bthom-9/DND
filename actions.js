// 5e skills, combat actions and everyday commands for the offline Dungeon Master.
(()=>{
// name: [ability index, words that trigger it, success, failure]
const SK={Athletics:[0,/athletic|climb|swim|jump|lift|push|force|break down/,'Your strength carries you through.','Your grip fails and you come up short.'],
Acrobatics:[1,/acrobat|balance|tumble|flip|vault/,'You move with easy grace.','You stumble and land hard.'],
'Sleight of Hand':[1,/sleight|pickpocket|steal|palm|pick (the )?lock/,'Your fingers are quicker than any eye.','You fumble, and someone notices.'],
Stealth:[1,/stealth|sneak|hide|creep|shadow/,'You pass unseen and overhear talk of the founders’ oath.','A board creaks and heads turn.'],
Arcana:[3,/arcana|magic|rune|enchant|spellwork/,'You recognise an old binding pattern, the kind used to hold something alive.','The magic here means nothing to you yet.'],
History:[3,/history|recall|remember|legend|lore/,'You recall that four founders once swore a shared oath.','The dates and names slip away from you.'],
Investigation:[3,/investigat|examine|inspect|deduce|clue|search|read/,'You piece together a clue others missed.','You find only dust and guesses.'],
Nature:[3,/nature|plant|herb|weather|terrain/,'You read the land well and gather useful herbs.','One leaf looks much like another today.'],
Religion:[3,/religion|god|holy|shrine|pray|ritual/,'You know the rite, and a keeper blesses you for it.','The symbols are unfamiliar.'],
'Animal Handling':[4,/animal|horse|dog|calm|tame|feed the|pet the/,'The creature settles and trusts you.','The animal shies away, hackles up.'],
Insight:[4,/insight|lying|motive|trust|sense their|read (the|their) (face|mood)/,'You see what they are not saying.','Their face gives nothing away.'],
Medicine:[4,/medicine|heal|bandage|first aid|tend|wound|stabili/,'You clean and bind the wounds properly.','The dressing will not hold.'],
Perception:[4,/perception|look|listen|watch|spot|notice|scan/,'Your senses catch something hidden.','Nothing stands out.'],
Survival:[4,/survival|forage|hunt|track|fish|gather/,'You follow the signs and find food.','The trail and the larder both stay empty.'],
Deception:[5,/decei|deceive|lie to|bluff|disguise|trick/,'They believe every word.','They catch the flaw in your story.'],
Intimidation:[5,/intimidat|threaten|scare|menace|demand/,'They back down and tell you what you want.','They bristle and call for friends.'],
Performance:[5,/perform|sing|dance|juggle|play (a|my)|tell a tale/,'The crowd loves it and coins fly.','A polite cough is your only applause.'],
Persuasion:[5,/persua|convince|negotiat|ask|plead|talk|chat|greet|bargain/,'Your words win a friend.','They are not moved.']};
const PROF={Barbarian:['Athletics','Survival'],Bard:['Performance','Persuasion','Deception'],Cleric:['Religion','Medicine'],Druid:['Nature','Animal Handling'],Fighter:['Athletics','Perception'],Monk:['Acrobatics','Stealth'],Paladin:['Persuasion','Religion'],Ranger:['Survival','Perception','Stealth'],Rogue:['Stealth','Sleight of Hand','Deception','Investigation'],Sorcerer:['Arcana','Intimidation'],Warlock:['Arcana','Deception'],Wizard:['Arcana','History']};
const EXPERT={Rogue:['Stealth','Sleight of Hand'],Bard:['Performance','Persuasion']};
const bonus=n=>sm(SK[n][0])+((S.skills||PROF[S.cls]).includes(n)?prof():0)+((EXPERT[S.cls]||[]).includes(n)?prof():0)+gear('chk');
function skill(n,dc,adv){const a=d(20),b=adv?d(20):0,r=Math.max(a,b),t=r+bonus(n);say(`${n} check: ${adv?`rolled ${a} and ${b} with advantage`:`rolled ${r}`}, total ${t} against DC ${dc}. ${t>=dc?'Success.':'Failure.'}`);return t>=dc}
const time=m=>{if(typeof advanceWorldTime=='function')advanceWorldTime(m,'')};
const done=()=>{save();draw();return true};
function reward(n){if(n=='Survival'){S.food=(S.food||0)+1;say('You add a day of food to your supplies.')}
else if(n=='Medicine'&&S.hp<S.max){const h=d(4);S.hp=Math.min(S.max,S.hp+h);say(`You recover ${h} HP.`)}
else if(n=='Performance'){const g=roll(2,6);S.gold+=g;say(`You earn ${g} gold.`)}
else if(n=='Sleight of Hand'){const g=roll(3,6);S.gold+=g;S.rep--;say(`You come away with ${g} gold.`)}
else if(n=='Nature'){S.inv??={};S.inv.herbs=(S.inv.herbs||0)+1}
else if(n=='Persuasion'||n=='Religion')S.rep++;
else if(n=='Perception'&&d(4)==1){const g=roll(2,8);S.gold+=g;say(`Among the clutter you find ${g} gold.`)}}
const HELP=()=>`Skills: ${Object.keys(SK).join(', ')}. In a fight: attack, cast, dash, disengage, dodge, help, hide, ready, search, grapple, shove, use a potion, flee. Any time: eat, drink, rest, drink a potion, check my pack, map, journal or character.`;
function combat(t){const F=S.fight;let m;
if(/dash|sprint/.test(t)){F.far=1;m='You Dash clear of your foe.'}
else if(/disengage|withdraw/.test(t)){F.far=1;F.guard=1;m='You Disengage carefully, guard up.'}
else if(/grapple|grab|wrestle|restrain/.test(t)){if(skill('Athletics',13)){F.guard=1;m='You hold your foe fast, spoiling its attack.'}else m='It twists out of your grasp.'}
else if(/hide|sneak/.test(t)){if(skill('Stealth',12)){F.guard=1;F.studied=1;m='You Hide. You are harder to hit and your strikes will bite deeper.'}else m='There is nowhere to hide.'}
else if(/help|assist|distract/.test(t)){F.studied=1;m=S.pal?`You Help ${S.pal} find an opening: +3 damage.`:'You feint to make an opening: +3 damage.'}
else if(/ready|wait for|counter/.test(t)){F.guard=1;m='You Ready a counterstrike.';msg.push(m);hit(C[S.cls][2],sm(C[S.cls][1]),'Readied attack');m='';if(F.hp<=0){S.fight=null;say(`${F.n} falls.`);xp(FOES[F.key][7]);note(`Defeated ${F.n}.`);after(F.win);return done()}}
else if(/search|perception|look|investigat/.test(t)){if(skill('Investigation',12)){F.studied=1;m='You spot a weakness: +3 damage.'}else m='You see no opening.'}
else return false;
if(m)say(m);enemy();return done()}
function common(t){let m;
const page=/(inventory|my pack|my bag)/.test(t)?'Pack':/\bmap\b/.test(t)?'Map':/journal/.test(t)?'Journal':/character sheet|my character|my stats/.test(t)?'Hero':'';
if(page){tab=page;draw();return true}
if(/what can i do|help me|^help$|commands|list actions/.test(t)){say(HELP());return done()}
if(/potion/.test(t)){if(S.potions){const h=roll(2,4)+2;S.potions--;S.hp=Math.min(S.max,S.hp+h);m=`You drink a potion and recover ${h} HP.`}else m='You have no potions.'}
else if(/\beat\b|meal|ration/.test(t)){if(S.food>0){S.food--;time(30);m='You eat a day’s rations.'}else m='You have no food. Try foraging or buying some.'}
else if(/drink (water|from)|waterskin/.test(t)){if(S.water>0){S.water--;time(5);m='You drink your fill.'}else m='Your water is gone.'}
else if(/short rest|catch my breath/.test(t)){const b=[...document.querySelectorAll('#list button')].find(x=>/short rest/i.test(x.textContent));if(b){b.click();return true}m='You have no need to rest yet.'}
else if(/long rest|sleep|camp/.test(t)){if(S.food<1)m='You need food before you can settle in for the night.';else{S.food--;time(480);S.hp=S.max;S.used=[0,0,0];S.wind=1;m='You make camp and wake restored.'}}
else if(/^(i )?wait|pass (the )?time/.test(t)){time(60);m='An hour passes.'}
else return false;
say(m);return done()}
window.doAction=(t,text)=>{const reply=()=>{msg=[`<i>You: ${esc(text)}</i>`]};
if(S.fight){reply();return combat(t)}
reply();if(common(t))return true;
const n=Object.keys(SK).find(k=>t.includes(k.toLowerCase()))||(/persua|convince|negotiat|bargain/.test(t)?'Persuasion':null)||Object.keys(SK).find(k=>SK[k][1].test(t));if(!n)return false;
const key=`${S.at}|${n}|${S.day}`;S.tried??={};if(S.tried[key]){say('“You have learned all you can that way today. What else?”');return done()}S.tried[key]=1;
const hard=/guard|locked|royal|vault|noble|sealed/.test(t),adv=S.pal&&/together|with help|help from|with my companion/.test(t);
say(`You try it in ${PLACES[S.at]}.`);
if(skill(n,hard?15:12,adv)){say(SK[n][2]);reward(n);note(`${n} paid off in ${S.at}.`)}else{say(SK[n][3]);if(n=='Sleight of Hand'||n=='Intimidation')S.rep--}
time(15);say('“What do you do next?”');return done()};
const prev=draw;
draw=function(){prev();if(S&&tab==='Hero')$('m').insertAdjacentHTML('beforeend','<h3>Skills</h3><p>'+Object.keys(SK).map(n=>`${n} ${bonus(n)>=0?'+':''}${bonus(n)}${(S.skills||PROF[S.cls]).includes(n)?' (proficient)':''}`).join('<br>')+'</p>')};
})();
