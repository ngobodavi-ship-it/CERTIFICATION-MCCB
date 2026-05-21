/* ══ SYSTÈME DE PAUSE ══════════════════════════════════════════ */
const CLE_PRESENCE = 'mcc_presence';
const PAUSE_MAX_MS  = 60 * 60 * 1000; // 1 heure
let enPause = false;
let pauseDebut = null;
let pauseTimerInterval = null;
let heartbeatInterval = null;
const PRESENCE_TTL = 8000; // 8s — si pas de heartbeat → considéré déconnecté

function enregistrerPresence(statut) {
  if (!agentNom) return;
  const tous = JSON.parse(localStorage.getItem(CLE_PRESENCE) || '{}');
  tous[agentNom] = {
    nom: agentNom,
    statut: statut,           // 'online' | 'pause'
    pauseDebut: pauseDebut ? pauseDebut : null,
    ts: Date.now()            // heartbeat timestamp
  };
  localStorage.setItem(CLE_PRESENCE, JSON.stringify(tous));
  // 🔥 Firebase
  fbSetPresence(agentNom, tous[agentNom]).catch(e => console.warn('fbSetPresence',e));
}

function supprimerPresence() {
  if (!agentNom) return;
  const tous = JSON.parse(localStorage.getItem(CLE_PRESENCE) || '{}');
  delete tous[agentNom];
  localStorage.setItem(CLE_PRESENCE, JSON.stringify(tous));
  // 🔥 Firebase
  fbDelPresence(agentNom).catch(e => console.warn('fbDelPresence',e));
}

function demarrerHeartbeat() {
  // Heartbeat toutes les 4s pour signaler qu'on est toujours là
  heartbeatInterval = setInterval(() => {
    enregistrerPresence(enPause ? 'pause' : 'online');
  }, 4000);
}

// ═══════════════════════════════════════════════════════════════════
// PAUSE DIFFÉRÉE : si l'agent a un dossier en cours OU clôturé sans GSM,
// la pause est PROGRAMMÉE pour démarrer automatiquement à la fin du cycle.
// Stockage du flag dans localStorage pour résister au refresh.
// ═══════════════════════════════════════════════════════════════════
const PAUSE_DIFFEREE_KEY = 'mcc_pause_programmee_v1';

function _pauseEstProgrammee() {
  return localStorage.getItem(PAUSE_DIFFEREE_KEY) === '1';
}
function _programmerPauseDifferee() {
  localStorage.setItem(PAUSE_DIFFEREE_KEY, '1');
}
function _annulerPauseDifferee() {
  localStorage.removeItem(PAUSE_DIFFEREE_KEY);
}

// Compte les "obligations restantes" de l'agent (dossiers en cours + dossiers sans GSM)
function _compterObligations() {
  if (typeof dossiers !== 'object' || !dossiers) return 0;
  var n = 0;
  for (var k in dossiers) {
    var d = dossiers[k];
    if (!d) continue;
    if (d.agent_saisie !== agentNom) continue;
    if (d.statut === 'en_cours') n++;
    else if ((d.statut === 'accepte' || d.statut === 'rejete') && d.gsm_complete !== true) n++;
  }
  return n;
}

// Met à jour l'apparence du bouton pause (texte, couleur, message)
function _mettreAJourBoutonPause() {
  var btn = document.getElementById('btn-pause');
  if (!btn) return;
  var first = btn.childNodes[0];
  if (!first) return;

  if (enPause) {
    // Vraiment en pause
    btn.classList.add('en-pause');
    btn.classList.remove('en-attente-pause');
    first.textContent = '▶ Reprendre ';
  } else if (_pauseEstProgrammee()) {
    // Pause programmée mais pas encore active
    btn.classList.remove('en-pause');
    btn.classList.add('en-attente-pause');
    first.textContent = '⏳ Pause programmée — annuler ';
  } else {
    // Mode normal
    btn.classList.remove('en-pause');
    btn.classList.remove('en-attente-pause');
    first.textContent = '☕ Pause ';
  }
}

// Démarre vraiment la pause (action interne, séparée de togglePause)
function _demarrerPauseEffective() {
  enPause    = true;
  pauseDebut = Date.now();
  enregistrerPresence('pause');
  ajouterLog(agentNom + ' a pris une pause');
  pauseTimerInterval = setInterval(function() {
    var el = document.getElementById('pause-timer');
    if (el) el.textContent = formatDuree(Date.now() - pauseDebut);
  }, 1000);
  _mettreAJourBoutonPause();
  toast('Pause démarrée ☕', 'ok');
}

// ═══════════════════════════════════════════════════════════════════
// Vérification automatique : si pause programmée + 0 obligation → activer
// Appelée régulièrement et après chaque fin de GSM
// ═══════════════════════════════════════════════════════════════════
function verifierPauseDifferee() {
  if (enPause) return; // déjà en pause
  if (!_pauseEstProgrammee()) return; // pas de pause demandée
  if (_compterObligations() > 0) return; // encore des dossiers à finir

  // Conditions remplies → on active la pause automatiquement
  console.log('[PAUSE] ✅ Pause différée activée automatiquement');
  _annulerPauseDifferee();
  _demarrerPauseEffective();
}

// Vérification automatique toutes les 2 secondes
setInterval(verifierPauseDifferee, 2000);

// Expose globalement pour que crcd-gsm.js puisse appeler après enregistrement GSM
window.verifierPauseDifferee = verifierPauseDifferee;
window._pauseEstProgrammee = _pauseEstProgrammee;

function togglePause() {
  const btn = document.getElementById('btn-pause');

  // ═══ CAS 1 : Pause programmée → l'agent clique pour annuler ═══
  if (!enPause && _pauseEstProgrammee()) {
    _annulerPauseDifferee();
    _mettreAJourBoutonPause();
    toast('Pause programmée annulée', 'ok');
    ajouterLog(agentNom + ' a annulé sa pause programmée');
    return;
  }

  if (!enPause) {
    // ═══ CAS 2 : L'agent veut démarrer une pause ═══
    var obligations = _compterObligations();

    if (obligations > 0) {
      // Programmer la pause différée au lieu de bloquer
      _programmerPauseDifferee();
      _mettreAJourBoutonPause();
      toast('⏳ Pause programmée — démarrera après votre dossier en cours', 'ok');
      ajouterLog(agentNom + ' a programmé une pause différée');
      return;
    }

    // Aucune obligation → démarrer immédiatement
    _demarrerPauseEffective();
  } else {
    // ═══ CAS 3 : L'agent veut sortir de la pause ═══
    const duree = Date.now() - pauseDebut;
    enPause    = false;
    pauseDebut = null;
    document.getElementById('pause-timer').textContent = '';
    clearInterval(pauseTimerInterval);
    enregistrerPresence('online');
    ajouterLog(agentNom + ' a repris après ' + formatDuree(duree));
    _mettreAJourBoutonPause();
    toast('Pause terminée — Durée : ' + formatDuree(duree), 'ok');
  }
}

function formatDuree(ms) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return h + 'h ' + String(m).padStart(2,'0') + 'min';
  return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
}

/* ── Vue superviseur : présence en temps réel ── */
function togglePresenceDropdown() {
  const dd = document.getElementById('presence-dropdown');
  const ch = document.getElementById('presence-chevron');
  const open = dd.style.display !== 'none';
  dd.style.display = open ? 'none' : 'block';
  ch.style.transform = open ? '' : 'rotate(180deg)';
}

// Fermer dropdown si clic extérieur
document.addEventListener('click', function(e) {
  const card = document.getElementById('presence-card');
  if (card && !card.contains(e.target)) {
    const dd = document.getElementById('presence-dropdown');
    const ch = document.getElementById('presence-chevron');
    if (dd) dd.style.display = 'none';
    if (ch) ch.style.transform = '';
  }
});

