const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
let user = {uid:'alice',isAnonymous:false}, writes = new Map(), markers = new Set(), commits = 0;
const firestore = () => ({collection: name => ({doc: id => ({name,id,collection: () => ({doc: uid => ({name,id,uid})})})}), batch: () => {
 const ops=[]; return {set(ref,data){ops.push([ref,data]);}, async commit(){commits++; const marker=ops.find(([r])=>r.uid), total=ops.find(([r])=>!r.uid); assert.equal(ops.length,2); const key=marker[0].id+':'+marker[0].uid; if(markers.has(key)) throw Error('deja vu'); markers.add(key); writes.set(total[0].id,(writes.get(total[0].id)||0)+1);}};
}});
firestore.FieldValue={increment:n=>({increment:n})};
const context={console,window:{},firebase:{auth:()=>({currentUser:user}),firestore},boiteFirebasePret:()=>Promise.resolve(), setTimeout, clearTimeout}; vm.createContext(context); vm.runInContext(fs.readFileSync('js/pages/tutoriel.js','utf8'),context);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{context.tutorielCompterOuverture('video');await tick();context.tutorielCompterOuverture('video');await tick(); assert.equal(writes.get('v_video'),1);assert.equal(commits,1);
context.tutorielOuvertsSession=Object.create(null);context.tutorielCompterOuverture('video');await tick();assert.equal(writes.get('v_video'),1,'même compte après nouvelle session');
user={uid:'bob',isAnonymous:false};context.tutorielCompterOuverture('video');await tick();assert.equal(writes.get('v_video'),2,'second compte');
user=null;context.tutorielCompterOuverture('video');await tick();assert.equal(writes.get('v_video'),2,'visiteur non connecté');
user={uid:'anon',isAnonymous:true};context.tutorielCompterOuverture('video');await tick();assert.equal(writes.get('v_video'),2,'compte Firebase anonyme');
assert.ok(!fs.readFileSync('pages/tutoriel.html','utf8').includes('id="tutorielChoisirDrive"'));
console.log('Vues uniques et retrait du bouton : OK (Firestore simulé, règles non testées).');})().catch(e=>{console.error(e);process.exitCode=1});
