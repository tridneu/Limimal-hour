// Measures every object: how far is what you touch from what you see? node tests/hitboxes.mjs [-v] [names]
// Two questions for each, in centimetres: from the visible surface to the solid one ("soft": your hand sinks in or never meets it),
// and from the solid surface to the visible one ("air": you touch something that is not there). Limits: 1 cm up to 60 cm in size,
// 2 cm above. A share of 2% of the surface may be over, which is what sharp inner corners and stray slivers come to.
import {audit2,jobs} from './shapes.mjs';
const V=process.argv.includes('-v'),want=process.argv.slice(2).filter(a=>a!=='-v');let bad=[],n=0;
for(const [k,f] of await jobs()){if(want.length&&!want.some(w=>k===w||k.startsWith(w+':')||k.endsWith(':'+w)))continue;n++;let o;try{o=audit2(f)}catch(e){console.log(k,'ERR',e.message);bad.push(k);continue}if(o.none)continue;const B=o.soft>.02||o.air>.02;if(B)bad.push(k);if(B||V||want.length)console.log((B?'OVER ':'ok   ')+k.padEnd(22),`size ${o.size.toFixed(2)} m, limit ${(o.lim*100).toFixed(0)} cm | soft ${(o.soft*100).toFixed(1)}% over, 98th ${(o.s98*100).toFixed(1)} cm, worst ${(o.smax*100).toFixed(1)} | air ${(o.air*100).toFixed(1)}% over, 98th ${(o.a98*100).toFixed(1)} cm, worst ${(o.amax*100).toFixed(1)}`)}
console.log(bad.length?`${bad.length} of ${n} objects outside the limits`:`ALL ${n} OBJECTS WITHIN THE LIMITS`);process.exit(bad.length?1:0);
