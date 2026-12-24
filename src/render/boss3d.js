/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The live 3D bosses. The Abomination is drawn every frame from its own 3D shapes (shapes/bosses.js, the ones its
// pictures were photographed from), posed by a skeleton: the fused body, the head on its neck, four legs and two
// bladed arms (two-bone IK), a tail. It is written into the same colour, glow and normal buffers as the pictures, so
// the street's own lamps, moonlight and grade fall on it, and it throws its own moon and lamp shadows. The street
// hides whatever is below it, except in a hole, where it is dark.
// Its pose comes from the fight the game already plays (its planted feet, its blades, its tail, what it's doing) with
// the body's weight on top: lowering into a crouch, rising in a leap, rearing, leaning into its speed and its turns,
// rocking from hits, collapsing when it dies. Its entrance is a clip of its own (clipAbom): it climbs out of the
// street. Off in Settings (3D models), or on a machine that can't build it, the old pictures draw it instead.
import { GS } from '../core/gs.js';
import { opt } from '../core/settings.js';
import { angDiff, clamp, lerp } from '../core/util.js';
import { gl, progFinish } from './gl.js';
import { FS_VS } from './bake.js';
import { SDF_LIB } from './sdf-lib.js';
import { GB_GLSL } from './shapes/bosses.js';
import { SUNV, emptyVAO, flush, lampNow, viewH, viewW } from './sprites.js';
import { queenTail } from '../actors/projectiles.js';
import { figK } from '../core/scale.js';

// two builds: the body (into the scene's three targets) and its shadow (into a shadow map's one target)
const FS = shadow => `#version 300 es
${shadow ? '#define SHADOW' : ''}
precision highp float; precision highp int;
uniform vec4 uCam; uniform vec2 uRes; uniform int uMode; uniform vec2 uSun; uniform vec3 uLamp; uniform float uShA;
uniform vec4 uHole; uniform vec3 uEye; uniform float uT; uniform float uFlash; uniform float uFade; uniform float uRage;
uniform mat3 uBodyR; uniform vec3 uBodyP; uniform mat3 uHeadR; uniform vec3 uHeadP;
uniform vec3 uNeck[2]; uniform vec3 uLeg[12]; uniform vec3 uArm[8]; uniform vec3 uTail[6]; uniform vec3 uBound;
#ifdef SHADOW
layout(location=0) out vec4 o0;
#else
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
#endif
vec3 uBox; int uPart; float uSeed;
#define ABOM_ONLY
#define ZERO min(uMode,0)
${SDF_LIB}
${GB_GLSL}
// (its lumps only close to: further off than any blend between its parts reaches, the least they could leave it at. In a
// shadow, no lumps at all)
float sdLimb(vec3 p, vec3 a, vec3 b, float ra, float rb){ float c=sdCap(p,a,b,ra,rb); if(c>11.0) return (c-0.5)*0.8;
#ifdef SHADOW
  return c*0.8; }
#else
  return (c-(fbm(p.xy*0.5+p.z*0.3)-0.5)*1.0)*0.8; }
#endif
 // its lumps make it steeper than a true distance: stepped short, so rays don't slip through the thin ends
mat3 frameOf(vec3 a, vec3 b){ vec3 x=normalize(b-a); vec3 up=abs(x.z)<0.97?vec3(0.0,0.0,1.0):vec3(0.0,1.0,0.0); vec3 y=normalize(cross(up,x)); return mat3(x,y,cross(x,y)); }
float scene(vec3 p, out int part, out vec3 lp){
  float d=1e3; part=-1; lp=p;
  { vec3 l=transpose(uBodyR)*(p-uBodyP); float b=length(l/vec3(70.0,64.0,40.0))-1.0;
    float db; if(b>0.3) db=b*40.0; else { uPart=9; db=map(l); }
    d=db; part=9; lp=l; }
  { float dn=sdLimb(p,uNeck[0],uNeck[1],18.0,14.0); if(dn<d+6.0){ float m=smin(d,dn,8.0); if(dn<d){ part=11; mat3 f=frameOf(uNeck[0],uNeck[1]); lp=transpose(f)*(p-(uNeck[0]+uNeck[1])*0.5)*vec3(0.6,1.0,1.0); } d=m; } }
  { vec3 l=transpose(uHeadR)*(p-uHeadP); float b=length(l/vec3(34.0,30.0,26.0))-1.0;
    float dh; if(b>0.3) dh=b*26.0; else { uPart=10; dh=map(l); }
    if(dh<d){ part=10; lp=l; } d=smin(d,dh,4.0); }
  for(int i=ZERO;i<4;i++){ vec3 h=uLeg[i*3], k=uLeg[i*3+1], f=uLeg[i*3+2];
    // (a limb too far off to be the nearest, or to blend into what is, is passed over: so for the arms, blades and tail)
    if(min(sdCap(p,h,k,9.5,7.0),sdCap(p,k,f,7.0,5.5))*0.8>d+8.0) continue;
    float a=sdLimb(p,h,k,9.5,7.0), b=sdLimb(p,k,f,7.0,4.2); float dl=smin(a,b,3.0); dl=smin(dl,sdSph(p,f,5.5),2.0);
    if(dl<d){ part=11; mat3 fr=frameOf(a<b?h:k,a<b?k:f); lp=transpose(fr)*(p-((a<b?h+k:k+f)*0.5)); }
    d=smin(d,dl,a<b?6.0:1.0); }
  for(int i=ZERO;i<2;i++){ vec3 s=uArm[i*4], e=uArm[i*4+1], h=uArm[i*4+2], t=uArm[i*4+3];
    vec3 bl=t-h; float bt=clamp(dot(p-h,bl)/dot(bl,bl),0.0,1.0); vec3 q=p-(h+bl*bt); float bmin=(length(q)-mix(7.5,0.6,bt))/2.6;
    if(min(min(sdCap(p,s,e,12.0,9.5),sdCap(p,e,h,9.5,6.5))*0.8-9.0,bmin)>d) continue;
    float a=sdLimb(p,s,e,12.0,9.5), b=sdLimb(p,e,h,9.5,6.5); float da=smin(a,b,3.0);
    vec3 lq=vec3(0.0); float blade=bmin; if(bmin<min(d,da)){ mat3 fr=frameOf(h,t); lq=transpose(fr)*q; blade=(length(lq*vec3(1.0,1.0,2.6))-mix(7.5,0.6,bt))/2.6; } // flattened 2.6 times: a step that safe, or rays slip through it
    if(da<d){ part=11; mat3 f2=frameOf(a<b?s:e,a<b?e:h); lp=transpose(f2)*(p-((a<b?s+e:e+h)*0.5)); }
    if(blade<min(d,da)){ part=13; lp=lq; }
    d=smin(d,da,7.0); d=min(d,blade); }
  for(int i=ZERO;i<5;i++){ vec3 a=uTail[i], b=uTail[i+1]; if(length(p-(a+b)*0.5)-26.0*(1.0-float(i)*0.07)>d+3.0) continue;
    mat3 fr=frameOf(b,a); vec3 l=transpose(fr)*(p-(a+b)*0.5)/(1.0-float(i)*0.07);
    float ds; if(length(l)>34.0) ds=(length(l)-26.0)*(1.0-float(i)*0.07); else { uPart=12; ds=map(l)*(1.0-float(i)*0.07); }
    if(ds<d){ part=12; lp=l; } d=smin(d,ds,3.0); }
  { vec3 m=uTail[5]; float dm=sdSph(p,m,12.0); dm=smax(dm,-sdSph(p,m+normalize(m-uTail[4])*11.0,7.0),2.0); if(dm<d){ part=14; lp=p-m; } d=smin(d,dm,3.0); }
  return d;
}
float sceneD(vec3 p){ int k; vec3 l; return scene(p,k,l); }
// no nearer than this to any of it, worked out from its rough outline alone: most of the way down to it, and all the way
// past it, this is enough to go by, and the body itself (hundreds of times the work) is only asked about close to
float sceneLo(vec3 p){
  float d=(length((transpose(uBodyR)*(p-uBodyP))/vec3(70.0,64.0,40.0))-1.0)*40.0;
  d=min(d,(length((transpose(uHeadR)*(p-uHeadP))/vec3(34.0,30.0,26.0))-1.0)*26.0);
  float c=sdCap(p,uNeck[0],uNeck[1],18.0,14.0);
  for(int i=ZERO;i<4;i++) c=min(c,min(sdCap(p,uLeg[i*3],uLeg[i*3+1],9.5,7.0),sdCap(p,uLeg[i*3+1],uLeg[i*3+2],7.0,5.5)));
  for(int i=ZERO;i<2;i++) c=min(c,min(min(sdCap(p,uArm[i*4],uArm[i*4+1],12.0,9.5),sdCap(p,uArm[i*4+1],uArm[i*4+2],9.5,6.5)),sdCap(p,uArm[i*4+2],uArm[i*4+3],7.5,0.6)));
  for(int i=ZERO;i<5;i++) c=min(c,length(p-(uTail[i]+uTail[i+1])*0.5)-26.0*(1.0-float(i)*0.07));
  return min(d,min(c,length(p-uTail[5])-12.0))-5.0; // (less what the parts' blending into one another swells it by)
}
bool inHole(vec2 xy){ if(uHole.z<1.0) return false; vec2 q=xy-uHole.xy; float an=atan(q.y,q.x); return length(q)<uHole.z*(1.0+0.13*(vn(vec2(an*2.6,1.7))-0.5)+0.06*sin(an*7.0)); }
vec3 worldOf(vec2 fc){ return vec3(uCam.x+fc.x/uRes.x*uCam.z, uCam.y+(1.0-fc.y/uRes.y)*uCam.w, 0.0); }
float h31b(vec3 q){ q=fract(q*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yxz+33.33); return fract((q.x+q.y)*q.z); }
float b3(vec3 q){ vec3 i=floor(q), f=fract(q); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31b(i),h31b(i+vec3(1,0,0)),f.x),mix(h31b(i+vec3(0,1,0)),h31b(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31b(i+vec3(0,0,1)),h31b(i+vec3(1,0,1)),f.x),mix(h31b(i+vec3(0,1,1)),h31b(i+vec3(1,1,1)),f.x),f.y),f.z); }
float rg3(vec3 q){ return 1.0-abs(2.0*b3(q)-1.0); }
void main(){
  if(uFade<0.001) discard;
  vec3 g=worldOf(gl_FragCoord.xy);
#ifdef SHADOW
  { // its shadow on the street: the moon's (each unit up throws it SUNV further), or a lamp's
    if(inHole(g.xy)) discard;
    float sh=0.0;
    // one march for both (the moon's: s is the height; a lamp's: s is the share of the way to it)
    vec3 v=uLamp-g; float len=uMode==1?1.0:length(v), s=2.0/len;
    for(int i=ZERO;i<60;i++){ vec3 q=uMode==1?vec3(g.xy-uSun*s,s):g+v*s; float dd=sceneLo(q); if(dd<4.0) dd=sceneD(q); if(dd<0.5){ sh=1.0; break; }
      s+=max(dd*0.6,1.5)/len; if((uMode==1?q.z:s)>(uMode==1?uBound.z:0.95)||q.z>uBound.z) break; }
    if(sh<0.5) discard;
    o0=vec4(uShA*uFade); }
#else
  // straight down from a camera high over it: what stands higher is a little nearer, a little bigger
  vec3 ro=uEye, rd=normalize(g-uEye);
  float t=max(0.0,(uEye.z-uBound.z)/max(-rd.z,0.01)), dmin=1e3; vec3 pm=ro; bool hit=false; vec3 p=ro;
  float px=uCam.z/uRes.x;
  // One loop does every look at the body: the march down to it, then one at the spot it found (what part, where on it),
  // four round it (which way it faces), two out from it (how deep a crease it's in). Each look written out on its own
  // would be a whole copy of the body in the compiled shader, which some drivers take many seconds over.
  int ph=0, tap=0, k=-1; vec3 lp=vec3(0.0), nacc=vec3(0.0), n=vec3(0.0,0.0,1.0); float ao=0.0, cov=0.0;
  for(int i=ZERO;i<124;i++){
    vec3 q=p, e=vec3(0.0); float h=1.0;
    if(ph==0){ q=ro+rd*t;
      if(q.z<(inHole(q.xy)?-uHole.w:0.0)||i>=110){ cov=smoothstep(1.4*px,0.0,dmin)*uFade; if(cov<0.01) discard; p=pm; ph=1; continue; }
      float lo=sceneLo(q); if(lo>4.0){ t+=lo; continue; } }
    else if(ph==1){ if(tap>0){ e=2.0*vec3(float(((tap+2)>>1)&1),float(((tap-1)>>1)&1),float((tap-1)&1))-1.0; q=p+e*0.7; } }
    else if(ph==2){ h=tap==0?4.0:10.0; q=p+n*h; }
    else break;
    int kk; vec3 ll; float dd=scene(q,kk,ll);
    if(ph==0){ if(dd<dmin){ dmin=dd; pm=q; } if(dd<0.25){ hit=true; p=q; cov=uFade; if(cov<0.01) discard; ph=1; } else t+=max(dd*0.8,0.35); }
    else if(ph==1){ if(tap==0){ k=kk; lp=ll; } else nacc+=e*dd; tap++; if(tap==5){ n=normalize(nacc); ph=2; tap=0; } }
    else { ao+=clamp(dd/h,0.0,1.0)*0.5; tap++; if(tap==2) ph=3; }
  }
  vec3 c;
  if(k==13){ c=mix(vec3(0.84,0.8,0.72),vec3(0.42,0.36,0.3),smoothstep(0.3,0.8,fbm(lp.xy*0.4)))*0.9; }
  else if(k==14){ c=mix(vec3(0.3,0.04,0.03),vec3(0.55,0.42,0.36),smoothstep(5.0,11.0,length(lp+normalize(uTail[5]-uTail[4])*6.0))); }
  else { uPart=k; uSeed=k==9?87.9:k==10?91.0:k==11?94.1:97.2; uBox=k==9?vec3(190.0,156.0,34.0):k==10?vec3(86.0,76.0,22.0):k==11?vec3(40.0,14.0,8.0):vec3(42.0,38.0,15.0);
    c=alb(lp,n); }
  // the flesh of it up close: sinew strung over it, veins gone black, wet hollows, the skin split and weeping; its
  // claws ringed and chipped. Then the lie of all that, as light falls on it
  float sp=0.3, hg=0.0; vec3 q=lp;
  if(k==13){ float g=b3(vec3(q.x*0.12,q.y*0.7,q.z*0.7)), g2=rg3(vec3(q.x*0.5,q.y*0.1,q.z*0.1)); c*=0.62+0.6*g; c=mix(c,c*0.5,smoothstep(0.75,0.95,g2)*0.6); c=mix(c,vec3(0.22,0.03,0.025),smoothstep(0.55,0.75,b3(q*0.16+4.0))*0.75); hg=g*0.5+g2*0.4; sp=0.45; }
  else {
    float a=b3(q*0.055+2.0), b=b3(q*0.19+7.0), d=b3(q*0.6), si=rg3(vec3(q.x*0.05,q.y*0.16,q.z*0.16)+a*1.6), ve=smoothstep(0.88,0.98,rg3(q*0.062+a*0.8+11.0));
    c*=0.62+0.42*b+0.24*si; c=mix(c,c*vec3(0.82,0.92,0.72),smoothstep(0.45,0.75,a)*0.7);
    c=mix(c,vec3(0.1,0.035,0.06),ve*0.7);
    float sl=b3(q*0.085+21.0)*0.75+b*0.25, op=smoothstep(0.66,0.7,sl); // split open
    c=mix(c,c*1.5+vec3(0.06,0.03,0.02),smoothstep(0.6,0.65,sl)*(1.0-op)*0.6); c=mix(c,mix(vec3(0.42,0.05,0.04),vec3(0.12,0.012,0.014),smoothstep(0.7,0.8,sl))*(0.7+0.6*si),op);
    hg=si*2.4+b*1.8+d*0.5+ve*1.0-op*2.6; sp=mix(0.36,0.75,max(op,smoothstep(0.55,0.75,b3(q*0.12+31.0))*0.7)); } // (wet)
  { vec3 sx=dFdx(p), sy=dFdy(p), r1=cross(sy,n), r2=cross(n,sx); float dt=dot(sx,r1); vec3 g=sign(dt)*(dFdx(hg)*r1+dFdy(hg)*r2); float gl2=length(g), m2=abs(dt)*0.9; if(gl2>m2) g*=m2/gl2; if(abs(dt)>1e-9&&cov>0.98) n=normalize(abs(dt)*n-g); }
  float sh=(0.4+0.6*pow(max(n.z,0.0),1.2))*mix(1.0,ao,0.75);
  if(p.z<0.0) sh*=mix(0.07,0.75,smoothstep(-uHole.w,0.0,p.z)); // down in the hole: in the dark
  vec3 em=vec3(0.5,0.64,0.82)*pow(1.0-clamp(dot(n,vec3(0.0,0.41,0.912)),0.0,1.0),2.0)*0.24*step(0.0,p.z)+vec3(uFlash);
  if(k==10){ for(int s=-1;s<=1;s+=2){ float e=length(lp-vec3(5.0,float(s)*12.0,13.0)); em+=vec3(1.4,0.25,0.12)*uRage*smoothstep(4.5,1.5,e)*(0.8+0.2*sin(uT*9.0)); } } // the eyes catch, and burn
  if(k==9){ float e=length(lp/1.22-vec3(-10.0,0.0,20.0)); em+=vec3(0.9,0.16,0.08)*uRage*smoothstep(13.0,4.0,e)*(0.55+0.45*sin(uT*2.4)); } // the raw core at its heart, pulsing
  o0=vec4(c*sh*cov,cov); o1=vec4(em*cov,cov); o2=vec4((n.xy*0.5+0.5)*cov,sp*cov,cov);
#endif
}`;

// ---------- the rig: vectors, turns, two-bone IK ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = a => Math.hypot(a[0], a[1], a[2]),
  nrm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// a turn: yaw round the up axis, then pitch (nose up), then roll; its columns are forward, right, up
function rot(yaw, pitch, roll = 0) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    X = [cy * cp, sy * cp, sp],
    Y0 = [-sy, cy, 0],
    Z0 = cross(X, Y0),
    cr = Math.cos(roll),
    sr = Math.sin(roll),
    Y = add(mul(Y0, cr), mul(Z0, sr));
  return [X, Y, cross(X, Y)];
}
const xf = (R, P, l) => add(P, add(mul(R[0], l[0]), add(mul(R[1], l[1]), mul(R[2], l[2]))));
function ik(h, f, L1, L2, pole) {
  let v = sub(f, h),
    d = len(v);
  const mx = L1 + L2 - 0.5;
  if (d > mx) {
    f = add(h, mul(v, mx / d));
    v = sub(f, h);
    d = mx;
  }
  if (d < 1) d = 1;
  const dir = mul(v, 1 / d),
    a = (L1 * L1 - L2 * L2 + d * d) / (2 * d),
    hh = Math.sqrt(Math.max(0, L1 * L1 - a * a)),
    pp = nrm(sub(pole, mul(dir, dot(pole, dir))));
  return [add(h, add(mul(dir, a), mul(pp, hh))), f];
}
const track = keys => t => {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (keys[i + 1][0] < t) i++;
  const [t1, p1] = keys[i],
    [t2, p2] = keys[i + 1],
    p0 = i > 0 ? keys[i - 1][1] : p1,
    p3 = i + 2 < n ? keys[i + 2][1] : p2,
    u = (t - t1) / (t2 - t1),
    u2 = u * u,
    u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}; // a smooth path through [time, value] keys (Catmull-Rom), held flat at the ends

