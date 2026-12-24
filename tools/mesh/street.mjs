/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The street's furniture as 3D meshes for tools/mesh/build.mjs, so it stands in the street as the people, the dead and
// the cars do: lit by the same lamps from the side they're on, throwing its own shadow, and knocked over for real.
// Most are the shapes the flat pictures are baked from (src/render/shapes/props.js, read from there so the two never
// drift), each on one bone, in those shapes' own units, z up from the street, +y toward the bottom of the screen. The
// street lamp and the stop sign are made here. Painted corner by corner in their own colours (region 99, gCol).
import { readFileSync } from 'node:fs';
import { REGION } from './humanoid.mjs';

const SRC = readFileSync(new URL('../../src/render/shapes/props.js', import.meta.url), 'utf8');
const group = g =>
  SRC.match(new RegExp(`bakeGroup\\(\\s*'${g}',\\s*\`([\\s\\S]*?)\`\\s*\\);`))[1].replace(
    'return c*(0.8+0.2*smoothstep(0.1,0.9,n.z));',
    'return c;'
  ); // (the baked picture's own shading: the street lights these)
const PR = group('pr'),
  PS = group('ps');
const BONES = [['st', -1, [0, 0, 0], [8, 0, 0]], ...[...Array(13).keys()].map(i => ['x' + i, 0, [0, 0, 0], [0, 0, 1]])];
export const of = (glsl, lo, hi, res) => ({
  BONES,
  BOUNDS: [lo, hi],
  GLSL: glsl,
  REGION,
  SCALE: 1,
  RIGID: true,
  ONE: true,
  MRES: res / 0.8,
});
// one of the pictures' shapes: part k of its group, moved by dx (a signal is drawn about the middle of its arm)
const part = (g, k, lo, hi, res, dx = 0) =>
  of(
    `#define uPart ${k}
int gPart; int gReg; float gU; vec3 gCol;
${g}
vec3 mv(vec3 p){ return p+vec3(${dx.toFixed(1)},0.0,0.0); }
float model(vec3 p){ return map(mv(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 e=vec2(0.1,-0.1);
  vec3 n=normalize(e.xyy*model(p+e.xyy)+e.yyx*model(p+e.yyx)+e.yxy*model(p+e.yxy)+e.xxx*model(p+e.xxx));
  gCol=clamp(alb(mv(p),n),0.0,1.0); }
`,
    lo,
    hi,
    res
  );
