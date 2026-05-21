/* ═══════════════════════════════════════════════════════════════════
   MODULE : PARAMÈTRES (page admin "Paramètres")
   ═══════════════════════════════════════════════════════════════════
   Configuration globale modifiable depuis l'interface :
   - Seuil d'alerte dossiers en attente
   - Durée max d'une pause
   - Distribution auto (MAX_DOSSIERS_AUTO / TOTAL)
   - Jour de début du mois de paie
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  // Clés localStorage utilisées
  const CLE_SEUIL_ALERTE = 'mcc_seuil_alerte';
  const CLE_PAUSE_MAX = 'mcc_pause_max_minutes';     // Nouveau paramètre
  const CLE_DISTRIB = 'mcc_distrib_config';           // Nouveau paramètre
  const CLE_JOUR_PAIE = 'mcc_jour_debut_mois';
  const CLE_MODE_DISTRIB = 'mcc_distribution_mode';   // 'auto' | 'manuel'
  const CLE_MODE_PENDING = 'mcc_mode_pending';        // Mode programmé en attente

  // ═══════════════════════════════════════════════════════════════
  // MODE DISTRIBUTION : helpers
  // ═══════════════════════════════════════════════════════════════
  function _lireMode() {
    var m = localStorage.getItem(CLE_MODE_DISTRIB);
    return (m === 'manuel') ? 'manuel' : 'auto';
  }
  function _lireModePending() {
    var m = localStorage.getItem(CLE_MODE_PENDING);
    return (m === 'auto' || m === 'manuel') ? m : null;
  }

  // ═══════════════════════════════════════════════════════════════
  // Helper : afficher un message temporaire (vert) après sauvegarde
  // ═══════════════════════════════════════════════════════════════
  function _flashMessage(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    setTimeout(function() { el.textContent = ''; }, 3000);
  }

  // ═══════════════════════════════════════════════════════════════
  // CHARGEMENT INITIAL : remplir tous les champs avec les valeurs actuelles
  // ═══════════════════════════════════════════════════════════════
  function parametresCharger() {
    // 0. Mode de distribution (switch)
    _majAffichageSwitch();

    // 1. Seuil d'alerte
    try {
      var seuil = JSON.parse(localStorage.getItem(CLE_SEUIL_ALERTE) || '{"valeur":5,"unite":"minutes"}');
      var iv = document.getElementById('param-seuil-valeur');
      var iu = document.getElementById('param-seuil-unite');
      if (iv) iv.value = seuil.valeur || 5;
      if (iu) iu.value = seuil.unite || 'minutes';
    } catch(e) {
      console.warn('[PARAM] Erreur lecture seuil', e);
    }

    // 2. Pause max
    var pauseMax = parseInt(localStorage.getItem(CLE_PAUSE_MAX) || '60', 10);
    if (isNaN(pauseMax) || pauseMax < 1) pauseMax = 60;
    var ip = document.getElementById('param-pause-max');
    if (ip) ip.value = pauseMax;

    // 3. Distribution
    var distribDefaut = { auto: 1, total: 2 };
    var distrib;
    try {
      distrib = JSON.parse(localStorage.getItem(CLE_DISTRIB) || JSON.stringify(distribDefaut));
    } catch(e) { distrib = distribDefaut; }
    if (!distrib || typeof distrib !== 'object') distrib = distribDefaut;
    var ida = document.getElementById('param-distrib-auto');
    var idt = document.getElementById('param-distrib-total');
    if (ida) ida.value = distrib.auto || 1;
    if (idt) idt.value = distrib.total || 2;

    // 4. Jour de paie
    var jour = parseInt(localStorage.getItem(CLE_JOUR_PAIE) || '15', 10);
    if (isNaN(jour) || jour < 1 || jour > 28) jour = 15;
    var ij = document.getElementById('param-jour-paie');
    if (ij) ij.value = jour;
    _majApercuJourPaie(jour);
  }

  // ═══════════════════════════════════════════════════════════════
  // Aperçu calendaire du jour de paie
  // ═══════════════════════════════════════════════════════════════
  function _majApercuJourPaie(jour) {
    var el = document.getElementById('param-paie-apercu');
    if (!el) return;
    var jourFin = jour - 1;
    if (jourFin < 1) jourFin = 28;

    // Mois actuel pour l'aperçu
    var moisFr = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    var now = new Date();
    var moisCourant = now.getMonth();
    var moisSuivant = (moisCourant + 1) % 12;
    var anneeCourante = now.getFullYear();
    var anneeSuivante = moisCourant === 11 ? anneeCourante + 1 : anneeCourante;

    el.innerHTML = '📅 <strong>Aperçu :</strong> La paie de <strong>' + moisFr[moisSuivant] + ' ' + anneeSuivante + '</strong> couvrira du ' +
      '<strong>' + String(jour).padStart(2,'0') + '/' + String(moisCourant+1).padStart(2,'0') + '/' + anneeCourante + '</strong>' +
      ' au ' +
      '<strong>' + String(jourFin).padStart(2,'0') + '/' + String(moisSuivant+1).padStart(2,'0') + '/' + anneeSuivante + '</strong>';
  }

  // ═══════════════════════════════════════════════════════════════
  // SAUVEGARDE : Seuil d'alerte
  // ═══════════════════════════════════════════════════════════════
  function paramSauverSeuil() {
    var iv = document.getElementById('param-seuil-valeur');
    var iu = document.getElementById('param-seuil-unite');
    if (!iv || !iu) return;

    var valeur = parseInt(iv.value, 10);
    var unite = iu.value;

    if (isNaN(valeur) || valeur < 1) {
      if (typeof toast === 'function') toast('Valeur invalide (min 1)', 'er');
      return;
    }
    if (['secondes','minutes','heures'].indexOf(unite) < 0) {
      if (typeof toast === 'function') toast('Unité invalide', 'er');
      return;
    }

    var nouveau = { valeur: valeur, unite: unite };
    localStorage.setItem(CLE_SEUIL_ALERTE, JSON.stringify(nouveau));

    // 🔥 Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('seuil_alerte', nouveau).catch(function(e){ console.warn('fbSauverConfig seuil', e); });
    }

    if (typeof ajouterLog === 'function') ajouterLog('⚙ Seuil d\'alerte modifié : ' + valeur + ' ' + unite);
    if (typeof toast === 'function') toast('✅ Seuil enregistré', 'ok');
    _flashMessage('param-seuil-msg', '✓ Enregistré');
  }

  // ═══════════════════════════════════════════════════════════════
  // SAUVEGARDE : Pause max
  // ═══════════════════════════════════════════════════════════════
  function paramSauverPauseMax() {
    var ip = document.getElementById('param-pause-max');
    if (!ip) return;
    var v = parseInt(ip.value, 10);
    if (isNaN(v) || v < 1 || v > 240) {
      if (typeof toast === 'function') toast('Valeur invalide (entre 1 et 240 minutes)', 'er');
      return;
    }
    localStorage.setItem(CLE_PAUSE_MAX, String(v));

    // 🔥 Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('pause_max_minutes', v).catch(function(e){ console.warn('fbSauverConfig pause', e); });
    }

    // Mise à jour de la constante PAUSE_MAX_MS en temps réel
    try { window.PAUSE_MAX_MS = v * 60 * 1000; } catch(e) {}

    if (typeof ajouterLog === 'function') ajouterLog('⚙ Durée max pause modifiée : ' + v + ' minutes');
    if (typeof toast === 'function') toast('✅ Pause max enregistrée', 'ok');
    _flashMessage('param-pause-msg', '✓ Enregistré');
  }

  // ═══════════════════════════════════════════════════════════════
  // SAUVEGARDE : Distribution
  // ═══════════════════════════════════════════════════════════════
  function paramSauverDistrib() {
    var ida = document.getElementById('param-distrib-auto');
    var idt = document.getElementById('param-distrib-total');
    if (!ida || !idt) return;

    var auto = parseInt(ida.value, 10);
    var total = parseInt(idt.value, 10);

    if (isNaN(auto) || auto < 1 || auto > 5) {
      if (typeof toast === 'function') toast('Max auto invalide (1-5)', 'er');
      return;
    }
    if (isNaN(total) || total < auto || total > 5) {
      if (typeof toast === 'function') toast('Max total invalide (doit être ≥ max auto et ≤ 5)', 'er');
      return;
    }

    var nouveau = { auto: auto, total: total };
    localStorage.setItem(CLE_DISTRIB, JSON.stringify(nouveau));

    // 🔥 Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('distrib_config', nouveau).catch(function(e){ console.warn('fbSauverConfig distrib', e); });
    }

    if (typeof ajouterLog === 'function') ajouterLog('⚙ Distribution modifiée : auto=' + auto + ', total=' + total);
    if (typeof toast === 'function') toast('✅ Distribution enregistrée — effective au prochain tick', 'ok');
    _flashMessage('param-distrib-msg', '✓ Enregistré');
  }

  // ═══════════════════════════════════════════════════════════════
  // SAUVEGARDE : Jour de paie
  // ═══════════════════════════════════════════════════════════════
  function paramSauverJourPaie() {
    var ij = document.getElementById('param-jour-paie');
    if (!ij) return;
    var v = parseInt(ij.value, 10);
    if (isNaN(v) || v < 1 || v > 28) {
      if (typeof toast === 'function') toast('Jour invalide (1-28)', 'er');
      return;
    }

    localStorage.setItem(CLE_JOUR_PAIE, String(v));

    // Mise à jour de la variable globale si elle existe
    try { window.JOUR_DEBUT_MOIS = v; } catch(e) {}

    // 🔥 Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('jour_debut_mois', v).catch(function(e){ console.warn('fbSauverConfig jour', e); });
    }

    if (typeof ajouterLog === 'function') ajouterLog('⚙ Jour de paie modifié : ' + v);
    if (typeof toast === 'function') toast('✅ Jour de paie enregistré', 'ok');
    _flashMessage('param-paie-msg', '✓ Enregistré');
    _majApercuJourPaie(v);
  }

  // ═══════════════════════════════════════════════════════════════
  // Réinitialiser tous les paramètres par défaut
  // ═══════════════════════════════════════════════════════════════
  function paramResetTout() {
    if (!confirm('⚠️ Remettre TOUS les paramètres aux valeurs par défaut ?\n\n' +
                 '• Seuil alerte : 5 minutes\n' +
                 '• Pause max : 60 minutes\n' +
                 '• Distribution : 1 auto, 2 total\n' +
                 '• Jour paie : 15\n\n' +
                 'Aucune donnée (comptes, dossiers...) ne sera affectée.')) return;

    localStorage.setItem(CLE_SEUIL_ALERTE, JSON.stringify({ valeur: 5, unite: 'minutes' }));
    localStorage.setItem(CLE_PAUSE_MAX, '60');
    localStorage.setItem(CLE_DISTRIB, JSON.stringify({ auto: 1, total: 2 }));
    localStorage.setItem(CLE_JOUR_PAIE, '15');

    // 🔥 Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('seuil_alerte', { valeur: 5, unite: 'minutes' }).catch(function(){});
      fbSauverConfig('pause_max_minutes', 60).catch(function(){});
      fbSauverConfig('distrib_config', { auto: 1, total: 2 }).catch(function(){});
      fbSauverConfig('jour_debut_mois', 15).catch(function(){});
    }

    try { window.PAUSE_MAX_MS = 60 * 60 * 1000; } catch(e) {}
    try { window.JOUR_DEBUT_MOIS = 15; } catch(e) {}

    if (typeof ajouterLog === 'function') ajouterLog('⚙ Paramètres remis aux valeurs par défaut');
    if (typeof toast === 'function') toast('✅ Paramètres remis par défaut', 'ok');
    parametresCharger();
  }

  // Expose globalement
  window.parametresCharger = parametresCharger;
  window.paramSauverSeuil = paramSauverSeuil;
  window.paramSauverPauseMax = paramSauverPauseMax;
  window.paramSauverDistrib = paramSauverDistrib;
  window.paramSauverJourPaie = paramSauverJourPaie;
  window.paramResetTout = paramResetTout;

  // ═══════════════════════════════════════════════════════════════
  // MODE DISTRIBUTION : AUTO ↔ MANUEL (avec attente fin des dossiers)
  // ═══════════════════════════════════════════════════════════════

  // Met à jour l'apparence du switch selon le mode actuel + pending
  function _majAffichageSwitch() {
    var mode = _lireMode();
    var pending = _lireModePending();

    var input = document.getElementById('param-mode-switch');
    var slider = document.getElementById('param-mode-slider');
    var knob = document.getElementById('param-mode-knob');
    var label = document.getElementById('param-mode-label');
    var desc = document.getElementById('param-mode-desc');
    var attenteBox = document.getElementById('param-mode-attente');
    var attenteDetail = document.getElementById('param-mode-attente-detail');

    if (!input || !slider || !knob || !label || !desc) return;

    var modeEffectif = mode;
    if (mode === 'auto') {
      input.checked = true;
      slider.style.background = '#16a34a';
      knob.style.left = 'auto';
      knob.style.right = '4px';
      label.textContent = 'AUTO ON';
      label.style.color = '#16a34a';
      desc.innerHTML = '<strong>🟢 Mode AUTO</strong> — Le système attribue automatiquement les dossiers (1 max auto + 1 manuel).';
    } else {
      input.checked = false;
      slider.style.background = '#cbd5e1';
      knob.style.right = 'auto';
      knob.style.left = '4px';
      label.textContent = 'MANUEL';
      label.style.color = '#dc2626';
      desc.innerHTML = '<strong>🔴 Mode MANUEL</strong> — Les agents prennent les dossiers eux-mêmes en cliquant sur "Prendre" (2 max par agent).';
    }

    // Si un changement est en attente, afficher l'avertissement
    if (pending && pending !== mode && attenteBox && attenteDetail) {
      attenteBox.style.display = 'block';
      var libellePending = pending === 'auto' ? '🟢 AUTO' : '🔴 MANUEL';
      attenteDetail.textContent = 'En attente de bascule vers : ' + libellePending +
        ' (' + _compterDossiersActifs() + ' dossier(s) actif(s) à terminer)';
    } else if (attenteBox) {
      attenteBox.style.display = 'none';
    }
  }

  // Compter les dossiers actifs (en cours ou clôturés sans GSM) tous agents confondus
  function _compterDossiersActifs() {
    try {
      var dossiers = JSON.parse(localStorage.getItem('mcc_dossiers') || '{}');
      // Peut être un objet ou un tableau selon l'ancien/nouveau format
      var liste = Array.isArray(dossiers) ? dossiers : Object.values(dossiers);
      var n = 0;
      liste.forEach(function(d) {
        if (!d) return;
        if (d.statut === 'en_cours') n++;
        else if ((d.statut === 'accepte' || d.statut === 'rejete') && d.gsm_complete !== true) n++;
      });
      return n;
    } catch(e) { return 0; }
  }

  // Quand l'admin clique sur le switch
  function paramChangerMode() {
    var input = document.getElementById('param-mode-switch');
    if (!input) return;

    var modeActuel = _lireMode();
    var nouveauMode = input.checked ? 'auto' : 'manuel';

    // Si pas de changement réel, ne rien faire
    if (modeActuel === nouveauMode) {
      // Annuler une éventuelle pending qui correspond
      localStorage.removeItem(CLE_MODE_PENDING);
      _majAffichageSwitch();
      return;
    }

    var dossiersActifs = _compterDossiersActifs();
    var libelle = nouveauMode === 'auto' ? '🟢 MODE AUTO' : '🔴 MODE MANUEL';

    if (dossiersActifs === 0) {
      // Aucun dossier en cours → changement immédiat
      if (!confirm('Basculer maintenant en ' + libelle + ' ?\n\n' +
                   (nouveauMode === 'auto'
                     ? 'Les dossiers seront à nouveau attribués automatiquement.'
                     : 'Les agents devront cliquer pour prendre les dossiers eux-mêmes.'))) {
        // Annuler le switch dans l'UI
        input.checked = (modeActuel === 'auto');
        _majAffichageSwitch();
        return;
      }
      _appliquerMode(nouveauMode);
    } else {
      // Des dossiers en cours → programmation différée
      if (!confirm('⏳ Programmer le passage en ' + libelle + ' ?\n\n' +
                   dossiersActifs + ' dossier(s) sont actuellement en cours ou en attente de GSM.\n\n' +
                   'Le changement prendra effet dès que TOUS les agents auront terminé leurs dossiers.')) {
        input.checked = (modeActuel === 'auto');
        _majAffichageSwitch();
        return;
      }
      // Stocker le mode en attente
      localStorage.setItem(CLE_MODE_PENDING, nouveauMode);
      if (typeof fbSauverConfig === 'function') {
        fbSauverConfig('distribution_mode_pending', nouveauMode).catch(function(e){ console.warn('fbSauverConfig mode_pending', e); });
      }
      if (typeof ajouterLog === 'function') ajouterLog('⏳ Bascule mode programmée : ' + libelle + ' (en attente de fin des ' + dossiersActifs + ' dossiers actifs)');
      if (typeof toast === 'function') toast('⏳ Mode programmé : sera appliqué une fois les dossiers terminés', 'ok');
      // Garder l'affichage du switch sur le NOUVEAU mode pour montrer que c'est programmé
      // (mais le mode réel n'a pas encore changé)
      _majAffichageSwitch();
    }
  }

  // Applique réellement le mode
  function _appliquerMode(mode) {
    localStorage.setItem(CLE_MODE_DISTRIB, mode);
    localStorage.removeItem(CLE_MODE_PENDING);
    try { window.distribMode = mode; } catch(e) {}
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('distribution_mode', mode).catch(function(e){ console.warn('fbSauverConfig mode', e); });
      fbSauverConfig('distribution_mode_pending', null).catch(function(){});
    }
    if (typeof ajouterLog === 'function') ajouterLog('✅ Mode de distribution changé : ' + (mode === 'auto' ? '🟢 AUTO' : '🔴 MANUEL'));
    if (typeof toast === 'function') toast('✅ Mode ' + (mode === 'auto' ? 'AUTO' : 'MANUEL') + ' activé', 'ok');
    _majAffichageSwitch();
  }

  // Vérification automatique : si pending et 0 dossier actif → appliquer
  function verifierApplicationMode() {
    var pending = _lireModePending();
    if (!pending) return;
    if (_compterDossiersActifs() === 0) {
      console.log('[MODE] ✅ Application du mode en attente : ' + pending);
      _appliquerMode(pending);
    } else {
      // Mettre à jour l'affichage si la page est ouverte
      var attenteDetail = document.getElementById('param-mode-attente-detail');
      if (attenteDetail) {
        var libellePending = pending === 'auto' ? '🟢 AUTO' : '🔴 MANUEL';
        attenteDetail.textContent = 'En attente de bascule vers : ' + libellePending +
          ' (' + _compterDossiersActifs() + ' dossier(s) actif(s) à terminer)';
      }
    }
  }

  // Vérification toutes les 3 secondes
  setInterval(verifierApplicationMode, 3000);

  // Expose
  window.paramChangerMode = paramChangerMode;
  window.verifierApplicationMode = verifierApplicationMode;
  window._lireMode = _lireMode;
  window._lireModePending = _lireModePending;

})();
