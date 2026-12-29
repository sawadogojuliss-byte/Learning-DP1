'use strict';
/* Adaptateur HTTP uniquement. Aucun port n'est ouvert par ce module. Déployer
 * derrière un proxy HTTPS même origine avec limites réseau, supervision, règles
 * IAM et restrictions d'accès ; ne pas utiliser comme serveur public autonome. */
const http=require('node:http');
const MAX=8192;
function creerServeur({api,apiConnexion,originesNavigateur}={}){
 if(!api||typeof api.traiter!=='function')throw Error('api-indisponible');
 // Option expérimentale pour un hébergeur séparé. L'origine doit être un
 // littéral HTTPS exact, jamais un motif ou une valeur fournie par la requête.
 let origines=null;
 if(originesNavigateur!==undefined){
  if(!Array.isArray(originesNavigateur)||!originesNavigateur.length)throw Error('origines-invalides');
  origines=new Set();
  for(const o of originesNavigateur){
   let u;try{u=new URL(o);}catch(_){throw Error('origines-invalides');}
   if(typeof o!=='string'||u.protocol!=='https:'||u.origin!==o||u.username||u.password)throw Error('origines-invalides');
   origines.add(o);
  }
 }
 return http.createServer((req,res)=>{
  let fini=false,taille=0,morceaux=[];
  const origine=req.headers.origin;
  const cors=origines&&typeof origine==='string'&&origines.has(origine)
   ? {'Access-Control-Allow-Origin':origine,'Vary':'Origin, Access-Control-Request-Method, Access-Control-Request-Headers'}
   : (origines?{'Vary':'Origin, Access-Control-Request-Method, Access-Control-Request-Headers'}:{});
  function envoyer(status,body,headers={}){
   if(fini)return;fini=true;
   const texte=JSON.stringify(body);
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...cors,...headers});
   res.end(texte);
  }
  const cible=req.url==='/api/tutoriels'?api:req.url==='/api/connexion-gmail'?apiConnexion:null;
  if(!cible||typeof cible.traiter!=='function')return envoyer(404,{erreur:'introuvable'});
  if(origines&&!origines.has(origine))return envoyer(403,{erreur:'origine-refusee'});
  if(origines&&req.method==='OPTIONS'){
   const methode=req.headers['access-control-request-method'];
   const bruts=req.headers['access-control-request-headers'];
   if(typeof bruts!=='string'||bruts.length>256||methode!=='POST')return envoyer(403,{erreur:'preflight-refuse'});
   const noms=bruts.toLowerCase().split(',').map(x=>x.trim());
   if(!noms.length||noms.some(x=>!['authorization','content-type'].includes(x))||new Set(noms).size!==noms.length)
    return envoyer(403,{erreur:'preflight-refuse'});
   res.writeHead(204,{'Cache-Control':'no-store',...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization, Content-Type'});fini=true;return res.end();
  }
  if(req.method!=='POST')return envoyer(405,{erreur:'methode-non-autorisee'},{Allow:'POST'});
  const longueur=req.headers['content-length'];
  if(longueur!==undefined&&(!/^\d+$/.test(longueur)||Number(longueur)>MAX))return envoyer(413,{erreur:'requete-trop-grande'},{Connection:'close'});
  req.on('data',morceau=>{
   if(fini)return;
   taille+=morceau.length;
   if(taille>MAX){morceaux=[];envoyer(413,{erreur:'requete-trop-grande'},{Connection:'close'});return;}
   morceaux.push(morceau);
  });
  req.on('error',()=>envoyer(400,{erreur:'requete-invalide'}));
  req.on('end',async()=>{
   if(fini)return;
   let body;try{body=JSON.parse(Buffer.concat(morceaux).toString('utf8'));}catch(_){return envoyer(400,{erreur:'requete-invalide'});}
   try{
    const r=await cible.traiter({method:req.method,headers:req.headers,body});
    if(!r||!Number.isInteger(r.status)||!r.body)throw Error('reponse-invalide');
    envoyer(r.status,r.body);
   }catch(_){envoyer(503,{erreur:'service-indisponible'});}
  });
 });
}
module.exports=Object.freeze({creerServeur});
