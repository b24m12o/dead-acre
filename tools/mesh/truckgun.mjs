/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the truck's machine gun stands on (src/game/truckgun.js): a round steel floor that turns in the track on the
// truck's roof (vehicles.mjs: v_rig), and you with it. From its front edge a braced post leans out to the pin the gun
// sits on (the gun itself is the Guard's: guardpost.mjs st_hmg), a shield either side of the barrel with a port for the
// gun's lamp, and by your right foot the bin its belt runs up from. About the middle of the floor, the gun's way +x, z up
// off the roof, 20 to a metre. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

const MOUNT = of(
  HEAD +
    `
float deck(vec3 p){ float r=length(p.xy); float d=max(r-17.3,abs(p.z+0.1)-0.5); d=min(d,max(abs(r-16.6)-0.7,abs(p.z-0.4)-0.6)); vec2 q=abs(fract(p.xy/4.2)-0.5)*4.2; return min(d,max(max(abs(q.x-q.y)-0.35,abs(p.z-0.4)-0.3),r-15.4)); } /* treadplate, a kerb round it */
float post(vec3 p){ float d=sdCap(p,vec3(13.6,0.0,0.6),vec3(25.0,0.0,19.0),2.1,1.7); vec3 q=vec3(p.x,abs(p.y),p.z); d=min(d,sdCap(q,vec3(8.0,12.0,0.8),vec3(23.6,1.2,16.4),1.0,0.9)); d=min(d,sdBox(q,vec3(8.0,12.0,0.7),vec3(1.8,1.8,0.5),0.2)); d=min(d,sdBox(p,vec3(13.4,0.0,0.8),vec3(3.2,3.2,0.6),0.2));
  d=min(d,sdBox(q,vec3(25.0,1.9,21.6),vec3(2.2,0.5,2.2),0.2)); return min(d,sdBox(p,vec3(25.0,0.0,19.6),vec3(2.6,2.4,0.8),0.2)); }
float sx(float y){ return 34.0-0.32*max(0.0,abs(y)-3.0); }
float shield(vec3 p){ float ay=abs(p.y); float d=max((abs(p.x-sx(p.y))-0.6)*0.95,max(ay-14.6,abs(p.z-23.0)-9.6)); d=max(d,(ay+(p.z-23.0)*0.55)-17.2); d=max(d,(ay-(p.z-23.0)*0.55)-17.2); /* its corners cut off */
  d=max(d,-max(ay-2.0,22.6-p.z)); d=max(d,-(length(p.yz-vec2(-4.0,26.0))-2.5)); /* the slot for the barrel and its sight, the lamp's port */
  d=min(d,max(abs(length(p.yz-vec2(-4.0,26.0))-2.8)-0.5,abs(p.x-sx(-4.0))-1.0)); vec3 q=vec3(p.x,ay,p.z); d=min(d,sdCap(q,vec3(25.6,2.2,20.4),vec3(33.0,4.6,18.0),0.8,0.8)); 
  vec2 b=abs(abs(vec2(ay-8.6,p.z-23.0))-vec2(4.2,6.6)); return min(d,length(vec3(p.x-sx(p.y)-0.6,b))-0.7); }
float bin(vec3 p){ float d=sdBox(p,vec3(5.0,11.0,4.4),vec3(4.8,2.9,4.0),0.3); return min(d,sdBox(p,vec3(5.0,11.0,8.8),vec3(5.1,3.2,0.5),0.2)); }
vec3 bz(float t){ vec3 a=vec3(8.0,10.6,9.0), b=vec3(15.0,12.0,18.0), c=vec3(26.6,8.8,21.6); return mix(mix(a,b,t),mix(b,c,t),t); }
float belt(vec3 p){ float d=1e3; for(int i=0;i<8;i++) d=min(d,sdCap(p,bz(float(i)/8.0),bz(float(i+1)/8.0),1.1,1.1)); return d; }
float model(vec3 p){ return min(min(deck(p),post(p)),min(shield(p),min(bin(p),belt(p)))); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(p.xy*0.5+p.z*0.6), w=fbm(p.yz*0.32+p.x*0.2+5.0);
  gCol=mix(hx(0x4c4f50),hx(0x35383a),f); if(deck(p)<=m) gCol=mix(gCol,hx(0x6b6862),0.6*smoothstep(12.0,3.0,length(p.xy)))*(0.85+0.3*f); /* worn where he stands */
  if(shield(p)<=m){ gCol=mix(hx(0x6a7048),hx(0x50563a),f); gCol=mix(gCol,hx(0x7a4a2c),0.7*smoothstep(0.58,0.7,w)); }
  if(bin(p)<=m) gCol=mix(hx(0x59653a),hx(0x414b2b),f); if(belt(p)<=m&&belt(p)<bin(p)-0.05) gCol=fract((p.x+p.z)*0.42)<0.55?hx(0xb88a3c):hx(0x6a5124); }
`,
  [-18.5, -18.5, -1],
  [36, 18.5, 34],
  0.6
);
export const TRUCKGUN = { st_tgmount: { ...MOUNT, ERR: 0.13 } };