function chargerPresence() {
  const tous = JSON.parse(localStorage.getItem(CLE_PRESENCE) || '{}');
  const now  = Date.now();
  const alertesEl = document.getElementById('pause-alertes');
  const listeEl   = document.getElementById('agents-status-liste');
  if (!alertesEl || !listeEl) return;

  // Filtrer agents actifs (heartbeat < 8s)
  const actifs = Object.values(tous).filter(a => (now - a.ts) < PRESENCE_TTL);

  const enLigne = actifs.filter(a => a.statut === 'online');
  const enPauses = actifs.filter(a => a.statut === 'pause');

  document.getElementById('p-online').textContent = enLigne.length;
  document.getElementById('p-pause').textContent  = enPauses.length;

  // Alertes pause dépassée
  const alertes = enPauses.filter(a => a.pauseDebut && (now - a.pauseDebut) > PAUSE_MAX_MS);
  if (alertes.length) {
    alertesEl.innerHTML = alertes.map(a => {
      const duree = formatDuree(now - a.pauseDebut);
      return `<div class="pause-alerte">
        <span style="font-size:22px">⚠️</span>
        <div>
          <div style="font-weight:700;font-size:13px;color:#991b1b">${a.nom} — Pause dépassée !</div>
          <div style="font-size:11px;color:#b91c1c">En pause depuis ${duree} (limite : 1h)</div>
        </div>
      </div>`;
    }).join('');
  } else {
    alertesEl.innerHTML = '';
  }

  // Liste des agents
  if (!actifs.length) {
    listeEl.innerHTML = '<div style="color:var(--muted);font-size:12px;text-align:center;padding:8px">Aucun agent connecté</div>';
    return;
  }

  listeEl.innerHTML = '<div class="agent-status-row">' + actifs.map(a => {
    const isPause = a.statut === 'pause';
    const duree   = isPause && a.pauseDebut ? ' · ' + formatDuree(now - a.pauseDebut) : '';
    const depasse = isPause && a.pauseDebut && (now - a.pauseDebut) > PAUSE_MAX_MS;
    return `<div class="agent-badge ${isPause ? 'pause' : 'online'}">
      <div class="ab-dot"></div>
      <span>${a.nom}</span>
      <span style="font-size:10px;font-weight:600;opacity:.8">${isPause ? '☕ Pause' + duree : '✓ En ligne'}</span>
      ${depasse ? '<span class="pause-timer-badge">⚠ Dépassée</span>' : ''}
    </div>`;
  }).join('') + '</div>';
}

// Polling présence superviseur toutes les 3s
setInterval(() => {
  if (document.getElementById('vue-sup') &&
      document.getElementById('vue-sup').style.display !== 'none' &&
      (roleActif === 'superviseur' || roleActif === 'admin')) {
    chargerPresence();
  }
}, 3000);


/* Override seDeconnecter → retour portail */
seDeconnecter = function() {
  if (typeof roleActif !== 'undefined' && roleActif === 'agent' && agentNom && typeof dossiers === 'object') {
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
  if (typeof roleActif !== 'undefined' && roleActif === 'agent') supprimerPresence();
  roleActif = null; agentNom = '';
  ['agent','sup','hist','gsm','gsm-sup','admin','perf'].forEach(function(v){
    var el=document.getElementById('vue-'+v); if(el) el.style.display='none';
    var t=document.getElementById('tab-'+v); if(t){t.style.display='none';t.classList.remove('active');}
  });
  ['btn-msg','btn-vider','search-inp','btn-pause'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.style.display='none';
  });
  document.getElementById('app').style.display='none';
  ptAfficher('ecran-portail');
};


var CLE_AGENT   = 'mcc_wa_agent';
var CLE_USERNAME = 'mcc_username_agent';
var CLE_FONCTION = 'mcc_fonction_agent';
var CLE_ZONE = 'mcc_zone_agent';
// CLE_DOSSIERS partagé avec MC

/* ── Agent mémorisé ── */
function chargerAgent() {
  var num = localStorage.getItem(CLE_AGENT);
  var usr = localStorage.getItem(CLE_USERNAME);
  var fct = localStorage.getItem(CLE_FONCTION);
  var zon = localStorage.getItem(CLE_ZONE);
  if (num && usr && fct && zon) {
    var disp = document.getElementById('agent-num-display');
    if (disp) disp.innerHTML = num + ' <span style="font-size:12px;color:#6b7280;font-weight:500">(@' + usr + ')</span><br><span style="font-size:11px;color:#374151;font-weight:600;margin-top:2px;display:inline-block">📋 ' + fct + ' • 📍 ' + zon + '</span>';
    document.getElementById('agent-saved').style.display = 'block';
    document.getElementById('agent-input').style.display  = 'none';
  } else {
    document.getElementById('agent-saved').style.display = 'none';
    document.getElementById('agent-input').style.display  = 'block';
    if (num) { var w = document.getElementById('wa-agent'); if (w) w.value = num; }
    if (usr) { var u = document.getElementById('username-agent'); if (u) u.value = usr; }
    if (fct) { var f = document.getElementById('fonction-agent'); if (f) f.value = fct; }
    if (zon) { var z = document.getElementById('zone-agent'); if (z) z.value = zon; }
  }
}
function changerAgent() {
  localStorage.removeItem(CLE_AGENT);
  localStorage.removeItem(CLE_USERNAME);
  localStorage.removeItem(CLE_FONCTION);
  localStorage.removeItem(CLE_ZONE);
  document.getElementById('wa-agent').value = '';
  var u = document.getElementById('username-agent'); if (u) u.value = '';
  var f = document.getElementById('fonction-agent'); if (f) f.value = '';
  var z = document.getElementById('zone-agent'); if (z) z.value = '';
  document.getElementById('agent-saved').style.display = 'none';
  document.getElementById('agent-input').style.display  = 'block';
  document.getElementById('wa-agent').focus();
}
function obtenirAgent() {
  return localStorage.getItem(CLE_AGENT) || document.getElementById('wa-agent').value.trim();
}
chargerAgent();

// Surveillance permanente des dossiers en attente
var dossiersSurveilles = {};

// ✅ FIX : restaurer l'affichage visuel après un rechargement de page.
// Cherche le dossier le plus récent de l'agent qui n'est pas encore clôturé
// (en_attente ou en_cours), et restaure la notification correspondante.
// Ainsi, si l'agent recharge la page, il continue à voir "En cours de traitement"
// au lieu que ça revienne à zéro.
function restaurerNotificationDossierEnCours() {
  var waAgent = localStorage.getItem(CLE_AGENT);
  if (!waAgent) return;
  var liste = (window._cacheDossiersFB && window._cacheDossiersFB.length)
    ? window._cacheDossiersFB
    : JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  // FIX : Inclure aussi accepte/rejete pour afficher le resultat final
  var tousLesDossiers = liste.filter(function(d) {
    return d.wa_agent === waAgent;
  });
  if (!tousLesDossiers.length) return;
  // Prendre le plus recent
  tousLesDossiers.sort(function(a, b) { return (b.created_at || 0) - (a.created_at || 0); });
  var dernier = tousLesDossiers[0];
  // Vérifier que la zone de notification existe (uniquement sur l'écran agent acquisition)
  var notif = document.getElementById('notif-statut');
  if (!notif) return;
  // ✅ FIX BUG NOTIF : si le formulaire est visible, l'agent est en train de saisir
  // un nouveau dossier — on ne doit PAS le forcer vers l'écran de succès d'un
  // ancien dossier (sinon il perd ce qu'il est en train de taper).
  // On laisse l'agent finir sa saisie. La notification s'affichera à la prochaine
  // soumission via afficherEnCoursTraitement() ou au reload de la page.
  var success = document.getElementById('success');
  var formulaire = document.getElementById('formulaire');
  var formulaireVisible = formulaire && formulaire.style.display !== 'none';
  if (formulaireVisible) {
    // Agent en train de saisir → ne PAS interrompre. On retourne sans rien faire.
    return;
  }
  // À ce stade : le formulaire est masqué, donc l'agent vient probablement de
  // recharger la page après avoir déjà soumis un dossier qui n'est pas encore clôturé.
  // On peut donc afficher l'écran de succès pour qu'il voie l'état de son dossier.
  if (!success || success.style.display === 'none') {
    if (success) success.style.display = 'block';
    var nums = (dernier.numeros_all && dernier.numeros_all.length > 0)
      ? dernier.numeros_all : [dernier.numero_mtn];
    var sucNum = document.getElementById('suc-num');
    if (sucNum) sucNum.textContent = nums.filter(Boolean).join(' — ');
    var sucInfo = document.getElementById('suc-info');
    if (sucInfo) sucInfo.textContent = '1 dossier — ' + nums.length + ' numéro(s) — '
      + (dernier.heure_reception || '') + ' — Agent : ' + waAgent;
  }
  // Re-mettre le dossier sous surveillance pour les prochaines mises à jour
  dossiersSurveilles[dernier.id] = {
    numMTN: (dernier.numeros_all || [dernier.numero_mtn]).filter(Boolean).join(' / '),
    depuis: dernier.created_at || Math.floor(Date.now() / 1000),
    notifEnCours: dernier.statut === 'en_cours' // déjà notifié si déjà en_cours
  };
  // Afficher la notification appropriée
  if (dernier.statut === 'accepte' || dernier.statut === 'rejete') {
    // FIX : afficher le resultat final
    var numMtn = (dernier.numeros_all || [dernier.numero_mtn]).filter(Boolean).join(' / ');
    if (typeof afficherResultat === 'function') {
      afficherResultat(dernier.statut, numMtn, dernier.raison_rejet || '');
    }
  } else if (dernier.statut === 'en_cours') {
    if (typeof afficherEnCoursTraitement === 'function') {
      afficherEnCoursTraitement(dernier.agent_saisie || '');
    }
  } else {
    // en_attente
    notif.className = 'notif-wait';
    notif.style.display = 'block';
    notif.style.background = '';
    notif.style.border = '';
    notif.style.color = '';
    var icon = document.getElementById('notif-icon');
    var titre = document.getElementById('notif-title');
    var sub = document.getElementById('notif-sub');
    if (icon) icon.textContent = '⏳';
    if (titre) titre.textContent = 'En attente de traitement...';
    if (sub) {
      sub.style.whiteSpace = 'normal';
      sub.textContent = 'Votre dossier est en cours de vérification.';
    }
  }
}

