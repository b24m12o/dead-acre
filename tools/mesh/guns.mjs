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
// each gun: its steel, its polymer and its light, as distances
const SHAPES = {
  // an AR-pattern carbine: the flat-top upper with its rail and rear sight, the charging handle, the lower and its
  // magazine well and trigger guard, a round handguard, the gas block's front sight, the flash hider, the buffer tube
  // and a collapsing stock, a raked grip, a light under the handguard; the curved magazine apart (magz)
  rifle: `
float steel(vec3 p){ float d=bx(p,vec3(3.4,0.0,2.1),vec3(5.0,0.62,0.72),0.2); d=min(d,bx(p,vec3(3.0,0.0,2.95),vec3(4.4,0.42,0.16),0.05));
  for(int i=0;i<9;i++) d=min(d,bx(p,vec3(-0.6+float(i)*0.95,0.0,3.12),vec3(0.2,0.44,0.1),0.03));
  d=min(d,bx(p,vec3(-1.0,0.0,3.5),vec3(0.45,0.38,0.42),0.1)); d=min(d,bx(p,vec3(2.2,0.0,1.0),vec3(3.4,0.58,0.55),0.2));
  d=min(d,bx(p,vec3(4.5,0.0,0.5),vec3(1.15,0.62,0.8),0.15)); d=min(d,bx(p,vec3(1.5,0.0,0.15),vec3(1.2,0.12,0.06),0.05)); d=min(d,bx(p,vec3(2.6,0.0,0.35),vec3(0.1,0.12,0.25),0.05));
  d=min(d,rodX(p,8.0,21.2,0.0,2.0,0.3)); d=min(d,bx(p,vec3(14.9,0.0,2.45),vec3(0.55,0.36,0.62),0.1)); d=min(d,bx(p,vec3(14.9,0.0,3.45),vec3(0.25,0.14,0.55),0.06));
  d=min(d,rodX(p,20.4,22.4,0.0,2.0,0.48)); d=min(d,rodX(p,-8.0,-1.5,0.0,2.0,0.42)); d=min(d,bx(p,vec3(-1.9,0.0,2.6),vec3(0.5,0.85,0.15),0.08)); return d; }
float poly(vec3 p){ float d=rodX(p,8.0,14.2,0.0,2.05,0.88); d=min(d,bxr(p,vec3(-0.3,0.0,-0.3),vec3(0.55,0.45,1.3),0.3,0.3));
  d=min(d,bx(p,vec3(-6.4,0.0,1.75),vec3(2.4,0.62,1.1),0.35)); d=min(d,bx(p,vec3(-6.6,0.0,0.75),vec3(1.8,0.55,0.45),0.3)); return d; }
float magz(vec3 p){ vec3 q=p-vec3(4.55,0.0,0.3); q.x-=0.06*q.z*q.z; return bx(q,vec3(0.0,0.0,-1.9),vec3(0.95,0.5,2.1),0.2)*0.8; }
float lamp(vec3 p){ return rodX(p,11.5,14.0,0.0,0.8,0.48); }`,
  // a pump shotgun: the receiver, a long barrel with its vent rib and bead, the magazine tube and its cap under it,
  // the ribbed pump, the stock and its grip, a side saddle of four shells on the receiver's left
  shotgun: `
float steel(vec3 p){ float d=bx(p,vec3(2.4,0.0,1.55),vec3(4.2,0.72,1.05),0.25); d=min(d,rodX(p,6.4,25.0,0.0,2.05,0.42)); d=min(d,bx(p,vec3(15.5,0.0,2.52),vec3(9.3,0.12,0.1),0.05));
  d=min(d,sdSph(p,vec3(24.7,0.0,2.68),0.2)); d=min(d,rodX(p,6.4,20.5,0.0,1.05,0.42)); d=min(d,rodX(p,20.2,21.0,0.0,1.05,0.5)); d=min(d,bx(p,vec3(0.6,0.0,0.35),vec3(1.2,0.13,0.08),0.05)); return d; }
float poly(vec3 p){ float d=bx(p,vec3(-6.2,0.0,1.0),vec3(4.4,0.62,1.15),0.45); d=smin(d,bxr(p,vec3(-1.4,0.0,0.2),vec3(0.8,0.5,1.0),0.3,0.4),0.5);
  float pm=rodX(p,11.0,15.4,0.0,1.15,0.78); pm+=0.08*smoothstep(0.6,0.9,abs(fract(p.x*1.1)*2.0-1.0)); return min(d,pm); }
float extra(vec3 p){ float d=1e3; for(int i=0;i<4;i++) d=min(d,sdCap(p,vec3(1.0+float(i)*0.78,0.9,0.75),vec3(1.0+float(i)*0.78,0.9,2.35),0.32,0.32)); return d; }
int extraReg(vec3 p){ return p.z<1.15?20:35; }
float lamp(vec3 p){ return rodX(p,15.0,17.4,0.0,0.15,0.5); }`,
  // a submachine gun: the round receiver and its cocking tube, the drum rear sight and hooded front sight, a short
  // barrel, the folded stock's two struts and its butt plate along the sides, a raked grip, the handguard; the curved
  // magazine apart
  smg: `
float steel(vec3 p){ float d=rodX(p,-1.6,8.6,0.0,1.75,0.72); d=min(d,bx(p,vec3(3.4,0.0,2.5),vec3(4.2,0.3,0.2),0.08)); d=min(d,bx(p,vec3(-0.9,0.0,2.85),vec3(0.4,0.45,0.45),0.15));
  d=min(d,bx(p,vec3(8.4,0.0,2.75),vec3(0.3,0.42,0.5),0.12)); d=min(d,rodX(p,8.6,12.8,0.0,1.75,0.3)); d=min(d,rodX(p,11.8,12.9,0.0,1.75,0.42)); d=min(d,rodX(p,5.0,10.5,0.0,2.55,0.25));
  for(int s=-1;s<=1;s+=2) d=min(d,rodX(p,-6.5,0.5,float(s)*0.85,1.4,0.16)); d=min(d,bx(p,vec3(-6.6,0.0,1.0),vec3(0.3,1.0,0.9),0.15));
  d=min(d,bx(p,vec3(1.0,0.0,0.7),vec3(1.6,0.5,0.5),0.2)); d=min(d,bx(p,vec3(1.0,0.0,-0.1),vec3(1.0,0.12,0.06),0.05)); d=min(d,bx(p,vec3(4.3,0.0,1.0),vec3(0.75,0.55,0.5),0.15)); return d; }
float poly(vec3 p){ float d=bxr(p,vec3(-0.2,0.0,-0.4),vec3(0.55,0.45,1.25),0.3,0.25); d=min(d,bx(p,vec3(7.0,0.0,1.3),vec3(1.6,0.78,0.72),0.35)); return d; }
float magz(vec3 p){ vec3 q=p-vec3(4.3,0.0,0.9); q.x-=0.05*q.z*q.z; return bx(q,vec3(0.0,0.0,-2.2),vec3(0.6,0.42,2.4),0.18)*0.8; }
float lamp(vec3 p){ return rodX(p,9.0,11.0,0.0,0.45,0.48); }`,
  // a magazine-fed auto shotgun: a boxy receiver with a rail, a long barrel and its muzzle brake, a polymer stock,
  // grip and handguard; the fat box magazine apart
  auto: `
float steel(vec3 p){ float d=bx(p,vec3(2.6,0.0,1.6),vec3(5.0,0.8,1.15),0.3); for(int i=0;i<8;i++) d=min(d,bx(p,vec3(-1.0+float(i)*1.0,0.0,2.85),vec3(0.22,0.45,0.15),0.04));
  d=min(d,rodX(p,7.0,23.0,0.0,1.95,0.5)); d=min(d,rodX(p,22.5,24.5,0.0,1.95,0.66)); d=min(d,bx(p,vec3(4.3,0.0,0.45),vec3(1.5,0.8,0.5),0.15)); return d; }
float poly(vec3 p){ float d=bx(p,vec3(-6.2,0.0,1.2),vec3(4.2,0.65,1.2),0.45); d=min(d,bxr(p,vec3(-0.2,0.0,-0.4),vec3(0.6,0.5,1.35),0.3,0.3)); d=min(d,bx(p,vec3(13.0,0.0,1.6),vec3(3.6,0.85,0.85),0.4)); return d; }
float magz(vec3 p){ return bx(p,vec3(4.3,0.0,-1.3),vec3(1.35,0.7,2.0),0.25); }
float lamp(vec3 p){ return rodX(p,15.5,18.0,0.0,0.45,0.5); }`,
  // a scoped hunting rifle: a bolt action, a long barrel, the scope on top, a walnut stock and fore-end
  hunter: `
float steel(vec3 p){ float d=bx(p,vec3(2.4,0.0,1.7),vec3(4.0,0.6,0.85),0.3); d=min(d,rodX(p,6.0,27.0,0.0,1.9,0.38));
  d=min(d,rodX(p,0.0,7.0,0.0,3.7,0.55)); d=min(d,sdCap(p,vec3(6.4,0.0,3.7),vec3(8.0,0.0,3.7),0.62,0.85)); d=min(d,sdCap(p,vec3(-1.4,0.0,3.7),vec3(0.2,0.0,3.7),0.8,0.62)); // the scope
  d=min(d,sdCap(p,vec3(0.6,0.6,1.8),vec3(0.4,1.7,1.4),0.18,0.3)); return d; } // the bolt handle
float poly(vec3 p){ return 1e3; }
float wood(vec3 p){ float d=bx(p,vec3(-6.0,0.0,1.0),vec3(5.0,0.6,1.25),0.45); d=smin(d,bx(p,vec3(-0.6,0.0,0.4),vec3(1.2,0.5,1.0),0.4),0.8); d=min(d,bx(p,vec3(11.0,0.0,1.3),vec3(5.0,0.7,0.75),0.4)); return d; }
float lamp(vec3 p){ return 1e3; }`,
  // a lever-action carbine: the receiver and its loop lever, a barrel over the magazine tube, walnut furniture
  lever: `
float steel(vec3 p){ float d=bx(p,vec3(1.6,0.0,1.5),vec3(3.0,0.6,1.05),0.3); d=min(d,rodX(p,4.0,24.0,0.0,2.0,0.42)); d=min(d,rodX(p,4.0,19.0,0.0,1.1,0.36));
  vec2 w=vec2(abs(length(vec2(p.x-0.4,p.z+0.9))-1.1)-0.2,abs(p.y)-0.15); d=min(d,min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.15); return d; } // the lever's loop
float poly(vec3 p){ return 1e3; }
float wood(vec3 p){ float d=bx(p,vec3(-5.8,0.0,0.9),vec3(4.5,0.6,1.15),0.45); d=min(d,bx(p,vec3(8.5,0.0,1.4),vec3(3.6,0.65,0.7),0.35)); return d; }
float lamp(vec3 p){ return 1e3; }`,
  // a belt-fed machine gun: the long receiver and its feed cover, the carry handle, a heavy barrel and flash hider, the
  // gas tube, the bipod folded under it, the front sight, a stock, grip and handguard, the belt of brass going in on
  // the left; the canvas box of rounds hung under it apart
  lmg: `
float steel(vec3 p){ float d=bx(p,vec3(3.0,0.0,1.9),vec3(6.2,0.95,1.3),0.3); d=min(d,bx(p,vec3(3.2,0.0,3.35),vec3(3.2,0.85,0.3),0.15));
  d=min(d,bx(p,vec3(9.4,0.0,4.0),vec3(1.6,0.2,0.22),0.1)); for(int s=-1;s<=1;s+=2) d=min(d,bx(p,vec3(9.4+float(s)*1.4,0.0,3.4),vec3(0.2,0.2,0.6),0.08));
  d=min(d,rodX(p,9.2,28.0,0.0,2.0,0.5)); d=min(d,rodX(p,27.0,29.0,0.0,2.0,0.64)); d=min(d,rodX(p,9.2,22.0,0.0,1.05,0.3)); d=min(d,bx(p,vec3(26.0,0.0,2.95),vec3(0.16,0.1,0.65),0.05));
  for(int i=-1;i<=1;i+=2) d=min(d,rodX(p,15.0,25.0,float(i)*0.45,0.6,0.18)); return d; }
float poly(vec3 p){ float d=bx(p,vec3(-6.0,0.0,1.5),vec3(3.8,0.68,1.3),0.4); d=min(d,bxr(p,vec3(0.0,0.0,-0.3),vec3(0.6,0.5,1.35),0.3,0.3)); d=min(d,bx(p,vec3(12.5,0.0,1.15),vec3(3.0,1.0,0.6),0.35)); return d; }
float extra(vec3 p){ return bx(p,vec3(3.0,1.05,0.9),vec3(1.6,0.28,0.5),0.15); }
int extraReg(vec3 p){ return 20; }
float magz(vec3 p){ float d=bx(p,vec3(3.0,0.25,-1.45),vec3(2.4,1.4,1.9),0.55); d-=0.1*smoothstep(0.7,1.0,abs(fract(p.x*0.7)*2.0-1.0)); return d; }
float lamp(vec3 p){ return 1e3; }`,
  // a single-shot grenade launcher: a fat short barrel, its leaf sight, a wooden stock
  launcher: `
float steel(vec3 p){ float d=rodX(p,3.0,16.0,0.0,2.3,1.45); d=min(d,bx(p,vec3(0.6,0.0,1.9),vec3(2.6,1.0,1.3),0.4)); d=min(d,bx(p,vec3(4.0,0.0,4.0),vec3(0.3,0.5,0.6),0.12)); return d; }
float poly(vec3 p){ return bx(p,vec3(0.0,0.0,-0.4),vec3(0.75,0.5,1.4),0.3); }
float wood(vec3 p){ return bx(p,vec3(-5.2,0.0,1.4),vec3(4.0,0.7,1.2),0.45); }
float lamp(vec3 p){ return 1e3; }`,
  // a pistol: the slide and its sights over the frame, the raked grip, the trigger guard, a light under the muzzle;
  // the magazine up inside the grip apart (only its base shows)
  pistol: `
float steel(vec3 p){ float d=bx(p,vec3(2.6,0.0,1.95),vec3(3.5,0.45,0.55),0.18); d+=0.06*step(abs(p.x+0.3),0.6)*smoothstep(0.55,0.85,abs(fract(p.x*2.6)*2.0-1.0)); /* grip serrations at the back of the slide */
  d=min(d,bx(p,vec3(5.6,0.0,2.58),vec3(0.12,0.1,0.15),0.04)); d=min(d,bx(p,vec3(-0.5,0.0,2.58),vec3(0.15,0.3,0.15),0.04)); d=min(d,rodX(p,6.0,6.15,0.0,1.95,0.2)); return d; } // the sights, the muzzle's crown
float poly(vec3 p){ float d=bx(p,vec3(2.2,0.0,1.05),vec3(2.7,0.4,0.38),0.15); d=min(d,bxr(p,vec3(-0.1,0.0,-0.35),vec3(0.62,0.42,1.4),0.3,0.3)); d=min(d,bx(p,vec3(1.3,0.0,0.45),vec3(0.9,0.1,0.06),0.04));
  d=smin(d,bx(p,vec3(-0.75,0.0,1.25),vec3(0.35,0.38,0.2),0.12),0.3); return d; } // the frame, the raked grip, the guard, the beavertail
float magz(vec3 p){ return bxr(p,vec3(-0.3,0.0,-0.9),vec3(0.5,0.38,1.35),0.15,0.3); }
float lamp(vec3 p){ return rodX(p,4.2,5.4,0.0,0.68,0.3); }`,
};
// what a shape leaves out gets a stand-in that is nowhere
const fill = src =>
  src +
  (src.includes('float wood(') ? '' : '\nfloat wood(vec3 p){ return 1e3; }') +
  (src.includes('float extra(') ? '' : '\nfloat extra(vec3 p){ return 1e3; } int extraReg(vec3 p){ return 0; }') +
  (src.includes('float magz(') ? '' : '\nfloat magz(vec3 p){ return 1e3; }');
