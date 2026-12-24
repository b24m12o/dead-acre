/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Pickups and supply drops as 3D shapes. Each group is SDF code (map: the shape, alb: its colours) that tools/bake renders into
// the pictures the game ships; dist leaves the code out (see tools/lib/source.mjs).
import { BAKE, bakeGroup, bakePart } from '../bake.js';
export function shapePickups() {
  bakeGroup(
    'pk',
    `
  float rounds(vec3 p, vec2 c0, vec2 step, int nx, int ny, float r, float zc){ float d=1e3; for(int j=0;j<4;j++){ if(j>=ny) break; for(int i=0;i<6;i++){ if(i>=nx) break; vec2 c=c0+vec2(float(i),float(j))*step; d=min(d,sdSph(p,vec3(c,zc),r)); } } return d; } /* rows of cartridges standing in an open box: their tips, seen from above */
  /* turnout gear: a firefighter's coat folded in a bundle (tan, its yellow-and-silver bands across it, the collar
     rolled at one end) and the helmet left on top of it, turned a little: all one scuffed yellow, the long brim lower
     at the back, ribs over the dome, the black leather front plate standing up off the brim */
  float gearCoat(vec3 p){ float d=sdBox(p,vec3(-3.2,0.0,1.7),vec3(10.2,7.6,0.5),1.2); d-=0.3*fbm(p.xy*0.35)-0.15;
    d=smin(d,sdCap(p,vec3(-13.6,-7.2,2.3),vec3(-13.6,7.2,2.3),1.35,1.35),0.8); d+=0.35*exp(-pow(p.x+3.0,2.0)*0.6)*step(2.2,p.z); return d; }
  vec3 gearQ(vec3 p){ vec3 q=(p-vec3(5.6,0.6,3.0))/0.68; float a=0.55, c=cos(a), s=sin(a); return vec3(c*q.x+s*q.y,-s*q.x+c*q.y,q.z); }
  float gearHelm(vec3 p){ vec3 q=gearQ(p);
    float d=sdEll(q,vec3(-1.4,0.0,1.3),vec3(13.4,10.2,1.3)); d=max(d,-(q.z-0.35)); d=smin(d,sdEll(q,vec3(-1.4,0.0,1.6),vec3(12.6,9.6,1.0)),0.6); /* the brim, thick at its rolled edge */
    d=smin(d,sdEll(q,vec3(1.0,0.0,3.4),vec3(8.0,6.8,5.0)),1.2);
    for(int s=-1;s<=1;s++) d=smin(d,sdCap(q,vec3(-6.4,float(s)*2.4,6.4-abs(float(s))*1.0),vec3(6.8,float(s)*2.4,6.7-abs(float(s))*1.0),0.7,0.7),0.6);
    d=min(d,sdBox(q,vec3(9.0,0.0,5.4),vec3(0.4,2.8,2.4),0.5));
    return d*0.68; }
  float map(vec3 p){
    int k=uPart; float d;
    if(k==0){ /* a hard first-aid case: lid seam, two latches, a carry handle */
      d=sdBox(p,vec3(0.0,0.0,3.0),vec3(10.0,8.0,2.6),2.0); d=smin(d,sdCap(p,vec3(-4.5,-9.4,4.6),vec3(4.5,-9.4,4.6),1.1,1.1),1.0);
      for(int s=-1;s<=1;s+=2) d=min(d,sdBox(p,vec3(float(s)*6.0,8.6,3.4),vec3(1.6,0.7,1.2),0.3));
      d+=0.25*exp(-pow(p.z-3.2,2.0)*4.0)*step(9.0,abs(p.y)+abs(p.x)*0.0+1.0);
    }
    else if(k==1||k==4){ /* a steel ammo can: ribbed lid, folding handle, the lid latch */
      float L=k==4?13.0:10.0, Wd=k==4?6.8:5.6; d=sdBox(p,vec3(0.0,0.0,4.0),vec3(L,Wd,3.6),1.0);
      for(int i=-2;i<=2;i++) d=smin(d,sdBox(p,vec3(float(i)*L*0.38,0.0,7.7),vec3(L*0.12,Wd*0.86,0.3),0.3),0.4);
      d=min(d,sdCap(p,vec3(-L*0.4,0.0,8.6),vec3(L*0.4,0.0,8.6),0.8,0.8)); d=min(d,sdBox(p,vec3(L+0.8,0.0,5.0),vec3(0.9,2.4,2.0),0.3));
    }
    else if(k==2||k==3||k==5){ /* an open cardboard box of rounds: the flap folded back, the cartridges standing in rows */
      float L=k==3?9.0:k==5?8.0:8.4, Wd=k==3?6.4:6.0; d=sdBox(p,vec3(0.0,0.0,2.4),vec3(L,Wd,2.2),0.4);
      float inner=sdBox(p,vec3(0.0,0.0,3.6),vec3(L-1.0,Wd-1.0,2.0),0.2); d=smax(d,-inner,0.3);
      d=min(d,sdBox(p,vec3(-L-2.6,0.0,0.6),vec3(2.4,Wd,0.35),0.2));
      if(k==2) d=min(d,rounds(p,vec2(-L+2.4,-Wd+2.4),vec2(2.4,2.4),6,4,1.05,3.6));
      if(k==3){ d=min(d,rounds(p,vec2(-L+2.6,-Wd+2.6),vec2(3.2,3.6),5,3,1.5,3.4)); for(int s=0;s<2;s++){ vec3 c=vec3(-3.0+float(s)*7.0,9.6,1.4); d=min(d,sdCap(p,c-vec3(2.4,0.5*float(s*2-1),0.0),c+vec3(2.4,0.5*float(s*2-1),0.0),1.4,1.4)); } /* two loose shells beside the box */ }
      if(k==5) d=min(d,rounds(p,vec2(-L+2.2,-Wd+2.2),vec2(2.6,2.6),6,4,1.2,3.4));
    }
    else if(k==6){ /* a wooden case of 40 mm grenades, lid off, the rounds in their cradles */
      d=sdBox(p,vec3(0.0,0.0,3.0),vec3(12.5,8.0,2.8),0.6); d=smax(d,-sdBox(p,vec3(0.0,0.0,4.4),vec3(11.4,6.9,2.6),0.3),0.3);
      d=min(d,rounds(p,vec2(-8.4,-3.6),vec2(5.6,7.2),4,2,2.2,4.0));
    }
    else if(k==7){ /* a military supply drop: one olive-drab plywood crate on a pallet, steel corners, two cargo straps round it, a stencilled lid */
      d=sdBox(p,vec3(0.0,0.0,1.1),vec3(15.4,15.4,1.0),0.3); d+=0.35*smoothstep(0.55,0.95,abs(fract(p.x/5.0)*2.0-1.0))*step(p.z,2.4)*step(14.0,max(abs(p.x),abs(p.y))+1.0);
      float cr=sdBox(p,vec3(0.0,0.0,6.3),vec3(13.6,13.6,4.6),0.8); cr+=0.18*smoothstep(0.9,1.0,abs(fract((p.y+13.6)/9.07)*2.0-1.0))*step(10.3,p.z); d=min(d,cr); /* the lid in three long boards */
      for(int i=0;i<4;i++){ vec2 c=vec2(i<2?-12.5:12.5,(i==0||i==2)?-12.5:12.5); d=min(d,sdBox(p,vec3(c,6.3),vec3(1.6,1.6,4.75),0.3)); } /* steel corner caps */
      for(int s=-1;s<=1;s+=2){ float x=float(s)*8.2; d=min(d,sdBox(p,vec3(x,0.0,6.3),vec3(1.25,13.9,4.82),0.2)); d=min(d,sdBox(p,vec3(x,-6.0,11.15),vec3(1.7,1.1,0.25),0.2)); } /* two straps, each with its buckle */
    }
    else if(k==9){ /* two auto-injectors on their card, blue safety caps at the back, orange needle ends */
      d=sdBox(p,vec3(0.0,0.0,0.35),vec3(13.0,7.2,0.3),0.4);
      for(int s=-1;s<=1;s+=2){ float y=float(s)*3.3; d=min(d,sdCap(p,vec3(-9.6,y,2.7),vec3(10.6,y,2.7),2.3,2.3)); d=min(d,sdCap(p,vec3(-12.4,y,2.7),vec3(-9.8,y,2.7),2.6,2.6)); }
    }
    else if(k==10){ /* a box of duty rounds: navy card, open, the brass standing in rows */
      float L=8.4, Wd=6.0; d=sdBox(p,vec3(0.0,0.0,2.4),vec3(L,Wd,2.2),0.4);
      d=smax(d,-sdBox(p,vec3(0.0,0.0,3.6),vec3(L-1.0,Wd-1.0,2.0),0.2),0.3);
      d=min(d,sdBox(p,vec3(-L-2.6,0.0,0.6),vec3(2.4,Wd,0.35),0.2));
      d=min(d,rounds(p,vec2(-L+2.4,-Wd+2.4),vec2(2.4,2.4),6,4,1.05,3.6));
    }
    else if(k==11){ /* a police go-bag: soft black nylon, a zip down the top, two carry handles, an end pocket */
      d=sdBox(p,vec3(0.0,0.0,4.6),vec3(10.4,5.4,2.0),2.6); d-=0.25*fbm(p.xy*0.45);
      d=smin(d,sdBox(p,vec3(0.0,0.0,9.2),vec3(9.0,0.45,0.25),0.2),0.5);
      for(int s=-1;s<=1;s+=2) d=min(d,sdCap(p,vec3(-5.4,float(s)*1.7,9.5),vec3(5.4,float(s)*1.7,9.5),0.85,0.85));
      d=smin(d,sdBox(p,vec3(13.2,0.0,3.6),vec3(0.8,4.0,1.8),1.0),0.8);
    }
    else if(k==12){ /* turnout gear: the coat folded, the helmet on it (gearCoat, gearHelm) */
      d=min(gearCoat(p),gearHelm(p));
    }
    else if(k==13){ /* a drum-fed auto shotgun on its side: stock, grip, receiver, the drum under it, barrel and handguard */
      d=sdBox(p,vec3(0.0,1.0,2.0),vec3(6.4,2.1,1.5),0.5);
      d=min(d,sdCap(p,vec3(6.0,2.2,2.2),vec3(20.0,2.2,2.2),1.0,1.0));
      d=min(d,sdBox(p,vec3(10.6,1.3,2.0),vec3(4.0,1.5,1.6),0.5));
      d=min(d,sdBox(p,vec3(-13.0,0.6,2.0),vec3(5.4,1.7,1.4),0.6));
      d=min(d,sdBox(p,vec3(-4.8,-2.6,2.0),vec3(1.1,2.3,1.3),0.5));
      d=min(d,sdCap(p,vec3(1.0,-4.4,0.7),vec3(1.0,-4.4,3.4),5.2,5.2));
      d=min(d,sdBox(p,vec3(-1.0,3.6,2.0),vec3(3.4,0.5,0.9),0.3));
    }
    else if(k==14){ /* a worn leather belt pouch: the flap over the top, a brass press-stud */
      d=sdBox(p,vec3(0.0,0.0,2.8),vec3(7.8,6.6,1.6),2.2); d-=0.2*fbm(p.xy*0.6);
      d=smin(d,sdBox(p,vec3(0.0,-2.0,4.9),vec3(7.6,4.4,0.35),0.6),0.6);
      d=min(d,sdSph(p,vec3(0.0,-5.4,5.6),1.0));
    }
    else if(k==15){ /* a key ring: two brass keys, a steel ring, a red plastic tag with its paper label */
      d=length(vec2(length(p.xy-vec2(-6.0,0.0))-3.2,p.z-0.7))-0.6;
      d=min(d,sdBox(p,vec3(-1.6,0.6,0.6),vec3(1.8,1.6,0.35),0.4)); d=min(d,sdBox(p,vec3(3.6,0.9,0.6),vec3(3.8,0.6,0.3),0.15));
      d=min(d,sdBox(p,vec3(-1.4,-2.4,0.6),vec3(1.6,1.4,0.35),0.4)); d=min(d,sdBox(p,vec3(3.2,-3.4,0.6),vec3(3.6,0.55,0.3),0.15));
      d=min(d,sdBox(p,vec3(-8.2,-5.6,0.5),vec3(2.0,3.0,0.35),0.6));
    }
    else if(k==16){ /* a cartridge fuse, the big kind from a breaker cabinet: white ceramic, brass caps, a red band */
      d=sdCap(p,vec3(-6.0,0.0,2.8),vec3(6.0,0.0,2.8),2.6,2.6);
      d=min(d,sdCap(p,vec3(-9.2,0.0,2.8),vec3(-6.4,0.0,2.8),3.0,3.0)); d=min(d,sdCap(p,vec3(6.4,0.0,2.8),vec3(9.2,0.0,2.8),3.0,3.0));
      d=min(d,sdBox(p,vec3(-11.0,0.0,2.8),vec3(1.4,1.6,0.5),0.2)); d=min(d,sdBox(p,vec3(11.0,0.0,2.8),vec3(1.4,1.6,0.5),0.2));
    }
    else if(k==17){ /* bolt cutters: long steel handles, red rubber grips, the short heavy jaw */
      d=1e3; for(int s=-1;s<=1;s+=2){ float y=float(s); d=min(d,sdCap(p,vec3(-15.0,y*2.6,1.2),vec3(5.0,y*0.8,1.2),0.8,0.8)); d=min(d,sdCap(p,vec3(-15.0,y*2.6,1.2),vec3(-6.0,y*1.9,1.2),1.35,1.35)); }
      d=min(d,sdBox(p,vec3(8.0,0.0,1.3),vec3(3.6,1.7,0.9),0.5)); d=min(d,sdSph(p,vec3(4.6,0.0,1.4),1.5));
    }
    else if(k==18){ /* insulin, as a pharmacy keeps it: a small white cooler with a blue lid and a strap */
      d=sdBox(p,vec3(0.0,0.0,3.4),vec3(7.0,5.0,3.2),1.0); d=smin(d,sdBox(p,vec3(0.0,0.0,7.0),vec3(7.2,5.2,0.7),0.6),0.5);
      d=min(d,sdCap(p,vec3(-4.0,0.0,8.2),vec3(4.0,0.0,8.2),0.6,0.6));
    }
    else if(k==19){ /* the breaker cabinet: grey sheet steel, its door's seam and handle, a vent, a hazard sticker; front to +y */
      d=sdBox(p,vec3(0.0,0.0,17.0),vec3(11.0,4.0,17.0),0.8);
      d=min(d,sdBox(p,vec3(8.2,4.4,17.0),vec3(0.6,0.8,3.0),0.3));
      d+=0.25*step(3.6,p.y)*step(abs(p.x+0.5),0.25);
      for(int i=0;i<4;i++) d+=0.2*step(3.6,p.y)*step(abs(p.z-27.0+float(i)*1.6),0.35)*step(abs(p.x+5.0),3.0);
    }
    else if(k==20){ /* the alarm panel on its wall: a box with a keypad, a red bell on top */
      d=sdBox(p,vec3(0.0,0.0,17.0),vec3(6.0,2.2,7.0),0.6); d=min(d,sdCap(p,vec3(0.0,0.4,25.0),vec3(0.0,1.6,25.0),3.2,3.2));
      d=min(d,sdBox(p,vec3(0.0,-1.0,4.5),vec3(1.0,1.0,4.5),0.3));
    }
    else if(k==21){ /* a steel roller shutter's slats, down across a doorway, dented */
      d=sdBox(p,vec3(0.0,0.0,14.0),vec3(20.0,1.0,14.0),0.3); d-=0.35*smoothstep(0.6,1.0,abs(fract(p.z/2.2)*2.0-1.0)); d+=0.3*fbm(p.xz*0.25);
      d=min(d,sdBox(p,vec3(0.0,1.4,1.2),vec3(19.0,0.8,1.2),0.3));
    }
    else if(k==22){ /* the shutter's housing over the doorway, the slats rolled up inside it */
      d=sdBox(p,vec3(0.0,0.0,31.0),vec3(21.0,3.2,3.0),1.4); for(int s=-1;s<=1;s+=2) d=min(d,sdBox(p,vec3(float(s)*20.5,0.0,15.0),vec3(0.8,1.6,15.0),0.2));
    }
    else if(k==23){ /* a pharmacy gondola, a tile long: its plinth, the pegboard back, four shelves a side and the stock on them */
      d=sdBox(p,vec3(0.0,0.0,1.3),vec3(19.6,13.5,1.3),0.3); d=min(d,sdBox(p,vec3(0.0,0.0,12.5),vec3(19.6,0.9,12.5),0.2));
      for(int i=0;i<4;i++){ float z=3.2+float(i)*5.6; d=min(d,sdBox(p,vec3(0.0,0.0,z),vec3(19.6,13.0,0.35),0.1)); }
      { float sd=p.y<0.0?-1.0:1.0, ci=floor(p.x/3.3), cx=(ci+0.5)*3.3, lv=clamp(floor((p.z-3.5)/5.6),0.0,3.0), z0=3.55+lv*5.6;
        float hh=fract(sin(ci*12.9898+lv*78.233+sd*37.7)*43758.5453), h=1.4+3.2*hh, gap=step(0.86,fract(hh*7.13));
        if(abs(cx)<18.5&&gap<0.5) d=min(d,sdBox(p,vec3(cx,sd*7.0,z0+h*0.5),vec3(1.35,5.0,h*0.5),0.2)); }
    }
    else if(k==24){ /* a shop counter, a tile long: the cabinet, its laminate top over-hanging, a kick plinth */
      d=sdBox(p,vec3(0.0,0.0,6.4),vec3(19.6,11.0,6.4),0.5); d=min(d,sdBox(p,vec3(0.0,0.0,13.3),vec3(20.0,12.5,0.65),0.25));
      d=max(d,-sdBox(p,vec3(0.0,11.8,0.8),vec3(20.5,1.2,0.8),0.0));
    }
    else if(k==25){ /* the stockroom's pharmacy fridge: white enamel, its glass door to you, a handle */
      d=sdBox(p,vec3(0.0,0.0,16.0),vec3(17.0,12.0,16.0),1.2); d=min(d,sdBox(p,vec3(13.0,12.6,16.0),vec3(0.7,0.9,6.0),0.3));
      d=max(d,-sdBox(p,vec3(0.0,12.2,16.5),vec3(13.5,0.7,12.5),0.4));
    }
    else if(k==26){ /* a steel stock rack: four posts, four shelves, cardboard boxes on them */
      d=1e3; for(int i=-1;i<=1;i+=2) for(int j=-1;j<=1;j+=2) d=min(d,sdBox(p,vec3(float(i)*18.4,float(j)*11.0,14.5),vec3(0.8,0.8,14.5),0.1));
      for(int l=0;l<4;l++){ float z=1.2+float(l)*8.6; d=min(d,sdBox(p,vec3(0.0,0.0,z),vec3(19.0,11.6,0.45),0.1)); }
      for(int l=0;l<3;l++){ float z=1.6+float(l)*8.6; float o=fract(float(l)*0.37)*6.0-3.0;
        d=min(d,sdBox(p,vec3(-9.0+o,0.0,z+3.0),vec3(6.5,8.5,3.0),0.5)); d=min(d,sdBox(p,vec3(7.5-o*0.5,1.0,z+2.2),vec3(5.0,7.0,2.2),0.5)); }
    }
    else if(k==27){ /* the manager's desk, two tiles: its top, a drawer pedestal, a monitor and keyboard, papers */
      d=sdBox(p,vec3(0.0,0.0,10.6),vec3(36.0,12.5,0.7),0.3); d=min(d,sdBox(p,vec3(-26.0,0.0,5.0),vec3(8.0,11.5,5.0),0.4));
      d=min(d,sdBox(p,vec3(33.5,0.0,5.0),vec3(1.0,11.0,5.0),0.2));
      d=min(d,sdBox(p,vec3(4.0,-5.0,17.5),vec3(8.0,1.0,5.6),0.5)); d=min(d,sdBox(p,vec3(4.0,-4.0,12.2),vec3(1.2,1.6,1.4),0.2));
      d=min(d,sdBox(p,vec3(4.0,4.5,11.6),vec3(6.0,2.2,0.35),0.2)); d=min(d,sdBox(p,vec3(-16.0,2.0,11.5),vec3(5.0,3.6,0.3),0.1));
    }
    else if(k==28){ /* a cash register, on the checkout counter */
      d=sdBox(p,vec3(0.0,0.0,2.6),vec3(5.6,5.0,2.6),0.6); d=min(d,sdBox(p,vec3(0.0,-3.0,6.4),vec3(3.6,1.0,1.6),0.4));
    }
    else if(k==29){ /* a motel bed, two tiles long: the headboard to the back wall (-y), the mattress, the blanket rucked, a pillow */
      d=sdBox(p,vec3(0.0,1.0,4.2),vec3(16.0,34.0,4.2),1.2); d=min(d,sdBox(p,vec3(0.0,-35.0,8.0),vec3(17.0,1.4,8.0),0.6));
      d=min(d,sdEll(p,vec3(-6.0,-28.0,9.4),vec3(6.0,3.6,1.6))); d=min(d,sdEll(p,vec3(6.0,-28.0,9.2),vec3(6.0,3.6,1.5)));
      d=smin(d,sdBox(p,vec3(0.0,8.0,8.6),vec3(16.4,22.0,0.8),0.6)+0.6*fbm(p.xy*0.12),1.0);
    }
    else if(k==30){ /* the dresser and its TV, an old set, its back to the wall */
      d=sdBox(p,vec3(0.0,0.0,6.0),vec3(17.0,9.0,6.0),0.5); d=min(d,sdBox(p,vec3(-3.0,-1.0,17.0),vec3(8.0,6.5,5.0),1.0));
      d=min(d,sdBox(p,vec3(9.0,2.0,12.6),vec3(3.0,2.0,0.6),0.3));
    }
    else if(k==31){ /* a vending machine, dead: its dark glass front to you, the rows of cans behind it */
      d=sdBox(p,vec3(0.0,0.0,17.0),vec3(16.0,13.0,17.0),1.0); d=max(d,-sdBox(p,vec3(-3.0,13.0,19.0),vec3(10.5,0.8,12.0),0.3));
      d=min(d,sdBox(p,vec3(-3.0,10.0,19.0),vec3(10.0,2.0,11.5),0.2)); d=min(d,sdBox(p,vec3(11.5,13.4,22.0),vec3(2.0,0.6,4.0),0.3));
    }
    else if(k==32){ /* the office sofa, two tiles long, its back to the wall (+x), worn */
      d=sdBox(p,vec3(-1.0,0.0,4.0),vec3(14.0,34.0,4.0),2.0); d=min(d,sdBox(p,vec3(11.0,0.0,9.0),vec3(4.0,34.0,9.0),2.0));
      for(int s=-1;s<=1;s+=2) d=min(d,sdBox(p,vec3(-1.0,float(s)*32.0,8.0),vec3(14.0,3.0,8.0),2.0));
      d+=0.4*fbm(p.xy*0.2);
    }
    else if(k==33){ /* the Guard's radio desk, two tiles along the wall (y): a steel desk, the radio set on it, its handset and a mic */
      d=sdBox(p,vec3(0.0,0.0,10.4),vec3(13.0,36.0,0.7),0.3); d=min(d,sdBox(p,vec3(0.0,-26.0,5.0),vec3(12.0,8.0,5.0),0.4)); d=min(d,sdBox(p,vec3(0.0,26.0,5.0),vec3(12.0,8.0,5.0),0.4));
      d=min(d,sdBox(p,vec3(-4.0,-4.0,16.0),vec3(6.0,14.0,5.0),0.8)); d=min(d,sdBox(p,vec3(-4.0,18.0,14.0),vec3(5.0,6.0,3.0),0.6));
      d=min(d,sdCap(p,vec3(-4.0,-12.0,21.0),vec3(-4.0,-12.0,33.0),0.4,0.3)); d=min(d,sdCap(p,vec3(6.0,4.0,11.4),vec3(9.0,4.0,11.4),1.2,1.2));
    }
    else if(k==34){ /* a steel locker, its door to you, dented */
      d=sdBox(p,vec3(0.0,0.0,18.0),vec3(10.0,9.0,18.0),0.6); d+=0.3*fbm(p.xz*0.15); d=min(d,sdBox(p,vec3(6.0,9.4,18.0),vec3(0.6,0.6,3.0),0.3));
    }
    else if(k==35){ /* the diesel generator, two tiles: its skid, the engine, the alternator, the fuel tank, the exhaust */
      d=sdBox(p,vec3(0.0,0.0,1.4),vec3(36.0,13.0,1.4),0.4); d=min(d,sdBox(p,vec3(-12.0,0.0,10.0),vec3(16.0,11.0,8.0),2.0));
      d=min(d,sdCap(p,vec3(8.0,0.0,10.0),vec3(26.0,0.0,10.0),8.0,8.0)); d=min(d,sdBox(p,vec3(-12.0,0.0,20.0),vec3(14.0,9.0,2.4),1.0));
      d=min(d,sdCap(p,vec3(-24.0,-6.0,18.0),vec3(-24.0,-6.0,30.0),1.6,1.4));
    }
    else if(k==36){ /* a fuel drum, steel, its ribs, rust */
      d=sdCap(p,vec3(0.0,0.0,0.0),vec3(0.0,0.0,24.0),10.5,10.5); d=max(d,-p.z); d=max(d,p.z-24.0);
      d-=0.5*smoothstep(0.85,1.0,abs(fract(p.z/8.0)*2.0-1.0)); d+=0.25*fbm(p.xz*0.3);
    }
    else if(k==37){ /* a transistor radio, the bait shop's, its handle up */
      d=sdBox(p,vec3(0.0,0.0,3.6),vec3(7.0,2.6,3.6),0.8); { float hd=length(vec2(length(p.xz-vec2(0.0,7.2))-4.6,p.y))-0.5; d=min(d,max(hd,7.2-p.z)); }
    }
    else if(k==38){ /* grave spoil: the dirt out of an open grave, heaped along its side, the turf cut off the top laid on it in squares */
      d=(length(p/vec3(11.0,33.0,10.0))-1.0)*10.0; d=max(d,-p.z); d+=1.1*fbm(p.xy*0.22)-0.5; d-=0.5*fbm(p.xy*0.9);
      for(int i=0;i<3;i++){ float y=-20.0+float(i)*15.0; d=min(d,sdBox(p-vec3(1.0-float(i)*1.5,y,8.6-abs(y)*0.08),vec3(0.0),vec3(5.0,5.4,1.1),0.5)); }
    }
    else { /* a military rifle case: olive-drab moulded shell, ribbed lid round a flat label panel, four black latches, two handles, a pressure valve */
      d=sdBox(p,vec3(0.0,0.0,3.8),vec3(29.0,9.8,3.5),1.8);
      float rib=smoothstep(0.7,1.0,abs(fract((p.x+29.0)/7.25)*2.0-1.0))*step(6.0,p.z)*step(13.0,abs(p.x)); d-=0.32*rib;
      d+=0.22*(1.0-smoothstep(0.0,0.5,max(abs(p.x)-12.0,abs(p.y)-6.4)))*step(6.6,p.z); /* the recessed label panel */
      for(int i=0;i<4;i++){ float x=-21.0+float(i)*14.0; d=min(d,sdBox(p,vec3(x,10.1,4.0),vec3(1.9,0.9,1.7),0.35)); } /* latches */
      for(int s=-1;s<=1;s+=2) d=min(d,sdCap(p,vec3(float(s)*13.0-3.2,-10.6,4.2),vec3(float(s)*13.0+3.2,-10.6,4.2),0.9,0.9));
      d=min(d,sdCap(p,vec3(25.0,-6.0,7.0),vec3(25.0,-6.0,7.6),1.3,1.3)); /* pressure valve */
    }
    return d;
  }
  vec3 albB(vec3 p, vec3 n){
    int k=uPart; vec3 c;
    if(k==0){ c=hx(0x2a8a4c)*(0.85+0.2*fbm(p.xy*0.8)); if(p.z>5.0){ vec2 q=abs(p.xy); if((q.x<1.7&&q.y<5.2)||(q.x<5.2&&q.y<1.7)) c=hx(0xf2ede2); } if(abs(p.y)>8.2) c=hx(0x2a2a2c); if(p.z<1.2) c*=0.7; c=mix(c,hx(0x4a3a2a),clamp((fbm(p.xy*0.6+3.0)-0.62)*2.0,0.0,0.4)); return c; }
    if(k==1||k==4){ c=hx(k==4?0x4e5a34:0x56603a)*(0.82+0.25*fbm(p.xy*0.7)); if(p.z>7.4&&abs(p.y)<1.0) c=hx(0x2a2e20); float L=k==4?13.0:10.0; if(p.x>L) c=hx(0x3a3e2a); if(p.z>7.0&&abs(p.y+3.4)<0.5&&abs(p.x)<L*0.7) c=hx(0xd8c050); if(p.z>7.0&&abs(p.y+1.8)<0.4&&abs(p.x)<L*0.5) c=hx(0xd8c050); c=mix(c,hx(0x6a4a2a),clamp((fbm(p.xy*0.4+5.0)-0.6)*1.8,0.0,0.5)); return c; }
    if(k==2||k==3||k==5){ float L=k==3?9.0:k==5?8.0:8.4; vec3 box=k==2?hx(0xc8a050):k==3?hx(0xa8322a):hx(0x8a6a44); c=box*(0.85+0.2*fbm(p.xy*0.8)); if(p.x<-L) c=box*0.8; if(p.x<-L-1.0&&abs(p.y)<2.4) c=hx(0xe8e0c8); if(abs(p.x)<L&&p.z>4.4&&abs(p.y)<5.6){ c=k==3?hx(0xb08a3a):hx(0xc89a48); if(k==3&&length(fract((p.xy+vec2(9.0,6.4))/vec2(3.2,3.6))-0.5)<0.18) c=hx(0x6a4a1a); } if(k==3&&p.y>7.6){ float sx=p.x-(p.x>1.0?4.0:-3.0); c=sx<-1.4?hx(0xc89a48):hx(0xa8322a); } return c; }
    if(k==6){ c=hx(0x6a5a3a)*(0.8+0.3*fbm(vec2(p.x*0.2,p.y*2.0))); if(abs(p.x)<11.4&&abs(p.y)<6.9&&p.z<5.4) c=hx(0x3a3424); if(p.z>4.6){ c=hx(0x5a6038); if(p.z>5.6) c=hx(0xc8a040); } if(abs(p.x)>11.6&&p.z>5.0&&abs(p.y)<3.0) c=hx(0xd8d0b0); return c; }
    if(k==7){ c=hx(0x7a6444)*(0.8+0.3*fbm(vec2(p.x*0.3,p.y*1.5))); if(abs(fract(p.x/5.0)*2.0-1.0)>0.8&&p.z<2.4) c*=0.55; /* pallet */
      if(p.z>2.3){ c=hx(0x56603a)*(0.84+0.24*fbm(p.xy*0.5+2.0)); c=mix(c,hx(0x3e4628),clamp((fbm(p.xy*0.3+7.0)-0.55)*1.6,0.0,0.5)); if(abs(fract((p.y+13.6)/9.07)*2.0-1.0)>0.9&&p.z>10.2) c*=0.6;
        if(max(abs(p.x),abs(p.y))>11.0&&min(abs(abs(p.x)-12.5),abs(abs(p.y)-12.5))<1.8&&max(abs(abs(p.x)-12.5),abs(abs(p.y)-12.5))<1.8) c=hx(0x3a3c3a)*(0.85+0.3*fbm(p.xy*2.0)); /* corner caps */
        if(p.z>10.6&&abs(p.x)<6.4){ vec2 q=p.xy-vec2(0.0,1.0); if(abs(q.x)<5.0&&abs(q.y)<7.5&&fract(q.y*0.42)<0.45&&abs(q.x)<(fract(q.y*0.13)<0.5?4.6:3.0)) c=hx(0xd8d2b8); } /* stencilled lot markings */
        if(abs(abs(p.x)-8.2)<1.25) c=hx(0xb89c48)*(0.85+0.25*fbm(vec2(p.x*3.0,p.y*0.6))); if(abs(abs(p.x)-8.2)<1.7&&abs(p.y+6.0)<1.1&&p.z>11.0) c=hx(0x8a8c88); } /* straps, buckles */
      c=mix(c,hx(0x3a2e20),clamp((fbm(p.xy*0.35+2.0)-0.62)*1.4,0.0,0.3)); return c; }
    if(k==9){ if(p.z<0.9) return hx(0xd4d8d4)*(0.88+0.12*fbm(p.xy*1.5)); if(p.x<-9.7) c=hx(0x2a58d0); else if(p.x>8.8) c=hx(0xe8601c); else c=hx(0xe6c024)*(0.9+0.15*fbm(p.xy*2.0)); if(abs(p.x-0.6)<3.0&&p.x>-9.7&&p.x<8.8) c=hx(0xf0eee4); return c; }
    if(k==10){ c=hx(0x1e2a4a)*(0.85+0.2*fbm(p.xy*0.8)); if(p.x<-8.4) c*=0.8; if(abs(p.x)<8.4&&abs(p.y)<5.2&&p.z>4.0){ c=hx(0xc89a40)*(0.85+0.3*fbm(p.xy*3.0)); vec2 q=fract((p.xy+vec2(8.4-2.4,6.0-2.4))/2.4+0.5)-0.5; if(length(q)<0.22) c=hx(0xb06a3a); } if(abs(abs(p.y)-5.9)<0.5&&p.z>1.0&&p.z<3.6) c=hx(0xd8b040); return c; }
    if(k==11){ c=hx(0x1e2024)*(0.82+0.3*fbm(p.xy*1.2)); if(abs(p.y)<0.6&&p.z>8.6&&abs(p.x)<9.4) c=hx(0x8a8c90); if(p.z>9.0&&abs(abs(p.y)-1.7)<1.0&&abs(p.x)<5.6) c=hx(0x2c2e32); if(p.z>7.2&&abs(p.x+6.0)<3.0&&abs(p.y-4.4)<1.5){ c=hx(0x203a78); if(abs(p.y-4.4)<0.45&&fract(p.x*0.9)<0.62) c=hx(0xe8e8e4); } if(p.x>12.2) c*=0.85; return c; }
    if(k==12){ if(gearHelm(p)<gearCoat(p)){ vec3 q=gearQ(p);
        c=hx(0xe0a820)*(0.86+0.22*fbm(q.xy*0.7)); c=mix(c,hx(0x4a3418),clamp((fbm(q.xy*0.45+5.0)-0.6)*1.5,0.0,0.4)); /* the yellow, scuffed and smoke-stained */
        if(q.z>3.0&&abs(fract((q.y+1.2)/2.4)-0.5)<0.12&&abs(q.x)<6.8) c*=0.86; /* the ribs' shadows */
        if(q.x>8.4&&q.z>2.5){ c=hx(0x1c1814)*(0.85+0.3*fbm(q.yz*2.0)); if(abs(q.y)<1.4&&abs(q.z-4.8)<1.5) c=hx(0xd8b048); } /* the black leather front plate, its brass number */
        return c; }
      c=hx(0xa8874e)*(0.8+0.3*fbm(p.xy*0.6)); c=mix(c,hx(0x3a2c1c),clamp((fbm(p.xy*0.3+9.0)-0.58)*1.5,0.0,0.45)); /* the coat's tan, sooty */
      if(p.x<-12.0) c=hx(0x4a3c28)*(0.85+0.2*fbm(p.xy*1.2)); /* the collar */
      for(int i=0;i<2;i++){ float bx=-8.0+float(i)*8.6, w=abs(p.x-bx); if(w<1.5&&p.x>-12.0){ c=hx(0xd4dc3a)*(0.9+0.12*fbm(p.xy*2.0)); if(w<0.5) c=hx(0xd0d4d0)*(0.92+0.1*fbm(p.xy*3.0)); } } /* the bands: lime-yellow, a silver stripe down each */
      return c; }
    if(k==13){ c=hx(0x1e1f22)*(0.85+0.25*fbm(p.xy*1.4)); if(p.x>6.2&&abs(p.y-2.2)<1.2) c=hx(0x3a3c40); float r=length(p.xy-vec2(1.0,-4.4)); if(r<5.4&&p.y<-0.6){ c=hx(0x2a2c2a)*(0.9+0.15*fbm(p.xy*2.0)); if(fract(r*0.55)>0.86) c*=0.6; if(r<1.3) c=hx(0x4a4c4e); } return c; }
    if(k==14){ c=hx(0x6a4a30)*(0.78+0.32*fbm(p.xy*0.9)); if(p.z>4.4&&p.y<2.6) c=hx(0x5a3e28)*(0.8+0.3*fbm(p.xy*1.1)); if(abs(p.y-2.3)<0.3&&p.z>4.2) c=hx(0xb89a70); if(length(p.xy-vec2(0.0,-5.4))<1.1&&p.z>5.0) c=hx(0xc8a050); c=mix(c,hx(0x2a1a10),clamp((fbm(p.xy*0.5+3.0)-0.6)*1.5,0.0,0.4)); return c; }
    if(k==15){ c=hx(0xc8a24a)*(0.85+0.25*fbm(p.xy*2.0)); if(length(p.xy-vec2(-6.0,0.0))<4.2&&length(p.xy-vec2(-6.0,0.0))>2.2) c=hx(0x9a9c9e); if(p.x<-6.0&&p.y<-2.4){ c=hx(0xb0302a); if(abs(p.x+8.2)<1.3&&abs(p.y+5.4)<1.8) c=hx(0xe8e2d0); } return c; }
    if(k==16){ c=hx(0xe8e2d0)*(0.9+0.12*fbm(p.xy*1.5)); if(abs(p.x)>6.0) c=hx(0xb88a4a)*(0.85+0.25*fbm(p.xy*2.0)); if(abs(p.x)<1.2) c=hx(0xb0302a); return c; }
    if(k==17){ c=hx(0x5a5e62)*(0.85+0.25*fbm(p.xy*1.2)); if(p.x<-5.8) c=hx(0xa8282a)*(0.85+0.2*fbm(p.xy*1.6)); if(p.x>4.0) c=hx(0x3a3c3e); return c; }
    if(k==18){ c=hx(0xeeeee8)*(0.9+0.1*fbm(p.xy*1.0)); if(p.z>6.2) c=hx(0x2a62b8)*(0.9+0.15*fbm(p.xy*1.4)); if(p.z>7.8) c=hx(0x1a1c20); if(p.z<6.0&&p.y<-4.6&&abs(p.x)<4.4&&p.z>2.0) c=hx(0x2a62b8); return c; }
    if(k==19){ c=hx(0x7a7e80)*(0.82+0.22*fbm(p.xz*0.4)); c=mix(c,hx(0x5a4632),clamp((fbm(p.xz*0.3+2.0)-0.6)*1.4,0.0,0.35)); if(p.y>3.6&&abs(p.x+5.0)<3.0&&p.z>21.0&&p.z<28.0) c*=0.6;
      if(p.y>3.6){ vec2 q=vec2(p.x-3.0,p.z-11.0); if(q.y>-2.4&&q.y<2.4-0.0&&abs(q.x)<2.6-0.0*(q.y+2.4)) { if(abs(q.x)<(2.4-q.y)*0.55) c=hx(0xe6c024); } }
      if(p.x>7.4&&p.y>4.0) c=hx(0x2a2c2e); return c; }
    if(k==20){ c=hx(0xd8d4c8)*(0.85+0.15*fbm(p.xz*0.8)); if(p.z>22.0) c=hx(0xb0201c)*(0.8+0.25*fbm(p.xz*1.2)); if(p.z<10.5) c=hx(0x3a3c3e); if(p.y>1.6&&abs(p.x)<3.4&&abs(p.z-15.0)<3.4){ c=hx(0x2a2c30); if(fract(p.x*0.7)<0.5&&fract(p.z*0.7)<0.5) c=hx(0x8a8c90); } return c; }
    if(k==21){ c=hx(0x8a9094)*(0.8+0.25*fbm(p.xz*0.3)); c=mix(c,hx(0x6a4a2a),clamp((fbm(p.xz*0.2+5.0)-0.55)*1.6,0.0,0.55)); if(abs(fract(p.z/2.2)*2.0-1.0)>0.75) c*=0.72; if(p.z<2.6) c=hx(0x3a3c3e); return c; }
    if(k==22){ c=hx(0x6a7074)*(0.8+0.25*fbm(p.xz*0.4)); c=mix(c,hx(0x5a3e22),clamp((fbm(p.xz*0.3+1.0)-0.55)*1.6,0.0,0.5)); return c; }
    if(k==23){ c=hx(0xb8bcbe)*(0.85+0.15*fbm(p.xz*0.5)); if(p.z<2.6) c=hx(0x3a3e42);
      if(abs(p.y)>1.4&&abs(p.y)<12.4){ float lv=floor((p.z-3.5)/5.6), zz=p.z-3.55-clamp(lv,0.0,3.0)*5.6; if(zz>0.45&&p.z>3.4){ float sd=p.y<0.0?-1.0:1.0, ci=floor(p.x/3.3), hh=fract(sin(ci*12.9898+clamp(lv,0.0,3.0)*78.233+sd*37.7)*43758.5453);
        float pc=fract(hh*13.7); c=pc<0.3?hx(0xeeeeea):pc<0.45?hx(0x2a62b8):pc<0.6?hx(0xb83a2e):pc<0.72?hx(0x3a8a4a):pc<0.84?hx(0xe6c024):hx(0xe08a2a); c*=0.82+0.25*fbm(p.xz*1.3); if(fract(p.z*0.9+hh)<0.18) c=mix(c,hx(0xf2f2ee),0.6); } }
      return c; }
    if(k==24){ c=hx(0xe2e0d8)*(0.88+0.12*fbm(p.xz*0.4)); if(p.z>12.6) c=hx(0xb8c6b8)*(0.9+0.1*fbm(p.xy*0.6)); if(p.z>4.0&&p.z<5.6&&p.y>10.0) c=hx(0x3a8a5a); if(p.z<1.6) c=hx(0x2a2c2e); return c; }
    if(k==25){ c=hx(0xeeeee8)*(0.88+0.12*fbm(p.xz*0.4)); if(p.y>11.0&&abs(p.x)<13.5&&p.z>3.9&&p.z<29.1){ c=hx(0x1e2a32); if(fract((p.z-4.0)/6.2)<0.12) c=hx(0x8a9aa4); else if(fract(p.x*0.55)<0.4&&fract((p.z-4.0)/6.2)<0.55) c=fract(p.x*0.21)<0.5?hx(0xe08a2a):hx(0x2a62b8); } if(p.x>12.0&&p.y>12.2) c=hx(0x8a8c90); return c; }
    if(k==26){ c=hx(0x4a5a6a)*(0.85+0.2*fbm(p.xz*0.5)); if(abs(p.x)<18.0&&abs(p.y)<10.8&&fract((p.z-1.2)/8.6)>0.12) { c=hx(0xa8875a)*(0.8+0.25*fbm(p.xz*0.7)); if(abs(fract(p.x*0.08)-0.5)<0.03) c=hx(0xd8c8a0); } return c; }
    if(k==27){ c=hx(0x6a4a32)*(0.8+0.25*fbm(p.xy*0.3)); if(p.z<10.0) c=hx(0x6a6e72)*(0.85+0.15*fbm(p.xz*0.5)); if(p.z>11.2){ c=hx(0x1c1e20); if(p.y>-4.0&&p.z<12.4) c=hx(0x2a2c30); if(p.x<-10.0) c=hx(0xe8e6de); } if(p.z>12.0&&p.y<-3.9&&abs(p.x-4.0)<7.0&&p.z>12.4&&p.z<22.5) c=hx(0x0e1418); return c; }
    if(k==28){ c=hx(0x3a3c40)*(0.85+0.2*fbm(p.xy*0.8)); if(p.z>4.6&&p.y>0.0) c=hx(0xd8d4c8); if(p.z>5.0&&p.y<-2.0) c=hx(0x2a4a3a); return c; }
    if(k==29){ c=hx(0xdedad0)*(0.88+0.12*fbm(p.xy*0.3)); if(p.z>7.6&&p.y>-14.0) c=hx(0x7a3a34)*(0.8+0.25*fbm(p.xy*0.15)); if(p.y<-33.0) c=hx(0x5a3a26)*(0.85+0.2*fbm(p.xz*0.3)); c=mix(c,hx(0x5a4632),clamp((fbm(p.xy*0.08+3.0)-0.62)*1.5,0.0,0.4)); return c; }
    if(k==30){ c=hx(0x6a4a32)*(0.8+0.25*fbm(p.xy*0.25)); if(p.z>12.0){ c=hx(0x2a2a2c); if(p.y>4.8&&abs(p.x+3.0)<6.0&&abs(p.z-17.0)<3.6) c=hx(0x10161a); } if(p.z<12.0&&abs(fract(p.z/4.0)-0.5)<0.06&&p.y>8.0) c*=0.6; return c; }
    if(k==31){ c=hx(0xb02a24)*(0.8+0.2*fbm(p.xz*0.3)); if(p.y>9.0&&abs(p.x+3.0)<10.5&&abs(p.z-19.0)<12.0){ c=hx(0x14181c); if(fract((p.z-7.0)/4.0)<0.55&&fract(p.x*0.4)<0.6) c=fract(p.x*0.13+floor((p.z-7.0)/4.0)*0.37)<0.5?hx(0x8a2a24):hx(0x2a4a8a); } if(p.x>9.0&&p.y>12.0) c=hx(0x8a8c90); return c; }
    if(k==32){ c=hx(0x5a6a4a)*(0.78+0.25*fbm(p.xy*0.15)); c=mix(c,hx(0x3a3226),clamp((fbm(p.xy*0.1+7.0)-0.6)*1.4,0.0,0.4)); return c; }
    if(k==33){ c=hx(0x5a6a5a)*(0.82+0.2*fbm(p.xy*0.3)); if(p.z>11.0){ c=hx(0x3a3e36); if(p.x>1.6&&p.z<20.0&&abs(p.y+4.0)<12.0){ c=hx(0x1a1c1a); if(fract(p.y*0.3)<0.3) c=hx(0x8a8c80); } } if(p.z>30.0) c=hx(0x2a2c2e); if(p.x>5.0&&p.z>10.8&&p.z<12.6) c=hx(0x2a2c2e); return c; }
    if(k==34){ c=hx(0x5a6a7a)*(0.8+0.25*fbm(p.xz*0.3)); c=mix(c,hx(0x6a4a2a),clamp((fbm(p.xz*0.15+2.0)-0.6)*1.6,0.0,0.5)); if(p.y>8.5&&p.z>28.0&&p.z<32.0&&fract(p.x*0.5)<0.5) c*=0.5; return c; }
    if(k==35){ c=hx(0xd8a828)*(0.8+0.2*fbm(p.xy*0.2)); c=mix(c,hx(0x5a4632),clamp((fbm(p.xy*0.12+4.0)-0.55)*1.4,0.0,0.45)); if(p.z<3.0) c=hx(0x2a2c2e); if(p.x>4.0&&p.z<18.5) c=hx(0x4a4e52)*(0.85+0.2*fbm(p.xz*0.3)); if(p.z>18.0&&p.x<-0.0&&p.z<22.6) c=hx(0x3a3c3e); if(p.x<-22.0&&p.z>17.0) c=hx(0x2a2622); return c; }
    if(k==36){ c=hx(0x2a4a7a)*(0.8+0.25*fbm(p.xz*0.25)); c=mix(c,hx(0x7a4a26),clamp((fbm(p.xy*0.15+6.0)-0.5)*1.6,0.0,0.6)); if(p.z>23.4) c=hx(0x3a3e42); return c; }
    if(k==38){ c=hx(0x3e3024)*(0.8+0.3*fbm(p.xy*0.4)); c=mix(c,hx(0x6a5038),clamp((fbm(p.xy*0.25+3.0)-0.55)*1.8,0.0,0.6)); if(p.z>8.2&&n.z>0.6){ c=hx(0x3a4426)*(0.8+0.3*fbm(p.xy*1.2)); } return c; }
    if(k==37){ c=hx(0x8a3a2a)*(0.85+0.2*fbm(p.xz*0.6)); if(p.y<-2.0&&p.x<1.0&&p.z<6.0){ c=hx(0xd8d4c4); if(fract(p.x*0.8)<0.3) c=hx(0x3a3a3a); } if(p.y<-2.0&&p.x>2.0&&p.z<6.6) c=hx(0x2a2a2a); if(p.z>7.0) c=hx(0x2a2c2e); return c; }
    c=hx(0x5a6438)*(0.86+0.2*fbm(p.xy*0.6)); c=mix(c,hx(0x3e4628),clamp((fbm(p.xy*0.25+4.0)-0.55)*1.5,0.0,0.45)); /* olive-drab polymer, scuffed */
    if(abs(p.y)>9.7||p.z<1.6) c*=0.78; if(smoothstep(0.7,1.0,abs(fract((p.x+29.0)/7.25)*2.0-1.0))>0.5&&abs(p.x)>13.0&&p.z>6.0) c*=1.12;
    if(p.y>9.4&&abs(fract((p.x+21.0)/14.0+0.5)-0.5)*14.0<2.2) c=hx(0x1c1c1a); if(p.y<-9.6&&abs(abs(p.x)-13.0)<3.6) c=hx(0x202020); if(length(p.xy-vec2(25.0,-6.0))<1.4&&p.z>6.6) c=hx(0x2a2a28);
    if(p.z>6.4&&abs(p.x)<11.6&&abs(p.y)<6.0){ c=hx(0x4e5832)*(0.9+0.15*fbm(p.xy*1.2)); vec2 q=p.xy-vec2(-1.0,0.6); if(abs(q.y)<4.4&&fract(q.y*0.36)<0.42&&abs(q.x)<(fract(q.y*0.11+0.3)<0.5?9.0:6.2)&&fract(q.x*0.42)<0.8) c=hx(0xd8d2b8); } /* white stencilled lettering on the label panel */
    return c;
  }
  vec3 alb(vec3 p, vec3 n){ return albB(p,n)*mix(0.62,1.0,smoothstep(-0.5,uBox.z*0.75,p.z))*(0.74+0.26*smoothstep(0.1,0.85,n.z)); }
  `
  ); // pickups and supply drops as real objects
  [
    ['medkit', 8],
    ['ammo', 10],
    ['ammo_light', 6],
    ['ammo_shells', 6],
    ['ammo_rifle', 10],
    ['ammo_heavy', 6],
    ['ammo_gren', 8],
    ['crate', 12],
    ['wcase', 11],
    ['bn_adren', 6],
    ['bn_duty', 6],
    ['bn_bag', 10],
    ['bn_gear', 9],
    ['bn_drum', 6],
    ['pouch', 7],
    ['key', 3],
    ['fuse', 6],
    ['cutters', 3],
    ['insulin', 9],
    ['fusebox', 35],
    ['alarmbox', 29],
    ['shutter', 29],
    ['shutbox', 35],
    ['shelf', 26],
    ['counter', 15],
    ['fridge', 33],
    ['rack', 30],
    ['desk', 24],
    ['till', 9],
    ['bed', 12],
    ['dresser', 24],
    ['vending', 37],
    ['sofa', 19],
    ['console', 34],
    ['locker', 37],
    ['genset', 31],
    ['drum', 25],
    ['transistor', 13],
    ['spoil', 11],
  ].forEach(([n, z], i) => {
    bakePart(n, 'pk', i, z, 90 + i * 2.7, true);
    BAKE.parts[n].sl = true;
  });
}
