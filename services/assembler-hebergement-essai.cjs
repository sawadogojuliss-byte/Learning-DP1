'use strict';
/* Assemblage D'ESSAI SEULEMENT, sans écoute ni déploiement. Il refuse tout
 * projet autre qu'un projet demo et exige les deux émulateurs locaux. Les
 * identités, origines et ressources doivent être fictives. Ce fichier n'est
 * pas un lanceur de production ni une garantie de sécurité de l'hébergeur. */
const {creerAutorisationAdmin}=require('./autorisation-admin-firebase.cjs');
const {creerApi}=require('./api-tutoriels-securisee.cjs');
const {creerServeur}=require('./transport-http-tutoriels.cjs');
const {creerService:creerPublication}=require('./publication-atomique-experience.cjs');
const {creerService:creerPublicationAncienne}=require('./publication-tutoriel-firestore.cjs');
const {creerStockage}=require('./stockage-suppression-ordre-experience.cjs');
const local=x=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(x||'');
function assembler({db,auth,uids,emails,originesNavigateur,horloge}={}){
 if(!local(process.env.FIRESTORE_EMULATOR_HOST)||!local(process.env.FIREBASE_AUTH_EMULATOR_HOST))throw Error('emulateurs-locaux-requis');
 const projet=db&&db.projectId;
 if(typeof projet!=='string'||!/^demo-[a-z0-9-]+$/.test(projet)||!auth||!auth.app||!auth.app.options||auth.app.options.projectId!==projet)throw Error('projet-demo-requis');
 if(!Array.isArray(originesNavigateur)||originesNavigateur.length===0)throw Error('origines-invalides');
 const autoriser=creerAutorisationAdmin({auth,uids,emails});
 const options={db,autoriser,horloge};
 const p=creerPublication(options),ancien=creerPublicationAncienne(options);
 const api=creerApi({...options,publicationService:{publier:p.publier,modifierTitre:ancien.modifierTitre},stockageSuppression:creerStockage(options)});
 return creerServeur({api,originesNavigateur});
}
module.exports=Object.freeze({assembler});
