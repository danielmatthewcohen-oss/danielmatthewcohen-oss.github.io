// Time-shifted live radio player.
//
// The station's browser feed is HLS: a playlist of 10-second raw AAC (ADTS) files. Safari
// cannot buffer raw AAC in a way we can seek, so each AAC frame is repackaged here into fragmented MP4, which every
// browser's streaming player accepts. Playback then sits a chosen number of
// seconds behind the newest audio received (the "live edge").
(() => {
  'use strict';

  const MIN_DELAY = 2;      // seconds of cushion so playback never runs dry
  const LEAD = 12;          // audio arrives in 10 s pieces, so "live" is this far behind the newest arrival
  const KEEP = 360;         // seconds of audio kept in memory
  const MAX_DELAY = KEEP - 15;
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
      this.clear();
      audio.addEventListener('pause', () => {
        // Paused from the lock screen, by a call, or by unplugged headphones: keep buffering.
        if (this.state === 'playing' && now() - this.ownPause > 1) { this.wantPlay = false; this.setState('ready'); }
      });
      audio.addEventListener('error', () => { if (this.state !== 'idle' && audio.error) this.recover('Playback error ' + audio.error.code); });
      setInterval(() => this.tick(), 200);
    }
    static get MediaSourceClass() { return window.ManagedMediaSource || window.MediaSource || null; }
    static supported() {
      const M = RadioPlayer.MediaSourceClass;
      return !!(M && window.fetch && (M.isTypeSupported('audio/mp4; codecs="mp4a.40.5"') || M.isTypeSupported('audio/mp4; codecs="mp4a.40.2"')));
    }
    clear() {
      this.ms = null; this.sb = null; this.reader = new FrameReader();
      this.frames = []; this.fedTicks = 0; this.queuedTick = 0; this.seq = 1; this.initSent = false;
      this.samples = []; this.tail = null; this.splicing = false; this.pending = [];
      this.lastData = 0; this.holdLeft = 0; this.ownPause = -10; this.retry = 0; this.bytes = 0;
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
      const urls = this.urls, want = this.wantPlay;
      console.warn('[radio] restarting:', why);
      this.close();
      if (this.restarts.length > 3) { this.message = why; this.setState('error'); return; }
      this.wantPlay = want;
      setTimeout(() => { if (this.state === 'idle') this.open(urls); }, 800);
    }

    async connect(my) {
      this.abort = new AbortController();
      this.setNet(this.tail ? 'reconnecting' : 'connecting');
      try {
        const signal = this.abort.signal, url = this.urls[this.retry % this.urls.length];
        const get = async u => {
          const res = await fetch(u, { signal, cache: 'no-store' });
          if (!res.ok) throw new Error('Station answered ' + res.status);
          return res;
        };
        const lines = async u => (await (await get(u)).text()).split(/\r?\n/).filter(Boolean);
        const list = new URL((await lines(url)).find(l => l[0] !== '#'), url).href;
        if (this.tail && this.tail.length >= 1024) { this.splicing = true; this.spliceStart = now(); this.pending = []; }
        let next = -1, fresh = now();
        for (;;) {
          const pl = await lines(list);
          const tag = pl.find(l => l.startsWith('#EXT-X-MEDIA-SEQUENCE:'));
          let n = tag ? parseInt(tag.split(':')[1], 10) : 0;
          for (const file of pl.filter(l => l[0] !== '#')) {
            if (n >= next) {
              const piece = new Uint8Array(await (await get(new URL(file, list).href)).arrayBuffer());
              if (my !== this.session) return;
              next = n + 1; fresh = now(); this.retry = 0;
              this.setNet('live');
              this.receive(stripTag(piece));
            }
            n++;
          }
          if (now() - fresh > 30) throw new Error('Station stopped sending audio');
          await new Promise(r => setTimeout(r, 1000));
          if (my !== this.session) return;
        }
      } catch (err) {
        if (my !== this.session) return;
        this.setNet('reconnecting');
        const wait = Math.min(8, 2 ** this.retry++);
        this.reconnectTimer = setTimeout(() => { if (my === this.session) this.connect(my); }, wait * 1000);
      }
    }

    receive(bytes) {
      this.bytes += bytes.length;
      this.lastData = now();
      if (this.splicing) {
        // A new connection replays the last half minute; skip to where the old one stopped.
        this.pending.push(bytes);
        const all = concat(this.pending);
        const at = indexOfBytes(all, this.tail);
        if (at < 0 && now() - this.spliceStart < 5) { this.pending = [all]; return; }
        this.splicing = false; this.pending = [];
        if (at >= 0) bytes = all.subarray(at + this.tail.length);
        else { this.reader.reset(); this.samples = []; bytes = all; }
        if (!bytes.length) return;
      }
      this.tail = bytes.length >= TAIL ? bytes.slice(-TAIL) : concat([this.tail || new Uint8Array(0), bytes]).slice(-TAIL);
      const frames = this.reader.push(bytes);
      if (!frames.length) return;
      for (const f of frames) this.frames.push(f);
      this.fedTicks += frames.length * 1024;
      const t = now();
      this.samples.push({ t, off: this.fedTicks / this.reader.cfg.rate - t });
      while (this.samples.length > 2 && t - this.samples[0].t > 30) this.samples.shift();
      this.pump();
    }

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

    range() {
      const b = this.audio.buffered;
      return b.length ? { s: b.start(b.length - 1), e: b.end(b.length - 1) } : null;
    }
    liveEdge() {
      if (!this.samples.length) return null;
      let m = -Infinity; for (const s of this.samples) if (s.off > m) m = s.off;
      return now() + m - LEAD;
    }
    quietPause() { this.ownPause = now(); if (!this.audio.paused) this.audio.pause(); }

    // Everything the page needs to draw itself.
    info() {
      const e = this.liveEdge(), r = this.range();
      const lag = e != null && this.state === 'playing' ? e - this.audio.currentTime : null;
      return { state: this.state, net: this.net, target: this.target, lag, history: e != null && r ? Math.max(0, e - r.s) : 0, holdLeft: this.holdLeft, message: this.message };
    }

    setTarget(v) {
      this.target = clamp(v, MIN_DELAY, MAX_DELAY);
      const e = this.liveEdge(), r = this.range();
      if (this.state === 'playing' && e != null && r) {
        const want = e - this.target;
        if (want >= r.s) { this.audio.currentTime = clamp(want, r.s, r.e - 0.4); this.audio.playbackRate = 1; }
      }
      this.tick();
      return this.target;
    }

    tick() {
      if (!this.ms || this.state === 'idle' || this.state === 'error') return;
      const e = this.liveEdge(), r = this.range(), a = this.audio;
      if (e == null || !r) { if (this.state !== 'connecting') this.setState('connecting'); return; }
      const want = e - this.target;
      if (want < r.s) {
        // Not enough audio saved up yet for this delay: rewind as far as possible and wait out the rest.
        this.holdLeft = r.s - want;
        if (this.state !== 'holding') { this.quietPause(); a.currentTime = r.s + 0.02; this.setState('holding'); }
        return;
      }
      this.holdLeft = 0;
      if (this.state !== 'playing') {
        if (r.e - want < 0.5) { this.setState('connecting'); return; }
        if (!this.wantPlay) { this.setState('ready'); return; }
        a.currentTime = want; a.playbackRate = 1; a.muted = this.muted;
        this.setState('playing');
        const p = a.play();
        if (p) p.catch(err => { if (err.name === 'NotAllowedError') { this.wantPlay = false; this.setState('ready'); } });
        return;
      }
      if (now() - this.lastData > 20) return;   // network gap: play on through what is saved
      const err = (e - a.currentTime) - this.target;
      if (Math.abs(err) > 0.8) { a.currentTime = clamp(want, r.s, r.e - 0.4); a.playbackRate = 1; }
      else if (Math.abs(err) > 0.1) a.playbackRate = 1 + clamp(err * 0.06, -0.03, 0.03);
      else if (a.playbackRate !== 1) a.playbackRate = 1;
    }
  }
  RadioPlayer.MIN_DELAY = MIN_DELAY;
  RadioPlayer.MAX_DELAY = MAX_DELAY;
  window.RadioPlayer = RadioPlayer;
})();
