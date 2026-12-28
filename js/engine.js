// =====================================================================
//  engine.js — المحرك الأساسي: رياضيات + بناء المجسمات + الرسم + الصوت
//  مكتوب من غير أي مكتبات خارجية، عشان الصفحة تبقى خفيفة وتشتغل على أي جهاز.
// =====================================================================
'use strict';

// ---------------------------------------------------------------------
//  1) رياضيات المصفوفات والمتجهات
// ---------------------------------------------------------------------
const M4 = {
  create() { return new Float32Array(16); },
  identity(o) {
    o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0;
    o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
    o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0;
    o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1;
    return o;
  },
  copy(o, a) { for (let i = 0; i < 16; i++) o[i] = a[i]; return o; },
  multiply(o, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      o[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      o[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      o[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      o[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return o;
  },
  perspective(o, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2), nf = 1 / (near - far);
    o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
    o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
    o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
    o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
    return o;
  },
  lookAt(o, eye, center, up) {
    let z0 = eye[0] - center[0], z1 = eye[1] - center[1], z2 = eye[2] - center[2];
    let len = Math.hypot(z0, z1, z2); if (len < 1e-6) { z0 = 0; z1 = 0; z2 = 1; len = 1; }
    z0 /= len; z1 /= len; z2 /= len;
    let x0 = up[1] * z2 - up[2] * z1, x1 = up[2] * z0 - up[0] * z2, x2 = up[0] * z1 - up[1] * z0;
    len = Math.hypot(x0, x1, x2);
    if (len < 1e-6) { x0 = 1; x1 = 0; x2 = 0; len = 1; }
    x0 /= len; x1 /= len; x2 /= len;
    const y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
    o[0] = x0; o[1] = y0; o[2] = z0; o[3] = 0;
    o[4] = x1; o[5] = y1; o[6] = z1; o[7] = 0;
    o[8] = x2; o[9] = y2; o[10] = z2; o[11] = 0;
    o[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
    o[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
    o[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
    o[15] = 1;
    return o;
  },
  // موديل: تحريك + دوران + تكبير (بدون انحراف)
  compose(o, pos, rotY, scale, rotX, rotZ) {
    const cy = Math.cos(rotY || 0), sy = Math.sin(rotY || 0);
    const cx = Math.cos(rotX || 0), sx = Math.sin(rotX || 0);
    const cz = Math.cos(rotZ || 0), sz = Math.sin(rotZ || 0);
    // R = Ry * Rx * Rz
    const m00 = cy * cz + sy * sx * sz;
    const m01 = -cy * sz + sy * sx * cz;
    const m02 = sy * cx;
    const m10 = cx * sz;
    const m11 = cx * cz;
    const m12 = -sx;
    const m20 = -sy * cz + cy * sx * sz;
    const m21 = sy * sz + cy * sx * cz;
    const m22 = cy * cx;
    const s = scale;
    o[0] = m00 * s; o[1] = m10 * s; o[2] = m20 * s; o[3] = 0;
    o[4] = m01 * s; o[5] = m11 * s; o[6] = m21 * s; o[7] = 0;
    o[8] = m02 * s; o[9] = m12 * s; o[10] = m22 * s; o[11] = 0;
    o[12] = pos[0]; o[13] = pos[1]; o[14] = pos[2]; o[15] = 1;
    return o;
  },
  invert(o, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return M4.identity(o);
    det = 1.0 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  transformPoint(out, m, p) {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
    return out;
  }
};

const V3 = {
  len(x, y, z) { return Math.hypot(x, y, z); },
  norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; },
  sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
  add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
  scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
  dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
  cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
};

const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));

// ---------------------------------------------------------------------
//  2) بناء المجسمات (كله صناديق وأسطوانات — خفيف وسريع)
//  كل رأس فيه: مكان 3 + اتجاه 3 + لون 3 + ظل زاوية 1 + إضاءة ذاتية 1
// ---------------------------------------------------------------------
const VERT_FLOATS = 13;

class MeshBuilder {
  constructor() { this.d = []; this.part = 0; this.mat = 0; }

  _v(x, y, z, nx, ny, nz, c, ao, emi) {
    this.d.push(x, y, z, nx, ny, nz,
      Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2),
      ao, emi, this.part, this.mat);
  }

  // مثلث واحد
  tri(p0, p1, p2, c, ao, emi) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this._v(p0[0], p0[1], p0[2], nx, ny, nz, c, ao, emi);
    this._v(p1[0], p1[1], p1[2], nx, ny, nz, c, ao, emi);
    this._v(p2[0], p2[1], p2[2], nx, ny, nz, c, ao, emi);
  }

  quad(p0, p1, p2, p3, c, ao, emi) {
    this.tri(p0, p1, p2, c, ao, emi);
    this.tri(p0, p2, p3, c, ao, emi);
  }

  // مستطيل بتدرّج لوني رأسي (تحت/فوق)
  quadGrad(p0, p1, p2, p3, cBot, cTop, ao, emi) {
    const n = [0, 1, 0];
    const v = (p, c) => {
      this.d.push(p[0], p[1], p[2], n[0], n[1], n[2],
        Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2), ao, emi, this.part, this.mat);
    };
    v(p0, cBot); v(p1, cBot); v(p2, cTop);
    v(p0, cBot); v(p2, cTop); v(p3, cTop);
  }

  // صندوق: المركز + الحجم، مع دوران حول Y
  box(cx, cy, cz, sx, sy, sz, c, o) {
    o = o || {};
    const ry = o.rotY || 0, rx = o.rotX || 0, rz = o.rotZ || 0;
    const ao = o.ao === undefined ? 1 : o.ao;
    const aoB = o.aoBottom === undefined ? ao : o.aoBottom;
    const emi = o.emi || 0;
    const col = o.col2 || c;
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const cyr = Math.cos(ry), syr = Math.sin(ry);
    const cxr = Math.cos(rx), sxr = Math.sin(rx);
    const czr = Math.cos(rz), szr = Math.sin(rz);
    const P = (x, y, z) => {
      // دوران Z ثم X ثم Y
      if (rz) { const xr = x * czr - y * szr; y = x * szr + y * czr; x = xr; }
      let y1 = y * cxr - z * sxr, z1 = y * sxr + z * cxr;
      return [cx + x * cyr + z1 * syr, cy + y1, cz - x * syr + z1 * cyr];
    };
    // شامفر على كل حافة حادة: 1-2 سم، وبيصغر تلقائي مع القطع الصغيرة
    // الشامفر بس للهندسة القريبة واللي في متناول العين: البعيد (أبعد من 24 م من
    // مركز الخريطة) والعالي (فوق 6.5 م) مش بيستفيد منه حد، فبنوفّر مثلثاته
    const farAway = Math.hypot(cx, cz) > 24 || cy > 6.5;
    const noBv = (typeof window !== 'undefined' && window.__NOBEVEL) || farAway;
    const bv = noBv ? 0 : (o.bevel === undefined ? Math.min(0.016, Math.min(sx, sy, sz) * 0.15) : o.bevel);
    const ax = hx - bv, ay = hy - bv, az = hz - bv;
    if (o.noBevel || !(bv > 0.0035) || ax <= 0.002 || ay <= 0.002 || az <= 0.002) {
      const q = [
        P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz),
        P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)
      ];
      this.quad(q[4], q[5], q[6], q[7], c, ao, emi);         // +Z
      this.quad(q[1], q[0], q[3], q[2], col, ao, emi);       // -Z
      this.quad(q[0], q[4], q[7], q[3], col, ao, emi);       // -X
      this.quad(q[5], q[1], q[2], q[6], col, ao, emi);       // +X
      this.quad(q[7], q[6], q[2], q[3], o.top || c, o.topAo === undefined ? ao : o.topAo, emi); // +Y
      this.quad(q[0], q[1], q[5], q[4], col, aoB, emi);      // -Y
      return;
    }
    // الوجه بيتحول للعالم واتجاه اللف بيتصلح أوتوماتيك عشان النورمال يطلع لبرّه
    const face = (pts, cc, av) => {
      const p0 = pts[0], p1 = pts[1], p2 = pts[2];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      let gx = 0, gy = 0, gz = 0;
      for (const q of pts) { gx += q[0]; gy += q[1]; gz += q[2]; }
      gx /= pts.length; gy /= pts.length; gz /= pts.length;
      const list = (nx * gx + ny * gy + nz * gz < 0) ? pts.slice().reverse() : pts;
      const w = list.map((q) => P(q[0], q[1], q[2]));
      if (w.length === 4) this.quad(w[0], w[1], w[2], w[3], cc, av, emi);
      else this.tri(w[0], w[1], w[2], cc, av, emi);
    };
    // الأوجه الستة مضغوطة للداخل بمقدار الشامفر
    face([[-ax, -ay, hz], [ax, -ay, hz], [ax, ay, hz], [-ax, ay, hz]], c, ao);       // +Z
    face([[-ax, -ay, -hz], [ax, -ay, -hz], [ax, ay, -hz], [-ax, ay, -hz]], col, ao); // -Z
    face([[hx, -ay, -az], [hx, -ay, az], [hx, ay, az], [hx, ay, -az]], col, ao);     // +X
    face([[-hx, -ay, -az], [-hx, -ay, az], [-hx, ay, az], [-hx, ay, -az]], col, ao); // -X
    face([[-ax, hy, -az], [ax, hy, -az], [ax, hy, az], [-ax, hy, az]], o.top || c, o.topAo === undefined ? ao : o.topAo); // +Y
    face([[-ax, -hy, -az], [ax, -hy, -az], [ax, -hy, az], [-ax, -hy, az]], col, aoB); // -Y
    // 12 حافة مشطوفة
    const E = [
      [[-ax, hy, az], [ax, hy, az], [ax, ay, hz], [-ax, ay, hz]],
      [[-ax, hy, -az], [ax, hy, -az], [ax, ay, -hz], [-ax, ay, -hz]],
      [[-ax, -hy, az], [ax, -hy, az], [ax, -ay, hz], [-ax, -ay, hz]],
      [[-ax, -hy, -az], [ax, -hy, -az], [ax, -ay, -hz], [-ax, -ay, -hz]],
      [[hx, -ay, az], [hx, ay, az], [ax, ay, hz], [ax, -ay, hz]],
      [[hx, -ay, -az], [hx, ay, -az], [ax, ay, -hz], [ax, -ay, -hz]],
      [[-hx, -ay, az], [-hx, ay, az], [-ax, ay, hz], [-ax, -ay, hz]],
      [[-hx, -ay, -az], [-hx, ay, -az], [-ax, ay, -hz], [-ax, -ay, -hz]],
      [[hx, ay, -az], [hx, ay, az], [ax, hy, az], [ax, hy, -az]],
      [[hx, -ay, -az], [hx, -ay, az], [ax, -hy, az], [ax, -hy, -az]],
      [[-hx, ay, -az], [-hx, ay, az], [-ax, hy, az], [-ax, hy, -az]],
      [[-hx, -ay, -az], [-hx, -ay, az], [-ax, -hy, az], [-ax, -hy, -az]]
    ];
    for (const e of E) face(e, col, ao);
    // 8 أركان
    for (const sxx of [-1, 1]) for (const syy of [-1, 1]) for (const szz of [-1, 1]) {
      face([[sxx * ax, syy * ay, szz * hz], [sxx * hx, syy * ay, szz * az], [sxx * ax, syy * hy, szz * az]], col, ao);
    }
  }

  // أسطوانة رأسية
  cyl(cx, cy, cz, r, h, seg, c, o) {
    o = o || {};
    const ao = o.ao === undefined ? 1 : o.ao;
    const emi = o.emi || 0;
    const y0 = cy - h / 2, y1 = cy + h / 2;
    const top = o.top || c;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      const nx0 = Math.cos(a0), nz0 = Math.sin(a0);
      const nx1 = Math.cos(a1), nz1 = Math.sin(a1);
      // الجانب
      this._v(x0, y0, z0, nx0, 0, nz0, c, ao, emi);
      this._v(x1, y0, z1, nx1, 0, nz1, c, ao, emi);
      this._v(x1, y1, z1, nx1, 0, nz1, c, ao, emi);
      this._v(x0, y0, z0, nx0, 0, nz0, c, ao, emi);
      this._v(x1, y1, z1, nx1, 0, nz1, c, ao, emi);
      this._v(x0, y1, z0, nx0, 0, nz0, c, ao, emi);
      // الغطا
      this.tri([cx, y1, cz], [x0, y1, z0], [x1, y1, z1], top, ao, emi);
    }
  }

  // بناء الـ VBO
  build(gl) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.d), gl.STATIC_DRAW);
    const stride = VERT_FLOATS * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 40);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 44);
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, stride, 48);
    gl.bindVertexArray(null);
    return { vao, vbo, count: this.d.length / VERT_FLOATS, triCount: this.d.length / VERT_FLOATS / 3 };
  }
}
// ---------------------------------------------------------------------
//  3) شيدرات الرسم
// ---------------------------------------------------------------------
const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aAO;
layout(location=4) in float aEmi;
layout(location=5) in float aPart;
layout(location=6) in float aMat;
uniform mat4 uVP;
uniform mat4 uModel;
uniform int uSkinned;
uniform mat4 uParts[8];
out vec3 vWorld; out vec3 vNrm; out vec3 vCol; out float vAO; out float vEmi; out float vMat;
void main(){
  vec4 p = vec4(aPos, 1.0);
  vec3 n = aNrm;
  if(uSkinned == 1){
    mat4 m = uParts[int(aPart + 0.5)];
    p = m * p;
    n = mat3(m) * n;
  }
  vec4 w = uModel * p;
  vWorld = w.xyz;
  vNrm = mat3(uModel) * n;
  vCol = aCol; vAO = aAO; vEmi = aEmi; vMat = aMat;
  gl_Position = uVP * w;
}`;

const FS_MAIN = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec3 vWorld; in vec3 vNrm; in vec3 vCol; in float vAO; in float vEmi; in float vMat;
uniform sampler2DArray uMatC;
uniform sampler2DArray uMatN;
uniform float uMatOn;
uniform float uMatScale[8];
out vec4 o;
uniform vec3 uCam;
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol;
uniform sampler2D uSky;
uniform float uSkyOn, uAmbI;
uniform vec3 uFogCol; uniform float uFogDensity;
uniform vec3 uFlashPos, uFlashDir, uFlashCol;
uniform float uFlashOn, uFlashInner, uFlashOuter;
uniform vec4 uPL[4];
uniform vec4 uPLC[4];
uniform vec3 uMuzPos; uniform float uMuzI;
uniform float uShiny;
uniform vec3 uTint; uniform float uAdd;
uniform vec3 uVM;
uniform int uMaterial;
uniform sampler2D uRefl;
uniform vec2 uRes;
uniform float uReflStr;
uniform float uTime;
uniform float uExposure;
uniform int uClip;
uniform float uDbg;
vec3 aces(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x*(a*x + b))/(x*(c*x + d) + e), 0.0, 1.0);
}
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = hash21(i), b = hash21(i+vec2(1.0,0.0)), c = hash21(i+vec2(0.0,1.0)), d = hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
void main(){
  if(uClip == 1 && vWorld.y < -0.01) discard;
  if(uMaterial == 2){ o = vec4(vCol, 1.0); return; }
  if(uMaterial == 4){
    // سما من الـHDRI: اتجاه الشعاع من الكاميرا
    vec3 sd = normalize(vWorld - uCam);
    vec2 su = vec2(atan(sd.z, sd.x) * 0.15915494 + 0.5, acos(clamp(sd.y, -1.0, 1.0)) * 0.31830989);
    vec3 sc = pow(texture(uSky, su).rgb, vec3(2.2)) * uAmbI;
    o = vec4(pow(clamp(sc, 0.0, 1.0), vec3(1.0/2.2)), 1.0); return;
  }
  if(uMaterial == 3){ vec2 uv3 = gl_FragCoord.xy / uRes; o = vec4(texture(uRefl, uv3).rgb, 1.0); return; }
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vWorld);
  vec3 albedo = vCol * uTint;
  if(uDbg > 0.5 && vMat < 0.5) albedo = vec3(4.0, 0.0, 0.0);
  float rough = 0.85;
  if(uMatOn > 0.5 && vMat > 0.5){
    int mi = int(vMat + 0.5) - 1;
    float sc = uMatScale[mi];
    vec3 an = abs(N);
    vec2 muv; vec3 tg; vec3 bt;
    if(an.y >= an.x && an.y >= an.z){ muv = vWorld.xz; tg = vec3(1.0,0.0,0.0); bt = vec3(0.0,0.0,1.0); }
    else if(an.x >= an.z){ muv = vec2(vWorld.z, vWorld.y); tg = vec3(0.0,0.0,1.0); bt = vec3(0.0,1.0,0.0); }
    else { muv = vec2(vWorld.x, vWorld.y); tg = vec3(1.0,0.0,0.0); bt = vec3(0.0,1.0,0.0); }
    vec4 cs = texture(uMatC, vec3(muv * sc, float(mi)));
    vec3 ns = texture(uMatN, vec3(muv * sc, float(mi))).xyz * 2.0 - 1.0;
    rough = cs.a;
    N = normalize(N + (tg * ns.x + bt * ns.y) * 0.5);
    albedo = cs.rgb * mix(vec3(1.0), vCol * 1.75, 0.42) * uTint * 0.56;
    albedo = min(albedo, vec3(0.58));
    if(uDbg > 4.5 && uDbg < 5.5){ o = vec4(cs.rgb, 1.0); return; }
    if(uDbg > 5.5 && uDbg < 6.5){ o = vec4(cs.rgb * vCol * 2.0, 1.0); return; }
  }
  if(uDbg > 3.5 && uDbg < 4.5){
    int mi2 = int(vMat + 0.5);
    vec3 pc = mi2==0?vec3(1.0):(mi2==1?vec3(1,0,0):(mi2==2?vec3(0,1,0):(mi2==3?vec3(0,0,1):(mi2==4?vec3(1,1,0):(mi2==5?vec3(1,0,1):(mi2==6?vec3(0,1,1):(mi2==7?vec3(0.45):vec3(0.15))))))));
    o = vec4(pc, 1.0); return;
  }
  if(uDbg > 1.5 && uDbg < 2.5){ o = vec4(pow(clamp(albedo,0.0,1.0), vec3(1.0/2.2)), 1.0); return; }
  float ao = clamp(vAO, 0.0, 1.0);
  if(uDbg > 2.5 && uDbg < 3.5){ o = vec4(ao, rough, vEmi, 1.0); return; }
  vec3 ambBase = mix(uGndCol, uSkyCol, N.y*0.5+0.5);
  if(false){
    vec2 suv = vec2(atan(N.z, N.x) * 0.15915494 + 0.5, acos(clamp(N.y, -1.0, 1.0)) * 0.31830989);
    ambBase = pow(texture(uSky, suv).rgb, vec3(2.2));
  }
  vec3 amb = ambBase * ao * uAmbI;
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 ambT = albedo * amb;
  vec3 sunT = albedo * uSunCol * ndl * ao;
  vec3 col = ambT + sunT;
  vec3 H = normalize(uSunDir + V);
  float sp = mix(130.0, 8.0, clamp(rough, 0.0, 1.0));
  vec3 specT = uSunCol * pow(max(dot(N,H),0.0), sp) * uShiny * ndl * (1.55 - rough) * 0.9;
  col += specT;
  vec3 flashT = vec3(0.0), emiT = vec3(0.0);
  if(uFlashOn > 0.0){
    vec3 Lv = uFlashPos - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float cone = smoothstep(uFlashOuter, uFlashInner, dot(-L, uFlashDir));
    float atten = 1.0/(1.0 + 0.08*d + 0.050*d*d);
    flashT += albedo * uFlashCol * cone * atten * max(dot(N,L),0.0) * ao * uFlashOn;
    col += albedo * uFlashCol * cone * atten * max(dot(N,L),0.0) * ao * uFlashOn;
    vec3 Hf = normalize(L+V);
    col += uFlashCol * pow(max(dot(N,Hf),0.0), 26.0) * uShiny * cone * atten * uFlashOn * 0.45;
  }
  for(int i=0;i<4;i++){
    float rad = uPL[i].w;
    if(rad <= 0.0) continue;
    vec3 Lv = uPL[i].xyz - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float atten = clamp(1.0 - d/rad, 0.0, 1.0); atten *= atten;
    col += albedo * uPLC[i].rgb * uPLC[i].a * atten * max(dot(N,L),0.0) * ao;
  }
  {
    vec3 Lv = uMuzPos - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float atten = clamp(1.0 - d/16.0, 0.0, 1.0); atten *= atten;
    col += albedo * vec3(1.0,0.72,0.32) * uMuzI * atten * max(dot(N,L),0.0);
  }
  emiT = albedo * vEmi;
  col += emiT;
  col += albedo * uVM * (0.65 + 0.35*N.y);
  if(uMaterial == 1){
    // ===== أسفلت حقيقي: حبيبات + رقع + شروخ + خط منتصف مهتر =====
    vec2 q = vWorld.xz;
    float gr = noise2(q * 8.0) * 0.55 + noise2(q * 24.0) * 0.45;
    float repair = smoothstep(0.56, 0.86, noise2(q * 0.11 + 3.0));
    col *= mix(0.84, 1.12, gr);
    col *= mix(1.0, 0.78, repair);
    // تفاوت كبير: أسفلت قديم/جديد + مسارات عجل غامقة + حواف مستهلكة أفتح
    float ageA = noise2(q * 0.042 + 91.0);
    float ageB = noise2(q * 0.135 + 17.0);
    col *= mix(0.85, 1.11, ageA * 0.7 + ageB * 0.3);
    float laneT = 1.0 - smoothstep(0.0, 0.85, abs(abs(vWorld.x) - 2.45));
    col *= mix(1.0, 0.87, laneT);
    float edgeW = smoothstep(5.0, 6.3, abs(vWorld.x));
    col *= mix(1.0, 1.09, edgeW);
    // شروخ: شبكة رفيعة، أغلبها شعرة، ومتجمّعة في مناطق مش منتشرة
    float crA = 1.0 - smoothstep(0.0, 0.0055, abs(noise2(q * 6.5 + 21.0) - 0.5));
    float crB = 1.0 - smoothstep(0.0, 0.0090, abs(noise2(q * 14.0 + 4.0) - 0.5));
    float crM = smoothstep(0.52, 0.86, noise2(q * 0.20 + 60.0));
    float crk = max(crA * 0.5, crB * 0.85) * (0.28 + 0.72 * crM);
    col *= mix(1.0, 0.76, crk);
    // خط منتصف الطريق: باهت ومهتر
    float dash = step(0.42, fract(vWorld.z * 0.185)) * step(0.05, fract(vWorld.z * 0.021));
    float midN = noise2(q * 7.5 + 5.0);
    float midln = (1.0 - smoothstep(0.042, 0.072, abs(vWorld.x))) * dash * smoothstep(0.38, 0.68, midN);
    col = mix(col, vec3(0.31, 0.28, 0.19), midln * 0.21);
    // ===== البلل في بقع بس، مش الأرض كلها =====
    float w1 = noise2(vWorld.xz * 0.26 + 3.0);
    float w2 = noise2(vWorld.xz * 0.75 + 7.0);
    float wet = smoothstep(0.52, 0.80, w1 * 0.55 + w2 * 0.45);
    col *= mix(1.0, 0.80, wet);
    vec2 uv = gl_FragCoord.xy / uRes;
    vec2 rip = vec2(sin(vWorld.z*0.6 + uTime*0.7), cos(vWorld.x*0.55 + uTime*0.5)) * 0.0016;
    uv += rip * wet;
    // نسيج الانعكاس مخزّن بجاما، نرجعه خطي قبل المزج
    vec3 refl = pow(texture(uRefl, clamp(uv, vec2(0.002), vec2(0.998))).rgb, vec3(2.2));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    float k = clamp(uReflStr * (0.04 + 0.96*fres) * wet, 0.0, 0.42);
    col = mix(col, refl, k);
  }
  // غبار ووساخ كبيرة الحجم + تغميق تحت الحيوط
  {
    float g1 = noise2(vWorld.xz * 0.07);
    float g2 = noise2(vWorld.xz * 0.33 + 11.0);
    col *= mix(0.80, 1.06, g1 * 0.65 + g2 * 0.35);
    if(N.y < 0.65) col *= mix(0.70, 1.0, smoothstep(0.0, 1.9, vWorld.y));
  }
  float dist = length(uCam - vWorld);
  float hf = mix(1.0, 0.30, smoothstep(0.0, 9.0, vWorld.y));
  float fd = uFogDensity * hf;
  float f = 1.0 - exp(-fd*fd*dist*dist);
  col = mix(col, uFogCol, clamp(f, 0.0, 1.0));
  col += uAdd;
  if(uDbg > 6.5 && uDbg < 13.5){
    int dm = int(uDbg + 0.5);
    vec3 t = dm==7 ? sunT : (dm==8 ? specT : (dm==9 ? ambT : (dm==10 ? flashT : (dm==11 ? emiT : vec3(f)))));
    o = vec4(pow(clamp(t, 0.0, 1.0), vec3(1.0/2.2)), 1.0); return;
  }
  // تعريض + ACES tone mapping + جاما
  col *= uExposure;
  col = aces(col);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0/2.2));
  o = vec4(col, 1.0);
}`;

