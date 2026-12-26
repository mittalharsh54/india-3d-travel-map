// Walk-throughs for local sights, generated in the browser. A row of js/local.js is classified into an archetype ("temple", "fort",
// "lake" ...), given the building style of its region and the real coarse terrain around it, and built by the matching function of
// the registry below. What comes out is a typical place of that kind, never a likeness of the sight: the app says so wherever it is
// shown. The contract for builders is js/gen/README.md; tools/check_local.mjs and tools/shot_local.mjs test and render them.
import { Kit } from '../kit.js';
import { PLACES } from '../places.js';
import { CLIMATE } from '../climate.js';
import { context, finish, clean, words as W, hash, firstText } from './common.js';
import { ARCH as BASE } from './base.js';
import { ARCH as P0 } from './temples_n.js';
import { ARCH as P1 } from './temples_s.js';
import { ARCH as P2 } from './faiths.js';
import { ARCH as P3 } from './buddhist.js';
import { ARCH as P4 } from './forts.js';
import { ARCH as P5 } from './tombs.js';
import { ARCH as P6 } from './water.js';
import { ARCH as P7 } from './nature.js';
import { ARCH as P8 } from './wild_fun.js';
import { ARCH as P9 } from './civic.js';

const NAME = 0, LAT = 1, LON = 2, KIND = 3, SCORE = 4, DESC = 5, WV = 6, QID = 7, UN = 12, AT = 13;

// ---- the registry: base entries first, so a pack entry of the same key replaces them ----
export const ARCH = Object.assign({}, BASE, P0, P1, P2, P3, P4, P5, P6, P7, P8, P9);
export const register = more => Object.assign(ARCH, more);   // for experiments (tools/shot_local.mjs --pack): add or replace builders at run time
export const FAITH = ['temple', 'church', 'mosque', 'dargah', 'gurdwara', 'gompa', 'stupa', 'ashram', 'synagogue'];   // without a builder these fall back to 'shrine', never to a guess
export const ARCHETYPES = [...FAITH, 'shrine', 'cave', 'fort', 'palace', 'tomb', 'cemetery', 'memorial', 'gate', 'tower', 'stepwell', 'ruins', 'house', 'museum', 'lake', 'waterfall', 'dam', 'ghat', 'spring',
  'garden', 'island', 'peak', 'pass', 'forest', 'wild', 'zoo', 'stadium', 'hall', 'funpark', 'golf', 'market', 'bridge', 'station', 'campus', 'village', 'beach', 'viewpoint', 'lighthouse', 'site'];
export const VARIANTS = { temple: ['jain'], cave: ['rockcut'], tomb: ['chhatri'], memorial: ['statue', 'pillar'], tower: ['clock', 'minar'], ruins: ['stones'], museum: ['science'], lake: ['tank'], ghat: ['bank'], peak: ['valley'], wild: ['forest', 'grass', 'wetland', 'marine'] };
// What the scene is called after "a typical ...". Looked up by the most specific key first; a builder may carry its own in fn.label or return one.
export const LABELS = {
  temple: 'temple', 'temple:nagara': 'North Indian temple', 'temple:jain': 'Jain temple', church: 'church', mosque: 'mosque', dargah: 'dargah', gurdwara: 'gurdwara', gompa: 'Buddhist monastery', stupa: 'stupa', ashram: 'ashram', synagogue: 'synagogue',
  shrine: 'place of worship', cave: 'cave', 'cave:rockcut': 'rock-cut cave', fort: 'fort', palace: 'palace', tomb: 'tomb', 'tomb:chhatri': 'memorial pavilion', cemetery: 'cemetery', memorial: 'memorial', 'memorial:statue': 'statue and its square',
  'memorial:pillar': 'memorial pillar', gate: 'gateway', tower: 'tower', 'tower:clock': 'clock tower', 'tower:minar': 'minar', stepwell: 'stepwell', ruins: 'old monument', 'ruins:stones': 'group of ancient stones', house: 'historic house', museum: 'museum',
  'museum:science': 'science centre', lake: 'lake', 'lake:tank': 'tank', waterfall: 'waterfall', dam: 'dam', ghat: 'riverside ghat', 'ghat:bank': 'river bank', spring: 'spring', garden: 'public garden', island: 'island', peak: 'hilltop', 'peak:valley': 'valley',
  pass: 'mountain pass', forest: 'forest', wild: 'wildlife reserve', 'wild:forest': 'forest reserve', 'wild:grass': 'grassland reserve', 'wild:wetland': 'wetland reserve', 'wild:marine': 'marine reserve', zoo: 'zoo', stadium: 'stadium', hall: 'public hall',
  funpark: 'amusement park', golf: 'golf course', market: 'market street', bridge: 'bridge', station: 'railway station', campus: 'public building', village: 'village', beach: 'beach', viewpoint: 'viewpoint', lighthouse: 'lighthouse', site: 'visitor site'
};
// For archetype A, variant V and style S the builder is the first of A:V:S, A:V, A:S, A that exists, else 'shrine' or 'site'.
export function resolve(arch, variant, style) {
  for (const key of [variant && `${arch}:${variant}:${style}`, variant && `${arch}:${variant}`, `${arch}:${style}`, arch]) if (key && typeof ARCH[key] === 'function') return { key, fallback: false };
  return { key: FAITH.includes(arch) ? 'shrine' : 'site', fallback: true };
}
export function labelOf(arch, variant, style) {
  const { key, fallback } = resolve(arch, variant, style), f = ARCH[key]; if (f.label) return f.label; if (fallback) return LABELS[key];
  return (variant && (LABELS[`${arch}:${variant}:${style}`] || LABELS[`${arch}:${variant}`])) || (key.includes(':') && LABELS[key]) || LABELS[arch] || LABELS.site;
}

// ---- classification: one table, read top to bottom, first match wins ----
// Words are tested as whole words on the name with accents and punctuation removed, then (in the second table) on the description.
const CAVE = W('caves?|gufa|gufas|gumpha|guha(?! memorial)|cavern|caverns|rock shelters?|leni|lena'), ROCKCUT = W('rock cut|temple|temples|vihara|chaitya|buddhist|jain|leni|lena|gumpha|monastery|shrine');
const ZOO = W('zoo|zoos|zoological|aquarium|safari park|lion safari|deer park|snake park|crocodile (park|bank|farm)|butterfly park|bird park');
const WILD = W('sanctuary|sanctuaries|national park|tiger reserve|wildlife|biosphere|reserve forest|elephant reserve|conservation reserve|community reserve|wetland|wetlands|marine park');
const wildKind = t => W('marine|coral|turtle|turtles|gulf').test(t) ? 'marine' : W('bird|birds|wetland|wetlands|lake|jheel|jhil|tal|beel|pakshi|mangrove|mangroves|backwaters?|ramsar|heronry|waterfowl|creek|lagoon').test(t) ? 'wetland' : W('grassland|grasslands|blackbuck|bustard|wild ass|florican|desert').test(t) ? 'grass' : 'forest';
// Faith is never guessed. A place of worship gets the building of a faith only when its own name or description says whose it is;
// every other one is a 'shrine': a plain hall with nothing of any one faith in it. The tests run from the strongest sign to the weakest.
const JAINX = 'jain|jaina|jains|jainism|derasar|basadi|basadis|jinalaya|jinalay|digambar\\w*|shwetambar\\w*|shvetambar\\w*|svetambar\\w*|tirthankar\\w*', JAINW = JAINX + '|bahubali|gomm?ateshwara?|mahavira|mahavirji|mahaveerji|(mahavir|mahaveer) swami|adishwar|adeshwar|shankheshwar'
  + '|(rishabh|ajit|ajita|sambhav|sambhava|sumati|suparshva|suparshwa|suvidhi|sheetal|shital|shitala|shreyans|shreyansh|vimal|vimala|kunthu|ara|nami|nemi|parshwa|parshva|parsva|paraswa|parasva|paras|paresh|parasha|parsha)nath\\w*|chandraprabh\\w*|padmaprabh\\w*|vasupujya|munisuvrat\\w*',
  JAIN2 = '(adi|anant|ananta|dharma|shanti|malli)nath\\w*|mahavir|mahaveer';   // teachers whose names Hindu temples carry as well: on their own they do not say Jain
