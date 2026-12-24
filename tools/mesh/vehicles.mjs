/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The cars and trucks as 3D meshes for tools/mesh/build.mjs: each on one bone, in the street's own units (20 to the
// metre: x forward, z up, the tyres on z = 0), at their true size (a saloon 3.9 m long and 1.35 m high, a box truck
// 2.7 m to the top of its box). Drawn as a modern car is: a lower body lofted along its length (a bonnet falling to
// a rounded nose, the boot deck, shoulders that roll in to the glass, a crease along its flanks, the sills tucked
// under), the wheels in their arches, and a glasshouse set in from the sides with raked screens and a crowned roof.
// The baked pictures from above (src/render/shapes/vehglsl.js) stay for the flat 2D look.
// Regions (fig3d.js colours them): 30 its paint (each car its own), 31 glass, 32 black trim, grille and bumpers,
// 33 tyres, 34 headlamps, 35 tail lamps (and a light bar's red), 36 white panels (a police car's doors and roof),
// 37 a pickup's bed liner, 38 aluminium (a tank, the wheels), 39 a fuel truck's red, 40 burnt-out metal,
// 41 a box truck's grey box, 44 a light bar's blue.
import { REGION } from './humanoid.mjs';

const BONES = [
  ['car', -1, [0, 0, 0], [20, 0, 0]],
  ...[...Array(13).keys()].map(i => ['x' + i, 0, [0, 0, 0], [0, 0, 1]]),
];
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));

