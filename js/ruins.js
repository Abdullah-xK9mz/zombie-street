// =====================================================================
//  ruins.js — طبقة الخرابة: عالم مهدوم بعد سنين من الكارثة
//  كل الهندسة أصلية ومبنية بالكود. بتتضاف فوق خريطة map.js.
// =====================================================================
'use strict';

// ألوان الخرابة
const RC = {
  grass: [0.300, 0.380, 0.180],
  grass2: [0.360, 0.420, 0.200],
  grassDry: [0.450, 0.420, 0.220],
  weed: [0.260, 0.330, 0.160],
  vine: [0.240, 0.310, 0.150],
  moss: [0.300, 0.360, 0.200],
  leafDark: [0.260, 0.330, 0.160],
  leafLit: [0.380, 0.460, 0.220],
  wood: [0.380, 0.270, 0.165],
  woodD: [0.235, 0.165, 0.105],
  bark: [0.175, 0.135, 0.100],
  barkDark: [0.110, 0.085, 0.065],
  metal: [0.360, 0.370, 0.400],
  metalD: [0.200, 0.210, 0.230],
  rust: [0.300, 0.155, 0.085],
  rust2: [0.395, 0.225, 0.120],
  rustDeep: [0.185, 0.100, 0.060],
  burnt: [0.075, 0.075, 0.080],
  burnt2: [0.115, 0.110, 0.105],
  ash: [0.205, 0.200, 0.190],
  concrete: [0.395, 0.395, 0.390],
  concreteD: [0.245, 0.245, 0.250],
  brick: [0.420, 0.255, 0.200],
  brickD: [0.285, 0.170, 0.140],
  plaster: [0.500, 0.475, 0.435],
  plasterD: [0.355, 0.340, 0.310],
  water: [0.030, 0.038, 0.048],
  waterRim: [0.150, 0.155, 0.150],
  glass: [0.300, 0.380, 0.420],
  glassD: [0.130, 0.170, 0.200],
  cloth: [0.330, 0.305, 0.270],
  clothD: [0.215, 0.200, 0.180],
  tarp: [0.150, 0.180, 0.190],
  tarpD: [0.095, 0.115, 0.125],
  plastic: [0.290, 0.300, 0.295],
  paper: [0.480, 0.470, 0.430],
  tyre: [0.085, 0.085, 0.090],
  ember: [1.000, 0.420, 0.110],
  bloodD: [0.180, 0.030, 0.025]
};

// ---------------------------------------------------------------------
//  أدوات صغيرة
// ---------------------------------------------------------------------
// بيتظبط من مرحلة التركيب: عشب من الشقوق
let tuftGlobal = function () {};

WORLD.ruinHelpers = function (mb) {
  // ورقة عشب: مستطيل مايل — الوشين الاتنين عشان مفيش culling
  const blade = (x, z, h, w, ang, lean, c) => {
    const dx = Math.cos(ang) * w, dz = Math.sin(ang) * w;
    const lx = Math.cos(ang + 1.57) * lean * h, lz = Math.sin(ang + 1.57) * lean * h;
    const p0 = [x - dx, 0.012, z - dz], p1 = [x + dx, 0.012, z + dz];
    const p2 = [x + dx + lx, h, z + dz + lz], p3 = [x - dx + lx, h, z - dz + lz];
    mb.quad(p0, p1, p2, p3, c, 0.82, 0);
    mb.quad(p3, p2, p1, p0, c, 0.82, 0);
  };

  // حزمة عشب
  const tuft = (x, z, s, c) => {
    const col = c || (Math.random() < 0.72 ? RC.grass : RC.grassDry);
    const n = 3 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI;
      blade(x + rand(-0.07, 0.07) * s, z + rand(-0.07, 0.07) * s,
        s * rand(0.55, 1.45), s * rand(0.055, 0.13), a, rand(-0.28, 0.28), col);
    }
  };

  // بقعة عشب (دائرة تقريبية)
  const grassPatch = (x, z, r, dens, c) => {
    const n = Math.max(4, Math.round(dens * r * r));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      tuft(x + Math.cos(a) * d, z + Math.sin(a) * d, rand(0.22, 0.55), c);
    }
  };

  // خصلة شجر متدلية من حيطة/سقف
  const vine = (x, y, z, h, dirX, dirZ) => {
    const segs = 2 + Math.round(h * 1.6);
    let cx = x, cy = y, cz = z;
    for (let i = 0; i < segs; i++) {
      const ny = cy - h / segs;
      const nx = cx + dirX * rand(0.03, 0.13) + rand(-0.06, 0.06);
      const nz = cz + dirZ * rand(0.03, 0.13) + rand(-0.06, 0.06);
      const w = rand(0.035, 0.085);
      const c = Math.random() < 0.6 ? RC.vine : RC.leafDark;
      mb.quad([cx - w, cy, cz], [cx + w, cy, cz], [nx + w * 0.8, ny, nz], [nx - w * 0.8, ny, nz], c, 0.7, 0);
      mb.quad([nx - w * 0.8, ny, nz], [nx + w * 0.8, ny, nz], [cx + w, cy, cz], [cx - w, cy, cz], c, 0.7, 0);
      if (Math.random() < 0.35) {
        mb.quad([nx - 0.09, ny + 0.03, nz], [nx + 0.09, ny + 0.03, nz],
          [nx + 0.09, ny - 0.02, nz + 0.14], [nx - 0.09, ny - 0.02, nz + 0.14], RC.leafLit, 0.85, 0);
        mb.quad([nx - 0.09, ny - 0.02, nz + 0.14], [nx + 0.09, ny - 0.02, nz + 0.14],
          [nx + 0.09, ny + 0.03, nz], [nx - 0.09, ny + 0.03, nz], RC.leafLit, 0.85, 0);
      }
      cx = nx; cy = ny; cz = nz;
    }
  };

  // لباد لبلاب على حيطة (مستوى عمودي)
  const ivy = (x, y, z, w, h, axis, c) => {
    const n = Math.max(5, Math.round(w * h * 3.2));
    for (let i = 0; i < n; i++) {
      const u = rand(-w / 2, w / 2), v = rand(-h / 2, h / 2);
      const s = rand(0.09, 0.26);
      const col = Math.random() < 0.5 ? (c || RC.moss) : RC.leafDark;
      const o = 0.03 + Math.random() * 0.03;
      if (axis === 'x') {          // الحيطة في اتجاه X (وشها في Z)
        mb.quad([x + u - s, y + v - s, z + o], [x + u + s, y + v - s, z + o],
          [x + u + s, y + v + s, z + o], [x + u - s, y + v + s, z + o], col, 0.75, 0);
        mb.quad([x + u - s, y + v + s, z + o], [x + u + s, y + v + s, z + o],
          [x + u + s, y + v - s, z + o], [x + u - s, y + v - s, z + o], col, 0.75, 0);
      } else {                      // الحيطة في اتجاه Z (وشها في X)
        mb.quad([x + o, y + v - s, z + u - s], [x + o, y + v - s, z + u + s],
          [x + o, y + v + s, z + u + s], [x + o, y + v + s, z + u - s], col, 0.75, 0);
        mb.quad([x + o, y + v + s, z + u - s], [x + o, y + v + s, z + u + s],
          [x + o, y + v - s, z + u + s], [x + o, y + v - s, z + u - s], col, 0.75, 0);
      }
    }
  };

  // شجرة صغيرة طلعت من الردم
  const tree = (x, z, h, lean) => {
    const lx = lean ? rand(-0.5, 0.5) : 0, lz = lean ? rand(-0.5, 0.5) : 0;
    const segs = 4;
    let cx = x, cz = z;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const y0 = h * t0, y1 = h * t1;
      const r0 = 0.14 * (1 - t0 * 0.65), r1 = 0.14 * (1 - t1 * 0.65);
      const x0 = x + lx * t0 * t0, z0 = z + lz * t0 * t0;
      const x1 = x + lx * t1 * t1, z1 = z + lz * t1 * t1;
      const c = i < 2 ? RC.barkDark : RC.bark;
      mb.cyl((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (r0 + r1) / 2, y1 - y0, 5, c, { ao: 0.85 });
      if (i === 2 || i === 3) {
        // فرع
        const a = rand(0, 6.28), bl = rand(0.7, 1.5);
        mb.box((x0 + x1) / 2 + Math.cos(a) * bl * 0.4, (y0 + y1) / 2 + 0.15,
          (z0 + z1) / 2 + Math.sin(a) * bl * 0.4, bl, 0.09, 0.09, RC.bark,
          { rotY: a, rotX: rand(-0.5, 0.5), ao: 0.8 });
      }
      cx = x1; cz = z1;
    }
    // تاج الشجرة: كتل ورق
    const cy = h * 0.95;
    const clumps = 5 + Math.round(h * 0.7);
    for (let i = 0; i < clumps; i++) {
      const a = Math.random() * 6.28, d = rand(0.1, h * 0.42);
      const bx = cx + Math.cos(a) * d, bz = cz + Math.sin(a) * d;
      const by = cy + rand(-0.45, 0.75);
      const s = rand(0.35, 0.85);
      const col = Math.random() < 0.5 ? RC.leafDark : RC.leafLit;
      for (let k = 0; k < 4; k++) {
        const aa = Math.random() * 3.14;
        mb.quad([bx - Math.cos(aa) * s, by - s * 0.5, bz - Math.sin(aa) * s],
          [bx + Math.cos(aa) * s, by - s * 0.5, bz + Math.sin(aa) * s],
          [bx + Math.cos(aa) * s * 0.8, by + s * 0.7, bz + Math.sin(aa) * s * 0.8],
          [bx - Math.cos(aa) * s * 0.8, by + s * 0.7, bz - Math.sin(aa) * s * 0.8], col, 0.9, 0);
        mb.quad([bx - Math.cos(aa) * s * 0.8, by + s * 0.7, bz - Math.sin(aa) * s * 0.8],
          [bx + Math.cos(aa) * s * 0.8, by + s * 0.7, bz + Math.sin(aa) * s * 0.8],
          [bx + Math.cos(aa) * s, by - s * 0.5, bz + Math.sin(aa) * s],
          [bx - Math.cos(aa) * s, by - s * 0.5, bz - Math.sin(aa) * s], col, 0.9, 0);
      }
    }
  };

  // شجيرة
  const bush = (x, z, s) => {
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * 6.28, d = rand(0, s);
      const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, by = rand(0.12, s * 0.9);
      const r = rand(0.14, 0.36) * s;
      const col = Math.random() < 0.6 ? RC.leafDark : RC.grass;
      for (let k = 0; k < 3; k++) {
        const aa = Math.random() * 3.14;
        mb.quad([bx - Math.cos(aa) * r, by - r * 0.6, bz - Math.sin(aa) * r],
          [bx + Math.cos(aa) * r, by - r * 0.6, bz + Math.sin(aa) * r],
          [bx + Math.cos(aa) * r, by + r * 0.9, bz + Math.sin(aa) * r],
          [bx - Math.cos(aa) * r, by + r * 0.9, bz - Math.sin(aa) * r], col, 0.9, 0);
        mb.quad([bx - Math.cos(aa) * r, by + r * 0.9, bz - Math.sin(aa) * r],
          [bx + Math.cos(aa) * r, by + r * 0.9, bz + Math.sin(aa) * r],
          [bx + Math.cos(aa) * r, by - r * 0.6, bz + Math.sin(aa) * r],
          [bx - Math.cos(aa) * r, by - r * 0.6, bz - Math.sin(aa) * r], col, 0.9, 0);
      }
    }
  };

  return { blade, tuft, grassPatch, vine, ivy, tree, bush };
};