const BUILDING = [   // 1. a word for the building itself settles archetype and faith together
  ['synagogue', '', W('synagogue|synagogues')], ['gurdwara', '', W('gurdwara|gurudwara|gurduara|gurudvara|gurdwaras|gurudwaras')],
  ['mosque', '', W('masjid|masjids|masjeed|masajid|mosque|mosques|musjid|masid|msjid|idgah|eidgah|imambara|imambada')], ['dargah', '', W('dargah|dargha|durgah|dargahs|khanqah|khanaqah|ziarat|ziyarat|ziarati')],
  ['church', '', W('church|churches|cathedral|basilica|chapel|chappel|capela|igreja')], ['shrine', '', W('agiary|agiyari|fire temple|atash behram|atash|bahai|baha i|lotus temple')],
  ['temple', 'jain', W('derasar|basadi|basadis|jinalaya|jinalay')], ['stupa', '', W('stupa|stupas|chorten|chortens|chaitya|(peace|vipassana|shanti|buddhist|buddha|golden) pagoda')], ['gompa', '', W('gompa|gonpa|gumpa|lhakhang|tsuglagkhang|tsuglakhang')]
];
const TEMPLE = W('temple|temples|templa|mandir|mandirs|mandira|kovil|koil|devasthan\\w*|devastan\\w*|devalaya\\w*|kshetra\\w*|kshethra\\w*|ambalam|gudi|deul|deula|doul|dol');
const GROUP = {   // 2. words that name a faith outright
  jewish: W('synagogue|synagogues|jewish|jews'), sikh: W('sikh|sikhs|sikhism|gurdwara|gurudwara|gurdwaras|gurudwaras'), muslim: W('mosque|mosques|masjid|islamic|muslim|muslims|sufi|dargah|khanqah|mazar|ziarat|imambara'),
  christian: W('church|churches|cathedral|basilica|chapel|catholic|christian|christians|christianity|diocese|archdiocese|parish|marian|jesuit|dominican|franciscan|carmelite|capuchin|benedictine|protestant|anglican'),
  parsi: W('zoroastrian|parsi|parsis|fire temple|agiary'), bahai: W('bahai|baha i'), jain: W(JAINW + '|' + JAIN2),
  buddhist: W('buddhist|buddhists|buddhism|buddha|bauddha|gompa|stupa|stupas|lama|lamas|rinpoche|tibetan|mahabodhi|maha bodhi|bodhi|mahaparinirvana|parinirvana|nyingma|kagyu|gelug\\w*|drukpa'),
  hindu: W('hindu|hindus|hinduism|vaishnav\\w*|shaiv\\w*|saivite|saiva|shakti ?peeth\\w*|jyotirling\\w*')
};
const groups = t => Object.keys(GROUP).filter(q => GROUP[q].test(t));
// Shantinath, Adinath and Anantnath are Jain teachers and also names of Shiva and Vishnu: beside a Hindu god's name, or under a description that says Hindu, they are not a sign of a Jain temple
const alsoHindu = (n, d) => !W(JAINX).test(n) && (W('shiva|shiv|mahadev|mahadeva|mahadeo|shankar|vishnu|perumal|eswaran|swamy|hanuman|bajrang\\w*|balaji').test(n) || GROUP.hindu.test(d));
const JAIN_SURE = W(JAINW), JAIN_SAYS = W(JAINX);
// "Church Street", "Temple Road": a street or quarter named after a building is not that building
const NAMED_AFTER = new RegExp('\\b(?:church|temple|mandir|mosque|masjid|gurdwara|gurudwara|dargah|cathedral|chapel|synagogue|stupa|pagoda|deul|deula|kovil|koil|math|mutt|gompa|monastery) (?:street|road|lane|gate|square|circle|chowk|bazaar|bazar|market|junction|bunder|nagar|colony|marg|station|mound|mounds|tank|hill|hills|rock|rocks|bay|beach|point|island|view|falls|college|school|hospital|university|hostel|library|museum|cemetery|park|garden|gardens|ground|grounds|stadium|bridge|dam|lake|pond)\\b', 'g');
const apart = n => n.replace(NAMED_AFTER, ' ').replace(/ +/g, ' ').trim();   // the name without such parts: "Sri Rama Temple, Temple Road" is still a temple, "Church Street" is not a church
// The opening of a description says what the sight is, but only up to the first word that points somewhere else: in "A temple near the Dhamekh Stupa"
// the stupa is a landmark. lead() is that first phrase; a description that begins by locating the sight ("Near the Jama Masjid ...") has none.
const AWAY = W('near|opposite|behind|beside|next|across|close|adjacent|from|at|in|on|inside|outside|within|just|north|south|east|west|above|below|between|around|towards|along|when|while|facing|after|before|past|beyond|through|up|down|walk|take|follow|go|turn|head|meaning|literally|once|formerly'), LOC = / (?:near|opposite|behind|beside|next|across|close|adjacent|from|at|in|on|of|with|by|to|inside|outside|within|towards|along) /;
const lead = d => { const t = d.split(' ').slice(0, 6); return AWAY.test(t[0] || '') ? '' : t.join(' ').split(LOC)[0]; };
const first3 = t => t.split(' ').filter(w => !/^(a|an|the)$/.test(w)).slice(0, 4).join(' ');
const PLACEW = W('village|villages|town|city|fort|palace|museum|lake|river|hill|hills|beach|park|garden|market|neighbou?rhood|locality|area|region|district|island|dam|bridge|road|street|station|zone|zones|suburb|settlement|hamlet');
// a hall that only carries the word mandir in its name ("Ranga Mandir": "Theatre and exhibition hall ...")
const CIVIC = W('theatre|theater|cinema|auditorium|museum|library|gallery|research (centre|center)|cultural (centre|center)|convention (centre|center)|prayer hall|exhibition hall|school|college|hospital|palace|residence|residential house|ancestral (house|home)|memorial house|house museum|court|courthouse|secretariat|mansion|bungalow|haveli|hotel|institute|academy|university|cenotaph|cenotaphs|club|meditation (centre|center)|(monument|memorial) (for|to)'), WORSHIP = W('temple|temples|mandir|shrine|shrines|worship|deity|deities|idol|idols|god|gods|goddess|goddesses|lord');
const HOUSE_IN = /^(?:a |an |the )?house (?:in|at) /;   // Wikidata's "House in Porbandar, Gujarat, India"
// the same said further on in the text ("... now serves as the District Court", "Marathi plays are running in this theatre"), with no word of worship anywhere
const CIVIC2 = /\b(?:is|was|as|this|now|into|houses|housing) (?:(?!(?:near|opposite|behind|beside|next|at|in|on|by|to|from|of|for|with)\b)\w+ ){0,3}(?:theatre|theater|cinema|auditorium|district court|high court|courthouse|secretariat|museum|library)\b/, WORSHIP2 = W('temple|temples|shrine|shrines|worship|worshipped|worshiped|deity|deities|idol|idols|god|gods|goddess|lord|puja|pooja|darshan|pilgrim\\w*|devotee\\w*|sacred|holy|aarti|sanctum|priest\\w*|festival\\w*');
// a monastery named after a Buddhist country or with a Tibetan Buddhist word in its name ("Thai Monastery", "... Chokhor Ling Monastery")
// whose temple it is, said in so many words further on in a description ("... a major pilgrimage spot for Jains")
const FAR = { jain: W(JAINX), buddhist: W('buddhist|buddhists|buddhism') };
const BUDDHIST_NAME = W('thai|burmese|myanmar|cambodian|japanese|bhutanese|sinhalese|sri lankan|korean|vietnamese|mongolian|chinese|taiwanese|laotian|tibetan|ling|choling|choeling|chokhor|choekhor|namgyal|tashi|thubten|sakya|sera|drepung|ganden|gyuto|gyudmed|dzongsar|namdroling|mindrolling|palyul|shedra|dratsang|tergar|kagyu|nyingma|gelug\\w*|drukpa|dzogchen|rinpoche|lama|lamas|theravada|mahayana|vajrayana|zen|wat');
// Ladakh, Lahaul, Spiti, Kinnaur and the Kangra hills; Sikkim and the Darjeeling hills; Arunachal Pradesh and the far north-east. Here a place of worship
// called a monastery is a Buddhist one in all but rare cases, so the name is taken at its word. Elsewhere it may be a Hindu math or a Christian house.
const BELT = r => (r[LAT] > 31.2 && r[LON] > 75.8 && r[LON] < 80.6) || (r[LAT] > 26.6 && r[LAT] < 28.3 && r[LON] > 87.8 && r[LON] < 89.1) || (r[LAT] > 27 && r[LON] > 91.5);
const PAGODA = W('pagoda|pagodas');   // a Buddhist pagoda, or the old European word for any Indian temple: it counts only beside a Buddhist word
// the building of a faith: t is the text that chose it, far a longer text that may say which of two kinds it is
const byGroup = (q, t, far = t) => q === 'jewish' ? ['synagogue', ''] : q === 'sikh' ? ['gurdwara', ''] : q === 'christian' ? ['church', ''] : q === 'jain' ? ['temple', 'jain'] : q === 'hindu' ? ['temple', '']
  : q === 'muslim' ? (W('mosque|mosques|masjid|imambara|idgah').test(t) ? ['mosque', ''] : W('dargah|sufi|khanqah|mazar|ziarat|ziyarat|shrine|shrines|mausoleum|tomb').test(t) ? ['dargah', ''] : ['shrine', ''])
    : q === 'buddhist' ? (W('stupa|stupas|pagoda|chorten|chaitya').test(far) && !W('monastery|temple|gompa|vihara').test(t) ? ['stupa', ''] : ['gompa', '']) : ['shrine', ''];
const HINDU = W('shiva|shiv|siva|sivan|mahadev|mahadeva|mahadeo|shankar|shankara|vishnu|narayan|narayana|krishna|gopal|govind|govinda|rama|ram|raghunath|sita|hanuman|anjaneya|maruti|balaji|venkateswara|venkateshwara|narasimha|jagannath|ganesh|ganesha|ganapati|ganapathi|ganapathy|vinayaka|vinayagar|murugan|subramanya|subrahmanya|kartikeya|ayyappa|ayyappan|sastha|kali|kalika|kalibari|thakurbari|durga|bhavani|chamunda|chamundi|lakshmi|laxmi|mahalakshmi|saraswati|parvati|shakti|devi|mata|maa|amman|bhagavathi|bhagavathy|bhagwati|bhagavati|mariamman|swamy|swami|perumal|eswaran|vithoba|vitthal|dattatreya|surya|shani|bhairav|bhairava|radha|kamakhya|ambaji|meenakshi|peeth|pith|peetha|pitha|kavu|swaminarayan|akshardham|iskcon|(?!sarnath|zeenath|maranatha)\\w+(eshwar|eshwara|eswar|eswara|eswarar|ishwar|ishwara|iswara|eshvara|esvara|nath|natha|nathar|nathji)');
// 3. a temple by name is a Hindu temple unless its description says, in so many words, that it belongs to another faith ("Jain temple in ...")
const OWN = Object.entries({ jain: 'jain|jaina|digambar\\w*|shwetambar\\w*|shvetambar\\w*|svetambar\\w*', buddhist: 'buddhist|buddha', sikh: 'sikh', parsi: 'parsi|zoroastrian', bahai: 'bahai' })
  .map(([q, w]) => [q, W(`(${w})( \\w+)? (temple|temples|shrine|shrines|mandir|tirthankara?|community|pilgrim\\w*|prilgrimage|centre|center|sect|tirth\\w*)`)]);
