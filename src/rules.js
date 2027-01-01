// Every number that decides how hard the game is, for Normal and Hard, in one place.
// The mode of a match is the last bit of its seed: everybody who knows the map knows the mode, and nobody can change it half way.
export const isHard=seed=>(seed&1)===1,withMode=(seed,hard)=>((seed&~1)|(hard?1:0))>>>0;
const CHANCES=[[4,2,8,3,9,3,2,2,3,4,5],[2,1,6,2,8,2,1,1,2,3,3],[0,0,4,1,5,1,0,0,1,2,1],[0,0,0,0,0,0,0,0,0,0,0]];
export const MODES={
  normal:{name:'NORMAL',mimics:[0,1,1,1,1,1,1,1,1,1,1],others:1, // Level 0 is quiet: no mimic there. one of each, never more
    notice:1,      // how far away monsters notice you
    search:1,      // how long they keep looking
    presence:1,    // extra speed of the Unknown Presences
    speed:1,       // extra speed of everything else, but never past TOP (what is faster already only gets a twentieth)
    quick:1,       // how sharply they turn and how fast they get going
    even:1,        // extra speed of those that are marked even below
    rest:1.5,      // how long they leave you alone after a catch or a long chase, times `rest` below
    leap:0,        // seconds between the leaps a mimic makes once it is close (0: never)
    wind:.42,lunge:1.12, // how long a mimic's arm is on its way, and how much faster it moves meanwhile
    mimicTemper:1, // how quickly a mimic dares to show itself. On Hard also eager: more of that on the levels where little else lives, and pack: how many may have shown themselves at once
    hides:1,       // share of the hiding places that exist
    light:1,cutoff:0,reward:1,
    lead:0,        // after this many quiet seconds something is drawn to a player (0: never); near: times this, level by level
    chances:null}, // how often a team may be caught in all before those who are caught stay behind (null: as often as they like)
  hard:{name:'HARD',mimics:[1,1,1,1,1,1,1,1,1,1,1],others:1,notice:1.25,search:1.6,presence:1.25,speed:1.6,quick:1.35,rest:1.9,even:1.1,leap:3.5,wind:.33,lunge:1.4,mimicTemper:2.3,eager:[1,3,1,1.6,1,1,1,3.5,1.8,1,2],pack:[1,2,1,1,1,1,1,2,2,1,2],hides:.55,light:.72,cutoff:1,reward:2,seize:[0,0,0,1,0,0,0,1,1,0,0],lead:16,near:[1,1,1,.5,1,1,1,.4,.4,1,.8],
    // how many times a team may be caught in all, level by level, for one, two, four and eight people. One or two draw everything that hunts there and need
    // longer, so they get more. Set so that about one good team in four gets somebody out (tests/match.mjs plays them through)
    chances:(n,l=0)=>{const T=CHANCES,k=[1,2,4,8],i=n<2?0:n<4?1:2,t=Math.min(1,Math.max(0,(n-k[i])/(k[i+1]-k[i])));return Math.min(18,Math.round(T[i][l]+(T[i+1][l]-T[i][l])*t))}}};
// Hard, on the levels where little else hunts you: a mimic that reaches you has you, there is no first wound. i: which creature, mimics come first
// with a big team (BIG or more) that goes for every level: so many people cover each other too well
export const BIG=6;
export const seizes=(hard,n,i,team=1)=>!!hard&&i<MODES.hard.mimics[n]&&(team>=BIG||!!MODES.hard.seize[n]);
export const mode=h=>h?MODES.hard:MODES.normal;
// walking and running speed of each creature, metres a second. Before 1 January 2027: Unknown Presence 1.1 / 4.5, clump 0 / 4.4
export const SPEED={stalker:[1.5,5.6],nightwalker:[1.54,6.75],faceling:[1.15,3.9],duller:[1.2,5.6],wretch:[.7,5],silhouette:[0,4.2],beast5:[1.55,3.9],hound:[1.6,5.3],aranea:[1.4,5.6],treant:[1,3],stag:[1.9,9.6],worm:[1.6,4.6],smiler:[.8,7],sentinel:[1.5,6],clump:[1.35,6.6],thing7:[2.6,6]};
// how far off everything that lives here sees you, in metres, as long as nothing is in the way
export const FAR=60;
// what lives where besides the mimics: [model, name, behaviour, options, how many in Normal]
// even: already as bad as it gets, Hard only brings more of them. rest: how long it leaves everybody alone after a catch, unless somebody walks right past it
const PRESENCE={range:FAR,stalk:.25,cut:.45,ramp:1,quick:1.6,apart:1,rest:26},CLUMP={range:FAR,fov:-.75,keen:2.4,stalk:0,cut:.2,memory:20,searchFor:30,quick:1.7,ramp:.4,even:1,rest:30};
export const CAST=[
  [['nightwalker','Unknown Presence','gaze',PRESENCE,1]],
  [],
  [['clump','Clump','drop',CLUMP,1]],
  [['wretch','Wretch','listen',{},1]],
  [['duller','Duller','peek',{rest:34,quick:1.5},1]],
  [['beast5','The Beast of Level 5','stalk',{lumber:.85},1]],
  [['smiler','Smiler','grin',{rest:28},1],['sentinel','Nightfall Sentinel','beam',{rest:28,quick:1.4},1]],
  [['thing7','The Thing on Level 7','deep',{},1],['treant','Eldritch Treant','tree',{rest:30},1]],
  [['aranea','Aranea Membri','trap',{rest:28,quick:1.5},1]],
  [['hound','Hound','trail',{rest:28,quick:1.4},2]],
  [['worm','Bumper Crop Worm','burrow',{},1],['stag','Thornskull Stag','charge',{rest:28},1]]];
// how long a mimic takes to change from one of you into itself, in seconds: it stands still all that time
export const CHANGE=1.9;
export const MIMIC=['stalker','Mimic','mimic',{scale:.82}];
// one or two people draw everything that hunts there: they are left alone for longer. On Hard a big team gets less rest
export const few=(n,hard)=>n<2?(hard?1.7:3.6):n<3?(hard?1.3:2.2):n<4?(hard?1.05:1.4):!hard?1:n<5?.8:n<7?.55:.35;
export const TOP=7.6;
export const GRACE=60,      // seconds before any mimic may show itself
  CHASERS=2,                // how many may run after the same player at once
  PUZZLE={levers:5,fuses:5};
// everybody on a level, mimics first
export function cast(n,hard){const M=mode(hard),o=[];if(n<0||!CAST[n])return o;for(let i=0;i<M.mimics[n];i++)o.push(MIMIC);for(const e of CAST[n])for(let i=0;i<e[4]*M.others;i++)o.push(e);return o}