// ---------------------------------------------------------------------
//  أدوات الدمار: ردم، زجاج، شقوق، حفر، مية، بلاط مقلوع، حديد
// ---------------------------------------------------------------------
WORLD.ruinDebris = function (mb, solid, deco, colliders) {
  // كتلة ردم (بأحجام وألوان مختلفة + حديد بايز)
  const rubble = (x, z, s, hgt, collide) => {
    const n = Math.round(6 + s * s * 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * s;
      const c = Math.random() < 0.45 ? RC.concreteD : (Math.random() < 0.5 ? RC.brickD : RC.concrete);
      const sx = rand(0.18, 0.75) * (0.6 + s * 0.35);
      const sy = rand(0.10, 0.34) * (0.6 + s * 0.3);
      const sz = rand(0.18, 0.75) * (0.6 + s * 0.35);
      deco(x + Math.cos(a) * d, sy / 2 + Math.random() * hgt * (1 - d / (s + 0.1)),
        z + Math.sin(a) * d, sx, sy, sz, c,
        { rotY: rand(0, 3.14), rotX: rand(-0.28, 0.28), rotZ: rand(-0.2, 0.2), ao: 0.62 });
    }
    // حديد بايز طالع من الردم
    for (let i = 0; i < Math.round(1 + s); i++) {
      const a = Math.random() * 6.28, d = Math.random() * s * 0.7;
      const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
      const h = rand(0.5, 1.5), tilt = rand(-0.45, 0.45);
      deco(rx, h / 2, rz, 0.05, h, 0.05, RC.rust, { rotX: tilt, rotY: rand(0, 3), ao: 0.85 });
    }
    // تراب ناعم تحت الردم
    deco(x, 0.015, z, s * 2.1, 0.02, s * 2.1, RC.ash, { rotY: rand(0, 3), ao: 0.9 });
    if (collide !== false) {
      colliders.push({ x0: x - s * 0.72, x1: x + s * 0.72, y0: 0, y1: Math.min(0.9, hgt + 0.25), z0: z - s * 0.72, z1: z + s * 0.72 });
    }
  };

  mb.mat = 1;
  // زجاج مكسور على الأرض
  const glass = (x, z, r, n) => {
    for (let i = 0; i < (n || 18); i++) {
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r;
      const s = rand(0.03, 0.14);
      const c = Math.random() < 0.6 ? RC.glass : RC.glassD;
      deco(x + Math.cos(a) * d, 0.012, z + Math.sin(a) * d, s, 0.008, s * rand(0.6, 1.4), c,
        { rotY: rand(0, 3.14), emi: 0.10, ao: 1 });
    }
  };

  // شق في الأسفلت
  const crack = (x, z, len, dir) => {
    let cx = x, cz = z, a = dir;
    const steps = Math.max(3, Math.round(len / 0.6));
    for (let i = 0; i < steps; i++) {
      a += rand(-0.45, 0.45);
      const sl = len / steps;
      const nx = cx + Math.cos(a) * sl, nz = cz + Math.sin(a) * sl;
      const w = rand(0.045, 0.11);
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      // شق داكن على الأرض
      deco((cx + nx) / 2, 0.008, (cz + nz) / 2, sl * 1.02, 0.012, w * 2,
        [0.055, 0.055, 0.060], { rotY: -a, ao: 1 });
      if (Math.random() < 0.4) {   // عشب طالع من الشق
        tuftGlobal(nx, nz, rand(0.18, 0.4));
      }
      cx = nx; cz = nz;
      void px; void pz;
    }
  };

  // حفرة في الطريق
  const pothole = (x, z, r) => {
    // الحواف المكسورة
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28 + rand(-0.2, 0.2);
      deco(x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r,
        rand(0.15, 0.45), 0.035, rand(0.15, 0.45), RC.concreteD,
        { rotY: a, rotX: rand(-0.15, 0.15), ao: 0.8 });
    }
    // قلب الحفرة
    deco(x, -0.055, z, r * 1.55, 0.06, r * 1.55, [0.075, 0.072, 0.068], { rotY: rand(0, 3), ao: 0.35 });
  };

  // بلاط رصيف مقلوع (بيتخرم شكل الرصيف)
  const tornSlab = (x, z, w, d, rotY) => {
    deco(x, 0.035, z, w, 0.07, d, [0.10, 0.10, 0.10], { rotY, ao: 0.45 });
    for (let i = 0; i < 3; i++) {
      deco(x + rand(-w / 2, w / 2), 0.09, z + rand(-d / 2, d / 2),
        rand(0.2, 0.5), 0.12, rand(0.2, 0.5), RC.concrete,
        { rotY: rand(0, 3), rotX: rand(-0.3, 0.3), ao: 0.85 });
    }
  };

  // لوح أسفلت مايل (أرض مش مستوية)
  const bump = (x, z, w, d, hgt) => {
    deco(x, hgt / 2, z, w, hgt, d, [0.255, 0.265, 0.285],
      { rotY: rand(0, 3.14), rotX: rand(-0.06, 0.06), rotZ: rand(-0.06, 0.06), ao: 0.95 });
  };

  // بلاط حيطة متقشر + بلاكين
  const chips = (x, y, z, w, h, axis, n) => {
    for (let i = 0; i < (n || 8); i++) {
      const u = rand(-w / 2, w / 2), v = rand(-h / 2, h / 2);
      const s = rand(0.12, 0.5);
      const c = Math.random() < 0.5 ? RC.plasterD : RC.brick;
      const o = 0.015 + Math.random() * 0.02;
      if (axis === 'x') {
        deco(x + u, y + v, z + o, s, s * rand(0.5, 1.1), 0.02, c, { ao: 0.9 });
      } else {
        deco(x + o, y + v, z + u, 0.02, s * rand(0.5, 1.1), s, c, { ao: 0.9 });
      }
    }
  };

  // حيطة بقت مكسّرة من فوق (سنون)
  const brokenTop = (x0, z0, x1, z1, y, th) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const n = Math.max(2, Math.round(len / 0.85));
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.32) continue;
      const t = (i + 0.5) / n;
      const px = x0 + ux * len * t, pz = z0 + uz * len * t;
      const h = rand(0.10, 0.75);
      const sx = Math.abs(ux) * (len / n) + Math.abs(uz) * th;
      const sz = Math.abs(uz) * (len / n) + Math.abs(ux) * th;
      deco(px, y + h / 2, pz, sx * 0.95, h, sz * 0.95,
        Math.random() < 0.5 ? RC.brickD : RC.concreteD,
        { rotY: rand(-0.12, 0.12), rotZ: rand(-0.12, 0.12), ao: 0.8 });
    }
  };

  return { rubble, glass, crack, pothole, tornSlab, bump, chips, brokenTop };
};

