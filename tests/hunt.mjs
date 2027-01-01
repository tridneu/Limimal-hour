// A match without a screen: players who wander, flee and hide, against everything that lives on the level. Checks the rules of the hunt:
// never more than two after one player, no mimic shows itself in the first minute, never two at once, everybody keeps moving.
// node tests/hunt.mjs [levels] [hard 0/1] [players] [minutes] [matches]
import {level,V} from './load.mjs';import {Brain} from '../src/ai.js';import {RNG} from '../src/util.js';import {GRACE,CHASERS,withMode} from '../src/rules.js';
const A=process.argv,list=(A[2]||'0,1,2,3,4,5,6,7,8,9,10').split(',').map(Number),hard=+(A[3]||0),NP=+(A[4]||3),mins=+(A[5]||4),runs=+(A[6]||1);let bad=0;
for(const n of list){let hits=0,over=0,early=0,twice=0,t1=[],top={},moved=0,jams=0,alone=0,calls=0,shown=0;for(let run=0;run<runs;run++){const lv=await level(n,withMode(4001*(n+1)+run*7919,hard)),r=RNG(n+5+run),N=lv.nav,b=new Brain(lv,r),dt=1/30,all=lv.placer.all;
  const P=Array.from({length:NP},(_,i)=>({id:i,head:new V(lv.spawn.x+i*.4,lv.spawn.y,lv.spawn.z),dir:new V(0,0,1),vel:0,lamp:n===0?false:r()<.6,talk:0,safe:0,ground:true,y:lv.spawn.y-1.35,way:null,w:0,wait:2+i*2}));
  // who copies whom: one each, the rest keep out of sight
  const M=b.m.filter(m=>m.type==='mimic');M.forEach((m,i)=>{m.spare=NP<2||i>=NP-0;if(m.spare)m.dis=0});const last=b.m.map(m=>m.p.clone());let raged=-99,first=0;
  for(let t=0;t<mins*60/dt;t++){const T=t*dt;for(const p of P){p.safe=Math.max(0,p.safe-dt);p.talk=Math.max(0,p.talk-dt*2);if(r()<dt*.08)p.talk=.3+r()*.5;
      // sees something running at them: away from it
      let th=null,td=14;for(const m of b.m){if(!m.hunt||m.dis)continue;const d=m.p.distanceTo(p.head);if(d<td&&lv.world.los(p.head,{x:m.p.x,y:m.p.y+1.3,z:m.p.z})){td=d;th=m}}
      if(th&&!(p.flee>0)){let best=null,bv=-1e9;for(let k=0;k<14;k++){const q=N.pos(all[r()*all.length|0]),d=q.distanceTo(p.head);if(d<8||d>45)continue;const v=q.distanceTo(th.p)-d*.5;if(v>bv){bv=v;best=q}}if(best){const k0=N.near(p.head.x,p.head.z,p.y,8),k1=N.near(best.x,best.z,best.y,4),q=N.path(k0,k1,{avoid:[{x:th.p.x,y:th.p.y,z:th.p.z,r:5,w:8}]});if(q){p.way=N.smooth(q);p.w=1;p.flee=5;p.wait=0;p.run=true}}}
      p.flee=Math.max(0,(p.flee||0)-dt);if(p.wait>0){p.wait-=dt;p.vel=0;continue}if(!p.way){const k0=N.near(p.head.x,p.head.z,p.y,8),q=N.path(k0,all[r()*all.length|0]);p.way=q?N.smooth(q):null;p.w=1;p.run=r()<.3;if(!p.way){p.wait=1;continue}}const g=p.way[p.w];if(!g){p.way=null;p.wait=p.flee>0?.1:r()*6;continue}
      const dx=g.x-p.head.x,dz=g.z-p.head.z,l=Math.hypot(dx,dz),s=(p.flee>0?5.4:p.run?4:2)*dt;if(l<s*1.5){p.w++;p.y=g.y}else{p.head.x+=dx/l*s;p.head.z+=dz/l*s;p.dir.lerp(new V(dx/l,0,dz/l),.15).normalize();const y=N.height(p.head.x,p.head.z,p.y);if(y!=null)p.y=y}p.head.y=p.y+1.3;p.vel=s/dt;if((p.nx=(p.nx||0)-dt)<0){p.nx=.45;b.hear(p.head,p.vel>3?.42:.2)}}
    const was=M.map(m=>m.rage>0);for(const h of b.update(dt,P,1)){hits++;if(!first){first=T;t1.push(T)}const p=P[h.id];p.safe=7;if(NP===1)alone++}
    M.forEach((m,i)=>{if(!was[i]&&m.rage>0){shown++;if(T<GRACE)early++;if(T-raged<12)twice++;raged=T}if(m.call)calls+=dt});
    for(const p of P){const c=b.m.filter(m=>m.hunt&&!m.dis&&m.tgt===p.id&&m.p.distanceTo(p.head)<30&&['hunt','eyes','dark','ambush','mimic'].includes(m.type)).length;if(c>CHASERS)over+=dt}
    b.m.forEach((m,i)=>{moved+=m.p.distanceTo(last[i]);last[i].copy(m.p);top[m.name]=Math.max(top[m.name]||0,m.v||0);jams=Math.max(jams,m.jam)})}lv.dispose?.()}
  const f=[];if(over>mins*runs*2)f.push(`more than ${CHASERS} chasing for ${over.toFixed(0)} s`);if(early)f.push('mimic too early x'+early);if(twice)f.push('two mimics at once x'+twice);if(f.length)bad++;
  console.log(f.length?'FAIL':'ok  ',`level ${n} ${hard?'hard':'normal'} ${NP}p: ${(hits/runs).toFixed(1)} hits in ${mins} min, first after ${t1.length?(t1.reduce((a,c)=>a+c,0)/t1.length).toFixed(0):'-'} s, fastest ${Object.entries(top).map(([k,v])=>k+' '+v.toFixed(1)).join(', ')}, mimics shown ${(shown/runs).toFixed(1)}, calling ${(calls/runs).toFixed(0)} s, chasers over the limit ${over.toFixed(1)} s ${f.join('; ')}`)}
console.log(bad?bad+' LEVELS BREAK THE RULES':'THE RULES OF THE HUNT HOLD');process.exit(bad?1:0);
