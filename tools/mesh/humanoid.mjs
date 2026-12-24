/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { fk22 } from './fk22.mjs';
import { CLAW } from './hands.mjs';
// The people-shaped dead as 3D shapes in their rest pose, for tools/mesh/build.mjs to turn into the meshes the game
// draws. One body, made to each one's build by a handful of knobs (humanoid(P), below): the ordinary zombie is a grown
// man in true proportions, about 55 of the game's units tall (7½ heads; arms to mid-thigh; legs half the height),
// gaunt; the others are him thinned, swollen, hulked out, stretched, given a big skull and a hanging jaw, a throat sac,
// a plate carrier and helmet, a riot shield. All share one skeleton (14 bones, in the same order, so the game poses
// them all with one piece of code); its joints move with the build. The game scales the big ones up (SCALE).
// x forward, y to its right, z up, feet on z = 0. The arms hang out a little from the body (an A pose), so skinning
// can swing them anywhere from there.
//
// The GLSL gives two things: model(p), the distance to the body; and attrs(p), what a point on the body is: which
// bone carries it (part), what it is (region) and how far along its limb it sits (u: 0 at the joint it hangs from, 1
// at its far end), which the game uses to cut sleeves and trouser legs to each zombie's own length.

// what a point is (attrs' region): the game colours each from the zombie's own skin, shirt, trousers and shoes, and
// its gear's own colours
export const REGION = {
  skin: 0,
  hair: 1,
  neck: 2,
  chest: 3,
  belly: 4,
  hips: 5,
  uarm: 6,
  farm: 7,
  hand: 8,
  thigh: 9,
  shin: 10,
  foot: 11,
  eye: 12,
  mouth: 13,
  vest: 14,
  helmet: 15,
  shield: 16,
  flesh: 17,
  hat: 18, // a hat's own colour
  hat2: 19, // and its second: a cap's mesh back, a police cap's band and peak
  metal: 20, // a badge
  band: 21, // the white band across a riot shield
  glass: 22, // a riot shield's window
  rim: 23, // the edge of a hood, round the face
  pack: 24, // a backpack, a bedroll strapped on top
  gun: 25, // a gun's blued steel
  grip: 26, // its polymer: stock, grip, magazine
  lens: 27, // the lens of the light on it
  sole: 28, // a boot's sole and heel
  glove: 29, // a glove
};
// the ordinary zombie's skeleton: each bone from its joint (where it turns) to its end; parent first
const BASE = [
  ['pelvis', -1, [0, 0, 29], [0, 0, 33]],
  ['spine', 0, [0, 0, 32.5], [0, 0, 38]],
  ['chest', 1, [0, 0, 38], [0, 0, 46.4]],
  ['head', 2, [0.2, 0, 46.4], [0.8, 0, 55.2]],
  ['uarmR', 2, [-0.5, 7.2, 44.4], [-0.5, 13.7, 36.6]],
  ['farmR', 4, [-0.5, 13.7, 36.6], [-0.2, 22.6, 25.9]],
  ['uarmL', 2, [-0.5, -7.2, 44.4], [-0.5, -13.7, 36.6]],
  ['farmL', 6, [-0.5, -13.7, 36.6], [-0.2, -22.6, 25.9]],
  ['thighR', 0, [0, 4, 28.4], [0.6, 4.3, 15.3]],
  ['shinR', 8, [0.6, 4.3, 15.3], [0, 4.5, 2.6]],
  ['footR', 9, [0, 4.5, 2.6], [5.4, 4.6, 1.0]], // a foot about a sixth of a man's height: any longer and they read as clown shoes
  ['thighL', 0, [0, -4, 28.4], [0.6, -4.3, 15.3]],
  ['shinL', 11, [0.6, -4.3, 15.3], [0, -4.5, 2.6]],
  ['footL', 12, [0, -4.5, 2.6], [5.4, -4.6, 1.0]],
];
const f = x => (Number.isInteger(x) ? x + '.0' : String(+x.toFixed(4)));

