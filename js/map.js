// =====================================================================
//  map.js — الخريطة: شارع مهدوم على طريقة كول أوف ديوتي
//  كل الهندسة أصلية ومبنية بالكود، مفيش أي أصول من أي لعبة.
// =====================================================================
'use strict';

// ألوان الخريطة
const MC = {
  asphalt: [0.26, 0.27, 0.29],
  asphalt2: [0.29, 0.30, 0.32],
  walk: [0.46, 0.45, 0.43],
  walkEdge: [0.34, 0.33, 0.32],
  brick: [0.46, 0.29, 0.23],
  brickDark: [0.32, 0.20, 0.17],
  plaster: [0.58, 0.55, 0.50],
  plasterD: [0.42, 0.40, 0.37],
  concrete: [0.46, 0.46, 0.47],
  concreteD: [0.30, 0.30, 0.31],
  wood: [0.44, 0.31, 0.19],
  woodD: [0.28, 0.20, 0.13],
  metal: [0.42, 0.43, 0.46],
  metalD: [0.25, 0.25, 0.27],
  rust: [0.34, 0.19, 0.11],
  burnt: [0.09, 0.09, 0.10],
  sand: [0.52, 0.47, 0.35],
  glass: [0.08, 0.11, 0.14],
  litWin: [0.95, 0.80, 0.50],
  lampGlow: [1.0, 0.87, 0.62],
  fire: [1.0, 0.45, 0.12],
  blood: [0.24, 0.03, 0.03],
  leaf: [0.16, 0.19, 0.12],
  tarp: [0.18, 0.22, 0.24]
};