// the shared body: lower body, glasshouse, wheels, mirrors, seams. C: the body's numbers (see SALOON); X: GLSL for
// what else it carries (a truck's box or tank: float extra(vec3 p), and int extraReg(vec3 p, vec3 n) or -1)
function vehicle(C, X = {}) {
  const consts = Object.entries(C)
    .map(([k, v]) => `const float ${k}=${f(v)};`)
    .join(' ');
  const axles = C.AX.map(a => `t=min(t,tyre(p,${f(a)}));`).join(' ');
  const GLSL = `
int gPart; int gReg; float gU;
${consts.replace(/const float AX=[^;]*;/, '')}
const float SINK=${C.BURNT ? '1.9' : '0.0'}; // burnt out: the tyres gone, the shell down on its rims (its own frame lifted by this)
float roofZ(vec3 p){ return ROOF-0.011*p.y*p.y-0.0025*pow(p.x-(XF1+XR1)*0.5,2.0)${C.BURNT ? '-1.2*smoothstep(13.0,0.0,abs(p.x-(XF1+XR1)*0.5))*smoothstep(W-GW1,0.0,abs(p.y))' : ''}; }
float sbx(vec3 p, vec3 c, vec3 b, float r){ return sdBox(p,c,b-r,r); }
float rr2(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
// the top line of the lower body along its length: the bonnet falling away to the nose, the waist, the boot deck
float zTop(float x){
  if(x>XF0){ float t=clamp((x-XF0)/(XO+L-XF0),0.0,1.0); return BELT-0.5-(BELT-0.5-NOSE)*t*t; }
  if(x<XD){ float t=clamp((XD-x)/(XD-(XO-L)),0.0,1.0); return BELT+0.4-(BELT+0.4-TAIL)*pow(t,2.2); }
  return BELT-0.5+0.9*clamp((XF0-x)/(XF0-XD+0.01),0.0,1.0); }
float body(vec3 p){
  float ax=abs(p.x-XO);
  float w=W-(p.x>XO?2.4:1.5)*smoothstep(L-15.0,L,ax); // the nose and tail rounded in, more at the front
  w-=SHO*smoothstep(BELT-6.0,BELT,p.z)+0.9*smoothstep(CLR+4.0,CLR,p.z); // the shoulders rolling in, the sills tucked under
  float zb=CLR+1.6*smoothstep(L-9.0,L,ax); // the overhangs lifting off the road
  float b=smax(rr2(p.xy-vec2(XO,0.0),vec2(L,w),p.x>XO?NR:TR),max(zb-p.z,p.z-zTop(p.x)),2.6);
  for(int i=0;i<2;i++){ float cx=i==0?WF:WB; b=smax(b,-max(length(vec2(p.x-cx,p.z-WR))-(WR+1.15),(W-7.0)-abs(p.y)),0.5); } // the arches
  float sd=step(W-3.6,abs(p.y))*step(CLR+2.0,p.z)*step(p.z,BELT+0.4);
  b+=0.2*sd*(exp(-pow(p.x-DS0,2.0)/0.15)+exp(-pow(p.x-DS1,2.0)/0.15)+exp(-pow(p.x-DS2,2.0)/0.15)); // the doors' shut lines
  b-=0.16*exp(-pow(p.z-(BELT-4.2),2.0)/0.35)*step(W-3.4,abs(p.y))*step(XO-L+5.0,p.x)*step(p.x,XO+L-5.0); // the crease along the flank
  return b; }
// the glasshouse, set in from the sides at the waist and leaning in more to the roof, its screens raked
float green(vec3 p){
  float H=ROOF-BELT, z=p.z-BELT, wb=W-GW0, wr=W-GW1;
  float ff=((p.x-XF0)*H+z*(XF0-XF1))/sqrt(H*H+(XF0-XF1)*(XF0-XF1));
  float fr=((XR0-p.x)*H+z*(XR1-XR0))/sqrt(H*H+(XR1-XR0)*(XR1-XR0));
  float fs=((abs(p.y)-wb)*H+z*(wb-wr))/sqrt(H*H+(wb-wr)*(wb-wr));
  float roof=roofZ(p); // (burnt out, sagging in the middle where the heat softened it)
  float g=smax(smax(max(ff,fr),fs,1.8),p.z-roof,2.2);
  return smax(g,BELT-1.8-p.z,0.4); }
// a tyre on its rim, the rim's dish set into its outer face
float tyre(vec3 p, float cx){ float cy=W-TY-1.0, r=length(vec2(p.x-cx,p.z-WR));
  vec2 q=vec2(r-(WR-1.0),abs(abs(p.y)-cy)-(TY-1.0)); float t=min(max(q.x,q.y),0.0)+length(max(q,0.0))-1.0;
  return smax(t,-max(r-(WR-2.0),(cy+TY-0.4)-abs(p.y)),0.3); }
// burnt out, the rubber's gone: a bare steel rim, its dish in its outer face, where the tyre was
float rim(vec3 p, float cx){ float cy=W-TY-1.0, r=length(vec2(p.x-cx,p.z-WR));
  vec2 q=vec2(r-(WR-2.3),abs(abs(p.y)-cy)-(TY-1.7)); float t=min(max(q.x,q.y),0.0)+length(max(q,0.0))-0.3;
  return smax(t,-max(r-(WR-3.4),(cy+TY-2.2)-abs(p.y)),0.3); }
float tyres(vec3 p){ float t=1e3; ${C.BURNT ? axles.replaceAll('tyre(', 'rim(') : axles} return t; }
${X.glsl || 'float extra(vec3 p){ return 1e3; } int extraReg(vec3 p, vec3 n){ return -1; }'}
${X.doors || ''}
float shell(vec3 p){
  float d=smin(body(p),green(p),1.3);
  ${X.doors ? 'd=smax(d,-doorHole(p),0.3); // the doorways the cab doors close into' : ''}
  ${C.BED ? 'd=smax(d,-sbx(p,vec3((XO-L+1.8+XR0-1.4)*0.5,0.0,BELT+3.0),vec3((XR0-1.4-(XO-L+1.8))*0.5,W-3.1,BELT+3.0-CLR-5.2),0.8),0.4); // the open bed, its walls left standing' : ''}
  ${C.BURNT ? 'd-=(vn(p.xy*0.11+3.0)-0.5)*0.7+(vn(p.xy*0.23+9.0)-0.5)*0.25; // the panels gently bowed and dished by the heat' : ''}
  return d; }
float model(vec3 p){
  p.z+=SINK;
  float d=shell(p);
  ${C.BURNT ? '' : 'for(int s=-1;s<=1;s+=2) d=min(d,sbx(p,vec3(XF0-2.4,float(s)*(W-0.2),BELT+1.7),vec3(1.5,1.6,1.05),0.6)); // the mirrors'}
  ${C.POL ? 'd=min(d,sbx(p,vec3((XF1+XR1)*0.5+1.0,0.0,ROOF+0.7),vec3(2.0,9.6,0.95),0.6)); // the light bar' : ''}
  d=min(d,tyres(p)); d=min(d,extra(p));
  ${X.doors ? 'd=min(d,doors(p));' : ''}
  return max(d,SINK-p.z); }
void attrs(vec3 p){ gPart=0; gU=0.5; vec2 e=vec2(0.05,0.0);
  vec3 n=normalize(vec3(model(p+e.xyy)-model(p-e.xyy),model(p+e.yxy)-model(p-e.yxy),model(p+e.yyx)-model(p-e.yyx)));
  p.z+=SINK;
  float ay=abs(p.y); int r=${C.PAINT || 30};
  bool gh=green(p)<body(p)-0.1&&p.z>BELT-1.0;
  if(gh){ float roof=roofZ(p);
    if(p.z>BELT+0.5&&p.z<roof-1.4) r=abs(p.x-XB)<1.0&&n.z<0.6?32:31; // the glass, the pillar between the doors black
    ${C.POL ? 'else if(p.z>=roof-1.4) r=36;' : ''} }
  else {
    if(p.z<CLR+2.3) r=32; // the sills and the valances under the bumpers
    if(n.x>0.45&&p.x>XO+L-7.0&&ay<W*0.42&&p.z>CLR+2.6&&p.z<NOSE-2.4) r=32; // the grille
    if(n.x>0.2&&p.x>XO+L-8.0&&ay>W*0.48&&ay<W-1.3&&p.z>NOSE-3.0&&p.z<NOSE-0.6) r=34; // the headlamps
    if(n.x<-0.2&&p.x<XO-L+7.0&&ay>W*0.38&&p.z>TAIL-3.6&&p.z<TAIL-0.7) r=35; // the tail lamps
    ${C.POL ? 'if(ay>W-4.5&&p.x>DS2&&p.x<DS0&&p.z>CLR+2.3&&p.z<BELT+0.3) r=36; // the white doors' : ''}
    ${C.BAND ? 'if(r==30&&ay>W-2.6&&p.z>9.6&&p.z<12.0) r=36; // a white band along its flanks' : ''}
    ${C.BED ? 'if(p.x<XR0-1.0&&p.x>XO-L+1.2&&ay<W-2.4&&p.z<BELT+0.3&&n.z<0.98) r=37; if(p.x<XR0-1.0&&ay<W-2.4&&n.z>0.9&&p.z<BELT-1.0) r=37; /* the bed liner */' : ''} }
  ${C.POL ? 'if(sbx(p,vec3((XF1+XR1)*0.5+1.0,0.0,ROOF+0.7),vec3(2.0,9.6,0.95),0.6)<0.3) r=abs(p.y)<1.6?32:p.y>0.0?35:44;' : ''}
  if(tyres(p)<0.3){ r=33; float cy=W-TY-1.0; for(int i=0;i<${C.AX.length};i++){ float cx=float[${C.AX.length}](${C.AX.map(f).join(',')})[i]; if(length(vec2(p.x-cx,p.z-WR))<WR-2.1&&ay>cy+0.6) r=38; } } // the rims
  int xr=extraReg(p,n); if(xr>=0&&extra(p)<shell(p)&&extra(p)<0.4) r=xr;
  ${C.BURNT ? 'r=r==33?40:r==31?32:40;' : ''}
  ${X.doors ? 'if(doors(p)<0.5&&doors(p)<shell(p)){ gPart=p.y<0.0?1:2; r=doorReg(p,n); } // a door, on its own bone (left 1, right 2)' : ''}
  gReg=r; }
`;
  return GLSL;
}
// a mid-size saloon; the others are its numbers changed. L/XO half its length and its middle, W half its width, CLR its
// ground clearance, WR the wheels' radius, WF/WB the axles, AX every axle, TY half a tyre's width, BELT the waist,
// ROOF, NOSE and TAIL the heights at its ends, NR/TR their rounding in plan, SHO how far the shoulders roll in;
// the glasshouse: XF0→XF1 the windscreen from its foot to the roof, XR1→XR0 the back glass, GW0/GW1 how far in it
// sits; XD where the boot deck starts to fall, XB the pillar between the doors, DS0..2 the doors' shut lines
const SALOON = {
  L: 38.6,
  XO: 0,
  W: 17.8,
  CLR: 2.2,
  WR: 5.4,
  WF: 24.0,
  WB: -24.5,
  AX: [24.0, -24.5],
  TY: 2.3,
  BELT: 15.0,
  ROOF: 26.8,
  NOSE: 11.6,
  TAIL: 13.6,
  NR: 9.0,
  TR: 7.0,
  SHO: 1.0,
  XF0: 12.5,
  XF1: 2.0,
  XR1: -12.5,
  XR0: -24.0,
  GW0: 2.0,
  GW1: 4.6,
  XD: -24.0,
  XB: -3.5,
  DS0: 16.5,
  DS1: -3.5,
  DS2: -17.5,
};
const S = SALOON;
const BODIES = {
  v_car: S,
  v_police: { ...S, POL: 1 },
  v_burnt: { ...S, BURNT: 1 },
  v_hatch: {
    ...S,
    L: 35.2,
    XO: 3.4,
    WB: -20.5,
    AX: [24.0, -20.5],
    XR1: -19.0,
    XR0: -27.5,
    XD: -27.5,
    TAIL: 15.0,
    DS2: -14.0,
  },
  v_wagon: { ...S, XR1: -30.5, XR0: -35.0, XD: -35.0, TAIL: 15.0, ROOF: 27.2 },
  v_suv: {
    ...S,
    L: 39.0,
    W: 18.6,
    CLR: 3.6,
    WR: 6.4,
    WF: 24.5,
    WB: -24.5,
    AX: [24.5, -24.5],
    TY: 2.6,
    BELT: 18.4,
    ROOF: 32.0,
    NOSE: 14.6,
    TAIL: 16.8,
    XF0: 14.5,
    XF1: 4.5,
    XR1: -30.0,
    XR0: -34.0,
    XD: -34.0,
    NR: 8.0,
    TR: 5.0,
    GW0: 1.8,
    GW1: 3.6,
  },
  v_pickup: {
    ...S,
    L: 40.0,
    XO: -0.5,
    W: 18.4,
    CLR: 3.4,
    WR: 6.2,
    WF: 25.5,
    WB: -25.5,
    AX: [25.5, -25.5],
    TY: 2.6,
    BELT: 17.4,
    ROOF: 30.0,
    NOSE: 14.2,
    TAIL: 16.6,
    XF0: 15.0,
    XF1: 5.5,
    XR1: -6.5,
    XR0: -8.0,
    XD: -38.5,
    XB: -8.0,
    DS0: 18.0,
    DS1: -7.6,
    DS2: -7.6,
    TR: 3.0,
    BED: 1,
    GW0: 1.8,
    GW1: 3.6,
  },
};
// the trucks: a cab with its own bonnet and glass at the front, and behind it a box, or a tank
const CAB = {
  L: 13.6,
  XO: 47.4,
  W: 19.8,
  CLR: 3.6,
  WR: 6.4,
  WF: 46.0,
  WB: -40.0,
  TY: 2.8,
  BELT: 20.0,
  ROOF: 36.0,
  NOSE: 15.5,
  TAIL: 20.0,
  NR: 6.0,
  TR: 2.0,
  SHO: 0.8,
  XF0: 56.5,
  XF1: 52.0,
  XR1: 34.6,
  XR0: 34.0,
  GW0: 1.6,
  GW1: 3.0,
  XD: 33.0,
  XB: 34.0,
  DS0: 56.0,
  DS1: 35.0,
  DS2: 35.0,
};
const rails = (x, l, w) => `d=min(d,sbx(p,vec3(${f(x)},0.0,8.4),vec3(${f(l)},${f(w)},2.6),0.6)); // the chassis rails`;
// the box truck's ladder: up the back doors at this offset (left of the seam, looking at its back), its rungs from
// 12 to 48 a foot (6) apart and the roof's edge at 54.5 (journey.js climbs it: LADDER)
const LADY = 11.0;
// the cab doors as pieces of their own on bones of their own, hinged at their front edges, so one can swing open and
// someone climb in or out (band: Engine 4's white stripe across them)
export const CAB_DOOR = { x: 54.0, y: CAB.W - 0.9, len: 18.0 };
const DOORX = CAB_DOOR.x - CAB_DOOR.len / 2;
const cabDoors = band => `const float DX=${f(DOORX)}, DL=${f(CAB_DOOR.len / 2)};
float doors(vec3 p){ float ay=abs(p.y);
  vec3 q=vec3(p.x,ay,p.z);
  float d=sbx(q,vec3(DX,W-0.9,13.0),vec3(DL,0.8,6.6),0.4); // the panel, below the waist
  return min(d,sbx(q,vec3(DX,W-2.4,27.3),vec3(DL,0.6,6.9),0.4)); } // the window's frame and glass
float doorHole(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z);
  return min(sbx(q,vec3(DX,W,13.0),vec3(DL+1.0,3.0,7.4),0.3),sbx(q,vec3(DX,W-2.0,27.3),vec3(DL+1.0,2.5,7.6),0.3)); }
int doorReg(vec3 p, vec3 n){
  if(p.z>21.0) return abs(p.x-DX)<DL-1.4&&p.z<33.0&&p.z>21.8?31:32; // the glass in its black frame
  ${band ? 'if(p.z<12.0&&p.z>9.6) return 36; // the band across it' : ''}
  return 30; }`;
