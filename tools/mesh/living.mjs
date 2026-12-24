/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The living: you, and your people. humanoid.mjs gives the skeleton (the same as the dead's, so the same poses and the
// same clothes fit) and this gives the body on it: a fed, whole man's face, loose combat trousers tucked into laced
// boots, a shirt with its sleeves rolled, and what someone who has lasted out here wears over them.
// It's made in pieces (PIECES), each a closed shape on a grid of its own, as fine as it needs, so that where a boot meets
// its sole or a strap its pouch the edge is clean; far off, all of them together on one coarse grid (humanoid.mjs).
// Each: what it is (REGION), which of the 14 bones it rides (GLSL, at p), its shape, how fine its grid is.
// In the skeleton's own space: x forward, y to his right, z up. lq(p): the same on a trunk of the ordinary build

const SHAPES = `
vec3 lq(vec3 p){ return vec3(p.x/TD,p.y/TW,p.z-ZU); }
vec3 ay(vec3 q){ return vec3(q.x,abs(q.y),q.z); }
float bump(float x, float c, float w){ float t=(x-c)/w; return exp(-t*t); }
// ---------- his body ----------
float ltorso(vec3 p){ vec3 q=ay(lq(p));
  float c=sdEll(q,vec3(-0.3,0.0,40.0),vec3(3.7,5.5,5.6)); // the ribs
  c=smin(c,sdCap(q,vec3(-0.6,0.0,44.6),vec3(-0.6,6.3,44.1),2.0,1.9),1.6); // the yoke of the shoulders
  c=smin(c,sdSph(q,vec3(-0.45,7.1,43.7),2.35),1.2);
  c=smin(c,sdCap(q,vec3(-0.9,1.2,47.4),vec3(-0.8,4.6,44.8),1.0,1.3),1.2); // from the neck down to them
  c=smin(c,sdEll(q,vec3(-0.2,0.0,34.4),vec3(3.35,4.75,4.6)),1.8); // the waist
  c=smin(c,sdEll(q,vec3(-0.2,0.0,30.6),vec3(3.5,5.2,3.0)),1.4);
  return c+folds(p,1.0)*0.7; }
float lneck(vec3 p){ return smin(sdCap(p,NB+vec3(-0.6,0.0,-2.6),HC+vec3(-0.7,0.0,-2.2),2.05,1.8),sdCap(ay(p),NB+vec3(0.9,0.7,-2.0),HC+vec3(-0.9,1.7,-1.6),0.55,0.6),0.7); }
// a sleeve rolled above the elbow, the forearm out of it: thick below the elbow, drawn in to the wrist
float lupper(vec3 q){ float u=sdCap(q,SHO+vec3(0.0,0.1,-0.4),ELB,2.25,1.8); u=smin(u,sdEll(q,mix(SHO,ELB,0.42)+vec3(0.35,0.0,0.0),vec3(1.75,1.7,2.9)),0.8);
  return u+folds(q,1.0)*0.8+0.1*sin(dot(q-ELB,normalize(SHO-ELB))*2.6+q.x*1.1)*bump(length(q-ELB),2.0,2.6); }
float lfore(vec3 q){ vec3 d=normalize(FIN-ELB), W=ELB+d*length(FIN-ELB)*0.57; float f=sdCap(q,ELB,W,1.6,1.02);
  f=smin(f,sdEll(q,mix(ELB,W,0.27)+vec3(0.15,0.1,0.0),vec3(1.65,1.6,2.7)),0.9); return smax(f,dot(q-W,d)-1.7,0.5); }
float larm(vec3 p, out float u, out float f){ vec3 q=ay(p); u=lupper(q); f=lfore(q); return smin(u,f,0.6); }
float lbody(vec3 p){ float u,f; return smin(smin(ltorso(p),larm(p,u,f),1.4),lneck(p),0.8); }
// the turned-up cuff of a rolled sleeve, two turns of cloth
float lcuff(vec3 p){ vec3 q=ay(p), d=normalize(FIN-ELB); float s=dot(q-ELB,d), r=length(q-ELB-d*s);
  float w=0.07*sin(atan(q.x-ELB.x,q.z-ELB.z)*5.0+s*2.0); return smax(r-2.02-w-0.1*bump(s,1.0,0.35)-0.1*bump(s,2.1,0.35),abs(s-1.6)-1.05,0.35); }
// ---------- his trousers: loose, pockets on the thighs, bagged at the knee and gathered over the boot ----------
float llegs(vec3 p){ vec3 a=ay(p); vec3 q=ay(lq(p));
  float hp=sdEll(q,vec3(-0.3,0.0,29.9),vec3(3.75,5.6,3.6)); hp=smin(hp,sdEll(q,vec3(-1.6,2.5,28.3),vec3(2.6,2.7,3.0)),1.0); hp=smin(hp,sdCap(q,vec3(-0.2,0.0,31.5),vec3(-0.2,0.0,32.2),3.2,3.2),1.0);
  vec3 K=KNEE+vec3(0.15,0.0,0.0);
  float t=sdCap(a,HIP+vec3(-0.1,0.25,0.0),K,3.35,2.45);
  vec3 B=mix(KNEE,ANK,0.62);
  float s=sdCap(a,K,B,2.4,2.2); s=smin(s,sdEll(a,mix(KNEE,ANK,0.3)+vec3(-0.7,0.0,0.0),vec3(1.9,1.95,3.4)),0.8); // the calf
  s=smin(s,sdEll(a,B+vec3(-0.05,0.0,0.15),vec3(2.5,2.45,1.55)),0.6); // bloused over the top of the boot
  s=smax(s,B.z-1.35-a.z,0.7);
  float an=atan(a.x-KNEE.x,a.y-KNEE.y);
  float cr=0.16*sin(a.z*2.5+sin(an*2.0)*1.4)*bump(a.z,KNEE.z-0.3,2.6)*smoothstep(1.0,-1.6,a.x-KNEE.x)+0.13*sin(an*7.0+a.z*0.8)*bump(a.z,B.z-0.7,1.2)+0.12*sin(a.z*1.7-a.x*0.9+an)*bump(a.z,HIP.z-3.0,3.0);
  vec3 m=vec3(p.x,-p.y,p.z); float pk=sdBox(m,vec3(-0.2,HIP.y+3.05,21.2),vec3(1.75,0.42,2.1),0.35); // a cargo pocket (the holster's on the other thigh)
  float d=smin(smin(hp,t,1.5),s,1.0)+cr+folds(p,1.0)*0.8;
  d=smin(d,pk,0.28); return min(d,sdBox(m,vec3(-0.2,HIP.y+3.42,23.1),vec3(1.8,0.3,0.6),0.25)); }
// ---------- his boots, in the foot's own frame (x along it from the ankle, y across, + away from the other foot, z up) ----------
vec3 bq(vec3 p){ vec3 a=ay(p); return vec3(a.x-ANK.x,a.y-ANK.y,a.z); }
// the footprint: round at the heel, in at the arch, widest across the ball, the toes turned in a little
float bfp(vec2 f){ float d=length(f-vec2(-1.05,0.0))-1.32; d=smin(d,sdCap(vec3(f,0.0),vec3(-0.8,0.0,0.0),vec3(3.0,0.12,0.0),1.12,1.3),0.7);
  d=smin(d,length(f-vec2(3.55,0.1))-1.72,0.9); return smin(d,length((f-vec2(4.95,-0.18))*vec2(1.0,0.97))-1.36,0.9); }
float bspring(float x){ return 0.28*smoothstep(3.6,6.4,x); }
float bsole(vec3 p){ vec3 f=bq(p); float e=bfp(f.xy), z=f.z-bspring(f.x);
  float lug=0.13*smoothstep(0.1,0.22,abs(fract(f.x*0.82)-0.5))*smoothstep(0.42,0.3,z); // the tread's lugs, seen at the edge
  float s=smax(e-0.02-0.12+lug,abs(z-0.42)-0.42,0.1); // the sole, a rim standing proud of the upper
  s=smax(s,-(sdBox(f,vec3(1.35,0.0,0.0),vec3(0.85,3.0,0.2),0.08)),0.08); // the step in front of the heel
  return s; }
float bup(vec3 f){ float e=bfp(f.xy); f.z-=bspring(f.x)*0.8;
  float d=sdEll(f,vec3(4.15,-0.05,1.1),vec3(2.15,1.72,1.62)); // the toe box
  d=smin(d,sdCap(f,vec3(3.1,0.0,1.55),vec3(0.55,0.0,3.35),1.35,1.35),0.9); // the instep
  d=smin(d,sdCap(f,vec3(-0.95,0.0,1.3),vec3(-0.35,0.0,4.4),1.42,1.5),0.8); // the heel
  d=smin(d,sdCap(f,vec3(-0.15,0.0,4.0),vec3(0.12,0.0,8.0),1.55,1.75),0.8); // the shaft
  d=smin(d,smax(e+0.2,f.z-1.5,0.5),0.7); // down to the sole all round
  d=smax(d,mix(e+0.12,-1.0,smoothstep(2.0,3.2,f.z)),0.25); return smax(d,0.55-f.z,0.12); }
float bupper(vec3 p){ vec3 f=bq(p); float d=bup(f);
  d-=0.07*smoothstep(0.05,-0.05,f.x+0.55+0.25*(f.z-2.5))*step(f.z,3.4); // the heel's counter
  return d+0.05*sin(f.x*3.2+f.z*2.0)*bump(f.x,2.9,0.8)*smoothstep(1.6,2.4,f.z); } // creased where it bends
float btoe(vec3 p){ vec3 f=bq(p); return smax(bup(f)-0.1,4.2+0.09*f.y*f.y-f.x,0.1); } // the toe cap
float bwelt(vec3 p){ vec3 f=bq(p); return smax(bfp(f.xy)-0.05,abs(f.z-bspring(f.x)-0.92)-0.1,0.06); }
float blace(vec3 p){ vec3 f=bq(p); float up=bup(f), d=1e3; // crossed laces, eyelet to eyelet
  for(int i=0;i<6;i++){ float t=float(i); vec3 c=i<3?vec3(3.15-t*0.72,0.0,2.86+t*0.5):vec3(1.55-(t-2.0)*0.03,0.0,3.9+(t-2.0)*0.72);
    vec3 n=i<3?vec3(-0.82,0.0,0.57):vec3(0.0,0.0,1.0); vec3 o=f-c; float h=dot(o,n);
    d=min(d,max(abs(h-0.32*f.y)-0.1,abs(f.y)-0.72)); d=min(d,max(abs(h+0.32*f.y)-0.1,abs(f.y)-0.72)); }
  return smax(max(d,max(0.6-f.x,2.2-f.z)),abs(up-0.06)-0.12,0.06); }
// ---------- his head: a face at rest ----------
vec3 fh(vec3 p){ return (vec3(p.x,abs(p.y),p.z)-HC)/HS; }
float eyeC(vec3 q){ return sdSph(q,vec3(2.12,1.02,0.52),0.66); }
float lhead(vec3 p){ vec3 q=fh(p);
  float d=sdEll(q,vec3(-0.45,0.0,1.0),vec3(3.1,2.5,3.05)); // the skull
  d=smin(d,sdEll(q,vec3(1.0,0.0,-0.7),vec3(1.75,1.72,2.5)),0.8); // the face
  d=smin(d,sdCap(q,vec3(-0.1,1.5,-1.5),vec3(1.9,0.4,-2.75),0.72,0.62),0.7); // the jaw, to the chin
  d=smin(d,sdEll(q,vec3(1.75,1.28,-0.25),vec3(0.75,0.6,0.65)),0.6); // the cheekbones
  d=smin(d,sdCap(q,vec3(2.42,0.3,1.2),vec3(2.0,1.5,1.25),0.4,0.36),0.45); // the brow
  d=smax(d,-sdEll(q,vec3(2.95,1.0,0.5),vec3(0.62,0.62,0.46)),0.35); // the sockets
  float lid=max(sdSph(q,vec3(2.12,1.02,0.52),0.74),-sdEll(q,vec3(2.8,1.02,0.46),vec3(0.6,0.5,0.155))); d=smin(d,lid,0.1);
  d=smin(d,sdCap(q,vec3(2.55,0.0,1.0),vec3(3.2,0.0,-0.3),0.26,0.36),0.3); d=smin(d,sdSph(q,vec3(2.85,0.32,-0.42),0.26),0.16); // the nose
  d=smin(d,sdEll(q,vec3(2.3,0.0,-1.55),vec3(0.62,0.95,0.7)),0.4); // about the mouth
  d=smax(d,-sdEll(q,vec3(2.98,0.0,-1.5),vec3(0.35,0.82,0.07)),0.1); // the lips' line, shut
  float e=smax(sdEll(q,vec3(-0.35,2.55,0.25),vec3(0.8,0.34,1.1)),-sdEll(q,vec3(-0.15,2.95,0.35),vec3(0.42,0.3,0.68)),0.12); d=smin(d,e,0.2); // the ears
  return d*HS; }
float lhair(vec3 p){ vec3 q=fh(p); float h=sdEll(q,vec3(-0.5,0.0,1.05),vec3(3.2,2.6,3.12)); // cropped, over the back of it
  h=smax(h,-(q.z-0.35+1.5*smoothstep(-0.9,-2.2,q.x)-1.7*smoothstep(0.6,1.7,q.x)*-1.0),0.2); h=smax(h,-(0.9-q.x+(q.z-1.6)*0.55),0.2);
  return h*HS; }
float leyes(vec3 p){ return eyeC(fh(p))*HS; }
float liris(vec3 p){ vec3 q=fh(p); return sdEll(q,vec3(2.62,0.98,0.5),vec3(0.2,0.24,0.24))*HS; }
float lbrows(vec3 p){ vec3 q=fh(p); return (sdCap(q,vec3(2.72,0.42,1.2),vec3(2.3,1.55,1.25),0.17,0.1))*HS; }
float llips(vec3 p){ vec3 q=fh(p); return smax(min(sdEll(q,vec3(2.62,0.0,-1.32),vec3(0.34,0.72,0.17)),sdEll(q,vec3(2.58,0.0,-1.68),vec3(0.36,0.62,0.2))),-sdEll(q,vec3(2.98,0.0,-1.5),vec3(0.35,0.82,0.05)),0.05)*HS; }
// ---------- what he wears over it ----------
// a plate carrier: a shell off the body, front and back, its sides, its straps over the shoulders
float lvest(vec3 p){ vec3 q=ay(lq(p)); float s=ltorso(p), b=s-0.8;
  b=smax(b,max(33.6-q.z,q.z-43.4),0.45); b=smax(b,q.y-5.35-0.5*smoothstep(39.0,35.0,q.z),0.5); b=smax(b,-sdCap(q,vec3(1.5,0.0,47.4),vec3(1.2,0.0,43.6),2.7,2.2),0.6);
  b=smax(b,-sdCap(q,vec3(-6.0,6.4,43.2),vec3(6.0,6.4,42.4),2.0,2.0),0.5); // cut away at the arms
  float st=smax(s-0.62,max(abs(q.y-3.7)-0.95,41.0-q.z),0.25);
  return min(b,st); }
float lpl(vec3 p){ vec3 q=lq(p); float f=sdBox(q,vec3(3.95-0.035*q.y*q.y,0.0,39.7),vec3(0.45,3.1,3.0),0.45); return smax(f,abs(q.y)-3.6+0.5*smoothstep(41.0,43.2,q.z)*1.6,0.3); } // the plate in its front
float lpouchX(float y){ return 4.75-0.045*y*y; }
float lmags(vec3 p){ vec3 q=lq(p); float d=1e3; for(int i=-1;i<=1;i++){ float y=float(i)*2.6; d=min(d,sdBox(q,vec3(lpouchX(y),y,35.9),vec3(0.55,0.8,1.45),0.3)); } // three pouches...
  return min(d,sdBox(q,vec3(4.5,1.7,40.7),vec3(0.35,1.15,0.95),0.25)); } // (and one for papers, higher up)
float lmagT(vec3 p){ vec3 q=lq(p); float d=1e3; for(int i=-1;i<=1;i++){ float y=float(i)*2.6; d=min(d,sdBox(q,vec3(lpouchX(y),y,37.2),vec3(0.32,0.62,0.95),0.14)); } return d; } // the magazines stand out of
float lpull(vec3 p){ vec3 q=lq(p); float d=1e3; for(int i=-1;i<=1;i++){ float y=float(i)*2.6; d=min(d,sdBox(q,vec3(lpouchX(y)+0.02,y,36.9),vec3(0.9,0.2,0.75),0.06)); } return d; } // a strap over each
float lradio(vec3 p){ vec3 q=lq(p); return min(sdBox(q,vec3(3.95,-3.5,41.2),vec3(0.42,0.5,1.3),0.2),sdCap(q,vec3(3.8,-3.85,42.6),vec3(2.9,-4.3,46.2),0.2,0.16)); }
float lscarf(vec3 p){ vec3 q=lq(p); float an=atan(q.y,q.x-0.1); vec2 c=vec2(length(vec2((q.x-0.1)*0.95,q.y)),q.z+0.3*q.x);
  float w=0.35*sin(an*2.0+0.6), d=length((c-vec2(2.95,45.9+w*0.5))*vec2(0.95,1.0))-1.2; // two turns of it, one lying over the other
  d=smin(d,length((c-vec2(2.6,47.4-w))*vec2(0.95,1.0))-0.95,0.3);
  float hang=sdEll(q,vec3(3.55,0.7,44.2),vec3(0.75,1.9,2.2)); d=smin(d,smax(hang,43.0-q.z-0.4*abs(q.y-0.7),0.3),0.6); // its end tucked in front
  return d+0.13*sin(c.y*3.4+an*2.0+sin(an*3.0)*1.3)*smoothstep(-1.0,0.4,d+0.6)+0.07*sin(an*9.0+c.y*1.7); }
float lhipE(vec3 q, float k){ return sdEll(vec3(q.x,q.y,0.0),vec3(-0.25,0.0,0.0),vec3(3.85+k,5.6+k,1.0)); }
float lbelt(vec3 p){ vec3 q=lq(p); return smax(lhipE(q,0.35),abs(q.z-31.2)-0.72,0.15); }
float lpouch(vec3 p){ vec3 q=lq(p); float d=sdBox(q,vec3(-0.4,-6.0,30.3),vec3(1.05,0.5,1.35),0.35); d=min(d,sdBox(q,vec3(-0.4,-6.15,31.55),vec3(1.12,0.55,0.35),0.28)); // on the belt: one on his left, its flap,
  vec3 a=ay(q); d=min(d,sdBox(a,vec3(-4.0+0.1*a.y,2.1,30.4),vec3(0.5,1.05,1.05),0.32)); // two behind,
  return min(d,sdBox(q,vec3(2.55,-4.35,30.7),vec3(0.55,0.6,0.95),0.28)); } // a small one in front
float lbuckle(vec3 p){ vec3 q=lq(p); return sdBox(q,vec3(3.95,0.0,31.2),vec3(0.2,0.75,0.5),0.12); }
// the holster on his right thigh: a shell that follows the pistol, on a leg plate, hung from the belt
vec3 hqq(vec3 p){ return vec3(p.x,p.y,p.z-ZU); }
float lholst(vec3 p){ vec3 q=hqq(p); float w=mix(0.75,1.2,smoothstep(19.0,25.0,q.z)); float d=sdBox(vec3((q.x-0.35)/w,q.y,q.z),vec3(0.0,7.8,22.3),vec3(0.95,0.46,3.0),0.3)*0.75;
  return min(d,sdBox(q,vec3(0.2,7.1-0.05*(q.x-0.2)*(q.x-0.2),23.0),vec3(1.45,0.18,2.0),0.25)); }
float lthS(vec3 p){ vec3 q=hqq(p), a=HIP-vec3(0.0,0.0,ZU), b=KNEE-vec3(0.0,0.0,ZU); float t=clamp((a.z-q.z)/(a.z-b.z),0.0,1.0); vec3 c=mix(a+vec3(-0.1,0.25,0.0),b,t);
  float r=length(q.xy-c.xy)-mix(3.35,2.45,t); float d=max(abs(r-0.12)-0.2,min(abs(q.z-24.0),abs(q.z-21.6))-0.42); // its two straps round the thigh
  return min(d,sdBox(q,vec3(0.2,6.75,27.6),vec3(0.55,0.14,3.2),0.12)); } // and up to the belt
// pads on his knees and elbows: a shell that lies on the cloth, a hard cap on it, a strap behind
float lkpad(vec3 p){ vec3 a=ay(p), c=KNEE+vec3(0.15,0.0,0.0); float t=clamp((a.z-KNEE.z)/(HIP.z-KNEE.z),0.0,1.0); float r=length((a-vec3(mix(c.xy,HIP.xy,t),a.z)))-mix(2.45,3.3,t);
  float d=smax(r-0.42,abs(a.z-KNEE.z-0.15)-2.35,0.4); return smax(d,length(vec2(a.y-KNEE.y,(a.z-KNEE.z-0.15)*0.8))-2.05+smoothstep(1.4,0.2,a.x-KNEE.x)*3.0,0.35); }
float lkcap(vec3 p){ vec3 a=ay(p); return smax(sdEll(a,KNEE+vec3(1.55,0.0,0.15),vec3(1.85,1.65,1.95)),KNEE.x+2.0-a.x,0.2); }
float lkstr(vec3 p){ vec3 a=ay(p); float r=length(a.xy-KNEE.xy-vec2(0.1,0.0)); return max(a.x-KNEE.x-1.5,max(abs(r-2.56-0.09*max(0.0,a.z-KNEE.z))-0.17,min(abs(a.z-KNEE.z-1.35),abs(a.z-KNEE.z+1.2))-0.3)); }
float lepad(vec3 p){ vec3 q=ay(p); float s=lupper(q); return smax(min(s,lfore(q)-0.3)-0.28,sdEll(q,ELB+vec3(-1.5,0.5,0.0),vec3(1.7,1.6,2.0)),0.3); }
// a pack, no deeper than the guns strapped to it need (AWAY in fig3d.js): its lid, its side pockets, the straps round it
float lpack(vec3 p){ vec3 q=lq(p), a=ay(q); float w=3.55+0.35*smoothstep(43.0,36.0,q.z);
  float b=sdBox(vec3(q.x,q.y*3.9/w,q.z),vec3(-6.15,0.0,38.4),vec3(1.65,2.6,4.1),1.3); b+=0.1*sin(q.z*1.3+sin(q.y*0.8)*1.2)*smoothstep(-7.0,-8.5,q.x);
  return smin(b,sdBox(a,vec3(-5.7,4.35,36.4),vec3(0.95,0.45,1.75),0.65),0.25); }
float llid(vec3 p){ vec3 q=lq(p); float d=sdBox(q,vec3(-6.1,0.0,43.5-0.03*q.y*q.y+0.12*(q.x+6.0)),vec3(2.0,3.0,0.45),0.85); return d+0.06*sin(q.y*2.1+q.x); }
float lppkt(vec3 p){ vec3 a=ay(lq(p)); return min(sdBox(a,vec3(-5.7,5.05,37.9),vec3(1.0,0.35,0.35),0.3),sdBox(lq(p),vec3(-8.75,0.0,40.9),vec3(0.1,1.9,0.8),0.3)); } // the pockets' flaps
float lroll(vec3 p){ vec3 q=lq(p); float r=length(q.xz-vec2(-5.9,46.0)), an=atan(q.z-46.0,q.x+5.9); float d=smax(r-1.5-0.09*sin(q.y*2.3+sin(an*2.0)),abs(q.y)-4.6,0.35);
  return d+0.16*smoothstep(4.0,4.7,abs(q.y))*smoothstep(0.3,0.9,abs(fract(r*1.6-an/6.2832)-0.5)*2.0)*step(r,1.45); } // the turns of it seen at its ends
float lstrap(vec3 p){ vec3 q=lq(p); float y=abs(abs(q.y)-2.45)-0.32; float r=length(q.xz-vec2(-5.9,46.0));
  float a=max(abs(r-1.62)-0.14,y); // round the bedroll
  float b=max(abs(sdBox(q,vec3(-6.15,0.0,38.9),vec3(1.65,9.0,4.6),1.3)+0.02)-0.11,max(y,q.z-43.4)); return min(a,b); }
float lshstr(vec3 p){ vec3 q=ay(lq(p)); return smax(ltorso(p)-1.05,max(abs(q.y-5.3+0.12*max(0.0,q.x))-0.62,max(38.5-q.z,q.x-3.6)),0.25); } // its straps over his shoulders
float lmed(vec3 p){ vec3 q=lq(p); return sdBox(q,vec3(-8.75,0.0,37.0),vec3(0.55,1.55,1.5),0.35); }
`;
// where a leg's piece rides: its shin, below the knee; its thigh above
const LEG = '(p.z>KNEE.z?(p.y>0.0?8:11):(p.y>0.0?9:12))',
  FOOT = '(p.z>3.2?(p.y>0.0?9:12):(p.y>0.0?10:13))',
  TRUNK = '(p.z-ZU<36.0?1:2)';
// (name, region, bone, shape, grid; box: where, or all of him)
const PIECES = [
  { fn: 'lbody', res: 0.42 }, // (its regions and bones: BODY_AT)
  { fn: 'llegs', res: 0.4 },
  { fn: 'lcuff', reg: 6, part: '(p.y>0.0?5:7)', res: 0.3, at: 'elbow' },
  { fn: 'lhead', reg: 0, part: '3', res: 0.2, at: 'head' },
  { fn: 'lhair', reg: 62, part: '3', res: 0.3, at: 'head' },
  { fn: 'leyes', reg: 12, part: '3', res: 0.14, at: 'eyes' },
  { fn: 'liris', reg: 60, part: '3', res: 0.07, at: 'eyes' },
  { fn: 'lbrows', reg: 62, part: '3', res: 0.11, at: 'eyes' },
  { fn: 'llips', reg: 61, part: '3', res: 0.11, at: 'mouth' },
  { fn: 'bsole', reg: 28, part: FOOT, res: 0.2, at: 'feet' },
  { fn: 'bwelt', reg: 43, part: FOOT, res: 0.17, at: 'feet' },
  { fn: 'bupper', reg: 11, part: FOOT, res: 0.24, at: 'feet' },
  { fn: 'btoe', reg: 43, part: FOOT, res: 0.2, at: 'feet' },
  { fn: 'blace', reg: 42, part: FOOT, res: 0.12, at: 'feet' },
  { fn: 'lvest', reg: 14, part: TRUNK, res: 0.36, at: 'trunk' },
  { fn: 'lpl', reg: 14, part: '2', res: 0.34, at: 'trunk' },
  { fn: 'lmags', reg: 46, part: TRUNK, res: 0.26, at: 'chest' },
  { fn: 'lmagT', reg: 49, part: '1', res: 0.24, at: 'chest' },
  { fn: 'lpull', reg: 14, part: '1', res: 0.2, at: 'chest' },
  { fn: 'lradio', reg: 49, part: '2', res: 0.2, at: 'radio' },
  { fn: 'lscarf', reg: 47, part: '2', res: 0.26, at: 'neck' },
  { fn: 'lbelt', reg: 63, part: '0', res: 0.3, at: 'belt' },
  { fn: 'lpouch', reg: 46, part: '0', res: 0.27, at: 'belt' },
  { fn: 'lbuckle', reg: 49, part: '0', res: 0.2, at: 'belt' },
  { fn: 'lholst', reg: 49, part: '8', res: 0.26, at: 'holster' },
  { fn: 'lthS', reg: 63, part: '8', res: 0.17, at: 'holster' },
  { fn: 'lkpad', reg: 49, part: LEG, res: 0.24, at: 'knees' },
  { fn: 'lkcap', reg: 49, part: LEG, res: 0.24, at: 'knees' },
  { fn: 'lkstr', reg: 63, part: LEG, res: 0.17, at: 'knees' },
  { fn: 'lepad', reg: 49, part: '(p.y>0.0?5:7)', res: 0.24, at: 'elbow' },
  { fn: 'lpack', reg: 24, part: '2', res: 0.36, at: 'pack' },
  { fn: 'llid', reg: 24, part: '2', res: 0.34, at: 'pack' },
  { fn: 'lppkt', reg: 24, part: '2', res: 0.26, at: 'pack' },
  { fn: 'lroll', reg: 50, part: '2', res: 0.28, at: 'pack' },
  { fn: 'lstrap', reg: 63, part: '2', res: 0.17, at: 'pack' },
  { fn: 'lshstr', reg: 63, part: '2', res: 0.3, at: 'trunk' },
  { fn: 'lmed', reg: 51, part: '2', res: 0.26, at: 'pack' },
];
const BODY_AT = `
void bodyAt(vec3 p){ best=1e9; float u,f; larm(p,u,f); vec3 q=ay(p); bool r=p.y>0.0; vec3 W=ELB+normalize(FIN-ELB)*length(FIN-ELB)*0.57;
  float z=p.z-ZU, t=ltorso(p); near(t,z>37.6?2:z>32.0?1:0,z>37.6?3:4,z>37.6?(z-37.0)/9.0:(z-31.0)/6.0); near(lneck(p)-0.1,z>45.6?3:2,2,0.5);
  near(u,r?4:6,6,along(q,SHO,ELB)); near(f,r?5:7,7,along(q,ELB,W)); }
void legsAt(vec3 p){ best=1e9; vec3 q=ay(p); bool r=p.y>0.0; float z=p.z; gU=0.5;
  if(z>HIP.z-0.6-(q.y-1.0)*0.25){ gPart=0; gReg=5; } else if(z>KNEE.z){ gPart=r?8:11; gReg=9; } else { gPart=r?9:12; gReg=10; } }
`;
const only = i => {
  const Q = PIECES[i];
  return `float model(vec3 p){ return ${Q.fn}(p); }
void attrs(vec3 p){ ${i === 0 ? 'bodyAt(p);' : i === 1 ? 'legsAt(p);' : `gPart=${Q.part}; gReg=${Q.reg}; gU=0.5;`} }`;
};

// the hero's shape on the skeleton J (humanoid.mjs), body: the GLSL the people share (its knobs and joints)
export function living(body, J, Z, [lo, hi]) {
  const LIB = body + SHAPES + BODY_AT,
    U = i => PIECES.slice(i).reduceRight((a, q) => (a ? `min(${q.fn}(p),${a})` : `${q.fn}(p)`), ''),
    // all of him, for the far-off model and for what lies under what
    ALL = `
float whole(vec3 p){ return ${U(0)}; }`,
    far = PIECES.map(
      (q, i) => `e=${q.fn}(p); if(e<d-0.02){ d=e; k=${i}; }` // the nearest piece
    ).join(' '),
    pick = PIECES.map((q, i) => (i < 2 ? '' : `else if(k==${i}){ gPart=${q.part}; gReg=${q.reg}; gU=0.5; }`)).join(' '),
    zz = z => z + Z,
    K = J.shinR,
    A = J.footR,
    E = J.farmR,
    H = [J.head[0] + 0.3, 0, J.head[2] + 4.8],
    both = (x0, x1, y, z0, z1) => [
      [x0, -y, z0],
      [x1, y, z1],
    ],
    AT = {
      head: both(H[0] - 4.2, H[0] + 4.4, 3.6, H[2] - 4.4, H[2] + 4.9),
      eyes: both(H[0] + 1.2, H[0] + 3.4, 2.1, H[2] - 0.6, H[2] + 1.9),
      mouth: both(H[0] + 1.8, H[0] + 3.4, 1.2, H[2] - 2.3, H[2] - 0.8),
      feet: both(-3.2, 7.6, A[1] + 2.6, -0.6, 10.2),
      trunk: both(-7, 7, 9.6, zz(32.5), zz(49)),
      chest: both(1.8, 7.4, 5.2, zz(33.2), zz(43.4)),
      radio: both(2, 6.4, 5.6, zz(38.8), zz(48.4)),
      neck: both(-5.4, 6, 5.4, zz(41), zz(50)),
      belt: both(-6.4, 6, 8, zz(27.4), zz(33.2)),
      holster: [
        [-4.6, 0, zz(17.4)],
        [4.6, 9, zz(31.6)],
      ],
      knees: both(-3.6, 4.6, K[1] + 3.6, K[2] - 3.4, K[2] + 3.6),
      elbow: both(E[0] - 3.8, E[0] + 3.4, E[1] + 5.2, E[2] - 5.4, E[2] + 3.4),
      pack: both(-11, -2.4, 7, zz(31.4), zz(49)),
    },
    kz = K[2],
    ss = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  return {
    GLSL:
      LIB +
      `
float model(vec3 p){ return ${U(0)}; }
void attrs(vec3 p){ float d=1e9, e; int k=0; ${far} if(k==0) bodyAt(p); else if(k==1) legsAt(p); ${pick} }`,
    FINE: {
      ERR: 0.034, // how far off its shape a corner may be left out
      ALL: LIB + ALL + '\nfloat model(vec3 p){ return whole(p); }',
      PARTS: PIECES.map((q, i) => ({
        GLSL: LIB + only(i),
        BOUNDS: AT[q.at] || [lo, hi],
        RES: q.res,
      })),
    },
    // how his legs' skin goes with their bones (of the 22: fk22.mjs): each joint bent over a stretch of it, not at a
    // line, trousers, pads and boots alike, so nothing parts from what's under it
    SKIN(p, b) {
      if (b < 14) return null;
      const t = b < 18 ? 14 : 18,
        z = p[2],
        x = p[0] - A[0];
      if (z > kz + 3.4) return null;
      if (z > kz - 3.4) return [t + 1, t, ss(kz + 3.4, kz - 3.4, z)];
      if (z > 7) return [t + 1, t + 1, 1];
      if (x > 2.2 && z < 4) return [t + 3, t + 2, ss(2.3, 4.7, x)];
      return [t + 2, t + 1, ss(5.4, 2.2, z - Math.max(0, x - 0.4))];
    },
  };
}
