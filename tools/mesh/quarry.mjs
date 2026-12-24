/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry, as 3D meshes for tools/mesh/build.mjs (src/world/layouts.js puts them there): lengths of the pit's wall, cut
// back in two steps, its face to +y; heaps of crushed stone; the excavator that dug it, where it stopped; and the belt
// the stone went up. In the street's own units (20 to a metre), z up, the long
// ones about their middle (a corner is kept to within 128 of its origin). Painted corner by corner (region 99, gCol).
import { HEAD, of } from './street.mjs';

// limestone, bedded in courses: each course is set in or out a little of the next, cracked across at its own places,
// and knocked about at its edges
const ROCK = `
float h31(vec3 p){ return h21(p.xy+p.z*17.31); }
float v3n(vec3 p){ float i=floor(p.z), f=fract(p.z); f=f*f*(3.0-2.0*f); return mix(vn(p.xy+i*31.7),vn(p.xy+(i+1.0)*31.7),f); }
float crag(vec3 p){ return 0.6*v3n(p*0.16)+0.4*v3n(p*0.37+9.0); }
float course(float x, float z, float s){ /* how far out the face stands: beds of uneven thickness, bowed and tilted, split where they split */
  float zz=z+5.0*vn(vec2(x*0.028,s))+1.6*vn(vec2(x*0.11,s+7.0)), c=floor(zz/8.5+0.22*sin(zz*0.9+s)), o=0.0;
  float xx=x+3.5*vn(vec2(z*0.2,s+c))+z*0.35*(h21(vec2(c,s+9.0))-0.5), w=15.0+22.0*h21(vec2(c,s+3.0)), b=floor(xx/w+h21(vec2(c,s)));
  o=6.0*h21(vec2(b+c*7.0,s+1.0)); /* (a block fallen out, here and there) */ if(h21(vec2(b*3.0+c,s+15.0))>0.82) o-=4.0;
  o+=(h21(vec2(b+c*3.0,s+11.0))-0.5)*5.0*(fract(xx/w+h21(vec2(c,s)))-0.5)+(h21(vec2(b+c*5.0,s+12.0))-0.5)*3.0*(fract(zz/8.5)-0.5);
  return o-0.8*smoothstep(0.93,1.0,abs(fract(xx/w+h21(vec2(c,s)))-0.5)*2.0); }
`;
const wall = seed =>
  of(
    HEAD +
      ROCK +
      `
float SD=${seed.toFixed(1)};
const float OWN=${seed.toFixed(1)}; /* towards its ends every length turns into the same rock, so any two meet without a seam */
float join(float x){ return smoothstep(20.0,37.0,abs(x)); }
vec3 shared(vec3 p){ return vec3(p.x-(p.x>0.0?40.0:-40.0),p.yz); }
float rock(vec3 p){
  float top=26.6+2.6*(crag(p*1.1+vec3(SD,0.0,-p.z*1.1))-0.4)+2.6*vn(vec2(p.x*0.06,SD))+1.2*vn(vec2(p.x*0.23,SD+4.0)), mid=12.6+2.4*(crag(p*1.3+vec3(SD+3.0,0.0,-p.z*1.3))-0.4)+2.2*vn(vec2(p.x*0.08,SD+8.0));
  float f1=7.0+course(p.x,p.z,SD)+5.5*(crag(p*0.8+SD)-0.4)+1.6*crag(p*2.1), f2=17.0+course(p.x+40.0,p.z,SD+20.0)+6.0*(crag(p*0.8+SD+5.0)-0.4)+1.8*crag(p*2.1);
  float up=smax(max(p.y-f1,-19.0-p.y+2.0*vn(vec2(p.x*0.1,SD+2.0))),p.z-top+0.16*max(0.0,-p.y-6.0),1.6);
  float lo=smax(max(p.y-f2,-19.0-p.y),p.z-mid,1.4);
  return min(up,lo); }
float body(vec3 p){ float w=join(p.x); SD=OWN; float d=w<1.0?rock(p):0.0; if(w>0.0){ SD=50.0; d=mix(d,rock(shared(p)),w); SD=OWN; }
  d=max(d,abs(p.x)-43.0+2.5*crag(p.yzx+SD)); return max(d*0.72,-p.z-0.4); }
float scree(vec3 p){ float d=1e3; for(int i=0;i<7;i++){ float a=h21(vec2(float(i),SD+40.0)), b=h21(vec2(float(i),SD+41.0)), c=h21(vec2(float(i),SD+42.0));
    vec3 q=p-vec3((a-0.5)*76.0,20.5+5.0*b,0.8); float r=1.6+3.0*c; q.xy=mat2(cos(a*6.0),-sin(a*6.0),sin(a*6.0),cos(a*6.0))*q.xy; d=min(d,sdBox(q,vec3(0.0),vec3(r,r*0.72,r*0.6)*0.7,0.3*r)); } return d; }
float model(vec3 p){ return min(body(p),scree(p)); }
void paint(vec3 p, vec3 n){
  float w=fbm(p.xz*0.12+p.y*0.09+SD), f=v3n(p*0.8), c=floor((p.z+1.4*vn(vec2(p.x*0.05,SD)))/6.4);
  gCol=mix(hx(0xa59d8c),hx(0x7d776b),w); gCol=mix(gCol,hx(0xb5a582),0.5*step(0.62,h21(vec2(c,SD+6.0)))); /* (a paler course, a yellower) */
  gCol*=0.88+0.42*f; gCol=mix(gCol,hx(0x6a4a2c),0.6*smoothstep(0.52,0.72,fbm(vec2(p.x*0.22+SD,p.z*0.05)))*step(n.z,0.6)); /* rust run down it */
  gCol*=0.72+0.5*smoothstep(0.2,0.75,crag(p*0.8+SD)); gCol*=1.0-0.35*step(n.z,0.5)*smoothstep(0.55,0.75,fbm(vec2(p.x*0.05+3.0,p.z*0.5+SD))); /* (darker beds) */
  if(n.z>0.6) gCol=mix(gCol,p.y<4.0?mix(hx(0x5c5140),hx(0x47422f),w):hx(0x8d8574)*(0.75+0.35*f),0.75); /* earth along the top; dust on the step */
  gCol*=0.55+0.45*smoothstep(0.0,9.0,p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; vec2 e=vec2(0.35,-0.35);
  vec3 n=normalize(e.xyy*model(p+e.xyy)+e.yyx*model(p+e.yyx)+e.yxy*model(p+e.yxy)+e.xxx*model(p+e.xxx));
  paint(p,n); float w=join(p.x); if(w>0.0){ vec3 c=gCol; SD=50.0; paint(shared(p),n); SD=OWN; gCol=mix(c,gCol,w); } }
`,
    [-44, -20.5, -0.4],
    [44, 29, 31.5],
    1.15
  );
