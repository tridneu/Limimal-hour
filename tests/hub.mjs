// Everybody arrives inside the break room: a roof overhead, the door in sight of the middle, whatever the seed. node tests/hub.mjs
import {level} from './load.mjs';let bad=0;
for(let s=1;s<60;s+=7){const lv=await level(-1,s*977),p=lv.spawn,w=lv.world,up=w.cast(p.x,p.y,p.z,0,1,0,8,.1),ok=Math.abs(p.x)<6.5&&Math.abs(p.z)<5&&up>0&&up<2;if(!ok){bad++;console.log('FAIL seed',s*977,p.toArray())}lv.dispose?.()}
console.log(bad?'SOMEBODY ARRIVES OUTSIDE':'EVERYBODY ARRIVES INSIDE THE BREAK ROOM');process.exit(bad?1:0);
