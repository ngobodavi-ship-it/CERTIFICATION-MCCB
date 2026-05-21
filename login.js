/* ══ LOGIN ═══════════════════════════════════════════════════ */
function setLoginTab(tab, el) {
  loginTab = tab;
  document.querySelectorAll('.ltab').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('field-nom').style.display = (tab === 'agent' || tab === 'admin' || tab === 'superviseur') ? 'block' : 'none';
  document.getElementById('code-label').textContent = tab === 'agent' ? "Code d'accès agent" : tab === 'superviseur' ? "Code d'accès superviseur" : "Code administrateur réseau";
  document.getElementById('login-hint').innerHTML = 'Saisissez votre identifiant (matricule) et votre mot de passe';
  document.getElementById('login-error').style.display = 'none';
}

async function seConnecter() {
  const code = document.getElementById('inp-code').value;
  const nom  = document.getElementById('inp-nom').value.trim();
  const err  = document.getElementById('login-error');
  let compte = null;

  if (!nom)  { err.textContent = 'Entrez votre identifiant.'; err.style.display = 'block'; return; }
  if (!code) { err.textContent = 'Entrez votre mot de passe.'; err.style.display = 'block'; return; }

  // ═══ 🛡 ANTI-BRUTEFORCE : vérifier si le compte n'est pas bloqué ═══
  if (typeof secVerifierBlocage === 'function') {
    var blocage = secVerifierBlocage(nom);
    if (blocage.bloque) {
      err.textContent = blocage.message;
      err.style.display = 'block';
      return;
    }
  }

  // ═══ DETECTION AUTO : chercher le compte par matricule + mot de passe ═══
  const comptes = getComptes ? getComptes() : [];
  const nomUpper = (nom || '').toUpperCase().trim();
  compte = comptes.find(cc => {
    if (!cc.actif || cc.code !== code) return false;
    var matU = (cc.matricule || '').toUpperCase().trim();
    var nomU = (cc.nom || '').toUpperCase().trim();
    var prnU = (cc.prenom || '').toUpperCase().trim();
    return matU === nomUpper || nomU === nomUpper || prnU === nomUpper;
  });

  if (!compte) {
    // ═══ 🛡 Enregistrer l'échec ═══
    var msgErr = 'Identifiant ou mot de passe incorrect.';
    if (typeof secEnregistrerEchec === 'function') {
      var res = secEnregistrerEchec(nom);
      if (res && res.bloque) {
        msgErr = '🛡 Trop de tentatives. Compte bloqué 5 minutes pour protection.';
      } else if (res && res.restantes <= 3 && res.restantes > 0) {
        msgErr = 'Identifiant ou mot de passe incorrect. (' + res.restantes + ' tentative(s) restante(s))';
      }
    }
    err.textContent = msgErr;
    err.style.display = 'block';
    return;
  }

  // Verifier si bloque (agents seulement)
  if (compte.role === 'agent') {
    const bloques = JSON.parse(localStorage.getItem(CLE_BLOQUES || 'mcc_bloques') || '[]');
    if (bloques.includes(nom)) {
      err.textContent = 'Ce compte est bloque. Contactez l administrateur.';
      err.style.display = 'block';
      return;
    }
  }

  // ═══ 🛡 SUCCÈS : reset compteur anti-bruteforce ═══
  if (typeof secEnregistrerSucces === 'function') {
    secEnregistrerSucces(nom);
  }

  // ═══ DETECTION AUTO DU ROLE depuis le compte ═══
  roleActif = compte.role;
  loginTab  = compte.role; // synchroniser pour le reste du code
  agentNom  = compte.role === 'agent' ? nom : compte.role === 'superviseur' ? (compte.prenom || compte.nom_famille || 'Superviseur') : (compte.prenom || compte.nom_famille || 'Administrateur');

  // ═══ 📋 Démarrer la session pour l'historique ═══
  if (typeof secDemarrerSession === 'function') {
    secDemarrerSession(agentNom, roleActif);
  }

  // ═══ Démarrer la session unique sur Firebase (heartbeat + watcher) ═══
  try { demarrerSessionUnique(agentNom); } catch(e){ console.warn('[session unique] démarrage échoué:', e); }

  // Log de connexion
  ajouterLog(agentNom + ' connecté (' + loginTab + ')');

  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  // ═══ Toujours cacher l'interface KYC BO admin par défaut (sera ré-activée si admin) ═══
  var _crcdResetEl2 = document.getElementById('crcd-app');
  if (_crcdResetEl2) _crcdResetEl2.style.display = 'none';
  // ═══ RESET GLOBAL : cacher TOUS les onglets (chaque rôle réactivera les siens) ═══
  ['tab-agent','tab-sup','tab-hist','tab-gsm','tab-gsm-sup','tab-admin',
   'tab-perf','tab-flux','tab-reporting','tab-ecoute','tab-captures','tab-notes','tab-planning',
   'tab-acq-dashboard','tab-imp-notes','tab-imp-planning'].forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  // ═══ RESET du badge-role (classes sup/admin héritées d'une session précédente) ═══
  var _badgeReset = document.getElementById('badge-role');
  if (_badgeReset) {
    _badgeReset.className = 'badge-role';
    _badgeReset.style.background = '';
    _badgeReset.style.color = '';
  }

  if (roleActif === 'admin') {
    // ═══ PRIORITÉ : afficher immédiatement l'interface CAPTURE CRCD ═══
    try {
      console.log('[CRCD] Activation interface CAPTURE CRCD pour admin');
      var crcdEl = document.getElementById('crcd-app');
      var appEl  = document.getElementById('app');
      if (crcdEl) {
        if (appEl) appEl.style.display = 'none';
        crcdEl.style.display = 'flex';
        console.log('[CRCD] ✅ Interface affichée');
      } else {
        console.error('[CRCD] ❌ #crcd-app introuvable dans le DOM !');
      }
    } catch(e) { console.error('[CRCD] Erreur init:', e); }

    // Configurer les anciens onglets (cachés, mais gardés pour compatibilité)
    try {
      var badge = document.getElementById('badge-role');
      if (badge) {
        badge.textContent = 'Admin Réseau';
        badge.className = 'badge-role';
        badge.style.background = 'rgba(255,195,0,.25)';
        badge.style.color = '#FFC300';
      }
      ['tab-admin','tab-agent','tab-sup','tab-hist','tab-gsm-sup'].forEach(function(id){
        var el = document.getElementById(id); if (el) el.style.display = 'block';
      });
      var tg = document.getElementById('tab-gsm'); if (tg) tg.style.display = 'none';
      var bm = document.getElementById('btn-msg'); if (bm) bm.style.display = 'block';
      var bv = document.getElementById('btn-vider'); if (bv) bv.style.display = 'block';
    } catch(e) { console.warn('[CRCD] Warn anciens onglets:', e); }

    sauverSession();
    demarrerSuiviInactivite();

    // Appeler crcdAfficher() pour charger les données (stats, etc.)
    if (typeof crcdAfficher === 'function') {
      try { crcdAfficher(); } catch(e) { console.error('[CRCD] Erreur crcdAfficher:', e); }
    }
  } else if (roleActif === 'superviseur') {
    document.getElementById('badge-role').textContent = 'Superviseur';
    document.getElementById('badge-role').classList.add('sup');
    document.getElementById('tab-gsm').style.display = 'none';
    document.getElementById('btn-msg').style.display = 'block';
    document.getElementById('stats-bar').style.display = 'flex';
    var cSup = (getComptes ? getComptes() : []).find(function(x){ return x.role==='superviseur'&&x.actif&&x.nom===agentNom; });
    appliquerModulesSup(cSup);
    sauverSession();
    demarrerSuiviInactivite();
    afficherVue('agent');
  } else {
    document.getElementById('badge-role').textContent = agentNom;
    document.getElementById('tab-flux').style.display = 'none';
    document.getElementById('tab-agent').style.display = 'block';
    document.getElementById('tab-perf').style.display = 'block';
    document.getElementById('tab-sup').style.display = 'none';
    document.getElementById('tab-hist').style.display = 'none';
    document.getElementById('tab-gsm').style.display = 'block';
    document.getElementById('tab-gsm-sup').style.display = 'none';
    document.getElementById('tab-reporting').style.display = 'none'; // Caché pour agents
    document.getElementById('btn-msg').style.display = 'none';
    document.getElementById('stats-bar').style.display = 'flex';
    document.getElementById('btn-pause').style.display = 'flex';
    afficherVue('agent');
    // Agents : écouter les messages du superviseur
    ecouterMessages();
    // Enregistrer présence
    enregistrerPresence('online');
    demarrerHeartbeat();
  }

  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  // Initialiser le filtre date à aujourd'hui
  dateFiltre = _dateLocale();
  dateFiltreGSM = dateFiltre;
  const inp = document.getElementById('date-filtre-inp');
  if (inp) inp.value = dateFiltre;
  const gsmA = document.getElementById('gsm-date-filtre');
  if (gsmA) gsmA.value = dateFiltreGSM;
  const gsmSD = document.getElementById('gsm-sup-date-debut');
  const gsmSF = document.getElementById('gsm-sup-date-fin');
  if (gsmSD) gsmSD.value = dateFiltreGSM;
  if (gsmSF) gsmSF.value = dateFiltreGSM;
  dateFiltreGSMDebut = dateFiltreGSM; dateFiltreGSMFin = dateFiltreGSM;
  // 🔒 IMPORTANT : réinitialiser dossiers{} pour forcer un rendu complet
  // avec le bon roleActif / agentNom (évite que les cartes "en cours"
  // d'autres agents — chargées par Firebase avant login — restent affichées)
  dossiers = {};
  chargerDossiers();
  setInterval(chargerDossiers, 2000);
}

