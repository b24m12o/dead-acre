/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ruined houses, built: walls of a wall's thickness, brick outside and plaster within, standing to whatever height
// they were left at, with their windows, sills and lintels, a chimney here and there, and what came down lying along the
// foot of them, brick by brick. All of it is boxes, set out once when a place is laid out (buildMasonry), seen from
// where the camera sees them and drawn once into a sheet of pictures (their colours, and which way each bit of them
// faces, so the street's lights fall on them); through the night each tile of wall is one picture out of it (drawWall).
// On the map a wall is a whole tile (40 across, 2 m): the wall stands on its outer side, the fallen brick fills the rest.
// The buildings that still have their roofs are set out the same way in houses.js; this has the ruins, and the means
import { GS } from '../core/gs.js';
import { MH, MW, TILE, houses, ttype } from '../world/map.js';
import { WINAT } from './blocks.js';
import { gl, program } from './gl.js';
import { R } from './atlas.js';
import { bset, makeTex, quad, setH } from './sprites.js';
import { texFromCanvas } from '../world/nav.js';
import { planBuildings, roofedAt, wallLine } from './houses.js';

export const T = 0.45, // (the camera's tilt they're drawn for: a picture, not turned with the setting)
  THICK = 15, // a wall: 0.75 m
  TOP = 62, // its full height: 3.1 m
  BH = 2.9, // a course of brick
  AW = 2048, // the sheet, and the strip of it drawn at a time
  SH = 512;
export const M = {
  ext: 0,
  plaster: 1,
  brick: 2,
  wood: 3,
  burnt: 4,
  stone: 5,
  dust: 6,
  dark: 7,
  glass: 8,
  sash: 9,
  // (from here on Sd's first three are its colour)
  stucco: 10,
  sheet: 11, // corrugated steel, on a wall
  board: 12, // clapboard
  tiled: 13, // an inside wall: glazed tiles to the waist, paint over
  felt: 14, // a flat roof: gravel on felt
  shingle: 15,
  trim: 16, // painted metal, and wood
  casing: 17,
  fan: 18,
  pane: 19,
  sign: 20, // (Sd: where on the sheet of signs)
  awning: 21,
  tarp: 22,
  ashlar: 23, // dressed stone
  tin: 24, // corrugated steel, on a roof
  shade: 25, // the shade a thing on a roof stands in
};
export const MAS = { on: false, at: new Map(), h: new Map(), roof: new Map(), win: new Map(), frames: [] };
let P = null,
  tex0 = null,
  texS = null; // the signs, lettered (houses.js)
const WALLS = { a: null, n: null },
  ROOFS = { a: null, n: null };

const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aW; layout(location=2) in vec3 aL; layout(location=3) in vec3 aN; layout(location=4) in vec4 aM; layout(location=5) in vec4 aS;
uniform vec2 uR; uniform float uB; out vec3 W; out vec3 L; flat out vec3 Nn; flat out vec4 Mt; flat out vec4 Sd;
void main(){ gl_Position=vec4(aP.x/uR.x*2.0-1.0,(aP.y-uB)/uR.y*2.0-1.0,-aP.z/400.0,1.0); W=aW; L=aL; Nn=aN; Mt=aM; Sd=aS; }`;
// Mt: what it's made of, its seed, which way the wall runs (0 across the screen, 1 up it), how sooty; Sd: the house's
// own look (brick, paper, how worn), and the wall's height here
const FS = `#version 300 es
precision highp float;
in vec3 W; in vec3 L; flat in vec3 Nn; flat in vec4 Mt; flat in vec4 Sd;
uniform sampler2D uSg;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*0.5+vn(p*2.03+7.1)*0.27+vn(p*4.1+3.3)*0.15+vn(p*8.3+1.7)*0.08; }
vec3 hx(int c){ return vec3(float((c>>16)&255),float((c>>8)&255),float(c&255))/255.0; }
vec3 brickCol(float r, float r2){
  vec3 a=hx(0x7d4534), b=hx(0x5e3227), c=hx(0x94604a), d=hx(0x4a2c26);
  if(Sd.x>0.66){ a=hx(0x86705a); b=hx(0x6a5644); c=hx(0x9c8a72); d=hx(0x54453a); } else if(Sd.x>0.4){ a=hx(0x6e3a30); b=hx(0x53302a); c=hx(0x83503e); d=hx(0x3c2624); }
  vec3 k=r<0.4?mix(a,b,r2):r<0.75?mix(a,c,r2):r<0.92?c:d; return k*(0.86+0.28*r2); }
// a wall of brick: q along it and up it; size of a brick; gives the colour, and how it leans off flat
vec4 bond(vec2 q, vec2 sz, out vec2 lean, out float id){
  float row=floor(q.y/sz.y); float u=q.x+(mod(row,2.0)<0.5?0.0:sz.x*0.5); float col=floor(u/sz.x); vec2 f=vec2(u-col*sz.x,q.y-row*sz.y);
  id=h2(vec2(col,row)+Mt.y*0.0); float r2=h2(vec2(col*1.7+3.0,row*2.3+9.0));
  float wob=0.16*(vn(q*1.7)-0.5); vec2 e=min(f,sz-f)+wob; float m=min(e.x,e.y);
  float w=max(fwidth(q.x),fwidth(q.y))*0.6; float in_=smoothstep(0.24-w,0.24+w+0.16,m);
  vec3 b=brickCol(id,r2)*(0.84+0.32*fb(q*0.9+r2*30.0)); vec3 mo=mix(hx(0x8c8577),hx(0x5e584e),fb(q*0.5));
  lean=vec2(f.x<sz.x*0.5?-1.0:1.0,f.y<sz.y*0.5?-1.0:1.0)*(1.0-smoothstep(0.24,0.75,vec2(e.x,e.y)))*0.45*in_+(h1(id*77.0)-0.5)*0.12;
  return vec4(mix(mo*0.62,b,in_),in_); }