const STAND = 30; // the body's height on its legs
const HIPS = [
  [22, -42, -4],
  [22, 42, -4],
  [-38, -42, -4],
  [-38, 42, -4],
]; // front left, front right, back left, back right: the order of e.legs (legs.js LEGSPEC.queen)
const REST = [
  [56, -100],
  [56, 100],
  [-66, -98],
  [-66, 98],
];
// the tail as six joints: along its 2D curve (queenTail), heights added: from where it leaves the body, up over its
// end, a wave running down it; whipping up or down after the body (whip), raised (cock), or reared right over its back
// to hose (up), its mouth above its shoulders
function tailJoints(e, R, P, { up = 0, limp = false, cock = 0, whip = 0 }) {
  const pts = queenTail(e),
    seg = [];
  let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    seg.push(l);
    tot += l;
  }
  const out = [],
    base = xf(R, P, [-70, 0, -4])[2];
  for (let k = 0; k < 6; k++) {
    let d = (k / 5) * tot,
      i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const f = seg[i] ? d / seg[i] : 0,
      lx = lerp(pts[i][0], pts[i + 1][0], f),
      ly = lerp(pts[i][1], pts[i + 1][1], f),
      u = k / 5,
      w = xf(R, P, [lx, ly, 0]);
    w[2] = limp
      ? lerp(base, 5, Math.min(1, u * 2))
      : lerp(base, Math.max(base, 24), u) +
        u * u * (26 + cock * 62 + whip) +
        Math.sin(GS.time * 2.3 - u * 4.2) * 6 * u +
        up * 104 * Math.sin(u * 2.1);
    w[2] = Math.max(5, w[2]);
    out.push(w);
  }
  return out;
}
// ---------- the pose, from the fight ----------
// a number on a spring (S.s[key]): what everything of it that has weight moves on. z: how much of the swing is damped
function spring(S, key, to, K, dt, z = 0.62) {
  const o = S.s[key] || (S.s[key] = { x: to, v: 0 }),
    n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n,
    c = 2 * z * Math.sqrt(K);
  for (let i = 0; i < n; i++) {
    o.v += ((to - o.x) * K - o.v * c) * h;
    o.x += o.v * h;
  }
  return o.x;
}
// Its feet, held where they come down on the street: it's drawn smaller than its rig (figK), about its body, so the
// fight's own feet (e.legs), planted at the rig's size, slid under it as it went. Two at a time, crosswise, quicker as
// it goes faster
const LEG_G = [0, 1, 1, 0],
  REACH = 44;
