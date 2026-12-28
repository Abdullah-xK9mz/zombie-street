// =====================================================================
//  arena.js — الساحة المربعة (بديل الخريطة القديمة)
//  أربع حواجز، بوابة مفتوحة في الحاجز الشمالي، وجيب ضلمة وراها
//  الزومبي بيطلع منه. كل التفاصيل (حطام/عربيات/براميل/نباتات/دم)
//  على الحواجز والأرض.
//  الملف ده بيستبدل WORLD.build القديم — شيل السكربت من index.html
//  لو عايز ترجع للخريطة القديمة.
// =====================================================================
'use strict';

WORLD.build = function (gl) {
  const mb = new MeshBuilder();     // كل حاجة ما عدا الأرض
  const fb = new MeshBuilder();     // الأرض العاكسة
  const colliders = [];
  const lights = [];
  const spawns = [];
  const navRects = [];

  const HALF = 23;                  // نص ضلع الساحة الداخلية (46 × 46 م)
  const WALL_H = 5;                 // ارتفاع الحاجز
  const WALL_T = 1;                 // تخانة الحاجز
  const GATE_W = 6;                 // عرض البوابة
  const GATE_H = 3.5;               // ارتفاع البوابة
  const POCKET_Z = -37;             // آخر الجيب الضلمة
  const POCKET_HALF = 5.5;          // نص عرض الجيب

  // ------------------------------------------------------------------
  //  أدوات البناء
  // ------------------------------------------------------------------
  const solid = (x, y, z, sx, sy, sz, c, o) => {
    mb.box(x, y, z, sx, sy, sz, c, o);
    colliders.push({
      x0: x - sx / 2, x1: x + sx / 2,
      y0: y - sy / 2, y1: y + sy / 2,
      z0: z - sz / 2, z1: z + sz / 2
    });
  };
  const deco = (x, y, z, sx, sy, sz, c, o) => mb.box(x, y, z, sx, sy, sz, c, o);
  const walkArea = (x0, z0, x1, z1, h) => navRects.push({ x0, z0, x1, z1, h: h || 0 });
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ------------------------------------------------------------------
  //  الأرض: أسفلت عاكس على 64 × 64
  // ------------------------------------------------------------------
  fb.mat = 1;   // خرسانة الساحة (مش أسفلت بخطوط طريق)
  for (let i = -32; i < 32; i += 8) {
    for (let j = -32; j < 32; j += 8) {
      const sh = 0.92 + ((i * 7 + j * 13) % 5) * 0.022;
      fb.quad([i, 0, j], [i, 0, j + 8], [i + 8, 0, j + 8], [i + 8, 0, j],
        [0.36 * sh, 0.35 * sh, 0.34 * sh], 1, 0);
    }
  }

  // بقع خرسانة فاتحة وبقع غامقة على الأرض (كسر في الأسفلت)
  mb.mat = 1;   // خرسانة
  const patch = (x, z, sx, sz, rot, col) => {
    deco(x, 0.012, z, sx, 0.024, sz, col, { rotY: rot, ao: 0.9, noBevel: true });
  };
  patch(-8, 6, 5.2, 3.4, 0.3, [0.33, 0.32, 0.31]);
  patch(7, -4, 4.4, 5.6, -0.2, [0.31, 0.30, 0.29]);
  patch(-2, -12, 6.0, 3.0, 0.08, [0.35, 0.34, 0.33]);
  patch(12, 12, 3.6, 3.6, 0.6, [0.30, 0.29, 0.28]);
  patch(-14, -6, 3.2, 4.8, -0.5, [0.34, 0.33, 0.32]);

  // شقوق طويلة رفيعة
  for (let i = 0; i < 14; i++) {
    const a = rnd(0, 6.28), r = rnd(3, 20);
    patch(Math.cos(a) * r, Math.sin(a) * r, rnd(2.5, 6), rnd(0.08, 0.2), a, [0.14, 0.14, 0.15]);
  }

  // ------------------------------------------------------------------
  //  الحواجز الأربعة + البوابة
  // ------------------------------------------------------------------
  mb.mat = 1;   // خرسانة
  const wallCol = [0.50, 0.49, 0.46];
  const wallColD = [0.38, 0.37, 0.35];

  // الحاجز الشمالي (فيه البوابة) — z = -HALF
  const segW = HALF - GATE_W / 2;                 // 20 م لكل ناحية
  solid(-(GATE_W / 2 + segW / 2), WALL_H / 2, -HALF, segW, WALL_H, WALL_T, wallCol, { ao: 0.85, col2: wallColD });
  solid((GATE_W / 2 + segW / 2), WALL_H / 2, -HALF, segW, WALL_H, WALL_T, wallCol, { ao: 0.85, col2: wallColD });
  // عتب فوق البوابة
  solid(0, GATE_H + (WALL_H - GATE_H) / 2, -HALF, GATE_W, WALL_H - GATE_H, WALL_T, wallColD, { ao: 0.7 });

  // الحاجز الجنوبي — z = +HALF
  solid(0, WALL_H / 2, HALF, HALF * 2, WALL_H, WALL_T, wallCol, { ao: 0.85, col2: wallColD });
  // الحاجز الغربي — x = -HALF
  solid(-HALF, WALL_H / 2, 0, WALL_T, WALL_H, HALF * 2, wallCol, { ao: 0.85, col2: wallColD });
  // الحاجز الشرقي — x = +HALF
  solid(HALF, WALL_H / 2, 0, WALL_T, WALL_H, HALF * 2, wallCol, { ao: 0.85, col2: wallColD });

  // كسور في حواف الحواجز العلوية (مش مستقيمة زي الصندوق)
  mb.mat = 1;
  for (let i = 0; i < 26; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 2, HALF - 2);
    const x = side === 0 ? t : (side === 1 ? -HALF : (side === 2 ? HALF : t));
    const z = side === 0 ? -HALF : (side === 1 ? t : (side === 2 ? t : HALF));
    if (side === 0 && Math.abs(t) < GATE_W / 2 + 1) continue;   // فوق البوابة ما نكسرش
    const h = rnd(0.15, 0.55);
    deco(x, WALL_H + h / 2 - 0.05, z, rnd(0.6, 1.8), h, rnd(0.6, 1.2), wallColD, { rotY: rnd(0, 3), ao: 0.8 });
  }

  // دعامات (buttresses) كل ~6 متر على الحواجز الأربعة — بتكسر استقامة الحيطة
  mb.mat = 1;
  const buttress = (x, z, rotY) => {
    deco(x, WALL_H / 2, z, 0.7, WALL_H, 0.55, [0.44, 0.43, 0.41], { rotY, ao: 0.75, col2: [0.34, 0.33, 0.32] });
    // كابولي فوق
    deco(x, WALL_H - 0.25, z, 0.9, 0.35, 0.75, [0.40, 0.39, 0.37], { rotY, ao: 0.8 });
    // حديد باين من الخرسانة
    for (let i = 0; i < 3; i++) {
      deco(x + rnd(-0.2, 0.2), rnd(1.2, 3.6), z + (rotY ? rnd(-0.2, 0.2) : 0.32),
        0.05, rnd(0.3, 0.9), 0.05, [0.30, 0.16, 0.10], { ao: 0.6, noBevel: true });
    }
  };
  for (let t = -18; t <= 18; t += 6) {
    if (Math.abs(t) > GATE_W / 2 + 1.5) buttress(t, -HALF + 0.75, 0);
    buttress(t, HALF - 0.75, 0);
    buttress(-HALF + 0.75, t, Math.PI / 2);
    buttress(HALF - 0.75, t, Math.PI / 2);
  }
  // شريط أفقي على ارتفاع 2.2 (خط صب الخرسانة)
  mb.mat = 1;
  deco(0, 2.2, -HALF + 0.52, HALF * 2, 0.16, 0.06, [0.40, 0.39, 0.37], { ao: 0.7, noBevel: true });
  deco(0, 2.2, HALF - 0.52, HALF * 2, 0.16, 0.06, [0.40, 0.39, 0.37], { ao: 0.7, noBevel: true });
  deco(-HALF + 0.52, 2.2, 0, 0.06, 0.16, HALF * 2, [0.40, 0.39, 0.37], { ao: 0.7, noBevel: true });
  deco(HALF - 0.52, 2.2, 0, 0.06, 0.16, HALF * 2, [0.40, 0.39, 0.37], { ao: 0.7, noBevel: true });

  // ------------------------------------------------------------------
  //  الجيب الضلمة ورا البوابة (مصدر الزومبي)
  // ------------------------------------------------------------------
  mb.mat = 1;
  const pocketCol = [0.24, 0.23, 0.22];
  // حواجز الجيب
  solid(-POCKET_HALF - 0.5, 2, (POCKET_Z - HALF) / 2, WALL_T, 4, HALF - POCKET_Z, pocketCol, { ao: 0.5, col2: [0.16, 0.16, 0.16] });
  solid(POCKET_HALF + 0.5, 2, (POCKET_Z - HALF) / 2, WALL_T, 4, HALF - POCKET_Z, pocketCol, { ao: 0.5, col2: [0.16, 0.16, 0.16] });
  solid(0, 2, POCKET_Z - 0.5, POCKET_HALF * 2 + 2, 4, WALL_T, pocketCol, { ao: 0.4, col2: [0.14, 0.14, 0.14] });
  // سقف الجيب — ده اللي بيخليه ضلمة
  deco(0, 4.0, (POCKET_Z - HALF) / 2 - 0.5, POCKET_HALF * 2 + 2, 0.4, HALF - POCKET_Z + 1, [0.20, 0.20, 0.20], { ao: 0.35 });

  // أرضية الجيب غامقة
  fb.mat = 1;
  fb.quad([-POCKET_HALF, 0.006, POCKET_Z], [-POCKET_HALF, 0.006, -HALF],
    [POCKET_HALF, 0.006, -HALF], [POCKET_HALF, 0.006, POCKET_Z], [0.12, 0.12, 0.13], 0.6, 0);
  fb.mat = 1;

  // مساحة الملاحة: الساحة + ممر البوابة + الجيب
  walkArea(-HALF + 0.6, -HALF + 0.6, HALF - 0.6, HALF - 0.6, 0);
  walkArea(-GATE_W / 2 + 0.3, -HALF - 1.5, GATE_W / 2 - 0.3, -HALF + 0.6, 0);
  walkArea(-POCKET_HALF + 0.4, POCKET_Z + 0.6, POCKET_HALF - 0.4, -HALF - 0.5, 0);

  // ------------------------------------------------------------------
  //  بروبس: عربيات محروقة
  // ------------------------------------------------------------------
  const car = (x, z, rotY, burnt) => {
    mb.mat = 5;   // معدن
    const body = burnt ? MC.burnt : [0.24, 0.27, 0.31];
    const ry = rotY;
    // الشاسيه
    deco(x, 0.62, z, 1.85, 0.62, 4.3, body, { rotY: ry, ao: 0.75 });
    // الكابينة
    deco(x, 1.15, z - 0.15, 1.7, 0.55, 2.0, burnt ? [0.07, 0.07, 0.08] : [0.18, 0.21, 0.24], { rotY: ry, ao: 0.7 });
    // قوايم وأبواب
    deco(x, 0.95, z + 1.6, 1.88, 0.18, 0.25, MC.metalD, { rotY: ry, ao: 0.8 });
    // العجل
    const wr = 0.36;
    for (const s of [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]]) {
      const cx = x + s[0] * Math.cos(ry) - s[1] * Math.sin(ry);
      const cz = z + s[0] * Math.sin(ry) + s[1] * Math.cos(ry);
      deco(cx, wr, cz, 0.28, wr * 2, wr * 2, burnt ? [0.06, 0.06, 0.06] : [0.10, 0.10, 0.11], { rotY: ry, ao: 0.6 });
    }
    // زجاج مكسور / فتحة
    deco(x, 1.18, z + 1.05, 1.5, 0.4, 0.05, burnt ? [0.05, 0.05, 0.06] : MC.glass, { rotY: ry, ao: 0.9 });
    colliders.push({
      x0: x - 1.3, x1: x + 1.3,
      y0: 0, y1: 1.5,
      z0: z - 2.3, z1: z + 2.3
    });
    if (burnt) {
      lights.push({ pos: [x, 0.9, z], col: [1.0, 0.42, 0.10], radius: 7, power: 0.9, flicker: true });
    }
  };
  car(-15, 8, 0.35, true);
  car(14, -9, -0.5, true);
  car(9, 15, 2.6, false);

  // ------------------------------------------------------------------
  //  براميل (بعضها مشتعل)
  // ------------------------------------------------------------------
  const barrel = (x, z, fire) => {
    mb.mat = 5;
    deco(x, 0.45, z, 0.62, 0.9, 0.62, fire ? [0.22, 0.14, 0.09] : [0.30, 0.20, 0.12], { ao: 0.7 });
    deco(x, 0.72, z, 0.66, 0.07, 0.66, MC.rust, { ao: 0.8 });
    deco(x, 0.24, z, 0.66, 0.07, 0.66, MC.rust, { ao: 0.8 });
    colliders.push({ x0: x - 0.35, x1: x + 0.35, y0: 0, y1: 0.95, z0: z - 0.35, z1: z + 0.35 });
    if (fire) {
      lights.push({ pos: [x, 1.5, z], col: [1.0, 0.40, 0.09], radius: 12, power: 2.4, flicker: true });
      // لهب بسيط
      deco(x, 1.05, z, 0.3, 0.5, 0.3, [1.0, 0.55, 0.15], { emi: 2.2, ao: 1, noBevel: true });
    }
  };
  barrel(-6, -18, true);
  barrel(6.5, 6, true);
  barrel(19, 3, false);
  barrel(-20, -3, false);
  barrel(-19.4, -4.2, false);

  // ------------------------------------------------------------------
  //  حطام وخرسانة مكسّرة على الأرض وعند الحواجز
  // ------------------------------------------------------------------
  mb.mat = 1;
  const rubble = (x, z, s, col) => {
    const n = 5 + Math.floor(s * 5);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), r = rnd(0, s * 1.6);
      const sx = rnd(0.15, 0.55) * (0.6 + s * 0.5);
      deco(x + Math.cos(a) * r, rnd(0.05, 0.3), z + Math.sin(a) * r,
        sx, rnd(0.08, 0.28), rnd(0.15, 0.5), col || MC.concreteD,
        { rotY: rnd(0, 3.14), rotX: rnd(-0.2, 0.2), ao: 0.85 });
    }
    // بلوكة كبيرة
    deco(x, 0.28, z, s * 0.9, 0.5, s * 0.7, col || MC.concrete, { rotY: rnd(0, 3), ao: 0.8 });
  };
  rubble(-18, 16, 1.6);
  rubble(17, 17, 1.3);
  rubble(20, -14, 1.4);
  rubble(-21, 10, 1.1);
  rubble(-3, 20, 1.2);
  rubble(11, -19, 1.5);
  rubble(-12, -19.5, 1.2);
  rubble(2, -21, 1.0);

  // حتت خرسانة متكسرة ملزوقة في أرضية الحواجز (سكام)
  for (let i = 0; i < 20; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 1.5, HALF - 1.5);
    let x, z;
    if (side === 0) { x = t; z = -HALF + 0.55; }
    else if (side === 1) { x = HALF - 0.55; z = t; }
    else if (side === 2) { x = t; z = HALF - 0.55; }
    else { x = -HALF + 0.55; z = t; }
    deco(x, rnd(0.05, 0.2), z, rnd(0.3, 0.9), rnd(0.1, 0.35), rnd(0.2, 0.7), MC.concreteD,
      { rotY: rnd(0, 3), ao: 0.75 });
  }

  // ------------------------------------------------------------------
  //  نباتات طالعة من شقوق وأرض الحواجز
  // ------------------------------------------------------------------
  mb.mat = 6;   // ورق شجر
  const plant = (x, z, s) => {
    const n = 4 + Math.floor(s * 5);
    for (let i = 0; i < n; i++) {
      const h = rnd(0.25, 0.95) * s;
      const lean = rnd(-0.25, 0.25);
      deco(x + rnd(-0.22, 0.22), h / 2, z + rnd(-0.22, 0.22),
        rnd(0.05, 0.12), h, rnd(0.04, 0.09),
        [0.20 * rnd(0.7, 1.5), 0.30 * rnd(0.8, 1.6), 0.13 * rnd(0.7, 1.4)],
        { rotZ: lean, rotX: rnd(-0.2, 0.2), ao: 0.8, noBevel: true });
    }
  };
  // عند أرض الحواجز (بس في نبات — مش عشب كارتوني في النص)
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 1.2, HALF - 1.2);
    let x, z;
    if (side === 0) { x = t; z = -HALF + 0.75; }
    else if (side === 1) { x = HALF - 0.75; z = t; }
    else if (side === 2) { x = t; z = HALF - 0.75; }
    else { x = -HALF + 0.75; z = t; }
    plant(x, z, rnd(0.6, 1.25));
  }
  // شقوق في الأرض
  plant(-9.5, 4.5, 0.9);
  plant(8.2, -6.5, 1.0);
  plant(-4, 13.5, 0.8);
  plant(16, 6, 0.9);

  // ------------------------------------------------------------------
  //  سياج شبك وكابلات مرمية
  // ------------------------------------------------------------------
  mb.mat = 5;   // معدن
  const fence = (x, z, len, rotY) => {
    const posts = Math.max(2, Math.round(len / 2.5) + 1);
    for (let i = 0; i < posts; i++) {
      const t = -len / 2 + (len / (posts - 1)) * i;
      const px = x + t * Math.cos(rotY), pz = z + t * Math.sin(rotY);
      deco(px, 1.05, pz, 0.09, 2.1, 0.09, MC.metalD, { ao: 0.8 });
    }
    // شبكة
    deco(x, 1.0, z, len, 1.9, 0.03, [0.34, 0.35, 0.36], { rotY, ao: 0.7, noBevel: true });
    colliders.push({
      x0: x - len / 2 * Math.abs(Math.cos(rotY)) - 0.15, x1: x + len / 2 * Math.abs(Math.cos(rotY)) + 0.15,
      y0: 0, y1: 2.1,
      z0: z - len / 2 * Math.abs(Math.sin(rotY)) - 0.15, z1: z + len / 2 * Math.abs(Math.sin(rotY)) + 0.15
    });
  };
  fence(-12, -21.4, 7, 0);
  fence(19.6, 8, 6, Math.PI / 2);

  // كابل ممدود على الأرض وآخر بين حاجتين
  for (let i = 0; i < 5; i++) {
    const x0 = rnd(-18, 18), z0 = rnd(-18, 18);
    const ang = rnd(0, 6.28), len = rnd(3, 9);
    deco(x0 + Math.cos(ang) * len / 2, 0.05, z0 + Math.sin(ang) * len / 2, len, 0.06, 0.06,
      [0.10, 0.10, 0.11], { rotY: ang, ao: 0.9, noBevel: true });
  }
  deco(-8, 3.6, -21, 12, 0.05, 0.05, [0.09, 0.09, 0.10], { rotY: 0.05, ao: 1, noBevel: true });
  deco(20, 4.1, -6, 0.05, 0.05, 16, [0.09, 0.09, 0.10], { rotY: 0, ao: 1, noBevel: true });

  // ------------------------------------------------------------------
  //  دم وأوساخ على الحواجز والأرض
  // ------------------------------------------------------------------
  const bloodPatch = (x, y, z, sx, sz, rotY, onWall) => {
    mb.mat = 0;
    if (onWall) {
      // بقعة دم مسطحة ملزوقة في الحيطة: طبقتين عشان تبان غير منتظمة
      deco(x, y, z, sx, sz, 0.015, [0.16, 0.02, 0.02], { rotY, ao: 0.35, noBevel: true });
      deco(x + sx * 0.25, y - sz * 0.35, z, sx * 0.5, sz * 0.5, 0.016, [0.12, 0.015, 0.015], { rotY, ao: 0.3, noBevel: true });
    } else {
      deco(x, 0.012, z, sx, 0.015, sz, [0.15, 0.02, 0.02], { rotY, ao: 0.4, noBevel: true });
      deco(x + sx * 0.3, 0.013, z + sz * 0.2, sx * 0.45, 0.016, sz * 0.45, [0.11, 0.015, 0.015], { rotY: rotY + 0.4, ao: 0.35, noBevel: true });
    }
    mb.mat = 1;
  };
  // على الأرض
  for (let i = 0; i < 12; i++) {
    bloodPatch(rnd(-18, 18), 0, rnd(-18, 18), rnd(0.4, 1.8), rnd(0.4, 1.6), rnd(0, 3), false);
  }
  // على الحواجز (أثر معارك)
  for (let i = 0; i < 10; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 2, HALF - 2);
    if (side === 0) bloodPatch(t, rnd(0.6, 2.6), -HALF + 0.52, rnd(0.4, 1.4), rnd(0.5, 1.8), 0, true);
    else if (side === 1) bloodPatch(HALF - 0.52, rnd(0.6, 2.6), t, rnd(0.4, 1.4), rnd(0.5, 1.8), Math.PI / 2, true);
    else if (side === 2) bloodPatch(t, rnd(0.6, 2.6), HALF - 0.52, rnd(0.4, 1.4), rnd(0.5, 1.8), 0, true);
    else bloodPatch(-HALF + 0.52, rnd(0.6, 2.6), t, rnd(0.4, 1.4), rnd(0.5, 1.8), Math.PI / 2, true);
  }
  // أوساخ غامقة على أرض الحواجز
  for (let i = 0; i < 16; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 1, HALF - 1);
    const col = [0.16, 0.15, 0.14];
    if (side === 0) deco(t, rnd(0.3, 2.5), -HALF + 0.53, rnd(0.6, 2.4), rnd(0.5, 1.8), 0.02, col, { ao: 0.5, noBevel: true });
    else if (side === 1) deco(HALF - 0.53, rnd(0.3, 2.5), t, 0.02, rnd(0.5, 1.8), rnd(0.6, 2.4), col, { ao: 0.5, noBevel: true });
    else if (side === 2) deco(t, rnd(0.3, 2.5), HALF - 0.53, rnd(0.6, 2.4), rnd(0.5, 1.8), 0.02, col, { ao: 0.5, noBevel: true });
    else deco(-HALF + 0.53, rnd(0.3, 2.5), t, 0.02, rnd(0.5, 1.8), rnd(0.6, 2.4), col, { ao: 0.5, noBevel: true });
  }

  // ------------------------------------------------------------------
  //  إضاءة: فوانيس على الحواجز + نور من البوابة
  // ------------------------------------------------------------------
  mb.mat = 5;
  const lamp = (x, y, z) => {
    deco(x, y, z, 0.28, 0.34, 0.28, MC.metalD, { ao: 0.8 });
    deco(x, y - 0.02, z, 0.22, 0.26, 0.22, [1.0, 0.86, 0.58], { emi: 2.6, ao: 1, noBevel: true });
    lights.push({ pos: [x, y, z], col: [1.0, 0.80, 0.55], radius: 20, power: 3.0, flicker: false });
  };
  lamp(-HALF + 1.2, 3.6, -8);
  lamp(HALF - 1.2, 3.6, 6);
  lamp(-6, 3.6, HALF - 1.2);
  lamp(7, 3.6, -HALF + 1.2);
  lamp(-HALF + 1.2, 3.6, 12);
  lamp(HALF - 1.2, 3.6, -14);
  lamp(-14, 3.6, HALF - 1.2);
  lamp(16, 3.6, -HALF + 1.2);

  // نور بارد جوه الجيب الضلمة
  lights.push({ pos: [0, 2.6, -30], col: [0.35, 0.45, 0.62], radius: 12, power: 1.1, flicker: true });
  // نور برتقالي على البوابة (بيبان من برّه)
  lights.push({ pos: [0, 2.2, -HALF + 1.0], col: [1.0, 0.55, 0.25], radius: 10, power: 1.4, flicker: false });

  // ------------------------------------------------------------------
  //  كشك (المتجر) في الركن
  // ------------------------------------------------------------------
  const kioskX = -18, kioskZ = 18;
  mb.mat = 5;
  deco(kioskX, 1.1, kioskZ, 2.2, 2.2, 1.6, [0.20, 0.24, 0.24], { ao: 0.8 });
  deco(kioskX, 2.3, kioskZ, 2.5, 0.16, 1.9, MC.metalD, { ao: 0.9 });
  deco(kioskX, 1.35, kioskZ + 0.82, 1.9, 0.9, 0.06, [0.10, 0.28, 0.30], { emi: 0.9, ao: 1, noBevel: true });
  lights.push({ pos: [kioskX, 1.9, kioskZ - 1.2], col: [0.35, 0.95, 0.85], radius: 8, power: 1.6, flicker: false });
  colliders.push({ x0: kioskX - 1.2, x1: kioskX + 1.2, y0: 0, y1: 2.4, z0: kioskZ - 0.9, z1: kioskZ + 0.9 });

  // ------------------------------------------------------------------
  //  تفاصيل على الحواجز: مواسير، فتحات مكسورة، أقمشة، أسلاك شائكة
  // ------------------------------------------------------------------
  mb.mat = 5;   // معدن
  // مواسير ممدودة على الحيطة (أفقية) + كبايل على الحواف
  const pipe = (x0, z0, x1, z1, y, r, col) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    deco((x0 + x1) / 2, y, (z0 + z1) / 2, len, r, r, col || [0.30, 0.31, 0.33], { rotY: -ang, ao: 0.7, noBevel: true });
  };
  // مواسير على الحاجز الشمالي والجنوبي
  pipe(-HALF + 1.2, -HALF + 0.62, 8, -HALF + 0.62, 3.1, 0.16);
  pipe(-8, -HALF + 0.62, HALF - 1.2, -HALF + 0.62, 3.1, 0.16);
  pipe(-HALF + 1.2, HALF - 0.62, HALF - 1.2, HALF - 0.62, 2.9, 0.14);
  pipe(-HALF + 0.62, -HALF + 1.2, -HALF + 0.62, HALF - 1.2, 3.3, 0.13);
  pipe(HALF - 0.62, -HALF + 1.2, HALF - 0.62, 6, 3.0, 0.13);
  // كبايل مدلّاة
  for (let i = 0; i < 6; i++) {
    const y = rnd(2.6, 4.2);
    if (i % 2 === 0) pipe(-HALF + 0.6, rnd(-16, 16), HALF - 0.6, rnd(-16, 16), y, 0.04, [0.08, 0.08, 0.09]);
    else pipe(rnd(-16, 16), -HALF + 0.6, rnd(-16, 16), HALF - 0.6, y, 0.04, [0.08, 0.08, 0.09]);
  }

  // فتحات مكسورة في الحواجز (شبابيك/فتحات تهوية) — بتبان كوّه غامقة
  mb.mat = 1;
  const hole = (x, y, z, w, h, rotY) => {
    deco(x, y, z, w, h, 0.12, [0.05, 0.05, 0.06], { rotY, ao: 0.3, noBevel: true });
    // حديد باين في الفتحة
    for (let i = 0; i < 4; i++) {
      deco(x + rnd(-w / 2, w / 2), y + rnd(-h / 2, h / 2), z, 0.04, rnd(0.2, 0.6), 0.04,
        [0.28, 0.15, 0.09], { rotY, ao: 0.5, noBevel: true });
    }
    // شفة مكسورة حوالين الفتحة
    deco(x, y + h / 2 + 0.06, z, w + 0.3, 0.14, 0.16, [0.34, 0.33, 0.31], { rotY, ao: 0.6 });
  };
  hole(-9, 2.6, -HALF + 0.58, 2.2, 1.6, 0);
  hole(12, 2.9, -HALF + 0.58, 1.6, 1.2, 0);
  hole(-16, 2.4, HALF - 0.58, 1.8, 1.4, 0);
  hole(HALF - 0.58, 2.7, -6, 2.0, 1.5, Math.PI / 2);
  hole(-HALF + 0.58, 2.5, 10, 1.7, 1.3, Math.PI / 2);

  // أقمشة/مشمع مدلّى من الحواف
  mb.mat = 7;
  for (let i = 0; i < 5; i++) {
    const side = i % 4;
    const t = rnd(-HALF + 3, HALF - 3);
    const w = rnd(1.2, 2.6), h = rnd(1.2, 2.2);
    if (side === 0) deco(t, WALL_H - h / 2 - 0.1, -HALF + 0.6, w, h, 0.06, MC.tarp, { rotY: 0, ao: 0.7, noBevel: true });
    else if (side === 1) deco(HALF - 0.6, WALL_H - h / 2 - 0.1, t, 0.06, h, w, MC.tarp, { ao: 0.7, noBevel: true });
    else if (side === 2) deco(t, WALL_H - h / 2 - 0.1, HALF - 0.6, w, h, 0.06, MC.tarp, { ao: 0.7, noBevel: true });
    else deco(-HALF + 0.6, WALL_H - h / 2 - 0.1, t, 0.06, h, w, MC.tarp, { ao: 0.7, noBevel: true });
  }

  // أسلاك شائكة على قمة الحواجز
  mb.mat = 5;
  for (let side = 0; side < 4; side++) {
    for (let t = -HALF + 1; t < HALF - 1; t += 1.2) {
      const x = side === 0 ? t : (side === 1 ? -HALF : (side === 2 ? HALF : t));
      const z = side === 0 ? -HALF : (side === 1 ? t : (side === 2 ? t : HALF));
      if (side === 0 && Math.abs(t) < GATE_W / 2 + 0.5) continue;
      deco(x, WALL_H + 0.18, z, 0.03, 0.36, 0.03, [0.20, 0.20, 0.21], { ao: 0.8, noBevel: true });
    }
  }

  // ------------------------------------------------------------------
  //  حواجز خرسانية (جيرسي) وصناديق وبالاتات وكفرات
  // ------------------------------------------------------------------
  mb.mat = 1;
  const jersey = (x, z, rotY) => {
    deco(x, 0.45, z, 2.0, 0.9, 0.55, [0.44, 0.43, 0.41], { rotY, ao: 0.8, col2: [0.32, 0.31, 0.30] });
    deco(x, 0.95, z, 2.0, 0.16, 0.36, [0.40, 0.39, 0.37], { rotY, ao: 0.85 });
    colliders.push({ x0: x - 1.1, x1: x + 1.1, y0: 0, y1: 1.0, z0: z - 0.45, z1: z + 0.45 });
  };
  jersey(-8, -14, 0.1);
  jersey(-5.6, -14.4, 0.25);
  jersey(13, 2, Math.PI / 2);
  jersey(13.2, 4.4, Math.PI / 2);
  jersey(-16, -10, 0.5);

  mb.mat = 7;   // خشب
  const crate = (x, z, s, rotY) => {
    deco(x, s / 2, z, s, s, s, MC.wood, { rotY, ao: 0.8 });
    deco(x, s / 2, z, s * 1.02, s * 0.12, s * 1.02, MC.woodD, { rotY, ao: 0.9 });
  };
  crate(19, -18, 0.9, 0.3);
  crate(19.6, -17, 0.7, 1.1);
  crate(-19, 14, 0.8, 0.7);
  crate(-3, 19.5, 0.75, 0.2);
  // بالاتات مكسورة
  for (let i = 0; i < 4; i++) {
    const x = rnd(-20, 20), z = rnd(-20, 20);
    deco(x, 0.06, z, 1.2, 0.12, 0.9, MC.woodD, { rotY: rnd(0, 3), ao: 0.9 });
  }
  // كفرات مرصوصة
  mb.mat = 5;
  const tire = (x, z) => {
    deco(x, 0.16, z, 0.7, 0.32, 0.7, [0.07, 0.07, 0.08], { ao: 0.6 });
    deco(x, 0.16, z, 0.34, 0.34, 0.34, [0.05, 0.05, 0.06], { ao: 0.5, noBevel: true });
  };
  tire(-19.5, -19);
  tire(-18.7, -19.4);
  tire(17, 18);
  tire(17.7, 17.2);

  // ------------------------------------------------------------------
  //  منصة/سقالة على الحاجز الشرقي (بتكسر استقامة الحيطة)
  // ------------------------------------------------------------------
  mb.mat = 5;
  const catwalkZ = -8;
  deco(HALF - 2.2, 2.6, catwalkZ, 3.4, 0.12, 6.0, [0.28, 0.28, 0.30], { ao: 0.7 });
  for (let i = -2; i <= 2; i++) {
    deco(HALF - 2.2, 1.3, catwalkZ + i * 2.4, 3.4, 0.08, 0.08, [0.24, 0.24, 0.26], { ao: 0.6, noBevel: true });
  }
  // درابزين
  for (let i = -2; i <= 2; i++) {
    deco(HALF - 3.8, 3.1, catwalkZ + i * 2.4, 0.06, 1.0, 0.06, [0.26, 0.26, 0.28], { ao: 0.7 });
  }
  deco(HALF - 3.8, 3.55, catwalkZ, 0.06, 0.06, 6.0, [0.26, 0.26, 0.28], { ao: 0.7, noBevel: true });
  // سلم
  for (let i = 0; i < 6; i++) {
    deco(HALF - 1.0, 0.25 + i * 0.42, catwalkZ + 3.2, 0.7, 0.06, 0.06, [0.26, 0.26, 0.28], { ao: 0.7, noBevel: true });
  }

  // ------------------------------------------------------------------
  //  نقاط ظهور الزومبي — من الجيب الضلمة، وشوية من الأركان
  // ------------------------------------------------------------------
  for (let i = 0; i < 6; i++) {
    spawns.push([rnd(-3.6, 3.6), 0, rnd(-34, -26)]);
  }
  spawns.push([-2, 0, -24.5], [2, 0, -24.5]);
  spawns.push([-20, 0, -20], [20, 0, -20], [-20, 0, 20], [20, 0, 20]);

  // ------------------------------------------------------------------
  //  السما: قبة كروية حقيقية
  //  الصندوق القديم (buildSky) كان بيوزّع البانوراما على وشوش مربعة كبيرة،
  //  وفي ساحة مفتوحة زي دي كان بيطلع بقع ضلمة عملاقة فوق اللاعب. القبة
  //  بتخلي الماتيريال 4 (اللي بتاخد اتجاه الشعاع من مكان الفيرتكس) تتوزّع
  //  صح من الأفق لحد القمة.
  // ------------------------------------------------------------------
  const buildDome = (gl) => {
    const dm = new MeshBuilder();
    const R = 190, SEG = 48, RINGS = 20;
    const gam = (c) => [Math.pow(c[0], 1 / 2.2), Math.pow(c[1], 1 / 2.2), Math.pow(c[2], 1 / 2.2)];
    const LA0 = -0.42, LA1 = Math.PI / 2;   // نبدأ تحت الأفق شوية، الحيط بيغطي الباقي
    const P = (la, lo) => [Math.cos(la) * Math.cos(lo) * R, Math.sin(la) * R, Math.cos(la) * Math.sin(lo) * R];
    const col = (la) => {
      const t = Math.max(0, Math.min(1, (la - LA0) / (LA1 - LA0)));
      if (t < 0.16) return [0.30, 0.19, 0.16];    // وهج الأفق
      if (t < 0.34) return [0.15, 0.12, 0.17];    // انتقال
      return [0.035, 0.042, 0.085];               // ليل
    };
    for (let i = 0; i < RINGS; i++) {
      const la0 = LA0 + (LA1 - LA0) * (i / RINGS);
      const la1 = LA0 + (LA1 - LA0) * ((i + 1) / RINGS);
      const c0 = gam(col(la0));
      for (let j = 0; j < SEG; j++) {
        const lo0 = (j / SEG) * Math.PI * 2, lo1 = ((j + 1) / SEG) * Math.PI * 2;
        dm.tri(P(la0, lo0), P(la0, lo1), P(la1, lo1), c0, 1, 0);
        dm.tri(P(la0, lo0), P(la1, lo1), P(la1, lo0), c0, 1, 0);
      }
    }
    return dm.build(gl);
  };

  // ------------------------------------------------------------------
  //  النتيجة
  // ------------------------------------------------------------------
  const nav = WORLD.buildNav(navRects, colliders);

  return {
    gate: null,
    gateInfo: { collider: null, z: -HALF, kiosk: [kioskX, kioskZ] },
    static: mb.build(gl),
    floor: fb.build(gl),
    sky: buildDome(gl),
    colliders, lights, spawns, nav, navRects,
    playerStart: [0, 0, 18],
    size: 68
  };
};
