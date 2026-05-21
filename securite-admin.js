/* ═══════════════════════════════════════════════════════════════════
   MODULE : SÉCURITÉ — NIVEAU 1
   ═══════════════════════════════════════════════════════════════════
   4 fonctionnalités critiques de production :
   1. Anti-bruteforce : blocage après 7 échecs sur 5 min
   2. Timeout de session : déconnexion auto après 1h inactif (configurable)
   3. Force déconnexion : admin peut éjecter un utilisateur
   4. Historique des sessions : audit complet qui/quand/durée
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  // ═══════════════════════════════════════════════════════════════
  // CONFIGURATION (modifiable via paramètres admin)
  // ═══════════════════════════════════════════════════════════════
  const CLE_TENTATIVES        = 'mcc_login_tentatives';
  const CLE_SESSIONS          = 'mcc_sessions_historique';
  const CLE_FORCE_LOGOUT      = 'mcc_force_logout';
  const CLE_DERNIERE_ACTIVITE = 'mcc_derniere_activite';
  const CLE_SESSION_ACTIVE_ID = 'mcc_session_id';
  const CLE_TIMEOUT_MINUTES   = 'mcc_timeout_inactivite_min';

  const MAX_TENTATIVES        = 7;                    // Nb max d'échecs avant blocage
  const DUREE_BLOCAGE_MS      = 5 * 60 * 1000;        // Blocage 5 min
  const FENETRE_TENTATIVES_MS = 5 * 60 * 1000;        // Tentatives comptées sur 5 min
  const TIMEOUT_DEFAUT_MIN    = 60;                   // 1h par défaut

  // ═══════════════════════════════════════════════════════════════
  // 1) ANTI-BRUTEFORCE
  // ═══════════════════════════════════════════════════════════════
  function _lireTentatives() {
    try {
      var t = JSON.parse(localStorage.getItem(CLE_TENTATIVES) || '{}');
      return (t && typeof t === 'object') ? t : {};
    } catch(e) { return {}; }
  }
  function _ecrireTentatives(t) {
    localStorage.setItem(CLE_TENTATIVES, JSON.stringify(t));
  }

  // Vérifier si le compte est bloqué (à appeler AVANT login)
  function secVerifierBlocage(matricule) {
    if (!matricule) return { bloque: false };
    var matU = String(matricule).toUpperCase().trim();
    var tent = _lireTentatives();
    var e = tent[matU];
    if (!e) return { bloque: false };

    if (e.blockedUntil && Date.now() < e.blockedUntil) {
      var min = Math.ceil((e.blockedUntil - Date.now()) / 60000);
      return {
        bloque: true,
        minutes: min,
        message: '🛡 Compte temporairement bloqué (trop de tentatives). Réessayez dans ' + min + ' min.'
      };
    }
    // Reset si fenêtre expirée
    if (e.lastFail && (Date.now() - e.lastFail) > FENETRE_TENTATIVES_MS) {
      delete tent[matU];
      _ecrireTentatives(tent);
    }
    return { bloque: false };
  }

  // Enregistrer un échec
  function secEnregistrerEchec(matricule) {
    if (!matricule) return null;
    var matU = String(matricule).toUpperCase().trim();
    var tent = _lireTentatives();
    var e = tent[matU] || { count: 0, lastFail: 0, blockedUntil: 0 };

    if (e.lastFail && (Date.now() - e.lastFail) > FENETRE_TENTATIVES_MS) {
      e.count = 0;
    }
    e.count++;
    e.lastFail = Date.now();

    if (e.count >= MAX_TENTATIVES) {
      e.blockedUntil = Date.now() + DUREE_BLOCAGE_MS;
      if (typeof ajouterLog === 'function') {
        ajouterLog('🛡 BLOCAGE AUTO ' + matU + ' après ' + MAX_TENTATIVES + ' échecs (5 min)');
      }
    } else {
      if (typeof ajouterLog === 'function') {
        ajouterLog('⚠ Échec connexion ' + matU + ' (' + e.count + '/' + MAX_TENTATIVES + ')');
      }
    }
    tent[matU] = e;
    _ecrireTentatives(tent);
    return {
      restantes: Math.max(0, MAX_TENTATIVES - e.count),
      bloque: e.count >= MAX_TENTATIVES
    };
  }

  // Reset après succès
  function secEnregistrerSucces(matricule) {
    if (!matricule) return;
    var matU = String(matricule).toUpperCase().trim();
    var tent = _lireTentatives();
    if (tent[matU]) {
      delete tent[matU];
      _ecrireTentatives(tent);
    }
  }

  // Débloquer manuellement (action admin)
  function secDebloquerBruteforce(matricule) {
    if (!matricule) return;
    var matU = String(matricule).toUpperCase().trim();
    var tent = _lireTentatives();
    if (tent[matU]) {
      delete tent[matU];
      _ecrireTentatives(tent);
      if (typeof ajouterLog === 'function') ajouterLog('🛡 Compte débloqué manuellement : ' + matU);
      if (typeof toast === 'function') toast('✅ ' + matU + ' débloqué', 'ok');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // 2) HISTORIQUE DES SESSIONS
  // ═══════════════════════════════════════════════════════════════
  function _lireSessions() {
    try {
      var s = JSON.parse(localStorage.getItem(CLE_SESSIONS) || '[]');
      return Array.isArray(s) ? s : [];
    } catch(e) { return []; }
  }
  function _ecrireSessions(s) {
    // Limite à 500 sessions max pour éviter explosion
    if (s.length > 500) s = s.slice(-500);
    localStorage.setItem(CLE_SESSIONS, JSON.stringify(s));
  }

  // Démarrer une session (à appeler à la connexion)
  function secDemarrerSession(matricule, role) {
    if (!matricule) return;
    var sessionId = 'sess_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    localStorage.setItem(CLE_SESSION_ACTIVE_ID, sessionId);
    var sessions = _lireSessions();
    var ua = navigator.userAgent || '';
    var navInfo = 'Inconnu';
    if (/Edg\//.test(ua)) navInfo = 'Edge';
    else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) navInfo = 'Chrome';
    else if (/Firefox\//.test(ua)) navInfo = 'Firefox';
    else if (/Safari\//.test(ua)) navInfo = 'Safari';
    var os = 'Inconnu';
    if (/Android/.test(ua)) os = 'Android';
    else if (/iPhone|iPad/.test(ua)) os = 'iOS';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Mac OS/.test(ua)) os = 'macOS';
    else if (/Linux/.test(ua)) os = 'Linux';

    sessions.push({
      id: sessionId,
      matricule: matricule,
      role: role,
      debut: Date.now(),
      fin: null,
      duree: null,
      nav: navInfo,
      os: os,
      raison_fin: null
    });
    _ecrireSessions(sessions);
    secMajActivite();
  }

  // Terminer la session active
  function secTerminerSession(raison) {
    var sessionId = localStorage.getItem(CLE_SESSION_ACTIVE_ID);
    if (!sessionId) return;
    var sessions = _lireSessions();
    for (var i = sessions.length - 1; i >= 0; i--) {
      if (sessions[i].id === sessionId && !sessions[i].fin) {
        sessions[i].fin = Date.now();
        sessions[i].duree = sessions[i].fin - sessions[i].debut;
        sessions[i].raison_fin = raison || 'manuel';
        break;
      }
    }
    _ecrireSessions(sessions);
    localStorage.removeItem(CLE_SESSION_ACTIVE_ID);
  }

  // ═══════════════════════════════════════════════════════════════
  // 3) TIMEOUT D'INACTIVITÉ
  // ═══════════════════════════════════════════════════════════════
  function _getTimeoutMs() {
    var m = parseInt(localStorage.getItem(CLE_TIMEOUT_MINUTES) || String(TIMEOUT_DEFAUT_MIN), 10);
    if (isNaN(m) || m < 5 || m > 480) m = TIMEOUT_DEFAUT_MIN;
    return m * 60 * 1000;
  }

  function secMajActivite() {
    localStorage.setItem(CLE_DERNIERE_ACTIVITE, String(Date.now()));
  }

  function secVerifierInactivite() {
    if (typeof roleActif === 'undefined' || !roleActif) return;
    if (typeof agentNom === 'undefined' || !agentNom) return;
    var derniere = parseInt(localStorage.getItem(CLE_DERNIERE_ACTIVITE) || '0', 10);
    if (!derniere) {
      secMajActivite();
      return;
    }
    var timeoutMs = _getTimeoutMs();
    var inactiviteMs = Date.now() - derniere;
    if (inactiviteMs >= timeoutMs) {
      // Déconnexion forcée
      console.log('[SEC] ⏱ Timeout inactivité atteint (' + Math.round(inactiviteMs/60000) + ' min)');
      _deconnecterPourTimeout();
    }
  }

  function _deconnecterPourTimeout() {
    if (typeof ajouterLog === 'function') {
      ajouterLog('⏱ Déconnexion auto pour inactivité : ' + (typeof agentNom !== 'undefined' ? agentNom : '?'));
    }
    secTerminerSession('timeout_inactivite');
    if (typeof toast === 'function') {
      toast('⏱ Session expirée pour inactivité. Reconnectez-vous.', 'er');
    }
    setTimeout(function() {
      try {
        if (typeof seDeconnecter === 'function') seDeconnecter();
        else location.reload();
      } catch(e) { location.reload(); }
    }, 1500);
  }

  // ═══════════════════════════════════════════════════════════════
  // 4) FORCE DÉCONNEXION (admin éjecte un utilisateur)
  // ═══════════════════════════════════════════════════════════════
  function _lireForceLogout() {
    try {
      return JSON.parse(localStorage.getItem(CLE_FORCE_LOGOUT) || '{}');
    } catch(e) { return {}; }
  }
  function _ecrireForceLogout(d) {
    localStorage.setItem(CLE_FORCE_LOGOUT, JSON.stringify(d));
    // 🔥 Sync Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('force_logout', d).catch(function(e){ console.warn('fb force logout', e); });
    }
  }

  // Admin éjecte un utilisateur
  function secForcerDeconnexion(matricule) {
    if (!matricule) return;
    var matU = String(matricule).toUpperCase().trim();
    var data = _lireForceLogout();
    data[matU] = Date.now();
    _ecrireForceLogout(data);
    if (typeof ajouterLog === 'function') ajouterLog('🔌 Force déconnexion par admin : ' + matU);
    if (typeof toast === 'function') toast('🔌 ' + matU + ' va être déconnecté', 'ok');
  }

  // Vérification côté utilisateur : suis-je éjecté ?
  function secVerifierForceLogout() {
    if (typeof agentNom === 'undefined' || !agentNom) return;
    var matU = String(agentNom).toUpperCase().trim();
    var data = _lireForceLogout();
    var ts = data[matU];
    if (!ts) return;

    // Vérifier si la session a démarré avant l'éjection
    var sessionId = localStorage.getItem(CLE_SESSION_ACTIVE_ID);
    if (!sessionId) return;
    var sessions = _lireSessions();
    var sess = sessions.find(function(s){ return s.id === sessionId; });
    if (!sess) return;

    if (sess.debut < ts) {
      // Éjection en cours
      console.log('[SEC] 🔌 Force déconnexion détectée');
      if (typeof ajouterLog === 'function') ajouterLog('🔌 Déconnexion forcée par admin : ' + matU);
      secTerminerSession('force_logout');
      if (typeof toast === 'function') toast('🔌 Vous avez été déconnecté par un administrateur.', 'er');
      setTimeout(function() {
        try {
          if (typeof seDeconnecter === 'function') seDeconnecter();
          else location.reload();
        } catch(e) { location.reload(); }
      }, 2000);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ÉCOUTE DES ÉVÉNEMENTS UTILISATEUR (pour reset timer inactivité)
  // ═══════════════════════════════════════════════════════════════
  ['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach(function(evt) {
    document.addEventListener(evt, secMajActivite, { passive: true });
  });

  // Vérification toutes les 30 secondes
  setInterval(function() {
    secVerifierInactivite();
    secVerifierForceLogout();
  }, 30000);

  // ═══════════════════════════════════════════════════════════════
  // EXPOSITION GLOBALE
  // ═══════════════════════════════════════════════════════════════
  window.secVerifierBlocage      = secVerifierBlocage;
  window.secEnregistrerEchec     = secEnregistrerEchec;
  window.secEnregistrerSucces    = secEnregistrerSucces;
  window.secDebloquerBruteforce  = secDebloquerBruteforce;
  window.secDemarrerSession      = secDemarrerSession;
  window.secTerminerSession      = secTerminerSession;
  window.secMajActivite          = secMajActivite;
  window.secForcerDeconnexion    = secForcerDeconnexion;
  window.secVerifierForceLogout  = secVerifierForceLogout;
  window.secGetSessions          = _lireSessions;
  window.secGetTentatives        = _lireTentatives;
  window.SEC_CONFIG = {
    MAX_TENTATIVES: MAX_TENTATIVES,
    DUREE_BLOCAGE_MIN: DUREE_BLOCAGE_MS / 60000,
    FENETRE_TENTATIVES_MIN: FENETRE_TENTATIVES_MS / 60000,
    CLE_TIMEOUT_MINUTES: CLE_TIMEOUT_MINUTES,
    TIMEOUT_DEFAUT_MIN: TIMEOUT_DEFAUT_MIN
  };

})();