const FOREIGN = W('thai|japanese|chinese|burmese|taiwanese|bhutanese|cambodian|vietnamese|korean|mongolian|sinhalese|kuan|kwan');   // temples of visiting communities: of which faith, the name does not say
const OTHER = W('sanamahism|sanamahi|meitei|meetei|radha ?soami|radhasoami');   // faiths these tables do not know: a temple of theirs is not a Hindu temple, and which building it has the words do not say
function templeNamed(n, d) {
  if (OTHER.test(d) && !GROUP.hindu.test(d)) return ['shrine', '', 'text'];
  const L = lead(d), hq = groups(L), q = OWN.filter(o => o[1].test(d)).map(o => o[0]);
  if (q.length > 1 || hq.length > 1) return ['shrine', '', 'mixed'];   // "Hindu-Jain temple", "Hindu and Buddhist pilgrimage site"
  if (q.length) return q[0] !== 'jain' && HINDU.test(n) ? ['shrine', '', 'mixed'] : [...byGroup(q[0], n), 'text'];   // "Buddhist temple in Kerala" under a name with Bhagavathi: name and text disagree (a Jain temple's name often ends in -nath, so that pair is no disagreement)
  if (hq.length && hq[0] !== 'hindu' && !TEMPLE.test(L)) return [...byGroup(hq[0], L, d), 'text'];   // "Large church that ...": the description opens by saying whose it is
  const C = L || (/^(?:once|formerly) /.test(d) ? d.split(' ').slice(1, 7).join(' ') : '');   // "Once a residence of ..." has no lead: what it was is said right after
  if (C && (CIVIC.test(first3(C)) || /\bstep ?well\b/.test(first3(C)) || HOUSE_IN.test(d)) && !WORSHIP.test(d.split(' ').slice(0, 6).join(' '))) return W('prayer hall').test(first3(C)) ? ['shrine', '', 'kind'] : null;   // "Theatre and exhibition hall ...", "Palace in Lake Pichola": not a place of worship at all (a prayer hall is one, of a faith the words do not give)
  if (L && CIVIC2.test(d) && !WORSHIP2.test(d)) return null;
  if (/\b(?:sandstone|marble|stone|memorial) monument\b/.test(d) && !WORSHIP2.test(d)) return null;   // "... the beautiful red sandstone monument"
  if (W('our lady|sacred heart|jesus|christ|virgin mary|mother mary|lourdes|velankanni|tirthankar\\w*|bahubali').test(d) && !GROUP.hindu.test(d) && !DEITY.test(d)) return ['shrine', '', 'mixed'];   // "Lourd Mata Mandir": "Grotto of Our Lady of Lourdes"
  return FOREIGN.test(n) && !HINDU.test(n) ? ['shrine', '', 'kind'] : ['temple', '', 'name'];
}
// 4. what the first words of a description call the place ("Church in Kerala, India")
function opening(n, d) {
  const h = lead(d), q = groups(h); if (q.length > 1 || (q.length === 1 && ['muslim', 'christian', 'jewish'].includes(q[0]) && TEMPLE.test(h))) return ['shrine', '', 'mixed'];   // "11th century temple converted into mosque"
  if (q[0] === 'hindu' && !TEMPLE.test(h) && W('ashram|ashrama|hermitage|math|matha|mutt|monastery|monasrery|organisation|organization').test(h)) return ['ashram', '', 'text'];   // "Hindu ashram in Puri", "Hindu monastery": not a temple
  if (q.length) return [...byGroup(q[0], n + ' ' + h, d), 'text'];
  if (W('ashram|ashrama|hermitage').test(h)) return ['ashram', '', 'text'];
  if (!TEMPLE.test(h) || groups(d).some(x => x !== 'hindu')) return null;   // "Temple in India", unless the rest of the text names another faith
  if (OTHER.test(d) && !GROUP.hindu.test(d)) return ['shrine', '', 'text'];
  return (FOREIGN.test(n + ' ' + h) || W('wat').test(n)) && !HINDU.test(n) && !GROUP.hindu.test(d) ? ['shrine', '', 'kind'] : ['temple', '', 'text'];   // "Thai temple in Kushinagar": of which faith, the words do not say
}
const HINT = [   // 5. weaker signs in a name. They count only while the description names no other faith.
  ['church', 'christian', W('st|saint|our lady|holy (cross|family|trinity|spirit|ghost|redeemer|rosary|name|angels|saviour|savior|mary|child|magi|heart|land)|sacred heart|christ|jesus|infant jesus|bom jesus|mount carmel|immaculate|rosary|velankanni|lourdes|fatima|fathima|convent|seminary|forane|orthodox|jacobite|syrian|baptist|methodist|presbyterian|lutheran|csi|cni|mar thoma|marthoma|pentecostal|dayara')],
  ['dargah', 'muslim', W('peer|pir|mazar|hazrat|hazratbal|sharif|sharief|shareef')], ['gurdwara', 'sikh', W('sahib')], ['gompa', 'buddhist', W('monastery|monasteries|vihara|mahavihara|nunnery|nunneries')],
  ['ashram', '', W('ashram|ashrama|asram|math|mutt|matha|matham|peetham|satra|sattra')], ['temple', 'hindu', HINDU]
];
const DEITY = W('shiva|siva|vishnu|krishna|rama|hanuman|ganesha|ganesh|durga|kali|lakshmi|parvati|murugan|kartikeya|subramanya|ayyappa|venkateshwara|venkateswara|narasimha|jagannath|vinayaka|mahadev|mahadeva|radha');
// "Tomb near Panch Mahuda Ki Masjid", "Ladies Bazaar attached to the Nagina Masjid", "Cenotaph of Nagina Masjid": the sight is the first thing named, the place of worship only says where it stands
const THING = W('tomb|tombs|maqbara|makbara|cenotaph|cenotaphs|cemetery|graveyard|bazaar|bazar|building|gateway|tank|rocks|paintings|slab|mound|mounds|street|inscriptions?'), BY = / (?:near|opposite|opposite to|in front of|attached to|impinging on|situated outside|outside|within|inside|below|at|to the (?:north|south|east|west) of|on which) /, GRAVE = /^(?:\w+ ){0,2}(?:cenotaph|cenotaphs|tomb|tombs|maqbara|cemetery|graveyard)$/;
const firstThing = n => { let h = n.split(BY)[0]; if (h === n && GRAVE.test(n.split(' of ')[0])) h = n.split(' of ')[0]; return h !== n && THING.test(h) && !TEMPLE.test(h) && !BUILDING.some(b => b[2].test(h)) ? h : n; };
function worship(n, d, row) {
  if (firstThing(apart(n)) !== apart(n)) return null;
  if (MUSEUM.test(n) && !TEMPLE.test(apart(n)) && !BUILDING.some(b => b[2].test(apart(n)))) return null;   // "Bhairam Dev temple museum": a museum that the list files under worship
  if (CAVE.test(n)) return ['cave', ROCKCUT.test(n + ' ' + d) ? 'rockcut' : '', 'name']; if (W('ghat|ghats').test(n) && !TEMPLE.test(n) && !BUILDING.some(b => b[2].test(n))) return ['ghat', '', 'name'];   // a river ghat, unless the name also has the word for the building ("Gurdwara Gai Ghat", "Deval Ghat Shiva Temple")
  const m = apart(n); {
    for (const [a, v, re] of BUILDING) if (re.test(m)) return [a, v, 'name'];
    let q = groups(m);
    if (q[0] === 'jain' && q.length === 1) { if (alsoHindu(m, d)) q = []; else if (!JAIN_SURE.test(m) && !JAIN_SAYS.test(d)) return ['shrine', '', 'mixed']; }   // only a teacher's name that Hindu temples carry too, and the text does not say Jain
    const hq = groups(lead(d)); if (q.length === 1 && hq.length === 1 && hq[0] !== q[0]) return ['shrine', '', 'mixed'];   // the name says one faith, the description opens with another
    if (q.length) return q.length > 1 ? ['shrine', '', 'mixed'] : [...byGroup(q[0], m, d), 'name'];
    if (PAGODA.test(m)) return ['shrine', '', 'kind'];
    if (TEMPLE.test(m)) return templeNamed(m, d);   // null: its own text says it is no place of worship (classify then sorts it like any other sight)
  }
  const o = opening(n, d); if (o) return o;
  const all = groups(d);
  for (const [a, faith, re] of HINT) if (re.test(n)) {
    if (a === 'ashram') { if (W('shrine').test(n)) continue; return ['ashram', '', 'hint']; }   // "... Matha Shrine" in the south is a shrine of Mary, not a math
    if (a === 'gurdwara' && row[LAT] > 33.2 && row[LAT] < 34.8 && row[LON] > 73.7 && row[LON] < 75.7) continue;   // in the Kashmir valley "Sahib" is as often a Sufi shrine
    if (a === 'gompa') { if (W('bon|bonpo').test(n)) return ['shrine', '', 'name']; if (!all.includes('buddhist') && !W('mahavihara').test(n) && !BUDDHIST_NAME.test(n) && !BELT(row)) continue; }   // a Bon monastery is not a Buddhist one; see BELT
    return all.some(x => x !== faith) ? ['shrine', '', 'mixed'] : [a, '', 'hint'];
  }
  if (all.length === 1 && ['muslim', 'christian', 'jewish'].includes(all[0]) && TEMPLE.test(d)) return ['shrine', '', 'mixed'];   // "... with many temples and mosques"
  if (all.length && W('exhibition').test(n) && !W('mosque|shrine|temple|church').test(n)) return null;
  if (all.length) return all.length > 1 ? ['shrine', '', 'mixed'] : [...byGroup(all[0], d), 'text'];   // 6. a silent name: the one faith the description names
  if (!W('temple|temples|mandir|shrine|shrines|worship|holy|sacred|pilgrim\\w*|prayer|prayers').test(d) && !DEITY.test(d) && (W('fort|wada|inscription|inscriptions|exhibition|birthplace').test(n) || W('picnic|ride|mansion').test(d))) return null;   // a fort, a mansion, a boat ride that the list files under worship: sorted like any other sight
  return W('temple|temples|mandir').test(d) || DEITY.test(d) ? ['temple', '', 'hint'] : ['shrine', '', 'kind'];
}
// A monument or another sight whose name is the word for a building of a faith ("Jama Masjid", "Sun Temple"), or whose description opens with one.
function faithNamed(n, d) {
  n = firstThing(apart(n));
  for (const [a, v, re] of BUILDING) if (re.test(n)) return [a, v];
  if (!TEMPLE.test(n)) return null; let q = groups(n);
  if (q[0] === 'jain' && q.length === 1) { if (alsoHindu(n, d)) q = []; else if (!JAIN_SURE.test(n) && !JAIN_SAYS.test(d)) return ['shrine', '']; }
  if (q.length > 1) return null; if (q.length) return byGroup(q[0], n, d); const t = templeNamed(n, d); return t && t.slice(0, 2);
}
function faithOpening(n, d) {
  const h = d.split(' ').slice(0, 6).join(' ').split(/ (?:near|opposite|behind|beside|next|across|close|adjacent|from|inside|outside|within|towards|along|around) /)[0], L = lead(d);
  if (!L || PLACEW.test(first3(L)) || groups(n).length > 1) return null;   // "Ancient village with many temples and mosques", "Just north of the ... Temple is ...": the building named is not this sight
  const b = BUILDING.find(x => x[2].test(h)), q = groups(h); if (q.length > 1) return null; if (b && TEMPLE.test(h) && !['temple', 'stupa', 'gompa'].includes(b[0])) return null; if (b) return [b[0], b[1]];
  if (TEMPLE.test(h)) {   // "A marble temple ... a major pilgrimage spot for Jains": the rest of the text may say whose temple it is
    if (q.length) return byGroup(q[0], h, d); const far = Object.keys(FAR).filter(f => FAR[f].test(d));
    return far.length > 1 ? null : far.length ? byGroup(far[0], h, d) : ['temple', ''];
  }
  return W('monastery').test(h) && q[0] === 'buddhist' ? ['gompa', ''] : null;
}
const MO = ['monument', 'other'], NV = ['nature', 'view'], DRY = ['monument', 'other', 'nature', 'view', 'fun'], MUSEUM = W('museum|museums|sangrahalaya|sangrahalay|gallery|galleries|exhibition|archives'), SCIENCE = W('planetarium|science (centre|center|city|park|museum|express)|regional science|birla science');
const RULES = [   // [archetype, variant, words in the name, kinds the rule is for (every kind when left out), words in the description that cancel it]
  ['museum', 'science', SCIENCE],
  ['museum', '', MUSEUM],
  ['beach', '', 'beach|beaches|chowpatty|chowpaty|sea ?shore'],
  ['waterfall', '', 'water ?falls?|falls|jharna|aruvi|cascade|cascades|dhuandhar'],
  ['waterfall', '', 'fall', ['water']],
  ['stepwell', '', 'step ?wells?|vav|vaav|baoli|baolis|baori|bawdi|bawri|bavdi|baodi'],
  ['cave', '', CAVE],
  ['lighthouse', '', 'light ?house'],
  ['bridge', '', 'bridge|bridges|overbridge|flyover(?! (park|garden))|setu|sethu|viaduct|aqueduct|causeway|sea link|pul(?! \\w+ village)'],
  ['zoo', '', ZOO],
  ['wild', '', WILD],
  ['viewpoint', '', 'view ?point|viewpoint|sunset|sunrise|promenade|sea ?face|marine drive|top station'],
  ['garden', '', '(memorial|smriti|smruti|smarak|shaheed|martyrs?)( \\w+)* (park|garden|gardens|udyan|upvan|vatika|bagh)'],   // a park named in someone's memory is a park
  ['faith', '', null, MO],
  ['tomb', 'chhatri', 'chhatri|chhatris|chatri|chatris|cenotaph|cenotaphs|samadhi|samadhis'],
  ['tomb', '', 'tomb|tombs|maqbara|makbara|maqbaras|gumbad|gumbaz|gumbaj|mausoleum|rauza|roza'],
  ['cemetery', '', 'cemetery|cemeteries|graveyard|burial ground|kabristan|qabristan'],
  ['palace', '', 'palace|palaces|mahal|mahals|rajbari|rajbati|rajwada|haveli|havelis|kothi|mansion|vilas|castle|wada|manzil'],
  ['stadium', '', 'stadium|stadia|cricket|eden gardens|sports complex|arena|race ?course|gymkhana|velodrome'],   // before the fort and memorial rules: "Shaheed ... Cricket Stadium", "Siri Fort Sports Complex"
  ['fort', '', 'fort|forts|fortress|qila|quila|qilla|killa|kila|garh|gadh|gad|durg|durgam|kote|kotta|kottai|citadel|bastion|burj|ramparts?', DRY],
  ['fort', '', '\\w{3,}(gad|gadh|garh|durg|kottai)', ['monument'], 'archaeological|archeological|excavat\\w*|mound|mounds|village|town|city'],   // Sinhagad, Kumbhalgarh, Padmadurg: the ending is the word for a fort
  ['memorial', 'statue', 'statue|statues|murti|bust'],
  ['memorial', 'pillar', 'pillar|pillars|stambh|stambha|sthambh\\w*|column|obelisk'],
  ['memorial', '', 'memorial|memorials|smarak|smriti|smruti|martyrs?|shaheed|amar jawan|monument|fountain|fountains', ['monument', 'other', 'museum', 'fun', 'view']],
  ['gate', '', '(?<!(?:canal|sluice|flood|regulator) )gates?|gateway|darwaza|darwaja|toran|torana|pol', ['monument', 'other', 'view']],   // not the gate of a canal, which is a piece of waterworks
  ['tower', 'clock', 'clock ?tower|ghanta ?ghar|clock', ['monument', 'other', 'view', 'fun']],
  ['tower', 'minar', 'minar|minars|minaret|minarets', ['monument', 'other', 'view']],
  ['tower', '', 'tower|towers', ['monument', 'other', 'view', 'fun']],
  ['ruins', 'stones', 'hero stones?|inscriptions?|edicts?|shilalekh|megalith\\w*|dolmens?|menhirs?|petroglyphs?|geoglyphs?|rock art|rock paintings?|veeragallu'],
  ['ruins', '', 'ruins|ruin|excavation|excavations|excavated|archaeological|archeological|mound|mounds|ancient (city|site|town)'],
  ['golf', '', 'golf'],
  ['funpark', '', 'amusement|water ?park|theme park|fun ?city|fun ?world|fun blast|adventure (park|zone)|snow ?world|water ?world|water kingdom|wonder ?land|dream ?world|wonderla|essel ?world|imagica'],
  ['dam', '', 'dam|dams|barrage|anicut|anaicut|weir'],
  ['ghat', '', 'ghat(?! ki (?:gooni|guni))|ghats|river ?front', ['water', 'other', 'monument', 'fun'], /^(?:(?:the|a|an) )?(?:memorial (?:to|of|for)|mountain pass|waterfalls?|(?:famous )?open air laundry)\b/],   // not Raj Ghat ("The memorial to ..."), Bhor Ghat ("A mountain pass ..."), a waterfall or the Dhobi Ghat laundry: their own text opens by saying what they are; "Ghat ki Guni" is a valley of old houses
  ['pass', '', 'ghat|ghats|churam', NV],
  ['spring', '', 'kund|kunda|hot springs?|springs?|chashma', ['water', 'nature', 'other']],
  ['island', '', 'island|islands|isle|islet|dweep'],
  ['lake', 'tank', 'tank|pond|ponds|talab|talao|talav|dighi|pushkarini|kalyani|kulam|teppakulam|theppakulam', ['water', 'nature', 'other', 'fun', 'view', 'monument']],
  ['lake', '', 'lake|lakes|tal|taal|sagar|sagara|sarovar|jheel|jhil|beel|tso|reservoir|cheruvu|kere|lagoon|backwaters?|kayal|samudram', ['water', 'nature', 'other', 'fun', 'view']],
  ['ghat', 'bank', 'river|rivers|riverside|sangam|confluence|canal|creek|estuary|nala|nallah|nadi|nadhi|khola', ['water', 'nature', 'other', 'fun', 'view']],
  ['ghat', 'bank', '\\w+puzha', ['water']],
  ['site', '', 'tea (garden|gardens|estate|estates)|coffee estate|estate|plantation|plantations|vineyard|vineyards'],   // working land: no archetype of its own
  ['market', '', 'mall road|road|street|bazaar|bazar|market|markets|chowk|mandi|haat', ['other', 'fun', 'monument']],
  ['garden', '', 'park|parks|garden|gardens|udyan|upvan|bagh|baug|vatika|botanical|botanic|nursery|arboretum|maidan|lawns?|parade ground|grounds?'],
  ['pass', '', /\b(pass|jot)\b|\bla$|\bla pass\b/, ['nature', 'view', 'other', 'fun']],
  ['viewpoint', '', 'point|view|lookout|nose|seat|echo|ropeway|cable car|watch ?tower|dunes?|desert', ['view', 'nature', 'fun', 'other']],
  ['peak', 'valley', 'valley|valleys|meadow|meadows|bugyal|marg', NV],
  ['station', '', 'railway(?! (headquarters|workshop|overbridge|tunnel))|toy train', ['fun', 'other', 'monument']],   // before the hill rules: "Nilgiri Mountain Railway"; offices, bridges and tunnels of the railway are not stations
  ['market', '', /^(?:the )?mall$/, ['other', 'fun', 'monument']],   // "The Mall" of a hill station is its promenade of shops
  ['hall', '', 'cinema|cinemas|theatre|theater|auditorium|club|mall|multiplex|opera|town hall|convention|kala kendra|rangmanch', ['fun', 'other', 'monument']],
  ['hall', '', 'inox|cinepolis|cinemax|cinemall|imax|bioscope|mancha|sadan|bhawan|bhavan|mandapam|studio|performing arts|cultural (centre|center)|city gold|fame|nagar gruh|auditorum', ['fun']],   // only for sights filed as things to do: elsewhere bhavan, sadan and mandapam are government houses and pavilions
  ['peak', '', 'hill station|hill|hills|peak|peaks|rock|rocks|mount|mountain|mountains|parvat|parbat|giri|betta|malai|mala|mudi|dhar|tibba|top|trek|trail|glacier|konda|gutta|pahar|pahad|tekdi|hillock|ridge|plateau|cliff|dongar', ['nature', 'view', 'fun']],
  ['peak', '', 'hill station|hill|hills|peak|peaks|mountain|mountains|hillock', ['other']],
  ['forest', '', 'forest|forests|jungle|woods|grove|groves|shola|mangrove|mangroves|bamboo', ['nature', 'other', 'fun', 'view']],
  ['campus', '', '(parliament|assembly|custom|customs|council|legislative) house', MO],
  ['site', '', '(boat|glass|guest|rest|circuit|coffee|bath) house|(canal|sluice|flood|regulator) gates?', MO],
  ['house', '', 'house|bungalow|bungalows|birth ?place|janmasthan|villa|cottage|kuthi|kutir|niwas|nivas|residency|residence|lodge|home', ['monument', 'other']],
  ['ashram', '', 'ashram|ashrama|math|mutt', ['monument', 'other', 'nature', 'fun']],
  ['site', '', '(research|experimental) station|bus (stand|station|terminus|terminal)', MO],
  ['station', '', 'railway station|station|terminus|junction', MO],
  ['site', '', 'mela|fair|festival|utsav|utsavam|pooram|vela|jatra|carnival|harbour|harbor|jetty|wharf|dock|docks|dockyard|pier|fishing nets', ['fun', 'other', 'view', 'nature']],   // an event or a working waterfront
  ['market', '', 'square|circle|emporium|shopping', ['other', 'fun']],
  ['village', '', 'village|villages|gaon|hamlet', ['other', 'nature', 'fun']],
  ['campus', '', 'jantar mantar|vedh ?shala', ['monument', 'other', 'view', 'fun']],   // the masonry observatories of Jai Singh: the campus builder draws an observatory for these names
  ['campus', '', 'institute|university|college|school|academy|library|court|secretariat|bhavan|bhawan|sadan|soudha|vidhana|assembly|observatory|laboratory|centre|center|office|headquarters|hospital|mint|bank|building|complex|society|madrasa|madrasah', MO]
].map(([a, v, w, k, not]) => [a, v, w === null || w instanceof RegExp ? w : W(w), k, not && (not instanceof RegExp ? not : W(not))]);
// The same for descriptions, kind by kind: a description may say which sort of monument or water a sight is, but it does not move it to
// another family. A rule that ends in 1 looks only at the opening words ("Village in Kerala, India"): such words mean little further on.
const TEXT = {
  monument: [['fort', '', 'fort|forts|fortress|citadel|fortification|fortifications|fortified'], ['tomb', 'chhatri', 'cenotaph|cenotaphs|samadhi|chhatri|chhatris'], ['tomb', '', 'tomb|tombs|mausoleum'], ['stepwell', '', 'step ?wells?|stepped well'], ['palace', '', 'palace|mansion|mansions|haveli'],
    ['cemetery', '', 'cemetery|graveyard'], ['memorial', 'statue', 'statue|statues|busts'], ['memorial', '', 'fountain'], ['tower', '', 'tower|minaret|watchtower'], ['gate', '', 'gate|gateway'], ['ruins', 'stones', 'inscription|inscriptions|megalith\\w*|hero stones?|bas relief|edicts?|tumuli'],
    ['ruins', '', 'archaeological|archeological|ruins|ruined|excavat\\w*|ancient city|mound|remains|remnants'], ['memorial', '', 'memorial|memorials|pillar|commemorat\\w*|monument (to|for|marking|dedicated)'], ['house', '', 'residence|bungalow|house|ancestral home']],
  water: [['waterfall', '', 'waterfalls?'], ['dam', '', 'dam|barrage'], ['pass', '', 'mountain pass', 1], ['site', '', 'laundry', 1], ['ghat', '', 'ghat|ghats'], ['memorial', '', 'memorial', 1], ['stepwell', '', 'step ?well|stepped tank'], ['spring', '', 'hot springs?|hot water springs?|spring|springs'], ['lake', 'tank', 'tank|pond'], ['lake', '', 'lake|lakes|reservoir|lagoon'],
    ['ghat', 'bank', 'river|rivers|stream|confluence|canal|tributary']],
  nature: [['cave', '', 'cave|caves'], ['island', '', 'island|islands|atoll|islet'], ['waterfall', '', 'waterfalls?'], ['spring', '', 'hot springs?|hot water springs?'], ['pass', '', 'pass|mountainous section'], ['peak', 'valley', 'valley|meadow|meadows'],
    ['peak', '', 'hill station|mountain|mountains|peak|peaks|hill|hills|hillocks?|summit|ridge|plateau|cliff|cliffs|rock formations?|rocks|boulders|trek|trekking'], ['viewpoint', '', 'view ?point|scenic view|dunes?'], ['forest', '', 'forest|forests|grove|mangrove|mangroves'],
    ['wild', '', 'sanctuary|reserve|national park'], ['lake', '', 'lake|lagoon|pond'], ['ghat', 'bank', 'river|rivers|stream'], ['beach', '', 'beach'], ['spring', '', 'spring|springs'], ['garden', '', 'park|parks|garden|gardens'],
    ['village', '', 'village|hamlet|human settlement|settlement', 1], ['market', '', 'town|city|locality|neighbou?rhood|suburb', 1]],
  view: [['lighthouse', '', 'lighthouse'], ['pass', '', 'pass'], ['peak', '', 'peak|summit|mountain|hill']],
  wild: [], beach: [], museum: [],
  fun: [['stadium', '', 'stadium|cricket|football|race track|sports complex|swimming pool'], ['golf', '', 'golf'], ['funpark', '', 'amusement|theme park|water park|rides|arcade|bowling|trampoline|adventure activities'], ['cemetery', '', 'graveyard|cemetery'], ['garden', '', 'park|garden'],
    ['hall', '', 'cinema|theatre|theater|club|hall|mall|auditorium|convention|performances'], ['market', '', 'market|bazaar|shopping'], ['ghat', 'bank', 'river|boat|boating|rafting'], ['lake', '', 'lake'], ['pass', '', 'pass'], ['peak', '', 'trek|trekking|hike|hill|valleys'],
    ['viewpoint', '', 'view|views|promenade'], ['site', '', 'festival|fair|fairs|harbour'], ['village', '', 'village|hamlet', 1]],
  other: [['bridge', '', 'bridge', 1], ['fort', '', 'fort|fortress', 1], ['palace', '', 'palace', 1], ['museum', '', 'museum', 1], ['station', '', 'railway station', 1], ['stepwell', '', 'step ?well|stepped well'], ['zoo', '', 'zoo|aviary|aquarium', 1], ['ruins', 'stones', 'rock edicts?|edicts?|megalith\\w*|petroglyphs?'],
    ['ruins', '', 'archaeological|archeological|ruins|ruined|excavat\\w*|remnants'], ['memorial', '', 'memorial|statue', 1], ['lake', '', 'lake', 1], ['ghat', 'bank', 'river|rivers|stream', 1], ['garden', '', 'park|garden', 1], ['viewpoint', '', 'view ?point|scenic|vantage|cliff'],
    ['peak', '', 'hill|hills|mountain|mountains|highest point|peak', 1], ['house', '', 'mansion|bungalow|residence', 1], ['village', '', 'village|hamlet|human settlement|settlement', 1], ['market', '', 'town|city|neighbou?rhood|locality|suburb|municipality|market', 1],
    ['campus', '', 'building|library|institute|station|office|campus|university|college|school|hospital', 1]]
};
for (const kind in TEXT) TEXT[kind] = TEXT[kind].map(([a, v, w, head]) => [a, v, W(w), head]);
const DEFAULT = { worship: ['shrine', ''], monument: ['ruins', ''], museum: ['museum', ''], water: ['lake', ''], nature: ['garden', ''], wild: ['wild', 'forest'], fun: ['site', ''], other: ['site', ''], beach: ['beach', ''], view: ['viewpoint', ''] };
// Pure: a row in, { arch, variant, why } out. why says what decided: 'name', 'text' (the description), 'hint' (a weak sign in the name),
// 'mixed' (several faiths named, so none is shown) or 'kind' (nothing matched: the default of its kind).
export function classify(row) {
  let kind = DEFAULT[row[KIND]] ? row[KIND] : 'other'; const n = clean(row[NAME]), d = clean(row[DESC]), out = (a, v, why) => ({ arch: a, variant: v, why });
  if (kind === 'worship') { const w = worship(n, d, row); if (w) return out(...w); kind = 'other'; }   // a "Ranga Mandir" that its own text calls a theatre
  if (kind === 'museum') return out('museum', SCIENCE.test(n) || W('planetarium|science').test(d) ? 'science' : '', MUSEUM.test(n) || SCIENCE.test(n) ? 'name' : 'kind');
  if (kind === 'wild') return ZOO.test(n) ? out('zoo', '', 'name') : WILD.test(n) || !W('zoo|zoological|aquarium').test(d) ? out('wild', wildKind(n + ' ' + d), WILD.test(n) ? 'name' : 'kind') : out('zoo', '', 'text');
  if (['water', 'nature', 'view'].includes(kind)) {   // "Catholic Church on Aradhurah Hill", "Gurdwara Gobind Ghat", "Lake Kalibari": "Temple in Kolkata". Names that only carry the word (Koil Sagar, Kund next to Ghateshwar Temple) stay water
    const m = apart(n), first = m.split(/ (?:on|and|at|near) /)[0];
    if (first !== m ? (TEMPLE.test(first) || BUILDING.some(b => b[2].test(first))) : BUILDING.some(b => b[2].test(m.split(' ')[0]))) { const f = faithNamed(first, d); if (f && f[0] !== 'shrine') return out(f[0], f[1], 'name'); }
    { const L = apart(lead(d)); if (L && !L.includes(' ') && TEMPLE.test(L)) { const f = faithOpening(n, d); if (f && f[0] !== 'shrine') return out(f[0], f[1], 'text'); } }   // "Temple in Kolkata", not "Temple tank in ..." and not a ghat that one line calls a "Hindu temple"
  }
  for (const [a, v, re, kinds, not] of RULES) {
    if ((kinds && !kinds.includes(kind)) || (not && not.test(d))) continue;
    if (a === 'faith') { const f = faithNamed(n, d); if (f) return out(f[0], f[1], 'name'); continue; }
    if (!re.test(n)) continue;
    if (a === 'cave') return out('cave', kind === 'monument' || ROCKCUT.test(n + ' ' + d) ? 'rockcut' : '', 'name');
    if (a === 'wild') return out('wild', wildKind(n + ' ' + d), 'name');
    if (a === 'tomb' && v === 'chhatri' && GROUP.muslim.test(n)) return out('tomb', '', 'name');
    return out(a, v, 'name');
  }
  if (kind === 'monument' || kind === 'other') { const f = faithOpening(n, d); if (f) return out(f[0], f[1], 'text'); }   // "Hindu temple in Tamil Nadu, India": the opening of a description says what the thing is
  // The opening words of a description say what the thing is ("Royal cenotaphs built in marble ..."); what follows often only names what
  // stands near it ("... below the fort"). So every rule is tried on the opening first, and only then on the whole text.
  const head = d.split(' ').slice(0, 8).join(' ');
  for (const text of [head, d]) for (const [a, v, re, first] of TEXT[kind]) if ((text === head || !first) && re.test(text)) return a === 'wild' ? out('wild', wildKind(n + ' ' + d), 'text') : a === 'cave' ? out('cave', ROCKCUT.test(n + ' ' + d) ? 'rockcut' : '', 'text') : out(a, v, 'text');
  return out(...DEFAULT[kind], 'kind');
}

