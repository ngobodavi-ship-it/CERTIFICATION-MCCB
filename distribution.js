/* ═══════════════════════════════════════════════════════════════════
   DISTRIBUTION HYBRIDE V5 — AUTO + 1 APPEL MANUEL + ANTI-TRICHE
   ═══════════════════════════════════════════════════════════════════

   RÈGLES :
   1. Distribution automatique stricte : MAX 1 dossier auto à la fois
   2. L'agent peut cliquer "Appeler un dossier" 1 SEULE FOIS par cycle
      → MAX 2 dossiers en cours (1 auto + 1 manuel)
   3. ANTI-TRICHE : tant que le GSM n'est pas enregistré, le système ne
      donne plus rien (ni auto ni manuel)
   4. Le compteur d'appel manuel se RESET quand l'agent retombe à 0 dossier
   5. Au 2e clic du bouton → POPUP "Vous avez déjà utilisé votre appel manuel"
   6. Le superviseur/admin peut débloquer un agent depuis son interface

   ═══════════════════════════════════════════════════════════════════ */

(function() {

  // ─── Configuration ─────────────────────────────────────────────
  const TICK_MS = 2000;
  const MAX_DOSSIERS_AUTO = 1;
  const MAX_DOSSIERS_TOTAL = 2;
  const DELAI_RANDOM_MAX = 200;

  const FLAG_KEY = 'mcc_appel_manuel_utilise_v1';

  let _tickInterval = null;
  let _enCoursDeTraitement = false;

  // ═══════════════════════════════════════════════════════════════
  // Compteurs
  // ═══════════════════════════════════════════════════════════════
  function _compterDossiersEnCours() {
    if (typeof dossiers !== 'object' || !dossiers) return 0;
    var n = 0;
    for (var k in dossiers) {
      var d = dossiers[k];
      if (d && d.statut === 'en_cours' && d.agent_saisie === agentNom) n++;
    }
    return n;
  }

  function _compterDossiersSansGSM() {
    if (typeof dossiers !== 'object' || !dossiers) return 0;
    var n = 0;
    for (var k in dossiers) {
      var d = dossiers[k];
      if (!d) continue;
      if ((d.statut === 'accepte' || d.statut === 'rejete') &&
          d.agent_saisie === agentNom &&
          d.gsm_complete !== true) n++;
    }
    return n;
  }

  function _compterActifs() {
    return _compterDossiersEnCours() + _compterDossiersSansGSM();
  }

  // ═══════════════════════════════════════════════════════════════
  // Flag appel manuel (localStorage)
  // ═══════════════════════════════════════════════════════════════
  function _appelManuelDejaUtilise() {
    return localStorage.getItem(FLAG_KEY) === '1';
  }
  function _marquerAppelManuelUtilise() {
    localStorage.setItem(FLAG_KEY, '1');
  }
  function _resetAppelManuel() {
    localStorage.removeItem(FLAG_KEY);
  }

  // ═══════════════════════════════════════════════════════════════
  // Trouver le dossier le plus ancien en attente
  // ═══════════════════════════════════════════════════════════════
  function _trouverDossierAttente() {
    if (typeof dossiers !== 'object' || !dossiers) return null;
    var plusAncien = null;
    for (var k in dossiers) {
      var d = dossiers[k];
      if (!d || d.statut !== 'en_attente') continue;
      if (!plusAncien || (String(d.id) < String(plusAncien.id))) plusAncien = d;
    }
    return plusAncien;
  }

  // ═══════════════════════════════════════════════════════════════
  // Éligibilité AUTO
  // ═══════════════════════════════════════════════════════════════
  function _estEligibleAuto() {
    if (typeof agentNom === 'undefined' || !agentNom) return false;
    if (typeof roleActif === 'undefined' || roleActif !== 'agent') return false;
    if (typeof enPause !== 'undefined' && enPause === true) return false;
    // Pause programmée : ne plus rien distribuer (l'agent va partir en pause)
    if (typeof window._pauseEstProgrammee === 'function' && window._pauseEstProgrammee()) return false;
    // ═══ MODE MANUEL : pas de distribution auto ═══
    var mode = localStorage.getItem('mcc_distribution_mode');
    if (mode === 'manuel') return false;
    if (_compterDossiersEnCours() >= MAX_DOSSIERS_AUTO) return false;
    if (_compterDossiersSansGSM() > 0) return false;
    return true;
  }

  // ═══════════════════════════════════════════════════════════════
  // Éligibilité MANUEL
  // ═══════════════════════════════════════════════════════════════
  function _estEligibleManuel() {
    if (typeof agentNom === 'undefined' || !agentNom) return false;
    if (typeof roleActif === 'undefined' || roleActif !== 'agent') return false;
    if (typeof enPause !== 'undefined' && enPause === true) return false;
    // Pause programmée : pas d'appel manuel non plus
    if (typeof window._pauseEstProgrammee === 'function' && window._pauseEstProgrammee()) return false;
    if (_compterDossiersSansGSM() > 0) return false; // Anti-triche
    if (_compterActifs() >= MAX_DOSSIERS_TOTAL) return false;

    // ═══ Différencier selon le mode ═══
    var mode = localStorage.getItem('mcc_distribution_mode');
    if (mode === 'manuel') {
      // En mode MANUEL : pas de contrainte "1 fois par cycle", on peut prendre jusqu'à MAX_TOTAL
      // (le flag _appelManuelDejaUtilise est ignoré, on se base juste sur le compteur actuel)
      return true;
    }

    // En mode AUTO : règle classique (1 manuel max par cycle, et il faut déjà avoir 1 dossier auto)
    if (_appelManuelDejaUtilise()) return false;
    if (_compterDossiersEnCours() < 1) return false; // Pas encore de dossier auto
    return true;
  }

  // ═══════════════════════════════════════════════════════════════
  // Reset du flag quand l'agent revient à 0 dossier
  // ═══════════════════════════════════════════════════════════════
  function _verifierResetCompteur() {
    if (_compterActifs() === 0 && _appelManuelDejaUtilise()) {
      console.log('[DISTRIBUTION] 🔄 Cycle terminé → reset compteur appel manuel');
      _resetAppelManuel();
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Verrouillage Firebase transactionnel
  // ═══════════════════════════════════════════════════════════════
  async function _verrouillerDossier(dossierId, origine) {
    if (!window.FB || !window.FB.db) {
      return { ok: false, raison: 'firebase_indisponible' };
    }
    try {
      if (!window._runTransaction) {
        const mod = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js");
        window._runTransaction = mod.runTransaction;
      }
      const runTransaction = window._runTransaction;
      const dossierRef = window.FB.ref(window.FB.db, 'dossiers/' + dossierId);

      const result = await runTransaction(dossierRef, function(current) {
        if (!current) return;
        if (current.statut !== 'en_attente') return;
        current.statut = 'en_cours';
        current.agent_saisie = agentNom;
        current.heure_prise = new Date().toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
        current.attribution_auto = (origine === 'auto');
        current.attribution_manuelle = (origine === 'manuel');
        return current;
      });

      if (result.committed && result.snapshot.val()) {
        return { ok: true, dossier: result.snapshot.val() };
      } else {
        return { ok: false, raison: 'deja_pris' };
      }
    } catch (e) {
      console.warn('[DISTRIBUTION] Erreur transaction:', e);
      return { ok: false, raison: 'erreur', err: e };
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Notification
  // ═══════════════════════════════════════════════════════════════
  function _notifierAttribution(dossier, origine) {
    if (typeof bip === 'function') {
      try { bip(660, 0.12); } catch(e) {}
    }
    if (typeof toast === 'function') {
      const num = dossier.numero_mtn || dossier.id;
      const prefixe = origine === 'manuel' ? '👆 Dossier appelé : ' : '📥 Nouveau dossier attribué : ';
      toast(prefixe + num, 'ok');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Tick AUTO
  // ═══════════════════════════════════════════════════════════════
  async function _tickAuto() {
    if (_enCoursDeTraitement) return;

    _verifierResetCompteur();
    _mettreAJourBoutonManuel();

    if (!_estEligibleAuto()) return;

    const dossier = _trouverDossierAttente();
    if (!dossier) return;

    _enCoursDeTraitement = true;
    try {
      await new Promise(function(resolve) { setTimeout(resolve, Math.random() * DELAI_RANDOM_MAX); });
      if (!_estEligibleAuto()) return;

      const res = await _verrouillerDossier(dossier.id, 'auto');
      if (res.ok) {
        console.log('[DISTRIBUTION] ✅ AUTO Dossier ' + dossier.id + ' → ' + agentNom);
        if (typeof dossiers === 'object' && dossiers[dossier.id]) {
          dossiers[dossier.id] = res.dossier;
        }
        if (typeof rendreCartes === 'function') rendreCartes();
        _notifierAttribution(res.dossier, 'auto');
        _mettreAJourBoutonManuel();
      }
    } finally {
      _enCoursDeTraitement = false;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // APPEL MANUEL
  // ═══════════════════════════════════════════════════════════════
  async function appelerDossierManuel() {
    var mode = localStorage.getItem('mcc_distribution_mode');

    // En mode AUTO seulement : vérifier le flag "1 fois par cycle"
    if (mode !== 'manuel' && _appelManuelDejaUtilise()) {
      _afficherPopupFraude();
      return;
    }

    if (!_estEligibleManuel()) {
      if (typeof enPause !== 'undefined' && enPause === true) {
        if (typeof toast === 'function') toast('⏸ Vous êtes en pause', 'er');
        return;
      }
      if (_compterDossiersEnCours() < 1) {
        if (typeof toast === 'function') toast('Vous n\'avez pas encore de dossier auto', 'er');
        return;
      }
      if (_compterDossiersSansGSM() > 0) {
        if (typeof toast === 'function') toast('⛔ Terminez d\'abord votre GSM en attente', 'er');
        return;
      }
      if (typeof toast === 'function') toast('Appel manuel non disponible', 'er');
      return;
    }

    const dossier = _trouverDossierAttente();
    if (!dossier) {
      if (typeof toast === 'function') toast('Aucun dossier en file d\'attente', 'er');
      return;
    }

    _enCoursDeTraitement = true;
    try {
      const res = await _verrouillerDossier(dossier.id, 'manuel');
      if (res.ok) {
        console.log('[DISTRIBUTION] ✅ MANUEL Dossier ' + dossier.id + ' → ' + agentNom);
        // Marquer le flag UNIQUEMENT en mode auto (en mode manuel, pas de limite par cycle)
        var mode = localStorage.getItem('mcc_distribution_mode');
        if (mode !== 'manuel') {
          _marquerAppelManuelUtilise();
        }
        if (typeof dossiers === 'object' && dossiers[dossier.id]) {
          dossiers[dossier.id] = res.dossier;
        }
        if (typeof rendreCartes === 'function') rendreCartes();
        _notifierAttribution(res.dossier, 'manuel');
        _mettreAJourBoutonManuel();
      } else if (res.raison === 'deja_pris') {
        if (typeof toast === 'function') toast('Ce dossier vient d\'être pris', 'er');
      }
    } finally {
      _enCoursDeTraitement = false;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // POPUP FRAUDE
  // ═══════════════════════════════════════════════════════════════
  function _afficherPopupFraude() {
    var existing = document.getElementById('popup-fraude-manuel');
    if (existing) existing.remove();

    var popup = document.createElement('div');
    popup.id = 'popup-fraude-manuel';
    popup.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:99999;display:flex;align-items:center;justify-content:center';
    popup.innerHTML = '' +
      '<div style="background:#fff;border-radius:18px;padding:32px 28px;max-width:420px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.4);text-align:center;border-top:6px solid #dc2626">' +
        '<div style="font-size:54px;margin-bottom:12px">🚫</div>' +
        '<h2 style="color:#dc2626;font-size:20px;font-weight:900;margin:0 0 16px 0">Appel manuel refusé</h2>' +
        '<div style="color:#374151;font-size:14px;line-height:1.6;margin-bottom:20px">' +
          'Vous avez déjà utilisé votre appel manuel.<br>' +
          'Terminez vos dossiers en cours.' +
        '</div>' +
        '<button onclick="document.getElementById(\'popup-fraude-manuel\').remove()" style="padding:12px 38px;background:linear-gradient(135deg,#dc2626,#b91c1c);color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;letter-spacing:0.5px;box-shadow:0 4px 14px rgba(220,38,38,0.4)">J\'ai compris</button>' +
      '</div>';
    document.body.appendChild(popup);
    if (typeof bip === 'function') {
      try { bip(220, 0.3); } catch(e) {}
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // État du bouton "Appeler un dossier"
  // ═══════════════════════════════════════════════════════════════
  function _mettreAJourBoutonManuel() {
    var btn = document.getElementById('btn-appel-manuel');
    if (!btn) return;

    if (typeof roleActif === 'undefined' || roleActif !== 'agent' ||
        typeof agentNom === 'undefined' || !agentNom) {
      btn.style.display = 'none';
      return;
    }

    var mode = localStorage.getItem('mcc_distribution_mode');
    var enCours = _compterDossiersEnCours();

    // ═══ EN MODE AUTO ═══
    // Bouton visible UNIQUEMENT si l'agent a déjà 1 dossier auto
    // ═══ EN MODE MANUEL ═══
    // Bouton TOUJOURS visible (c'est le seul moyen de prendre un dossier)
    if (mode !== 'manuel' && enCours < 1) {
      btn.style.display = 'none';
      return;
    }

    // Limite atteinte ?
    if (_compterActifs() >= MAX_DOSSIERS_TOTAL) {
      btn.style.display = 'flex';
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      btn.title = 'Limite de ' + MAX_DOSSIERS_TOTAL + ' dossiers atteinte';
      return;
    }

    btn.style.display = 'flex';

    // Texte du bouton selon le mode
    var labelSpan = btn.querySelector('span:last-child');
    if (labelSpan) {
      labelSpan.textContent = mode === 'manuel' ? 'Prendre un dossier' : 'Appeler un dossier';
    }

    var disponible = _estEligibleManuel();
    if (disponible) {
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.title = mode === 'manuel'
        ? 'Cliquez pour prendre un dossier (mode manuel - max ' + MAX_DOSSIERS_TOTAL + ')'
        : 'Cliquez pour prendre un dossier supplémentaire (1 fois par cycle)';
    } else {
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
      if (mode !== 'manuel' && _appelManuelDejaUtilise()) {
        btn.title = 'Vous avez déjà utilisé votre appel manuel';
      } else if (_compterDossiersSansGSM() > 0) {
        btn.title = 'Terminez votre GSM en attente';
      } else {
        btn.title = 'Appel manuel indisponible';
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Démarrage / arrêt
  // ═══════════════════════════════════════════════════════════════
  function demarrerDistribution() {
    if (_tickInterval) return;
    console.log('[DISTRIBUTION] 🟢 Démarrage V5 pour ' + agentNom);
    _tickInterval = setInterval(_tickAuto, TICK_MS);
    setTimeout(_tickAuto, 500);
    _mettreAJourBoutonManuel();
  }

  function arreterDistribution() {
    if (_tickInterval) {
      clearInterval(_tickInterval);
      _tickInterval = null;
      console.log('[DISTRIBUTION] 🔴 Distribution arrêtée');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ADMIN : débloquer un agent
  // ═══════════════════════════════════════════════════════════════
  async function debloquerAgent(nomAgent) {
    if (typeof roleActif === 'undefined' ||
        (roleActif !== 'admin' && roleActif !== 'sup' && roleActif !== 'superviseur')) {
      if (typeof toast === 'function') toast('Accès refusé', 'er');
      return;
    }
    if (!nomAgent) {
      nomAgent = prompt('Nom/matricule de l\'agent à débloquer :');
      if (!nomAgent) return;
    }
    nomAgent = String(nomAgent).trim().toUpperCase();

    var aDebloquer = [];
    for (var k in (dossiers || {})) {
      var d = dossiers[k];
      if (!d) continue;
      if (String(d.agent_saisie || '').toUpperCase() !== nomAgent) continue;
      if ((d.statut === 'accepte' || d.statut === 'rejete') && d.gsm_complete !== true) {
        aDebloquer.push(d);
      }
    }

    if (aDebloquer.length === 0) {
      if (typeof toast === 'function') toast('Aucun dossier à débloquer pour ' + nomAgent, 'ok');
      return;
    }

    if (!confirm('Débloquer ' + aDebloquer.length + ' dossier(s) de ' + nomAgent + ' ?\n\n(Marquera leur GSM comme complet)')) return;

    var ok = 0;
    for (var i = 0; i < aDebloquer.length; i++) {
      try {
        aDebloquer[i].gsm_complete = true;
        if (typeof fbPatchDossier === 'function') {
          await fbPatchDossier(aDebloquer[i].id, { gsm_complete: true });
        }
        ok++;
      } catch(e) { console.warn('debloquerAgent', e); }
    }
    if (typeof toast === 'function') toast('✅ ' + ok + ' dossier(s) débloqués pour ' + nomAgent, 'ok');
  }

  // Expose global
  window.demarrerDistribution = demarrerDistribution;
  window.arreterDistribution = arreterDistribution;
  window.appelerDossierManuel = appelerDossierManuel;
  window.debloquerAgent = debloquerAgent;

  // Auto-démarrage
  setInterval(function() {
    if (typeof roleActif !== 'undefined' && roleActif === 'agent' &&
        typeof agentNom !== 'undefined' && agentNom && !_tickInterval) {
      demarrerDistribution();
    }
    if ((typeof roleActif === 'undefined' || roleActif !== 'agent') && _tickInterval) {
      arreterDistribution();
    }
  }, 3000);

  // ═══════════════════════════════════════════════════════════════
  // Injection du bouton flottant "Appeler un dossier"
  // ═══════════════════════════════════════════════════════════════
  function _injecterBoutonManuel() {
    if (document.getElementById('btn-appel-manuel')) return;

    var btn = document.createElement('button');
    btn.id = 'btn-appel-manuel';
    btn.onclick = appelerDossierManuel;
    btn.style.cssText = 'display:none;position:fixed;bottom:80px;right:20px;z-index:9998;' +
                       'background:linear-gradient(135deg,#FFC300,#e6af00);color:#1A1A1A;' +
                       'border:none;border-radius:50px;padding:14px 22px;font-size:14px;' +
                       'font-weight:800;cursor:pointer;box-shadow:0 6px 18px rgba(255,195,0,0.5);' +
                       'align-items:center;gap:8px;letter-spacing:0.3px';
    btn.innerHTML = '<span style="font-size:18px">👆</span> Appeler un dossier';
    document.body.appendChild(btn);
  }

  if (document.readyState !== 'loading') {
    _injecterBoutonManuel();
  } else {
    document.addEventListener('DOMContentLoaded', _injecterBoutonManuel);
  }
  // Sécurité : ré-injecter et mettre à jour toutes les 2s
  setInterval(function() {
    _injecterBoutonManuel();
    _mettreAJourBoutonManuel();
  }, 2000);

})();
