/* ══ SESSION PERSISTANCE & INACTIVITÉ ════════════════════════ */
const CLE_SESSION = 'mcc_session';
const INACTIVITE_MS = 30 * 60 * 1000; // 30 minutes
const AVERTISSEMENT_MS = 2 * 60 * 1000; // avertissement à 2 min avant
let _inactiveTimer = null;
let _avertTimer = null;
let _inactiveAvertShown = false;

function sauverSession() {
  if (!roleActif) return;
  localStorage.setItem(CLE_SESSION, JSON.stringify({
    role: roleActif,
    nom:  agentNom,
    ts:   Date.now()
  }));
}

// Rafraîchir le timestamp de session toutes les minutes (évite expiration à l'actualisation)
setInterval(function() { if (roleActif) sauverSession(); }, 60 * 1000);

function effacerSession() {
  localStorage.removeItem(CLE_SESSION);
}

function restaurerSession() {
  try {
    const raw = localStorage.getItem(CLE_SESSION);
    if (!raw) return false;
    const s = JSON.parse(raw);
    if (!s || !s.role || !s.nom) { effacerSession(); return false; }
    // Session valide pendant 12 heures
    const MAX_MS = 12 * 60 * 60 * 1000;
    if (Date.now() - (s.ts || 0) > MAX_MS) { effacerSession(); return false; }
    // Rafraîchir le timestamp pour repartir de 12h
    s.ts = Date.now();
    localStorage.setItem(CLE_SESSION, JSON.stringify(s));
    return s;
  } catch(e) { effacerSession(); return false; }
}

function resetInactivite() {
  // Mise à jour du timestamp de session
  if (roleActif) sauverSession();

  // Annuler les timers existants
  if (_inactiveTimer)  clearTimeout(_inactiveTimer);
  if (_avertTimer)     clearTimeout(_avertTimer);
  _inactiveAvertShown = false;

  // Fermer l'avertissement s'il est ouvert
  const aw = document.getElementById('modal-inactivite');
  if (aw && aw.style.display === 'flex') aw.style.display = 'none';

  // Timer avertissement (28 min)
  _avertTimer = setTimeout(() => {
    if (!roleActif) return;
    _inactiveAvertShown = true;
    const modal = document.getElementById('modal-inactivite');
    if (modal) {
      modal.style.display = 'flex';
      let sec = 120;
      const cpt = document.getElementById('inact-cpt');
      const iv = setInterval(() => {
        sec--;
        if (cpt) cpt.textContent = sec;
        if (sec <= 0 || !_inactiveAvertShown) clearInterval(iv);
      }, 1000);
    }
  }, INACTIVITE_MS - AVERTISSEMENT_MS);

  // Timer déconnexion (30 min)
  _inactiveTimer = setTimeout(() => {
    if (!roleActif) return;
    effacerSession();
    toast('Déconnexion automatique après 30 min d\'inactivité', 'er');
    const modal = document.getElementById('modal-inactivite');
    if (modal) modal.style.display = 'none';
    seDeconnecter();
  }, INACTIVITE_MS);
}

function demarrerSuiviInactivite() {
  ['mousemove','mousedown','keydown','touchstart','scroll','click'].forEach(evt => {
    document.addEventListener(evt, resetInactivite, { passive: true });
  });
  resetInactivite();
}

function arreterSuiviInactivite() {
  if (_inactiveTimer) clearTimeout(_inactiveTimer);
  if (_avertTimer)    clearTimeout(_avertTimer);
  // NE PAS effacer la session ici — seDeconnecter s'en charge si besoin
}

function resterConnecte() {
  _inactiveAvertShown = false;
  document.getElementById('modal-inactivite').style.display = 'none';
  resetInactivite();
}