// ---------------------------------------------------------------------
//  العربيات: محروقة، مصدّية، مقلوبة، وأتوبيس متحطم
// ---------------------------------------------------------------------
WORLD.ruinVehicles = function (mb, solid, deco, colliders, lights) {
  // هيكل عربية: بيرسم عربية كاملة بدوران Y وأي ميل (rotZ)
  // kind: 'burnt' | 'rust' | 'tipped'
  const carWreck = (x, z, rotY, kind, scale) => {
    const S = scale || 1;
    const tip = kind === 'tipped' ? 1.45 : 0;
    const burnt = kind === 'burnt';
    const bodyC = burnt ? RC.burnt : (kind === 'rust' ? RC.rust2 : [0.20, 0.23, 0.26]);
    const darkC = burnt ? RC.burnt2 : RC.rustDeep;
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const cz2 = Math.cos(tip), sz2 = Math.sin(tip);
    // نقطة محلية -> عالمية (دوران Z ثم Y) مع رفع العربية لو مقلوبة
    const lift = tip ? 0.62 * S : 0;
    const T = (lx, ly, lz) => {
      const rx = lx * cz2 - ly * sz2, ry = lx * sz2 + ly * cz2;
      return [x + rx * cy + lz * sy, ry + 0.06 + lift, z - rx * sy + lz * cy];
    };
    const P = (lx, ly, lz, sx, sy2, sz, c, o) => {
      const p = T(lx, ly, lz);
      deco(p[0], p[1], p[2], sx * S, sy2 * S, sz * S, c,
        Object.assign({ rotY, rotZ: tip, ao: 0.88 }, o || {}));
    };
    // الشاسيه + الكبوت + الشنطة
    P(0, 0.34, 0, 1.78, 0.52, 4.05, bodyC, {});
    P(0, 0.66, 1.35, 1.66, 0.24, 1.35, bodyC, { top: burnt ? RC.burnt : RC.ash });
    P(0, 0.62, -1.5, 1.60, 0.30, 1.05, bodyC, {});
    // الكابينة (مسقوطة لو محروقة)
    if (burnt) {
      P(0, 0.72, -0.1, 1.52, 0.34, 1.9, RC.burnt2, { rotX: 0.06 });
    } else {
      P(0, 0.86, -0.1, 1.50, 0.62, 1.9, bodyC, { top: RC.ash });
      // إزاز داكن
      P(0, 0.92, 0.86, 1.32, 0.42, 0.06, RC.glassD, { emi: 0.05 });
      P(0, 0.92, -1.06, 1.30, 0.40, 0.06, RC.glassD, { emi: 0.05 });
      P(0.76, 0.92, -0.1, 0.05, 0.38, 1.7, RC.glassD, { emi: 0.05 });
      P(-0.76, 0.92, -0.1, 0.05, 0.38, 1.7, RC.glassD, { emi: 0.05 });
    }
    // عجل: 3 موجودين وواحد مفقود لو مصدّية
    const wheels = [[-0.86, 0.33, 1.28], [0.86, 0.33, 1.28], [-0.86, 0.33, -1.32], [0.86, 0.33, -1.32]];
    wheels.forEach((w, i) => {
      if (kind === 'rust' && i === 3) return;   // عجلة مفقودة
      P(w[0], w[1], w[2], 0.22, 0.66, 0.66, RC.tyre, {});
      P(w[0], w[1], w[2], 0.26, 0.34, 0.34, burnt ? RC.burnt2 : RC.metalD || RC.ash, {});
    });
    // صدأ/بقع
    if (!burnt) {
      for (let i = 0; i < 7; i++) {
        P(rand(-0.85, 0.85), rand(0.2, 0.75), rand(-1.9, 1.9),
          rand(0.12, 0.4), rand(0.06, 0.22), rand(0.12, 0.4), RC.rust, { ao: 0.95 });
      }
    }
    // باب مفتوح/متشال
    if (kind !== 'burnt') {
      const side = Math.random() < 0.5 ? 1 : -1;
      const p = T(side * 0.95, 0.55, 0.15);
      deco(p[0], p[1], p[2], 0.06 * S, 0.85 * S, 1.25 * S, bodyC,
        { rotY: rotY + side * 0.9, rotZ: tip, ao: 0.85 });
    }
    // كولّر مكسور + إطار متدلي
    P(0, 0.40, 2.02, 1.5, 0.28, 0.12, RC.metalD || RC.ash, { rotZ: tip + rand(-0.3, 0.3) });
    // تصادم للعربية
    const halfX = tip ? 1.15 * S : 1.0 * S, halfZ = tip ? 2.1 * S : 2.2 * S;
    colliders.push({
      x0: x - halfX, x1: x + halfX, y0: 0, y1: 1.25 * S,
      z0: z - halfZ, z1: z + halfZ
    });
    // نار خفيفة جوه المحروقة
    if (burnt && Math.random() < 0.6) {
      lights.push({ pos: [x, 0.9, z], col: [1.0, 0.42, 0.10], radius: 9, power: 1.5, flicker: true });
      deco(x, 0.05, z, 1.6, 0.06, 3.2, [0.05, 0.045, 0.04], { rotY, ao: 0.6 });
    }
    return { x, z };
  };

  // أتوبيس مدني محطم واقع في نص الشارع
  const bus = (x, z, rotY, tilt) => {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const P = (lx, ly, lz, sx, sy2, sz, c, o) => {
      deco(x + lx * cy + lz * sy, ly, z - lx * sy + lz * cy, sx, sy2, sz, c,
        Object.assign({ rotY, rotZ: tilt || 0, ao: 0.85 }, o || {}));
    };
    // الجسم
    P(0, 1.35, 0, 2.5, 2.3, 10.5, [0.165, 0.175, 0.170], {});
    P(0, 2.52, 0, 2.42, 0.18, 10.4, [0.195, 0.195, 0.185], {});         // سقف باهت
    // شريط الشبابيك (مكسور ومتقطع)
    for (let i = 0; i < 9; i++) {
      const lz = -4.4 + i * 1.1;
      if (Math.random() < 0.25) continue;                 // شباك متشال
      P(1.26, 1.95, lz, 0.06, 0.72, 0.95, [0.075, 0.095, 0.105], { emi: 0.03 });
      P(-1.26, 1.95, lz, 0.06, 0.72, 0.95, [0.075, 0.095, 0.105], { emi: 0.03 });
    }
    // شباك السواق المتشقق
    P(0, 1.95, 5.26, 2.2, 0.8, 0.06, [0.11, 0.14, 0.16], { emi: 0.05, ao: 1 });
    // كاوتش
    for (const lz of [3.4, -3.2]) {
      for (const lx of [1.2, -1.2]) {
        P(lx, 0.5, lz, 0.26, 0.9, 0.9, RC.tyre, {});
      }
    }
    // كراسي جوه باينة من الباب المخلوع
    for (let i = 0; i < 6; i++) {
      P(rand(-1.0, 1.0), 0.95, rand(-3.6, 3.6), 0.6, 0.75, 0.6, RC.clothD, { rotY: rand(-0.2, 0.2) });
    }
    // رفارف وصدأ
    for (let i = 0; i < 12; i++) {
      P(rand(-1.2, 1.2), rand(0.5, 2.2), rand(-5, 5), rand(0.2, 0.8), rand(0.15, 0.5), rand(0.2, 0.9),
        RC.rust, { ao: 0.95 });
    }
    // كولّر متدلي
    P(0, 0.45, 5.4, 2.0, 0.5, 0.18, RC.metalD || RC.ash, { rotX: 0.25 });
    colliders.push({ x0: x - 1.6, x1: x + 1.6, y0: 0, y1: 2.6, z0: z - 5.5, z1: z + 5.5 });
  };

  // شاحنة نقل مقلوبة على جنبها
  const truck = (x, z, rotY) => {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const P = (lx, ly, lz, sx, sy2, sz, c, o) => {
      deco(x + lx * cy + lz * sy, ly, z - lx * sy + lz * cy, sx, sy2, sz, c,
        Object.assign({ rotY, rotZ: 1.35, ao: 0.85 }, o || {}));
    };
    P(0, 1.6, -1.6, 2.3, 2.2, 5.4, [0.26, 0.27, 0.28], {});     // الصندوق
    P(0, 1.5, 2.6, 2.2, 1.9, 1.9, [0.22, 0.24, 0.27], {});      // الكابينة
    P(0, 2.3, 2.6, 1.9, 0.7, 0.06, RC.glassD, { emi: 0.05 });
    for (const lz of [-3.4, -1.2, 3.0]) {
      for (const lx of [1.05, -1.05]) P(lx, 0.55, lz, 0.28, 0.95, 0.95, RC.tyre, {});
    }
    for (let i = 0; i < 10; i++) {
      P(rand(-1.1, 1.1), rand(0.6, 2.4), rand(-4, 3.4), rand(0.2, 0.7), rand(0.2, 0.6), rand(0.2, 0.8),
        RC.rust2, { ao: 0.95 });
    }
    colliders.push({ x0: x - 2.0, x1: x + 2.0, y0: 0, y1: 2.4, z0: z - 4.4, z1: z + 4.4 });
  };

  return { carWreck, bus, truck };
};

