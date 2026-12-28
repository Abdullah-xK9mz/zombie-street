// =====================================================================
//  game.js — قلب اللعبة: اللاعب، الأسلحة، الزومبي، الموجات، المؤثرات
// =====================================================================
'use strict';

// ?bevel=0 بيقفل الشامفر من أول لحظة (قبل أي بناء للعالم)
if (/[?&]bevel=0/.test(location.search)) window.__NOBEVEL = true;

// ---------------------------------------------------------------------
//  1) إعدادات الأسلحة
// ---------------------------------------------------------------------
const WEAPONS = [
  {
    id: 'pistol', name: 'مسدس', dmg: 34, headMul: 3.0, rpm: 420, auto: false,
    mag: 12, reserveMax: 96, reload: 1.25, spread: 0.9, moveSpread: 0.6,
    recoil: 1.5, pellets: 1, sound: 'pistol', range: 90, kick: 0.045, adsZoom: 1.15
  },
  {
    id: 'smg', name: 'رشاش', dmg: 21, headMul: 2.4, rpm: 820, auto: true,
    mag: 32, reserveMax: 224, reload: 1.7, spread: 1.5, moveSpread: 1.1,
    recoil: 0.9, pellets: 1, sound: 'smg', range: 80, kick: 0.03, adsZoom: 1.25
  },
  {
    id: 'rifle', name: 'بندقية', dmg: 39, headMul: 2.8, rpm: 620, auto: true,
    mag: 30, reserveMax: 180, reload: 2.0, spread: 1.0, moveSpread: 0.9,
    recoil: 1.7, pellets: 1, sound: 'rifle', range: 140, kick: 0.05, adsZoom: 1.35
  },
  {
    id: 'shotgun', name: 'شوزن', dmg: 17, headMul: 2.0, rpm: 80, auto: false,
    mag: 6, reserveMax: 48, reload: 2.5, spread: 5.0, moveSpread: 1.2,
    recoil: 4.2, pellets: 9, sound: 'shotgun', range: 40, kick: 0.11, adsZoom: 1.1
  },
  {
    id: 'sniper', name: 'قناصة', dmg: 165, headMul: 2.5, rpm: 48, auto: false,
    mag: 5, reserveMax: 35, reload: 2.7, spread: 0.15, moveSpread: 0.9,
    recoil: 5.0, pellets: 1, sound: 'sniper', range: 200, kick: 0.14, adsZoom: 2.6
  }
];

// أنواع الزومبي
const ZTYPES = {
  // sight: مدى النظر بالمتر · hear: مدى السمع للصوت (طلقة/انفجار)
  walker: { hp: 100, speed: 0.85, dmg: 11, scale: 1.0, score: 100, radius: 0.42, reach: 1.6, sight: 24, hear: 30 },
  runner: { hp: 65, speed: 2.50, dmg: 9, scale: 0.94, score: 150, radius: 0.38, reach: 1.5, sight: 34, hear: 24 },
  brute: { hp: 420, speed: 0.80, dmg: 26, scale: 1.5, score: 400, radius: 0.66, reach: 2.1, sight: 18, hear: 46 },
  boss: { hp: 2200, speed: 1.05, dmg: 34, scale: 2.15, score: 2000, radius: 0.95, reach: 2.9, sight: 40, hear: 60 }
};

// ---------------------------------------------------------------------
//  2) الحالة العامة
// ---------------------------------------------------------------------
const G = {
  R: null, A: null, IN: null, world: null,
  state: 'menu',          // menu | playing | paused | dead
  time: 0,
  camShake: 0,
  hurtFlash: 0,
  player: {
    pos: [0, 0, 12], vel: [0, 0, 0], yaw: Math.PI, pitch: 0,
    health: 100, maxHealth: 100, onGround: true, crouch: 0, sprint: 0,
    bob: 0, bobAmt: 0, stepT: 0, regenT: 0, alive: true,
    ads: 0, lastHitT: -99
  },
  weapons: [], cur: 0, switchT: 0, fireT: 0, reloadT: 0, reloading: false,
  recoilKick: 0, recoilPitch: 0, recoilYaw: 0, spreadHeat: 0,
  zombies: [], pickups: [], particles: [], tracers: [], decals: [], floats: [],
  waves: { round: 0, state: 'idle', toSpawn: 0, spawnT: 0, interT: 0, queue: [] },
  score: 0, points: 0, kills: 0, headshots: 0, shots: 0, hits: 0,
  powerups: { instakill: 0, double: 0 },
  grenades: 2,
  best: 0, settings: null,
  hudT: 0, frames: 0, fps: 0, fpsT: 0,
  parts: new Float32Array(16 * 8),
  meshes: {}, viewBatches: {},
  startTime: 0, msg: null, msgT: 0
};

// ---------------------------------------------------------------------
//  3) الإعدادات (تتحفظ في المتصفح)
// ---------------------------------------------------------------------
const DEFAULT_SETTINGS = {
  sens: 1.0, fov: 68, volume: 0.8, quality: 'auto', resScale: 'auto', invertY: false, reflect: true, showFps: false,
  charQuality: 'lite',  // lite = مجسمات أخف للنت البطيء | high = النسخة الكاملة
  inputMode: 'auto'     // auto | touch | kbm
};

function loadSettings() {
  let s = Object.assign({}, DEFAULT_SETTINGS);
  try {
    const raw = localStorage.getItem('zombie_settings');
    if (raw) Object.assign(s, JSON.parse(raw));
  } catch (e) { }
  // مجال الرؤية القديم (78) كان بيكبّر المسافات ويخلي كل حاجة تبان صغيرة
  if (s.fov > 72) s.fov = 68;
  G.settings = s;
  return s;
}
function saveSettings() {
  try { localStorage.setItem('zombie_settings', JSON.stringify(G.settings)); } catch (e) { }
}

// ---------------------------------------------------------------------
//  4) التشغيل
// ---------------------------------------------------------------------
function initGame() {
  const canvas = document.getElementById('game');
  loadSettings();

  G.R = new Renderer(canvas);
  if (!G.R.ok) { showFatal(); return; }
  if (!G.R.init()) { showFatal(); return; }

  G.R.initMatUnits();
  // ماتيريال PBR: أطلس واحد للون+الخشونة وواحد للنورمال، بيتحمّل في الخلفية
  const loadMats = (tryN) => {
    G.R.loadMaterials('tex/mat_color.webp', 'tex/mat_norm.webp', 8).then((ok) => {
      G.matsReady = ok;
      if (!ok && tryN < 3) setTimeout(() => loadMats(tryN + 1), 1200);
    });
  };
  loadMats(0);
  G.R.loadSky('tex/sky.webp').then((ok) => { G.skyReady = ok; });

  G.A = new AudioEngine();
  G.A.setVolume(G.settings.volume);
  G.IN = new Input(canvas);

  G.world = WORLD.build(G.R.gl);
  for (let i = 0; i < 3; i++) G.meshes['zombie' + i] = WORLD.buildZombie(G.R.gl, i);
  for (const w of WEAPONS) G.meshes['w_' + w.id] = WORLD.buildWeapon(G.R.gl, w.id);
  for (const p of ['ammo', 'health', 'instakill', 'maxammo', 'double', 'nuke']) {
    G.meshes['p_' + p] = WORLD.buildPickup(G.R.gl, p);
  }

  Models.gl = G.R.gl;
  loadCharacters();
  loadWeaponModels();

  G.alpha = new QuadBatch(G.R.gl, 3000);
  G.additive = new QuadBatch(G.R.gl, 3000);

  try { G.best = parseInt(localStorage.getItem('zombie_best') || '0', 10) || 0; } catch (e) { }

  G.IN.onLockChange = (locked) => {
    if (!locked && G.state === 'playing' && performance.now() > (G.ignoreUnlock || 0)) pauseGame();
  };

  setupMenus();
  applySettings();
  requestAnimationFrame(frame);
  const rb = document.getElementById('ldRetry');
  if (rb) rb.onclick = () => startLoading();
  (window.__swReady || Promise.resolve()).then(() => startLoading());
}


// =====================================================================
//  التحميل: بنعدّي كل الأصول بالبايت، بنخزّنها في الكاش، وبنعرض نسبة حقيقية
// =====================================================================
function assetList() {
  const a = [
    'tex/mat_color.webp', 'tex/mat_norm.webp', 'tex/sky.webp',
    'models/z/lite/zombie-walker.glb'
  ];
  const seen = {};
  for (const g in SND_LIST) for (const n of (SND_LIST[g] || [])) {
    if (seen[n]) continue; seen[n] = 1;
    a.push('audio/' + n + '.ogg');
  }
  a.push('audio/amb/street.ogg', 'audio/amb/siren.ogg');
  return a;
}

function setLoadUI(pct, txt) {
  const f = document.getElementById('ldFill'), p = document.getElementById('ldPct'), t = document.getElementById('ldTxt');
  const v = Math.max(0, Math.min(99, pct));
  if (f) f.style.width = v.toFixed(1) + '%';
  if (p) p.textContent = Math.round(v) + '%';
  if (t && txt) t.textContent = txt;
}

async function preloadAssets() {
  const list = assetList();
  let total = 0, done = 0;
  await Promise.all(list.map(async (u) => {
    try {
      // مهلة صارمة: لو طلب واحد علّق مايوقفش شاشة التحميل على 0% للأبد
      const ac = new AbortController();
      const to = setTimeout(() => ac.abort(), 4000);
      const r = await fetch(u, { method: 'HEAD', signal: ac.signal });
      clearTimeout(to);
      const n = parseInt(r.headers.get('content-length') || '0', 10);
      total += (n > 0 ? n : 60000);
    } catch (e) { total += 60000; }
  }));
  if (!total) total = list.length * 60000;
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    // بنجرّب 3 مرات؛ لو الملف ناقص أو النت قطع، بنكمّل بدل ما اللعبة تقف خالص
    let r = null;
    for (let att = 0; att < 3; att++) {
      try {
        r = await fetch(u, { cache: att === 0 ? 'force-cache' : 'reload' });
        if (r.ok) break;
      } catch (e) { r = null; }
      await new Promise((ok) => setTimeout(ok, 350 * (att + 1)));
    }
    if (!r || !r.ok) {
      G.missing = (G.missing || []).concat(u);
      console.warn('ملف مش موجود، هنكمّل من غيره:', u);
      done += 60000;
      setLoadUI(done / total * 100, 'بنجهّز المدينة… ' + (i + 1) + '/' + list.length);
      continue;
    }
    const len = parseInt(r.headers.get('content-length') || '0', 10);
    if (r.body && r.body.getReader) {
      const rd = r.body.getReader();
      let got = 0;
      for (;;) {
        const { done: d, value } = await rd.read();
        if (d) break;
        got += value.length; done += value.length;
        setLoadUI(done / total * 100, 'بنجهّز المدينة… ' + (i + 1) + '/' + list.length);
      }
      if (!len || got < len) done += Math.max(0, (len || 0) - got);
    } else {
      done += len || 60000;
    }
    setLoadUI(done / total * 100, 'بنجهّز المدينة… ' + (i + 1) + '/' + list.length);
  }
  setLoadUI(100, 'جاهز');
}

function startLoading() {
  const box = document.getElementById('loader');
  const err = document.getElementById('ldErr');
  if (err) err.style.display = 'none';
  if (box) { box.style.display = 'flex'; box.classList.remove('done'); }
  const menu = document.getElementById('menu');
  if (menu) menu.style.display = 'none';
  preloadAssets().then(() => {
    if (box) box.classList.add('done');
    setTimeout(() => { if (box) box.style.display = 'none'; }, 600);
    if (menu) menu.style.display = 'flex';
    G.loaded = true;
  }).catch((e) => {
    console.warn('preload failed', e);
    const t = document.getElementById('ldErrTxt');
    if (t) t.textContent = 'التحميل وقف عند ' + (e && e.message ? e.message.replace('failed ', '') : 'ملف') + ' — اتأكد من النت وجرّب تاني.';
    if (err) err.style.display = 'block';
  });
}

