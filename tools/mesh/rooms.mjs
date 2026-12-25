/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// what's inside the shops, the motel's rooms, the school and the chapel (src/world/layouts.js furnish): a shop's
// shelves, picked over; a counter with its till; a pair of washing machines, one standing open; a motel bed, slept in;
// a table and its two benches; a pew. In the street's own units, 20 to a metre, z up. The fronts face +y; the bed's
// head is at -x. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

// v: 0 a shop's groceries, 1 tools and paint; s: which of them are left
const shelf = (v, s) =>
  of(
    HEAD +
      `
float H(vec2 c){ return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453); }
float rack(vec3 p){ float d=sdBox(p,vec3(0.0,-5.6,15.0),vec3(18.8,0.5,14.8),0.1); d=min(d,sdBox(p,vec3(0.0,0.0,2.0),vec3(18.8,6.0,1.6),0.2)); vec3 q=vec3(abs(p.x),p.y,p.z); d=min(d,sdBox(q,vec3(18.6,0.0,15.0),vec3(0.5,6.0,14.9),0.15)); for(int i=0;i<3;i++) d=min(d,sdBox(p,vec3(0.0,-0.2,11.4+8.6*float(i)),vec3(18.6,5.8,0.45),0.1)); return d; }
float lvl(vec3 p){ return p.z<11.4?0.0:p.z<20.0?1.0:p.z<28.6?2.0:3.0; }
float goods(vec3 p){ float l=lvl(p), z0=l<0.5?3.6:11.9+8.6*(l-1.0), d=99.0, w=${v ? '6.0' : '4.6'}, n=floor(p.x/w); for(int i=-1;i<2;i++){ float c=n+float(i); vec2 k=vec2(c,l+${(v ? 7 : 1) + s}.0); float r=H(k), x=(c+0.5)*w; if(abs(x)>16.6||r<${v ? '0.24' : '0.38'}) continue; float h=l>2.5?1.4+1.6*H(k+3.0):1.7+1.5*H(k+3.0), y=-1.4+2.6*H(k+5.0); vec3 q=vec3(p.x-x,p.y-y,p.z-z0-h); float t=H(k+9.0); d=min(d,t<0.5?max(length(q.xy)-1.75,abs(q.z)-h):sdBox(q,vec3(0.0),vec3(w*0.36,2.2,h),0.15)); } return d; }
float model(vec3 p){ return max(min(rack(p),goods(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.2); gCol=mix(hx(${v ? '0x6f6a5e' : '0xb3afa2'}),hx(${v ? '0x57483a' : '0x86837a'}),f); gCol=mix(gCol,hx(0x5d3a25),0.6*smoothstep(0.62,0.72,fbm(p.xz*0.5+9.0)));
  if(goods(p)<=m){ float w=${v ? '6.0' : '4.6'}, r=H(vec2(floor(p.x/w),lvl(p)+${(v ? 27 : 21) + s}.0)); gCol=${
    v
      ? 'r<0.3?hx(0x8b8d8c):r<0.5?hx(0x9a6b2c):r<0.7?hx(0x44576a):r<0.85?hx(0x7c3b2c):hx(0x5e5a48)'
      : 'r<0.2?hx(0xa34a35):r<0.4?hx(0xc0a45c):r<0.58?hx(0x4c7060):r<0.76?hx(0x54708a):hx(0xcbc5b2)'
  }; gCol*=0.72+0.4*f; }
  gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
    [-19.4, -6.6, -0.1],
    [19.4, 6.6, 33.8],
    0.42
  );
const TILL = of(
  HEAD +
    `
float body(vec3 p){ float d=sdBox(p,vec3(0.0,1.6,9.6),vec3(37.2,5.0,9.4),0.3); d=min(d,sdBox(p,vec3(0.0,1.6,1.4),vec3(37.6,5.4,1.3),0.2)); float x=abs(p.x)-18.6*clamp(floor(abs(p.x)/18.6+0.5),0.0,1.0); return max(d,-sdBox(vec3(x,p.y,p.z),vec3(0.0,7.0,10.6),vec3(0.45,0.8,8.0),0.0)); }
float top(vec3 p){ return sdBox(p,vec3(0.0,1.0,19.8),vec3(38.6,7.4,0.8),0.3); }
float reg(vec3 p){ vec3 q=p-vec3(-17.0,0.4,20.6); float d=sdBox(q,vec3(0.0,0.0,1.6),vec3(5.6,5.2,1.5),0.25); d=min(d,max(sdBox(q,vec3(0.0,0.6,4.6),vec3(5.2,4.2,2.6),0.3),dot(q-vec3(0.0,-2.6,5.6),normalize(vec3(0.0,-0.7,0.8))))); d=min(d,sdBox(q,vec3(1.6,3.2,8.6),vec3(3.2,0.6,1.6),0.2)); return min(d,sdBox(q,vec3(0.6,-7.0,1.4),vec3(4.8,2.6,1.1),0.15)); }
float bits(vec3 p){ vec3 q=p-vec3(9.0,0.6,20.7); q.xy=vec2(q.x*0.94+q.y*0.34,q.y*0.94-q.x*0.34); float d=sdBox(q,vec3(0.0),vec3(3.2,4.2,0.18),0.05); d=min(d,cylZ(p,vec2(22.6,2.2),2.6,20.6,24.8,0.2)); d=min(d,cylZ(p,vec2(28.4,1.2),1.5,20.6,24.0,0.1)); return min(d,sdCap(p,vec3(31.0,-2.0,21.6),vec3(34.4,1.4,21.6),1.1,1.1)); }
float model(vec3 p){ return max(min(min(body(p),top(p)),min(reg(p),bits(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.12,p.z*0.9)+p.y*0.2); gCol=mix(hx(0x7a5c41),hx(0x523c2a),f); if(p.z<2.8) gCol=hx(0x2f2a25);
  if(top(p)<=m) gCol=mix(hx(0xa09a8a),hx(0x7c766a),fbm(p.xy*0.35)); if(reg(p)<=m){ gCol=mix(hx(0x4a4b48),hx(0x33342f),f); vec2 k=fract((p.xy-vec2(-17.0,0.0))/1.9)-0.5; if(p.z>23.0&&p.z<28.0&&p.y<0.6&&max(abs(k.x),abs(k.y))<0.34) gCol=hx(0xb9b4a2); if(p.z>27.6&&p.y>3.6) gCol=hx(0x26352c); }
  if(bits(p)<=m){ gCol=mix(hx(0xd6d1bf),hx(0xb1ab98),f); if(p.x>18.0) gCol=mix(hx(0x6b7d78),hx(0x4c5c58),f); if(p.x>26.5) gCol=mix(hx(0xa4502f),hx(0x7c3620),f); }
  if(body(p)<=m||top(p)<=m) gCol=mix(gCol,hx(0x3a140f),0.6*smoothstep(0.7,0.77,fbm(p.xz*0.14+p.y*0.08+3.0))); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-39.0, -9.4, -0.1],
  [39.0, 8.8, 31.4],
  0.46
);
const WASHER = of(
  HEAD +
    `
vec3 cl(vec3 p){ return vec3(p.x-(p.x<0.0?-9.6:9.6),p.y,p.z); }
float body(vec3 p){ vec3 q=cl(p); float d=sdBox(q,vec3(0.0,0.0,9.6),vec3(8.9,7.6,9.4),0.6); vec3 r=vec3(q.x,q.y-7.6,q.z-8.6); d=max(d,-max(length(r.xz)-4.6,abs(r.y)-5.0)); return min(d,sdBox(q,vec3(0.0,-6.0,20.4),vec3(8.7,1.5,2.0),0.4)); }
float ring(vec3 p){ if(p.x<0.0){ vec3 r=vec3(p.x+9.6,p.y-7.9,p.z-8.6); return max(abs(length(r.xz)-4.9)-0.7,abs(r.y)-0.7); } vec3 r=vec3(p.x-14.9,p.y-12.4,p.z-8.6); r.xy=vec2(r.x*0.34+r.y*0.94,r.y*0.34-r.x*0.94); return max(abs(length(r.xz)-4.9)-0.7,abs(r.y)-0.7); }
float pane(vec3 p){ if(p.x<0.0){ vec3 r=vec3(p.x+9.6,p.y-7.5,p.z-8.6); return max(length(r.xz)-4.5,abs(r.y)-0.4); } vec3 r=vec3(p.x-14.9,p.y-12.4,p.z-8.6); r.xy=vec2(r.x*0.34+r.y*0.94,r.y*0.34-r.x*0.94); return max(length(r.xz)-4.5,abs(r.y)-0.3); }
float cloth(vec3 p){ float d=sdEll(p,vec3(8.8,6.6,6.0),vec3(3.6,3.4,2.0)); d=min(d,sdEll(p,vec3(7.6,10.6,1.0),vec3(4.6,3.4,1.4))); return d+1.1*(fbm(p.xy*0.5+p.z*0.4)-0.45); }
float knob(vec3 p){ vec3 q=cl(p); float d=max(length(q.xz-vec2(5.4,16.6))-1.1,abs(q.y-7.9)-0.7); return min(d,sdBox(q,vec3(-4.2,7.7,16.6),vec3(3.2,0.35,1.1),0.1)); }
float model(vec3 p){ return max(min(min(body(p),ring(p)),min(pane(p),min(cloth(p),knob(p)))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.45; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.25+p.y*0.2); gCol=mix(hx(0xcfcdc3),hx(0xa8a598),f); gCol=mix(gCol,hx(0x7a4a2c),0.55*smoothstep(0.6,0.72,fbm(p.xz*vec2(0.7,0.25)+5.0))*smoothstep(12.0,2.0,p.z)); if(ring(p)<=m) gCol=hx(0x8d9292); if(knob(p)<=m) gCol=hx(0x34383a); if(pane(p)<=m) gCol=hx(0x25303a); if(cloth(p)<=m) gCol=mix(hx(0x74808c),hx(0x8b5f55),step(0.52,fbm(p.xy*0.2+2.0))); vec3 q=cl(p); if(body(p)<=m&&length(q.xz-vec2(0.0,8.6))<4.7&&p.y<7.4&&p.y>-2.0) gCol=hx(0x3b3f41); }
`,
  [-19.2, -8.4, -0.1],
  [19.2, 17.8, 23],
  0.4
);
const MBED = of(
  HEAD +
    `
float wood(vec3 p){ float d=sdBox(p,vec3(-19.0,0.0,13.0),vec3(0.9,14.2,12.8),0.5); d=min(d,sdBox(p,vec3(0.6,0.0,3.4),vec3(18.6,12.6,2.6),0.3)); return d; }
float mat(vec3 p){ return sdBox(p,vec3(0.6,0.0,9.4),vec3(18.8,13.0,3.4),1.2); }
float pil(vec3 p){ vec3 q=vec3(p.x+13.4,abs(p.y)-6.3,p.z-13.6); if(p.y>0.0){ q.x-=1.4; q.xy=vec2(q.x*0.94+q.y*0.34,q.y*0.94-q.x*0.34); } return sdEll(q,vec3(0.0),vec3(3.8,5.6,1.7))+0.25*(fbm(p.xy*0.7)-0.4); }
float cover(vec3 p){ float f=fbm(p.xy*0.2+4.0), e=-3.0+5.0*smoothstep(-9.0,9.0,p.y); float d=sdBox(p,vec3(12.0,0.0,10.4),vec3(8.4,13.8,3.4+1.6*(f-0.4)),1.2); float fold=sdEll(p,vec3(1.6+0.24*p.y,0.0,13.6),vec3(4.4,13.2,2.0))+1.4*(fbm(p.xy*0.4+8.0)-0.45); return min(d,fold); }
float model(vec3 p){ return max(min(min(wood(p),mat(p)),min(pil(p),cover(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.8; gReg=99; float m=model(p)+0.04, f=fbm(p.xy*0.35), g=fbm(p.xy*1.5+7.0); gCol=mix(hx(0x6a4a30),hx(0x47301f),fbm(vec2(p.y*0.2,p.z*1.1))); if(mat(p)<=m) gCol=mix(hx(0xcfcabb),hx(0xa8a18e),f); if(pil(p)<=m) gCol=mix(hx(0xd8d4c6),hx(0xb3ac99),g);
  if(cover(p)<=m){ gCol=mix(hx(0x8d5436),hx(0x6b3d29),f); float s=fract(p.x/5.6); if(s<0.24) gCol=mix(hx(0xb08a4c),hx(0x8c6b39),f); }
  if(wood(p)>m) gCol=mix(gCol,mix(hx(0x4a1712),hx(0x2e0f0c),g),0.8*smoothstep(0.62,0.68,fbm(p.xy*0.13+11.0))); gCol*=0.78+0.22*smoothstep(0.0,6.0,p.z); }
`,
  [-20.4, -15.6, -0.1],
  [21.4, 15.6, 26.4],
  0.42
);
const TABLE = of(
  HEAD +
    `
float top(vec3 p){ return sdBox(p,vec3(0.0,0.0,14.8),vec3(16.0,7.4,0.7),0.3); }
float legs(vec3 p){ vec3 q=vec3(abs(p.x)-10.4,p.y,p.z); float d=cylZ(q,vec2(0.0),0.8,0.8,14.4,0.1); d=min(d,sdBox(q,vec3(0.0,0.0,0.7),vec3(1.0,5.4,0.6),0.2)); vec3 r=vec3(abs(p.x)-13.0,abs(p.y)-13.6,p.z); return min(d,sdBox(r,vec3(0.0,0.0,3.8),vec3(0.7,2.4,3.8),0.1)); }
float seat(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-13.6,p.z); return sdBox(q,vec3(0.0,0.0,8.4),vec3(16.0,3.6,0.9),0.5); }
float bits(vec3 p){ float d=cylZ(p,vec2(-7.0,1.6),3.2,15.4,16.0,0.2); d=min(d,cylZ(p,vec2(1.0,-2.8),1.2,15.4,18.0,0.1)); vec3 q=p-vec3(8.4,-0.6,15.8); q.xy=vec2(q.x*0.9+q.y*0.43,q.y*0.9-q.x*0.43); return min(d,sdBox(q,vec3(0.0),vec3(3.4,2.4,0.4),0.1)); }
float model(vec3 p){ return max(min(min(top(p),legs(p)),min(seat(p),bits(p))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(vec2(p.x*0.12,p.y*0.8)+p.z*0.1); gCol=hx(0x5a5e5e); if(top(p)<=m) gCol=mix(hx(0x9c8259),hx(0x775f3e),f); if(seat(p)<=m) gCol=mix(hx(0x7d3a30),hx(0x59271f),fbm(p.xy*0.4)); if(bits(p)<=m) gCol=p.x>4.0?hx(0x47596a):mix(hx(0xd6d2c4),hx(0xb0aa98),f); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-16.6, -17.8, -0.1],
  [16.6, 17.8, 18.4],
  0.36
);
const PEW = of(
  HEAD +
    `
float seat(vec3 p){ float d=sdBox(p,vec3(0.0,1.4,8.6),vec3(36.4,5.0,0.8),0.3); vec3 q=p-vec3(0.0,-4.4,14.0); q.yz=vec2(q.y*0.985+q.z*0.17,q.z*0.985-q.y*0.17); d=min(d,sdBox(q,vec3(0.0),vec3(36.4,0.6,5.4),0.2)); d=min(d,sdBox(p,vec3(0.0,-5.6,19.6),vec3(36.8,1.2,0.7),0.4)); return min(d,sdBox(p,vec3(0.0,-3.2,4.2),vec3(36.0,0.5,4.0),0.1)); }
float ends(vec3 p){ vec3 q=vec3(abs(p.x)-36.8,p.y,p.z); float d=sdBox(q,vec3(0.0,0.4,6.4),vec3(1.0,6.2,6.4),0.3); return min(d,sdBox(q,vec3(0.0,-4.6,13.6),vec3(1.0,2.0,7.8),0.8)); }
float book(vec3 p){ vec3 q=p-vec3(-14.0,2.0,9.9); q.xy=vec2(q.x*0.8+q.y*0.6,q.y*0.8-q.x*0.6); return sdBox(q,vec3(0.0),vec3(1.7,2.4,0.6),0.1); }
float model(vec3 p){ return max(min(min(seat(p),ends(p)),book(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.6; gReg=99; float f=fbm(vec2(p.x*0.09,p.y*0.9+p.z*0.9)); gCol=mix(hx(0x6f4d31),hx(0x442d1c),f); gCol=mix(gCol,hx(0x8a806c),0.4*smoothstep(0.55,0.7,fbm(p.xy*0.25+3.0))*step(8.0,p.z)); if(book(p)<=model(p)+0.04) gCol=hx(0x5c231d); gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
  [-38.2, -7.6, -0.1],
  [38.2, 7.2, 21.8],
  0.44
);
export const ROOMS = {
  st_shelf0: shelf(0, 0),
  st_shelf1: shelf(1, 0),
  st_shelf2: shelf(0, 40),
  st_shelf3: shelf(1, 40),
  st_till: TILL,
  st_washer: WASHER,
  st_mbed: MBED,
  st_table: TABLE,
  st_pew: PEW,
};
