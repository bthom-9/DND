// Inventory, merchants, world events, rumours, tactical combat and save files.
// name, price, weight (lb), slot, stat, bonus, sold at
const GOODS={sword:['Forged longsword',60,3,'weapon','dmg',2,['Khaz Morun','Emberford']],bow:['Silverwood bow',75,2,'weapon','dmg',2,['Sylvaneth']],mail:['Chain shirt',90,20,'armour','ac',1,['Khaz Morun']],leather:['Reinforced leathers',40,10,'armour','ac',1,['Emberford','Port Gilden']],shield:['Oak shield',30,6,'shield','ac',1,['Emberford','Greyhall']],lens:['Scholar’s lens',55,1,'charm','chk',1,['Aeralis','Port Gilden']],wand:['Carved focus',70,1,'charm','spell',3,['Sylvaneth','Aeralis']],silk:['Trade silk',25,1,'','',0,['Port Gilden']],ore:['Iron ingots',15,10,'','',0,['Khaz Morun','Greyhall']],herbs:['Healing herbs',8,1,'','',0,['Sylvaneth','Mirewood','Saltmarrow']]};
const FOLK={Emberford:['Hale the smith',7,19],'Khaz Morun':['Borga Ironhand',6,22],Sylvaneth:['Ilen the fletcher',5,18],'Port Gilden':['Dockmaster Quell',10,24],Aeralis:['Master Ives',8,17],Greyhall:['Widow Brisk',7,18],Mirewood:['Nettle the trapper',6,20],Saltmarrow:['Brother Coil',8,20]};
function eco(){S.inv??={};S.chest??={};S.worn??={};S.sim??={day:S.day,rumours:[],events:{},seen:S.journal.length}}
const carried=()=>Object.entries(S.inv).reduce((t,[k,n])=>t+GOODS[k][2]*n,0)+(S.potions||0)*.5+(S.food||0)*2+(S.water||0)*4;
const capacity=()=>S.st[0]*15,laden=()=>carried()>capacity();
const oldGear=gear;
gear=function(k){if(!S.worn)return oldGear(k);let t=oldGear(k);Object.values(S.worn).forEach(id=>{if(GOODS[id][4]==k)t+=GOODS[id][5]});if(k=='chk'&&laden())t-=2;if(k=='dmg'&&S.fight)t+=(S.fight.studied?3:0)+(S.fight.prone?4:0);return t};
const price=(id,at)=>{const g=GOODS[id];let p=g[1]*(g[6].includes(at)?1:1.4);const e=S.sim.events[at];if(e)p*=e.kind=='festival'?.85:1.5;return Math.round(p)};
const open_=at=>{const f=FOLK[at],h=Math.floor((S.time?S.time.minute:600)/60);return f&&h>=f[1]&&h<f[2]};
function act(f,m){return()=>{f();if(m)say(m);save();draw()}}
function packPanel(){let h=`<h2>Pack</h2><p>${carried().toFixed(1)} of ${capacity()} lb${laden()?'. Overloaded: −2 to checks and slower travel':''}. Gold ${S.gold}.</p>`;
for(const [k,n] of Object.entries(S.inv)){if(!n)continue;const g=GOODS[k];h+=`<h3>${g[0]} ×${n}</h3>`;if(g[3])h+=btn(S.worn[g[3]]==k?'Unequip':`Equip (+${g[5]} ${g[4]})`,act(()=>{if(S.worn[g[3]]==k)delete S.worn[g[3]];else S.worn[g[3]]=k}));if(S.at=='Emberford')h+=btn('Store in your chest',act(()=>{move(S.inv,S.chest,k)}))}
if(S.at=='Emberford')for(const [k,n] of Object.entries(S.chest))if(n)h+=btn(`Take ${GOODS[k][0]} from chest (${n})`,act(()=>move(S.chest,S.inv,k)));return h}
function move(a,b,k){a[k]--;b[k]=(b[k]||0)+1;const s=GOODS[k][3];if(s&&!S.inv[k]&&S.worn[s]==k)delete S.worn[s]}
function townPanel(){const at=S.at,f=FOLK[at],e=S.sim.events[at];let h=`<h2>${at}</h2>`;if(e)h+=`<p><b>${e.text}</b></p>`+(e.kind=='bandits'&&!S.fight?btn('Drive off the raiders',()=>{tab='Story';fight('bandit','e:'+at)}):'');
if(f){h+=`<h3>${f[0]}</h3>`;if(!open_(at))h+=`<p>The stall is closed. Open ${f[1]}:00 to ${f[2]}:00.</p>`;else{h+=`<p>“${S.spared.length?'I hear you show mercy.':S.rep<0?'Coin first, stranger.':'Take a look.'}”</p>`;
for(const [k,g] of Object.entries(GOODS))if(g[6].includes(at))h+=btn(`Buy ${g[0]}, ${price(k,at)} gp`,act(()=>{const p=price(k,at);if(S.gold<p)return say('Not enough gold.');S.gold-=p;S.inv[k]=(S.inv[k]||0)+1;say(`Bought ${g[0]}.`)}));
for(const [k,n] of Object.entries(S.inv))if(n)h+=btn(`Sell ${GOODS[k][0]}, ${Math.floor(price(k,at)/(GOODS[k][6].includes(at)?2:1.6))} gp`,act(()=>{S.gold+=Math.floor(price(k,at)/(GOODS[k][6].includes(at)?2:1.6));move(S.inv,{},k)}))}}
h+='<h3>Rumours heard here</h3>'+(S.sim.rumours.filter(r=>r.at.includes(at)).slice(-6).reverse().map(r=>`<p>${r.hops>2?'Some swear that, somehow, ':r.hops?'Travellers say ':''}${esc(r.text)} <span class="dim">(from ${r.from}, day ${r.day}, ${r.hops>2?'doubtful':r.hops?'secondhand':'reliable'})</span></p>`).join('')||'<p class="dim">Nothing yet.</p>');return h}
const rumour=(text,from,day)=>S.sim.rumours.push({text,from,day,at:[from],hops:0});
function simulate(){const M=S.sim;S.journal.slice(M.seen).filter(x=>/Defeated|Saved|Finished|Claimed/.test(x)).forEach(x=>rumour(`a stranger named ${S.name}: “${x.replace(/^Day \d+: /,'')}”`,S.at,S.day));M.seen=S.journal.length;
for(let day=Math.max(M.day,S.day-60)+1;day<=S.day;day++){M.rumours.forEach(r=>{const next=r.at.flatMap(near).filter(p=>!r.at.includes(p));if(next.length){r.at.push(pick(next));r.hops++}});
for(const [p,e] of Object.entries(M.events))if(day>=e.ends){delete M.events[p];if(e.kind=='bandits'){M.events[p]={kind:'shortage',text:'Raiders cut the road. Food is scarce and prices are high.',ends:day+4};rumour(`${p} is going hungry.`,p,day)}}
if(d(4)==1){const p=pick(Object.keys(FOLK)),kind=pick(['bandits','festival','shortage']);const text={bandits:'Raiders are troubling the road.',festival:'A festival has filled the streets. Goods are cheaper.',shortage:'Supplies are short and prices are high.'}[kind];M.events[p]={kind,text,ends:day+3};rumour(`${p}: ${text}`,p,day)}}
M.day=S.day;M.rumours=M.rumours.slice(-40)}
const oldAfter=after;
after=function(w){if(w&&w.startsWith('e:')){delete S.sim.events[w.slice(2)];S.rep++;note(`Saved the road to ${w.slice(2)} from raiders.`);return}oldAfter(w)};
const oldTravel=travel;
travel=function(p){if(laden()&&typeof advanceWorldTime=='function'){advanceWorldTime(240,'');say('Your heavy pack slows you by four hours.')}oldTravel(p)};
// tactics
const BIG=['ogre','golem','king'],oldEnemy=enemy;
function win(msg){const F=S.fight,w=F.win;S.fight=null;say(msg);xp(FOES[F.key][7]);note(msg);after(w)}
enemy=function(){const F=S.fight;if(!F)return;F.round=(F.round||0)+1;F.prone=0;const guard=F.guard;F.guard=0;
if(F.key=='goblin'&&F.hp<3)return win('The goblin throws down its blade and flees.');
if(F.key=='king'&&!F.phase&&F.hp<33){F.phase=1;F.hp+=12;say('The crown blazes. The king enters his second phase!')}
if(F.far){F.far=0;return say(`${F.n} spends its turn closing the distance.`)}
const heavy=BIG.includes(F.key)&&F.round%3==0;if(heavy&&!guard){const n=roll(3,8);S.hp-=n;say(`${F.n}’s crushing blow lands for ${n}.`);if(S.hp<=0)dying();return}
if(guard)S.buff=(S.buff||0)+4;oldEnemy();if(guard)S.buff-=4;
if(S.fight&&BIG.includes(F.key)&&F.round%3==2)say(`${F.n} draws back for a heavy blow. Guard now!`)};
function tactic(a){const F=S.fight;
if(a=='guard'){F.guard=1;say('You raise your guard: +4 AC.')}
if(a=='back'){F.far=1;say('You fall back, gaining distance.')}
if(a=='study'&&check(3,12,'Study')){F.studied=1;say('You find a weak point: +3 damage.')}
if(a=='shove'&&check(0,13,'Shove')){say(`${F.n} is knocked down. Strike now for +4 damage.`);F.prone=1;save();return draw()}
if(a=='talk'){if(F.key=='bandit'&&S.gold>=15&&confirm('Pay 15 gold to end the fight?')){S.gold-=15;S.fight=null;say('The bandit takes the coin and leaves.');save();return draw()}
if(check(5,14,'Demand surrender')){S.spared.push(F.n);S.rep++;win(`${F.n} yields, and you let it live.`);save();return draw()}}
enemy();save();draw()}
const oldStory=story;
story=function(){let h=oldStory();const F=S&&S.fight;if(!F)return h;h+=btn('Guard',()=>tactic('guard'))+btn(F.far?'Holding at range':'Fall back',()=>tactic('back'))+btn('Study for a weakness (Intelligence)',()=>tactic('study'))+btn('Shove (Strength)',()=>tactic('shove'));if(F.key!='king'&&F.hp<FOES[F.key][1]/2)h+=btn('Offer terms',()=>tactic('talk'));return h};
// save files: share to iCloud Drive, or choose a file to restore
function shareSave(){const f=new File([JSON.stringify(S)],`hollow-crown-${S.name}-day${S.day}.json`,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]}))return navigator.share({files:[f]}).catch(()=>{});const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()}
function fileUI(){const box=document.createElement('div');box.innerHTML='<h3>Save file (iCloud Drive)</h3><button>Export save file</button><label>Restore from a file<input type="file" accept=".json,application/json"></label>';box.querySelector('button').onclick=shareSave;
box.querySelector('input').onchange=async e=>{try{const x=JSON.parse(await e.target.files[0].text());if(!Array.isArray(x.st)||!Array.isArray(x.journal))throw 0;if(confirm('Replace the current game with this save?')){S=x;draft={};tab='Story';eco();save();draw()}}catch(err){alert('That file is not a Hollow Crown save.')}};return box}
const oldDraw2=draw;
draw=function(){if(S){eco();simulate()}oldDraw2();if(!S)return;eco();
if(tab=='Pack'||tab=='Town'){acts=[];$('m').innerHTML=tab=='Pack'?packPanel():townPanel()}
if(tab=='Save')$('m').appendChild(fileUI());
for(const t of ['Town','Pack']){const b=document.createElement('button');b.textContent=t;b.onclick=()=>{tab=t;msg=[];draw();scrollTo(0,0)};$('n').appendChild(b)}};
