// MOTION, the build-and-survive mode. Every number that decides how long, how hard and how strong is in this one file.
// The place is inspired by Level 94, "Motion", of the Backrooms Wikidot (CC BY-SA 3.0, see CREDITS.md). Houses, furniture and rules are this game's own.
export const MO=-3; // the number this mode has where levels are numbered
export const M94={
  // ---- time, in seconds
  day:300,night:240,siren:20,dusk:9,end:16,
  // ---- what comes at night. n is the number of the night, p how many play
  count:{fast:(n,p)=>Math.round((5+2.6*n)*(.7+.3*p)),big:(n,p)=>Math.round((1+n)*(.7+.3*p))},
  alive:{most:10,least:5,mimics:2},       // how many are out at the same time; a headset that struggles lowers it by itself
  waves:.72,                              // the last one starts out after this share of the night
  spawn:[27,40],                          // how far away they start, in metres
  kinds:{                                 // speed m/s, health, damage of a blow, seconds between blows, how near it has to be to catch somebody
    fast:{speed:3.3,hp:3,hit:1,every:.9,reach:.95,wide:.3,tall:.9},
    big:{speed:1.75,hp:12,hit:3.4,every:1.5,reach:1.35,wide:.45,tall:1.9},
    mimic:{speed:2.9,hp:5,hit:1.4,every:1,reach:1,wide:.35,tall:1}},
  harder:{speed:.045,hp:.14,hit:.08},     // added for every night after the first, as a share
  blow:1,stagger:.55,                     // what a hammer does to them, and how long they stagger
  // ---- what things are made of: health of a piece per kilo-ish of it, weight per cubic metre, scrap it leaves
  stuff:{wood:{hp:1,kg:330,scrap:1},metal:{hp:3.2,kg:900,scrap:2},glass:{hp:.16,kg:500,scrap:0},cloth:{hp:.7,kg:110,scrap:0},wall:{hp:2.6,kg:500,scrap:0}},
  piece:{least:.9,most:9},                // no piece has less or more health than this (before the material counts)
  falls:.42,                              // a thing collapses once less than this share of it is left
  heavy:20,                               // from this weight on it takes two hands, or two people
  slow:34,                                // the weight that makes you half as fast
  nails:3,                                // blows with the hammer until something holds
  fix:1,                                  // scrap one repair costs
  // ---- mimics among the furniture: share of all things, more the further you go from where you started; wait: quiet seconds at the start of a night
  mimic:{first:.045,far:.16,at:400,breath:.014,beat:1.15,wait:n=>Math.max(8,45-9*n)},
  // ---- the hills
  view:62,far:235,things:27,keep:44,      // metres: real houses, houses seen from afar, furniture in untouched houses, what somebody has moved
  grass:{reach:17,each:130},               // how far tufts of grass stand around you, and how many on a patch of 6 x 6 metres
  supplies:n=>3+Math.min(7,n*2),          // what lies at the base on the morning after night n
  // ---- keeping it smooth
  bits:{most:40,least:14,life:7},chips:60,slowAt:15.5,fastAt:13.2, // flying pieces at once; milliseconds per picture where it starts to save, and to spend again
  score:{night:1000,fast:40,big:120,mimic:90}
};
