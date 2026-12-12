/* Interface réelle, profil fictif, sur ordinateur et téléphone. */
const assert = require('assert');
const path = require('path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
    const browser = await chromium.launch({ headless: true });
    try {
        for (const width of [320, 390, 1280]) {
            const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', e => errors.push(String(e)));
            await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
            await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
            await page.goto(base, { waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, { timeout: 60000 });
            await page.evaluate(() => {
                document.querySelectorAll('.context-modal.active').forEach(e => e.classList.remove('active'));
                document.getElementById('planningModal').classList.add('active');
                userName = 'Awa'; document.getElementById('nameInput').value = 'Awa';
                subjects = []; optionalSubjects = []; navigateTo('planning'); openSideMenu();
            });
            const menu = page.locator('#sideMenu button[aria-haspopup="dialog"]');
            assert.match(await menu.innerText(), /Paramètre/);
            await menu.click();
            const dialog = page.locator('.parametres[role=dialog]');
            assert.equal(await dialog.getAttribute('aria-labelledby'), 'parametresTitre');
            assert.equal(await dialog.isVisible(), true);
            assert.equal(await page.locator('#parametresNom').inputValue(), 'Awa');
            await page.locator('#parametresNom').fill('Awa Test');
            await page.getByRole('button', { name: /Enregistrer mon prénom/ }).click();
            assert.match(await page.locator('#parametresProfilMessage').innerText(), /enregistré/);
            assert.equal(await page.evaluate(() => userName), 'Awa Test');
            await page.locator('[data-section="apparence"]').click();
            await page.locator('[data-theme-choix="sombre"]').click();
            assert.equal(await page.evaluate(() => document.documentElement.dataset.apparence), 'sombre');
            assert.equal(await page.evaluate(() => localStorage.getItem('studyPlanIB_apparence')), 'sombre');
            await page.locator('[data-section="langue"]').click();
            await page.locator('[data-langue="en"]').click();
            assert.match(await page.locator('.parametres-note').innerText(), /some parts remain in French/);
            assert.equal(await page.locator('#parametresTitre').innerText(), 'Settings');
            assert.equal(await page.locator('.parametres-drapeau').count(), 2);
            assert.equal(await page.locator('[data-langue="en"]').getAttribute('aria-pressed'), 'true');
            assert.equal(await page.locator('.parametres-fermer').getAttribute('aria-label'), 'Close settings');
            await page.locator('[data-section="profil"]').click();
            assert.equal(await page.locator('label[for="parametresNom"]').innerText(), 'Your first name');
            await page.locator('[data-section="apparence"]').click();
            assert.match(await page.locator('[data-panneau="apparence"]').innerText(), /Light/);
            assert.equal(await page.evaluate(() => localStorage.getItem('studyPlanIB_langueChoisie')), 'en');
            assert.ok(await dialog.evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'dialogue sans débordement horizontal');
            await page.keyboard.press('Escape');
            assert.equal(await dialog.isVisible(), false);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, { timeout: 60000 });
            assert.equal(await page.evaluate(() => document.documentElement.dataset.apparence), 'sombre');
            assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
            assert.deepEqual(errors, []);
            console.log('Paramètres : profil, clavier, thème et langue OK, largeur ' + width);
            await context.close();
        }
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