// what the dead may wear over the body, each a small mesh of its own that rides one bone (3 the head, 2 the chest, 7
// the left forearm), drawn with the figure it belongs to; the game picks them by who it was (a cop's cap, a road
// crew's hard hat, a hoodie's hood). Head-borne ones are made about the head (q: the head's own space, in head sizes)
const KIT_LIB = `
vec3 hq(vec3 p){ return (p-HC)/HS; }
// hair grown out over the scalp: down to the nape behind, the ears at the sides, the hairline in front
float hcap(vec3 q){ float h=sdEll(q,vec3(-0.55,0.0,1.0),vec3(3.34,2.78,3.3)); h=smax(h,q.x-1.3-q.z*0.35,0.4); return smax(h,-(q.z+0.9+max(0.0,-q.x-1.0)*0.5),0.4); }
float crownC(vec3 q){ float c=sdEll(q,vec3(-0.45,0.0,1.25),vec3(3.4,2.84,3.04)); return smax(c,-(q.z-1.0-0.15*q.x),0.25); }
float brimC(vec3 q){ q.z+=(q.x-2.0)*0.12; float b=sdEll(q,vec3(3.4,0.0,1.55),vec3(2.45,2.6,0.38)); return smax(b,-(q.x-1.4),0.2); }
float capQ(vec3 q){ return min(min(crownC(q),brimC(q)),sdSph(q,vec3(-0.35,0.0,4.28),0.38)); }
`;
const KIT = {
  // a baseball cap (a trucker's: a red front, the white mesh back)
  cap: {
    bone: 3,
    glsl: `
float model(vec3 p){ return capQ(hq(p))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; gReg=brimC(q)<crownC(q)||q.x>0.4?18:19; }`,
  },
  // the same, worn backwards
  capb: {
    bone: 3,
    glsl: `
vec3 bq(vec3 p){ vec3 q=hq(p); return vec3(-q.x,q.y,q.z+0.15); }
float model(vec3 p){ return capQ(bq(p))*HS; }
void attrs(vec3 p){ vec3 q=bq(p); gPart=3; gU=0.5; gReg=brimC(q)<crownC(q)||q.x>0.4?18:19; }`,
  },
  // a knit beanie, its cuff turned up
  beanie: {
    bone: 3,
    glsl: `
float bn(vec3 q){ float b=sdEll(q,vec3(-0.5,0.0,1.4),vec3(3.38,2.88,3.22)); float base=q.z-0.55-0.12*q.x; b-=0.24*(1.0-smoothstep(0.0,1.3,base)); return smax(b,-base,0.25); }
float model(vec3 p){ return bn(hq(p))*HS; }
void attrs(vec3 p){ gPart=3; gU=0.5; gReg=18; }`,
  },
  // a police officer's peaked cap: navy crown, black band and peak, a badge
  police: {
    bone: 3,
    glsl: `
float crownP(vec3 q){ float band=sdEll(q,vec3(-0.35,0.0,2.2),vec3(3.44,2.92,1.3)); band=smax(band,-(q.z-1.25-0.06*q.x),0.2);
  float top=sdEll(q,vec3(0.0,0.0,3.35),vec3(4.0,3.4,0.72)); return smin(band,top,0.7); }
float visor(vec3 q){ q.z+=(q.x-2.4)*0.2; return sdEll(q,vec3(2.7,0.0,1.4),vec3(2.0,2.6,0.4)); }
float badge(vec3 q){ return sdEll(q,vec3(3.3,0.0,2.5),vec3(0.4,0.6,0.62)); }
float model(vec3 p){ vec3 q=hq(p); return min(min(crownP(q),visor(q)),badge(q))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; float c=crownP(q), v=visor(q), b=badge(q);
  gReg=b<min(c,v)+0.05?20:v<c?19:(q.z<2.25-0.06*q.x?19:18); }`,
  },
  // a hard hat: a dome with a ridge along the top and a brim all round
  hard: {
    bone: 3,
    glsl: `
float hh(vec3 q){ float d=sdEll(q,vec3(-0.35,0.0,1.85),vec3(3.62,3.08,3.0)); d=smax(d,-(q.z-0.9-0.08*q.x),0.2);
  float b=min(sdEll(q,vec3(0.1,0.0,0.98),vec3(4.4,3.68,0.38)),sdEll(q,vec3(3.0,0.0,1.05),vec3(2.0,2.4,0.38)));
  d=min(d,b); return smin(d,sdCap(q,vec3(-3.0,0.0,4.35),vec3(1.0,0.0,4.65),0.5,0.42),0.4); }
float model(vec3 p){ return hh(hq(p))*HS; }
void attrs(vec3 p){ gPart=3; gU=0.5; gReg=18; }`,
  },
  // a firefighter's helmet: the long brim behind, a comb on top, the badge on the front
  fire: {
    bone: 3,
    glsl: `
float fbadge(vec3 q){ return sdBox(q,vec3(3.15,0.0,2.5),vec3(0.2,1.0,1.05),0.25); }
float fh(vec3 q){ float d=sdEll(q,vec3(-0.4,0.0,1.9),vec3(3.66,3.12,3.02)); d=smax(d,-(q.z-0.9-0.06*q.x),0.2);
  float bz=0.95+min(q.x,0.0)*0.24; d=min(d,sdEll(vec3(q.x,q.y,q.z-bz),vec3(-1.1,0.0,0.0),vec3(5.4,3.95,0.42)));
  d=smin(d,sdCap(q,vec3(-3.3,0.0,4.2),vec3(0.8,0.0,4.75),0.55,0.45),0.4); return smin(d,fbadge(q),0.3); }
float model(vec3 p){ return fh(hq(p))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; gReg=fbadge(q)<0.1?20:18; }`,
  },
  // hair up in a bun
  bun: {
    bone: 3,
    glsl: `
float model(vec3 p){ vec3 q=hq(p); return smin(hcap(q),sdSph(q,vec3(-3.15,0.0,2.3),1.45),0.5)*HS; }
void attrs(vec3 p){ gPart=3; gU=0.5; gReg=1; }`,
  },
  // long hair, down the back and past the ears, lank
  long: {
    bone: 3,
    glsl: `
float model(vec3 p){ vec3 q=hq(p);
  float d=smin(hcap(q),sdEll(q,vec3(-2.45,0.0,-2.3),vec3(1.45,2.9,3.8)),0.9);
  d=smin(d,sdEll(vec3(q.x,abs(q.y),q.z),vec3(-0.7,2.3,-1.3),vec3(1.5,0.75,2.9)),0.7);
  d=smax(d,-(q.z+6.2),0.5);
  return (d+(vn(q.yz*vec2(3.0,0.8)+q.x)-0.5)*0.16)*HS; }
void attrs(vec3 p){ gPart=3; gU=0.5; gReg=1; }`,
  },
  // a hood pulled up, the face in the dark of it
  hood: {
    bone: 3,
    glsl: `
float hd(vec3 q){ float o=sdEll(q,vec3(-0.75,0.0,0.55),vec3(4.15,3.52,4.25));
  o=smin(o,sdCap(q,vec3(-1.4,0.0,-2.6),vec3(-1.0,0.0,-5.6),3.05,3.5),1.2); // down over the neck to the shoulders
  o=smax(o,-sdEll(q,vec3(3.0,0.0,0.1),vec3(2.45,2.35,3.1)),0.5); // the opening round the face
  o=smax(o,-sdCap(q,vec3(3.1,0.0,-1.2),vec3(3.4,0.0,-7.0),2.3,2.3),0.5); // and under the chin
  return o+(sin(q.z*1.6+q.y*0.7)*0.06); }
float model(vec3 p){ return hd(hq(p))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; gReg=q.x>1.9?23:3; }`,
  },
  // a hoodie's hood, down: bunched on the upper back
  hoodd: {
    bone: 2,
    glsl: `
float model(vec3 p0){ vec3 p=vec3(p0.x/TD,abs(p0.y)/TW,p0.z-ZU); float k=min(TD,TW);
  float d=smin(sdEll(p,vec3(-3.55,0.0,44.6),vec3(1.7,3.3,1.9)),sdEll(p,vec3(-3.0,1.9,45.5),vec3(1.8,2.3,1.5)),1.0);
  d=smax(d,-sdCap(p,vec3(-0.4,0.0,44.0),vec3(-0.6,0.0,49.0),2.0,2.0),0.6); // round the neck
  return (d+sin(p.y*2.2+p.z)*0.08)*k; }
void attrs(vec3 p){ gPart=2; gU=0.5; gReg=3; }`,
  },
  // the Soldier's helmet: high-cut over the ears, a shroud and its rails, the headset's cups under it, goggles pushed up
  helm: {
    bone: 3,
    live: 1,
    mres: 0.36,
    glsl: `
float shl(vec3 q){ vec3 a=vec3(q.x,abs(q.y),q.z); float h=sdEll(a,vec3(-0.45,0.0,1.55),vec3(3.75,3.2,3.35)); float cut=q.z+0.1+0.5*smoothstep(1.2,-2.6,q.x)*1.6-0.35*smoothstep(1.0,2.6,q.x);
  h=smax(h,-cut,0.35); return smax(h,q.x-3.05,0.35); }
float rail(vec3 q){ vec3 a=vec3(q.x,abs(q.y),q.z); return sdBox(a,vec3(-0.3,3.12,1.35),vec3(1.7,0.16,0.3),0.12); }
float cups(vec3 q){ vec3 a=vec3(q.x,abs(q.y),q.z); float d=sdEll(a,vec3(-0.35,3.05,-0.55),vec3(1.2,0.85,1.5)); return smin(d,sdCap(a,vec3(-0.35,3.2,0.6),vec3(-0.4,3.05,1.9),0.3,0.24),0.3); }
float shroud(vec3 q){ return min(sdBox(q,vec3(3.0,0.0,2.75),vec3(0.3,0.75,0.7),0.12),sdBox(q,vec3(-4.0,0.0,1.4),vec3(0.35,1.0,0.8),0.2)); }
float gog(vec3 q){ vec3 a=vec3(q.x,abs(q.y),q.z); return sdBox(a-vec3(-0.12*a.y*a.y,0.0,0.0),vec3(3.35,0.0,1.55),vec3(0.42,2.0,0.72),0.35); }
float strap(vec3 q){ vec3 a=vec3(q.x,abs(q.y),q.z); return max(shl(q)-0.16,abs(q.z-1.6-0.12*(q.x-3.0))-0.42); }
float model(vec3 p){ vec3 q=hq(p); return min(min(min(shl(q),rail(q)),min(cups(q),shroud(q))),min(gog(q),strap(q)))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; float a=shl(q), b=min(rail(q),min(cups(q),shroud(q))), g=gog(q), t=strap(q); gReg=15; if(b<a+0.02) gReg=49; if(t<min(a,b)+0.02) gReg=46; if(g<min(min(a,b),t)+0.03) gReg=q.x>3.45&&abs(q.y)<1.75&&abs(q.z-1.55)<0.55?52:49; }`,
  },
  // the Gunslinger's hat (and the Deputy's): a wide brim, its sides turned up a little, a pinched crown, a band
  brim: {
    bone: 3,
    live: 1,
    mres: 0.4,
    glsl: `
float crown(vec3 q){ float c=sdEll(q,vec3(-0.45,0.0,2.3),vec3(3.35,2.95,3.6)); c=smax(c,q.z-4.9,0.7); c=smax(c,-(q.z-1.0),0.2); return smax(c,-sdEll(q,vec3(-0.45,0.0,5.6),vec3(2.4,0.75,1.0)),0.5); }
float brm(vec3 q){ float r=length(vec2((q.x+0.3)*0.86,q.y)); float z=q.z-1.15-0.055*q.y*q.y+0.035*q.x*q.x; return length(max(vec2(r-4.9,abs(z)-0.16),0.0))+min(max(r-4.9,abs(z)-0.16),0.0)-0.14; }
float model(vec3 p){ vec3 q=hq(p); return smin(crown(q),brm(q),0.35)*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; gReg=q.z>1.35&&q.z<2.3&&crown(q)<0.12?19:18; }`,
  },
  // the riot shield: a tall, curved, black slab strapped along the left forearm, before the middle of its body; a white
  // band across it, a window above
  shield: {
    bone: 7,
    gear: 'riot',
    mres: 1.05,
    glsl: `
vec3 sh(vec3 p){ vec3 q=vec3(p.x,-p.y,p.z); vec3 d=normalize(FIN-ELB), w=normalize(cross(d,vec3(1.0,0.0,0.0)));
  vec3 l=q-(ELB-d*1.0+w*4.5+vec3(4.0,0.0,0.0)); float a=dot(l,d), b=dot(l,w); return vec3(l.x+b*b*0.014,b,a); }
float model(vec3 p){ return sdBox(sh(p),vec3(0.0),vec3(0.3,9.6,16.0),0.6); }
void attrs(vec3 p){ vec3 s=sh(p); gPart=7; gU=0.5; gReg=16;
  if(abs(s.y)<8.6&&s.z>2.0&&s.z<5.2) gReg=21; else if(abs(s.y)<5.6&&s.z>8.0&&s.z<13.5) gReg=22; }`,
  },
  // the armoured brute: a riot officer who outgrew his armour. The back plate rides on the hump, burst at its seams, the
  // white band across it (as on the shields); a hard cap on each shoulder; two straps still holding it on
  plates: {
    bone: 2,
    gear: 'hulk',
    mres: 0.8,
    box: [
      [-17, -23, -22],
      [15, 23, 9],
    ],
    glsl: `
float skin0(vec3 p){ float a,b,c; return trunk(p,a,b,c); }
vec3 nq(vec3 p){ return vec3(p.x/TD,abs(p.y)/TW,p.z-ZU); }
float back(vec3 p){ vec3 q=nq(p); float d=skin0(p)-1.9; d=smax(d,(q.x+0.4+0.06*q.y*q.y)*TD,0.5); d=smax(d,(q.y-4.7+0.12*(q.z-42.0))*TW,0.8); d=smax(d,abs(q.z-41.2)-6.6,0.8);
  return max(d,-(abs(q.z-37.6-0.05*q.y*q.y)-0.22)); }
float caps_(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z), c=SHO+vec3(-0.3,0.4,0.2), o=normalize(vec3(-0.1,0.72,0.69)); float g=dot(q-c,o), r=5.9;
  /* three lames, each lapping the next down the arm */ float t=acos(clamp(dot(normalize(q-c),normalize(vec3(-0.1,0.25,0.96))),-1.0,1.0)), l=fract(t/0.44);
  float side=dot(q-c,normalize(cross(o,vec3(1.0,0.0,0.0)))); float d=abs(length((q-c)*vec3(1.08,1.0,1.0))-r-0.75*l)-0.45; d=smax(d,abs(q.x-c.x)-4.7+0.05*side*side,0.6); return max(d,max(t-1.32,-(q.y-c.y+2.2))*r); }
float straps(vec3 p){ vec3 q=nq(p); float d=skin0(p)-0.75; return max(d,max(abs(q.z-35.6)-0.8,-(q.x+1.0))); }
float over_(vec3 p){ vec3 q=nq(p); float d=skin0(p)-0.75; return max(max(d,abs(q.y-3.4)-0.75),max(41.0-q.z,-q.x-0.4)); }
float model(vec3 p){ return min(min(back(p),caps_(p)),min(straps(p),over_(p)))*0.8; }
void attrs(vec3 p){ gPart=2; gU=0.5; vec3 q=nq(p); float b=back(p), c=caps_(p), t=min(straps(p),over_(p)); gReg=16; if(t<min(b,c)) gReg=49; else if(c<b) gReg=15; else if(b<c&&abs(q.x+3.9)<0.85&&q.y<3.9) gReg=21; }`,
  },
  // and his helmet, far too small for him now, jammed down on it
  bhelm: {
    bone: 3,
    gear: 'hulk',
    glsl: `
float model(vec3 p){ vec3 q=hq(p); float d=sdEll(q,vec3(-0.45,0.0,1.5),vec3(4.0,3.5,3.7)); d=smax(d,-(q.z+0.2+0.5*smoothstep(1.2,-2.6,q.x)*1.4),0.35); return min(d,sdBox(q,vec3(3.2,0.0,2.2),vec3(0.5,2.3,0.8),0.4))*HS; }
void attrs(vec3 p){ vec3 q=hq(p); gPart=3; gU=0.5; gReg=q.x>2.9&&abs(q.z-2.2)<1.0?22:16; if(abs(q.y)<0.8&&q.z>3.0) gReg=21; }`,
  },
};
const v = a => `vec3(${a.map(f).join(',')})`;
// the knobs, all 1 (or 0) for the ordinary zombie:
//   tw, td: the trunk's width and depth; sw: the shoulders' width; lt: how thick the limbs are; al, ll: arm and leg
//   length; hs: the head's size; jaw: how far the jaw hangs open; belly: a swollen gut; throat: a swollen throat sac;
//   bumps: boils and swellings all over; hulk: a hulk's muscle (a hump over the shoulders, a slab of chest, forearms
//   bigger than the upper arms); neck: the neck's length; gear: 'armor' (plate carrier, helmet) or 'riot'
//   (and a shield); wears: gear that's only on some of them (a kit, not part of the body); dress: has its own hats, hoods and hair to wear (see KIT; the game fits the ordinary zombie's to
//   the others); scale: what the game scales it by; grip: hands made to hold a haft (fingers closed round a hole
//   across the palm, the thumb over them: what a giant carries goes through it; fig3d.js turns and sets the fist on it);
//   bare: no hands at all, its forearms ending at the wrist (the living's are a mesh of their own: hands.mjs)
export function humanoid(P0 = {}) {
  const P = {
    tw: 1,
    td: 1,
    sw: 1,
    lt: 1,
    al: 1,
    ll: 0.95, // a touch shorter in the leg than the first cut: lying in the street they read too long
    hs: 1,
    jaw: 0,
    belly: 0,
    throat: 0,
    bumps: 0,
    hulk: 0,
    neck: 1,
    gear: null,
    wears: null,
    pack: 0,
    grip: 0,
    bare: 0,
    tank: 0,
    kit: 0,
    dress: 0,
    scale: 1,
    mres: 1,
    ...P0,
  };
  // the skeleton, moved with the build: the legs lengthen from the ground up (the hips ride on them), the arms from the
  // shoulders (which sit wider or narrower), the head on its neck
  const dz = (P.ll - 1) * 28.4; // the legs' extra length raises everything above them
  const up = p => [p[0], p[1], p[2] + dz];
  const B = BASE.map(b => [b[0], b[1], [...b[2]], [...b[3]]]);
  for (const b of B) {
    if (/^(thigh|shin|foot)/.test(b[0])) {
      const s = p => [p[0], p[1] * Math.min(P.tw, 1.25), p[2] * P.ll];
      b[2] = s(b[2]);
      b[3] = s(b[3]);
    } else {
      b[2] = up(b[2]);
      b[3] = up(b[3]);
    }
  }
  B[3][3][2] = B[3][2][2] + (55.2 - 46.4) * P.hs * P.neck;
  for (const [u, fa] of [
    [4, 5],
    [6, 7],
  ]) {
    const sho = B[u][2],
      s = [sho[0], sho[1] * P.sw, sho[2]],
      e0 = B[u][3],
      fin = B[fa][3],
      e = [s[0] + (e0[0] - sho[0]) * P.al, s[1] + (e0[1] - sho[1]) * P.al, s[2] + (e0[2] - sho[2]) * P.al],
      fi = [e[0] + (fin[0] - e0[0]) * P.al, e[1] + (fin[1] - e0[1]) * P.al, e[2] + (fin[2] - e0[2]) * P.al];
    B[u][2] = s;
    B[u][3] = e;
    B[fa][2] = e;
    B[fa][3] = fi;
  }
  const J = {};
  for (const [n, , a, b] of B) {
    J[n] = a;
    J[n + 'E'] = b;
  }
  const xs = B.flatMap(b => [b[2], b[3]]),
    m = 6 * Math.max(P.tw, P.td, P.lt, P.hs, 1 + P.belly) + 4,
    lo = [0, 1, 2].map(i => Math.min(...xs.map(p => p[i])) - m),
    hi = [0, 1, 2].map(i => Math.max(...xs.map(p => p[i])) + m);
  lo[2] = -1;
  hi[2] += 4 * P.hs;
  const Z = dz; // everything on the trunk and head, up by the legs' extra length
  const BODY = `
const float HULK=${f(P.hulk)}, TW=${f(P.tw)}, TD=${f(P.td)}, LT=${f(P.lt)}, HS=${f(P.hs)}, JAW=${f(P.jaw)}, BELLY=${f(P.belly)}, THROAT=${f(P.throat)}, BUMPS=${f(P.bumps)}, ZU=${f(Z)}, GRIP=${f(P.grip)}; const int FINGERS=0;
// bones' joints (see the skeleton); the wrist sits 8 along the forearm bone (as long as its arm), which runs on to the
// fingertips
const vec3 SHO=${v(J.uarmR)}, ELB=${v(J.farmR)}, FIN=${v(J.farmRE)};
const vec3 HIP=${v(J.thighR)}, KNEE=${v(J.shinR)}, ANK=${v(J.footR)}, TOE=${v(J.footRE)};
const vec3 NB=${v(J.head)}; // the base of the neck
const vec3 HC=NB+vec3(0.3,0.0,4.8*HS*${f(P.neck)}); // the middle of the head
int gPart; int gReg; float gU;
float best; // the nearest part so far, for attrs
void near(float d, int part, int reg, float u){ if(d<best){ best=d; gPart=part; gReg=reg; gU=clamp(u,0.0,1.0); } }
float along(vec3 p, vec3 a, vec3 b){ vec3 ba=b-a; return dot(p-a,ba)/dot(ba,ba); }
// cloth: soft folds and a little sag
float folds(vec3 p, float k){ return (sin(p.z*1.9+sin(p.y*0.9)*1.8)*0.5+sin(p.y*1.3-p.z*1.0)*0.35)*0.14*k+(fbm(p.yz*0.65+p.x*0.3)-0.5)*0.22*k; }
// boils and swellings, where the build has them
float boils(vec3 p){ return BUMPS>0.0?-smoothstep(0.55,0.85,vn(p.xy*0.42+p.z*0.31+vec2(3.1,1.7)))*BUMPS*1.6-smoothstep(0.6,0.9,vn(p.yz*0.7+p.x*0.2))*BUMPS*0.6:0.0; }
// the trunk: chest, belly, hips (made at the ordinary build, then widened and deepened to this one's)
float trunk(vec3 p0, out float dChest, out float dBelly, out float dHips){
  vec3 p=vec3(p0.x/TD,p0.y/TW,p0.z-ZU); float k=min(TD,TW);
  vec3 q=vec3(p.x,abs(p.y),p.z);
  float ch=sdEll(q,vec3(-0.4,0.0,40.2),vec3(3.5,5.5,5.2));
  ch=smin(ch,sdCap(q,vec3(-0.6,0.0,44.2),vec3(-0.6,6.4,44.3),1.9,1.7),1.8); // the yoke of the shoulders
  ch=smin(ch,sdSph(q,vec3(-0.4,7.2,43.9),2.2),1.2); // the shoulder, bony
  ch=smin(ch,sdEll(q,vec3(-2.5,3.0,41.6),vec3(1.5,2.6,2.8)),1.1); // the shoulder blades, sharp
  ch=smax(ch,-sdCap(q,vec3(3.0,0.0,44.0),vec3(3.6,0.0,39.5),0.7,0.45),1.0); // the breastbone hollow
  ch+=folds(p,1.0)*0.8-sin(q.z*3.0)*0.08*smoothstep(2.6,3.8,q.x)*step(35.5,q.z); // ribs through the cloth
  float be=sdEll(q,vec3(-0.3,0.0,34.2),vec3(2.8,4.5,3.8)); be=smax(be,-(2.8-q.x+(q.z-34.2)*(q.z-34.2)*0.07),1.4*(1.0-min(1.0,BELLY))); // the belly, sunken
  if(BELLY>0.0) be=smin(be,sdEll(q,vec3(0.8+BELLY*1.3,0.0,33.6-BELLY*1.5),vec3(2.8+BELLY*2.8,4.2+BELLY*2.0,3.8+BELLY*2.7)),2.6); // swollen, sagging
  be+=folds(p,1.0);
  float hp=sdEll(q,vec3(-0.3,0.0,29.6),vec3(3.3,5.4,3.3));
  hp=smin(hp,sdEll(q,vec3(-1.5,2.6,28.1),vec3(2.3,2.5,2.8)),1.1); // the seat
  hp=smin(hp,sdCap(q,vec3(0.2,0.0,31.9),vec3(0.1,5.0,31.7),0.6,0.6),0.6); // the belt
  if(HULK>0.0){ ch=smin(ch,sdEll(q,vec3(-2.2,0.0,44.6),vec3(3.0,5.6,2.6)*(1.0+HULK*0.25)),2.4); // the hump of muscle over its shoulders, burying its neck
    ch=smin(ch,sdEll(q,vec3(1.6,2.6,41.2),vec3(2.4,3.0,2.6)),1.6); } // a slab of chest
  dChest=ch*k+boils(p0); dBelly=be*k+boils(p0); dHips=hp*k;
  return smin(smin(dChest,dBelly,1.9*k),dHips,1.6*k);
}
float head(vec3 p, out float dNeck, out float dSkull){
  vec3 q=(vec3(p.x,abs(p.y),p.z)-HC)/HS;
  float sk=sdEll(q,vec3(-0.4,0.0,0.9),vec3(3.1,2.5,3.1)); // the skull
  sk=smin(sk,sdEll(q,vec3(1.3,0.0,-1.6-JAW*1.3),vec3(1.9,1.9,1.7+JAW*0.3)),1.0); // the jaw, hanging (open, on some)
  sk=smin(sk,sdEll(q,vec3(2.1,1.1,0.0),vec3(1.0,0.9,1.0)),0.6); // cheekbones
  sk=smin(sk,sdCap(q,vec3(2.5,0.0,0.9),vec3(3.2,0.0,-0.3),0.42,0.55),0.5); // the nose
  sk=smin(sk,sdEll(q,vec3(-0.4,2.5,0.2),vec3(0.75,0.35,1.05)),0.35); // the ears
  sk=smin(sk,sdCap(q,vec3(2.3,-1.6,1.4),vec3(2.3,1.6,1.4),0.55,0.55),0.6); // the brow
  sk=smax(sk,-sdSph(q,vec3(2.65,1.05,0.6),0.68),0.3); // the eye sockets
  sk=smax(sk,-sdEll(q,vec3(2.9,0.0,-1.9-JAW*0.9),vec3(0.85+JAW*0.5,1.2+JAW*0.35,0.42+JAW*1.15)),0.35); // the mouth: slack, or gaping
  sk+=(fbm(q.xy*1.3+q.z*0.6)-0.5)*0.15;
  sk*=HS;
  float nk=sdCap(p,NB+vec3(-0.4,0.0,-2.8),HC+vec3(-0.8,0.0,-2.4*HS),1.7*min(TW,1.6),1.45*HS);
  nk=smin(nk,sdCap(vec3(p.x,abs(p.y),p.z),NB+vec3(-0.5,0.4,-2.0),HC+vec3(-0.2,1.5*HS,-2.6*HS),0.55,0.45),0.8); // the cords of the neck
  if(THROAT>0.0) nk=smin(nk,sdEll(p,HC+vec3(1.0,0.0,-4.2*HS),vec3(2.2,2.5,2.0)*THROAT),1.2); // the throat sac, swollen with what it spits
  dNeck=nk+boils(p); dSkull=sk;
  return smin(sk,dNeck,1.0);
}
// a fist closed round a haft: in the hand's own frame (a along the forearm to the fingers, b across the knuckles, the
// thumb's side +b, pm out of the palm), a hole of GRIP hand-sizes across the palm at the fingers' roots (at
// W+(2.4a+1.25pm)hk: fig3d.js puts it on the haft), each finger curled round it from the knuckles to its tip against
// the palm, the thumb from the heel of the hand over the first two
float fingerArc(vec3 q, vec3 c, vec3 a, vec3 b, vec3 pm, float t, float rr, float fr){
  vec3 d=q-c; float u=dot(d,a), w=dot(d,pm), z=dot(d,b)-t;
  float ph=atan(w,u); if(ph<-1.75) ph+=6.2832;
  if(ph<=3.35) return length(vec2(length(vec2(u,w))-rr,z))-fr;
  vec3 e0=c+(a*cos(-1.75)+pm*sin(-1.75))*rr+b*t, e1=c+(a*cos(3.35)+pm*sin(3.35))*rr+b*t;
  return min(length(q-e0),length(q-e1))-fr; }
float fist(vec3 q, vec3 W, vec3 a, vec3 b, vec3 pm, float hk){
  vec3 C=W+(a*2.4+pm*1.25)*hk; float rr=(GRIP+0.4)*hk;
  vec3 d=q-(W+(a*1.35+pm*0.15)*hk); vec3 l=vec3(dot(d,a),dot(d,b),dot(d,pm));
  float h=sdEll(l,vec3(0.0),vec3(1.45,1.3,0.72)*hk); // the palm and the back of the hand
  h=smin(h,fingerArc(q,C,a,b,pm,1.02*hk,rr,0.37*hk),0.25*hk); // the forefinger
  h=smin(h,fingerArc(q,C,a,b,pm,0.34*hk,rr,0.38*hk),0.2*hk);
  h=smin(h,fingerArc(q,C,a,b,pm,-0.34*hk,rr,0.36*hk),0.2*hk);
  h=smin(h,fingerArc(q,C,a,b,pm,-0.98*hk,rr*0.95,0.31*hk),0.2*hk); // the little finger
  vec3 t0=W+(a*0.9+b*1.15+pm*0.35)*hk, t1=C+(-a*0.35+b*1.45+pm*0.55)*hk, t2=C+(a*0.15+b*0.55+pm*(rr/hk+0.28))*hk;
  h=smin(h,min(sdCap(q,t0,t1,0.48*hk,0.4*hk),sdCap(q,t1,t2,0.4*hk,0.33*hk)),0.3*hk); // the thumb
  vec3 e=q-C; return smax(h,-(length(e-b*dot(e,b))-GRIP*hk),0.1*hk); } // (the hole kept clear)
// the hand's frame, its wrist and size (q: the arm's side mirrored to +y)
void handFrame(out vec3 W, out vec3 a, out vec3 b, out vec3 pm, out float hk){
  a=normalize(FIN-ELB); W=ELB+a*length(FIN-ELB)*0.57; b=normalize(vec3(1.0,0.0,0.0)-a*a.x); pm=normalize(cross(a,b));
  hk=mix(1.0,LT,0.6); }
${CLAW}
// one arm (s = 1 its right, -1 its left): upper arm, forearm, hand
float arm(vec3 p, float s, out float dU, out float dF, out float dH){
  vec3 q=vec3(p.x,p.y*s,p.z);
  vec3 dir=normalize(FIN-ELB); float fl=length(FIN-ELB); vec3 WRI=ELB+dir*fl*0.57;
  float u=sdCap(q,SHO+vec3(0.0,0.1,-0.4),ELB,1.85*LT,1.45*LT); u=smin(u,sdEll(q,mix(SHO,ELB,0.35)+vec3(0.3,0.0,0.0)*LT,vec3(1.45,1.5,2.5)*LT),0.8*LT); // the biceps
  float f=sdCap(q,ELB,WRI,1.45*LT*(1.0+HULK*0.35),1.0*LT*(1.0+HULK*0.45)); f=smin(f,sdSph(q,ELB,1.5*LT),0.5*LT); // the elbow's knob (a hulk's forearms outgrow its upper arms)
  float hk=mix(1.0,LT,0.6); // the hands grow less than the arms
  float h;
  ${P.bare ? 'h=1e3;' : `{ vec3 W, a, b, pm; float hh; handFrame(W,a,b,pm,hh); h=GRIP>0.0?fist(q,W,a,b,pm,hh):FINGERS>0?claw(q,W,a,b,pm,hh):mitt(q,W,a,b,pm,hh); }`} // (closed round a haft; or half hooked; or, far off, the shape of it)
  float sl=folds(p,1.0)*0.7; u+=sl+boils(p); f+=sl*0.6+boils(p)*0.7;
  dU=u; dF=f; dH=h;
  return ${P.bare ? 'smin(u,f,0.8*LT)' : 'smin(smin(u,f,0.8*LT),h,0.6*hk)'};
}
// a boot, in the foot's own frame (x along the foot from the ankle, y across, z up from the street): a sole that
// stands proud of the upper all round, a heel block under the back, the toe sprung up off the ground; the upper over
// the instep, a toe cap, a shaft up round the ankle to a padded collar, the tongue and laces down the front
vec3 fq(vec3 q, float fk){ vec3 a=ANK; vec3 d=normalize(vec3(TOE.x-a.x,TOE.y-a.y,0.0)); vec3 w=vec3(-d.y,d.x,0.0);
  vec3 r=q-vec3(a.x,a.y,0.0); return vec3(dot(r,d),dot(r,w),r.z)/fk; }
// the boot's footprint on the ground: round at the heel, widest across the ball, a rounded toe
float bootFp(vec3 f){ float L=TOE.x-ANK.x+0.4; return sdCap(vec3(f.x,f.y,0.0),vec3(-0.75,0.0,0.0),vec3(L-1.05,0.0,0.0),0.98,1.16); }
float bootSole(vec3 f){ float L=TOE.x-ANK.x+0.4;
  float spring=0.3*smoothstep(L-2.2,L+0.4,f.x); // the toe sprung up
  float th=f.x<0.55?0.82:0.5; // the heel block thicker than the sole under the ball, a step under the arch
  float s=smax(bootFp(f),abs(f.z-spring-th*0.5)-th*0.5,0.12);
  return smax(s,-f.z,0.1); }
float bootUpper(vec3 f){ float L=TOE.x-ANK.x+0.4;
  float h=mix(2.85,1.3,smoothstep(0.4,L-0.6,f.x)); // high over the instep, falling to the toe
  float u=smax(bootFp(f)+0.1,f.z-h,0.75); // the upper, just inside the sole's edge, its top rounded over
  u=smin(u,sdCap(f,vec3(-0.3,0.0,1.0),vec3(-0.12,0.0,4.25),1.16,1.04),0.7); // the shaft round the ankle
  u=smin(u,sdCap(f,vec3(-0.2,0.0,4.15),vec3(-0.1,0.0,4.42),1.16,1.14),0.15); // its padded collar
  u+=0.05*smoothstep(0.3,0.0,abs(fract(f.x*1.7)-0.5))*step(0.4,f.x)*step(f.x,L*0.58)*step(abs(f.y),0.4); // laces across the tongue
  u+=0.04*smoothstep(0.08,0.0,abs(f.x-L*0.72)); // the seam round the toe cap
  return smax(u,0.42-f.z,0.12); }
float boot(vec3 q, float fk){ vec3 f=fq(q,fk); return min(bootSole(f),bootUpper(f))*fk; }
float leg(vec3 p, float s, out float dT, out float dS, out float dFt){
  vec3 q=vec3(p.x,p.y*s,p.z);
  float lk=mix(1.0,LT,0.8);
  float t=sdCap(q,HIP,KNEE,2.75*lk,1.95*lk); t=smin(t,sdSph(q,KNEE+vec3(0.5,0.0,0.0)*lk,1.85*lk),0.7*lk);
  float sh=sdCap(q,KNEE,ANK+vec3(0.0,0.0,0.5),1.85*lk,1.2*lk); sh=smin(sh,sdEll(q,mix(KNEE,ANK,0.28)+vec3(-0.8,0.0,0.0)*lk,vec3(1.2,1.3,2.9)*lk),0.7*lk); // the calf
  float tr=folds(p,1.0)*0.9; t+=tr+boils(p)*0.6; sh+=tr*0.8;
  float fk=mix(1.0,LT,0.5);
  float ft=boot(q,fk);
  dT=t; dS=sh; dFt=ft;
  return smin(smin(t,sh,0.8*lk),ft,0.6);
}
${
  (P.kit
    ? `// LIVE: what someone who has lasted out here wears, each a shape of its own that stands off the body: a plate
// carrier (its straps over the shoulders, three magazines across the belly, an admin pouch, a radio on the left
// shoulder with its aerial), a scarf bunched round the neck, a belt of pouches and a holster on the right thigh, pads
// on the knees and elbows, and a pack with a lid, side pockets, a red first-aid pouch and a bedroll strapped on top
vec3 lq(vec3 p){ return vec3(p.x/TD,p.y/TW,p.z-ZU); }
float lvest(vec3 p){ vec3 q=lq(p); q.y=abs(q.y); float c,be,h; trunk(p,c,be,h); float b=smin(c,be,1.5)-0.85;
  b=smax(b,max(33.8-q.z,q.z-43.6),0.5); b=smax(b,q.y-5.5,0.6); b=smax(b,-sdCap(q,vec3(1.5,0.0,47.0),vec3(1.2,0.0,43.4),2.6,2.2),0.7);
  float st=max(min(c,be)-0.62,max(abs(q.y-3.5)-0.95,41.5-q.z)); // its straps, over the shoulders
  return min(b,st); }
float lmags(vec3 p){ vec3 q=lq(p); q.x-=max(0.0,0.02*q.y*q.y)*-1.0; float d=1e3; for(int i=-1;i<=1;i++) d=min(d,sdBox(q,vec3(4.55,float(i)*2.75,36.7),vec3(0.85,1.12,2.15),0.3)); return d; }
float lflap(vec3 p){ vec3 q=lq(p); float d=1e3; for(int i=-1;i<=1;i++) d=min(d,sdBox(q,vec3(4.75,float(i)*2.75,38.5),vec3(0.95,1.2,0.65),0.25)); return min(d,sdBox(q,vec3(4.1,1.3,41.4),vec3(0.55,2.2,1.05),0.25)); }
float lradio(vec3 p){ vec3 q=lq(p); return min(sdBox(q,vec3(3.5,-3.7,42.3),vec3(0.7,0.85,1.6),0.25),sdCap(q,vec3(3.3,-4.2,43.8),vec3(1.2,-5.0,51.5),0.2,0.15)); }
float lscarf(vec3 p){ vec3 q=lq(p); vec2 r=vec2(length(vec2((q.x-0.1)*0.95,q.y))-2.75,q.z-46.6+0.28*q.x); float d=length(r*vec2(0.85,1.0))-1.35;
  d=smin(d,sdEll(q,vec3(3.0,0.5,44.0),vec3(1.1,2.3,2.4)),0.9); // hanging down in front
  return d+(sin(q.z*3.1+atan(q.y,q.x)*2.0)*0.5+sin(atan(q.y,q.x)*5.0+q.z)*0.4)*0.2; }
float lbelt(vec3 p){ vec3 q=lq(p); vec3 a=vec3(q.x,abs(q.y),q.z); float d=sdBox(a,vec3(0.6,6.1,30.6),vec3(1.5,0.75,1.5),0.35); d=min(d,sdBox(a,vec3(-2.9,3.2,30.6),vec3(0.8,1.5,1.4),0.35));
  float h=sdEll(vec3(q.x,q.y,0.0),vec3(-0.2,0.0,0.0),vec3(4.1,6.1,1.0)); return min(d,max(h,abs(q.z-31.3)-0.65)); }
float lhol(vec3 p){ vec3 q=p; q.z-=ZU; return min(sdBox(q,vec3(0.4,6.6,22.4),vec3(1.2,0.8,2.5),0.35),sdBox(q,vec3(-0.1,6.7,25.6),vec3(0.95,0.55,1.1),0.3)); }
float lpads(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float k=sdBox(q,KNEE+vec3(2.0,0.0,0.3),vec3(0.55,1.65,2.0),0.5); return min(k,sdEll(q,ELB+vec3(-0.9,0.35,0.0),vec3(1.05,1.35,1.7))); }
float lpack(vec3 p){ vec3 q=lq(p); vec3 a=vec3(q.x,abs(q.y),q.z); float b=sdBox(q,vec3(-6.0,0.0,38.6),vec3(2.1,3.7,5.0),1.0);
  b=smin(b,sdBox(q,vec3(-6.0,0.0,43.7),vec3(2.45,3.95,0.95),0.7),0.25); b=smin(b,sdBox(a,vec3(-5.9,4.4,36.6),vec3(1.4,0.9,2.4),0.6),0.3); return b; }
float lroll(vec3 p){ vec3 q=lq(p); float r=length(q.xz-vec2(-6.0,46.1)); float d=max(r-1.6,abs(q.y)-4.7); return d+0.1*step(0.0,r-0.3)*sin(r*9.0)*step(4.4,abs(q.y)); }
float lstrap(vec3 p){ vec3 q=lq(p); float y=abs(abs(q.y)-2.5)-0.38; float a=max(max(length(q.xz-vec2(-6.0,46.1))-1.78,abs(sdBox(q,vec3(-6.0,0.0,41.0),vec3(2.3,3.9,7.5),1.0))-0.0),y);
  float w=max(sdBox(q,vec3(-6.0,0.0,39.6),vec3(2.35,9.0,6.2),1.0),y); return min(max(length(q.xz-vec2(-6.0,46.1))-1.8,y),w); }
float lmed(vec3 p){ vec3 q=lq(p); return sdBox(q,vec3(-8.6,0.0,37.0),vec3(0.8,1.75,1.7),0.35); }
float kitD(vec3 p){ float d=min(min(lvest(p),lmags(p)),min(lflap(p),lradio(p))); d=min(d,min(lscarf(p),min(lbelt(p),lhol(p)))); return min(min(d,lpads(p)),min(min(lpack(p),lroll(p)),min(lstrap(p),lmed(p)))); }
int kitR(vec3 p, out int part){ float d=1e9, e; int r=14; part=2;
  e=lvest(p); if(e<d){ d=e; r=14; part=p.z-ZU<36.0?1:2; } e=lmags(p); if(e<d){ d=e; r=46; part=1; } e=lflap(p); if(e<d){ d=e; r=14; part=p.z-ZU<40.0?1:2; }
  e=lradio(p); if(e<d){ d=e; r=49; part=2; } e=lscarf(p); if(e<d){ d=e; r=47; part=2; } e=lbelt(p); if(e<d){ d=e; r=46; part=0; }
  e=lhol(p); if(e<d){ d=e; r=49; part=8; } e=lpads(p); if(e<d){ d=e; r=49; part=p.z<KNEE.z+6.0&&abs(p.y)<HIP.y+3.5?(p.y>0.0?9:12):(p.y>0.0?5:7); }
  e=lpack(p); if(e<d){ d=e; r=24; part=2; } e=lroll(p); if(e<d){ d=e; r=50; part=2; } e=lstrap(p); if(e<d){ d=e; r=46; part=2; } e=lmed(p); if(e<d){ d=e; r=51; part=2; } return r; }
`
    : '') +
  (P.tank
    ? `// a firefighter's breathing set on the back: the air cylinder upright in its frame, the valve at its foot, the
// harness straps over the shoulders
float tankC(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-ZU);
  float c=sdCap(q,vec3(-6.6*TD,0.0,30.5),vec3(-6.6*TD,0.0,44.0),2.35,2.35);
  c=min(c,sdCap(q,vec3(-6.6*TD,0.0,29.0),vec3(-6.6*TD,0.0,30.6),0.9,0.9));
  return c; }
