// Danger levels, puzzles with scattered clues, and preparation. Load after faces.js.
(()=>{
// riddle | right | wrong | wrong | clue | clue
const Z=`How do you calm the star-moth?|Cover your lantern|Ring a bell|Offer bread|Star-moths steer by the brightest flame near them.|A moth keeper once calmed one in total darkness.
Which crest was scraped from the banner?|A sun inside a ring|A black wolf|Crossed hammers|Aurel’s heralds wore the colour of morning.|His coins show a circle around something that shines.
Which rhythm seals the ground?|Two slow, one quick|Three quick|One slow, three quick|The old warding copies a sleeper’s breath, taken twice.|After the second breath comes a single heartbeat.
What must you say to the bellringer?|“Your warning was heard”|“Be silent”|“You are forgiven”|He died before anyone answered him.|He never sought pardon, only an ear.
What do you trade for the letters?|A promise to deliver them|A bag of gold|Fresh meat|The goblin refused coin from three miners.|It guards them because no one swore to carry them on.
Which grave is lit first?|The one with no name|The oldest|The largest|The chapel rite begins with the forgotten.|Every carved stone waits its turn behind the blank one.
Which way do you follow the kites?|Against the wind|With the wind|Straight down|The warm air rises from the hidden stair.|The children flew into the breath, not away from it.
What opens the diary?|The founder’s first name|A silver key|A drop of wax|The lock has letters, not teeth.|She named it for the one who wrote it: Ysolde.
Where do you strike the anvil?|Where it does not weep|Where the tears fall|On the horn|Flawed metal cracks at its wet seam.|A true note rings only from dry iron.
Which memory will the leaf accept?|One that still hurts|A happy one|Someone else’s|The trees refuse borrowed words.|They keep what you would rather drop.
Which purse holds the seal?|The one that weighs least|The fattest|The velvet one|A seal of office is hollow silver.|Thieves here hide treasure where nobody would bother.
Which mask hides the host?|The one with no mouth|The crowned one|The laughing one|Four founders swore aloud.|The fifth would not speak the oath, and was carved silent.
Where do you hide the pearl?|In plain sight among the others|Under the floor|In your boot|The guardian searches only places that are hidden.|A librarian says one pearl looks much like a thousand.
Which note completes the choir?|The one left silent|The highest|The lowest|The fifth singer’s part is a rest.|To refuse the oath was to say nothing at all.
What truth satisfies the wyrm?|What you fear|What you own|Where you were born|Dragons already know names and treasures.|It trades only for what you have never said aloud.
What do you ask the gardener about?|The man’s favourite flower|The king’s army|The crown|He will not speak of thrones.|Each morning he tends one blue bloom before the rest.`.split('\n').map(x=>x.split('|'));
const SHARD_Z={Mirewood:['What does Snik need more than the shard?','A promise of land','Gold','Weapons','His people once held a written grant.','Hunger ends with fields, not coin.'],Greyhall:['How does the ogre’s riddle end: “The more you take, the more you leave…”?','Footsteps','Holes','Crumbs','He asks it of every miner who walks away.','The answer lies behind you in the dust.'],Saltmarrow:['What was the abbess called?','Aurora','Morwen','Edda','Her name began like a sunrise.','The chapel window shows dawn over her chair.']};
const SPOT=['Emberford','Mirewood','Greyhall','Saltmarrow','Port Gilden','Khaz Morun','Sylvaneth','Aeralis'];
const LV=[1,1,2,2,2,2,3,3,3,3,2,3,4,4,4,5],SLV={moss:2,salt:3,iron:4};
const data=k=>{if(k[0]=='t'){const i=+k.slice(1),p=TALES[i][0],o=SPOT.filter(x=>x!=p),a=(i*3+1)%o.length;let b=(i*5+4)%o.length;if(b==a)b=(a+1)%o.length;return{z:Z[i],where:[o[a],o[b]],title:TALES[i][1]}}const p=k.slice(1),o=SPOT.filter(x=>x!=p);return{z:SHARD_Z[p],where:[o[p.length%o.length],o[(p.length+3)%o.length]],title:`the ${p} shard`}};
const st=k=>(S.puz??={})[k]??={clues:[],day:0};
const mix=(a,k)=>{const h=(k.length*7+k.charCodeAt(k.length-1))%a.length;return a.slice(h).concat(a.slice(0,h))};
function puzzle(k,next){const s=st(k),{z,where,title}=data(k);if(s.solved)return true;s.seen=1;
const known=s.clues.map(i=>`Clue: ${z[4+i]}`).join(' '),hint=where.filter((_,i)=>!s.clues.includes(i));
const wait=()=>scene(`A puzzle bars the way. ${z[0]} ${known||'You do not know enough yet.'}${hint.length?` People speak of answers in ${hint.join(' and ')}.`:''}${s.day==S.day?' Your last mistake means you cannot try again today.':''}`,
(s.day==S.day?[]:mix(z.slice(1,4),k).map(a=>[a,()=>{if(a==z[1]){s.solved=1;xp(100);say('It works. Careful thought pays off.');note(`Solved the puzzle of ${title}.`);save();next()}else{s.day=S.day;const n=d(6);S.hp=Math.max(1,S.hp-n);say(`Wrong. Something lashes back for ${n} damage.`);note(`Failed the puzzle of ${title}.`);save();wait()}}])).concat([['Leave and learn more',go]]));
wait();return false}
// preparation before a confrontation
function prep(k,next){const s=st(k);if(s.ready==S.day)return true;const lv=LV[+k.slice(1)],ready=()=>{s.ready=S.day;save();next()};
scene(`${lv>S.lv?`This is beyond you: danger level ${lv}, and you are level ${S.lv}. `:''}How do you prepare?`,[['Scout the ground (Intelligence)',()=>{if(check(3,12,'Scouting')){(S.q??={})[k.slice(1)]??={stage:2};S.q[k.slice(1)].bonus=3;say('You find an advantage. The clever approach will be easier.')}else say('You learn nothing useful.');ready()}],['Lay a trap (Wisdom)',()=>{if(check(4,12,'Trap')){S.trap=1;say('The trap is set for any fight here.')}else say('The trap will not hold.');ready()}],['Go in directly',ready],['Withdraw for now',go]]);return false}
window.beforeConfront=(i,next)=>puzzle('t'+i,next)&&prep('t'+i,next);
const oldSeek=seek;seek=function(){const k='s'+S.at;if(SHARD_Z[S.at]&&!puzzle(k,oldSeek))return;oldSeek()};
// dangerous foes are tougher than their usual selves
function level(w){if(!w)return 0;if(w.startsWith('t:'))return LV[+w.slice(2)];if(SLV[w])return SLV[w];if(w=='side')return S.side?.level||1;if(w.startsWith('c:'))return 3;return w=='king'?5:0}
const oldFight=fight;fight=function(key,win,boss){oldFight(key,win,boss);const F=S.fight;if(!F)return;const over=Math.max(0,level(win)-S.lv);if(over){F.hp+=14*over;F.over=over;say(`This foe is above your level. It is tougher and hits harder. Guard, study it, or flee.`)}if(S.trap){S.trap=0;const n=roll(3,6);F.hp=Math.max(1,F.hp-n);say(`Your trap bites for ${n}.`)}save();draw()};
const oldEnemy=enemy;enemy=function(){const F=S.fight,before=S.hp;oldEnemy();if(F?.over&&S.fight===F&&S.hp<before&&S.hp>0){const n=F.over*2;S.hp-=n;say(`Its strength costs you ${n} more.`);if(S.hp<=0)dying()}};
const oldNew=newQuest;newQuest=function(){S.nextLevel=Math.min(5,S.lv+d(3)-1);oldNew()};
const rank=l=>l>S.lv+1?'deadly':l>S.lv?'hard':'fair';
function notes(){let h='<h3>Case notes</h3>';for(const [k,s] of Object.entries(S.puz||{})){const {z,where,title}=data(k);h+=`<p><b>${title}</b>${s.solved?' (solved)':''}<br>${z[0]}<br>${s.clues.map(i=>z[4+i]).join('<br>')}${s.solved||s.clues.length==2?'':`<br><span class="dim">Seek answers in ${where.filter((_,i)=>!s.clues.includes(i)).join(' and ')}.</span>`}</p>`}return h}
const prev=draw;draw=function(){if(S?.side&&!S.side.level){S.side.level=S.nextLevel||S.lv;S.side.pay=(S.side.pay>0?S.side.pay:0)+25*Math.max(0,S.side.level-S.lv)}prev();if(!S)return;
if(tab=='Journal')$('m').insertAdjacentHTML('afterbegin',notes());
if(tab!='Story'||S.fight||draft.scene)return;const list=$('list');if(!list)return;
list.querySelectorAll('button').forEach(b=>{const i=TALES.findIndex(t=>b.textContent.startsWith('Side story: '+t[1]));if(i>=0)b.textContent+=` · level ${LV[i]}, ${rank(LV[i])}`;if(S.side&&b.textContent.startsWith('Side quest'))b.textContent+=` · level ${S.side.level}, ${rank(S.side.level)}`});
for(const [k,s] of Object.entries(S.puz||{})){if(s.solved)continue;const {z,where,title}=data(k);where.forEach((p,i)=>{if(p!=S.at||s.clues.includes(i)||s['try'+i]==S.day)return;const b=document.createElement('button');b.textContent=`Seek a clue about ${title} (Investigation)`;
b.onclick=()=>{msg=[];s['try'+i]=S.day;if(typeof advanceWorldTime=='function')advanceWorldTime(60,'');const friend=Object.values(S.talk||{}).some(m=>m.trust>=2);if(check(3,12,'Investigation')||friend&&(say('A friend who trusts you points the way.'),1)){s.clues.push(i);say(z[4+i]);note(`Clue about ${title}: ${z[4+i]}`)}else say('No luck today. Try again tomorrow, or earn someone’s trust.');save();draw()};list.prepend(b)})}};
draw();
})();