function plantFeet(S, e, yaw, P, k, dt, vx, vy) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    sp = Math.hypot(vx, vy),
    dur = clamp(0.21 - sp * 0.0007, 0.1, 0.21),
    lead = dur * 0.5 + 0.09,
    F = S.feet || (S.feet = REST.map(() => ({ t: 1, x: NaN, y: NaN }))),
    busy = [false, false];
  F.forEach((L, i) => {
    if (L.t < 1) busy[LEG_G[i]] = true;
  });
  // where each would be put down now, and how far it is from there; the pair that's furthest out goes first (or one pair,
  // stepping again and again, left the other dragging out behind it)
  const far = [0, 0],
    to = F.map((L, i) => {
      const rx = P[0] + (REST[i][0] * c - REST[i][1] * s) * k,
        ry = P[1] + (REST[i][0] * s + REST[i][1] * c) * k,
        g = [rx + vx * lead, ry + vy * lead];
      if (!(Math.hypot(L.x - rx, L.y - ry) < 190 * k)) {
        // (first seen, or moved a long way at once)
        L.x = rx;
        L.y = ry;
        L.t = 1;
      }
      far[LEG_G[i]] = Math.max(far[LEG_G[i]], Math.hypot(L.x - g[0], L.y - g[1]));
      return g;
    }),
    next = busy[0] || busy[1] ? -1 : far[0] >= far[1] ? 0 : 1;
  F.forEach((L, i) => {
    const [gx, gy] = to[i];
    if (L.t < 1) {
      L.t = Math.min(1, L.t + dt / dur);
      const u = sm(L.t);
      L.x = lerp(L.sx, gx, u);
      L.y = lerp(L.sy, gy, u);
    } else if (LEG_G[i] === next && far[next] > REACH * k && Math.hypot(L.x - gx, L.y - gy) > REACH * 0.3 * k) {
      L.t = 0;
      L.sx = L.x;
      L.sy = L.y;
    }
  });
  return F.map(L => (L.t < 1 ? Math.sin(L.t * Math.PI) : 0));
}
function poseLive(e) {
  const now = GS.time,
    // (not drawn a while, off the screen: begun afresh from what it's doing now)
    S =
      e.p3 && e.p3.s && Math.abs(now - e.p3.t) < 0.4
        ? e.p3
        : (e.p3 = { s: {}, arm: [{ t: 1 }, { t: 1 }], vx: 0, vy: 0, af: 0, t: now, g: 0, st: e.st }),
    dt = clamp(now - S.t, 0, 0.05),
    k = figK(e) * (e.sc || 1);
  S.t = now;
  const st = e.st,
    dying = e.dying !== undefined,
    air = st === 'leap' && !dying,
    lt = air ? clamp(1 - Math.max(0, e.stT) / (e.ldur || 0.8), 0, 1) : 0,
    act = st === 'act' ? e.act : null,
    wind = dying ? 0 : clamp(e.wind || 0, 0, 1),
    claw = dying ? 0 : clamp(e.claw || 0, 0, 1),
    first = (e.atk || 0) % 2 ? 1 : -1, // (which blade leads the strike: by turns)
    free = !(e.stunT > 0) && !(e.recT > 0.25);
  if (S.act === 'volley' && act !== 'volley') S.spit = now;
  if (S.st === 'leap' && !air) S.land = now;
  S.act = act;
  S.st = st;
  const spat = now - (S.spit ?? -9) < 0.34,
    vx = e.vx || 0,
    vy = e.vy || 0,
    sp = Math.hypot(vx, vy),
    crawl = !dying && free && st === 'move' && !(wind > 0) && !(claw > 0) && sp > 12;
  // galloping (its charge): a bound's phase, by the ground it covers
  if (st === 'charge') S.g += (sp * dt) / (150 * k);
  const gal = spring(S, 'gal', st === 'charge' && !dying ? 1 : 0, 120, dt, 1),
    ga = S.g * Math.PI * 2;
  // where its body wants to be: its height, nose up or down, tipped to a side, ahead over its feet (fw) or back, its
  // turn off its way, its head up or down (hp) and round (hy); and how hard it goes there
  let z = STAND,
    pitch = 0,
    roll = 0,
    fw = 0,
    yo = 0,
    hp = Math.sin(now * 0.9) * 0.05,
    hy = Math.sin(now * 0.7) * 0.1 * (crawl ? 0.3 : 1),
    swell = 1 + Math.sin(now * 2.2) * 0.014,
    cock = 0,
    K = 95;
  const F = S.lift || [0, 0, 0, 0];
  if (e.stunT > 0) {
    // reeling: it can hardly keep up on its feet
    z = 15 + 3 * Math.sin(now * 3.1);
    pitch = -0.2 + 0.07 * Math.sin(now * 2.3);
    roll = 0.24 * Math.sin(now * 1.9 + 0.8);
    yo = 0.2 * Math.sin(now * 1.9); // (swaying right round over its feet: from above, that's what shows)
    fw = -8 + 9 * Math.sin(now * 2.6 + 1.2);
    hp = -0.4;
    hy = 0.5 * Math.sin(now * 2.7);
    K = 50;
  } else if (st === 'crouch') {
    // gathered to spring: down on its haunches, its weight back, its hindquarters working
    const q = sm(1 - e.stT / 0.7);
    z = 13;
    pitch = -0.17;
    fw = -34 * q;
    yo = Math.sin(now * 21) * 0.055 * q;
    hp = 0.18;
    cock = 1;
    K = 130;
  } else if (st === 'rear') {
    // reared up at you, pawing, before it comes
    z = 42;
    pitch = 0.46;
    fw = -18;
    hp = 0.2 + 0.1 * Math.sin(now * 19);
    hy = 0.12 * Math.sin(now * 9);
    cock = 0.8;
  } else if (st === 'roar') {
    z = 45;
    pitch = 0.42;
    roll = 0.03 * Math.sin(now * 43);
    hp = 0.5;
    hy = 0.24 * Math.sin(now * 14);
    swell = 1.05;
    cock = 1;
  } else if (act === 'volley') {
    // it swells and draws its head back, and heaves
    const u = sm(1 - e.stT / 0.4);
    z = 30 + 8 * u;
    pitch = 0.26 * u;
    fw = -36 * u;
    yo = 0.07 * Math.sin(now * 17) * u; // (gagging)
    hp = 0.55 * u;
    hy = 0.2 * Math.sin(now * 17) * u;
    swell = 1 + 0.12 * u;
    K = 140;
  } else if (spat) {
    z = 23;
    pitch = -0.17;
    fw = 42;
    hp = -0.4;
    hy = 0;
    swell = 0.96;
    K = 460;
  } else if (act === 'hosewind' || act === 'hose') {
    // braced low under its tail as it comes up over, shaken by what goes through it, turning with the sweep
    z = 21 + (act === 'hose' ? Math.sin(now * 51) * 1.3 : 0);
    pitch = -0.19;
    fw = -10;
    hp = 0.05;
    if (act === 'hose' && Number.isFinite(e.hoseNow)) yo = clamp(angDiff(e.a, e.hoseNow), -0.9, 0.9) * 0.4;
    K = 160;
  } else if (act === 'lay') {
    // straining, its hindquarters down on the street
    z = 23;
    pitch = 0.27 + 0.05 * Math.sin(now * 15);
    fw = 8 - 10 * Math.max(0, Math.sin(now * 7.5)); // (bearing down, again and again, its back end working from side to side)
    yo = 0.1 * Math.sin(now * 7.5);
    hp = 0.1 * Math.sin(now * 15);
    hy = -0.16 * Math.sin(now * 7.5);
    swell = 1.02 + 0.05 * Math.sin(now * 7.5);
  } else if (claw > 0) {
    // down and through behind its blades
    z = 24;
    pitch = -0.17;
    fw = 34;
    yo = -first * 0.2;
    hp = -0.1;
    K = 420;
  } else if (wind > 0) {
    z = 30 + 9 * wind;
    pitch = 0.27 * wind;
    fw = -24 * wind;
    yo = first * 0.16 * wind;
    hp = 0.1 * wind;
    cock = 0.5 * wind;
    K = 130;
  } else if (e.recT > 0.25) {
    // spent: leant on its blades, heaving for breath
    z = 22 + 3 * Math.sin(now * 6);
    pitch = -0.12;
    hp = -0.28 + 0.1 * Math.sin(now * 6);
    swell = 1.01 + 0.03 * Math.sin(now * 6);
    K = 70;
  } else if (crawl) {
    // hauling itself along: it sinks as a pair of feet lifts, its back winds from side to side after them, and the
    // shoulder of the blade that's reaching comes up
    const up = (F[0] + F[1] + F[2] + F[3]) / 2,
      aL = S.arm[0].lift || 0,
      aR = S.arm[1].lift || 0;
    z = STAND - 5 * up + 3;
    yo = 0.1 * (F[0] - F[1]) + 0.05 * (aL - aR);
    roll = 0.13 * (aR - aL) + 0.05 * (F[1] - F[0]);
    pitch = 0.035 * Math.sin(now * 3.7) - 0.03;
    hp = 0.05 - 0.08 * up;
    hy += -yo * 0.8;
    K = 130;
  }
  if (gal > 0.01) {
    z = lerp(z, 28 + 12 * Math.sin(ga + 1.1), gal);
    pitch = lerp(pitch, 0.19 * Math.sin(ga), gal);
    hp = lerp(hp, -0.13 * Math.sin(ga), gal);
    fw = lerp(fw, 10, gal);
    K = lerp(K, 420, gal);
  }
  if (e.ph === 2 && !dying) hp += Math.sin(now * 3.1) * 0.08;
  // weight: it leans into its speed and its turns, and a hit rocks it
  const c = Math.cos(e.a),
    s = Math.sin(e.a),
    fwd = vx * c + vy * s,
    fwd0 = S.vx * c + S.vy * s;
  S.af += ((dt ? (fwd - fwd0) / dt : 0) - S.af) * Math.min(1, dt * 6);
  S.vx = vx;
  S.vy = vy;
  pitch += clamp(-S.af * 0.00035, -0.14, 0.14);
  roll += clamp(-(e.av || 0) * sp * 0.0009, -0.16, 0.16);
  const rx = e.rcx || 0,
    ry = e.rcy || 0,
    rf = rx * c + ry * s,
    rs = -rx * s + ry * c;
  pitch += rf * -0.03;
  roll += rs * 0.03;
  const dd = dying ? e.dying : 0;
  if (dying) {
    // shot out from under itself: up on its hind legs with a shriek, over, down on its side with all its weight, and
    // still, but for a twitch
    const dir = e.dieDir || 1,
      tw = dd > 0.9 && dd < 3 ? Math.max(0, Math.sin(dd * 23) * Math.sin(dd * 2.9)) * (3 - dd) * 0.5 : 0;
    z = dd < 0.32 ? 47 : 9 + tw * 2;
    pitch = dd < 0.32 ? 0.5 : -0.08;
    roll = dd < 0.32 ? -dir * 0.12 : dir * 0.42;
    fw = dd < 0.32 ? -20 : 6;
    yo = dd < 0.32 ? 0 : dir * 0.16;
    hp = dd < 0.32 ? 0.55 : -0.42 + tw * 0.4;
    hy = dd < 0.32 ? 0.3 * Math.sin(dd * 40) : dir * 0.45;
    swell = 1 - 0.05 * sm((dd - 0.6) / 2);
    K = dd < 0.32 ? 160 : 260;
  }
  if (air) {
    // off its hind legs, nose up; over the top; down on you nose first
    S.s.z = { x: STAND + (e.z || 0), v: 0 };
    pitch = 0.5 * Math.cos(lt * Math.PI) - 0.08;
    fw = 0;
    hp = -0.2 + 0.4 * lt;
    K = 260;
  } else if (S.land === now && S.s.z) {
    S.s.z.v = -420; // (it lands hard: down into its legs, and up)
    S.s.pitch.v = -3;
  }
  const bz = spring(S, 'z', air ? S.s.z.x : z, K, dt, dying ? 0.5 : 0.55),
    bp = spring(S, 'pitch', pitch, K, dt),
    bro = spring(S, 'roll', roll, K, dt),
    bf = spring(S, 'fw', fw, K, dt),
    by = spring(S, 'yo', yo, K, dt),
    bh = spring(S, 'hp', hp, K * 1.2, dt),
    bhy = spring(S, 'hy', hy, 70, dt),
    br = spring(S, 'br', swell, 200, dt),
    ck = spring(S, 'cock', cock, 60, dt),
    zv = clamp(S.s.z.v, -300, 300);
  S.s.z.x = Math.max(8, S.s.z.x);
  const yaw = e.a + (e.tw || 0) * 0.5 + by,
    R = rot(yaw, bp, bro),
    P = [e.x + rx * 1.4 + c * bf * k, e.y + ry * 1.4 + s * bf * k, Math.max(8, bz)],
    Y = rot(yaw, 0),
    // a place on the street in the rig's own size (it's drawn smaller, about its body), and one ahead of and beside it
    rig = (x, y, h) => [P[0] + (x - P[0]) / k, P[1] + (y - P[1]) / k, h],
    at = (f, o, h) => add([P[0], P[1], h], add(mul(Y[0], f), mul(Y[1], o)));
  // its tail swings after its turns, and against its back's winding (queenTail reads it: what you see is what you hit)
  e.tlag = spring(S, 'tl', dying ? 0 : clamp(-(e.av || 0) * 0.35 - by * 1.6, -0.42, 0.42), 40, dt, 0.45);
  // the legs: down where each foot is on the street, lifted as it steps; bounding, the front pair and then the back
  // pair; trailing off the ground in a leap, then reaching for it; under it as it dies, two folded, two thrown out
  const gz = air || dying ? null : plantFeet(S, e, e.a, [e.x, e.y], k, dt, vx, vy);
  if (gz) S.lift = gz;
  if (air) S.feet = null;
  const legs = HIPS.map((h, i) => {
    const hip = xf(R, P, h),
      side = h[1] < 0 ? -1 : 1,
      rest = at(REST[i][0], REST[i][1], 0);
    let foot = rest;
    if (air) {
      const back = xf(R, P, [h[0] - 44, side * 74, -42]),
        fore = xf(R, P, [REST[i][0] * 0.95, REST[i][1] * 0.92, -44]);
      foot = mix3(mix3(rest, back, sm(lt / 0.22)), fore, sm((lt - 0.4) / 0.35));
      foot = mix3(foot, rest, sm((lt - 0.8) / 0.2));
      S.aired = foot;
    } else if (S.feet) {
      const L = S.feet[i];
      foot = rig(L.x, L.y, gz ? gz[i] * 30 : 0);
      if (gal > 0.01) {
        const a = ga + (i < 2 ? 0 : 2.6) + side * 0.25;
        foot = mix3(foot, at(REST[i][0] + 46 * Math.cos(a), REST[i][1] * 0.86, Math.max(0, Math.sin(a)) * 34), gal);
      }
    }
    if (dying) {
      const fold = (i + ((e.dieDir || 1) > 0 ? 0 : 1)) % 2 === 0,
        tw =
          dd > 0.8 && dd < 2.8 ? Math.sin(dd * 31 + i * 2) * Math.max(0, Math.sin(dd * 3.3 + i)) * (2.8 - dd) * 5 : 0,
        to = fold ? at(h[0] * 1.15, side * 66, 9) : at(REST[i][0] * 1.2, REST[i][1] * 1.16, 0);
      foot = mix3(foot, to, sm((dd - 0.34 - i * 0.05) / (fold ? 0.9 : 0.35)));
      foot[0] += tw * (fold ? 1 : 0.4);
      foot[2] = Math.max(0, foot[2] + (fold ? Math.abs(tw) : 0));
    }
    const pole = dying ? nrm(add(mul(Y[1], side * 0.5), [0, 0, 1])) : nrm(add(mul(R[1], side * 0.7), [0, 0, 1])), // (dead, on its side: the knees still up, not into the street)
      [knee, f2] = ik(hip, foot, 58, 62, pole);
    return [hip, knee, f2];
  });
  // the blades: it hauls itself along on them, one and then the other, dug into the street and dragged past; drawn up and
  // back, and brought down one after the other; braced on; pawing the air; thrown wide as it roars; out before it in a
  // leap. Each a place for the hand and a way for the blade to point, in its own frame, on springs
  const arms = [0, 1].map(i => {
    const sd = i ? 1 : -1,
      A = S.arm[i],
      B = S.arm[1 - i],
      sh = xf(R, P, [40, sd * 52, 6]);
    let h,
      b,
      Kh = 170,
      dig = false;
    A.lift = 0;
    if (dying) {
      const up = dd < 0.32;
      h = up
        ? [70, sd * 96, 92 + 14 * Math.sin(dd * 50 + i)]
        : i === (e.dieDir > 0 ? 1 : 0)
          ? [112, sd * 74, 6]
          : [58, sd * 104, 8];
      b = up ? [0.3, 0.6 * sd, 0.8] : i ? [0.75, 0.55 * sd, -0.02] : [0.3, 0.9 * sd, -0.02];
      Kh = up ? 200 : 140;
    } else if (e.stunT > 0) {
      h = [90 + 8 * Math.sin(now * 2.1 + i), sd * 74, 17];
      b = [0.85, 0.4 * sd, -0.22];
      Kh = 60;
    } else if (air) {
      h = lt < 0.55 ? [128, sd * 42, P[2] + 16] : [134, sd * 60, P[2] - 26];
      b = lt < 0.55 ? [0.95, 0.1 * sd, 0.2] : [0.62, 0, -0.78];
      Kh = 300;
    } else if (claw > 0) {
      const u = sm(clamp(claw * 1.7 - (sd === first ? 0 : 0.7), 0, 1));
      h = [lerp(84, 146, u), sd * lerp(72, 16, u), lerp(100, 40, u)];
      b = [0.72, -0.4 * sd * u, lerp(0.5, -0.75, u)];
      Kh = 1100;
    } else if (wind > 0) {
      h = [84 - 16 * wind, sd * (64 + 20 * wind), 46 + 62 * wind];
      b = [0.55, 0.3 * sd, 0.1 + 0.75 * wind];
      Kh = 220;
    } else if (st === 'rear') {
      const a = now * 12 + (i ? Math.PI : 0);
      h = [92 + 16 * Math.cos(a), sd * 66, 84 + 24 * Math.sin(a)];
      b = [0.7, 0.15 * sd, 0.1 + 0.6 * Math.sin(a)];
      Kh = 420;
    } else if (st === 'roar') {
      h = [70, sd * 106, 92 + 3 * Math.sin(now * 37 + i)];
      b = [0.35, 0.75 * sd, 0.6];
    } else if (gal > 0.3) {
      const a = ga + 0.5 + sd * 0.25;
      h = [112 + 40 * Math.cos(a), sd * 58, 40 + 24 * Math.sin(a)];
      b = [0.72, 0.05 * sd, -0.6 + 0.35 * Math.sin(a)];
      Kh = 700;
    } else if (crawl) {
      // (its point's place on the street held while it's dug in)
      const loc = [(A.x - P[0]) * Y[0][0] + (A.y - P[1]) * Y[0][1], (A.x - P[0]) * Y[1][0] + (A.y - P[1]) * Y[1][1]],
        hx = Number.isFinite(A.x) ? loc[0] / k : sd > 0 ? 100 : 170,
        hy2 = Number.isFinite(A.x) ? loc[1] / k : sd * 66,
        far = 158 + Math.min(26, (sp / k) * 0.1),
        dur = clamp(0.3 - sp * 0.0009, 0.16, 0.3);
      if (A.t >= 1 && (hx < 96 || hx > 205 || Math.abs(hy2 - sd * 66) > 46) && !(B.t < 0.75)) {
        A.t = 0;
        A.f = clamp(hx, 40, 210);
        A.o = clamp(hy2, -130, 130);
      }
      let tx = hx,
        ty = hy2,
        tz = -5;
      if (A.t < 1) {
        A.t = Math.min(1, A.t + dt / dur);
        const u = sm(A.t);
        tx = lerp(A.f, far, u);
        ty = lerp(A.o, sd * 66, u);
        A.lift = Math.sin(A.t * Math.PI);
        tz = A.lift * 44 - 5;
        dig = A.t >= 1;
      }
      if (A.t < 1 || dig || !Number.isFinite(A.x)) {
        const w = at(tx * k, ty * k, 0);
        A.x = w[0];
        A.y = w[1];
      }
      b = [lerp(-0.1, 0.72, clamp((tx - 92) / 100, 0, 1)) + 0.3 * A.lift, 0.04 * sd, -0.85 + 0.45 * A.lift];
      const bn = nrm(b);
      h = [tx - bn[0] * 54, ty - bn[1] * 54, tz - bn[2] * 54];
      Kh = 2600;
    } else if (act || spat || st === 'crouch' || e.recT > 0.25) {
      // braced on them, points in the street
      h = [act === 'lay' ? 112 : 100 - (st === 'crouch' ? 8 : 0), sd * (st === 'crouch' ? 80 : 74), 45];
      b = [0.35, 0.18 * sd, -0.92];
      Kh = 260;
    } else {
      // stood: held before it, feeling the air
      h = [104, sd * 64, 42 + 7 * Math.sin(now * 1.7 + i * 2.1)];
      b = [0.8, 0.2 * sd, -0.25 + 0.25 * Math.sin(now * 1.3 + i * 1.7)];
    }
    if (!crawl) A.x = NaN;
    const q = [0, 1, 2].map(j => spring(S, 'h' + i + j, h[j], Kh, dt, 0.72)),
      bd = nrm([0, 1, 2].map(j => spring(S, 'b' + i + j, b[j], Math.min(Kh, 900), dt, 0.8))),
      hand = at(q[0], q[1], Math.max(3, q[2])),
      dir = add(add(mul(Y[0], bd[0]), mul(Y[1], bd[1])), [0, 0, bd[2]]),
      pole = nrm(add(mul(R[1], sd * 0.8), [0, 0, 0.9])),
      [elbow, h2] = ik(sh, hand, 60, 60, pole);
    return [sh, elbow, h2, add(h2, mul(dir, 54))];
  });
  const tail = tailJoints(e, R, P, {
    up: dying ? 0 : e.hoseR || 0,
    limp: dying ? dd > 0.55 : e.tailLimp > 0,
    cock: ck,
    whip: clamp(-zv * 0.14, -34, 46),
  });
  const tw = (dying ? 0 : angDiff(yaw, e.face || e.a) * 0.45) + bhy,
    HR = rot(yaw + clamp(tw, -0.8, 0.8), bp + bh, bro * 0.6),
    headP = xf(R, P, [70, Math.sin(tw) * 10, 10 + bh * 12]);
  headP[2] = Math.max(12, headP[2]);
  return {
    bodyR: R.map(v => mul(v, 1 / br)),
    bodyP: P,
    headR: HR,
    headP,
    neck: [xf(R, P, [30, 0, 6]), xf(HR, headP, [-14, 0, -2])],
    legs,
    arms,
    tail,
    hole: [0, 0, 0, 0],
    eye: [P[0], P[1] + 40, 760],
    top: Math.max(130, P[2] + 112 + 14 * (e.hoseR || 0)),
  };
}

