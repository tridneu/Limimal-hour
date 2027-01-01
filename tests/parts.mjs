// Every object on its own, standing on a floor, against a wall, under a ceiling: does it touch what it stands on, and do its parts hold together?
// node tests/parts.mjs [names]
import {jobs} from './shapes.mjs';import {build} from './shapes.mjs';import {islands} from './touch.mjs';
const want=process.argv.slice(2);let bad=0,n=0;
for(const [k,f] of await jobs()){if(want.length&&!want.some(w=>k===w||k.endsWith(':'+w)))continue;n++;let b;try{b=build(f).b}catch(e){console.log(k,'ERR',e.message);continue}const w=b.w;if(!w.p.length)continue;
  const wall=!/^(scan|P):/.test(k)&&k[0]==='W'||/^(O|X):/.test(k)&&0;const L=islands(w,(p)=>p[1]<.02||p[1]>3-.02||p[2]<.02&&(k[0]==='W'||k[0]==='P'&&p[2]>-.03||k.startsWith('scan:'))||k.startsWith('scan:')&&0);if(k.startsWith('scan:'))continue;
  if(L.length){bad++;console.log(k.padEnd(20),L.length,'loose:',L.slice(0,4).map(g=>`${g.n.slice(0,2).join('+')} at ${g.lo.map(v=>v.toFixed(2)).join()} size ${g.size.toFixed(2)} gap ${g.gap.toFixed(3)}`).join(' | '))}}
console.log(bad,'of',n,'objects have loose parts');
