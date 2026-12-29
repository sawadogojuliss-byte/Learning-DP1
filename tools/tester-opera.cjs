const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { chromium } = require((process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules') + '/playwright');
(async () => {
  const base = process.env.STUDY_SITE || 'http://127.0.0.1:8740/';
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage();
    const response = await page.goto(base + 'js/pages/pomodoro-page.js');
    const source = await response.text();
    const extrait = source.match(/var FOCUS_SONS = \[[\s\S]*?function focusNomSon\(son\) \{[\s\S]*?\n\}/);
    assert(extrait, 'Liste de sons introuvable');
    assert(/function focusLireSon\(id\)[\s\S]*?audio\.loop = true;/.test(source), 'La boucle native doit rester activée');
    const context = {window: {StudyplanI18n: {langue: () => 'fr'}}};
    vm.runInNewContext(extrait[0], context);
    await page.goto(base);
    for (const [id, nom, dureeMin] of [['opera-1','Opera 1', 280], ['opera-2','Opera 2', 330]]) {
      const son = context.FOCUS_SONS.find(s => s.id === id);
      assert(son && son.nom === nom);
      assert.equal(context.focusNomSon(son), nom);
      context.window.StudyplanI18n.langue = () => 'en';
      assert.equal(context.focusNomSon(son), nom);
      context.window.StudyplanI18n.langue = () => 'fr';
      const result = await page.evaluate(async ({url}) => {
        const a = new Audio(url); a.loop = true;
        await new Promise((resolve, reject) => { a.onloadedmetadata = resolve; a.onerror = () => reject(new Error('Audio indisponible')); });
        const duration = a.duration;
        a.currentTime = duration - 1;
        await a.play();
        const restarted = await new Promise(resolve => {
          const timeout = setTimeout(() => resolve(false), 7000);
          a.ontimeupdate = () => { if (a.currentTime < 0.8) { clearTimeout(timeout); resolve(true); } };
        });
        a.pause(); return {duration, restarted};
      }, {url: base + son.fichier});
      assert(result.duration > dureeMin && result.duration < dureeMin + 25, JSON.stringify(result));
      assert(result.restarted, 'Boucle non détectée : ' + id);
      console.log(id, nom, result);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
