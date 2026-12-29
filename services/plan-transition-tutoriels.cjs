'use strict';
/* Plan hors ligne, sans aucune lecture ou écriture Firebase. Ne déploie rien.
 * Les indicateurs d'exhaustivité sont des déclarations, jamais des preuves.
 * La bascule, les règles, l'identité et l'intégration restent à vérifier. */
const {analyser: catalogue} = require('./preparer-migration-catalogue.cjs');
const {analyser: decors} = require('./preparer-migration-decors.cjs');

function preparer({evenementsFirestore,evenementsFichier,inventaireComplet,horloge,historiqueComplet,affectations}={}) {
 const planCatalogue = catalogue({evenementsFirestore,evenementsFichier,inventaireComplet,horloge});
 const idsActifs = planCatalogue.catalogue.map(x=>x.document.id);
 const idsRetires = planCatalogue.retraits.map(x=>x.document.id);
 const planDecors = decors({historiqueComplet,affectations,idsCatalogue:idsActifs});
 const decorParId = new Map(planDecors.decors.map(x=>[x.document.id,x.document.numero]));
 // Un retrait connu sans affectation ne prouve pas qu'aucun numéro n'a existé.
 // Ne jamais réutiliser un décor sans connaître tout l'historique.
 for(const id of idsRetires) if(!decorParId.has(id)) throw Error('decor-historique-retrait-manquant');
 for(const id of idsActifs) if(!decorParId.has(id)) throw Error('decor-actif-manquant');
 return {catalogue:planCatalogue.catalogue,retraits:planCatalogue.retraits,ordres:planCatalogue.ordres,
  decors:planDecors.decors,compteur:planDecors.compteur,pretPourMigration:false};
}
module.exports=Object.freeze({preparer});
