#!/usr/bin/env python3
"""Turns the research notes in data/*.json into js/fees.js (ticket prices and practical rules for each place).

The notes were gathered by web search in December 2026. Every figure carries the source it was read from, and
all of them were read from search-result text, not from the opened page, so the page tells visitors to confirm.
Edit the JSON files (or the ASI table below) and run:  python3 tools/build_info.py
"""
import json, os, re, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda f: json.load(open(f'{ROOT}/data/{f}', encoding='utf-8')) if os.path.exists(f'{ROOT}/data/{f}') else None
mon, nat, rul = D('fees_monuments.json'), D('fees_nature.json'), D('permits_kids.json')
def first(s, n=170):
    """The opening sentence or two of a note, cut at a sentence end where possible."""
    s = re.sub(r'\s+', ' ', (s or '').replace('Rs ', '₹').replace('Rs.', '₹')).strip()
    s = re.sub(r'\s*\((?:https?://[^)]*)\)', '', s)
    if len(s) <= n: return s
    cut = s[:n]; k = max(cut.rfind('. '), cut.rfind('; '))
    return (cut[:k + 1] if k > 60 else cut[:cut.rfind(' ')] + '…').strip()
KIND = {'official': 'official site', 'news': 'news report', 'medical': 'medical body'}
kind = lambda k: KIND.get((k or '').split(' ')[0], 'travel site')
empty = lambda s: not s or re.match(r'(not |none |no )', s.strip().lower()) is not None
A40 = [['Indian, SAARC and BIMSTEC adult', 40], ['Other foreign adult', 600]]
A35 = [['Indian, SAARC and BIMSTEC adult, cash', 40], ['The same, paid online', 35], ['Other foreign adult, cash', 600], ['The same, paid online', 550]]
A50 = [['Indian, SAARC and BIMSTEC adult, cash', 50], ['The same, paid online', 35], ['Other foreign adult, cash', 600], ['The same, paid online', 550]]
U15 = 'Under 15: free'
BIEN = 'News reports say the usual ticket is suspended here from 4 December 2026 to 21 March 2027, and an India Biennale day pass (₹100) is needed instead.'
NOFEE = 'Ticketed, but no current official price was found. Travel sites disagree, so no figure is shown.'
# Archaeological Survey of India sites: place id, name in the notes, rows, children, note, warning
ASI = [
    ('agrafort', 'Agra Fort', [['Indian adult', 50], ['Foreign adult', 650]], U15, 'Includes the Agra Development Authority charge. On Fridays ₹40 and ₹600.', ''),
    ('fatehpur', 'Fatehpur Sikri', [['Indian, SAARC and BIMSTEC adult', 50], ['Other foreign adult', 610]], '', '', ''),
    ('redfort', 'Red Fort', A50, U15, 'The museums inside are charged separately. No official figure was found for them.', BIEN),
    ('qutub', 'Qutub Minar', A50, U15, '', BIEN),
    ('humayun', "Humayun's Tomb", A50, U15, '', BIEN),
    ('khajuraho', 'Khajuraho western group', A40, U15, 'Western group of temples. Cash prices.', ''),
    ('sanchi', 'Sanchi', A40, U15, '', ''),
    ('bhimbetka', 'Bhimbetka', [], '', 'The Archaeological Survey lists the rock shelters as not ticketed, but travel sites report a charge at the gate and disagree on the amount. Carry cash.', ''),
    ('gwalior', 'Gwalior Fort monuments', [], '', NOFEE, ''),
    ('konark', 'Konark Sun Temple', A35, U15, '', ''),
    ('nalanda', 'Nalanda', [['Indian, SAARC and BIMSTEC adult', 25], ['Other foreign adult', 300]], U15, 'From a listing on the Archaeological Survey website, not the monument’s own page.', ''),
    ('sarnath', 'Sarnath', [], '', 'The excavated site is ticketed, but no current price was found.', ''),
    ('ajanta', 'Ajanta', A35, U15, '', ''),
    ('ellora', 'Ellora', A35, U15, '', ''),
    ('elephanta', 'Elephanta', A35, U15, 'This is the cave ticket only. The ferry is extra.', ''),
    ('hampi', 'Hampi', A40, U15, 'Cash prices.', ''),
    ('badami', 'Badami', [], '', 'The caves are ticketed, but no current price was found.', ''),
    ('golgumbaz', 'Gol Gumbaz', [], '', 'Ticketed, but no current price was found.', ''),
    ('charminar', 'Charminar', [['Indian, SAARC and BIMSTEC adult', 25], ['Other foreign adult', 300]], '', 'From a listing on the Archaeological Survey website.', ''),
    ('golconda', 'Golconda Fort', [], '', NOFEE, ''),
    ('mahabalipuram', 'Mahabalipuram', [['Indian, SAARC and BIMSTEC adult', 40], ['The same, paid online', 35], ['Other foreign adult', 600]], U15, '', ''),
    ('ranikivav', 'Rani ki Vav', A40, U15, 'Cash prices.', ''),
    ('chittor', 'Chittorgarh Fort', A40, U15, '', ''),
    ('kumbhalgarh', 'Kumbhalgarh Fort', A40, '', '', ''),
    ('leh', 'Leh Palace', [], '', NOFEE, ''),
]
F = {}
site = {s['name']: s for s in mon['asi_sites']}
for pid, name, rows, child, note, warn in ASI:
    s = site[name]
    F[pid] = {'rows': rows, 'child': child, 'note': note, 'warn': warn, 'asOf': '', 'src': first(s['source_name'], 90), 'url': s['source_url'], 'kind': 'official site'}
