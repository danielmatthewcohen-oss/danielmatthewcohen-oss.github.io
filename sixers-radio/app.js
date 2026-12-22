// Page controls: sync buttons, saved setups, game banner.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const now = () => performance.now() / 1000;
  const MIN = RadioPlayer.MIN_DELAY;
  const KEY = 'sixers-radio-v1';
  const STATION = '97.5 The Fanatic';
  // Same feed on three of the station's servers; the player moves to the next one if one fails.
  const STREAMS = [29318, 17573, 26433].map(n => `https://${n}.live.streamtheworld.com/WPENFMAAC/HLS/playlist.m3u8`);
  const DEFAULTS = {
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
  function change(v) {
    $('result').hidden = true;
    const short = applyDelay(v);
    if (short) offerTvPause(short, false); else hideTv();
    draw(true);
  }

  // ---------- Heard it / Saw it ----------
  let first = null;
  function tap(kind) {
    if (player.state !== 'playing') return;
    const t = now();
    if (!first || first.kind === kind || t - first.t > 90) { first = { kind, t }; $('result').hidden = true; draw(true); return; }
    const gap = t - first.t, radioFirst = first.kind === 'heard';
    first = null;
    const p = setup();
    undoState = { id: p.id, delay: p.delay, synced: p.synced, tvPause: p.tvPause };
    const short = applyDelay(player.target + (radioFirst ? gap : -gap));
    if (short) offerTvPause(short, false); else hideTv();
    $('resultText').textContent = gap < 0.2 ? 'Already lined up.' :
      radioFirst ? `Radio was ${secs(gap)} early. Fixed and saved.` :
      short ? `Radio is ${secs(short)} behind, even with no delay.` : `Radio was ${secs(gap)} late. Fixed and saved.`;
    $('result').hidden = false;
    draw(true);
  }
  for (const [id, kind] of [['tapHeard', 'heard'], ['tapSaw', 'saw']]) {
    $(id).addEventListener('pointerdown', e => { if (e.button === 0) tap(kind); });
    $(id).addEventListener('click', e => { if (e.detail === 0) tap(kind); }); // keyboard and VoiceOver
  }
  $('undo').onclick = () => {
    if (!undoState || undoState.id !== S.active) return;
    Object.assign(setup(), undoState); save();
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
    first = null; tvHeld = 0; $('result').hidden = true;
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
      sub = i.net === 'reconnecting' ? 'Reconnecting. Playing what’s saved up.' : `${STATION}, set for ${setup().name}`;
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
    text('syncHint', !playing ? 'Start listening first. Then use the next basket to match the radio to your TV.'
      : first ? (first.kind === 'heard' ? 'Now tap Saw it when that same play happens on TV.' : 'Now tap Heard it when Tom calls that same play.')
      : 'Pick a clear moment like a made basket. Tap each button the instant you hear it and see it, in whichever order they come.');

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
        if ((ev.status || ev.competitions[0].status).type.state === 'in') wait = 30;
      }
    } catch (e) { /* the score line is optional */ }
    setTimeout(loadGame, wait * 1000);
  }

  drawSetups();
  if (setup().tvPause > 0.3) offerTvPause(setup().tvPause, true);
  draw();
  loadGame();
  if (ok) player.open(STREAMS); // start filling the buffer so one tap plays right away
})();
