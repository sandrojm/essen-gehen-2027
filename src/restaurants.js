// Collected on 23 December 2026 from the printed book's list, the restaurants' own sites and public listings.
// de: the kitchen in a few words, shown on the page.
// days: weekdays with dinner (0 = Sunday). months: overrides of days for a month (1-12).
// at: position, from the federal address search (geo.admin.ch). far: left out of the map's first view.
// closed: [from, to] holiday closures, both inclusive.
const tueSat = [2, 3, 4, 5, 6], wedSat = [3, 4, 5, 6], monSat = [1, 2, 3, 4, 5, 6];

export const RESTAURANTS = [
  { id: 'accademia-del-gusto', name: 'Accademia del Gusto', de: 'Süditalienisch, hausgemachte Pasta, Holzkohlegrill', address: 'Rotwandstrasse 48, 8004 Zürich', at: [47.37533, 8.52869], phone: '+41 44 241 42 02', url: 'https://www.accademiadelgusto.ch', days: monSat, closed: [['2026-12-23', '2027-01-04']] },
  { id: 'ameo', name: 'Ameo', de: 'Regionales Überraschungsmenü in vier bis sechs Gängen', address: 'Zentralstrasse 36, 8003 Zürich', at: [47.3717, 8.51985], phone: '+41 44 620 01 80', url: 'https://www.ameo-restaurant.ch/', days: tueSat, closed: [['2026-12-20', '2027-01-06']] },
  { id: 'anoah', name: 'Anoah', de: 'Pflanzliches Fine Dining', address: 'Rigiplatz 1, 8006 Zürich', at: [47.38488, 8.54862], phone: '+41 44 865 88 88', url: 'https://anoah.ch/', days: wedSat, closed: [['2026-12-23', '2026-12-26']] },
  { id: 'capet', name: 'Capet', de: 'Neo-Bistro mit kleiner, wechselnder Karte', address: 'Bertastrasse 36, 8003 Zürich', at: [47.3741, 8.51356], phone: '+41 44 920 60 60', url: 'https://www.capetrestaurant.ch/', days: tueSat, closed: [['2026-12-20', '2026-12-28']] },
  { id: 'drei-stuben', name: 'Drei Stuben', de: 'Saisonale Schweizer Klassiker und Cordon bleu', address: 'Beckenhofstrasse 5, 8006 Zürich', at: [47.38326, 8.54159], phone: '+41 44 350 33 00', url: 'https://www.drei-stuben.ch/', days: tueSat, closed: [['2026-12-23', '2027-01-04']] },
  { id: 'enoteca-riviera', name: 'Enoteca Riviera', de: 'Italienisch, hausgemachte Pasta und Ossobuco', address: 'Dufourstrasse 161, 8008 Zürich', at: [47.35499, 8.5551], phone: '+41 44 422 04 26', url: 'https://enoteca-riviera.ch', days: tueSat, closed: [] },
  { id: 'equitable', name: 'EquiTable', de: 'Fair gehandelt, biologisch und regional', address: 'Stauffacherstrasse 163, 8004 Zürich', at: [47.37786, 8.52112], phone: '+41 43 534 82 77', url: 'https://www.equi-table.ch', days: tueSat, closed: [['2026-12-24', '2027-01-07']] },
  { id: 'gyrenbad', name: 'Gasthof Gyrenbad', de: 'Landgasthof ausserhalb der Stadt, Grill über offenem Feuer', address: 'Girenbadstrasse 133, 8488 Gyrenbad ob Turbenthal', at: [47.45205, 8.84586], far: true, phone: '+41 52 385 15 66', url: 'https://www.gyrenbad.ch/', days: [0, 3, 4, 5, 6], closed: [['2026-12-23', '2026-12-24'], ['2027-01-01', '2027-01-01']] },
  { id: 'helvetia', name: 'Helvetia', de: 'Gehobene Schweizer Küche und Brasserie-Klassiker', address: 'Stauffacherquai 1, 8004 Zürich', at: [47.37318, 8.53168], phone: '+41 44 297 99 99', url: 'https://hotel-helvetia.ch/restaurant/', days: monSat, closed: [] },
  { id: 'hermanseck', name: 'Hermanseck', de: 'Mediterran, regional und schweizerisch', address: 'Birmensdorferstrasse 58, 8004 Zürich', at: [47.37168, 8.52489], phone: '+41 44 241 28 20', url: 'https://hermanseck.ch', days: monSat, closed: [] },
  // Its listed website currently redirects to an unrelated page, so it is not linked.
  { id: 'la-santa-sete', name: 'La Santa Sete', de: 'Schweizerisch und mediterran', address: 'Zollstrasse 111, 8005 Zürich', at: [47.38126, 8.53085], phone: '+41 44 440 15 44', url: '', days: tueSat, closed: [] },
  { id: 'marktkueche', name: 'Marktküche', de: 'Gehobene vegetarische und vegane Küche', address: 'Feldstrasse 98, 8004 Zürich', at: [47.37874, 8.52341], phone: '+41 44 211 22 11', url: 'https://www.marktkueche.ch/', days: wedSat, closed: [['2026-12-21', '2027-01-03']] },
  { id: 'remy', name: 'Rémy', de: 'Modern europäisch, saisonal', address: 'Kalkbreitestrasse 33, 8003 Zürich', at: [47.37341, 8.51967], phone: '+41 44 300 33 33', url: 'https://www.remy.restaurant/', days: wedSat, closed: [['2026-12-21', '2027-01-05']] },
  { id: 'schoenau', name: 'Schönau', de: 'Mediterrane Gerichte zum Teilen, mit Bar', address: 'Hohlstrasse 78, 8004 Zürich', at: [47.37838, 8.52434], phone: '+41 44 242 66 00', url: 'https://www.schoenaubar.ch', days: tueSat, closed: [['2026-12-24', '2027-01-04']] },
  { id: 'weisses-roessli', name: 'Weisses Rössli', de: 'Saisonale Küche, zwei bis fünf Gänge', address: 'Bederstrasse 96, 8002 Zürich', at: [47.36188, 8.52612], phone: '+41 44 212 63 00', url: 'https://www.weisses-roessli.ch', days: tueSat, closed: [['2026-12-24', '2027-01-07']] },
  { id: 'franz', name: 'Wirtschaft im Franz', de: 'Modern und saisonal, vorwiegend biologisch', address: 'Bremgartnerstrasse 18, 8003 Zürich', at: [47.3722, 8.51967], phone: '+41 43 558 44 22', url: 'https://www.wirtschaftimfranz.ch', days: wedSat, closed: [['2026-12-24', '2027-01-06']] },
  { id: 'woeschi', name: 'Wöschi', de: 'Saisonales Überraschungsmenü am See', address: 'Seestrasse 457, 8038 Zürich', at: [47.34054, 8.53811], phone: '+41 43 243 18 89', url: 'https://www.woeschi.ch', days: tueSat, months: { 1: wedSat, 2: wedSat, 3: wedSat, 7: monSat, 8: monSat }, closed: [] },
  { id: 'zebra', name: 'Zebra', de: 'Französisches Bistro mit saisonaler Marktküche', address: 'Stauffacherstrasse 147, 8004 Zürich', at: [47.37734, 8.52255], phone: '+41 77 401 96 13', url: 'https://www.zebra-bistro.ch/', days: tueSat, closed: [] },
];
