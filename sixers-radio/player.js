// Time-shifted live radio player.
//
// The station's browser feed is HLS: a playlist of 10-second raw AAC (ADTS) files, stamped
// with the time they were made. Safari cannot buffer raw AAC in a way we can seek, so each
// AAC frame is repackaged here into fragmented MP4, which every browser's streaming player
// accepts. Playback sits a chosen number of seconds behind the station's clock.
//
// Once playing, the sound is left alone. Safari restarts it on every jump or speed change,
// so constant small corrections make it stutter.
(() => {
  'use strict';

  const LEAD = 15.5;        // audio arrives in 10 s pieces, so this far behind the station's clock counts as "no delay"
  const MIN_DELAY = 0;
  const KEEP = 360;         // seconds of audio kept in memory
  const MAX_DELAY = KEEP - 40;
  const TAIL = 4096;        // bytes remembered to splice reconnects together
  const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

  const now = () => performance.now() / 1000;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function concat(list) {
    if (list.length === 1) return list[0];
    let n = 0; for (const a of list) n += a.length;
    const out = new Uint8Array(n); let o = 0;
    for (const a of list) { out.set(a, o); o += a.length; }
    return out;
  }
  function indexOfBytes(hay, needle) {
    const last = hay.length - needle.length;
    outer: for (let i = hay.indexOf(needle[0]); i !== -1 && i <= last; i = hay.indexOf(needle[0], i + 1)) {
      for (let j = 1; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
      return i;
    }
    return -1;
  }

  // Each HLS piece starts with a small ID3 label; drop it so the audio bytes run on unbroken.
  function stripTag(b) {
    if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return b;
    return b.subarray(10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]));
  }

  // ---------- fragmented MP4 ----------
  const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const zeros = n => new Array(n).fill(0);
  function box(type, ...parts) {
    let len = 8; for (const p of parts) len += p.length;
    const out = new Uint8Array(len);
    out.set(u32(len), 0);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    let o = 8; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  const MATRIX = [0, 1, 0, 0, ...zeros(12), 0, 1, 0, 0, ...zeros(12), 0x40, 0, 0, 0];

  function initSegment(cfg) {
    const { rate, channels, asc } = cfg;
    const str = s => [...s].map(c => c.charCodeAt(0));
    const esds = box('esds', [0, 0, 0, 0,
      0x03, 0x17 + asc.length, 0, 1, 0,
      0x04, 0x0f + asc.length, 0x40, 0x15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0x05, asc.length, ...asc,
      0x06, 1, 2]);
    const mp4a = box('mp4a', [...zeros(6), 0, 1, ...zeros(8), 0, channels, 0, 16, 0, 0, 0, 0, (rate >> 8) & 255, rate & 255, 0, 0], esds);
    const stbl = box('stbl',
      box('stsd', [0, 0, 0, 0, 0, 0, 0, 1], mp4a),
      box('stts', zeros(8)), box('stsc', zeros(8)), box('stsz', zeros(12)), box('stco', zeros(8)));
    const minf = box('minf',
      box('smhd', zeros(8)),
      box('dinf', box('dref', [0, 0, 0, 0, 0, 0, 0, 1], box('url ', [0, 0, 0, 1]))),
      stbl);
    const mdia = box('mdia',
      box('mdhd', [...zeros(12), ...u32(rate), ...zeros(4), 0x55, 0xc4, 0, 0]),
      box('hdlr', [...zeros(8), ...str('soun'), ...zeros(12), ...str('SoundHandler'), 0]),
      minf);
    const tkhd = box('tkhd', [0, 0, 0, 7, ...zeros(8), 0, 0, 0, 1, ...zeros(8), ...zeros(8), 0, 0, 0, 0, 1, 0, 0, 0, ...MATRIX, ...zeros(8)]);
    const moov = box('moov',
      box('mvhd', [...zeros(12), ...u32(rate), ...zeros(4), 0, 1, 0, 0, 1, 0, ...zeros(10), ...MATRIX, ...zeros(24), 255, 255, 255, 255]),
      box('trak', tkhd, mdia),
      box('mvex', box('trex', [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, ...zeros(8), 2, 0, 0, 0])));
    const ftyp = box('ftyp', [...str('isom'), 0, 0, 0, 1, ...str('isom'), ...str('iso6'), ...str('mp41')]);
    return concat([ftyp, moov]);
  }

  function mediaSegment(seq, startTick, frames) {
    const n = frames.length;
    const moofLen = 88 + 8 * n;
    const entries = [];
    for (const f of frames) entries.push(...u32(1024), ...u32(f.length));
    const hi = Math.floor(startTick / 4294967296), lo = startTick >>> 0;
    const moof = box('moof',
      box('mfhd', [0, 0, 0, 0, ...u32(seq)]),
      box('traf',
        box('tfhd', [0, 0, 0, 0, 0, 0, 0, 1]),
        box('tfdt', [1, 0, 0, 0, ...u32(hi), ...u32(lo)]),
        box('trun', [0, 0, 3, 1, ...u32(n), ...u32(moofLen + 8), ...entries])));
    return concat([moof, box('mdat', ...frames)]);
  }

  // ---------- AAC frame reader ----------
  class FrameReader {
    constructor() { this.reset(); this.cfg = null; }
    reset() { this.buf = new Uint8Array(0); this.locked = false; }
    push(bytes) {
      const b = this.buf.length ? concat([this.buf, bytes]) : bytes;
      const frames = []; let p = 0;
      const isSync = i => b[i] === 0xff && (b[i + 1] & 0xf6) === 0xf0;
      while (p + 7 <= b.length) {
        const len = isSync(p) ? ((b[p + 3] & 3) << 11) | (b[p + 4] << 3) | (b[p + 5] >> 5) : 0;
        if (len < 8) { p++; this.locked = false; continue; }
        if (p + len + 2 > b.length && !(this.locked && p + len <= b.length)) break;
        if (p + len + 2 <= b.length && !isSync(p + len)) { p++; this.locked = false; continue; }
        if (!this.cfg) this.cfg = this.readConfig(b, p);
        frames.push(b.slice(p + ((b[p + 1] & 1) ? 7 : 9), p + len));
        this.locked = true;
        p += len;
      }
      this.buf = b.slice(p);
      return frames;
    }
    readConfig(b, p) {
      const sf = (b[p + 2] >> 2) & 15;
      const channels = ((b[p + 2] & 1) << 2) | (b[p + 3] >> 6);
      const rate = RATES[sf];
      // Low core rates mean HE-AAC: say so explicitly, except on Android, which prefers plain AAC-LC.
      if (sf >= 6 && !/android/i.test(navigator.userAgent)) {
        const ext = sf - 3;
        return { rate, channels, codec: 'mp4a.40.5', asc: [(5 << 3) | (sf >> 1), ((sf & 1) << 7) | (channels << 3) | (ext >> 1), ((ext & 1) << 7) | (2 << 2), 0] };
      }
      return { rate, channels, codec: 'mp4a.40.2', asc: [(2 << 3) | (sf >> 1), ((sf & 1) << 7) | (channels << 3)] };
    }
  }

  // ---------- player ----------
  class RadioPlayer extends EventTarget {
    constructor(audio) {
      super();
      this.audio = audio;
      this.state = 'idle';        // idle | connecting | holding | ready | playing | error
      this.net = 'off';           // off | connecting | live | reconnecting
      this.target = 20;
      this.muted = false;
      this.wantPlay = false;
      this.message = '';
      this.session = 0;
      this.restarts = [];
      this.skew = 0;              // this device's clock minus the station's, when clearly wrong
      this.comp = 0;              // how long this browser takes to resume after a jump
      this.stats = { waits: 0, jumps: 0, rejoins: 0, restarts: 0 };
      this.clear();
      audio.addEventListener('pause', () => {
        // Paused from the lock screen, by a call, or by unplugged headphones: keep buffering.
        if (this.state === 'playing' && now() - this.ownPause > 1) { this.wantPlay = false; this.setState('ready'); }
      });
      audio.addEventListener('waiting', () => {
        if (this.state === 'playing' && now() - this.jumpAt > 2) { this.stats.waits++; this.waitAt = now(); }
      });
      audio.addEventListener('error', () => { if (this.state !== 'idle' && audio.error) this.recover('Playback error ' + audio.error.code); });
      setInterval(() => this.tick(), 250);
    }
    static get MediaSourceClass() { return window.ManagedMediaSource || window.MediaSource || null; }
    static supported() {
      const M = RadioPlayer.MediaSourceClass;
      return !!(M && window.fetch && (M.isTypeSupported('audio/mp4; codecs="mp4a.40.5"') || M.isTypeSupported('audio/mp4; codecs="mp4a.40.2"')));
    }
    clear() {
      this.ms = null; this.sb = null; this.reader = new FrameReader();
      this.frames = []; this.fedTicks = 0; this.queuedTick = 0; this.seq = 1; this.initSent = false;
      this.marks = []; this.ads = []; this.tail = null; this.lastEnd = null;
      this.holdLeft = 0; this.ownPause = -10; this.retry = 0;
      this.jumpAt = -10; this.waitAt = -10; this.checked = false; this.fixes = [];
    }
    setState(s) { if (s !== this.state) { this.state = s; this.dispatchEvent(new Event('change')); } }
    setNet(s) { if (s !== this.net) { this.net = s; this.dispatchEvent(new Event('change')); } }

    // Start receiving audio. Does not make sound until listen() is called.
    open(urls) {
      this.close();
      const my = ++this.session;
      this.urls = urls;
      const M = RadioPlayer.MediaSourceClass;
      const ms = this.ms = new M();
      if (window.ManagedMediaSource && ms instanceof window.ManagedMediaSource) this.audio.disableRemotePlayback = true;
      this.objectUrl = URL.createObjectURL(ms);
      this.audio.src = this.objectUrl;
      this.setState('connecting');
      ms.addEventListener('sourceopen', () => { if (my === this.session) this.pump(); });
      this.connect(my);
    }
    close() {
      this.session++;
      clearTimeout(this.reconnectTimer);
      if (this.abort) this.abort.abort();
      this.abort = null;
      this.ownPause = now();
      this.audio.pause();
      if (this.objectUrl) { this.audio.removeAttribute('src'); this.audio.load(); URL.revokeObjectURL(this.objectUrl); this.objectUrl = null; }
      this.clear();
      this.setNet('off');
      this.setState('idle');
    }
    // Call from a tap or key press so the browser allows sound.
    listen() {
      this.wantPlay = true;
      this.message = '';
      if (this.state === 'ready') { this.tick(); return; }
      this.audio.muted = true;
      const p = this.audio.play(); if (p) p.catch(() => {});
      this.quietPause();
    }
    stop() { this.wantPlay = false; this.close(); }
    setMuted(m) { this.muted = m; if (this.state === 'playing') this.audio.muted = m; }

    recover(why) {
      const t = now();
      this.restarts = this.restarts.filter(x => t - x < 60); this.restarts.push(t);
      this.stats.restarts++;
      const urls = this.urls, want = this.wantPlay;
      console.warn('[radio] restarting:', why);
      this.close();
      if (this.restarts.length > 3) { this.message = why; this.setState('error'); return; }
      this.wantPlay = want;
      setTimeout(() => { if (this.state === 'idle') this.open(urls); }, 800);
    }

    // ---------- receiving ----------
    async connect(my) {
      this.abort = new AbortController();
      const signal = this.abort.signal, url = this.urls[Math.floor(this.retry / 2) % this.urls.length];
      this.setNet(this.lastEnd ? 'reconnecting' : 'connecting');
      const rest = ms => new Promise(r => setTimeout(r, ms));
      const get = async u => {
        for (let tries = 1; ; tries++) {
          try {
            const res = await fetch(u, { signal, cache: 'no-store' });
            if (res.ok) return res;
            const err = new Error('Station answered ' + res.status);
            err.final = res.status < 500; // the session is over: start a new one
            throw err;
          } catch (err) {
            if (err.final || tries >= 3 || my !== this.session || signal.aborted) throw err;
            await rest(600);
          }
        }
      };
      const lines = async u => (await (await get(u)).text()).split(/\r?\n/).filter(Boolean);
      try {
        const list = new URL((await lines(url)).find(l => l[0] !== '#'), url).href;
        const rejoining = !!this.lastEnd;
        let next = -1, clock = null, newest = now(), length = 10;
        for (;;) {
          const first = next < 0, opening = [];
          let n = 0, dur = 10, title = '', stamp = null;
          for (const l of await lines(list)) {
            if (l.startsWith('#EXT-X-MEDIA-SEQUENCE:')) n = parseInt(l.split(':')[1], 10);
            else if (l.startsWith('#EXT-X-PROGRAM-DATE-TIME:')) stamp = Date.parse(l.slice(25)) / 1000;
            else if (l.startsWith('#EXTINF:')) { dur = parseFloat(l.slice(8)); title = l.slice(l.indexOf(',') + 1); }
            else if (l[0] !== '#') {
              if (n >= next) {
                // Only the first playlist carries a time stamp; after that, count forward from it.
                if (clock == null) clock = stamp || this.stationNow() - 45;
                else if (n > next) clock += (n - next) * dur;
                const bytes = stripTag(new Uint8Array(await (await get(new URL(l, list).href)).arrayBuffer()));
                if (my !== this.session) return;
                const piece = { bytes, at: clock, dur, ad: /^advert/i.test(title) };
                clock += dur; next = n + 1; length = dur; newest = now();
                if (first && rejoining) opening.push(piece);
                else { if (!first) this.checkClock(clock); this.receive(piece); }
              }
              n++;
            }
          }
          if (opening.length) this.rejoin(opening);
          if (first && !rejoining && clock != null) this.checkClock(clock, true);
          this.setNet('live');
          this.retry = 0;
          if (now() - newest > 40) throw new Error('Station stopped sending audio');
          // Ask again when the next piece is due, not constantly.
          await rest(Math.max(900, (newest + length - 0.6 - now()) * 1000));
          if (my !== this.session) return;
        }
      } catch (err) {
        if (my !== this.session) return;
        this.setNet('reconnecting');
        const wait = Math.min(8, 2 ** this.retry++ / 2);
        this.reconnectTimer = setTimeout(() => { if (my === this.session) this.connect(my); }, wait * 1000);
      }
    }

    // Station time, by this device's clock.
    stationNow() { return Date.now() / 1000 - this.skew; }
    // A piece shows up about 2 s after it ends. If ours looks far off, this device's clock is wrong.
    checkClock(end, first) {
      const age = this.stationNow() - end;
      if (age < -0.5 || age > (first ? 25 : 9)) this.skew += age - (first ? 7 : 2.2);
    }

    // A new session replays the last few pieces, usually with ads over them. Carry on from where we stopped.
    rejoin(pieces) {
      this.stats.rejoins++;
      const last = pieces[pieces.length - 1];
      const all = concat(pieces.map(p => p.bytes));
      const at = this.tail ? indexOfBytes(all, this.tail) : -1;
      if (at >= 0) {
        this.feed(all.subarray(at + this.tail.length));
        this.lastEnd = last.at + last.dur;
        return;
      }
      this.reader.reset();
      const from = this.lastEnd - 5;
      for (const p of pieces) if (p.at >= from) this.receive(p);
    }

    // Add one piece, noting which moment of station time each stretch of audio belongs to.
    receive({ bytes, at, dur, ad }) {
      const m = this.fed(), mark = this.marks[this.marks.length - 1];
      // Time stamps are whole seconds, so ignore small disagreements between sessions.
      if (!mark || Math.abs(mark.at + (m - mark.m) - at) > 1.6) this.marks.push({ m, at });
      if (ad) this.ads.push([m, m + dur]);
      this.lastEnd = at + dur;
      this.feed(bytes);
    }
    feed(bytes) {
      if (!bytes.length) return;
      this.tail = bytes.length >= TAIL ? bytes.slice(-TAIL) : concat([this.tail || new Uint8Array(0), bytes]).slice(-TAIL);
      const frames = this.reader.push(bytes);
      for (const f of frames) this.frames.push(f);
      this.fedTicks += frames.length * 1024;
      this.pump();
    }
    fed() { return this.reader.cfg ? this.fedTicks / this.reader.cfg.rate : 0; }

    pump() {
      const { ms } = this;
      if (!ms || ms.readyState !== 'open' || !this.reader.cfg) return;
      try {
        if (!this.sb) {
          const my = this.session;
          const M = RadioPlayer.MediaSourceClass;
          const cfg = this.reader.cfg;
          if (!M.isTypeSupported(`audio/mp4; codecs="${cfg.codec}"`)) cfg.codec = 'mp4a.40.2';
          this.sb = ms.addSourceBuffer(`audio/mp4; codecs="${cfg.codec}"`);
          this.sb.addEventListener('updateend', () => { if (my === this.session) this.pump(); });
          this.sb.addEventListener('error', () => { if (my === this.session) this.recover('Audio buffer error'); });
        }
        if (this.sb.updating) return;
        const r = this.range();
        if (r && r.e - r.s > KEEP + 20) {
          const cut = Math.min(r.e - KEEP, this.audio.currentTime - 5);
          if (cut > r.s + 1) { this.sb.remove(0, cut); return; }
        }
        if (!this.initSent) { this.initSent = true; this.sb.appendBuffer(initSegment(this.reader.cfg)); return; }
        if (!this.frames.length) return;
        const frames = this.frames; this.frames = [];
        const seg = mediaSegment(this.seq++, this.queuedTick, frames);
        this.queuedTick += frames.length * 1024;
        this.sb.appendBuffer(seg);
      } catch (err) {
        this.recover(err.name + ': ' + err.message);
      }
    }

    // ---------- position ----------
    // The stretch of audio that runs up to now, ignoring hairline seams.
    range() {
      const b = this.audio.buffered;
      let i = b.length - 1;
      if (i < 0) return null;
      const e = b.end(i);
      while (i > 0 && b.start(i) - b.end(i - 1) < 0.3) i--;
      return { s: b.start(i), e };
    }
    // Where in our audio a moment of station time sits.
    positionFor(at) {
      let i = this.marks.length - 1;
      if (i < 0) return null;
      while (i > 0 && this.marks[i].at > at) i--;
      const p = this.marks[i].m + (at - this.marks[i].at), after = this.marks[i + 1];
      return after ? Math.min(p, after.m) : p;
    }
    want() { return this.positionFor(this.stationNow() - LEAD - this.target); }

    // Everything the page needs to draw itself.
    info() {
      const want = this.want(), r = this.range(), c = this.audio.currentTime, playing = this.state === 'playing';
      return {
        state: this.state, net: this.net, target: this.target, holdLeft: this.holdLeft, message: this.message,
        drift: want != null && playing ? c - want : null,
        history: want != null && r ? Math.max(0, want + this.target - r.s) : 0,
        ad: playing && this.ads.some(([a, b]) => c >= a && c < b),
      };
    }

    quietPause() { this.ownPause = now(); if (!this.audio.paused) this.audio.pause(); }
    jump(pos) {
      const r = this.range(), lo = r.s + 0.02;
      this.stats.jumps++;
      this.jumpAt = now();
      this.audio.currentTime = clamp(pos, lo, Math.max(lo, r.e - 0.4));
    }
    // Not enough audio saved up for this delay: rewind as far as possible and wait out the rest.
    hold(r) { this.quietPause(); this.jump(r.s); this.setState('holding'); }

    setTarget(v) {
      this.target = clamp(v, MIN_DELAY, MAX_DELAY);
      const want = this.want(), r = this.range();
      if (this.state === 'playing' && want != null && r) {
        this.checked = false; this.fixes = [];
        if (want < r.s) this.hold(r); else this.jump(want + this.comp);
      }
      this.tick();
      return this.target;
    }

    tick() {
      if (!this.ms || this.state === 'idle' || this.state === 'error') return;
      const want = this.want(), r = this.range(), a = this.audio;
      if (want == null || !r) { if (this.state !== 'connecting') this.setState('connecting'); return; }
      if (this.state === 'playing') { this.settle(want, r); return; }
      this.holdLeft = Math.max(0, r.s - want);
      if (want < r.s) { if (this.state !== 'holding') this.hold(r); return; }
      if (r.e - want < 0.5) { this.setState('connecting'); return; }
      if (!this.wantPlay) { this.setState('ready'); return; }
      this.checked = false; this.fixes = [];
      this.jump(want + this.comp);
      a.muted = this.muted;
      this.setState('playing');
      const p = a.play();
      if (p) p.catch(err => { if (err.name === 'NotAllowedError') { this.wantPlay = false; this.setState('ready'); } });
    }

    // Leave playback alone unless it is clearly out of place, and never correct it often.
    settle(want, r) {
      const t = now(), a = this.audio, off = a.currentTime - want;
      if (a.paused || a.seeking || t - this.jumpAt < 2.5 || t - this.waitAt < 2.5 || want < r.s || r.e - want < 2) return;
      if (!this.checked) {
        // First look after a jump: learn how late this browser resumes, so the next jump lands right.
        this.checked = true;
        if (Math.abs(off) > 0.12 && Math.abs(off) < 2) this.comp = clamp(this.comp - off, 0, 2);
      }
      if (Math.abs(off) < 0.4) return;
      this.fixes = this.fixes.filter(x => t - x < 120);
      if (this.fixes.length >= 3) return;
      this.fixes.push(t);
      this.jump(want + this.comp);
    }
  }
  RadioPlayer.LEAD = LEAD;
  RadioPlayer.MIN_DELAY = MIN_DELAY;
  RadioPlayer.MAX_DELAY = MAX_DELAY;
  window.RadioPlayer = RadioPlayer;
})();