// Au démarrage : reprendre la surveillance des dossiers non traités
(function() {
  // Lecture immédiate du localStorage (données locales / cache)
  majSurveillanceAgentTerrain(null);
  // Restaurer la notification visuelle si un dossier est en attente/en_cours
  restaurerNotificationDossierEnCours();
  // + Re-vérification dès que Firebase est prêt (données à jour du cloud)
  document.addEventListener('firebase-ready', function() {
    setTimeout(function() {
      majSurveillanceAgentTerrain(null);
      restaurerNotificationDossierEnCours();
    }, 1000);
  });
})();

/* ── Validation numéros (9 chiffres exactement) ── */
function validerNumero(input) {
  var val = (input.value || '').replace(/[^0-9]/g, ''); // compatible tous navigateurs
  input.value = val;
  if (val.length === 0) {
    input.style.borderColor = 'var(--bd)';
  } else if (val.length === 9) {
    input.style.borderColor = 'var(--g)';
  } else {
    input.style.borderColor = 'var(--r)';
  }
}
var photosSelectionnees = [];

// ═══════════════════════════════════════════════════════════════════
// 3 CASES PHOTO DISTINCTES (Recto, Verso, Live)
// Chaque case ouvre directement la caméra (capture="environment"/"user")
// ═══════════════════════════════════════════════════════════════════
function prendrePhotoCase(caseNum, input) {
  if (!input || !input.files || !input.files.length) return;
  var file = input.files[0];
  if (!file) return;

  // Stocker dans le tableau global photosSelectionnees aux bonnes positions
  // [0] = recto, [1] = verso, [2] = live
  if (!Array.isArray(photosSelectionnees)) photosSelectionnees = [];
  // Étendre le tableau si besoin pour avoir au moins 3 slots
  while (photosSelectionnees.length < 3) photosSelectionnees.push(null);

  photosSelectionnees[caseNum - 1] = file;

  // Reset input pour pouvoir reprendre la même case
  try { input.value = ''; } catch(e){}

  _rafraichirCasePhoto(caseNum);
  _majProgressionPhotos();
}

function _rafraichirCasePhoto(caseNum) {
  var caseEl = document.getElementById('case-photo-' + caseNum);
  var emptyEl = document.getElementById('case-' + caseNum + '-empty');
  var previewEl = document.getElementById('case-' + caseNum + '-preview');
  if (!caseEl || !emptyEl || !previewEl) return;

  var file = photosSelectionnees && photosSelectionnees[caseNum - 1];

  if (!file) {
    // Vide
    caseEl.style.borderColor = '#cbd5e1';
    caseEl.style.borderStyle = 'dashed';
    caseEl.style.background = '#f8fafc';
    emptyEl.style.display = 'flex';
    previewEl.style.display = 'none';
    previewEl.innerHTML = '';
    return;
  }

  // Photo présente
  caseEl.style.borderColor = '#16a34a';
  caseEl.style.borderStyle = 'solid';
  caseEl.style.background = '#f0fdf4';
  emptyEl.style.display = 'none';
  previewEl.style.display = 'block';

  try {
    var url = URL.createObjectURL(file);
    previewEl.innerHTML = '' +
      '<div style="position:relative;width:100%;height:100%">' +
        '<img src="' + url + '" style="width:100%;height:115px;object-fit:cover;border-radius:6px;display:block">' +
        '<button type="button" onclick="supprimerPhotoCase(' + caseNum + ',event)" style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:50%;border:none;background:#dc2626;color:#fff;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,.3);line-height:1;padding:0">✕</button>' +
        '<div style="position:absolute;bottom:4px;left:4px;background:rgba(22,163,74,.95);color:#fff;font-size:9px;font-weight:800;padding:2px 6px;border-radius:8px">✓ Photo ' + caseNum + '</div>' +
      '</div>';
  } catch(e) {
    previewEl.innerHTML = '<div style="width:100%;height:115px;background:#dcfce7;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:36px">📷</div>';
  }
}

function supprimerPhotoCase(caseNum, ev) {
  if (ev) { ev.preventDefault(); ev.stopPropagation(); }
  if (!Array.isArray(photosSelectionnees)) return;
  photosSelectionnees[caseNum - 1] = null;
  _rafraichirCasePhoto(caseNum);
  _majProgressionPhotos();
}

// Met à jour la barre de progression : 0% / 33% / 66% / 100%
function _majProgressionPhotos() {
  var bar = document.getElementById('photos-progress-bar');
  var label = document.getElementById('photos-progress-label');
  if (!bar || !label) return;

  var nb = 0;
  if (Array.isArray(photosSelectionnees)) {
    for (var i = 0; i < 3; i++) {
      if (photosSelectionnees[i]) nb++;
    }
  }

  var pourcent = Math.round((nb / 3) * 100);
  bar.style.width = pourcent + '%';

  // Couleur progressive : orange → vert
  if (nb === 0) {
    bar.style.background = '#e5e7eb';
    label.style.color = '#6b7280';
  } else if (nb < 3) {
    bar.style.background = 'linear-gradient(90deg,#f59e0b,#d97706)';
    label.style.color = '#d97706';
  } else {
    bar.style.background = 'linear-gradient(90deg,#16a34a,#15803d)';
    label.style.color = '#16a34a';
  }

  label.textContent = pourcent + '% (' + nb + '/3)';
}

// Expose globalement
window.prendrePhotoCase = prendrePhotoCase;
window.supprimerPhotoCase = supprimerPhotoCase;

// ═══════════════════════════════════════════════════════════════════
// ANCIENNE FONCTION previewPhotos (conservée pour compatibilité)
// Si quelqu'un utilise encore l'ancien input multi-sélection, ça marche.
// ═══════════════════════════════════════════════════════════════════
function previewPhotos(input) {
  var files = input.files ? Array.from(input.files) : [];
  if (!files.length) return;

  // Cumuler les photos déjà sélectionnées + les nouvelles (max 3 au total)
  var dejaSelect = Array.isArray(photosSelectionnees) ? photosSelectionnees : [];
  var combinees = dejaSelect.concat(files);
  // Dédupliquer par nom+taille pour éviter doublons si on reprend la même photo
  var seen = {};
  var uniques = [];
  combinees.forEach(function(f){
    var key = (f.name || 'photo') + '_' + (f.size || 0);
    if (!seen[key]) { seen[key] = 1; uniques.push(f); }
  });
  photosSelectionnees = uniques.slice(0, 3);

  // Réinitialiser la valeur de l'input pour pouvoir reprendre la même photo si besoin
  try { input.value = ''; } catch(e){}

  rafraichirApercuPhotos();
}