const gun = (name, B) => ({
  BONES,
  BOUNDS: B,
  GLSL:
    LIB +
    fill(SHAPES[name]) +
    `
float model(vec3 p){ return min(min(min(min(steel(p),poly(p)),lamp(p)),wood(p)),extra(p)); } // (its magazine apart: mag_ below)
void attrs(vec3 p){ gPart=0; gU=0.5; float s=steel(p), o=poly(p), l=lamp(p), w=wood(p), x=extra(p);
  gReg=x<min(min(min(s,o),l),w)?extraReg(p):w<min(min(s,o),l)?45:l<min(s,o)?${REGION.lens}:s<o?${REGION.gun}:${REGION.grip}; }
`,
  REGION,
  SCALE: 1,
  RIGID: true, // all of a piece
  MRES: 0.35, // small and plain: a fine grid
});
// a gun's magazine on its own, in the gun's own place (seated, it is posed as the gun is; on a reload it comes away
// in the hand, and the empty one falls to the street): in the gun's polymer, its steel, or (the machine gun's box of
// rounds) olive canvas
const mag = (name, B, reg) => ({
  BONES,
  BOUNDS: B,
  GLSL:
    LIB +
    fill(SHAPES[name]) +
    `\nfloat model(vec3 p){ return magz(p); }\nvoid attrs(vec3 p){ gPart=0; gU=0.5; gReg=${reg}; }\n`,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: 0.35,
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
  ivpole: IVPOLE,
  axe: AXE,
  stopsign: SIGN,
  tyre: TYRE,
  rifle: gun('rifle', [
    [-10, -1.6, -2.3],
    [23, 1.6, 4.4],
  ]),
  shotgun: gun('shotgun', [
    [-11.2, -1.6, -1.6],
    [25.5, 1.6, 3.2],
  ]),
  smg: gun('smg', [
    [-7.5, -1.7, -2.2],
    [13.6, 1.7, 3.6],
  ]),
  auto: gun('auto', [
    [-11, -1.6, -2.2],
    [25.5, 1.6, 3.4],
  ]),
  hunter: gun('hunter', [
    [-12, -2.5, -1.5],
    [27.5, 2.5, 5],
  ]),
  lever: gun('lever', [
    [-11, -2, -3],
    [24.5, 2, 3.5],
  ]),
  lmg: gun('lmg', [
    [-10.5, -1.6, -2.2],
    [29.8, 1.7, 4.6],
  ]),
  launcher: gun('launcher', [
    [-10, -2.5, -2.5],
    [16.5, 2.5, 5],
  ]),
  pistol: {
    ...gun('pistol', [
      [-2.4, -1, -2.2],
      [6.4, 1, 3],
    ]),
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