const VS_QUAD = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol;
uniform mat4 uVP;
out vec4 vCol;
void main(){ vCol = aCol; gl_Position = uVP * vec4(aPos,1.0); }`;

const FS_QUAD = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 o;
void main(){ o = vCol; }`;

// ---------------------------------------------------------------------
//  4) الرسم: برنامجين + مخزن انعكاس + رسم
// ---------------------------------------------------------------------
const DBGMAP = {
  mat: 1, alb: 2, ao: 3, mid: 4, tex: 5, vc: 6,
  sun: 7, spec: 8, amb: 9, flash: 10, emi: 11, fog: 12
};
const MAT_SCALE = new Float32Array([1.55, 1.75, 1.35, 2.30, 1.25, 1.10, 2.60, 1.45]);

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      antialias: true, alpha: false, depth: true, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: false
    });
    this.ok = !!this.gl;
    this.w = 1280; this.h = 720;
    this.renderScale = 1.0;
    this.reflectOn = true;
    this.reflScale = 0.5;
    this.fb = null; this.fbTex = null; this.fbDepth = null;
    this.rw = 1; this.rh = 1;
    this.vp = M4.create(); this.vpReflect = M4.create();
    this.view = M4.create(); this.reflectView = M4.create();
    this.proj = M4.create();
    this.time = 0;
    this.bgCol = [0.165, 0.185, 0.235];
    this.stats = { dc: 0, tri: 0 };   // عدادات الأداء: draw calls ومثلثات في الفريم
  }

  init() {
    const gl = this.gl;
    if (!gl) return false;
    this.pMain = this._program(VS_MAIN, FS_MAIN);
    this.pQuad = this._program(VS_QUAD, FS_QUAD);
    this.pChar = (typeof VS_CHAR !== 'undefined') ? this._program(VS_CHAR, FS_CHAR) : null;
    if (!this.pMain || !this.pQuad) return false;
    this.fbTex = gl.createTexture();
    this.fbDepth = gl.createRenderbuffer();
    this.fb = gl.createFramebuffer();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.clearColor(0.02, 0.025, 0.035, 1);
    return true;
  }

  _program(vs, fs) {
    const gl = this.gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('SHADER ERROR', gl.getShaderInfoLog(s), src.slice(0, 200));
        return null;
      }
      return s;
    };
    const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('LINK ERROR', gl.getProgramInfoLog(p)); return null;
    }
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      let name = info.name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { prog: p, u };
  }

  resize(cssW, cssH) {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const scale = this.renderScale * dpr;
    const w = Math.max(2, Math.floor(cssW * scale));
    const h = Math.max(2, Math.floor(cssH * scale));
    if (w === this.w && h === this.h && this.fbReady) return;
    this.w = w; this.h = h;
    this.canvas.width = w; this.canvas.height = h;
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    const rw = Math.max(2, Math.floor(w * this.reflScale));
    const rh = Math.max(2, Math.floor(h * this.reflScale));
    this.rw = rw; this.rh = rh;
    gl.bindTexture(gl.TEXTURE_2D, this.fbTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.fbDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fbTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.fbDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.fbReady = true;
  }

  // وحدات نسيج الماتيريال: دامي 1×1 قبل التحميل عشان مفيش تعارض أنواع
  initMatUnits() {
    const gl = this.gl, u = this.pMain.u;
    const dum = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, dum);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([128, 128, 128, 255]));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.useProgram(this.pMain.prog);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dum);
    gl.uniform1i(u.uMatC, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dum);
    gl.uniform1i(u.uMatN, 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uMatOn, 0.0);
    if (u.uExposure) gl.uniform1f(u.uExposure, 1.20);
    if (u.uAmbI) gl.uniform1f(u.uAmbI, 1.55);
    if (u.uDbg) gl.uniform1f(u.uDbg, DBGMAP[(new URLSearchParams(location.search).get('dbg') || '')] || 0.0);
    gl.uniform1fv(u.uMatScale, MAT_SCALE);
  }

  setCamera(cam) {
    this.cam = cam;
    M4.perspective(this.proj, cam.fov * Math.PI / 180, this.w / this.h, 0.05, 420);
    M4.lookAt(this.view, cam.pos, cam.target, cam.up || [0, 1, 0]);
    M4.multiply(this.vp, this.proj, this.view);
    // كاميرا الانعكاس: نفس الكاميرا بس معكوسة حول مستوى الأرض y=0
    const S = M4.identity(M4.create());
    S[5] = -1;
    M4.multiply(this.reflectView, this.view, S);
    M4.multiply(this.vpReflect, this.proj, this.reflectView);
  }

  applyEnv(env) {
    const gl = this.gl;
    this.env = env;
    this._setEnv(this.pMain, env);
    if (this.pChar) this._setEnv(this.pChar, env);
    const u = this.pMain.u;
    gl.useProgram(this.pMain.prog);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uReflStr, this.reflectOn ? 0.62 : 0.0);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1i(u.uRefl, 0);
  }

  // تحميل أطالس الماتيريال (WebP) وبناء texture array لكل نوع
  loadMaterials(urlC, urlN, layers) {
    const gl = this.gl;
    const N = layers || 8;
    const make = (url) => new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const S = Math.max(1, Math.round(img.height / N));   // مقاس البلاطة من الأطلس نفسه
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
        gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, S, S, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, S);
        for (let i = 0; i < N; i++) {
          gl.pixelStorei(gl.UNPACK_SKIP_ROWS, i * S);
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
        }
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
        res(t);
      };
      img.onerror = () => res(null);
      img.src = url;
    });
    return Promise.all([make(urlC), make(urlN)]).then(([c, n]) => {
      if (!c || !n) return false;
      this.matC = c; this.matN = n;
      const u = this.pMain.u;
      gl.useProgram(this.pMain.prog);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, c);
      gl.uniform1i(u.uMatC, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, n);
      gl.uniform1i(u.uMatN, 2);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(u.uMatOn, 1.0);
      // مقاس البلاطة بالمتر لكل مادة (أكبر = بلاطة أصغر)
      gl.uniform1fv(u.uMatScale, MAT_SCALE);
      this.matReady = true;
      return true;
    });
  }

  // سماء حقيقية (HDRI متحوّل لـequirect صغير) للضوء المحيط
  loadSky(url) {
    const gl = this.gl;
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        const u = this.pMain.u;
        gl.useProgram(this.pMain.prog);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(u.uSky, 3);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1f(u.uSkyOn, 1.0);
        this.skyTex = t;
        res(true);
      };
      img.onerror = () => res(false);
      img.src = url;
    });
  }

  _setEnv(p, env) {
    const gl = this.gl, u = p.u;
    gl.useProgram(p.prog);
    const f3 = (n, v) => { if (u[n]) gl.uniform3fv(u[n], v); };
    const f1 = (n, v) => { if (u[n]) gl.uniform1f(u[n], v); };
    f3('uCam', env.camPos);
    f3('uSunDir', env.sunDir); f3('uSunCol', env.sunCol);
    f3('uSkyCol', env.skyCol); f3('uGndCol', env.gndCol);
    f3('uFogCol', env.fogCol); f1('uFogDensity', env.fogDensity);
    f3('uFlashPos', env.flashPos); f3('uFlashDir', env.flashDir); f3('uFlashCol', env.flashCol);
    f1('uFlashOn', env.flashOn); f1('uFlashInner', env.flashInner); f1('uFlashOuter', env.flashOuter);
    if (u.uPL) gl.uniform4fv(u.uPL, env.pointLights);
    if (u.uPLC) gl.uniform4fv(u.uPLC, env.pointCols);
    f3('uMuzPos', env.muzPos); f1('uMuzI', env.muzI);
  }

  _oldApplyEnv(env) {
    const gl = this.gl, u = this.pMain.u;
    gl.useProgram(this.pMain.prog);
    gl.uniform3fv(u.uCam, env.camPos);
    gl.uniform3fv(u.uSunDir, env.sunDir);
    gl.uniform3fv(u.uSunCol, env.sunCol);
    gl.uniform3fv(u.uSkyCol, env.skyCol);
    gl.uniform3fv(u.uGndCol, env.gndCol);
    gl.uniform3fv(u.uFogCol, env.fogCol);
    gl.uniform1f(u.uFogDensity, env.fogDensity);
    gl.uniform3fv(u.uFlashPos, env.flashPos);
    gl.uniform3fv(u.uFlashDir, env.flashDir);
    gl.uniform3fv(u.uFlashCol, env.flashCol);
    gl.uniform1f(u.uFlashOn, env.flashOn);
    gl.uniform1f(u.uFlashInner, env.flashInner);
    gl.uniform1f(u.uFlashOuter, env.flashOuter);
    gl.uniform4fv(u.uPL, env.pointLights);
    gl.uniform4fv(u.uPLC, env.pointCols);
    gl.uniform3fv(u.uMuzPos, env.muzPos);
    gl.uniform1f(u.uMuzI, env.muzI);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uReflStr, this.reflectOn ? 0.85 : 0.0);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1i(u.uRefl, 0);
  }

  ensureTargets() {
    if (!this.fbReady) {
      const cssW = this.canvas.clientWidth || window.innerWidth;
      const cssH = this.canvas.clientHeight || window.innerHeight;
      this.w = 0;
      this.resize(cssW, cssH);
    }
  }

  beginReflection() {
    const gl = this.gl;
    this.ensureTargets();
    if (!this.reflectOn || !this.fbReady) return false;
    // نفك ارتباط نسيج الانعكاس عشان ما يحصلش feedback loop
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.rw, this.rh);
    gl.clearColor(this.bgCol[0], this.bgCol[1], this.bgCol[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.frontFace(gl.CW);
    gl.useProgram(this.pMain.prog);
    gl.uniformMatrix4fv(this.pMain.u.uVP, false, this.vpReflect);
    gl.uniform1i(this.pMain.u.uClip, 1);
    this.curVP = this.vpReflect;
    return true;
  }

  endReflection() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.frontFace(gl.CCW);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fbTex);
    gl.useProgram(this.pMain.prog);
    gl.uniformMatrix4fv(this.pMain.u.uVP, false, this.vp);
    gl.uniform1i(this.pMain.u.uClip, 0);
    this.curVP = this.vp;
  }

  beginMain() {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fbTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(this.bgCol[0], this.bgCol[1], this.bgCol[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pMain.prog);
    gl.uniformMatrix4fv(this.pMain.u.uVP, false, this.vp);
    gl.uniform1i(this.pMain.u.uClip, 0);
    this.curVP = this.vp;
  }

  drawMesh(mesh, model, o) {
    if (!mesh) return;
    o = o || {};
    const gl = this.gl, u = this.pMain.u;
    gl.useProgram(this.pMain.prog);
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniform1i(u.uSkinned, o.skinned ? 1 : 0);
    if (o.skinned && o.parts) gl.uniformMatrix4fv(u.uParts, false, o.parts);
    gl.uniform1i(u.uMaterial, o.material || 0);
    gl.uniform1f(u.uShiny, o.shiny || 0.0);
    gl.uniform3fv(u.uTint, o.tint || WHITE);
    gl.uniform1f(u.uAdd, o.add || 0.0);
    gl.uniform3fv(u.uVM, o.vm ? VM_LIGHT : NO_LIGHT);
    if (o.raw) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); }
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    this.stats.dc++; this.stats.tri += mesh.count / 3;
    gl.bindVertexArray(null);
    if (o.raw) { gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }
  }

  drawChar(prim, inst, model, o) {
    if (!this.pChar) return;
    o = o || {};
    const gl = this.gl, u = this.pChar.u;
    gl.useProgram(this.pChar.prog);
    gl.uniformMatrix4fv(u.uVP, false, this.curVP || this.vp);
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniform1i(u.uBoneCount, inst && inst.boneTex ? inst.m.boneCount : 0);
    if (inst && inst.boneTex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, inst.boneTex);
      gl.uniform1i(u.uBones, 1);
    }
    gl.activeTexture(gl.TEXTURE0);
    if (prim.tex) {
      gl.bindTexture(gl.TEXTURE_2D, prim.tex);
      gl.uniform1i(u.uTex, 0);
      gl.uniform1i(u.uHasTex, 1);
    } else {
      gl.uniform1i(u.uHasTex, 0);
    }
    const bt = o.tint || WHITE;
    const pc = prim.color || WHITE;
    gl.uniform3f(u.uTint, bt[0] * pc[0], bt[1] * pc[1], bt[2] * pc[2]);
    gl.uniform1f(u.uAdd, o.add || 0.0);
    gl.uniform1f(u.uShiny, o.shiny === undefined ? 0.12 : o.shiny);
    gl.uniform3fv(u.uVM, o.vm ? VM_LIGHT : NO_LIGHT);
    gl.bindVertexArray(prim.vao);
    if (prim.indexed) gl.drawElements(gl.TRIANGLES, prim.count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(gl.TRIANGLES, 0, prim.count);
    this.stats.dc++; this.stats.tri += prim.count / 3;
    gl.bindVertexArray(null);
  }

  drawQuadBatch(batch, additive) {
    const gl = this.gl;
    if (!batch || batch.count === 0) return;
    gl.useProgram(this.pQuad.prog);
    gl.uniformMatrix4fv(this.pQuad.u.uVP, false, this.vp);
    if (additive) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    } else {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    batch.flush();
    gl.bindVertexArray(batch.vao);
    gl.drawArrays(gl.TRIANGLES, 0, batch.count);
    this.stats.dc++; this.stats.tri += batch.count / 3;
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
  }

  // خلفية السماء: نرسمها بلون الضباب مباشرة
  clearTo(fogCol) {
    const gl = this.gl;
    gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1);
  }
}
const WHITE = [1, 1, 1];
const NO_LIGHT = [0, 0, 0];
const VM_LIGHT = [2.2, 2.1, 1.95];

