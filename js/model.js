// =====================================================================
//  model.js — قارئ ملفات GLB + تحريك الهياكل العظمية (skinning)
//  مكتوب من الصفر: قراءة الملف، العظام، الأنيميشنات، ورسم على الـ GPU.
// =====================================================================
'use strict';

// ---------------------------------------------------------------------
//  1) قراءة ملف GLB
// ---------------------------------------------------------------------
function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('مش ملف GLB');
  let off = 12, json = null, bin = null;
  while (off < dv.byteLength) {
    const len = dv.getUint32(off, true);
    const type = dv.getUint32(off + 4, true);
    const data = new Uint8Array(buf, off + 8, len);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(data));
    else if (type === 0x004E4942) bin = data;
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  return { json, bin };
}

const COMP = {
  5120: { size: 1, get: (dv, o) => dv.getInt8(o), arr: Int8Array },
  5121: { size: 1, get: (dv, o) => dv.getUint8(o), arr: Uint8Array },
  5122: { size: 2, get: (dv, o) => dv.getInt16(o, true), arr: Int16Array },
  5123: { size: 2, get: (dv, o) => dv.getUint16(o, true), arr: Uint16Array },
  5125: { size: 4, get: (dv, o) => dv.getUint32(o, true), arr: Uint32Array },
  5126: { size: 4, get: (dv, o) => dv.getFloat32(o, true), arr: Float32Array }
};
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(gltf, bin, idx) {
  const a = gltf.accessors[idx];
  const n = NCOMP[a.type];
  const out = new Float32Array(a.count * n);
  if (a.bufferView === undefined) return out;
  const bv = gltf.bufferViews[a.bufferView];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || 0;
  const c = COMP[a.componentType];
  const dv = new DataView(bin.buffer, bin.byteOffset);
  const elemSize = c.size * n;
  const step = stride || elemSize;
  // KHR_mesh_quantization: الأرقام الصحيحة المطبَّعة ترجع لمجال -1..1 أو 0..1
  const nrm = a.normalized ? (a.componentType === 5120 ? 127 : a.componentType === 5121 ? 255
    : a.componentType === 5122 ? 32767 : a.componentType === 5123 ? 65535 : 0) : 0;
  for (let i = 0; i < a.count; i++) {
    const base = start + i * step;
    for (let k = 0; k < n; k++) {
      let v = c.get(dv, base + k * c.size);
      if (nrm) v = Math.max(v / nrm, -1);
      out[i * n + k] = v;
    }
  }
  return out;
}

function readIndices(gltf, bin, idx) {
  const a = gltf.accessors[idx];
  const bv = gltf.bufferViews[a.bufferView];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const c = COMP[a.componentType];
  const dv = new DataView(bin.buffer, bin.byteOffset);
  const out = new Uint32Array(a.count);
  for (let i = 0; i < a.count; i++) out[i] = c.get(dv, start + i * c.size);
  return out;
}