WORLD.build = function (gl) {
  const mb = new MeshBuilder();     // كل حاجة ما عدا الأرض
  const fb = new MeshBuilder();     // الأرض العاكسة (أسفلت)
  const colliders = [];
  const lights = [];
  const spawns = [];
  const navRects = [];
  const H = 34;                     // نص حجم الخريطة

  // ------------------------------------------------------------------
  //  أدوات بناء
  // ------------------------------------------------------------------
  // صندوق + تصادم
  const solid = (x, y, z, sx, sy, sz, c, o) => {
    mb.box(x, y, z, sx, sy, sz, c, o);
    colliders.push({
      x0: x - sx / 2, x1: x + sx / 2,
      y0: y - sy / 2, y1: y + sy / 2,
      z0: z - sz / 2, z1: z + sz / 2
    });
  };
  // صندوق للزينة بس (من غير تصادم)
  const deco = (x, y, z, sx, sy, sz, c, o) => mb.box(x, y, z, sx, sy, sz, c, o);

  // حيطة بين نقطتين (أفقية أو رأسية) من غير فتحات
  const wallSeg = (x0, z0, x1, z1, y0, y1, th, c, o) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
    const sx = dx + (dx > dz ? 0 : th);
    const sz = dz + (dz > dx ? 0 : th);
    solid(cx, (y0 + y1) / 2, cz, sx, y1 - y0, sz, c, o);
  };

  // حيطة بفتحات: gaps = [{a, b, y0, y1}] بالمتر من أول الحيطة
  const wallGaps = (x0, z0, x1, z1, y0, y1, th, c, gaps, o) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const at = (t) => [x0 + ux * t, z0 + uz * t];
    const gs = (gaps || []).slice().sort((p, q) => p.a - q.a);
    let cursor = 0;
    for (const g of gs) {
      if (g.a > cursor) {
        const p = at(cursor), q = at(g.a);
        wallSeg(p[0], p[1], q[0], q[1], y0, y1, th, c, o);
      }
      const p = at(g.a), q = at(g.b);
      // الجزء اللي تحت الفتحة (عتبة/شباك)
      if (g.y0 > y0) wallSeg(p[0], p[1], q[0], q[1], y0, g.y0, th, c, o);
      // الجزء اللي فوق الفتحة (كمرة)
      if (g.y1 < y1) wallSeg(p[0], p[1], q[0], q[1], g.y1, y1, th, c, o);
      cursor = Math.max(cursor, g.b);
    }
    if (cursor < len) {
      const p = at(cursor), q = at(len);
      wallSeg(p[0], p[1], q[0], q[1], y0, y1, th, c, o);
    }
  };

  // إطار حوالين فتحة (باب/شباك)
  const frame = (x0, z0, x1, z1, th, g, y0, c) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const px = -uz, pz = ux;              // عمودي على الحيطة
    const at = (t) => [x0 + ux * t, z0 + uz * t];
    const w = th + 0.10;
    const put = (a, b, ya, yb) => {
      const pa = at(a), pb = at(b);
      const cx = (pa[0] + pb[0]) / 2, cz = (pa[1] + pb[1]) / 2;
      const sx = Math.abs(ux) * Math.abs(b - a) + Math.abs(px) * w;
      const sz = Math.abs(uz) * Math.abs(b - a) + Math.abs(pz) * w;
      deco(cx, (ya + yb) / 2, cz, sx, yb - ya, sz, c, { ao: 0.9 });
    };
    // الجانبين
    put(g.a - 0.08, g.a + 0.08, y0 + g.y0, y0 + g.y1 + 0.08);
    put(g.b - 0.08, g.b + 0.08, y0 + g.y0, y0 + g.y1 + 0.08);
    // فوق وتحت
    put(g.a - 0.08, g.b + 0.08, y0 + g.y1, y0 + g.y1 + 0.10);
    if (g.y0 > 0.05) put(g.a - 0.08, g.b + 0.08, y0 + g.y0 - 0.08, y0 + g.y0);
  };

  // أوضة: 4 حياط + أرضية + سقف اختياري
  // openings: {n:[...], s:[...], e:[...], w:[...]} كل واحدة {a,b,y0,y1}
  const room = (x0, z0, x1, z1, h, o) => {
    o = o || {};
    const th = o.th || 0.3;
    const c = o.col || MC.plaster;
    const op = o.openings || {};
    const y0 = o.y0 || 0;
    const sk = o.skip || {};   // حيطة بتتبني بره (كتلة الشارع)
    if (!sk.n) wallGaps(x0, z0, x1, z0, y0, h, th, c, op.n, o.wo);   // شمال
    if (!sk.s) wallGaps(x0, z1, x1, z1, y0, h, th, c, op.s, o.wo);   // جنوب
    if (!sk.w) wallGaps(x0, z0, x0, z1, y0, h, th, c, op.w, o.wo);   // غرب
    if (!sk.e) wallGaps(x1, z0, x1, z1, y0, h, th, c, op.e, o.wo);   // شرق
    // إطارات الفتحات
    const fc = o.frameCol || MC.woodD;
    for (const g of (op.n || [])) frame(x0, z0, x1, z0, th, g, y0, fc);
    for (const g of (op.s || [])) frame(x0, z1, x1, z1, th, g, y0, fc);
    for (const g of (op.w || [])) frame(x0, z0, x0, z1, th, g, y0, fc);
    for (const g of (op.e || [])) frame(x1, z0, x1, z1, th, g, y0, fc);
    // قاعدة الحيطة (لون أغمق تحت)
    const baseCol = o.baseCol || MC.brickDark;
    deco((x0 + x1) / 2, y0 + 0.22, z0, x1 - x0 + th + 0.08, 0.44, th + 0.10, baseCol, { ao: 0.75 });
    deco((x0 + x1) / 2, y0 + 0.22, z1, x1 - x0 + th + 0.08, 0.44, th + 0.10, baseCol, { ao: 0.75 });
    deco(x0, y0 + 0.22, (z0 + z1) / 2, th + 0.10, 0.44, z1 - z0, baseCol, { ao: 0.75 });
    deco(x1, y0 + 0.22, (z0 + z1) / 2, th + 0.10, 0.44, z1 - z0, baseCol, { ao: 0.75 });
    // كورنيش فوق
    const corn = o.corniceCol || MC.concreteD;
    deco((x0 + x1) / 2, h - 0.18, z0, x1 - x0 + th + 0.22, 0.36, th + 0.24, corn, { ao: 0.9 });
    deco((x0 + x1) / 2, h - 0.18, z1, x1 - x0 + th + 0.22, 0.36, th + 0.24, corn, { ao: 0.9 });
    deco(x0, h - 0.18, (z0 + z1) / 2, th + 0.24, 0.36, z1 - z0, corn, { ao: 0.9 });
    deco(x1, h - 0.18, (z0 + z1) / 2, th + 0.24, 0.36, z1 - z0, corn, { ao: 0.9 });
    if (o.floor !== false) {
      const fc = o.floorCol || MC.concreteD;
      deco((x0 + x1) / 2, y0 + 0.06, (z0 + z1) / 2, x1 - x0, 0.12, z1 - z0, fc, { ao: 0.9 });
    }
    if (o.ceiling) {
      solid((x0 + x1) / 2, h + 0.15, (z0 + z1) / 2, x1 - x0 + th, 0.3, z1 - z0 + th, o.ceilCol || MC.concreteD, { ao: 0.75 });
    }
  };


  // ------------------------------------------------------------------
  //  كتلة الشارع: صف مبانٍ بأحجام وأدوار مختلفة بدل حيطة واحدة طويلة
  //  X = خط الشارع، dir = +1 للمباني الشرقية (وشها -x) و -1 للغربية
  // ------------------------------------------------------------------
  const FACADE_MATS = [
    { m: 3, col: MC.brick,     colD: MC.brickDark,  roof: MC.concreteD },
    { m: 2, col: MC.plaster,   colD: MC.plasterD,   roof: MC.concreteD },
    { m: 1, col: MC.concrete,  colD: MC.concreteD,  roof: MC.concreteD }
  ];

  // فتحة غاطسة: حلق بعمق + ضلمة جوه
  const recess = (fx, dir, zc, gw, gy0, gy1, colD) => {
    const d = 0.34;
    deco(fx + dir * d, (gy0 + gy1) / 2, zc, 0.06, gy1 - gy0, gw, [0.030, 0.030, 0.034], { ao: 0.5 });
    deco(fx + dir * (d / 2), gy1, zc, d, 0.07, gw, colD, { ao: 0.62 });
    deco(fx + dir * (d / 2), gy0, zc, d, 0.07, gw, colD, { ao: 0.62 });
    deco(fx + dir * (d / 2), (gy0 + gy1) / 2, zc - gw / 2, d, gy1 - gy0, 0.07, colD, { ao: 0.62 });
    deco(fx + dir * (d / 2), (gy0 + gy1) / 2, zc + gw / 2, d, gy1 - gy0, 0.07, colD, { ao: 0.62 });
  };

  const facadeRow = (X, dir, zA, zB) => {
    let z = zA;
    let guard = 0;
    while (z < zB - 3.4 && guard++ < 24) {
      const w = Math.min(zB - z, 4.4 + rand(0, 3.4));
      if (w < 3.4) break;
      const mi0 = FACADE_MATS[randInt(0, FACADE_MATS.length - 1)];
      // تنويع لون المبنى شوية عشان ما يبقوش كلهم نفس الدرجة
      const tv = 0.78 + rand(0, 0.42);
      const tw = 0.94 + rand(0, 0.12);
      const mi = {
        m: mi0.m,
        col: [mi0.col[0] * tv, mi0.col[1] * tv * tw, mi0.col[2] * tv * (2 - tw)],
        colD: [mi0.colD[0] * tv, mi0.colD[1] * tv * tw, mi0.colD[2] * tv * (2 - tw)],
        roof: mi0.roof
      };
      const floors = randInt(0, 2);                 // 0 = دور واحد، 2 = 3 أدوار
      const h = 3.15 + floors * 2.95;
      const sb = rand(0, 0.24);                     // انسحاب بسيط عن خط الشارع
      const fx = X + dir * sb;                      // وش المبنى
      const D = 6.5 + rand(0, 3);                   // عمق المبنى
      const th = 0.42;
      mb.mat = mi.m;

      // --- الوش: الدور الأرضي + الأدوار العليا ---
      const gg = [], ug = [];
      // باب + شباك محل
      const doorW = 1.05, doorH = 2.10;
      const dz = z + 0.9 + rand(0, Math.max(0.1, w - 2.6));
      gg.push({ a: dz - z, b: dz - z + doorW, y0: 0, y1: doorH });
      if (w > 5.4) {
        const wz = dz + doorW + 0.9;
        if (wz + 1.6 < z + w - 0.5) gg.push({ a: wz - z, b: wz - z + 1.6, y0: 0.95, y1: 2.35 });
      }
      // شبابيك الأدوار
      for (let f = 0; f < floors; f++) {
        const y0 = 3.15 + f * 2.95 + 0.95;
        const n = w > 6 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const wz = z + (w / (n + 1)) * (k + 1);
          ug.push({ a: wz - z - 0.55, b: wz - z + 0.55, y0, y1: y0 + 1.35 });
        }
      }
      wallGaps(fx, z, fx, z + w, 0, 3.15, th, mi.col, gg, { ao: 0.82 });
      if (floors > 0) wallGaps(fx, z, fx, z + w, 3.15, h, th, mi.col, ug, { ao: 0.82 });

      // غطا الدور الأرضي (كورنيش) — بيكسر الخط الرأسي
      deco(fx + dir * 0.10, 3.15, z + w / 2, 0.30, 0.22, w, mi.colD, { ao: 0.85 });

      // الفتحات غاطسة
      for (const g of gg) recess(fx, dir, z + (g.a + g.b) / 2, g.b - g.a, g.y0, g.y1, mi.colD);
      for (const g of ug) recess(fx, dir, z + (g.a + g.b) / 2, g.b - g.a, g.y0, g.y1, mi.colD);
      // حواف الشبابيك (حلية تحت)
      for (const g of gg) if (g.y0 > 0.3) deco(fx + dir * 0.09, g.y0 - 0.06, z + (g.a + g.b) / 2, 0.22, 0.09, g.b - g.a + 0.16, MC.concreteD, { ao: 0.9 });
      for (const g of ug) deco(fx + dir * 0.09, g.y0 - 0.06, z + (g.a + g.b) / 2, 0.22, 0.09, g.b - g.a + 0.16, MC.concreteD, { ao: 0.9 });

      // --- السقف: بلاطة + طنف (parapet) بارتفاع المبنى ---
      const cx = fx + dir * (D / 2);
      deco(cx, h + 0.12, z + w / 2, D, 0.24, w, mi.roof, { ao: 0.8 });
      deco(fx + dir * 0.16, h + 0.48, z + w / 2, 0.32, 0.72, w, mi.col, { ao: 0.9 });     // طنف الوش
      deco(cx, h + 0.48, z + 0.16, D, 0.72, 0.32, mi.colD, { ao: 0.9 });                  // جنب
      deco(cx, h + 0.48, z + w - 0.16, D, 0.72, 0.32, mi.colD, { ao: 0.9 });

      // --- عنصر رأسي بكامل الارتفاع (سلم/مدخنة/دعامة) ---
      const rv = rand(0, 1);
      if (rv < 0.30) {
        // بئر سلم: بوكس أعلى من السطح
        const sw = 1.7, sz = z + w * (rand(0, 1) < 0.5 ? 0.28 : 0.72);
        deco(fx + dir * 1.3, (h + 1.5) / 2, sz, 2.6, h + 1.5, sw, mi.colD, { ao: 0.8 });
        deco(fx + dir * 1.3, h + 1.55, sz, 2.9, 0.14, sw + 0.3, mi.roof, { ao: 0.85 });
      } else if (rv < 0.55) {
        // مدخنة
        deco(fx + dir * 2.0, (h + 2.2) / 2, z + w * 0.7, 0.7, h + 2.2, 0.7, mi.colD, { ao: 0.85 });
      } else if (rv < 0.72) {
        // دعامة على الوش
        deco(fx + dir * 0.28, h / 2, z + 0.22, 0.55, h, 0.7, mi.colD, { ao: 0.8 });
      }

      z += w;

      // --- حارة ضيقة بين مبنيين + مبنى في الخلف يبان من الفتحة ---
      if (z < zB - 6 && rand(0, 1) < 0.30) {
        const aw = 1.7 + rand(0, 0.8);
        const bh = 4.2 + rand(0, 3.2);
        deco(fx + dir * (2.6 + 1.2), bh / 2, z + aw / 2, 4.0, bh, aw + 2.4, mi.colD, { ao: 0.72 });
        deco(fx + dir * 2.2, 0.03, z + aw / 2, 2.2, 0.06, aw, MC.asphalt2, { ao: 0.9 });
        z += aw;
      }
    }
  };

  // منطقة المشي (للنافيجيشن)
  const walkArea = (x0, z0, x1, z1, hgt) => navRects.push({ x0, z0, x1, z1, h: hgt || 0 });

  // ------------------------------------------------------------------
  //  الأرض: أسفلت عاكس + أرصفة
  // ------------------------------------------------------------------
  fb.mat = 4;   // أسفلت
  for (let i = -H; i < H; i += 8) {
    for (let j = -H; j < H; j += 8) {
      const sh = 0.9 + ((i * 7 + j * 13) % 5) * 0.025;
      fb.quad([i, 0, j], [i, 0, j + 8], [i + 8, 0, j + 8], [i + 8, 0, j],
        [MC.asphalt[0] * sh, MC.asphalt[1] * sh, MC.asphalt[2] * sh], 1, 0);
    }
  }

  // أرصفة عالية 0.14 على جنب الشارع الرئيسي
  const sidewalk = (x0, z0, x1, z1) => {
    mb.mat = 8;   // بلاط رصيف
    solid((x0 + x1) / 2, 0.07, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, MC.walk, { ao: 0.95 });
    deco((x0 + x1) / 2, 0.145, (z0 + z1) / 2, x1 - x0, 0.01, z1 - z0, MC.walkEdge, { ao: 1 });
    walkArea(x0, z0, x1, z1, 0.14);
    mb.mat = 1;
  };
  sidewalk(-8, -34, -6, 34);      // رصيف غرب الشارع
  sidewalk(6, -34, 8, 34);        // رصيف شرق الشارع
  walkArea(-6, -34, 6, 34, 0);    // الشارع الرئيسي
  walkArea(-34, -16, 34, -4, 0);  // الشارع العرضي

  // ------------------------------------------------------------------
  //  مبنى شمال غرب: سكني مهدوم، أوضتين + صالة
  // ------------------------------------------------------------------
  const NW = { x0: -32, z0: -33, x1: -8, z1: -17, h: 3.6 };
  mb.mat = 3;   // طوب أحمر
  // الجدران الخارجية بفتحات (باب على الشارع + شبابيك)
  room(NW.x0, NW.z0, NW.x1, NW.z1, NW.h, {
    col: MC.brick, th: 0.4, ceiling: false, skip: { e: true },
    openings: {
      e: [ { a: 4.0, b: 5.6, y0: 0, y1: 2.3 },       // باب على الشارع
           { a: 1.0, b: 2.6, y0: 1.1, y1: 2.1 },      // شباك
           { a: 8.5, b: 10.2, y0: 1.1, y1: 2.1 },
           { a: 11.5, b: 13.1, y0: 1.1, y1: 2.1 },
           { a: 14.5, b: 16.1, y0: 1.1, y1: 2.1 } ],
      s: [ { a: 12.0, b: 15.5, y0: 0, y1: 3.6 } ],    // الحيطة مهدومة
      n: [ { a: 6.0, b: 9.0, y0: 1.2, y1: 2.4 } ]
    },
    wo: { ao: 0.85 }
  });
  // صالة داخلية
  wallGaps(-20, NW.z0 + 0.4, -20, -24, 0, NW.h, 0.25, MC.plasterD,
    [{ a: 2.0, b: 3.4, y0: 0, y1: 2.3 }], { ao: 0.8 });
  wallGaps(-20, -24, NW.x1 - 0.4, -24, 0, NW.h, 0.25, MC.plasterD,
    [{ a: 4.0, b: 5.4, y0: 0, y1: 2.3 }], { ao: 0.8 });
  // حتت مهدومة في السقف/الحيطان
  deco(-14, 2.6, -20, 5, 0.35, 3, MC.brickDark, { rotY: 0.2, ao: 0.7 });
  walkArea(-31.6, -32.6, -8.4, -17.4, 0.12);

  // ------------------------------------------------------------------
  //  مبنى شمال شرق: مستودع كبير + ممر عالي (catwalk)
  // ------------------------------------------------------------------
  const NE = { x0: 8, z0: -33, x1: 32, z1: -17, h: 5.4 };
  mb.mat = 1;   // خرسانة
  room(NE.x0, NE.z0, NE.x1, NE.z1, NE.h, {
    col: MC.concrete, th: 0.45, ceiling: true, ceilCol: MC.metalD, skip: { w: true },
    openings: {
      w: [ { a: 5.0, b: 8.0, y0: 0, y1: 3.0 } ],      // بوابة كبيرة على الشارع
      s: [ { a: 6.0, b: 9.0, y0: 0, y1: 2.4 },       // باب على الشارع العرضي
           { a: 14.0, b: 17.0, y0: 2.2, y1: 3.4 } ],  // شباك عالي
      n: [ { a: 3.0, b: 6.0, y0: 1.4, y1: 3.2 } ]
    },
    wo: { ao: 0.8 }
  });
  // كتلة الشارع الشرقية (وشها على -x)
  facadeRow(NE.x0, 1, NE.z0, NE.z1);
  // ممر عالي على الحيطة الشمالية + سلم
  solid(20, 3.1, NE.z0 + 1.6, 22, 0.25, 2.6, MC.metal, { ao: 0.9 });   // الممر
  for (let i = 0; i < 8; i++) {                                        // درج
    const sx = 9.6 + i * 0.7;
    solid(sx, 0.2 + i * 0.36, NE.z0 + 1.6, 0.7, 0.38, 2.4, MC.metal, { ao: 0.85 });
  }
  deco(20, 3.35, NE.z0 + 2.9, 22, 0.9, 0.08, MC.metalD, { ao: 1 });    // درابزين
  walkArea(8.4, -32.6, 31.6, -17.4, 0.12);
  // أعمدة داخلية
  for (const px of [14, 20, 26]) {
    solid(px, 2.7, -25, 0.5, 5.4, 0.5, MC.concreteD, { ao: 0.8 });
  }

  // ------------------------------------------------------------------
  //  مبنى جنوب غرب: دكان + أوضة ورا
  // ------------------------------------------------------------------
  const SW = { x0: -32, z0: -4, x1: -8, z1: 16, h: 3.4 };
  mb.mat = 2;   // محارة
  room(SW.x0, SW.z0, SW.x1, SW.z1, SW.h, {
    col: MC.plaster, th: 0.35, ceiling: true, ceilCol: MC.woodD, skip: { e: true },
    openings: {
      e: [ { a: 3.0, b: 5.4, y0: 0, y1: 2.4 },       // باب
           { a: 7.0, b: 11.0, y0: 0.9, y1: 2.3 },     // شباك المحل الكبير
           { a: 13.0, b: 14.6, y0: 1.1, y1: 2.1 },
           { a: 16.5, b: 18.1, y0: 1.1, y1: 2.1 } ],
      n: [ { a: 8.0, b: 11.0, y0: 0, y1: 2.4 } ]
    },
    wo: { ao: 0.85 }
  });
  // كتلة الشارع الغربية (وشها على +x)
  facadeRow(SW.x1, -1, SW.z0, SW.z1);
  // فاصل داخلي
  wallGaps(-20, -4.4, -20, 16.4, 0, SW.h, 0.25, MC.plasterD,
    [{ a: 5.0, b: 6.4, y0: 0, y1: 2.2 }], { ao: 0.8 });
  // منضدة المحل
  solid(-12, 0.5, 4, 3.2, 1.0, 0.8, MC.wood, { ao: 0.9 });
  walkArea(-31.6, -3.6, -8.4, 15.6, 0.12);

  // ------------------------------------------------------------------
  //  مبنى جنوب شرق: بيت بحوش + سطح
  // ------------------------------------------------------------------
  const SE = { x0: 8, z0: -4, x1: 32, z1: 16, h: 3.4 };
  mb.mat = 3;   // طوب أحمر
  room(SE.x0, SE.z0, SE.x1, SE.z1, SE.h, {
    col: MC.brick, th: 0.35, ceiling: true, ceilCol: MC.woodD, skip: { w: true },
    openings: {
      w: [ { a: 2.5, b: 4.2, y0: 0, y1: 2.3 },
           { a: 6.5, b: 8.0, y0: 1.1, y1: 2.2 },
           { a: 10.5, b: 12.0, y0: 1.1, y1: 2.2 },
           { a: 14.5, b: 16.0, y0: 1.1, y1: 2.2 },
           { a: 17.5, b: 19.0, y0: 1.1, y1: 2.2 } ],
      n: [ { a: 10.0, b: 13.0, y0: 0, y1: 2.6 } ]
    },
    wo: { ao: 0.85 }
  });
  facadeRow(SE.x0, 1, SE.z0, SE.z1);
  wallGaps(20, -3.6, 20, 16.4, 0, SE.h, 0.25, MC.brickDark,
    [{ a: 4.0, b: 5.4, y0: 0, y1: 2.2 }], { ao: 0.8 });
  // درج خارجي على السطح (بره الحيطة الشرقية)
  for (let i = 0; i < 9; i++) {
    solid(30.6, 0.2 + i * 0.36, 6 + i * 0.8, 2.4, 0.38, 0.8, MC.concrete, { ao: 0.85 });
  }
  // سطح البيت: اتبني في ruins.js كشرايح فيها فتحة سقف واقعة
  deco(20, 3.75, 6, 24, 0.35, 0.3, MC.brickDark, { ao: 0.9 });
  walkArea(8.4, -3.6, 31.6, 15.6, 0.12);
  walkArea(8.4, -3.6, 31.6, 15.6, 3.7);   // السطح

  // ------------------------------------------------------------------
  mb.mat = 1;
  //  جنوب الخريطة: ساحة ببوابة
  // ------------------------------------------------------------------
  wallGaps(-34, 30, 34, 30, 0, 4.2, 0.5, MC.concreteD,
    [{ a: 30.0, b: 38.0, y0: 0, y1: 3.4 }], { ao: 0.8 });
  walkArea(-34, 16, 34, 30, 0);

  // ------------------------------------------------------------------
  //  حلقة مبانٍ ملزوقة في السور: السور ما يبانش من جوه الخريطة
  //  كل ضلع صف مبانٍ بعرض وارتفاع متغيرين، وبينهم حواري ضيقة
  // ------------------------------------------------------------------
  {
    const BAND = 2.6;          // عمق المبنى ناحية جوه الخريطة
    const EDGE = H - 0.3;      // الوش الداخلي للمبنى
    const ringCols = [MC.brick, MC.plaster, MC.concrete, MC.brickDark, MC.plasterD];
    // side: 'n' | 's' بيتمشوا على المحور x، و'e' | 'w' على المحور z
    const ringRow = (side) => {
      const alongX = (side === 'n' || side === 's');
      const sgn = (side === 'n' || side === 'w') ? -1 : 1;   // اتجاه جوه الخريطة
      let a = -H + 1.2, guard = 0;
      while (a < H - 4 && guard++ < 60) {
        const w = Math.min(H - 1.2 - a, 4.6 + rand(0, 4.2));
        if (w < 3.2) break;
        // حارة ضيقة بين كل مبنيين
        if (rand(0, 1) < 0.22) { a += 2.4 + rand(0, 1.2); continue; }
        const h = 8.5 + rand(0, 7);
        const c0 = ringCols[randInt(0, ringCols.length - 1)];
        const tv = 0.82 + rand(0, 0.36);
        const c = [c0[0] * tv, c0[1] * tv, c0[2] * tv];
        const ac = a + w / 2;
        const face = sgn * (EDGE - BAND);          // الوش الداخلي
        const mid = sgn * (EDGE - BAND / 2);       // مركز العمق
        mb.mat = 1;
        if (alongX) {
          solid(ac, h / 2, mid, w, h, BAND, c, { ao: 0.92 });
          for (let y = 2.4; y < h - 1.6; y += 2.95) {
            const nw = w > 5.6 ? 2 : 1;
            for (let k = 0; k < nw; k++) {
              const wx = nw === 2 ? ac - w * 0.24 + k * w * 0.48 : ac;
              deco(wx, y, face, 1.15, 1.45, 0.10, [0.045, 0.050, 0.062], { ao: 0.55, emi: rand(0, 1) < 0.1 ? 0.45 : 0 });
            }
          }
          deco(ac, h - 0.3, face, w + 0.16, 0.5, 0.34, MC.concreteD, { ao: 0.8 });
        } else {
          solid(mid, h / 2, ac, BAND, h, w, c, { ao: 0.92 });
          for (let y = 2.4; y < h - 1.6; y += 2.95) {
            const nw = w > 5.6 ? 2 : 1;
            for (let k = 0; k < nw; k++) {
              const wz = nw === 2 ? ac - w * 0.24 + k * w * 0.48 : ac;
              deco(face, y, wz, 0.10, 1.45, 1.15, [0.045, 0.050, 0.062], { ao: 0.55, emi: rand(0, 1) < 0.1 ? 0.45 : 0 });
            }
          }
          deco(face, h - 0.3, ac, 0.34, 0.5, w + 0.16, MC.concreteD, { ao: 0.8 });
        }
        a += w + rand(0, 0.5);
      }
    };
    ringRow('n'); ringRow('w'); ringRow('e');
  }

  // ------------------------------------------------------------------
  //  سور الخريطة
  // ------------------------------------------------------------------
  // السور بقى أوطى (9م) لأن حلقة المباني بقت بتغطيه من جوه
  solid(0, 4.5, -H - 0.5, 70, 9, 1, MC.concreteD, { ao: 0.7 });
  solid(0, 4.5, H + 0.5, 70, 9, 1, MC.concreteD, { ao: 0.7 });
  solid(-H - 0.5, 4.5, 0, 1, 9, 70, MC.concreteD, { ao: 0.7 });
  solid(H + 0.5, 4.5, 0, 1, 9, 70, MC.concreteD, { ao: 0.7 });

  // ------------------------------------------------------------------
  //  بعيد: برج كنيسة + صاري راديو (سيلويت)
  // ------------------------------------------------------------------
  deco(-4, 13, -44, 7, 26, 7, MC.concreteD, { ao: 0.5 });
  deco(-4, 27, -44, 5, 3, 5, MC.concreteD, { ao: 0.5 });
  deco(-4, 29.5, -44, 1.2, 2.4, 1.2, MC.concreteD, { ao: 0.5 });
  deco(-4, 19, -40.6, 1.2, 2.2, 0.2, MC.litWin, { emi: 0.9 });
  deco(26, 11, -42, 0.6, 22, 0.6, MC.metalD, { ao: 0.5 });
  deco(26, 20, -42, 4, 0.25, 0.25, MC.metalD, { ao: 0.5 });

  // ==================================================================
  //  الديكور
  // ==================================================================

  // عربية محروقة
  const car = (x, z, rotY, burnt) => {
    mb.mat = 5;   // معدن
    const body = burnt ? MC.burnt : [0.22, 0.26, 0.30];
    solid(x, 0.55, z, 1.9, 0.55, 4.2, body, { rotY, ao: 0.85 });
    deco(x, 1.05, z - 0.2, 1.7, 0.55, 2.0, burnt ? [0.07, 0.07, 0.08] : [0.18, 0.22, 0.26], { rotY, ao: 0.9 });
    deco(x, 1.1, z + 1.4, 1.6, 0.5, 1.2, body, { rotY, ao: 0.9 });
    for (const [ox, oz] of [[-0.95, -1.4], [0.95, -1.4], [-0.95, 1.3], [0.95, 1.3]]) {
      deco(x + ox, 0.35, z + oz, 0.28, 0.7, 0.7, [0.06, 0.06, 0.07], { rotY, ao: 0.6 });
    }
    // شبابيك
    if (!burnt) deco(x, 1.15, z + 0.81, 1.5, 0.4, 0.05, MC.glass, { rotY, emi: 0.03 });
  };
  car(-3.4, 8, 0.08, true);
  car(4.2, -2, -0.35, true);
  car(-12, -10, 1.45, true);
  car(14, 24, 0.5, false);
  car(-2.5, -26, 0.02, true);
  mb.mat = 1;   // رجوع للخرسانة

  // حتت ردم
  const rubble = (x, z, s) => {
    for (let i = 0; i < 5; i++) {
      deco(x + rand(-s, s), 0.15 + Math.random() * 0.35, z + rand(-s, s),
        rand(0.3, 1.1), rand(0.2, 0.5), rand(0.3, 1.1), MC.concreteD,
        { rotY: rand(0, 3), rotX: rand(-0.2, 0.2), ao: 0.65 });
    }
    colliders.push({ x0: x - s * 0.7, x1: x + s * 0.7, y0: 0, y1: 0.5, z0: z - s * 0.7, z1: z + s * 0.7 });
  };
  rubble(-7.2, -12, 1.2); rubble(6.8, 12, 1.0); rubble(-8.4, 2, 0.9);
  rubble(12, -12, 1.1); rubble(-14, 24, 1.3); rubble(22, 18, 1.0);

  // حواجز خشب
  const barricade = (x, z, rotY) => {
    mb.mat = 6;
    solid(x, 0.55, z, 2.6, 1.1, 0.25, MC.wood, { rotY, ao: 0.8 });
    for (let i = 0; i < 3; i++) {
      deco(x, 0.25 + i * 0.38, z, 2.6, 0.22, 0.3, MC.woodD, { rotY, ao: 0.75 });
    }
  };
  mb.mat = 1;
  barricade(-5.6, -6.5, 0.1); barricade(5.8, 16.5, -0.15); barricade(-5.4, 26, 0.05);

  // أكياس رمل
  const sandbags = (x, z, len, rotY) => {
    solid(x, 0.45, z, len, 0.9, 0.75, MC.sand, { rotY, ao: 0.75 });
    for (let i = 0; i < 3; i++) {
      deco(x, 0.15 + i * 0.3, z, len * 0.97, 0.26, 0.78, MC.sand, { rotY, ao: 0.8 });
    }
  };
  sandbags(-4.8, 2.5, 3.0, 0.1);
  sandbags(4.8, -8, 3.0, -0.1);
  sandbags(-9.5, -15.5, 2.4, 1.5);
  sandbags(10, 20, 2.6, 0.4);

  // براميل (فيها نار)
  const barrel = (x, z, fire) => {
    mb.cyl(x, 0.55, z, 0.42, 1.1, 10, fire ? MC.rust : MC.metalD, { ao: 0.8 });
    colliders.push({ x0: x - 0.45, x1: x + 0.45, y0: 0, y1: 1.1, z0: z - 0.45, z1: z + 0.45 });
    if (fire) {
      mb.cyl(x, 1.12, z, 0.33, 0.06, 10, MC.fire, { emi: 1.7 });
      lights.push({ pos: [x, 1.6, z], col: [1.0, 0.40, 0.09], radius: 13, power: 2.6, flicker: true });
    }
  };
  barrel(-6.2, 20, true);
  barrel(6.4, 6, true);
  barrel(16, -12, true);
  barrel(-11, -8, false);
  barrel(9.5, 22, false);

  // عمود نور
  const lamp = (x, z, h) => {
    mb.cyl(x, h / 2, z, 0.11, h, 8, MC.metalD, { ao: 0.7 });
    deco(x + 0.5, h - 0.1, z, 1.2, 0.065, 0.065, MC.metalD, { ao: 0.8 });
    deco(x + 1.0, h - 0.25, z, 0.6, 0.18, 0.5, MC.lampGlow, { emi: 2.0, ao: 1 });
    colliders.push({ x0: x - 0.2, x1: x + 0.2, y0: 0, y1: h, z0: z - 0.2, z1: z + 0.2 });
    lights.push({ pos: [x + 1.0, h - 0.3, z], col: [1.0, 0.80, 0.55], radius: 24, power: 3.4, flicker: false });
  };
  lamp(-6.6, -20, 5.6);
  lamp(6.6, -4, 5.6);
  lamp(-6.6, 12, 5.6);
  lamp(6.6, 28, 5.6);
  lamp(-12, -10.2, 5.2);

  // أعمدة كهرباء + أسلاك
  const pole = (x, z, h) => {
    mb.cyl(x, h / 2, z, 0.14, h, 6, MC.woodD, { ao: 0.7 });
    deco(x, h - 0.6, z, 1.6, 0.07, 0.07, MC.woodD, { ao: 0.7 });
    colliders.push({ x0: x - 0.22, x1: x + 0.22, y0: 0, y1: h, z0: z - 0.22, z1: z + 0.22 });
  };
  pole(-7.4, -2, 7); pole(7.4, 10, 7); pole(-7.4, 22, 7);
  for (let i = 0; i < 3; i++) {
    const z = -2 + i * 12;
    deco(-7.4, 6.2 - i * 0.15, z + 6, 0.022, 0.022, 12, MC.metalD, { ao: 1 });
    deco(7.4, 6.2 - i * 0.15, z + 6, 0.022, 0.022, 12, MC.metalD, { ao: 1 });
  }

  // صندوق قمامة
  const dumpster = (x, z, rotY) => {
    solid(x, 0.7, z, 2.0, 1.4, 1.2, [0.16, 0.24, 0.18], { rotY, ao: 0.85 });
    deco(x, 1.45, z, 2.05, 0.12, 1.25, [0.12, 0.18, 0.14], { rotY, ao: 0.9 });
  };
  dumpster(-7.2, 6, 0.05); dumpster(7.2, -14, 0.1); dumpster(11, 18, 1.4);

  // صناديق خشب
  const crate = (x, z, s, rotY) => {
    solid(x, s / 2, z, s, s, s, MC.wood, { rotY, ao: 0.85 });
    deco(x, s * 0.75, z, s * 1.03, 0.07, s * 1.03, MC.woodD, { rotY });
  };
  crate(-9.5, -19, 1.2, 0.2); crate(-10.6, -18.4, 0.9, -0.3);
  crate(10.5, -19, 1.3, 0.1); crate(11.4, -18.2, 1.0, 0.4);
  crate(7.5, 9, 1.1, 0.3); crate(-8.6, 9.6, 1.0, -0.2);
  crate(20, 12, 1.2, 0.5);

  // سلك شبك
  const fence = (x0, z0, x1, z1) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const n = Math.ceil(len / 0.5);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = x0 + dx * t, pz = z0 + dz * t;
      deco(px, 1.1, pz, 0.06, 2.2, 0.06, MC.metal, { ao: 0.7 });
    }
    deco((x0 + x1) / 2, 2.15, (z0 + z1) / 2, Math.abs(dx) + 0.06, 0.08, Math.abs(dz) + 0.06, MC.metalD, { ao: 0.7 });
    colliders.push({
      x0: Math.min(x0, x1) - 0.1, x1: Math.max(x0, x1) + 0.1, y0: 0, y1: 2.2,
      z0: Math.min(z0, z1) - 0.1, z1: Math.max(z0, z1) + 0.1
    });
  };
  fence(-6.2, -16.5, 6.2, -16.5);
  fence(-30, 18, -20, 18);

  // مواسير مية على وشوش المباني
  const pipe = (x, z, h) => {
    mb.cyl(x, h / 2, z, 0.09, h, 6, MC.metalD, { ao: 0.85 });
    deco(x, h - 0.4, z, 0.3, 0.3, 0.3, MC.metalD, { ao: 0.85 });
  };
  pipe(-7.75, -19, 3.4); pipe(-7.75, 13.5, 3.4); pipe(7.75, -18.5, 5.2);
  pipe(7.75, 14, 3.4); pipe(-7.75, -5.2, 3.4);

  // وحدات تكييف تحت الشبابيك
  const ac = (x, z, rotY) => {
    deco(x, 2.35, z, 0.9, 0.55, 0.55, [0.30, 0.31, 0.33], { rotY, ao: 0.9 });
    deco(x, 2.35, z + 0.28, 0.8, 0.42, 0.04, MC.metalD, { rotY, ao: 0.9 });
  };
  ac(-7.6, -26, 0); ac(-7.6, 9, 0); ac(7.6, 11, 0); ac(7.6, -6.5, 0); ac(-7.6, 3, 0);

  // سلم حريق على المبنى الشمال شرق
  for (let i = 0; i < 3; i++) {
    deco(7.55, 1.2 + i * 1.5, -24, 0.5, 0.08, 3.2, MC.metalD, { ao: 0.9 });
    deco(7.35, 1.7 + i * 1.5, -24, 0.06, 0.9, 3.2, MC.metalD, { ao: 0.9 });
  }
  deco(7.45, 5.4, -24, 0.7, 0.1, 3.4, MC.metalD, { ao: 0.9 });

  // بلكونة صغيرة
  solid(-7.6, 2.4, 6, 1.2, 0.15, 2.4, MC.concreteD, { ao: 0.9 });
  deco(-7.05, 2.85, 6, 0.08, 0.75, 2.4, MC.metalD, { ao: 0.9 });

  // لافتة محل
  deco(-8.2, 2.9, 8, 0.1, 0.7, 2.4, [0.6, 0.15, 0.1], { emi: 0.35, ao: 1 });
  deco(8.2, 3.0, 2, 0.1, 0.6, 1.8, [0.15, 0.35, 0.55], { emi: 0.3, ao: 1 });

  // حتت ورق وزبالة على الأرض
  for (let i = 0; i < 40; i++) {
    const x = rand(-30, 30), z = rand(-30, 30);
    if (Math.abs(x) < 8 && Math.abs(z) < 34) continue;
    deco(x, 0.02, z, rand(0.15, 0.5), 0.02, rand(0.15, 0.5), [0.14, 0.14, 0.13], { rotY: rand(0, 3), ao: 0.9 });
  }

  // ==================================================================
  //  بوابة المنطقة الجديدة + كشك + ماكينة بيع + لافتات
  // ==================================================================

  // بوابة مواصلات معدنية بتقفل الشارع عند z=27
  const gateMB = new MeshBuilder();
  const gz = 0;
  for (let i = 0; i < 9; i++) {
    gateMB.box(-5.6 + i * 1.4, 1.6, gz, 0.14, 3.2, 0.14, MC.metalD, { ao: 0.9 });
  }
  for (let j = 0; j < 4; j++) {
    gateMB.box(0, 0.5 + j * 0.95, gz, 11.2, 0.12, 0.12, MC.metalD, { ao: 0.9 });
  }
  // لوحة اسم البوابة
  gateMB.box(0, 3.7, gz, 6.2, 0.9, 0.22, [0.10, 0.14, 0.22], { ao: 1 });
  gateMB.box(0, 3.7, gz + 0.13, 5.4, 0.55, 0.05, [0.30, 0.36, 0.40], { emi: 0.22, ao: 1 });
  const gateMesh = gateMB.build(gl);
  const gateCollider = {
    x0: -6.2, x1: 6.2, y0: 0, y1: 4.2, z0: gz - 0.25, z1: gz + 0.25, gate: true
  };
  colliders.push(gateCollider);
  // برجين على جنب البوابة
  solid(-6.8, 2.2, gz, 1.2, 4.4, 1.2, MC.concrete, { ao: 0.85 });
  solid(6.8, 2.2, gz, 1.2, 4.4, 1.2, MC.concrete, { ao: 0.85 });

  // كشك في الشارع
  const kioskX = 3.4, kioskZ = 14;
  solid(kioskX, 1.1, kioskZ, 2.2, 2.2, 1.8, [0.16, 0.22, 0.20], { ao: 0.9 });
  deco(kioskX, 2.3, kioskZ, 2.5, 0.25, 2.1, MC.metalD, { ao: 0.9 });
  deco(kioskX, 1.35, kioskZ - 0.92, 1.5, 0.9, 0.06, [0.35, 0.85, 0.75], { emi: 0.75, ao: 1 });
  deco(kioskX, 0.5, kioskZ - 0.92, 1.9, 0.16, 0.12, MC.metalD, { ao: 0.9 });
  lights.push({ pos: [kioskX, 1.9, kioskZ - 1.4], col: [0.35, 0.95, 0.85], radius: 8, power: 1.6, flicker: false });

  // ماكينات بيع
  const vending = (x, z, rotY, col) => {
    solid(x, 0.95, z, 1.1, 1.9, 0.8, [0.14, 0.15, 0.18], { rotY, ao: 0.9 });
    deco(x, 1.25, z - 0.42, 0.85, 1.1, 0.05, col, { rotY, emi: 0.55, ao: 1 });
  };
  vending(-7.2, 8.5, 0, [0.75, 0.25, 0.20]);
  vending(7.2, 3.0, 0, [0.20, 0.35, 0.75]);

  // شيش حديد على الشبابيك
  const shutter = (x, z, w, rotY) => {
    for (let i = 0; i < 7; i++) {
      deco(x, 0.5 + i * 0.28, z, w, 0.22, 0.06, MC.metalD, { rotY, ao: 0.9 });
    }
  };
  shutter(-7.85, 2.2, 3.2, 0);
  shutter(7.85, 10.5, 3.0, 0);

  // لافتات مضيئة على الحيطان
  const sign = (x, z, w, h, col, emi, rotY) => {
    deco(x, 3.0, z, w, h, 0.12, col, { rotY, emi, ao: 1 });
  };
  sign(-7.85, -8, 3.4, 0.9, [0.62, 0.26, 0.15], 0.55, 0);
  sign(7.85, -2, 3.0, 0.8, [0.22, 0.42, 0.50], 0.5, 0);
  sign(-7.85, 18, 2.6, 0.7, [0.58, 0.50, 0.22], 0.45, 0);
  sign(7.85, 21, 3.2, 0.85, [0.42, 0.24, 0.36], 0.4, 0);

  // حواجز شرطة
  const policeBarrier = (x, z, rotY) => {
    solid(x, 0.55, z, 2.4, 1.1, 0.12, [0.75, 0.75, 0.78], { rotY, ao: 0.9 });
    for (let i = 0; i < 4; i++) {
      deco(x - 0.9 + i * 0.6, 0.55, z, 0.3, 0.5, 0.14, [0.55, 0.12, 0.10], { rotY, ao: 0.9 });
    }
  };
  policeBarrier(-3.2, 24, 0.08);
  policeBarrier(3.6, -12.5, -0.05);

  // ==================================================================
  //  طبقة الخرابة: نباتات، ردم، عربيات، آثار ناس
  // ==================================================================
  WORLD.ruinPass({ mb, fb, solid, deco, colliders, lights, H });

  // ------------------------------------------------------------------
  //  نقاط ظهور الزومبي
  // ------------------------------------------------------------------
  // ------------------------------------------------------------------
  spawns.push(
    [-4, 0, -31], [4, 0, -31], [-30, 0, -10], [30, 0, -10],
    [-4, 0, 31], [4, 0, 31], [-31, 0, 24], [31, 0, 24],
    [-14, 0, -22], [18, 0, -22], [-16, 0, 6], [18, 0, 8],
    [-28, 0, -8], [28, 0, -8], [0, 0, -33], [0, 0, 33]
  );

  // ------------------------------------------------------------------
  //  النتيجة
  // ------------------------------------------------------------------
  const nav = WORLD.buildNav(navRects, colliders);

  return {
    gate: gateMesh,
    gateInfo: { collider: gateCollider, z: gz, kiosk: [kioskX, kioskZ] },
    static: mb.build(gl),
    floor: fb.build(gl),
    sky: WORLD.buildSky(gl),
    colliders, lights, spawns, nav, navRects,
    playerStart: [0, 0, 16],
    size: 68
  };
};

