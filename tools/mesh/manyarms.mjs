/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Patient Zero, changed (its last form): what began as one man and has been growing since. Down on six long arms like a
// spider, its belly near the ground, its own legs withered and dragged behind; its back split open along the spine, the
// ribs standing out of it and three more arms reaching up between them; the ward's gown in rags over its hips. For
// tools/mesh/build.mjs: 22 bones, two to a limb. x forward, y to its right, z up. Region 0 its skin, 17 raw flesh, 12
// eyes, 13 the mouth, 99 painted here (bone, the gown, nails).
import { REGION } from './humanoid.mjs';

const f = x => (Number.isInteger(x) ? x + '.0' : String(+x.toFixed(4)));
const v = a => `vec3(${a.map(f).join(',')})`;
// the six it walks on (its right side's; the left's are the same, mirrored): where each leaves the body, its elbow, its
// hand on the ground. And the three out of its back
const ARMS = [
    [
      [9, 6.5, 19.5],
      [17.5, 18, 29],
      [30, 17.5, 1],
    ],
    [
      [1.5, 8, 18.5],
      [4, 22.5, 28.5],
      [7, 34, 1],
    ],
    [
      [-7, 6.6, 16.5],
      [-15, 19, 25.5],
      [-22, 28.5, 1],
    ],
  ],
  BACK = [
    [
      [2.5, -2.4, 23.5],
      [-0.5, -7.5, 34.5],
      [6, -8.5, 44],
    ],
    [
      [5.5, 2.6, 24],
      [7.5, 8.5, 35],
      [15.5, 6.5, 42.5],
    ],
    [
      [-3.5, 1.2, 22.5],
      [-10.5, 4, 32.5],
      [-11, -1.5, 41.5],
    ],
  ];
const BONES = [
  ['pelvis', -1, [-15, 0, 15], [-9, 0, 16]],
  ['back', 0, [-9, 0, 16], [0, 0, 18.5]],
  ['chest', 1, [0, 0, 18.5], [11, 0, 19.5]],
  ['head', 2, [12, 0, 20], [25, 0, 21]],
];
for (const s of [1, -1])
  ARMS.forEach(([a, b, c], i) => {
    const m = p => [p[0], p[1] * s, p[2]],
      n = 'arm' + i + (s > 0 ? 'R' : 'L');
    BONES.push([n + 'u', i === 2 ? 1 : 2, m(a), m(b)], [n + 'l', BONES.length, m(b), m(c)]);
  });
BACK.forEach(([a, b, c], i) => {
  BONES.push(['up' + i + 'u', i === 2 ? 1 : 2, a, b], ['up' + i + 'l', BONES.length, b, c]);
});
export const ARM_AT = i => 4 + i * 2; // (0-2 its right side's, 3-5 its left's, 6-8 its back's)

