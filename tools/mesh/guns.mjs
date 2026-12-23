/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The guns the living carry, as 3D shapes for tools/mesh/build.mjs: each its own small mesh on one bone, held at the
// grip (the origin), the muzzle along +x, z up. Sized against the people (55 of these units to a grown man, about
// 1.8 m): a rifle about 90 cm, a shotgun a metre, a submachine gun 60 cm, a pistol 20 cm. Regions as in humanoid.mjs:
// 25 the gun's blued steel, 26 its polymer (stock, grip, magazine), 27 the lens of the light under the barrel.
import { REGION } from './humanoid.mjs';

// one bone, the gun's own (the other thirteen are unused: every model shares the people's fourteen)
const BONES = [
  ['gun', -1, [0, 0, 0], [8, 0, 0]],
  ...[...Array(13).keys()].map(i => ['x' + i, 0, [0, 0, 0], [0, 0, 1]]),
];
const LIB = `
int gPart; int gReg; float gU;
float bx(vec3 p, vec3 c, vec3 b, float r){ return sdBox(p,c,b-r,r); }
float rodX(vec3 p, float x0, float x1, float y, float z, float r){ return sdCap(p,vec3(x0,y,z),vec3(x1,y,z),r,r); }
float bxr(vec3 p, vec3 c, vec3 b, float r, float a){ p-=c; float cs=cos(a), sn=sin(a); p.xz=vec2(cs*p.x-sn*p.z,sn*p.x+cs*p.z); return bx(p,vec3(0.0),b,r); } // a box raked back in the gun's plane (a grip)
`;
// an outline in the gun's own plane (x along it, z up), as a distance; ext() gives it its thickness, its edges broken
const outline = (
  n,
  pts
) => `float ${n}(vec2 p){ vec2 v[${pts.length}]=vec2[${pts.length}](${pts.map(([x, z]) => `vec2(${x.toFixed(3)},${z.toFixed(3)})`).join(',')});
  float d=dot(p-v[0],p-v[0]), s=1.0; for(int i=0,j=${pts.length - 1};i<${pts.length};j=i,i++){ vec2 e=v[j]-v[i], w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.0,1.0); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.0; } return s*sqrt(d); }
`;
const EXT = `
float ext(vec3 p, float d, float hw, float r){ vec2 w=vec2(d+r,abs(p.y)-hw+r); return min(max(w.x,w.y),0.0)+length(max(w,0.0))-r; }
float seg(vec3 p, float x0, float z0, float x1, float z1, float r){ return sdCap(p,vec3(x0,0.0,z0),vec3(x1,0.0,z1),r,r); }
float guard(vec3 p, float x0, float x1, float z0, float z1){ return min(seg(p,x1,z0,x1-0.15,z1,0.13),min(seg(p,x1-0.15,z1,x0+0.25,z1,0.13),seg(p,x0+0.25,z1,x0,z0,0.13))); } /* a trigger guard */
float rail(vec3 p, float x0, float x1, float z){ float d=bx(p,vec3((x0+x1)*0.5,0.0,z),vec3((x1-x0)*0.5,0.4,0.14),0.04); vec3 q=vec3(mod(p.x-x0,0.9)-0.45,p.y,p.z-z-0.16); return min(d,max(bx(q,vec3(0.0),vec3(0.24,0.42,0.12),0.03),max(x0-p.x,p.x-x1))); }
`;
// each gun: its steel, its furniture and its light, as distances. Outlines first (the side of it you know it by), then
// what's cut into them and bolted on
const SHAPES = {
  // an AR-pattern carbine: flat-top upper with its rail, the forged lower, a slotted handguard and angled foregrip, a
  // red-dot sight, a collapsing stock; the curved magazine apart (magz)
  rifle:
    outline('oUp', [
      [-1.7, 1.6],
      [-1.7, 2.45],
      [-1.2, 2.85],
      [8.3, 2.85],
      [8.3, 1.35],
      [5.9, 1.2],
      [-0.5, 1.35],
    ]) +
    outline('oLo', [
      [-1.75, 1.75],
      [-1.6, 1.3],
      [-0.9, 0.55],
      [0.2, 0.45],
      [0.8, 0.62],
      [3.2, 0.62],
      [3.35, -0.15],
      [5.75, -0.45],
      [5.95, 1.5],
    ]) +
    outline('oSt', [
      [-9.7, 2.75],
      [-4.0, 2.7],
      [-3.4, 2.4],
      [-3.5, 1.6],
      [-5.0, 1.3],
      [-6.2, 0.35],
      [-8.8, -0.95],
      [-9.75, -0.95],
    ]) +
    outline('oGr', [
      [-0.75, 0.8],
      [0.95, 0.7],
      [0.72, -0.1],
      [0.12, -2.15],
      [-0.35, -2.5],
      [-1.4, -2.2],
      [-1.2, -1.3],
      [-0.78, -0.25],
    ]) +
    outline('oFg', [
      [9.0, 1.3],
      [12.2, 1.3],
      [11.0, 0.15],
      [10.2, -0.1],
      [9.7, 0.3],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oUp(p.xz),0.6,0.14); d=max(d,-bx(p-vec3(0.0,0.62,0.0),vec3(3.4,0.0,2.1),vec3(1.25,0.16,0.36),0.05)); d=min(d,ext(p,oLo(p.xz),0.5,0.12));
  d=min(d,rail(p,-1.2,8.2,2.95)); d=min(d,sdCap(p,vec3(0.6,-0.5,2.15),vec3(0.4,-0.95,2.15),0.3,0.3)); d=min(d,bx(p,vec3(-1.9,0.0,2.55),vec3(0.4,0.85,0.15),0.08));
  d=min(d,guard(p,0.9,3.2,0.6,-0.25)); d=min(d,seg(p,2.0,0.6,1.75,0.0,0.13));
  d=min(d,sdCap(p,vec3(8.0,0.0,2.0),vec3(21.0,0.0,2.0),0.33,0.3)); d=min(d,bx(p,vec3(14.9,0.0,2.3),vec3(0.5,0.36,0.62),0.1)); d=min(d,ext(p,max(abs(p.x-14.9)-0.42+(p.z-2.8)*0.22,abs(p.z-3.3)-0.6),0.13,0.05));
  float fh=rodX(p,20.4,22.4,0.0,2.0,0.5); vec3 q=vec3(p.x-21.5,abs(p.y),abs(p.z-2.0)); fh=max(fh,-bx(q,vec3(0.0,0.36,0.36),vec3(0.6,0.12,0.12),0.03)); d=min(d,fh);
  d=min(d,rodX(p,-8.0,-1.5,0.0,2.05,0.42));
  float dot_=max(rodX(p,1.7,4.7,0.0,4.35,0.86),-rodX(p,0.7,5.7,0.0,4.35,0.64)); dot_=min(dot_,bx(p,vec3(3.2,0.0,3.45),vec3(1.15,0.42,0.4),0.12)); dot_=min(dot_,sdCap(p,vec3(3.2,0.0,5.0),vec3(3.2,0.0,5.45),0.36,0.36)); return min(d,min(dot_,bx(p,vec3(-1.0,0.0,3.35),vec3(0.3,0.36,0.34),0.08))); }
float poly(vec3 p){ float d=bx(p,vec3(11.2,0.0,2.05),vec3(3.1,0.84,0.9),0.36); { vec3 q=vec3(mod(p.x-8.7,1.2)-0.6,abs(p.y)-0.92,p.z-2.05); d=max(d,-bx(q,vec3(0.0),vec3(0.42,0.26,0.2),0.08)); vec3 u=vec3(q.x,p.y,p.z-2.98); d=max(d,-bx(u,vec3(0.0),vec3(0.3,0.9,0.12),0.04)); }
  d=min(d,ext(p,oFg(p.xz),0.42,0.18)); d=min(d,ext(p,oGr(p.xz),0.46,0.3)+0.05*smoothstep(0.55,0.9,abs(fract((p.z+p.x*0.3)*1.6)*2.0-1.0))*step(p.z,0.2)); float st=ext(p,oSt(p.xz),0.6,0.22); st=max(st,-ext(p-vec3(0.0,0.6,0.0),max(abs(p.x+7.2)-1.3,abs(p.z-0.95)-0.4),0.12,0.05)); return min(d,st); }
float magz(vec3 p){ vec3 q=p-vec3(4.55,0.0,0.3); q.x-=0.06*q.z*q.z; float d=bx(q,vec3(0.0,0.0,-1.9),vec3(0.95,0.46,2.1),0.14); d+=0.07*step(abs(abs(q.x)-0.45),0.13); d=min(d,bx(q,vec3(0.05,0.0,-4.0),vec3(1.08,0.55,0.2),0.08)); return d*0.8; }
float lamp(vec3 p){ return rodX(p,12.4,14.6,0.0,0.62,0.42); }`,
  // a pump shotgun: the receiver, a long barrel with its rib and bead, the magazine tube and its cap, the ribbed pump, a
  // field stock with its pad, a side saddle of four shells on the receiver's left
  shotgun:
    outline('oRe', [
      [-1.5, 0.75],
      [-1.4, 2.1],
      [-0.4, 2.55],
      [5.9, 2.6],
      [6.7, 2.4],
      [6.7, 0.8],
      [5.6, 0.55],
      [0.0, 0.5],
    ]) +
    outline('oSt', [
      [-1.2, 2.25],
      [-1.2, 0.65],
      [-2.0, 0.15],
      [-2.9, -0.65],
      [-3.7, -0.6],
      [-4.3, 0.0],
      [-10.4, -1.4],
      [-10.9, -1.3],
      [-10.7, 1.65],
      [-4.6, 1.75],
      [-3.0, 1.55],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oRe(p.xz),0.62,0.2); d=max(d,-bx(p-vec3(0.0,0.64,0.0),vec3(3.6,0.0,1.95),vec3(1.3,0.16,0.36),0.08)); d=min(d,rodX(p,6.4,25.0,0.0,2.05,0.44)); d=max(d,-rodX(p,24.6,26.0,0.0,2.05,0.3));
  d=min(d,bx(p,vec3(15.5,0.0,2.62),vec3(9.3,0.12,0.09),0.03)); { vec3 q=vec3(mod(p.x,1.6)-0.8,p.y,p.z-2.5); d=min(d,max(bx(q,vec3(0.0),vec3(0.18,0.1,0.14),0.02),max(6.6-p.x,p.x-24.6))); }
  d=min(d,sdSph(p,vec3(24.6,0.0,2.85),0.2)); d=min(d,rodX(p,6.4,20.5,0.0,1.05,0.42)); d=min(d,rodX(p,19.9,21.0,0.0,1.05,0.52)); d=min(d,bx(p,vec3(19.6,0.0,1.55),vec3(0.25,0.3,0.75),0.1));
  d=min(d,guard(p,-0.5,2.4,0.6,-0.3)); return min(d,seg(p,1.1,0.6,0.85,-0.05,0.13)); }
float poly(vec3 p){ float d=ext(p,oSt(p.xz),0.58,0.3); d+=0.06*step(abs(p.x+10.0),0.1);
  float pm=bx(p,vec3(13.0,0.0,1.1),vec3(2.7,0.82,0.78),0.55); pm+=0.09*smoothstep(0.35,0.7,abs(fract(p.x*1.25)*2.0-1.0))*step(abs(p.x-13.0),2.3); return min(d,pm); }
float extra(vec3 p){ float d=1e3; for(int i=0;i<4;i++) d=min(d,sdCap(p,vec3(1.0+float(i)*0.86,-0.92,0.85),vec3(1.0+float(i)*0.86,-0.92,2.45),0.34,0.34)); return d; }
int extraReg(vec3 p){ return p.z<1.15?20:35; }
float lamp(vec3 p){ return rodX(p,16.6,19.0,0.0,0.25,0.42); }`,
  // a roller-locked submachine gun: the stamped receiver with its cocking tube over the barrel, the drum rear sight and
  // hooded front sight, a slim handguard, a retracting stock on its two rails; the curved magazine apart
  smg:
    outline('oRe', [
      [-2.0, 1.15],
      [-2.0, 2.2],
      [-1.6, 2.5],
      [8.8, 2.5],
      [8.8, 1.1],
      [5.3, 0.95],
      [-1.2, 0.95],
    ]) +
    outline('oLo', [
      [-1.5, 1.15],
      [3.2, 1.15],
      [3.2, 0.5],
      [0.6, 0.42],
      [-1.0, 0.5],
    ]) +
    outline('oGr', [
      [-0.95, 0.75],
      [0.75, 0.7],
      [0.6, -0.1],
      [0.15, -1.95],
      [-0.25, -2.25],
      [-1.15, -2.0],
      [-1.0, -1.1],
      [-0.72, -0.2],
    ]) +
    outline('oHg', [
      [5.6, 1.75],
      [10.7, 1.7],
      [10.9, 1.25],
      [10.3, 0.55],
      [8.6, 0.35],
      [6.2, 0.55],
      [5.6, 0.95],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oRe(p.xz),0.6,0.34); d=max(d,-bx(p-vec3(0.0,0.6,0.0),vec3(3.3,0.0,2.0),vec3(1.1,0.14,0.3),0.06)); d+=0.05*step(abs(p.z-1.55),0.07)*step(abs(p.x-3.4),4.2);
  d=min(d,rodX(p,5.0,11.0,0.0,2.62,0.3)); d=min(d,sdCap(p,vec3(8.9,-0.2,2.7),vec3(8.7,-1.05,2.95),0.17,0.2)); /* the cocking handle */
  d=min(d,max(length(p.yz-vec2(0.0,3.0))-0.5,abs(p.x+0.9)-0.42)); d=min(d,bx(p,vec3(-0.9,0.0,2.6),vec3(0.6,0.35,0.2),0.06));
  { float r=length(p.yz-vec2(0.0,3.2)); d=min(d,max(abs(r-0.52)-0.12,abs(p.x-10.5)-0.35)); d=min(d,bx(p,vec3(10.5,0.0,3.0),vec3(0.1,0.08,0.35),0.03)); d=min(d,bx(p,vec3(10.5,0.0,2.3),vec3(0.35,0.3,0.55),0.1)); }
  d=min(d,rodX(p,8.6,13.0,0.0,1.75,0.3)); d=min(d,rodX(p,12.0,12.3,0.0,1.75,0.42)); d=min(d,rodX(p,12.75,13.0,0.0,1.75,0.4));
  for(int s=-1;s<=1;s+=2) d=min(d,bx(p,vec3(-3.4,float(s)*0.62,1.75),vec3(3.2,0.2,0.27),0.08)); d=min(d,bx(p,vec3(-6.7,0.0,0.95),vec3(0.28,0.85,1.35),0.16));
  d=min(d,ext(p,max(abs(p.x-4.35)-0.85,abs(p.z-0.55)-0.55),0.46,0.1)); return min(d,min(guard(p,0.6,3.0,0.5,-0.3),seg(p,1.75,0.5,1.5,-0.05,0.12))); }
float poly(vec3 p){ float d=ext(p,oGr(p.xz),0.45,0.3); d=min(d,ext(p,oLo(p.xz),0.52,0.15)); float h=ext(p,oHg(p.xz),0.74,0.35); h+=0.07*smoothstep(0.4,0.8,abs(fract(p.x*1.5)*2.0-1.0))*step(abs(p.x-8.3),1.9); return min(d,h); }
float magz(vec3 p){ vec3 q=p-vec3(4.3,0.0,0.9); q.x-=0.05*q.z*q.z; float d=bx(q,vec3(0.0,0.0,-2.2),vec3(0.62,0.36,2.4),0.12); d+=0.05*step(abs(q.x),0.1); return min(d,bx(q,vec3(0.0,0.0,-4.55),vec3(0.72,0.44,0.16),0.06))*0.8; }
float lamp(vec3 p){ return rodX(p,9.4,11.4,0.0,-0.1,0.4); }`,
  // a magazine-fed auto shotgun: a boxy receiver with a rail, a heavy barrel under its gas tube and a slotted brake, a
  // skeleton stock, a vented handguard; the fat box magazine apart
  auto:
    outline('oRe', [
      [-1.6, 0.8],
      [-1.6, 2.2],
      [-0.7, 2.75],
      [7.8, 2.75],
      [7.8, 1.0],
      [6.2, 0.5],
      [2.6, 0.45],
      [0.2, 0.5],
    ]) +
    outline('oSt', [
      [-1.4, 2.35],
      [-1.4, 1.15],
      [-4.4, 0.95],
      [-7.0, -0.55],
      [-10.2, -1.15],
      [-10.5, -1.0],
      [-10.4, 2.35],
      [-10.0, 2.45],
    ]) +
    outline('oHo', [
      [-4.8, 1.75],
      [-9.3, 1.75],
      [-9.3, 0.0],
      [-7.6, 0.25],
      [-5.6, 1.3],
    ]) +
    outline('oGr', [
      [-0.85, 0.8],
      [0.95, 0.7],
      [0.7, -0.1],
      [0.1, -2.1],
      [-0.35, -2.4],
      [-1.4, -2.1],
      [-1.15, -1.2],
      [-0.8, -0.2],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oRe(p.xz),0.74,0.18); d=max(d,-bx(p-vec3(0.0,0.76,0.0),vec3(4.3,0.0,1.95),vec3(1.5,0.16,0.42),0.06)); d=min(d,rail(p,-0.8,7.6,2.86)); d=min(d,sdCap(p,vec3(4.0,0.7,2.05),vec3(4.0,1.35,2.05),0.17,0.2));
  d=min(d,rodX(p,7.0,23.0,0.0,1.9,0.5)); d=min(d,rodX(p,7.0,17.6,0.0,2.85,0.3)); d=min(d,bx(p,vec3(17.4,0.0,2.4),vec3(0.45,0.42,0.8),0.12));
  float mb=rodX(p,22.4,25.0,0.0,1.9,0.72); { vec3 q=vec3(mod(p.x-22.9,0.7)-0.35,p.y,p.z-1.9); mb=max(mb,-max(bx(q,vec3(0.0),vec3(0.16,0.9,0.28),0.02),abs(p.x-23.8)-0.95)); } d=min(d,mb); d=min(d,ext(p,max(abs(p.x-21.4)-0.25,abs(p.z-2.9)-0.75),0.12,0.04));
  d=min(d,bx(p,vec3(4.3,0.0,0.35),vec3(1.55,0.8,0.5),0.12)); return min(d,min(guard(p,0.8,2.7,0.5,-0.3),seg(p,1.8,0.5,1.55,-0.05,0.13))); }
float poly(vec3 p){ float d=max(ext(p,oSt(p.xz),0.58,0.22),-ext(p,oHo(p.xz),2.0,0.0)); d=min(d,ext(p,oGr(p.xz),0.5,0.3)); float h=bx(p,vec3(12.0,0.0,1.75),vec3(4.2,0.86,0.95),0.35); { vec3 q=vec3(mod(p.x-8.4,1.7)-0.85,abs(p.y)-0.92,p.z-1.8); h=max(h,-bx(q,vec3(0.0),vec3(0.6,0.24,0.16),0.06)); } return min(d,h); }
float magz(vec3 p){ float d=bx(p,vec3(4.3,0.0,-1.35),vec3(1.35,0.68,2.1),0.18); d+=0.08*smoothstep(0.5,0.9,abs(fract(p.z*0.9)*2.0-1.0))*step(p.z,0.2)*step(-3.0,p.z); return min(d,bx(p,vec3(4.3,0.0,-3.4),vec3(1.45,0.76,0.2),0.08)); }
float lamp(vec3 p){ return rodX(p,16.2,18.6,0.0,0.75,0.42); }`,
  // a scoped hunting rifle: a bolt action in a one-piece walnut stock with a pistol grip and a dropped comb, a tapered
  // barrel, a good scope in two rings
  hunter:
    outline('oSt', [
      [-11.0, 1.55],
      [-5.0, 1.95],
      [-3.4, 1.35],
      [-2.2, 1.25],
      [-1.3, 1.75],
      [14.6, 1.8],
      [15.8, 1.5],
      [15.5, 1.05],
      [8.0, 0.55],
      [4.4, 0.32],
      [1.0, 0.28],
      [-0.7, 0.15],
      [-1.7, -0.95],
      [-2.6, -1.1],
      [-3.5, -0.35],
      [-10.3, -1.4],
      [-11.1, -1.35],
    ]) +
    `
float steel(vec3 p){ float d=rodX(p,-1.4,6.0,0.0,1.95,0.6); d=max(d,-bx(p-vec3(0.0,0.6,0.0),vec3(2.8,0.0,2.2),vec3(1.4,0.2,0.3),0.06)); d=min(d,sdCap(p,vec3(5.5,0.0,2.05),vec3(27.0,0.0,2.05),0.48,0.29)); d=min(d,rodX(p,26.6,27.2,0.0,2.05,0.38));
  d=min(d,rodX(p,0.0,7.0,0.0,3.85,0.42)); d=min(d,sdCap(p,vec3(6.6,0.0,3.85),vec3(7.6,0.0,3.85),0.45,0.85)); d=min(d,rodX(p,7.6,9.4,0.0,3.85,0.85)); d=max(d,-max(length(p.yz-vec2(0.0,3.85))-0.5,8.9-p.x));
  d=min(d,sdCap(p,vec3(-0.6,0.0,3.85),vec3(0.4,0.0,3.85),0.7,0.44)); d=min(d,rodX(p,-1.9,-0.6,0.0,3.85,0.7));
  d=min(d,sdCap(p,vec3(3.4,0.0,3.9),vec3(3.4,0.0,4.65),0.34,0.36)); d=min(d,sdCap(p,vec3(3.4,0.0,3.85),vec3(3.4,0.8,3.85),0.33,0.35));
  for(int i=0;i<2;i++){ float x=i==0?1.5:5.4; d=min(d,max(length(p.yz-vec2(0.0,3.85))-0.58,abs(p.x-x)-0.28)); d=min(d,bx(p,vec3(x,0.0,2.9),vec3(0.32,0.32,0.55),0.06)); }
  d=min(d,sdCap(p,vec3(-0.6,0.5,2.0),vec3(-0.9,1.5,1.3),0.17,0.17)); d=min(d,sdSph(p,vec3(-0.95,1.65,1.2),0.34)); d=min(d,rodX(p,-2.3,-1.2,0.0,1.95,0.42));
  d=min(d,bx(p,vec3(3.2,0.0,0.15),vec3(1.5,0.42,0.35),0.1)); return min(d,min(guard(p,-0.5,1.8,0.35,-0.55),seg(p,0.8,0.3,0.55,-0.3,0.12))); } // the bolt, the floorplate, the guard
float poly(vec3 p){ return ext(p,max(abs(p.x+11.2)-0.28,abs(p.z-0.1)-1.55),0.56,0.15); } // the pad on its butt
float wood(vec3 p){ return ext(p,oSt(p.xz),0.6+0.1*smoothstep(-3.0,-8.0,p.x),0.34); }
float lamp(vec3 p){ return 1e3; }`,
  // a lever-action carbine: the flat-sided receiver with its loading gate, the hammer and the loop lever, a barrel over
  // the magazine tube in two bands, a straight walnut stock with a curved steel butt plate
  lever:
    outline('oRe', [
      [-1.9, 0.6],
      [-1.9, 1.7],
      [-0.9, 2.35],
      [4.3, 2.55],
      [4.8, 2.3],
      [4.8, 0.45],
      [0.2, 0.4],
    ]) +
    outline('oSt', [
      [-1.7, 1.75],
      [-1.7, 0.6],
      [-3.2, 0.2],
      [-10.0, -1.3],
      [-10.6, -1.35],
      [-10.2, 0.3],
      [-10.5, 1.55],
      [-5.6, 1.55],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oRe(p.xz),0.52,0.12); d=min(d,ext(p,length((p.xz-vec2(2.6,1.0))*vec2(0.55,1.0))-0.42,0.57,0.04)); { vec2 q=abs(p.yz-vec2(0.0,2.08)); float o=max(max(q.x,q.y),(q.x+q.y)*0.70711)-0.43; d=min(d,max(o,abs(p.x-14.2)-9.8)); } d=max(d,-rodX(p,23.7,25.0,0.0,2.08,0.24));
  d=min(d,rodX(p,4.0,20.0,0.0,1.15,0.36)); for(int i=0;i<2;i++){ float x=i==0?12.4:19.4; d=min(d,bx(p,vec3(x,0.0,1.6),vec3(0.3,0.5,0.95),0.25)); }
  d=min(d,ext(p,max(abs(p.x-23.0)-0.4,abs(p.z-2.75)-0.35),0.1,0.04)); d=min(d,bx(p,vec3(7.0,0.0,2.65),vec3(0.35,0.35,0.25),0.06)); d=min(d,seg(p,-1.5,2.0,-2.3,2.75,0.2)); /* the hammer */
  { vec2 q=vec2(p.x+0.9,p.z+0.75); q.x-=0.25*q.y; float lp=abs(length(q*vec2(0.62,1.0))-0.92)-0.14; d=min(d,ext(p,lp,0.2,0.08)); d=min(d,seg(p,0.6,0.0,3.4,0.42,0.17)); d=min(d,seg(p,0.3,0.45,0.15,-0.2,0.11)); } // the lever's loop, along the belly of the receiver
  return min(d,ext(p,max(abs(p.x+10.55+0.06*(p.z-0.1)*(p.z-0.1))-0.16,abs(p.z-0.1)-1.5),0.5,0.06)); } // the butt plate
float poly(vec3 p){ return 1e3; }
float wood(vec3 p){ float d=ext(p,oSt(p.xz),0.56,0.32); return min(d,bx(p,vec3(8.5,0.0,1.4),vec3(3.7,0.64,0.72),0.36)); }
float lamp(vec3 p){ return 1e3; }`,
  // a belt-fed machine gun: the long receiver and its feed cover, the carry handle, a heavy barrel with its flash hider,
  // the gas tube, the bipod folded under it, a stock, grip and handguard, the belt of brass going in on the left; the
  // canvas box of rounds hung under it apart
  lmg:
    outline('oRe', [
      [-3.1, 0.9],
      [-3.1, 2.9],
      [-2.0, 3.25],
      [9.3, 3.15],
      [9.3, 0.75],
      [1.0, 0.6],
    ]) +
    outline('oCo', [
      [-1.6, 3.2],
      [-1.2, 3.75],
      [5.6, 3.95],
      [6.4, 3.2],
    ]) +
    outline('oSt', [
      [-3.0, 2.95],
      [-3.0, 1.0],
      [-5.4, 0.7],
      [-7.6, -0.4],
      [-9.8, -0.95],
      [-10.1, -0.8],
      [-10.1, 2.7],
      [-9.7, 2.9],
    ]) +
    outline('oGr', [
      [-0.8, 0.8],
      [0.95, 0.75],
      [0.7, -0.1],
      [0.1, -2.1],
      [-0.35, -2.4],
      [-1.35, -2.1],
      [-1.1, -1.2],
      [-0.76, -0.2],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oRe(p.xz),0.86,0.16); d=min(d,ext(p,oCo(p.xz),0.8,0.22)); d+=0.05*step(abs(p.z-1.9),0.07)*step(abs(p.x-3.0),5.0); d=min(d,sdCap(p,vec3(1.8,0.8,1.6),vec3(1.8,1.45,1.6),0.17,0.2));
  d=min(d,seg(p,8.0,4.7,11.8,4.7,0.3)); d=min(d,seg(p,9.8,3.0,9.8,4.6,0.2)); // the carry handle
  d=min(d,rodX(p,9.2,27.2,0.0,2.1,0.52)); { float f=max(length(p.yz-vec2(0.0,2.1))-0.66,abs(p.x-18.0)-3.6); f=max(f,0.16-abs(fract(p.x*1.1)-0.5)); d=min(d,f); } // cooling rings
  float fh=sdCap(p,vec3(27.0,0.0,2.1),vec3(29.3,0.0,2.1),0.52,0.7); vec3 q=vec3(p.x-28.4,abs(p.y),abs(p.z-2.1)); fh=max(fh,-bx(q,vec3(0.0,0.5,0.5),vec3(0.7,0.18,0.18),0.03)); d=min(d,fh);
  d=min(d,rodX(p,9.2,22.6,0.0,1.05,0.33)); d=min(d,bx(p,vec3(22.4,0.0,1.6),vec3(0.45,0.42,0.95),0.12)); d=min(d,ext(p,max(abs(p.x-25.8)-0.3+(p.z-2.6)*0.12,abs(p.z-3.2)-0.7),0.12,0.04));
  for(int i=-1;i<=1;i+=2){ d=min(d,sdCap(p,vec3(22.6,float(i)*0.42,0.75),vec3(13.6,float(i)*0.6,0.2),0.17,0.2)); d=min(d,sdEll(p,vec3(13.3,float(i)*0.62,0.15),vec3(0.55,0.25,0.3))); }
  return min(d,min(guard(p,0.8,2.8,0.65,-0.3),seg(p,1.8,0.6,1.55,-0.05,0.13))); }
float poly(vec3 p){ float d=ext(p,oSt(p.xz),0.66,0.26); d=min(d,ext(p,oGr(p.xz),0.5,0.3)); float h=bx(p,vec3(12.3,0.0,1.3),vec3(2.9,0.98,0.72),0.36); h+=0.08*smoothstep(0.4,0.8,abs(fract(p.x*1.3)*2.0-1.0))*step(abs(p.x-12.3),2.4); return min(d,h); }
float extra(vec3 p){ float d=1e3; for(int i=0;i<5;i++) d=min(d,sdCap(p,vec3(1.6+float(i)*0.62,-0.95,2.75-0.16*float(i)*0.0),vec3(1.6+float(i)*0.62,-1.75,1.7),0.24,0.24)); return d; }
int extraReg(vec3 p){ return 20; }
float magz(vec3 p){ float d=bx(p,vec3(3.0,0.0,-1.45),vec3(2.4,1.3,1.95),0.5); d-=0.08*smoothstep(0.75,1.0,abs(fract(p.x*0.42)*2.0-1.0)); return min(d,bx(p,vec3(3.0,0.0,0.3),vec3(2.5,1.36,0.3),0.12)); }
float lamp(vec3 p){ return 1e3; }`,
  // a single-shot grenade launcher, broken open like a shotgun: a fat short barrel in its fore-end, the leaf sight, a
  // walnut stock
  launcher:
    outline('oRe', [
      [-1.9, 1.1],
      [-1.9, 2.4],
      [-0.6, 3.1],
      [3.4, 3.45],
      [3.6, 0.95],
      [1.4, 0.55],
      [-0.4, 0.5],
    ]) +
    outline('oSt', [
      [-1.7, 2.4],
      [-1.7, 1.0],
      [-2.6, 0.2],
      [-3.5, -0.4],
      [-4.3, -0.1],
      [-9.2, -1.4],
      [-9.8, -1.3],
      [-9.6, 1.9],
      [-4.4, 2.0],
    ]) +
    `
float steel(vec3 p){ float d=rodX(p,4.5,14.4,0.0,2.4,1.38); d=min(d,max(length(p.yz-vec2(0.0,2.4))-1.62,abs(p.x-14.9)-0.7)); d=min(d,max(length(p.yz-vec2(0.0,2.4))-1.58,abs(p.x-4.6)-1.2)); d=max(d,-max(length(p.yz-vec2(0.0,2.4))-0.98,14.2-p.x)); d=min(d,ext(p,oRe(p.xz),0.85,0.24));
  d=min(d,bx(p,vec3(7.4,0.0,3.9),vec3(1.7,0.42,0.14),0.05)); d=min(d,ext(p,max(abs(p.x-8.6)-0.12,abs(p.z-4.6)-0.75),0.5,0.04)); d=min(d,bx(p,vec3(14.6,0.0,4.15),vec3(0.18,0.12,0.35),0.04));
  return min(d,min(guard(p,-0.3,2.6,0.6,-0.45),seg(p,1.2,0.6,0.95,-0.15,0.14))); }
float poly(vec3 p){ return ext(p,max(abs(p.x+9.95)-0.3,abs(p.z-0.25)-1.6),0.62,0.15); }
float wood(vec3 p){ float d=ext(p,oSt(p.xz),0.66,0.36); float f=max(length(p.yz-vec2(0.0,2.2))-1.72,p.z-2.3); return min(d,smax(f,abs(p.x-8.6)-2.7,0.4)); }
float lamp(vec3 p){ return 1e3; }`,
  // a service pistol: the slide with its serrations and ejection port over the frame, the raked grip and its panels, the
  // hammer, the guard, a light under the muzzle; the magazine up inside the grip apart (only its base shows)
  pistol:
    outline('oSl', [
      [-1.05, 1.5],
      [-1.05, 2.3],
      [-0.85, 2.52],
      [5.95, 2.52],
      [6.15, 2.3],
      [6.15, 1.62],
      [5.6, 1.5],
    ]) +
    outline('oFr', [
      [-1.6, 1.45],
      [-1.45, 1.2],
      [-0.7, 1.05],
      [2.9, 0.72],
      [3.4, 0.9],
      [5.5, 0.95],
      [5.7, 1.5],
      [-0.8, 1.55],
    ]) +
    outline('oGr', [
      [-0.95, 1.35],
      [1.5, 1.3],
      [1.25, 0.6],
      [0.62, -1.75],
      [0.45, -1.95],
      [-1.25, -1.6],
      [-1.32, -1.35],
      [-0.95, -0.1],
      [-1.1, 0.75],
    ]) +
    `
float steel(vec3 p){ float d=ext(p,oSl(p.xz),0.44,0.1); d+=0.06*step(abs(p.x+0.25),0.62)*smoothstep(0.4,0.75,abs(fract(p.x*3.4+p.z*0.5)*2.0-1.0)); d=max(d,-bx(p-vec3(0.0,0.35,0.1),vec3(2.7,0.0,2.25),vec3(0.8,0.2,0.2),0.03));
  d=min(d,bx(p,vec3(5.65,0.0,2.6),vec3(0.14,0.08,0.13),0.03)); d=min(d,max(bx(p,vec3(-0.6,0.0,2.62),vec3(0.18,0.34,0.13),0.03),-bx(p,vec3(-0.6,0.0,2.72),vec3(0.4,0.09,0.12),0.0))); d=min(d,rodX(p,6.0,6.32,0.0,2.02,0.2));
  d=min(d,seg(p,-1.0,1.7,-1.4,2.15,0.15)); d=min(d,seg(p,1.9,0.95,1.75,0.35,0.1)); return min(d,sdCap(p,vec3(1.1,-0.4,1.35),vec3(1.9,-0.44,1.4),0.09,0.09)); } // the hammer, the trigger, the slide stop
float poly(vec3 p){ float d=ext(p,oFr(p.xz),0.42,0.1); float g=ext(p,oGr(p.xz),0.44,0.2); g+=0.035*smoothstep(0.3,0.7,abs(fract((p.x+p.z)*2.6)*2.0-1.0))*step(abs(p.z+0.4),0.95); d=min(d,g); return min(d,guard(p,1.45,3.15,0.85,0.02)); }
float magz(vec3 p){ float d=bxr(p,vec3(-0.3,0.0,-0.9),vec3(0.5,0.34,1.35),0.12,0.27); return min(d,bxr(p,vec3(-0.46,0.0,-1.95),vec3(0.95,0.42,0.14),0.05,0.2)); }
float lamp(vec3 p){ return rodX(p,3.9,5.5,0.0,0.6,0.3); }`,
};
// where each light's glass is: the front of its body
const LENS = { rifle: 14.5, shotgun: 18.9, smg: 11.3, auto: 18.5, pistol: 5.45 };
// what a shape leaves out gets a stand-in that is nowhere
const fill = src =>
  src +
  (src.includes('float wood(') ? '' : '\nfloat wood(vec3 p){ return 1e3; }') +
  (src.includes('float extra(') ? '' : '\nfloat extra(vec3 p){ return 1e3; } int extraReg(vec3 p){ return 0; }') +
  (src.includes('float magz(') ? '' : '\nfloat magz(vec3 p){ return 1e3; }');
