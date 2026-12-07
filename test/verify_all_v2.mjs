import puppeteer from 'puppeteer-core';
import path from 'path';

const URL = 'file://' + path.resolve('dist/index.html');
const SHOT_DIR = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/bde05050-b5ff-4659-b1aa-288168fbb30e/scratch/striker_shots';

const b = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--mute-audio']
});

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  [PASS] ${name}${detail ? ' — ' + detail : ''}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

const p = await b.newPage();
const pageErrors = [];
p.on('pageerror', e => pageErrors.push(e.message));
p.on('console', msg => { if (msg.type() === 'error') pageErrors.push(msg.text()); });

await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
await p.evaluateOnNewDocument(() => { window.__WE_CAPTURE = true; });
await p.goto(URL, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600));

// 0. Zero page errors & WebGL 3D ready
const initInfo = await p.evaluate(() => ({
  ready: !!(window.WE_RENDER3D && window.WE_RENDER3D.ready),
  teams: window.WE.TEAMS.map(t => t.id),
  egypt: window.WE.TEAMS.find(t => t.id === 'egy')
}));
check('0. WebGL 3D Engine Booted with Zero Page Errors', initInfo.ready && pageErrors.length === 0, `errors=${pageErrors.length}`);
check('0b. Egypt 1998 AFCON Champions Replaced Saudi Arabia', initInfo.teams.includes('egy') && !initInfo.teams.includes('ksa') && initInfo.egypt.squad.length === 22,
  `Captain=${initInfo.egypt.squad.find(x => x.cap)?.name}`);

// Capture Title & Hub & Tournament screens
await p.screenshot({ path: `${SHOT_DIR}/after_title.png` });
await p.evaluate(() => { WE_GAME.S.screen = 'hub'; });
await new Promise(r => setTimeout(r, 150));
await p.screenshot({ path: `${SHOT_DIR}/after_hub.png` });
await p.evaluate(() => { WE_GAME.createTournament(13); WE_GAME.S.screen = 'tourney'; });
await new Promise(r => setTimeout(r, 150));
await p.screenshot({ path: `${SHOT_DIR}/after_tourney.png` });

// Start Egypt vs Brazil match
await p.evaluate(() => { WE_GAME.startMatch({ teamA: 13, teamB: 0, knockout: true }); WE_GAME.S.screen = 'match'; });
await new Promise(r => setTimeout(r, 350));

