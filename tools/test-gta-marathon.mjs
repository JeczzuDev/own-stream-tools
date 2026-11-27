#!/usr/bin/env node
/*
 * test-gta-marathon.mjs — end-to-end check of gta_marathon.html's state machine,
 * with Playwright's fake clock (hours pass in seconds). Uses its own ?id=t1
 * state, so it never touches the real marathon (?id=main).
 *
 *   node tools/test-gta-marathon.mjs
 *
 * Screenshots of each phase go to the OS temp dir (path printed at the end).
 */
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(os.tmpdir(), 'gta-marathon-test') + path.sep;
const BASE = pathToFileURL(path.join(ROOT, 'gta_marathon.html')).href;
await (await import('node:fs/promises')).mkdir(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1800 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
const stage = () => p.$eval('[data-comp]', e => e.innerText.replace(/\s+/g, ' ').trim());
const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('gtam_state_t1')));
const adv = async (pg, ms) => { if (ms > 1000) await pg.clock.fastForward(ms - 1000); await pg.clock.runFor(Math.min(ms, 1000)); };
const sec = (n) => adv(p, n * 1000);

await p.clock.install({ time: new Date('2026-11-27T20:47:30') });
await p.goto(BASE + '?id=t1&stageh=60');
await p.evaluate(() => localStorage.removeItem('gtam_state_t1'));
await p.reload();
await sec(1);
// target 21:00 typed
await p.fill('[data-target-time]', '21:00'); await sec(1);
let t = await stage();
ok(/EMPIEZA EN\s*1?2:2[89]/.test(t) || /12:2\d/.test(t), 'idle countdown ~12:29 → ' + t.slice(0, 80));
await p.screenshot({ path: OUT + 't_idle.png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// start
await p.click('[data-main]'); await sec(1);
t = await stage();
ok(/59:5\d|60:00/.test(t) && (await st()).phase === 'session', 'session started → ' + t.slice(0, 60));
await p.screenshot({ path: OUT + 't_session.png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// refresh mid-session keeps the same second
await sec(600);
const before = await stage();
await p.reload(); await sec(0.5);
const after = await stage();
ok(before.match(/\d\d:\d\d/)?.[0] === after.match(/\d\d:\d\d/)?.[0], `reload keeps time: ${before.match(/\d\d:\d\d/)?.[0]} vs ${after.match(/\d\d:\d\d/)?.[0]}`);

// hour ends → banner then break
await sec(3000);
t = await stage();
let s = await st();
ok(s.phase === 'break' && /HORA COMPLETADA/.test(t) && (await p.$eval('[data-comp]', e => e.style.opacity)) !== '0', 'session end → break + banner → ' + t.slice(0, 60));
await p.screenshot({ path: OUT + 't_banner.png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });
await sec(5);
t = await stage();
ok(/PAUSA/.test(t) && /04:5\d/.test(t) && /Vice City/.test(t), 'break view → ' + t.slice(0, 90));
await p.screenshot({ path: OUT + 't_break.png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// break ends → ready, does NOT start by itself
await sec(300);
t = await stage(); s = await st();
ok(s.phase === 'ready' && s.idx === 1 && /PREPARADOS/.test(t), 'break end → ready idx1 → ' + t.slice(0, 80));
await sec(120);
s = await st();
ok(s.phase === 'ready', 'ready waits for operator after 2 min');
const delay = await p.$eval('[data-status]', e => e.innerText);
ok(/Retraso\s*\+0?2:0\d/.test(delay), 'panel shows delay → ' + delay.replace(/\s+/g, ' ').slice(0, 120));
await p.screenshot({ path: OUT + 't_ready.png', clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// start game 2, pause, adjust
await p.click('[data-main]'); await sec(10);
await p.click('[data-main]'); await sec(30);   // pause
s = await st(); t = await stage();
ok(s.phase === 'session' && !s.run.running && /PAUSADO/.test(t), 'emergency pause → ' + t.slice(0, 60));
await p.click('[data-main]'); await sec(1);     // resume
await p.click('[data-adj="300"]'); await sec(1);
t = await stage();
ok(/6[45]:\d\d/.test(t), '+5 min applied → ' + t.match(/\d\d:\d\d/)?.[0]);

// "OBS closed" scenario: display-only page opened later resolves without the panel
const d = await ctx.newPage();
await d.clock.install({ time: new Date(await p.evaluate(() => Date.now())) });
await p.click('[data-end-session]'); await sec(1);           // → break (idx1 done)
s = await st(); ok(s.phase === 'break', 'end session now → break');
await p.close();                                              // panel gone (OBS closed)
await d.clock.fastForward((8 * 60) * 1000);                   // 8 min later the break (5 min) is over
await d.goto(BASE + '?id=t1&panel=off'); await adv(d, 1000);
t = await d.$eval('[data-comp]', e => e.innerText.replace(/\s+/g, ' '));
ok(/PREPARADOS/.test(t) && /San Andreas/.test(t), 'display alone after 8 min → ready SA → ' + t.slice(0, 80));
const stored = await d.evaluate(() => JSON.parse(localStorage.getItem('gtam_state_t1')).phase);
ok(stored === 'break', 'display did not write the state (still "' + stored + '" in storage)');
await d.screenshot({ path: OUT + 't_display_ready.png' });

// finish: jump to last game via a fresh panel
const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push('p2: ' + e.message));
await p2.clock.install({ time: new Date(await d.evaluate(() => Date.now())) });
await p2.goto(BASE + '?id=t1&control=1'); await p2.clock.fastForward(500);
s = await p2.evaluate(() => JSON.parse(localStorage.getItem('gtam_state_t1')));
ok(s.phase === 'ready' && s.idx === 2, 'panel persisted the resolved state (ready idx2)');
// remove pending games so SA is last, then play it out
for (let k = 0; k < 3; k++) { await p2.click('[data-lu-del="3"]'); await p2.clock.fastForward(300); }
s = await p2.evaluate(() => JSON.parse(localStorage.getItem('gtam_state_t1')));
ok(s.lineup.length === 3, 'removed pending games → ' + s.lineup.join(','));
await p2.click('[data-main]'); await adv(p2, 3600 * 1000 + 1000);
s = await p2.evaluate(() => JSON.parse(localStorage.getItem('gtam_state_t1')));
ok(s.phase === 'finished', 'last game ends → finished (no break)');
await adv(p2, 5000);
t = await p2.$eval('[data-comp]', e => e.innerText.replace(/\s+/g, ' '));
ok(/COMPLETADA/.test(t), 'finished screen → ' + t.slice(0, 60));
await p2.screenshot({ path: OUT + 't_control.png', fullPage: true });

console.log('errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
console.log('screenshots:', OUT);
