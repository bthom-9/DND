// Scenery and a typed, offline Dungeon Master. Load after ui.js.
(()=>{
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`,poly=(p,c)=>`<polygon points="${p}" fill="${c}"/>`,dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const INK='#182528',LIT='#ffd27a';
const water=c=>box(0,108,360,42,c)+seq(9,i=>box(i*42+8,118+i%3*9,22,2,'#cfe8e4'));
const SCENE={
Emberford:()=>water('#2f6f7a')+seq(7,i=>{const x=12+i*50,h=28+i*13%22;return box(x,108-h,34,h,INK)+poly(`${x-4},${108-h} ${x+17},${88-h} ${x+38},${108-h}`,'#8a3b22')+box(x+12,94,8,9,LIT)}),
'Aeralis':()=>seq(4,i=>{const x=20+i*90,y=45+i%2*35;return poly(`${x},${y} ${x+66},${y} ${x+34},${y+38}`,INK)+box(x+12,y-22,10,22,'#f4ecd8')+box(x+32,y-34,12,34,'#f4ecd8')+poly(`${x+30},${y-34} ${x+38},${y-52} ${x+46},${y-34}`,'#c98a2b')}),
'Khaz Morun':()=>poly('0,150 90,25 150,90 230,10 360,150','#3b3a45')+seq(6,i=>box(130+i*35,100-i%3*14,14,20,LIT))+box(0,130,360,8,'#f08a24'),
'Sylvaneth':()=>seq(8,i=>{const x=15+i*48;return box(x,45,9,105,'#cfd8d2')+dot(x+4,40+i%3*14,30,'#2f6b4f')+dot(x+4,98,3,LIT)}),
'Port Gilden':()=>water('#1f5468')+seq(5,i=>{const x=30+i*72;return box(x,30+i%2*18,4,82,INK)+poly(`${x+4},${36+i%2*18} ${x+36},${84} ${x+4},84`,'#e8ddc0')+poly(`${x-24},106 ${x+40},106 ${x+28},124 ${x-12},124`,'#5a3320')+dot(x-16,101,4,LIT)}),
'Vell Undertide':()=>box(0,0,360,150,'#0f3d55')+seq(5,i=>dot(35+i*75,150,34+i%2*16,'#8fc9c4')+box(29+i*75,128,12,22,INK))+seq(14,i=>dot(i*27+9,15+i*37%70,3,'#bfe6e6')),
'Glasshollow':()=>seq(11,i=>{const x=i*34,h=40+i*29%70;return poly(`${x},150 ${x+8},${150-h} ${x+20},${138-h} ${x+32},150`,i%2?'#7fc4d6':'#b79be0')}),
'Moonwell':()=>dot(180,42,26,'#f4f1d0')+seq(6,i=>box(45+i*52,75,10,75,'#cfd3e6')+box(40+i*52,70,20,7,'#cfd3e6'))+water('#283b6b'),
Mirewood:()=>water('#3b4a32')+seq(7,i=>{const x=20+i*52;return poly(`${x},112 ${x+6},35 ${x+12},112`,INK)+poly(`${x+6},60 ${x+26},35 ${x+9},70`,INK)}),
Greyhall:()=>poly('0,150 60,40 300,30 360,150','#5b5f63')+dot(180,120,45,INK)+box(135,118,90,32,INK)+box(130,75,8,75,'#7a5530')+box(222,75,8,75,'#7a5530')+dot(146,95,5,LIT),
Saltmarrow:()=>water('#35606e')+poly('0,150 0,70 150,85 190,150','#4a4f45')+box(45,45,50,32,'#d9d5c8')+poly('40,45 70,22 100,45',INK)+box(66,8,4,16,INK),
'Ashen Spire':()=>poly('0,150 120,115 250,125 360,105 360,150',INK)+poly('155,130 172,22 180,8 190,22 208,130',INK)+seq(4,i=>box(177,40+i*20,6,9,'#ff6a3d'))};
function art(){const m=S.time?S.time.minute:720,night=m<360||m>1140;return `<svg viewBox="0 0 360 150" width="100%" role="img" aria-label="${S.at}" style="display:block;border-radius:8px;margin-top:10px">${box(0,0,360,150,night?'#1b2345':'#9fcbe0')}${night?seq(20,i=>dot(i*53%360,i*31%70,1.2,'#fff')):dot(310,30,17,'#ffe29a')}${(SCENE[S.at]||SCENE.Emberford)()}</svg>`}

// the Dungeon Master
const STOP=/^(the|a|an|i|to|my|at|of|and|try|want|will|with|some|about|around|for|in|on)$/;
const words=t=>t.toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w&&!STOP.test(w));
const SAY={fight:[[/dodge|guard|block|parry|defend/,'Guard'],[/back|retreat from|distance/,'Fall back'],[/study|weak|observe/,'Study'],[/shove|push|trip|tackle/,'Shove'],[/surrender|yield|parley|reason|talk/,'Offer terms'],[/flee|run|escape/,'Flee'],[/drink|potion/,'Drink potion'],[/attack|hit|swing|stab|shoot|strike|slash|kill/,'Attack']]};
const VERBS=[[/look|search|examine|inspect|investigate/,3,'You go over the scene with care'],[/listen|watch|wait and see|spy/,4,'You keep still and pay attention'],[/talk|ask|chat|greet|persuade|convince/,5,'You strike up a conversation'],[/climb|jump|lift|break|force|swim/,0,'You throw your strength at it'],[/sneak|hide|steal|pickpocket|pick the/,1,'You move quietly'],[/pray|meditate|sense/,4,'You quiet your mind'],[/recall|remember|study|read/,3,'You search your memory and the signs']];
const FIND=['a scrap of old verse that names Aurel','fresh tracks heading toward the Ashen Spire','a mason’s mark shared by all four founding cities','a warm splinter of crystal that hums near the sky'];
function reply(text){msg=[];say(`<i>You: ${esc(text)}</i>`)}
function play(text){const t=text.toLowerCase().trim();if(!t||!S)return;tab='Story';S.log=(S.log||[]).concat(text).slice(-30);
 const btns=[...document.querySelectorAll('#list button:not(.dm)')];let hit,best=0;
 if(S.fight){const spell=btns.find(b=>b.textContent.startsWith('Cast ')&&t.includes(b.textContent.slice(5).split(' (')[0].toLowerCase()));
  const m=SAY.fight.find(x=>x[0].test(t));hit=spell||(m&&btns.find(b=>b.textContent.startsWith(m[1])))}
 else{const place=Object.keys(PLACES).find(p=>t.includes(p.toLowerCase()));
  if(place&&/go|travel|walk|head|ride|sail|journey|return/.test(t)){reply(text);draft.scene=null;if(near(S.at).includes(place))return travel(place);say(place===S.at?'You are already there.':`No road leads straight to ${place} from here. Your map shows the way.`);return draw()}
  // Resolve typed skills/actions before fuzzy dialogue-choice matching.
  window.__hcLastTypedActionResult=window.doAction?doAction(t,text):"no-resolver";
  if(window.__hcLastTypedActionResult)return;
  const w=words(t);btns.forEach(b=>{const l=words(b.textContent),n=w.filter(x=>l.some(y=>x.length>2&&y.startsWith(x.slice(0,5)))).length;if(n>best){best=n;hit=b}})}
 if(S.fight&&(!hit||/search|look|hide|help|ready/.test(t))&&window.doAction&&doAction(t,text))return;
 if(hit){hit.click();msg.unshift(`<i>You: ${esc(text)}</i>`);return draw()}
 reply(text);
 if(S.fight){say('The Dungeon Master asks: do you attack, cast a spell, guard, fall back, study, shove, or flee?');return draw()}
 const i=VERBS.findIndex(v=>v[0].test(t));
 if(i<0){say(`The Dungeon Master considers. “Tell me how you do that in ${S.at}: do you look, listen, talk, sneak, climb, or travel somewhere?”`);return draw()}
 const key=S.at+i+'-'+S.day;S.tried??={};if(S.tried[key]){say('“You have learned all you can that way today. What else?”');return draw()}S.tried[key]=1;
 const [,ab,lead]=VERBS[i],steal=/steal|pickpocket/.test(t);say(`${lead} in ${PLACES[S.at]}.`);
 if(check(ab,steal?15:12,A[ab])){if(steal){const g=roll(3,6);S.gold+=g;S.rep--;say(`You slip away with ${g} gold. Someone will miss it.`)}else{const f=pick(FIND);say(`Your effort pays off: you discover ${f}.`);note(`In ${S.at} I found ${f}.`)}}
 else if(steal){S.rep-=2;say('A shout goes up. You are seen, and word will spread.');note(`Caught stealing in ${S.at}.`)}
 else say(pick(['Nothing comes of it, and the hour slips by.','You draw a few wary looks and learn nothing.','The trail goes cold for now.']));
 if(typeof advanceWorldTime=='function')advanceWorldTime(15,'');say('“What do you do next?”');save();draw()}
window.HC_OFFLINE_DM={play};
const prev=draw;
draw=function(){const underground=!!(S&&S.core&&S.core.delve&&S.core.delve.active);if(underground&&tab!=='Story')tab='Story';prev();if(!S||(tab!=='Story'&&!underground)||S.dead||draft.ask)return;const top=$('top'),list=$('list');if(!top||!list)return;
 top.insertAdjacentHTML('afterbegin',art());
 const f=document.createElement('form'),inp=document.createElement('input'),send=document.createElement('button'),d=document.createElement('details');
 f.className='dm hc-dm-composer';
 inp.placeholder='What do you do?';inp.setAttribute('aria-label','What do you do?');inp.enterKeyHint='send';send.textContent='Do it';send.className='dm';send.type='submit';
 f.append(inp,send);f.onsubmit=e=>{e.preventDefault();play(inp.value);scrollTo(0,0)};
 d.innerHTML='<summary>Suggested actions</summary>';d.open=!!draft.scene||!!S.showHints;d.ontoggle=()=>{if(!draft.scene)S.showHints=d.open};
 list.before(f);f.after(d);d.appendChild(list)};
draw();
})();