const TRUCKS = {
  v_truck: vehicle(
    { ...CAB, AX: [46.0, -28.0, -40.0], PAINT: 30 },
    {
      glsl: `const float LADY=${f(LADY)};
float extra(vec3 p){ float d=sbx(p,vec3(-14.5,0.0,34.0),vec3(46.5,21.6,20.5),1.0); // the box
  d+=0.3*smoothstep(0.75,1.0,abs(fract((p.x+61.0)/6.4)*2.0-1.0))*step(abs(p.y),20.6)*step(53.5,p.z); // ribs across its roof
  d+=0.25*exp(-pow(p.y,2.0)/0.12)*step(p.x,-60.0); // the seam between its back doors
  ${rails(-6.0, 52.0, 12.0)}
  d=min(d,sbx(p,vec3(61.0,0.0,6.2),vec3(1.5,19.0,2.4),0.8)); // the bumper
  d=min(d,sbx(p,vec3(-62.0,0.0,6.4),vec3(1.6,19.0,1.6),0.6)); // the rear step
  { vec3 q=vec3(p.x+12.0,abs(p.y),p.z); d=min(d,sbx(q,vec3(0.0,19.6,8.4),vec3(8.0,4.6,4.2),1.6)); // a fuel tank slung under each side of the box
    d=min(d,sdCap(q,vec3(0.0,23.3,12.0),vec3(0.0,23.6,15.4),1.15,1.35)); } // and the neck it's filled by, standing up clear of the box's side (journey.js: FILLER)
  for(int s=-1;s<=1;s+=2) d=min(d,sbx(p,vec3(-62.6,LADY+float(s)*5.0,31.0),vec3(0.55,0.55,23.0),0.3)); // the ladder up the back doors: its rails
  { float z=clamp(floor((p.z-12.0)/6.0+0.5),0.0,6.0)*6.0+12.0; vec2 q=vec2(p.x+62.6,p.z-z); d=min(d,max(length(q)-0.5,abs(p.y-LADY)-5.0)); } // and its rungs, a foot apart
  return d; }
int extraReg(vec3 p, vec3 n){ if(p.x<-61.9&&p.z>8.5&&abs(p.y-LADY)<6.0) return 38; if(abs(p.x+12.0)<8.6&&abs(p.y)>14.8&&p.z<12.75) return 38; if(abs(p.x+12.0)<2.2&&abs(p.y)>21.75&&p.z<17.5) return 32; if(p.z<13.6) return 32; if(n.x<-0.5&&p.z<16.5&&abs(p.y)>17.0) return 35; return p.x>60.0?32:41; }`,
      doors: cabDoors(false),
    }
  ),
  v_tanker: vehicle(
    { ...CAB, AX: [46.0, -28.0, -40.0], PAINT: 39 },
    {
      glsl: `float tank(vec3 p){ float e=(length(vec2(p.y/19.6,(p.z-29.0)/15.0))-1.0)*15.0; float d=smax(e,abs(p.x+14.0)-44.0,5.0);
  return d+0.3*step(abs(fract((p.x+58.0)/13.0)-0.5),0.035)*step(-55.0,p.x)*step(p.x,27.0); } // banded
float extra(vec3 p){ float d=tank(p);
  ${rails(-6.0, 52.0, 12.0)}
  d=min(d,sbx(p,vec3(-14.5,0.0,44.6),vec3(37.0,3.0,0.5),0.3)); // the catwalk
  for(int i=0;i<3;i++){ vec2 w=vec2(length(p.xy-vec2(-42.0+float(i)*21.0,0.0))-4.4,abs(p.z-44.4)-1.2); d=min(d,min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.4); } // the hatches
  d=min(d,sbx(p,vec3(61.0,0.0,6.2),vec3(1.5,19.0,2.4),0.8)); d=min(d,sbx(p,vec3(-59.0,0.0,6.0),vec3(1.2,17.0,2.0),0.6));
  return d; }
int extraReg(vec3 p, vec3 n){ if(tank(p)<0.4&&p.z>13.0) return abs(p.z-27.5)<1.3&&n.z<0.6?39:38; if(p.z<13.0||p.z>43.6) return 32; if(tank(p)<0.4) return abs(p.z-27.5)<1.3&&n.z<0.6?39:38; if(n.x<-0.5&&abs(p.y)>14.0) return 35; return 32; }`,
    }
  ),
  v_fuelvan: vehicle(
    {
      ...CAB,
      L: 13.6,
      XO: 26.8,
      W: 17.6,
      CLR: 3.0,
      WR: 5.6,
      WF: 27.5,
      WB: -26.0,
      AX: [27.5, -26.0],
      TY: 2.4,
      BELT: 17.0,
      ROOF: 31.0,
      NOSE: 13.6,
      TAIL: 17.0,
      XF0: 35.8,
      XF1: 31.5,
      XR1: 13.8,
      XR0: 13.2,
      XD: 12.6,
      XB: 13.2,
      DS0: 35.5,
      DS1: 14.0,
      DS2: 14.0,
      PAINT: 39,
    },
    {
      glsl: `float tank(vec3 p){ float e=(length(vec2(p.y/15.6,(p.z-22.6)/10.4))-1.0)*10.4; return smax(e,abs(p.x+15.5)-24.0,4.0); }
float extra(vec3 p){ float d=tank(p);
  ${rails(-12.0, 26.0, 10.0)}
  d=min(d,sbx(p,vec3(-15.5,0.0,33.4),vec3(19.0,2.2,0.4),0.3)); // the catwalk
  { vec2 w=vec2(length(p.xy-vec2(-15.5,0.0))-3.4,abs(p.z-33.2)-1.1); d=min(d,min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.4); } // the hatch
  d=min(d,sbx(p,vec3(40.6,0.0,5.6),vec3(1.4,16.5,2.0),0.8));
  return d; }
int extraReg(vec3 p, vec3 n){ if(tank(p)<0.4&&p.z>11.6) return abs(p.z-21.5)<1.1&&n.z<0.6?39:38; if(p.z<11.6||p.z>32.6) return 32; if(tank(p)<0.4) return abs(p.z-21.5)<1.1&&n.z<0.6?39:38; if(n.x<-0.5) return 35; return 32; }`,
    }
  ),
};
// Engine 4, the Fire Chief's (boss-flow.js engineIn): the box truck's cab with a fire engine behind it, its body red
// with roll-up aluminium lockers down both sides and a white band under them, a ladder racked along its roof, a red
// light bar on the cab and a chrome bumper. Its two cab doors are pieces of their own on bones of their own, hinged at
// their front edges (CAB_DOOR), so one can swing open and someone climb down out of it
TRUCKS.v_engine = vehicle(
  { ...CAB, AX: [46.0, -28.0, -40.0], PAINT: 30, BAND: 1 },
  {
    glsl: `float ebody(vec3 p){ return sbx(p,vec3(-15.0,0.0,24.5),vec3(45.5,20.6,15.5),1.0); }
float lockers(vec3 p){ float x=p.x; return (x>-58.0&&x<-41.0)||(x>-38.0&&x<-21.0)||(x>-18.0&&x<-1.0)||(x>2.0&&x<27.5)?1.0:0.0; }
float extra(vec3 p){ float d=ebody(p);
  d+=0.22*lockers(p)*step(20.0,abs(p.y))*step(12.5,p.z)*step(p.z,37.0)*smoothstep(0.6,1.0,abs(fract(p.z/1.9)*2.0-1.0)); // the roll-up doors' slats
  ${rails(-6.0, 52.0, 12.0)}
  for(int s=-1;s<=1;s+=2){ d=min(d,sbx(p,vec3(-11.0,float(s)*10.0,42.6),vec3(51.0,0.75,1.0),0.3)); // the ladder on its rack: its rails
    d=min(d,sbx(p,vec3(37.5,float(s)*10.0,38.5),vec3(0.8,0.8,4.1),0.3)); } // its rack's posts over the cab
  { float x=clamp(floor((p.x+60.0)/5.0+0.5),0.0,19.0)*5.0-60.0; d=min(d,max(length(vec2(p.x-x,p.z-42.6))-0.55,abs(p.y)-10.0)); } // and its rungs
  d=min(d,sbx(p,vec3(46.5,0.0,ROOF+0.8),vec3(2.2,9.4,0.95),0.5)); // the light bar
  d=min(d,sbx(p,vec3(61.6,0.0,6.4),vec3(1.8,19.6,2.8),0.8)); // the bumper
  d=min(d,sbx(p,vec3(-61.4,0.0,6.0),vec3(1.4,18.0,1.8),0.6)); // the tail step
  return d; }
int extraReg(vec3 p, vec3 n){
  if(p.z>ROOF-0.4&&abs(p.x-46.5)<2.8&&abs(p.y)<10.0) return abs(p.y)<1.4?32:35; // the light bar, red either side
  if(p.z>36.4&&p.x>-62.0&&(p.z>40.8||p.x>36.0)) return 38; // the ladder and its rack
  if(p.x>59.0) return 38; // the bumper, chrome
  if(p.z<9.4) return 32;
  if(n.x<-0.5&&p.x<-59.5&&abs(p.y)>15.0&&p.z>12.0&&p.z<16.0) return 35; // the tail lamps
  if(abs(p.y)>19.8&&p.z<12.2) return 36; // the white band
  if(abs(p.y)>19.8&&lockers(p)>0.5&&p.z>12.5&&p.z<37.0) return 38; // the lockers
  return 30; }`,
    doors: cabDoors(true),
  }
);
// an ambulance: the truck's cab, and behind it the box the patient rides in, white with a red band and a blue line round
// it, its lights along the roof's edges and the star on top. open: its two back doors swung wide on the lit inside, a
// bench down one side (the one from St. Mary's, still where it stopped at County: src/world/clues.js)
const ambulance = open =>
  vehicle(
    { ...CAB, AX: [46.0, -34.0], WB: -34.0, PAINT: 36 },
    {
      glsl: `const vec3 BC=vec3(-14.0,0.0,28.6), BH=vec3(45.0,21.0,18.6);
float room(vec3 p){ return sbx(p,vec3(-37.0,0.0,29.4),vec3(26.0,19.4,16.4),0.6); }
float leaf(vec3 p){ vec2 h=vec2(p.x+59.0,abs(p.y)-20.6), D=normalize(vec2(-0.62,0.78)); float u=dot(h,D), v=dot(h,vec2(-D.y,D.x)); return max(max(abs(u-9.8)-9.8,abs(v)-0.7),abs(p.z-28.8)-17.2); }
float bench(vec3 p){ return min(sbx(p,vec3(-34.0,-14.0,16.0),vec3(20.0,5.0,4.0),0.6),sbx(p,vec3(-15.0,0.0,29.0),vec3(3.4,18.8,15.8),0.5)); }
float lamps(vec3 p){ vec3 q=vec3(p.x,abs(p.y),p.z); float d=sbx(q,vec3(27.5,14.0,47.9),vec3(1.8,5.6,1.2),0.5); return min(d,sbx(q,vec3(-55.0,15.5,47.9),vec3(1.8,4.2,1.2),0.5)); }
float star(vec2 p){ float d=1e3; for(int i=0;i<3;i++){ float a=float(i)*1.0471976; vec2 q=vec2(cos(a)*p.x+sin(a)*p.y,-sin(a)*p.x+cos(a)*p.y); d=min(d,max(abs(q.x)-8.4,abs(q.y)-2.3)); } return d; }
float extra(vec3 p){ float d=sbx(p,BC,BH,1.6);
  ${open ? 'd=smax(d,-room(p),0.3); d=min(d,max(bench(p),room(p)-0.2)); d=min(d,leaf(p));' : 'd+=0.25*exp(-p.y*p.y/0.12)*step(p.x,-58.0); d+=0.2*step(p.x,-58.6)*exp(-pow(abs(p.y)-19.6,2.0)/0.1);'}
  d=min(d,lamps(p)); d=min(d,sbx(p,vec3(-6.0,0.0,48.2),vec3(6.5,6.0,1.7),0.7)); // its cooler on the roof
  ${rails(-6.0, 52.0, 12.0)}
  d=min(d,sbx(p,vec3(61.0,0.0,6.2),vec3(1.5,19.0,2.4),0.8)); d=min(d,sbx(p,vec3(-61.0,0.0,7.6),vec3(2.6,17.0,1.0),0.4)); // the bumper, and the step up into it
  return d; }
int extraReg(vec3 p, vec3 n){
  if(lamps(p)<0.25) return p.y>0.0?35:44;
  if(p.z<10.2) return p.x>59.0?32:p.x<-58.0?38:32;
  ${open ? 'if(room(p)<0.35){ if(bench(p)<0.4) return n.z>0.6&&p.z<22.0?37:41; return p.z<13.8?37:41; } if(leaf(p)<0.4&&p.x<-59.4) return p.z>31.0&&p.z<41.0&&abs(length(vec2(p.x+59.0,abs(p.y)-20.6))-9.8)<6.0?31:abs(p.z-23.0)<2.0?39:36;' : 'if(n.x<-0.5&&p.z>31.0&&p.z<41.0&&abs(abs(p.y)-10.0)<6.4) return 31;'}
  if(p.z>49.0||(abs(p.x+6.0)<6.8&&abs(p.y)<6.4&&p.z>47.4)) return 41;
  if(n.z>0.7&&p.z>46.0){ if(star(p.xy-vec2(-33.0,0.0))<0.0) return 44; if(abs(p.y)>18.2||p.x>28.0||p.x<-56.6) return 39; return 36; }
  if(abs(p.z-23.0)<2.0) return 39; if(abs(p.z-26.6)<0.7) return 44;
  if(n.x<-0.5&&p.z<17.0&&abs(p.y)>16.0) return 35;
  return 36; }`,
    }
  );
