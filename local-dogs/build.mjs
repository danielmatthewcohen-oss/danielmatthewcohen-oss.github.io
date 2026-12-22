// Builds dogs.json for the Local Dogs page. Needs Node 20 or later, no packages.
//   node local-dogs/build.mjs <last list, may be missing> <list to write>
//
// Refresh job: a GitHub Action that runs this about every 4 hours during the day (Eastern
// time) and saves the result as dogs.json, the only file on a branch named local-dogs-data.
// Give it the branch's current dogs.json as the last list, so that it only asks for the
// stories of new dogs, and force-push 1 commit each time. main is not touched, so the
// site's history stays clean. The page takes the newer of that list and its own dogs.json.
//
// Each shelter below shows its dogs on its own website through a listing service
// (Petango or Shelterluv). This opens the shelter's page, finds that listing and reads it.
// If a shelter cannot be reached, its last list is kept for up to 2 days.
// To drop a shelter, delete its block.
import { readFile, writeFile } from 'node:fs/promises';

const SHELTERS = [
  {
    id: 'hb', name: 'Homeward Bound Pet Adoption Center', short: 'Homeward Bound', town: 'Blackwood, NJ',
    address: '125 County House Rd, Blackwood, NJ 08012', phone: '856-401-1300',
    site: 'https://www.homewardboundnj.org/dogs-for-adoption', type: 'petango',
    pages: ['https://www-homewardboundnj-org.filesusr.com/html/89f176_701671ae3aa94adf69fa0c68dd0878c8.html'],
  },
  {
    id: 'ao', name: 'Animal Orphanage', short: 'Animal Orphanage', town: 'Voorhees, NJ',
    address: '419 Cooper Rd, Voorhees, NJ 08043', phone: '856-627-9111',
    site: 'https://www.aonj.org/adopt/dogs/', type: 'petango',
    pages: ['https://www.aonj.org/adopt/dogs/'],
  },
  {
    id: 'awa', name: 'Animal Welfare Association', short: 'AWA', town: 'Voorhees, NJ',
    address: '509 Centennial Blvd, Voorhees, NJ 08043', phone: '856-424-2288',
    site: 'https://www.awanj.org/adopt-a-pet/dogs/', type: 'petango',
    pages: ['https://www.awanj.org/adopt-a-pet/dogs/'],
  },
  {
    id: 'acct', name: 'ACCT Philly', short: 'ACCT Philly', town: 'Philadelphia, PA',
    address: '111 W Hunting Park Ave, Philadelphia, PA 19140', phone: '',
    site: 'https://acctphilly.org/available-dogs/', type: 'shelterluv',
    pages: [
      'https://acctphilly.org/available-dogs/available-dogs-main-facility/',
      'https://acctphilly.org/available-dogs/timestamped-dogs-main-facility/',
      'https://acctphilly.org/available-dogs/available-dogs-foster-care/',
      'https://acctphilly.org/available-dogs/available-dogs-doggie-style-pets/',
    ],
    notes: ['', 'urgent', 'In a foster home', 'At a Doggie Style Pets store'],
  },
];

const PETANGO = 'https://ws.petango.com/webservices/adoptablesearch/';
const KEEP_HOURS = 48;
const [,, oldFile, outFile] = process.argv;

/* ---------- Petango ---------- */