// ---------------------------------------------------------------------
//  5) دفعة مربعات: جزيئات، طلقات، وميض، بقع دم
// ---------------------------------------------------------------------
class QuadBatch {
  constructor(gl, maxQuads) {
    this.gl = gl;
    this.max = maxQuads;
    this.data = new Float32Array(maxQuads * 6 * 7);
    this.count = 0;
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const st = 7 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, st, 12);
    gl.bindVertexArray(null);
  }
  clear() { this.count = 0; }
  _push(x, y, z, c) {
    if (this.count >= this.max * 6) return;
    const i = this.count * 7;
    const d = this.data;
    d[i] = x; d[i + 1] = y; d[i + 2] = z;
    d[i + 3] = c[0]; d[i + 4] = c[1]; d[i + 5] = c[2]; d[i + 6] = c[3];
    this.count++;
  }
  // مستطيل في الفراغ بزوايا جاهزة
  rect(p0, p1, p2, p3, c) {
    this._push(p0[0], p0[1], p0[2], c);
    this._push(p1[0], p1[1], p1[2], c);
    this._push(p2[0], p2[1], p2[2], c);
    this._push(p0[0], p0[1], p0[2], c);
    this._push(p2[0], p2[1], p2[2], c);
    this._push(p3[0], p3[1], p3[2], c);
  }
  // مربع دايماً في مواجهة الكاميرا
  billboard(pos, size, c, cam, sizeY) {
    const fx = cam[0] - pos[0], fy = cam[1] - pos[1], fz = cam[2] - pos[2];
    const l = Math.hypot(fx, fy, fz) || 1;
    let rx = -fz / l, rz = fx / l; // متجه أفقي عمودي على الاتجاه
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ux = -rz * fy / l, uy = (rz * fx - rx * fz) / l, uz = rx * fy / l;
    const hx = size, hy = sizeY === undefined ? size : sizeY;
    const p0 = [pos[0] - rx * hx - ux * hy, pos[1] - uy * hy, pos[2] - rz * hx - uz * hy];
    const p1 = [pos[0] + rx * hx - ux * hy, pos[1] - uy * hy, pos[2] + rz * hx - uz * hy];
    const p2 = [pos[0] + rx * hx + ux * hy, pos[1] + uy * hy, pos[2] + rz * hx + uz * hy];
    const p3 = [pos[0] - rx * hx + ux * hy, pos[1] + uy * hy, pos[2] - rz * hx + uz * hy];
    this.rect(p0, p1, p2, p3, c);
  }
  flush() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * 7));
  }
}

