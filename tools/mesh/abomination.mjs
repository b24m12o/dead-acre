/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination: five people run together under the street and grown on as one animal. A heavy chest under plates of
// bone and horn, a soft belly behind them, blistered with bile; one great head on a bull's neck, its jaw hanging; four
// long limbs that end in hands, spread flat on the ground; two more whose forearms have grown out into blades; and a
// tail, which is a spine: it runs on from its back, vertebra by vertebra, and ends in a mouth. You can still find the
// people in it: their backs and shoulders, a face, an arm that hangs. For tools/mesh/build.mjs, 29 bones. x forward, y
// to its right, z up. Region 0 its skin, 17 raw flesh, 12 eyes, 13 the inside of its mouths, 55 bile showing
// through skin, 56 bone and horn, painted here.
import { REGION } from './humanoid.mjs';

const f = x => (Number.isInteger(x) ? x + '.0' : String(+x.toFixed(4)));
const v = a => `vec3(${a.map(f).join(',')})`;
const BONES = [
  ['hips', -1, [-20, 0, 25], [-4, 0, 27]],
  ['chest', 0, [-4, 0, 27], [18, 0, 30]],
  ['neck', 1, [18, 0, 30], [31, 0, 31]],
  ['head', 2, [31, 0, 31], [48, 0, 30]],
  ['jaw', 3, [34.3, 0, 26.7], [54, 0, 18.2]],
];
// its right side's; the left's are the same, mirrored. Front leg, back leg: hip, knee, wrist, fingertips. The blade
// arm: shoulder, elbow, wrist, point
const LEGS = [
    [
      [11, 16, 25],
      [18, 33, 32],
      [25, 45, 4.6],
      [33, 52, 1.4],
    ],
    [
      [-17, 14, 24],
      [-25, 31, 32],
      [-33, 42, 4.6],
      [-34, 52.5, 1.4],
    ],
  ],
  ARM = [
    [17, 14, 34],
    [24, 31, 48],
    [46, 25, 35],
    [67, 13, 11],
  ],
  // the tail, joint by joint
  TAIL = [
    [-23, 0, 27],
    [-34.5, 0, 25],
    [-46, 0, 22],
    [-57, 0, 19.5],
    [-68, 0, 18],
    [-79, 0, 17.6],
    [-91, 0, 18],
  ];
const flip = (p, s) => [p[0], p[1] * s, p[2]];
LEGS.forEach((L, j) => {
  for (const s of [1, -1]) {
    const n = (j ? 'hind' : 'fore') + (s > 0 ? 'R' : 'L'),
      p = L.map(q => flip(q, s)),
      at = BONES.length;
    BONES.push([n + 'U', j ? 0 : 1, p[0], p[1]], [n + 'L', at, p[1], p[2]], [n + 'H', at + 1, p[2], p[3]]);
  }
}); // 5-7 front right, 8-10 front left, 11-13 back right, 14-16 back left
for (const s of [1, -1]) {
  const p = ARM.map(q => flip(q, s)),
    at = BONES.length,
    n = 'arm' + (s > 0 ? 'R' : 'L');
  BONES.push([n + 'U', 1, p[0], p[1]], [n + 'L', at, p[1], p[2]], [n + 'B', at + 1, p[2], p[3]]);
} // 17-19 right, 20-22 left
for (let i = 0; i < 6; i++) BONES.push(['tail' + i, i ? BONES.length - 1 : 0, TAIL[i], TAIL[i + 1]]); // 23-28