export const HEAD = `int gPart; int gReg; float gU; vec3 gCol;
float cylZ(vec3 p, vec2 c, float r, float z0, float z1, float rr){ vec2 d=vec2(length(p.xy-c)-r+rr,abs(p.z-(z0+z1)*0.5)-(z1-z0)*0.5+rr); return min(max(d.x,d.y),0.0)+length(max(d,0.0))-rr; }
`;
// a street lamp: a poured concrete footing, a cast base with its hatch and bolts, an eight-sided steel mast tapering up
// to a cap, a band clamped round it, a council number plate; galvanised, streaked and rusting at the foot
const LAMP = of(
  HEAD +
    `
float oct(vec2 q, float r){ q=abs(q); return max(max(q.x,q.y),(q.x+q.y)*0.70711)-r; }
float foot(vec3 p){ return sdBox(p,vec3(0.0,0.0,0.5),vec3(3.3,3.3,0.5),0.3); }
float base(vec3 p){ float d=max(oct(p.xy,2.45-0.05*p.z),abs(p.z-4.4)-3.6)-0.1; for(int i=0;i<4;i++){ vec2 c=vec2(i<2?-2.3:2.3,(i==0||i==2)?-2.3:2.3); d=min(d,cylZ(p,c,0.36,0.8,1.8,0.1)); }
  d=min(d,max(oct(p.xy,2.75),abs(p.z-1.3)-0.3)); return min(d,sdBox(p,vec3(0.0,2.2,4.6),vec3(0.85,0.25,1.7),0.12)); }
float mast(vec3 p){ return max(oct(p.xy,1.55-0.0085*p.z),abs(p.z-39.0)-33.0); }
float fit(vec3 p){ float d=max(oct(p.xy,1.75),abs(p.z-44.0)-0.8); d=min(d,sdBox(p,vec3(0.0,1.7,26.0),vec3(1.0,0.12,1.6),0.05)); return min(d,cylZ(p,vec2(0.0),1.3,71.4,73.2,0.4)); }
float model(vec3 p){ return min(min(foot(p),base(p)),min(mast(p),fit(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xy*0.9+p.z*0.35), m=model(p);
  if(foot(p)<=m+0.02) gCol=hx(0x8c8880)*(0.75+0.35*w);
  else { gCol=mix(hx(0x7f868a),hx(0x565c60),w); gCol=mix(gCol,hx(0x5a3522),clamp((fbm(vec2(p.x*2.0+p.y*2.0,p.z*0.22)+4.0)-0.52)*2.2,0.0,0.85)*smoothstep(26.0,1.0,p.z)); if(base(p)<=m+0.02) gCol*=0.72;
    if(p.y>1.62&&abs(p.x)<1.0&&abs(p.z-26.0)<1.6) gCol=abs(p.z-26.0)<0.9&&fract(p.x*1.6+0.2)<0.55?hx(0x202224):hx(0xd8d4c4); } }
`,
  [-4.4, -4.4, -0.6],
  [4.4, 4.4, 74],
  0.42
);
// its arm and head: along +x from the mast's top (the origin), a tube bowing up a little, the cobra head at its end
// (x 0 to 1 stretched to the arm's length when it's drawn): a cast housing, its photocell on top, the lens under it
const LAMPHEAD = of(
  HEAD +
    `
float arm(vec3 p){ float x=clamp(p.x,0.0,28.0), z=1.6*sin(x/28.0*3.1416); return length(vec3(p.x-x,p.y,p.z-z))-0.78; }
float brace(vec3 p){ return sdCap(p,vec3(0.4,0.0,-5.0),vec3(9.0,0.0,1.1),0.38,0.38); }
float hd(vec3 p){ vec3 q=p-vec3(35.0,0.0,0.2); float w=2.9-0.05*(q.x-2.0)*(q.x-2.0)*0.35; float d=sdEll(q,vec3(0.0),vec3(8.4,3.3,1.9)); d=smin(d,sdBox(q,vec3(-6.5,0.0,0.0),vec3(2.6,1.3,1.0),0.5),1.2); d=smax(d,-(q.z+0.7),0.3); return d; }
float cell(vec3 p){ return cylZ(p,vec2(31.5,0.0),0.95,1.6,2.8,0.3); }
float lens(vec3 p){ vec3 q=p-vec3(36.4,0.0,-0.55); return sdEll(q,vec3(0.0),vec3(5.2,2.3,1.0)); }
float model(vec3 p){ return min(min(min(arm(p),brace(p)),hd(p)),min(cell(p),lens(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xy*0.6+p.z*0.5), m=model(p);
  gCol=mix(hx(0x8a9094),hx(0x5e6468),w); if(hd(p)<=m+0.02){ gCol=mix(hx(0x9aa0a2),hx(0x6c7274),w); float g=fbm(p.xy*0.8+9.0); if(g>0.62) gCol=mix(gCol,hx(0xd8d8cc),0.7); } /* (birds) */
  if(cell(p)<=m+0.02) gCol=hx(0x2c2e30); if(lens(p)<=m+0.02) gCol=hx(0xc8c0a4); }
`,
  [-1.4, -4, -6],
  [44.5, 4, 4],
  0.42
);
// a stop sign: a galvanised channel post, punched all the way up, knocked a little back; the plate bolted to it, red,
// white-rimmed, STOP across it, faded and with a few shots through it
const STOP = of(
  HEAD +
    `
vec3 q3(vec3 p){ p.z-=43.0; float a=0.55; p.y-=0.9; return vec3(p.x,cos(a)*p.y+sin(a)*p.z,-sin(a)*p.y+cos(a)*p.z); }
float octo(vec2 q, float r){ q=abs(q); return max(max(q.x,q.y),(q.x+q.y)*0.70711)-r; }
float plate(vec3 p){ vec3 q=q3(p); return max(octo(q.xz,9.6),abs(q.y)-0.5); }
float post(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,20.5),vec3(0.95,0.5,20.5),0.12); d=max(d,-sdBox(p,vec3(0.0,0.6,20.5),vec3(0.5,0.5,22.0),0.05)); return d; }
float br(vec3 p){ return sdBox(p,vec3(0.0,-0.2,41.5),vec3(0.7,1.0,2.4),0.2); }
float foot(vec3 p){ return cylZ(p,vec2(0.0),2.6,0.0,0.7,0.3); }
float model(vec3 p){ return min(min(plate(p),post(p)),min(br(p),foot(p))); }
float bx2(vec2 v, vec2 s){ vec2 b=abs(v)-s; return length(max(b,0.0))+min(max(b.x,b.y),0.0); }
float stopTxt(vec2 q){ float d=1e3, w=0.62; vec2 o=q-vec2(-6.0,0.0);
  float st=max(abs(length(o-vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(1.1,0.75),vec2(1.0,0.7))), sb=max(abs(length(o+vec2(0.0,1.3))-1.3)-w*0.5,-bx2(o-vec2(-1.1,-0.75),vec2(1.0,0.7)));
  d=min(d,min(st,sb)); o=q-vec2(-2.0,0.0); d=min(d,min(max(abs(o.x)-1.4,abs(o.y-2.4)-w*0.5),max(abs(o.x)-w*0.5,abs(o.y)-2.6)));
  o=q-vec2(2.2,0.0); d=min(d,abs(length(o*vec2(1.0,0.7))-1.65)-w*0.5); o=q-vec2(6.0,0.0); return min(d,min(max(abs(o.x+1.2)-w*0.5,abs(o.y)-2.6),abs(length(o-vec2(-0.6,1.2))-1.15)-w*0.5)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.7+p.y), m=model(p);
  gCol=mix(hx(0x8a9094),hx(0x5e6468),w); if(foot(p)<=m+0.02) gCol=hx(0x8c8880)*(0.75+0.35*w);
  else if(post(p)<=m+0.02&&length(vec2(p.x,fract(p.z*0.4)*2.5-1.25))<0.3) gCol*=0.25;
  if(plate(p)<=m+0.03){ vec3 q=q3(p); float o=octo(q.xz,9.6);
    if(q.y<0.1) gCol=hx(0x9aa0a0)*(0.8+0.3*w); else if(o>-0.95) gCol=hx(0xe4e2d6); else gCol=stopTxt(q.xz*vec2(1.0,1.0)*1.08)<0.0?hx(0xeceae0):hx(0xb01a12)*(0.8+0.35*w);
    for(int i=0;i<3;i++){ vec2 c=i==0?vec2(5.1,4.4):i==1?vec2(-3.2,-5.2):vec2(6.0,-3.1); float r=length(q.xz-c); if(r<0.5) gCol=hx(0x101010); else if(r<1.0) gCol=hx(0x8a8c8a); } /* shot through */
    gCol=mix(gCol,hx(0x5a3522),clamp((fbm(q.xz*0.5+8.0)-0.6)*2.0,0.0,0.6)); } }
`,
  [-10.6, -8, -0.6],
  [10.6, 8, 53.5],
  0.34
);
// a concrete road barrier: a wide foot, steep flanks and a narrow crown, cast in lengths with a slot under each end for
// the forks and a steel loop to pin it to the next; stained down its sides, its corners knocked off, scraped where
// something ran along it
const JERSEY = of(
  HEAD +
    `
float wid(float z){ return z<2.2?6.2:z<6.5?6.2-(z-2.2)*0.72:3.1-(z-6.5)*0.09; }
float body(vec3 p){ float d=max(max((abs(p.y)-wid(p.z))*0.82,abs(p.x)-26.0),max(p.z-16.0,-p.z)); 
  d=max(d,-sdBox(p,vec3(-14.0,0.0,0.0),vec3(3.4,9.0,1.5),0.2)); d=max(d,-sdBox(p,vec3(14.0,0.0,0.0),vec3(3.4,9.0,1.5),0.2));
  float c=length(vec3(abs(p.x)-27.2,(p.y-2.6)*0.8,p.z-16.6))-3.0+0.9*fbm(p.xy*0.7+p.z); return max(d,-c)+0.22*fbm(p.xz*0.35+p.y*0.3); }
float loops(vec3 p){ vec3 q=vec3(abs(p.x)-26.4,p.y,p.z); float a=length(vec2(length(q.xy)-1.5,q.z-11.5))-0.34, b=length(vec2(length(q.xy)-1.5,q.z-5.0))-0.34; return min(a,b); }
float model(vec3 p){ return min(body(p),loops(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.22+p.y*0.2), f=fbm(p.xz*1.3+p.y);
  gCol=mix(hx(0x8f8b82),hx(0x6b6861),w)*(0.82+0.3*f);
  float run=fbm(vec2(p.x*0.9+7.0,p.z*0.06)); gCol*=1.0-0.42*smoothstep(0.5,0.72,run)*smoothstep(16.0,6.0,p.z); /* rain-black runs */
  gCol*=0.62+0.38*smoothstep(0.0,3.4,p.z); /* road dirt splashed up its foot */
  float sc=smoothstep(0.62,0.7,fbm(vec2(p.x*0.12+3.0,p.z*2.2)))*step(7.0,p.z)*step(p.z,13.5); gCol=mix(gCol,hx(0xa8a49a),0.55*sc);
  if(abs(p.z-13.4)<0.9&&abs(abs(p.x)-21.0)<1.6&&abs(p.y)>1.6) gCol=hx(0xc06a1c)*(0.7+0.4*f); /* a reflector each end */
  if(loops(p)<=body(p)) gCol=hx(0x5a3a26); }
`,
  [-29, -7, -0.4],
  [29, 7, 17],
  0.6
);
// a road-closed barricade: two folding frames, two planks across them striped orange and white, a sandbag on each foot,
// and an amber lamp at each end of the top plank
const HORSE = of(
  HEAD +
    `
float frame(vec3 p, float x){ vec3 q=vec3(p.x-x,abs(p.y),p.z); return sdCap(q,vec3(0.0,5.4,0.0),vec3(0.0,0.9,19.5),0.62,0.62); }
float legs(vec3 p){ float d=min(frame(p,-16.0),frame(p,16.0)); vec3 q=vec3(abs(p.x)-16.0,abs(p.y),p.z); return min(d,sdBox(q,vec3(0.0,0.0,7.0),vec3(0.35,4.0,0.45),0.05)); }
float plank(vec3 p){ float a=sdBox(p,vec3(0.0,1.9,17.0),vec3(21.0,0.5,2.7),0.12), b=sdBox(p,vec3(0.0,3.2,10.2),vec3(21.0,0.5,2.5),0.12); return min(a,b); }
float bags(vec3 p){ vec3 q=vec3(abs(p.x)-16.0,p.y,p.z); return sdEll(q,vec3(0.3,-1.0,1.7),vec3(5.2,3.4,1.9))+0.25*fbm(p.xy*0.8); }
float lamps(vec3 p){ vec3 q=vec3(abs(p.x)-18.0,p.y-1.6,p.z); float d=sdBox(q,vec3(0.0,0.0,20.4),vec3(1.5,0.8,0.9),0.2); return min(d,max(length(q.xz-vec2(0.0,23.2))-2.1,abs(q.y)-0.9)); }
float model(vec3 p){ return min(min(legs(p),plank(p)),min(bags(p),lamps(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.5+p.y), m=model(p);
  gCol=mix(hx(0x8a8c88),hx(0x5c5e5c),w);
  if(plank(p)<=m+0.02){ float st=fract((p.x+p.z)*0.115); gCol=st<0.5?hx(0xd8611a):hx(0xe6e2d4); gCol*=0.72+0.4*w; gCol=mix(gCol,hx(0x6a4a30),0.8*smoothstep(0.6,0.7,fbm(p.xz*0.9+5.0))); }
  if(bags(p)<=m+0.02) gCol=mix(hx(0x8a7a58),hx(0x5c5038),w);
  if(lamps(p)<=m+0.02) gCol=p.z>21.4?hx(0xe08a1a):hx(0x2a2a28); }
`,
  [-22, -7, -0.4],
  [22, 7, 26],
  0.42
);
export const STREET = {
  st_jersey: JERSEY,
  st_horse: HORSE,
  st_hydrant: part(PR, 0, [-10, -8, -0.4], [10, 10.5, 14.5], 0.42),
  st_bin: part(PR, 1, [-9, -9, -0.4], [9, 9, 16], 0.5),
  st_drum: part(PR, 2, [-14.5, -14.5, -0.4], [14.5, 14.5, 17], 0.6),
  st_burn: part(PR, 3, [-15, -15, -0.4], [15, 15, 18.5], 0.8),
  st_mailbox: part(PR, 4, [-7, -7, -0.4], [7, 7, 20.5], 0.46),
  st_news: part(PR, 5, [-6, -6, -0.4], [6, 6, 18.5], 0.42),
  st_bench: part(PR, 6, [-18, -6.5, -0.4], [18, 5, 14.5], 0.45),
  st_cone: part(PR, 7, [-6.5, -6.5, -0.4], [6.5, 6.5, 13.5], 0.42),
  st_tyre: part(PR, 8, [-10, -10, -0.4], [10, 10, 6], 0.45),
  st_dump: part(PR, 10, [-23.5, -14, -0.4], [23.5, 14, 21], 0.8),
  st_cart: part(PR, 20, [-14, -9, -0.4], [14, 9, 15], 0.42),
  st_coffin: part(PR, 30, [-18.5, -9, -0.4], [18.5, 9, 8.5], 0.6),
  st_tl0: part(PS, 0, [-4, -6, -0.4], [52, 6, 66.5], 0.6, -23),
  st_tl1: part(PS, 1, [-52, -6, -0.4], [4, 6, 66.5], 0.6, 23),
  st_shelter: part(PS, 2, [-43, -18, -0.4], [43, 16, 35.5], 1.15),
  st_gen: part(PS, 3, [-27, -17, -0.4], [24, 17, 25], 0.95),
  st_lamp: LAMP,
  st_lamphead: LAMPHEAD,
  st_stop: STOP,
};