// =====================================================================
//  نقطة تبديل المجسمات — كل حاجة عن المجسم هنا وبس
//  عشان تحط مجسم جديد: غيّر url و tex و clips. مش محتاج تلمس أي كود تاني.
// =====================================================================
// مجسمات vinish.dev (CC BY 4.0) — نصوص الحقوق في models/z/CREDITS.md
// كل الزومبي عندهم نفس الهيكل (66 عظمة، أسماء Mixamo) ونفس أسماء الحركات:
// Idle / Walk / Run / Attack / Bite / Hit / Death / Scream
const CHARACTERS = {
  walker: {
    url: 'models/z/lite/zombie-walker.glb',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Run', attack: 'Attack', bite: 'Bite', hit: 'Hit', death: 'Death', scream: 'Scream' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  runner: {
    url: 'models/z/lite/zombie-runner.glb',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Run', attack: 'Attack', bite: 'Bite', hit: 'Hit', death: 'Death', scream: 'Scream' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  brute: {
    url: 'models/z/lite/zombie-brute.glb',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Run', attack: 'Attack', bite: 'Bite', hit: 'Hit', death: 'Death', scream: 'Scream' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  // ===== Quaternius من poly.pizza (CC0 / CC BY) — أنيميشن أصلي، مش معاد توجيهه =====
  // qz1: نحيف طويل — https://poly.pizza/m/VlXjG0N8Eg (CC0)
  qz_thin: {
    url: 'models/z/qz1.glb',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Run', attack: 'Idle_Attack', bite: 'Idle_Attack', hit: 'HitReact', death: 'Death', scream: 'Punch' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  // qz2: صغير سريع محدّب — https://poly.pizza/m/JoBvxIUpZP (CC0)
  qz_fast: {
    url: 'models/z/qz2.glb',
    clips: { idle: 'EnemyArmature|EnemyArmature|EnemyArmature|Idle', walk: 'EnemyArmature|EnemyArmature|EnemyArmature|Walk',
      run: 'EnemyArmature|EnemyArmature|EnemyArmature|Run', attack: 'EnemyArmature|EnemyArmature|EnemyArmature|Attack',
      bite: 'EnemyArmature|EnemyArmature|EnemyArmature|Attack', hit: 'EnemyArmature|EnemyArmature|EnemyArmature|HitRecieve',
      death: 'EnemyArmature|EnemyArmature|EnemyArmature|Death' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  // qz3: تقيل — https://poly.pizza/m/jkrEvQZb8J (CC BY)
  qz_heavy: {
    url: 'models/z/qz3.glb',
    clips: { idle: 'Zombie|ZombieIdle', walk: 'Zombie|ZombieWalk', run: 'Zombie|ZombieRun',
      attack: 'Zombie|ZombieBite', bite: 'Zombie|ZombieBite', hit: 'Zombie|ZombieIdle', death: 'Zombie|ZombieIdle' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  },
  soldier: {
    url: 'models/z/lite/zombie-soldier.glb',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Run', attack: 'Attack', bite: 'Bite', hit: 'Hit', death: 'Death', scream: 'Scream' },
    scale: 1.0, yawOffset: 0, yOffset: 0
  }
};

// لو المجسمات الجديدة فشلت لأي سبب، ده البديل القديم
const FALLBACK_CHAR = {
  url: 'models/zombie_real.glb',
  tex: ['models/zombie_outfit_1024.jpg', 'models/zombie_body_1024.jpg', 'models/zombie_body_1024.jpg'],
  clips: { idle: 'Zombie Idle', walk: 'Zombie Walk', run: 'Zombie Running', attack: 'Zombie Attack', hit: 'Zombie Reaction Hit', death: 'Zombie Dying' },
  scale: 1.0, yawOffset: 0, yOffset: 0
};

// كل نوع زومبي بيستخدم أي مجسم وبأي مقاس زيادة
// مجسم واحد لكل الأنواع (توفير في التحميل على النت البطيء) — التنويع باللون والحجم
// كل نوع ليه مجسمه الحقيقي — الأربع مجسمات موجودة في الريبو ومحمّلة
const ZCHAR = {
  walker: { char: 'qz_thin', scale: 1.00 },
  runner: { char: 'qz_fast', scale: 0.97 },
  brute: { char: 'qz_heavy', scale: 1.05 },
  boss: { char: 'soldier', scale: 1.10 }
};

// ---------------------------------------------------------------------
//  تحميل الشخصيات: مجسم واحد بس في الأول (عشان النت البطيء)، والباقي عند الطلب
//  MAX_CHARS = أقصى عدد مجسمات مقيمة في الذاكرة في نفس الوقت
// ---------------------------------------------------------------------
const MAX_CHARS = 4;

function charUrl(cfg) {
  // جودة الشخصيات: lite (افتراضي، مناسب للنت البطيء) أو full
  return (G.settings.charQuality === 'high') ? cfg.url.replace('/lite/', '/full/') : cfg.url;
}

async function loadChar(name) {
  const cfg = CHARACTERS[name];
  if (!cfg) return null;
  if (Models.get(name)) return Models.get(name);
  if (G.models.loading[name]) return G.models.loading[name];
  // لو وصلنا للحد الأقصى، منحمّلش أكتر — نستخدم اللي موجود
  if (G.models.ready >= MAX_CHARS) return null;
  G.models.loading[name] = (async () => {
    const m = await Models.load(name, charUrl(cfg), cfg.tex);
    m.clipMap = cfg.clips || {};
    m.charScale = cfg.scale === undefined ? 1 : cfg.scale;
    m.yawOffset = cfg.yawOffset || 0;
    m.extraYOffset = cfg.yOffset || 0;
    G.models.ready++;
    // نربط أي زومبي من النوع ده كان مستني (أو كان شايل مجسم مؤقت)
    for (const z of G.zombies) {
      if (z.pendingChar === name) {
        const clip = z.inst ? z.inst.clipName : '';
        z.inst = new CharInstance(m);
        z.pendingChar = null;
        const c = resolveClip(m, clipToRole(clip));
        if (c) z.inst.play(c, 1);
      } else if (!z.inst && (ZCHAR[z.type] || {}).char === name) {
        attachModel(z);
      }
    }
    return m;
  })();
  try { return await G.models.loading[name]; }
  catch (e) { console.warn('تعذر تحميل', cfg.url, e); G.models.failed = true; return null; }
}

// تحميل مجسم واحد بس في البداية
async function loadCharacters() {
  G.models = { ready: 0, total: 1, failed: false, loading: {}, done: false };
  const first = (ZCHAR.walker && ZCHAR.walker.char) || 'walker';
  let m = await loadChar(first);
  if (!m) {
    // بديل: المجسم القديم
    try {
      const fm = await Models.load('fallback', FALLBACK_CHAR.url, FALLBACK_CHAR.tex);
      fm.clipMap = FALLBACK_CHAR.clips;
      for (const k in ZCHAR) ZCHAR[k].char = 'fallback';
      G.models.ready++;
    } catch (e2) { console.warn('البديل فشل كمان', e2); }
  }
  G.models.done = true;
  for (const z of G.zombies) attachModel(z);
  // باقي الأنواع في الخلفية: التحميل مش بيستنى، وأول ما يوصل نوع بيتلبّس لصاحبه
  setTimeout(() => {
    for (const k in ZCHAR) {
      const ch = ZCHAR[k].char;
      if (ch && ch !== first) loadChar(ch).catch(() => {});
    }
  }, 1500);
}

// ---------------------------------------------------------------------
//  مجسمات الأسلحة الحقيقية (GLB) — تتحمّل في الخلفية، ولو فشلت نرجع للمجسم الكودي
// ---------------------------------------------------------------------
const WM_FILES = {
  pistol: 'models/w/rig.glb',
  rifle: 'models/w/rigakm.glb',
  smg: 'models/w/smg.glb',
  shotgun: 'models/w/shotgun.glb',
  sniper: 'models/w/sniper.glb'
};
// الطول الحقيقي للسلاح بالمتر (من الآخر للماسورة) + حوالي 0.45 م دراع ظاهرة في المجسم
const WM_GUNLEN = { pistol: 0.19, rifle: 0.88, smg: 0.45, shotgun: 1.00, sniper: 1.20 };
const WM_ARMLEN = 0.45;
// مكان السلاح في إطار الكاميرا
const WM_POS = {
  pistol:  [0.14, -0.12, -0.36],
  rifle:   [0.18, -0.186, -0.40],
  smg:     [0.17, -0.19, -0.50],
  shotgun: [0.18, -0.12, -0.45],
  sniper:  [0.18, -0.14, -0.45]
};
// اتجاه كل سلاح جوه الإطار: المجسمات متعاملة والماسورة على محور X
// فـ yaw سالب بيلف الماسورة لجوه الشاشة، و roll بيميلها شوية لفوق
const WM_ORI = {
  pistol:  { yaw: 0, pitch: -1.5708, roll: 0, mul: 0.80 },
  rifle:   { yaw: -1.30, pitch: 0, roll: -0.05, mul: 0.70 },
  smg:     { yaw: 1.57, pitch: 0, roll: -0.05, mul: 0.50 },
  shotgun: { yaw: 1.57, pitch: 0, roll: -0.05, mul: 0.50 },
  sniper:  { yaw: 0, pitch: 0, roll: -0.05, mul: 0.50 }
};
const VM_FOV = 50;
// فيه إيدين جوّه الملف نفسه (مجسمات J-Toastie)؟
// الإيدين المشتركة لسه بتتعاير — نشغّلها لما تبقى مظبوطة
const WM_ARMS_ON = false;
const WM_HANDS = { pistol: false, rifle: true };
// الوضع الثابت اللي بنثبّت عليه كل سلاح (Grip عند المسدس هو وضع الإمساك)
const WM_CLIP = { pistol: 'Grip' };

function vmFit(m, targetLen) {
  const sx = m.bmax[0] - m.bmin[0], sy = m.bmax[1] - m.bmin[1], sz = m.bmax[2] - m.bmin[2];
  const len = Math.max(sx, sy, sz) || 1;
  return { s: targetLen / len, c: [(m.bmin[0] + m.bmax[0]) / 2, (m.bmin[1] + m.bmax[1]) / 2, (m.bmin[2] + m.bmax[2]) / 2] };
}

// الحدود الحقيقية للمجسم بعد ما العظام تتطبق (الوضع اللي هنرسمه بيه فعلاً)
function vmFitSkinned(m, inst, targetLen) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const bones = inst && inst.bones;
  for (const pr of m.prims) {
    if (!pr.pos) continue;
    const pos = pr.pos, jt = pr.joints, wt = pr.weights;
    const skinned = !!(bones && jt && wt);
    const nm = pr.nodeMat;
    for (let i = 0; i < pos.length; i += 3) {
      const px = pos[i], py = pos[i + 1], pz = pos[i + 2];
      let x, y, z;
      if (skinned) {
        x = 0; y = 0; z = 0;
        const o4 = (i / 3) * 4;
        for (let k = 0; k < 4; k++) {
          const w = wt[o4 + k];
          if (!w) continue;
          const b = jt[o4 + k] * 16;
          x += w * (bones[b] * px + bones[b + 4] * py + bones[b + 8] * pz + bones[b + 12]);
          y += w * (bones[b + 1] * px + bones[b + 5] * py + bones[b + 9] * pz + bones[b + 13]);
          z += w * (bones[b + 2] * px + bones[b + 6] * py + bones[b + 10] * pz + bones[b + 14]);
        }
      } else if (nm) {
        let mm = nm;
        if (pr.boneAttach && inst && inst.world && inst.world[pr.boneAttach.node]) {
          const jw = inst.world[pr.boneAttach.node];
          const rel = M4.multiply(M4.create(), jw, pr.boneAttach.invBind);
          mm = M4.multiply(M4.create(), rel, nm);
        }
        x = mm[0] * px + mm[4] * py + mm[8] * pz + mm[12];
        y = mm[1] * px + mm[5] * py + mm[9] * pz + mm[13];
        z = mm[2] * px + mm[6] * py + mm[10] * pz + mm[14];
      } else { x = px; y = py; z = pz; }
      if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z;
      if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z;
    }
  }
  if (lo[0] > hi[0]) return null;
  const len = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
  return {
    s: targetLen / len,
    c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    len,
    box: [lo, hi]
  };
}

function loadWeaponModels() {
  G.wmodels = {};
  for (const id in WM_FILES) {
    Models.load('w_' + id, WM_FILES[id], null, { keepSkin: true }).then((m) => {
      // الوضع الافتراضي (Idle) بيجمع الإيدين حوالين السلاح — من غيره الإيدين مفرودة
      if (m.boneCount > 0) {
        m.inst = new CharInstance(m);
        const want = WM_CLIP[id] || 'Idle';
        const idle = resolveClip(m, want) || Object.keys(m.clips).find((k) => new RegExp(want, 'i').test(k)) || Object.keys(m.clips)[0];
        if (idle) m.inst.play(idle, 10);
        m.inst.blend = 1; // نبدأ من الوضع النهائي مش من الصفر
        // نثبّت الوضع عند لحظة معينة من الأنيميشن، عشان السلاح ما يتمايلش بين الفريمات
        if (m.inst.update) m.inst.update(0.45, G.R.gl);
        m.frozen = true;
      }
      // مسدس J-Toastie: دراعاته مش متحركة مع العظام (بتفضل مفرودة بعيد عن السلاح)
      // فبنشيل أي جزء بعيد عن كتلة السلاح، والدراعات المشتركة هي اللي بترسم معاه
      let armsInside = true;
      if (id === 'pistol') {
        const keep = m.prims.filter((pr) => {
          const f = vmFitSkinned({ prims: [pr] }, m.inst, 1);
          return f && f.len < 10;
        });
        if (keep.length) { m.prims = keep; armsInside = false; }
      }
      m.fit = vmFitSkinned(m, m.inst, (WM_GUNLEN[id] || 0.5) + (armsInside ? WM_ARMLEN : 0)) || vmFit(m, 0.6);
      G.wmodels[id] = m;
    }).catch((e) => { console.warn('weapon model failed', id, e); });
  }
  // معايرة: نعيد تثبيت وضع السلاح عند لحظة معينة من أنيميشن الـ Idle
  G.reposeWeapons = function (t) {
    const one = (m, id) => {
      if (!m || !m.inst) return;
      m.inst.time = 0;
      m.inst.blend = 1;
      m.inst.update(t, G.R.gl);
      m.frozen = true;
      if (id) m.fit = vmFitSkinned(m, m.inst, (WM_GUNLEN[id] || 0.5) + WM_ARMLEN) || m.fit;
    };
    for (const id in G.wmodels) one(G.wmodels[id], id);
    if (G.warms) one(G.warms, null);
  };
  // الإيدين المشتركة للأسلحة اللي من غير إيدين
  Models.load('w_arms', 'models/w/arms1.glb', null, { keepSkin: true }).then((m) => {
    if (m.boneCount > 0) {
      m.inst = new CharInstance(m);
      const idle = resolveClip(m, 'Idle') || Object.keys(m.clips).find((k) => /idle|grip/i.test(k)) || Object.keys(m.clips)[0];
      if (idle) m.inst.play(idle, 10);
      m.inst.blend = 1;
      if (m.inst.update) m.inst.update(0.016, G.R.gl);
    }
    m.fit = vmFitSkinned(m, m.inst, 0.45 + WM_ARMLEN) || vmFit(m, 0.6);
    // مقاس الإيد اليمين لوحدها (ساعد + كف) عشان نعايرها على قبضة السلاح
    const rp = m.prims.filter((pr, i) => i > 0);
    if (rp.length) m.fitR = vmFitSkinned({ prims: rp }, m.inst, 0.5) || m.fit;
    G.warms = m;
  }).catch(() => {});
}

// مصفوفة السلاح: توسيط المجسم على الأصل + لفّه بحيث الماسورة تتجه لقدام (-z)
function vmModelMatrix(base, fit, yaw, pitch, roll, mul) {
  const s = fit.s * (mul || 1);
  const T = M4.compose(M4.create(), [-fit.c[0], -fit.c[1], -fit.c[2]], 0, 1, 0, 0);
  const S = M4.compose(M4.create(), [0, 0, 0], 0, s, 0, 0);
  const Rm = M4.compose(M4.create(), [0, 0, 0], yaw, 1, pitch || 0, roll || 0);
  const M = M4.multiply(M4.create(), M4.multiply(M4.create(), Rm, S), T);
  return M4.multiply(M4.create(), base, M);
}

// اختيار مجسم حسب نوع الزومبي
const CLIP_ALIAS = {
  'Idle': ['Idle', 'Zombie Idle', 'Idle_Neutral'],
  'Walk': ['Walk', 'Zombie Walk', 'Walking'],
  'Run': ['Run', 'Zombie Running', 'Running'],
  'Attack': ['Attack', 'Zombie Attack', 'Idle_Attack', 'Punch'],
  'Bite': ['Bite', 'Attack', 'Zombie Attack'],
  'Hit': ['Hit', 'HitReact', 'Zombie Reaction Hit', 'HitRecieve'],
  'Death': ['Death', 'Zombie Dying', 'Dying'],
  'Scream': ['Scream', 'Idle']
};
// من اسم الحركة اللي شغالة دلوقتي لاسم الدور (Idle/Walk/...)
function clipToRole(clipName) {
  if (!clipName) return 'Idle';
  for (const role in CLIP_ALIAS) {
    if (CLIP_ALIAS[role].indexOf(clipName) >= 0) return role;
  }
  return 'Walk';
}

function resolveClip(model, name) {
  // الأولوية لخريطة المجسم نفسه
  if (model.clipMap && model.clipMap[name] && model.clips[model.clipMap[name]]) return model.clipMap[name];
  const opts = CLIP_ALIAS[name] || [name];
  for (const o of opts) if (model.clips[o]) return o;
  // مطابقة جزئية: أسماء Quaternius فيها بادئة (Zombie|ZombieWalk / EnemyArmature|Walk)
  const keys = Object.keys(model.clips);
  for (const o of opts) {
    const re = new RegExp('(^|[|_\\s])' + o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
    for (const k of keys) if (re.test(k)) return k;
  }
  for (const o of opts) {
    for (const k of keys) if (k.toLowerCase().indexOf(o.toLowerCase()) >= 0) return k;
  }
  return null;
}

// لون كل نوع زومبي
function ztint(type) {
  // لون ميت مائل للاخضر بدل ما يبانوا رجالة فاتحة
  if (type === 'runner') return [0.62, 0.80, 0.60];
  if (type === 'brute') return [0.72, 0.66, 0.56];
  if (type === 'boss') return [0.58, 0.60, 0.56];
  return [0.70, 0.80, 0.66];
}

function attachModel(z) {
  if (z.inst) return;
  const zc = ZCHAR[z.type] || ZCHAR.walker;
  const m = Models.get(zc.char);
  if (!m) {
    // المجسم مش محمّل؟ نطلبه في الخلفية ونستخدم أي مجسم متاح دلوقتي
    if (G.models && G.models.loading) loadChar(zc.char);
    const alt = Models.get((ZCHAR.walker || {}).char) || Models.get('fallback');
    if (alt) { z.charScale = 1; z.inst = new CharInstance(alt); z.pendingChar = zc.char; }
    return;
  }
  z.charScale = zc.scale || 1;
  if (!m) return;
  z.inst = new CharInstance(m);
  const idle = resolveClip(m, 'Idle');
  if (idle) z.inst.play(idle, 10);
  z.modelName = zc.char;
}

// تظبيط دقة الرسم لوحده: لو المتوسط وطى تحت 45 فريم/ثانية ننزل درجة،
// ولو رجع فوق 58 لمدة 6 ثواني نطلع درجة تاني
const RS_STEPS = [1.0, 0.85, 0.75, 0.6];
function applyScale() {
  if (!G.R) return;
  G.R.renderScale = G.autoScale || 0.9;
  G.R.fbReady = false;
  G.R.resize(window.innerWidth, window.innerHeight);
}
function autoScaleTick(rawDt) {
  const s = G.settings;
  if ((s.resScale || 'auto') !== 'auto') return;
  if (G.state !== 'playing') return;
  G.autoT = (G.autoT || 0) + rawDt;
  G.autoF = (G.autoF || 0) + 1;
  if (G.autoT < 2) return;
  const fps = G.autoF / G.autoT;
  G.autoT = 0; G.autoF = 0;
  const cur = G.autoScale || 0.9;
  let idx = 0, best = 9;
  for (let i = 0; i < RS_STEPS.length; i++) {
    const d = Math.abs(RS_STEPS[i] - cur);
    if (d < best) { best = d; idx = i; }
  }
  if (fps < 45 && idx < RS_STEPS.length - 1) {
    G.autoScale = RS_STEPS[idx + 1]; G.autoGood = 0; applyScale();
  } else if (fps > 58 && idx > 0) {
    G.autoGood = (G.autoGood || 0) + 1;
    if (G.autoGood >= 3) { G.autoScale = RS_STEPS[idx - 1]; G.autoGood = 0; applyScale(); }
  } else {
    G.autoGood = 0;
  }
}

function applySettings() {
  const s = G.settings;
  const r = G.R;
  // دقة الرسم: تلقائي (بتنزل لوحدها لو الـ FPS وطى) أو رقم ثابت من الإعدادات
  const rsPref = s.resScale || 'auto';
  if (rsPref === 'auto') {
    r.renderScale = G.autoScale || ((G.IN && G.IN.isTouch) ? 0.62 : 0.9);
  } else {
    r.renderScale = parseFloat(rsPref) || 1;
  }
  r.reflectOn = !!s.reflect;
  if (s.quality === 'low') r.reflScale = 0.35;
  else if (s.quality === 'high') r.reflScale = 0.6;
  else r.reflScale = 0.45;
  r.fbReady = false;
  G.A.setVolume(s.volume);
}

function showFatal() {
  const el = document.getElementById('fatal');
  if (el) el.style.display = 'flex';
}

// ---------------------------------------------------------------------
//  5) بدء اللعبة / إعادة اللعب
// ---------------------------------------------------------------------
function newGame() {
  const p = G.player;
  p.pos = (G.world.playerStart || [0, 0, 12]).slice();
  p.vel = [0, 0, 0];
  p.yaw = Math.PI; p.pitch = 0;
  p.health = 100; p.maxHealth = 100; p.alive = true;
  p.crouch = 0; p.sprint = 0; p.bob = 0; p.bobAmt = 0; p.regenT = 0;
  p.ads = 0; p.lastHitT = -99;

  // كل الأسلحة مفتوحة من أول الماتش — مفيش شراء ولا نقاط
  G.weapons = WEAPONS.map((w) => ({
    def: w, mag: w.mag, reserve: w.reserveMax, owned: true
  }));
  G.cur = 2; G.fireT = 0; G.reloadT = 0; G.reloading = false;
  G.recoilKick = 0; G.recoilPitch = 0; G.recoilYaw = 0; G.spreadHeat = 0;
  G.zombies = []; G.pickups = []; G.particles = []; G.tracers = [];
  G.decals = []; G.floats = [];
  G.waves = { round: 0, state: 'intermission', toSpawn: 0, spawnT: 0, interT: 1.2, queue: [] };
  G.score = 0; G.points = 600; G.kills = 0; G.headshots = 0; G.shots = 0; G.hits = 0;
  G.gate = { open: false, t: 0 };
  G.shopOpen = false;
  G.powerups = { instakill: 0, double: 0 };
  G.grenades = 2;
  G.camShake = 0; G.hurtFlash = 0;
  G.time = 0;
  G.startTime = performance.now();
  G.state = 'playing';
  G.A.start();
  hideAllMenus();
  G.IN.requestLock();
}

// ---------------------------------------------------------------------
//  6) تحديث اللاعب
// ---------------------------------------------------------------------
const EYE_STAND = 1.72, EYE_CROUCH = 1.08;

function updatePlayer(dt) {
  const p = G.player, IN = G.IN;
  const s = G.settings;

  // النظر بالماوس
  const m = IN.consumeMouse();
  const sens = 0.0022 * s.sens;
  p.yaw -= m.x * sens;
  p.pitch -= m.y * sens * (s.invertY ? -1 : 1);
  p.pitch = clamp(p.pitch, -1.45, 1.45);

  // حركة
  let fw = 0, sd = 0;
  if (IN.down('KeyW') || IN.down('ArrowUp')) fw += 1;
  if (IN.down('KeyS') || IN.down('ArrowDown')) fw -= 1;
  if (IN.down('KeyD') || IN.down('ArrowRight')) sd += 1;
  if (IN.down('KeyA') || IN.down('ArrowLeft')) sd -= 1;
  if (IN.isTouch) { fw += -IN.touchMove.y; sd += IN.touchMove.x; }
  const mag = Math.hypot(fw, sd);
  if (mag > 1) { fw /= mag; sd /= mag; }

  const wantCrouch = IN.down('ControlLeft') || IN.down('KeyC');
  const wantSprint = (IN.down('ShiftLeft') || IN.down('ShiftRight')) && fw > 0.1 && !wantCrouch && p.ads < 0.5;

  p.crouch = lerp(p.crouch, wantCrouch ? 1 : 0, dt * 10);
  p.sprint = lerp(p.sprint, wantSprint ? 1 : 0, dt * 6);

  const base = 5.4;
  const speed = base * (1 - p.crouch * 0.52) * (1 + p.sprint * 0.42) * (1 - p.ads * 0.35);

  const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
  // اتجاه للأمام في المستوى: (-sin, -cos)
  const wishX = (sinY * fw - cosY * sd) * speed;
  const wishZ = (cosY * fw + sinY * sd) * speed;

  const accel = p.onGround ? 14 : 3;
  p.vel[0] = lerp(p.vel[0], wishX, clamp(dt * accel, 0, 1));
  p.vel[2] = lerp(p.vel[2], wishZ, clamp(dt * accel, 0, 1));

  // قفز
  if ((IN.down('Space') || (IN.isTouch && IN.touchJump)) && p.onGround) {
    p.vel[1] = 5.4; p.onGround = false;
  }
  p.vel[1] -= 19 * dt;

  p.pos[0] += p.vel[0] * dt;
  p.pos[2] += p.vel[2] * dt;
  p.pos[1] += p.vel[1] * dt;

  // الأرض ممكن تكون عالية (سلم/سطح)
  const gh = WORLD.groundAt(G.world.colliders, p.pos[0], p.pos[2], 0.42, p.pos[1]);
  if (p.pos[1] <= gh + 0.001 && p.vel[1] <= 0.01) {
    p.pos[1] = gh; p.vel[1] = 0; p.onGround = true;
  } else {
    p.onGround = false;
  }

  // تصادم مع الخريطة
  const r = 0.42;
  const res = resolveCircle(p.pos[0], p.pos[2], r, G.world.colliders, p.pos[1] + 0.15, p.pos[1] + 1.75);
  p.pos[0] = res[0]; p.pos[2] = res[1];
  // حدود الخريطة
  const lim = WORLD.size / 2 - 1.5;
  p.pos[0] = clamp(p.pos[0], -lim, lim);
  p.pos[2] = clamp(p.pos[2], -lim, lim);

  // اهتزاز المشي + خطوات
  const moving = Math.hypot(p.vel[0], p.vel[2]);
  const targetBob = clamp(moving / 6, 0, 1.3);
  p.bobAmt = lerp(p.bobAmt, targetBob, dt * 8);
  p.bob += dt * (7.5 + p.sprint * 3.5) * (0.4 + p.bobAmt);
  if (p.bobAmt > 0.25 && p.onGround) {
    p.stepT += dt * (1.9 + p.sprint * 1.2) * (0.5 + p.bobAmt);
    if (p.stepT > 1) { p.stepT = 0; G.A.step(rand(-0.2, 0.2), 0.5 + p.sprint * 0.3, true); }
  }

  // تجديد الصحة
  p.regenT += dt;
  if (p.health < p.maxHealth && G.time - p.lastHitT > 4.5 && p.alive) {
    p.health = Math.min(p.maxHealth, p.health + dt * 11);
  }

  // ADS (تصويب)
  const wantAds = (IN.right || (IN.isTouch && IN.touchAds)) && !G.reloading;
  p.ads = lerp(p.ads, wantAds ? 1 : 0, dt * 12);

  // تبريد الإرتداد
  G.recoilKick = lerp(G.recoilKick, 0, dt * 9);
  G.recoilPitch = lerp(G.recoilPitch, 0, dt * 7);
  G.recoilYaw = lerp(G.recoilYaw, 0, dt * 7);
  G.spreadHeat = Math.max(0, G.spreadHeat - dt * 2.2);
  G.camShake = Math.max(0, G.camShake - dt * 2.6);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt * 1.6);
}

// ---------------------------------------------------------------------
//  7) الأسلحة: ضرب، إعادة تلقيم، تبديل
// ---------------------------------------------------------------------
function currentWeapon() { return G.weapons[G.cur]; }

function updateWeapon(dt) {
  const w = currentWeapon();
  if (!w) return;
  const IN = G.IN;
  G.fireT -= dt;

  // تبديل بالعجلة أو الأرقام
  const wheel = IN.consumeWheel();
  if (wheel !== 0) switchWeapon((G.cur + (wheel > 0 ? 1 : -1) + G.weapons.length) % G.weapons.length);
  for (let i = 0; i < G.weapons.length && i < 5; i++) {
    if (IN.down('Digit' + (i + 1))) switchWeapon(i);
  }
  if (IN.down('KeyQ')) { /* احتياطي */ }

  if (G.reloading) {
    G.reloadT -= dt;
    if (G.reloadT <= 0) finishReload();
    return;
  }

  const wantFire = IN.left || (IN.isTouch && IN.touchFire);
  if (wantFire && G.fireT <= 0 && G.switchT <= 0) {
    if (w.mag > 0) {
      fire();
      if (!w.def.auto) { /* ضغطة واحدة */ }
    } else {
      G.A.dryFire();
      G.fireT = 0.25;
      startReload();
    }
  }

  // إعادة تلقيم يدوية
  if (IN.down('KeyR') && w.mag < w.def.mag && !G.reloading && w.reserve > 0) startReload();

  if (G.switchT > 0) G.switchT -= dt;
}

// (اختبارات) نصدّر الدالة عشان نبدّل السلاح من الكونسول
G.switchWeapon = (i) => switchWeapon(i);
function switchWeapon(i) {
  if (i === G.cur || G.switchT > 0) return;
  if (G.weapons[i] && !G.weapons[i].owned) { G.weapons[i].owned = true; }
  G.cur = i;
  G.switchT = 0.35;
  G.reloading = false;
  G.reloadT = 0;
  G.A.reloadClick(0);
}

function startReload() {
  const w = currentWeapon();
  if (!w || G.reloading || w.reserve <= 0 || w.mag >= w.def.mag) return;
  G.reloading = true;
  G.reloadT = w.def.reload;
  G.A.reloadClick(0);
  setTimeout(() => { if (G.reloading) G.A.reloadClick(1); }, w.def.reload * 550);
}

function finishReload() {
  const w = currentWeapon();
  G.reloading = false;
  if (!w) return;
  const need = w.def.mag - w.mag;
  const take = Math.min(need, w.reserve);
  w.mag += take;
  w.reserve -= take;
  G.A.reloadClick(1);
}

function fire() {
  const w = currentWeapon();
  const p = G.player;
  if (!w) return;
  if (w.mag <= 0) return;
  w.mag--;
  G.fireT = 60 / w.def.rpm;
  G.shots++;
  G.A.shot(w.def.sound, rand(-0.15, 0.15));
  // الطلقة صوت بيسمعه الزومبي القريب
  G.lastNoise = { x: p.pos[0], z: p.pos[2], t: 0.4 };

  // اهتزاز الكاميرا والإرتداد
  const rec = w.def.recoil * (1 - p.ads * 0.45);
  G.recoilPitch += rec * 0.011;
  G.recoilYaw += rand(-0.5, 0.5) * rec * 0.004;
  G.recoilKick = Math.min(1.2, G.recoilKick + w.def.kick * 3);
  G.camShake = Math.min(1.5, G.camShake + w.def.kick * 1.6);
  G.spreadHeat = Math.min(3.5, G.spreadHeat + 0.55);

  // نقطة الطلقة
  const eye = cameraEye();
  const dir = cameraDir(G.recoilPitch * 0 + 0);
  const spread = (w.def.spread * (1 - p.ads * 0.55) + G.spreadHeat * 0.35 + Math.hypot(p.vel[0], p.vel[2]) * w.def.moveSpread * 0.35) * Math.PI / 180;

  const muzzle = muzzlePos();
  for (let i = 0; i < w.def.pellets; i++) {
    const d = spreadDir(dir, spread);
    traceBullet(eye, d, w, i === 0, muzzle);
  }

  // وميض الفوهة
  G.muzzleI = 1.0;
  G.muzzleT = 0.06;
  for (let i = 0; i < 5; i++) {
    G.particles.push({
      pos: [muzzle[0], muzzle[1], muzzle[2]],
      vel: [dir[0] * rand(2, 9) + rand(-1.5, 1.5), dir[1] * rand(2, 9) + rand(-1, 1.5), dir[2] * rand(2, 9) + rand(-1.5, 1.5)],
      life: rand(0.05, 0.14), maxLife: 0.14, size: rand(0.02, 0.05), col: [1, 0.75, 0.3], additive: true, grav: 0
    });
  }
}

// اتجاه الكاميرا الحقيقي (مع النظر)
function cameraDir(extraPitch) {
  const p = G.player;
  const pitch = clamp(p.pitch + G.recoilPitch + (extraPitch || 0), -1.5, 1.5);
  const yaw = p.yaw + G.recoilYaw;
  const cp = Math.cos(pitch);
  return [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
}

function cameraEye() {
  const p = G.player;
  const eyeH = lerp(EYE_STAND, EYE_CROUCH, p.crouch);
  const bobY = Math.sin(p.bob * 2) * 0.028 * p.bobAmt;
  return [p.pos[0], p.pos[1] + eyeH + bobY, p.pos[2]];
}

function muzzlePos() {
  const eye = cameraEye();
  const d = cameraDir(0);
  const right = [-Math.cos(G.player.yaw), 0, Math.sin(G.player.yaw)];
  return [
    eye[0] + d[0] * 0.75 + right[0] * 0.16,
    eye[1] + d[1] * 0.75 - 0.12,
    eye[2] + d[2] * 0.75 + right[2] * 0.16
  ];
}

function spreadDir(d, spread) {
  if (spread <= 0) return d;
  const up = [0, 1, 0];
  let right = V3.cross(d, up);
  if (V3.len(right[0], right[1], right[2]) < 0.01) right = [1, 0, 0];
  right = V3.norm(right);
  const upv = V3.norm(V3.cross(right, d));
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * spread;
  const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
  return V3.norm([
    d[0] + right[0] * dx + upv[0] * dy,
    d[1] + right[1] * dx + upv[1] * dy,
    d[2] + right[2] * dx + upv[2] * dy
  ]);
}

// تتبع الطلقة: زومبي ولا حيطة؟
function traceBullet(origin, dir, w, primary, muzzle) {
  let bestT = w.def.range, bestZ = null, bestHead = false;
  const maxT = w.def.range;

  // الزومبي
  for (const z of G.zombies) {
    if (z.dead) continue;
    const hit = rayZombie(origin, dir, z, maxT);
    if (hit && hit.t < bestT) { bestT = hit.t; bestZ = z; bestHead = hit.head; }
  }
  // الخريطة
  for (const b of G.world.colliders) {
    const t = rayAABB(origin[0], origin[1], origin[2], dir[0], dir[1], dir[2], b);
    if (t >= 0 && t < bestT) { bestT = t; bestZ = null; bestHead = false; }
  }

  const hitPoint = [origin[0] + dir[0] * bestT, origin[1] + dir[1] * bestT, origin[2] + dir[2] * bestT];

  if (bestZ) {
    G.hits++;
    const dmgMul = bestHead ? w.def.headMul : 1;
    let dmg = w.def.dmg * dmgMul;
    if (G.powerups.instakill > 0) dmg = 99999;
    damageZombie(bestZ, dmg, dir, bestHead);
    G.A.zHit(hitPoint, 1);
    G.A.hitmark(bestHead);
    G.hitmarkT = 0.16;
    G.hitmarkHead = bestHead;
    bloodBurst(hitPoint, dir, bestHead ? 22 : 12);
  } else {
    // شرارة على الحيطة
    sparkBurst(hitPoint, dir);
    if (primary) G.A.impact('stone', hitPoint);
  }

  // أثر الطلقة
  if (primary || w.def.pellets === 1) {
    G.tracers.push({ a: muzzle, b: hitPoint, life: 0.055, maxLife: 0.055 });
  }
}

// شعاع ضد الزومبي: 3 كرات على الجسم + كرة للراس
function rayZombie(o, d, z, maxT) {
  const sc = z.scale;
  const cx = z.pos[0], cy = z.pos[1], cz = z.pos[2];
  const r = 0.34 * sc;
  let best = null;
  // الراس
  const headY = cy + 1.63 * sc;
  let t = raySphere(o, d, cx, headY, cz, 0.24 * sc);
  if (t >= 0 && t < maxT) best = { t, head: true };
  // الجسم (كور متراكبة = هيكل اسطواني مرن)
  const body = [[1.46, 0.34], [1.28, 0.37], [1.08, 0.38], [0.88, 0.37], [0.68, 0.36], [0.46, 0.34], [0.26, 0.31]];
  for (const [yy, rr] of body) {
    const tt = raySphere(o, d, cx, cy + yy * sc, cz, rr * sc);
    if (tt >= 0 && tt < maxT && (!best || tt < best.t)) best = { t: tt, head: false };
  }
  return best;
}

function raySphere(o, d, cx, cy, cz, r) {
  const lx = cx - o[0], ly = cy - o[1], lz = cz - o[2];
  const tca = lx * d[0] + ly * d[1] + lz * d[2];
  if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = r * r;
  if (d2 > r2) return -1;
  const thc = Math.sqrt(r2 - d2);
  return tca - thc;
}

function damageZombie(z, dmg, dir, head) {
  if (z.dead) return;
  z.hp -= dmg;
  G.points += 10;
  z.hitFlash = 0.14;
  z.stagger = Math.max(z.stagger, head ? 0.22 : 0.12);
  const kb = (z.type === 'brute' || z.type === 'boss') ? 0.12 : 0.45;
  z.vel[0] += dir[0] * kb;
  z.vel[2] += dir[2] * kb;
  if (z.hp <= 0) killZombie(z, head);
}

function killZombie(z, head) {
  z.dead = true;
  z.deathT = 0;
  z.deathDir = rand(-1, 1) > 0 ? 1 : -1;
  G.kills++;
  if (head) G.headshots++;
  const mult = G.powerups.double > 0 ? 2 : 1;
  const pts = Math.round(ZTYPES[z.type].score * mult * (head ? 1.4 : 1));
  G.score += pts; G.points += pts;
  G.A.flesh(0, 1);
  G.A.zDeath([z.pos[0], z.pos[1] + 1.2 * z.scale, z.pos[2]], 1);
  bloodBurst([z.pos[0], z.pos[1] + 1.1 * z.scale, z.pos[2]], [0, 0.3, 0], 18);

  // احتمال سقوط حاجة
  const roll = Math.random();
  if (roll < 0.16) spawnPickup('ammo', z.pos);
  else if (roll < 0.25) spawnPickup('health', z.pos);
  else if (roll < 0.275) spawnPickup(['instakill', 'maxammo', 'double', 'nuke'][randInt(0, 3)], z.pos);
}
// ---------------------------------------------------------------------
//  8) الزومبي
// ---------------------------------------------------------------------
// خط نظر: هل فيه حيطة بين الزومبي واللاعب؟
function losClear(z, p) {
  const ax = z.pos[0], ay = z.pos[1] + 1.45 * z.scale, az = z.pos[2];
  const bx = p.pos[0], by = p.pos[1] + 1.55, bz = p.pos[2];
  let dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len; dy /= len; dz /= len;
  for (let i = 0; i < G.world.colliders.length; i++) {
    const b = G.world.colliders[i];
    const t = rayAABB(ax, ay, az, dx, dy, dz, b);
    if (t >= 0.15 && t < len - 0.5) return false;
  }
  return true;
}

function spawnZombie(type, at) {
  const t = ZTYPES[type];
  const r = G.waves.round;
  const hpScale = 1 + (r - 1) * 0.11;
  const z = {
    type, pos: [at[0], -1.7, at[2]], vel: [0, 0, 0], yaw: rand(0, 6.28),
    hp: t.hp * hpScale, maxHp: t.hp * hpScale,
    speed: t.speed * (1 + Math.min(0.5, (r - 1) * 0.028)),
    scale: t.scale, radius: t.radius, dmg: t.dmg * (1 + (r - 1) * 0.05),
    state: 'chase', attackT: 0, attackCd: rand(0, 0.7),
    walk: rand(0, 6.28), hitFlash: 0, stagger: 0,
    dead: false, deathT: 0, variant: randInt(0, 2), tint: ztint(type),
    growlT: rand(1, 5), riseT: 0.75, armRaise: 0,
    // إحساس: مش عارف مكان اللاعب غير لما يشوفه أو يسمع صوت
    aware: 0, lastSeen: null, senseT: rand(0, 0.4), lostT: 0, wanderT: 0, wander: null
  };
  G.zombies.push(z);
  attachModel(z);
  // دفع بسيط لو فيه حد واقف في نفس المكان
  const res = resolveCircle(z.pos[0], z.pos[2], z.radius, G.world.colliders, 0, 1.8);
  z.pos[0] = res[0]; z.pos[2] = res[1];
  return z;
}

function updateZombies(dt) {
  const p = G.player;
  // الصوت بيخفت مع الوقت
  if (G.lastNoise) G.lastNoise.t -= dt;
  const alive = [];
  for (let i = 0; i < G.zombies.length; i++) {
    const z = G.zombies[i];

    if (z.dead) {
      z.deathT += dt;
      if (z.deathT > 2.6) { continue; }
      alive.push(z);
      continue;
    }

    // طلوع من الأرض في أول ظهور
    if (z.riseT > 0) {
      z.riseT -= dt;
      z.pos[1] = -1.7 * Math.max(0, z.riseT / 0.75);
      if (z.riseT <= 0) z.pos[1] = 0;
    }

    z.hitFlash = Math.max(0, z.hitFlash - dt);
    if (z.stagger > 0) z.stagger -= dt;

    const dx = p.pos[0] - z.pos[0], dz = p.pos[2] - z.pos[2];
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist, nz = dz / dist;
    z.distToPlayer = dist;

    // ===== إحساس كل نوع: نظر وسمع =====
    const zt = ZTYPES[z.type];
    z.senseT -= dt;
    if (z.senseT <= 0) {
      z.senseT = 0.28 + Math.random() * 0.18;
      const sightR = (zt.sight || 24) * (1 - p.crouch * 0.45);
      const sees = dist < sightR && losClear(z, p);
      if (sees) {
        z.aware = 1; z.lostT = 0;
        z.lastSeen = [p.pos[0], p.pos[2]];
      } else if (z.aware) {
        z.lostT += 0.32;
        if (z.lostT > 7) z.aware = 0;
      }
      // السمع: أي صوت قريب (طلقة/انفجار) ينبّه اللي في مداه
      const nz = G.lastNoise;
      if (nz && nz.t > 0) {
        const nd = Math.hypot(nz.x - z.pos[0], nz.z - z.pos[2]);
        if (nd < (zt.hear || 30)) {
          z.aware = 1; z.lostT = 0;
          z.lastSeen = [nz.x, nz.z];
        }
      }
    }

    // وجهه ناحية اللاعب
    const targetYaw = Math.atan2(nx, nz);
    let dy = targetYaw - z.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    z.yaw += clamp(dy, -4 * dt, 4 * dt);

    // هل يهجم؟
    const reach = ZTYPES[z.type].reach * (0.85 + z.scale * 0.15);
    if (dist < reach && z.attackCd <= 0 && p.alive && z.riseT <= 0) {
      z.state = 'attack';
      z.attackT = 0.34;
      z.attackCd = 1.15 + rand(0, 0.35);
      z.attackHit = false;
    }
    z.attackCd = Math.max(0, z.attackCd - dt);

    let speedMul = 1;
    if (z.state === 'attack') {
      z.attackT -= dt;
      z.armRaise = Math.min(1, z.armRaise + dt * 7);
      if (z.attackT <= 0.12 && !z.attackHit) {
        z.attackHit = true;
        if (dist < reach * 1.15 && p.alive) {
          hurtPlayer(z.dmg, z.pos);
          G.A.flesh(0, 0.8);
          G.A.zAttack([z.pos[0], z.pos[1] + 1.2, z.pos[2]], 0.9);
        }
      }
      if (z.attackT <= 0) z.state = 'chase';
      speedMul = 0.12;
    } else {
      z.armRaise = Math.max(0, z.armRaise - dt * 3);
    }
    if (z.stagger > 0) speedMul *= 0.15;

    // هدف الحركة: اللاعب لو منتبه، وإلا آخر مكان شافه/سمعه، وإلا نقطة تمشية
    let goalX = p.pos[0], goalZ = p.pos[2];
    if (!z.aware) {
      // لسه مش منتبه: بيفضل يقرب من اللاعب بهدوء، ولما يوصل قريب بيلف حواليه
      const stopR = Math.max(6, (zt.sight || 24) * 0.55);
      if (z.lastSeen) { goalX = z.lastSeen[0]; goalZ = z.lastSeen[1]; }
      else if (dist > stopR) { goalX = p.pos[0]; goalZ = p.pos[2]; }
      else {
        z.wanderT -= dt;
        if (!z.wander || z.wanderT <= 0) {
          z.wanderT = rand(4, 8);
          // بيدور حوالين اللاعب (بيشم ريحته) — بيمشي أبطأ لحد ما يشوفه أو يسمعه
          const wx = p.pos[0] - z.pos[0], wz = p.pos[2] - z.pos[2];
          const wd = Math.hypot(wx, wz) || 1;
          const wr = rand(5, 11);
          const wl = WORLD.size / 2 - 2.5;
          z.wander = [clamp(z.pos[0] + (wx / wd) * wr + rand(-3.5, 3.5), -wl, wl),
                      clamp(z.pos[2] + (wz / wd) * wr + rand(-3.5, 3.5), -wl, wl)];
        }
        goalX = z.wander[0]; goalZ = z.wander[1];
      }
      speedMul *= 0.62;
    }
    // حركة: مسار محسوب على جريد الملاحة
    z.pathT = (z.pathT || 0) - dt;
    if (!z.path || z.pathT <= 0) {
      // الزومبي البعيد بيتحسب على فترات أطول (توفير في الأداء)
      z.pathT = dist > 34 ? rand(1.4, 2.4) : rand(0.55, 1.0);
      const pth = WORLD.findPath(G.world.nav, z.pos[0], z.pos[2], goalX, goalZ);
      z.path = pth ? WORLD.simplifyPath(G.world.nav, pth, z.pos[0], z.pos[2]) : null;
      z.pathI = 0;
    }
    let tx = goalX, tz = goalZ;
    if (z.path && z.path.length) {
      while (z.pathI < z.path.length &&
        Math.hypot(z.path[z.pathI][0] - z.pos[0], z.path[z.pathI][1] - z.pos[2]) < 0.7) {
        z.pathI++;
      }
      if (z.pathI < z.path.length) { tx = z.path[z.pathI][0]; tz = z.path[z.pathI][1]; }
    }
    let mx = tx - z.pos[0], mz = tz - z.pos[2];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;

    // تباعد بين الزومبي
    let sepX = 0, sepZ = 0;
    for (let j = 0; j < G.zombies.length; j++) {
      if (j === i) continue;
      const o = G.zombies[j];
      if (o.dead) continue;
      const ox = z.pos[0] - o.pos[0], oz = z.pos[2] - o.pos[2];
      const d2 = ox * ox + oz * oz;
      const minD = z.radius + o.radius;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        sepX += (ox / d) * (1 - d / minD);
        sepZ += (oz / d) * (1 - d / minD);
      }
    }

    // ما يقفش جوه اللاعب — يقف عند مسافة الهجوم بالظبط
    if (dist < reach * 0.92) speedMul = 0;
    const sp = z.speed * speedMul;
    z.vel[0] = lerp(z.vel[0], (mx + sepX * 1.6) * sp, clamp(dt * 8, 0, 1));
    z.vel[2] = lerp(z.vel[2], (mz + sepZ * 1.6) * sp, clamp(dt * 8, 0, 1));

    z.pos[0] += z.vel[0] * dt;
    z.pos[2] += z.vel[2] * dt;

    const res = resolveCircle(z.pos[0], z.pos[2], z.radius, G.world.colliders, z.pos[1] + 0.25, z.pos[1] + 1.5 * z.scale);
    z.pos[0] = res[0]; z.pos[2] = res[1];
    // الزومبي بيمشي على السلالم والأسطح
    const zg = WORLD.groundAt(G.world.colliders, z.pos[0], z.pos[2], z.radius * 0.8, z.pos[1]);
    if (z.riseT <= 0) z.pos[1] = lerp(z.pos[1], zg, clamp(dt * 9, 0, 1));
    const lim = WORLD.size / 2 - 1.2;
    z.pos[0] = clamp(z.pos[0], -lim, lim);
    z.pos[2] = clamp(z.pos[2], -lim, lim);

    // ما يمشيش وهو واقف في نفس مكانه
    const spd = Math.hypot(z.vel[0], z.vel[2]);
    z.walk += dt * (1.6 + spd * 1.7);

    // الأنيميشن
    if (z.inst) {
      let want = 'Idle';
      const spd2 = Math.hypot(z.vel[0], z.vel[2]);
      if (z.dead) want = 'Death';
      else if (z.state === 'attack') want = 'Attack';
      else if (spd2 > 2.3) want = 'Run';
      else if (spd2 > 0.35) want = 'Walk';
      let clip = resolveClip(z.inst.m, want) || resolveClip(z.inst.m, 'Walk') || z.inst.clipName;
      if (clip) {
        z.inst.loop = want !== 'Death';
        z.inst.play(clip, want === 'Death' ? 12 : 8);
      }
      // سرعة الأنيميشن تتبع سرعة الحركة عشان الرجل ما تزحفش على الأرض
      if (want === 'Walk') z.inst.rate = clamp(spd2 / 1.02, 0.55, 1.75);
      else if (want === 'Run') z.inst.rate = clamp(spd2 / 2.25, 0.6, 1.7);
      else z.inst.rate = 1;
      z.inst.update(dt, G.R.gl);
    }

    // زمجرة من وقت للتاني
    z.growlT -= dt;
    if (z.growlT <= 0) {
      z.growlT = rand(2.5, 8);
      if (dist < 34) {
        const pan = panFor(z.pos);
        G.A.growl(pan, clamp(1 - dist / 34, 0.08, 1), [z.pos[0], z.pos[1] + 1.4, z.pos[2]]);
      }
    }

    alive.push(z);
  }
  G.zombies = alive;
}

function panFor(pos) {
  const p = G.player;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const rx = -fz, rz = fx;
  const dx = pos[0] - p.pos[0], dz = pos[2] - p.pos[2];
  const d = Math.hypot(dx, dz) || 1;
  return clamp((dx * rx + dz * rz) / d, -1, 1);
}

function hurtPlayer(dmg, from) {
  const p = G.player;
  if (!p.alive || G.state !== 'playing') return;
  p.health -= dmg;
  p.lastHitT = G.time;
  G.hurtFlash = Math.min(1, G.hurtFlash + dmg / 45);
  G.camShake = Math.min(2, G.camShake + dmg / 40);
  G.A.hurt();
  if (from) G.damageFrom = from.slice();
  if (p.health <= 0) {
    p.health = 0;
    p.alive = false;
    G.state = 'dead';
    G.A.death();
    G.IN.exitLock();
    setTimeout(showGameOver, 1200);
  }
}

// ---------------------------------------------------------------------
//  9) الموجات
// ---------------------------------------------------------------------
function updateWaves(dt) {
  const w = G.waves;
  if (G.state !== 'playing') return;
  // الزمن الحقيقي: لو الفريم بطيء (كارت ضعيف) اللعبة ما تتباطأش والزومبي يظهر في وقته
  const rdt = Math.min(G.rawDt || dt, 0.5);

  if (w.state === 'intermission') {
    w.interT -= rdt;
    if (w.interT <= 0) startRound();
    return;
  }

  if (w.state === 'active') {
    if (w.toSpawn > 0) {
      w.spawnT -= rdt;
      if (w.spawnT <= 0 && aliveZombies() < w.maxAlive) {
        const type = w.queue.pop();
        if (type) {
          const at = pickSpawn();
          spawnZombie(type, at);
          w.toSpawn--;
          w.spawnT = w.interval;
        }
      }
    } else if (aliveZombies() === 0) {
      endRound();
    }
  }
}

function aliveZombies() {
  let n = 0;
  for (const z of G.zombies) if (!z.dead) n++;
  return n;
}

function startRound() {
  const w = G.waves;
  w.round++;
  const r = w.round;
  const count = Math.min(70, 7 + Math.floor(r * 3.1));
  w.queue = [];
  for (let i = 0; i < count; i++) {
    let type = 'walker';
    if (r >= 3 && Math.random() < Math.min(0.42, 0.1 + r * 0.045)) type = 'runner';
    if (r >= 5 && Math.random() < Math.min(0.2, 0.03 + r * 0.018)) type = 'brute';
    w.queue.push(type);
  }
  if (r % 5 === 0) w.queue.push('boss');
  w.toSpawn = w.queue.length;
  w.interval = Math.max(0.28, 1.15 - r * 0.045);
  w.maxAlive = Math.min(14, 6 + Math.floor(r * 1.2));
  w.spawnT = 0.05;   // أول زومبي يطلع على طول
  w.state = 'active';
  G.A.waveStart();
  showBanner('الموجة ' + r, r % 5 === 0 ? 'وحش ضخم جاي' : count + ' زومبي');
}

function endRound() {
  const w = G.waves;
  w.state = 'intermission';
  w.interT = 8.5;
  G.score += 250 * w.round;
  G.A.waveClear();
  // تعويض ذخيرة وصحة بسيط
  for (const wp of G.weapons) {
    wp.reserve = Math.min(wp.def.reserveMax, wp.reserve + Math.ceil(wp.def.mag * 1.5));
  }
  G.grenades = Math.min(4, G.grenades + 1);
  G.player.health = Math.min(G.player.maxHealth, G.player.health + 30);
  showBanner('خلصت الموجة ' + w.round, 'استعد — الجاية أصعب');
  if (G.score > G.best) {
    G.best = G.score;
    try { localStorage.setItem('zombie_best', String(G.best)); } catch (e) { }
  }
}

function pickSpawn() {
  const p = G.player.pos;
  const nav = G.world.nav;
  let best = null, bestD = -1;
  for (let i = 0; i < 6; i++) {
    const s = G.world.spawns[randInt(0, G.world.spawns.length - 1)];
    const d = Math.hypot(s[0] - p[0], s[2] - p[2]);
    if (d <= bestD) continue;
    // لازم يكون فيه طريق فعلي للاعب (عشان البوابة المقفولة)
    if (!WORLD.findPath(nav, s[0], s[2], p[0], p[2])) continue;
    bestD = d; best = s;
  }
  if (!best) {
    for (const s of G.world.spawns) {
      if (WORLD.findPath(nav, s[0], s[2], p[0], p[2])) return [s[0] + rand(-1.5, 1.5), 0, s[2] + rand(-1.5, 1.5)];
    }
    return [0, 0, 30];
  }
  return [best[0] + rand(-1.5, 1.5), 0, best[2] + rand(-1.5, 1.5)];
}

// ---------------------------------------------------------------------
//  10) الحاجات اللي بتتجمع
// ---------------------------------------------------------------------
function spawnPickup(type, pos) {
  G.pickups.push({ type, pos: [pos[0], 0, pos[2]], t: rand(0, 6), life: 26 });
}

function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const it = G.pickups[i];
    it.t += dt;
    it.life -= dt;
    const d = Math.hypot(it.pos[0] - p.pos[0], it.pos[2] - p.pos[2]);
    if (d < 1.35) {
      applyPickup(it.type);
      G.pickups.splice(i, 1);
      continue;
    }
    if (it.life <= 0) G.pickups.splice(i, 1);
  }
}

function applyPickup(type) {
  const p = G.player;
  if (type === 'ammo') {
    const w = currentWeapon();
    if (w) w.reserve = Math.min(w.def.reserveMax, w.reserve + Math.ceil(w.def.mag * 2));
    for (const wp of G.weapons) if (wp !== w) wp.reserve = Math.min(wp.def.reserveMax, wp.reserve + Math.ceil(wp.def.mag));
    toast('ذخيرة');
  } else if (type === 'health') {
    p.health = Math.min(p.maxHealth, p.health + 35);
    toast('صحة +35');
  } else if (type === 'instakill') {
    G.powerups.instakill = 14;
    toast('قتل فوري — 14 ثانية');
    G.A.powerup();
  } else if (type === 'maxammo') {
    for (const wp of G.weapons) wp.reserve = wp.def.reserveMax;
    toast('ذخيرة كاملة');
    G.A.powerup();
  } else if (type === 'double') {
    G.powerups.double = 22;
    toast('نقاط مضاعفة — 22 ثانية');
    G.A.powerup();
  } else if (type === 'nuke') {
    for (const z of G.zombies) if (!z.dead) killZombie(z, false);
    G.score += 500;
    G.camShake = 1.5;
    toast('قنبلة — كلهم ماتوا');
    G.A.explosion(0);
  }
  G.A.pickup();
}

// ---------------------------------------------------------------------
//  11) المؤثرات
// ---------------------------------------------------------------------
function bloodBurst(pos, dir, n) {
  for (let i = 0; i < n; i++) {
    const s = rand(1.2, 4.5);
    G.particles.push({
      pos: [pos[0], pos[1], pos[2]],
      vel: [dir[0] * s * 0.6 + rand(-2.2, 2.2), rand(0.5, 3.6), dir[2] * s * 0.6 + rand(-2.2, 2.2)],
      life: rand(0.35, 0.85), maxLife: 0.85, size: rand(0.02, 0.07),
      col: [0.55, 0.03, 0.03], additive: false, grav: 9
    });
  }
  // بقعة دم على الأرض
  if (Math.random() < 0.55) {
    G.decals.push({ pos: [pos[0] + rand(-0.25, 0.25), 0.012, pos[2] + rand(-0.25, 0.25)], size: rand(0.18, 0.42), col: [0.10, 0.012, 0.012, 0.55], life: 40 });
    if (G.decals.length > 90) G.decals.shift();
  }
}

function sparkBurst(pos, dir) {
  for (let i = 0; i < 6; i++) {
    G.particles.push({
      pos: [pos[0], pos[1], pos[2]],
      vel: [-dir[0] * rand(0.5, 2) + rand(-2, 2), rand(0.5, 3), -dir[2] * rand(0.5, 2) + rand(-2, 2)],
      life: rand(0.12, 0.32), maxLife: 0.32, size: rand(0.012, 0.03),
      col: [1, 0.8, 0.35], additive: true, grav: 7
    });
  }
}

function updateGate(dt) {
  if (!G.gate) G.gate = { open: false, t: 0 };
  if (G.gate.open && G.gate.t < 1) {
    G.gate.t = Math.min(1, G.gate.t + dt / 1.8);
    if (G.gate.t >= 1 && G.world.gateInfo) {
      const c = G.world.gateInfo.collider;
      const i = G.world.colliders.indexOf(c);
      if (i >= 0) G.world.colliders.splice(i, 1);
      toast('البوابة اتفتحت — المنطقة الجديدة مفتوحة');
    }
  }
  // القرب من الكشك
  if (G.world.gateInfo) {
    const k = G.world.gateInfo.kiosk;
    const d = Math.hypot(G.player.pos[0] - k[0], G.player.pos[2] - k[1]);
    G.nearKiosk = d < 3.2;
  }
}

function updateEffects(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life -= dt;
    if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    p.vel[1] -= (p.grav || 0) * dt;
    p.pos[0] += p.vel[0] * dt;
    p.pos[1] += p.vel[1] * dt;
    p.pos[2] += p.vel[2] * dt;
    if (p.pos[1] < 0.02) { p.pos[1] = 0.02; p.vel[1] *= -0.25; p.vel[0] *= 0.6; p.vel[2] *= 0.6; }
  }
  for (let i = G.tracers.length - 1; i >= 0; i--) {
    G.tracers[i].life -= dt;
    if (G.tracers[i].life <= 0) G.tracers.splice(i, 1);
  }
  for (let i = G.decals.length - 1; i >= 0; i--) {
    G.decals[i].life -= dt;
    if (G.decals[i].life <= 0) G.decals.splice(i, 1);
  }
  if (G.powerups.instakill > 0) G.powerups.instakill -= dt;
  if (G.powerups.double > 0) G.powerups.double -= dt;
  if (G.muzzleT > 0) { G.muzzleT -= dt; G.muzzleI = Math.max(0, G.muzzleT / 0.06); }
  else G.muzzleI = 0;
  if (G.hitmarkT > 0) G.hitmarkT -= dt;
  if (G.msgT > 0) G.msgT -= dt;
}

// ---------------------------------------------------------------------
//  12) القنابل اليدوية
// ---------------------------------------------------------------------
function throwGrenade() {
  if (G.grenades <= 0) return;
  G.grenades--;
  const eye = cameraEye();
  const d = cameraDir(0.25);
  G.projectiles = G.projectiles || [];
  G.projectiles.push({
    pos: [eye[0], eye[1], eye[2]],
    vel: [d[0] * 18, d[1] * 18 + 3, d[2] * 18],
    fuse: 2.3, mesh: null
  });
  G.A.reloadClick(0);
}

function updateProjectiles(dt) {
  if (!G.projectiles) G.projectiles = [];
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    pr.fuse -= dt;
    pr.vel[1] -= 18 * dt;
    pr.pos[0] += pr.vel[0] * dt;
    pr.pos[1] += pr.vel[1] * dt;
    pr.pos[2] += pr.vel[2] * dt;
    if (pr.pos[1] < 0.15) { pr.pos[1] = 0.15; pr.vel[1] *= -0.35; pr.vel[0] *= 0.7; pr.vel[2] *= 0.7; }
    for (const b of G.world.colliders) {
      if (pr.pos[0] > b.x0 && pr.pos[0] < b.x1 && pr.pos[1] > b.y0 && pr.pos[1] < b.y1 && pr.pos[2] > b.z0 && pr.pos[2] < b.z1) {
        pr.fuse = Math.min(pr.fuse, 0.05);
        break;
      }
    }
    if (pr.fuse <= 0) {
      explode(pr.pos);
      G.projectiles.splice(i, 1);
    }
  }
}

