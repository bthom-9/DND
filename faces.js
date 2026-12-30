// Upgraded 16-bit pixel portraits (80x90) and live mood-synced reputation meters. Load after maps.js.
(()=>{
// skin, hair, clothes, features, optional backdrop mood
const L={
 'Rosa the innkeeper':['#e8b48a','#8a3b22','#7a9a5a','bun apron hearth'],
 'Lio the lantern-keeper':['#b97f55','#2a2430','#345a7a','hood lamp night'],
 'Pim the engineer':['#d9a070','#c07a2a','#6b5a4c','goggles apron forge'],
 'Pim the Apprentice':['#d9a070','#c07a2a','#6b5a4c','goggles apron forge'],
 'Queen Dagna':['#d99a78','#b5502a','#6a3f73','crown braids stone'],
 'Keeper Aelwen':['#e9c9a8','#e8e4d0','#2f6b4f','elf long forest'],
 'Snik the goblin boss':['#7fae4a','#3a3320','#6a4a2a','ears fangs scar stone'],
 'Orla the miner’s daughter':['#c98e66','#4a2f17','#8a6a22','braids helm stone'],
 'the Abbess':['#c9d6d2','#c9d6d2','#3a3a52','hood ghost night'],
 Brannoc:['#d99a78','#7a5a3a','#8d877e','beard pauldron stone'],
 Sefi:['#e0a878','#6a3a22','#7a3b3b','long scarf earring sea'],
 Ilvara:['#c99a70','#3a2a1a','#35603a','elf hood forest'],
 Torvek:['#a9a9b0','#a9a9b0','#5a4a3a','bald marks pauldron forge'],
 Nyx:['#b85a6a','#241a32','#443a6a','horns long earring night'],
 Orrin:['#e8b48a','#e0e0e0','#3a6a8a','goggles beard scarf sea'],
 'Orrin the Mapmaker':['#e8b48a','#e0e0e0','#3a6a8a','goggles beard scarf sea'],
 Calla:['#7fb8c4','#1c5079','#4a8a94','long ears sea'],
 Rook:['#b7d8e8','#8fc0e4','#6a7a9a','helm ghost pauldron night'],
 'Hale the smith':['#c98e66','#2a2018','#5a3a2a','beard bald apron forge'],
 'Borga Ironhand':['#d99a78','#8a8a8a','#4a4650','braids apron forge'],
 'Ilen the fletcher':['#e9c9a8','#c9a14a','#3b6a3a','elf long feather forest'],
 'Dockmaster Quell':['#8a5a3a','#141014','#2f4a6a','beard crown sea'],
 'Master Ives':['#e8c0a0','#d8d8d8','#e8e2d4','goggles bald scarf stone'],
 'Widow Brisk':['#e0b090','#8a8a92','#33303a','bun scarf stone'],
 'Nettle the trapper':['#b97f55','#5a3a20','#566b3f','hood scar forest'],
 'Brother Coil':['#d9a882','#6a4a2a','#5a4a3a','hood bald sea']
};
const BG={
 hearth:['#2e1a12','#5c3118','#b85d22'],
 forge:['#241614','#4f2218','#c44e1e'],
 forest:['#152820','#204230','#356644'],
 sea:['#13263d','#1f4466','#3a7394'],
 stone:['#20222b','#343847','#53596e'],
 night:['#14182e','#242b52','#3e4a80']
};
const hex=(c,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,parseInt(c.slice(i,i+2),16)+k)).toString(16).padStart(2,'0')).join('');
const look=n=>{
 if(L[n])return L[n];
 const h=[...String(n||'')].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7),p=(a,k)=>a[(h>>>k)%a.length];
 return[
  p(['#e8b48a','#b97f55','#8a5a3a','#e9c9a8','#c98e66'],2),
  p(['#2a2018','#8a3b22','#d8d8d8','#c9a14a','#4a2f17'],5),
  p(['#7a9a5a','#345a7a','#8a6a22','#6a3f73','#5a3a2a'],8),
  p(['bun scarf','beard pauldron','long earring','hood apron','bald beard','goggles scarf'],11)+' '+p(['hearth','forest','sea','stone','night'],14)
 ];
};
function canvas(w,h,size){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 c.style.cssText=`width:${size}px;image-rendering:pixelated;flex:none;border-radius:6px;box-shadow:0 2px 8px #00000066`;
 const g=c.getContext('2d');
 const r=(x,y,a,b,col)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b))};
 const oval=(x,y,rx,ry,col)=>{for(let j=-ry;j<=ry;j++){const a=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry+1))));r(x-a,y+j,a*2,1,col)}};
 return{c,r,oval};
}
const level=v=>v<=-2?0:v<0?1:v<2?2:v<4?3:4;
const own=n=>{
 if(!window.S)return 0;
 const c=S.party?.find(x=>x.name==n);
 const hcT=(window.HC&&HC.npcs)?HC.npcs.getTrust(S,n):0;
 return c?c.ok:(hcT||((S.talk?.[n]?.trust||0)+(S.rel?.[n]||0)+(S.met?.[n]?.stage?1:0)));
};
function portrait(name,moodOverride){
 const [skin,hair,cloth,f]=look(name),has=k=>f.includes(k),{c,r,oval}=canvas(80,90,128);
 const moodIdx=typeof moodOverride==='number'?moodOverride:level(own(name));
 const bgKey=Object.keys(BG).find(k=>has(k))||'night';
 const [b1,b2,b3]=BG[bgKey];

 // Layered atmosphere backdrop
 for(let y=0;y<90;y+=2)r(0,y,80,2,y<34?b1:y<64?b2:hex(b2,-12));
 // Soft ambient glow behind head
 oval(40,42,32,28,hex(b3,-25)+'66');
 if(bgKey==='night'){[[10,10],[66,14],[18,22],[58,8],[72,28]].forEach(([x,y])=>r(x,y,2,2,'#fff3c499'));}
 else if(bgKey==='hearth'||bgKey==='forge'){oval(40,78,34,14,b3+'55');}
 else if(bgKey==='forest'){r(4,0,8,90,hex(b1,-10));r(68,0,10,90,hex(b1,-12));}
 else if(bgKey==='sea'){for(let i=0;i<5;i++)r(0,60+i*6,80,2,b3+'44');}

 // Back hair / hood shadow
 if(has('long')){oval(40,42,24,28,hex(hair,-30));r(16,42,48,38,hex(hair,-28));r(18,46,6,30,hex(hair,-10));}
 if(has('hood')){oval(40,38,28,31,hex(cloth,-38));oval(38,34,24,25,hex(cloth,-18));}

 // Shoulders, layered cloak, rim light & collar
 oval(40,92,34,22,hex(cloth,-12));
 oval(48,94,21,20,hex(cloth,-30));
 // Key-light rim on left shoulder
 oval(22,82,12,4,hex(cloth,28));
 // Collar / tunic V
 r(32,62,16,12,hex(cloth,18));r(35,64,10,14,hex(skin,-32));
 if(has('pauldron')){oval(16,78,10,7,'#7b8794');oval(14,76,6,3,'#b6c2cf');oval(64,78,10,7,'#55606c');}
 if(has('scarf')){oval(40,68,18,6,'#9e3a30');r(30,70,7,18,'#b84a3c');r(31,70,2,18,'#d96c5b');}

 // Neck with cast jaw shadow
 r(34,56,12,11,hex(skin,-32));r(34,56,8,5,hex(skin,-46));

 // Ears
 if(has('elf')){for(let i=0;i<11;i++){r(19-i,39-i,3,3,skin);r(58+i,39-i,3,3,hex(skin,-22));}}
 else if(has('ears')){for(let i=0;i<14;i++){r(20-i,38-i/2,3,8-i/2,skin);r(57+i,38-i/2,3,8-i/2,hex(skin,-28));}}
 else{oval(22,41,3,5,hex(skin,-10));oval(58,41,3,5,hex(skin,-26));}
 if(has('earring')){r(20,46,2,3,'#f4cf62');r(58,46,2,3,'#c99a3b');}

 // Sculpted head with 3-step shading
 oval(40,40,18,21,hex(skin,-18));
 oval(38,38,15,18,skin);
 oval(35,34,9,11,hex(skin,14));
 // Cheek warmth
 oval(28,46,4,2,hex('#e07060',-10)+'44');oval(52,46,4,2,hex('#e07060',-10)+'44');

 // Battle scar
 if(has('scar')){r(27,31,1,12,'#8a4540');r(28,35,1,5,'#a65b55');}

 // Hair crown & strands
 if(!has('bald')){
  oval(40,22,19,10,hair);r(21,22,5,20,hex(hair,-10));r(54,22,5,20,hex(hair,-28));
  oval(34,18,9,4,hex(hair,32));r(26,25,3,6,hex(hair,15));r(48,25,2,5,hex(hair,-18));
 }

 // Mood-driven eyebrows
 const browTilt=moodIdx<=1?1:(moodIdx>=4?-1:0);
 for(const [bx,side] of [[29,-1],[44,1]]){
  r(bx,33+(browTilt*side>0?1:0),4,2,hex(hair,-34));
  r(bx+4,33+(browTilt*side<0?1:0),4,2,hex(hair,-34));
 }

 // Two-tone expressive eyes with specular glint
 for(const x of [30,45]){
  r(x-1,36,8,1,hex(skin,-48)); // upper lash line
  r(x,37,6,5,'#f8f4ec');
  const iris=has('ghost')?'#68e6f5':(moodIdx===0?'#8a3028':'#362820');
  r(x+2,37,3,5,iris);
  r(x+3,38,2,3,has('ghost')?'#bdf9ff':'#181210');
  r(x+2,37,1,1,'#ffffff');
 }

 // Nose & bridge highlight
 r(39,40,3,8,hex(skin,-26));r(39,40,1,6,hex(skin,16));r(36,48,8,2,hex(skin,-30));

 // Mood-driven mouth
 if(moodIdx>=3){r(34,53,12,2,'#7c3530');r(33,52,2,1,'#7c3530');r(45,52,2,1,'#7c3530');if(moodIdx===4)r(36,53,8,1,'#f8f2e6');}
 else if(moodIdx<=1){r(35,54,10,2,'#72322d');r(34,55,2,1,'#72322d');r(44,55,2,1,'#72322d');}
 else{r(34,53,12,2,'#823c36');r(36,55,8,1,hex(skin,18));}

 // Facial accessories
 if(has('beard')){oval(40,62,16,13,hair);oval(36,58,10,7,hex(hair,18));r(24,48,5,14,hair);r(51,48,5,14,hex(hair,-22));r(34,52,12,3,hex(hair,22));}
 if(has('fangs')){r(34,54,2,4,'#f5edd8');r(44,54,2,4,'#f5edd8');}
 if(has('braids'))for(const x of [17,58])for(let y=36;y<78;y+=6){oval(x+2,y,3,3,hex(hair,y%12?0:24));}
 if(has('bun'))oval(40,10,9,7,hair);
 if(has('horns'))for(let i=0;i<14;i++){r(24-i*.75,22-i,4-(i>>2),2,'#dfd4b8');r(52+i*.75,22-i,4-(i>>2),2,'#a69a80');}
 if(has('crown')){r(23,12,34,7,'#e0b23a');for(const x of[23,33,43,53])r(x,6,4,6,'#f6d972');r(38,14,4,4,'#e4432f');r(29,15,2,2,'#58c4e8');r(49,15,2,2,'#58c4e8');}
 if(has('helm')){oval(40,19,20,9,'#8d9aa8');r(20,21,40,4,'#5a6776');r(38,9,4,13,'#cbd8e2');}
 if(has('goggles'))for(const x of[29,44]){r(x-3,20,12,9,'#8a6230');r(x-1,22,8,5,'#9be3f2');r(x,22,3,2,'#fff');}
 if(has('marks')){r(25,29,3,16,'#4a5a6a');r(34,23,12,2,'#4a5a6a');}
 if(has('apron')){r(28,74,24,16,'#e8ddc0');r(28,68,3,8,'#e8ddc0');r(49,68,3,8,'#e8ddc0');r(32,76,16,2,'#c9baa0');}
 if(has('feather')){for(let i=0;i<9;i++)r(54+i,24-i,3,2,i%2?'#d94f3a':'#f2c95c');}
 if(has('lamp')){r(64,58,10,14,'#c9a14a');oval(69,65,6,6,'#ffe99044');r(66,61,6,8,'#ffea9a');}

 // Ornate brass pixel corner frame
 r(0,0,80,2,'#d9a441');r(0,88,80,2,'#d9a441');r(0,0,2,90,'#d9a441');r(78,0,2,90,'#d9a441');
 [[2,2],[74,2],[2,84],[74,84]].forEach(([x,y])=>r(x,y,4,4,'#ffe596'));

 // Final pixel-cluster pass: cloth stitching, hair strands, metal glints and warm rim light.
 for(let y=72;y<88;y+=4){r(25,y,2,2,hex(cloth,24));r(54,y+1,2,2,hex(cloth,-28));}
 for(let x=27;x<54;x+=5){r(x,24+(x%3),2,1,hex(hair,28));r(x+1,27+(x%4),1,2,hex(hair,-24));}
 r(22,30,2,8,hex(skin,20));r(56,31,1,7,hex(skin,-30));
 r(28,80,24,1,hex(cloth,34));r(30,84,19,1,hex(cloth,-26));
 if(has('pauldron')||has('helm')){r(13,75,5,1,'#e4d4ae');r(62,74,4,1,'#d5c59d');}
 // Tiny brass corner pixels echo the portrait frame and keep the sprite crisp at display scale.
 [[5,5],[70,5],[5,80],[70,80]].forEach(([x,y])=>{r(x,y,3,1,'#f4d58b');r(x,y+1,1,2,'#8b6630')});

 c.setAttribute('role','img');c.setAttribute('aria-label','Portrait of '+name);
 return c;
}
const MOOD=['Angry','Unhappy','Neutral','Friendly','Delighted'],TINT=['#e0533c','#e8934a','#e6cf55','#9ccc55','#4fc06a'];
function face(i){const {c,r,oval}=canvas(16,16,30);oval(8,8,7,7,'#2b1d0e');oval(8,8,6,6,TINT[i]);
if(i==4){r(4,5,3,1,'#222');r(3,6,1,1,'#222');r(7,6,1,1,'#222');r(9,5,3,1,'#222');r(8,6,1,1,'#222');r(12,6,1,1,'#222');r(4,9,8,2,'#222');r(5,11,6,1,'#222');r(5,9,6,1,'#fff')}
else{r(5,6,2,2,'#222');r(9,6,2,2,'#222');if(i==0){r(4,4,2,1,'#222');r(6,5,1,1,'#222');r(10,4,2,1,'#222');r(9,5,1,1,'#222')}
if(i<2){r(6,10,4,1,'#222');r(5,11,1,1,'#222');r(10,11,1,1,'#222')}else if(i==2)r(5,10,6,1,'#222');else{r(6,11,4,1,'#222');r(5,10,1,1,'#222');r(10,10,1,1,'#222')}}return c}
function meter(label,i){const d=document.createElement('div');d.style.cssText='margin:6px 0';d.innerHTML=`<div class="dim">${label}: ${MOOD[i]}</div>`;const row=document.createElement('div');row.style.cssText='display:flex;gap:4px';row.setAttribute('role','img');row.setAttribute('aria-label',`${label}: ${MOOD[i]}, ${i+1} of 5`);
MOOD.forEach((_,k)=>{const f=face(k);if(k!=i){f.style.opacity='.28';f.style.filter='grayscale(1)'}row.appendChild(f)});d.appendChild(row);return d}
const city=p=>S.city?.[p]||0,cityLevel=p=>{const v=city(p);return v<=-4?0:v<0?1:v<2?2:v<5?3:4};
window.repPrice=at=>[1.4,1.2,1,.9,.8][cityLevel(at)];
window.repScore=own;
window.portrait=portrait;
function card(name){const d=document.createElement('div');d.style.cssText='display:flex;gap:12px;align-items:center;margin:10px 0';const info=document.createElement('div');
const h=document.createElement('b');h.textContent=name[0].toUpperCase()+name.slice(1);info.append(h,meter('With you',level(own(name))),meter(S.at,cityLevel(S.at)));d.append(portrait(name),info);return d}
const oldGo=go;go=function(){draft.npc=null;oldGo()};
const prev=draw;draw=function(){if(S){S.rel??={};S.city??={};const delta=S.rep-(S.seenRep??S.rep);if(delta)S.city[S.at]=Math.max(-8,Math.min(8,city(S.at)+delta));S.seenRep=S.rep}prev();if(!S)return;
if(tab=='Story'&&!S.fight){const top=$('top');if(top){const el=draft.scene&&draft.npc?card(draft.npc):meter(`Your standing in ${S.at}`,cityLevel(S.at));const art=top.querySelector('svg');art?art.after(el):top.prepend(el)}}
if(tab=='Town'&&FOLK[S.at]){const h=$('m').querySelector('h3');if(h)h.after(card(FOLK[S.at][0]))}};
draw();
})();