TRUCKS.v_amb = ambulance(false);
TRUCKS.v_ambopen = ambulance(true);
const model = (GLSL, B, mres = 0.7) => ({
  BONES,
  BOUNDS: B,
  GLSL,
  REGION,
  SCALE: 1,
  RIGID: true,
  MRES: mres, // fine enough for their seams, lamps and the dish of a wheel; a coarser one far off
});
const CARB = [
  [-42, -21.5, -0.5],
  [42, 21.5, 34],
];
const TRUCKB = [
  [-65, -23.5, -0.5],
  [63, 23.5, 57],
];
// (the cab doors' bones: left (y < 0), right)
const DOOR_BONES = [
  BONES[0],
  ['doorL', 0, [CAB_DOOR.x, -CAB_DOOR.y, 0], [DOORX, -CAB_DOOR.y, 0]],
  ['doorR', 0, [CAB_DOOR.x, CAB_DOOR.y, 0], [DOORX, CAB_DOOR.y, 0]],
  ...BONES.slice(3),
];
export const VEHICLES = {
  ...Object.fromEntries(Object.entries(BODIES).map(([n, C]) => [n, model(vehicle(C), CARB)])),
  v_truck: {
    ...model(
      TRUCKS.v_truck,
      [
        [-65, -26, -0.5],
        [63, 26, 57],
      ],
      1.05
    ),
    BONES: DOOR_BONES,
  },
  v_tanker: model(TRUCKS.v_tanker, TRUCKB, 1.05),
  v_amb: model(TRUCKS.v_amb, TRUCKB, 0.95),
  v_ambopen: model(
    TRUCKS.v_ambopen,
    [
      [-74, -38, -0.5],
      [63, 38, 52],
    ],
    0.95
  ),
  v_engine: {
    ...model(TRUCKS.v_engine, TRUCKB, 1.05),
    BONES: DOOR_BONES,
  },
  v_fuelvan: model(
    TRUCKS.v_fuelvan,
    [
      [-42, -21.5, -0.5],
      [42, 21.5, 38],
    ],
    0.85
  ),
};
