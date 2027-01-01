// Every price, reward, XP number and drop in the game. The server and the game both read this file; only the server counts with it.
import {RNG} from './util.js';
// ---- loot: what it is worth, how many hands, and where it may lie (e: easy to find, h: hidden, d: dangerous)
export const LOOT={coin:{v:2,n:'loose coins',at:'e'},note:{v:5,n:'a crumpled note',at:'eh'},wallet:{v:15,n:'a wallet',at:'eh'},cash:{v:25,n:'a roll of cash',at:'eh'},watch:{v:40,n:'an old watch',at:'hd'},box:{v:60,n:'a cash box',at:'hd'},gold:{v:100,n:'a gold bar',at:'d'},case:{v:150,n:'a locked briefcase',at:'d',two:1}};
export const KINDS=Object.keys(LOOT),SHARE={e:.5,h:.3,d:.2},lootTotal=n=>50+75*n;
// what lies in a level: the same list for everybody, from the level and its seed. Adds up to exactly the total
export function lootPlan(n,seed){const r=RNG((Math.imul(seed>>>0,2654435761)^n*7919^0x5eed)>>>0),T=lootTotal(n),out=[];let left=T;const give=(k,w)=>{out.push({k,w,v:LOOT[k].v});left-=LOOT[k].v};
  for(const w of ['d','h','e']){let b=w==='e'?left:Math.round(T*SHARE[w]);const K=KINDS.filter(k=>LOOT[k].at.includes(w)).sort((a,c)=>LOOT[c].v-LOOT[a].v);let guard=0;while(b>0&&guard++<80){const can=K.filter(k=>LOOT[k].v<=b&&LOOT[k].v<=left);if(!can.length)break;
      // large things first while there is a lot left, so that a rich level is not five hundred coins
      const big=can.filter(k=>LOOT[k].v>=b/(w==='e'?16:5)),k=(big.length?big:can)[Math.floor(r()*(big.length||can.length))];if(w==='e'&&b-LOOT[k].v===1||w==='e'&&b-LOOT[k].v===3){const o=can.find(q=>![1,3].includes(b-LOOT[q].v));if(!o)break;give(o,w);b-=LOOT[o].v;continue}give(k,w);b-=LOOT[k].v}}
  // whatever a pocket of danger could not use up lies about as small change
  let g=0;while(left>1&&g++<40){const k=left>=LOOT.cash.v+2?'cash':left>=LOOT.wallet.v+2?'wallet':left>=7||left===5?'note':'coin';give(k,left>12?'h':'e')}return out}