const GLSL = `
int gPart; int gReg; float gU; vec3 gCol;
float best;
const vec3 HC=vec3(38.5,0.0,32.0); // the middle of its skull
void near(float d, int part, int reg, float u, vec3 c){ if(d<best){ best=d; gPart=part; gReg=reg; gU=clamp(u,0.0,1.0); gCol=c; } }
float rough(vec3 p){ return (fbm(vec2(p.x*0.42+p.z*0.2,p.y*0.5+p.z*0.42))-0.5)*0.9; }
vec3 ab(vec3 p){ return vec3(p.x,abs(p.y),p.z); }
vec3 inF(vec3 p, vec3 c, vec3 ax, vec3 up){ vec3 x=normalize(ax), z=normalize(up-x*dot(up,x)), y=cross(z,x); p-=c; return vec3(dot(p,x),dot(p,y),dot(p,z)); }
// ---- the people: each a back and shoulders lying in it, ribs, shoulder blades and the knuckles of the spine
float man(vec3 q){
  float ay=abs(q.y); vec3 a=vec3(q.x,ay,q.z);
  float d=sdEll(q,vec3(2.5,0.0,0.0),vec3(8.0,5.8,4.4));
  d=smin(d,sdEll(q,vec3(-8.0,0.0,-0.6),vec3(4.8,5.0,3.6)),3.0);
  d=smin(d,sdCap(a,vec3(8.0,0.0,0.8),vec3(8.0,6.4,0.4),2.4,2.3),1.6);
  d=smin(d,sdEll(a,vec3(4.6,3.0,3.4),vec3(3.2,1.7,1.3)),0.8);
  d-=0.34*sin(q.x*2.3+ay*0.5)*smoothstep(1.6,3.4,ay)*smoothstep(-6.0,-3.0,q.x)*smoothstep(6.0,3.0,q.x);
  d+=0.55*exp(-ay*ay*0.9)*smoothstep(-9.0,-6.0,q.x)*smoothstep(9.0,6.0,q.x)-0.6*exp(-ay*ay*1.6)*(0.5+0.5*sin(q.x*2.6))*smoothstep(-9.0,-6.0,q.x);
  return d; }
float skull1(vec3 q, bool face){ // a man's head, x out of his crown, z the way he looks (or the back of it)
  float d=sdEll(q,vec3(0.0),vec3(4.1,3.1,3.5)); vec3 a=vec3(q.x,abs(q.y),q.z);
  if(!face) return d;
  d=smin(d,sdEll(q,vec3(-3.4,0.0,1.3),vec3(2.2,2.0,2.0)),1.0); d=smin(d,sdCap(q,vec3(0.4,0.0,3.3),vec3(-1.4,0.0,4.0),0.5,0.75),0.5); d=smin(d,sdCap(a,vec3(0.9,0.4,3.1),vec3(0.7,2.0,2.7),0.5,0.4),0.4);
  d=smax(d,-sdSph(a,vec3(0.0,1.25,3.4),0.85),0.35); d=smax(d,-sdEll(q,vec3(-3.5,0.0,3.2),vec3(1.35,0.95,1.4)),0.35); return d; }
float someone(vec3 q){ return smin(skull1(q/1.3,true)*1.3,sdCap(q,vec3(-3.0,0.0,-1.0),vec3(-9.5,0.0,-4.5),2.7,3.6),1.4); } // (a head, and the neck it's on, sunk in what it's grown into)
void manAt(int i, vec3 p, out vec3 q){
  if(i==0) q=inF(p,vec3(-15.0,-11.0,30.0),vec3(-0.55,-0.75,-0.12),vec3(0.0,-0.35,1.0));
  else if(i==1) q=inF(p,vec3(-9.0,11.5,30.8),vec3(0.75,0.6,0.1),vec3(-0.1,0.55,1.0));
  else if(i==2) q=inF(p,vec3(6.0,-12.5,32.0),vec3(0.8,-0.5,0.1),vec3(0.0,-0.5,1.0));
  else q=inF(p,vec3(-22.0,8.0,27.5),vec3(-0.75,0.6,-0.15),vec3(0.0,0.3,1.0)); }
float hips(vec3 p){
  float d=sdEll(p,vec3(-13.0,0.0,23.0),vec3(16.5,15.5,12.0)); d=smin(d,sdEll(p,vec3(-14.0,0.0,17.5),vec3(12.0,12.0,6.5)),3.0); // the belly, slung under it
  vec3 q; manAt(0,p,q); d=smin(d,man(q),2.2); manAt(3,p,q); d=smin(d,man(q*1.05)/1.05,2.2); manAt(1,p,q); d=smin(d,man(q),2.0); return d; }
float chest(vec3 p){
  float d=sdEll(p,vec3(7.0,0.0,27.5),vec3(16.5,17.0,12.5)); d=smin(d,sdEll(ab(p),vec3(13.0,11.0,29.0),vec3(8.5,8.0,8.5)),2.5);
  d=smin(d,sdCap(ab(p),vec3(20.0,2.5,22.0),vec3(4.0,5.0,17.5),3.6,3.0),2.0); // the breastbone and the muscle either side
  vec3 q; manAt(2,p,q); d=smin(d,man(q),2.0); return d; }
// ---- its plates: shoulder blades and ribs run together into horn, one lapping over the next, from the neck back
float seamC(vec3 p){ return 0.9-abs(p.y+0.6*sin(p.x*0.7)); } // the split down the middle of them, where its spine stands up
float plates(vec3 p){ // (each lies over the one behind it)
  float d=1e3, ay=abs(p.y);
  for(int i=0;i<4;i++){ float n=float(i), f0=23.0-n*7.6, L=10.4; float t=(f0-p.x)/L;
    float rag=(fbm(vec2(p.y*0.22+n*7.0,p.x*0.1))-0.5)*3.0;
    float e=sdEll(p,vec3(6.0,0.0,27.0),vec3(21.5-n*0.4,20.0-n*0.6,14.6));
    float w=18.0-n*1.6, back=f0-L+0.022*(ay-w*0.5)*(ay-w*0.5)*1.4+rag*0.6;
    float s=abs(e-0.1-2.9*t+0.5*exp(-pow((ay-w*0.5)*0.35,2.0)))-0.85; s=smax(s,max(p.x-f0,back-p.x)*0.85,0.5); s=smax(s,(ay-w-rag*0.7)*0.7,0.5); s=max(s,(25.0-p.z)*0.8); d=min(d,s); }
  return smax(d,seamC(p),0.6)*0.8; }
// the knuckles of its own spine, from the neck to where the tail takes them on
float spine(vec3 p){ float d=1e3; for(int i=0;i<9;i++){ float x=24.0-float(i)*5.4; float z=1.6+(x>6.0?40.6-0.012*(x-6.0)*(x-6.0)*1.4:40.6-0.0085*(x-6.0)*(x-6.0)); if(x<-8.0) z-=(-8.0-x)*0.12;
    d=min(d,sdEll(p,vec3(x,0.0,z),vec3(2.0,1.5,1.7))); d=smin(d,sdCap(p,vec3(x,0.0,z+0.8),vec3(x-2.0,0.0,z+3.2),0.9,0.45),0.6); d=smin(d,sdCap(ab(p),vec3(x,0.6,z),vec3(x-0.8,3.2,z-0.7),0.8,0.45),0.5); } return d; }
// ---- bile, blistering up through the skin of its back
float sacs(vec3 p){ float d=sdSph(p,vec3(-12.5,4.2,35.0),5.0); d=smin(d,sdSph(p,vec3(-18.5,-4.4,33.6),4.2),0.7); d=smin(d,sdSph(p,vec3(-10.0,-5.4,36.0),3.3),0.6); d=smin(d,sdSph(p,vec3(-19.0,6.4,33.0),3.3),0.6);
  d=min(d,sdSph(p,vec3(-25.0,3.8,31.0),2.7)); d=min(d,sdSph(p,vec3(-13.0,-11.5,34.6),2.2)); d=min(d,sdSph(p,vec3(-7.0,17.0,32.6),2.5)); d=min(d,sdSph(p,vec3(-27.5,-7.0,28.6),2.2)); return d; }
// ---- neck, skull, jaw
float neck(vec3 p){ float d=sdCap(p,vec3(14.0,0.0,30.0),vec3(33.0,0.0,31.0),9.6,6.6); vec3 a=ab(p);
  d=smin(d,sdCap(a,vec3(15.0,7.5,33.0),vec3(34.0,3.8,33.5),3.2,2.2),1.2); d=smin(d,sdCap(a,vec3(17.0,5.0,24.0),vec3(33.0,3.4,26.5),2.6,1.8),1.0); // its cords
  float an=atan(p.z-30.0,p.y); return d-0.28*sin(an*13.0+p.x*0.25); }
const float HK=1.32; const vec3 HP=vec3(33.0,0.0,30.5); // (its head: modelled the size of its neck, and this much bigger)
vec3 hs(vec3 p){ return HP+(p-HP)/HK; }
float skull(vec3 p){ vec3 q=p-HC, a=vec3(q.x,abs(q.y),q.z);
  float d=sdEll(q,vec3(-1.5,0.0,1.6),vec3(9.6,7.6,7.4)); d=smin(d,sdEll(q,vec3(6.0,0.0,-1.8),vec3(5.0,5.2,4.6)),2.0);
  d=smin(d,sdCap(a,vec3(7.6,1.2,2.9),vec3(5.6,5.8,2.4),1.5,1.2),0.9); // brow
  d=smin(d,sdCap(a,vec3(8.2,4.0,-1.8),vec3(0.5,7.0,-0.8),1.5,1.1),0.9); // cheekbone
  d=smin(d,sdCap(q,vec3(8.6,0.0,2.4),vec3(10.4,0.0,-0.4),0.85,1.0),0.7);
  d=smin(d,sdEll(q,vec3(8.2,0.0,-4.0),vec3(3.6,4.0,2.0)),1.0); // the upper jaw
  d=smin(d,sdEll(a,vec3(-1.6,7.6,-0.8),vec3(1.7,0.8,2.2)),0.6);
  d=smax(d,-sdEll(a,vec3(9.4,2.9,0.6),vec3(2.2,1.75,1.5)),0.6); d=smax(d,-sdEll(a,vec3(11.0,0.55,-1.5),vec3(1.4,0.55,0.9)),0.3);
  d=smax(d,-sdEll(q,vec3(6.0,0.0,-7.2),vec3(7.6,3.7,2.9)),0.7); d=smax(d,-(sdEll(q,vec3(-3.2,-3.4,8.4),vec3(3.0,1.7,1.7))+(vn(q.xy*1.3)-0.5)*1.1),0.3); return d; }
float torn(vec3 p){ vec3 q=p-HC; return sdEll(q,vec3(-3.0,-3.3,6.8),vec3(4.6,3.0,3.2))+(vn(p.xy*0.8)-0.5)*1.8; } // the scalp gone, the bone of it broken through
float teethU(vec3 p){ vec3 q=p-HC; float d=1e3; for(int i=0;i<7;i++){ float t=(float(i)-3.0)/3.0, y=t*3.5, x=11.3-2.6*t*t; float l=abs(t)>0.55&&abs(t)<0.8?3.4:2.3; d=min(d,sdCap(q,vec3(x,y,-4.6),vec3(x+0.4,y*1.02,-4.6-l),0.62,0.26)); } return d; }
float jaw(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=smin(sdCap(q,vec3(33.5,6.4,28.5),vec3(37.5,6.2,23.4),1.9,1.7),sdCap(q,vec3(37.5,6.2,23.4),vec3(50.0,2.6,20.2),1.7,1.6),0.8);
  d=smin(d,sdCap(q,vec3(50.0,2.6,20.2),vec3(51.2,0.0,20.0),1.6,1.8),0.8); d=smin(d,sdEll(p,vec3(43.0,0.0,20.6),vec3(7.0,4.6,1.2)),1.0); return d; }
float cheek(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=1e3; for(int i=0;i<3;i++){ float x=36.0+float(i)*2.4; d=min(d,sdCap(q,vec3(x,6.4-float(i)*0.35,28.8-float(i)*0.4),vec3(x+1.2,6.3-float(i)*0.3,23.6),0.55,0.5)); } return d; } // what's left of its cheeks: strings
float tongue(vec3 p){ return smin(sdCap(p,vec3(37.0,0.0,23.0),vec3(45.0,0.6,22.6),2.3,1.9),sdCap(p,vec3(45.0,0.6,22.6),vec3(53.0,1.8,21.8),1.9,0.9),0.8); }
float teethL(vec3 p){ float d=1e3; for(int i=0;i<9;i++){ float t=(float(i)-4.0)/4.0, y=t*5.2, x=51.6-9.5*pow(abs(t),1.7); float l=abs(abs(t)-0.5)<0.05?4.0:2.5; d=min(d,sdCap(p,vec3(x,y,21.0),vec3(x+0.5,y*1.05,21.4+l),0.72,0.26)); } return d; }
float eyes(vec3 p){ return sdSph(vec3(p.x,abs(p.y),p.z),HC+vec3(8.5,2.95,0.55),0.95); }
// ---- limbs
float hand(vec3 p, vec3 w, vec3 tip, float s){ // spread flat on the street, the fingers arched and the nails dug in
  vec3 o=normalize(vec3(tip.xy-w.xy,0.0)), r=vec3(-o.y,o.x,0.0); vec3 c=w+o*2.6; c.z=2.9;
  float d=sdEll(vec3(dot(p-c,o),dot(p-c,r),p.z-c.z),vec3(0.0),vec3(4.2,3.7,1.9)); d=smin(d,sdCap(p,w,c,2.9,2.4),1.4);
  for(int i=0;i<5;i++){ float a=(float(i)-1.7)*0.4; if(i==4) a=1.45; vec3 dr=o*cos(a)+r*sin(a)*s; float ln=i==4?6.0:8.6-abs(float(i)-1.5)*0.9; vec3 b=c+dr*2.6; vec3 k=b+dr*ln*0.42+vec3(0.0,0.0,1.7), t=b+dr*ln; t.z=1.15;
    d=smin(d,smin(sdCap(p,b,k,1.35,1.15),sdCap(p,k,t,1.1,0.75),0.4),0.7); }
  return d; }
float nails(vec3 p, vec3 w, vec3 tip, float s){ vec3 o=normalize(vec3(tip.xy-w.xy,0.0)), r=vec3(-o.y,o.x,0.0); vec3 c=w+o*2.6; float d=1e3;
  for(int i=0;i<5;i++){ float a=(float(i)-1.7)*0.4; if(i==4) a=1.45; vec3 dr=o*cos(a)+r*sin(a)*s; float ln=i==4?6.0:8.6-abs(float(i)-1.5)*0.9; vec3 t=c+dr*(2.6+ln); t.z=1.5; d=min(d,sdCap(p,t-dr*0.5,t+dr*2.2-vec3(0.0,0.0,1.1),0.72,0.2)); } return d; }
float upper(vec3 p, vec3 a, vec3 b, float r){ float d=sdCap(p,a,b,r,r*0.62); d=smin(d,sdEll(p,mix(a,b,0.3)+vec3(0.0,0.0,-0.6),vec3(r*1.12)),1.5);
  vec3 x=normalize(b-a); vec3 q=p-a; float t=dot(q,x); vec3 h=q-x*t; float an=atan(h.z,dot(h,normalize(cross(x,vec3(0,0,1))))); return d-0.3*sin(an*6.0+t*0.22)*smoothstep(0.0,5.0,t); } // (long muscle under the skin)
float lower(vec3 p, vec3 a, vec3 b, float r){ float d=sdCap(p,a,b,r*0.86,r*0.55); d=smin(d,sdEll(p,mix(a,b,0.26),vec3(r*1.02)),1.2);
  vec3 x=normalize(b-a); vec3 q=p-a; float t=dot(q,x); vec3 h=q-x*t; float an=atan(dot(h,normalize(cross(x,vec3(0.3,0,1)))),dot(h,normalize(cross(x,cross(x,vec3(0.3,0,1)))))); return d-0.24*sin(an*5.0+t*0.15); }
float knob(vec3 p, vec3 a, vec3 b, vec3 c, float r){ vec3 o=normalize(normalize(b-a)+normalize(b-c)); return smin(sdSph(p,b+o*r*0.35,r*0.62),sdCap(p,b+o*r*0.4,b+o*r*1.5,r*0.42,r*0.12),0.7); } // the joint's bone, through the skin
const vec3 F0=${v(LEGS[0][0])}, F1=${v(LEGS[0][1])}, F2=${v(LEGS[0][2])}, F3=${v(LEGS[0][3])};
const vec3 B0=${v(LEGS[1][0])}, B1=${v(LEGS[1][1])}, B2=${v(LEGS[1][2])}, B3=${v(LEGS[1][3])};
const vec3 A0=${v(ARM[0])}, A1=${v(ARM[1])}, A2=${v(ARM[2])}, A3=${v(ARM[3])};
// a blade: the two bones of a forearm run together and grown out past the hand, flat, curved, its inside edge chipped
float blade(vec3 q, out float al){ vec3 ax=A3-A2; float L=length(ax); vec3 x=ax/L, s0=normalize(cross(vec3(0.0,0.0,1.0),x)), u0=cross(x,s0), s=s0*0.6-u0*0.8, u=s0*0.8+u0*0.6; // (its flat turned out and up)
  vec3 l=vec3(dot(q-A2,x),dot(q-A2,s),dot(q-A2,u));
  float d=1e3; al=0.0; vec2 a=vec2(-6.0,0.4);
  for(int i=1;i<=7;i++){ float t=float(i)/7.0; vec2 b=vec2(mix(-6.0,L,t),0.4+5.0*sin(t*2.75)*(1.0-0.25*t)); vec2 ba=b-a; float h=clamp(dot(l.xz-a,ba)/dot(ba,ba),0.0,1.0), T=(float(i)-1.0+h)/7.0;
    float w=mix(4.4,0.95,pow(T,1.5)); float k=mix(2.6,1.35,T); vec2 e=l.xz-a-ba*h; w-=0.5*max(0.0,sin(T*44.0+2.0*sin(T*17.0)))*step(e.y,0.0)*smoothstep(0.1,0.3,T); float dd=(length(vec3(e,l.y*k))-w)/k; if(dd<d){ d=dd; al=T; } a=b; }
  return d; }
float clutch(vec3 q){ vec3 x=normalize(A3-A2), s=normalize(cross(vec3(0.0,0.0,1.0),x)), u=cross(x,s); float d=sdEll(q,A2+u*0.6,vec3(2.9)); // the hand it grew out of, withered on to the root of it
  for(int i=0;i<4;i++){ float k=float(i)-1.5; vec3 b=A2+x*0.8+u*k*1.1+s*2.0, m=b+x*3.0+s*1.0, t=m+x*2.6-s*1.4-u*0.4; d=smin(d,smin(sdCap(q,b,m,0.75,0.62),sdCap(q,m,t,0.6,0.35),0.25),0.4); } return d; }
// ---- the tail: along its joints, thick where it leaves the body
const vec3 T0=${v(TAIL[0])};
vec3 tAt(float x){ // the line of it, x along the model
  vec3 T[7]; ${TAIL.map((p, i) => `T[${i}]=${v(p)};`).join(' ')}
  if(x>=T[0].x) return vec3(x,0.0,T[0].z); for(int i=0;i<6;i++) if(x>=T[i+1].x){ float t=(T[i].x-x)/(T[i].x-T[i+1].x); return vec3(x,0.0,mix(T[i].z,T[i+1].z,t)); } return vec3(x,0.0,T[6].z); }
float tR(float x){ float t=clamp((-20.0-x)/62.0,0.0,1.0); return mix(9.0,2.7,pow(t,0.72)); }
float tail(vec3 p){ float x=clamp(p.x,-84.0,-14.0); vec3 c=tAt(x); float r=tR(x); vec3 q=p-c; float an=atan(q.z,q.y); float d=length(vec3(q.x,q.y,q.z*1.06))-r;
  d-=(0.36*sin(an*7.0+x*0.12)+0.16*sin(an*15.0-x*0.2))*smoothstep(-16.0,-30.0,p.x)*(r*0.13+0.2); // sinew, drawn out along it
  d+=0.35*(0.5+0.5*sin(x*1.16))*smoothstep(0.0,2.0,-q.z+1.0)*0.6; return d*0.85; }
float tBulb(vec3 p){ vec3 c=vec3(-82.5,0.0,18.0); return sdEll(p,c,vec3(6.6,5.4,5.2)); }
float tLips(vec3 p){ vec3 q=p-vec3(-90.5,0.0,18.2); float an=atan(q.z,q.y); float r=length(q.yz); float d=length(vec2(r-4.1-0.35*sin(an*5.0),q.x))-1.55; d=smin(d,sdCap(p,vec3(-84.0,0.0,18.0),vec3(-89.0,0.0,18.1),4.6,3.6),1.4); return d; }
float tGape(vec3 p){ return sdEll(p,vec3(-93.0,0.0,18.2),vec3(6.8,3.1,3.1)); }
float tTeeth(vec3 p){ float d=1e3; for(int i=0;i<9;i++){ float a=float(i)*0.698; vec3 o=vec3(0.0,cos(a),sin(a)); d=min(d,sdCap(p,vec3(-90.6,0.0,18.2)+o*3.9,vec3(-93.6,0.0,18.2)+o*2.3,0.62,0.2)); } return d; }
float tBone(vec3 p){ // the vertebrae standing out along the top of it, the stubs of ribs down its sides where it's thick
  float d=1e3; for(int i=0;i<12;i++){ float x=-24.5-float(i)*4.75, k=1.0-float(i)*0.05; vec3 c=tAt(x); float z=c.z+tR(x)*0.93;
    float v0=sdEll(p,vec3(x,0.0,z),vec3(1.9,1.6,1.5)*k); v0=smin(v0,sdCap(p,vec3(x,0.0,z+0.6*k),vec3(x-2.4*k,0.0,z+3.6*k),0.95*k,0.35*k),0.5); v0=smin(v0,sdCap(ab(p),vec3(x,0.8,z),vec3(x-0.8,3.0*k,z-0.9*k),0.8*k,0.4*k),0.5); d=min(d,v0); }
  return d; }
float tRibs(vec3 p){ float d=1e3; vec3 a=ab(p); for(int i=0;i<5;i++){ float x=-26.0-float(i)*4.75; vec3 c=tAt(x); float r=tR(x)+0.15, k=1.0-float(i)*0.13; vec3 b0=c+vec3(0.0,r*0.55,r*0.84), b1=c+vec3(-1.2,r*1.02,r*0.1), b2=c+vec3(-2.8,r*(0.95),-r*0.55*k); d=min(d,smin(sdCap(a,b0,b1,0.75,0.68),sdCap(a,b1,b2,0.68,0.3),0.3)); } return d; }
// ---- the ones it's made of, what still sticks out of it
vec3 face0(vec3 p){ return inF(p,vec3(-3.5,-20.5,29.5),vec3(-0.25,-0.85,0.3),vec3(0.25,-0.3,1.0)); }
vec3 face1(vec3 p){ return inF(p,vec3(-26.0,-15.0,28.5),vec3(-0.7,-0.65,0.1),vec3(-0.25,-0.1,1.0)); }
vec3 face2(vec3 p){ return inF(p,vec3(-3.0,21.5,29.5),vec3(-0.1,0.95,0.15),vec3(-0.1,0.2,1.0)); }
float deadArm(vec3 p){ // two arms that hang off it
  float d=smin(sdCap(p,vec3(-13.0,17.5,26.5),vec3(-11.5,22.5,17.5),2.2,1.6),sdCap(p,vec3(-11.5,22.5,17.5),vec3(-8.0,23.5,7.5),1.6,1.05),0.6);
  for(int i=0;i<4;i++){ float k=float(i)-1.5; d=smin(d,sdCap(p,vec3(-8.0,23.5,7.0),vec3(-6.6+k*0.5,23.8+k*1.0,3.0),0.7,0.4),0.35); } return d; }
float deadArm2(vec3 p){ float d=smin(sdCap(p,vec3(6.0,-19.0,27.0),vec3(4.0,-22.5,18.5),2.1,1.5),sdCap(p,vec3(4.0,-22.5,18.5),vec3(9.0,-23.0,10.0),1.5,1.0),0.6);
  for(int i=0;i<4;i++){ float k=float(i)-1.5; d=smin(d,sdCap(p,vec3(9.0,-23.0,9.6),vec3(12.0+k*0.4,-23.4+k*1.0,6.6),0.7,0.4),0.35); } return d; }
float limbs(vec3 p){ float d=1e3; float t;
  for(int s=0;s<2;s++){ float k=s==0?1.0:-1.0; vec3 q=vec3(p.x,p.y*k,p.z);
    float f=smin(upper(q,F0,F1,6.1),lower(q,F1,F2,4.6),1.4); f=smin(f,hand(q,F2,F3,-1.0),1.0);
    float b=smin(upper(q,B0,B1,6.6),lower(q,B1,B2,4.5),1.4); b=smin(b,hand(q,B2,B3,1.0),1.0);
    float a=smin(upper(q,A0,A1,5.0),lower(q,A1,A2,4.0),1.2); a=smin(a,clutch(q),1.0);
    d=min(d,min(f,min(b,a))); }
  return d; }
float hard(vec3 p){ // everything of bone
  float d=min(min(plates(p),spine(p)),min(tBone(p),tRibs(p))); d=min(d,min(teethU(hs(p)),teethL(hs(p)))*HK); d=min(d,tTeeth(p)); float t;
  for(int s=0;s<2;s++){ vec3 q=vec3(p.x,p.y*(s==0?1.0:-1.0),p.z); d=min(d,min(knob(q,F0,F1,F2,4.0),knob(q,B0,B1,B2,4.0))); d=min(d,min(knob(q,A0,A1,A2,3.8),blade(q,t))); d=min(d,min(nails(q,F2,F3,-1.0),nails(q,B2,B3,1.0))); }
  return d; }
float flesh(vec3 p){
  float d=smin(chest(p),hips(p),4.0); d=smin(d,neck(p),3.0); d=smin(d,tail(p),3.5); d=smin(d,limbs(p),2.6); d+=rough(p);
  vec3 hp=hs(p); float h=smin(skull(hp),jaw(hp),0.8); h=min(h,min(cheek(hp),tongue(hp)))*HK; d=smin(d,h,1.8);
  d=smin(d,someone(face0(p)),1.2); d=smin(d,someone(face1(p)),1.2); d=smin(d,someone(face2(p)),1.2); d=smin(d,min(deadArm(p),deadArm2(p)),0.9);
  d=smin(d,tBulb(p),1.6); d=smin(d,tLips(p),0.8); d=smax(d,-tGape(p),0.6); d=smin(d,sacs(p),0.7); return d; }
float rnd(vec3 p){ // no nearer to any of it than this, from its rough outline: what's far off need only know that
  vec3 a=ab(p); float d=sdEll(p,vec3(-2.0,0.0,27.0),vec3(34.0,28.0,20.0)); d=min(d,sdCap(p,vec3(20.0,0.0,31.0),vec3(52.0,0.0,27.0),13.0,13.0)); d=min(d,sdCap(p,vec3(-20.0,0.0,27.0),vec3(-92.0,0.0,18.0),13.0,9.0));
  d=min(d,min(sdCap(a,F0,F1,10.0,9.0),min(sdCap(a,F1,F2,9.0,7.0),sdCap(a,F2,F3,8.0,7.0)))); d=min(d,min(sdCap(a,B0,B1,10.0,9.0),min(sdCap(a,B1,B2,9.0,7.0),sdCap(a,B2,B3,8.0,7.0)))); return min(d,min(sdCap(a,A0,A1,8.0,8.0),min(sdCap(a,A1,A2,8.0,7.0),sdCap(a,A2,A3,9.0,7.0)))); }
float model(vec3 p){ float r=rnd(p); if(r>3.0) return r; float f=flesh(p); return min(min(f,smin(hard(p),f,0.35)),eyes(hs(p))*HK); }
void attrs(vec3 p){
  best=1e9; gPart=0; gReg=0; gU=0.0; gCol=vec3(0.3); vec3 k0=vec3(0.3); float t;
  int raw=vn(p.xy*0.24+p.z*0.17)*0.7+vn(p.yz*0.6+p.x*0.3)*0.3>0.74?17:0;
  near(hips(p),0,raw,0.0,k0); near(chest(p),1,raw,0.0,k0); near(neck(p),2,raw,0.0,k0);
  int ti=23; for(int i=1;i<6;i++){ vec3 T[7]; ${TAIL.map((p, i) => `T[${i}]=${v(p)};`).join(' ')} if(p.x<T[i].x) ti=23+i; }
  int tw=abs(p.y)>1.0&&vn(vec2(p.x*0.35,atan(p.z-tAt(p.x).z,p.y)*1.6))>0.6?17:0;
  near(tail(p),ti,tw,0.0,k0); near(tLips(p),28,17,0.0,k0); near(tBulb(p),p.x<-79.0?28:27,55,0.6,k0); if(tGape(p)<0.35) near(best-0.01,28,13,0.0,k0);
  vec3 bone=hx(0xc9bb98)*(0.62+0.5*fbm(p.xy*0.6+p.z*0.5)); bone=mix(bone,hx(0x4c1a12),clamp((fbm(p.xz*0.42+p.y*0.3+7.0)-0.5)*2.6,0.0,0.7));
  { // the skull: the skin of a face stretched over it, bone where that's torn off
    vec3 o=hs(p), q=o-HC; float tn=torn(o); int hr=0; if(sdEll(q,vec3(6.0,0.0,-7.2),vec3(8.0,4.2,3.4))<0.3) hr=13; if(tn<0.0&&tn>-0.9) hr=17;
    near(skull(o)*HK,3,tn<-0.9?56:hr,0.0,bone); near(jaw(o)*HK,4,o.z>21.2&&abs(o.y)<5.0?13:0,0.0,k0); near(cheek(o)*HK,4,17,0.0,k0); near(tongue(o)*HK,4,13,0.0,k0);
    near(teethU(o)*HK,3,56,0.0,hx(0xb7a066)*(0.7+0.4*vn(p.xy))); near(teethL(o)*HK,4,56,0.0,hx(0xb7a066)*(0.7+0.4*vn(p.xy))); near(eyes(o)*HK,3,12,0.0,k0); }
  for(int s=0;s<2;s++){ float k=s==0?1.0:-1.0; vec3 q=vec3(p.x,p.y*k,p.z); vec3 nl=hx(0x2a2018);
    int L=s*3; near(upper(q,F0,F1,6.1),5+L,raw,0.0,k0); near(lower(q,F1,F2,4.6),6+L,raw,0.0,k0); near(hand(q,F2,F3,-1.0),7+L,0,0.0,k0); near(nails(q,F2,F3,-1.0),7+L,56,0.0,nl); near(knob(q,F0,F1,F2,4.0),6+L,56,0.0,bone);
    near(upper(q,B0,B1,6.6),11+L,raw,0.0,k0); near(lower(q,B1,B2,4.5),12+L,raw,0.0,k0); near(hand(q,B2,B3,1.0),13+L,0,0.0,k0); near(nails(q,B2,B3,1.0),13+L,56,0.0,nl); near(knob(q,B0,B1,B2,4.0),12+L,56,0.0,bone);
    near(upper(q,A0,A1,5.0),17+L,raw,0.0,k0); near(lower(q,A1,A2,4.0),18+L,p.x>38.0?17:raw,0.0,k0); near(clutch(q),19+L,0,0.0,k0); near(knob(q,A0,A1,A2,3.8),18+L,56,0.0,bone);
    float bd=blade(q,t); vec3 bc=mix(hx(0x85704f),hx(0xe6dcc0),smoothstep(0.1,0.75,t))*(0.7+0.4*vn(vec2(p.x*0.3+p.z*0.3,p.y*3.0))); bc=mix(bc,hx(0x3a0d0a),smoothstep(0.5,0.72,fbm(p.xz*0.28+3.0))*0.7); near(bd,19+L,56,0.0,bc); }
  // horn: dark at the root of each plate, paler and chipped at the edge
  { float d=plates(p); vec3 h=mix(hx(0x4a382a),hx(0x9a8160),smoothstep(0.35,0.75,fbm(vec2(p.y*0.4,p.x*0.55)))); h=mix(h,hx(0xcbb891),smoothstep(0.66,0.8,vn(p.xy*0.9+3.0))*0.6); near(d,p.x<-4.0?0:1,56,0.0,h); }
  near(spine(p),p.x>19.0?2:p.x<-4.0?0:1,56,0.0,bone); near(tBone(p),ti,56,0.0,bone); near(tRibs(p),ti,56,0.0,bone); near(tTeeth(p),28,56,0.0,hx(0xb7a066));
  near(sacs(p),0,55,1.0,k0);
  near(someone(face0(p)),p.x<-4.0?0:1,0,0.0,k0); near(someone(face1(p)),0,0,0.0,k0); near(someone(face2(p)),1,0,0.0,k0); near(deadArm(p),0,raw,0.0,k0); near(deadArm2(p),1,raw,0.0,k0);
}
`;
export const ABOM = {
  BONES,
  BOUNDS: [
    [-97, -64, -1],
    [72, 64, 60],
  ],
  GLSL,
  REGION,
  SCALE: 1,
  MRES: 1,
  ZONE: 4.2,
};