// what its furniture is moulded in: desert tan, olive drab, or plain black
const FURN = { rifle: 53, auto: 54, lmg: 54 };
const gun = (name, B, mres = 0.24) => ({
  BONES,
  BOUNDS: B,
  GLSL:
    LIB +
    EXT +
    fill(SHAPES[name]) +
    `
float model(vec3 p){ return min(min(min(min(steel(p),poly(p)),lamp(p)),wood(p)),extra(p)); } // (its magazine apart: mag_ below)
void attrs(vec3 p){ gPart=0; gU=0.5; float s=steel(p), o=poly(p), l=lamp(p), w=wood(p), x=extra(p);
  gReg=x<min(min(min(s,o),l),w)?extraReg(p):w<min(min(s,o),l)?45:l<min(s,o)?(p.x>${(LENS[name] || 0).toFixed(2)}?${REGION.lens}:49):s<o?${REGION.gun}:${FURN[name] || REGION.grip}; }
`,
  REGION,
  SCALE: 1,
  RIGID: true, // all of a piece
  MRES: mres, // small: a fine grid, for its rails and sights
});
// a gun's magazine on its own, in the gun's own place (seated, it is posed as the gun is; on a reload it comes away
// in the hand, and the empty one falls to the street): in the gun's polymer, its steel, or (the machine gun's box of
// rounds) olive canvas
const mag = (name, B, reg) => ({
  BONES,
  BOUNDS: B,
  GLSL:
    LIB +
    EXT +
    fill(SHAPES[name]) +
    `\nfloat model(vec3 p){ return magz(p); }\nvoid attrs(vec3 p){ gPart=0; gU=0.5; gReg=${reg}; }\n`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: name === 'pistol' ? 0.2 : 0.28,
});
// the Fire Chief's axe, in its owner's hands (fig3d.js): a long hickory handle from the hand at its foot (the origin),
// along +x to the head: the red-painted steel, the blade's edge up (+z) ground bright, the pick down
const AXE = {
  BONES,
  BOUNDS: [
    [-2.4, -1.2, -6],
    [27.4, 1.2, 6.4],
  ],
  GLSL:
    LIB +
    `
float handle(vec3 p){ return sdCap(p,vec3(-1.8,0.0,0.0),vec3(23.6,0.0,0.0),0.62,0.5); }
float head(vec3 p){ float d=bx(p,vec3(24.2,0.0,0.4),vec3(1.5,0.62,1.9),0.25);
  float b=smin(bx(p,vec3(24.2,0.0,2.9),vec3(1.9,0.32,1.4),0.12),bx(p,vec3(24.2,0.0,4.3),vec3(2.9,0.22,0.5),0.1),0.7); d=smin(d,b,0.3); /* the blade, flaring to its edge */
  d=min(d,sdCap(p,vec3(24.2,0.0,-1.0),vec3(23.6,0.0,-5.2),0.62,0.16)); return d; }
float model(vec3 p){ return min(handle(p),head(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=head(p)<handle(p)?(p.z>4.0?38:39):45; }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.35,
};
// Roadkill's STOP sign, torn up out of the street with its post: the post a galvanised square tube from the lump of
// concrete it was set in (the origin) along +x to the plate, the octagon on its end in the x-y plane, its face to -z
// (held, the face is up: you read it from above), red, a white rim, STOP across it in white. Painted corner by corner
const SIGN = {
  BONES,
  BOUNDS: [
    [-3.6, -14.2, -3],
    [56, 14.2, 3],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float octo(vec2 q, float r){ q=abs(q); return max(max(q.x,q.y),(q.x+q.y)*0.70711)-r; }
float plate(vec3 p){ vec2 q=p.xy-vec2(42.0,0.0); return max(octo(q,11.4),abs(p.z+0.9)-0.32); }
float post(vec3 p){ return bx(p,vec3(22.0,0.0,0.0),vec3(22.0,0.7,0.7),0.12); }
float lump(vec3 p){ return sdSph(p,vec3(-0.6,0.0,0.0),2.6)+0.5*fbm(p.xz*0.9+p.y); }
float model(vec3 p){ return min(min(plate(p),post(p)),lump(p)); }
float bx2(vec2 v, vec2 s){ vec2 b=abs(v)-s; return length(max(b,0.0))+min(max(b.x,b.y),0.0); }
float stopTxt(vec2 q){ /* S T O P, in strokes: q in the plate's own (x along the word, y up the letters: up the post, the plate on top) */
  float d=1e3, w=0.55;
  vec2 o=q-vec2(-6.0,0.0);
  float st=max(abs(length(o-vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(1.1,0.75),vec2(1.0,0.7))); /* S: the top loop open at its lower right */
  float sb=max(abs(length(o+vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(-1.1,-0.75),vec2(1.0,0.7))); /* and the bottom one at its upper left */
  d=min(d,min(st,sb));
  o=q-vec2(-2.0,0.0); d=min(d,min(max(abs(o.x)-1.4,abs(o.y-2.4)-w*0.5),max(abs(o.x)-w*0.5,abs(o.y)-2.6)));
  o=q-vec2(2.2,0.0); d=min(d,abs(length(o*vec2(1.0,0.7))-1.65)-w*0.5);
  o=q-vec2(6.0,0.0); d=min(d,min(max(abs(o.x+1.2)-w*0.5,abs(o.y)-2.6),abs(length(o-vec2(-0.6,1.2))-1.15)-w*0.5));
  return d; }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  float pl=plate(p), po=post(p), lu=lump(p);
  if(lu<min(pl,po)) gCol=hx(0x8a8680)*(0.8+0.3*fbm(p.xz*1.3));
  else if(po<pl) gCol=hx(0x7c8282)*(0.85+0.2*fbm(p.xz*2.0+3.0));
  else { vec2 q=vec2(p.x-42.0,p.y); float o=octo(q,11.4);
    if(p.z>-0.75) gCol=hx(0x9aa0a0)*(0.85+0.2*fbm(q*1.5)); /* its back: bare aluminium */
    else if(o>-1.1) gCol=hx(0xe8e6dc); /* the white rim */
    else gCol=stopTxt(vec2(q.y,-q.x)*1.25)<0.0?hx(0xeceae0):hx(0xa8160e)*(0.85+0.25*fbm(q*0.6)); }
  gCol=mix(gCol,hx(0x2a2420),clamp((fbm(p.xz*0.35+7.0)-0.6)*1.6,0.0,0.45)); } /* road grime */
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.38,
};
// a car's wheel, as Roadkill tears them off the wrecks and bowls them: the tyre, worn, its tread in blocks across it,
// on a steel rim with vents round a hub and five nuts. Its axle along z (the outer face +z), drawn at 0.66 (outer
// radius 6.6, a car tyre's), centred on its hub
const TYRE = {
  BONES,
  BOUNDS: [
    [-10.6, -10.6, -3.8],
    [10.6, 10.6, 3.8],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float rbx(vec2 v, vec2 s, float r){ vec2 b=abs(v)-s; return length(max(b,0.0))+min(max(b.x,b.y),0.0)-r; }
float tread(vec3 p){ float a=atan(p.y,p.x), r=length(p.xy);
  float blk=step(0.62,fract(a*36.0/6.2832+abs(p.z)*0.09)); /* blocks across the tread, staggered: chevrons */
  float rib=step(abs(p.z),0.35); /* the groove round the middle */
  return smoothstep(9.2,9.9,r)*max(blk,rib)*0.42; }
float tyre(vec3 p){ float r=length(p.xy); return rbx(vec2(r-8.05,p.z),vec2(1.15,2.35),0.85)+tread(p); }
float rim(vec3 p){ float r=length(p.xy), a=atan(p.y,p.x);
  float barrel=max(abs(r-5.95)-0.3,abs(p.z)-2.95);
  float face=max(r-5.95,abs(p.z-0.7)-0.4);
  vec2 v=vec2(cos(a),sin(a)); float va=mod(a+0.6283,1.2566)-0.6283; vec2 h=vec2(cos(va),sin(va))*r-vec2(3.85,0.0);
  face=max(face,-(length(h)-0.95)); /* five vents */
  float hub=max(r-1.6,abs(p.z-1.05)-0.55);
  float nm=mod(a,1.2566)-0.6283; vec2 n=vec2(cos(nm),sin(nm))*r-vec2(2.35,0.0);
  float nuts=max(length(n)-0.36,abs(p.z-1.25)-0.45);
  return min(min(barrel,face),min(hub,nuts)); }
float model(vec3 p){ return min(tyre(p),rim(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  float r=length(p.xy);
  if(tyre(p)<rim(p)){
    gCol=hx(0x1d1d1f)*(0.85+0.25*fbm(p.xy*0.8+p.z));
    if(r>9.3) gCol*=0.8; /* the tread, black */
    else gCol=mix(gCol,hx(0x3a3836),smoothstep(7.2,8.6,r)*0.5); /* the sidewall, greyed with road */
  } else {
    gCol=hx(0xa9a8a2)*(0.8+0.25*fbm(p.xy*1.4)); /* the rim, painted steel */
    if(r<1.7) gCol=hx(0x6a6a66);
    gCol=mix(gCol,hx(0x6b3e22),clamp((fbm(p.xy*0.9+4.0)-0.55)*2.0,0.0,0.7)); } /* rust */
  gCol=mix(gCol,hx(0x2a2420),clamp((fbm(p.xy*0.4+9.0)-0.6)*1.5,0.0,0.4)); } /* road grime */
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.45,
};
// the Gravekeeper's spade (fig3d.js GIANT3D.grave), in his hands as the Chief's axe is in his: from the D-grip at its
// foot (the origin, where his right hand holds it) along +x, an ash shaft to the steel socket and the blade, a
// round-pointed digging blade, its face across z (dished), worn bright at the edge and caked with grave dirt
const SPADE = {
  BONES,
  BOUNDS: [
    [-3.4, -4.4, -1.6],
    [37.4, 4.4, 1.6],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float dgrip(vec3 p){ float bar=sdCap(p,vec3(-2.6,-1.7,0.0),vec3(-2.6,1.7,0.0),0.42,0.42);
  float s1=sdCap(p,vec3(-2.6,-1.7,0.0),vec3(-0.2,-0.5,0.0),0.32,0.36), s2=sdCap(p,vec3(-2.6,1.7,0.0),vec3(-0.2,0.5,0.0),0.32,0.36);
  return min(bar,min(s1,s2)); }
float shaft(vec3 p){ return sdCap(p,vec3(-0.2,0.0,0.0),vec3(24.4,0.0,0.0),0.52,0.56); }
float socket(vec3 p){ return sdCap(p,vec3(24.0,0.0,0.0),vec3(27.6,0.0,0.0),0.66,0.86); }
float blade(vec3 p){ vec2 q=p.xy-vec2(31.0,0.0); /* a rounded point: a box widening a little, a half disc at the end */
  float w=3.3+0.12*(q.x+4.0); float d2=max(abs(q.y)-w,abs(q.x)-4.0);
  d2=min(d2,length(vec2(max(q.x-2.6,0.0)*1.25,q.y))-3.75); d2=max(d2,-q.x-4.0);
  float dish=0.05*q.y*q.y; return max(d2,abs(p.z+dish-0.25)-0.2); }
float model(vec3 p){ return min(min(dgrip(p),shaft(p)),min(socket(p),blade(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  float g=dgrip(p), sh=shaft(p), so=socket(p), bl=blade(p), m=min(min(g,sh),min(so,bl));
  if(sh==m||g==m){ gCol=hx(0x7a5a3a)*(0.75+0.3*fbm(vec2(p.x*0.2,p.y*3.0+p.z*3.0))); if(p.x<3.0||abs(p.x-14.0)<3.0) gCol*=0.72; } /* ash, dark where his hands go */
  else { gCol=hx(0x5e5a54)*(0.8+0.25*fbm(p.xy*0.8)); float r=length(vec2(max(p.x-33.6,0.0),p.y));
    if(bl==m && (abs(p.y)>3.0+0.12*(p.x-27.0) || r>3.1)) gCol=hx(0xb8b6ae); /* the edge, ground bright by the digging */
    gCol=mix(gCol,hx(0x6b3e22),clamp((fbm(p.xy*0.9+3.0)-0.5)*1.8,0.0,0.6)); }
  gCol=mix(gCol,hx(0x3a2e22),clamp((fbm(p.xy*0.5+9.0)-0.45)*1.6,0.0,0.75)*step(25.0,p.x)); } /* grave dirt, caked on the blade */
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.32,
};
// the lantern on his hip: an old hurricane lamp hanging by its bail from the origin (on its hook), its axis z, the
// body below: the font, the glass globe in its wire guard, the chimney cap. The globe is the lit flame's colour
const LANTERN = {
  BONES,
  BOUNDS: [
    [-2.8, -2.8, -9.2],
    [2.8, 2.8, 0.6],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float font(vec3 p){ return sdCap(p,vec3(0.0,0.0,-8.4),vec3(0.0,0.0,-7.4),2.25,2.0); }
float globe(vec3 p){ return sdEll(p,vec3(0.0,0.0,-5.3),vec3(1.55,1.55,2.0)); }
float guard(vec3 p){ float a=atan(p.y,p.x), r=length(p.xy); float bars=max(abs(mod(a+0.3927,0.7854)-0.3927)*r-0.14,abs(r-1.85)-0.14);
  return max(bars,abs(p.z+5.3)-2.1); }
float cap(vec3 p){ return min(sdCap(p,vec3(0.0,0.0,-3.2),vec3(0.0,0.0,-2.4),1.7,0.9),sdCap(p,vec3(0.0,0.0,-2.4),vec3(0.0,0.0,-1.9),0.5,0.5)); }
float bail(vec3 p){ vec3 q=p-vec3(0.0,0.0,-4.6); float r=length(q.yz); return length(vec2(r-4.2,q.x))-0.16+step(q.z,-0.5)*20.0; }
float model(vec3 p){ return min(min(min(font(p),globe(p)),min(guard(p),cap(p))),bail(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  float m=model(p);
  if(globe(p)<=m+0.02 && guard(p)>m+0.05) gCol=hx(0xffc870)*(1.1+0.3*smoothstep(-6.5,-4.5,p.z)); /* the glass, the flame behind it */
  else gCol=hx(0x4a4640)*(0.8+0.3*fbm(p.xz*1.2+p.y));
  gCol=mix(gCol,hx(0x6b3e22),clamp((fbm(p.xy*1.6+2.0)-0.55)*1.6,0.0,0.5)*step(globe(p)+0.05,m)*0.0+0.0); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.22,
};
// the headstone on the Gravekeeper's back, roped there (fig3d.js GIANT3D.grave): its middle at the origin, its foot
// down -x, its rounded head up +x, its worn face out along +z: pale stone, lichen, the lines of a name, a corner gone,
// two turns of rope over it
const GSTONE = {
  BONES,
  BOUNDS: [
    [-13.4, -9.6, -2.6],
    [13.6, 9.6, 2.9],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float slab(vec3 p){ vec2 q=p.xy; float w=8.4; float d2=max(abs(q.y)-w,abs(q.x+2.6)-9.6);
  d2=min(d2,length(vec2(max(q.x-4.4,0.0),q.y))-w); d2=max(d2,-q.x-12.2);
  d2=max(d2,dot(q-vec2(-9.6,7.0),normalize(vec2(-1.0,0.8)))-0.7*fbm(q*0.7)); /* the corner it was levered up by */
  float cut=0.28*smoothstep(0.35,0.0,abs(abs(q.y)-w+1.5))*step(q.x,5.0);
  float ln=0.0; for(int i=0;i<4;i++){ float x=4.6-float(i)*2.6; ln=max(ln,smoothstep(0.55,0.25,abs(q.x-x))*step(abs(q.y),i==0?5.2:4.4-float(i)*0.5)*step(0.32,fbm(vec2(q.y*2.4+float(i)*7.0,q.x)))); }
  return max(d2,abs(p.z)-1.55+0.12*fbm(q*0.6)+(p.z>0.0?cut+0.3*ln:0.0)); }
float rope(vec3 p){ float tw=0.12*sin((p.y+p.x)*4.0); float d=1e3; for(int i=0;i<2;i++){ float x=i==0?-5.6:1.6; vec2 q=vec2(max(abs(p.y)-8.5,0.0),abs(p.z)-1.75);
    d=min(d,length(vec2(p.x-x-0.12*p.y*(i==0?1.0:-1.0),abs(p.y)>8.5?length(vec2(p.y-sign(p.y)*8.5,max(abs(p.z)-1.6,0.0)))-0.35:q.y))-0.62-tw); } return d*0.7; }
float model(vec3 p){ return min(slab(p),rope(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  if(rope(p)<slab(p)) gCol=hx(0x8a7350)*(0.7+0.4*fbm(p.xy*1.6));
  else { gCol=hx(0xa9a89c)*(0.72+0.42*fbm(p.xy*0.35)); if(p.z>1.0&&p.z<1.32) gCol*=0.55; /* the cut lines, dark */
    gCol=mix(gCol,hx(0x6f7a4a),clamp((fbm(p.xy*0.55+4.0)-0.52)*2.6,0.0,0.6)); gCol=mix(gCol,hx(0x4a3a28),smoothstep(-6.5,-12.0,p.x+2.0*fbm(p.xy*0.8))*0.85); } } /* grave dirt at its foot */
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.5,
};
// the Fire Chief's hose, still coupled to him (fig3d.js GIANT3D.chief tow): one length of it along +x, its canvas jacket
// charred through to the rubber in places; and the brass nozzle at its end, its mouth along +x
const HOSE = {
  BONES,
  BOUNDS: [
    [-7.2, -2.4, -2.4],
    [7.2, 2.4, 2.4],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float model(vec3 p){ return sdCap(p,vec3(-5.4,0.0,0.0),vec3(5.4,0.0,0.0),1.5,1.5)+0.12*sin(atan(p.z,p.y)*8.0+p.x*2.2)+0.35*(fbm(vec2(p.x*0.4,atan(p.z,p.y)))-0.5); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float b=fbm(vec2(p.x*0.35+4.0,p.y*0.6+p.z*0.4));
  gCol=mix(hx(0xb29a6a),hx(0x2a211a),smoothstep(0.42,0.62,b)); gCol=mix(gCol,hx(0xa02a1c),step(abs(abs(p.y)-0.7),0.22)*step(0.0,p.z)*(1.0-smoothstep(0.42,0.6,b))); gCol*=0.8+0.3*sin(atan(p.z,p.y)*8.0+p.x*2.2)*0.5; }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.4,
};
const NOZZLE = {
  BONES,
  BOUNDS: [
    [-3.6, -3.4, -3.4],
    [13.0, 3.4, 3.4],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float model(vec3 p){ float r=length(p.yz); float d=sdCap(p,vec3(-1.6,0.0,0.0),vec3(1.0,0.0,0.0),2.3,2.3); d=max(d,abs(p.x)-2.0)+0.18*step(0.5,fract(atan(p.z,p.y)*1.9));
  d=min(d,sdCap(p,vec3(1.0,0.0,0.0),vec3(9.6,0.0,0.0),1.7,1.05)); d=min(d,max(r-1.75,abs(p.x-10.4)-0.9)); d=max(d,-sdCap(p,vec3(9.0,0.0,0.0),vec3(13.0,0.0,0.0),0.75,0.75));
  d=min(d,sdCap(p,vec3(3.4,0.0,1.4),vec3(1.6,0.0,3.0),0.42,0.42)); return d; }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=hx(0xb08a3c)*(0.7+0.5*fbm(p.xy*0.9)); gCol=mix(gCol,hx(0x1c1612),smoothstep(5.0,11.0,p.x+2.0*fbm(p.xy))); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.34,
};
// what the Gravekeeper drags (fig3d.js GIANT3D.grave tow): a length of heavy chain along +x (links turned about), and at
// its end a coffin, its foot toward him at the origin, along +x: six-sided, plain boards, a cross on its lid, one
// board sprung, the earth it came out of still on it
const CHAIN = {
  BONES,
  BOUNDS: [
    [-5.8, -1.7, -1.7],
    [5.8, 1.7, 1.7],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float link(vec3 p){ vec2 q=vec2(max(abs(p.x)-1.0,0.0),p.y); return length(vec2(length(q)-0.95,p.z))-0.36; }
float model(vec3 p){ return min(min(link(p),min(link(p-vec3(4.4,0.0,0.0)),link(p+vec3(4.4,0.0,0.0)))),min(link(vec3(p.x-2.2,p.z,p.y)),link(vec3(p.x+2.2,p.z,p.y)))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=mix(hx(0x6a6660),hx(0x6e3f22),smoothstep(0.4,0.62,fbm(p.xy*1.1+p.z)))*(0.8+0.3*vn(p.xy*2.0)); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.28,
};
const COFFIN = {
  BONES,
  BOUNDS: [
    [-1.6, -11.4, -0.6],
    [47.6, 11.4, 13.4],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float hexa(vec2 q, float g){ float w=q.x<33.0?mix(5.6,9.8,clamp(q.x/33.0,0.0,1.0)):mix(9.8,6.4,clamp((q.x-33.0)/13.0,0.0,1.0)); return max(max(-q.x,q.x-46.0),(abs(q.y)-w)*0.95)-g; } // narrow at the foot, widest at the shoulders
float box(vec3 p){ return max(hexa(p.xy,0.0),max(-p.z,p.z-9.6))-0.15; }
float lid(vec3 p){ vec3 q=p; q.z-=0.05*max(q.x-24.0,0.0)*step(0.0,q.y)*0.9; float d=max(hexa(q.xy,0.7),abs(q.z-10.6)-0.8); d=max(d,-(abs(q.y-0.2-0.3*sin(q.x*0.2))-0.14+step(q.z,10.9)*2.0)); return max(d,-(abs(abs(q.y)-5.0)-0.12+step(q.z,10.9)*2.0)); }
float crs(vec3 p){ return min(sdBox(p,vec3(27.0,0.0,11.8),vec3(9.0,0.9,0.35),0.1),sdBox(p,vec3(32.0,0.0,11.8),vec3(0.9,4.2,0.35),0.1)); }
float ring(vec3 p){ vec3 q=p-vec3(-0.4,0.0,6.0); return length(vec2(length(q.xy)-1.4,q.z))-0.32; }
float model(vec3 p){ return min(min(box(p),lid(p)),min(crs(p),ring(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float gr=fbm(vec2(p.x*0.16,p.y*2.6+p.z*2.6));
  if(crs(p)<min(box(p),lid(p))||ring(p)<min(box(p),lid(p))) gCol=mix(hx(0x7a766e),hx(0x6e3f22),smoothstep(0.45,0.65,fbm(p.xy*0.9)));
  else { gCol=mix(hx(0x7a5533),hx(0x4c321f),smoothstep(0.3,0.7,gr)); gCol=mix(gCol,hx(0x8d8468),smoothstep(0.62,0.8,fbm(p.xy*0.35+9.0))*0.5); }
  gCol=mix(gCol,hx(0x34281c),smoothstep(0.5,0.72,fbm(p.xy*0.2+p.z*0.25+2.0))*0.85+smoothstep(4.0,0.0,p.z)*0.4); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.6,
};
// what's coming through Patient Zero's back (fig3d.js GIANT3D.pz back): the gown split over it, three thin arms out to
// the elbow and the wrist, their hands closed or groping. Its back at the origin, its spine up +x, out along +z
const PZARMS = {
  BONES,
  BOUNDS: [
    [-11.0, -11.5, -2.5],
    [15.0, 11.5, 17.0],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float hnd(vec3 p, vec3 at, vec3 o, float cl){ o=normalize(o); vec3 s=normalize(cross(o,vec3(0.2,0.5,0.8))), u=cross(s,o); float d=sdEll(p,at,vec3(1.15));
  for(int i=0;i<5;i++){ float a=(float(i)-2.0)*0.36; vec3 dr=normalize(o*cos(a)+s*sin(a)); vec3 k=at+dr*2.1, t=k+normalize(dr*(1.0-cl)-u*(0.4+cl))*1.8; d=smin(d,smin(sdCap(p,at+dr*0.7,k,0.42,0.34),sdCap(p,k,t,0.33,0.15),0.2),0.25); } return d; }
float a1(vec3 p){ vec3 a=vec3(3.0,-2.6,0.0), b=vec3(7.5,-6.4,6.0), c=vec3(11.0,-4.2,12.4); return smin(smin(sdCap(p,a,b,1.9,1.05),sdCap(p,b,c,1.1,0.62),0.6),hnd(p,c,c-b,0.2),0.5); }
float a2(vec3 p){ vec3 a=vec3(-1.5,2.4,0.0), b=vec3(-3.0,7.2,5.0), c=vec3(2.6,9.0,9.6); return smin(smin(sdCap(p,a,b,1.7,0.95),sdCap(p,b,c,1.0,0.58),0.6),hnd(p,c,c-b,0.7),0.5); }
float a3(vec3 p){ vec3 a=vec3(-5.0,-1.6,0.0), b=vec3(-8.0,-3.6,4.4); return smin(sdCap(p,a,b,1.6,0.9),hnd(p,b,b-a,0.4),0.5); }
float mound(vec3 p){ return sdEll(p,vec3(-0.5,-0.4,-1.8),vec3(9.0,5.6,3.6))+0.5*(fbm(p.xy*0.4)-0.5)*2.0; }
float ribs(vec3 p){ float d=1e3; for(int i=0;i<5;i++){ float x=-5.0+float(i)*2.6; for(int s=0;s<2;s++){ float k=s==0?1.0:-1.0; vec3 a=vec3(x,k*3.6,0.4), b=vec3(x+0.4,k*3.2,3.2+0.6*sin(float(i)*2.0+k)), c=vec3(x+0.6,k*1.4,4.4+0.6*sin(float(i)*2.0+k)); d=min(d,min(sdCap(p,a,b,0.48,0.4),sdCap(p,b,c,0.4,0.14))); } } return d; }
float model(vec3 p){ return min(smin(mound(p),min(a1(p),min(a2(p),a3(p))),1.3),ribs(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec3 sk=mix(hx(0xa9ab8c),hx(0x7f8f72),fbm(p.xy*0.5)); float ar=min(a1(p),min(a2(p),a3(p)));
  if(ribs(p)<min(mound(p),ar)) gCol=hx(0xd6cbb0)*(0.75+0.4*fbm(p.xz)); else gCol=mix(mix(hx(0x7d1f18),hx(0x4a100e),fbm(p.xy*0.8)),sk,smoothstep(1.2,5.0,p.z+1.5*fbm(p.xy)));
  gCol=mix(gCol,hx(0x6a1a14),smoothstep(0.6,0.74,fbm(p.xy*0.7+p.z*0.5))*0.7); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.42,
};
// Patient Zero's IV pole, torn out of the ward with it (fig3d.js GIANT3D.pz): from the five-wheeled base at its foot (the
// origin; the legs across it) along +x, a chrome pole to the hooks at its top, and the bag hanging from one of them
// (when the pole stands, -x is down), its line cut and swinging
const IVPOLE = {
  BONES,
  BOUNDS: [
    [-2.0, -7.6, -7.6],
    [52.0, 7.6, 7.6],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
float legs(vec3 p){ float a=atan(p.z,p.y), r=length(p.yz); float sa=mod(a+0.6283,1.2566)-0.6283; vec2 q=vec2(cos(sa),sin(sa))*r;
  float leg=sdCap(vec3(p.x,q.x,q.y),vec3(0.6,0.0,0.0),vec3(0.2,6.2,0.0),0.42,0.36);
  float wheel=length(vec3(p.x+0.9,q.x-6.2,q.y))-0.95; return min(leg,wheel); }
float pole(vec3 p){ return sdCap(p,vec3(0.0,0.0,0.0),vec3(49.6,0.0,0.0),0.38,0.3); }
float hooks(vec3 p){ float d=sdCap(p,vec3(49.0,-4.0,0.0),vec3(49.0,4.0,0.0),0.24,0.24);
  for(int i=-1;i<=1;i+=2){ vec3 q=p-vec3(48.2,float(i)*4.0,0.0); d=min(d,length(vec2(length(q.xy)-0.8,q.z))-0.17+step(0.0,q.x)*0.0); } return d; }
float bag(vec3 p){ vec3 q=p-vec3(43.2,4.0,0.0); return sdBox(q,vec3(0.0),vec3(3.6,1.9,0.42),0.5); }
float line(vec3 p){ return sdCap(p,vec3(39.4,4.0,0.0),vec3(31.0,5.6,1.2),0.1,0.1); }
float model(vec3 p){ return min(min(min(legs(p),pole(p)),hooks(p)),min(bag(p),line(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99;
  float b=bag(p), m=model(p);
  if(b<=m+0.02){ gCol=mix(hx(0xd8dcc8),hx(0x7a8a30),smoothstep(43.8,40.0,p.x)); gCol=mix(gCol,hx(0xe8eae0),step(46.2,p.x)); } /* the bag: what's left in it, a sick yellow-green */
  else if(legs(p)<=m+0.02) gCol=hx(0x3a3c40)*(0.85+0.2*fbm(p.yz*1.2));
  else gCol=hx(0xb4b8bc)*(0.8+0.3*fbm(vec2(p.x*0.3,p.y+p.z)));
  gCol=mix(gCol,hx(0x5a2a1c),clamp((fbm(p.xy*0.6+5.0)-0.58)*1.8,0.0,0.6)*step(b,m+0.02)*0.0+clamp((fbm(vec2(p.x*0.4,p.y)+5.0)-0.6)*1.6,0.0,0.45)); } /* old blood on it */
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.3,
};
// the evac helicopter (the picture's own shape: src/render/shapes/vehicles.js), as a mesh for the 3D street: a UH-60-style
// medevac in olive drab, nose along +x, its wheels on z = 0, in the street's own units. Its main rotor is drawn apart
// (draw-props.js heliRotor: the blades smeared by their own speed)
const HELI = {
  BONES,
  BOUNDS: [
    [-67, -18.5, -0.25],
    [64, 18.5, 26.5],
  ],
  GLSL:
    LIB +
    `
int gCo; vec3 gCol;
  float sb(vec3 p, vec3 c, vec3 b, float r){ return sdBox(p,c,b-r,r); }
  float hull(vec3 p){ /* the fuselage lofted along its length: a blunt rounded nose, a boxy cabin, the tail cone sweeping up into the boom */
    float x=p.x, hw, zc, hh;
    if(x>92.0){ float t=clamp((x-92.0)/34.0,0.0,1.0), e=sqrt(max(0.0,1.0-t*t)); hw=18.5*e; hh=15.5*sqrt(max(0.0,1.0-t*t*0.8)); zc=16.0-3.0*t; }
    else if(x>16.0){ hw=19.5-0.8*smoothstep(80.0,92.0,x); hh=16.0; zc=16.0; }
    else { float t=smoothstep(16.0,-28.0,x); hw=mix(19.5,7.5,t); hh=mix(16.0,7.5,t); zc=mix(16.0,24.0,t); }
    vec2 q=vec2(abs(p.y),p.z-zc), b=vec2(max(hw,0.5),max(hh,0.5)); float r=min(min(b.x,b.y)*0.62,9.0); vec2 dd=abs(q)-b+r;
    float sec=length(max(dd,0.0))+min(max(dd.x,dd.y),0.0)-r;
    return max(sec*0.8,max(x-126.0,-30.0-x));
  }
  float heli(vec3 p){
    float d=hull(p);
    d=smax(d,-sb(p,vec3(45.0,sign(p.y)*20.5,16.0),vec3(19.0,3.2,10.5),1.0),0.8); /* the sliding cabin doors, open */
    d=smin(d,sb(p,vec3(40.0,0.0,33.0),vec3(30.0,9.5,6.0),4.0),3.0); /* the doghouse over the transmission */
    for(int s=-1;s<=1;s+=2){ float y=float(s)*11.5; d=smin(d,sdCap(p,vec3(6.0,y,32.0),vec3(52.0,y,32.5),6.0,5.2),2.0); /* the two engines */
      d=min(d,sdCap(p,vec3(4.0,float(s)*13.0,32.0),vec3(-4.0,float(s)*19.0,31.0),3.6,3.2)); } /* exhausts, turned out to the sides */
    d=smin(d,sdCap(p,vec3(48.0,0.0,38.0),vec3(48.0,0.0,45.0),3.4,3.0),1.0); d=min(d,sdSph(p,vec3(48.0,0.0,46.5),5.5)); /* mast and rotor head */
    d=smin(d,sdCap(p,vec3(-22.0,0.0,24.0),vec3(-114.0,0.0,27.0),7.6,4.4),3.0); /* tail boom */
    d=smin(d,sb(p,vec3(-118.0,0.0,35.0),vec3(10.0,2.6,13.0),1.8),1.4); /* tail pylon */
    d=min(d,sb(p,vec3(-114.0,0.0,22.5),vec3(7.0,34.0,1.4),1.2)); /* the stabilator */
    { vec3 c=vec3(-118.0,6.4,37.0); vec2 w=vec2(length(p.xz-c.xz)-12.5,abs(p.y-c.y)-0.7); d=min(d,min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.3); } /* tail rotor, a thin disc at the side of the pylon */
    for(int s=-1;s<=1;s+=2){ vec3 c=vec3(54.0,float(s)*24.5,5.2); vec2 w=vec2(length(p.xz-c.xz)-5.0,abs(p.y-c.y)-2.2); d=min(d,min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.5); d=min(d,sb(p,vec3(54.0,float(s)*21.5,9.0),vec3(3.0,3.0,5.0),1.0)); } /* main wheels on short struts */
    d=min(d,sdSph(p,vec3(-96.0,0.0,4.0),3.6)); d=min(d,sdCap(p,vec3(-96.0,0.0,5.0),vec3(-92.0,0.0,16.0),1.4,1.4)); /* tail wheel */
    return d;
  }
  float model(vec3 p){ p*=2.0; return max(heli(p),-p.z)*0.5; } /* (made at half size, for the mesh's number range: drawn twice it) */
  vec3 albH(vec3 p){
    vec3 c=hx(0x4b5135)*(0.9+0.14*fbm(p.xy*0.11)); c=mix(c,hx(0x5c5f45),clamp((fbm(p.xy*0.05+3.0)-0.55)*1.4,0.0,0.35)); /* olive drab, sun-faded in patches */
    float pl=step(abs(fract((p.x+4.0)/21.0)-0.5),0.016)*step(8.0,p.z)*step(-26.0,p.x); c*=1.0-0.2*pl; /* panel seams */
    if(p.x>96.0&&p.x<115.0&&p.z>17.0) c=mix(hx(0x0e161b),hx(0x5a6e7a),0.5*smoothstep(0.3,0.8,fract((p.x*0.6-p.y*0.8)*0.03+0.2))); /* windscreen */
    if(p.x>80.0&&p.x<96.0&&p.z>28.0&&abs(p.y)<13.0) c=mix(hx(0x1a2620),hx(0x3e5248),0.35*fbm(p.xy*0.2)); /* overhead windows, green-tinted */
    if(p.x>=115.0&&p.z>11.0) c=hx(0x1c1d18); /* the anti-glare nose */
    if(abs(abs(p.y)-20.5)<3.4&&p.x>26.0&&p.x<64.0&&p.z>5.5&&p.z<26.5) c=hx(0x141619); /* the dark cabin through the open doors */
    if(p.z>27.0&&abs(p.y)<16.0&&p.x>0.0&&p.x<58.0) c*=0.9; float eng=0.0; for(int s=-1;s<=1;s+=2){ if(length(p.yz-vec2(float(s)*15.5,31.5))<4.0&&p.x<4.0&&p.x>-6.0) eng=1.0; } if(eng>0.5) c=mix(hx(0x2a2622),hx(0x0a0908),0.6); /* sooty exhausts */
    if(length(p.xy-vec2(48.0,0.0))<6.0&&p.z>40.0) c=hx(0x2c2e2c); /* rotor head */
    if(p.x<-112.0&&abs(p.y-6.4)<1.2) c=hx(0x222320); /* tail rotor */
    if(p.z<10.5&&(abs(abs(p.y)-24.5)<2.8||p.x<-90.0)) c=hx(0x141414); /* tyres */
    { vec2 cq=p.xy-vec2(-40.0,0.0); if(max(abs(cq.x),abs(cq.y))<7.0&&p.z>27.0){ c=hx(0xe8e4da); if(min(abs(cq.x),abs(cq.y))<1.8&&max(abs(cq.x),abs(cq.y))<5.4) c=hx(0xb02020); } } /* the medevac cross on the boom */
    c=mix(c,hx(0x2a261e),clamp((fbm(p.xy*0.25+7.0)-0.6)*1.2,0.0,0.3)*smoothstep(12.0,4.0,p.z)); /* grime low down */
    return c*mix(0.62,1.0,smoothstep(1.0,30.0,p.z));
  }
  void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=albH(p*2.0); }
