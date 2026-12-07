/* STRIKER '98 - 3D Broadcast Stadium, Animated Crowd, Running Track, Exterior, Replays, Cutscenes & Interpolated Renderer (Three.js). */
(function (g) {
  'use strict';
  const T = g.THREE;
  if (!T) { g.WE_RENDER3D = null; return; }
  const F = g.WE.F;
  const lerp = (a, b, t) => a + (b - a) * t;

  let renderer = null, scene = null, camera = null, W = 1280, H = 720;
  let players3 = [], ballMesh = null, shadowLight = null, ready = false;
  let refModel = null, refCardMesh = null, linesmen3 = [];
  let offsideLine = null, offsideZone = null, offsideGlow = 0;
  let goalNets = [null, null]; // dynamic back/top net vertex buffers for left (-1) and right (+1) goals
  let camPos = new T.Vector3(0, 12, 26), camLook = new T.Vector3(0, 1, 0);
  let lastT = 0;

  const SKIN = ['#f2cab0', '#e8b98c', '#dda877', '#c68642', '#a05a2c', '#7b4423', '#583018'];
  const HAIR = ['#121214', '#2c1b10', '#5b3a1a', '#8f6532', '#dec05f', '#d8dce2', '#8c3318'];
  const SKIN_TINT = ['#ffffff', '#f5decb', '#e8c6a8', '#d1a47e', '#b27c54', '#8e5d3b', '#6d4426'];

  const LOW = (function () {
    try {
      const ua = (g.navigator && g.navigator.userAgent) || '';
      const touch = (g.navigator && g.navigator.maxTouchPoints) > 1;
      return /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(ua) || (touch && (g.innerWidth || 1200) < 960);
    } catch (e) { return false; }
  })();

  function makeTexture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    draw(x, w, h);
    const t = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // ---------------- Pitch, Running Track, Ball & Stadium Textures ----------------
  function grassTexture(st) {
    return makeTexture(LOW ? 1024 : 2048, LOW ? 663 : 1326, (x, w, h) => {
      const sx = w / 105, sy = h / 68;
      const base = new T.Color(st.grassA);
      const alt = new T.Color(st.grassB);
      x.fillStyle = base.clone().multiplyScalar(0.84).getStyle();
      x.fillRect(0, 0, w, h);

      // 18 crisp broadcast mowing bands + subtle cross-cut checkerboard sheen
      const bands = 18;
      for (let i = 0; i < bands; i++) {
        const col = i % 2 ? alt : base;
        x.fillStyle = col.clone().multiplyScalar(i % 2 ? 0.78 : 0.96).getStyle();
        x.fillRect(i * w / bands, 0, w / bands + 0.5, h);
      }
      for (let j = 0; j < 10; j++) {
        x.fillStyle = j % 2 ? 'rgba(255,255,255,0.022)' : 'rgba(0,25,5,0.028)';
        x.fillRect(0, j * h / 10, w, h / 10);
      }
      for (let i = 0; i <= bands; i++) {
        const bx = i * w / bands;
        const g3 = x.createLinearGradient(bx - 5, 0, bx + 5, 0);
        g3.addColorStop(0, 'rgba(0,0,0,0)');
        g3.addColorStop(0.5, 'rgba(0,28,6,0.22)');
        g3.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g3; x.fillRect(bx - 5, 0, 10, h);
      }

      // Natural organic mottling & goalmouth/centre wear
      // Subtle cross-cut stadium checkerboard mowing sheen (broadcast turf depth!)
      const hStripes = 12, sh = h / hStripes;
      for (let i = 0; i < hStripes; i++) {
        if (i % 2 === 0) {
          x.fillStyle = 'rgba(255,255,255,0.032)';
          x.fillRect(0, i * sh, w, sh);
        }
      }
      for (let i = 0; i < 80; i++) {
        const px = Math.random() * w, py = Math.random() * h, r = 36 + Math.random() * 160;
        const g4 = x.createRadialGradient(px, py, 0, px, py, r);
        g4.addColorStop(0, Math.random() < 0.5 ? 'rgba(8,32,10,0.08)' : 'rgba(160,210,95,0.05)');
        g4.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g4; x.fillRect(px - r, py - r, r * 2, r * 2);
      }
      const wear = (mx, my, rx, ry, a) => {
        const g5 = x.createRadialGradient(mx, my, 0, mx, my, Math.max(rx, ry));
        g5.addColorStop(0, 'rgba(102,88,54,' + a + ')');
        g5.addColorStop(0.55, 'rgba(72,74,44,' + a * 0.5 + ')');
        g5.addColorStop(1, 'rgba(0,0,0,0)');
        x.save(); x.translate(mx, my); x.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); x.translate(-mx, -my);
        x.fillStyle = g5; x.fillRect(mx - rx * 1.2, my - ry * 1.2, rx * 2.4, ry * 2.4);
        x.restore();
      };
      const cy = 34 * sy;
      wear(0.8 * sx, cy, 10 * sx, 12 * sy, 0.17);
      wear((105 - 0.8) * sx, cy, 10 * sx, 12 * sy, 0.17);
      wear(11 * sx, cy, 4 * sx, 4 * sy, 0.13);
      wear((105 - 11) * sx, cy, 4 * sx, 4 * sy, 0.13);
      wear(52.5 * sx, cy, 7.5 * sx, 7.5 * sy, 0.10);

      const bladeCount = LOW ? 36000 : 75000;
      for (let i = 0; i < bladeCount; i++) {
        const px = Math.random() * w, py = Math.random() * h, v = Math.random();
        x.fillStyle = v < 0.5 ? 'rgba(0,36,8,0.08)' : v < 0.86 ? 'rgba(130,204,96,0.06)' : 'rgba(205,238,142,0.05)';
        x.fillRect(px, py, 1.2, 2.4);
      }

      // Official IFAB Law 1 pitch markings (12cm crisp white lines)
      x.strokeStyle = 'rgba(255,255,255,0.98)';
      x.lineWidth = Math.max(2.4, 0.14 * sx);
      x.lineCap = 'butt';
      const cx = 52.5 * sx;
      x.strokeRect(1.2, 1.2, w - 2.4, h - 2.4);
      x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, h); x.stroke();
      x.beginPath(); x.ellipse(cx, cy, 9.15 * sx, 9.15 * sy, 0, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(cx, cy, 0.20 * sx, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.fill();
      for (const cs of [-1, 1]) for (const cy2 of [-1, 1]) {
        x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip();
        x.beginPath(); x.ellipse(cs > 0 ? w : 0, cy2 > 0 ? h : 0, 1.0 * sx, 1.0 * sy, 0, 0, Math.PI * 2); x.stroke();
        x.restore();
      }
      for (const s of [-1, 1]) {
        const gl = s > 0 ? w : 0, inX = s > 0 ? -1 : 1;
        const px = 16.5 * sx, py = 20.16 * sy;
        const ax = 5.5 * sx, ay = 9.16 * sy;
        x.strokeRect(Math.min(gl, gl + inX * px), cy - py, px, py * 2);
        x.strokeRect(Math.min(gl, gl + inX * ax), cy - ay, ax, ay * 2);
        const spotX = gl + inX * 11 * sx;
        x.beginPath(); x.arc(spotX, cy, 0.18 * sx, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.fill();
        const half = Math.acos(5.5 / 9.15);
        const mid = s > 0 ? Math.PI : 0;
        x.beginPath(); x.ellipse(spotX, cy, 9.15 * sx, 9.15 * sy, 0, mid - half, mid + half); x.stroke();
      }
    });
  }

  function grassDetail() {
    const t = makeTexture(256, 256, (x, w, h) => {
      x.fillStyle = '#9e9e9e'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const l = Math.random() < 0.5 ? 68 + Math.random() * 35 : 155 + Math.random() * 85;
        x.fillStyle = 'rgba(' + (l | 0) + ',' + (l | 0) + ',' + (l | 0) + ',' + (0.20 + Math.random() * 0.35) + ')';
        x.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 3.5);
      }
    });
    t.colorSpace = T.NoColorSpace || '';
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  // Olympic 8-lane Athletics Running Track + Technical Areas texture around the pitch!
  function surroundTrackTexture(st) {
    return makeTexture(1024, 768, (x, w, h) => {
      const sx = w / 190, sy = h / 140; // covers 190m x 140m arena floor
      const cx = w / 2, cy = h / 2;
      // Outer paved stadium apron
      x.fillStyle = st.night ? '#1d232e' : '#353a40';
      x.fillRect(0, 0, w, h);

      // Draw stadium oval 8-lane tartan athletics track around the pitch!
      const straightHalf = 41 * sx;
      const outerRx = 55 * sy, innerRx = 41.5 * sy;
      const trackCol = st.track || '#a84432';

      const pillPath = (halfX, rY) => {
        x.beginPath();
        x.moveTo(cx - halfX, cy - rY);
        x.lineTo(cx + halfX, cy - rY);
        x.ellipse(cx + halfX, cy, rY * (sx / sy), rY, 0, -Math.PI / 2, Math.PI / 2);
        x.lineTo(cx - halfX, cy + rY);
        x.ellipse(cx - halfX, cy, rY * (sx / sy), rY, 0, Math.PI / 2, Math.PI * 1.5);
        x.closePath();
      };

      pillPath(straightHalf, outerRx);
      x.fillStyle = trackCol;
      x.fill();

      // Subtle tartan grit & 8 white lane lines!
      x.strokeStyle = 'rgba(255,255,255,0.72)';
      x.lineWidth = 1.2;
      for (let lane = 0; lane <= 8; lane++) {
        const r = innerRx + (outerRx - innerRx) * (lane / 8);
        pillPath(straightHalf, r);
        x.stroke();
      }
      // Stagger start markings on right curve
      x.strokeStyle = 'rgba(255,255,255,0.85)';
      x.lineWidth = 2;
      for (let lane = 0; lane < 8; lane++) {
        const r = innerRx + (outerRx - innerRx) * ((lane + 0.5) / 8);
        const ang = -0.35 + lane * 0.06;
        const lx = cx + straightHalf + Math.cos(ang) * r * (sx / sy);
        const ly = cy + Math.sin(ang) * r;
        x.beginPath(); x.arc(lx, ly, 1.8, 0, Math.PI * 2); x.stroke();
      }

      // Inner turf D-zones & touchline run-off inside the track
      pillPath(straightHalf, innerRx);
      const apronTurf = new T.Color(st.grassB).multiplyScalar(0.72).getStyle();
      x.fillStyle = apronTurf;
      x.fill();

      // Law 1: Technical Areas (dotted white coaching boxes in front of the two benches on -z / +y side)
      x.strokeStyle = 'rgba(255,255,255,0.78)';
      x.setLineDash([4, 4]);
      x.lineWidth = 1.5;
      for (const sideX of [-16, 16]) {
        x.strokeRect(cx + (sideX - 6) * sx, cy - 38.2 * sy, 12 * sx, 3.6 * sy);
      }
      x.setLineDash([]);
    });
  }

  function contactTexture() {
    return makeTexture(64, 64, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.82)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.36)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }

  // Ball styles: 0 Classic Telstar B&W, 1 Tricolore '98 Blue/Red/White, 2 Gold Cup, 3 Hi-Vis Winter Yellow
  function ballTexture(style) {
    const st = (style | 0) % 4;
    return makeTexture(256, 128, (x, w, h) => {
      const base = st === 2 ? '#f7e18b' : st === 3 ? '#f5ea2a' : '#f8f9fb';
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      if (st === 1) {
        // 1998 Tricolore-inspired triad arcs!
        for (let i = 0; i < 6; i++) {
          const cx = (i + 0.5) * (w / 6), cy = (i % 2 ? 0.34 : 0.66) * h;
          x.strokeStyle = '#1b4fa8'; x.lineWidth = 7;
          x.beginPath(); x.arc(cx, cy, 16, 0, Math.PI * 1.4); x.stroke();
          x.strokeStyle = '#d4202c'; x.lineWidth = 3.5;
          x.beginPath(); x.arc(cx, cy, 10, Math.PI * 0.4, Math.PI * 1.8); x.stroke();
        }
      } else {
        const pCol = st === 2 ? '#5a3d10' : st === 3 ? '#1e2868' : '#181b20';
        x.fillStyle = pCol;
        const pts = [[0.12, 0.28], [0.36, 0.72], [0.58, 0.26], [0.82, 0.70], [0.25, 0.50], [0.72, 0.48], [0.94, 0.28], [0.48, 0.85]];
        for (const [u, v] of pts) {
          const cx = u * w, cy = v * h, r = 13;
          x.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = k * Math.PI * 2 / 5 - Math.PI / 2;
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            k ? x.lineTo(px, py) : x.moveTo(px, py);
          }
          x.closePath(); x.fill();
        }
      }
      // Subtle seam lines
      x.strokeStyle = 'rgba(0,0,0,0.20)'; x.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        x.beginPath(); x.moveTo(i * w / 8, 0); x.lineTo((i + 1) * w / 8, h); x.stroke();
      }
    });
  }

  function crowdBackdropTexture(st, teamA, teamB) {
    return makeTexture(1024, 384, (x, w, h) => {
      const bg = x.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, st.night ? '#161d2c' : '#28231e');
      bg.addColorStop(0.55, st.night ? '#0f1420' : '#1d1915');
      bg.addColorStop(1, st.night ? '#090c14' : '#14110e');
      x.fillStyle = bg; x.fillRect(0, 0, w, h);

      const kitA = (teamA && teamA.shirt) || st.crowd || '#2f5d3a';
      const kitB = (teamB && teamB.shirt) || st.crowd2 || '#8a3030';
      const acc = st.accent || '#e8c34a';
      const skins = ['#e2ba94', '#c59268', '#865436', '#ecc9a8', '#603c24'];
      const casual = ['#273042', '#364052', '#423c35', '#d8dee6', '#2e333b', '#52463b'];
      const rows = 28, per = 160;
      const rowH = h / rows, colW = w / per;
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.58) * rowH;
        for (let i = 0; i < per; i++) {
          if (i % 20 === 0) continue; // concrete stairway aisle
          const px = (i + (r % 2 ? 0.5 : 0)) * colW + (Math.random() - 0.5) * 0.9;
          const py = y + (Math.random() - 0.5) * 1.1;
          const supporterEnd = i < per * 0.48 ? kitA : kitB;
          const roll = Math.random();
          const col = roll < 0.46 ? supporterEnd : roll < 0.82 ? casual[(Math.random() * casual.length) | 0] : acc;
          const bw = 3.2 + Math.random() * 1.0, bh = 6.2 + Math.random() * 2.0;
          x.globalAlpha = 0.78 + Math.random() * 0.20;
          x.fillStyle = col;
          x.fillRect(px - bw / 2, py - bh / 2, bw, bh);
          x.fillStyle = skins[(Math.random() * skins.length) | 0];
          x.beginPath(); x.arc(px, py - bh * 0.65, bw * 0.36, 0, Math.PI * 2); x.fill();
        }
        x.globalAlpha = 1;
        x.fillStyle = 'rgba(0,0,0,0.52)';
        x.fillRect(0, y + rowH * 0.40, w, Math.max(2, rowH * 0.30));
      }
      for (let i = 0; i < per; i += 20) {
        x.fillStyle = '#58606e';
        x.fillRect(i * colW - 2, 0, 5, h);
      }
    });
  }

  function netTexture() {
    return makeTexture(128, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = 'rgba(248,250,255,0.72)';
      x.lineWidth = 1.6;
      for (let i = 0; i <= 8; i++) {
        x.beginPath(); x.moveTo(i * w / 8 + 0.5, 0); x.lineTo(i * w / 8 + 0.5, h); x.stroke();
        x.beginPath(); x.moveTo(0, i * h / 8 + 0.5); x.lineTo(w, i * h / 8 + 0.5); x.stroke();
      }
      x.fillStyle = 'rgba(255,255,255,0.42)';
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) x.fillRect(i * w / 8 - 0.8, j * h / 8 - 0.8, 2.4, 2.4);
    });
  }

  function boardTexture(st, variant, teamA, teamB) {
    const bg = variant === 0 ? (st.board || '#12305c') : variant === 1 ? '#0e1d34' : variant === 2 ? '#f4f6fa' : '#8a1524';
    const fg = variant === 2 ? '#10203c' : variant === 3 ? '#ffffff' : (st.accent || '#f2d04a');
    return makeTexture(512, 64, (x, w, h) => {
      x.fillStyle = bg; x.fillRect(0, 0, w, h);
      if (variant === 1 || variant === 3) {
        x.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = -h; i < w; i += 32) {
          x.beginPath(); x.moveTo(i, h); x.lineTo(i + 18, 0); x.lineTo(i + 32, 0); x.lineTo(i + 14, h); x.fill();
        }
      }
      x.fillStyle = fg;
      x.fillRect(0, h - 6, w, 6); x.fillRect(0, 0, w, 4);
      x.font = '900 32px sans-serif';
      x.textBaseline = 'middle'; x.textAlign = 'center';
      const matchTxt = (teamA && teamB) ? (teamA.name + '  VS  ' + teamB.name) : (st.city || 'WORLD CUP 98');
      const txt = variant === 0 ? "STRIKER '98  •  WORLD FOOTBALL" : variant === 1 ? matchTxt : variant === 2 ? (st.name || 'ARENA') : 'FAIR PLAY  •  CHAMPIONS 98';
      x.fillText(txt, w / 2, h / 2 + 1, w - 28);
    });
  }

  // ---------------- Skinned Players, Referee & Linesmen ----------------
  function shadeHex(hex, k) { const c = new T.Color(hex || '#888888'); c.multiplyScalar(k); return '#' + c.getHexString(); }
  function lumOf(hex) { const c = new T.Color(hex || '#ffffff'); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }

  function bodyCfgFor(p, team, resolvedKit) {
    const isGK = !!p.isGK;
    const kit = resolvedKit || team;
    const shirt = isGK ? (kit.gk || team.gk || '#2fa05a') : (kit.shirt || team.shirt || '#e8e8e8');
    const shirt2 = isGK ? shadeHex(shirt, 0.65) : (kit.shirt2 || team.shirt2 || '#ffffff');
    const shorts = isGK ? '#181a20' : (kit.shorts || team.shorts || '#15151d');
    const socks = isGK ? shirt : (kit.socks || team.socks || '#e8e8e8');
    const sk = p.look && p.look.sk !== undefined ? p.look.sk : 2;
    const hc = p.look && p.look.hc !== undefined ? p.look.hc : 0;
    const hr = p.look && p.look.hr !== undefined ? p.look.hr : 2;
    const bd = p.look && p.look.bd !== undefined ? p.look.bd : 0;
    const eye = p.look && p.look.eye !== undefined ? p.look.eye : 0;
    const numCol = lumOf(shirt) > 0.60 ? '#111622' : '#ffffff';
    return {
      skin: SKIN[sk] || SKIN[2],
      headTint: SKIN_TINT[sk] || '#e8c6a8',
      hair: HAIR[hc % HAIR.length] || HAIR[0],
      hairStyle: hr,
      beard: bd,
      eye: eye,
      captain: !!p.captain,
      pattern: (!isGK && !kit.isAway && team.pattern) ? team.pattern : '',
      shirt, shirt2, shorts, socks, boots: '#141419',
      number: p.number,
      numberColor: numCol,
      height: Math.max(1.62, Math.min(2.02, (p.height || 180) / 100)),
      build: p.build === undefined ? 1 : p.build
    };
  }

  let blobTex = null;
  function contactBlob(size) {
    if (!blobTex) blobTex = contactTexture();
    const m = new T.Mesh(new T.PlaneGeometry(size, size * 0.78),
      new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.44, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.015;
    m.userData.noShadow = true;
    m.renderOrder = 1;
    return m;
  }

  function makeSkinned(p, team, resolvedKit) {
    const body = g.WE_PLAYER_BODY.make(bodyCfgFor(p, team, resolvedKit));
    const root = new T.Group();
    const blob = contactBlob(1.08);
    root.add(blob);
    root.add(body.group);
    root.userData = { skinned: true, body, hM: body.height, heading: p.facing || 0, faceOffset: Math.PI / 2, blob };
    return root;
  }

  // ---------------- Animated 3D Cheering Supporters & Full Stadium Bowl + Exterior ----------------
  let crowdShaderUniforms = null;
  const crowdMeshes = [], crowdFlagMeshes = [], flagSets = [], floodBeams = [], exteriorCars = [];
  const _fdummy = new T.Object3D();

  // Single-draw-call Human Supporter geometry (torso + head + 2 raised/cheering arms!) vertex-coloured by part
  function buildSupporterGeometry() {
    const geos = [];
    const pushBox = (w, h, d, tx, ty, tz, partId) => {
      const g2 = new T.BoxGeometry(w, h, d);
      g2.translate(tx, ty, tz);
      const n = g2.attributes.position.count;
      const part = new Float32Array(n).fill(partId); // 0=shirt, 1=head(skin), 2=leftArm, 3=rightArm
      g2.setAttribute('partId', new T.BufferAttribute(part, 1));
      geos.push(g2);
    };
    pushBox(0.42, 0.54, 0.28, 0, 0.27, 0, 0);          // Torso
    pushBox(0.23, 0.24, 0.23, 0, 0.69, 0, 1);          // Head
    pushBox(0.11, 0.42, 0.11, -0.27, 0.52, 0.04, 2);   // Left Arm
    pushBox(0.11, 0.42, 0.11, 0.27, 0.52, 0.04, 3);    // Right Arm

    // Merge into one indexed BufferGeometry
    let totV = 0, totI = 0;
    for (const g2 of geos) { totV += g2.attributes.position.count; totI += g2.index.count; }
    const pos = new Float32Array(totV * 3), nrm = new Float32Array(totV * 3), part = new Float32Array(totV), idx = new Uint16Array(totI);
    let vo = 0, io = 0;
    for (const g2 of geos) {
      pos.set(g2.attributes.position.array, vo * 3);
      nrm.set(g2.attributes.normal.array, vo * 3);
      part.set(g2.attributes.partId.array, vo);
      const gi = g2.index.array;
      for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
      vo += g2.attributes.position.count;
      io += gi.length;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    out.setAttribute('partId', new T.BufferAttribute(part, 1));
    out.setIndex(new T.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }

  function makeCrowdMaterial(st) {
    const uniforms = { uTime: { value: 0 }, uExcite: { value: 0.15 } };
    crowdShaderUniforms = uniforms;
    const mat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222, emissiveIntensity: st.night ? 0.35 : 0.15 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.uniforms.uExcite = uniforms.uExcite;
      sh.vertexShader = 'attribute float partId;\nattribute vec3 aSkin;\nattribute float aPhase;\nuniform float uTime;\nuniform float uExcite;\nvarying vec3 vSupCol;\n' +
        sh.vertexShader
          .replace('#include <begin_vertex>',
            `#include <begin_vertex>
            float spd = 3.2 + uExcite * 6.5;
            float wave = sin(uTime * spd + aPhase);
            float hop = max(0.0, wave) * (0.05 + uExcite * 0.34);
            transformed.y += hop;
            if (partId > 1.5) {
              float sgn = partId < 2.5 ? 1.0 : -1.0;
              float raise = uExcite * 0.30 + max(0.0, sin(uTime * (spd * 1.15) + aPhase + sgn)) * (0.08 + uExcite * 0.28);
              transformed.y += raise;
              transformed.x += sgn * sin(uTime * 4.0 + aPhase) * 0.05 * (0.3 + uExcite);
            }
            vSupCol = (partId > 0.5 && partId < 1.5) ? aSkin : vec3(1.0);`)
          .replace('#include <color_vertex>',
            `#include <color_vertex>
            #ifdef USE_INSTANCING_COLOR
              if (partId > 0.5 && partId < 1.5) vColor.rgb = aSkin;
              else vColor.rgb = instanceColor.rgb;
            #endif`);
    };
    mat.customProgramCacheKey = () => 'we-crowd-anim-v2';
    return mat;
  }

  function buildStadium(st, teamA, teamB) {
    const grp = new T.Group();
    crowdMeshes.length = 0; crowdFlagMeshes.length = 0; flagSets.length = 0; floodBeams.length = 0; exteriorCars.length = 0;

    const cTex = crowdBackdropTexture(st, teamA, teamB);
    const standMat = new T.MeshLambertMaterial({ map: cTex, color: 0xb8bec8, emissive: 0xffffff, emissiveMap: cTex, emissiveIntensity: st.night ? 0.26 : 0.12 });
    const concrete = new T.MeshLambertMaterial({ color: st.night ? 0x2e3a52 : 0x6e685f });
    const darkConcrete = new T.MeshLambertMaterial({ color: st.night ? 0x1d2536 : 0x4b463f });
    const roofMat = new T.MeshLambertMaterial({ color: st.night ? 0x4c5a74 : 0xd8d5cc, transparent: true, opacity: 0.96 });
    const glassMat = new T.MeshLambertMaterial({ color: 0x88b8e8, emissive: st.night ? 0x5588cc : 0x182838, emissiveIntensity: st.night ? 0.85 : 0.25 });

    const supGeo = buildSupporterGeometry();
    const supMat = makeCrowdMaterial(st);

    const kit1 = new T.Color((teamA && teamA.shirt) || st.crowd || '#2f5d3a');
    const kit2 = new T.Color((teamB && teamB.shirt) || st.crowd2 || '#c62828');
    const acc = new T.Color(st.accent || '#f2d04a');
    const casual = ['#2b3446', '#3a4558', '#484038', '#dfe5ec', '#333942', '#e8ecf2'].map(c => new T.Color(c));
    const skins = [[0.88, 0.72, 0.58], [0.76, 0.56, 0.40], [0.52, 0.33, 0.21], [0.92, 0.78, 0.65], [0.38, 0.23, 0.14]];

    // 3-Tier Grand Stadium Stands (local +Z faces toward pitch, matching rotY = PI at z=+57, 0 at z=-62, -PI/2 at x=+80, +PI/2 at x=-80!)
    function buildGrandStand(cx, cz, w, rotY, crowdDensityMul) {
      const g2 = new T.Group();
      for (let tier = 0; tier < 3; tier++) {
        const tw = w - tier * 4;
        // Tier seating slope facing +Z (pitch) and rising backward toward -Z!
        const face = new T.Mesh(new T.PlaneGeometry(tw, 11.2), standMat);
        face.position.set(0, 6.2 + tier * 10.2, -tier * 6.5);
        face.rotation.x = -0.34;
        g2.add(face);
        // Solid concrete riser block behind each tier so there is NEVER a black gap!
        const riser = new T.Mesh(new T.BoxGeometry(tw, 10.6, 7.2), tier % 2 ? darkConcrete : concrete);
        riser.position.set(0, 5.3 + tier * 10.2, -tier * 6.5 - 4.0);
        g2.add(riser);
        // VIP / Tier fascia balcony lip
        const fascia = new T.Mesh(new T.BoxGeometry(tw, 1.25, 1.4), tier === 1 ? glassMat : concrete);
        fascia.position.set(0, 11.2 + tier * 10.2, -tier * 6.5 + 1.5);
        g2.add(fascia);
      }
      // Front pitch-side retaining wall
      const wall = new T.Mesh(new T.BoxGeometry(w, 2.3, 0.8), darkConcrete);
      wall.position.set(0, 1.15, 3.2);
      g2.add(wall);

      // Cantilevered Stadium Roof + Steel Trusses overhanging toward +Z!
      const roof = new T.Mesh(new T.BoxGeometry(w + 8, 0.70, 24), roofMat);
      roof.position.set(0, 38.2, -9.0);
      roof.rotation.x = 0.10;
      g2.add(roof);
      const nTruss = 7;
      for (let i = 0; i < nTruss; i++) {
        const tx = ((i / (nTruss - 1)) - 0.5) * (w - 6);
        const girder = new T.Mesh(new T.BoxGeometry(0.45, 0.85, 24), darkConcrete);
        girder.position.set(tx, 37.5, -9.0);
        const mast = new T.Mesh(new T.CylinderGeometry(0.40, 0.55, 39, 6), concrete);
        mast.position.set(tx, 19.5, -20.5);
        g2.add(girder, mast);
      }

      // Exterior Stadium Facade on the outside (-Z) of each stand!
      const extBack = new T.Mesh(new T.BoxGeometry(w + 6, 36, 3.2), concrete);
      extBack.position.set(0, 18.0, -21.5);
      g2.add(extBack);
      for (let b = 0; b < 3; b++) {
        const winBand = new T.Mesh(new T.BoxGeometry(w + 2, 2.2, 3.5), glassMat);
        winBand.position.set(0, 8 + b * 10, -21.5);
        g2.add(winBand);
      }

      // Animated 3D Cheering Supporters on ALL 4 stands (1 draw call per stand!)
      const rows = Math.max(3, Math.round((LOW ? 5 : 7) * crowdDensityMul));
      const cols = Math.max(18, Math.round((w / (LOW ? 1.85 : 1.35)) * crowdDensityMul));
      const total = rows * cols * 2;
      const instGeo = supGeo.clone();
      const skinArr = new Float32Array(total * 3);
      const phaseArr = new Float32Array(total);
      const supporters = new T.InstancedMesh(instGeo, supMat, total);
      supporters.castShadow = false; supporters.userData.noShadow = true;
      supporters.frustumCulled = false;

      const dummy = new T.Object3D();
      let idx = 0;
      for (let tier = 0; tier < 2; tier++) {
        const tw = w - tier * 4;
        const baseY = 6.2 + tier * 10.2, baseZ = -tier * 6.5;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const u = (c + 0.5 + (r % 2 ? 0.25 : -0.25)) / cols - 0.5;
            const v = (r + 0.5) / rows - 0.5; // -0.5 bottom (+Z), +0.5 top (-Z)
            const px = u * (tw - 3) + (Math.random() - 0.5) * 0.32;
            const py = baseY + v * 9.6 * Math.cos(0.34) + 0.22;
            const pz = baseZ - v * 9.6 * Math.sin(0.34) + 0.45;
            dummy.position.set(px, py, pz);
            dummy.rotation.set(0, (Math.random() - 0.5) * 0.35, 0);
            dummy.scale.setScalar(0.95 + Math.random() * 0.22);
            dummy.updateMatrix();
            supporters.setMatrixAt(idx, dummy.matrix);

            const endCol = u < 0 ? kit1 : kit2;
            const roll = Math.random();
            supporters.setColorAt(idx, roll < 0.52 ? endCol : roll < 0.85 ? casual[(Math.random() * casual.length) | 0] : acc);
            const sk = skins[(Math.random() * skins.length) | 0];
            skinArr[idx * 3] = sk[0]; skinArr[idx * 3 + 1] = sk[1]; skinArr[idx * 3 + 2] = sk[2];
            phaseArr[idx] = Math.random() * 6.283 + u * 2.5;
            idx++;
          }
        }
      }
      instGeo.setAttribute('aSkin', new T.InstancedBufferAttribute(skinArr, 3));
      instGeo.setAttribute('aPhase', new T.InstancedBufferAttribute(phaseArr, 1));
      supporters.instanceMatrix.needsUpdate = true;
      if (supporters.instanceColor) supporters.instanceColor.needsUpdate = true;
      crowdMeshes.push({ mesh: supporters, full: total });
      g2.add(supporters);

      // Waving Team Flags in the stands!
      const nf = Math.max(8, Math.round(14 * crowdDensityMul));
      const flagGeo = new T.PlaneGeometry(1.9, 1.2, 4, 2);
      const flagMat = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.20 });
      const flags = new T.InstancedMesh(flagGeo, flagMat, nf);
      flags.castShadow = false; flags.userData.noShadow = true; flags.frustumCulled = false;
      const bases = [];
      for (let i = 0; i < nf; i++) {
        const u = (i + 0.5) / nf - 0.5;
        const tier = i % 2;
        bases.push({ x: u * (w - 14), y: 7.5 + tier * 10.2, z: -tier * 6.5 + 1.4, ph: Math.random() * 6.28 });
        flags.setColorAt(i, u < -0.08 ? kit1 : u > 0.08 ? kit2 : acc);
      }
      if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
      crowdFlagMeshes.push(flags);
      flagSets.push({ mesh: flags, bases });
      g2.add(flags);

      g2.position.set(cx, 0, cz);
      g2.rotation.y = rotY;
      grp.add(g2);
    }

    // Place stands cleanly outside the 8-lane Olympic running track AND outside the broadcast camera z = -43..-47!
    buildGrandStand(0, 57, 144, Math.PI, 1.0);       // Far touchline main stand (faces -Z toward pitch!)
    buildGrandStand(0, -64, 144, 0, 0.55);           // Near touchline stand (behind camera at z=-64, faces +Z!)
    buildGrandStand(82, 0, 108, -Math.PI / 2, 0.85); // Right curve end stand (faces -X!)
    buildGrandStand(-82, 0, 108, Math.PI / 2, 0.85); // Left curve end stand (faces +X!)

    // Giant Corner Jumbotron Scoreboards (open corners keep stands & floodlights unobstructed)
    const jumboTex = makeTexture(256, 128, (x, w, h) => {
      x.fillStyle = '#081020'; x.fillRect(0, 0, w, h);
      x.strokeStyle = st.accent || '#f2d04a'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = '#ffffff'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center';
      x.fillText("STRIKER '98", w / 2, 44);
      x.fillStyle = st.accent || '#f2d04a'; x.font = 'bold 22px sans-serif';
      x.fillText((teamA ? teamA.abbr : 'HOM') + '  VS  ' + (teamB ? teamB.abbr : 'AWY'), w / 2, 88);
    });
    const jumboMat = new T.MeshBasicMaterial({ map: jumboTex });
    for (const sx of [-1, 1]) {
      const screen = new T.Mesh(new T.PlaneGeometry(14, 7), jumboMat);
      screen.position.set(sx * 68, 29, 46);
      screen.lookAt(new T.Vector3(0, 4, 0));
      grp.add(screen);
    }

    // Team Dugouts / Benches & Photographers along touchlines!
    const dugoutMat = new T.MeshLambertMaterial({ color: 0x222a38 });
    const canopyMat = new T.MeshLambertMaterial({ color: 0xdbe6f5, transparent: true, opacity: 0.72 });
    for (const bx of [-16, 16]) {
      const bench = new T.Group();
      const back = new T.Mesh(new T.BoxGeometry(8.5, 1.9, 0.2), canopyMat);
      back.position.set(0, 0.95, 0.7);
      const top = new T.Mesh(new T.BoxGeometry(8.7, 0.16, 1.6), canopyMat);
      top.position.set(0, 1.92, 0);
      const seats = new T.Mesh(new T.BoxGeometry(8.0, 0.55, 0.6), dugoutMat);
      seats.position.set(0, 0.35, 0.25);
      bench.add(back, top, seats);
      bench.position.set(bx, 0, -39.2); // touchline bench area
      grp.add(bench);
    }

    // Advertising Perimeter Boards (LED glow at night)
    const adMats = [0, 1, 2, 3].map(v => {
      const tex = boardTexture(st, v, teamA, teamB);
      return new T.MeshLambertMaterial({
        map: tex, emissive: 0xffffff, emissiveMap: tex,
        emissiveIntensity: st.night ? 0.52 : 0.18
      });
    });
    let boardIdx = 0;
    const boardGeo = new T.BoxGeometry(12.6, 1.0, 0.26);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const b = new T.Mesh(boardGeo, adMats[boardIdx++ % 4]);
        b.position.set(-49 + i * 14, 0.50, s * 36.2);
        grp.add(b);
      }
      for (let i = 0; i < 4; i++) {
        const b = new T.Mesh(new T.BoxGeometry(10.0, 0.95, 0.26), adMats[boardIdx++ % 4]);
        b.rotation.y = Math.PI / 2;
        b.position.set(s * 57.2, 0.48, -24 + i * 16);
        grp.add(b);
      }
    }

    // Towering 4-Corner Stadium Floodlight Pylons (ALL stadiums, lit & animated shimmer at night/rain!)
    const poleMat = new T.MeshLambertMaterial({ color: 0x3b4250 });
    const lit = st.night || st.weather === 'rain';
    const lampMat = new T.MeshBasicMaterial({ color: lit ? 0xfff8e2 : 0xcfd6e0 });
    const haloTex = makeTexture(128, 128, (x, w, h) => {
      const g9 = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g9.addColorStop(0, 'rgba(255,250,230,0.85)');
      g9.addColorStop(0.35, 'rgba(205,225,255,0.28)');
      g9.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g9; x.fillRect(0, 0, w, h);
    });
    const haloMat = new T.MeshBasicMaterial({ map: haloTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false });

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * 76, pz = sz * 55;
      const pole = new T.Mesh(new T.CylinderGeometry(0.45, 0.85, 48, 6), poleMat);
      pole.position.set(px, 24, pz);
      grp.add(pole);
      const head = new T.Mesh(new T.BoxGeometry(9.5, 4.2, 0.8), lampMat);
      head.position.set(px, 49, pz);
      head.lookAt(new T.Vector3(0, 0, 0));
      grp.add(head);
      if (lit) {
        const halo = new T.Mesh(new T.PlaneGeometry(22, 22), haloMat);
        halo.position.set(px - sx * 1.2, 49, pz - sz * 1.2);
        halo.lookAt(new T.Vector3(0, 8, 0));
        halo.userData.noShadow = true;
        grp.add(halo);
        floodBeams.push(halo);
      }
    }
    if (st.night) {
      const poolMat = new T.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const pool = new T.Mesh(new T.PlaneGeometry(54, 44), poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(sx * 26, 0.03, sz * 17);
        pool.userData.noShadow = true;
        grp.add(pool);
      }
    }

    // Stadium Exterior Surroundings (perimeter road, trees, city skyline buildings & moving traffic lights!)
    const roadMat = new T.MeshLambertMaterial({ color: 0x22262e });
    const road = new T.Mesh(new T.RingGeometry(108, 122, 36), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = -0.03;
    grp.add(road);

    const treeCrown = new T.MeshLambertMaterial({ color: st.night ? 0x183824 : 0x2c6b34 });
    const treeTrunk = new T.MeshLambertMaterial({ color: 0x4a3525 });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 98 + (i % 3) * 4;
      const tx = Math.cos(a) * r * 1.08, tz = Math.sin(a) * r * 0.85;
      const tr = new T.Mesh(new T.CylinderGeometry(0.25, 0.35, 3.2, 5), treeTrunk);
      tr.position.set(tx, 1.6, tz);
      const cr = new T.Mesh(new T.SphereGeometry(2.4 + (i % 2) * 0.6, 6, 5), treeCrown);
      cr.position.set(tx, 4.4, tz);
      grp.add(tr, cr);
    }
    // Distant city skyline silhouettes + animated exterior vehicles circling the stadium boulevard!
    const bldgMat = new T.MeshLambertMaterial({ color: st.night ? 0x10182b : 0x6c7a8c, emissive: st.night ? 0x1a2644 : 0x000000, emissiveIntensity: 0.6 });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.1;
      const bh = 18 + (i * 13) % 34;
      const bw = 12 + (i * 7) % 10;
      const bldg = new T.Mesh(new T.BoxGeometry(bw, bh, bw), bldgMat);
      bldg.position.set(Math.cos(a) * 165, bh / 2, Math.sin(a) * 145);
      grp.add(bldg);
    }
    const carMatA = new T.MeshBasicMaterial({ color: 0xfff2c2 });
    const carMatB = new T.MeshBasicMaterial({ color: 0xff3b3b });
    for (let i = 0; i < 8; i++) {
      const car = new T.Mesh(new T.BoxGeometry(3.2, 1.3, 1.7), i % 2 ? carMatA : carMatB);
      car.userData.noShadow = true;
      grp.add(car);
      exteriorCars.push({ mesh: car, ang: (i / 8) * Math.PI * 2, speed: (i % 2 ? 1 : -1) * (0.09 + (i % 3) * 0.02), r: i % 2 ? 112 : 118 });
    }

    return grp;
  }

  // ---------------- Goals with Dynamic Deforming 3D Hexagonal/Square Nets ----------------
  function buildGoal(sign) {
    const grp = new T.Group();
    const postMat = new T.MeshLambertMaterial({ color: 0xf6f8fc });
    const gw = F.goalHalf, gh = F.goalH, depth = F.goalDepth || 2.1;
    const postGeo = new T.CylinderGeometry(F.postR, F.postR, gh, 10);
    for (const s of [-1, 1]) {
      const post = new T.Mesh(postGeo, postMat);
      post.position.set(0, gh / 2, s * gw);
      post.castShadow = true;
      grp.add(post);
    }
    const bar = new T.Mesh(new T.CylinderGeometry(F.postR, F.postR, gw * 2 + F.postR * 2, 10), postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, gh, 0);
    bar.castShadow = true;
    grp.add(bar);

    const netBase = netTexture();
    const netFor = (w2, h2) => {
      const t2 = netBase.clone();
      t2.needsUpdate = true;
      t2.wrapS = t2.wrapT = T.RepeatWrapping;
      t2.repeat.set(Math.max(1, w2 / 0.75), Math.max(1, h2 / 0.75));
      return new T.MeshLambertMaterial({
        map: t2, transparent: true, side: T.DoubleSide, opacity: 0.94, depthWrite: false,
        emissive: 0xffffff, emissiveMap: t2, emissiveIntensity: 0.20
      });
    };

    const backGeo = new T.PlaneGeometry(gw * 2, gh, 14, 7);
    const bp = backGeo.getAttribute('position');
    const restZ = new Float32Array(bp.count);
    for (let i = 0; i < bp.count; i++) {
      const u = bp.getX(i) / (gw * 2), v = bp.getY(i) / gh;
      const sag = -0.24 * Math.sin((u + 0.5) * Math.PI) * Math.sin((v + 0.5) * Math.PI);
      bp.setZ(i, sag);
      restZ[i] = sag;
    }
    bp.needsUpdate = true;
    const back = new T.Mesh(backGeo, netFor(gw * 2, gh));
    back.rotation.y = Math.PI / 2;
    back.position.set(sign * depth, gh / 2, 0);
    grp.add(back);

    for (const s of [-1, 1]) {
      const side = new T.Mesh(new T.PlaneGeometry(depth, gh, 4, 4), netFor(depth, gh));
      side.position.set(sign * depth / 2, gh / 2, s * gw);
      grp.add(side);
    }
    const top = new T.Mesh(new T.PlaneGeometry(depth, gw * 2, 4, 8), netFor(depth, gw * 2));
    top.rotation.x = Math.PI / 2;
    top.position.set(sign * depth / 2, gh, 0);
    grp.add(top);

    // Classic 90s stanchion net supports & bottom tension bar
    const supMat = new T.MeshLambertMaterial({ color: 0xc8d0dc });
    for (const s of [-1, 1]) {
      const up = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, gh, 6), supMat);
      up.position.set(sign * depth, gh / 2, s * gw);
      const topRod = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, depth, 5), supMat);
      topRod.rotation.z = Math.PI / 2;
      topRod.position.set(sign * depth / 2, gh, s * gw);
      grp.add(up, topRod);
    }
    const backBar = new T.Mesh(new T.CylinderGeometry(0.038, 0.038, gw * 2, 6), supMat);
    backBar.rotation.x = Math.PI / 2;
    backBar.position.set(sign * depth, 0.04, 0);
    grp.add(backBar);

    grp.position.x = sign * F.HL;
    goalNets[sign < 0 ? 0 : 1] = { backGeo, restZ, sign, gw, gh };
    return grp;
  }

  function updateGoalNetRipple(idx, amt, hitPos, now) {
    const net = goalNets[idx];
    if (!net) return;
    const bp = net.backGeo.getAttribute('position');
    if (amt <= 0.005) {
      if (net.wasActive) {
        for (let i = 0; i < bp.count; i++) bp.setZ(i, net.restZ[i]);
        bp.needsUpdate = true;
        net.wasActive = false;
      }
      return;
    }
    net.wasActive = true;
    const hy = -(hitPos ? hitPos.y : 0); // Plane local X maps to world Z = -sim.y (with rotation.y = PI/2)
    const hz = (hitPos ? hitPos.z : 1.2) - net.gh / 2;
    for (let i = 0; i < bp.count; i++) {
      const lx = bp.getX(i), ly = bp.getY(i);
      const d = Math.hypot(lx - hy, ly - hz);
      const bell = Math.exp(-d * d * 0.42);
      const wave = Math.sin(now * 26 - d * 3.5) * amt * 0.58 * bell + net.sign * amt * 0.45 * bell;
      bp.setZ(i, net.restZ[i] - net.sign * wave);
    }
    bp.needsUpdate = true;
  }

  function cornerFlag(x, z, col) {
    const grp = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 1.55, 6), new T.MeshLambertMaterial({ color: '#f5f5f5' }));
    pole.position.y = 0.775;
    grp.add(pole);
    const flag = new T.Mesh(new T.PlaneGeometry(0.52, 0.36), new T.MeshLambertMaterial({ color: col, side: T.DoubleSide }));
    flag.position.set(0.26, 1.38, 0);
    grp.add(flag);
    grp.position.set(x, 0, z);
    return grp;
  }

  // ---------------- Camera Presets, Cutscenes & Instant Replay System ----------------
  const CAM_MODES = [
    { id: 'BROADCAST', sideOn: true, height: 12.2, standOff: 9.0, pan: 0.86, zoom: 0.36, fov: 30 },
    { id: 'TELE WIDE', sideOn: true, height: 16.5, standOff: 12.5, pan: 0.82, zoom: 0.30, fov: 26 },
    { id: 'PITCH CLOSE', sideOn: true, height: 8.2, standOff: 5.5, pan: 0.94, zoom: 0.48, fov: 36 },
    { id: 'PRO BEHIND', dist: 13.5, height: 7.8, side: 4.5, ahead: 5.5, zoom: 0.44, lookY: 1.8, fov: 42 },
    { id: 'TACTICAL TOP', top: true, height: 88, fov: 46 }
  ];

  // Instant Replay Ring Buffer (stores 240 snapshots = 4.0 seconds of 60Hz action, isolated per matchId #21!)
  const REPLAY_LEN = 240;
  const replayBuf = [];
  let replayActive = false, replayIdx = 0, replaySpeed = 0.62, replayGoalPos = { x: 52.5, y: 0 }, replayAngle = 0, lastReplayMatchId = -1;

  function recordReplayFrame(m) {
    if (!m) return;
    if (m.matchId !== lastReplayMatchId) {
      lastReplayMatchId = m.matchId;
      replayBuf.length = 0;
      replayActive = false;
    }
    if (replayActive || (m.state !== 'play' && m.state !== 'shootout')) return;
    const pSnap = new Float32Array(m.players.length * 7);
    for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i], o = i * 7;
      pSnap[o] = p.x; pSnap[o + 1] = p.y; pSnap[o + 2] = p.z || 0;
      pSnap[o + 3] = p.facing; pSnap[o + 4] = Math.hypot(p.vx, p.vy);
      let code = 0, prog = 0.5;
      if (p.dive > 0) { code = 10 + (p.diveSide > 0 ? 1 : 0); prog = 1 - p.dive / 0.62; }
      else if (p.slide > 0) { code = 5; prog = 1 - p.slide / 0.52; }
      else if (p.headerAnim > 0) { code = 4; prog = 1 - p.headerAnim / 0.42; }
      else if (p.throwAnim > 0) { code = 7; prog = 1 - p.throwAnim / 0.60; }
      else if (p.kickAnim > 0) {
        const dur = p.kickKind === 'shot' ? 0.38 : 0.32;
        code = p.kickKind === 'shot' ? 1 : p.kickKind === 'cross' ? 3 : p.kickKind === 'throw' ? 7 : 2;
        prog = 1 - p.kickAnim / dur;
      } else if (p.fall > 0) { code = 6; prog = 1 - p.fall / 0.95; }
      pSnap[o + 5] = code;
      pSnap[o + 6] = Math.max(0, Math.min(1, prog));
    }
    const b = m.ball;
    replayBuf.push({
      bx: b.x, by: b.y, bz: b.z, bvx: b.vx, bvy: b.vy,
      p: pSnap
    });
    if (replayBuf.length > REPLAY_LEN) replayBuf.shift();
  }

  function startReplay(goalX, goalY) {
    if (replayBuf.length < 30) return false;
    replayActive = true;
    replayIdx = Math.max(0, replayBuf.length - 155); // rewind ~2.6s before the goal!
    replaySpeed = 0.62; // dramatic broadcast slow-motion!
    replayGoalPos = { x: goalX || 52.5, y: goalY || 0 };
    replayAngle = (replayAngle + 1) % 2;
    return true;
  }

  function stopReplay() {
    replayActive = false;
  }

  // ---------------- Quality Ladder & LOD ----------------
  let quality = 0;
  const PIX_BUDGET = [1250000, 900000, 660000, 460000];
  const CROWD_FRAC = [1, 0.85, 0.45, 0.15];

  function applyRes() {
    if (!renderer) return;
    const dprMax = Math.min(2, g.devicePixelRatio || 1);
    const budget = PIX_BUDGET[quality] || 660000;
    const fit = Math.sqrt(budget / Math.max(1, W * H));
    const dpr = Math.max(0.65, Math.min(dprMax, fit));
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
  }
  function applyCrowd() {
    const f = CROWD_FRAC[quality] == null ? 1 : CROWD_FRAC[quality];
    for (const c of crowdMeshes) c.mesh.count = Math.max(0, Math.floor(c.full * f));
    for (const f2 of crowdFlagMeshes) f2.visible = quality < 3;
  }
  function applyBlob() {
    for (const mdl of players3) {
      const ud = mdl && mdl.userData;
      if (ud && ud.blob) {
        ud.blob.material.opacity = quality === 0 ? 0.24 : 0.46;
        const sc = quality === 0 ? 0.80 : 1.02;
        ud.blob.scale.set(sc, sc, 1);
        ud.blob.position.x = quality === 0 ? 0 : 0.18;
        ud.blob.position.z = quality === 0 ? 0 : -0.16;
      }
    }
  }
  function setQuality(q) {
    q = Math.max(0, Math.min(3, q | 0));
    if (q === quality) return quality;
    const shadowsChanging = (q === 0) !== (quality === 0);
    quality = q;
    if (!renderer) return quality;
    applyRes();
    renderer.shadowMap.enabled = q === 0;
    if (scene) scene.traverse((o) => { if (o.isMesh && !o.userData.noShadow) o.castShadow = q === 0; });
    if (shadowsChanging && scene) scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    applyCrowd();
    applyBlob();
    return quality;
  }
  function setQualityNow() { const q = quality; quality = -1; setQuality(q); }

  function init(canvas, w, h) {
    W = w; H = h;
    renderer = new T.WebGLRenderer({
      canvas, antialias: !LOW, powerPreference: 'high-performance',
      preserveDrawingBuffer: !!g.__WE_CAPTURE, stencil: false
    });
    if ('outputColorSpace' in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.shadowMap.type = LOW ? T.PCFShadowMap : T.PCFSoftShadowMap;
    if (T.ACESFilmicToneMapping) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.38;
    }
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(30, W / H, 0.3, 450);
    quality = LOW ? 1 : 0;
    renderer.shadowMap.enabled = quality === 0;
    applyRes();
    ready = true;
    return true;
  }

  let builtKey = '';
  let rain = null, rainPos = null;

  function buildScene(m) {
    while (scene.children.length) scene.remove(scene.children[0]);
    replayBuf.length = 0;
    replayActive = false;

    const st = g.WE.STADIUMS[m.stadium] || g.WE.STADIUMS[0];
    const skyCol = new T.Color(st.skyTop || '#081022');
    scene.background = skyCol;
    scene.fog = new T.Fog(skyCol.getHex(), 135, 340);

    // Sky dome gradient so daytime & sunset skies look rich and natural!
    const skyTex = makeTexture(32, 256, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, st.skyTop || '#0a1428');
      gr.addColorStop(0.58, st.skyBot || '#243b6b');
      gr.addColorStop(1, '#101620');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    const skyDome = new T.Mesh(new T.SphereGeometry(310, 16, 12), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false }));
    skyDome.userData.noShadow = true;
    scene.add(skyDome);

    const hemi = new T.HemisphereLight(st.night ? 0xd0e4ff : 0xffffff, st.night ? 0x364a64 : 0x4e6e3a, st.night ? 0.96 : 1.08);
    scene.add(hemi);

    const dir = new T.DirectionalLight(st.night ? 0xfff8e8 : 0xfffaf0, st.night ? 1.28 : 1.35);
    dir.position.set(-24, 55, 22);
    dir.castShadow = quality === 0;
    const shSize = LOW ? 1024 : 2048;
    dir.shadow.mapSize.set(shSize, shSize);
    const shR = LOW ? 16 : 22;
    dir.shadow.camera.left = -shR; dir.shadow.camera.right = shR;
    dir.shadow.camera.top = shR; dir.shadow.camera.bottom = -shR;
    dir.shadow.camera.near = 1; dir.shadow.camera.far = 140;
    dir.shadow.camera.updateProjectionMatrix();
    dir.shadow.bias = -0.0004;
    dir.shadow.normalBias = 0.022;
    scene.add(dir, dir.target);
    shadowLight = dir;

    const fill = new T.DirectionalLight(st.night ? 0xb8d4ff : 0xe4f0ff, 0.45);
    fill.position.set(40, 30, -30);
    const rim = new T.DirectionalLight(0xd8ecff, st.night ? 0.42 : 0.32);
    rim.position.set(0, 28, 60);
    scene.add(fill, rim);

    // Pitch + grass detail shader
    const detail = grassDetail();
    const pitchMat = new T.MeshLambertMaterial({ map: grassTexture(st) });
    pitchMat.onBeforeCompile = (sh) => {
      sh.uniforms.detailMap = { value: detail };
      sh.vertexShader = 'varying vec2 vGrassUv;\n' +
        sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvGrassUv = uv * vec2(26.0, 17.0);');
      sh.fragmentShader = 'uniform sampler2D detailMap;\nvarying vec2 vGrassUv;\n' +
        sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb *= texture2D(detailMap, vGrassUv).rgb * 1.48;');
    };
    pitchMat.customProgramCacheKey = () => 'we-grass';
    const pitch = new T.Mesh(new T.PlaneGeometry(105, 68), pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    // Olympic Running Track & Arena Floor around the pitch!
    const surround = new T.Mesh(new T.PlaneGeometry(190, 140), new T.MeshLambertMaterial({ map: surroundTrackTexture(st) }));
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.04;
    surround.receiveShadow = true;
    scene.add(surround);
    const outerGround = new T.Mesh(new T.PlaneGeometry(520, 520), new T.MeshLambertMaterial({ color: st.night ? 0x111620 : 0x2a3328 }));
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.08;
    outerGround.userData.noShadow = true;
    scene.add(outerGround);

    scene.add(buildStadium(st, m.teams[0], m.teams[1]));
    scene.add(buildGoal(-1));
    scene.add(buildGoal(1));
    scene.add(cornerFlag(-F.HL, -F.HW, st.accent || '#e04b4b'));
    scene.add(cornerFlag(-F.HL, F.HW, st.accent || '#e04b4b'));
    scene.add(cornerFlag(F.HL, -F.HW, st.accent || '#e04b4b'));
    scene.add(cornerFlag(F.HL, F.HW, st.accent || '#e04b4b'));

    rain = null;
    if (st.weather === 'rain') {
      const n = LOW ? 500 : 900;
      const geo = new T.BufferGeometry();
      rainPos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const x = (Math.random() - 0.5) * 120, y = Math.random() * 32, z = (Math.random() - 0.5) * 120;
        rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z;
        rainPos[i * 6 + 3] = x + 0.12; rainPos[i * 6 + 4] = y - 0.85; rainPos[i * 6 + 5] = z;
      }
      geo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
      rain = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xbcd4ff, transparent: true, opacity: 0.34 }));
      rain.frustumCulled = false;
      scene.add(rain);
    }

    ballMesh = new T.Mesh(new T.SphereGeometry(F.ballR, 16, 12), new T.MeshPhongMaterial({ map: ballTexture(m.ballStyle || 0), shininess: 32, specular: new T.Color(0x404550) }));
    ballMesh.castShadow = true;
    scene.add(ballMesh);
    if (!blobTex) blobTex = contactTexture();
    const ballShadow = new T.Mesh(
      new T.PlaneGeometry(0.46, 0.46),
      new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.018;
    ballMesh.userData.shadow = ballShadow;
    scene.add(ballShadow);

    offsideLine = new T.Mesh(new T.BoxGeometry(0.14, 0.02, F.HW * 2),
      new T.MeshBasicMaterial({ color: 0xff2f4a, transparent: true, opacity: 0.95 }));
    offsideLine.visible = false;
    scene.add(offsideLine);
    offsideZone = new T.Mesh(new T.PlaneGeometry(1, F.HW * 2),
      new T.MeshBasicMaterial({ color: 0xff2f4a, transparent: true, opacity: 0.10, depthWrite: false }));
    offsideZone.rotation.x = -Math.PI / 2;
    offsideZone.visible = false;
    offsideZone.renderOrder = 2;
    scene.add(offsideZone);

    // 22 Skinned Players (using resolved match kits to prevent colour clashes!)
    players3 = [];
    for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i];
      const kit = m.kits ? m.kits[p.team] : m.teams[p.team];
      const model = makeSkinned(p, m.teams[p.team], kit);
      scene.add(model);
      players3.push(model);
    }

    // Skinned Referee + Yellow/Red Card prop in right hand!
    const refKit = { shirt: '#14161c', shirt2: '#f5f5f5', shorts: '#101216', socks: '#101216', gk: '#14161c' };
    const refSpec = { isGK: false, height: 179, build: 1, look: { sk: 2, hr: 2, hc: 1, bd: 0, eye: 1 }, number: 0, facing: 0 };
    refModel = makeSkinned(refSpec, refKit, refKit);
    refCardMesh = new T.Mesh(new T.PlaneGeometry(0.09, 0.13), new T.MeshBasicMaterial({ color: 0xffea00, side: T.DoubleSide }));
    refCardMesh.position.set(-0.20, 2.08, 0.18);
    refCardMesh.visible = false;
    refModel.add(refCardMesh);
    scene.add(refModel);

    // Law 6: Two Skinned Assistant Referees (Linesmen) with checkered touchline flags!
    linesmen3 = [];
    for (let li = 0; li < 2; li++) {
      const lmModel = makeSkinned({ isGK: false, height: 177, build: 0, look: { sk: 1 + li * 2, hr: 2, hc: 0, bd: 0, eye: 0 }, number: 0 }, refKit, refKit);
      const flagGrp = new T.Group();
      const stick = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.55, 5), new T.MeshLambertMaterial({ color: 0xeeeeee }));
      stick.position.y = 0.25;
      const cloth = new T.Mesh(new T.PlaneGeometry(0.36, 0.26), new T.MeshBasicMaterial({ color: li === 0 ? 0xff3d00 : 0xffd600, side: T.DoubleSide }));
      cloth.position.set(0.18, 0.42, 0);
      flagGrp.add(stick, cloth);
      flagGrp.position.set(0.26, 1.15, 0.18);
      lmModel.add(flagGrp);
      lmModel.userData.flagGrp = flagGrp;
      scene.add(lmModel);
      linesmen3.push(lmModel);
    }

    setQualityNow();
    // Build key includes squad signatures so substitutions rebuild changed player appearance cleanly
    builtKey = m.teamA + ':' + m.teamB + ':' + m.stadium + ':' + (m.ballStyle || 0) + ':' + (m.subsUsed ? m.subsUsed.join(',') : '0,0');
    camPos.set(0, 13, -(F.HW + 9.0));
    lastT = 0;
  }

  const _pv = new T.Vector3();

  function stickToPitch(sx, sy, px, py) {
    if (!camera || !ready) return { x: sx, y: -sy };
    const h = 0.8;
    _pv.set(px, 1.0, -py).project(camera); const x0 = _pv.x, y0 = _pv.y;
    _pv.set(px + h, 1.0, -py).project(camera); const ax = _pv.x - x0, ay = _pv.y - y0;
    _pv.set(px, 1.0, -(py + h)).project(camera); const bx = _pv.x - x0, by = _pv.y - y0;
    const det = ax * by - bx * ay;
    if (!isFinite(det) || Math.abs(det) < 1e-12) return { x: sx, y: -sy };
    const tx = sx, ty = -sy;
    const wx = (tx * by - bx * ty) / det;
    const wy = (ax * ty - tx * ay) / det;
    const l = Math.hypot(wx, wy);
    if (!isFinite(l) || l < 1e-9) return { x: sx, y: -sy };
    return { x: wx / l, y: wy / l };
  }

  function groundBasis() {
    if (!camera || !ready) return { rx: 1, ry: 0, ux: 0, uy: -1 };
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    const rx = e[0], rz = e[2], ux = e[4], uz = e[6];
    const rl = Math.hypot(rx, rz) || 1, ul = Math.hypot(ux, uz) || 1;
    return { rx: rx / rl, ry: -rz / rl, ux: ux / ul, uy: -uz / ul };
  }

  function project(x, y, z) {
    if (!camera || !ready) return null;
    _pv.set(x, y, z).project(camera);
    const vis = _pv.z > -1 && _pv.z < 1 && _pv.x >= -1 && _pv.x <= 1 && _pv.y >= -1 && _pv.y <= 1;
    return { x: (_pv.x * 0.5 + 0.5) * W, y: (-_pv.y * 0.5 + 0.5) * H, visible: vis };
  }

  function angleLerp(a, b, k) {
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * k;
  }

  // Animate a skinned player using interpolated render coordinates `(rx, ry, rz)` and LOD distance!
  function animateSkinned(mdl, p, dt, m, rx, ry, rz) {
    const ud = mdl.userData, body = ud.body;
    const sp = Math.hypot(p.vx, p.vy);
    mdl.position.set(rx, rz, -ry);

    // Distance-based LOD switching (cuts skinned triangle count by ~65% on distant players!)
    const camDist = Math.hypot(camPos.x - rx, camPos.z - (-ry));
    const lodCut = quality >= 2 ? 18 : (LOW ? 22 : 28);
    body.setLod(camDist > lodCut && m.state === 'play' && !replayActive && !photoCam ? 1 : 0);

    const want = sp > 0.60 ? Math.atan2(p.vy, p.vx) : (p.facing || 0);
    const turn = sp > 0.60 ? Math.min(1, dt * (9 + sp * 0.9)) : Math.min(1, dt * 7);
    ud.heading = angleLerp(ud.heading, want, turn);
    mdl.rotation.y = ud.heading + ud.faceOffset;

    const k = { speed: sp, dt };
    const bb = m && m.ball;
    if (bb) {
      const dx = bb.x - rx, dz = -(bb.y - ry);
      const dist = Math.hypot(dx, dz);
      if (dist < 26) {
        const ballYaw = Math.atan2(dx, dz);
        let rel = ballYaw - (ud.heading + ud.faceOffset);
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        k.look = Math.max(-1.05, Math.min(1.05, rel)) * Math.min(1, 1.6 - dist / 26);
      }
    }
    if (bb && p.kickAnim > 0) {
      const dx = bb.x - rx, dz = -(bb.y - ry);
      const rel2 = Math.atan2(dx, dz) - (ud.heading + ud.faceOffset);
      k.side = Math.sin(rel2) > 0.12 ? 'R' : Math.sin(rel2) < -0.12 ? 'L' : 'R';
    }

    if (p.fall > 0) { k.action = 'fall'; k.t = 1 - p.fall / 0.95; k.dir = 1; }
    else if (p.dive > 0) { k.action = 'dive'; k.t = 1 - p.dive / 0.62; k.dir = p.diveSide || 1; k.high = p.diveHigh ? 0.92 : 0.35; }
    else if (p.slide > 0) { k.action = 'slide'; k.t = 1 - p.slide / 0.52; }
    else if (p.headerAnim > 0) { k.action = 'header'; k.t = 1 - p.headerAnim / 0.42; }
    else if (p.jumpAnim > 0) { k.action = 'jump'; k.t = 1 - p.jumpAnim / 0.52; }
    else if (p.tackle > 0) { k.action = 'tackle'; k.t = 1 - p.tackle / 0.34; }
    else if (p.kickAnim > 0) {
      const dur = p.kickKind === 'shot' ? 0.38 : 0.32;
      k.t = 1 - p.kickAnim / dur;
      k.action = p.kickKind === 'shot' ? 'kick' : p.kickKind === 'throw' ? 'throw'
        : p.kickKind === 'cross' ? 'chip' : 'pass';
      k.side = k.side || 'R';
    } else if (m && m.state === 'restart' && m.restartInfo && m.restartInfo.kind === 'throwin' && m.restartInfo.taker === p) {
      k.action = 'throw'; k.t = 0.22;
    } else if (p.throwAnim > 0) { k.action = 'throw'; k.t = 0.22 + (1 - p.throwAnim / 0.60) * 0.78; }
    else if (p.receive > 0) { k.action = 'receive'; k.t = 1 - p.receive / (p.receiveHigh ? 0.44 : 0.28); k.high = p.receiveHigh ? 1 : 0; }
    else if (p.containing > 0.10 && sp < 4.2) { k.action = 'contain'; k.t = 0.5; }
    else if (m && m.state === 'goal' && m.goalTeam === p.team && sp < 1.8) { k.action = 'celebrate'; k.t = 1 - (m.celebrate || 0) / 4.6; }
    else if (m && m.state === 'goal' && m.goalTeam !== p.team && sp < 1.5) { k.action = 'dejected'; k.t = 1 - (m.celebrate || 0) / 4.6; }
    else if (m && m.state === 'fulltime') {
      const win = m.score[0] !== m.score[1] ? (m.score[0] > m.score[1] ? 0 : 1) : (m.psoScore[0] > m.psoScore[1] ? 0 : 1);
      k.action = p.team === win ? 'celebrate' : 'dejected';
      k.t = 0.8;
    } else if (p.isGK && bb && bb.owner === p && !p.feetOnly) {
      k.action = 'keeperHold';
    }
    body.apply(dt, k);
  }

  let photoCam = null;

  function updateCamera(m, dt, bx, by, bz) {
    if (photoCam) {
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - (photoCam[6] || 42)) > 0.01) { camera.fov = photoCam[6] || 42; camera.updateProjectionMatrix(); }
      camera.position.set(photoCam[0], photoCam[1], photoCam[2]);
      camera.lookAt(new T.Vector3(photoCam[3], photoCam[4], photoCam[5]));
      camera.updateMatrixWorld(true);
      return;
    }

    // 0. Pre-Match Cinematic Stadium Entrance Sweep (before opening kickoff whistle!)
    if (m.state === 'kickoff' && m.clock < 0.05 && m.half === 1 && m.score[0] === 0 && m.score[1] === 0 && m.stateTimer > 0.15) {
      const t = Math.max(0, Math.min(1, 1 - m.stateTimer / 1.6));
      const ang = -1.25 + t * 1.15;
      const rad = 54 - t * 16;
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - 38) > 0.1) { camera.fov = 38; camera.updateProjectionMatrix(); }
      camera.position.set(Math.sin(ang) * rad, 24 - t * 10, -Math.cos(ang) * rad);
      camera.lookAt(new T.Vector3(0, 1.5, 0));
      camera.updateMatrixWorld(true);
      return;
    }

    // 1. Multi-Angle Cinematic Instant Replay (3 Broadcast Angles: Striker Follow -> Behind-Net Goal Cam -> Sweeping Hero Arc!)
    if (replayActive) {
      camera.up.set(0, 1, 0);
      const prog = replayBuf.length > 1 ? (replayIdx / (replayBuf.length - 1)) : 0;
      const sgn = Math.sign(replayGoalPos.x || 1);
      if (prog < 0.36) {
        if (Math.abs(camera.fov - 34) > 0.1) { camera.fov = 34; camera.updateProjectionMatrix(); }
        camPos.set(bx - sgn * 14, 4.2, -by - 8.5 + prog * 18);
      } else if (prog < 0.70) {
        if (Math.abs(camera.fov - 38) > 0.1) { camera.fov = 38; camera.updateProjectionMatrix(); }
        camPos.set(sgn * (F.HL + 5.8), 2.4, sgn * 4.8);
      } else {
        if (Math.abs(camera.fov - 32) > 0.1) { camera.fov = 32; camera.updateProjectionMatrix(); }
        const orb = (prog - 0.70) * 6.5;
        camPos.set(bx + Math.cos(orb) * 11, 3.8, -by + Math.sin(orb) * 11);
      }
      camera.position.copy(camPos);
      camLook.set(bx, Math.max(0.6, bz), -by);
      camera.lookAt(camLook);
      camera.updateMatrixWorld(true);
      return;
    }

    // 2. Card Cutscene Camera (dramatic close-up on referee showing Yellow/Red card!)
    if (m.cardCutscene && m.cardCutscene.timer > 0.35) {
      const cc = m.cardCutscene;
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - 32) > 0.1) { camera.fov = 32; camera.updateProjectionMatrix(); }
      const rx = m.ref.x, rz = -m.ref.y;
      camera.position.set(rx + 3.4, 1.85, rz - 3.6);
      camera.lookAt(new T.Vector3(rx, 1.45, rz));
      camera.updateMatrixWorld(true);
      return;
    }

    // 3. Penalty Kick / Shootout Behind-Taker Camera!
    if ((m.state === 'restart' && m.restartInfo && m.restartInfo.kind === 'penalty') || m.state === 'shootout') {
      const team = m.state === 'shootout' ? m.pso.team : m.restartInfo.team;
      const d = m.dir[team];
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - 35) > 0.1) { camera.fov = 35; camera.updateProjectionMatrix(); }
      const desX = (d * (F.HL - F.penSpot)) - d * 9.5;
      camera.position.set(desX, 3.6, 1.2);
      camera.lookAt(new T.Vector3(d * F.HL, 1.35, 0));
      camera.updateMatrixWorld(true);
      return;
    }

    // 4. Goal Celebration Close-Up Camera (tracks scorer celebrating!)
    if (m.state === 'goal' && m.celebrate > 1.4 && m.goalScorer) {
      const sc = m.goalScorer;
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - 34) > 0.1) { camera.fov = 34; camera.updateProjectionMatrix(); }
      const sx = sc.x, sz = -sc.y;
      camPos.x += (sx - m.dir[sc.team] * 5.8 - camPos.x) * Math.min(1, dt * 6);
      camPos.y += (2.4 - camPos.y) * Math.min(1, dt * 6);
      camPos.z += (sz - 5.2 - camPos.z) * Math.min(1, dt * 6);
      camera.position.copy(camPos);
      camera.lookAt(new T.Vector3(sx, 1.3, sz));
      camera.updateMatrixWorld(true);
      return;
    }

    // 5. Standard Broadcast / Preset Gameplay Cameras
    const sp = Math.hypot(m.ball.vx, m.ball.vy);
    const cfg = CAM_MODES[(m.camMode || 0) % CAM_MODES.length] || CAM_MODES[0];
    const wantFov = cfg.fov || 30;
    if (Math.abs(camera.fov - wantFov) > 0.01) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
    const wz = -by;
    let desX, desY, desZ;
    if (cfg.top) {
      desY = cfg.height; desX = bx * 0.7; desZ = wz * 0.5;
      camera.up.set(0, 0, -1);
    } else if (cfg.sideOn) {
      camera.up.set(0, 1, 0);
      desY = cfg.height * (1 + 0.05 * Math.min(1, sp / 28));
      desX = Math.max(-34, Math.min(34, bx * cfg.pan));
      desZ = -(F.HW + cfg.standOff + wz * 0.08);
    } else {
      camera.up.set(0, 1, 0);
      const dUser = m.dir[m.userTeam];
      const deep = Math.min(1, Math.abs(bx) / 52.5);
      desY = cfg.height * (1 + 0.15 * deep);
      desX = Math.max(-44, Math.min(44, bx - dUser * cfg.dist));
      desZ = Math.max(-32, Math.min(32, wz * 0.65 + cfg.side));
    }
    const kPos = 1 - Math.exp(-dt * 6.5);
    const kLook = 1 - Math.exp(-dt * 16);
    camPos.x += (desX - camPos.x) * kPos;
    camPos.y += (desY - camPos.y) * kPos;
    camPos.z += (desZ - camPos.z) * kPos;
    camera.position.copy(camPos);

    const lookY = Math.max(0.15, bz * 0.45) + (cfg.sideOn ? 1.15 : (cfg.lookY || 0));
    camLook.x += (bx - camLook.x) * kLook;
    camLook.y += (lookY - camLook.y) * kLook;
    camLook.z += (wz * 0.78 - camLook.z) * kLook;
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);

    // Keep fast breaks inside safe frame
    _pv.set(bx, Math.max(0.13, bz), wz).project(camera);
    const off = Math.max(Math.abs(_pv.x), Math.abs(_pv.y));
    if (_pv.z > 1 || off > 0.68) {
      const k = Math.min(1, 0.40 + Math.max(0, off - 0.68) * 1.6);
      camPos.x += (desX - camPos.x) * k;
      camPos.y += (desY - camPos.y) * k;
      camPos.z += (desZ - camPos.z) * k;
      camera.position.copy(camPos);
      camLook.set(bx, lookY, wz * 0.85);
      camera.lookAt(camLook);
      camera.updateMatrixWorld(true);
    }
  }

  // ---------------- Main Render Entry (with Fixed-Timestep Alpha Interpolation!) ----------------
  function render(m, w, h, t, alpha) {
    if (!ready || !m) return false;
    const now = t || (performance.now() / 1000);
    let dt = lastT ? Math.min(0.05, now - lastT) : 1 / 60;
    if (dt <= 0) dt = 1 / 60;
    lastT = now;

    if (w !== W || h !== H) {
      W = w; H = h;
      applyRes();
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
    if (m.matchId !== lastReplayMatchId) {
      lastReplayMatchId = m.matchId;
      replayBuf.length = 0;
      replayActive = false;
    }
    const key = m.teamA + ':' + m.teamB + ':' + m.stadium + ':' + (m.ballStyle || 0) + ':' + (m.subsUsed ? m.subsUsed.join(',') : '0,0');
    if (builtKey !== key || !players3.length) buildScene(m);

    const a = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
    let bx, by, bz;

    if (replayActive && replayBuf.length > 2) {
      const i0 = Math.min(replayBuf.length - 1, Math.floor(replayIdx));
      const i1 = Math.min(replayBuf.length - 1, i0 + 1);
      const frac = replayIdx - i0;
      const f0 = replayBuf[i0], f1 = replayBuf[i1];
      bx = lerp(f0.bx, f1.bx, frac);
      by = lerp(f0.by, f1.by, frac);
      bz = lerp(f0.bz, f1.bz, frac);
      for (let i = 0; i < m.players.length; i++) {
        const mdl = players3[i], p = m.players[i];
        if (!mdl) continue;
        const o = i * 7;
        const rx = lerp(f0.p[o], f1.p[o], frac);
        const ry = lerp(f0.p[o + 1], f1.p[o + 1], frac);
        const rz = lerp(f0.p[o + 2], f1.p[o + 2], frac);
        mdl.visible = rx < 150 && !oldHidden;
        if (!mdl.visible) continue;
        mdl.userData.body.setLod(0);
        mdl.position.set(rx, rz, -ry);
        const hd = angleLerp(f0.p[o + 3], f1.p[o + 3], frac);
        mdl.userData.heading = hd;
        mdl.rotation.y = hd + mdl.userData.faceOffset;
        const code = f0.p[o + 5];
        const prog = lerp(f0.p[o + 6], f1.p[o + 6], frac);
        const rk = { speed: f0.p[o + 4], dt: dt * replaySpeed };
        if (code >= 10) { rk.action = 'dive'; rk.t = prog; rk.dir = code === 11 ? 1 : -1; rk.high = 0.7; }
        else if (code === 1) { rk.action = 'kick'; rk.t = prog; }
        else if (code === 2) { rk.action = 'pass'; rk.t = prog; }
        else if (code === 3) { rk.action = 'chip'; rk.t = prog; }
        else if (code === 4) { rk.action = 'header'; rk.t = prog; }
        else if (code === 5) { rk.action = 'slide'; rk.t = prog; }
        else if (code === 6) { rk.action = 'fall'; rk.t = prog; }
        else if (code === 7) { rk.action = 'throw'; rk.t = prog; }
        mdl.userData.body.apply(dt * replaySpeed, rk);
      }
      ballMesh.position.set(bx, Math.max(F.ballR, bz), -by);
      replayIdx += dt * 60 * replaySpeed;
      if (replayIdx >= replayBuf.length - 1) replayActive = false;
    } else {
      // Live Interpolated Match Render!
      const b = m.ball;
      bx = b.prevX != null ? lerp(b.prevX, b.x, a) : b.x;
      by = b.prevY != null ? lerp(b.prevY, b.y, a) : b.y;
      bz = b.prevZ != null ? lerp(b.prevZ, b.z, a) : b.z;

      for (let i = 0; i < m.players.length; i++) {
        const p = m.players[i], mdl = players3[i];
        if (!mdl) continue;
        mdl.visible = !p.off && !oldHidden;
        if (p.off) continue;
        const rx = p.prevX != null ? lerp(p.prevX, p.x, a) : p.x;
        const ry = p.prevY != null ? lerp(p.prevY, p.y, a) : p.y;
        const rz = p.prevZ != null ? lerp(p.prevZ, p.z || 0, a) : (p.z || 0);
        animateSkinned(mdl, p, dt, m, rx, ry, rz);
      }

      if (b.owner && b.owner.isGK && m.gkHoldTeam >= 0 && !b.owner.feetOnly) {
        const gk = b.owner, gmdl = players3[gk.team * 11 + gk.idx];
        const hd = gmdl ? gmdl.userData.heading : (gk.facing || 0);
        const gx = gk.prevX != null ? lerp(gk.prevX, gk.x, a) : gk.x;
        const gy = gk.prevY != null ? lerp(gk.prevY, gk.y, a) : gk.y;
        ballMesh.position.set(gx + Math.cos(hd) * 0.36, 1.12, -(gy + Math.sin(hd) * 0.36));
      } else {
        ballMesh.position.set(bx, Math.max(F.ballR, bz), -by);
      }
      const bSh = ballMesh.userData.shadow;
      if (bSh) {
        const alt = Math.max(0, ballMesh.position.y - F.ballR);
        const sc = Math.max(0.38, 1.0 - alt * 0.13);
        bSh.position.set(ballMesh.position.x, 0.018, ballMesh.position.z);
        bSh.scale.set(sc, sc, 1);
        bSh.material.opacity = Math.max(0.14, 0.62 - alt * 0.09);
      }
      const bSpd = Math.hypot(b.vx, b.vy);
      if (bSpd > 0.08) {
        // Baseline #4: True 3D rolling axis = cross(UP(0,1,0), vel(vx, 0, -vy)) = (-vy, 0, -vx)
        const ax = -b.vy / bSpd, az = -b.vx / bSpd;
        _pv.set(ax, 0, az).normalize();
        ballMesh.rotateOnWorldAxis(_pv, (bSpd * dt) / Math.max(0.08, F.ballR));
      }
    }

    // Dynamic 3D Net Ripple when goals are scored!
    if (m.netHit) {
      updateGoalNetRipple(0, m.netHit[0] || 0, m.netHitPos && m.netHitPos[0], now);
      updateGoalNetRipple(1, m.netHit[1] || 0, m.netHitPos && m.netHitPos[1], now);
    }

    // Referee & Card Cutscene Animation
    if (refModel && m.ref) {
      refModel.visible = !oldHidden;
      const rx = m.ref.prevX != null ? lerp(m.ref.prevX, m.ref.x, a) : m.ref.x;
      const ry = m.ref.prevY != null ? lerp(m.ref.prevY, m.ref.y, a) : m.ref.y;
      const rsp = Math.hypot(m.ref.x - (m.ref.prevX || m.ref.x), m.ref.y - (m.ref.prevY || m.ref.y)) * 60;
      refModel.position.set(rx, 0, -ry);
      refModel.userData.heading = angleLerp(refModel.userData.heading, m.ref.facing || 0, Math.min(1, dt * 8));
      refModel.rotation.y = refModel.userData.heading + refModel.userData.faceOffset;
      const showCard = !!(m.cardCutscene && m.cardCutscene.timer > 0);
      if (refCardMesh) {
        refCardMesh.visible = showCard;
        if (showCard) refCardMesh.material.color.setHex(m.cardCutscene.card === 'red' ? 0xff1744 : 0xffea00);
      }
      refModel.userData.body.apply(dt, showCard ? { action: 'cardShow', speed: 0 } : { speed: rsp });
    }

    // Assistant Referees (Linesmen) running touchlines & raising offside/throw-in flags!
    if (m.linesmen && linesmen3.length === 2) {
      for (let li = 0; li < 2; li++) {
        const lm = m.linesmen[li], lmdl = linesmen3[li];
        if (!lm || !lmdl) continue;
        lmdl.visible = !oldHidden;
        const lx = lm.prevX != null ? lerp(lm.prevX, lm.x, a) : lm.x;
        const lsp = Math.abs(lm.x - (lm.prevX || lm.x)) * 60;
        lmdl.position.set(lx, 0, -lm.y);
        const facePitch = li === 0 ? -Math.PI / 2 : Math.PI / 2;
        lmdl.rotation.y = facePitch + lmdl.userData.faceOffset;
        lmdl.userData.body.setLod(quality >= 2 ? 1 : 0);
        lmdl.userData.body.apply(dt, { speed: lsp });
        if (lmdl.userData.flagGrp) {
          lmdl.userData.flagGrp.rotation.x = lm.flagUp > 0 ? -1.15 : 0.65;
        }
      }
    }

    // Offside line visualization
    if (offsideLine) {
      const of = m.offsideFlag;
      const show = !!(of && of.player);
      offsideGlow += ((show ? 1 : 0) - offsideGlow) * Math.min(1, dt * 8);
      offsideLine.visible = offsideZone.visible = offsideGlow > 0.02;
      if (show) {
        const gx = m.dir[of.team] * F.HL;
        const w2 = Math.abs(gx - of.x);
        offsideLine.position.set(of.x, 0.035, 0);
        offsideZone.scale.set(Math.max(0.4, w2), 1, 1);
        offsideZone.position.set((of.x + gx) / 2, 0.03, 0);
      }
      offsideLine.material.opacity = 0.92 * offsideGlow;
      offsideZone.material.opacity = 0.10 * offsideGlow;
    }

    updateCamera(m, dt, bx, by, bz);

    if (shadowLight && quality === 0) {
      shadowLight.position.set(bx - 24, 55, -by + 22);
      shadowLight.target.position.set(bx, 0, -by);
      shadowLight.target.updateMatrixWorld();
    }

    // Animate 3D Crowd excitement, waving flags, floodlight halos, rain & exterior traffic!
    if (crowdShaderUniforms) {
      crowdShaderUniforms.uTime.value = now;
      const nearBox = Math.min(1, Math.max(0, (Math.abs(bx) - 28) / 22));
      const goalRoar = m.state === 'goal' ? 1.0 : m.state === 'fulltime' ? 0.85 : 0;
      const targetExcite = Math.min(1, 0.12 + nearBox * 0.35 + goalRoar * 0.90);
      crowdShaderUniforms.uExcite.value += (targetExcite - crowdShaderUniforms.uExcite.value) * Math.min(1, dt * 4);
    }

    if (flagSets.length && quality < 3) {
      const fast = m.state === 'goal' ? 2.0 : 1.0;
      for (const fs of flagSets) {
        for (let i = 0; i < fs.bases.length; i++) {
          const bs = fs.bases[i];
          _fdummy.position.set(bs.x, bs.y + Math.sin(now * 2.4 * fast + bs.ph) * 0.12, bs.z);
          _fdummy.rotation.set(0.28 * Math.sin(now * 2.1 * fast + bs.ph), Math.sin(now * 3.0 * fast + bs.ph) * 0.55, Math.sin(now * 3.4 * fast + bs.ph) * 0.35);
          _fdummy.scale.set(1, 1, 1);
          _fdummy.updateMatrix();
          fs.mesh.setMatrixAt(i, _fdummy.matrix);
        }
        fs.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    for (let i = 0; i < floodBeams.length; i++) {
      const h2 = floodBeams[i];
      h2.material.opacity = 0.72 + 0.18 * Math.sin(now * 3.7 + i * 1.7);
    }
    for (const car of exteriorCars) {
      car.ang += car.speed * dt;
      const cx = Math.cos(car.ang) * car.r * 1.05, cz = Math.sin(car.ang) * car.r * 0.88;
      car.mesh.position.set(cx, 0.7, cz);
      car.mesh.rotation.y = -car.ang + (car.speed > 0 ? 0 : Math.PI);
    }

    if (rain) {
      const arr = rain.geometry.attributes.position.array;
      const drop = 46 * dt;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= drop; arr[i + 4] -= drop;
        if (arr[i + 4] < 0) {
          const nx = camPos.x + (Math.random() - 0.5) * 110;
          const nz = camPos.z + (Math.random() - 0.5) * 110;
          const ny = 30 + Math.random() * 6;
          arr[i] = nx; arr[i + 1] = ny; arr[i + 2] = nz;
          arr[i + 3] = nx + 0.12; arr[i + 4] = ny - 0.85; arr[i + 5] = nz;
        }
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
    return true;
  }

  function debugFeet() {
    const out = [];
    for (const mdl of players3) {
      if (!mdl) { out.push(null); continue; }
      const bb = new T.Box3().setFromObject(mdl);
      out.push(Math.round(bb.min.y * 1000) / 1000);
    }
    return out;
  }
  function setPhotoCam(a) { photoCam = a; }
  function info() {
    const r = renderer ? renderer.info.render : null;
    return r ? { calls: r.calls, triangles: r.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures } : null;
  }
  function addObject(o) { if (scene) scene.add(o); }
  let oldHidden = false;
  function hideOld(h) {
    oldHidden = !!h;
    for (const m2 of players3) if (m2) m2.visible = !h;
    if (refModel) refModel.visible = !h;
    if (ballMesh) ballMesh.visible = !h;
  }
  function removeObject(o) { if (scene) scene.remove(o); }

  g.WE_RENDER3D = {
    init, render, project, groundBasis, stickToPitch,
    recordReplayFrame, startReplay, stopReplay, get isReplay() { return replayActive; },
    get lowDevice() { return LOW; }, get scene() { return scene; }, get renderer() { return renderer; },
    updateCamera, CAM_MODES, debugFeet, setPhotoCam, info, setQuality, addObject, removeObject, hideOld,
    setShadows: (on) => { if (renderer) renderer.shadowMap.enabled = !!on; },
    get players() { return players3; }, get quality() { return quality; }, get ready() { return ready; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
