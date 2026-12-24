/* Salons planifiés : interface séparée du minuteur immédiat.
   L'adresse du service est configurée uniquement après son déploiement. */
(function () {
    'use strict';
    var URL_SERVICE = 'https://script.google.com/macros/s/AKfycbyj9XN-o0AJa34uk7e98ZTcVNGovwWVcZSeKIitj9iOGPQmjnCCd3_hwApgJXlYAmAqjA/exec', cleEssai = 'studyPlanIB_essaiSalons', essaiActif = null;
    var endpoint = '', rafraichit = false, rafraichirEncore = false, annuaire = [], demandeId = '', signature = '', invitationsVues = Object.create(null), demandesEnAttente = [], compteNotifications = '', configCharge = null, chargerConfiguration = null, generationCompte = 0, donneesPage = null, erreurPageCode = ''; 
    function en() { return !!(window.StudyplanI18n && window.StudyplanI18n.langue()==='en'); }
    function tr(fr, anglais) { return en() ? anglais : fr; }
    function traduireFormulaire() {
        var textes = {
            '.salons-rendezvous-surtitre':['UN MOMENT POUR AVANCER','TIME TO MAKE PROGRESS'],
            '.salons-programme-surtitre':['BIEN MIEUX ENSEMBLE','BETTER TOGETHER'],
            '.salons-programme-liste-titre':['Choisis tes camarades','Choose your classmates'],
            '.salons-programme-liste-aide':['Compose ton équipe · 20 personnes maximum','Build your team · up to 20 people'],
            '.salons-programme-visibilite span':['Je souhaite apparaître dans la liste et recevoir des demandes de séance. Mon adresse reste privée.','I want to appear in the list and receive session requests. My email address remains private.'],
            'label[for="salonsPlanifiesRecherche"]':['Rechercher un camarade','Search for a classmate'],
            '#salonsPlanifiesLimite':['La liste atteint sa limite : tous les membres ne sont pas affichés.','The list has reached its limit: not all members are shown.']
        };
        Object.keys(textes).forEach(function(sel){var e=document.querySelector(sel);if(e)e.textContent=tr(textes[sel][0],textes[sel][1]);});
        function noeud(sel, index, fr, anglais){var e=document.querySelector(sel);if(e && e.childNodes[index])e.childNodes[index].nodeValue=tr(fr,anglais);}
        noeud('#salonsPlanifiesOuvrir',0,'✦ Planifier une séance à l’avance ','✦ Schedule a session in advance ');
        noeud('.salons-rendezvous-entete h3',0,'Ta prochaine séance','Your next session');
        noeud('label[for="salonsPlanifiesNom"]',1,' Nom de la séance',' Session name');
        noeud('label[for="salonsPlanifiesDate"]',1,' Début',' Start');
        noeud('label[for="salonsPlanifiesFin"]',1,' Fin',' End');
        noeud('.salons-fuseau',1,' Date et heure de ton appareil',' Date and time on your device');
        noeud('#salonsPlanifiesAnnuaireInfo',1,' Noms et classes visibles · adresses e-mail privées',' Names and classes visible · email addresses private');
        noeud('#salonsPlanifiesValider',0,'Planifier ma séance ','Schedule my session ');
        $('salonsPlanifiesNom').placeholder=tr('Ex. Révisions de mathématiques','E.g. Maths revision');
        $('salonsPlanifiesRecherche').placeholder=tr('Un prénom ou une classe…','A first name or class…');
        $('salonsPlanifiesEffacerRecherche').setAttribute('aria-label',tr('Effacer la recherche','Clear search'));
        $('salonsPlanifiesChoix').setAttribute('aria-label',tr('Camarades sélectionnés','Selected classmates'));
        majSelection(); filtrerAnnuaire();
    }
    function $(id) { return document.getElementById(id); }
    function el(tag, classe, texte) { var e=document.createElement(tag);if(classe)e.className=classe;if(texte!==undefined)e.textContent=texte;return e; }
    var statutCourant = null;
    function statut(texte, erreur) {
        statutCourant = typeof texte === 'function' ? texte : null;
        var e=$('salonsPlanifiesStatut');
        if(e){e.textContent=statutCourant ? statutCourant() : texte;e.classList.toggle('erreur',!!erreur);}
    }
    function traduireStatut() { var e=$('salonsPlanifiesStatut');if(e && statutCourant)e.textContent=statutCourant(); }
    function idDemande() { var a=new Uint8Array(16);crypto.getRandomValues(a);return Array.prototype.map.call(a,function(x){return x.toString(16).padStart(2,'0');}).join(''); }
    function message(code) {
        return ({'auth-requise':tr("Connecte-toi avec Google pour utiliser les salons planifiés.","Sign in with Google to use scheduled sessions."), 'google-requis':tr("Connecte-toi avec ton compte Google.","Sign in with your Google account."), 'classe-requise':tr("Choisis d’abord ton année DP1 ou DP2 dans ton profil.","First choose DP1 or DP2 in your profile."), 'date-invalide':tr("Choisis une date comprise entre 15 minutes et 30 jours à partir de maintenant.","Choose a date between 15 minutes and 30 days from now."), 'fin-invalide':tr("Choisis une heure de fin après le début, dans une limite de 12 heures.","Choose an end time after the start, within 12 hours."), 'inscription-requise':tr("Inscris-toi dans la liste des camarades pour accepter.","Join the classmates list to accept."), 'invitation-terminee':tr("Cette demande est annulée ou la séance a déjà commencé.","This request was cancelled or the session has already started."), 'invite-indisponible':tr("Un camarade n’est plus disponible ou a atteint la limite de demandes.","A classmate is no longer available or has reached the request limit."), 'annuaire-indisponible':tr("Impossible de charger l’annuaire. Réessaie plus tard.","Unable to load the directory. Please try again later."), 'annuaire-limite':tr("L’annuaire est trop volumineux pour être chargé.","The directory is too large to load."), 'limite-quotidienne':tr("La limite quotidienne de salons planifiés est atteinte.","The daily limit for scheduled sessions has been reached."), 'identifiant-utilise':tr("Cette demande a déjà été utilisée avec d’autres informations.","This request has already been used with different details.")})[code] || tr("Service indisponible. Vérifie ta connexion ou réessaie plus tard.","Service unavailable. Check your connection or try again later.");
    }
    function utilisateur() {
        var user=window.firebase && firebase.auth && firebase.auth().currentUser;
        if(!user || user.isAnonymous || !(user.providerData||[]).some(function(p){return p.providerId==='google.com';})) throw new Error('auth-requise');
        return user;
    }
    async function appeler(action, donnees) {
        if(!endpoint)throw new Error('indisponible');
        var user=utilisateur(), generation=generationCompte, token=await user.getIdToken();
        if(generation!==generationCompte || firebase.auth().currentUser!==user)throw new Error('compte-change');
        // Apps Script reçoit le jeton uniquement dans le corps, jamais dans l'URL.
        var res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({actionSalons:action,jeton:token},donnees||{})),cache:'no-store',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer'});
        var data=await res.json().catch(function(){return {};});
        if(generation!==generationCompte || firebase.auth().currentUser!==user)throw new Error('compte-change');
        if(!res.ok || data.success!==true)throw new Error(data.error || 'indisponible');
        return data.resultat;
    }
    function dateLisible(ms, zone) { try {return new Intl.DateTimeFormat(en()?'en-GB':'fr-FR',{timeZone:zone,weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(new Date(ms));} catch(e){return new Date(ms).toLocaleString(en()?'en-GB':'fr-FR');} }
    function afficherErreurPage(code) {
        erreurPageCode=code;
        $('salonsPlanifiesErreur').textContent=!code ? '' : code==='chargement' ? tr('Impossible de charger les séances pour le moment.','Unable to load sessions right now.') : message(code);
    }
    function actualiserTitresOnglets(avenir, histoire) {
        $('salonsOngletavenir').textContent=tr('Séances de pomodoro','Pomodoro sessions')+(avenir===null?'':' · '+avenir);
        $('salonsOnglethistoire').textContent=tr('Mon historique','My history')+(histoire===null?'':' · '+histoire);
    }
    // Mettre à jour uniquement les textes de cartes identiques, sans remplacer
    // les boutons, leur focus, leur état désactivé ou leurs gestionnaires.
    function copierTextes(cible, source) {
        if(cible.nodeType!==source.nodeType || cible.nodeName!==source.nodeName || cible.childNodes.length!==source.childNodes.length)return;
        if(cible.nodeType===Node.TEXT_NODE){if(cible.nodeValue!==source.nodeValue)cible.nodeValue=source.nodeValue;return;}
        for(var i=0;i<cible.childNodes.length;i++)copierTextes(cible.childNodes[i],source.childNodes[i]);
    }
    function traduirePage() {
        var page=$('salonsPlanifiesBandeau');if(!page)return;
        function texte(sel,fr,anglais){var e=page.querySelector(sel);if(e)e.textContent=tr(fr,anglais);}
        function attribut(sel,nom,fr,anglais){var e=page.querySelector(sel);if(e)e.setAttribute(nom,tr(fr,anglais));}
        texte('.salons-page-chemin','STUDYPLAN / SÉANCES','STUDYPLAN / SESSIONS');
        texte('.salons-annonces-kicker','BIEN MIEUX ENSEMBLE','BETTER TOGETHER');
        var titre=$('salonsPageTitre');titre.firstChild.nodeValue=tr('Des moments pour ','Time to ');titre.querySelector('em').textContent=tr('avancer ensemble.','make progress together.');
        texte('.salons-annonces-intro','Retrouve tes demandes, tes prochaines séances et les moments partagés. Les rappels peuvent être retardés ou ne pas arriver.','Find your requests, upcoming sessions and shared moments. Reminders may be delayed or may not arrive.');
        texte('#salonsCompteAvenir + span','à venir','upcoming');
        texte('#salonsCompteHistoire + span','dans ton histoire','in your history');
        texte('.salons-annonces-explication','Tes salons planifiés rejoints, après leur fin. L’historique est personnel et peut être incomplet si la connexion échoue.','Scheduled rooms you joined, after they end. Your history is private and may be incomplete if the connection fails.');
        texte('#salonsEffacerHistoire','Effacer mon historique','Clear my history');
        attribut('.salons-page-rail','aria-label','Navigation','Navigation');
        attribut('#salonsFermerAnnonces','aria-label','Retour à la page précédente','Back to the previous page');
        attribut('#salonsFermerAnnonces','title','Retour','Back');
        attribut('.salons-annonces-tabs','aria-label','Séances','Sessions');
        majNotification(); afficherErreurPage(erreurPageCode);
        if(!donneesPage){
            actualiserTitresOnglets(null,null);
            var vide=$('salonsPlanifiesListe').querySelector('.salons-programme-vide-clair');
            if(vide)vide.textContent=tr('Tes séances apparaîtront ici après connexion.','Your sessions will appear here after you sign in.');
            return;
        }
        var repere=repereDefilement(), salons=donneesPage.salons.filter(function(x){return (x.fin||x.debut)>Date.now();});
        var passes=(donneesPage.historique||[]).filter(function(x){return (x.fin||x.debut)<=Date.now();}).sort(function(a,b){return b.debut-a.debut;});
        actualiserTitresOnglets(salons.length,passes.length);
        function cartes(zone,donnees,constructeur){
            donnees.forEach(function(item){var cible=Array.prototype.find.call(zone.children,function(e){return e.dataset.salonId===String(item.id);});if(cible)copierTextes(cible,constructeur(item));});
        }
        cartes($('salonsPlanifiesListe'),salons,carteSalon);cartes($('salonsPlanifiesHistoriqueListe'),passes,carteHistorique);
        var videAvenir=$('salonsPlanifiesListe').querySelector('.salons-programme-vide-clair');
        if(videAvenir)videAvenir.textContent=tr('Rien de prévu pour le moment. Une belle séance t’attend peut-être bientôt.','Nothing scheduled yet. A great session may be just around the corner.');
        var limite=$('salonsPlanifiesListe').querySelector('p.salons-programme-attente');
        if(limite)limite.textContent=tr('La liste atteint sa limite : certaines séances ne sont pas affichées.','The list has reached its limit: some sessions are not shown.');
        var videHistoire=$('salonsPlanifiesHistoriqueListe').querySelector('.salons-programme-vide-clair');
        if(videHistoire)videHistoire.textContent=tr('Les salons planifiés que tu rejoins apparaîtront ici après leur fin.','Scheduled rooms you join will appear here after they end.');
        conserverDefilement(repere);
    }
    function carteSalon(salon) {
        var carte=el('article','salons-programme-carte');
        var haut=el('div','salons-programme-texte');
        var attente=salon.role==='invite' && salon.reponse!=='accepte' && salon.reponse!=='refuse';
        haut.appendChild(el('span','salons-programme-surtexte',salon.annule?tr('SÉANCE ANNULÉE','SESSION CANCELLED'):salon.role==='organisateur'?tr('TON SALON','YOUR ROOM'):attente?tr('DEMANDE','REQUEST'):salon.reponse==='accepte'?tr('DEMANDE ACCEPTÉE','REQUEST ACCEPTED'):tr('DEMANDE REFUSÉE','REQUEST DECLINED')));
        if(salon.role==='invite')haut.appendChild(el('strong','salons-programme-organisateur',(salon.organisateurNom || tr('Un camarade','A classmate'))+tr(' veut faire une séance',' wants to study with you')));
        haut.appendChild(el('strong','salons-programme-nom',salon.nom));
        haut.appendChild(el('span','salons-programme-date',dateLisible(salon.debut,salon.fuseau)+(salon.fin?' → '+dateLisible(salon.fin,salon.fuseau):'')));carte.appendChild(haut);
        if(salon.role==='invite'&&!salon.annule && salon.debut>Date.now()) {
            ['accepte','refuse'].forEach(function(reponse){
                if(salon.reponse===reponse)return;
                var bouton=el('button',reponse==='accepte'?'salons-programme-accepter':'salons-programme-annuler',reponse==='accepte'?tr('Accepter','Accept'):tr('Refuser','Decline'));bouton.type='button';
                bouton.addEventListener('click',async function(){
                    bouton.disabled=true;
                    try {await appeler('repondre',{id:salon.id,reponse:reponse});await actualiser();}
                    catch(e){afficherErreurPage(e.message);bouton.disabled=false;}
                });carte.appendChild(bouton);
            });
        }
        if(salon.lien && !salon.annule){var lien=el('a','salons-programme-lien',tr('Rejoindre ↗','Join ↗'));lien.href=salon.lien;carte.appendChild(lien);}
        else if(!salon.annule && (salon.role==='organisateur'||salon.reponse==='accepte'))carte.appendChild(el('span','salons-programme-attente',salon.role==='organisateur'?tr('Lien disponible 10 min avant','Link available 10 minutes before'):tr('Rappel et lien environ 5 min avant','Reminder and link about 5 minutes before')));
        if(salon.role==='organisateur'&&!salon.annule && salon.debut>Date.now()) {
            var bouton=el('button','salons-programme-annuler',tr('Annuler','Cancel'));bouton.type='button';bouton.addEventListener('click',async function(){
                if(!window.confirm(tr('Annuler cette séance et fermer le salon ?','Cancel this session and close the room?')))return;
                bouton.disabled=true;try{await appeler('annuler',{id:salon.id});await actualiser();}catch(e){afficherErreurPage(e.message);bouton.disabled=false;}
            });carte.appendChild(bouton);
        }
        return carte;
    }
    function carteHistorique(salon) {
        var carte=el('article','salons-programme-histoire');
        carte.appendChild(el('span','salons-programme-histoire-icone','✦'));
        var texte=el('div','salons-programme-histoire-texte');
        texte.appendChild(el('span','salons-programme-surtexte',salon.role==='organisateur'?tr('ORGANISÉ PAR TOI','ORGANISED BY YOU'):tr('SALON REJOINT','ROOM JOINED')));
        texte.appendChild(el('strong','salons-programme-nom',salon.nom));
        texte.appendChild(el('span','salons-programme-date',dateLisible(salon.debut,salon.fuseau)+(salon.fin?' → '+dateLisible(salon.fin,salon.fuseau):'')));
        if(salon.role!=='organisateur')texte.appendChild(el('span','salons-programme-date',tr('Avec ','With ')+(salon.organisateurNom || tr('un camarade','a classmate'))));
        carte.appendChild(texte);return carte;
    }
    function onglet(nom) {
        ['avenir','histoire'].forEach(function(x){var bouton=$('salonsOnglet'+x);bouton.setAttribute('aria-selected',String(nom===x));$(x==='avenir'?'salonsPlanifiesListe':'salonsPlanifiesHistorique').hidden=nom!==x;});
    }
    // Les demandes vues sont propres au compte et au navigateur. L'ouverture
    // de la liste marque les demandes affichées comme lues, sans les accepter.
    function cleNotifications() {return compteNotifications ? 'studyPlanIB_seances_vues_v1_'+encodeURIComponent(compteNotifications) : '';}
    function lireVues() {
        var vues=Object.create(null);
        try {
            var valeurs=JSON.parse(localStorage.getItem(cleNotifications()) || '[]');
            if(Array.isArray(valeurs))valeurs.slice(-500).forEach(function(id){if(typeof id==='string' && id.length<=128)vues[id]=true;});
        } catch(_) {}
        return vues;
    }
    function majNotification() {
        var bouton=$('salonsPlanifiesAnnonce'), badge=$('salonsPlanifiesBadge');if(!bouton || !badge)return;
        var nombre=demandesEnAttente.filter(function(s){return !invitationsVues[s.id];}).length;
        badge.hidden=!nombre;badge.textContent=nombre>99?'99+':String(nombre);
        bouton.setAttribute('aria-label', en() ? (nombre ? 'Sessions: '+nombre+' unread request'+(nombre===1?'':'s') : 'Sessions: no unread requests') : (nombre ? 'Séances : '+nombre+' demande'+(nombre>1?'s':'')+' non lue'+(nombre>1?'s':'') : 'Séances : aucune demande non lue')); 
    }
    function marquerVues() {
        demandesEnAttente.forEach(function(s){invitationsVues[s.id]=true;});
        try {if(cleNotifications())localStorage.setItem(cleNotifications(),JSON.stringify(Object.keys(invitationsVues).slice(-500)));}catch(_){}
        majNotification();
    }
    function pageOuverte() {return $('salonsPlanifiesBandeau').classList.contains('active');}
    function fermerPage() {
        if(typeof memoireRetour==='function')memoireRetour();
        else if(typeof navigateTo==='function')navigateTo('planning');
        else $('salonsPlanifiesBandeau').classList.remove('active');
        $('salonsPlanifiesAnnonce').focus();
    }
    window.salonsOuvrirPage=function() {
        var page=$('salonsPlanifiesBandeau');if(!page)return;
        page.classList.add('active');page.scrollTop=0;onglet('avenir');marquerVues();actualiser();
        $('salonsPageTitre').focus({preventScroll:true});
    };
    async function noterParticipation(detail) {
        if(!detail || !/^[a-f0-9]{48}$/.test(detail.id) || !window.firebase || !firebase.auth)return;
        try {
            if(configCharge)await configCharge;if(!endpoint)return;
            var authPrincipale=firebase.auth(), principal=authPrincipale.currentUser;
            if(!principal && typeof authPrincipale.onAuthStateChanged==='function')principal=await new Promise(function(resolve){
                var termine=false, retirer=null, timer=setTimeout(function(){fin(null);},12000);
                function fin(user){if(termine)return;termine=true;clearTimeout(timer);if(retirer)retirer();resolve(user);}
                retirer=authPrincipale.onAuthStateChanged(fin,function(){fin(null);});if(termine && retirer)retirer();
            });
            var authSalon=detail.identite==='invite'?firebase.app('salon-focus-invite').auth():firebase.auth();
            var personne=authSalon.currentUser;
            if(!principal || principal.isAnonymous || !personne || personne.uid!==detail.uid)return;
            var jetonSalon=await personne.getIdToken();
            await appeler('participer',{salonId:detail.id,jetonSalon:jetonSalon});
        } catch(e) { /* La séance continue même si l'historique est indisponible. */ }
    }
    function initiales(nom) {
        return String(nom || '').trim().split(/\s+/).filter(Boolean).slice(0,2).map(function(mot){return Array.from(mot)[0] || '';}).join('').toLocaleUpperCase('fr') || '✦';
    }
    function majSelection() {
        var coches=document.querySelectorAll('#salonsPlanifiesEleves input[name=salonsInvite]:checked'), n=coches.length, choix=$('salonsPlanifiesChoix');
        $('salonsPlanifiesSelection').textContent=en() ? n+' / 20 selected' : n+' / 20 sélectionné'+(n>1?'s':'');
        choix.textContent='';choix.hidden=!n;
        coches.forEach(function(check){
            var nom=check.closest('label').querySelector('.salons-programme-personne-nom').textContent;
            var bouton=el('button','salons-choix-personne');bouton.type='button';bouton.setAttribute('aria-label',tr('Retirer ','Remove ')+nom+tr(' de la séance',' from the session'));
            bouton.appendChild(el('span','',nom));var croix=el('span','salons-choix-croix','×');croix.setAttribute('aria-hidden','true');bouton.appendChild(croix);
            bouton.addEventListener('click',function(){check.checked=false;check.dispatchEvent(new Event('change',{bubbles:true}));$('salonsPlanifiesRecherche').focus();});choix.appendChild(bouton);
        });
    }
    function normaliserRecherche(texte) {
        var t=String(texte || '').toLocaleLowerCase('fr').trim();
        try{return t.normalize('NFD').replace(/[\u0300-\u036f]/g,'');}catch(_){return t;}
    }
    function filtrerAnnuaire() {
        var recherche=$('salonsPlanifiesRecherche'), terme=normaliserRecherche(recherche.value), total=0;
        $('salonsPlanifiesEffacerRecherche').hidden=!recherche.value;
        document.querySelectorAll('#salonsPlanifiesEleves .salons-programme-groupe').forEach(function(groupe){
            var lignes=groupe.querySelectorAll('.salons-programme-personne'), trouves=0;
            lignes.forEach(function(ligne){var visible=!terme || ligne.dataset.recherche.indexOf(terme)>=0;ligne.hidden=!visible;if(visible)trouves++;});
            total+=trouves;
            groupe.querySelector('.salons-programme-groupe-compte').textContent=terme ? trouves+' / '+lignes.length : lignes.length+' '+(lignes.length>1?tr('élèves','students'):tr('élève','student'));
            var vide=groupe.querySelector('.salons-programme-vide');vide.hidden=trouves>0;
            vide.querySelector('.salons-programme-vide-texte').textContent=terme && lignes.length ? tr("Aucun résultat dans cette classe.","No results in this class.") : tr("Pas encore de camarades à afficher.","No classmates to display yet.");
        });
        $('salonsPlanifiesResultats').textContent=terme ? total+' '+(total>1?tr("camarades trouvés","classmates found"):tr("camarade trouvé","classmate found")) : '';
    }
    function afficherAnnuaire(data) {
        annuaire=data.eleves||[];var cont=$('salonsPlanifiesEleves');
        var selection=new Set(Array.prototype.map.call(cont.querySelectorAll('input[name=salonsInvite]:checked'),function(e){return e.value;}));cont.textContent='';
        ['DP1','DP2'].forEach(function(classe){
            var groupe=annuaire.filter(function(e){return e.classe===classe;});var field=el('fieldset','salons-programme-groupe');
            var legend=el('legend','salons-programme-classe',classe);field.appendChild(legend);
            var entete=el('div','salons-programme-groupe-entete');
            entete.appendChild(el('span','salons-programme-groupe-titre',tr("La promo ","Class of ")+classe));
            entete.appendChild(el('span','salons-programme-groupe-compte'));field.appendChild(entete);
            var vide=el('div','salons-programme-vide');vide.appendChild(el('span','salons-programme-vide-icone','✦'));vide.appendChild(el('span','salons-programme-vide-texte'));field.appendChild(vide);
            groupe.forEach(function(membre){
                var label=el('label','salons-programme-personne');label.dataset.recherche=normaliserRecherche(membre.nom+' '+classe);
                var check=el('input','salons-programme-personne-check');check.type='checkbox';check.value=membre.id;check.name='salonsInvite';check.checked=selection.has(String(membre.id));label.classList.toggle('selectionnee',check.checked);
                var avatar=el('span','salons-programme-avatar',initiales(membre.nom));avatar.setAttribute('aria-hidden','true');
                var detail=el('span','salons-programme-personne-detail');detail.appendChild(el('strong','salons-programme-personne-nom',membre.nom));detail.appendChild(el('span','salons-programme-personne-promo',classe+' · Studyplan'));
                label.appendChild(check);label.appendChild(avatar);label.appendChild(detail);
                check.addEventListener('change',function(){label.classList.toggle('selectionnee',check.checked);majSelection();});field.appendChild(label);
            });cont.appendChild(field);
        });
        majSelection();filtrerAnnuaire();
        $('salonsPlanifiesVisible').checked=!!data.visible;
        $('salonsPlanifiesVisible').closest('label').hidden=!!data.annuaireAutomatique;
        $('salonsPlanifiesAnnuaireInfo').hidden=!data.annuaireAutomatique;
        $('salonsPlanifiesLimite').hidden=!data.limiteAtteinte;
    }
    // Conserver les cartes inchangées (et le focus) pendant les rafraîchissements.
    function synchroniserCartes(zone, nouvelles) {
        var anciennes=new Map();
        Array.prototype.forEach.call(zone.children,function(carte){if(carte.dataset.salonId)anciennes.set(carte.dataset.salonId,carte);});
        var resultat=nouvelles.map(function(carte,i){
            var ancienne=carte.dataset.salonId ? anciennes.get(carte.dataset.salonId) : zone.children[i];
            return ancienne && ancienne.isEqualNode(carte) ? ancienne : carte;
        });
        resultat.forEach(function(carte,i){if(zone.children[i]!==carte)zone.insertBefore(carte,zone.children[i] || null);});
        while(zone.children.length>resultat.length)zone.lastElementChild.remove();
    }
    function repereDefilement() {
        if(!pageOuverte())return null;
        var page=$('salonsPlanifiesBandeau'), haut=page.getBoundingClientRect().top;
        var cartes=page.querySelectorAll('.salons-programme-carte, .salons-programme-histoire');
        for(var i=0;i<cartes.length;i++){
            var r=cartes[i].getBoundingClientRect();
            if(r.height && r.bottom>haut && r.top<page.getBoundingClientRect().bottom)return {page:page,carte:cartes[i],zone:cartes[i].parentElement,id:cartes[i].dataset.salonId,haut:r.top};
        }
        return null;
    }
    function conserverDefilement(repere) {
        if(!repere || !pageOuverte())return;
        var carte=repere.carte.isConnected ? repere.carte : Array.prototype.find.call(repere.zone.children,function(e){return e.dataset.salonId===repere.id;});
        if(!carte)return;
        var ecart=carte.getBoundingClientRect().top-repere.haut;
        if(Math.abs(ecart)>1)repere.page.scrollTop+=ecart;
    }
    async function actualiser() {
        if(essaiActif && Date.now()>=essaiActif.fin){endpoint='';essaiActif=null;try{sessionStorage.removeItem(cleEssai);}catch(_){}$('salonsPlanifiesAnnonce').hidden=true;if(pageOuverte())fermerPage();statut(function(){return tr('L’essai est terminé sur cet onglet.','The trial has ended in this tab.');},false);return;}
        if(!endpoint)return;if(rafraichit){rafraichirEncore=true;return;}rafraichit=true;
        try {
            var data=await appeler('liste'), zone=$('salonsPlanifiesListe'), historique=$('salonsPlanifiesHistoriqueListe'), bouton=$('salonsPlanifiesAnnonce'), repere=repereDefilement();
            donneesPage=data;
            var salons=data.salons.filter(function(s){return (s.fin || s.debut)>Date.now();});
            var passes=(data.historique || []).filter(function(s){return (s.fin || s.debut)<=Date.now();}).sort(function(a,b){return b.debut-a.debut;});
            var enAttente=salons.filter(function(s){return s.role==='invite' && !s.annule && s.debut>Date.now() && (!s.reponse || s.reponse==='attente');});
            demandesEnAttente=enAttente;
            bouton.hidden=false;
            if(pageOuverte() && !$('salonsPlanifiesListe').hidden)marquerVues();else majNotification();
            $('salonsCompteAvenir').textContent=salons.length; $('salonsCompteHistoire').textContent=passes.length;
            actualiserTitresOnglets(salons.length,passes.length);
            var cartes=salons.map(function(s){var c=carteSalon(s);c.dataset.salonId=String(s.id);return c;});
            if(!cartes.length)cartes.push(el('p','salons-programme-vide-clair',tr('Rien de prévu pour le moment. Une belle séance t’attend peut-être bientôt.','Nothing scheduled yet. A great session may be just around the corner.')));
            if(data.limiteAtteinte)cartes.push(el('p','salons-programme-attente',tr('La liste atteint sa limite : certaines séances ne sont pas affichées.','The list has reached its limit: some sessions are not shown.')));
            var souvenirs=passes.map(function(s){var c=carteHistorique(s);c.dataset.salonId=String(s.id);return c;});
            if(!souvenirs.length)souvenirs.push(el('p','salons-programme-vide-clair',tr('Les salons planifiés que tu rejoins apparaîtront ici après leur fin.','Scheduled rooms you join will appear here after they end.')));
            synchroniserCartes(zone,cartes);synchroniserCartes(historique,souvenirs);
            $('salonsEffacerHistoire').hidden=!passes.length;
            afficherErreurPage('');
            conserverDefilement(repere);
        } catch(e) {
            if(e.message!=='compte-change' && endpoint && window.firebase && firebase.auth && firebase.auth().currentUser){$('salonsPlanifiesAnnonce').hidden=false;afficherErreurPage('chargement');}
        } finally {rafraichit=false;if(rafraichirEncore){rafraichirEncore=false;actualiser();}}
    }
    async function ouvrir() {
        statut(function(){return tr("Connexion au service de planification…","Connecting to the scheduling service…");},false);
        if(!chargerConfiguration || !await chargerConfiguration()) {statut(function(){return tr("Impossible de vérifier le service. Vérifie ta connexion puis réessaie.","Unable to check the service. Check your connection and try again.");},true);return;}
        if(!endpoint){statut(function(){return tr("La planification n’est pas disponible sur cet onglet. Les salons immédiats restent disponibles.","Scheduling is unavailable in this tab. Immediate rooms are still available.");},true);return;}
        statut(function(){return tr("Préparation de la séance…","Preparing the session…");},false);
        try {afficherAnnuaire(await appeler('membres'));statut('',false);$('salonsPlanifiesForm').hidden=false;}
        catch(e){if(e.message!=='compte-change')statut(function(){return message(e.message);},true);}
    }
    async function sauvegarderVisibilite(event) {
        var toggle=event.target, valeur=toggle.checked;toggle.disabled=true;
        try{await appeler('inscription',{visible:valeur});statut(function(){return valeur?tr("Tu apparais dans la liste et tu acceptes les demandes de séance.","You appear in the list and accept session requests."):tr("Tu n’apparais plus dans la liste et les futurs rappels de séance sont désactivés.","You no longer appear in the list and future session reminders are disabled.");},false);await ouvrir();}
        catch(e){toggle.checked=!valeur;statut(function(){return message(e.message);},true);}finally{toggle.disabled=false;}
    }
    async function programmer(event) {
        event.preventDefault();var bouton=$('salonsPlanifiesValider'), nom=$('salonsPlanifiesNom').value.trim(), debut=new Date($('salonsPlanifiesDate').value).getTime(), fin=new Date($('salonsPlanifiesFin').value).getTime();
        var invites=Array.prototype.map.call(document.querySelectorAll('#salonsPlanifiesEleves input:checked'),function(e){return e.value;});
        var fuseau=Intl.DateTimeFormat().resolvedOptions().timeZone;
        if(!nom || !Number.isFinite(debut) || debut<Date.now()+15*60000 || debut>Date.now()+30*86400000) {statut(function(){return tr("Choisis un nom et une date entre 15 minutes et 30 jours à partir de maintenant.","Choose a name and a date between 15 minutes and 30 days from now.");},true);return;}
        if(!Number.isFinite(fin) || fin<=debut || fin>debut+12*3600000){statut(function(){return message('fin-invalide');},true);return;}
        if(invites.length>20){statut(function(){return tr("Choisis au maximum 20 camarades.","Choose up to 20 classmates.");},true);return;}
        var contenu=JSON.stringify([nom,debut,fin,fuseau,invites]);
        if(signature!==contenu){signature=contenu;demandeId=idDemande();}
        bouton.disabled=true;statut(function(){return tr("Enregistrement de la séance…","Saving the session…");},false);
        try {
            var resultat=await appeler('creer',{nom:nom,debut:debut,fin:fin,fuseau:fuseau,invites:invites,demandeId:demandeId});
            statut(function(){return resultat.annule ? tr("Cette séance identique a déjà été annulée. Change les détails pour en créer une nouvelle.","This identical session has already been cancelled. Change the details to create a new one.") : resultat.deja ? tr("Cette séance existe déjà : aucun rappel supplémentaire n’a été créé.","This session already exists: no extra reminder was created.") : tr("Séance enregistrée. Retrouve-la dans tes séances.","Session saved. Find it in your sessions.");},!!resultat.annule);
            $('salonsPlanifiesForm').hidden=true;$('salonsPlanifiesNom').value='';$('salonsPlanifiesDate').value='';$('salonsPlanifiesFin').value='';$('salonsPlanifiesRecherche').value='';$('salonsPlanifiesEleves').textContent='';majSelection();demandeId='';signature='';await actualiser();
        } catch(e) {statut(function(){return message(e.message)+tr(" Si l’enregistrement n’a pas été confirmé, utilise le même formulaire pour réessayer."," If saving was not confirmed, use the same form to try again.");},true);}
        finally {bouton.disabled=false;}
    }
    function init() {
        var racine=$('salonCreer'), flamme=$('joursFlamme'), header=flamme && flamme.closest('header');if(!racine||!flamme||!header||$('salonsPlanifiesOuvrir'))return;
        var section=el('section','salons-planification');
        section.innerHTML=
            '<button type="button" id="salonsPlanifiesOuvrir" class="salons-programme-ouvrir">✦ Planifier une séance à l’avance <span>↗</span></button>'+
            '<p id="salonsPlanifiesStatut" class="salons-programme-statut" role="status" aria-live="polite"></p>'+
            '<form id="salonsPlanifiesForm" hidden>'+
                '<div class="salons-rendezvous">'+
                    '<div class="salons-rendezvous-entete"><span class="salons-rendezvous-icone" aria-hidden="true">✧</span><div><span class="salons-rendezvous-surtitre">UN MOMENT POUR AVANCER</span><h3>Ta prochaine séance<span>.</span></h3></div></div>'+
                    '<div class="salons-champ"><label for="salonsPlanifiesNom"><span>01</span> Nom de la séance</label><input id="salonsPlanifiesNom" type="text" maxlength="60" required placeholder="Ex. Révisions de mathématiques" autocomplete="off"></div>'+
                    '<div class="salons-horaires"><div class="salons-champ"><label for="salonsPlanifiesDate"><span>02</span> Début</label><input id="salonsPlanifiesDate" type="datetime-local" required></div>'+
                    '<div class="salons-champ"><label for="salonsPlanifiesFin"><span>03</span> Fin</label><input id="salonsPlanifiesFin" type="datetime-local" required></div></div>'+
                    '<p class="salons-fuseau"><span aria-hidden="true">◷</span> Date et heure de ton appareil</p>'+
                '</div>'+
                '<label class="salons-programme-visibilite"><input id="salonsPlanifiesVisible" type="checkbox"><span>Je souhaite apparaître dans la liste et recevoir des demandes de séance. Mon adresse reste privée.</span></label>'+
                '<div class="salons-programme-liste-en-tete"><div><span class="salons-programme-surtitre">BIEN MIEUX ENSEMBLE</span><p class="salons-programme-liste-titre">Choisis tes camarades</p></div><span id="salonsPlanifiesSelection" class="salons-programme-selection" aria-live="polite">0 / 20 sélectionné</span></div>'+
                '<p class="salons-programme-liste-aide">Compose ton équipe · 20 personnes maximum</p>'+
                '<div id="salonsPlanifiesChoix" class="salons-choix" role="group" aria-label="Camarades sélectionnés" hidden></div>'+
                '<div class="salons-recherche"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.3" stroke="currentColor" stroke-width="1.8"/><path d="m15.1 15.1 4.2 4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><label for="salonsPlanifiesRecherche" class="salons-accessible-only">Rechercher un camarade</label><input id="salonsPlanifiesRecherche" type="search" maxlength="120" placeholder="Un prénom ou une classe…" autocomplete="off" aria-describedby="salonsPlanifiesResultats"><button type="button" id="salonsPlanifiesEffacerRecherche" aria-label="Effacer la recherche" hidden>✕</button></div>'+
                '<p id="salonsPlanifiesResultats" class="salons-recherche-resultats" aria-live="polite"></p>'+
                '<div id="salonsPlanifiesEleves" class="salons-programme-eleves"></div><p id="salonsPlanifiesLimite" hidden>La liste atteint sa limite : tous les membres ne sont pas affichés.</p>'+
                '<p id="salonsPlanifiesAnnuaireInfo" class="salons-programme-confidentiel" hidden><span aria-hidden="true">✧</span> Noms et classes visibles · adresses e-mail privées</p>'+
                '<button class="salons-programme-valider" id="salonsPlanifiesValider" type="submit">Planifier ma séance <span aria-hidden="true">↗</span></button>'+
            '</form>';

        racine.insertAdjacentElement('afterend',section);
        traduireFormulaire();
        document.addEventListener('studyplan:langue', traduireFormulaire);
        document.addEventListener('studyplan:langue', traduireStatut);
        var boutonAnnonce=el('button','salons-programme-notification');boutonAnnonce.type='button';boutonAnnonce.id='salonsPlanifiesAnnonce';boutonAnnonce.hidden=true;boutonAnnonce.setAttribute('aria-label','Séances : aucune demande non lue');boutonAnnonce.setAttribute('aria-expanded','false');boutonAnnonce.setAttribute('aria-controls','salonsPlanifiesBandeau');boutonAnnonce.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="1.8"/><path d="m4.5 7 6.1 4.6a2.3 2.3 0 0 0 2.8 0L19.5 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span id="salonsPlanifiesBadge" class="salons-programme-badge" aria-hidden="true" hidden></span>';flamme.insertAdjacentElement('beforebegin',boutonAnnonce);
        var bandeau=el('section','app-panel salons-programme-bandeau');bandeau.id='salonsPlanifiesBandeau';bandeau.setAttribute('aria-labelledby','salonsPageTitre');
        bandeau.innerHTML='<div class="salons-page-layout">'+
            '<aside class="salons-page-rail" aria-label="Navigation"><span class="salons-page-logo" aria-hidden="true">S</span><button type="button" id="salonsFermerAnnonces" class="salons-page-retour" aria-label="Retour à la page précédente" title="Retour"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="salons-page-rail-icone" aria-hidden="true">✉</span></aside>'+
            '<main class="salons-programme-bandeau-inner"><header class="salons-annonces-hero"><p class="salons-page-chemin">STUDYPLAN / SÉANCES</p><p class="salons-annonces-kicker">BIEN MIEUX ENSEMBLE</p><h1 id="salonsPageTitre" tabindex="-1">Des moments pour <em>avancer ensemble.</em></h1><p class="salons-annonces-intro">Retrouve tes demandes, tes prochaines séances et les moments partagés. Les rappels peuvent être retardés ou ne pas arriver.</p><div class="salons-annonces-stats"><div><strong id="salonsCompteAvenir">0</strong><span>à venir</span></div><div><strong id="salonsCompteHistoire">0</strong><span>dans ton histoire</span></div></div></header><div class="salons-annonces-contenu"><div class="salons-annonces-tabs" role="tablist" aria-label="Séances"><button type="button" id="salonsOngletavenir" role="tab" aria-selected="true" aria-controls="salonsPlanifiesListe">Séances de pomodoro</button><button type="button" id="salonsOnglethistoire" role="tab" aria-selected="false" aria-controls="salonsPlanifiesHistorique">Mon historique</button></div><p id="salonsPlanifiesErreur" role="status"></p><div id="salonsPlanifiesListe" class="salons-programme-liste" role="tabpanel" aria-labelledby="salonsOngletavenir"><p class="salons-programme-vide-clair">Tes séances apparaîtront ici après connexion.</p></div><div id="salonsPlanifiesHistorique" role="tabpanel" aria-labelledby="salonsOnglethistoire" hidden><p class="salons-annonces-explication">Tes salons planifiés rejoints, après leur fin. L’historique est personnel et peut être incomplet si la connexion échoue.</p><div id="salonsPlanifiesHistoriqueListe" class="salons-programme-liste"></div><button type="button" id="salonsEffacerHistoire" class="salons-effacer-histoire" hidden>Effacer mon historique</button></div></div></main></div>';
        ($('app-pages')||document.body).appendChild(bandeau);
        traduirePage();
        document.addEventListener('studyplan:langue', traduirePage);
        boutonAnnonce.addEventListener('click',function(){if(typeof navigateTo==='function')navigateTo('invitations');else window.salonsOuvrirPage();});
        $('salonsFermerAnnonces').addEventListener('click',fermerPage);
        new MutationObserver(function(){boutonAnnonce.setAttribute('aria-expanded',String(pageOuverte()));}).observe(bandeau,{attributes:true,attributeFilter:['class']});
        $('salonsOngletavenir').addEventListener('click',function(){onglet('avenir');marquerVues();});$('salonsOnglethistoire').addEventListener('click',function(){onglet('histoire');});
        $('salonsEffacerHistoire').addEventListener('click',async function(){if(!window.confirm(tr('Effacer ton historique personnel des salons planifiés ?','Clear your personal history of scheduled rooms?')))return;try{await appeler('effacer-historique');await actualiser();}catch(e){afficherErreurPage(e.message);}});
        window.addEventListener('studyplan:salon-rejoint',function(e){noterParticipation(e.detail);});
        window.addEventListener('storage',function(e){if(cleNotifications() && e.key===cleNotifications()){invitationsVues=lireVues();majNotification();}});
        $('salonsPlanifiesOuvrir').addEventListener('click',ouvrir);$('salonsPlanifiesVisible').addEventListener('change',sauvegarderVisibilite);$('salonsPlanifiesForm').addEventListener('submit',programmer);
        $('salonsPlanifiesRecherche').addEventListener('input',filtrerAnnuaire);
        // Entrée valide la recherche, jamais la création d'une séance.
        $('salonsPlanifiesRecherche').addEventListener('keydown',function(e){if(e.key==='Enter' && !e.isComposing)e.preventDefault();});
        $('salonsPlanifiesEffacerRecherche').addEventListener('click',function(){$('salonsPlanifiesRecherche').value='';filtrerAnnuaire();$('salonsPlanifiesRecherche').focus();});
        var configurationPrete=false;
        chargerConfiguration=function(){
            if(configurationPrete)return Promise.resolve(true);
            if(configCharge)return configCharge;
            configCharge=fetch('data/salons-planifies.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error();return r.json();}).then(function(config){
            // Aucun jeton ne peut partir vers une URL autre que celle contrôlée.
            var publicActive=config.url===URL_SERVICE, minuterie=null, uidCourant='', authBranchee=false;
            if(config.url && !publicActive)throw new Error('configuration-invalide');
            if(publicActive)endpoint=URL_SERVICE;
            var panneauEssai=null;
            try {
                if(!publicActive && new URL(location.href).searchParams.get('essai-salons')==='1') {
                    panneauEssai=el('div','salons-essai');panneauEssai.innerHTML='<strong></strong><p></p><button type="button" id="salonsEssaiActiver"></button><span id="salonsEssaiStatut" role="status"></span>';
                    traduireEssai();
                    header.insertAdjacentElement('afterend',panneauEssai);
                }
            } catch(_) {}
            function traduireEssai(){
                if(!panneauEssai)return;
                panneauEssai.querySelector('strong').textContent=tr('Essai privé des salons planifiés','Private trial of scheduled rooms');
                panneauEssai.querySelector('p').textContent=tr('Sur cet onglet et ce compte uniquement. Les séances et mails de test sont réels. Les élèves ne sont pas invités automatiquement.','Only in this tab and for this account. Test sessions and emails are real. Students are not invited automatically.');
                $('salonsEssaiActiver') ? $('salonsEssaiActiver').textContent=tr('Activer l’essai pour mon compte','Enable the trial for my account') : panneauEssai.querySelector('button').textContent=tr('Activer l’essai pour mon compte','Enable the trial for my account');
                var statutEssai=panneauEssai.querySelector('#salonsEssaiStatut');
                var messages={actif:[' Essai actif sur cet onglet.',' Trial active in this tab.'],connexion:[' Connecte-toi d’abord avec Google.',' Sign in with Google first.'],impossible:[' Impossible d’activer l’essai dans ce navigateur.',' Unable to enable the trial in this browser.']};
                var texte=messages[statutEssai.dataset.etat];statutEssai.textContent=texte?tr(texte[0],texte[1]):'';
            }
            function etatEssai(code){if(!panneauEssai)return;panneauEssai.querySelector('#salonsEssaiStatut').dataset.etat=code;traduireEssai();}
            document.addEventListener('studyplan:langue',traduireEssai);
            function lireEssai(user){
                try{var e=JSON.parse(sessionStorage.getItem(cleEssai)||'null');return e && user && !user.isAnonymous && e.uid===user.uid && Number.isFinite(e.fin) && e.fin>Date.now() && e.fin<=Date.now()+6*3600000 ? e : null;}catch(_){return null;}
            }
            function demarrer(user) {
                var e=publicActive?null:lireEssai(user);essaiActif=e;
                endpoint=publicActive||e?URL_SERVICE:'';
                if(endpoint){if(!minuterie)minuterie=setInterval(actualiser,60000);actualiser();}
                etatEssai(e?'actif':'');
            }
            if(panneauEssai)$('salonsEssaiActiver').addEventListener('click',function(){
                var user;
                try {user=utilisateur();}catch(_){etatEssai('connexion');return;}
                if(!window.confirm(tr('Activer l’essai pour ton compte dans cet onglet ? Les séances créées et les éventuels rappels seront réels.','Enable the trial for your account in this tab? Sessions created and any reminders will be real.')))return;
                try {sessionStorage.setItem(cleEssai,JSON.stringify({uid:user.uid,fin:Date.now()+6*3600000}));}catch(_){etatEssai('impossible');return;}
                demarrer(user);
            });
            function brancherAuth(){
                if(authBranchee)return true;
                try {
                    if(!window.firebase || typeof firebase.auth!=='function' || (firebase.apps && !firebase.apps.length))return false;
                    firebase.auth().onAuthStateChanged(function(user){
                        var uid=user && user.uid || '';
                        if(uidCourant!==uid){generationCompte++;donneesPage=null;actualiserTitresOnglets(null,null);$('salonsPlanifiesListe').textContent='';$('salonsPlanifiesHistoriqueListe').textContent='';afficherErreurPage('');$('salonsCompteAvenir').textContent='0';$('salonsCompteHistoire').textContent='0';$('salonsEffacerHistoire').hidden=true;if(uidCourant && pageOuverte())fermerPage();$('salonsPlanifiesAnnonce').hidden=true;$('salonsPlanifiesAnnonce').setAttribute('aria-expanded','false');compteNotifications=uid;invitationsVues=uid?lireVues():Object.create(null);demandesEnAttente=[];majNotification();$('salonsPlanifiesRecherche').value='';$('salonsPlanifiesEleves').textContent='';majSelection();$('salonsPlanifiesForm').hidden=true;statut('',false);}
                        uidCourant=uid;demarrer(user);
                    });
                    authBranchee=true;return true;
                } catch(_){return false;}
            }
            window.addEventListener('focus',brancherAuth);
            document.addEventListener('visibilitychange',function(){if(!document.hidden)brancherAuth();});
            $('salonsPlanifiesOuvrir').addEventListener('click',brancherAuth);
            if(!brancherAuth()){
                if(publicActive)demarrer(null);
                // Firebase est chargé à la demande par Mon compte, parfois
                // après ce module ; ne pas perdre l'événement de connexion.
                var tentativesAuth=0, attendreAuth=setInterval(function(){
                    if(brancherAuth() || ++tentativesAuth>=60)clearInterval(attendreAuth);
                },2000);
            }
            configurationPrete=true;return true;
        }).catch(function(){return false;}).then(function(ok){if(!ok)configCharge=null;return ok;});
            return configCharge;
        };
        chargerConfiguration();
        if(window.__memoireInvitationsEnAttente && typeof memoireAller==='function'){window.__memoireInvitationsEnAttente=false;memoireAller('invitations');}
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
