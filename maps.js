// 16-bit style world and local maps. Load after party.js.
(()=>{
const css=document.createElement('style');css.textContent=`
.pix{position:relative;margin:8px 0;border:4px solid #2b1d0e;outline:2px solid #d9a441;font-family:ui-monospace,Menlo,monospace}
.pix canvas{display:block;width:100%;image-rendering:pixelated}
.pix button{position:absolute!important;transform:translate(-50%,-50%);width:auto!important;min-width:44px;min-height:44px!important;margin:0!important;padding:0!important;background:none!important;border:0!important;display:flex;align-items:flex-end;justify-content:center}
.pix span{background:#1a1208;color:#ffe9a8;border:1px solid #d9a441;font:bold 10px/1.3 ui-monospace,Menlo,monospace;padding:1px 3px;white-space:nowrap}
.pix button.off span{color:#b9b2a0;border-color:#6d6657}`;document.head.appendChild(css);
const rand=s=>{let x=[...s].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7)||1;return()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x/4294967296}};
const BIOME={Emberford:'grass',Mirewood:'swamp',Greyhall:'rock',Saltmarrow:'sand','Ashen Spire':'ash','Aeralis':'cloud','Khaz Morun':'rock','Sylvaneth':'forest','Port Gilden':'sand','Vell Undertide':'sea','Glasshollow':'crystal','Moonwell':'night'};
const COL={grass:['#4f8f3a','#5fa344','#3f7a30'],swamp:['#47603a','#3b5232','#566b3f'],rock:['#77736c','#8a857c','#63605a'],sand:['#cdb469','#dcc57c','#b89f58'],ash:['#46383c','#584548','#342a2e'],cloud:['#a9d3ee','#cfe8f8','#8fc0e4'],forest:['#2f6b35','#3b8040','#25562b'],sea:['#24608f','#2d70a3','#1c5079'],crystal:['#6f9fb0','#8fc0cc','#9a86c4'],night:['#33406e','#414f82','#283359']};
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');return[c,(x,y,a,b,col)=>{g.fillStyle=col;g.fillRect(x|0,y|0,a,b)}]}
const tree=(r,x,y,col)=>{r(x+1,y,2,1,col);r(x,y+1,4,2,col);r(x+1,y+3,2,2,'#4a2f17')},peak=(r,x,y)=>{for(let i=0;i<6;i++)r(x-i,y+i,i*2+1,1,i<2?'#eef2f2':'#55514b')};
const house=(r,x,y,w,roof,wall)=>{for(let i=0;i<5;i++)r(x+4-i,y+i,w-8+i*2,1,roof);r(x,y+5,w,8,wall);r(x+w/2-1,y+9,3,4,'#3a2410');r(x+2,y+7,3,3,'#ffd86b');r(x+w-5,y+7,3,3,'#ffd86b')};
function frame(c){const d=document.createElement('div');d.className='pix';d.appendChild(c);return d}
function pin(box,label,x,y,w,h,f,off){const b=document.createElement('button'),s=document.createElement('span');s.textContent=label;b.appendChild(s);b.style.left=(label=='?'?Math.min(94,Math.max(6,x/w*100)):Math.min(84,Math.max(16,x/w*100)))+'%';b.style.top=y/h*100+'%';if(off)b.className='off';b.onclick=f;box.appendChild(b)}
// shortest way along the roads
function route(to){const seen={[S.at]:[]},queue=[S.at];while(queue.length){const p=queue.shift();for(const n of near(p))if(!seen[n]){seen[n]=[...seen[p],n];queue.push(n)}}return seen[to]}
const noise=seed=>{const R=rand(seed),g=Array.from({length:4096},R),v=(x,y)=>g[(x&63)+(y&63)*64],s=t=>t*t*(3-2*t);
const n=(x,y)=>{const i=x|0,j=y|0,a=s(x-i),b=s(y-j),p=v(i,j)+(v(i+1,j)-v(i,j))*a,q=v(i,j+1)+(v(i+1,j+1)-v(i,j+1))*a;return p+(q-p)*b};return(x,y)=>n(x,y)*.6+n(x*2.3,y*2.3)*.28+n(x*5,y*5)*.12};
const shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,parseInt(hex.slice(i,i+2),16)+k)).toString(16).padStart(2,'0')).join('');
const oval=(r,x,y,w,h,c)=>{for(let j=-h;j<=h;j++){const a=Math.round(w*Math.sqrt(1-j*j/(h*h+1)));r(x-a,y+j,a*2,1,c)}};
const pine=(r,x,y,c)=>{oval(r,x+2,y+10,5,2,'#00000044');r(x-1,y+7,2,4,'#4a2f17');for(let i=0;i<9;i++){const w=(i%3)+1+(i/3|0);r(x-w,y+i-2,w,1,shade(c,22));r(x,y+i-2,w,1,shade(c,-14))}};
const oak=(r,x,y,c)=>{oval(r,x+3,y+9,6,2,'#00000044');r(x-1,y+4,3,6,'#4a2f17');oval(r,x,y,6,5,shade(c,-18));oval(r,x-1,y-2,4,3,c);oval(r,x-2,y-3,2,1,shade(c,35))};
const mount=(r,x,y,h,snow)=>{oval(r,x+h/3,y+h,h,3,'#00000044');for(let i=0;i<h;i++){const w=i*.85|0,top=snow&&i<h*.35;r(x-w,y+i,w+1,1,top?'#f4f8fb':'#8d877e');r(x+1,y+i,w,1,top?'#b9c7d6':'#565049');if(i%4==3)r(x-w/2,y+i,3,1,'#a8a298')}};
const crystal=(r,x,y,h,c)=>{for(let i=0;i<h;i++){const w=Math.min(i+1,4);r(x-w,y+i,w,1,shade(c,40));r(x,y+i,w,1,shade(c,-30))}};
const home=(r,x,y,w,roof,wall)=>{const h=w*.45|0;oval(r,x+w/2+5,y+h+17,w/2+3,4,'#00000055');r(x+w-8,y+1,4,9,'#6b5a4c');
for(let i=0;i<h;i++){const e=(h-i)*(w/2-4)/h|0;r(x+e-2,y+i,w-2*e+4,1,shade(roof,i%3==2?-30:i<h/2?18:0))}
r(x,y+h,w,16,wall);r(x+w*.65,y+h,w*.35,16,shade(wall,-28));r(x,y+h,w,2,shade(roof,-45));r(x,y+h,2,16,'#5a3a20');r(x+w-2,y+h,2,16,'#5a3a20');r(x,y+h+14,w,2,'#6d6257');
r(x+w/2-3,y+h+6,7,10,'#4a2b12');r(x+w/2+2,y+h+11,1,2,'#ffd86b');for(const k of[5,w-11]){r(x+k-1,y+h+4,8,8,'#5a3a20');r(x+k,y+h+5,6,6,'#ffd86b');r(x+k+2,y+h+5,1,6,'#5a3a20')}};
// name, x, y, sprite, nearest place, what is there
const POI=[['Old Watchtower',225,150,'tower','Emberford','A signal fire was built here, facing the sky city.'],['Standing Stones',112,185,'stones','Emberford','Five stones, one deliberately toppled.'],['Wrecked Barge',70,330,'ship','Port Gilden','Its hold is full of broken chain.'],['Dragon Bones',255,365,'bones','Khaz Morun','Something vast lay down here and never rose.'],['Fallen Shrine',115,100,'ruin','Sylvaneth','A king’s face has been chiselled away.'],['Sea Light',28,215,'light','Saltmarrow','The lamp is turned inland, toward the Spire.'],['Deep Cave',335,135,'cave','Greyhall','Warm air breathes out of the dark.']];
function sprite(r,k,x,y){oval(r,x+2,y+7,10,3,'#00000055');
if(k=='tower'||k=='light'){r(x-4,y-13,9,20,k=='light'?'#e8e2d4':'#9a9388');r(x+1,y-13,4,20,'#00000033');r(x-6,y-16,13,4,'#8a3b22');r(x-1,y-11,3,4,'#ffd86b')}
if(k=='stones')for(const i of[-9,-3,3,8]){r(x+i,y-6+Math.abs(i)/3,4,11,'#b4b0a6');r(x+i+2,y-6+Math.abs(i)/3,2,11,'#77736c')}
if(k=='ruin'){r(x-9,y-8,4,14,'#cfc8b8');r(x+4,y-3,4,9,'#cfc8b8');r(x-9,y-10,10,3,'#e4ded0');r(x-2,y+4,5,3,'#a8a294')}
if(k=='cave'){oval(r,x,y,11,8,'#6b655d');oval(r,x,y+3,5,5,'#14100f')}
if(k=='ship'){r(x-11,y,22,6,'#6b4424');r(x-8,y+6,16,2,'#4a2f17');r(x-1,y-13,2,14,'#4a2f17');r(x+1,y-12,9,8,'#d9cfb4')}
if(k=='bones'){for(let i=-10;i<10;i+=4){r(x+i,y-5,2,10,'#ece5d0');r(x+i,y-6,4,2,'#ece5d0')}oval(r,x+13,y,4,3,'#ece5d0')}}
function drawFrameCorners(r,w,h){r(0,0,w,2,'#d9a441');r(0,h-2,w,2,'#d9a441');r(0,0,2,h,'#d9a441');r(w-2,0,2,h,'#d9a441');[[2,2],[w-6,2],[2,h-6],[w-6,h-6]].forEach(([x,y])=>r(x,y,4,4,'#ffe596'))}
function drawCompass(r,cx,cy){oval(r,cx,cy,14,14,'#1a1208cc');oval(r,cx,cy,12,12,'#d9a441');oval(r,cx,cy,10,10,'#2b1d0e');for(let i=0;i<11;i++){r(cx-1,cy-i,2,1,i>5?'#e4432f':'#ffe596');r(cx-1,cy+i,2,1,'#c9b896');r(cx-i,cy-1,1,2,'#c9b896');r(cx+i,cy-1,1,2,'#c9b896')}r(cx-1,cy-1,3,3,'#fff3c4')}
function drawWeatherFX(r,w,h,seed){const wt=(window.S&&S.world&&S.world.weather)||'Clear';const R=rand(seed+wt);if(wt=='Rain'||wt=='Storm'){r(0,0,w,h,wt=='Storm'?'#10182b44':'#1c2e4a22');for(let i=0;i<(wt=='Storm'?120:65);i++){const x=R()*w,y=R()*h;r(x,y,1,5,'#b8dcff66');r(x-1,y+3,1,4,'#b8dcff44')}}else if(wt=='Fog'){for(let i=0;i<10;i++)oval(r,R()*w,R()*h,48,10,'#e8eef226')}else if(wt=='Heatwave'){r(0,0,w,h,'#ffb84d1a')}}
function drawWorldEventBadge(r,p,x,y){if(!window.HC||!HC.world)return;const ev=HC.world.eventAt(S,p);if(!ev)return;if(ev.kind=='bandits'){r(x+12,y-36,10,10,'#2b1d0e');r(x+13,y-35,8,8,'#d93a2b');r(x+16,y-34,2,4,'#fff');r(x+16,y-29,2,1,'#fff')}else if(ev.kind=='shortage'){r(x+12,y-36,10,10,'#2b1d0e');r(x+13,y-35,8,8,'#d99a2b');r(x+16,y-34,2,4,'#1a1208');r(x+16,y-29,2,1,'#1a1208')}else if(ev.kind=='festival'){r(x+12,y-38,10,6,'#f2c94c');r(x+12,y-32,10,2,'#e4432f');r(x+16,y-36,2,2,'#fff')}}
let ground;
function terrain(){if(ground&&ground.key==S.hid.join())return ground.c;const [c,r]=canvas(370,400),E=noise('height'),J=noise('edges'),places=Object.keys(PLACES).filter(shown),R=rand('forest');
const height=(x,y)=>{let h=E(x/55,y/55)*.75+.2;const coast=Math.min(x-6-J(y/25,3)*34,394-J(x/25,9)*30-y);if(coast<22)h-=(22-coast)/40;for(const p of places){const k=Math.hypot(x-XY[p][0],y-XY[p][1]);if(k<34)h+=(.55-h)*(1-k/34)}for(const [a,b,u,v] of [[215,95,285,150],[255,225,345,330],[90,45,30,115]]){const t=Math.max(0,Math.min(1,((x-a)*(u-a)+(y-b)*(v-b))/((u-a)**2+(v-b)**2))),k=Math.hypot(x-a-t*(u-a),y-b-t*(v-b));if(k<24)h+=(24-k)/80}return h};
const biome=(x,y)=>{let best='grass',bd=62;for(const p of places){const k=Math.hypot(x-XY[p][0],y-XY[p][1])+J(x/18,y/18)*40;if(k<bd){bd=k;best=BIOME[p]}}return best};
for(let y=0;y<400;y+=2)for(let x=0;x<370;x+=2){const h=height(x,y);let col;
if(h<.34){const wv=((x+y*2)%22<3&&h<.30);col=wv?'#5ea7d1':h<.2?'#1b4a75':h<.28?'#246092':h<.32?'#3280ae':'#9fd4e0';}else if(h<.37)col=((x+y)%6==0?'#ead9a2':'#dcc98a');else{const b=biome(x,y);col=h>.76?'#8d877e':COL[b][(J(x/6,y/6)*5|0)%3];col=shade(col,Math.max(-34,Math.min(30,(h-height(x-4,y-4))*420|0))+((x+y)%8?0:-6))}r(x,y,2,2,col)}
for(const [sx,sy] of [[300,250],[240,90],[330,320]]){let x=sx,y=sy;for(let i=0;i<150&&height(x,y)>.34;i++){r(x,y,3,3,'#3a8cc0');r(x,y,1,1,'#a8dcef');x-=1.6+J(i/9,sx)*1.2-.9;y+=J(i/7,sy)*3-1.2}}
for(let y=8;y<385;y+=11)for(let x=8;x<360;x+=11){const px=x+R()*7,py=y+R()*7,h=height(px,py),b=biome(px,py);if(h<.4||places.some(p=>Math.hypot(px-XY[p][0],py-XY[p][1])<22))continue;
if(h>.73||(b=='rock'&&R()<.3))mount(r,px,py-8,12+(h*10|0),h>.77);else if(b=='forest')pine(r,px,py,'#2c6a34');else if(b=='swamp'&&R()<.5)oak(r,px,py,'#54693a');else if(b=='crystal'&&R()<.5)crystal(r,px,py,9,'#9a86d4');else if(b=='ash'&&R()<.3)mount(r,px,py,8);else if(R()<.11)oak(r,px,py,'#4a8a34')}
ground={c,key:S.hid.join()};return c}
// Deterministic pixel finishing pass: clustered highlights, atmospheric depth and edge falloff.
function polishPixelScene(r,w,h,seed,accent){
 const R=rand(seed+'|pixel-finish');
 for(let y=4;y<h;y+=8)r(0,y,w,1,'#07100d18');
 const lx=w*.52,ly=h*.42;
 for(let i=0;i<520;i++){
  const x=R()*w,y=R()*h,dx=(x-lx)/(w*.62),dy=(y-ly)/(h*.68),fall=1-(dx*dx+dy*dy);
  if(fall>0.12&&R()<fall*.22)r(x,y,2,2,accent+'38');
  else if(R()<.08)r(x,y,2,2,'#e8d7a022');
 }
 for(let i=0;i<10;i++){
  const a=Math.max(5,30-i*2);
  r(0,i*2,w,1,'#07100d'+a.toString(16).padStart(2,'0'));
  r(0,h-1-i*2,w,1,'#07100d'+a.toString(16).padStart(2,'0'));
  r(i*2,0,1,h,'#07100d'+a.toString(16).padStart(2,'0'));
  r(w-1-i*2,0,1,h,'#07100d'+a.toString(16).padStart(2,'0'));
 }
 for(let i=0;i<34;i++){const x=R()*w|0,y=R()*h|0;if(R()>.55)r(x,y,2,1,accent+'77')}
}
function world(){const [c,r]=canvas(370,400);c.getContext('2d').drawImage(terrain(),0,0);const places=Object.keys(PLACES).filter(shown);
ROADS.filter(x=>x.every(shown)).forEach(([a,b])=>{const [x,y]=XY[a],[u,v]=XY[b],n=Math.hypot(u-x,v-y);for(let i=0;i<n;i+=2){const w=Math.sin(i/n*Math.PI*3)*4,px=x+(u-x)*i/n+w*(v-y)/n,py=y+(v-y)*i/n-w*(u-x)/n;r(px,py+1,4,3,'#4f3a20');r(px,py,3,2,i%8<4?'#f0d79a':'#d6be80')}});
POI.forEach(p=>sprite(r,p[3],p[1],p[2]));
places.forEach(p=>{const [x,y]=XY[p];if(p=='Ashen Spire'){oval(r,x,y+8,20,6,'#00000066');for(let i=0;i<44;i++)r(x-2-i/6,y-36+i,5+i/3,1,i%7?'#241a22':'#4a3744');r(x-2,y-40,4,6,'#ff6a3d')}else if(p=='Aeralis'){oval(r,x,y+20,16,4,'#00000055');for(let i=0;i<10;i++)r(x-18+i*2,y+i,36-i*4,1,'#7a6a58');home(r,x-9,y-18,18,'#c98a2b','#f4ecd8')}else{home(r,x-22,y-8,17,'#7a3b22','#e9d9b0');home(r,x+5,y-6,17,'#345a7a','#e9d9b0');home(r,x-10,y-18,21,p==S.at?'#e4432f':'#8a5a2b','#f1e4c0')}});
places.forEach(p=>drawWorldEventBadge(r,p,XY[p][0],XY[p][1]));const [hx,hy]=XY[S.at];r(hx-1,hy-38,2,20,'#2b1d0e');r(hx+1,hy-38,13,8,'#e4432f');r(hx+1,hy-30,9,2,'#a82a1c');drawWeatherFX(r,370,400,S.at);polishPixelScene(r,370,400,S.at+'|world',COL[BIOME[S.at]||'grass'][1]);drawCompass(r,344,366);drawFrameCorners(r,370,400);
const box=frame(c);POI.forEach(([name,x,y,,at,text])=>pin(box,'?',x,y+4,370,400,()=>visit(name,at,text),S.at!=at));
places.forEach(p=>{const [x,y]=XY[p],path=p==S.at?[]:route(p);pin(box,p==S.at?'★ '+p:p,x,y+22,370,400,()=>choose(p,path),p!=S.at&&path?.length!=1)});return box}
function visit(name,at,text){S.poi??=[];if(S.poi.includes(name))plan=`${name}: ${text} You have explored it.`;else if(S.fight)plan='Finish the fight first.';else if(S.at!=at)plan=`${name}: something worth a look. You can reach it from ${at}.`;else{S.poi.push(name);if(typeof advanceWorldTime=='function')advanceWorldTime(120,'');const found=d(20)+sm(4)>=11,g=found?roll(3,10):0;S.gold+=g;xp(found?100:50);note(`Explored the ${name}. ${text}`);plan=`${name}: ${text}${found?` You also find ${g} gold.`:''}`;save()}draw()}
let plan='';
function choose(p,path){if(p==S.at){view='local';return draw()}if(S.fight){plan='Finish the fight before you travel.';return draw()}if(!path){plan=`No known road to ${p}.`;return draw()}
if(path.length>1){plan=`${p} is ${path.length} legs away: ${path.join(' → ')}. Tap ${path[0]} to set out.`;return draw()}
plan='';msg=[];tab='Story';draft.scene=null;travel(p);scrollTo(0,0)}
function use(pattern,fallback){if(!S.fight){draft.scene=null}tab='Story';msg=[];draw();const b=[...document.querySelectorAll('#list button')].find(x=>pattern.test(x.textContent));if(b)b.click();else if(fallback)fallback();else{say('There is nothing for you there right now.');draw()}scrollTo(0,0)}
function local(){const [c,r]=canvas(320,260),R=rand(S.at),J=noise(S.at),b=BIOME[S.at],at=S.at;
for(let y=0;y<260;y+=2)for(let x=0;x<320;x+=2)r(x,y,2,2,shade(COL[b][0],(J(x/30,y/30)*50-25|0)+(R()<.04?18:0)));
const paved=b=='rock'||b=='cloud'||b=='crystal'||b=='sea';const street=(x,y,w,h)=>{r(x-2,y-2,w+4,h+4,'#5f5140');r(x,y,w,h,paved?'#a9a49a':'#b9965f');for(let j=y+1;j<y+h-3;j+=5)for(let i=x+1+(j%10?3:0);i<x+w-4;i+=7){r(i,j,5,3,paved?'#c4c0b6':'#cdac74');r(i,j+3,5,1,'#00000033')}};
if(['Port Gilden','Saltmarrow','Emberford','Vell Undertide','Mirewood'].includes(at)){r(0,222,320,38,b=='swamp'?'#33452f':'#24608f');for(let i=0;i<60;i++)r(R()*310,228+R()*28,8,1,'#8fc9e0');r(0,220,320,3,'#dcc98a')}
street(0,122,320,18);street(152,0,18,222);street(128,100,66,62);oval(r,161,131,19,14,'#8d877e');oval(r,161,131,15,10,at=='Khaz Morun'?'#f08a24':'#5fb4d9');r(159,116,4,15,'#d8d3c6');
for(let i=0;i<90;i++){const x=R()*300+8,y=R()*200+6;if(Math.abs(x-160)<42||Math.abs(y-130)<34||[48,224].some(a=>[36,160].some(q=>Math.abs(x-a-22)<42&&Math.abs(y-q-18)<34)))continue;
if(b=='rock')mount(r,x,y,16+R()*8|0,R()<.4);else if(b=='crystal')crystal(r,x,y,14+R()*10|0,R()<.5?'#9a86d4':'#6fc4d6');else if(b=='forest')pine(r,x,y,'#2c6a34');else if(b=='swamp')oak(r,x,y,'#54693a');else if(i%4==0)home(r,x-12,y-6,26,['#8a3b22','#345a7a','#6a3f73'][R()*3|0],'#d9c9a0');else if(i%3==0)oak(r,x,y,'#4a8a34')}
// each place has its own landmark along the north road
if(at=='Aeralis'){for(const x of[8,300])for(let y=0;y<260;y+=9){r(x,y,8,6,'#c9a14a');r(x+2,y+2,4,2,'#5a4326')}for(let i=0;i<9;i++)oval(r,R()*320,R()*40+225,26,8,'#ffffffcc')}
else if(at=='Khaz Morun')for(const x of[118,190]){r(x,20,14,40,'#4a4650');r(x+3,48,8,12,'#ff9a2a');for(let i=0;i<3;i++)oval(r,x+7,14-i*6,5+i*2,3,'#ffffff44')}
else if(at=='Sylvaneth')for(const x of[118,204]){r(x-3,40,8,44,'#d8ded6');oval(r,x,30,24,18,'#7fb59a');oval(r,x-6,24,12,8,'#b5dcc4')}
else if(at=='Port Gilden')for(const x of[40,130,250]){sprite(r,'ship',x,238);r(x+22,218,6,34,'#6b4424')}
else if(at=='Vell Undertide')for(const x of[30,120,210,290]){oval(r,x,238,20,13,'#bfe9e499');r(x-3,236,6,10,'#ffd86b')}
else if(at=='Glasshollow')crystal(r,196,20,64,'#b79be0');
else if(at=='Moonwell'){oval(r,196,50,24,16,'#f4f1d0');oval(r,205,45,20,14,shade(COL[b][0],10));for(const x of[112,130])r(x,26,7,48,'#cfd3e6')}
else if(at=='Mirewood')for(let y=150;y<250;y+=7)r(148,y,26,4,'#7a5a34');
else if(at=='Greyhall'){oval(r,200,48,26,22,'#6b655d');r(186,40,28,32,'#14100f');r(184,36,4,38,'#8a6230');r(212,36,4,38,'#8a6230')}
else if(at=='Saltmarrow'){home(r,178,20,44,'#3d4a5a','#d9d5c8');for(let i=0;i<8;i++){r(108+i%4*11,30+(i/4|0)*18,5,9,'#b4b0a6')}}
else if(at=='Ashen Spire')for(let i=0;i<96;i++)r(196-i/5,4+i,8+i/2.5,1,i%9?'#241a22':'#ff6a3d');
else{sprite(r,'tower',196,52);for(let x=110;x<146;x+=8)r(x,30,3,44,'#8a6230')}
const inn=!!FOLK[at],spots=[[inn?'Inn':'Camp',48,36,'#8a3b22',()=>use(/long rest|at the inn|at an inn/i,()=>window.doAction('make camp','make camp'))],['People',224,36,'#2f7a55',()=>use(/^Speak with/)],['Work',48,160,'#8a6a22',()=>use(/look for work|side quest|chapter/i)],['Explore',224,160,'#4a4a72',()=>use(/search|explore/i,()=>window.doAction('i look around','look around'))]];
const box=frame(c);spots.forEach(([n,x,y,roof,f])=>{street(x-4,y+30,56,9);home(r,x,y,46,roof,'#efe0b8');pin(box,n,x+23,y+50,320,260,f,0)});
if(inn){r(102,96,34,5,'#e4432f');for(let i=0;i<34;i+=8)r(102+i,101,4,5,'#f4ecd8');r(104,106,30,10,'#8a6230');for(let i=0;i<4;i++)oval(r,108+i*7,105,3,2,['#e4432f','#f0c24a','#6ab04c'][i%3]);pin(box,'Market',119,122,320,260,()=>{tab='Town';msg=[];draw();scrollTo(0,0)},0)}
const ph=(window.HC&&HC.time)?HC.time.phase(S):'Morning';if(ph=='Dusk'||ph=='Evening'||ph=='Night'||ph=='Late night'){r(0,0,320,260,'#12183044');[[71,62],[247,62],[71,186],[247,186],[119,108],[161,131]].forEach(([lx,ly])=>oval(r,lx,ly,26,18,'#ffcf6b33'));}spots.forEach(([,sx,sy])=>{for(let k=0;k<3;k++)oval(r,sx+40+k*4,sy-2-k*5,3+k,2,'#f0f0f055')});drawWeatherFX(r,320,260,S.at+'local');polishPixelScene(r,320,260,S.at+'|local',COL[b][1]);drawFrameCorners(r,320,260);pin(box,'World map',160,200,320,260,()=>{view='world';draw()});return box}
let view='world';
const prev=draw;draw=function(){prev();if(!S||tab!='Map')return;const activeDelve=S.core&&S.core.delve&&S.core.delve.active;if(activeDelve){const m=$('m');m.innerHTML='';const head=document.createElement('div'),d=S.core.delve,room=HC.delve.getNode(d,d.currentId);const title=document.createElement('h2');title.textContent=d.biomeLabel||'Dungeon';head.appendChild(title);const current=document.createElement('p');current.textContent='Current location: '+(room?room.label:'Underground');head.appendChild(current);const entrance=document.createElement('p');entrance.className='dim';entrance.textContent='Surface entrance: '+(d.place||S.at);head.appendChild(entrance);const panel=document.createElement('div');panel.innerHTML=HC.delve.renderPanelHtml(S);head.appendChild(panel);m.appendChild(head);return}const m=$('m');m.querySelectorAll('svg').forEach(x=>x.remove());[...m.children].forEach(x=>{if(/Tap a gold|Map of the realm/.test(x.textContent))x.remove()});
const head=document.createElement('div');head.innerHTML=`<h2>${view=='world'?'The realm':S.at}</h2>`;
for(const [v,t] of [['world','World map'],['local','Local map']]){const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',view==v);b.style.width='50%';b.style.textAlign='center';b.onclick=()=>{view=v;draw()};head.appendChild(b)}
head.appendChild(view=='world'?world():local());
const p=document.createElement('p');p.textContent=view=='world'?plan||'Gold labels are one road away: tap to travel. Grey ones show the route. Tap ? to explore a point of interest, or your star to look around.':PLACES[S.at][0].toUpperCase()+PLACES[S.at].slice(1)+'.';head.appendChild(p);m.prepend(head)};
})();
