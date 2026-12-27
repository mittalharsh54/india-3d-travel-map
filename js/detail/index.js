// Made by tools/build_guides.mjs from data/guide. Do not edit here.
// What makes one headline place look like itself: a builder for the place alone, in place of (or on top of) the shared scene of js/scenes.js.
// Each file here exports DETAIL = { id: (k, p) => ({ start, stops, ... }) }; a builder that only adds to the shared scene calls SCENES[p.scene](k, p) first.
// The number of stops is the place's own and must match its guide: node tools/check_scenes.mjs says when it does not.
export const OF = {"hampi":"deccan","mysore":"deccan","badami":"deccan","golgumbaz":"deccan","jog":"deccan","leh":"himalaya1","spiti":"himalaya1","hemis":"himalaya1","nubra":"himalaya1","pangong":"himalaya1","redfort":"north1","agrafort":"north1","fatehpur":"north1","varanasi":"north1","kashi":"north1","sarnath":"north1","qutub":"north1","humayun":"north1","indiagate":"north1","taj":"pilot","ayodhya":"pilot","amber":"raj1","mehrangarh":"raj1","jaisalmer":"raj1","chittor":"raj1","kumbhalgarh":"raj1","hawamahal":"raj1","udaipur":"raj1","samdunes":"raj1","ranthambore":"raj1","pushkar":"raj1","thanjavur":"south","rameswaram":"south","srirangam":"south","meenakshi":"south"};
export const DETAIL = {};
// Brings in the file that builds a place, once, when the place is entered.
export const need = async id => { if (OF[id] && !DETAIL[id]) DETAIL[id] = (await import(`./${OF[id]}.js`)).DETAIL[id]; };