function explode(pos) {
  G.A.explosion(panFor(pos), pos);
  G.camShake = Math.min(3, G.camShake + 1.8 * clamp(1 - Math.hypot(pos[0] - G.player.pos[0], pos[2] - G.player.pos[2]) / 22, 0, 1));
  for (let i = 0; i < 42; i++) {
    G.particles.push({
      pos: [pos[0], pos[1] + 0.2, pos[2]],
      vel: [rand(-9, 9), rand(1, 12), rand(-9, 9)],
      life: rand(0.3, 0.9), maxLife: 0.9, size: rand(0.05, 0.18),
      col: [1, rand(0.4, 0.8), 0.2], additive: true, grav: 8
    });
  }
  G.decals.push({ pos: [pos[0], 0.014, pos[2]], size: 1.6, col: [0.02, 0.02, 0.02, 0.7], life: 60 });
  // ضرر
  for (const z of G.zombies) {
    if (z.dead) continue;
    const d = Math.hypot(z.pos[0] - pos[0], z.pos[2] - pos[2]);
    if (d < 7.5) {
      const dmg = 260 * clamp(1 - d / 7.5, 0.15, 1);
      damageZombie(z, dmg, V3.norm([z.pos[0] - pos[0], 0, z.pos[2] - pos[2]]), false);
    }
  }
  const pd = Math.hypot(G.player.pos[0] - pos[0], G.player.pos[2] - pos[2]);
  if (pd < 5.5) hurtPlayer(28 * clamp(1 - pd / 5.5, 0.2, 1), pos);
}
// ---------------------------------------------------------------------
//  13) الرسم
// ---------------------------------------------------------------------
function buildEnv() {
  const p = G.player;
  const inMenu = (G.state === 'menu');
  const eye = inMenu ? MENU_EYE : cameraEye();
  const dir = inMenu ? MENU_SPOT_DIR : cameraDir(0);

  // أقرب 4 أنوار للاعب
  const pl = new Float32Array(16), plc = new Float32Array(16);
  const sorted = G.world.lights
    .map(l => ({ l, d: Math.hypot(l.pos[0] - p.pos[0], l.pos[2] - p.pos[2]) }))
    .sort((a, b) => a.d - b.d);
  for (let i = 0; i < 4; i++) {
    const e = sorted[i];
    if (!e) { pl[i * 4 + 3] = 0; plc[i * 4 + 3] = 0; continue; }
    const l = e.l;
    let power = l.power * clamp(1 - e.d / 42, 0.25, 1);
    if (l.flicker) power *= 0.75 + Math.sin(G.time * 13 + i * 3) * 0.12 + Math.random() * 0.12;
    pl[i * 4] = l.pos[0]; pl[i * 4 + 1] = l.pos[1]; pl[i * 4 + 2] = l.pos[2]; pl[i * 4 + 3] = l.radius;
    plc[i * 4] = l.col[0]; plc[i * 4 + 1] = l.col[1]; plc[i * 4 + 2] = l.col[2]; plc[i * 4 + 3] = power;
  }

  const mz = muzzlePos();
  return {
    camPos: eye,
    // غروب: شمس واطية دافية + ضباب تقيل
    sunDir: V3.norm([-0.55, 0.26, 0.62]),
    sunCol: [0.52, 0.26, 0.12],
    skyCol: inMenu ? [0.115, 0.120, 0.175] : [0.062, 0.070, 0.115],
    gndCol: inMenu ? [0.055, 0.042, 0.042] : [0.030, 0.022, 0.024],
    fogCol: [0.045, 0.030, 0.030],
    fogDensity: 0.021,
    // في القائمة: كشاف دافي مسلّط على الزومبي (نفس إعدادات اللعب عشان الإضاءة تبان)
    flashPos: inMenu ? MENU_SPOT_POS : eye,
    flashDir: dir,
    flashCol: inMenu ? [4.0, 3.6, 3.0] : [1.15, 1.04, 0.84],
    flashOn: 1.0,
    flashInner: inMenu ? 0.88 : 0.97,
    flashOuter: inMenu ? 0.62 : 0.86,
    pointLights: pl,
    pointCols: plc,
    muzPos: mz,
    muzI: (G.muzzleI || 0) * 3.2
  };
}