float tankS(vec3 q0){ vec3 q=vec3(q0.x,abs(q0.y),q0.z-ZU);
  float s=sdBox(q,vec3(-5.0*TD,1.9,37.0),vec3(0.5,0.5,8.0),0.3);
  s=min(s,sdBox(q,vec3(-1.0,2.6*TW,46.0),vec3(3.6*TD,0.65,0.35),0.25));
  return s; }
`
    : '') +
  (P.pack
    ? `// a small backpack high on the back
float pack(vec3 p){ vec3 q=vec3(p.x,p.y,p.z-ZU);
  float b=sdBox(q,vec3(-5.9*TD,0.0,39.4),vec3(1.7,3.6,4.4),1.1);
  b=smin(b,sdBox(q,vec3(-7.6*TD,0.0,37.8),vec3(0.6,2.5,2.2),0.5),0.5); // the front pocket
  return b; }
`
    : '') +
  (P.gear
    ? `// its gear: a plate carrier over the chest and back, a helmet (a riot shield is its own mesh: see KIT)
float vest(vec3 p){ vec3 q=vec3(p.x/TD,abs(p.y)/TW,p.z-ZU); float k=min(TD,TW);
  float c,be,h; trunk(p,c,be,h); float b=smin(c,be,1.5)/k-0.95; // a shell over the chest and back, standing off it
  b=smax(b,max(34.6-q.z,q.z-45.0),0.5); b=smax(b,q.y-5.7,0.6); b=smax(b,-sdCap(q,vec3(0.0,0.0,46.0),vec3(0.0,0.0,42.6),2.4,2.4),0.8); // from the waist to the collar, inside the arms, round the neck
  b=smin(b,sdBox(q,vec3(3.9,0.0,36.4),vec3(0.9,4.0,1.4),0.4),0.5); // pouches across the front
  return b*k; }
