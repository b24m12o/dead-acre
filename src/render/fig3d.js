/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The figures drawn as 3D meshes. Each model (tools/mesh/build.mjs makes them from their shapes, into
// assets/mesh.*.bin) is a skinned mesh: every corner rides one or two bones of its skeleton. Each frame every figure
// on screen gets its skeleton posed from what it is doing (pose functions, below), written as one row of a float
// texture, and runs of figures are drawn together, many in one call, into the same colour, glow and normal buffers as
// the pictures, so the street's lights light them like everything else; and into the moon's, the lamps' and your
// flashlight's shadows. Settings: 3D models (opt.b3d) switches them; off, or until the meshes arrive, the pictures draw.
import { frost } from '../game/truckpark.js';
import { unpackMesh } from './meshpack.js';
import { THROW_AT } from './draw-player.js';
import { RK_TY as RK_TIME } from '../actors/roadkill-moves.js';
import { CLING } from '../game/truck-dims.js';
import { WRIST, handAlong, handBones, handOn } from './hands.js';
import { GS } from '../core/gs.js';
import { opt } from '../core/settings.js';
import { angDiff, orNum, clamp, lerp } from '../core/util.js';
import { gl, progFinish } from './gl.js';
import { SUNV, flush, inking, lampNow, viewH, viewW } from './sprites.js';
import { DOWN_T, downEl, downReal, lyState, pantsOf, supOK } from './draw-bodies.js';
import { GK, HEROIC, PER_M, TILT, gaitOfSpeed, strideLen } from '../core/scale.js';
import { FK, MOTION } from './motion.js';
import { FKC } from './motion-cmu.js';
import { POLE, giantMove } from './boss-moves.js';
import { flinch } from './flinch.js';
import { blendPose, easeLegs, inert, twistOn } from './inertia.js';
import { ragKnock, ragLie, ragPose } from './ragdoll.js';
import { BLOW, SWIPE } from '../actors/enemy-shape.js';
import { FEED, feeding } from '../actors/feeding.js';
import { ZSHIRT } from './draw-enemies.js';
import { abom3dOn, abomBones, abomPose, abomWhen } from './abom.js';
// a 3D figure's heights against a pictured one's (whose shadows the lamps and the torch were tuned on): about 0.3
const SH3 = 0.3;

const NB = 29, // bones in a figure's skeleton at most (14 for most: tools/mesh/humanoid.mjs; 22 with recorded motion: fk22.mjs; the Abomination's 29)
  TW = NB * 3 + 8, // texels in a figure's row: three for each bone's matrix, then its looks
  ROWS = 1024;
export const FIG = { models: null, n: 0, drawn: 0, calls: 0, tw: TW, figk: 1 }; // tw: texels in a figure's row; figk: a figure's units to the street's

// ---------- the meshes ----------
// from assets/mesh.*.bin: a JSON header, then each model's corners (16 bytes each) and triangles
export function meshArrived(packed) {
  try {
    const buf = unpackMesh(packed);
    const dv = new DataView(buf),
      hl = dv.getUint32(0, true),
      head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))),
      base = 4 + hl,
      M = {};
    for (const [name, m] of Object.entries(head.models)) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, base + m.vo, m.nv * 16), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); // where it is (/256)
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.BYTE, true, 16, 6); // its normal, folded flat
      gl.enableVertexAttribArray(2);
      gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, 16, 8); // its two bones
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 10); // the first bone's weight, what it is, how far along, crease
      gl.enableVertexAttribArray(5);
      gl.vertexAttribIPointer(5, 1, gl.UNSIGNED_SHORT, 16, 14); // its own colour, for a thing painted corner by corner (region 99)
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf, base + m.io, m.ni), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, rowBuf());
      gl.enableVertexAttribArray(4);
      gl.vertexAttribDivisor(4, 1);
      gl.bindVertexArray(null);
      M[name] = {
        vao,
        ni: m.ni,
        bones: m.bones,
        par: m.bones.map(b => b[1]),
        rest: m.bones.map(b => b[2]),
        ends: m.bones.map(b => b[3]),
        scale: m.scale || 1,
        kn: m.kn || null,
        hb: Math.max(
          0,
          m.bones.findIndex(b => b[0] === 'head')
        ), // its head's bone
        // the 14 bones it was made on (the poses worked out on those are moved on to its 22: see poseZombie22)
        rest14: m.b14 ? m.b14.map(b => b[2]) : null,
        ends14: m.b14 ? m.b14.map(b => b[3]) : null,
      };
      if (name.startsWith('v_') && !name.includes('@'))
        M[name].top = topOf(dv, base + m.vo, m.nv, new Uint16Array(buf, base + m.io, m.ni));
      if (head.models['mag_' + name] || m.gun || name === 'st_hmg' || GUNSHAPE.test(name))
        M[name].bb = spanOf(dv, base + m.vo, m.nv);
    }
    // each build against the ordinary zombie's: how wide its shoulders and hips, how long its arms and legs, how tall,
    // how big its head; the poses scale their reaches and steps by them
    // (measured on the 14 bones each was made on)
    const r14 = X => X.rest14 || X.rest,
      e14 = X => X.ends14 || X.ends,
      Z = M.zombie,
      L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      arm = X => L(r14(X)[4], r14(X)[5]) + L(r14(X)[5], e14(X)[5]);
    for (const X of Object.values(M))
      X.f = {
        bw: r14(X)[4][1] / r14(Z)[4][1],
        hw: r14(X)[8][1] / r14(Z)[8][1],
        ba: arm(X) / arm(Z),
        bl: r14(X)[8][2] / r14(Z)[8][2],
        bh: e14(X)[3][2] / e14(Z)[3][2],
        hs: L(r14(X)[3], e14(X)[3]) / L(r14(Z)[3], e14(Z)[3]),
      };
    FIG.models = M;
  } catch (err) {
    console.warn('The First Dead: the 3D figures could not be read, so the pictures stand in', err);
  }
}
// a car's top, from its own panels: the highest in each 4-unit cell of its plan (a bullet's hole sits on it)
const GUNSHAPE = /^(mag_)?(rifle|shotgun|smg|auto|hunter|lever|lmg|launcher|pistol)$/;
// how far a gun reaches: [x0, x1, z0, z1] (its picture for the weapon wheel is framed to it)
function spanOf(dv, o, nv) {
  const b = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < nv; i++) {
    const x = dv.getInt16(o + i * 16, true) / 256,
      z = dv.getInt16(o + i * 16 + 4, true) / 256;
    b[0] = Math.min(b[0], x);
    b[1] = Math.max(b[1], x);
    b[2] = Math.min(b[2], z);
    b[3] = Math.max(b[3], z);
  }
  return b;
}
const TOPC = 4,
  TOPX = 32,
  TOPY = 12;
function topOf(dv, o, nv, I) {
  const h = new Float32Array(TOPX * TOPY),
    X = new Float32Array(nv),
    Y = new Float32Array(nv),
    Z = new Float32Array(nv),
    put = (cx, cy, z) => {
      if (cx >= 0 && cx < TOPX && cy >= 0 && cy < TOPY && z > h[cy * TOPX + cx]) h[cy * TOPX + cx] = z;
    };
  for (let i = 0; i < nv; i++) {
    X[i] = dv.getInt16(o + i * 16, true) / 256 / TOPC + TOPX / 2; // (in cells)
    Y[i] = dv.getInt16(o + i * 16 + 2, true) / 256 / TOPC + TOPY / 2;
    Z[i] = dv.getInt16(o + i * 16 + 4, true) / 256;
    put(Math.floor(X[i]), Math.floor(Y[i]), Z[i]);
  }
  // a big flat panel has no corners in the middle of it (and what's under it, axles and frame, has): each triangle
  // counts at the middle of every cell it covers
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t],
      b = I[t + 1],
      c = I[t + 2],
      D = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
    if (Math.abs(D) < 1e-6) continue;
    const y1 = Math.max(Y[a], Y[b], Y[c]),
      x1 = Math.max(X[a], X[b], X[c]);
    for (let cy = Math.floor(Math.min(Y[a], Y[b], Y[c])); cy < y1; cy++)
      for (let cx = Math.floor(Math.min(X[a], X[b], X[c])); cx < x1; cx++) {
        const px = cx + 0.5 - X[a],
          py = cy + 0.5 - Y[a],
          u = (px * (Y[c] - Y[a]) - (X[c] - X[a]) * py) / D,
          v = ((X[b] - X[a]) * py - px * (Y[b] - Y[a])) / D;
        if (u >= -1e-3 && v >= -1e-3 && u + v <= 1.001) put(cx, cy, Z[a] + u * (Z[b] - Z[a]) + v * (Z[c] - Z[a]));
      }
  }
  return h;
}
// how high a car's top stands at u along it, v across (0 if it isn't drawn in 3D)
export function carTop(c, u, v) {
  const T = c.veh3d && FIG.models?.[c.veh3d]?.top;
  if (!T) return 0;
  const cx = Math.floor(u / TOPC + TOPX / 2),
    cy = Math.floor(v / TOPC + TOPY / 2);
  return cx >= 0 && cx < TOPX && cy >= 0 && cy < TOPY ? T[cy * TOPX + cx] : 0;
}
let RB = null,
  rbAt = 0; // where in it the next run's rows go (on after the last ones, never over what the card may still be drawing)
const ROWBUF = 16384;
const rowBuf = () => {
  if (!RB) {
    RB = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, RB);
    gl.bufferData(gl.ARRAY_BUFFER, ROWBUF * 4, gl.DYNAMIC_DRAW);
  }
  return RB;
};

// ---------- the shaders: the body (three targets) and its shadow (one) ----------
const VS = shadow => `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in uvec2 aB; layout(location=3) in vec4 aW; layout(location=4) in float aRow; layout(location=5) in uint aC;
uniform highp sampler2D uBones; uniform uint uHB; uniform float uTilt; uniform vec4 uCam; uniform int uMode; uniform vec2 uSun; uniform vec4 uLight; uniform vec4 uKt; uniform vec3 uKp; uniform int uLive; uniform vec2 uSide;
out vec3 vC; out vec3 vN; out vec3 vO; out vec3 vW; out float vAO; out float vS; out vec4 vM; flat out vec4 vK; flat out vec3 vF; flat out vec3 vE; flat out vec3 vH; flat out vec3 vSk;
vec4 T(int x, int r){ return texelFetch(uBones,ivec2(x,r),0); }
const vec3 HAT[16]=vec3[16](vec3(0.55,0.1,0.08),vec3(0.8,0.78,0.72),vec3(0.1,0.12,0.2),vec3(0.06,0.06,0.07),vec3(0.86,0.7,0.1),vec3(0.86,0.38,0.07),vec3(0.82,0.82,0.78),vec3(0.2,0.32,0.2),
  vec3(0.4,0.4,0.42),vec3(0.36,0.1,0.12),vec3(0.6,0.48,0.18),vec3(0.16,0.26,0.48),vec3(0.75,0.6,0.15),vec3(0.5,0.46,0.34),vec3(0.3,0.22,0.16),vec3(0.62,0.12,0.1));
vec3 oct(vec2 e){ vec3 v=vec3(e,1.0-abs(e.x)-abs(e.y)); if(v.z<0.0) v.xy=(1.0-abs(v.yx))*vec2(v.x>=0.0?1.0:-1.0,v.y>=0.0?1.0:-1.0); return normalize(v); }
float h3(vec3 q){ return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453); }
float vn3(vec3 q){ vec3 i=floor(q), f=fract(q); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
// a burnt-out car's metal: its paint burnt off to rust and grey-white ash in broad patches, blackened with soot low
// down and over its wheels and where the fire came out of the windows, the roof bleached paler
vec3 burnt(vec3 p, vec3 n){
  float a=vn3(p*0.09)*0.65+vn3(p*0.27+7.0)*0.35;
  vec3 c=mix(vec3(0.29,0.165,0.1),vec3(0.44,0.42,0.39),smoothstep(0.42,0.62,a)); // rust, ash
  c=mix(c,c*vec3(1.15,0.9,0.75),smoothstep(0.62,0.8,vn3(p*0.5+3.0))*0.6); // flakes of scorched primer
  float soot=smoothstep(11.0,4.0,p.z)*0.75+smoothstep(0.5,0.0,n.z)*smoothstep(15.0,23.0,p.z)*0.5;
  c=mix(c,vec3(0.06,0.055,0.05),clamp(soot,0.0,0.85)*(0.7+0.3*vn3(p*0.4)));
  return c*mix(1.0,1.25,smoothstep(0.75,0.95,n.z)*smoothstep(20.0,26.0,p.z)); }
void main(){
  int r=int(aRow+0.5);
  vec3 p=uKp+(aP/256.0-uKp)*uKt.w+uKt.xyz, n=oct(aN);
  int b0=int(aB.x)*3, b1=int(aB.y)*3;
  vec4 a0=T(b0,r), a1=T(b0+1,r), a2=T(b0+2,r), c0=T(b1,r), c1=T(b1+1,r), c2=T(b1+2,r);
  vec3 w0=vec3(dot(a0.xyz,p)+a0.w,dot(a1.xyz,p)+a1.w,dot(a2.xyz,p)+a2.w), w1=vec3(dot(c0.xyz,p)+c0.w,dot(c1.xyz,p)+c1.w,dot(c2.xyz,p)+c2.w);
  vec3 n0=vec3(dot(a0.xyz,n),dot(a1.xyz,n),dot(a2.xyz,n)), n1=vec3(dot(c0.xyz,n),dot(c1.xyz,n),dot(c2.xyz,n));
  float w=aW.x; vec3 W=mix(w1,w0,w); { vec3 m=mix(n1,n0,w); float l=dot(m,m); vN=l>1e-12?m*inversesqrt(l):vec3(0.0,0.0,1.0); } /* (a limb that's gone is drawn to nothing: no way it faces) */ vO=p; vW=W; vAO=aW.w;
  vec4 E=T(${NB * 3},r); // its eye (x, y), how solid it is, the flare of a hit
  vK=vec4(E.z,E.w,T(${NB * 3 + 7},r).w,T(${NB * 3 + 6},r).w);
  vec2 g; float shf=0.0;
  if(uMode==0){ g=vec2(W.x,uSide.x>0.0?mix(uSide.y,W.y,uSide.x):W.y)-vec2(0.0,W.z*uTilt); } // seen from a camera tilted toward the top of the screen: each unit of height a little way up it
  else if(uMode==1){ g=W.xy+uSun*max(W.z,0.0); } // the moon's shadow
  else { vec2 d=W.xy-uLight.xy; float l=max(length(d),1.0); // a lamp's (uMode 2) or your flashlight's (3), thrown away from it
    float hz=max(W.z,0.0), off=uMode==2?min(uLight.w,hz*l/max(34.0,uLight.z-hz)):min(hz*${SH3}*(0.55+l/${(150 * GK).toFixed(2)}),hz*${SH3}+${(30 * GK).toFixed(2)}); /* the torch's: as long as the pictured figures' (sprites.js), never a ghost down the beam */
    g=W.xy+d/l*off; if(uMode==2) shf=off/max(uLight.w,1.0); }
  vec2 s=(g-uCam.xy)/uCam.zw;
  gl_Position=vec4(s.x*2.0-1.0,1.0-s.y*2.0,clamp(0.5-(W.z+(vK.w<-1.5?-40.0:W.y-E.y)*uTilt)/160.0,-1.0,1.0),1.0); // nearer the camera: higher, or further down the screen (a thing, however long it is, by its height alone: at the same point of the screen the higher is the nearer)
  ${
    shadow
      ? 'vC=vec3(0.0); vS=shf; vF=vec3(0.0); vM=vec4(0.0); vE=vec3(0.0); vH=vec3(0.0); vSk=vec3(0.0);'
      : `// its colour: what this corner is (region), in this figure's own skin, shirt, trousers, hair and shoes
  int reg=int(aW.y*255.0+0.5); float u=aW.z;
  vec4 SK=T(${NB * 3 + 1},r), SH=T(${NB * 3 + 2},r), PA=T(${NB * 3 + 3},r), HA=T(${NB * 3 + 4},r), TI=T(${NB * 3 + 5},r), X6=T(${NB * 3 + 6},r), X7=T(${NB * 3 + 7},r);
  vec3 c=SK.rgb; float shirt=0.0;
  if(reg==1) c=SK.w>0.5?HA.rgb:SK.rgb*0.92;
  else if(reg==3||reg==4) shirt=SH.w>-0.5?1.0:0.0;
  else if(reg==6) shirt=SH.w>0.5&&(SH.w>1.5||u<0.62)?1.0:0.0;
  else if(reg==7) shirt=SH.w>1.5&&u<(SH.w<1.9?0.24:0.92)?1.0:0.0; // (1.7: rolled to the elbow)
  if(shirt>0.5) c=SH.rgb;
  // a stump: raw and dark where a lost limb (or its head) was torn away
  int lostM=int(X6.x+0.5);
  bool l0=((lostM>>int(aB.x))&1)==1, l1=((lostM>>int(aB.y))&1)==1;
  if(l0||l1){ float bw=l0?1.0:clamp((1.0-aW.x)*2.4,0.0,1.0); c=mix(c,vec3(0.32,0.04,0.035),bw); shirt*=1.0-bw; }
  else if(reg==5||reg==9) c=PA.rgb;
  else if(reg==10) c=u<PA.w?PA.rgb:SK.rgb;
  else if(reg==11) c=HA.w>0.5?SK.rgb*0.8:uLive==1?vec3(0.4,0.295,0.185):vec3(0.13,0.11,0.1); // (a boot: yours, brown)
  else if(reg==12) c=vec3(0.74,0.72,0.62);
  else if(reg==13) c=vec3(0.22,0.05,0.05);
  else if(reg==14) c=uLive==1?vec3(0.2,0.185,0.13):vec3(0.17,0.18,0.16); // a plate carrier (yours, coyote brown)
  else if(reg==15) c=uLive==1?vec3(0.4,0.34,0.23):vec3(0.12,0.13,0.15); // a helmet (yours, tan)
  else if(reg==46) c=vec3(0.31,0.255,0.17); // straps, belts and magazine pouches
  else if(reg==47) c=HA.rgb; // a scarf (its wearer's own colour, kept where a bare head's hair would be: hair under a hat is only ever a hint of it)
  else if(reg==49) c=vec3(0.075,0.075,0.08); // black polymer: pads, a holster, a headset, a radio
  else if(reg==50) c=vec3(0.44,0.38,0.27); // a bedroll
  else if(reg==51) c=vec3(0.5,0.045,0.035); // a first-aid pouch
  else if(reg==52) c=vec3(0.5,0.28,0.07); // amber goggles
  else if(reg==53) c=vec3(0.42,0.335,0.21); // a gun's furniture, desert tan
  else if(reg==54) c=vec3(0.2,0.215,0.125); // or olive drab
  else if(reg==16) c=vec3(0.07,0.075,0.085); // a riot shield, black and scuffed
  else if(reg==18) c=HAT[int(X6.y)&15]; // a hat, in its own colours
  else if(reg==19) c=HAT[(int(X6.y)>>4)&15];
  else if(reg==20) c=vec3(0.66,0.54,0.24); // brass: a badge
  else if(reg==21) c=vec3(0.8,0.8,0.76); // the white band across a riot shield
  else if(reg==22) c=vec3(0.04,0.05,0.06); // its window
  else if(reg==23) { c=SH.rgb*0.35; shirt=0.0; } // a hood's edge round the face, in its shadow
  else if(reg==24) c=vec3(0.27,0.28,0.2); // a backpack, olive canvas
  else if(reg==25) c=vec3(0.075,0.08,0.085); // a gun's blued steel
  else if(reg==26) c=vec3(0.15,0.145,0.13); // its polymer
  else if(reg==27) c=vec3(0.95,0.92,0.8); // the lens of its light
  else if(reg==28) c=vec3(0.07,0.065,0.06); // a sole, black rubber
  else if(reg==29) c=vec3(0.11,0.11,0.1); // a glove
  else if(uLive==1&&reg==42) c=vec3(0.5,0.43,0.3);
  else if(uLive==1&&reg==43) c=vec3(0.27,0.19,0.115);
  else if(uLive==1&&reg==60) c=vec3(0.07,0.05,0.035); // an eye's iris
  else if(uLive==1&&reg==61) c=SK.rgb*vec3(0.86,0.6,0.56); // lips
  else if(uLive==1&&reg==62) c=SK.w>0.5?HA.rgb*0.8:vec3(0.13,0.09,0.06)*(0.4+SK.r); // cropped hair, brows
  else if(uLive==1&&reg==63) c=vec3(0.27,0.225,0.15); // plain webbing
  else if(reg==42) c=(HA.w>0.5?SK.rgb*0.8:vec3(0.13,0.11,0.1))*1.9+0.03; // a boot's laces
  else if(reg==43) c=(HA.w>0.5?SK.rgb*0.8:vec3(0.13,0.11,0.1))*0.7; // its collar and toe cap, darker leather
  // a car: its own paint, glass, trim, tyres, lamps (lit, they shine), a police car's white doors, a truck's box or tank
  else if(reg==30) c=SH.rgb;
  else if(reg==31) c=vec3(0.06,0.075,0.09);
  else if(reg==32) c=vec3(0.05,0.05,0.055);
  else if(reg==33) c=vec3(0.035,0.033,0.032);
  else if(reg==34) c=vec3(0.8,0.8,0.74);
  else if(reg==35) c=vec3(0.48,0.05,0.04);
  else if(reg==36) c=vec3(0.8,0.8,0.78);
  else if(reg==37) c=vec3(0.075,0.075,0.075);
  else if(reg==38) c=vec3(0.58,0.6,0.62);
  else if(reg==39) c=vec3(0.52,0.08,0.06);
  else if(reg==40) c=burnt(p,n);
  else if(reg==41) c=vec3(0.6,0.6,0.58);
  else if(reg==44) c=vec3(0.06,0.12,0.55);
  else if(reg==57) c=vec3(0.25,0.265,0.17); // the truck you leave by: its olive paint, bare steel plate, plate in red primer
  else if(reg==58) c=vec3(0.235,0.23,0.225);
  else if(reg==59) c=vec3(0.3,0.13,0.085);
  else if(reg==45) c=vec3(0.3,0.17,0.09); // a gun's walnut
  else if(reg==55) c=vec3(0.36,0.34,0.1); // bile, through skin stretched thin
  else if(reg==99||reg==98||reg==56){ c=vec3(float((aC>>11)&31u)/31.0,float((aC>>5)&63u)/63.0,float(aC&31u)/31.0); c*=c; } // its own colour (a thing to pick up: tools/mesh/pickups.mjs; 98, old stone: graves.mjs; 56, bone and horn: abomination.mjs)
  else if(reg==17) c=TI.w<-0.5?vec3(0.3,0.1,0.08):SK.rgb*vec3(1.08,0.96,0.7); // raw flesh (on a dog), or swollen, stretched and veined
  vC=c*TI.rgb; vS=shirt; vF=vec3(TI.w,X6.z,float(reg)+0.5); // (its shirt's pattern, its head's style, what this corner is)
  bool hd=aB.x==uHB&&aW.x>0.5; // on the head
  float gloss=reg==31?1.0:reg==30||reg==36||reg==39?0.55:reg==38||reg==41||reg>=57&&reg<=59?0.35:reg==99?0.3:0.0; // a car's paint and glass catch the sky
  if(reg==25) gloss=0.45; // a gun's steel: its edges catch the sky as metal does
  vM=vec4(reg==5||reg==9||reg==10?1.0:0.0, hd&&reg==1?1.0:0.0, reg>=30||reg==25?gloss:hd&&reg==0?1.0:0.0, reg==12?1.0:reg==34?X7.w:reg==55?X7.w*(0.12+0.38*u):reg==35?X7.w*0.45:0.0); // trousers, scalp, face (a car's gloss), eyes (a car's lamps, lit)
  vE=X7.xyz; vH=HA.rgb; vSk=SK.rgb;`
  }
}`;
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s*1.15; }`;
const DRESS = `
float hsh(float x){ return fract(sin(x*91.7)*43758.5); }
vec3 gE=vec3(0.0); // (what of its clothes is burning: the light it gives off)
// what it died in, painted on the body as it was cut (o: the body's own place, made to the ordinary build): the
// uniforms with their badges and bands, the jackets, the hoodie's pocket, a tie, a cardigan's buttons
float inb(vec2 p, vec2 c, vec2 h){ vec2 d=abs(p-c)-h; return step(max(d.x,d.y),0.0); }
vec3 dress(vec3 c, vec3 o, int v, float sm, float pm, float seed){
  float ay=abs(o.y), z=o.z, tor=step(ay,6.9)*step(29.0,z), fr=smoothstep(0.3,1.3,o.x), bk=smoothstep(-0.3,-1.3,o.x), arm=step(7.4,ay);
  vec3 s=c, pc=c;
  vec3 refl=vec3(0.86,0.76,0.2), silv=vec3(0.8,0.8,0.78);
  if(v==2){ // a work shirt: two chest pockets, a placket, stains
    float pk=fr*inb(vec2(ay,z),vec2(2.4,41.6),vec2(1.15,1.4)); s=mix(s,s*0.78,pk); s=mix(s,s*0.6,fr*inb(vec2(ay,z),vec2(2.4,43.0),vec2(1.2,0.12)));
    s=mix(s,s*0.62,fr*step(ay,0.12)*tor); s=mix(s,s*vec3(0.75,0.68,0.5),smoothstep(0.6,0.75,vn(o.yz*0.5+seed))); }
  else if(v==3){ // a police uniform: badge, name tag, shoulder patches, the placket; a duty belt
    s=mix(s,vec3(0.72,0.6,0.26),fr*step(length(vec2(o.y+2.6,(z-42.4)*0.9)),0.75));
    s=mix(s,vec3(0.7,0.66,0.48),fr*inb(vec2(o.y,z),vec2(2.6,42.1),vec2(0.95,0.28)));
    s=mix(s,vec3(0.5,0.42,0.2),arm*step(abs(o.x),1.7)*inb(vec2(ay,z),vec2(9.6,40.2),vec2(1.4,1.4)));
    s=mix(s,s*0.55,fr*step(ay,0.14)*tor);
    float belt=step(30.7,z)*step(z,32.7); pc=mix(pc,vec3(0.05,0.05,0.055),belt); pc=mix(pc,vec3(0.6,0.5,0.25),belt*fr*step(ay,0.8));
    pc=mix(pc,vec3(0.04),belt*inb(vec2(o.y,o.x),vec2(-5.0,0.0),vec2(1.0,2.0))); } // its holster, empty
  else if(v==4){ // scrubs: a V at the neck, a badge clipped to the pocket
    s=mix(s,vSk*0.86,fr*step(41.2,z)*step(ay,(z-41.2)*0.55)); s=mix(s,vec3(0.88,0.88,0.85),fr*inb(vec2(o.y,z),vec2(-2.6,41.0),vec2(0.85,0.55)));
    s=mix(s,s*0.7,fr*step(abs(z-39.6),0.08)*step(abs(o.y+2.6),1.2)); }
  else if(v==5){ // a firefighter's turnout coat and trousers: yellow bands with silver down their middle
    float b=max(max(step(abs(z-40.2),0.75),step(abs(z-33.4),0.75))*tor,arm*step(abs(z-28.4),0.7)); float m=b*step(abs(fract(z*0.5)-0.5),0.0);
    s=mix(s,refl,b); s=mix(s,silv,b*(step(abs(z-40.2),0.25)+step(abs(z-33.4),0.25)+step(abs(z-28.4),0.25))*(1.0-m));
    float pb=step(abs(z-8.2),0.7); pc=mix(pc,refl,pb); pc=mix(pc,silv,pb*step(abs(z-8.2),0.25)); }
  else if(v==6){ // a road crew's hi-vis vest over a grey tee: bands round the middle, braces over the shoulders
    float vest=tor*step(ay,6.3)*step(31.3,z)*(1.0-fr*step(ay,0.55));
    float bands=(step(abs(z-36.6),0.42)+step(abs(z-40.0),0.42)+step(41.0,z)*step(abs(ay-2.5),0.45)*max(fr,bk))*vest;
    s=mix(s,vec3(0.94,0.42,0.07),vest); s=mix(s,silv,min(bands,1.0)); }
  else if(v==7){ // a trucker's denim jacket, its sherpa collar
    s=mix(s,vec3(0.84,0.78,0.66)*(0.85+0.3*vn(o.yz*3.0)),tor*step(44.2,z)); s=mix(s,s*0.6,fr*step(abs(o.y-0.3),0.12)*tor);
    s=mix(s,s*0.75,fr*inb(vec2(ay,z),vec2(2.6,41.5),vec2(1.2,1.1))); }
  else if(v==8){ // a biker's leather cut over a pale shirt, the club's patch on its back
    float cut=tor*step(ay,6.5)*step(31.0,z)*(1.0-fr*step(ay,1.5)); s=mix(s,vec3(0.07,0.065,0.065),cut);
    float pt=bk*inb(vec2(ay,z),vec2(0.0,40.2),vec2(3.3,3.0)), rk=bk*step(ay,3.6)*(step(abs(z-44.0),0.5)+step(abs(z-36.4),0.5));
    s=mix(s,vec3(0.52,0.14,0.08),pt); s=mix(s,vec3(0.78,0.7,0.52),min(rk,1.0)*cut); }
  else if(v==9){ // a funeral suit: the white shirt in the V of the jacket, a black tie
    float vv=fr*step(37.4,z)*step(z,45.6)*step(ay,(z-37.4)*0.42); s=mix(s,vec3(0.8,0.8,0.76),vv);
    s=mix(s,vec3(0.06,0.04,0.05),vv*step(ay,0.36+(45.0-z)*0.025)*step(36.0,z)); s=mix(s,s*1.6,fr*step(abs(ay-(z-37.4)*0.42-0.5),0.1)*step(37.4,z)*step(z,44.5)); }
  else if(v==10){ // burial clothes: pale linen, grave dirt in it
    s*=mix(vec3(1.0),vec3(0.55,0.47,0.36),smoothstep(0.45,0.75,fbm(o.yz*0.35+o.x*0.2+seed))); }
  else if(v==11){ // a groundskeeper's coveralls: the zip down the front, a chest pocket
    s=mix(s,vec3(0.2,0.2,0.18),fr*step(ay,0.18)*step(30.0,z)*step(z,45.2)); s=mix(s,s*0.72,fr*inb(vec2(o.y,z),vec2(-2.5,41.6),vec2(1.2,1.2)));
    pc=mix(pc,pc*0.62,step(abs(z-31.8),0.35)); }
  else if(v==12){ // a hoodie: the pocket across its belly, the drawstrings
    float pk=fr*inb(vec2(ay,z),vec2(0.0,34.2),vec2(3.4,1.7)); s=mix(s,s*0.78,pk); s=mix(s,s*0.6,fr*step(abs(ay-3.4),0.15)*step(abs(z-34.2),1.7));
    s=mix(s,vec3(0.76,0.74,0.68),fr*step(abs(ay-0.9),0.13)*step(40.6,z)*step(z,45.0)); s=mix(s,s*0.7,step(abs(z-30.5),0.5)); }
  else if(v==13){ // a stone-washed denim jacket: orange topstitching, the yoke, the pockets
    s*=0.82+0.36*fbm(o.yz*0.7+seed); vec3 st=vec3(0.78,0.46,0.16);
    s=mix(s,st,tor*step(abs(z-43.2),0.11)); s=mix(s,st,fr*step(abs(ay-0.7),0.09)*tor);
    s=mix(s,st,fr*(1.0-inb(vec2(ay,z),vec2(2.7,41.5),vec2(1.0,1.0)))*inb(vec2(ay,z),vec2(2.7,41.5),vec2(1.15,1.15))); }
  else if(v==14){ // a quilted puffer jacket: fat baffles all over, a dirty sheen
    s*=0.66+0.42*smoothstep(-0.9,0.9,sin(z*1.75)); }
  else if(v==15){ // an office shirt, the tie still knotted at the throat, sweat under the arms
    float tie=fr*step(ay,0.34+(45.2-z)*0.035)*step(35.0,z)*step(z,45.4); vec3 tc=hsh(seed)>0.5?vec3(0.36,0.08,0.1):vec3(0.1,0.14,0.3);
    s=mix(s,mix(tc,tc*1.5,step(0.5,fract((o.y+z)*0.7))),tie); s=mix(s,s*vec3(0.84,0.82,0.7),tor*step(4.4,ay)*step(abs(z-40.6),1.8));
    s=mix(s,s*1.12,fr*step(44.6,z)*step(ay,2.6)); }
  else if(v==16){ // an undershirt: the arms bare to the shoulder, a scooped neck
    s=mix(s,vSk*0.86,tor*step(4.6,ay)*step(41.0,z)); s=mix(s,vSk*0.86,fr*step(43.6,z)*step(ay,2.6)); }
  else if(v==17){ // a cardigan, knitted, open on a pale shirt, buttons down its edge
    s*=0.9+0.12*sin(z*6.0); float op=fr*step(ay,1.5)*tor; s=mix(s,vec3(0.72,0.7,0.62),op);
    s=mix(s,vec3(0.12,0.1,0.08),fr*step(abs(o.y+1.85),0.3)*step(fract(z/2.3),0.22)*tor*step(z,44.0)); }
  else if(v==18){ // a black dress for a funeral, a grey knitted shawl over the shoulders
    float sw=max(tor*step(42.4,z),arm*step(37.5,z)); s=mix(s,vec3(0.46,0.45,0.48)*(0.9+0.14*sin(o.y*5.0+z*2.0)),sw); }
  else if(v==21){ // the Fire Chief's turnout coat, after the fire: the same bands, scorched black up from its hem and over one
    // shoulder, the cloth cracked there, and the cracks still burning
    float b=max(max(step(abs(z-40.2),0.75),step(abs(z-33.4),0.75))*tor,arm*step(abs(z-28.4),0.7));
    s=mix(s,refl,b); s=mix(s,silv,b*(step(abs(z-40.2),0.25)+step(abs(z-33.4),0.25)+step(abs(z-28.4),0.25)));
    float pb=step(abs(z-8.2),0.7); pc=mix(pc,refl,pb);
    float n1=fbm(vec2(o.y*0.24+o.x*0.13+seed,z*0.2)), ch=smoothstep(0.42,0.6,n1+0.34*smoothstep(36.0,20.0,z)+0.3*smoothstep(1.0,8.5,o.y)+0.12*bk);
    float cr=abs(vn(vec2(o.y*0.9+o.x*0.5,z*0.75)+seed*3.0)-0.5), cr2=abs(vn(vec2(o.y*0.45-o.x*0.7,z*0.5)+9.0)-0.5);
    float em=ch*smoothstep(0.055,0.0,min(cr*1.25,cr2))*smoothstep(0.46,0.72,fbm(vec2(z*0.2+seed*2.0,o.y*0.3+o.x*0.2)));
    vec3 char0=vec3(0.075,0.062,0.055)*(0.7+0.7*vn(vec2(o.y*2.2,z*1.8)));
    s=mix(s,char0,ch); pc=mix(pc,char0,smoothstep(0.35,0.55,n1+0.22*smoothstep(4.0,24.0,z)));
    s=mix(s,vec3(0.95,0.32,0.06),em); gE=vec3(1.25,0.36,0.05)*em*sm; }
  else if(v==22){ // the Gravekeeper's coveralls, long in the ground: earth caked up from the boots, moss and white root hair
    s=mix(s,s*0.72,fr*step(ay,0.18)*step(30.0,z)); float e1=fbm(vec2(o.y*0.3+o.x*0.2+seed,z*0.22)), e2=fbm(vec2(o.y*0.7,z*0.6+o.x*0.4+4.0));
    vec3 mud=vec3(0.21,0.155,0.105)*(0.75+0.5*vn(vec2(o.y*1.6,z*1.4))); s=mix(s,mud,smoothstep(0.5,0.64,e1+0.1*bk)); pc=mix(pc,mud,smoothstep(0.42,0.6,e1+0.5*smoothstep(26.0,2.0,z)));
    s=mix(s,vec3(0.25,0.32,0.13)*(0.7+0.6*vn(o.yz*2.4)),smoothstep(0.58,0.7,e2)*smoothstep(33.0,43.0,z));
    float rt=abs(vn(vec2(o.y*1.1+0.6*sin(z*0.5),z*0.16)+seed*5.0)-0.5); s=mix(s,vec3(0.6,0.55,0.42),smoothstep(0.03,0.0,rt)*smoothstep(0.45,0.6,e1)); }
  else if(v==20){ // Patient Zero's hospital gown: washed-out green with a small diamond print, the neck tie undone, torn
    // and stained down the front; split up the back (its skin shows there), the hem ragged at the knee
    vec2 dg=fract(vec2(o.y*0.32+z*0.32,o.y*0.32-z*0.32)); float pr=step(abs(dg.x-0.5)+abs(dg.y-0.5),0.13);
    s=mix(s,s*0.72,pr*tor); s=mix(s,vSk*0.86,bk*tor*step(ay,0.9+fbm(vec2(z*0.4,seed))*1.4)); // (open down the back)
    s=mix(s,vSk*0.86,fr*step(43.2,z)*step(ay,(z-43.2)*0.9+1.0));
    s=mix(s,s*vec3(0.62,0.66,0.4),smoothstep(0.55,0.72,fbm(o.yz*0.45+seed))); // bile down the front
    s=mix(s,s*vec3(0.55,0.3,0.26),smoothstep(0.62,0.78,fbm(o.yz*0.7+seed*2.0))*0.8); // and blood
    pc=s; }
  else if(v==19){ // Roadkill: a road crew's hi-vis vest, torn open on his bare chest and ragged, its bands; the chain
    // for the wheels on his back over his left shoulder and across him; a tyre's tread printed across his back
    s=vSk*0.86;
    float nz=fbm(o.yz*0.55+seed), rag=fbm(o.yz*1.7+o.x*0.3+seed*3.0);
    float vest=tor*step(30.6+rag*1.6,z)*step(z,45.2)*step(ay,6.6)*(1.0-fr*step(ay,2.0+max(0.0,44.0-z)*0.1+rag*0.9));
    vest*=step(rag,0.7); // (torn through)
    vec3 vc=mix(vec3(0.8,0.95,0.1),vec3(0.36,0.34,0.16),clamp((nz-0.55)*1.4,0.0,0.5)); // (fluorescent yellow, filthy)
    float bands=(step(abs(z-36.8),0.45)+step(abs(z-40.4),0.45)+step(41.2,z)*step(abs(ay-2.6),0.45)*max(fr,bk))*vest;
    s=mix(s,vc,vest); s=mix(s,silv*1.15,min(bands,1.0));
    float ch=abs((z-45.6)+(o.y+5.4)*1.38)*0.59; // the chain: left shoulder down across to the right hip, front and back
    float link=step(ch,0.62)*tor*step(29.5,z);
    s=mix(s,vec3(0.24,0.24,0.26)*(0.75+0.5*step(0.5,fract(z*1.1+o.y*0.8))),link);
    float tr=abs((z-44.0)-(o.y-4.0)*1.15)*0.66; // the tread: right shoulder down to the left hip, across his back
    float tread=bk*step(tr,2.1)*step(31.0,z)*step(0.4,fract(((z+o.y*0.87)*0.75)+step(0.0,(z-44.0)-(o.y-4.0)*1.15)*0.5));
    s=mix(s,s*0.32,tread*(1.0-link));
    s=mix(s,s*vec3(0.78,0.5,0.44),smoothstep(0.62,0.75,fbm(o.yz*0.9+7.0))*(1.0-vest)*0.8); } // road rash
  return mix(mix(c,s,sm),pc,pm*step(0.5,1.0-sm));
}
`;
// what things are made of: cloth in folds, with its weave close up; the dead's skin, mottled, veined and torn open;
// leather; webbing in rows; a helmet's scuffed shell; a gun's steel worn bright along its edges, its stippled polymer
// and oiled walnut; a car's paint, chalked, scratched and rusting; wet blood. Each sets the colour, the height of the
// surface (in the figure's own units) and how it shines. What a pixel can't hold is faded out (fd), so nothing
// crawls at the size the game is played at, and a figure far off costs next to nothing more
const MATTER = `
uniform vec4 uCa; uniform vec4 uCb; uniform vec4 uCc; uniform vec4 uCd; // a car's proportions (CARS)
float h31(vec3 q){ q=fract(q*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yxz+33.33); return fract((q.x+q.y)*q.z); }
float v3(vec3 q){ vec3 i=floor(q), f=fract(q); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float rdg(vec3 q){ return 1.0-abs(2.0*v3(q)-1.0); }
float fd(float f, float px){ return 1.0-smoothstep(0.3,0.75,f*px); } // how much of a detail (f of it to a unit) a pixel can show
// a car's coachwork, drawn to its proportions and not to its mesh, so its edges are clean at any size: the glass in its
// black rubber, the shut lines round its bonnet, boot and doors, the handles, the wipers, a sunroof on some, the plates.
// Gives what the point is (30 paint, 31 glass, 32 rubber and gaps) and how near a seam it is
int coach(int R, vec3 p, vec3 n, float px, float seed, out float seam, out vec2 g){
  seam=0.0; g=vec2(0.0); float BELT=uCb.x, ROOF=uCb.y, W=uCb.z, L=uCc.x, XO=uCc.y, ay=abs(p.y), aa=max(px*0.55,0.06);
  float t=clamp((p.z-BELT)/(ROOF-BELT),0.0,1.0), xf=mix(uCa.x,uCa.y,t), xr=mix(uCa.w,uCa.z,t), hw=W-mix(uCd.z,uCb.w,t);
  if(p.z>BELT+0.15&&p.x<xf+1.6&&p.x>xr-1.6){ // the glasshouse
    float mx=(uCa.y+uCa.z)*0.5; float d; // how far inside the glass
    if(n.x>0.33&&p.x>mx){ d=min(min(hw-1.5-ay,(t-0.07)*11.0),(0.93-t)*11.0); g=vec2(p.y,t); 
      float wp=min(abs(p.y-1.0-(t-0.05)*26.0),abs(p.y+9.0-(t-0.05)*26.0)); if(wp<0.24&&t<0.34&&t>0.06) return 32; }
    else if(n.x<-0.33&&p.x<mx){ d=min(min(hw-1.8-ay,(t-0.12)*11.0),(0.9-t)*11.0); g=vec2(p.y,t); }
    else if(n.z<0.62){ d=min(min(min(xf-1.5-p.x,p.x-xr-1.7),(t-0.09)*11.0),(0.83-t)*11.0); d=min(d,abs(p.x-uCd.y)-0.85); g=vec2(p.x,t); if(abs(p.x-uCd.y)<0.95&&t>0.1&&t<0.82) return 32; }
    else { if(hsh(seed+1.0)>0.62&&uCc.x>20.0){ float q=max(abs(p.x-mx-1.5)-4.2,ay-6.0); if(q<-0.35) return 31; if(q<0.15) return 32; } seam=smoothstep(1.4,0.0,min(hw-ay,min(xf-p.x,p.x-xr))+0.6); return R==31||R==32?30:R; }
    if(d>0.42) return 31; if(d>-0.12) return 32; seam=0.3; return R==31||R==32?30:R; }
  if(R!=30&&R!=36&&R!=39) return R;
  float l=1e3; float nose=XO+L-4.6;
  if(n.z>0.42&&uCc.x>20.0){ // the bonnet and the boot, seen from above
    if(p.x>uCa.x+0.6){ float w=W-3.0-0.0035*pow(max(0.0,p.x-uCa.x),2.0); l=min(l,abs(max(max(ay-w,p.x-nose),uCa.x+1.3-p.x))); float cr=abs(ay-w*0.52+0.05*(nose-p.x)*0.3); seam=max(seam,0.35*smoothstep(1.2,0.0,cr)); }
    if(p.x<uCa.w-0.4&&uCa.w>XO-L+4.0) l=min(l,abs(max(max(ay-(W-2.8),XO-L+3.4-p.x),p.x-uCa.w+1.2))); }
  if(n.z<0.55&&abs(n.y)>0.4){ if(p.z>4.6){ l=min(l,min(abs(p.x-uCc.z),min(abs(p.x-uCc.w),abs(p.x-uCd.x)))); }
    vec2 h=abs(vec2(min(abs(p.x-uCc.w-3.4),abs(p.x-uCd.x-3.4)),p.z-BELT+2.7))-vec2(1.5,0.34); if(max(h.x,h.y)<0.0) return 38; }
  if(abs(n.x)>0.5&&ay<3.0&&abs(p.z-BELT+5.6)<1.1) return 41;
  seam=max(seam,smoothstep(2.6,0.2,l)); if(l<0.16+px*0.35) return 32;
  return R; }
void matter(int R, float px, float seed, float bl, int car, bool bare, inout vec3 c, inout float h, inout float sp, inout float rk){
  vec3 p=vO, w=vec3(seed*0.37,seed*0.11,seed*0.23);
  float edge=0.0; { vec3 nn=normalize(vN); float cv=(length(dFdx(nn))+length(dFdy(nn)))/max(px,1e-3); edge=smoothstep(0.35,1.3,cv)*fd(0.8,px); } // where it turns sharply: what rubs
  bool cloth=R==47||R==50||R==3||R==4||R==5||R==6||R==7||R==9||R==10||R==23;
  bool skin=(R==0||R==2||R==8||R==12||R==17||((R==6||R==7||R==3||R==4)&&vS<0.5))&&car==0;
  if(bare) skin=true;
  if(R==10&&vM.x>0.5&&distance(vC,vSk)<0.02) skin=true; // (a bare shin)
  float seam=0.0; vec2 gl=vec2(0.0);
  if(car==1&&uCd.w>0.5&&R<57){ int R0=R; float sk=uCd.w>1.5?1.9:0.0; if(R==40||R==32&&sk>0.0) R0=30; R=coach(R0==40?30:R0,vec3(p.xy,p.z+sk),normalize(vec3(vH.x*vN.x+vH.y*vN.y,vH.x*vN.y-vH.y*vN.x,vN.z)),px,seed,seam,gl);
    if(sk>0.0){ // burnt out: holes where the glass was, rust and ash all over
      if(R==31){ c=vec3(0.012,0.011,0.01)+0.03*smoothstep(0.55,0.75,v3(p*0.35+w)); sp=0.05; rk=0.02; return; }
      float a=v3(p*0.12+w)*0.6+v3(p*0.5+w)*0.4; c=mix(vec3(0.25,0.13,0.075),vec3(0.36,0.33,0.3),smoothstep(0.5,0.68,a)); c=mix(c,vec3(0.05,0.045,0.04),clamp(smoothstep(0.5,0.3,a)+seam*0.5+smoothstep(13.0,4.0,p.z)*0.6,0.0,0.9));
      if(R==32) c*=0.35; float fl=v3(p*1.6+w); c*=0.75+0.5*fl; h=fl*0.16*fd(1.6,px)+(v3(p*0.2+w)-0.5)*0.9; sp=0.08; rk=0.1; return; }
    if(R==31) c=vec3(0.02,0.026,0.032); else if(R==32&&R0!=32) c=vec3(0.018); else if(R==41) c=vec3(0.62,0.62,0.56); else if(R==38&&R0!=38) c=vec3(0.3,0.31,0.32); else if(R==30&&R0!=30) c=vSk; }
  if(car==1&&(R==30||R==36||R==39||R==41||R==38||R==40||R>=57&&R<=59)){ // a car's skin: dust along its flanks, chalked and scratched paint, rust coming through
    c*=0.88+0.2*fbm(p.xy*0.06+p.z*0.05+seed);
    float n1=v3(p*0.16+w), n2=v3(p*0.9+w), low=smoothstep(14.0,3.0,p.z);
    float n3=v3(p*0.33+w*1.6), old=hsh(seed+2.0), rust=smoothstep(0.66,0.8,n1*0.42+n3*0.3+n2*0.28+low*0.14+seam*0.13+0.14*(old-0.72))*(R==40?0.0:1.0);
    vec3 rc=mix(vec3(0.3,0.13,0.06),vec3(0.16,0.075,0.045),v3(p*1.7+w));
    c=mix(c,c*1.18+0.03,smoothstep(0.55,0.7,n1)*0.5*step(0.5,normalize(vN).z)); // sun-bleached on top
    float sc=smoothstep(0.93,0.985,rdg(vec3(p.x*0.03,p.y*0.8,p.z*0.8)+w))*fd(1.2,px)*step(0.45,n2); c=mix(c,vec3(0.5,0.5,0.48),sc*0.45);
    c=mix(c,c*0.42+vec3(0.035,0.03,0.022),low*(0.35+0.4*n2)); // road dirt
    c=mix(c,c*0.72,seam*0.55); c=mix(c,rc,rust*0.8); h=-seam*0.1+rust*0.12+(n2-0.5)*0.08*fd(1.0,px)*rust+(v3(p*0.13+w*2.0)-0.5)*0.7; // a dent here and there
    float run=smoothstep(0.62,0.8,v3(vec3(p.x*0.8,p.y*0.8,p.z*0.1)+w))*smoothstep(0.75,0.35,abs(normalize(vN).z)); c=mix(c,c*0.6,run*0.5); // streaks down its sides
    if(R==58&&p.x>60.0) c=mix(c,vec3(0.13,0.016,0.012),0.85*smoothstep(0.5,0.66,v3(p*0.24+w*2.0)*0.6+n2*0.4)); // what its ram has been through
    sp=mix(0.72,0.16,max(rust,low*0.6)); rk=0.3; return; }
  if(R==31){ // glass, dusty at its edges, a crack across it now and then
    float d=fbm(p.xy*0.16+seed); c=mix(c,vec3(0.22,0.21,0.19),smoothstep(0.5,0.95,d)*0.28);
    if(uCd.w>0.5){ // what it reflects: a band of sky across it; on some, smashed: a white star of cracks from where something hit it
      float bn=smoothstep(0.35,0.5,fract(gl.x*0.045+gl.y*0.5+seed))*smoothstep(0.95,0.75,fract(gl.x*0.045+gl.y*0.5+seed)); c+=vec3(0.05,0.065,0.085)*bn*gl.y+vec3(0.02,0.025,0.032)*gl.y;
      if(hsh(seed+floor(p.x*0.05)*3.0)>0.45){ vec2 q=vec2(gl.x-(hsh(seed)-0.5)*14.0,(gl.y-0.5)*13.0); float ra=length(q), an=atan(q.y,q.x); float st=smoothstep(0.86,1.0,abs(sin(an*5.0+v3(vec3(q*0.35,seed))*3.0)))*smoothstep(9.0,0.5,ra)+smoothstep(0.88,1.0,abs(sin(ra*1.5+v3(vec3(q*0.5,seed))*2.0)))*smoothstep(6.0,0.5,ra)*0.7; c=mix(c,vec3(0.5,0.54,0.56),clamp(st,0.0,1.0)*0.65*fd(0.45,px)+0.25*smoothstep(2.4,0.0,ra)); } } sp=0.95; rk=0.12; return; }
  if(R==33||R==28||(R==32&&car==1)){ float t=step(0.5,fract(atan(p.z-5.4,p.x)*0.0+(p.y+p.x*0.35)*0.9)); if(R==32){ c*=0.8+0.4*v3(p*0.9+w); sp=0.3; return; } c*=0.8+0.4*v3(p*1.1+w); c=mix(c,vec3(0.16,0.145,0.12),smoothstep(0.55,0.75,v3(p*0.4+w))*0.4); h=t*0.08*fd(1.0,px); sp=0.12; return; }
  if(cloth&&!skin){ // cloth: it hangs in folds, deeper where it bunches; the weave close up; hard wear on the knees and cuffs
    float lie=v3(p*vec3(0.2,0.2,0.13)+w);
    float f1=rdg(vec3(p.x*0.3,p.y*0.3,p.z*0.2+lie*1.4)+w), f2=rdg(vec3(p.x*0.55+lie,p.y*0.5,p.z*0.62)+w*1.7);
    float fo=f1*f1*0.65+f2*f2*0.35; h=fo*0.95; c*=0.74+0.6*fo;
    float wk=uLive==1?2.6:1.0, wv=sin((p.y*17.0+p.x*13.0)*wk)*sin(p.z*17.0*wk); h+=wv*0.02/wk*fd(2.8*wk,px); c*=1.0+wv*0.07*fd(2.8*wk,px); // (the living's a finer weave)
    c*=0.98+0.32*fbm(p.yz*0.42+p.x*0.3+seed);
    c=mix(c,c*0.6+vec3(0.03,0.025,0.015),smoothstep(0.5,0.8,v3(p*0.22+w*3.0))*0.55*(uLive==1?0.45:1.0)); // grime
    c=mix(c,c*1.3+0.02,edge*0.4);
    if(R==5) c*=1.0-0.35*exp(-pow((p.z-uB.z-30.4)/0.5,2.0));
    sp=0.05; rk=0.17;
    if(uLive==0&&uKit==0){ // the dead's are torn, and what they were torn on shows through
      vec3 tp=vec3(p.x*0.16,p.y*0.16,p.z*0.1)+w*2.3+vec3(v3(p*0.4+w))*0.35; float tn=v3(tp)*0.8+v3(p*0.9+w)*0.2, t=smoothstep(0.7,0.715,tn), fr=smoothstep(0.655,0.7,tn)*(1.0-t);
      c=mix(c,c*0.45,fr*0.8); h=mix(h,v3(p*0.9+w)*0.5-0.2,t);
      if(t>0.0){ vec3 fl=mix(vSk*0.72,vec3(0.34,0.05,0.04),smoothstep(0.735,0.77,tn)); fl*=0.7+0.5*v3(p*0.9); c=mix(c,fl,t); sp=mix(sp,0.45,t*smoothstep(0.735,0.77,tn)); } }
    c=mix(c,vec3(0.17,0.022,0.018),bl*0.9); sp=mix(sp,0.42,bl); return; }
  if(skin){ // skin
    float m1=v3(p*0.45+w), m2=v3(p*1.5+w);
    if(uLive==1){ c*=0.86+0.2*m1+0.08*m2; h=(m2-0.5)*0.08*fd(1.5,px); sp=0.24; rk=0.2; if(R!=12) c=mix(c,c*vec3(1.05,0.8,0.74),smoothstep(0.5,0.8,m1)*0.3); return; }
    c=mix(c,c*vec3(0.78,0.86,0.74),smoothstep(0.4,0.75,m1)); // livid and grey-green in patches
    c*=0.9+0.42*m2*m1+0.18*m1;
    float ve=smoothstep(0.86,0.97,rdg(p*0.36+vec3(m1*1.3)+w))*fd(0.8,px); if(R!=12){ c=mix(c,c*vec3(0.52,0.42,0.6),ve*0.7); h+=ve*0.16; } // veins gone dark
    h+=(m2-0.5)*0.22*fd(1.2,px)+(rdg(p*0.4+w)-0.5)*0.18; sp=0.3; rk=0.2;
    float wn=v3(p*0.22+w*1.9)*0.74+v3(p*1.1+w)*0.26, wd=smoothstep(0.69,0.735,wn); // open wounds: a pale, puckered lip, wet red in the middle
    if(R!=12&&R!=13){ c=mix(c,vSk*0.95,smoothstep(0.64,0.68,wn)*(1.0-wd)*0.5); c=mix(c,mix(vec3(0.42,0.055,0.045),vec3(0.13,0.015,0.015),smoothstep(0.74,0.82,wn)),wd); h-=wd*0.55; sp=mix(sp,0.62,wd); }
    c=mix(c,vec3(0.2,0.022,0.018),bl*0.92); sp=mix(sp,0.6,bl); return; }
  if(R==55){ // a blister of bile: skin stretched thin over it, the veins in it dark, wet
    float m1=v3(p*0.4+w), ve=smoothstep(0.8,0.95,rdg(p*0.42+vec3(m1*1.5)+w)); c*=0.55+0.75*m1; c=mix(c,vSk*0.6,0.35*smoothstep(0.45,0.7,v3(p*0.25+w*2.0))); c=mix(c,vec3(0.16,0.05,0.05),ve*0.6*fd(0.7,px)); h=ve*0.18+(m1-0.5)*0.3; sp=0.85; rk=0.3; return; }
  if(R==56){ // bone and horn: grown in rings, pitted, stained in its hollows, worn pale at its edges
    float n1=v3(p*0.42+w), n2=v3(p*1.7+w), gr=rdg(vec3(p.x*0.75,p.y*0.16,p.z*0.3)+w+n1*0.8); c*=0.66+0.4*n1+0.22*gr; c=mix(c,c*1.55+0.04,edge*0.55);
    c=mix(c,vec3(0.12,0.05,0.035),smoothstep(0.62,0.8,n1*0.6+(1.0-gr)*0.4)*0.55); c=mix(c,vec3(0.2,0.025,0.02),smoothstep(0.66,0.74,v3(p*0.2+w*1.7)*0.75+n2*0.25)*0.7);
    h=gr*0.22*fd(0.75,px)+(n2-0.5)*0.12*fd(1.7,px); sp=0.4; rk=0.3; return; }
  if(uLive==1&&R>=60&&R<=62){ if(R==62){ float st=v3(vec3(p.x*2.2,p.y*3.6,p.z*1.6)+w); c*=0.7+0.55*st; h=st*0.1*fd(3.0,px); sp=0.2; } else sp=R==60?0.9:0.3; rk=0.2; return; } // the living's hair, eyes and lips
  if(R==13){ sp=0.7; c*=0.8+0.5*v3(p*2.0+w); return; }
  if(R==1){ // hair, or a bare scalp
    if(distance(vC,vSk*0.92)<0.03){ c*=0.8+0.3*v3(p*1.2+w); sp=0.35; if(uLive==0) { float q=v3(p*0.5+w*2.0)*0.7+v3(p*1.7+w)*0.3; c=mix(c,vec3(0.2,0.03,0.025),smoothstep(0.62,0.7,q)*0.75); }; return; }
    float st=v3(vec3(p.x*0.7,p.y*3.4,p.z*1.1)+w); c*=0.6+0.75*st; h=st*0.35*fd(1.7,px); sp=0.32; rk=0.2; return; }
  if(R==14||R==24||R==46||R==51||(R==63&&uLive==1)){ // webbing and canvas: rows of loops stitched across it, scuffed along its edges
    float ro=abs(fract(p.z*0.62)-0.5)*2.0, rw=smoothstep(0.35,0.55,ro), co=smoothstep(0.86,0.97,abs(fract(p.y*0.5+0.25)-0.5)*2.0);
    if(R==51){ vec2 q=abs(vec2(p.y,p.z-uB.z-37.0)); c=mix(c,vec3(0.86,0.84,0.78),step(min(q.x,q.y),0.34)*step(max(q.x,q.y),1.05)); }
    if(uLive==1&&(R==14||R==46)){ float r2=abs(fract(p.z*0.78)-0.5)*2.0, w2=smoothstep(0.3,0.45,r2); h=w2*0.12*fd(1.2,px); c*=mix(1.0,0.84+0.2*w2,fd(0.9,px)); c*=1.0-0.22*co*w2*fd(1.2,px); }
    else if(R==14||R==46){ h=rw*0.34*fd(0.62,px)-co*rw*0.12*fd(1.0,px); c*=mix(1.0,0.62+0.62*rw,fd(0.62,px)); c*=1.0-0.35*co*rw*fd(1.0,px); }
    else { float f1=rdg(p*vec3(0.3,0.3,0.24)+w); h=f1*f1*0.7; c*=0.74+0.5*f1*f1; }
    float wk=uLive==1?2.6:1.0, wv=sin(p.y*15.0*wk)*sin((p.z+p.x)*15.0*wk); c*=1.0+wv*0.08*fd(2.4*wk,px); c*=0.84+0.3*v3(p*0.5+w); c=mix(c,c*1.5+0.03,edge*0.6); sp=0.09; rk=0.17;
    if(uLive==0){ c=mix(c,vec3(0.17,0.022,0.018),smoothstep(0.62,0.7,v3(p*0.3+w))*0.8); } return; }
  if(R==15||R==18||R==19||R==16||R==21||R==47){ // a hard shell (a helmet, a shield), or a cap's cloth: chipped, scuffed, dirtied
    float n2=v3(p*1.1+w), n1=v3(p*0.32+w); c*=0.8+0.34*n1; float ch=smoothstep(0.76,0.82,n2*0.7+edge*0.25)*fd(1.0,px); c=mix(c,c*1.9+0.07,ch*0.6);
    c=mix(c,vec3(0.1,0.085,0.065),smoothstep(0.6,0.85,n1)*0.4); if(uLive==0) { float q=v3(p*0.45+w*1.3)*0.7+v3(p*1.6+w)*0.3; c=mix(c,vec3(0.17,0.022,0.018),smoothstep(0.64,0.7,q)*0.8); }
    h=-ch*0.06+(n1-0.5)*0.12; sp=R==16?0.5:R==47?0.05:0.42; rk=0.24; return; }
  if(R==11||R==43||R==29||R==42||R==48){ // leather, creased and scuffed pale at its edges
    float cr=rdg(p*1.3+w), lv=uLive==1?0.45:1.0; c*=mix(0.95,0.72+0.5*cr,lv); c=mix(c,c*1.9+0.05,max(edge*0.6,smoothstep(0.6,0.8,v3(p*0.7+w))*0.35)*lv); h=cr*0.14*lv*fd(1.3,px);
    if(uLive==1&&R!=29){ c=mix(c,vec3(0.2,0.175,0.14),0.55*smoothstep(3.2,0.4,p.z+1.6*(v3(p*0.9+w)-0.5))); } // (the street's dust on his boots)
     sp=0.3; rk=0.2; return; }
  if(R==25){ // blued steel: worn to bright metal along its edges, fine scratches down its length
    float s1=smoothstep(0.9,0.99,rdg(vec3(p.x*0.35+p.z*0.8,p.y*3.0,p.z*2.0-p.x*0.25)+w))*step(0.6,v3(p*0.7+w))*fd(3.0,px), n1=v3(p*0.9);
    { vec3 nn=normalize(vN); edge=smoothstep(2.2,6.0,(length(dFdx(nn))+length(dFdy(nn)))/max(px,1e-3))*fd(1.6,px); }
    c*=0.75+0.7*n1; c=mix(c,vec3(0.36,0.37,0.385),edge*(0.3+0.5*n1)+s1*0.16); h=(v3(p*3.0)-0.5)*0.02*fd(3.0,px); sp=0.82; rk=0.38; return; }
  if(R==38||R==41){ float n1=v3(p*0.7+w); c*=0.78+0.4*n1; c=mix(c,c*1.4+0.05,edge*0.6); c=mix(c,vec3(0.22,0.11,0.06),smoothstep(0.72,0.8,v3(p*0.45+w))*0.6); sp=0.62; rk=0.34; return; }
  if(R==52){ sp=0.95; rk=0.4; c*=0.7+0.6*v3(p*0.8); return; }
  if(R==26||R==49||R==53||R==54){ // polymer: stippled where it's held, rubbed smooth and pale at its corners
    float s1=v3(p*11.0)*0.6+0.2; edge*=0.45; c*=0.62+0.34*s1*fd(5.0,px)+0.16*v3(p*0.8); h=s1*0.05*fd(5.0,px); c=mix(c,c*1.8+0.05,edge*0.65); sp=0.28; rk=0.28; return; }
  if(R==45){ // oiled walnut, the grain along it
    float g=v3(vec3(p.x*0.22,p.y*2.2,p.z*2.2)), g2=v3(vec3(p.x*0.6,p.y*7.0,p.z*7.0)); c=mix(c*0.55,c*1.75,g); c*=0.86+0.28*g2*fd(5.0,px); c=mix(c,c*1.4+0.04,edge*0.5); sp=0.46; rk=0.28; return; }
  if(R==20||R==35){ c*=0.8+0.4*v3(p*1.2); c=mix(c,c*1.7+0.1,edge*0.5); sp=0.6; rk=0.3; return; }
  if(R==98){ // old stone (the graves: tools/mesh/graves.mjs): pitted, stained black where the rain runs down it, lichen on it, moss on what faces the sky and at its foot
    float big=v3(p*0.17+w), n1=v3(p*0.85+w), n2=v3(p*3.1+w), up=smoothstep(0.35,0.85,normalize(vN).z);
    c*=(0.86+0.34*big+0.24*n1)*(1.0+0.26*(n2-0.5)*fd(3.1,px));
    c*=1.0-0.4*(1.0-up)*smoothstep(0.52,0.76,v3(vec3((p.x+p.y*0.7)*0.75,2.0,p.z*0.05)+w));
    c=mix(c,vec3(0.6,0.59,0.42)*(0.7+0.5*n1),0.45*smoothstep(0.66,0.76,v3(p*0.5+w.zxy+5.0)+0.12*(n2-0.5)));
    c=mix(c,c*1.3+0.05,edge*0.5);
    float mo=max(0.62*up*smoothstep(0.56,0.86,v3(p*0.3+w.yzx)+0.4*(n1-0.5)),0.75*smoothstep(3.6,0.2,p.z+4.0*(big-0.4)+1.6*(n1-0.5)));
    c=mix(c,mix(vec3(0.21,0.24,0.12),vec3(0.36,0.38,0.2),n1)*(0.75+0.5*n2),mo);
    h=((n1-0.5)*0.12+(n2-0.5)*0.1*fd(3.1,px))*(1.0+mo); sp=0.1; rk=0.16; return; }
  if(car==1&&R==99){ // a thing painted corner by corner (what you pick up, the street's own furniture): scuffed, chipped at its edges
    float n1=v3(p*0.8+w), n2=v3(p*2.6+w); c*=0.84+0.2*n1+0.14*n2*fd(2.0,px); c=mix(c,c*1.35+0.04,edge*0.45); h=(n2-0.5)*0.05*fd(2.0,px); sp=0.3; rk=0.24; return; }
  c*=0.8+0.34*fbm(p.yz*0.42+p.x*0.3+seed); c=mix(c,vec3(0.17,0.022,0.018),bl*0.9);
}`;
const FS = shadow => `#version 300 es
precision highp float; precision highp int;
uniform float uShA; uniform int uInk; uniform vec4 uHole; uniform float uTl; uniform vec4 uBack;
in vec3 vC; in vec3 vN; in vec3 vO; in vec3 vW; in float vAO; in float vS; in vec4 vM; flat in vec4 vK; flat in vec3 vF; flat in vec3 vE; flat in vec3 vH; flat in vec3 vSk;
uniform vec4 uB; uniform vec4 uHC; uniform int uKit; uniform int uLive;
${shadow ? 'layout(location=0) out vec4 o0;' : 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;'}
${shadow ? '' : NOISE + DRESS + MATTER}
void main(){
  float pit=1.0;
  if(vW.z<-0.6){ // under the street (climbing out of it): hidden, but down in a hole of its own (uHole: where, how wide, how deep), and there it's dark
    if(uHole.z<1.0) discard;
    vec2 q=vW.xy-vec2(0.0,vW.z*uTl)-uHole.xy; float an=atan(q.y,q.x); if(length(q)>uHole.z*(1.0+0.05*sin(an*7.0)+0.05*sin(an*11.0+2.0))) discard;
    pit=mix(0.05,0.8,smoothstep(-uHole.w,0.0,vW.z)); }
  float a=vK.x;
  ${
    shadow
      ? 'o0=vec4(uShA*a*(1.0-0.7*smoothstep(0.2,1.0,vS)));' // (a lamp's shadow pales as it runs out from the figure: the lamp's head isn't a point, and a long one is mostly penumbra. Hard to its tip, every body in a crowd under a lamp threw a long dark spoke, and the street between them came up as bands of light)
      : `if(uInk==1){ float s=a*uShA; o0=vec4(0.0,0.0,0.0,s); o1=vec4(0.0); o2=vec4(0.5*s,0.5*s,0.1*s,s); return; }
  if(uInk==2){ o0=vec4(vec3(0.016,0.013,0.011),1.0); o1=vec4(uBack.rgb*uBack.w*0.42,1.0); o2=vec4(0.5,0.5,0.0,1.0); return; } // behind a lit window (behindGlass): a shape against the light, paler the further back in the room
  vec3 n=vN*inversesqrt(max(dot(vN,vN),1e-8)); float nz=max(n.z,0.0), seed=vK.z*61.0;
  vec3 c=vC;
  // the shirt's pattern, on the body as it was cut: plaid, stripes, an open jacket or vest over it, or plain
  int pat=int(vF.x+0.5);
  if(vS>0.01||(pat==5&&vM.x>0.5)){ vec3 o=vO; float m=0.0;
    if(pat==1){ float a=step(fract(o.y*0.21),0.34), b=step(fract(o.z*0.21+0.1),0.34); m=a*0.55+b*0.45-a*b*0.25; c=mix(c,c*0.45,m*vS); c=mix(c,c*1.25+0.05,step(fract(o.y*0.21+0.5),0.06)*vS*0.6); }
    else if(pat==2){ m=step(fract(o.z*0.3),0.42); c=mix(c,c*0.55,m*vS); }
    else if(pat==3){ float open=step(3.0,o.x)*step(abs(o.y),2.6+max(0.0,30.0-o.z)*0.12)*step(24.0,o.z); c=mix(c,mix(c*0.42,vec3(0.62,0.6,0.55),open),vS); } // a dark jacket hanging open on a pale shirt
    else if(pat==5){ float a=v3(o*vec3(0.34,0.34,0.24)+3.0), b=v3(o*vec3(0.5,0.5,0.34)+17.0); c=mix(c,c*vec3(0.5,0.52,0.5),smoothstep(0.54,0.58,a)); c=mix(c,c*vec3(1.5,1.36,1.12)+0.02,smoothstep(0.6,0.64,b)); } // camouflage
    else if(pat==4){ float vest=step(abs(o.y),9.0)*step(26.0,o.z)*step(abs(o.y),7.0+step(0.0,-o.x)*3.0); c=mix(c,mix(c,vec3(0.7,0.68,0.6),vest),vS); } // a vest's pale body, the arms its sleeves
  }
  if(pat>=10&&uKit==0) c=dress(c,vec3(vO.x/uB.x,vO.y/uB.y,vO.z-uB.z),pat-10,vS,vM.x,seed); // a uniform, a jacket, a dress: who it was
  // its head: a beard, stubble, a bandana over the scalp
  int sty=int(vF.y+0.5);
  if(sty>0&&uKit==0){ vec3 q=(vO-uHC.xyz)/uHC.w;
    if(sty==1||sty==2) c=mix(c,vH*0.8,vM.z*step(0.9,q.x)*step(q.z,-0.4)*step(-4.4,q.z)*(0.75+0.25*vn(q.yz*6.0)));
    if(sty==2) c=mix(c,mix(vec3(0.5,0.09,0.07),vec3(0.82,0.76,0.64),step(0.68,vn(q.yz*3.2+q.x))),vM.y);
    if(sty==3) c=mix(c,vSk*0.62*(0.8+0.4*vn(q.yz*9.0)),vM.y); }
  // what it's made of (MATTER): its own colour worn, stained and torn, the lie of its surface, how it shines
  float bl=smoothstep(0.58,0.7,fbm(vO.xz*0.16+vO.y*0.11+seed*1.7))*max(vK.w,0.0); // old blood, soaked in
  bool pk=vK.w<-1.5; // a thing to pick up (posePick): low on the street, so not darkened as a figure's feet are
  float sp=0.1, hgt=0.0, rimK=0.2;
  float px=max(length(dFdx(vO)),length(dFdy(vO))); // how much of it a pixel covers: what is finer than that is left out
  matter(int(vF.z), px, seed, bl, vK.w<-0.5?1:0, vS>0.5&&uKit==0&&pat>=10&&distance(vC,vSk)>0.02&&distance(c,vSk*0.86)<(pat==29?0.2:pat==26?0.1:0.04), c, hgt, sp, rimK);
  { // the lie of its surface, as light falls on it: the height turned into a tilt of its normal
    vec3 sx=dFdx(vW), sy=dFdy(vW); float k=length(sx)/max(length(dFdx(vO)),1e-4);
    vec3 r1=cross(sy,n), r2=cross(n,sx); float dt=dot(sx,r1);
    vec3 g=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2)*k*smoothstep(0.02,0.4,dot(n,vec3(0.0,0.41,0.912))); // (less where it turns away)
    float gl2=length(g), m2=abs(dt)*1.2; if(gl2>m2) g*=m2/gl2; // (never past the horizon at its edges)
    if(abs(dt)>1e-9) n=normalize(abs(dt)*n-g); nz=max(n.z,0.0); }
  // (pale stone holds what light there is on its upright faces too: at night the graves are what you see first)
  float sh=(int(vF.z)==98?0.66+0.34*nz:0.4+0.6*pow(nz,1.2))*mix(1.0,vAO,0.8)*(pk?mix(0.8,1.0,smoothstep(0.0,5.0,vW.z)):mix(0.62,1.0,smoothstep(0.0,26.0,vW.z)));
  vec3 em=vec3(0.5,0.64,0.82)*pow(1.0-clamp(dot(normalize(vN),vec3(0.0,0.41,0.912)),0.0,1.0),2.2)*rimK+vec3(pk?0.0:vK.y)+vE*vM.w+gE;
  // ...and now and then a shine runs across it, corner to corner (vK.y: where the band is, in its own units), as light
  // catches a lid or a can: what tells you at a glance it's a thing you could take, not more of the street
  if(pk) em+=vec3(1.0,0.93,0.78)*0.75*exp(-pow((vO.x*0.8-vO.y*0.6-vK.y)/1.7,2.0))*(0.35+0.65*nz);
  if(sty==0) em+=vec3(0.42,0.52,0.66)*vM.z*(0.12*smoothstep(0.55,1.0,nz)*(0.45+0.55*vn(vO.xy*0.07+n.xy*2.2+seed))+0.13*pow(1.0-clamp(dot(n,vec3(0.0,0.41,0.912)),0.0,1.0),2.5)); // a car's paint and glass, a gun's steel: the sky in them
  sh*=pit; em*=pit;
  o0=vec4(c*sh*a,a); o1=vec4(em*a,a); o2=vec4((n.xy*0.5+0.5)*a,sp*a,a);`
  }
}`;
let P = null,
  bad = false,
  pend = null;
function warm() {
  if (P || bad || pend || !gl) return;
  try {
    const ext = gl.getExtension('KHR_parallel_shader_compile'),
      one = shadow => {
        const p = gl.createProgram(),
          sh = (type, src) => {
            const o = gl.createShader(type);
            gl.shaderSource(o, src);
            gl.compileShader(o);
            gl.attachShader(p, o);
            return o;
          },
          vs = sh(gl.VERTEX_SHADER, VS(shadow)),
          fs = sh(gl.FRAGMENT_SHADER, FS(shadow));
        gl.linkProgram(p);
        return { p, vs, fs };
      };
    pend = { ext, body: one(false), shadow: one(true) };
  } catch (err) {
    fail(err);
  }
}
function fail(err) {
  bad = true;
  pend = null;
  console.warn('The First Dead: the 3D figures could not be built here, so the pictures stand in', err);
}
function ready() {
  if (P) return true;
  if (bad) return false;
  if (!pend) warm();
  if (!pend) return false;
  const { ext, body, shadow } = pend;
  if (
    ext &&
    !(
      gl.getProgramParameter(body.p, ext.COMPLETION_STATUS_KHR) &&
      gl.getProgramParameter(shadow.p, ext.COMPLETION_STATUS_KHR)
    )
  )
    return false;
  pend = null;
  for (const { p, vs, fs } of [body, shadow])
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      fail(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p));
      return false;
    }
  P = { body: progFinish(body.p), shadow: progFinish(shadow.p) };
  return true;
}
export const fig3dWarm = warm;
// whether the 3D figures draw now: switched on, the meshes in, the shaders built
export const fig3dOn = () => opt.b3d !== false && !bad && !!gl && !!FIG.models && ready();

// ---------- each frame: one row of the bone texture per figure ----------
let TEX = null,
  DATA = null,
  frame = 0,
  rowN = 0,
  upTo = 0;
export function fig3dFrame() {
  frame++;
  rowN = 0;
  upTo = 0;
  FIG.drawn = FIG.calls = 0;
}
function tex() {
  if (!TEX) {
    TEX = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, TEX);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TW, ROWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    DATA = new Float32Array(TW * 4 * ROWS);
  }
  return TEX;
}
// its row this frame, posed
function rowOf(e) {
  if (e._f3 === frame) return e._r3;
  if (rowN >= ROWS) return -1;
  tex();
  e._f3 = frame;
  e._r3 = rowN++;
  POSE(e, DATA, e._r3 * TW * 4);
  // (a jump in its pose since last frame eased out: inertia.js; one of the dead's going down, getting up or dragging
  // itself, its hips' as well. A body falling dead is ragdoll.js's, from the pose shown last; one that dies some other
  // way, a crawler say, is eased into it)
  const MM = e.__MM,
    o = e._r3 * TW * 4,
    man = e === GS.P || !!e.npc;
  if (!MM || e.gone || e.ride) return e._r3;
  const dead = e.dying !== undefined,
    low = e.down > 0 || e.crawl || e.half || dead;
  if (!(dead && (e._rg || e.dying > 2)) && !(man && (low || e.hp <= 0)) && !e._gfk)
    inert(e, DATA, o, MM, man, DATA[o + NB * 12 + 24] | 0, e.down > 0 && e._rk && !e._rk.left); // (falling, knocked down, it's a body's own weight that moves it)
  if (man && e._lhv) holdFore(e, DATA, o, MM);
  // (how it stood or lay, as shown, kept: killed or knocked down, that's what falls)
  if (!man && !dead && !e.crawl && !e.half && MM.rest.length === 22) {
    const L = e._lv || (e._lv = { m: new Float32Array(22 * 12), x: 0, y: 0, t: 0 });
    for (let i = 0; i < 22 * 12; i++) L.m[i] = DATA[o + i];
    L.x = e.x;
    L.y = e.y;
    L.t = GS.time;
  }
  return e._r3;
}

// ---------- the skeleton: rotations as 3×3 (row-major), bones posed by forward kinematics and two-bone reach ----------
let REST = null;
// every vector and turn made while posing comes from these pools, handed out afresh for each figure (poolReset): a
// crowd's worth of little arrays a frame would otherwise keep the garbage collector busy and the frames uneven
const POOL9 = [],
  POOL3 = [];
let p9 = 0,
  p3 = 0;
const poolReset = () => (p9 = p3 = 0),
  m9 = () => POOL9[p9++] || (POOL9[p9 - 1] = new Array(9)),
  v3 = (x, y, z) => {
    const v = POOL3[p3++] || (POOL3[p3 - 1] = [0, 0, 0]);
    v[0] = x;
    v[1] = y;
    v[2] = z;
    return v;
  };
const I3 = () => {
    const R = m9();
    R.fill(0);
    R[0] = R[4] = R[8] = 1;
    return R;
  },
  mm = (A, B) => {
    const C = m9(),
      b0 = B[0],
      b1 = B[1],
      b2 = B[2],
      b3 = B[3],
      b4 = B[4],
      b5 = B[5],
      b6 = B[6],
      b7 = B[7],
      b8 = B[8];
    for (let i = 0; i < 9; i += 3) {
      const x = A[i],
        y = A[i + 1],
        z = A[i + 2];
      C[i] = x * b0 + y * b3 + z * b6;
      C[i + 1] = x * b1 + y * b4 + z * b7;
      C[i + 2] = x * b2 + y * b5 + z * b8;
    }
    return C;
  },
  mv = (A, v) =>
    v3(
      A[0] * v[0] + A[1] * v[1] + A[2] * v[2],
      A[3] * v[0] + A[4] * v[1] + A[5] * v[2],
      A[6] * v[0] + A[7] * v[1] + A[8] * v[2]
    ),
  // (the other way: from the world into A's own)
  mTv = (A, v) =>
    v3(
      A[0] * v[0] + A[3] * v[1] + A[6] * v[2],
      A[1] * v[0] + A[4] * v[1] + A[7] * v[2],
      A[2] * v[0] + A[5] * v[1] + A[8] * v[2]
    ),
  add = (a, b) => v3(a[0] + b[0], a[1] + b[1], a[2] + b[2]),
  sub = (a, b) => v3(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  mul = (a, k) => v3(a[0] * k, a[1] * k, a[2] * k),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  nrm = a => {
    const l = len(a) || 1;
    return v3(a[0] / l, a[1] / l, a[2] / l);
  },
  cross = (a, b) => v3(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
// a turn of th about the unit axis k
function rotA(k, th) {
  const c = Math.cos(th),
    s = Math.sin(th),
    t = 1 - c,
    x = k[0],
    y = k[1],
    z = k[2],
    R = m9();
  R[0] = t * x * x + c;
  R[1] = t * x * y - s * z;
  R[2] = t * x * z + s * y;
  R[3] = t * x * y + s * z;
  R[4] = t * y * y + c;
  R[5] = t * y * z - s * x;
  R[6] = t * x * z - s * y;
  R[7] = t * y * z + s * x;
  R[8] = t * z * z + c;
  return R;
}
// the least turn taking direction a onto direction b
function rotTo(a, b) {
  a = nrm(a);
  b = nrm(b);
  const c = cross(a, b),
    s = len(c),
    d = dot(a, b);
  if (s < 1e-6) return d > 0 ? I3() : rotA(Math.abs(a[0]) < 0.9 ? nrm(cross(a, [1, 0, 0])) : [0, 0, 1], Math.PI);
  return rotA(mul(c, 1 / s), Math.atan2(s, d));
}
// where the middle joint goes so two bones of lengths L1, L2 reach from h to f, bending toward pole
function ik(h, f, L1, L2, pole) {
  let v = sub(f, h),
    d = len(v);
  const mx = (L1 + L2) * 0.999;
  if (d > mx) {
    f = add(h, mul(v, mx / d));
    v = sub(f, h);
    d = mx;
  }
  d = Math.max(d, Math.abs(L1 - L2) + 0.01);
  const dir = mul(v, 1 / d),
    a = (L1 * L1 - L2 * L2 + d * d) / (2 * d),
    hh = Math.sqrt(Math.max(0, L1 * L1 - a * a)),
    pp = nrm(sub(pole, mul(dir, dot(pole, dir))));
  return [add(h, add(mul(dir, a), mul(pp, hh))), f];
}
// writes a bone: world turn R, its joint in the world J (rest joint j0): a corner p goes to R (p - j0) + J
function bone(D, o, b, R, J, j0) {
  const q = o + b * 12,
    x = j0[0],
    y = j0[1],
    z = j0[2];
  for (let i = 0; i < 3; i++) {
    const a0 = R[i * 3],
      a1 = R[i * 3 + 1],
      a2 = R[i * 3 + 2];
    D[q + i * 4] = a0;
    D[q + i * 4 + 1] = a1;
    D[q + i * 4 + 2] = a2;
    D[q + i * 4 + 3] = J[i] - (a0 * x + a1 * y + a2 * z);
  }
}
// a limb of two bones (b1 from joint a, b2 to its end) turned so the end reaches tgt; parent turn Rp
// (given the limb's own turns, Rb, as posed: each bone turned from its own only as far as it must be to reach, so
// its twist about its length is kept: reaching where it already is, it stays exactly as it was)
function limb(D, o, b1, b2, Rp, A, tgt, pole, k, Rb, far = 1) {
  // (far: it reaches with that much of its second bone: a forearm's wrist is short of where its bone ends)
  const r = REST,
    j1 = r[b1],
    j2 = r[b2],
    j3 = MODEL_END[b2],
    u1 = sc3(sub(j2, j1), k),
    u2 = sc3(sub(j3, j2), k),
    [M, E] = ik(A, tgt, len(u1), len(u2) * far, pole),
    B1 = Rb ? Rb[0] : Rp,
    R1 = mm(rotTo(mv(B1, u1), sub(M, A)), B1),
    B2 = Rb ? mm(rotTo(mv(B1, u1), sub(M, A)), Rb[1]) : R1,
    R2 = mm(rotTo(mv(B2, u2), sub(E, M)), B2);
  bone(D, o, b1, mul3(R1, k), A, j1);
  bone(D, o, b2, mul3(R2, k), M, j2);
  return [R2, E, M];
}
// a figure's build: k = [across, up]; a turn R with the build in it (corners are scaled, then turned)
const sc3 = (v, k) => v3(v[0] * k[0], v[1] * k[0], v[2] * k[1]),
  mul3 = (R, k) => {
    const M = m9();
    for (let i = 0; i < 9; i += 3) {
      M[i] = R[i] * k[0];
      M[i + 1] = R[i + 1] * k[0];
      M[i + 2] = R[i + 2] * k[1];
    }
    return M;
  };
let MODEL_END = null;

const SKINS = [
    [0.6, 0.66, 0.5],
    [0.66, 0.6, 0.5],
    [0.55, 0.61, 0.58],
    [0.52, 0.55, 0.57],
    [0.64, 0.6, 0.46],
  ],
  PANTS = [
    [0.2, 0.21, 0.26],
    [0.28, 0.25, 0.2],
    [0.17, 0.17, 0.17],
    [0.3, 0.31, 0.33],
    [0.24, 0.27, 0.22],
    [0.36, 0.32, 0.25],
  ],
  HAIR = [
    [0.16, 0.12, 0.09],
    [0.09, 0.08, 0.07],
    [0.32, 0.24, 0.14],
    [0.45, 0.43, 0.4],
    [0.26, 0.15, 0.08],
  ];
const hsh = (n, k) => {
  const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
// turns as quaternions, to blend one turn into another (a body tipping from standing to lying)
function quatOf(R) {
  const t = R[0] + R[4] + R[8];
  let w, x, y, z;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    w = s / 4;
    x = (R[7] - R[5]) / s;
    y = (R[2] - R[6]) / s;
    z = (R[3] - R[1]) / s;
  } else if (R[0] > R[4] && R[0] > R[8]) {
    const s = Math.sqrt(1 + R[0] - R[4] - R[8]) * 2;
    w = (R[7] - R[5]) / s;
    x = s / 4;
    y = (R[1] + R[3]) / s;
    z = (R[2] + R[6]) / s;
  } else if (R[4] > R[8]) {
    const s = Math.sqrt(1 + R[4] - R[0] - R[8]) * 2;
    w = (R[2] - R[6]) / s;
    x = (R[1] + R[3]) / s;
    y = s / 4;
    z = (R[5] + R[7]) / s;
  } else {
    const s = Math.sqrt(1 + R[8] - R[0] - R[4]) * 2;
    w = (R[3] - R[1]) / s;
    x = (R[2] + R[6]) / s;
    y = (R[5] + R[7]) / s;
    z = s / 4;
  }
  return [w, x, y, z];
}
function matOf([w, x, y, z]) {
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - w * z),
    2 * (x * z + w * y),
    2 * (x * y + w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z - w * x),
    2 * (x * z - w * y),
    2 * (y * z + w * x),
    1 - 2 * (x * x + y * y),
  ];
}
function slerpR(A, B, t) {
  if (t <= 0) return A;
  if (t >= 1) return B;
  const a = quatOf(A);
  let b = quatOf(B),
    d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) {
    b = b.map(v => -v);
    d = -d;
  }
  let q;
  if (d > 0.9995) q = a.map((v, i) => v + (b[i] - v) * t);
  else {
    const th = Math.acos(d),
      s = Math.sin(th);
    q = a.map((v, i) => (v * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s);
  }
  const l = Math.hypot(...q);
  return matOf(q.map(v => v / l));
}
const AXZ = [0, 0, 1],
  AXY = [0, 1, 0],
  AXX = [1, 0, 0];
const Rz = a => rotA(AXZ, a),
  Ryb = a => rotA(AXY, a), // about the body's own right: + bends it forward
  Rxb = a => rotA(AXX, a); // about its own front: + leans it to its left
const lyS = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angLerp = (a, b, t) => a + angDiff(a, b) * t;
// which bones a figure has lost (a bit for each): its arms, its head, its legs (a crawler), all below the waist (half)
function lostOf(e) {
  let m = 0;
  if (e.lost && e.lost[0]) m |= (1 << 6) | (1 << 7);
  if (e.lost && e.lost[1]) m |= (1 << 4) | (1 << 5);
  if (e.headless) m |= 1 << 3;
  if (e.crawl || e.half) m |= 0b11111100000000;
  if (e.half) m |= 1;
  return m;
}

// ---------- the ordinary zombie, posed from what it is doing (the same numbers and states its pictures move by) ----------
// ---------- what the ordinary dead wear: who they were (e.v, the 2D pictures' outfit; e.hv, their head) ----------
const DRESSED = { zombie: 1, lean: 1, gaunt: 1, bloat: 1 },
  LONG = { 0: 1, 1: 1, 2: 1, 3: 1, 5: 1, 7: 1, 8: 1, 9: 1, 11: 1, 12: 1, 13: 1, 14: 1, 17: 1, 18: 1 }, // sleeves to the wrist
  FULL = { 3: 1, 4: 1, 5: 1, 6: 1, 9: 1, 11: 1 }, // uniforms: full-length trousers
  CAPS = [0, 2, 3, 7, 8, 9, 11, 13], // a cap's colours (the shader's HAT list)
  KNITS = [3, 8, 9, 7, 10, 11, 2, 0];
// e's look for this model, worked out once: its pattern or outfit, sleeves, trousers, hair, what it wears on its head
function lookOf(e, name, id) {
  if (e._lk && e._lk.m === name) return e._lk;
  if (e.was) {
    // one of your people: what they had on, the colour gone out of their skin and the night's dirt in the cloth
    const W = e.was.lk,
      g = (W.sk[0] + W.sk[1] + W.sk[2]) / 3;
    return (e._lk = {
      m: name,
      kits: (W.kits || [W.hd]).filter(k => k !== 'brim' && k !== 'helm'), // (a wide hat stayed where they fell)
      pat: W.pat,
      slv: W.sl,
      pa: W.pa.map(x => x * 0.8),
      paw: 1.1,
      ha: W.ha,
      bald: false,
      sty: 0,
      hat: W.hat || 0,
      sk: W.sk.map((x, i) => (x * 0.45 + g * 0.55) * [0.88, 1, 0.86][i]),
      sh: W.sh.map(x => x * 0.85),
    });
  }
  if (name === 'grave')
    return (e._lk = {
      m: name,
      kits: ['brim'],
      pat: 32, // the groundskeeper's coveralls, long in the ground (DRESS 22)
      slv: 2,
      pa: [0.24, 0.23, 0.18], // (the coveralls' legs, a shade darker: worn through at the knees with kneeling)
      paw: 1.1,
      ha: [0.5, 0.5, 0.48],
      bald: false,
      sty: 1, // (grey stubble)
      hat: 3 + 16 * 14, // a wide black hat, its band brown
    });
  if (name === 'pz')
    return (e._lk = {
      m: name,
      kits: null,
      pat: 30, // the ward's gown (DRESS 20)
      slv: 1,
      pa: [0.5, 0.6, 0.6], // (the gown's skirt, to the knee; bare below)
      paw: 0.62,
      ha: [0.16, 0.14, 0.13],
      bald: true,
      sty: 0,
      hat: 0,
    });
  if (name === 'chief')
    return (e._lk = {
      m: name,
      kits: ['fire'],
      pat: 31, // his turnout coat, what the fire left of it (DRESS 21)
      slv: 2,
      pa: [0.46, 0.38, 0.22], // the turnout trousers, bands at the shins
      paw: 1.1,
      ha: [0.16, 0.13, 0.1],
      bald: true,
      sty: 0,
      hat: 6 + 16 * 3, // a chief's white helmet
    });
  const kd = e.kind,
    v = e.v || 0,
    // the head to go with a uniform: the biker's bandana, the trucker's cap, combed for the funeral, the groundskeeper's cap
    hv = v === 8 ? 9 : v === 7 ? 8 : v === 9 ? 10 : v === 11 ? 7 : e.hv || 0,
    dressed = DRESSED[name] && !kd && (e.type === 'skitter' || e.type === 'mini'),
    L = { m: name, kits: null, pat: 0, slv: 1, pa: null, paw: 1.1, ha: null, bald: false, sty: 0, hat: 0 };
  L.ha = HAIR[Math.floor(hsh(id, 33) * HAIR.length)];
  L.bald = hsh(id, 37) >= 0.7;
  if (!dressed) {
    if (name === 'riot') L.kits = ['shield'];
    else if (name === 'brute' && e.trait === 'armored')
      L.kits = ['plates', 'bhelm']; // (rounds stop in it: you can see why)
    else if (kd === 'blind') {
      L.kits = ['beanie']; // his head bandaged, eyes and all: from above a white cap no one else has
      L.hat = 6 + 16 * 6;
    }
    return (e._lk = L);
  }
  L.pat = v === 0 ? Math.floor(hsh(id, 47) * 5) : v === 1 ? 1 : 10 + v;
  L.slv = v === 16 ? 0 : LONG[v] ? 2 : 1;
  const pc = pantsOf(e);
  L.pa = Array.isArray(pc) ? pc : PANTS[Math.floor(hsh(id, 31) * PANTS.length)];
  L.paw = v === 18 ? 0 : FULL[v] || hsh(id, 39) >= 0.25 ? 1.1 : 0.62;
  // the head: a hat for the job, or what it wore that day; hair long or up, a beard, a shaved head, a bandana
  const r = hsh(id, 51);
  let head = null;
  if (hv === 3) head = 'police';
  else if (hv === 5) head = 'fire';
  else if (hv === 6) head = 'hard';
  else if (hv === 7 || hv === 8) head = 'cap';
  else if (hv === 11) head = 'long';
  else if (hv === 12) head = 'beanie';
  else if (hv === 15) head = 'bun';
  else if (hv === 16) head = 'capb';
  else if (hv === 17) head = 'hood';
  else if (hv === 9 || hv === 10 || hv === 13) head = null;
  else head = r < 0.2 ? 'long' : r < 0.26 ? 'bun' : r < 0.36 ? 'cap' : r < 0.42 ? 'beanie' : null;
  if (v === 18 && !head) head = r < 0.6 ? 'long' : 'bun'; // the mourners
  const c1 = CAPS[Math.floor(hsh(id, 53) * CAPS.length)];
  L.hat =
    head === 'police'
      ? 2 + 16 * 3
      : head === 'fire'
        ? (hsh(id, 55) < 0.5 ? 3 : 12) + 16 * 3
        : head === 'hard'
          ? [4, 5, 6][Math.floor(hsh(id, 55) * 3)]
          : head === 'cap' && v === 11
            ? 7 + 16 * 7 // a groundskeeper's: green
            : head === 'cap' && (hv === 7 || hv === 8)
              ? 0 + 16 * 1 // a trucker's cap: red front, white mesh back
              : head === 'beanie'
                ? KNITS[Math.floor(hsh(id, 55) * KNITS.length)]
                : c1 + 16 * c1;
  if (hv === 15) L.ha = [0.6, 0.6, 0.58];
  else if (hv === 14) L.ha = [0.62, 0.5, 0.3];
  else if (hv === 10) L.ha = [0.12, 0.1, 0.09];
  if (head === 'long' || head === 'bun' || hv === 10 || hv === 14 || hv === 15) L.bald = false;
  L.sty = hv === 9 ? 2 : hv === 13 ? 3 : head !== 'long' && head !== 'bun' && v !== 18 && hsh(id, 57) < 0.18 ? 1 : 0;
  if (hv === 13) L.bald = true;
  const kits = [];
  if (head) kits.push(head);
  if (v === 12 && head !== 'hood') kits.push('hoodd');
  L.kits = kits.length ? kits : null;
  return (e._lk = L);
}
// its eyes, lit: an elite's catch the light like an animal's (amber, blinking now and then); the others' throw back
// your flashlight when they look straight down it at you
function eyeGlow(e, out) {
  out[0] = out[1] = out[2] = 0;
  if (e.dead || e.dormant || e.dying !== undefined || e.down > 0) return out;
  const v = e.sv ?? 1;
  if (e.elite) {
    if (v < 0.55) return out;
    const bl = Math.sin(GS.time * 0.9 + (e.id || 0) * 1.7) > 0.96 ? 0.15 : 1;
    out[0] = 0.9 * v * bl;
    out[1] = 0.42 * v * bl;
    out[2] = 0.08 * v * bl;
    return out;
  }
  const P = GS.P;
  if (!P || GS.state === 'menu') return out;
  const dx = e.x - P.x,
    dy = e.y - P.y,
    d = Math.hypot(dx, dy);
  if (d > 560 || d < 40) return out;
  const da = Math.atan2(dy, dx),
    off = Math.abs(angDiff(P.aimA, da)),
    face = Math.abs(angDiff(e.__ha ?? e.a, da + Math.PI));
  if (off > 0.42 || face > 0.9) return out;
  const k = (1 - off / 0.42) * (1 - face / 0.9) * (1 - d / 560) * v * 1.6;
  out[0] = k;
  out[1] = k * 0.95;
  out[2] = k * 0.78;
  return out;
}
const EYE = [0, 0, 0];
// life size in the street (core/scale.js: 20 units to the metre, and a touch over): the models are a grown man 55
// tall, so 0.64 of that is 1.75 m; a big dog 1.1 m from nose to tail; the brute a little bigger again
export const FIGK = ((1.75 * PER_M) / 55) * HEROIC,
  DOGK = 0.45 * HEROIC;
FIG.figk = FIGK;
// how this one walks, its own from the start (a hash of who it is): how much it rolls from side to side, how far it
// leans into the walk and lurches forward now and then, how high it lifts its feet (a shuffler barely does), how wide
// it stands and turns its toes out, one leg taking a shorter step than the other, its head nodding or hanging to a
// side, its shoulders twisting, its arms swinging or hardly at all
function gaitOf(e) {
  if (e._g && e._g.id === e.id) return e._g;
  const id = e.id || 0,
    h = n => hsh(id, 200 + n),
    shuffle = h(1) < 0.3;
  e._g = {
    id: e.id,
    sway: 0.55 + h(2) * 1.2,
    lean: -0.04 + h(3) * 0.3,
    lurch: h(4) < 0.35 ? 0.35 + h(5) * 0.4 : 0,
    lift: shuffle ? 0.2 + h(6) * 0.25 : 0.8 + h(6) * 0.6,
    stance: 0.8 + h(7) * 0.55,
    toe: -0.1 + h(8) * 0.45,
    hitch: h(9) < 0.4 ? 0.55 + h(10) * 0.3 : 1,
    hs: h(11) < 0.5 ? 1 : -1,
    bob: h(12) < 0.4 ? 0.05 + h(13) * 0.1 : 0,
    tilt: h(14) < 0.3 ? (h(15) - 0.5) * 0.9 : 0,
    twist: h(16) * 0.12,
    arms: h(17) < 0.25 ? 0.25 : 0.7 + h(18) * 0.7,
  };
  return e._g;
}
// a lurch: every few steps it pitches forward and catches itself (0..1, a short pulse)
const lurchOf = (e, ph) => Math.pow(Math.max(0, Math.sin(ph * 0.25 + (e.id || 0) * 1.3)), 10);
function poseZombie(e, D, o) {
  poolReset();
  const name = modelOf(e) || 'zombie',
    MM = FIG.models[name] || FIG.models.zombie,
    F = MM.f;
  REST = MM.rest14 || MM.rest;
  MODEL_END = MM.ends14 || MM.ends;
  const r = REST,
    dead = e.dying !== undefined,
    id = e.id || 0,
    bs = (e.sc || 1) * MM.scale * FIGK * (e.bs || 1) * (name === 'brute' ? 1.2 : 1),
    k = [bs * (0.5 + 0.5 * (e.bw || 1)), bs], // its size (across, up): its kind's, its own height and build
    // its build against the ordinary zombie's: across the shoulders (kw) and hips (kp), its arms' reach (ka), its legs
    // (kl), its height (kh)
    kw = k[0] * F.bw,
    kp = k[0] * F.hw,
    ka = k[0] * F.ba,
    kl = k[1] * F.bl,
    kh = k[1] * F.bh,
    brute = name === 'brute',
    hulking = brute,
    hop = name === 'hopper',
    fat = hop || name === 'bloat',
    spit = name === 'spitter',
    riot = name === 'riot',
    t = GS.time,
    lost = lostOf(e),
    // on the ground: dying, knocked down (or playing dead), crawling on its hands, or half a body
    ground = dead || e.down > 0 || e.crawl || e.half,
    H = r[0][2] * k[1], // its hips' height, standing
    hipT = 3.6 * kw * (fat ? 1.7 : 1), // ... and lying, on its front or its back (on its gut, if it has one)
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]);
  let yaw = e.c3d && e._ax ? e._ax.yaw : e.a || 0,
    Rp, // the hips' turn
    Jp, // where they are
    chestBend = 0,
    chestSide = 0,
    headUp = 0,
    feet = null, // the feet's targets (world), [right, left]; null: worked out standing
    hands = null, // the hands' targets (world); null: worked out standing
    uprightK = 1, // how much of the standing figure's carriage it has (sway, reach, head turn)
    lieR = null;
  // ---- on the ground ----
  if (ground) {
    const st = lyState(e),
      crawl = (e.crawl || e.half) && !dead,
      // on its back: knocked down, as the game decided (its getting up depends on it); killed, as it fell: thrown
      // backward it lands on its back, forward on its face (no turning over in the air)
      sup = crawl
        ? false
        : dead
          ? Math.abs(angDiff(e.a || 0, e.fallA ?? (e.a || 0) + Math.PI)) > Math.PI / 2
          : !!e.sup && supOK(e),
      A = crawl ? crawlHd(e) : (e.fallA ?? e.a + Math.PI), // where its head points as it lies
      el = dead || crawl ? 0 : downEl(e),
      s1 = dead || crawl ? 0 : st.pl, // hands planted
      s2 = dead || crawl ? 0 : lyS(0.82, 1.13, el), // knees under it (or sitting up)
      s3 = dead || crawl ? 0 : lyS(1.06, 1.24, el), // up on its knees
      s4 = dead || crawl ? 0 : lyS(1.24, 1.55, el), // on its feet
      g0 = st.g; // how far it has gone over
    // how it dies, decided once from the blow (the speed the game threw the body at): an ordinary round and its
    // knees go first and it slumps, then over; buckshot or a blast throws it off its feet; headless, it drops
    if (dead && e._dk === undefined) {
      const sp = Math.hypot(e.rvx || 0, e.rvy || 0);
      e._dk = e.headless ? 2 : sp > 330 || (e.vz || 0) > 40 ? 1 : 0;
    }
    const dk = dead ? e._dk : -1,
      td = dead ? e.dying : 0,
      g = dk === 1 ? Math.min(1, g0 * 1.3) : g0,
      buckle =
        dk === 0 || dk === 2 ? (1 - g) * Math.sin((Math.min(1, td / (dk === 2 ? 0.12 : 0.22)) * Math.PI) / 2) : 0,
      fly = dk === 1 ? Math.sin(Math.min(1, td / 0.5) * Math.PI) : 0;
    const Hd = sup ? A + Math.PI : A, // its heading lying down: toward its head face down, toward its feet on its back
      Rlie = sup ? mm(Rz(Hd), Ryb(-Math.PI / 2)) : mm(Rz(Hd), Ryb(Math.PI / 2));
    // up again: the body's tilt comes back (all fours, then kneeling, then standing), turning to where it goes
    const hd = angLerp(Hd, e.a, s3),
      tilt = sup ? -Math.PI / 2 + (Math.PI / 2) * (0.85 * s2 + 0.15 * s3) : (Math.PI / 2) * (1 - 0.4 * s2 - 0.6 * s3),
      Rup = mm(Rz(hd), Ryb(tilt));
    const Rst = Rz(dead ? e.a || 0 : e.a || 0); // standing, as it was when it went over
    lieR = s2 > 0 || s3 > 0 ? Rup : Rlie;
    Rp = slerpR(Rst, lieR, g);
    yaw = hd;
    uprightK = s4;
    // its waist: where the game keeps it (it travels out from the feet as it goes over), at its height
    const zLie = sup ? 4.1 * kw : hipT,
      zKneel = 13.6 * kl,
      z0 = zLie + (H - zLie) * Math.cos((g * Math.PI) / 2),
      z1 = sup ? lerp(z0, zLie + 1, s2) : lerp(z0, zKneel, s2),
      z2 = lerp(z1, zKneel + 1, s3);
    Jp = [e.x, e.y, lerp(z2, H, s4) + (dead ? (e.z || 0) - buckle * H * (dk === 2 ? 0.5 : 0.32) + fly * 7 : 0)];
    // pushing up: its back arches and its head comes up; sitting up on its back it hunches over its knees
    chestBend = dead
      ? (hsh(id, 51) - 0.5) * 0.3 + buckle * 0.5 - fly * 0.3
      : sup
        ? 0.25 * s2
        : -0.55 * s1 * (1 - s2) + 0.25 * s2 * (1 - s3);
    chestSide = dead ? (hsh(id, 53) - 0.5) * 0.5 : 0;
    headUp = dead ? (hsh(id, 55) - 0.5) * 0.8 * g + buckle * 0.5 - fly * 0.5 : crawl ? -0.5 : -0.35 * s1 * (1 - s3);
    // the limbs on the ground: where they lie (dead, in the pose it fell in), are planted, or reach and haul it on
    const hdF = [Math.cos(hd), Math.sin(hd), 0],
      hdR = [-Math.sin(hd), Math.cos(hd), 0],
      G = (base, f, s, z) => [base[0] + hdF[0] * f + hdR[0] * s, base[1] + hdF[1] * f + hdR[1] * s, z],
      gz = 1.4 * k[0],
      sp = e.splay ?? 0.6;
    if (g > 0.02 || s4 < 1) {
      feet = [1, -1].map(sd => {
        const ly = sd * (3.8 + sp * 4) * kp,
          lie = G(Jp, sup ? H * 0.98 : -H * 0.98, ly, gz), // straight out from the hips
          knee = sup ? G(Jp, 14 * kl, ly * 0.8, gz) : G(Jp, -12.5 * kl, ly * 0.75, gz), // drawn up: knees up (on its back), shins flat behind (kneeling)
          stand = G(Jp, (sd === (id % 2 ? 1 : -1) ? 4 : -1) * kl, sd * 4.3 * kp, r[10][2] * k[1]),
          f1 = [0, 1, 2].map(i => lerp(lie[i], knee[i], s2));
        return [0, 1, 2].map(i => lerp(f1[i], stand[i], s4));
      });
      if (g < 1) {
        // still going over: the feet stay where they stood
        const fd = [Math.cos(e.a || 0), Math.sin(e.a || 0), 0],
          fr = [-fd[1], fd[0], 0];
        feet = feet.map((f, i) => {
          const sd = i ? -1 : 1,
            st0 = [e.x + fr[0] * sd * 4.3 * kp, e.y + fr[1] * sd * 4.3 * kp, r[10][2] * k[1]];
          return [0, 1, 2].map(j => lerp(st0[j], f[j], g * g));
        });
      }
      if (crawl) {
        // hand over hand: a hand reaches out ahead and is put down on the street; there it stays while the body is
        // hauled up to it, then it's lifted and reaches out again, the hands by turns. The crawl goes by the ground
        // it covers, not the clock (a planted hand doesn't slide; stopped, it finishes a reach and rests on both)
        const C = crawlOf(e, Jp, hd, kh, kw, gz);
        hands = C.hands;
        if (e.pin && e.lurk === 'grab' && GS.P && !dead) hands[0] = [GS.P.x, GS.P.y, gz + 2]; // pinned, it has your ankle
        Jp = C.Jp;
        chestSide = C.roll;
        headUp = -0.5 + C.bob;
      } else if (!dead && e.lurk === 'grab' && GS.P) {
        hands = [1, -1].map(sd => (sd > 0 ? [GS.P.x, GS.P.y, gz] : G(Jp, 16 * kh, -9 * kw, gz))); // it has your ankle
      } else {
        const pose = e.apose ?? 1,
          tw =
            dead && e.dying > 0.6 && e.dying < 2.2 && id % 3 === 0
              ? Math.sin(e.dying * 31 + id) * (2.2 - e.dying) * 0.8
              : 0;
        hands = [1, -1].map(sd => {
          const up = pose === 0 || (pose === 2 && sd < 0),
            out = pose === 3,
            along = sup ? -1 : 1, // its head's way, in the heading's terms
            lyingAt = up
              ? G(Jp, along * 36 * kh, sd * 6 * kw, gz)
              : out
                ? G(Jp, along * 16 * kh, sd * 24 * ka, gz)
                : G(Jp, along * 2 * kh, sd * 10 * kw, gz),
            planted = sup ? G(Jp, -2 * kh, sd * 10 * kw, gz) : G(Jp, 16 * kh, sd * 8 * kw, gz); // by its shoulders to push up; by its hips to sit up
          let h = [0, 1, 2].map(i => lerp(lyingAt[i], planted[i], s1));
          h[1] += tw * sd;
          return h;
        });
        if (g < 1) {
          uprightK = Math.max(uprightK, 1 - g); // its arms still out as it goes over...
          const up = Math.sin(g * Math.PI) * (dk === 1 ? 16 : 9);
          for (const h of hands) h[2] += up; // ...and flung up by the fall
        }
      }
    }
  }
  // ---- on its feet (or climbing out of the ground, or getting the last of the way up) ----
  const G = gaitOf(e),
    // (how much of it is going, eased: a brute was at full swing the first frame of its charge, its shoulders thrown round)
    mv0 = dead || ground ? 0 : Math.min(1, Math.hypot(e.vx || 0, e.vy || 0) / 50),
    mvv = e.type === 'beetle' ? eased(e, 'mvv', mv0, 10) : mv0,
    ph = (e.stride || 0) * Math.PI * 2,
    run = !!e.run,
    limp = e.limp && !run,
    em = e.emerge < 1 ? e.emerge : 1,
    fk = e.flT > 0 && !dead ? (e.flT / 0.16) * (IN22 ? 0.3 : 1) : 0, // (on the 22, a little: the recorded hit does the rest)
    U = uprightK,
    // each kind's own moves (0..1): the brute rearing, charging, stunned against a wall; the bloater swelling to burst;
    // the spitter hunched to spit; the screamer drawing breath and screaming, head back and arms out; the riot cop
    // shoving with its shield; the climber on all fours
    live = !dead && !ground,
    rear = eased(e, 'rear', live && hulking && e.st === 'rear' ? 1 : 0, 0, 0.36),
    chg = eased(e, 'chg', live && hulking && e.st === 'charge' ? 1 : 0, 0, 0.36),
    stun = eased(e, 'stun', live && hulking && e.st === 'stun' ? 1 : 0),
    swl = live && hop && e.st === 'swell' ? clamp(e.swell || 0, 0, 1) : 0,
    spt = eased(e, 'spt', live && spit && e.charging > 0 ? 1 : 0),
    scrm = live
      ? name === 'screamer'
        ? e.open || 0
        : name === 'gaunt' && e.scrIn > 0
          ? clamp(1 - e.scrIn / 0.95, 0, 1)
          : 0
      : 0,
    bash = eased(e, 'bash', live && riot && e.st === 'bash' ? 1 : live && riot && e.st === 'bashW' ? -0.5 : 0, 16),
    climb = live && e.kind === 'climb',
    clg = live && e.cling && GS.truck && !GS.truck.gone ? GS.truck : null, // hanging off the side of the truck (journey.js)
    hu = run ? 0 : hulking ? 0.55 + stun * 0.4 : (e.hunch || 0) + spt * 0.6 + (name === 'drag' ? 0.5 : 0),
    sway =
      ((run ? 0.8 : limp ? 2.8 : fat ? 3.6 : brute ? 4 : hulking ? 2.2 : 1.6) *
        Math.sin(ph) *
        mvv *
        (run ? 1 : (e.swK || 1) * G.sway) +
        (dead || run ? 0 : (1 - mvv) * Math.sin(t * 1.4 + id * 1.7) * 1.3 * (e.swK || 1)) +
        (e.wbT > 0 ? Math.sin(t * 9 + id) * 3.4 * Math.min(1, e.wbT / 0.5) : 0) +
        stun * Math.sin(t * 5 + id) * 3 +
        swl * Math.sin(t * 31 + id) * 2.2) *
      0.06 *
      U,
    bob = (Math.abs(Math.cos(ph)) * 1.2 + (limp ? Math.max(0, Math.sin(ph)) * 1.6 : 0)) * mvv,
    crouch = e.st === 'crouch' && !dead ? 1 : 0,
    // a brute's blow: one great arm up and back (wu), then over and down through you (st), the trunk after it; the
    // other arm next time (swS)
    clubs = hulking && e.type === 'beetle',
    su = clubs && live && e.lunge > 0 ? clamp(1 - e.lunge / BLOW, 0, 1) : 0,
    wu = lyS(0, 0.36, su) * (1 - lyS(0.38, 0.62, su)),
    st = lyS(0.38, 0.62, su) * (1 - lyS(0.68, 1, su)),
    sws = e.swS || 1,
    lk = e.lunge > 0 && !ground ? (clubs ? st : Math.sin(clamp(1 - e.lunge / SWIPE, 0, 1) * Math.PI)) : 0;
  if (!ground) {
    yaw += Math.sin(t * 40) * (e.wob || 0) * 0.08 + (1 - mvv) * Math.sin(t * 1.2 + id) * 0.06;
    Rp = Rz(yaw);
    // climbing out of the ground: it hauls itself up out of the street (the street hides what's still under it)
    Jp = [
      e.x,
      e.y,
      (r[0][2] * (climb ? 0.58 : 1) - (crouch * 5 + lk * 2.5 + chg * 3) + bob * 0.6 + rear * 2) * k[1] +
        (e.z || 0) +
        (clg ? (e.cling.cab ? CLING.doorZ : CLING.z) + Math.sin(t * 3.4 + id) * 2.2 : 0) - // (up its side, hauling itself up and slipping back)
        (1 - em) * (1 - em) * 52,
    ];
  }
  // a giant puts his whole body into it (giantBody): down into his knees, his weight in over his feet
  const GB = e.c3d && !ground && em >= 1 ? giantBody(e) : null;
  if (GB) {
    Jp[0] += Math.cos(yaw) * GB[4] * H;
    Jp[1] += Math.sin(yaw) * GB[4] * H;
    Jp[2] -= GB[3] * H;
  }
  const fwd = [Math.cos(yaw), Math.sin(yaw), 0],
    rt = [-Math.sin(yaw), Math.cos(yaw), 0];
  // a hit: the upper body is shoved the way the round was going (back, or to a side), and twists off it; the head
  // snaps after it. The legs keep on under it
  const fd = e.fdx !== undefined ? [e.fdx, e.fdy || 0, 0] : fwd,
    hf = fk * (fd[0] * fwd[0] + fd[1] * fwd[1]),
    hs = fk * (fd[0] * rt[0] + fd[1] * rt[1]),
    tw0 = fk * (e.flS || 1) * 0.3;
  const lean =
      (0.12 +
        hu * 0.35 +
        crouch * 0.35 +
        lk * (clubs ? 0.42 : 0.25) -
        wu * 0.3 +
        hf * 0.55 +
        mvv * (run ? 0.42 : 0.06) +
        (run ? 0 : G.lean + G.lurch * lurchOf(e, ph) * mvv) -
        rear * 0.75 +
        chg * 0.5 -
        scrm * 0.3 +
        bash * 0.35 +
        (climb ? 1.15 : 0)) *
      U *
      (clg ? 0.12 : 1), // (hanging off a side: upright against it)
    side = hs * 0.45 * U,
    gl = GB ? GB[0] : 0,
    gt = GB ? GB[1] : 0,
    gs = GB ? GB[2] : 0,
    Rpp = mm(Rp, mm(Rz(gt * 0.3), mm(Rxb(sway * 0.6 + side * 0.3 + gs * 0.3), Ryb(lean * 0.35 + gl * 0.3)))),
    Rs = mm(
      Rpp,
      mm(
        Ryb(lean * 0.3 + chestBend * 0.5 + gl * 0.4),
        Rz(
          gt * 0.35 -
            sway * 0.8 +
            Math.sin(ph) * (0.08 + G.twist + (brute ? 0.2 : 0)) * mvv +
            chestSide * 0.5 +
            tw0 +
            sws * (wu * 0.5 - st * 0.55)
        )
      )
    ),
    Rc = mm(
      Rs,
      mm(
        mm(Rz(gt * 0.35), Ryb(lean * 0.35 + chestBend * 0.5 + gl * 0.3)),
        Rxb(gs * 0.7 - sway * 0.5 + side + (hsh(id, 3) - 0.5) * 0.12 * U + chestSide * 0.5)
      )
    );
  const Js = add(Jp, mv(Rpp, sc3(sub(r[1], r[0]), k))),
    Jc = add(Js, mv(Rs, sc3(sub(r[2], r[1]), k)));
  D3(0, Rpp, Jp);
  // swelling to burst, its trunk puffs up
  const kS = swl ? [k[0] * (1 + 0.28 * swl), k[1] * (1 + 0.12 * swl)] : k;
  bone(D, o, 1, mul3(Rs, kS), Js, r[1]);
  bone(D, o, 2, mul3(Rc, kS), Jc, r[2]);
  // the head: hanging forward, lolling, turned toward what it looks at; lifted as it pushes up off the ground
  const look = dead || ground ? 0 : clamp(angDiff(yaw, orNum(e.hl, yaw)), -0.9, 0.9),
    droop =
      (0.25 + (hsh(id, 5) - 0.5) * 0.3 + hu * 0.3) * U +
      headUp +
      hf * 0.4 -
      scrm * 1.0 -
      spt * 0.55 -
      rear * 0.4 +
      stun * 0.5 -
      (climb ? 1.0 : 0) +
      Math.sin(ph * 2) * G.bob * mvv, // its head nodding with each step, if it does
    loll = (hsh(id, 7) - 0.5) * 0.5 + Math.sin(t * 0.9 + id) * 0.08 * (dead ? 0 : 1) + G.tilt,
    Rh = mm(Rc, mm(Rz(look * 0.8 - gt * 0.8), mm(Ryb(droop - lean * 0.4 - gl * 0.65), Rxb(loll - gs * 0.6)))), // (a giant's eyes stay on you as his body turns under them)
    Jh = add(Jc, mv(Rc, sc3(sub(r[3], r[2]), k)));
  D3(3, Rh, Jh);
  // where its head is, for the eyes the flashlight catches and the breath a lurker gives itself away by
  {
    const hc = add(Jh, mv(Rh, sc3(mul(sub(MODEL_END[3], r[3]), 0.55), k)));
    e.__hx = hc[0];
    e.__hy = hc[1] - hc[2] * TILT; // where its head is drawn (the tilt)
    e.__lhx = e.__hx;
    e.__lhy = e.__hy;
    e.__ha = Math.atan2(Rh[3], Rh[0]);
    e.__hk = 0.53 * k[0] * F.hs; // a life-size head: its eyes are closer together than the pictures'
    if (!ground && !e.headless) e.__ht = t;
  }
  // the legs
  const stepG = (strideLen(e) * (1 + 0.15 * chg)) / (run ? 1 : lerp(e.cad || 1, 1, chg)), // (its stride, longer in a charge)
    stepL = (stepG * mvv) / (4 * 0.9 * k[0]), // a quarter stride each way: the planted foot keeps pace with the street
    drag = run ? 1 : 0.55;
  const W = (lx, ly, lz) => [e.x + fwd[0] * lx + rt[0] * ly, e.y + fwd[1] * lx + rt[1] * ly, lz];
  // on its feet and walking the street, its feet are planted where they land (stepFeet): no sliding, no spinning on a
  // spot; its gait (a limp, a dragged leg, a lift) carried over
  const dtz = clamp(t - (e._ft ?? t), 0, 0.1);
  e._ft = t;
  const SF =
    !feet && em >= 1 && !crouch && !climb && !clg && !(e.wbT > 0 && mvv < 0.1)
      ? stepFeet(e, dtz, yaw, 4.3 * kp * (hulking || fat ? 1.25 : 1) * (run ? 1 : G.stance), 0, r[8][2] * k[1], {
          L: stepG,
          ph: e.stride || 0,
          runK: run ? 1 : chg,
          lift: run ? 1.1 : limp ? 0.5 : 0.75 * G.lift,
          sz: k[1] / (FIGK * 1.0),
          short: [limp ? 0.3 : run ? 1 : drag + 0.2, 1],
        })
      : null;
  for (const sd of [1, -1]) {
    const ti = sd > 0 ? 8 : 11,
      hip = add(Jp, mv(Rpp, sc3(sub(r[ti], r[0]), k)));
    let foot;
    if (feet) foot = feet[sd > 0 ? 0 : 1];
    else if (clg) {
      const sc = Math.sin(t * 7.5 + sd * 1.9 + id); // (its feet scrabbling at the side for a hold)
      foot = W((5 + sc * 1.5) * k[0], sd * 4 * kp, Jp[2] - (15 - Math.max(0, sc) * 4) * k[1]);
    } else if (SF) {
      const F = SF.feet[sd > 0 ? 0 : 1];
      foot = [F.x, F.y, r[ti + 2][2] * k[1] + F.z + Math.max(0, F.pitch) * 2.4 * k[1]];
    } else {
      const bad = limp && sd > 0,
        s1 = Math.sin(ph + (sd > 0 ? Math.PI : 0)),
        f = s1 * stepL * (bad ? 0.3 : sd > 0 ? drag : 1) * (run || sd !== G.hs ? 1 : G.hitch) - (bad ? 4 * mvv : 0),
        lift = Math.max(0, Math.cos(ph + (sd > 0 ? Math.PI : 0))) * (run ? 6 : bad ? 0.6 : 2.6 * G.lift) * mvv;
      foot = W(
        f * k[0] * 0.9 + (crouch ? -3 : 0) + (climb ? -2 : 0),
        sd * 4.3 * kp * (hulking || fat ? 1.25 : 1) * (run ? 1 : G.stance) + (bad ? 1.2 : 0),
        r[ti + 2][2] * k[1] + lift - (1 - em) * 30
      );
      if (em < 1) foot = W(-3 * k[0], sd * 6 * k[0], Jp[2] - 18 * k[1]); // still under the street, hanging below it
    }
    const pole = lieR && !feet ? mv(Rpp, [1, sd * 0.15, 0]) : mv(Rpp, [1, sd * 0.15, 0]),
      [Rsh, ank] = limb(D, o, ti, ti + 1, Rpp, hip, foot, pole, k);
    // the foot: flat, pointing where the body points (turned out a little); on the ground, along the shin
    const Fs = SF && SF.feet[sd > 0 ? 0 : 1],
      flat = mm(
        Rz((Fs ? Fs.yaw - sd * 0.1 : yaw) + sd * G.toe + (limp && sd > 0 ? 0.5 : 0)),
        Ryb(Fs ? Fs.pitch * 0.7 : 0)
      ),
      Rf = ground ? slerpR(mm(Rsh, Ryb(Math.PI / 2)), flat, uprightK) : flat; // on the ground the foot points on along the shin (kneeling, it rests on its instep)
    D3(ti + 2, Rf, ank);
  }
  // the arms: reaching for you at shoulder height, or hanging and swinging, per its pose (as its pictures do)
  const tw = dead ? 0 : Math.sin(t * 2.2 + id) * 3,
    sw = Math.sin(ph) * G.arms,
    pose = e.st === 'crouch' ? 0 : e.pose || 0,
    reach = crouch ? 4 : 0;
  let hd2;
  if (run)
    hd2 = [
      [Math.sin(ph) * 13, -14],
      [-Math.sin(ph) * 13, 14],
    ];
  else if (pose === 1)
    hd2 = e.limp
      ? [
          [22 + reach + tw + sw * 3, -11],
          [6 + sw * 6 * mvv, 19],
        ]
      : [
          [6 + sw * 6 * mvv, -19],
          [22 + reach + tw + sw * 3, 11],
        ];
  else if (pose === 2)
    hd2 = [
      [8 + sw * 7 * mvv + tw * 0.4, -18],
      [8 - sw * 7 * mvv - tw * 0.4, 18],
    ];
  else if (pose === 3)
    hd2 = [
      [24 + reach + tw, -10],
      [13 + reach - tw * 0.6 + sw * 2, 16],
    ];
  else
    hd2 = [
      [22 + reach + tw + sw * 3, -11.5],
      [20.5 + reach - tw - sw * 3, 11.5],
    ];
  let nr = 0;
  if (!dead && e.aw > 0 && GS.P) {
    nr = clamp((150 - Math.hypot(GS.P.x - e.x, GS.P.y - e.y)) / 90, 0, 1);
    if (nr > 0)
      hd2 = hd2.map((h, i) => [
        lerp(h[0], 24 + tw * 0.5 + Math.sin(t * 7 + i * 2) * 1.5, nr),
        lerp(h[1], (i ? 1 : -1) * 11, nr),
      ]);
  }
  if (hu && !hulking) hd2 = hd2.map(h => [h[0] * (1 - 0.3 * hu) - 3 * hu, h[1] * (1 - 0.12 * hu)]);
  if (lk) hd2 = hd2.map(h => [h[0] + 15 * lk, h[1] * (1 - 0.45 * lk)]);
  let raise = 0; // hands up above the shoulders, by this much
  if (hulking)
    hd2 = [
      [lerp(12 + sw * 9 * mvv, -4, chg), -lerp(21, 20, chg)],
      [lerp(12 - sw * 9 * mvv, -4, chg), lerp(21, 20, chg)],
    ]; // knuckles low and forward, swinging; charging (as much as it is), head down, arms back
  if (fat)
    hd2 = [
      [6 + sw * 3 * mvv, -30 - swl * 6],
      [6 - sw * 3 * mvv, 30 + swl * 6],
    ]; // held out round the gut
  if (spt)
    hd2 = [
      [0, -17],
      [0, 17],
    ]; // drawn back as it spits
  if (scrm) hd2 = hd2.map((h, i) => [lerp(h[0], 6, scrm), lerp(h[1], (i ? 1 : -1) * 32, scrm)]); // flung wide as it screams
  if (climb)
    hd2 = [
      [24 + Math.sin(ph) * 6, -9],
      [24 - Math.sin(ph) * 6, 9],
    ]; // down on the ground ahead of it, hand over hand
  raise = rear * 18 + scrm * 8 + swl * 6;
  // hanging off the truck's side: its hands up on the edge of the roof (clawing over it, by turns, for you)
  let CL = null;
  if (clg) {
    const c = Math.cos(clg.a),
      s = Math.sin(clg.a),
      cab = e.cling.cab, // (at the cab door, its hands on the edge of it)
      u = clamp((e.x - clg.x) * c + (e.y - clg.y) * s, CLING.u0, cab ? CLING.door : CLING.u1),
      w = Math.sign(-(e.x - clg.x) * s + (e.y - clg.y) * c) || 1,
      ex = clg.x + c * u - s * w * CLING.w,
      ey = clg.y + s * u + c * w * CLING.w;
    CL = [1, -1].map(sd => {
      const g = 0.5 + 0.5 * Math.sin(t * 5.2 + (sd > 0 ? 0 : Math.PI) + id), // (over the edge, and back)
        a = sd * 5.5 * kp;
      return [
        ex + rt[0] * a + s * w * g * 5,
        ey + rt[1] * a - c * w * g * 5,
        (cab ? CLING.doorTop : CLING.top) + 1.5 + g * 1.5,
      ];
    });
  }
  for (const sd of [1, -1]) {
    const h2 = hd2[sd > 0 ? 1 : 0],
      ub = sd > 0 ? 4 : 6,
      sh = add(Jc, mv(Rc, sc3(sub(r[ub], r[2]), k))),
      up = clamp((h2[0] - 6) / 14, 0, 1),
      bodyZ = Jc[2];
    // the pictures' hands (lx forward, ly out) on a life-size body: reaching, about as far as its arms go, a little in from
    // its shoulders, at their height; hanging, by its thighs
    let hand = W(
      lerp(h2[0] - 6, h2[0] * 0.92, up) * ka,
      h2[1] * 0.6 * kw,
      lerp(bodyZ - 10 * ka, bodyZ + 2.5 * ka, up) +
        raise * kh +
        Math.sin(t * 3 + id + sd) * 0.6 * (dead ? 0 : 1) +
        swl * Math.sin(t * 27 + sd) * 1.5
    );
    if (climb) hand[2] = 1.4 * k[0] + Math.max(0, Math.sin(ph + (sd > 0 ? Math.PI : 0))) * 3; // on the ground
    // running, the arms pump, bent at the elbow, at its sides; walking, a brute's knuckles hang by its thighs
    // (a runner's, as it closes on you, come up and out for you)
    if (run && !ground)
      hand = lerp3(
        W(h2[0] * 0.65 * ka, h2[1] * 0.55 * kw, Jc[2] - 9 * ka + Math.max(0, h2[0]) * 0.3 * ka),
        hand,
        clamp(nr * 1.4 - (sd > 0 ? 0 : 0.3), 0, 0.9)
      );
    if (hulking && !ground) {
      // (by its thighs as it walks, eased toward the reach of a rear or a charge as it goes into one)
      const hw = W(h2[0] * 0.5 * ka, h2[1] * 0.68 * kw, Jp[2] - 6 * k[1]),
        f = 1 - Math.max(chg, rear);
      hand = [0, 1, 2].map(i => lerp(hand[i], hw[i], f));
      if (su > 0 && sd === sws) {
        const top = W(-3 * ka, sd * 17 * kw, sh[2] + 17 * ka),
          over = W(30 * ka, sd * 7 * kw, sh[2] + 12 * ka),
          low = W(19 * ka, -sd * 5 * kw, sh[2] - 17 * ka),
          v = clamp((su - 0.36) / 0.28, 0, 1),
          d = v * v * (2 - v); // (faster as it comes down)
        hand =
          su < 0.36
            ? lerp3(hand, top, lyS(0, 0.36, su))
            : lerp3(lerp3(lerp3(top, over, d), lerp3(over, low, d), d), hand, lyS(0.68, 1, su));
      }
    }
    if (em < 1) hand = W(8 * k[0], sd * 8 * k[0], Math.max(2, Jp[2] + 24 * k[1] * (0.6 + 0.4 * Math.sin(t * 6 + sd)))); // clawing up out of the ground
    if (hands) {
      const g0 = hands[sd > 0 ? 0 : 1];
      hand = [0, 1, 2].map(i => lerp(g0[i], hand[i], uprightK));
    }
    if (CL) hand = CL[sd > 0 ? 0 : 1];
    // (down on the street its elbows go out and up, not through it)
    let pole = nrm(add(mul(rt, sd * lerp(1, 0.6, uprightK)), [0, 0, lerp(0.75, -0.8, uprightK)]));
    // (a brute's go back behind it into a charge: out and down, an arm going by that way had its elbow flip to the front)
    if (hulking && chg > 0 && !ground) {
      const c = Math.min(1, chg * 3);
      pole = nrm(add(mul(pole, 1 - c), mul(add(add(mul(fwd, -1), mul(rt, sd * 0.5)), [0, 0, 0.4]), c)));
    }
    // the riot cop's shield arm: the forearm upright before its chest, the shield's face to the front
    if (riot && sd < 0 && e.shield && !dead && !(e.stag > 0) && !ground) {
      // the upper arm down by its side and a little forward, the forearm upright through the straps: the shield from
      // its knees to its eyes
      const lu = len(sc3(sub(r[7], r[6]), k)),
        elbowAt = add(sh, mul(nrm(add(mul(fwd, 0.45 + bash * 0.6), [0, 0, -0.9])), lu)),
        handAt = add(elbowAt, add(mul(fwd, 1 + bash * 2.5), [0, 0, 9 * k[1]]));
      // the upper arm straight to the elbow (no reaching for the hand: the forearm is set upright below)
      const u1 = sc3(sub(r[ub + 1], r[ub]), k),
        R1 = mm(rotTo(mv(Rc, u1), sub(elbowAt, sh)), Rc),
        M = elbowAt;
      bone(D, o, ub, mul3(R1, k), sh, r[ub]);
      const ta = nrm(sub(handAt, M)),
        tf = nrm(sub(fwd, mul(ta, dot(fwd, ta)))),
        dr = nrm(sub(MODEL_END[7], r[7])),
        fr = nrm(sub([1, 0, 0], mul(dr, dr[0]))),
        A = [ta, tf, cross(ta, tf)],
        Bm = [dr, fr, cross(dr, fr)],
        R = m9();
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) R[i * 3 + j] = A[0][i] * Bm[0][j] + A[1][i] * Bm[1][j] + A[2][i] * Bm[2][j];
      D3(7, R, M);
    } else {
      limb(
        D,
        o,
        ub,
        ub + 1,
        Rc,
        sh,
        hulking ? softReach(sh, hand, segL(ub, ub + 1, MODEL_END[ub + 1], k)) : hand,
        pole,
        k
      );
    }
  }
  // what it has lost goes: those bones shrink to nothing at their joints (the skin round them closes into the stump)
  if (lost)
    for (let b = 0; b < NB; b++)
      if (lost & (1 << b)) {
        const q = o + b * 12,
          J = [
            D[q + 3] + D[q] * r[b][0] + D[q + 1] * r[b][1] + D[q + 2] * r[b][2],
            D[q + 7] + D[q + 4] * r[b][0] + D[q + 5] * r[b][1] + D[q + 6] * r[b][2],
            D[q + 11] + D[q + 8] * r[b][0] + D[q + 9] * r[b][1] + D[q + 10] * r[b][2],
          ];
        for (let i = 0; i < 3; i++) {
          D[q + i * 4] = D[q + i * 4 + 1] = D[q + i * 4 + 2] = 0;
          D[q + i * 4 + 3] = J[i];
        }
      }
  // its looks: the eye over it, how solid it is, a hit's flare; its skin, shirt (and sleeves), trousers, hair, tint
  const q = o + NB * 12,
    kd = e.kind,
    own = e.was && lookOf(e, name, id), // (one of your people, turned: their own)
    sk = own
      ? own.sk
      : kd === 'climb'
        ? [0.86, 0.85, 0.79] // pale, bloodless
        : kd === 'spore'
          ? [0.8, 0.74, 0.4] // yellowing
          : kd === 'drag'
            ? [0.34, 0.35, 0.34] // near black
            : kd === 'blind'
              ? [0.44, 0.45, 0.47] // ashen, under a white bandage (lookOf)
              : kd === 'moth'
                ? [0.98, 1.04, 1.16] // milk-white all over: a light touching it is what sets it off
                : spit
                  ? [0.62, 0.6, 0.38] // jaundiced with what it carries
                  : name === 'grave'
                    ? [0.62, 0.62, 0.57] // grey, bloodless: a long time out in the cold
                    : name === 'pz'
                      ? [0.7, 0.66, 0.56] // sallow, broken out in lesions
                      : brute
                        ? [0.56, 0.6, 0.5] // grey-green, swollen with muscle
                        : hop
                          ? [0.7, 0.68, 0.48] // sickly, stretched tight
                          : SKINS[e.sk || 0] || SKINS[0],
    shc = (
      own
        ? own.sh.map(x => x / 0.72)
        : spit
          ? [0.6, 0.66, 0.24] // its shirt soaked in its own bile: the colour of what it spits at you
          : name === 'screamer'
            ? [0.36, 0.33, 0.38]
            : brute
              ? [0.3, 0.24, 0.2]
              : name === 'chief'
                ? [0.78, 0.64, 0.38] // tan turnout cloth, sooted
                : name === 'grave'
                  ? [0.38, 0.36, 0.27] // drab coveralls, earth-stained
                  : name === 'pz'
                    ? [0.58, 0.7, 0.7] // the ward's washed-out green
                    : hop
                      ? [0.27, 0.33, 0.39]
                      : riot || name === 'armored'
                        ? [0.2, 0.24, 0.32] // a uniform under the gear
                        : ZSHIRT[e.v || 0] || [0.36, 0.44, 0.52]
    ).map(x => x * 0.72),
    tc = e.tc || [1, 1, 1],
    LK = lookOf(e, name, id),
    pa = LK.pa || PANTS[Math.floor(hsh(id, 31) * PANTS.length)],
    ha = LK.ha,
    slv = LK.pa
      ? LK.slv
      : e.v === 16 || kd === 'spore' || kd === 'climb' || kd === 'moth'
        ? -1
        : brute || hop
          ? 1
          : riot || name === 'armored'
            ? 2
            : hsh(id, 35) < 0.45
              ? 2
              : hsh(id, 36) < 0.75
                ? 1
                : 0, // long sleeves, short, none; or no shirt at all
    bald = brute || hop || spit || kd === 'blind' || kd === 'climb' || kd === 'moth' || LK.bald,
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fl = e.flash > 0 && !dead ? 0.12 * Math.min(1, e.flash / 0.05) : 0,
    gT = e.lurk === 'lie' ? 0.62 : 1 - (dead ? 0.25 * Math.min(1, e.dying / 0.6) : 0); // its own, not the pictures' (GS.gT and the rest belong to whichever was drawn last)
  D.set([e.x, eyeY(e) + 40, fade * (0.3 + 0.7 * (e.sv ?? 1)), fl], q);
  const ice = e.cold > 0 ? 0.88 * frost(e) : 0, // (white with it, out of a refrigerated trailer: truckpark.js)
    rime = (c, k, w) => (ice ? c * k + (w - c * k) * ice : c * k);
  D.set([rime(sk[0], 0.86, 1.1), rime(sk[1], 0.86, 1.22), rime(sk[2], 0.86, 1.32), bald ? 0 : 1], q + 4);
  D.set([rime(shc[0], tc[0], 1), rime(shc[1], tc[1], 1.12), rime(shc[2], tc[2], 1.24), slv], q + 8);
  D.set(
    [rime(pa[0], 1, 0.86), rime(pa[1], 1, 0.97), rime(pa[2], 1, 1.1), LK.pa ? LK.paw : hsh(id, 39) < 0.25 ? 0.62 : 1.1],
    q + 12
  );
  D.set([rime(ha[0], 1, 1.1), rime(ha[1], 1, 1.2), rime(ha[2], 1, 1.3), hsh(id, 41) < 0.12 ? 1 : 0], q + 16);
  D.set(
    [gT, gT, gT, brute || hop || riot || name === 'armored' ? 0 : LK.pa ? LK.pat : Math.floor(hsh(id, 47) * 5)],
    q + 20
  );
  D.set([lost, LK.hat, LK.sty, 0.35 + hsh(id, 43) * 0.65 + (e.wounds || 0) * 0.15 + (lost ? 0.4 : 0)], q + 24);
  eyeGlow(e, EYE);
  D.set([EYE[0], EYE[1], EYE[2], hsh(id, 45)], q + 28);
  e._kits = LK.kits;
  if (e.c3d) e._bm = D.slice(o + 2 * 12, o + 3 * 12); // (a giant's chest, for what's slung on it)
}
// a move's weight (0..1) eased in and out over a moment, by the game's clock, not switched in a frame: the brute's
// rear and charge, the spitter's hunch, the riot cop's bash (dead, or another call the same frame, it holds)
function eased(e, key, v, rate = 12, over = 0) {
  const S = e._sw || (e._sw = {}),
    t = GS.time,
    w = S[key];
  if (!w || t - w.t > 0.25 || t < w.t) {
    S[key] = { v, u: v, t };
    return v;
  }
  if (over) {
    // (a whole pose swapped for another, arms thrown up to arms swept back: slow off and slow in, over so many seconds)
    w.u += clamp(v - w.u, (w.t - t) / over, (t - w.t) / over);
    w.t = t;
    return (w.v = w.u * w.u * (3 - 2 * w.u));
  }
  w.v += (v - w.v) * Math.min(1, (t - w.t) * rate);
  if (Math.abs(w.v - v) < 0.005) w.v = v; // (there, exactly: some read it as on or off)
  w.t = t;
  return w.v;
}
// a crawler's hands and haul, the hands by turns: each hand's cycle (by the ground covered, a cycle a reach's length,
// RCH less PULL) is six parts in ten planted, the body hauled past it, and four lifted, reaching out to where it's put
// down next; one is always down. Its hips (Jp) surge as a hand hauls and lag as the other reaches, its shoulders roll
// to the reaching arm. Stopped, a hand in the air finishes its reach. (Turned on the spot, a hand left too far round
// is lifted and put down again)
// a crawler's heading, drawn: the game steers it in steps (a tenth of a turn at a time, every other frame), which
// would swing its body and throw its planted hands out of line; this eases after it
function crawlHd(e) {
  const t = GS.time,
    H = e._chd;
  if (!H || t - H.t > 0.5 || t < H.t) return (e._chd = { a: e.a || 0, t }).a;
  H.a += angDiff(H.a, e.a || 0) * Math.min(1, (t - H.t) * 6);
  H.t = t;
  return H.a;
}
const RCH = 31,
  PULL = 12, // (a hand is lifted while still a little ahead of its shoulder: hauled past it, the arm folds)
  WIDE = 14; // (and put down well out to its side: with the shoulder come right over the hand, the elbow flipped across it)
function crawlOf(e, Jp, hd, kh, kw, gz) {
  const t = GS.time,
    C = e._cr && t - e._cr.t < 0.5 && t >= e._cr.t ? e._cr : (e._cr = { t, d: 0, x: e.x, y: e.y, h: [null, null] }),
    dt = t - C.t,
    fw = [Math.cos(hd), Math.sin(hd)],
    rt = [-fw[1], fw[0]],
    cyc = (PULL / 0.6) * kh;
  // the ground covered since last frame, along where it heads (a jump, as when it's moved, isn't crawled)
  const mx = e.x - C.x,
    my = e.y - C.y,
    along = mx * fw[0] + my * fw[1];
  // (kept as cycles, not as ground: by the ground and its build, a crawler a hair bigger or smaller than the frame before
  // had its hands thrown on to another part of it)
  if (Math.hypot(mx, my) < 40) C.d += Math.max(0, along) / cyc;
  C.x = e.x;
  C.y = e.y;
  // stopped with a hand in the air: it finishes its reach (the cycle on by time, to where both are down)
  const u0 = ((C.d % 1) + 1) % 1,
    reaching = u0 >= 0.1 && u0 < 0.5 ? 1 : u0 >= 0.6 ? 0 : -1;
  if (Math.abs(along) < dt * 3 && reaching >= 0) C.d += Math.min(dt * 1.6, 0.02);
  if (e.claw > 0 && Math.abs(along) < dt * 3) C.d += Math.min(dt, 0.05) * e.claw * 0.55; // pinned, clawing at the street where it lies (actors/idle.js)
  C.t = t;
  const u = ((C.d % 1) + 1) % 1;
  // the hips: hauled on a little ahead, then lagging, about where the game has them
  const surge = Math.sin(u * Math.PI * 4) * 0.09 * cyc,
    J = [Jp[0] + fw[0] * surge, Jp[1] + fw[1] * surge, Jp[2] + Math.max(0, Math.sin(u * Math.PI * 4 - 0.6)) * 0.8 * kh],
    hands = [0, 1].map(i => {
      const sd = i ? -1 : 1,
        v = (u + i * 0.5) % 1,
        side = sd * WIDE * kw,
        at = (f, s) => [J[0] + fw[0] * f + rt[0] * s, J[1] + fw[1] * f + rt[1] * s, gz],
        cur = C.h[i];
      if (v < 0.6) {
        // planted where it was put down (the first time, where it would be by now)
        if (!cur || (!cur.on && !cur.hop)) C.h[i] = { on: true, p: at(RCH * kh - v * cyc, side) };
        const H = C.h[i],
          want = at((RCH - 5) * kh, side);
        // (turned on the spot, or left behind: picked up and put down again out ahead, quickly, not in a frame, and
        // round its shoulder, not through it)
        if (H.hop) {
          H.hop.u = Math.min(1, H.hop.u + dt / 0.25);
          const w = H.hop.u * H.hop.u * (3 - 2 * H.hop.u),
            o = Math.sin(H.hop.u * Math.PI) * sd * 6 * kw;
          if (H.hop.u >= 1) C.h[i] = { on: true, p: want };
          else
            return (H.p = [
              lerp(H.hop.from[0], want[0], w) + rt[0] * o,
              lerp(H.hop.from[1], want[1], w) + rt[1] * o,
              gz + Math.sin(H.hop.u * Math.PI) * 4 * kh,
            ]); // (where it is: lifted for its next reach before it's down, it goes from there)
          return C.h[i].p;
        }
        const p = H.p,
          rel = (p[0] - J[0]) * fw[0] + (p[1] - J[1]) * fw[1],
          lat = (p[0] - J[0]) * rt[0] + (p[1] - J[1]) * rt[1];
        // (or out of its arm's reach from its shoulder: an arm can't hold a hand down further off than it is long)
        const shF = 14 * kh,
          shS = sd * 7 * kw,
          far = Math.hypot(rel - shF, lat - shS, (p[2] - J[2]) * 0.5) > 19 * kh,
          // (or its shoulder coming right over it, as it turns: haulArms would have to push the hand aside)
          under = sd * (lat - shS) < 6.5 * kh * (1 - ((rel - 2 * kh - shF) / (6.5 * kh)) ** 2) + 1.9;
        if (rel < 0 || rel > RCH * kh * 1.35 || Math.abs(lat - side) > 9 * kw || far || under)
          C.h[i] = { on: false, hop: { u: 0, from: p }, p };
        return p;
      }
      // lifted: from where it came up to where it goes down next, over and up
      if (!cur || cur.on || cur.hop) C.h[i] = { on: false, p: cur ? cur.p : at(RCH * kh - 0.6 * cyc, side) };
      const w = (v - 0.6) / 0.4,
        e2 = w * w * (3 - 2 * w),
        to = at(RCH * kh, side),
        from = C.h[i].p;
      return [lerp(from[0], to[0], e2), lerp(from[1], to[1], e2), gz + Math.sin(w * Math.PI) * (e.pin ? 1.2 : 5) * kh]; // (pinned, it drags its hands along the street: nothing to haul itself on to)
    });
  // the shoulders roll to the arm reaching (its side up), the head bobs as it hauls
  const reachSd = u >= 0.6 ? 1 : u >= 0.1 && u < 0.5 ? -1 : 0,
    rw = reachSd ? Math.sin((reachSd > 0 ? (u - 0.6) / 0.4 : (u - 0.1) / 0.4) * Math.PI) : 0;
  return { hands, Jp: J, roll: reachSd * rw * 0.16, bob: Math.sin(u * Math.PI * 4) * 0.12 };
}
// ---------- the dog: a gallop, a crouch, a leap; dead, on its side ----------
// a two-bone leg's length (b1's joint to b2's, b2's to the end point), its build k
const segL = (b1, b2, end, k) => len(sc3(sub(REST[b2], REST[b1]), k)) + len(sc3(sub(end, REST[b2]), k));
// a reach eased as it nears the leg's full length: never quite straight, so the knee doesn't snap from straight to
// bent as the target comes back within reach (it keeps nine tenths of the length freely, or as much as it's given, and the rest softly)
function softReach(top, tg, L, free = 0.9) {
  const d = sub(tg, top),
    n = len(d),
    a = free * L;
  if (n <= a || n < 1e-6) return tg;
  const m = a + (L - a) * (1 - Math.exp(-(n - a) / (L - a)));
  return add(top, mul(d, m / n));
}
const FURS = [
  [0.3, 0.24, 0.18],
  [0.22, 0.19, 0.17],
  [0.42, 0.38, 0.32],
  [0.5, 0.36, 0.22],
  [0.26, 0.26, 0.25],
];
function poseDog(e, D, o) {
  poolReset();
  e._kits = null;
  const MM = FIG.models.dog;
  e.__MM = MM; // (a jump left over is eased out, as anyone's: inertia.js)
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    dead = e.dying !== undefined,
    id = e.id || 0,
    t = GS.time,
    k = [(e.sc || 1) * MM.scale * DOGK, (e.sc || 1) * MM.scale * DOGK],
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]),
    yaw = e.a || 0,
    // (its pace, a crouch and a leap each eased in and out over a moment, not switched in a frame; in a leap its legs
    // hold their reach, not galloping in the air)
    dt = clamp(t - (e._dT ?? t), 0, 0.1),
    sp = dead ? 0 : Math.hypot(e.vx || 0, e.vy || 0),
    ease = (v, to, r) => v + (to - v) * Math.min(1, dt * r),
    inLeap = (e._dl = ease(e._dl ?? 0, !dead && e.st === 'leap' ? 1 : 0, 12)),
    mvv = (e._dm = ease(e._dm ?? 0, Math.min(1, sp / 180), 8)) * (1 - inLeap),
    // its own gallop: up to three and a half strides a second (the game's stride count runs twice that at its
    // speed, its paws skating), each stride as long as its pace makes it, so the paws keep to the ground
    gf = 1.2 + 2.2 * mvv,
    ph = ((e._dph = ((e._dph ?? hsh(id, 69)) + dt * gf) % 1) % 1) * Math.PI * 2,
    crouch = (e._dc = ease(e._dc ?? 0, !dead && e.st === 'crouch' ? 1 : 0, 10)),
    leap = !dead && e.st === 'leap' ? Math.sin(clamp(1 - (e.stT || 0) / 0.3, 0, 1) * Math.PI) : 0,
    fall = dead ? Math.min(1, e.dying / 0.4) : 0,
    fl = fall * fall * (3 - 2 * fall);
  // the body: pitching and bobbing with the gallop, low in a crouch, stretched out in a leap; dead, rolled onto its side
  const side = hsh(id, 61) < 0.5 ? 1 : -1,
    Rroll = rotA([Math.cos(yaw), Math.sin(yaw), 0], side * fl * Math.PI * 0.5),
    pitch = Math.sin(ph * 2) * 0.09 * mvv + crouch * 0.12 - leap * 0.1,
    Rp = mm(Rroll, mm(Rz(yaw), Ryb(pitch))),
    lift = (Math.abs(Math.sin(ph)) * 1.6 * mvv - crouch * 5 + leap * 9) * k[1],
    _t = (e._dT = t),
    Jp = [
      e.x - Math.cos(yaw) * 7 * k[0], // its hips behind it: the middle of its body over its spot
      e.y - Math.sin(yaw) * 7 * k[0],
      r[0][2] * k[1] * (1 - fl) + 4.5 * k[0] * fl + lift * (1 - fl),
    ];
  const flex = Math.sin(ph * 2) * 0.12 * mvv, // the back flexes and stretches with each stride
    Rb = mm(Rp, Ryb(flex - leap * 0.08)),
    Rc = mm(Rb, Ryb(-flex * 0.8 + crouch * 0.1)),
    Jb = add(Jp, mv(Rp, sc3(sub(r[1], r[0]), k))),
    Jc = add(Jb, mv(Rb, sc3(sub(r[2], r[1]), k)));
  D3(0, Rp, Jp);
  D3(1, Rb, Jb);
  D3(2, Rc, Jc);
  // the head: low and thrust forward at a run or crouched to spring, snapping; turned toward what it hunts
  const look = dead ? 0 : clamp(angDiff(yaw, orNum(e.hl, yaw)), -0.8, 0.8),
    Rh = mm(
      Rc,
      mm(Rz(look * 0.7), Ryb(0.15 * mvv + crouch * 0.35 - leap * 0.2 + Math.sin(t * 9 + id) * 0.05 + fl * 0.4))
    ),
    Jh = add(Jc, mv(Rc, sc3(sub(r[3], r[2]), k)));
  D3(3, Rh, Jh);
  {
    const hc = add(Jh, mv(Rh, sc3([9, 0, 2.2], k)));
    e.__hx = hc[0];
    e.__hy = hc[1] - hc[2] * TILT; // where its head is drawn (the tilt)
    e.__ha = Math.atan2(Rh[3], Rh[0]);
    e.__hk = 0.32 * k[0];
    if (!dead) e.__ht = t;
  }
  // the legs: a rotary gallop (each foot its own moment in the stride); in a leap, the front pair reach and the hind
  // pair push out behind; crouched, the haunches gather under it; dead, stiff and out from its body
  const fwd = [Math.cos(yaw), Math.sin(yaw), 0],
    rt = [-Math.sin(yaw), Math.cos(yaw), 0],
    W = (lx, ly, lz) => [e.x + fwd[0] * lx + rt[0] * ly, e.y + fwd[1] * lx + rt[1] * ly, lz],
    stride = Math.min(sp / (2 * Math.PI * gf), 11 * k[0]) * (1 - inLeap) * Math.min(1, mvv * 4);
  for (const [b1, front, sd, off] of [
    [4, true, 1, 0],
    [6, true, -1, 0.12],
    [8, false, 1, 0.55],
    [11, false, -1, 0.67],
  ]) {
    const s = ph + off * Math.PI * 2,
      top = add(b1 < 8 ? Jc : Jp, mv(b1 < 8 ? Rc : Rp, sc3(sub(r[b1], r[b1 < 8 ? 2 : 0]), k))),
      rx = r[b1][0] * k[0] + (front ? 1 : -1) * 0.6 * k[0];
    let paw;
    if (dead) paw = add(top, mv(Rp, sc3(front ? [3, sd * 2, -14] : [-5, sd * 2, -14], k)));
    else {
      const swing = Math.sin(s) * stride,
        up = Math.max(0, Math.cos(s)) * 4 * mvv * k[1];
      paw = W(
        rx + swing + (front ? leap * 13 : -leap * 9) + (front ? 0 : crouch * 3),
        sd * 3.6 * k[0],
        0.5 * k[1] + up + leap * (front ? 11 : 3)
      );
    }
    const pole = front ? mv(Rp, [-1, 0, -0.2]) : mv(Rp, [1, 0, 0.1]);
    if (front)
      limb(
        D,
        o,
        b1,
        b1 + 1,
        b1 < 8 ? Rc : Rp,
        top,
        softReach(top, paw, segL(b1, b1 + 1, MODEL_END[b1 + 1], k)),
        pole,
        k
      );
    else {
      // the hind leg: thigh and shin to the hock, then the long foot down to the paw
      const footL = len(sc3(sub(MODEL_END[b1 + 2], r[b1 + 2]), k)),
        hock = add(paw, mv(Rz(yaw), [-2 * k[0], 0, footL * 0.93])),
        [Rsh, H] = limb(
          D,
          o,
          b1,
          b1 + 1,
          Rp,
          top,
          softReach(top, dead ? add(paw, mv(Rp, sc3([-2, 0, 4], k))) : hock, segL(b1, b1 + 1, r[b1 + 2], k)),
          pole,
          k
        ),
        Rf = mm(rotTo(mv(Rsh, sub(MODEL_END[b1 + 2], r[b1 + 2])), sub(paw, H)), Rsh);
      D3(b1 + 2, Rf, H);
    }
  }
  // its looks: hide (and its darker fur), the eye over it, how solid it is, a hit's flare
  const q = o + NB * 12,
    fur = FURS[Math.floor(hsh(id, 63) * FURS.length)],
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fls = e.flash > 0 && !dead ? 0.12 * Math.min(1, e.flash / 0.05) : 0;
  D.set([e.x, eyeY(e) + 40, fade, fls], q);
  D.set([fur[0], fur[1], fur[2], 1], q + 4);
  D.set([fur[0], fur[1], fur[2], -1], q + 8);
  D.set([fur[0], fur[1], fur[2], 1.1], q + 12);
  D.set([fur[0] * 0.55, fur[1] * 0.55, fur[2] * 0.55, 0], q + 16);
  D.set([1 - fl * 0.25, 1 - fl * 0.25, 1 - fl * 0.25, -1], q + 20); // -1: its bare patches are raw
  D.set([0, 0, 0, 0.4 + hsh(id, 65) * 0.4], q + 24);
  D.set([0, 0, 0, hsh(id, 67)], q + 28);
}
// ---------- Roadkill: the beast (tools/mesh/beast.mjs) ----------
// Four legs under a ton of it. It walks with its head low, breaks into a gallop, paws the road before it charges and
// comes in behind its antlers; it goes up on its hind legs and brings its hooves down; it tosses its head to throw what's
// caught in its antlers. What it's doing is a set of targets its body is sprung to (BT), so one move runs into the next.
// pit: its whole body tipped (+ nose down), about its hips; up: how high its hips ride; hp, hy, hr: its head down (+), to
// its right, rolled; fl: its forelegs, how far up off the road (0..1) and how far forward; low: sunk on its legs
const BT = ['pit', 'up', 'hp', 'hy', 'hr', 'fr', 'fl', 'ff', 'low', 'bk', 'by', 'br'];
export const BEAST_K = 1.6; // its size: units of its model to the street's
function beastTarget(e, t, sp) {
  const st = e.st,
    T = { pit: 0, up: 0, hp: 0.12, hy: 0, hr: 0, fr: 0, fl: 0, ff: 0, low: 0, bk: 0, by: 0, br: 0, k: 60 },
    left = e.stT || 0;
  T.hp += Math.sin(t * 1.7 + (e.id || 0)) * 0.05; // breathing
  T.hr = Math.sin(t * 0.9) * 0.05;
  if (sp > 90) T.hp = 0.02;
  if (e.stunT > 0) {
    // down on its knees, its head swinging
    Object.assign(T, { pit: 0.16, low: 7, hp: 0.62, hy: Math.sin(t * 3.1) * 0.3, hr: Math.sin(t * 2.3) * 0.25, k: 34 });
    return T;
  }
  if (e.smashT !== undefined && GS.time - e.smashT < 1.1) {
    const s = GS.time - e.smashT; // its entrance: up over the car's roof, and down on it (boss-flow.js)
    if (s < 0.42) Object.assign(T, { pit: -0.85, hp: 0.35, fr: 1, fl: 0.86, ff: 0.8, k: 90 });
    else Object.assign(T, { pit: 0.14, hp: 0.4, low: 2, k: 260 });
    return T;
  }
  if (st === 'rear') {
    // pawing: one hoof raking the road, its head going down and its weight back
    const w = t * 13;
    Object.assign(T, { pit: 0.1, hp: 0.62, low: 3, bk: -4, k: 90 });
    T.fr = Math.max(0, Math.sin(w)) * 0.45;
    T.ff = 0;
    T.rake = Math.cos(w) * 7;
  } else if (st === 'charge') Object.assign(T, { pit: 0.05, hp: 0.66, low: 2, bk: 2, k: 120 });
  else if (st === 'roar')
    Object.assign(T, { pit: -0.16, hp: -0.55, hy: Math.sin(t * 9) * 0.12, hr: Math.sin(t * 13) * 0.1, k: 70 });
  else if (st === 'act') {
    const a = e.act;
    if (a === 'stomp') {
      // up on its hind legs, and its hooves come down together as the road goes
      if (left > 0.13) Object.assign(T, { pit: -0.95, hp: 0.5, fr: 1, fl: 0.88, ff: 0.6, k: 110 });
      else Object.assign(T, { pit: 0.16, hp: 0.35, low: 2, k: 420 });
    } else if (a === 'signthrow' || a === 'throw') {
      if (left > 0.16)
        Object.assign(T, {
          pit: 0.08,
          hp: 0.85 + 0.1 * Math.sin(t * 9),
          hy: -0.5 + 0.12 * Math.sin(t * 6),
          hr: -0.5,
          by: -0.18,
          low: 3,
          bk: -3,
          k: 70,
        });
      else Object.assign(T, { pit: -0.18, hp: -0.7, hy: 0.35, hr: 0.4, by: 0.2, bk: 4, k: 420 });
    } else if (a === 'pull') {
      // its antlers under the sign, working it loose
      Object.assign(T, {
        pit: 0.14,
        hp: 0.95 + Math.sin(t * 7) * 0.12,
        hy: Math.sin(t * 5) * 0.16,
        hr: Math.sin(t * 7) * 0.3,
        low: 4,
        k: 80,
      });
      if (left < 0.18) Object.assign(T, { pit: -0.15, hp: -0.6, k: 380 });
    } else if (a === 'tyre') {
      const s = e.tyreT0 != null ? GS.time - e.tyreT0 : 0;
      Object.assign(
        T,
        s < RK_TIME.wind * 0.6 ? { pit: 0.2, hp: 0.6, low: 3, k: 90 } : { pit: -0.24, hp: -0.4, k: 360 }
      );
    }
  } else if (e.clawT > 0) {
    // a swipe with its antlers: drawn back to one side, then raked across
    // across and up, its whole front end behind it: the weight goes back off its fores and then in over them
    if (e.clawT > 0.36) {
      const w = clamp(((e.clawW || 0.85) - e.clawT) / 0.45, 0, 1);
      Object.assign(T, {
        hp: 0.45 + 0.25 * w,
        hy: -0.55 - 0.45 * w,
        hr: -0.25 - 0.25 * w,
        by: -0.08 - 0.16 * w,
        br: -0.1 * w,
        pit: 0.03 + 0.05 * w,
        low: 2.5 * w,
        bk: -4.5 * w,
        k: 90,
      });
    } else
      Object.assign(
        T,
        e.clawT > 0.2
          ? { hp: 0.42, hy: 0.7, hr: 0.3, by: 0.2, br: 0.08, pit: 0.05, bk: 7, k: 460 }
          : { hp: -0.05, hy: 0.86, hr: 0.5, by: 0.26, br: 0.12, pit: -0.08, bk: 6, k: 260 }
      );
  }
  if (e.tyreT0 != null && st !== 'act') {
    const s = GS.time - e.tyreT0 - RK_TIME.wind; // the wheels after the first, each heaved off its back
    if (s > 0 && s < RK_TIME.gap * ((e.tyreN || 1) - 1) + 0.25) {
      const u = (s % RK_TIME.gap) / RK_TIME.gap;
      Object.assign(T, u < 0.6 ? { pit: 0.14, k: 90 } : { pit: -0.18, k: 360 });
    }
  }
  return T;
}
// when each foot is down: a walk (one foot after another, three of them on the road), and a gallop (hinds, then fores)
const BGAIT = { walk: [0.75, 0.25, 0.5, 0], run: [0.62, 0.5, 0.12, 0], duty: [0.64, 0.34], len: [34, 82] }; // (fore right, fore left, hind right, hind left)
function poseBeast(e, D, o) {
  poolReset();
  e._kits = null;
  const MM = FIG.models.beast;
  e.__MM = MM;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    dead = e.dying !== undefined,
    t = GS.time,
    s1 = (e.sc || 1) * MM.scale * BEAST_K,
    k = [s1, s1],
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]),
    B =
      e._bst && t - e._bst.t < 0.4 && t >= e._bst.t
        ? e._bst
        : (e._bst = { t, v: {}, d: {}, u: 0, x: e.x, y: e.y, yaw: e._ax ? e._ax.yaw : e.a || 0, g: 0 }),
    dt = clamp(t - B.t, 0, 0.05),
    yaw = e._ax ? e._ax.yaw : e.a || 0,
    sp = dead ? 0 : Math.hypot(e.vx || 0, e.vy || 0),
    T = dead
      ? { pit: 0, up: 0, hp: 0.5, hy: 0, hr: 0, fr: 0, fl: 0, ff: 0, low: 0, bk: 0, by: 0, br: 0, k: 60 }
      : beastTarget(e, t, sp),
    n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n,
    c = 1.55 * Math.sqrt(T.k),
    V = B.v;
  B.t = t;
  for (const q of BT) {
    if (V[q] === undefined) {
      V[q] = T[q];
      B.d[q] = 0;
    }
    for (let i = 0; i < n; i++) {
      B.d[q] += ((T[q] - V[q]) * T.k - B.d[q] * c) * h;
      V[q] += B.d[q] * h;
    }
  }
  // its gait: a walk or a gallop by its pace, its stride as long as the pace makes it, a foot on the road standing still
  B.g += ((sp > 95 ? 1 : 0) - B.g) * Math.min(1, dt * 6);
  const g = B.g,
    duty = lerp(BGAIT.duty[0], BGAIT.duty[1], g),
    L = lerp(BGAIT.len[0], BGAIT.len[1], g) * (0.6 + 0.4 * Math.min(1, sp / lerp(50, 230, g))) * s1,
    turn = Math.abs(angDiff(B.yaw, yaw)),
    going = Math.min(1, (sp + (turn / Math.max(dt, 1e-3)) * 9) / 14),
    fall = dead ? Math.min(1, e.dying / 0.7) : 0,
    fl = fall * fall * (3 - 2 * fall);
  if (!dead) B.u += (sp * dt) / L + Math.min((turn * 16 * s1) / L, dt * 1.7); // (turning on the spot it steps round, no quicker than legs that size could)
  B.yaw = yaw;
  B.w = (B.w ?? 0) + (going - (B.w ?? 0)) * Math.min(1, dt * 9);
  const w = B.w,
    ph = B.u * Math.PI * 2,
    F = [Math.cos(yaw), Math.sin(yaw), 0],
    Rt = [-F[1], F[0], 0],
    side = hsh(e.id || 0, 61) < 0.5 ? 1 : -1,
    // the gallop rocks it: down on its fores, up off its hinds; a walk sways it
    gp = Math.sin(ph + 0.6) * 0.13 * g * w,
    gz = (Math.sin(ph * 1 - 0.4) * 3.2 * g + Math.sin(ph * 2) * 0.5 * (1 - g)) * w,
    roll = Math.sin(ph) * 0.035 * (1 - g) * w + clamp(angDiff(yaw, orNum(e.a, yaw)), -0.5, 0.5) * 0.25,
    pit = V.pit + gp,
    Rroll = rotA(F, side * fl * Math.PI * 0.47 + (roll + V.br) * (1 - fl)),
    Rp = mm(Rroll, mm(Rz(yaw + V.by * (1 - fl)), Ryb(pit * (1 - fl)))),
    z = (e.z || 0) + (V.up - V.low + gz) * s1,
    // about its hips when it rears: they stay over its hind feet
    back = -15 + V.bk + Math.max(0, -pit) * 9,
    Jp = [
      e.x + F[0] * back * s1 + Rt[0] * side * fl * -6,
      e.y + F[1] * back * s1 + Rt[1] * side * fl * -6,
      (r[0][2] * s1 + z) * (1 - fl) + 9.5 * s1 * fl,
    ],
    flex = Math.sin(ph + 1.5) * 0.12 * g * w,
    Rb = mm(Rp, Ryb(flex)),
    Rc = mm(Rb, Ryb(-flex * 1.6)),
    Jb = add(Jp, mv(Rp, sc3(sub(r[1], r[0]), k))),
    Jc = add(Jb, mv(Rb, sc3(sub(r[2], r[1]), k)));
  D3(0, Rp, Jp);
  D3(1, Rb, Jb);
  D3(2, Rc, Jc);
  const look = dead ? 0 : clamp(angDiff(yaw, orNum(e.hl, orNum(e.face, yaw))), -0.6, 0.6) * 0.5,
    Rh = mm(
      Rc,
      mm(
        Rz(V.hy + look),
        mm(Ryb(V.hp - pit * 0.45 - gp * 0.7 + Math.sin(ph * 2 + 0.8) * 0.07 * (1 - g) * w), Rxb(V.hr))
      )
    ),
    Jh = add(Jc, mv(Rc, sc3(sub(r[3], r[2]), k)));
  D3(3, Rh, Jh);
  const at = (R, J, b, p) => add(J, mv(R, sc3(sub(p, r[b]), k))),
    keep = a => Array.from(a); // (the pose's own numbers are used again by the next figure: what outlives it is copied)
  {
    const hR = (e._hR = keep(Rh)),
      hJ = keep(Jh),
      bR = (e._bkR = keep(Rb)),
      bJ = keep(Jb);
    e._hAt = p => at(hR, hJ, 3, p);
    e._bAt = p => at(bR, bJ, 1, p);
    e._lamp = keep(at(Rc, Jc, 2, [20, -11, 33.5]));
  }
  {
    const hc = at(Rh, Jh, 3, [31, 0, 41]);
    e.__hx = hc[0];
    e.__hy = hc[1] - hc[2] * TILT;
    e.__ha = Math.atan2(Rh[3], Rh[0]);
    e.__hk = 0.5;
    if (!dead) e.__ht = t;
  }
  const A = (L * duty) / 2;
  for (const [i, b1, front, sd] of [
    [0, 4, true, 1],
    [1, 6, true, -1],
    [2, 8, false, 1],
    [3, 11, false, -1],
  ]) {
    const RB = front ? Rc : Rp,
      top = add(front ? Jc : Jp, mv(RB, sc3(sub(r[b1], r[front ? 2 : 0]), k))),
      end = front ? r[b1 + 1] && MODEL_END[b1 + 1] : MODEL_END[b1 + 2];
    let foot;
    if (dead) foot = add(top, mv(Rp, sc3(front ? [6, sd * 1.5, -24] : [-7, sd * 1.5, -23], k)));
    else {
      const off = lerp(BGAIT.walk[i], BGAIT.run[i], g),
        u = (((B.u + off) % 1) + 1) % 1;
      let f, up;
      if (u < duty) {
        f = A * (1 - (2 * u) / duty);
        up = 0;
      } else {
        const q = (u - duty) / (1 - duty),
          e2 = q * q * (3 - 2 * q);
        f = -A + 2 * A * e2;
        up = Math.sin(q * Math.PI) * lerp(5, 9, g) * s1;
      }
      const lx = (end[0] + (front ? 0 : 1)) * s1 + f * w,
        fz = 0.6 * s1 + up * w,
        P = [
          e.x + F[0] * lx + Rt[0] * end[1] * s1 * (stunK(e) * 0.35 + 1),
          e.y + F[1] * lx + Rt[1] * end[1] * s1 * (stunK(e) * 0.35 + 1),
          fz + (e.z || 0),
        ];
      foot = P;
      if (front) {
        // off the road: folded up under its chest, or out before it
        const lk = clamp(i ? V.fl : V.fr, 0, 1);
        if (lk > 0.01) {
          const air = add(
            top,
            mv(Rc, sc3([7 + V.ff * 9 + (T.rake || 0) * (i ? 0 : 1), sd * 1.2, -20 + V.ff * 9 + (i ? 2 : 0)], k))
          );
          foot = [lerp(P[0], air[0], lk), lerp(P[1], air[1], lk), Math.max(0.6 * s1, lerp(P[2], air[2], lk))];
        }
      }
    }
    const pole = front ? mv(Rp, [-1, 0, -0.15]) : mv(Rp, [1, 0, 0.1]);
    if (front) limb(D, o, b1, b1 + 1, Rc, top, softReach(top, foot, segL(b1, b1 + 1, MODEL_END[b1 + 1], k)), pole, k);
    else {
      const footL = len(sc3(sub(MODEL_END[b1 + 2], r[b1 + 2]), k)),
        hock = add(foot, mv(Rz(yaw), [-2.6 * k[0], 0, footL * 0.95])),
        [Rsh, H] = limb(
          D,
          o,
          b1,
          b1 + 1,
          Rp,
          top,
          softReach(top, dead ? add(foot, mv(Rp, sc3([-3, 0, 8], k))) : hock, segL(b1, b1 + 1, r[b1 + 2], k)),
          pole,
          k
        ),
        Rf = mm(rotTo(mv(Rsh, sub(MODEL_END[b1 + 2], r[b1 + 2])), sub(foot, H)), Rsh);
      D3(b1 + 2, Rf, H);
    }
  }
  const q = o + NB * 12,
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fls = e.flash > 0 && !dead ? 0.1 * Math.min(1, e.flash / 0.05) : 0,
    hide = [0.4, 0.3, 0.205];
  D.set([e.x, eyeY(e) + 40, fade, fls], q);
  D.set([hide[0], hide[1], hide[2], 1], q + 4);
  D.set([hide[0], hide[1], hide[2], -1], q + 8);
  D.set([hide[0], hide[1], hide[2], 1.1], q + 12);
  D.set([0.17, 0.125, 0.095, 0], q + 16);
  D.set([1 - fl * 0.25, 1 - fl * 0.25, 1 - fl * 0.25, -1], q + 20);
  D.set([0, 0, 0, 0.7], q + 24);
  D.set([0.55, 0.1, 0.02, beastLamp(e)], q + 28);
}
const stunK = e => (e.stunT > 0 ? 1 : 0);
// the one headlamp still in it: it burns, and gutters when it's hurt or something shorts; out when it's dead
export function beastLamp(e) {
  if (e.dying !== undefined) return Math.max(0, 0.7 - e.dying * 2) * (Math.sin(e.dying * 60) > 0 ? 1 : 0.2);
  const t = GS.time,
    n = Math.sin(t * 23) * Math.sin(t * 7.3) * Math.sin(t * 3.1);
  return (n > 0.55 - 0.12 * (e.ph || 0) ? 0.25 : 1) * (e.stunT > 0 ? 0.4 : 1);
}
// what's on it that isn't its own body: the STOP sign caught in its antlers (thrown, it's gone), the wheels on its back
const BEAST_SIGN = { p: [-7, -2.5, 46.5], x: [0.86, -0.4, 0.3], up: [0.3, -0.12, -0.94] },
  BEAST_TYRES = [
    { p: [-5.5, 5.2, 42.6], ax: [0.05, 0.62, 0.78] },
    { p: [-15, 0.8, 40.4], ax: [-0.34, 0.1, 0.94] },
  ];
function drawBeast3D(e) {
  e.c3d = 'beast';
  if (e._f3 === frame) e._f3 = -1;
  if (!drawFig3D(e)) return false;
  if (e.dying > 0.2 || !e._hAt) return true;
  const fr = (X0, Zr) => {
    const X = nrm(X0),
      Z = nrm(sub(Zr, mul(X, dot(Zr, X)))),
      Y = cross(Z, X);
    return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
  };
  if (FIG.models.stopsign && e.sign) {
    const p = e._hAt(BEAST_SIGN.p),
      s = FIGK * 1.6;
    drawPick3D(
      e._axeE || (e._axeE = { id: e.id + 1 }),
      'stopsign',
      fr(mv(e._hR, BEAST_SIGN.x), mv(e._hR, BEAST_SIGN.up)),
      p[0],
      p[1],
      p[2],
      s,
      s,
      1,
      99
    );
  }
  if (pick3dOn('tyre')) {
    const E = e._sling || (e._sling = BEAST_TYRES.map((_, i) => ({ id: e.id + 2 + i }))),
      up = mv(e._bkR, [1, 0, 0]);
    BEAST_TYRES.forEach((w, i) => {
      const c = e._bAt(w.p),
        Z = nrm(mv(e._bkR, w.ax));
      drawPick3D(E[i], 'tyre', fr(sub(up, mul(Z, dot(up, Z))), Z), c[0], c[1], c[2], 0.72, 0.72, 1, 99);
    });
  }
  return true;
}
// ---------- Patient Zero's last form (tools/mesh/manyarms.mjs) ----------
// Down on six arms, two sets of three turn about, its body slung low between them; the three out of its back reach for
// whatever's near. Sprung to what it's doing, as the beast is: z how high it rides, pit its body tipped (+ nose down),
// hp, hy its head, sp how wide it stands, lift its front pair off the ground and out ahead, up its back arms' reach
// (0 hunched over it, 1 flung up), fw its back arms bent forward at you, tk its arms tucked (in the air)
const MT = ['z', 'pit', 'hp', 'hy', 'sp', 'lift', 'up', 'fw', 'tk', 'bk'];
export const MANY_K = 1.15; // its size: units of its model to the street's
function manyTarget(e, t, sp) {
  const st = e.st,
    left = e.stT || 0,
    T = {
      z: Math.sin(t * 1.9) * 0.7,
      pit: 0,
      hp: 0.05,
      hy: Math.sin(t * 0.8) * 0.25,
      sp: 1,
      lift: 0,
      up: 0.45,
      fw: 0,
      tk: 0,
      bk: 0,
      k: 70,
    };
  if (sp > 60) Object.assign(T, { z: -2, hy: 0, hp: -0.1, up: 0.25, fw: 0.3 });
  if (e.stunT > 0) return Object.assign(T, { z: -9, pit: 0.12, hp: 0.5, sp: 1.2, up: 0.1, k: 40 });
  if (st === 'crouch')
    return Object.assign(T, { z: -8.5, pit: -0.14, hp: -0.25, sp: 1.12, up: 0.95, fw: -0.3, bk: -5, k: 120 });
  if (st === 'leap')
    return Object.assign(
      T,
      left > 0.2
        ? { z: 0, pit: -0.35, hp: -0.4, sp: 0.8, lift: 1, up: 1, fw: 0.8, tk: 1, k: 150 }
        : { pit: 0.1, sp: 1.25, up: 0.8, fw: 0.9, k: 300 }
    );
  if (st === 'inhale' || st === 'roar')
    return Object.assign(T, {
      z: 5,
      pit: -0.55,
      hp: -0.35,
      hy: Math.sin(t * 11) * 0.1,
      sp: 0.95,
      lift: 0.8,
      up: 1,
      fw: -0.2,
      k: 60,
    });
  if (st === 'sprint') return Object.assign(T, { z: -3.5, pit: 0.04, hp: -0.25, up: 0.1, fw: 0.55, sp: 1.08, k: 110 });
  if (st === 'act') {
    if (e.act === 'retch')
      return Object.assign(T, { z: 1, pit: 0.18, hp: 0.5 + Math.sin(t * 16) * 0.22, hy: 0, up: 0.35, k: 160 });
    if (e.act === 'bolt')
      return Object.assign(T, { z: -7, pit: -0.05, hp: -0.3, hy: 0, sp: 1.15, up: 0.15, fw: 0.4, bk: -4, k: 120 });
    if (e.act === 'grab')
      return Object.assign(
        T,
        left > 0.2
          ? { pit: 0.1, hp: 0.3, lift: 0.3, up: 0.1, fw: 0.9, k: 90 }
          : { z: 3, pit: -0.35, hp: -0.4, lift: 0.9, up: 1, fw: 0.6, k: 320 }
      );
  }
  if (e.clawT > 0)
    return Object.assign(
      T,
      e.clawT > 0.36
        ? { z: 2, pit: -0.3, lift: 0.75, up: 1, fw: -0.2, bk: -3, k: 100 }
        : { z: -3, pit: 0.16, lift: 0, sp: 1.12, up: 0.4, fw: 1, bk: 6, k: 420 }
    );
  return T;
}
function poseMany(e, D, o) {
  poolReset();
  e._kits = null;
  const MM = FIG.models.pz3;
  e.__MM = MM;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    dead = e.dying !== undefined,
    t = GS.time,
    s1 = (e.sc || 1) * MM.scale * MANY_K,
    k = [s1, s1],
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]),
    B =
      e._mst && t - e._mst.t < 0.4 && t >= e._mst.t
        ? e._mst
        : (e._mst = { t, v: {}, d: {}, u: 0, yaw: e._ax ? e._ax.yaw : e.a || 0, w: 0 }),
    dt = clamp(t - B.t, 0, 0.05),
    yaw = e._ax ? e._ax.yaw : e.a || 0,
    sp = dead ? 0 : Math.hypot(e.vx || 0, e.vy || 0),
    fall = dead ? Math.min(1, e.dying / 0.6) : 0,
    fl = fall * fall * (3 - 2 * fall),
    T = dead
      ? { z: -12, pit: 0.05, hp: 0.5, hy: 0.4, sp: 0.62, lift: 0, up: 0, fw: 0, tk: 0, bk: 0, k: 60 }
      : manyTarget(e, t, sp),
    n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n,
    c = 1.5 * Math.sqrt(T.k),
    V = B.v;
  B.t = t;
  for (const q of MT) {
    if (V[q] === undefined) {
      V[q] = T[q];
      B.d[q] = 0;
    }
    for (let i = 0; i < n; i++) {
      B.d[q] += ((T[q] - V[q]) * T.k - B.d[q] * c) * h;
      V[q] += B.d[q] * h;
    }
  }
  const turn = Math.abs(angDiff(B.yaw, yaw)),
    going = Math.min(1, (sp + (turn / Math.max(dt, 1e-3)) * 9) / 12),
    L = lerp(15, 44, Math.min(1, sp / 190)) * s1,
    duty = 0.56;
  if (!dead) B.u += (sp * dt + turn * 22 * s1) / L;
  B.yaw = yaw;
  B.w += (going - B.w) * Math.min(1, dt * 10);
  const w = B.w,
    ph = B.u * Math.PI * 2,
    F = [Math.cos(yaw), Math.sin(yaw), 0],
    Rt = [-F[1], F[0], 0],
    pit = V.pit + Math.sin(ph * 2) * 0.03 * w,
    Rp = mm(rotA(F, Math.sin(ph) * 0.07 * w), mm(Rz(yaw + Math.sin(ph) * 0.05 * w), Ryb(pit))),
    bx = -13 + V.bk + Math.max(0, -pit) * 5,
    Jp = [
      e.x + F[0] * bx * s1,
      e.y + F[1] * bx * s1,
      Math.max(5 * s1, (r[0][2] + V.z + Math.abs(Math.sin(ph)) * 1.2 * w - 2) * s1) + (e.z || 0),
    ],
    Rb = mm(Rp, Ryb(-0.05 + Math.max(0, -pit) * -0.35)),
    Rc = mm(Rb, Ryb(Math.max(0, -pit) * -0.35)),
    Jb = add(Jp, mv(Rp, sc3(sub(r[1], r[0]), k))),
    Jc = add(Jb, mv(Rb, sc3(sub(r[2], r[1]), k))),
    look = dead ? 0 : clamp(angDiff(yaw, orNum(e.hl, orNum(e.face, yaw))), -0.7, 0.7) * 0.6,
    Rh = mm(
      Rc,
      mm(
        Rz(V.hy + look),
        mm(Ryb(V.hp - pit * 0.5), Rxb(Math.sin(t * 1.3) * 0.12 + (e.stunT > 0 ? 0 : Math.sin(t * 27) * 0.03)))
      )
    ),
    Jh = add(Jc, mv(Rc, sc3(sub(r[3], r[2]), k)));
  D3(0, Rp, Jp);
  D3(1, Rb, Jb);
  D3(2, Rc, Jc);
  D3(3, Rh, Jh);
  {
    const hc = add(Jh, mv(Rh, sc3([9, 0, 1.5], k)));
    e.__hx = hc[0];
    e.__hy = hc[1] - hc[2] * TILT;
    e.__ha = Math.atan2(Rh[3], Rh[0]);
    e.__hk = 0.5;
    if (!dead) e.__ht = t;
  }
  const A = (L * duty) / 2;
  // the six it goes on: right front, left middle, right back together, then the others
  for (let i = 0; i < 6; i++) {
    const b1 = 4 + i * 2,
      j = i % 3,
      sd = i < 3 ? 1 : -1,
      par = j === 2 ? 1 : 2,
      RB = par === 1 ? Rb : Rc,
      top = add(par === 1 ? Jb : Jc, mv(RB, sc3(sub(r[b1], r[par]), k))),
      end = MODEL_END[b1 + 1],
      off = (j + (i < 3 ? 0 : 1)) % 2 ? 0.5 : 0,
      u = (((B.u + off + j * 0.03) % 1) + 1) % 1;
    let fw, up;
    if (u < duty) {
      fw = A * (1 - (2 * u) / duty);
      up = 0;
    } else {
      const q = (u - duty) / (1 - duty);
      fw = -A + 2 * A * q * q * (3 - 2 * q);
      up = Math.sin(q * Math.PI) * 8 * s1;
    }
    const lx = end[0] * s1 * (j === 0 ? 1 : 1) + fw * w,
      ly = end[1] * s1 * V.sp;
    let P = [e.x + F[0] * lx + Rt[0] * ly, e.y + F[1] * lx + Rt[1] * ly, 1 * s1 + up * w + (e.z || 0)];
    if (dead) {
      // curled in on itself, as a spider dies
      const cu = add(top, mv(Rp, sc3([j === 0 ? 7 : j === 1 ? 1 : -5, sd * (6 + j), 3 - j * 2], k)));
      P = [lerp(P[0], cu[0], fl * 0.8), lerp(P[1], cu[1], fl * 0.8), Math.max(s1, lerp(P[2], cu[2], fl * 0.8))];
    } else {
      const lf = clamp(j === 0 ? V.lift : V.tk * 0.8, 0, 1);
      if (lf > 0.01) {
        const air = add(
          top,
          mv(Rc, sc3(j === 0 ? [21, sd * (9 + Math.sin(t * 6 + i) * 1.5), 11] : [j === 1 ? 6 : -14, sd * 17, -9], k))
        );
        P = [lerp(P[0], air[0], lf), lerp(P[1], air[1], lf), Math.max(s1, lerp(P[2], air[2], lf))];
      }
    }
    // (the elbow up and out: a spider's knee)
    const pole = nrm(add(mul(Rt, sd * 0.55), [F[0] * (j - 1) * -0.25, F[1] * (j - 1) * -0.25, 1]));
    limb(D, o, b1, b1 + 1, RB, top, softReach(top, P, segL(b1, b1 + 1, end, k)), pole, k);
  }
  // the three out of its back, never still: reaching, closing, one after another
  for (let i = 0; i < 3; i++) {
    const b1 = 16 + i * 2,
      par = i === 2 ? 1 : 2,
      RB = par === 1 ? Rb : Rc,
      top = add(par === 1 ? Jb : Jc, mv(RB, sc3(sub(r[b1], r[par]), k))),
      q = t * (1.5 + i * 0.37) + i * 2.1,
      live = dead ? 0 : 1,
      sd = i === 0 ? -1 : i === 1 ? 1 : 0.25,
      hi = V.up,
      tg = [
        3 + i * -3 + V.fw * 17 + Math.sin(q) * 4 * live,
        sd * (8 + Math.sin(q * 1.31) * 3.5 * live) + Math.sin(q * 0.7) * 2 * live,
        lerp(7, 19, hi) - Math.max(0, V.fw) * 5 + Math.sin(q * 1.7) * 2.5 * live,
      ];
    if (dead) tg[2] = lerp(tg[2], 3, fl);
    const hand = add(top, mv(RB, sc3(tg, k))),
      pole = nrm(add(mv(RB, [-0.5, sd * 0.9, 0.25]), [0, 0, 0.2]));
    limb(D, o, b1, b1 + 1, RB, top, softReach(top, hand, segL(b1, b1 + 1, MODEL_END[b1 + 1], k)), pole, k);
  }
  const q = o + NB * 12,
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fls = e.flash > 0 && !dead ? 0.1 * Math.min(1, e.flash / 0.05) : 0,
    sk = [0.6, 0.62, 0.52];
  D.set([e.x, eyeY(e) + 40, fade, fls], q);
  D.set([sk[0], sk[1], sk[2], 1], q + 4);
  D.set([sk[0], sk[1], sk[2], -1], q + 8);
  D.set([sk[0], sk[1], sk[2], 1.1], q + 12);
  D.set([0.2, 0.17, 0.14, 0], q + 16);
  D.set([1 - fl * 0.25, 1 - fl * 0.25, 1 - fl * 0.25, -1], q + 20);
  D.set([0, 0, 0, 0.75], q + 24);
  D.set([0.25, 0.6, 0.2, 0.5], q + 28);
}
// ---------- the Abomination (tools/mesh/abomination.mjs): posed in abom.js, its bones and its looks set down here ----------
let HOLE = null; // the hole it's climbing out of (its entrance)
abomWhen(() => fig3dOn() && !!FIG.models.abom);
function poseAbom(e, D, o) {
  poolReset();
  e._kits = null;
  const MM = FIG.models.abom,
    S = abomPose(e),
    k = S.k,
    R9 = m9(),
    dead = e.dying !== undefined,
    t = GS.time;
  e.__MM = MM;
  REST = MM.rest;
  MODEL_END = MM.ends;
  e._ab = abomBones(S, MM.rest, MM.ends, (b, R, J, sw) => {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R9[i * 3 + j] = R[j][i] * k * sw;
    bone(D, o, b, R9, J, MM.rest[b]);
  });
  {
    const m = e._ab.mouth;
    e.__hx = m[0];
    e.__hy = m[1] - m[2] * TILT;
    e.__hk = 0.5;
    if (!dead) e.__ht = t;
  }
  // its bile lit from inside: dimly, breathing; bright as a blow winds up; out when it's dead. Its eyes the same light
  const cue = e.cueT > 0 && !dead ? clamp(1 - e.cueT / e.cueMax, 0, 1) : 0,
    hose = e.hoseR || 0,
    gl0 = dead ? 0.12 * Math.max(0, 1 - e.dying) : 0.16 + 0.05 * Math.sin(t * 1.8) + Math.max(cue, hose) * 0.75,
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fls = e.flash > 0 && !dead ? 0.1 * Math.min(1, e.flash / 0.05) : 0,
    q = o + NB * 12,
    ey = dead ? 0 : e.ph === 2 ? 1.1 : 0.62;
  D.set([e.x, eyeY(e) + 40, fade, fls], q);
  D.set([0.6, 0.53, 0.475, 1], q + 4);
  D.set([0.6, 0.53, 0.475, -1], q + 8);
  D.set([0.6, 0.53, 0.475, 1.1], q + 12);
  D.set([0.075, 0.06, 0.05, 0], q + 16);
  D.set([1, 1, 1, 0], q + 20);
  D.set([0, 0, 0, 0.55], q + 24);
  D.set([0.8 * ey, 0.86 * ey, 0.16 * ey, ey ? gl0 / ey : 0], q + 28);
}
// draws it into whichever pass is running (the scene, the moon's shadows, a lamp's); false if it can't be, so its
// picture draws instead
export function drawAbom3D(e) {
  if (!abom3dOn()) return false;
  e.c3d = 'abom';
  if (e.id === undefined) e.id = 12000 + Math.floor(Math.random() * 999);
  const S = abomPose(e);
  if (!S) return true;
  if (!S.hole) return drawFig3D(e);
  // (climbing out: drawn on its own, with its hole)
  figFlush();
  HOLE = S.hole;
  const ok = drawFig3D(e);
  figFlush();
  HOLE = null;
  return ok;
}
// ---------- the egg sac: it breathes, and swells as it comes to hatch ----------
function poseEgg(e, D, o) {
  poolReset();
  e._kits = null;
  const MM = FIG.models.egg;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const id = e.id || 0,
    t = GS.time,
    dead = e.dying !== undefined,
    sw = clamp(1 - (e.hatch ?? 6) / 1.2, 0, 1), // the last moments before it splits
    beat = 1 + Math.sin(t * (2.2 + sw * 9) + id) * (0.035 + sw * 0.06) + sw * 0.14,
    k = (e.sc || 1) * MM.scale * FIGK,
    col = dead ? Math.max(0, 1 - e.dying * 2.5) : 1, // shot, it bursts and sags
    R = mul3(Rz((e.a || 0) + hsh(id, 71) * 6), [k * beat, k * beat * (0.25 + 0.75 * col)]);
  bone(D, o, 0, R, [e.x, e.y, 0], REST[0]);
  for (let b = 1; b < REST.length; b++) bone(D, o, b, [0, 0, 0, 0, 0, 0, 0, 0, 0], [e.x, e.y, 0], REST[b]);
  const q = o + NB * 12,
    fade = dead ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1,
    fls = e.flash > 0 && !dead ? 0.1 * Math.min(1, e.flash / 0.05) : 0;
  D.set([e.x, eyeY(e) + 40, fade, fls], q);
  D.set([0.6, 0.47, 0.42, 0], q + 4); // pale and fleshy
  D.set([0.6, 0.55, 0.35, -1], q + 8);
  D.set([0.6, 0.55, 0.35, 1.1], q + 12);
  D.set([0.22, 0.06, 0.12, 0], q + 16); // the veins, dark
  D.set([1, 1, 1, 0], q + 20);
  D.set([0, 0, 0, 0.3], q + 24);
  D.set([0, 0, 0, hsh(id, 73)], q + 28);
}
// ---------- you (and the survivors with you): legs on their own heading, the body turned to the aim, the gun in both hands ----------
// which of the guns' models a gun is drawn with
export const heldGun = p => (p ? inHands(p) : '');
// changing guns (yours): the one in your hands goes to its place on you (AWAY) and only then is the other drawn from
// its own, in SWAP.t seconds: put away by the time u gets to off, the hand on the other by on, that one up by the end.
// p._sw: { t, from, to; si, sj: the places on your back they go to and come from }
const SWAP = { t: 0.36, off: 0.4, on: 0.5 };
const swU = p => {
  const u = p._sw ? (GS.time - p._sw.t) / SWAP.t : 1;
  return u >= 0 && u < 1 ? u : 1;
};
const inHands = p => (swU(p) < SWAP.off ? p._sw.from : p.gun);
// how far the gun in your hands is on its way to its place
const swAway = p => {
  const u = swU(p);
  return u >= 1 ? 0 : u < SWAP.off ? u / SWAP.off : u < SWAP.on ? 1 : (1 - u) / (1 - SWAP.on);
};
const isPistol = g => gunModel(g) === 'pistol';
// what you have on you besides the gun in your hands: up to two long guns slung across your back (p._sling, one each
// way), kept there from one change to the next, and the pistol in its holster
function slings(p) {
  const L = p._sling || (p._sling = [null, null]),
    own = g => g && !isPistol(g) && p.owned.includes(g);
  if (p._gunWas !== p.gun) {
    const was = p._gunWas;
    p._gunWas = p.gun;
    if (p._sw) stow(p); // (changed again before the last change was done)
    if (was && p.swap > 0 && !(p._slg > 0)) {
      const sj = L.indexOf(p.gun),
        free = L.indexOf(null);
      p._sw = { t: GS.time, from: was, to: p.gun, si: free >= 0 ? free : sj >= 0 ? sj : 0, sj };
    }
  }
  if (p._sw && swU(p) >= SWAP.off) {
    stow(p);
    if (swU(p) >= 1) p._sw = null;
  }
  if (p._sw && !p._sw.done) return;
  for (let i = 0; i < 2; i++) if (!own(L[i]) || L[i] === p.gun) L[i] = null;
  for (let i = p.owned.length - 1; i >= 0; i--) {
    const g = p.owned[i],
      free = L.indexOf(null);
    if (free >= 0 && own(g) && g !== p.gun && !L.includes(g)) L[free] = g;
  }
}
function stow(p) {
  const S = p._sw;
  if (S.done) return;
  S.done = true;
  if (S.sj >= 0) p._sling[S.sj] = null;
  if (!isPistol(S.from) && p.owned.includes(S.from)) p._sling[S.si] = S.from;
}
export const gunModel = g =>
  ({
    pistol: 'pistol',
    smg: 'smg',
    shotgun: 'shotgun',
    auto: 'auto',
    hunter: 'hunter',
    lever: 'lever',
    lmg: 'lmg',
    launcher: 'launcher',
  })[g] || (/shotgun|breacher|riot/.test(g || '') ? 'shotgun' : 'rifle');
// how each is held, in the gun's own units (its grip at the origin, the muzzle along +x): the point of the stock that
// sits in the shoulder (butt), where the other hand holds it (fore), the magazine it reaches for on a reload (mag),
// the way it's carried (style), and how far the chest turns side-on behind it (blade)
const HOLD = {
  rifle: { style: 'shoulder', butt: [-9.2, 0, 1.3], fore: [9.6, 0, 0.7], mag: [4.4, 0, -1.8], blade: 0.5 },
  shotgun: { style: 'shoulder', butt: [-10.4, 0, 1.1], fore: [10.4, 0, 0.3], mag: [3.5, 0, 0.2], blade: 0.56, pump: 1 },
  auto: { style: 'shoulder', butt: [-10.4, 0, 1.2], fore: [9, 0, 0.6], mag: [4.2, 0, -2.4], blade: 0.52 },
  hunter: { style: 'shoulder', butt: [-11, 0, 1.0], fore: [8.6, 0, 0.5], mag: [1.5, 0, 0.6], blade: 0.54, cheek: 1 },
  lever: { style: 'shoulder', butt: [-10.3, 0, 0.9], fore: [7.6, 0, 0.8], mag: [1.0, 0, -0.6], blade: 0.5 },
  launcher: { style: 'shoulder', butt: [-9.2, 0, 1.4], fore: [8, 0, 0.6], mag: [5, 0, 0.8], blade: 0.42 },
  smg: { style: 'compact', butt: [-5.4, 0, 1.4], fore: [6.6, 0, 0.2], mag: [4.2, 0, -3.2], blade: 0.3 },
  lmg: { style: 'hip', butt: [-9.8, 0, 1.4], fore: [9.6, 0, 0.6], mag: [3, 0, -2.8], blade: 0.5 },
  pistol: { style: 'pistol', butt: [0, 0, 0], fore: [-0.2, -0.95, -0.5], mag: [0, 0, -1.9], blade: 0.24 },
};
// where each one's bore comes out (tools/mesh/guns.mjs): the shots are seen to leave from there
const TIP = {
  rifle: [21, 0, 1.9],
  shotgun: [25, 0, 2],
  smg: [13.5, 0, 1.9],
  auto: [24, 0, 1.9],
  hunter: [27, 0, 1.9],
  lever: [24, 0, 2],
  lmg: [28, 0, 2],
  launcher: [16, 0, 2.3],
  pistol: [7.7, 0, 2.3], // (its mesh drawn a fifth over: tools/mesh/guns.mjs)
};
const lerp3 = (a, b, f) => v3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
// a recorded loop's row at a moment of its stride (0..1), column j (motion.js), between its samples
const moRow = (m, ph, j) => {
  const R = m.rows,
    n = R.length,
    x = (((ph % 1) + 1) % 1) * n,
    i = Math.floor(x),
    f = x - i;
  return R[i % n][j] * (1 - f) + R[(i + 1) % n][j] * f;
};
// our stride's moment on to the recording's: its time down matched to ours, its time in the air to ours
const moPh = (ph, st, sc) => {
  ph = ((ph % 1) + 1) % 1;
  return ph < st ? (ph / st) * sc : sc + ((ph - st) / (1 - st)) * (1 - sc);
};
// a turn kept as axis × angle (motion.js) as a matrix
const rotV = v => {
  const a = Math.hypot(v[0], v[1], v[2]);
  return a < 1e-5 ? Rz(0) : rotA([v[0] / a, v[1] / a, v[2] / a], a);
};
// ---------- the feet: a stride from the speed, each foot planted in the street while it bears ----------
// Each foot is put down ahead of its hip by half the way the body will go while it bears, and stays exactly there,
// whatever the body does, until it lifts; in the air it swings through to where it will next come down (so it never
// slides, changing direction included). Stopping, the step under way is finished; standing, a foot that has been left
// behind or twisted under a turn is picked up and set down again, one at a time. sp: from the middle to each foot
// o (for the dead that walk): L, the ground a stride covers (the stride then set by the street, not the beat); ph, the
// stride's own count (enemy-ai.js keeps it, its lurches go with it); runK; lift and size (sz) against a man's;
// short, how much of a full step each foot takes (a limp, a dragged leg)
function stepFeet(p, dt, hy, sp, top, Hl, o = null) {
  const vx = p.vx || 0,
    vy = p.vy || 0,
    v = Math.hypot(vx, vy),
    gs = o ? { runK: o.runK || 0, f: Math.max(0.55, v / o.L), st: 0.6 - 0.24 * (o.runK || 0) } : gaitOfSpeed(v, top),
    { runK, st } = gs,
    // no step longer than the legs allow (a foot lands at most this far ahead of its hip): faster, the beat quickens
    Amax = 10.5 * GK * 2.4 * (o ? o.sz || 1 : 1),
    f = Math.max(gs.f, (v * st) / (2 * Amax)),
    synced = !o || f <= gs.f * 1.02,
    mk = o ? clamp(v / (14 * GK), 0, 1) : clamp(v / (0.18 * top), 0, 1),
    SZ = o ? o.sz || 1 : 1,
    hr = [-Math.sin(hy), Math.cos(hy)],
    rest = sd => [p.x + hr[0] * sd * sp, p.y + hr[1] * sd * sp];
  let g = p._sf;
  if (!g || Math.hypot(g.cx - p.x, g.cy - p.y) > 70 * GK) {
    // a first frame, or it was carried off (a dash, a respawn): the feet set under it
    g = p._sf = { ph: 0, idle: -1, it: 0, cx: p.x, cy: p.y, feet: null };
    g.feet = [1, -1].map(sd => {
      const R = rest(sd);
      return { x: R[0], y: R[1], z: 0, lx: R[0], ly: R[1], yaw: hy + sd * 0.1, pitch: 0, st: true };
    });
  }
  g.cx = p.x;
  g.cy = p.y;
  if (mk > 0.04) {
    if (o && o.ph !== undefined && synced && Math.abs(o.ph - g.ph) < 0.6) g.ph = o.ph;
    else g.ph += dt * f; // (the beat set by the speed, and the step's length by the beat: never stretched)
  } else if ((g.ph * 2) % 1 > 0.2) g.ph += dt * 1.6; // the step under way finished: then both feet are down
  const A = (v * st) / (2 * f), // a foot lands this far ahead of its hip
    // the recorded walk and run (motion.js), blended by the speed in leg lengths a second: the swing's path, the heel
    // and the toes, the hips; their lift kept to the length of our step
    wJ = o ? runK : clamp((v / Hl - 1.1) / 1.9, 0, 1),
    MW = wJ < 1 ? [MOTION.walk, 1 - wJ] : null,
    MJ = wJ > 0 ? [MOTION.jog, wJ] : null,
    moAt = (ph, j) =>
      (MW ? moRow(MW[0], moPh(ph, st, MW[0].st), j) * MW[1] : 0) +
      (MJ ? moRow(MJ[0], moPh(ph, st, MJ[0].st), j) * MJ[1] : 0),
    // the recorded foot's swing from where it lifts to where it lands, 0..1 (a heel kicked back can take it below 0)
    swingE = ph => {
      let e = 0;
      for (const M of [MW, MJ]) {
        if (!M) continue;
        const m = M[0],
          a0 = moRow(m, m.st, 0),
          a1 = moRow(m, 0, 0),
          a = moRow(m, moPh(ph, st, m.st), 0);
        e += clamp((a - a0) / (a1 - a0 || 1), 0, 1) * M[1]; // (its heel kicked back up behind, not the foot left trailing)
      }
      return e;
    },
    hsc = clamp(
      A /
        Hl /
        (0.5 * (MW ? MOTION.walk.S * MOTION.walk.st * MW[1] : 0) +
          0.5 * (MJ ? MOTION.jog.S * MOTION.jog.st * MJ[1] : 0) || 1),
      0.55,
      1
    ),
    dx = v > 1 ? vx / v : 0,
    dy = v > 1 ? vy / v : 0,
    lift = (2.0 + 2.4 * runK) * GK * 2.4 * (o ? o.lift : 1) * SZ,
    reach = 17 * GK * 2.4 * SZ; // past this from its hip a foot is dragged rather than the leg pulled off
  let bob = 0,
    sway = 0;
  g.feet.forEach((F, i) => {
    const sd = i ? -1 : 1,
      ph = (g.ph + i * 0.5) % 1,
      R = rest(sd),
      walking = mk > 0.04 || (g.ph * 2) % 1 > 0.2;
    if (!walking) return;
    const inSt = ph < st;
    if (inSt && !F.st) {
      F.st = true;
      F.yaw = hy + sd * 0.1;
    }
    if (!inSt && F.st) {
      F.st = false;
      F.lx = F.x;
      F.ly = F.y;
    }
    if (inSt) {
      const u = ph / st,
        c = Math.sin(Math.PI * u);
      F.z = Math.max(0, moAt(ph, 2)) * Hl * hsc * mk; // the heel rising as it rolls on to its toes
      F.pitch = mk * clamp(moAt(ph, 3) * 0.85, -0.5, 1); // heel first, then the roll forward to the toes
      void c;
    } else {
      const u = (ph - st) / (1 - st),
        left = ((1 - u) * (1 - st)) / f, // seconds before it lands
        ee = swingE(ph); // as the recorded foot swings through
      const Af = A * (o && o.short ? o.short[i] : 1);
      let tx = R[0] + vx * left + dx * Af,
        ty = R[1] + vy * left + dy * Af;
      // never across the other foot
      const lat = (tx - p.x) * hr[0] + (ty - p.y) * hr[1],
        ok = sd > 0 ? Math.max(lat, sp * 0.65) : Math.min(lat, -sp * 0.65);
      tx += hr[0] * (ok - lat);
      ty += hr[1] * (ok - lat);
      F.x = F.lx + (tx - F.lx) * ee;
      F.y = F.ly + (ty - F.ly) * ee;
      F.z =
        Math.max(0, moAt(ph, 2)) *
        Hl *
        hsc *
        Math.max(mk, 0.4) *
        (o && o.short ? 0.25 + 0.75 * o.short[i] : 1) *
        (o ? o.lift : 1); // as high as the recorded foot
      F.yaw += angDiff(F.yaw, hy + sd * 0.1) * Math.min(1, dt * 14);
      F.pitch = mk * clamp(moAt(ph, 3) * 0.85, -0.5, 1);
    }
  });
  if (!(mk > 0.04 || (g.ph * 2) % 1 > 0.2)) {
    // standing: a foot left behind, or twisted under a turn, stepped back under the hip
    if (g.idle < 0)
      for (let i = 0; i < 2; i++) {
        const F = g.feet[i],
          R = rest(i ? -1 : 1);
        if (Math.hypot(F.x - R[0], F.y - R[1]) > 3.2 * GK * 2.4 * SZ || Math.abs(angDiff(F.yaw, hy)) > 0.75) {
          g.idle = i;
          g.it = 0;
          F.lx = F.x;
          F.ly = F.y;
          break;
        }
      }
    if (g.idle >= 0) {
      const i = g.idle,
        F = g.feet[i],
        sd = i ? -1 : 1,
        R = rest(sd);
      g.it = Math.min(1, g.it + dt / 0.26);
      const e = g.it * g.it * (3 - 2 * g.it);
      F.x = F.lx + (R[0] - F.lx) * e;
      F.y = F.ly + (R[1] - F.ly) * e;
      F.z = Math.sin(Math.PI * g.it) * 2.2 * GK * 2.4;
      F.yaw += angDiff(F.yaw, hy + sd * 0.1) * Math.min(1, dt * 12);
      F.pitch = 0.25 * Math.sin(Math.PI * g.it);
      F.st = true;
      sway -= sd * 0.35 * Math.sin(Math.PI * g.it); // the weight on the other foot
      if (g.it >= 1) g.idle = -1;
    } else
      for (const F of g.feet) {
        F.z = 0;
        F.pitch = 0;
      }
  }
  // a planted foot the body has run away from (a shove, a hit) is dragged rather than the leg torn off
  for (let i = 0; i < 2; i++) {
    const F = g.feet[i],
      R = rest(i ? -1 : 1),
      ddx = F.x - R[0],
      ddy = F.y - R[1],
      dd = Math.hypot(ddx, ddy);
    if (dd > reach) {
      F.x = R[0] + (ddx / dd) * reach;
      F.y = R[1] + (ddy / dd) * reach;
    }
  }
  // the hips and chest as the recording has them, a stride along (as the right foot's)
  const walking = mk > 0.04 || (g.ph * 2) % 1 > 0.2,
    phR = g.ph % 1,
    pk = walking ? Math.max(mk, 0.3) : 0;
  bob += moAt(phR, 10) * 28 * pk * hsc; // (in the model's units: a leg's 28 of them)
  sway += moAt(phR, 9) * 28 * pk;
  const prot = [moAt(phR, 11), moAt(phR, 12), moAt(phR, 13)].map(x => x * pk),
    crot = [moAt(phR, 14), moAt(phR, 15), moAt(phR, 16)].map(x => x * pk);
  void lift;
  return {
    prot,
    crot,
    feet: g.feet,
    runK,
    mk,
    bob: bob - (0.3 + 0.9 * runK) * mk, // a little lower, the faster it goes
    sway,
    twist: 0.1 * mk * (0.4 + runK) * Math.sin(2 * Math.PI * g.ph),
  };
}
function poseHero(p, D, o) {
  poolReset();
  p._kits = null;
  const MM = FIG.models.hero;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    t = GS.time,
    id = p.id || 0,
    bs = MM.scale * FIGK,
    k = [bs, bs],
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]),
    aim = p.npc ? (p.aim ?? p.bodyA) : p.bodyA,
    gm = gunModel(heldGun(p)),
    H = HOLD[gm] || HOLD.rifle,
    kick = clamp((p.recoil || 0) / 8, 0, 1), // the gun's kick, back into the shoulder
    rl = clamp(p.rk || 0, 0, 1), // reloading: the gun comes down and in, the free hand to the magazine
    sw = p.swap > 0 ? Math.sin(Math.min(1, p.swap / 0.3) * Math.PI) : 0, // swapping guns: the gun lowered
    shv = p.shoveT > 0 ? Math.sin(Math.PI * clamp(1 - p.shoveT / 0.25, 0, 1)) : 0, // the shove: the gun driven out butt-first
    breathe = Math.sin(t * 2.2 + id) * 0.25,
    dt = clamp(t - (p._hipT ?? t), 0, 0.1);
  p._hipT = t;
  // the hips face the aim, turned a little toward the way you're going (or, backing off, away from it); standing, they
  // follow the aim once it has turned well past them. The feet do the rest (stepFeet)
  const vx = p.vx || 0,
    vy = p.vy || 0,
    spd = Math.hypot(vx, vy),
    top = 260 * GK,
    mA = spd > 4 ? Math.atan2(vy, vx) : (p.moveA ?? aim),
    rel = angDiff(aim, mA),
    back = Math.abs(rel) > 1.95,
    moving = spd > 0.12 * top;
  if (p._hipA === undefined) p._hipA = aim;
  {
    const off = angDiff(p._hipA, aim),
      want = moving
        ? aim + clamp(back ? angDiff(aim, mA + Math.PI) : rel, -1.05, 1.05) * 0.9
        : Math.abs(off) > 0.45
          ? aim
          : p._hipA;
    p._hipA += angDiff(p._hipA, want) * Math.min(1, dt * (moving ? 9 : 6));
  }
  // leaning: forward into speed and into a hard start, back as it stops, over into a turn
  {
    const ax = (vx - (p._pvx ?? vx)) / Math.max(dt, 1e-3),
      ay = (vy - (p._pvy ?? vy)) / Math.max(dt, 1e-3);
    p._pvx = vx;
    p._pvy = vy;
    const kk = Math.min(1, dt * 8);
    p._ax = lerp(p._ax || 0, ax, kk);
    p._ay = lerp(p._ay || 0, ay, kk);
  }
  const hy0 = p._hipA,
    G0 = stepFeet(p, dt, hy0, 4.4 * k[0], top, r[8][2] * k[1]),
    hy = hy0 + G0.twist, // the pelvis swings round with the leg going through
    blade = (H.blade + shv * 0.1) * (1 - rl * 0.4), // side-on behind a long gun, square behind a pistol
    tw = clamp(angDiff(hy, aim + blade), -1.3, 1.3),
    hr = [-Math.sin(hy0), Math.cos(hy0), 0],
    fwd = [Math.cos(hy0), Math.sin(hy0), 0],
    aF = (p._ax * fwd[0] + p._ay * fwd[1]) / top,
    aR = (p._ax * hr[0] + p._ay * hr[1]) / top,
    leanF = clamp(0.04 + 0.14 * G0.runK * G0.mk + aF * 0.025, -0.12, 0.3),
    leanR = clamp(aR * 0.02, -0.12, 0.12);
  // hips over the legs, the trunk twisting up to the aim, leaning; a shove's lunge
  const Rp = mm(Rz(hy), mm(rotV(G0.prot), mm(Rxb(leanR * 0.5), Ryb(leanF * 0.4)))),
    Jp = [p.x + hr[0] * G0.sway * k[0], p.y + hr[1] * G0.sway * k[0], (r[0][2] + G0.bob - shv * 0.6) * k[1]],
    Rs = mm(
      Rp,
      mm(Rz(tw * 0.45), mm(rotV(G0.crot.map(x => x * 0.3)), mm(Rxb(leanR * 0.5), Ryb(0.04 + leanF * 0.6 + shv * 0.12))))
    ), // the recorded chest's counter-swing, held in by the gun
    Rc = mm(Rs, mm(Rz(tw * 0.55), Ryb(0.04 + breathe * 0.01 - kick * 0.06 + shv * 0.1 - leanF * 0.25))),
    Js = add(Jp, mv(Rp, sc3(sub(r[1], r[0]), k))),
    Jc = add(Js, mv(Rs, sc3(sub(r[2], r[1]), k)));
  D3(0, Rp, Jp);
  D3(1, Rs, Js);
  D3(2, Rc, Jc);
  // the legs reach down to where the feet are
  for (const [i, sd] of [
    [0, 1],
    [1, -1],
  ]) {
    const ti = sd > 0 ? 8 : 11,
      F = G0.feet[i],
      hip = add(Jp, mv(Rp, sc3(sub(r[ti], r[0]), k))),
      foot = [F.x, F.y, r[ti + 2][2] * k[1] + F.z + Math.max(0, F.pitch) * 3.0 * k[1]],
      kf = [Math.cos(F.yaw), Math.sin(F.yaw), 0];
    const [, ank] = limb(D, o, ti, ti + 1, Rp, hip, foot, add(kf, [hr[0] * sd * 0.12, hr[1] * sd * 0.12, 0]), k);
    D3(ti + 2, mm(Rz(F.yaw), Ryb(F.pitch)), ank);
  }
  heroArms(p, D, o, {
    aim,
    k,
    r,
    D3,
    H,
    gm,
    kick,
    rl,
    sw,
    shv,
    t,
    id,
    Jc,
    Rc,
    shR: add(Jc, mv(Rc, sc3(sub(r[4], r[2]), k))), // the right shoulder
    shL: add(Jc, mv(Rc, sc3(sub(r[6], r[2]), k))),
    Jh: add(Jc, mv(Rc, sc3(sub(r[3], r[2]), k))),
    headB: 3,
    arms: [4, 5, 6, 7],
    hands: null,
  });
}
// the arms and the gun on whichever skeleton (C: the pose so far, and its bones' numbers)
// the guns loaded a shell at a time (each shell its own reload)
const PER_SHELL = { shotgun: 1, lever: 1 };
// the guns loaded by hand, and the round seen between his fingers (tools/mesh/guns.mjs)
const ROUND = {
  shotgun: 'shell_shotgun',
  lever: 'shell_lever',
  hunter: 'shell_lever',
  launcher: 'shell_launcher',
};
// the guns whose magazine comes out on a reload, and its middle (gun units: tools/mesh/guns.mjs mag_)
export const MAG_OUT = {
  rifle: [4.6, 0, -1.6],
  smg: [4.4, 0, -1.4],
  auto: [4.3, 0, -1.3],
  lmg: [3, 0.25, -1.45],
  pistol: [-0.36, 0, -1.08],
};
export const MAG_C = Object.fromEntries(
  Object.entries(MAG_OUT).map(([g, c]) => ['mag_' + g, g === 'pistol' ? c.map(v => v / 1.2) : c])
); // (in the mesh's own units: the pistol's is drawn a fifth over)
const BOLT = {
  pistol: [-1.8, 0.4, 1.6, 2.8],
  hunter: [-0.6, 0.9, 1.9, 3],
  rifle: [2.9, 0.6, 1.8, 3.4],
  auto: [3.6, 0.6, 2, 3.4],
  smg: [6.5, -0.8, 2.4, 2.6],
  lmg: [3, 1, 2.6, 4],
};
// the free hand through a reload, at its point u (0..1): a magazine's out, dropped; a fresh one fetched from the
// front of the vest, brought up and seated (0.6, when its sound plays); then, if the gun ran dry, the bolt or slide
// racked (0.84) and the hand back. A shell at a time: to the pouch on the belt, back, and thumbed into the gate
function reloadHand(p, H, G, W, hand, Jc, Rc, k) {
  const u = clamp(1 - p.reload / (p.reloadMax || 1), 0, 1),
    gm = gunModel(heldGun(p)),
    well = hand(H.mag),
    below = hand(add(H.mag, [-0.5, 0.5, -6])), // (a magazine's length below the well)
    pouch = add(Jc, mv(Rc, sc3([3.2, -2.2, -7.5], k))), // (on the vest's front, the free hand's side, low)
    path = (keys, u) => {
      let i = 0;
      while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
      const [u0, a] = keys[i],
        [u1, b] = keys[i + 1],
        x = clamp((u - u0) / Math.max(1e-3, u1 - u0), 0, 1);
      return lerp3(a, b, x * x * (3 - 2 * x));
    };
  if (PER_SHELL[gm]) {
    const gate = hand(add(H.mag, [0, 0.3, -0.8])),
      push = hand(add(H.mag, [1.8, 0.3, -0.6]));
    return path(
      [
        [0, gate],
        [0.4, pouch],
        [0.78, gate],
        [0.9, push],
        [1, gate],
      ],
      u
    );
  }
  const rack = !!(p.rl && p.rl.steps && p.rl.steps.some(s => s[2])),
    // (what it's worked by, and how far back that goes: the slide; the hunting rifle's bolt, its knob by his right hand; or
    // a charging handle, on the receiver's side)
    [bx, by, bz, pull] = BOLT[gm] || BOLT.rifle,
    bolt = hand([bx, by, bz]),
    pulled = hand([bx - pull, by, bz]),
    fore = hand(H.fore);
  // (no magazine to it: a bolt action opened, rounds from the pouch pressed in, and shut; a grenade up into the breech)
  if (gm === 'hunter')
    return path(
      [
        [0, fore],
        [0.1, bolt],
        [0.18, pulled],
        [0.38, pouch],
        [0.55, well],
        [0.64, well],
        [0.74, pulled],
        [0.86, bolt],
        [0.96, fore],
        [1, fore],
      ],
      u
    );
  if (ROUND[gm])
    return path(
      [
        [0, fore],
        [0.36, pouch],
        [0.58, well],
        [0.66, well],
        [0.84, fore],
        [1, fore],
      ],
      u
    );
  return path(
    rack
      ? [
          [0, fore],
          [0.06, well],
          [0.2, below],
          [0.38, pouch],
          [0.52, below],
          [0.6, well],
          [0.72, bolt],
          [0.82, bolt],
          [0.86, pulled],
          [0.94, fore],
          [1, fore],
        ]
      : [
          [0, fore],
          [0.06, well],
          [0.2, below],
          [0.38, pouch],
          [0.52, below],
          [0.6, well],
          [0.66, well],
          [0.82, fore],
          [1, fore],
        ],
    u
  );
}
// pouring a can into the truck (game/journey.js: p.pour, k how far through it): where the can is, how far it's tipped,
// and how far down he's bent. Up off the ground, to his middle; its spout to the filler, tipped further as it empties;
// and down on his other side
// (the moments of it: over to the can (go), it up in his hand (lift) and back with it to the filler (back), tipped (tip), run out
// (run), upright again (up), back over to where it stood (go2) and down (down))
const POUR_T = {
    go: [0, 0.13],
    lift: [0.13, 0.25],
    back: [0.2, 0.32],
    tip: [0.31, 0.43],
    run: [0.43, 0.75],
    up: [0.75, 0.83],
    go2: [0.8, 0.92],
    down: [0.86, 0.98],
  },
  CAN_C = [0, 0, 7.2], // its middle,
  CAN_S = [4.9, 0, 15.6]; // and its spout's mouth, in its own units
// his own gun, put away while his hands are wanted elsewhere (the truck's ladder, its gun, a can of fuel): a pistol in
// the holster on his right thigh, muzzle down; anything longer on his pack, muzzle up (behind the cans there, if he has
// any). As the bone it's on goes (its row in D, at o)
const AWAY = {
  thigh: { b: 14, at: [-1.9, 7.98, 26.9], x: [0.05, 0, -1], z: [1, 0, 0.05] }, // (the holster: tools/mesh/living.mjs)
  // (strapped flat to the pack, upright, one down each side of it: crossed over it they stood off it like a bundle of
  // sticks. Their tops in to the middle, so the magazines lie clear of each other)
  back: { b: 3, at: [-10.1, 4, 31.5], x: [0.03, -0.05, 1], z: [0, -1, 0] },
  back2: { b: 3, at: [-10.1, -4, 31.5], x: [0.03, 0.05, 1], z: [0, 1, 0] },
};
const CANS_BACK = 10.5; // (how much further back they are with fuel cans strapped on under them)
// where gun g goes (i: which way across his back), as the bone it's on goes
function awayAt(p, D, o, g, i = 0) {
  const A = AWAY[isPistol(g) ? 'thigh' : i ? 'back2' : 'back'],
    q = o + A.b * 12,
    go = v => [0, 4, 8].map(i => D[q + i] * v[0] + D[q + i + 1] * v[1] + D[q + i + 2] * v[2]),
    at = go(p.cans > 0 && A.b === 3 ? [A.at[0] - CANS_BACK, A.at[1], A.at[2]] : A.at),
    x = nrm(go(A.x)),
    z0 = go(A.z),
    z = nrm(sub(z0, mul(x, dot(z0, x)))),
    y = cross(z, x);
  return {
    at: [at[0] + D[q + 3], at[1] + D[q + 7], at[2] + D[q + 11]],
    R: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]],
  };
}
// on its way there (or back): from his hands, at G turned R, round his right side, not through him
function toAway(p, D, o, G, R, e) {
  const g = inHands(p),
    S = swU(p) < 1 ? p._sw : null,
    A = awayAt(
      p,
      D,
      o,
      g,
      S ? (g === S.from ? S.si : Math.max(0, S.sj)) : p._sling && p._sling[0] && !p._sling[1] ? 1 : 0
    ),
    f = lyS(0, 1, e),
    // (by way of his right side, down by his hip, the muzzle coming up as it goes round behind him)
    q = o + 3 * 12,
    v = isPistol(g) ? [7, 9, 27] : [3, 17, 24],
    by = v3(
      D[q] * v[0] + D[q + 1] * v[1] + D[q + 2] * v[2] + D[q + 3],
      D[q + 4] * v[0] + D[q + 5] * v[1] + D[q + 6] * v[2] + D[q + 7],
      D[q + 8] * v[0] + D[q + 9] * v[1] + D[q + 10] * v[2] + D[q + 11]
    );
  return {
    at: lerp3(lerp3(G, by, f), lerp3(by, A.at, f), f),
    R: f >= 1 ? A.R : slerpR(R, A.R, f),
  };
}
export const pourU = (P, w) => lyS(POUR_T[w][0], POUR_T[w][1], P.k);
// (down to a can on the ground: to pick it up, and to put it back; or, setting them all down first, to each: P.set)
const pourBend = P =>
  !P
    ? 0
    : P.set
      ? lyS(0.45, 0.85, P.set.e)
      : Math.max(lyS(0.02, 0.12, P.k) * (1 - pourU(P, 'lift')), pourU(P, 'down') * (1 - 0.6 * lyS(0.97, 1, P.k)));
function pourAt(P, hold, aim, s) {
  if (P.set)
    return { at: v3(P.set.c[0], P.set.c[1], P.set.c[2] + CAN_C[2] * s), yaw: P.a, tilt: 0, low: 1, none: true };
  const over = pourU(P, 'tip') * (1 - pourU(P, 'up')),
    tilt = over * (1.0 + 0.9 * pourU(P, 'run')),
    lift = P.k < 0.5 ? pourU(P, 'lift') : 1 - pourU(P, 'down'),
    yaw = P.a + P.turn * (1 - lift) + angDiff(P.a, aim) * lift,
    sp = mul(mv(pickTurn(yaw, yaw + Math.PI / 2, tilt), sub(CAN_S, CAN_C)), s),
    held = lerp3([P.slot[0], P.slot[1], CAN_C[2] * s], hold, lift);
  return { at: lerp3(held, sub(P.f, sp), over), yaw, tilt, low: 1 - lift };
}
// (where a hand under a gun's fore-end has it, from HOLD's fore)
const FORE = [0.6, 0, 0.7];
function heroArms(p, D, o, C) {
  const { aim, k, r, D3, H, gm, kick, rl, shv, t, id, Jc, Rc, shR, shL, tuck = 0 } = C,
    sl = lyS(0, 1, p._slg || 0); // (how far his own gun's put away)
  void r;
  // running with nothing to shoot at, the muzzle drops off the target a little (up again as he fires), and the gun
  // rides his stride: rocked by each footfall, less once he's shooting
  const quiet = t - (p.lastShotT ?? -9),
    rdT = (C.run || 0) * (quiet > 0.9 && !(p.reload > 0) && H.style !== 'hip' ? 1 : 0),
    rd = (p._rd = (p._rd || 0) + (rdT - (p._rd || 0)) * Math.min(1, (C.dt || 0) * (rdT > 0 ? 5 : 26))),
    jog = (C.run || 0) * (quiet > 0.3 ? 1 : 0.35),
    beat = C.beat || 0,
    sw = Math.max(C.sw, rd * 0.24),
    TH = p.pour ? null : throwU(p, t),
    // a full throw: he's right-handed, so the gun goes over to his left and the right arm throws; back in the shoulder
    // as the hand comes home
    gw = TH && !p.throwLite ? lyS(0, 0.1, TH.s) * (1 - lyS(THROW.down - 0.02, TH.dur - 0.05, TH.s)) : 0;
  // the gun, held as that kind is: a long gun's stock in the shoulder, the cheek down on it; a submachine gun tucked
  // in tight; the machine gun at the hip under the arm; a pistol out in both hands at arm's length
  const af = [Math.cos(aim), Math.sin(aim), 0],
    ar = [-Math.sin(aim), Math.cos(aim), 0],
    up = [0, 0, 1],
    low = rl * 0.5 + sw * 0.9, // the muzzle down: reloading, swapping
    // where in the reload (its sounds' beats: the magazine out, the fresh one seated at 0.6, the bolt racked at 0.84);
    // the gun jolted up as the magazine's seated, back as the bolt's let go
    RU = p.reload > 0 ? clamp(1 - p.reload / (p.reloadMax || 1), 0, 1) : -1,
    seat =
      RU >= 0 && !PER_SHELL[gm]
        ? Math.exp(-(((RU - 0.6) / 0.035) ** 2)) - 0.5 * Math.exp(-(((RU - 0.86) / 0.03) ** 2))
        : 0,
    TK =
      tuck > 0
        ? (() => {
            // (across his chest, muzzle up by his left shoulder, its top away from him)
            const x = nrm(mv(Rc, [0.18, -0.72, 0.67])),
              zc = nrm(mv(Rc, [1, 0.1, 0.1])),
              z = nrm(sub(zc, mul(x, dot(zc, x)))),
              y = cross(z, x);
            return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
          })()
        : null,
    Rg0 = mm(
      Rz(aim + rl * 0.25 + jog * 0.03 * Math.cos(beat)),
      mm(
        Ryb(low - kick * 0.12 - shv * 0.2 - seat * 0.09 + jog * 0.035 * Math.sin(2 * beat)),
        Rxb(rl * 0.55 + jog * 0.07 * Math.sin(beat))
      )
    ),
    // (in his left hand: held by the fore-end out by his left hip, the muzzle up and across a little)
    Rg1 = gw > 0 ? slerpR(Rg0, mm(Rz(aim - 0.3), Ryb(H.style === 'pistol' ? 0.5 : -0.22)), gw) : Rg0,
    W = (v, s = 1) => sc3(mv(Rg, v), [k[0] * s, k[1] * s]); // a point of the gun, in the street
  let Rg = TK ? slerpR(Rg1, TK, tuck) : Rg1,
    G;
  if (H.style === 'pistol') {
    // a two-handed stance, pressed out but not locked: the elbows bent a little and out, the gun on the body's
    // middle line at chin height, the body turned a touch side-on behind it (blade); a straight-armed reach read
    // from above as two stiff poles
    const reach = (12.5 - kick * 2.0 - rl * 4.5 - sw * 4 + shv * 3) * k[0],
      mid = add(Jc, mv(Rc, sc3([1.5, 0.6, 0], k)));
    G = [mid[0] + af[0] * reach, mid[1] + af[1] * reach, shR[2] - (0.9 + rl * 4 + sw * 5) * k[1]];
  } else {
    // the stock's butt in the pocket inside the shoulder (lower, under the arm, for the machine gun); pulled in and
    // down to reload; driven out on a shove
    const pocket =
      H.style === 'hip'
        ? add(shR, add(mv(Rc, sc3([-1.0, -0.6, -8.5], k)), mul(af, 1.5 * k[0])))
        : H.style === 'compact'
          ? add(shR, mv(Rc, sc3([1.6, -2.4, -2.4], k)))
          : add(shR, mv(Rc, sc3([1.2, -1.8, 0.6], k))); // up at the cheek: the sights at the eye
    const P = add(pocket, add(mul(af, (shv * 5 - kick * 1.4 - rl * 2) * k[0]), mul(up, -(rl * 2.5 + sw * 3) * k[1])));
    G = sub(P, W(H.butt));
  }
  p._gunL = gw > 0.5; // (inertia.js: which hand it goes with)
  if (gw > 0) {
    // (that arm out ahead of him as he winds up, for his balance; pulled in to his ribs as he throws)
    const f = 15 - 6 * lyS(THROW.cock, THROW.out, TH.s),
      at = v3(shL[0] + (af[0] * f - ar[0] * 1.5) * k[0], shL[1] + (af[1] * f - ar[1] * 1.5) * k[0], shL[2] - 11 * k[1]);
    G = lerp3(G, sub(at, W(H.fore)), gw);
  }
  if (TK) G = lerp3(G, add(Jc, mv(Rc, sc3([6.2, 3.4, -5.5], k))), tuck);
  p._grip = [G[0], G[1], G[2]]; // copies: the pools are handed out afresh when the gun itself is posed
  p._gunR = Rg.slice();
  {
    // what he has on his back goes with his chest
    const j = [Jc[0], Jc[1], Jc[2]],
      Rb = Array.from(Rc),
      kb = [k[0], k[1]];
    p._back = {
      R: Rb,
      can: (i, n) => {
        const v = add(j, mv(Rb, sc3([-14.5, (i - (n - 1) / 2) * 5.6, -1.5], kb)));
        return [v[0], v[1], v[2] - CAN_C[2] * FIGK]; // (its foot)
      },
    };
  }
  {
    const m = add(G, W(TIP[gm] || TIP.rifle));
    p._mz = [m[0], m[1], m[2]]; // the muzzle, for the shots (player-weapons.js)
    p._mzT = t;
  }
  // the other hand: on the fore-end (sliding back with a shotgun's pump), reloading, or thrown
  const pump = H.pump && p.pumpT > 0 && p.pumpT < 0.24 ? Math.sin((1 - p.pumpT / 0.24) * Math.PI) : 0,
    pisH = H.style === 'pistol',
    foreP = [H.fore[0] - pump * 3.2, H.fore[1], H.fore[2]],
    hand = v => add(G, W(add(v, pisH ? [0.1, 0.3, -0.9] : FORE))),
    H2 =
      rl > 0.02 && RU >= 0
        ? lerp3(hand(foreP), reloadHand(p, H, G, W, hand, Jc, Rc, k), Math.min(1, rl * 1.4))
        : hand(foreP);
  // the head: to the aim; down on the stock behind a long gun
  const cheek = (H.style === 'shoulder' ? 1 : H.style === 'compact' ? 0.5 : 0) * (1 - gw) * (1 - sl),
    Rh = mm(
      Rz(aim),
      mm(Rxb(cheek * (0.16 + (H.cheek ? 0.06 : 0)) * (1 - rl)), Ryb(0.06 + cheek * 0.1 - kick * 0.05 + rl * 0.42))
    ),
    Jh = C.Jh;
  D3(C.headB, tuck > 0 && C.Rh0 ? slerpR(Rh, C.Rh0, Math.min(1, tuck * 1.3)) : Rh, Jh);
  // a throw: the right arm cocked back by the ear; from there it speeds up, over the top, till it lets go out ahead of
  // his face (THROW_AT); what's left of the swing runs out down across him, and the hand comes back to the grip. (A lite
  // one, flicked out underhand with the free hand while he fires, has no wind-up)
  let HL = H2,
    HR = null;
  if (TH) {
    const ta = p.throwA ?? aim,
      tc = Math.cos(ta),
      ts = Math.sin(ta),
      sh = p.throwLite ? shL : shR,
      // (f along the throw, r out to his right, u up; from the shoulder that throws)
      from = (f, r, u) => v3(sh[0] + (tc * f - ts * r) * k[0], sh[1] + (ts * f + tc * r) * k[0], sh[2] + u * k[1]),
      s = TH.s,
      bez = (a, b, c, e) => add(add(mul(a, (1 - e) ** 2), mul(b, 2 * e * (1 - e))), mul(c, e * e));
    if (p.throwLite) {
      const bk = from(-13, 0, 2.5),
        out = from(34, 0, 0.5);
      if (s < 0.03) HL = lerp3(H2, bk, lyS(0, 0.03, s));
      else if (s < 0.11) HL = lerp3(bk, out, Math.sin(((s - 0.03) / 0.08) * (Math.PI / 2)));
      else HL = lerp3(out, H2, lyS(0.11, TH.dur, s));
    } else {
      const grip = add(G, W([1.0, 0.45, -0.9])),
        bk = from(-11, 7, 7),
        lay = from(-13, 8, 6), // (laid back a touch further as the body starts through ahead of it)
        top = from(4, 5, 18),
        out = from(25, 0, 6), // at full stretch
        thr = from(14, -6, -11);
      // (drawn back wide of his ribs: straight there, the hand went by the shoulder itself, the arm folded up and the
      // elbow flicked round)
      if (s < THROW.cock) HR = bez(grip, from(-2, 15, -10), bk, lyS(0, THROW.cock, s));
      else {
        // (quickest as it lets go, and slowing from there, so what's thrown is away ahead of the hand; the reach runs on
        // into the swing down across him without a stop, and that into the way back)
        const u = lyS(THROW.cock, THROW.out, s);
        HR = lerp3(
          lerp3(bez(lerp3(bk, lay, Math.min(1, u * 5)), top, out, u), thr, lyS(THROW.out - 0.06, THROW.down, s)),
          grip,
          lyS(THROW.down - 0.05, TH.dur, s)
        );
      }
    }
  }
  // what each hand is on, and so how it lies on it and closes (hands.js): the right the gun's grip, the left its
  // fore-end, or over the right on a pistol
  const pis = H.style === 'pistol',
    gunDir = v => mv(Rg, v),
    G0 = add(G, W(pis ? [-0.6, 0, -1.0] : [-0.3, 0, -0.9])),
    gripAs = R => ({ k: 'gun', b: mv(R, [0.25, 0, 1]), a: mv(R, [1, 0, -0.25]), wa: pis ? 0.8 : 0.5 });
  let onR = gripAs(Rg),
    onL = pis
      ? { k: 'over', b: gunDir([0.3, 0, 1]), a: gunDir([1, 0.3, -0.3]), wa: 0.8 }
      : { k: 'fore', b: gunDir([1, 0, 0]), a: gunDir([0, 1, 0.5]), wa: 0.45 };
  if (TH) {
    // (what's thrown held in it, and the hand open as it lets go; the same way round to the arm as it hangs)
    const s = TH.s,
      th = { k: s < THROW_AT ? 'bar' : 'open', b: add(mul(af, 0.4), [0, 0, 1]), a: mul(af, 0.2), wa: 1, quick: 1 };
    if (HR && s < THROW.down) onR = th;
    if (p.throwLite && s < 0.2) onL = th;
  } else if (rl > 0.3 && RU >= 0 && RU < 0.94) {
    // (closed on what it has hold of: a magazine, a round between finger and thumb, the bolt; open on its way to one)
    const one = PER_SHELL[gm],
      mag = MAG_OUT[gm] && ((RU >= 0.05 && RU < 0.2) || (RU >= 0.36 && RU < 0.62)),
      round = ROUND[gm] && (one ? RU >= 0.36 : RU >= 0.34 && RU < 0.62),
      bolt =
        gm === 'hunter'
          ? (RU >= 0.06 && RU < 0.2) || (RU >= 0.68 && RU < 0.88)
          : !one && RU >= 0.7 && RU < 0.87 && p.rl && p.rl.steps && p.rl.steps.some(s => s[2]);
    onL = mag
      ? { k: 'bar', b: gunDir([0.25, 0, 1]), a: gunDir([0.3, 1, 0]), wa: 0.5 }
      : bolt
        ? { k: 'work', b: gunDir([-1, 0, 0]), a: gunDir([0, 1, -0.5]), wa: 0.4 } // (over the top of it, down on to the bolt)
        : { ...onL, k: round ? 'work' : 'easy' };
  }
  const Hth = HR || HL;
  p.__thZ = Hth[2];
  p.__th = [Hth[0], Hth[1]]; // the hand that throws, or the free one (what's thrown is in it: draw-player.js thrownAt)
  // the magazine, on a reload (its beats as reloadHand's path): the hand on it at the well, drawing it out and down;
  // let go below the gun (the empty falls: game/state.js); none while the hand goes to the pouch; the fresh one in
  // the hand from the pouch, up and into the well, seated
  {
    const M = p._magAt || (p._magAt = [0, 0, 0]),
      W0 = p._magW || (p._magW = [0, 0, 0]);
    let off = 0;
    if (RU >= 0 && rl > 0.02 && !PER_SHELL[gm] && MAG_OUT[gm]) {
      if (RU >= 0.2 && RU < 0.38) off = -1;
      else if ((RU >= 0.06 && RU < 0.2) || (RU >= 0.38 && RU < 0.6)) off = 1;
    }
    // (a round, from the pouch till it's in: by how far his fingers are from the grip)
    const rd = RU >= 0.4 && rl > 0.02 && ROUND[gm] && RU < (PER_SHELL[gm] ? 0.88 : 0.6) && !TH;
    if (off < 0 || !MAG_OUT[gm]) {
      p._magAt = off < 0 ? null : M;
      for (let i = 0; i < 3; i++) M[i] = rd ? HL[i] - G[i] : 0;
    } else {
      const wh = hand(H.mag);
      M[0] = off ? HL[0] - wh[0] : 0;
      M[1] = off ? HL[1] - wh[1] : 0;
      M[2] = off ? HL[2] - wh[2] : 0;
      p._magAt = M;
      const c = add(G, W(MAG_OUT[gm]));
      W0[0] = c[0] + M[0];
      W0[1] = c[1] + M[1];
      W0[2] = c[2] + M[2]; // (where it is in the street: where the empty drops from)
    }
  }
  let GH = G0;
  // changing guns: his right hand takes the one to its place and brings the other from its own (a long one only as far as
  // his hip: it swings on round to his back on its sling), and his left waits by his chest for it
  const swE = sl > 0 ? 0 : swAway(p);
  if (swE > 0) {
    const u = swU(p),
      hip = add(Jc, mv(Rc, sc3([-1.5, 8.5, -15], k))),
      hold = add(Jc, mv(Rc, sc3([9, -3.5, -9], k))),
      of = (at, R, g, e) => {
        const h = add(at, mv(R, sc3(isPistol(g) ? [-0.6, 0, -1.0] : [-0.3, 0, -0.9], k)));
        return isPistol(g) ? h : lerp3(h, hip, lyS(0.3, 0.85, e));
      };
    if (u < SWAP.off || u >= SWAP.on) {
      const A = toAway(p, D, o, G, Rg, swE),
        g = inHands(p);
      GH = of(A.at, A.R, g, swE);
      onR = isPistol(g) || swE < 0.6 ? gripAs(A.R) : { ...onR, k: 'open' };
    } else {
      const S = p._sw,
        a = awayAt(p, D, o, S.from, S.si),
        b = awayAt(p, D, o, S.to, Math.max(0, S.sj));
      GH = lerp3(of(a.at, a.R, S.from, 1), of(b.at, b.R, S.to, 1), lyS(SWAP.off, SWAP.on, u));
      onR = { ...onR, k: 'open' };
    }
    HL = lerp3(HL, hold, lyS(0.05, 0.7, swE));
    if (swE > 0.2) onL = { k: 'open', b: [0, 0, 1], a: af, wa: 1 };
  }
  // his gun put away: the right hand sees it there, the left lets go of it, and both hang as they were recorded
  if (sl > 0 && C.free) {
    const A = toAway(p, D, o, G, Rg, p._slg);
    GH = lerp3(add(A.at, mv(A.R, sc3([-0.3, 0, -0.9], k))), C.free[1], lyS(0.55, 1, p._slg));
    HL = lerp3(HL, C.free[0], lyS(0, 0.45, p._slg));
    onR = p._slg < 0.7 ? gripAs(A.R) : C.loose[1];
    if (p._slg > 0.2) onL = C.loose[0];
  }
  if (C.give) {
    // (his free hand held out to them, and theirs in it)
    HL = lerp3(HL, C.give.at, lyS(0, 1, C.give.hand));
    if (C.give.hand > 0.25) onL = { k: C.give.hand > 0.85 ? 'bar' : 'open', b: [0, 0, 1], a: af, wa: 1 };
  }
  // on the truck's ladder: each hand to its rung, or flat on the roof (ladder.js)
  if (C.lad) {
    HL = lerp3(HL, C.lad.hands[0], C.lad.handK[0]);
    GH = lerp3(GH, C.lad.hands[1], C.lad.handK[1]);
    if (C.lad.handK[0] > 0.3) onL = C.lad.on[0];
    if (C.lad.handK[1] > 0.3) onR = C.lad.on[1];
  }
  // pouring fuel (game/journey.js): the right hand round the can's handle, the left under its foot to tip it. The
  // hands go to it, and back, in a quarter of a second
  p._can = p._spout = null;
  const hold = p.pour && (!p.pour.set || (p.pour.set.e > 0.3 && p.pour.set.e < 0.92)),
    pw = (p._pw = clamp((p._pw || 0) + (hold ? 1 : -1) * (C.dt || 0) * 5, 0, 1));
  if (p.pour && FIG.models.jerry) {
    const s = FIGK,
      A = pourAt(p.pour, add(Jc, add(mul(af, 11.5 * k[0]), v3(0, 0, -15 * k[1]))), aim, s),
      Rk = pickTurn(A.yaw, A.yaw + Math.PI / 2, A.tilt), // (its top, and the spout on it, tipped forward and down)
      at = v => add(A.at, mul(mv(Rk, sub(v, CAN_C)), s)),
      hr = at([-1.2, 0, 15.7]),
      hl = lerp3(at([1.2, 0, 0]), C.free ? C.free[0] : HL, A.low);
    if (!A.none && p.pour.k > 0.13 && p.pour.k < 0.98)
      p._can = { R: Array.from(Rk), c: [A.at[0], A.at[1], A.at[2]], s };
    p._pH = [
      [hr[0], hr[1], hr[2]],
      [hl[0], hl[1], hl[2]],
    ];
    p._pO = [
      { k: 'bar', b: Array.from(mv(Rk, [1, 0, 0])), a: Array.from(mv(Rk, [0, 0, -1])), wa: 0.5 },
      A.low > 0.5 && C.loose
        ? C.loose[0]
        : { k: 'flat', b: Array.from(mv(Rk, [1, 0, 0])), a: Array.from(mv(Rk, [0, 1, 0])), wa: 0.4 },
    ];
    const sp = at(CAN_S);
    p._spout = [sp[0], sp[1], sp[2]];
  }
  if (pw > 0 && p._pH) {
    GH = lerp3(GH, p._pH[0], pw);
    HL = lerp3(HL, p._pH[1], pw);
    if (pw > 0.4) [onR, onL] = p._pO;
  }
  if (p.hmg) {
    // at the Guard's heavy gun (game/guardpost.js), or the one on the truck, up there with him (game/truckgun.js): a hand round each of its two grips, shaken by it; laying a belt in,
    // the left goes to the can and up over the feed, then hauls the handle back on the right
    const K = p.hmg,
      w = lyS(0, 1, K.k),
      GR = Rz(K.a),
      on = (x, y, z) =>
        add(v3(K.x - Math.cos(K.a) * K.kick * 1.6, K.y - Math.sin(K.a) * K.kick * 1.6, 23), mv(GR, v3(x, y, z))),
      u = K.load > 0 ? 1 - K.load / 2.3 : -1,
      R0 = on(-15, 2.3, 2.4),
      L0 = on(-15, -2.3, 2.4),
      way = (from, pts) => {
        let at = from;
        for (const [a, b, q] of pts) at = lerp3(at, q, lyS(a, b, u));
        return at;
      };
    let r1 = R0,
      l1 = L0;
    if (u >= 0) {
      l1 = way(L0, [[0.02, 0.14, on(-4, -1, 6.6)], [0.18, 0.26, on(-6, -1, 10)], [0.3, 0.42, on(1.5, 5, 3.4)], [0.5, 0.6, on(1.5, 2, 4.4)], [0.64, 0.7, on(-4, -1, 7)], [0.86, 0.97, L0]]); // prettier-ignore
      r1 = way(R0, [
        [0.68, 0.76, on(-3.6, 3, 3)],
        [0.78, 0.84, on(-9.5, 3.4, 3)],
        [0.88, 0.98, R0],
      ]);
    }
    GH = lerp3(GH, r1, w);
    HL = lerp3(HL, l1, w);
    if (K.z) p._mz = Array.from(on(30.6, 0, 2.4)); // (its muzzle, for its shots: journey.js)
    if (w > 0.3) {
      const f = mv(GR, [1, 0, 0]);
      onR = { k: 'bar', b: [0, 0, 1], a: f, wa: 0.5 };
      onL =
        u > 0.02 && u < 0.92
          ? { k: 'work', b: mv(GR, [0, 1, 0.2]), a: mv(GR, [1, 0, -0.5]), wa: 0.5 }
          : { k: 'bar', b: [0, 0, 1], a: f, wa: 0.5 };
    }
  }
  if (!p.npc && GS.hose && GS.hose.k > 0 && p === GS.P) {
    // the fire hose (game/hose.js): its grip in the right hand at his hip, the left round the pipe ahead of it; running,
    // it shoves back at him and shakes
    const H = GS.hose,
      w = lyS(0, 1, H.k),
      on = H.run > 0 ? 1 : 0,
      jt = on * 0.5 * Math.sin(GS.time * 71),
      GR = Rz(aim),
      c0 = add(Jc, mv(GR, v3((10.5 - on * 0.8) * k[0], 3.4 * k[0], -10.5 * k[1] + jt))),
      at = (x, y, z) => add(c0, mv(GR, v3(x, y, z)));
    p._noz = [...at(-7, 0, 0)];
    p._nozT = [...at(10.4, 0, 0)];
    p._nozC = [c0[0], c0[1], c0[2]];
    p._nozR = Array.from(GR);
    GH = lerp3(GH, at(-2.1, 0, -3.7), w);
    HL = lerp3(HL, at(3.6, -0.4, 0.2), w);
    if (w > 0.3) {
      const f = mv(GR, [1, 0, 0]);
      onR = { k: 'bar', b: [0, 0, 1], a: f, wa: 0.5 };
      onL = { k: 'fore', b: f, a: mv(GR, [0, 0.7, -0.7]), wa: 0.3 };
    }
  }
  if (HR) GH = HR;
  // and so where each wrist goes
  const [uR, fR, uL, fL] = C.arms,
    hs = p._hands || (p._hands = [{}, {}]),
    wristOf = (S, on, at, sh, side) => {
      if (!C.hands) return at;
      const c = Math.cos(aim),
        n = Math.sin(aim),
        f = S.f ? [S.f[0] * c - S.f[1] * n, S.f[0] * n + S.f[1] * c, S.f[2]] : nrm(sub(at, sh)); // (the way that forearm went)
      return handOn(S, { ...on, at }, side, f, aim, C.dt || 0, k[0]);
    },
    tR = wristOf(hs[0], onR, GH, shR, 1),
    tL = wristOf(hs[1], onL, HL, shL, -1),
    // (where his left wrist, the muzzle, and a magazine in that hand are, as the gun has them: holdFore)
    ofGun = v => Array.from(mTv(Rg, v)),
    LV = (p._lhv = {
      w: ofGun(sub(tL, G)),
      m: ofGun(sub(p._mz, G)),
      mag: p._magAt && (p._magAt[0] || p._magAt[1] || p._magAt[2]) ? ofGun(p._magAt) : null,
      on: !p._gunL && !(swE > 0) && !(TH && p.throwLite) && !C.give && !(sl > 0) && !C.lad && !(pw > 0),
    }),
    far = C.hands ? WRIST : 1;
  LV.t = t;
  // (going over, the elbows keep to his own sides, whichever way up he is)
  // (and on the ladder, or with his arms hanging, they point down and back, and out a little)
  const lk = side => (C.lad ? C.lad.handK[side] : 0),
    own = (w, b, side) => {
      if (tuck > 0) w = lerp3(w, mv(Rc, b), tuck);
      if (sl > 0 && !p.pour) {
        const out = side ? 1 : -1;
        w = lerp3(w, add(mul(ar, 0.25 * out), add(mul(af, -0.9), [0, 0, -0.5])), sl);
        w = lerp3(w, add(mul(ar, 0.22 * out), add(mul(af, -0.5), [0, 0, -0.9])), lk(side));
      }
      return w;
    };
  const [RfR, wR] = limb(
    D,
    o,
    uR,
    fR,
    Rc,
    shR,
    tR,
    own(
      lerp3(
        add(mul(ar, pis ? 0.75 : 0.55), [0, 0, pis ? -0.8 : H.style === 'hip' ? -0.8 : -0.6]),
        add(mul(ar, 0.9), add(mul(af, -0.35), [0, 0, -0.1])), // (throwing: the elbow up and out, level with the shoulder, once the hand's back past it: out where the hand was, it flipped over)
        gw * (TH ? lyS(0.06, THROW.cock, TH.s) : 1)
      ),
      [-0.2, 0.6, -0.8],
      1
    ),
    k,
    null,
    far
  ); // out a little and down: seen from above a flared elbow reads as an arm hanging
  const [RfL, wL] = limb(
    D,
    o,
    uL,
    fL,
    Rc,
    shL,
    tL,
    own(add(mul(ar, pis ? -0.85 : -0.5), [0, 0, pis ? -0.7 : -1]), [-0.2, -0.6, -0.8], 0), // (under the gun and out a little: straight under it, from above the arm read as a pole)
    k,
    null,
    far
  );
  // (what's in his left hand, a magazine or a round, stays in it where the arm can't reach all the way)
  if (p._magAt && (p._magAt[0] || p._magAt[1] || p._magAt[2])) {
    for (let i = 0; i < 3; i++) p._magAt[i] += wL[i] - tL[i];
    if (LV.mag) LV.mag = ofGun(p._magAt);
  }
  if (C.hands) {
    // (the forearm's own bone ends on past the wrist, in the palm)
    for (const [S, b, R, w] of [
      [hs[0], 0, RfR, wR],
      [hs[1], 1, RfL, wL],
    ]) {
      const h = C.hands[b],
        u = mv(R, sc3(sub(REST[h], REST[h - 1]), k)),
        l = nrm(u),
        c = Math.cos(aim),
        n = Math.sin(aim);
      D3(h, R, add(w, mul(u, 1 - WRIST)));
      S.f = [l[0] * c + l[1] * n, -l[0] * n + l[1] * c, l[2]];
      S.t = t;
    }
  }
  heroLooks(p, D, o, id);
}
// a jump in his arms being eased out (inertia.js), the gun goes with his right hand and his left arm eased on its own: the
// hand came off the fore-end and hung in the air beside it. It's kept to where it should be on the gun (from where it
// was on it when the jump began), the arm reaching to it from the way it's eased; and the muzzle and a magazine in that
// hand go with the gun
function holdFore(p, D, o, MM) {
  const V = p._lhv,
    E = p._in,
    H = p._lhs || (p._lhs = { at: V.w, off: null, t0: 0, w: 0 }),
    G = p._grip,
    Rg = p._gunR;
  if (!E || !E.cur || !E.off) {
    H.at = V.w;
    H.w = V.on ? 1 : 0;
    return;
  }
  poolReset();
  const r = MM.rest,
    f = E.f,
    k = [Math.hypot(D[o], D[o + 4], D[o + 8]), Math.hypot(D[o + 2], D[o + 6], D[o + 10])];
  if (H.t0 !== E.t0) {
    H.t0 = E.t0;
    H.off = [0, 1, 2].map(i => H.at[i] - V.w[i]);
  }
  H.w = clamp(H.w + (V.on ? 1 : -1) * E.dt * 8, 0, 1);
  const lv = [0, 1, 2].map(i => V.w[i] + H.off[i] * f),
    m = add(G, mv(Rg, V.m));
  H.at = lv;
  if (p._mz) {
    p._mz[0] = m[0];
    p._mz[1] = m[1];
    p._mz[2] = m[2];
  }
  if (V.mag && p._magAt) {
    const g = mv(Rg, [0, 1, 2].map(i => V.mag[i] + H.off[i] * f)); // prettier-ignore
    for (let i = 0; i < 3; i++) p._magAt[i] = g[i];
  }
  if (!(H.w > 0)) return;
  REST = r;
  MODEL_END = MM.ends;
  const go = (b, v) => {
      const q = o + b * 12;
      return v3(
        D[q] * v[0] + D[q + 1] * v[1] + D[q + 2] * v[2] + D[q + 3],
        D[q + 4] * v[0] + D[q + 5] * v[1] + D[q + 6] * v[2] + D[q + 7],
        D[q + 8] * v[0] + D[q + 9] * v[1] + D[q + 10] * v[2] + D[q + 11]
      );
    },
    turn = b => {
      const q = o + b * 12,
        R = m9();
      for (let i = 0; i < 3; i++) {
        R[i * 3] = D[q + i * 4] / k[0];
        R[i * 3 + 1] = D[q + i * 4 + 1] / k[0];
        R[i * 3 + 2] = D[q + i * 4 + 2] / k[1];
      }
      return R;
    },
    sh = go(11, r[11]),
    el = go(12, r[12]),
    wr = go(12, lerp3(r[12], MM.ends[12], WRIST)),
    tg = lerp3(wr, add(G, mv(Rg, lv)), H.w * H.w * (3 - 2 * H.w)),
    [Rf, w] = limb(D, o, 11, 12, null, sh, tg, sub(el, mul(add(sh, tg), 0.5)), k, [turn(11), turn(12)], WRIST);
  bone(D, o, 13, mul3(Rf, k), add(w, mul(mv(Rf, sc3(sub(r[13], r[12]), k)), 1 - WRIST)), r[13]);
}
// (climbing the truck, he's drawn in the one depth with it, his hands on its roof and his legs behind its back: draw-props.js)
export const onTruck = p =>
  !!(GS.truck && p === GS.P && (p.ride === 'truck' || (GS.truck.climb && !p.ride && (p._lad || p._climbZ > 0))));
// (and so are the dead hanging off its sides, on the ride)
const eyeY = p => ((p.cling && GS.truck) || onTruck(p) ? GS.truck.y : p.y);
// the hero's (or a survivor's) looks, after its bones in its row
function heroLooks(p, D, o, id) {
  const q = o + NB * 12,
    L = (p.hv && CO_LOOK[p.hv]) || p.wear || HERO_LOOK[p.npc ? 1 + (id % (HERO_LOOK.length - 1)) : 0],
    fl = p.hitT > 0 ? 0.12 : 0;
  D.set([p.x, eyeY(p) + 40, GS.gA ?? 1, fl], q);
  D.set(
    [...L.sk.map(x => x * 0.86), L.hd === 'long' || (L.kits && L.kits.some(q => q === 'long' || q === 'bun')) ? 1 : 0],
    q + 4
  );
  D.set([...L.sh, L.sl], q + 8);
  D.set([...L.pa, 1.1], q + 12);
  D.set([...L.ha, 0], q + 16);
  D.set([1, 1, 1, L.pat], q + 20);
  D.set([0, L.hat || 0, 0, 0.25], q + 24);
  p._kits = L.kits || (L.kits = [L.hd]);
  D.set([0, 0, 0, 0], q + 28);
}
// what one of your people has on, as plain numbers: kept with them when they turn (actors/turned.js)
export const wearOf = p => (p.hv && CO_LOOK[p.hv]) || p.wear || HERO_LOOK[1 + ((p.id || 0) % (HERO_LOOK.length - 1))];
// which way a reaching leg's knee goes: where the recording has it, and a little forward, as knees bend (a leg held
// near straight, as a lame one is, has its knee almost on the line from hip to foot, and the reach could flip it
// from one side to the other frame to frame)
const kneeTo = (knee, mid, yaw, Hl) => add(sub(knee, mid), [Math.cos(yaw) * 0.1 * Hl, Math.sin(yaw) * 0.1 * Hl, 0]);
// a foot let go of (or its hold eased): what it was held off the recording by (rx, ry) settles out as a stiff
// spring does, from rest, so it doesn't set off at a jump; mostly gone in a sixth of a second
// (a foot's own state, whole from the start: one first posed with no time gone by had blanks for legs that frame)
const footAt = () => ({ on: false, x: 0, y: 0, px: 0, py: 0, pw: 0, rx: 0, ry: 0, vx: 0, vy: 0 });
function settle(L, dt) {
  const w = 26;
  for (let left = dt; left > 1e-4; ) {
    const h = Math.min(left, 1 / 120);
    left -= h;
    L.vx += (-w * w * L.rx - 2 * w * L.vx) * h;
    L.vy += (-w * w * L.ry - 2 * w * L.vy) * h;
    L.rx += L.vx * h;
    L.ry += L.vy * h;
  }
}
// ---------- recorded motion, every bone (motion.js's FK), on the hero's fuller skeleton (tools/mesh/fk22.mjs) ----------
// a quaternion (x, y, z, w) as a turn
const q9 = q => {
  const [x, y, z, w] = q,
    R = m9();
  R[0] = 1 - 2 * (y * y + z * z);
  R[1] = 2 * (x * y - z * w);
  R[2] = 2 * (x * z + y * w);
  R[3] = 2 * (x * y + z * w);
  R[4] = 1 - 2 * (x * x + z * z);
  R[5] = 2 * (y * z - x * w);
  R[6] = 2 * (x * z - y * w);
  R[7] = 2 * (y * z + x * w);
  R[8] = 1 - 2 * (x * x + y * y);
  return R;
};
const FKQ = new Float32Array(22 * 4),
  FKR = new Float32Array(3);
// add a clip's moment (t seconds in; a loop wraps) into a blend (Q, and Rt its hips' place; FKQ and FKR unless
// given), w its share: every bone's turn and the hips' place
function fkAdd(c, t, w, loop, Q = FKQ, Rt = FKR) {
  if (w <= 0) return;
  const n = c.frames.length,
    x = (loop ? (((t / c.dur) % 1) + 1) % 1 : clamp(t / c.dur, 0, 0.9999)) * n,
    i = Math.floor(x),
    f = x - i,
    i2 = loop ? (i + 1) % n : Math.min(i + 1, n - 1),
    A = c.frames[i % n],
    B = c.frames[i2];
  for (let o4 = 0; o4 < 88; o4 += 4) {
    const a0 = A[o4],
      a1 = A[o4 + 1],
      a2 = A[o4 + 2],
      a3 = A[o4 + 3],
      sB = a0 * B[o4] + a1 * B[o4 + 1] + a2 * B[o4 + 2] + a3 * B[o4 + 3] < 0 ? -f : f,
      g = 1 - f,
      q0 = a0 * g + B[o4] * sB,
      q1 = a1 * g + B[o4 + 1] * sB,
      q2 = a2 * g + B[o4 + 2] * sB,
      q3 = a3 * g + B[o4 + 3] * sB,
      sw = q0 * Q[o4] + q1 * Q[o4 + 1] + q2 * Q[o4 + 2] + q3 * Q[o4 + 3] < 0 ? -w : w;
    Q[o4] += q0 * sw;
    Q[o4 + 1] += q1 * sw;
    Q[o4 + 2] += q2 * sw;
    Q[o4 + 3] += q3 * sw;
  }
  const ra = c.root[i % n],
    rb = c.root[i2];
  for (let j = 0; j < 3; j++) Rt[j] += (ra[j] * (1 - f) + rb[j] * f) * w;
}
// a looped recording's time at a stride's phase (its right foot landing at each whole one; over its strides in turn)
const fkT = (c, fph) => (((((fph + (c.ph0 || 0)) / (c.ns || 1)) % 1) + 1) % 1) * c.dur;
const FK2 = new Float32Array(22 * 4),
  FKR2 = new Float32Array(3);
const fkNorm = Q => {
  for (let o4 = 0; o4 < 88; o4 += 4) {
    const l =
      1 / (Math.sqrt(Q[o4] * Q[o4] + Q[o4 + 1] * Q[o4 + 1] + Q[o4 + 2] * Q[o4 + 2] + Q[o4 + 3] * Q[o4 + 3]) || 1);
    Q[o4] *= l;
    Q[o4 + 1] *= l;
    Q[o4 + 2] *= l;
    Q[o4 + 3] *= l;
  }
};
// one clip's moment alone, into Q (and its hips' place into Rt)
function fkSnap(Q, Rt, c, t, loop) {
  Q.fill(0);
  Rt.fill(0);
  fkAdd(c, t, 1, loop, Q, Rt);
  fkNorm(Q);
}
// bone b of Q moved toward Q2's by w
function fkMix(Q, Q2, b, w) {
  const o4 = b * 4;
  let d = 0;
  for (let j = 0; j < 4; j++) d += Q[o4 + j] * Q2[o4 + j];
  const s2 = d < 0 ? -1 : 1;
  for (let j = 0; j < 4; j++) Q[o4 + j] += (Q2[o4 + j] * s2 - Q[o4 + j]) * w;
  const l = 1 / (Math.sqrt(Q[o4] * Q[o4] + Q[o4 + 1] * Q[o4 + 1] + Q[o4 + 2] * Q[o4 + 2] + Q[o4 + 3] * Q[o4 + 3]) || 1);
  for (let j = 0; j < 4; j++) Q[o4 + j] *= l;
}
// (the same, by whichever way round the two have it: the far way too, at an even pace, as mixing them can't)
function fkTurn(Q, Q2, b, w) {
  const o4 = b * 4;
  let d = 0;
  for (let j = 0; j < 4; j++) d += Q[o4 + j] * Q2[o4 + j];
  const th = Math.acos(clamp(d, -1, 1)),
    s = Math.sin(th);
  if (d > 0.9 || s < 1e-3) return fkMix(Q, Q2, b, w);
  const a = Math.sin((1 - w) * th) / s,
    c = Math.sin(w * th) / s;
  for (let j = 0; j < 4; j++) Q[o4 + j] = Q[o4 + j] * a + Q2[o4 + j] * c;
}
// each bone's turn from our rest to the recording's T-pose (the shortest one: both stand facing forward)
function fkAlign(MM) {
  if (MM.fkA) return MM.fkA;
  MM.fkA = FK.dir.map((d, b) => {
    const r = sub(MM.ends[b], MM.rest[b]),
      // (the living's boots: flat as they're made is flat on the street as recorded. Turned to lie along the
      // recording's bones instead, he stood on his toes, his heels off the ground and his boots bent up at the front)
      R = MM === FIG.models.hero && (b === 16 || b === 17 || b === 20 || b === 21) ? I3() : rotTo(r, d);
    return Array.from(R);
  });
  return MM.fkA;
}
// the kick's length (its recording played a little quicker than it was done), and its turn off the aim (the recording
// kicks a little across its own front)
export const KICK = { dur: 0.65, yaw: 0 };
// a throw, from the hand off the gun to the hand back on it; what's thrown leaves the hand THROW_AT seconds in
// (THROW_AT is draw-player.js's: what's thrown is in his hand till then)
// its beats, in seconds: the arm back, (let go), at full stretch, run out across him
const THROW = { cock: 0.13, out: 0.29, down: 0.41 };
const throwU = (p, t) => {
  const s = t - (p.throwT ?? -9),
    dur = p.throwLite ? 0.36 : 0.62;
  // (his hands were at a reload since it began: not taken up halfway, when that's done)
  if (p.reload > 0) p._ldT = t;
  return s >= 0 && s < dur && !(p._ldT >= p.throwT) ? { s, dur } : null;
};
// the roll's length, and the recording's moment at u through it: down into it from a crouch with his weight going forward
// (begun in the middle of the dive he was upright one frame and upside down two later), over, and up onto his feet
const ROLL_T = 0.56,
  ROLL_KEYS = [
    [0, 0.08],
    [0.1, 0.24],
    [0.26, 0.55],
    [0.6, 0.98],
    [1, 1.5],
  ],
  rollAt = u => {
    let i = 0;
    while (i < ROLL_KEYS.length - 2 && u > ROLL_KEYS[i + 1][0]) i++;
    const [u0, a] = ROLL_KEYS[i],
      [u1, b] = ROLL_KEYS[i + 1];
    return a + ((b - a) * (u - u0)) / (u1 - u0);
  };
// what of him meets the ground as he goes over: the pack's corners and its bedroll, his helmet, knees and seat (each: the
// bone it rides, and where from its joint, in the model's units)
const ROLL_ON = [
  [3, -9.2, 3.6, -3.4],
  [3, -9.2, -3.6, -3.4],
  [3, -8.8, 3.6, 6.2],
  [3, -8.8, -3.6, 6.2],
  [3, -8.0, 0, 9.5],
  [5, -4.0, 0, 5.4],
  [5, 0, 0, 9.0],
  [5, 3.6, 0, 4.5],
  [0, -4.6, 0, -2.0],
  [15, 2.6, 0, 0],
  [19, 2.6, 0, 0],
  [16, 0, 0, -2.6],
  [20, 0, 0, -2.6],
  [17, 2, 0, -1],
  [21, 2, 0, -1],
];
// (and the guns slung across the pack, where they cross)
const ROLL_SLUNG = [...ROLL_ON, [3, -12.6, 0, -2], [3, -12.6, 0, 4]];
function poseHeroFK(p, D, o) {
  poolReset();
  p._kits = null;
  if (p === GS.P && p.owned) slings(p);
  const MM = FIG.models.hero;
  p.__MM = MM;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    t = GS.time,
    id = p.id || 0,
    bs = MM.scale * FIGK,
    k = [bs, bs],
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]),
    gap = t - (p._hipT ?? t),
    dt = clamp(gap, 0, 0.1),
    aid = helping(p, dt), // (down beside one of your people, getting them up)
    aim = (p.npc ? (p.aim ?? p.bodyA) : p.bodyA) + (aid ? aid.turn : 0),
    gm = gunModel(heldGun(p)),
    H = HOLD[gm] || HOLD.rifle,
    kick = clamp((p.recoil || 0) / 8, 0, 1),
    rl = clamp(p.rk || 0, 0, 1),
    // one of yours with nothing to shoot at carries the gun low and ready, not up at the sky (the swap's lowering, half
    // way), and brings it up as soon as there's something
    lr = (p._lr = lerp(
      p._lr || 0,
      p.npc && !p.tgt && GS.time - (p.lastShotT ?? -9) > 2 ? 0.55 : 0,
      Math.min(1, dt * 6)
    )),
    sw = Math.max(lr, aid ? 0.7 * aid.free : 0),
    shv = 0, // (the shove is a kick: the hands stay on the gun)
    A = fkAlign(MM),
    par = MM.par,
    Hl = r[14][2] * k[1]; // a leg's length: the hips' height
  p._hipT = t;
  // where it's going against where it aims (+ to its right), and the recordings for it. Walking: forward the walk;
  // backward or to a side, a walk backward or sideways (CMU's: motion-cmu.js), blended by the direction, each turned
  // so that its going is the hero's and its body faces the aim. Running, no one shuffles sideways at a run: the legs
  // run the way it's going and the trunk twists back to the aim, as far as a trunk can; further round than that, it
  // backpedals
  // how he moves: yours, as the game drives you; one of your people, as they actually go (they're steered by a
  // velocity of their own, and nudged, jostled, boarded)
  if (p.npc) {
    const lx = p._lgX ?? p.x,
      ly = p._lgY ?? p.y,
      mx = dt > 0 ? (p.x - lx) / dt : 0,
      my = dt > 0 ? (p.y - ly) / dt : 0,
      ok = dt > 0 && Math.hypot(mx, my) < 600,
      g = Math.min(1, dt * 14);
    p._lgX = p.x;
    p._lgY = p.y;
    if (ok) {
      p._mvx = (p._mvx ?? 0) + (mx - (p._mvx ?? 0)) * g;
      p._mvy = (p._mvy ?? 0) + (my - (p._mvy ?? 0)) * g;
    }
  }
  // (riding the truck, its speed is yours but your feet are planted on its bed; in a boss's entrance everything holds
  // still: either way you stand, not walk on the spot)
  const held = !p.npc && (p.ride === 'truck' || GS.state === 'cine'),
    vx = held ? 0 : p.npc ? (p._mvx ?? 0) : p._climbV ? p._climbV[0] : p.vx || 0,
    vy = held ? 0 : p.npc ? (p._mvy ?? 0) : p._climbV ? p._climbV[1] : p.vy || 0, // (walking round to the truck's ladder: journey.js)
    spd = Math.hypot(vx, vy),
    sL = spd / Hl, // leg lengths a second
    mA = spd > 4 ? Math.atan2(vy, vx) : aim,
    lad = p._lad ? ladIn(p._lad) : null, // (up the truck's ladder)
    LK = lad ? lad.k : 0,
    // his own gun put away, or on its way there or back. Between one can of fuel and the next it stays there
    // (nor while both hands are at something: someone hurt, a car gone through, or standing by the dead)
    job = p.npc ? lyS(0.08, 0.5, Math.max(p.kneel || 0, (p.lean || 0) * 1.4, p.bow || 0)) : 0,
    slg = (p._slg = (() => {
      const S = p._slg || 0,
        climb = !p.npc && (p._lad || p._climbZ > 0 || p.ride === 'truck' || (p.hmg && p.hmg.on) || p.hose);
      if (climb || p.pour || (job > 0.2 && !p.tgt)) p._slT = t;
      const quick = p.tgt || t - (p.lastShotT ?? -9) < 0.3, // (wanted now)
        want = climb || p.pour || (job > 0.2 && !p.tgt) || (S > 0 && !quick && t - (p._slT ?? -9) < 0.7 && t >= p._slT);
      return clamp(S + ((want ? 1 : -1) * dt) / (quick ? 0.25 : 0.42), 0, 1);
    })()),
    // (his chest side-on behind the gun: square again with it away, and from one gun's way to the next's not at a jump)
    // (and behind a mounted gun he's square to it, leaning into it, both arms bent alike: side-on and upright, the far one
    // was pulled out straight)
    hmgK = p.hmg ? lyS(0, 1, p.hmg.k) : 0,
    blade0 = lerp(H.blade * (1 - lyS(0, 1, slg)), -0.3, hmgK),
    bladeE = (p._bl = (p._bl ?? blade0) + (blade0 - (p._bl ?? blade0)) * Math.min(1, dt * 12)),
    blade = (bladeE + shv * 0.1) * (1 - rl * 0.4),
    C = FK.clips,
    X = FKC,
    wM0 = clamp((sL - 0.08) / 0.35, 0, 1),
    // how much it's going, and how much running: eased, up in a tenth of a second or so, down over a quarter (a
    // runner can't stop his legs in a frame: the stride carries on to the next foot down and he settles from there)
    started = wM0 > 0 && !((p._wm ?? 0) > 0.05),
    wMove = (p._wm = (p._wm ?? wM0) + (wM0 - (p._wm ?? wM0)) * Math.min(1, dt * (wM0 > (p._wm ?? 0) ? 12 : 11))),
    wJ0 = clamp((sL - 1.2) / 2.0, 0, 1),
    wJ = (p._wj = (p._wj ?? wJ0) + (wJ0 - (p._wj ?? wJ0)) * Math.min(1, dt * (wM0 > 0 ? 10 : 9))),
    shortK = 1 - 0.3 * wJ, // running, the recorded athlete's stride is long: a shorter arc, at a quicker beat
    WALKS = [C.walk, X.sideM, X.back, X.side],
    // each walk's going: forward, right, back, left, round the circle
    G = WALKS.map((c, d) => (d ? (c.go < 0 ? c.go + 2 * Math.PI : c.go) : 0)),
    rel = spd > 4 ? angDiff(aim, mA) : 0,
    rr = rel < 0 ? rel + 2 * Math.PI : rel,
    dw = p._dw || (p._dw = [1, 0, 0, 0]),
    // running: how far into the backpedal (from 95° off the aim to 145°); its going, on the side it's turning
    bkW = clamp((Math.abs(rel) - 1.65) / 0.88, 0, 1),
    goBP = rel >= 0 ? X.bpedal.go : X.bpedal.go - 2 * Math.PI;
  {
    // the two directions it's between, and how far
    const W = [0, 0, 0, 0];
    for (let d = 0; d < 4; d++) {
      const a = G[d],
        b = d < 3 ? G[d + 1] : 2 * Math.PI;
      if (rr >= a && rr <= b) {
        const u = (rr - a) / Math.max(1e-3, b - a);
        W[d] = 1 - u;
        W[(d + 1) % 4] += u;
        break;
      }
    }
    p._dwT = W; // (the directions as wanted: what the legs face by)
    // (its legs change over in a moment, not in a frame)
    let sm = 0;
    for (let d = 0; d < 4; d++) sm += dw[d] += (W[d] - dw[d]) * Math.min(1, dt * 10);
    for (let d = 0; d < 4; d++) dw[d] /= sm || 1;
    p._bk = (p._bk ?? 0) + (bkW * bkW * (3 - 2 * bkW) - (p._bk ?? 0)) * Math.min(1, dt * 10);
  }
  const bk = p._bk;
  if (p._legA === undefined) p._legA = aim;
  {
    // moving, the body turned off its going by the blend's own going: walking, it faces the aim (once the blend has
    // caught up); running, the legs face the way it runs, or backpedalling, the aim again. Standing, the legs turn
    // after the trunk once it's twisted too far
    // (by the directions as wanted, as the backpedal below: eased, setting off back from a run, the legs would turn
    // to face the way he goes, and back again)
    const dT = p._dwT || dw;
    let gW = 0;
    for (let d = 0; d < 4; d++) gW += dT[d] * (G[d] + 2 * Math.PI * Math.round((rr - G[d]) / (2 * Math.PI)));
    gW -= 2 * Math.PI * Math.round(gW / (2 * Math.PI) - rel / (2 * Math.PI));
    // (the backpedal as it's wanted, not as eased in: the legs' own turn is eased, and reversing, a legs' going
    // eased from the run's would set them turning round to face the way he now goes, and back)
    const bkT = bkW * bkW * (3 - 2 * bkW),
      gB = gW * (1 - wJ) + bkT * goBP * wJ,
      // (on the ground, they lie the way they fell; getting up, they come round to where they're looking once their feet
      // are under them)
      lieK = p._deadT === undefined ? 1 : p.npc && !(p.down > 0) && !p.gone && p._sit ? lyS(1.05, 1.4, p._sit.g) : 0,
      want =
        lieK < 1
          ? aim
          : sL > 0.25
            ? mA - gB
            : Math.abs(angDiff(p._legA, aim + blade)) > (aid ? 0.35 : 1.1)
              ? aim
              : p._legA;
    // (no faster than a body pivots on its feet: reversing a run sideways, the legs turn half round)
    p._legA +=
      lieK *
      clamp(angDiff(p._legA, lad ? lad.a : want) * Math.min(1, dt * (lad || sL > 0.25 ? 10 : 5)), -9 * dt, 9 * dt);
  }
  // (how far his trunk's round from his legs. Aiming behind him, from over the one shoulder to over the other, it goes
  // round by way of his front: it was across in a frame, and his hips a third of the way with it)
  const yaw = p._legA,
    twT = clamp(angDiff(yaw, aim + blade), -1.75, 1.75),
    tw = (p._tw = (p._tw ?? twT) + clamp(twT - (p._tw ?? twT), -30 * dt, 30 * dt)),
    twH = (p._twH = (p._twH ?? tw) + clamp(tw - (p._twH ?? tw), -9 * dt, 9 * dt)); // (his hips, no quicker than his feet pivot)
  // each recording's weight, how much of its swing (a recording slower or faster than he goes brought to his pace,
  // half by a longer or shorter step and half by a quicker or slower one), and so the ground a stride covers
  let cyc = 0,
    aB = 0,
    stK = 0;
  const use = [];
  // (running, CMU's run, at about his pace: the library's athletic jog bounds and floats, and read as a skip)
  for (const [c, w] of [...WALKS.map((c, d) => [c, dw[d] * (1 - wJ)]), [X.run, (1 - bk) * wJ], [X.bpedal, bk * wJ]]) {
    if (w < 1e-3) continue;
    const own = c === C.walk || c === C.jog,
      // (creeping, short steps, not long ones in slow motion: a foot hung in the air for a third of a second as he
      // settled in beside something)
      pace = clamp(Math.sqrt(sL / c.v), 0.3, 1.5),
      a = own ? Math.min(1, pace) * shortK : pace;
    cyc += w * ((c.v * c.dur) / (c.ns || 1)) * a;
    aB += w * a;
    stK += w * (c === C.walk ? MOTION.walk.st : c === C.jog ? MOTION.jog.st : c.st);
    use.push([c, w]);
  }
  // setting off, it pushes off: the stride taken up where a foot leaves the ground. Stopping, the stride ends there and
  // the feet step in under him, the one in the air first (it ran on to the next foot down, and he hung there on his
  // toes, both feet behind him)
  if (started) p._fph = Math.floor(p._fph || 0) + 0.5;
  const rate = cyc > 0.01 && sL > 0.25 ? sL / cyc : 0;
  if (rate > 0) {
    p._fph = (p._fph || 0) + dt * rate;
  } else p._fph ??= 0; // (never yet moved)
  const still = !(rate > 0);
  const ph = ((p._fph % 1) + 1) % 1,
    wJog = wJ * wMove * (1 - bk);
  FKQ.fill(0);
  FKR.fill(0);
  fkAdd(C.idle, t, 1 - wMove, true);
  for (const [c, w] of use) fkAdd(c, fkT(c, p._fph), w * wMove, true);
  fkNorm(FKQ);
  // the legs' arc: their turns drawn toward standing (shorter), or on past the recording's (longer)
  if (Math.abs(1 - aB) > 0.01 && wMove > 0) {
    fkSnap(FK2, FKR2, C.idle, t, true);
    for (let b = 14; b < 22; b++) fkMix(FKQ, FK2, b, 1 - aB);
  }
  // a gun up is carried steady: the recorded runner's trunk and shoulders swing with free arms, and a man holding a
  // rifle at his shoulder keeps them still over the hips (the hips and legs move as recorded). Each bone of the trunk
  // held toward standing, more the higher it is
  if (wMove > 0) {
    fkSnap(FK2, FKR2, C.idle, t, true);
    // how still, by how it's held: a rifle or shotgun in the shoulder stillest (a little of the run left in it); a
    // submachine gun tucked in, nearly; a pistol out in both hands lets the shoulders work more; the machine gun's
    // weight at the hip sways the trunk most
    const STEADY = [0, 0.4, 0.65, 0.85, 0.85, 0, 0.9, 0, 0, 0, 0.9],
      sk = { shoulder: 1, compact: 0.9, pistol: 0.72, hip: 0.62 }[H.style] ?? 1;
    for (let b = 1; b <= 10; b++) if (STEADY[b]) fkMix(FKQ, FK2, b, STEADY[b] * sk * wMove);
  }
  // down on his knees at something, or watching a street from them: his legs as the recording of a man kneeling at work
  // has them (his trunk too, a part of it, when he's at work)
  // (down to a can of fuel on the ground, and up with it)
  const pb = (p._pb = lerp(p._pb || 0, pourBend(p.pour), Math.min(1, dt * 14)));
  const aidK = aid ? aid.k * (1 - wMove) : 0,
    knW = clamp(Math.max(p.kneel || 0, p.low || 0, aidK, 0.6 * pb), 0, 1) * (1 - wMove),
    work = Math.max(p.kneel || 0, aidK * aid?.free || 0); // (bent to it; or only down on a knee, the gun up)
  if (knW > 0.01) {
    fkSnap(FK2, FKR2, C.kneel, 1.4 + 0.5 * Math.sin(t * 0.7 + (p.id || 0)), false);
    for (const b of [0, 14, 15, 16, 17, 18, 19, 20, 21]) fkMix(FKQ, FK2, b, knW);
    for (let j = 0; j < 3; j++) FKR[j] += (FKR2[j] - FKR[j]) * knW;
    if (work > 0.01) for (let b = 1; b <= 5; b++) fkMix(FKQ, FK2, b, 0.6 * work);
  }
  // the dodge roll: the recording's roll, through in half a second, the way it was thrown; then back on its feet and
  // round to the aim. The same roll whichever way: thrown back the way he faces, he turns with it and rolls forward
  // too (a backward somersault started by sitting back, so the throw's burst of speed went by before the roll began:
  // a slide, then a roll; the forward roll is the throw)
  if (p.dashT > 0 && !(t - (p._rollT0 ?? -9) < (p._rollD || ROLL_T) + 0.05)) {
    const da = p.dashA ?? yaw;
    p._rollT0 = t;
    p._rollB = false;
    p._rollA = da;
    p._rollD = ROLL_T;
    // thrown back the way he faces (backing off), not a roll: a quick dash back on his feet, still on his aim (the legs
    // step it: stepFeet); the roll is for going forward or to the side
    p._rollX = Math.abs(angDiff(da, aim)) > 2.0;
  }
  const rollU = (t - (p._rollT0 ?? -9)) / (p._rollD || ROLL_T),
    rollK = rollU >= 0 && rollU < 1 && !p._rollX ? lyS(0, 0.17, rollU) * (1 - lyS(0.74, 1, rollU)) : 0;
  const stepB = 0; // (backing off was two quick steps back; it's a roll now, as forward)
  if (rollK > 0 && p._rollB) {
    fkSnap(FK2, FKR2, X.broll, Math.min(rollU, 0.999) * X.broll.dur, false);
    for (let b = 0; b < 22; b++) fkMix(FKQ, FK2, b, rollK);
    for (let j = 0; j < 3; j++) FKR[j] += (FKR2[j] - FKR[j]) * rollK;
  } else if (rollK > 0) {
    fkSnap(FK2, FKR2, C.roll, rollAt(rollU), false);
    for (let b = 0; b < 22; b++) fkMix(FKQ, FK2, b, rollK);
    for (let j = 0; j < 3; j++) FKR[j] += (FKR2[j] - FKR[j]) * rollK;
  }
  // killed (or one of your people, downed): his knees go and he falls back, as recorded, and lies there (the gun still
  // in his hand). One of your people being helped sits up, and is pulled to their feet (sitUp)
  const downed = (p.hp <= 0 && GS.state === 'over' && p === GS.P) || (p.npc && (p.down > 0 || p.gone));
  if (downed && p._deadT === undefined) {
    p._deadT = t;
    p._sit = { w: 0, g: SIT.from, k: 0, moved: false };
  }
  // (back up out of sight, or not one who gets up as recorded: nothing to see of it)
  if (!downed && p._deadT !== undefined && (!p.npc || gap > 0.5 || !p._sit)) p._deadT = undefined;
  const dK = p._deadT !== undefined ? sitUp(p, t, dt, downed) : 0;
  const allK = Math.max(stepB > 0 ? 0 : rollK, dK); // (every bone as recorded: rolling, down, getting up)
  // a throw: the trunk winds up and comes through with it as recorded (the overhand throw's wind-up to its follow-
  // through; the arm keeps its own path, as heroArms throws it), his weight back on it and then in after it
  const TH = allK === 0 ? throwU(p, t) : null;
  let thF = 0,
    thD = 0;
  if (TH) {
    const { s, dur } = TH,
      at = p.throwLite ? 0.1 : THROW_AT;
    // (the recording: a right-handed throw, its chest wound right to 0.24 s in, let go at 0.36 s, the shoulder run on
    // round after it to 0.4. Its beats on ours)
    const ct = p.throwLite
      ? 0.3 + 0.06 * Math.min(1, s / at)
      : s < THROW.cock
        ? 0.08 + 0.16 * lyS(0, THROW.cock, s)
        : s < at
          ? 0.24 + (0.12 * (s - THROW.cock)) / (at - THROW.cock)
          : 0.36 + 0.035 * Math.sin((Math.min(1, (s - at) / 0.12) * Math.PI) / 2);
    fkSnap(FK2, FKR2, C.throw, ct, false);
    const w = lyS(0, 0.12, s) * (1 - lyS(dur * 0.4, dur * 0.85, s)) * (p.throwLite ? 0.2 : 0.8); // (gear lobbed while you fire: the trunk barely turns)
    for (const b of [1, 2, 3, 4, 5]) fkMix(FKQ, FK2, b, w);
    if (!p.throwLite) {
      // (his weight back over his rear foot, then in just ahead of the arm, and up off it again)
      thF = -lyS(0, 0.12, s) * (1 - lyS(0.11, 0.21, s)) + 0.8 * lyS(0.11, 0.23, s) * (1 - lyS(0.27, 0.5, s));
      thD = lyS(0.1, 0.23, s) * (1 - lyS(0.27, 0.5, s));
    }
  }
  // the shove: a front kick off the right foot, as recorded (CMU 86_01: the knee up, the foot driven out at the belly,
  // drawn back and set down), squared up
  // to the aim, the gun held on the target through it (the arms keep to it: heroArms)
  const kU = (t - (p.kickT0 ?? -9)) / KICK.dur,
    kK = kU >= 0 && kU < 1 && allK === 0 ? Math.min(1, kU / 0.1, (1 - kU) / 0.2) : 0;
  if (kK > 0) {
    fkSnap(FK2, FKR2, X.kick, Math.min(kU, 0.999) * X.kick.dur, false);
    for (const b of [0, 14, 15, 16, 17, 18, 19, 20, 21]) fkMix(FKQ, FK2, b, kK);
    for (const b of [1, 2]) fkMix(FKQ, FK2, b, kK * 0.7); // (the trunk back a touch over the support leg, as recorded)
  }
  // (round from the roll's way to his legs' by the side he set out on: turned past half way he'd be brought round the
  // other side, most of a turn in a frame)
  const rollY = (p._rollY = rollK > 0 ? (p._rollY ?? 0) + angDiff(p._rollY ?? 0, angDiff(p._rollA, yaw)) : undefined);
  const yawR =
    rollK > 0
      ? p._rollA + rollY * (1 - rollK)
      : kK > 0
        ? yaw + angDiff(yaw, aim + KICK.yaw) * kK
        : yaw + (lad ? angDiff(yaw, lad.a + lad.yaw) * LK : 0);
  // place the bones: each turned as recorded (and the trunk on round to the aim), its joint where its parent's bone
  // puts it (our lengths, their turns)
  const Ry = Rz(yawR),
    J = [],
    R = [];
  const rk = wJ * wMove, // (running the trunk round, the hips take a good third of it and the waist most of the rest: a man running one way
    // and aiming another, not two halves of two men)
    twistOf = b =>
      (1 - allK) *
      (b === 0 ? 0.36 * rk : b === 1 ? 0.25 + 0.3 * rk : b === 2 ? 0.6 + 0.2 * rk : b >= 3 && b <= 13 ? 1 : 0.1 * rk), // (and the feet turn out toward it a little)
    // leaning into the run (the steadied trunk would stand up straight); and into a change of pace, as a body with
    // weight does: forward setting off, back pulling up, into a turn's side
    acc = (() => {
      const a = p._acc || (p._acc = [0, 0]),
        pv = p._pv || [vx, vy],
        g = dt > 0 ? Math.min(1, dt * 12) : 0;
      if (dt > 0) {
        a[0] += ((vx - pv[0]) / dt - a[0]) * g;
        a[1] += ((vy - pv[1]) / dt - a[1]) * g;
      }
      p._pv = [vx, vy];
      const A = 26 * Hl, // (about the hardest it speeds up or stops)
        n = Math.max(A, Math.hypot(a[0], a[1])),
        s = p._accS || (p._accS = [0, 0]),
        g2 = Math.min(1, dt * 15);
      // (and that felt over a few frames: run into a wall, he's stopped in one, and dropped into his knees in it)
      s[0] += (a[0] / n - s[0]) * g2;
      s[1] += (a[1] / n - s[1]) * g2;
      return [s[0] * Math.cos(yawR) + s[1] * Math.sin(yawR), -s[0] * Math.sin(yawR) + s[1] * Math.cos(yawR)];
    })(),
    // (the recorded run leans of itself; reloading, he hunches in over the gun a little)
    // (the kick: back over the standing leg as the foot goes out, then in after it)
    kickL =
      kK > 0
        ? 0.46 * Math.sin(Math.PI * clamp((kU - 0.12) / 0.5, 0, 1)) -
          0.32 * Math.sin(Math.PI * clamp((kU - 0.55) / 0.45, 0, 1))
        : 0,
    lean =
      (0.2 * wJog +
        0.09 * wMove * bk +
        0.24 * acc[0] -
        kickL +
        0.17 * thF +
        0.07 * clamp(p.rk || 0, 0, 1) +
        0.18 * work +
        0.4 * hmgK +
        0.62 * pb +
        0.5 * (p.lean || 0) +
        0.1 * (p.bow || 0)) *
      (1 - allK) *
      (1 - LK),
    roll = -0.13 * acc[1] * (1 - allK) * (1 - LK), // (into the turn, not out of it)
    // his weight coming over each foot as he runs: the shoulders turn against the hips and dip to the foot that's down
    beat = 2 * Math.PI * ph,
    swT = 0.075 * wMove * Math.cos(beat) * (1 - allK) * (H.style === 'pistol' ? 0.6 : 1),
    swR = 0.05 * wMove * Math.sin(beat) * (1 - allK),
    // each shot jolts the trunk: back, and round off the gun shoulder, on a stiff spring that rebounds a little and
    // settles in a fifth of a second; kicked as hard as the gun kicks (a shotgun rocks him, a pistol barely). The
    // head, aimed on its own, stays on the target, and the gun, carried by the chest, goes back with it
    rc = (() => {
      const S = p._rc || (p._rc = { x: 0, v: 0, shot: p.lastShotT ?? -9 });
      if (p.lastShotT !== undefined && p.lastShotT !== S.shot) {
        S.shot = p.lastShotT;
        if (t - p.lastShotT < 0.1) S.v += clamp((p.recoil || 0) / 8, 0.2, 1.6) * 2.4;
      }
      for (let left = dt; left > 1e-4; ) {
        const h = Math.min(left, 1 / 120),
          w = 21,
          z = 0.45;
        left -= h;
        S.v += (-w * w * S.x - 2 * z * w * S.v) * h;
        S.x += S.v * h;
      }
      return S.x * (1 - allK);
    })(),
    // struck: the trunk knocked over away from whoever hit him (from behind, forward; from a side, over to the other),
    // his weight shoved off his feet after it and his knees giving, and all of it caught again in a third of a second
    bl = (() => {
      const S = p._struck || (p._struck = { x: 0, v: 0, a: 0, T: p.blowT ?? -9 });
      if (p.blowT !== undefined && p.blowT !== S.T) {
        S.T = p.blowT;
        if (t - p.blowT < 0.1) {
          // (struck again from another side while still bent: round to it over a few frames, not in one)
          S.to = p.blowA + Math.PI;
          if (Math.abs(S.x) < 0.1) S.a = S.to;
          S.v += 27 * (p.blowK || 1);
        }
      }
      if (S.to !== undefined) S.a += angDiff(S.a, S.to) * Math.min(1, dt * 25);
      for (let left = dt; left > 1e-4; ) {
        const h = Math.min(left, 1 / 120),
          w = 13,
          z = 0.55;
        left -= h;
        S.v += (-w * w * S.x - 2 * z * w * S.v) * h;
        S.x += S.v * h;
      }
      const x = Math.min(1.5, S.x) * (1 - allK) * (1 - LK),
        a = S.a - yawR;
      return { x, f: Math.cos(a) * x, r: Math.sin(a) * x, dx: Math.cos(S.a) * x, dy: Math.sin(S.a) * x };
    })();
  let sink = 0; // how far his hips are let down (the feet stay on the street: the knees bend)
  for (let b = 0; b < 22; b++) {
    const lf = b === 1 ? 0.4 : b === 2 ? 0.7 : b >= 3 && b <= 13 ? 1 : 0,
      rf = b === 1 ? 0.25 : b === 2 ? 0.55 : b >= 3 && b <= 13 ? 1 : 0, // (the jolt mostly high in the chest)
      Rb = mm(
        mm(
          mm(
            Rz(
              yawR +
                (b === 0 || b > 13 ? twH : tw) * twistOf(b) +
                rc * 0.35 * rf +
                bl.r * 0.3 * rf +
                swT * (b === 0 ? -0.7 : lf)
            ),
            mm(Ryb(lean * lf - rc * rf + bl.f * 0.6 * lf), Rxb((roll + swR - bl.r * 0.55) * lf))
          ),
          q9([FKQ[b * 4], FKQ[b * 4 + 1], FKQ[b * 4 + 2], FKQ[b * 4 + 3]])
        ),
        A[b]
      );
    // (on the ladder his trunk is the climb's, and his arms hang from it as recorded, till they reach for a rung)
    const onLad =
      LK > 0 ? (b > 6 && b < 14 && b !== 10 ? mm(mm(ladTurn(lad, b), Rz(-yawR)), Rb) : ladTurn(lad, b)) : null;
    R[b] = Array.from(LK > 0 ? slerpR(Rb, onLad, LK) : Rb);
    if (b === 0) {
      const rr = mv(Ry, [FKR[0] * Hl, FKR[1] * Hl, 0]);
      // (his knees take the stop: down into it, and up)
      const brake = Math.max(0, -acc[0]) * (1 - allK);
      sink = (0.09 * brake + 0.05 * wJog + 0.07 * thD + 0.09 * Math.max(0, bl.x) + 0.08 * hmgK) * Hl;
      J[0] = [p.x + rr[0], p.y + rr[1], r[0][2] * k[1] + FKR[2] * Hl - sink];
      if (p.gone) p._lay = { yaw: yawR, x: J[0][0], y: J[0][1] }; // (as they lie: they may get up from it, actors/turned.js)
      if (thF && still) {
        // (over the feet he stands on: they're held, so his weight goes from one to the other)
        J[0][0] += Math.cos(p.throwA) * thF * 0.11 * Hl;
        J[0][1] += Math.sin(p.throwA) * thF * 0.11 * Hl;
      }
      J[0][0] += bl.dx * 0.17 * Hl;
      J[0][1] += bl.dy * 0.17 * Hl;
      if (LK > 0) {
        J[0] = lerp3(J[0], lad.hip, LK);
        sink *= 1 - LK;
      }
    } else {
      const pj = par[b],
        d = mv(R[pj], sc3(sub(r[b], r[pj]), k));
      J[b] = [J[pj][0] + d[0], J[pj][1] + d[1], J[pj][2] + d[2]];
    }
  }
  if (allK > 0) {
    // on his back or over his shoulders he's on the pack, not through the street: all of him up by however far any of
    // it would be under
    let lo = 1e9;
    const slung = p === GS.P && p._sling && (p._sling[0] || p._sling[1]);
    for (const [b, x, y, z] of slung ? ROLL_SLUNG : ROLL_ON) {
      const q = mv(R[b], sc3([x, y, z], k));
      lo = Math.min(lo, J[b][2] + q[2]);
    }
    const up = Math.max(0, 0.5 - lo) * allK;
    if (up > 0) for (let b = 0; b < 22; b++) J[b][2] += up;
  }
  for (let b = 0; b < 22; b++) if (b < 6 || b >= 14 || b === 6 || b === 10 || allK > 0) D3(b, R[b], J[b]);
  // the feet: each held where it was put down while the recording has it on the ground (no sliding, the body may
  // turn and change pace over it), the leg reaching to it; let go as it lifts
  {
    const lk = p._flk || (p._flk = [footAt(), footAt()]);
    for (const [i, ti] of [
      [0, 14],
      [1, 18],
    ]) {
      const L = lk[i],
        fp = (ph + i * 0.5) % 1,
        down =
          allK > 0 || stepB > 0 || p.ride || knW > 0.05 || (lad && lad.footK[i] > 0.02) || (i === 0 && kK > 0.05)
            ? false
            : still || wMove < 0.05
              ? true
              : fp < stK,
        ank = J[ti + 2],
        // a hold let go, or eased in or out, takes the foot from where it was to where the recording has it over a
        // few frames, not in one (settle)
        free = () => {
          L.on = false;
          L.rx += L.px || 0;
          L.ry += L.py || 0;
          L.pw = L.px = L.py = 0;
        };
      settle(L, dt);
      if (!down) {
        if (L.on) free();
      } else if (!L.on) {
        L.on = true;
        L.x = ank[0];
        L.y = ank[1];
        L.u = -1;
        L.pw = 0;
      }
      // standing with a foot left out of place (stopped mid-stride, or turned on the spot), it steps it under him:
      // lifted, carried and put down, one foot at a time
      let lift = 0,
        ox = 0,
        oy = 0;
      if (L.on) {
        if (still) {
          const off = Math.hypot(L.x - ank[0], L.y - ank[1]);
          if (!(L.u >= 0) && off > 0.12 * Hl && !(lk[1 - i].u >= 0 && lk[1 - i].u < 0.45)) {
            L.u = 0;
            L.sx = L.x;
            L.sy = L.y;
          }
          if (L.u >= 0) {
            L.u = Math.min(1, L.u + dt / 0.17);
            const e = L.u * L.u * (3 - 2 * L.u);
            L.x = L.sx + (ank[0] - L.sx) * e;
            L.y = L.sy + (ank[1] - L.sy) * e;
            lift = Math.sin(Math.PI * L.u) * 0.13 * Hl;
            if (L.u >= 1) L.u = -1;
          }
        } else L.u = -1;
        if (Math.hypot(L.x - ank[0], L.y - ank[1]) > 0.6 * Hl)
          free(); // left too far behind: let it go (the next step puts it down again)
        else {
          const w = still || wMove < 0.05 ? 1 : clamp(Math.min(fp / stK, 1 - fp / stK) / 0.12, 0, 1),
            dw = (L.pw || 0) - w;
          L.rx += dw * (L.x - ank[0]);
          L.ry += dw * (L.y - ank[1]);
          L.pw = w;
          ox = L.px = (L.x - ank[0]) * w;
          oy = L.py = (L.y - ank[1]) * w;
        }
      }
      const fk = lad ? lad.footK[i] : 0;
      if (!fk && !L.on && sink < 0.05 && Math.hypot(L.rx, L.ry) < 0.05 && Math.hypot(L.vx, L.vy) < 1) continue;
      const own = [ank[0] + ox + L.rx, ank[1] + oy + L.ry, ank[2] + lift + sink * (i === 0 ? 1 - kK : 1)],
        tg = fk > 0 ? lerp3(own, lad.feet[i], fk) : own,
        mid = mul(add(J[ti], ank), 0.5),
        kn = kneeTo(J[ti + 1], mid, yawR, Hl),
        [, E] = limb(D, o, ti, ti + 1, R[0], J[ti], tg, fk > 0 ? lerp3(nrm(kn), lad.knee[i], fk) : kn, k, [
          R[ti],
          R[ti + 1],
        ]);
      // (on the ladder and stepping off it, the foot points the way he climbs, flat on what it's on: not out to the side
      // as he stands with a gun up)
      if (fk > 0)
        for (const b of [ti + 2, ti + 3]) R[b] = slerpR(R[b], mm(Rz(lad.a + (i ? -0.1 : 0.1)), Ryb(lad.toe[i])), fk);
      D3(ti + 2, R[ti + 2], E);
      const toe = add(E, mv(R[ti + 2], sc3(sub(r[ti + 3], r[ti + 2]), k)));
      D3(ti + 3, R[ti + 3], toe);
    }
  }
  if (dK > 0) {
    if (p.npc && !p.gone) takeHand(p, D, o, { J, R, k, t, dt, Hl });
    // fallen, the gun stays in the right hand; as that hand's planted to push up off, the gun lies flat under it
    const h0 = nrm(sub(J[9], J[8])),
      flat = (1 - lyS(0.15, 0.6, J[9][2] / Hl)) * lyS(0.1, 0.6, -h0[2]),
      hd = nrm(lerp3(h0, [Math.cos(yawR + 0.5), Math.sin(yawR + 0.5), 0.04], flat)),
      Rg = rotTo([1, 0, 0], hd);
    p._bodyAt = [J[5][0], J[5][1], (J[16][0] + J[20][0]) / 2, (J[16][1] + J[20][1]) / 2]; // (head to feet)
    p._grip = Array.from(add(J[9], mul(hd, 0.4))); // (a copy: the pools are handed out afresh)
    p._gunR = Array.from(Rg);
    p._mz = null;
    [9, 13].forEach((b, i) => {
      const S = (p._hands || (p._hands = [{}, {}]))[i];
      handAlong(S, Array.from(R[b]), nrm(sub(r[b], r[b - 1])), i ? -1 : 1, i && !(p._sit?.k > 0.5) ? 'loose' : 'bar');
      S.t = t;
    });
    heroLooks(p, D, o, id);
    return;
  }
  if (aid) p._shL = Array.from(J[11]); // (where the hand they're given comes from)
  // the arms and the gun as before, from the recorded shoulders
  heroArms(p, D, o, {
    aim,
    k,
    r,
    D3,
    H,
    gm,
    kick,
    rl,
    sw,
    give: aid && aid.hand > 0 ? aid : null,
    lad,
    // (his arms' own swing, as recorded: his fingertips, left and right)
    loose:
      slg > 0
        ? [13, 9].map((b, i) => {
            if (job > 0.4) {
              // (at work on what's in front of him)
              const c = Math.cos(aim),
                s = Math.sin(aim),
                o = i ? -1 : 1;
              return { k: 'work', b: [0.4 * c - o * s, 0.4 * s + o * c, 0], a: [c, s, -0.4], wa: 0.6 };
            }
            const a0 = nrm(sub(MODEL_END[b], r[b]));
            return { k: 'loose', a: mv(R[b], a0), b: mv(R[b], sub([1, 0, 0], mul(a0, a0[0]))), wa: 0 };
          })
        : null,
    free:
      slg > 0
        ? [13, 9].map((b, i) => {
            const at = add(J[b], mv(R[b], sc3(sub(MODEL_END[b], r[b]), k)));
            return job > 0 ? lerp3(at, helpHand(p, i, t, aim, Hl), job) : at;
          })
        : null,
    shv,
    t,
    id,
    Jc: J[3],
    Rc: R[3],
    shR: J[7],
    shL: J[11],
    Jh: J[5],
    headB: 5,
    arms: [7, 8, 11, 12],
    hands: [9, 13],
    // rolling, he hugs the gun to his chest in both hands, across him, and brings it up out of the roll
    tuck: rollK > 0 ? lyS(0, 0.2, rollU) * (1 - lyS(0.62, 0.95, rollU)) : 0,
    Rh0: R[5],
    run: wJog,
    beat: 2 * Math.PI * ph,
    dt,
  });
}
// up the truck's ladder (ladder.js: where all of him is, on the truck), in the street: before the lift, which onBed adds
// to all of him
function ladIn(L) {
  const T = L.T,
    c = Math.cos(T.a),
    s = Math.sin(T.a),
    at = v => [T.x + v[0] * c - v[1] * s, T.y + v[0] * s + v[1] * c, v[2] - L.up],
    way = (u, v, z) => [u * c - v * s, u * s + v * c, z];
  return {
    ...L,
    a: T.a,
    hip: at(L.hip),
    feet: L.feet.map(at),
    hands: L.hands.map(at),
    knee: [way(1, 0.2, 0.45), way(1, -0.2, 0.45)], // (up in front of him)
    // (a hand round a rung from behind it, thumbs in; or flat on the roof; or open, on its way from one to the next)
    on: L.flat.map((_, i) => {
      const flat = L.flat[i];
      return {
        k: L.handGo[i] > 0.1 && L.handGo[i] < 0.75 ? 'open' : flat ? 'flat' : 'bar',
        b: way(0, i ? -1 : 1, 0),
        a: flat ? way(1, 0, 0.1) : way(0.3, 0, 1),
        wa: 0.25,
      };
    }),
  };
}
// his trunk on it: square to the truck, bent forward from the hips up, and a little over to the foot he's on
const LAD_BEND = [0.55, 0.75, 0.9, 1, 0.6, 0.25],
  ladTurn = (L, b) => {
    const f = b < 6 ? LAD_BEND[b] : b === 6 || b === 10 ? 1 : b < 14 ? 0.2 : 0; // (his arms hang down from it, not back along it)
    return mm(Rz(L.a + L.yaw * (b >= 1 && b < 14 ? -1 : 1)), mm(Ryb(L.bend * f), Rxb(L.roll * (b && b < 14 ? -f : 1))));
  };
// one of your people on the ground. SIT: the recorded get-up is taken from where the knees are drawn up (before it, the
// recorded man lies spread out like a star), helped they sit up as far as `up` and wait for the pull; `back`: how far
// behind where they stood the fall leaves them, in legs, against where the get-up has them
const SIT = { from: 0.4, up: 0.86, back: 0.33 },
  SITQ = new Float32Array(22 * 4),
  SITR = new Float32Array(3);
// a pose the other way round, left for right (the gun's in the right hand: it's the left that reaches up)
function fkMirror(Q, Rt) {
  Rt[1] = -Rt[1];
  for (let b = 0; b < 22; b++) {
    Q[b * 4] = -Q[b * 4];
    Q[b * 4 + 2] = -Q[b * 4 + 2];
  }
  for (const b of [6, 7, 8, 9, 14, 15, 16, 17])
    for (let j = 0; j < 4; j++) {
      const a = b * 4 + j,
        c = a + 16,
        v = Q[a];
      Q[a] = Q[c];
      Q[c] = v;
    }
}
// lying where they fell; with someone beside them, sitting up off the ground (and back down, if they're left); got up,
// pulled on up from there to their feet. Into the pose being made; how much of it is this
function sitUp(p, t, dt, downed) {
  const C = FK.clips,
    S = p._sit || (p._sit = { w: 0, g: SIT.from, k: 0, moved: false }),
    since = t - p._deadT,
    end = C.getup.dur;
  if (downed) {
    if (t - (p.helpT ?? -9) < 0.15 && since > 0.9) {
      // (the knees drawn up and the elbows in under them, and then up)
      S.w = Math.min(1, S.w + dt / 0.36);
      S.g = Math.min(SIT.up, S.g + dt * 0.76 * lyS(0.45, 1, S.w));
    } else {
      S.g = Math.max(SIT.from, S.g - dt * 0.45);
      if (S.g < SIT.from + 0.12) S.w = Math.max(0, S.w - dt / 0.5);
    }
  } else {
    S.w = Math.min(1, S.w + dt / 0.3);
    S.g += dt * (S.g < SIT.up ? 1.1 * lyS(0.35, 1, S.w) : 0.88);
    if (S.g >= end - 0.02) {
      p._deadT = p._sit = undefined;
      p._ease = 0.32; // (the arms, from hanging to the gun up: inertia.js)
      return 0;
    }
  }
  const all = Math.min(1, since / 0.15) * (downed ? 1 : 1 - lyS(end - 0.3, end - 0.02, S.g)),
    w = S.w * S.w * (3 - 2 * S.w);
  fkSnap(FK2, FKR2, C.death, Math.min(since, C.death.dur - 0.01), false);
  if (S.moved) FKR2[0] += SIT.back;
  if (w > 0) {
    fkSnap(SITQ, SITR, C.getup, S.g + 0.012 * Math.sin(t * 3.1) * w * (1 - lyS(SIT.up, 1.05, S.g)), false);
    fkMirror(SITQ, SITR);
    if (!S.moved) SITR[0] -= SIT.back * (1 - lyS(0.95, 1.4, S.g));
    for (let b = 0; b < 22; b++) fkMix(FK2, SITQ, b, w);
    for (let j = 0; j < 3; j++) FKR2[j] += (SITR[j] - FKR2[j]) * w;
  }
  for (let b = 0; b < 22; b++) fkMix(FKQ, FK2, b, all);
  for (let j = 0; j < 3; j++) FKR[j] += (FKR2[j] - FKR[j]) * all;
  return all;
}
// their free hand up into the hand they're given (helping), from sitting till they're standing: both hold on at the
// one place between the two shoulders
function takeHand(p, D, o, { J, R, k, t, dt, Hl }) {
  const S = p._sit,
    by = p.by,
    his = by && by._aid && by._aid.who === p && by._shL,
    far = his ? len(sub(his, J[11])) / Hl : 9,
    want = his ? lyS(0.5, 0.74, S.g) * (1 - lyS(1.22, 1.44, S.g)) * by._aid.free * (1 - lyS(1.75, 2.05, far)) : 0;
  // (where they lie against where they'll stand, for when they're up: actors/backups.js)
  const a = p._legA || 0;
  S.back = [-Math.cos(a) * SIT.back * Hl, -Math.sin(a) * SIT.back * Hl];
  S.k += clamp(want - S.k, -6 * dt, 6 * dt);
  if (his) {
    const at = lerp3(J[11], his, 0.5);
    at[2] = Math.max(0.2 * Hl, at[2] - 0.1 * Hl);
    S.at = [at[0], at[1], at[2]];
  }
  S.t = t;
  // both arms from the shoulder to where the hand goes: planted on the street it stays on it (the recorded man's goes a
  // little into his floor), and the left up into the hand it's given. The elbow's from where the recording has it, and
  // swings round no quicker than an arm does (a hand passing close by the shoulder threw it from one side to the other)
  if (!(S.w > 0)) {
    S.el = null;
    return;
  }
  const c = Math.cos(a),
    n = Math.sin(a),
    q = S.at ? lyS(0, 1, S.k) : 0,
    el = S.el || (S.el = {});
  for (const b of [7, 11]) {
    const [A, E, W0] = [J[b], J[b + 1], J[b + 2]],
      own = [W0[0], W0[1], Math.max(1, W0[2])],
      to = b === 11 && q > 0 ? lerp3(own, S.at, q) : own,
      line = nrm(sub(to, A)),
      flat = v => nrm(sub(v, mul(line, dot(v, line)))),
      rec = flat(sub(E, mul(add(A, W0), 0.5))),
      want = b === 11 && q > 0 ? flat(lerp3(rec, nrm([n * 0.7 - c * 0.2, -c * 0.7 - n * 0.2, -0.7]), q)) : rec,
      was = el[b] ? flat(el[b]) : want,
      pole = (el[b] = Array.from(mv(turnTo(was, want, 9 * dt), was))),
      [Rf, W, M] = limb(
        D,
        o,
        b,
        b + 1,
        R[b],
        A,
        to,
        pole,
        k,
        [R[b], R[b + 1]],
        len(sub(REST[b + 2], REST[b + 1])) / len(sub(MODEL_END[b + 1], REST[b + 1])) // (as far as the hand's own joint)
      );
    J[b + 1] = M;
    J[b + 2] = W;
    if (b === 11 && q > 0) R[13] = slerpR(R[13], Rf, q);
    D3at(D, o, b + 2, R[b + 2], W, k);
  }
}
const D3at = (D, o, b, R, J, k) => bone(D, o, b, mul3(R, k), J, REST[b]);
// you (or the medic) beside one of your people who's down: down on a knee to them, turned to them with the free hand
// out, while there's nothing to shoot at; up again as they come up
function helping(p, dt) {
  const t = GS.time,
    q = p.aid,
    A = p._aid || (p._aid = { who: null, k: 0, free: 0, turn: 0, hand: 0, at: null });
  if (!q && !(A.k > 0)) return null;
  const S = q && q._deadT !== undefined ? q._sit : null,
    on = !!S && q.by === p && (q.down > 0 ? t - (q.helpT ?? -9) < 0.15 : !q.gone && S.g < 1.02),
    busy =
      p.reload > 0 ||
      t - (p.lastShotT ?? -9) < 0.35 ||
      t - (p.throwT ?? -9) < 0.7 ||
      p.dashT > 0 ||
      (!p.npc && Math.hypot(p.vx || 0, p.vy || 0) > 30), // (walking off)
    aim = p.npc ? (p.aim ?? p.bodyA) : p.bodyA,
    to = (v, w, up, dn) => clamp(v + clamp(w - v, -dn * dt, up * dt), 0, 1),
    at = S && S.at ? S.at : q ? [q.x, q.y] : [p.x, p.y],
    off = angDiff(aim, Math.atan2(at[1] - p.y, at[0] - p.x)),
    hold = !!S && q.by === p && (on || (!(q.down > 0) && S.k > 0)); // (the hand stays in theirs till they're up)
  if (on) A.who = q;
  // (you go down by yourself; the medic is down at their work already: posts.js)
  A.kn = to(A.kn || 0, on && !p.npc ? 1 : 0, 3.4, 2.4);
  A.k = A.kn * A.kn * (3 - 2 * A.kn);
  A.fr = to(A.fr || 0, hold && !busy ? 1 : 0, 4, busy ? 9 : 3);
  A.free = A.fr * A.fr * (3 - 2 * A.fr);
  if (hold) A.off = (A.off ?? off) + angDiff(A.off ?? off, off) * Math.min(1, dt * 14);
  A.turn = p.npc ? 0 : clamp(A.off || 0, -2.2, 2.2) * A.free;
  A.hand = 0;
  if (S && S.at && S.k > 0 && t - S.t < 0.1) {
    A.at = S.at;
    A.hand = S.k;
  }
  if (!on && !hold && !(A.kn > 0) && !(A.fr > 0)) {
    A.who = null;
    A.off = undefined;
    p.aid = null;
    return null;
  }
  return A;
}
// both hands at work in front of them: low, down beside someone hurt; higher, through a car's window, into a bin or
// seeing to someone on their feet; or together, the head down, by someone who's gone
function helpHand(p, side, t, aim, Hl) {
  const c = Math.cos(aim),
    s = Math.sin(aim),
    sd = side ? 1 : -1;
  if ((p.bow || 0) > Math.max(p.kneel || 0, p.lean || 0)) {
    const o = sd * Hl * 0.05;
    return [p.x + c * Hl * 0.26 - s * o, p.y + s * Hl * 0.26 + c * o, Hl * 0.98];
  }
  const up = (p.lean || 0) > (p.kneel || 0) ? 0.72 : 0,
    f = Hl * (0.78 + 0.07 * Math.sin(t * 5.2 + side * 2.4)),
    o = sd * Hl * (0.15 + 0.04 * Math.sin(t * 3.7 + side));
  return [p.x + c * f - s * o, p.y + s * f + c * o, Hl * (0.24 + up + 0.05 * Math.sin(t * 6.1 + side * 1.9))];
}
// what you and they wear: skin, shirt, trousers, the scarf's colour (or the hair's, bareheaded), how far down the sleeves
// come (2 to the wrist, 1.7 rolled to the elbow), the cloth's pattern (5 camouflage, 1 plaid), what's on the head and
// its two colours (HAT in the shader)
const HERO_LOOK = [
  {
    sk: [0.8, 0.6, 0.47],
    sh: [0.33, 0.34, 0.23],
    pa: [0.36, 0.34, 0.24],
    ha: [0.62, 0.2, 0.07],
    sl: 1.7,
    pat: 5,
    hd: 'helm',
    hat: 0,
  },
  {
    sk: [0.6, 0.44, 0.33],
    sh: [0.46, 0.17, 0.12],
    pa: [0.2, 0.24, 0.33],
    ha: [0.62, 0.55, 0.38],
    sl: 1.7,
    pat: 1,
    hd: 'beanie',
    hat: 8 + 16 * 8,
  },
  {
    sk: [0.86, 0.7, 0.58],
    sh: [0.2, 0.3, 0.42],
    pa: [0.36, 0.32, 0.25],
    ha: [0.5, 0.38, 0.2],
    sl: 2,
    pat: 0,
    hd: 'long',
    hat: 0,
  },
  {
    sk: [0.42, 0.3, 0.22],
    sh: [0.46, 0.45, 0.4],
    pa: [0.2, 0.21, 0.23],
    ha: [0.16, 0.3, 0.32],
    sl: 1.7,
    pat: 0,
    hd: 'cap',
    hat: 11 + 16 * 11,
  },
];
// and the two met on the road (actors/backups.js), in what they wore when they were the one you played: the Deputy's
// khaki duty shirt, dark uniform trousers and campaign hat, the Gunslinger's weathered brown coat over faded denim,
// a dark brimmed hat and a red neckerchief
const CO_LOOK = {
  breacher: {
    sk: [0.6, 0.44, 0.33],
    sh: [0.52, 0.45, 0.3],
    pa: [0.15, 0.16, 0.2],
    ha: [0.12, 0.13, 0.17],
    sl: 2,
    pat: 0,
    hd: 'brim',
    hat: 13 + 16 * 3,
  },
  grenadier: {
    sk: [0.84, 0.66, 0.52],
    sh: [0.36, 0.23, 0.13],
    pa: [0.27, 0.32, 0.42],
    ha: [0.55, 0.08, 0.06],
    sl: 2,
    pat: 0,
    hd: 'brim',
    hat: 14 + 16 * 10,
  },
};
// one of a living figure's hands (h.of his, h.i 0 the right): on the end of his forearm, wherever that's come to
// (lifted, eased: his row), turned and closed as hands.js has it, in his own looks
function poseHand(h, D, o) {
  poolReset();
  h._kits = null;
  const p = h.of,
    HM = p.__MM,
    MM = FIG.models.hand,
    q = p._r3 * TW * 4,
    b = h.i ? 12 : 8,
    j = lerp3(HM.rest[b], HM.rest[b + 1], WRIST),
    m = q + b * 12,
    bs = HM.scale * FIGK,
    S = p._hands[h.i],
    W = [0, 4, 8].map(i => D[m + i] * j[0] + D[m + i + 1] * j[1] + D[m + i + 2] * j[2] + D[m + i + 3]);
  handBones(S, MM, W, bs, (n, R, J) => bone(D, o, n, mul3(R, [bs, bs]), J, MM.rest[n]));
  for (let n = MM.rest.length; n < NB; n++) bone(D, o, n, NIL, W, W);
  for (let i = 0; i < 32; i++) D[o + NB * 12 + i] = D[q + NB * 12 + i];
  const l = o + NB * 12;
  D[l + 23] = D[l + 24] = D[l + 26] = 0; // (no pattern on it, nothing lost, no hair)
}
// the gun itself: its own small mesh at the grip, along the aim
function poseGun(g, D, o) {
  poolReset();
  g._kits = null;
  const MM = FIG.models[g.gm];
  REST = MM.rest;
  MODEL_END = MM.ends;
  const bs = FIGK * MM.scale,
    h = g.holder,
    J = g.off ? v3(h._grip[0] + g.off[0], h._grip[1] + g.off[1], h._grip[2] + g.off[2]) : h._grip; // (a magazine out of the gun, in the hand: moved with it)
  bone(D, o, 0, mul3(h._gunR, [bs, bs]), J, REST[0]);
  for (let b = 1; b < REST.length; b++) bone(D, o, b, [0, 0, 0, 0, 0, 0, 0, 0, 0], J, REST[b]);
  const q = o + NB * 12;
  D.set([g.x, g.y + 40, GS.gA ?? 1, 0], q);
  for (let i = 4; i < 24; i += 4) D.set([1, 1, 1, 0], q + i);
  D.set([0, 0, 0, 0], q + 24); // nothing lost (a set bit there paints a stump's raw red)
  D.set([0, 0, 0, 0], q + 28);
}
// ---------- the cars and trucks: one rigid bone, at their true size, each in its own paint ----------
// which model a car is drawn with
export const vehOf = c =>
  c.amb && !c.tanker && FIG.models.v_amb
    ? c.open
      ? 'v_ambopen'
      : 'v_amb' // (burnt or not: its shape is its own)
    : c.engine && FIG.models.v_engine
      ? 'v_engine' // Engine 4 (boss-flow.js), burnt or not: its shape is its own
      : c.burnt || c.fire > 0.5
        ? c.truck
          ? c.tanker
            ? 'v_tanker'
            : 'v_truck'
          : c.tanker
            ? 'v_fuelvan'
            : 'v_burnt'
        : c.tanker
          ? c.truck
            ? 'v_tanker'
            : 'v_fuelvan'
          : c.police
            ? 'v_police'
            : c.truck
              ? c.rig && FIG.models.v_rig
                ? 'v_rig' // the one you leave by (journey.js)
                : 'v_truck'
              : { hatchback: 'v_hatch', wagon: 'v_wagon', pickup: 'v_pickup', suv: 'v_suv' }[c.body] || 'v_car';
function poseCar(c, D, o) {
  poolReset();
  c._kits = null;
  const MM = FIG.models[c.veh3d];
  REST = MM.rest;
  MODEL_END = MM.ends;
  const burnt = c.burnt || c.fire > 0.5;
  bone(D, o, 0, mul3(Rz(c.a || 0), [1, 1 - 0.2 * (c.crush || 0)]), [c.x, c.y, 0], REST[0]); // (stove in from above: lower)
  for (let b = 1; b < REST.length; b++) bone(D, o, b, [0, 0, 0, 0, 0, 0, 0, 0, 0], [c.x, c.y, 0], REST[b]);
  if (c.veh3d === 'v_engine' || c.veh3d === 'v_truck' || c.veh3d === 'v_rig')
    for (const b of [1, 2]) {
      // its cab doors, each about its hinge at its front edge, swung out by c.door (0 shut, 1 wide open): the left
      // (bone 1) turning one way, the right the other (tools/mesh/vehicles.mjs: CAB_DOOR)
      const j = REST[b],
        ca = Math.cos(c.a || 0),
        sa = Math.sin(c.a || 0),
        op = ((c.door && c.door[b - 1]) || 0) * 1.25 * (b === 1 ? 1 : -1);
      bone(D, o, b, Rz((c.a || 0) + op), [c.x + ca * j[0] - sa * j[1], c.y + sa * j[0] + ca * j[1], j[2]], j);
    }
  const q = o + NB * 12,
    t = c.police ? [0.07, 0.08, 0.1] : c.tint || [0.8, 0.8, 0.8],
    pk = c.police ? 1 : 0.82, // the paint: its tint over a pale grey, as the pictures have it
    hk =
      burnt && !c.burnt
        ? 0.5
        : (c.burnt ? (c.truck || c.tanker ? 0.3 : 1) : 0.62 + 0.38 * clamp(c.hp / c.max, 0, 1)) * (c.fire ? 0.85 : 1),
    lit = c.lights && !burnt ? (c.hp < c.max * 0.5 && Math.sin(GS.time * 23 + c.x) > 0.3 ? 0.15 : 1) : 0;
  D.set([c.x, c.y + 40, 1, c.flash > 0 ? 0.12 : 0], q);
  D.set([t[0] * pk * hk, t[1] * pk * hk, t[2] * pk * hk, 0], q + 4); // (its paint again: for the shader's coachwork)
  D.set([t[0] * pk, t[1] * pk, t[2] * pk, -1], q + 8);
  D.set([0.3, 0.3, 0.3, 1], q + 12);
  D.set([Math.cos(c.a || 0), Math.sin(c.a || 0), 0, 0], q + 16); // (the way it faces: for the shader's coachwork)
  D.set([hk, hk * (c.fire ? 0.9 : 1), hk * (c.fire ? 0.82 : 1), 0], q + 20);
  D.set([0, 0, 0, -1], q + 24); // (-1: a car, see FS)
  D.set([1.6 * lit, 1.5 * lit, 1.25 * lit, lit ? 1 : 0], q + 28);
}
// ---------- the things to pick up and the supply drops: one rigid bone, at the size their pictures are drawn ----------
// (k.pk: its turn (9), where it is (3), its scale across and up (2), how solid, where its shine is; set by drawPick3D)
const NIL = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function posePick(k, D, o) {
  poolReset();
  k._kits = null;
  const MM = FIG.models[k.pk3d],
    Q = k._pk;
  REST = MM.rest;
  MODEL_END = MM.ends;
  const Rs = mul3(Q.R, [Q.s, Q.sz]),
    J = Q.c ? sub(Q.at, mv(Rs, Q.c)) : Q.at;
  bone(D, o, 0, Rs, J, REST[0]);
  for (let b = 1; b < REST.length; b++) bone(D, o, b, NIL, J, REST[b]);
  const q = o + NB * 12;
  D[q] = Q.at[0];
  D[q + 1] = Q.at[1] + 40;
  D[q + 2] = Q.al;
  D[q + 3] = Q.sw;
  for (let i = q + 4; i < q + 24; i += 4) {
    D[i] = D[i + 1] = D[i + 2] = 1; // (its own colours: no tint, no pattern)
    D[i + 3] = 0;
  }
  for (let i = q + 24; i < q + 32; i++) D[i] = 0;
  D[q + 27] = -2; // (a thing to pick up, see FS)
  if (k.eye !== undefined) {
    // (one of several things in one depth: the gun on the truck, and whoever is on it. No shine runs across it)
    D[q + 1] = k.eye + 40;
    D[q + 3] = 0;
    D[q + 27] = -1;
  }
  D[q + 31] = Q.seed;
}
const pkName = n => (FIG.models[n] ? n : 'pk_' + n); // (a magazine is a model of its own: mag_rifle)
export const pick3dOn = n => fig3dOn() && !!FIG.models[pkName(n)];
// a thing to pick up in 3D, n its model (pk_ + n), drawn with the street's things (draw-props.js): turned by R (a
// 3×3, row-major), at x, y and z up off the street, s its scale (sz up, for a landing's squash), al how solid, sw where
// its shine has got to (in its own units; far off for none). False if it can't: the picture draws
export function drawPick3D(k, n, R, x, y, z, s, sz, al, sw, ctr = null) {
  if (!pick3dOn(n)) return false;
  if (k.id === undefined) k.id = 11000 + Math.floor(Math.random() * 9999);
  k.pk3d = pkName(n);
  const Q = k._pk || (k._pk = { R: null, at: [0, 0, 0], s: 1, sz: 1, al: 1, sw: 99, seed: Math.random() });
  Q.R = R;
  Q.at[0] = x;
  Q.at[1] = y;
  Q.at[2] = z;
  Q.s = s;
  Q.sz = sz;
  Q.al = al;
  Q.sw = sw;
  Q.c = ctr; // (turned about this point of it, not its own origin: a magazine, made in its gun's place)
  if (k._f3 === frame) k._f3 = -1; // (moved since it was posed this frame: a shadow pass, then the picture's own)
  return drawFig3D(k);
}
// Roadkill's STOP sign out of its hands, as the one it holds (model stopsign): thrown, it flies flat and spinning
// round its middle at chest height; stuck, it stands in the road at a slant where it went in, its plate up
export function drawSign3D(k, x, y, a, spin = 0) {
  if (!pick3dOn('stopsign')) return false;
  const s = FIGK * GIANT3D.roadkill.k;
  let X, Z, o;
  if (k === 'fly') {
    const t = a + spin;
    X = [Math.cos(t), Math.sin(t), 0];
    Z = [0, 0, -1]; // (its face up)
    o = [x - X[0] * 28 * s, y - X[1] * 28 * s, 30];
  } else {
    const el = 1.0;
    X = [Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el)];
    Z = faceOf(X, 1.5, a);
    o = [x - X[0] * 8 * s, y - X[1] * 8 * s, -8 * s * Math.sin(el)]; // (its foot in the asphalt)
  }
  const Y = cross(Z, X),
    E = k === 'fly' ? SIGN_FLY : SIGN_STUCK;
  return drawPick3D(
    E,
    'stopsign',
    [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
    o[0],
    o[1],
    o[2],
    s,
    s,
    1,
    99
  );
}
const SIGN_FLY = { id: 9e6 + 1 },
  SIGN_STUCK = { id: 9e6 + 2 };
// a bowled tyre (its wheel, model tyre): upright and rolling, leaning as it slows; then down, rattling round flat
// like a dropped coin (b.flat its time down), and at rest on its side. False if it can't: the picture draws
const TYRE_R = 6.6, // (a car tyre, the model drawn at 0.66: its radius and half its width)
  TYRE_W = 2.2;
// ---- the street's own furniture, standing (or knocked over) in 3D: tools/mesh/street.mjs ----
// name: its model (st_ + name); a: which way it faces; s: its scale; fall: how far over it has gone (0 up, 1 lying), the
// way fa, turned by roll about its own upright as it lies; z: what it's lying on (or how high it's fixed). False if it
// can't: the picture draws
const STREET_E = new Map();
export function drawStreet3D(name, x, y, a = 0, s = 1, fall = 0, fa = 0, roll = 0, z = 0, k = 0) {
  if (!pick3dOn('st_' + name)) return false;
  const id = name + (k || Math.round(x) + ',' + Math.round(y));
  let e = STREET_E.get(id);
  if (!e) {
    if (STREET_E.size > 900) STREET_E.clear(); // (a new town)
    STREET_E.set(id, (e = { id: 21000 + STREET_E.size, still: true })); // (still: always its full mesh, so it never changes as you walk up)
  }
  e.x = x;
  e.y = y;
  poolReset();
  const Rm = [...(fall > 0 ? mm(Rz(fa), mm(Ryb((fall * Math.PI) / 2), Rz(a - fa + roll * fall))) : Rz(a))];
  return drawPick3D(e, 'st_' + name, Rm, x, y, z, s, s, GS.gA ?? 1, 9999);
}
// where a point of it is, up its own height h: (what stands on the top of a post, falling with it)
export const streetTop = (h, fall, fa) => {
  const th = (fall * Math.PI) / 2;
  return [Math.cos(fa) * Math.sin(th) * h, Math.sin(fa) * Math.sin(th) * h, Math.cos(th) * h];
};
export function drawTyre3D(b) {
  if (!pick3dOn('tyre')) return false;
  const a = b.flat > 0 ? (b.fa ?? 0) : Math.atan2(b.vy, b.vx),
    F = [Math.cos(a), Math.sin(a), 0],
    S = [-F[1], F[0], 0],
    k = b.flat > 0 ? Math.min(1, b.flat / 0.35) : 0,
    lean = b.lean || 0,
    // its axle: level and across its way while it rolls (tipped by its lean); falling, it comes up to stand on end
    // (the tyre on its side), the tip of it going round and round as it settles
    th = lerp(lean, Math.PI / 2, k * k),
    ph = (b.flat || 0) * 34,
    rd = k > 0 ? [S[0] * Math.cos(ph) + F[0] * Math.sin(ph), S[1] * Math.cos(ph) + F[1] * Math.sin(ph)] : [S[0], S[1]],
    AX = nrm([rd[0] * Math.cos(th), rd[1] * Math.cos(th), Math.sin(th)]),
    X0 = nrm(sub(F, mul(AX, dot(F, AX)))),
    Y0 = cross(AX, X0),
    sp = -(b.spin || 0) * 0.81, // (rolling: its top going forward; spin is turns of a 13 GK wheel)
    X = add(mul(X0, Math.cos(sp)), mul(Y0, Math.sin(sp))),
    Y = cross(AX, X),
    z = TYRE_R * Math.abs(Math.cos(th)) + TYRE_W * Math.sin(th) + (b.z || 0);
  return drawPick3D(
    b,
    'tyre',
    [X[0], Y[0], AX[0], X[1], Y[1], AX[1], X[2], Y[2], AX[2]],
    b.x,
    b.y,
    z,
    0.66,
    0.66,
    1,
    99
  );
}
// a turn: yaw about the up, then tipped by th about the level axis at ax (a tumble in the air, a lid's wobble)
export function pickTurn(yaw, ax, th) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    Y = [c, -s, 0, s, c, 0, 0, 0, 1];
  if (!th) return Y;
  const ca = Math.cos(ax),
    sa = Math.sin(ax),
    k = [ca, sa, 0],
    C = Math.cos(th),
    S = Math.sin(th),
    t = 1 - C,
    T = [
      t * k[0] * k[0] + C,
      t * k[0] * k[1],
      S * k[1],
      t * k[0] * k[1],
      t * k[1] * k[1] + C,
      -S * k[0],
      -S * k[1],
      S * k[0],
      C,
    ],
    M = new Array(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) M[i * 3 + j] = T[i * 3] * Y[j] + T[i * 3 + 1] * Y[3 + j] + T[i * 3 + 2] * Y[6 + j];
  return M;
}
// a car in 3D (cars.js), drawn where it falls among the street's things: what's queued before it goes first
export function drawCar3D(c) {
  if (!fig3dOn() || opt.car3d === false) return false;
  const m = vehOf(c);
  if (!FIG.models[m]) return false;
  if (c.id === undefined) c.id = 7000 + Math.floor(Math.random() * 999);
  c.veh3d = m;
  figFlush();
  CLR = true;
  if (!drawFig3D(c)) return false;
  figFlush();
  CLR = true;
  return true;
}
// how far up onto the truck he is, climbing it (journey.js), as high as he'll ride at 1
const liftOf = p => (carTop(GS.truck, -40, 0) || 30) * p._climbZ;
// riding in the truck's bed: all of him, and his gun's grip and muzzle, up on its floor (its height there, from its mesh)
function onBed(p, D, o) {
  const T = GS.truck;
  if (p._lift > 0) {
    // (stepping up into its cab)
    for (let b = 0; b < (p.__MM || FIG.models.hero).rest.length; b++) D[o + b * 12 + 11] += p._lift;
    if (p._grip) p._grip[2] += p._lift;
    return;
  }
  if (p._climbZ > 0 && p.ride !== 'truck' && T) {
    const dz = liftOf(p),
      nb = (p.__MM || FIG.models.hero).rest.length;
    for (let b = 0; b < nb; b++) D[o + b * 12 + 11] += dz;
    if (p._grip) p._grip[2] += dz;
    if (p._mz) p._mz[2] += dz; // (and the gun in his hand with him)
    return;
  } // climbing on, up the ladder at its back (journey.js): lifted up onto it, as high as he'll ride
  if (p.ride !== 'truck' || !T) return;
  const dx = p.x - T.x,
    dy = p.y - T.y,
    ca = Math.cos(T.a || 0),
    sa = Math.sin(T.a || 0),
    dz = carTop(T, dx * ca + dy * sa, -dx * sa + dy * ca) || 30;
  const nb = (p.__MM || FIG.models.hero).rest.length;
  for (let b = 0; b < nb; b++) D[o + b * 12 + 11] += dz;
  if (p._grip) p._grip[2] += dz;
  if (p._mz) p._mz[2] += dz;
}
// standing in the motel's pool (game/pool.js): let down into it, the water hiding what's under it (FS)
function inWater(e, D, o) {
  const dz = e.wade,
    nb = (e.__MM || FIG.models[modelOf(e)] || FIG.models.zombie).rest.length;
  for (let b = 0; b < nb; b++) D[o + b * 12 + 11] -= dz;
  if (e._grip) e._grip[2] -= dz;
  if (e._mz) e._mz[2] -= dz;
  if (e.__hy !== undefined) e.__hy += dz * TILT;
}
const poseFig = (e, D, o) => {
  const r = poseFig0(e, D, o);
  if (e.wade > 0.1) inWater(e, D, o);
  return r;
};
const poseFig0 = (e, D, o) => {
  const m = modelOf(e);
  if (e.hand3d) return poseHand(e, D, o);
  if (e.pk3d) return posePick(e, D, o);
  if (e.veh3d) return poseCar(e, D, o);
  return m === 'dog'
    ? poseDog(e, D, o)
    : m === 'beast'
      ? poseBeast(e, D, o)
      : m === 'abom'
        ? poseAbom(e, D, o)
        : m === 'pz3'
          ? poseMany(e, D, o)
          : m === 'egg'
            ? poseEgg(e, D, o)
            : m === 'hero'
              ? (FIG.models.hero.rest.length > 14 ? poseHeroFK(e, D, o) : poseHero(e, D, o), onBed(e, D, o))
              : e.holder
                ? poseGun(e, D, o)
                : (FIG.models[m || 'zombie'] || FIG.models.zombie).rest14
                  ? poseZombie22(e, D, o)
                  : poseZombie(e, D, o);
};
// a pose worked out on the 14 bones, moved on to the 22 the mesh is skinned to: each of the 22 is a part of one of the
// 14 (the spine's upper pieces and the collarbones of the chest, the neck of the head, the hands of the forearms, the
// toes of the feet) and moves with it exactly
const X22 = [0, 1, 2, 2, 3, 3, 2, 4, 5, 5, 2, 6, 7, 7, 8, 9, 10, 10, 11, 12, 13, 13],
  ZT = new Float32Array(TW * 4);
// (its legs and hips, of the 14: lost, it can't walk on recorded legs; an arm or its head gone, it still can)
const LEGS14 = 0b11111100000001;
let IN22 = false; // (posing one of the dead on the 14 for its 22: its hits are the recorded ones, flinch.js)
function poseZombie22(e, D, o) {
  IN22 = true;
  poseZombie(e, ZT, 0);
  IN22 = false;
  const MM = FIG.models[modelOf(e) || 'zombie'] || FIG.models.zombie;
  e.__MM = MM;
  for (let b = 0; b < 22; b++) for (let i = 0, s = X22[b] * 12, d = o + b * 12; i < 12; i++) D[d + i] = ZT[s + i];
  for (let i = NB * 12; i < NB * 12 + 32; i++) D[o + i] = ZT[i];
  const q = o + NB * 12 + 24, // what it has lost, a bit a bone: on to the 22
    m14 = D[q];
  if (m14) {
    let m22 = 0;
    for (let b = 0; b < 22; b++) if ((m14 >> X22[b]) & 1) m22 |= 1 << b;
    D[q] = m22;
  }
  if ((e.crawl || e.half) && e.dying === undefined) haulArms(e, D, o, MM);
  // the men among the bosses: from the hips up as recordings of men at work have them
  const gk = e.c3d && e.dying === undefined && GIANT3D[giantKey(e)];
  e._gfk = !!(gk && gk.prop && e._ax);
  if (e._gfk) giantFK(e, D, o, MM);
  // on its feet and going about, its legs walk as the recording does (its hips and all above them as its own pose has
  // them: the lurch, the hunch, the reach)
  const legs =
    e.dying === undefined &&
    !(e.down > 0) &&
    !e.crawl &&
    !e.half &&
    !(e.emerge < 1) &&
    e.st !== 'crouch' &&
    e.kind !== 'climb' &&
    e.type !== 'hopper' &&
    !(e.z > 2) &&
    !e.cling &&
    !(m14 & LEGS14);
  if (legs) fkLegs(e, D, o, MM);
  // killed: it falls as a body does (ragdoll.js), from the pose it died in
  else if (e.dying !== undefined && !e.giant) ragPose(e, D, o, MM);
  // knocked down: likewise, and up again
  else if (e.down > 0 && !e.giant && !(m14 & LEGS14)) knockPose(e, D, o, MM);
  if (e.dying === undefined && !(e.down > 0)) e._rk = undefined;
  // on its knees at a body, feeding; or getting up off them (actors/feeding.js)
  if ((e.feed || e._fkS) && e.dying === undefined && !(e.down > 0) && !(m14 & LEGS14)) kneelPose(e, D, o, MM);
  else e._fkS = undefined;
  // (a giant setting off at a run from a stand: his first stride is a stride too, not there at once)
  if (e._gfk) {
    const run = e.st === 'rush' || e.st === 'charge' || e.st === 'sprint';
    easeLegs(e, D, o, MM, legs && run ? 'run' : legs);
  }
  // on its feet: each hit knocks it back as the recorded hits do (flinch.js)
  if (e.dying === undefined && !(e.down > 0) && !e.crawl && !e.half && !(e.emerge < 1) && !(e.z > 2) && !e.cling)
    flinch(e, D, o, MM);
  else e.hitAcc = 0;
}
// one dragging itself along: its arms go from out ahead of it to back by its shoulders, past where which side an elbow
// folds to, or which way round an arm lies, can be told from its body, and flipped over there in a frame. Both carried
// on from the frame before and brought round, its shoulders and hands left where they are
function haulArms(e, D, o, MM) {
  const t = GS.time,
    S = e._hau && t - e._hau.t < 0.1 ? e._hau : null,
    r = (REST = MM.rest),
    N = { t, R: [], p: [], push: [] },
    lim = S ? Math.max(0, t - S.t) * 8 : 0,
    k = [Math.hypot(D[o + 24], D[o + 28], D[o + 32]), Math.hypot(D[o + 26], D[o + 30], D[o + 34])], // (its chest's build: its hips may be gone)
    turnOf = b => [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i, n) => D[o + b * 12 + i] / k[n % 3 === 2 ? 1 : 0]);
  e._hau = N;
  if (!(k[0] > 0)) return;
  for (const b of [7, 11]) {
    const A = handAt(D, o, b), // (shoulder, elbow, wrist)
      E = handAt(D, o, b + 1),
      H0 = handAt(D, o, b + 2),
      l1 = len(sub(E, A)),
      l2 = len(sub(H0, E)),
      // (its hand kept off its shoulder, out to its side: right by it, which way the arm runs turned about in a frame, and
      // the elbow with it)
      hd = e._chd ? e._chd.a : e.a || 0,
      lat = b === 7 ? [-Math.sin(hd), Math.cos(hd), 0] : [Math.sin(hd), -Math.cos(hd), 0],
      d0 = sub(H0, A),
      s0 = dot(d0, lat),
      room = (l1 + l2) * 0.36,
      need = Math.max(0, room * (1 - (len(sub(d0, mul(lat, s0))) / room) ** 2) - s0),
      push = S && S.push ? Math.min(need, (S.push[b] || 0) + (t - S.t) * 30) : need, // (over a few frames: the hand's on the street)
      H = add(H0, mul(lat, push)),
      ax = nrm(sub(H, A)),
      D1 = Math.min(len(sub(H, A)), (l1 + l2) * 0.999),
      along = push > 0 ? (l1 * l1 - l2 * l2 + D1 * D1) / (2 * D1) : dot(sub(E, A), ax),
      out = sub(sub(E, A), mul(ax, dot(sub(E, A), ax))),
      far = push > 0 ? Math.sqrt(Math.max(0, l1 * l1 - along * along)) : len(out);
    N.push[b] = push;
    let dir = nrm(out),
      M = add(A, add(mul(ax, along), mul(dir, far)));
    if (far > 0.01) {
      // which side of the line from shoulder to hand its elbow is on, as a turn from straight up over it (UP) to
      // either side (SD): from where it was toward where it'd be, always over the top and never underneath, and not
      // so far down that it goes into the street
      const up = sub([0, 0, 1], mul(ax, ax[2])),
        upL = len(up);
      if (upL > 0.05) {
        const UP = mul(up, 1 / upL),
          SD = cross(ax, UP),
          side = v => Math.atan2(dot(v, SD), dot(v, UP)),
          // (the nearer its hand is to its shoulder, the straighter up: which way the line between them runs turns right
          // round as the one goes by the other, and an elbow out to a side of it went round with it)
          fold = lyS(0.1, 0.6, D1 / (l1 + l2)),
          to = side(dir) * fold,
          was = S && S.p[b] ? side(S.p[b]) : to,
          low = Math.acos(clamp(((e.z || 0) + 2.2 - A[2] - along * ax[2]) / (far * upL), -1, 1)) * fold,
          w = clamp(was + clamp(to - was, -lim, lim), -low, low);
        dir = add(mul(UP, Math.cos(w)), mul(SD, Math.sin(w)));
        M = add(A, add(mul(ax, along), mul(dir, far)));
      }
    }
    N.p[b] = [...dir];
    for (const [c, from, to] of [
      [b, A, M],
      [b + 1, M, H],
    ]) {
      const T0 = turnOf(c),
        d0 = [...sc3(sub(r[c + 1], r[c]), k)],
        d = sub(to, from),
        T1 = mm(rotTo(mv(T0, d0), d), T0),
        T = S && S.R[c] ? twistOn(S.R[c], T1, d0, d, lim) : T1;
      N.R[c] = [...T];
      // (the hand goes with the forearm, stiffly)
      for (const q of c === b ? [c] : [c, c + 1]) bone(D, o, q, mul3(T, k), from, r[c]);
    }
  }
}
// a zombie knocked off its feet: down as a body goes down (ragdoll.js), and lying as it fell; then, on its back, up
// again as Quaternius' recorded get-up has it (its last moment met by its own standing pose), or on its face, the
// hands it plants (its own pose) taking it from there
const KB = new Float32Array(22 * 12),
  KC = new Float32Array(22 * 12);
// (the recording starts out flat on its back, arms straight out: a crumpled body would spread itself into that star
// first. It lies a moment longer, and goes straight into the part where it draws itself up)
const GU_SKIP = 0.62,
  GU_LATE = 0.18;
function knockPose(e, D, o, MM) {
  // (one of your people who has turned gets up from exactly how they lay: actors/turned.js)
  if (e.lay) {
    getupRows(e, D, o, MM, FK.clips.death, FK.clips.death.dur, KB, e.lay);
    e._rk = e._rk || { left: true, lay: true }; // (no fall of its own to finish)
  } else if (!ragKnock(e, D, o, MM)) return;
  const el = downEl(e),
    GU = FK.clips.getup,
    ct = downReal(e) - (DOWN_T - GU.dur); // (its get-up timed to finish as the game stands it up)
  const rec = e.sup && supOK(e) && ct > GU_LATE;
  if (!rec && el < 0.55) {
    // (lying as it fell)
    if (!e.lay) ragLie(e, D, o, MM, KB, 0);
    return void D.set(KB, o);
  }
  if (rec) {
    getupRows(e, D, o, MM, GU, GU_SKIP + ((ct - GU_LATE) * (GU.dur - GU_SKIP)) / (GU.dur - GU_LATE), KC);
    const wE = lyS2(GU.dur - 0.2, GU.dur, ct); // (at its last, into its own standing pose, already in D)
    if (wE > 0) blendPose(KC, 0, D, o, wE, D, o, MM);
    else D.set(KC, o);
  }
  // it begins to get up: eased out of how it lay into that (inertia.js). From here on, killed or knocked over again, it
  // falls from however far up it is
  if (!e._rk.left || e._rk.lay) e._ease = 0.45;
  e._rk.left = true;
  e._rk.lay = false;
}
const lyS2 = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// the recorded get-up (GU) at time ct, into O: facing the way it'll stand (away from where its head lay), finishing with
// its hips where the game stands it. (at: with its hips there instead)
function getupRows(e, D, o, MM, GU, ct, O, at) {
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    A = fkAlign(MM),
    par = MM.par,
    k = [Math.hypot(D[o], D[o + 4], D[o + 8]), Math.hypot(D[o + 2], D[o + 6], D[o + 10])],
    Hl = r[14][2] * k[1],
    Ry = Rz((e.fallA ?? 0) + Math.PI),
    end = GU.root[GU.root.length - 1];
  fkSnap(FK2, FKR2, GU, Math.min(ct, GU.dur - 0.001), false);
  const sw = mv(Ry, [(FKR2[0] - end[0]) * Hl, (FKR2[1] - end[1]) * Hl, 0]),
    J = [],
    R = [];
  for (let b = 0; b < 22; b++) {
    R[b] = mm(mm(Ry, q9([FK2[b * 4], FK2[b * 4 + 1], FK2[b * 4 + 2], FK2[b * 4 + 3]])), A[b]);
    if (b === 0) J[0] = [at ? at.x : e.x + sw[0], at ? at.y : e.y + sw[1], r[0][2] * k[1] + FKR2[2] * Hl];
    else {
      const d = mv(R[par[b]], sc3(sub(r[b], r[par[b]]), k));
      J[b] = [J[par[b]][0] + d[0], J[par[b]][1] + d[1], J[par[b]][2] + d[2]];
    }
    bone(O, 0, b, mul3(R[b], k), J[b], r[b]);
  }
}
// where one lying as lay (a survivor's _lay) has to be for its get-up to start with its hips where theirs are
export function upFrom(lay) {
  const MM = FIG.models && FIG.models.zombie,
    GU = FK.clips.getup;
  if (!MM || !GU) return [lay.x, lay.y];
  const Hl = MM.rest[14][2] * FIGK * MM.scale,
    z = GU.root[GU.root.length - 1];
  fkSnap(FK2, FKR2, GU, GU_SKIP, false);
  const [x, y] = mv(Rz(lay.yaw), [(FKR2[0] - z[0]) * Hl, (FKR2[1] - z[1]) * Hl, 0]);
  return [lay.x - x, lay.y - y];
}
// one of the dead feeding, as Quaternius' recorded kneeling-at-work goes: down on its knees (its first second), at
// the body (its middle stretch, played back and forth so it never jumps), and up again (its last); facing the body,
// its hips where the game has it, all of it eased in from and out to its own pose (in D)
const KN_DOWN = 1.0,
  KN_A = 1.1,
  KN_B = 5.2,
  KN_UP = 5.35;
function kneelPose(e, D, o, MM) {
  const t = GS.time,
    KN = FK.clips.kneel,
    eat = feeding(e);
  if (eat && e._fkS !== 'eat') {
    e._fkS = 'eat';
    e._fkT = t;
  } else if (!eat && e._fkS === 'eat') {
    if (!(e.riseT > 0)) return void (e._fkS = undefined); // (killed off its knees, or anything else: its own pose)
    e._fkS = 'up';
    e._fkT = t;
  } else if (!eat && !e._fkS) return;
  const u = t - e._fkT;
  let ct, w;
  if (e._fkS === 'eat') {
    const span = KN_B - KN_A,
      v = Math.max(0, u - KN_DOWN) % (2 * span);
    ct = u < KN_DOWN ? u : KN_A + (v < span ? v : 2 * span - v);
    w = lyS2(0, 0.25, u);
  } else {
    const ru = FEED.rise,
      up = (KN.dur - KN_UP) / ru; // (its get-up brought to the game's time for it)
    if (u >= ru) return void (e._fkS = undefined);
    ct = KN_UP + u * up;
    w = 1 - lyS2(ru - 0.2, ru, u);
  }
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    A = fkAlign(MM),
    par = MM.par,
    k = [Math.hypot(D[o], D[o + 4], D[o + 8]), Math.hypot(D[o + 2], D[o + 6], D[o + 10])],
    Hl = r[14][2] * k[1],
    Ry = Rz(e.feedA ?? e.a),
    r0 = KN.root[0];
  fkSnap(FK2, FKR2, KN, Math.min(ct, KN.dur - 0.001), false);
  const sw = mv(Ry, [(FKR2[0] - r0[0]) * Hl, (FKR2[1] - r0[1]) * Hl, 0]),
    J = [],
    R = [];
  for (let b = 0; b < 22; b++) {
    R[b] = mm(mm(Ry, q9([FK2[b * 4], FK2[b * 4 + 1], FK2[b * 4 + 2], FK2[b * 4 + 3]])), A[b]);
    if (b === 0) J[0] = [e.x + sw[0], e.y + sw[1], r[0][2] * k[1] + FKR2[2] * Hl];
    else {
      const d = mv(R[par[b]], sc3(sub(r[b], r[par[b]]), k));
      J[b] = [J[par[b]][0] + d[0], J[par[b]][1] + d[1], J[par[b]][2] + d[2]];
    }
    bone(KC, 0, b, mul3(R[b], k), J[b], r[b]);
  }
  if (w >= 1) D.set(KC, o);
  else blendPose(D, o, KC, 0, w, D, o, MM);
  // its feet stay where they knelt: the walking legs' holds let go
  if (e._flk) for (const L of e._flk) L.on = false;
}
// the dead's own carriage, recorded: CMU's zombie shambles, a drunk's stagger, a man walking on a hurt leg, and
// Quaternius' zombie walk (its dragged leg and all); each of the walking dead given one (a limper its limp, legs and
// all). Its trunk, arms and head as the recording carries them, in step with its legs, hunched as a zombie stands
// when it stands, swiping as recorded when it lunges; its own pose back for a stagger or a scream (a hit knocks it
// back over all of this: flinch.js)
const ZUP = ['zwalk', 'zwalk2', 'drunk', 'shamble', 'zwalk2', 'hurt', 'zwalk', 'shamble', 'zwalk'];
// (how far the arms of each are brought in: fkLegs)
const FLAIL = {
  get(Z) {
    const C = FK.clips;
    return Z === FKC.drunk ? 0.78 : Z === C.shamble ? 0.6 : Z === FKC.hurt ? 0.45 : Z === FKC.limp ? 0.4 : 0.62;
  },
};
function zCarriage(e) {
  if (e.run || e.hunch > 0 || e.shield || e.type !== 'skitter') return null;
  const m = modelOf(e);
  if (m !== 'zombie' && m !== 'gaunt' && m !== 'armored' && m !== 'lean' && m !== 'drag') return null;
  const n = e.limp ? 'limp' : m === 'drag' ? 'hurt' : ZUP[Math.floor(hsh(e.id || 0, 11) * ZUP.length) % ZUP.length];
  return FKC[n] || FK.clips[n];
}
// where the end of a hand (bone b, of the 22) is, as its row in D (at o) has it
const handAt = (D, o, b) => {
  const q = o + b * 12,
    v = REST[b];
  return [0, 1, 2].map(j => D[q + j * 4] * v[0] + D[q + j * 4 + 1] * v[1] + D[q + j * 4 + 2] * v[2] + D[q + j * 4 + 3]);
};
const ZROW = new Float32Array(14 * 12),
  FK3 = new Float32Array(22 * 4),
  FKR3 = new Float32Array(3);
// the recorded legs under a figure whose hips are already placed (row o of D): blended walk to run by its speed, its
// stride shortened for a shamble or drawn stiff for a limp, each foot held where it was put down; above them, its
// recorded carriage, if it has one
function fkLegs(e, D, o, MM) {
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    t = GS.time,
    dt = clamp(t - (e._lgT ?? t), 0, 0.1),
    A = fkAlign(MM),
    par = MM.par,
    D3 = (b, R, J) => bone(D, o, b, mul3(R, k), J, r[b]);
  let R0 = [D[o], D[o + 1], D[o + 2], D[o + 4], D[o + 5], D[o + 6], D[o + 8], D[o + 9], D[o + 10]],
    t0 = [D[o + 3], D[o + 7], D[o + 11]];
  const k = [Math.hypot(R0[0], R0[3], R0[6]), Math.hypot(R0[2], R0[5], R0[8])],
    yaw = Math.atan2(R0[3], R0[0]),
    Hl = r[14][2] * k[1];
  e._lgT = t;
  // how it actually moves (its stride and all, and a hit's shove back, a crowd's jostle: its own going is only
  // part of that), so its legs step with whatever carries it
  {
    const lx = e._lgX ?? e.x,
      ly = e._lgY ?? e.y,
      mx = dt > 0 ? (e.x - lx) / dt : 0,
      my = dt > 0 ? (e.y - ly) / dt : 0,
      ok = Math.hypot(mx, my) < 600, // (not a jump across the map)
      g = Math.min(1, dt * 14);
    e._lgX = e.x;
    e._lgY = e.y;
    e._mvx = (e._mvx ?? e.vx ?? 0) + ((ok ? mx : e.vx || 0) - (e._mvx ?? e.vx ?? 0)) * g;
    e._mvy = (e._mvy ?? e.vy ?? 0) + ((ok ? my : e.vy || 0) - (e._mvy ?? e.vy ?? 0)) * g;
  }
  const vx = e._mvx,
    vy = e._mvy,
    spd = Math.hypot(vx, vy),
    sL = spd / Hl,
    back = spd > 4 && Math.cos(Math.atan2(vy, vx) - yaw) < -0.3,
    run = !!e.run,
    C = FK.clips,
    Z = zCarriage(e),
    ZL = !!Z && (Z === FKC.limp || Z === C.shamble), // the limp and the zombie walk walk their own legs too
    IDL = Z ? C.zidle : C.idle, // (standing, hunched as a zombie stands)
    // (over a few frames: shoved from a stand, its legs were in mid-stride in the next)
    wm0 = clamp((sL - 0.08) / 0.35, 0, 1),
    wMove = (e._wmv = dt > 0 && e._wmv !== undefined ? e._wmv + clamp(wm0 - e._wmv, -dt * 7, dt * 7) : wm0),
    wJ = ZL ? 0 : clamp((sL - 1.6) / 2.0, 0, 1),
    wW = (1 - wJ) * wMove,
    wJog = wJ * wMove,
    LW = ZL ? Z : C.walk,
    aL = ZL ? clamp(Math.sqrt(sL / Z.v), 0.8, 1.5) : 1, // (brought to its pace, half by a longer step)
    shortK = ZL ? aL : run ? 0.8 : 0.9, // a shamble: a little shorter than a man's
    cyc = (wW * ((LW.v * LW.dur) / (LW.ns || 1)) + wJog * C.jog.v * C.jog.dur) * shortK;
  // (its beat, cycles a second. A quick one steps longer rather than quicker still: a brute charging flat out had its legs
  // a blur, four strides a second)
  const beat = cyc > 0.01 ? sL / (cyc / Math.max(wMove, 0.01)) : 0,
    slow = beat > 1.7 ? 1.7 / beat + (1 - 1.7 / beat) * 0.3 : 1;
  e._fph = (e._fph ?? Math.random() * 8) + (back ? -1 : 1) * dt * beat * slow;
  const ph = ((e._fph % 1) + 1) % 1;
  // its carriage: how much of it (eased in and out as it walks, lunges, staggers, is hit)
  if (Z) {
    const want = e.lunge > 0 ? 1 : e.wbT > 0 || e.scrIn > 0 || e.st === 'crouch' ? 0 : 1,
      zk0 = e._zk ?? want;
    e._zk = zk0 + (want - zk0) * Math.min(1, dt * (want < zk0 ? 14 : 4));
  } else e._zk = 0;
  const zk = e._zk;
  if (zk > 0.01) {
    fkSnap(FK2, FKR2, Z, fkT(Z, e._fph), true);
    // standing, its stance; lunging, the recorded swipe (wound up and through over the lunge)
    const mixIn = (c, at, w, loop) => {
      if (w <= 0.001) return;
      fkSnap(FK3, FKR3, c, at, loop);
      for (let b = 0; b < 14; b++) fkMix(FK2, FK3, b, w);
      for (let j = 0; j < 3; j++) FKR2[j] += (FKR3[j] - FKR2[j]) * w;
    };
    mixIn(C.zidle, t + (e.id || 0), 1 - wMove, true);
    // the recorded walkers fling their arms out for balance and swing them as the living do: walking, their arms are
    // brought most of the way in to how the dead stand, hanging and heavy (the walk's swing still in them, smaller)
    const flail = FLAIL.get(Z) ?? 0.5;
    if (flail > 0 && wMove > 0.001) {
      fkSnap(FK3, FKR3, C.zidle, t + (e.id || 0), true);
      for (let b = 6; b < 14; b++) fkMix(FK2, FK3, b, flail * wMove);
    }
    // doing nothing much (actors/idle.js): swaying where it stands, its upper body rolling and lurching as the recorded
    // drunk's does over its planted feet; or up against a window, both hands on the glass, pushing at it
    const I = e.idle,
      swW = eased(e, 'sway', I && I.k === 'sway' ? 1 : 0, 3),
      glW = eased(e, 'glass', I && I.k === 'glass' && I.at ? 1 : 0, 4);
    if (swW > 0.01) mixIn(FKC.drunk, t * 0.85 + (e.id || 0), swW * 0.6 * (1 - wMove), true); // (most of it: its arms still hang, not out for balance)
    if (glW > 0.01) mixIn(C.push, t * 1.2 + (e.id || 0), glW * (1 - wMove), true);
    if (e.lunge > 0) {
      const u = clamp(1 - e.lunge / SWIPE, 0, 1);
      mixIn(C.scratch, 0.4 + u * 0.85, lyS(0, 0.3, u) * (1 - lyS(0.65, 1, u)), false);
    }
    // as recorded from the hips up, the hips where its own pose has them (swaying about there as recorded)
    const Ry = Rz(yaw),
      J = [],
      R = [],
      sw = mv(Ry, [FKR2[0] * Hl, FKR2[1] * Hl, 0]),
      // and its own way of carrying that, the dead's: bent forward from the waist, more or less, one shoulder dropped,
      // its head hung over to a side; and each step falls onto its weak leg, the whole trunk pitching with it
      id = e.id || 0,
      side = hsh(id, 21) < 0.5 ? -1 : 1,
      fallW = Math.max(0, Math.sin(2 * Math.PI * (ph + (side > 0 ? 0.05 : 0.55)))) * wMove,
      hunch = 0.1 + 0.26 * hsh(id, 22) + 0.1 * fallW,
      slump = side * (0.05 + 0.1 * hsh(id, 23)) + side * 0.07 * fallW,
      loll = (hsh(id, 24) - 0.5) * 0.7 + 0.08 * Math.sin(2 * Math.PI * ph + id),
      calm = 1 - (e.lunge > 0 ? 1 : 0) * 0.6;
    // (what its own pose would reach with, its arms up for you as it nears: where the hands are, before the carriage)
    const near = e.lunge > 0 || !GS.P ? 0 : clamp((150 - Math.hypot(GS.P.x - e.x, GS.P.y - e.y)) / 80, 0, 1),
      rw = eased(e, 'rch', e.aw > 0 ? near : 0, 4),
      own = rw > 0.02 ? [9, 13].map(b => handAt(D, o, b)) : null;
    for (let b = 0; b < 14; b++) {
      R[b] = mm(mm(Ry, q9([FK2[b * 4], FK2[b * 4 + 1], FK2[b * 4 + 2], FK2[b * 4 + 3]])), A[b]);
      const lf = b === 0 ? 0 : b === 1 ? 0.35 : b === 2 ? 0.7 : 1;
      if (lf) {
        // (the arms hang from the bent trunk: they take less of it. The head comes up some of the way, to look)
        const w =
          lf *
          calm *
          (b === 7 || b === 11 ? 0.35 : b === 8 || b === 9 || b === 12 || b === 13 ? 0.2 : b === 5 ? 0.75 : 1);
        R[b] = mm(
          mm(mm(Ry, mm(Ryb(hunch * w), Rxb(slump * w + (b === 5 ? loll : b === 4 ? loll * 0.4 : 0)))), Rz(-yaw)),
          R[b]
        );
      }
      if (b === 0)
        J[0] = add(add(mv(R0, r[0]), t0), sw); // (R0 scaled: the row maps rest to the street)
      else {
        const pj = par[b],
          d = mv(R[pj], sc3(sub(r[b], r[pj]), k));
        J[b] = [J[pj][0] + d[0], J[pj][1] + d[1], J[pj][2] + d[2]];
      }
      bone(ZROW, 0, b, mul3(R[b], k), J[b], r[b]);
    }
    // near you, its arms come up for you (one before the other), its elbows out and down
    if (own)
      for (const [i, ub] of [
        [0, 7],
        [1, 11],
      ]) {
        const w = clamp(rw * 1.5 - (hsh(id, 25) < 0.5 ? i : 1 - i) * 0.5, 0, 1);
        if (w <= 0.01) continue;
        const sd = i ? -1 : 1,
          tg = lerp3(handAt(ZROW, 0, ub + 2), own[i], w * 0.9),
          [Rf, wr] = limb(ZROW, 0, ub, ub + 1, R[3], J[ub], tg, mv(Ry, [-0.2, sd * 0.7, -0.7]), k, [R[ub], R[ub + 1]]);
        bone(ZROW, 0, ub + 2, mul3(slerpR(Rf, R[ub + 2], 0.35), k), wr, r[ub + 2]);
      }
    if (zk > 0.995) for (let i = 0; i < 14 * 12; i++) D[o + i] = ZROW[i];
    else blendPose(D, o, ZROW, 0, zk, D, o, MM, 14);
    R0 = [D[o], D[o + 1], D[o + 2], D[o + 4], D[o + 5], D[o + 6], D[o + 8], D[o + 9], D[o + 10]];
    t0 = [D[o + 3], D[o + 7], D[o + 11]];
    // its head, for the eyes the flashlight catches (as poseZombie keeps it)
    if (zk > 0.5 && !e.headless) {
      const Rh = R[5],
        hc = add(J[5], mv(Rh, sc3(mul(sub(MODEL_END[5], r[5]), 0.55), k)));
      e.__hx = e.__lhx = hc[0];
      e.__hy = e.__lhy = hc[1] - hc[2] * TILT;
      e.__ha = Math.atan2(Rh[3], Rh[0]);
    }
  }
  FKQ.fill(0);
  FKR.fill(0);
  fkAdd(IDL, t + (e.id || 0), 1 - wMove, true);
  fkAdd(LW, fkT(LW, e._fph), wW, true);
  fkAdd(C.jog, ((ph + C.jog.ph0) % 1) * C.jog.dur, wJog, true);
  fkNorm(FKQ);
  fkSnap(FK2, FKR2, IDL, t + (e.id || 0), true);
  if (wMove > 0) for (let b = 14; b < 22; b++) fkMix(FKQ, FK2, b, 1 - shortK);
  // a lame leg (its right) barely bends: dragged, or swung stiff (a recorded limp limps of itself)
  const lame = ZL ? 0 : e.kind === 'drag' ? 0.75 : e.limp && !run ? 0.55 : 0;
  if (lame) for (let b = 14; b < 18; b++) fkMix(FKQ, FK2, b, lame);
  const J = [],
    R = [];
  for (const b of [14, 15, 16, 17, 18, 19, 20, 21]) {
    R[b] = Array.from(mm(mm(Rz(yaw), q9([FKQ[b * 4], FKQ[b * 4 + 1], FKQ[b * 4 + 2], FKQ[b * 4 + 3]])), A[b]));
    const pj = par[b];
    if (pj === 0)
      J[b] = [
        R0[0] * r[b][0] + R0[1] * r[b][1] + R0[2] * r[b][2] + t0[0],
        R0[3] * r[b][0] + R0[4] * r[b][1] + R0[5] * r[b][2] + t0[1],
        R0[6] * r[b][0] + R0[7] * r[b][1] + R0[8] * r[b][2] + t0[2],
      ];
    else {
      const d = mv(R[pj], sc3(sub(r[b], r[pj]), k));
      J[b] = [J[pj][0] + d[0], J[pj][1] + d[1], J[pj][2] + d[2]];
    }
    D3(b, R[b], J[b]);
  }
  // the feet held where they were put down
  const stK = ZL ? (Z.st ?? MOTION.shamble.st) : (1 - wJ) * MOTION.walk.st + wJ * MOTION.jog.st,
    lk = e._flk || (e._flk = [footAt(), footAt()]),
    Rp = Rz(yaw);
  for (const [i, ti] of [
    [0, 14],
    [1, 18],
  ]) {
    const L = lk[i],
      fp = ((((back ? 1 - ph : ph) + i * 0.5) % 1) + 1) % 1,
      fs = clamp(0.5 + (fp / stK - 0.5) / slow, -1, 2), // (how far through its stand: stepping longer, it's down for less of the stride)
      down = wMove < 0.05 ? true : fs >= 0 && fs < 1,
      ank = J[ti + 2],
      // (a hold let go, or eased in or out, eases the foot over a few frames, as the hero's do)
      free = () => {
        L.on = false;
        L.rx += L.px || 0;
        L.ry += L.py || 0;
        L.pw = L.px = L.py = 0;
      };
    settle(L, dt);
    if (!down) {
      if (L.on) free();
    } else if (!L.on) {
      L.on = true;
      L.x = ank[0];
      L.y = ank[1];
      L.pw = 0;
    }
    let ox = 0,
      oy = 0;
    if (L.on) {
      if (Math.hypot(L.x - ank[0], L.y - ank[1]) > 0.45 * Hl) free();
      else {
        // (flat out, faster than a leg can swing back: its feet are let slide under it, no one could see)
        const w =
            wMove < 0.05
              ? 1
              : clamp(Math.min(fs, 1 - fs) / (slow < 1 ? 0.3 : 0.12), 0, 1) * clamp(1 - (0.8 - slow) * 8, 0, 1),
          dw = (L.pw || 0) - w;
        L.rx += dw * (L.x - ank[0]);
        L.ry += dw * (L.y - ank[1]);
        L.pw = w;
        ox = L.px = (L.x - ank[0]) * w;
        oy = L.py = (L.y - ank[1]) * w;
      }
    }
    // (a giant down in his knees: his feet as high as they'd be if he weren't)
    const up = e._gb ? Math.max(0, e._gb.v[3]) * Hl : 0,
      floor = r[ti + 2][2] * k[1] * 0.9;
    // the ground under the foot: never through it (its hips may have sunk in a lurch)
    const tg = [ank[0] + ox + L.rx, ank[1] + oy + L.ry, Math.max(ank[2] + up, floor)],
      mid = mul(add(J[ti], ank), 0.5),
      [, E] = limb(
        D,
        o,
        ti,
        ti + 1,
        Rp,
        J[ti],
        softReach(J[ti], tg, segL(ti, ti + 1, MODEL_END[ti + 1], k), 0.9),
        kneeTo(J[ti + 1], mid, yaw, Hl),
        k,
        [R[ti], R[ti + 1]]
      );
    D3(ti + 2, R[ti + 2], E);
    D3(ti + 3, R[ti + 3], add(E, mv(R[ti + 2], sc3(sub(r[ti + 3], r[ti + 2]), k))));
  }
}
let POSE = poseFig;

// ---------- which figures draw in 3D ----------
// the model each of the dead is drawn with: by its type, its special kind or its elite trait
export function modelOf(e) {
  if (e.hand3d) return 'hand';
  if (e.pk3d) return e.pk3d;
  if (e.c3d) return e.c3d; // a giant in 3D: the Fire Chief, Roadkill (drawGiant3D)
  if (e.veh3d) return e.veh3d;
  if (e.hero3d) return 'hero';
  if (e.holder) return e.gm;
  switch (e.type) {
    case 'wasp':
      return 'spitter';
    case 'flower':
      return 'screamer';
    case 'beetle':
      return 'brute';
    case 'hopper':
      return 'hopper';
    case 'mini':
      return 'zombie';
    case 'hound':
      return 'dog';
    case 'egg':
      return 'egg';
    case 'skitter': {
      if (e.shield) return 'riot';
      const k = e.kind,
        t = e.trait;
      if (k)
        return k === 'climb'
          ? 'lean'
          : k === 'spore'
            ? 'bloat'
            : k === 'drag'
              ? 'drag'
              : k === 'moth'
                ? 'gaunt'
                : 'zombie';
      return t === 'runner' ? 'lean' : t === 'armored' ? 'armored' : 'zombie';
    }
  }
  return null;
}
// an act's own follow-through: the act a giant has only just finished (s seconds since), and nothing else since. (He's
// left busy for a while after any blow: his last act's name alone had him fling his spade up again after a slam)
const followed = (e, s) => (e.st === 'move' && e._actT !== undefined && GS.time - e._actT < s ? e.act : null);
// what a giant's body does with all that, not his arms alone: how far he leans in (and back), turns at the waist (to
// his right, +), tips to a side, sinks into his knees, and shifts his weight ahead over his feet (parts of his hips'
// height). He draws back and rises before a blow, comes down and in behind it, and is left hunched over it after;
// each on a spring, a blow's stiff
function giantPose(e, t) {
  const st = e.st,
    act = st === 'act' ? e.act : null,
    after = followed(e, e.act === 'shovel' ? 0.55 : 0.95),
    wind = clamp(e.wind || 0, 0, 1),
    claw = clamp(e.claw || 0, 0, 1),
    heave = Math.sin(t * 7);
  if (e.stunT > 0) return [0.42, 0.12 * Math.sin(t * 2.6), 0.16 * Math.sin(t * 1.9), 0.16, 0, 45];
  if (st === 'chop' || st === 'gslam' || act === 'line')
    return e.stT > (st === 'chop' ? 0.15 : 0.12)
      ? [-0.36, 0.3, 0.06, 0.05, -0.12, 110] // back on his heels, turned from it, all of him stretched up under it
      : [0.85, -0.12, 0, 0.24, 0.17, 520]; // and down through it: hips dropped, his back bent over the blow
  if (e.stuckT > 0) return [0.62 + 0.1 * heave, 0.08, 0.06 * heave, 0.2 - 0.05 * heave, -0.05, 150];
  if (st === 'crouch') return [0.6, 0, 0, 0.1, -0.08, 160];
  if (e.z > 2) return [0.55, 0, 0, 0, 0, 140];
  if (st === 'rear' || st === 'roar') return [-0.36, 0.06 * Math.sin(t * 9), 0, 0.04, -0.05, 70];
  if (st === 'inhale') return [-0.3, 0, 0, 0.02, -0.04, 40];
  if (st === 'brace') return [0.4, 0.4, 0, 0.2, -0.1, 90];
  if (st === 'rush' || st === 'charge') return [0.52, 0.12, 0, 0.12, 0.06, 90];
  if (st === 'sprint' || act === 'bolt') return [0.34, 0, 0, 0.07, 0.04, 70];
  if (st === 'pswing') {
    return [-0.26, -0.15, 0, 0.15, -0.1, 160]; // (whirling round with it, hung back off its weight)
  }
  if (act === 'hook' || act === 'spear') return [0.1, 0.65, 0.05, 0.18, -0.13, 110];
  if (after === 'hook' || after === 'spear') return [0.6, -0.45, 0, 0.24, 0.18, 420];
  if (act === 'shovel') return [0.68, 0.12, 0, 0.22, 0.1, 130];
  if (after === 'shovel') return [-0.14, -0.5, 0, 0.04, 0, 300];
  if (act === 'rip') return [0.52 + 0.12 * heave, 0.1, 0, 0.23 - 0.05 * heave, 0, 110];
  if (e.recT > 0.25) return [0.66 + 0.06 * Math.sin(t * 5), 0.06, 0, 0.2, 0.05, 60]; // (over it still, his breath heaving)
  if (claw > 0) return [0.34, lerp(0.75, -0.8, claw), lerp(-0.1, 0.12, claw), 0.16, 0.12 * claw, 420];
  if (wind > 0) return [-0.06 * wind, 0.75 * wind, 0.08 * wind, 0.13 * wind, -0.1 * wind, 130];
  // walking, he rocks from foot to foot, heavy; standing, he breathes
  const s = (e.stride || 0) * Math.PI * 2,
    mv = clamp(Math.hypot(e.vx || 0, e.vy || 0) / 40, 0, 1);
  return [
    0.1 + 0.035 * Math.sin(2 * s) * mv + 0.02 * Math.sin(t * 1.7) * (1 - mv),
    0.12 * Math.sin(s) * mv,
    0.085 * Math.cos(s) * mv,
    0.03 + 0.022 * Math.sin(2 * s + 1) * mv,
    0,
    90,
  ];
}
// ---- the men among the bosses, posed by recordings (what each does when: boss-moves.js) ----
// The hips lead, the arms follow, the head of the axe last. From one thing to the next his whole trunk and both arms are
// eased across. His legs stay his own (fkLegs)
const GQ = new Float32Array(88),
  GQ2 = new Float32Array(88),
  GRt = new Float32Array(3),
  GRt2 = new Float32Array(3);
// (his hands' own way with a thing: the hole of his fist, where it is and which way it runs, in his rest)
function gripOf(MM, hk) {
  if (MM.gripHk) return MM.gripHk;
  const r0 = REST,
    m0 = MODEL_END;
  REST = MM.rest14;
  MODEL_END = MM.ends14;
  const G = [gripRest(5, 1, hk), gripRest(7, -1, hk)].map(g => ({ c: Array.from(g.c), b: Array.from(g.b) }));
  REST = r0;
  MODEL_END = m0;
  return (MM.gripHk = G);
}
// a turn toward the way b from a, no further than `most`
const turnTo = (a, b, most) => {
  const ax = cross(a, b),
    s = len(ax),
    th = Math.atan2(s, dot(a, b));
  return s < 1e-5 ? I3() : rotA(mul(ax, 1 / s), Math.min(th, most));
};
// how near one straight thing (a to b) comes to another (c to d), and which way it's off it there
function nearest(a, b, c, d) {
  let best = 1e9,
    v = [0, 0, 1];
  const q = sub(d, c),
    l2 = dot(q, q);
  for (let i = 0; i <= 14; i++) {
    const p = lerp3(a, b, i / 14),
      w = sub(p, add(c, mul(q, clamp(dot(sub(p, c), q) / l2, 0, 1)))),
      m = len(w);
    if (m < best) {
      best = m;
      v = w;
    }
  }
  return [best, v];
}
function giantFK(e, D, o, MM) {
  const G = GIANT3D[giantKey(e)],
    A = e._ax,
    key = giantKey(e),
    M = giantMove(e, GS.time, key, fkT);
  REST = MM.rest;
  MODEL_END = MM.ends;
  const r = REST,
    AL = fkAlign(MM),
    par = MM.par,
    k = [Math.hypot(D[o], D[o + 4], D[o + 8]), Math.hypot(D[o + 2], D[o + 6], D[o + 10])],
    Hl = r[14][2] * k[1],
    yaw = A.yaw,
    F = [Math.cos(yaw), Math.sin(yaw), 0],
    Rt = [-F[1], F[0], 0],
    t = GS.time,
    S =
      e._gf && t - e._gf.t < 0.4 && t >= e._gf.t
        ? e._gf
        : (e._gf = { t, id: null, q: new Float32Array(88), rt: new Float32Array(3), a: {} }),
    dt = Math.min(0.05, t - S.t),
    GB = e._gb ? e._gb.v : [0, 0, 0, 0, 0];
  S.t = t;
  // the recording's moment (and standing still, how he stands)
  fkSnap(GQ, GRt, M.c, M.t, !!M.loop);
  if (M.still) {
    const w = 1 - clamp((Math.hypot(e._mvx ?? e.vx ?? 0, e._mvy ?? e.vy ?? 0) / Hl - 0.08) / 0.5, 0, 1);
    if (w > 0) {
      fkSnap(GQ2, GRt2, M.still, t, true);
      for (let b = 0; b < 14; b++) fkMix(GQ, GQ2, b, w);
      for (let j = 0; j < 3; j++) GRt[j] += (GRt2[j] - GRt[j]) * w;
    }
  }
  if (M.arms) {
    // (his arms as another recording has them: both hands on the spade as he walks)
    fkSnap(GQ2, GRt2, M.arms.c, M.arms.t, false);
    for (let b = 6; b < 14; b++) fkMix(GQ, GQ2, b, 1);
  }
  if (M.soft) {
    // (his trunk only part of the way with it: he has thirty pounds of axe in the other hand)
    fkSnap(GQ2, GRt2, FK.clips.idle, t, true);
    for (let b = 0; b < 6; b++) fkMix(GQ, GQ2, b, M.soft);
  }
  if (S.id !== M.id) {
    S.from = S.id === null ? null : { q: S.q.slice(), rt: S.rt.slice(), a: { ...S.a } };
    S.id = M.id;
    S.t0 = t;
    // (and the further his arms have to go to it, the longer it takes: a great arm isn't across him in a couple of frames)
    let far = 0;
    for (const b of [7, 8, 11, 12]) {
      let d = 0;
      for (let j = 0; j < 4; j++) d += GQ[b * 4 + j] * S.q[b * 4 + j];
      far = Math.max(far, 2 * Math.acos(Math.min(1, Math.abs(d))));
    }
    S.fade = Math.max(M.fade || 0.2, Math.min(0.36, far / 7));
  }
  const w0 = S.from ? clamp((t - S.t0) / S.fade, 0, 1) : 1,
    w = w0 * w0 * (3 - 2 * w0);
  if (w < 1) {
    // (each turned the shorter way as it begins, and the same way round to the end: an arm half a turn away from where
    // it's going was thrown over to the other side as the shorter way changed)
    const was = S.from.to,
      to = (S.from.to = new Float32Array(56));
    for (let b = 0; b < 14; b++) {
      const F0 = was || S.from.q;
      let d = 0;
      for (let j = 0; j < 4; j++) d += GQ[b * 4 + j] * F0[b * 4 + j];
      for (let j = 0; j < 4; j++) to[b * 4 + j] = d < 0 ? -GQ[b * 4 + j] : GQ[b * 4 + j];
    }
    GQ.set(to);
    for (let b = 0; b < 14; b++) fkTurn(GQ, S.from.q, b, 1 - w);
    for (let j = 0; j < 3; j++) GRt[j] += (S.from.rt[j] - GRt[j]) * (1 - w);
  }
  S.q.set(GQ);
  S.rt.set(GRt);
  // what goes with it, eased across the same way
  const V = {
      yaw: M.yaw || 0,
      lean: M.lean ?? 0.5,
      tw: M.tw ?? 0.5,
      aw: M.aw ?? 0.5,
      two: M.haft ? M.haft[4] : 0,
      u: M.haft ? M.haft[2] : (M.u ?? 2),
      g: M.haft ? M.haft[3] - M.haft[2] : 0,
      ar: M.arm && M.arm.r ? 1 : 0,
      al: M.arm && M.arm.l ? 1 : 0,
    },
    put = n => (S.a[n] = w < 1 ? lerp(S.from.a[n] ?? V[n], V[n], w) : V[n]);
  for (const n of ['yaw', 'lean', 'tw', 'aw', 'two', 'ar', 'al']) put(n);
  for (const sd of ['r', 'l']) {
    const T = M.arm && M.arm[sd];
    if (T) {
      const P = S['p' + sd] || (S['p' + sd] = T.slice());
      for (let i = 0; i < 3; i++)
        P[i] += (T[i] - P[i]) * (S.a['a' + sd] < 0.05 ? 1 : M.arm.now ? 1 : 1 - Math.exp(-14 * dt));
    }
  }
  // his trunk, neck and arms as recorded, over his hips where the fight has them; his own weight put into it on top
  const Ry = Rz(yaw + S.a.yaw),
    J = [],
    R = [],
    sw = mv(Ry, [GRt[0] * Hl, GRt[1] * Hl, GRt[2] * Hl]),
    W = b => (b === 0 ? 0 : b === 1 ? 0.4 : b === 2 ? 0.75 : 1);
  const row = [D[o], D[o + 1], D[o + 2], D[o + 4], D[o + 5], D[o + 6], D[o + 8], D[o + 9], D[o + 10]];
  for (let b = 0; b < 14; b++) {
    R[b] = mm(mm(Ry, q9([GQ[b * 4], GQ[b * 4 + 1], GQ[b * 4 + 2], GQ[b * 4 + 3]])), AL[b]);
    const lf = W(b);
    if (lf) {
      const f = lf * (b > 6 && b !== 10 ? S.a.aw : b === 5 ? 0.6 : 1);
      R[b] = mm(mm(mm(Rz(yaw), mm(Ryb(GB[0] * S.a.lean * f), Rxb(GB[2] * f))), Rz(GB[1] * S.a.tw * lf - yaw)), R[b]);
    }
    if (b === 0) J[0] = add(add(mv(row, r[0]), [D[o + 3], D[o + 7], D[o + 11]]), sw);
    else {
      const d = mv(R[par[b]], sc3(sub(r[b], r[par[b]]), k));
      J[b] = add(J[par[b]], d);
    }
  }
  // a hand put somewhere of its own (over the recording)
  const L0 = len(sc3(sub(r[8], r[7]), k)) + len(sc3(sub(r[9], r[8]), k)),
    reach = (ub, sd, tg, pole) => {
      const [Rf, wr] = limb(D, o, ub, ub + 1, R[3], J[ub], tg, pole, k, [R[ub], R[ub + 1]]),
        R1 = [
          D[o + ub * 12],
          D[o + ub * 12 + 1],
          D[o + ub * 12 + 2],
          D[o + ub * 12 + 4],
          D[o + ub * 12 + 5],
          D[o + ub * 12 + 6],
          D[o + ub * 12 + 8],
          D[o + ub * 12 + 9],
          D[o + ub * 12 + 10],
        ];
      const turn = mm(Rf, [
        R[ub + 1][0],
        R[ub + 1][3],
        R[ub + 1][6],
        R[ub + 1][1],
        R[ub + 1][4],
        R[ub + 1][7],
        R[ub + 1][2],
        R[ub + 1][5],
        R[ub + 1][8],
      ]);
      R[ub] = [
        R1[0] / k[0],
        R1[1] / k[0],
        R1[2] / k[1],
        R1[3] / k[0],
        R1[4] / k[0],
        R1[5] / k[1],
        R1[6] / k[0],
        R1[7] / k[0],
        R1[8] / k[1],
      ];
      R[ub + 2] = mm(turn, R[ub + 2]);
      R[ub + 1] = Rf;
      J[ub + 1] = add(J[ub], mv(R[ub], sc3(sub(r[ub + 1], r[ub]), k)));
      J[ub + 2] = wr;
    },
    poleOf = (sd, up) => nrm(add(add(mul(F, -0.35), mul(Rt, sd * 0.75)), [0, 0, up ? -0.35 : -0.6]));
  for (const [ub, sd, n] of [
    [7, 1, 'r'],
    [11, -1, 'l'],
  ]) {
    const a = S.a['a' + n],
      P = S['p' + n];
    if (!(a > 0.01) || !P) continue;
    const tg = add(J[ub], mul(add(add(mul(F, P[0]), mul(Rt, sd * P[1])), [0, 0, P[2]]), L0));
    reach(ub, sd, lerp3(J[ub + 2], tg, a), poleOf(sd, P[2] > -0.2));
  }
  const s = FIGK * G.k;
  // what he holds: by both hands, along the line through them; by his right alone, as his forearm carries it
  const has = !(e.dying > 0.2),
    [Gr, Gl] = gripOf(MM, G.grip),
    hole = (hb, g) => add(J[hb], mv(R[hb], sc3(sub(g.c, r[hb]), k)));
  let hr = hole(9, Gr);
  const hl = hole(13, Gl);
  let X, Zt;
  // X: from its butt to its head
  if (M.rec) {
    const d = mul(sub(hr, hl), M.rec);
    X = nrm(d);
    V.g = clamp(len(d) / s, 6, 15);
  } else if (M.haft) {
    const a = yaw + (M.haft[0] * Math.PI) / 180,
      p = (M.haft[1] * Math.PI) / 180;
    X = [Math.cos(p) * Math.cos(a), Math.cos(p) * Math.sin(a), Math.sin(p)];
  } else {
    // (as his forearm swings: level with the arm hanging, the head coming up as the hand goes forward)
    const fa = sub(J[9], J[8]),
      p = clamp(0.8 * Math.atan2(dot(fa, F), Math.max(0.2 * len(fa), -fa[2])), -0.5, 0.95) - (M.dip || 0);
    X = [Math.cos(p) * F[0], Math.cos(p) * F[1], Math.sin(p)];
  }
  // (kept in his own frame, so it eases with him as he turns)
  const toL = v => [v[0] * F[0] + v[1] * F[1], v[0] * Rt[0] + v[1] * Rt[1], v[2]],
    toW = v => [v[0] * F[0] + v[1] * Rt[0], v[0] * F[1] + v[1] * Rt[1], v[2]],
    // (from the way it points to the way it should, at a speed an arm could, once something new's begun; and, when it
    // has caught up, just as that has it. Right about, it goes on round the way it started)
    ease = (n, b) => {
      const V = S[n];
      if (!V || !(S.from || V.lag)) return (S[n] = { v: Array.from(b), lag: false }).v;
      if (V.id !== S.id + S.t0) {
        V.id = S.id + S.t0;
        V.lag = true;
        V.ax = null;
      }
      if (!V.lag) return (V.v = Array.from(b));
      const th = Math.acos(clamp(dot(V.v, b), -1, 1)),
        step = Math.min(
          th,
          15 * clamp((t - S.t0) / 0.07, 0.25, 1) * clamp((S.near ?? 9) / 5 - 0.5, 0.3, 1) * dt,
          Math.max(th * 0.4, 0.03)
        );
      if (th < 0.03 || th - step < 0.02) {
        V.lag = false;
        return (V.v = Array.from(b));
      }
      let ax = cross(V.v, b);
      if (len(ax) < 0.4 && th > 2) ax = V.ax || (n === 'H' ? cross(V.v, [0.5, 0, 1]) : ax);
      ax = nrm(ax);
      V.ax = Array.from(ax);
      return (V.v = Array.from(nrm(mv(rotA(ax, step), V.v))));
    };
  let Xl = ease('H', toL(X));
  put('u');
  put('g');
  // (its edge: led by the swing, one way round or the other; or the way it falls, over the top and down)
  const hz = Math.hypot(Xl[0], Xl[1]) || 1,
    [ea, ep] =
      M.haft && !M.rec
        ? [(M.haft[0] * Math.PI) / 180, (M.haft[1] * Math.PI) / 180]
        : [Math.atan2(Xl[1], Xl[0]), Math.atan2(Xl[2], hz)];
  Zt = M.edge
    ? [Xl[1] * M.edge, -Xl[0] * M.edge, 0]
    : [Math.sin(ep) * Math.cos(ea), Math.sin(ep) * Math.sin(ea), -Math.cos(ep)];
  let Zl = ease('E', Zt);
  Zl = nrm(sub(Zl, mul(Xl, dot(Zl, Xl))));
  // (into the street no deeper than its blade: tilted up out of it; or, stood nearly upright and leant on, up through
  // his hands)
  let slide = 0;
  const over = (G.len - S.a.u) * s,
    low = (G.sink - hr[2]) / over;
  if (over > 0 && Xl[2] < low && low < 0.9) {
    const up = clamp((-Xl[2] - 0.72) / 0.12, 0, 1),
      z = lerp(low, Xl[2], up),
      h = Math.hypot(Xl[0], Xl[1]) || 1e-3,
      c = Math.sqrt(Math.max(0, 1 - z * z)) / h;
    slide = Math.max(0, over - (G.sink - hr[2]) / z) / s;
    if (up < 1) Xl = [Xl[0] * c, Xl[1] * c, z];
  }
  X = toW(Xl);
  // each fist closed on it: the forearm turned about its length some of the way, the wrist the rest
  const fist = (hb, g) => {
    const fa = nrm(sub(J[hb], J[hb - 1])),
      b0 = nrm(mv(R[hb], sc3(g.b, k))),
      p1 = nrm(sub(b0, mul(fa, dot(b0, fa)))),
      p2 = nrm(sub(X, mul(fa, dot(X, fa)))),
      th = Math.atan2(dot(cross(p1, p2), fa), dot(p1, p2));
    R[hb - 1] = mm(rotA(fa, th * 0.6), R[hb - 1]);
    R[hb] = mm(rotA(fa, th), R[hb]);
    R[hb] = mm(turnTo(nrm(mv(R[hb], sc3(g.b, k))), X, 1.25), R[hb]);
  };
  if (has) {
    fist(9, Gr);
    hr = hole(9, Gr);
    // (never through himself: where it would cut across his chest or his head on its way from one place to another, his
    // hand goes out with it, round himself)
    // (beginning before it gets there, so it's a curve and not a jolt)
    let at = hr;
    for (let i = 0; i < 4; i++) {
      const [d, v] = nearest(add(at, mul(X, -S.a.u * s)), add(at, mul(X, (G.len - S.a.u) * s)), J[0], J[5]),
        r = 9 * k[0],
        f = (((r - d) / r) ** 1.5 * 8 * k[0]) / (i + 1);
      if (!i && dt > 0) S.near = d / k[0]; // (and it goes round slower while it's by him: ease)
      if (d >= r - 0.1) break;
      at = add(at, mul(nrm(add(mul(v, 1 / Math.max(d, 0.5)), mul(F, 0.9 * (1 - d / r)))), f));
    }
    const po = S.po || (S.po = [0, 0, 0]),
      want = toL(sub(at, hr)),
      way = sub(want, po),
      // (out round himself quickly, and back in at leisure; and passing him on the other side, over to it, not in a frame)
      pk = Math.min(1 - Math.exp(-(len(want) > len(po) ? 42 : 10) * dt), (260 * k[0] * dt) / (len(way) || 1));
    for (let i = 0; i < 3; i++) po[i] += way[i] * pk;
    if (len(po) > 0.05) {
      reach(7, 1, add(J[9], toW(po)), nrm(sub(J[8], mul(add(J[7], J[9]), 0.5))));
      fist(9, Gr);
      hr = hole(9, Gr);
    }
    const two = S.a.two;
    if (two > 0.01) {
      // (his left where the haft is; and if it can't get there, his right brings the haft to it)
      for (let i = 0; i < 4; i++) {
        const at = add(hr, mul(X, S.a.g * s)),
          pole = nrm(sub(J[12], mul(add(J[11], J[13]), 0.5)));
        fist(13, Gl);
        reach(11, -1, lerp3(J[13], sub(at, sub(hole(13, Gl), J[13])), two), pole);
        fist(13, Gl);
        const d = mul(sub(hole(13, Gl), at), clamp((two - 0.4) / 0.6, 0, 1) ** 2); // (more as his left takes hold of it)
        if (len(d) < 0.25) continue;
        reach(7, 1, add(J[9], mul(d, 0.8)), nrm(sub(J[8], mul(add(J[7], J[9]), 0.5))));
        fist(9, Gr);
        hr = hole(9, Gr);
      }
    }
  }
  // his elbows, about the line from shoulder to hand: carried round at a speed a big man's could be, never flicked over
  // to the other side in a frame (whatever has moved the hand; the hand stays where it is)
  for (const ub of [7, 11]) {
    const sh = J[ub],
      ax = nrm(sub(J[ub + 2], sh)),
      out = sub(J[ub + 1], sh),
      flat = v => sub(v, mul(ax, dot(v, ax))),
      now = flat(out),
      K = S.el || (S.el = {});
    if (len(now) < 1) continue; // (straight: there's no side to it)
    const p = K[ub] && flat(toW(K[ub]));
    if (p && len(p) > 0.2) {
      const a = nrm(p),
        b = nrm(now),
        th = Math.atan2(dot(cross(a, b), ax), dot(a, b)),
        most = 14 * dt;
      if (Math.abs(th) > most) {
        const T = rotA(ax, clamp(th, -most, most) - th);
        R[ub] = mm(T, R[ub]);
        R[ub + 1] = mm(T, R[ub + 1]);
        J[ub + 1] = add(sh, mv(T, out));
      }
    }
    K[ub] = toL(nrm(flat(sub(J[ub + 1], sh))));
  }
  for (let b = 0; b < 14; b++) bone(D, o, b, mul3(R[b], k), J[b], r[b]);
  // where it all is, for what hangs off him
  A.two = S.a.two;
  A.prop = has;
  const u = S.a.u + slide,
    butt = [0, 1, 2].map(i => hr[i] - X[i] * u * s);
  A.X = Array.from(X);
  A.Z = Array.from(toW(Zl));
  A.foot = butt;
  if (key === 'pz') {
    // (the pole is modelled from its wheels up, and it's held by the other end)
    A.foot = [0, 1, 2].map(i => butt[i] + X[i] * POLE * s);
    A.X = A.X.map(v => -v);
  }
  // (his two fists on it, and how near: the tests ask)
  A.hands = [hr, hole(13, Gl)].map(v => Array.from(v));
  A.haft = {
    butt,
    X: Array.from(X),
    u: [u, u + S.a.g].map(v => v * s),
    palm: [9, 13].map((b, i) => Array.from(nrm(mv(R[b], sc3((i ? Gl : Gr).b, k))))),
  };
  e._bm = D.slice(o + 3 * 12, o + 4 * 12);
  if (G.burn)
    e._burn = G.burn.map(([b, x, y, z]) => {
      const v = add(J[b], mv(R[b], sc3(sub([x, y, z], r[b]), k)));
      return [v[0], v[1] - v[2] * TILT];
    });
  if (!e.headless) {
    const hc = add(J[5], mv(R[5], sc3(mul(sub(MODEL_END[5], r[5]), 0.55), k)));
    e.__hx = e.__lhx = hc[0];
    e.__hy = e.__lhy = hc[1] - hc[2] * TILT;
    e.__ha = Math.atan2(R[5][3], R[5][0]);
  }
}
function giantBody(e) {
  const t = GS.time,
    T = giantPose(e, t),
    B = e._gb && t - e._gb.t < 0.4 && t >= e._gb.t ? e._gb : (e._gb = { v: T.slice(0, 5), d: [0, 0, 0, 0, 0], t }),
    dt = Math.min(0.05, t - B.t),
    n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n,
    c = 1.5 * Math.sqrt(T[5]); // (short of dead: it carries past a little and settles, as weight does)
  B.t = t;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < 5; i++) {
      B.d[i] += ((T[i] - B.v[i]) * T[5] - B.d[i] * c) * h;
      B.v[i] += B.d[i] * h;
    }
  return B.v;
}
// (k: their size against yours, and so their things'; grow: how much of that is over the size their bodies were made at)
export const GIANT3D = {
  chief: {
    model: 'chief',
    prop: 'axe',
    k: 1.7,
    grow: 1.7 / 1.5,
    len: 27,
    sink: -3, // (how long what he holds is, from its butt; how deep its head goes into the street)
    grip: 1.252,
    // what of him is still alight (the bone it's on, and where in his rest)
    burn: [
      [3, -3, 7.5, 50],
      [3, -4.5, 3.5, 48],
      [8, 0, 18, 38],
      [3, -4, -6, 49],
    ],
  },
  grave: {
    model: 'grave',
    prop: 'spade',
    k: 1.75,
    grow: 1.75 / 1.6,
    // a coffin on a chain from his belt
    tow: { link: 'gkchain', n: 5, seg: 7.4, k: 0.84, at: [-6, 3, 27], end: 'gkcoffin', ek: 0.92, len: 41, lie: 0.7 },
    len: 36,
    sink: -5,
    grip: 1.252,
    lantern: [1.0, -9.6, 30.0], // (on his belt at his left hip, in his rest: what lights him; gone when it's shot off)
    // a headstone roped to his back, its head above his shoulders: from above he's told from every other man by it
    // (where its middle is in his rest, which way its worn face looks, which way its head points: model units)
    back: { model: 'gkstone', p: [-10.4, 0, 41.5], n: [-0.8, 0, 0.6], up: [0.6, 0, 0.8], k: 0.95 },
  },
  pz: {
    model: 'pz',
    prop: 'ivpole',
    bag: { model: 'ivbag', p: [48.2, 4.8, 0] },
    k: 1.7,
    len: 49,
    sink: 1,
    grip: 1.3,
    // what's coming through its back: further out with each turn of the fight (k by phase), and never quite still
    back: {
      model: 'pzarms',
      p: [-5.6, 0, 40.5],
      n: [-0.93, 0, 0.36],
      up: [0.36, 0, 0.93],
      k: [0.8, 1.05],
      live: true,
    },
  },
  pz2: { model: 'pz3', many: true, prop: null, k: 1.86 }, // (changed: nothing in its hands; its own arms, the claws)
  roadkill: {
    beast: true, // (on four legs: poseBeast)
    model: 'beast',
    k: 1.45, // (his sign's size, against yours)
  },
};
// where a giant's fist closes, in the model's own rest (as humanoid.mjs's fist() makes it: hk its hand's size): the
// middle of the hole across its palm, and the hole's axis (the thumb's way)
function gripRest(b2, sd, hk) {
  const m = v => [v[0], v[1] * sd, v[2]], // (to the right arm's side, and back)
    E = m(REST[b2]),
    F = m(MODEL_END[b2]),
    L = len(sub(F, E)),
    a = [(F[0] - E[0]) / L, (F[1] - E[1]) / L, (F[2] - E[2]) / L],
    b = nrm([1 - a[0] * a[0], -a[1] * a[0], -a[2] * a[0]]),
    pm = nrm(cross(a, b)),
    C = [0, 1, 2].map(i => E[i] + a[i] * L * 0.57 + (a[i] * 2.4 + pm[i] * 1.25) * hk);
  return { c: m(C), b: m([b[0], b[1], b[2]]) };
}
// a flat thing's turn about its length X, its face looking as near (rise fe, bearing fb) as it can: Z, its back
function faceOf(X, fe, fb) {
  const d = [Math.cos(fe) * Math.cos(fb), Math.cos(fe) * Math.sin(fb), Math.sin(fe)],
    k = dot(d, X),
    f = nrm([d[0] - X[0] * k, d[1] - X[1] * k, d[2] - X[2] * k]);
  return [-f[0], -f[1], -f[2]];
}
// a giant in 3D (GIANT3D): his body posed as the street's dead are (poseZombie), his arms and what he carries by
// recordings (giantFK). False if he can't be: his picture draws
export const giant3DOn = bt => fig3dOn() && !!FIG.models && !!GIANT3D[bt] && !!FIG.models[GIANT3D[bt].model];
// which of the giants' bodies it is in: Patient Zero has a second, its last stage (e.mut: bosses.js pzChange)
export const giantKey = e => (e.btype === 'pz' && e.mut ? 'pz2' : e.btype);
export function drawGiant3D(e) {
  const G = GIANT3D[giantKey(e)];
  if (!G || !giant3DOn(e.btype)) return false;
  e.c3d = G.model;
  e.bs = G.grow || 1; // (drawn only)
  if (e.id === undefined) e.id = 12000 + Math.floor(Math.random() * 999);
  // once a frame: the time since the last (his springs), and the way he faces, turned on a spring of its own (so a snap
  // round to a new line is a quick turn, not a jump)
  const A = e._ax || (e._ax = { t: GS.time, yaw: e.face ?? e.a ?? 0 });
  if (A.f !== frame) {
    A.f = frame;
    A.dt = clamp(GS.time - A.t, 0, 0.05);
    A.t = GS.time;
    const to = e.face ?? e.a ?? 0,
      kq = e.st === 'rush' || e.st === 'charge' || e.st === 'chop' || e.st === 'sprint' ? 14 : 7;
    // (swinging the pole round, all of him goes round behind it, and comes out of it the way he was facing)
    // (a second spin straight after the first goes on from where that one left it)
    const s0 = A.sp || 0;
    if (e.st === 'pswing') {
      if ((e.spin || 0) < (A.spin || 0)) A.left = angDiff(0, s0);
      A.spin = e.spin || 0;
      A.left = (A.left || 0) * Math.exp(-9 * A.dt);
      A.sp = (A.spin % (Math.PI * 2)) + A.left;
    } else {
      A.spin = A.left = 0;
      A.sp = angDiff(0, s0) * Math.exp(-9 * A.dt);
    }
    const base = A.yaw - s0;
    const most = (G.beast ? 5.5 : 10) * A.dt; // (a ton of it, or a man half as big again as you: he can't be round in a few frames)
    A.yaw = base + clamp(angDiff(base, to) * (1 - Math.exp(-kq * A.dt)), -most, most) + A.sp;
    if (e.st === 'act') e._actT = GS.time;
    else if (e.st !== 'move') e._actT = undefined;
  } else A.dt = 0;
  if (G.beast) return drawBeast3D(e);
  if (e._f3 === frame) e._f3 = -1;
  if (!drawFig3D(e)) return false;
  if (FIG.models[G.prop] && A.X && !(e.dying > 0.2)) {
    const s = FIGK * G.k,
      X = A.X,
      Z = A.Z,
      Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]],
      R = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
      E = e._axeE || (e._axeE = { id: e.id + 1 });
    drawPick3D(E, G.prop, R, A.foot[0], A.foot[1], A.foot[2], s, s, 1, 99);
    // (the drip bag still hangs off its hook, whichever way up the pole is)
    if (G.bag && FIG.models[G.bag.model]) {
      const p = G.bag.p;
      hung(
        e,
        '_bg',
        G.bag.model,
        s,
        6,
        [0, 1, 2].map(i => A.foot[i] + (R[i * 3] * p[0] + R[i * 3 + 1] * p[1] + R[i * 3 + 2] * p[2]) * s)
      );
    }
  }
  if (G.back && e._bm && !e.slabGone && !(e.dying > 0.2) && FIG.models[G.back.model]) giantBack(e, G);
  if (G.tow && e._bm && FIG.models[G.tow.link]) giantTow(e, G.tow);
  if (G.lantern && e._bm && e.lant && !(e.dying > 0.2) && FIG.models.lantern) giantLantern(e, G);
  return true;
}
// the Gravekeeper's lantern, hung from his belt
function giantLantern(e, G) {
  const M = e._bm,
    p = G.lantern;
  hung(e, '_lp', 'lantern', FIGK * G.k * 0.92, 7, [
    M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3],
    M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7],
    M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11],
  ]);
}
// a thing hung from a giant (at: from where, now): it swings behind as what it hangs from goes, and on when that stops
// (a damped pendulum, driven by how it's carried about)
function hung(e, key, model, s, id, at) {
  const S = e[key] || (e[key] = { x: 0, y: 0, vx: 0, vy: 0, t: GS.time, at: at.slice(), ux: 0, uy: 0 }),
    dt = clamp(GS.time - S.t, 0, 0.05);
  S.t = GS.time;
  if (dt > 0) {
    // (how fast what it hangs from is going, and how hard that's changing)
    const ux = clamp((at[0] - S.at[0]) / dt, -400, 400),
      uy = clamp((at[1] - S.at[1]) / dt, -400, 400),
      k = 1 - Math.exp(-dt * 20),
      px = S.ux,
      py = S.uy;
    S.ux += (ux - S.ux) * k;
    S.uy += (uy - S.uy) * k;
    S.at = at.slice();
    S.vx -= (S.ux - px) * 0.05;
    S.vy -= (S.uy - py) * 0.05;
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.008)); i < n; i++) {
      const h = dt / n;
      S.vx += ((-S.ux * 0.003 - S.x) * 34 - S.vx * 2.6) * h;
      S.vy += ((-S.uy * 0.003 - S.y) * 34 - S.vy * 2.6) * h;
      S.x = clamp(S.x + S.vx * h, -1.2, 1.2);
      S.y = clamp(S.y + S.vy * h, -1.2, 1.2);
    }
  }
  // (z of the thing: up along what it hangs by; it hangs the other way from where it has swung to)
  const ax = nrm([-S.x, -S.y, 1]),
    yaw = e._ax ? e._ax.yaw : e.a || 0,
    up = [Math.cos(yaw), Math.sin(yaw), 0],
    X = nrm(sub(up, mul(ax, dot(up, ax)))),
    Y = cross(ax, X),
    E = e[key + 'E'] || (e[key + 'E'] = { id: e.id + id });
  drawPick3D(E, model, [X[0], Y[0], ax[0], X[1], Y[1], ax[1], X[2], Y[2], ax[2]], at[0], at[1], at[2], s, s, 1, 99);
}
// what a giant drags after him (the Gravekeeper's coffin on its chain): a line of points, each a
// link's length from the last, the first at his belt, the rest on the road with its drag on them, so it swings wide of a
// turn and runs up on him when he stops. The last length is the thing at its end, lying as it's pulled
function giantTow(e, W) {
  const M = e._bm,
    p = W.at,
    A = [
      M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3],
      M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7],
      M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11],
    ],
    n = W.n,
    yaw = e._ax ? e._ax.yaw : e.a || 0,
    t = GS.time;
  let S = e._tow;
  if (!S || Math.hypot(S.p[0][0] - A[0], S.p[0][1] - A[1]) > 90 || t < S.t || t - S.t > 0.5) {
    S = e._tow = { t, p: [], q: [], E: [] };
    for (let i = 0; i <= n + 1; i++) {
      const d = i > n ? n * W.seg + (W.len || W.seg * 1.6) : i * W.seg,
        v = [A[0] - Math.cos(yaw) * d * 0.96, A[1] - Math.sin(yaw) * d * 0.96 + Math.sin(i * 1.4) * 2, i ? 1.2 : A[2]];
      S.p.push(v);
      S.q.push(v.slice());
    }
    for (let i = 0; i <= n; i++) S.E.push({ id: e.id + 40 + i });
  }
  const P = S.p,
    Q = S.q,
    dt = clamp(t - S.t, 0, 0.05);
  S.t = t;
  if (dt > 0) {
    for (let i = 1; i < P.length; i++) {
      const g = P[i][2] <= 1.3,
        f = Math.exp(-(g ? (i > n - 1 && W.len ? 16 : 9) : 2) * dt);
      for (let k = 0; k < 3; k++) {
        const v = (P[i][k] - Q[i][k]) * f;
        Q[i][k] = P[i][k];
        P[i][k] += v;
      }
      P[i][2] -= 260 * dt * dt;
    }
    for (let it = 0; it < 14; it++) {
      P[0][0] = A[0];
      P[0][1] = A[1];
      P[0][2] = A[2];
      for (let i = 0; i < P.length - 1; i++) {
        const L = i === n ? W.len || W.seg * 1.6 : W.seg,
          dx = P[i + 1][0] - P[i][0],
          dy = P[i + 1][1] - P[i][1],
          dz = P[i + 1][2] - P[i][2],
          d = Math.hypot(dx, dy, dz) || 1;
        if (i < n && d < L && W.end === 'gkcoffin') continue; // (a chain goes slack)
        const w0 = i ? (i === n && W.len ? 0.7 : 0.5) : 0,
          w1 = i ? 1 - w0 : 1,
          c = (d - L) / d;
        for (const [k, v] of [
          [0, dx],
          [1, dy],
          [2, dz],
        ]) {
          P[i][k] += v * c * w0;
          P[i + 1][k] -= v * c * w1;
        }
      }
      for (let i = 1; i < P.length; i++) if (P[i][2] < 1.2) P[i][2] = 1.2;
      if (W.len) {
        P[n][2] = Math.min(P[n][2], 2.6); // (too heavy to lift: its foot comes off the ground a hand's breadth)
        P[n + 1][2] = 1.2;
      }
    }
  } else {
    P[0][0] = A[0];
    P[0][1] = A[1];
    P[0][2] = A[2];
  }
  const al = e.dying !== undefined ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1;
  if (al <= 0.01) return;
  for (let i = 0; i <= n; i++) {
    const a = P[i],
      b = P[i + 1],
      X = nrm(sub(b, a)),
      last = i === n,
      ro = last ? 0 : i * 1.3,
      up = Math.abs(X[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1],
      Y0 = nrm(cross(up, X)),
      Z0 = cross(X, Y0),
      c = Math.cos(ro),
      sn = Math.sin(ro),
      Y = add(mul(Y0, c), mul(Z0, sn)),
      Z = cross(X, Y),
      k = last ? W.ek : W.k,
      o = last ? a : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    drawPick3D(
      S.E[i],
      last ? W.end : W.link,
      [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
      o[0],
      o[1],
      last && W.len ? 0.4 : o[2],
      k,
      k,
      al,
      99
    );
  }
}
// one thing roped flat to a giant's back (the Gravekeeper's headstone): it goes as his chest goes
function giantBack(e, G) {
  const M = e._bm,
    b = G.back,
    dir = v =>
      nrm([
        M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
        M[4] * v[0] + M[5] * v[1] + M[6] * v[2],
        M[8] * v[0] + M[9] * v[1] + M[10] * v[2],
      ]),
    p = b.p,
    Z = dir(b.n),
    sw = b.live ? 0.16 * Math.sin(GS.time * 2.3) + 0.07 * Math.sin(GS.time * 7.1) : 0,
    u = dir([b.up[0], b.up[1] + sw, b.up[2]]),
    X = nrm(sub(u, mul(Z, dot(u, Z)))),
    Y = cross(Z, X),
    grown = Array.isArray(b.k)
      ? (e._bk = (e._bk ?? b.k[0]) + ((b.k[Math.min(e.ph > 0 ? e.ph : 0, 1)] ?? b.k[0]) - (e._bk ?? b.k[0])) * 0.03)
      : b.k,
    s = FIGK * G.k * grown * (b.live ? 1 + 0.035 * Math.sin(GS.time * 5.1) + 0.02 * Math.sin(GS.time * 13) : 1),
    E = e._backE || (e._backE = { id: e.id + 8 });
  drawPick3D(
    E,
    b.model,
    [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
    M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3],
    M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7],
    M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11],
    s,
    s,
    1,
    99
  );
}
export function drawHero3D(p) {
  if (!FIG.models) return false; // (the meshes come in after the title is up: the picture until then)
  // (he falls as recorded; so does one of your people, downed)
  const fell = (GS.state === 'over' ? p === GS.P : !!p.npc) && FIG.models.hero && FIG.models.hero.rest.length > 14;
  if (!fig3dOn() || !FIG.models.hero || ((p.down > 0 || p.hp <= 0) && !fell) || (p.ride && p.ride !== 'truck'))
    return false;
  if (p.dashT > 0 && !(FIG.models.hero.rest.length > 14)) return false; // (the roll, recorded, on the fuller skeleton)
  if (p.id === undefined) p.id = 9000 + Math.floor(Math.random() * 999);
  p.hero3d = true;
  if (p._f3 === frame && p._pT !== p.throwT) p._f3 = -1; // thrown since it was posed this frame: posed afresh
  p._pT = p.throwT;
  if (!drawFig3D(p)) return false;
  // the fuel he's carrying: a can in his hands (heroArms), the others strapped to his pack
  const can = (i, R, at, s, ctr) => {
    const E = p._canE || (p._canE = []);
    drawPick3D(E[i] || (E[i] = {}), 'jerry', R, at[0], at[1], at[2], s, s, 1, 99, ctr);
  };
  if (p.pour && p._can) can(0, p._can.R, p._can.c, p._can.s, CAN_C);
  if (p === GS.P && p.hose && p._nozC)
    drawPick3D(p._nozE || (p._nozE = {}), 'st_nozzle', p._nozR, ...p._nozC, 1, 1, 1, 99, null);
  if (p.cans > 0 && p._back && !(p.down > 0) && !(p.dashT > 0))
    for (let i = 0; i < p.cans; i++) can(i + 1, p._back.R, p._back.can(i, p.cans), FIGK, null);
  if (p._grip && !p.unarmed) {
    // his own, in his hands, away, or between
    const o = p._r3 * TW * 4,
      g = inHands(p),
      aw = p._slg > 0 ? p._slg : swAway(p);
    if (aw > 0) {
      const A = toAway(p, DATA, o, p._grip, p._gunR, aw);
      drawGunAt(p, '_ownE', '_ownH', g, A, p._magAt);
    } else drawGun(p, '_gunE', gunModel(g), p, p._magAt);
    // and the others he has on him (yours only: slings)
    if (p === GS.P && p._sling && !GS.SHMODE) {
      const to = p._sw && !p._sw.done ? null : p.gun; // (being drawn, it's in its place till the hand has it)
      for (let i = 0; i < 2; i++)
        if (p._sling[i] && p._sling[i] !== to)
          drawGunAt(p, '_slE' + i, '_slH' + i, p._sling[i], awayAt(p, DATA, o, p._sling[i], i), SEATED);
      if (!isPistol(g)) {
        const q = p.owned.find(isPistol);
        if (q) drawGunAt(p, '_hoE', '_hoH', q, awayAt(p, DATA, o, q), SEATED);
      }
    }
  }
  return true;
}
// a gun of p's, at the grip its holder h has it by, and its magazine: seated in it, or out in the free hand on a reload
// (heroArms: _magAt), or gone (dropped, not yet a fresh one out of the pouch)
const SEATED = [0, 0, 0];
// one of p's guns where it's put away, not in his hands (key: which of his; hk: where it is, kept with it)
function drawGunAt(p, key, hk, g, A, magAt) {
  const H = p[hk] || (p[hk] = {});
  H._grip = A.at;
  H._gunR = A.R;
  drawGun(p, key, gunModel(g), H, magAt);
}
// one who got up without it (actors/turned.js): on the ground, where their hand let go of it
export const drawLeftGun = p => p._grip && fig3dOn() && drawGun(p, '_gunE', gunModel(p.gun), p, SEATED);
function drawGun(p, key, gm, h, magAt) {
  if (!FIG.models[gm]) return;
  const g = p[key] || (p[key] = { id: p.id + 1 }),
    y = eyeY(p);
  g.holder = h;
  g.gm = gm;
  g.x = p.x;
  g.y = y + 1;
  drawFig3D(g);
  const out = magAt && (magAt[0] || magAt[1] || magAt[2]),
    part = ROUND[gm] ? out && ROUND[gm] : 'mag_' + gm;
  if (magAt && FIG.models[part]) {
    const m = g.mag || (g.mag = { id: p.id + 2 });
    m.holder = h;
    m.gm = part;
    m.x = p.x;
    m.y = y + 1.2;
    m.off = out ? magAt : null;
    drawFig3D(m);
  }
}
// climbing the truck: drawn straight after it and in with it (its depth kept: drawCar3D), so that what's behind it is
// hidden and what's on its roof isn't
export function drawOnTruck(draw, p) {
  figFlush();
  if (!GS.SHMODE) CLR = false;
  draw(p);
  figFlush();
  CLR = true;
}
// someone drawn once more over whatever stands in front of them (you, faintly, through a mob: draw-props.js)
export function drawOver(draw, p) {
  figFlush();
  CLR = true;
  draw(p);
  figFlush();
  CLR = true;
}
export function is3D(e) {
  if (e.__std || e.c3d || !fig3dOn()) return false; // (a giant goes his own way: drawGiant3D)
  const m = modelOf(e);
  return !!m && !!FIG.models[m];
}
// the remains pass (remains.js) draws bodies into a patch of the street's own picture: its camera, and its target's size
let CAM = null,
  CSZ = 0;
export function figCam(rect, size) {
  figFlush();
  CAM = rect;
  CSZ = size || 0;
}

// ---- a gun on its own, side on, for the weapon wheel and the panel (ui/gunpics.js lights it and keeps the picture) ----
let FLAT = false; // seen square on, not from the street's camera
export const gunSpan = gm => FIG.models?.[gm]?.bb || null;
// what draw() draws, on its own off the screen, W by W pixels, seen by a camera over rect; then read out: the colours
// and the lie of the surface of its first H rows (from the bottom up), or whatever read() makes of each go
function offscreen(W, go) {
  const keep = {
    fb: gl.getParameter(gl.FRAMEBUFFER_BINDING),
    vp: gl.getParameter(gl.VIEWPORT),
    sm: GS.SHMODE,
    ga: GS.gA,
    sci: gl.isEnabled(gl.SCISSOR_TEST),
    bl: gl.isEnabled(gl.BLEND),
  };
  figFlush();
  const fb = gl.createFramebuffer(),
    tx = [0, 1, 2].map(i => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, W);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      return t;
    });
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
  gl.disable(gl.SCISSOR_TEST);
  gl.enable(gl.BLEND);
  gl.viewport(0, 0, W, W);
  GS.SHMODE = 0;
  GS.gA = 1;
  const shoot = (rect, H, draw) => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    figCam(rect, W);
    draw();
    figFlush();
    figCam(null, 0);
    const read = i => {
      const px = new Uint8Array(W * H * 4);
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.readPixels(0, W - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    return { w: W, h: H, alb: read(0), nrm: read(2) };
  };
  const out = go(shoot);
  gl.bindFramebuffer(gl.FRAMEBUFFER, keep.fb);
  gl.deleteFramebuffer(fb);
  tx.forEach(q => gl.deleteTexture(q));
  delete depths[W + 'x' + W];
  gl.viewport(...keep.vp);
  if (keep.sci) gl.enable(gl.SCISSOR_TEST);
  if (!keep.bl) gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0);
  GS.SHMODE = keep.sm;
  GS.gA = keep.ga;
  return out;
}
// its colours and the lie of its surface, W pixels wide: { w, h, alb, nrm } (rows from the top), or null until it can
export function gunSheet(gm, W) {
  if (!fig3dOn() || !gunSpan(gm) || rowN > ROWS - 8) return null;
  const MM = FIG.models[gm],
    mg = FIG.models['mag_' + gm],
    b = [...MM.bb];
  if (mg?.bb) {
    b[2] = Math.min(b[2], mg.bb[2]);
    b[3] = Math.max(b[3], mg.bb[3]);
  }
  const pad = 0.8,
    sc = FIGK * MM.scale,
    w = (b[1] - b[0] + pad * 2) * sc,
    H = Math.ceil(((b[3] - b[2] + pad * 2) * sc * W) / w);
  // laid on its side, muzzle to the right, its left side up, rolled a touch so the top of it shows
  const t = 0.2,
    c = Math.cos(t),
    s = Math.sin(t),
    R = [1, 0, 0, 0, -s, -c, 0, -c, s],
    h = { _grip: [0, 0, 0], _gunR: R };
  return offscreen(W, shoot => {
    FLAT = true;
    const o = shoot([(b[0] - pad) * sc, -(b[3] + pad) * sc * c, w, w], H, () => {
      for (const [k, m] of [gm, 'mag_' + gm].entries())
        if (FIG.models[m]) drawFig3D({ id: 30000 + k, holder: h, gm: m, x: 0, y: 0, npc: 1 });
    });
    FLAT = false;
    o.len = b[1] - b[0];
    return o;
  });
}
// one of the dead (e) walking to the right, as it walks in the street, for the aim preview (ui/aimprev.js): the next n
// pictures of it, W pixels square and span units across with its feet at the middle, one every dt seconds. The game's
// clock is only borrowed. draw(e) puts it in the street (draw-enemies.js). Null until it can
export function walkSheets(e, W, span, n, dt, draw) {
  if (!fig3dOn() || !is3D(e)) return null;
  const T = GS.time;
  return offscreen(W, shoot => {
    const out = [];
    for (let i = 0; i < n; i++) {
      fig3dFrame();
      e._wt = (e._wt ?? (T || 0)) + dt;
      GS.time = e._wt;
      e.x += e.vx * dt;
      e.anim += dt;
      out.push(shoot([e.x - span / 2, e.y - span * 0.62, span, span], W, () => draw(e)));
    }
    GS.time = T;
    fig3dFrame();
    return out;
  });
}
// ---------- drawing ----------
const queue = [],
  qRow = []; // the row each was posed into when it was queued
let held = false; // (the moon's and the torch's shadows: figHold)
// The moon's and your torch's shadows: every shape in them is laid over the others by its brightest (gl.MAX), so the order
// makes no difference, and the whole street's figures go down together at the end instead of a few at a time
export function figHold(on) {
  held = on;
  if (!on) figFlush();
}
let CLR = false; // a car: its depth (and the next figures') afresh, since each figure's depth is its own (see VS)
const depths = {}; // depth buffers by size (the screen's, the remains pass's), and the frame each was last cleared in
const mode = () => (GS.SHMODE === 3 || GS.SHMODE === 4 ? 2 : GS.SHMODE === 2 ? 3 : GS.SHMODE ? 1 : 0);
// down on the street: dead, knocked down, crawling, or what's left of one
const onGround = e => e.dying !== undefined || e.dead || e.down > 0 || e.crawl || e.half;
// draws e in 3D, or queues it to draw with the figures next to it; false if it can't (the picture draws instead)
export function drawFig3D(e) {
  if (rowOf(e) < 0) return false;
  const m = mode();
  if (m === 1 && !inking() && onGround(e)) return true; // lying on the street it throws next to no shadow (its own would cover it and black it out): the soft one under it does

  if (m === 2) {
    // a lamp's shadow: each figure on its own, thrown from the lamp lampshadows.js chose for it
    figFlush();
    queue.push(e);
    qRow.push(e._r3);
    figFlush();
    return true;
  }
  queue.push(e);
  qRow.push(e._r3);
  // (and the living's hands with them, each a mesh of its own)
  if (e._hands && e._hands[0].R && FIG.models.hand && modelOf(e) === 'hero')
    for (const i of [0, 1]) {
      const h = (e._hE || (e._hE = [{}, {}]))[i];
      if (h.row !== e._r3 || h.fr !== frame) h._f3 = -1;
      h.row = e._r3;
      h.fr = frame;
      h.hand3d = true;
      h.of = e;
      h.i = i;
      h.x = e.x;
      h.y = e.y;
      if (rowOf(h) < 0) break;
      queue.push(h);
      qRow.push(h._r3);
    }
  return true;
}
// the cars' proportions, as they're modelled (tools/mesh/vehicles.mjs: XF0 XF1 XR1 XR0, BELT ROOF W GW1, L XO DS0 DS1,
// DS2 XB GW0, and 1, or 2 for one burnt out): the shader draws their glass, seams and trim to them (MATTER: coach)
const CARS = {
  v_car: [12.5, 2, -12.5, -24, 15, 26.8, 17.8, 4.6, 38.6, 0, 16.5, -3.5, -17.5, -3.5, 2, 1],
  v_hatch: [12.5, 2, -19, -27.5, 15, 26.8, 17.8, 4.6, 35.2, 3.4, 16.5, -3.5, -14, -3.5, 2, 1],
  v_wagon: [12.5, 2, -30.5, -35, 15, 27.2, 17.8, 4.6, 38.6, 0, 16.5, -3.5, -17.5, -3.5, 2, 1],
  v_suv: [14.5, 4.5, -30, -34, 18.4, 32, 18.6, 3.6, 39, 0, 16.5, -3.5, -17.5, -3.5, 1.8, 1],
  v_pickup: [15, 5.5, -6.5, -8, 17.4, 30, 18.4, 3.6, 40, -0.5, 18, -7.6, -7.6, -8, 1.8, 1],
  v_truck: [56.5, 52, 34.6, 34, 20, 36, 19.8, 3, 13.6, 47.4, 56, 35, 35, 34, 1.6, 1],
  v_fuelvan: [35.8, 31.5, 13.8, 13.2, 17, 31, 17.6, 3, 13.6, 26.8, 35.5, 14, 14, 13.2, 1.6, 1],
};
CARS.v_police = CARS.v_car;
CARS.v_rig = CARS.v_tanker = CARS.v_amb = CARS.v_ambopen = CARS.v_truck;
CARS.v_burnt = [...CARS.v_car.slice(0, 15), 2];
const rows = new Float32Array(ROWS);
// a group's figures, laid out in the order they're drawn, from n on in rows; gives where they end. Solid ones the nearest
// to the camera first, so that what they cover isn't worked out only to be painted over; then any with a limb gone (g.cut
// of them); and any half faded away last of the whole ones, furthest first, so the ones behind show through
function lay(g, n) {
  const R = g.rows,
    from = n,
    at = (i, b) => DATA[R[i] * TW * 4 + NB * 12 + b];
  g.cut = 0;
  if (!g.dead) {
    for (let i = 0; i < R.length && n < ROWS; i++) rows[n++] = R[i];
    return n;
  }
  for (let i = R.length - 1; i >= 0 && n < ROWS; i--) if (at(i, 2) > 0.99 && !at(i, 24)) rows[n++] = R[i];
  for (let i = 0; i < R.length && n < ROWS; i++) if (!(at(i, 2) > 0.99) && !at(i, 24)) rows[n++] = R[i];
  const whole = n - from;
  for (let i = 0; i < R.length && n < ROWS; i++) if (at(i, 24)) rows[n++] = R[i];
  g.cut = n - from - whole;
  return n;
}
// how near (px) and how many of the rest are drawn in the full mesh (figFlush)
export const LOD = { r: 230, n: 20 };
// what draws together: one mesh (a figure's, its lighter one's, or a thing worn by one kind of figure) and what the shader
// is told of it, worked out once, with the rows of the figures waiting to be drawn in it
const GROUPS = new Map(),
  runs = []; // the groups with something in them, in the order they were first asked for
const NOKN = [1, 1, 0, 1, 0.5, 0, 51.2];
function groupOf(name, who) {
  const key = who ? name + '|' + who : name;
  let g = GROUPS.get(key);
  if (!g || g.M !== FIG.models[g.name]) {
    const nm = who || FIG.models[name] ? name : 'zombie',
      M = FIG.models[nm],
      kn = (FIG.models[who || nm.replace(/@.*/, '')] || M).kn || NOKN; // its build
    g = {
      name: nm,
      M,
      kit: !!who,
      kn,
      kb: (who && FIG.models[nm.replace(/\+.*/, '')]?.kn) || kn,
      live: /^(hero|hand)/.test(who || nm) || GUNSHAPE.test(nm) ? 1 : 0,
      car: CARS[nm] || null,
      dead: !!(FIG.models[who || nm.replace(/@.*/, '')] || M).rest14 && !/^hero/.test(who || nm), // one of the dead, or what one wears
      cut: 0,
      rows: [],
    };
    GROUPS.set(key, g);
  }
  return g;
}
// (a figure's own meshes, full and light, and what it can wear: looked up by name once)
const KINDS = new Map();
function meshesOf(mn) {
  let K = KINDS.get(mn);
  if (!K || K.of !== FIG.models) {
    K = { of: FIG.models, full: mn, light: FIG.models[mn + '@1'] ? mn + '@1' : mn, kits: new Map() }; // (a car has the one mesh)
    KINDS.set(mn, K);
  }
  return K;
}
const into = (g, row) => {
  if (!g.rows.length) runs.push(g);
  g.rows.push(row);
};
// one of the dead behind a lit window (game/moments.js): its shape against the light, only inside the pane (x0, y0 to
// x1, y1 on the street as it's seen). haze: how far back from the glass it stands, 0 (against it) to 1
let BACK = null;
// (seen more from the front than the street is, or all there'd be in a pane is the tops of their heads: how much a unit
// of height is up the screen, and how much of its depth, toward you or away, is left)
export const PANE = { tilt: 0.62, side: 0.2 };
export function behindGlass(e, x0, y0, x1, y1, haze) {
  if (!fig3dOn() || mode()) return;
  figFlush();
  flush();
  const vp = gl.getParameter(gl.VIEWPORT),
    kx = vp[2] / viewW,
    ky = vp[3] / viewH,
    l = Math.round((x0 - GS.camX) * kx),
    r = Math.round((x1 - GS.camX) * kx),
    t = Math.round((y0 - GS.camY) * ky),
    b = Math.round((y1 - GS.camY) * ky);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(vp[0] + l, vp[1] + vp[3] - b, Math.max(0, r - l), Math.max(0, b - t));
  BACK = [0.95, 0.52, 0.17, haze];
  BACK.y = e.y;
  CLR = true; // (its depth is its own, and nobody's out in the street)
  if (drawFig3D(e)) figFlush();
  BACK = null;
  CLR = true;
  gl.disable(gl.SCISSOR_TEST);
}
export function figFlush() {
  if (!queue.length || (held && queue.length < 300)) return;
  flush();
  const m = mode(),
    ink = m === 1 && inking(), // painting a body's shadow into the street: dark, in the body's own shape
    prog = m && !ink ? P.shadow : P.body,
    u = prog.u;
  // the near ones in full, the rest (and all of a big crowd but the nearest) in the lighter mesh: a figure a hand's
  // breadth tall on the screen shows nothing the full one adds. You, your people and a boss always in full; a
  // shadow, soft and smeared, never needs the full one
  const Pl = GS.P;
  let near = 0;
  for (let i = 0; i < queue.length; i++) {
    const e = queue[i].of || queue[i], // (a hand: as he is)
      row = qRow[i],
      d = Pl && !m ? Math.sqrt((e.x - Pl.x) ** 2 + (e.y - Pl.y) ** 2) : 0,
      full =
        !m &&
        (e === Pl ||
          e.type === 'queen' ||
          e.still ||
          (e.veh3d ? d < 460 : d < LOD.r && FIG.drawn + near < LOD.n) || // (a car's light mesh loses its stripes and trim: it keeps its full one on the screen)
          GS.buddies.includes(e)),
      mn = modelOf(queue[i]) || 'zombie',
      K = meshesOf(mn);
    if (full && e === queue[i]) near++;
    into(groupOf(full ? K.full : K.light), row);
    // and what it wears over its body (one mesh each, near and far), riding the same bones
    if (e._kits && e === queue[i])
      for (let j = 0; j < e._kits.length; j++) {
        const k = e._kits[j];
        let km = K.kits.get(k);
        if (km === undefined) {
          km = FIG.models[mn + '+' + k] ? mn + '+' + k : 'zombie+' + k; // its own, or the ordinary zombie's fitted to it
          if (!FIG.models[km]) km = null;
          K.kits.set(k, km);
        }
        if (km) into(groupOf(km, mn), row);
      }
  }
  let n = 0;
  for (const g of runs) n = lay(g, n);
  const qn = queue.length;
  queue.length = qRow.length = 0;
  // the bone rows written since the last upload go up
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, tex());
  if (rowN > upTo) {
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, upTo, TW, rowN - upTo, gl.RGBA, gl.FLOAT, DATA, upTo * TW * 4);
    upTo = rowN;
  }
  gl.useProgram(prog.p);
  gl.uniform1i(u.uBones, 7);
  if (CAM) gl.uniform4f(u.uCam, CAM[0], CAM[1], CAM[2], CAM[3]);
  else gl.uniform4f(u.uCam, GS.camX, GS.camY, viewW, viewH);
  if (u.uTilt) gl.uniform1f(u.uTilt, FLAT ? 0 : BACK ? PANE.tilt : TILT);
  if (u.uHole) HOLE ? gl.uniform4f(u.uHole, HOLE[0], HOLE[1], HOLE[2], HOLE[3]) : gl.uniform4f(u.uHole, 0, 0, 0, 0);
  if (u.uTl) gl.uniform1f(u.uTl, m || FLAT ? 0 : TILT);
  if (u.uSide) gl.uniform2f(u.uSide, BACK ? PANE.side : 0, BACK ? BACK.y : 0);
  gl.uniform1i(u.uMode, m);
  gl.uniform2f(u.uSun, SUNV[0], SUNV[1]);
  if (m === 2) {
    const [lx, ly, lh] = lampNow();
    gl.uniform4f(u.uLight, lx, ly, lh / SH3, 50); // the lamp's head as high over these figures as over the pictured ones (they stand taller in their own units)
  } else if (m === 3) gl.uniform4f(u.uLight, GS.FLX, GS.FLY, 0, 0);
  if (m) gl.uniform1f(u.uShA, GS.SHS || 0.6);
  if (prog === P.body) {
    gl.uniform1i(u.uInk, BACK ? 2 : ink ? 1 : 0);
    if (BACK) gl.uniform4f(u.uBack, ...BACK);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, rowBuf());
  if (rbAt + n > ROWBUF) {
    gl.bufferData(gl.ARRAY_BUFFER, ROWBUF * 4, gl.DYNAMIC_DRAW);
    rbAt = 0;
  }
  gl.bufferSubData(gl.ARRAY_BUFFER, rbAt * 4, rows, 0, n);
  if (!m) {
    // depth, for the bodies among themselves: a depth buffer on the scene's own target while they draw
    const vp = gl.getParameter(gl.VIEWPORT),
      w = CSZ || vp[2],
      h = CSZ || vp[3],
      key = w + 'x' + h;
    let d = depths[key];
    if (!d) {
      d = depths[key] = { rb: gl.createRenderbuffer(), f: -1 };
      gl.bindRenderbuffer(gl.RENDERBUFFER, d.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      for (const k2 in depths) if (k2 !== key && !CSZ && k2 !== 'keep') delete depths[k2]; // the screen changed size
    }
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d.rb);
    if (d.f !== frame || CSZ || CLR) {
      CLR = false;
      const sc = gl.isEnabled(gl.SCISSOR_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT); // once a frame on the screen; every patch of the street afresh
      if (sc) gl.enable(gl.SCISSOR_TEST);
      d.f = frame;
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  let from = rbAt,
    left = n;
  for (const g of runs) {
    const { M, kn, kb } = g,
      cnt = Math.min(g.rows.length, left),
      cut = Math.min(g.cut, cnt);
    g.rows.length = 0;
    if (!cnt) continue;
    left -= cnt;
    // a thing worn, made for one build, fitted to another's head: moved and scaled about the head's middle
    gl.uniform3f(u.uKp, kb[4], kb[5], kb[6]);
    gl.uniform4f(u.uKt, kn[4] - kb[4], kn[5] - kb[5], kn[6] - kb[6], kn[3] / kb[3]);
    if (prog === P.body) {
      // its build, for the clothes painted onto it; and whether this is a thing it wears (painted plain)
      gl.uniform4f(u.uB, kn[0], kn[1], kn[2], kn[3]);
      gl.uniform4f(u.uHC, kn[4], kn[5], kn[6], kn[3]);
      gl.uniform1i(u.uKit, g.kit ? 1 : 0);
    }
    if (u.uCa) {
      const C = g.car;
      if (C) {
        gl.uniform4f(u.uCd, C[12], C[13], C[14], C[15]);
        gl.uniform4f(u.uCa, C[0], C[1], C[2], C[3]);
        gl.uniform4f(u.uCb, C[4], C[5], C[6], C[7]);
        gl.uniform4f(u.uCc, C[8], C[9], C[10], C[11]);
      } else gl.uniform4f(u.uCd, 0, 0, 0, 0);
    }
    if (u.uLive) gl.uniform1i(u.uLive, g.live);
    if (u.uHB) gl.uniform1ui(u.uHB, M.hb);
    gl.bindVertexArray(M.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, RB);
    const draw = k => {
      if (!k) return;
      gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 4, from * 4);
      gl.drawElementsInstanced(gl.TRIANGLES, M.ni, gl.UNSIGNED_SHORT, 0, k);
      from += k;
      FIG.calls++;
    };
    // (one of the dead, whole: the side of it turned away from you isn't drawn, it would only be covered. With a limb
    // gone, you may see in at the stump)
    if (!m && g.dead) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT); // (the street's y runs down the screen: the front of a face is its back)
      draw(cnt - cut);
      gl.disable(gl.CULL_FACE);
      draw(cut);
    } else draw(cnt);
  }
  runs.length = 0;
  rbAt = from;
  if (!m) {
    FIG.drawn += qn;
    gl.disable(gl.DEPTH_TEST);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
  }
  gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE0);
  gl.useProgram(GS.curProg.p);
}
