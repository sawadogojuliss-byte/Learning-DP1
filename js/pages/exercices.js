/* ============================================================
   PAGE Exercices
   Ajout, liste et planification des devoirs.
   Vue : pages/exercices.html
   ============================================================ */

// ── PAGE EXERCICES ───────────────────────────────────────────
let exercices = [];
/* Le planning peut s'ouvrir avant la page Exercices : charger l'état dès
   ce module, sinon un exercice fait réapparaît au premier affichage. */
try {
    const sauvegardes = JSON.parse(localStorage.getItem('studyPlanIB_exercices') || '[]');
    if (Array.isArray(sauvegardes)) exercices = sauvegardes;
} catch (e) { console.warn('Exercices enregistrés illisibles', e); }
let selectedExoSubject = null;
let exoDuration = 60;
let planifyTarget = null;
let exoFiltre = 'tous';
const EXO_DRAFT_KEY = 'studyPlanIB_exoBrouillon';
function exoTr(key, fallback, values) {
    return typeof window !== 'undefined' && window.StudyplanI18n ? window.StudyplanI18n.t(key, values) : fallback.replace(/\{(\w+)\}/g, function (_, k) { return values && values[k] != null ? String(values[k]) : _; });
}
function exoTexte(fr, en) {
    return typeof window !== 'undefined' && window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? en : fr;
}
function exoEscape(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function exoDateLocale(date) {
    const d = date || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function exoLireDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const [y, m, d] = value.split('-').map(Number);
    const result = new Date(y, m - 1, d);
    return result.getFullYear() === y && result.getMonth() === m - 1 && result.getDate() === d ? result : null;
}
function exoSujets() {
    const bacActif = typeof ibYear !== 'undefined' && ibYear === 'DP2' && typeof devoirsFaitBac === 'function' && devoirsFaitBac();
    const list = (typeof subjects !== 'undefined' ? [...subjects, ...(typeof optionalSubjects !== 'undefined' ? optionalSubjects : [])] : [])
        .filter(s => s && (bacActif || String(s.name || '').trim().toLocaleLowerCase('fr') !== 'bac national'));
    if (typeof ibYear !== 'undefined' && ibYear === 'DP2' && typeof devoirsFaitBac === 'function' && devoirsFaitBac() &&
        !list.some(s => s.name === 'Bac national')) list.push({ name: 'Bac national', icon: '🎓' });
    return list;
}
function exoSauvegarder() {
    localStorage.setItem('studyPlanIB_exercices', JSON.stringify(exercices));
    // La copie de compte (y compris l'état « Fait ») doit suivre l'action,
    // et non attendre la prochaine modification du planning.
    if ((typeof window === 'undefined' || !window.compteRestaurationEnCours) && typeof memoireSauvegarder === 'function') memoireSauvegarder();
}
function exoBrouillonSauver() {
    try {
        localStorage.setItem(EXO_DRAFT_KEY, JSON.stringify({ text: document.getElementById('exoTextInput').value,
            deadline: document.getElementById('exoDeadline').value, duration: exoDuration,
            subject: selectedExoSubject && selectedExoSubject.name }));
    } catch (e) {}
}
function exoBrouillonEffacer() {
    document.getElementById('exoTextInput').value = '';
    document.getElementById('exoDeadline').value = '';
    selectedExoSubject = null;
    buildExoSubjectGrid();
    setExoDuration(60);
    localStorage.removeItem(EXO_DRAFT_KEY);
}
function exoNouveauId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return 'exo-' + crypto.randomUUID();
    return 'exo-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}
function exoBrancherActions() {
    [['exoListContainer', function (action, id) {
        if (action === 'fait') basculerExoFait(id);
        if (action === 'supprimer') deleteExo(id);
        if (action === 'planifier') openPlanifier(id);
    }], ['planifierContent', function (action, id, btn) {
        exoPlanAction(action, id, btn);
    }]].forEach(function (entry) {
        const zone = document.getElementById(entry[0]);
        if (!zone || zone.dataset.exoActions || typeof zone.addEventListener !== 'function') return;
        zone.dataset.exoActions = 'oui';
        zone.addEventListener('click', function (event) {
            const btn = event.target.closest('[data-exo-action]');
            if (btn && zone.contains(btn)) entry[1](btn.dataset.exoAction, btn.dataset.exoId, btn);
        });
    });
}


function exoRestants() { return exercices.filter(e => !e.done); }
function exoMajBadge() {
    const restant = exoRestants().length;
    const badge = document.getElementById('exoCountBadge');
    if (badge) badge.textContent = exoTr(restant > 1 ? 'exo.many' : 'exo.one', restant > 1 ? '{count} exercices à faire' : '{count} exercice à faire', { count: restant });
}

/* Le filtre ne modifie jamais les exercices : on peut toujours revenir
   à Tous ou décocher un exercice terminé. */
function filtrerExos(filtre) {
    if (!['tous', 'afaire', 'faits'].includes(filtre)) return;
    exoFiltre = filtre;
    document.querySelectorAll('[data-exo-filtre]').forEach(btn => {
        const actif = btn.getAttribute('data-exo-filtre') === filtre;
        btn.setAttribute('aria-pressed', String(actif));
        btn.style.background = actif ? '#ecfdf5' : 'white';
        btn.style.borderColor = actif ? '#10b981' : '#e5e7eb';
        btn.style.color = actif ? '#047857' : '#374151';
    });
    renderExoList();
}

function basculerExoFait(id) {
    const exo = exercices.find(e => e.id === id);
    if (!exo) return;
    exo.done = !exo.done;
    exo.etatAt = new Date().toISOString();
    exoSauvegarder();
    exoMajBadge();
    renderExoList();
    renderPlanifier();
    if (typeof renderPlanning === 'function' && document.getElementById('eventsContainer')) renderPlanning();
    if (typeof focusPeindreAccueil === 'function' && document.getElementById('panelSeances')?.classList.contains('active')) focusPeindreAccueil();
    /* Le rendu remplace la carte : rendre le focus à l'action inverse,
       ou au filtre qui permet de la retrouver. */
    const bouton = document.querySelector('[data-exo-fait="' + id + '"]');
    const suivant = bouton || document.querySelector('[data-exo-filtre="' + (exo.done ? 'faits' : 'afaire') + '"]');
    if (suivant) suivant.focus();
}

function exoEffacerErreur(champ) {
    const ids = { matiere: 'exoSubjectErreur', contenu: 'exoContenuErreur', date: 'exoDeadlineErreur' };
    const id = ids[champ];
    const zone = document.getElementById(id);
    if (zone) zone.textContent = '';
    const entree = document.getElementById(champ === 'matiere' ? 'exoSubjectGrid' : champ === 'contenu' ? 'exoTextInput' : 'exoDeadline');
    if (entree) entree.removeAttribute('aria-invalid');
}

function exoSignalerErreur(champ, texte) {
    exoEffacerErreur(champ);
    const ids = { matiere: 'exoSubjectErreur', contenu: 'exoContenuErreur', date: 'exoDeadlineErreur' };
    const entree = document.getElementById(champ === 'matiere' ? 'exoSubjectGrid' : champ === 'contenu' ? 'exoTextInput' : 'exoDeadline');
    const zone = document.getElementById(ids[champ]);
    if (zone) zone.textContent = texte;
    if (entree) entree.setAttribute('aria-invalid', 'true');
    const cible = champ === 'matiere' ? (entree.querySelector('button') || entree) : entree;
    if (cible) cible.focus();
}

function initExercices() {
    exoBrancherActions();
    try {
        const draft = JSON.parse(localStorage.getItem(EXO_DRAFT_KEY) || 'null');
        if (draft && typeof draft === 'object') {
            document.getElementById('exoTextInput').value = String(draft.text || '');
            document.getElementById('exoDeadline').value = String(draft.deadline || '');
            if (draft.duration >= 15 && draft.duration <= 180) exoDuration = Number(draft.duration);
            selectedExoSubject = exoSujets().find(s => s.name === draft.subject) || null;
        }
    } catch (e) {}
    buildExoSubjectGrid();
    setExoDuration(exoDuration);
    renderExoList();
    renderPlanifier();
    document.getElementById('exoDeadline').min = exoDateLocale();
    switchExoTab('ajouter');
    exoMajBadge();
}

function buildExoSubjectGrid() {
    const allSubj = exoSujets();
    const grid = document.getElementById('exoSubjectGrid');
    if (!grid) return;
    grid.innerHTML = allSubj.map((s, i) =>
        '<button type="button" onclick="selectExoSubject(' + i + ')" data-exo-idx="' + i + '" aria-pressed="' + (selectedExoSubject?.name === s.name) + '" style="display:flex;align-items:center;gap:0.375rem;padding:0.5rem 0.875rem;min-height:44px;border-radius:9999px;border:2px solid ' + (selectedExoSubject?.name === s.name ? '#047857' : '#e5e7eb') + ';background:' + (selectedExoSubject?.name === s.name ? '#ecfdf5' : 'white') + ';cursor:pointer;font-size:0.8rem;font-weight:600;color:#374151;">' +
        '<span>' + iconeHtml(s.icon, '1.15rem') + '</span><span>' + exoEscape(typeof subjectDisplayName === 'function' ? subjectDisplayName(s.name) : s.name) + '</span></button>'
    ).join('');
}

function selectExoSubject(idx) {
    selectedExoSubject = exoSujets()[idx] || null;
    if (selectedExoSubject) exoEffacerErreur('matiere');
    buildExoSubjectGrid();
    exoBrouillonSauver();
}

function setExoDuration(dur) {
    exoDuration = dur;
    document.getElementById('exoDurationSlider').value = dur;
    document.getElementById('exoDurationLabel').textContent = dur >= 60 ? Math.floor(dur/60)+'h'+(dur%60?dur%60+'min':'') : dur+'min';
    document.querySelectorAll('.exo-preset').forEach(btn => {
        const isSel = btn.textContent.trim() === (dur===30?'30 min':dur===45?'45 min':dur===60?'1h':dur===90?'1h30':'');
        btn.style.borderColor = isSel ? '#10b981' : '#e5e7eb';
        btn.style.background = isSel ? '#ecfdf5' : 'white';
        btn.style.color = isSel ? '#059669' : '#374151';
    });
    exoBrouillonSauver();
}

function updateExoDurationFromSlider(val) {
    exoDuration = parseInt(val);
    const dur = exoDuration;
    document.getElementById('exoDurationLabel').textContent = dur >= 60 ? Math.floor(dur/60)+'h'+(dur%60?dur%60+'min':'') : dur+'min';
    document.querySelectorAll('.exo-preset').forEach(btn => {
        const isSel = (dur===30&&btn.textContent.trim()==='30 min')||(dur===45&&btn.textContent.trim()==='45 min')||(dur===60&&btn.textContent.trim()==='1h')||(dur===90&&btn.textContent.trim()==='1h30');
        btn.style.borderColor = isSel ? '#10b981' : '#e5e7eb';
        btn.style.background = isSel ? '#ecfdf5' : 'white';
        btn.style.color = isSel ? '#059669' : '#374151';
    });
    exoBrouillonSauver();
}

// Drag & Drop
function handleDragOver(e) { e.preventDefault(); document.getElementById('dragArea').classList.add('dragging'); }
function handleDragLeave(e) { document.getElementById('dragArea').classList.remove('dragging'); }
function handleFileDrop(e) {
    e.preventDefault();
    document.getElementById('dragArea').classList.remove('dragging');
    const file = e.dataTransfer.files[0];
    if (file) showUploadedFile(file);
}
function handleFileSelect(e) { if (e.target.files[0]) showUploadedFile(e.target.files[0]); }
function showUploadedFile(file) {
    const el = document.getElementById('uploadedFileName');
    el.style.display = 'flex';
    el.replaceChildren();
    const name = document.createElement('strong');
    name.textContent = exoTr('exo.reference', '📎 {name} (référence, fichier non conservé)', { name: file.name });
    const clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = exoTr('exo.remove', 'Retirer'); clear.setAttribute('aria-label', exoTr('exo.removeReference', 'Retirer la référence du fichier'));
    clear.style.cssText = 'margin-left:auto;background:none;border:none;cursor:pointer;color:#dc2626;min-height:44px;';
    clear.addEventListener('click', clearUpload);
    el.append(name, clear);
    el.setAttribute('data-filename', file.name);
    exoEffacerErreur('contenu');
}
function clearUpload() {
    document.getElementById('uploadedFileName').removeAttribute('data-filename');
    document.getElementById('uploadedFileName').style.display = 'none';
    document.getElementById('fileUploadInput').value = '';
}

function addExercice() {
    const text = document.getElementById('exoTextInput').value.trim();
    const fileEl = document.getElementById('uploadedFileName');
    const filename = fileEl.getAttribute('data-filename') || null;
    const deadline = document.getElementById('exoDeadline').value;

    if (!selectedExoSubject) { exoSignalerErreur('matiere', exoTr('exo.selectSubject', 'Choisis une matière avant d’ajouter cet exercice.')); return; }
    if (!text && !filename) { exoSignalerErreur('contenu', exoTr('exo.describe', 'Décris ton exercice ou choisis un fichier.')); return; }
    if (!exoLireDate(deadline) || deadline < exoDateLocale()) { exoSignalerErreur('date', exoTr('exo.validDate', 'Choisis une date limite valide, aujourd’hui ou plus tard.')); return; }

    const exo = {
        id: exoNouveauId(),
        subject: selectedExoSubject.name,
        subjectIcon: selectedExoSubject.icon,
        subjectGrade: selectedExoSubject.grade,
        text: text || filename,
        filename: filename,
        duration: exoDuration,
        deadline: deadline,
        done: false,
        addedAt: new Date().toISOString(),
        etatAt: new Date().toISOString(),
        scheduledSlot: null
    };
    exercices.push(exo);
    exoSauvegarder();

    // Reset form
    ['matiere', 'contenu', 'date'].forEach(exoEffacerErreur);
    clearUpload();
    exoBrouillonEffacer();

    exoMajBadge();

    // Show success
    showExoSuccess();
    switchExoTab('liste');
}

function showExoSuccess() {
    const toast = document.createElement('div');
    toast.style.cssText = 'position:fixed;bottom:2rem;left:50%;transform:translateX(-50%);background:linear-gradient(to right,#10b981,#059669);color:white;padding:0.875rem 1.5rem;border-radius:0.875rem;font-weight:700;font-size:0.9rem;z-index:200;box-shadow:0 8px 20px rgba(16,185,129,0.4);animation:fadeInUp 0.3s ease-out;';
    toast.textContent = exoTr('exo.added', '✅ Exercice ajouté avec succès !');
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
}

function renderExoList() {
    const container = document.getElementById('exoListContainer');
    if (!container) return;
    // Ne pas remplacer les objets en mémoire après une action : Annuler et la
    // synchronisation doivent référencer la même fiche. Initialisation seulement.
    if (!exercices.length) {
        const saved = localStorage.getItem('studyPlanIB_exercices');
        if (saved) try { const lus = JSON.parse(saved); if (Array.isArray(lus)) exercices = lus; } catch(e) {}
    }
    exoMajBadge();

    if (exercices.length === 0) {
        container.innerHTML = '<div style="text-align:center;padding:3rem 1rem;color:#56665e;"><div style="font-size:3rem;margin-bottom:1rem;">📝</div><p style="font-weight:600;">' + exoEscape(exoTr('static.09ef8e9c250d', "Aucun exercice pour l'instant")) + '</p><p style="font-size:0.85rem;margin-top:0.5rem;">' + exoEscape(exoTr('static.532cc65b4c1b', "Ajoute ton premier exercice dans l'onglet ➕")) + '</p></div>';
        return;
    }

    // Trier par deadline sans masquer les exercices faits par défaut.
    const visibles = exercices.filter(e => exoFiltre === 'tous' || (exoFiltre === 'faits' ? !!e.done : !e.done));
    if (!visibles.length) {
        container.innerHTML = '<p style="text-align:center;padding:2rem 1rem;color:#6b7280;">' +
            (exoFiltre === 'faits' ? exoTr('exo.noDone', 'Aucun exercice fait pour l’instant.') : exoTr('exo.noTodo', 'Aucun exercice à faire.')) + '</p>';
        return;
    }
    const sorted = visibles.slice().sort((a, b) =>
        (exoFiltre === 'tous' ? Number(!!a.done) - Number(!!b.done) : 0) ||
        String(a.deadline || '').localeCompare(String(b.deadline || '')));
    const today = exoDateLocale();
    container.innerHTML = sorted.map(exo => {
        const dl = exoLireDate(exo.deadline);
        const days = dl ? Math.round((dl - exoLireDate(today)) / 86400000) : NaN;
        const urgency = days < 0 ? '#dc2626' : days <= 1 ? '#dc2626' : days <= 3 ? '#d97706' : '#059669';
        const urgencyBg = days <= 1 ? '#fef2f2' : days <= 3 ? '#fffbeb' : '#ecfdf5';
        const urgencyLabel = !dl ? exoTr('exo.dateCheck', 'Date à vérifier') : days < 0 ? exoTr('exo.overdue', '⚠️ En retard depuis {days}j', {days: -days}) : days === 0 ? exoTr('exo.today', '⚠️ Aujourd’hui') : days === 1 ? exoTr('exo.tomorrow', '⏰ Demain') : exoTr('exo.inDays', 'Dans {days}j', {days: days});
        const dur = exo.duration >= 60 ? Math.floor(exo.duration/60)+'h'+(exo.duration%60?exo.duration%60+'min':'') : exo.duration+'min';
        const id = exoEscape(exo.id);
        const legacy = !exo.done && exo.scheduledSlot && typeof customEvents !== 'undefined' &&
            customEvents.some(e => e && e.exoId === exo.id && !e.date);
        const note = exo.filename ? exoTr('exo.fileNote', '📎 Référence : {name} (fichier non conservé)', {name: exo.filename}) : String(exo.text || '').substring(0, 85);
        return '<div class="exo-liste-carte" style="margin-bottom:0.875rem;' + (exo.done ? 'background:#f0fdf4;border-color:#a7f3d0;' : '') + '">' +
            '<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:0.75rem;gap:0.5rem;">' +
            '<div style="display:flex;align-items:center;gap:0.625rem;min-width:0;">' +
            '<span style="font-size:1.5rem;">' + iconeHtml(exo.subjectIcon, '1.5rem') + '</span>' +
            '<div style="min-width:0;"><p style="font-weight:700;color:#111827;font-size:0.9rem;overflow-wrap:anywhere;">' + exoEscape(typeof subjectDisplayName === 'function' ? subjectDisplayName(exo.subject) : exo.subject) + '</p>' +
            '<p style="font-size:0.75rem;color:#6b7280;overflow-wrap:anywhere;">' + exoEscape(note) + '</p></div></div>' +
            '<button type="button" data-exo-action="supprimer" data-exo-id="' + id + '" aria-label="' + exoEscape(exoTr('exo.delete', 'Supprimer cet exercice (annulation possible)')) + '" style="background:#fef2f2;border:none;border-radius:0.5rem;min-width:44px;min-height:44px;cursor:pointer;color:#dc2626;">✕</button>' +
            '</div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">' +
            '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
            '<span style="background:#f3f4f6;border-radius:9999px;padding:0.25rem 0.625rem;font-size:0.75rem;font-weight:600;color:#374151;">⏱️ ' + exoEscape(dur) + '</span>' +
            (exo.done ? '<span style="background:#dcfce7;color:#166534;border-radius:9999px;padding:0.25rem 0.625rem;font-size:0.75rem;font-weight:700;">' + exoTr('exo.done', '✓ Fait') + '</span>' : '<span style="background:' + urgencyBg + ';color:' + urgency + ';border-radius:9999px;padding:0.25rem 0.625rem;font-size:0.75rem;font-weight:700;">' + exoEscape(urgencyLabel) + '</span>') +
            (!exo.done && exo.scheduledSlot && !legacy ? '<span style="background:#ecfdf5;color:#059669;border-radius:9999px;padding:0.25rem 0.625rem;font-size:0.75rem;font-weight:600;">' + exoTr('exo.scheduled', '✓ Planifié') + '</span>' : '') +
            (legacy ? '<span style="background:#fffbeb;color:#92400e;border-radius:9999px;padding:0.25rem 0.625rem;font-size:0.75rem;">' + exoTr('exo.legacy', 'Ancien créneau à dater : replanifie') + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">' +
            '<button type="button" data-exo-action="fait" data-exo-id="' + id + '" data-exo-fait="' + id + '" aria-pressed="' + !!exo.done + '" aria-label="' + exoEscape(exo.done ? exoTr('exo.markTodo', 'Remettre cet exercice à faire') : exoTr('exo.markDone', 'Marquer cet exercice comme fait')) + '" style="background:' + (exo.done ? 'white' : '#ecfdf5') + ';color:#047857;border:1px solid #a7f3d0;border-radius:0.625rem;padding:0.375rem 0.75rem;min-height:44px;font-size:0.75rem;font-weight:700;cursor:pointer;">' + (exo.done ? exoTr('exo.todoButton', '↩ À faire') : exoTr('exo.done', '✓ Fait')) + '</button>' +
            (exo.done ? '' : '<button type="button" data-exo-action="planifier" data-exo-id="' + id + '" style="background:linear-gradient(to right,#10b981,#059669);color:white;border:none;border-radius:0.625rem;padding:0.375rem 0.75rem;min-height:44px;font-size:0.75rem;font-weight:700;cursor:pointer;">' +
            (exo.scheduledSlot ? exoTr('exo.reschedule', '📅 Replanifier') : exoTr('exo.schedule', '+ Planifier')) + '</button>') +
            '</div></div></div>';
    }).join('');
}

function deleteExo(id) {
    const index = exercices.findIndex(e => e.id === id);
    if (index < 0) return;
    const exercice = exercices[index];
    const lies = typeof customEvents !== 'undefined' ? customEvents.filter(e => e && e.exoId === id) : [];
    function actualiser() {
        exoMajBadge();
        /* Recalcule les révisions liées (DE-06), sans ouvrir la fenêtre du planning. */
        if (typeof planningDepuisProgression === 'function') { try { planningDepuisProgression(); } catch (e) { console.error('Recalcul du planning', e); } }
        renderExoList();
        renderPlanifier();
        if (typeof renderPlanning === 'function' && document.getElementById('eventsContainer')) renderPlanning();
    }
    suppressionAvecAnnulation({
        message: exoTexte('Exercice « ', 'Exercise “') + exercice.subject + exoTexte(' » supprimé · Annuler', '” deleted · Undo'),
        retirer: function () {
            exercices = exercices.filter(e => e.id !== id);
            if (lies.length && typeof customEvents !== 'undefined') {
                customEvents = customEvents.filter(e => !e || e.exoId !== id);
                if (typeof v3Save === 'function') v3Save();
            }
            exoSauvegarder();
        },
        restaurer: function () {
            if (!exercices.some(e => e.id === id)) exercices.splice(Math.min(index, exercices.length), 0, exercice);
            exoSauvegarder();
            if (lies.length && typeof customEvents !== 'undefined') {
                lies.forEach(e => { if (!customEvents.some(x => x.id === e.id)) customEvents.push(e); });
                if (typeof v3Save === 'function') v3Save();
            }
        },
        actualiser: actualiser
    });
}

/* Présentation uniquement : les créneaux, leurs identifiants et leur sauvegarde
   restent calculés par le moteur public. */
function exoDateAffichee(part) {
    const date = part && part.dateKey && exoLireDate(part.dateKey);
    return date ? date.toLocaleDateString(exoTexte('fr-FR', 'en-GB'), {weekday:'short', day:'numeric', month:'long'}) : (part && part.dateStr || '');
}

function exoCarteParties(parties) {
    return '<span class="ed-slot-parts">' + parties.map(function (part, i) {
        return '<span class="ed-slot-part"><span class="ed-slot-number">' + (i + 1) + '</span>' +
            '<span class="ed-slot-part-info"><strong>' + exoEscape(exoDateAffichee(part)) + '</strong>' +
            '<span>' + exoEscape(part.startTime) + ' <span aria-hidden="true">–</span> ' + exoEscape(part.endTime) + '</span></span></span>';
    }).join('') + '</span>';
}

function exoCarteProposition(slot, index, id, numero) {
    const nombre = slot.parts.length;
    const temps = slot.parts.reduce((s, p) => s + (Number(p.duration) || 0), 0);
    const attrs = ' data-exo-action="creneau" data-exo-id="' + exoEscape(id) +
        '" data-exo-slot="' + index + '" data-exo-date="' + exoEscape(slot.dateKey) +
        '" data-exo-time="' + exoEscape(slot.startTime) + '"';
    const periode = nombre > 1 ? '<small class="ed-slot-range">' + exoTexte('Du ', 'From ') + exoEscape(exoDateAffichee(slot.parts[0])) + exoTexte(' au ', ' to ') + exoEscape(exoDateAffichee(slot.parts[nombre - 1])) + '</small>' : '';
    const titre = '<span><strong>' + exoTexte('Proposition ', 'Option ') + numero + '</strong><small>' + nombre + ' ' +
        exoTexte(nombre > 1 ? 'séances' : 'séance', nombre > 1 ? 'sessions' : 'session') + ' · ' + temps + exoTexte(' min au total', ' min total') + '</small>' + periode + '</span>';
    if (nombre > 1) {
        return '<details class="ed-slot-details"><summary class="ed-slot-option-head">' + titre +
            '<span class="ed-slot-expand"><span class="ed-expand-closed">'+exoTexte("Voir les séances","View sessions")+'</span><span class="ed-expand-short">'+exoTexte("Détails","Details")+'</span><span class="ed-expand-open">'+exoTexte("Masquer","Hide")+'</span> <span class="ed-expand-arrow" aria-hidden="true">⌄</span></span></summary>' +
            '<div class="ed-slot-details-body">' + exoCarteParties(slot.parts) +
            '<button type="button"' + attrs + ' class="ed-slot-confirm">'+exoTexte("Choisir ce créneau ","Choose this time slot ")+'<span aria-hidden="true">→</span></button></div></details>';
    }
    return '<button type="button"' + attrs + ' class="slot-chip ed-slot-option">' +
        '<span class="ed-slot-option-head">' + titre + '<span class="ed-slot-choose">'+exoTexte("Choisir ","Choose ")+'<span aria-hidden="true">↗</span></span></span>' +
        exoCarteParties(slot.parts) + '</button>';
}

/* Les exercices déjà enregistrés contiennent un libellé, pas les objets parts.
   On le lit sans modifier les données ; si son format est inconnu on l'affiche
   intégralement, échappé, plutôt que de perdre une information. */
function exoCartePlanifiee(libelle) {
    const brut = String(libelle || '');
    let parties = [];
    let minutes = '';
    const multi = /\s*\((\d+)\/(\d+) min\)$/.exec(brut);
    if (multi) {
        const elements = brut.slice(0, multi.index).split(' · ');
        const lus = elements.map(function (texte) {
            const m = /^P\d+\s+(.+?)\s+(\d{2}:\d{2})[–-](\d{2}:\d{2})$/.exec(texte);
            return m ? {dateStr:m[1], startTime:m[2], endTime:m[3]} : null;
        });
        if (lus.every(Boolean)) { parties = lus; minutes = multi[1] === multi[2] ? multi[2] + exoTexte(' min au total', ' min total') : multi[1] + '/' + multi[2] + ' min'; }
    } else {
        const simple = /^(.+?) · (\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})\s*\((\d+) min\)$/.exec(brut);
        if (simple) { parties = [{dateStr:simple[1], startTime:simple[2], endTime:simple[3]}]; minutes = simple[4] + ' min'; }
    }
    const detail = parties.length ? parties.length + ' ' + exoTexte(parties.length > 1 ? 'séances' : 'séance', parties.length > 1 ? 'sessions' : 'session') + ' · ' + minutes : exoTexte("Détails de ton créneau","Time slot details");
    return '<div class="ed-scheduled"><div class="ed-scheduled-head"><span class="ed-scheduled-check" aria-hidden="true">✓</span>' +
        '<span><strong>'+exoTexte("Exercice planifié","Exercise scheduled")+'</strong><small>' + exoEscape(detail) + '</small></span></div>' +
        (parties.length ? exoCarteParties(parties) : '<p class="ed-slot-fallback">' + exoEscape(brut) + '</p>') + '</div>';
}

/* Planification guidée : aucune écriture avant la confirmation d'une proposition. */
let exoPlanEtat = null;

function exoPlanDuree(minutes) {
    const m = Number(minutes) || 0;
    return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
}
// La durée choisie lors de l'ajout est le total à répartir, jamais une
// estimation à dépasser ou à réduire silencieusement.
function exoPlanTotal(exo) {
    const total=Number(exo && exo.duration);
    return Number.isInteger(total) && total>0 ? total : 60; // anciens exercices sans durée
}
function exoPlanDureesPossibles(total, nombre) {
    if (!Number.isInteger(total) || !Number.isInteger(nombre) || nombre<1 || nombre>8 || total<15*nombre || total>180*nombre) return [];
    if (nombre===1) return total<=180 ? [total] : [];
    const possibles=[];
    for (let m=15;m<=180;m++) {
        const derniere=total-(nombre-1)*m;
        if (derniere>=15 && derniere<=180) possibles.push(m);
    }
    return possibles;
}
function exoPlanRepartition(exo, nombre, minutes) {
    const total=exoPlanTotal(exo);
    if (!Number.isInteger(nombre) || !Number.isInteger(minutes) || !exoPlanDureesPossibles(total,nombre).includes(minutes)) return null;
    return Array.from({length:nombre},(_,i)=>i===nombre-1 ? total-(nombre-1)*minutes : minutes);
}
function exoPlanResume(durees) {
    if (!durees || !durees.length) return '';
    const n=durees.length, premiere=durees[0], derniere=durees[n-1];
    if (premiere===derniere) return n+exoTexte(' séance'+(n>1?'s':''), n>1?' sessions':' session')+exoTexte(' de ', ' of ')+exoPlanDuree(premiere);
    return (n-1)+exoTexte(' séance'+(n-1>1?'s':''), n-1>1?' sessions':' session')+exoTexte(' de ',' of ')+exoPlanDuree(premiere)+exoTexte(' et 1 séance de ',' and 1 session of ')+exoPlanDuree(derniere);
}
function exoPlanConseil(exo) {
    const total=exoPlanTotal(exo);
    const nombre=Math.max(1,Math.min(8,Math.floor(total/15),Math.ceil(total/45)));
    const possibles=exoPlanDureesPossibles(total,nombre);
    const partage=Math.floor(total/nombre);
    return {nombre, minutes:possibles.includes(partage) ? partage : possibles[0]};
}
function exoPlanPropositions(exo, nombre, minutes) {
    const deadline=exoLireDate(exo.deadline), durees=exoPlanRepartition(exo,nombre,minutes);
    if (!deadline || exo.done || !durees) return [];
    const today=new Date(), candidats=new Map([...new Set(durees)].map(d=>[d,[]]));
    for (let d=0;d<14;d++) {
        const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()+d,12);
        if (date>=deadline) break;
        const planDay=(date.getDay()+6)%7;
        if (typeof holidayMode==='function' && holidayMode(planDay,date)==='free') continue;
        const dateKey=exoDateLocale(date), dateStr=date.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'long'});
        for (const [duree,liste] of candidats) {
            for (const gap of getRealFreeSlots(planDay,duree,date,exo.id)) {
                for (let m=Math.ceil(gap.startMins/15)*15;m+duree<=gap.endMins;m+=15) {
                    if (typeof v3SommeilInterdit==='function' && v3SommeilInterdit(m,m+duree,planDay)) continue;
                    liste.push({dateKey,planDay,dateStr,startTime:addMinutes('00:00',m),endTime:addMinutes('00:00',m+duree),duration:duree,startMins:m});
                }
            }
        }
    }
    // Les parties peuvent être de durées différentes ; une pause de 15 min
    // reste requise entre deux parties posées le même jour.
    function compatible(part, autres) { return autres.every(p=>p.dateKey!==part.dateKey ||
        part.startMins>=p.startMins+p.duration+15 || p.startMins>=part.startMins+part.duration+15); }
    const options=[], vus=new Set(), total=exoPlanTotal(exo);
    for (const seed of candidats.get(durees[0])) {
        if (options.length>=5) break;
        function composer(prefererJoursDistincts) {
            const parties=[seed];
            for (let i=1;i<durees.length;i++) {
                const liste=candidats.get(durees[i]), precedente=parties[parties.length-1];
                const apres=p=>p.dateKey>precedente.dateKey || (p.dateKey===precedente.dateKey && p.startMins>=precedente.startMins+precedente.duration+15);
                const diff=prefererJoursDistincts && liste.find(p=>apres(p) && !parties.some(x=>x.dateKey===p.dateKey) && compatible(p,parties));
                const libre=diff || liste.find(p=>apres(p) && compatible(p,parties));
                if (!libre) break;
                parties.push(libre);
            }
            return parties;
        }
        let parties=composer(true);
        if (parties.length!==nombre) parties=composer(false);
        if (parties.length!==nombre) continue;
        parties.sort((a,b)=>a.dateKey.localeCompare(b.dateKey)||a.startMins-b.startMins);
        const signature=parties.map(p=>p.dateKey+'@'+p.startTime+'-'+p.endTime).join('|');
        if (vus.has(signature)) continue;
        vus.add(signature);
        const label=parties.length===1 ? parties[0].dateStr+' · '+parties[0].startTime+' – '+parties[0].endTime+' ('+total+' min)' :
            parties.map((p,i)=>'P'+(i+1)+' '+p.dateStr+' '+p.startTime+'–'+p.endTime).join(' · ')+' ('+total+'/'+total+' min)';
        options.push({parts:parties,signature,label});
    }
    return options;
}
// Ne remplace pas le formulaire pendant la saisie. Les valeurs sont inscrites
// dans l'état dès l'input pour survivre à un rafraîchissement du planning.
function exoPlanSynchroniser(champ) {
    const exo=exoPlanEtat && exercices.find(e=>e.id===exoPlanEtat.id && !e.done);
    const input=document.getElementById('exoPlanNombre'), select=document.getElementById('exoPlanMinutes');
    if (!exo || !input || !select) return;
    const etat=exoPlanEtat, nombre=Number(input.value), total=exoPlanTotal(exo);
    etat.nombreTexte=input.value; etat.nombre=Number.isInteger(nombre) ? nombre : 0;
    const possibles=exoPlanDureesPossibles(total,etat.nombre);
    if (champ==='nombre') {
        const cible=Math.floor(total/etat.nombre);
        etat.minutes=possibles.includes(cible) ? cible : (possibles[0] || 0);
    } else etat.minutes=Number(select.value);
    etat.auto=false; etat.options=null; etat.message=''; etat.erreurValidation=false;
    select.innerHTML=possibles.map(m=>'<option value="'+m+'"'+(m===etat.minutes?' selected':'')+'>'+exoPlanDuree(m)+'</option>').join('');
    select.disabled=!possibles.length;
    const durees=exoPlanRepartition(exo,etat.nombre,etat.minutes);
    const hint=document.getElementById('exoPlanRepartition');
    if (hint) hint.textContent=durees ? exoTexte("Total choisi : ","Selected total: ")+exoPlanDuree(total)+' · '+exoPlanResume(durees)+'.' : exoTexte("Choisis entre 1 et 8 séances d’au moins 15 minutes chacune.","Choose between 1 and 8 sessions of at least 15 minutes each.");
    const erreur=document.getElementById('exoPlanErreur'); if (erreur) erreur.textContent='';
    const resultat=document.querySelector('#planifierContent .epn-results'); if (resultat) resultat.remove();
}

