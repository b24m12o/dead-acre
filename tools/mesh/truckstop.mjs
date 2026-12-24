/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's parked at the Route 9 truck stop (src/game/truckpark.js): County's refrigerated trailers, open at the back
// (their doors are models of their own, each hung on its hinge at the origin, so they can swing); a plain box trailer;
// a log trailer, its load chained, and the same with the stakes down on its +y side once the chain has gone; one log;
// and the bonneted tractors that pulled them. Long ones about their middle, the back to +x (a tractor's nose to +x).
// In the street's own units, 20 to a metre, z up. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

// a wheel on its axle: the tyre, its tread, the rim set in on the outside
const WHEEL = `
float wheel(vec3 p, float x, float y, float w, float r){ vec3 q=vec3(p.x-x,abs(p.y)-y,p.z-r); float l=length(q.xz); float d=max(l-r,abs(q.y)-w)-0.35; d+=0.22*step(r-0.8,l)*step(0.62,fract(atan(q.x,q.z)*4.6)); d=max(d,-max(l-r*0.56,1.2-q.y+w-2.6)); return min(d,max(l-r*0.2,abs(q.y-w*0.5)-w*0.42)); }
bool rubber(vec3 p, float x, float r){ return length(p.xz-vec2(x,r))>r*0.58; }
`;
const DIRT = `
vec3 worn(vec3 c, vec3 p, float up){ float w=fbm(p.xz*0.07+p.y*0.09), f=fbm(p.xz*0.5+p.y*0.4);
  c*=0.84+0.3*f; c=mix(c,hx(0x6f6656),0.55*smoothstep(up,18.0,p.z)*(0.5+0.8*w)); /* thrown up off the road */
  c=mix(c,hx(0x6a4128),0.6*smoothstep(0.6,0.76,fbm(vec2(p.x*0.16+p.y*0.2,p.z*0.05)+3.0))); return c; } /* rust run down it */
`;
const box = (cold, open) =>
  of(
    HEAD +
      WHEEL +
      DIRT +
      `
float shell(vec3 p){ float rib=0.35*smoothstep(0.35,0.5,abs(fract(p.x/7.5)-0.5))*step(abs(p.z-49.0),23.5)*step(p.x,118.0)+0.3*smoothstep(0.32,0.5,abs(fract(p.x/12.0)-0.5))*step(75.0,p.z);
  float d=sdBox(p,vec3(3.0,0.0,49.5),vec3(118.4,22.6,27.0)-0.6,0.6)+rib; ${open ? 'd=max(d,-sdBox(p,vec3(92.0,0.0,49.0),vec3(40.0,20.8,24.0),0.3));' : ''} return d; }
float trim(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(q,vec3(3.0,22.2,24.0),vec3(118.6,1.0,1.4),0.2); d=min(d,sdBox(q,vec3(3.0,22.2,75.6),vec3(118.6,1.0,1.2),0.2));
  d=min(d,sdBox(q,vec3(120.6,22.0,49.0),vec3(1.0,1.2,27.0),0.2)); d=min(d,sdBox(q,vec3(120.6,0.0,75.4),vec3(1.0,22.6,1.4),0.2)); d=min(d,sdBox(q,vec3(120.6,0.0,23.2),vec3(1.2,22.6,1.8),0.2)); return d; }
float under(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(q,vec3(8.0,6.0,19.0),vec3(108.0,1.2,3.0),0.2); d=min(d,sdBox(q,vec3(-70.0,14.0,12.0),vec3(2.4,2.2,11.0),0.3)); d=min(d,sdBox(q,vec3(-70.0,14.0,0.9),vec3(4.4,4.0,0.9),0.2)); d=min(d,sdCap(q,vec3(-70.0,0.0,8.0),vec3(-70.0,14.0,8.0),0.7,0.7));
  d=min(d,sdBox(q,vec3(119.5,0.0,9.6),vec3(1.0,19.0,1.4),0.2)); d=min(d,sdBox(q,vec3(119.0,13.0,16.0),vec3(0.9,1.0,6.5),0.2)); return min(d,sdBox(q,vec3(64.0,0.0,16.5),vec3(28.0,12.0,2.4),0.4)); }
float tyres(vec3 p){ return min(wheel(p,52.0,17.4,5.2,10.0),wheel(p,76.0,17.4,5.2,10.0)); }
float unit(vec3 p){ ${
        cold
          ? 'float d=sdBox(p,vec3(-121.0,0.0,60.0),vec3(4.6,17.0,14.0)-1.0,1.0); d=max(d,-(sdBox(p,vec3(-126.6,0.0,62.0),vec3(1.4,13.0,8.0),0.2))); return min(d,sdBox(p,vec3(-122.5,0.0,38.0),vec3(3.0,13.0,6.0)-0.6,0.6));'
          : 'return sdBox(p,vec3(-116.0,14.0,42.0),vec3(1.4,2.0,3.0),0.2);'
      } }
float model(vec3 p){ return max(min(min(shell(p),trim(p)),min(under(p),min(tyres(p),unit(p)))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xz*0.07+p.y*0.1), f=fbm(p.xy*0.5+p.z*0.5);
  if(shell(p)<=m+0.05){
    bool in_=p.x>50.0&&abs(p.y)<21.6&&p.z<74.0&&p.z>24.4&&p.x<121.5&&sdBox(p,vec3(92.0,0.0,49.0),vec3(40.0,20.8,24.0),0.3)<1.0;
    if(${open ? 'in_' : 'false'}){ gCol=mix(hx(0x8f989b),hx(0x596164),w)*(0.75+0.4*f); /* steel, frost on it, and what has run along its floor */ gCol=mix(gCol,hx(0xd3dfe2),0.6*smoothstep(0.45,0.65,fbm(p.xz*0.2+p.y*0.3+5.0))); if(p.z<27.0) gCol=mix(gCol,hx(0x2c0e0b),smoothstep(0.38,0.62,fbm(p.xy*0.12+2.0))); gCol*=mix(0.28,1.0,smoothstep(56.0,122.0,p.x)); }
    else if(p.z>75.9) gCol=mix(hx(${cold ? '0xc9cbc6' : '0xaeb0ab'}),hx(0x8d8f88),smoothstep(0.35,0.7,fbm(p.xy*vec2(0.03,0.06)+1.0)))*(1.0-0.16*smoothstep(0.8,1.0,abs(fract(p.x/12.0)-0.5)*2.0));
    else { gCol=worn(hx(${cold ? '0xd9dbd6' : '0x9a9d99'}),p,46.0); ${cold ? 'if(abs(p.z-38.0)<3.4) gCol=worn(hx(0x274b63),p,46.0); if(abs(p.z-32.6)<0.9) gCol=worn(hx(0x274b63),p,46.0);' : 'if(abs(p.z-62.0)<4.0) gCol=worn(hx(0x7a3626),p,46.0);'} }
  } else if(tyres(p)<=m+0.05) gCol=rubber(p,p.x>64.0?76.0:52.0,10.0)?hx(0x1d1c1b)*(0.8+0.5*f):mix(hx(0x8c8d8a),hx(0x5a4a3c),w);
  else if(trim(p)<=m+0.05) gCol=worn(hx(0x9ea2a2),p,40.0);
  else if(unit(p)<=m+0.05){ gCol=worn(hx(0xd0d2cc),p,30.0); if(p.x<-124.9) gCol=mix(hx(0x26282a),hx(0x44484a),step(0.5,fract(p.z*0.42))); }
  else gCol=mix(hx(0x2d2c2b),hx(0x4d3a2c),w)*(0.8+0.4*f);
  if(p.x>118.0&&abs(p.z-9.6)<2.0) gCol=fract(p.y*0.055)<0.5?hx(0xb42c22):hx(0xd8d6cc); /* the bar across its back */
  gCol*=0.66+0.34*smoothstep(0.0,14.0,p.z); }
`,
    [-127, -24.5, -0.3],
    [123, 24.5, 78],
    1.35
  );
