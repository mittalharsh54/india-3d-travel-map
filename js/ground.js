// Made by tools/ground_index.mjs: the sharp ground pictures there are, by level, as "row:columns".
const L = {"1":"0:0,1,2 1:0,1,2 2:0,1,2 3:0,1,2","2":"0:1,2 1:1,2 2:0,1,2,3,4,5 3:0,1,2,3,4,5 4:0,1,2,3,4,5 5:1,2,3 6:0,1,2,4,5 7:1,2,4,5","3":"0:2,3 1:2,3,4,5 2:2,3,4 3:2,3,4,5 4:2,3,4,5,10,11 5:0,1,2,3,4,5,6,7,8,9,10,11 6:0,1,2,3,4,5,6,7,8,9,10 7:0,1,2,3,4,5,6,7,8,9,10 8:0,1,2,3,4,5,6,7,8,9,10 9:1,2,3,4,5,6,7 10:2,3,4,5,6 11:2,3,4,5 12:2,3,4,5,9 13:1,2,3,4,5,9 14:2,3,4,9,10 15:3,4,10"};
export const EXT = {"1":"webp","2":"webp","3":"avif"};
export const GROUND = new Set(Object.entries(L).flatMap(([l, t]) => t.split(' ').flatMap(r => { const [j, X] = r.split(':'); return X.split(',').map(i => `${l}/${i}-${j}`); })));