// ---- regional building style ----
const PAL = (stone, plaster, roof, accent, trim, pave) => ({ stone, plaster, roof, accent, trim, pave });
export const STYLES = {
  nagara: PAL('#c9b089', '#e9dfc9', '#b98a5c', '#e07a1f', '#9a4a2c', '#cbb797'),   // buff sandstone of the northern plains and central India
  dravida: PAL('#b3a896', '#e6dcc4', '#a8805a', '#c7392f', '#f1ead8', '#bfb5a2'),   // granite of the south
  kerala: PAL('#a8674a', '#efe6d2', '#8a4a35', '#c9a13a', '#5a3b26', '#b89a78'),   // laterite, whitewash, timber and clay tiles
  kalinga: PAL('#b78f6e', '#e0cfb4', '#a67c5b', '#c8472d', '#7d4a35', '#c4ab8c'),   // khondalite of Odisha
  bengal: PAL('#b5553a', '#ead9c0', '#9c4a34', '#d3a03a', '#7a3524', '#c9a98a'),   // brick and terracotta
  assam: PAL('#c9c1ad', '#f0ead9', '#a3463a', '#d1a12c', '#6b4a33', '#bfb39a'),   // plastered walls, timber, red tin roofs
  himalaya: PAL('#8f8a80', '#e8e1d2', '#4f5357', '#b5482f', '#6a4a33', '#a9a294'),   // grey stone, timber and slate
  tibetan: PAL('#e9e2d0', '#f3eee0', '#7a2f27', '#e0b13a', '#7a2f27', '#b9ae9a'),   // whitewash with dark red bands
  maru: PAL('#d9b877', '#efe0bd', '#c99a5c', '#c8552b', '#b5653a', '#d6bf93'),   // yellow and red sandstone of the west
  deccan: PAL('#6b655e', '#e3d8c2', '#9a5a40', '#d9731f', '#8a7a66', '#a59d90')   // dark basalt
};
const STATE_STYLE = { 'Tamil Nadu': 'dravida', 'Andhra Pradesh': 'dravida', Telangana: 'dravida', Karnataka: 'dravida', Puducherry: 'dravida', Kerala: 'kerala', Lakshadweep: 'kerala', 'Andaman & Nicobar': 'kerala', Odisha: 'kalinga', 'West Bengal': 'bengal', Tripura: 'bengal',
  Assam: 'assam', Meghalaya: 'assam', Manipur: 'assam', Mizoram: 'assam', Nagaland: 'assam', 'Himachal Pradesh': 'himalaya', Uttarakhand: 'himalaya', 'Jammu & Kashmir': 'himalaya', Ladakh: 'tibetan', Sikkim: 'tibetan', 'Arunachal Pradesh': 'tibetan',
  Rajasthan: 'maru', Gujarat: 'maru', 'Dadra and Nagar Haveli and Daman and Diu': 'maru', Maharashtra: 'deccan', Goa: 'deccan' };