// ---------------------------------------------------------------------
//  كادر القائمة الرئيسية: زومبي واقف في الشارع تحت كشاف
// ---------------------------------------------------------------------
// الكادر ده هو نفس كادر اللعب (كشاف اللاعب شغال) عشان الإضاءة تبان صح
const MENU_ZPOS = [-1.15, 0, 18.10];     // مكان الزومبي في الشارع
const MENU_ZYAW = 0.26;                  // لفّة جسمه ناحية الكاميرا
const MENU_EYE = [0.10, 1.62, 22.40];    // الكاميرا ورا اللاعب شوية
const MENU_TARGET = [-1.15, 1.32, 18.10];
const MENU_SPOT_POS = MENU_EYE;
const MENU_SPOT_DIR = V3.norm([
  MENU_TARGET[0] - MENU_SPOT_POS[0],
  MENU_TARGET[1] - MENU_SPOT_POS[1],
  MENU_TARGET[2] - MENU_SPOT_POS[2]
]);

function menuZombieUpdate(dt) {
  if (!G.menuChar) {
    const m = Models.get('zombie');
    if (!m) return;
    G.menuChar = new CharInstance(m);
    const c = resolveClip(m, 'Idle');
    if (c) G.menuChar.play(c, 6);
  }
  G.menuChar.update(dt, G.R.gl);
}