// ---------------------------------------------------------------------
//  6) الصوت: كله متولّد بالكود (مفيش أي ملفات صوت)
// ---------------------------------------------------------------------
// =====================================================================
//  الأصوات: كلها تسجيلات حقيقية (CC0 / CC-BY) بتتحمّل بعد بداية اللعب
//  طبقات عشوائية + بانّنج مكاني + ريفيرب قصير للشارع
// =====================================================================
const SND_LIST = {
  pistol: ['gun/pistol_1', 'gun/pistol_2', 'gun/pistol_3'],
  rifle: ['gun/rifle_1', 'gun/rifle_2', 'gun/rifle_3'],
  shotgun: ['gun/shotgun_1', 'gun/shotgun_2'],
  smg: ['gun/smg_1', 'gun/smg_2'],
  sniper: ['gun/sniper_1', 'gun/rifle_2'],
  reload: ['mech/reload_1', 'mech/reload_2'],
  click: ['mech/click_1', 'mech/click_2'],
  shell: ['mech/shell_1'],
  step: ['foot/step_1', 'foot/step_2', 'foot/step_3', 'foot/step_4', 'foot/step_5'],
  grit: ['foot/grit_1', 'foot/grit_2'],
  growl: ['zom/growl_1', 'zom/growl_2', 'zom/growl_3', 'zom/growl_4', 'zom/growl_5', 'zom/growl_6'],
  scream: ['zom/scream_1', 'zom/scream_2', 'zom/scream_3'],
  zdeath: ['zom/death_1', 'zom/death_2'],
  zattack: ['zom/attack_1', 'zom/attack_2'],
  zhit: ['zom/hit_1', 'zom/hit_2'],
  meat: ['imp/meat_1', 'imp/meat_2'],
  metal: ['imp/metal_1'],
  stone: ['imp/stone_1'],
  wood: ['imp/wood_1'],
  expl: ['imp/expl_1', 'imp/expl_2'],
  glass: ['brk/glass_1', 'brk/glass_2'],
  debris: ['brk/debris_1', 'brk/debris_2'],
  amb: ['amb/street'],
  siren: ['amb/siren']
};