// one leaf of the doors, hung on the origin: s 1 runs from there to +y, -1 to -y; its outside to +x
const leaf = s =>
  of(
    HEAD +
      DIRT +
      `
float slab(vec3 p){ vec3 q=vec3(p.x,p.y*${s.toFixed(1)},p.z); return sdBox(q,vec3(0.6,10.9,49.0),vec3(0.9,10.5,25.0)-0.2,0.2); }
float rods(vec3 p){ vec3 q=vec3(p.x,p.y*${s.toFixed(1)},p.z); float d=1e3; for(int i=0;i<2;i++){ float y=i==0?8.0:17.5; d=min(d,sdCap(q,vec3(2.5,y,23.4),vec3(2.5,y,74.8),0.55,0.55)); for(int k=0;k<4;k++) d=min(d,sdBox(q,vec3(2.0,y,27.0+float(k)*15.0),vec3(0.9,1.5,0.9),0.1)); d=min(d,sdBox(q,vec3(3.3,y+2.6,40.0-float(i)*3.0),vec3(0.4,3.4,0.6),0.1)); }
  for(int k=0;k<3;k++) d=min(d,sdBox(q,vec3(1.2,1.0,30.0+float(k)*19.0),vec3(1.2,1.8,1.1),0.1)); return d; }
float model(vec3 p){ return min(slab(p),rods(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.yz*0.4), y=p.y*${s.toFixed(1)};
  if(rods(p)<=m+0.05) gCol=mix(hx(0xa9adad),hx(0x6b5a48),smoothstep(0.5,0.72,f));
  else if(p.x<0.0){ gCol=mix(hx(0x8f999c),hx(0xcfdadd),smoothstep(0.35,0.65,f)); gCol=mix(gCol,hx(0x3a120d),0.8*smoothstep(0.56,0.68,fbm(p.yz*vec2(0.3,0.1)+4.0))*smoothstep(66.0,50.0,p.z)); } /* its inside: frost, and hands dragged down it */
  else { gCol=worn(hx(0xd9dbd6),p.yxz,46.0); if(abs(p.z-38.0)<3.4||abs(p.z-32.6)<0.9) gCol=worn(hx(0x274b63),p.yxz,46.0); }
  if(abs(p.x)<1.6&&(y<0.7||y>21.0)) gCol=hx(0x222324); }
`,
    [-1.2, s > 0 ? -1.4 : -22.5, 22.5],
    [4.4, s > 0 ? 22.5 : 1.4, 76],
    0.7
  );