// =====================================================================
//  الملاحة: جريد 1 متر + A*
// =====================================================================
WORLD.NAV_N = 68;
WORLD.NAV_HALF = 34;

WORLD.buildNav = function (rects, colliders) {
  const N = WORLD.NAV_N, HALF = WORLD.NAV_HALF;
  const cell = new Float32Array(N * N).fill(-1);   // ارتفاع الأرضية، -1 = مش موطية
  const blocked = new Uint8Array(N * N);

  // ارتفاع كل خلية من المستطيلات (نأخد الأوطى)
  for (const r of rects) {
    const i0 = Math.max(0, Math.floor(r.x0 + HALF));
    const i1 = Math.min(N - 1, Math.floor(r.x1 + HALF));
    const j0 = Math.max(0, Math.floor(r.z0 + HALF));
    const j1 = Math.min(N - 1, Math.floor(r.z1 + HALF));
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = j * N + i;
        if (cell[k] < 0 || r.h < cell[k]) cell[k] = r.h;
      }
    }
  }

  // نعلّم الخلايا المسدودة
  const R = 0.45;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      if (cell[k] < 0) { blocked[k] = 1; continue; }
      const h = cell[k];
      const x = -HALF + i + 0.5, z = -HALF + j + 0.5;
      for (const b of colliders) {
        // الحاجة اللي بتسد لازم تكون في مستوى الجسم
        if (b.y1 <= h + 0.45) continue;
        if (b.y0 >= h + 1.7) continue;
        if (x + R > b.x0 && x - R < b.x1 && z + R > b.z0 && z - R < b.z1) { blocked[k] = 1; break; }
      }
    }
  }
  return { N, HALF, cell, blocked };
};