// ---------- its entrance: climbing out of the street ----------
// the body's way out, relative to the hole: forward of its middle (u), height (z), nose up (pitch)
const CU = track([
    [0, -34],
    [1.0, -32],
    [1.7, -20],
    [2.5, 0],
    [3.3, 34],
    [4.0, 56],
    [4.7, 60],
    [6, 62],
  ]),
  CZ = track([
    [0, -150],
    [0.9, -128],
    [1.7, -72],
    [2.5, -26],
    [3.3, 8],
    [4.0, 27],
    [4.7, 30],
    [6, 30],
  ]),
  CP = track([
    [0, 1.05],
    [1.0, 1.0],
    [1.7, 0.82],
    [2.5, 0.5],
    [3.3, 0.16],
    [4.0, 0.02],
    [4.45, 0.0],
    [4.75, 0.2],
    [5.2, 0.24],
    [5.7, 0.04],
    [6.5, 0.0],
  ]),
  CR = track([
    [0, 0],
    [1.9, 0.08],
    [2.5, -0.1],
    [3.1, 0.07],
    [3.7, -0.04],
    [4.3, 0],
  ]),
  CHP = track([
    [0, 0.1],
    [1.4, 0.35],
    [2.2, 0.15],
    [3.3, -0.05],
    [4.4, 0.0],
    [4.8, 0.5],
    [5.3, 0.55],
    [5.8, 0.08],
  ]),
  CHY = track([
    [0, 0],
    [1.8, -0.25],
    [2.6, 0.2],
    [3.4, -0.1],
    [4.2, 0.0],
    [6.0, 0.15],
  ]);