// ---------------------------------------------------------------------
//  2) شيدر المجسمات الحقيقية (عظام + خامة)
// ---------------------------------------------------------------------
const VS_CHAR = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aJoints;
layout(location=4) in vec4 aWeights;
uniform mat4 uVP;
uniform mat4 uModel;
uniform highp sampler2D uBones;
uniform int uBoneCount;
out vec3 vWorld; out vec3 vNrm; out vec2 vUV;
void main(){
  mat4 skin = mat4(0.0);
  if(uBoneCount > 0){
    int base = int(aJoints.x + 0.5) * 4;
    for(int i=0;i<4;i++){
      float w = (i==0)? aWeights.x : (i==1)? aWeights.y : (i==2)? aWeights.z : aWeights.w;
      int b = int((i==0)? aJoints.x : (i==1)? aJoints.y : (i==2)? aJoints.z : aJoints.w);
      if(w > 0.0001){
        int o = b * 4;
        mat4 m = mat4(
          texelFetch(uBones, ivec2(o+0,0), 0),
          texelFetch(uBones, ivec2(o+1,0), 0),
          texelFetch(uBones, ivec2(o+2,0), 0),
          texelFetch(uBones, ivec2(o+3,0), 0)
        );
        skin += m * w;
      }
    }
    if(skin[3][3] == 0.0) skin = mat4(1.0);
  } else {
    skin = mat4(1.0);
  }
  vec4 wp = uModel * (skin * vec4(aPos, 1.0));
  vWorld = wp.xyz;
  vNrm = normalize(mat3(uModel) * (mat3(skin) * aNrm));
  vUV = aUV;
  gl_Position = uVP * wp;
}`;

const FS_CHAR = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNrm; in vec2 vUV;
out vec4 o;
uniform sampler2D uTex;
uniform int uHasTex;
uniform vec3 uTint;
uniform float uAdd;
uniform vec3 uCam;
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol;
uniform vec3 uFogCol; uniform float uFogDensity;
uniform vec3 uFlashPos, uFlashDir, uFlashCol;
uniform float uFlashOn, uFlashInner, uFlashOuter;
uniform vec4 uPL[4];
uniform vec4 uPLC[4];
uniform vec3 uMuzPos; uniform float uMuzI;
uniform float uShiny;
uniform vec3 uVM;
void main(){
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vWorld);
  vec3 albedo = uHasTex == 1 ? texture(uTex, vUV).rgb : vec3(0.5);
  albedo = pow(albedo, vec3(2.2)) * uTint;
  float ao = 1.0;
  vec3 amb = mix(uGndCol, uSkyCol, N.y*0.5+0.5) * ao;
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 col = albedo * (amb + uSunCol*ndl*ao);
  vec3 H = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(N,H),0.0), 40.0) * uShiny * ndl * 0.5;
  if(uFlashOn > 0.0){
    vec3 Lv = uFlashPos - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float cone = smoothstep(uFlashOuter, uFlashInner, dot(-L, uFlashDir));
    float atten = 1.0/(1.0 + 0.025*d + 0.010*d*d);
    col += albedo * uFlashCol * cone * atten * max(dot(N,L),0.0) * uFlashOn;
    vec3 Hf = normalize(L+V);
    col += uFlashCol * pow(max(dot(N,Hf),0.0), 26.0) * uShiny * cone * atten * uFlashOn * 0.4;
  }
  for(int i=0;i<4;i++){
    float rad = uPL[i].w;
    if(rad <= 0.0) continue;
    vec3 Lv = uPL[i].xyz - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float atten = clamp(1.0 - d/rad, 0.0, 1.0); atten *= atten;
    col += albedo * uPLC[i].rgb * uPLC[i].a * atten * max(dot(N,L),0.0);
  }
  {
    vec3 Lv = uMuzPos - vWorld; float d = length(Lv); vec3 L = Lv/max(d,0.001);
    float atten = clamp(1.0 - d/16.0, 0.0, 1.0); atten *= atten;
    col += albedo * vec3(1.0,0.72,0.32) * uMuzI * atten * max(dot(N,L),0.0);
  }
  col += albedo * uVM * (0.65 + 0.35*N.y);
  float dist = length(uCam - vWorld);
  float f = 1.0 - exp(-uFogDensity*uFogDensity*dist*dist);
  col = mix(col, uFogCol, clamp(f, 0.0, 1.0));
  col += uAdd;
  o = vec4(pow(clamp(col,0.0,1.0), vec3(1.0/2.2)), 1.0);
}`;

// ---------------------------------------------------------------------
//  3) نموذج محمّل
// ---------------------------------------------------------------------
class GLModel {
  constructor() {
    this.prims = [];        // {vao, count, tex}
    this.nodes = [];        // {name, parent, t, r, s, children}
    this.skins = [];        // {joints, ibm}
    this.clips = {};        // name -> {channels, samplers}
    this.boneCount = 0;
    this.height = 1.8;
    this.bmin = [1e9, 1e9, 1e9];
    this.bmax = [-1e9, -1e9, -1e9];
    this.unitScale = 1;
    this.yOffset = 0;
    this.loaded = false;
  }

  async load(gl, url, texUrl, opts) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('مش قادر أحمّل ' + url);
    const buf = await res.arrayBuffer();
    const { json, bin } = parseGLB(buf);
    this.json = json;
    const g = json;

    // العقد
    const nodes = g.nodes.map((n, i) => ({
      name: n.name || ('node' + i),
      parent: -1,
      t: n.translation ? n.translation.slice() : [0, 0, 0],
      r: n.rotation ? n.rotation.slice() : [0, 0, 0, 1],
      s: n.scale ? n.scale.slice() : [1, 1, 1],
      matrix: n.matrix ? n.matrix.slice() : null,
      children: n.children ? n.children.slice() : [],
      mesh: n.mesh === undefined ? -1 : n.mesh,
      skin: n.skin === undefined ? -1 : n.skin
    }));
    nodes.forEach((n, i) => n.children.forEach(c => nodes[c].parent = i));
    this.nodes = nodes;

