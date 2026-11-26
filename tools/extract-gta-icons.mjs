#!/usr/bin/env node
/*
 * extract-gta-icons.mjs — cut each game's distinguishing mark ("III", "Vice City",
 * the "VI" emblem…) out of its official logo, leaving the "grand theft auto"
 * wordmark behind. The marathon overlay draws that wordmark itself in Pricedown.
 *
 *   node tools/extract-gta-icons.mjs            (all games)
 *   node tools/extract-gta-icons.mjs vc gta6    (some)
 *
 * Input:  references/gta/logos/   (downloaded logos, see references/gta/SOURCES.md)
 * Output: references/gta/icons/<id>.png   transparent, trimmed to the mark
 *
 * Recipes, one per game. The logos are built very differently, so each one says how
 * to separate the mark from the wordmark:
 *   svg     render the SVG; `hide`/`keep` are leaf-shape indices (document order of
 *           path/polygon/rect/circle/ellipse/polyline/use/image outside <defs>),
 *           `keepFrom: [left, top]` keeps only the shapes whose left and top edges
 *           are at or past those fractions of the logo (the mark sits below/right
 *           of the wordmark)
 *           `dropPaths` removes the Nth <path> tags (source order, 0-based) from the
 *           file before rendering — the only way to reach shapes that live in <defs>
 *           and are drawn through <use>
 *   raster  a PNG/JPG/WebP source
 *   fallback  recipe to use while the main source file is missing
 *   crop    [x0, y0, x1, y1] as fractions of the rendered logo
 *   key     keep only pixels of one colour family ('pink' | 'red'); `keyAbove`
 *           limits the keying to the rows above that fraction, where the mark
 *           overlaps the wordmark (everything below it is kept as is)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'references/gta/logos');
const OUT = path.join(ROOT, 'references/gta/icons');
const RENDER_W = 1600;                       // SVGs are rasterised at this width

const RECIPES = {
    gta3: { svg: 'gta3__Grand Theft Auto III logo.svg', keep: [26, 27, 41, 46, 47] },
    vc: { svg: 'vc__Grand Theft Auto Vice City logo.svg', hide: [1, 2, 3] },
    sa: { svg: 'sa__Grand Theft Auto San Andreas logo.svg', keepFrom: [0, 0.62] },
    gta4: { svg: 'gta4__GTA IV logo.svg', keepFrom: [0.565, 0.6] },
    // Fandom's emblem (already without the wordmark) sits behind a Cloudflare check and is
    // saved by hand (see SOURCES.md). Without it: a crop of gta.wiki's PNG, which still
    // carries a sliver of the "o" of "auto".
    gta5: {
        raster: 'gta5__Grand_Theft_Auto_V_Emblem.webp',
        fallback: { raster: 'gta5__GTA V Logo Transparent.png', crop: [0.56, 0.47, 1, 1], provisional: true },
    },
    gta6: { svg: 'gta6__Grand Theft Auto VI logo (with gradient).svg', hide: [5, 6, 7, 8] },
    lcs: { svg: 'lcs__Grand Theft Auto Liberty City Stories logo.svg', keep: [44, 45] },
    // Paths: 0 wordmark outline, 1 wordmark fill, 2 script shadow, 3 script pink, 4 script fill.
    vcs: { svg: 'vcs__GTA Vice City Stories Logo.svg', dropPaths: [0, 1] },
    ctw: { svg: 'ctw__Grand Theft Auto Chinatown Wars logo.svg', keepFrom: [0, 0.62] },
    tlad: { raster: 'tlad__Grand Theft Auto The Lost and Damned Logo.png', key: 'red' },
    tbogt: { raster: 'tbogt__Grand Theft Auto The Ballad of Gay Tony logo.png', crop: [0, 0.705, 1, 1] },
    advance: { svg: 'advance__Grand Theft Auto Advance logo.svg', keep: [3, 4, 5, 6, 7, 8, 9, 10] },
    gta2: { svg: 'gta2__Grand Theft Auto 2 logo.svg' },               // the logo is the mark
    gta1: { raster: 'gta1__Grand Theft Auto (1997) logo (SGDB 88763).png' },
    london69: { raster: 'london69__Grand Theft Auto London Logo.png' },
};

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(RECIPES);
await fs.mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: RENDER_W + 40, height: 1200 } });

for (const id of ids) {
    let r = RECIPES[id];
    if (!r) { console.error(`unknown id: ${id}`); continue; }
    const exists = async (f) => fs.access(path.join(SRC, f)).then(() => true, () => false);
    if (r.fallback && !(await exists(r.svg || r.raster))) r = r.fallback;
    let pngDataUrl;
    if (r.svg) {
        let svg = (await fs.readFile(path.join(SRC, r.svg), 'utf8')).replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '');
        if (r.dropPaths) {
            let n = -1;
            svg = svg.replace(/<path\b[^>]*?(?:\/>|>[\s\S]*?<\/path>)/g, (m) => (r.dropPaths.includes(++n) ? '' : m));
        }
        await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
        await page.evaluate(({ r, W }) => {
            const s = document.querySelector('svg');
            // Without a viewBox, changing the width crops the drawing instead of scaling it.
            if (!s.getAttribute('viewBox')) {
                s.setAttribute('viewBox', `0 0 ${parseFloat(s.getAttribute('width'))} ${parseFloat(s.getAttribute('height'))}`);
            }
            s.setAttribute('width', W); s.removeAttribute('height'); s.style.display = 'block';
            const R = s.getBoundingClientRect();
            const leaves = [...s.querySelectorAll('path,polygon,rect,circle,ellipse,polyline,use,image')]
                .filter((e) => !e.closest('defs,clipPath,mask,symbol'));
            // Measure everything first: hiding a shape must not shift the others' boxes.
            const boxes = leaves.map((e) => e.getBoundingClientRect());
            leaves.forEach((e, i) => {
                let show = true;
                if (r.keep) show = r.keep.includes(i);
                else if (r.hide) show = !r.hide.includes(i);
                else if (r.keepFrom) {
                    show = (boxes[i].left - R.left) / R.width >= r.keepFrom[0]
                        && (boxes[i].top - R.top) / R.height >= r.keepFrom[1];
                }
                if (!show) e.style.display = 'none';
            });
        }, { r, W: RENDER_W });
        const buf = await (await page.$('svg')).screenshot({ omitBackground: true });
        pngDataUrl = 'data:image/png;base64,' + buf.toString('base64');
    } else {
        const ext = { '.png': 'png', '.webp': 'webp' }[path.extname(r.raster).toLowerCase()] || 'jpeg';
        pngDataUrl = `data:image/${ext};base64,` + (await fs.readFile(path.join(SRC, r.raster))).toString('base64');
        await page.setContent('<body></body>');
    }

    // Crop, colour-key and trim on a canvas, then hand back a PNG.
    const out = await page.evaluate(async ({ url, r }) => {
        const img = new Image(); img.src = url; await img.decode();
        const W = img.naturalWidth, H = img.naturalHeight;
        const [x0, y0, x1, y1] = (r.crop || [0, 0, 1, 1]).map((v, i) => Math.round(v * (i % 2 ? H : W)));
        const c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
        const g = c.getContext('2d'); g.drawImage(img, -x0, -y0);
        const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        const KEY = {
            pink: (R, G, B) => R > 170 && B > 90 && G < R - 60,
            red: (R, G, B) => R > 110 && G < R * 0.55 && B < R * 0.55,
        };
        if (r.key) {
            const limit = r.keyAbove != null ? Math.round(r.keyAbove * H) - y0 : c.height;
            for (let y = 0; y < Math.min(limit, c.height); y++) for (let x = 0; x < c.width; x++) {
                const k = (y * c.width + x) * 4;
                if (!KEY[r.key](p[k], p[k + 1], p[k + 2])) p[k + 3] = 0;
            }
            g.putImageData(d, 0, 0);
        }
        let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
            if (p[(y * c.width + x) * 4 + 3] > 8) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
        }
        if (maxX < 0) return null;
        const t = document.createElement('canvas'); t.width = maxX - minX + 1; t.height = maxY - minY + 1;
        t.getContext('2d').drawImage(c, -minX, -minY);
        return { url: t.toDataURL('image/png'), w: t.width, h: t.height };
    }, { url: pngDataUrl, r });

    if (!out) { console.error(`${id}: nothing left after cutting`); continue; }
    await fs.writeFile(path.join(OUT, `${id}.png`), Buffer.from(out.url.split(',')[1], 'base64'));
    console.log(`${id}.png  ${out.w}x${out.h}${r.provisional ? '  (provisional)' : ''}`);
}
await browser.close();