taj = [r for r in mon['asi_rules'] if r['what'].startswith('Taj Mahal - Indian')][0]
F['taj'] = {'rows': [['Indian adult', 50], ['SAARC and BIMSTEC adult', 540], ['Other foreign adult', 1100], ['Main mausoleum, extra for everyone', 200]], 'child': U15, 'note': 'Booking online takes ₹5 off an Indian ticket.', 'warn': '', 'asOf': '', 'src': first(taj['source_name'], 90), 'url': taj['source_url'], 'kind': 'official site'}
# Other places and activities. Written by hand from the notes in data/fees_monuments.json and data/fees_nature.json, keeping to
# what the sources were seen to say; the source name, link and kind are taken from the note with the same id.
# rows are [what, rupees, unit]; n = note, w = where sources disagree or are weak, s = season, c = closed, b = booking, a = date of the price.
PP, PV = 'per person', 'per vehicle'
C = {
 'amber': dict(rows=[['Indian adult', 200], ['Foreign adult', 1000]], n='Reported student prices: ₹50 for Indian and ₹500 for foreign students.', w='News reports say Rajasthan raised its monument prices from 1 January 2026, but no official rate card was seen, and older pages show lower prices.', a='1 January 2026'),
 'hawamahal': dict(rows=[['Indian adult', 100], ['Foreign adult', 600]], n='The same prices are reported for Jantar Mantar, Albert Hall Museum and Nahargarh Fort.', w='Some travel sites still list older, lower prices.', a='1 January 2026'),
 'udaipur': dict(rows=[['City Palace Museum, adult (18 and over)', 400], ['Child, 5 to 18', 150]], child='Under 5: free', n='The official e-ticket page seen gives one adult price, with no separate price for foreign visitors.', w='Many travel sites still show an older ₹300.'),
 'mehrangarh': dict(rows=[['Indian adult', 200], ['Indian student or senior', 100], ['Foreign adult, audio guide included', 800], ['Foreign student', 500], ['Lift, one way', 50]], w='Most travel sites still show older prices (₹100 and ₹600).'),
 'jaisalmer': dict(free=True, n='The fort is free to enter: people still live inside it. The Fort Palace Museum is ticketed, and most travel sites list ₹50 for Indians and ₹250 for foreigners.', w='The museum prices come from travel sites and vary.'),
 'orchha': dict(rows=[['Indian adult', 10], ['Foreign adult', 250]], n='One ticket, valid for the day, covers Raja Mahal, Jahangir Mahal, the Lakshmi Narayan Temple and the Chhatris.', w='From travel guides only. Newer listings run to about ₹40 and ₹350, so expect to pay more.'),
 'mysore': dict(rows=[['Indian adult', 120], ['Child, 10 to 18', 70], ['Foreign adult', 1000], ['Sound-and-light show in English, adult', 120], ['Sound-and-light show, child', 50]], n='The English show is reported for Thursday to Saturday at 7 pm.', a='October 2024'),
 'victoria': dict(rows=[['Gallery, Indian adult', 50], ['Gallery, SAARC nationals with passport', 100], ['Gallery, other foreign adult', 500], ['Garden only', 30]]),
 'statueunity': dict(rows=[['Entry, adult', 150], ['Entry, child 3 to 15', 90], ['Viewing gallery (entry included), adult', 380], ['Viewing gallery, child 3 to 15', 230], ['Express entry, any age', 1030]], child='Under 3: free', n='Hours shown on booking sites: 8 am to 6 pm.', w='These come from ticket listings; the official ticket page was not opened, and older posts quote lower prices.', b='News reports name soutickets.in as the online ticket site. Tickets are also sold at the visitor centre.', k='ticket site'),
 'akshardham': dict(free=True, n='Entry to the temple and its grounds is free. The exhibitions inside need a ticket.'),
 'lotus': dict(free=True, n='Open Tuesday to Sunday, 9 am to 5:30 pm by Delhi Tourism’s page, and closed on Mondays. Photography needs permission.', w='Other sites give slightly different hours.'),
 'cellular': dict(rows=[['Indian adult', 30], ['Foreign adult', 100], ['Light-and-sound show, adult', 300], ['Light-and-sound show, child 5 to 11', 150]], w='Show times differ between sources. Check on the day.'),
 'mountabu': dict(free=True, n='Dilwara temples: visitors are admitted from noon to about 5 or 6 pm, and mornings are kept for Jain worshippers. There is a strict dress code. Most sources say phones and cameras cannot be used inside.'),
 'hemis': dict(rows=[['Adult', 50]], n='The ticket covers the monastery and its museum. Hours are usually listed as 8 am to 1 pm and 2 pm to 6 pm.', w='From travel sites only, and they vary.'),
 'spiti': dict(free=True, n='Key Monastery: no entry fee, and donations are welcome. Hours are most often given as 6 am to 6 pm and can change in winter and on festival days.'),
 'tawang': dict(free=True, n='Monastery entry is free, and donations are welcome. The monastery museum has a small ticket, ₹10 to ₹30 by different accounts.'),
 'bodhgaya': dict(free=True, n='Open 6 am to 6 pm by Bihar Tourism’s page, which lists phones, cameras and electronic gadgets as prohibited inside.', w='Visitor reports describe a paid camera ticket, so the camera rule is unclear. Ask at the gate.'),
 'oldgoa': dict(free=True, n='No entry fee. Goa government timings: Sundays 10:30 am to 6:30 pm, other days 9 am to 6:30 pm. Mass times differ from visiting hours.'),
 'thanjavur': dict(free=True, n='No general entry fee. Hours are most often given as 6 am to 12:30 pm and 4 pm to 8:30 pm.'),
 'meenakshi': dict(free=True, rows=[['Special entrance, one shrine', 50], ['Special entrance, both shrines', 100]], n='General darshan is free with the normal queue. Phones must be switched off or left outside, and photos are not allowed inside.', w='Sources differ on where phones are left and what it costs.'),
 'amritsar': dict(free=True, n='Free for everyone, with no priority entry. The langar (community meal) is free and served round the clock. Cover your head, take off your shoes and wash your feet before going in.'),
 'diu': dict(rows=[['Diu Fort, Indian adult (over 15)', 100], ['Child', 75], ['Foreign adult', 200]], n='The Diu administration introduced tickets in 2025. When reported, they could be bought only by card, not with cash or UPI.', w='Older guides still say entry is free.', a='7 April 2025'),
 'unakoti': dict(free=True, n='Hours: sunrise to sunset by Incredible India; other sites give 9 am to 5:30 pm. Carry cash: the phone signal is weak in the gorge.', w='Most sources say entry is free, but one guide mentions a small cash fee.'),
 'lepakshi': dict(free=True, n='Most sources say there is no ticket for the Veerabhadra temple; small parking or camera charges may apply. Hours are most often given as 6 am to 6 pm.', w='One guide site lists ₹20 for Indians and ₹500 for foreigners instead.'),
 'ranthambore': dict(rows=[['Canter seat, Indian adult', 986.63, PP], ['Canter seat, foreign adult', 2399.63, PP], ['Gypsy seat, Indian adult', 1611.8, PP], ['Gypsy seat, foreign adult', 3024.8, PP]], n='Safari prices after the rise reported from 1 April 2026.', w='The official booking portal could not be confirmed: sources name different sites.', a='1 April 2026'),
 'corbett': dict(rows=[['Day jeep safari permit, Indian visitors', 3380, PV], ['Day jeep safari permit, foreign visitors', 6680, PV], ['Jeep hire', 3000, PV], ['Guide', 900, PV]], w='From an unofficial pricing page.', s='Zones open on different dates. A travel site gives Bijrani as 15 October 2026 to 30 June 2027.', b='A 2026 guide names corbettonline.uk.gov.in as the official portal for safari and night-stay permits.'),
 'kaziranga': dict(rows=[['Park entry, Indian visitor', 100, PP], ['Park entry, foreign visitor', 650, PP], ['Jeep hire, from (up to ₹3,200 by range)', 2200, PV], ['Road toll', 300, PV], ['Elephant safari seat, Indian visitor', 1200, PP], ['Elephant safari seat, foreign visitor', 2000, PP]], w='Entry fees agree across sites. The elephant seat does not: another site gives ₹750 and ₹1,250.', s='Reopened on 3 October 2026 for the 2026-27 season, after the monsoon closure.', a='October 2026'),
 'kanha': dict(n='No current safari price was found.', s='An MP Tourism blog gives the season as 1 October to 30 June.', c='A notice on the Madhya Pradesh forest booking portal says tiger reserves take a half day off on Wednesdays.', b='MP Forest Department portal, forest.mponline.gov.in.'),
 'bandhavgarh': dict(rows=[['Full-vehicle safari permit, premium day', 3000, PV], ['Full-vehicle safari permit, other days', 2400, PV], ['Single seat, premium day', 500, PP]], w='From the reserve’s own table for 2021-22, the latest seen. Expect higher prices now.', s='October to June, by a third-party guide.', c='A notice on the Madhya Pradesh forest booking portal says tiger reserves take a half day off on Wednesdays.', b='MP Forest Department portal, forest.mponline.gov.in.', a='2021-22'),
 'gir': dict(rows=[['Jungle Trail e-permit, Indian, weekdays', 800, 'per vehicle, up to 6 adults and 1 child'], ['Jungle Trail e-permit, Indian, weekends and festival days', 1000, PV], ['Jungle Trail e-permit, foreigner, weekdays', 7600, PV], ['Jungle Trail e-permit, foreigner, weekends and festival days', 9500, PV], ['Extra child, 3 to 12', 100, PP], ['Safari vehicle, not included in the permit', 2000, PV], ['Guide, not included in the permit', 400, PV]], w='An older document on the official site shows lower foreigner rates (₹6,400 and ₹8,000).', s='The Gir Jungle Trail is closed from 16 June to 15 October every year.', c='Devalia Safari Park is closed on Wednesdays.', b='girlion.gujarat.gov.in, which describes itself as the only official booking website.'),
 'periyar': dict(rows=[['Entry, Indian adult', 45, PP], ['Entry, foreign adult', 500, PP], ['Boat cruise on Periyar Lake, adult', 255, PP]], w='From a travel listing. No official price page was seen.', b='Forest department boat tickets are booked online through the Periyar Tiger Reserve website.'),
 'sundarbans': dict(rows=[['Entry, Indian visitor, per day', 180, PP], ['Entry, foreign visitor, per day', 1000, PP], ['Boat fee, non-AC boat', 1000, 'per boat']], w='A travel site’s account of a fee notice. No official fee list was found, and other sources differ.', b='Permits are issued by the Field Director’s office at Canning and at Sajnekhali.', a='1 September 2024'),
 'valleyflowers': dict(rows=[['Entry, Indian citizen', 200, PP], ['Entry, foreign citizen', 800, PP]], w='Outlook Traveller (2026) and several blogs give ₹150 and ₹600 for three days instead.', s='2026 season: 1 June to 31 October.', b='Permits are issued at the Forest Department check post at Ghangaria.'),
 'araku': dict(rows=[['Borra Caves, adult', 80, PP], ['Borra Caves, child', 60, PP]], n='The caves are open daily from about 10 am to 5 pm. Tickets are sold at the entrance.', w='Travel sites mostly show lower figures that look older.'),
 'wayanad': dict(rows=[['Edakkal Caves, adult, on the district tourism page', 20, PP], ['Edakkal Caves, adult, in a Kerala Tourism document of October 2023', 50, PP], ['Edakkal Caves, child', 10, PP]], w='Two official sources disagree on the adult price.', s='Entry from 8:30 am, and nobody is let up to the cave after 4 pm. Daily entry is capped at 1,920 visitors (Onmanorama, January 2026).', c='Mondays, by Onmanorama (January 2026). The district page says it is open every day.', b='Tickets at the site only.'),
 'gulmarg': dict(rows=[['Gondola phase 1, Gulmarg to Kongdoori, adult', 810, PP], ['Gondola phase 2, to the upper station, adult', 1010, PP]], w='From travel listings, and they vary (₹700 to ₹810 for phase 1).', b='Guides say tickets are sold online only, by the Jammu and Kashmir Cable Car Corporation.'),
 'kanyakumari': dict(n='No current price was found for the ferry to the Vivekananda Rock Memorial.', b='The district website says boat rides to the rock memorial, the Thiruvalluvar statue and the glass bridge can be booked online.'),
 'rann': dict(rows=[['White Rann permit, over 12 years', 100, PP], ['White Rann permit, child 6 to 12', 50, PP], ['Car (2018 rate)', 50, PV], ['Two-wheeler (2018 rate)', 25, PV]], w='The per-person prices agree across sources. The vehicle charge does not.', s='Rann Utsav 2026-27: 1 November 2026 to 7 March 2027 at Dhordo.'),
 'nohkalikai': dict(n='No current entry price was found. Listings most often give hours of about 9 am to 5 pm.'),
 'rootbridge': dict(rows=[['Entry, double-decker root bridge', 20, PP]], w='One guide says ₹50.'),
 'dudhsagar': dict(n='No current price was found for the jeep ride to the falls.', s='Jeep rides stop for the monsoon and start again around October.', b='A 2026 guide says jeep permits are released online 48 hours ahead. No official booking page was seen.'),
 'jog': dict(rows=[['Indian visitor', 20, PP], ['Foreign national', 100, PP], ['Student, 6 to 16', 10, PP]]),
 'chitrakote': dict(free=True, rows=[['Boat ride to the foot of the falls', 100, PP]], n='The viewpoint is free.', w='From a travel guide site.'),
 'darjeeling': dict(rows=[['Toy-train joy ride to Ghum, diesel (2026 special, proposed fare)', 800, PP], ['Toy-train joy ride, steam with Vistadome coach (fare set in March 2022)', 1500, PP]], b='IRCTC website or app, or any railway reservation counter.'),
 'ooty': dict(n='No current fare was found for the Nilgiri mountain train. The daily train (56136) leaves Mettupalayam at 7:10 am and reaches Ooty at about 11:55 am.', b='IRCTC.'),
 'nainital': dict(n='No current price was found for boating on the lake. Hours are most often given as 6 am to 6 pm, and night boating is not allowed.', b='At the boat counters on the lake.'),
 'srinagar': dict(rows=[['Shikara on Dal Lake, first hour', 700, 'per boat'], ['Shikara, each further hour', 400, 'per boat'], ['Shikara, full day of 6 hours', 2700, 'per boat']], n='Notified rates as reported by Greater Kashmir. The year of the notification was not stated.'),
 'sukhna': dict(n='No current boating price was found. Boating runs from about 9:30 am to 6 pm.', b='Through the CITCO app or at the lake.'),
 'alleppey': dict(rows=[['Government passenger boat, Kottayam to Alappuzha', 29, PP]], n='Houseboat prices vary by boat and season and were not collected.', b='Tickets at the State Water Transport counters at the Alappuzha and Kottayam (Kodimatha) jetties.', a='December 2025'),
 'kohima': dict(rows=[['Hornbill Festival entry, per day', 150, PP]], s='1 to 10 December 2026 at Kisama Heritage Village, about 12 km from Kohima.', a='2026'),
 'vaishno': dict(rows=[['Helicopter, Katra to Sanjichhat, one way', 2700, PP], ['Ropeway, Bhawan to Bhairon Ghati, both ways', 100, PP], ['Battery car, Adhkuwari to Bhawan', 450, PP], ['Battery car, Bhawan to Adhkuwari', 300, PP]], n='The walk itself is free.', w='The helicopter fare is from a news report of a rise announced for 1 November 2026. Blogs still quote ₹2,185 to ₹2,500.', b='The Shrine Board’s own portal, maavaishnodevi.org.'),
 'kedarnath': dict(rows=[['Helicopter from Guptkashi, one way', 6077, PP], ['Helicopter from Phata, one way', 4840, PP], ['Helicopter from Sirsi, one way', 3043, PP]], s='These are 2026 fares. The 2026 season has ended, and fares for 2027 were not seen.', b='IRCTC HeliYatra portal, heliyatra.irctc.co.in. Guides say a ₹300 convenience fee and GST are added.', a='1 April 2026'),
 'munnar': dict(rows=[['Eravikulam National Park, Indian adult', 200, PP], ['Eravikulam National Park, foreign adult', 500, PP]], n='These are for Eravikulam National Park near Munnar. It closes in February and March, when the wild goats have their young.'),
 'lakshadweep': dict(rows=[['Entry permit application', 50, PP], ['Heritage fee, over 18', 200, PP], ['Heritage fee, 12 to 18', 100, PP]], b='Official e-permit portal, epermit.utl.gov.in.', a='circular of 29 April 2026'),
}
notes_f = {r['id']: r for r in (nat or {}).get('items', [])}; notes_f.update({r['id']: r for r in mon['places']})
for pid, c in C.items():
    n = notes_f.get(pid)
    if not n: continue   # no research note behind it: leave it out
    has = bool(n.get('source_url')) and n.get('found', True)
    F[pid] = {'rows': c.get('rows', []), 'child': c.get('child', ''), 'note': c.get('n', ''), 'warn': c.get('w', ''), 'asOf': c.get('a', ''),
              'src': first(n.get('source_name'), 70) if has else '', 'url': n.get('source_url') if has else '', 'kind': (c.get('k') or kind(n.get('source_kind'))) if has else ''}
    if c.get('free'): F[pid]['free'] = True
    for k, key in (('s', 'season'), ('c', 'closed'), ('b', 'book')):
        if c.get(k): F[pid][key] = c[k]