function rafraichirApercuPhotos() {
  var preview = document.getElementById('photos-preview');
  var zone    = document.getElementById('zone-photos');
  var ico     = document.getElementById('photos-ico');
  var txt     = document.getElementById('photos-txt');
  var sub     = document.getElementById('photos-sub');
  var chk     = document.getElementById('photos-chk');
  if (!preview || !zone) return;

  preview.innerHTML = '';

  if (!photosSelectionnees || !photosSelectionnees.length) {
    if (ico) ico.style.display = '';
    if (txt) { txt.style.color = ''; txt.textContent = 'Aucune photo sélectionnée'; }
    if (sub) sub.textContent = 'Utilisez les boutons ci-dessus pour ajouter les 3 photos';
    if (chk) chk.style.display = 'none';
    zone.classList.remove('has');
    return;
  }

  // Afficher prévisualisations avec bouton X pour supprimer individuellement
  photosSelectionnees.forEach(function(f, idx) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;margin:2px';
    try {
      var url = URL.createObjectURL(f);
      var img = document.createElement('img');
      img.src = url;
      img.style.cssText = 'width:80px;height:80px;object-fit:cover;border-radius:6px;border:2px solid #16a34a;display:block';
      img.onerror = function() { this.style.display='none'; };
      wrap.appendChild(img);
    } catch(e) {
      var div = document.createElement('div');
      div.style.cssText = 'width:80px;height:80px;background:#dcfce7;border-radius:6px;border:2px solid #16a34a;display:flex;align-items:center;justify-content:center;font-size:24px';
      div.textContent = '📷';
      wrap.appendChild(div);
    }
    // Bouton X pour supprimer cette photo
    var btnX = document.createElement('button');
    btnX.type = 'button';
    btnX.textContent = '✕';
    btnX.style.cssText = 'position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:none;background:#dc2626;color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 4px rgba(0,0,0,.3);line-height:1;padding:0';
    btnX.onclick = function(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      photosSelectionnees.splice(idx, 1);
      rafraichirApercuPhotos();
    };
    wrap.appendChild(btnX);
    preview.appendChild(wrap);
  });

  if (ico) ico.style.display = 'none';
  if (txt) {
    txt.style.color = photosSelectionnees.length === 3 ? 'var(--g)' : 'var(--am)';
    txt.textContent = photosSelectionnees.length + ' / 3 photo(s) sélectionnée(s)';
  }
  if (sub) {
    sub.textContent = photosSelectionnees.length < 3
      ? 'Il manque encore ' + (3 - photosSelectionnees.length) + ' photo(s)'
      : '✓ Les 3 photos sont prêtes';
  }
  if (chk) chk.style.display = photosSelectionnees.length === 3 ? 'block' : 'none';
  if (photosSelectionnees.length === 3) zone.classList.add('has');
  else zone.classList.remove('has');
}

function compresserImage(file) {
  return new Promise(function(resolve) {
    // Fallback FileReader si canvas non supporté (vieux Android)
    function fallbackReader() {
      var reader = new FileReader();
      reader.onload = function(e) { resolve(e.target.result); };
      reader.onerror = function() { resolve(null); };
      reader.readAsDataURL(file);
    }
    // Vérifier support canvas
    var testCanvas = document.createElement('canvas');
    if (!testCanvas.getContext) { fallbackReader(); return; }

    var url = null;
    try { url = URL.createObjectURL(file); } catch(e) { fallbackReader(); return; }

    var img = new Image();
    img.onload = function() {
      try {
        var canvas = document.createElement('canvas');
        var MAX = 800; // Plus grand pour meilleure qualité CNI
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        if (!w || !h) { URL.revokeObjectURL(url); fallbackReader(); return; }
        if (w > MAX) { h = Math.round(h * MAX / w); w = MAX; }
        if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; }
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext('2d');
        // Fond blanc pour images avec transparence (PNG)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        var quality = 0.5; // Équilibre qualité/taille
        // Essayer jpeg d'abord, fallback webp si supporté
        var dataUrl;
        try { dataUrl = canvas.toDataURL('image/jpeg', quality); }
        catch(e) { dataUrl = canvas.toDataURL(); }
        resolve(dataUrl);
      } catch(e) {
        try { URL.revokeObjectURL(url); } catch(e2){}
        fallbackReader();
      }
    };
    img.onerror = function() {
      try { URL.revokeObjectURL(url); } catch(e){}
      fallbackReader();
    };
    // Correction orientation EXIF pour photos mobile
    img.src = url;
  });
}

