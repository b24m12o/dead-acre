/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { readFileSync } from 'node:fs';
import { browser, testPage } from './lib/harness.mjs';
const VAR = {
  asis: '',
  constnoise: `s = s.replace(/float vn\\(vec2 p\\)\\{.*?\\n/, 'float vn(vec2 p){ return 0.5; }\\n').replace(/float fb\\(vec2 p\\)\\{.*?\\n/, 'float fb(vec2 p){ return 0.5; }\\n')`,
  nosin: `s = s.replace(/float h1\\(float n\\)\\{.*?\\n/, 'float h1(float n){ return fract(n*0.7531+0.13); }\\n').replace(/float h2\\(vec2 p\\)\\{.*?\\n/, 'float h2(vec2 p){ return fract(dot(p,vec2(0.7531,0.5691))); }\\n')`,
  flat: `s = s.replace(/void main\\(\\)\\{[^]*$/, 'void main(){ o0=vec4(Mt.x*0.03,0.4,0.4,1.0); o1=vec4(0.5,0.5,0.1,1.0); }')`,
};
const code = readFileSync('tests/zz-mas.js', 'utf8');
for (const k of process.argv.slice(2)) {
  const b = await browser(),
    pg = await b.newPage({ viewport: { width: 1132, height: 692 } });
  await pg.addInitScript(`window.requestAnimationFrame = () => 0; window.__now = performance.now.bind(performance);
    { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; P.shaderSource = function (o, s) { if (s.includes('brickCol')) { ${VAR[k]}; } return f.call(this, o, s); }; }`);
  await pg.goto('file://' + (await testPage()));
  await pg.waitForSelector('#menu:not([hidden])', { timeout: 600000 });
  await pg.evaluate(c => globalThis.__eval(c), readFileSync('tests/lib/hooks.js', 'utf8') + ';1');
  const t = Date.now();
  const r = await Promise.race([
    pg.evaluate(c => globalThis.__eval(c), code).catch(e => String(e)),
    new Promise(r => setTimeout(() => r('over 100 s'), 100000)),
  ]);
  console.log('VAR', k, Date.now() - t, r);
  await b.close();
}
