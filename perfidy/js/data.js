// The board: provinces, supply centres, who may move where, and the seven powers.
(function (root) {
'use strict';
const POWERS = ['A', 'E', 'F', 'G', 'I', 'R', 'T'];
const P = {
  A: { name: 'Austria-Hungary', short: 'Austria', adj: 'Austrian', city: 'Vienna', col: '#c4453b', dark: '#8d2720', wash: '#e9b1a4', home: ['vie', 'bud', 'tri'], start: ['A vie', 'A bud', 'F tri'], hint: 'Hard. Neighbours on every side, so talk early.' },
  E: { name: 'Britain', short: 'Britain', adj: 'British', city: 'London', col: '#2c4a9a', dark: '#1b2f68', wash: '#a9b8e0', home: ['lon', 'edi', 'lvp'], start: ['F lon', 'F edi', 'A lvp'], hint: 'Forgiving. The sea keeps everyone at arm’s length.' },
  F: { name: 'France', short: 'France', adj: 'French', city: 'Paris', col: '#2f94c9', dark: '#1a6288', wash: '#a8d8ec', home: ['par', 'bre', 'mar'], start: ['A par', 'F bre', 'A mar'], hint: 'Forgiving. Safe corner, easy early gains.' },
  G: { name: 'Germany', short: 'Germany', adj: 'German', city: 'Berlin', col: '#4b484d', dark: '#29272b', wash: '#bdb9bd', home: ['ber', 'kie', 'mun'], start: ['A ber', 'F kie', 'A mun'], hint: 'Quick growth, but everyone can reach you.' },
  I: { name: 'Italy', short: 'Italy', adj: 'Italian', city: 'Rome', col: '#36884c', dark: '#1f5a30', wash: '#addbb4', home: ['rom', 'ven', 'nap'], start: ['A rom', 'A ven', 'F nap'], hint: 'Hard. Slow start; you live on other people’s wars.' },
  R: { name: 'Russia', short: 'Russia', adj: 'Russian', city: 'St Petersburg', col: '#7f57a8', dark: '#533473', wash: '#d3bfe4', home: ['mos', 'war', 'sev', 'stp'], start: ['A mos', 'A war', 'F sev', 'F stp/sc'], hint: 'Four units, two fronts, and long borders.' },
  T: { name: 'Ottoman Empire', short: 'Turkey', adj: 'Ottoman', city: 'Constantinople', col: '#c98f10', dark: '#85600a', wash: '#f2d98c', home: ['con', 'ank', 'smy'], start: ['A con', 'F ank', 'A smy'], hint: 'Forgiving. A safe corner, slow to break out.' }
};
// id: name, type (l inland, c coast, s sea), supply centre?
const N = {};
const def = (s, type) => s.trim().split('\n').forEach(l => { const [id, name, sc] = l.trim().split('|'); N[id] = { id, name, type, sc: !!sc }; });
def(`boh|Bohemia
bud|Budapest|1
bur|Burgundy
gal|Galicia
mos|Moscow|1
mun|Munich|1
par|Paris|1
ruh|Ruhr
ser|Serbia|1
sil|Silesia
tyr|Tyrolia
ukr|Ukraine
vie|Vienna|1
war|Warsaw|1`, 'l');
def(`alb|Albania
ank|Ankara|1
apu|Apulia
arm|Armenia
bel|Belgium|1
ber|Berlin|1
bre|Brest|1
bul|Bulgaria|1
cly|Clyde
con|Constantinople|1
den|Denmark|1
edi|Edinburgh|1
fin|Finland
gas|Gascony
gre|Greece|1
hol|Holland|1
kie|Kiel|1
lon|London|1
lvn|Livonia
lvp|Liverpool|1
mar|Marseilles|1
naf|North Africa
nap|Naples|1
nwy|Norway|1
pic|Picardy
pie|Piedmont
por|Portugal|1
pru|Prussia
rom|Rome|1
rum|Rumania|1
sev|Sevastopol|1
smy|Smyrna|1
spa|Spain|1
stp|St Petersburg|1
swe|Sweden|1
syr|Syria
tri|Trieste|1
tun|Tunis|1
tus|Tuscany
ven|Venice|1
wal|Wales
yor|Yorkshire`, 'c');
def(`adr|Adriatic Sea
aeg|Aegean Sea
bal|Baltic Sea
bar|Barents Sea
bla|Black Sea
bot|Gulf of Bothnia
eas|Eastern Mediterranean
eng|English Channel
hel|Heligoland Bight
ion|Ionian Sea
iri|Irish Sea
lyo|Gulf of Lyon
mao|Mid-Atlantic
nao|North Atlantic
nth|North Sea
nwg|Norwegian Sea
ska|Skagerrak
tys|Tyrrhenian Sea
wes|Western Mediterranean`, 's');
const COASTS = { spa: ['nc', 'sc'], stp: ['nc', 'sc'], bul: ['ec', 'sc'] };
const COAST_NAME = { nc: 'north coast', sc: 'south coast', ec: 'east coast' };
const table = s => { const o = {}; s.trim().split('\n').forEach(l => { const [k, v] = l.trim().split(':'); o[k.trim()] = v.trim().split(/\s+/); }); return o; };
const ARMY = table(`alb: gre ser tri
ank: arm con smy
apu: nap rom ven
arm: ank sev smy syr
bel: bur hol pic ruh
ber: kie mun pru sil
boh: gal mun sil tyr vie
bre: gas par pic
bud: gal rum ser tri vie
bul: con gre rum ser
bur: bel gas mar mun par pic ruh
cly: edi lvp
con: ank bul smy
den: kie swe
edi: cly lvp yor
fin: nwy stp swe
gal: boh bud rum sil ukr vie war
gas: bre bur mar par spa
gre: alb bul ser
hol: bel kie ruh
kie: ber den hol mun ruh
lon: wal yor
lvn: mos pru stp war
lvp: cly edi wal yor
mar: bur gas pie spa
mos: lvn sev stp ukr war
mun: ber boh bur kie ruh sil tyr
naf: tun
nap: apu rom
nwy: fin stp swe
par: bre bur gas pic
pic: bel bre bur par
pie: mar tus tyr ven
por: spa
pru: ber lvn sil war
rom: apu nap tus ven
ruh: bel bur hol kie mun
rum: bud bul gal ser sev ukr
ser: alb bud bul gre rum tri
sev: arm mos rum ukr
sil: ber boh gal mun pru war
smy: ank arm con syr
spa: gas mar por
stp: fin lvn mos nwy
swe: den fin nwy
syr: arm smy
tri: alb bud ser tyr ven vie
tun: naf
tus: pie rom ven
tyr: boh mun pie tri ven vie
ukr: gal mos rum sev war
ven: apu pie rom tri tus tyr
vie: boh bud gal tri tyr
wal: lon lvp yor
war: gal lvn mos pru sil ukr
yor: edi lon lvp wal`);
const FLEET = table(`adr: alb apu ion tri ven
aeg: bul/sc con eas gre ion smy
bal: ber bot den kie lvn pru swe
bar: nwy nwg stp/nc
bla: ank arm bul/ec con rum sev
bot: bal fin lvn stp/sc swe
eas: aeg ion smy syr
eng: bel bre iri lon mao nth pic wal
hel: den hol kie nth
ion: adr aeg alb apu eas gre nap tun tys
iri: eng lvp mao nao wal
lyo: mar pie spa/sc tus tys wes
mao: bre eng gas iri naf nao por spa/nc spa/sc wes
nao: cly iri lvp mao nwg
nth: bel den edi eng hel hol lon nwy nwg ska yor
nwg: bar cly edi nao nwy nth
ska: den nth nwy swe
tys: ion lyo nap rom tun tus wes
wes: mao lyo naf spa/sc tun tys
alb: adr ion gre tri
ank: arm bla con
apu: adr ion nap ven
arm: ank bla sev
bel: eng hol nth pic
ber: bal kie pru
bre: eng gas mao pic
bul/ec: bla con rum
bul/sc: aeg con gre
cly: edi lvp nao nwg
con: aeg ank bla bul/ec bul/sc smy
den: bal hel kie nth ska swe
edi: cly nth nwg yor
fin: bot stp/sc swe
gas: bre mao spa/nc
gre: aeg alb bul/sc ion
hol: bel hel kie nth
kie: bal ber den hel hol
lon: eng nth wal yor
lvn: bal bot pru stp/sc
lvp: cly iri nao wal
mar: lyo pie spa/sc
naf: mao tun wes
nap: apu ion rom tys
nwy: bar nth nwg ska stp/nc swe
pic: bel bre eng
pie: lyo mar tus
por: mao spa/nc spa/sc
pru: bal ber lvn
rom: nap tus tys
rum: bla bul/ec sev
sev: arm bla rum
smy: aeg con eas syr
spa/nc: gas mao por
spa/sc: lyo mar mao por wes
stp/nc: bar nwy
stp/sc: bot fin lvn
swe: bal bot den fin nwy ska
syr: eas smy
tri: adr alb ven
tun: ion naf tys wes
tus: lyo pie rom tys
ven: adr apu tri
wal: eng iri lon lvp
yor: edi lon nth`);
const base = l => l.slice(0, 3);
const adj = (t, loc) => (t === 'A' ? ARMY : FLEET)[loc] || [];
const IDS = Object.keys(N), SC = IDS.filter(i => N[i].sc), SEAS = IDS.filter(i => N[i].type === 's');
// Provinces next to each other by any means
const NEAR = {}; IDS.forEach(i => NEAR[i] = new Set());
for (const T of [ARMY, FLEET]) for (const k in T) T[k].forEach(v => { NEAR[base(k)].add(base(v)); });
const homeOf = {}; POWERS.forEach(p => P[p].home.forEach(h => homeOf[h] = p));
const locName = l => N[base(l)].name + (l.length > 3 ? ` (${COAST_NAME[l.slice(4)]})` : '');
root.D = { POWERS, P, N, IDS, SC, SEAS, COASTS, COAST_NAME, ARMY, FLEET, NEAR, adj, base, homeOf, locName };
if (typeof module !== 'undefined' && module.exports) module.exports = root.D;
})(typeof self !== 'undefined' ? self : globalThis);
