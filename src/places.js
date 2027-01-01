// The maps. Every level is dug on its own plan, and turned, mirrored and shuffled by the seed.
import P from './props2.js';import {Dig} from './dig.js';import {has} from './scans.js';
// cars and houses that were made for this game, where there is one
const CARS=['carsedan','carhatch','carclassic','carsport'],car0=P.car;P.car=(b,r)=>{const n=CARS[Math.min(3,Math.floor(r()*3.35))];return has(n)?b.prop(n,0,0,0):car0(b,r)};
const loose=(d,n,x,y,z,ry,rx=0,rz=0)=>{/* stands at any height and angle: sunk into the floor, or grown into a wall */const [a,c]=d.p(x,z);d.b.at(a,y,c,d.a(ry),rx,rz);P[n](d.b,d.b.rng);d.b.end()};
// a maze of thin walls on a grid of `q` metres. Everything in it stays connected
function partitions(d,x,z,w,l,{q=4,y=0,h=2.76,wall=.42,door=.16,half=.06,arch=.05,base=-1.4,trim='panelpaint',pillar=.1,busy}={}){const r=d.b.rng,n=Math.round(w/q),m=Math.round(l/q),H=[],V=[],id=(i,j)=>j*n+i,un=Array.from({length:n*m},(_,i)=>i),fd=i=>un[i]===i?i:un[i]=fd(un[i]),no=(i,j)=>busy?.(x+(i+.5)*q,z+(j+.5)*q),pick=()=>{const v=r();return v<wall?1:v<wall+door?2:v<wall+door+half?3:v<wall+door+half+arch?4:0};const E=[];
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){for(const [A,a,c] of [[V,i+1,j],[H,i,j+1]]){if(a>=n||c>=m)continue;const t=no(i,j)||no(a,c)?0:pick();(A[i]??=[])[j]=t;if(t!==1)un[fd(id(i,j))]=fd(id(a,c));else E.push([A,i,j,id(i,j),id(a,c)])}}
  for(const [A,i,j,a,c] of r.shuffle(E))if(fd(a)!==fd(c)){un[fd(a)]=fd(c);A[i][j]=2}
  const put=(x0,z0,x1,z1,t)=>{const u=r.range(.3,q-1.8);if(t===1)d.part(x0,z0,x1,z1,y,h,{base,trim});else if(t===2)d.part(x0,z0,x1,z1,y,h,{base,trim,gaps:[[u,u+1.5,2.1]]});else if(t===3)d.part(x0,z0,x1,z1,y,1,{base});else if(t===4)d.part(x0,z0,x1,z1,y,h,{base,gaps:[[.5,q-.5,2.3]]})};
  // straight walls in one piece
  const lines=(A,N_,M_,f)=>{for(let a=0;a<N_;a++){let s=-1;for(let c=0;c<=M_;c++){const t=c<M_?f.get(a,c):0;if(t===1&&s<0)s=c;if(t!==1&&s>=0){f.put(a,s,c,1);s=-1}if(t>1)f.put(a,c,c+1,t)}}};
  lines(V,n-1,m,{get:(a,c)=>V[a]?.[c]||0,put:(a,s,e,t)=>put(x+(a+1)*q,z+s*q,x+(a+1)*q,z+e*q,t)});lines(H,m-1,n,{get:(a,c)=>H[c]?.[a]||0,put:(a,s,e,t)=>put(x+s*q,z+(a+1)*q,x+e*q,z+(a+1)*q,t)});
  if(pillar)for(let j=1;j<m;j++)for(let i=1;i<n;i++)if(!(V[i-1]?.[j]||V[i-1]?.[j-1]||H[i]?.[j-1]||H[i-1]?.[j-1])&&r()<pillar&&!no(i-.5,j-.5)&&!no(i,j)&&!no(i-1,j-1))d.box(d.sets[0].w,x+i*q,y+(h+base)/2,z+j*q,.44,h-base,.44,{skip:['+y','-y']})}
