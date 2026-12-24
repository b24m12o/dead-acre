/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The branch pipe on the end of the fire station's hose (src/game/hose.js): a pistol grip under it, the lever over it
// that opens it, its rubber bumper at the front, the hose's coupling at the back. About its grip, the water going out
// to +x. In the street's own units, 20 to a metre, z up. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

const NOZZLE = of(
  HEAD +
    `
float tubeX(vec3 p, float r, float a, float b){ return max(length(p.yz)-r,max(a-p.x,p.x-b)); }
float brass(vec3 p){ float d=tubeX(p,1.75,-7.2,-4.0); vec3 q=vec3(p.x+5.6,abs(p.y)-2.0,p.z); return min(d,sdBox(q,vec3(0.0),vec3(0.8,0.5,0.6),0.15)); }
float body(vec3 p){ float d=tubeX(p,1.25,-4.2,6.2); d=min(d,length(p-vec3(-1.4,0.0,0.0))-1.95); return min(d,tubeX(p,1.5,2.4,4.6)); }
float bumper(vec3 p){ float r=mix(1.5,2.35,smoothstep(5.8,9.8,p.x)); float d=max(length(p.yz)-r,max(5.8-p.x,p.x-10.2)); return max(d,-max(length(p.yz)-1.25,8.6-p.x)); }
float grip(vec3 p){ return sdCap(p,vec3(-1.4,0.0,-1.6),vec3(-2.9,0.0,-6.0),0.95,1.05); }
float bale(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,vec3(-1.4,2.0,0.0),vec3(-3.6,1.7,3.6),0.42,0.42); return min(d,sdCap(q,vec3(-3.6,0.0,3.6),vec3(-3.6,1.7,3.6),0.5,0.5)); }
float model(vec3 p){ return min(min(min(brass(p),body(p)),bumper(p)),min(grip(p),bale(p))); }
void attrs(vec3 p){ gPart=0; gU=0.35; gReg=99; float m=model(p)+0.03, f=fbm(p.xz*0.9+p.y);
  gCol=mix(hx(0xb03226),hx(0x7c231b),f); if(p.x>2.3&&p.x<4.7) gCol=mix(hx(0xc3c7c8),hx(0x8d9293),f);
  if(brass(p)<=m) gCol=mix(hx(0xc79a4a),hx(0x8a6630),f); if(bumper(p)<=m||grip(p)<=m) gCol=hx(0x202224)*(0.8+0.5*f); if(bale(p)<=m) gCol=mix(hx(0xb9bdbf),hx(0x7d8284),f);
  gCol*=0.82+0.3*fbm(p.xy*0.5+3.0); }
`,
  [-7.8, -2.9, -7.3],
  [10.6, 2.9, 4.6],
  0.26
);
export const HOSEGEAR = { st_nozzle: NOZZLE };