function exoPlanEnregistrer(exo, signature, nombre, minutes) {
    if (!exo || exo.done || typeof customEvents === 'undefined') return false;
    // Les places peuvent changer pendant la consultation : tout recalculer.
    const option = exoPlanPropositions(exo, nombre, minutes).find(p=>p.signature===signature);
    if (!option) {
        exoPlanEtat.message = exoTexte("Ces horaires ne sont plus disponibles. Relance la recherche : rien n’a été modifié.","These times are no longer available. Search again; nothing has been changed.");
        exoPlanEtat.options = null; renderPlanifier(); return false;
    }
    const avant = customEvents.slice(), ancien = {slot:exo.scheduledSlot, version:exo.planVersion, minutes:exo.planMinutes, etat:exo.etatAt};
    const version = exoNouveauId();
    try {
        customEvents = customEvents.filter(e=>!e || e.exoId !== exo.id);
        option.parts.forEach((p, i)=>customEvents.push({id:exoNouveauId(),day:p.planDay,date:p.dateKey,
            title:'Exercices ' + exo.subject + (option.parts.length > 1 ? ' (Partie ' + (i+1) + '/' + option.parts.length + ')' : ''),
            startTime:p.startTime,endTime:p.endTime,type:'study',icon:exo.subjectIcon,source:'exercice',exoId:exo.id,
            planVersion:version,pinned:true,timestamp:Date.now()+i}));
        exo.scheduledSlot=option.label; exo.planVersion=version; exo.planMinutes=exoPlanTotal(exo); exo.etatAt=new Date().toISOString();
        // Vérifier les journées reconstruites avant toute sauvegarde : une
        // proposition ne doit pas masquer ou chevaucher un événement réel.
        if (typeof emploiNePasSauver !== 'undefined') emploiNePasSauver++;
        try {
            for (const p of option.parts) {
                const date=exoLireDate(p.dateKey), evenements=generateDayEvents(p.planDay,date);
                const poses=evenements.filter(e=>e && e.exoId===exo.id && e.planVersion===version);
                if (!poses.some(e=>e.startTime===p.startTime && e.endTime===p.endTime)) throw new Error('Séance non visible');
                if (evenements.some(e=>e && e.exoId!==exo.id && e.startTime && e.endTime &&
                    timeToMinutes(p.startTime)<timeToMinutes(e.endTime) && timeToMinutes(p.endTime)>timeToMinutes(e.startTime))) throw new Error('Horaire occupé');
            }
        } finally { if (typeof emploiNePasSauver !== 'undefined') emploiNePasSauver--; }
        refreshPlanningAfterExercise(option.parts[0]);
    } catch (e) {
        customEvents=avant; exo.scheduledSlot=ancien.slot; exo.planVersion=ancien.version; exo.planMinutes=ancien.minutes; exo.etatAt=ancien.etat;
        try { refreshPlanningAfterExercise(); } catch (ignore) {}
        exoPlanEtat.message=exoTexte("Ces séances ne peuvent plus être placées sans chevauchement. Rien n’a été changé : essaie une autre proposition.","These sessions can no longer be scheduled without overlapping. Nothing has changed; try another suggestion."); renderPlanifier(); return false;
    }
    exoPlanEtat={id:exo.id,termine:true}; planifyTarget=exo.id;
    exoMajBadge(); renderPlanifier(); renderExoList();
    if (typeof v3Toast==='function') v3Toast(exoTexte("Tes séances sont ajoutées au planning.","Your sessions have been added to the schedule."), 'success');
    return true;
}
function exoPlanAction(action, id, btn) {
    const exo = exercices.find(e=>e.id===id && !e.done);
    if (action==='retour') { exoPlanEtat=null; planifyTarget=null; renderPlanifier(); return; }
    if (!exo) { exoPlanEtat=null; planifyTarget=null; renderPlanifier(); return; }
    if (action==='ouvrir') { exoPlanEtat={id:exo.id}; planifyTarget=exo.id; renderPlanifier(); return; }
    if (!exoPlanEtat || exoPlanEtat.id!==id) return;
    if (action==='auto') {
        const total=exoPlanTotal(exo), conseil=exoPlanConseil(exo);
        const nombres=Array.from({length:8},(_,i)=>i+1).filter(n=>exoPlanDureesPossibles(total,n).length)
            .sort((a,b)=>Math.abs(total/a-45)-Math.abs(total/b-45) || a-b);
        let options=[], retenu=conseil;
        for (const nombre of nombres) {
            const possibles=exoPlanDureesPossibles(total,nombre), partage=Math.floor(total/nombre);
            const proche=possibles.filter(m=>m%15===0 && m!==partage).sort((a,b)=>Math.abs(a-partage)-Math.abs(b-partage)).slice(0,2);
            const essais=[possibles.includes(partage) ? partage : possibles[0]].concat(proche);
            for (const minutes of essais) {
                options=exoPlanPropositions(exo,nombre,minutes);
                retenu={nombre,minutes};
                if (options.length) break;
            }
            if (options.length) break;
        }
        exoPlanEtat.nombre=retenu.nombre; exoPlanEtat.nombreTexte=String(retenu.nombre); exoPlanEtat.minutes=retenu.minutes; exoPlanEtat.auto=true;
        exoPlanEtat.message=''; exoPlanEtat.erreurValidation=false; exoPlanEtat.options=options; renderPlanifier(); return;
    } else if (action==='calcul') {
        const nombre=Number(document.getElementById('exoPlanNombre').value), minutes=Number(document.getElementById('exoPlanMinutes').value);
        if (!exoPlanRepartition(exo,nombre,minutes)) {
            exoPlanEtat.erreurValidation=true;
            const erreur=document.getElementById('exoPlanErreur'); erreur.textContent=exoTexte('Choisis entre 1 et 8 séances d’au moins 15 minutes, pour un total de ', 'Choose between 1 and 8 sessions of at least 15 minutes, for a total of ')+exoPlanDuree(exoPlanTotal(exo))+'.'; return;
        }
        exoPlanEtat.nombre=nombre; exoPlanEtat.nombreTexte=String(nombre); exoPlanEtat.minutes=minutes; exoPlanEtat.auto=false;
    } else if (action==='modifier') { exoPlanEtat.options=null; exoPlanEtat.termine=false; exoPlanEtat.message=''; renderPlanifier(); return; }
    else if (action==='choisir') { exoPlanEnregistrer(exo, btn.dataset.signature, exoPlanEtat.nombre, exoPlanEtat.minutes); return; }
    else return;
    exoPlanEtat.message=''; exoPlanEtat.erreurValidation=false; exoPlanEtat.options=exoPlanPropositions(exo,exoPlanEtat.nombre,exoPlanEtat.minutes); renderPlanifier();
}
function exoPlanBouton(action,id,contenu,classe) {
    return '<button type="button" class="'+classe+'" data-exo-action="'+action+'" data-exo-id="'+exoEscape(id)+'">'+contenu+'</button>';
}
function renderPlanifier() {
    const container=document.getElementById('planifierContent'); if (!container) return;
    const actif=document.activeElement;
    const focusId=actif && container.contains(actif) && ['exoPlanNombre','exoPlanMinutes'].includes(actif.id) ? actif.id : '';
    const actionActif=actif && container.contains(actif) && actif.closest('[data-exo-action]');
    const focusAction=actionActif && {action:actionActif.dataset.exoAction,id:actionActif.dataset.exoId,signature:actionActif.dataset.signature};
    const restants=exoRestants().slice().sort((a,b)=>String(a.deadline).localeCompare(String(b.deadline)));
    if (!restants.length) { exoPlanEtat=null; planifyTarget=null; container.innerHTML='<div class="epn-empty"><span aria-hidden="true">✦</span><h3>'+exoTexte("Un peu de place pour avancer","Make room for progress")+'</h3><p>'+exoTexte("Ajoute un exercice à faire pour préparer tes prochaines séances.","Add an exercise to prepare your next sessions.")+'</p><button type="button" onclick="switchExoTab(\'ajouter\')">'+exoTexte("Ajouter un exercice","Add an exercise")+'</button></div>'; return; }
    if (!exoPlanEtat && planifyTarget && restants.some(e=>e.id===planifyTarget)) exoPlanEtat={id:planifyTarget};
    const choisi=exoPlanEtat && restants.find(e=>e.id===exoPlanEtat.id);
    if (!choisi) {
        exoPlanEtat=null; planifyTarget=null;
        container.innerHTML='<div class="epn-intro"><div><span>'+exoTexte("UNE ÉTAPE À LA FOIS","ONE STEP AT A TIME")+'</span><h3>'+exoTexte("Quel exercice veux-tu planifier ?","Which exercise would you like to schedule?")+'</h3><p>'+exoTexte("Choisis un exercice, puis compose tes séances à ton rythme.","Choose an exercise, then plan your sessions at your own pace.")+'</p></div><span class="epn-count">'+restants.length+exoTexte(' à faire',' to do')+'</span></div>' +
        '<div class="epn-list">'+restants.map(exo=>{
            const dl=exoLireDate(exo.deadline), date=dl?dl.toLocaleDateString(exoTexte('fr-FR','en-GB'),{day:'numeric',month:'long',year:'numeric'}):exoTexte("date à vérifier","check date");
            return '<button type="button" class="epn-exercice" data-exo-action="ouvrir" data-exo-id="'+exoEscape(exo.id)+'"><span class="epn-exo-icon" aria-hidden="true">'+iconeHtml(exo.subjectIcon || '📚','1.25rem')+'</span><span class="epn-exo-info"><strong>'+exoEscape(typeof subjectDisplayName === 'function' ? subjectDisplayName(exo.subject) : exo.subject)+'</strong><span>'+exoEscape(exo.filename||exo.text||exoTexte('Exercice','Exercise'))+'</span><small>'+exoTexte('À terminer avant le ', 'Due before ')+exoEscape(date)+exoTexte(' · durée estimée : ', ' · estimated time: ')+exoPlanDuree(exo.duration)+'</small></span><span class="epn-exo-right">'+(exo.scheduledSlot?'<small>'+exoTexte("Planifié","Scheduled")+'</small>':'<small>'+exoTexte("À planifier","To schedule")+'</small>')+'<b aria-hidden="true">→</b></span></button>';
        }).join('')+'</div>'; return;
    }
    const exo=choisi, conseil=exoPlanConseil(exo), etat=exoPlanEtat;
    const nombre=etat.nombreTexte!==undefined ? etat.nombreTexte : String(conseil.nombre);
    const possibles=exoPlanDureesPossibles(exoPlanTotal(exo),Number(nombre));
    const minutes=etat.minutes!==undefined ? etat.minutes : conseil.minutes;
    const durees=exoPlanRepartition(exo,Number(nombre),minutes);
    let html=exoPlanBouton('retour',exo.id,exoTexte("← Tous mes exercices","← All my exercises"),'epn-back') +
        '<div class="epn-selected"><span class="epn-selected-icon" aria-hidden="true">'+iconeHtml(exo.subjectIcon || '📚','1.35rem')+'</span><div><small>'+exoTexte("TON EXERCICE","YOUR EXERCISE")+'</small><h3>'+exoEscape(typeof subjectDisplayName === 'function' ? subjectDisplayName(exo.subject) : exo.subject)+'</h3><p>'+exoEscape(exo.filename||exo.text||exoTexte('Exercice','Exercise'))+'</p></div></div>';
    if (exo.scheduledSlot && !(typeof customEvents !== 'undefined' && customEvents.some(e=>e && e.exoId===exo.id && !e.date))) html+=exoCartePlanifiee(exo.scheduledSlot);
    if (etat.termine) {
        html+='<div class="epn-success"><strong>'+exoTexte("Tout est prêt !","All set!")+'</strong><p>'+exoTexte("Tes séances sont enregistrées dans ton planning. Tu peux les retrouver ci-dessus.","Your sessions have been saved to your schedule. You can find them above.")+'</p></div>' +
            exoPlanBouton('modifier',exo.id,exoTexte("Modifier mes séances","Edit my sessions"),'epn-secondary');
    } else {
        html+='<div class="epn-setup"><div class="epn-setup-heading"><span>01</span><div><h3>'+exoTexte("Comment veux-tu avancer ?","How would you like to make progress?")+'</h3><p>'+exoTexte("Choisis le nombre de séances et leur durée, ou laisse Studyplan te guider.","Choose the number and length of sessions, or let Studyplan guide you.")+'</p></div></div>' +
            '<div class="epn-fields"><label for="exoPlanNombre">'+exoTexte("Nombre de séances","Number of sessions")+'<input type="number" id="exoPlanNombre" min="1" max="8" step="1" value="'+exoEscape(nombre)+'" oninput="exoPlanSynchroniser(&quot;nombre&quot;)"></label><label for="exoPlanMinutes">'+exoTexte("Durée par séance","Length of each session")+'<select id="exoPlanMinutes" onchange="exoPlanSynchroniser(&quot;minutes&quot;)"'+(!possibles.length?' disabled':'')+'>'+possibles.map(m=>'<option value="'+m+'"'+(m===minutes?' selected':'')+'>'+exoPlanDuree(m)+'</option>').join('')+'</select></label></div>' +
            '<p id="exoPlanRepartition" class="epn-hint" aria-live="polite">'+exoEscape(durees ? exoTexte("Total choisi : ","Selected total: ")+exoPlanDuree(exoPlanTotal(exo))+' · '+exoPlanResume(durees)+'.' : exoTexte("Choisis entre 1 et 8 séances d’au moins 15 minutes chacune.","Choose between 1 and 8 sessions of at least 15 minutes each."))+'</p><p class="epn-hint">'+exoTexte("La dernière séance s’adapte si nécessaire pour respecter exactement la durée choisie.","The last session is adjusted if necessary to match your chosen total exactly.")+'</p><p id="exoPlanErreur" class="epn-error" role="alert">'+exoEscape(etat.message||'')+'</p><div class="epn-setup-actions">'+
            exoPlanBouton('calcul',exo.id,exoTexte('Voir mes propositions ', 'View suggestions ')+'<span aria-hidden="true">→</span>','epn-primary') +
            exoPlanBouton('auto',exo.id,exoTexte("✦ Laisser Studyplan décider","✦ Let Studyplan decide"),'epn-secondary')+'</div></div>';
        if (etat.options) {
            const total=exoPlanTotal(exo), resume=exoPlanResume(exoPlanRepartition(exo,etat.nombre,etat.minutes));
            html+='<div class="epn-results"><div class="epn-results-head"><span>02</span><div><h3>'+exoTexte("Voici tes propositions","Here are your suggestions")+'</h3><p>'+(etat.auto?exoTexte("Suggestion Studyplan · ","Studyplan suggestion · "):'')+exoEscape(resume)+' · '+exoPlanDuree(total)+exoTexte(' au total', ' total')+'</p></div></div>' +
                (etat.options.length ? '<p class="epn-results-note">'+exoTexte("Les séances sont placées avant la date limite, dans les créneaux libres. Rien ne change avant confirmation.","Sessions are placed in available time slots before the deadline. Nothing changes until you confirm.")+'</p><div class="epn-options">'+etat.options.map((option,i)=>'<div class="epn-option"><div class="epn-option-top"><span>OPTION '+(i+1)+'</span><strong>'+etat.nombre+exoTexte(' séance'+(etat.nombre>1?'s':''), etat.nombre>1?' sessions':' session')+'</strong></div>'+exoCarteParties(option.parts)+'<button type="button" class="epn-primary" data-exo-action="choisir" data-exo-id="'+exoEscape(exo.id)+'" data-signature="'+exoEscape(option.signature)+'">'+exoTexte("Confirmer ces séances ","Confirm these sessions ")+'<span aria-hidden="true">→</span></button></div>').join('')+'</div>' : '<p class="epn-no-slot">'+exoTexte("Aucune proposition complète avec ces séances avant la date limite, dans les 14 prochains jours. Essaie une autre durée ou un autre nombre : rien n’a été modifié.","No complete arrangement is available before the deadline in the next 14 days. Try a different duration or number of sessions; nothing has been changed.")+'</p>') + '</div>';
        }
    }
    container.innerHTML=html;
    // Les rafraîchissements de fond ne doivent pas interrompre la saisie.
    if (etat.erreurValidation) {
        const erreur=document.getElementById('exoPlanErreur');
        if (erreur) erreur.textContent=exoTexte('Choisis entre 1 et 8 séances d’au moins 15 minutes, pour un total de ', 'Choose between 1 and 8 sessions of at least 15 minutes, for a total of ')+exoPlanDuree(exoPlanTotal(exo))+'.';
    }
    if (focusId) { const champ=document.getElementById(focusId); if (champ && !champ.disabled) champ.focus({preventScroll:true}); }
    else if (focusAction) {
        const bouton=Array.from(container.querySelectorAll('[data-exo-action]')).find(el=>el.dataset.exoAction===focusAction.action && el.dataset.exoId===focusAction.id && el.dataset.signature===focusAction.signature);
        if (bouton) bouton.focus({preventScroll:true});
    }
}

