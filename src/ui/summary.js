/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run summary, on both end screens: the road you took on the map (the van where you finished), what you
// carried and what you'd learned, who was with you and who was lost on the way, and the run's numbers; with a
// button that copies it all as plain text. Nothing leaves the page.
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { GUNS, HEROES } from '../game/arsenal.js';
import { AB } from '../game/abilities.js';
import { KITS } from '../game/kits.js';
import { EVOS, UP } from '../game/upgrades.js';
import { LV } from '../game/state.js';
import { FINAL_NIGHT } from '../game/districts.js';
import { STOPS } from '../game/route.js';
import { stopNow } from '../game/journey.js';
import { drawCounty } from './countymap.js';
import { stat } from '../game/challenges.js';
import { personOf } from '../actors/people.js';

const afterOf = nm =>
  nm === 'Dr. Hale'
    ? 'Writing it all down. Her brother is on the first page.'
    : personOf({ nm })?.after || 'Made it across the river.';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = s => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;
export function summaryData(won) {
  const R = GS.RUN || {},
    m = R.metrics || {},
    stop = R.journey ? Math.min(STOPS.length - 1, stopNow()) : -1,
    kits = R.kits || [],
    ups = UP.concat(EVOS)
      .filter(u => (LV[u.id] || 0) > 0)
      .map(u => ({ name: typeof u.name === 'function' ? u.name() : u.name, lv: LV[u.id] }));
  let ab = '';
  try {
    ab = R.hero ? AB().name : '';
  } catch (e) {
    ab = '';
  }
  return {
    won: !!won,
    night: GS.wave,
    of: FINAL_NIGHT,
    stop,
    at: stop >= 0 ? STOPS[stop].name : '',
    road: stop >= 0 ? STOPS.slice(0, stop + 1).map(s => s.name) : [],
    hero: HEROES[R.hero] ? HEROES[R.hero].name : '',
    ability: ab || '',
    guns: (GS.P ? GS.P.owned : []).map(g => ({
      name: GUNS[g] ? GUNS[g].name : g,
      kits: kits.filter(k => KITS[k] && KITS[k].gun === g).map(k => KITS[k].name),
    })),
    ups,
    with: (won ? R.aboard || [] : GS.buddies).filter(b => b.nm && !(b.hp <= 0)).map(b => b.nm),
    left: won ? GS.buddies.filter(b => b.nm).map(b => b.nm) : [],
    lost: (R.lost || []).slice(),
    turned: (R.turned || []).map(q => q.nm), // of those, who is still walking (actors/turned.js)
    score: GS.score,
    kills: GS.kills,
    chain: Math.round(m.peakCombo || 0),
    dealt: Math.round(m.damageDealt || 0),
    taken: Math.round(m.damageTaken || 0),
    jobs: `${m.objectives || 0} of ${(m.objectives || 0) + (m.objectivesFailed || 0)}`,
    time: clock(m.elapsed),
    scrap: GS.runSeeds,
  };
}
export function summaryText(D) {
  const L = [
    `The First Dead · ${D.won ? 'made it out' : `eaten on night ${D.night} of ${D.of}`}${D.at ? ` at ${D.at}` : ''}`,
    `${D.hero}${D.ability ? ` · ${D.ability}` : ''}`,
    `Nights ${D.won ? D.of : D.night} · kills ${D.kills} · score ${D.score} · most kills in a row ${D.chain} · time ${D.time}`,
    `Damage dealt ${D.dealt} · taken ${D.taken} · jobs done ${D.jobs} · scrap ${D.scrap} earned`,
  ];
  if (D.road.length > 1) L.push('The road: ' + D.road.join(' → '));
  if (D.guns.length)
    L.push('Guns: ' + D.guns.map(g => g.name + (g.kits.length ? ` (${g.kits.join(', ')})` : '')).join(' · '));
  if (D.ups.length) L.push('Gear: ' + D.ups.map(u => `${u.name} ${u.lv}`).join(' · '));
  if (D.with.length) L.push('With you: ' + D.with.join(', '));
  if (D.lost.length)
    L.push('Lost: ' + D.lost.map(n => n + (D.turned.includes(n) ? ' (still out there)' : '')).join(', '));
  return L.join('\n');
}
// fill one end screen's summary box (id) and its copy button
// the end screen in two pages, so each is read at full size: the run (the score, the radio, the road, your build and
// your people) and the numbers (how you fought, the challenges). It opens on the run
export function sumPage(pn, n) {
  pn.dataset.pg = String(n);
  for (const b of pn.querySelectorAll('.sumtabs [data-pg]')) {
    const on = b.dataset.pg === String(n);
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  }
  dispatchEvent(new Event('resize')); // (fitted again to what's on it: core/main.js)
}
export function renderSummary(id, won) {
  const el = $(id);
  if (!el || !GS.RUN) return;
  {
    const pn = el.closest('.panel');
    if (pn) {
      // (a practice ends on one page: practice.js; a run's has both)
      pn.querySelector('.sumtabs').hidden = false;
      el.hidden = false;
      for (const r of pn.querySelectorAll('.runreport')) r.hidden = false;
      sumPage(pn, 1);
      for (const b of pn.querySelectorAll('.sumtabs [data-pg]')) {
        b.onclick = () => sumPage(pn, +b.dataset.pg);
        b.onkeydown = e => {
          // the arrows go from one page to the other, as tabs do
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          const n = b.dataset.pg === '1' ? 2 : 1;
          sumPage(pn, n);
          pn.querySelector(`.sumtabs [data-pg="${n}"]`).focus();
        };
      }
    }
  }
  const D = summaryData(won);
  GS.RUN.sumText = summaryText(D);
  const list = (h, items, empty) =>
    `<div class="scol2"><span class="sh">${h}</span>${items.length ? items.map(t => `<div>${t}</div>`).join('') : `<div class="none">${empty}</div>`}</div>`;
  el.classList.toggle('nomap', !GS.RUN.journey);
  el.innerHTML =
    (GS.RUN.journey ? '<div class="road sumroad"></div>' : '') +
    `<div class="sumcols">${list(
      'What you carried',
      [`<b>${esc(D.hero)}</b>${D.ability ? `, ${esc(D.ability)}` : ''}`]
        .concat([
          D.guns.map(g => esc(g.name) + (g.kits.length ? ` <i>(${esc(g.kits.join(', '))})</i>` : '')).join(', '),
        ])
        .concat(D.ups.length ? [`<i>${D.ups.map(u => `${esc(u.name)} ${u.lv}`).join(', ')}</i>`] : []),
      ''
    )}${list(
      won ? 'What became of them' : 'Who was with you',
      D.with
        .map(n => (won ? `<b>${esc(n)}</b> ${esc(afterOf(n))}` : esc(n)))
        .concat(
          D.left.map(n => `<s>${esc(n)}</s> <i>left behind</i>`),
          D.lost.map(n => `<s>${esc(n)}</s> <i>${D.turned.includes(n) ? 'still out there' : 'at rest'}</i>`)
        ),
      'Nobody joined you'
    )}<div class="sumfoot"><button class="opt" type="button" data-copy>Copy summary</button><span class="copied" hidden>Copied</span></div></div>`;
  if (GS.RUN.journey)
    drawCounty(el.querySelector('.sumroad'), {
      best: stat('maxNight') || 0,
      evacs: stat('evacs') || 0,
      run: { at: won ? STOPS.length - 1 : D.stop, night: D.night, won },
    }); // the same county map as before the run, this run's road on it
  const btn = el.querySelector('[data-copy]'),
    ok = el.querySelector('.copied');
  btn.onclick = () => {
    copyText(GS.RUN.sumText).then(r => {
      ok.hidden = !r;
      ok.textContent = r ? 'Copied' : 'Could not copy';
      ok.hidden = false;
    });
  };
}
async function copyText(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const r = document.execCommand('copy');
      ta.remove();
      return r;
    } catch (e2) {
      return false;
    }
  }
}
