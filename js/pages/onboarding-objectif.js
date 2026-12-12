/* ============================================================
   PAGE Objectif IB
   Score visé, badge mondial et message de motivation.
   Vue : pages/onboarding-objectif.html
   ============================================================ */

let targetScore = 40;

function objectifTraduire(cle, defaut, variables) {
    return window.StudyplanI18n ? window.StudyplanI18n.t(cle, variables) : defaut;
}

function adjustScore(delta) {
    targetScore = Math.max(24, Math.min(45, targetScore + delta));
    updateScoreUI();
}

function handleScoreInput(e) {
    const val = parseInt(e.target.value) || 24;
    targetScore = Math.max(24, Math.min(45, val));
    updateScoreUI();
}

function getScoreFeedback() {
    if (targetScore >= 43) return { badge: 'bg-amber', text: objectifTraduire('objective.ambitious', 'Objectif ambitieux ! 🔥'), note: objectifTraduire('objective.top3', 'Top 3% mondial') };
    // 40 à 42 : Top 10% — le badge du haut et le message du bas disent la même chose.
    if (targetScore >= 40) return { badge: 'bg-emerald', text: objectifTraduire('objective.excellent', 'Excellent objectif ! ⭐'), note: objectifTraduire('objective.top10', 'Top 10% mondial') };
    if (targetScore >= 36) return { badge: 'bg-emerald', text: objectifTraduire('objective.excellent', 'Excellent objectif ! ⭐'), note: objectifTraduire('objective.top15', 'Top 15% mondial') };
    if (targetScore >= 30) return { badge: 'bg-blue', text: objectifTraduire('objective.good', 'Bon objectif 👍'), note: objectifTraduire('objective.solid', 'Solide performance') };
    if (targetScore >= 24) return { badge: 'bg-gray', text: objectifTraduire('objective.realistic', 'Objectif réaliste 📚'), note: objectifTraduire('objective.diploma', 'Diplôme assuré') };
    return { badge: 'bg-red', text: objectifTraduire('objective.minimum', 'Score minimum : 24 points ⚠️'), note: '' };
}

function getMotivationMessage() {
    if (targetScore >= 43) return objectifTraduire('objective.motivation43', "🚀 Viser 43+ points, c'est viser l'excellence absolue ! Tu te places parmi les 3% des meilleurs élèves IB au monde.");
    if (targetScore >= 40) return objectifTraduire('objective.motivation40', "🌟 40+ points te place dans le Top 10% mondial ! C'est le score qui fait briller les yeux des recruteurs universitaires.");
    if (targetScore >= 36) return objectifTraduire('objective.motivation36', "✨ 36+ points est un objectif vraiment excellent ! Tu vises un niveau qui te distinguera dans tes candidatures.");
    if (targetScore >= 30) return objectifTraduire('objective.motivation30', "💪 30+ points est un objectif solide qui témoigne d'une vraie maîtrise du programme IB !");
    return objectifTraduire('objective.motivation24', "📖 L'obtention du diplôme IB est déjà un accomplissement dont tu peux être fier !");
}

function getUniversities() {
    return [];
}

function updateScoreUI() {
    document.getElementById('scoreValue').value = targetScore;
    document.getElementById('welcomeName').textContent = objectifTraduire('objective.welcome', 'Super, ' + userName + ' ! 🎉', { name: userName });
    
    const feedback = getScoreFeedback();
    const feedbackBadge = document.getElementById('feedbackBadge');
    feedbackBadge.textContent = feedback.text;
    feedbackBadge.className = 'feedback-badge ' + feedback.badge;
    document.getElementById('feedbackNote').textContent = feedback.note;
    document.getElementById('motivationText').textContent = getMotivationMessage();

    // Universités désactivées - pas de simulateur
    const uniContainer = document.getElementById('universitiesContainer');
    if (uniContainer) {
        uniContainer.style.display = 'none';
    }
}

function validateObjective() {
    if (targetScore >= 24 && targetScore <= 45) {
        showSubjectsPage();
    }
}

// Mettre à jour le score et l'accueil personnalisé après un changement de langue.
document.addEventListener('studyplan:langue', function () {
    if (document.getElementById('scoreValue') && document.getElementById('welcomeName')
        && document.getElementById('feedbackBadge') && document.getElementById('feedbackNote')
        && document.getElementById('motivationText')) updateScoreUI();
});
