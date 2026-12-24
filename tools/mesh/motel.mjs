/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What stands round the Starlite's pool (src/game/pool.js): the motel's neon sign on its post, its face to +y (the tubes
// themselves are lit in the game); the rails of the pool's ladder, over its edge to -x; and a sun lounger, its head to
// -x. In the street's own units, 20 to a metre.
import { HEAD, of } from './street.mjs';

const SIGN = of(
  HEAD +
    `
float post(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,46.0),vec3(2.3,2.0,46.0),0.3); d=min(d,sdBox(p,vec3(0.0,0.0,0.9),vec3(6.0,5.0,1.0),0.2)); for(int i=0;i<2;i++){ float s=i==0?-1.0:1.0; d=min(d,sdCap(p,vec3(s*2.0,0.0,46.0),vec3(s*24.0,0.0,69.0),0.7,0.7)); } return d; }
float board(vec3 p){ return sdBox(p,vec3(0.0,0.0,84.0),vec3(48.0,3.2,12.5),1.2); }
float rim(vec3 p){ vec2 q=abs(p.xz-vec2(0.0,84.0))-vec2(48.0,12.5); return max(abs(max(q.x,q.y))-0.9,abs(p.y)-3.9); }
float low(vec3 p){ return sdBox(p,vec3(0.0,0.0,61.0),vec3(21.0,2.6,5.4),0.6); }
float star(vec3 p){ vec2 q=p.xz-vec2(0.0,107.0); float a=atan(q.x,q.y), r=length(q), k=abs(mod(a+0.62832,1.25664)-0.62832); float e=r*cos(k)+r*sin(k)*0.95; return max((e-12.5)*0.7,abs(p.y)-2.0); }
float neck(vec3 p){ return sdBox(p,vec3(0.0,0.0,96.0),vec3(1.4,1.4,5.0),0.2); }
float model(vec3 p){ return max(min(min(min(post(p),board(p)),min(rim(p),low(p))),min(star(p),neck(p))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xz*0.07+p.y*0.1), f=fbm(p.xz*0.6+p.y*0.5);
  gCol=mix(hx(0xb9b6a8),hx(0x8f8d80),w)*(0.8+0.35*f);
  if(board(p)<=m+0.05) gCol=mix(hx(0x1f3d48),hx(0x162c36),w)*(0.8+0.4*f);
  if(low(p)<=m+0.05) gCol=mix(hx(0x2a2c30),hx(0x1d1f22),w)*(0.85+0.3*f);
  if(rim(p)<=m+0.05) gCol=hx(0xc9bfa2)*(0.75+0.4*f);
  if(star(p)<=m+0.05) gCol=mix(hx(0xb98a2c),hx(0x8a6520),w)*(0.8+0.4*f);
  float rust=smoothstep(0.56,0.72,fbm(vec2(p.x*0.22+p.y*0.3,p.z*0.07)+5.0)); gCol=mix(gCol,hx(0x5e3a22),0.65*rust); if(p.z<9.0) gCol=mix(gCol,hx(0x4c2e1c),0.7*smoothstep(9.0,2.0,p.z)); }
`,
  [-50.5, -5.8, -0.4],
  [50.5, 5.8, 120.5],
  0.7
);
const LADDER = of(
  HEAD +
    `
float model(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-6.0,p.z); float d=sdCap(q,vec3(7.0,0.0,0.0),vec3(6.0,0.0,14.0),0.75,0.75); d=min(d,sdCap(q,vec3(6.0,0.0,14.0),vec3(1.0,0.0,18.0),0.75,0.75)); d=min(d,sdCap(q,vec3(1.0,0.0,18.0),vec3(-4.0,0.0,14.0),0.75,0.75)); d=min(d,sdCap(q,vec3(-4.0,0.0,14.0),vec3(-5.0,0.0,-6.0),0.75,0.75));
  d=min(d,cylZ(q,vec2(7.0,0.0),1.8,-0.2,0.8,0.2)); return min(d,sdBox(p,vec3(-5.0,0.0,-3.0),vec3(1.4,6.0,0.5),0.2)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(p.xz*0.8+p.y); gCol=mix(hx(0xb4bbbd),hx(0x878f92),f); gCol=mix(gCol,hx(0x6a4630),0.5*smoothstep(0.6,0.75,fbm(p.yz*0.4+2.0))); }
`,
  [-7.5, -8.5, -6.5],
  [9.5, 8.5, 19.5],
  0.45
);
const LOUNGER = of(
  HEAD +
    `
float bed(vec3 p){ float s=abs(fract(p.x*0.42)-0.5)/0.42-0.95; float d=max(max(abs(p.y)-5.6,abs(p.z-6.2)-0.35),max(s,abs(p.x-5.0)-14.0)); vec3 q=p-vec3(-9.0,0.0,6.2); float c=0.80,n=0.60; q=vec3(-q.x*c+q.z*n,q.y,q.x*n+q.z*c); float s2=abs(fract(q.x*0.42)-0.5)/0.42-0.95; return min(d,max(max(abs(q.y)-5.6,abs(q.z)-0.35),max(s2,abs(q.x-7.5)-7.5))); }
float frame(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-6.1,p.z); float d=sdCap(q,vec3(-9.0,0.0,6.2),vec3(19.5,0.0,6.2),0.65,0.65); d=min(d,sdCap(q,vec3(-9.0,0.0,6.2),vec3(-21.0,0.0,15.2),0.65,0.65)); d=min(d,sdCap(q,vec3(16.0,0.0,6.0),vec3(17.0,0.0,0.0),0.65,0.65)); d=min(d,sdCap(q,vec3(-6.0,0.0,6.0),vec3(-8.0,0.0,0.0),0.65,0.65)); d=min(d,sdCap(q,vec3(-16.0,0.0,11.4),vec3(-13.0,0.0,0.0),0.55,0.55)); return min(d,sdCap(p,vec3(-21.0,-6.1,15.2),vec3(-21.0,6.1,15.2),0.65,0.65)); }
float model(vec3 p){ return max(min(bed(p),frame(p)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xy*0.5+p.z); gCol=mix(hx(0xc4c2b4),hx(0x94938a),f); if(bed(p)<=m+0.05) gCol=mix(hx(0x9db3b0),hx(0x6f8583),f); gCol=mix(gCol,hx(0x4a4030),0.5*smoothstep(0.52,0.72,fbm(p.xy*0.17+3.0))); }
`,
  [-22.5, -7.5, -0.4],
  [21, 7.5, 16.5],
  0.45
);
export const MOTEL = { st_starlite: SIGN, st_ladder: LADDER, st_lounger: LOUNGER };
