// App shell, side menu, tap-to-roll dice, 5e character details and printable sheet. Load last.
(()=>{
const css=document.createElement('style');css.textContent=`
body{padding:env(safe-area-inset-top) 12px 0;height:100dvh;overflow:hidden;box-sizing:border-box}#n,#sheet{display:none!important}
#bar{display:flex;align-items:center;gap:10px;height:52px;width:min(100%,1240px);max-width:1240px;margin:auto;padding:0 2px;box-sizing:border-box}#bar button{min-height:44px}#bar b{color:var(--hot);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#m{height:calc(100dvh - 52px - env(safe-area-inset-top));overflow:auto;padding-bottom:calc(16px + env(safe-area-inset-bottom));box-sizing:border-box}
#m.split{display:flex;flex-direction:column;overflow:hidden;padding:0}#m.split #top{flex:0 1 auto;max-height:60%;overflow:auto;margin:0 0 8px}
#m.split #choices{flex:1;min-height:30%;overflow:auto;padding-bottom:calc(16px + env(safe-area-inset-bottom));border-top:2px solid var(--line)}
#m.split #top>svg{height:92px}#m.split #top canvas[aria-label^=Portrait]{width:84px!important}
#side{position:fixed;top:0;bottom:0;left:0;width:min(84vw,330px);background:var(--bg);border-right:3px solid var(--hot);z-index:40;overflow:auto;padding:calc(10px + env(safe-area-inset-top)) 12px 30px;transform:translateX(-105%);visibility:hidden;transition:transform .2s,visibility .2s}#side.open{transform:none;visibility:visible}
#side button{display:block;width:100%;margin:5px 0;text-align:left}#shade,#dice{position:fixed;inset:0;background:#000a;z-index:30}#shade[hidden],#dice[hidden]{display:none}
#dice{z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#fff;text-align:center;padding:20px}#dice svg{width:170px;height:170px}#dice button{min-width:180px;text-align:center}
.spin{animation:spin .7s linear}@keyframes spin{to{transform:rotate(720deg)}}@media(prefers-reduced-motion:reduce){.spin{animation:none}}
#print{display:none}@media print{body{height:auto;overflow:visible;background:#fff;color:#000;padding:0}body>*{display:none!important}body>#print{display:block!important;font:10.5pt Georgia,serif}#print h1,#print h2{color:#000;margin:6px 0 2px}#print .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#print .b{border:1px solid #000;border-radius:5px;padding:5px;break-inside:avoid}}`;
document.head.appendChild(css);
const el=(tag,id)=>{const e=document.createElement(tag);e.id=id;document.body.appendChild(e);return e};
const bar=el('header','bar'),shade=el('div','shade'),side=el('aside','side'),dice=el('div','dice'),print=el('div','print');document.body.prepend(bar);shade.hidden=dice.hidden=true;
const button=(t,f,to)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;to.appendChild(b);return b};
const open=v=>{side.classList.toggle('open',v);shade.hidden=!v};shade.onclick=()=>open(false);
const pref=k=>{try{return localStorage.getItem(k)}catch(e){return null}},setPref=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

// dice: the result is shown on the die when you tap Roll
const die=t=>`<svg viewBox="0 0 100 100"><polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#8a4b08" stroke="#ffd27a" stroke-width="2"/><polygon points="50,20 79,70 21,70" fill="#b86a14" stroke="#ffd27a"/><path d="M50 3V20M93 27L79 70M93 73L79 70M50 97L79 70M50 97L21 70M7 73L21 70M7 27L21 70M7 27L50 20L93 27" stroke="#ffd27a" fill="none"/><text x="50" y="60" text-anchor="middle" font-size="24" font-weight="bold" fill="#fff">${t}</text></svg>`;
let rolled='',queue=[];
function nextRoll(){const x=queue.shift();if(!x){dice.hidden=true;return}dice.hidden=false;dice.innerHTML=`<b>${x.label}</b><div>${die('d20')}</div>`;
button('Roll the die',function(){this.remove();const box=dice.querySelector('div');box.classList.add('spin');box.innerHTML=die('?');setTimeout(()=>{box.innerHTML=die(x.value);const p=document.createElement('p');p.textContent=x.line;dice.appendChild(p);button('Continue',nextRoll,dice)},700)},dice)}
function findRolls(){const found=[];msg.forEach(line=>{const plain=line.replace(/<[^>]+>/g,'');const m=plain.match(/rolled (\d+)(?: and (\d+))?|: (\d+) on the die/);if(m)found.push({label:plain.split(/ check:|:/)[0],value:m[3]||Math.max(+m[1],+m[2]||0),line:plain})});
const key=found.map(x=>x.line).join('|');if(!key)return rolled='';if(key==rolled||pref('hc_dice')=='off')return;rolled=key;queue=found;nextRoll()}

// character options (names and ability bonuses only; feature text comes from the player's own books)
const SUB=Object.fromEntries(Object.entries({
Artificer:'Alchemist,Armorer,Artillerist,Battle Smith',
Barbarian:'Berserker,Totem Warrior,Ancestral Guardian,Storm Herald,Zealot,Beast,Wild Magic,Battlerager,Giant',
Bard:'Lore,Valor,Glamour,Swords,Whispers,Creation,Eloquence,Spirits',
Cleric:'Knowledge,Life,Light,Nature,Tempest,Trickery,War,Death,Forge,Grave,Order,Peace,Twilight,Arcana',
Druid:'Land,Moon,Dreams,Shepherd,Spores,Stars,Wildfire',
Fighter:'Champion,Battle Master,Eldritch Knight,Arcane Archer,Cavalier,Samurai,Psi Warrior,Rune Knight,Echo Knight,Purple Dragon Knight',
Monk:'Open Hand,Shadow,Four Elements,Drunken Master,Kensei,Sun Soul,Mercy,Astral Self,Long Death,Ascendant Dragon',
Paladin:'Devotion,Ancients,Vengeance,Conquest,Redemption,Glory,Watchers,Crown,Oathbreaker',
Ranger:'Hunter,Beast Master,Gloom Stalker,Horizon Walker,Monster Slayer,Fey Wanderer,Swarmkeeper,Drakewarden',
Rogue:'Thief,Assassin,Arcane Trickster,Inquisitive,Mastermind,Scout,Swashbuckler,Phantom,Soulknife',
Sorcerer:'Draconic Bloodline,Wild Magic,Divine Soul,Shadow Magic,Storm Sorcery,Aberrant Mind,Clockwork Soul,Lunar',
Warlock:'Archfey,Fiend,Great Old One,Celestial,Hexblade,Fathomless,Genie,Undead,Undying',
Wizard:'Abjuration,Conjuration,Divination,Enchantment,Evocation,Illusion,Necromancy,Transmutation,Bladesinging,War Magic,Order of Scribes,Chronurgy,Graviturgy'}).map(([k,v])=>[k,v.split(',')]));
const SUBLV=c=>['Cleric','Sorcerer','Warlock'].includes(c)?1:['Druid','Wizard'].includes(c)?2:3;
// name: STR,DEX,CON,INT,WIS,CHA, speed
for(const k of ['Elf','Dwarf','Halfling','Gnome'])delete RACES[k];
const SPEED={};`Human,111111,30|High Elf,020100,30|Wood Elf,020010,35|Drow,020001,30|Hill Dwarf,002010,25|Mountain Dwarf,202000,25|Lightfoot Halfling,020001,25|Stout Halfling,021000,25|Forest Gnome,010200,25|Rock Gnome,001200,25|Dragonborn,200001,30|Half-Elf,000002,30|Half-Orc,201000,30|Tiefling,000102,30|Aasimar,000012,30|Goliath,201000,30|Tabaxi,020001,30|Firbolg,100020,30|Kenku,020010,30|Triton,101001,30|Lizardfolk,002010,30|Tortle,200010,30|Aarakocra,020010,25|Air Genasi,012000,30|Earth Genasi,102000,30|Fire Genasi,002100,30|Water Genasi,002010,30|Githyanki,200100,30|Orc,201000,30`.split('|').forEach(x=>{const [n,b,s]=x.split(',');RACES[n]=[...b].map(Number);SPEED[n]=+s});
C.Artificer=[8,3,8,14,2,[2,3],['Fire Bolt','Cure Wounds'],3];LIST.Artificer='Fire Bolt,Ray of Frost,Poison Spray,Cure Wounds';
const oldSlots=slots;slots=function(){return S.cls=='Artificer'?[[2,0,0],[2,0,0],[3,0,0],[3,0,0],[4,2,0]][S.lv-1]:oldSlots()};
const SK={'Acrobatics':1,'Animal Handling':4,Arcana:3,Athletics:0,Deception:5,History:3,Insight:4,Intimidation:5,Investigation:3,Medicine:4,Nature:3,Perception:4,Performance:5,Persuasion:5,Religion:3,'Sleight of Hand':1,Stealth:1,Survival:4};
const PICK={Artificer:[2,'Arcana,History,Investigation,Medicine,Nature,Perception,Sleight of Hand'],Barbarian:[2,'Animal Handling,Athletics,Intimidation,Nature,Perception,Survival'],Bard:[3,Object.keys(SK).join()],Cleric:[2,'History,Insight,Medicine,Persuasion,Religion'],Druid:[2,'Arcana,Animal Handling,Insight,Medicine,Nature,Perception,Religion,Survival'],Fighter:[2,'Acrobatics,Animal Handling,Athletics,History,Insight,Intimidation,Perception,Survival'],Monk:[2,'Acrobatics,Athletics,History,Insight,Religion,Stealth'],Paladin:[2,'Athletics,Insight,Intimidation,Medicine,Persuasion,Religion'],Ranger:[3,'Animal Handling,Athletics,Insight,Investigation,Nature,Perception,Stealth,Survival'],Rogue:[4,'Acrobatics,Athletics,Deception,Insight,Intimidation,Investigation,Perception,Performance,Persuasion,Sleight of Hand,Stealth'],Sorcerer:[2,'Arcana,Deception,Insight,Intimidation,Persuasion,Religion'],Warlock:[2,'Arcana,Deception,History,Intimidation,Investigation,Nature,Religion'],Wizard:[2,'Arcana,History,Insight,Investigation,Medicine,Religion']};
const BG=Object.fromEntries('Acolyte:Insight,Religion|Charlatan:Deception,Sleight of Hand|Criminal:Deception,Stealth|Entertainer:Acrobatics,Performance|Folk Hero:Animal Handling,Survival|Guild Artisan:Insight,Persuasion|Hermit:Medicine,Religion|Noble:History,Persuasion|Outlander:Athletics,Survival|Sage:Arcana,History|Sailor:Athletics,Perception|Soldier:Athletics,Intimidation|Urchin:Sleight of Hand,Stealth'.split('|').map(x=>{const [n,s]=x.split(':');return[n,s.split(',')]}));
const ALIGN=['Neutral Good','Lawful Good','Chaotic Good','Lawful Neutral','Neutral','Chaotic Neutral','Lawful Evil','Neutral Evil','Chaotic Evil'];
const TEXT=[['traits','Personality traits'],['ideals','Ideals'],['bonds','Bonds'],['flaws','Flaws'],['languages','Languages'],['gear','Other equipment'],['features','Features and feats (from your books)'],['spelllist','Spells and cantrips (from your books)']];
let chosen={bg:'Soldier',align:'Neutral Good',custom:'',sub:{},picks:{},half:['DEX','CON'],text:{}};
const picks=c=>chosen.picks[c]??=PICK[c][1].split(',').filter(x=>!BG[chosen.bg].includes(x)).slice(0,PICK[c][0]);
const skillsFor=c=>[...new Set([...BG[chosen.bg],...picks(c)])];
const options=(list,cur)=>list.map(x=>`<option ${x==cur?'selected':''}>${x}</option>`).join('');
const setHalf=()=>RACES['Half-Elf']=A.map((a,i)=>i==5?2:chosen.half.includes(a)?1:0);setHalf();
function details(c,done){const box=document.createElement('div');const [n,list]=PICK[c];
if(S?.sheet){chosen.bg=S.sheet.bg;chosen.align=S.sheet.align;chosen.text={...S.sheet.text};chosen.custom=S.sheet.custom||'';chosen.sub[c]=S.sheet.pick||SUB[c][0];chosen.picks[c]=(S.skills||[]).filter(x=>!BG[chosen.bg].includes(x))}
box.innerHTML=`<h3>Character details</h3><label>Subclass (gained at level ${SUBLV(c)})<select data-k="sub">${options(SUB[c],chosen.sub[c])}</select></label><label>Or type another subclass<input data-k="custom" value="${esc(chosen.custom)}"></label><label>Background<select data-k="bg">${options(Object.keys(BG),chosen.bg)}</select></label><label>Alignment<select data-k="align">${options(ALIGN,chosen.align)}</select></label>`+
(!S&&draft.race=='Half-Elf'?[0,1].map(i=>`<label>Half-Elf +1 bonus<select data-half="${i}">${options(A.slice(0,5),chosen.half[i])}</select></label>`).join(''):'')+
`<p>Choose ${n} class skills. ${chosen.bg} adds ${BG[chosen.bg].join(' and ')}.</p>`+list.split(',').filter(x=>!BG[chosen.bg].includes(x)).map(x=>`<label style="display:block;min-height:36px"><input type="checkbox" style="width:auto" value="${x}" ${picks(c).includes(x)?'checked':''}> ${x}</label>`).join('')+TEXT.map(([k,t])=>`<label>${t}<textarea data-t="${k}" rows="2">${esc(chosen.text[k]||'')}</textarea></label>`).join('');
box.querySelectorAll('[data-k]').forEach(i=>i.onchange=()=>{const k=i.dataset.k;if(k=='sub')chosen.sub[c]=i.value;else chosen[k]=i.value;if(k=='bg')chosen.picks={};done()});
box.querySelectorAll('[data-half]').forEach(i=>i.onchange=()=>{const k=+i.dataset.half;chosen.half[k]=i.value;if(chosen.half[1-k]==i.value)chosen.half[1-k]=A.slice(0,5).find(a=>a!=i.value);setHalf();draw()});
box.querySelectorAll('[data-t]').forEach(i=>i.onchange=()=>{chosen.text[i.dataset.t]=i.value;if(S){S.sheet.text={...chosen.text};save()}});
box.querySelectorAll('[type=checkbox]').forEach(i=>i.onchange=()=>{let a=picks(c).filter(x=>x!=i.value);if(i.checked)a=a.concat(i.value).slice(-n);chosen.picks[c]=a;done()});return box}
const sheetData=c=>({bg:chosen.bg,align:chosen.align,pick:chosen.sub[c]||SUB[c][0],custom:chosen.custom.trim(),sub:chosen.custom.trim()||chosen.sub[c]||SUB[c][0],text:{...chosen.text}});

function printSheet(){const h=S.sheet,c=C[S.cls],sign=v=>(v>=0?'+':'')+v,p=prof(),sk=S.skills||[],box=(t,b)=>`<div class="b"><b>${t}</b><br>${b}</div>`,weapon=S.worn?.weapon?GOODS[S.worn.weapon][0]:'Class weapon',hitMod=sm(c[1]);
const feats={Artificer:'Magical Tinkering, Spellcasting, Infuse Item',Barbarian:'Rage, Unarmored Defense',Bard:'Spellcasting, Bardic Inspiration',Cleric:'Spellcasting',Druid:'Spellcasting, Druidic',Fighter:'Fighting Style, Second Wind',Monk:'Martial Arts, Unarmored Defense',Paladin:'Lay on Hands, Spellcasting',Ranger:'Favored Enemy, Spellcasting',Rogue:'Sneak Attack, Expertise',Sorcerer:'Spellcasting, Innate Sorcery',Warlock:'Pact Magic, Eldritch Invocations',Wizard:'Spellcasting, Arcane Recovery'};
print.innerHTML=`<h1>${esc(S.name)}</h1><p>${S.cls} ${S.lv} (${esc(h.sub)}${S.lv<SUBLV(S.cls)?', from level '+SUBLV(S.cls):''}) · ${S.race} · ${h.bg} · ${h.align} · XP ${S.xp}</p><div class="g">${A.map((a,i)=>box(a,`${S.st[i]} (${sign(sm(i))})<br>Save ${sign(sm(i)+(c[5].includes(i)?p:0))}${c[5].includes(i)?' ●':''}`)).join('')}${box('Armor Class',ac())}${box('Initiative',sign(sm(1)))}${box('Speed',(SPEED[S.race]||30)+' ft')}${box('Hit Points',`${S.hp} / ${S.max}`)}${box('Hit Dice',`${S.lv}d${c[0]}`)}${box('Proficiency',`+${p}<br>Passive Perception ${10+sm(4)+(sk.includes('Perception')?p:0)}`)}</div>
<h2>Skills</h2><div class="g">${Object.entries(SK).map(([n,i])=>`<div>${sk.includes(n)?'●':'○'} ${n} ${sign(sm(i)+(sk.includes(n)?p:0))}</div>`).join('')}</div>
<h2>Attacks and spellcasting</h2>${box(weapon,`Attack ${sign(hitMod+p)}, damage 1d${c[2]} ${sign(hitMod)}`)}${c[6]?box('Spells',`Ability ${A[c[7]]} · Save DC ${8+p+sm(c[7])} · Attack ${sign(p+sm(c[7]))}<br>Slots (1st, 2nd, 3rd): ${slots().join(', ')}<br>${LIST[S.cls]?.replace(/,/g,', ')||''}`):''}
<h2>Features and traits</h2>${box('Class',feats[S.cls]+'<br>'+esc(h.text?.features||''))}${box('Personality',TEXT.slice(0,5).map(([k,t])=>`${t}: ${esc(h.text?.[k]||'')}`).join('<br>'))}${box('Other spells and gear',esc((h.text?.spelllist||'')+' '+(h.text?.gear||'')))}<h2>Equipment</h2>${box('Carried',`${S.gold} gp · potions ${S.potions} · ${Object.entries(S.inv||{}).filter(x=>x[1]).map(([k,n])=>`${GOODS[k][0]} ×${n}`).join(', ')}<br>${(S.items||[]).join(', ')}`)}
<h2>Backstory</h2>${box('History',S.bg?`Raised in ${S.bg.home}. Lost ${S.bg.lost}. Adventures for ${S.bg.why}. Flaw: ${S.bg.flaw}. Cares about ${esc(S.bg.who||'someone unnamed')}.`:'')}`;window.print()}

const prev=draw;draw=function(){
const underground=!!(S&&S.core&&S.core.delve&&S.core.delve.active);
if(underground&&tab==='Town')tab='Story';
if(S&&S.fight&&tab!=='Story')tab='Story';
if(S&&!S.sheet){S.sheet=sheetData(S.cls);S.skills=skillsFor(S.cls)}
prev();const m=$('m');m.classList.remove('split');
if(!S){const sel=[...m.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value=='Wizard'));if(sel){sel.addEventListener('change',()=>draw());const anchor=[...m.querySelectorAll('button')].find(b=>/Roll stats/.test(b.textContent));anchor.before(details(draft.cls,draw));
[...m.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value=='Human'))?.addEventListener('change',()=>draw());
const use=v=>{draft.rolls=v;draft.as=[0,1,2,3,4,5];draw()};const std=document.createElement('button');std.textContent='Use standard array (15, 14, 13, 12, 10, 8)';std.onclick=()=>use([15,14,13,12,10,8]);
const typed=document.createElement('input');typed.placeholder='Or type six scores, e.g. 15 15 13 10 10 8';typed.inputMode='numeric';typed.onchange=()=>{const v=(typed.value.match(/\d+/g)||[]).map(Number);if(v.length==6&&v.every(x=>x>=3&&x<=18))use(v);else alert('Enter six scores from 3 to 18.')};anchor.after(std,typed)}
if(draft.rolls){const row=document.createElement('p');row.style.fontSize='26px';row.textContent='Your dice: '+draft.rolls.map(v=>'⬢'+v).join(' ');[...m.querySelectorAll('button')].find(b=>/Roll stats/.test(b.textContent)).after(row)}}
bar.innerHTML='';button('☰ Menu',()=>open(true),bar).setAttribute('aria-label','Open menu');const title=document.createElement('b');title.textContent=S?`${(window.HC&&HC.delve&&HC.delve.currentLocationLabel)?HC.delve.currentLocationLabel(S):S.at} · ${S.hp}/${S.max} HP · AC ${ac()} · ${S.gold} gp`:'The Hollow Crown';bar.appendChild(title);
side.innerHTML='';button('Close ✕',()=>open(false),side);
const townNav=[...$('n').children].find(b=>b.textContent.trim()==='Town');if(townNav)townNav.hidden=underground;
if(S){const info=document.createElement('div');info.innerHTML=`<h3>${esc(S.name)}</h3><p>${S.race} ${S.cls} ${S.lv} · ${esc(S.sheet.sub)}<br>${A.map((a,i)=>`${a} ${S.st[i]}`).join(' · ')}</p>`;side.appendChild(info);
[...$('n').children,...($('sheet')?.children||[])].filter(b=>b.textContent!='More'&&!b.hidden).forEach(b=>button(b.textContent,()=>{open(false);b.click();$('m').scrollTop=0},side));
button('Print character sheet / PDF',printSheet,side);button(`Tap-to-roll dice: ${pref('hc_dice')=='off'?'off':'on'}`,()=>{setPref('hc_dice',pref('hc_dice')=='off'?'on':'off');draw()},side);
if(tab=='Hero')m.appendChild(details(S.cls,()=>{S.sheet=sheetData(S.cls);S.skills=skillsFor(S.cls);save();draw()}));
const top=$('top'),list=$('list');
if(tab=='Story'&&top&&Array.isArray(draft.scene)){
 const dialogue=String(draft.scene[0]||'');
 if(dialogue&&!top.textContent.includes(dialogue)){const p=document.createElement('p');p.className='hc-scene-dialogue';p.textContent=dialogue;top.appendChild(p)}
 const options=Array.isArray(draft.scene[1])?draft.scene[1]:[];
 if(list)options.forEach(choice=>{const label=String(choice&&choice[0]||'').trim();if(!label||[...list.querySelectorAll('button')].some(b=>b.textContent.trim()===label))return;const b=document.createElement('button');b.type='button';b.textContent=label;if(typeof choice[1]==='function')b.onclick=choice[1];list.appendChild(b)});
}
if(tab=='Story'&&top&&!m.querySelector('.hc-scene-grid')){const c=document.createElement('div');c.id='choices';c.append(...[...m.children].filter(x=>x!==top));m.appendChild(c);m.classList.add('split')}
findRolls()}};
draw();
})();