`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.55,
};
export const GUNS = {
  heli: HELI,
  spade: SPADE,
  lantern: LANTERN,
  gkstone: GSTONE,
  cfhose: HOSE,
  cfnozzle: NOZZLE,
  gkchain: CHAIN,
  gkcoffin: COFFIN,
  pzarms: PZARMS,
  ivpole: IVPOLE,
  axe: AXE,
  stopsign: SIGN,
  tyre: TYRE,
  rifle: gun(
    'rifle',
    [
      [-10.2, -1.5, -3],
      [22.9, 1.4, 6.2],
    ],
    0.23
  ),
  shotgun: gun(
    'shotgun',
    [
      [-11.6, -1.7, -1.8],
      [25.8, 1.3, 3.5],
    ],
    0.24
  ),
  smg: gun(
    'smg',
    [
      [-7.4, -1.6, -2.7],
      [13.4, 1.3, 4.1],
    ],
    0.19
  ),
  auto: gun(
    'auto',
    [
      [-10.9, -1.4, -2.8],
      [25.4, 1.7, 3.7],
    ],
    0.24
  ),
  hunter: gun(
    'hunter',
    [
      [-11.9, -1.3, -1.8],
      [27.6, 2.3, 5.1],
    ],
    0.23
  ),
  lever: gun(
    'lever',
    [
      [-11.1, -1.1, -2.4],
      [24.4, 1.1, 3.5],
    ],
    0.21
  ),
  lmg: gun(
    'lmg',
    [
      [-10.5, -2.3, -2.8],
      [29.7, 1.8, 5.4],
    ],
    0.27
  ),
  launcher: gun(
    'launcher',
    [
      [-10.7, -2.1, -1.8],
      [16, 2.1, 5.7],
    ],
    0.27
  ),
  pistol: {
    ...gun(
      'pistol',
      [
        [-2.1, -0.85, -2.4],
        [6.6, 0.85, 3.1],
      ],
      0.125
    ),
    SCALE: 1.2,
  }, // (a fifth over life size: in two hands at the chin it was lost between them)
  mag_rifle: mag(
    'rifle',
    [
      [2.6, -1, -5],
      [7.6, 1, 0.8],
    ],
    REGION.grip
  ),
  mag_smg: mag(
    'smg',
    [
      [2.8, -0.9, -5.2],
      [7.2, 0.9, 1.4],
    ],
    REGION.gun
  ),
  mag_auto: mag(
    'auto',
    [
      [2.6, -1.1, -3.6],
      [6, 1.1, 1],
    ],
    REGION.grip
  ),
  mag_lmg: mag(
    'lmg',
    [
      [0.2, -1.6, -3.7],
      [5.8, 2.1, 0.8],
    ],
    REGION.pack
  ),
  mag_pistol: {
    ...mag(
      'pistol',
      [
        [-2, -0.7, -2.7],
        [1.2, 0.7, 0.8],
      ],
      REGION.grip
    ),
    SCALE: 1.2,
  },
};
