/* Contrôle des traductions internes sans activer la langue dans les paramètres publics. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
    const browser = await chromium.launch({headless: true});
    try {
        for (const width of [320, 1280]) {
            const context = await browser.newContext({viewport: {width, height: 850}, serviceWorkers: 'block'});
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
            await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
            await page.goto(base, {waitUntil: 'domcontentloaded'});
            await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
            const result = await page.evaluate(() => {
                focusMajReglage('compteur', 'coeurs');
                focusMajReglage('citationCategorie', 'inspiration');
                focusMajReglage('style', 'jauge');
                focusChoisirCategorieFonds('nature');
                focusEtat.fond = 7; focusEtat.restant = 713;
                focusEtat.mode = 'focus'; focusEtat.running = false;
                document.querySelector('#focusFiltreSon').value = 'nature';
                document.querySelector('#focusNouvelle').value = 'Ma tâche personnelle';
                focusPeindreParametres();
                const before = JSON.stringify({prefs: focusLireReglages(), fond: focusEtat.fond, restant: focusEtat.restant,
                    task: document.querySelector('#focusNouvelle').value, filter: document.querySelector('#focusFiltreSon').value});
                const gallery = document.getElementById('focusThemesCorps').firstElementChild;
                const date = new Date(2028, 2, 4);
                const quote = focusCitationDuJour(date);
                StudyplanI18n.choisir('en'); focusPeindreSons();
                const en = {
                    theme: document.querySelector('#focusThemesCorps [data-index="7"] .focus-tuile-nom').textContent,
                    category: document.querySelector('#focusFiltresFonds [data-cat="paysages"]').textContent,
                    style: document.querySelector('#focusChoixStyle [data-style="jauge"] .focus-tuile-nom').textContent,
                    counter: document.querySelector('#focusCompteurNom').textContent,
                    sound: document.querySelector('#focusSonsGrille .focus-son-nom').textContent,
                    quoteChanged: focusCitationDuJour(date) !== quote,
                    voiceNotice: document.querySelector('[data-i18n="focus.voiceLanguageNote"]').textContent,
                    sameGallery: gallery === document.getElementById('focusThemesCorps').firstElementChild,
                    soundLabel: document.querySelector('#focusSonsGrille .focus-volume').getAttribute('aria-label')
                };
                StudyplanI18n.choisir('fr');
                return {before, after: JSON.stringify({prefs: focusLireReglages(), fond: focusEtat.fond, restant: focusEtat.restant,
                    task: document.querySelector('#focusNouvelle').value, filter: document.querySelector('#focusFiltreSon').value}), en,
                    frenchQuote: focusCitationDuJour(date) === quote,
                    frenchTheme: document.querySelector('#focusThemesCorps [data-index="7"] .focus-tuile-nom').textContent};
            });
            assert.equal(result.before, result.after);
            assert.deepEqual(result.en, {theme:'River', category:'Landscapes', style:'Gauge', counter:'Hearts', sound:'Rain', quoteChanged:true,
                voiceNotice:'For now, voice announcements remain in French.', sameGallery:true, soundLabel:'Rain volume'});
            assert.equal(result.frenchQuote, true);
            assert.equal(result.frenchTheme, 'Rivière');
            assert.deepEqual(errors, []);
            console.log('Pomodoro FR/EN : thèmes, sons, citations, réglages et données conservées — ' + width + ' px');
            await context.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
