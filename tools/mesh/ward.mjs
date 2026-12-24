/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// what's inside St. Mary's (src/world/layouts.js clinic): the ward's beds, made up with a drip beside one kind and
// stripped and bled on in the other, a cabinet by each; the lobby's seats, four on a beam; and its front desk, with the
// lantern somebody left burning on it, and another on the ward's floor. In the street's own units, 20 to a metre, z up. A bed's head is at -x, the seats
// and the desk face +y. Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

// v: 0 made up, 1 stripped
const bed = v =>
  of(
    HEAD +
      `
float frame(vec3 p){ vec3 q=vec3(abs(p.x),abs(p.y),p.z); float d=sdBox(p,vec3(0.0,0.0,8.4),vec3(18.8,8.2,0.55),0.2); d=min(d,sdCap(q,vec3(15.0,7.2,1.6),vec3(13.0,7.2,8.2),0.55,0.55)); return min(d,sdBox(p,vec3(0.0,0.0,5.2),vec3(13.0,1.2,0.6),0.2)); }
float wheels(vec3 p){ vec3 q=vec3(abs(p.x)-15.0,abs(p.y)-7.2,p.z-1.2); return max(length(q.xz)-1.2,abs(q.y)-0.55); }
float boards(vec3 p){ float d=sdBox(p,vec3(-19.0,0.0,14.6),vec3(0.55,8.4,5.6),0.5); return min(d,sdBox(p,vec3(19.0,0.0,12.4),vec3(0.55,8.4,3.8),0.5)); }
float rails(vec3 p){ float s=${v ? '-p.y' : 'abs(p.y)'}; vec3 q=vec3(p.x,s,p.z); float d=min(sdCap(q,vec3(-13.0,9.0,17.4),vec3(2.0,9.0,17.4),0.4,0.4),sdCap(q,vec3(-13.0,9.0,14.6),vec3(2.0,9.0,14.6),0.32,0.32)); for(int i=0;i<3;i++){ float x=-13.0+7.5*float(i); d=min(d,sdCap(q,vec3(x,9.0,8.4),vec3(x,9.0,17.4),0.36,0.36)); } return d; }
float mattress(vec3 p){ return sdBox(p,vec3(0.0,0.0,11.2),vec3(17.9,8.2,2.1),0.9); }
float pillow(vec3 p){ vec3 q=p-${v ? 'vec3(-11.6,2.4,14.2); float a=0.5; q.xy=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a))' : 'vec3(-13.0,0.0,14.2)'}; return sdEll(q,vec3(0.0),vec3(3.7,6.3,1.5))+0.12*fbm(q.xy*0.8); }
float cover(vec3 p){ ${
        v
          ? 'vec3 q=p-vec3(12.4,-1.6,13.6); return sdEll(q,vec3(0.0),vec3(6.2,7.4,2.3))+1.5*(fbm(p.xy*0.42)-0.4)+0.5*(fbm(p.yz*0.9)-0.5);'
          : 'float f=fbm(p.xy*0.22+2.0), h=fbm(vec2(p.x*0.55,p.z*0.12)); float lip=smoothstep(-7.6,-5.4,p.x)-smoothstep(-5.4,-3.2,p.x); float d=sdBox(p,vec3(6.0,0.0,11.6),vec3(12.4,8.8+0.9*(h-0.4),2.6+1.1*(f-0.4)+0.7*lip),1.0); return min(d,max(sdBox(p,vec3(6.0,8.9,9.4),vec3(11.8,0.35+0.5*h,3.4+1.8*(fbm(vec2(p.x*0.16,3.0))-0.5)),0.3),-20.0));'
      } }
float cabinet(vec3 p){ float d=sdBox(p,vec3(-14.6,-14.6,6.6),vec3(4.4,4.4,6.2),0.35); return max(d,-min(sdBox(p,vec3(-10.0,-14.6,9.6),vec3(0.35,3.7,1.8),0.1),sdBox(p,vec3(-10.0,-14.6,4.2),vec3(0.35,3.7,2.8),0.1))); }
float cup(vec3 p){ float d=cylZ(p,vec2(-13.0,-13.2),0.9,12.6,15.0,0.1); return min(d,sdBox(p,vec3(-16.0,-15.8,13.2),vec3(1.9,1.3,0.35),0.1)); }
float drip(vec3 p){ ${
        v
          ? 'return 99.0;'
          : 'vec2 c=vec2(-15.0,14.0); float d=cylZ(p,c,0.42,1.0,35.0,0.1); for(int i=0;i<5;i++){ float a=1.2566*float(i)+0.4; d=min(d,sdCap(p,vec3(c,1.8),vec3(c+4.6*vec2(cos(a),sin(a)),0.8),0.42,0.42)); } return min(d,sdCap(p,vec3(c.x-3.0,c.y,34.8),vec3(c.x+3.0,c.y,34.8),0.36,0.36));'
      } }
float bag(vec3 p){ ${v ? 'return 99.0;' : 'return min(sdBox(p,vec3(-12.4,14.0,30.6),vec3(1.7,0.7,3.0),0.6),sdCap(p,vec3(-12.4,14.0,27.6),vec3(-9.0,8.6,17.0),0.24,0.24));'} }
float model(vec3 p){ float d=min(min(frame(p),wheels(p)),min(boards(p),rails(p))); d=min(d,min(min(mattress(p),pillow(p)),cover(p))); return max(min(d,min(min(cabinet(p),cup(p)),min(drip(p),bag(p)))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.8; gReg=99; float m=model(p)+0.04, f=fbm(p.xy*0.35+p.z*0.2), g=fbm(p.xy*1.6+7.0);
  gCol=mix(hx(0xaeb3b1),hx(0x858b8a),f); if(wheels(p)<=m) gCol=hx(0x26282a);
  if(boards(p)<=m) gCol=mix(hx(0xc7bda6),hx(0xa3987f),f);
  if(mattress(p)<=m) gCol=mix(hx(0x7d93a0),hx(0x64798a),f)${v ? '' : '*0.0+mix(hx(0xd6d6cd),hx(0xb4b4aa),f)'};
  if(pillow(p)<=m) gCol=mix(hx(0xdcdcd3),hx(0xb9b7aa),g);
  if(cover(p)<=m) gCol=${v ? 'mix(hx(0xcfcfc6),hx(0x9d9c92),g)' : 'mix(hx(0x5f8f97),hx(0x47727b),0.6*f+0.4*g)*1.0; if(cover(p)<=m&&p.x<-3.4) gCol=mix(hx(0xdadad2),hx(0xbdbcb2),g)'};
  if(cabinet(p)<=m) gCol=mix(hx(0xb8ad95),hx(0x94896f),f); if(cup(p)<=m) gCol=p.z>13.7?hx(0xe6e8e6):hx(0x8a3b30);
  if(bag(p)<=m) gCol=mix(hx(0xd8dccb),hx(0xb9c4b0),smoothstep(28.0,32.0,p.z));
  float b=smoothstep(${v ? '0.52,0.6' : '0.6,0.67'},fbm(p.xy*0.16+vec2(${v ? '3.7,1.3' : '9.0,4.0'})))*step(9.0,p.z)*step(abs(p.y),9.9)${v ? '' : '*0.6'};
  if(mattress(p)<=m||cover(p)<=m||pillow(p)<=m) gCol=mix(gCol,mix(hx(0x4a1712),hx(0x2e0f0c),g),0.86*b);
  gCol*=0.8+0.2*smoothstep(0.0,6.0,p.z); }
`,
    [-19.8, -19.4, -0.1],
    [19.8, 19.2, v ? 20.6 : 35.6],
    0.4
  );