    // الهياكل العظمية
    for (const sk of (g.skins || [])) {
      const ibm = sk.inverseBindMatrices !== undefined ? readAccessor(g, bin, sk.inverseBindMatrices) : null;
      this.skins.push({ joints: sk.joints.slice(), ibm });
      this.boneCount = Math.max(this.boneCount, sk.joints.length);
    }

    // الصور
    const textures = [];
    for (let i = 0; i < (g.textures || []).length; i++) {
      const t = g.textures[i];
      // بعض الملفات بتحط الصورة جوه extension (EXT_texture_webp / KHR_texture_basisu)
      const ex = t.extensions || {};
      const srcIdx = t.source !== undefined ? t.source
        : (ex.EXT_texture_webp ? ex.EXT_texture_webp.source
        : (ex.KHR_texture_basisu ? ex.KHR_texture_basisu.source : undefined));
      const img = srcIdx !== undefined ? g.images[srcIdx] : null;
      if (!img) { textures.push(null); continue; }
      let tex = null;
      try {
        let blob;
        if (img.bufferView !== undefined) {
          const bv = g.bufferViews[img.bufferView];
          const start = bv.byteOffset || 0;
          blob = new Blob([new Uint8Array(bin.buffer, bin.byteOffset + start, bv.byteLength)], { type: img.mimeType || 'image/png' });
        } else if (img.uri && img.uri.startsWith('data:')) {
          const b64 = img.uri.split(',')[1];
          const raw = atob(b64);
          const arr = new Uint8Array(raw.length);
          for (let k = 0; k < raw.length; k++) arr[k] = raw.charCodeAt(k);
          blob = new Blob([arr], { type: 'image/png' });
        }
        if (blob) {
          window.__texDbg = window.__texDbg || [];
          window.__texDbg.push({ i, mime: img.mimeType, bytes: blob.size, bv: img.bufferView });
          window.__texStep = 'bitmap';
          const bmp = await createImageBitmap(blob);
          window.__texStep = 'upload';
          tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.generateMipmap(gl.TEXTURE_2D);
          bmp.close && bmp.close();
        }
      } catch (e) { console.warn('texture fail', (e && e.name) + ': ' + (e && e.message) + ' | step=' + (window.__texStep || '?')); }
      textures.push(tex);
    }