// a heap of crushed stone, as it runs off the end of a belt: a cone at the slope loose stone lies at, ragged at its foot
const HEAP = of(
  HEAD +
    ROCK +
    `
float model(vec3 p){ float r=length(p.xy*vec2(1.0,1.08)), a=atan(p.y,p.x); float R=47.0+3.5*vn(vec2(a*2.2+6.0,1.0));
  float d=(p.z-(R-r)*0.68)*0.82; d=smax(d,length(p-vec3(0.0,0.0,18.0))-44.0,6.0); d=smax(d,p.z-29.0+0.6*vn(p.xy*0.2),3.0); d-=1.5*v3n(p*0.42)+0.8*v3n(p*0.95+3.0)-1.0; return max(d,-p.z-0.4); }
void attrs(vec3 p){ gPart=0; gU=0.5; gReg=99; float f=v3n(p*0.95+3.0), g=h31(floor(p*0.55)); gCol=mix(hx(0xb0a998),hx(0x8b8678),fbm(p.xy*0.07+3.0))*(0.7+0.5*f)*(0.86+0.28*g); gCol*=0.6+0.4*smoothstep(0.0,7.0,p.z); }
`,
  [-51, -49, -0.4],
  [51, 49, 32],
  1.3
);
// the excavator, seen working toward +x: two tracks, the house on its ring, the counterweight behind, the cab at the
// front on its left, and the boom, the stick and the bucket let down onto the ground
const DIGGER = of(
  HEAD +
    `
float tracks(vec3 p){ vec3 q=vec3(p.x,abs(p.y)-21.0,p.z-8.0); float s=length(vec2(max(abs(q.x)-31.0,0.0),q.z))-7.6; float d=max(s,abs(q.y)-6.6)-0.4; d+=0.34*step(0.5,fract(p.x*0.2+0.25))*step(6.2,abs(q.z)+0.25*max(abs(q.x)-31.0,0.0)); 
  d=min(d,sdBox(p,vec3(0.0,0.0,9.5),vec3(20.0,15.0,3.4),0.8)); return d; }
float house(vec3 p){ float d=sdBox(p,vec3(-9.0,0.0,25.0),vec3(27.0,23.5,7.0),1.6); d=smin(d,sdBox(p,vec3(-32.0,0.0,24.5),vec3(6.0,24.0,8.4),3.0),1.0); d=max(d,-sdBox(p,vec3(24.0,3.0,30.0),vec3(16.0,5.4,16.0),0.4));
  d=min(d,sdBox(p,vec3(-17.0,10.0,33.4),vec3(11.0,8.0,1.8),0.6)); d=min(d,cylZ(p,vec2(-22.0,-12.0),1.4,31.0,39.0,0.4)); return min(d,cylZ(p,vec2(0.0),15.0,12.5,18.5,0.5)); }
float cab(vec3 p){ vec3 c=vec3(10.0,-14.5,37.0); return sdBox(p,c,vec3(11.0,8.4,13.0)-vec3(0.0,0.0,0.0),1.4); }
float glass(vec3 p){ vec3 q=p-vec3(10.0,-14.5,38.5); float a=max(max(abs(q.x)-9.2,abs(q.z)-9.0),abs(q.y)-10.2), b=max(max(abs(q.y)-6.8,abs(q.z)-9.0),abs(q.x)-12.8), t=max(max(abs(q.x-1.0)-7.0,abs(q.y)-5.6),abs(q.z-10.0)-2.4); return min(min(a,b),t); }
float beam(vec3 p, vec3 a, vec3 b, float w, float h0, float h1){ vec2 d=b.xz-a.xz; float L=length(d); d/=L; vec2 q=p.xz-a.xz; float u=dot(q,d), v=dot(q,vec2(-d.y,d.x)), h=mix(h0,h1,clamp(u/L,0.0,1.0)); return max(max(abs(u-L*0.5)-L*0.5-2.0,abs(v)-h),abs(p.y-3.0)-w)-0.5; }
float boom(vec3 p){ float d=beam(p,vec3(14.0,3.0,27.0),vec3(58.0,3.0,67.0),3.4,3.6,5.6); d=min(d,beam(p,vec3(58.0,3.0,67.0),vec3(98.0,3.0,57.0),3.2,5.6,3.2)); return d; }
float stick(vec3 p){ return beam(p,vec3(90.0,3.0,64.0),vec3(116.0,3.0,17.0),2.6,4.0,2.4); }
float rams(vec3 p){ float d=1e3; for(int i=-1;i<=1;i+=2){ float s=float(i); d=min(d,sdCap(p,vec3(26.0,3.0+s*5.6,24.0),vec3(47.0,3.0+s*5.6,49.0),1.7,1.7)); d=min(d,sdCap(p,vec3(47.0,3.0+s*5.6,49.0),vec3(56.0,3.0+s*5.6,60.0),0.95,0.95)); }
  d=min(d,sdCap(p,vec3(62.0,3.0,74.0),vec3(80.0,3.0,71.5),1.6,1.6)); return min(d,sdCap(p,vec3(80.0,3.0,71.5),vec3(89.0,3.0,70.0),0.9,0.9)); }
float bucket(vec3 p){ vec3 q=p-vec3(113.0,3.0,9.5); float o=max(length(q.xz*vec2(1.0,1.05))-11.0,abs(q.y)-11.0), in_=max(length((q.xz-vec2(-3.4,1.0))*vec2(1.0,1.05))-9.6,abs(q.y)-10.0); float d=max(max(o,-in_),q.x*0.55+q.z*0.35-7.0);
  for(int i=0;i<5;i++) d=min(d,sdBox(q,vec3(-7.5,-9.0+float(i)*4.5,-8.6),vec3(3.2,0.9,0.8),0.2)); return d; }
float model0(vec3 p){ float d=min(min(tracks(p),house(p)),min(cab(p),boom(p))); return max(min(d,min(min(stick(p),rams(p)),bucket(p))),-p.z-0.4); }
float model(vec3 p){ return model0(p+vec3(40.0,0.0,0.0)); }
void attrs(vec3 p){ p.x+=40.0; gPart=0; gU=0.5; gReg=99; float m=model0(p), w=fbm(p.xz*0.12+p.y*0.1), f=fbm(p.xy*0.5+p.z*0.4);
  gCol=mix(hx(0xc99a22),hx(0xa87a1a),w)*(0.8+0.3*f); /* the yellow it came in, sun-dulled */
  if(tracks(p)<=m+0.05) gCol=mix(hx(0x3b3833),hx(0x5c4a38),f); else if(rams(p)<=m+0.05) gCol=p.x>47.0&&p.x<57.0||p.x>80.0?hx(0xb8bcc0):hx(0x2c2b29); else if(bucket(p)<=m+0.05) gCol=mix(hx(0x6c675f),hx(0x5a3a24),smoothstep(0.45,0.65,f));
  else if(cab(p)<=m+0.05){ gCol=hx(0x26272a); if(glass(p)<0.0) gCol=hx(0x4a5c64)*(0.8+0.4*w); if(p.z<28.5) gCol=mix(hx(0xc99a22),hx(0xa87a1a),w)*0.9; }
  else if(p.z>33.0&&house(p)<=m+0.05) gCol*=0.55;
  else if(p.x<-35.0&&abs(p.z-24.0)<4.6) gCol=fract((p.y+p.z)*0.09)<0.5?hx(0x1c1b1a):hx(0xc99a22); /* the counterweight's stripes */
  gCol=mix(gCol,hx(0x5c2f18),clamp((fbm(vec2(p.x*0.18+p.y*0.2,p.z*0.1)+7.0)-0.56)*3.0,0.0,0.75)*step(rams(p)*-1.0,-m-0.02)); 
  gCol=mix(gCol,hx(0x7a7264),0.5*smoothstep(0.35,0.7,fbm(p.xy*0.2+2.0))*smoothstep(22.0,4.0,p.z)); gCol*=0.62+0.38*smoothstep(0.0,10.0,p.z); }
`,
  [-81, -31, -0.4],
  [87, 31, 76],
  1.5
);
// the stockpile belt: up from its hopper at the origin toward +x, over a pair of braced legs on a wheeled axle, to the
// drum it threw the stone off
const BELT = of(
  HEAD +
    `
const vec2 U=vec2(0.9397,0.342);
float along(vec3 p){ return dot(p.xz-vec2(0.0,14.0),U); }
float over(vec3 p){ return dot(p.xz-vec2(0.0,14.0),vec2(-U.y,U.x)); }
float truss(vec3 p){ float u=along(p), v=over(p), y=abs(p.y); float d=1e3; d=min(d,max(length(vec2(y-9.0,v))-1.05,abs(u-88.0)-92.0)); d=min(d,max(length(vec2(y-9.0,v+9.0))-1.05,abs(u-88.0)-92.0));
  float c=fract(u/16.0), k=abs(c-0.5)*2.0; d=min(d,max(max(abs(v+9.0*k)-0.8,abs(y-9.0)-0.6),abs(u-88.0)-92.0)); d=min(d,max(max(abs(v+9.0)-0.6,y-9.0),max(abs(fract(u/32.0)-0.5)*32.0-0.8,abs(u-88.0)-90.0))); return d*0.8; }
float belt(vec3 p){ float u=along(p), v=over(p)-2.0-0.02*p.y*p.y; float d=max(max(abs(v)-0.7,abs(p.y)-8.6),abs(u-88.0)-95.0); d=min(d,max(length(vec2(u-183.0,over(p)))-3.0,abs(p.y)-9.6)); return min(d,max(length(vec2(u+7.0,over(p)))-2.6,abs(p.y)-9.6)); }
float stone(vec3 p){ float u=along(p), v=over(p); return max(length(vec2(p.y*0.62,v-1.6))-3.6-1.2*vn(vec2(u*0.24,p.y*0.3)),abs(u-52.0)-46.0); }
float hopper(vec3 p){ vec3 q=p-vec3(-4.0,0.0,0.0); float r=11.0+max(0.0,q.z-20.0)*0.72; float o=max(max(abs(q.x),abs(q.y))-r,abs(q.z-26.0)-10.0), i=max(max(abs(q.x),abs(q.y))-r+1.2,abs(q.z-27.0)-11.0); float d=max(o,-i)*0.8;
  for(int a=-1;a<=1;a+=2) for(int b=-1;b<=1;b+=2) d=min(d,sdCap(p,vec3(-4.0+float(a)*15.0,float(b)*15.0,0.0),vec3(-4.0+float(a)*12.0,float(b)*12.0,24.0),1.2,1.2)); return d; }
float legs(vec3 p){ float y=abs(p.y); vec3 q=vec3(p.x,y,p.z); float d=sdCap(q,vec3(118.0,13.0,5.0),vec3(96.0,9.6,40.0),1.3,1.3); d=min(d,sdCap(q,vec3(118.0,13.0,5.0),vec3(136.0,9.6,54.0),1.3,1.3)); d=min(d,sdCap(p,vec3(118.0,-13.0,5.5),vec3(118.0,13.0,5.5),1.2,1.2)); return min(d,max(length(q.xz-vec2(118.0,6.4))-6.6,abs(y-16.5)-2.6)); }
float model0(vec3 p){ return max(min(min(min(truss(p),belt(p)),min(hopper(p),legs(p))),stone(p)),-p.z-0.4); }
float model(vec3 p){ return model0(p+vec3(76.0,0.0,0.0)); }
void attrs(vec3 p){ p.x+=76.0; gPart=0; gU=0.5; gReg=99; float m=model0(p), w=fbm(p.xz*0.11+p.y*0.1), f=fbm(p.xy*0.6+p.z*0.5);
  gCol=mix(hx(0x5e6d62),hx(0x46524a),w)*(0.8+0.35*f); /* machinery green */ gCol=mix(gCol,hx(0x6a3a1e),clamp((fbm(vec2(p.x*0.12,p.y*0.2+p.z*0.14)+4.0)-0.48)*2.6,0.0,0.9));
  if(belt(p)<=m+0.05) gCol=hx(0x2b2a29)*(0.8+0.4*f); if(stone(p)<=m+0.05) gCol=mix(hx(0x8f897d),hx(0x6d6961),w)*(0.6+0.6*f);
  if(legs(p)<=m+0.05&&abs(abs(p.y)-16.5)<2.8&&length(p.xz-vec2(118.0,6.4))<6.9) gCol=hx(0x23211f); gCol*=0.65+0.35*smoothstep(0.0,8.0,p.z); }
`,
  [-100, -24, -0.4],
  [100, 24, 82],
  1.5
);
export const QUARRY = {
  st_pit0: wall(1),
  st_pit1: wall(5),
  st_pit2: wall(9),
  st_heap: HEAP,
  st_digger: DIGGER,
  st_belt: BELT,
};