function findPetangoFeed(html) {
  const m = decode_(html).match(/(?:https?:)?\/\/ws\.petango\.com\/webservices\/adoptablesearch\/wsAdoptableAnimals2?\.aspx\?[^"'\s<>]+/i);
  if (!m) return null;
  return m[0].replace(/^(https?:)?\/\//, 'https://').replace(/([?&]css=)[^&]*/i, '$1');
}

function parsePetangoList(html) {
  return html.split(/class=["']list-item["']/i).slice(1).map(part => {
    const field = name => {
      const m = part.match(new RegExp('class=["\']list-animal-' + name + '["\'][^>]*>([\\s\\S]*?)</div>', 'i'));
      return m ? text_(m[1]) : '';
    };
    const href = decode_((part.match(/wsAdoptableAnimalDetails2?\.aspx\?[^"'<>\s]+/i) || [''])[0]);
    const id = (href.match(/[?&]id=(\d+)/i) || [])[1];
    const species = field('species');
    if (!id || (species && !/dog/i.test(species))) return null;
    const photo = decode_((part.match(/<img[^>]*class=["'][^"']*list-animal-photo[^"']*["'][^>]*>/i) || [''])[0].replace(/^[\s\S]*?src=["']([^"']+)["'][\s\S]*$/i, '$1'));
    const sex = field('sexSN');
    return {
      id: id,
      name: tidyName_(field('name')),
      breed: tidyBreed(field('breed')),
      size: (field('breed').match(/^mixed breed,\s*(small|medium|large)/i) || [])[1] || '',
      months: monthsFrom(field('age')),
      sex: /^f/i.test(sex) ? 'Female' : /^m/i.test(sex) ? 'Male' : '',
      photos: goodPhoto_(photo) ? [photo] : [],
      link: PETANGO + href.replace(/&PopUp=true/i, '').replace(/([?&]css=)[^&]*/i, '$1'),
      tags: [], note: '', urgent: false,
    };
  }).filter(Boolean);
}

function parsePetangoStory(html) {
  const span = id => {
    const m = html.match(new RegExp('<span[^>]*id=["\']' + id + '["\'][^>]*>([\\s\\S]*?)</span>\\s*(?:</|<(?!span|b|i|p|br|font|em|strong|u|a))', 'i'))
      || html.match(new RegExp('<span[^>]*id=["\']' + id + '["\'][^>]*>([\\s\\S]*?)</span>', 'i'));
    return m ? text_(m[1]) : '';
  };
  const photos = (html.match(/https?:\/\/g\.petango\.com\/photos\/[^"'\s<>)]+\.(?:jpe?g|png)/gi) || []).map(u => u.replace(/^http:/, 'https:'));
  return {
    story: span('lbDescription'),
    size: span('lblSize'),
    color: span('lblColor'),
    since: span('lblIntakeDate'),
    photos: photos.filter((u, i) => goodPhoto_(u) && photos.indexOf(u) === i).slice(0, 8),
  };
}

/* ---------- Shelterluv ---------- */

function findShelterluvFeed(html) {
  const m = html.match(/var\s+GID\s*=\s*(\d+)[\s\S]{0,120}?["']?saved_query["']?\s*:\s*(\d+)/);
  return m ? 'https://new.shelterluv.com/api/v3/available-animals/' + m[1] + '?saved_query=' + m[2] + '&embedded=1' : null;
}

function parseShelterluvList(list, note) {
  return list.filter(a => a && a.uniqueId && /dog/i.test(a.species || 'dog')).map(a => {
    const born = Number(a.birthday) * 1000;
    const photos = Object.values(a.photos || {}) // a list for some dogs, a numbered object for others
      .sort((x, y) => (y.isCover ? 1 : 0) - (x.isCover ? 1 : 0) || (x.order_column || 0) - (y.order_column || 0))
      .map(p => p && p.url).filter(goodPhoto_).slice(0, 8);
    const second = a.secondary_breed && a.secondary_breed !== a.breed ? ' / ' + a.secondary_breed : '';
    return {
      id: String(a.uniqueId),
      name: tidyName_(a.name),
      breed: tidyBreed(a.breed || '') + second,
      months: born > 0 ? Math.max(0, Math.floor((Date.now() - born) / 2629800000)) : null,
      sex: /^f/i.test(a.sex) ? 'Female' : /^m/i.test(a.sex) ? 'Male' : '',
      photos: photos,
      link: /^https:\/\/([\w-]+\.)*shelterluv\.com\//.test(a.public_url || '') ? a.public_url : '',
      tags: (a.attributes || []).map(t => String(typeof t === 'string' ? t : (t && (t.AttributeName || t.name)) || '').replace(/^disclaimer:\s*/i, '').trim())
        .filter(t => t && !/^(blue|gold|green|red|purple|orange|yellow)$/i.test(t)).slice(0, 12), // lone colors are the shelter's own handling codes
      size: String(a.weight_group || ''),
      color: [a.primary_color, a.secondary_color].filter(Boolean).join(' / '),
      since: a.intake_date ? new Date(Number(a.intake_date) * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '',
      note: note === 'urgent' ? '' : note || '',
      urgent: note === 'urgent',
    };
  });
}

/* ---------- Shared helpers ---------- */

function decode_(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/gi, ' ').replace(/&quot;/gi, '"').replace(/&apos;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'").replace(/&rdquo;|&ldquo;/gi, '"').replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&amp;/gi, '&');
}

function text_(html) {
  return decode_(String(html || '')
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t\r\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function tidyName_(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  return !n ? 'No name yet' : n.length > 2 && n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s\-'("])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : n;
}

/** "Terrier, American Pit Bull/Mix" becomes "American Pit Bull Terrier mix". */
function tidyBreed(breed) {
  let b = String(breed || '').replace(/\s*\([^)]*\)/g, '').trim();
  const mix = /\/\s*mix$/i.test(b);
  b = b.replace(/\/\s*mix$/i, '');
  if (/^mixed breed/i.test(b)) return 'Mixed breed';
  b = b.split('/').map(p => {
    const two = p.split(',').map(x => x.trim());
    return two.length === 2 ? two[1] + ' ' + two[0] : p.trim();
  }).filter(Boolean).join(' / ');
  return b + (b && mix ? ' mix' : '');
}

function monthsFrom(age) {
  const y = String(age).match(/(\d+)\s*year/i), m = String(age).match(/(\d+)\s*month/i), w = String(age).match(/(\d+)\s*week/i), d = String(age).match(/(\d+)\s*day/i);
  if (!y && !m && !w && !d) return null;
  return (y ? +y[1] * 12 : 0) + (m ? +m[1] : 0) + (w ? Math.floor(+w[1] / 4.35) : 0);
}

function goodPhoto_(u) {
  return typeof u === 'string' && /^https:\/\//.test(u) && !/not[-_ ]?available|no[-_ ]?photo|default_/i.test(u);
}


async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'LocalDogs/1.0 (+https://danielmatthewcohen-oss.github.io/local-dogs/)' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (err) {
      if (i) throw new Error(new URL(url).host + ': ' + err.message);
      await new Promise(go => setTimeout(go, 2000));
    }
  }
}

async function petango(s, before) {
  const feed = findPetangoFeed(await get(s.pages[0]));
  if (!feed) throw new Error('no listing found on the page');
  const html = await get(feed);
  const dogs = parsePetangoList(html);
  if (!dogs.length && !/Adoptable Animals/i.test(html)) throw new Error('listing page not recognized');
  const known = new Map((before?.dogs || []).filter(d => d.story).map(d => [d.id, d]));
  for (const d of dogs) {
    const detail = d.link, k = known.get(d.id);
    d.link = ''; // the page links to the shelter's own site
    if (k) Object.assign(d, { story: k.story, size: k.size, color: k.color, since: k.since, photos: k.photos.length ? k.photos : d.photos });
    else try {
      const st = parsePetangoStory(await get(detail)); // only for dogs not seen before
      Object.assign(d, { story: st.story, size: st.size || d.size, color: st.color, since: st.since, photos: st.photos.length ? st.photos : d.photos });
      await new Promise(go => setTimeout(go, 150));
    } catch { /* the story can wait for the next run */ }
  }
  return dogs;
}

async function shelterluv(s) {
  const byId = new Map();
  for (const [i, page] of s.pages.entries()) {
    try {
      const api = findShelterluvFeed(await get(page));
      if (!api) throw new Error('no listing found on the page');
      const list = JSON.parse(await get(api)).animals;
      if (!Array.isArray(list)) throw new Error('no animals in the reply');
      for (const d of parseShelterluvList(list, s.notes[i])) {
        const k = byId.get(d.id);
        if (!k) byId.set(d.id, d); else { k.urgent ||= d.urgent; k.note ||= d.note; }
      }
    } catch (err) {
      if (i === 0) throw err; // the main list has to load
      console.warn(page, err.message);
    }
  }
  return [...byId.values()];
}

const old = await readFile(oldFile, 'utf8').then(JSON.parse).catch(() => ({ shelters: [] }));
const now = Date.now(), shelters = [];
for (const s of SHELTERS) {
  const before = old.shelters.find(o => o.id === s.id);
  const base = { id: s.id, name: s.name, short: s.short, town: s.town, address: s.address, phone: s.phone, site: s.site };
  try {
    const dogs = await (s.type === 'petango' ? petango(s, before) : shelterluv(s));
    shelters.push({ ...base, at: now, failed: false, dogs });
    console.log(s.short, dogs.length, 'dogs');
  } catch (err) {
    const keep = before && now - before.at < KEEP_HOURS * 3600000;
    shelters.push({ ...base, at: keep ? before.at : 0, failed: true, dogs: keep ? before.dogs : [] });
    console.warn(s.short, 'failed:', err.message, keep ? '(kept the last list)' : '');
  }
}
if (!shelters.some(s => s.dogs.length)) { console.error('No dogs from any shelter; nothing written.'); process.exit(1); }
await writeFile(outFile, JSON.stringify({ shelters }));
