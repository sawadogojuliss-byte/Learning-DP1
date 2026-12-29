/* Test du graphique assemblé, avec un journal plein et un écran tactile. */
const assert = require('assert');
const path = require('path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || 'playwright', process.env.STUDY_TEST_MODULES ? 'playwright' : ''));

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    try {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        const page = await context.newPage();
        await page.goto((process.env.STUDY_SITE || 'http://127.0.0.1:8508/') + 'conditions.html');
        await page.setContent('<main class="focus-page"><div id="statsPeriodes"></div><p id="statsVide"></p><div id="statsCartes"></div><div id="statsSemaine"></div></main>');
        await page.addStyleTag({ path: 'site/css/pages/focus-parametres.css' });
        await page.addScriptTag({ path: 'site/js/pages/statistiques.js' });
        await page.evaluate(() => {
            const entries = [];
            for (let i = 0; i < 6000; i++) {
                const d = new Date(); d.setDate(d.getDate() - (i % 70));
                entries.push({ k: 'focus', d: statsCleJour(d), m: 25, u: String(i) });
            }
            localStorage.setItem(STATS_CLE, JSON.stringify(entries));
            window.lecturesStats = 0;
            window.syncStatsLire = function () { window.lecturesStats++; return JSON.parse(localStorage.getItem(STATS_CLE)); };
            statsPeindre();
        });
        const previous = page.getByRole('button', { name: '← Semaine précédente' });
        const next = page.getByRole('button', { name: 'Semaine suivante →' });
        assert.equal(await previous.evaluate(el => getComputedStyle(el).touchAction), 'manipulation');
        const before = await page.locator('.stats-semaine-sous').innerText();
        await previous.tap();
        const after = await page.locator('.stats-semaine-sous').innerText();
        assert.notEqual(after, before, 'le toucher doit changer la semaine');
        await next.tap();
        assert.equal(await page.locator('.stats-semaine-sous').innerText(), before, 'retour à la semaine initiale');
        const perf = await page.evaluate(() => {
            const t = performance.now();
            for (let i = 0; i < 30; i++) { statsChangerSemaine(-1); statsChangerSemaine(1); }
            return { elapsed: performance.now() - t, reads: window.lecturesStats };
        });
        assert.equal(perf.reads, 1, 'la navigation ne doit pas relire 6000 événements à chaque clic');
        assert.ok(perf.elapsed < 1500, 'navigation trop lente : ' + perf.elapsed + ' ms pour 60 changements');
        console.log('Navigation tactile : OK ; 60 changements en ' + Math.round(perf.elapsed) + ' ms, une seule lecture du journal.');
        await context.close();
    } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
