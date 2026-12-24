/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The stones of Hollow Hill as 3D meshes (st_grave0 to st_grave7, in the order their pictures have: paint/blocks.js),
// so a cross throws a cross's shadow and is lit from the side the lamp is on. Units as the street's, 20 to a metre, z up,
// the worn face to +y, the foot of each at the origin. The stone itself (region 98) is stained and mossed as it's drawn
// (src/render/fig3d.js, MATTER); what else is on it (ivy, iron, flowers) is painted corner by corner (99).
//   0 a shouldered headstone  1 a cross on three steps, ivy up it  2 a couple's stone  3 one cracked and cramped with
//   iron  4 an obelisk  5 a ringed cross, knotwork down its shaft  6 a low marker, a candle and dead flowers by it
//   7 one snapped off, its top lying in the grass
import { HEAD, of } from './street.mjs';

const LIB =
  HEAD +
  `
float bx(vec3 p, vec3 c, vec3 b){ return sdBox(p,c,b-0.35,0.35); }
float disc(vec3 p, vec2 c, float r, float d){ vec2 q=vec2(length(p.xz-c)-r+0.3,abs(p.y)-d+0.3); return min(max(q.x,q.y),0.0)+length(max(q,0.0))-0.3; }
/* a round-headed slab: half as wide as w, up to z1 and its arch over that, half as thick as d */
float arch(vec2 q, float w, float z1){ return q.y<z1?abs(q.x)-w:length(vec2(q.x,q.y-z1))-w; }
/* a line of a name and its dates, cut as words: how deep at q, the line's middle at z, half as long as l */
float words(vec2 q, float z, float l, float s){ float w=vn(vec2(q.x*0.55+s*7.3,s*3.1)); return smoothstep(0.62,0.4,abs(q.y-z))*step(abs(q.x),l)*step(0.3,w)*(0.6+0.4*step(0.35,fract(q.x*0.8+s*0.37))); }
float chipd(vec3 p, vec3 c, float r){ return -(length(p-c)-r+0.5*fbm(p.xz*0.9+p.y)); }
float rough(vec3 p){ return 0.16*(fbm(p.xz*0.55+p.y*0.4)-0.5); }
`;
// a stone's colour, the letters cut in it dark (ink: how deep there), then whatever else is on it
const paint = (pale, ink = '0.0', more = '') => `
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=98; float m=model(p);
  gCol=hx(${pale})*(1.0-0.62*clamp(${ink},0.0,1.0));
  ${more} }
`;
const face = 'step(0.3,p.y)';