// the chain through the handles of its doors, wound twice and crossed, a padlock hanging in the middle; about the seam
// of the doors on the ground, its outside to +x
const CHAIN = of(
  HEAD +
    `
float strand(vec3 p, vec3 a, vec3 b, float sag){ vec3 ab=b-a; float t=clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0); vec3 c=a+ab*t; c.z-=sag*4.0*t*(1.0-t); vec3 q=p-c; float l=t*length(ab)/2.6, k=step(0.5,fract(l)); float w=abs(fract(l)-0.5)*2.0; return length(q)-mix(0.85,1.35,sin(3.14159*w)); }
float chain(vec3 p){ float d=strand(p,vec3(5.0,-13.0,47.0),vec3(5.6,13.0,37.0),2.6); d=min(d,strand(p,vec3(5.8,-13.0,36.0),vec3(5.2,13.0,48.0),2.2)); d=min(d,strand(p,vec3(4.6,-13.0,47.0),vec3(4.4,-13.0,36.0),0.0)); return min(d,strand(p,vec3(4.6,13.0,48.0),vec3(4.4,13.0,37.0),0.0)); }
float lockb(vec3 p){ return sdBox(p,vec3(7.0,0.0,32.5),vec3(1.3,3.4,3.4)-0.5,0.5); }
float bow(vec3 p){ vec2 q=vec2(length(vec2(p.y,max(p.z-36.2,0.0)))-2.2,p.x-7.0); return max(length(q)-0.6,34.5-p.z); }
float model(vec3 p){ return min(chain(p)*0.8,min(lockb(p),bow(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.yz*0.5);
  gCol=mix(hx(0xd2d4d2),hx(0x8d8f8e),f); if(lockb(p)<=m) gCol=mix(hx(0xe0a52a),hx(0xb07a18),f); if(lockb(p)<=m&&length(p.yz-vec2(0.0,31.8))<0.9) gCol=hx(0x1c1a16); if(bow(p)<=m) gCol=hx(0xdfe2e2); }
`,
  [2.8, -15.0, 28.0],
  [9.0, 15.0, 50.5],
  0.55
);
// a log trailer: a spine, five bunks across it with their stakes, two axles. down: the stakes on its +y side folded out
const logTrailer = down =>
  of(
    HEAD +
      WHEEL +
      DIRT +
      `
float spine(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(q,vec3(0.0,6.0,19.0),vec3(112.0,1.4,3.6),0.2); d=min(d,sdBox(q,vec3(-68.0,13.0,11.0),vec3(2.2,2.0,10.5),0.3)); d=min(d,sdBox(q,vec3(-68.0,13.0,0.9),vec3(4.2,3.8,0.9),0.2)); d=min(d,sdBox(q,vec3(72.0,0.0,15.5),vec3(26.0,10.0,2.4),0.4)); d=min(d,sdBox(q,vec3(112.0,0.0,16.0),vec3(1.2,19.0,2.6),0.2));
  float x=clamp(floor((p.x+112.0)/28.0+0.5),0.0,8.0)*28.0-112.0; return min(d,sdBox(q,vec3(x,3.0,19.0),vec3(0.8,3.0,2.4),0.1)); }
float bunks(vec3 p){ float d=1e3; for(int i=0;i<4;i++){ float x=-84.0+float(i)*56.0; d=min(d,sdBox(p,vec3(x,0.0,24.2),vec3(2.2,23.6,1.8),0.2)); d=min(d,sdBox(p,vec3(x,-23.4,45.0),vec3(1.5,1.1,21.5),0.2));
    ${
      down
        ? 'd=min(d,sdCap(p,vec3(x,23.4,24.0),vec3(x+2.0,41.0,2.0),1.5,1.4));'
        : 'd=min(d,sdBox(p,vec3(x,23.4,45.0),vec3(1.5,1.1,21.5),0.2));'
    } } return d; }
float chains(vec3 p){ ${
        down
          ? 'float d=1e3; for(int i=0;i<2;i++){ float x=i==0?-56.0:56.0; d=min(d,sdCap(p,vec3(x,24.0,22.0),vec3(x+5.0,34.0,1.0),0.7,0.7)); d=min(d,sdCap(p,vec3(x+5.0,34.0,1.0),vec3(x-6.0,52.0,0.8),0.7,0.7)); } return d;'
          : 'float d=1e3; for(int i=0;i<2;i++){ float x=i==0?-56.0:56.0; vec3 q=vec3(p.x-x,abs(p.y),p.z); d=min(d,sdCap(q,vec3(0.0,24.4,22.0),vec3(0.0,24.0,58.0),0.75,0.75)); d=min(d,sdCap(q,vec3(0.0,24.0,58.0),vec3(0.0,11.0,82.0),0.75,0.75)); d=min(d,sdCap(q,vec3(0.0,11.0,82.0),vec3(0.0,0.0,84.5),0.75,0.75)); d=min(d,sdBox(p,vec3(x,25.6,34.0),vec3(1.2,1.0,4.6),0.2)); } return d;'
      } }
float tyres(vec3 p){ return min(wheel(p,60.0,17.4,5.2,10.0),wheel(p,84.0,17.4,5.2,10.0)); }
float model(vec3 p){ return max(min(min(spine(p),bunks(p)),min(chains(p),tyres(p))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xz*0.08+p.y*0.1), f=fbm(p.xy*0.6+p.z*0.5);
  if(tyres(p)<=m+0.05) gCol=rubber(p,p.x>72.0?84.0:60.0,10.0)?hx(0x1d1c1b)*(0.8+0.5*f):mix(hx(0x8c8d8a),hx(0x5a4a3c),w);
  else if(chains(p)<=m+0.05){ gCol=fract((p.z+p.y*0.6)*0.5)<0.5?hx(0xa4a29a):hx(0x4e4a44); ${down ? '' : 'if(p.y>24.7&&p.z<39.5&&p.z>28.5) gCol=hx(0xd0401f);'} }
  else if(bunks(p)<=m+0.05) gCol=worn(hx(0xb8892a),p,30.0); else gCol=worn(hx(0x6b2a20),p,26.0);
  gCol*=0.66+0.34*smoothstep(0.0,14.0,p.z); }
`,
    [-114, -25.6, -0.3],
    [114, down ? 54 : 27.6, 86],
    1.25
  );