// ترتيب التحميل: الأهم الأول
const SND_ORDER = [
  'pistol', 'rifle', 'shotgun', 'smg', 'sniper', 'click', 'shell', 'reload',
  'step', 'grit', 'growl', 'scream', 'zhit', 'zdeath', 'zattack',
  'meat', 'expl', 'metal', 'stone', 'wood', 'glass', 'debris', 'siren', 'amb'
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.wet = null;
    this.volume = 0.8;
    this.muted = false;
    this.started = false;
    this.buf = Object.create(null);
    this.loading = false;
    this.loadedCount = 0;
    this.totalCount = 0;
    this.ambSrc = null;
    this.ambGain = null;
    this.sirenT = 40 + Math.random() * 50;
    this.debrisT = 20 + Math.random() * 40;
    this.base = 'audio/';
  }

  start() {
    if (this.started) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    // كومبريسور خفيف عشان الطلقات المتكررة متعملش كليب
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    // ريفيرب الشارع
    this.wet = this.ctx.createGain();
    this.wet.gain.value = 0.9;
    this.conv = this.ctx.createConvolver();
    this.conv.buffer = this._makeIR(1.7, 2.9);
    this.wet.connect(this.conv);
    this.conv.connect(this.master);
    this.started = true;
    this.loadAll();
  }

  // إمبالس صناعي قصير: نقرات من الحيطان + ذيل ناعم
  _makeIR(dur, decay) {
    const c = this.ctx, n = Math.max(1, Math.floor(c.sampleRate * dur));
    const b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        let v = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
        // انعكاسات أولى
        if (i === Math.floor(n * 0.045) || i === Math.floor(n * 0.09) || i === Math.floor(n * 0.16)) {
          v += (Math.random() < 0.5 ? -1 : 1) * 0.55 * (1 - t);
        }
        d[i] = v * 0.6;
      }
    }
    return b;
  }

  // تحميل تدريجي: الأهم الأول، والباقي في الخلفية
  async loadAll() {
    if (this.loading || !this.ctx) return;
    this.loading = true;
    const names = [];
    for (const g of SND_ORDER) for (const n of (SND_LIST[g] || [])) if (names.indexOf(n) < 0) names.push(n);
    this.totalCount = names.length;
    for (const n of names) {
      try {
        const res = await fetch(this.base + n + '.ogg');
        if (!res.ok) continue;
        const ab = await res.arrayBuffer();
        this.buf[n] = await this.ctx.decodeAudioData(ab);
        this.loadedCount++;
      } catch (e) { /* ملف ناقص؟ نكمل */ }
      if (n === 'expl' || n === 'siren') this.ambientStart();
    }
    this.ambientStart();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = this.muted ? 0 : v;
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  // مكان السماع (الكاميرا)
  setListener(pos, yaw) {
    if (!this.ctx) return;
    const L = this.ctx.listener;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (L.positionX) {
      L.positionX.value = pos[0]; L.positionY.value = pos[1]; L.positionZ.value = pos[2];
      L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz;
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else {
      L.setPosition(pos[0], pos[1], pos[2]);
      L.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  // تشغيل صوت من مجموعة
  play(group, o) {
    o = o || {};
    if (!this.started || !this.ctx) return null;
    const list = SND_LIST[group];
    if (!list) return null;
    let name = null;
    if (o.file && this.buf[o.file]) name = o.file;
    if (!name) {
      const ready = list.filter((n) => this.buf[n]);
      if (!ready.length) return null;
      name = ready[(Math.random() * ready.length) | 0];
    }
    const b = this.buf[name];
    if (!b) return null;
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = b;
    const pv = o.pvar === undefined ? 0.045 : o.pvar;
    src.playbackRate.value = clamp((o.pitch || 1) * (1 + (Math.random() * 2 - 1) * pv), 0.25, 4);
    const g = c.createGain();
    g.gain.value = o.vol === undefined ? 1 : o.vol;
    src.connect(g);
    let node = g;
    if (o.pos) {
      const p = c.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = o.ref || 3.5;
      p.maxDistance = o.max || 90;
      p.rolloffFactor = o.roll || 1.15;
      if (p.positionX) {
        p.positionX.value = o.pos[0]; p.positionY.value = o.pos[1]; p.positionZ.value = o.pos[2];
      } else { p.setPosition(o.pos[0], o.pos[1], o.pos[2]); }
      g.connect(p);
      node = p;
    } else if (o.pan !== undefined) {
      const p = c.createStereoPanner();
      p.pan.value = clamp(o.pan, -1, 1);
      g.connect(p);
      node = p;
    }
    node.connect(this.master);
    const rev = o.rev === undefined ? 0.16 : o.rev;
    if (rev > 0 && this.wet) {
      const s = c.createGain();
      s.gain.value = rev;
      node.connect(s);
      s.connect(this.wet);
    }
    const off = o.offset || (o.jitter ? Math.random() * Math.min(0.15, b.duration * 0.3) : 0);
    if (off) src.start(t, off); else src.start(t);
    return src;
  }

  // ---- واجهة اللعبة (نفس الأسماء القديمة) ----
  shot(kind, pan) {
    const g = SND_LIST[kind] ? kind : 'pistol';
    this.play(g, { vol: g === 'shotgun' ? 1.0 : (g === 'sniper' ? 1.0 : 0.82), pan, rev: 0.42, pvar: 0.055 });
    this.play('shell', { vol: 0.16, pan, pitch: rand(0.85, 1.2), delay: 0.14, rev: 0.03 });
  }
  dryFire() { this.play('click', { vol: 0.32, pitch: 1.5, rev: 0.02 }); }
  reloadClick(stage) {
    if (stage) this.play('reload', { vol: 0.62, rev: 0.06, pvar: 0.02 });
    else this.play('click', { vol: 0.45, pitch: 0.95, rev: 0.04 });
  }
  hitmark(head) { this.play('click', { vol: head ? 0.22 : 0.14, pitch: head ? 2.1 : 1.7, rev: 0 }); }
  flesh(pan, vol, pos) { this.play('meat', { vol: 0.55 * (vol === undefined ? 1 : vol), pan, pos, rev: 0.12, pvar: 0.08 }); }
  growl(pan, vol, pos) {
    this.play('growl', { vol: 0.5 * (vol === undefined ? 1 : vol), pan, pos, ref: 4, roll: 1.3, rev: 0.3, jitter: true });
  }
  scream(pos, vol) { this.play('scream', { vol: 0.62 * (vol === undefined ? 1 : vol), pos, rev: 0.34, jitter: true }); }
  zAttack(pos, vol) { this.play('zattack', { vol: 0.6 * (vol === undefined ? 1 : vol), pos, rev: 0.18 }); }
  zHit(pos, vol) { this.play('zhit', { vol: 0.55 * (vol === undefined ? 1 : vol), pos, rev: 0.14, pvar: 0.09 }); }
  zDeath(pos, vol) { this.play('zdeath', { vol: 0.7 * (vol === undefined ? 1 : vol), pos, rev: 0.3, jitter: true }); }
  step(pan, vol, wet) {
    this.play('step', { vol: 0.45 * (vol === undefined ? 1 : vol), pan, rev: 0.1, pvar: 0.09 });
    if (wet) this.play('grit', { vol: 0.22 * (vol === undefined ? 1 : vol), pan, rev: 0.08, pvar: 0.1 });
  }
  explosion(pan, pos) {
    this.play('expl', { vol: 1.0, pan, pos, rev: 0.55, pvar: 0.05 });
    this.play('debris', { vol: 0.45, pan, pos, delay: 0.06, rev: 0.4, pvar: 0.1 });
  }
  glassBreak(pos) { this.play('glass', { vol: 0.55, pos, rev: 0.3, pvar: 0.07 }); }
  impact(kind, pos) {
    const g = (kind === 'metal' || kind === 'stone' || kind === 'wood') ? kind : 'stone';
    this.play(g, { vol: 0.42, pos, rev: 0.2, pvar: 0.08 });
  }
  pickup() { this.play('click', { vol: 0.3, pitch: 1.35, rev: 0.02 }); }
  powerup() {
    this.play('click', { vol: 0.3, pitch: 1.1, rev: 0.04 });
    this.play('shell', { vol: 0.26, pitch: 1.5, delay: 0.09, rev: 0.04 });
  }
  waveStart() { this.play('siren', { vol: 0.5, rev: 0.6, pitch: 0.92 }); }
  waveClear() { this.play('metal', { vol: 0.4, pitch: 1.15, rev: 0.3 }); }
  hurt() { this.play('meat', { vol: 0.7, pitch: 0.9, rev: 0.12 }); }
  death() {
    this.play('zdeath', { vol: 0.85, rev: 0.35 });
    this.play('debris', { vol: 0.3, pitch: 0.8, delay: 0.05, rev: 0.3 });
  }

  // أمبينس الشارع + أحداث بعيدة عشوائية
  ambientStart() {
    if (!this.started || this.ambOn) return;
    const b = this.buf['amb/street'];
    if (!b) return;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = b; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1400; f.Q.value = 0.4;
    const g = c.createGain(); g.gain.value = 0.0;
    src.connect(f); f.connect(g); g.connect(this.master);
    const wet = c.createGain(); wet.gain.value = 0.25;
    g.connect(wet); wet.connect(this.wet);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.045;
    const lg = c.createGain(); lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(g.gain);
    src.start(); lfo.start();
    g.gain.setTargetAtTime(0.16, c.currentTime, 3.0);
    this.ambSrc = src; this.ambGain = g; this.ambOn = true;
  }

  // بيتنادى كل فريم: أحداث بعيدة + تحديث مكان السماع
  update(dt, pos, yaw) {
    if (!this.started) return;
    this.setListener(pos, yaw);
    this.sirenT -= dt;
    if (this.sirenT <= 0) {
      this.sirenT = 55 + Math.random() * 70;
      const pan = Math.random() * 2 - 1;
      this.play('siren', { vol: 0.22 + Math.random() * 0.12, pan, rev: 0.7, pitch: rand(0.85, 1.0) });
    }
    this.debrisT -= dt;
    if (this.debrisT <= 0) {
      this.debrisT = 22 + Math.random() * 45;
      const pan = Math.random() * 2 - 1;
      this.play('debris', { vol: 0.16 + Math.random() * 0.1, pan, rev: 0.55, pitch: rand(0.8, 1.1) });
    }
  }
}

// ---------------------------------------------------------------------
//  7) المدخلات: كيبورد + ماوس + لمس
// ---------------------------------------------------------------------
class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = Object.create(null);
    this.mdx = 0; this.mdy = 0;
    this.left = false; this.right = false;
    this.locked = false;
    this.onLockChange = null;
    this.wheel = 0;
    // كشف حقيقي للمس (مش user agent) + إمكانية تحكم يدوي من الإعدادات
    this.inputMode = 'auto';       // auto | touch | kbm
    this.isTouch = false;
    this.touchMove = { x: 0, y: 0 };
    this.touchFire = false;
    this.touchAds = false;
    this.touchJump = false;
    this.detectTouch();
    // نعيد التقييم لو الشاشة اتغيرت أو الجهاز اتلف
    const redetect = () => { this.detectTouch(); if (this.onInputModeChange) this.onInputModeChange(); };
    window.addEventListener('resize', redetect);
    window.addEventListener('orientationchange', () => setTimeout(redetect, 120));
    try {
      const mq = window.matchMedia('(pointer: coarse)');
      if (mq.addEventListener) mq.addEventListener('change', redetect);
      else if (mq.addListener) mq.addListener(redetect);
    } catch (e) { }
    this._bind();
  }

  _bind() {
    const k = (e) => e.code;
    window.addEventListener('keydown', (e) => {
      this.keys[k(e)] = true;
      if (['Tab', 'Space', 'KeyR', 'ShiftLeft', 'ControlLeft'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys[k(e)] = false; });
    window.addEventListener('blur', () => { this.keys = Object.create(null); this.left = false; this.right = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mdx += e.movementX || 0;
      this.mdy += e.movementY || 0;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 0) this.left = true;
      if (e.button === 2) this.right = true;
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.left = false;
      if (e.button === 2) this.right = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = (document.pointerLockElement === this.canvas);
      if (!this.locked) { this.left = false; this.right = false; }
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  // هل الجهاز لمس؟ media query + ontouchstart + maxTouchPoints
  detectTouch() {
    let coarse = false, anyFine = false;
    try {
      coarse = window.matchMedia('(pointer: coarse)').matches;
      anyFine = window.matchMedia('(any-pointer: fine)').matches;
    } catch (e) { }
    const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
    // جهاز لمس حقيقي: مؤشر خشن + لمس متاح، أو لمس من غير أي مؤشر دقيق
    const auto = (coarse && hasTouch) || (hasTouch && !anyFine);
    if (this.inputMode === 'touch') this.isTouch = true;
    else if (this.inputMode === 'kbm') this.isTouch = false;
    else this.isTouch = auto;
    return this.isTouch;
  }

  requestLock() {
    if (this.isTouch) return;
    if (this.canvas.requestPointerLock) this.canvas.requestPointerLock();
  }
  exitLock() { if (document.exitPointerLock) document.exitPointerLock(); }
  consumeMouse() {
    const d = { x: this.mdx, y: this.mdy };
    this.mdx = 0; this.mdy = 0;
    return d;
  }
  consumeWheel() { const w = this.wheel; this.wheel = 0; return w; }
  down(code) { return !!this.keys[code]; }
}
// === PART4 ===