// Pure: the style key and its palette. The hills of north Bengal build as the Himalaya does, not as the delta.
// Mahe belongs to Puducherry and stands on the Kerala coast. alt: the height of the sight, where the caller knows it (the plain below the hills builds as Bengal does).
export function styleOf(row, state, alt) { const key = state === 'Puducherry' && row[LON] < 76 ? 'kerala' : state === 'West Bengal' && row[LAT] > 26.75 && !(alt < 400) ? 'himalaya' : STATE_STYLE[state] || 'nagara'; return { key, ...STYLES[key] }; }

// ---- which state a point is in ----
// states: the list in assets/india.json ({ n, p: rings of [lon, lat] }). A sight on a jetty, an islet or a reef lies outside every
// outline: it gets the state of the nearest outline point (the nearest centre would put Haji Ali in Daman), unless the boundary line of
// another state passes more than a kilometre nearer than that state's own (Tharangambadi lies 300 m off the Tamil Nadu line, and the
// nearest corner point belongs to the Karaikal enclave).
// Four small territories that the outlines in assets/india.json miss: Diu has no ring of its own, the Lakshadweep islands have one (at Minicoy), and the
// rings of Mahe and Yanam do not hold their towns. Two more boxes stand for the village of Dadra, which has no ring, and for the north of Daman, which its
// seven-point ring cuts off. Tested before the outlines; the same rule as territory() in js/nearby.js.
export const territory = (lat, lon) => (lat > 20.69 && lat < 20.745 && lon > 70.86 && lon < 71.02) || (lat > 20.305 && lat < 20.335 && lon > 72.955 && lon < 72.985) || (lat > 20.44 && lat < 20.468 && lon > 72.825 && lon < 72.87) ? 'Dadra and Nagar Haveli and Daman and Diu' : lon < 74.2 && lat > 8 && lat < 12.6 ? 'Lakshadweep' : (lat > 11.6935 && lat < 11.708 && lon > 75.526 && lon < 75.546) || (lat > 16.685 && lat < 16.75 && lon > 82.2 && lon < 82.24) ? 'Puducherry' : '';
// The small territories lie inside the coarse outline of the state around them, so their own rings are tried first.
const ENCLAVE = /^(Puducherry|Dadra and Nagar Haveli and Daman and Diu|Chandigarh|Delhi)$/, ORDER = new WeakMap();
export const enclavesFirst = S => ORDER.get(S) || (ORDER.set(S, [...S.filter(s => ENCLAVE.test(s.n)), ...S.filter(s => !ENCLAVE.test(s.n))]), ORDER.get(S));
export function stateAt(states, lat, lon) {
  const small = territory(lat, lon); if (small) return small;
  if (!states) return '';
  for (const s of enclavesFirst(states)) for (const ring of s.p) { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside; } if (inside) return s.n; }
  let best = 1e9, name = ''; const c = Math.cos(lat * Math.PI / 180), E = {};
  for (const s of states) for (const ring of s.p) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][0] - lon) * c, ay = ring[j][1] - lat, bx = (ring[i][0] - lon) * c, by = ring[i][1] - lat, ex = bx - ax, ey = by - ay, L = ex * ex + ey * ey, t = L ? Math.max(0, Math.min(1, -(ax * ex + ay * ey) / L)) : 0, d = Math.hypot(ax + t * ex, ay + t * ey);
    if (bx * bx + by * by < best) { best = bx * bx + by * by; name = s.n; } if (!(d >= E[s.n])) E[s.n] = d;
  }
  let near = name; for (const n in E) if (E[n] < E[near]) near = n; return E[name] - E[near] > .009 ? near : name;
}

