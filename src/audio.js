/* STRIKER '98 - Stadium WebAudio Synthesizer, Exciting Menu/Result Music (CC0 Procedural Synth),
   and Zero-Overlap Arabic Broadcast Commentary Engine. */
(function (g) {
  'use strict';
  let ac = null, crowd = null, started = false, muted = false;
  let sfxVol = 1.0, commVol = 1.0, musicVol = 0.75;
  let musicPlaying = false, musicTimer = null, musicStep = 0;

  function noiseBuffer(sec, brown) {
    const len = Math.floor(ac.sampleRate * sec);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; }
      else d[i] = w;
    }
    return buf;
  }

  function init() {
    if (started && ac) {
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return;
    }
    started = true;
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});

    // Continuous stadium crowd roar bed (audible, warm packed-stadium atmosphere!)
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(3.6, true);
    src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1450; lp.Q.value = 0.7;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
    crowd = ac.createGain();
    crowd.gain.value = muted ? 0 : 0.14 * sfxVol;
    src.connect(hp); hp.connect(lp); lp.connect(crowd); crowd.connect(ac.destination);
    src.start();

    const lfo = ac.createOscillator(); lfo.frequency.value = 0.12;
    const lfoGain = ac.createGain(); lfoGain.gain.value = 0.038;
    lfo.connect(lfoGain); lfoGain.connect(crowd.gain); lfo.start();

    // Periodic stadium crowd chant & clap cadence during live play!
    if (!init.chantLoop) {
      init.chantLoop = setInterval(() => {
        if (!ac || muted || musicPlaying || sfxVol <= 0.02 || ac.state === 'suspended') return;
        // 3-beat stadium clap + chant swell ("Ole! Ole!")
        for (let k = 0; k < 4; k++) {
          setTimeout(() => {
            if (!muted && !musicPlaying) burst(1350 + (k % 2) * 320, 1.1, 0.22, 0.075, 'bandpass');
          }, k * 360);
        }
        burst(680, 0.85, 1.35, 0.09, 'bandpass');
      }, 7500);
    }
  }

  function burst(freq, q, dur, vol, type) {
    if (!ac || muted || sfxVol <= 0.01) return;
    const s = ac.createBufferSource();
    s.buffer = noiseBuffer(dur + 0.05, false);
    const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const gn = ac.createGain();
    const t = ac.currentTime;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(vol * sfxVol, t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(gn); gn.connect(ac.destination);
    s.start(t); s.stop(t + dur + 0.05);
  }

  function tone(freq, dur, vol, type, slideTo, delay) {
    if (!ac || muted) return;
    const d0 = delay || 0;
    const o = ac.createOscillator(); o.type = type || 'sine';
    const gn = ac.createGain();
    const t = ac.currentTime + d0;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(vol, t + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(gn); gn.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // ---- Original CC0 Procedural 1998 Euro-Stadium Synth Anthem (Menu / Half-Time / Trophy Music) ----
  // Licence: 100% original procedural WebAudio composition created in-code (CC0 1.0 Public Domain).
  const BASS_SEQ = [110, 110, 220, 110, 130.81, 130.81, 146.83, 164.81, 87.31, 87.31, 174.61, 87.31, 98, 98, 196, 146.83];
  const LEAD_SEQ = [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25, 587.33, 0, 659.25, 698.46, 783.99, 659.25, 587.33, 523.25];
  const CHORD_ROOTS = [220, 261.63, 174.61, 196.00];

  function playMusicStep() {
    if (!musicPlaying || !ac || muted || musicVol <= 0.02) return;
    if (ac.state === 'suspended') return;
    const s = musicStep % 16;
    const mv = musicVol * 0.14;
    if (s % 4 === 0) {
      tone(135, 0.14, mv * 1.45, 'sine', 42);
    }
    if (s % 4 === 2) {
      burst(1850, 0.9, 0.11, mv * 0.65, 'bandpass');
      tone(190, 0.07, mv * 0.45, 'triangle', 110);
    }
    if (s % 2 === 1) {
      burst(6500, 1.8, 0.045, mv * 0.28, 'highpass');
    }
    const bf = BASS_SEQ[s];
    if (bf) tone(bf, 0.14, mv * 0.72, 'sawtooth', bf * 0.995);
    const lf = LEAD_SEQ[s];
    if (lf) {
      tone(lf, 0.19, mv * 0.48, 'sawtooth');
      tone(lf * 1.004, 0.19, mv * 0.36, 'square');
    }
    if (s % 4 === 0) {
      const root = CHORD_ROOTS[(Math.floor(musicStep / 4)) % 4];
      tone(root, 0.48, mv * 0.25, 'triangle');
      tone(root * 1.25, 0.48, mv * 0.20, 'triangle');
      tone(root * 1.5, 0.48, mv * 0.20, 'triangle');
    }
    musicStep++;
  }

  function startMusic() {
    init();
    if (musicPlaying) return;
    musicPlaying = true;
    if (crowd && ac) crowd.gain.setTargetAtTime(0.012, ac.currentTime, 0.15);
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = setInterval(playMusicStep, 128);
  }

  function stopMusic() {
    musicPlaying = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    if (crowd && ac && !muted) crowd.gain.setTargetAtTime(0.14 * sfxVol, ac.currentTime, 0.25);
  }

  // ---- Authentic Pea-Whistle Synthesis (Law 5: distinct short, foul, double & triple whistles!) ----
  function peaWhistle(dur, vol, delay) {
    if (!ac || muted || sfxVol <= 0.01) return;
    const d0 = delay || 0;
    const t = ac.currentTime + d0;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lfo = ac.createOscillator();
    const lfoG = ac.createGain(), gn = ac.createGain();
    o1.type = 'sine'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(2780, t);
    o2.frequency.setValueAtTime(2920, t);
    lfo.frequency.setValueAtTime(36, t);
    lfoG.gain.value = 95;
    lfo.connect(lfoG); lfoG.connect(o1.frequency); lfoG.connect(o2.frequency);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(vol * sfxVol, t + 0.015);
    gn.gain.setValueAtTime(vol * sfxVol * 0.9, t + Math.max(0.02, dur - 0.04));
    gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o1.connect(gn); o2.connect(gn); gn.connect(ac.destination);
    lfo.start(t); o1.start(t); o2.start(t);
    lfo.stop(t + dur + 0.02); o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  function whistlePattern(kind) {
    init();
    if (kind === 'double') {
      peaWhistle(0.24, 0.13, 0);
      peaWhistle(0.55, 0.14, 0.32);
    } else if (kind === 'triple') {
      peaWhistle(0.20, 0.13, 0);
      peaWhistle(0.20, 0.13, 0.28);
      peaWhistle(0.70, 0.15, 0.56);
    } else if (kind === 'foul') {
      peaWhistle(0.42, 0.15, 0);
    } else if (kind === 'long') {
      peaWhistle(0.58, 0.14, 0);
    } else {
      peaWhistle(0.24, 0.12, 0);
    }
  }

  // ---- Zero-Overlap Lazy Broadcast Commentary Pack (614 OGG Clips!) ----
  const PACK_SPEC = g.WE_PACK_SPEC || '';
  const CUE_FILES = g.WE_CUE_FILES || {};
  const CLIP_DURS = g.WE_CLIP_DURS || {};
  const CUE_DURS = g.WE_CUE_DURS || {};

  const spec = {};
  const audioCache = {};
  let baseUrl = 'audio/', packLoaded = 0, packTotal = 0, lastPick = {};

  function parseSpec() {
    if (Object.keys(spec).length) return;
    if (PACK_SPEC) {
      PACK_SPEC.split(',').forEach((entry) => {
        const bits = entry.split(':');
        if (bits[0]) spec[bits[0]] = Number(bits[1]) || 0;
      });
    } else if (CUE_FILES) {
      Object.keys(CUE_FILES).forEach((k) => { spec[k] = CUE_FILES[k].length; });
    }
  }

  function clipKeyName(name, i) {
    const arr = CUE_FILES[name];
    if (arr && arr[i - 1]) return arr[i - 1];
    const n = spec[name] || 1;
    return n === 1 ? name : name + '_' + (i < 10 ? '0' + i : i);
  }

  function clip(name, i) {
    parseSpec();
    const n = spec[name];
    if (!n) return null;
    const baseKey = clipKeyName(name, i);
    if (audioCache[baseKey]) return audioCache[baseKey];
    let a;
    try { a = new Audio(baseUrl + baseKey + '.ogg'); } catch (e) { return null; }
    a.preload = 'auto';
    a.__clipKey = baseKey;
    a.addEventListener('canplaythrough', () => { packLoaded++; }, { once: true });
    audioCache[baseKey] = a;
    packTotal++;
    return a;
  }

  function listFor(name) {
    parseSpec();
    const n = spec[name];
    if (!n) return null;
    const list = [];
    for (let i = 1; i <= n; i++) { const a = clip(name, i); if (a) list.push(a); }
    return list.length ? list : null;
  }

  function cueDuration(cue) {
    parseSpec();
    if (!cue) return 1.5;
    if (cue.indexOf('poss_') === 0) {
      const slug = cue.slice(5);
      return (CUE_DURS['carrier'] || 1.1) + (CUE_DURS['name_' + slug] || 1.0) + 0.08;
    }
    return CUE_DURS[cue] || 1.65;
  }

  function loadPack(base) {
    baseUrl = base || 'audio/';
    parseSpec();
    const hot = ['kickoff', 'attack', 'danger', 'pass', 'through', 'cross', 'header', 'carrier', 'goal', 'save', 'shot', 'celebrate', 'corner', 'tackle', 'slide'];
    for (const name of hot) {
      const n = spec[name] || 0;
      for (let i = 1; i <= Math.min(3, n); i++) clip(name, i);
    }
    return packTotal;
  }

  function duck(durSec) {
    if (!crowd || !ac || muted) return;
    const t = ac.currentTime;
    const d = Math.max(0.8, durSec || 1.6);
    crowd.gain.cancelScheduledValues(t);
    crowd.gain.setValueAtTime(crowd.gain.value, t);
    crowd.gain.linearRampToValueAtTime(0.055 * sfxVol, t + 0.08);
    crowd.gain.linearRampToValueAtTime(0.14 * sfxVol, t + d + 0.25);
  }

  let voiceEnd = 0, voiceEl = null, possTimer = null;
  function nowMs() { return (g.performance && g.performance.now) ? g.performance.now() : Date.now(); }

  function stopVoice() {
    if (possTimer) { clearTimeout(possTimer); possTimer = null; }
    try { if (voiceEl) { voiceEl.pause(); voiceEl.currentTime = 0; } } catch (e) {}
    voiceEl = null; voiceEnd = 0;
  }

  function getExactClipMs(el) {
    if (el && el.duration && isFinite(el.duration) && el.duration > 0.15) return el.duration * 1000;
    if (el && el.__clipKey && CLIP_DURS[el.__clipKey]) return CLIP_DURS[el.__clipKey] * 1000;
    return 1650;
  }

  function holdVoice(el) {
    voiceEl = el;
    const ms = getExactClipMs(el);
    voiceEnd = nowMs() + ms + 75; // 75ms natural breath gap so clips NEVER collide!
    return ms / 1000;
  }

  function sayPossession(slug, vol) {
    if (muted || commVol <= 0.02) return false;
    const car = listFor('carrier'), nm = listFor('name_' + slug);
    if (!car || !car.length || !nm || !nm.length) return say('name_' + slug, vol);
    const t0 = nowMs();
    if (t0 < voiceEnd) return false;
    const c = car[Math.floor(Math.random() * car.length)];
    const n = nm[Math.floor(Math.random() * nm.length)];
    const v = clampVol(vol);
    try {
      c.pause(); c.currentTime = 0; c.volume = v;
      const pr = c.play(); if (pr && pr.catch) pr.catch(() => {});
    } catch (e) { return false; }
    const dCarMs = getExactClipMs(c);
    const dNamMs = getExactClipMs(n);
    voiceEl = c;
    voiceEnd = t0 + dCarMs + dNamMs + 90;
    possTimer = setTimeout(() => {
      possTimer = null;
      try {
        voiceEl = n;
        n.pause(); n.currentTime = 0; n.volume = v;
        const pr2 = n.play(); if (pr2 && pr2.catch) pr2.catch(() => {});
      } catch (e) {}
    }, Math.max(220, dCarMs - 35));
    duck((dCarMs + dNamMs) / 1000);
    return true;
  }

  function clampVol(vol) {
    return Math.max(0, Math.min(1, (vol == null ? 1 : vol) * commVol));
  }

  function say(name, vol, force) {
    if (muted || commVol <= 0.02) return false;
    if (name.indexOf('poss_') === 0) return sayPossession(name.slice(5), vol);
    const t = nowMs();
    if (!force && t < voiceEnd) return false;
    if (force) stopVoice();
    const list = listFor(name);
    if (!list || !list.length) return false;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastPick[name]) i = (i + 1) % list.length;
    lastPick[name] = i;
    const a = list[i];
    try {
      a.pause(); a.currentTime = 0; a.volume = clampVol(vol);
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => {});
    } catch (e) { return false; }
    const dSec = holdVoice(a);
    duck(dSec);
    return true;
  }

  function cheer(power) {
    const p = power == null ? 1 : power;
    burst(960, 0.55, 1.1 + 1.0 * p, 0.24 + 0.18 * p, 'bandpass');
    setTimeout(() => burst(1650, 0.75, 0.8 + 0.7 * p, 0.16 + 0.14 * p, 'bandpass'), 85);
    setTimeout(() => burst(620, 0.6, 1.0, 0.14 + 0.10 * p, 'bandpass'), 200);
    if (p >= 1.1) setTimeout(() => applause(), 380);
  }
  function ooh() {
    burst(680, 1.2, 0.75, 0.22, 'bandpass');
    setTimeout(() => burst(460, 1.4, 0.85, 0.16, 'bandpass'), 150);
  }
  function applause() {
    for (let i = 0; i < 14; i++) setTimeout(() => burst(2200 + Math.random() * 1400, 1.2, 0.07, 0.05, 'bandpass'), i * 52);
  }

  const api = {
    init,
    loadPack,
    say,
    stopVoice,
    cueDuration,
    startMusic,
    stopMusic,
    whistlePattern,
    hasName: (slug) => { parseSpec(); return !!spec['name_' + slug]; },
    hasCue: (cue) => { parseSpec(); return !!spec[cue]; },
    sayPossession,
    cheer,
    ooh,
    applause,
    packStatus: () => ({ loaded: packLoaded, total: packTotal }),
    kick: () => { burst(1350, 1.2, 0.085, 0.22); tone(95, 0.085, 0.13 * sfxVol, 'sine', 48); },
    post: () => { tone(620, 0.24, 0.18 * sfxVol, 'triangle', 590); tone(1240, 0.18, 0.10 * sfxVol, 'sine'); ooh(); },
    save: () => { burst(620, 1.0, 0.13, 0.16); },
    tackle: () => { burst(340, 0.8, 0.16, 0.14, 'lowpass'); },
    slide: () => { burst(880, 0.9, 0.26, 0.11, 'bandpass'); },
    whistle: () => whistlePattern('short'),
    finalWhistle: () => whistlePattern('triple'),
    goal: () => {
      if (!ac || muted) return;
      const t = ac.currentTime;
      if (crowd) {
        crowd.gain.cancelScheduledValues(t);
        crowd.gain.setValueAtTime(crowd.gain.value, t);
        crowd.gain.linearRampToValueAtTime(0.32 * sfxVol, t + 0.28);
        crowd.gain.linearRampToValueAtTime(0.065 * sfxVol, t + 4.0);
      }
      cheer(1.25);
    },
    setVolumes: (sfx, comm, mus) => {
      if (sfx != null) sfxVol = Math.max(0, Math.min(1, sfx));
      if (comm != null) commVol = Math.max(0, Math.min(1, comm));
      if (mus != null) musicVol = Math.max(0, Math.min(1, mus));
      if (crowd && ac && !muted && !musicPlaying) crowd.gain.setTargetAtTime(0.055 * sfxVol, ac.currentTime, 0.1);
    },
    getVolumes: () => ({ sfx: sfxVol, comm: commVol, music: musicVol, muted }),
    mute: (m) => {
      muted = !!m;
      if (muted) stopVoice();
      if (crowd && ac) crowd.gain.setTargetAtTime(muted ? 0 : (musicPlaying ? 0.008 : 0.055 * sfxVol), ac.currentTime, 0.08);
    }
  };
  g.WE_AUDIO = api;
})(typeof window !== 'undefined' ? window : globalThis);