// هل الخلية موطية؟
WORLD.navCell = function (nav, x, z) {
  const i = Math.floor(x + nav.HALF), j = Math.floor(z + nav.HALF);
  if (i < 0 || j < 0 || i >= nav.N || j >= nav.N) return -1;
  const k = j * nav.N + i;
  return nav.blocked[k] ? -1 : k;
};

// A* — بيرجع مصفوفة نقاط [x,z] أو null
WORLD.findPath = function (nav, sx, sz, tx, tz) {
  const N = nav.N;
  const start = WORLD.navCell(nav, sx, sz);
  let goal = WORLD.navCell(nav, tx, tz);
  if (start < 0) return null;
  if (goal < 0) {
    // ندوّر على أقرب خلية موطية للهدف
    let best = -1, bd = 1e9;
    const gi = Math.floor(tx + nav.HALF), gj = Math.floor(tz + nav.HALF);
    for (let dj = -3; dj <= 3; dj++) {
      for (let di = -3; di <= 3; di++) {
        const i = gi + di, j = gj + dj;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const k = j * N + i;
        if (nav.blocked[k]) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = k; }
      }
    }
    if (best < 0) return null;
    goal = best;
  }
  if (start === goal) return [[tx, tz]];

  const open = [start];
  const g = new Float32Array(N * N).fill(1e9);
  const f = new Float32Array(N * N).fill(1e9);
  const from = new Int32Array(N * N).fill(-1);
  const closed = new Uint8Array(N * N);
  const gx = goal % N, gy = (goal / N) | 0;
  g[start] = 0;
  f[start] = 0;

  let guard = 0;
  while (open.length && guard++ < 6000) {
    // نختار الأقل f
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur === goal) {
      const path = [];
      let c = cur;
      while (c !== -1) {
        path.push([-nav.HALF + (c % N) + 0.5, -nav.HALF + ((c / N) | 0) + 0.5]);
        c = from[c];
      }
      path.reverse();
      path.push([tx, tz]);
      return path;
    }
    closed[cur] = 1;
    const cx = cur % N, cy = (cur / N) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = ny * N + nx;
        if (nav.blocked[nk] || closed[nk]) continue;
        if (dx && dy) {
          // القطر ممنوع لو أي واحد من الجانبين مسدود
          if (nav.blocked[cy * N + nx] || nav.blocked[ny * N + cx]) continue;
        }
        const dh = Math.abs(nav.cell[nk] - nav.cell[cur]);
        if (dh > 0.6) continue;
        const step = (dx && dy ? 1.414 : 1) + dh * 1.5;
        const ng = g[cur] + step;
        if (ng < g[nk]) {
          g[nk] = ng;
          f[nk] = ng + Math.hypot(nx - gx, ny - gy) * 1.05;
          from[nk] = cur;
          if (open.indexOf(nk) < 0) open.push(nk);
        }
      }
    }
  }
  return null;
};

