/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The screens keep one layout: the game's name stands still from the loading screen through the way in to the title;
// every other screen's name is in one place, its list under it, all of it inside the window, at any shape of window;
// nothing on any of them says "undefined". The gun wheel says so in words when you've none of a trap (it said
// "×undefined"), and the trap kit's panel never lies over the plate above it, however many people are on that.
import { openGame, check, testPage } from './lib/harness.mjs';

export const name = 'screens: one layout, the name standing still, nothing hanging off or saying undefined';
export async function run(b) {
  // the way in, as a player's browser has it (not a driven one, which goes straight to the menu)
  const p0 = await b.newPage({ viewport: { width: 1440, height: 810 } });
  await p0.addInitScript("Object.defineProperty(navigator, 'webdriver', { get: () => false });");
  await p0.goto('file://' + (await testPage()), { waitUntil: 'commit' });
  const at = sel =>
    p0.evaluate(
      `(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(); })()`
    );
  await p0.waitForSelector('#loading .mark');
  await p0.waitForFunction("document.querySelector('#ldFrame').style.zoom");
  await p0.evaluate('document.fonts.ready.then(() => 1)');
  await p0.waitForTimeout(300);
  const load = await at('#loading .mark');
  await p0.waitForSelector('#menu.gate', { timeout: 300000 });
  await p0.waitForTimeout(200);
  const gate = await at('#menu .mark'),
    asks = await p0.evaluate("document.querySelector('.gogo').textContent");
  await p0.mouse.click(700, 400);
  await p0.waitForTimeout(300);
  const title = await at('#menu .mark'),
    open = await p0.evaluate("!document.querySelector('#menu').classList.contains('gate')");
  await p0.close();
  check(
    load === gate && gate === title,
    `the name should stand still from loading to title: ${load} | ${gate} | ${title}`
  );
  check(/Click anywhere/.test(asks) && open, `one click should bring the menu in: "${asks}" ${open}`);

  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const bad = [];
  const look = async (id, sel = 'h2') => {
    const r = await ev(`(() => {
      fitOverlays();
      const o = $('${id}'), h = o.querySelector('${sel}').getBoundingClientRect(), out = [];
      const st = o.querySelector('.stage');
      for (const e of o.querySelectorAll('.rail *, .stage')) {
        const q = e.getBoundingClientRect();
        if (q.width && q.height && (q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.left < 0)) out.push((e.id || e.className || e.tagName) + ' ' + Math.round(q.right) + ',' + Math.round(q.bottom));
      }
      if (st && st.scrollWidth > st.clientWidth + 1) out.push('stage wider than itself');
      const t = o.innerText;
      return { shown: !o.hidden, at: [h.left, h.top].map(v => Math.round(v / frameK())).join(), out: out.slice(0, 3), und: /undefined|NaN|\\[object|\\{[a-z]+\\}/.test(t) };
    })()`);
    if (!r.shown || r.out.length || r.und) bad.push([id, r]);
    return r.at;
  };
  const places = new Set();
  await ev(
    `GS.meta.tutDone = true, GS.meta.stats = Object.assign(GS.meta.stats || {}, { hordes: 2, maxNight: 9 }), menuInit(), 1`
  );
  for (const [w, h] of [
    [1440, 810],
    [1024, 768],
    [2560, 1080],
    [1280, 640],
  ]) {
    await pg.setViewportSize({ width: w, height: h });
    await ev('resize(), 1');
    await look('menu', 'h1');
    const see = async (open, id, shut) => {
      await ev(open + ', 1');
      places.add(await look(id));
      if (shut) await ev(shut + ', 1');
    };
    await see(`$('survBtn').click()`, 'survSetup');
    await see(`$('kitBtn').click()`, 'survSetup');
    await see(`$('rulesBtn').click()`, 'survSetup');
    check(await ev(`$('kitDrawer').hidden && !$('rulesDrawer').hidden`), 'opening the rules should put the kit away');
    await ev(`$('rulesBtn').click(), 1`);
    check(await ev(`$('rulesDrawer').hidden && !$('setupMain').hidden`), 'the same line again should put the map back');
    await ev(`$('survBack').click(), 1`);
    await see(`$('hmBtn').click()`, 'survSetup', `$('survBack').click()`);
    await see(`$('chalBtn').click()`, 'chal');
    const kinds = await ev(`$('chalTabs').children.length`);
    for (let i = 0; i < kinds; i++) await see(`$('chalTabs').children[${i}].click()`, 'chal');
    check(
      (await ev(`[...$('chalList').children].filter(e => !e.hidden).length`)) === 1,
      'one kind of challenge at a time'
    );
    await ev(`$('chalBack').click(), 1`);
    await ev(`$('settingsBtn').click(), 1`);
    for (const t of ['audio', 'display', 'controls', 'access', 'game'])
      await see(`document.querySelector('[data-tab=${t}]').click()`, 'settings');
    await see(`$('practiceBtn').click()`, 'practice', `$('practiceBack').click(), $('settingsBack').click()`);
  }
  await pg.setViewportSize({ width: 1440, height: 810 });
  // in a run: the wheel, the kit's panel, the pause and the end
  const o = await ev(`(() => {
    const out = {};
    resize(); begin(false); GS.RUN.tut = null; GS.state = 'play'; document.body.dataset.st = 'play';
    const said = [], ft = ui.fillText.bind(ui);
    ui.fillText = (t, ...a) => (said.push(String(t)), ft(t, ...a));
    GS.RUN.traps = {}; WHEEL.open = true;
    for (let i = 0; i < WHEEL_SLOTS.length; i++) { WHEEL.sel = i; drawWheel(); }
    GS.RUN.traps = { mine: 2 }; WHEEL.sel = WHEEL_SLOTS.indexOf('mine'); drawWheel();
    WHEEL.open = false; ui.fillText = ft;
    out.wheel = said.filter(t => /undefined|NaN/.test(t)).length; out.none = said.includes('None left'); out.two = said.includes('×2');
    const P = GS.P; P.owned = ['pistol', 'shotgun', 'rifle', 'smg'];
    const over = () => { const a = $('gunPlate').getBoundingClientRect(), k = $('kitPanel').getBoundingClientRect(); return !(k.top >= a.bottom || k.left >= a.right || k.right <= a.left || k.bottom <= a.top) || k.bottom > innerHeight || k.right > innerWidth ? [a.right, a.bottom, k.left, k.top, k.bottom].map(Math.round).join() : ''; };
    $('kitPanel').style.transition = 'none';
    updateHud(); trapKitShow({ mine: 3, drum: 2, noise: 1, rig: 1 }); out.kit1 = over();
    $('squad').innerHTML = '<div class="sq"><span><b>Ruiz</b> Deputy</span><div class="thin"><i></i></div></div>'.repeat(4);
    tickTraps(1 / 60); out.kit2 = over();
    $('kitPanel').hidden = true; GS.kitT = 0;
    setPause(true); document.body.dataset.st = GS.state;
    out.hud = getComputedStyle($('hud')).visibility; out.guns = $('pGuns').querySelectorAll('canvas').length;
    return out;
  })()`);
  places.add(await look('pause'));
  await ev(`setPause(false), GS.nightLive = false, gameOver(), 1`);
  await pg.waitForTimeout(1500);
  places.add(await look('over'));
  await ev(`document.querySelector('#over [data-pg="2"]').click(), 1`);
  places.add(await look('over'));
  // boss practice: the boss you pick, on its own night of the road, and the report after it
  const pr = await ev(`(() => {
    const out = [];
    for (const o of PRACTICE_SET) {
      startPractice(o.bt);
      for (let i = 0; i < 1500 && !GS.boss; i++) { if (GS.state === 'cine') cineSkip(); GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); }
      out.push([o.bt, GS.boss && GS.boss.btype, GS.wave, BOSS_J[GS.wave]].join());
      if (o.bt === 'chief') { gameOver(); runLater(0.1); out.push($('overTitle').textContent, $('oWhy').textContent); }
      GS.boss = null; GS.enemies.length = 0; $('over').hidden = true; GS.state = 'menu'; menuInit();
    }
    return out;
  })()`);
  await pg.close();
  const met = pr.map(l => /^(\w+),(\w+),\d+,(\w+)$/.exec(l)).filter(Boolean);
  check(
    met.length === 5 && met.every(([, a, b2, c]) => a === b2 && b2 === c),
    `practice should bring the boss you picked, on its night of the road: ${pr.join(' | ')}`
  );
  check(/got you/.test(pr.join()) && /nothing earned/.test(pr.join()), `and say how it went: ${pr.join(' | ')}`);
  check(!bad.length, 'hanging off the window, not shown, or a missing word: ' + JSON.stringify(bad.slice(0, 4)));
  check(places.size === 1, `every screen's name should be in one place: ${[...places].join(' | ')}`);
  check(!o.wheel && o.none && o.two, `the wheel should say what you have, in words: ${JSON.stringify(o)}`);
  check(!o.kit1 && !o.kit2, `the trap kit's panel shouldn't lie over the plate: ${JSON.stringify(o)}`);
  check(o.hud === 'hidden' && o.guns === 4, `paused, the HUD should be away and your guns shown: ${JSON.stringify(o)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `the name at ${load} from loading to title; every screen's at ${[...places][0]}; four window shapes`;
}