// floors that go down in steps, or up: somewhere a player can stand knee deep in the room
function steps(d,x,z,w,l,n,dy,y=0){for(let i=0;i<n;i++){const k=i*1;if(w-2*k<2||l-2*k<2)break;d.floor(x+k,z+k,w-2*k,l-2*k,y+(i+1)*dy)}}
// for people on their hands and knees. The line runs through the middle of its squares
const duct=(d,pts,y,s=5,h=.95)=>d.hall(pts,1,{y,h,s});
// ---- Level 0
// yellow rooms that go on, floors that give way, a slope into the dark, a street that was never outside, and the hall where somebody has taken the floors away
export function threshold(b,p){const r=b.rng,d=new Dig(b,118,[
    {w:'wallpaper',f:'carpet',c:'ceiling',trim:'panelpaint'},{w:'concrete',f:'concrete',c:'concrete'},{w:'pooltile',f:'pooltile',c:'pooltile'},{w:'wallpaper',f:'asphalt',c:'ceiling',trim:'panelpaint'},{w:'wallpaper',f:'grass',c:'ceiling',trim:'panelpaint'},{w:'wallpaper',f:'wallpaper',c:'wallpaper'}],{turn:r.int(0,7)});
  const H=2.76,L={step:3.6},lo={step:4,size:[1.2,.6],dead:.3};b.hides=[];
  // ---- the rooms everybody knows
  const A=d.room(-56,-20,52,48,{h:H});const used=[];const keep=(x,z,w,l)=>used.push([x-1,z-1,w+2,l+2]),busy=(x,z)=>used.some(u=>x>u[0]&&x<u[0]+u[2]&&z>u[1]&&z<u[1]+u[3]);
  // sunken places and raised ones, in the middle of everything
  for(const [x,z,w,l,n,dy] of [[-50,-14,8,8,3,-.4],[-34,2,10,8,4,-.4],[-18,-12,8,10,2,.4],[-46,14,8,10,2,.4],[-16,12,8,8,3,-.4]]){const X=x+r.int(0,2),Z=z+r.int(0,2);keep(X,Z,w,l);steps(d,X,Z,w,l,n,dy)}keep(-31,-2,4,4);
  partitions(d,-56,-20,52,48,{q:4,busy,h:H});d.panels(A,L);b.spawnAt=[...d.p(-29,0),0];b.spawnAt=[b.spawnAt[0],1.4,b.spawnAt[1]];
  // ---- a big low hall with a forest of pillars, two steps down
  const B=d.room(-2,-10,30,30,{y:-.8,h:3.9});d.hall([[-5,-2],[-1,-2]],3,{h:2.4,y:-.4});d.hall([[-5,14],[-1,14]],2,{h:2.2,y:-.4});for(let i=0;i<5;i++)for(let j=0;j<5;j++)if(r()<.8)d.box('wallpaper',4+i*5.5,1.1,-5+j*5.5,i%2?.5:1.2,4,j%2?.5:1.2,{skip:['+y','-y']});d.panels(B,{step:5,R:10});d.floor(8,0,12,6,-1.2);d.floor(10,2,8,3,-1.6);
  // things that have sunk into the carpet
  for(const [n,x,y,z,ry,rx,rz] of [['sofa',2,-1.05,4,.4,.18,.05],['desk',22,-1.25,-5,2,.1,-.2],['cabinet',24,-1.6,14,.9,0,.14],['chair',6,-1.0,16,1.1,.3,.2],['piano',-44,-.35,-17,0,.12,0],['bed',-20,-.25,24,1.5,.06,.1],['wardrobe',-52,-.7,6,.2,0,-.12]])loose(d,n,x+r.range(-.6,.6),y,z+r.range(-.6,.6),ry,rx,rz);
  // ---- the hall without floors: thin lines of carpet over nothing at all
  const X0=12,Z0=-54,G=36;d.room(X0,Z0,G,G,{h:7.2});d.abyss(X0+2,Z0+2,G-4,G-4,-36);b.beams=[];const q=4.6,y=0,n=7,at=i=>X0+2+(i+.5)*(G-4)/n,lines=[];
  for(let i=0;i<n;i++){const x=Math.floor(at(i))+.25,z=Z0+2+(i+.5)*(G-4)/n,Z=Math.floor(z)+.25;lines.push([x,Z0+1.7,x,Z0+G-1.7],[X0+1.7,Z,X0+G-1.7,Z])}
  for(const [a,c,e,g] of lines){const ax=e!==a;d.box('carpet',(a+e)/2,-.02-.16,(c+g)/2,ax?e-a:.44,.32,ax?.44:g-c,{skip:ax?['+x','-x']:['+z','-z']});d.box('wallpaper',(a+e)/2,-.6,(c+g)/2,ax?e-a:.4,.56,ax?.4:g-c,{skip:ax?['+x','-x','+y']:['+z','-z','+y']});const [x0,z0]=d.p(a,c),[x1,z1]=d.p(e,g);b.beams.push([x0,z0,x1,z1,0]);
    // the same lattice again underneath, and again, until it is lost in the dark
    for(const [k,v] of [[-5,.5],[-10,.24],[-16,.1]])d.box('wallpaper',(a+e)/2,k,(c+g)/2,ax?e-a:.42,.8,ax?.42:g-c,{c:[v,v,v],nc:2,skip:['-y']})}
  // where two lines cross there is sometimes enough floor to stand on and breathe
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const k=(i+j)%2===0&&r()<.62||i===3&&j===3;if(!k)continue;const x=Math.floor(at(i))+.25,z=Math.floor(Z0+2+(j+.5)*(G-4)/n)+.25;d.box('carpet',x,-.19,z,1.9,.34,1.9);d.box('wallpaper',x,-.62,z,1.8,.56,1.8,{skip:['+y']});if(r()<.4)d.box('wallpaper',x+.6,-18,z+.6,.34,36,.34,{c:[.5,.5,.5],skip:['+y','-y']});if(r()<.3)loose(d,'chair',x-.62,-.02,z-.62,r()*6)}
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){const x=X0+3+i*6,z=Z0+3+j*6,[a,c]=d.p(x,z);if(r()<.72)b.panel(a,7.2,c,1.2,1.2,0xfff1c4,2.4,16,{dead:r()<.12,flicker:r()<.1})}
  // a staircase without sides, from the middle up to a hole high in the wall. Behind it somebody has been living, and a crawl way leads back down
  {const x=Math.floor(at(3))+.25,z=Math.floor(Z0+2+3.5*(G-4)/n)+.25,L=z-.9-Z0,m=24;for(let i=0;i<m;i++)d.box('carpet',x,4.4*(i+1)/m-.09,z-.9-(i+.5)*L/m,1.06,.18,L/m+.06);d.room(24,-57,12,3,{y:4.4,h:2.3});d.panels({x:24,z:-57,w:12,d:3},{step:5,c:0xffd9a0,i:.8,R:6});for(const [q,u,v,ry] of [['cot',26,-56.2,1.57],['desk',33,-56.5,0],['cardboard',28.6,-56.4,.3],['trash',35,-55,1]])d.prop(q,u,4.4,v,ry);duct(d,[[36.5,-55.5],[50.5,-55.5]],4.4);d.ramp(50.5,-55,2,11,1,4.4,0,{h:.95,s:5});duct(d,[[50.5,-43.5],[50.5,-38.5],[48.5,-38.5]],0)}
  // ways in: from the yellow rooms, and from the pillars
  d.hall([[4,-9],[4,-14],[14,-22]],2,{h:2.4});d.ramp(4,-10,3,3,2,-.8,0,{h:2.6});d.hall([[-6,-18],[3,-18]],2,{h:2.3});d.hall([[-10,-21],[-10,-46],[13,-46]],2,{h:2.5});
  // ---- a square hole in a wall, and a slide down into the cellar full of washing
  d.room(-56,-34,24,12,{h:H});partitions(d,-56,-34,24,12,{q:4,h:H,busy:(x,z)=>z<-29});d.panels({x:-56,z:-34,w:24,d:12},lo);d.hall([[-44,-19],[-44,-24]],2,{h:2.2});d.hall([[-31,-28],[-10,-28]],2,{h:2.3});d.ramp(-50,-34,3,12,2,0,-8,{h:2.1,s:5});const K=d.room(-57,-57,26,11,{y:-8,h:3,s:1});d.panels(K,{step:6,size:[1.2,.3],c:0xdfe8ff,i:1,R:9,dead:.45});for(let i=0;i<16;i++){const [n,g]=[['trash',.0],['cot',0],['rug',0]][r.int(0,2)];loose(d,n,r.range(-54,-34),-8,r.range(-56,-48),r()*6)}
  // the long way back up
  d.ramp(-31,-52,0,10,2,-8,-4,{h:2.6,s:1,steps:1});d.room(-21,-53,3,3,{y:-4,h:2.8,s:1});d.ramp(-19.5,-50,2,10,2,-4,0,{h:2.6,steps:1});d.hall([[-19.5,-40],[-19.5,-28]],2,{h:2.5});
  // ---- a street. It has lamps and lawns and a ceiling
  const Sx=-56,Sz=31;d.hall([[-40,27],[-40,30]],3,{h:2.5});d.ramp(-40,29.5,2,7,3,0,-2.8,{h:3.2});d.room(Sx,Sz+5,58,21,{y:-2.8,h:10.4,s:4});d.floor(Sx,Sz+7,58,6,-2.8,3);d.ramp(-40,29.5,2,7,3,0,-2.8,{h:3.2});
  for(const [x,n] of [[-46,'housegreen'],[-27.5,'houseblue'],[-9,'housefence']])if(has(n)){const [a,c]=d.p(x,Sz+20.2);b.at(a,-2.82,c,d.a(Math.PI));b.prop(n);b.end()}
  for(const x of [-50,-34,-18,-4])d.piece(x,-2.8,Sz+6,0,b=>P.streetlamp(b,r));for(const [x,s] of [[-36,1],[-14,-1]])d.piece(x,-2.8,Sz+(s>0?8.6:11.4),Math.PI/2*s,b=>P.car(b,r));d.panels({x:Sx,z:Sz+5,w:58,d:21},{step:7,size:[1.2,1.2],i:2.1,R:17,skip:.1});for(let i=0;i<58;i+=6)d.box('plastic',Sx+i+2,-2.794,Sz+10,2.4,.012,.14,{nc:2,c:0xc8c4b8});
  // ---- the pool rooms: tiles, warm light and a hand of water
  d.ramp(28,6,0,5,2.2,-.8,-2.6,{h:2.8,s:2});const Q=d.room(33,-6,24,26,{y:-2.6,h:4.2,s:2});steps(d,36,-3,18,15,5,-.42,-2.6);for(const [x,z] of [[41,13],[49,13],[36,16],[54,3]])d.box('pooltile',x,-.5,z,1.2,4.2,1.2,{skip:['+y','-y']});d.panels(Q,{step:6,size:[2.2,.5],c:0xe8fff8,i:1.7,R:11,dead:.05});d.hall([[45,19],[45,28]],2,{y:-2.6,h:2.3,s:2});
  d.room(34,27,22,14,{y:-2.6,h:2.5,s:2});for(let i=0;i<5;i++)d.part(36+i*4,27,36+i*4,41,-2.6,2.5,{m:'pooltile',gaps:[[r.range(1,11),0,2],].map(([a])=>[a,a+1.4,2.0])});d.panels({x:34,z:27,w:22,d:14},{step:4.4,size:[1.2,.3],c:0xe8fff8,i:1.2,R:8});d.ramp(36,41,2,8,2,-2.6,0,{h:2.6,steps:1});d.hall([[36,49],[36,53],[6,53]],2,{h:2.3});
  // ---- chairs, and a door for somebody much smaller
  const C=d.room(4,24,22,18,{h:3.4});d.hall([[10,20],[10,24]],2,{h:2.3,y:-.4});d.floor(4,24,22,18,0);d.floor(9,28,9,8,-3.2);d.ramp(13.5,35.9,3,7.9,1.6,0,-3.2,{h:3.3});for(let i=0;i<22;i++)loose(d,r.pick(['chair','woodchair','chair','stool']),r.range(9.8,12.2)+(r()<.5?4.6:0),-3.2+r.range(0,.9),r.range(28.8,35),r()*6,r.range(-1.6,1.6),r.range(-1,1));d.panels(C,{step:5,R:9});
  d.ramp(22,38,0,4,2,0,2.1,{h:3});duct(d,[[26.5,38.5],[30.5,38.5],[30.5,44.5]],2.1);d.room(28,44,5,5,{y:2.1,h:2.3});d.panels({x:28,z:44,w:5,d:5},{step:5,c:0xffd9a0,i:.9});
  {const [a,c]=d.p(25.96,38.5);b.at(a,2.1,c,d.a(-Math.PI/2));b.box('panelpaint',0,.99,.02,1.2,.08,.1,{nc:2});for(const s of [-1,1])b.box('panelpaint',s*.6,.48,.03,.08,.96,.1,{nc:2});b.at(.58,.47,.1,2.7);b.box('panelpaint',-.5,0,0,1,.92,.04,{c:0xe8dcb0});for(const y of [-.26,0,.26])b.ball('steel',-.9,y,.05,.03,{nc:2,c:0xc0a050});b.end();b.end()}
  // ---- ways for people on their hands and knees
  d.ramp(-4,8.5,0,2,1,0,-.8,{h:.95,s:5});d.ramp(24.5,-18,2,8,1,0,-.8,{h:.95,s:5});duct(d,[[5.5,-15.5],[5.5,-34.5],[12.5,-34.5]],0);duct(d,[[27.5,20.5],[27.5,32.5]],-1.6,2);d.ramp(27.5,20,2,4,1,-.8,-1.6,{h:.95,s:2});d.ramp(27.5,28,2,4,1,-1.6,-2.6,{h:.95,s:2});duct(d,[[27.5,32.5],[34.5,32.5]],-2.6,2);duct(d,[[-31.5,-24.5],[-31.5,-20.5]],0);d.hall([[-4,38],[4,38]],2,{h:2.3});d.hall([[-4,24],[-4,39]],2,{h:2.3});d.hall([[3,52],[6,52]],2,{h:2.3});d.ramp(2,52,1,1.0,2,0,-.35,{h:2.3});
  // rooms at the far side, so that there is always something behind the next wall
  for(const [x,z,w,l,y] of [[-9,-44,12,14,.0],[6,43,18,9,0],[-30,-45,9,12,0]]){d.room(x,z,w,l,{y,h:H,keep:1});d.panels({x,z,w,d:l},lo)}d.hall([[-31,-40],[-22,-40]],2,{h:2.3});d.hall([[15,41],[15,44]],2,{h:2.3});
  d.build();d.extraSpots?.();b.prize=[[...d.p(30.5,46.5),2.1]].map(q=>[q[0],q[2],q[1]]);return d}