// ── MOTEUR DE PLANIFICATION EXERCICES ───────────────────────
// Analyse le vrai planning du jour pour trouver les plages libres
// Si l'exercice est trop long, il est découpé automatiquement en parties

function getRealFreeSlots(planDay, minDuration, date, excludeExoId) {
    // Un jour futur doit inclure ses exceptions datées et ses vrais jours fériés.
    const events = generateDayEvents(planDay, date);
    const occupied = events.filter(e => e && e.exoId !== excludeExoId)
        .map(e => {
            const start = timeToMinutes(e.startTime);
            let end = timeToMinutes(e.endTime);
            if (end < start) end += 1440; // sommeil à cheval sur minuit
            return { s: start, e: end };
        }).filter(e => Number.isFinite(e.s) && Number.isFinite(e.e) && e.e > e.s)
        .sort((a, b) => a.s - b.s);
    const now = new Date();
    const sameDay = date && exoDateLocale(date) === exoDateLocale(now);
    let scanFrom = Math.max(360, sameDay ? Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 15) * 15 : 360);
    const scanUntil = 22 * 60 + 30;
    const free = [];
    for (const occ of occupied) {
        if (occ.s > scanFrom && scanFrom < scanUntil) {
            const end = Math.min(occ.s, scanUntil);
            if (end - scanFrom >= minDuration) free.push({ startMins: scanFrom, endMins: end,
                duration: end - scanFrom, startTime: addMinutes('00:00', scanFrom), endTime: addMinutes('00:00', end) });
        }
        scanFrom = Math.max(scanFrom, occ.e);
    }
    if (scanUntil - scanFrom >= minDuration) free.push({ startMins: scanFrom, endMins: scanUntil,
        duration: scanUntil - scanFrom, startTime: addMinutes('00:00', scanFrom), endTime: addMinutes('00:00', scanUntil) });
    return free;
}