F['elephanta'] = {**F['elephanta'], 'rows': list(F['elephanta']['rows'])}   # a list of its own: Konark, Ajanta and Ellora share theirs
F['elephanta']['rows'].append(['Ferry, Gateway of India to Elephanta and back', 260, PP])
F['elephanta'].update(closed='Mondays, for the caves and the ferry, by two travel sources.', season='Ferries are reported to stop during the monsoon. The exact months were not found.')
# Permits and published rules. The wording below was written by hand from the research notes in data/permits_kids.json,
# keeping to what each source was seen to say. Each row: rule id in the notes (or a new id with the note it draws on),
# the places it applies to, the text shown, a note when sources disagree, and optionally (source name, url, kind) when the
# sentence rests on one of the note's extra sources. Ids starting k_ are shown under "With children".
ASI_IDS = [x[0] for x in ASI if x[2]] + ['taj']
T = [
 ('p_arunachal', ['tawang', 'ziro'], 'Indian citizens need an Inner Line Permit to enter Arunachal Pradesh, Tawang included, from the state’s e-ILP portal or at the entry gates. Foreigners need a Protected Area Permit and must travel in a group of two or more.', 'The permit fee differs by source (₹100, or ₹300 to ₹500). Check the official portal.'),
 ('p_nagaland', ['kohima'], 'Indian visitors need an Inner Line Permit, applied for online at ilp.nagaland.gov.in. Foreigners need a Protected Area Permit again since December 2024. Reports from November 2026 describe one exception: a 20-day window each year, 26 November to 15 December, around the Hornbill Festival.', 'Reported fees differ.'),
 ('p_mizoram', ['reiek'], 'Everyone from outside Mizoram needs an Inner Line Permit, applied for online at ilp.mizoram.gov.in before entering the state, according to the state tourism site. Foreigners need a Protected Area Permit through the e-FRRO portal, in force since 17 December 2024.', 'The Aizawl district site also describes temporary permits issued at Lengpui airport. No current fee was found.'),
 ('p_manipur', ['loktak'], 'Indian visitors need an Inner Line Permit, from manipurilponline.mn.gov.in or a permit counter. The tourist permit is valid for 30 days and costs ₹100. Foreigners need a Protected Area Permit since 17 December 2024.', ''),
 ('p_sikkim', ['gangtok'], 'Foreign nationals need a Restricted Area Permit for any part of Sikkim, and a January 2026 report says it is now issued online only, through the e-FRRO portal. Travel guides say Indians need no permit for Gangtok but do need one for Nathu La, Tsomgo Lake and North Sikkim. Every tourist pays a ₹50 fee through the hotel, reported since March 2025.', ''),
 ('p_ladakh', ['pangong', 'nubra'], 'Deccan Herald reports that Indian citizens no longer need an Inner Line Permit for Ladakh’s protected areas, Pangong Lake included. Travel guides say an environment fee is paid online instead, and the receipt carried with photo ID. Foreigners still need a Protected Area Permit, which guides say is arranged through a Leh travel agent for groups of two or more.', 'Some 2026 guides still say Indians need a permit for Pangong and Nubra, and the fee amounts are not confirmed. Ask in Leh before you set out.'),
 ('p_spiti', ['spiti'], 'Parts of the road from Kinnaur into Spiti are protected areas. The district’s page says foreigners need a Protected Area Permit, issued by the district and sub-divisional magistrates, and names Khab, Samdo, Dhankar, Tabo and Kaza. Travel guides say Indian citizens need no permit and only show photo ID at the check posts.', 'Official pages disagree on whether Kaza itself needs the permit and on the smallest group allowed.'),
 ('p_lakshadweep', ['lakshadweep'], 'Everyone who is not an islander, Indian or foreign, needs an entry permit, issued online at epermit.utl.gov.in. Reports from 2026 say to apply at least 14 days before travel and that the permit is valid for up to 30 days.', ''),
 ('p_andaman', ['radhanagar', 'cellular'], 'Indian nationals need no permit for the Andaman Islands, but tribal reserve areas are closed to all visitors. A tourism department notice says foreigners need no Restricted Area Permit for 29 listed islands, an exemption valid to 31 December 2027.', 'The list of islands was not seen, so confirm that the ones you plan to visit are on it.'),
 ('p_meghalaya', ['rootbridge', 'nohkalikai', 'dawki'], 'Meghalaya has no Inner Line Permit. Since 2025 every hotel and homestay must register its guests through the state tourism app, and the tourism website asks travellers to register on the Meghalaya Tourism app. A wider visitor registration system was still only a proposal in July 2026.', ''),
 ('p_tripura', ['unakoti'], 'No permit requirement was found for Tripura. The Arunachal Pradesh Police permit page says the earlier Protected Area Permit rule has been lifted for Tripura.', 'One travel site says foreigners still need a permit. No Tripura government page was found.'),
 ('p_kedarnath', ['kedarnath', 'badrinath', 'gangotri', 'yamunotri'], 'Registration is compulsory for the Char Dham Yatra, which includes Kedarnath and Badrinath. Register on registrationandtouristcare.uk.gov.in or its app, and carry the slip with its QR code and an ID. In 2026 Kedarnath opened on 22 April and Badrinath on 23 April.', 'Reports differ on whether a small registration fee applies.'),
 ('p_valley', ['valleyflowers'], 'Most reports give the 2026 season as 1 June to 31 October. Every visitor needs an entry permit from the Forest Department check post near Ghangaria, shown with photo ID. Entry is from 7 am to 2 pm, everyone must be out by 5 pm, and nobody may camp inside.', 'Fees are given as ₹200 (₹800 for foreigners) by some guides and ₹150 (₹600) by others.'),
 ('p_vaishno', ['vaishno'], 'Every pilgrim must register with the Shrine Board, online at maavaishnodevi.org or at counters in Katra, and carry the RFID Yatra card. Rules reported in December 2025: start the walk within 12 hours of getting the card and be back in Katra within 24 hours.', ''),
 ('p_sabarimala', ['sabarimala'], 'Darshan is by free Virtual Queue booking at sabarimalaonline.org. The 2026-27 season began on 16 November, with Mandala Pooja on 27 December 2026 and Makaravilakku on 14 January 2027. On the entry of women aged 10 to 50: the Supreme Court lifted the restriction in 2018, a nine-judge bench reserved its verdict on the wider questions on 14 May 2026, and no verdict had been found reported by 24 December 2026.', 'This may have changed since. Check the current position, and the spot-booking rules, before you travel.'),
 ('p_tirupati', ['tirupati'], 'Two routes are reported. Free Sarva Darshan uses tokens issued in person at counters in Tirupati against original Aadhaar. Special Entry Darshan costs ₹300 and is booked online about three months ahead, when the monthly quota is released. Demand is heavy, and the temple trust has warned about fake booking sites.', 'Sources name different booking sites. Use only the one linked from the temple trust.'),
 ('p_rann', ['rann'], 'A permit is needed to enter the White Rann, bought online or at the Bhirandiyara check post on the road to Dhordo. Rann Utsav 2026-27 runs from 1 November 2026 to 7 March 2027.', 'No official fee list for this season was found.'),
 ('p_sundarbans', ['sundarbans'], 'The tiger reserve’s website says foreigners need a special permit. Travel guides say permits are needed for the reserve and the Sajnekhali sanctuary, from the Field Director’s office at Canning or the forest office at Sajnekhali, and that every boat must carry a guide.', 'Fees differ widely between sources, and a seasonal closure was reported, so check before booking.'),
 ('p_kashmir', ['srinagar', 'gulmarg', 'vaishno', 'leh', 'pangong', 'hemis', 'patnitop', 'pahalgam', 'sonamarg', 'nubra'], 'Phones: a Greater Kashmir report says prepaid SIM cards from other states do not work in Jammu and Kashmir. Travel guides say postpaid connections do work, and that the same applies in Ladakh.', 'Not confirmed from an official notice.'),
 ('k_rafting', ['rishikesh'], 'Rafting: Uttarakhand Tourism’s own FAQ says you must be 15 or older to take part in any adventure sport. Most Rishikesh rafting operators state 14 as their minimum age.', 'The rafting rules themselves were not found. Ask the operator.'),
 ('k_altitude', ['leh', 'pangong', 'hemis', 'nubra'], 'The Leh district administration says everyone arriving in Leh must rest for at least 48 hours before going higher, to Khardung La or Pangong Lake.', ''),
 ('k_ladakhpolice:k_altitude', ['leh', 'pangong', 'hemis', 'nubra'], 'Ladakh Police say young children should not be taken to high places such as Nubra or Pangong without proper acclimatisation.', '', ('Ladakh Police, tourist safety', 'https://police.ladakh.gov.in/pages/touristsafety.html', 'official site')),
 ('k_uiaa:k_altitude', ['@3000'], 'The mountaineering federation UIAA’s medical advice on children at altitude says that there are no conclusive data for young children, that the risk is higher for babies, and that nights above 3,000 to 4,000 m are generally best left until school age. Ask a doctor before you travel.', '', ('UIAA Medical Commission, Children at altitude', 'https://www.theuiaa.org/children-at-altitude/', 'medical body')),
 ('k_kedarnath', ['kedarnath', 'badrinath', 'gangotri', 'yamunotri'], 'The Uttarakhand Health Department’s Char Dham advisory warns that pilgrims will be above 3,000 m in extreme cold. It says to spend 24 to 48 hours in Haridwar or Rishikesh first and to have a health check before starting. No guidance specific to children was found.', ''),
 ('k_helicopter', ['vaishno'], 'Helicopter: the Shrine Board says children under 2 fly free but must sit on the lap of the adult with them.', ''),
 ('k_helikedar:k_helicopter', ['kedarnath'], 'Helicopter: the operator Pawan Hans charges infants under 2 a tenth of the adult fare and carries a child only with an adult. A booking guide says children of 2 and over pay the full fare.', 'Another guide says infants under 2 pay nothing.', ('Pawan Hans, terms for the Kedarnath Yatra', 'https://www.pawanhans.co.in/upload/TermAndConditionsKedarnathYatra.pdf', 'official site')),
 ('k_safari', ['gir'], 'Safari permits: the Gujarat Forest Department’s booking site allows up to 6 adults and 1 child aged 3 to 12 on one e-permit, and charges for an extra child.', ''),
 ('k_safarinone:k_safari', ['ranthambore', 'corbett', 'kanha', 'bandhavgarh', 'kaziranga'], 'No official age rule for safaris here was found. Operators’ terms differ, so ask when you book.', '', ('', '', '')),
 ('k_gondola', ['gulmarg'], 'Gondola: travel sites say children under 3 ride free, and two say children under 10 are not allowed on the chairlift. No official page was seen.', 'Sources give different ages.'),
 ('k_scuba', ['radhanagar'], 'Scuba: the training agency PADI sets a minimum age of 10 for a try-dive, and 8 for its shallow-water Bubblemaker session (no deeper than 2 m). Andaman operators quote a minimum of 10 or 12.', ''),
 ('k_statueunity', ['statueunity'], 'Ticket sites use a child rate for ages 3 to 15 and say children under 3 enter free. No official ticket page was seen.', ''),
 ('k_asi', ASI_IDS, 'Children up to 15 pay no entry fee at ticketed monuments of the Archaeological Survey of India. Under its 1959 rules the fee applies to visitors above 15, as set out in a 2013 audit report.', ''),
 ('k_trains', ['darjeeling', 'ooty', 'shimla'], 'Trains: on Indian Railways children under 5 travel free if no berth or seat is booked for them. From 5 to 12 they pay half fare without a berth and full fare with one.', ''),
 ('k_toytrain:k_trains', ['darjeeling'], 'Toy-train joy rides: a travel fare page updated in July 2024 says children of 5 and over pay the full fare, and joy rides are sold as round trips only.', '', ('Darjeeling-Tourism.com, toy train fares', 'https://www.darjeeling-tourism.com/darj_000089.htm', 'travel site')),
 ('k_boats', ['alleppey'], 'Boats: Kerala’s inland vessel rules require every boat, houseboats included, to carry a life jacket for each person on board, with children’s jackets for a tenth of its capacity, as reported by Onmanorama. The rules do not make passengers wear them throughout, so ask for one that fits your child.', 'A January 2026 report says some houseboats ignore the guidelines.'),
 ('k_shikara:k_boats', ['srinagar'], 'Shikaras: Greater Kashmir reports that the tourism department made life jackets compulsory on shikaras on Dal and Nigeen lakes in 2023. Guidelines reported in April 2025 require a jacket for every passenger and no overloading.', 'Reports describe weak enforcement, so ask for jackets before you board.', ('Greater Kashmir, life jackets made mandatory on shikaras', 'https://www.greaterkashmir.com/srinagar/govt-makes-life-saving-jackets-mandatory-for-shikaras-in-dal-nigeen-lakes-other-water-bodies/', 'news report')),
 ('k_rootbridge', ['rootbridge'], 'The walk down from Tyrna to the double-decker root bridge is about 3,000 to 3,500 stone steps each way, by Meghalaya Tourism’s figures.', ''),
 ('k_vaishno', ['vaishno'], 'The walk from Katra to the shrine is about 12 km on a paved, lit track, climbing from about 2,500 to 5,200 feet. Ponies, porters (pithus) and palanquins can be hired through offices at Katra, and battery cars run on the newer stretch from Adhkuwari to the Bhawan, according to the Shrine Board.', ''),
 ('k_sabarimala', ['sabarimala'], 'The climb from Pamba to the shrine is about 5 to 6 km, with steep granite steps on the Neelimala path. A dolly (carried chair) service runs from Pamba for those who cannot walk it, according to Kerala Tourism.', ''),
 ('k_valley', ['valleyflowers'], 'Uttarakhand Tourism’s itinerary lists a trek of about 20 km in all. Travel sources break it into 9 to 10 km from Pulna up to Ghangaria (about 3,050 m), then about 4 km each way into the valley.', ''),
 ('k_elephanta', ['elephanta'], 'Travel sources say about 120 steep steps lead up to the caves. A small train covers the first stretch from the boat landing. No official page was seen.', ''),
 ('k_golconda', ['golconda'], 'The climb to the top is about 380 uneven stone steps, according to Deccan Herald. Other counts seen are 360 and 365.', ''),
 ('k_amber', ['amber'], 'Travel sites say you go up from the car park on foot (15 to 20 minutes), by jeep or on an elephant. No official page was seen.', ''),
]
# For every visitor from abroad, shown once in the planner.
VISA = ('p_evisa', 'Visitors from abroad: the only Government of India e-Visa website is indianvisaonline.gov.in. Embassy advisories warn about look-alike sites that charge extra.')
notes = {r['id']: r for r in (rul or {}).get('items', [])}
R = {}
for row in T:
    rid, places, text, warn = row[:4]; key, _, base = rid.partition(':'); n = notes.get(base or key)
    if not n: continue   # the note this text was written from is missing: leave the rule out rather than show it unsourced
    src = row[4] if len(row) > 4 else (first(n.get('source_name'), 80), n.get('source_url') or '', kind(n.get('source_kind')))
    R[key] = {'t': text, 'warn': warn, 'src': src[0], 'url': src[1], 'kind': src[2], 'places': [p for p in places if not p.startswith('@')], 'kids': key.startswith('k_')}
    if places and places[0].startswith('@'): R[key]['minAlt'] = int(places[0][1:])