function afficherErreur(msg) {
  var err = document.getElementById('err-msg');
  err.textContent = msg;
  err.style.display = 'block';
  err.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ── Soumission locale ── */
async function soumettre() {
  var waAgent = obtenirAgent();
  var num1 = document.getElementById('num-mtn-1').value.trim();
  var num2 = document.getElementById('num-mtn-2').value.trim();
  var num3 = document.getElementById('num-mtn-3').value.trim();
  document.getElementById('err-msg').style.display = 'none';

  if (!waAgent) { afficherErreur("Entrez le numéro WhatsApp de l'agent acquisition."); return; }
  if (waAgent.length !== 9) { afficherErreur("Le numéro WhatsApp doit contenir exactement 9 chiffres."); return; }
  var usernameAgent = (localStorage.getItem(CLE_USERNAME) || (document.getElementById('username-agent') ? document.getElementById('username-agent').value.trim() : '')).trim();
  if (!usernameAgent) { afficherErreur("Entrez votre username."); return; }
  if (usernameAgent.length < 2) { afficherErreur("Le username doit contenir au moins 2 caracteres."); return; }
  localStorage.setItem(CLE_USERNAME, usernameAgent);
  var fonctionAgent = (localStorage.getItem(CLE_FONCTION) || (document.getElementById('fonction-agent') ? document.getElementById('fonction-agent').value : '')).trim();
  if (!fonctionAgent) { afficherErreur("Selectionnez votre fonction."); return; }
  localStorage.setItem(CLE_FONCTION, fonctionAgent);
  var zoneAgent = (localStorage.getItem(CLE_ZONE) || (document.getElementById('zone-agent') ? document.getElementById('zone-agent').value : '')).trim();
  if (!zoneAgent) { afficherErreur("Selectionnez votre zone."); return; }
  localStorage.setItem(CLE_ZONE, zoneAgent);
  if (!num1)    { afficherErreur("Entrez au moins le numéro MTN 1."); return; }
  if (num1.length !== 9) { afficherErreur("Le numéro MTN 1 doit contenir exactement 9 chiffres."); return; }

  // Compter les photos non null (les 3 cases)
  var nbPhotos = 0;
  if (Array.isArray(photosSelectionnees)) {
    for (var ip = 0; ip < photosSelectionnees.length; ip++) {
      if (photosSelectionnees[ip]) nbPhotos++;
    }
  }
  if (nbPhotos < 3) {
    afficherErreur('Prenez les 3 photos (Recto CNI, Verso CNI, Photo live) — ' + nbPhotos + '/3 photo(s) prise(s).');
    return;
  }

  localStorage.setItem(CLE_AGENT, waAgent);
  chargerAgent();

  document.getElementById('formulaire').style.display = 'none';
  document.getElementById('loading').style.display    = 'block';

  try {
    var photos = [];
    // Filtrer les null et compresser dans l'ordre (recto=0, verso=1, live=2)
    var photosOrdonnees = photosSelectionnees.filter(function(p){ return p; });
    for (var i = 0; i < photosOrdonnees.length; i++) {
      photos.push(await compresserImage(photosOrdonnees[i]));
    }

    var now   = new Date();
    var heure = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    var date  = now.toLocaleDateString('fr-FR');
    var numeros = [num1, num2, num3].filter(function(n) { return n !== ''; });
    var id = 'D' + Date.now();
    var liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');

    // ═══ BLOCAGE DOUBLON : verifier qu aucun des numeros n a deja ete soumis le meme jour ═══
    // (sauf si rejete : on autorise resoumission apres rejet)
    var doublons = [];
    for (var ni = 0; ni < numeros.length; ni++) {
      var numTest = numeros[ni];
      for (var li = 0; li < liste.length; li++) {
        var dExist = liste[li];
        if (!dExist || dExist.date !== date) continue;
        if (dExist.statut === 'rejete') continue; // rejete = on peut resoumettre
        var numsExist = dExist.numeros_all || [dExist.numero_mtn];
        if (numsExist.indexOf(numTest) !== -1) {
          var statutLabel = dExist.statut === 'en_attente' ? 'en attente'
                         : dExist.statut === 'en_cours' ? 'en cours de traitement'
                         : dExist.statut === 'accepte' ? 'deja accepte'
                         : dExist.statut;
          doublons.push(numTest + ' (' + statutLabel + ')');
          break;
        }
      }
    }
    if (doublons.length > 0) {
      document.getElementById('loading').style.display = 'none';
      document.getElementById('formulaire').style.display = 'block';
      alert('⛔ DOUBLON DETECTE\n\nLe(s) numero(s) suivant(s) ont deja ete soumis aujourd hui :\n\n  - ' + doublons.join('\n  - ') + '\n\nVous ne pouvez pas resoumettre un numero deja en attente, en cours ou accepte le meme jour.\n\nSeuls les numeros rejetes peuvent etre resoumis.');
      return;
    }


    // UN SEUL dossier avec tous les numéros
    var dossier = {
      id:              id,
      wa_agent:        waAgent,
      username_agent:  usernameAgent,
      fonction_agent:  fonctionAgent,
      zone_agent:      zoneAgent,
      numero_mtn:      numeros[0],          // numéro principal
      numeros_all:     numeros,             // tous les numéros
      heure_reception: heure,
      date:            date,
      created_at:      Math.floor(now.getTime() / 1000),
      statut:          'en_attente',
      ligne:           'Formulaire Web',
      photo_recto:     photos[0] || null,
      photo_verso:     photos[1] || null,
      photo_live:      photos[2] || null
    };
    liste.unshift(dossier);

    // Libérer les photos des dossiers traités pour faire de la place
    liste.forEach(function(d) {
      if (d.statut === 'accepte' || d.statut === 'rejete') {
        d.photo_recto = null; d.photo_verso = null; d.photo_live = null;
      }
    });
    if (liste.length > 50) liste = liste.slice(0, 50);

    try {
      localStorage.setItem(CLE_DOSSIERS, JSON.stringify(liste));
    } catch(e) {
      var listeMin = liste.filter(function(d){ return d.statut==='en_attente'||d.statut==='en_cours'; });
      localStorage.setItem(CLE_DOSSIERS, JSON.stringify(listeMin));
    }

    // 🔥 Firebase — CORRECTION CRITIQUE
    // Si FB_MODE est encore false mais que Firebase SDK est prêt → forcer l'init
    if (!FB_MODE && window.FB_READY) {
      await _fbInit();
    }
    if (!FB_MODE) {
      document.getElementById('loading').style.display = 'none';
      document.getElementById('formulaire').style.display = 'block';
      afficherErreur('⚠ Firebase non connecté. Vérifiez votre connexion internet et réessayez dans quelques secondes.');
      return;
    }
    // On ATTEND la confirmation Firebase avant d'afficher le succès
    try {
      await fbSauverDossier(dossier);
    } catch(e) {
      console.warn('fbSauverDossier erreur (tentative 1):', e);
      try {
        await new Promise(r => setTimeout(r, 1500));
        await fbSauverDossier(dossier);
      } catch(e2) {
        document.getElementById('loading').style.display = 'none';
        document.getElementById('formulaire').style.display = 'block';
        afficherErreur('❌ Erreur d\'envoi vers Firebase. Vérifiez votre connexion et réessayez.');
        return;
      }
    }

    document.getElementById('loading').style.display  = 'none';
    document.getElementById('success').style.display  = 'block';
    document.getElementById('suc-num').textContent    = numeros.join(' — ');
    document.getElementById('suc-info').textContent   = '1 dossier — ' + numeros.length + ' numéro(s) — ' + heure + ' — Agent : ' + waAgent;

    // Surveiller le dossier unique
    ecouterStatut(id, numeros.join(' / '));

  } catch(e) {
    document.getElementById('loading').style.display    = 'none';
    document.getElementById('formulaire').style.display = 'block';
    afficherErreur('Une erreur est survenue : ' + e.message);
  }
}

/* ── Écoute du statut — surveille TOUS les dossiers en attente ── */
function ecouterStatut(dossierId, numMTN) {
  // ✅ FIX : on stocke l'horodatage de soumission pour ne pas réagir à
  // des clôtures antérieures à ce moment (ex. anciens dossiers du même agent).
  dossiersSurveilles[dossierId] = {
    numMTN: numMTN,
    depuis: Math.floor(Date.now() / 1000)
  };
  var n = document.getElementById('notif-statut');
  n.className = 'notif-wait';
  n.style.display = 'block';
  document.getElementById('notif-icon').textContent  = '⏳';
  document.getElementById('notif-title').textContent = 'En attente de traitement...';
  document.getElementById('notif-sub').textContent   = 'Votre dossier est en cours de vérification.';
}

// ✅ NOUVEAU : notification quand le dossier est pris par un agent certificateur
// (statut passé de 'en_attente' à 'en_cours').
function afficherEnCoursTraitement(agentSaisie) {
  var n = document.getElementById('notif-statut');
  if (!n) return;
  // Style intermédiaire bleu — distinct du jaune (en attente) et du vert (certifié)
  n.className = 'notif-wait';
  n.style.display = 'block';
  n.style.background = '#dbeafe';
  n.style.border = '1.5px solid #93c5fd';
  n.style.color = '#1e40af';
  document.getElementById('notif-icon').textContent  = '🔄';
  document.getElementById('notif-title').textContent = 'En cours de traitement';
  document.getElementById('notif-sub').style.whiteSpace = 'normal';
  document.getElementById('notif-sub').textContent = 'Votre dossier est traité par un agent certificateur.';
  // Petit bip discret pour signaler la prise en charge
  try {
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = 660;
    g.gain.setValueAtTime(.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .25);
    o.start(); o.stop(ctx.currentTime + .25);
  } catch(e) {}
}

function afficherResultat(statut, numMTN, raisonRejet) {
  var n = document.getElementById('notif-statut');
  n.style.display = 'block';
  n.style.animation = 'none';
  // Réinitialiser les styles inline posés par afficherEnCoursTraitement
  n.style.background = '';
  n.style.border = '';
  n.style.color = '';
  if (statut === 'accepte') {
    n.className = 'notif-ok';
    document.getElementById('notif-icon').textContent  = '✅';
    document.getElementById('notif-title').textContent = 'Numéro certifié !';
    document.getElementById('notif-sub').textContent   = numMTN + ' a été accepté et certifié.';
  } else {
    n.className = 'notif-rej';
    document.getElementById('notif-icon').textContent  = '❌';
    document.getElementById('notif-title').textContent = 'Dossier rejeté';
    var sousTitre = numMTN + ' a été rejeté.';
    if (raisonRejet) sousTitre += '\n📌 Raison : ' + raisonRejet;
    document.getElementById('notif-sub').style.whiteSpace = 'pre-line';
    document.getElementById('notif-sub').textContent = sousTitre;
  }
  // Son
  try {
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = statut === 'accepte' ? 880 : 440;
    g.gain.setValueAtTime(.3, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .6);
    o.start(); o.stop(ctx.currentTime + .6);
  } catch(e) {}
  // Pré-effacer les champs pour le prochain dossier
  _reinitialiserFormulaire();
}

/* ── Surveillance agent terrain — Firebase temps réel + polling fallback ── */
// Cette fonction est appelée :
//   1. Par le listener Firebase dès qu'un dossier change (temps réel)
//   2. Par le polling toutes les 2s en fallback (mode local ou si Firebase tarde)
//
// ✅ FIX CRITIQUE (bug "certifié sans action") :
// On NE re-peuple PLUS dossiersSurveilles automatiquement à partir de Firebase.
// Avant, le polling parcourait TOUS les dossiers de l'agent et ré-ajoutait à la
// surveillance des dossiers anciens déjà clôturés — ce qui déclenchait la
// notification "Numéro certifié" sur un ancien numéro alors que l'agent venait
// de soumettre un NOUVEAU dossier qui, lui, n'avait pas encore été traité.
//
// Désormais, dossiersSurveilles n'est rempli QUE par ecouterStatut() au moment
// exact où l'agent soumet un dossier — on ne surveille donc que les dossiers de
// la session courante. Et on ne déclenche la notification que si le dossier a
// une heure_cloture et a été clôturé APRÈS le moment de la soumission.
function majSurveillanceAgentTerrain(liste) {
  var waAgent = localStorage.getItem(CLE_AGENT);
  if (!waAgent) return;
  if (!liste) {
    liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  }

  // Vérifier UNIQUEMENT les dossiers déjà placés sous surveillance par ecouterStatut()
  Object.keys(dossiersSurveilles).forEach(function(dossierId) {
    var dossier = liste.find(function(d) { return d.id === dossierId; });
    if (!dossier) return;
    // Vérification stricte : ce dossier doit appartenir à cet agent
    if (dossier.wa_agent !== waAgent) {
      delete dossiersSurveilles[dossierId];
      return;
    }
    var entry = dossiersSurveilles[dossierId];
    // Compatibilité ancienne forme (string) — on l'ignore pour éviter fausses alertes
    if (typeof entry === 'string') {
      delete dossiersSurveilles[dossierId];
      return;
    }
    var numMTN = entry.numMTN;
    var depuis = entry.depuis || 0;
    // Le dossier est-il VRAIMENT clôturé après notre mise sous surveillance ?
    var closedAt = dossier.closed_at || 0;
    // ═══ FIX : Si le dossier est CLÔTURÉ (accepté ou rejeté), afficher le résultat
    //     immédiatement, peu importe quand il a été clôturé.
    //     Cela couvre le cas où l'agent resoumet un numéro déjà traité.
    // FIX : statut suffit, on n'attend plus heure_cloture (parfois pas synchronisé à temps via Firebase)
    var estCloture = (dossier.statut === 'accepte' || dossier.statut === 'rejete');
    if (estCloture) {
      delete dossiersSurveilles[dossierId];
      afficherResultat(dossier.statut, numMTN, dossier.raison_rejet || '');
      return;
    }
    // ✅ NOUVEAU : si le dossier vient d'être pris en charge par un agent MCC
    // (statut 'en_cours') → mettre à jour la notification côté agent acquisition
    // pour qu'il voie "En cours de traitement par un agent certificateur".
    if (dossier.statut === 'en_cours' && !entry.notifEnCours) {
      entry.notifEnCours = true;
      afficherEnCoursTraitement(dossier.agent_saisie || '');
    }
  });
}

// Polling fallback toutes les 2s (utile en mode local ou si Firebase tarde)
setInterval(function() {
  majSurveillanceAgentTerrain(null);
  // ✅ Rafraîchir le dashboard si l'utilisateur l'a ouvert
  try {
    var vDash = document.getElementById('vue-dashboard');
    if (vDash && vDash.style.display !== 'none' && typeof chargerDashboard === 'function') {
      chargerDashboard();
    }
  } catch(e) {}
}, 2000);

function _reinitialiserFormulaire() {
  document.getElementById('num-mtn-1').value = '';
  document.getElementById('num-mtn-2').value = '';
  document.getElementById('num-mtn-3').value = '';
  document.getElementById('num-mtn-1').style.borderColor = 'var(--bd)';
  document.getElementById('num-mtn-2').style.borderColor = 'var(--bd)';
  document.getElementById('num-mtn-3').style.borderColor = 'var(--bd)';
  photosSelectionnees = [];
  var ibp = document.getElementById('inp-photos'); if (ibp) ibp.value = '';
  var ibf = document.getElementById('inp-photos-back'); if (ibf) ibf.value = '';
  var ifr = document.getElementById('inp-photos-front'); if (ifr) ifr.value = '';
  // Reset des 3 nouvelles cases
  for (var ic = 1; ic <= 3; ic++) {
    var inp = document.getElementById('inp-photo-' + ic);
    if (inp) inp.value = '';
    if (typeof _rafraichirCasePhoto === 'function') _rafraichirCasePhoto(ic);
  }
  if (typeof _majProgressionPhotos === 'function') _majProgressionPhotos();
  if (typeof rafraichirApercuPhotos === 'function') {
    rafraichirApercuPhotos();
  } else {
    var pPreview = document.getElementById('photos-preview');
    if (pPreview) pPreview.innerHTML = '';
    var pZone = document.getElementById('zone-photos');
    if (pZone) pZone.classList.remove('has');
  }
  document.getElementById('err-msg').style.display = 'none';
}

function nouveau() {
  document.getElementById('notif-statut').style.display = 'none';
  document.getElementById('success').style.display      = 'none';
  document.getElementById('formulaire').style.display   = 'block';
  chargerAgent();
  _reinitialiserFormulaire();
  window.scrollTo(0, 0);
}

/* ── RELANCE DEPUIS DASHBOARD ACQUISITION ── */
function ouvrirRelanceAcq(dossierId) {
  var liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  var d = liste.find(function(x){ return x.id === dossierId; });
  if (!d) return;
  var nums = (d.numeros_all && d.numeros_all.length > 0) ? d.numeros_all.join(' / ') : d.numero_mtn;
  var statutLabel = d.statut === 'accepte' ? 'Certifié ✅' : 'Rejeté ❌';
  document.getElementById('relance-sous-titre').textContent = 'Dossier ' + statutLabel + ' — N° ' + nums;
  document.getElementById('relance-contexte').innerHTML =
    '<strong>' + nums + '</strong> &nbsp;|&nbsp; 🕐 ' + (d.heure_reception || '—') +
    (d.raison_rejet ? ' &nbsp;|&nbsp; 📌 ' + d.raison_rejet : '');
  var textarea = document.getElementById('relance-textarea');
  textarea.value = d.statut === 'rejete'
    ? 'Bonjour, votre dossier N° ' + nums + ' a été rejeté' + (d.raison_rejet ? ' pour la raison suivante : ' + d.raison_rejet : '') + '. Merci de nous contacter pour plus d\'informations.'
    : 'Bonjour, votre dossier N° ' + nums + ' a bien été certifié. Merci pour votre collaboration.';
  // Stocker l'id pour envoyerRelance (variable globale MC côté agent)
  if (typeof _relanceDossierId !== 'undefined') {
    _relanceDossierId = dossierId;
    if (typeof setRelanceType === 'function') setRelanceType('normal');
  }
  document.getElementById('modal-relance').style.display = 'flex';
  setTimeout(function(){ textarea.focus(); }, 80);
}

/* ── DASHBOARD ── */
var calAnnee = new Date().getFullYear();
var calMois  = new Date().getMonth();
var dateSelectionnee = null; // null = aujourd'hui

var successVisible = false;

function switchTab(tab) {
  document.getElementById('tab-form').classList.toggle('active', tab === 'form');
  document.getElementById('tab-dashboard').classList.toggle('active', tab === 'dashboard');
  document.getElementById('vue-dashboard').style.display  = tab === 'dashboard' ? 'block' : 'none';
  document.getElementById('vue-soumettre').style.display  = tab === 'form' ? 'block' : 'none';
  if (tab === 'dashboard') chargerDashboard();
}
// Initialiser — s'assurer que vue-soumettre est visible et dashboard caché au départ
document.getElementById('vue-soumettre').style.display = 'block';
document.getElementById('vue-dashboard').style.display = 'none';

// Mise à jour instantanée dès que le localStorage change (depuis l'index)
window.addEventListener('storage', function(e) {
  if (e.key === CLE_DOSSIERS) {
    // Rafraîchir stats si dashboard visible
    if (document.getElementById('vue-dashboard').style.display !== 'none') {
      chargerDashboard();
    }
  }
});

function toggleCalendrier() {
  var cal = document.getElementById('cal-popup');
  var visible = cal.style.display !== 'none';
  if (visible) {
    fermerCalendrier();
  } else {
    // Créer fond transparent pour fermer en cliquant ailleurs
    var bd = document.getElementById('cal-backdrop');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'cal-backdrop';
      bd.style.cssText = 'position:fixed;inset:0;z-index:998;background:rgba(0,0,0,.3)';
      bd.onclick = function() { fermerCalendrier(); };
      document.body.appendChild(bd);
    }
    bd.style.display = 'block';
    cal.style.display = 'block';
    var waAgent = obtenirAgent();
    var liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
    var mesDossiers = waAgent ? liste.filter(function(d){ return d.wa_agent === waAgent; }) : liste;
    afficherCalendrier(mesDossiers);
  }
}