const SEATS = of(
  HEAD +
    `
float cell(float x){ return x-10.4*clamp(floor(x/10.4),-2.0,1.0)-5.2; }
float shellS(vec3 p){ vec3 q=vec3(cell(p.x),p.y,p.z); float d=sdBox(q,vec3(0.0,0.6-0.0,9.0),vec3(4.5,4.6,0.45),0.4); q.y+=5.6+(q.z-13.0)*0.18; return min(d,max(sdBox(q,vec3(0.0,0.0,13.6),vec3(4.5,0.45,4.8),0.4),-99.0)); }
float metal(vec3 p){ float d=sdBox(p,vec3(0.0,0.0,7.4),vec3(20.4,0.8,0.8),0.15); vec3 q=vec3(abs(p.x)-15.6,p.y,p.z); d=min(d,sdBox(q,vec3(0.0,0.0,4.0),vec3(0.7,0.7,3.6),0.1)); d=min(d,sdBox(q,vec3(0.0,0.0,0.7),vec3(0.8,6.4,0.6),0.2)); float x=p.x-10.4*clamp(floor(p.x/10.4+0.5),-1.0,1.0); vec3 r=vec3(x,p.y,p.z); return min(d,min(sdCap(r,vec3(0.0,-3.0,12.6),vec3(0.0,3.4,12.6),0.42,0.42),sdCap(r,vec3(0.0,0.0,7.4),vec3(0.0,0.0,12.6),0.36,0.36))); }
float model(vec3 p){ return max(min(shellS(p),metal(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=fbm(p.xy*0.4+p.z*0.3); gCol=mix(hx(0x8e9392),hx(0x6b706f),f); if(shellS(p)<=model(p)+0.04){ gCol=mix(hx(0x3f6f86),hx(0x2f566a),f); gCol=mix(gCol,hx(0x8b8a80),0.5*smoothstep(0.55,0.7,fbm(p.xy*0.9+4.0))); } }
`,
  [-20.8, -8.4, -0.1],
  [20.8, 6.8, 19],
  0.36
);
const DESK = of(
  HEAD +
    `
float body(vec3 p){ float d=sdBox(p,vec3(0.0,7.0,10.6),vec3(38.0,1.6,10.4),0.2); vec3 q=vec3(abs(p.x),p.y,p.z); d=min(d,sdBox(q,vec3(36.6,-1.6,7.4),vec3(1.4,9.6,7.2),0.2)); return min(d,sdBox(q,vec3(19.0,-3.0,6.8),vec3(6.0,6.6,6.6),0.2)); }
float top(vec3 p){ return min(sdBox(p,vec3(0.0,6.8,21.5),vec3(39.0,3.6,0.7),0.25),sdBox(p,vec3(0.0,-2.4,14.6),vec3(37.6,8.2,0.6),0.2)); }
float screen(vec3 p){ vec3 q=p-vec3(-13.0,-1.0,20.6); float a=0.35; q.xy=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a)); float d=sdBox(q,vec3(0.0),vec3(5.6,0.6,3.6),0.25); d=min(d,sdBox(q,vec3(0.0,0.8,-4.0),vec3(0.8,0.5,2.2),0.1)); return min(d,min(sdBox(q,vec3(0.0,0.6,-5.2),vec3(3.0,2.0,0.3),0.1),sdBox(q,vec3(0.4,-4.4,-5.1),vec3(4.8,1.6,0.35),0.1))); }
float papers(vec3 p){ float d=sdBox(p,vec3(8.0,-3.0,15.5),vec3(3.0,3.8,0.35+0.25*fbm(p.xy)),0.05); vec3 q=p-vec3(16.4,-4.0,15.3); q.xy=vec2(q.x*0.9+q.y*0.43,q.y*0.9-q.x*0.43); d=min(d,sdBox(q,vec3(0.0),vec3(2.8,3.8,0.14),0.05)); q=p-vec3(-27.0,6.6,22.35); q.xy=vec2(q.x*0.96-q.y*0.28,q.y*0.96+q.x*0.28); return min(d,sdBox(q,vec3(0.0),vec3(3.8,2.6,0.12),0.05)); }
float lampB(vec3 p){ vec2 c=vec2(25.0,6.6); float d=min(cylZ(p,c,1.9,22.2,23.6,0.2),cylZ(p,c,1.7,27.8,29.0,0.3)); vec3 q=vec3(p.xy-c,p.z); q.x=abs(q.x); return min(d,min(sdCap(q,vec3(1.7,0.0,23.2),vec3(1.7,0.0,28.4),0.22,0.22),min(sdCap(q,vec3(1.7,0.0,28.4),vec3(1.2,0.0,31.2),0.2,0.2),sdCap(q,vec3(1.2,0.0,31.2),vec3(0.0,0.0,31.6),0.2,0.2)))); }
float glass(vec3 p){ return cylZ(p,vec2(25.0,6.6),1.35,23.5,28.0,0.3); }
float model(vec3 p){ return max(min(min(body(p),top(p)),min(min(screen(p),papers(p)),min(lampB(p),glass(p)))),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float m=model(p)+0.04, f=fbm(p.xz*0.3+p.y*0.2); gCol=mix(hx(0xc4bca6),hx(0xa0977f),f);
  if(body(p)<=m&&p.y>8.0){ vec2 c=p.xz-vec2(0.0,12.0); if(max(min(abs(c.x),abs(c.y))-1.5,max(abs(c.x),abs(c.y))-5.0)<0.0) gCol=hx(0x2f8a55); if(p.z<4.0) gCol=hx(0x5b5648); }
  if(top(p)<=m) gCol=mix(hx(0x6d5138),hx(0x553e2b),fbm(vec2(p.x*0.1,p.y*1.4))); if(screen(p)<=m) gCol=hx(0x24272a); if(papers(p)<=m) gCol=mix(hx(0xe4e1d3),hx(0xc9c4b0),f); if(lampB(p)<=m) gCol=hx(0x8a3328); if(glass(p)<=m) gCol=hx(0xffe2a0);
  if(body(p)<=m||top(p)<=m) gCol=mix(gCol,hx(0x3d150f),0.62*smoothstep(0.7,0.76,fbm(p.xz*0.13+p.y*0.06+6.0))*smoothstep(4.0,9.0,abs(p.x))); }
`,
  [-39.2, -11.4, -0.1],
  [39.2, 10.6, 32],
  0.46
);
// the same lantern, on the floor
const LAMP = of(
  HEAD +
    `
float lampB(vec3 p){ vec2 c=vec2(0.0); p.z+=22.2; float d=min(cylZ(p,c,1.9,22.2,23.6,0.2),cylZ(p,c,1.7,27.8,29.0,0.3)); vec3 q=vec3(p.xy-c,p.z); q.x=abs(q.x); return min(d,min(sdCap(q,vec3(1.7,0.0,23.2),vec3(1.7,0.0,28.4),0.22,0.22),min(sdCap(q,vec3(1.7,0.0,28.4),vec3(1.2,0.0,31.2),0.2,0.2),sdCap(q,vec3(1.2,0.0,31.2),vec3(0.0,0.0,31.6),0.2,0.2)))); }
float glass(vec3 p){ return cylZ(p,vec2(0.0),1.35,1.3,5.8,0.3); }
float model(vec3 p){ return max(min(lampB(p),glass(p)),-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; gCol=mix(hx(0x8a3328),hx(0x5e241c),fbm(p.xy*0.8+p.z*0.4)); if(glass(p)<=model(p)+0.04) gCol=hx(0xffe2a0); }
`,
  [-2.3, -2.3, -0.1],
  [2.3, 2.3, 9.8],
  0.16
);
export const WARD = { st_wbed0: bed(0), st_wbed1: bed(1), st_wseats: SEATS, st_wdesk: DESK, st_wlamp: LAMP };