GEN = []
if VISA[0] in notes: n = notes[VISA[0]]; GEN.append({'t': VISA[1], 'src': first(n.get('source_name'), 80), 'url': n.get('source_url') or '', 'kind': kind(n.get('source_kind'))})
head = f'''// Ticket prices and practical rules. Written by tools/build_info.py from data/*.json: do not edit by hand.
// Gathered by web search in December 2026. Every entry names the source it was read from. All were read from
// search-result text and not checked on the opened page or at the counter, so the page asks visitors to confirm.
// rows: [what, rupees, unit]   free: entry is free   child: children's rule   note, warn: plain notes   season, closed, book: for parks and rides
export const FEES_BUILT = '{datetime.date.today().isoformat()}';
export const ASI_NOTE = 'Archaeological Survey of India monuments: children under 15 enter free, and online tickets cost a little less than cash.';
export const FEES = {{
'''
with open(f'{ROOT}/js/fees.js', 'w', encoding='utf-8') as f:
    f.write(head + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in F.items()) + '};\n')
    f.write('// Permits and published rules, by rule id. `places` lists the place ids a rule applies to; minAlt applies it to every place at or above that height.\nexport const RULES = {\n' + ''.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in R.items()) + '};\n')
    f.write('// For every traveller.\nexport const GENERAL = ' + json.dumps(GEN, ensure_ascii=False) + ';\n')
print('wrote js/fees.js:', len(F), 'places with fee notes,', sum(1 for v in F.values() if v['rows']), 'with prices,', sum(1 for v in F.values() if v.get('free')), 'free,', len(R), 'rules')
