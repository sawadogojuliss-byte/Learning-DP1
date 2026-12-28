/* Nouveautés de tutoriels : un seul aperçu par arrivée sur le planning.
   Les comptes synchronisent les identifiants déjà présentés ; les invités
   les conservent uniquement sur cet appareil. Aucune vidéo n'est publiée ici. */
(function () {
    'use strict';
    var cleInvite = 'studyPlanIB_tutoriels_annonces_invite_v1';
    var occupe = false, differe = false, dialogue = null, actif = null, retourFocus = null, timer = null, authBranchee = false, identite = null;
    function fr(a, b) { return typeof tutorielBilingue === 'function' ? tutorielBilingue(a, b) : a; }
    function echap(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
    function planningVisible() {
        var planning = document.getElementById('planningModal');
        return !!(planning && planning.classList.contains('active') && !document.querySelector('.app-panel.active'));
    }
    function utilisateur() {
        try { var u = window.firebase && firebase.auth && firebase.auth().currentUser; return u && !u.isAnonymous && u.uid ? u : null; } catch(e) { return null; }
    }
    function lireInvite() { try { var a = JSON.parse(localStorage.getItem(cleInvite) || '[]'); return Array.isArray(a) ? a : []; } catch(e) { return []; } }
    function lireEtat(u) {
        if (!u) return Promise.resolve(lireInvite());
        return firebase.firestore().collection('tutoriel_annonces_lues').doc(u.uid).get().then(function(doc) {
            var d = doc.exists ? doc.data() : null;
            return d && Array.isArray(d.videos) ? d.videos.filter(function(x){return typeof x === 'string';}) : [];
        });
    }
    function fermer() {
        if (!dialogue) return;
        var d=dialogue; dialogue=null; actif=null;
        if (d.open && d.close) d.close();
        d.remove();
        if (retourFocus && retourFocus.isConnected) retourFocus.focus();
        retourFocus=null;
    }
    function memoriser(u, ids) {
        if (u) {
            var maintenant = utilisateur();
            if (!maintenant || maintenant.uid !== u.uid) return Promise.reject(new Error('compte-change'));
            var ajouter = firebase.firestore.FieldValue.arrayUnion.apply(null, ids);
            return firebase.firestore().collection('tutoriel_annonces_lues').doc(u.uid).set({videos: ajouter}, {merge:true});
        }
        try { localStorage.setItem(cleInvite, JSON.stringify(Array.from(new Set(lireInvite().concat(ids))))); return Promise.resolve(); }
        catch(e) { return Promise.reject(e); }
    }
    function ouvrir(videos, u) {
        if (!planningVisible() || dialogue || !videos.length || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
        retourFocus=document.activeElement;
        var d=document.createElement('dialog'); d.className='tuto-nouveautes'; d.setAttribute('aria-labelledby','tutoNouveautesTitre');
        var pluriel=videos.length>1;
        var items=videos.map(function(v,i){return '<li class="tuto-nouv-item"><span class="tuto-nouv-num">'+String(i+1).padStart(2,'0')+'</span><span class="tuto-nouv-item-texte"><span class="tuto-nouv-section">'+echap(v.section || fr('Tutoriel','Tutorial'))+'</span><strong>'+echap(v.titre)+'</strong></span><span class="tuto-nouv-mini-play" aria-hidden="true">▶</span></li>';}).join('');
        d.innerHTML='<div class="tuto-nouv-entete"><div class="tuto-nouv-marque"><span class="tuto-nouv-embleme">✦</span><span>STUDYPLAN <i> / </i> '+fr('LE GUIDE','THE GUIDE')+'</span></div><button class="tuto-nouv-fermer" type="button" aria-label="'+fr('Fermer et voir plus tard','Close and see later')+'">×</button></div>'+
        '<div class="tuto-nouv-hero"><div class="tuto-nouv-hero-texte"><span class="tuto-nouv-kicker"><span></span>'+fr('DE NOUVELLES IDÉES POUR TOI','FRESH IDEAS FOR YOU')+'</span><h2 id="tutoNouveautesTitre">'+(pluriel?fr('Des nouveautés <em>à découvrir.</em>','New things <em>to discover.</em>'):fr('Une nouveauté <em>à découvrir.</em>','Something new <em>to discover.</em>'))+'</h2><p>'+fr('Pendant ton absence, notre guide s’est enrichi. Retrouve ici les vidéos que tu n’as pas encore découvertes.','While you were away, our guide grew. Find the videos you have not discovered yet here.')+'</p></div><div class="tuto-nouv-art" aria-hidden="true"><span class="tuto-nouv-orbite"></span><span class="tuto-nouv-film"><span>✦</span><b>▶</b><small>STUDYPLAN<br>VIDEO GUIDE</small></span></div></div>'+
        '<div class="tuto-nouv-corps"><div class="tuto-nouv-liste-titre"><div><span>'+fr('TON ESPACE TUTORIEL','YOUR TUTORIAL SPACE')+'</span><h3>'+fr('À voir à ton rythme','Explore at your own pace')+'</h3></div><span class="tuto-nouv-compte">'+videos.length+' '+(pluriel?fr('VIDÉOS','VIDEOS'):fr('VIDÉO','VIDEO'))+'</span></div><ul class="tuto-nouv-liste">'+items+'</ul><p class="tuto-nouv-erreur" role="status" aria-live="polite"></p><div class="tuto-nouv-actions"><button type="button" class="tuto-nouv-plus-tard">'+fr('Plus tard','Maybe later')+'</button><button type="button" class="tuto-nouv-vu">'+fr('J’ai vu','Got it')+'</button><button type="button" class="tuto-nouv-voir">'+fr('Découvrir les tutoriels','Explore tutorials')+' <span aria-hidden="true">↗</span></button></div><p class="tuto-nouv-note">'+fr('À ton rythme, quand tu veux.','At your own pace, whenever you like.')+'</p></div>';
        document.body.appendChild(d); dialogue=d; actif={videos:videos,user:u};
        function plusTard(){ differe=true; fermer(); }
        d.addEventListener('cancel',function(e){e.preventDefault();plusTard();});
        d.querySelector('.tuto-nouv-fermer').onclick=plusTard;
        d.querySelector('.tuto-nouv-plus-tard').onclick=plusTard;
        function valider(aller){
            var buttons=d.querySelectorAll('.tuto-nouv-actions button'); buttons.forEach(function(b){b.disabled=true;});
            d.querySelector('.tuto-nouv-erreur').textContent='';
            var sauvegarde=memoriser(u,videos.map(function(v){return v.id;}));
            if (aller) {
                // La navigation reste possible même hors ligne. En cas d'échec,
                // les vidéos resteront annoncées lors d'une prochaine visite.
                sauvegarde.catch(function(){});
                differe=true; fermer();
                if(typeof memoireAller==='function') memoireAller('tutoriel'); else if(typeof navigateTo==='function') navigateTo('tutoriel');
                return;
            }
            sauvegarde.then(function(){ differe=true; fermer(); }).catch(function(){buttons.forEach(function(b){b.disabled=false;});d.querySelector('.tuto-nouv-erreur').textContent=fr('Impossible de mémoriser ton choix. Réessaie ou choisis « Plus tard ».','Could not save your choice. Try again or choose “Maybe later”.');});
        }
        d.querySelector('.tuto-nouv-vu').onclick=function(){valider(false);};
        d.querySelector('.tuto-nouv-voir').onclick=function(){valider(true);};
        d.showModal(); d.querySelector('.tuto-nouv-voir').focus();
    }
    function actualiser() {
        if (timer) clearTimeout(timer);
        timer=setTimeout(function(){
            if (occupe || dialogue || differe || !planningVisible() || !window.tutorielCharge || typeof tutorielPublies!=='function') return;
            var disponibles=tutorielPublies(tutorielListe).slice().sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''));});
            if (!disponibles.length) return;
            occupe=true;
            Promise.resolve(typeof boiteFirebasePret==='function' ? boiteFirebasePret() : null).then(function(){
                var u=utilisateur();
                if (!authBranchee && window.firebase && firebase.auth) {
                    authBranchee=true;
                    firebase.auth().onAuthStateChanged(function(current){
                        var id=current && !current.isAnonymous ? current.uid : '';
                        if (identite !== null && identite !== id) { fermer(); differe=false; }
                        identite=id;
                        actualiser();
                    });
                }
                // Un compte en cours de restauration ne doit pas être traité comme un invité.
                if (!u && window.compteSession && window.compteSession.sub) return;
                return lireEtat(u).then(function(vus){
                    if ((utilisateur() && !u) || (u && (!utilisateur() || utilisateur().uid!==u.uid))) return;
                    var deja=new Set(vus);
                    var actuels=new Set(tutorielPublies(tutorielListe).map(function(v){return v.id;}));
                    ouvrir(disponibles.filter(function(v){return actuels.has(v.id) && !deja.has(v.id);}),u);
                });
            }).catch(function(){ /* ne jamais marquer comme lu si la lecture échoue */ }).then(function(){occupe=false;});
        },120);
    }
    window.TutorielAnnonce={actualiser:actualiser};
    var observer=new MutationObserver(actualiser);
    var planning=document.getElementById('planningModal'); if(planning) observer.observe(planning,{attributes:true,attributeFilter:['class']});
    document.querySelectorAll('.app-panel').forEach(function(el){observer.observe(el,{attributes:true,attributeFilter:['class']});});
    document.addEventListener('studyplan:langue',function(){ if(actif && dialogue){var v=actif.videos,u=actif.user;fermer();ouvrir(v,u);} });
    actualiser();
}());