// ═══════════════════════════════════════════════════════════════════
// ═══ SESSION UNIQUE — Empêcher la double connexion d'un même compte
// ═══════════════════════════════════════════════════════════════════
// Principe :
//  - À la connexion, on écrit sessions_actives/{nomAgent} avec un sessionId unique
//    + un timestamp régulièrement mis à jour (heartbeat).
//  - Avant de connecter, on vérifie qu'il n'y a pas une autre session active.
//  - Si la session active n'a pas heartbeaté depuis > 90s, elle est considérée
//    comme morte (déconnexion brutale, perte réseau) et la nouvelle peut prendre.
//  - Si une nouvelle session écrase l'ancienne, l'ancienne se déconnecte
//    automatiquement (heartbeat détecte que son sessionId n'est plus le sien).
// ─────────────────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════
// ⚡ OPTIMISATION V24 : Déconnexion ULTRA-RAPIDE (< 3 secondes)
// ═══════════════════════════════════════════════════════════════════
var SESSION_HEARTBEAT_MS = 3000;      // Heartbeat toutes les 3s (au lieu de 30s)
var SESSION_EXPIRE_MS    = 10000;     // Session morte après 10s sans heartbeat (au lieu de 90s)
var _sessionId           = null;       // ID unique de cette session
var _sessionHeartbeatItv = null;       // Intervalle heartbeat
var _sessionWatchUnsub   = null;       // Désabonnement du watch
var _deconnexionEnCours  = false;      // Flag anti-double-déconnexion

// Génère un ID de session unique (aléatoire)
function _genererSessionId() {
  return 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
}

