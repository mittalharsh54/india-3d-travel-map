// Made by tools/ground_index.mjs: the sharp ground pictures there are, by level, as "row:columns".
const L = {"1":"0:0,1,2 1:0,1,2 2:0,1,2 3:0,1,2","2":"0:1,2 1:1,2 2:0,1,2,3,4,5 3:0,1,2,3,4,5 4:0,1,2,3,4,5 5:1,2,3 6:0,1,2,4,5 7:1,2,4,5"};
export const EXT = {"1":"webp","2":"webp"};
export const GROUND = new Set(Object.entries(L).flatMap(([l, t]) => t.split(' ').flatMap(r => { const [j, X] = r.split(':'); return X.split(',').map(i => `${l}/${i}-${j}`); })));
