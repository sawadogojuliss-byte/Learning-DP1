/* Les langues préparées sont testées directement, sans activer une interface incomplète. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
    const browser = await chromium.launch({ headless: true });
    try {
        for (const width of [320, 1280]) {
            const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
            await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
            await page.goto(base, { waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
            const result = await page.evaluate(() => {
                userName = 'Awa';
                document.querySelector('#nameInput').value = 'Awa';
                ibYear = 'DP2';
                subjects = [{ name: 'Biologie', icon: '🧬', level: 'HL', grade: 6 }]; optionalSubjects = [];
                targetScore = 40;
                exercices = [{ id: 'test-exo', subject: 'Biologie', subjectIcon: '🧬', text: 'Mon devoir & notes', duration: 30, deadline: '2099-01-01', done: false }];
                navigateTo('soutien');
                selectMood('motive');
                const quoteBefore = soutienCitationIndex;
                const before = JSON.stringify({ userName, ibYear, subjects, targetScore, exercices });
                StudyplanI18n.choisir('en');
                updateSubjectsUI();
                renderExoList();
                const english = {
                    htmlLang: document.documentElement.lang,
                    welcome: document.querySelector('#contextModal h1').textContent,
                    name: document.querySelector('#nameInput').value,
                    subject: document.querySelector('.subject-name').textContent,
                    grade: document.querySelector('.grade-input').value,
                    timetable: document.querySelector('#sideMenu button[onclick*="emploi"] p').textContent,
                    weekPrevious: document.querySelector('#planningSemainePrecedente, [onclick="planningChangerSemaine(-1)"]').getAttribute('aria-label'),
                    score: document.querySelector('#welcomeName').textContent,
                    exerciseSubject: document.querySelector('#exoListContainer :is(.exo-card, .exo-liste-carte) p').textContent,
                    exerciseBody: document.querySelector('#exoListContainer :is(.exo-card, .exo-liste-carte)').textContent.includes('Mon devoir & notes'),
                    exerciseAction: document.querySelector('[data-exo-action="fait"]').textContent,
                    mood: document.querySelector('#encouragementCard h3').textContent,
                    sameQuote: soutienCitationIndex === quoteBefore
                };
                StudyplanI18n.choisir('fr');
                updateSubjectsUI();
                renderExoList();
                return { english, after: JSON.stringify({ userName, ibYear, subjects, targetScore, exercices }), before,
                    frenchName: document.querySelector('#nameInput').value,
                    frenchSubject: document.querySelector('.subject-name').textContent,
                    frenchLang: document.documentElement.lang };
            });
            assert.deepEqual(result.english, { htmlLang: 'en', welcome: 'Welcome to StudyPlan IB', name: 'Awa', subject: 'Biology', grade: '6', timetable: 'School timetable', weekPrevious: 'Previous week', score: 'Great, Awa! 🎉', exerciseSubject: 'Biology', exerciseBody: true, exerciseAction: '✓ Done', mood: 'Highly motivated!', sameQuote: true });
            assert.equal(result.before, result.after);
            assert.equal(result.frenchName, 'Awa');
            assert.equal(result.frenchSubject, 'Biologie');
            assert.equal(result.frenchLang, 'fr');
            assert.deepEqual(errors, []);
            await page.evaluate(() => StudyplanI18n.choisir('en'));
            await page.goto(base + 'conditions.html');
            assert.equal(await page.locator('h1').innerText(), 'Terms of use');
            assert.equal(await page.title(), 'Terms of use — Studyplan');
            assert.equal(await page.locator('html').getAttribute('lang'), 'en');
            await page.goto(base + 'confidentialite.html');
            assert.equal(await page.locator('h1').innerText(), 'Privacy policy');
            assert.equal(await page.title(), 'Privacy policy — Studyplan');
            assert.deepEqual(errors, []);
            console.log('i18n navigateur : bascule interne, pages légales et conservation des données OK, largeur ' + width);
            await context.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