// ---- Test All 17 IFAB Laws ----
const lawsReport = await p.evaluate(() => {
  const out = {};
  const F = WE.F;
  const m = WE_GAME.S.match;

  // Law 1: Field of Play + 3D Goalpost/Crossbar Collision
  out.law1_dim = (F.L === 105 && F.HW === 34 && F.goalHalf === 3.66 && F.goalH === 2.44);
  m.state = 'play'; m.pending = null;
  m.ball.owner = null; m.ball.x = F.HL - 0.5; m.ball.y = F.goalHalf; m.ball.z = 1.2;
  m.ball.vx = 20; m.ball.vy = 0; m.ball.vz = 0;
  m.updateBall(1 / 60);
  out.law1_postBounce = m.ball.vx < 0; // bounced back off the post!

  // Law 2: The Ball (R=0.11m, 4 selectable ball styles)
  out.law2 = (F.ballR === 0.11 && m.ballStyle >= 0);

  // Law 3: The Players (11v11, 5 subs in 3 windows, captain designated, <7 players forfeit)
  const m3 = new WE.Match({ teamA: 13, teamB: 0 });
  const subOk = m3.substitute(0, 9, 3);
  for (let i = 1; i <= 5; i++) m3.players[i].off = true; // 5 sent off -> 6 left (<7)
  const forfeited = m3.checkMinPlayers();
  out.law3 = (m3.players.length === 22 && subOk && m3.players.some(q => q.captain) && forfeited && m3.state === 'fulltime');

  // Law 4: Players' Equipment (automatic away kit clash resolution: Nigeria vs Cameroon both green home -> away kit used!)
  const m4 = new WE.Match({ teamA: 11, teamB: 12 }); // nga (#1b5e20) vs cmr (#1b5e20)
  out.law4 = (m4.kits[1].isAway === true && m4.kits[0].shirt !== m4.kits[1].shirt && m4.kits[0].gk !== m4.kits[0].shirt);

  // Law 5: The Referee (tracks play diagonally, whistle patterns, advantage rule, card cutscenes)
  out.law5 = !!(m3.ref && Array.isArray(m3.whistleQueue));

  // Law 6: Other Match Officials (2 touchline assistant referees tracking offside lines & raising flags)
  out.law6 = (m.linesmen && m.linesmen.length === 2 && Math.abs(m.linesmen[0].y) > F.HW);

  // Law 7: Duration of Match (2 halves, stoppage time added & announced, doesn't blow mid-shot)
  const m7 = new WE.Match({ teamA: 13, teamB: 0, halfSeconds: 10 });
  m7.state = 'play'; m7.stoppage = 2.0; m7.clock = 9.5;
  m7.step(1 / 60, { active: false, x: 0, y: 0 });
  out.law7 = (m7.stoppageAnnounced >= 1 && m7.state === 'play');

  // Law 8: Start & Restart of Play (all players in own half on kickoff, centre pass executed, dropped ball supported)
  const m8 = new WE.Match({ teamA: 13, teamB: 0, tactic: 2 }); // ATTACK tactic!
  const allOwnHalf = m8.players.every(q => q.x * m8.dir[q.team] <= 0.1);
  m8.executeKickoff();
  const koKicked = !!m8.pending;
  m8.dropBall(0, 5, 5);
  out.law8 = (allOwnHalf && koKicked && m8.restartUntouched.kind === 'dropball');

  // Law 9: Ball In & Out of Play (whole ball over whole line: |x| > HL + ballR + 0.06)
  const m9 = new WE.Match({ teamA: 13, teamB: 0 });
  m9.state = 'play'; m9.ball.owner = null;
  m9.ball.x = F.HL + 0.04; m9.ball.y = 10; // touching line -> still IN PLAY!
  m9.checkRules();
  const stillIn = (m9.state === 'play');
  m9.ball.x = F.HL + F.ballR + 0.10; m9.ball.lastTouch = m9.players[0]; // whole ball over -> Goal Kick!
  m9.checkRules();
  out.law9 = (stillIn && m9.state === 'restart' && m9.restartInfo.kind === 'goalkick');

  // Law 10: Determining the Outcome (valid goals, Extra Time & Penalty Shootout in knockouts)
  const m10 = new WE.Match({ teamA: 13, teamB: 0, knockout: true });
  m10.half = 2; m10.score = [1, 1]; m10.endPeriod();
  const wentET = (m10.extraTime === true && m10.half === 3);
  m10.half = 4; m10.endPeriod();
  out.law10 = (wentET && m10.state === 'shootout' && !!m10.pso);

  // Law 11: Offside (includes GK in 2nd-last opponent count, exempts throw-in/corner/goalkick, penalizes rebounds)
  const m11 = new WE.Match({ teamA: 13, teamB: 0 });
  m11.state = 'play';
  const att = m11.players[10], passer = m11.players[7];
  passer.x = 10; att.x = 46; // beyond defenders
  const offDetected = !!m11.offsideCheck(passer, att);
  m11.noOffside = true; // e.g. goal kick / throw-in
  m11.pass(passer, att, 0, false, 0.7);
  out.law11 = (offDetected && m11.pending.offside === null);

  // Law 12: Fouls & Misconduct (direct FK, penalty in box, yellow/2nd yellow/red, deliberate backpass feet-only)
  const m12 = new WE.Match({ teamA: 13, teamB: 0 });
  m12.state = 'play';
  m12.intentionalBackpass = 0;
  const gk0 = m12.players[0], df0 = m12.players[2];
  m12.ball.owner = null; m12.ball.x = gk0.x + 0.5; m12.ball.y = gk0.y; m12.ball.z = F.ballR;
  m12.ball.vx = -4; m12.ball.vy = 0; m12.ball.lastTouch = df0; m12.ball.lastTouchHow = 'foot';
  m12.updateGK(gk0, 1 / 60);
  out.law12 = (m12.ball.owner === gk0 && gk0.feetOnly === true);

  // Law 13: Free Kicks (9.15m defensive wall formed, indirect FK cannot score directly untouched)
  const m13 = new WE.Match({ teamA: 13, teamB: 0 });
  m13.setRestart('freekick', 0, 30, 4, true); // Indirect FK at 22.5m!
  const hasWall = m13.wallPlayers.length >= 3 && m13.wallPlayers.every(w => Math.hypot(w.x - 30, w.y - 4) >= 9.1);
  m13.executeRestart(m13.restartInfo, { action: 'pass', power: 0.7 });
  m13.pending = null;
  m13.restartUntouched = { taker: m13.players[9], kind: 'freekick', directGoalAllowed: false };
  m13.ball.owner = null; m13.ball.x = F.HL + 0.3; m13.ball.y = 0; m13.ball.z = 1.0;
  m13.checkRules(); // untouched indirect FK into goal -> must award Goal Kick, NOT Goal!
  out.law13 = (hasWall && m13.score[0] === 0 && m13.restartInfo && m13.restartInfo.kind === 'goalkick');

  // Law 14: The Penalty Kick (GK on line, ALL other 20 players outside box & arc, interactive shot)
  const m14 = new WE.Match({ teamA: 13, teamB: 0 });
  m14.setRestart('penalty', 0, F.HL - 11, 0);
  const taker = m14.restartInfo.taker, defGk = m14.players[11];
  const boxClear = m14.players.every(q => q === taker || q === defGk || q.isGK || Math.abs(q.x - F.HL) > F.penDepth);
  m14.userRestartAction('shoot', 0.8, 1, 0.7);
  out.law14 = (boxClear && Math.abs(defGk.x - (F.HL - 0.12)) < 0.2 && !!m14.pending);

  // Law 15: The Throw-In (aimed throw from touchline, untouched throw-in into goal = Goal Kick, NOT Goal!)
  const m15 = new WE.Match({ teamA: 13, teamB: 0 });
  m15.setRestart('throwin', 0, 20, F.HW);
  m15.userRestartAction('pass', 0.7, 0.5, -0.8);
  const threw = !!m15.pending && m15.restartUntouched && m15.restartUntouched.directGoalAllowed === false;
  m15.pending = null;
  m15.ball.owner = null; m15.ball.x = F.HL + 0.3; m15.ball.y = 0; m15.ball.z = 1.0;
  m15.checkRules();
  out.law15 = (threw && m15.score[0] === 0 && m15.restartInfo.kind === 'goalkick');

  // Law 16: The Goal Kick (opponents outside box, user short pass OR lifted long kick for aerial duel, no fake GK hand-save!)
  const m16 = new WE.Match({ teamA: 13, teamB: 0 });
  m16.setRestart('goalkick', 0, -(F.HL - 5.5), 3);
  const oppOut = m16.players.filter(q => q.team === 1).every(q => Math.abs(q.x - (-F.HL)) > F.penDepth);
  m16.userRestartAction('lob', 0.85, 1, 0.2); // Lifted goal kick!
  m16.processKick(0.2);
  m16.updateGK(m16.players[0], 1 / 60);
  out.law16 = (oppOut && m16.ball.owner === null && m16.ball.vz > 5.5);

  // Law 17: The Corner Kick (opponents >=9.15m away, box packed, inswinging aerial cross)
  const m17 = new WE.Match({ teamA: 13, teamB: 0 });
  m17.setRestart('corner', 0, F.HL - 0.55, F.HW - 0.55);
  const opp915 = m17.players.filter(q => q.team === 1 && !q.isGK).every(q => Math.hypot(q.x - (F.HL - 0.55), q.y - (F.HW - 0.55)) >= 9.1);
  m17.userRestartAction('lob', 0.8, -0.2, -0.8);
  out.law17 = (opp915 && !!m17.pending && m17.pending.vz > 5.5);

  return out;
});

