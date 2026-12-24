/* Sélecteurs de langue des deux en-têtes : même préférence que Paramètre. */
(function () {
    'use strict';
    function actualiser() {
        var i18n = window.StudyplanI18n;
        if (!i18n) return;
        var langue = i18n.langue();
        document.querySelectorAll('.langue-entete').forEach(function (groupe) {
            groupe.setAttribute('aria-label', langue === 'en' ? 'Choose language' : 'Choisir la langue');
            groupe.querySelectorAll('[data-langue-entete]').forEach(function (bouton) {
                bouton.setAttribute('aria-pressed', String(bouton.dataset.langueEntete === langue));
            });
        });
    }
    document.addEventListener('click', function (event) {
        var bouton = event.target.closest('[data-langue-entete]');
        if (!bouton || !window.StudyplanI18n) return;
        var ok = window.StudyplanI18n.choisir(bouton.dataset.langueEntete);
        if (ok) { try { localStorage.setItem('studyPlanIB_langueChoisie', bouton.dataset.langueEntete); } catch (e) {} }
        if (!ok) {
            var message = document.getElementById('annonceUnique');
            if (message) message.textContent = window.StudyplanI18n.langue() === 'en' ? 'Unable to save the language on this device.' : 'Impossible d’enregistrer la langue sur cet appareil.';
        }
        actualiser();
    });
    document.addEventListener('studyplan:langue', actualiser);
    window.addEventListener('storage', function (event) {
        if (event.key === 'studyPlanIB_langueActive') {
            document.documentElement.lang = window.StudyplanI18n.langue();
            window.StudyplanI18n.appliquer(document);
            document.dispatchEvent(new CustomEvent('studyplan:langue', { detail: { langue: window.StudyplanI18n.langue() } }));
        }
    });
    actualiser();
})();
