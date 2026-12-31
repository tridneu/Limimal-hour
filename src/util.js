export const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function RNG(seed){let s=(seed^0x9e3779b9)>>>0;const r=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  r.range=(a,b)=>a+(b-a)*r();r.int=(a,b)=>a+Math.floor(r()*(b-a+1));r.pick=a=>a[Math.floor(r()*a.length)];r.chance=p=>r()<p;r.shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};return r}
export function hash(str){let h=2166136261;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);return h>>>0}
const h2=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,69069)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function vnoise(x,y,s=0){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(h2(i,j,s),h2(i+1,j,s),u),lerp(h2(i,j+1,s),h2(i+1,j+1,s),u),v)}
export function fbm(x,y,s=0,o=4){let a=.5,r=0,n=0;for(let k=0;k<o;k++){r+=a*vnoise(x,y,s+k*17);n+=a;x*=2.03;y*=2.03;a*=.5}return r/n}
export const hex=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255].map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
