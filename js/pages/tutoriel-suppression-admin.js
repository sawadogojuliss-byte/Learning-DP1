/* Interface de confirmation : l'autorisation, le quorum et le retrait doivent
   être contrôlés par le service de confiance, jamais par cette interface. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StudyplanTutorielSuppressionAdmin = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    function etatValide(e) {
        return e && Number.isInteger(e.confirmations) && typeof e.aConfirme === 'boolean'
            && ((e.statut === 'aucune' && e.confirmations === 0 && !e.aConfirme)
                || (e.statut === 'en_attente' && e.confirmations >= 1 && e.confirmations < 3)
                || (e.statut === 'supprimee' && e.confirmations === 3));
    }
    function monter(conteneur, videos, confirmer) {
        if (!conteneur || !conteneur.ownerDocument || !Array.isArray(videos) || typeof confirmer !== 'function') throw new Error('interface-indisponible');
        var vus = new Set();
        videos.forEach(function (v) {
            if (!v || typeof v.id !== 'string' || !v.id || v.id !== v.id.trim() || vus.has(v.id) || typeof v.titre !== 'string' || typeof v.at !== 'string' || !v.at || !etatValide(v.suppression)) throw new Error('liste-invalide');
            vus.add(v.id);
        });
        var doc = conteneur.ownerDocument;
        function element(tag, classe, texte) { var el=doc.createElement(tag); if(classe)el.className=classe; if(texte!==undefined)el.textContent=texte; return el; }
        var zone=element('section','tsa');
        zone.append(element('h2','tsa-titre','Demandes de suppression'),element('p','tsa-intro','Une vidéo est supprimée après confirmation de trois comptes administrateurs distincts.'));
        var liste=element('div','tsa-liste'); zone.appendChild(liste); conteneur.replaceChildren(zone);
        videos.forEach(function (video) {
            var etat=Object.assign({}, video.suppression), occupe=false, verificationRequise=false;
            var carte=element('section','tsa-carte');carte.setAttribute('data-video-id',video.id);
            var titre=element('h3','tsa-nom',video.titre), statut=element('p','tsa-statut');statut.setAttribute('role','status');
            var bouton=element('button','tsa-supprimer');bouton.type='button';
            var erreur=element('p','tsa-erreur');erreur.setAttribute('role','alert');
            carte.append(titre,statut,bouton,erreur);liste.appendChild(carte);
            function actualiser() {
                statut.textContent=etat.statut==='supprimee' ? 'Vidéo supprimée · 3 confirmations sur 3' : 'Confirmations : '+etat.confirmations+' sur 3';
                bouton.textContent=verificationRequise ? 'Vérification nécessaire' : etat.statut==='supprimee' ? 'Vidéo supprimée' : etat.aConfirme ? 'Déjà confirmé' : etat.statut==='aucune' ? 'Supprimer' : 'Confirmer la suppression';
                bouton.disabled=occupe || verificationRequise || etat.aConfirme || etat.statut==='supprimee';
            }
            bouton.addEventListener('click',function () {
                if (occupe || bouton.disabled) return;
                erreur.textContent='';
                var dialog=element('dialog','tsa-dialog');
                if (typeof dialog.showModal !== 'function') { erreur.textContent='La confirmation est indisponible sur ce navigateur ; aucune demande n’a été envoyée.'; return; }
                var wrapper=element('div','tsa-dialog-contenu');
                var nom=element('h3','tsa-dialog-titre','Confirmer la suppression');
                var texte=element('p','tsa-dialog-texte');
                texte.textContent='Confirmer pour « '+video.titre+' » ? Votre compte comptera parmi les trois confirmations nécessaires.';
                var boutons=element('div','tsa-dialog-actions');
                var retour=element('button','tsa-annuler','Annuler');retour.type='button';
                var oui=element('button','tsa-confirmer','Confirmer');oui.type='button';
                boutons.append(retour,oui);wrapper.append(nom,texte,boutons);dialog.appendChild(wrapper);doc.body.appendChild(dialog);
                dialog.setAttribute('aria-label','Confirmer la suppression de '+video.titre);
                function fermer(){dialog.close();dialog.remove();if(bouton.isConnected)bouton.focus();}
                retour.addEventListener('click',fermer);
                dialog.addEventListener('cancel',function(e){e.preventDefault();if(!occupe)fermer();});
                oui.addEventListener('click',async function () {
                    if(occupe)return;
                    occupe=true;oui.disabled=true;retour.disabled=true;actualiser();
                    try {
                        // Identifiant, version affichée et confirmation ; aucun UID ni rôle envoyé par l’interface.
                        var resultat=await confirmer({videoId:video.id,confirmation:true,atAttendu:video.at});
                        var nouvelEtat={statut:resultat && resultat.statut,confirmations:resultat && resultat.confirmations,aConfirme:resultat && resultat.aConfirme};
                        if (!etatValide(nouvelEtat) || !nouvelEtat.aConfirme) throw new Error('reponse-invalide');
                        etat=nouvelEtat;fermer();
                    } catch(e) {
                        verificationRequise=true;fermer();erreur.textContent='Résultat incertain. Vérifie l’état en rechargeant les demandes avant toute nouvelle confirmation.';
                    } finally {occupe=false;actualiser();}
                });
                dialog.showModal();retour.focus();
            });
            actualiser();
        });
        if (!videos.length) liste.appendChild(element('p','tsa-vide','Aucune vidéo à afficher.'));
        return {detruire:function(){if(zone.parentNode===conteneur)zone.remove();}};
    }
    return {monter:monter};
});
