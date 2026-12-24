/* Petit serveur statique pour le développement (aucune dépendance).
   Usage : node serveur-dev.js   ->  http://localhost:8080
   Aucun cache : le navigateur voit toujours les fichiers à jour. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.FRONT_PORT || 8080);
const RACINE = __dirname;
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
    '.gz': 'application/gzip', '.wasm': 'application/wasm', '.pdf': 'application/pdf'
};

http.createServer((req, res) => {
    let chemin;
    try { chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400).end('Bad request'); return; }
    let fichier = path.normalize(path.join(RACINE, chemin));
    if (!fichier.startsWith(RACINE)) { res.writeHead(403).end('Interdit'); return; }          // jamais hors du dossier
    if (fs.existsSync(fichier) && fs.statSync(fichier).isDirectory()) fichier = path.join(fichier, 'index.html');
    /* Chemins de l'application (/planning, /pomodoro…) : pas de fichier, on renvoie la page d'accueil. */
    if (!fs.existsSync(fichier) && !path.extname(chemin)) fichier = path.join(RACINE, 'index.html');
    fs.stat(fichier, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Introuvable'); return; }
        const entetes = {
            'Content-Type': TYPES[path.extname(fichier).toLowerCase()] || 'application/octet-stream',
            'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes'
        };
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');      // lecture audio : accès par morceaux
        if (m && (m[1] || m[2])) {
            const debut = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2]));
            const fin = m[1] && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
            if (debut > fin || debut >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
            res.writeHead(206, { ...entetes, 'Content-Range': `bytes ${debut}-${fin}/${st.size}`, 'Content-Length': fin - debut + 1 });
            if (req.method === 'HEAD') { res.end(); return; }
            fs.createReadStream(fichier, { start: debut, end: fin }).pipe(res);
            return;
        }
        res.writeHead(200, { ...entetes, 'Content-Length': st.size });
        if (req.method === 'HEAD') { res.end(); return; }
        fs.createReadStream(fichier).pipe(res);
    });
}).listen(PORT, () => console.log(`StudyPlanIb (site) : http://localhost:${PORT}`))
  .on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Le port ${PORT} est déjà utilisé (un autre serveur tourne ?)` : e.message); process.exit(1); });