function render() {
  const R = G.R, p = G.player;
  const inMenu = (G.state === 'menu');
  const eye = cameraEye();
  let dir = cameraDir(0);

  // اهتزاز
  const sh = G.camShake;
  const shx = rand(-1, 1) * 0.012 * sh, shy = rand(-1, 1) * 0.012 * sh;
  const camPos = [eye[0] + shx, eye[1] + shy, eye[2]];
  const target = [camPos[0] + dir[0], camPos[1] + dir[1], camPos[2] + dir[2]];

  const baseFov = G.settings.fov;
  const w = currentWeapon();
  const zoom = w ? w.def.adsZoom : 1.2;
  const fov = lerp(baseFov, baseFov / zoom, p.ads);

  if (inMenu) {
    // كاميرا القائمة: كلوز-أب على الزومبي
    R.setCamera({ pos: MENU_EYE, target: MENU_TARGET, fov: 38, up: [0, 1, 0] });
  } else {
    R.setCamera({ pos: camPos, target, fov, up: [0, 1, 0] });
  }
  R.bgCol = [0.30, 0.20, 0.18];
  R.applyEnv(buildEnv());

  // ---- الانعكاس ----
  if (R.beginReflection()) {
    R.drawMesh(G.world.sky, IDENT, { material: (G.skyReady ? 4 : 2), raw: true });
    R.drawMesh(G.world.static, IDENT);
    drawZombies(true);
    R.endReflection();
  }

  // ---- الصورة الأساسية ----
  R.beginMain();
  R.drawMesh(G.world.sky, IDENT, { material: (G.skyReady ? 4 : 2), raw: true });
  R.drawMesh(G.world.static, IDENT);
  if (inMenu && G.menuChar) {
    const mm = M4.create();
    const us = G.menuChar.m.unitScale || 1;
    const cs = G.menuChar.m.charScale || 1;
    M4.compose(mm, [MENU_ZPOS[0], (G.menuChar.m.yOffset || 0) * cs, MENU_ZPOS[2]], MENU_ZYAW, us * cs, 0, 0);
    for (const prim of G.menuChar.m.prims) R.drawChar(prim, G.menuChar, mm, { shiny: 0.15, tint: [0.95, 0.9, 0.9] });
  }
  if (G.world.gate) {
    const gm = M4.create();
    const off = (G.gate ? G.gate.t : 0) * 4.3;
    M4.compose(gm, [0, -off, 0], 0, 1, 0, 0);
    R.drawMesh(G.world.gate, gm, { shiny: 0.3 });
  }
  R.drawMesh(G.world.floor, IDENT, { material: 1, shiny: 0.35 });
  drawZombies(false);
  drawPickups();
  drawProjectiles();
  drawEffects();

  // سلاح اللاعب (بعد مسح العمق عشان ما يخترقش الحيطة)
  const gl = R.gl;
  gl.clear(gl.DEPTH_BUFFER_BIT);
  drawViewmodel();
}