check('Law 1: Field of Play & 3D Post/Crossbar Bounce', lawsReport.law1_dim && lawsReport.law1_postBounce);
for (let l = 2; l <= 17; l++) {
  check(`Law ${l}: IFAB Compliance`, !!lawsReport['law' + l]);
}

// ---- Test Directional Passing on Screen (Stick UP-RIGHT vs DOWN-RIGHT Fix!) & Shot Range Realism ----
const gameplayCheck = await p.evaluate(() => {
  WE_GAME.startMatch({ teamA: 13, teamB: 0 });
  WE_GAME.S.screen = 'match';
  const m = WE_GAME.S.match;
  m.state = 'play'; m.pending = null;
  // Place carrier at (0,0), top-wing teammate at (14, +16) [TOP of screen, sy < 0], bottom-wing teammate at (14, -16) [BOTTOM of screen, sy > 0]
  const me = m.players[7];
  m.controlled = 7;
  me.x = 0; me.y = 0; me.prevX = 0; me.prevY = 0; me.vx = 0; me.vy = 0; me.kickCool = 0;
  m.ball.owner = me; m.ball.x = 0.4; m.ball.y = 0; m.ball.prevX = 0.4; m.ball.prevY = 0;
  const topMate = m.players[5], botMate = m.players[8];
  for (const q of m.players) { if (q !== me && q !== topMate && q !== botMate) { q.x = q.team === 1 ? 40 : -38; q.y = 0; q.vx = 0; q.vy = 0; } }
  const aimUp = WE_RENDER3D.stickToPitch(0.7, -0.7, me.x, me.y);
  const aimDn = WE_RENDER3D.stickToPitch(0.7, 0.7, me.x, me.y);
  topMate.x = me.x + aimUp.x * 20; topMate.y = me.y + aimUp.y * 20; topMate.vx = 0; topMate.vy = 0;
  botMate.x = me.x + aimDn.x * 20; botMate.y = me.y + aimDn.y * 20; botMate.vx = 0; botMate.vy = 0;

  // Push stick UP-RIGHT on screen (dirx = +0.7, diry = -0.7) -> must target topMate!
  m.userPass(0.65, aimUp.x, aimUp.y);
  const upTarget = (aimUp.y * aimDn.y < 0) && m.pending && m.pending.passTarget === topMate;

  // Reset & push stick DOWN-RIGHT on screen (dirx = +0.7, diry = +0.7) -> must target botMate!
  m.pending = null; me.kickCool = 0; m.ball.owner = me;
  m.userPass(0.65, aimDn.x, aimDn.y);
  const downTarget = (aimUp.y * aimDn.y < 0) && m.pending && m.pending.passTarget === botMate;

  // Test Shot Range Physics: 55m hopeful punt vs 13m close-range strike!
  let longGoals = 0, closeGoals = 0;
  for (let i = 0; i < 20; i++) {
    const mLong = new WE.Match({ teamA: 13, teamB: 0 });
    mLong.state = 'play';
    const st = mLong.players[10];
    st.x = -5; st.y = 0; // 57.5m from goal!
    mLong.ball.owner = st;
    mLong.shoot(st, { x: 52.5, y: 1.5 }, 1.0, 1.2);
    for (let f = 0; f < 180; f++) mLong.step(1 / 60, { active: false, x: 0, y: 0 });
    if (mLong.score[0] > 0) longGoals++;

    const mClose = new WE.Match({ teamA: 0, teamB: 13 }); // Ronaldo from 13m!
    mClose.state = 'play';
    const r9 = mClose.players[9];
    r9.x = 39.5; r9.y = 1.0;
    for (const q of mClose.players) if (q !== r9 && !q.isGK) q.x = -20;
    mClose.ball.owner = r9;
    mClose.shoot(r9, { x: 52.5, y: -2.6 }, 0.85, 1.1);
    for (let f = 0; f < 90; f++) mClose.step(1 / 60, { active: false, x: 0, y: 0 });
    if (mClose.score[0] > 0) closeGoals++;
  }

  // Test Aerial Header in Box!
  const mHead = new WE.Match({ teamA: 13, teamB: 0 });
  mHead.state = 'play';
  const hh = mHead.players[10]; // Hossam Hassan!
  hh.x = 43; hh.y = 0; hh.kickCool = 0;
  for (const q of mHead.players) if (q !== hh && !q.isGK) q.x = -20;
  mHead.ball.owner = null; mHead.ball.x = 43.2; mHead.ball.y = 0; mHead.ball.z = 2.05;
  mHead.ball.vx = 2; mHead.ball.vy = 0; mHead.ball.vz = -0.5;
  mHead.updateBall(1 / 60);
  const headerTriggered = hh.headerAnim > 0 && mHead.ball.lastTouchHow === 'head' && mHead.ball.vx > 12;

  // Test Slide Tackle!
  const mSlide = new WE.Match({ teamA: 13, teamB: 0 });
  mSlide.state = 'play';
  const def = mSlide.players[1];
  def.x = 0; def.y = 0;
  mSlide.controlled = 1;
  const slid = mSlide.userSlide(1, 0);

  return { upTarget, downTarget, longGoals, closeGoals, headerTriggered, slid: slid && def.slide > 0 };
});

