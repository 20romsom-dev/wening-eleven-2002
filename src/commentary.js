/* STRIKER '98 - dense commentary scheduler.
   One line at a time: a queue with a hard no-overlap rule, open-play fill driven by
   the player on the ball, event lines pre-empting the fill. */
(function (g) {
  'use strict';
  const C = {};
  let durOf = () => 1.5, rnd = Math.random;
  let busyUntil = 0;          // when the last scheduled line ends
  let lastFill = -99;         // last open-play fill start
  let gapMin = 1.9, gapMax = 3.4;
  let lastCue = '', lastPick = {};
  const log = [];

  C.init = function (opts) {
    opts = opts || {};
    if (opts.durOf) durOf = opts.durOf;
    if (opts.rnd) rnd = opts.rnd;
    if (opts.gapMin != null) gapMin = opts.gapMin;
    if (opts.gapMax != null) gapMax = opts.gapMax;
  };
  C.reset = function () { busyUntil = 0; lastFill = -99; lastCue = ''; lastPick = {}; log.length = 0; };
  C.log = () => log;
  C.busy = (now) => busyUntil > now + 0.05;

  function choose(cue) {           // variety: never the same take twice in a row
    const n = lastPick[cue] = (lastPick[cue] || 0) + 1;
    return { cue, take: n };
  }

  function place(pick, now, lead) {
    if (!pick) return 0;
    const cue = typeof pick === 'string' ? pick : pick.cue;
    if (!cue) return 0;
    const dur = Math.max(0.4, durOf(cue) || 1.5);
    const start = Math.max(now + (lead || 0), busyUntil + 0.10);
    busyUntil = start + dur;
    lastCue = cue;
    const row = { cue, start: +start.toFixed(2), end: +busyUntil.toFixed(2), dur: +dur.toFixed(2) };
    log.push(row);
    return row;
  }

  /* event line: takes the next slot the moment the previous line is done */
  C.event = function (cue, now, lead) { return place(choose(cue), now, lead || 0); };

  /* open-play fill: the player on the ball, then the state of the attack */
  C.tick = function (now, s) {
    s = s || {};
    if (s.state && s.state !== 'play') return 0;
    if (busyUntil > now) return 0;
    if (now - lastFill < gapMin) return 0;
    if (rnd() < 0.25 && now - lastFill < gapMax) return 0;   // breathe a little
    const adv = s.adv || 0;
    let cue = null;
    if (s.carrier && s.carrier.slug && rnd() < 0.60) cue = 'poss_' + s.carrier.slug;
    if (!cue) {
      if (adv > 0.62) cue = 'danger';
      else if (adv > 0.30) cue = rnd() < 0.30 ? 'counter' : 'attack';
      else cue = rnd() < 0.45 ? 'pass' : (s.carrier && s.carrier.slug ? 'poss_' + s.carrier.slug : 'attack');
    }
    lastFill = now;
    return place(choose(cue), now, 0);
  };
  g.WE = g.WE || {};
  g.WE.comm = C;
})(typeof window !== 'undefined' ? window : globalThis);