// ---------------------------------------------------------------------
//  مرحلة التركيب: بنحط كل حاجة في الخريطة
//  ctx = { mb, fb, solid, deco, colliders, lights, H }
// ---------------------------------------------------------------------
WORLD.ruinPass = function (ctx) {
  const mb = ctx.mb, fb = ctx.fb, solid = ctx.solid, deco = ctx.deco;
  const colliders = ctx.colliders, lights = ctx.lights;

  mb.mat = 1;   // افتراضي: خرسانة
  const h = WORLD.ruinHelpers(mb);
  const deb = WORLD.ruinDebris(mb, solid, deco, colliders);
  const veh = WORLD.ruinVehicles(mb, solid, deco, colliders, lights);
  tuftGlobal = h.tuft;

  // ==================================================================
  //  1) الأرض: شقوق، حفر، أسفلت مقلوع، مية راكدة
  // ==================================================================
  mb.mat = 4;   // أسفلت
  // شقوق في الشارع الرئيسي والشارع العرضي
  const cracks = [
    [-3.2, -30, 9, 0.5], [2.6, -24, 7, 1.9], [0.4, -18, 6, 0.2],
    [-4.6, -12, 8, 2.4], [3.4, -7, 7, 0.9], [-2.0, -1, 6, 1.6],
    [1.2, 6, 9, 0.3], [-3.8, 13, 7, 2.1], [2.8, 19, 8, 1.1],
    [-1.4, 26, 6, 0.7],
    [-18, -10, 10, 0.1], [-26, -8, 8, 1.4], [14, -12, 9, 0.2], [24, -9, 7, 2.0]
  ];
  for (const c of cracks) deb.crack(c[0], c[1], c[2], c[3]);

  // حفر
  deb.pothole(-2.6, 4.5, 0.85);
  deb.pothole(3.1, -13.5, 1.05);
  deb.pothole(-4.4, 17.5, 0.7);
  deb.pothole(18, -8, 0.95);
  deb.pothole(0.8, -27, 0.8);

  // أسفلت مش مستوي (بلوكات مايلة)
  for (let i = 0; i < 16; i++) {
    const onMain = Math.random() < 0.6;
    const x = onMain ? rand(-5.6, 5.6) : rand(-30, 30);
    const z = onMain ? rand(-33, 33) : rand(-15, -5);
    deb.bump(x, z, rand(0.8, 2.2), rand(0.8, 2.0), rand(0.02, 0.06));
  }

  // رصيف مقلوع (فتحات في البلاط)
  const slabs = [
    [-7.1, -26], [-6.9, -18], [7.2, -21], [6.8, -9], [-7.0, -3],
    [7.1, 4], [-7.2, 10], [6.9, 17], [-7.0, 24], [7.2, 29]
  ];
  for (const s of slabs) deb.tornSlab(s[0], s[1], rand(1.2, 2.0), rand(1.0, 1.8), rand(0, 3.14));

  // مية راكدة (بتحسب على الأرض العاكسة عشان تعكس)
  const puddle = (x, z, rx, rz, rotY) => {
    fb.quad([x - rx, 0.006, z - rz], [x - rx, 0.006, z + rz],
      [x + rx, 0.006, z + rz], [x + rx, 0.006, z - rz], RC.water, 1, 0);
    // حافة طينية
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * 6.28;
      deco(x + Math.cos(a) * rx * rand(0.9, 1.15), 0.012, z + Math.sin(a) * rz * rand(0.9, 1.15),
        rand(0.25, 0.6), 0.014, rand(0.2, 0.5), [0.20, 0.19, 0.17], { rotY: rand(0, 3), ao: 0.95 });
    }
    void rotY;
  };
  puddle(-1.2, 10.5, 1.6, 2.6, 0);
  puddle(2.4, -16.5, 1.9, 1.5, 0);
  puddle(-3.6, -6.5, 1.3, 1.9, 0);
  puddle(4.6, 21, 1.5, 1.3, 0);
  puddle(-1.8, -25.5, 2.2, 1.6, 0);
  puddle(-20, -9.5, 2.6, 1.8, 0);
  puddle(16, -10.5, 2.0, 1.6, 0);
  puddle(11, 26, 2.2, 1.7, 0);

  mb.mat = 1;
  // ==================================================================
  //  2) المباني: حيطان مكسّرة، أسقف واقعة، أدوار باينة
  // ==================================================================
  // كسر فوق حياط المباني (سنون)
  const NW = { x0: -32, z0: -33, x1: -8, z1: -17, h: 3.6 };
  const NE = { x0: 8, z0: -33, x1: 32, z1: -17, h: 5.4 };
  const SW = { x0: -32, z0: -4, x1: -8, z1: 16, h: 3.4 };
  const SE = { x0: 8, z0: -4, x1: 32, z1: 16, h: 3.4 };

  for (const B of [NW, SW, SE]) {
    deb.brokenTop(B.x0, B.z0, B.x1, B.z0, B.h, 0.4);
    deb.brokenTop(B.x0, B.z1, B.x1, B.z1, B.h, 0.4);
  }
  deb.brokenTop(NE.x0, NE.z0, NE.x1, NE.z0, NE.h, 0.45);

  // تقشير الدهان وبقع الطوب على وشوش الشارع
  const faces = [
    ['z', -8.0, -30, 0, 3.6, 12], ['z', -8.0, -22, 0, 3.6, 10],   // NW شرق
    ['z', -8.0, 4, 0, 3.4, 12], ['z', -8.0, 12, 0, 3.4, 8],       // SW شرق
    ['z', 8.0, -30, 0, 5.4, 10], ['z', 8.0, -22, 0, 5.4, 12],     // NE غرب
    ['z', 8.0, 0, 0, 3.4, 10], ['z', 8.0, 10, 0, 3.4, 10]         // SE غرب
  ];
  for (const f of faces) deb.chips(f[1], f[3] + f[4] / 2, f[2], f[4], f[5], f[0], 14);

  // فتحة سقف في بيت الجنوب الشرقي + دور باين
  // (السقف الأصلي بيتشال من map.js وبيتحط هنا شرايح)
  const roofY = 3.55;
  // شرايح السقف المتبقية حوالين فتحة في النص
  solid(14.5, roofY, 6, 13, 0.3, 20, RC.concreteD, { ao: 0.8 });
  solid(25.5, roofY, 6, 13, 0.3, 20, RC.concreteD, { ao: 0.8 });
  solid(20, roofY, 0.5, 9, 0.3, 9, RC.concreteD, { ao: 0.8 });
  solid(20, roofY, 13, 9, 0.3, 6, RC.concreteD, { ao: 0.8 });
  // بلاطة واقعة جوه البيت مايلة
  solid(20.5, 0.85, 8.5, 4.6, 0.26, 3.8, RC.concrete, { rotX: 0.62, rotY: 0.28, ao: 0.7 });
  // حديد بايز من البلاطة
  for (let i = 0; i < 8; i++) {
    deco(20 + rand(-3.5, 3.5), rand(0.6, 1.9), 8 + rand(-2.8, 2.8), 0.05, rand(0.4, 1.2), 0.05,
      RC.rust, { rotX: rand(-0.6, 0.6), rotY: rand(0, 3), ao: 0.9 });
  }
  // حواف الفتحة مكسّرة
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    deb.rubble(20 + Math.cos(t * 6.28) * 4.6, 8 + Math.sin(t * 6.28) * 5.2, rand(0.35, 0.7), 0.35, false);
  }
  // دور تاني متبقي: جزء من حيطة داخلية فوق
  deb.brokenTop(14, -3.8, 26, -3.8, roofY + 0.15, 0.3);
  h.ivy(14.2, 2.4, -3.6, 5, 2.2, 'x', RC.moss);

  // مستودع الشمال الشرقي: ميزانين واقع
  solid(24, 2.2, -26, 6, 0.25, 5, RC.metalD, { rotX: -0.5, rotY: 0.15, ao: 0.7 });
  for (let i = 0; i < 6; i++) {
    deco(21 + rand(0, 6), rand(0.3, 1.6), -26 + rand(-2.5, 2.5), 0.1, rand(0.5, 1.6), 0.1, RC.metalD,
      { rotX: rand(-0.8, 0.8), rotY: rand(0, 3), ao: 0.8 });
  }

  // بيت الشمال الغربي: حيطة جنوبية مهدومة → ردم كبير تحت الفتحة
  deb.rubble(-12, -17.5, 2.6, 1.0, true);
  deb.rubble(-16, -18.2, 1.8, 0.8, true);
  // حيطة داخلية واقعة
  solid(-24, 0.35, -25, 7.5, 0.7, 0.35, RC.brickD, { rotY: 0.22, rotX: 0.06, ao: 0.8 });

  // ==================================================================
  //  3) عربيات وأتوبيس
  // ==================================================================
  mb.mat = 5;   // معدن
  veh.bus(0.6, -22, 0.28, 0.02);
  veh.truck(17, -10.5, 1.15);
  veh.carWreck(3.7, -6.5, 0.62, 'tipped');
  veh.carWreck(-4.1, -28.5, -0.18, 'rust');
  veh.carWreck(4.6, 18.5, 0.08, 'burnt');
  veh.carWreck(-2.4, 30.5, 1.42, 'rust');
  mb.mat = 7;   // تراب للردم

  // ==================================================================
  //  4) ردم وزجاج وحتت
  // ==================================================================
  const piles = [
    [-6.6, -16.5, 1.4], [6.4, -13, 1.1], [-7.0, -8.5, 0.9], [6.8, 2.5, 1.0],
    [-6.4, 7.5, 1.2], [7.0, 13.5, 1.3], [-6.8, 21, 1.0], [6.6, 27, 1.2],
    [-12, 27, 1.6], [12, 27.5, 1.4], [-2, 32, 1.1], [2, -32, 1.0],
    [-30, -14, 1.8], [30, -14, 1.7], [-30, 13, 1.5], [30, 13, 1.6]
  ];
  for (const p of piles) deb.rubble(p[0], p[1], p[2], 0.55, true);

  // زجاج مكسور
  deb.glass(-6.9, 6.5, 1.6, 26);
  deb.glass(6.9, 2.2, 1.4, 20);
  deb.glass(1.2, -21.5, 2.4, 30);
  deb.glass(-8.6, -19, 1.2, 14);
  deb.glass(8.6, -14, 1.1, 12);
  deb.glass(-3.9, -28.5, 1.3, 16);
  deb.glass(12.5, 26.5, 1.2, 14);

  // ==================================================================
  //  5) نباتات: كل حاجة بترجع للطبيعة
  // ==================================================================
  mb.mat = 0;   // نباتات: لون فيرتكس بس
  // عشب على الأرصفة والشقوق (على طول الشارع)
  for (let z = -33; z < 33; z += 1.4) {
    if (Math.random() < 0.72) h.grassPatch(-7.0 + rand(-0.7, 0.7), z + rand(-0.6, 0.6), rand(0.35, 1.0), 7);
    if (Math.random() < 0.72) h.grassPatch(7.0 + rand(-0.7, 0.7), z + rand(-0.6, 0.6), rand(0.35, 1.0), 7);
    if (Math.random() < 0.30) h.tuft(rand(-5.5, 5.5), z + rand(-0.6, 0.6), rand(0.2, 0.45));
  }
  // عشب في الشارع العرضي
  for (let x = -33; x < 33; x += 1.8) {
    if (Math.random() < 0.55) h.grassPatch(x + rand(-0.8, 0.8), -10 + rand(-4, 4), rand(0.4, 1.1), 6);
  }
  // الساحة
  h.grassPatch(-10, 24, 3.2, 6);
  h.grassPatch(12, 22, 2.8, 6);
  h.grassPatch(-24, 22, 3.4, 5);
  h.grassPatch(24, 24, 3.0, 5);
  h.grassPatch(0, 29, 2.6, 5);
  // شريط عشب كثيف على طول الأرصفة (الحتة اللي بتبان من بعيد)
  for (let z = -33; z < 33; z += 0.55) {
    const w1 = 0.55 + Math.random() * 0.55, w2 = 0.55 + Math.random() * 0.55;
    h.grassPatch(-6.5 + rand(-0.35, 0.35), z, w1, 26);
    h.grassPatch(6.5 + rand(-0.35, 0.35), z, w2, 26);
  }
  // عشب على حواف الشارع نفسه (بين الأسفلت والرصيف)
  for (let z = -32; z < 32; z += 1.1) {
    if (Math.random() < 0.8) h.grassPatch(rand(-5.9, -5.2), z, rand(0.3, 0.6), 16);
    if (Math.random() < 0.8) h.grassPatch(rand(5.2, 5.9), z, rand(0.3, 0.6), 16);
  }
  // جوه المباني
  h.grassPatch(-14, -26, 2.4, 5);
  h.grassPatch(-26, -22, 2.0, 4);
  h.grassPatch(-14, 8, 2.2, 4);
  h.grassPatch(18, 6, 2.6, 5);
  h.grassPatch(26, -22, 2.2, 4);
  h.grassPatch(12, -26, 1.8, 4);

  // لبلاب على وشوش المباني (ناحية الشارع)
  for (let z = -32; z < 32; z += 3.4) {
    if (Math.random() < 0.75) h.ivy(-7.98, rand(0.6, 2.6), z, rand(1.6, 3.2), rand(1.2, 2.4), 'z', RC.moss);
    if (Math.random() < 0.75) h.ivy(7.98, rand(0.6, 2.6), z, rand(1.6, 3.2), rand(1.2, 2.4), 'z', RC.moss);
  }
  // بقع أوساخ وشقوق طولية على وشوش المباني (بتبان من بعيد)
  for (let i = 0; i < 90; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const z = rand(-33, 33), y = rand(0.4, 4.2);
    const w = rand(0.10, 0.45), hh = rand(0.5, 2.2);
    deco(side * 7.97, y, z, 0.02, hh, w, [0.16, 0.155, 0.145], { ao: 0.9 });
  }
  // لبلاب على حافة السطح (سيلويت أخضر فوق الحيطة)
  for (let z = -33; z < 33; z += 0.9) {
    if (Math.random() < 0.55) {
      const side = Math.random() < 0.5 ? -1 : 1;
      h.ivy(side * 7.99, 3.35 + rand(-0.2, 0.2), z, rand(0.8, 1.6), rand(0.5, 1.1), 'z', RC.leafDark);
    }
  }
  // شجر متدلي من فوق الحيطان والسقوف
  for (let i = 0; i < 26; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    h.vine(side * rand(7.9, 8.05), rand(2.4, 4.6), rand(-32, 32), rand(0.8, 2.4), side * 0.2, 0);
  }
  for (let i = 0; i < 10; i++) {
    h.vine(rand(-30, 30), rand(2.6, 5.2), Math.random() < 0.5 ? -16.9 : -17.1, rand(0.6, 1.8), 0, 0.15);
  }

  // شجر طالع من الردم
  h.tree(-11.5, 20.5, 3.4, true);
  h.tree(11.8, 23.5, 3.0, true);
  h.tree(-25, 23, 3.8, true);
  h.tree(24.5, 25, 3.2, true);
  h.tree(-15, -27.5, 3.6, true);
  h.tree(26, -24, 4.2, true);
  h.tree(10.2, 14.5, 2.8, true);
  h.tree(-9.6, 9.5, 3.0, true);
  for (const t of [[-11.5, 20.5], [11.8, 23.5], [-25, 23], [24.5, 25], [-15, -27.5], [26, -24], [10.2, 14.5], [-9.6, 9.5]]) {
    colliders.push({ x0: t[0] - 0.25, x1: t[0] + 0.25, y0: 0, y1: 2.4, z0: t[1] - 0.25, z1: t[1] + 0.25 });
  }

  // كتل أسفلت وطوب مكسور على الطريق
  for (let i = 0; i < 70; i++) {
    const onMain = Math.random() < 0.65;
    const x = onMain ? rand(-5.6, 5.6) : rand(-28, 28);
    const z = onMain ? rand(-33, 33) : rand(-15, -5);
    const s2 = rand(0.12, 0.42);
    deco(x, 0.03, z, s2 * rand(1, 2), rand(0.03, 0.09), s2, 
      Math.random() < 0.5 ? [0.135, 0.135, 0.140] : RC.concreteD,
      { rotY: rand(0, 3), rotX: rand(-0.2, 0.2), ao: 0.9 });
  }

  mb.mat = 6;   // خشب/قماش
  // ==================================================================
  //  6) آثار ناس: شيلتر، شنطة جثة، حاجات، دكان منهوب، نار
  // ==================================================================
  const pep = WORLD.ruinPeople(mb, solid, deco, colliders, lights);
  pep.shelter(-16, 23.5, 0.25);
  pep.campfire(-11.5, 27.5);
  pep.bodyBag(-4.9, -24.5, 0.35);
  pep.bodyBag(2.1, -17.5, 1.25);
  pep.belongings(-15.5, 21.5, 2.6, 12);
  pep.belongings(-4.2, -22.5, 2.0, 9);
  pep.belongings(3.2, 12.5, 1.8, 7);
  pep.lootedShop(-31.5, -3.5, -21, 15.5);
  pep.warningSign(-5.4, 29.6, 0.1);
  pep.warningSign(11.2, -6.4, 1.4);

  // ==================================================================
  //  7) تفاصيل الواجهات: مواسير، تكييفات، عدادات، مظلات، كابلات، بلكونات
  // ==================================================================
  const fc = WORLD.ruinFacade(mb, solid, deco, colliders, lights);
  mb.mat = 0;
  // الجنب الغربي (x=-8، الوش بيبص +x)
  {
    const x = -8, dir = 1;
    fc.downpipe(x, -30.5, 3.5, dir);
    fc.downpipe(x, 12.5, 3.3, dir);
    fc.acBox(x, 2.55, -26.5, dir);
    fc.acBox(x, 2.45, 1.2, dir);
    fc.acBox(x, 2.50, 9.6, dir);
    fc.meterBox(x, 1.55, -19.5, dir);
    fc.meterBox(x, 1.60, 6.8, dir);
    fc.dish(x, 3.15, -21.5, dir);
    fc.balcony(x, 2.30, 13.8, dir, 2.0);
    fc.patch(x, 1.6, -28.0, dir, 2.2, 1.4, [0.40, 0.37, 0.33]);
    fc.patch(x, 2.2, -12.5, dir, 1.8, 1.2, [0.34, 0.31, 0.28]);
    fc.patch(x, 1.2, 4.0, dir, 2.6, 1.6, [0.30, 0.33, 0.30]);
    fc.awning(x, 3.6, dir, 2.6, false);
    fc.awning(x, 11.5, dir, 2.2, true);
  }
  // الجنب الشرقي (x=8، الوش بيبص -x)
  {
    const x = 8, dir = -1;
    fc.downpipe(x, -31.0, 5.2, dir);
    fc.downpipe(x, -18.5, 5.0, dir);
    fc.downpipe(x, 14.5, 3.3, dir);
    fc.acBox(x, 3.10, -25.0, dir);
    fc.acBox(x, 3.05, -20.0, dir);
    fc.acBox(x, 2.45, 2.5, dir);
    fc.acBox(x, 2.50, 10.0, dir);
    fc.meterBox(x, 1.60, -27.5, dir);
    fc.meterBox(x, 1.65, 6.0, dir);
    fc.dish(x, 3.35, -22.5, dir);
    fc.dish(x, 2.95, 12.0, dir);
    fc.balcony(x, 2.35, -28.5, dir, 2.2);
    fc.patch(x, 1.8, -24.0, dir, 2.4, 1.5, [0.34, 0.32, 0.29]);
    fc.patch(x, 2.0, 4.5, dir, 2.0, 1.3, [0.33, 0.30, 0.27]);
    fc.patch(x, 1.4, 9.5, dir, 1.6, 1.1, [0.30, 0.28, 0.25]);
    fc.awning(x, 0.5, dir, 2.4, true);
    fc.awning(x, 8.0, dir, 2.0, false);
  }
  // كابلات متدلية بين الجنبين
  fc.cable(-8, 3.35, -26, 8, 3.10, -24, 0.55);
  fc.cable(-8, 3.25, -12, 8, 3.05, -10, 0.65);
  fc.cable(-8, 3.30, 4, 8, 3.15, 6, 0.60);
  fc.cable(-8, 3.20, 14, 8, 3.05, 12, 0.50);

  // ==================================================================
  //  8) إضاءة داخلية: لمبة بترعش في الدكان + ضوء من فتحة السقف
  // ==================================================================
  mb.mat = 0;
  // لمبة معلقة في الدكان المنهوب
  deco(-14.5, 2.85, 8, 0.03, 0.7, 0.03, [0.10, 0.10, 0.10], { ao: 1 });
  deco(-14.5, 2.45, 8, 0.14, 0.18, 0.14, [0.85, 0.80, 0.60], { emi: 1.6, ao: 1 });
  lights.push({ pos: [-14.5, 2.4, 8], col: [1.0, 0.86, 0.60], radius: 9, power: 2.2, flicker: true });
  // ضوء نازل من فتحة سقف البيت
  deco(20, 2.9, 8, 1.2, 0.02, 1.2, [0.55, 0.62, 0.75], { emi: 0.55, ao: 1 });
  lights.push({ pos: [20, 3.0, 8], col: [0.62, 0.70, 0.85], radius: 11, power: 1.5, flicker: false });
  // لمبة في المستودع
  deco(20, 4.3, -24, 0.14, 0.18, 0.14, [0.85, 0.80, 0.60], { emi: 1.4, ao: 1 });
  lights.push({ pos: [20, 4.2, -24], col: [1.0, 0.84, 0.58], radius: 12, power: 2.0, flicker: true });

  // شجيرات
  const bushes = [
    [-6.9, -14], [6.9, -19], [-6.8, 0.5], [6.7, 9], [-7.1, 16], [7.1, 24],
    [-13, 28], [13, 30], [-28, 20], [28, 20], [-10, -20], [20, -20],
    [-20, -12], [22, -12], [-30, -20], [30, -20]
  ];
  for (const b of bushes) h.bush(b[0], b[1], rand(0.7, 1.3));

  return { ok: true };
};

