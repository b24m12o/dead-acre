/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// St. Mary's oxygen (src/game/oxygen.js): a steel bottle, green, its shoulder white, the valve on top, on its foot; and
// the trolley four of them stand on, two by two, a rail round it and a sign on the rail. In the street's own units, 20 to
// a metre, z up. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

const BOTTLE = of(
  HEAD +
    `
float shell(vec3 p){ float l=length(p.xy); float d=cylZ(p,vec2(0.0),3.0,0.0,20.4,0.5); d=min(d,max(length(vec3(p.xy,(p.z-20.2)*1.15))-3.0,20.0-p.z)); return d; }
float valve(vec3 p){ float d=cylZ(p,vec2(0.0),0.95,22.0,24.4,0.15); d=min(d,sdBox(p,vec3(0.0,0.0,25.0),vec3(0.8,0.8,0.9),0.15)); d=min(d,sdCap(p,vec3(0.0,0.0,24.9),vec3(2.1,0.0,24.9),0.45,0.5)); return min(d,cylZ(p,vec2(0.0),1.35,25.8,26.7,0.15)); }
float model(vec3 p){ return min(shell(p),valve(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(vec2(atan(p.y,p.x)*3.0,p.z*0.5)); gCol=mix(hx(0x3f9a5c),hx(0x2b7543),f);
  if(p.z>19.6) gCol=mix(hx(0xe4e6e0),hx(0xc3c7c0),f); if(p.z>9.0&&p.z<13.6&&abs(atan(p.y,p.x))<2.4) gCol=mix(hx(0xe9ebe4),hx(0xcfd3ca),f)*(abs(fract(p.z*0.62)-0.5)<0.16&&p.z>9.8&&p.z<12.9?0.45:1.0);
  gCol=mix(gCol,hx(0x7a5a3c),0.7*smoothstep(0.62,0.74,fbm(vec2(atan(p.y,p.x)*2.0+5.0,p.z*0.3)))); gCol*=0.75+0.25*smoothstep(0.0,3.0,p.z); if(valve(p)<=model(p)+0.02) gCol=p.z>25.7?hx(0x2f3335):hx(0xb99a56); }
`,
  [-3.4, -3.4, -0.2],
  [3.4, 3.4, 27.2],
  0.3
);
// (the sign on its rail faces +y, and reads with +x to the right: the game looks at it with y down the screen)
const TROLLEY = of(
  HEAD +
    `
float bar(vec3 p, vec3 a, vec3 b){ return sdCap(p,a,b,0.5,0.5); }
float frame(vec3 p){ vec3 q=vec3(abs(p.x),abs(p.y),p.z); float d=sdBox(p,vec3(0.0,0.0,2.4),vec3(10.4,9.2,0.4),0.1); d=min(d,bar(q,vec3(10.0,8.8,2.4),vec3(10.0,8.8,16.0)));
  for(int i=0;i<2;i++){ float z=i==0?9.0:16.0; d=min(d,bar(q,vec3(0.0,8.8,z),vec3(10.0,8.8,z))); d=min(d,bar(q,vec3(10.0,0.0,z),vec3(10.0,8.8,z))); }
  d=min(d,min(bar(p,vec3(-10.0,-8.8,16.0),vec3(-14.6,-6.0,20.0)),bar(p,vec3(-10.0,8.8,16.0),vec3(-14.6,6.0,20.0)))); return min(d,bar(p,vec3(-14.6,-6.0,20.0),vec3(-14.6,6.0,20.0))); }
float wheels(vec3 p){ vec3 q=vec3(abs(p.x)-7.6,abs(p.y)-7.8,p.z-1.3); return max(length(q.xz)-1.3,abs(q.y)-0.6); }
float board(vec3 p){ return sdBox(p,vec3(0.0,9.6,12.4),vec3(7.6,0.25,3.6),0.1); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.0,1.0)); }
float o2(vec2 p){ float d=abs(length((p-vec2(-2.4,0.2))*vec2(1.0,0.82))-1.9)-0.42; vec2 q=p-vec2(1.6,-2.3); d=min(d,min(min(seg(q,vec2(0.0,2.9),vec2(1.6,3.2)),seg(q,vec2(1.6,3.2),vec2(1.7,1.9))),min(seg(q,vec2(1.7,1.9),vec2(0.0,0.0)),seg(q,vec2(0.0,0.0),vec2(2.0,0.0))))-0.36); return d; }
float model(vec3 p){ return max(min(min(frame(p),wheels(p)),board(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xz*0.6+p.y); gCol=mix(hx(0xb9bdb8),hx(0x8a8f8c),f); if(wheels(p)<=m+0.03) gCol=hx(0x222426); if(board(p)<=m+0.05){ gCol=hx(0x2f9a56); if(o2(vec2(p.x,p.z-12.4))<0.0) gCol=hx(0xf2f4ee); if(max(abs(p.x)-7.0,abs(p.z-12.4)-3.0)>0.0) gCol=hx(0xf2f4ee); } gCol=mix(gCol,hx(0x7a5136),0.6*smoothstep(0.62,0.75,fbm(p.xy*0.4+p.z*0.3+3.0))); }
`,
  [-15.4, -9.8, -0.1],
  [11, 10.2, 21],
  0.34
);
export const OXYGEN = { st_oxy: BOTTLE, st_oxytr: TROLLEY };
