#!/usr/bin/env node
/*
 * test-gta-marathon-sound.mjs — checks gta_marathon.html's sound cues: which file
 * plays when, no replays after a reload, silence while paused/muted, and that
 * «Probar» in the bare panel plays on the display (never on the panel).
 *
 *   node tools/test-gta-marathon-sound.mjs
 *
 * Needs the audio files in references/gta/sounds/ (see references/gta/SOURCES.md).
 * Timing runs in one page with Playwright's fake clock; note that page.clock
 * belongs to the whole browser context, so the split-view checks use another one.
 */
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = pathToFileURL(path.join(ROOT, 'gta_marathon.html')).href;
// OBS lets pages play audio without a click: emulate that.
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1600, height: 1400 } });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const errs = [];
const LOG = () => { window.__snd = []; const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__snd.push(decodeURI(this.src.split('/').pop())); return P.call(this); }; };
const log = (pg) => pg.evaluate(() => window.__snd.slice());
const clear = (pg) => pg.evaluate(() => { window.__snd.length = 0; });
const ff = (pg, ms) => pg.clock.fastForward(ms);                 // jump (no sounds expected)
const run = (pg, ms) => pg.clock.runFor(ms);                     // walk every timer in order
const C3 = ['tick-gta4-menu.mp3', 'tick-gta4-menu.mp3', 'tick-gta4-menu.mp3', 'ready-gta5-switch.mp3'];

// ---- timing: inline view (one document, one clock) --------------------------
const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
const T0 = new Date('2026-11-27T20:59:50');
await p.clock.install({ time: T0 }); await p.addInitScript(LOG);
await p.goto(BASE + '?id=s1'); await p.evaluate(() => localStorage.removeItem('gtam_state_s1')); await p.reload();
await p.clock.pauseAt(new Date(T0.getTime() + 1000));             // from here on, time moves only when told
await p.fill('[data-target-time]', '21:00'); await run(p, 300);
await clear(p);
await run(p, 10000);                                              // through 21:00
let L = await log(p);
ok(JSON.stringify(L) === JSON.stringify(C3), 'start hour: 3-2-1 + switch → ' + L.join(','));

await clear(p); await p.click('[data-main]'); await run(p, 1000);
L = await log(p); ok(L.join() === 'ready-cj-here-we-go.mp3', 'start game → CJ → ' + L.join(','));

await ff(p, 3600 * 1000 - 15000); await clear(p); await run(p, 16000);
L = await log(p);
const clicks = L.filter((f) => f === 'tick-gta4-menu.mp3').length;
ok(clicks === 9 && L[9] === 'tick-vc-hidden-package.wav' && L[10] === 'done-gta3.mp3' && L.length === 11, `end of hour: ${clicks} clicks + package + III jingle → …${L.slice(-2).join(',')}`);

await run(p, 3000); await clear(p);
await p.reload(); await run(p, 2000);
L = await log(p); ok(L.length === 0, 'reload mid-break replays nothing → ' + L.join(','));

await ff(p, 300 * 1000 - 10000); await clear(p); await run(p, 8000);
L = await log(p); ok(JSON.stringify(L) === JSON.stringify(C3), 'break end: 3-2-1 + switch, once → ' + L.join(','));

await p.click('[data-main]'); await run(p, 500);                  // VC starts
await ff(p, 3600 * 1000 - 9000); await p.click('[data-main]'); await run(p, 300);   // pause, ~8 s left
await clear(p); await run(p, 12000);
L = await log(p); ok(L.length === 0, 'paused: the countdown is silent → ' + L.join(','));
await p.click('[data-main]'); await run(p, 300); await clear(p); await run(p, 10000);
L = await log(p); ok(L.at(-1) === 'done-vc.mp3' && L.includes('tick-vc-hidden-package.wav'), 'resumed: VC hour ends with the VC jingle → ' + L.at(-1));

await p.click('[data-seg="sound.enabled"] [data-val="false"]'); await run(p, 300);
await ff(p, 300 * 1000 - 5000); await clear(p); await run(p, 8000);
L = await log(p); ok(L.length === 0, 'muted: silence → ' + L.join(','));
await p.click('[data-seg="sound.enabled"] [data-val="true"]'); await run(p, 300);

// last game → its jingle, then the GTA IV theme 7 s later
await p.evaluate(() => { state.lineup = state.lineup.slice(0, state.idx + 1); saveState(); });
await p.click('[data-main]'); await run(p, 500);
await ff(p, 3600 * 1000 - 3000); await clear(p); await run(p, 12000);
L = await log(p); ok(L.at(-2) === 'done-sa.mp3' && L.at(-1) === 'fin-gta4-theme.mp3', 'marathon done: jingle then IV theme → ' + L.slice(-2).join(','));
const hint = await p.$eval('[data-snd-hint]', (e) => e.textContent);
ok(/✓ Los \d+ audios están en su sitio/.test(hint), 'panel: ' + hint.slice(0, 42));

// ---- split: bare panel (dock) + display (OBS) -------------------------------
const ctx2 = await b.newContext();                                // real clock: page.clock belongs to the context
const disp = await ctx2.newPage(), pan = await ctx2.newPage();
for (const pg of [disp, pan]) { pg.on('pageerror', (e) => errs.push(e.message)); await pg.addInitScript(LOG); }
await pan.goto(BASE + '?id=s2&control=1'); await disp.goto(BASE + '?id=s2&panel=off');
await pan.waitForTimeout(800);
await pan.click('[data-snd-game="sa"]'); await pan.click('[data-snd-test="done"]'); await disp.waitForTimeout(1200);
ok((await log(disp)).join() === 'done-sa.mp3' && (await log(pan)).length === 0, '«Probar» in the dock plays on the display only → ' + (await log(disp)).join(','));
await clear(disp);
await pan.click('[data-snd-game="gta6"]'); await pan.click('[data-snd-test="done"]'); await disp.waitForTimeout(1200);
ok((await log(disp)).join() === 'done-sa.mp3', 'VI falls back to the SA jingle → ' + (await log(disp)).join(','));
for (const [g, f] of [['lcs', 'done-lcs.mp3'], ['vcs', 'done-vcs.mp3']]) {
    await clear(disp);
    await pan.click(`[data-snd-game="${g}"]`); await pan.click('[data-snd-test="done"]'); await disp.waitForTimeout(1200);
    ok((await log(disp)).join() === f, `${g.toUpperCase()} plays its own jingle → ` + (await log(disp)).join(','));
}
await clear(disp);
await pan.click('[data-main]'); await disp.waitForTimeout(1500);
{ const D = await log(disp), P = await log(pan); ok(D.join() === 'ready-cj-here-we-go.mp3' && P.length === 0, 'start from the dock: CJ on the display, dock silent → disp=' + D.join(',') + ' dock=' + P.join(',')); }
await pan.waitForTimeout(500);
ok(/el display reproduce/.test(await pan.$eval('[data-snd-status]', (e) => e.textContent)), 'dock shows the display can play');

console.log('errors:', errs.length ? errs.join(' | ') : 'none');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