void main(){
  int m=int(Mt.x+0.5); vec3 c=vec3(0.5); vec2 ln=vec2(0.0); float sp=0.06, al=1.0; vec3 N=normalize(Nn); bool top=N.z>0.7, face=N.y>0.4&&!top; float sd=Mt.y;
  vec2 q=top?(Mt.z<0.5?W.xy:W.yx):face?vec2(W.x,W.z):vec2(W.y,W.z); float id;
  if(m==0||m==1){
    if(top){ // the broken top of it: brick on its bed, the core of the wall, dust and mortar in the joints
      vec4 b=bond(q*vec2(1.0,1.0)+vec2(sd*3.0,0.0),vec2(7.0,3.6),ln,id); c=b.rgb*0.92; float d=fb(q*0.35+sd); c=mix(c,hx(0x8d8474)*(0.75+0.5*vn(q*1.3)),smoothstep(0.42,0.72,d)*0.8); if(m==1) c=mix(c,hx(0x7e7a70)*(0.7+0.5*fb(q*0.8)),0.55);
      c*=0.95+0.2*vn(q*0.7); }
    else {
      vec4 b=bond(q,vec2(7.0,2.9),ln,id); c=b.rgb;
      float w=fb(vec2(q.x*0.05,q.y*0.09)+sd*0.0+Sd.z*9.0);
      c*=0.78+0.42*w;
      float run=fb(vec2(q.x*0.35+Sd.z*20.0,q.y*0.022)); c*=1.0-0.35*smoothstep(0.52,0.7,run)*smoothstep(4.0,30.0,q.y); // wet runs down from the top
      c=mix(c,hx(0xa8a294)*(0.7+0.4*vn(q*0.6)),0.35*smoothstep(0.6,0.75,fb(q*0.11+31.0)));
      c=mix(c,hx(0x3e4a2c),0.55*smoothstep(14.0,0.0,q.y+10.0*(vn(q*0.12)-0.5))*smoothstep(0.35,0.7,fb(q*0.2+5.0)));
      if(m==1&&face){ // inside: plaster and what was on it, come away in sheets
        float g=fb(q*0.055+Sd.z*40.0)+0.18*(fb(q*0.4)-0.5)+0.10*smoothstep(Sd.w-16.0,Sd.w,q.y); float on=1.0-smoothstep(0.50,0.515,g), lip=smoothstep(0.455,0.50,g)*on;
        float k=Sd.y; vec3 pc=k<0.25?hx(0x8a8f78):k<0.5?hx(0x9a8c70):k<0.75?hx(0x74858a):hx(0x92776a);
        float dado=step(q.y,21.0); vec3 pl=pc*(0.84+0.26*fb(q*0.16)); if(k<0.5){ float st=smoothstep(0.42,0.5,abs(fract(q.x/5.2)-0.5)); pl*=1.0-0.10*st; } else { vec2 r=fract(q/6.5+vec2(0.5*mod(floor(q.y/6.5),2.0),0.0))-0.5; pl*=1.0-0.12*(1.0-smoothstep(0.1,0.16,length(r))); }
        if(dado>0.5) pl=mix(pl*0.72,hx(0x5e5446)*(0.85+0.3*fb(q*0.3)),0.45); if(abs(q.y-21.5)<0.8) pl=hx(0x8e8472)*0.9; if(q.y<3.2) pl=hx(0x7a705e)*(0.7+0.3*vn(q));
        pl*=1.0-0.45*smoothstep(0.45,0.75,fb(q*0.045+11.0)); pl*=1.0-0.3*smoothstep(0.55,0.62,fb(vec2(q.x*0.4,q.y*0.03)+4.0)); pl*=1.0-0.25*lip;
        c=mix(c*0.92,pl,on); ln=mix(ln,vec2((fb(q*0.5)-0.5)*0.3,lip*0.4),on); } }
  } else if(m==2){ float r=h1(sd*13.7), r2=h1(sd*3.1+4.0); c=brickCol(r,r2)*(0.8+0.4*fb(L.xy*1.1+sd*9.0)); c=mix(c,hx(0x9a9080)*(0.7+0.5*vn(L.xy*2.0+sd)),smoothstep(0.45,0.7,fb(L.xy*0.7+sd*17.0))*0.75); if(top) c*=1.06; }
  else if(m==3||m==4){ vec2 g=vec2(L.x*0.25,(L.y+L.z)*3.2+sd*31.0); float gr=fb(g)*0.7+0.3*vn(g*vec2(3.0,2.5)); c=mix(hx(0x7c664c),hx(0x4e4030),gr)*(0.85+0.3*h1(sd*5.0)); if(m==4){ float ch=0.5+0.5*vn(vec2(L.x*0.9,L.y*0.9+sd)); c=mix(hx(0x17130f),hx(0x3a3028),gr*ch); } float nl=length(vec2(abs(L.x)-Mt.w*0.86,L.y)); if(m==3&&nl<0.35) c*=0.35; ln.y+=(gr-0.5)*0.5; }
  else if(m==5){ c=mix(hx(0x9a958a),hx(0x6c675e),fb(W.xy*0.3+W.z*0.4+sd)); c*=0.85+0.3*vn(top?W.xy*1.4:W.xz*1.4); }
  else if(m==25){ vec2 e6=vec2(Mt.w,Mt.z)-abs(L.xy); c=vec3(0.02,0.022,0.03); al=0.62*smoothstep(0.0,5.0,min(e6.x,e6.y)); }
  else if(m==6){ // brick dust and broken plaster, thinning out over the floor
    vec2 p=W.xy; float e=Mt.w; float d=L.z; float n=fb(p*0.14+sd*0.0), g=h2(floor(p*0.95)+3.0), g2=h2(floor(p*0.42)+8.0); al=smoothstep(0.30,0.62,d+0.55*(n-0.5)); c=mix(hx(0x6e6153),hx(0x8a7d6a),fb(p*0.22+4.0)); c=mix(c,hx(0x6a4335),smoothstep(0.4,0.7,fb(p*0.09+20.0))*0.6); if(g>0.86) c=mix(c,g>0.93?hx(0xb0a694):hx(0x7a4636),0.8); if(g2>0.9) c*=0.72; c*=0.8+0.35*vn(p*1.3); ln=vec2(vn(p*0.8)-0.5,vn(p*0.8+9.0)-0.5)*0.8; al*=0.55+0.45*step(0.5,g+al*0.6); }
  else if(m==7){ c=mix(hx(0x0b0a0a),hx(0x201a17),vn(q)); }
  else if(m==8){ c=hx(0x1a2226); sp=0.8; }
  else if(m==9){ c=mix(hx(0xa39c8c),hx(0x5e564a),fb(q*0.8+sd)); }
  else if(m==10){ vec3 b=Sd.rgb; c=b*(0.80+0.34*fb(q*0.05+3.0))*(0.94+0.12*vn(q*2.6));
    float run=fb(vec2(q.x*0.32+7.0,q.y*0.02)); if(face) c*=1.0-0.38*smoothstep(0.5,0.72,run)*smoothstep(6.0,44.0,q.y);
    float pe=fb(q*0.085+17.0); float bare=smoothstep(0.66,0.68,pe); c=mix(c,hx(0x7d7a72)*(0.7+0.5*fb(q*0.5)),bare); ln+=vec2(dFdx(bare),-dFdy(bare))*0.4;
    float ck=abs(fb(q*0.034+41.0)-0.5); c*=1.0-0.5*(1.0-smoothstep(0.0,0.006,ck)); c=mix(c,hx(0x4a4438),0.55*smoothstep(12.0,0.0,q.y+7.0*(vn(q*0.15)-0.5))*float(face)); }
  else if(m==11||m==24){ float u=m==24?L.x:q.x; float r=sin(u*1.32); ln=vec2(cos(u*1.32)*0.55,0.0); float ru=fb(vec2(u*0.10,(m==24?L.y:q.y)*0.035)+sd*0.1), rs=smoothstep(0.56,0.76,ru+0.12*(fb(q*0.6)-0.5)); c=Sd.rgb*(0.80+0.16*r)*(0.88+0.2*fb(q*0.1)); c=mix(c,mix(hx(0x5e3a28),hx(0x3c2a22),fb(q*0.5)),rs*0.75); float jt=abs(fract((m==24?L.y:q.y)/62.0)-0.5)*62.0; c*=1.0-0.35*(1.0-smoothstep(0.3,0.9,jt)); sp=0.22*(1.0-rs); if(m==24){ float nl=length(vec2(fract(u*0.21)-0.5,(fract(L.y/20.6)-0.5)*4.3)); if(nl<0.09) c*=0.5; } }
  else if(m==12){ float b=q.y/4.3, f=fract(b), row=floor(b); float jn=abs(fract((q.x+h1(row)*60.0)/64.0)-0.5)*64.0; c=Sd.rgb*(0.84+0.22*h1(row*3.7+2.0))*(0.88+0.24*fb(vec2(q.x*0.09,row*2.1))); float pl=fb(vec2(q.x*0.16,q.y*0.55)+9.0+row); c=mix(c,hx(0x77706a)*(0.7+0.5*fb(vec2(q.x*0.5,q.y*3.0))),smoothstep(0.55,0.62,pl)); c*=0.52+0.48*smoothstep(0.0,0.24,f); c*=1.0-0.35*(1.0-smoothstep(0.2,0.6,jn)); ln.y=(f<0.2?-0.5:0.1); c=mix(c,hx(0x3e4a2c),0.4*smoothstep(12.0,0.0,q.y)*smoothstep(0.4,0.7,fb(q*0.15))); }
  else if(m==13){ vec3 b=Sd.rgb; if(face||!top){ if(q.y<24.0){ vec2 g=fract(q/5.0), e2=min(g,1.0-g); float j=smoothstep(0.03,0.10,min(e2.x,e2.y)); float id2=h2(floor(q/5.0)); c=mix(b*0.5,b*(0.80+0.14*id2),j); sp=0.35*j; if(id2>0.965) c=hx(0x57524a); } else if(q.y<25.6) c=b*0.45; else { c=mix(b,vec3(0.50,0.485,0.44),0.6)*(0.70+0.24*fb(q*0.07)); float dm=fb(q*0.05+23.0); c*=1.0-0.4*smoothstep(0.5,0.75,dm); }
      float gr=fb(q*0.1+5.0); c*=1.0-0.35*smoothstep(0.55,0.8,gr); } else c=mix(b,vec3(0.5),0.6)*(0.7+0.3*fb(q*0.4)); }
  else if(m==14){ vec2 p=W.xy; float g=h2(floor(p*1.5)), g2=h2(floor(p*0.8)+4.0); c=mix(hx(0x5a5853),hx(0x403f3f),fb(p*0.035)); c*=0.80+0.42*g*step(0.35,g); if(g2>0.93) c*=1.25; ln=(vec2(vn(p*1.6),vn(p*1.6+9.0))-0.5)*0.7;
    vec2 sm=abs(fract(p/vec2(118.0,74.0))-0.5)*vec2(118.0,74.0); float bare=smoothstep(0.52,0.66,fb(p*0.022+8.0)); vec3 felt=mix(hx(0x2d2d2f),hx(0x3a3937),fb(p*0.2)); c=mix(c,felt,bare*0.9); ln*=1.0-0.8*bare; float sj=min(sm.x,sm.y); c=mix(c,hx(0x2a2a2b),(1.0-smoothstep(0.5,1.7,sj+1.4*(vn(p*0.4)-0.5)))*0.5*smoothstep(0.25,0.6,fb(p*0.04+90.0)));
    vec2 cell=floor(p/66.0), cp=fract(p/66.0)*66.0; float ch=h2(cell+Sd.w*0.0+2.0); if(ch>0.80){ vec2 c0=vec2(12.0,14.0)+20.0*vec2(h2(cell+5.0),h2(cell+9.0)), sz=vec2(9.0)+13.0*vec2(h2(cell+7.0),h2(cell+1.0)); vec2 dd=abs(cp-c0-10.0)-sz+1.6*(vn(p*0.5)-0.5); float in2=1.0-smoothstep(-0.4,0.4,max(dd.x,dd.y)); c=mix(c,hx(0x1f1f21)*(0.85+0.4*fb(p*0.3)),in2*0.9); ln*=1.0-in2; sp=0.25*in2; }
    float wt=smoothstep(0.585,0.625,fb(p*0.0145+31.0)+0.05*(vn(p*0.15)-0.5)); c=mix(c,c*0.62+vec3(0.01,0.014,0.02),wt); sp=mix(sp,0.75,wt); ln*=1.0-0.93*wt; float mossy=smoothstep(0.6,0.72,fb(p*0.05+60.0)); c=mix(c,hx(0x494c36)*(0.7+0.5*g),mossy*0.4*(1.0-wt)); }
  else if(m==15){ vec2 p=L.xy; float row=floor(p.y/5.2), f=fract(p.y/5.2), u=p.x+h1(row*1.7+sd)*9.0; float tab=floor(u/8.6), fu=fract(u/8.6); float a=h2(vec2(tab,row)+sd); c=Sd.rgb*(0.70+0.52*a)*(0.88+0.24*vn(p*1.6)); c*=mix(1.0,0.45,(1.0-smoothstep(0.0,0.20,f))); c*=1.0-0.45*(1.0-smoothstep(0.02,0.09,min(fu,1.0-fu))); ln=vec2((a-0.5)*0.25,(f<0.2?0.4:-0.06));
    float ws=fb(vec2(p.x*0.03,p.y*0.012)+sd); c*=0.80+0.42*ws; c=mix(c,hx(0x4a4d38)*(0.6+0.7*a),0.5*smoothstep(0.54,0.74,fb(p*0.035+sd+12.0)));
    float hl=fb(p*0.02+sd*3.1+77.0)*0.9+0.1*vn(p*0.02+sd+5.0)+0.03*(a-0.5); if(hl>0.70){ float lath=fract(p.y/7.0); c=mix(hx(0x6e5a40),hx(0x4c3d2c),fb(vec2(p.x*0.2,p.y*2.0)))*(lath<0.14?0.45:0.8); ln=vec2(0.0); if(hl>0.735){ float rf=abs(fract(p.x/21.0)-0.5)*21.0; c=rf<1.7?hx(0x4a3b2a):hx(0x0c0b0b); } } }
  else if(m==16||m==17){ c=Sd.rgb*(0.82+0.3*fb(q*0.12+sd)); float ru=fb(q*0.17+sd*1.3+4.0); c=mix(c,hx(0x4f3527),smoothstep(0.60,0.74,ru)*0.7); sp=0.2; if(m==17){ if(face){ float lv=fract(q.y/2.3); c*=lv<0.35?0.55:1.0; } else if(top){ vec2 e3=vec2(Mt.w)-abs(L.xy); if(min(e3.x,e3.y)<0.6) c*=1.2; } } c*=1.0-0.3*smoothstep(0.5,0.75,fb(q*0.09+30.0)); }
  else if(m==18){ float r=length(L.xy)/Mt.w, an=atan(L.y,L.x); c=hx(0x101214); float bl=smoothstep(0.1,0.35,sin(an*5.0+r*2.2)); c=mix(c,hx(0x4e5356),bl*0.8*step(r,0.86)); if(r<0.2) c=hx(0x5c6062); float gd=min(abs(fract(r*5.0)-0.5)*2.0,1.0); if(gd<0.16||r>0.92) c=hx(0x80868a); if(r>1.0) c=hx(0x6a7074); }
  else if(m==19){ c=mix(hx(0x141c22),hx(0x33424c),clamp(0.5+0.5*sin(q.x*0.09+q.y*0.13+sd),0.0,1.0)*0.7); c=mix(c,hx(0x6c675c),0.4*smoothstep(0.45,0.7,fb(q*0.16+sd))); sp=0.75; float ck=abs(fb(q*0.06+sd*2.0)-0.5); c=mix(c,vec3(0.42),0.55*(1.0-smoothstep(0.0,0.006,ck))); }
  else if(m==20){ if(face){ vec2 uv=vec2(L.x/Mt.w*0.5+0.5,0.5-L.z/Mt.z*0.5); vec4 t=texture(uSg,Sd.xy+uv*Sd.zw); c=t.rgb; float w2=fb(W.xz*0.16+4.0); c*=0.72+0.5*w2; float rr2=fb(vec2(W.x*0.3,W.z*0.09)+8.0); c=mix(c,hx(0x5a3522),smoothstep(0.6,0.72,rr2)*0.75); c*=1.1; } else if(Mt.z>0.0&&abs(L.z)<0.01){ vec2 uv=L.xy/vec2(Mt.w,Mt.z)*0.5+0.5; vec4 t=texture(uSg,Sd.xy+uv*Sd.zw); float wn=smoothstep(0.62,0.40,fb(W.xy*0.12+3.0))*0.75+0.25; al=t.a*wn*0.9; c=t.rgb/max(t.a,0.01)*0.8; } else c=hx(0x4a4c4c); }
  else if(m==21){ float st=step(0.5,fract(L.x/7.4)); c=mix(vec3(0.62,0.58,0.50),Sd.rgb,st)*(0.72+0.4*fb(q*0.12)); float tr=fb(q*0.13+sd); if(tr>0.68) al=0.0; }
  else if(m==22){ vec2 p=L.xy; c=Sd.rgb*(0.74+0.4*fb(p*0.11+sd)); float fo=sin(p.x*0.55+3.0*fb(p*0.06)); c*=0.90+0.13*fo; ln=vec2(cos(p.x*0.55)*0.3,0.1); vec2 e4=vec2(Mt.w,Mt.z)-abs(p)+2.4*(fb(p*0.12+sd)-0.5); al=smoothstep(0.0,0.5,min(e4.x,e4.y)); sp=0.3; }
  else if(m==23){ vec2 z=top?vec2(17.0,15.0):vec2(15.0,7.8); float row=floor(q.y/z.y); vec2 f=vec2(fract(q.x/z.x+0.5*mod(row,2.0)),fract(q.y/z.y))*z; vec2 e5=min(f,z-f); float j=smoothstep(0.25,0.8,min(e5.x,e5.y)+0.3*(vn(q*0.9)-0.5)); float id3=h2(vec2(floor(q.x/z.x+0.5*mod(row,2.0)),row)); c=mix(hx(0x8c887c),hx(0x67645c),id3)*(0.74+0.5*fb(q*0.18+id3*9.0)); c=mix(hx(0x33322d),c,j); float li=fb(q*0.12+40.0); c=mix(c,hx(0x55603a),0.6*smoothstep(0.5,0.68,li)); c=mix(c,hx(0xa9a593),0.35*smoothstep(0.62,0.7,fb(q*0.21+3.0))); ln=(vec2(f.x<z.x*0.5?-1.0:1.0,f.y<z.y*0.5?-1.0:1.0))*(1.0-j)*0.4; }
  float soot=Mt.w; if(m<2&&soot>0.0){ float s=soot*smoothstep(0.2,0.75,fb(q*vec2(0.09,0.05)+sd*0.0)); c=mix(c,hx(0x14110f),s*0.8); }
  // the light it stands in: darker toward its foot and in under things, the face turned from the sky a shade down
  if(m!=6&&m!=14&&m!=15&&m!=22&&m!=25){ float ao=0.66+0.34*smoothstep(0.0,11.0,W.z); if(top) ao=mix(ao,1.0,0.6); c*=ao; c*=face?1.34:top?1.0:1.05; }
  vec2 n2=N.xy*vec2(0.85,0.40); if(face) n2+=vec2(ln.x,-ln.y*0.45)*0.6; else n2+=ln*0.5; float l=length(n2); if(l>0.95) n2*=0.95/l;
  if(m==15||m==24) c*=1.0+0.30*N.y+0.22*N.x;
  if(m==15||m==24) n2=N.xy*0.55+ln*vec2(0.5,0.4);
  o0=vec4(c*al,al); o1=vec4((n2*0.5+0.5)*al,sp*al,al); }`;

// ---- setting it out ----
let seed = 1;
export const reseed = n => {
  seed = 1 + (Math.abs(n | 0) % 2147483645);
  for (let k = 0; k < 6; k++) rnd();
};
export const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  },
  rr = (a, b) => a + (b - a) * rnd();
export const hash = (x, y) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const wave = (s, k) => {
  const i = Math.floor(s),
    f = s - i,
    u = f * f * (3 - 2 * f);
  return hash(i, k) * (1 - u) + hash(i + 1, k) * u;
};
// a box: its middle, half its size, turned (yaw) and tipped (pitch, along its length), and what it's made of
export function box(L, x, y, z, hx, hy, hz, mat, o = {}) {
  const cy = Math.cos(o.yaw || 0),
    sy = Math.sin(o.yaw || 0),
    cp = Math.cos(o.pitch || 0),
    sp = Math.sin(o.pitch || 0),
    cr = Math.cos(o.roll || 0),
    sr = Math.sin(o.roll || 0),
    s = o.s ?? rnd() * 50,
    rot = (a, b, c) => {
      const b1 = b * cr - c * sr,
        c1 = b * sr + c * cr,
        a1 = a * cp - c1 * sp,
        c2 = a * sp + c1 * cp;
      return [a1 * cy - b1 * sy, a1 * sy + b1 * cy, c2];
    };
  for (const [ax, sg] of FACES) {
    const n = rot(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0);
    if (n[1] * T + n[2] < 0.02) continue; // (turned away)
    const h = [hx, hy, hz],
      a = (ax + 1) % 3,
      b = (ax + 2) % 3,
      q = [];
    for (const [u, v] of CORNERS) {
      const l = [0, 0, 0];
      l[ax] = sg * h[ax];
      l[a] = u * h[a];
      l[b] = v * h[b];
      const w = rot(...l);
      q.push([x + w[0], y + w[1], z + w[2], ...l]);
    }
    L.push({ q, n, m: [mat, s, o.run || 0, o.w ?? 0], sd: o.sd || SD });
  }
}
const FACES = [
    [0, 1],
    [0, -1],
    [1, 1],
    [2, 1],
    [2, -1],
    [1, -1],
  ],
  CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ];
// a flat piece of anything, three or four corners in order, seen if it faces the eye: a roof's slope, a gable. ls: each
// corner's place on it (what its pattern is laid out by)
export function face(L, ps, ls, mat, o = {}) {
  const [a, b, c] = ps,
    u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map(q => q / l);
  if (n[2] < 0 || (Math.abs(n[2]) < 1e-6 && n[1] < 0)) n = n.map(q => -q);
  if (n[1] * T + n[2] < 0.02) return;
  const at = (ps.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]).map(k => [...ps[k], ls[k][0], ls[k][1], 0]);
  for (let k = 0; k < at.length; k += 3) {
    const q = [at[k], at[k + 1], at[k + 2]];
    L.push({ q, n, m: [mat, o.s ?? 0, o.run || 0, o.w ?? 0], sd: o.sd || SD });
  }
}
// a round one, standing: a vent, a tank, a fan's housing
export function drum(L, x, y, z0, z1, r, mat, o = {}) {
  const N = o.n || 12;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2,
      b = ((k + 1) / N) * Math.PI * 2,
      p = [x + Math.cos(a) * r, y + Math.sin(a) * r],
      q = [x + Math.cos(b) * r, y + Math.sin(b) * r],
      n = [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0],
      sd = o.sd || SD,
      m = [mat, o.s ?? 0, 0, r];
    if (n[1] > 0.02) {
      const w = [
        [...p, z0, a * r, z0, 0],
        [...q, z0, b * r, z0, 0],
        [...q, z1, b * r, z1, 0],
        [...p, z1, a * r, z1, 0],
      ];
      for (const t of [
        [0, 1, 2],
        [0, 2, 3],
      ])
        L.push({ q: t.map(j => w[j]), n, m, sd });
    }
    L.push({
      q: [
        [x, y, z1, 0, 0, 0],
        [...p, z1, p[0] - x, p[1] - y, 0],
        [...q, z1, q[0] - x, q[1] - y, 0],
      ],
      n: [0, 0, 1],
      m: [o.top ?? mat, o.s ?? 0, 0, r],
      sd,
    });
  }
}
let SD = [0, 0, 0, 62];
// is this tile one of a ruin's walls
const ruinAt = (tx, ty) => houses.find(o => !o.roof && tx >= o.x && ty >= o.y && tx < o.x + o.w && ty < o.y + o.h);
export const wall = (tx, ty) => ttype[ty * MW + tx] === 5;

// a ruin that is still a house: its corners up and no more than a doorway or two out of its walls (game/doors.js hangs
// doors in those)
const STAND = new WeakMap();
function standing(o) {
  if (STAND.has(o)) return STAND.get(o);
  let gaps = 0,
    corner = true;
  for (let x = o.x; x < o.x + o.w; x++)
    for (let y = o.y; y < o.y + o.h; y++) {
      const ex = x === o.x || x === o.x + o.w - 1,
        ey = y === o.y || y === o.y + o.h - 1;
      if (!(ex || ey) || wall(x, y)) continue;
      gaps++;
      if (ex && ey) corner = false;
    }
  const st = corner && gaps <= 4 && !o.big;
  STAND.set(o, st);
  return st;
}
// a doorway in one of those: its frame, the head of it across, a worn step
function frameOf(o, tx, ty, L) {
  const hz = ty === o.y || ty === o.y + o.h - 1,
    x0 = tx * TILE,
    y0 = ty * TILE,
    lo = hz ? wall(tx - 1, ty) : wall(tx, ty - 1),
    hi = hz ? wall(tx + 1, ty) : wall(tx, ty + 1),
    mid = hz
      ? ty === o.y
        ? y0 + THICK / 2
        : y0 + TILE - THICK / 2
      : tx === o.x
        ? x0 + THICK / 2
        : x0 + TILE - THICK / 2,
    put = (s, c, z, hs, hc, hz2, m) =>
      hz ? box(L, x0 + s, c, z, hs, hc, hz2, m) : box(L, c, y0 + s, z, hc, hs, hz2, m);
  reseed((ty * MW + tx) * 7919);
  SD = [0, 0, 0, 60];
  if (lo) put(1.6, mid, 27, 1.6, 4.4, 27, M.sash);
  if (hi) put(TILE - 1.6, mid, 27, 1.6, 4.4, 27, M.sash);
  put(20, mid, 55.6, 20, 4.8, 1.7, M.sash);
  put(20, mid, 0.5, 20, THICK / 2, 0.5, M.stone);
}
// one tile of a ruin's wall
function tileOf(o, tx, ty, L) {
  const x0 = tx * TILE,
    y0 = ty * TILE,
    W = tx === o.x,
    E = tx === o.x + o.w - 1,
    N = ty === o.y,
    S = ty === o.y + o.h - 1,
    hk = o.x * 31 + o.y * 17,
    r0 = hash(hk, 1),
    look = [r0, hash(hk, 2), hash(hk, 3), TOP],
    soot = hash(hk, 4) > 0.62 ? 0.3 + 0.45 * hash(hk, 5) : 0,
    whole = standing(o),
    i = ty * MW + tx;
  reseed(i * 7919 + hk * 104729);
  // how high it was left standing, along the wall (s: how far round), falling away toward a gap that was knocked through
  const tall = (s, gapA, gapB, len) => {
    const w = wave(s / 74, hk) * 0.75 + wave(s / 21, hk + 9) * 0.25;
    let h = w > 0.47 ? TOP : 17 + (TOP - 17) * Math.max(0, (w - 0.16) / 0.31);
    if (whole) h = Math.max(h, w > 0.3 ? TOP : 49); // (a house with its doors still on: a shell, only its roof gone)
    const near = Math.min(gapA ? len : 99, gapB ? TILE - len : 99);
    if (!whole && near < 26 && hash(Math.round(s / 40), hk + 3) < 0.6) h = Math.min(h, 15 + near * 1.9);
    if (h < TOP - 3)
      h += (hash(Math.round(s / 7), hk + 5) - 0.5) * 5.5 + (hash(Math.round(s / 3.5), hk + 6) - 0.5) * 2.4;
    return Math.max(12, Math.min(TOP, Math.round(h / BH) * BH));
  };
  let sum = 0,
    cnt = 0;
  // a length of wall: across the screen (N or S side) or up it (W or E). in_: which way is indoors
  const run = (across, lo, hi, a0, a1, face) => {
    // a0..a1: the wall's thickness on the other axis; face: +1 its inner side is the +y/+x one
    const gapA = across ? !wall(tx - 1, ty) : !wall(tx, ty - 1),
      gapB = across ? !wall(tx + 1, ty) : !wall(tx, ty + 1),
      base = across ? tx * TILE : ty * TILE + 5000,
      side = (across ? (N ? 1 : 2) : W ? 3 : 4) * 700,
      win =
        across && lo <= x0 + 1 && hi >= x0 + 39
          ? S
            ? WINAT.has(i)
              ? 2
              : hash(i, 21) < 0.34
                ? 1
                : 0
            : hash(i, 22) < 0.22
              ? 1
              : 0
          : 0,
      wl = x0 + 11,
      wr = x0 + 29;
    if (win === 2) look[3] = TOP;
    for (let p = lo; p < hi - 0.01; p += 3.5) {
      const w = Math.min(3.5, hi - p),
        mid = p + w / 2,
        h = win === 2 ? TOP : tall(base + side + (mid - (across ? x0 : y0)), gapA, gapB, mid - (across ? x0 : y0)),
        inW = win && mid > wl && mid < wr,
        sd = [look[0], look[1], look[2], h];
      sum += h;
      cnt++;
      const part = (z0, z1, tw = 0) => {
        if (z1 - z0 < 0.5) return;
        const om = { run: across ? 0 : 1, sd, w: soot, s: hk % 97 },
          half = (a1 - a0) / 2,
          outer = face > 0 ? a0 + half * 0.42 : a1 - half * 0.42,
          inner = face > 0 ? a1 - half * 0.58 : a0 + half * 0.58,
          dz = tw && h < TOP - 3 ? BH * Math.floor(rr(0, 3)) : 0; // (the inner skin broken a course or two differently)
        const put = (c, hw, m, zz) =>
          across
            ? box(L, mid, c, (z0 + zz) / 2, w / 2, hw, (zz - z0) / 2, m, om)
            : box(L, c, mid, (z0 + zz) / 2, hw, w / 2, (zz - z0) / 2, m, om);
        put(outer, half * 0.42, M.ext, z1);
        put(inner, half * 0.58, M.plaster, Math.max(z0 + 0.6, z1 - dz));
      };
      if (inW) {
        part(0, Math.min(h, 20.3));
        if (h > 50) part(49.3, h, 1);
      } else part(0, h, 1);
    }
    if (win) {
      const yc = (a0 + a1) / 2,
        full = win === 2 || tall(base + side + 20, gapA, gapB, 20) > 50;
      box(L, x0 + 20, yc + (S ? 1.2 : 0), 21.2, 10.6, (a1 - a0) / 2 + 1.4, 0.95, M.stone); // the sill
      if (full) box(L, x0 + 20, yc + 0.3, 48, 11.4, (a1 - a0) / 2 + 0.4, 1.6, M.stone); // and the lintel
      const fy = S ? a1 - 4 : a0 + 4,
        jamb = full ? 46 : 34;
      for (const xx of [wl + 0.7, wr - 0.7]) box(L, xx, fy, 21 + (jamb - 21) / 2, 0.7, 0.8, (jamb - 21) / 2, M.sash);
      if (full) box(L, x0 + 20, fy, 45.6, 9, 0.8, 0.7, M.sash);
      if (win === 2) {
        box(L, x0 + 20, fy - 0.6, 33.5, 8.4, 0.2, 12, M.glass);
        box(L, x0 + 20, fy, 33.4, 9, 0.7, 0.7, M.sash);
        box(L, x0 + 20, fy, 33.5, 0.55, 0.6, 12, M.sash);
      } else if (rnd() < 0.5)
        for (let k = 0; k < 2; k++)
          box(L, x0 + 20 + rr(-1, 1), fy + 1.6, 27 + k * 9 + rr(-1, 1), 11.5, 0.5, 2.1, M.wood, {
            pitch: rr(-0.14, 0.14),
            w: 11.5,
          }); // boarded, some of it
    }
  };
  const ax0 = W ? THICK : 0,
    ax1 = E ? TILE - THICK : TILE;
  if (W) run(false, y0, y0 + TILE, x0, x0 + THICK, 1);
  if (E) run(false, y0, y0 + TILE, x0 + TILE - THICK, x0 + TILE, -1);
  if (N) run(true, x0 + ax0, x0 + ax1, y0, y0 + THICK, 1);
  if (S) run(true, x0 + ax0, x0 + ax1, y0 + TILE - THICK, y0 + TILE, -1);
  const mean = cnt ? sum / cnt : 30;
  // a chimney on the back wall of a house, its breast and hearth indoors, the stack standing over what's left
  const chim = N && !W && !E && !o.big && tx === o.x + 1 + Math.floor(hash(hk, 11) * (o.w - 2)) && hash(hk, 12) < 0.7;
  if (chim) {
    const cx = x0 + 20,
      c0 = y0 + 8,
      om = { sd: [look[0], look[1], look[2], 100], w: 0.35, s: hk % 97 },
      hs = 74 + 20 * hash(hk, 13);
    box(L, cx, y0 + 16, 19, 13, 9, 19, M.ext, om);
    box(L, cx, y0 + 25.2, 9, 7, 0.2, 8.6, M.dark);
    box(L, cx, y0 + 25.4, 19, 9.6, 1.2, 1.1, M.stone);
    box(L, cx, c0 + 1, 38 + (hs - 38) / 2, 8.5, 7.5, (hs - 38) / 2, M.ext, om);
    box(L, cx, c0 + 1, hs + 1.2, 9.8, 8.8, 1.3, M.stone);
    box(L, cx, c0 + 1, hs + 2.6, 5.8, 4.8, 0.2, M.dark);
  }
  // what came down: dust thinning out over the floor, bricks heaped against the foot of the wall, a plank or two
  const inX = [x0 + (W ? THICK : 0), x0 + (E ? TILE - THICK : TILE)],
    inY = [y0 + (N ? THICK : 0), y0 + (S ? TILE - THICK : TILE)],
    foot = (x, y) => {
      // 1 at the wall, 0 where the tile ends
      let d = 0;
      if (W) d = Math.max(d, 1 - (x - inX[0]) / 27);
      if (E) d = Math.max(d, 1 - (inX[1] - x) / 27);
      if (N) d = Math.max(d, 1 - (y - inY[0]) / 27);
      if (S) d = Math.max(d, 1 - (inY[1] - y) / 27);
      const out = Math.max(W ? x0 - x : 0, E ? x - x0 - TILE : 0, N ? y0 - y : 0, S ? y - y0 - TILE : 0, 0);
      return Math.max(0, Math.min(1, d) * (1 - out / 5));
    },
    lost = 1 - (mean - 12) / (TOP - 12);
  for (let gy = N ? -8 : 0; gy < TILE + (S ? 8 : 0); gy += 4)
    for (let gx = W ? -8 : 0; gx < TILE + (E ? 8 : 0); gx += 4) {
      const q = CORNERS.map(([u, v]) => {
        const x = x0 + gx + 2 + u * 2,
          y = y0 + gy + 2 + v * 2;
        return [x, y, 0.1, 0, 0, foot(x, y) * 1.15];
      });
      L.push({ q, n: [0, 0, 1], m: [M.dust, 0, 0, 0], sd: look });
    }
  const nb = Math.round(12 + 26 * lost);
  for (let k = 0; k < nb; k++) {
    const x = rr(inX[0], inX[1]),
      y = rr(inY[0], inY[1]),
      f = foot(x, y);
    if (rnd() > f * f * 1.25 + 0.05) continue;
    const z = 0.9 + f * f * 9 * (0.35 + 0.65 * lost) * rr(0.4, 1),
      half = rnd() < 0.35 ? 0.55 : 1;
    box(L, x, y, z, 3.3 * half, 1.6, 1.25, M.brick, {
      yaw: rr(0, 6.28),
      pitch: rr(-0.5, 0.5) * f,
      roll: rr(-0.5, 0.5) * f,
    });
  }
  for (let k = 0; k < 2; k++) {
    if (rnd() > 0.3 + 0.25 * lost) continue;
    const len = rr(9, 17),
      x = rr(inX[0] + 4, inX[1] - 4),
      y = rr(inY[0] + 3, inY[1] - 2);
    box(L, x, y, 2 + foot(x, y) * 6, len, rr(0.9, 1.5), 0.7, soot && rnd() < 0.7 ? M.burnt : M.wood, {
      yaw: rr(0, 6.28),
      pitch: rr(-0.18, 0.18),
      w: len,
    });
  }
  // a few outside, where they rolled
  for (let k = 0; k < 5; k++) {
    if (rnd() > 0.25 + lost * 0.5) continue;
    const x = N || S ? rr(x0, x0 + TILE) : W ? x0 - rr(1, 5) : x0 + TILE + rr(1, 5),
      y = S ? y0 + TILE + rr(1, 5) : N ? y0 - rr(1, 5) : rr(y0, y0 + TILE);
    box(L, x, y, 1.2, 3.3, 1.6, 1.25, M.brick, { yaw: rr(0, 6.28) });
  }
  return [mean, [W, E, N, S]];
}

// ---- drawing it into the sheet ----
export function buildMasonry() {
  MAS.at.clear();
  MAS.h.clear();
  MAS.roof.clear();
  MAS.frames = [];
  MAS.on = false;
  if (!gl || typeof document === 'undefined') return;
  const { walls, roofs, words } = planBuildings(); // (those with roofs: houses.js)
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      if (roofedAt(tx, ty)) continue; // (a wall shared with one that has its roof is that one's)
      const o = ruinAt(tx, ty);
      if (!o) continue;
      const edge = tx === o.x || ty === o.y || tx === o.x + o.w - 1 || ty === o.y + o.h - 1;
      if (!edge || (!wall(tx, ty) && !standing(o))) continue;
      const L = [],
        up = wall(tx, ty),
        [h, side] = up ? tileOf(o, tx, ty, L) : [frameOf(o, tx, ty, L) || 55, null];
      walls.push({ i: ty * MW + tx, L, h, side, frame: !up, fy: (ty + 1) * TILE });
    }
  try {
    if (words) texS = texFromCanvas(words, false);
    if (walls.length)
      render(walls, WALLS, 3.2, 8.4e6, (p, r) => {
        r.side = p.side;
        MAS.at.set(p.i, r);
        MAS.h.set(p.i, p.h * T);
      });
    if (roofs.length)
      render(roofs, ROOFS, 2.7, 5.2e6, (p, r) => {
        r.rise = p.rise;
        MAS.roof.set(p.o, r);
      });
    MAS.on = true;
    MAS.frames = walls.filter(p => p.frame).map(p => [p.i, p.fy]);
  } catch (e) {
    MAS.at.clear();
    MAS.roof.clear();
    console.warn('The First Dead: the buildings stand as painted this time', e);
  }
  if (texS) gl.deleteTexture(texS);
  texS = null;
}
// pieces: each a list of faces (L), drawn as the camera sees it, side by side on the sheet; S: how many of its dots to a
// unit, as many as the sheet has room for; done: told where on it each piece came to be
function render(pieces, sheet, S, room, done) {
  if (!P) P = program(VS, FS);
  if (!tex0) {
    const z = document.createElement('canvas');
    z.width = z.height = 2;
    tex0 = texFromCanvas(z, false);
  }
  for (const p of pieces) {
    p.x0 = p.y0 = 1e9;
    p.x1 = p.y1 = -1e9;
    for (const f of p.L)
      for (const v of f.q) {
        const y = v[1] - v[2] * T;
        p.x0 = Math.min(p.x0, v[0] - 0.7);
        p.x1 = Math.max(p.x1, v[0] + 0.7);
        p.y0 = Math.min(p.y0, y - 0.7);
        p.y1 = Math.max(p.y1, y + 0.7);
      }
  }
  pieces.sort((a, b) => b.y1 - b.y0 - (a.y1 - a.y0));
  const cap = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  let tall;
  for (let t = 0; ; t++, S *= 0.93) {
    if (t > 60)
      throw new Error('no room on the sheet: ' + pieces.map(p => [p.x0, p.x1, p.y0, p.y1].map(Math.round)).join(' '));
    let x = 0,
      y = 0,
      sh = 0,
      fits = true;
    for (const p of pieces) {
      p.w = Math.ceil((p.x1 - p.x0) * S) + 2;
      p.ph = Math.ceil((p.y1 - p.y0) * S) + 2;
      if (p.w > AW) fits = false;
      if (x + p.w > AW) {
        y += sh;
        x = sh = 0;
      }
      p.px = x;
      p.py = y;
      x += p.w;
      sh = Math.max(sh, p.ph);
    }
    tall = y + sh;
    if (fits && tall <= cap && tall * AW <= room) break;
  }
  for (const k of ['a', 'n']) {
    if (sheet[k]) gl.deleteTexture(sheet[k]);
    sheet[k] = makeTex(AW, tall, false);
  }
  sheet.w = AW;
  sheet.h = tall;
  sheet.S = S;
  const old = gl.getParameter(gl.FRAMEBUFFER_BINDING),
    vp = gl.getParameter(gl.VIEWPORT),
    n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)),
    ms = gl.createFramebuffer(),
    out = gl.createFramebuffer(),
    mid = gl.createFramebuffer(),
    strip = makeTex(AW, SH, false),
    rb = [0, 1, 2].map(k => {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, k < 2 ? gl.RGBA8 : gl.DEPTH_COMPONENT24, AW, SH);
      return r;
    }),
    vao = gl.createVertexArray(),
    vbo = gl.createBuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, rb[1]);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[2]);
  gl.useProgram(P.p);
  gl.uniform2f(P.u.uR, AW, SH);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texS || tex0);
  gl.uniform1i(P.u.uSg, 0);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const F = 20;
  let at = 0;
  for (const [k, sz] of [3, 3, 3, 3, 4, 4].entries()) {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, sz, gl.FLOAT, false, F * 4, at * 4);
    at += sz;
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const last = f =>
    f.m[0] === M.dust ? 1 : f.m[0] === M.sign || f.m[0] === M.tarp ? 0.5 : f.m[0] === M.shade ? 0.6 : 0; // (what's half through, the dust, goes in last, over what it lies on)
  for (let top = 0; top < tall; top += SH) {
    const faces = [];
    for (const p of pieces)
      if (p.py < top + SH && p.py + p.ph > top)
        for (const f of p.L) {
          let a = 1e9,
            b = -1e9;
          for (const q of f.q) {
            const y = p.py + 1 + (q[1] - q[2] * T - p.y0) * S;
            a = Math.min(a, y);
            b = Math.max(b, y);
          }
          if (a < top + SH && b > top) faces.push([p, f]);
        }
    faces.sort((a, b) => last(a[1]) - last(b[1]));
    let nv = 0;
    for (const [, f] of faces) nv += f.q.length;
    const v = new Float32Array(nv * F);
    let k = 0;
    for (const [p, f] of faces)
      for (const q of f.q) {
        v[k++] = p.px + 1 + (q[0] - p.x0) * S;
        v[k++] = p.py + 1 + (q[1] - q[2] * T - p.y0) * S;
        v[k++] = (q[1] - p.y0) * T + q[2]; // how near the eye
        v[k++] = q[0];
        v[k++] = q[1];
        v[k++] = q[2];
        v[k++] = q[3];
        v[k++] = q[4];
        v[k++] = q[5];
        v[k++] = f.n[0];
        v[k++] = f.n[1];
        v[k++] = f.n[2];
        for (const a of f.m) v[k++] = a;
        for (const a of f.sd) v[k++] = a;
      }
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, AW, SH);
    gl.uniform1f(P.u.uB, top);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, nv);
    const hh = Math.min(SH, tall - top);
    for (const [j, t] of [sheet.a, sheet.n].entries()) {
      // many samples to one (which only works in place), then into its place in the sheet
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mid);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, strip, 0);
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + j);
      gl.blitFramebuffer(0, 0, AW, SH, 0, 0, AW, SH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, mid);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.blitFramebuffer(0, 0, AW, hh, 0, top, AW, top + hh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
  }
  for (const p of pieces) {
    done(p, {
      w: p.x1 - p.x0,
      h: p.y1 - p.y0,
      u0: (p.px + 1) / AW,
      v0: (p.py + 1) / tall,
      u1: (p.px + 1 + (p.x1 - p.x0) * S) / AW,
      v1: (p.py + 1 + (p.y1 - p.y0) * S) / tall,
      cx: (p.x0 + p.x1) / 2,
      cy: (p.y0 + p.y1) / 2,
    });
    p.L = null;
  }
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, old);
  gl.viewport(...vp);
  gl.deleteFramebuffer(ms);
  gl.deleteFramebuffer(out);
  gl.deleteFramebuffer(mid);
  gl.deleteTexture(strip);
  rb.forEach(r => gl.deleteRenderbuffer(r));
  gl.bindVertexArray(null);
  gl.deleteVertexArray(vao);
  gl.deleteBuffer(vbo);
}
// the doorways' frames, by tile, and how far down each stands (render/draw-props.js)
export const doorFrames = () => MAS.frames || [];
// a house's own ground (world/map.js: its floor is laid right up under its walls)
export const isRuin = (tx, ty) => !!ruinAt(tx, ty) || !!roofedAt(tx, ty);
// is this tile one of a ruin's outer walls, and on which side (render/blocks.js: which of them can have a lit window)
export const ruinWall = (tx, ty) => {
  const o = ruinAt(tx, ty);
  return !o ? null : ty === o.y + o.h - 1 ? 's' : 'o';
};
// its shadow: of the wall itself, not of the whole tile
export function wallShadow(i) {
  const r = MAS.at.get(i);
  if (!r || !r.side) return false; // (under a roof, the building's is the whole of it)
  const x = (i % MW) * TILE,
    y = ((i / MW) | 0) * TILE,
    [W, E, N, S] = r.side,
    k = THICK / 4;
  setH(MAS.h.get(i));
  if (W) quad(R.pixel, x + THICK / 2, y + 20, 0, k, 10, 1, 1, 1, 1, 0, 0, 0, 0);
  if (E) quad(R.pixel, x + TILE - THICK / 2, y + 20, 0, k, 10, 1, 1, 1, 1, 0, 0, 0, 0);
  if (N) quad(R.pixel, x + 20, y + THICK / 2, 0, 10, k, 1, 1, 1, 1, 0, 0, 0, 0);
  if (S) quad(R.pixel, x + 20, y + TILE - THICK / 2, 0, 10, k, 1, 1, 1, 1, 0, 0, 0, 0);
  return true;
}
// a tile of it, through the night (render/blocks.js drawBlock)
export function drawWall(i, k = 1) {
  const r = MAS.at.get(i);
  if (!r) return false;
  bset(WALLS.a, tex0, WALLS.n, false);
  quad(r, r.cx, r.cy, 0, 1, 1, k, k, k, 1, 0, 0, 0, 0);
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  return true;
}
// a building's roof (decor.js drawHouseRoofs): one picture, as bright as the open sky leaves it
export function drawRoof(o, k) {
  const r = MAS.roof.get(o);
  if (!r) return false;
  bset(ROOFS.a, tex0, ROOFS.n, false);
  setH(TOP * T + 4 + r.rise * 0.5);
  quad(r, r.cx, r.cy, 0, 1, 1, k, k, k, 1, 0, 0, 0, 0);
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  return true;
}
// how far a door is hung from the middle of its tile: where the wall it's in stands (draw-props.js)
export function doorSet(b) {
  const tx = Math.floor(b.x / TILE),
    ty = Math.floor(b.y / TILE),
    L = wallLine(tx, ty),
    hz = b.side === 0 || b.side === 2;
  if (L) return hz ? [0, (L.h[0] + L.h[1]) / 2 - TILE / 2] : [(L.v[0] + L.v[1]) / 2 - TILE / 2, 0];
  return ruinAt(tx, ty) ? [(b.nx || 0) * 12.5, (b.ny || 0) * 12.5] : [0, 0];
}
