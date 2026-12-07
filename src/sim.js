/* STRIKER '98 - match simulation, realistic ball/player physics, AI & all 17 IFAB Laws.
   Pure logic, deterministic step, zero DOM dependencies. */
(function (g) {
  'use strict';

  // Law 1 & Law 2: Official IFAB pitch & ball dimensions (105x68m, goal 7.32x2.44m, ball R=0.11m)
  const F = {
    L: 105, HW: 34, HL: 52.5,
    goalHalf: 3.66, goalH: 2.44, postR: 0.06, goalDepth: 2.0,
    penDepth: 16.5, penHalf: 20.16, penSpot: 11.0,
    areaDepth: 5.5, areaHalf: 9.16,
    circleR: 9.15, cornerR: 1.0, ballR: 0.11
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hyp = Math.hypot;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const normAng = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  const TEAMS = (g.WE_SQUADS || []);

  const STADIUMS = [
    { id: 'alex', name: 'ALEXANDRIA ARENA', city: 'ALEXANDRIA', night: true,
      skyTop: '#050a18', skyBot: '#1b2c55', grassA: '#2d7d37', grassB: '#24692d',
      track: '#a84432', crowd: '#2b3d78', crowd2: '#8fa4d8', accent: '#e8c34a', tint: 'rgba(120,170,255,0.08)', board: '#12305c' },
    { id: 'desert', name: 'CAIRO INTERNATIONAL', city: 'CAIRO', night: false,
      skyTop: '#4a90d9', skyBot: '#cfe6fb', grassA: '#358838', grassB: '#2c7630',
      track: '#b54935', crowd: '#9c1c2b', crowd2: '#f2f2f2', accent: '#f2d04a', tint: 'rgba(255,215,140,0.06)', board: '#8a1c24' },
    { id: 'harbour', name: 'PORT SAID PARK', city: 'PORT SAID', night: false, weather: 'rain',
      skyTop: '#6d93b2', skyBot: '#c7d9e8', grassA: '#2e823a', grassB: '#267131',
      track: '#3d6b99', crowd: '#2b5e3b', crowd2: '#d8e8de', accent: '#e8f0f5', tint: 'rgba(210,230,255,0.06)', board: '#1f4a6b' },
    { id: 'nile', name: 'STADE DE LUMIERE', city: 'PARIS / NILE', night: true,
      skyTop: '#08061a', skyBot: '#241b48', grassA: '#2b783e', grassB: '#236634',
      track: '#9c3e32', crowd: '#1f3268', crowd2: '#d92b3a', accent: '#f5d76e', tint: 'rgba(190,170,255,0.08)', board: '#221f5c' }
  ];

  const FORM_442 = [
    { fx: -0.95, fy: 0.00, role: 'GK', grp: 'GK' },
    { fx: -0.60, fy: -0.62, role: 'LB', grp: 'DF' },
    { fx: -0.68, fy: -0.22, role: 'CB', grp: 'DF' },
    { fx: -0.68, fy: 0.22, role: 'CB', grp: 'DF' },
    { fx: -0.60, fy: 0.62, role: 'RB', grp: 'DF' },
    { fx: -0.12, fy: -0.66, role: 'LM', grp: 'MF' },
    { fx: -0.20, fy: -0.20, role: 'CM', grp: 'MF' },
    { fx: -0.20, fy: 0.20, role: 'CM', grp: 'MF' },
    { fx: -0.12, fy: 0.66, role: 'RM', grp: 'MF' },
    { fx: 0.36, fy: -0.18, role: 'ST', grp: 'FW' },
    { fx: 0.36, fy: 0.18, role: 'ST', grp: 'FW' }
  ];
  const FORM_433 = [
    { fx: -0.95, fy: 0.00, role: 'GK', grp: 'GK' },
    { fx: -0.60, fy: -0.60, role: 'LB', grp: 'DF' },
    { fx: -0.68, fy: -0.21, role: 'CB', grp: 'DF' },
    { fx: -0.68, fy: 0.21, role: 'CB', grp: 'DF' },
    { fx: -0.60, fy: 0.60, role: 'RB', grp: 'DF' },
    { fx: -0.24, fy: 0.00, role: 'DM', grp: 'MF' },
    { fx: -0.08, fy: -0.32, role: 'CM', grp: 'MF' },
    { fx: -0.08, fy: 0.32, role: 'CM', grp: 'MF' },
    { fx: 0.32, fy: -0.62, role: 'LW', grp: 'FW' },
    { fx: 0.40, fy: 0.00, role: 'ST', grp: 'FW' },
    { fx: 0.32, fy: 0.62, role: 'RW', grp: 'FW' }
  ];
  const FORM_352 = [
    { fx: -0.95, fy: 0.00, role: 'GK', grp: 'GK' },
    { fx: -0.68, fy: -0.36, role: 'CB', grp: 'DF' },
    { fx: -0.72, fy: 0.00, role: 'CB', grp: 'DF' },
    { fx: -0.68, fy: 0.36, role: 'CB', grp: 'DF' },
    { fx: -0.18, fy: -0.68, role: 'LM', grp: 'MF' },
    { fx: -0.28, fy: -0.20, role: 'DM', grp: 'MF' },
    { fx: -0.04, fy: 0.00, role: 'AM', grp: 'MF' },
    { fx: -0.28, fy: 0.20, role: 'DM', grp: 'MF' },
    { fx: -0.18, fy: 0.68, role: 'RM', grp: 'MF' },
    { fx: 0.36, fy: -0.17, role: 'ST', grp: 'FW' },
    { fx: 0.36, fy: 0.17, role: 'ST', grp: 'FW' }
  ];
  const FORM_4231 = [
    { fx: -0.95, fy: 0.00, role: 'GK', grp: 'GK' },
    { fx: -0.60, fy: -0.60, role: 'LB', grp: 'DF' },
    { fx: -0.69, fy: -0.21, role: 'CB', grp: 'DF' },
    { fx: -0.69, fy: 0.21, role: 'CB', grp: 'DF' },
    { fx: -0.60, fy: 0.60, role: 'RB', grp: 'DF' },
    { fx: -0.28, fy: -0.22, role: 'DM', grp: 'MF' },
    { fx: -0.28, fy: 0.22, role: 'DM', grp: 'MF' },
    { fx: 0.10, fy: -0.58, role: 'LM', grp: 'MF' },
    { fx: 0.12, fy: 0.00, role: 'AM', grp: 'MF' },
    { fx: 0.10, fy: 0.58, role: 'RM', grp: 'MF' },
    { fx: 0.40, fy: 0.00, role: 'ST', grp: 'FW' }
  ];
  const FORM_532 = [
    { fx: -0.95, fy: 0.00, role: 'GK', grp: 'GK' },
    { fx: -0.54, fy: -0.66, role: 'LB', grp: 'DF' },
    { fx: -0.70, fy: -0.32, role: 'CB', grp: 'DF' },
    { fx: -0.73, fy: 0.00, role: 'CB', grp: 'DF' },
    { fx: -0.70, fy: 0.32, role: 'CB', grp: 'DF' },
    { fx: -0.54, fy: 0.66, role: 'RB', grp: 'DF' },
    { fx: -0.20, fy: -0.34, role: 'CM', grp: 'MF' },
    { fx: -0.12, fy: 0.00, role: 'CM', grp: 'MF' },
    { fx: -0.20, fy: 0.34, role: 'CM', grp: 'MF' },
    { fx: 0.35, fy: -0.18, role: 'ST', grp: 'FW' },
    { fx: 0.35, fy: 0.18, role: 'ST', grp: 'FW' }
  ];

  const FORMS = [
    { id: '4-4-2', spec: FORM_442 },
    { id: '4-3-3', spec: FORM_433 },
    { id: '3-5-2', spec: FORM_352 },
    { id: '4-2-3-1', spec: FORM_4231 },
    { id: '5-3-2', spec: FORM_532 }
  ];

  // Power, Speed, Technique, Defence (0-100) for all 16 1998 nations (including Egypt, Croatia, Romania)
  const RATINGS = {
    bra: [86, 92, 95, 80], arg: [85, 86, 91, 83], fra: [86, 88, 90, 91], ita: [83, 81, 87, 94],
    ger: [89, 81, 83, 89], eng: [86, 85, 83, 87], ned: [85, 87, 91, 84], esp: [82, 84, 87, 82],
    cro: [84, 83, 89, 85], rou: [80, 82, 86, 81], egy: [80, 82, 84, 83], nga: [83, 90, 84, 76],
    mex: [77, 83, 82, 77], cmr: [84, 85, 77, 77], jpn: [73, 82, 79, 75], kor: [76, 86, 76, 76]
  };

  const TACTIC_DEPTH = [-0.12, 0, 0.12];
  const TACTICS = ['DEFEND', 'BALANCED', 'ATTACK'];

  // Law 4: Colour distance helper for automatic kit clash prevention
  function hexRgb(hex) {
    const h = String(hex || '#888888').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function colorDist(a, b) {
    const c1 = hexRgb(a), c2 = hexRgb(b);
    const dr = c1[0] - c2[0], dg = c1[1] - c2[1], db = c1[2] - c2[2];
    return Math.sqrt(dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11);
  }
  function resolveMatchKits(tA, tB) {
    const k0 = {
      shirt: tA.shirt, shirt2: tA.shirt2 || '#ffffff', shorts: tA.shorts, socks: tA.socks,
      gk: tA.gk || '#455a64', isAway: false
    };
    const clash = colorDist(tA.shirt, tB.shirt) < 72;
    const k1 = clash && tB.awayShirt ? {
      shirt: tB.awayShirt, shirt2: tB.awayShirt2 || tB.shirt, shorts: tB.awayShorts || tB.shorts,
      socks: tB.awaySocks || tB.socks, gk: tB.gk || '#f9a825', isAway: true
    } : {
      shirt: tB.shirt, shirt2: tB.shirt2 || '#ffffff', shorts: tB.shorts, socks: tB.socks,
      gk: tB.gk || '#f9a825', isAway: false
    };
    // Ensure GK shirts don't clash with either outfield shirt or each other
    const gkAlts = ['#2e7d32', '#f9a825', '#6a1b9a', '#00838f', '#37474f', '#ad1457'];
    for (const k of [k0, k1]) {
      if (colorDist(k.gk, k0.shirt) < 58 || colorDist(k.gk, k1.shirt) < 58) {
        for (const alt of gkAlts) {
          if (colorDist(alt, k0.shirt) >= 62 && colorDist(alt, k1.shirt) >= 62) { k.gk = alt; break; }
        }
      }
    }
    if (colorDist(k0.gk, k1.gk) < 40 && tB.gk2) k1.gk = tB.gk2;
    return [k0, k1];
  }

  class Player {
    constructor(team, idx, spec, sp, squadIndex) {
      this.team = team; this.idx = idx;
      this.squadIndex = squadIndex == null ? idx : squadIndex;
      this.fx = spec.fx; this.fy = spec.fy; this.role = spec.role;
      this.isGK = spec.role === 'GK';
      this.applySquadData(sp, idx);

      this.x = 0; this.y = 0; this.z = 0;
      this.prevX = 0; this.prevY = 0; this.prevZ = 0;
      this.vx = 0; this.vy = 0; this.vz = 0;
      this.facing = 0; this.prevFacing = 0;
      this.runPhase = Math.random() * 6.28;

      this.tackle = 0; this.slide = 0; this.tackleDone = false;
      this.stun = 0; this.fall = 0; this.kickCool = 0;
      this.decide = Math.random() * 0.22;
      this.holdTimer = 0; this.holdBall = 0;
      this.dive = 0; this.diveSide = 1; this.diveHigh = false;
      this.throwAnim = 0; this.kickAnim = 0; this.kickKind = 'pass';
      this.jumpAnim = 0; this.headerAnim = 0;
      this.stam = 1; this.firstTouch = 0;
      this.touchHeavy = 0;
      this.receive = 0; this.receiveHigh = false;
      this.containing = 0;
      this.yellow = 0; this.off = false; this.redCard = false;
      this.walkTarget = null;
    }

    applySquadData(sp, idx) {
      sp = sp || {};
      this.info = sp;
      this.fullName = sp.name || ('PLAYER ' + (idx + 1));
      this.name = sp.disp || this.fullName;
      this.nameAr = sp.ar || '';
      this.number = sp.n || (idx + 1);
      this.height = sp.h || 180;
      this.build = sp.b == null ? 1 : sp.b;
      this.captain = !!sp.cap;
      this.look = {
        sk: sp.sk == null ? 2 : sp.sk,
        hr: sp.hr == null ? 2 : sp.hr,
        hc: sp.hc == null ? 1 : sp.hc,
        bd: sp.bd == null ? 0 : sp.bd,
        eye: sp.eye == null ? 0 : sp.eye,
        f: sp.f == null ? 0 : sp.f
      };
      // Per-player individual ratings (55..98)
      this.spdStat = sp.spd || 78;
      this.powStat = sp.pow || 78;
      this.tecStat = sp.tec || 78;
      this.defStat = sp.def || 75;
      this.gkStat = sp.gk || (this.isGK ? 82 : 40);
      this.ovr = sp.ovr || Math.round((this.spdStat + this.powStat + this.tecStat + this.defStat) / 4);
      // Realistic top speed: ~6.4 m/s (slow CB) to ~8.1 m/s (Ronaldo/Owen/Babangida before sprint multiplier)
      this.baseSpeed = (this.isGK ? 7.1 : 6.15 + (this.spdStat - 55) * 0.043);
      this.powMul = 0.84 + (this.powStat - 55) * 0.0072; // ~0.84 .. 1.15
      this.tecMul = 0.72 + (this.tecStat - 55) * 0.0095; // ~0.72 .. 1.13 (higher = cleaner touch/aim)
      this.defMul = 0.80 + (this.defStat - 55) * 0.0085;
      this.gkMul = 0.82 + (this.gkStat - 55) * 0.0080;
    }
  }

  class Match {
    constructor(opts) {
      opts = opts || {};
      this.userTeam = opts.userTeam == null ? 0 : opts.userTeam;
      this.halfSeconds = opts.halfSeconds || 150;
      this.difficulty = opts.difficulty || 'normal';
      this.stadium = opts.stadium == null ? 0 : (opts.stadium % STADIUMS.length);
      this.formIdx = opts.form == null ? 0 : (opts.form % FORMS.length);
      this.teamForms = [
        this.userTeam === 0 ? this.formIdx : (opts.aiForm || 0) % FORMS.length,
        this.userTeam === 1 ? this.formIdx : (opts.aiForm || 0) % FORMS.length
      ];
      this.form = FORMS[this.formIdx].spec;
      this.formLabel = FORMS[this.formIdx].id;
      this.ballStyle = opts.ball == null ? 0 : (opts.ball % 4);
      this.knockout = !!opts.knockout; // Law 10: Extra Time + Penalty Shootout if tied
      this.teamA = opts.teamA == null ? 0 : opts.teamA;
      this.teamB = opts.teamB == null ? 1 : opts.teamB;
      if (this.teamB === this.teamA) this.teamB = (this.teamA + 1) % Math.max(2, TEAMS.length);
      this.teams = [TEAMS[this.teamA], TEAMS[this.teamB]];
      this.kits = resolveMatchKits(this.teams[0], this.teams[1]);
      this.tactic = opts.tactic == null ? 1 : (opts.tactic % TACTICS.length);
      this.camMode = opts.cam == null ? 0 : (opts.cam % 5);
      this.customLineup = opts.lineup || null; // optional custom XI indices for userTeam

      const rA = RATINGS[this.teams[0].id] || [78, 78, 78, 78];
      const rB = RATINGS[this.teams[1].id] || [78, 78, 78, 78];
      this.fac = [rA, rB].map(r => ({
        spd: 1 + 0.14 * (r[1] - 78) / 100,
        pow: 1 + 0.16 * (r[0] - 78) / 100,
        tec: 1 - 0.38 * (r[2] - 78) / 100, // error multiplier: lower is better
        def: 1 + 0.24 * (r[3] - 78) / 100
      }));

      this.dir = [1, -1];
      this.players = [];
      this.bench = [[], []];
      this.subsUsed = [0, 0];
      this.subWindows = [0, 0]; // Law 3: max 5 subs in 3 windows (+ halftime free window)
      this.maxSubs = 5;

      this.score = [0, 0];
      this.psoScore = [0, 0];
      this.shots = [0, 0];
      this.onTarget = [0, 0];
      this.fouls = [0, 0];
      this.corners = [0, 0];
      this.offsides = [0, 0];
      this.yellowCards = [0, 0];
      this.redCards = [0, 0];
      this.passesCompleted = [0, 0];
      this.passesAttempted = [0, 0];
      this.saves = [0, 0];

      this.lastShotClock = [-99, -99];
      this.possessionTicks = [0, 0];
      this.half = 1;
      this.extraTime = false;
      this.clock = 0;
      this.stoppage = 0;        // Law 7: accumulated stoppage time (sim seconds)
      this.stoppageAnnounced = 0;
      this.state = 'kickoff';
      this.stateTimer = 1.3;
      this.restartInfo = null;
      this.cardCutscene = null; // { player, card: 'yellow'|'red', timer, x, y }
      this.netHit = [0, 0];     // [leftGoalRipple, rightGoalRipple] for 3D net deformation
      this.netHitPos = [{ y: 0, z: 1.2 }, { y: 0, z: 1.2 }];
      this.whistleQueue = [];   // Law 5: 'short', 'long', 'double', 'triple', 'foul'

      this.ball = {
        x: 0, y: 0, z: F.ballR,
        prevX: 0, prevY: 0, prevZ: F.ballR,
        vx: 0, vy: 0, vz: 0,
        spinZ: 0, spinTop: 0, // Magnus side-spin (curve) & top/back-spin
        owner: null, lastTouch: null, lastTouchHow: 'foot', roll: 0
      };

      // Law 5 & Law 6: Referee and 2 Assistant Referees (linesmen)
      this.ref = { x: -2, y: -6, prevX: -2, prevY: -6, facing: 0, cardTimer: 0, cardColor: null };
      this.linesmen = [
        { x: 12, y: -F.HW - 1.1, prevX: 12, flagUp: 0, flagKind: null }, // covers team attacking +x (right half)
        { x: -12, y: F.HW + 1.1, prevX: -12, flagUp: 0, flagKind: null }  // covers team attacking -x (left half)
      ];

      this.controlled = 0;
      this.switchLock = 0;
      this.events = [];
      this.msg = ''; this.msgTimer = 0;
      this.goalFlash = 0; this.celebrate = 0;
      this.looseCooldown = 0;
      this.advCooldown = 0;
      this.aerialCool = 0;
      this.touchBlockP = null; this.touchBlockT = 0;
      this.gkHoldTeam = -1;
      this.lastPasser = null; this.passTarget = null; this.passAge = 0;
      this.intentionalBackpass = null; // Law 12: team whose outfielder played deliberate foot pass
      this.restartUntouched = null;    // Law 8/13/15/16: track untouched restart for double-touch & direct-goal rules
      this.wallPlayers = [];
      this.pso = null;
      this.dt = 1 / 60;
      this.matchId = (Match._seq = (Match._seq || 0) + 1);
      this.restartId = 0;
      this.pendingAdv = null;

      this.buildTeams();
      this.resetPositions(0, true);
      this.emitWhistle('long');
    }

    emitWhistle(kind) {
      this.whistleQueue.push(kind || 'short');
      if (this.whistleQueue.length > 8) this.whistleQueue.shift();
    }

    buildTeams() {
      this.players = [];
      this.bench = [[], []];
      for (let t = 0; t < 2; t++) {
        const team = this.teams[t];
        const squad = team.squad || [];
        const fSpec = FORMS[this.teamForms[t]].spec;
        const usedIdx = new Set();
        const lineup = [];

        if (t === this.userTeam && Array.isArray(this.customLineup) && this.customLineup.length === 11) {
          for (const si of this.customLineup) {
            const idx = clamp(si | 0, 0, squad.length - 1);
            lineup.push({ sp: squad[idx], si: idx });
            usedIdx.add(idx);
          }
        } else {
          // Match formation's exact positional counts (e.g. 4-4-2 vs 3-5-2 vs 4-3-3 vs 5-3-2)
          for (const slot of fSpec) {
            const wantPos = slot.grp || (slot.role === 'GK' ? 'GK' : 'MF');
            let found = -1;
            for (let si = 0; si < squad.length; si++) {
              if (!usedIdx.has(si) && squad[si].pos === wantPos) { found = si; break; }
            }
            if (found < 0) {
              for (let si = 0; si < squad.length; si++) {
                if (!usedIdx.has(si) && (wantPos === 'GK' ? true : squad[si].pos !== 'GK')) { found = si; break; }
              }
            }
            if (found < 0) found = lineup.length % Math.max(1, squad.length);
            usedIdx.add(found);
            lineup.push({ sp: squad[found], si: found });
          }
        }

        // Ensure at least one captain on pitch (Law 3)
        let hasCap = lineup.some(x => x.sp && x.sp.cap);
        for (let i = 0; i < fSpec.length; i++) {
          const item = lineup[i] || { sp: { name: 'PLAYER ' + (i + 1), n: i + 1, pos: fSpec[i].grp }, si: i };
          const pl = new Player(t, i, fSpec[i], item.sp, item.si);
          if (!hasCap && i === 9) { pl.captain = true; hasCap = true; }
          pl.baseSpeed *= this.fac[t].spd;
          this.players.push(pl);
        }
        // Populate bench with remaining squad players (Law 3)
        for (let si = 0; si < squad.length; si++) {
          if (!usedIdx.has(si)) this.bench[t].push({ sp: squad[si], si });
        }
      }
    }

    setTeamFormation(team, formIdx) {
      this.teamForms[team] = ((formIdx % FORMS.length) + FORMS.length) % FORMS.length;
      if (team === this.userTeam) {
        this.formIdx = this.teamForms[team];
        this.form = FORMS[this.formIdx].spec;
        this.formLabel = FORMS[this.formIdx].id;
      }
      const fSpec = FORMS[this.teamForms[team]].spec;
      for (let i = 0; i < 11; i++) {
        const p = this.players[team * 11 + i];
        if (p && fSpec[i]) {
          p.fx = fSpec[i].fx; p.fy = fSpec[i].fy; p.role = fSpec[i].role;
        }
      }
    }

    // Law 3: Substitutions (up to 5 subs, max 3 live windows; halftime doesn't cost a window)
    substitute(team, pitchIdx, benchSlot) {
      if (this.subsUsed[team] >= this.maxSubs) return false;
      const inPlayWindow = (this.state !== 'halftime' && !(this.clock === 0 && this.state === 'kickoff'));
      if (inPlayWindow && this.subWindows[team] >= 3) return false;
      const p = this.players[team * 11 + pitchIdx];
      const bItem = this.bench[team][benchSlot];
      if (!p || p.off || !bItem) return false;
      if (p.isGK && bItem.sp.pos !== 'GK') return false;
      const outgoing = p.name;
      const wasCap = p.captain;
      p.applySquadData(bItem.sp, pitchIdx);
      p.baseSpeed *= this.fac[team].spd;
      p.stam = 1.0;
      p.yellow = 0;
      if (wasCap) p.captain = true;
      this.bench[team].splice(benchSlot, 1);
      this.subsUsed[team]++;
      if (inPlayWindow) this.subWindows[team]++;
      this.stoppage += 2.2; // Law 7: substitution adds stoppage time
      this.pushEvent('SUB  ' + p.name.toUpperCase() + ' ON FOR ' + outgoing.toUpperCase(), 'info');
      return true;
    }

    formationPos(p, forKickoff) {
      const d = this.dir[p.team];
      const off = (!forKickoff && p.team === this.userTeam && !p.isGK) ? TACTIC_DEPTH[this.tactic] : 0;
      let x = (p.fx + off) * 44 * d;
      // Law 8: On kickoff, every player (except kicker in centre circle) MUST be in their own half!
      if (forKickoff) x = Math.min(p.fx, -0.04) * 44 * d;
      return { x, y: p.fy * 29 };
    }

    savePrevState() {
      const b = this.ball;
      b.prevX = b.x; b.prevY = b.y; b.prevZ = b.z;
      for (const p of this.players) {
        p.prevX = p.x; p.prevY = p.y; p.prevZ = p.z || 0; p.prevFacing = p.facing;
      }
      this.ref.prevX = this.ref.x; this.ref.prevY = this.ref.y;
      for (const lm of this.linesmen) lm.prevX = lm.x;
    }

    syncPrevState() {
      this.savePrevState();
    }

    resetPositions(kickoffTeam, snapImmediate) {
      this.kickoffTeam = kickoffTeam;
      this.wallPlayers = [];
      for (const p of this.players) {
        if (p.off) { p.x = 200; p.y = 0; p.prevX = 200; p.prevY = 0; continue; }
        const f = this.formationPos(p, true);
        p.x = f.x; p.y = f.y; p.z = 0;
        p.vx = 0; p.vy = 0; p.vz = 0;
        p.tackle = 0; p.slide = 0; p.stun = 0; p.fall = 0;
        p.decide = Math.random() * 0.25; p.holdTimer = 0;
        p.facing = this.dir[p.team] > 0 ? 0 : Math.PI;
        p.walkTarget = null;
      }
      const b = this.ball;
      b.x = 0; b.y = 0; b.z = F.ballR;
      b.vx = 0; b.vy = 0; b.vz = 0; b.spinZ = 0; b.spinTop = 0;
      b.owner = null; b.lastTouch = null;

      // Law 8: Opponents outside 9.15m centre circle; all players in own half
      for (const p of this.players) {
        if (p.off) continue;
        if (p.x * this.dir[p.team] > -0.5) p.x = -this.dir[p.team] * 1.2;
        if (p.team === kickoffTeam) continue;
        const d = hyp(p.x, p.y);
        if (d < 9.5) {
          const ang = Math.atan2(p.y || 0.5, p.x || -this.dir[p.team]);
          p.x = Math.cos(ang) * 9.5;
          p.y = Math.sin(ang) * 9.5;
          if (p.x * this.dir[p.team] > -0.4) p.x = -this.dir[p.team] * 2.0;
        }
      }
      const kp = this.players.filter(p => p.team === kickoffTeam && !p.isGK && !p.off);
      if (kp.length) {
        const striker = kp.reduce((a, c) => (c.fx > a.fx ? c : a), kp[0]);
        striker.x = -this.dir[kickoffTeam] * 0.45; striker.y = 0.25;
        striker.facing = this.dir[kickoffTeam] > 0 ? 0 : Math.PI;
        this.kickoffTaker = striker;
        const partner = kp.find(p => p !== striker);
        if (partner) {
          partner.x = -this.dir[kickoffTeam] * 2.8; partner.y = -3.4;
          partner.facing = Math.atan2(-partner.y, -partner.x);
          this.kickoffPartner = partner;
        }
      }
      this.ref.x = -2.5; this.ref.y = -7.5;
      this.controlled = this.pickControlled();
      this.lastPasser = null; this.passTarget = null;
      this.offsideFlag = null;
      this.intentionalBackpass = null;
      this.restartUntouched = null;
      if (snapImmediate !== false) this.syncPrevState();
    }

    // Law 3: Minimum 7 players required to continue match; forfeit 0-3 if <7
    checkMinPlayers() {
      for (let t = 0; t < 2; t++) {
        const active = this.players.filter(p => p.team === t && !p.off).length;
        if (active < 7) {
          const other = 1 - t;
          if (this.score[other] - this.score[t] < 3) {
            this.score[other] = Math.max(this.score[other], this.score[t] + 3);
          }
          this.state = 'fulltime';
          this.pushEvent('ABANDONED (<7 PLAYERS)  ' + this.teams[other].abbr + ' WINS', 'big');
          this.emitWhistle('triple');
          return true;
        }
      }
      return false;
    }

    pickControlled() {
      const b = this.ball;
      if (this.state === 'restart' && this.restartInfo && this.restartInfo.team === this.userTeam && this.restartInfo.taker) {
        return this.restartInfo.taker.idx;
      }
      if (b.owner && b.owner.team === this.userTeam) return b.owner.idx;
      if (this.passTarget && this.passTarget.team === this.userTeam && !this.passTarget.off && this.passAge < 1.8) {
        return this.passTarget.idx;
      }
      let best = this.controlled, bd = 1e9;
      const bx = b.x + b.vx * 0.18, by = b.y + b.vy * 0.18;
      for (const p of this.players) {
        if (p.team !== this.userTeam || p.isGK || p.off) continue;
        const d = hyp(p.x - bx, p.y - by);
        if (d < bd) { bd = d; best = p.idx; }
      }
      return best;
    }

    userPlayer() { return this.players[this.userTeam * 11 + this.controlled]; }

    pushEvent(text, kind) {
      this.eventSeq = (this.eventSeq || 0) + 1;
      this.events.push({ t: this.matchClockText(), text: text, kind: kind || 'info', seq: this.eventSeq });
      if (this.events.length > 50) this.events.shift();
      if (kind === 'goal' || kind === 'big' || kind === 'restart') {
        this.msg = text;
        this.msgTimer = kind === 'goal' ? 3.8 : 2.2;
      }
    }

    matchClockText() {
      const baseMins = this.extraTime ? (this.half === 3 ? 90 : 105) : (this.half === 1 ? 0 : 45);
      const spanMins = this.extraTime ? 15 : 45;
      const spanSec = this.extraTime ? (this.halfSeconds * 0.34) : this.halfSeconds;
      const totalSec = Math.max(0, Math.floor((this.clock / Math.max(1, spanSec)) * spanMins * 60));
      const capSec = spanMins * 60;
      const capMin = baseMins + spanMins;
      if (totalSec >= capSec) {
        const extraSec = totalSec - capSec;
        const em = Math.floor(extraSec / 60);
        const es = extraSec % 60;
        return capMin + ':00 +' + em + ':' + (es < 10 ? '0' : '') + es;
      }
      const min = baseMins + Math.floor(totalSec / 60);
      const sec = totalSec % 60;
      return (min < 10 ? '0' : '') + min + ':' + (sec < 10 ? '0' : '') + sec;
    }

    // ---------------- main fixed-timestep step ----------------
    step(dt, input) {
      if (this.state === 'fulltime') return;
      this.savePrevState();
      this.dt = dt;

      this.msgTimer = Math.max(0, this.msgTimer - dt);
      this.goalFlash = Math.max(0, this.goalFlash - dt * 2.2);
      this.netHit[0] = Math.max(0, this.netHit[0] - dt * 2.4);
      this.netHit[1] = Math.max(0, this.netHit[1] - dt * 2.4);
      if (this.switchLock > 0) this.switchLock -= dt;
      if (this.aerialCool > 0) this.aerialCool -= dt;
      if (this.cardCutscene) {
        this.cardCutscene.timer -= dt;
        if (this.cardCutscene.timer <= 0) this.cardCutscene = null;
      }

      for (const p of this.players) {
        p.kickAnim = Math.max(0, p.kickAnim - dt);
        if (p.throwAnim) p.throwAnim = Math.max(0, p.throwAnim - dt);
        if (p.jumpAnim) p.jumpAnim = Math.max(0, p.jumpAnim - dt);
        if (p.headerAnim) p.headerAnim = Math.max(0, p.headerAnim - dt);
        if (p.fall) p.fall = Math.max(0, p.fall - dt);
        // Parabolic vertical hop during jump/header
        if (p.jumpAnim > 0) {
          const u = 1 - p.jumpAnim / 0.52;
          p.z = Math.max(0, Math.sin(clamp(u, 0, 1) * Math.PI) * 0.62);
        } else {
          p.z = 0;
        }
      }
      for (const lm of this.linesmen) {
        if (lm.flagUp > 0) lm.flagUp = Math.max(0, lm.flagUp - dt);
      }

      // Law 10: Penalty Shootout state
      if (this.state === 'shootout') {
        this.stepShootout(dt, input);
        return;
      }

      // Broadcast Dead-Ball Transition (~1.0s pause so user clearly sees throw-in/corner/goalkick/foul/offside before reset!)
      if (this.state === 'deadball') {
        this.stateTimer -= dt;
        const b = this.ball;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(F.ballR, b.z + b.vz * dt);
        b.vx *= Math.pow(0.18, dt); b.vy *= Math.pow(0.18, dt);
        if (b.z > F.ballR) b.vz -= 22 * dt; else { b.z = F.ballR; b.vz = 0; }
        for (const p of this.players) {
          if (p.off) continue;
          p.vx *= Math.pow(0.08, dt); p.vy *= Math.pow(0.08, dt);
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.dive > 0) p.dive = Math.max(0, p.dive - dt * 1.6);
          if (p.fall > 0) p.fall = Math.max(0, p.fall - dt * 1.6);
          if (p.slide > 0) p.slide = Math.max(0, p.slide - dt * 1.8);
          if (p.tackle > 0) p.tackle = Math.max(0, p.tackle - dt * 1.8);
          if (p.jumpAnim > 0) p.jumpAnim = Math.max(0, p.jumpAnim - dt * 1.8);
          if (p.headerAnim > 0) p.headerAnim = Math.max(0, p.headerAnim - dt * 1.8);
          if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt * 1.8);
        }
        this.updateOfficials(dt);
        if (this.stateTimer <= 0 && this.queuedRestart) {
          const qr = this.queuedRestart;
          this.queuedRestart = null;
          this.setRestart(qr.kind, qr.team, qr.x, qr.y, qr.indirect);
        }
        return;
      }

      // Kickoff, Restart, and Goal celebration states
      if (this.state === 'kickoff' || this.state === 'restart' || this.state === 'goal') {
        this.stateTimer -= dt;
        for (const p of this.players) this.relax(p, dt);
        this.updateOfficials(dt);
        if (this.state === 'goal') {
          this.celebrate = Math.max(0, this.celebrate - dt);
          this.stepGoalBall(dt);
          if (this.stateTimer <= 0) this.afterGoal();
          return;
        }
        // Interactive user aiming during set-pieces!
        const ri = this.restartInfo;
        if (this.state === 'restart' && ri && ri.taker) {
          if (ri.kind === 'penalty' && ri.team !== this.userTeam) {
            if (input && input.active && Math.abs(input.y) > 0.22) {
              ri.aimX = input.x; ri.aimY = input.y;
              ri.userGkDive = Math.sign(input.y);
            } else if (input && !input.active && ri.userGkDive == null) {
              ri.userGkDive = 0;
            }
          } else if (input && input.active && hyp(input.x, input.y) > 0.22 && ri.team === this.userTeam) {
            ri.aimX = input.x; ri.aimY = input.y;
            if (ri.kind !== 'penalty') ri.taker.facing = Math.atan2(input.y, input.x);
          }
          // Protect user who is actively charging a set-piece button (up to +1.8s grace) so it never auto-fires mid-charge!
          if (ri.team === this.userTeam && input && input.charging && this.stateTimer <= 0.12 && (ri.grace || 0) < 1.8) {
            ri.grace = (ri.grace || 0) + dt;
            this.stateTimer = 0.12;
          }
          if (this.stateTimer <= 0) {
            this.executeRestart(ri, null);
          }
          return;
        }
        if (this.state === 'kickoff' && this.stateTimer <= 0) {
          this.executeKickoff();
        }
        return;
      }

      if (this.state === 'halftime') {
        this.stateTimer -= dt;
        // Auto-sub tired AI players at halftime (Law 3)
        if (!this.aiHalfSubDone) {
          this.aiHalfSubDone = true;
          this.doAISubstitutions(1 - this.userTeam);
        }
        if (this.stateTimer <= 0) this.startSecondHalf();
        return;
      }

      this.clock += dt;
      if (this.ball.owner) this.possessionTicks[this.ball.owner.team] += dt;
      this.passAge += dt;

      // Law 5: Monitor pending Advantage — if fouled team loses ball within 2.2s, pull play back for original foul!
      if (this.pendingAdv) {
        this.pendingAdv.timer -= dt;
        if (this.ball.owner && this.ball.owner.team !== this.pendingAdv.team) {
          const adv = this.pendingAdv; this.pendingAdv = null;
          this.emitWhistle('foul');
          if (adv.inBox) {
            this.setRestart('penalty', adv.team, adv.penX, 0);
            this.pushEvent('PENALTY  ' + this.teams[adv.team].abbr, 'big');
          } else {
            this.setRestart('freekick', adv.team, adv.x, adv.y, false);
            this.pushEvent('FREE KICK  ' + this.teams[adv.team].abbr, 'restart');
          }
          return;
        }
        if (this.pendingAdv.timer <= 0) this.pendingAdv = null;
      }

      this.processKick(dt);
      this.updatePlayers(dt, input);
      this.updateBall(dt);
      this.resolveTackles(dt);
      this.updateOfficials(dt);
      this.checkRules();

      // Law 7: Half-time / Full-time with Stoppage Time & active-attack/penalty protection
      const periodLen = this.extraTime ? (this.halfSeconds * 0.34) : this.halfSeconds;
      if (this.clock >= periodLen - 2 && !this.stoppageAnnounced) {
        const addMin = clamp(Math.ceil((this.stoppage / this.halfSeconds) * 45), 1, 6);
        this.stoppageAnnounced = addMin;
        this.stoppage = (addMin / 45) * this.halfSeconds;
      }
      if (this.clock >= periodLen + this.stoppage && this.state === 'play') {
        // Do not blow whistle mid-penalty or while a shot is flying toward goal inside 20m!
        const b = this.ball;
        const shotInFlight = !b.owner && hyp(b.vx, b.vy) > 13 && Math.abs(b.x) > F.HL - 22;
        if (!shotInFlight && !this.pending) {
          this.endPeriod();
        }
      }
    }

    endPeriod() {
      this.stoppage = 0;
      this.stoppageAnnounced = 0;
      this.pending = null;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0; this.ball.owner = null;
      for (const p of this.players) {
        p.vx = 0; p.vy = 0; p.dive = 0; p.slide = 0; p.fall = 0; p.tackle = 0;
      }
      if (!this.extraTime) {
        if (this.half === 1) {
          this.state = 'halftime';
          this.stateTimer = 3.2;
          this.aiHalfSubDone = false;
          this.pushEvent('HALF TIME', 'big');
          this.emitWhistle('double');
        } else {
          // End of 90 mins: check knockout tie -> Extra Time (Law 10)
          if (this.knockout && this.score[0] === this.score[1]) {
            this.extraTime = true;
            this.half = 3;
            this.clock = 0;
            this.dir = [-this.dir[0], -this.dir[1]];
            this.resetPositions(0, true);
            this.state = 'kickoff'; this.stateTimer = 1.4;
            this.pushEvent('EXTRA TIME  1ST HALF', 'big');
            this.emitWhistle('long');
          } else {
            this.state = 'fulltime';
            this.pushEvent('FULL TIME', 'big');
            this.emitWhistle('triple');
          }
        }
      } else {
        if (this.half === 3) {
          this.half = 4;
          this.clock = 0;
          this.dir = [-this.dir[0], -this.dir[1]];
          this.resetPositions(1, true);
          this.state = 'kickoff'; this.stateTimer = 1.4;
          this.pushEvent('EXTRA TIME  2ND HALF', 'big');
          this.emitWhistle('long');
        } else {
          if (this.score[0] === this.score[1]) {
            this.startShootout();
          } else {
            this.state = 'fulltime';
            this.pushEvent('FULL TIME', 'big');
            this.emitWhistle('triple');
          }
        }
      }
    }

    doAISubstitutions(team) {
      for (let k = 0; k < 2; k++) {
        if (this.subsUsed[team] >= this.maxSubs || !this.bench[team].length) break;
        let tiredIdx = -1, minStam = 0.88;
        for (let i = 1; i < 11; i++) {
          const p = this.players[team * 11 + i];
          if (p && !p.off && p.stam < minStam) { minStam = p.stam; tiredIdx = i; }
        }
        if (tiredIdx > 0) {
          const roleGrp = FORMS[this.teamForms[team]].spec[tiredIdx].grp;
          let bi = this.bench[team].findIndex(b => b.sp.pos === roleGrp);
          if (bi < 0) bi = this.bench[team].findIndex(b => b.sp.pos !== 'GK');
          if (bi >= 0) this.substitute(team, tiredIdx, bi);
        }
      }
    }

    stepGoalBall(dt) {
      const b = this.ball;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.z > F.ballR) {
        b.vz -= 9.81 * dt;
        if (b.z <= F.ballR) { b.z = F.ballR; b.vz = Math.abs(b.vz) > 1 ? -b.vz * 0.35 : 0; }
      }
      b.vx *= Math.exp(-3.5 * dt);
      b.vy *= Math.exp(-3.5 * dt);
      b.x = clamp(b.x, -(F.HL + F.goalDepth - 0.18), F.HL + F.goalDepth - 0.18);
      if (Math.abs(b.x) > F.HL) b.y = clamp(b.y, -F.goalHalf + 0.15, F.goalHalf - 0.15);
    }

    // Law 5 & Law 6: Referee diagonal tracking & Assistant Referees offside-line tracking
    updateOfficials(dt) {
      const b = this.ball;
      const rx = clamp(b.x * 0.72 - 3.5, -F.HL + 6, F.HL - 6);
      const ry = clamp(b.y * 0.45 - 8.5, -F.HW + 3, F.HW - 3);
      const dx = rx - this.ref.x, dy = ry - this.ref.y;
      const d = hyp(dx, dy) || 1;
      const sp = Math.min(7.2, d * 2.4);
      this.ref.x += (dx / d) * sp * dt;
      this.ref.y += (dy / d) * sp * dt;
      this.ref.facing = Math.atan2(b.y - this.ref.y, b.x - this.ref.x);

      // Linesman 0 tracks offside line in +x half; Linesman 1 tracks offside line in -x half
      const attPlus = this.dir[0] > 0 ? 0 : 1;
      const attMinus = 1 - attPlus;
      const x0 = clamp(this.offsideLine(attPlus) * this.dir[attPlus], 0, F.HL - 0.5);
      const x1 = clamp(this.offsideLine(attMinus) * this.dir[attMinus], -F.HL + 0.5, 0);
      this.linesmen[0].x += (x0 - this.linesmen[0].x) * Math.min(1, dt * 6);
      this.linesmen[1].x += (x1 - this.linesmen[1].x) * Math.min(1, dt * 6);
    }

    // Law 8: Centre-spot Kick-Off pass routine
    executeKickoff() {
      this.state = 'play';
      this.stateTimer = 0;
      this.emitWhistle('short');
      const taker = this.kickoffTaker;
      const partner = this.kickoffPartner;
      if (taker && !taker.off && partner && !partner.off) {
        taker.x = -this.dir[taker.team] * 0.35; taker.y = 0.15;
        this.ball.x = 0; this.ball.y = 0; this.ball.z = F.ballR;
        this.noOffside = true;
        this.pass(taker, partner, 0.02, false, 0.55);
        this.restartUntouched = { taker, kind: 'kickoff', directGoalAllowed: true };
        if (partner.team === this.userTeam) this.controlled = partner.idx;
      }
    }

    // Law 8: Dropped Ball restart (e.g. if ball hits referee or uncontested stoppage)
    dropBall(team, x, y) {
      const b = this.ball;
      this.pending = null;
      this.state = 'play';
      const rx = clamp(x, -F.HL + 6, F.HL - 6);
      const ry = clamp(y, -F.HW + 3, F.HW - 3);
      b.owner = null;
      b.x = rx; b.y = ry; b.z = 1.1;
      b.vx = 0; b.vy = 0; b.vz = -1.5; b.spinZ = 0; b.spinTop = 0;
      for (const p of this.players) {
        if (p.team === team || p.off) continue;
        const d = hyp(p.x - rx, p.y - ry);
        if (d < 4.2) {
          const ang = Math.atan2(p.y - ry, p.x - rx);
          p.x = rx + Math.cos(ang) * 4.2;
          p.y = ry + Math.sin(ang) * 4.2;
        }
      }
      this.restartUntouched = { taker: null, kind: 'dropball', directGoalAllowed: false };
      this.pushEvent('DROPPED BALL', 'info');
      this.emitWhistle('short');
    }

    // ---------------- All Set-Piece Execution Routines (Laws 13, 14, 15, 16, 17) ----------------
    userRestartAction(actionKind, power, ax, ay) {
      if (this.state !== 'restart' || !this.restartInfo) return false;
      const ri = this.restartInfo;
      // Defending user GK can pre-choose dive direction during opponent's penalty!
      if (ri.kind === 'penalty' && ri.team !== this.userTeam) {
        if (ay != null && Math.abs(ay) > 0.2) ri.userGkDive = Math.sign(ay);
        else if (ax != null && Math.abs(ax) > 0.2) ri.userGkDive = Math.sign(ax);
        return true;
      }
      if (ri.team !== this.userTeam) return false;
      if (ax != null && ay != null && hyp(ax, ay) > 0.2) { ri.aimX = ax; ri.aimY = ay; }
      this.executeRestart(ri, { action: actionKind, power: clamp(power == null ? 0.65 : power, 0.25, 1) });
      return true;
    }

    executeRestart(ri, userCmd) {
      this.state = 'play';
      this.stateTimer = 0;
      this.restartInfo = null;
      this.wallPlayers = [];
      const p = ri.taker;
      if (!p || p.off) return;
      this.emitWhistle('short');

      const ax = ri.aimX, ay = ri.aimY;
      const hasAim = ax != null && ay != null && hyp(ax, ay) > 0.22;
      const act = userCmd ? userCmd.action : null;
      const pw = userCmd ? userCmd.power : 0.72;

      if (ri.kind === 'throwin') {
        this.throwIn(p, hasAim ? ax : null, hasAim ? ay : null, pw);
        return;
      }
      if (ri.kind === 'penalty') {
        this.takePenalty(p, hasAim ? ax : null, hasAim ? ay : null, pw, act, ri.userGkDive);
        return;
      }
      if (ri.kind === 'goalkick') {
        this.takeGoalKick(p, hasAim ? ax : null, hasAim ? ay : null, pw, act);
        return;
      }
      if (ri.kind === 'corner') {
        this.takeCornerKick(p, hasAim ? ax : null, hasAim ? ay : null, pw, act);
        return;
      }
      if (ri.kind === 'freekick') {
        this.takeFreeKick(p, ri, hasAim ? ax : null, hasAim ? ay : null, pw, act);
      }
    }

    // Law 16: Goal Kick — prepared on ground at 6-yard box; short ground pass or lifted long kick to nearest man in chosen direction, contested in air!
    takeGoalKick(p, ax, ay, pw, act) {
      const d = this.dir[p.team];
      const b = this.ball;
      p.holdTimer = 0; p.holdBall = 0; this.gkHoldTeam = -1;
      const ux = ax != null ? ax / (hyp(ax, ay) || 1) : d;
      const uy = ay != null ? ay / (hyp(ax, ay) || 1) : rnd(-0.35, 0.35);

      const wantLong = act === 'lob' || act === 'shoot' || (act == null && (p.team !== this.userTeam ? Math.random() < 0.58 : pw > 0.68));
      let target = null, bestSc = -1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.off) continue;
        const dx = q.x - b.x, dy = q.y - b.y;
        const dist = hyp(dx, dy);
        if (wantLong && dist < 24) continue;
        if (!wantLong && (dist < 7 || dist > 32)) continue;
        const align = (dx * ux + dy * uy) / (dist || 1);
        if (ax != null && align < 0.15) continue;
        let op = 1e9;
        for (const o of this.players) if (o.team !== p.team && !o.off) op = Math.min(op, hyp(o.x - q.x, o.y - q.y));
        const sc = align * 4.0 + Math.min(op, 12) * (wantLong ? 0.08 : 0.35) - Math.abs(dist - (wantLong ? 42 : 17)) * 0.09;
        if (sc > bestSc) { bestSc = sc; target = q; }
      }
      if (!target) target = this.bestPass(p, wantLong) || this.players.find(q => q.team === p.team && !q.isGK && !q.off);

      this.noOffside = true; // Law 11: No offside directly from a goal kick!
      p.kickCool = 1.15;     // Prevent GK from immediately smothering his own goal kick!
      p.kickAnim = 0.36; p.kickKind = 'pass';
      b.owner = null; b.z = F.ballR; b.lastTouch = p; b.lastTouchHow = 'foot';
      this.looseCooldown = 0.14;
      if (wantLong && target) {
        const tx = target.x + d * 3.0, ty = target.y;
        const dx = tx - b.x, dy = ty - b.y, dist = hyp(dx, dy) || 1;
        const ang = Math.atan2(dy, dx) + rnd(-0.04, 0.04);
        const speed = clamp(15 + dist * 0.24 + pw * 4, 18, 27);
        const vz = clamp(6.2 + dist * 0.07, 6.5, 9.8);
        p.facing = ang;
        b.vx = Math.cos(ang) * speed; b.vy = Math.sin(ang) * speed; b.vz = vz;
        this.lastPasser = p; this.passTarget = target; this.passAge = 0;
      } else if (target) {
        const dx = target.x - b.x, dy = target.y - b.y, dist = hyp(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const speed = this.computePassSpeed(dist, clamp(pw, 0.48, 0.85), false);
        p.facing = ang;
        b.vx = Math.cos(ang) * speed; b.vy = Math.sin(ang) * speed; b.vz = 0;
        this.lastPasser = p; this.passTarget = target; this.passAge = 0;
      }
      this.restartUntouched = { taker: p, kind: 'goalkick', directGoalAllowed: true };
      if (target && target.team === this.userTeam) this.controlled = target.idx;
    }

    // Law 17: Corner Kick — whipped cross into penalty box for headers, or short pass option
    takeCornerKick(p, ax, ay, pw, act) {
      const d = this.dir[p.team];
      const b = this.ball;
      this.noOffside = true; // Law 11: No offside directly from a corner kick!
      if (act === 'pass' && pw < 0.48) {
        // Short corner to nearest supporting teammate
        let near = null, nd = 1e9;
        for (const q of this.players) {
          if (q.team !== p.team || q === p || q.isGK || q.off) continue;
          const dd = hyp(q.x - b.x, q.y - b.y);
          if (dd < nd) { nd = dd; near = q; }
        }
        if (near) {
          this.pass(p, near, 0.04, false, 0.55);
          this.restartUntouched = { taker: p, kind: 'corner', directGoalAllowed: true };
          return;
        }
      }
      // Driven/curled aerial corner into the danger zone (6-13m from goal line) in local attacking coordinates!
      let depthFromGoal = 8.0 + (1 - pw) * 4.5;
      let ty = rnd(-4.2, 4.2);
      if (ax != null && ay != null) {
        depthFromGoal = clamp(9.0 - (ax * d) * 4.5, 4.5, 15.0);
        ty = clamp(ay * 7.5, -8.5, 8.5);
      }
      let tx = d * (F.HL - depthFromGoal);
      let target = null, td = 1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        const dd = hyp(q.x - tx, q.y - ty);
        if (dd < td) { td = dd; target = q; }
      }
      if (target && td < 9.5) { tx = target.x + d * 0.6; ty = target.y; }
      b.owner = null;
      b.x = d * (F.HL - 0.65);
      b.y = Math.sign(b.y || 1) * (F.HW - 0.65);
      b.z = F.ballR;
      const dx = tx - b.x, dy = ty - b.y, dist = hyp(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      const speed = clamp(13.5 + dist * 0.24, 15.5, 22.5);
      const vz = clamp(5.8 + dist * 0.08, 6.0, 8.6);
      const inswing = -Math.sign(b.y || 1) * d * 3.8;
      p.facing = ang;
      p.kickAnim = 0.36; p.kickKind = 'cross'; p.kickCool = 0.85;
      b.vx = Math.cos(ang) * speed; b.vy = Math.sin(ang) * speed; b.vz = vz;
      b.spinZ = inswing; b.spinTop = 0.4;
      b.lastTouch = p; b.lastTouchHow = 'foot';
      this.looseCooldown = 0.12;
      this.lastPasser = p; this.passTarget = target; this.passAge = 0;
      this.restartUntouched = { taker: p, kind: 'corner', directGoalAllowed: true };
      if (target && target.team === this.userTeam) this.controlled = target.idx;
    }

    // Law 13: Free Kick (Direct & Indirect) — pass, lofted ball, or curling shot over the 9.15m wall!
    takeFreeKick(p, ri, ax, ay, pw, act) {
      const d = this.dir[p.team];
      const gx = d * F.HL;
      const distGoal = hyp(gx - ri.x, ri.y);
      const indirect = !!ri.indirect;
      const canShoot = !indirect && distGoal < 33 && Math.abs(ri.y) < 23;

      if ((act === 'shoot' && !indirect) || (act == null && p.team !== this.userTeam && canShoot && Math.random() < (distGoal < 24 ? 0.72 : 0.35))) {
        const aimY = ay != null ? clamp(ay * 3.3, -3.4, 3.4) : (Math.random() < 0.5 ? -2.3 : 2.3);
        const targetZ = 1.65 + clamp(pw, 0.4, 1) * 0.65; // Lift up & dip over the wall!
        const curl = -Math.sign(aimY || 1) * 5.2;
        p.facing = Math.atan2(aimY - ri.y, gx - ri.x);
        this.shoot(p, { x: gx, y: aimY }, clamp(pw, 0.68, 0.96), targetZ, curl, 2.2);
        this.restartUntouched = { taker: p, kind: 'freekick', directGoalAllowed: true };
        return;
      }

      if (act === 'lob' || (distGoal < 38 && Math.abs(ri.y) > 18 && act !== 'pass')) {
        if (this.cross(p)) {
          this.restartUntouched = { taker: p, kind: 'freekick', directGoalAllowed: !indirect };
          return;
        }
      }

      let mate = null;
      if (ax != null && ay != null) mate = this.findPassMateInCone(p, ax, ay, 42);
      if (!mate) mate = this.bestPass(p, distGoal > 45);
      if (mate) {
        p.facing = Math.atan2(mate.y - p.y, mate.x - p.x);
        this.pass(p, mate, 0.05, false, pw);
        if (mate.team === this.userTeam) this.controlled = mate.idx;
      }
      this.restartUntouched = { taker: p, kind: 'freekick', directGoalAllowed: !indirect };
    }

    // ---------------- players ----------------
    updatePlayers(dt, input) {
      const b = this.ball;
      const possTeam = b.owner ? b.owner.team : -1;

      if (!(b.owner && b.owner.team === this.userTeam) && this.switchLock <= 0) {
        const want = this.pickControlled();
        if (want !== this.controlled) {
          const cur = this.players[this.userTeam * 11 + this.controlled];
          const nxt = this.players[this.userTeam * 11 + want];
          if (!cur || cur.off || hyp(nxt.x - b.x, nxt.y - b.y) < hyp(cur.x - b.x, cur.y - b.y) - 2.6) {
            this.controlled = want; this.switchLock = 0.26;
          }
        }
      }

      this.presser = [null, null];
      this.presser2 = [null, null];
      for (let t = 0; t < 2; t++) {
        let b1 = null, b2 = null, d1 = 1e9, d2 = 1e9;
        for (const p of this.players) {
          if (p.team !== t || p.isGK || p.off) continue;
          const d = hyp(p.x - b.x, p.y - b.y);
          if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = p; }
          else if (d < d2) { d2 = d; b2 = p; }
        }
        this.presser[t] = b1; this.presser2[t] = b2;
      }

      for (const p of this.players) {
        if (p.off) { p.vx = 0; p.vy = 0; p.x = 200; continue; }
        p.kickCool = Math.max(0, p.kickCool - dt);
        p.tackle = Math.max(0, p.tackle - dt);
        p.slide = Math.max(0, (p.slide || 0) - dt);
        if (p.tackle <= 0 && p.slide <= 0) p.tackleDone = false;
        p.stun = Math.max(0, p.stun - dt);
        if (p.dive > 0) p.dive = Math.max(0, p.dive - dt);
        p.touchHeavy = Math.max(0, (p.touchHeavy || 0) - dt * 2.3);
        p.receive = Math.max(0, (p.receive || 0) - dt);
        p.containing = Math.max(0, (p.containing || 0) - dt * 3.0);

        // Slide-tackle ground friction decay (realistic turf skid)
        if (p.slide > 0) {
          p.vx *= Math.exp(-2.1 * dt);
          p.vy *= Math.exp(-2.1 * dt);
          this.integrate(p, dt);
          continue;
        }
        if (p.fall > 0) {
          p.vx *= Math.exp(-5.0 * dt);
          p.vy *= Math.exp(-5.0 * dt);
          this.integrate(p, dt);
          continue;
        }

        const isUser = p.team === this.userTeam && p === this.userPlayer() && p.stun <= 0;

        if (p.isGK) { this.updateGK(p, dt); continue; }

        // User defensive Contain / Press hold (jockey & close down carrier automatically!)
        if (isUser && input && input.contain && (!b.owner || b.owner.team !== this.userTeam)) {
          const target = b.owner || b;
          const ownGoalX = -this.dir[p.team] * F.HL;
          const gx = ownGoalX - target.x, gy = -target.y * 0.35;
          const gl = hyp(gx, gy) || 1;
          const tx = target.x + (gx / gl) * 1.15, ty = target.y + (gy / gl) * 1.15;
          const dx = tx - p.x, dy = ty - p.y, dd = hyp(dx, dy) || 1;
          const sp = Math.min(p.baseSpeed * this.staminaMul(p) * 1.18, dd * 4.5);
          p.vx += ((dx / dd) * sp - p.vx) * Math.min(1, dt * 8.0);
          p.vy += ((dy / dd) * sp - p.vy) * Math.min(1, dt * 8.0);
          p.facing = Math.atan2(b.y - p.y, b.x - p.x);
          p.containing = 0.25;
          if (b.owner && hyp(b.owner.x - p.x, b.owner.y - p.y) < 1.38 && p.kickCool <= 0) {
            p.tackle = 0.28; p.tackleDone = false; p.kickCool = 0.55;
          }
          this.integrate(p, dt);
          continue;
        }

        if (isUser && input && input.active) {
          const ix = input.x, iy = input.y;
          const mag = hyp(ix, iy);
          const carrying = b.owner === p;
          const sprintBoost = input.sprint ? (carrying ? 1.32 : 1.40) : (carrying ? 0.84 : 0.88);
          if (mag > 0.13) {
            const sp = p.baseSpeed * this.staminaMul(p) * sprintBoost * clamp(mag, 0.35, 1);
            const cur = hyp(p.vx, p.vy);
            const dot = cur > 0.5 ? (p.vx * (ix / mag) + p.vy * (iy / mag)) / cur : 1;
            const agi = (input.sprint ? 0.85 : 1.08) + 0.32 * p.tecMul;
            const turnK = (dot < -0.2 ? 5.8 : dot < 0.5 ? 8.2 : 12.2) * agi;
            p.vx += (ix / mag * sp - p.vx) * Math.min(1, dt * turnK);
            p.vy += (iy / mag * sp - p.vy) * Math.min(1, dt * turnK);
            const wantF = Math.atan2(iy, ix);
            const df = normAng(wantF - p.facing);
            const rate = (10.5 + cur * 0.70) * agi;
            p.facing = normAng(p.facing + clamp(df, -rate * dt, rate * dt));
          } else {
            p.vx *= Math.exp(-10 * dt); p.vy *= Math.exp(-10 * dt);
          }
          this.integrate(p, dt);
          continue;
        }

        if (isUser && (!input || !input.active)) {
          // If user isn't pushing stick: if carrying ball slow to poise; if off-ball, gently assist toward loose/incoming ball within 5m
          if (b.owner === p) {
            p.vx *= Math.exp(-7.5 * dt); p.vy *= Math.exp(-7.5 * dt);
            this.integrate(p, dt);
            continue;
          }
          if (!b.owner && (this.passTarget === p || hyp(b.x - p.x, b.y - p.y) < 5.5)) {
            const tb = this.arrivalPoint();
            const dxb = tb.x - p.x, dyb = tb.y - p.y, db = hyp(dxb, dyb) || 1;
            const sp2 = Math.min(p.baseSpeed * this.staminaMul(p) * 1.05, db * 3.5);
            p.vx += ((dxb / db) * sp2 - p.vx) * Math.min(1, dt * 6.5);
            p.vy += ((dyb / db) * sp2 - p.vy) * Math.min(1, dt * 6.5);
            if (hyp(p.vx, p.vy) > 0.4) p.facing = Math.atan2(p.vy, p.vx);
            else p.facing = Math.atan2(b.y - p.y, b.x - p.x);
            this.integrate(p, dt);
            continue;
          }
        }

        if (b.owner === p) { this.carrierUpdate(p, dt); continue; }

        if (this.passTarget === p && this.passAge < 2.2 && !b.owner) {
          const tb = this.arrivalPoint();
          const dxb = tb.x - p.x, dyb = tb.y - p.y;
          const db = hyp(dxb, dyb) || 1e-6;
          const sp2 = Math.min(p.baseSpeed * this.staminaMul(p) * 1.16, db * 3.6);
          const kb = Math.min(1, dt * 7.2);
          p.vx += ((dxb / db) * sp2 - p.vx) * kb;
          p.vy += ((dyb / db) * sp2 - p.vy) * kb;
          p.facing = db > 1.2 && hyp(p.vx, p.vy) > 0.8 ? Math.atan2(p.vy, p.vx) : Math.atan2(b.y - p.y, b.x - p.x);
          this.integrate(p, dt);
          continue;
        }

        const ai = this.aiTarget(p, possTeam, dt);
        const dx = ai.x - p.x, dy = ai.y - p.y;
        const d = hyp(dx, dy) || 1e-6;
        const want = d < 0.55 ? 0 : Math.min(p.baseSpeed * this.staminaMul(p) * ai.u, d * 3.0);
        const k = Math.min(1, dt * 5.2);
        p.vx += ((dx / d) * want - p.vx) * k;
        p.vy += ((dy / d) * want - p.vy) * k;
        // Players face the ball when holding formation shape, and face run direction when sprinting!
        const curSp = hyp(p.vx, p.vy);
        const wantFacing = curSp > 1.35 ? Math.atan2(p.vy, p.vx) : Math.atan2(b.y - p.y, b.x - p.x);
        const df = normAng(wantFacing - p.facing);
        p.facing = normAng(p.facing + clamp(df, -9.0 * dt, 9.0 * dt));
        this.integrate(p, dt);
      }

      // Physical body-to-body contact & shoulder jostling (strength/build matters!)
      for (let i = 0; i < this.players.length; i++) {
        const a = this.players[i];
        if (a.off) continue;
        for (let j = i + 1; j < this.players.length; j++) {
          const c = this.players[j];
          if (c.off) continue;
          const dx = c.x - a.x, dy = c.y - a.y;
          const d2 = dx * dx + dy * dy;
          const minSep = 0.92;
          if (d2 < minSep * minSep && d2 > 1e-4) {
            const d = Math.sqrt(d2);
            const overlap = minSep - d;
            const nx = dx / d, ny = dy / d;
            const strA = a.powMul * (1 + a.build * 0.08);
            const strC = c.powMul * (1 + c.build * 0.08);
            const tot = strA + strC || 2;
            const shareA = strC / tot, shareC = strA / tot;
            a.x -= nx * overlap * shareA; a.y -= ny * overlap * shareA;
            c.x += nx * overlap * shareC; c.y += ny * overlap * shareC;
            const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
            if (rel > 0) {
              const imp = Math.min(6.5, rel) * 0.48;
              a.vx -= nx * imp * shareA; a.vy -= ny * imp * shareA;
              c.vx += nx * imp * shareC; c.vy += ny * imp * shareC;
              // Heavy shoulder barge can unbalance weaker dribbler
              if (a.team !== c.team && imp > 2.2) {
                if (b.owner === a && strC > strA * 1.06) a.touchHeavy = Math.max(a.touchHeavy, 0.35);
                if (b.owner === c && strA > strC * 1.06) c.touchHeavy = Math.max(c.touchHeavy, 0.35);
              }
            }
          }
        }
      }

      // Dribble ball control & foot touches (no gluing ball out-of-bounds!)
      if (b.owner) {
        const o = b.owner;
        b.lastTouch = o;
        if (o.isGK && o.holdTimer > 0) {
          b.x = o.x + Math.cos(o.facing) * 0.38;
          b.y = o.y + Math.sin(o.facing) * 0.38;
          b.z = 1.08;
          b.vx = o.vx; b.vy = o.vy; b.vz = 0;
        } else {
          const sp = hyp(o.vx, o.vy);
          const run = clamp(sp / 8.2, 0, 1);
          const stride = sp > 1.2 ? Math.max(0, Math.sin(o.runPhase * 1.1)) * 0.22 * run : 0;
          const ahead = (0.46 + run * 0.30 + stride + (o.touchHeavy || 0) * 0.85) / clamp(o.tecMul, 0.82, 1.12);
          const bx = o.x + Math.cos(o.facing) * ahead;
          const by = o.y + Math.sin(o.facing) * ahead;
          const pull = 15 - (o.touchHeavy || 0) * 5;
          b.x += (bx - b.x) * Math.min(1, dt * pull);
          b.y += (by - b.y) * Math.min(1, dt * pull);
          b.z = F.ballR;
          b.vx = o.vx; b.vy = o.vy; b.vz = 0;
          b.spinZ = 0; b.spinTop = 0;
          b.roll += sp * dt * 3.4;
          b.lastTouch = o;
          b.lastTouchHow = 'foot';
        }
      }
    }

    arrivalPoint() {
      const b = this.ball;
      // Predict where ball slows/lands over ~0.38s
      const t = b.z > 0.6 ? clamp((b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 2 * 9.81 * b.z))) / 9.81, 0.2, 1.2) : 0.36;
      return {
        x: clamp(b.x + b.vx * t * 0.86, -F.HL + 0.5, F.HL - 0.5),
        y: clamp(b.y + b.vy * t * 0.86, -F.HW + 0.5, F.HW - 0.5)
      };
    }

    staminaMul(p) { return 0.76 + 0.24 * p.stam; }

    integrate(p, dt) {
      const spd = hyp(p.vx, p.vy);
      if (!p.isGK) {
        p.stam = clamp(p.stam - dt * (spd > 3.2 ? spd * spd * 0.000022 : -0.00040), 0.60, 1);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = clamp(p.x, -F.HL - 3.5, F.HL + 3.5);
      p.y = clamp(p.y, -F.HW - 2.8, F.HW + 2.8);
      if (spd > 0.45) p.runPhase += spd * dt * 1.85;
    }

    // Smooth walking into position during restarts/celebrations (eliminates sliding/teleport bug!)
    relax(p, dt) {
      if (p.off) return;
      const ri = this.restartInfo;
      if (ri && ri.taker === p) {
        const dx = ri.tx - p.x, dy = ri.ty - p.y, d = hyp(dx, dy);
        if (d > 0.08) {
          const sp = Math.min(6.5, d * 5.0);
          p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.runPhase += sp * dt * 2.2;
        } else {
          p.vx = 0; p.vy = 0;
          p.facing = Math.atan2(ri.y - p.y, ri.x - p.x);
        }
        return;
      }
      if (this.state === 'goal') {
        if (p.team === this.goalTeam && !p.isGK) {
          // Scorer and nearby teammates jog toward the corner flag to celebrate!
          const d = this.dir[p.team];
          const cy = (this.goalScorer ? Math.sign(this.goalScorer.y || 1) : 1) * (F.HW - 4);
          const cx = d * (F.HL - 5);
          const tx = p === this.goalScorer ? cx : cx - d * (2 + (p.idx % 4) * 1.6);
          const ty = p === this.goalScorer ? cy : cy - Math.sign(cy) * (1.5 + (p.idx % 3) * 1.8);
          const dx = tx - p.x, dy = ty - p.y, dist = hyp(dx, dy) || 1;
          if (dist > 1.2 && dist < 38) {
            const sp = Math.min(6.4, dist * 2.2);
            p.vx = (dx / dist) * sp; p.vy = (dy / dist) * sp;
            p.facing = Math.atan2(p.vy, p.vx);
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.runPhase += sp * dt * 2.4;
            return;
          }
        }
        p.vx *= 0.85; p.vy *= 0.85;
        return;
      }
      const f = p.walkTarget || this.formationPos(p, this.state === 'kickoff');
      const dx = f.x - p.x, dy = f.y - p.y, d = hyp(dx, dy);
      if (d > 0.35) {
        const sp = Math.min(6.2, d * 2.4);
        p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
        p.facing = Math.atan2(p.vy, p.vx);
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.runPhase += sp * dt * 2.2;
      } else {
        p.vx = 0; p.vy = 0;
        p.facing = Math.atan2(this.ball.y - p.y, this.ball.x - p.x);
      }
    }

    nearestOpponent(p, maxDist) {
      let best = null, bd = maxDist || 1e9;
      for (const q of this.players) {
        if (q.team === p.team || q.off) continue;
        const d = hyp(q.x - p.x, q.y - p.y);
        if (d < bd) { bd = d; best = q; }
      }
      return { p: best, d: bd };
    }

    // ---------------- ball carrier AI ----------------
    carrierUpdate(p, dt) {
      const d = this.dir[p.team];
      const gx = d * F.HL;
      const distGoal = hyp(gx - p.x, p.y);
      const opp = this.nearestOpponent(p, 40);
      const skill = this.difficulty === 'hard' ? 1.0 : this.difficulty === 'easy' ? 0.52 : 0.80;

      p.decide -= dt;
      if (p.decide <= 0 && p.kickCool <= 0) {
        p.decide = rnd(0.16, 0.30);

        const wide = Math.abs(p.y) > 16.5 && (p.x * d) > 24;
        if (wide && Math.random() < 0.56) {
          if (this.cross(p)) return;
        }
        // Realistic AI shot selection: shoots inside 26m, rarely wastes 35m+ punts
        const inRange = distGoal < 27 && Math.abs(p.y) < 21;
        if (inRange) {
          const clear = opp.d > 2.0 || distGoal < 13.5;
          const aim = this.aimGoal(p, clamp(0.28 + distGoal / 45, 0.25, 0.95) * (1.35 - skill * 0.45));
          const pshot = distGoal < 13 ? 0.86 : distGoal < 20 ? 0.54 : 0.24;
          if (clear && Math.random() < pshot) { this.shoot(p, aim, rnd(0.62, 0.88)); return; }
        }
        const pressured = opp.d < 2.3;
        if (pressured && Math.random() < 0.60 + 0.22 * skill) {
          const mate = this.bestPass(p, false);
          if (mate) { this.pass(p, mate, 0.22 - skill * 0.10); return; }
        }
        if (Math.random() < 0.08) {
          const mate = this.bestPass(p, true);
          if (mate) { this.pass(p, mate, 0.22 - skill * 0.10); return; }
        }
        if (Math.random() < 0.16) {
          const mate = this.bestThrough(p);
          if (mate) { this.pass(p, mate, 0.16, true); return; }
        }
      }

      let dx = gx - p.x, dy = -p.y * 0.32;
      const dl = hyp(dx, dy) || 1;
      dx /= dl; dy /= dl;
      if (opp.p && opp.d < 6.5) {
        const ax = p.x - opp.p.x, ay = p.y - opp.p.y;
        const al = hyp(ax, ay) || 1;
        dx += (ax / al) * 0.85; dy += (ay / al) * 0.85;
        const l2 = hyp(dx, dy) || 1; dx /= l2; dy /= l2;
      }
      const tx = clamp(p.x + dx * 8, -F.HL + 1.2, F.HL - 1.2);
      const ty = clamp(p.y + dy * 8, -F.HW + 1.5, F.HW - 1.5);
      const ddx = tx - p.x, ddy = ty - p.y, dd = hyp(ddx, ddy) || 1;
      const want = Math.min(p.baseSpeed * this.staminaMul(p) * 1.12, dd * 3.2);
      const k = Math.min(1, dt * 5.6);
      p.vx += ((ddx / dd) * want - p.vx) * k;
      p.vy += ((ddy / dd) * want - p.vy) * k;
      p.facing = Math.atan2(p.vy, p.vx);
      this.integrate(p, dt);
    }

    aiTarget(p, possTeam, dt) {
      dt = dt || 1 / 60;
      const b = this.ball, d = this.dir[p.team];
      const base = this.formationPos(p, false);
      const defending = possTeam !== -1 && possTeam !== p.team;
      const attack = possTeam === p.team;

      if (this.gkHoldTeam >= 0 && b.owner && b.owner.isGK && b.owner.team === this.gkHoldTeam) {
        const gd = this.dir[this.gkHoldTeam];
        const own = p.team === this.gkHoldTeam;
        const edge = own ? -(F.HL - 24) : -(F.HL - 30);
        return { x: gd * edge + p.fx * 18 * d, y: p.fy * 24, u: own ? 1.05 : 0.95 };
      }

      const isPresser = this.presser[p.team] === p;
      const isSecond = this.presser2[p.team] === p;
      let chaser2 = false;
      if (!b.owner) {
        const ap = this.arrivalPoint();
        let d1 = 1e9, d2 = 1e9, p1 = null, p2 = null;
        for (const q of this.players) {
          if (q.team !== p.team || q.isGK || q.off) continue;
          const dd = hyp(q.x - ap.x, q.y - ap.y);
          if (dd < d1) { d2 = d1; p2 = p1; d1 = dd; p1 = q; }
          else if (dd < d2) { d2 = dd; p2 = q; }
        }
        chaser2 = (p === p1 || p === p2);
      }

      if (defending && b.owner && b.owner.team !== p.team) {
        const o = b.owner;
        const ownGoalX = -this.dir[p.team] * F.HL;
        const dd = hyp(o.x - p.x, o.y - p.y);
        if (isPresser) {
          const ux = ownGoalX - o.x, uy = -o.y * 0.4;
          const ul = hyp(ux, uy) || 1;
          const standoff = 1.35;
          let tx = o.x + (ux / ul) * standoff + o.vx * 0.15;
          let ty = o.y + (uy / ul) * standoff + o.vy * 0.15;
          p.containing = 0.3;
          const desperate = Math.abs(o.x - ownGoalX) < 26 && Math.abs(o.y) < 22;
          const loose = (o.touchHeavy || 0) > 0.25 || hyp(o.vx, o.vy) < 1.6;
          const urge = loose ? 1.7 : desperate ? 0.65 : 0.28;
          if (dd < 1.65 && p.kickCool <= 0 && Math.random() < dt * urge * 3.2) {
            p.tackle = 0.32; p.tackleDone = false; p.kickCool = loose ? 0.5 : 0.95;
          } else if (dd > 2.0 && dd < 3.6 && desperate && p.kickCool <= 0 && Math.random() < dt * 0.45) {
            this.triggerSlide(p, o.x + o.vx * 0.18, o.y + o.vy * 0.18);
          }
          return { x: tx, y: ty, u: dd > 2.2 ? 1.14 : 1.0 };
        }
        if (isSecond && dd < 22) {
          const ux = o.x - p.x, uy = o.y - p.y, ul = hyp(ux, uy) || 1;
          return { x: o.x - (ux / ul) * 2.2 + o.vx * 0.14, y: o.y - (uy / ul) * 2.2 + o.vy * 0.14, u: 1.02 };
        }
      }
      if (!b.owner && (isPresser || chaser2)) {
        const ap = this.arrivalPoint();
        return { x: ap.x, y: ap.y, u: isPresser ? 1.15 : 1.02 };
      }

      let tx = base.x, ty = base.y;
      const ballAdv = (b.x * d) / F.HL;

      if (attack) {
        tx = base.x * 0.58 + b.x * 0.42 + d * 8;
        ty = base.y * 0.74 + b.y * 0.26;
        if (p.role === 'ST' || p.role === 'LW' || p.role === 'RW') {
          const baseTx = b.x * 0.45 + d * (p.role === 'ST' ? 25 : 21);
          const baseTy = p.fy * 22 + b.y * 0.12;
          const runTx = d * 41;
          const runTy = p.fy * (p.role === 'ST' ? 11 : 22) + b.y * 0.1;
          // Baseline #1: Smooth continuous transition between support role and run behind defense (zero 9.6m threshold jump!)
          const uAdv = clamp((ballAdv - 0.14) / 0.28, 0, 1);
          const blend = uAdv * uAdv * (3 - 2 * uAdv);
          tx = baseTx + (runTx - baseTx) * blend;
          ty = baseTy + (runTy - baseTy) * blend;
          const line = this.offsideLine(p.team);
          if (tx * d > line - 0.7) tx = d * (line - 0.7);
        } else if (p.role === 'LM' || p.role === 'RM') {
          tx = b.x * 0.55 + d * 12; ty = p.fy * 26;
        } else if (p.role === 'AM') {
          tx = b.x * 0.55 + d * 15; ty = b.y * 0.35;
        } else if (p.role === 'CM' || p.role === 'DM') {
          tx = b.x * 0.58 + d * (p.role === 'DM' ? -3 : 5);
          ty = p.fy * 16 + b.y * 0.28;
        }
      } else if (defending) {
        tx = base.x * 0.52 + b.x * 0.48 - d * 4;
        ty = base.y * 0.58 + b.y * 0.42;
        if (p.role === 'CB' || p.role === 'LB' || p.role === 'RB') {
          let mark = null, md = 1e9;
          for (const q of this.players) {
            if (q.team === p.team || q.isGK || q.off) continue;
            const dd = hyp(q.x - p.x, q.y - p.y);
            if (dd < md) { md = dd; mark = q; }
          }
          if (mark && md < 16) { tx = mark.x - d * 1.7; ty = mark.y; }
        }
      }

      tx = clamp(tx, -F.HL + 1.2, F.HL - 1.2);
      ty = clamp(ty, -F.HW + 1.2, F.HW - 1.2);
      return { x: tx, y: ty, u: 1.0 };
    }

    // Law 11: Second-last opponent line INCLUDING the goalkeeper (handles rushing GK!)
    offsideLine(team) {
      const d = this.dir[team];
      const xs = [];
      for (const q of this.players) {
        if (q.team === team || q.off) continue;
        xs.push(q.x * d);
      }
      if (!xs.length) return F.HL;
      xs.sort((a, b) => b - a); // deepest defender first (closest to goal line +HL)
      return xs.length > 1 ? xs[1] : xs[0];
    }

    aimGoal(p, spread) {
      const d = this.dir[p.team];
      const gx = d * (F.HL + 0.5);
      const gk = this.players.find(q => q.team !== p.team && q.isGK && !q.off);
      let ty = gk ? (gk.y >= 0 ? -2.25 : 2.25) : rnd(-2.2, 2.2);
      ty += (Math.random() - 0.5) * 2 * spread * 5.2 / clamp(p.tecMul, 0.8, 1.15);
      return { x: gx, y: clamp(ty, -5.2, 5.2) };
    }

    bestPass(p, longBall) {
      const d = this.dir[p.team];
      let best = null, bs = -1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        const dx = q.x - p.x, dy = q.y - p.y;
        const dist = hyp(dx, dy);
        if (dist < 4 || dist > (longBall ? 58 : 38)) continue;
        if (!this.noOffside && this.offsideCheck(p, q)) continue;
        const fwd = (dx * d) / (dist || 1);
        let op = 1e9, lane = 1e9;
        for (const o of this.players) {
          if (o.team === p.team || o.off) continue;
          op = Math.min(op, hyp(o.x - q.x, o.y - q.y));
          const t = clamp(((o.x - p.x) * dx + (o.y - p.y) * dy) / (dist * dist), 0.08, 0.92);
          lane = Math.min(lane, hyp(p.x + dx * t - o.x, p.y + dy * t - o.y));
        }
        const s = fwd * 2.8 + Math.min(op, 12) * 0.36 + Math.min(lane, 9) * 0.48 - dist * 0.025;
        if (s > bs) { bs = s; best = q; }
      }
      return best;
    }

    bestThrough(p) {
      const d = this.dir[p.team];
      let best = null, bs = -1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        if (!this.noOffside && this.offsideCheck(p, q)) continue;
        const ahead = (q.x - p.x) * d;
        if (ahead < 6) continue;
        const space = F.HL - q.x * d;
        if (space < 11) continue;
        let op = 1e9;
        for (const o of this.players) {
          if (o.team === p.team || o.off) continue;
          op = Math.min(op, hyp(o.x - (q.x + d * 7), o.y - q.y));
        }
        const s = Math.min(op, 14) + ahead * 0.22;
        if (s > bs) { bs = s; best = q; }
      }
      return best;
    }

    // Schedule a kick with windup, optional Magnus spin & offside snapshot at contact!
    kick(p, vx, vy, vz, opts) {
      opts = opts || {};
      p.kickAnim = opts.kind === 'shot' ? 0.38 : 0.32;
      p.kickKind = opts.kind || 'pass';
      p.kickCool = opts.cool == null ? 0.28 : opts.cool;
      this.pending = {
        p: p, t: opts.delay == null ? 0.08 : opts.delay,
        vx, vy, vz,
        spinZ: opts.spinZ || 0,
        spinTop: opts.spinTop || 0,
        z: opts.z == null ? F.ballR : opts.z,
        keepBallPos: !!opts.keepBallPos,
        noOffside: !!this.noOffside,
        lastPasser: opts.lastPasser || null,
        passTarget: opts.passTarget || null,
        backpassTeam: opts.backpassTeam != null ? opts.backpassTeam : null
      };
      this.noOffside = false;
      this.saveDecided = false;
      this.lastKick = { vx, vy, vz, kind: opts.kind || 'pass', target: opts.passTarget || null, from: p };
    }

    processKick(dt) {
      const pk = this.pending;
      if (!pk) return;
      pk.t -= dt;
      if (pk.t > 0) return;
      this.pending = null;
      const p = pk.p, b = this.ball;
      if (this.state !== 'play' || p.stun > 0 || p.fall > 0) return;
      b.owner = null;
      if (!pk.keepBallPos) {
        b.x = p.x + Math.cos(p.facing) * 0.50;
        b.y = p.y + Math.sin(p.facing) * 0.50;
      }
      if (p.kickKind === 'throw') {
        b.y = clamp(b.y, -F.HW + 0.35, F.HW - 0.35);
        b.x = clamp(b.x, -F.HL + 0.35, F.HL - 0.35);
      }
      b.z = pk.z;
      b.vx = pk.vx; b.vy = pk.vy; b.vz = pk.vz;
      b.spinZ = pk.spinZ || 0;
      b.spinTop = pk.spinTop || 0;
      b.lastTouch = p;
      b.lastTouchHow = p.kickKind === 'throw' ? 'hand' : p.kickKind === 'header' ? 'head' : 'foot';
      this.looseCooldown = 0.04;
      this.lastPasser = pk.lastPasser;
      this.passTarget = pk.passTarget;
      this.passAge = 0;
      this.intentionalBackpass = pk.backpassTeam;
      // Law 11 (#14): Compute offside at the EXACT moment of kick contact!
      const prevNoOff = this.noOffside;
      this.noOffside = pk.noOffside;
      this.offsideFlag = (!pk.noOffside && pk.passTarget) ? this.offsideCheck(p, pk.passTarget) : null;
      this.offsideTeamList = pk.noOffside ? null : this.snapshotOffsidePlayers(p);
      this.noOffside = prevNoOff;
    }

    // Law 11: Offside check (opponent half + ahead of ball + beyond 2nd-last opponent including GK)
    offsideCheck(from, to) {
      if (!from || !to || from.team !== to.team) return null;
      const d = this.dir[from.team];
      const ballLine = (this.ball.owner === from ? from.x : this.ball.x) * d;
      const toLine = to.x * d;
      if (toLine <= 0.15) return null;            // Own half: never offside
      if (toLine <= ballLine + 0.18) return null; // Behind or level with ball: never offside
      const line = this.offsideLine(from.team);
      if (toLine > line + 0.22) return { team: from.team, player: to, x: to.x, y: to.y };
      return null;
    }

    snapshotOffsidePlayers(from) {
      if (this.noOffside) return null;
      const list = [];
      for (const q of this.players) {
        if (q.team !== from.team || q === from || q.off) continue;
        const f = this.offsideCheck(from, q);
        if (f) list.push(f);
      }
      return list.length ? list : null;
    }

    // Accurate iterative pass physics solving grass/air drag so passes arrive cleanly on target!
    computePassSpeed(dist, w, lofted) {
      const base = lofted ? (8.0 + dist * 0.36) : (4.8 + dist * 0.56);
      return clamp(base * (0.86 + 0.28 * w), 7.0, 24.5);
    }

    pass(from, to, err, through, weight, forceLoft) {
      const w = clamp(weight == null ? 0.70 : weight, 0.25, 1);
      const dirT = this.dir[from.team];
      let tx = to.x, ty = to.y, speed = 13;
      const rawDist = hyp(to.x - from.x, to.y - from.y);
      const lofted = !!forceLoft; // #5: Ground passes stay strictly on the ground at ANY distance!
      for (let k = 0; k < 3; k++) {
        const dd = hyp(tx - from.x, ty - from.y) || 1;
        speed = this.computePassSpeed(dd, w, lofted);
        const flight = dd / Math.max(6, speed * 0.84);
        tx = clamp(to.x + to.vx * flight + (through ? dirT * (5.5 + w * 4.0) : 0), -F.HL + 1.2, F.HL - 1.2);
        ty = clamp(to.y + to.vy * flight, -F.HW + 1.2, F.HW - 1.2);
      }
      const dx = tx - from.x, dy = ty - from.y;
      const e = (err == null ? 0.08 : err) * this.fac[from.team].tec / clamp(from.tecMul, 0.75, 1.15);
      const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * e * 0.42;
      from.facing = Math.atan2(dy, dx);
      this.passesAttempted[from.team]++;
      const isBackpass = !from.isGK && to.isGK;
      this.kick(from, Math.cos(ang) * speed, Math.sin(ang) * speed, lofted ? clamp(rawDist * 0.13, 3.2, 6.2) : 0, {
        kind: lofted ? 'cross' : 'pass',
        delay: 0.015,
        z: F.ballR,
        lastPasser: from,
        passTarget: to,
        backpassTeam: isBackpass ? from.team : null
      });
    }

    passInto(p, tx, ty, weight, through, loft) {
      tx = clamp(tx, -F.HL + 1.0, F.HL - 1.0);
      ty = clamp(ty, -F.HW + 1.0, F.HW - 1.0);
      const dx = tx - p.x, dy = ty - p.y;
      const dist = hyp(dx, dy) || 1;
      const w = clamp(weight == null ? 0.7 : weight, 0.25, 1);
      const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.04;
      const speed = this.computePassSpeed(dist, w, !!loft);
      p.facing = ang;
      let runner = null, rd = 1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        const dd = hyp(q.x - tx, q.y - ty);
        if (dd < rd) { rd = dd; runner = q; }
      }
      this.passesAttempted[p.team]++;
      const aimedBack = (tx - p.x) * this.dir[p.team] < -4.0;
      this.kick(p, Math.cos(ang) * speed, Math.sin(ang) * speed, loft ? clamp(dist * 0.24, 4.5, 8.5) : 0, {
        kind: loft ? 'cross' : 'pass',
        delay: 0.015,
        z: F.ballR,
        lastPasser: p,
        passTarget: runner,
        backpassTeam: (!p.isGK && !loft && (aimedBack || (runner && runner.isGK))) ? p.team : null
      });
    }

    cross(p, aimX, aimY, power) {
      const d = this.dir[p.team];
      const w = clamp(power == null ? 0.72 : power, 0.3, 1);
      let target = null, best = -1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        if (!this.noOffside && this.offsideCheck(p, q)) continue;
        const ahead = (q.x - p.x) * d;
        if (ahead < -4 && Math.abs(p.x * d) < 32) continue;
        let op = 1e9;
        for (const o of this.players) if (o.team !== p.team && !o.off) op = Math.min(op, hyp(o.x - q.x, o.y - q.y));
        let sc = (q.role === 'ST' ? 7 : 2) + Math.min(op, 10) * 0.6 + (q.x * d) * 0.14 - Math.abs(q.y) * 0.08;
        if (aimX != null && aimY != null) {
          const dx = q.x - p.x, dy = q.y - p.y, dd = hyp(dx, dy) || 1;
          sc += ((dx * aimX + dy * aimY) / dd) * 5.0;
        }
        if (sc > best) { best = sc; target = q; }
      }
      if (!target) return false;
      const tx = clamp(target.x + target.vx * 0.65 + d * 2.4, -F.HL + 2.0, F.HL - 2.0);
      const ty = clamp(target.y + target.vy * 0.55, -F.HW + 2.0, F.HW - 2.0);
      const dx = tx - p.x, dy = ty - p.y, dist = hyp(dx, dy) || 1;
      const ang = Math.atan2(dy, dx) + rnd(-0.05, 0.05);
      const pw = clamp(12.5 + dist * 0.34 + w * 3.0, 13.5, 23.5);
      const vz = clamp(5.2 + dist * 0.12, 5.4, 8.8); // Ideal height ~1.7-2.2m in the box for headers!
      const curl = -Math.sign(p.y || 1) * d * 3.6;
      p.facing = ang;
      this.passesAttempted[p.team]++;
      this.kick(p, Math.cos(ang) * pw, Math.sin(ang) * pw, vz, {
        kind: 'cross', z: 0.25, cool: 0.45, spinZ: curl,
        lastPasser: p, passTarget: target,
        offside: this.noOffside ? null : this.offsideCheck(p, target),
        offsideTeamList: this.snapshotOffsidePlayers(p)
      });
      this.pushEvent('CROSS  ' + this.teams[p.team].abbr, 'info');
      return true;
    }

    // Realistic distance-dependent & player-power-dependent Shooting Physics!
    // Close range (8-18m): crisp, accurate, beats keeper into corners.
    // Medium range (20-28m): requires power & space; powerful strikers (Batistuta, R. Carlos) can rifle it.
    // Long range (35-60m+): air drag + quadratic speed decay saps ball speed and increases dispersion — impossible to score easily from goal-to-goal!
    shoot(p, aim, pw, targetZ, curlSpin, dipSpin) {
      const w = clamp(pw == null ? 0.76 : pw, 0.22, 1);
      const nearOpp = this.nearestOpponent(p, 3.2).d;
      const press = clamp((2.8 - nearOpp) / 2.8, 0, 1);
      const dx0 = aim.x - p.x, dy0 = aim.y - p.y;
      const dist = hyp(dx0, dy0) || 1;

      // Range dispersion & pressure scuff
      const rangePen = dist > 26 ? (dist - 26) * 0.095 : 0;
      const spread = (press * 1.15 + rangePen) / clamp(p.tecMul, 0.78, 1.15);
      const finalAimY = aim.y + (Math.random() - 0.5) * 2 * spread;

      const dx = aim.x - p.x, dy = finalAimY - p.y;
      const ang = Math.atan2(dy, dx);
      p.facing = ang;

      // Strike initial speed: 18..33 m/s scaled by individual player powMul * team pow, minus pressure
      // Note: quadratic aerodynamic drag in updateBall naturally decelerates a 31 m/s ball down to ~13 m/s over 55m!
      const rawPow = (17.5 + w * 13.5) * p.powMul * this.fac[p.team].pow * (1 - 0.13 * press);
      const speed = clamp(rawPow, 16.5, 33.5);

      let vz;
      if (targetZ == null) {
        vz = clamp(dist * 0.085 + w * 1.8, 1.0, 5.2);
      } else {
        // Account for air drag slowing horizontal flight over long distances
        const effSpeed = speed * Math.exp(-0.0055 * dist);
        const flight = clamp(dist / Math.max(10, effSpeed), 0.16, 2.6);
        vz = (targetZ - F.ballR) / flight + 0.5 * 9.81 * flight * (dist > 34 ? 0.82 : 1.0);
      }
      if (w > 0.92 && press > 0.3) vz += rnd(0.4, 1.4); // Over-hit under pressure can rise over the bar

      const autoCurl = curlSpin != null ? curlSpin : clamp(-dy * 0.28, -3.8, 3.8);
      const topSpin = dipSpin != null ? dipSpin : (w > 0.72 ? 1.6 : 0.4);

      this.kick(p, Math.cos(ang) * speed, Math.sin(ang) * speed, clamp(vz, 0.2, 9.2), {
        kind: 'shot', z: 0.22, cool: 0.45,
        spinZ: autoCurl, spinTop: topSpin,
        offsideTeamList: this.snapshotOffsidePlayers(p) // Law 11: rebound offside check!
      });
      this.lastShotRange = dist;
      this.shots[p.team]++;
      this.lastShotClock[p.team] = this.clock;
      if (Math.abs(finalAimY) < F.goalHalf + 0.2) this.onTarget[p.team]++;
      this.pushEvent('SHOT  ' + this.teams[p.team].abbr, 'shot');
    }

    // ---------------- Goalkeeper AI, Realistic Saves, Distribution & Law 12 Rules ----------------
    updateGK(p, dt) {
      const b = this.ball, d = this.dir[p.team];
      const gx = -d * F.HL;

      if (b.owner === p) {
        // If GK received the ball on his feet (e.g. deliberate backpass — Law 12!), he MUST play with his feet, not hold for 6s!
        if (p.feetOnly) {
          p.holdTimer += dt;
          if (p.holdTimer > 0.32) {
            p.feetOnly = false; p.holdTimer = 0;
            const mate = this.bestPass(p, true);
            if (mate) this.pass(p, mate, 0.12, false, 0.85);
            else this.passInto(p, p.x + d * 36, rnd(-14, 14), 0.9, false, true);
            p.kickCool = 0.65;
          }
          return;
        }

        // Keeper holding ball in hands (Law 12: max 6 seconds!)
        p.holdTimer += dt;
        this.gkHoldTeam = p.team;
        p.vx *= 0.88; p.vy *= 0.88;
        const tx = gx + d * 5.5;
        p.x += (tx - p.x) * Math.min(1, dt * 2.4);
        p.facing = d > 0 ? 0 : Math.PI;

        // Current IFAB Law 12 (#18): 8-second GK hold violation -> Corner Kick to opponents!
        if (p.holdTimer > 8.0) {
          b.owner = null; p.holdTimer = 0; p.holdBall = 0; this.gkHoldTeam = -1;
          const opp = 1 - p.team;
          this.corners[opp]++;
          this.setRestart('corner', opp, Math.sign(gx) * (F.HL - 0.55), p.y >= 0 ? F.HW - 0.55 : -F.HW + 0.55, false);
          this.pushEvent('GK 8s VIOLATION (CORNER)', 'restart');
          return;
        }

        // Logical distribution: roll/throw accurately on the ground to an open defender, or target a midfielder/striker!
        if (p.holdTimer > (p.holdBall || 1.15)) {
          let shortMate = null, bestSc = -1e9;
          for (const q of this.players) {
            if (q.team !== p.team || q === p || q.off) continue;
            const dist = hyp(q.x - p.x, q.y - p.y);
            if (dist < 8 || dist > 32) continue;
            const oppD = this.nearestOpponent(q, 12).d;
            const sc = Math.min(oppD, 12) * 1.4 - Math.abs(dist - 19) * 0.15;
            if (oppD > 4.2 && sc > bestSc) { bestSc = sc; shortMate = q; }
          }
          if (shortMate && Math.random() < 0.80) {
            // Crisp ground roll / overarm throw straight to open teammate's feet!
            p.throwAnim = 0.45;
            this.pass(p, shortMate, 0.03, false, 0.68);
          } else {
            const longMate = this.bestPass(p, true);
            if (longMate) {
              const dx = longMate.x - p.x, dy = longMate.y - p.y, dist = hyp(dx, dy) || 1;
              const ang = Math.atan2(dy, dx) + rnd(-0.04, 0.04);
              const sp = clamp(16 + dist * 0.22, 18, 26);
              p.facing = ang;
              this.kick(p, Math.cos(ang) * sp, Math.sin(ang) * sp, 6.2, {
                kind: 'cross', z: 0.6, cool: 0.75, lastPasser: p, passTarget: longMate
              });
            } else {
              b.owner = null;
              b.x = p.x + d * 0.6; b.y = p.y; b.z = 0.6;
              b.vx = d * 24; b.vy = rnd(-4, 4); b.vz = 6.4;
              b.lastTouch = p; b.lastTouchHow = 'foot';
            }
          }
          p.holdTimer = 0; p.holdBall = 0; p.kickCool = 0.7;
          this.gkHoldTeam = -1;
        }
        return;
      }

      // Check whether GK is inside his own penalty area (Law 12: hands ONLY inside own penalty box!)
      const inOwnBox = Math.abs(p.x - gx) < F.penDepth - 0.3 && Math.abs(p.y) < F.penHalf - 0.3;
      const isBackpassToMe = this.intentionalBackpass === p.team && b.lastTouch && b.lastTouch.team === p.team && !b.lastTouch.isGK && b.lastTouchHow === 'foot';

      // Smother loose or slow ball inside the box
      const bsp = hyp(b.vx, b.vy);
      const smotherOk = (!this.saveDecided || p.saveWillStop !== false) && bsp < 12.5;
      if (p.kickCool <= 0 && b.z < 2.25 && smotherOk && (!b.owner || b.owner.team !== p.team)) {
        const d0 = hyp(b.x - p.x, b.y - p.y);
        if (d0 < (inOwnBox ? 1.75 : 1.15)) {
          // Law 11: Check rebound offside if attacker was close
          b.owner = p; b.vx = 0; b.vy = 0; b.vz = 0;
          b.lastTouch = p;
          p.kickCool = 0.9; p.holdTimer = 0;
          if (!inOwnBox || isBackpassToMe) {
            // Law 12: Deliberate backpass or outside box -> GK controls with FEET and clears!
            p.feetOnly = true;
            b.z = F.ballR; b.lastTouchHow = 'foot';
            this.intentionalBackpass = null;
          } else {
            p.feetOnly = false;
            b.z = 1.05; b.lastTouchHow = 'hand';
            p.holdBall = 1.1 + Math.random() * 0.5;
            this.gkHoldTeam = p.team;
            if (bsp > 6.5) {
              this.saves[p.team]++;
              this.pushEvent('CATCH  ' + this.teams[p.team].abbr, 'catch');
            }
          }
          this.lastPasser = null;
          return;
        }
      }

      // Positioning on angle bisector between ball and goal centre
      let tx, ty;
      const distGoal = hyp(b.x - gx, b.y);
      const carrier = b.owner;
      const oneOnOne = carrier && carrier.team !== p.team && distGoal < 16.5 && Math.abs(carrier.y) < 14;
      if (oneOnOne) {
        // Narrow the shooting angle aggressively in a 1v1!
        tx = gx + (carrier.x - gx) * 0.36;
        ty = clamp(carrier.y * 0.82, -F.areaHalf, F.areaHalf);
      } else if (distGoal > 36) {
        tx = gx + d * 1.4; ty = clamp(b.y * 0.22, -2.0, 2.0);
      } else if (distGoal > 20) {
        tx = gx + d * 2.3; ty = clamp(b.y * 0.48, -2.9, 2.9);
      } else {
        const depth = clamp(1.3 + (20 - distGoal) * 0.14, 1.3, 3.3);
        tx = gx + d * depth;
        ty = clamp(b.y * 0.72, -3.2, 3.2);
      }
      const dx = tx - p.x, dy = ty - p.y, dd = hyp(dx, dy) || 1;
      const sp = Math.min(8.5 * p.gkMul, dd * 4.5);
      p.vx += ((dx / dd) * sp - p.vx) * Math.min(1, dt * 9.5);
      p.vy += ((dy / dd) * sp - p.vy) * Math.min(1, dt * 9.5);
      p.facing = Math.atan2(b.y - p.y, b.x - p.x);
      this.integrate(p, dt);
      p.x = clamp(p.x, Math.min(gx - 0.3, gx + d * 14.5), Math.max(gx + 0.3, gx + d * 14.5));
      p.y = clamp(p.y, -F.penHalf + 1, F.penHalf - 1);

      // ---- Realistic Shot-Stopping & Dive Physics ----
      if (!b.owner && b.z < 3.4 && p.kickCool <= 0 && inOwnBox) {
        const shotSp = hyp(b.vx, b.vy);
        const towardGoal = b.vx * d < -4.5; // moving toward GK's goal line gx = -d*HL
        if (towardGoal && shotSp > 8.0) {
          if (!this.saveDecided) {
            const tg = (gx - b.x) / b.vx;
            if (tg > 0.02 && tg < 2.2) {
              // Account for drag + Magnus spinZ over flight time tg
              const yc = b.y + b.vy * tg * 0.92 + 0.5 * (b.spinZ || 0) * 1.4 * tg * tg;
              const zc = b.z + b.vz * tg - 0.5 * (9.81 + (b.spinTop || 0) * 1.5) * tg * tg;
              if (Math.abs(yc) < F.goalHalf + 1.1 && zc < F.goalH + 0.65 && zc > -0.5) {
                const react = clamp(0.20 - (p.gkStat - 75) * 0.0022, 0.12, 0.26);
                const diveTime = Math.max(0.02, tg - react);
                const high = zc > 1.35;
                const reach = (1.72 + diveTime * 3.95) * p.gkMul * (high ? 0.88 : 1.0);
                const need = Math.abs(yc - p.y);
                const ratio = need / Math.max(0.35, reach);
                const slowBonus = shotSp < 15.5 ? 0.20 : shotSp > 25 ? -0.14 : 0;
                const prob = clamp((ratio < 0.55 ? 0.94 : ratio < 0.88 ? 0.78 : ratio < 1.08 ? 0.34 : 0.05) + slowBonus, 0.03, 0.98);
                p.saveWillStop = Math.random() < prob;
                const visSide = (yc >= p.y ? 1 : -1) * (-d);
                p.divePlan = { y: clamp(yc, -F.goalHalf - 0.2, F.goalHalf + 0.2), z: zc, side: visSide, high };
                if (tg < 0.62 && need > 0.65) {
                  p.dive = 0.55; p.diveSide = visSide; p.diveHigh = high;
                }
                this.saveDecided = true;
              }
            }
          }
          if (p.divePlan && p.dive > 0) {
            const dd2 = p.divePlan.y - p.y;
            if (Math.abs(dd2) > 0.25) {
              p.vy += (Math.sign(dd2) * 6.8 * p.gkMul - p.vy) * Math.min(1, dt * 15);
            } else {
              p.vy *= 0.6;
            }
            p.vx *= 0.90;
          }
          const toLine = (gx - b.x) / b.vx;
          const dist = hyp(b.x - p.x, b.y - p.y);
          const inSweep = (toLine > -0.025 && toLine < 0.065 && Math.abs(b.y - p.y) < 2.55) || (dist < 1.05 && b.z < 2.5);
          if (inSweep && p.saveWillStop) {
            this.saves[p.team]++;
            const canCatch = !isBackpassToMe && shotSp < 19.5 && Math.abs(b.y - p.y) < 1.25 && Math.random() < 0.68;
            if (canCatch) {
              b.owner = p; b.vx = 0; b.vy = 0; b.vz = 0; b.z = 1.05;
              b.lastTouch = p; b.lastTouchHow = 'hand';
              p.kickCool = 1.1; p.holdTimer = 0; p.feetOnly = false;
              p.holdBall = 1.1 + Math.random() * 0.5;
              this.gkHoldTeam = p.team;
              this.lastPasser = null;
              this.pushEvent('SAVE  ' + this.teams[p.team].abbr, 'save');
            } else {
              // Realistic parry/tip: tip stinging corners behind for a corner kick, or punch wide to touchline!
              const outY = Math.sign(b.y || p.diveSide || 1);
              const tipBehind = Math.abs(b.y) > 2.2 && shotSp > 21 && Math.random() < 0.48;
              if (tipBehind) {
                b.vx = -d * 5.5; // tips past post over byline -> Corner Kick!
                b.vy = outY * (7.5 + Math.random() * 3.5);
                b.vz = Math.max(2.2, b.vz * 0.5);
              } else {
                b.vx = d * (5.5 + shotSp * 0.26);
                b.vy = outY * (6.0 + shotSp * 0.34);
                b.vz = clamp(b.vz * 0.38 + 1.4, 0.8, 4.5);
              }
              b.x = gx + d * 0.65;
              b.spinZ = 0;
              b.lastTouch = p; b.lastTouchHow = 'hand';
              p.dive = 0.58; p.kickCool = 0.85;
              this.lastPasser = null;
              this.pushEvent(shotSp > 22 ? ('PUNCH  ' + this.teams[p.team].abbr) : ('SAVE  ' + this.teams[p.team].abbr), shotSp > 22 ? 'punch' : 'save');
            }
          }
        }
      }
    }

    // ---------------- Ball Physics, Post Collisions, Aerial Headers, Reception & Tackles ----------------
    updateBall(dt) {
      const b = this.ball;
      if (b.owner) return;

      const prevX = b.x, prevY = b.y, prevZ = b.z;
      const spHoriz = hyp(b.vx, b.vy);
      const sp3d = Math.hypot(b.vx, b.vy, b.vz);

      // Aerodynamic Magnus Force (side curve spinZ + dipping topSpin) & realistic quadratic air drag!
      if (b.z > F.ballR + 0.02 && spHoriz > 1.5) {
        const nx = -b.vy / spHoriz, ny = b.vx / spHoriz;
        const magnus = (b.spinZ || 0) * 0.16 * spHoriz;
        b.vx += nx * magnus * dt;
        b.vy += ny * magnus * dt;
        b.vz -= (b.spinTop || 0) * 0.12 * spHoriz * dt;
        b.spinZ *= Math.exp(-0.55 * dt);
        b.spinTop *= Math.exp(-0.55 * dt);
      }

      b.x += b.vx * dt; b.y += b.vy * dt;
      if (prevZ > F.ballR + 0.001 || b.vz > 0) {
        b.vz -= 9.81 * dt;
        b.z += b.vz * dt;
        if (b.z <= F.ballR) {
          b.z = F.ballR;
          const wet = STADIUMS[this.stadium] && STADIUMS[this.stadium].weather === 'rain';
          if (b.vz < -1.0) {
            b.vz = -b.vz * (wet ? 0.46 : 0.56);
            b.vx *= wet ? 0.90 : 0.85;
            b.vy *= wet ? 0.90 : 0.85;
          } else {
            b.vz = 0;
          }
        }
      } else {
        b.z = F.ballR; b.vz = 0;
      }

      const rolling = b.z <= F.ballR + 0.015;
      const wet = STADIUMS[this.stadium] && STADIUMS[this.stadium].weather === 'rain';
      if (rolling) {
        const f = Math.exp(-(wet ? 0.28 : 0.36) * dt);
        b.vx *= f; b.vy *= f;
        const s2 = hyp(b.vx, b.vy);
        if (s2 > 0) { const nf = Math.max(0, s2 - (wet ? 0.34 : 0.46) * dt) / s2; b.vx *= nf; b.vy *= nf; }
      } else {
        // Quadratic + linear air drag: high-velocity shots lose pace realistically over 35-55m!
        const drag = 0.055 + 0.0095 * sp3d;
        const f = Math.exp(-drag * dt);
        b.vx *= f; b.vy *= f; b.vz *= Math.exp(-0.04 * dt);
      }
      if (hyp(b.vx, b.vy) < 0.18 && rolling) { b.vx = 0; b.vy = 0; }
      b.roll += hyp(b.vx, b.vy) * dt * 2.5;

      // Law 1: 3D Goalpost & Crossbar Cylindrical Collisions!
      this.checkGoalFrameCollision(prevX, prevY, prevZ);

      if (this.looseCooldown > 0) this.looseCooldown -= dt;
      if (this.touchBlockT > 0) this.touchBlockT -= dt;
      if (this.advCooldown > 0) this.advCooldown -= dt;

      // ---- Aerial Duels & Headers (b.z in 1.28m .. 2.75m) ----
      if (b.z >= 1.28 && b.z <= 2.75 && this.looseCooldown <= 0 && this.aerialCool <= 0) {
        const contenders = [];
        for (const p of this.players) {
          if (p.off || p.stun > 0 || p.fall > 0 || p.kickCool > 0) continue;
          if (p === b.lastTouch && this.passAge < 0.35) continue;
          const d = hyp(p.x - b.x, p.y - b.y);
          const maxJumpZ = (p.height / 100) + 0.72;
          if (d < 1.55 && b.z <= maxJumpZ) contenders.push({ p, d });
        }
        if (contenders.length) {
          // Score aerial duel by height, jump timing/distance, strength, and role
          contenders.sort((a, c) => {
            const sa = (a.p.height - 175) * 0.04 + a.p.powMul * 0.8 - a.d * 0.7 + rnd(-0.25, 0.25);
            const sc = (c.p.height - 175) * 0.04 + c.p.powMul * 0.8 - c.d * 0.7 + rnd(-0.25, 0.25);
            return sc - sa;
          });
          // Trigger jump pose on all contenders in the duel!
          for (const ct of contenders) ct.p.jumpAnim = 0.52;
          const win = contenders[0].p;
          if (this.checkOffsideInterference(win)) return;

          win.headerAnim = 0.42;
          win.kickCool = 0.45;
          this.aerialCool = 0.28;
          this.looseCooldown = 0.10;
          if (this.lastPasser && this.lastPasser.team === win.team) this.passesCompleted[win.team]++;
          this.restartUntouched = null;
          this.intentionalBackpass = null; // Law 12: Headed pass back to GK is LEGAL to catch!

          const dT = this.dir[win.team];
          const gx = dT * F.HL;
          const distOppGoal = hyp(gx - win.x, win.y);
          if (distOppGoal < 19.5 && Math.abs(win.y) < 16) {
            // Attacking Header on Goal!
            const aimY = clamp((Math.random() - 0.5) * 5.8, -3.4, 3.4);
            const ang = Math.atan2(aimY - win.y, gx - win.x);
            const hSp = clamp(14.5 + win.powMul * 4.8, 15, 22);
            win.facing = ang;
            b.x = win.x + Math.cos(ang) * 0.35; b.y = win.y + Math.sin(ang) * 0.35;
            b.vx = Math.cos(ang) * hSp; b.vy = Math.sin(ang) * hSp;
            b.vz = clamp(-1.8 + rnd(-1.2, 1.4), -3.5, 1.2); // Downward bullet header!
            b.spinZ = 0; b.lastTouch = win; b.lastTouchHow = 'head';
            this.saveDecided = false;
            this.shots[win.team]++;
            if (Math.abs(aimY) < F.goalHalf) this.onTarget[win.team]++;
            this.pushEvent('HEADER  ' + this.teams[win.team].abbr, 'shot');
            return;
          } else {
            // Headed flick-on / defensive headed clearance!
            const mate = this.bestPass(win, false);
            const ang = mate ? Math.atan2(mate.y - win.y, mate.x - win.x) : (dT > 0 ? rnd(-0.4, 0.4) : Math.PI + rnd(-0.4, 0.4));
            const hSp = mate ? clamp(hyp(mate.x - win.x, mate.y - win.y) * 0.62 + 5, 9, 16) : 14.5;
            win.facing = ang;
            b.vx = Math.cos(ang) * hSp; b.vy = Math.sin(ang) * hSp; b.vz = 2.6;
            b.lastTouch = win; b.lastTouchHow = 'head';
            this.lastPasser = win; this.passTarget = mate || null; this.passAge = 0;
            if (mate && mate.team === this.userTeam) this.controlled = mate.idx;
            return;
          }
        }
      }

      // ---- Ground / Chest Ball Pickup & First Touch ----
      if (b.z < 1.95 && this.looseCooldown <= 0) {
        let best = null, bd = 1e9;
        const bspeed = hyp(b.vx, b.vy);
        for (const p of this.players) {
          if (p.off || p.stun > 0 || p.fall > 0) continue;
          if (p.isGK && bspeed > 13.5) continue;
          const d = hyp(p.x - b.x, p.y - b.y);
          let reach = p.isGK ? 2.0 : 1.32;
          if (this.passTarget === p && this.passAge < 2.2) reach = 2.15;
          else if (bspeed > 24) reach = p.isGK ? 1.5 : 0.70;
          else if (bspeed > 16) reach = p.isGK ? 1.8 : 0.95;
          if (d < reach && d < bd) { bd = d; best = p; }
        }
        if (best) {
          // Law 8/13/14/15/16/17 (#15): Taker of a restart cannot touch the ball a second time before another player!
          if (this.restartUntouched && this.restartUntouched.taker === best && this.passAge > 0.02) {
            this.restartUntouched = null;
            this.setRestart('freekick', 1 - best.team, clamp(best.x, -F.HL + 4, F.HL - 4), clamp(best.y, -F.HW + 2, F.HW - 2), true);
            this.pushEvent('DOUBLE TOUCH (INDIRECT FK)', 'restart');
            return;
          }

          const sp2 = hyp(b.vx, b.vy);
          const limit = (this.lastPasser && this.lastPasser.team === best.team) ? 34 : 24;
          const blocked = this.touchBlockP === best && this.touchBlockT > 0;
          if (sp2 < limit && !blocked) {
            // Law 11: Check offside (both direct pass and rebounds off post/GK!)
            if (this.checkOffsideInterference(best)) return;

            const vb = Math.atan2(b.vy, b.vx);
            const align = -Math.cos(vb - (best.facing || 0));
            const spTerm = clamp(sp2 / 26, 0, 1);
            const angTerm = clamp((1 - align) * 0.5, 0, 1);
            const nearOpp = this.nearestOpponent(best, 3.0).d;
            const presTerm = clamp((2.8 - nearOpp) / 2.8, 0, 1);
            const skill = best.tecMul;
            const highBall = b.z > 0.95;
            const fromMate = this.lastPasser && this.lastPasser.team === best.team ? 0.16 : 0;
            let q = (0.96 - 0.36 * spTerm - 0.22 * angTerm - 0.22 * presTerm - (highBall ? 0.12 : 0) + fromMate) * skill + rnd(-0.05, 0.05);

            if (!best.isGK && q < 0.28) {
              const away = Math.atan2(best.y - b.y, best.x - b.x) + rnd(-0.7, 0.7);
              const out = Math.max(1.3, sp2 * 0.25);
              b.vx = Math.cos(away) * out; b.vy = Math.sin(away) * out;
              b.z = F.ballR; b.vz = 0;
              b.lastTouch = best; b.lastTouchHow = 'foot';
              this.restartUntouched = null;
              this.touchBlockP = best; this.touchBlockT = 0.38;
              this.looseCooldown = 0.04;
              best.receive = 0.28; best.receiveHigh = highBall; best.firstTouch = 0.25;
              return;
            }

            if (this.lastPasser && this.lastPasser.team === best.team) {
              this.passesCompleted[best.team]++;
            } else if (this.lastPasser && this.lastPasser.team !== best.team) {
              // Law 12: Occasional handball on fiercely driven ball striking defender's outstretched arm
              const dD = this.dir[best.team];
              const ownG = -dD * F.HL;
              const inBox = Math.abs(best.x - ownG) < F.penDepth && Math.abs(best.y) < F.penHalf;
              if (!best.isGK && sp2 > 18 && highBall && Math.random() < (inBox ? 0.010 : 0.008)) {
                b.owner = null; b.vx = 0; b.vy = 0; b.vz = 0;
                this.stoppage += 2.5;
                if (inBox) {
                  this.setRestart('penalty', this.lastPasser.team, ownG + dD * F.penSpot, 0);
                  this.pushEvent('HANDBALL  PENALTY!', 'big');
                } else {
                  this.setRestart('freekick', this.lastPasser.team, clamp(best.x, -F.HL + 4, F.HL - 4), clamp(best.y, -F.HW + 2, F.HW - 2));
                  this.pushEvent('HANDBALL  ' + this.teams[best.team].abbr, 'restart');
                }
                return;
              }
              this.pushEvent('INTERCEPTION  ' + this.teams[best.team].abbr, 'info');
              this.intentionalBackpass = null;
            }

            const heavy = (!best.isGK && q < 0.58) ? clamp((0.58 - q) / 0.30, 0, 0.75) : 0;
            b.owner = best; b.vx = 0; b.vy = 0; b.vz = 0;
            b.z = highBall ? 1.08 : F.ballR;
            b.lastTouch = best; b.lastTouchHow = highBall ? 'chest' : 'foot';
            best.touchHeavy = heavy;
            best.receive = highBall ? 0.44 : 0.28;
            best.receiveHigh = highBall;
            if (best.isGK) best.feetOnly = (this.intentionalBackpass === best.team);
            this.restartUntouched = null;
            this.lastPasser = null; this.passTarget = null;
            this.offsideFlag = null; this.offsideTeamList = null;
            best.holdTimer = 0;
            best.firstTouch = highBall ? 0.22 : 0.12;
            if (best.team === this.userTeam) this.controlled = best.idx;
          }
        }
      }
    }

    // #1: Standing & Sliding Tackle Resolution runs EVERY tick (whether ball is owned OR loose!)
    resolveTackles(dt) {
      const b = this.ball;
      // 1. Sliding tackle sweeping a loose ball!
      if (!b.owner && b.z < 0.75) {
        for (const p of this.players) {
          if (p.off || p.isGK || p.slide <= 0 || p.tackleDone) continue;
          if (hyp(p.x - b.x, p.y - b.y) < 1.55) {
            p.tackleDone = true;
            const ang = p.facing + rnd(-0.2, 0.2);
            b.vx = Math.cos(ang) * 11.5; b.vy = Math.sin(ang) * 11.5; b.vz = 1.2;
            b.lastTouch = p; b.lastTouchHow = 'foot';
            this.restartUntouched = null;
            this.looseCooldown = 0.14;
            this.pushEvent('SLIDE TACKLE  ' + this.teams[p.team].abbr, 'info');
            break;
          }
        }
      }

      // 2. Tackle / Slide against a ball carrier
      if (b.owner) {
        const o = b.owner;
        for (const p of this.players) {
          if (p.team === o.team || p.isGK || p.off) continue;
          const isSlide = p.slide > 0;
          if ((p.tackle > 0 || isSlide) && !p.tackleDone) {
            const reach = isSlide ? 1.95 : 1.58;
            const d = hyp(p.x - o.x, p.y - o.y);
            if (d < reach) {
              p.tackleDone = true;
              const ballPosX = o.x + Math.cos(o.facing) * 0.52;
              const ballPosY = o.y + Math.sin(o.facing) * 0.52;
              const dBall = hyp(p.x - ballPosX, p.y - ballPosY);
              const behind = Math.cos(Math.atan2(o.y - p.y, o.x - p.x) - o.facing) > 0.32 && dBall > d;
              const foulBase = isSlide ? (behind ? 0.58 : dBall < d ? 0.14 : 0.28) : (behind ? 0.28 : 0.11);
              const foulChance = foulBase / clamp(p.defMul, 0.82, 1.18);

              if (Math.random() < foulChance) {
                this.fouls[p.team]++;
                this.stoppage += 2.5;
                const dOff = this.dir[p.team];
                const ownGoalX = -dOff * F.HL;
                const inBox = Math.abs(o.x - ownGoalX) < F.penDepth && Math.abs(o.y) < F.penHalf;
                // Law 5 (#16): Play Advantage without altering ball trajectory; pull back if fouled team loses ball within 2.2s!
                if (this.advCooldown <= 0 && !isSlide && !inBox) {
                  const mate = this.players.find(q => q.team === o.team && q !== o && !q.isGK && !q.off && hyp(q.x - b.x, q.y - b.y) < 11);
                  if (mate) {
                    this.advCooldown = 5;
                    p.kickCool = 0.85; p.stun = 0.35;
                    this.pendingAdv = {
                      team: o.team, x: clamp(o.x, -F.HL + 4, F.HL - 4), y: clamp(o.y, -F.HW + 2, F.HW - 2),
                      inBox: false, penX: ownGoalX + dOff * F.penSpot, timer: 2.2
                    };
                    this.pushEvent('ADVANTAGE  ' + this.teams[o.team].abbr, 'info');
                    return;
                  }
                }
                o.stun = 0.85; o.fall = 0.95; // Fouled player tumbles to the turf!
                p.kickCool = 0.8;

                // Law 12: Cautionable (Yellow) & Sending-Off (Red / DOGSO) offences
                const dAtt = this.dir[o.team];
                const distAttGoal = hyp(dAtt * F.HL - o.x, o.y);
                const dogso = distAttGoal < 21 && Math.abs(o.y) < 13 && behind;
                const roll = Math.random();
                if (dogso && roll < 0.35 || (isSlide && behind && roll < 0.14) || roll < 0.015) {
                  p.off = true; p.redCard = true;
                  this.redCards[p.team]++;
                  this.cardCutscene = { player: p, card: 'red', timer: 2.2, x: o.x, y: o.y };
                  this.pushEvent('RED CARD  ' + p.name.toUpperCase() + '  ' + this.teams[p.team].abbr, 'red');
                  if (this.checkMinPlayers()) return;
                } else if (roll < (isSlide ? 0.38 : 0.20) || behind) {
                  p.yellow = (p.yellow || 0) + 1;
                  this.yellowCards[p.team]++;
                  if (p.yellow >= 2) {
                    p.off = true; p.redCard = true;
                    this.redCards[p.team]++;
                    this.cardCutscene = { player: p, card: 'red', timer: 2.2, x: o.x, y: o.y };
                    this.pushEvent('SECOND YELLOW (RED)  ' + p.name.toUpperCase(), 'red');
                    if (this.checkMinPlayers()) return;
                  } else {
                    this.cardCutscene = { player: p, card: 'yellow', timer: 1.8, x: o.x, y: o.y };
                    this.pushEvent('YELLOW CARD  ' + p.name.toUpperCase(), 'yellow');
                  }
                }

                this.emitWhistle('foul');
                if (inBox) {
                  this.setRestart('penalty', o.team, ownGoalX + dOff * F.penSpot, 0);
                  this.pushEvent('PENALTY  ' + this.teams[o.team].abbr, 'big');
                } else {
                  this.setRestart('freekick', o.team, clamp(o.x, -F.HL + 4, F.HL - 4), clamp(o.y, -F.HW + 2, F.HW - 2), false);
                  this.pushEvent('FOUL  ' + this.teams[p.team].abbr, 'restart');
                }
                return;
              }

              // Clean Tackle Won!
              const winProb = clamp((isSlide ? 0.68 : 0.56) * p.defMul / clamp(o.tecMul, 0.85, 1.12), 0.32, 0.88);
              if (Math.random() < winProb) {
                o.stun = isSlide ? 0.55 : 0.38;
                if (isSlide && Math.random() < 0.45) o.fall = 0.65;
                o.tackle = 0;
                b.owner = null;
                const pokeAng = isSlide ? p.facing : Math.atan2(p.y - o.y, p.x - o.x) + rnd(-0.35, 0.35);
                if (!isSlide && p.stun <= 0) {
                  // Standing dispossession wins possession onto tackler's foot!
                  b.owner = p;
                  b.x = p.x + Math.cos(p.facing) * 0.48;
                  b.y = p.y + Math.sin(p.facing) * 0.48;
                  b.z = F.ballR;
                  if (p.team === this.userTeam) this.controlled = p.idx;
                } else {
                  b.vx = Math.cos(pokeAng) * 7.2; b.vy = Math.sin(pokeAng) * 7.2;
                  b.x = o.x + Math.cos(pokeAng) * 0.65; b.y = o.y + Math.sin(pokeAng) * 0.65;
                  b.z = F.ballR;
                  this.looseCooldown = 0.12;
                }
                b.lastTouch = p; b.lastTouchHow = 'foot';
                this.intentionalBackpass = null;
                this.pushEvent((isSlide ? 'SLIDE TACKLE  ' : 'TACKLE  ') + this.teams[p.team].abbr, 'info');
              } else {
                p.stun = isSlide ? 0.45 : 0.25;
              }
              break;
            }
          }
        }
      }
    }

    checkOffsideInterference(receiver) {
      let flag = null;
      if (this.offsideFlag && this.offsideFlag.player === receiver) flag = this.offsideFlag;
      else if (this.offsideTeamList) {
        flag = this.offsideTeamList.find(f => f.player === receiver) || null;
      }
      if (!flag) return false;
      this.offsideFlag = null; this.offsideTeamList = null;
      this.offsides[flag.team]++;
      // Raise linesman's offside flag! (Law 6)
      const lmIdx = this.dir[flag.team] > 0 ? 0 : 1;
      this.linesmen[lmIdx].flagUp = 2.4;
      this.linesmen[lmIdx].flagKind = 'offside';
      this.emitWhistle('foul');
      // Law 11: Indirect free kick where the offside player interfered!
      this.setRestart('freekick', 1 - flag.team, clamp(receiver.x, -F.HL + 4, F.HL - 4), clamp(receiver.y, -F.HW + 2, F.HW - 2), true);
      this.pushEvent('OFFSIDE  ' + this.teams[flag.team].abbr, 'offside');
      return true;
    }

    // Law 1 (#11): Continuous Swept 3D Goalpost & Crossbar Cylindrical Collision (zero tunneling at 33+ m/s!)
    checkGoalFrameCollision(prevX, prevY, prevZ) {
      const b = this.ball;
      const hitR = F.ballR + F.postR;
      const sx = b.x - prevX, sy = b.y - prevY, sz = b.z - prevZ;
      for (const sgn of [-1, 1]) {
        const gx = sgn * F.HL;
        if (Math.min(prevX, b.x) > gx + hitR || Math.max(prevX, b.x) < gx - hitR) continue;
        const l2xy = sx * sx + sy * sy;
        for (const py of [-F.goalHalf, F.goalHalf]) {
          const t = l2xy > 1e-6 ? clamp(((gx - prevX) * sx + (py - prevY) * sy) / l2xy, 0, 1) : 1;
          const cx = prevX + sx * t, cy = prevY + sy * t, cz = prevZ + sz * t;
          if (cz <= F.goalH + F.ballR) {
            const dx = cx - gx, dy = cy - py, dp = hyp(dx, dy);
            if (dp < hitR) {
              const nx = dp > 1e-4 ? dx / dp : -sgn, ny = dp > 1e-4 ? dy / dp : 0;
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                b.vx -= 1.72 * vn * nx;
                b.vy -= 1.72 * vn * ny;
                b.x = gx + nx * (hitR + 0.02);
                b.y = py + ny * (hitR + 0.02);
                b.z = cz;
                this.pushEvent('POST!', 'post');
                return;
              }
            }
          }
        }
        const l2xz = sx * sx + sz * sz;
        const tb = l2xz > 1e-6 ? clamp(((gx - prevX) * sx + (F.goalH - prevZ) * sz) / l2xz, 0, 1) : 1;
        const bx2 = prevX + sx * tb, by2 = prevY + sy * tb, bz2 = prevZ + sz * tb;
        if (Math.abs(by2) <= F.goalHalf + F.ballR) {
          const dx = bx2 - gx, dz = bz2 - F.goalH, dBar = hyp(dx, dz);
          if (dBar < hitR) {
            const nx = dBar > 1e-4 ? dx / dBar : -sgn, nz = dBar > 1e-4 ? dz / dBar : 1;
            const vn = b.vx * nx + b.vz * nz;
            if (vn < 0) {
              b.vx -= 1.72 * vn * nx;
              b.vz -= 1.72 * vn * nz;
              b.x = gx + nx * (hitR + 0.02);
              b.y = by2;
              b.z = F.goalH + nz * (hitR + 0.02);
              this.pushEvent('CROSSBAR!', 'post');
              return;
            }
          }
        }
      }
    }

    // ---------------- Law 9 & Law 10: Whole Ball Over Line, Goals & Restarts ----------------
    checkRules() {
      const b = this.ball;
      if (this.pending) return;
      const lineX = F.HL + F.ballR + 0.06; // Law 9: WHOLE of the ball over the WHOLE of the 12cm line!
      const lineY = F.HW + F.ballR + 0.06;

      if (Math.abs(b.x) > lineX && Math.abs(b.y) < F.goalHalf - F.ballR * 0.4 && b.z < F.goalH - F.ballR * 0.3) {
        const goalSign = Math.sign(b.x);
        const attackingTeam = goalSign === Math.sign(this.dir[0]) ? 0 : 1;

        // Law 8, 13, 15, 16: Untouched Throw-In, Indirect FK, or Dropped Ball CANNOT score directly; own-goal from untouched restart = Corner!
        if (this.restartUntouched) {
          const ru = this.restartUntouched;
          this.restartUntouched = null;
          if (!ru.directGoalAllowed || (ru.taker && ru.taker.team !== attackingTeam)) {
            if (ru.taker && ru.taker.team !== attackingTeam) {
              this.corners[attackingTeam]++;
              this.setRestart('corner', attackingTeam, goalSign * (F.HL - 0.5), b.y >= 0 ? F.HW - 0.5 : -F.HW + 0.5);
            } else {
              this.setRestart('goalkick', 1 - attackingTeam, goalSign * (F.HL - 5.5), rnd(-4, 4));
            }
            return;
          }
        }

        // Valid Goal Scored! Deform 3D goal net & trigger celebration + replay!
        const netIdx = goalSign < 0 ? 0 : 1;
        this.netHit[netIdx] = 1.0;
        this.netHitPos[netIdx] = { y: clamp(b.y, -3.4, 3.4), z: clamp(b.z, 0.2, 2.2) };

        this.score[attackingTeam]++;
        this.stoppage += 4.0;
        if (this.clock - this.lastShotClock[attackingTeam] > 2.5) {
          this.shots[attackingTeam]++;
          this.onTarget[attackingTeam]++;
          this.lastShotClock[attackingTeam] = this.clock;
        }
        this.state = 'goal';
        this.stateTimer = 4.6;
        this.celebrate = 4.6;
        this.goalFlash = 1;
        this.goalTeam = attackingTeam;
        this.goalScorer = (b.lastTouch && b.lastTouch.team === attackingTeam && !b.lastTouch.isGK) ? b.lastTouch : null;
        b.owner = null;
        // Let the ball nestle into the back of the net instead of freezing mid-air!
        b.vx *= 0.28; b.vy *= 0.28; b.vz = Math.min(0, b.vz * 0.2);
        this.emitWhistle('long');
        this.pushEvent('GOAL!  ' + (this.goalScorer ? this.goalScorer.name.toUpperCase() + '  ' : '') + this.teams[attackingTeam].abbr, 'goal');
        return;
      }

      if (Math.abs(b.x) > lineX) {
        b.owner = null;
        const last = b.lastTouch ? b.lastTouch.team : (this.lastPasser ? this.lastPasser.team : 0);
        const attackingTeam = Math.sign(b.x) === Math.sign(this.dir[0]) ? 0 : 1;
        const lmIdx = Math.sign(b.x) > 0 ? 0 : 1;
        this.linesmen[lmIdx].flagUp = 1.8;
        this.emitWhistle('short');
        if (last === attackingTeam) {
          this.queueRestart('goalkick', 1 - attackingTeam, Math.sign(b.x) * (F.HL - 5.5), Math.sign(b.y || 1) * 4.5, false, 1.0);
        } else {
          this.corners[attackingTeam]++;
          this.queueRestart('corner', attackingTeam, Math.sign(b.x) * (F.HL - 0.55), b.y >= 0 ? F.HW - 0.55 : -F.HW + 0.55, false, 1.0);
        }
        return;
      }

      if (Math.abs(b.y) > lineY) {
        b.owner = null;
        const last = b.lastTouch ? b.lastTouch.team : (this.lastPasser ? this.lastPasser.team : 0);
        const lmIdx = b.y < 0 ? 0 : 1;
        this.linesmen[lmIdx].flagUp = 1.8;
        this.emitWhistle('short');
        this.queueRestart('throwin', 1 - last, clamp(b.x, -F.HL + 1.5, F.HL - 1.5), Math.sign(b.y) * F.HW, false, 0.95);
      }
    }

    queueRestart(kind, team, x, y, indirect, delay) {
      this.pending = null;
      this.ball.owner = null;
      this.state = 'deadball';
      this.stateTimer = delay != null ? delay : 1.0;
      this.queuedRestart = { kind, team, x, y, indirect: !!indirect };
      const label = kind === 'throwin' ? 'THROW IN' : kind === 'corner' ? 'CORNER' :
        kind === 'freekick' ? (indirect ? 'INDIRECT FREE KICK' : 'FREE KICK') :
        kind === 'penalty' ? 'PENALTY' : 'GOAL KICK';
      this.pushEvent(label + '  ' + this.teams[team].abbr, 'restart');
    }

    setRestart(kind, team, x, y, indirect) {
      const b = this.ball;
      this.pending = null;
      this.offsideFlag = null; this.offsideTeamList = null;
      this.intentionalBackpass = null;
      this.state = 'restart';
      this.restartId = (this.restartId || 0) + 1;
      this.stateTimer = (team === this.userTeam) ? 3.8 : (kind === 'penalty' ? 2.1 : kind === 'freekick' ? 1.8 : 1.5);
      this.restartInfo = { kind, team, x, y, indirect: !!indirect, taker: null, aimX: null, aimY: null };
      this.noOffside = (kind === 'throwin' || kind === 'corner' || kind === 'goalkick' || kind === 'penalty');

      b.x = x; b.y = y; b.z = F.ballR;
      b.vx = 0; b.vy = 0; b.vz = 0; b.spinZ = 0; b.spinTop = 0;
      b.owner = null; b.lastTouch = null;
      this.lastPasser = null; this.passTarget = null;
      this.wallPlayers = [];
      for (const p of this.players) {
        p.walkTarget = null;
        p.vx = 0; p.vy = 0;
        p.dive = 0; p.fall = 0; p.slide = 0; p.tackle = 0; p.stun = 0;
        p.jumpAnim = 0; p.headerAnim = 0; p.kickAnim = 0; p.receive = 0; p.holdTimer = 0;
      }

      let taker = null, td = 1e9;
      if (kind === 'goalkick') {
        taker = this.players.find(p => p.team === team && p.isGK && !p.off) || null;
      } else if (kind === 'penalty' || (kind === 'freekick' && hyp(this.dir[team] * F.HL - x, y) < 32)) {
        // Pick best technical/power specialist for penalties & dangerous free kicks!
        let bestSc = -1e9;
        for (const p of this.players) {
          if (p.team !== team || p.isGK || p.off) continue;
          const sc = p.tecStat + p.powStat * 0.7;
          if (sc > bestSc) { bestSc = sc; taker = p; }
        }
      }
      if (!taker) {
        for (const p of this.players) {
          if (p.team !== team || p.isGK || p.off) continue;
          const d = hyp(p.x - x, p.y - y);
          if (d < td) { td = d; taker = p; }
        }
      }

      const dAtt = this.dir[team];
      if (taker) {
        taker.stun = 0; taker.fall = 0; taker.kickCool = 0;
        if (kind === 'throwin') {
          taker.x = x; taker.y = y + Math.sign(y || 1) * 0.65;
          taker.facing = Math.atan2(-Math.sign(y || 1), 0);
          b.x = taker.x; b.y = taker.y; b.z = 1.74;
        } else if (kind === 'corner') {
          taker.x = x + Math.sign(x || 1) * 0.65;
          taker.y = y + Math.sign(y || 1) * 0.65;
          taker.facing = Math.atan2(-taker.y, dAtt * (F.HL - 9) - taker.x);
          // Pack penalty box with tall attackers & markers for aerial headers!
          let boxSlot = 0;
          for (const q of this.players) {
            if (q === taker || q.isGK || q.off) continue;
            if (q.team === team && (q.role === 'ST' || q.role === 'CB' || q.role === 'CM' || q.role === 'AM')) {
              const spots = [[-7.5, -3.2], [-9.2, 0.5], [-11.0, 3.6], [-6.5, 2.2], [-14.5, -1.5]];
              const sp = spots[boxSlot % spots.length]; boxSlot++;
              q.x = dAtt * (F.HL + sp[0]); q.y = sp[1];
              q.walkTarget = { x: q.x, y: q.y };
            } else if (q.team !== team && (q.role === 'CB' || q.role === 'LB' || q.role === 'RB' || q.role === 'DM' || q.role === 'CM')) {
              q.x = dAtt * (F.HL - (6.0 + (q.idx % 5) * 1.8));
              q.y = ((q.idx % 5) - 2) * 2.4;
              q.walkTarget = { x: q.x, y: q.y };
            }
          }
        } else if (kind === 'goalkick') {
          x = -dAtt * (F.HL - 5.5);
          y = Math.sign(y || 1) * 4.2;
          b.x = x; b.y = y; b.z = F.ballR;
          this.restartInfo.x = x; this.restartInfo.y = y;
          taker.x = x - dAtt * 1.6; taker.y = y;
          taker.vx = 0; taker.vy = 0;
          taker.facing = dAtt > 0 ? 0 : Math.PI;
          // Law 16: Spread ALL 21 other players cleanly across the pitch with zero overlap!
          // Note: q.fy is already in meters (~ -22..+22); do NOT multiply by 24!
          let oppSlot = 0, mateSlot = 0;
          for (const q of this.players) {
            if (q.off || q === taker) continue;
            q.vx = 0; q.vy = 0;
            if (q.isGK) {
              q.x = dAtt * (F.HL - 2.5); q.y = 0;
              q.walkTarget = { x: q.x, y: q.y };
              continue;
            }
            if (q.team !== team) {
              const row = oppSlot < 3 ? 0 : oppSlot < 7 ? 1 : 2;
              const col = oppSlot < 3 ? (oppSlot - 1) : oppSlot < 7 ? (oppSlot - 4.5) : (oppSlot - 8);
              oppSlot++;
              const distFromGoal = row === 0 ? 22.5 : row === 1 ? 39 : 60;
              q.x = clamp(-dAtt * (F.HL - distFromGoal), -F.HL + 8, F.HL - 8);
              q.y = clamp(col * 11.5, -24, 24);
              q.facing = Math.atan2(y - q.y, x - q.x);
              q.walkTarget = { x: q.x, y: q.y };
            } else {
              const row = mateSlot < 4 ? 0 : mateSlot < 8 ? 1 : 2;
              const col = row === 0 ? (mateSlot - 1.5) : row === 1 ? (mateSlot - 5.5) : (mateSlot - 8.5);
              mateSlot++;
              const distFromGoal = row === 0 ? (Math.abs(col) > 1 ? 24 : 15) : row === 1 ? 40 : 62;
              q.x = clamp(-dAtt * (F.HL - distFromGoal), -F.HL + 8, F.HL - 8);
              q.y = clamp(col * 13.5, -26, 26);
              q.facing = dAtt > 0 ? 0 : Math.PI;
              q.walkTarget = { x: q.x, y: q.y };
            }
          }
        } else if (kind === 'penalty') {
          taker.x = x - dAtt * 2.1; taker.y = -0.35;
          taker.facing = dAtt > 0 ? 0 : Math.PI;
          const gk = this.players.find(q => q.team !== team && q.isGK && !q.off);
          if (gk) {
            gk.x = dAtt * (F.HL - 0.12); gk.y = 0; // Law 14: GK foot on the goal line!
            gk.vx = 0; gk.vy = 0; gk.facing = dAtt > 0 ? Math.PI : 0;
          }
          // Law 14: ALL other players (BOTH teams!) outside penalty area, behind penalty mark, and >=9.15m from spot!
          for (const q of this.players) {
            if (q === taker || q === gk || q.isGK || q.off) continue;
            const inBoxOrArc = Math.abs(q.x - dAtt * F.HL) < F.penDepth + 1.2 || hyp(q.x - x, q.y - y) < 9.5;
            if (inBoxOrArc) {
              q.x = dAtt * (F.HL - 18.8 - (q.idx % 3) * 1.1);
              q.y = clamp(q.fy * 18, -17, 17);
              q.walkTarget = { x: q.x, y: q.y };
            }
          }
        } else {
          // Free Kick: position taker & form 9.15m Defensive Wall (Law 13) when within 34m of goal!
          const gx = dAtt * F.HL;
          const angGoal = Math.atan2(-y, gx - x);
          taker.x = x - Math.cos(angGoal) * 1.35;
          taker.y = y - Math.sin(angGoal) * 1.35;
          taker.facing = angGoal;
          const distGoal = hyp(gx - x, y);
          if (distGoal < 34) {
            const wallN = distGoal < 23 ? 4 : 3;
            const defenders = this.players.filter(q => q.team !== team && !q.isGK && !q.off)
              .sort((a, c) => hyp(a.x - x, a.y - y) - hyp(c.x - x, c.y - y)).slice(0, wallN);
            const wx = x + Math.cos(angGoal) * 9.20;
            const wy = y + Math.sin(angGoal) * 9.20;
            const px = -Math.sin(angGoal), py = Math.cos(angGoal);
            defenders.forEach((wp, idx) => {
              const off = (idx - (wallN - 1) / 2) * 0.62;
              wp.x = clamp(wx + px * off, -F.HL + 1, F.HL - 1);
              wp.y = clamp(wy + py * off, -F.HW + 1, F.HW - 1);
              wp.vx = 0; wp.vy = 0;
              wp.facing = angGoal + Math.PI;
              wp.walkTarget = { x: wp.x, y: wp.y };
            });
            this.wallPlayers = defenders;
          }
        }
        this.restartInfo.taker = taker;
        this.restartInfo.tx = taker.x; this.restartInfo.ty = taker.y;
        if (team === this.userTeam) this.controlled = taker.idx;
      }

      // Law 13 & Law 17: Push all remaining opponents at least 9.15m from the ball
      if (kind === 'freekick' || kind === 'corner') {
        for (const p of this.players) {
          if (p.team === team || p.isGK || p.off || this.wallPlayers.indexOf(p) >= 0) continue;
          const d = hyp(p.x - x, p.y - y);
          if (d < 9.35 && d > 0.01) {
            const k = (9.45 - d) / d;
            p.x = clamp(p.x + (p.x - x) * k, -F.HL + 1.2, F.HL - 1.2);
            p.y = clamp(p.y + (p.y - y) * k, -F.HW + 1.2, F.HW - 1.2);
          }
        }
      }

      // Anti-clumping separation pass so NO two players ever overlap or pile up on ANY set piece!
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < this.players.length; i++) {
          const a = this.players[i];
          if (a.off || a === taker) continue;
          const aWall = this.wallPlayers.indexOf(a) >= 0;
          for (let j = i + 1; j < this.players.length; j++) {
            const c = this.players[j];
            if (c.off || c === taker) continue;
            if (aWall && this.wallPlayers.indexOf(c) >= 0) continue; // keep wall shoulder-to-shoulder
            const dx = c.x - a.x, dy = c.y - a.y;
            const d = hyp(dx, dy);
            const minSep = 2.4;
            if (d < minSep) {
              const ang = d > 0.01 ? Math.atan2(dy, dx) : ((i * 1.7 + j * 2.3) % 6.28);
              const push = (minSep - d) * 0.52;
              a.x = clamp(a.x - Math.cos(ang) * push, -F.HL + 1.5, F.HL - 1.5);
              a.y = clamp(a.y - Math.sin(ang) * push, -F.HW + 1.5, F.HW - 1.5);
              c.x = clamp(c.x + Math.cos(ang) * push, -F.HL + 1.5, F.HL - 1.5);
              c.y = clamp(c.y + Math.sin(ang) * push, -F.HW + 1.5, F.HW - 1.5);
            }
          }
        }
      }
      // Lock every player's walkTarget to their clean set-piece spot so relax() never clumps them back together!
      for (const p of this.players) {
        if (p.off || p === taker) continue;
        p.walkTarget = { x: p.x, y: p.y };
        p.facing = Math.atan2(y - p.y, x - p.x);
      }
      this.syncPrevState();

      const label = kind === 'throwin' ? 'THROW IN' : kind === 'corner' ? 'CORNER' :
        kind === 'freekick' ? (indirect ? 'INDIRECT FREE KICK' : 'FREE KICK') :
        kind === 'penalty' ? 'PENALTY' : 'GOAL KICK';
      this.pushEvent(label + '  ' + this.teams[team].abbr, 'restart');
    }

    // Law 14: Interactive & AI Penalty Kick (aim left/centre/right + low/high, plus GK dive!)
    takePenalty(p, ax, ay, pw, act, userGkDive) {
      const d = this.dir[p.team];
      const gx = d * (F.HL + 0.4);
      const w = clamp(pw == null ? 0.80 : pw, 0.35, 1);
      let ty, targetZ;
      if (p.team === this.userTeam && (ay != null || ax != null)) {
        ty = clamp((ay || 0) * 3.35 + rnd(-0.18, 0.18), -3.55, 3.55);
        targetZ = 0.25 + clamp((w - 0.35) * 1.4, 0, 1) * 1.95;
      } else {
        const side = Math.random() < 0.46 ? -1 : Math.random() < 0.92 ? 1 : 0;
        ty = side * (1.5 + Math.random() * 1.75);
        targetZ = Math.random() < 0.38 ? (1.35 + Math.random() * 0.85) : (0.22 + Math.random() * 0.65);
      }
      p.facing = Math.atan2(ty, gx - p.x);
      this.shoot(p, { x: gx, y: ty }, w, targetZ, 0, 0.5);
      if (this.pending) this.pending.keepBallPos = true; // #12: Launch from exact penalty spot, never 1.64m behind!
      this.restartUntouched = { taker: p, kind: 'penalty', directGoalAllowed: true };

      const gk = this.players.find(q => q.team !== p.team && q.isGK && !q.off);
      if (gk) {
        const gkSide = (gk.team === this.userTeam && userGkDive != null) ? userGkDive : (Math.random() < 0.46 ? -1 : Math.random() < 0.92 ? 1 : 0);
        gk.diveSide = gkSide || 1;
        gk.dive = 0.62;
        gk.diveHigh = targetZ > 1.25;
        const shotZone = Math.abs(ty) < 0.9 ? 0 : Math.sign(ty);
        const guessedRight = gkSide === shotZone;
        gk.divePlan = { y: gkSide * 2.6, z: targetZ, side: gk.diveSide, high: gk.diveHigh };
        gk.saveWillStop = guessedRight ? (Math.random() < (Math.abs(ty) > 3.1 && targetZ > 1.6 ? 0.36 : 0.72)) : (Math.random() < 0.05);
        this.saveDecided = true;
      }
    }

    // Law 15: Interactive & AI Two-Handed Overhead Throw-In (cannot score directly!)
    throwIn(p, ax, ay, pw) {
      if (!p) return;
      const b = this.ball, d = this.dir[p.team];
      const w = clamp(pw == null ? 0.65 : pw, 0.3, 1);
      let best = null, bs = -1e9;
      const ux = ax != null ? ax / (hyp(ax, ay) || 1) : null;
      const uy = ay != null ? ay / (hyp(ax, ay) || 1) : null;

      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.isGK || q.off) continue;
        const dx = q.x - p.x, dy = q.y - p.y;
        const dist = hyp(dx, dy);
        if (dist < 3 || dist > 26) continue;
        let op = 1e9;
        for (const r of this.players) if (r.team !== p.team && !r.off) op = Math.min(op, hyp(r.x - q.x, r.y - q.y));
        let sc = Math.min(op, 12) * 1.1 - Math.abs(dist - (8 + w * 12)) * 0.45 + ((dx * d) / dist) * 1.2;
        if (ux != null) sc += ((dx * ux + dy * uy) / dist) * 6.5;
        if (sc > bs) { bs = sc; best = q; }
      }
      const tx = best ? best.x : clamp(p.x + d * 12, -F.HL + 2, F.HL - 2);
      const ty = best ? best.y : p.y - Math.sign(p.y || 1) * 9;
      const dx = tx - p.x, dy = ty - p.y;
      const dist = hyp(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      // Realistic throw speed (6..14.5 m/s — human arms cannot throw at shot speed!)
      const speed = clamp(5.8 + dist * 0.42, 6.5, 14.5);
      p.throwAnim = 0.55;
      p.facing = ang;
      b.x = clamp(p.x + Math.cos(ang) * 0.45, -F.HL + 0.5, F.HL - 0.5);
      b.y = clamp(p.y + Math.sin(ang) * 0.45, -F.HW + 0.5, F.HW - 0.5);
      b.z = 1.76;
      this.noOffside = true; // Law 11: No offside directly from a throw-in!
      this.kick(p, Math.cos(ang) * speed, Math.sin(ang) * speed, clamp(dist * 0.22, 1.8, 4.6), {
        kind: 'throw', z: 1.76, cool: 0.55, lastPasser: p, passTarget: best, offside: null
      });
      // Law 15: Untouched throw-in CANNOT score directly!
      this.restartUntouched = { taker: p, kind: 'throwin', directGoalAllowed: false };
      if (best && best.team === this.userTeam) this.controlled = best.idx;
    }

    // Law 10: Penalty Shootout (5 kicks each + sudden death)
    startShootout() {
      this.state = 'shootout';
      this.psoScore = [0, 0];
      this.pso = { kickIdx: 0, phase: 'aim', timer: 1.6, log: [[], []], aimY: 0, gkDive: 0 };
      this.pushEvent('PENALTY SHOOTOUT', 'big');
      this.emitWhistle('long');
      this.setupNextShootoutKick();
    }

    setupNextShootoutKick() {
      const pso = this.pso;
      const team = pso.kickIdx % 2;
      const round = Math.floor(pso.kickIdx / 2);
      const d = 1; // Shootout always at +x right goal!
      this.dir = [1, 1];
      const takers = this.players.filter(p => p.team === team && !p.isGK && !p.off);
      const taker = takers[round % takers.length];
      const gk = this.players.find(p => p.team !== team && p.isGK && !p.off) || this.players[(1 - team) * 11];
      for (const p of this.players) {
        if (p.off) continue;
        if (p === taker) { p.x = F.HL - F.penSpot - 2.0; p.y = -0.3; p.facing = 0; }
        else if (p === gk) { p.x = F.HL - 0.12; p.y = 0; p.facing = Math.PI; }
        else { p.x = (p.team === 0 ? -3 : 3); p.y = (p.idx - 5) * 1.8; p.facing = 0; }
        p.vx = 0; p.vy = 0;
      }
      this.ball.owner = null;
      this.ball.x = F.HL - F.penSpot; this.ball.y = 0; this.ball.z = F.ballR;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      pso.taker = taker; pso.gk = gk; pso.team = team;
      pso.phase = 'aim'; pso.timer = 1.8; pso.aimY = 0; pso.gkDive = 0;
      this.syncPrevState();
    }

    stepShootout(dt, input) {
      const pso = this.pso;
      pso.timer -= dt;
      if (pso.phase === 'aim') {
        if (input && input.active) {
          if (pso.team === this.userTeam) pso.aimY = input.y;
          else pso.gkDive = Math.sign(input.y || input.x || 0);
        }
        if (pso.timer <= 0) {
          pso.phase = 'flight'; pso.timer = 2.0;
          this.emitWhistle('short');
          this.takePenalty(pso.taker, 1, pso.team === this.userTeam ? pso.aimY : null, 0.82, 'shoot', pso.team !== this.userTeam ? pso.gkDive : null);
        }
      } else if (pso.phase === 'flight') {
        this.processKick(dt);
        this.updateGK(pso.gk, dt);
        this.updateBall(dt);
        const b = this.ball;
        const scored = b.x > F.HL + F.ballR + 0.06 && Math.abs(b.y) < F.goalHalf && b.z < F.goalH;
        if (scored || pso.timer <= 0 || b.owner === pso.gk || b.x > F.HL + 1.0) {
          pso.log[pso.team].push(scored ? 1 : 0);
          if (scored) {
            this.psoScore[pso.team]++;
            this.netHit[1] = 1.0;
            this.pushEvent('PENALTY GOAL!  ' + pso.taker.name.toUpperCase(), 'goal');
          } else {
            this.pushEvent('PENALTY MISSED!  ' + pso.taker.name.toUpperCase(), 'save');
          }
          pso.kickIdx++;
          if (this.isShootoutDecided()) {
            this.state = 'fulltime';
            const w = this.psoScore[0] > this.psoScore[1] ? 0 : 1;
            this.pushEvent(this.teams[w].name + ' WINS ON PENALTIES (' + this.psoScore[0] + '-' + this.psoScore[1] + ')', 'big');
            this.emitWhistle('triple');
          } else {
            this.setupNextShootoutKick();
          }
        }
      }
    }

    isShootoutDecided() {
      const n0 = this.pso.log[0].length, n1 = this.pso.log[1].length;
      const s0 = this.psoScore[0], s1 = this.psoScore[1];
      if (n0 <= 5 && n1 <= 5) {
        const rem0 = 5 - n0, rem1 = 5 - n1;
        if (s0 > s1 + rem1 || s1 > s0 + rem0) return true;
        if (n0 === 5 && n1 === 5 && s0 !== s1) return true;
        return false;
      }
      return n0 === n1 && s0 !== s1;
    }

    afterGoal() {
      this.pending = null;
      const concede = this.goalTeam === 0 ? 1 : 0;
      this.resetPositions(concede, true);
      this.ball.x = 0; this.ball.y = 0; this.ball.z = F.ballR;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.owner = null;
      this.state = 'kickoff';
      this.stateTimer = 1.6;
      this.restartInfo = null;
      this.syncPrevState();
    }

    startSecondHalf() {
      this.half = 2; this.clock = 0;
      this.stoppage = 0; this.stoppageAnnounced = 0;
      this.dir = [-this.dir[0], -this.dir[1]];
      this.resetPositions(1, true);
      this.state = 'kickoff'; this.stateTimer = 1.3;
      this.pushEvent('SECOND HALF', 'big');
      this.emitWhistle('long');
    }

    // ---------------- User Controls: Crisp Directional Passing, Through, Lob/Cross, Shoot & Slide ----------------
    findPassMateInCone(p, ax, ay, maxDist, power) {
      const l = hyp(ax, ay) || 1;
      const ux = ax / l, uy = ay / l;
      const wantDist = power != null ? (7 + power * 28) : 18;
      let best = null, bestScore = -1e9;
      for (const q of this.players) {
        if (q.team !== p.team || q === p || q.off) continue;
        if (q.isGK && (ux * this.dir[p.team]) > -0.35) continue;
        const dx = q.x - p.x, dy = q.y - p.y;
        const dist = hyp(dx, dy);
        if (dist < 1.8 || dist > maxDist) continue;
        const dot = (dx * ux + dy * uy) / dist;
        if (dot < 0.22) continue;
        let op = 1e9;
        for (const o of this.players) if (o.team !== p.team && !o.off) op = Math.min(op, hyp(o.x - q.x, o.y - q.y));
        const offPen = (!this.noOffside && this.offsideCheck(p, q)) ? -3.0 : 0;
        const distFit = -Math.abs(dist - wantDist) * 0.085;
        const score = dot * 6.4 + Math.min(op, 10) * 0.14 + distFit + offPen;
        if (score > bestScore) { bestScore = score; best = q; }
      }
      return best;
    }

    // #2: Read-only lookup of user player eligible to execute an attack action (NEVER steals mid-air balls or mutates b.owner!)
    claimNearbyForAction() {
      const b = this.ball;
      if (b.owner && b.owner.team === this.userTeam && !b.owner.off && b.owner.stun <= 0 && b.owner.fall <= 0) {
        this.controlled = b.owner.idx;
        return b.owner;
      }
      const p = this.userPlayer();
      if (!p || p.off || p.stun > 0 || p.fall > 0 || p.kickCool > 0) return null;
      if (!b.owner && b.z < 1.25 && hyp(b.vx, b.vy) < 14 && hyp(p.x - b.x, p.y - b.y) < 1.85) {
        return p;
      }
      return null;
    }

    userPass(power, ax, ay) {
      if (this.state === 'restart') return this.userRestartAction('pass', power, ax, ay);
      if (this.state === 'shootout') { if (this.pso && this.pso.phase === 'aim') this.pso.timer = 0; return true; }
      const p = this.claimNearbyForAction();
      if (!p || p.kickCool > 0.16) return false;
      const pw = clamp(power == null ? 0.58 : power, 0.25, 1);

      if (ax != null && ay != null && hyp(ax, ay) > 0.20) {
        const best = this.findPassMateInCone(p, ax, ay, 46, pw);
        if (best) {
          this.pass(p, best, 0.03, false, pw, false);
          return true;
        }
        // #4: If no teammate lies within the forward cone around the stick, play FREE pass strictly in stick direction (NEVER backwards!)
        const l = hyp(ax, ay) || 1;
        const ux = ax / l, uy = ay / l;
        const dist = 9 + pw * 24;
        this.passInto(p, p.x + ux * dist, p.y + uy * dist, pw, false, false);
        return true;
      }

      const mate = this.bestPass(p, pw > 0.72);
      if (mate) { this.pass(p, mate, 0.04, false, pw, false); return true; }
      return false;
    }

    userThrough(power, ax, ay) {
      if (this.state === 'restart') return this.userRestartAction('pass', power, ax, ay);
      const p = this.claimNearbyForAction();
      if (!p || p.kickCool > 0) return false;
      const pw = clamp(power == null ? 0.65 : power, 0.28, 1);
      const lofted = pw >= 0.58; // Hold THRU -> Lofted Through Ball (ثرو مرتفع); Tap -> Ground Through Ball (ثرو عادي)
      const d = this.dir[p.team];
      if (ax != null && ay != null && hyp(ax, ay) > 0.22) {
        const mate = this.findPassMateInCone(p, ax, ay, lofted ? 50 : 42);
        if (mate) {
          if (lofted) {
            this.passInto(p, clamp(mate.x + mate.vx * 0.75 + d * (6 + pw * 6), -F.HL + 2, F.HL - 2), clamp(mate.y + mate.vy * 0.5, -F.HW + 2, F.HW - 2), pw, true, true);
          } else {
            this.pass(p, mate, 0.06, true, pw);
          }
          return true;
        }
        const l = hyp(ax, ay) || 1;
        this.passInto(p, p.x + (ax / l) * (11 + pw * 24), p.y + (ay / l) * (11 + pw * 24), pw, true, lofted);
        return true;
      }
      const mate = this.bestThrough(p);
      if (mate) {
        if (lofted) {
          this.passInto(p, clamp(mate.x + d * (7 + pw * 6), -F.HL + 2, F.HL - 2), mate.y, pw, true, true);
        } else {
          this.pass(p, mate, 0.07, true, pw);
        }
        return true;
      }
      return this.userPass(pw, ax, ay);
    }

    userLob(power, ax, ay) {
      if (this.state === 'restart') return this.userRestartAction('lob', power, ax, ay);
      const p = this.claimNearbyForAction();
      if (!p || p.kickCool > 0) return false;
      const pw = clamp(power == null ? 0.72 : power, 0.35, 1);
      const d = this.dir[p.team];
      // In attacking third or wide channels -> whipped Cross into the box!
      if ((p.x * d) > 16 || Math.abs(p.y) > 15) {
        if (this.cross(p, ax, ay, pw)) return true;
      }
      if (ax != null && ay != null && hyp(ax, ay) > 0.22) {
        const mate = this.findPassMateInCone(p, ax, ay, 52);
        if (mate) {
          this.passInto(p, mate.x + mate.vx * 0.6 + d * 2.5, mate.y + mate.vy * 0.6, pw, false, true);
          return true;
        }
        const l = hyp(ax, ay) || 1;
        this.passInto(p, p.x + (ax / l) * (18 + pw * 26), p.y + (ay / l) * (18 + pw * 26), pw, false, true);
        return true;
      }
      const mate = this.bestPass(p, true);
      if (mate) { this.passInto(p, mate.x + d * 2, mate.y, pw, false, true); return true; }
      return false;
    }

    userShoot(power, ax, ay, height) {
      if (this.state === 'restart') return this.userRestartAction('shoot', power, ax, ay);
      if (this.state === 'shootout') { if (this.pso && this.pso.phase === 'aim') this.pso.timer = 0; return true; }
      const p = this.claimNearbyForAction();
      if (!p || p.kickCool > 0) return false;
      const d = this.dir[p.team];
      const gx = d * (F.HL + 0.5);
      const dist = hyp(gx - p.x, p.y);
      const pw = clamp(power == null ? 0.68 : power, 0.22, 1);

      let gkY = 0;
      for (const q of this.players) if (q.team !== p.team && q.isGK && !q.off) gkY = q.y;
      const openSide = gkY >= 0 ? -1 : 1;
      let ty;
      if (ay != null && Math.abs(ay) > 0.24) {
        ty = clamp(ay * (2.2 + pw * 1.35), -3.6, 3.6);
      } else {
        ty = openSide * (1.85 + Math.random() * 1.1);
      }
      let h = height;
      if (h == null) {
        // Low power tap -> crisp low driven finish skimming the turf; higher charge -> rising top-corner strike!
        h = pw < 0.48 ? clamp(0.06 + (pw - 0.22) * 0.55, 0.05, 0.24) : clamp((pw - 0.35) * 1.32, 0.18, 0.94);
      }
      const targetZ = 0.20 + h * 2.02;
      // Realistic inside-foot finesse curl when shooting from angled positions!
      const angleCurl = clamp(-p.y * 0.18, -2.8, 2.8);
      const stickCurl = ay != null ? clamp(-ay * 3.4, -4.2, 4.2) : 0;
      const curl = clamp(stickCurl + angleCurl * 0.55, -4.8, 4.8);
      this.shoot(p, { x: gx, y: ty }, pw, targetZ, curl);
      return true;
    }

    triggerSlide(p, tx, ty) {
      if (!p || p.isGK || p.off || p.slide > 0 || p.stun > 0) return false;
      const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy) || 1;
      const ang = d > 0.2 ? Math.atan2(dy, dx) : p.facing;
      p.facing = ang;
      p.slide = 0.52;
      p.tackle = 0.52;
      p.tackleDone = false;
      p.kickCool = 0.72;
      const burst = 9.6 * this.staminaMul(p);
      p.vx = Math.cos(ang) * burst;
      p.vy = Math.sin(ang) * burst;
      return true;
    }

    userSlide(ax, ay) {
      const p = this.userPlayer();
      if (!p || p.isGK || p.off || p.slide > 0 || p.kickCool > 0) return false;
      const b = this.ball;
      let tx = b.x + b.vx * 0.14, ty = b.y + b.vy * 0.14;
      if (ax != null && ay != null && hyp(ax, ay) > 0.35 && hyp(b.x - p.x, b.y - p.y) > 4.5) {
        tx = p.x + ax * 4; ty = p.y + ay * 4;
      }
      return this.triggerSlide(p, tx, ty);
    }

    userTackle() {
      const p = this.userPlayer();
      if (!p || p.isGK || p.off || p.kickCool > 0) return false;
      p.tackle = 0.34; p.tackleDone = false; p.kickCool = 0.38;
      const b = this.ball;
      const target = (b.owner && b.owner.team !== this.userTeam) ? b.owner : (!b.owner ? b : null);
      if (target) {
        const dx = target.x - p.x, dy = target.y - p.y, d = hyp(dx, dy) || 1;
        if (d < 4.2) {
          p.facing = Math.atan2(dy, dx);
          p.vx += (dx / d) * 5.8; p.vy += (dy / d) * 5.8;
        }
      }
      return true;
    }

    userSwitch() {
      const b = this.ball;
      const bx = b.x + b.vx * 0.16, by = b.y + b.vy * 0.16;
      let best = -1, bd = 1e9;
      for (const p of this.players) {
        if (p.team !== this.userTeam || p.isGK || p.off || p.idx === this.controlled) continue;
        const d = hyp(p.x - bx, p.y - by);
        if (d < bd) { bd = d; best = p.idx; }
      }
      if (best >= 0) { this.controlled = best; this.switchLock = 0.45; }
    }

    stats() {
      const tot = this.possessionTicks[0] + this.possessionTicks[1] || 1;
      const p0 = Math.round(this.possessionTicks[0] / tot * 100);
      return {
        score: this.score.slice(),
        psoScore: this.psoScore.slice(),
        shots: this.shots.slice(),
        onTarget: this.onTarget.slice(),
        saves: this.saves.slice(),
        fouls: this.fouls.slice(),
        corners: this.corners.slice(),
        offsides: this.offsides.slice(),
        yellowCards: this.yellowCards.slice(),
        redCards: this.redCards.slice(),
        passes: this.passesCompleted.slice(),
        possession: [p0, 100 - p0],
        clock: this.matchClockText(),
        stoppage: this.stoppageAnnounced,
        state: this.state,
        half: this.half,
        extraTime: this.extraTime
      };
    }
  }

  g.WE = { Match, TEAMS, STADIUMS, F, FORM: FORM_442, FORMS, RATINGS, TACTICS, clamp, resolveMatchKits };
})(typeof window !== 'undefined' ? window : globalThis);
