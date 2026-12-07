/* STRIKER '98 - Complete UI Flow, Responsive Controls, Input Buffer, Tournament Mode, Tactics/Subs & Interpolated Game Loop. */
(function (g) {
  'use strict';
  const WE = g.WE, R = g.WE_RENDER;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const SAVE_KEY = 'striker98_save_v2';

  const S = {
    screen: 'title',         // 'title' | 'hub' | 'setup' | 'tourney' | 'settings' | 'loading' | 'match' | 'pause' | 'subs' | 'result'
    mode: 'friendly',        // 'friendly' | 'tourney'
    step: 0,                 // setup step: 0 your team, 1 opponent, 2 stadium, 3 tactics & match settings
    formation: 0, ballStyle: 1, tactic: 1, cam: 0, speed: 1,
    teamA: 13, teamB: 0,     // Default showcase: Egypt (13) vs Brazil (0)!
    stadium: 0, difficulty: 'normal', halfSeconds: 150,
    btnScale: 1.0,
    match: null,
    tourney: null,           // 16-Team World Cup state (persisted in localStorage)
    t: 0, last: 0, acc: 0,
    keys: {},
    pointer: {},
    ui: null,
    charge: null,
    buffer: null,            // { id, pw, sx, sy, expires } — 350ms one-touch input buffer!
    selPitchIdx: 9,
    hudTime: 0,
    evSeq: 0,
    voiceTimers: []
  };

  // Restore saved settings & tournament progress
  try {
    const raw = g.localStorage && g.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const sv = JSON.parse(raw);
      if (sv.tourney) S.tourney = sv.tourney;
      if (sv.cam != null) S.cam = sv.cam;
      if (sv.difficulty) S.difficulty = sv.difficulty;
      if (sv.halfSeconds) S.halfSeconds = sv.halfSeconds;
      if (sv.ballStyle != null) S.ballStyle = sv.ballStyle;
      if (sv.btnScale != null) S.btnScale = sv.btnScale;
    }
  } catch (e) {}

  function saveState() {
    try {
      if (g.localStorage) {
        g.localStorage.setItem(SAVE_KEY, JSON.stringify({
          tourney: S.tourney, cam: S.cam, difficulty: S.difficulty,
          halfSeconds: S.halfSeconds, ballStyle: S.ballStyle, btnScale: S.btnScale
        }));
      }
    } catch (e) {}
  }

  let canvas, ctx, W = 1280, H = 720, dpr = 1;

  function resize() {
    const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: g.innerWidth, height: g.innerHeight };
    const cw = Math.max(320, Math.floor(r.width)), ch = Math.max(240, Math.floor(r.height));
    const hudCap = (g.WE_RENDER3D && g.WE_RENDER3D.lowDevice) ? 1.35 : 2;
    dpr = Math.min(hudCap, (g.devicePixelRatio || 1));
    W = cw; H = ch;
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layoutControls();
  }

  // Ergonomic 5-button FIFA/WE Mobile Arc Layout (safe on narrow phones & tablet aspect ratios!)
  function layoutControls() {
    const s = Math.min(1.25, Math.max(0.72, H / 640)) * (S.btnScale || 1.0);
    const dpadR = Math.max(50, Math.min(86, 0.135 * H * (S.btnScale || 1.0)));
    const pad = { x: 24 * s + dpadR, y: H - 24 * s - dpadR, r: dpadR, ox: 0, oy: 0, active: false };
    const bx = W - 20 * s, by = H - 20 * s;
    const buttons = [
      { id: 'shoot',   x: bx - 58 * s,  y: by - 62 * s,  r: 48 * s, label: 'O', sub: 'SHOOT', sub2: 'TACKLE', color: '#d32f2f' },
      { id: 'pass',    x: bx - 172 * s, y: by - 46 * s,  r: 45 * s, label: 'X', sub: 'PASS',  sub2: 'PRESS',  color: '#2e7d32' },
      { id: 'through', x: bx - 166 * s, y: by - 152 * s, r: 41 * s, label: '△', sub: 'THRU',  sub2: 'SWITCH', color: '#1565c0' },
      { id: 'lob',     x: bx - 58 * s,  y: by - 176 * s, r: 41 * s, label: '□', sub: 'LOB',   sub2: 'SLIDE',  color: '#6a1b9a' },
      { id: 'sprint',  x: bx - 258 * s, y: by - 102 * s, r: 38 * s, label: 'R1', sub: 'SPRINT', sub2: 'SPRINT', color: '#e68a00' }
    ];
    const prev = S.ui;
    S.ui = {
      dpad: pad, buttons,
      dirx: prev ? prev.dirx : 0, diry: prev ? prev.diry : 0,
      sprint: prev ? prev.sprint : false, contain: false, chargeRatio: 0
    };
  }

  // ---------------- Pointer & Keyboard Input ----------------
  function ptFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }

  function matchTapPause(p) {
    const s = Math.max(0.54, H / 720);
    return p.x > W - 76 * s && p.y < 72 * s;
  }

  function matchTapTactic(p) {
    const s = Math.max(0.54, H / 720);
    return p.x >= 14 * s && p.x <= 135 * s && p.y >= 56 * s && p.y <= 92 * s;
  }

  function onDown(e) {
    e.preventDefault();
    if (g.WE_AUDIO) {
      g.WE_AUDIO.init();
      if (!S.packInit) { S.packInit = true; try { g.WE_AUDIO.loadPack('audio/'); } catch (err) {} }
    }
    const p = ptFromEvent(e);
    if (S.screen === 'match') {
      if (g.WE_RENDER3D && g.WE_RENDER3D.isReplay) {
        g.WE_RENDER3D.stopReplay();
        return;
      }
      if (matchTapPause(p)) {
        S.screen = 'pause';
        return;
      }
      if (matchTapTactic(p) && S.match) {
        S.match.tactic = (S.match.tactic + 1) % WE.TACTICS.length;
        S.tactic = S.match.tactic;
        return;
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      handleMatchDown(e.pointerId, p);
    } else {
      handleTap(p);
    }
  }

  function onMove(e) {
    if (S.screen !== 'match') return;
    e.preventDefault();
    handleMatchMove(e.pointerId, ptFromEvent(e));
  }

  function onUp(e) {
    if (S.screen !== 'match') return;
    e.preventDefault();
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    handleMatchUp(e.pointerId);
  }

  function handleMatchDown(id, p) {
    const ui = S.ui;
    // Check action buttons first (generous 1.25x hit radius so thumb taps NEVER miss!)
    let bestBtn = null, bd = 1e9;
    for (const b of ui.buttons) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < b.r * 1.25 && d < bd) { bd = d; bestBtn = b; }
    }
    if (bestBtn) {
      S.pointer[id] = { kind: 'btn', btn: bestBtn.id };
      press(bestBtn.id);
      return;
    }
    if (p.x < W * 0.54) {
      const r = ui.dpad.r * 0.85;
      const ox = Math.min(W * 0.48, Math.max(r + 8, p.x));
      const oy = Math.min(H - 8, Math.max(r + 8, p.y));
      ui.dpad.ox = ox; ui.dpad.oy = oy; ui.dpad.active = true;
      S.pointer[id] = { kind: 'pad', ox, oy, vx: 0, vy: 0 };
      updatePad();
    } else {
      S.pointer[id] = { kind: 'none' };
    }
  }

  function handleMatchMove(id, p) {
    const st = S.pointer[id];
    if (!st) return;
    if (st.kind === 'pad') {
      const dx = p.x - st.ox, dy = p.y - st.oy;
      const r = S.ui.dpad.r * 0.82;
      const l = Math.hypot(dx, dy);
      const k = l > r ? r / l : 1;
      st.vx = (dx * k) / r; st.vy = (dy * k) / r;
      updatePad();
    }
  }

  function handleMatchUp(id) {
    const st = S.pointer[id];
    if (st && st.kind === 'btn') release(st.btn);
    delete S.pointer[id];
    if (st && st.kind === 'pad') {
      let hasPad = false;
      for (const k in S.pointer) if (S.pointer[k].kind === 'pad') hasPad = true;
      S.ui.dpad.active = hasPad;
      updatePad();
    }
  }

  function updatePad() {
    if (!S.ui) return;
    let x = 0, y = 0;
    for (const k in S.pointer) {
      const st = S.pointer[k];
      if (st.kind === 'pad') { x += st.vx || 0; y += st.vy || 0; }
    }
    if (S.keys['ArrowLeft'] || S.keys['a'] || S.keys['A']) x -= 1;
    if (S.keys['ArrowRight'] || S.keys['d'] || S.keys['D']) x += 1;
    if (S.keys['ArrowUp'] || S.keys['w'] || S.keys['W']) y -= 1;
    if (S.keys['ArrowDown'] || S.keys['s'] || S.keys['S']) y += 1;
    let l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; l = 1; }
    S.ui.autoSprint = false;
    const DEAD = 0.11;
    if (l > DEAD) {
      const mag = Math.min(1, (l - DEAD) / (1 - DEAD));
      const shaped = Math.pow(mag, 0.85);
      const ux = x / l, uy = y / l;
      S.ui.dirx = ux * shaped; S.ui.diry = uy * shaped;
      S.ui.padx = ux * shaped; S.ui.pady = uy * shaped;
      S.ui.mag = shaped;
    } else {
      S.ui.dirx = 0; S.ui.diry = 0; S.ui.padx = 0; S.ui.pady = 0; S.ui.mag = 0;
    }
  }

  // Convert screen-space stick `(sx, sy)` into TRUE pitch-space `(ax, ay)` via `stickToPitch`!
  // (Fixes the critical bug where raw `diry` was inverted on Passes, Through-balls & Shots!)
  function pitchAimFromScreen(m, sx, sy) {
    const mag = Math.hypot(sx || 0, sy || 0);
    if (mag < 0.22) return { ax: null, ay: null };
    const p = (m && m.userPlayer()) || (m && m.ball) || { x: 0, y: 0 };
    if (g.WE_RENDER3D && g.WE_RENDER3D.stickToPitch) {
      const v = g.WE_RENDER3D.stickToPitch(sx, sy, p.x, p.y);
      return { ax: v.x, ay: v.y };
    }
    return { ax: sx / mag, ay: -sy / mag };
  }

  function isUserAttacking(m) {
    if (!m) return false;
    if (m.state === 'kickoff') return m.kickoffTeam === m.userTeam;
    if (m.state === 'restart' && m.restartInfo) return m.restartInfo.team === m.userTeam;
    if (m.state === 'shootout' && m.pso) return m.pso.team === m.userTeam;
    if (m.ball.owner && m.ball.owner.team === m.userTeam) return true;
    if (!m.ball.owner && m.passTarget && m.passTarget.team === m.userTeam && m.passAge < 2.2) return true;
    const up = m.userPlayer();
    if (!m.ball.owner && up && Math.hypot(up.x - m.ball.x, up.y - m.ball.y) < 2.0 && m.ball.z < 1.35) return true;
    return false;
  }

  function press(id) {
    const m = S.match;
    if (!m || !S.ui) return;
    for (const b of S.ui.buttons) if (b.id === id) { b.pressed = 0.22; b.held = true; }
    if (id === 'sprint') { S.ui.sprint = true; return; }
    // #17: Only trigger kickoff when it is actually the USER team's kickoff!
    if (m.state === 'kickoff') {
      if (m.kickoffTeam === m.userTeam && (id === 'pass' || id === 'through' || id === 'lob' || id === 'shoot')) {
        m.executeKickoff();
      }
      return;
    }

    const attacking = isUserAttacking(m);
    if (attacking) {
      if (id === 'pass' || id === 'shoot' || id === 'through' || id === 'lob') {
        // #8 & #9: Lock active charge session to first pressed button + current restartId so second finger NEVER cancels it!
        if (!S.charge) {
          S.charge = { id, t: nowMs(), restartId: m.state === 'restart' ? m.restartId : null };
        }
      }
    } else {
      // Defensive actions trigger IMMEDIATELY on button-down for crisp responsiveness!
      if (id === 'pass') {
        S.ui.contain = true; // Hold X = Contain / Press!
      } else if (id === 'shoot') {
        m.userTackle();
        if (g.WE_AUDIO) g.WE_AUDIO.tackle();
      } else if (id === 'lob') {
        const aim = pitchAimFromScreen(m, S.ui.dirx, S.ui.diry);
        if (m.userSlide(aim.ax, aim.ay) && g.WE_AUDIO) g.WE_AUDIO.slide();
      } else if (id === 'through') {
        m.userSwitch();
      }
    }
  }

  function executeAttackAction(m, id, pw, sx, sy) {
    const aim = pitchAimFromScreen(m, sx, sy);
    let ok = false;
    if (id === 'pass') ok = m.userPass(pw, aim.ax, aim.ay);
    else if (id === 'through') ok = m.userThrough(pw, aim.ax, aim.ay);
    else if (id === 'lob') ok = m.userLob(pw, aim.ax, aim.ay);
    else if (id === 'shoot') ok = m.userShoot(pw, aim.ax, aim.ay);
    if (ok && g.WE_AUDIO) g.WE_AUDIO.kick();
    return ok;
  }

  function release(id) {
    const m = S.match;
    if (S.ui) {
      for (const b of S.ui.buttons) if (b.id === id) { b.held = false; b.pressed = 0; }
      if (id === 'sprint') S.ui.sprint = false;
      if (id === 'pass') S.ui.contain = false;
    }
    if (S.charge && S.charge.id === id) {
      if (S.ui) S.ui.chargeRatio = 0;
      const held = Math.max(0, (nowMs() - S.charge.t) / 1000);
      const pw = clamp(0.28 + held * 1.10, 0.25, 1.0);
      const sx = S.ui ? S.ui.dirx : 0;
      const sy = S.ui ? S.ui.diry : 0;
      const chargeRestartId = S.charge.restartId;
      S.charge = null;
      if (m) {
        // #9: If a set-piece expired while charging, cancel stale charge cleanly instead of firing into open play!
        if (chargeRestartId != null && (m.state !== 'restart' || m.restartId !== chargeRestartId)) return;
        const fired = executeAttackAction(m, id, pw, sx, sy);
        if (!fired) {
          S.buffer = { id, pw, sx, sy, expires: nowMs() + 450 };
        }
      }
    }
  }

  // ---------------- Dense, Non-Overlapping Arabic Commentary Wiring ----------------
  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function slugOf(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }

  function resolvePlayerSlug(p) {
    if (!p || !g.WE_AUDIO || !g.WE_AUDIO.hasName) return null;
    const s1 = slugOf(p.name);
    if (s1 && g.WE_AUDIO.hasName(s1)) return s1;
    const s2 = slugOf(p.fullName);
    if (s2 && g.WE_AUDIO.hasName(s2)) return s2;
    return null;
  }

  function cueDur(c) {
    if (g.WE_AUDIO && g.WE_AUDIO.cueDuration) return g.WE_AUDIO.cueDuration(c);
    return 1.8;
  }

  function commInit() {
    if (S.commInit || !g.WE.comm) return;
    S.commInit = true;
    g.WE.comm.init({ durOf: cueDur, gapMin: 1.35, gapMax: 2.35 });
  }

  function commPlay(cue, delayMs, vol, force) {
    if (!cue || !g.WE_AUDIO || !g.WE_AUDIO.say) return;
    commInit();
    const now = nowMs() / 1000;
    let at = now + (delayMs || 0) / 1000;
    if (!force && g.WE.comm) {
      const row = g.WE.comm.event(cue, at);
      if (row) at = row.start;
    }
    const wait = Math.max(0, (at - now) * 1000);
    const fire = () => { try { g.WE_AUDIO.say(cue, vol, force); } catch (e) {} };
    if (wait < 20) fire();
    else S.voiceTimers.push(setTimeout(fire, wait));
  }

  function commCancel() {
    for (const id of S.voiceTimers) clearTimeout(id);
    S.voiceTimers.length = 0;
    if (g.WE_AUDIO && g.WE_AUDIO.stopVoice) g.WE_AUDIO.stopVoice();
    if (g.WE.comm && g.WE.comm.reset) g.WE.comm.reset();
  }

  function cueFor(txt) {
    if (!txt) return null;
    if (txt.indexOf('GOAL!') === 0 || txt.indexOf('PENALTY GOAL') === 0) return 'goal';
    if (txt.indexOf('HEADER') === 0) return 'header';
    if (txt.indexOf('CROSSBAR') === 0 || txt.indexOf('POST!') === 0) return 'post';
    if (txt.indexOf('SHOT') === 0) return 'shot';
    if (txt.indexOf('CATCH') === 0) return 'catch';
    if (txt.indexOf('PUNCH') === 0) return 'punch';
    if (txt.indexOf('SAVE') === 0) return 'save';
    if (txt.indexOf('SLIDE TACKLE') === 0) return 'slide';
    if (txt.indexOf('TACKLE') === 0 || txt.indexOf('INTERCEPTION') === 0) return 'tackle';
    if (txt.indexOf('THROW IN') === 0) return 'throwin';
    if (txt.indexOf('CORNER') === 0) return 'corner';
    if (txt.indexOf('INDIRECT FREE KICK') === 0 || txt.indexOf('FREE KICK') === 0) return 'freekick';
    if (txt.indexOf('HANDBALL') === 0) return 'handball';
    if (txt.indexOf('PENALTY') === 0) return 'penalty';
    if (txt.indexOf('CROSS') === 0) return 'cross';
    if (txt.indexOf('GOAL KICK') === 0) return 'goalkick';
    if (txt.indexOf('OFFSIDE') === 0) return 'offside';
    if (txt.indexOf('FOUL') === 0) return 'foul';
    if (txt.indexOf('YELLOW') === 0) return 'yellow';
    if (txt.indexOf('RED CARD') === 0 || txt.indexOf('SECOND YELLOW') === 0) return 'red';
    if (txt.indexOf('SECOND HALF') === 0) return 'half2';
    return null;
  }

  // ---------------- 16-Team World Cup '98 Tournament Engine ----------------
  function createTournament(userTeamIdx) {
    const n = WE.TEAMS.length;
    const pool = [];
    for (let i = 0; i < n; i++) if (i !== userTeamIdx) pool.push(i);
    // Shuffle opponents
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const all = [userTeamIdx, ...pool];
    const groups = [];
    for (let gIdx = 0; gIdx < 4; gIdx++) {
      const members = all.slice(gIdx * 4, gIdx * 4 + 4);
      const table = members.map(ti => ({ team: ti, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
      // 3 rounds of 2 matches each
      const rounds = [
        [[members[0], members[1]], [members[2], members[3]]],
        [[members[0], members[2]], [members[1], members[3]]],
        [[members[0], members[3]], [members[1], members[2]]]
      ];
      groups.push({ name: 'GROUP ' + 'ABCD'[gIdx], members, table, rounds, results: [[], [], []] });
    }
    S.tourney = {
      userTeam: userTeamIdx,
      stage: 'groups', // 'groups' (round 0..2) | 'qf' | 'sf' | 'final' | 'champion'
      round: 0,
      groups,
      bracket: { qf: [], sf: [], final: null, winner: null }
    };
    saveState();
  }

  function simCpuScore(idxA, idxB, knockout) {
    const rA = WE.RATINGS[WE.TEAMS[idxA].id] || [78, 78, 78, 78];
    const rB = WE.RATINGS[WE.TEAMS[idxB].id] || [78, 78, 78, 78];
    const strA = (rA[0] + rA[1] + rA[2] + rA[3]) / 400;
    const strB = (rB[0] + rB[1] + rB[2] + rB[3]) / 400;
    let gA = Math.floor(Math.random() * 3.2 * strA + (Math.random() < strA * 0.5 ? 1 : 0));
    let gB = Math.floor(Math.random() * 3.2 * strB + (Math.random() < strB * 0.5 ? 1 : 0));
    if (knockout && gA === gB) {
      if (Math.random() < strA / (strA + strB)) gA++; else gB++;
    }
    return [gA, gB];
  }

  function recordGroupResult(grp, tA, tB, gA, gB) {
    const rowA = grp.table.find(r => r.team === tA);
    const rowB = grp.table.find(r => r.team === tB);
    if (!rowA || !rowB) return;
    rowA.p++; rowB.p++;
    rowA.gf += gA; rowA.ga += gB;
    rowB.gf += gB; rowB.ga += gA;
    if (gA > gB) { rowA.w++; rowA.pts += 3; rowB.l++; }
    else if (gB > gA) { rowB.w++; rowB.pts += 3; rowA.l++; }
    else { rowA.d++; rowB.d++; rowA.pts += 1; rowB.pts += 1; }
    grp.table.sort((a, b) => (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf));
  }

  function getNextTourneyFixture() {
    const tr = S.tourney;
    if (!tr) return null;
    if (tr.stage === 'groups') {
      const grp = tr.groups[0]; // User is always seeded into Group A!
      const pair = grp.rounds[tr.round].find(pr => pr[0] === tr.userTeam || pr[1] === tr.userTeam);
      if (!pair) return null;
      return { teamA: tr.userTeam, teamB: pair[0] === tr.userTeam ? pair[1] : pair[0], knockout: false, label: 'WORLD CUP  •  GROUP A  MD ' + (tr.round + 1) };
    }
    if (tr.stage === 'qf' || tr.stage === 'sf') {
      const list = tr.bracket[tr.stage];
      const tie = list.find(x => x.a === tr.userTeam || x.b === tr.userTeam);
      if (!tie) return null;
      return { teamA: tr.userTeam, teamB: tie.a === tr.userTeam ? tie.b : tie.a, knockout: true, label: tr.stage === 'qf' ? 'WORLD CUP  •  QUARTER-FINAL' : 'WORLD CUP  •  SEMI-FINAL' };
    }
    if (tr.stage === 'final' && tr.bracket.final) {
      const f = tr.bracket.final;
      return { teamA: tr.userTeam, teamB: f.a === tr.userTeam ? f.b : f.a, knockout: true, label: 'WORLD CUP 98  •  THE FINAL' };
    }
    return null;
  }

  function advanceTournamentAfterMatch(m) {
    const tr = S.tourney;
    if (!tr) return;
    const gUser = m.score[0], gOpp = m.score[1];
    const userWon = gUser > gOpp || (gUser === gOpp && m.psoScore[0] > m.psoScore[1]);

    if (tr.stage === 'groups') {
      const r = tr.round;
      for (let gi = 0; gi < 4; gi++) {
        const grp = tr.groups[gi];
        for (const [a, b] of grp.rounds[r]) {
          if (a === tr.userTeam || b === tr.userTeam) {
            const ga = a === tr.userTeam ? gUser : gOpp;
            const gb = b === tr.userTeam ? gUser : gOpp;
            recordGroupResult(grp, a, b, ga, gb);
            grp.results[r].push([a, b, ga, gb]);
          } else {
            const [ga, gb] = simCpuScore(a, b, false);
            recordGroupResult(grp, a, b, ga, gb);
            grp.results[r].push([a, b, ga, gb]);
          }
        }
      }
      tr.round++;
      if (tr.round >= 3) {
        const userRank = tr.groups[0].table.findIndex(x => x.team === tr.userTeam);
        if (userRank > 1) {
          tr.stage = 'eliminated';
        } else {
          const G = tr.groups.map(g2 => g2.table.map(x => x.team));
          tr.bracket.qf = [
            { a: G[0][0], b: G[1][1], res: null },
            { a: G[2][0], b: G[3][1], res: null },
            { a: G[1][0], b: G[0][1], res: null },
            { a: G[3][0], b: G[2][1], res: null }
          ];
          tr.stage = 'qf';
        }
      }
    } else if (tr.stage === 'qf') {
      const winners = [];
      for (const tie of tr.bracket.qf) {
        if (tie.a === tr.userTeam || tie.b === tr.userTeam) {
          tie.res = [tie.a === tr.userTeam ? gUser : gOpp, tie.b === tr.userTeam ? gUser : gOpp];
          winners.push(userWon ? tr.userTeam : (tie.a === tr.userTeam ? tie.b : tie.a));
        } else {
          const [ga, gb] = simCpuScore(tie.a, tie.b, true);
          tie.res = [ga, gb];
          winners.push(ga > gb ? tie.a : tie.b);
        }
      }
      if (!userWon) tr.stage = 'eliminated';
      else {
        tr.bracket.sf = [{ a: winners[0], b: winners[1], res: null }, { a: winners[2], b: winners[3], res: null }];
        tr.stage = 'sf';
      }
    } else if (tr.stage === 'sf') {
      const winners = [];
      for (const tie of tr.bracket.sf) {
        if (tie.a === tr.userTeam || tie.b === tr.userTeam) {
          tie.res = [tie.a === tr.userTeam ? gUser : gOpp, tie.b === tr.userTeam ? gUser : gOpp];
          winners.push(userWon ? tr.userTeam : (tie.a === tr.userTeam ? tie.b : tie.a));
        } else {
          const [ga, gb] = simCpuScore(tie.a, tie.b, true);
          tie.res = [ga, gb];
          winners.push(ga > gb ? tie.a : tie.b);
        }
      }
      if (!userWon) tr.stage = 'eliminated';
      else {
        tr.bracket.final = { a: winners[0], b: winners[1], res: null };
        tr.stage = 'final';
      }
    } else if (tr.stage === 'final') {
      tr.bracket.final.res = [gUser, gOpp];
      tr.bracket.winner = userWon ? tr.userTeam : (tr.bracket.final.a === tr.userTeam ? tr.bracket.final.b : tr.bracket.final.a);
      tr.stage = userWon ? 'champion' : 'eliminated';
    }
    saveState();
  }

  // ---------------- Match Launch ----------------
  function startMatch(customOpts) {
    if (g.WE_AUDIO && g.WE_AUDIO.stopMusic) g.WE_AUDIO.stopMusic();
    commCancel();
    const o = customOpts || {};
    const tA = o.teamA != null ? o.teamA : S.teamA;
    const tB = o.teamB != null ? o.teamB : S.teamB;
    S.teamA = tA; S.teamB = tB;
    S.match = new WE.Match({
      teamA: tA, teamB: tB, userTeam: 0, halfSeconds: S.halfSeconds,
      difficulty: S.difficulty, stadium: S.stadium, form: S.formation,
      ball: S.ballStyle, tactic: S.tactic, cam: S.cam, knockout: !!o.knockout
    });
    S.screen = 'loading';
    S.acc = 0;
    S.evSeq = 0;
    S.commTension = 0;
    S.lastGoalReplaySeq = -1;
    S.tourneyAdvanced = false;
    layoutControls();
    setTimeout(() => { if (S.screen === 'loading') S.screen = 'match'; }, 90);

    // Pre-match Arabic broadcast intro!
    commPlay('pre', 350);
    const ta = WE.TEAMS[tA], tb = WE.TEAMS[tB];
    if (ta && tb) {
      commPlay('team_' + ta.id, 3800);
      commPlay('team_' + tb.id, 5600);
    }
    commPlay('kickoff', 7400);
  }

  // ---------------- Menu Hit Regions & Navigation ----------------
  const SET_ROWS = [
    { id: 'form', label: 'FORMATION', n: 5 },
    { id: 'tactic', label: 'TACTIC', n: 3 },
    { id: 'cam', label: 'CAMERA', n: 5 },
    { id: 'speed', label: 'PACE', n: 3 },
    { id: 'ball', label: 'MATCH BALL', n: 4 },
    { id: 'diff', label: 'AI SKILL', n: 3 },
    { id: 'len', label: 'HALF TIME', n: 3 }
  ];

  function menuRegions() {
    const s = H / 720;
    const regions = [];
    if (S.screen === 'title') {
      regions.push({ id: 'enter_hub', x: 0, y: 0, w: W, h: H });
    } else if (S.screen === 'hub') {
      const cw = 350 * s, ch = 128 * s, gap = 22 * s;
      const gx = W / 2 - cw - gap / 2, gy = H * 0.30;
      regions.push({ id: 'go_friendly', x: gx, y: gy, w: cw, h: ch });
      regions.push({ id: 'go_tourney',  x: gx + cw + gap, y: gy, w: cw, h: ch });
      regions.push({ id: 'go_practice', x: gx, y: gy + ch + gap, w: cw, h: ch });
      regions.push({ id: 'go_settings', x: gx + cw + gap, y: gy + ch + gap, w: cw, h: ch });
    } else if (S.screen === 'setup') {
      const teams = WE.TEAMS;
      if (S.step <= 1) {
        const cols = 4, cw = 182 * s, chh = 74 * s, gap = 12 * s, gx = 36 * s, gy = 126 * s;
        for (let i = 0; i < teams.length; i++) {
          const c = i % cols, r = Math.floor(i / cols);
          regions.push({ id: 'team', i, x: gx + c * (cw + gap), y: gy + r * (chh + gap), w: cw, h: chh });
        }
      } else if (S.step === 2) {
        const sw = 182 * s, sh = 165 * s;
        for (let i = 0; i < WE.STADIUMS.length; i++) {
          regions.push({ id: 'stadium', i, x: 36 * s + i * (sw + 14 * s), y: H * 0.34, w: sw, h: sh });
        }
      } else if (S.step === 3) {
        SET_ROWS.forEach((row, r) => {
          const slotW = (row.n >= 5 ? 126 : 156) * s;
          for (let i = 0; i < row.n; i++) {
            regions.push({
              id: row.id, i, v: row.id === 'len' ? [120, 150, 240][i] : i,
              x: 158 * s + i * (slotW + 8 * s), y: H * 0.19 + r * H * 0.088,
              w: slotW, h: H * 0.066
            });
          }
        });
      }
      regions.push({ id: 'back', x: 36 * s, y: H - 82 * s, w: 150 * s, h: 56 * s });
      regions.push({ id: 'next', x: W - 246 * s, y: H - 82 * s, w: 210 * s, h: 56 * s });
    } else if (S.screen === 'tourney') {
      regions.push({ id: 'hub_back', x: 36 * s, y: H - 82 * s, w: 150 * s, h: 56 * s });
      regions.push({ id: 'new_tourney', x: 204 * s, y: H - 82 * s, w: 190 * s, h: 56 * s });
      if (S.tourney && S.tourney.stage !== 'champion' && S.tourney.stage !== 'eliminated') {
        regions.push({ id: 'play_tourney', x: W - 266 * s, y: H - 82 * s, w: 230 * s, h: 56 * s });
      }
    } else if (S.screen === 'settings') {
      const y0 = H * 0.24, rh = 68 * s;
      for (let r = 0; r < 5; r++) {
        for (let i = 0; i < 4; i++) {
          regions.push({ id: 'cfg_' + r, i, x: 280 * s + i * 165 * s, y: y0 + r * rh, w: 150 * s, h: 48 * s });
        }
      }
      regions.push({ id: 'hub_back', x: 36 * s, y: H - 82 * s, w: 170 * s, h: 56 * s });
    } else if (S.screen === 'pause') {
      const items = ['RESUME MATCH', 'TEAM & SUBSTITUTIONS', 'INSTANT REPLAY', 'CHANGE CAMERA', 'RESTART MATCH', 'QUIT TO MENU'];
      for (let i = 0; i < items.length; i++) {
        regions.push({ id: 'pause', i, x: W / 2 - 200 * s, y: H * 0.22 + i * 68 * s, w: 400 * s, h: 54 * s });
      }
    } else if (S.screen === 'subs') {
      // Formation buttons across top
      for (let i = 0; i < WE.FORMS.length; i++) {
        regions.push({ id: 'sub_form', i, x: 36 * s + i * 132 * s, y: 90 * s, w: 122 * s, h: 42 * s });
      }
      // Pitch XI rows (left) + Bench rows (right)
      for (let i = 0; i < 11; i++) {
        regions.push({ id: 'sub_xi', i, x: 36 * s, y: 154 * s + i * 38 * s, w: 460 * s, h: 34 * s });
      }
      const bench = S.match ? S.match.bench[S.match.userTeam] : [];
      for (let i = 0; i < bench.length; i++) {
        regions.push({ id: 'sub_bench', i, x: W / 2 + 20 * s, y: 154 * s + i * 38 * s, w: 460 * s, h: 34 * s });
      }
      regions.push({ id: 'sub_done', x: W - 220 * s, y: H - 74 * s, w: 184 * s, h: 52 * s });
    } else if (S.screen === 'result') {
      regions.push({ id: 'again', x: W / 2 - 320 * s, y: H * 0.82, w: 290 * s, h: 64 * s });
      regions.push({ id: 'menu', x: W / 2 + 30 * s, y: H * 0.82, w: 290 * s, h: 64 * s });
    }
    return regions;
  }

  function handleTap(p) {
    const regions = menuRegions();
    for (const r of regions) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        activate(r);
        return;
      }
    }
  }

  function activate(r) {
    if (g.WE_AUDIO && !S.match) g.WE_AUDIO.startMusic();
    if (r.id === 'enter_hub') { S.screen = 'hub'; return; }
    if (r.id === 'go_friendly') { S.mode = 'friendly'; S.screen = 'setup'; S.step = 0; return; }
    if (r.id === 'go_practice') {
      S.mode = 'friendly';
      S.teamA = 13; S.teamB = 0; S.difficulty = 'easy';
      startMatch({ teamA: 13, teamB: 0, knockout: false });
      return;
    }
    if (r.id === 'go_tourney') {
      S.mode = 'tourney';
      if (!S.tourney) { S.screen = 'setup'; S.step = 0; }
      else S.screen = 'tourney';
      return;
    }
    if (r.id === 'go_settings') { S.screen = 'settings'; return; }
    if (r.id === 'hub_back') { S.screen = 'hub'; saveState(); return; }
    if (r.id === 'new_tourney') { S.tourney = null; S.mode = 'tourney'; S.screen = 'setup'; S.step = 0; return; }
    if (r.id === 'play_tourney') {
      const fx = getNextTourneyFixture();
      if (fx) startMatch(fx);
      return;
    }

    if (r.id === 'team') {
      if (S.mode === 'tourney') {
        S.teamA = r.i;
        createTournament(r.i);
        S.screen = 'tourney';
        return;
      }
      if (S.step === 0) { S.teamA = r.i; if (S.teamB === r.i) S.teamB = (r.i + 1) % WE.TEAMS.length; S.step = 1; }
      else if (S.step === 1 && r.i !== S.teamA) { S.teamB = r.i; S.step = 2; }
      return;
    }
    if (r.id === 'stadium') { S.stadium = r.i; S.step = 3; return; }
    if (r.id === 'form') { S.formation = r.i; return; }
    if (r.id === 'tactic') { S.tactic = r.i; return; }
    if (r.id === 'cam') { S.cam = r.i; saveState(); return; }
    if (r.id === 'speed') { S.speed = r.i; return; }
    if (r.id === 'ball') { S.ballStyle = r.i; saveState(); return; }
    if (r.id === 'diff') { S.difficulty = ['easy', 'normal', 'hard'][r.i]; saveState(); return; }
    if (r.id === 'len') { S.halfSeconds = r.v; saveState(); return; }
    if (r.id === 'back') { if (S.step === 0) S.screen = 'hub'; else S.step--; return; }
    if (r.id === 'next') {
      if (S.mode === 'tourney') { createTournament(S.teamA); S.screen = 'tourney'; return; }
      if (S.step < 3) { S.step++; return; }
      startMatch();
      return;
    }

    // Global Settings actions
    if (r.id && r.id.indexOf('cfg_') === 0) {
      const row = Number(r.id.slice(4));
      const v = g.WE_AUDIO ? g.WE_AUDIO.getVolumes() : { sfx: 1, comm: 1, music: 0.75 };
      const vals = [0, 0.4, 0.75, 1.0];
      if (row === 0 && g.WE_AUDIO) g.WE_AUDIO.setVolumes(v.sfx, vals[r.i], v.music);
      if (row === 1 && g.WE_AUDIO) g.WE_AUDIO.setVolumes(vals[r.i], v.comm, v.music);
      if (row === 2 && g.WE_AUDIO) g.WE_AUDIO.setVolumes(v.sfx, v.comm, vals[r.i]);
      if (row === 3 && g.WE_RENDER3D) g.WE_RENDER3D.setQuality(3 - r.i);
      if (row === 4) { S.btnScale = [0.85, 1.0, 1.15, 1.28][r.i]; layoutControls(); saveState(); }
      return;
    }

    // Pause Menu actions
    if (r.id === 'pause') {
      if (r.i === 0) S.screen = 'match';
      else if (r.i === 1) S.screen = 'subs';
      else if (r.i === 2) {
        if (g.WE_RENDER3D && S.match) g.WE_RENDER3D.startReplay(S.match.ball.x, S.match.ball.y);
        S.screen = 'match';
      } else if (r.i === 3) {
        S.cam = (S.cam + 1) % 5;
        if (S.match) S.match.camMode = S.cam;
        saveState();
      } else if (r.i === 4) startMatch({ knockout: S.match && S.match.knockout });
      else {
        commCancel();
        S.match = null;
        S.screen = S.mode === 'tourney' ? 'tourney' : 'hub';
        if (g.WE_AUDIO) g.WE_AUDIO.startMusic();
      }
      return;
    }

    // Substitutions & Tactics actions
    if (r.id === 'sub_form' && S.match) {
      S.match.setTeamFormation(S.match.userTeam, r.i);
      S.formation = r.i;
      return;
    }
    if (r.id === 'sub_xi') { S.selPitchIdx = r.i; return; }
    if (r.id === 'sub_bench' && S.match) {
      S.match.substitute(S.match.userTeam, S.selPitchIdx, r.i);
      return;
    }
    if (r.id === 'sub_done') { S.screen = 'pause'; return; }

    if (r.id === 'again') {
      if (S.mode === 'tourney') S.screen = 'tourney';
      else startMatch();
      return;
    }
    if (r.id === 'menu') {
      S.match = null;
      S.screen = S.mode === 'tourney' ? 'tourney' : 'hub';
      if (g.WE_AUDIO) g.WE_AUDIO.startMusic();
    }
  }

  // ---------------- Menu & Screen Rendering ----------------
  function text(t, x, y, size, color, align, weight) {
    ctx.fillStyle = color || '#fff';
    ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px Arial, Helvetica, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, x, y);
  }

  function fitText(t, x, y, size, maxW, color, weight) {
    let sz = size;
    ctx.font = (weight || 'bold') + ' ' + Math.round(sz) + 'px Arial, Helvetica, sans-serif';
    while (sz > size * 0.58 && ctx.measureText(t).width > maxW) {
      sz -= 0.5;
      ctx.font = (weight || 'bold') + ' ' + Math.round(sz) + 'px Arial, Helvetica, sans-serif';
    }
    text(t, x, y, sz, color, 'left', weight);
  }

  function panel(x, y, w, h, fill, stroke, rad) {
    R.roundRect(ctx, x, y, w, h, rad != null ? rad : Math.min(12, h * 0.18));
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function drawCrest(x, y, w, h, team) {
    ctx.save();
    R.roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = team.shirt; ctx.fill();
    ctx.clip();
    ctx.fillStyle = team.shirt2 || '#ffffff';
    ctx.fillRect(x + w * 0.34, y, w * 0.32, h * 0.62);
    ctx.fillStyle = team.shorts || '#111111';
    ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
    ctx.restore();
    ctx.save();
    R.roundRect(ctx, x, y, w, h, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 4;
    text(team.abbr, x + w / 2, y + h / 2, Math.max(10, h * 0.34), '#ffffff', 'center', '900');
    ctx.restore();
  }

  function drawBackdrop(t) {
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#060c1d');
    grd.addColorStop(0.55, '#0e1d3a');
    grd.addColorStop(1, '#071020');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 4; i++) {
      const x = W * (0.14 + i * 0.24) + Math.sin(t * 0.6 + i) * 18;
      const g2 = ctx.createRadialGradient(x, -30, 10, x, -30, H * 1.05);
      g2.addColorStop(0, 'rgba(175,220,255,0.95)');
      g2.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(x - 50, -30); ctx.lineTo(x + 50, -30);
      ctx.lineTo(x + W * 0.24, H); ctx.lineTo(x - W * 0.24, H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawTitle(t) {
    const s = Math.min(H / 720, W / 1180);
    drawBackdrop(t);
    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.fillStyle = '#124020';
    ctx.beginPath();
    ctx.moveTo(-80, H); ctx.lineTo(W + 80, H);
    ctx.lineTo(W * 0.84, H * 0.68); ctx.lineTo(W * 0.16, H * 0.68);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    const cx = W / 2;
    text('STRIKER', cx - 42 * s, H * 0.29, 92 * s, '#ffffff', 'center', '900');
    text("'98", cx + 228 * s, H * 0.25, 62 * s, '#ffd54f', 'center', '900');
    text('WORLD CUP & AFCON CHAMPIONS EDITION', cx, H * 0.41, 22 * s, '#8fd0ff', 'center', '800');
    text('16 AUTHENTIC 1998 NATIONS  •  ARABIC COMMENTARY  •  17 IFAB LAWS', cx, H * 0.48, 15 * s, 'rgba(210,230,255,0.85)', 'center');

    const blink = 0.60 + 0.40 * Math.sin(t * 3.4);
    ctx.save();
    ctx.globalAlpha = blink;
    panel(cx - 190 * s, H * 0.58, 380 * s, 64 * s, 'rgba(46,125,50,0.88)', '#81c784', 12 * s);
    text('TAP ANYWHERE TO KICK OFF', cx, H * 0.58 + 32 * s, 22 * s, '#ffffff', 'center', '900');
    ctx.restore();

    text('FEATURING EGYPT 1998 AFCON CHAMPIONS  •  BRAZIL  •  FRANCE  •  ITALY  •  ARGENTINA', cx, H * 0.88, 13 * s, 'rgba(255,213,79,0.85)', 'center');
  }

  function drawHub(t) {
    const s = H / 720;
    drawBackdrop(t);
    text("STRIKER '98", 44 * s, 54 * s, 36 * s, '#ffffff', 'left', '900');
    text('MAIN STADIUM HUB  •  CHOOSE GAME MODE', 44 * s, 88 * s, 14 * s, '#8fd0ff');

    const cards = [
      { title: 'EXHIBITION MATCH', sub: '11v11 Kick-Off • Pick Any 1998 Nation & Stadium', col: 'rgba(30,92,52,0.85)', brd: '#81c784' },
      { title: "WORLD CUP '98", sub: S.tourney ? ('Resume Cup (' + S.tourney.stage.toUpperCase() + ')') : '16 Nations • Group Stage & Knockouts', col: 'rgba(122,82,16,0.88)', brd: '#ffd54f' },
      { title: 'QUICK DERBY (EGY v BRA)', sub: 'Instant Match • Egypt 98 Champions vs Brazil 98', col: 'rgba(130,24,38,0.85)', brd: '#ff8a80' },
      { title: 'SETTINGS & AUDIO', sub: 'Commentary, Crowd, Music, Graphics & Button Size', col: 'rgba(24,52,96,0.85)', brd: '#82b1ff' }
    ];
    const cw = 350 * s, ch = 128 * s, gap = 22 * s;
    const gx = W / 2 - cw - gap / 2, gy = H * 0.30;
    cards.forEach((c, i) => {
      const x = gx + (i % 2) * (cw + gap), y = gy + Math.floor(i / 2) * (ch + gap);
      panel(x, y, cw, ch, c.col, c.brd, 14 * s);
      text(c.title, x + 22 * s, y + 46 * s, 23 * s, '#ffffff', 'left', '900');
      fitText(c.sub, x + 22 * s, y + 86 * s, 13.5 * s, cw - 40 * s, 'rgba(235,245,255,0.90)');
    });
  }

  function drawSetup() {
    const s = H / 720;
    drawBackdrop(S.t);
    const titles = [
      S.mode === 'tourney' ? 'SELECT YOUR WORLD CUP NATION' : 'SELECT YOUR TEAM',
      'SELECT OPPONENT',
      'SELECT STADIUM & WEATHER',
      'TACTICS, FORMATION & MATCH RULES'
    ];
    text(titles[S.step], 36 * s, 46 * s, 28 * s, '#ffffff', 'left', '900');
    text('1998 OFFICIAL ROSTERS  •  KIT CLASH AUTO-RESOLVED', 36 * s, 76 * s, 13 * s, '#8fd0ff');

    const teams = WE.TEAMS;
    if (S.step <= 1) {
      const cols = 4, cw = 182 * s, chh = 74 * s, gap = 12 * s, gx = 36 * s, gy = 126 * s;
      const active = S.step === 0 ? S.teamA : S.teamB;
      for (let i = 0; i < teams.length; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        const x = gx + c * (cw + gap), y = gy + r * (chh + gap);
        const tm = teams[i];
        const isActive = i === active;
        const isYou = S.step === 1 && i === S.teamA;
        panel(x, y, cw, chh, isActive ? 'rgba(255,213,79,0.24)' : isYou ? 'rgba(80,120,170,0.16)' : 'rgba(16,28,52,0.82)',
          isActive ? '#ffd54f' : 'rgba(140,175,230,0.35)', 10 * s);
        drawCrest(x + 8 * s, y + 9 * s, 40 * s, chh - 18 * s, tm);
        text(tm.abbr, x + 56 * s, y + 25 * s, 17 * s, '#ffffff', 'left', '900');
        fitText(tm.name, x + 56 * s, y + 48 * s, 12 * s, cw - 64 * s, '#b8d4ff');
        const rat = WE.RATINGS[tm.id] || [78, 78, 78, 78];
        const ovr = Math.round((rat[0] + rat[1] + rat[2] + rat[3]) / 4);
        text(isYou ? 'YOU' : ('OVR ' + ovr), x + cw - 10 * s, y + 22 * s, 11 * s, '#ffd54f', 'right', 'bold');
      }
    }

    // Right Squad Preview Card
    const px2 = W - 406 * s, py2 = 104 * s, pw = 370 * s, ph = H - 196 * s;
    panel(px2, py2, pw, ph, 'rgba(7,14,28,0.92)', 'rgba(120,170,255,0.4)', 12 * s);
    const showIdx = S.step === 1 ? S.teamB : S.teamA;
    const team = teams[showIdx] || teams[0];
    drawCrest(px2 + 14 * s, py2 + 12 * s, 38 * s, 34 * s, team);
    text(team.name, px2 + 60 * s, py2 + 29 * s, 21 * s, '#ffffff', 'left', '900');
    const rat = (WE.RATINGS && WE.RATINGS[team.id]) || [78, 78, 78, 78];
    const rl = ['POW', 'SPD', 'TEC', 'DEF'];
    for (let b = 0; b < 4; b++) {
      const by = py2 + 54 * s + b * 13 * s;
      const bx = px2 + 56 * s, bw = pw - 110 * s;
      text(rl[b], px2 + 16 * s, by + 3 * s, 10 * s, '#a8c8ff');
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(bx, by, bw, 6 * s);
      ctx.fillStyle = b === 2 ? '#ffd54f' : b === 3 ? '#4fc3f7' : '#66bb6a';
      ctx.fillRect(bx, by, bw * Math.min(100, rat[b]) / 100, 6 * s);
      text(String(rat[b]), px2 + pw - 14 * s, by + 3 * s, 10 * s, '#ffffff', 'right');
    }
    const sq = team.squad;
    const rowH = (ph - 118 * s) / 11;
    for (let i = 0; i < Math.min(22, sq.length); i++) {
      const col = i < 11 ? 0 : 1;
      const row = i % 11;
      const x = px2 + 12 * s + col * (pw / 2 - 4 * s);
      const y = py2 + 114 * s + row * rowH;
      const p = sq[i];
      ctx.fillStyle = (R.SKIN[p.sk] || R.SKIN[2]);
      ctx.beginPath(); ctx.arc(x + 6 * s, y + rowH * 0.45, 5.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = (R.HAIR[p.hc % R.HAIR.length] || R.HAIR[0]);
      if (p.hr !== 0) { ctx.beginPath(); ctx.arc(x + 6 * s, y + rowH * 0.45 - 2.5 * s, 5.5 * s, Math.PI, Math.PI * 2); ctx.fill(); }
      text(String(p.n), x + 17 * s, y + rowH * 0.45, 10.5 * s, '#ffd54f');
      fitText((p.cap ? '© ' : '') + (p.disp || p.name), x + 34 * s, y + rowH * 0.45, 11 * s, pw / 2 - 68 * s, i < 11 ? '#ffffff' : 'rgba(190,210,240,0.78)');
      text(p.pos, x + pw / 2 - 12 * s, y + rowH * 0.45, 9.5 * s, '#82b1ff', 'right');
    }

    if (S.step === 2) {
      const sw = 182 * s, sh = 165 * s;
      WE.STADIUMS.forEach((std, i) => {
        const x = 36 * s + i * (sw + 14 * s), y = H * 0.34;
        const on = i === S.stadium;
        panel(x, y, sw, sh, on ? 'rgba(255,213,79,0.22)' : 'rgba(14,24,46,0.85)', on ? '#ffd54f' : 'rgba(140,170,220,0.35)', 12 * s);
        ctx.fillStyle = std.skyTop; ctx.fillRect(x + 10 * s, y + 10 * s, sw - 20 * s, 34 * s);
        ctx.fillStyle = std.track || '#a84432'; ctx.fillRect(x + 10 * s, y + 44 * s, sw - 20 * s, 14 * s);
        ctx.fillStyle = std.grassA; ctx.fillRect(x + 10 * s, y + 58 * s, sw - 20 * s, 38 * s);
        fitText(std.name, x + 10 * s, y + 116 * s, 13.5 * s, sw - 20 * s, '#ffffff');
        text(std.city + (std.weather === 'rain' ? ' • RAIN' : std.night ? ' • NIGHT' : ' • SUNNY'), x + 10 * s, y + 140 * s, 11 * s, '#ffd54f');
      });
    }

    if (S.step === 3) {
      const camLabels = (g.WE_RENDER3D && g.WE_RENDER3D.CAM_MODES) ? g.WE_RENDER3D.CAM_MODES.map(c => c.id) : ['BROADCAST', 'WIDE', 'CLOSE', 'BEHIND', 'TOP'];
      const rowVals = {
        form: WE.FORMS.map(f => f.id),
        tactic: WE.TACTICS,
        cam: camLabels,
        speed: ['REALISTIC', 'ARCADE', 'TURBO'],
        ball: ['CLASSIC', 'TRICOLORE', 'GOLD 98', 'HI-VIS'],
        diff: ['EASY', 'NORMAL', 'LEGEND'],
        len: ['4 MIN', '5 MIN', '8 MIN']
      };
      const rowSel = {
        form: S.formation, tactic: S.tactic, cam: S.cam, speed: S.speed,
        ball: S.ballStyle, diff: ['easy', 'normal', 'hard'].indexOf(S.difficulty),
        len: [120, 150, 240].indexOf(S.halfSeconds)
      };
      SET_ROWS.forEach((row, r) => {
        const y = H * 0.19 + r * H * 0.088, ch2 = H * 0.066;
        const slotW = (row.n >= 5 ? 126 : 156) * s;
        text(row.label, 36 * s, y + ch2 / 2, 12.5 * s, '#9ec2ff');
        for (let i = 0; i < row.n; i++) {
          const x = 158 * s + i * (slotW + 8 * s);
          const on = rowSel[row.id] === i;
          panel(x, y, slotW, ch2, on ? 'rgba(255,213,79,0.24)' : 'rgba(255,255,255,0.07)', on ? '#ffd54f' : 'rgba(140,170,220,0.3)', 8 * s);
          fitText(rowVals[row.id][i], x + 10 * s, y + ch2 / 2, 12.5 * s, slotW - 20 * s, on ? '#ffd54f' : '#ffffff');
        }
      });
    }

    panel(36 * s, H - 82 * s, 150 * s, 56 * s, 'rgba(255,255,255,0.09)', 'rgba(140,170,220,0.4)', 10 * s);
    text('BACK', 111 * s, H - 54 * s, 18 * s, '#ffffff', 'center', 'bold');
    panel(W - 246 * s, H - 82 * s, 210 * s, 56 * s, 'rgba(46,125,50,0.9)', '#81c784', 10 * s);
    text(S.mode === 'tourney' ? 'START CUP' : S.step === 3 ? 'KICK OFF!' : 'NEXT', W - 141 * s, H - 54 * s, 19 * s, '#ffffff', 'center', '900');
  }

  function drawTournament() {
    const s = H / 720;
    drawBackdrop(S.t);
    const tr = S.tourney;
    if (!tr) return;
    const uTeam = WE.TEAMS[tr.userTeam];
    text("WORLD CUP '98  •  " + uTeam.name, 36 * s, 46 * s, 28 * s, '#ffd54f', 'left', '900');
    text('STAGE: ' + tr.stage.toUpperCase(), 36 * s, 76 * s, 14 * s, '#8fd0ff');

    if (tr.stage === 'champion') {
      panel(W / 2 - 310 * s, H * 0.24, 620 * s, 280 * s, 'rgba(60,46,8,0.92)', '#ffd54f', 16 * s);
      text('WORLD CHAMPIONS 1998!', W / 2, H * 0.36, 40 * s, '#ffd54f', 'center', '900');
      drawCrest(W / 2 - 48 * s, H * 0.43, 96 * s, 72 * s, uTeam);
      text(uTeam.name + ' LIFTS THE TROPHY!', W / 2, H * 0.58, 22 * s, '#ffffff', 'center');
    } else if (tr.stage === 'groups') {
      // Draw 4 Group Standings Tables!
      const gw = (W - 108 * s) / 2, gh = 225 * s;
      for (let gi = 0; gi < 4; gi++) {
        const grp = tr.groups[gi];
        const gx = 36 * s + (gi % 2) * (gw + 36 * s), gy = 108 * s + Math.floor(gi / 2) * (gh + 18 * s);
        panel(gx, gy, gw, gh, 'rgba(10,18,36,0.90)', gi === 0 ? '#ffd54f' : 'rgba(130,170,230,0.35)', 10 * s);
        text(grp.name, gx + 14 * s, gy + 24 * s, 15 * s, '#ffd54f', 'left', '900');
        text('P    W    D    L    GD   PTS', gx + gw - 14 * s, gy + 24 * s, 12 * s, '#9ec2ff', 'right');
        grp.table.forEach((row, ri) => {
          const ry = gy + 58 * s + ri * 40 * s;
          const tm = WE.TEAMS[row.team];
          drawCrest(gx + 14 * s, ry - 12 * s, 28 * s, 22 * s, tm);
          text(tm.name, gx + 50 * s, ry, 14 * s, row.team === tr.userTeam ? '#ffd54f' : '#ffffff');
          const gd = (row.gf - row.ga >= 0 ? '+' : '') + (row.gf - row.ga);
          const stStr = row.p + '    ' + row.w + '    ' + row.d + '    ' + row.l + '    ' + gd + '     ' + row.pts;
          text(stStr, gx + gw - 14 * s, ry, 13 * s, ri < 2 ? '#81c784' : '#cfd8dc', 'right');
        });
      }
    } else {
      // Knockout Bracket View (QF -> SF -> FINAL)
      const cols = [['QUARTER-FINALS', tr.bracket.qf], ['SEMI-FINALS', tr.bracket.sf], ['THE FINAL', tr.bracket.final ? [tr.bracket.final] : []]];
      cols.forEach(([title, list], ci) => {
        const cx = 44 * s + ci * 400 * s;
        text(title, cx, 124 * s, 18 * s, '#ffd54f', 'left', '900');
        (list || []).forEach((tie, ti) => {
          const cy = 165 * s + ti * 106 * s;
          panel(cx, cy, 355 * s, 86 * s, 'rgba(12,22,44,0.9)', 'rgba(140,180,240,0.4)', 10 * s);
          const tA = WE.TEAMS[tie.a], tB = WE.TEAMS[tie.b];
          drawCrest(cx + 10 * s, cy + 10 * s, 28 * s, 24 * s, tA);
          text(tA.name, cx + 46 * s, cy + 22 * s, 14 * s, tie.a === tr.userTeam ? '#ffd54f' : '#ffffff');
          drawCrest(cx + 10 * s, cy + 48 * s, 28 * s, 24 * s, tB);
          text(tB.name, cx + 46 * s, cy + 60 * s, 14 * s, tie.b === tr.userTeam ? '#ffd54f' : '#ffffff');
          if (tie.res) {
            text(String(tie.res[0]), cx + 335 * s, cy + 22 * s, 16 * s, '#ffd54f', 'right');
            text(String(tie.res[1]), cx + 335 * s, cy + 60 * s, 16 * s, '#ffd54f', 'right');
          }
        });
      });
      if (tr.stage === 'eliminated') {
        text('ELIMINATED FROM TOURNAMENT  •  TAP NEW CUP TO TRY AGAIN', W / 2, H * 0.78, 20 * s, '#ff8a80', 'center', '900');
      }
    }

    panel(36 * s, H - 82 * s, 150 * s, 56 * s, 'rgba(255,255,255,0.09)', 'rgba(140,170,220,0.4)', 10 * s);
    text('HUB', 111 * s, H - 54 * s, 17 * s, '#ffffff', 'center');
    panel(204 * s, H - 82 * s, 190 * s, 56 * s, 'rgba(130,30,40,0.8)', '#ff8a80', 10 * s);
    text('NEW CUP', 299 * s, H - 54 * s, 17 * s, '#ffffff', 'center');

    const fx = getNextTourneyFixture();
    if (fx && tr.stage !== 'champion' && tr.stage !== 'eliminated') {
      panel(W - 266 * s, H - 82 * s, 230 * s, 56 * s, 'rgba(46,125,50,0.92)', '#81c784', 10 * s);
      text('PLAY vs ' + WE.TEAMS[fx.teamB].abbr, W - 151 * s, H - 54 * s, 18 * s, '#ffffff', 'center', '900');
    }
  }

  function drawSettings() {
    const s = H / 720;
    drawBackdrop(S.t);
    text('AUDIO, GRAPHICS & TOUCH CONTROLS', 36 * s, 52 * s, 28 * s, '#ffffff', 'left', '900');
    const vols = g.WE_AUDIO ? g.WE_AUDIO.getVolumes() : { sfx: 1, comm: 1, music: 0.75 };
    const q = (g.WE_RENDER3D && g.WE_RENDER3D.quality) || 0;
    const rows = [
      ['ARABIC COMMENTARY', ['OFF', '40%', '75%', '100%'], Math.round(vols.comm * 3)],
      ['STADIUM & CROWD',   ['OFF', '40%', '75%', '100%'], Math.round(vols.sfx * 3)],
      ['MENU MUSIC (CC0)',  ['OFF', '40%', '75%', '100%'], Math.round(vols.music * 3)],
      ['3D GRAPHICS',       ['LOW', 'MED', 'HIGH', 'ULTRA'], 3 - q],
      ['TOUCH BUTTON SIZE', ['SMALL', 'NORMAL', 'LARGE', 'XL'], [0.85, 1.0, 1.15, 1.28].indexOf(S.btnScale)]
    ];
    const y0 = H * 0.24, rh = 68 * s;
    rows.forEach(([lbl, opts, sel], r) => {
      text(lbl, 36 * s, y0 + r * rh + 24 * s, 15 * s, '#9ec2ff');
      opts.forEach((op, i) => {
        const x = 280 * s + i * 165 * s, y = y0 + r * rh;
        const on = sel === i;
        panel(x, y, 150 * s, 48 * s, on ? 'rgba(255,213,79,0.24)' : 'rgba(255,255,255,0.08)', on ? '#ffd54f' : 'rgba(140,170,220,0.35)', 8 * s);
        text(op, x + 75 * s, y + 24 * s, 15 * s, on ? '#ffd54f' : '#ffffff', 'center');
      });
    });
    text('Music Licence: Procedural 1998 Synth Anthem (Original Code, CC0 Public Domain)', 36 * s, H * 0.76, 12.5 * s, 'rgba(180,210,255,0.72)');
    panel(36 * s, H - 82 * s, 170 * s, 56 * s, 'rgba(46,125,50,0.88)', '#81c784', 10 * s);
    text('SAVE & BACK', 121 * s, H - 54 * s, 17 * s, '#ffffff', 'center', '900');
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,18,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const s = H / 720;
    const camName = (g.WE_RENDER3D && g.WE_RENDER3D.CAM_MODES[S.cam]) ? g.WE_RENDER3D.CAM_MODES[S.cam].id : 'SIDE';
    text('MATCH PAUSED', W / 2, H * 0.13, 36 * s, '#ffd54f', 'center', '900');
    const items = ['RESUME MATCH', 'TEAM & SUBSTITUTIONS', 'INSTANT REPLAY', 'CAMERA: ' + camName, 'RESTART MATCH', 'QUIT TO MENU'];
    items.forEach((label, i) => {
      const x = W / 2 - 200 * s, y = H * 0.22 + i * 68 * s;
      panel(x, y, 400 * s, 54 * s, i === 0 ? 'rgba(46,125,50,0.85)' : 'rgba(16,28,54,0.90)', i === 0 ? '#81c784' : 'rgba(150,190,240,0.45)', 10 * s);
      text(label, W / 2, y + 27 * s, 19 * s, '#ffffff', 'center', 'bold');
    });
  }

  function drawSubstitutions() {
    ctx.fillStyle = 'rgba(5,10,22,0.95)';
    ctx.fillRect(0, 0, W, H);
    const s = H / 720;
    const m = S.match;
    if (!m) return;
    const ut = m.userTeam;
    text('FORMATION & SUBSTITUTIONS  (' + m.subsUsed[ut] + '/' + m.maxSubs + ' USED)', 36 * s, 44 * s, 26 * s, '#ffd54f', 'left', '900');
    text('1. TAP A PITCH PLAYER ON LEFT   2. TAP A BENCH PLAYER ON RIGHT TO SUBSTITUTE', 36 * s, 72 * s, 12.5 * s, '#8fd0ff');

    WE.FORMS.forEach((f, i) => {
      const on = m.teamForms[ut] === i;
      panel(36 * s + i * 132 * s, 90 * s, 122 * s, 42 * s, on ? 'rgba(255,213,79,0.25)' : 'rgba(255,255,255,0.08)', on ? '#ffd54f' : 'rgba(140,170,220,0.35)', 8 * s);
      text(f.id, 36 * s + i * 132 * s + 61 * s, 111 * s, 15 * s, on ? '#ffd54f' : '#ffffff', 'center');
    });

    for (let i = 0; i < 11; i++) {
      const p = m.players[ut * 11 + i];
      const y = 154 * s + i * 38 * s;
      const sel = S.selPitchIdx === i;
      panel(36 * s, y, 460 * s, 34 * s, sel ? 'rgba(41,182,246,0.28)' : 'rgba(255,255,255,0.06)', sel ? '#29b6f6' : 'rgba(140,170,220,0.25)', 6 * s);
      text(p.role, 52 * s, y + 17 * s, 13 * s, '#ffd54f');
      fitText('#' + p.number + ' ' + p.fullName + (p.off ? ' [RED]' : p.yellow ? ' [YEL]' : ''), 104 * s, y + 17 * s, 14 * s, 260 * s, p.off ? '#ef5350' : '#ffffff');
      // Stamina %
      const stPct = Math.round((p.stam || 1) * 100) + '%';
      text('STAM ' + stPct, 482 * s, y + 17 * s, 12 * s, p.stam > 0.72 ? '#81c784' : '#ffca28', 'right');
    }

    const bench = m.bench[ut];
    for (let i = 0; i < bench.length; i++) {
      const sp = bench[i].sp;
      const y = 154 * s + i * 38 * s;
      panel(W / 2 + 20 * s, y, 460 * s, 34 * s, 'rgba(255,255,255,0.06)', 'rgba(140,170,220,0.25)', 6 * s);
      text(sp.pos, W / 2 + 36 * s, y + 17 * s, 13 * s, '#82b1ff');
      fitText('#' + sp.n + ' ' + sp.name, W / 2 + 86 * s, y + 17 * s, 14 * s, 290 * s, '#e8f0ff');
      text('OVR ' + (sp.ovr || 78), W / 2 + 466 * s, y + 17 * s, 12 * s, '#ffd54f', 'right');
    }

    panel(W - 220 * s, H - 74 * s, 184 * s, 52 * s, 'rgba(46,125,50,0.9)', '#81c784', 10 * s);
    text('DONE', W - 128 * s, H - 48 * s, 18 * s, '#ffffff', 'center', '900');
  }

  function drawResult() {
    const m = S.match;
    const s = H / 720;
    drawBackdrop(S.t);
    const ta = m.teams[0], tb = m.teams[1];
    const st = m.stats();
    text('FULL TIME  •  MATCH REPORT', W / 2, H * 0.11, 24 * s, '#8fd0ff', 'center', '900');
    drawCrest(W / 2 - 280 * s, H * 0.18, 92 * s, 76 * s, ta);
    drawCrest(W / 2 + 188 * s, H * 0.18, 92 * s, 76 * s, tb);
    text(ta.name, W / 2 - 234 * s, H * 0.33, 18 * s, '#ffffff', 'center', '900');
    text(tb.name, W / 2 + 234 * s, H * 0.33, 18 * s, '#ffffff', 'center', '900');
    text(m.score[0] + '  -  ' + m.score[1], W / 2, H * 0.24, 68 * s, '#ffd54f', 'center', '900');
    if (m.psoScore && (m.psoScore[0] || m.psoScore[1])) {
      text('PENALTIES: ' + m.psoScore[0] + ' - ' + m.psoScore[1], W / 2, H * 0.32, 16 * s, '#ffd54f', 'center');
    }

    // Comprehensive Broadcast Stats Table!
    panel(W / 2 - 270 * s, H * 0.39, 540 * s, 265 * s, 'rgba(8,16,34,0.90)', 'rgba(130,175,240,0.4)', 12 * s);
    const statRows = [
      [st.possession[0] + '%', 'POSSESSION', st.possession[1] + '%'],
      [st.shots[0] + ' (' + st.onTarget[0] + ')', 'SHOTS (ON TARGET)', st.shots[1] + ' (' + st.onTarget[1] + ')'],
      [String(st.passes[0]), 'PASSES COMPLETED', String(st.passes[1])],
      [String(st.saves[0]), 'GOALKEEPER SAVES', String(st.saves[1])],
      [String(st.corners[0]), 'CORNER KICKS', String(st.corners[1])],
      [st.fouls[0] + ' / ' + st.offsides[0], 'FOULS / OFFSIDES', st.fouls[1] + ' / ' + st.offsides[1]]
    ];
    statRows.forEach(([l, mid, r], idx) => {
      const ry = H * 0.435 + idx * 38 * s;
      text(l, W / 2 - 220 * s, ry, 16 * s, '#ffffff', 'left', 'bold');
      text(mid, W / 2, ry, 13 * s, '#9ec2ff', 'center');
      text(r, W / 2 + 220 * s, ry, 16 * s, '#ffffff', 'right', 'bold');
    });

    panel(W / 2 - 320 * s, H * 0.82, 290 * s, 64 * s, 'rgba(46,125,50,0.9)', '#81c784', 10 * s);
    text(S.mode === 'tourney' ? 'CONTINUE CUP' : 'REMATCH', W / 2 - 175 * s, H * 0.82 + 32 * s, 20 * s, '#ffffff', 'center', '900');
    panel(W / 2 + 30 * s, H * 0.82, 290 * s, 64 * s, 'rgba(255,255,255,0.1)', 'rgba(150,190,240,0.45)', 10 * s);
    text('MAIN HUB', W / 2 + 175 * s, H * 0.82 + 32 * s, 20 * s, '#ffffff', 'center', 'bold');
  }

  function drawLoading(t) {
    const s = H / 720;
    drawBackdrop(t);
    const ta = WE.TEAMS[S.teamA] || {}, tb = WE.TEAMS[S.teamB] || {};
    if (ta.abbr) drawCrest(W / 2 - 220 * s, H * 0.34, 84 * s, 68 * s, ta);
    if (tb.abbr) drawCrest(W / 2 + 136 * s, H * 0.34, 84 * s, 68 * s, tb);
    text((ta.name || '') + '   VS   ' + (tb.name || ''), W / 2, H * 0.50, 28 * s, '#ffffff', 'center', '900');
    const std = WE.STADIUMS[S.stadium] || WE.STADIUMS[0];
    text(std.name + '  •  BUILDING 3D STADIUM & SQUADS', W / 2, H * 0.58, 14 * s, '#ffd54f', 'center');
  }

  let _vig = null, _vigKey = '';
  function drawVignette() {
    const key = W + 'x' + H;
    if (!_vig || _vigKey !== key) {
      _vig = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.42, W / 2, H * 0.5, H * 0.98);
      _vig.addColorStop(0, 'rgba(0,0,0,0)');
      _vig.addColorStop(1, 'rgba(0,0,0,0.32)');
      _vigKey = key;
    }
    ctx.fillStyle = _vig;
    ctx.fillRect(0, 0, W, H);
  }

  // ---------------- Smooth Persistent Fixed-Timestep Loop + Render Interpolation ----------------
  let fpsAcc = 0, fpsN = 0;

  function frame(ts) {
    const SPEEDS = [0.94, 1.0, 1.12];
    const rawDt = g.__WE_DT || Math.min(0.15, Math.max(0.001, (ts - S.last) / 1000 || (1 / 60)));
    const dt = rawDt * (SPEEDS[S.speed] || 1);
    S.last = ts;
    S.t += dt;

    if (S.screen === 'match' && !(g.WE_RENDER3D && g.WE_RENDER3D.isReplay)) {
      fpsAcc += rawDt; fpsN++;
      if (fpsAcc > 2.5) {
        const fps = fpsN / fpsAcc;
        fpsAcc = 0; fpsN = 0;
        S.fps = Math.round(fps);
        if (g.WE_RENDER3D && g.WE_RENDER3D.setQuality) {
          const q = g.WE_RENDER3D.quality || 0;
          if (fps < 26 && q < 3) g.WE_RENDER3D.setQuality(q + 2);
          else if (fps < 44 && q < 3) g.WE_RENDER3D.setQuality(q + 1);
        }
      }
    }

    if (S.screen === 'match' && S.match) {
      const m = S.match;
      const inReplay = !!(g.WE_RENDER3D && g.WE_RENDER3D.isReplay);

      // Update live charge gauge
      if (S.charge && S.ui) {
        S.ui.chargeRatio = clamp((nowMs() - S.charge.t) / 620, 0.05, 1.0);
      }

      if (!inReplay) {
        // #19: Persistent fixed-step accumulator keeps match clock accurate even at 10 FPS!
        S.acc = Math.min(0.18, S.acc + dt);
        const step = 1 / 60;

        const mag0 = Math.hypot(S.ui.dirx, S.ui.diry);
        let ix = 0, iy = 0;
        if (mag0 > 1e-4) {
          const me = m.userPlayer() || { x: m.ball.x, y: m.ball.y };
          const st = (g.WE_RENDER3D && g.WE_RENDER3D.stickToPitch)
            ? g.WE_RENDER3D.stickToPitch(S.ui.dirx, S.ui.diry, me.x, me.y)
            : { x: S.ui.dirx, y: -S.ui.diry };
          ix = st.x * mag0; iy = st.y * mag0;
        }
        const sprintNow = !!(S.ui.sprint || S.ui.autoSprint);
        const containNow = !!S.ui.contain;
        const chargingNow = !!S.charge;

        while (S.acc >= step) {
          m.step(step, { active: mag0 > 0.05, x: ix, y: iy, sprint: sprintNow, contain: containNow, charging: chargingNow });
          if (g.WE_RENDER3D && g.WE_RENDER3D.recordReplayFrame) g.WE_RENDER3D.recordReplayFrame(m);
          S.acc -= step;

          // Drain 380ms One-Touch Action Buffer the exact tick our player touches the ball!
          if (S.buffer) {
            if (nowMs() > S.buffer.expires) S.buffer = null;
            else if (m.ball.owner && m.ball.owner.team === m.userTeam) {
              const bf = S.buffer; S.buffer = null;
              executeAttackAction(m, bf.id, bf.pw, bf.sx, bf.sy);
            }
          }
        }
      }

      for (const b of S.ui.buttons) if (b.pressed) b.pressed = Math.max(0, b.pressed - dt);
      S.attacking = isUserAttacking(m);
      S.ui.attacking = S.attacking;

      // Drain referee whistle queue (distinct short / foul / half-time / full-time whistles!)
      if (g.WE_AUDIO && m.whistleQueue && m.whistleQueue.length) {
        while (m.whistleQueue.length) {
          g.WE_AUDIO.whistlePattern(m.whistleQueue.shift());
        }
      }

      // Event SFX, Goal Replay Trigger & Arabic Broadcast Commentary
      if (g.WE_AUDIO) {
        const seq = m.eventSeq || 0;
        if (seq > (S.evSeq || 0)) {
          const ev = m.events[m.events.length - 1];
          S.evSeq = seq;
          if (ev) {
            const txt = ev.text || '';
            const cue = cueFor(txt);
            if (ev.kind === 'goal') {
              g.WE_AUDIO.goal();
              commCancel();
              commPlay('goal', 0, 1.0, true);
              const gt = m.teams[m.goalTeam];
              const sc = m.goalScorer;
              const sl = resolvePlayerSlug(sc);
              let delay = 2600;
              if (sl) { commPlay('name_' + sl, delay, 1.0); delay += 1300; }
              if (gt && gt.id) { commPlay('teamgoal_' + gt.id, delay, 1.0); }
            } else {
              if (ev.kind === 'shot') g.WE_AUDIO.kick();
              else if (ev.kind === 'post') g.WE_AUDIO.post();
              else if (ev.kind === 'save' || ev.kind === 'catch' || ev.kind === 'punch') {
                g.WE_AUDIO.save();
                if (Math.random() < 0.5) setTimeout(() => { try { g.WE_AUDIO.ooh(); } catch (e) {} }, 180);
              }
              if (cue) commPlay(cue, 0, 0.96);
            }
          }
        }

        // Trigger automatic Instant Replay 1.8s into goal celebration!
        if (m.state === 'goal' && m.celebrate < 2.8 && m.celebrate > 2.2 && S.lastGoalReplaySeq !== m.score[0] + ':' + m.score[1]) {
          S.lastGoalReplaySeq = m.score[0] + ':' + m.score[1];
          if (g.WE_RENDER3D && g.WE_RENDER3D.startReplay) g.WE_RENDER3D.startReplay(m.ball.x, m.ball.y);
        }

        // Open-play Arabic play-by-play commentary (player names + attack/counter/danger!)
        if (m.state === 'play' && !inReplay && g.WE.comm) {
          commInit();
          const b = m.ball;
          const dir = b.owner ? m.dir[b.owner.team] : m.dir[0];
          const adv = (b.x * dir) / 52.5;
          const sl = b.owner ? resolvePlayerSlug(b.owner) : null;
          const row = g.WE.comm.tick(nowMs() / 1000, {
            state: m.state,
            adv,
            carrier: b.owner ? { name: b.owner.name, slug: sl } : null
          });
          if (row) {
            const ok = g.WE_AUDIO.say(row.cue, 0.92);
            if (!ok && row.cue.indexOf('poss_') === 0) {
              g.WE_AUDIO.say(adv > 0.62 ? 'danger' : adv > 0.30 ? 'attack' : 'pass', 0.88);
            }
          }
        }

        // Late-game tension commentary (fixed seconds threshold!)
        if (!S.commTension && m.half === 2 && m.clock > m.halfSeconds * 0.78 && m.state === 'play') {
          S.commTension = 1;
          commPlay('tension', 0, 0.95);
        }

        if (m.state === 'halftime' && S.lastState !== 'halftime') {
          commPlay('halftime', 0);
          commPlay('ht_analysis', 3200);
          if (g.WE_AUDIO.applause) g.WE_AUDIO.applause();
        }
        if (m.state === 'fulltime' && S.lastState !== 'fulltime') {
          commPlay('fulltime', 0);
          commPlay('ft_summary', 3400);
          if (g.WE_AUDIO.applause) g.WE_AUDIO.applause();
        }
        S.lastState = m.state;
      }

      const alpha = S.acc / (1 / 60);
      let drew3d = false;
      if (g.WE_RENDER3D && g.WE_RENDER3D.ready) drew3d = g.WE_RENDER3D.render(m, W, H, S.t, alpha);
      if (drew3d) {
        ctx.clearRect(0, 0, W, H);
        drawVignette();
        R.drawHUD(ctx, m, W, H, S.ui);
      } else {
        R.drawMatch(ctx, m, W, H, S.ui, S.t);
      }

      // Top-Right Pause Button
      const s = Math.max(0.54, H / 720);
      panel(W - 64 * s, 12 * s, 50 * s, 46 * s, 'rgba(10,18,36,0.88)', 'rgba(140,180,240,0.55)', 8 * s);
      text('II', W - 39 * s, 35 * s, 19 * s, '#ffffff', 'center', '900');

      // Half-Time Overlay Card on top of 3D stadium!
      if (m.state === 'halftime') {
        const st = m.stats();
        panel(W / 2 - 220 * s, H * 0.28, 440 * s, 190 * s, 'rgba(7,14,30,0.92)', '#ffd54f', 12 * s);
        text('HALF TIME', W / 2, H * 0.34, 28 * s, '#ffd54f', 'center', '900');
        text(m.teams[0].abbr + '  ' + m.score[0] + ' - ' + m.score[1] + '  ' + m.teams[1].abbr, W / 2, H * 0.41, 24 * s, '#ffffff', 'center', '900');
        text('SHOTS: ' + st.shots[0] + ' - ' + st.shots[1] + '   •   POSS: ' + st.possession[0] + '% - ' + st.possession[1] + '%', W / 2, H * 0.48, 14 * s, '#9ec2ff', 'center');
      }

      if (m.state === 'fulltime') {
        if (S.mode === 'tourney' && !S.tourneyAdvanced) {
          S.tourneyAdvanced = true;
          advanceTournamentAfterMatch(m);
        }
        S.screen = 'result';
        if (g.WE_AUDIO) g.WE_AUDIO.startMusic();
      }
    } else if (S.screen === 'pause') {
      // Keep the real 3D WebGL stadium visible behind the Pause menu! (Fixes old 2D fallback bug!)
      if (S.match && g.WE_RENDER3D && g.WE_RENDER3D.ready) g.WE_RENDER3D.render(S.match, W, H, S.t, 1);
      ctx.clearRect(0, 0, W, H);
      drawPause();
    } else if (S.screen === 'subs') {
      drawSubstitutions();
    } else if (S.screen === 'loading') drawLoading(S.t);
    else if (S.screen === 'title') drawTitle(S.t);
    else if (S.screen === 'hub') drawHub(S.t);
    else if (S.screen === 'setup') drawSetup();
    else if (S.screen === 'tourney') drawTournament();
    else if (S.screen === 'settings') drawSettings();
    else if (S.screen === 'result') drawResult();

    g.requestAnimationFrame(frame);
  }

  function boot() {
    canvas = document.getElementById('c');
    ctx = canvas.getContext('2d');
    resize();
    const glCanvas = document.getElementById('gl');
    if (glCanvas && g.WE_RENDER3D) {
      try { g.WE_RENDER3D.init(glCanvas, W, H); } catch (e) { console.error('3D init failed:', e); }
    }
    g.addEventListener('resize', resize);
    g.addEventListener('orientationchange', () => setTimeout(resize, 120));
    canvas.addEventListener('pointerdown', onDown, { passive: false });
    canvas.addEventListener('pointermove', onMove, { passive: false });
    canvas.addEventListener('pointerup', onUp, { passive: false });
    canvas.addEventListener('pointercancel', onUp, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Pause audio cleanly when backgrounded on Android!
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (S.screen === 'match') S.screen = 'pause';
        if (g.WE_AUDIO) g.WE_AUDIO.mute(true);
      } else {
        if (g.WE_AUDIO) g.WE_AUDIO.mute(false);
      }
    });

    // Complete Desktop Keyboard Controls (including keyup release!)
    g.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      S.keys[e.key] = true;
      if (e.key === 'Escape') {
        if (S.screen === 'match') S.screen = 'pause';
        else if (S.screen === 'pause') S.screen = 'match';
      }
      if (S.screen === 'match' && S.match) {
        if (e.key === 'j' || e.key === 'J' || e.key === 'x' || e.key === 'X') press('pass');
        if (e.key === 'k' || e.key === 'K' || e.key === 'c' || e.key === 'C') press('shoot');
        if (e.key === 'l' || e.key === 'L' || e.key === 'z' || e.key === 'Z') press('through');
        if (e.key === 'u' || e.key === 'U' || e.key === 'v' || e.key === 'V') press('lob');
        if (e.key === 'Shift') press('sprint');
        if (e.key === 'q' || e.key === 'Q') S.match.userSwitch();
      }
      updatePad();
    });
    g.addEventListener('keyup', (e) => {
      S.keys[e.key] = false;
      if (S.screen === 'match') {
        if (e.key === 'j' || e.key === 'J' || e.key === 'x' || e.key === 'X') release('pass');
        if (e.key === 'k' || e.key === 'K' || e.key === 'c' || e.key === 'C') release('shoot');
        if (e.key === 'l' || e.key === 'L' || e.key === 'z' || e.key === 'Z') release('through');
        if (e.key === 'u' || e.key === 'U' || e.key === 'v' || e.key === 'V') release('lob');
        if (e.key === 'Shift') release('sprint');
      }
      updatePad();
    });

    g.requestAnimationFrame(frame);
  }

  g.WE_GAME = { S, boot, startMatch, createTournament, resize, frame };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(boot, 0);
    else document.addEventListener('DOMContentLoaded', boot);
  }
})(typeof window !== 'undefined' ? window : globalThis);
