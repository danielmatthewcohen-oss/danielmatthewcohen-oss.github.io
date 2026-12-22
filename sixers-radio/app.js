// Page controls: sync buttons, saved setups, game banner.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const now = () => performance.now() / 1000;
  const MIN = RadioPlayer.MIN_DELAY;
  const KEY = 'sixers-radio-v2';
  const STATION = '97.5 The Fanatic';
  // Same feed on three of the station's servers; the player moves to the next one if one fails.
  const STREAMS = [29318, 17573, 26433].map(n => `https://${n}.live.streamtheworld.com/WPENFMAAC/HLS/playlist.m3u8`);
  // Seconds from a play happening to it being in the station's feed. Measured against the
  // play-by-play times; each device then learns its own value when you fine-tune.
  const RADIO_LAG = 6;
  const DEFAULTS = {
    radioLag: RADIO_LAG,
    volume: 1, active: 'stream',
    setups: [
      { id: 'stream', name: 'Streaming app', delay: 20, synced: false, tvPause: 0 },
      { id: 'cable', name: 'Cable or antenna', delay: MIN, synced: false, tvPause: 0 },
    ],
  };

  // ---------- saved settings ----------
  let S = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.setups) && s.setups.length) return { ...DEFAULTS, ...s };
      const old = JSON.parse(localStorage.getItem('sixers-radio-v1'));
      if (old && Array.isArray(old.setups) && old.setups.length) {
        localStorage.removeItem('sixers-radio-v1');
        for (const p of old.setups) p.delay = Math.max(MIN, p.delay - 1); // delays are now counted from a slightly different point
        return { ...DEFAULTS, volume: old.volume, active: old.active, setups: old.setups };
      }
    } catch (e) { /* private browsing or damaged data: use defaults */ }
    return JSON.parse(JSON.stringify(DEFAULTS));
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not saved */ } };
  const setup = () => S.setups.find(p => p.id === S.active) || S.setups[0];
  const secs = v => v.toFixed(1) + ' s';

  const audio = $('audio');
  const ok = RadioPlayer.supported();
  const player = window.player = new RadioPlayer(audio);
  player.target = setup().delay;

  // ---------- listen / stop ----------
  function toggle() {
    if (!ok) return;
    if (player.wantPlay && player.state !== 'error') { player.stop(); draw(); return; }
    if (player.state === 'idle' || player.state === 'error') { player.restarts = []; player.open(STREAMS); }
    player.listen();
    draw();
  }
  $('play').onclick = toggle;
  function setMute(m) { player.setMuted(m); draw(); }
  $('mute').onclick = () => setMute(!player.muted);

  // Keep the phone from locking while listening; iPhones can cut the audio when they lock.
  let lock = null;
  async function keepAwake() {
    const want = player.state === 'playing' && document.visibilityState === 'visible';
    if (want && !lock && navigator.wakeLock) {
      try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
    } else if (!want && lock) { lock.release().catch(() => {}); lock = null; }
  }
  document.addEventListener('visibilitychange', keepAwake);

  // ---------- delay ----------
  let undoState = null, tvHeld = 0;
  // Returns how many seconds the radio still trails the TV (0 when the delay alone fixes it).
  function applyDelay(v) {
    const p = setup();
    const short = Math.max(0, MIN - v);
    p.delay = Math.round(player.setTarget(v) * 100) / 100;
    p.synced = true;
    p.tvPause = short > 0.3 ? Math.round((tvHeld + short) * 10) / 10 : tvHeld;
    save();
    return short > 0.3 ? short : 0;
  }
  // After a game-clock lineup, a fine-tune tells us how late this feed really runs. Remember it.
  let clockSetup = null;
  function learn(delta) {
    if (clockSetup !== S.active || Math.abs(delta) > 8) return;
    S.radioLag = Math.max(-10, Math.min(30, Math.round((S.radioLag - delta) * 100) / 100));
    save();
  }
  function change(v) {
    $('result').hidden = true;
    const before = player.target, short = applyDelay(v);
    if (!short) learn(player.target - before);
    if (short) offerTvPause(short, false); else hideTv();
    draw(true);
  }

  function remember() {
    const p = setup();
    undoState = { id: p.id, delay: p.delay, synced: p.synced, tvPause: p.tvPause, radioLag: S.radioLag, clockSetup };
  }

  // ---------- by game clock ----------
  let game = null, quarter = 0, checking = 0;
  const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function typedClock() {
    const d = $('clockIn').value.replace(/\D/g, '');
    if (!d) return null;
    const m = Number(d.slice(0, -2) || 0), s = Number(d.slice(-2));
    return s < 60 && m * 60 + s <= (quarter > 4 ? 300 : 720) ? m * 60 + s : null;
  }
  const median = a => { const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; };
  // While the arena clock runs, "time of play + clock" stays constant, so plays fall into runs
  // that share one value. A stoppage starts a new run.
  function clockRuns(plays) {
    const runs = [];
    for (const p of plays) {
      if (!p.wallclock || !p.clock || !p.period) continue;
      const c = p.clock.displayValue.split(':').reduce((a, x) => a * 60 + Number(x), 0);
      const w = Date.parse(p.wallclock) / 1000, last = runs[runs.length - 1];
      if (last && last.q === p.period.number && Math.abs(w + c - median(last.sums.slice(-6))) <= 3) {
        last.sums.push(w + c); last.lo = Math.min(last.lo, c); last.w1 = Math.max(last.w1, w);
      } else runs.push({ q: p.period.number, sums: [w + c], hi: c, lo: c, w0: w, w1: w });
    }
    for (const r of runs) r.sum = median(r.sums.slice(0, 12));
    return runs;
  }
  // When did the clock read this? Null until a play after that moment has been posted.
  function whenClockRead(plays, period, clock) {
    const runs = clockRuns(plays).filter(r => r.q === period);
    const run = runs.find(r => r.lo < clock && clock <= r.hi) || runs.find(r => r.hi <= clock && r.lo < clock);
    return run ? run.sum - clock : null;
  }
  // The other way round: what did the clock read at this moment, and what had just happened?
  function gameAt(plays, w) {
    const runs = clockRuns(plays);
    let i = runs.length - 1;
    while (i >= 0 && runs[i].w0 > w) i--;
    if (i < 0) return null;
    const r = runs[i], after = runs[i + 1];
    let c = r.sum - w;
    if (w <= r.w1) c = Math.min(r.hi, Math.max(r.lo, c));
    else if (after) c = after.q === r.q ? Math.min(r.lo, Math.max(after.hi, after.sum - w)) : r.lo;
    let play = null;
    for (const p of plays) if (p.wallclock && Date.parse(p.wallclock) / 1000 <= w) play = p;
    const stopped = /timeout|foul|end of|free throw|violation|review/i.test(play ? play.text : '');
    if (!after && w > r.w1) c = stopped ? r.lo : Math.min(r.lo, c);
    return { q: r.q, clock: Math.max(0, c), text: play ? play.text : '', sure: !!after || w <= r.w1 };
  }
  let plays = [];
  async function loadPlays() {
    const r = await fetch(ESPN + 'summary?event=' + game.id, { cache: 'no-store' });
    const got = (await r.json()).plays;
    if (got && got.length) plays = got;
  }
  // Keep the play list fresh while the "radio is at" readout needs it.
  (async () => {
    for (;;) {
      if (game && game.live && player.state === 'playing' && document.visibilityState === 'visible') { try { await loadPlays(); } catch (e) { /* next time */ } }
      await new Promise(r => setTimeout(r, plays.length || !game || !game.live ? 8000 : 2000));
    }
  })();
  const quarterName = q => q < 5 ? 'Q' + q : q === 5 ? 'OT' : (q - 4) + 'OT';
  function drawWhere(i) {
    const on = i.state === 'playing' && !!(game && game.live);
    $('where').hidden = !on;
    if (!on) return;
    const at = plays.length ? gameAt(plays, player.stationNow() - RadioPlayer.LEAD - i.target + (i.drift || 0) - S.radioLag) : null;
    if (!at) { $('whereClock').textContent = '…'; $('wherePlay').textContent = 'Finding the spot in the game'; return; }
    const over = at.clock < 0.5 && /^end of/i.test(at.text);
    text('whereHint', at.sure ? 'Your TV’s clock should match. More time left on TV means the radio is early. Less means it’s late.' : 'The ~ means this is a guess until the play-by-play catches up, usually within half a minute.');
    const label = over ? (at.q === 2 ? 'Halftime' : 'End ' + quarterName(at.q)) : `${at.sure ? '' : '~'}${quarterName(at.q)} ${clockText(at.clock)}`;
    if ($('whereClock').textContent !== label) $('whereClock').textContent = label;
    if ($('wherePlay').textContent !== at.text) $('wherePlay').textContent = at.text;
  }
  async function byClock() {
    const clock = typedClock(), tapped = player.stationNow(), period = quarter;
    if (clock == null || !game || !game.live) return;
    const my = ++checking;
    $('clockIn').blur();
    first = null;
    say(`Got it. Finding when the clock hit ${clockText(clock)}…`, false);
    let happened = null;
    for (let i = 0; i < 25 && my === checking; i++) {
      try {
        await loadPlays();
        happened = whenClockRead(plays, period, clock);
      } catch (e) { /* try again */ }
      if (happened != null) break;
      if (i === 1) say('Waiting for the play-by-play to catch up. This can take half a minute.', false);
      await new Promise(r => setTimeout(r, 4000));
    }
    if (my !== checking) return;
    const tvLag = happened == null ? null : tapped - happened;
    if (tvLag == null) { say('No play has been posted for that time yet. Check the quarter and time, then try again.', false); return; }
    if (tvLag < -4 || tvLag > 300) { say(`${clockText(clock)} doesn’t match where the game is now. Check the quarter and time, then try again.`, false); return; }
    remember();
    const short = applyDelay(tvLag - S.radioLag - RadioPlayer.LEAD);
    clockSetup = S.active;
    if (short) offerTvPause(short, false); else hideTv();
    say(short ? `Your TV is about ${secs(short)} ahead of the radio.` : `Lined up. Your TV runs about ${Math.max(0, Math.round(tvLag))} s behind the arena. If it’s a touch off, fine-tune below and it will remember.`, true);
    draw();
  }
  function say(msg, undo) { $('resultText').textContent = msg; $('undo').hidden = !undo; $('result').hidden = false; }
  $('clockIn').oninput = e => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 4);
    e.target.value = d.length > 2 ? d.slice(0, -2) + ':' + d.slice(-2) : d;
    draw();
  };
  $('clockIn').onkeydown = e => { if (e.key === 'Enter') byClock(); };
  $('clockGo').addEventListener('pointerdown', e => { if (e.button === 0 && !$('clockGo').disabled) { e.preventDefault(); byClock(); } });
  $('clockGo').addEventListener('click', e => { if (e.detail === 0) byClock(); });
  $('quarters').append(...[1, 2, 3, 4, 5].map(n => {
    const b = document.createElement('button');
    b.textContent = n > 4 ? 'OT' : 'Q' + n; b.dataset.q = n;
    b.onclick = () => { quarter = n > 4 && game && game.period > 5 ? game.period : n; draw(); };
    return b;
  }));

  // ---------- Heard it / Saw it ----------
  let first = null;
  function tap(kind) {
    if (player.state !== 'playing') return;
    const t = now();
    checking++;
    if (!first || first.kind === kind || t - first.t > 90) { first = { kind, t }; $('result').hidden = true; draw(true); return; }
    const gap = t - first.t, radioFirst = first.kind === 'heard';
    first = null;
    remember();
    const before = player.target;
    const short = applyDelay(player.target + (radioFirst ? gap : -gap));
    if (short) offerTvPause(short, false); else { hideTv(); learn(player.target - before); }
    $('resultText').textContent = gap < 0.2 ? 'Already lined up.' :
      radioFirst ? `Radio was ${secs(gap)} early. Fixed and saved.` :
      short ? `Radio is ${secs(short)} behind, even with no delay.` : `Radio was ${secs(gap)} late. Fixed and saved.`;
    $('undo').hidden = false; $('result').hidden = false;
    draw(true);
  }
  for (const [id, kind] of [['tapHeard', 'heard'], ['tapSaw', 'saw']]) {
    $(id).addEventListener('pointerdown', e => { if (e.button === 0) tap(kind); });
    $(id).addEventListener('click', e => { if (e.detail === 0) tap(kind); }); // keyboard and VoiceOver
  }
  $('undo').onclick = () => {
    if (!undoState || undoState.id !== S.active) return;
    const u = undoState;
    Object.assign(setup(), { delay: u.delay, synced: u.synced, tvPause: u.tvPause });
    S.radioLag = u.radioLag; clockSetup = u.clockSetup; save();
    player.setTarget(undoState.delay); hideTv(); $('result').hidden = true; draw(true);
  };

  // ---------- radio is behind: hold the TV back ----------
  let tvNeed = 0, tvEnd = 0, beepCtx = null;
  function offerTvPause(sec, remembered) {
    tvNeed = sec; tvEnd = 0;
    $('tvTitle').textContent = `Pause your TV for ${secs(sec)}`;
    $('tvText').textContent = remembered
      ? 'Last time the TV was ahead of the radio by this much. Pause the TV, tap the button, and press play on the TV when it beeps.'
      : 'Your TV is ahead of the radio, and live radio can’t skip forward. Pause the TV, tap the button, and press play on the TV when it beeps.';
    $('tvCount').hidden = true; $('tvGo').hidden = false; $('tvCard').hidden = false;
  }
  function hideTv() { tvEnd = 0; $('tvCard').hidden = true; }
  function beep() {
    if (!beepCtx) return;
    const o = beepCtx.createOscillator(), g = beepCtx.createGain(), t = beepCtx.currentTime;
    o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(beepCtx.destination); o.start(t); o.stop(t + 0.36);
  }
  $('tvGo').onclick = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx && !beepCtx) beepCtx = new Ctx();
    if (beepCtx) beepCtx.resume();
    tvEnd = now() + tvNeed;
    $('tvGo').hidden = true; $('tvCount').hidden = false;
    const step = () => {
      if (!tvEnd) return;
      const left = tvEnd - now();
      if (left > 0) { $('tvCount').textContent = left.toFixed(1); requestAnimationFrame(step); return; }
      tvEnd = 0; tvHeld = Math.round((tvHeld + tvNeed) * 10) / 10;
      beep(); $('tvCount').textContent = 'Press play on the TV';
      setTimeout(() => { if (!tvEnd && $('tvGo').hidden) hideTv(); }, 4000);
    };
    step();
  };

  // ---------- fine-tune ----------
  document.querySelectorAll('[data-d]').forEach(b => { b.onclick = () => change(player.target + Number(b.dataset.d)); });
  const bar = $('bar');
  let drag = null, span = 60;
  const barDelay = e => { const r = bar.getBoundingClientRect(); return Math.max(MIN, Math.min(1, Math.max(0, 1 - (e.clientX - r.left) / r.width)) * span); };
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); drag = barDelay(e); draw(true); });
  bar.addEventListener('pointermove', e => { if (drag != null) { drag = barDelay(e); draw(true); } });
  bar.addEventListener('pointerup', () => { if (drag != null) { const v = drag; drag = null; change(v); } });
  bar.addEventListener('pointercancel', () => { drag = null; });

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') { e.preventDefault(); toggle(); }
    else if (e.repeat && k !== 'arrowleft' && k !== 'arrowright') return;
    else if (k === 'r') tap('heard');
    else if (k === 't') tap('saw');
    else if (k === 'm') setMute(!player.muted);
    else if (k === 'arrowleft') { e.preventDefault(); change(player.target + (e.shiftKey ? 1 : 0.25)); }
    else if (k === 'arrowright') { e.preventDefault(); change(player.target - (e.shiftKey ? 1 : 0.25)); }
  });

  // ---------- setups ----------
  function activate(id) {
    S.active = id; save();
    first = null; tvHeld = 0; clockSetup = null; checking++; $('result').hidden = true;
    const p = setup();
    player.setTarget(p.delay);
    if (p.tvPause > 0.3) offerTvPause(p.tvPause, true); else hideTv();
    drawSetups(); draw(true);
  }
  function drawSetups() {
    $('chips').replaceChildren(...S.setups.map(p => {
      const b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('span');
      b.className = 'chip'; b.setAttribute('aria-pressed', p.id === S.active);
      n.textContent = p.name; n.style.fontWeight = 600;
      d.textContent = !p.synced ? 'not lined up yet' : p.tvPause > 0.3 ? `pause TV ${secs(p.tvPause)}` : secs(p.delay);
      b.append(n, d); b.onclick = () => activate(p.id);
      return b;
    }));
    $('remove').hidden = S.setups.length < 2;
  }
  $('add').onclick = () => {
    const name = (prompt('Name this setup (for example: Prime Video, or Living room TV)') || '').trim().slice(0, 40);
    if (!name) return;
    const id = 's' + Date.now();
    S.setups.push({ id, name, delay: player.target, synced: false, tvPause: 0 });
    activate(id);
  };
  $('rename').onclick = () => {
    const name = (prompt('New name', setup().name) || '').trim().slice(0, 40);
    if (name) { setup().name = name; save(); drawSetups(); }
  };
  $('remove').onclick = () => {
    if (S.setups.length < 2 || !confirm(`Remove “${setup().name}”?`)) return;
    S.setups = S.setups.filter(p => p.id !== S.active);
    activate(S.setups[0].id);
  };

  // ---------- more ----------
  audio.volume = 0.5;
  $('volRow').hidden = Math.abs(audio.volume - 0.5) > 0.01; // iPhones only allow the side buttons
  audio.volume = S.volume;
  $('vol').value = S.volume;
  $('vol').oninput = e => { S.volume = Number(e.target.value); audio.volume = S.volume; save(); };

  // ---------- drawing ----------
  const text = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
  function draw() {
    const i = player.info(), on = player.wantPlay, playing = i.state === 'playing';
    const waiting = on && !playing && i.state !== 'error';
    $('play').classList.toggle('on', on && playing);
    $('play').classList.toggle('wait', waiting);
    $('play').setAttribute('aria-label', on ? 'Stop' : 'Listen');
    $('playIcon').setAttribute('d', on && i.state !== 'error' ? 'M6 6h12v12H6z' : 'M7 4l14 8-14 8z');
    $('mute').hidden = !playing; $('mute').setAttribute('aria-pressed', player.muted); text('mute', player.muted ? 'Unmute' : 'Mute');

    let status = 'Tap to listen', sub = STATION;
    if (!ok) { status = 'This browser is too old'; sub = 'On an iPhone, update to iOS 17.1 or later. On a computer, use Chrome, Edge or Safari.'; }
    else if (i.state === 'error') { status = 'Couldn’t play the radio'; sub = 'Tap to try again. (' + i.message + ')'; }
    else if (playing) {
      status = player.muted ? 'Muted' : 'Listening';
      sub = i.ad ? 'Station ad. The game comes right after.' : i.net === 'reconnecting' ? 'Reconnecting. Playing what’s saved up.' : `${STATION}, set for ${setup().name}`;
    } else if (on && i.state === 'holding') { status = `Starting in ${Math.max(1, Math.ceil(i.holdLeft))} s`; sub = 'Building up the delay for your TV'; }
    else if (on) { status = 'Connecting…'; }
    else if (i.net === 'reconnecting') { sub = 'Trying to reach the station…'; }
    text('status', status); text('sub', sub);

    for (const id of ['tapHeard', 'tapSaw']) $(id).disabled = !playing;
    if (!playing || (first && now() - first.t > 90)) first = null;
    $('tapHeard').classList.toggle('armed', !!first && first.kind === 'heard');
    $('tapSaw').classList.toggle('armed', !!first && first.kind === 'saw');
    $('tapHeard').classList.toggle('next', !!first && first.kind === 'saw');
    $('tapSaw').classList.toggle('next', !!first && first.kind === 'heard');
    text('syncHint', !playing ? 'Start listening first.'
      : first ? (first.kind === 'heard' ? 'Now tap Saw it when that same play happens on TV.' : 'Now tap Heard it when Tom calls that same play.')
      : 'Tap each button the instant you hear and see the same basket, in whichever order they come.');

    drawWhere(i);
    const live = !!(game && game.live), tc = typedClock();
    text('clockHint', live ? 'Type a time that’s about to come up on your TV, then tap the button the moment the clock hits it.' : 'This works while a Sixers game is being played.');
    for (const b of $('quarters').children) { const n = Number(b.dataset.q); b.disabled = !live; b.setAttribute('aria-pressed', live && (n === quarter || (n === 5 && quarter > 5))); }
    $('clockIn').disabled = !live;
    $('clockGo').disabled = !live || tc == null;
    text('clockGo', tc == null ? 'My TV shows…' : `My TV shows ${clockText(tc)}`);

    const v = drag != null ? drag : i.target;
    if (drag == null) span = Math.max(60, Math.ceil((v + 15) / 30) * 30);
    text('delay', v.toFixed(v % 1 && Math.abs(v * 10 % 1) > 0.01 ? 2 : 1));
    $('buf').style.width = Math.min(100, i.history / span * 100) + '%';
    $('head').style.left = (100 - v / span * 100) + '%';
    bar.setAttribute('aria-valuemax', span); bar.setAttribute('aria-valuenow', v.toFixed(1));
  }
  player.addEventListener('change', () => { draw(); keepAwake(); });
  setInterval(draw, 250);

  if ('mediaSession' in navigator && window.MediaMetadata) {
    const m = navigator.mediaSession;
    m.metadata = new MediaMetadata({ title: 'Sixers radio', artist: 'Tom McGinnis', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    m.setActionHandler('play', () => { if (!player.wantPlay) toggle(); });
    m.setActionHandler('pause', () => audio.pause());
    for (const a of ['seekbackward', 'seekforward', 'seekto']) { try { m.setActionHandler(a, null); } catch (e) { /* unsupported */ } }
  }

  // ---------- tonight's game ----------
  const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/';
  function gameLine(ev) {
    const c = ev.competitions[0], st = (c.status || ev.status).type;
    const us = c.competitors.find(t => t.team.abbreviation === 'PHI'), them = c.competitors.find(t => t !== us);
    const b = document.createElement('b'), out = [];
    if (st.state === 'in') {
      const s = document.createElement('span'); s.className = 'on'; s.textContent = 'Live ';
      b.textContent = `Sixers ${us.score}, ${them.team.shortDisplayName || them.team.abbreviation} ${them.score}`;
      out.push(s, b, ` ${st.shortDetail}`);
    } else if (st.state === 'pre') {
      b.textContent = `${us.homeAway === 'home' ? 'vs' : 'at'} ${them.team.shortDisplayName || them.team.abbreviation}`;
      out.push('Next: ', b, ' ' + new Date(ev.date).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
    }
    return out;
  }
  async function loadGame() {
    let wait = 300;
    try {
      const get = async u => (await fetch(ESPN + u, { cache: 'no-store' })).json();
      const today = (await get('scoreboard')).events || [];
      let ev = today.find(e => e.competitions[0].competitors.some(t => t.team.abbreviation === 'PHI'));
      if (!ev || ev.status.type.state === 'post') ev = ((await get('teams/phi')).team.nextEvent || [])[0];
      if (ev) {
        $('game').replaceChildren(...gameLine(ev));
        const st = ev.status || ev.competitions[0].status, live = st.type.state === 'in';
        if (live) wait = 30;
        if (live && (!game || game.period !== st.period)) quarter = st.period;
        game = { id: ev.id, live, period: st.period };
      }
    } catch (e) { /* the score line is optional */ }
    setTimeout(loadGame, wait * 1000);
  }

  $('details').onclick = async () => {
    const i = player.info(), b = audio.buffered;
    const d = JSON.stringify({ ...player.stats, state: i.state, net: i.net, delay: i.target, drift: i.drift, resume: player.comp, skew: player.skew, lag: S.radioLag, pieces: b.length, managed: !!window.ManagedMediaSource, codec: player.reader.cfg && player.reader.cfg.codec, ua: navigator.userAgent });
    try { await navigator.clipboard.writeText(d); $('details').textContent = 'Copied'; } catch (e) { prompt('Copy this:', d); }
    setTimeout(() => { $('details').textContent = 'Copy playback details'; }, 2500);
  };

  drawSetups();
  if (setup().tvPause > 0.3) offerTvPause(setup().tvPause, true);
  draw();
  loadGame();
  if (ok) player.open(STREAMS); // start filling the buffer so one tap plays right away
})();