function fermerCalendrier() {
  document.getElementById('cal-popup').style.display = 'none';
  var bd = document.getElementById('cal-backdrop');
  if (bd) bd.style.display = 'none';
}

function getMesDossiers() {
  var waAgent = obtenirAgent();
  // ✅ FIX : utiliser en priorité le cache Firebase (toujours à jour) au lieu de localStorage
  // (qui peut contenir des données obsolètes si l'écriture a échoué pour cause de quota dépassé,
  // souvent à cause des photos base64 dans les dossiers).
  var liste = (window._cacheDossiersFB && window._cacheDossiersFB.length)
    ? window._cacheDossiersFB
    : JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  return waAgent ? liste.filter(function(d){ return d.wa_agent === waAgent; }) : liste;
}

function getDateStr(d) {
  return d.date || new Date(d.created_at * 1000).toLocaleDateString('fr-FR');
}

function chargerDashboard() {
  var mesDossiers = getMesDossiers();
  var today = new Date().toLocaleDateString('fr-FR');

  // ═══ MODE PÉRIODE (si periodeSelectionnee est définie) ═══
  if (window.periodeSelectionnee && window.periodeSelectionnee.debut && window.periodeSelectionnee.fin) {
    var debut = window.periodeSelectionnee.debut;
    var fin = window.periodeSelectionnee.fin;

    // Filtrer les dossiers sur la période
    var dossiersDeLaPeriode = mesDossiers.filter(function(d) {
      var dateStr = getDateStr(d);
      var dateD = _parseDateFr(dateStr);
      var dateDebut = _parseDateFr(debut);
      var dateFin = _parseDateFr(fin);
      if (!dateD || !dateDebut || !dateFin) return false;
      return dateD >= dateDebut && dateD <= dateFin;
    });

    document.getElementById('stat-envoye').textContent   = dossiersDeLaPeriode.length;
    document.getElementById('stat-certifie').textContent = dossiersDeLaPeriode.filter(function(d){ return d.statut === 'accepte'; }).length;
    document.getElementById('stat-rejete').textContent   = dossiersDeLaPeriode.filter(function(d){ return d.statut === 'rejete'; }).length;

    document.getElementById('stats-date-label').textContent = 'Période : du ' + debut + ' au ' + fin;
    document.getElementById('hist-date-label').textContent = 'du ' + debut + ' au ' + fin;
    afficherDossiersJour(dossiersDeLaPeriode, 'periode');
    return;
  }

  // ═══ MODE JOUR (par défaut) ═══
  var dateRef = dateSelectionnee || today;

  var dossiersDuJour = mesDossiers.filter(function(d) {
    return getDateStr(d) === dateRef;
  });

  document.getElementById('stat-envoye').textContent   = dossiersDuJour.length;
  document.getElementById('stat-certifie').textContent = dossiersDuJour.filter(function(d){ return d.statut === 'accepte'; }).length;
  document.getElementById('stat-rejete').textContent   = dossiersDuJour.filter(function(d){ return d.statut === 'rejete'; }).length;

  var label = dateRef === today ? "Aujourd'hui — " + today : dateRef;
  document.getElementById('stats-date-label').textContent = label;

  afficherDossiersJour(dossiersDuJour, dateRef);
}