// a saw log, five metres round the long way of it: not quite straight, a butt end, knots where the branches were
const log = s =>
  of(
    HEAD +
      `
vec2 mid(float x){ return vec2(0.8*sin(x*0.021+${s.toFixed(1)}),0.7*cos(x*0.017+${(s * 2).toFixed(1)})); }
float rad(float x){ return 7.5-0.006*x+1.0*smoothstep(-80.0,-104.0,x); }
float knots(vec3 p){ float d=1e3; for(int i=0;i<6;i++){ float x=-84.0+float(i)*33.0+9.0*h21(vec2(float(i),${s.toFixed(1)})), a=6.28*h21(vec2(float(i),${(s + 3).toFixed(1)})); vec3 u=vec3(0.0,cos(a),sin(a)); d=min(d,sdCap(p,vec3(x,mid(x))+u*5.0,vec3(x+1.2,mid(x))+u*8.7,1.6,0.9)); } return d; }
float model(vec3 p){ vec2 q=p.yz-mid(p.x); float a=atan(q.y,q.x), r=length(q); float bark=0.6*vn(vec2(a*3.1+${s.toFixed(1)},p.x*0.05)); return max(min(r-rad(p.x)+0.5-bark,knots(p)),abs(p.x)-99.0)*0.85; }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 q=p.yz-mid(p.x); float r=length(q), a=atan(q.y,q.x);
  float b=0.5*vn(vec2(a*5.1+${s.toFixed(1)},p.x*0.13))+0.35*vn(vec2(a*11.0,p.x*0.4)); gCol=mix(hx(0x2f2219),hx(0x7a6047),b*1.15); gCol=mix(gCol,hx(0x59603f),0.35*smoothstep(0.55,0.7,fbm(vec2(p.x*0.06,a)+${s.toFixed(1)})));
  if(knots(p)<0.3) gCol=hx(0xa8855a);
  if(abs(p.x)>98.2&&r<6.9){ gCol=mix(hx(0xc79f68),hx(0x9a7142),0.5+0.5*sin(r*4.4+0.8*vn(q*0.6))); gCol=mix(gCol,hx(0x7a5230),smoothstep(2.0,0.0,r)); } }
`,
    [-100.5, -10.5, -10.5],
    [100.5, 10.5, 10.5],
    1.7
  );
