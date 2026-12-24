/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry's last shot (src/game/quarryshot.js), as 3D meshes for tools/mesh/build.mjs: the blasting box on a crate,
// its two posts for the wire and a reel of it on the ground, and the T handle that goes down into it (apart: it moves);
// a charge in its hole in the rock, three sticks bound together with the wire out of the top; the same hole after; and
// the rock that comes down, lying loose: a strip of it across the ramp, about its middle. In the street's own units
// (20 to a metre), z up. The box and the handle are half again their own size, to be read from above.
import { HEAD, of } from './street.mjs';

const BOX = of(
  HEAD +
    `
float crate(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,7.0),vec3(11.0,8.6,7.0),0.3); vec3 q=vec3(abs(p.x),abs(p.y),p.z); d=min(d,sdBox(q,vec3(9.6,8.8,7.0),vec3(1.5,0.5,7.0),0.1)); return max(d,-(max(abs(fract(p.z/4.7)-0.5)*4.7-0.22,-1.0)-0.0)-0.0+min(0.0,8.2-abs(p.y))*0.0); }
float box(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,20.5),vec3(6.6,5.2,6.4),0.5); d=min(d,sdBox(p,vec3(0.0,0.0,27.2),vec3(7.3,5.9,0.8),0.3)); return min(d,cylZ(p,vec2(0.0),1.7,27.0,29.4,0.3)); }
float posts(vec3 p){ vec3 q=vec3(abs(p.x)-4.8,p.y-3.6,p.z); return min(cylZ(q,vec2(0.0),0.75,27.0,30.4,0.2),cylZ(q,vec2(0.0),1.15,28.6,29.6,0.2)); }
float reel(vec3 p){ vec3 q=p-vec3(-17.0,6.0,6.2); float r=length(q.xz); float d=max(r-6.2,abs(abs(q.y)-4.4)-0.5); return min(d,max(r-2.0,abs(q.y)-4.4)); }
float wound(vec3 p){ vec3 q=p-vec3(-17.0,6.0,6.2); return max(length(q.xz)-4.9-0.25*sin(q.y*4.6),abs(q.y)-3.9); }
float strap(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-5.4,p.z-21.0); return max(length(vec2(length(q.xz)-3.2,q.y))-0.45,-q.z-0.4); }
float model(vec3 p){ return min(min(min(crate(p),box(p)),min(posts(p),strap(p))),min(reel(p),wound(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.xy*0.5+p.z*0.7), g=fbm(vec2(p.x*0.14+3.0,p.z*2.2+p.y));
  gCol=mix(hx(0x8a6f48),hx(0x5a452c),g)*(0.85+0.3*f); if(abs(fract(p.z/4.7)-0.5)*4.7>2.12&&p.z<13.6) gCol*=0.45; /* the crate's boards */
  if(box(p)<=m){ gCol=mix(hx(0xb5281c),hx(0x7e1c14),f); if(abs(p.y)>5.0&&abs(p.z-20.5)<2.6&&abs(p.x)<4.6) gCol=fract((p.x+p.z)*0.22)<0.5?hx(0xe2b62c):hx(0x17161a); if(p.z>26.2) gCol=mix(hx(0x6a5236),hx(0x47351f),f); }
  if(posts(p)<=m) gCol=hx(0xc9a04e); if(strap(p)<=m) gCol=hx(0x2a211a); if(reel(p)<=m) gCol=mix(hx(0x8f7b58),hx(0x655336),f); if(wound(p)<=m) gCol=mix(hx(0xff7a1c),hx(0xc9520c),fract(p.y*0.75)); gCol*=0.72+0.28*smoothstep(0.0,5.0,p.z); }
`,
  [-24, -10, -0.4],
  [12, 12, 31],
  0.62
);
const HANDLE = of(
  HEAD +
    `
float rod(vec3 p){ return cylZ(p,vec2(0.0),0.85,-14.0,0.6,0.2); }
float bar(vec3 p){ float x=clamp(p.x,-7.0,7.0); return length(vec3(p.x-x,p.yz))-1.45; }
float model(vec3 p){ return min(rod(p),bar(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(p.xz*0.6); gCol=mix(hx(0xb9bcbd),hx(0x878b8c),f); if(bar(p)<=model(p)+0.03) gCol=abs(p.x)<1.6?hx(0x8a8d8e):mix(hx(0x2a2a2c),hx(0x1a1a1c),f); }
`,
  [-9, -2, -14.4],
  [9, 2, 2],
  0.4
);
// in the step of the wall, its face to +y
const charge = done =>
  of(
    HEAD +
      `
float sticks(vec3 p){ float d=1e3; for(int i=0;i<3;i++){ float a=float(i)*2.094+0.5; d=min(d,cylZ(p,2.35*vec2(cos(a),sin(a)),2.1,-2.0,${done ? '-1.0' : '11.0'},0.35)); } return d; }
float band(vec3 p){ return max(max(length(p.xy)-4.75,abs(abs(p.z-5.4)-2.6)-0.5),${done ? '1.0' : '-1.0'}); }
float caps(vec3 p){ return ${done ? '1e3' : 'cylZ(p,vec2(0.0),0.8,10.0,13.6,0.2)'}; }
float wire(vec3 p){ ${done ? 'return 1e3;' : 'float t=clamp(p.y/9.0,0.0,1.0); vec3 c=vec3(1.2*sin(t*5.0),9.0*t,13.4+2.2*sin(t*3.1416)-13.2*t*t); return length(p-c)*0.7-0.5;'} }
float collar(vec3 p){ float r=length(p.xy); return smax(length(vec2(r-5.6,p.z*1.6))-1.0-0.6*vn(p.xy*0.8),-p.z-0.3,0.3); }
float model(vec3 p){ return min(min(sticks(p),band(p)),min(min(caps(p),wire(p)),collar(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.03, f=fbm(p.xy*0.9+p.z*0.4); gCol=mix(hx(0xe63a22),hx(0xb52a1a),f);
  if(sticks(p)<=m&&p.z>10.6) gCol=hx(0x8e2a1c); if(band(p)<=m) gCol=hx(0x1d1c1e); if(caps(p)<=m) gCol=hx(0xd4d7d8); if(wire(p)<=m) gCol=hx(0xff7a1c); if(collar(p)<=m) gCol=${done ? 'hx(0x2a2622)' : 'mix(hx(0x8d8779),hx(0x615b50),f)'}; }
`,
    [-9, -9, -0.6],
    [9, 11, 17],
    0.42
  );