// ═══════════════════════════════════════════════════════════════════
// SÉLECTION DE PÉRIODE (du X au Y) — tableau de bord agent
// ═══════════════════════════════════════════════════════════════════

// Convertit une date "JJ/MM/AAAA" en objet Date pour comparaison
function _parseDateFr(s) {
  if (!s) return null;
  // Format JJ/MM/AAAA
  var m1 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m1) return new Date(parseInt(m1[3]), parseInt(m1[2]) - 1, parseInt(m1[1]));
  // Format ISO AAAA-MM-JJ (input type=date)
  var m2 = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m2) return new Date(parseInt(m2[1]), parseInt(m2[2]) - 1, parseInt(m2[3]));
  return null;
}

// Convertit "AAAA-MM-JJ" (input date) en "JJ/MM/AAAA"
function _isoVersFr(iso) {
  var m = iso.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return iso;
  return String(parseInt(m[3])).padStart(2, '0') + '/' + String(parseInt(m[2])).padStart(2, '0') + '/' + m[1];
}

// Convertit "JJ/MM/AAAA" en "AAAA-MM-JJ" (pour input date)
function _frVersIso(fr) {
  var m = fr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  return m[3] + '-' + String(parseInt(m[2])).padStart(2, '0') + '-' + String(parseInt(m[1])).padStart(2, '0');
}

function togglePeriodePopup() {
  var popup = document.getElementById('periode-popup');
  if (!popup) return;
  if (popup.style.display === 'block') {
    fermerPeriodePopup();
    return;
  }
  // Pré-remplir les dates avec la période actuelle si elle existe, sinon aujourd'hui
  var iDebut = document.getElementById('periode-debut');
  var iFin = document.getElementById('periode-fin');
  if (window.periodeSelectionnee && window.periodeSelectionnee.debut) {
    if (iDebut) iDebut.value = _frVersIso(window.periodeSelectionnee.debut);
    if (iFin) iFin.value = _frVersIso(window.periodeSelectionnee.fin);
  } else {
    var today = new Date().toLocaleDateString('fr-FR');
    if (iDebut && !iDebut.value) iDebut.value = _frVersIso(today);
    if (iFin && !iFin.value) iFin.value = _frVersIso(today);
  }
  // Backdrop transparent pour fermer en cliquant ailleurs
  var bd = document.getElementById('periode-backdrop');
  if (!bd) {
    bd = document.createElement('div');
    bd.id = 'periode-backdrop';
    bd.style.cssText = 'position:fixed;inset:0;z-index:998;background:rgba(0,0,0,.3)';
    bd.onclick = function() { fermerPeriodePopup(); };
    document.body.appendChild(bd);
  }
  bd.style.display = 'block';
  popup.style.display = 'block';
}

function fermerPeriodePopup() {
  var popup = document.getElementById('periode-popup');
  if (popup) popup.style.display = 'none';
  var bd = document.getElementById('periode-backdrop');
  if (bd) bd.style.display = 'none';
}

function appliquerPeriode() {
  var iDebut = document.getElementById('periode-debut');
  var iFin = document.getElementById('periode-fin');
  if (!iDebut || !iDebut.value || !iFin || !iFin.value) {
    if (typeof toast === 'function') toast('Choisissez une date de début et de fin', 'er');
    return;
  }
  var debutFr = _isoVersFr(iDebut.value);
  var finFr = _isoVersFr(iFin.value);

  // Vérifier que début <= fin
  var dDebut = _parseDateFr(debutFr);
  var dFin = _parseDateFr(finFr);
  if (dDebut > dFin) {
    if (typeof toast === 'function') toast('La date de début doit être avant la date de fin', 'er');
    return;
  }

  window.periodeSelectionnee = { debut: debutFr, fin: finFr };
  // Effacer la date unique si elle était sélectionnée
  if (typeof dateSelectionnee !== 'undefined') dateSelectionnee = null;

  fermerPeriodePopup();
  chargerDashboard();
  if (typeof toast === 'function') toast('Période appliquée : du ' + debutFr + ' au ' + finFr, 'ok');
}

function effacerPeriode() {
  window.periodeSelectionnee = null;
  fermerPeriodePopup();
  chargerDashboard();
  if (typeof toast === 'function') toast('Période effacée — retour à aujourd\'hui', 'ok');
}

// Expose globalement
window.togglePeriodePopup = togglePeriodePopup;
window.fermerPeriodePopup = fermerPeriodePopup;
window.appliquerPeriode = appliquerPeriode;
window.effacerPeriode = effacerPeriode;