// a bonneted tractor, a sleeper behind its cab: grille and bumper bright, two stacks, the plate a trailer sits on
const rig = (c, c2) =>
  of(
    HEAD +
      WHEEL +
      DIRT +
      `
float bonnet(vec3 p){ float w=15.0-0.07*max(0.0,p.x-16.0); float d=sdBox(p,vec3(38.0,0.0,27.0),vec3(24.0,w,13.0-0.09*max(0.0,p.x-16.0))-1.6,1.6); for(int i=0;i<2;i++){ } return max(d,-max(length(vec2(p.x-44.0,p.z-10.0))-12.0,9.0-abs(p.y))); }
float wings(vec3 p){ vec2 q=vec2(p.x-44.0,p.z-9.0); float r=length(q); return max(max(abs(r-13.6)-0.7,abs(abs(p.y)-16.6)-5.4),4.0-p.z-0.2*abs(q.x)); }
float cab(vec3 p){ float x0=smoothstep(40.0,62.0,p.z)*4.0; float d=sdBox(p,vec3(2.0,0.0,38.0),vec3(16.0,21.6,25.0)-1.4,1.4); d=smax(d,p.x-18.4+x0*1.2,1.0); d=min(d,sdBox(p,vec3(-28.0,0.0,42.0),vec3(16.0,22.0,31.0)-1.8,1.8)); return min(d,sdBox(p,vec3(16.6,0.0,59.5),vec3(4.0,20.0,0.7),0.2)); }
float glass(vec3 p){ float a=max(max(abs(p.y)-18.6,abs(p.z-49.5)-7.6),-(p.x-11.0)); a=max(a,abs(p.y)<0.7?1.0:-1.0); float b=max(max(abs(p.x-2.0)-9.0,abs(p.z-49.5)-7.4),20.4-abs(p.y)); return min(a,b); }
float frame(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(q,vec3(-24.0,7.0,15.0),vec3(66.0,1.4,3.0),0.2); d=min(d,sdBox(q,vec3(-72.0,0.0,19.4),vec3(13.0,9.0,1.2),0.3)); return min(d,sdBox(q,vec3(-89.0,0.0,15.0),vec3(1.0,16.0,2.0),0.2)); }
float bright(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdBox(q,vec3(63.6,0.0,11.0),vec3(1.6,21.0,4.0)-0.8,0.8); d=min(d,sdBox(q,vec3(62.0,0.0,27.0),vec3(1.0,9.4,10.4),0.3)); d=min(d,cylZ(q,vec2(-46.6,18.4),1.9,20.0,92.0,0.3)); d=min(d,max(length(q.yz-vec2(17.0,13.0))-6.4,abs(q.x+4.0)-15.0)-0.4); d=min(d,sdCap(q,vec3(14.0,21.0,47.0),vec3(15.0,27.0,48.0),0.5,0.5)); return min(d,sdBox(q,vec3(15.0,27.4,47.0),vec3(0.7,1.7,4.8),0.3)); }
float lamps(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); return max(length(q-vec3(58.0,15.4,24.0))-3.0,54.0-p.x); }
float tyres(vec3 p){ return min(wheel(p,44.0,17.6,4.0,10.2),min(wheel(p,-60.0,16.8,5.6,10.0),wheel(p,-83.0,16.8,5.6,10.0))); }
float model(vec3 p){ return max(min(min(min(bonnet(p),wings(p)),min(cab(p),frame(p))),min(min(bright(p),lamps(p)),tyres(p))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xz*0.08+p.y*0.1), f=fbm(p.xy*0.6+p.z*0.5);
  if(tyres(p)<=m+0.05){ float x=p.x>0.0?44.0:p.x>-71.5?-60.0:-83.0; gCol=rubber(p,x,10.0)?hx(0x1d1c1b)*(0.8+0.5*f):mix(hx(0xa9aaa6),hx(0x5a4a3c),w); }
  else if(lamps(p)<=m+0.05) gCol=hx(0xdcdccb); else if(bright(p)<=m+0.05){ gCol=mix(hx(0xb9bdbd),hx(0x7f8280),w)*(0.8+0.35*f); if(p.x>61.5&&abs(p.y)<8.6&&p.z>18.0&&p.z<36.5) gCol*=0.35+0.65*step(0.45,fract(p.y*0.45)); if(p.z>30.0&&p.x<-44.0&&p.z<62.0) gCol*=0.6+0.4*step(0.4,fract(p.z*0.5)); }
  else if(frame(p)<=m+0.05) gCol=mix(hx(0x2a2928),hx(0x4d3a2c),w)*(0.8+0.4*f);
  else { gCol=worn(hx(${c}),p,34.0); if(p.x<-12.0&&abs(p.z-50.0)<2.6||bonnet(p)<=m+0.05&&abs(p.z-28.0)<1.2) gCol=worn(hx(${c2}),p,34.0); if(cab(p)<=m+0.05&&glass(p)<0.0) gCol=mix(hx(0x2b363b),hx(0x46565c),w); if(p.z>58.8&&p.z<60.6&&p.x>14.0) gCol*=0.5; }
  gCol*=0.66+0.34*smoothstep(0.0,14.0,p.z); }
`,
    [-91, -29, -0.3],
    [66, 29, 93],
    1.2
  );
export const TRUCKSTOP = {
  st_reefer: box(true, true),
  st_rdoora: leaf(1),
  st_rdoorb: leaf(-1),
  st_rchain: CHAIN,
  st_boxtr: box(false, false),
  st_logtr: logTrailer(false),
  st_logtrd: logTrailer(true),
  st_log0: log(1),
  st_log1: log(4),
  st_rig0: rig('0x6d2622', '0xc9b88a'),
  st_rig1: rig('0x2c4a5c', '0xb9bcb8'),
};
