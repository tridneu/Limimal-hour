// numbers: 0..LAST are levels, -1 is the break room, -2 is what is waiting behind the last door
export const LAST=10,DONE=LAST+1,HOME=-1,OUT=-2;
export const HUB=Object.freeze({n:-1,t:'The Break Room',src:'',d:'',g:'hub',p:{},m:['wallpaper','carpet','ceiling','hotelwall','hotelcarpet','darkfloor','darkmarble','fabric','foil'],mt:{},l:{c:0xffeab4,i:1.6},f:[0x2a2410,.012],pr:[],sp:'hub',e:['','',''],mu:'muzak',am:['hum'],exp:.92});

export const ENDING=Object.freeze({n:-2,t:'Outside',src:'',d:'',g:'land',p:{size:44,amp:1.4,flat:7,grass:[{k:'grass',n:9000,s:1.1,clear:1.6},{k:'flower',n:900,s:1,clear:2.5}]},m:['grass','grass'],mt:{},l:{t:'none'},s:{p:'dawn',top:0x5a7fb0,hor:0xffc890,dir:[.75,.28,.35],sun:0xffdcb0,light:0xffe0c0,i:1.05,cloud:.4},f:[0xc8b8a8,.006],pr:[['tree',9],['bench',1]],sp:'outside',e:['','',''],mu:'lullaby',am:['wind','night'],exp:1});