float helmet(vec3 p){ vec3 q=(vec3(p.x,abs(p.y),p.z)-HC)/HS; float h=sdEll(q,vec3(-0.5,0.0,1.4),vec3(3.6,3.0,3.4)); h=smax(h,-(q.z+0.2-max(0.0,-q.x)*0.15),0.4); h=smax(h,q.x-2.4,0.3); return h*HS; } // (open at the brow: it used to keep only a sliver in front of it, and no one wore a helmet)
`
    : '')
}
`;
  const GLSL =
    BODY +
    `
float model(vec3 p){
  float c,b,h,n,u,f,hd,t,s,ft;
  float d=trunk(p,c,b,h);
  float sk; d=smin(d,head(p,n,sk),0.8);
  d=smin(d,arm(p,1.0,u,f,hd),1.3*LT); d=smin(d,arm(p,-1.0,u,f,hd),1.3*LT);
  d=smin(d,leg(p,1.0,t,s,ft),1.6); d=smin(d,leg(p,-1.0,t,s,ft),1.6);
  ${P.gear ? 'd=min(d,vest(p)); d=min(d,helmet(p));' : ''}
  ${P.pack ? 'd=min(d,pack(p));' : ''}
  ${P.tank ? 'd=min(d,min(tankC(p),tankS(p)));' : ''}
  ${P.kit ? 'd=min(d,kitD(p));' : ''}
  return d;
}
// what the point p on the body is (sets gPart, gReg, gU)
void attrs(vec3 p){
  best=1e9; gPart=0; gReg=0; gU=0.0;
  float c,b,h; trunk(p,c,b,h);
  near(c,2,3,(p.z-ZU-37.0)/9.0); near(b,1,BUMPS>0.6?17:4,(p.z-ZU-31.0)/6.0); near(h,0,5,(p.z-ZU-25.0)/7.0);
  float n, sk; head(p,n,sk);
  { vec3 q=(vec3(p.x,abs(p.y),p.z)-HC)/HS;
    float face=q.x-1.0-q.z*0.35;
    int reg=(face<0.0&&q.z>-0.8)||q.z>2.2?1:0; // the scalp: hair where it grows, if it has any
    if(sdSph(q,vec3(2.65,1.05,0.6),0.95)<0.0) reg=12; if(sdEll(q,vec3(2.9,0.0,-1.9-JAW*0.9),vec3(1.15+JAW*0.5,1.5+JAW*0.35,0.7+JAW*1.15))<0.0) reg=13;
    near(sk,3,reg,(q.z+4.5)/9.0); }
  near(n,3,THROAT>0.0?17:2,0.5);
  for(int k=0;k<2;k++){ float s=k==0?1.0:-1.0; float u,f,hh; arm(p,s,u,f,hh); vec3 q=vec3(p.x,p.y*s,p.z);
    vec3 WRI=ELB+normalize(FIN-ELB)*length(FIN-ELB)*0.57;
    near(u,k==0?4:6,6,along(q,SHO,ELB)); near(f,k==0?5:7,7,along(q,ELB,WRI)); near(hh,k==0?5:7,8,1.0);
    float t,sh,ft; leg(p,s,t,sh,ft);
    near(t,k==0?8:11,9,along(q,HIP,KNEE)); near(sh,k==0?9:12,10,along(q,KNEE,ANK)); near(ft,k==0?10:13,11,along(q,ANK,TOE));
    { float fk=mix(1.0,LT,0.5); vec3 f=fq(q,fk); float L=TOE.x-ANK.x+0.4;
      if(bootSole(f)*fk<best+0.04&&f.z<1.0){ best=bootSole(f)*fk; gPart=k==0?10:13; gReg=28; gU=0.5; }
      else if(bootUpper(f)*fk<best+0.04){ best=bootUpper(f)*fk; gPart=k==0?10:13; gReg=11; gU=along(q,ANK,TOE);
        if(abs(f.y)<0.42&&f.x>0.3&&f.x<L*0.6&&f.z>1.3) gReg=42; // the laces down the tongue
        if(f.z>3.9) gReg=43; // the padded collar
        if(f.x>L*0.72) gReg=43; } } } // the toe cap, scuffed
  ${P.gear ? 'if(vest(p)<best+0.05){ best=vest(p); gPart=2; gReg=14; gU=0.5; } if(helmet(p)<best+0.05){ best=helmet(p); gPart=3; gReg=15; gU=0.5; }' : ''}
  ${P.pack ? 'if(pack(p)<best+0.05){ best=pack(p); gPart=2; gReg=24; gU=0.5; }' : ''}
  ${P.tank ? 'if(tankC(p)<best+0.05){ best=tankC(p); gPart=2; gReg=38; gU=0.5; } if(tankS(p)<best+0.05){ best=tankS(p); gPart=2; gReg=32; gU=0.5; }' : ''}
  ${P.kit ? 'if(kitD(p)<best+0.05){ best=kitD(p); int pt; gReg=kitR(p,pt); gPart=pt; gU=0.5; }' : ''}
  ${P.kit ? 'for(int k=0;k<2;k++){ float s=k==0?1.0:-1.0; float u,f,hh; arm(p,s,u,f,hh); if(hh<best+0.04&&gReg==8){ gReg=29; } }' : ''}
}
`;
  // what the game needs to paint clothes onto it: the trunk's depth and width, how far its trunk is raised, its head's
  // size and middle
  const HCv = [J.head[0] + 0.3, J.head[1], J.head[2] + 4.8 * P.hs * P.neck];
  const KN = [P.td, P.tw, Z, P.hs, ...HCv];
  // and what it may wear over it, each its own small mesh riding one bone (see KIT)
  const kits = {};
  for (const [k, K] of Object.entries(KIT)) {
    if (
      K.gear
        ? P.gear !== K.gear && P.wears !== K.gear
        : Array.isArray(P.dress)
          ? !P.dress.includes(k)
          : !P.dress || K.live
    )
      continue; // clothes for the ordinary dead; gear for the gear's wearers
    const head = K.bone === 3,
      arm = K.bone === 7,
      c = head ? HCv : arm ? [J.farmL[0] + 6, J.farmL[1] - 8, J.farmL[2] - 4] : J.head,
      r = head ? 7.5 * P.hs : arm ? 20 : 9 * Math.max(P.tw, P.td);
    kits[k] = {
      BONES: B,
      BOUNDS: K.box
        ? K.box.map(b => b.map((x, i) => x + J.head[i]))
        : [
            [c[0] - r, c[1] - r, c[2] - (head ? 10 * P.hs : arm ? r : 6)],
            [c[0] + r, c[1] + r, c[2] + (head ? 6 * P.hs : arm ? r : 4)],
          ],
      GLSL: BODY + KIT_LIB + K.glsl,
      REGION,
      SCALE: P.scale,
      MRES: K.mres || 0.6,
      ONE: true,
      RIGID: K.bone === 7,
    };
  }
  // the boots too small for the body's grid to show (a sole, a heel, a toe cap, laces): the close mesh carves them out
  // of the body and builds them again on a grid three times finer (see build.mjs's FINE)
  const fe = J.footR,
    fo = J.footRE,
    FK = 1.12;
  const FEET = `
float feetD(vec3 p){ float fk=mix(1.0,LT,0.5); return min(boot(vec3(p.x,p.y,p.z),fk),boot(vec3(p.x,-p.y,p.z),fk)); }`;
  // (and its hands: fingers are finer than the body's grid. Each hand, and its forearm back to a
  // cut across it short of the wrist, is built alone on a fine grid, the body's grid cut there too: the two overlap
  // across the forearm, no seam at the wrist)
  const HANDS = `
float handCut(vec3 p, float s, float back){ vec3 q=vec3(p.x,p.y*s,p.z), W, a, b, pm; float hk; handFrame(W,a,b,pm,hk);
  return max(-(dot(q-W,a)+back),length(q-(W+a*1.7*hk))-4.2*hk); }
// how far along the forearm from the wrist (to the fingers +), near the hand; the two meshes overlap from 2.5 to 1.5
// short of it, each drawn in a little under the other toward its own cut end (so neither's edge shows)
float handX(vec3 p, float s){ vec3 q=vec3(p.x,p.y*s,p.z), W, a, b, pm; float hk; handFrame(W,a,b,pm,hk);
  return length(q-W)<5.0*hk?dot(q-W,a):1e3; }
float handPiece(vec3 p, float s){ float u,f,h; float x=handX(p,s);
  return max(arm(p,s,u,f,h)+0.2*clamp(-1.5-x,0.0,1.0),handCut(p,s,2.5)); }
float bodyNearHands(vec3 p){ float x=min(handX(p,1.0),handX(p,-1.0)); return full_(p)+(x<1e2?0.2*clamp(x+2.5,0.0,1.0):0.0); }`,
    hand = (() => {
      const E = J.farmR,
        F = J.farmRE,
        hk = 1 + (P.lt - 1) * 0.6,
        L = Math.hypot(...F.map((x, i) => x - E[i])),
        c = E.map((x, i) => x + ((F[i] - x) / L) * (L * 0.57 + 1.7 * hk)),
        m = 4.2 * hk + 0.6;
      return [c.map(x => x - m), c.map(x => x + m)];
    })(),
    fine = !P.bare,
    body =
      GLSL.replace('float model(vec3 p){', 'float full_(vec3 p){').replace('FINGERS=0', 'FINGERS=1') + FEET + HANDS;
  const FINE = {
    CUT:
      body +
      `\nfloat model(vec3 p){ return max(${fine ? 'bodyNearHands(p)' : 'full_(p)'},-min(feetD(p)-0.25,${fine ? 'min(handCut(p,1.0,1.5),handCut(p,-1.0,1.5))' : '1e9'})); }`,
    PARTS: [
      {
        GLSL: body + '\nfloat model(vec3 p){ return feetD(p); }',
        BOUNDS: [
          [Math.min(fe[0], fo[0]) - 3 * FK, -(Math.max(fe[1], fo[1]) + 3.2 * FK), -0.6],
          [Math.max(fe[0], fo[0]) + 3 * FK, Math.max(fe[1], fo[1]) + 3.2 * FK, 6.2 * FK],
        ],
        RES: 0.25,
      },
      ...(fine
        ? [1, -1].map(s => ({
            GLSL: body + `\nfloat model(vec3 p){ return handPiece(p,${s.toFixed(1)}); }`,
            BOUNDS: [
              [hand[0][0], s > 0 ? hand[0][1] : -hand[1][1], hand[0][2]],
              [hand[1][0], s > 0 ? hand[1][1] : -hand[0][1], hand[1][2]],
            ],
            RES: P.grip ? 0.2 : 0.24 * (1 + (P.lt - 1) * 0.6),
          }))
        : []),
    ],
  };
  // the fuller skeleton, for recorded motion (fk22.mjs); the 14 bones it was made from kept too (B14), for the poses
  // worked out on those (fig3d.js moves them on to the 22)
  const { BONES, REMAP } = fk22(B, REGION);
  for (const K of Object.values(kits)) Object.assign(K, { BONES, REMAP, B14: B });
  return { BONES, BOUNDS: [lo, hi], GLSL, REGION, SCALE: P.scale, MRES: P.mres, KN, kits, FINE, REMAP, B14: B };
}