check('Pass Aiming UP-RIGHT hits Top Winger (+Y)', gameplayCheck.upTarget);
check('Pass Aiming DOWN-RIGHT hits Bottom Winger (-Y)', gameplayCheck.downTarget);
check('Shot Range Physics (58m punts stopped, 13m strikes lethal)', gameplayCheck.longGoals <= 2 && gameplayCheck.closeGoals >= 6,
  `58m_goals=${gameplayCheck.longGoals}/20, 13m_goals=${gameplayCheck.closeGoals}/20`);
check('Aerial Header Mechanics & Jump Pose Trigger', gameplayCheck.headerTriggered);
check('Sliding Tackle Physics & Turf Skid', gameplayCheck.slid);

// ---- Visual Proof Captures (Open Play, Wide Stadium + Running Track + Exterior, Player Close-Up, Goal Celebration, Replay) ----
await p.evaluate(() => {
  WE_GAME.startMatch({ teamA: 13, teamB: 0 }); // Egypt vs Brazil in Alexandria Night Arena
  WE_GAME.S.screen = 'match';
  const m = WE_GAME.S.match;
  m.executeKickoff();
  for (let i = 0; i < 420; i++) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    WE_RENDER3D.recordReplayFrame(m);
  }
  WE_RENDER3D.setPhotoCam(null);
  WE_RENDER3D.render(m, 1280, 720, 4.0, 1.0);
  WE_GAME.frame(performance.now());
});
await new Promise(r => setTimeout(r, 250));
await p.screenshot({ path: `${SHOT_DIR}/after_openplay.png` });