const C_LEGS = [
  { grip: 2.05, stand: 3.55 },
  { grip: 2.3, stand: 3.75 },
  { grip: 2.85, stand: 3.95 },
  { grip: 3.1, stand: 4.15 },
];
const C_ARMS = [{ slam: 1.0 }, { slam: 1.22 }];
export const CLIP_END = 6; // standing, roared, settled
export const HOLE_R = 66;
// a climb out of a hole at (hx, hy), facing yaw: clip.pose(t) and clip.events(t0, t1, fx)
export function clipAbom(hx, hy, yaw) {
  const f = [Math.cos(yaw), Math.sin(yaw), 0],
    s = [-Math.sin(yaw), Math.cos(yaw), 0],
    hist = [],
    fired = new Set(),
    ground = (u, v, z = 0) => [hx + f[0] * u + s[0] * v, hy + f[1] * u + s[1] * v, z],
    rootAt = t => [rot(yaw, CP(t), CR(t)), ground(CU(t), 0, CZ(t))],
    arc = (a, b, k, lift) => {
      const p = mix3(a, b, sm(k));
      p[2] += Math.sin(Math.PI * Math.min(1, k)) * lift;
      return p;
    };
  const C = { hx, hy, yaw, last: null };
  C.pose = t => {
    const [R, P] = rootAt(t),
      tb = xf(R, P, [-80, 0, 2]),
      lh = hist[hist.length - 1];
    if (!lh || len(sub(tb, lh)) > 1.5) hist.push(tb);
    const legs = HIPS.map((h, i) => {
      const L = C_LEGS[i],
        hip = xf(R, P, h),
        hang = xf(R, P, [REST[i][0] * 0.55, REST[i][1] * 0.4, -46]),
        hg = xf(...rootAt(L.grip), h),
        dx = hg[0] - hx + f[0] * 20,
        dy = hg[1] - hy + f[1] * 20,
        dl = Math.hypot(dx, dy) || 1,
        rim = [hx + (dx / dl) * (HOLE_R + 24), hy + (dy / dl) * (HOLE_R + 24), 0],
        [RF, PF] = rootAt(Math.max(t, L.stand + 0.45)),
        g = xf(RF, PF, [REST[i][0], REST[i][1], 0]),
        stance = [g[0], g[1], 0];
      let foot;
      if (t < L.grip) foot = hang;
      else if (t < L.grip + 0.45)
        foot = arc(xf(...rootAt(L.grip), [REST[i][0] * 0.55, REST[i][1] * 0.4, -46]), rim, (t - L.grip) / 0.45, 40);
      else if (t < L.stand) foot = rim;
      else foot = arc(rim, stance, (t - L.stand) / 0.45, 26);
      const pole = nrm(add(mul(R[1], (h[1] < 0 ? -1 : 1) * 0.7), [0, 0, 1])),
        [knee, f2] = ik(hip, foot, 58, 62, pole);
      return [hip, knee, f2];
    });
    const arms = C_ARMS.map((Ar, i) => {
      const side = i ? 1 : -1,
        sh = xf(R, P, [40, side * 52, 6]),
        under = xf(R, P, [92, side * 34, -10]),
        stab = ground(HOLE_R + 62, side * 58, 0),
        ready = xf(R, P, [104, side * 66, 30]),
        rdy = sm((t - 3.7) / 0.6);
      let hand, bdir;
      if (t < Ar.slam - 0.5) {
        hand = under;
        bdir = nrm(add(R[0], [0, 0, 0.6]));
      } else if (t < Ar.slam) {
        const k = (t - (Ar.slam - 0.5)) / 0.5;
        hand = arc(xf(...rootAt(Ar.slam - 0.5), [92, side * 34, -10]), add(stab, [0, 0, 6]), k, 70);
        bdir = nrm(mix3([0, 0, 1], add(mul(f, 0.35), [0, 0, -1]), sm(k)));
      } else {
        hand = mix3(add(stab, [0, 0, 6]), ready, rdy);
        bdir = nrm(mix3(add(mul(f, 0.35), [0, 0, -1]), add(add(R[0], mul(R[1], side * 0.25)), [0, 0, 0.35]), rdy));
      }
      const pole = nrm(add(mul(R[1], side * 0.8), [0, 0, 0.9])),
        [elbow, h2] = ik(sh, hand, 60, 60, pole);
      return [sh, elbow, h2, add(h2, mul(bdir, 54))];
    });
    // the tail comes out last, along the way the body came up
    const tail = [];
    {
      let idx = hist.length - 1,
        cur = hist[idx] || tb;
      tail.push(cur);
      const back = mul(R[0], -1);
      for (let k = 1; k < 6; k++) {
        let need = 24;
        while (need > 0 && idx > 0) {
          const nx = hist[idx - 1],
            sl = len(sub(nx, cur));
          if (sl >= need) {
            cur = add(cur, mul(nrm(sub(nx, cur)), need));
            need = 0;
          } else {
            need -= sl;
            cur = nx;
            idx--;
          }
        }
        if (need > 0) cur = add(cur, mul(nrm(add(back, [0, 0, -1.4])), need));
        tail.push(add(cur, mul(s, Math.sin(t * 1.6 - k * 0.7) * k * 2.2 * sm((t - 3.5) / 1))));
      }
    }
    const HR = rot(yaw + CHY(t), CP(t) + CHP(t), CR(t)),
      headP = xf(R, P, [70, 0, 10]),
      br = 1 + Math.sin(t * 2.2) * 0.012;
    C.last = { legs, P, R };
    return {
      bodyR: R.map(v => mul(v, 1 / br)),
      bodyP: P,
      headR: HR,
      headP,
      neck: [xf(R, P, [30, 0, 6]), xf(HR, headP, [-14, 0, -2])],
      legs,
      arms,
      tail,
      hole: [hx, hy, HOLE_R * sm(t / 0.75), 150],
      eye: [P[0], P[1] + 40, 760],
      top: 130,
    };
  };
  // what happens along the way: the street splitting, the blades going in, each grip, it hauling out, the roar
  C.events = (t0, t1, pose, fx) => {
    const once = (key, at, fn) => {
      if (at > t0 && at <= t1 && !fired.has(key)) {
        fired.add(key);
        fn();
      }
    };
    for (let k = 0; k < 6; k++) once('crack' + k, 0.05 + k * 0.1, () => fx.crack(k / 5));
    once('burst', 0.65, () => fx.burst());
    C_ARMS.forEach((Ar, i) => once('slam' + i, Ar.slam, () => fx.stab(pose.arms[i][3])));
    C_LEGS.forEach((L, i) => {
      once('grip' + i, L.grip + 0.45, () => fx.grip(pose.legs[i][2]));
      once('step' + i, L.stand + 0.45, () => fx.step(pose.legs[i][2]));
    });
    once('haul', 2.5, () => fx.haul());
    once('roar', 4.75, () => fx.roar());
  };
  return C;
}

