// Leaving out what stands behind walls must never leave out anything that can be seen: from many places, in every direction, whatever a ray
// meets has to be marked as seen. Also says how much of each map is left.  node tests/sight.mjs [levels]
import {level,V} from './load.mjs';import {Sight} from '../src/sight.js';import {withMode} from '../src/rules.js';import {RNG} from '../src/util.js';
let bad=0;for(const n of (process.argv[2]||'0,1,2,3,4,5,6,8').split(',').map(Number)){const lv=await level(n,withMode(991*7+n,0)),S=new Sight(lv),r=RNG(n+9),N=lv.nav,A=lv.placer.all,w=lv.world;let miss=0,all=0,ms=0,sum=0,tot=0,worst='';if(!S.solid){console.log('  FAIL level',n,'has no map');bad++;continue}
  for(const s of S.solid)if(!s)tot++;
  for(let i=0;i<150;i++){const q=N.pos(A[r()*A.length|0],new V()),t=performance.now();S.update(q.x,q.z,160,true);ms+=performance.now()-t;if(!S.on){bad++;continue}let c=0;for(let k=0;k<S.cell.length;k++)if(S.cell[k]&&!S.solid[k])c++;sum+=c/tot;
    for(let e=0;e<4;e++){/* the head has moved on a little since */const x=q.x+(r()-.5)*.6,z=q.z+(r()-.5)*.6,y=q.y+.5+r()*1.4;if(w.closest(x,y,z).d<.12||lv.home&&!lv.home(x,y+.1,z))continue;for(let j=0;j<250;j++){const a=r()*6.283,b=(r()-.5)*1.2,dx=Math.cos(a)*Math.cos(b),dy=Math.sin(b),dz=Math.sin(a)*Math.cos(b),d=w.cast(x,y,z,dx,dy,dz,120,.01);if(d<0)continue;all++;if(!S.at(x+dx*d,z+dz*d,.06)){miss++;worst=[x,y,z,x+dx*d,y+dy*d,z+dz*d].map(v=>v.toFixed(1)).join()}}}}
  const ok=miss===0;if(!ok)bad++;console.log(ok?'  ok  ':'  FAIL','level',n,`${miss} of ${all} things in view would have been missing ${worst};`,`${(sum/150*100).toFixed(0)}% of the map is drawn on average, ${(ms/150).toFixed(1)} ms`);lv.dispose?.()}
console.log(bad?'FAILED':'NOTHING IN VIEW IS LEFT OUT');process.exit(bad?1:0);