// ---- rewards
export const PAY={escape:n=>n?50*n:25,first:100,team:.2,clean:.2,bag:25,revive:25,reviveMax:3,hard:2,caughtKeep:.5,again:[[5,1],[10,.5],[1e9,.25]],levelUp:50,late:1};
export const XP={escape:n=>100+20*n,loot:.5,caught:.25,need:l=>200+50*l,max:50};
export const HOLD=5*6e4,WAIT=25,IDLE={path:18,share:.3},REFUND=10*6e4;
// a name for every fifth level, shown under the player's name
export const TITLES=[[5,'Lost'],[10,'Tile Counter'],[15,'Night Shift'],[20,'Corridor Regular'],[25,'Door Checker'],[30,'Light Keeper'],[35,'Seen It Twice'],[40,'Map in the Head'],[45,'Nearly Out'],[50,'Part of the Building']];
// ---- challenges. key: what is counted; n: how many; team: cannot be done alone; max: the best single match counts
export const DAILY=[['esc',2,60,'Escape 2 levels'],['wallet',3,60,'Find 3 wallets'],['case',1,80,'Open a briefcase'],['dark',60,70,'Escape after 60 seconds without your flashlight',{max:1}],['clean',1,80,'Escape a level without being caught'],['cash',4,60,'Find 4 rolls of cash'],['watch',1,60,'Find an old watch'],['money',150,70,'Find loot worth 150'],['esc3',1,80,'Escape level 3 or deeper'],['coin',5,50,'Find loose coins 5 times'],['bag',1,100,'Carry out a teammate’s bag',{team:1}],['full',1,80,'Escape with the whole team',{team:1}]];
export const WEEKLY=[['esc',12,350,'Escape 12 levels'],['money',1500,400,'Find loot worth 1,500'],['clean',5,450,'Escape 5 levels without being caught'],['case',4,400,'Open 4 briefcases'],['esc6',4,400,'Escape level 6 or deeper 4 times'],['gold',5,350,'Find 5 gold bars'],['days',4,300,'Play on 4 different days'],['hardesc',1,500,'Escape any level on Hard'],['full',5,450,'Escape 5 levels with the whole team',{team:1}]];
// ---- cosmetics: [name, slot, rarity, colours, how to unlock when it is never sold]
export const PRICE={common:250,rare:1000,epic:3000,legendary:8000},COLOUR=100,NEED={common:1,rare:3,epic:6,legendary:10},SLOTS=['head','ears','face','mouth','back','above','chest'];
export const ITEMS={
tongue:{n:'Floppy Tongue',s:'mouth',r:'common',c:['Pink','Blue','Purple','Green']},ears:{n:'Flappy Dog Ears',s:'ears',r:'common',c:['Brown','Black','White','Golden','Spotted']},eyes:{n:'Googly Eyes',s:'face',r:'common',c:['White']},plunger:{n:'Toilet Plunger',s:'head',r:'common',c:['Red']},umbrella:{n:'Tiny Umbrella Hat',s:'head',r:'common',c:['Red and White','Rainbow','Blue and Yellow','Black and Green']},
toaster:{n:'Toaster Head',s:'head',r:'rare',c:['Chrome']},chicken:{n:'Rubber Chicken Hat',s:'head',r:'rare',c:['Yellow']},lamp:{n:'Lampshade',s:'head',r:'rare',c:['Cream']},cat:{n:'Sitting Cat',s:'head',r:'rare',c:['Ginger','Silver','Black','Cream']},
fish:{n:'Fishbowl Helmet',s:'head',r:'epic',c:['Glass']},candle:{n:'Melting Candle',s:'head',r:'epic',c:['Ivory']},face2:{n:'Second Face',s:'back',r:'epic',c:['Pale']},
tv:{n:'TV Head',s:'head',r:'legendary',c:['Walnut']},jar:{n:'Jar of Eyeballs',s:'head',r:'legendary',c:['Cloudy']},
halo:{n:'Exit Sign Halo',s:'above',r:'unlock',c:['Green'],u:['out10',1,'Escape level 10']},mask:{n:'Mimic Mask',s:'face',r:'unlock',c:['Cracked'],u:['mimic',25,'Escape 25 matches in which the mimic hunted you']},helmet:{n:'Cracked Gold Helmet',s:'head',r:'unlock',c:['Gold'],u:['cleanAll',11,'Escape every level from 0 to 10 without being caught']},badge:{n:'Glitching Beta Badge',s:'chest',r:'unlock',c:['Hologram'],u:['beta',1,'Redeem a beta code. Gone for ever after the beta']},
// only for Hard
lantern:{n:'Survivor’s Lantern',s:'above',r:'unlock',c:['Amber'],u:['hard',1,'Escape any level on Hard']},crown:{n:'Crown of the Last Door',s:'head',r:'unlock',c:['Black Iron'],u:['hard10',1,'Escape level 10 on Hard']}};
export const price=i=>PRICE[ITEMS[i]?.r]||0,level=x=>{let l=1;while(l<XP.max&&x>=XP.need(l)){x-=XP.need(l);l++}return{l,x:Math.floor(x),need:l<XP.max?XP.need(l):0}};
export const title=l=>TITLES.reduce((a,[n,t])=>l>=n?t:a,'');
// the day and the week something belongs to (in world time), so that everybody's challenges change at the same moment
export const dayOf=t=>Math.floor(t/864e5),weekOf=t=>Math.floor((t/864e5+3)/7);
export function challenges(uid,day,week,sw=0){const h=s=>{let a=2166136261;for(const c of s)a=Math.imul(a^c.charCodeAt(0),16777619);return a>>>0},pick=(L,r)=>{const A=L.map((x,i)=>i),o=[];let team=0;while(o.length<3){const i=A.splice(Math.floor(r()*A.length),1)[0];if(L[i][4]?.team&&team++)continue;o.push(i)}return o};return{d:pick(DAILY,RNG(h(uid+':d'+day)+sw)),w:pick(WEEKLY,RNG(h(uid+':w'+week)))}}