// blocks of it, no two alike, over small stuff: each in its own square of the ground, turned and sunk its own way
const rocks = seed =>
  of(
    HEAD +
      `
const float SD=${seed.toFixed(1)};
float one(vec3 p, vec2 c, out float id){ vec2 h=vec2(h21(c+SD),h21(c+SD+31.0)); id=h21(c+SD+57.0); vec3 q=p-vec3((c+0.5+0.42*(h-0.5))*vec2(20.0,17.0),1.0+2.0*h.x); float a=6.283*id, b=1.1*(h.x-0.5), e=0.9*(h.y-0.5);
  q.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xy; q.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*q.xz; q.yz=mat2(cos(e),-sin(e),sin(e),cos(e))*q.yz;
  vec2 m=(c+0.5)*vec2(20.0,17.0); float far=length(m*vec2(1.0/72.0,1.0/33.0)); if(h21(c+SD+77.0)<0.16+0.62*far*far) return 1e3; /* (thick in the middle, a few that rolled further) */
  float r=3.6+8.6*id*id*id+2.6*h.x; r*=1.0-0.25*far;
  float d=sdBox(q,vec3(0.0),r*vec3(1.0,0.74+0.2*h.y,0.62+0.3*h.x)-1.0,1.0); d=max(d,dot(q,normalize(vec3(0.6,0.5*(h.x-0.5),0.7)))-r*0.82); return d; }
float big(vec3 p, out float id){ vec2 c=floor(p.xy/vec2(20.0,17.0)); float d=1e3; id=0.0; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k; float e=one(p,c+vec2(float(i),float(j)),k); if(e<d){ d=e; id=k; } } return d*0.8; }
float chip(vec3 p, vec2 c){ vec2 h=vec2(h21(c+SD+101.0),h21(c+SD+131.0)); vec2 m=(c+0.5)*7.0; float far=length(m*vec2(1.0/70.0,1.0/30.0)); if(h.y<0.35+0.5*far*far) return 1e3; vec3 q=p-vec3((c+0.5+0.5*(h-0.5))*7.0,0.6); float a=6.283*h.x; q.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xy; q.xz=mat2(0.92,-0.39,0.39,0.92)*q.xz; float r=1.3+1.5*h.x*h.y; return sdBox(q,vec3(0.0),r*vec3(1.0,0.75,0.6),0.2); }
float small(vec3 p){ vec2 c=floor(p.xy/7.0); float d=1e3; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) d=min(d,chip(p,c+vec2(float(i),float(j)))); return d*0.8; }
float model(vec3 p){ float k; return max(min(big(p,k),small(p)),-p.z-0.4); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float k, b=big(p,k), f=fbm(p.xy*0.3+p.z*0.3+k*9.0), g=vn(p.xy*0.9+p.z); gCol=mix(hx(0xe2d8c2),hx(0xaea48f),f)*(0.82+0.36*k)*(0.88+0.24*g); gCol=mix(gCol,hx(0xd2b888),0.4*step(0.7,k)); if(small(p)<b) gCol=mix(hx(0xd8ceb6),hx(0xa79d87),g); gCol*=0.78+0.22*smoothstep(0.0,5.0,p.z); }
`,
    [-70, -29, -0.4],
    [70, 29, 19],
    1.3
  );
export const BLAST = {
  st_bbox: BOX,
  st_bhandle: HANDLE,
  st_charge: charge(false),
  st_charged: charge(true),
  st_rocks0: rocks(2),
  st_rocks1: rocks(6),
};