const IDENT = M4.identity(M4.create());

function drawZombies(inReflection) {
  const R = G.R;
  for (const z of G.zombies) {
    // بعيد؟ نرسمه بس لو قريب
    const d = Math.hypot(z.pos[0] - G.player.pos[0], z.pos[2] - G.player.pos[2]);
    if (d > 62) continue;
    if (inReflection && d > 26) continue;   // في الانعكاس نرسم القريب بس

    const model = M4.create();
    let rotX = 0;
    let y = z.pos[1];
    if (z.dead) {
      const t = Math.min(1, z.deathT / 0.55);
      rotX = -1.5 * t * t;
      if (z.deathT > 1.4) y -= (z.deathT - 1.4) * 0.75;
    }
    M4.compose(model, [z.pos[0], y, z.pos[2]], z.yaw, z.scale, rotX, 0);

    // تحريك الأجزاء
    const parts = new Float32Array(16 * 8);
    const spd = Math.hypot(z.vel[0], z.vel[2]);
    const wf = Math.min(1, spd / 1.4);
    const swing = Math.sin(z.walk) * 0.55 * (0.25 + wf);
    const lean = z.dead ? 0 : 0.12 + z.armRaise * 0.1;
    const armBase = -1.15 - z.armRaise * 0.95 + Math.sin(z.walk * 0.5) * 0.08;

    // 0: الجسم
    partMatrix(parts, 0, 0, 0.95, 0, 0, 0, 0);
    // 1: الراس
    partMatrix(parts, 1, 0, 1.52, 0, -lean * 0.6 + Math.sin(z.walk) * 0.05, 0, 0);
    // 2: دراع شمال
    partMatrix(parts, 2, -0.31, 1.4, 0, armBase + Math.sin(z.walk + 0.4) * 0.12, 0, 0.18);
    // 3: دراع يمين
    partMatrix(parts, 3, 0.31, 1.4, 0, armBase + Math.sin(z.walk + 0.9) * 0.12, 0, -0.18);
    // 4: رجل شمال
    partMatrix(parts, 4, -0.13, 0.9, 0, swing, 0, 0);
    // 5: رجل يمين
    partMatrix(parts, 5, 0.13, 0.9, 0, -swing, 0, 0);

    const hf = z.hitFlash > 0 ? Math.min(1, z.hitFlash / 0.14) : 0;
    const bt = z.tint || [1, 1, 1];
    const tint = [bt[0] * (1 + hf * 1.1), bt[1] * (1 - hf * 0.22), bt[2] * (1 - hf * 0.22)];

    if (z.inst && z.inst.boneTex) {
      const mm = M4.create();
      const us = z.inst.m.unitScale || 1;
      const cs = (z.inst.m.charScale || 1) * (z.charScale || 1);
      const yo = (z.inst.m.yOffset || 0) * z.scale * cs;
      M4.compose(mm, [z.pos[0], y + yo, z.pos[2]], z.yaw + (z.inst.m.yawOffset || 0), z.scale * us * cs, rotX, 0);
      for (const prim of z.inst.m.prims) {
        R.drawChar(prim, z.inst, mm, { tint, shiny: 0.1 });
      }
    } else {
      R.drawMesh(G.meshes['zombie' + z.variant], model, { skinned: true, parts, tint });
    }
  }
}

// مصفوفة جزء: دوران حول نقطة وصل ثابتة
function partMatrix(out, idx, px, py, pz, rx, ry, rz) {
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const m00 = cy * cz + sy * sx * sz;
  const m01 = -cy * sz + sy * sx * cz;
  const m02 = sy * cx;
  const m10 = cx * sz;
  const m11 = cx * cz;
  const m12 = -sx;
  const m20 = -sy * cz + cy * sx * sz;
  const m21 = sy * sz + cy * sx * cz;
  const m22 = cy * cx;
  const o = idx * 16;
  out[o] = m00; out[o + 1] = m10; out[o + 2] = m20; out[o + 3] = 0;
  out[o + 4] = m01; out[o + 5] = m11; out[o + 6] = m21; out[o + 7] = 0;
  out[o + 8] = m02; out[o + 9] = m12; out[o + 10] = m22; out[o + 11] = 0;
  out[o + 12] = px - (m00 * px + m01 * py + m02 * pz);
  out[o + 13] = py - (m10 * px + m11 * py + m12 * pz);
  out[o + 14] = pz - (m20 * px + m21 * py + m22 * pz);
  out[o + 15] = 1;
}

function drawPickups() {
  for (const it of G.pickups) {
    const m = M4.create();
    const y = 0.06 + Math.sin(it.t * 2.4) * 0.06;
    M4.compose(m, [it.pos[0], y, it.pos[2]], it.t * 1.4, 1, 0, 0);
    const fade = it.life < 5 ? (Math.sin(it.life * 12) * 0.5 + 0.5) : 1;
    G.R.drawMesh(G.meshes['p_' + it.type], m, { tint: [fade, fade, fade] });
  }
}

function drawProjectiles() {
  if (!G.projectiles) return;
  for (const pr of G.projectiles) {
    const m = M4.create();
    M4.compose(m, pr.pos, G.time * 8, 1, 0, 0);
    G.R.drawMesh(G.meshes.grenade, m, {});
  }
}

