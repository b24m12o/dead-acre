/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the first patient's way to County left behind (src/world/clues.js puts it there): the ambulance's stretcher, its
// straps undone and its sheet dragged half off. In the street's own units (20 to a metre), z up, its head to +x.
import { HEAD, of } from './street.mjs';

const GURNEY = of(
  HEAD +
    `
float frame(vec3 p){ float y=abs(p.y); vec3 q=vec3(p.x,y,p.z);
  float d=sdCap(q,vec3(-19.0,5.8,14.0),vec3(19.0,5.8,14.0),0.6,0.6); d=min(d,sdCap(p,vec3(-19.0,-5.8,14.0),vec3(-19.0,5.8,14.0),0.6,0.6)); d=min(d,sdCap(p,vec3(19.0,-5.8,14.0),vec3(19.0,5.8,14.0),0.6,0.6));
  d=min(d,sdCap(q,vec3(-14.0,5.0,13.5),vec3(10.0,5.0,3.0),0.55,0.55)); d=min(d,sdCap(q,vec3(14.0,5.0,13.5),vec3(-10.0,5.0,3.0),0.55,0.55)); /* the scissor legs */
  d=min(d,sdCap(q,vec3(-14.0,5.0,3.0),vec3(14.0,5.0,3.0),0.5,0.5));
  float r=p.y>0.0?1.0:0.0; d=min(d,sdCap(q,vec3(-6.0,6.6,17.2),vec3(9.0,6.6,17.2),0.4,0.4)); d=min(d,sdCap(q,vec3(-6.0,6.4,14.0),vec3(-6.0,6.6,17.2),0.4,0.4)); d=min(d,sdCap(q,vec3(9.0,6.4,14.0),vec3(9.0,6.6,17.2),0.4,0.4)); /* the side rails */
  return d; }
float wheels(vec3 p){ vec3 q=vec3(abs(p.x)-14.0,abs(p.y)-5.0,p.z-1.9); return max(length(q.xz)-1.9,abs(q.y)-0.7); }
float pad(vec3 p){ float up=max(0.0,p.x-5.0)*0.42; vec3 q=vec3(p.x,p.y,p.z-15.4-up); return sdBox(q,vec3(0.0),vec3(17.6,5.2,1.3),0.9)*0.85; } /* its back raised */
float pillow(vec3 p){ return sdEll(p-vec3(14.0,0.4,21.6),vec3(0.0),vec3(3.4,4.2,1.5)); }
float sheet(vec3 p){ /* over the foot of it and down the near side onto the ground */
  float fold=0.7*sin(p.x*1.1+p.z*0.25)+0.5*sin(p.x*2.3+1.0); float top=sdBox(p,vec3(-9.0,-0.5,16.9+0.25*fold),vec3(8.6,5.8,0.5),0.4);
  float side=sdBox(vec3(p.x+0.25*(p.z-14.0),p.y,p.z),vec3(-9.0,6.6+0.12*(16.0-p.z)+0.35*fold,8.6),vec3(7.2,0.45,8.6),0.4);
  float lie=sdBox(p,vec3(-13.5,12.0+0.6*sin(p.x*0.6),0.5+0.25*fold),vec3(7.6,4.4,0.55),0.4); return min(top,min(side,lie))*0.7; }
float straps(vec3 p){ float d=1e3; for(int i=-1;i<=1;i+=2){ float s=float(i); d=min(d,sdCap(p,vec3(2.0+s*3.6,s*5.6,16.8),vec3(2.5+s*4.4,s*8.4,8.0),0.55,0.45)); } return d; }
float model(vec3 p){ return max(min(min(frame(p),wheels(p)),min(min(pad(p),pillow(p)),min(sheet(p),straps(p)))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xy*0.35+3.0), f=fbm(p.xy*0.9+p.z);
  gCol=mix(hx(0xb9bdbf),hx(0x7f8487),f); if(wheels(p)<=m+0.03) gCol=hx(0x222224); if(pad(p)<=m+0.03) gCol=hx(0x2e4a63)*(0.8+0.4*f); if(pillow(p)<=m+0.03) gCol=hx(0xcfcabb); if(straps(p)<=m+0.03) gCol=hx(0xb5571c);
  bool cloth=sheet(p)<=m+0.03; if(cloth) gCol=hx(0xd6d2c4)*(0.85+0.2*f);
  /* the blood: where his arm lay, and wiped down the sheet as he got up */
  float b=smoothstep(0.42,0.6,w)*(cloth?smoothstep(-19.0,-6.0,p.x)*0.95:pad(p)<=m+0.03||pillow(p)<=m+0.03?smoothstep(8.0,0.0,length(p.xy-vec2(3.0,2.6))):0.0); gCol=mix(gCol,hx(0x3c0a07),clamp(b,0.0,0.92)); }
`,
  [-23, -11, -0.4],
  [23, 18, 25],
  0.5
);
export const STORY = { st_gurney: GURNEY };
