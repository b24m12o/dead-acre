/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the National Guard left at Mill River (src/game/guardpost.js): a heavy machine gun on the pin of its stand (the
// gun about the pin it turns on, its barrel to +x), the stand; a length of sandbag wall, one tile along x; a ridge tent,
// its door to +y; a stack of ammunition crates; a can of belted rounds with its lid up; a land mine, dug in; and the
// sign that says so, on a picket. In the street's own units, 20 to a metre, z up. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

const MUD = `
vec3 mud(vec3 c, vec3 p, float up){ float f=fbm(p.xz*0.5+p.y*0.4); c*=0.82+0.34*f; return mix(c,hx(0x8f8065),0.6*smoothstep(up,0.0,p.z)*(0.4+0.9*fbm(p.xy*0.13+2.0))); }
`;
const HMG = of(
  HEAD +
    `
float body(vec3 p){ float d=sdBox(p,vec3(-3.6,0.0,2.4),vec3(8.4,1.5,1.9),0.25); d=min(d,sdBox(p,vec3(-2.6,0.0,4.7),vec3(6.2,1.6,0.6),0.25)); /* the receiver, its cover on top */
  d=min(d,sdBox(p,vec3(-12.4,0.0,2.3),vec3(0.7,1.7,2.0),0.2)); d=min(d,sdBox(p,vec3(2.0,2.1,3.2),vec3(1.5,1.0,0.8),0.2)); d=min(d,sdBox(p,vec3(0.4,0.0,0.0),vec3(1.8,1.2,1.0),0.2)); /* the back plate, the feed, the cradle */
  d=min(d,sdCap(p,vec3(-4.0,-1.4,3.0),vec3(-4.0,-3.0,3.0),0.35,0.45)); d=min(d,sdBox(p,vec3(-8.2,0.0,5.9),vec3(0.35,1.0,1.0),0.1)); return d; }
float jacket(vec3 p){ float d=cylZ(p.zyx,vec2(2.4,0.0),1.25,4.6,13.6,0.2); vec3 q=vec3(p.x-9.0,p.y,p.z-2.4); float a=atan(q.y,q.z); float hole=length(vec2((fract(p.x/2.6)-0.5)*2.6,(fract(a*0.955)-0.5)*1.25))-0.46; return max(d,-max(hole,abs(p.x-9.0)-3.8)); }
float barrel(vec3 p){ float d=cylZ(p.zyx,vec2(2.4,0.0),0.72,4.0,30.0,0.15); d=min(d,cylZ(p.zyx,vec2(2.4,0.0),1.0,28.4,30.6,0.2)); d=min(d,sdBox(p,vec3(13.4,0.0,4.2),vec3(0.3,0.25,1.0),0.1)); return d; }
float grips(vec3 p){ vec3 q=vec3(p.x+15.0,abs(p.y)-2.3,p.z-2.2); float d=max(length(q.xy)-0.62,abs(q.z)-2.3); d=min(d,sdCap(vec3(p.x,abs(p.y),p.z),vec3(-13.0,0.6,4.3),vec3(-15.0,2.3,4.5),0.4,0.4)); return min(d,sdCap(vec3(p.x,abs(p.y),p.z),vec3(-13.0,0.6,0.3),vec3(-15.0,2.3,0.0),0.4,0.4)); }
float can(vec3 p){ return sdBox(p,vec3(1.6,6.4,-0.6),vec3(4.2,2.0,2.6),0.3); }
float belt(vec3 p){ float d=1e3; for(int i=0;i<5;i++){ float t=float(i)/4.0; vec3 c=vec3(2.0,mix(5.6,2.6,t),mix(2.2,3.4,t)+0.9*sin(t*3.1)); d=min(d,sdCap(p,c-vec3(2.2,0.0,0.0),c+vec3(2.4,0.0,0.0),0.42,0.2)); } return d; }
float lamp(vec3 p){ float d=cylZ(p.zyx,vec2(3.0,-4.0),1.9,1.0,5.4,0.3); d=max(d,-cylZ(p.zyx,vec2(3.0,-4.0),1.5,5.0,6.0,0.05)); d=min(d,cylZ(p.zyx,vec2(3.0,-4.0),1.1,-0.6,1.4,0.3)); return min(d,sdCap(p,vec3(2.4,-1.2,3.0),vec3(2.4,-2.6,3.0),0.5,0.5)); } /* a searchlight, clamped to its left side */
float model(vec3 p){ return min(lamp(p),min(min(min(body(p),jacket(p)),min(barrel(p),grips(p))),min(can(p),belt(p)))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xz*0.9+p.y); gCol=mix(hx(0x565b60),hx(0x3b3f43),f); gCol=mix(gCol,hx(0x9ba0a4),0.5*smoothstep(0.6,0.75,fbm(p.xy*0.7+p.z+3.0)));
  if(barrel(p)<=m+0.03) gCol=hx(0x26282a)*(0.8+0.5*f); if(grips(p)<=m+0.03&&abs(p.z-2.2)<2.2&&p.x<-14.2) gCol=hx(0x4a3324)*(0.8+0.4*f);
  if(can(p)<=m+0.03) gCol=mix(hx(0x4f5a38),hx(0x3c462b),f)*(p.z>1.6?0.6:1.0); if(belt(p)<=m+0.03) gCol=p.x>3.4?hx(0xa0603a):hx(0xb88a3c);
  if(lamp(p)<=m+0.03) gCol=p.x>4.8&&length(p.yz-vec2(-4.0,3.0))<1.55?hx(0xfff4d6):hx(0x4a5236)*(0.8+0.4*f); }
`,
  [-16.5, -6.4, -4],
  [31.5, 9, 7.5],
  0.34
);
const STAND = of(
  HEAD +
    MUD +
    `
float model(vec3 p){ float d=cylZ(p,vec2(0.0),1.3,9.0,23.0,0.2); d=min(d,cylZ(p,vec2(0.0),2.4,13.0,16.4,0.3)); d=min(d,sdBox(p,vec3(0.0,0.0,22.6),vec3(1.6,1.9,1.1),0.2));
  for(int i=0;i<3;i++){ float a=float(i)*2.0944+3.1416; vec3 e=vec3(cos(a)*15.0,sin(a)*15.0,0.8); d=min(d,sdCap(p,vec3(cos(a)*1.6,sin(a)*1.6,14.6),e,1.05,0.8)); d=min(d,sdBox(p,e,vec3(1.9,1.9,0.8),0.3)); d=min(d,sdCap(p,vec3(0.0,0.0,9.4),e*0.55+vec3(0.0,0.0,6.4),0.5,0.5)); }
  return max(d,-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=mud(mix(hx(0x7a8258),hx(0x5d6544),fbm(p.xz*0.4+p.y*0.4)),p,7.0); if(p.z>16.6) gCol=hx(0x3a3d3f); }
`,
  [-18, -16, -0.4],
  [13, 16, 24],
  0.55
);
// four courses: two bags thick below, one above; each course laid over the joints of the one under it
const BAGS = of(
  HEAD +
    MUD +
    `
vec3 gB; float gN;
float bag(vec3 p, vec3 c, vec3 h, float n){ float k=sin(n*12.99)*0.5; float ca=cos(k*0.16), sa=sin(k*0.16); vec3 q=p-c-vec3(0.0,k*0.9,sin(n*7.1)*0.25); q.xy=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y); q.z+=0.05*abs(q.x)*0.5;
  vec3 a=abs(q)/h; float r=pow(pow(a.x,5.0)+pow(a.y,3.2)+pow(a.z,2.8),0.3); float d=(r-1.0)*min(h.z,h.y)*0.8; d-=0.22*fbm(q.xy*0.35+n)-0.1; if(d<gN){ gN=d; gB=vec3(q.x/h.x,q.y/h.y,n); } return d; }
float model(vec3 p){ gN=1e3; float d=1e3;
  for(int r=0;r<2;r++){ float y=r==0?-6.6:6.6; for(int i=0;i<2;i++) d=min(d,bag(p,vec3(-10.0+float(i)*20.0,y,3.3),vec3(10.6,7.0,3.8),float(i+r*3)+1.0)); for(int i=0;i<3;i++) d=min(d,bag(p,vec3(-17.0+float(i)*17.0,y*0.94,9.2),vec3(9.8,6.8,3.7),float(i+r*4)+8.0)); }
  for(int i=0;i<2;i++) d=min(d,bag(p,vec3(-10.4+float(i)*20.6,-3.2,14.9),vec3(10.4,7.0,3.6),float(i)+20.0));
  for(int i=0;i<2;i++) d=min(d,bag(p,vec3(-9.4+float(i)*20.0,4.9,14.6),vec3(10.2,5.4,3.4),float(i)+30.0));
  for(int i=0;i<2;i++) d=min(d,bag(p,vec3(-12.0+float(i)*21.0,0.2,20.2),vec3(10.4,6.8,3.5),float(i)+25.0));
  return max(d*0.75,-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; model(p); vec3 b=gB; float t=h21(vec2(b.z,3.0)); gCol=mix(hx(0xd8c79c),hx(0xb3a27a),t); gCol=mix(gCol,hx(0xa3a67c),0.6*step(0.72,t)); gCol*=0.72+0.4*fbm(p.xy*0.3+b.z); if(abs(b.x)>0.86) gCol*=0.72; gCol=mud(gCol,p,9.0); }
`,
  [-28.5, -15.5, -0.4],
  [28.5, 15.5, 25],
  1.1
);
const TENT = of(
  HEAD +
    MUD +
    `
float roofZ(vec3 p){ float x=abs(p.x); float z=54.0-0.66*x; z-=1.5*sin(clamp(x/42.0,0.0,1.0)*3.1416)*(0.6+0.5*cos(p.y*0.16)); return z+0.9*exp(-x*x*0.2); } /* the ridge, and the canvas sagging off it between the poles */
float shell(vec3 p){ float w=max(abs(p.x)-42.0-0.5*sin(p.y*0.22+1.0)-0.02*(26.0-p.z),abs(p.y)-50.0-0.4*sin(p.x*0.25)); float d=max(w,(p.z-roofZ(p))*0.8); return d; }
float door(vec3 p){ return max(max(abs(p.x)-mix(11.0,1.0,clamp(p.z/42.0,0.0,1.0)),p.z-40.0),42.0-p.y); }
float eaves(vec3 p){ float z=roofZ(vec3(clamp(p.x,-46.0,46.0),p.yz)); return max(max(abs(p.z-z+0.3)-0.7,abs(p.x)-46.0),abs(p.y)-52.0)*0.7; }
float bits(vec3 p){ vec3 q=vec3(abs(p.x),abs(p.y),p.z); float d=cylZ(p,vec2(0.0,51.0),1.0,0.0,55.0,0.2); d=min(d,cylZ(vec3(q.x,p.y,q.z),vec2(44.0,50.5),0.8,0.0,26.0,0.2));
  for(int i=0;i<3;i++){ float y=float(i)*24.0; d=min(d,sdCap(q,vec3(45.6,y,23.6),vec3(60.0,y,0.6),0.32,0.32)); d=min(d,sdCap(q,vec3(60.0,y,0.0),vec3(61.0,y,3.6),0.6,0.5)); }
  d=min(d,sdCap(q,vec3(9.0,51.6,0.0),vec3(17.0,53.4,24.0),1.2,2.0)); /* the flaps, tied back */ return min(d,sdCap(vec3(p.x+22.0,p.y+30.0,p.z),vec3(0.0,0.0,30.0),vec3(0.0,0.0,60.0),1.9,1.9)); }
float model(vec3 p){ return max(min(max(shell(p),-door(p)),min(eaves(p),bits(p))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xy*0.06+p.z*0.05), f=fbm(p.xy*0.4+p.z*0.4); gCol=mix(hx(0x8d9468),hx(0x707852),w)*(0.8+0.35*f);
  gCol*=1.0-0.22*smoothstep(0.88,1.0,abs(fract(p.y/25.0+0.5)-0.5)*2.0); /* its seams */ gCol=mix(gCol,hx(0x8a8768),0.35*smoothstep(0.55,0.75,fbm(p.xy*0.11+9.0))*step(24.0,p.z));
  if(door(p)<0.6&&p.y<49.0) gCol=hx(0x0d0d0b); else if(p.y>41.0&&p.y<49.6&&abs(p.x)<10.0&&p.z<38.0) gCol=hx(0x100f0c);
  if(bits(p)<=m+0.05){ gCol=hx(0x7a6a4c)*(0.8+0.4*f); if(length(vec2(p.x+22.0,p.y+30.0))<3.2) gCol=hx(0x55483c); if(p.y>51.0&&abs(p.x)<20.0&&abs(p.x)>4.0) gCol=hx(0x50563b); }
  gCol=mud(gCol,p,16.0); }
`,
  [-63, -53.5, -0.4],
  [63, 56, 62.5],
  0.95
);
const CRATES = of(
  HEAD +
    MUD +
    `
float crate(vec3 p, vec3 c, float a, vec3 h){ vec3 q=p-c; q.xy=vec2(cos(a)*q.x+sin(a)*q.y,-sin(a)*q.x+cos(a)*q.y); float d=sdBox(q,vec3(0.0),h,0.2); vec3 b=vec3(abs(q.x)-h.x*0.62,q.y,q.z); d=min(d,sdBox(b,vec3(0.0),vec3(1.0,h.y+0.45,h.z+0.3),0.1)); return min(d,sdBox(vec3(abs(q.x)-h.x,q.yz),vec3(0.0,0.0,0.6),vec3(0.7,2.4,0.5),0.2)); }
float lo(vec3 p){ return min(crate(p,vec3(-0.6,-7.2,4.4),0.04,vec3(15.0,6.4,4.2)),crate(p,vec3(1.4,7.4,4.4),-0.06,vec3(15.0,6.4,4.2))); }
float hi(vec3 p){ return crate(p,vec3(-1.6,-1.6,13.2),0.22,vec3(15.0,6.4,4.2)); }
float cans(vec3 p){ return min(sdBox(p,vec3(-5.0,-2.0,20.6),vec3(4.6,2.2,3.0),0.3),sdBox(p,vec3(9.0,11.5,11.8),vec3(4.4,2.1,3.0),0.3)); }
float model(vec3 p){ return max(min(min(lo(p),hi(p)),cans(p)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(vec2(p.x*0.12,p.y*0.8+p.z*0.8)); gCol=mix(hx(0x868c5e),hx(0x6a7049),f); gCol=mix(gCol,hx(0x9b8258),0.55*smoothstep(0.56,0.7,fbm(p.xz*0.35+p.y*0.3+4.0)));
  if(lo(p)<=m+0.05&&p.y>13.0&&abs(p.z-4.6)<1.0&&fract(p.x*0.42)<0.6&&abs(p.x)<7.5) gCol=hx(0xc8b254); if(cans(p)<=m+0.05) gCol=hx(0x47512f)*(0.8+0.4*f); gCol=mud(gCol,p,5.0); }
`,
  [-18, -16, -0.4],
  [18, 16, 24.5],
  0.55
);
const BELT = of(
  HEAD +
    `
float can(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,4.0),vec3(6.4,3.4,4.0),0.35); d=max(d,-sdBox(p,vec3(0.0,0.0,8.0),vec3(5.8,2.8,2.2),0.1)); d=min(d,sdBox(p,vec3(0.0,-3.9,11.2),vec3(6.4,0.4,3.2),0.15)); return min(d,sdCap(p,vec3(-2.4,-4.8,12.6),vec3(2.4,-4.8,12.6),0.4,0.4)); }
float rounds(vec3 p){ float d=1e3; for(int i=0;i<11;i++){ float t=float(i); vec3 c=t<5.0?vec3(0.0,-2.0+t*1.1,8.0+0.7*sin(t*1.1)):vec3(0.0,3.8+min(1.0,t-5.0)*0.9+max(0.0,t-8.0)*1.5,8.2-min(3.0,t-5.0)*2.3); c.z=max(c.z,0.7); d=min(d,min(sdCap(p,c-vec3(4.2,0.0,0.0),c+vec3(1.6,0.0,0.0),0.62,0.62),sdCap(p,c+vec3(1.6,0.0,0.0),c+vec3(4.4,0.0,0.0),0.5,0.12))); } return d; }
float model(vec3 p){ return max(min(can(p),rounds(p)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xz*0.7+p.y); gCol=mix(hx(0x59653a),hx(0x414b2b),f); if(p.y>3.3&&abs(p.z-4.4)<0.9&&abs(p.x)<4.6&&fract(p.x*0.6)<0.62) gCol=hx(0xd0b850); if(rounds(p)<=m+0.03) gCol=p.x>1.9?hx(0xb0683c):hx(0xc99a45)*(0.8+0.3*f); }
`,
  [-7.2, -5.8, -0.4],
  [7.2, 9.8, 15],
  0.32
);
const MINE = of(
  HEAD +
    `
float model(vec3 p){ float d=cylZ(p,vec2(0.0),5.0,-0.4,1.5,0.5); d=min(d,cylZ(p,vec2(0.0),3.0,1.0,2.3,0.3)); d=min(d,sdBox(p,vec3(0.0,0.0,2.3),vec3(0.5,2.2,0.3),0.1)); return max(d,-p.z-0.5); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float l=length(p.xy), f=fbm(p.xy*0.8); gCol=mix(hx(0xa3a878),hx(0x858b5e),f); if(l>3.3) gCol*=0.86; if(l<3.0) gCol=mix(hx(0xb9b98c),hx(0x99996e),f); gCol=mix(gCol,hx(0xa08c6a),0.75*smoothstep(0.46,0.6,fbm(p.xy*0.5+4.0))); }
`,
  [-5.6, -5.6, -0.6],
  [5.6, 5.6, 3],
  0.4
);
// (the plate faces +y; M I N E S stencilled, a skull over it)
const SIGN = of(
  HEAD +
    `
vec3 hung(vec3 p){ vec3 q=p-vec3(0.0,1.6,24.0); return vec3(q.x,0.6*q.y+0.8*q.z,-0.8*q.y+0.6*q.z); } /* leaning back from the wire it hangs on, its face up to whoever comes by */
float plate(vec3 p){ return sdBox(hung(p),vec3(0.0),vec3(15.0,0.35,10.0),0.15); }
float post(vec3 p){ return sdBox(p,vec3(0.0,-1.2,12.0),vec3(0.9,0.9,12.5),0.15); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.0,1.0)); }
float word(vec2 p){ float d=1e3; vec2 q=p-vec2(-8.6,0.0); d=min(d,min(min(seg(q,vec2(0.0,0.0),vec2(0.0,5.0)),seg(q,vec2(3.2,0.0),vec2(3.2,5.0))),min(seg(q,vec2(0.0,5.0),vec2(1.6,2.4)),seg(q,vec2(1.6,2.4),vec2(3.2,5.0)))));
  q=p-vec2(-3.6,0.0); d=min(d,seg(q,vec2(0.0,0.0),vec2(0.0,5.0))); q=p-vec2(-1.8,0.0); d=min(d,min(min(seg(q,vec2(0.0,0.0),vec2(0.0,5.0)),seg(q,vec2(2.6,0.0),vec2(2.6,5.0))),seg(q,vec2(0.0,5.0),vec2(2.6,0.0))));
  q=p-vec2(2.6,0.0); d=min(d,min(min(seg(q,vec2(0.0,0.0),vec2(0.0,5.0)),seg(q,vec2(0.0,5.0),vec2(2.3,5.0))),min(seg(q,vec2(0.0,2.6),vec2(1.9,2.6)),seg(q,vec2(0.0,0.0),vec2(2.3,0.0)))));
  q=p-vec2(6.4,0.0); d=min(d,min(min(seg(q,vec2(2.4,5.0),vec2(0.0,5.0)),seg(q,vec2(0.0,5.0),vec2(0.0,2.6))),min(seg(q,vec2(0.0,2.6),vec2(2.4,2.6)),min(seg(q,vec2(2.4,2.6),vec2(2.4,0.0)),seg(q,vec2(2.4,0.0),vec2(0.0,0.0)))))); return d-0.5; }
float skull(vec2 p){ float d=min(length(p-vec2(0.0,1.2))-2.6,max(abs(p.x)-1.4,abs(p.y+1.7)-1.2)); d=max(d,-(length(vec2(abs(p.x)-1.0,p.y-1.1))-0.72)); return min(d,min(seg(p,vec2(-6.4,2.6),vec2(6.4,-2.4)),seg(p,vec2(-6.4,-2.4),vec2(6.4,2.6)))-0.42+0.0); }
float model(vec3 p){ return max(min(plate(p),post(p)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xz*0.6+p.y); gCol=hx(0x6d5b40)*(0.8+0.4*f); if(plate(p)<=m+0.05){ gCol=hx(0xd0301f)*(0.85+0.25*f); vec3 h=hung(p); if(h.y>0.0){ vec2 q=h.xz/1.24; if(word(q-vec2(0.0,-6.6))<0.12) gCol=hx(0xf4eedc); if(skull(q-vec2(0.0,3.2))<0.0) gCol=hx(0xf4eedc); if(max(abs(h.x)-14.0,abs(h.z)-9.0)>0.0) gCol=hx(0xf4eedc); } gCol=mix(gCol,hx(0x5e3a22),0.5*smoothstep(0.62,0.75,fbm(p.xz*0.3+6.0))); } }
`,
  [-15.8, -9, -0.4],
  [15.8, 12, 33],
  0.42
);
// (many of these at once: no more corners than the shape needs from up there)
const plain = (M, e) => ({ ...M, ERR: e });
export const GUARDPOST = {
  st_hmg: HMG,
  st_hmgst: STAND,
  st_bags: plain(BAGS, 0.2),
  st_gtent: plain(TENT, 0.14),
  st_gcrates: CRATES,
  st_belt50: plain(BELT, 0.2),
  st_mine: plain(MINE, 0.3),
  st_minesign: SIGN,
};