const GLSL = `
int gPart; int gReg; float gU; vec3 gCol;
float best;
const vec3 HC=vec3(20.5,0.0,21.5);
void near(float d, int part, int reg, float u, vec3 c){ if(d<best){ best=d; gPart=part; gReg=reg; gU=clamp(u,0.0,1.0); gCol=c; } }
float rough(vec3 p){ return (fbm(vec2(p.x*0.5+p.z*0.2,p.y*0.6+p.z*0.5))-0.5)*0.7; }
float split(vec3 p){ return max(abs(p.y-0.5*sin(p.x*0.6))-2.6*smoothstep(-12.0,-4.0,p.x)*smoothstep(11.5,5.0,p.x),-(p.z-19.5)); } // the split down its back
float trunk(vec3 p, out float dP, out float dB, out float dC){
  float c=sdEll(p,vec3(5.5,0.0,18.0),vec3(8.5,8.4,6.6)); c=smin(c,sdEll(vec3(p.x,abs(p.y),p.z),vec3(8.0,5.6,20.4),vec3(4.6,3.8,3.4)),1.6);
  c-=0.35*sin(p.x*1.7)*smoothstep(3.0,6.5,abs(p.y))*step(p.z,20.5);
  float b=sdCap(p,vec3(-9.5,0.0,16.0),vec3(1.0,0.0,17.6),4.4,6.6); b-=0.3*sin(p.x*1.6)*smoothstep(3.0,6.0,abs(p.y));
  b=smin(b,sdEll(p,vec3(-2.5,0.0,13.6),vec3(6.5,5.4,4.4)),2.0); // its belly, hanging, full
  float h=sdEll(p,vec3(-14.5,0.0,15.0),vec3(4.8,5.2,4.4));
  h=smin(h,sdEll(p,vec3(-3.0,7.0,20.0),vec3(3.2,2.8,2.6)),1.5); h=smin(h,sdEll(p,vec3(3.5,-7.6,21.5),vec3(3.0,2.6,2.6)),1.4); // growths
  float r=rough(p), cut=split(p); dC=smax(c+r,-cut,0.7); dB=smax(b+r,-cut,0.7); dP=h+r;
  return smin(smin(dC,dB,2.6),dP,2.4); }
float ribs(vec3 p){ // the ends of its ribs, sprung out along the split
  float d=1e3; for(int i=0;i<6;i++){ float x=-6.5+float(i)*3.0; for(int s=0;s<2;s++){ float k=s==0?1.0:-1.0; float w=2.3*smoothstep(-12.0,-4.0,x)*smoothstep(11.5,5.0,x)+0.5; float h=4.2+1.6*sin(float(i)*2.3+k);
      vec3 a=vec3(x,k*(w+0.9),21.6), b=vec3(x-0.8,k*(w+2.6),21.6+h*0.7), c=vec3(x-1.4,k*(w+0.8),21.8+h*1.25); d=min(d,min(sdCap(p,a,b,0.62,0.5),sdCap(p,b,c,0.5,0.16))); } } return d; }
float legs(vec3 p){ // its own legs, wasted to the bone and dragged
  float d=1e3; for(int s=0;s<2;s++){ float k=s==0?1.0:-1.0; vec3 a=vec3(-16.0,k*3.2,14.0), b=vec3(-26.0,k*6.6+1.0,7.0-k*0.8), c=vec3(-37.0,k*4.4,1.7), e=vec3(-40.5,k*6.2,1.0);
    d=min(d,smin(smin(sdCap(p,a,b,2.3,1.25),sdCap(p,b,c,1.3,0.8),0.6),sdCap(p,c,e,0.95,0.6),0.5)); } return d+rough(p)*0.3; }
float gown(vec3 p){ // the ward's gown, in rags over its hips
  float h=sdEll(p,vec3(-13.5,0.0,15.6),vec3(6.0,6.0,5.0)); float an=atan(p.z-15.6,p.y); h-=0.55*sin(an*9.0+p.x*0.5)+0.35*sin(an*17.0-p.x*0.9); float sh=abs(h-0.2)-0.75; sh=max(sh,-(p.z-13.5-2.6*sin(p.x*1.3+p.y)*0.6-1.6*fbm(p.xy*0.6))); sh=max(sh,p.x+7.6+1.2*sin(p.y*1.7));
  float tail=sdCap(p,vec3(-17.0,-4.6,14.0),vec3(-27.0,-8.6,2.0),2.2,1.3)+0.9*sin(p.x*1.1+p.y*2.0)*0.6; tail=max(tail,-(p.z-0.4)); // a rag of it trailing
  return min(sh,tail)*0.7; }
float head(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z);
  float d=sdEll(q,HC,vec3(4.6,3.7,4.1)); d=smin(d,sdEll(q,HC+vec3(2.6,1.7,-0.6),vec3(1.5,1.3,1.0)),0.7);
  d=smin(d,sdCap(p,vec3(9.5,0.0,20.0),HC+vec3(-2.4,0.0,-0.8),4.4,3.0),1.8);
  d=smin(d,sdEll(q,HC+vec3(2.6,1.4,-4.4),vec3(2.4,1.1,1.0)),0.7); d=smin(d,sdEll(q,HC+vec3(1.0,2.8,-3.0),vec3(1.4,0.7,2.0)),0.5); // the jaw, dropped and split down its middle
  d=smax(d,-sdEll(q,HC+vec3(4.4,0.0,-2.6),vec3(2.8,1.9,1.7)),0.5); d=smax(d,-sdSph(q,HC+vec3(4.2,1.55,0.7),0.95),0.35);
  return d+rough(p)*0.35; }
float face2(vec3 p){ // another face, coming up out of its shoulder
  vec3 c=vec3(5.5,-9.6,22.2); vec3 q=p-c; vec3 n=normalize(vec3(0.25,-0.8,0.6)); vec3 u=normalize(cross(vec3(0.0,0.0,1.0),n)); vec3 w=cross(n,u); vec3 l=vec3(dot(q,n),dot(q,u),dot(q,w));
  float d=sdEll(l,vec3(0.0),vec3(2.4,2.5,3.1)); d=smax(d,-sdSph(vec3(l.x,abs(l.y),l.z),vec3(2.2,1.0,0.8),0.6),0.3); d=smax(d,-sdEll(l,vec3(2.4,0.0,-1.4),vec3(1.0,0.75,1.0)),0.3); return d; }
float eyes(vec3 p){ return sdSph(vec3(p.x,abs(p.y),p.z),HC+vec3(3.75,1.5,0.7),0.72); }
float hand(vec3 p, vec3 el, vec3 at){ // a hand spread on the ground: the palm, four long fingers and a thumb, ahead of the wrist
  vec3 o=vec3(at.xy-el.xy,0.0); o=normalize(o+vec3(1e-4,0.0,0.0)); o=normalize(o+vec3(0.55,0.0,0.0)); vec3 s=vec3(-o.y,o.x,0.0); vec3 w=at+vec3(0.0,0.0,1.7);
  float d=sdEll(p,w+o*1.0+vec3(0.0,0.0,-0.6),vec3(1.9,1.9,1.0));
  for(int i=0;i<5;i++){ float a=(float(i)-1.8)*0.42; vec3 dr=o*cos(a)+s*sin(a); float ln=i==4?3.0:4.6-abs(float(i)-1.4)*0.5; vec3 k=w+dr*(1.6+ln*0.45)+vec3(0.0,0.0,0.5), t=w+dr*(1.6+ln)+vec3(0.0,0.0,-1.4); d=smin(d,smin(sdCap(p,w+dr*1.2,k,0.62,0.52),sdCap(p,k,t,0.5,0.2),0.2),0.35); }
  return d; }
float grab(vec3 p, vec3 el, vec3 at){ // a hand in the air, its fingers hooked
  vec3 o=normalize(at-el); vec3 s=normalize(cross(o,vec3(0.3,0.2,0.9))); vec3 u=cross(s,o); float d=sdEll(p,at,vec3(1.5));
  for(int i=0;i<5;i++){ float a=(float(i)-2.0)*0.36; vec3 dr=normalize(o*cos(a)+s*sin(a)); vec3 k=at+dr*2.9+u*0.6, t=k+normalize(dr*0.5-u*0.9)*2.3; d=smin(d,smin(sdCap(p,at+dr*1.0,k,0.52,0.42),sdCap(p,k,t,0.4,0.16),0.2),0.3); }
  return d; }
float arm(vec3 p, vec3 a, vec3 b, vec3 c, float r, bool gnd, out float dU, out float dL){
  float u=sdCap(p,a,b,r*1.25,r*0.72); u=smin(u,sdEll(p,mix(a,b,0.3),vec3(r*1.35)),0.8); vec3 w=gnd?c+vec3(0.0,0.0,1.7):c;
  float l=sdCap(p,b,w,r*0.8,r*0.42); l=smin(l,sdEll(p,mix(b,w,0.25),vec3(r*0.95)),0.7); l=smin(l,sdSph(p,b,r*0.82),0.4);
  dU=u+rough(p)*0.35; float h=gnd?hand(p,b,c):grab(p,b,c); dL=smin(l+rough(p)*0.25,h,0.6); return smin(dU,dL,0.6); }
float limbs(vec3 p, bool tag){
  float d=1e3,u,l; vec3 A[9]; vec3 B[9]; vec3 C[9];
  ${[...ARMS.map(a => a), ...ARMS.map(a => a.map(([x, y, z]) => [x, -y, z])), ...BACK].map(([a, b, c], i) => `A[${i}]=${v(a)}; B[${i}]=${v(b)}; C[${i}]=${v(c)};`).join(' ')}
  for(int i=0;i<9;i++){ float q=arm(p,A[i],B[i],C[i],i<6?(i==1||i==3?3.1:2.6):1.9,i<6,u,l); d=min(d,q);
    if(tag){ vec3 ba=C[i]-B[i]; float t=dot(p-B[i],ba)/dot(ba,ba); int rw=vn(p.xy*0.5+float(i)*3.7)>0.74?17:0; near(u,4+i*2,i>=6&&length(p-A[i])<5.0?17:rw,0.0,vec3(0.3)); near(l,5+i*2,i<6&&t>1.13?99:rw,t,hx(0x3a2a22)); } }
  return d; }
float model(vec3 p){
  float a,b,c; float d=trunk(p,a,b,c);
  d=smin(d,limbs(p,false),1.6); d=smin(d,head(p),1.0); d=min(d,eyes(p)); d=smin(d,face2(p),1.1); d=smin(d,legs(p),1.0);
  d=min(d,min(ribs(p),gown(p))); return d; }
void attrs(vec3 p){
  best=1e9; gPart=0; gReg=0; gU=0.0; gCol=vec3(0.3); vec3 k0=vec3(0.3);
  float a,b,c; trunk(p,a,b,c); int raw=split(p)<0.9&&p.z>17.0?17:vn(p.xy*0.33+p.z*0.2)>0.76?17:0;
  near(a,0,raw,0.0,k0); near(b,1,raw,0.0,k0); near(c,2,raw,0.0,k0);
  limbs(p,true);
  int hr=0; if(sdEll(vec3(p.x,abs(p.y),p.z),HC+vec3(4.4,0.0,-2.6),vec3(3.1,2.2,2.0))<0.0) hr=13; near(head(p),3,hr,0.0,k0); near(eyes(p),3,12,0.0,k0);
  near(face2(p),2,vn(p.xz*1.2)>0.7?17:0,0.0,k0); near(legs(p),0,0,0.0,k0);
  near(ribs(p),p.x<0.0?1:2,99,0.0,hx(0xd6cbb0)*(0.75+0.4*fbm(p.xz)));
  vec3 g=hx(0x9fb3ad)*(0.5+0.35*fbm(p.xy*0.7)+0.35*smoothstep(-0.6,0.8,sin(atan(p.z-15.6,p.y)*9.0+p.x*0.5))); g=mix(g,hx(0x5a1712),smoothstep(0.52,0.7,fbm(p.xy*0.4+5.0))); near(gown(p),0,99,0.0,g);
}
`;
export const MANYARMS = {
  BONES,
  BOUNDS: [
    [-43, -42, -1],
    [38, 42, 50],
  ],
  GLSL,
  REGION,
  SCALE: 1,
  MRES: 1,
};
