// Tries to get a skin-stealer stuck: drops it in corners, against walls, off the map and in doorways somebody else stands in,
// gives it players on ledges it cannot reach, and times the longest it ever stands still while it wants to move.
// node tests/stuck.mjs [levels] [layouts] [minutes]
import {level,V} from './load.mjs';import {Brain} from '../src/ai.js';import {RNG} from '../src/util.js';
const list=process.argv[2]?process.argv[2].split(',').map(Number):Array.from({length:11},(_,i)=>i),seeds=+(process.argv[3]||3),mins=+(process.argv[4]||2);let bad=0;
for(const n of list)for(let s=1;s<=seeds;s++){const lv=await level(n,s*104729+n),N=lv.nav,r=RNG(s*17+n),b=new Brain(lv,r),dt=1/40,ok=[];for(let k=0;k<N.y.length;k++)if(N.ok(k))ok.push(k);const edge=ok.filter(k=>N.c[k]<.34),M=['skinstealer',[1.5,4.3],'mimic'];
  b.m=[0,1,2].map(i=>b.born(i,N.pos(ok[r()*ok.length|0],new V()),M));b.m.forEach(m=>m.rest=0);
  const P=[0,1].map(i=>({id:i,head:new V(),dir:new V(0,0,1),vel:0,lamp:true,talk:0,safe:0,ground:true})),place=p=>{const q=N.pos(ok[r()*ok.length|0],new V());p.head.set(q.x,q.y+(r()<.25?2.2:.7),q.z);p.vel=0};P.forEach(place);
  let worst=0,where='',drops=0,frees=0,walked=0,off=0,rate=0,spin=0;const S=b.m.map(m=>({p:m.p.clone(),t:0,L:m.p.clone(),y:m.yaw}));
  for(let t=0;t<mins*60/dt;t++){if(r()<dt*.12)place(P[r()*2|0]);P.forEach(p=>p.safe=Math.max(0,p.safe-dt));
    // the nasty part
    if(r()<dt*.25){const i=r()*3|0,m=b.m[i],c=r();drops++;if(c<.5&&edge.length)m.p.copy(N.pos(edge[r()*edge.length|0],new V()));else if(c<.7)m.p.add(new V((r()-.5)*1.4,(r()-.5)*.8,(r()-.5)*1.4));else if(c<.75)m.p.x=NaN;else if(c<.9){const o=b.m[(i+1)%3];o.p.copy(m.p).add(new V(.3,0,.1));o.rest=6}else{m.dis=0;m.rage=12;m.st='chase';m.tgt=0;m.mem=9;(m.ls??=new V()).copy(P[0].head)}m.way=null;if(isFinite(m.p.x)){S[i].p.copy(m.p);S[i].L.copy(m.p)}S[i].t=-.6}
    const had=b.m.map(m=>m.p.clone());for(const h of b.update(dt,P,1))P[h.id].safe=6;
    b.m.forEach((m,i)=>{const q=S[i],d=Math.hypot(m.p.x-q.L.x,m.p.z-q.L.z);if(d<1)walked+=d||0;q.L.copy(m.p);const k=N.idx(m.p.x,m.p.z,m.p.y);q.o=N.ok(k)&&Math.abs(N.y[k]-m.p.y)<1?0:(q.o||0)+dt;if(q.o>2.6)off++;if(!isFinite(m.p.x))off++;
      q.w=m.wants?0:(q.w||0)+dt;if(Math.hypot(m.p.x-q.p.x,m.p.z-q.p.z)>.35||q.w>.5||m.rest>0){q.p.copy(m.p);q.t=Math.min(0,q.t)||0;if(q.t<0)q.t+=dt}else{q.t+=dt;if(q.t>worst){worst=q.t;where=`${m.p.x.toFixed(1)},${m.p.y.toFixed(1)},${m.p.z.toFixed(1)} ${m.dis?(m.lure?'lure':'friend'):m.st} jam ${m.jam}`}}})}
  frees=b.m.reduce((a,m)=>a+(m.jams||0),0);const fail=worst>4||off>0;if(fail)bad++;console.log(fail?'FAIL':'ok  ',`level ${n} layout ${s}: ${drops} nasty drops, ${walked.toFixed(0)} m walked, had to free itself ${frees} times, longest stop ${worst.toFixed(1)} s ${worst>2?where:''}, off the map ${off}`);lv.dispose?.()}
console.log(bad?bad+' LAYOUTS WHERE IT GOT STUCK':'IT NEVER STAYED STUCK');process.exit(bad?1:0);