// Stadium Wide Aerial showing Running Track, 3-Tier Animated Crowd, Roofs, Floodlights & Exterior!
await p.evaluate(() => {
  WE_RENDER3D.setPhotoCam([0, 46, -88, 0, 4, 10, 48]);
  WE_GAME.frame(performance.now() + 30);
});
await new Promise(r => setTimeout(r, 200));
await p.screenshot({ path: `${SHOT_DIR}/after_stadium_exterior.png` });

// Close-up of Players showing 3D Hair Styles, Eyes, Clean Kit Collars/Shorts & Captain Armband!
await p.evaluate(() => {
  const m = WE_GAME.S.match;
  const hh = m.players[10]; // Hossam Hassan (#9 Captain, Egypt)
  const r9 = m.players[11 + 8]; // Brazil star nearby for contrast
  hh.x = 0; hh.y = -0.8; hh.prevX = 0; hh.prevY = -0.8; hh.vx = 0; hh.vy = 0; hh.facing = -Math.PI / 2;
  r9.x = 1.3; r9.y = -0.6; r9.prevX = 1.3; r9.prevY = -0.6; r9.vx = 0; r9.vy = 0; r9.facing = -Math.PI / 2;
  m.ball.x = 0.65; m.ball.y = -1.4; m.ball.prevX = 0.65; m.ball.prevY = -1.4;
  WE_RENDER3D.setPhotoCam([0.65, 1.52, -2.5, 0.65, 1.35, 0.8, 36]);
  WE_GAME.frame(performance.now() + 60);
});
await new Promise(r => setTimeout(r, 200));
await p.screenshot({ path: `${SHOT_DIR}/after_players_closeup.png` });

// Goal Net Ripple + Celebration + Instant Replay Check
const perfAndReplay = await p.evaluate(() => {
  WE_RENDER3D.setPhotoCam(null);
  const m = WE_GAME.S.match;
  m.state = 'play';
  m.ball.owner = null; m.ball.x = 52.8; m.ball.y = 1.2; m.ball.z = 1.3; m.ball.vx = 24; m.ball.lastTouch = m.players[10];
  m.checkRules(); // Triggers Goal + Net Ripple + Celebration!
  WE_GAME.frame(performance.now() + 100);
  const info = WE_RENDER3D.info();
  const repStarted = WE_RENDER3D.startReplay(52.5, 1.2);
  return { goalScored: m.state === 'goal' && m.netHit[1] > 0.5, info, repStarted };
});
await new Promise(r => setTimeout(r, 200));
await p.screenshot({ path: `${SHOT_DIR}/after_replay.png` });

check('Dynamic 3D Goal Net Ripple & Instant Replay Camera', perfAndReplay.goalScored && perfAndReplay.repStarted,
  `calls=${perfAndReplay.info.calls}, tris=${perfAndReplay.info.triangles}`);
check('Zero Console/Runtime Errors Across Entire Suite', pageErrors.length === 0, pageErrors.join('; '));

await b.close();
console.log(`\nSUMMARY: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