function drawEffects() {
  const R = G.R;
  const cam = cameraEye();
  const alpha = G.alpha, add = G.additive;
  alpha.clear(); add.clear();

  // بقع الدم والأثر
  for (const d of G.decals) {
    const s = d.size;
    const c = [d.col[0], d.col[1], d.col[2], d.col[3] * Math.min(1, d.life / 4)];
    alpha.rect(
      [d.pos[0] - s, d.pos[1], d.pos[2] - s],
      [d.pos[0] + s, d.pos[1], d.pos[2] - s],
      [d.pos[0] + s, d.pos[1], d.pos[2] + s],
      [d.pos[0] - s, d.pos[1], d.pos[2] + s], c
    );
  }

  // أثر الطلقات
  for (const t of G.tracers) {
    const a = t.a, b = t.b;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / l, uy = dy / l, uz = dz / l;
    // عمودي على الطلقة وعلى الكاميرا
    let px = -uz, py = 0, pz = ux;
    const pl = Math.hypot(px, py, pz) || 1; px /= pl; pz /= pl;
    const w = 0.018;
    const k = Math.min(1, t.life / t.maxLife);
    const c = [1, 0.85, 0.5, 0.75 * k];
    add.rect(
      [a[0] - px * w, a[1] - 0, a[2] - pz * w],
      [a[0] + px * w, a[1] + 0, a[2] + pz * w],
      [b[0] + px * w, b[1], b[2] + pz * w],
      [b[0] - px * w, b[1], b[2] - pz * w], c
    );
  }

  // الجزيئات
  for (const p of G.particles) {
    const k = Math.max(0, p.life / p.maxLife);
    const c = [p.col[0], p.col[1], p.col[2], k];
    const b = p.additive ? add : alpha;
    b.billboard(p.pos, p.size * (0.5 + k * 0.8), c, cam);
  }

  // وميض الفوهة
  if (G.muzzleI > 0.02) {
    const mz = muzzlePos();
    const s = 0.16 + Math.random() * 0.1;
    add.billboard(mz, s * 1.6, [1, 0.8, 0.45, G.muzzleI], cam);
    add.billboard(mz, s * 0.7, [1, 0.95, 0.85, G.muzzleI], cam);
  }

  // نور القنابل
  if (G.projectiles) {
    for (const pr of G.projectiles) {
      add.billboard(pr.pos, 0.06, [1, 0.3, 0.1, 0.8], cam);
    }
  }

  R.drawQuadBatch(alpha, false);
  R.drawQuadBatch(add, true);
}

function drawViewmodel() {
  const p = G.player;
  const w = currentWeapon();
  if (!w) return;
  // القناصة وهي مصوبة: نخفي السلاح ونعرض العدسة
  if (w.def.id === 'sniper' && p.ads > 0.75) return;

  const invView = M4.invert(M4.create(), G.R.view);
  const kick = G.recoilKick;
  const bobX = Math.sin(p.bob) * 0.014 * p.bobAmt;
  const bobY = Math.cos(p.bob * 2) * 0.011 * p.bobAmt;
  const ads = p.ads;

  const rx = kick * 0.42 + (G.reloading ? Math.sin(Math.min(1, (1 - G.reloadT / w.def.reload)) * Math.PI) * 0.5 : 0);
  const ry = -G.recoilYaw * 0.35;
  const rz = kick * 0.1;
  let oySwitch = 0;
  if (G.switchT > 0) oySwitch = -G.switchT * 0.45;

  const tint = G.powerups.instakill > 0 ? [1.0, 0.75, 0.7] : [1, 1, 1];
  const wm = G.wmodels && G.wmodels[w.def.id];

  if (wm && wm.fit) {
    // مسار السلاح الحقيقي (GLB) — كاميرا أضيق للسلاح بس، عشان ما يتمطش
    const wp = WM_POS[w.def.id] || WM_POS.rifle;
    let gx = wp[0] * (1 - ads * 0.55) + bobX * (1 - ads * 0.8);
    let gy = wp[1] * (1 - ads * 0.30) + bobY * (1 - ads * 0.8) + oySwitch;
    let gz = wp[2] + kick * 0.05;
    const ori = WM_ORI[w.def.id] || WM_ORI.rifle;
    let yaw = ori.yaw;
    let pitch = ori.pitch;
    let mul = ori.mul;
    let roll = ori.roll;
    const tune = window.__WMTUNE;
    if (tune) {
      if (tune.ox !== undefined) { gx = tune.ox; gy = tune.oy; gz = tune.oz; }
      if (tune.yaw !== undefined) yaw = tune.yaw;
      if (tune.pitch !== undefined) pitch = tune.pitch;
      if (tune.mul !== undefined) mul = tune.mul;
      if (tune.roll !== undefined) roll = tune.roll;
    }
    const glocal = M4.create();
    M4.compose(glocal, [gx, gy, gz], ry - 0.06, 1.0, rx + 0.045, rz);
    const gbase = M4.multiply(M4.create(), invView, glocal);

    const prevVP = G.R.curVP;
    const vmProj = M4.perspective(M4.create(), VM_FOV * Math.PI / 180, G.R.w / G.R.h, 0.02, 12);
    G.R.curVP = M4.multiply(M4.create(), vmProj, G.R.view);

    if (wm.inst && !wm.frozen) wm.inst.update(G.rawDt || 0.016, G.R.gl);
    const gm = vmModelMatrix(gbase, wm.fit, yaw, pitch, roll, mul);
    const hide = window.__WMHIDE || [];
    for (let pi2 = 0; pi2 < wm.prims.length; pi2++) {
      const prim = wm.prims[pi2];
      if (hide.indexOf(pi2) >= 0) continue; // (اختبارات) إخفاء بريم معيّن
      let pm = gm, pi = wm.inst || null;
      if (prim.boneAttach && wm.inst && wm.inst.world) {
        const rel = M4.multiply(M4.create(), wm.inst.world[prim.boneAttach.node], prim.boneAttach.invBind);
        pm = M4.multiply(M4.create(), M4.multiply(M4.create(), gm, rel), prim.nodeMat);
        pi = null; // المجسم مش بالعظام، فمينفعش نمرر العظام تاني
      } else if (prim.nodeMat) {
        pm = M4.multiply(M4.create(), gm, prim.nodeMat);
      }
      G.R.drawChar(prim, pi, pm, { shiny: 0.22, tint, vm: true });
    }
    // الأسلحة اللي من غير إيدين: نركّب الإيدين المشتركة
    if (WM_ARMS_ON && G.warms && G.warms.fit && !WM_HANDS[w.def.id]) {
      if (G.warms.inst) G.warms.inst.update(G.rawDt || 0.016, G.R.gl);
      const at = window.__ARMTUNE || {};
      // الإيدين ليها وضعها المستقل: مش بتلف مع السلاح
      let agx = gx + (at.ox || 0), agy = gy + (at.oy || 0), agz = gz + (at.oz || 0);
      const alocal = M4.create();
      M4.compose(alocal, [agx, agy, agz], ry - 0.06, 1.0, rx + 0.045, rz);
      const abase = M4.multiply(M4.create(), invView, alocal);
      const afit = (at.right && G.warms.fitR) || G.warms.fit;
      const am = vmModelMatrix(abase, afit,
        at.yaw !== undefined ? at.yaw : 0,
        at.pitch !== undefined ? at.pitch : 0,
        at.roll || 0,
        at.mul !== undefined ? at.mul : 1);
      for (const prim of G.warms.prims) {
        let pm = am, pi = G.warms.inst || null;
        if (prim.boneAttach && G.warms.inst && G.warms.inst.world) {
          const rel = M4.multiply(M4.create(), G.warms.inst.world[prim.boneAttach.node], prim.boneAttach.invBind);
          pm = M4.multiply(M4.create(), M4.multiply(M4.create(), am, rel), prim.nodeMat);
          pi = null;
        } else if (prim.nodeMat) {
          pm = M4.multiply(M4.create(), am, prim.nodeMat);
        }
        G.R.drawChar(prim, pi, pm, { shiny: 0.35, tint, vm: true });
      }
    }
    G.R.curVP = prevVP;
    return;
  }

  // البديل الكودي لو المجسم ما اتحمّلش
  const ox = lerp(0.235, 0.0, ads) + bobX * (1 - ads * 0.8);
  const oy = lerp(-0.265, -0.115, ads) + bobY * (1 - ads * 0.8);
  const oz = lerp(-0.46, -0.40, ads) + kick * 0.055;
  const local = M4.create();
  M4.compose(local, [ox, oy + oySwitch, oz], ry - 0.06, 1.0, rx + 0.045, rz);
  const model = M4.multiply(M4.create(), invView, local);
  G.R.drawMesh(G.meshes['w_' + w.def.id], model, { shiny: 0.55, tint, vm: true });
}
// ---------------------------------------------------------------------
//  14) الواجهة (HUD) والقوائم
// ---------------------------------------------------------------------
function $(id) { return document.getElementById(id); }

function setupMenus() {
  G.dom = {
    hud: $('hud'), healthFill: $('healthFill'), healthNum: $('healthNum'),
    ammoMag: $('ammoMag'), ammoRes: $('ammoRes'), weaponName: $('weaponName'),
    waveNum: $('waveNum'), zombieCount: $('zombieCount'), scoreNum: $('scoreNum'),
    crosshair: $('crosshair'), hitmarker: $('hitmarker'), damage: $('damage'),
    banner: $('banner'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'),
    toast: $('toast'), fps: $('fps'), power: $('powerup'), scope: $('scope'),
    menu: $('menu'), pause: $('pause'), gameover: $('gameover'), settings: $('settings'),
    touch: $('touch'), reloadBar: $('reloadBar'), reloadFill: $('reloadFill'),
    grenades: $('grenadeNum'), menuBest: $('menuBest'),
    shop: $('shop'), shopItems: $('shopItems'), shopPoints: $('shopPoints'), prompt: $('prompt')
  };
  const d = G.dom;
  if (d.menuBest) d.menuBest.textContent = G.best > 0 ? 'أفضل نتيجة: ' + G.best : '';

  $('btnPlay').onclick = () => { newGame(); };
  $('btnSettings').onclick = () => openSettings(true);
  $('btnResume').onclick = () => resumeGame();
  $('btnRestart').onclick = () => { newGame(); };
  $('btnPauseSettings').onclick = () => openSettings(false);
  $('btnRetry').onclick = () => { newGame(); };
  $('btnMenu').onclick = () => { G.state = 'menu'; hideAllMenus(); d.menu.style.display = 'flex'; if (d.menuBest) d.menuBest.textContent = G.best > 0 ? 'أفضل نتيجة: ' + G.best : ''; };
  $('btnCloseSettings').onclick = () => { d.settings.style.display = 'none'; saveSettings(); };
  $('btnCloseShop').onclick = () => closeShop();

  // إعدادات
  const s = G.settings;
  const sens = $('setSens'), fov = $('setFov'), vol = $('setVol'), qual = $('setQuality'), refl = $('setReflect'), inv = $('setInvert'), fpsc = $('setFps'), rsel = $('setRes');
  const inp = $('setInput');
  sens.value = s.sens; fov.value = s.fov; vol.value = Math.round(s.volume * 100); qual.value = s.quality; refl.checked = s.reflect; inv.checked = s.invertY; fpsc.checked = s.showFps;
  if (inp) { inp.value = s.inputMode || 'auto'; inp.onchange = () => { s.inputMode = inp.value; applyInputMode(); saveSettings(); }; }
  sens.oninput = () => { s.sens = parseFloat(sens.value); saveSettings(); };
  fov.oninput = () => { s.fov = parseInt(fov.value, 10); saveSettings(); };
  vol.oninput = () => { s.volume = parseInt(vol.value, 10) / 100; G.A.setVolume(s.volume); saveSettings(); };
  qual.onchange = () => { s.quality = qual.value; applySettings(); saveSettings(); };
  if (rsel) {
    rsel.value = s.resScale || 'auto';
    rsel.onchange = () => {
      s.resScale = rsel.value;
      if (s.resScale === 'auto') G.autoScale = (G.IN && G.IN.isTouch) ? 0.62 : 0.9;
      else G.autoScale = parseFloat(s.resScale) || 1;
      applySettings();
      applyScale();
      saveSettings();
    };
  }
  refl.onchange = () => { s.reflect = refl.checked; applySettings(); saveSettings(); };
  inv.onchange = () => { s.invertY = inv.checked; saveSettings(); };
  fpsc.onchange = () => { s.showFps = fpsc.checked; saveSettings(); };

  // أوفرلاي الأداء: F3 أو ?stats=1
  initPerf();

  // كيبورد
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (G.state === 'playing') { pauseGame(); }
      else if (G.state === 'paused') { resumeGame(); }
    }
    if (e.code === 'KeyG' && G.state === 'playing') throwGrenade();
    if (e.code === 'KeyE') {
      if (G.state === 'shop') closeShop();
      else if (G.state === 'playing' && G.nearKiosk) openShop();
    }
    if (e.code === 'Escape' && G.state === 'shop') closeShop();
    if (e.code === 'F3') { e.preventDefault(); togglePerf(); }
  });

  // لمس: نربط الأزرار مرة واحدة، والظهور بيتحكم فيه applyInputMode
  setupTouch();
  G.IN.onInputModeChange = applyInputMode;
  applyInputMode();

  window.addEventListener('resize', onResize);
  onResize();
}

// ---------------------------------------------------------------------
//  وضع التحكم: لمس ولا كيبورد (وتلقائي)
// ---------------------------------------------------------------------
function applyInputMode() {
  const IN = G.IN;
  if (!IN) return;
  IN.inputMode = G.settings.inputMode || 'auto';
  IN.detectTouch();
  const b = document.body;
  b.classList.toggle('touch-mode', IN.isTouch);
  b.classList.toggle('kbm', !IN.isTouch);
  if (G.dom.touch) G.dom.touch.style.display = IN.isTouch ? 'block' : 'none';
  // دقة أقل على الموبايل
  if (G.R && G.settings.quality === 'auto') {
    G.R.renderScale = IN.isTouch ? 0.62 : 0.9;
    G.R.fbReady = false;
    G.R.resize(window.innerWidth, window.innerHeight);
  }
}

function openSettings(fromMenu) {
  G.dom.settings.style.display = 'flex';
  G.dom.settings.dataset.from = fromMenu ? 'menu' : 'pause';
}

function hideAllMenus() {
  const d = G.dom;
  d.menu.style.display = 'none';
  d.pause.style.display = 'none';
  d.gameover.style.display = 'none';
  d.settings.style.display = 'none';
  d.hud.style.display = 'block';
  if (d.touch) d.touch.style.display = G.IN.isTouch ? 'block' : 'none';
}

function pauseGame() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  G.IN.exitLock();
  G.dom.pause.style.display = 'flex';
  G.dom.hud.style.display = 'none';
  if (G.dom.touch) G.dom.touch.style.display = 'none';
}

function resumeGame() {
  if (G.state !== 'paused' && G.state !== 'menu') return;
  G.dom.pause.style.display = 'none';
  G.dom.menu.style.display = 'none';
  G.dom.settings.style.display = 'none';
  G.dom.hud.style.display = 'block';
  if (G.dom.touch) G.dom.touch.style.display = G.IN.isTouch ? 'block' : 'none';
  G.state = 'playing';
  G.ignoreUnlock = performance.now() + 1500;
  G.A.start();
  G.IN.requestLock();
}

function showGameOver() {
  const d = G.dom;
  d.gameover.style.display = 'flex';
  d.hud.style.display = 'none';
  if (d.touch) d.touch.style.display = 'none';
  const acc = G.shots > 0 ? Math.round((G.hits / G.shots) * 100) : 0;
  const mins = Math.floor(G.time / 60), secs = Math.floor(G.time % 60);
  $('goWave').textContent = G.waves.round;
  $('goKills').textContent = G.kills;
  $('goHeads').textContent = G.headshots;
  $('goScore').textContent = G.score;
  $('goAcc').textContent = acc + '%';
  $('goTime').textContent = mins + ':' + String(secs).padStart(2, '0');
  $('goBest').textContent = G.best;
}

