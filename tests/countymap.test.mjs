/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The setup screen's county map: drawn from the stops (a stop added redraws it), the pin on your furthest night, the
// bosses named once you've got that far, and no writing on it over other writing.
import { openGame, check } from './lib/harness.mjs';

export const name = 'county map: the road from the stops, your furthest night pinned, nothing written over anything';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await pg.setViewportSize({ width: 1280, height: 720 });
  const o = await ev(`(() => {
    document.head.insertAdjacentHTML('beforeend', '<style>.cm-pin { animation: none !important }</style>'); // (measured where it lands)
    GS.meta.tutDone = true; GS.meta.stats = GS.meta.stats || {}; GS.meta.stats.maxNight = 9; GS.meta.stats.evacs = 0;
    $('survBtn').click();
    const svg = $('countyMap').querySelector('svg');
    const texts = sel => [...svg.querySelectorAll(sel)].map(t => t.textContent);
    // every piece of writing on the map, as boxes on the screen; how many pairs cross by more than a sliver
    const clash = () => {
      const R = [...svg.querySelectorAll('.cm-name, .cm-nights, .cm-boss text, .cm-tag rect, .cm-area, .cm-circle')].map(t => t.getBoundingClientRect());
      let n = 0, worst = '';
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
        const a = R[i], c = R[j], w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
        if (w > 3 && h > 3) n++;
      }
      return n;
    };
    const pin = svg.querySelector('.cm-pin').getAttribute('transform');
    const r = {
      shown: !$('countyMap').hidden, dots: svg.querySelectorAll('.cm-dot').length, stops: STOPS.length,
      names: texts('.cm-name').join(','), tag: texts('.cm-pin .cm-tag text')[0], rec: texts('.cm-note text')[0], bosses: texts('.cm-boss text'),
      clash: clash(), pinAt: pin,
    };
    // the pin is where this run starts
    r.want = STOPS[0].short;
    // a stop added to the road is on the map when it's drawn again
    STOPS.splice(3, 0, { id: 'diner', name: 'The diner', area: 'Route 9', short: 'Diner', map: 'highway', to: 7, desc: '' });
    renderDistricts();
    const svg2 = $('countyMap').querySelector('svg');
    r.dots2 = svg2.querySelectorAll('.cm-dot').length;
    r.diner = [...svg2.querySelectorAll('.cm-name')].some(t => t.textContent === 'Diner');
    STOPS.splice(3, 1);
    // made it out: the pin at the hospital, every boss named
    GS.meta.stats.evacs = 2; renderDistricts();
    const svg3 = $('countyMap').querySelector('svg');
    r.out = svg3.querySelector('.cm-note text').textContent;
    r.named = [...svg3.querySelectorAll('.cm-boss text')].every(t => !t.textContent.startsWith('?'));
    // Horde Mode has no map
    setSetup('hm'); renderDistricts(); r.hm = $('countyMap').hidden; setSetup('camp');
    return r;
  })()`);
  // where the pin is drawn against where the bridge is
  const at = await ev(
    `(() => { const s = [...document.querySelectorAll('#countyMap .cm-dot')][0]; return [+s.getAttribute('cx'), +s.getAttribute('cy')]; })()`
  );
  await pg.close();
  const pinXY = o.pinAt
    .match(/translate\(([-\d.]+) ([-\d.]+)\)/)
    .slice(1)
    .map(Number);
  check(o.shown && o.dots === o.stops, `a dot for every stop (${o.dots} of ${o.stops})`);
  check(Math.hypot(pinXY[0] - at[0], pinXY[1] - at[1]) < 1, `the pin at ${o.want} (${pinXY} against ${at})`);
  check(
    o.tag === 'You start here · night 1' && o.rec === 'Your best: night 10',
    `the pin's tag and your record: ${o.tag} / ${o.rec}`
  );
  check(
    o.bosses.some(t => t.startsWith('Fire Chief')) && o.bosses.some(t => t.startsWith('?')),
    `bosses met named, the rest not: ${o.bosses}`
  );
  check(o.clash === 0, `${o.clash} bits of writing over each other`);
  check(o.dots2 === o.stops + 1 && o.diner, 'a stop added to the road is drawn on the map');
  check(o.out === 'Your best: made it out ×2' && o.named, `made it out: ${o.out}, every boss named ${o.named}`);
  check(o.hm, 'no map in Horde Mode');
  check(!errs.length, errs.join('; '));
  return `${o.dots} stops; pin at ${o.want}; ${o.bosses.length} bosses; nothing written over anything`;
}
