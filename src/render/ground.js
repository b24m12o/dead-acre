/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the ground is made of. The town is painted into one picture (world/map.js: its colours, its lanes, its stains,
// the dead who stay where they fell), at a pixel and a half to the unit: soft, next to people drawn in 3D at the
// screen's own sharpness. Here that picture is laid over real surfaces drawn at full sharpness: dead grass and bare
// dirt growing into each other, asphalt with its chippings and its cracks, concrete, gravel. Each surface is a colour
// against its own average (so the picture keeps its colours, and each place its own) and a height the lights catch.
// The grass creeps over the edge of the walks and the lots; the paint on the road wears off the high stones first.
// And the things that lie on it, modelled: heaps of broken concrete, clumps of dead grass. All of it made by
// tools/ground/build.py. Without it (the pack didn't come) the painted ground is drawn as it was.
import { GS } from '../core/gs.js';
import { rand, randi } from '../core/util.js';
import { PACK, picture } from '../core/assets.js';
import { DLOOK } from '../core/profile.js';
import { FS_VS } from './bake.js';
import { gl, program } from './gl.js';
import { RW, bset, emptyVAO, flush, gfxPreset, quad, setH, viewH, viewW } from './sprites.js';
import { LAYOUT, MH, MW, ROAD, TILE, WH, WW, grid, houses, texMapA, texMapE, texMapN, ttype } from '../world/map.js';
import { PIT, POOL, SPAN, onSpanT, riverPh } from '../world/layouts.js';
import { spanOpen } from '../game/drawbridge.js';
import { poolState } from '../game/pool.js';
import { texFromCanvas } from '../world/nav.js';
import { shockLean, shocking } from '../world/shock.js';

export const GROUND = {
  on: false,
  K: { grass: 0.72, asphalt: 0.78, concrete: 0.75, gravel: 0.66, dirt: 0.75 }, // how much of each surface's colour shows
  tufts: 8,
};
const SIZE = 256, // units of street a surface covers before it comes round again
  N = 1024;
let P = null, // the program
  texM = null, // the surfaces: colour, and height in alpha
  texT = null, // the things that lie on it, their normals, and nothing glowing
  texTN = null,
  tex0 = null,
  texId = null; // which surface each tile is
export const TH = {}; // name -> its place in the sheet
let RUB = [];

const FS = () => `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2D uAlb; uniform sampler2D uEmi; uniform sampler2D uNrm; uniform sampler2DArray uM; uniform sampler2D uId;
uniform vec4 uCam; uniform vec2 uW; uniform vec3 uGr; uniform vec2 uDry; uniform float uK[5]; uniform float uHi; uniform float uRW; uniform vec4 uRiv; uniform vec4 uSpn; uniform vec4 uPol; uniform vec4 uPoS; uniform vec2 uPoW;
in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
int id(vec2 w){ return int(texelFetch(uId,clamp(ivec2(floor(w/${TILE}.0)),ivec2(0),ivec2(${MW - 1},${MH - 1})),0).r*255.0+0.5); }
// a surface at w: twice over, turned and shifted, one giving way to the other in patches, so it never shows its repeat
struct S { vec3 c; float h; vec2 g; };
S surf(int k, vec2 w, float lod, float pat){
  float l=float(k); const float e=1.0/${N}.0, z=1.0/${SIZE}.0; S s;
  vec2 u=w*z; vec4 a=textureLod(uM,vec3(u,l),lod); float ax=textureLod(uM,vec3(u+vec2(e,0),l),lod).a, ay=textureLod(uM,vec3(u+vec2(0,e),l),lod).a;
  s.c=a.rgb; s.h=a.a; s.g=vec2(ax-a.a,ay-a.a);
  if(uHi>0.5 && pat>0.003){ vec2 v=vec2(-w.y,w.x)*z+vec2(0.37,0.71); vec4 b=textureLod(uM,vec3(v,l),lod);
    float bx=textureLod(uM,vec3(v+vec2(0,e),l),lod).a, by=textureLod(uM,vec3(v-vec2(e,0),l),lod).a; // (turned a quarter: so are its slopes)
    s.c=mix(s.c,b.rgb,pat); s.h=mix(s.h,b.a,pat); s.g=mix(s.g,vec2(bx-b.a,by-b.a),pat); }
  return s; }
// Mill River: its banks are the layout's two curves (world/layouts.js riverAt). Deep and dark in the middle and brown at the
// edges, running down the screen: ripples the lamps and the moon catch, streaks of foam drawn out along the current,
// broken white where it meets a bank or a pier. Under the bridge but for the part that's up (uSpn)
float rip(vec2 w, float t){ return vn(vec2(w.x*0.085,w.y*0.036-t*0.62)+3.0)*0.5+vn(vec2(w.x*0.21+t*0.05,w.y*0.10-t*1.25))*0.32+vn(vec2(w.x*0.30-t*0.1,w.y*0.42-t*1.9))*0.18; }
float swl(vec2 w, float t){ return vn(vec2(w.x*0.045+0.6*sin(w.y*0.02),w.y*0.17-t*0.95)+7.0)*0.62+vn(vec2(w.x*0.11-t*0.06,w.y*0.36-t*1.7))*0.38; } // (its ripples lie across the current)
bool river(vec2 w, out vec3 c, out vec2 n){
  if(uRiv.x<0.5) return false; float ph=uRiv.y, t=uRiv.z, ty=w.y/${TILE}.0;
  float l=(25.0+sin(ty*0.21+ph)*1.4+sin(ty*0.53+ph*2.0)*0.45)*${TILE}.0, r=(34.5+sin(ty*0.17+ph+2.0)*1.3+sin(ty*0.61+ph*3.0)*0.4)*${TILE}.0;
  float in0=min(w.x-l,r-w.x); if(in0<0.0) return false;
  bool gap=w.x>uSpn.x&&w.x<uSpn.z&&w.y>uSpn.y-7.0&&w.y<uSpn.w+7.0; float dy=max(uSpn.y-7.0-w.y,w.y-uSpn.w-7.0); // (how far from the bridge)
  if(dy<0.0&&!(gap&&uRiv.w>0.5)) return false;
  float a=rip(w,t), b=swl(w,t); n=vec2(b-swl(w+vec2(2.0,0.0),t),b-swl(w+vec2(0.0,2.0),t))*vec2(1.2,1.5); a=mix(a,b,0.45);
  c=mix(vec3(0.15,0.145,0.105),vec3(0.052,0.082,0.092),smoothstep(0.0,95.0,in0+18.0*(a-0.5))); c*=0.55+0.95*a;
  float st=vn(vec2(w.x*0.11,w.y*0.012-t*0.33)+11.0), fo=smoothstep(0.66,0.86,st)*smoothstep(0.35,0.7,vn(vec2(w.x*0.5,w.y*0.16-t*1.9)))*0.20;
  float e=smoothstep(11.0+7.0*a,1.0,in0); fo=max(fo,e*(0.18+0.30*smoothstep(0.45,0.75,vn(vec2(w.x*0.3,w.y*0.3-t*1.4)))));
  if(dy>0.0&&w.y>uSpn.w){ float pr=min(abs(w.x-uSpn.x+8.0),abs(w.x-uSpn.z-8.0)); fo=max(fo,smoothstep(16.0+dy*0.10,4.0,pr)*smoothstep(130.0,10.0,dy)*(0.10+0.4*vn(vec2(w.x*0.4,w.y*0.12-t*2.2)))); } // the wakes of its piers
  c=mix(c,vec3(0.36,0.39,0.37),fo);
  c*=dy>0.0?mix(w.y<uSpn.y?0.72:0.38,1.0,smoothstep(0.0,34.0,dy)):1.0; // the bridge's shadow
  if(gap&&dy<0.0){ float s=min(w.x-uSpn.x,uSpn.z-w.x); if(s<13.0){ c=vec3(0.27,0.27,0.25)*(0.75+0.4*vn(w*0.35))*(s<3.0?0.35:1.0); n=vec2(0.0); return true; } c*=mix(0.35,1.0,smoothstep(13.0,44.0,s)); } // the piers it lifts off
  return true; }
// the Starlite's pool: weeks of leaves and dirt in it, its tiles still showing through, the deep end to the right. The far
// wall shows above the water (the camera's tilt). uPoS: on, the time, how live it is, how much blood is in it
bool pool(vec2 w, out vec3 c, out vec2 n, out vec3 em){
  if(uPoS.x<0.5) return false; vec2 m=(uPol.xy+uPol.zw)*0.5, hf=(uPol.zw-uPol.xy)*0.5, q=abs(w-m)-hf+22.0; float d=22.0-length(max(q,0.0))-min(max(q.x,q.y),0.0); if(d<0.0) return false;
  float t=uPoS.y; em=vec3(0.0); float north=w.y-uPol.y, wall=5.5;
  { vec2 u=vec2(w.x,w.y-wall); vec2 q2=abs(u-m)-hf+22.0; float d2=22.0-length(max(q2,0.0))-min(max(q2.x,q2.y),0.0);
    if(d2<0.0&&w.y<m.y){ vec2 g=abs(fract(vec2(w.x/5.0,north/2.75))-0.5); float l=max(smoothstep(0.40,0.48,g.x),smoothstep(0.34,0.46,g.y)); c=mix(vec3(0.20,0.37,0.42),vec3(0.42,0.42,0.38),l)*(0.95-0.09*north)*(0.7+0.5*vn(w*0.3)); n=vec2(0.0,0.45); return true; } }
  float a=vn(w*0.075+vec2(t*0.35,-t*0.22))*0.6+vn(w*0.19+vec2(-t*0.5,t*0.31))*0.4, ax=vn((w+vec2(2,0))*0.075+vec2(t*0.35,-t*0.22))*0.6+vn((w+vec2(2,0))*0.19+vec2(-t*0.5,t*0.31))*0.4, ay=vn((w+vec2(0,2))*0.075+vec2(t*0.35,-t*0.22))*0.6+vn((w+vec2(0,2))*0.19+vec2(-t*0.5,t*0.31))*0.4;
  n=vec2(a-ax,a-ay)*1.5; float deep=smoothstep(uPol.x,uPol.z,w.x);
  vec2 f=w+n*22.0; vec2 g=abs(fract(f/10.0)-0.5); float grout=max(smoothstep(0.43,0.49,g.x),smoothstep(0.43,0.49,g.y));
  c=mix(vec3(0.21,0.37,0.38),vec3(0.095,0.21,0.23),deep); c*=1.0-0.28*grout; float lane=min(abs(f.y-m.y+34.0),abs(f.y-m.y-34.0)); c=mix(c,vec3(0.035,0.07,0.10),0.7*smoothstep(4.6,3.6,lane)*step(uPol.x+34.0,f.x)*step(f.x,uPol.z-34.0));
  float cst=vn(f*0.13+vec2(t*0.5,t*0.4))-vn(f*0.13-vec2(t*0.42,-t*0.5)+9.0); c*=0.86+0.26*smoothstep(0.13,0.0,abs(cst))+0.22*a; // the light broken up on its floor
  float dirt=vn(w*0.021+4.0)*0.6+vn(w*0.06+9.0)*0.4; c=mix(c,vec3(0.10,0.115,0.06),0.42*smoothstep(0.42,0.75,dirt));
  float lf=vn(w*0.32+vec2(t*0.02,0.0)+31.0), edge=smoothstep(34.0,4.0,d); c=mix(c,vec3(0.17,0.11,0.05)*(0.6+0.8*vn(w*1.3)),smoothstep(0.865-0.15*edge,0.90-0.15*edge,lf)); // leaves, blown up along its sides
  c=mix(c,vec3(0.17,0.018,0.014),min(0.85,uPoS.w*(0.55+0.9*vn(w*0.03+vec2(t*0.03,2.0)))));
  c*=mix(0.45,1.0,smoothstep(0.0,7.0,d)); c*=mix(0.62,1.0,smoothstep(wall,wall+20.0,north)); // the wall's shadow on it
  if(uPoS.z>0.0){ float s=floor(t*17.0); vec2 j=vec2(hs(vec2(s,3.0)),hs(vec2(s,7.0)))*90.0; float v=abs(vn(w*0.034+j)*0.5+vn(w*0.095+j.yx)*0.27+vn(w*0.30+j)*0.23-0.5), fl=0.35+0.65*hs(vec2(s,1.0)); // the current, running over it: most where the sign lies, and never all over it at once
    float near=exp(-length((w-uPoW)*vec2(0.8,1.0))/95.0), on=smoothstep(0.50,0.74,vn(w*0.017+j*1.7)+0.45*near);
    em=(vec3(0.85,1.25,2.0)*smoothstep(0.0055,0.0,v)*on+vec3(0.06,0.12,0.24)*smoothstep(0.05,0.0,v)*on+vec3(0.016,0.03,0.052)+vec3(0.12,0.19,0.32)*near*near*(0.5+a))*uPoS.z*fl; }
  return true; }
void main(){
  vec2 w=uCam.xy+vec2(vUv.x,1.0-vUv.y)*uCam.zw, uv=w/uW; float pw=uCam.z/uRW, lod=max(0.0,log2(pw*4.0)-0.25); // (seen square on, at one size: one level of detail for all of it)
  vec4 p4=texture(uAlb,uv); vec3 p=p4.rgb; float raw=p4.a; // (alpha: how much of the bare ground still shows; a body baked in covers it)
  vec4 nb=texture(uNrm,uv); vec2 n=nb.rg*2.0-1.0; float sp=nb.b;
  { vec3 rc; vec2 rn; if(river(w,rc,rn)){ float l=length(rn); if(l>0.8) rn*=0.8/l; o0=vec4(rc,1.0); o1=vec4(0.0,0.0,0.0,1.0); o2=vec4(rn*0.5+0.5,0.8,1.0); return; } }
  { vec3 rc, re; vec2 rn; if(pool(w,rc,rn,re)){ float l=length(rn); if(l>0.8) rn*=0.8/l; o0=vec4(rc,1.0); o1=vec4(re,1.0); o2=vec4(rn*0.5+0.5,0.78,1.0); return; } }
  int k=id(w); bool hard=k>=1&&k<=3;
  float n1=vn(w*0.06), n2=vn(w*0.21+7.0), n3=vn(w*0.9+3.0);
  if(hard){ // the lots' grass comes in over the edge, in tongues
    float r=(k==1?2.0:3.4)*n2+(n1>0.5?22.0*(n1-0.5)*(0.35+n2):0.0)+n3*1.6-0.7; if(k==3) r=r*1.7+7.0*n1;
    if(r>0.0 && (id(w+vec2(r,0))==0||id(w-vec2(r,0))==0||id(w+vec2(0,r))==0||id(w-vec2(0,r))==0)){ k=0; p=mix(uGr*(0.78+0.3*n1),p,mix(1.0,0.25,raw)); }
  }
  float pat=smoothstep(0.42,0.58,vn(w*0.011+20.0)+(n2-0.5)*0.25);
  S s; float str, bump;
  if(k==0){
    float d=vn(w*0.0045)*0.55+vn(w*0.017+9.0)*0.33+n1*0.12; d=smoothstep(uDry.x,uDry.y,d); // 1: bare dirt
    S a=surf(0,w,lod,pat);
    s=a; str=uK[0]; bump=2.6;
    if(d>0.001){ S b=surf(4,w,lod,pat); float t=d>=0.999?1.0:smoothstep(-0.12,0.12,(d-0.5)*1.25+(b.h-a.h)*0.45*(1.0-abs(d*2.0-1.0)));
      s.c=mix(a.c,b.c,t); s.g=mix(a.g,b.g,t); s.h=mix(a.h,b.h,t); str=mix(str,uK[4],t); bump=mix(bump,2.4,t); p*=mix(vec3(1.0),vec3(1.06,0.98,0.90),t); }
  } else if(k==1){
    s=surf(1,w,lod,pat); str=uK[1]; bump=1.7;
    // lane paint: brighter than any road. It goes first where the stones stand up and the wheels run
    float m=max(p.r,max(p.g,p.b)), pt=smoothstep(0.375,0.45,m)*raw;
    if(pt>0.0){ float keep=smoothstep(0.12,0.42,vn(w*0.045+40.0)*0.50+vn(w*0.45)*0.30+(0.62-s.h)*0.75); keep=0.12+0.88*keep; p=mix(p,vec3(0.332,0.336,0.345),pt*(1.0-keep));  str=mix(str,0.55,pt*keep); }
  } else if(k==2){ s=surf(2,w,lod,pat); str=uK[2]; bump=1.5; }
  else if(k==3){ s=surf(3,w,lod,pat); str=uK[3]; bump=2.6; }
  else if(k==7){ s=surf(2,w,lod,pat); str=0.35; bump=0.4; float f=1.0-smoothstep(0.35,0.9,pw/2.2); vec2 q=abs(fract(w/vec2(9.0,4.5))-0.5); float bar=max(smoothstep(0.36,0.46,q.x),smoothstep(0.30,0.42,q.y)); p*=mix(1.0,mix(0.62,1.28,bar),f*raw); } // the steel that lifts, its grating
  else { s=surf(2,w,lod,pat); str=k==5?0.5:0.0; bump=k==5?0.9:0.0; }
  float wet=smoothstep(0.55,0.70,sp); str*=1.0-0.6*wet; bump*=(1.0-0.85*wet)*raw; // under water it's only seen through
  p*=mix(vec3(1.0),s.c/0.45,str*raw);
  p*=1.0-0.5*wet*raw; n*=1.0-0.7*wet; // standing water: dark, and flat
  { vec2 q=min(w,uW-w); float e=min(q.x,q.y); p*=mix(1.0,0.10+0.16*n1,1.0-smoothstep(6.0,70.0,e+n2*22.0)); } // past the barriers at the edge, the dark
  float fine=clamp(1.6-pw*1.1,0.0,1.0); // (drawn small, its relief is only sparkle)
  n-=s.g*bump*(0.35+0.65*fine); float l=length(n); if(l>0.95) n*=0.95/l;
  o0=vec4(p,1.0); o1=vec4(texture(uEmi,uv).rgb*1.2,1.0); o2=vec4(n*0.5+0.5,sp,1.0);
}`;

const pic = p => (typeof p === 'string' ? picture(p) : p); // on its way already, or built in (the one-file version)
const pixels = im => {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
};
// the pictures in and onto the card, while the loading screen is up
export async function groundPrep() {
  const G = PACK.ground;
  if (!G || GROUND.on) return;
  try {
    const [m, h, t, n] = (await Promise.all([pic(G.m), pic(G.h), pic(G.t), pic(G.n)])).map(pixels);
    const L = 5;
    for (let i = 0; i < m.data.length; i += 4) m.data[i + 3] = h.data[i];
    texM = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texM);
    gl.texImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      gl.RGBA8,
      N,
      N,
      L,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(m.data.buffer)
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // the sheet of things: its normals carry its shape in alpha, as every sheet's do
    for (let i = 0; i < n.data.length; i += 4) {
      n.data[i + 2] = 10;
      n.data[i + 3] = t.data[i + 3];
    }
    const cv = d => {
      const c = document.createElement('canvas');
      c.width = d.width;
      c.height = d.height;
      c.getContext('2d').putImageData(d, 0, 0);
      return c;
    };
    texT = texFromCanvas(cv(t), true);
    texTN = texFromCanvas(cv(n), true);
    const z = document.createElement('canvas');
    z.width = z.height = 2;
    tex0 = texFromCanvas(z, false);
    for (const [nm, [x, y, w, hh, px = G.px]] of Object.entries(G.pos))
      TH[nm] = {
        w: w / px,
        h: hh / px,
        u0: x / t.width,
        v0: y / t.height,
        u1: (x + w) / t.width,
        v1: (y + hh) / t.height,
      };
    texId = gl.createTexture();
    P = program(FS_VS, FS());
    GROUND.on = true;
  } catch (e) {
    console.warn('The First Dead: no ground surfaces this time, the painted ground stands in', e);
  }
}
// which surface each tile is, and where the heaps are: once the place is laid out (world/map.js bakeMap)
export function groundMap() {
  RUB = [];
  if (!GROUND.on) return;
  const d = new Uint8Array(MW * MH);
  for (let i = 0; i < MW * MH; i++) {
    const r = ROAD[i];
    d[i] = r === 1 || r === 3 ? 1 : r === 2 ? 2 : r === 4 ? 3 : 0;
    if (ttype[i] === 5) d[i] = 5;
    if (ttype[i] === 11) d[i] = 6;
    if (onSpanT(i % MW, (i / MW) | 0) && r === 1) d[i] = 7;
    if (ttype[i] === 2 && !((LAYOUT === 'quarry' || SPAN.on) && PIT.tiles.has(i)))
      RUB.push({
        i,
        x: ((i % MW) + 0.5) * TILE + rand(-3, 3),
        y: (((i / MW) | 0) + 0.5) * TILE + rand(-3, 3),
        r: TH['rub' + randi(0, 3)],
        s: rand(0.86, 1.02),
        f: Math.random() < 0.5 ? -1 : 1,
        t: rand(0.82, 1.02),
      });
  }
  for (const o of houses)
    for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (!d[y * MW + x]) d[y * MW + x] = 5;
  RUB.sort((a, b) => a.y - b.y);
  gl.bindTexture(gl.TEXTURE_2D, texId);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MW, MH, 0, gl.RED, gl.UNSIGNED_BYTE, d);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
}
const DRY = { town: [0.5, 0.66], highway: [0.34, 0.56], cemetery: [0.56, 0.72] }; // where the grass gives way to dirt, less and less of it
// the whole of the ground in view, in one go, into the scene's three pictures
export function drawGround() {
  if (!GROUND.on || !texMapA) return false;
  flush();
  const U = P.u,
    D = (GS.RUN && GS.RUN.district) || 'town',
    g = DLOOK[D].ground,
    K = GROUND.K;
  gl.useProgram(P.p);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(emptyVAO);
  [
    [texMapA, gl.TEXTURE_2D, U.uAlb],
    [texMapE, gl.TEXTURE_2D, U.uEmi],
    [texMapN, gl.TEXTURE_2D, U.uNrm],
    [texM, gl.TEXTURE_2D_ARRAY, U.uM],
    [texId, gl.TEXTURE_2D, U.uId],
  ].forEach(([t, k, u], i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(k, t);
    gl.uniform1i(u, i);
  });
  gl.uniform4f(U.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform2f(U.uW, WW, WH);
  gl.uniform3f(U.uGr, ...[1, 3, 5].map(k => (parseInt(g.slice(k, k + 2), 16) / 255) * 0.92));
  gl.uniform2f(U.uDry, ...DRY[D]);
  gl.uniform1fv(U.uK || U['uK[0]'], [K.grass, K.asphalt, K.concrete, K.gravel, K.dirt]);
  gl.uniform1f(U.uRW, RW);
  gl.uniform4f(U.uRiv, SPAN.on ? 1 : 0, riverPh(), GS.time % 4096, spanOpen() ? 1 : 0);
  gl.uniform4f(U.uSpn, SPAN.x0 * TILE, SPAN.y0 * TILE, SPAN.x1 * TILE, SPAN.y1 * TILE);
  gl.uniform4f(U.uPol, POOL.x0 * TILE, POOL.y0 * TILE, POOL.x1 * TILE, POOL.y1 * TILE);
  gl.uniform4f(U.uPoS, POOL.on ? 1 : 0, GS.time % 4096, ...poolState());
  gl.uniform2f(U.uPoW, POOL.sign[0], POOL.sign[1] + 84);
  gl.uniform1f(U.uHi, gfxPreset().cav ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0);
  return true;
}
const inView = (o, m) =>
  o.x > GS.camX - m && o.x < GS.camX + viewW + m && o.y > GS.camY - m && o.y < GS.camY + viewH + m;
export const thingsOn = () => bset(texT, tex0, texTN, false);
// the heaps of broken concrete (still standing: the truck and a blast clear them), or their shadows
export function drawRubble(shadow) {
  if (!GROUND.on || !RUB.length) return;
  thingsOn();
  if (shadow) setH(9);
  for (const o of RUB) {
    if (ttype[o.i] !== 2 || !grid[o.i] || !inView(o, 50)) continue;
    quad(o.r, o.x, o.y, 0, o.s * o.f, o.s, o.t, o.t, o.t, shadow ? 0.8 : 1, 0, 0, 0, 0);
  }
  if (shadow) setH(0);
}
// one clump of dead grass, bent about its root (its picture is drawn standing: it isn't turned)
export function drawTuft(g, lean, bend, r, gg, b, e = 0) {
  const T = TH['tuft' + g.v],
    s = g.s,
    up = 7 * s * (1 - bend * 0.3);
  quad(
    T,
    g.x + Math.sin(lean) * up,
    g.y - Math.cos(lean) * up,
    lean,
    s * g.f,
    s * (1 - bend * 0.3),
    r,
    gg,
    b,
    1,
    1.8 * e,
    0.7 * e,
    0.15 * e,
    0
  );
}
// a dead tree (world/map.js trees): the foot of its bole, standing among the people; the rest of it over their heads,
// let through (t.fade) where anyone is under it; and its shadow, seen from straight above
export function drawTree(t, part) {
  const s = t.s * 1.45,
    f = t.rot > Math.PI ? -1 : 1;
  thingsOn();
  if (part === 'shadow') quad(TH['tsh' + t.v], t.x, t.y, 0, s * f, s, 1, 1, 1, 1, 0, 0, 0, 0);
  else if (part === 'bole') quad(TH['bole' + t.v], t.x, t.y - 9 * s, 0, s * f, s, 1, 1, 1, 1, 0, 0, 0, 0);
  else {
    const w = Math.sin(GS.time * 0.8 + t.sway) * 0.012 + (shocking() ? shockLean(t.x, t.y) * 0.09 : 0);
    quad(TH['tree' + t.v], t.x + Math.sin(w) * 42 * s, t.y - 42 * s, w, s * f, s, 1, 1, 1, t.fade, 0, 0, 0, 0);
  }
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
}
