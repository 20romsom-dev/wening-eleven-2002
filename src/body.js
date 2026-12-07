/* Real skinned footballer: Mixamo skeleton + our own continuous body mesh, kit painted per vertex.
   Every part is one lofted surface along the bones, so joints bend without gaps. */
(function (g) {
  const T = g.THREE;
  const RIG = g.WE_RIG;
  const SIDES = 11;

  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

  // three works in linear space: let Color do the sRGB -> linear conversion or the kit washes out
  function col(h) { const c = new T.Color(h); return [c.r, c.g, c.b]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  // ---- geometry ------------------------------------------------------------
  function Builder() { this.pos = []; this.col = []; this.si = []; this.sw = []; this.idx = []; }
  Builder.prototype.vert = function (p, c, ia, wa, ib) {
    this.pos.push(p.x, p.y, p.z);
    // lift mid and dark tones: the stadium key light leaves a kit's shadowed side almost black
    this.col.push(Math.pow(c[0], 0.72), Math.pow(c[1], 0.72), Math.pow(c[2], 0.72));
    this.si.push(ia | 0, ib | 0, 0, 0);
    this.sw.push(wa, 1 - wa, 0, 0);
    return this.pos.length / 3 - 1;
  };
  Builder.prototype.quad = function (a, b, c, d) { this.idx.push(a, b, c, b, d, c); };

  // loft a chain of rings. secs: [{c, rx, rz, bone, w, b2, col, rfn}]
  // rings are carried by parallel transport so a bending limb does not twist.
  function loft(B, secs, capA, capB) {
    const n = secs.length;
    const tan = [];
    for (let i = 0; i < n; i++) {
      const a = secs[Math.max(0, i - 1)].c, b = secs[Math.min(n - 1, i + 1)].c;
      const d = new T.Vector3().subVectors(b, a);
      if (d.lengthSq() < 1e-9) d.set(0, 1, 0);
      tan.push(d.normalize());
    }
    let n1 = V3(1, 0, 0);
    if (Math.abs(tan[0].dot(n1)) > 0.9) n1.set(0, 0, 1);
    n1.projectOnPlane(tan[0]).normalize();
    const rows = [];
    let prevT = tan[0], prevN = n1.clone();
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const q = new T.Quaternion().setFromUnitVectors(prevT, tan[i]);
        prevN = prevN.clone().applyQuaternion(q);
        prevN.projectOnPlane(tan[i]);
        if (prevN.lengthSq() < 1e-9) prevN.set(1, 0, 0);
        prevN.normalize();
        prevT = tan[i];
      }
      const n2 = new T.Vector3().crossVectors(tan[i], prevN).normalize();
      const s = secs[i];
      const row = [];
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        let rx = s.rx, rz = s.rz;
        if (s.rfn) { const m = s.rfn(a); rx *= m[0]; rz *= m[1]; }
        const p = s.c.clone().addScaledVector(prevN, rx * ca).addScaledVector(n2, rz * sa);
        const w = (s.b2 === undefined || s.b2 === null) ? 1 : (s.w === undefined ? 1 : s.w);
        row.push(B.vert(p, s.col, s.bone, w, s.b2));
      }
      rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < SIDES; j++) {
        const j2 = (j + 1) % SIDES;
        B.quad(rows[i][j], rows[i][j2], rows[i + 1][j], rows[i + 1][j2]);
      }
    }
    if (capA) {
      const s = secs[0], c = s.c.clone();
      const ci = B.vert(c, s.col, s.bone, (s.b2 === undefined ? 1 : (s.w === undefined ? 1 : s.w)), s.b2);
      for (let j = 0; j < SIDES; j++) B.idx.push(ci, rows[0][(j + 1) % SIDES], rows[0][j]);
    }
    if (capB) {
      const s = secs[n - 1], c = s.c.clone();
      const ci = B.vert(c, s.col, s.bone, (s.b2 === undefined ? 1 : (s.w === undefined ? 1 : s.w)), s.b2);
      for (let j = 0; j < SIDES; j++) B.idx.push(ci, rows[n - 1][j], rows[n - 1][(j + 1) % SIDES]);
    }
    return rows;
  }

  // upright rings around a centre, used for head and hair: theta 0 = +z (face)
  function blob(B, cx, cz, rings, bone, colFn, rfn) {
    const rows = [];
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const row = [];
      for (let j = 0; j < SIDES; j++) {
        const th = (j / SIDES) * Math.PI * 2;
        let rx = r.rx, rz = r.rz;
        if (rfn) { const m = rfn(th, r.y); rx *= m[0]; rz *= m[1]; }
        const p = V3(cx + rx * Math.sin(th), r.y, cz + rz * Math.cos(th));
        row.push(B.vert(p, colFn(th, r.y), bone, 1, 0));
      }
      rows.push(row);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < SIDES; j++) {
        const j2 = (j + 1) % SIDES;
        B.quad(rows[i][j], rows[i][j2], rows[i + 1][j], rows[i + 1][j2]);
      }
    }
    // caps
    const r0 = rings[0], rN = rings[rings.length - 1];
    const c0 = B.vert(V3(cx, r0.y, cz), colFn(0, r0.y), bone, 1, 0);
    for (let j = 0; j < SIDES; j++) B.idx.push(c0, rows[0][(j + 1) % SIDES], rows[0][j]);
    const cN = B.vert(V3(cx, rN.y, cz), colFn(0, rN.y), bone, 1, 0);
    for (let j = 0; j < SIDES; j++) B.idx.push(cN, rows[rings.length - 1][j], rows[rings.length - 1][(j + 1) % SIDES]);
    return rows;
  }

  function toGeometry(B) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(B.pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(B.col, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(B.si, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(B.sw, 4));
    geo.setIndex(B.idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }

  // ---- face ----------------------------------------------------------------
  function faceTexture(skinHex, hairHex) {
    const w = 128, h = 128;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    x.clearRect(0, 0, w, h);
    // brows
    x.fillStyle = hairHex;
    x.beginPath(); x.ellipse(44, 40, 13, 4.5, -0.12, 0, 7); x.fill();
    x.beginPath(); x.ellipse(84, 40, 13, 4.5, 0.12, 0, 7); x.fill();
    // eyes
    for (const ex of [44, 84]) {
      x.fillStyle = '#f2ece2';
      x.beginPath(); x.ellipse(ex, 56, 11, 6.5, 0, 0, 7); x.fill();
      x.fillStyle = '#3a2a1c';
      x.beginPath(); x.arc(ex + (ex < 64 ? 1 : -1), 56, 5.4, 0, 7); x.fill();
      x.fillStyle = '#0b0906';
      x.beginPath(); x.arc(ex + (ex < 64 ? 1 : -1), 56, 2.6, 0, 7); x.fill();
      x.strokeStyle = '#2a1d12'; x.lineWidth = 1.6;
      x.beginPath(); x.ellipse(ex, 55, 11.5, 7, 0, 0, 7); x.stroke();
    }
    // nose shadow
    x.strokeStyle = 'rgba(90,55,35,0.45)'; x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(64, 62); x.quadraticCurveTo(60, 74, 64, 78); x.stroke();
    // mouth
    x.strokeStyle = 'rgba(120,60,50,0.85)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(50, 96); x.quadraticCurveTo(64, 102, 78, 96); x.stroke();
    const tex = new T.CanvasTexture(cv);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // ---- the player ----------------------------------------------------------
  function make(cfg) {
    cfg = cfg || {};
    const skinH = cfg.skin || '#c68642';
    const hairH = cfg.hair || '#1a1208';
    const shirtH = cfg.shirt || '#e8e8e8';
    const sleeveH = cfg.sleeve || shirtH;
    const shortsH = cfg.shorts || '#1b1b28';
    const socksH = cfg.socks || shirtH;
    const bootsH = cfg.boots || '#111111';
    const h = cfg.height || 1.80;
    const build = cfg.build === undefined ? 1 : cfg.build;      // 0 slim, 1 normal, 2 strong
    const bw = [0.93, 1.0, 1.08][build] || 1;

    const skin = col(skinH), shirt = col(shirtH), sleeve = col(sleeveH);
    const shorts = col(shortsH), socks = col(socksH), boots = col(bootsH), hairC = col(hairH);

    // skeleton
    const bones = RIG.bones.map((b) => {
      const bn = new T.Bone();
      bn.name = b[0];
      bn.position.set(b[2] * 0.01, b[3] * 0.01, b[4] * 0.01);   // rig authored in centimetres
      bn.quaternion.set(b[5], b[6], b[7], b[8]);
      bn.scale.set(b[9], b[10], b[11]);
      return bn;
    });
    RIG.bones.forEach((b, i) => { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    const bi = {}; RIG.bones.forEach((b, i) => { bi[b[0]] = i; });

    const root = bones[0];
    const group = new T.Group();
    group.add(root);
    group.updateMatrixWorld(true);
    const wp = {};
    RIG.bones.forEach((b, i) => { wp[b[0]] = new T.Vector3().setFromMatrixPosition(bones[i].matrixWorld); });

    const B = new Builder();

    // ---- torso: pelvis to neck, one surface ----
    const hipZ = wp.Hips.z;
    const torsoDef = [
      { y: 0.900, rx: 0.128, rz: 0.098, z: 0.010, b: 'Hips', w: 1, c: shorts },
      { y: 0.970, rx: 0.156, rz: 0.112, z: 0.008, b: 'Hips', w: 1, c: shorts },
      { y: 1.015, rx: 0.158, rz: 0.112, z: 0.004, b: 'Hips', w: 0.9, b2: 'Spine', c: shorts },
      { y: 1.050, rx: 0.152, rz: 0.106, z: 0.002, b: 'Hips', w: 0.7, b2: 'Spine', c: mix(shorts, shirt, 0.75) },
      { y: 1.075, rx: 0.148, rz: 0.102, z: 0.000, b: 'Spine', w: 0.8, b2: 'Hips', c: shirt },
      { y: 1.130, rx: 0.150, rz: 0.104, z: -0.004, b: 'Spine', w: 1, c: shirt },
      { y: 1.190, rx: 0.163, rz: 0.110, z: -0.006, b: 'Spine1', w: 0.8, b2: 'Spine', c: shirt },
      { y: 1.250, rx: 0.176, rz: 0.118, z: -0.008, b: 'Spine1', w: 1, c: shirt },
      { y: 1.305, rx: 0.190, rz: 0.124, z: -0.010, b: 'Spine2', w: 0.85, b2: 'Spine1', c: shirt },
      { y: 1.360, rx: 0.202, rz: 0.126, z: -0.012, b: 'Spine2', w: 1, c: shirt },
      { y: 1.408, rx: 0.205, rz: 0.120, z: -0.014, b: 'Spine2', w: 1, c: shirt },
      { y: 1.448, rx: 0.186, rz: 0.106, z: -0.018, b: 'Spine2', w: 1, c: shirt },
      { y: 1.486, rx: 0.120, rz: 0.084, z: -0.024, b: 'Spine2', w: 0.55, b2: 'Neck', c: shirt },
    ];
    loft(B, torsoDef.map((s) => ({
      c: V3(0, s.y, s.z), rx: s.rx * bw, rz: s.rz * bw,
      bone: bi[s.b], w: s.w, b2: s.b2 ? bi[s.b2] : 0, col: s.c,
    })), true, false);

    // ---- neck ----
    loft(B, [
      { c: V3(0, 1.482, -0.022), rx: 0.068 * bw, rz: 0.062, bone: bi.Spine2, w: 0.45, b2: bi.Neck, col: skin },
      { c: V3(0, 1.516, -0.018), rx: 0.060, rz: 0.056, bone: bi.Neck, w: 0.85, b2: bi.Head, col: skin },
      { c: V3(0, 1.572, -0.012), rx: 0.055, rz: 0.052, bone: bi.Head, w: 1, col: skin },
    ], false, false);

    // ---- head: jaw, cheeks, skull ----
    const headC = V3(0, 0, 0.008);
    const headRings = [
      { y: 1.588, rx: 0.040, rz: 0.046 },
      { y: 1.610, rx: 0.055, rz: 0.064 },
      { y: 1.635, rx: 0.068, rz: 0.080 },
      { y: 1.662, rx: 0.076, rz: 0.089 },
      { y: 1.690, rx: 0.079, rz: 0.092 },
      { y: 1.718, rx: 0.078, rz: 0.090 },
      { y: 1.745, rx: 0.070, rz: 0.080 },
      { y: 1.768, rx: 0.050, rz: 0.058 },
      { y: 1.784, rx: 0.026, rz: 0.030 },
    ];
    blob(B, headC.x, headC.z, headRings, bi.Head, () => skin);

    // ears
    for (const s of [-1, 1]) {
      blob(B, s * 0.078, -0.004, [
        { y: 1.638, rx: 0.010, rz: 0.012 },
        { y: 1.660, rx: 0.014, rz: 0.017 },
        { y: 1.682, rx: 0.010, rz: 0.012 },
      ].map((r) => ({ y: r.y, rx: r.rx, rz: r.rz })), bi.Head, () => skin);
    }
    // nose
    blob(B, 0, 0.082, [
      { y: 1.640, rx: 0.013, rz: 0.012 },
      { y: 1.656, rx: 0.016, rz: 0.016 },
      { y: 1.668, rx: 0.010, rz: 0.010 },
    ], bi.Head, () => skin);

    // ---- hair: shell over the skull, hairline higher at the front ----
    const style = cfg.hairStyle || 'short';
    if (style !== 'bald') {
      const thick = style === 'afro' ? 0.075 : style === 'buzz' ? 0.02 : 0.042;
      const drop = style === 'long' ? 0.10 : 0.0;
      const hairRings = [];
      for (let i = 0; i < 12; i++) {
        const t = i / 11;
        const y = lerp(1.600 - drop, 1.792, t);
        // skull radius at this height
        let sr = 0.078;
        for (let k = 0; k < headRings.length - 1; k++) {
          const a = headRings[k], b2 = headRings[k + 1];
          if (y >= a.y && y <= b2.y) { const u = (y - a.y) / (b2.y - a.y); sr = lerp(a.rx, b2.rx, u); break; }
          if (y < headRings[0].y) sr = headRings[0].rx;
          if (y > headRings[headRings.length - 1].y) sr = headRings[headRings.length - 1].rx;
        }
        hairRings.push({ y, rx: sr * 1.10, rz: sr * 1.16 });
      }
      blob(B, headC.x, headC.z, hairRings, bi.Head, () => hairC, (th, y) => {
        const f = (1 - Math.cos(th)) / 2;                 // 0 at the face, 1 at the back
        const line = 1.722 - 0.098 * f - drop * 0.5;
        const cover = smooth((y - line) / 0.028);
        const m = cover > 0.01 ? 1 + thick * cover * 0.6 : 0.965;
        return [m, m];
      });
    }

    // ---- arms ----
    for (const S of ['Left', 'Right']) {
      const sx = S === 'Left' ? 1 : -1;
      const sh = wp[S + 'Arm'], el = wp[S + 'ForeArm'], wr = wp[S + 'Hand'];
      const seg = (t) => new T.Vector3().lerpVectors(sh, el, Math.min(1, t / 0.5)).lerp(wr, Math.max(0, (t - 0.5) / 0.5));
      const armC = (t) => (t < 0.5 ? new T.Vector3().lerpVectors(sh, el, t / 0.5) : new T.Vector3().lerpVectors(el, wr, (t - 0.5) / 0.5));
      const cuff = (t) => (t < 0.255 ? sleeve : t > 0.275 ? skin : mix(sleeve, skin, (t - 0.255) / 0.02));
      const secs = [
        { t: -0.04, r: 0.056, b: 'Arm', w: 0.55, b2: 'Spine2' },
        { t: 0.03, r: 0.073, b: 'Arm', w: 0.9, b2: 'Spine2' },
        { t: 0.12, r: 0.068, b: 'Arm', w: 1 },
        { t: 0.26, r: 0.059, b: 'Arm', w: 1 },
        { t: 0.40, r: 0.052, b: 'Arm', w: 1 },
        { t: 0.47, r: 0.048, b: 'Arm', w: 0.75, b2: 'ForeArm' },
        { t: 0.50, r: 0.047, b: 'Arm', w: 0.5, b2: 'ForeArm' },
        { t: 0.56, r: 0.052, b: 'ForeArm', w: 0.8, b2: 'Arm' },
        { t: 0.70, r: 0.046, b: 'ForeArm', w: 1 },
        { t: 0.88, r: 0.036, b: 'ForeArm', w: 1 },
        { t: 1.00, r: 0.029, b: 'ForeArm', w: 0.7, b2: 'Hand' },
      ];
      loft(B, secs.map((s) => ({
        c: armC(s.t), rx: s.r * bw, rz: s.r * bw,
        bone: bi[S + s.b], w: s.w, b2: s.b2 ? bi[S + s.b2] : 0, col: cuff(s.t),
      })), false, false);
      // hand
      const dir = new T.Vector3().subVectors(wr, el).normalize();
      loft(B, [
        { c: wr.clone().addScaledVector(dir, -0.005), rx: 0.028, rz: 0.034, bone: bi[S + 'Hand'], w: 0.7, b2: bi[S + 'ForeArm'], col: skin },
        { c: wr.clone().addScaledVector(dir, 0.030), rx: 0.032, rz: 0.044, bone: bi[S + 'Hand'], w: 1, col: skin },
        { c: wr.clone().addScaledVector(dir, 0.070), rx: 0.028, rz: 0.042, bone: bi[S + 'Hand'], w: 1, col: skin },
        { c: wr.clone().addScaledVector(dir, 0.095), rx: 0.018, rz: 0.030, bone: bi[S + 'Hand'], w: 1, col: skin },
      ], false, true);
    }

    // ---- legs ----
    for (const S of ['Left', 'Right']) {
      const hp = wp[S + 'UpLeg'], kn = wp[S + 'Leg'], an = wp[S + 'Foot'];
      const legC = (t) => (t < 0.5 ? new T.Vector3().lerpVectors(hp, kn, t / 0.5) : new T.Vector3().lerpVectors(kn, an, (t - 0.5) / 0.5));
      const legCol = (t) => {
        if (t < 0.415) return shorts;
        if (t < 0.435) return mix(shorts, skin, (t - 0.415) / 0.02);
        if (t < 0.545) return skin;
        if (t < 0.565) return mix(skin, socks, (t - 0.545) / 0.02);
        return socks;
      };
      const secs = [
        { t: -0.08, r: 0.062, b: 'UpLeg', w: 0.35, b2: 'Hips' },
        { t: 0.00, r: 0.098, b: 'UpLeg', w: 0.6, b2: 'Hips' },
        { t: 0.10, r: 0.100, b: 'UpLeg', w: 0.95, b2: 'Hips' },
        { t: 0.26, r: 0.092, b: 'UpLeg', w: 1 },
        { t: 0.40, r: 0.080, b: 'UpLeg', w: 1 },
        { t: 0.47, r: 0.069, b: 'UpLeg', w: 0.75, b2: 'Leg' },
        { t: 0.50, r: 0.065, b: 'UpLeg', w: 0.5, b2: 'Leg' },
        { t: 0.55, r: 0.068, b: 'Leg', w: 0.8, b2: 'UpLeg' },
        { t: 0.66, r: 0.066, b: 'Leg', w: 1 },
        { t: 0.84, r: 0.048, b: 'Leg', w: 1 },
        { t: 1.00, r: 0.036, b: 'Leg', w: 1 },
      ];
      loft(B, secs.map((s) => ({
        c: legC(s.t), rx: s.r * bw, rz: s.r * (s.t > 0.5 ? 1.02 : 0.98),
        bone: bi[S + s.b], w: s.w, b2: s.b2 ? bi[S + s.b2] : 0, col: legCol(s.t),
      })), false, false);

      // boot: heel to toe, along the foot, with a sole and a raised heel
      const x = an.x;
      const toeDir = new T.Vector3().subVectors(wp[S + 'ToeBase'], an).normalize();
      const bk = (t) => an.clone().addScaledVector(toeDir, t);
      loft(B, [
        { c: bk(-0.075).setY(0.052), rx: 0.040, rz: 0.050, bone: bi[S + 'Foot'], w: 1, col: boots },
        { c: bk(-0.055).setY(0.038), rx: 0.044, rz: 0.052, bone: bi[S + 'Foot'], w: 1, col: boots },
        { c: bk(0.010).setY(0.034), rx: 0.048, rz: 0.046, bone: bi[S + 'Foot'], w: 1, col: boots },
        { c: bk(0.075).setY(0.030), rx: 0.046, rz: 0.036, bone: bi[S + 'Foot'], w: 0.8, b2: bi[S + 'ToeBase'], col: boots },
        { c: bk(0.130).setY(0.026), rx: 0.038, rz: 0.026, bone: bi[S + 'ToeBase'], w: 0.75, b2: bi[S + 'Foot'], col: boots },
        { c: bk(0.165).setY(0.022), rx: 0.024, rz: 0.016, bone: bi[S + 'ToeBase'], w: 1, col: boots },
      ], true, true);
      // ankle collar: sock into boot, so no gap at the top
      loft(B, [
        { c: V3(x, 0.098, an.z - 0.008), rx: 0.040, rz: 0.042, bone: bi[S + 'Foot'], w: 0.5, b2: bi[S + 'Leg'], col: socks },
        { c: V3(x, 0.058, an.z - 0.004), rx: 0.046, rz: 0.048, bone: bi[S + 'Foot'], w: 0.9, b2: bi[S + 'Leg'], col: boots },
      ], false, false);
    }

    const geo = toGeometry(B);

    const mat = new T.MeshLambertMaterial({ vertexColors: true });
    const mesh = new T.SkinnedMesh(geo, mat);
    mesh.castShadow = true;
    mesh.frustumCulled = false;

    // face: a small textured quad on the front of the head, follows the head bone
    const faceTex = faceTexture(skinH, hairH);
    const faceMat = new T.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, opacity: 0.92 });
    const faceGeo = new T.PlaneGeometry(0.098, 0.082);
    const face = new T.Mesh(faceGeo, faceMat);
    face.position.set(0, 1.676, 0.0985);
    face.renderOrder = 1;

    const skeleton = new T.Skeleton(bones);
    mesh.add(root);
    group.add(mesh);

    // sit the feet on y = 0 and scale to the player's height
    const s = h / 1.80;
    group.scale.setScalar(s);
    geo.computeBoundingBox();
    group.position.y = -geo.boundingBox.min.y * s;

    group.updateMatrixWorld(true);
    skeleton.calculateInverses();
    mesh.bind(skeleton, new T.Matrix4());

    // face is skinned to the head bone so it moves with it: vertices in world rest space,
    // same convention as the body, so the shared skeleton's inverses line up
    const fgeo = faceGeo.clone();
    const fpos = fgeo.attributes.position;
    const fi = [], fw = [];
    for (let i = 0; i < fpos.count; i++) { fi.push(bi.Head, 0, 0, 0); fw.push(1, 0, 0, 0); }
    fgeo.setAttribute('skinIndex', new T.Uint16BufferAttribute(fi, 4));
    fgeo.setAttribute('skinWeight', new T.Float32BufferAttribute(fw, 4));
    fgeo.applyMatrix4(new T.Matrix4().makeTranslation(face.position.x, face.position.y, face.position.z));
    fgeo.computeBoundingSphere();
    const faceMesh = new T.SkinnedMesh(fgeo, faceMat);
    faceMesh.frustumCulled = false;
    faceMesh.renderOrder = 2;
    group.add(faceMesh);
    group.updateMatrixWorld(true);
    faceMesh.bind(skeleton, new T.Matrix4());

    // ---- animation ----
    const clips = {}, actions = {};
    for (const nm of Object.keys(RIG.clips)) {
      const c = RIG.clips[nm];
      const tracks = c.tracks.filter((tr) => tr[1] === 0 || RIG.bones[tr[0]][0] === 'Hips').map((tr) => {
        const boneName = RIG.bones[tr[0]][0];
        const vals = [];
        const k = tr[1] === 0 ? 1 : 0.01;               // rotations as-is, translations cm -> m
        for (const v of tr[3]) for (const x of v) vals.push(x * k);
        return tr[1] === 0
          ? new T.QuaternionKeyframeTrack(boneName + '.quaternion', tr[2], vals)
          : new T.VectorKeyframeTrack(boneName + '.position', tr[2], vals);
      });
      clips[nm] = new T.AnimationClip(nm, c.dur, tracks);
    }
    const mixer = new T.AnimationMixer(root);
    for (const nm in clips) {
      const a = mixer.clipAction(clips[nm]);
      a.loop = T.LoopRepeat;
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      actions[nm] = a;
    }

    function setBlend(w) {
      // w: {idle, walk, run} weights, normalised
      let sum = 0;
      for (const k in w) sum += w[k];
      if (sum <= 0) { w = { idle: 1 }; sum = 1; }
      for (const k in actions) {
        const v = (w[k] || 0) / sum;
        actions[k].setEffectiveWeight(v);
      }
    }

    return { group, mesh, faceMesh, bones, skeleton, mixer, actions, clips, setBlend, height: h,
      footOffset: group.position.y, scale: s };
  }

  g.WE_BODY = { make };
})(window);