// the people-shaped dead, each by its knobs (see humanoid)
export const MODELS = {
  zombie: humanoid({ dress: 1 }), // the ordinary dead; and the listener, ashen and blind, which is only coloured differently
  lean: humanoid({ tw: 0.86, td: 0.9, lt: 0.82, al: 1.06, ll: 0.98 }), // the runner and the climber: stripped, lean, long in the arm
  gaunt: humanoid({ tw: 0.88, td: 0.88, lt: 0.8, hs: 1.14, jaw: 1, neck: 1.1 }), // the screamer among them: a big skull on a thin neck, the jaw hanging open
  screamer: humanoid({ tw: 1.22, td: 1.25, sw: 1.1, lt: 0.95, hs: 1.1, jaw: 1.35, neck: 1.1, scale: 1.12, mres: 1.1 }), // the screamer: a barrel chest of lungs, the jaw unhinged
  spitter: humanoid({ tw: 0.95, lt: 0.92, throat: 1, jaw: 0.35 }), // the spitter: its throat a sac of what it spits
  armored: humanoid({ tw: 1.06, sw: 1.04, lt: 1.05, gear: 'armor' }), // in a plate carrier and helmet
  riot: humanoid({ tw: 1.06, sw: 1.04, lt: 1.05, gear: 'riot' }), // and a riot shield
  // you, and the survivors with you: fed and fit, geared to live out here (LIVE). What's on the head is worn over it
  hero: humanoid({
    tw: 1.04,
    td: 1.08,
    sw: 1.06,
    lt: 1.1,
    ll: 0.97,
    kit: 1,
    bare: 1,
    dress: ['helm', 'brim', 'cap', 'beanie', 'long'],
    mres: 0.52,
  }),
  bloat: humanoid({ tw: 1.3, td: 1.25, lt: 1.3, belly: 1, bumps: 0.5, scale: 1.08, mres: 1.25 }), // swollen: the bloater among them, and the spore
  drag: humanoid({
    tw: 1.35,
    td: 1.25,
    sw: 1.25,
    lt: 1.4,
    al: 1.38,
    ll: 0.95,
    hs: 0.92,
    hulk: 0.35,
    neck: 0.8,
    scale: 1.0,
    mres: 1.2,
  }), // the dragger: big, long in the arm, made to haul
  brute: humanoid({
    tw: 1.8,
    td: 1.65,
    sw: 1.8,
    lt: 2.1,
    al: 1.14,
    ll: 0.84,
    hs: 0.76,
    neck: 0.4,
    bumps: 0.35,
    hulk: 1,
    wears: 'hulk',
    scale: 1.0,
    mres: 1.55,
  }), // the brute: a hulk, its small head sunk between its shoulders
  hopper: humanoid({
    tw: 1.5,
    td: 1.45,
    sw: 1.25,
    lt: 1.65,
    ll: 0.9,
    hs: 0.86,
    neck: 0.6,
    belly: 2.3,
    bumps: 1,
    scale: 1.25,
    mres: 1.6,
  }), // the bloater: a sack of rot on legs
  // the Fire Chief (a boss): a big man gone bigger, in his turnout gear, the breathing set still on his back
  chief: humanoid({
    tw: 1.32,
    td: 1.28,
    sw: 1.32,
    lt: 1.42,
    al: 1.06,
    ll: 0.96,
    hs: 0.94,
    neck: 0.75,
    hulk: 0.45,
    tank: 1,
    dress: ['fire'],
    grip: 0.5,
    scale: 1.5,
    mres: 1.3,
  }),
  // the Gravekeeper (a boss): the cemetery's groundskeeper, gone long and thin as something kept in the ground does: long
  // in the arm and the leg, bent under the headstone on his back, in his coveralls and a wide black hat, the spade in his
  // hands, the lantern on his hip, a coffin on a chain behind him
  grave: humanoid({
    tw: 1.0,
    td: 0.98,
    sw: 1.12,
    lt: 1.06,
    al: 1.3,
    ll: 1.12,
    hs: 0.98,
    neck: 1.05,
    hulk: 0.42,
    dress: ['brim'],
    grip: 0.5,
    scale: 1.6,
    mres: 1.2,
  }),
  // Patient Zero (a boss): where it started, out of the isolation ward: a tall man wasted to the bone in the ward's gown,
  // the IV pole torn out with it, and something under the skin of its back that is nearly through (fig3d.js pzarms)
  pz: humanoid({
    tw: 1.06,
    td: 1.0,
    sw: 1.14,
    lt: 1.04,
    al: 1.24,
    ll: 1.1,
    hs: 1.08,
    neck: 1.15,
    hulk: 0.4,
    bumps: 0.6,
    dress: ['none'],
    grip: 0.5,
    scale: 1.7,
    mres: 1.2,
  }),
};