// ---- real terrain: assets/lt/<chunk>.png, 17 x 17 heights 600 m apart round every row ----
// The chunks are grey 8-bit pictures, one sight to a row of pixels, so that every file of the page is a plain media type.
// (An older set kept the same bytes in .bin files: index.json names the type in "ext".)
const io = { load: async path => { const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); }, rows: null };
export const setLoader = (load, rows) => { io.load = load; io.rows = rows || null; LT = null; CH.clear(); };   // Node: load(path) reads the file; rows may hand over the list instead of importing it
function sha256(s) {   // hex digest of an ASCII string. Written out here because crypto.subtle is missing on plain http pages.
  const K = [], H = []; for (let n = 2, i = 0; i < 64; n++) { let p = 1; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = 0; break; } if (p) { if (i < 8) H[i] = (Math.sqrt(n) % 1 * 4294967296) | 0; K[i++] = (Math.cbrt(n) % 1 * 4294967296) | 0; } }
  const L = s.length, n = ((L + 8) >> 6) + 1, m = new Int32Array(n * 16), w = new Int32Array(64), rr = (x, k) => (x >>> k) | (x << (32 - k));
  for (let i = 0; i < L; i++) m[i >> 2] |= (s.charCodeAt(i) & 255) << (24 - (i % 4) * 8); m[L >> 2] |= 128 << (24 - (L % 4) * 8); m[n * 16 - 1] = L * 8; m[n * 16 - 2] = Math.floor(L / 536870912);
  for (let b = 0; b < n; b++) {
    for (let i = 0; i < 16; i++) w[i] = m[b * 16 + i]; for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rr(c, 17) ^ rr(c, 19) ^ (c >>> 10))) | 0; }
    let [a, b2, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0; }
    [a, b2, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
export const coordsKey = rows => sha256(JSON.stringify(rows.map(r => [r[LAT], r[LON]]))).slice(0, 16);
let LT = null; const CH = new Map();
// the index of the terrain files, checked once against the list of sights that is loaded: the two are matched by row number
const ltIndex = () => LT ||= (async () => { try { const J = JSON.parse(new TextDecoder().decode(await io.load('assets/lt/index.json'))), rows = io.rows || (await import('../local.js')).LOCAL; return { ...J, ok: J.grid === 17 && J.half === 4800 && J.count === rows.length && J.coords === coordsKey(rows) }; } catch (e) { Promise.resolve().then(() => { LT = null; }); return { ok: false }; } })();   // a failed load is not remembered: the next sight tries again
// the bytes of a grey 8-bit PNG, read exactly (no canvas: a canvas may apply colour management). Where the browser cannot inflate, the picture is drawn instead.
async function grey(u) {
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), idat = []; let p = 8, w = 0, h = 0;
  while (p + 12 <= u.length) { const n = dv.getUint32(p), t = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
    if (t === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); if (u[p + 16] !== 8 || u[p + 17] !== 0 || u[p + 20] !== 0) throw new Error('not a plain grey picture'); }
    else if (t === 'IDAT') idat.push(u.subarray(p + 8, p + 8 + n)); else if (t === 'IEND') break; p += 12 + n; }
  if (typeof DecompressionStream === 'undefined') {   // older browsers
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0); const d = cx.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let q = 0; q < o.length; q++) o[q] = d[q * 4]; return o;
  }
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), out = new Uint8Array(w * h);
  if (raw.length < (w + 1) * h) throw new Error('short picture');
  for (let y = 0; y < h; y++) { const f = raw[y * (w + 1)], s = y * (w + 1) + 1, o = y * w;
    for (let x = 0; x < w; x++) { const a = x ? out[o + x - 1] : 0, b = y ? out[o - w + x] : 0, c = x && y ? out[o - w + x - 1] : 0; let v = raw[s + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = v & 255; } }
  return out;
}
const chunk = (c, ext = 'bin') => { if (!CH.has(c)) CH.set(c, Promise.resolve(io.load(`assets/lt/${c}.${ext}`)).then(b => { const u = new Uint8Array(b.buffer && !(b instanceof ArrayBuffer) ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b); return ext === 'png' ? grey(u) : u; }).catch(() => { CH.delete(c); return null; })); return CH.get(c); };
const SEA = -5, LAND = 2;   // sea cells are stored at -5 m; land is kept at 2 m or more so the engine's "1.6 m or lower is sea" never bites a field
const n2 = (x, y, s) => { const h = (i, j) => { let t = Math.imul(i * 374761393 + j * 668265263 ^ s, 1274126177); t ^= t >>> 15; return (t >>> 0) / 4294967296; }, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
// 17 x 17 coarse heights to the engine's 97 x 97 grid (100 m apart, row 0 north): smooth curves through the samples, a little
// relief of our own where the land is steep (none on level ground, none near the site), and a clean sea.
// sea: whether the baker found open water in this sight's square. It tells sea from low land by the tiles themselves and stores water at -2 m or
// lower and land at 0.6 m or higher (tools/bake_local_terrain.py), so demOf passes lo <= -2. When false, any low ground is land.
export function upsample(c, seed = 1, sea = true) {
  const G = 17, N = 97, out = new Float32Array(N * N), at = (i, j) => c[Math.max(0, Math.min(G - 1, j)) * G + Math.max(0, Math.min(G - 1, i))], cr = (p0, p1, p2, p3, t) => p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / 6, y = j / 6, a = Math.min(G - 2, Math.floor(x)), b = Math.min(G - 2, Math.floor(y)), u = x - a, v = y - b, row = q => cr(at(a - 1, b + q), at(a, b + q), at(a + 1, b + q), at(a + 2, b + q), u);
    const lo = Math.min(at(a, b), at(a + 1, b), at(a, b + 1), at(a + 1, b + 1)), hi = Math.max(at(a, b), at(a + 1, b), at(a, b + 1), at(a + 1, b + 1));
    out[j * N + i] = Math.max(lo, Math.min(hi, cr(row(-1), row(0), row(1), row(2), v)));   // held between its four neighbours: no dips below a plain, no humps in the sea
  }
  const sm = Float32Array.from(out);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, h = sm[q]; if (h <= .3) { out[q] = sea ? SEA : LAND; continue; }
    const gx = (sm[j * N + Math.min(N - 1, i + 1)] - sm[j * N + Math.max(0, i - 1)]) / 200, gy = (sm[Math.min(N - 1, j + 1) * N + i] - sm[Math.max(0, j - 1) * N + i]) / 200, d = Math.hypot(i - 48, j - 48) * 100, f = Math.min(1, Math.max(0, (d - 260) / 600));
    out[q] = Math.max(LAND, h + Math.min(34, Math.hypot(gx, gy) * 150) * f * f * (3 - 2 * f) * ((n2(i / 4.6, j / 4.6, seed) - .5) * 1.4 + (n2(i / 2.1, j / 2.1, seed + 7) - .5) * .7));
  }
  // a pin that falls in the sea (a rock, a jetty, a sea fort) stands on an islet just above the water
  if (out[48 * N + 48] <= 0) for (let j = 47; j <= 49; j++) for (let i = 47; i <= 49; i++) out[j * N + i] = LAND + .2;
  return out;
}
export const flatDem = h => new Float32Array(9409).fill(Math.max(LAND, h || 0));
// the added sights of js/local_more.js come after those of js/local.js and carry their land with them
let MORE = null; const more = () => MORE ||= import('../local_more.js').then(m => Uint8Array.from(atob(m.LAND), c => c.charCodeAt(0)), () => null);
// Async: { dem, ok } for row i. ok is false when the terrain files do not belong to the loaded list or a file is missing: the caller then shows flat land and says so.
// seed: what the invented fine relief is drawn from. placeFor passes the sight's own seed, so the land stays the same when the list is baked anew.
export async function demOf(i, seed = i * 7919 + 13) {
  const J = await ltIndex(); if (!J.ok || !(i >= 0)) return { dem: null, ok: false };
  const own = i >= J.count, B = own ? await more() : await chunk(J.keyed ? `${Math.floor(i / J.chunk)}${J.chunk === 256 ? '' : '-' + J.chunk}.${J.coords}` : Math.floor(i / J.chunk), J.ext === 'png' ? 'png' : 'bin'), o = (own ? i - J.count : i % J.chunk) * J.bytes; if (!B || B.length < o + J.bytes) return { dem: null, ok: false };
  const lo = (B[o] | B[o + 1] << 8) << 16 >> 16, span = B[o + 2] | B[o + 3] << 8, c = new Float32Array(289); for (let q = 0; q < 289; q++) c[q] = lo + B[o + 4 + q] / 255 * span;
  return { dem: upsample(c, seed, lo <= -2), ok: true };
}