// ---------------------------------------------------------------------
//  الكشك: شراء أسلحة وذخيرة وفتح البوابة
// ---------------------------------------------------------------------
const SHOP_ITEMS = [
  { id: 'ammo', name: 'ذخيرة كاملة', desc: 'كل الأسلحة اللي معاك', price: 400 },
  { id: 'health', name: 'صحة كاملة', desc: 'ترجع 100%', price: 800 },
  { id: 'gate', name: 'مفتاح البوابة', desc: 'يفتح المنطقة الجديدة', price: 2500 }
];

function openShop() {
  if (G.state !== 'playing') return;
  G.shopOpen = true;
  G.state = 'shop';
  G.IN.exitLock();
  G.dom.hud.style.display = 'none';
  G.dom.shop.style.display = 'flex';
  if (G.dom.touch) G.dom.touch.style.display = 'none';
  renderShop();
}

function closeShop() {
  if (!G.shopOpen) return;
  G.ignoreUnlock = performance.now() + 1500;
  G.shopOpen = false;
  G.dom.shop.style.display = 'none';
  G.dom.hud.style.display = 'block';
  if (G.dom.touch) G.dom.touch.style.display = G.IN.isTouch ? 'block' : 'none';
  G.state = 'playing';
  G.IN.requestLock();
}

function renderShop() {
  const d = G.dom;
  d.shopPoints.textContent = G.points;
  d.shopItems.innerHTML = '';
  for (const it of SHOP_ITEMS) {
    const row = document.createElement('div');
    row.className = 'shopItem';
    let owned = false, maxed = false;
    if (it.id === 'gate') owned = G.gate && G.gate.open;
    const wi = WEAPONS.findIndex(w => w.id === it.id);
    if (wi >= 0) { owned = G.weapons[wi].owned; }
    if (it.id === 'ammo') maxed = G.weapons.every(w => !w.owned || w.reserve >= w.def.reserveMax);
    if (it.id === 'health') maxed = G.player.health >= G.player.maxHealth;
    const can = G.points >= it.price && !owned && !maxed;
    row.innerHTML = '<div><div class="nm">' + it.name + '</div><div class="ds">' + it.desc + '</div></div>';
    const btn = document.createElement('button');
    btn.textContent = owned ? 'معاك' : (maxed ? 'مليان' : it.price + ' نقطة');
    btn.disabled = !can;
    btn.onclick = () => buyItem(it);
    row.appendChild(btn);
    d.shopItems.appendChild(row);
  }
}

function buyItem(it) {
  if (G.points < it.price) return;
  if (it.id === 'ammo') {
    for (const w of G.weapons) if (w.owned) w.reserve = w.def.reserveMax;
  } else if (it.id === 'health') {
    G.player.health = G.player.maxHealth;
  } else if (it.id === 'gate') {
    if (!G.gate.open) {
      G.gate.open = true;
      G.A.powerup();
    }
  } else {
    const wi = WEAPONS.findIndex(w => w.id === it.id);
    if (wi < 0) return;
    const w = G.weapons[wi];
    if (w.owned) return;
    w.owned = true;
    w.mag = w.def.mag;
    w.reserve = w.def.reserveMax;
    G.cur = wi;
    G.switchT = 0.3;
  }
  G.points -= it.price;
  G.A.pickup();
  renderShop();
}

// رسالة كبيرة في النص
let bannerTimer = null;
function showBanner(title, sub) {
  const d = G.dom;
  d.bannerTitle.textContent = title;
  d.bannerSub.textContent = sub || '';
  d.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => d.banner.classList.remove('show'), 2600);
}

let toastTimer = null;
function toast(txt) {
  const d = G.dom;
  d.toast.textContent = txt;
  d.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => d.toast.classList.remove('show'), 1600);
}

// تحديث أرقام الشاشة
const hudCache = {};
function setTxt(el, key, val) {
  if (hudCache[key] === val) return;
  hudCache[key] = val;
  el.textContent = val;
}

// ---------------------------------------------------------------------
//  أوفرلاي الأداء: متوسط 120 فريم + زمن الفريم + draw calls + مثلثات + الذاكرة
//  التشغيل: F3 أو ?stats=1
// ---------------------------------------------------------------------
const PERF_N = 120;
function initPerf() {
  const on = /[?&]stats=1/.test(location.search);
  G.perf = { on: on, buf: new Float32Array(PERF_N), i: 0, n: 0, acc: 0,
             box: document.getElementById('perf'), txt: document.getElementById('perfTxt') };
  if (G.perf.box) G.perf.box.style.display = on ? 'block' : 'none';
}
function togglePerf() {
  if (!G.perf) return;
  G.perf.on = !G.perf.on;
  if (G.perf.box) G.perf.box.style.display = G.perf.on ? 'block' : 'none';
}
function perfTick(dt) {
  const p = G.perf;
  if (!p || !p.txt) return;
  p.buf[p.i] = dt;
  p.i = (p.i + 1) % PERF_N;
  if (p.n < PERF_N) p.n++;
  p.acc += dt;
  if (p.acc < 0.25) return;
  p.acc = 0;
  let sum = 0;
  for (let k = 0; k < p.n; k++) sum += p.buf[k];
  const avg = sum / Math.max(1, p.n);
  const st = (G.R && G.R.stats) || { dc: 0, tri: 0 };
  const mem = (performance.memory && performance.memory.usedJSHeapSize)
    ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + ' MB' : 'n/a';
  p.txt.textContent =
    'FPS ' + (avg > 0 ? (1 / avg).toFixed(1) : '0') + '  (avg ' + p.n + 'f)\n' +
    'frame ' + (avg * 1000).toFixed(2) + ' ms\n' +
    'draws ' + st.dc + '\n' +
    'tris ' + Math.round(st.tri / 1000) + 'k\n' +
    'heap ' + mem + '\n' +
    'bevel ' + (window.__NOBEVEL ? 'off' : 'on') + '\n' +
    'scale ' + (G.R ? (G.R.renderScale || 1).toFixed(2) : '?');
}

function updateHUD(dt) {
  const d = G.dom, p = G.player;
  if (!d || G.state === 'menu') return;

  const pct = clamp(p.health / p.maxHealth, 0, 1);
  if (hudCache.hp !== pct) {
    hudCache.hp = pct;
    d.healthFill.style.width = (pct * 100) + '%';
    d.healthFill.style.background = pct < 0.3
      ? 'linear-gradient(90deg,#c01818,#ff3b3b)'
      : (pct < 0.6 ? 'linear-gradient(90deg,#c08a18,#ffb43b)' : 'linear-gradient(90deg,#1f9c4d,#4be08a)');
  }
  setTxt(d.healthNum, 'hpn', String(Math.ceil(p.health)));

  const w = currentWeapon();
  if (w) {
    setTxt(d.ammoMag, 'mag', String(w.mag));
    setTxt(d.ammoRes, 'res', String(w.reserve));
    setTxt(d.weaponName, 'wn', w.def.name);
    const rel = G.reloading ? 1 - G.reloadT / w.def.reload : 0;
    d.reloadFill.style.width = (clamp(rel, 0, 1) * 100) + '%';
    d.reloadBar.style.opacity = G.reloading ? 1 : 0;
    d.ammoMag.style.color = (w.mag === 0) ? '#ff4444' : (w.mag <= w.def.mag * 0.25 ? '#ffaa33' : '#fff');
  }
  setTxt(d.grenades, 'gr', String(G.grenades));

  const wv = G.waves;
  setTxt(d.waveNum, 'wave', String(Math.max(1, wv.round)));
  const remain = aliveZombies() + wv.toSpawn;
  setTxt(d.zombieCount, 'zc', String(wv.state === 'intermission' ? 0 : remain));
  setTxt(d.scoreNum, 'sc', String(G.points));

  // صليب التصويب
  const spreadPx = 6 + G.spreadHeat * 5 + (w ? w.def.spread * 3 : 0) + (1 - p.ads) * Math.min(9, Math.hypot(p.vel[0], p.vel[2]) * 0.9);
  if (Math.abs((hudCache.spread || 0) - spreadPx) > 0.4) {
    hudCache.spread = spreadPx;
    d.crosshair.style.setProperty('--sp', spreadPx.toFixed(1) + 'px');
    d.crosshair.style.opacity = p.ads > 0.85 ? 0 : 1;
  }

  // علامة الإصابة
  d.hitmarker.style.opacity = G.hitmarkT > 0 ? '1' : '0';
  d.hitmarker.style.transform = 'translate(-50%,-50%) scale(' + (G.hitmarkHead ? 1.35 : 1) + ')';
  d.hitmarker.classList.toggle('head', !!G.hitmarkHead);

  // فلاش الإصابة
  d.damage.style.opacity = String(clamp(G.hurtFlash * 0.8 + (1 - pct) * 0.18, 0, 0.9));

  // قوة مؤقتة
  let pw = '';
  if (G.powerups.instakill > 0) pw += 'قتل فوري ' + Math.ceil(G.powerups.instakill) + 'ث';
  if (G.powerups.double > 0) pw += (pw ? ' • ' : '') + 'نقاط ×2 ' + Math.ceil(G.powerups.double) + 'ث';
  if (hudCache.pw !== pw) { hudCache.pw = pw; d.power.textContent = pw; d.power.style.opacity = pw ? 1 : 0; }

  // تلميح الكشك
  if (d.prompt) d.prompt.style.opacity = (G.nearKiosk && G.state === 'playing') ? 1 : 0;

  // العدسة للقناصة
  if (d.scope) {
    const isSniper = w && w.def.id === 'sniper' && p.ads > 0.75;
    d.scope.style.opacity = isSniper ? 1 : 0;
    d.scope.style.pointerEvents = 'none';
  }

  // FPS
  if (G.settings.showFps) {
    d.fps.style.display = 'block';
    setTxt(d.fps, 'fps', G.fps + ' FPS');
  } else d.fps.style.display = 'none';
}

// ---------------------------------------------------------------------
//  15) أدوات اللمس للموبايل
// ---------------------------------------------------------------------
function setupTouch() {
  const stick = $('stick'), knob = $('stickKnob');
  const fire = $('btnFire'), reload = $('btnReload'), jump = $('btnJump'), ads = $('btnAds'), nade = $('btnNade');
  let stickId = null, cx = 0, cy = 0;
  const setStick = (dx, dy) => {
    const l = Math.hypot(dx, dy) || 1;
    const cl = Math.min(l, 52);
    const nx = dx / l * cl, ny = dy / l * cl;
    knob.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
    G.IN.touchMove.x = nx / 52;
    G.IN.touchMove.y = ny / 52;
  };
  stick.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    stickId = t.identifier;
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    setStick(t.clientX - cx, t.clientY - cy);
  }, { passive: false });
  stick.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === stickId) setStick(t.clientX - cx, t.clientY - cy);
  }, { passive: false });
  const endStick = (e) => {
    for (const t of e.changedTouches) if (t.identifier === stickId) {
      stickId = null; G.IN.touchMove.x = 0; G.IN.touchMove.y = 0;
      knob.style.transform = 'translate(0,0)';
    }
  };
  stick.addEventListener('touchend', endStick);
  stick.addEventListener('touchcancel', endStick);

  const hold = (el, on, off) => {
    el.addEventListener('touchstart', (e) => { e.preventDefault(); on(); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); off && off(); }, { passive: false });
    el.addEventListener('touchcancel', (e) => { off && off(); });
  };
  hold(fire, () => { G.IN.touchFire = true; }, () => { G.IN.touchFire = false; });
  hold(ads, () => { G.IN.touchAds = true; }, () => { G.IN.touchAds = false; });
  hold(jump, () => { G.IN.touchJump = true; setTimeout(() => G.IN.touchJump = false, 140); });
  hold(reload, () => { const w = currentWeapon(); if (w) startReload(); });
  hold(nade, () => { throwGrenade(); });
  // تبديل السلاح
  const sw = $('btnSwitch');
  if (sw) hold(sw, () => { switchWeapon((G.cur + 1) % G.weapons.length); });
  // شاشة كاملة
  const goFull = () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || function () { }).call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function () { }).call(document);
    }
  };
  const fb = $('btnFull'), fb2 = $('btnFull2');
  if (fb) fb.addEventListener('click', goFull);
  if (fb2) fb2.addEventListener('click', goFull);

  // النظر بالسحب على الشاشة
  const look = $('lookArea');
  let lookId = null, lx = 0, ly = 0;
  look.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookId = t.identifier; lx = t.clientX; ly = t.clientY;
  }, { passive: true });
  look.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== lookId) continue;
      const dx = t.clientX - lx, dy = t.clientY - ly;
      lx = t.clientX; ly = t.clientY;
      G.player.yaw -= dx * 0.005 * G.settings.sens;
      G.player.pitch = clamp(G.player.pitch - dy * 0.005 * G.settings.sens, -1.45, 1.45);
    }
  }, { passive: true });
  look.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
  });
}

// ---------------------------------------------------------------------
//  16) الحلقة الرئيسية
// ---------------------------------------------------------------------
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!lastT) lastT = now;
  const rawDt = (now - lastT) / 1000;   // زمن الفريم الحقيقي قبل أي تثبيت
  G.rawDt = rawDt;
  let dt = rawDt;
  lastT = now;
  if (dt > 0.06) dt = 0.06;
  if (dt <= 0) dt = 0.001;

  G.frames++;
  G.fpsT += dt;
  if (G.fpsT >= 0.5) { G.fps = Math.round(G.frames / G.fpsT); G.frames = 0; G.fpsT = 0; }

  if (G.state === 'playing') {
    G.time += dt;
    updatePlayer(dt);
    updateWeapon(dt);
    updateZombies(dt);
    updateWaves(dt);
    updatePickups(dt);
    updateProjectiles(dt);
    updateGate(dt);
    updateEffects(dt);
  } else if (G.state === 'dead') {
    G.time += dt;
    updateZombies(dt);
    updateEffects(dt);
    G.player.ads = lerp(G.player.ads, 0, dt * 4);
  }

  if (G.state === 'menu') menuZombieUpdate(dt);
  // صوت: تحديث مكان السماع + أحداث بعيدة
  {
    const pp = G.player;
    G.A.update(dt, [pp.pos[0], pp.pos[1] + 1.6, pp.pos[2]], pp.yaw);
  }
  G.R.time = G.time;
  if (G.R.stats) { G.R.stats.dc = 0; G.R.stats.tri = 0; }
  render();
  updateHUD(dt);
  if (G.perf && G.perf.on) perfTick(rawDt);
  autoScaleTick(rawDt);
}

function onResize() {
  if (!G.R) return;
  const w = window.innerWidth, h = window.innerHeight;
  G.R.fbReady = false;
  G.R.resize(w, h);
}

window.addEventListener('load', () => {
  initGame();
});


