/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A living hand, for tools/mesh/build.mjs: its own small mesh on its own sixteen bones, a palm, three to each finger and
// three to the thumb, so it can close round a rung, lie flat on a roof or hang loose (src/render/hands.js poses it, on
// the end of the forearm: humanoid.mjs leaves the living's bare there). In its own frame: the wrist at the origin, x
// along to the fingertips, y to the thumb's side, z out of the palm. It's the right one; the left is it mirrored. In a
// shooter's glove cut off at the middle of the fingers. Sized against the people: 55 to a man, his hand 6 long

// (regions: 29 the glove, 8 bare skin, 49 its strap: humanoid.mjs)
const FINGERS = [
  // (its knuckle, the way it points, the lengths of its three bones, how thick)
  [[3.0, 1.0, 0.0], 0.09, [1.3, 0.8, 0.62], 0.4],
  [[3.15, 0.33, -0.06], 0.02, [1.42, 0.92, 0.66], 0.41],
  [[3.02, -0.34, -0.04], -0.06, [1.32, 0.86, 0.64], 0.39],
  [[2.76, -0.98, 0.04], -0.16, [1.0, 0.64, 0.56], 0.34],
];
const THUMB = [
  [0.75, 0.85, 0.3],
  [1.75, 1.75, 0.62],
  [2.65, 2.3, 0.86],
  [3.35, 2.62, 1.0],
];
const BONES = [['palm', -1, [0, 0, 0], [3.0, 0, 0]]];
for (const [f, [k, yaw, L]] of FINGERS.entries()) {
  let j = k;
  for (let i = 0; i < 3; i++) {
    const e = [j[0] + Math.cos(yaw) * L[i], j[1] + Math.sin(yaw) * L[i], j[2]];
    BONES.push([`f${f}${i}`, i ? BONES.length - 1 : 0, j, e]);
    j = e;
  }
}
for (let i = 0; i < 3; i++) BONES.push(['t' + i, i ? BONES.length - 1 : 0, THUMB[i], THUMB[i + 1]]);

const v = a => `vec3(${a.map(x => x.toFixed(3)).join(',')})`,
  seg = (b, r0, r1) => `sdCap(p,${v(BONES[b][2])},${v(BONES[b][3])},${r0.toFixed(3)},${r1.toFixed(3)})`;
const SEGS = [];
for (const [f, [, , , r]] of FINGERS.entries())
  for (let i = 0; i < 3; i++) SEGS.push([1 + f * 3 + i, r * (1 - i * 0.07), r * (0.93 - i * 0.07), i]);
