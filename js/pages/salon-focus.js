/* Salon focus — interface indépendante du transport.
   Version d'essai : seules les options explicitement cochées sont transmises. */
(function () {
    'use strict';
    var coeur = window.SalonFocusCoeur;
    var transport = window.SALON_FOCUS_TRANSPORT || null;
    var session = null, salle = null, arreterEcoute = null, timer = null;
    var invitation = window.__salonInvitation || null, reprise = null, repriseMasquee = null, verifierHote = false, generationInvitation = 0;
    try { var ancien = JSON.parse(sessionStorage.getItem('studyPlanIB_salon_session') || 'null');
        if (ancien && /^[a-f0-9]{48}$/.test(ancien.id) && ['hote','invite'].indexOf(ancien.role) >= 0 && (!invitation || invitation===ancien.id)) {
            if (ancien.masque && !invitation) repriseMasquee=ancien;
            else { invitation=ancien.id; reprise=ancien; }
        }
    } catch (e) {}
    // Ce repère ne donne aucun droit : le serveur vérifie toujours le compte.
    try { var repereHote=JSON.parse(localStorage.getItem('studyPlanIB_salon_hote') || 'null');
        if (!reprise && invitation && repereHote && repereHote.id===invitation && repereHote.jusqua>Date.now()) reprise={id:invitation,role:'hote'};
    } catch (e) {}
    try { delete window.__salonInvitation; } catch (e) { window.__salonInvitation = null; }
    var occupe = false, connecte = false, audioAutorise = false, lecteurs = {}, signatureAudio = '';
    var fondMontre = '', playlistChoisie = null, local = null, sonsPersonnels = [], generationAudio = 0;
    var volumeSalon = 1, discret = false, signalFin = 'visuel', contexteSignal = null, finObservee = 0, signalees = {};
    var generationMessages=0, arreterMessages=null, messagesSalon=[], signatureMessages='', messagesConnus=new Set(), messagesInitialises=false, messagesNonLus=0, messagesDisponibles=false, messageEnCours=false;
    var reglagesSalon=null, voixSalon=null, prioritesSalon={}, volumesSalon={}, listesSalon=[], porteeSalon=null, filePortee=[], enAttentePartage={}, envoiPartage=false, timerPartage=null;
    var objectifTimer = null, fileMembre = Promise.resolve(), signatureGroupe = '', partageInitialise = false, miniSalon=null;
    // Ces séances sont observées sur cet appareil, jamais présentées comme un compteur serveur.
    var seancesObservees=[], signatureCompteurSalon='', derniereCelebration=null, dernierBilan=null;
    try {
        var preference = JSON.parse(localStorage.getItem('studyPlanIB_salon_preferences') || '{}');
        volumeSalon = typeof preference.volume === 'number' ? Math.max(0, Math.min(1, preference.volume)) : 1;
        discret = preference.discret === true;
        if (['visuel','son','aucun'].indexOf(preference.signal) >= 0) signalFin = preference.signal;
    } catch (e) {}
    var $ = function (id) { return document.getElementById(id); };
    // Les mêmes classes visuelles ne doivent pas devenir des descendants de la
    // barre Pomodoro personnelle (sélecteurs, tests et navigation restent isolés).
    function isolerEcranSalon() { var e=$('salonEcran'),p=$('panelPomodoro');if(e && p && e.parentNode!==p)p.appendChild(e); }
    isolerEcranSalon();
    // Ne traduire que des messages d'interface identifiés, jamais les noms ou messages des participants.
    var salonMessagesReglages = {
    "Le service de salon n’est pas encore activé.": "The room service is not yet enabled.",
    "Donne un nom à ton salon.": "Give your room a name.",
    "Création en cours…": "Creating room…",
    "Mets le minuteur en pause avant de changer les durées.": "Pause the timer before changing the durations.",
    "Choisis des durées valides : 1 à 180 minutes de concentration, 1 à 60 minutes de pause et 1 à 12 séances.": "Choose valid durations: 1 to 180 minutes of focus, 1 to 60 minutes for breaks and 1 to 12 sessions.",
    "Durées appliquées à tout le salon.": "Durations applied to the whole room.",
    "Modification non confirmée. Réessaie.": "Change not confirmed. Please try again.",
    "Connexion interrompue. Réessaie quand le réseau revient.": "Connection lost. Try again when the network returns.",
    "Connecte-toi à ton compte Google pour créer ou reprendre ton salon.": "Sign in to your Google account to create or resume your room.",
    "La connexion anonyme doit être activée pour les invités.": "Anonymous sign-in must be enabled for guests.",
    "Ce salon est verrouillé : les nouvelles entrées sont suspendues.": "This room is locked: new entries are paused.",
    "Impossible de synchroniser l’heure du salon. Vérifie ta connexion.": "Unable to synchronise the room clock. Check your connection.",
    "Ce salon est fermé, expiré ou introuvable.": "This room is closed, expired or unavailable.",
    "Le salon a changé. Attends la synchronisation puis réessaie.": "The room has changed. Wait for synchronisation and try again.",
    "Accès refusé. Le service du salon doit être configuré ou ce lien n’est plus valide.": "Access denied. The room service must be configured, or this link is no longer valid.",
    "Impossible de joindre le salon pour le moment. Réessaie.": "Unable to join the room right now. Please try again.",
    "Tu as quitté le salon.": "You left the room.",
    "Salon fermé.": "Room closed."
};
    Object.assign(salonMessagesReglages, {
    "Conversation vocale indisponible sur cet appareil ou dans ce salon.": "Voice chat is unavailable on this device or in this room.",
    "Connexion vocale…": "Connecting to voice chat…",
    "Micro coupé · écoute activée": "Microphone muted · listening enabled",
    "Micro activé": "Microphone on",
    "Micro interrompu par l’appareil. Reconnexion automatique en cours ; vérifie ses autorisations si elle ne réussit pas.": "The device interrupted the microphone. Reconnecting automatically; check its permissions if this fails.",
    "Conversation vocale limitée à huit personnes.": "Voice chat is limited to eight people.",
    "Communication vocale refusée par Firebase. Vérifie les règles du salon et la connexion au compte.": "Firebase refused voice communication. Check the room rules and account connection.",
    "Échange vocal momentanément interrompu. Nouvelle tentative en cours ; vérifie la connexion si cela persiste.": "Voice communication was interrupted. Retrying; check your connection if it continues.",
    "Les appareils n’ont pas pu établir de liaison audio. Certains réseaux nécessitent un relais vocal.": "The devices could not establish an audio connection. Some networks require a voice relay.",
    "Micro activé · liaison vocale établie": "Microphone on · voice connection established",
    "Micro coupé · écoute activée · liaison vocale établie": "Microphone muted · listening enabled · voice connection established",
    "La conversation est active dans un autre onglet : le micro est coupé ici.": "Voice chat is active in another tab: the microphone is muted here.",
    "Appuie sur « Activer l’écoute » si tu n’entends pas le groupe.": "Press “Enable listening” if you cannot hear the group.",
    "Appuie sur « Activer l’écoute » pour entendre le groupe.": "Press “Enable listening” to hear the group.",
    "Quatre appareils de ce compte sont déjà en conversation. Ferme la voix sur un appareil puis réessaie.": "Four devices on this account are already in voice chat. Close voice chat on one device and try again.",
    "Connexion vocale indisponible. Vérifie les règles du salon puis réessaie.": "Voice connection unavailable. Check the room rules and try again.",
    "Lecture en attente de son. Utilise « Vérifier la voix » pour diagnostiquer la liaison.": "Waiting for audio. Use “Check voice connection” to diagnose the connection.",
    "Micro activé · lecture activée": "Microphone on · playback enabled",
    "Micro coupé · lecture activée": "Microphone muted · playback enabled",
    "Lecture audio bloquée : appuie sur « Activer l’écoute » et vérifie le volume.": "Audio playback is blocked: press “Enable listening” and check the volume.",
    "La conversation vocale n’est pas prête sur cet appareil.": "Voice chat is not ready on this device.",
    "Vérification pendant deux secondes : parlez tous les deux pendant le test.": "Checking for two seconds: both participants should speak during the test.",
    "Impossible de vérifier la liaison sur ce navigateur.": "Unable to check the connection in this browser.",
    "Micro refusé : autorise-le dans ton navigateur pour parler.": "Microphone access denied: allow it in your browser to speak.",
    "Micro indisponible : vérifie ton appareil et réessaie.": "Microphone unavailable: check your device and try again.",
    "Changements en attente de reconnexion.": "Changes are waiting for reconnection.",
    "Changement non partagé. Vérifie la connexion puis réessaie.": "Change not shared. Check your connection and try again.",
    "Ta photo personnelle reste uniquement sur ton appareil.": "Your personal photo stays on your device.",
    "Aperçu indisponible. Tu peux essayer de rejoindre.": "Preview unavailable. You can still try to join.",
    "Ton minuteur personnel a été mis en pause pendant le salon.": "Your personal timer was paused during the room session.",
    "Le salon a été fermé par son organisateur.": "The room was closed by its host.",
    "● Connecté en direct": "● Connected live",
    "○ Reconnexion en cours": "○ Reconnecting",
    "○ Connexion interrompue": "○ Connection interrupted",
    "Le salon est fermé ou a expiré.": "The room is closed or has expired.",
    "Tu as été retiré du salon.": "You were removed from the room.",
    "Lien copié ! Partage-le uniquement avec tes invités.": "Link copied! Share it only with your guests.",
    "Copie automatique indisponible : sélectionne le lien ci-dessus et copie-le manuellement.": "Automatic copying unavailable: select the link above and copy it manually.",
    "La lecture est bloquée : touche « Activer les sons » pour réessayer.": "Playback is blocked: press “Enable sounds” to try again.",
    "Connexion à la messagerie…": "Connecting to chat…",
    "Messagerie interrompue. Vérifie la connexion puis réessaie.": "Chat disconnected. Check the connection and try again.",
    "La messagerie n’est pas disponible pour ce salon.": "Chat is unavailable in this room.",
    "Écris un message avant de l’envoyer.": "Write a message before sending it.",
    "Envoi en cours…": "Sending…",
    "Message envoyé.": "Message sent.",
    "Envoi non confirmé. Vérifie la connexion ou attends quelques secondes avant de réessayer.": "Send not confirmed. Check your connection or wait a few seconds before trying again.",
    "Bravo, objectif atteint !": "Well done, goal achieved!",
    "Bravo à tout le groupe !": "Well done, everyone!",
    "Bravo à toutes et à tous pour ces séances de concentration. Chaque effort compte.": "Well done, everyone, for these focus sessions. Every effort counts.",
    "Cette fonction attend le raccordement sécurisé du salon.": "This feature requires the room’s secure connection.",
    "Le retrait du partage n’a pas été confirmé. Réessaie dès la reconnexion.": "Stopping sharing was not confirmed. Try again once reconnected.",
    "Transfert refusé : vérifie l’activité du participant et la mise à jour des règles Firebase.": "Transfer denied: check participant activity and the Firebase rules update.",
    "Fermer le salon": "Close the room",
    "Quitter le salon": "Leave the room",
    "Je ne suis plus prêt": "I am no longer ready",
    "Je suis prêt": "I am ready",
    "Déverrouiller le salon": "Unlock the room",
    "Verrouiller le salon": "Lock the room",
    "Partage de l’objectif et rituel prêts : bientôt disponibles dans le salon.": "Goal sharing and the ready ritual will be available in the room soon.",
    "Vos séances de concentration suivies sur cet appareil apparaîtront ici.": "Focus sessions tracked on this device will appear here.",
    "Les participants apparaîtront ici.": "Participants will appear here.",
    "Le minuteur reçu est invalide.": "The received timer is invalid.",
    "Concentration": "Focus",
    "Pause courte": "Short break",
    "Pause longue": "Long break",
    "Temps écoulé · en attente de l’organisateur": "Time is up · waiting for the host",
    "En cours": "Running",
    "En pause": "Paused",
    "Connexion interrompue · présences non vérifiées": "Connection interrupted · presence unverified",
    "Présence de certains participants non vérifiée.": "Some participants’ presence has not been verified.",
    "Fermeture du salon…": "Closing the room…",
    "Départ du salon…": "Leaving the room…",
    "Micro coupé.": "Microphone muted."
});
    Object.assign(salonMessagesReglages, {
    "Rejoins le salon": "Join the room",
    "Choisis le nom que les autres verront dans le salon. Tu peux rejoindre sans compte.": "Choose the name others will see in the room. You can join without an account.",
    "Entrer dans le salon": "Enter the room",
    "Connexion au salon": "Connecting to the room",
    "Vérification de ton accès…": "Checking your access…",
    "Vérification…": "Checking…",
    "Reprendre ton salon": "Resume your room",
    "Vérifier ton accès": "Check your access",
    "Reconnecte-toi pour retrouver ton salon et son minuteur.": "Sign in again to return to your room and its timer.",
    "La vérification n’a pas abouti. Réessaie avant de rejoindre.": "Verification did not succeed. Try again before joining.",
    "Réessayer": "Try again"
});
    function salonEn() { return !!(window.StudyplanI18n && window.StudyplanI18n.langue()==='en'); }
    function salonTexte(fr,en) { return salonEn()?en:fr; }
    function statut(id, message) {
        var el=$(id), valeur=message || '';
        if (!el) return;
        if (['salonStatutCreation','salonDureesStatut','salonVoixStatut','salonVoixDiagnosticResultat','salonMessage','salonInvitationStatut','salonEtatConnexion','salonChatEtat','salonCelebrationTitre','salonRituelInfo','salonQuitterBouton','salonPret','salonVerrou','salonBilan','salonGroupeInfo','salonPhase','salonInfoChrono','salonParticipantsInfo','salonInvitationTitre','salonInvitationDescription','salonRejoindreBouton'].indexOf(id)!==-1) {
            el.dataset.salonMessage=valeur;
            if (salonEn() && Object.prototype.hasOwnProperty.call(salonMessagesReglages,valeur)) valeur=salonMessagesReglages[valeur];
        }
        if (el.textContent!==valeur) el.textContent=valeur;
    }
    function propriete(el, cle, valeur) { if(el && el[cle]!==valeur) el[cle]=valeur; }
    function attribut(el, cle, valeur) { if(el && el.getAttribute(cle)!==valeur) el.setAttribute(cle,valeur); }
    function heure() { return session && typeof session.maintenant === 'function' ? session.maintenant() : Date.now(); }
    function options() { var r={}; document.querySelectorAll('[name="salonPartage"]').forEach(function (e) { r[e.value] = e.checked; }); return coeur.autorisations(r); }
    function adresseSalon(id) {
        try { var u=new URL(location.href);u.hash=id?'salon='+id:'';history.replaceState(history.state,'',u.href); } catch(e) {}
    }
    // La navigation du site emploie aussi le fragment pour ses pages.
    // Le lien secret ne reste visible que pendant la vue du salon.
    var poserHashPersonnel=window.memoirePoserHash;
    if(typeof poserHashPersonnel==='function') window.memoirePoserHash=function(etape){
        var salonVisible=!!(invitation || (session && $('salonEcran') && !$('salonEcran').hidden && $('panelPomodoro').classList.contains('active')));
        var id=invitation || (session && session.id);
        // La sauvegarde périodique ne doit pas ajouter une entrée à chaque
        // passage ni faire clignoter deux fragments pour une page inchangée.
        if(salonVisible && etape==='pomodoro' && history.state && history.state.app==='studyplan' && history.state.etape===etape && location.hash==='#salon='+id) return;
        var resultat=poserHashPersonnel.apply(this,arguments);
        if(salonVisible)adresseSalon(id);
        return resultat;
    };
    window.addEventListener('load',function(){
        // Le nettoyage général de navigation s'exécute lui aussi à load et
        // peut masquer Pomodoro après une reprise très rapide depuis le cache.
        if(invitation || (session && $('salonEcran') && !$('salonEcran').hidden)) {
            ouvrirPomodoro();adresseSalon(session ? session.id : invitation);
        }
    });
    // Chaque salon démarre en écoute seule : le navigateur ne demande le
    // microphone qu'après un geste explicite. Les flux ne sont jamais stockés.
    var conversation=null, generationConversation=0, microActif=false, microEnCours=false, conversationPrete=false, sonsVoix=new Map(), fermetureConversation=Promise.resolve(), versionEcoute=0;
    function peindreMicro() {
        var b=$('salonBtnMicro');if(!b)return;
        b.disabled=!session || microEnCours || (!!conversation && !conversationPrete);
        b.setAttribute('aria-pressed',microActif?'true':'false');
        b.setAttribute('aria-label',microActif?salonTexte('Couper le micro','Mute microphone'):salonTexte('Activer le micro','Turn on microphone'));
        b.title=microActif?salonTexte('Couper le micro','Mute microphone'):salonTexte('Activer le micro','Turn on microphone');
    }
    function retirerSonVoix(id) {
        var el=sonsVoix.get(id);if(!el)return;versionEcoute++;sonsVoix.delete(id);
        el.pause();el.srcObject=null;el.remove();
        if(!sonsVoix.size && $('salonVoixEcoute'))$('salonVoixEcoute').hidden=true;
    }
    function fermerConversation() {
        generationConversation++;versionEcoute++;var ancienne=conversation;conversation=null;conversationPrete=false;microActif=false;microEnCours=false;
        if(ancienne)fermetureConversation=Promise.all([fermetureConversation,ancienne.fermer()]).catch(function(){});Array.from(sonsVoix.keys()).forEach(retirerSonVoix);
        if($('salonVoixEcoute'))$('salonVoixEcoute').hidden=true;if($('salonVoixReessayer'))$('salonVoixReessayer').hidden=true;if($('salonVoixDiagnosticResultat')){$('salonVoixDiagnosticResultat').hidden=true;statut('salonVoixDiagnosticResultat','');}if($('salonVoixDiagnostic'))$('salonVoixDiagnostic').disabled=false;statut('salonVoixStatut','');peindreMicro();
    }
    function demarrerConversation(s) {
        fermerConversation();
        if(!s || typeof s.creerCanalVoix!=='function' || !window.SalonVoix || !window.RTCPeerConnection || !window.crypto || !crypto.getRandomValues) {
            statut('salonVoixStatut','Conversation vocale indisponible sur cet appareil ou dans ce salon.');peindreMicro();return;
        }
        var generation=generationConversation, octets=new Uint8Array(16);crypto.getRandomValues(octets);
        var instance=Array.from(octets,function(n){return n.toString(16).padStart(2,'0');}).join('');
        statut('salonVoixStatut','Connexion vocale…');
        var voix=conversation=window.SalonVoix.creer({uid:s.uid,instance:instance,canal:s.creerCanalVoix(),
            obtenirServeurs:typeof s.obtenirServeursVoix==='function'?function(signal){return s.obtenirServeursVoix(signal);}:null,
            statut:function(etat,detail){
                if(generation!==generationConversation)return;
                if(etat==='pret'){conversationPrete=true;statut('salonVoixStatut','Micro coupé · écoute activée');}
                else if(etat==='micro-coupe'){microActif=false;statut('salonVoixStatut','Micro coupé · écoute activée');}
                else if(etat==='micro-actif'){microActif=true;statut('salonVoixStatut','Micro activé');}
                else if(etat==='micro-reconnexion'){microActif=true;statut('salonVoixStatut','Micro interrompu par l’appareil. Reconnexion automatique en cours ; vérifie ses autorisations si elle ne réussit pas.');}
                else if(etat==='capacite')statut('salonVoixStatut','Conversation vocale limitée à huit personnes.');
                else if(etat==='signalisation-interrompue' || etat==='erreur'){
                    var refuse=detail && (detail.code==='permission-denied' || detail.code==='unauthenticated');
                    statut('salonVoixStatut',refuse?'Communication vocale refusée par Firebase. Vérifie les règles du salon et la connexion au compte.':'Échange vocal momentanément interrompu. Nouvelle tentative en cours ; vérifie la connexion si cela persiste.');
                    $('salonVoixReessayer').hidden=false;
                }
                else if(etat==='connexion-impossible'){statut('salonVoixStatut','Les appareils n’ont pas pu établir de liaison audio. Certains réseaux nécessitent un relais vocal.');$('salonVoixReessayer').hidden=false;}
                else if(etat==='connecte'){$('salonVoixReessayer').hidden=true;statut('salonVoixStatut',microActif?'Micro activé · liaison vocale établie':'Micro coupé · écoute activée · liaison vocale établie');}
                else if(etat==='remplace'){fermerConversation();statut('salonVoixStatut','La conversation est active dans un autre onglet : le micro est coupé ici.');$('salonVoixReessayer').hidden=false;return;}
                peindreMicro();
            },
            audioRecu:function(id,flux){
                if(generation!==generationConversation)return;
                var el=sonsVoix.get(id), ancien=el && el.srcObject, pistes=flux.getAudioTracks(), anciennes=ancien && ancien.getAudioTracks();
                if(el && anciennes && pistes.length===anciennes.length && pistes.every(function(p,i){return p===anciennes[i];}))return;
                // Garder le même lecteur lors d'une renégociation préserve le
                // déblocage de lecture obtenu par un geste sur mobile.
                versionEcoute++;
                if(!el){el=document.createElement('audio');el.autoplay=true;el.playsInline=true;el.hidden=true;document.body.appendChild(el);sonsVoix.set(id,el);}
                el.srcObject=flux;el.muted=false;el.volume=1;
                var numero=el._salonLecture=(el._salonLecture||0)+1, lecture, fini=false;
                // Sur mobile play() peut rester indéfiniment en attente, sans
                // rejet : proposer aussi un geste explicite dans ce cas.
                var attenteLecture=setTimeout(function(){
                    if(!fini && generation===generationConversation && sonsVoix.get(id)===el && el._salonLecture===numero){$('salonVoixEcoute').hidden=false;statut('salonVoixStatut','Appuie sur « Activer l’écoute » si tu n’entends pas le groupe.');}
                },3000);
                try {lecture=el.play();} catch(e) {lecture=Promise.reject(e);}
                Promise.resolve(lecture).then(function(){fini=true;clearTimeout(attenteLecture);},function(e){fini=true;clearTimeout(attenteLecture);if(generation===generationConversation && sonsVoix.get(id)===el && el._salonLecture===numero && (!e || e.name!=='AbortError')){$('salonVoixEcoute').hidden=false;statut('salonVoixStatut','Appuie sur « Activer l’écoute » pour entendre le groupe.');}});
            },audioRetire:retirerSonVoix
        });
        fermetureConversation.then(function(){if(generation===generationConversation && voix===conversation)return voix.demarrer();}).catch(function(e){if(generation!==generationConversation)return;conversationPrete=false;conversation=null;statut('salonVoixStatut',e && e.code==='voice-device-limit'?'Quatre appareils de ce compte sont déjà en conversation. Ferme la voix sur un appareil puis réessaie.':'Connexion vocale indisponible. Vérifie les règles du salon puis réessaie.');$('salonVoixReessayer').hidden=false;peindreMicro();});
        peindreMicro();
    }
    window.salonReessayerVoix=function(){if(session)demarrerConversation(session);};
    window.salonReprendreEcoute=function(){
        var generation=generationConversation, version=++versionEcoute, elements=Array.from(sonsVoix.values()), bouton=$('salonVoixEcoute');
        if(!elements.length){if(bouton)bouton.hidden=true;return;}
        // play() doit être appelé directement pendant le geste utilisateur.
        // Sa promesse peut rester en attente tant qu'aucun média n'arrive.
        var tentatives=elements.map(function(el){el._salonLecture=(el._salonLecture||0)+1;try{return Promise.resolve(el.play());}catch(e){return Promise.reject(e);}}), termine=false;
        var timer=setTimeout(function(){
            if(!termine && generation===generationConversation && version===versionEcoute){bouton.hidden=false;statut('salonVoixStatut','Lecture en attente de son. Utilise « Vérifier la voix » pour diagnostiquer la liaison.');}
        },3000);
        Promise.all(tentatives).then(function(){
            termine=true;clearTimeout(timer);if(generation!==generationConversation || version!==versionEcoute)return;
            bouton.hidden=true;statut('salonVoixStatut',microActif?'Micro activé · lecture activée':'Micro coupé · lecture activée');
        },function(){
            termine=true;clearTimeout(timer);if(generation!==generationConversation || version!==versionEcoute)return;
            bouton.hidden=false;statut('salonVoixStatut','Lecture audio bloquée : appuie sur « Activer l’écoute » et vérifie le volume.');
        });
    };
    window.salonDiagnosticVoix=async function(){
        var bouton=$('salonVoixDiagnostic'), resultat=$('salonVoixDiagnosticResultat'), voix=conversation, generation=generationConversation;
        if(!bouton || !resultat)return;
        resultat.hidden=false;
        if(!voix || !conversationPrete || typeof voix.diagnostic!=='function'){statut('salonVoixDiagnosticResultat','La conversation vocale n’est pas prête sur cet appareil.');return;}
        bouton.disabled=true;statut('salonVoixDiagnosticResultat','Vérification pendant deux secondes : parlez tous les deux pendant le test.');
        try {
            var d=await voix.diagnostic();if(generation!==generationConversation || voix!==conversation)return;
            var message;
            if(d.signalisationErreur==='refus')message='Firebase refuse la communication vocale : les règles du salon doivent autoriser les présences et les signaux vocaux.';
            else if(d.signalisationErreur==='interrompue')message='La réception des présences ou des signaux vocaux est interrompue. Une nouvelle tentative est en cours.';
            else if(!d.participants)message='Aucune liaison vocale avec un autre appareil. Vérifie que l’autre personne a bien ouvert le salon.';
            else if(!d.connectes)message=d.enEchec?'La liaison audio entre appareils a échoué.':'La liaison audio entre appareils est encore en cours.';
            else if(!d.mesurablesReception)message='Liaison audio établie, mais la réception ne peut pas encore être mesurée. Demande à l’autre personne d’activer son micro et de parler.';
            else if(!d.reception)message='Liaison audio établie, mais aucune donnée vocale reçue pendant le test. Demande à l’autre personne d’activer son micro et de parler.';
            else if(Array.from(sonsVoix.values()).some(function(el){return el.paused || el.muted || el.volume===0;}))message='Des données vocales arrivent, mais la lecture semble bloquée. Appuie sur « Activer l’écoute » et vérifie le volume.';
            else message='Des données vocales arrivent et la lecture est activée. Si tu n’entends rien, vérifie le volume et le périphérique de sortie.';
            if(!d.connectes && d.participants && d.relais==='absent')message+=' Aucun relais TURN n’est configuré pour les réseaux qui en ont besoin.';
            if(!d.connectes && d.participants && d.relais==='indisponible')message+=' Le relais vocal n’est pas disponible ; la connexion directe reste tentée.';
            if(microActif && d.mesurablesEmission && !d.emission)message+=' Ton micro est activé, mais aucune donnée n’a été envoyée pendant le test : vérifie-le si tu parlais.';
            statut('salonVoixDiagnosticResultat',message);
        } catch(e) {if(generation===generationConversation)statut('salonVoixDiagnosticResultat','Impossible de vérifier la liaison sur ce navigateur.');}
        finally {if(generation===generationConversation)bouton.disabled=false;}
    };
    window.salonBasculerMicro=function(){
        if(!session || microEnCours)return;
        if(!conversation || !conversationPrete){demarrerConversation(session);return;}
        var voix=conversation,generation=generationConversation,activer=!microActif;microEnCours=true;peindreMicro();
        // Relancer la lecture pendant ce même geste, notamment sur mobile.
        window.salonReprendreEcoute();
        voix.micro(activer).then(function(actif){if(generation!==generationConversation || voix!==conversation)return;microActif=actif;},function(e){
            if(generation!==generationConversation)return;microActif=false;
            statut('salonVoixStatut',e && (e.name==='NotAllowedError' || e.name==='PermissionDeniedError')?'Micro refusé : autorise-le dans ton navigateur pour parler.':'Micro indisponible : vérifie ton appareil et réessaie.');
        }).finally(function(){if(generation===generationConversation){microEnCours=false;peindreMicro();}});
    };
    window.addEventListener('pagehide',fermerConversation);
    window.addEventListener('pageshow',function(e){if(e.persisted && session && $('salonEcran') && !$('salonEcran').hidden)demarrerConversation(session);});
    var protections = null, editionPartage = false;
    var fichesSalon = ['objectif','groupe','preferences','bilan'];
    function salonLimiteTexte(id,fr) {
        var en={focusOptNotif:'In a room, choose the end signal under Preferences. Personal Pomodoro voice announcements and notifications are not used.',focusVoixActive:'The room uses its own end signal: personal Pomodoro voice announcements do not play in the room.',focusOptAuto:'The shared timer does not automatically move to the next phase.'};
        var originals={focusOptNotif:'Dans le salon, choisis le signal de fin dans Préférences. L’annonce vocale et la notification Pomodoro ne sont pas utilisées.',focusVoixActive:'Le salon utilise son propre signal de fin : les annonces vocales du Pomodoro personnel ne s’y déclenchent pas.',focusOptAuto:'Le minuteur commun ne passe pas automatiquement à la phase suivante.'};
        return salonEn() ? (en[id] || fr) : (originals[id] || fr);
    }
    function salonLibellesFiches() {
        return salonEn() ? {objectif:'Goal',groupe:'Group',preferences:'Preferences',bilan:'Summary'} : {objectif:'Objectif',groupe:'Groupe',preferences:'Préférences',bilan:'Bilan'};
    }
    function salonDescriptionsFiches() {
        return salonEn() ? {objectif:'Set your intention for this session.',groupe:'Find the people and tools in your room.',preferences:'Personalise your experience at your own pace.',bilan:'Celebrate the time you have shared.'} : {objectif:'Définis ton intention pour cette séance.',groupe:'Retrouve les personnes et les outils de votre salon.',preferences:'Personnalise ton expérience, à ton rythme.',bilan:'Célèbre le temps que vous avez partagé.'};
    }
    function salonTraduireFiches() {
        var labels=salonLibellesFiches(), descriptions=salonDescriptionsFiches();
        fichesSalon.forEach(function(nom) {
            var onglet=document.querySelector('[data-reunion-onglet="'+nom+'"] button span');
            var page=document.querySelector('#focusReglages [data-page="reunion-'+nom+'"] .focus-page-titre');
            if(onglet) onglet.textContent=labels[nom];
            if(page) { var h=page.querySelector('h2'), p=page.querySelector('p'); if(h)h.textContent=labels[nom]; if(p)p.textContent=descriptions[nom]; }
        });
    }
    function installerFiches() {
        var menu=document.querySelector('#focusReglages .focus-tiroir-liste');
        var contenu=document.querySelector('#focusReglages .focus-tiroir-contenu');
        var labels=salonLibellesFiches(), descriptions=salonDescriptionsFiches();
        var icones={objectif:'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4',groupe:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 4a4 4 0 0 1 0 7M20 21v-2a4 4 0 0 0-2.5-3.7',preferences:'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4',bilan:'M12 3a9 9 0 1 0 9 9h-9V3ZM15 3.5V9h5.5A9 9 0 0 0 15 3.5Z'};
        // Les fonctions propres au minuteur individuel ne sont pas présentées
        // comme actives sur le minuteur commun.
        [['focusOptNotif','Dans le salon, choisis le signal de fin dans Préférences. L’annonce vocale et la notification Pomodoro ne sont pas utilisées.'],['focusVoixActive','Le salon utilise son propre signal de fin : les annonces vocales du Pomodoro personnel ne s’y déclenchent pas.'],['focusOptAuto','Le minuteur commun ne passe pas automatiquement à la phase suivante.']].forEach(function(info){
            var input=$(info[0]);if(!input)return;var label=input.closest('label');if(!label || label.nextElementSibling && label.nextElementSibling.classList.contains('salon-limite-reglage'))return;
            var note=document.createElement('p');note.className='salon-limite-reglage';note.dataset.limiteReglage=info[0];note.textContent=salonLimiteTexte(info[0],info[1]);note.setAttribute('aria-label',note.textContent);label.after(note);
        });
        fichesSalon.forEach(function(nom){
            var id='reunion-'+nom, carte=document.querySelector('[data-salon-fiche="'+nom+'"]');
            if(!carte || document.querySelector('#focusReglages [data-page="'+id+'"]'))return;
            if(FOCUS_ONGLETS.indexOf(id)<0)FOCUS_ONGLETS.push(id);
            var li=document.createElement('li');li.dataset.reunionOnglet=nom;li.hidden=true;
            var bouton=document.createElement('button');bouton.type='button';bouton.className='focus-tiroir-item';bouton.dataset.onglet=id;
            var icone=document.createElementNS('http://www.w3.org/2000/svg','svg');icone.setAttribute('class','salon-menu-icone');icone.setAttribute('aria-hidden','true');icone.setAttribute('viewBox','0 0 24 24');icone.setAttribute('fill','none');icone.setAttribute('stroke','currentColor');icone.setAttribute('stroke-width','1.7');icone.setAttribute('stroke-linecap','round');icone.setAttribute('stroke-linejoin','round');var trace=document.createElementNS('http://www.w3.org/2000/svg','path');trace.setAttribute('d',icones[nom]);icone.appendChild(trace);
            var texte=document.createElement('span');texte.textContent=labels[nom];bouton.appendChild(icone);bouton.appendChild(texte);
            bouton.addEventListener('click',function(){focusChoisirOnglet(id);});li.appendChild(bouton);menu.appendChild(li);
            var page=document.createElement('section');page.className='focus-tiroir-page salon-reglage-page';page.dataset.page=id;page.hidden=true;
            var titre=document.createElement('div');titre.className='focus-page-titre';var h=document.createElement('h2');h.textContent=labels[nom];titre.appendChild(h);var sousTitre=document.createElement('p');sousTitre.textContent=descriptions[nom];titre.appendChild(sousTitre);page.appendChild(titre);
            carte.hidden=false;page.appendChild(carte);contenu.appendChild(page);
        });
    }
    function protegerReglages(invite) {
        var ids=['focusDureeSeances','focusDureeFocus','focusDureeShort','focusDureeLong'];
        if (!protections) {
            var boutons=Array.from(document.querySelectorAll('#focusReglages .focus-seances-haut .focus-stepper button'));
            var champs=ids.map($).filter(Boolean).concat(boutons);
            var onglets=Array.from(document.querySelectorAll('#focusReglages [data-onglet="salon"],#focusReglages [data-onglet="statistiques"]')).map(function(e){return e.closest('li');});
            protections={champs:champs.map(function(e){return {el:e,disabled:e.disabled};}),onglets:onglets.map(function(e){return {el:e,hidden:e.hidden};})};
        }
        var actif=!!(session && (!$('salonEcran').hidden || editionPartage));
        document.body.classList.toggle('salon-actif',actif);
        protections.champs.forEach(function(x){propriete(x.el,'disabled',actif?true:x.disabled);});
        propriete($('focusDureesPersonnelles'),'hidden',actif);
        propriete($('salonReglagesMinuteur'),'hidden',!actif || invite);
        protections.onglets.forEach(function(x){propriete(x.el,'hidden',actif?true:x.hidden);});
        document.querySelectorAll('#focusReglages [data-reunion-onglet]').forEach(function(e){propriete(e,'hidden',!actif);});
    }
    var choisirOngletPersonnel=focusChoisirOnglet;
    focusChoisirOnglet=function(id) {
        var actif=contexteSalon();
        if(actif && (id==='statistiques' || (id==='salon' && !editionPartage))) return;
        if(!actif && id.indexOf('reunion-')===0)return;
        var changement=focusOngletCourant!==id, resultat=choisirOngletPersonnel.apply(this,arguments);
        if(changement && id==='minuteur' && actif && session.role==='hote')remplirDureesSalon();
        if(changement && id.indexOf('reunion-')===0) {
            var contenu=document.querySelector('#focusReglages .focus-tiroir-contenu');contenu.scrollTop=0;
            // Certains navigateurs restaurent l'ancienne position après le changement de page.
            requestAnimationFrame(function(){if(focusOngletCourant===id)contenu.scrollTop=0;});
        }
        return resultat;
    };
    window.salonOuvrirFiche=function(nom) {
        if(!session || fichesSalon.indexOf(nom)<0)return;
        if($('focusReglages').hidden)focusBasculerReglages();
        focusChoisirOnglet('reunion-'+nom);
    };
    window.salonOuvrirReglages=function() { if(!session)return;focusBasculerReglages();if(!$('focusReglages').hidden)focusChoisirOnglet('themes'); };
    window.salonOuvrirTaches=function() { if(session)focusBasculerTaches(); };
    window.salonOuvrirSons=function() { if(session)focusBasculerSons(); };
    function quitterVueSalon() {
        if(!session)return;
        editionPartage=false;fermerConversation();
        try { var memo=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_session')||'{}'); memo.masque=true; sessionStorage.setItem('studyPlanIB_salon_session',JSON.stringify(memo)); } catch(e) {}
        $('salonEcran').hidden=true;$('salonRaccourci').hidden=false;
        if (location.hash.indexOf('#salon=')===0) adresseSalon(null);
        $('salonFormTitre').textContent=salonTexte('Créer un salon','Create a room');$('salonCreer').hidden=false;$('salonMajPartage').hidden=true;$('salonRetour').hidden=true;$('salonNom').disabled=false;
        protegerReglages(session.role==='invite');
        if(focusOngletCourant.indexOf('reunion-')===0)focusChoisirOnglet('themes');
        focusFermer('focusReglages');focusPeindreParametres();chronoChargerReglagesVoix();
    }
    // Une navigation directe hors Pomodoro doit elle aussi quitter la vue du
    // salon, sans quitter la session ni envoyer les réglages personnels.
    var naviguerPersonnel=window.navigateTo;
    if(typeof naviguerPersonnel==='function')window.navigateTo=function(page){
        if(page!=='pomodoro' && session && (!$('salonEcran').hidden || editionPartage))quitterVueSalon();
        return naviguerPersonnel.apply(this,arguments);
    };
    window.salonMasquer=function(){if(!session)return;quitterVueSalon();focusMaison();};
    window.salonBasculerAstuce=function(){if(!session)return;var el=$('salonAstuce');el.hidden=!el.hidden;$('salonBtnAstuce').classList.toggle('is-on',!el.hidden);if(salle && salle.chrono)el.textContent=focusTr(salle.chrono.mode==='short'?'focus.tipShort':salle.chrono.mode==='long'?'focus.tipLong':'focus.tipFocus',FOCUS_ASTUCES[salle.chrono.mode]||'');};
    window.salonFermerMini=function(){ $('salonPipLocal').hidden=true;if(miniSalon&&!miniSalon.closed)miniSalon.close();miniSalon=null; };
    window.salonMiniLecteur=function(){
        if(!session)return;
        if((miniSalon&&!miniSalon.closed)||!$('salonPipLocal').hidden){window.salonFermerMini();return;}
        if(window.documentPictureInPicture && documentPictureInPicture.requestWindow){
            documentPictureInPicture.requestWindow({width:384,height:216}).then(function(w){
                if(!session){w.close();return;}miniSalon=w;w.document.open();w.document.write(focusPipHtml());w.document.close();
                var b=w.document.getElementById('pipPlay');if(b)b.onclick=function(){if(session && session.role==='hote')window.salonBasculer();};
                w.addEventListener('pagehide',function(){miniSalon=null;});peindre();
            }).catch(function(){$('salonPipLocal').hidden=false;peindre();});
        }else {$('salonPipLocal').hidden=false;peindre();}
    };
    function peindreMini(c){
        var temps=focusTexte(c.restant), hote=session.role==='hote';
        statut('salonPipTemps',temps);propriete($('salonPipPlay'),'hidden',!hote);statut('salonPipPlay',c.running?'❚❚':'▶');
        if(miniSalon&&!miniSalon.closed){var doc=miniSalon.document,t=doc.getElementById('pipTime'),b=doc.getElementById('pipPlay'),scene=doc.getElementById('pipScene');
            if(t)t.textContent=temps;if(b){b.style.display=hote?'flex':'none';var play=b.querySelector('.pip-ico-play'),pause=b.querySelector('.pip-ico-pause');if(play)play.style.display=c.running?'none':'block';if(pause)pause.style.display=c.running?'block':'none';b.setAttribute('aria-label',c.running?'Pause':salonTexte('Démarrer','Start'));}
            if(scene)scene.style.backgroundImage=$('salonDecor').style.backgroundImage;
        }
    }
    function resumeSelection() {
        var selection=document.querySelectorAll('[name="salonPartage"]:checked').length;
        statut('salonSelectionResume', selection ? (salonEn() ? selection+' additional item'+(selection===1?'':'s')+' shared alongside the timer.' : selection+' élément'+(selection>1?'s':'')+' partagé'+(selection>1?'s':'')+' en plus du chrono.') : salonTexte('Aucun élément supplémentaire partagé.', 'No additional items shared.'));
    }
    function etatPersonnel() {
        var r = focusLireReglages(), f = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
        return { theme: f && f.id !== 'personnel-local' ? f.id : '', themeLocal: f ? f.id : '', durees: focusDurees(),
            horloge: { police:r.police, taille:r.taille },
            sons: Array.isArray(focusAmbianceChoisie) ? focusAmbianceChoisie.filter(function(id){return !!focusSonParId(id);}) : [],
            musique: playlistChoisie || { nom:'', sons:[] },
            citation: { visible:r.citation, texte:focusCitationDuJour() } };
    }
    // Le lecteur Studyplan joue les playlists comme un ensemble de sons.
    var jouerListe = focusJouerListe;
    focusJouerListe = function (liste) {
        if(contexteSalon()){var m={nom:coeur.texte(liste && liste.nom,40),sons:(liste && liste.sons || []).filter(focusSonParId).slice(0,20)};local.musique=m;audioAutorise=true;choisirPortee(['musique']);return;}
        playlistChoisie = { nom:coeur.texte(liste && liste.nom,40), sons:(liste && liste.sons || []).slice(0,20) };
        return jouerListe.apply(this, arguments);
    };
    function selectionPartagee() {
        var source=contexteSalon()?sourceEffectiveSalon():etatPersonnel();
        var p=coeur.contenus(options(),source);
        // Les salons créés restent compatibles avec les anciennes règles ;
        // l'objectif partagé de séances n'est ajouté qu'à l'application explicite.
        if(p.durees){
            var existant=session && salle && salle.partage && salle.partage.durees;
            if(existant && existant.seances!==undefined)p.durees.seances=existant.seances;
            else delete p.durees.seances;
        }
        return p;
    }
    // Les mêmes commandes visuelles sont réutilisées, mais leurs valeurs et
    // écritures sont isolées du Pomodoro personnel pendant le salon.
    function contexteSalon(){return !!(session && local && reglagesSalon && ((!$('salonEcran').hidden) || editionPartage));}
    var focusLirePersonnel=focusLireReglages, focusEcrirePersonnel=focusEcrireReglages, poserFondPersonnel=focusPoserFond;
    var marquerThemesPersonnel=focusMarquerThemes, focusSonActifPersonnel=focusSonActif, volumePersonnel=focusVolume;
    var reglerVolumePersonnel=focusReglerVolume, choisirSonPersonnel=focusChoisirSon, pauseSonPersonnel=focusPauseSon, reinitSonPersonnel=focusReinitSon;
    var lireListesPersonnel=focusLireListes, sauverListesPersonnel=focusSauverListes;
    function sauvegarderSalonLocal(){
        if(!session || !local)return;
        try{sessionStorage.setItem('studyPlanIB_salon_local_'+session.id+'_'+(session.uid||''),JSON.stringify({local:local,reglages:reglagesSalon,voix:voixSalon,priorites:prioritesSalon,volumes:volumesSalon,listes:listesSalon,portee:porteeSalon}));}catch(e){}
    }
    function sourceEffectiveSalon(){
        var choix=coeur.autorisations(salle && salle.options), p=coeur.contenus(choix,salle && salle.partage||{}), r=Object.assign({},local);
        if(choix.theme && !prioritesSalon.theme)r.theme=p.theme;
        if(choix.horloge && !prioritesSalon.horloge)r.horloge=p.horloge;
        if(choix.citations && !prioritesSalon.citations)r.citation=p.citation;
        if(choix.sons && !prioritesSalon.sons)r.sons=p.sons;
        if(choix.musique && !prioritesSalon.musique)r.musique=p.musique;
        if(choix.minuteur)r.durees=p.durees;
        return r;
    }
    function volumeSonSalon(id){return volumesSalon[id]==null?volumePersonnel(id):volumesSalon[id];}
    function rafraichirSalon(){if(session && salle)peindre();}
    function programmerPartage(){
        if(timerPartage)clearTimeout(timerPartage);
        timerPartage=setTimeout(diffuserSalon,160);
    }
    function diffuserSalon(){
        timerPartage=null;var s=session;if(!s || !salle || s.role!=='hote')return;
        if(envoiPartage || occupe){programmerPartage();return;}
        var types=Object.keys(enAttentePartage);if(!types.length)return;
        if(!connecte){types.forEach(function(k){prioritesSalon[k]=true;});sauvegarderSalonLocal();rafraichirSalon();statut('salonMessage','Changements en attente de reconnexion.');return;}
        var opts=coeur.autorisations(salle.options), p=coeur.contenus(opts,salle.partage||{});
        types.forEach(function(k){opts[k]=true;p[k==='citations'?'citation':k]=enAttentePartage[k];delete enAttentePartage[k];prioritesSalon[k]=false;});
        envoiPartage=true;envoyer({options:opts,partage:p}).then(function(ok){
            if(session!==s)return;envoiPartage=false;
            if(!ok){types.forEach(function(k){if(!(k in enAttentePartage))prioritesSalon[k]=true;});sauvegarderSalonLocal();peindre();statut('salonMessage','Changement non partagé. Vérifie la connexion puis réessaie.');return;}
            if(Object.keys(enAttentePartage).length)programmerPartage();
        });
    }
    function appliquerPortee(types, partage){
        if(!session || !local)return;
        types.forEach(function(k){
            // Une photo importée n'est jamais envoyée au groupe.
            if(k==='theme' && local.themeLocal==='personnel-local'){
                prioritesSalon.theme=true;statut('salonMessage','Ta photo personnelle reste uniquement sur ton appareil.');return;
            }
            if(partage && session.role==='hote'){
                prioritesSalon[k]=false;
                enAttentePartage[k]=k==='theme'?local.theme:local[k==='citations'?'citation':k];
            }else prioritesSalon[k]=true;
        });
        sauvegarderSalonLocal();rafraichirSalon();
        if(partage && Object.keys(enAttentePartage).length)programmerPartage();
    }
    function choisirPortee(types){
        if(!session)return;
        if(session.role!=='hote'){appliquerPortee(types,false);return;}
        if(porteeSalon!==null){appliquerPortee(types,porteeSalon);return;}
        filePortee.push(types);var d=$('salonChoixPartage');
        if(!d.open)d.showModal();
    }
    window.salonChoisirPortee=function(partage){
        if(!session)return;porteeSalon=!!partage;var d=$('salonChoixPartage');if(d.open)d.close();
        var liste=filePortee.slice();filePortee=[];liste.forEach(function(types){appliquerPortee(types,porteeSalon);});sauvegarderSalonLocal();
        if(contexteSalon())focusPeindreParametres();
    };
    focusLireReglages=function(){
        if(!contexteSalon())return focusLirePersonnel();
        var r=Object.assign({},reglagesSalon), choix=coeur.autorisations(salle && salle.options), p=coeur.contenus(choix,salle && salle.partage||{});
        if(choix.horloge && !prioritesSalon.horloge && p.horloge){r.police=p.horloge.police;r.taille=p.horloge.taille;}
        if(choix.citations && !prioritesSalon.citations && p.citation)r.citation=p.citation.visible;
        return r;
    };
    focusEcrireReglages=function(r){
        if(!contexteSalon())return focusEcrirePersonnel(r);
        var ancien=focusLireReglages(), prochain=focusNormaliserReglages(r), types=[];
        if(ancien.police!==prochain.police || ancien.taille!==prochain.taille)types.push('horloge');
        if(ancien.citation!==prochain.citation || ancien.citationCategorie!==prochain.citationCategorie || ancien.citationPersonnelle!==prochain.citationPersonnelle)types.push('citations');
        reglagesSalon=prochain;local.horloge={police:prochain.police,taille:prochain.taille};
        var ancienPrioriteCitation=prioritesSalon.citations;prioritesSalon.citations=true;local.citation={visible:prochain.citation,texte:focusCitationDuJour()};prioritesSalon.citations=ancienPrioriteCitation;
        sauvegarderSalonLocal();if(types.length || session.role==='hote' && porteeSalon===null)choisirPortee(types);else rafraichirSalon();
    };
    focusPoserFond=function(index,immediat){
        if(!contexteSalon())return poserFondPersonnel(index,immediat);
        if(!FOCUS_FONDS[index])return;var f=FOCUS_FONDS[index];if(f.remplacePar)f=FOCUS_FONDS[focusIndexParId(f.remplacePar)];if(!f)return;
        local.themeLocal=f.id;local.theme=f.id==='personnel-local'?'':f.id;choisirPortee(['theme']);
    };
    focusMarquerThemes=function(){
        marquerThemesPersonnel();if(!contexteSalon())return;
        var id=sourceEffectiveSalon().theme || local.themeLocal;
        document.querySelectorAll('#focusThemesCorps [data-index]').forEach(function(t){var f=FOCUS_FONDS[Number(t.getAttribute('data-index'))],on=!!f && f.id===id;t.classList.toggle('is-on',on);t.setAttribute('aria-pressed',String(on));});
    };
    focusSonActif=function(id){if(!contexteSalon())return focusSonActifPersonnel(id);var src=sourceEffectiveSalon();return (src.sons||[]).indexOf(id)>=0 || !!(src.musique && (src.musique.sons||[]).indexOf(id)>=0);};
    focusVolume=function(id){return contexteSalon()?volumeSonSalon(id):volumePersonnel(id);};
    focusReglerVolume=function(id,valeur){if(!contexteSalon())return reglerVolumePersonnel(id,valeur);volumesSalon[id]=Math.min(1,Math.max(0,Number(valeur)||0));if(lecteurs[id])lecteurs[id].volume=volumesSalon[id]*volumeSalon;sauvegarderSalonLocal();if(session.role==='hote' && porteeSalon===null)choisirPortee([]);};
    focusChoisirSon=function(id){
        if(!contexteSalon())return choisirSonPersonnel(id);if(!focusSonParId(id))return;
        var selection=(sourceEffectiveSalon().sons||[]).slice(),i=selection.indexOf(id);if(i>=0)selection.splice(i,1);else selection.push(id);
        local.sons=selection;audioAutorise=true;choisirPortee(['sons']);focusPeindreSons();
    };
    focusPauseSon=function(){if(!contexteSalon())return pauseSonPersonnel();audioAutorise=!audioAutorise;if(!audioAutorise)stopperAudio();rafraichirSalon();focusPeindreSons();};
    focusReinitSon=function(){if(!contexteSalon())return reinitSonPersonnel();local.sons=[];local.musique={nom:'',sons:[]};choisirPortee(['sons','musique']);focusPeindreSons();};
    focusLireListes=function(){return contexteSalon()?listesSalon:lireListesPersonnel();};
    focusSauverListes=function(listes){if(!contexteSalon())return sauverListesPersonnel(listes);listesSalon=listes.slice(0,24);sauvegarderSalonLocal();};
    var voixActivePersonnel=chronoVoixActive, voixVolumePersonnel=chronoVoixVolume, sauverVoixPersonnel=chronoSauverReglagesVoix, choisirVoixPersonnel=chronoChoisirVoix;
    chronoVoixActive=function(){return contexteSalon()?voixSalon.active:voixActivePersonnel();};
    chronoVoixVolume=function(){return contexteSalon()?voixSalon.volume:voixVolumePersonnel();};
    chronoSauverReglagesVoix=function(){if(!contexteSalon())return sauverVoixPersonnel();voixSalon={active:$('focusVoixActive').checked,volume:Math.max(0,Math.min(1,Number($('focusVoixVolume').value)/100))};sauvegarderSalonLocal();if(session.role==='hote' && porteeSalon===null)choisirPortee([]);};
    chronoChoisirVoix=function(type){if(!contexteSalon())return choisirVoixPersonnel(type);chronoChargerReglagesVoix();};
    var choisirOptionPersonnel=focusChoisirOption;
    focusChoisirOption=function(cle,actif){
        if(!contexteSalon() || cle!=='notif')return choisirOptionPersonnel(cle,actif);
        var s=session;
        if(!actif || typeof Notification==='undefined' || Notification.permission==='denied'){
            focusMajReglage('notif',false);focusPeindre();return;
        }
        if(Notification.permission==='granted'){focusMajReglage('notif',true);focusPeindre();return;}
        Promise.resolve(Notification.requestPermission()).then(function(reponse){if(session!==s || !contexteSalon())return;focusMajReglage('notif',reponse==='granted');focusPeindre();},function(){if(session===s && contexteSalon()){focusMajReglage('notif',false);focusPeindre();}});
    };
    // Importer/supprimer modifierait la photo personnelle dans IndexedDB.
    // Ces deux actions restent disponibles hors salon ; une photo déjà présente
    // peut toujours être choisie localement dans le salon.
    var importerPhotoPersonnel=focusPersonnelChoisir, supprimerPhotoPersonnel=focusPersonnelSupprimer;
    focusPersonnelChoisir=function(input){if(!contexteSalon())return importerPhotoPersonnel(input);if(input)input.value='';focusPersonnelStatut('Pour préserver ta photo personnelle, importe une photo hors du salon.');};
    focusPersonnelSupprimer=function(){if(!contexteSalon())return supprimerPhotoPersonnel();focusPersonnelStatut('Ta photo personnelle ne peut pas être supprimée depuis le salon.');};
    function erreur(e) {
        if (!navigator.onLine) return 'Connexion interrompue. Réessaie quand le réseau revient.';
        if (e && e.code === 'auth-required') return 'Connecte-toi à ton compte Google pour créer ou reprendre ton salon.';
        if (e && e.code === 'auth/operation-not-allowed') return 'La connexion anonyme doit être activée pour les invités.';
        if (e && e.code === 'room-locked') return 'Ce salon est verrouillé : les nouvelles entrées sont suspendues.';
        if (e && e.code === 'clock-unavailable') return 'Impossible de synchroniser l’heure du salon. Vérifie ta connexion.';
        if (e && (e.code === 'room-closed' || e.code === 'not-found' || e.code === 'removed')) return 'Ce salon est fermé, expiré ou introuvable.';
        if (e && e.code === 'revision-conflict') return 'Le salon a changé. Attends la synchronisation puis réessaie.';
        if (e && e.code === 'permission-denied') return 'Accès refusé. Le service du salon doit être configuré ou ce lien n’est plus valide.';
        return 'Impossible de joindre le salon pour le moment. Réessaie.';
    }
    function pret() {
        if (!$('salonCreer')) return;
        isolerEcranSalon();
        var actif = !!(transport && typeof transport.creer === 'function' && typeof transport.rejoindre === 'function');
        $('salonCreer').disabled = !actif;
        statut('salonStatutCreation', actif ? '' : 'Le service de salon n’est pas encore activé.');
        $('salonBadge').textContent = actif ? salonTexte('Version d’essai','Trial version') : salonTexte('En préparation','Coming soon');
        if (invitation) {
            var dialog=$('salonInvitation');
            // Le dialogue doit être visible avant d'ouvrir la page Pomodoro.
            if (dialog && dialog.parentNode !== document.body) document.body.appendChild(dialog);
            if (reprise && reprise.role === 'invite') $('salonPseudo').value=coeur.texte(reprise.pseudo,30);
            // Présenter le salon derrière la carte avant de demander le pseudo.
            ouvrirPomodoro();adresseSalon(invitation);$('salonEcran').hidden=false;$('salonEcran').classList.add('salon-attente-invitation');
            $('salonTitre').textContent=salonTexte('Salon focus','Focus room');$('salonPhase').textContent='Concentration';$('salonTemps').textContent='--:--';
            decor((FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).id,true);
            if (dialog && !dialog.open) dialog.showModal();
            if (!actif) { $('salonRejoindreBouton').disabled=true; statut('salonInvitationStatut','Le service de salon n’est pas encore activé.'); }
            else if (typeof transport.reprendre==='function') verifierOrganisateur();
            else formulaireInvite();
            if (actif && typeof transport.apercu==='function') {
                var idApercu=invitation;
                transport.apercu(idApercu).then(function(data){
                    if(invitation!==idApercu || session || !data)return;
                    $('salonTitre').textContent=coeur.texte(data.nom,60);
                    try {var c=coeur.temps(data.chrono,data.maintenant);$('salonTemps').textContent=focusTexte(c.restant);statut('salonPhase',({focus:'Concentration',short:'Pause courte',long:'Pause longue'})[c.mode]);}catch(e){}
                    var selection=coeur.autorisations(data.options), part=coeur.contenus(selection,data.partage||{});
                    if(selection.theme && part.theme)decor(part.theme,false);
                    $('salonCitation').textContent=selection.citations && part.citation && part.citation.visible?part.citation.texte:'';
                }).catch(function(){if(invitation===idApercu && !session)statut('salonInvitationStatut','Aperçu indisponible. Tu peux essayer de rejoindre.');});
            }
        }
    }
    function formulaireInvite() {
        verifierHote=false;statut('salonInvitationTitre','Rejoins le salon');
        statut('salonInvitationDescription','Choisis le nom que les autres verront dans le salon. Tu peux rejoindre sans compte.');
        $('salonPseudo').hidden=false;$('salonPseudo').required=true;$('salonPseudoLabel').hidden=false;
        statut('salonRejoindreBouton','Entrer dans le salon');$('salonRejoindreBouton').disabled=false;$('salonInvitationOrganisateur').hidden=false;$('salonInvitationInvite').hidden=true;statut('salonInvitationStatut','');
    }
    function verifierOrganisateur() {
        if(!invitation || occupe || !transport || typeof transport.reprendre!=='function')return;
        var id=invitation, hoteConnu=!!(reprise && reprise.role==='hote');verifierHote=true;occupe=true;
        statut('salonInvitationTitre','Connexion au salon');statut('salonInvitationDescription','Vérification de ton accès…');
        $('salonPseudo').hidden=true;$('salonPseudo').required=false;$('salonPseudoLabel').hidden=true;
        statut('salonRejoindreBouton','Vérification…');$('salonRejoindreBouton').disabled=true;$('salonInvitationOrganisateur').hidden=true;$('salonInvitationInvite').hidden=true;statut('salonInvitationStatut','');
        Promise.resolve().then(function(){return transport.reprendre(id,reprise && reprise.identite);}).then(function(s){
            if(invitation!==id)return;occupe=false;invitation=null;reprise=null;verifierHote=false;$('salonInvitation').close();ouvrirPomodoro();commencer(s,null,'');
        }).catch(function(e){
            if(invitation!==id)return;occupe=false;
            if(!hoteConnu && e && (e.code==='auth-required' || e.code==='permission-denied')) { formulaireInvite();return; }
            statut('salonInvitationTitre',hoteConnu?'Reprendre ton salon':'Vérifier ton accès');
            statut('salonInvitationDescription',hoteConnu?'Reconnecte-toi pour retrouver ton salon et son minuteur.':'La vérification n’a pas abouti. Réessaie avant de rejoindre.');
            statut('salonRejoindreBouton','Réessayer');$('salonRejoindreBouton').disabled=false;$('salonInvitationInvite').hidden=!hoteConnu;statut('salonInvitationStatut',erreur(e));
        });
    }
    window.salonChoisirInvite=function(){if(!invitation || occupe)return;reprise=null;formulaireInvite();};
    window.salonVerifierOrganisateur=function(){if(!invitation || occupe)return;reprise={id:invitation,role:'hote'};verifierOrganisateur();};
    function init() {
        if (!window.__STUDYPLAN_READY) { setTimeout(init, 80); return; }
        document.querySelectorAll('[name="salonPartage"]').forEach(function(e){e.addEventListener('change',resumeSelection);});
        installerFiches();resumeSelection();
        if (repriseMasquee) { if($('salonRaccourci').parentNode!==document.body)document.body.appendChild($('salonRaccourci')); $('salonRaccourci').hidden=false; }
        $('salonMessagerie').addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();window.salonFermerMessages();}});
        $('salonChoixPartage').addEventListener('cancel',function(e){e.preventDefault();window.salonChoisirPortee(false);});
        $('salonLienCarte').addEventListener('cancel',function(event){event.preventDefault();window.salonFermerLien();});
        $('salonInvitation').addEventListener('cancel',function(event){event.preventDefault();window.salonAnnulerInvitation();});
        pret();
    }
    setTimeout(init,0);
    function commencer(s, initial, pseudo) {
        if (!s || !/^[a-f0-9]{48}$/.test(s.id) || ['hote','invite'].indexOf(s.role) < 0 || typeof s.maintenant !== 'function' || typeof s.observer !== 'function' || typeof s.modifier !== 'function' || typeof s.quitter !== 'function' || typeof s.fermer !== 'function') throw new Error('Session invalide');
        var reglagesDepart=focusLireReglages(), localDepart=initial || etatPersonnel(), listesDepart=focusLireListes(), voixDepart={active:chronoVoixActive(),volume:chronoVoixVolume()};
        session = s;
        // L'historique des salons planifiés ne doit jamais gêner l'entrée.
        window.dispatchEvent(new CustomEvent('studyplan:salon-rejoint',{detail:{id:s.id,uid:s.uid,identite:s.identite}}));
        reglagesSalon=focusNormaliserReglages(reglagesDepart);voixSalon=voixDepart;prioritesSalon={};volumesSalon={};listesSalon=listesDepart.slice();porteeSalon=null;filePortee=[];enAttentePartage={};envoiPartage=false;clearTimeout(timerPartage);
        try { var memoSalon=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_local_'+s.id+'_'+(s.uid||''))||'null');if(memoSalon){if(memoSalon.local)localDepart=memoSalon.local;if(memoSalon.reglages)reglagesSalon=focusNormaliserReglages(memoSalon.reglages);if(memoSalon.voix)voixSalon=memoSalon.voix;prioritesSalon=memoSalon.priorites||{};volumesSalon=memoSalon.volumes||{};if(Array.isArray(memoSalon.listes))listesSalon=memoSalon.listes;porteeSalon=typeof memoSalon.portee==='boolean'?memoSalon.portee:null;}} catch(e) {}
        if(s.role==='hote')try {localStorage.setItem('studyPlanIB_salon_hote',JSON.stringify({id:s.id,jusqua:Date.now()+12*60*60*1000}));} catch(e) {}
        adresseSalon(s.id);$('salonEcran').classList.remove('salon-attente-invitation');
        try { sessionStorage.setItem('studyPlanIB_salon_session',JSON.stringify({id:s.id,role:s.role,identite:s.identite||'',pseudo:coeur.texte(pseudo,30)})); } catch(e) {}
        local = localDepart; salle = null; connecte = false; fondMontre = ''; signatureGroupe=''; signatureParticipants=''; finObservee=0; signalees={}; signatureCompteurSalon='';
        try {var historique=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_seances_'+s.id)||'[]');seancesObservees=Array.isArray(historique)?historique.filter(function(x){return x && Number.isFinite(x.fin) && Number.isFinite(x.secondes);}).slice(-100):[];} catch(e){seancesObservees=[];} partageInitialise=false; fileMembre=Promise.resolve();
        editionPartage=false;
        $('salonObjectif').value=''; $('salonObjectifFait').checked=false; $('salonObjectifPartager').checked=false;
        try { var obj=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_objectif_'+s.id)||'{}'); $('salonObjectif').value=coeur.texte(obj.texte,160); $('salonObjectifFait').checked=obj.fait===true; } catch(e) {}
        $('salonVolume').value=Math.round(volumeSalon*100); $('salonVolumeValeur').textContent=Math.round(volumeSalon*100)+' %';
        $('salonDiscret').checked=discret; $('salonSignal').value=signalFin; $('salonSignalVisuel').hidden=true;
        // Un minuteur personnel actif est explicitement mis en pause pour ne pas
        // laisser deux sessions et deux annonces tourner en parallèle.
        var minuteurPersonnelPause = !!focusEtat.running;
        if (minuteurPersonnelPause) focusPause();
        sonsPersonnels = Object.keys(focusLecteurs).filter(focusSonActifPersonnel);
        focusCouperSon();
        if (typeof focusFermer === 'function') focusFermer('focusReglages');
        $('salonEcran').hidden = false; $('salonRaccourci').hidden = true;if($('salonRaccourci').parentNode!==document.body)document.body.appendChild($('salonRaccourci'));
        protegerReglages(s.role==='invite');focusPeindreParametres();chronoChargerReglagesVoix();
        $('salonLienAffiche').value=coeur.lienInvitation(document.baseURI,s.id);
        if(initial && s.role==='hote')ouvrirLien();else window.salonFermerLien();
        statut('salonLienStatut','');statut('salonGroupePartageStatut','');
        $('salonCommandes').hidden = session.role !== 'hote';$('salonPipInvite').hidden=false;
        $('salonAttente').hidden = session.role === 'hote';
        $('salonReglages').hidden = session.role !== 'hote';
        statut('salonQuitterBouton', session.role === 'hote' ? 'Fermer le salon' : 'Quitter le salon');
        statut('salonMessage',minuteurPersonnelPause ? 'Ton minuteur personnel a été mis en pause pendant le salon.' : '');
        arreterEcoute = session.observer(function (data, etat) {
            connecte = !!(etat && etat.connecte);
            if (data && salle && Number(data.revision) < Number(salle.revision)) return;
            if (data && data.ferme) { finirLocal('Le salon a été fermé par son organisateur.',session.role==='invite'); return; }
            if (data) {
                salle = data;
                if (session.uid && data.organisateurUid) {
                    var ancienRole=session.role;session.role = data.organisateurUid === session.uid ? 'hote' : 'invite';if(ancienRole!==session.role)protegerReglages(session.role==='invite');
                    if(ancienRole==='hote' && session.role!=='hote'){clearTimeout(timerPartage);enAttentePartage={};if($('salonChoixPartage').open)window.salonChoisirPortee(false);}
                    if(ancienRole!=='hote' && session.role==='hote' && contexteSalon() && focusOngletCourant==='minuteur')remplirDureesSalon();
                    try { var memo=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_session')||'{}'); memo.role=session.role; sessionStorage.setItem('studyPlanIB_salon_session',JSON.stringify(memo)); } catch(e) {}
                }
            }
            statut('salonEtatConnexion', connecte ? '● Connecté en direct' : '○ Reconnexion en cours');
            if(connecte && session.role==='hote' && Object.keys(enAttentePartage).length && !envoiPartage && !timerPartage)programmerPartage();
            peindre();
        }, function (e) { if(e && (e.code==='removed' || e.code==='room-closed')) { finirLocal(e.code==='removed'?'Tu as été retiré du salon.':'Le salon est fermé ou a expiré.'); return; } connecte=false;statut('salonEtatConnexion','○ Connexion interrompue');statut('salonMessage',erreur(e));peindre(); });
        demarrerMessages(s);demarrerConversation(s);
        timer = setInterval(peindre,250);
        peindre();
    }
    function ouvrirPomodoro() {
        document.querySelectorAll('.context-modal.active').forEach(function (e) { e.classList.remove('active'); });
        var planning=$('planningModal'); if (planning) planning.classList.add('active');
        navigateTo('pomodoro');
    }
    window.salonCreer = function () {
        if (!transport || occupe || session) return;
        var nom = coeur.texte($('salonNom').value,60);
        if (!nom) { statut('salonStatutCreation','Donne un nom à ton salon.'); $('salonNom').focus(); return; }
        var perso = etatPersonnel(), partage = selectionPartagee();
        var chrono = coeur.commande({mode:'focus',total:1500,restant:1500,running:false,fin:0},'focus',Date.now(),perso.durees);
        occupe=true;$('salonCreer').disabled=true;statut('salonStatutCreation','Création en cours…');
        transport.creer({nom:nom, options:options(), partage:partage, chrono:chrono}).then(function (s) {
            occupe=false;commencer(s,perso);
        }).catch(function (e) { occupe=false;$('salonCreer').disabled=false;statut('salonStatutCreation',erreur(e)); });
    };
    window.salonRejoindre = function (event) {
        event.preventDefault(); if (!transport || occupe || !invitation) return false;
        if(verifierHote){verifierOrganisateur();return false;}
        var estHote = !!(reprise && reprise.role === 'hote');
        var pseudo=coeur.texte($('salonPseudo').value,30);
        if (!estHote && !pseudo) { statut('salonInvitationStatut','Choisis un pseudo.'); $('salonPseudo').focus();return false; }
        occupe=true;$('salonRejoindreBouton').disabled=true;statut('salonInvitationStatut','Connexion au salon…');
        var idInvitation=invitation, generation=generationInvitation;
        var operation = estHote && typeof transport.reprendre === 'function' ? transport.reprendre(idInvitation,reprise && reprise.identite) : estHote ? Promise.reject(new Error('Reprise indisponible')) : transport.rejoindre(idInvitation,pseudo);
        Promise.resolve(operation).then(function (s) {
            if(generation!==generationInvitation || invitation!==idInvitation) {
                // Une inscription peut avoir été confirmée après l'annulation.
                // La supprimer au mieux, sans toucher à une éventuelle session active.
                if(!estHote && s && typeof s.quitter==='function' && !(session && session.id===s.id && session.uid===s.uid)) Promise.resolve().then(function(){return s.quitter();}).catch(function(){});
                return;
            }
            invitation=null;reprise=null;occupe=false;$('salonInvitation').close();ouvrirPomodoro();commencer(s,null,pseudo);
        }).catch(function (e) { if(generation!==generationInvitation || invitation!==idInvitation)return;occupe=false;$('salonRejoindreBouton').disabled=false;statut('salonInvitationStatut',erreur(e)); });
        return false;
    };
    window.salonAnnulerInvitation = function () { generationInvitation++;invitation=null;reprise=null;occupe=false;verifierHote=false;adresseSalon(null);$('salonEcran').hidden=true;$('salonEcran').classList.remove('salon-attente-invitation');try{sessionStorage.removeItem('studyPlanIB_salon_session');}catch(e){} $('salonInvitation').close(); };
    function envoyer(changement) {
        if (!session || session.role !== 'hote' || !salle || !connecte || occupe) { statut('salonMessage','Attends la connexion au salon avant de modifier le minuteur.');return Promise.resolve(false); }
        var s=session;occupe=true;peindre();
        return s.modifier(salle.revision, changement).then(function (nouveau) { if(session!==s)return false;if (nouveau && (!salle || nouveau.revision >= salle.revision)) salle=nouveau;occupe=false;peindre();return true; },function (e) {
            if(session!==s)return false;occupe=false;statut('salonMessage',erreur(e));peindre();return false;
        });
    }
    function remplirDureesSalon(){
        var d=(salle && salle.partage && salle.partage.durees)||focusDurees();
        $('salonDureeFocus').value=d.focus;$('salonDureeShort').value=d.short;$('salonDureeLong').value=d.long;$('salonDureeSeances').value=d.seances||4;statut('salonDureesStatut','');
    }
    window.salonAppliquerDurees=function(){
        if(!session || session.role!=='hote' || !salle || !connecte)return;
        var c=coeur.temps(salle.chrono,heure());
        if(c.running){statut('salonDureesStatut','Mets le minuteur en pause avant de changer les durées.');return;}
        var d={focus:Number($('salonDureeFocus').value),short:Number($('salonDureeShort').value),long:Number($('salonDureeLong').value),seances:Number($('salonDureeSeances').value)};
        if(!Number.isInteger(d.focus)||d.focus<1||d.focus>180||!Number.isInteger(d.short)||d.short<1||d.short>60||!Number.isInteger(d.long)||d.long<1||d.long>60||!Number.isInteger(d.seances)||d.seances<1||d.seances>12){statut('salonDureesStatut','Choisis des durées valides : 1 à 180 minutes de concentration, 1 à 60 minutes de pause et 1 à 12 séances.');return;}
        var opts=coeur.autorisations(salle.options),p=coeur.contenus(opts,salle.partage||{});opts.minuteur=true;p.durees=d;
        var chrono=coeur.commande(salle.chrono,c.mode,heure(),d);
        envoyer({options:opts,partage:p,chrono:chrono}).then(function(ok){statut('salonDureesStatut',ok?'Durées appliquées à tout le salon.':'Modification non confirmée. Réessaie.');});
    };
    function action(nom) {
        if (!salle || !salle.chrono) return;
        var d = salle.partage && salle.partage.durees || etatPersonnel().durees;
        var c=coeur.commande(salle.chrono,nom,heure(),d);
        envoyer({chrono:c});
    }
    window.salonBasculer=function () { if (salle && salle.chrono) action(coeur.temps(salle.chrono,heure()).running ? 'pause' : 'demarrer'); };
    window.salonPhaseChoisir=function (mode) { action(mode); };
    window.salonReinitialiser=function () { action('reinitialiser'); };
    window.salonModifierPartage=function () {
        if (!session || session.role !== 'hote') return;
        fermerConversation();$('salonEcran').hidden=true; $('salonRaccourci').hidden=false; $('salonCreer').hidden=true; $('salonFormTitre').textContent=salonTexte('Modifier le partage','Edit sharing settings');$('salonMajPartage').hidden=false;$('salonRetour').hidden=false;
        $('salonNom').value=salle.nom;$('salonNom').disabled=true;
        Object.keys(salle.options || {}).forEach(function(k){var el=document.querySelector('[name="salonPartage"][value="'+k+'"]');if(el)el.checked=!!salle.options[k];});
        editionPartage=true;resumeSelection();if($('focusReglages').hidden)focusBasculerReglages();focusChoisirOnglet('salon');
    };
    window.salonRevenir=function () {
        if(!session && repriseMasquee) { reprise=repriseMasquee; invitation=reprise.id; repriseMasquee=null; $('salonRaccourci').hidden=true; pret(); return; }
        if(!session)return;
        try { var memo=JSON.parse(sessionStorage.getItem('studyPlanIB_salon_session')||'{}'); memo.masque=false; sessionStorage.setItem('studyPlanIB_salon_session',JSON.stringify(memo)); } catch(e) {}
        editionPartage=false;$('salonRaccourci').hidden=true;$('salonEcran').hidden=false;
        protegerReglages(session.role==='invite');focusChoisirOnglet('themes');
        ouvrirPomodoro();adresseSalon(session.id);focusFermer('focusReglages');focusPeindreParametres();chronoChargerReglagesVoix();demarrerConversation(session);
    };
    window.salonActualiserPartage=function () {
        envoyer({options:options(),partage:selectionPartagee()}).then(function(ok){if(ok)window.salonRevenir();});
    };
    function lien() { return coeur.lienInvitation(document.baseURI, session.id); }
    function messageCopie(message) {
        statut('salonLienStatut',message);statut('salonGroupePartageStatut',message);
    }
    function ouvrirLien(){var carte=$('salonLienCarte');carte.hidden=false;if(!carte.open)carte.showModal();}
    window.salonFermerLien=function(){var carte=$('salonLienCarte');if(carte.open)carte.close();carte.hidden=true;};
    function selectionnerLien(valeur) {
        var carte=$('salonLienCarte'), champ=$('salonLienAffiche');
        // Éviter qu'une feuille ouverte recouvre le champ sur petit écran.
        focusFermer('focusReglages');ouvrirLien();champ.value=valeur;champ.focus();champ.select();
        try { champ.setSelectionRange(0,champ.value.length); } catch(e) {}
    }
    function copieSecours(s, valeur) {
        if (session!==s) return;
        // Le lien reste visible et sélectionnable si l'accès au presse-papiers
        // est refusé (appui long sur mobile, copier au clavier sur ordinateur).
        selectionnerLien(valeur);
        var copie=false;
        try { copie=typeof document.execCommand==='function' && document.execCommand('copy')===true; } catch(e) {}
        messageCopie(copie ? 'Lien copié ! Partage-le uniquement avec tes invités.' : 'Copie automatique indisponible : sélectionne le lien ci-dessus et copie-le manuellement.');
    }
    window.salonCopierLien=function () {
        if (!session) return;
        var s=session, valeur=lien(), operation;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText==='function') operation=navigator.clipboard.writeText(valeur);
            else { copieSecours(s,valeur);return; }
        } catch(e) { copieSecours(s,valeur);return; }
        Promise.resolve(operation).then(function(){
            if(session===s)messageCopie('Lien copié ! Partage-le uniquement avec tes invités.');
        },function(){copieSecours(s,valeur);});
    };
    function stopperAudio() { generationAudio++; Object.keys(lecteurs).forEach(function (id){lecteurs[id].pause();lecteurs[id].removeAttribute('src');lecteurs[id].load();});lecteurs={};signatureAudio=''; }
    window.salonActiverAudio=function () { audioAutorise=!audioAutorise;if (!audioAutorise) stopperAudio();signatureAudio='';peindre(); };
    function peindreAudio(partage, opts) {
        var ids=[];
        var sons=opts.sons && !prioritesSalon.sons ? partage.sons : local.sons;
        var musique=opts.musique && !prioritesSalon.musique ? partage.musique : local.musique;
        if (Array.isArray(sons)) ids=ids.concat(sons);
        if (musique && Array.isArray(musique.sons)) ids=ids.concat(musique.sons);
        ids=ids.filter(function(id,i,a){return a.indexOf(id)===i && !!focusSonParId(id);});
        propriete($('salonAutoriserAudio'),'hidden',!ids.length);
        statut('salonAutoriserAudio',audioAutorise?'Couper les sons':'Activer les sons');
        if (!audioAutorise) return;
        var signature=JSON.stringify(ids);if(signature===signatureAudio)return;signatureAudio=signature;
        // Conserver les lecteurs déjà audibles évite de recharger toutes les
        // pistes lorsqu'une seule ambiance est ajoutée ou retirée.
        Object.keys(lecteurs).forEach(function(id){if(ids.indexOf(id)>=0)return;var a=lecteurs[id];delete lecteurs[id];a.pause();a.removeAttribute('src');a.load();});
        ids.forEach(function(id){
            if(lecteurs[id])return;var son=focusSonParId(id);
            var audio=focusSonAmorce && focusSonAmorce.id===id?focusSonAmorce.audio:new Audio(son.fichier);
            if(focusSonAmorce && focusSonAmorce.id===id)focusSonAmorce=null;
            audio.preload='auto';audio.loop=true;audio.volume=volumeSonSalon(id)*volumeSalon;lecteurs[id]=audio;
            var p=audio.play();if(p&&p.catch)p.catch(function(e){if(lecteurs[id]!==audio || !audioAutorise || e && e.name==='AbortError')return;statut('salonMessage','La lecture est bloquée : touche « Activer les sons » pour réessayer.');audioAutorise=false;stopperAudio();});
        });
    }
    function etatMessages() {
        var disponible=!!(session && messagesDisponibles && connecte);
        propriete($('salonChatEnvoyer'),'disabled',!disponible || messageEnCours);
        var badge=$('salonChatBadge');propriete(badge,'hidden',messagesNonLus===0);statut('salonChatBadge',messagesNonLus>99?'99+':String(messagesNonLus));
        attribut($('salonBtnMessages'),'aria-label',messagesNonLus?'Messagerie, '+messagesNonLus+' message'+(messagesNonLus>1?'s':'')+' non lu'+(messagesNonLus>1?'s':''):'Messagerie');
        attribut($('salonBtnMessages'),'aria-expanded',String(!$('salonMessagerie').hidden));
        $('salonBtnMessages').classList.toggle('is-on',!$('salonMessagerie').hidden);
    }
    function peindreMessages() {
        var signature=JSON.stringify([messagesSalon,discret,session && session.uid]);if(signature===signatureMessages)return;signatureMessages=signature;
        var liste=$('salonChatListe'), proche=liste.scrollHeight-liste.scrollTop-liste.clientHeight<80;
        liste.textContent='';
        if(!messagesSalon.length){var vide=document.createElement('p');vide.className='salon-chat-vide';vide.textContent='Un petit mot pour commencer ?';liste.appendChild(vide);}
        messagesSalon.forEach(function(m){
            var article=document.createElement('article'), moi=session && m.auteurUid===session.uid;article.className='salon-chat-message'+(moi?' salon-chat-moi':'');
            var entete=document.createElement('div');entete.className='salon-chat-meta';var nom=document.createElement('strong');nom.textContent=moi?'Vous':discret?'Participant':coeur.texte(m.pseudo,30)||'Participant';entete.appendChild(nom);
            if(m.envoyeLe){var h=document.createElement('time');h.textContent=new Date(m.envoyeLe).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});entete.appendChild(h);}
            var texte=document.createElement('p');texte.textContent=String(m.texte || '').slice(0,1000);article.appendChild(entete);article.appendChild(texte);liste.appendChild(article);
        });
        if(proche || !$('salonMessagerie').hidden && !messagesInitialises)liste.scrollTop=liste.scrollHeight;
    }
    function ecouterMessages(s) {
        var generation=++generationMessages;
        if(arreterMessages)arreterMessages();arreterMessages=null;
        messagesDisponibles=false;$('salonChatReessayer').hidden=true;
        statut('salonChatEtat','Connexion à la messagerie…');etatMessages();
        arreterMessages=s.observerMessages(function(liste){
            if(session!==s || generation!==generationMessages)return;
            liste=Array.isArray(liste)?liste:[];
            if(messagesInitialises && $('salonMessagerie').hidden)liste.forEach(function(m){if(m.id && !messagesConnus.has(m.id) && m.auteurUid!==s.uid)messagesNonLus++;});
            liste.forEach(function(m){if(m.id)messagesConnus.add(m.id);});messagesSalon=liste;messagesDisponibles=true;peindreMessages();messagesInitialises=true;
            $('salonChatReessayer').hidden=true;statut('salonChatEtat','');etatMessages();
        },function(){if(session!==s || generation!==generationMessages)return;messagesDisponibles=false;$('salonChatReessayer').hidden=false;statut('salonChatEtat','Messagerie interrompue. Vérifie la connexion puis réessaie.');etatMessages();});
    }
    function demarrerMessages(s) {
        messagesSalon=[];signatureMessages='';messagesConnus=new Set();messagesInitialises=false;messagesNonLus=0;messagesDisponibles=false;messageEnCours=false;
        $('salonMessagerie').hidden=true;$('salonChatTexte').value='';$('salonChatReessayer').hidden=true;peindreMessages();etatMessages();
        if(typeof s.observerMessages!=='function' || typeof s.envoyerMessage!=='function') {statut('salonChatEtat','La messagerie n’est pas disponible pour ce salon.');return;}
        ecouterMessages(s);
    }
    window.salonReessayerMessages=function(){if(session && typeof session.observerMessages==='function')ecouterMessages(session);};
    function fermerMessagesSession() {
        generationMessages++;
        if(arreterMessages)arreterMessages();arreterMessages=null;messagesSalon=[];messagesConnus=new Set();messagesNonLus=0;messagesDisponibles=false;messageEnCours=false;
        $('salonMessagerie').hidden=true;$('salonChatReessayer').hidden=true;etatMessages();
    }
    window.salonFermerMessages=function(){ $('salonMessagerie').hidden=true;etatMessages();$('salonBtnMessages').focus(); };
    window.salonBasculerMessages=function(){
        if(!session)return;if(!$('salonMessagerie').hidden){window.salonFermerMessages();return;}
        $('salonMessagerie').hidden=false;messagesNonLus=0;etatMessages();$('salonChatListe').scrollTop=$('salonChatListe').scrollHeight;$('salonChatTexte').focus();
    };
    window.salonEnvoyerMessage=function(event){
        if(event)event.preventDefault();var s=session, champ=$('salonChatTexte'), texte=champ.value.trim();
        if(!s || !messagesDisponibles || !connecte || messageEnCours)return false;
        if(!texte){statut('salonChatEtat','Écris un message avant de l’envoyer.');champ.focus();return false;}
        messageEnCours=true;statut('salonChatEtat','Envoi en cours…');etatMessages();
        Promise.resolve().then(function(){return s.envoyerMessage(texte);}).then(function(){
            if(session!==s)return;if(champ.value.trim()===texte)champ.value='';messageEnCours=false;statut('salonChatEtat','Message envoyé.');etatMessages();champ.focus();
        },function(){if(session!==s)return;messageEnCours=false;statut('salonChatEtat','Envoi non confirmé. Vérifie la connexion ou attends quelques secondes avant de réessayer.');etatMessages();});
        return false;
    };
    function sauvegarderPreferences() {
        try { localStorage.setItem('studyPlanIB_salon_preferences',JSON.stringify({volume:volumeSalon,discret:discret,signal:signalFin})); } catch(e) {}
    }
    window.salonChangerVolume=function(v) {
        volumeSalon=Math.max(0,Math.min(1,Number(v)/100));
        $('salonVolumeValeur').textContent=Math.round(volumeSalon*100)+' %';
        Object.keys(lecteurs).forEach(function(id){lecteurs[id].volume=volumeSonSalon(id)*volumeSalon;}); sauvegarderPreferences();
    };
    window.salonChangerDiscret=function(v) { discret=!!v;sauvegarderPreferences();signatureGroupe='';peindre();peindreMessages(); };
    window.salonChangerSignal=function(v) {
        if (['visuel','son','aucun'].indexOf(v)<0) return;
        signalFin=v; $('salonSignalVisuel').hidden=true; sauvegarderPreferences();
        if(v==='son') try { var AudioContext=window.AudioContext||window.webkitAudioContext; if(AudioContext) { contexteSignal=contexteSignal||new AudioContext(); contexteSignal.resume(); } } catch(e) {}
    };
    function signalerFin(c) {
        if (salle.chrono.running && salle.chrono.fin > 0 && c.restant > 0) { finObservee=salle.chrono.fin; propriete($('salonSignalVisuel'),'hidden',true); }
        if (!salle.chrono.running || !salle.chrono.fin) { finObservee=0; return; }
        if (!finObservee || salle.chrono.fin!==finObservee || c.restant !== 0 || signalees[finObservee]) return;
        var fin=finObservee;signalees[fin]=true;finObservee=0;
        if(c.mode==='focus' && !seancesObservees.some(function(x){return x.fin===fin;})) {
            seancesObservees.push({fin:fin,secondes:c.total});seancesObservees=seancesObservees.slice(-100);
            try {sessionStorage.setItem('studyPlanIB_salon_seances_'+session.id,JSON.stringify(seancesObservees));} catch(e) {}
            celebrerSeance(c);
        }
        if(signalFin==='visuel') $('salonSignalVisuel').hidden=false;
        if(signalFin==='son' && contexteSignal && contexteSignal.state==='running') {
            var osc=contexteSignal.createOscillator(), gain=contexteSignal.createGain(), t=contexteSignal.currentTime;
            osc.type='sine';osc.frequency.value=523.25;gain.gain.setValueAtTime(0.0001,t);gain.gain.exponentialRampToValueAtTime(.08,t+.05);gain.gain.exponentialRampToValueAtTime(.0001,t+.8);osc.connect(gain);gain.connect(contexteSignal.destination);osc.start(t);osc.stop(t+.82);
        }
    }
    function peindreCelebration() {
        var d = derniereCelebration;
        if (!d) return;
        var personnes = d.discret || !d.noms.length ? salonTexte('Bravo à toutes et à tous.', 'Well done, everyone.') : salonTexte('Bravo à ', 'Well done, ') + d.noms.join(', ') + ' !';
        statut('salonCelebrationPersonnes', personnes);
        statut('salonCelebrationTitre', d.objectif ? 'Bravo, objectif atteint !' : 'Bravo à tout le groupe !');
        statut('salonCelebrationTexte', d.objectif ? salonTexte('Bravo à toutes et à tous pour ces séances de concentration. Chaque effort compte.', 'Well done, everyone, for these focus sessions. Every effort counts.') :
            salonTexte('Vous venez de terminer une séance de concentration' + (d.minutes ? ' de ' + d.minutes + (d.minutes > 1 ? ' minutes' : ' minute') : '') + '. Chaque effort compte.',
                'You have just completed a focus session' + (d.minutes ? ' of ' + d.minutes + (d.minutes === 1 ? ' minute' : ' minutes') : '') + '. Every effort counts.'));
        statut('salonCelebrationProgression', salonTexte(d.nombre + ' séance' + (d.nombre > 1 ? 's' : '') + ' suivie' + (d.nombre > 1 ? 's' : '') + ' sur cet appareil',
            d.nombre + ' session' + (d.nombre === 1 ? '' : 's') + ' tracked on this device') + (d.cumul ? ' · ' + d.cumul + ' min' : ''));
    }
    function celebrerSeance(c) {
        var noms=(Array.isArray(salle.membres)?salle.membres:[]).filter(function(m){return etatPresence(m)!=='ancienne' && (!discret || m.uid===session.uid);}).map(function(m){return coeur.texte(m.pseudo,30);}).filter(Boolean);
        var cible=Number(salle.partage && salle.partage.durees && salle.partage.durees.seances)||4;
        derniereCelebration = { noms: noms, discret: discret, minutes: Math.round(c.total/60), objectif: seancesObservees.length===cible,
            nombre: seancesObservees.length, cumul: Math.round(seancesObservees.reduce(function(t,x){return t+x.secondes;},0)/60) };
        peindreCelebration();
        var dialog=$('salonCelebrationDialog');if(dialog.parentNode!==document.body)document.body.appendChild(dialog);if(!dialog.open)dialog.showModal();
    }
    function peindreBilanFinal() {
        if (!dernierBilan) return;
        $('salonBilanFinal').textContent=Math.floor(Math.max(0,dernierBilan.secondes)/60)+(salonEn()?' min of focus · ':' min de concentration · ')+Math.max(0,dernierBilan.sessions)+(salonEn()?' session(s) completed together.':' session(s) terminée(s) ensemble.');
    }
    function peindreCompteurSalon(c) {
        var el=$('salonCompteur'), d=salle.partage && salle.partage.durees, n=Math.max(1,Math.min(12,Number(d && d.seances)||4));
        var plein=Math.min(n,seancesObservees.length+(c.mode==='focus' && c.running?1:0));
        var html=focusCompteurHtml(reglagesSalon.compteur||'points',n,plein);
        if(signatureCompteurSalon!==html){signatureCompteurSalon=html;el.innerHTML=html;}
        attribut(el,'aria-label',salonEn() ? seancesObservees.length+' completed sessions tracked on this device; indicative goal of '+n : seancesObservees.length+' séances terminées suivies sur cet appareil ; objectif indicatif de '+n);
    }
    function publierMembre(changement) {
        var s=session;
        if (!s || !connecte || typeof s.personnaliser !== 'function') { statut('salonRituelInfo','Cette fonction attend le raccordement sécurisé du salon.'); return Promise.resolve(false); }
        fileMembre=fileMembre.catch(function(){}).then(function(){
            if(session!==s) return false;
            return s.personnaliser(changement).then(function(){return true;},function(e){if(session===s)statut('salonRituelInfo',erreur(e));return false;});
        });
        return fileMembre;
    }
    window.salonGarderObjectif=function() {
        if(!session)return;
        var val=coeur.texte($('salonObjectif').value,160);
        try { sessionStorage.setItem('studyPlanIB_salon_objectif_'+session.id,JSON.stringify({texte:val,fait:$('salonObjectifFait').checked})); } catch(e) {}
        clearTimeout(objectifTimer);
        if($('salonObjectifPartager').checked) objectifTimer=setTimeout(function(){publierMembre({objectifPartage:true,objectif:val,objectifFait:$('salonObjectifFait').checked});},400);
    };
    window.salonPartagerObjectif=function() {
        clearTimeout(objectifTimer);
        var s=session, partage=$('salonObjectifPartager').checked;
        publierMembre({objectifPartage:partage,objectif:partage?coeur.texte($('salonObjectif').value,160):'',objectifFait:partage && $('salonObjectifFait').checked}).then(function(ok){
            if(session!==s)return;
            if(!ok && partage) $('salonObjectifPartager').checked=false;
            if(!ok && !partage) { $('salonObjectifPartager').checked=true; statut('salonRituelInfo','Le retrait du partage n’a pas été confirmé. Réessaie dès la reconnexion.'); }
        });
    };
    function moi() { return salle && session && session.uid && Array.isArray(salle.membres) ? salle.membres.filter(function(m){return m.uid===session.uid;})[0] : null; }
    window.salonBasculerPret=function(){var m=moi();publierMembre({pret:!(m && m.pret)});};
    function appelGroupe(nom,args) {
        var s=session;
        if(!s || !connecte || typeof s[nom]!=='function'){statut('salonMessage','Cette fonction attend le raccordement sécurisé du salon.');return;}
        Promise.resolve().then(function(){return s[nom].apply(s,args||[]);}).catch(function(e){if(session===s)statut('salonMessage',nom==='transferer' && e && e.code==='permission-denied'?'Transfert refusé : vérifie l’activité du participant et la mise à jour des règles Firebase.':erreur(e));});
    }
    window.salonVerrouiller=function(){if(session && session.role==='hote')appelGroupe('verrouiller',[!salle.verrouille]);};
    window.salonDemanderAide=function(){appelGroupe('demanderAide',[]);};
    function peindreGroupe() {
        var hote=session.role==='hote', membres=Array.isArray(salle.membres)?salle.membres.slice(0,40):[], m=moi();
        if(m && !partageInitialise) { $('salonObjectifPartager').checked=m.objectifPartage===true; partageInitialise=true; }
        propriete($('salonCommandes'),'hidden',!hote);propriete($('salonAttente'),'hidden',hote);propriete($('salonReglages'),'hidden',!hote);
        statut('salonQuitterBouton',hote?'Fermer le salon':'Quitter le salon');
        propriete($('salonOutilsHote'),'hidden',!hote);
        propriete($('salonPret'),'disabled',!connecte || typeof session.personnaliser!=='function');
        propriete($('salonObjectifPartager'),'disabled',typeof session.personnaliser!=='function' || (!connecte && !$('salonObjectifPartager').checked));
        statut('salonPret',m && m.pret?'Je ne suis plus prêt':'Je suis prêt');
        statut('salonVerrou',salle.verrouille?'Déverrouiller le salon':'Verrouiller le salon');
        propriete($('salonVerrou'),'disabled',!connecte || typeof session.verrouiller!=='function');
        propriete($('salonCoupPouce'),'disabled',!connecte || typeof session.demanderAide!=='function');
        if(typeof session.personnaliser!=='function')statut('salonRituelInfo','Partage de l’objectif et rituel prêts : bientôt disponibles dans le salon.');
        var bilan=salle.bilan;
        var bilanTexte;
        if(bilan && Number.isFinite(bilan.secondes) && Number.isFinite(bilan.sessions)) {
            var sessions=Math.max(0,bilan.sessions), minutesBilan=Math.floor(Math.max(0,bilan.secondes)/60);
            bilanTexte=salonEn() ? minutesBilan+' min of focus · '+sessions+' session'+(sessions===1?'':'s')+' completed together' : minutesBilan+' min de concentration · '+sessions+' session'+(sessions>1?'s':'')+' terminée'+(sessions>1?'s':'')+' ensemble';
        } else if(seancesObservees.length) {
            var nombre=seancesObservees.length, minutesObservees=Math.round(seancesObservees.reduce(function(t,x){return t+x.secondes;},0)/60);
            bilanTexte=salonEn() ? nombre+' focus session'+(nombre===1?'':'s')+' tracked on this device · '+minutesObservees+' min.' : nombre+' séance'+(nombre>1?'s':'')+' de concentration suivie'+(nombre>1?'s':'')+' sur cet appareil · '+minutesObservees+' min.';
        } else bilanTexte='Vos séances de concentration suivies sur cet appareil apparaîtront ici.';
        statut('salonBilan',bilanTexte);
        var etats=membres.map(etatPresence);
        var recents=etats.filter(function(etat){return etat==='recente';}).length;
        var prets=membres.filter(function(x){return x.pret;}).length;
        statut('salonGroupeInfo', membres.length ? (salonEn() ? membres.length+' registered · '+recents+' recently active'+(prets?' · '+prets+' ready':'') : membres.length+' inscrit'+(membres.length>1?'s':'')+' · '+recents+' activité'+(recents>1?'s':'')+' récente'+(recents>1?'s':'')+(prets?' · '+prets+' prêt'+(prets>1?'s':''):'')) : 'Les participants apparaîtront ici.');
        var signature=JSON.stringify([membres.map(function(x){return [x.uid,x.pseudo,x.pret,x.objectifPartage,x.objectif,x.objectifFait,x.aide,x.encouragement];}),etats,discret,hote,connecte,salle.organisateurUid,session.uid,!!session.retirer,!!session.transferer,!!session.encourager]);
        if(signature===signatureGroupe)return;signatureGroupe=signature;
        var liste=$('salonListeMembres'), encouragements=$('salonEncouragements');liste.textContent='';encouragements.textContent='';
        $('salonMembres').hidden=discret;
        membres.forEach(function(x,index){
            if(discret && x.uid!==salle.organisateurUid)return;
            var nom=coeur.texte(x.pseudo,30)||'Participant', ligne=document.createElement('div');
            ligne.className='salon-membre';ligne.setAttribute('role','listitem');
            var avatar=document.createElement('span');avatar.className='salon-membre-avatar salon-avatar-'+(index%4);avatar.setAttribute('aria-hidden','true');avatar.textContent=Array.from(nom.trim())[0].toLocaleUpperCase();ligne.appendChild(avatar);
            var contenu=document.createElement('div');contenu.className='salon-membre-contenu';
            var nomLigne=document.createElement('div');nomLigne.className='salon-membre-nom';var label=document.createElement('strong');label.textContent=nom;nomLigne.appendChild(label);
            if(x.uid===salle.organisateurUid){var badge=document.createElement('span');badge.className='salon-membre-role';badge.textContent=salonTexte('Organisateur','Host');nomLigne.appendChild(badge);}
            if(x.uid===session.uid){var vous=document.createElement('span');vous.className='salon-membre-vous';vous.textContent=salonTexte('Vous','You');nomLigne.appendChild(vous);}
            contenu.appendChild(nomLigne);
            var presence=document.createElement('span');presence.className='salon-membre-presence salon-presence-'+etats[index];presence.textContent=(salonEn()?{recente:'Recently active',ancienne:'Inactive',inconnue:'Presence unverified'}:{recente:'Activité récente',ancienne:'Activité ancienne',inconnue:'Présence non vérifiée'})[etats[index]];contenu.appendChild(presence);
            if(x.pret){var pret=document.createElement('span');pret.className='salon-membre-detail';pret.textContent=salonTexte('Prêt','Ready');contenu.appendChild(pret);}
            if(x.objectifPartage && x.objectif){var objectif=document.createElement('p');objectif.className='salon-membre-objectif';objectif.textContent=salonTexte('Objectif : ','Goal: ')+coeur.texte(x.objectif,160)+(x.objectifFait?' ✓':'');contenu.appendChild(objectif);}
            if(x.aide) { var info=document.createElement('p');info.className='salon-membre-detail';info.textContent=salonTexte('A besoin d’un coup de pouce','Needs a little help');contenu.appendChild(info); }
            if(x.encouragement) { var info2=document.createElement('p');info2.className='salon-membre-detail';info2.textContent=coeur.texte(x.encouragement,80);contenu.appendChild(info2); }
            var actions=document.createElement('div');actions.className='salon-membre-actions';
            function bouton(texte,fn){var b=document.createElement('button');b.type='button';b.className='salon-action-secondaire';b.textContent=texte;b.disabled=!connecte;b.addEventListener('click',fn);actions.appendChild(b);}
            if(hote && x.uid && x.uid!==session.uid && etats[index]==='recente' && typeof session.transferer==='function') bouton(salonTexte('Transférer','Transfer'),function(){if(window.confirm(salonEn() ? 'Make '+coeur.texte(x.pseudo,30)+' the host?' : 'Confier le rôle d’organisateur à '+coeur.texte(x.pseudo,30)+' ?'))appelGroupe('transferer',[x.uid]);});
            if(hote && x.uid && x.uid!==session.uid && typeof session.retirer==='function') bouton(salonTexte('Retirer','Remove'),function(){if(window.confirm(salonEn() ? 'Remove '+coeur.texte(x.pseudo,30)+' from the room?' : 'Retirer '+coeur.texte(x.pseudo,30)+' du salon ?'))appelGroupe('retirer',[x.uid]);});
            if(x.aide && x.uid!==session.uid && typeof session.encourager==='function') bouton(salonTexte('Encourager','Encourage'),function(){appelGroupe('encourager',[x.uid]);});
            if(actions.childNodes.length)contenu.appendChild(actions);ligne.appendChild(contenu);liste.appendChild(ligne);
        });
    }
    function etatPresence(m) {
        var date=Number(m && m.vuLe), maintenant=heure();
        if(!connecte || !Number.isFinite(date) || date<=0)return 'inconnue';
        return date<=maintenant+30000 && maintenant-date<=120000?'recente':'ancienne';
    }

    function decor(id, personnelAutorise) {
        var cle = id + ':' + !!personnelAutorise;
        if (fondMontre===cle) return;fondMontre=cle;
        var el=$('salonDecor'), ancien=el.querySelector('video');
        if (ancien) { ancien.pause(); ancien.removeAttribute('src'); ancien.load(); }
        el.textContent=''; $('salonRelancerVideo').hidden=true;
        var fond=FOCUS_FONDS.filter(function(f){return f.id===id && (personnelAutorise || f.id!=='personnel-local');})[0];
        if(!fond)fond=FOCUS_FONDS[0];
        el.style.backgroundImage='url('+JSON.stringify(fond.src)+')';
        if(fond.video) { var v=document.createElement('video');v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.poster=fond.src;v.src=fond.videoLeger||fond.video;v.setAttribute('aria-hidden','true');el.appendChild(v);v.addEventListener('playing',function(){$('salonRelancerVideo').hidden=true;});v.addEventListener('error',function(){$('salonRelancerVideo').hidden=false;});var p=v.play();if(p&&p.catch)p.catch(function(e){if(v.isConnected && (!e || e.name!=='AbortError'))$('salonRelancerVideo').hidden=false;}); }
    }
    window.salonRelancerVideo=function(){var v=$('salonDecor').querySelector('video');if(!v)return;if(v.error)v.load();var p=v.play();if(p&&p.catch)p.catch(function(){$('salonRelancerVideo').hidden=false;});};
    function peindreStyleSalon(c){
        var r=reglagesSalon, visuel=$('salonVisuel'), temps=$('salonTemps'), barre=$('salonBarre');
        var style=r.style, fraction=Math.max(0,Math.min(1,c.restant/(c.total||1)));
        if(visuel.getAttribute('data-style')!==style){visuel.setAttribute('data-style',style);visuel.innerHTML=focusHtmlStyle(style).replace(/focusCamGrad/g,'salonCamGrad');}
        var dessous=style==='jauge'||style==='matrice'||style==='camembert';
        propriete(visuel,'hidden',!dessous);temps.classList.toggle('is-dessous',dessous);
        if(dessous && visuel.nextElementSibling!==temps)visuel.after(temps);
        if(!dessous && visuel.previousElementSibling!==temps)visuel.before(temps);
        var arc=visuel.querySelector('.focus-jauge-arc');if(arc)attribut(arc,'stroke-dashoffset',(FOCUS_CERCLE*(1-fraction)).toFixed(2));
        var points=visuel.querySelectorAll('.focus-point'), allumes=Math.ceil(fraction*points.length);points.forEach(function(p,i){p.classList.toggle('is-allume',i<allumes);});
        var part=visuel.querySelector('.focus-camembert-part');if(part)attribut(part,'d',focusSecteur(fraction));
        propriete(barre,'hidden',!(r.barre||style==='barre'));propriete($('salonBarreRemplie').style,'width',(fraction*100).toFixed(2)+'%');
    }
    function peindre() {
        if(!session || !salle) return;
        var choix=coeur.autorisations(salle.options), p=coeur.contenus(choix,salle.partage || {}), c;
        try { c=coeur.temps(salle.chrono,heure()); } catch(e) { statut('salonMessage','Le minuteur reçu est invalide.');return; }
        statut('salonTitre',coeur.texte(salle.nom,60));
        statut('salonPhase',({focus:'Concentration',short:'Pause courte',long:'Pause longue'})[c.mode]);
        statut('salonTemps',focusTexte(c.restant));peindreStyleSalon(c);peindreMini(c);peindreCompteurSalon(c);
        statut('salonInfoChrono',c.restant===0?'Temps écoulé · en attente de l’organisateur':(c.running?'En cours':'En pause'));
        attribut($('salonDemarrer'),'aria-label',c.running?'Pause':salonTexte('Démarrer','Start'));propriete($('salonIconPlay').style,'display',c.running?'none':'block');propriete($('salonIconPause').style,'display',c.running?'block':'none');
        statut('salonAstuce',focusTr(c.mode==='short'?'focus.tipShort':c.mode==='long'?'focus.tipLong':'focus.tipFocus',FOCUS_ASTUCES[c.mode]||''));
        signalerFin(c);peindreGroupe();
        $('salonDemarrer').classList.toggle('is-on',c.running);
        [['salonBtnTaches','focusTaches'],['salonBtnSon','focusSons'],['salonBtnReglages','focusReglages']].forEach(function(pair){$(pair[0]).classList.toggle('is-on',!$(pair[1]).hidden);});
        $('salonBtnPip').classList.toggle('is-on',!$('salonPipLocal').hidden || !!(miniSalon&&!miniSalon.closed));
        etatMessages();
        $('salonCommandes').querySelectorAll('button').forEach(function(b){propriete(b,'disabled',!connecte||occupe);});
        document.querySelectorAll('#salonEcran [data-mode]').forEach(function(b){propriete(b,'disabled',session.role!=='hote'||!connecte||occupe);b.classList.toggle('is-on',b.dataset.mode===c.mode);attribut(b,'aria-pressed',String(b.dataset.mode===c.mode));});
        var h=choix.horloge && p.horloge && !prioritesSalon.horloge ? p.horloge : local.horloge;
        var police=FOCUS_POLICES.some(function(x){return x.id===h.police})?h.police:'gras';
        var taille=FOCUS_TAILLES.some(function(x){return x.id===h.taille})?h.taille:'normale';
        var classe='salon-ecran focus-police-'+police+' focus-taille-'+taille;if($('salonEcran').className!==classe)$('salonEcran').className=classe;
        statut('salonHeure',new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}));
        var citation=choix.citations && p.citation && !prioritesSalon.citations ? p.citation : local.citation;
        statut('salonCitation',citation.visible?citation.texte:'');
        var decorPartage = choix.theme && p.theme && !prioritesSalon.theme;
        decor(decorPartage ? p.theme : local.themeLocal, !decorPartage);
        peindreAudio(p,choix);
        var membres=Array.isArray(salle.membres)?salle.membres:[];
        peindreParticipants(membres);
        statut('salonMembres',membres.length ? 'Participants : '+membres.slice(0,40).map(function(m){return coeur.texte(m && m.pseudo,30);}).filter(Boolean).join(' · ') : '');
    }
    var signatureParticipants='';
    function peindreParticipants(membres) {
        var zone=$('salonParticipants'), noms=$('salonParticipantsNoms');
        var liste=membres.slice(0,40).map(function(m){
            return {nom:coeur.texte(m && m.pseudo,30),etat:etatPresence(m)};
        }).filter(function(m){return m.nom && m.etat!=='ancienne';});
        var signature=JSON.stringify([liste,discret,connecte]);
        if(signature===signatureParticipants)return;
        signatureParticipants=signature;zone.hidden=discret || !liste.length;
        noms.textContent='';
        liste.forEach(function(m){var puce=document.createElement('span');puce.className='salon-participant'+(m.etat==='recente'?' salon-participant-recent':'');puce.textContent=m.nom;puce.title=m.etat==='recente'?salonTexte('Activité récente','Recently active'):salonTexte('Présence non vérifiée','Presence unverified');noms.appendChild(puce);});
        var info=$('salonParticipantsInfo');var texteInfo=!connecte?'Connexion interrompue · présences non vérifiées':liste.some(function(m){return m.etat==='inconnue';})?'Présence de certains participants non vérifiée.':'';statut('salonParticipantsInfo',texteInfo);propriete(info,'hidden',!texteInfo);
    }
    function finirLocal(message, finOrganisateur) {
        var bilanFinal=salle && salle.bilan;
        var celebration=$('salonCelebrationDialog');if(celebration && celebration.open)celebration.close();
        fermerConversation();fermerMessagesSession();window.salonFermerMini();clearTimeout(objectifTimer);clearTimeout(timerPartage);filePortee=[];enAttentePartage={};var choix=$('salonChoixPartage');if(choix && choix.open)choix.close(); if(arreterEcoute)arreterEcoute();arreterEcoute=null;clearInterval(timer);timer=null;stopperAudio();audioAutorise=false;
        var video=$('salonDecor').querySelector('video');if(video){video.pause();video.removeAttribute('src');video.load();}
        try { sessionStorage.removeItem('studyPlanIB_salon_session');sessionStorage.removeItem('studyPlanIB_salon_seances_'+session.id);sessionStorage.removeItem('studyPlanIB_salon_local_'+session.id+'_'+(session.uid||'')); } catch(e) {}
        $('salonEcran').hidden=true;$('salonRaccourci').hidden=true;session=null;salle=null;adresseSalon(null);document.body.classList.remove('salon-actif');protegerReglages(false);window.salonFermerLien();
        focusFermer('focusReglages');focusFermer('focusTaches');focusFermer('focusSons');
        focusPeindre();focusPeindreParametres();chronoChargerReglagesVoix();
        sonsPersonnels.forEach(focusLireSon);sonsPersonnels=[];focusPeindreSonBouton();connecte=false;occupe=false;
        $('salonSortieLocale').hidden=true;$('salonFormTitre').textContent=salonTexte('Créer un salon','Create a room');$('salonCreer').hidden=false;$('salonMajPartage').hidden=true;$('salonRetour').hidden=true;$('salonNom').disabled=false;
        pret();statut('salonStatutCreation',message||'Tu as quitté le salon.');
        editionPartage=false;
        if(finOrganisateur) {
            focusChoisirOnglet('themes');
            var fin=$('salonFinDialog');if(fin.parentNode!==document.body)document.body.appendChild(fin);if(!fin.open)fin.showModal();
            return;
        }
        if ($('focusReglages').hidden) focusBasculerReglages();focusChoisirOnglet('salon');
        if(bilanFinal && Number.isFinite(bilanFinal.secondes) && Number.isFinite(bilanFinal.sessions)) {
            dernierBilan={secondes:bilanFinal.secondes,sessions:bilanFinal.sessions}; peindreBilanFinal();
            var dialogBilan=$('salonBilanDialog'); if(dialogBilan.parentNode!==document.body)document.body.appendChild(dialogBilan);if(!dialogBilan.open)dialogBilan.showModal();
        }
    }
    window.salonQuitter=function () {
        if(!session || occupe)return;
        if(session.role==='hote' && !window.confirm(salonTexte('Fermer le salon pour toutes les personnes présentes ?','Close the room for everyone?'))) return;
        var s=session;occupe=true;fermerConversation();statut('salonMessage',s.role==='hote'?'Fermeture du salon…':'Départ du salon…');
        var operation=s.role==='hote'?s.fermer():s.quitter();
        Promise.resolve(operation).then(function(){if(session===s)finirLocal(s.role==='hote'?'Salon fermé.':'Tu as quitté le salon.');},function(e){occupe=false;$('salonSortieLocale').hidden=false;statut('salonVoixStatut','Micro coupé.');$('salonVoixReessayer').hidden=false;statut('salonMessage',erreur(e)+' Tu peux quitter cet appareil ; le salon peut rester ouvert pour les autres.');});
    };
    document.addEventListener('studyplan:langue', function () {
        resumeSelection();
        peindreCelebration(); peindreBilanFinal();
        peindreMicro(); salonTraduireFiches();
        if(session && salle) {
            var liste=$('salonListeMembres'), boutons=liste ? Array.from(liste.querySelectorAll('button')) : [];
            var index=boutons.indexOf(document.activeElement);
            signatureGroupe=''; peindreGroupe();
            signatureParticipants=''; peindreParticipants(Array.isArray(salle.membres) ? salle.membres : []);
            if(index>=0 && liste) { var nouveau=liste.querySelectorAll('button')[index]; if(nouveau)nouveau.focus({preventScroll:true}); }
            if(salle.chrono) statut('salonAstuce',focusTr(salle.chrono.mode==='short'?'focus.tipShort':salle.chrono.mode==='long'?'focus.tipLong':'focus.tipFocus',FOCUS_ASTUCES[salle.chrono.mode]||''));
        }
        document.querySelectorAll('.salon-limite-reglage[data-limite-reglage]').forEach(function(note) {
            var texte=salonLimiteTexte(note.dataset.limiteReglage,note.textContent);
            note.textContent=texte; note.setAttribute('aria-label',texte);
        });
        var titre=$('salonFormTitre'), badge=$('salonBadge');
        if(titre) titre.textContent=editionPartage ? salonTexte('Modifier le partage','Edit sharing settings') : salonTexte('Créer un salon','Create a room');
        if(badge) badge.textContent=transport && typeof transport.creer==='function' && typeof transport.rejoindre==='function' ? salonTexte('Version d’essai','Trial version') : salonTexte('En préparation','Coming soon');
        ['salonStatutCreation','salonDureesStatut','salonVoixStatut','salonVoixDiagnosticResultat','salonMessage','salonInvitationStatut','salonEtatConnexion','salonChatEtat','salonCelebrationTitre','salonRituelInfo','salonQuitterBouton','salonPret','salonVerrou','salonBilan','salonGroupeInfo','salonPhase','salonInfoChrono','salonParticipantsInfo','salonInvitationTitre','salonInvitationDescription','salonRejoindreBouton'].forEach(function(id) { var el=$(id); if(el && el.dataset.salonMessage!==undefined) statut(id,el.dataset.salonMessage); });
    });
    window.salonSortieLocale=function(){if(!session)return;finirLocal('Tu as quitté sur cet appareil. Le salon peut être encore ouvert pour les autres.');};
})();
