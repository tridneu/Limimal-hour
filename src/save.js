// Your progress lives on this device only. It is encrypted with a key the browser will not hand out, kept in two places,
// and numbered, so editing it or swapping in an old copy just brings the last good one back. Health is never saved.
import {DONE} from './hubdef.js';
const DB='liminal-hour',LS='lh_save';
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=(db,m,f)=>new Promise((ok,no)=>{const t=db.transaction('s',m),r=f(t.objectStore('s'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)});
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder(),dec=new TextDecoder(),AD=enc.encode('lh2');
export const fresh=()=>({v:2,n:0,id:hex(24),name:'',color:'#e0b92e',top:0,tok:'',tokTop:0,own:'',seen:[],times:{},set:{turn:'snap',music:.8,sfx:1,voice:1,vig:1,muted:false,copy:0,hard:0,still:0,gore:1}});
const num=(x,a,b,d)=>Number.isFinite(x)?Math.max(a,Math.min(b,x)):d;
function valid(o){const f=fresh();if(!o||o.v!==2||typeof o.id!=='string'||o.id.length!==48)return null;return{...f,...o,n:num(o.n,0,1e12,0),top:Math.floor(num(o.top,0,DONE,0)),tokTop:Math.floor(num(o.tokTop,0,DONE,0)),own:typeof o.own==='string'?o.own.slice(0,400):'',name:String(o.name||'').slice(0,16),color:/^#[0-9a-f]{6}$/i.test(o.color)?o.color:f.color,seen:Array.isArray(o.seen)?o.seen.filter(Number.isInteger).slice(0,DONE):[],set:{...f.set,...o.set}}}
export class Save{
  async init(){this.d=fresh();try{this.db=await open();let k=await tx(this.db,'readonly',s=>s.get('key'));if(!k){k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await tx(this.db,'readwrite',s=>s.put(k,'key'))}this.key=k;const a=await this.read(localStorage.getItem(LS)),b=await this.read(await tx(this.db,'readonly',s=>s.get('copy')));const best=!a?b:!b?a:a.n>=b.n?a:b;this.restored=!!best&&!!localStorage.getItem(LS)&&best!==a;if(best)this.d=best;else{try{const o=JSON.parse(localStorage.getItem('bk_me')||'{}');if(o.name)this.d.name=String(o.name).slice(0,16)}catch{}}navigator.storage?.persist?.().catch(()=>{});await this.put()}catch(e){console.warn('saving is unavailable in this browser mode',e);this.broken=true}return this.d}
  async read(s){if(!s||!this.key)return null;try{const u=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return valid(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12),additionalData:AD},this.key,u.slice(12)))))}catch{return null}}
  put(){return this.q=(this.q||Promise.resolve()).then(async()=>{if(this.broken||!this.key)return;this.d.n++;const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AD},this.key,enc.encode(JSON.stringify(this.d))));let s='';for(const x of iv)s+=String.fromCharCode(x);for(const x of c)s+=String.fromCharCode(x);s=btoa(s);await tx(this.db,'readwrite',o=>o.put(s,'copy'));localStorage.setItem(LS,s)}).catch(e=>console.warn('save failed',e))}
}