function findAvailableSlots(exo) {
    const deadline = exoLireDate(exo.deadline);
    const total = Number(exo.duration);
    if (!deadline || !Number.isInteger(total) || total < 15 || total > 180 || exo.done) return [];
    const today = new Date();
    const gaps = [];
    // Jamais le jour de la deadline. La recherche s'étend sur 14 jours.
    for (let d = 0; d < 14; d++) {
        const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, 12);
        if (date >= deadline) break;
        const planDay = (date.getDay() + 6) % 7;
        if (typeof holidayMode === 'function' && holidayMode(planDay, date) === 'free') continue;
        const dateKey = exoDateLocale(date);
        for (const gap of getRealFreeSlots(planDay, 15, date, exo.id)) {
            gaps.push({ dateKey, planDay, startTime: gap.startTime, endTime: gap.endTime,
                duration: gap.duration, startMins: gap.startMins,
                dateStr: date.toLocaleDateString(window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' }) });
        }
    }
    const options = [];
    // Montrer d'abord les options qui couvrent réellement toute la durée.
    // Un créneau partiel ne vaut jamais un badge « Planifié ».
    for (let i = 0; i < gaps.length; i++) {
        let rest = total;
        const parts = [];
        for (let j = i; j < gaps.length && rest > 0; j++) {
            const gap = gaps[j];
            const minutes = Math.min(rest, gap.duration);
            if (minutes < 15) continue;
            parts.push({ dateKey: gap.dateKey, planDay: gap.planDay, startTime: gap.startTime,
                endTime: addMinutes(gap.startTime, minutes), duration: minutes, dateStr: gap.dateStr });
            rest -= minutes;
        }
        if (rest !== 0) continue;
        const first = parts[0];
        options.push({ ...first, parts, label: parts.length === 1
            ? first.dateStr + ' · ' + first.startTime + ' – ' + first.endTime + ' (' + total + ' min)'
            : parts.map((p, index) => 'P' + (index + 1) + ' ' + p.dateStr + ' ' + p.startTime + '–' + p.endTime).join(' · ') +
                ' (' + total + '/' + total + ' min)' });
    }
    options.sort((a, b) => a.parts.length - b.parts.length || a.dateKey.localeCompare(b.dateKey) || a.startTime.localeCompare(b.startTime));
    return options.slice(0, 8);
}

// Aucun remplacement silencieux d'un cours, d'une activité ou d'une exception.
function findReplacementSlots() { return []; }

function refreshPlanningAfterExercise(part) {
    if (part) {
        selectedDay = part.planDay;
        const choisi = exoLireDate(part.dateKey);
        if (choisi && typeof getWeekDates === 'function') {
            const lundi = getWeekDates(new Date())[0].date;
            const debut = new Date(choisi.getFullYear(), choisi.getMonth(), choisi.getDate() - part.planDay);
            planningDecalageSemaine = Math.round((debut - lundi) / 604800000);
        }
    }
    if (typeof v3Save === 'function') v3Save();
    else localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
    exoSauvegarder();
    if (typeof renderPlanning === 'function' && document.getElementById('eventsContainer')) renderPlanning();
}

function openPlanifier(exoId) {
    exoPlanEtat = null;
    planifyTarget = exoId;
    window.__exoAccesDirect = true;
    try { switchExoTab('planifier'); } finally { window.__exoAccesDirect = false; }
    renderPlanifier();
}

function scheduleExo(exoId, slotIdx, expectedDate, expectedTime) {
    const exo = exercices.find(e => e.id === exoId && !e.done);
    if (!exo || typeof customEvents === 'undefined') return;
    const slot = findAvailableSlots(exo)[slotIdx];
    if (!slot || (expectedDate && expectedDate !== slot.dateKey) ||
        (expectedTime && expectedTime !== slot.startTime)) { renderPlanifier(); return; }
    // Une validation sans place suffisante ne change rien. Ne toucher qu'aux
    // événements liés à CET exercice ; garder une copie pour « Annuler ».
    if (slot.parts.reduce((sum, part) => sum + part.duration, 0) !== Number(exo.duration)) return;
    const avant = customEvents.slice();
    const anciennePlace = exo.scheduledSlot;
    const ancienPlan = exo.planVersion;
    const nouveauPlan = exoNouveauId();
    try {
        customEvents = customEvents.filter(e => !e || e.exoId !== exoId);
        slot.parts.forEach((part, i) => customEvents.push({
            id: exoNouveauId(), day: part.planDay, date: part.dateKey,
            title: 'Exercices ' + exo.subject + (slot.parts.length > 1 ? ' (Partie ' + (i + 1) + '/' + slot.parts.length + ')' : ''),
            startTime: part.startTime, endTime: part.endTime, type: 'study', icon: exo.subjectIcon,
            source: 'exercice', exoId: exo.id, planVersion: nouveauPlan, pinned: true, timestamp: Date.now() + i
        }));
        exo.scheduledSlot = slot.label;
        exo.planVersion = nouveauPlan;
        exo.etatAt = new Date().toISOString();
        refreshPlanningAfterExercise(slot.parts[0]);
    } catch (e) {
        customEvents = avant; exo.scheduledSlot = anciennePlace; exo.planVersion = ancienPlan;
        exo.etatAt = new Date().toISOString();
        refreshPlanningAfterExercise();
        throw e;
    }
    exoMajBadge();
    renderPlanifier(); renderExoList();
    if (typeof v3Toast === 'function') v3Toast(exoTr(slot.parts.length > 1 ? 'exo.plannedMany' : 'exo.plannedOne', slot.parts.length > 1 ? 'Exercice planifié sur {count} créneaux, {duration}/{duration} min.' : 'Exercice planifié sur {count} créneau, {duration}/{duration} min.', {count: slot.parts.length, duration: exo.duration}), 'success', { undo: function () {
        customEvents = avant; exo.scheduledSlot = anciennePlace; exo.planVersion = ancienPlan;
        exo.etatAt = new Date().toISOString();
        refreshPlanningAfterExercise(); renderPlanifier(); renderExoList();
    } });
}

function switchExoTab(tab) {
    if (tab === 'planifier' && !window.__exoAccesDirect) { exoPlanEtat = null; planifyTarget = null; }
    ['ajouter','liste','planifier'].forEach(t => {
        document.getElementById('tabContent' + t.charAt(0).toUpperCase() + t.slice(1)).style.display = t === tab ? 'block' : 'none';
        const btn = document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1));
        if (btn) {
            btn.setAttribute('aria-selected', String(t === tab));
            btn.style.background = t === tab ? 'white' : 'transparent';
            btn.style.color = t === tab ? '#059669' : '#6b7280';
            btn.style.boxShadow = t === tab ? '0 1px 3px rgba(0,0,0,0.1)' : 'none';
        }
    });
    if (tab === 'liste') renderExoList();
    if (tab === 'planifier') renderPlanifier();
}