// ---- setting: what the land around the sight is like ----
const TREES = { none: [], scrub: ['bush'], conifer: ['pine', 'pine', 'cypress', 'tree', 'bush'], dry: ['dry', 'dry', 'bush'], palm: ['palm', 'palm', 'tree', 'bush'], lush: ['tree', 'tree', 'palm', 'bush'], broad: ['tree', 'tree', 'bush'] };
// Pure. dem: the 97 x 97 grid. Returns alt (m), relief (range of land heights within 1.5 km), slope (mean rise over run within 600 m), coast (sea
// within 3 km), seaKm, seaDir (bearing of the sea in degrees, north 0, east 90), high, wet, dry, biome, trees (kit models to plant) and ground colours.
export function settingOf(dem, lat, lon) {
  const N = 97, alt = dem[48 * N + 48]; let lo = 1e9, hi = -1e9, sea = 0, sx = 0, sy = 0, near = 1e9, sl = 0, sn = 0;
  for (let j = 18; j <= 78; j++) for (let i = 18; i <= 78; i++) { const d = Math.hypot(i - 48, j - 48) * 100, h = dem[j * N + i]; if (d > 3000) continue; if (h <= 0) { sea++; sx += i - 48; sy += j - 48; if (d < near) near = d; continue; } if (d <= 1500) { if (h < lo) lo = h; if (h > hi) hi = h; }
    if (d <= 600 && i > 0 && j > 0) { const a = dem[j * N + i - 1], b = dem[(j - 1) * N + i]; if (a > 0 && b > 0) { sl += Math.hypot(h - a, h - b) / 100; sn++; } } }
  const relief = hi > lo ? Math.round(hi - lo) : 0, slope = sn ? sl / sn : 0, coast = sea >= 150, high = alt >= 2500;
  const wet = (lat < 12.9 && lon < 77.4) || (lat < 20.5 && lon < 74.6 && lon > 72.5 && lat >= 12.9) || (lon > 89.6 && lat < 29.6 && lat > 21.5) || (lat > 26.3 && lon > 88 && lon <= 89.6) || (lon > 92 && lat < 14.5);   // Kerala and the far south-west, the Konkan and the windward Ghats, the north-east and north Bengal, the Andamans
  const desert = lon < 74.5 && lat > 23.5 && lat < 30 && alt < 600, coldDesert = alt > 2800 && lat > 31 && lon > 75.8 && lon < 80.2, dry = desert || coldDesert;
  const biome = alt >= 3500 ? 'alpine' : alt >= 1800 || relief >= 500 ? 'mountain' : coast && alt < 80 ? 'coast' : desert ? 'desert' : alt >= 600 || relief >= 150 ? 'hills' : wet ? 'wet' : 'plain';
  const flora = alt >= 3800 ? 'none' : coldDesert || alt >= 3200 ? 'scrub' : alt >= 1500 ? 'conifer' : desert ? 'dry' : coast || lat < 13 ? 'palm' : wet ? 'lush' : 'broad', trees = TREES[flora];
  const ground = biome === 'alpine' ? '#9a9482' : desert ? '#c9ad7c' : coldDesert ? '#b3a384' : biome === 'coast' ? '#a9a66c' : biome === 'mountain' ? '#7a8f57' : wet ? '#648c44' : biome === 'hills' ? '#78904e' : '#8a9958';
  return { alt: Math.round(alt), relief, slope: +slope.toFixed(3), coast, seaKm: coast ? +(near / 1000).toFixed(1) : null, seaDir: coast ? Math.round((Math.atan2(sx, -sy) * 180 / Math.PI + 360) % 360) : null, high, wet, dry, biome, flora, trees,
    ground, grass: desert ? '#8f9650' : alt >= 3200 ? '#86905e' : '#6f8f45', shore: desert || coast ? '#cdb88c' : alt >= 1800 ? '#9d988a' : '#b3a67f', rock: alt >= 3200 || coldDesert ? '#8d8777' : desert ? '#a88b66' : '#7f796c' };
}