// ---------------------------------------------------------------------
//  آثار الناس: شيلتر مؤقت، شنطة جثة، حاجات مبعوتة، دكان منهوب، نار
// ---------------------------------------------------------------------
WORLD.ruinPeople = function (mb, solid, deco, colliders, lights) {
  // شنطة جثة
  const bodyBag = (x, z, rotY) => {
    deco(x, 0.16, z, 0.75, 0.30, 1.95, [0.075, 0.080, 0.078], { rotY, ao: 0.9 });
    deco(x, 0.30, z, 0.55, 0.12, 1.80, [0.095, 0.100, 0.095], { rotY, ao: 0.95 });
    // سحاب
    deco(x, 0.33, z, 0.06, 0.03, 1.75, [0.42, 0.42, 0.40], { rotY, ao: 1 });
    // حبل
    deco(x, 0.20, z + 0.85, 0.10, 0.10, 0.30, [0.30, 0.28, 0.22], { rotY, ao: 1 });
    colliders.push({ x0: x - 0.45, x1: x + 0.45, y0: 0, y1: 0.35, z0: z - 1.0, z1: z + 1.0 });
  };

  // شيلتر مؤقت: مشمع على 4 قوايم + فرشة + فانوس
  const shelter = (x, z, rotY) => {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const P = (lx, ly, lz) => [x + lx * cy + lz * sy, ly, z - lx * sy + lz * cy];
    // قوايم
    for (const [lx, lz] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) {
      const p = P(lx, 0, lz);
      deco(p[0], 0.95, p[2], 0.09, 1.9, 0.09, RC.wood, { rotY, ao: 0.85 });
      colliders.push({ x0: p[0] - 0.12, x1: p[0] + 0.12, y0: 0, y1: 1.9, z0: p[2] - 0.12, z1: p[2] + 0.12 });
    }
    // مشمع مايل
    const t1 = P(-1.8, 2.0, -1.5), t2 = P(1.8, 2.0, -1.5), t3 = P(1.8, 1.55, 1.6), t4 = P(-1.8, 1.55, 1.6);
    deco((t1[0] + t2[0] + t3[0] + t4[0]) / 4, 1.78, (t1[2] + t2[2] + t3[2] + t4[2]) / 4,
      3.7, 0.06, 3.3, RC.tarp, { rotY, rotX: 0.14, ao: 0.75 });
    // حبال
    deco(P(-1.6, 1.9, -1.3)[0], 1.9, P(-1.6, 1.9, -1.3)[2], 0.03, 0.25, 0.03, RC.clothD, { ao: 1 });
    // فرشة نوم
    const b = P(0.1, 0, 0.3);
    deco(b[0], 0.09, b[2], 0.85, 0.16, 1.95, [0.20, 0.21, 0.20], { rotY, ao: 0.9 });
    deco(b[0], 0.19, b[2] - 0.55, 0.6, 0.12, 0.5, RC.cloth, { rotY, ao: 0.95 });
    // كرتونة + شنطة
    const c1 = P(-1.0, 0, 0.9);
    deco(c1[0], 0.22, c1[2], 0.65, 0.44, 0.5, [0.34, 0.26, 0.17], { rotY: rotY + 0.3, ao: 0.9 });
    // فانوس
    const l = P(1.1, 0, -0.6);
    deco(l[0], 0.42, l[2], 0.16, 0.28, 0.16, [0.55, 0.48, 0.30], { ao: 1 });
    deco(l[0], 0.42, l[2], 0.10, 0.20, 0.10, RC.ember, { emi: 1.4, ao: 1 });
    lights.push({ pos: [l[0], 0.5, l[2]], col: [1.0, 0.72, 0.35], radius: 7, power: 1.3, flicker: true });
  };

  // حاجات مبعوتة على الأرض
  const belongings = (x, z, r, n) => {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const k = Math.random();
      if (k < 0.3) {          // شنطة
        deco(px, 0.17, pz, 0.42, 0.34, 0.28, Math.random() < 0.5 ? [0.22, 0.18, 0.14] : [0.16, 0.20, 0.22],
          { rotY: rand(0, 3), ao: 0.9 });
      } else if (k < 0.55) {  // هدوم
        deco(px, 0.05, pz, rand(0.3, 0.6), 0.10, rand(0.3, 0.6), Math.random() < 0.5 ? RC.cloth : RC.clothD,
          { rotY: rand(0, 3), rotX: rand(-0.2, 0.2), ao: 0.95 });
      } else if (k < 0.8) {   // ورق
        deco(px, 0.012, pz, rand(0.16, 0.34), 0.008, rand(0.2, 0.4), RC.paper,
          { rotY: rand(0, 3), ao: 1 });
      } else {                // علبة
        mb.cyl(px, 0.06, pz, 0.06, 0.13, 6, RC.metalD, { ao: 0.9 });
      }
    }
  };

  // نار معسكر: حلقة حجارة + رماد + جمر
  const campfire = (x, z) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28;
      deco(x + Math.cos(a) * 0.7, 0.08, z + Math.sin(a) * 0.7, 0.22, 0.16, 0.22, RC.concreteD,
        { rotY: a, ao: 0.85 });
    }
    deco(x, 0.02, z, 1.1, 0.03, 1.1, [0.10, 0.09, 0.08], { rotY: rand(0, 3), ao: 0.7 });
    deco(x, 0.10, z, 0.55, 0.10, 0.55, RC.ember, { emi: 1.5, ao: 1 });
    for (let i = 0; i < 4; i++) {
      deco(x + rand(-0.3, 0.3), 0.14, z + rand(-0.3, 0.3), 0.5, 0.08, 0.08, RC.burnt2,
        { rotY: rand(0, 3), ao: 0.8 });
    }
    lights.push({ pos: [x, 0.7, z], col: [1.0, 0.45, 0.12], radius: 10, power: 1.9, flicker: true });
  };

  // دكان منهوب: رفوف مقلوبة + بضاعة مبعوتة + درج مفتوح
  const lootedShop = (x0, z0, x1, z1) => {
    // رفوف على الحيطة
    for (let i = 0; i < 3; i++) {
      const zz = z0 + 1.5 + i * 2.2;
      deco(x0 + 0.5, 1.1, zz, 0.9, 0.08, 1.6, RC.metalD, { ao: 0.9 });
      deco(x0 + 0.5, 1.7, zz, 0.9, 0.08, 1.6, RC.metalD, { ao: 0.9 });
      if (i === 1) {   // رف وقع
        deco(x0 + 1.4, 0.35, zz, 1.1, 0.08, 1.5, RC.metalD, { rotX: 0.9, rotY: 0.2, ao: 0.85 });
      }
    }
    // بضاعة على الأرض
    for (let i = 0; i < 26; i++) {
      const px = rand(x0 + 0.6, x1 - 0.6), pz = rand(z0 + 0.6, z1 - 0.6);
      const c = [[0.45, 0.30, 0.16], [0.30, 0.36, 0.26], [0.42, 0.38, 0.30], [0.36, 0.20, 0.18]][randInt(0, 3)];
      deco(px, 0.06, pz, rand(0.12, 0.3), rand(0.10, 0.26), rand(0.12, 0.3), c,
        { rotY: rand(0, 3), rotX: rand(-0.3, 0.3), ao: 0.95 });
    }
    // كاشير مقلوب
    deco((x0 + x1) / 2, 0.45, z1 - 2.2, 1.6, 0.9, 0.8, RC.metalD, { rotY: 0.5, rotX: 0.6, ao: 0.85 });
    deco((x0 + x1) / 2 + 0.7, 0.10, z1 - 1.9, 0.5, 0.2, 0.4, [0.20, 0.22, 0.24], { ao: 0.9 });
  };

  // لوح تحذير مكتوب بالإيد (شرايط خشب)
  const warningSign = (x, z, rotY) => {
    deco(x, 0.75, z, 0.08, 1.5, 0.08, RC.wood, { rotY, ao: 0.9 });
    deco(x, 1.42, z, 0.78, 0.42, 0.06, RC.woodD, { rotY, ao: 0.95 });
    for (let i = 0; i < 3; i++) {
      deco(x + Math.cos(rotY) * (i * 0.22 - 0.22), 1.45 + (i - 1) * 0.14,
        z - Math.sin(rotY) * (i * 0.22 - 0.22), 0.26, 0.05, 0.08, [0.55, 0.10, 0.08],
        { rotY, ao: 1 });
    }
    colliders.push({ x0: x - 0.6, x1: x + 0.6, y0: 0, y1: 1.6, z0: z - 0.2, z1: z + 0.2 });
  };

  return { bodyBag, shelter, belongings, campfire, lootedShop, warningSign };
};