    // مصفوفات العقد العالمية — المجسمات اللي مش بالعظام (زي الأسلحة) بتحتاجها
    const trsMat = (t, q, sc) => {
      const x = q[0], y = q[1], z = q[2], w = q[3];
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2;
      const yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      const sx = sc[0], sy = sc[1], sz = sc[2];
      return new Float32Array([
        (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
        (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
        (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
        t[0], t[1], t[2], 1
      ]);
    };
    const mul4 = (a, b) => {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    };
    const _world = new Array(nodes.length).fill(null);
    const nodeWorld = (i) => {
      if (i < 0 || i >= nodes.length) return null;
      if (_world[i]) return _world[i];
      const n = nodes[i];
      const loc = n.matrix ? new Float32Array(n.matrix) : trsMat(n.t, n.r, n.s);
      const par = n.parent >= 0 ? nodeWorld(n.parent) : null;
      _world[i] = par ? mul4(par, loc) : loc;
      return _world[i];
    };
    const meshNode = {};
    nodes.forEach((n, i) => { if (n.mesh >= 0 && meshNode[n.mesh] === undefined) meshNode[n.mesh] = i; });
    // عقدة -> رقمها في قائمة عظام أول سكين (عشان المجسمات الثابتة المربوطة بعظمة)
    const jointNodeToSlot = {};
    (this.skins[0] ? this.skins[0].joints : []).forEach((nd, i) => { jointNodeToSlot[nd] = i; });
    const attachOf = (nodeIdx) => {
      let nd = nodeIdx;
      while (nd >= 0) {
        if (jointNodeToSlot[nd] !== undefined) return nd;
        nd = nodes[nd].parent;
      }
      return -1;
    };

    // المجسمات
    let mi = -1;
    for (const m of (g.meshes || [])) {
      mi++;
      for (const pr of m.primitives) {
        const attrs = pr.attributes;
        const pos = readAccessor(g, bin, attrs.POSITION);
        const nrm = attrs.NORMAL !== undefined ? readAccessor(g, bin, attrs.NORMAL) : null;
        const uv = attrs.TEXCOORD_0 !== undefined ? readAccessor(g, bin, attrs.TEXCOORD_0) : null;
        const joints = attrs.JOINTS_0 !== undefined ? readAccessor(g, bin, attrs.JOINTS_0) : null;
        const weights = attrs.WEIGHTS_0 !== undefined ? readAccessor(g, bin, attrs.WEIGHTS_0) : null;
        const idx = pr.indices !== undefined ? readIndices(g, bin, pr.indices) : null;
        const vcount = pos.length / 3;
        // مصفوفة العقدة: بتتطبق على المجسمات اللي مش بالعظام (الأسلحة مثلاً)
        const nmat = joints ? null : (meshNode[mi] !== undefined ? nodeWorld(meshNode[mi]) : null);
        // حدود المجسم
        for (let i = 0; i < pos.length; i += 3) {
          let x = pos[i], y = pos[i + 1], z = pos[i + 2];
          if (nmat) {
            const tx = nmat[0] * x + nmat[4] * y + nmat[8] * z + nmat[12];
            const ty = nmat[1] * x + nmat[5] * y + nmat[9] * z + nmat[13];
            const tz = nmat[2] * x + nmat[6] * y + nmat[10] * z + nmat[14];
            x = tx; y = ty; z = tz;
          }
          if (x < this.bmin[0]) this.bmin[0] = x;
          if (y < this.bmin[1]) this.bmin[1] = y;
          if (z < this.bmin[2]) this.bmin[2] = z;
          if (x > this.bmax[0]) this.bmax[0] = x;
          if (y > this.bmax[1]) this.bmax[1] = y;
          if (z > this.bmax[2]) this.bmax[2] = z;
        }

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const mk = (data, loc, comps) => {
          if (!data) return;
          const b = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, comps, gl.FLOAT, false, 0, 0);
        };
        mk(pos, 0, 3);
        mk(nrm, 1, 3);
        mk(uv, 2, 2);
        mk(joints, 3, 4);
        mk(weights, 4, 4);
        let count = vcount;
        if (idx) {
          const ib = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
          count = idx.length;
        }
        gl.bindVertexArray(null);
        const matIdx = pr.material !== undefined ? g.materials[pr.material] : null;
        let tex = null;
        if (matIdx && matIdx.pbrMetallicRoughness && matIdx.pbrMetallicRoughness.baseColorTexture) {
          tex = textures[matIdx.pbrMetallicRoughness.baseColorTexture.index] || null;
        } else if (textures.length) {
          tex = textures[0];
        }
        const bcf = (matIdx && matIdx.pbrMetallicRoughness && matIdx.pbrMetallicRoughness.baseColorFactor) || [1, 1, 1, 1];
        const rec = { vao, count, indexed: !!idx, tex, color: [bcf[0], bcf[1], bcf[2]], mat: pr.material === undefined ? 0 : pr.material, nodeMat: nmat };
        // بنحتفظ بالرؤوس الخام للأسلحة بس (مش للزومبي) عشان نحسب الحدود الحقيقية بعد العظام
        if (opts && opts.keepSkin) { rec.pos = pos; rec.joints = joints; rec.weights = weights; }
        // مجسم ثابت مربوط بعظمة: بيتحرك مع العظمة وقت الأنيميشن
        if (!joints && nmat && meshNode[mi] !== undefined) {
          const anc = attachOf(meshNode[mi]);
          if (anc >= 0) {
            rec.boneAttach = { node: anc, invBind: M4.invert(M4.create(), nodeWorld(anc)) };
          }
        }
        this.prims.push(rec);
      }
    }

    // الأنيميشنات
    for (const a of (g.animations || [])) {
      const channels = [];
      for (const ch of a.channels) {
        const s = a.samplers[ch.sampler];
        channels.push({
          node: ch.target.node,
          path: ch.target.path,
          times: readAccessor(g, bin, s.input),
          values: readAccessor(g, bin, s.output),
          interp: s.interpolation || 'LINEAR'
        });
      }
      this.clips[a.name || ('clip' + Object.keys(this.clips).length)] = { channels };
    }

    // خامة خارجية (JPEG) بدل اللي جوه الملف
    if (texUrl) {
      const urls = Array.isArray(texUrl) ? texUrl : [texUrl];
      const loadTex = (u) => new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => {
          const t = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.generateMipmap(gl.TEXTURE_2D);
          res(t);
        };
        img.onerror = rej;
        img.src = u;
      });
      try {
        const texs = [];
        for (const u of urls) { try { texs.push(await loadTex(u)); } catch (e) { texs.push(null); } }
        for (const pr of this.prims) {
          pr.tex = texs[pr.mat] || texs[0] || null;
        }
      } catch (e) { console.warn('tex fail', e); }
    }
    if (false) {
      try {
        const tex = await new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => {
            const t = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.generateMipmap(gl.TEXTURE_2D);
            res(t);
          };
          img.onerror = rej;
          img.src = texUrl;
        });
        for (const pr of this.prims) pr.tex = tex;
      } catch (e) { console.warn('tex fail', e); }
    }

    // تحجيم تلقائي لطول 1.8 متر
    const h = this.bmax[1] - this.bmin[1];
    this.height = h;
    if (h > 0.0001) this.unitScale = 1.8 / h;
    // المجسمات اللي فيها هيكل عضمي (Mixamo) أصلها واقف على الأرض في مساحة النود،
    // فما ينفعش نرفعها بالـbbox الخام (ده كان بيخلي الزومبي يطير في الهوا)
    this.yOffset = this.boneCount > 0 ? 0 : -this.bmin[1] * this.unitScale;
    this.loaded = true;
    return this;
  }
}