const SHOULDERED = of(
  LIB +
    `
float out2(vec2 q){ float d=max(abs(q.x)-9.6,q.y-29.0); d=min(d,arch(q,7.0,31.5)); d=max(d,-(length(vec2(abs(q.x)-9.4,q.y-30.4))-1.9)); return d; }
float ink(vec3 p){ vec2 q=p.xz; float d=0.0; d=max(d,words(q,24.5,6.0,1.0)); d=max(d,words(q,21.4,4.6,2.0)); d=max(d,words(q,17.2,5.8,3.0)); d=max(d,words(q,14.4,5.2,4.0)); d=max(d,words(q,11.6,3.6,5.0)); return d*step(0.0,p.y); }
float slab(vec3 p){ vec2 q=p.xz; float o=out2(q); float dep=2.3; float d=max(o,abs(p.y)-dep)+rough(p);
  float rim=smoothstep(-1.3,-1.7,o)*0.55*step(0.0,p.y); /* the face let in behind a raised edge */
  float cr=min(max(abs(q.x)-0.75,abs(q.y-32.6)-3.6),max(abs(q.x)-2.5,abs(q.y-33.7)-0.75)); rim*=smoothstep(-0.1,0.25,cr); /* a cross left standing in its head */
  return max(d,p.y-dep+rim+0.4*ink(p)); }
float model(vec3 p){ float d=min(slab(p),bx(p,vec3(0.0,0.0,2.0),vec3(12.0,5.2,2.6))+rough(p)); d=max(d,chipd(p,vec3(-9.8,1.5,28.6),1.9)); return d; }
` +
    paint('0xb8b4a6', `ink(p)*${face}`),
  [-13, -6.4, -0.8],
  [13, 6.4, 39.6],
  0.4
);
const CROSS = of(
  LIB +
    `
float sil(vec2 q){ vec2 a=vec2(abs(q.x),q.y-46.0);
  float d=max(abs(q.x)-mix(3.3,2.6,clamp((q.y-10.0)/40.0,0.0,1.0)),abs(q.y-35.0)-25.0); d=min(d,max(abs(a.y)-2.6,a.x-12.5));
  d=max(d,-(length(vec2(a.x-4.6,abs(a.y)-4.6))-1.7)); /* scooped where they cross */
  float b=min(length(a-vec2(14.8,0.0))-2.2,min(length(a-vec2(12.6,2.6))-2.0,length(a-vec2(12.6,-2.6))-2.0)); /* its ends budded */
  b=min(b,min(length(q-vec2(0.0,62.4))-2.2,length(vec2(abs(q.x)-2.6,q.y-60.2))-2.0)); return min(d,b); }
float shaft(vec3 p){ float o=sil(p.xz), dep=2.35; float d=max(o,abs(p.y)-dep); d=max(d,(o+abs(p.y)-dep+0.75)*0.7071); /* its edges cut off */
  float let_=smoothstep(-0.95,-1.35,o)*0.5; float ro=length(p.xz-vec2(0.0,46.0)); let_*=smoothstep(3.0,3.4,ro);
  return max(d,abs(p.y)-dep+let_)+rough(p)*0.7; }
float rose(vec3 p){ vec2 q=p.xz-vec2(0.0,46.0); float r=length(q), a=atan(q.y,q.x); return max(r-2.5-0.45*cos(a*6.0),abs(p.y)-2.9+0.4*smoothstep(0.35,0.0,abs(r-1.1))); }
float steps(vec3 p){ float d=bx(p,vec3(0.0,0.0,1.6),vec3(11.0,8.6,2.2)); d=min(d,bx(p,vec3(0.0,0.0,5.4),vec3(8.2,6.4,1.9))); d=min(d,bx(p,vec3(0.0,0.0,8.8),vec3(5.7,4.5,1.9))); return d+rough(p)*1.6; }
float ink(vec3 p){ return max(words(p.xz,6.0,6.2,1.0),words(p.xz,2.1,8.6,2.0))*step(3.0,p.y); }
float plate(vec3 p){ return bx(p,vec3(0.0,2.6,17.5),vec3(3.0,0.7,3.6)); }
float ivy(vec3 p){ float d=1e3; for(int i=0;i<30;i++){ float t=float(i)/29.0, z=1.5+34.0*t*(0.9+0.1*sin(float(i)*2.3)), a=t*8.2+0.6; vec2 c=vec2(cos(a)*(3.9+3.6*exp(-z*0.22)),sin(a)*(3.0+2.8*exp(-z*0.22)));
    float h=h21(vec2(float(i),3.0)), r=(1.5+0.9*h)*(1.15-0.6*t); vec3 q=p-vec3(c.x+(h-0.5)*1.6,c.y,z); d=min(d,sdEll(q,vec3(0.0),vec3(r,r*0.62,r*0.95))); } return d+0.5*(vn(p.xz*1.7+p.y*1.7)-0.5); }
float body(vec3 p){ float d=min(min(shaft(p),rose(p)),min(steps(p),plate(p))); d+=0.3*ink(p); return max(d,chipd(p,vec3(16.6,0.0,48.0),2.6)); }
float model(vec3 p){ return min(body(p),ivy(p)); }
` +
    paint(
      '0xc4c0b2',
      'ink(p)',
      `if(plate(p)<=m+0.05&&p.y>2.9){ gReg=99; gCol=mix(hx(0x5e6a58),hx(0x3e3a2c),fbm(p.xz*0.8)); gCol*=1.0-0.5*words(p.xz,19.0,2.2,3.0)-0.5*words(p.xz,16.4,2.0,4.0); }
  if(ivy(p)<=body(p)){ gReg=99; float f=fbm(p.xz*1.1+p.y); gCol=mix(hx(0x2c3d1c),hx(0x5a6a30),f)*(0.7+0.5*vn(p.xz*2.1)); if(vn(p.xz*0.7+4.0)>0.74) gCol=hx(0x6a4a26); }`
    ),
  [-18.2, -9.6, -0.8],
  [18.2, 9.6, 65.4],
  0.42
);
const COUPLE = of(
  LIB +
    `
float out2(vec2 q){ vec2 a=vec2(abs(q.x)-9.0,q.y); return min(arch(a,8.7,27.0),max(abs(q.x)-6.0,q.y-29.0)); }
float ink(vec3 p){ vec2 q=vec2(abs(p.x)-9.0,p.z); float s=p.x<0.0?1.0:6.0, d=0.0; d=max(d,words(q,24.0,5.6,s)); d=max(d,words(q,21.0,4.4,s+1.0)); d=max(d,words(q,16.8,5.0,s+2.0)); d=max(d,words(q,14.0,4.0,s+3.0)); return d*step(0.0,p.y); }
float slab(vec3 p){ vec2 q=p.xz; float o=out2(q), dep=2.4; vec2 a=vec2(abs(q.x)-9.0,q.y); float in2=arch(a,6.9,26.6);
  float let_=smoothstep(0.1,-0.25,max(in2,8.6-q.y))*0.55*step(0.0,p.y);
  float cr=min(max(abs(a.x)-0.6,abs(a.y-29.6)-2.7),max(abs(a.x)-1.9,abs(a.y-30.3)-0.6)); let_*=smoothstep(-0.1,0.25,cr);
  return max(max(o,abs(p.y)-dep)+rough(p),p.y-dep+let_+0.4*ink(p)); }
float vase(vec3 p){ vec3 q=p-vec3(0.0,5.0,0.0); float r=length(q.xy); float d=max(r-1.6-0.5*sin(q.z*0.55),abs(q.z-6.0)-2.6); return max(d,-max(r-1.1,7.0-q.z)); }
float twigs(vec3 p){ float d=1e3; for(int i=0;i<6;i++){ float a=float(i)*1.05; d=min(d,sdCap(p,vec3(0.0,5.0,7.0),vec3(cos(a)*3.0,5.0+sin(a)*1.7,12.5+1.6*sin(a*2.3)),0.3,0.22)); d=min(d,length(p-vec3(cos(a)*3.0,5.0+sin(a)*1.7,12.6+1.6*sin(a*2.3)))-0.95); } return d; }
float base(vec3 p){ return bx(p,vec3(0.0,0.6,1.8),vec3(20.4,6.4,2.4))+rough(p); }
float st(vec3 p){ return max(min(slab(p),base(p)),chipd(p,vec3(17.6,0.0,33.0),2.4)); }
float model(vec3 p){ return min(st(p),min(vase(p),twigs(p))); }
` +
    paint(
      '0xaeaca2',
      `ink(p)*${face}`,
      'if(min(vase(p),twigs(p))<=st(p)){ gReg=99; gCol=twigs(p)<vase(p)?(p.z>11.0?mix(hx(0x6a3a30),hx(0x7a6640),vn(p.xz*0.9)):hx(0x4a4426)):hx(0x5c5a52); }'
    ),
  [-21.2, -6.4, -0.8],
  [21.2, 8, 36.8],
  0.44
);
const CRACKED = of(
  LIB +
    `
float crack(vec2 q){ return q.y-19.0-0.34*q.x-1.5*(vn(vec2(q.x*0.42,2.0))-0.5)-0.7*(vn(vec2(q.x*1.5,7.0))-0.5); }
vec3 topq(vec3 p){ vec3 q=p-vec3(1.0,0.5,0.9); float a=0.09, z=q.z-19.0; return vec3(cos(a)*q.x-sin(a)*z,q.y,sin(a)*q.x+cos(a)*z+19.0); } /* the top half has slipped */
float ink(vec3 p){ vec2 q=p.xz; float d=max(words(q,28.0,5.6,1.0),words(q,24.8,5.0,2.0)); d=max(d,max(words(q,13.6,5.8,3.0),words(q,10.6,4.6,4.0))); return d*step(0.0,p.y); }
float slab(vec3 p){ vec2 q=p.xz; float o=arch(q,9.4,26.0); float let_=0.45*smoothstep(-1.1,-1.5,o)*step(0.0,p.y); return max(max(o,abs(p.y)-2.0)+rough(p)*1.3,p.y-2.0+let_+0.35*ink(p)); }
float lowr(vec3 p){ return max(slab(p),crack(p.xz)+0.12); }
float upr(vec3 p){ vec3 q=topq(p); return max(slab(q),-crack(q.xz)+0.12); }
float iron(vec3 p){ float d=1e3; for(int i=0;i<2;i++){ float x=i==0?-5.2:4.8, z=19.2+0.34*x; d=min(d,bx(p,vec3(x,2.1,z),vec3(0.75,0.75,3.9))); d=min(d,length(p-vec3(x,2.7,z+2.9))-0.6); d=min(d,length(p-vec3(x,2.7,z-2.9))-0.6); } return d; }
float base(vec3 p){ return bx(p,vec3(0.0,0.0,1.2),vec3(11.6,4.6,2.0))+rough(p)*1.6; }
float st(vec3 p){ return max(min(min(lowr(p),upr(p)),base(p)),chipd(p,vec3(-9.6,0.0,31.0),3.0)); }
float model(vec3 p){ return min(st(p),iron(p)); }
` +
    paint(
      '0xa8a497',
      `max(ink(p)*${face},smoothstep(1.2,0.2,abs(crack(p.xz))))`,
      'if(iron(p)<=st(p)){ gReg=99; gCol=mix(hx(0x5a3420),hx(0x33251c),fbm(p.xz*1.2)); } else if(abs(p.x-(p.x<0.0?-5.2:4.8))<1.0&&p.y>1.0&&p.z<16.5+0.34*p.x&&p.z>4.0) gCol=mix(gCol,hx(0x5c3a22),0.55*smoothstep(4.0,16.0,p.z));'
    ),
  [-12.6, -5.8, -0.8],
  [12.6, 5.8, 38],
  0.4
);
const OBELISK = of(
  LIB +
    `
float sq(vec3 p, float r){ return max(abs(p.x),abs(p.y))-r; }
float ink(vec3 p){ float d=max(words(p.xz,18.4,4.6,1.0),max(words(p.xz,15.6,3.8,2.0),words(p.xz,12.8,4.4,3.0))); return d*step(5.0,p.y); }
float steps(vec3 p){ return min(bx(p,vec3(0.0,0.0,1.5),vec3(11.6,11.6,2.3)),bx(p,vec3(0.0,0.0,5.4),vec3(9.4,9.4,1.8)))+rough(p)*1.4; }
float die(vec3 p){ float d=bx(p,vec3(0.0,0.0,14.6),vec3(7.0,7.0,8.0)); vec2 a=vec2(abs(p.x)>abs(p.y)?p.y:p.x,p.z-15.4); float pan=max(abs(a.x)-5.5,abs(a.y)-5.4); d=max(d,max(abs(p.x),abs(p.y))-7.0+0.5*smoothstep(0.1,-0.25,pan)+0.35*ink(p)); d=min(d,bx(p,vec3(0.0,0.0,23.4),vec3(8.4,8.4,1.0))); return min(d,bx(p,vec3(0.0,0.0,25.2),vec3(7.0,7.0,1.1))); }
float needle(vec3 p){ float r=mix(5.2,3.1,clamp((p.z-26.0)/50.0,0.0,1.0)); float d=max(sq(p,r)*0.999,abs(p.z-51.0)-25.2); float t=max((sq(p,3.1)+(p.z-76.0)*0.62)*0.85,75.0-p.z); d=min(d,t);
  d=max(d,(abs(p.x)+abs(p.y)-r*1.86)*0.7071); /* its corners off */ d=min(d,bx(p,vec3(0.0,0.0,34.0),vec3(5.3,5.3,0.9))); return d+rough(p)*0.7; }
float wreath(vec3 p){ vec3 q=p-vec3(0.0,5.2,43.5); float a=atan(q.z,q.x); return length(vec2(length(q.xz)-2.7,q.y))-0.85-0.28*sin(a*11.0+q.y*2.0); }
float model(vec3 p){ float d=min(min(steps(p),die(p)),min(needle(p),wreath(p))); return max(d,chipd(p,vec3(8.8,8.8,23.6),2.0)); }
` +
    paint('0xb0b0aa', 'ink(p)'),
  [-12.6, -12.6, -0.8],
  [12.6, 12.6, 82.5],
  0.46
);
const RINGED = of(
  LIB +
    `
float sil(vec2 q){ vec2 a=abs(q-vec2(0.0,48.0)); float d=max(abs(q.x)-mix(4.5,3.0,clamp((q.y-10.0)/36.0,0.0,1.0)),max(q.y-48.0,9.0-q.y));
  float ax=max(a.y-2.5-0.13*max(a.x-3.0,0.0),a.x-13.4), up=max(max(a.x-2.7-0.13*max(a.y-3.0,0.0),a.y-13.0),-(q.y-48.0)); d=min(d,min(ax,up)); return max(d,-(length(a-vec2(4.7,4.7))-2.1)); }
float ring(vec3 p){ vec2 q=p.xz-vec2(0.0,48.0); return max(abs(length(q)-9.0)-1.45,abs(p.y)-1.75)+0.25*smoothstep(0.35,0.0,abs(length(q)-9.0)); }
/* two cords, over and under each other, down the shaft and along the arms */
float cord(vec2 q, float w){ float a=abs(q.x-w*sin(q.y*0.62)), b=abs(q.x+w*sin(q.y*0.62)); return smoothstep(0.85,0.3,min(a,b)); }
float knot(vec3 p){ vec2 q=p.xz-vec2(0.0,48.0); if(p.z<13.0) return 0.0; if(p.z<41.0) return cord(vec2(q.x,q.y),2.0)*step(abs(q.x),3.1); if(length(q)<4.6) return 0.0; if(abs(q.x)>abs(q.y)) return cord(vec2(q.y,q.x),1.5)*step(abs(q.y),2.4); return cord(q,1.5)*step(abs(q.x),2.4); }
float shaft(vec3 p){ float o=sil(p.xz), dep=2.7; float d=max(o,abs(p.y)-dep); float in_=smoothstep(-0.55,-0.95,o)*0.65; return max(d,abs(p.y)-dep+in_*(1.0-knot(p)))+rough(p)*0.5; }
float boss(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z-48.0); float d=sdEll(q,vec3(0.0,2.0,0.0),vec3(2.7,1.9,2.7)); vec3 k=vec3(abs(q.x)-10.8,q.y,q.z); d=min(d,sdEll(k,vec3(0.0,2.0,0.0),vec3(1.2,1.2,1.2))); return min(d,sdEll(vec3(q.x,q.y,abs(q.z)-10.6),vec3(0.0,2.0,0.0),vec3(1.2,1.2,1.2))); }
float cap(vec3 p){ float z=p.z-61.0; return max(max(abs(p.x)*0.75+z*0.66-3.4,abs(p.y)-3.2),max(-z,abs(p.x)-4.0)); }
float ink(vec3 p){ return max(words(p.xz,7.4,5.4,1.0),words(p.xz,4.4,4.2,2.0))*step(4.0,p.y); }
float base(vec3 p){ float t=0.17*p.z; float d=max(max(abs(p.x)-9.4+t,abs(p.y)-7.2+t)*0.985,abs(p.z-5.0)-5.6); return min(d,bx(p,vec3(0.0,0.0,0.6),vec3(11.0,8.8,1.7)))+rough(p)*1.4+0.35*ink(p); }
float model(vec3 p){ return min(min(shaft(p),ring(p)),min(min(boss(p),cap(p)),base(p))); }
` +
    paint(
      '0xbab7aa',
      'ink(p)',
      'if(p.z>12.0&&p.z<62.0&&abs(p.y)>1.4&&sil(p.xz)<-0.9&&boss(p)>m+0.1) gCol*=0.62+0.38*knot(p);'
    ),
  [-14.6, -9.6, -0.8],
  [14.6, 9.6, 66.5],
  0.4
);
const MARKER = of(
  LIB +
    `
float top(vec3 p){ return (p.z-13.0+0.62*(p.y+1.0))*0.85; }
float ink(vec3 p){ vec2 q=vec2(p.x,p.y); float d=max(words(q,-2.2,6.6,1.0),max(words(q,0.6,5.2,2.0),words(q,3.2,6.0,3.0))); return d*step(p.z,15.0)*smoothstep(0.8,0.3,abs(top(p))); }
float block(vec3 p){ float d=max(bx(p,vec3(0.0,0.0,6.5),vec3(9.6,6.0,8.6)),top(p)); float o=max(abs(p.x)-8.3,abs(p.y)-4.7); d=max(d,top(p)+0.4*smoothstep(0.1,-0.3,o)+0.35*ink(p)); return min(d+rough(p),bx(p,vec3(0.0,0.4,0.7),vec3(11.2,7.6,1.6))+rough(p)*1.5); }
float light_(vec3 p){ vec3 q=p-vec3(-8.0,10.4,0.0); float r=length(q.xy); float d=max(r-1.9,abs(q.z-2.6)-2.8); d=min(d,max(r-2.3+max(0.0,q.z-5.6)*1.1,abs(q.z-6.4)-1.0)); return min(d,length(vec2(length(q.xz-vec2(0.0,7.6))-0.9,q.y))-0.25); }
float bunch(vec3 p){ float d=1e3; vec3 q=p-vec3(3.6,10.0,1.0); for(int i=0;i<8;i++){ float a=(float(i)-3.5)*0.13, h=h21(vec2(float(i),1.0)); vec3 e=vec3(6.6*cos(a)+h,6.6*sin(a)*1.5,0.5+0.9*h); d=min(d,sdCap(q,vec3(-5.4,-a*2.2,0.0),e,0.26,0.24)); d=min(d,sdEll(q,e,vec3(1.15,1.0,0.8))); } return min(d,sdEll(q,vec3(-2.6,0.0,0.2),vec3(0.8,1.5,0.9))); }
float model(vec3 p){ return min(block(p),min(light_(p),bunch(p))); }
` +
    paint(
      '0xaaa79c',
      'ink(p)',
      `if(light_(p)<=m+0.02){ gReg=99; gCol=p.z>5.4?hx(0x4a3c22):mix(hx(0x7c1c14),hx(0x3c100c),fbm(p.xz*0.9)); }
  if(bunch(p)<=m+0.02){ gReg=99; vec3 q=p-vec3(3.6,10.0,1.0); float h=vn(p.xy*0.8+2.0); gCol=q.x>5.0?(h<0.45?hx(0x74302a):h<0.65?hx(0x8a7844):hx(0x5c4258)):q.x<-1.7&&q.x>-3.5?hx(0x8c8474):hx(0x464a26); }`
    ),
  [-12.4, -8.4, -0.8],
  [13, 14, 17],
  0.4
);
const SNAPPED = of(
  LIB +
    `
float brk(vec2 q){ return q.y-15.5-0.3*q.x-3.4*(vn(vec2(q.x*0.36,4.0))-0.5)-1.3*(vn(vec2(q.x*1.2,9.0))-0.5); }
float ink(vec2 q){ return max(max(words(q,27.4,5.4,1.0),words(q,24.2,4.6,2.0)),max(words(q,10.8,5.6,3.0),words(q,8.0,4.0,4.0))); }
float slab(vec3 p){ vec2 q=p.xz; float o=arch(q,9.2,25.0); float cr=min(max(abs(q.x)-0.7,abs(q.y-29.6)-2.8),max(abs(q.x)-2.1,abs(q.y-30.4)-0.7)); float let_=0.5*smoothstep(-1.1,-1.5,o)*step(0.0,p.y)*smoothstep(-0.1,0.25,cr); return max(max(o,abs(p.y)-2.2)+rough(p)*1.3,p.y-2.2+let_+0.35*ink(q)*step(0.0,p.y)); }
/* the top of it, on its back in the grass before the stump, one edge sunk */
vec3 lay(vec3 p){ vec3 q=p-vec3(3.6,12.6,1.5); float a=-0.5; q.xy=vec2(cos(a)*q.x+sin(a)*q.y,-sin(a)*q.x+cos(a)*q.y); float b=0.1; q.xz=vec2(cos(b)*q.x+sin(b)*q.z,-sin(b)*q.x+cos(b)*q.z); return vec3(q.x,q.z,24.5-q.y); }
float stump(vec3 p){ return max(slab(p),brk(p.xz)); }
float fell(vec3 p){ vec3 q=lay(p); return max(slab(q),-brk(q.xz)); }
float bits(vec3 p){ float d=sdBox(p,vec3(-9.5,8.5,0.5),vec3(1.4,1.0,0.7),0.4); d=min(d,sdBox(p,vec3(-6.4,11.5,0.3),vec3(0.8,1.1,0.5),0.3)); return min(d,sdBox(p,vec3(12.6,4.4,0.3),vec3(0.9,0.8,0.6),0.3))+rough(p)*2.0; }
float base(vec3 p){ return bx(p,vec3(0.0,0.0,1.4),vec3(11.6,4.8,2.2))+rough(p)*1.5; }
float model(vec3 p){ return min(min(stump(p),base(p)),min(fell(p),bits(p))); }
` +
    paint(
      '0xaeaa9d',
      `fell(p)<=m+0.05?ink(lay(p).xz)*step(0.3,lay(p).y):ink(p.xz)*${face}*step(5.0,p.z)`,
      'if(fell(p)>m+0.05&&p.z>6.0&&brk(p.xz)>-0.35) gCol=hx(0xd2cfc2); /* a clean break */'
    ),
  [-12.6, -6, -0.8],
  [16.5, 25, 20],
  0.42
);
// the kerb round a plot, its middle at the origin: four lengths of dressed stone and a post at each corner, one length
// sunk, one cracked through
const KERB = of(
  LIB +
    `
float len_(vec3 p, vec3 c, vec3 b){ return bx(p,c,b)+rough(p)*1.5; }
float model(vec3 p){ float d=len_(p,vec3(-14.5,0.0,0.7),vec3(1.5,19.5,1.7)); d=min(d,len_(p,vec3(14.5,0.0,0.4+0.03*p.y),vec3(1.5,19.5,1.7))); d=min(d,len_(p,vec3(0.0,20.6,0.6),vec3(13.6,1.5,1.7)));
  d=max(d,-(abs(p.y-4.0-0.5*p.x-1.2*vn(p.xz))-0.32)-step(0.0,p.x)*9.0); d=max(d,-(abs(p.x-3.0-1.5*vn(p.yz))-0.3)-step(p.y,15.0)*9.0);
  vec3 q=vec3(abs(p.x)-14.5,p.y-20.6,p.z); return min(d,bx(q,vec3(0.0,0.0,1.6),vec3(2.2,2.2,2.4))+rough(p)); }
` +
    paint('0xa19e94'),
  [-17.6, -20.6, -0.6],
  [17.6, 23.6, 5],
  0.5
);
// (each has a lighter mesh for its shadows; both let go of what's too fine to see from up there)
export const GRAVES = Object.fromEntries(
  [SHOULDERED, CROSS, COUPLE, CRACKED, OBELISK, RINGED, MARKER, SNAPPED, KERB].map((M, k) => [
    'st_grave' + (k < 8 ? k : 'kerb'),
    { ...M, ONE: false, ERR: 0.22 },
  ])
);
