// Spoken-style text, conversations and staged quests. Load after dm.js.
(()=>{
// place: name, greeting, three topics [question, answer, more once trusted], their worry
const P={Emberford:['Rosa the innkeeper','Sit, you look half starved. What do you want to know?',[['the town','River’s been good to us. Lately it runs warm at night.','My cellar floor is warm too. I stopped storing cheese there.'],['the old king','We don’t say much. My gran said he was kind.','She kept a coin with his face. Every other one was melted down.'],['travellers','Fewer each month. Raiders, they say.','One paid in silver ash and asked the road to the Spire.']],'My boy wants to leave and follow people like you. What do I tell him?'],
'Port Gilden':['Lio the lantern-keeper','Mind the wet step. Questions cost nothing tonight.',[['the harbor','Every barge pays somebody. Mostly twice.','One barge pays no toll and rides low. It carries chains.'],['the founders','Masked statues, very grand.','The fourth statue had its mouth chiselled off.'],['thieves','We have rules, unlike the council.','Nobody may steal from the drowned. It was tried once.']],'I found a child’s shoe on the quay. The watch laughs. Would you?'],
'Aeralis':['Pim the engineer','Careful of the edge. Ask while I work.',[['the chains','They hold us down, not up. Odd, isn’t it?','The newest links were forged in a hurry, last month.'],['the Regent','She sleeps badly and blames me.','I have heard her humming to the floor.'],['the warmth','Good for bread. Bad for sleep.','Put your ear to the stone. Something breathes.']],'If I report what I found, they may jail me. Should I?'],
'Khaz Morun':['Queen Dagna','Speak plainly. I have no patience for flattery.',[['the forges','Cold for a month, and no smith can say why.','They went cold the night the deep door sweated.'],['the clans','Old grudges wearing new beards.','Both clans swore to guard one secret, and each blames the other.'],['the crown','Dwarf work. I will not deny it.','We were paid to forget we made it.']],'A queen who admits an old wrong may lose her throne. Would you admit it?'],
'Sylvaneth':['Keeper Aelwen','The trees heard you coming. Ask gently.',[['the trees','They remember every word spoken beneath them.','Except one winter, which someone asked them to drop.'],['memory','Forgetting is a kind of sleep.','I chose to forget once. I would not choose it again.'],['the shadow','It borrows faces.','It only borrows from those who are hiding something.']],'Is a painful truth worth waking?'],
Mirewood:['Snik the goblin boss','You again, tall one. Talk quick.',[['the drums','Drums keep the ground quiet.','Grandmothers say the king taught us the beat.'],['your people','Hungry. Always hungry.','We had land once, promised in writing.'],['the water','Black now. Was clear.','Bells under it. Do not answer them.']],'Town folk call us vermin. What do you call us?'],
Greyhall:['Orla the miner’s daughter','I keep the lamp lit. Habit.',[['the mine','Closed by order, they said collapse.','The timbers were sawn, not broken.'],['your mother','Best nose for iron in the hills.','She wrote that the rock was singing.'],['the ogre','Eats what he likes.','He will not go below the third level.']],'Do I keep waiting for her?'],
Saltmarrow:['the Abbess','You stand on many names. Ask.',[['the dead','Restless when oaths are broken.','One oath is broken daily, high in the sky.'],['the chapel','It was built to remember.','Later it was paid to forget.'],['your name','I mislaid it.','It began like a sunrise. That is all I hold.']],'May the dead be allowed to rest if the living still lie?']};
const q=()=>S.q??={},mem=n=>(S.talk??={})[n]??={trust:0,asked:[],told:0};
const time=m=>{if(typeof advanceWorldTime=='function')advanceWorldTime(m,'')};
function converse(line){const [name,hello,topics,worry]=P[S.at],m=mem(name),at=S.at;draft.npc=name;S.rel??={};S.city??={};const mood=window.repScore?repScore(name):0;
const opts=topics.map(([k,a,more],i)=>{const deep=m.asked.includes(i)&&m.trust>=2;return [`Ask ${name.split(' ')[0]} about ${k}${deep?' again':''}`,()=>{if(!m.asked.includes(i))m.asked.push(i);time(5);if(deep)note(`${name}, on ${k}: ${more}`);save();converse(deep?`“${more}”`:`“${a}”`)}]});
if(!m.told&&m.asked.length){const answer=(t,v,r)=>[t,()=>{m.told=1;m.trust+=v;note(`${name} asked: ${worry} I answered: ${t}.`);save();converse(r)}];
converse.worry=true;opts.push([`Ask what is troubling them`,()=>scene(`“${worry}”`,[answer('Tell the truth, gently',2,'A long pause. “Thank you. I needed someone to say it.” They lean closer.'),answer('Offer your help',2,'“You mean that? Then ask me anything.”'),answer('Say it is not your concern',-1,'Their face closes. “No. I suppose it isn’t.”')])])}
const change=(who,town,r)=>{S.rel[name]=(S.rel[name]||0)+who;S.city[at]=Math.max(-8,Math.min(8,(S.city[at]||0)+town));save();converse(r)};
if(mood<=-2)opts.length=0;
if(m.kind!=S.day){opts.push([mood<0?'Apologise (Charisma)':'Offer a kind word (Charisma)',()=>{m.kind=S.day;if(check(5,11,'Charm'))change(1,0,'That earns you a warmer look.');else converse('They are not moved.')}]);
opts.push(['Give a small gift (10 gold)',()=>{if(S.gold<10)return converse('Your purse is too light.');m.kind=S.day;S.gold-=10;change(1,1,'“For me? Kindness gets remembered around here.”')}])}
opts.push(['Insult them',()=>change(-2,-1,'“Get that tone out of my sight.”')]);
opts.push(['Say goodbye',()=>{m.last=S.day;go()}]);
if(window.HC&&HC.live)HC.live.syncTwists(S);const liveGreet=(window.HC&&HC.live&&!line&&mood>-2&&!m.last)?HC.live.dialogueGreeting(S,name):null;scene(line||(mood<=-2?'“I have nothing to say to you.”':m.last?`“Back again. I remember you${m.trust>=2?', friend':''}.”`:(liveGreet?`${name}: ${liveGreet}`:`${name}: “${hello}”`)),opts)}
// side stories in four stages: hear, gather leads, confront, decide
const LEADS=[['Question a witness',5,'A nervous witness admits the trouble began at dusk.'],['Study the ground',3,'Tracks show someone came and went more than once.'],['Keep watch after dark',4,'You see a light moving where none should be.']];
function leads(st,done){const have=st.clues||[];scene(`Leads gathered: ${have.length} of 2.${st.last?' '+st.last:''}`,LEADS.map(([t,ab,found],i)=>have.includes(i)?null:[`${t} (${A[ab]})`,()=>{time(60);const ok=check(ab,11,t);st.tries=(st.tries||0)+1;if(ok||st.tries>=3){st.clues=[...have,i];st.last=ok?found:'After hours of patience, a clue turns up: '+found}else st.last='Nothing yet. The hour is gone.';save();st.clues?.length>=2?done():leads(st,done)}]).filter(x=>x).concat([['Come back later',go]]))}
function confront(i){if(window.beforeConfront&&!beforeConfront(i,()=>confront(i)))return;const [,,,b,ab,dc,alt,foe]=TALES[i];scene(b,[[`${alt} (${A[ab]} DC ${dc-(q()[i].bonus||0)})`,()=>{if(check(ab,dc-(q()[i].bonus||0),alt)){S.rep++;tale(i);go()}else fight(foe,'t:'+i)}],['Fight',()=>fight(foe,'t:'+i)],['Not yet',go]])}
const finish=tale;
tale=function(i){(q()[i]??={}).stage=3;say('It is done. But what you learned still has to be dealt with.')};
tales=function(){let h='';TALES.forEach((t,i)=>{const [p,name,a,,,,,,truth,,need]=t;if(p!=S.at||S.tales.includes(i))return;if(S.tales.length<(need||0)){h+=`<p class="dim">A rare tale waits here. Finish ${need} side stories first.</p>`;return}
const st=q()[i]??{stage:0};h+=btn(`Side story: ${name}${st.stage?' (continue)':''}`,()=>{q()[i]=st;
if(st.stage==0)scene(a,[['Ask who else has noticed',()=>{st.bonus=1;st.stage=1;say('“Others are too frightened to say. Start with the ones who watch at night.”');leads(st,()=>{st.stage=2;confront(i)})}],['Promise to look into it',()=>{st.stage=1;note(`Promised to look into “${name}”.`);leads(st,()=>{st.stage=2;confront(i)})}],['Not yet',go]]);
else if(st.stage==1)leads(st,()=>{st.stage=2;confront(i)});else if(st.stage==2)confront(i);
else scene(`${truth} Who should know?`,[['Tell everyone',()=>{S.rep++;note(`I made the truth of “${name}” public.`);finish(i);go()}],['Tell only those it concerns',()=>{note(`I shared the truth of “${name}” quietly.`);finish(i);go()}],['Keep it to yourself, for a price',()=>{S.gold+=50;S.rep--;note(`I sold my silence on “${name}”.`);finish(i);go()}]])})});
if(S.dug!=S.day)h+=btn('Search for treasure (once a day)',()=>{S.dug=S.day;const r=d(20);if(r==20&&d(2)==1)loot();else{const g=r>9?roll(2,10):0;S.gold+=g;say(`You rolled ${r} and found ${g?g+' gold':'nothing'}.`)}go()});return h};
// work requests use the same pattern, then you report back
const oldAfter=after;
after=function(w){if(w=='side'&&S.side&&!S.side.done){S.side.stage=2;say('The danger is over. Go back and report.');return}oldAfter(w)};
const won=()=>{after('side');go()};
newQuest=function(){const who=pick(['Marta the miller','Old Fen','Sister Quill','Tobin the ferrier','Widow Ashby','Captain Roe']),thing=pick(['a stolen heirloom','a missing child’s trail','a poisoned well','a lost caravan','a cursed bell']),place=pick(['the Broken Mill','Crow Barrow','the Sunken Road','Lantern Cave','Widow’s Orchard']),foe=pick(['goblin','wolf','skeleton','bandit','orc']);const job={who,thing,place,foe,stage:0,pay:0};
const offer=line=>(draft.npc=who,scene)(line,[['Ask what happened',()=>offer('“Three nights ago. I heard something, and I was too afraid to look.”')],['Ask for better pay (Charisma)',()=>{if(!job.pay){job.pay=check(5,13,'Haggle')?30:-1}offer(job.pay>0?'“Thirty more, then. It is all I have.”':'“I have nothing more to give.”')}],['Accept',()=>{S.side=job;note(`Promised ${who} I would look into ${thing} near ${place}.`);go()}],['Refuse',()=>{S.rep--;note(`Turned ${who} away.`);go()}]]);
offer(`${who} wrings their hands. “It is ${thing}, out by ${place}. Will you help?”`)};
doSide=function(){const j=S.side;j.stage??=0;
if(j.stage==0)leads(j,()=>{j.stage=1;doSide()});
else if(j.stage==1)scene(`At ${j.place} the leads end at a ${FOES[j.foe][0].toLowerCase()} guarding what is left of ${j.thing}.`,[['Attack',()=>fight(j.foe,'side')],['Sneak past (Dexterity)',()=>{if(check(1,13,'Stealth'))won();else fight(j.foe,'side')}],['Talk it down (Charisma)',()=>{if(check(5,14,'Persuasion')){S.rep++;S.spared.push(FOES[j.foe][0]);won()}else fight(j.foe,'side')}],['Not yet',go]]);
else{const end=(t,rep,gold)=>()=>{S.rep+=rep;S.gold+=gold+Math.max(0,j.pay||0);j.done=1;note(t);after('side');go()};draft.npc=j.who;scene(`${j.who} waits for news of ${j.thing}. What do you say?`,[['Tell the whole truth',end(`Told ${j.who} the whole truth.`,1,0)],['Soften the worst of it',end(`Spared ${j.who} the worst of it.`,0,0)],['Ask for extra before answering',end(`Made ${j.who} pay for answers.`,-1,20)]])}};
// text that arrives like speech; tap it to show everything
let last='',timer;const off=()=>{try{return localStorage.getItem('hc_instant')=='1'}catch(e){return false}};
function speak(){clearInterval(timer);const top=$('top');if(!top)return;const ps=[...top.querySelectorAll('p:not(.dim),.log p')];const key=ps.map(p=>p.textContent).join('|');
if(key==last)return;last=key;if(off()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
const nodes=[];ps.forEach(p=>{p.style.minHeight=p.offsetHeight+'px';const w=document.createTreeWalker(p,4);let n;while(n=w.nextNode()){nodes.push([n,n.data]);n.data=''}});
let i=0,c=0,wait=0;const all=()=>{clearInterval(timer);nodes.forEach(([n,t])=>n.data=t)};top.onclick=all;
timer=setInterval(()=>{if(wait-->0)return;const x=nodes[i];if(!x)return clearInterval(timer);x[0].data=x[1].slice(0,++c);if(/[.!?]/.test(x[1][c-1]))wait=9;if(c>=x[1].length){i++;c=0}},24)}
// typed talk: conversation topics win inside a scene, and "talk to ..." opens one
const act=window.doAction;
window.doAction=(t,text)=>{if(draft.scene&&!S.fight){const explicitSkill=/(persuasion|persuad|convinc|negotiat|bargain|intimidat|deceiv|bluff|threaten|lie to)/.test(t);if(!explicitSkill)return false;}
if(!S.fight&&P[S.at]&&/\b(talk|speak|chat|greet)/.test(t)){msg=[`<i>You: ${esc(text)}</i>`];converse();return true}
return act(t,text)};
const prev=draw;
draw=function(){prev();if(!S)return;
if(tab=='Story'){const list=$('list');if(list&&P[S.at]&&!S.fight&&!S.dead&&!S.over&&!draft.scene&&!draft.ask){const b=document.createElement('button');b.textContent=`Speak with ${P[S.at][0]}`;b.onclick=()=>{msg=[];converse()};list.prepend(b);const details=list.closest('details');if(details)details.open=true}speak()}
if(tab=='Save'){const b=document.createElement('button');b.textContent=`Speaking text: ${off()?'off':'on'}`;b.onclick=()=>{try{localStorage.setItem('hc_instant',off()?'0':'1')}catch(e){}draw()};$('m').appendChild(b)}};
draw();
})();