function afficherDossiersJour(dossiers, dateRef) {
  var today = new Date().toLocaleDateString('fr-FR');
  var label = (dateRef === today || !dateRef) ? "Aujourd'hui" : dateRef;
  document.getElementById('hist-date-label').textContent = label;
  var liste = document.getElementById('hist-liste');
  var countEl = document.getElementById('hist-count');

  if (!dossiers || dossiers.length === 0) {
    liste.innerHTML = '<div class="hist-empty">Aucun dossier pour cette date</div>';
    countEl.textContent = '';
    return;
  }

  // Trier du plus récent au plus ancien
  var tries = dossiers.slice().sort(function(a, b) {
    return (b.created_at || 0) - (a.created_at || 0);
  });

  countEl.textContent = tries.length + ' dossier(s)';

  var html = tries.map(function(d) {
    var nums = (d.numeros_all && d.numeros_all.length > 0) ? d.numeros_all : [d.numero_mtn];
    var numStr = nums.filter(Boolean).join(' — ');
    var statut = d.statut;
    // Affichage selon le statut. Le statut 'en_cours' = pris en charge par un agent
    // certificateur, mais pas encore validé. Les statuts 'accepte'/'rejete' = décision finale.
    var estCertifie = statut === 'accepte';
    var estRejete   = statut === 'rejete';
    var estEnCours  = statut === 'en_cours';
    var cls = estCertifie ? 'certifie' : (estRejete ? 'rejete' : 'attente');
    var badge = estCertifie
      ? '<span class="hi-badge-ok">✅ Certifié</span>'
      : (estRejete
        ? '<span class="hi-badge-rej">❌ Rejeté</span>'
        : (estEnCours
          ? '<span class="hi-badge-att" style="background:#dbeafe;color:#1e40af;border:1px solid #93c5fd">🔄 En cours de traitement</span>'
          : '<span class="hi-badge-att">⏳ En attente</span>'));
    var heure = d.heure_reception || '';
    var raison = (statut === 'rejete' && d.raison_rejet) ? d.raison_rejet : '';

    // ═══ Calcul du waiting time et processing time ═══
    var waitingHtml = '';
    var processingHtml = '';
    try {
      // Waiting time : de created_at (timestamp UNIX) à heure_prise (HH:MM)
      if (d.created_at && d.heure_prise) {
        var dCreated = new Date(d.created_at * 1000);
        var minCreated = dCreated.getHours() * 60 + dCreated.getMinutes();
        var partsPrise = d.heure_prise.split(':');
        var minPrise = parseInt(partsPrise[0], 10) * 60 + parseInt(partsPrise[1], 10);
        var wait = minPrise - minCreated;
        if (wait >= 0 && wait < 1440) {
          var waitStr = wait < 60 ? wait + ' min' : Math.floor(wait/60) + 'h ' + (wait%60) + 'min';
          // Coloration : <2min OK, <5min normal, >5min orange, >10min rouge
          var waitColor = wait < 2 ? '#16a34a' : (wait < 5 ? '#6b7280' : (wait < 10 ? '#f59e0b' : '#dc2626'));
          waitingHtml = '<div class="hist-list-sub" style="color:' + waitColor + ';font-weight:600">⏱ Attente file : ' + waitStr + '</div>';
        }
      }
      // Processing time : de heure_reception (HH:MM) à heure_cloture (HH:MM)
      if (d.heure_reception && d.heure_cloture && (estCertifie || estRejete)) {
        var partsR = d.heure_reception.split(':');
        var partsC = d.heure_cloture.split(':');
        var minR = parseInt(partsR[0], 10) * 60 + parseInt(partsR[1], 10);
        var minC = parseInt(partsC[0], 10) * 60 + parseInt(partsC[1], 10);
        var proc = Math.abs(minC - minR);
        if (proc >= 0 && proc < 1440) {
          var procStr = proc < 60 ? proc + ' min' : Math.floor(proc/60) + 'h ' + (proc%60) + 'min';
          processingHtml = '<div class="hist-list-sub" style="color:#1e40af;font-weight:600">⚙ Traitement : ' + procStr + '</div>';
        }
      }
    } catch(e) {}

    return '<div class="hist-list-item ' + cls + '">'
      + '<div style="flex:1">'
      + '<div class="hist-list-num">' + (numStr || '—') + '</div>'
      + (heure ? '<div class="hist-list-sub">⏱ Reçu : ' + heure + '</div>' : '')
      + waitingHtml
      + processingHtml
      + (raison ? '<div class="hist-list-sub" style="color:#dc2626;margin-top:2px">📌 ' + raison + '</div>' : '')
      + '</div>'
      + badge
      + '</div>';
  }).join('');

  liste.innerHTML = html;
}

function afficherCalendrier(mesDossiers) {
  var moisNoms = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  document.getElementById('cal-title').textContent = moisNoms[calMois] + ' ' + calAnnee;

  var parDate = {};
  mesDossiers.forEach(function(d) {
    var date = getDateStr(d);
    if (!parDate[date]) parDate[date] = [];
    parDate[date].push(d);
  });

  var today = new Date();
  var premierJour = new Date(calAnnee, calMois, 1).getDay();
  premierJour = premierJour === 0 ? 6 : premierJour - 1;
  var nbJours = new Date(calAnnee, calMois + 1, 0).getDate();

  var html = '';
  for (var i = 0; i < premierJour; i++) html += '<div class="cal-day empty"></div>';

  for (var j = 1; j <= nbJours; j++) {
    var dk1 = j + '/' + (calMois + 1) + '/' + calAnnee;
    var dk2 = (j < 10 ? '0' : '') + j + '/' + (calMois + 1 < 10 ? '0' : '') + (calMois + 1) + '/' + calAnnee;
    var hasDossiers = (parDate[dk1] || parDate[dk2] || []).length > 0;
    var isToday = today.getDate() === j && today.getMonth() === calMois && today.getFullYear() === calAnnee;
    var isSel = dateSelectionnee === dk1 || dateSelectionnee === dk2;
    var cls = 'cal-day' + (isToday ? ' today' : '') + (hasDossiers ? ' has-data' : '') + (isSel ? ' selected' : '');
    html += '<div class="' + cls + '" onclick="selectionnerJour(' + j + ',' + calMois + ',' + calAnnee + ')">' + j + '</div>';
  }
  document.getElementById('cal-days').innerHTML = html;
}

function calNavMois(dir) {
  calMois += dir;
  if (calMois < 0) { calMois = 11; calAnnee--; }
  if (calMois > 11) { calMois = 0; calAnnee++; }
  afficherCalendrier(getMesDossiers());
}

function selectionnerJour(jour, mois, annee) {
  // Format identique à toLocaleDateString('fr-FR') : JJ/MM/AAAA avec zéros
  var jj = (jour < 10 ? '0' : '') + jour;
  var mm = (mois + 1 < 10 ? '0' : '') + (mois + 1);
  dateSelectionnee = jj + '/' + mm + '/' + annee;

  // Effacer la période si elle était active (mode jour prend le dessus)
  window.periodeSelectionnee = null;

  // Fermer le calendrier
  fermerCalendrier();

  // Mettre à jour les stats et la liste
  chargerDashboard();
}

function afficherJour(jour, mois, annee) {
  selectionnerJour(jour, mois, annee);
}



function afficherCalendrier(mesDossiers) {
  var moisNoms = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  document.getElementById('cal-title').textContent = moisNoms[calMois] + ' ' + calAnnee;

  // Grouper dossiers par date
  var parDate = {};
  mesDossiers.forEach(function(d) {
    var date = d.date || new Date(d.created_at * 1000).toLocaleDateString('fr-FR');
    if (!parDate[date]) parDate[date] = [];
    parDate[date].push(d);
  });

  var today = new Date();
  var premierJour = new Date(calAnnee, calMois, 1).getDay(); // 0=dim
  premierJour = premierJour === 0 ? 6 : premierJour - 1; // lundi=0
  var nbJours = new Date(calAnnee, calMois + 1, 0).getDate();

  var html = '';
  // Cases vides avant
  for (var i = 0; i < premierJour; i++) {
    html += '<div class="cal-day empty"></div>';
  }
  // Jours du mois
  for (var j = 1; j <= nbJours; j++) {
    var dateStr = j + '/' + (calMois + 1 < 10 ? '0' : '') + (calMois + 1) + '/' + calAnnee;
    // Format fr-FR : JJ/MM/AAAA
    var dateKey = j + '/' + (calMois + 1) + '/' + calAnnee;
    // Chercher avec les deux formats
    var dossiersJour = parDate[dateKey] || parDate[dateStr] || [];
    var isToday = today.getDate() === j && today.getMonth() === calMois && today.getFullYear() === calAnnee;
    var cls = 'cal-day';
    if (isToday) cls += ' today';
    if (dossiersJour.length > 0) cls += ' has-data';
    html += '<div class="' + cls + '" onclick="afficherJour(' + j + ',' + calMois + ',' + calAnnee + ')">' + j + '</div>';
  }
  document.getElementById('cal-days').innerHTML = html;
}

function calNavMois(dir) {
  calMois += dir;
  if (calMois < 0) { calMois = 11; calAnnee--; }
  if (calMois > 11) { calMois = 0; calAnnee++; }
  afficherCalendrier(getMesDossiers());
}


/* Init formulaire */
(function(){
  var vs=document.getElementById('vue-soumettre');
  var vd=document.getElementById('vue-dashboard');
  if(vs)vs.style.display='block';
  if(vd)vd.style.display='none';
})();



