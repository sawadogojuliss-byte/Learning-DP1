/* ============================================================
   Icônes — Studyplan
   Remplace chaque émoji affiché par une icône vectorielle sobre
   (trait de 2 px, couleur du texte). Le caractère d'origine reste
   dans la page, masqué : les données enregistrées et le code qui
   lit textContent ne changent pas.
   ============================================================ */
(function () {
    'use strict';

    var P = {
        livre: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        calendrier: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
        repere: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
        cible: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
        crayon: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
        presse: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
        notes: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
        diplome: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>',
        voiture: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2-4H8L6 10l-2.5 1.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/>',
        ecole: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6M9 10h.01M15 10h.01"/>',
        valide: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        alerte: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
        croix: '<path d="M18 6 6 18M6 6l12 12"/>',
        manette: '<path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><rect x="2" y="6" width="20" height="12" rx="4"/>',
        lune: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
        telephone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
        repas: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
        gouttes: '<path d="M7 16.3c2.2 0 4-1.8 4-3.9 0-1.6-1.2-3.1-4-6.4-2.8 3.3-4 4.8-4 6.4 0 2.1 1.8 3.9 4 3.9z"/><path d="M17 21c1.7 0 3-1.3 3-3 0-1.1-.9-2.2-3-4.6-2.1 2.4-3 3.5-3 4.6 0 1.7 1.3 3 3 3z"/>',
        aube: '<path d="M12 2v6M4.9 10.9l1.4 1.4M2 18h2M20 18h2M19.1 10.9l-1.4 1.4M22 22H2M16 18a4 4 0 0 0-8 0M8 6l4-4 4 4"/>',
        tasse: '<path d="M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v2M10 2v2M14 2v2"/>',
        eclat: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4M17 5h4"/>',
        etoile: '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3"/>',
        trophee: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.7 7 20.2 7 22M14 14.7V17c0 .6.5 1 1 1.2 1.1.5 2 2 2 3.8M18 2H6v7a6 6 0 0 0 12 0z"/>',
        cloche: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
        annonce: '<path d="m3 11 18-5v12L3 14zM11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
        courrier: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
        idee: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
        aide: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        horloge: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
        palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.9-.8-1.3-.8-2.1 0-.9.7-1.6 1.6-1.6H16c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2z"/>',
        flamme: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.5-2.4 1.5-3.3.3 1.1 1 2.8 2 2.8z"/>',
        activite: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
        groupe: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
        photo: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
        corbeille: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        histogramme: '<path d="M3 3v18h18M7 16v-5M12 16V7M17 16v-8"/>',
        hausse: '<path d="m22 7-8.5 8.5-5-5L2 17M16 7h6v6"/>',
        baisse: '<path d="m22 17-8.5-8.5-5 5L2 7M16 17h6v-6"/>',
        lien: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
        ordinateur: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
        mallette: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
        maison: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10"/>',
        fiole: '<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2M8.5 2h7M7 16h10"/>',
        globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/>',
        feuille: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10zM2 21c0-3 1.9-5.5 6-7"/>',
        atome: '<circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2-2 0-7.4-4.5-11.9S6.2 1.800 4.200 3.800c-2 2-.02 7.400 4.500 11.900s9.900 6.500 11.500 4.500zM15.700 15.700c4.500-4.500 6.500-9.900 4.500-11.900-2-2-7.400 0-11.900 4.500s-6.500 9.900-4.500 11.900c2 2 7.400 0 11.900-4.500z"/>',
        nombres: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
        musique: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
        coeur: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z"/>',
        fusee: '<path d="M4.5 16.5c-1.500 1.300-2 5-2 5s3.700-.5 5-2c.7-.8.7-2.100-.1-2.900a2.200 2.200 0 0 0-2.900-.1zM12 15l-3-3a22 22 0 0 1 2-3.900A12.900 12.900 0 0 1 22 2c0 2.700-.8 7.500-6 11a22 22 0 0 1-4 2zM9 12H4s.6-3 2-4c1.600-1.100 5 0 5 0M12 15v5s3-.5 4-2c1.100-1.600 0-5 0-5"/>',
        sourire: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
        triste: '<circle cx="12" cy="12" r="10"/><path d="M16 16s-1.500-2-4-2-4 2-4 2M9 9h.01M15 9h.01"/>',
        neutre: '<circle cx="12" cy="12" r="10"/><path d="M8 15h8M9 9h.01M15 9h.01"/>',
        main: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.9-5.900-2.400L3.400 16a2 2 0 0 1 3-2.700L8 15"/>',
        pouce: '<path d="M7 10v12M15 5.900 14 10h5.800a2 2 0 0 1 1.900 2.500l-2.300 8A2 2 0 0 1 17.500 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.800a2 2 0 0 0 1.800-1.100L12 2a3.100 3.100 0 0 1 3 3.900z"/>',
        soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M6.300 17.700l-1.400 1.400M19.100 4.900l-1.400 1.400"/>',
        nuage: '<path d="M17.500 19H9a7 7 0 1 1 6.700-9h1.800a4.500 4.500 0 0 1 0 9z"/>',
        flocon: '<path d="M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/>',
        montagne: '<path d="m8 3 4 8 5-5 5 15H2z"/>',
        avion: '<path d="M17.800 19.200 16 11l3.500-3.500C21 6 21.500 4 21 3c-1-.5-3 0-4.500 1.500L13 8 4.800 6.200c-.5-.1-.9.100-1.100.5l-.3.500c-.2.500-.1 1 .3 1.300L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.500 5.300c.3.400.8.500 1.300.3l.5-.2c.4-.3.6-.7.5-1.200z"/>',
        vagues: '<path d="M2 6c.6.5 1.2 1 2.500 1C7 7 7 5 9.500 5c2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1M2 12c.6.5 1.200 1 2.500 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1M2 18c.6.5 1.200 1 2.500 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1"/>',
        tente: '<path d="M3.500 21 14 3M20.500 21 10 3M15.500 21 12 15l-3.500 6M2 21h20"/>',
        balance: '<path d="m16 16 3-8 3 8c-.9.7-1.900 1-3 1s-2.100-.3-3-1zM2 16l3-8 3 8c-.9.7-1.900 1-3 1s-2.100-.3-3-1zM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
        monument: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2 3 7v2h18V7z"/>',
        dossier: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.900a2 2 0 0 1-1.700-.9l-.8-1.200A2 2 0 0 0 7.900 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
        trombone: '<path d="m21.400 11.100-9.200 9.200a6 6 0 0 1-8.500-8.500l9.200-9.200a4 4 0 0 1 5.700 5.700l-9.200 9.200a2 2 0 0 1-2.800-2.800l8.500-8.500"/>',
        ciseaux: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.100 15.900M14.500 14.500 20 20M8.100 8.100 12 12"/>',
        actualiser: '<path d="M3 12a9 9 0 0 1 15-6.700L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.700L3 16M3 21v-5h5"/>',
        reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.900 4.900 7 7M17 17l2.100 2.100M2 12h3M19 12h3M4.900 19.100 7 17M17 7l2.100-2.100"/>',
        profil: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        gemme: '<path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3 8 9l4 13 4-13-3-6M2 9h20"/>',
        tomate: '<circle cx="12" cy="14" r="7"/><path d="M12 7c0-2 1-3 3-4M9 6l3 2 3-2"/>',
        eclair: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
        sapin: '<path d="m12 3-6 8h3l-5 7h16l-5-7h3zM12 18v4"/>',
        film: '<rect x="2" y="2" width="20" height="20" rx="2.2"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
        micro: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
        casque: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-5h3zM3 15a2 2 0 0 0 2 2h1v-5H3z"/>',
        arcenciel: '<path d="M22 17a10 10 0 0 0-20 0M18 17a6 6 0 0 0-12 0M14 17a2 2 0 0 0-4 0"/>',
        regle: '<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4zM7.5 10.5l2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
        pastille: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>'
    };

    /* Premier point de code de l'émoji -> nom de l'icône. */
    var T = {};
    function lier(nom, liste) {
        Array.from(liste).forEach(function (c) { T[c.codePointAt(0)] = nom; });
    }
    lier('livre', '📚📖📕📘📗📙');
    lier('calendrier', '📅📆🗓');
    lier('repere', '📌📍');
    lier('cible', '🎯');
    lier('crayon', '✏✍🖊🖋');
    lier('presse', '📋');
    lier('notes', '📝📄📜');
    lier('diplome', '🎓');
    lier('voiture', '🚗🚕🏍🚆🚌🚇');
    lier('ecole', '🏫');
    lier('valide', '✅');
    lier('alerte', '⚠');
    lier('croix', '❌✖');
    lier('manette', '🎮');
    lier('lune', '😴🌙');
    lier('telephone', '📱');
    lier('repas', '🍽🥕🍣🍚🍱🍝🍳🥐🍴');
    lier('gouttes', '🚿🛁💧');
    lier('aube', '🌅🌄');
    lier('tasse', '☕🍵');
    lier('eclat', '✨🎉🎊🧩');
    lier('etoile', '⭐🌟💫');
    lier('trophee', '🏆🥇');
    lier('cloche', '🔔');
    lier('annonce', '📣📢');
    lier('courrier', '📬📧✉');
    lier('idee', '💡🧠');
    lier('aide', '❓❔');
    lier('plus', '➕');
    lier('horloge', '⏰⏱🕐🕑🕒⌚⏲');
    lier('palette', '🎨');
    lier('flamme', '🔥🕯');
    lier('activite', '🏃🏊🏀⚽🏋🧘🧗🚴🚶💃🎾🏐🥊🎭♟🩺🥼🫁⛷🤸💪');
    lier('groupe', '🤝👨👩👧🧑👥');
    lier('photo', '📷📸');
    lier('corbeille', '🗑');
    lier('histogramme', '📊');
    lier('hausse', '📈💹');
    lier('baisse', '📉');
    lier('lien', '🔗');
    lier('ordinateur', '💻🖥');
    lier('mallette', '💼');
    lier('maison', '🏠');
    lier('fiole', '🧪');
    lier('globe', '🌍🌎🌏🇬🇫');
    lier('feuille', '🌿🌱🍀🌸');
    lier('atome', '⚛🧬');
    lier('nombres', '🔢');
    lier('musique', '🎵🎶🎹🥁🎼');
    lier('coeur', '💚❤🙏💙');
    lier('fusee', '🚀');
    lier('sourire', '😊😌🙂😀😄');
    lier('triste', '😟😞😰😵🤯😕😢');
    lier('neutre', '😐😑');
    lier('main', '👋');
    lier('pouce', '👍');
    lier('soleil', '☀🌤');
    lier('nuage', '☁🌧⛈☂');
    lier('flocon', '❄⛄');
    lier('montagne', '⛰🏔');
    lier('avion', '✈');
    lier('vagues', '🌊🌬🏖');
    lier('tente', '⛺🥾');
    lier('balance', '⚖');
    lier('monument', '🏛⛪🕌');
    lier('dossier', '🗂📂📁');
    lier('trombone', '📎');
    lier('ciseaux', '✂');
    lier('actualiser', '🔄');
    lier('reglages', '⚙');
    lier('profil', '👤');
    lier('message', '💬');
    lier('gemme', '💎');
    lier('tomate', '🍅');
    lier('eclair', '🔩');
    lier('sapin', '🎄');
    lier('film', '🎬');
    lier('micro', '🎤');
    lier('casque', '🎧');
    lier('arcenciel', '🌈');
    lier('regle', '📐');
    lier('pastille', '🔴🟠🟢🔵');

    var COULEUR_PASTILLE = { 0x1F534: '#ef4444', 0x1F7E0: '#f97316', 0x1F7E2: '#22c55e', 0x1F535: '#3b82f6' };

    /* Émoji complet : drapeaux, séquences avec ZWJ, sélecteur 16 et teintes de peau.
       Les symboles typographiques ✓ ✕ ✗ (U+2713 à U+2717) restent du texte. */
    var UNITE = '(?:[\\u{1F000}-\\u{1FAFF}]|[\\u2600-\\u2712]|[\\u2718-\\u27BF]|[\\u2300-\\u23FF]|[\\u2B00-\\u2BFF])';
    var EMOJI = new RegExp('(?:[\\u{1F1E6}-\\u{1F1FF}]{2}|' + UNITE + '[\\uFE0F\\u{1F3FB}-\\u{1F3FF}]*(?:\\u200D' + UNITE + '[\\uFE0F\\u{1F3FB}-\\u{1F3FF}]*)*)', 'gu');
    var TEST = new RegExp(EMOJI.source, 'u');

    var IGNORE = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, TITLE: 1, INPUT: 1 };

    function icone(emoji) {
        var cp = emoji.codePointAt(0);
        if (cp >= 0x1F1E6 && cp <= 0x1F1FF) cp = 0x1F30D;
        var nom = T[cp];
        if (!nom) return null;
        var couleur = COULEUR_PASTILLE[cp] ? ' style="color:' + COULEUR_PASTILLE[cp] + '"' : '';
        var s = document.createElement('span');
        s.className = 'ico ico-' + nom;
        s.setAttribute('aria-hidden', 'true');
        s.setAttribute('data-e', emoji);
        s.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"' + couleur + '>' + P[nom] + '</svg>' +
            '<span class="ico-t">' + emoji + '</span>';
        return s;
    }

    function dansIcone(n) {
        for (var p = n.parentNode; p; p = p.parentNode) {
            if (p.nodeType === 1 && (p.classList.contains('ico') || IGNORE[p.nodeName])) return true;
        }
        return false;
    }

    function traiterTexte(noeud) {
        var texte = noeud.nodeValue;
        if (!texte || !TEST.test(texte) || dansIcone(noeud)) return;
        var parent = noeud.parentNode;
        if (!parent) return;
        if (parent.nodeName === 'OPTION') {
            noeud.nodeValue = texte.replace(EMOJI, '').replace(/^\s+/, '');
            return;
        }
        var frag = document.createDocumentFragment();
        var dernier = 0, m, remplace = false;
        EMOJI.lastIndex = 0;
        while ((m = EMOJI.exec(texte))) {
            var el = icone(m[0]);
            if (!el) continue; /* sans icône : le caractère reste du texte */
            if (m.index > dernier) frag.appendChild(document.createTextNode(texte.slice(dernier, m.index)));
            frag.appendChild(el);
            remplace = true;
            dernier = m.index + m[0].length;
        }
        if (!remplace) return;
        if (dernier < texte.length) frag.appendChild(document.createTextNode(texte.slice(dernier)));
        parent.replaceChild(frag, noeud);
    }

    function parcourir(racine) {
        if (!racine) return;
        if (racine.nodeType === 3) { traiterTexte(racine); return; }
        if (racine.nodeType !== 1 || IGNORE[racine.nodeName] || racine.classList.contains('ico')) return;
        var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, null);
        var liste = [], n;
        while ((n = w.nextNode())) { if (TEST.test(n.nodeValue)) liste.push(n); }
        liste.forEach(traiterTexte);
        nettoyerAttributs(racine);
    }

    var ATTRIBUTS = ['title', 'placeholder', 'aria-label', 'alt'];
    function nettoyerAttributs(racine) {
        var els = [racine].concat(Array.from(racine.querySelectorAll('[title],[placeholder],[aria-label],[alt]')));
        els.forEach(function (el) {
            ATTRIBUTS.forEach(function (a) {
                var v = el.getAttribute && el.getAttribute(a);
                if (v && TEST.test(v)) el.setAttribute(a, v.replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim());
            });
        });
    }

    function sansEmoji(v) {
        return typeof v === 'string' ? v.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/gm, '') : v;
    }

    /* Boîtes de dialogue du navigateur et titre de l'onglet : texte seul. */
    ['alert', 'confirm', 'prompt'].forEach(function (nom) {
        var f = window[nom];
        if (typeof f !== 'function') return;
        window[nom] = function (msg) {
            var a = Array.prototype.slice.call(arguments);
            a[0] = sansEmoji(msg);
            return f.apply(window, a);
        };
    });

    var observateur = new MutationObserver(function (lots) {
        lots.forEach(function (l) {
            if (l.type === 'characterData') traiterTexte(l.target);
            else if (l.type === 'attributes') nettoyerAttributs(l.target);
            else l.addedNodes.forEach(parcourir);
        });
    });

    function demarrer() {
        parcourir(document.body);
        observateur.observe(document.body, {
            childList: true, subtree: true, characterData: true,
            attributes: true, attributeFilter: ATTRIBUTS
        });
    }
    if (document.body) demarrer();
    else document.addEventListener('DOMContentLoaded', demarrer);

    function svg(nom) {
        return P[nom] ? '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">' + P[nom] + '</svg>' : '';
    }
    window.StudyplanIcones = { remplacer: parcourir, sansEmoji: sansEmoji, svg: svg, existe: function (n) { return !!P[n]; } };
})();