// ---- weather to borrow, and small helpers ----
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
// the nearest headline place within 120 km whose height is within 400 m of the sight's: its climate is close enough to borrow
export function weatherFrom(lat, lon, alt) { let best = null; for (const p of PLACES) { const c = CLIMATE[p.id]; if (!c || Math.abs(c.alt - alt) > 400) continue; const d = km(lat, lon, p.lat, p.lon); if (d <= 120 && (!best || d < best.km)) best = { id: p.id, n: p.n, km: d }; } return best && { ...best, km: Math.round(best.km) }; }
const nearestAlt = (lat, lon) => { let best = 1e9, alt = 0; for (const p of PLACES) { const d = km(lat, lon, p.lat, p.lon); if (d < best && CLIMATE[p.id]) { best = d; alt = CLIMATE[p.id].alt; } } return best <= 120 ? alt : 0; };
export const seedOf = row => hash(row[QID] ? 'Q' + row[QID] : `${row[NAME]}|${row[LAT]},${row[LON]}`);
const CAT = { monument: 'monument', worship: 'temple', museum: 'city', nature: 'mountain', view: 'mountain', water: 'water', beach: 'beach', wild: 'wild', fun: 'city', other: 'city' }, STAY = { monument: 2, worship: 1, museum: 1.5, nature: 2, view: 1, water: 1.5, beach: 2, wild: 3, fun: 2, other: 1 };

// A number that changes when anything a visitor could see or bump into changes: tools/check_local.mjs builds every scene twice and compares.
export function signature(k, r) {
  let h = 2166136261; const add = v => { h = Math.imul(h ^ (Math.round((v === v ? v : -7777) * 1000) | 0), 16777619); };
  for (const m of Object.keys(k.b).sort()) { const P = k.b[m].p; add(P.length); for (let i = 0; i < P.length; i++) add(P[i]); }
  for (const [n, L] of k.inst) { add(n.length * 31 + L.length); for (const q of L) for (const v of q) add(v); }
  for (const s of [r.start, ...r.stops]) for (const v of s) add(v); for (const s of k.solids) for (const v of s) add(v); for (const f of k.floors) for (let j = 0; j < 6; j++) add(f[j]);
  return h >>> 0;
}
// Builds one scene into kit k. Used twice for every visit: once here to learn the stops and the words, once by the walk-through itself.
function run(k, p, o) {
  const g = context(k, p, { ...o, snow: !!(p.opt && p.opt.snow) }), r = finish(k, p, g, ARCH[o.key](k, p, g));
  r.label = r.label || o.label; return r;
}
// archetypes that are a piece of country more than a set of buildings: the note of the walk-through words itself to suit
// A sight whose own words speak of ruin still gets a whole building of its kind, unless its builder draws the ruin (its label then says "ruined", or it returns ruin: 1).
// The note inside owns up to that. Only words about the present state count: "remains of" alone also means a burial, so it counts in a name only.
const RUINED = /\b(?:in (?:total |complete |utter )?ruins|ruins? of|(?:temple|fort|church|palace|monastery|mosque|castle|fortress|city|stupa) ruins|(?:a|small|old) ruin\b|only ruins remain|in shambles|(?:all |has |have )fallen down|ruined|ruinous|now (?:a |in |lies in |lying in )?ruin\w*|abandoned|abondoned|roofless|derelict|dilapidated|crumbling|nothing (?:much )?(?:is |was )?left|little (?:is |was )?left)\b/i,
  WHOLE = new Set([...FAITH, 'shrine', 'fort', 'palace', 'tomb', 'gate', 'tower', 'stepwell', 'house', 'museum', 'hall', 'market', 'station', 'campus', 'lighthouse']);
export const saysRuin = row => RUINED.test(`${row[NAME]}. ${row[DESC] || ''}`) || /^(?:the )?(?:remains|remnants) of\b|\bruins$/i.test(row[NAME]);   /* also a name that ends in "ruins" */
const OPEN_AIR = ['lake', 'waterfall', 'dam', 'ghat', 'spring', 'garden', 'island', 'cave', 'peak', 'pass', 'forest', 'wild', 'zoo', 'golf', 'beach', 'viewpoint', 'bridge', 'cemetery'];
// Async: the place object the walk-through takes. i: row number; row: the row itself; extra: { id, st, cat, stay, hrs } from the caller
// (js/nearby.js knows the id and the state). Never throws for a bad builder: the sight then gets the plain fallback and says so in gen.fallback.
// The picture key and the name of a sight's typical model without building it, for the lists (js/nearby.js). The height is that of the nearest headline
// place, not of the sight's own land, so in the few regions whose style turns on the height it can differ from what placeFor picks.
export function pictureOf(row, st = '') { const c = classify(row), s = styleOf(row, st, nearestAlt(row[LAT], row[LON])); return { key: resolve(c.arch, c.variant, s.key).key, label: labelOf(c.arch, c.variant, s.key) }; }
export async function placeFor(i, row, extra = {}) {
  const lat = row[LAT], lon = row[LON], st = extra.st || '', D = await demOf(i, seedOf(row)), dem = D.ok ? D.dem : flatDem(nearestAlt(lat, lon)), set = settingOf(dem, lat, lon), style = styleOf(row, st, set.alt), c = classify(row), seed = seedOf(row);
  const size = Math.max(0, Math.min(1, (row[SCORE] - 10) / 70)), info = { row: { name: row[NAME], desc: row[DESC] || '', kind: row[KIND], score: row[SCORE], un: !!row[UN], wv: row[WV] || '', src: row[14] || '' }, arch: c.arch, variant: c.variant, why: c.why, style, set, size };
  const p = { id: extra.id || 'L' + (row[QID] || `${lat.toFixed(4)},${lon.toFixed(4)}`), n: row[NAME], st, lat, lon, cat: extra.cat || CAT[row[KIND]] || 'city', d: row[DESC] || '', kind: row[KIND], local: true, scene: 'local', opt: set.alt >= 1500 && lat > 26 ? { snow: 1 } : {},
    best: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], hrs: extra.hrs || [9, 17.5], stay: extra.stay || STAY[row[KIND]] || 1, dem, at: row[AT] || '' };
  let res = resolve(c.arch, c.variant, style.key), o = { ...info, key: res.key, label: labelOf(c.arch, c.variant, style.key) }, r, failed = '';
  let k0 = new Kit(seed);
  try { r = run(k0, p, o); } catch (e) {   // a builder that throws must not cost the visitor the sight
    failed = `${res.key}: ${e.message}`; if (extra.strict) throw e; res = { key: FAITH.includes(c.arch) || c.arch === 'shrine' ? 'shrine' : 'site', fallback: true }; if (res.key === o.key) res.key = 'site'; o = { ...info, key: res.key, label: LABELS[res.key] }; r = run(k0 = new Kit(seed), p, o);
  }
  if (!D.ok) r.see = r.see.map(([t, s], i) => [t, i && (/\bland data\b/i.test(s) || /\breal\b/i.test(s) && /\b(land|terrain|hills?|slopes?|heights?|ground)\b/i.test(s)) ? 'The land around this sight could not be loaded, so this model stands on flat ground.' : s]);
  p.build = (k, q) => run(k, q, o); p.see = r.see;
  // 'The buildings are a typical lake' would read oddly: for places that are not buildings the sentence speaks of the site instead
  const wx = D.ok ? weatherFrom(lat, lon, set.alt) : null;   // each sentence is whole by itself, so that it can be translated (js/i18n.js)
  const note = [D.ok ? 'The land is real at coarse detail (one height every 600 m).' : 'The terrain for this sight could not be loaded, so the land is shown flat.', OPEN_AIR.includes(c.arch) && !res.fallback ? `The site itself is a typical ${r.label} for this region, not copied from this place.` : `The buildings are a typical ${r.label} for this region, not copied from this place.`];
  if (r.note && (D.ok || !/\bland data\b/i.test(r.note))) note.push(r.note); if (WHOLE.has(res.key.split(':')[0]) && !r.ruin && !/\bruin/i.test(r.label) && saysRuin(row)) note.push('Its description speaks of ruin or abandonment. The model does not show that: it shows a whole building of the kind.');
  if (p.at) note.push(`The land shown is the land around ${p.at}, not this exact spot.`);
  p.gen = { arch: c.arch, variant: c.variant, why: c.why, key: res.key, fallback: res.fallback, failed, style: style.key, setting: set, label: r.label, note: note.join(' '), seed, wxFrom: wx, people: Number.isFinite(r.people) ? Math.max(0, Math.min(40, Math.round(r.people))) : Math.round(6 + 24 * size), terrain: D.ok, warn: r.warn || [] };
  if (extra.strict) p.gen.sig = signature(k0, r);
  return p;
}
export { firstText, hash, clean };