// ---------- drawing ----------
let P3 = null,
  bad = false,
  pend = null;
// Its shader is big, and some machines' drivers take many seconds over it, holding the whole browser still if the game
// waits on it. So it is built in the background from the moment the game loads (init, and when the setting is turned
// on), and only asked about once the driver says it's done: till then the Abomination is drawn from its pictures.
export function warm() {
  if (P3 || bad || pend || !gl || opt.b3d === false) return;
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
          vs = sh(gl.VERTEX_SHADER, FS_VS),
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
  console.warn('The First Dead: the 3D bosses could not be built here, so the pictures stand in', err);
}
// whether it's built: without the driver's word that it's done (KHR_parallel_shader_compile), this is where it waits
function ready() {
  if (P3) return true;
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
      fail(gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(p));
      return false;
    }
  P3 = { body: progFinish(body.p), shadow: progFinish(shadow.p) };
  return true;
}
// Once built, each of the two draws once, unseen (one pixel, nothing written), into the kind of target it's for: some
// drivers only finish turning a shader into the GPU's own code when it is first used, and this is when they do it,
// on the menu, not as the Abomination climbs out. The scene pass and the moon's shadow pass call it every frame.
let primed = 0;
export function primeBoss3D(shadow) {
  const bit = shadow ? 2 : 1;
  if (primed & bit || !gl || opt.b3d === false || bad || !ready()) return;
  primed |= bit;
  flush();
  const prog = shadow ? P3.shadow : P3.body;
  gl.useProgram(prog.p);
  gl.uniform1f(prog.u.uFade, 0);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, 1, 1);
  gl.bindVertexArray(emptyVAO);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.SCISSOR_TEST);
  gl.useProgram(GS.curProg.p);
}
// whether the 3D Abomination draws now (Settings: 3D models; this machine could build it; it's built)
export const boss3dOn = () => opt.b3d !== false && !bad && !!gl && ready();
// the part of the street its pose S covers as it's drawn (mode 0: seen from uEye), or its shadow does (1: the moon's, 2: the
// lamp's at lx, ly, lh up): [x0, y0, x1, y1]
function boundsOf(S, mode, lx, ly, lh) {
  const B = [Infinity, Infinity, -Infinity, -Infinity],
    E = S.eye,
    at = (p, r) => {
      for (const z of [Math.max(0, p[2] - r), Math.max(0, p[2] + r)]) {
        let x = p[0],
          y = p[1],
          m = r;
        if (mode === 1) {
          x += SUNV[0] * z;
          y += SUNV[1] * z;
        } else {
          const [ex, ey, ez] = mode ? [lx, ly, lh] : E,
            k = ez / Math.max(ez * 0.04, ez - z);
          x = ex + (x - ex) * k;
          y = ey + (y - ey) * k;
          m = r * k;
        }
        B[0] = Math.min(B[0], x - m);
        B[1] = Math.min(B[1], y - m);
        B[2] = Math.max(B[2], x + m);
        B[3] = Math.max(B[3], y + m);
      }
    };
  at(S.bodyP, 76);
  at(S.headP, 40);
  for (const p of S.neck) at(p, 22);
  for (const l of S.legs) for (const p of l) at(p, 14);
  for (const l of S.arms) for (const p of l) at(p, 16);
  for (const p of S.tail) at(p, 30);
  return B;
}
// draws the Abomination in 3D into whichever pass is running (the scene, the moon's shadows, a lamp's); false if it
// can't, so the picture draws instead
export function drawBoss3D(e) {
  if (!boss3dOn()) return false;
  if (e.p3F !== GS.time || !e.pose3) {
    e.p3F = GS.time;
    if (!e.clip3d) e.pose3 = poseLive(e);
  }
  const S = e.pose3;
  if (!S) return true;
  flush();
  const vp = gl.getParameter(gl.VIEWPORT),
    W = vp[2],
    H = vp[3],
    mode = GS.SHMODE === 3 || GS.SHMODE === 4 ? 2 : GS.SHMODE ? 1 : 0,
    prog = mode ? P3.shadow : P3.body,
    u = prog.u,
    [lx, ly, lh] = lampNow(),
    fade = e.dying !== undefined ? clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1) : 1;
  // drawn at its size against the world (core/scale.js): the camera closed in round it by as much as it is smaller
  const k = figK(e),
    ccx = S.bodyP[0],
    ccy = S.bodyP[1],
    camX = ccx - (ccx - GS.camX) / k,
    camY = ccy - (ccy - GS.camY) / k,
    vW = viewW / k,
    vH = viewH / k;
  gl.useProgram(prog.p);
  gl.uniform4f(u.uCam, camX, camY, vW, vH);
  gl.uniform2f(u.uRes, W, H);
  gl.uniform1i(u.uMode, mode);
  gl.uniform2f(u.uSun, SUNV[0], SUNV[1]);
  gl.uniform3f(u.uLamp, lx, ly, lh);
  gl.uniform1f(u.uShA, mode ? GS.SHS * (mode === 2 ? 0.8 : 1) : 1);
  gl.uniform4f(u.uHole, S.hole[0], S.hole[1], S.hole[2], S.hole[3]);
  gl.uniform3f(u.uEye, S.eye[0], S.eye[1], S.eye[2]);
  gl.uniform1f(u.uT, GS.time);
  gl.uniform1f(u.uFlash, e.flash > 0 && e.dying === undefined ? 0.12 * Math.min(1, e.flash / 0.05) : 0); // a hint of a hit: under steady fire it's on nearly all the time
  gl.uniform1f(u.uFade, fade);
  gl.uniform1f(u.uRage, e.dying !== undefined ? 0.2 : e.ph === 2 ? 1.6 : 1);
  gl.uniformMatrix3fv(u.uBodyR, false, S.bodyR.flat());
  gl.uniform3fv(u.uBodyP, S.bodyP);
  gl.uniformMatrix3fv(u.uHeadR, false, S.headR.flat());
  gl.uniform3fv(u.uHeadP, S.headP);
  gl.uniform3fv(u.uNeck, S.neck.flat());
  gl.uniform3fv(u.uLeg, S.legs.flat(2));
  gl.uniform3fv(u.uArm, S.arms.flat(2));
  gl.uniform3fv(u.uTail, S.tail.flat());
  gl.uniform3f(u.uBound, 0, 0, S.top);
  // only the screen round it (and round its shadow)
  const r = mode ? 380 : 270,
    B = boundsOf(S, mode, lx, ly, lh),
    sx = v => ((v - camX) / vW) * W,
    sy = v => (1 - (v - camY) / vH) * H,
    x0 = Math.max(0, Math.floor(sx(Math.max(ccx - r, B[0])))),
    x1 = Math.min(W, Math.ceil(sx(Math.min(ccx + r, B[2])))),
    y0 = Math.max(0, Math.floor(sy(Math.min(ccy + r, B[3])))),
    y1 = Math.min(H, Math.ceil(sy(Math.max(ccy - r, B[1]))));
  if (x1 > x0 && y1 > y0) {
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.bindVertexArray(emptyVAO);
    if (!mode) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }
  gl.useProgram(GS.curProg.p);
  return true;
}