// ---------------------------------------------------------------------
//  4) حساب المصفوفات
// ---------------------------------------------------------------------
function mat4FromTRS(out, t, r, s) {
  const x = r[0], y = r[1], z = r[2], w = r[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  out[0] = (1 - (yy + zz)) * s[0];
  out[1] = (xy + wz) * s[0];
  out[2] = (xz - wy) * s[0];
  out[3] = 0;
  out[4] = (xy - wz) * s[1];
  out[5] = (1 - (xx + zz)) * s[1];
  out[6] = (yz + wx) * s[1];
  out[7] = 0;
  out[8] = (xz + wy) * s[2];
  out[9] = (yz - wx) * s[2];
  out[10] = (1 - (xx + yy)) * s[2];
  out[11] = 0;
  out[12] = t[0]; out[13] = t[1]; out[14] = t[2]; out[15] = 1;
  return out;
}

function slerp(out, a, b, t) {
  let ax = a[0], ay = a[1], az = a[2], aw = a[3];
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let cos = ax * bx + ay * by + az * bz + aw * bw;
  if (cos < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; cos = -cos; }
  let k0, k1;
  if (cos > 0.9995) { k0 = 1 - t; k1 = t; }
  else {
    const th = Math.acos(cos), sn = Math.sin(th);
    k0 = Math.sin((1 - t) * th) / sn;
    k1 = Math.sin(t * th) / sn;
  }
  out[0] = ax * k0 + bx * k1;
  out[1] = ay * k0 + by * k1;
  out[2] = az * k0 + bz * k1;
  out[3] = aw * k0 + bw * k1;
  return out;
}

// ---------------------------------------------------------------------
//  5) كائن متحرك: بيمسك موديل ويلعب أنيميشن
// ---------------------------------------------------------------------
class CharInstance {
  constructor(model) {
    this.m = model;
    this.nodes = model.nodes.map(n => ({
      t: n.t.slice(), r: n.r.slice(), s: n.s.slice()
    }));
    this.world = model.nodes.map(() => M4.create());
    this.bones = new Float32Array(Math.max(1, model.boneCount) * 16);
    this.prevBones = new Float32Array(this.bones.length);
    this.clip = null;
    this.clipName = '';
    this.time = 0;
    this.rate = 1;
    this.blend = 1;
    this.blendSpeed = 5;
    this.boneTex = null;
    this.boneData = new Float32Array(Math.max(1, model.boneCount) * 16);
  }

  play(name, blendSpeed) {
    if (!this.m.clips[name] || this.clipName === name) return;
    this.prevBones.set(this.bones);
    this.clipName = name;
    this.clip = this.m.clips[name];
    this.time = 0;
    this.blend = 0;
    this.blendSpeed = blendSpeed || 6;
  }

  update(dt, gl) {
    // مفيش أنيميشن؟ (زي دراعات المسدس) بنحسب وضع البايند بوست برضه
    // عشان العظام تتحسب والمجسم يترسم في مكانه الصح
    const clip = this.clip;
    if (clip) {
      this.time += dt * (this.rate || 1);
      // نرجع لبداية الأنيميشن لو خلص (ما عدا الموت)
      let dur = 0;
      for (const ch of clip.channels) {
        const t = ch.times;
        if (t.length) dur = Math.max(dur, t[t.length - 1]);
      }
      this.duration = dur;
      if (this.time > dur && this.loop !== false) this.time = this.time % Math.max(0.001, dur);
    }

    // نصفّر التحويلات لأنيميشن
    const nd = this.nodes;
    for (let i = 0; i < nd.length; i++) {
      const n = this.m.nodes[i];
      nd[i].t[0] = n.t[0]; nd[i].t[1] = n.t[1]; nd[i].t[2] = n.t[2];
      nd[i].r[0] = n.r[0]; nd[i].r[1] = n.r[1]; nd[i].r[2] = n.r[2]; nd[i].r[3] = n.r[3];
      nd[i].s[0] = n.s[0]; nd[i].s[1] = n.s[1]; nd[i].s[2] = n.s[2];
    }

    // نطبّق قنوات الأنيميشن
    for (const ch of (clip ? clip.channels : [])) {
      const t = ch.times, v = ch.values;
      if (!t.length) continue;
      const n = nd[ch.node];
      if (!n) continue;
      // بحث عن المفتاح
      let i1 = 1;
      while (i1 < t.length && t[i1] < this.time) i1++;
      if (i1 >= t.length) i1 = t.length - 1;
      const i0 = Math.max(0, i1 - 1);
      const t0 = t[i0], t1 = t[i1];
      const f = t1 > t0 ? clamp((this.time - t0) / (t1 - t0), 0, 1) : 0;
      if (ch.path === 'translation') {
        for (let k = 0; k < 3; k++) n.t[k] = lerp(v[i0 * 3 + k], v[i1 * 3 + k], f);
      } else if (ch.path === 'rotation') {
        const a = [v[i0 * 4], v[i0 * 4 + 1], v[i0 * 4 + 2], v[i0 * 4 + 3]];
        const b = [v[i1 * 4], v[i1 * 4 + 1], v[i1 * 4 + 2], v[i1 * 4 + 3]];
        const out = [0, 0, 0, 0];
        slerp(out, a, b, f);
        n.r[0] = out[0]; n.r[1] = out[1]; n.r[2] = out[2]; n.r[3] = out[3];
      } else if (ch.path === 'scale') {
        for (let k = 0; k < 3; k++) n.s[k] = lerp(v[i0 * 3 + k], v[i1 * 3 + k], f);
      }
    }

    // المصفوفات العالمية
    const world = this.world;
    const order = [];
    const visit = (i) => { order.push(i); for (const c of this.m.nodes[i].children) visit(c); };
    for (let i = 0; i < this.m.nodes.length; i++) if (this.m.nodes[i].parent < 0) visit(i);

    const tmp = M4.create();
    for (const i of order) {
      const n = nd[i];
      mat4FromTRS(tmp, n.t, n.r, n.s);
      const par = this.m.nodes[i].parent;
      if (par >= 0) M4.multiply(world[i], world[par], tmp);
      else M4.copy(world[i], tmp);
    }

    // مصفوفات العظام
    const sk = this.m.skins[0];
    if (sk) {
      const n = sk.joints.length;
      for (let i = 0; i < n; i++) {
        const nodeIdx = sk.joints[i];
        const o = i * 16;
        const dst = this.boneData.subarray(o, o + 16);
        if (sk.ibm) M4.multiply(dst, world[nodeIdx], sk.ibm.subarray(i * 16, i * 16 + 16));
        else M4.copy(dst, world[nodeIdx]);
      }
    }

    // مزج مع الوضع السابق
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt * this.blendSpeed);
      const k = this.blend;
      for (let i = 0; i < this.bones.length; i++) {
        this.bones[i] = lerp(this.prevBones[i], this.boneData[i], k);
      }
    } else {
      this.bones.set(this.boneData);
    }

    // رفع العظام للـ GPU
    if (gl && this.m.boneCount > 0) {
      if (!this.boneTex) {
        this.boneTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.m.boneCount * 4, 1, 0, gl.RGBA, gl.FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.m.boneCount * 4, 1, gl.RGBA, gl.FLOAT, this.bones);
    }
  }
}

// ---------------------------------------------------------------------
//  6) تحميل وإدارة
// ---------------------------------------------------------------------
const Models = {
  cache: {},
  gl: null,
  async load(name, url, texUrl, opts) {
    if (this.cache[name]) return this.cache[name];
    const m = new GLModel();
    await m.load(this.gl, url, texUrl, opts);
    this.cache[name] = m;
    return m;
  },
  get(name) { return this.cache[name] || null; }
};
