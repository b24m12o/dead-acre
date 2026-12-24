/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Mill River's drawbridge (src/game/drawbridge.js works it, src/world/layouts.js puts it there): half of the span that
// opens, hinged at x = 0 and reaching +x, its road on top at z = 0 (made at half its size: it is as wide as Route 9);
// the arm of a crossing gate, from its pivot along +x, and the post it swings on; a length of the railing; and the
// tender's house, its front (the box that works the span) to +y. The rest in the street's own units, 20 to a metre.
import { HEAD, of } from './street.mjs';

const LEAF = of(
  HEAD +
    `
float deck(vec3 p){ float d=sdBox(p,vec3(30.0,0.0,-1.1),vec3(30.0,90.0,1.1),0.15); d-=0.16*step(0.0,p.z+0.4)*step(abs(p.y),69.0)*step(0.5,fract(p.x*0.5)); return d; }
float walk(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); return sdBox(q,vec3(30.0,80.0,0.5),vec3(30.0,10.0,0.7),0.2); }
float girder(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float h=mix(9.0,3.4,clamp(p.x/60.0,0.0,1.0)); float web=max(abs(q.y-88.6)-0.45,abs(p.z+h*0.5+0.5)-h*0.5); web=max(web,abs(p.x-30.0)-30.0);
  float fl=max(max(abs(q.y-88.2)-1.7,abs(p.z+h+0.6)-0.45),abs(p.x-30.0)-30.0); float ribs=max(max(abs(q.y-88.9)-1.2,abs(p.z+h*0.5+0.5)-h*0.5),max(abs(fract(p.x/7.5)-0.5)*7.5-0.35,abs(p.x-30.0)-30.0));
  float mid=1e3; for(int i=0;i<4;i++) mid=min(mid,max(max(abs(q.y-8.0-float(i)*21.0)-0.7,abs(p.z+h*0.5+1.4)-h*0.5),abs(p.x-30.0)-29.6)); return min(min(web,fl),min(ribs,mid)); }
float rails(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sdCap(q,vec3(1.0,88.6,8.6),vec3(59.0,88.6,8.6),0.55,0.55); d=min(d,sdCap(q,vec3(1.0,88.6,5.2),vec3(59.0,88.6,5.2),0.38,0.38));
  vec3 r=vec3(abs(fract(p.x/9.8)-0.5)*9.8,q.y-88.6,p.z-4.6); return min(d,max(max(r.x-0.5,abs(r.y)-0.6),max(abs(r.z)-4.2,abs(p.x-30.0)-29.0))); }
float teeth(vec3 p){ return max(max(abs(p.y)-68.0,abs(p.z+0.6)-0.5),max(abs(p.x-60.6)-0.9,abs(fract(p.y*0.22)-0.5)/0.22-1.2)); } /* the fingers the two halves lock with */
float model(vec3 p){ return min(min(deck(p),walk(p)),min(min(girder(p),rails(p)),teeth(p))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xy*0.12), f=fbm(p.xy*0.6+p.z), ay=abs(p.y);
  gCol=mix(hx(0x3b4044),hx(0x2b2f33),w)*(0.8+0.4*f); /* open steel grating, worn dark */
  if(p.z>-0.3&&deck(p)<=m+0.05){ if(abs(ay-1.6)<0.75) gCol=mix(hx(0xb08a22),gCol,0.35*f); if(ay>66.6&&ay<68.4) gCol=mix(hx(0xb8b4a6),gCol,0.4*f); if(abs(ay-34.0)<0.8&&fract(p.x/30.0)<0.45) gCol=mix(hx(0xb8b4a6),gCol,0.4*f);
    if(p.x>55.0||p.x<3.0) gCol=mix(hx(0xc79a1e),hx(0x17181a),step(0.5,fract((p.y+p.x*1.4)/11.0)))*(0.75+0.4*f); }
  if(walk(p)<=m+0.05) gCol=mix(hx(0x6d6f6c),hx(0x565955),w)*(0.8+0.35*f);
  if(min(girder(p),teeth(p))<=m+0.05) gCol=mix(hx(0x4d6b62),hx(0x39514b),w)*(0.8+0.35*f); /* bridge green */
  if(rails(p)<=m+0.05) gCol=mix(hx(0x5b7d72),hx(0x42605a),w);
  gCol=mix(gCol,hx(0x5e3a22),0.7*smoothstep(0.56,0.74,fbm(p.xy*0.21+p.z*0.3+7.0))*(walk(p)<=m+0.05?0.4:1.0)); }
`,
  [-1, -91, -11],
  [62.5, 91, 10.5],
  0.85
);
const ARM = of(
  HEAD +
    `
float beam(vec3 p){ float t=clamp(p.x/120.0,0.0,1.0); return max(max(abs(p.y)-mix(1.0,0.7,t),abs(p.z)-mix(2.3,1.3,t)),abs(p.x-59.0)-61.0)-0.2; }
float weight(vec3 p){ return min(sdBox(p,vec3(-9.0,0.0,0.0),vec3(5.0,2.6,4.2),0.5),cylZ(p.xzy,vec2(0.0),2.6,-2.0,2.0,0.3)); }
float lens(vec3 p){ float d=1e3; for(int i=0;i<3;i++) d=min(d,length(p-vec3(28.0+float(i)*42.0,0.0,3.2-float(i)*0.3))-1.3); return d; }
float model(vec3 p){ return min(min(beam(p),weight(p)),lens(p)); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xz*0.7+p.y); gCol=mix(hx(0xa8221a),hx(0xd8d4c8),step(0.5,fract((p.x+p.z*0.6)/18.0)))*(0.8+0.35*f);
  if(weight(p)<=m+0.05) gCol=hx(0x4a4d4e)*(0.8+0.4*f); if(lens(p)<=m+0.05) gCol=hx(0x8c1410); }
`,
  [-15.5, -4, -5.5],
  [121.5, 4, 5.5],
  0.7
);
const POST = of(
  HEAD +
    `
float base(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,2.0),vec3(8.0,8.0,2.2),0.6); d=min(d,sdBox(p,vec3(0.0,0.0,14.0),vec3(4.6,4.6,11.0),0.8)); return d; }
float mast(vec3 p){ float d=cylZ(p,vec2(-9.0,0.0),1.1,2.0,44.0,0.2); d=min(d,sdCap(p,vec3(-9.0,-7.0,37.0),vec3(-9.0,7.0,37.0),0.8,0.8)); vec3 q=vec3(p.x+8.0,abs(p.y)-7.0,p.z-37.0); d=min(d,max(length(q.yz)-3.6,abs(q.x)-1.4)); return min(d,max(length(p.yz-vec2(0.0,44.5))-2.6,abs(p.x+9.0)-2.4)); }
float model(vec3 p){ return max(min(base(p),mast(p)),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), f=fbm(p.xy*0.6+p.z*0.4); gCol=p.z<4.4?hx(0x8b8980):mix(hx(0x9aa09c),hx(0x74796f),f); if(mast(p)<=m+0.05) gCol=hx(0x34383a); vec3 q=vec3(p.x+8.0,abs(p.y)-7.0,p.z-37.0); if(length(q)<3.0) gCol=hx(0x7c120e);
  gCol*=0.8+0.35*f; gCol=mix(gCol,hx(0x5e3a22),0.5*smoothstep(0.58,0.75,fbm(p.yz*0.3+p.x*0.2+3.0))); }
`,
  [-13, -12, -0.4],
  [9, 12, 48],
  0.6
);
const RAIL = of(
  HEAD +
    `
float model(vec3 p){ float d=sdCap(p,vec3(-40.0,0.0,17.2),vec3(40.0,0.0,17.2),1.1,1.1); d=min(d,sdCap(p,vec3(-40.0,0.0,10.4),vec3(40.0,0.0,10.4),0.75,0.75)); d=min(d,sdBox(p,vec3(0.0,0.0,1.6),vec3(40.0,2.6,1.8),0.3));
  vec3 q=vec3(abs(fract(p.x/20.0)-0.5)*20.0,p.y,p.z-9.0); d=min(d,max(max(10.0-q.x-1.1,abs(q.y)-1.3),abs(q.z)-9.4)); q.x=abs(fract(p.x/5.0)-0.5)*5.0; d=min(d,max(max(q.x-0.42,abs(q.y)-0.42),max(p.z-10.4,2.0-p.z))); return max(d,abs(p.x)-40.0); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float w=fbm(p.xz*0.15), f=fbm(p.xz*0.8+p.y); gCol=p.z<3.6?hx(0x86847a):mix(hx(0x5b7d72),hx(0x42605a),w); gCol*=0.78+0.4*f; gCol=mix(gCol,hx(0x5e3a22),0.65*smoothstep(0.55,0.72,fbm(p.xz*0.3+5.0))*step(3.6,p.z)); }
`,
  [-40.5, -3.5, -0.4],
  [40.5, 3.5, 19],
  0.62
);
const TENDER = of(
  HEAD +
    `
float roofZ(vec3 p){ vec2 q=abs(p.xy)-vec2(26.0,0.0); q.x=max(q.x,0.0); return 72.0-0.62*max(q.y,length(vec2(q.x,0.0))); }
float walls(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,24.0),vec3(48.0,32.0,24.0),0.3); d-=0.35*(0.5-fract(p.z*0.3))*step(5.0,p.z); return d*0.9; }
float panes(vec3 p){ /* the band of windows he watched the river from: three on the front, two on each side */
  float d=1e3; for(int i=-1;i<=1;i++) d=min(d,sdBox(p,vec3(float(i)*27.0-2.0,32.4,33.0),vec3(10.4,1.6,7.0),0.1)); vec3 q=vec3(abs(p.x)-48.4,abs(p.y)-14.0,p.z-33.0); return min(d,sdBox(q,vec3(0.0),vec3(1.6,9.0,7.0),0.1)); }
float frames(vec3 p){ float d=1e3; for(int i=-1;i<=1;i++){ vec3 q=p-vec3(float(i)*27.0-2.0,32.6,33.0); float o=max(max(abs(q.x)-12.0,abs(q.z)-8.6),abs(q.y)-1.0); d=min(d,min(max(o,-max(abs(q.x)-10.2,abs(q.z)-6.8)),max(max(abs(q.x)-0.6,abs(q.z)-7.0),abs(q.y)-1.0))); }
  vec3 q=vec3(abs(p.x)-48.6,abs(p.y)-14.0,p.z-33.0); float o=max(max(abs(q.y)-10.6,abs(q.z)-8.6),abs(q.x)-1.0); return min(d,max(o,-max(abs(q.y)-8.8,abs(q.z)-6.8))); }
float roof(vec3 p){ float d=max(p.z-roofZ(p),max(abs(p.x)-56.0,abs(p.y)-40.0)); d=max(d,roofZ(p)-3.0-p.z); d=max(d,46.0-p.z); return d*0.8; }
float bits(vec3 p){ float d=sdBox(p,vec3(-30.0,-10.0,68.0),vec3(4.4,4.4,11.0),0.3); /* the stove's chimney */ d=min(d,cylZ(p,vec2(24.0,8.0),1.0,62.0,82.0,0.2)); vec3 q=p-vec3(24.0,8.0,82.0); d=min(d,max(length(q.xz)-(2.0+max(0.0,q.y)*0.42),abs(q.y-4.0)-8.0)); /* the horn */
  d=min(d,sdBox(p,vec3(38.0,34.6,22.0),vec3(6.2,2.6,8.6),0.4)); d=min(d,sdCap(p,vec3(38.0,34.0,13.0),vec3(38.0,34.0,0.0),1.0,1.0)); d=min(d,sdCap(p,vec3(44.6,37.0,20.0),vec3(47.4,38.4,27.0),0.8,0.8)); /* the box that works the span, and its lever */ 
  return min(d,sdBox(p,vec3(0.0,0.0,1.6),vec3(51.0,35.0,2.0),0.4)); }
float model(vec3 p){ float d=max(walls(p),-panes(p)); return max(min(min(d,frames(p)),min(roof(p),bits(p))),-p.z-0.3); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p), w=fbm(p.xz*0.1+p.y*0.08), f=fbm(p.xz*0.6+p.y*0.5);
  gCol=mix(hx(0x9fae9f),hx(0x7f8f82),w)*(0.8+0.35*f); gCol*=0.82+0.3*step(0.18,fract(p.z*0.3)); gCol=mix(gCol,hx(0x6b6250),0.55*smoothstep(0.55,0.75,fbm(vec2(p.x*0.3+p.y*0.3,p.z*0.07)))); /* its boards, the paint gone in streaks */
  if(panes(p)<0.35) gCol=hx(0xc9a25a)*0.85; if(frames(p)<=m+0.05) gCol=hx(0xc8c6b8)*(0.8+0.3*f);
  if(roof(p)<=m+0.05){ gCol=mix(hx(0x6a3a30),hx(0x4c2b25),w)*(0.75+0.45*f); gCol*=0.8+0.3*step(0.25,fract((p.z+0.3*h21(floor(p.xy*0.12)))*0.42)); }
  if(bits(p)<=m+0.05){ gCol=p.z<4.0?hx(0x8b8980)*(0.8+0.3*f):p.z>56.0&&p.x<-20.0?mix(hx(0x7a4334),hx(0x5a332a),f):p.z>56.0?hx(0x4a4d4e):p.x>43.8&&p.y>36.0?hx(0xb52a1c):hx(0xc79a1e)*(0.75+0.35*f); }
  gCol*=0.6+0.4*smoothstep(0.0,10.0,p.z); }
`,
  [-57, -41, -0.4],
  [57, 47, 88],
  0.85
);
export const BRIDGE = { st_leaf: LEAF, st_arm: ARM, st_armpost: POST, st_rail: RAIL, st_tender: TENDER };
