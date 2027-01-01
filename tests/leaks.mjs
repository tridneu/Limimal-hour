// Is there any place where somebody can fall or slip out of the map? Every quarter of a metre of every floor, wall and ceiling is
// felt with rays from inside: whatever goes through is a hole. Pits without a floor are meant to be there and are only counted.
//   node tests/leaks.mjs [levels] [layouts]
import {level} from './load.mjs';
const list=process.argv[2]?process.argv[2].split(',').map(Number):[0,1,2,3,4,5,6],seeds=+(process.argv[3]||8);let bad=0;
for(const n of list)for(let s=1;s<=seeds;s++){const lv=await level(n,s*7919),d=lv.dig,w=lv.world;if(!d){lv.dispose();continue}const N=d.N,H=new Map(),note=(k,x,y,z)=>{const [u,v]=d.inv(x,z),q=k+' '+[u,v].map(t=>Math.round(t/2)*2).join();if(!H.has(q))H.set(q,[0,`${u.toFixed(2)},${y.toFixed(2)},${v.toFixed(2)}`]);H.get(q)[0]++};let pits=0,rays=0;
  const inside=(x,z,m=0)=>{const k=d.k(x,z);return k>=0&&!d.solid[k]};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;if(d.solid[k])continue;if(d.fl[k]===2||d.hole[k]){pits++}
    for(let a=0;a<4;a++)for(let e=0;e<4;e++){const x=d.o+(i+(a+.5)/4)*d.S,z=d.o+(j+(e+.5)/4)*d.S,top=d.c[k];
      // down: the slope or the floor has to stop it
      if(d.fl[k]!==2&&!d.hole[k]){let from=null;for(let y=top-.12;y>d.f[k]+.08;y-=.2)if(w.closest(x,y,z).d>.05){from=y;break}if(from==null)continue;rays++;let t=w.cast(x,from,z,0,-1,0,from-d.f[k]+.5,.02);/* make sure: is there nothing solid at all between here and below the floor? */if(t<0)for(let y=from;y>d.f[k]-.38;y-=.04)if(w.closest(x,y,z).d<.02){t=1;break}if(t<0)note('FLOOR',x,d.f[k],z)}
      // and below a slope there has to be rock, not a hollow without a floor
      if(d.fl[k]===1){rays++;let y=d.f[k]-.1;if(w.closest(x,y,z).d>.02)note('UNDER-A-SLOPE',x,y,z)}
      // up
      const y0=Math.max(d.f[k]+.3,top-1.4);if(w.closest(x,y0,z).d<.05)continue;rays++;const u=w.cast(x,y0,z,0,1,0,top-y0+.6,.02);if(u<0&&!(d.sets[d.id[k]]?.c===null))note('CEILING',x,top,z)}
    // sideways, at every height, through the edge of this square into the rock
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=(i+dx<0||j+dz<0||i+dx>=N||j+dz>=N)?-1:(j+dz)*N+i+dx,F=d.fl[k]===2?Math.max(d.f[k],-9):d.f[k];
      for(let a=0;a<4;a++){const o=(a+.5)/4-.5,x=d.x(i)+dz*o+dx*.25,z=d.x(j)+dx*o+dz*.25;for(let y=F+.12;y<d.c[k]-.05;y+=.24){/* is there rock on the other side at this height? */const rock=q<0||d.solid[q]||y<(d.fl[q]===1?d.f[q]-.4:d.f[q]-.05)||y>d.c[q]+.05;if(!rock)continue;rays++;if(w.closest(x,y,z).d<.02)continue;const t=w.cast(x,y,z,dx,0,dz,.75,.02);if(t<0)note('WALL',x,y,z)}}}}
  const L=[...H.entries()].sort((a,b)=>b[1][0]-a[1][0]);if(L.length)bad++;console.log(L.length?'FAIL':'ok  ',`level ${n} layout ${s}: ${rays} rays, ${L.length} places leak, ${pits} squares of pit`);for(const [k,[c,p]] of L.slice(0,+(process.env.ALL||14)))console.log('       ',k.split(' ')[0],'x'+c,'at',p);lv.dispose()}
console.log(bad?bad+' LAYOUTS LEAK':'NOBODY CAN FALL OUT OF THE MAP');process.exit(bad?1:0);