// Sanitize le nom pour Firebase (pas de . / # $ [ ])
function _cleSession(nom) {
  return String(nom || '').trim().replace(/[.#$\[\]\/]/g, '_');
}

// Vérifier si une session est déjà active pour ce nom
async function verifierSessionActive(nom) {
  if (!FB_MODE) return { active: false }; // En local, pas de vérification possible
  try {
    var data = await fbGet('sessions_actives/' + _cleSession(nom));
    if (!data) return { active: false };
    var maintenant = Date.now();
    var derniere = data.heartbeat || 0;
    var ageMs = maintenant - derniere;
    if (ageMs > SESSION_EXPIRE_MS) {
      // Session morte (pas de heartbeat depuis trop longtemps)
      return { active: false, expiree: true, depuis: derniere };
    }
    // Session toujours vivante
    return {
      active: true,
      sessionId: data.sessionId,
      depuis: data.depuis,
      heartbeat: derniere,
      ageMs: ageMs
    };
  } catch(e) {
    console.warn('[session unique] verifierSessionActive échouée:', e);
    return { active: false }; // En cas d'erreur, on autorise (fallback permissif)
  }
}

// ═══════════════════════════════════════════════════════════════════
// Modal de déconnexion forcée (plein écran rouge, non fermable)
// ═══════════════════════════════════════════════════════════════════
function _afficherModalDoubleConnexion() {
  // Supprimer toute modal existante
  var existing = document.getElementById('modal-double-connexion');
  if (existing) existing.remove();

  var modal = document.createElement('div');
  modal.id = 'modal-double-connexion';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.95);z-index:9999999;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn 0.3s';

  modal.innerHTML =
    '<div style="background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;border-radius:16px;padding:40px;max-width:500px;width:100%;text-align:center;box-shadow:0 20px 80px rgba(0,0,0,0.5);border:3px solid #fff">' +
      '<div style="font-size:64px;margin-bottom:14px;animation:pulse 1s infinite">⚠️</div>' +
      '<div style="font-size:24px;font-weight:900;margin-bottom:14px;text-transform:uppercase;letter-spacing:1px">Session terminée</div>' +
      '<div style="font-size:15px;line-height:1.6;margin-bottom:24px">' +
        'Votre compte vient d\'être utilisé pour se connecter sur <strong>un autre appareil</strong>.' +
        '<br><br>' +
        'Pour des raisons de <strong>sécurité</strong>, votre session actuelle a été automatiquement fermée.' +
      '</div>' +
      '<div style="background:rgba(255,255,255,0.15);padding:12px 16px;border-radius:8px;font-size:12px;margin-bottom:20px">' +
        '💡 Un seul appareil peut être connecté à la fois avec votre compte.' +
      '</div>' +
      '<div style="font-size:13px;opacity:0.85">Redirection vers l\'écran de connexion dans <span id="modal-double-countdown">3</span>s...</div>' +
    '</div>';

  document.body.appendChild(modal);

  // Bloquer interactions clavier (échap, tab, etc.)
  modal.addEventListener('keydown', function(e) { e.preventDefault(); e.stopPropagation(); }, true);
  modal.tabIndex = 0;
  modal.focus();

  // Compteur visuel
  var seconds = 3;
  var cd = document.getElementById('modal-double-countdown');
  var itv = setInterval(function() {
    seconds--;
    if (cd) cd.textContent = seconds;
    if (seconds <= 0) clearInterval(itv);
  }, 1000);

  // Bip d'alerte sonore (si autorisé)
  try {
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.frequency.value = 880;
    osc.type = 'square';
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(function(){ osc.stop(); ctx.close(); }, 300);
  } catch(e) {}
}

// Démarrer une session (appelé après connexion réussie)
async function demarrerSessionUnique(nom) {
  if (!FB_MODE) return;
  _deconnexionEnCours = false;
  _sessionId = _genererSessionId();
  var data = {
    sessionId: _sessionId,
    nom: nom,
    depuis: Date.now(),
    heartbeat: Date.now(),
    ua: (navigator.userAgent || '').slice(0, 200)
  };
  try {
    await fbSet('sessions_actives/' + _cleSession(nom), data);
    console.log('[session unique] ✅ Démarrée :', _sessionId);
  } catch(e) {
    console.warn('[session unique] écriture initiale échouée:', e);
  }
  // Heartbeat régulier (toutes les 3s)
  if (_sessionHeartbeatItv) clearInterval(_sessionHeartbeatItv);
  _sessionHeartbeatItv = setInterval(function(){
    if (_deconnexionEnCours) return;
    fbSet('sessions_actives/' + _cleSession(nom) + '/heartbeat', Date.now()).catch(function(){});
  }, SESSION_HEARTBEAT_MS);

  // Watcher : si une autre session prend la main, on se déconnecte IMMÉDIATEMENT
  if (typeof fbOnValue === 'function') {
    _sessionWatchUnsub = fbOnValue('sessions_actives/' + _cleSession(nom) + '/sessionId', function(snap){
      if (_deconnexionEnCours) return; // Éviter double déclenchement

      var sidActuel = snap && snap.val ? snap.val() : null;
      // Si l'ID en base n'est plus le nôtre, c'est qu'une autre session a pris le relais
      if (sidActuel && _sessionId && sidActuel !== _sessionId) {
        _deconnexionEnCours = true;
        console.warn('[session unique] ⚡ ÉJECTION IMMÉDIATE — une autre session a pris la place');

        // 1. Arrêter le heartbeat immédiatement (éviter de réécrire la session)
        if (_sessionHeartbeatItv) { clearInterval(_sessionHeartbeatItv); _sessionHeartbeatItv = null; }
        _sessionId = null;

        // 2. Afficher la modal plein écran rouge (non fermable)
        try { _afficherModalDoubleConnexion(); } catch(e){}

        // 3. Logger l'événement
        try {
          if (typeof ajouterLog === 'function') {
            ajouterLog('🔌 ÉJECTION : ' + nom + ' déconnecté car connexion sur autre appareil');
          }
        } catch(e){}

        // 4. Terminer la session de sécurité (historique)
        try { if (typeof secTerminerSession === 'function') secTerminerSession('double_connexion'); } catch(e){}

        // 5. Déconnecter après 3 secondes (le temps de voir la modal)
        setTimeout(function(){
          try {
            if (typeof seDeconnecter === 'function') seDeconnecter();
            else location.reload();
          } catch(e) { location.reload(); }
        }, 3000);
      }
    });
  }
}

// Arrêter la session (appelé à la déconnexion)
async function arreterSessionUnique(nom) {
  if (_sessionHeartbeatItv) { clearInterval(_sessionHeartbeatItv); _sessionHeartbeatItv = null; }
  if (!FB_MODE || !nom || !_sessionId) { _sessionId = null; return; }
  try {
    // Ne supprimer que si on est toujours le propriétaire de la session
    var data = await fbGet('sessions_actives/' + _cleSession(nom));
    if (data && data.sessionId === _sessionId) {
      await fbSet('sessions_actives/' + _cleSession(nom), null);
    }
  } catch(e) {
    console.warn('[session unique] suppression échouée:', e);
  }
  _sessionId = null;
}

// Déconnexion propre quand l'onglet/navigateur se ferme
window.addEventListener('beforeunload', function(){
  if (agentNom && _sessionId && FB_MODE) {
    // Tentative best-effort (peut échouer si Firebase est lent)
    try {
      fbSet('sessions_actives/' + _cleSession(agentNom), null);
    } catch(e){}
  }
});

function seDeconnecter() {
  if (roleActif === 'agent' && agentNom && typeof dossiers === 'object') {
    var dossiersEnCours = [];
    for (var k in dossiers) {
      var d = dossiers[k];
      if (d && d.statut === 'en_cours' && d.agent_saisie === agentNom) {
        dossiersEnCours.push(d);
      }
    }
    if (dossiersEnCours.length > 0) {
      var liste = dossiersEnCours.map(function(d) { return '\n  - ' + (d.numero_mtn || d.id); }).join('');
      afficherBlocage('DECONNEXION IMPOSSIBLE', dossiersEnCours, 'vous deconnecter');
      return;
    }
  }
  try { arreterSessionUnique(agentNom); } catch(e){}
  // ═══ 📋 Terminer la session pour l'historique ═══
  try { if (typeof secTerminerSession === 'function') secTerminerSession('manuel'); } catch(e){}
  // Arrêter une éventuelle écoute live
  if (typeof ecouteQuitter === 'function') { try { ecouteQuitter(); } catch(e){} }
  arreterSuiviInactivite();
  effacerSession(); // Effacer la session MC
  localStorage.removeItem('mcc_acq_session'); // Effacer session terrain
  if (window._acqSessionInterval) { clearInterval(window._acqSessionInterval); window._acqSessionInterval = null; }
  if (roleActif === 'agent') supprimerPresence();
  roleActif = null; agentNom = '';

  // Cacher toutes les vues
  ['agent','sup','hist','gsm','gsm-sup','admin','perf','flux','reporting','captures','notes','planning','acq-dashboard','imp-notes','imp-planning'].forEach(v => {
    const el = document.getElementById('vue-'+v);
    if (el) el.style.display = 'none';
    const t = document.getElementById('tab-'+v);
    if (t) { t.style.display = 'none'; t.classList.remove('active'); }
  });

  // Cacher les éléments du header
  document.getElementById('btn-msg').style.display   = 'none';var bmah=document.getElementById('btn-msg-aafo');if(bmah)bmah.style.display='none';
  document.getElementById('btn-vider').style.display = 'none';
  document.getElementById('search-inp').style.display = 'none';

  // Retour login
  document.getElementById('app').style.display = 'none';
  // Cacher aussi la nouvelle interface CRCD si elle est active
  var crcdEl = document.getElementById('crcd-app');
  if (crcdEl) crcdEl.style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('inp-code').value = '';
  document.getElementById('inp-nom').value  = '';
  document.getElementById('login-error').style.display = 'none';

  // Remettre l'onglet Agent actif par défaut
  setLoginTab('agent', document.querySelector('.ltab'));
}