// Load exercices from localStorage on init
(function() {
    const saved = localStorage.getItem('studyPlanIB_exercices');
    if (saved) try { exercices = JSON.parse(saved); } catch(e) {}
})();

// Le rendu de la liste ne touche ni au formulaire d'ajout ni à son brouillon.
document.addEventListener('studyplan:langue', function () {
    var panel = document.getElementById('panelExercices');
    if (panel && panel.classList.contains('active')) {
        renderExoList();
        // Mettre à jour les matières sans remplacer les boutons ni leur focus.
        document.querySelectorAll('#exoSubjectGrid [data-exo-idx]').forEach(function (button) {
            var subject = exoSujets()[Number(button.dataset.exoIdx)];
            var label = button.querySelector('span:last-child');
            if (subject && label) label.textContent = typeof subjectDisplayName === 'function' ? subjectDisplayName(subject.name) : subject.name;
        });
        [['exoSubjectErreur', 'exo.selectSubject', 'Choisis une matière avant d’ajouter cet exercice.'],
         ['exoContenuErreur', 'exo.describe', 'Décris ton exercice ou choisis un fichier.'],
         ['exoDeadlineErreur', 'exo.validDate', 'Choisis une date limite valide, aujourd’hui ou plus tard.']].forEach(function (item) {
            var el = document.getElementById(item[0]);
            if (el && el.textContent) el.textContent = exoTr(item[1], item[2]);
        });
        var upload = document.getElementById('uploadedFileName');
        var filename = upload && upload.getAttribute('data-filename');
        if (filename) {
            var label = upload.querySelector('strong'), remove = upload.querySelector('button');
            if (label) label.textContent = exoTr('exo.reference', '📎 {name} (référence, fichier non conservé)', {name: filename});
            if (remove) { remove.textContent = exoTr('exo.remove', 'Retirer'); remove.setAttribute('aria-label', exoTr('exo.removeReference', 'Retirer la référence du fichier')); }
        }
        if (document.getElementById('tabContentPlanifier').style.display !== 'none') {
            var ancien = document.activeElement;
            var action = ancien && ancien.closest && ancien.closest('#planifierContent [data-exo-action]');
            var identite = action && {action: action.dataset.exoAction, id: action.dataset.exoId, signature: action.dataset.signature};
            var erreur = document.getElementById('exoPlanErreur');
            var erreurValidation = erreur && erreur.textContent && exoPlanEtat && !exoPlanEtat.message;
            if (exoPlanEtat && exoPlanEtat.message) {
                var indisponible = ['Ces horaires ne sont plus disponibles. Relance la recherche : rien n’a été modifié.', 'These times are no longer available. Search again; nothing has been changed.'];
                var conflit = ['Ces séances ne peuvent plus être placées sans chevauchement. Rien n’a été changé : essaie une autre proposition.', 'These sessions can no longer be scheduled without overlapping. Nothing has changed; try another suggestion.'];
                if (indisponible.includes(exoPlanEtat.message)) exoPlanEtat.message = exoTexte(indisponible[0], indisponible[1]);
                else if (conflit.includes(exoPlanEtat.message)) exoPlanEtat.message = exoTexte(conflit[0], conflit[1]);
            }
            renderPlanifier();
            if (erreurValidation) {
                var exercice = exercices.find(function (e) { return e.id === exoPlanEtat.id; });
                erreur = document.getElementById('exoPlanErreur');
                if (erreur && exercice) erreur.textContent = exoTexte('Choisis entre 1 et 8 séances d’au moins 15 minutes, pour un total de ', 'Choose between 1 and 8 sessions of at least 15 minutes, for a total of ') + exoPlanDuree(exoPlanTotal(exercice)) + '.';
            }
            if (identite) {
                var suivant = Array.from(document.querySelectorAll('#planifierContent [data-exo-action]')).find(function (el) {
                    return el.dataset.exoAction === identite.action && el.dataset.exoId === identite.id && el.dataset.signature === identite.signature;
                });
                if (suivant) suivant.focus({preventScroll:true});
            }
        }
    } else exoMajBadge();
});

// ── BRIDGE: make planning functions accessible from this script block ──
// addMinutes and timeToMinutes are defined in the first <script> block (inline in body)
// and are globally accessible since they are declared with function keyword.
// generateDayEvents is also global. No bridge needed — all window-scope functions.</script>