SEGS.push([13, 0.58, 0.47, 0], [14, 0.47, 0.41, 1], [15, 0.41, 0.33, 2]);
const GLSL = `
int gPart; int gReg; float gU;
float palm(vec3 p){
  float d=sdBox(vec3(p.x,p.y/(0.86+0.055*clamp(p.x,0.0,3.0)),p.z),vec3(1.7,0.02,-0.04),vec3(1.0,0.92,0.08),0.38); // the back of it and the palm
  d=smin(d,sdCap(p,vec3(0.5,0.75,0.25),vec3(1.7,1.0,0.42),0.62,0.5),0.35); // the ball of the thumb
  d=smin(d,sdCap(p,vec3(0.6,-0.85,0.2),vec3(2.2,-0.95,0.2),0.45,0.4),0.3); // the heel
  return d; }
float cuff(vec3 p){ vec3 q=vec3(p.x,p.y/1.12,p.z); return sdCap(q,vec3(-0.2,0.0,0.0),vec3(0.6,0.0,0.0),0.9,0.86); }
float glove(vec3 p){ float d=smin(palm(p),cuff(p),0.45); ${SEGS.filter(s => s[3] === 0)
  .map(([b, a, c]) => `d=smin(d,${seg(b, a, c)},0.14);`)
  .join(' ')} return d; }
float model(vec3 p){ float d=glove(p); ${SEGS.filter(s => s[3])
  .map(([b, a, c]) => `d=smin(d,${seg(b, a, c)},0.05);`)
  .join(' ')} return d; }
void attrs(vec3 p){ float b=palm(p)-0.1, e; gPart=0; gReg=29; gU=0.5; b=min(b,cuff(p));
  ${SEGS.map(([k, a, c, i]) => `e=${seg(k, a, c)}; if(e<b){ b=e; gPart=${k}; gReg=${i === 0 || (i === 1 && k < 13) ? 29 : 8}; }`).join('\n  ')}
  if(cuff(p)<0.08&&abs(p.x-0.1)<0.26) gReg=49; // its strap
}
`;
export const HANDS = {
  hand: {
    BONES,
    BOUNDS: [
      [-2.8, -2.2, -1.6],
      [6.8, 3.4, 2.0],
    ],
    GLSL,
    SCALE: 1,
    MRES: 0.2,
    ZONE: 0.34, // (how far from a joint its skin bends: build.mjs)
  },
};
// the dead's hand, all of a piece, for humanoid.mjs: gaunt, its four fingers half hooked and apart, the thumb out. In the
// hand's own frame as the fist is (a along it, b to the thumb's side, pm out of the palm)
const hook = [
  // (each finger's knuckle, how far it splays, how far it's bent at each joint)
  [0.95, 0.16, [0.35, 0.55, 0.45]],
  [0.33, 0.04, [0.2, 0.45, 0.4]],
  [-0.32, -0.08, [0.45, 0.6, 0.45]],
  [-0.92, -0.24, [0.3, 0.7, 0.5]],
];
export const CLAW = `
float claw(vec3 q, vec3 W, vec3 a, vec3 b, vec3 pm, float hk){
  vec3 d=(q-W)/hk; vec3 p=vec3(dot(d,a),dot(d,b),dot(d,pm));
  float h=sdBox(vec3(p.x,p.y/(0.84+0.055*clamp(p.x,0.0,3.0)),p.z),vec3(1.6,0.0,0.0),vec3(1.1,0.86,0.06),0.36); h=smin(h,sdCap(p,vec3(-0.4,0.0,0.0),vec3(0.6,0.0,0.0),0.85,0.8),0.5);
  ${hook
    .map(([y, yaw, bend], f) => {
      const L = FINGERS[f][2],
        r = FINGERS[f][3] * 0.88;
      let j = [2.9 - Math.abs(y - 0.2) * 0.2, y, 0],
        t = 0,
        out = '';
      for (let i = 0; i < 3; i++) {
        t += bend[i];
        const e = [
          j[0] + Math.cos(t) * Math.cos(yaw) * L[i] * 1.06,
          j[1] + Math.cos(t) * Math.sin(yaw) * L[i] * 1.06,
          j[2] + Math.sin(t) * L[i] * 1.06,
        ];
        out += `h=smin(h,sdCap(p,${v(j)},${v(e)},${(r * (1.04 - i * 0.12)).toFixed(3)},${(r * (0.92 - i * 0.14)).toFixed(3)}),${i ? 0.05 : 0.16}); `;
        j = e;
      }
      return out;
    })
    .join('\n  ')}
  h=smin(h,sdCap(p,vec3(0.7,0.8,0.25),vec3(1.7,1.6,0.75),0.5,0.4),0.3); h=smin(h,sdCap(p,vec3(1.7,1.6,0.75),vec3(2.7,1.9,1.3),0.38,0.26),0.06); // the thumb
  return h*hk; }
// and from far off, where fingers are too fine to build: the shape of them together
float mitt(vec3 q, vec3 W, vec3 a, vec3 b, vec3 pm, float hk){
  vec3 d=(q-W)/hk; vec3 p=vec3(dot(d,a),dot(d,b),dot(d,pm));
  float h=sdEll(p,vec3(1.6,0.0,0.0),vec3(1.9,1.25,0.8)); h=smin(h,sdEll(p,vec3(4.0,0.0,0.7),vec3(1.7,1.1,0.6)),0.5);
  return smin(h,sdCap(p,vec3(0.9,0.9,0.3),vec3(2.4,1.8,1.0),0.5,0.36),0.4)*hk; }
`;
