// Produit la page statique de test, sans aucun secret et sans ecriture distante.
const fs = require('node:fs');
const path = require('node:path');
const destination = process.argv[2];
if (!destination) throw new Error('Indiquer le repertoire de sortie');
const dir = __dirname;
const source = fs.readFileSync(path.join(dir, 'serveur.cjs'), 'utf8');
const debut = source.indexOf('const html = `') + 'const html = `'.length;
const fin = source.indexOf('`;\nhttp.createServer', debut);
if (debut < 'const html = `'.length || fin < 0) throw new Error('Modele introuvable');
const page = fs.readFileSync(path.join(dir, 'tutoriel.html'), 'utf8');
let html = source.slice(debut, fin).replace('${page}', page).replace('src="/tutoriel.js"', 'src="tutoriel.js?v=essai-1"');
if (html.includes('${') || !html.includes('studyplan-test-761b1') || html.includes('src="/tutoriel.js"')) throw new Error('Page invalide');
const script = fs.readFileSync(path.join(dir, 'tutoriel.js'), 'utf8').replace("var TUTORIEL_CLE = 'studyPlanIB_tutoriels';", "var TUTORIEL_CLE = 'studyPlanIB_essai_isole_tutoriels';");
if (!script.includes('studyPlanIB_essai_isole_tutoriels')) throw new Error('Cache de test invalide');
fs.mkdirSync(destination, {recursive:true});
fs.writeFileSync(path.join(destination,'index.html'), html);
fs.writeFileSync(path.join(destination,'tutoriel.js'), script);
