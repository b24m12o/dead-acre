/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Roadkill: what Highway 9 has killed, got up again as one thing. Four legs, a bull elk's bulk and antlers, the skull
// showing where the road took its face; another deer grown into its flank, its head hanging; and the car that hit it
// still in it: the wing and its headlamp in its left shoulder, the bumper across its chest. For tools/mesh/build.mjs, in
// the dog's own fourteen bones (creatures.mjs): x forward, y to its right, z up. Region 0 its hide, 1 its darker mane and
// legs, 17 raw flesh, 34 the headlamp's glass (lit), 99 painted here (bone, chrome, rust, paint).
import { REGION } from './humanoid.mjs';

const f = x => (Number.isInteger(x) ? x + '.0' : String(+x.toFixed(4)));
const v = a => `vec3(${a.map(f).join(',')})`;

const BONES = [
  ['hips', -1, [-16, 0, 31], [-9, 0, 34]],
  ['back', 0, [-9, 0, 34], [5, 0, 36]],
  ['chest', 1, [5, 0, 36], [16, 0, 36]],
  ['head', 2, [17, 0, 38], [40, 0, 38]],
  ['frontUR', 2, [11, 7.4, 30], [9, 8, 17]],
  ['frontLR', 4, [9, 8, 17], [11.5, 8.2, 0.9]],
  ['frontUL', 2, [11, -7.4, 30], [9, -8, 17]],
  ['frontLL', 6, [9, -8, 17], [11.5, -8.2, 0.9]],
  ['thighR', 0, [-18, 6.8, 29], [-11.5, 7.4, 17.5]],
  ['shinR', 8, [-11.5, 7.4, 17.5], [-20.5, 7.6, 10]],
  ['footR', 9, [-20.5, 7.6, 10], [-18, 7.8, 0.9]],
  ['thighL', 0, [-18, -6.8, 29], [-11.5, -7.4, 17.5]],
  ['shinL', 11, [-11.5, -7.4, 17.5], [-20.5, -7.6, 10]],
  ['footL', 12, [-20.5, -7.6, 10], [-18, -7.8, 0.9]],
];
const J = {};
for (const [n, , a, b] of BONES) {
  J[n] = a;
  J[n + 'E'] = b;
}
const GLSL = `
const vec3 FS=${v(J.frontUR)}, FE=${v(J.frontLR)}, FP=${v(J.frontLRE)};
const vec3 HH=${v(J.thighR)}, HK=${v(J.shinR)}, HJ=${v(J.footR)}, HP=${v(J.footRE)};
const vec3 NB=${v(J.head)}, HC=vec3(31.5,0.0,41.0); // the base of the neck; the middle of the skull
int gPart; int gReg; float gU; vec3 gCol;
float best;
void near(float d, int part, int reg, vec3 c){ if(d<best){ best=d; gPart=part; gReg=reg; gCol=c; } }
float fur(vec3 p){ return (fbm(vec2(p.x*0.22+p.z*0.1,p.y*0.5+p.z*0.5))-0.5)*1.5+(vn(vec2(p.x*0.6,p.y*1.6+p.z*1.4))-0.5)*0.55; }
float ribs(vec3 p){ return sin(p.x*1.15+p.z*0.18)*0.55; }
// the barrel of it: a deep chest and a hump over the shoulders, the belly tucked up, the ribs coming through on its right
float body(vec3 p, out float dC, out float dB, out float dH){
  float ch=sdEll(p,vec3(9.5,0.0,31.0),vec3(10.5,8.8,11.0));
  ch=smin(ch,sdEll(p,vec3(5.5,0.0,40.0),vec3(10.0,6.0,6.4)),4.0);
  ch=smin(ch,sdEll(vec3(p.x,abs(p.y),p.z),vec3(12.0,6.4,28.0),vec3(5.2,3.4,8.0)),2.0);
  float bk=sdCap(p,vec3(-10.0,0.0,33.0),vec3(4.0,0.0,34.0),7.4,8.8); bk=smax(bk,-(p.z-25.0+(p.x+2.0)*0.22),3.0);
  float hp=sdEll(p,vec3(-15.5,0.0,31.0),vec3(8.2,7.0,7.8)); hp=smin(hp,sdEll(vec3(p.x,abs(p.y),p.z),vec3(-17.5,5.2,27.0),vec3(5.6,3.6,7.4)),2.0);
  hp=smin(hp,sdCap(p,vec3(-22.5,0.0,35.0),vec3(-26.5,0.0,29.0),1.9,0.7),1.2);
  float side=smoothstep(2.0,6.0,p.y)*smoothstep(-10.0,-6.0,p.x)*smoothstep(9.0,4.0,p.x)*smoothstep(40.0,36.0,p.z);
  bk+=side*(0.9+ribs(p)*1.3); ch+=side*(0.6+ribs(p));
  float m=fur(p); dC=ch+m*(1.0-side); dB=bk+m*(1.0-side); dH=hp+m;
  return smin(smin(dC,dB,3.4),dH,3.2);
}
// the other one: a doe, run into its left flank and grown there. Her neck and head hang off it, a foreleg out behind
float doe(vec3 p){
  float d=sdCap(p,vec3(-6.0,-5.0,36.0),vec3(-12.0,-13.5,38.0),4.6,3.0);
  d=smin(d,sdEll(p-vec3(-13.5,-16.5,35.5),vec3(0.0),vec3(2.9,2.7,3.2)),1.6);
  d=smin(d,sdCap(p,vec3(-13.5,-17.4,34.0),vec3(-12.6,-19.6,28.6),2.0,1.25),1.0);
  d=smin(d,sdCap(p,vec3(-14.6,-14.6,37.8),vec3(-18.8,-15.6,41.0),0.9,0.5),0.7); d=smin(d,sdCap(p,vec3(-11.6,-17.6,38.0),vec3(-9.6,-21.4,40.4),0.9,0.5),0.7);
  return d+fur(p)*0.4; }
float leg3(vec3 p){ // a third foreleg, out of its right side and no use to it
  float d=sdCap(p,vec3(-3.0,6.0,34.0),vec3(-7.5,13.0,31.0),2.4,1.5); d=smin(d,sdCap(p,vec3(-7.5,13.0,31.0),vec3(-9.0,14.6,20.5),1.3,0.9),0.6);
  d=smin(d,sdCap(p,vec3(-9.0,14.6,20.5),vec3(-6.8,14.8,14.6),0.9,1.0),0.4); return d; }
float neck(vec3 p){ float d=sdCap(p,NB+vec3(-4.0,0.0,-1.0),HC+vec3(-3.4,0.0,-0.6),7.2,4.2);
  d=smin(d,sdCap(p,NB+vec3(-2.0,0.0,-5.0),HC+vec3(-4.0,0.0,-4.4),4.6,2.2),2.0); return d+fur(p)*1.25; } // a mane under it, matted
float skull(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z);
  float s=sdEll(q,HC+vec3(0.0,0.0,0.4),vec3(4.6,3.3,3.5));
  s=smin(s,sdCap(q,HC+vec3(2.6,0.0,-0.4),HC+vec3(12.2,0.0,-3.0),2.7,1.55),1.6);
  s=smin(s,sdCap(q,HC+vec3(1.0,2.1,1.6),HC+vec3(4.8,1.7,0.6),1.1,0.7),0.8); // the brows
  s=smax(s,-sdSph(q,HC+vec3(2.9,2.55,0.2),1.15),0.4);
  s=smax(s,-sdEll(q,HC+vec3(11.6,0.55,-1.9),vec3(1.9,0.65,0.8)),0.3);
  return s+(vn(p.xy*1.1+p.z)-0.5)*0.25; }
float jaw(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,HC+vec3(-0.4,1.9,-3.0),HC+vec3(9.6,0.7,-8.6),1.15,0.8);
  float a=clamp((q.x-HC.x-1.0)/8.0,0.0,1.0); d=min(d,max(sdCap(q,HC+vec3(1.0,1.6,-3.0),HC+vec3(9.6,0.7,-7.8),0.75,0.6),0.0)+0.25*abs(sin(q.x*4.0))); return d; }
float eyes(vec3 p){ return sdSph(vec3(p.x,abs(p.y),p.z),HC+vec3(2.7,2.25,0.2),0.95); }
float tine(vec3 p, vec3 a, vec3 b, float r){ return sdCap(p,a,b,r,0.28); }
// its antlers: wide, and forward. The left one's snapped short
float antR(vec3 p){ vec3 o=HC+vec3(-1.4,2.0,3.0); vec3 a=o+vec3(-5.0,8.5,5.0), b=a+vec3(0.5,10.0,5.5), c=b+vec3(7.5,5.5,4.5);
  float d=smin(smin(sdCap(p,o,a,1.35,1.2),sdCap(p,a,b,1.2,1.0),0.5),tine(p,b,c,0.95),0.4);
  d=smin(d,tine(p,o+vec3(-0.8,1.4,0.8),o+vec3(9.0,5.4,4.0),0.95),0.4); d=smin(d,tine(p,mix(o,a,0.75),a+vec3(9.5,2.5,5.5),0.9),0.4);
  d=smin(d,tine(p,mix(a,b,0.5),mix(a,b,0.5)+vec3(9.0,1.0,7.0),0.85),0.4); d=smin(d,tine(p,b,b+vec3(-5.5,4.5,6.5),0.8),0.4); d=smin(d,tine(p,mix(a,b,0.85),b+vec3(6.0,-3.0,9.0),0.7),0.4);
  return d+(vn(p.xy*1.3+p.z*0.8)-0.5)*0.2; }
float antL(vec3 p){ vec3 o=HC+vec3(-1.4,-2.0,3.0); vec3 a=o+vec3(-4.4,-8.8,5.2), b=a+vec3(1.6,-7.0,3.0);
  float d=smin(sdCap(p,o,a,1.35,1.2),sdCap(p,a,b,1.2,0.95),0.5);
  d=smin(d,tine(p,o+vec3(-0.8,-1.4,0.8),o+vec3(8.4,-6.4,3.4),0.95),0.4); d=smin(d,tine(p,mix(o,a,0.75),a+vec3(10.0,-1.0,4.6),0.9),0.4);
  return d+(vn(p.xy*1.3+p.z*0.8)-0.5)*0.2; }
// the car it met: the front wing folded round its left shoulder, its lamp, the bumper across its chest
float wing(vec3 p){ vec3 c=vec3(6.5,-1.5,32.0); vec3 q=p-c; float a=atan(q.z,-q.y); float r=length(vec2(q.y,q.z*0.86));
  float cr=0.7*(fbm(vec2(p.x*0.28,a*2.2))-0.5)*3.0+0.35*sin(p.x*0.9+a*3.0);
  float d=abs(r-11.6-cr-0.06*q.x)-0.42; d=max(d,max(-(a+0.35),a-1.35)); d=max(d,abs(q.x-1.0+1.8*sin(a*2.0))-10.6);
  d=max(d,-(length(vec2(q.x-3.5,(q.z+9.5)))-6.5)); return d*0.62; } // the wheel arch bitten out of its foot
const vec3 LP=vec3(18.6,-11.0,33.5);
float lampRim(vec3 p){ vec3 q=p-LP; float r=length(q.yz); float d=max(abs(r-3.0)-0.55,abs(q.x)-1.0); d=min(d,sdCap(p,LP+vec3(-0.6,0.0,0.0),LP+vec3(-6.0,1.4,-0.5),2.9,1.6)); return d; }
float lampGl(vec3 p){ return sdEll(p,LP+vec3(0.1,0.0,0.0),vec3(1.2,2.7,2.7)); }
float bumper(vec3 p){ float t=clamp((p.y+17.0)/31.0,0.0,1.0); vec3 c=vec3(20.0-10.0*pow(abs(t-0.45)*1.8,2.0),mix(-17.0,14.0,t),25.0+4.2*t+1.2*sin(t*9.0));
  vec3 q=p-c; float d=sdBox(q,vec3(0.0),vec3(0.55,1.2,1.9),0.5); d=max(d,-(sdBox(q,vec3(-0.9,0.0,0.0),vec3(0.8,1.6,1.3),0.2))); return d*0.7; }
float fleg(vec3 p, float s, out float dU, out float dL){ vec3 q=vec3(p.x,p.y*s,p.z);
  float u=sdCap(q,FS,FE,4.6,2.3); u=smin(u,sdEll(q,mix(FS,FE,0.22),vec3(3.6,2.9,5.6)),1.4);
  float l=sdCap(q,FE,mix(FE,FP,0.82),2.1,1.25); l=smin(l,sdSph(q,FE,2.35),0.8); l=smin(l,sdSph(q,mix(FE,FP,0.8),1.65),0.5);
  dU=u+fur(p)*0.7; dL=l; return smin(dU,dL,1.0); }
float hoof(vec3 q, vec3 at){ float d=sdCap(q,at+vec3(-0.6,0.0,2.2),at+vec3(1.1,0.0,0.3),1.35,1.9); d=max(d,-(q.z)); d=max(d,-sdBox(q,at+vec3(2.2,0.0,0.6),vec3(2.0,0.16,2.0),0.1)); return d; }
float hleg(vec3 p, float s, out float dT, out float dS, out float dF){ vec3 q=vec3(p.x,p.y*s,p.z);
  float t=sdCap(q,HH,HK,5.6,2.6); t=smin(t,sdEll(q,mix(HH,HK,0.3)+vec3(-1.4,0.0,0.0),vec3(5.0,3.0,6.6)),1.6);
  float sh=sdCap(q,HK,HJ,2.3,1.35); sh=smin(sh,sdSph(q,HJ,1.7),0.5);
  float ft=sdCap(q,HJ,mix(HJ,HP,0.8),1.4,1.2);
  dT=t+fur(p)*0.7; dS=sh; dF=ft; return smin(smin(dT,dS,1.0),dF,0.6); }
float hooves(vec3 p, float s, bool fr){ vec3 q=vec3(p.x,p.y*s,p.z); return hoof(q,fr?FP:HP); }
float model(vec3 p){
  float a,b,c,u,l,t,sh,ft;
  float d=body(p,a,b,c);
  d=smin(d,neck(p),3.0); d=smin(d,doe(p),2.2); d=smin(d,leg3(p),1.4);
  d=smin(d,fleg(p,1.0,u,l),2.0); d=smin(d,fleg(p,-1.0,u,l),2.0); d=smin(d,hleg(p,1.0,t,sh,ft),2.2); d=smin(d,hleg(p,-1.0,t,sh,ft),2.2);
  d=smin(d,skull(p),0.9); d=min(d,jaw(p)); d=min(d,eyes(p));
  d=min(d,min(antR(p),antL(p)));
  d=min(d,min(hooves(p,1.0,true),min(hooves(p,-1.0,true),min(hooves(p,1.0,false),hooves(p,-1.0,false)))));
  d=min(d,min(min(wing(p),bumper(p)),min(lampRim(p),lampGl(p))));
  return d;
}
void attrs(vec3 p){
  best=1e9; gPart=0; gReg=0; gU=0.0; gCol=vec3(0.3);
  float a,b,c; body(p,a,b,c);
  float side=smoothstep(3.0,6.0,p.y)*smoothstep(-10.0,-6.0,p.x)*smoothstep(9.0,4.0,p.x)*smoothstep(39.0,36.0,p.z);
  int raw=side>0.45||vn(p.xz*0.22+p.y*0.2+vec2(5.0,2.0))*vn(p.yz*0.4+p.x*0.13)>0.56?17:0;
  vec3 k0=vec3(0.3), bone=hx(0xcbbf9f)*(0.72+0.45*fbm(p.xy*0.8+p.z)), ant=mix(hx(0x7a5f40),hx(0xc9b892),smoothstep(52.0,60.0,p.z+3.0*vn(p.xy)));
  bone=mix(bone,hx(0x4a1c14),clamp((fbm(p.xz*0.5+7.0)-0.5)*2.4,0.0,0.75));
  if(side>0.45&&ribs(p)<-0.12){ near(min(a,b),1,99,bone); } // the ribs, bare
  near(c,0,raw,k0); near(b,1,raw==17?17:(p.z>39.0?1:0),k0); near(a,2,raw==17?17:(p.z>41.0?1:0),k0);
  near(neck(p),3,vn(p.xz*0.35+3.0)>0.72?17:1,k0); near(skull(p),3,p.x<HC.x+1.5+2.0*vn(p.yz*0.7)?0:99,bone); near(jaw(p),3,99,bone); near(eyes(p),3,12,k0);
  near(min(antR(p),antL(p)),3,99,ant);
  near(doe(p),1,p.z<31.5&&p.y<-16.0?17:0,k0); near(leg3(p),1,1,k0);
  for(int k=0;k<2;k++){ float s=k==0?1.0:-1.0; float u,l; fleg(p,s,u,l); near(u,k==0?4:6,0,k0); near(l,k==0?5:7,1,k0);
    float t,sh,ft; hleg(p,s,t,sh,ft); near(t,k==0?8:11,0,k0); near(sh,k==0?9:12,1,k0); near(ft,k==0?10:13,1,k0);
    near(hooves(p,s,true),k==0?5:7,99,hx(0x1c1814)); near(hooves(p,s,false),k==0?10:13,99,hx(0x1c1814)); }
  float ru=fbm(p.xy*0.35+p.z*0.3);
  vec3 paint=mix(hx(0x8f2018),hx(0x5a3420),smoothstep(0.46,0.62,ru)); paint=mix(paint,hx(0x2c1c16),smoothstep(0.62,0.8,vn(p.xz*0.35+4.0)));
  near(wing(p),2,99,paint*(0.75+0.4*fbm(p.xz*1.1)));
  vec3 chrome=mix(hx(0xb9bcc0),hx(0x6b4028),smoothstep(0.5,0.68,ru)); near(bumper(p),2,99,chrome); near(lampRim(p),2,99,hx(0xc4c6c8)*(0.6+0.5*vn(p.yz))); near(lampGl(p),2,34,k0);
}
`;
export const BEAST = {
  BONES,
  BOUNDS: [
    [-30, -27, -1],
    [46, 32, 66],
  ],
  GLSL,
  REGION,
  SCALE: 1,
  MRES: 1,
};