// اختصار المسار: نشيل النقط اللي مش محتاجة
WORLD.simplifyPath = function (nav, path, x0, z0) {
  if (!path || path.length < 3) return path;
  const out = [];
  let cx = x0, cz = z0;
  let i = 0;
  while (i < path.length) {
    let far = i;
    for (let j = path.length - 1; j > i; j--) {
      if (WORLD.clearLine(nav, cx, cz, path[j][0], path[j][1])) { far = j; break; }
    }
    out.push(path[far]);
    cx = path[far][0]; cz = path[far][1];
    i = far + 1;
  }
  return out;
};

// خط نظر على الجريد
WORLD.clearLine = function (nav, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const steps = Math.ceil(len / 0.5);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (WORLD.navCell(nav, x0 + dx * t, z0 + dz * t) < 0) return false;
  }
  return true;
};

// ارتفاع الأرض تحت نقطة (لللاعب والزومبي)
WORLD.groundAt = function (colliders, x, z, r, feetY) {
  let best = 0;
  const maxStep = feetY + 0.52;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.y1 > maxStep || b.y1 <= best) continue;
    const cx = clamp(x, b.x0, b.x1);
    const cz = clamp(z, b.z0, b.z1);
    const ddx = x - cx, ddz = z - cz;
    if (ddx * ddx + ddz * ddz < r * r) best = b.y1;
  }
  return best;
};

