import fs from 'fs';

const tpl = fs.readFileSync('src/index.template.html', 'utf8');

function bundleThree() {
  const core = fs.readFileSync('node_modules/three/build/three.core.js', 'utf8');
  const mod = fs.readFileSync('node_modules/three/build/three.module.js', 'utf8');
  const expList = (src) => {
    const out = new Set();
    const re = /export\s*\{([^}]*)\}/g; let m;
    while ((m = re.exec(src))) m[1].split(',').forEach(n => { n = n.trim(); if (n) out.add(n.split(/\s+as\s+/).pop().trim()); });
    return [...out];
  };
  const impList = (src) => {
    const m = src.match(/^\s*import\s*\{([^}]*)\}\s*from[^;]*;/m);
    if (!m) return [];
    return m[1].split(',').map(x => x.trim()).filter(Boolean);
  };
  const stripExp = (src) => src.replace(/export\s*\{[^}]*\}\s*(from\s*'[^']*')?\s*;?/g, '');
  const coreExp = expList(core);
  const modExp = expList(mod);
  const modImp = impList(mod);
  const coreSrc = stripExp(core);
  const modSrc = stripExp(mod.replace(/^\s*import\s*\{[^}]*\}\s*from[^;]*;/m, ''));
  return 'const THREE = (function(){\n' + coreSrc +
    '\nconst __CORE = {' + coreExp.join(',') + '};\n' +
    'const __MOD = (function({' + modImp.join(',') + '}){\n' + modSrc +
    '\nreturn {' + modExp.join(',') + '};\n})(__CORE);\n' +
    'return Object.assign({}, __CORE, __MOD);\n})();\nwindow.THREE = THREE;\n';
}

const threeSrc = bundleThree();
const parts = {
  SQUADS: 'src/squads.js',
  SIM: ['src/sim.js', 'src/commentary.js'],
  AUDIO: ['src/audio_manifest.js', 'src/audio.js'],
  THREE: null,
  PLAYER: ['src/playerdata.js', 'src/playertex.js', 'src/player.js'],
  RENDER3D: 'src/render3d.js',
  RENDER: 'src/render.js',
  MAIN: 'src/main.js'
};

let out = tpl;
for (const [k, f] of Object.entries(parts)) {
  const code = (k === 'THREE' ? threeSrc : [].concat(f).map(q => fs.readFileSync(q, 'utf8')).join('\n')).replace(/<\/script>/gi, '<\\/script>');
  out = out.replace('/*__' + k + '__*/', () => code);
}
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', out);
console.log('dist/index.html', (out.length / 1024).toFixed(0) + ' KB');