// ---------------------------------------------------------------------
//  تفاصيل الواجهات: مواسير، تكييفات، صناديق عدادات، مظلات، كابلات، رقع
//  side = -1 يعني الحيطة وشها +x (مباني غرب)، +1 يعني وشها -x (مباني شرق)
// ---------------------------------------------------------------------
WORLD.ruinFacade = function (mb, solid, deco, colliders, lights) {
  const P = 0.06;   // بروز التفاصيل عن الحيطة

  // ماسورة مية/صرف نازلة من السطح
  const downpipe = (x, z, h, dir) => {
    mb.mat = 5;
    mb.cyl(x + dir * P, h / 2, z, 0.075, h, 6, RC.metalD, { ao: 0.85 });
    // كلاكتين
    for (const y of [0.7, h * 0.55]) {
      deco(x + dir * (P + 0.02), y, z, 0.12, 0.06, 0.16, RC.rust, { ao: 0.9 });
    }
    // كوع تحت
    deco(x + dir * (P + 0.10), 0.12, z, 0.24, 0.10, 0.10, RC.metalD, { ao: 0.9 });
  };

  // مكيف على الحيطة
  const acBox = (x, y, z, dir) => {
    mb.mat = 5;
    deco(x + dir * 0.22, y, z, 0.44, 0.52, 0.80, [0.30, 0.31, 0.33], { ao: 0.9 });
    deco(x + dir * 0.44, y, z, 0.04, 0.40, 0.66, RC.metalD, { ao: 0.95 });
    // كتيفة
    deco(x + dir * 0.20, y - 0.30, z, 0.42, 0.05, 0.10, RC.rust, { ao: 0.9 });
    // خرطوم نحاسي
    deco(x + dir * 0.16, y - 0.34, z + 0.34, 0.30, 0.05, 0.05, [0.42, 0.28, 0.14], { ao: 0.95 });
  };

  // صندوق عدادات/كهرباء
  const meterBox = (x, y, z, dir) => {
    mb.mat = 5;
    deco(x + dir * 0.10, y, z, 0.20, 0.46, 0.34, [0.26, 0.27, 0.25], { ao: 0.9 });
    deco(x + dir * 0.21, y, z, 0.03, 0.34, 0.24, [0.14, 0.15, 0.14], { ao: 0.95 });
  };

  // مظلة محل (بعضها متكسر)
  const awning = (x, z, dir, w, broken) => {
    mb.mat = 0;
    const c = broken ? [0.30, 0.20, 0.16] : [0.22, 0.30, 0.26];
    if (broken) {
      deco(x + dir * 0.55, 2.35, z, 1.05, 0.06, w * 0.55, c, { rotZ: dir * 0.55, ao: 0.85 });
      deco(x + dir * 0.95, 1.85, z + w * 0.30, 0.05, 0.9, 0.05, RC.metalD, { rotX: 0.2, ao: 0.9 });
    } else {
      deco(x + dir * 0.60, 2.55, z, 1.15, 0.06, w, c, { rotZ: dir * 0.22, ao: 0.85 });
      for (let i = 0; i < 3; i++) {
        deco(x + dir * 1.05, 2.32, z - w / 2 + 0.2 + i * (w - 0.4) / 2, 0.05, 0.6, 0.05, RC.metalD, { ao: 0.9 });
      }
    }
  };

  // رقعة محارة/إصلاح بلون مختلف
  const patch = (x, y, z, dir, w, h, col) => {
    mb.mat = 0;
    deco(x + dir * 0.025, y, z, 0.03, h, w, col, { ao: 0.95 });
    // حواف الرقعة
    deco(x + dir * 0.035, y + h / 2, z, 0.02, 0.04, w, [0.28, 0.26, 0.24], { ao: 1 });
    deco(x + dir * 0.035, y - h / 2, z, 0.02, 0.04, w, [0.28, 0.26, 0.24], { ao: 1 });
  };

  // كابل متدلي بين حيطتين (شكل حبل)
  const cable = (x0, y0, z0, x1, y1, z1, sag) => {
    mb.mat = 0;
    const N = 7;
    let px = x0, py = y0, pz = z0;
    for (let i = 1; i <= N; i++) {
      const t = i / N;
      const nx = x0 + (x1 - x0) * t;
      const nz = z0 + (z1 - z0) * t;
      const ny = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag;
      const dx = nx - px, dy = ny - py, dz = nz - pz;
      const len = Math.hypot(dx, dy, dz);
      deco((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2, len, 0.008, 0.008, [0.21, 0.21, 0.22],
        { rotY: Math.atan2(dx, dz), rotX: -Math.asin(dy / Math.max(len, 0.001)), ao: 1 });
      px = nx; py = ny; pz = nz;
    }
  };

  // طبق دش + حديدة
  const dish = (x, y, z, dir) => {
    mb.mat = 5;
    deco(x + dir * 0.30, y, z, 0.10, 0.10, 0.10, RC.metalD, { ao: 0.9 });
    deco(x + dir * 0.45, y + 0.05, z, 0.06, 0.62, 0.62, [0.42, 0.42, 0.40],
      { rotZ: dir * 0.55, ao: 0.9 });
  };

  // بلكونة صغيرة بحديد
  const balcony = (x, y, z, dir, w) => {
    mb.mat = 1;
    deco(x + dir * 0.55, y, z, 1.1, 0.12, w, RC.concreteD, { ao: 0.85 });
    mb.mat = 5;
    for (let i = 0; i <= 6; i++) {
      deco(x + dir * 1.05, y + 0.45, z - w / 2 + i * w / 6, 0.04, 0.9, 0.04, RC.rust, { ao: 0.9 });
    }
    deco(x + dir * 1.05, y + 0.88, z, 0.06, 0.05, w, RC.rust, { ao: 0.9 });
  };

  return { downpipe, acBox, meterBox, awning, patch, cable, dish, balcony };
};
