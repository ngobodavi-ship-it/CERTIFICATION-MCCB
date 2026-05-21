/* ═══════════════════════════════════════════════════════════════════
   MODULE : SANTÉ DU SYSTÈME (page admin "Santé du système")
   ═══════════════════════════════════════════════════════════════════
   Monitoring de l'application :
   - État global (vert/orange/rouge)
   - Firebase (connexion, latence)
   - Stockage local (taille, top clés)
   - Navigateur & appareil
   - Service Worker / PWA
   - Actions de diagnostic (ping, vider cache, recharger)
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  let _santePingResultat = null;
  let _santeIntervalAutoRefresh = null;

  // ═══════════════════════════════════════════════════════════════
  // Helpers de formatage
  // ═══════════════════════════════════════════════════════════════
  function _tailleOctets(s) {
    try { return new Blob([s]).size; }
    catch(e) { return (s || '').length; }
  }
  function _formatTaille(o) {
    if (o < 1024) return o + ' o';
    if (o < 1024 * 1024) return (o / 1024).toFixed(1) + ' Ko';
    return (o / (1024 * 1024)).toFixed(2) + ' Mo';
  }
  function _compterElements(cle) {
    try {
      var v = localStorage.getItem(cle);
      if (!v) return 0;
      var p = JSON.parse(v);
      if (Array.isArray(p)) return p.length;
      if (typeof p === 'object' && p !== null) return Object.keys(p).length;
      return 1;
    } catch(e) { return 0; }
  }

  // ═══════════════════════════════════════════════════════════════
  // Détection navigateur
  // ═══════════════════════════════════════════════════════════════
  function _detecterNavigateur() {
    var ua = navigator.userAgent || '';
    var nom = 'Inconnu', version = '';
    if (/Edg\//.test(ua))         { nom = 'Edge';    version = (ua.match(/Edg\/([\d.]+)/) || [])[1] || ''; }
    else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) { nom = 'Chrome'; version = (ua.match(/Chrome\/([\d.]+)/) || [])[1] || ''; }
    else if (/Firefox\//.test(ua)) { nom = 'Firefox'; version = (ua.match(/Firefox\/([\d.]+)/) || [])[1] || ''; }
    else if (/Safari\//.test(ua)) { nom = 'Safari';  version = (ua.match(/Version\/([\d.]+)/) || [])[1] || ''; }
    return { nom: nom, version: version };
  }

  function _detecterOS() {
    var ua = navigator.userAgent || '';
    var plt = navigator.platform || '';
    if (/Android/.test(ua)) return 'Android ' + ((ua.match(/Android ([\d.]+)/) || [])[1] || '');
    if (/iPhone|iPad|iPod/.test(ua)) return 'iOS ' + ((ua.match(/OS ([\d_]+)/) || [])[1] || '').replace(/_/g, '.');
    if (/Windows/.test(ua)) return 'Windows';
    if (/Mac OS X/.test(ua)) return 'macOS';
    if (/Linux/.test(ua)) return 'Linux';
    return plt || 'Inconnu';
  }

  // ═══════════════════════════════════════════════════════════════
  // Construire les 4 indicateurs principaux
  // ═══════════════════════════════════════════════════════════════
  function _afficherIndicateurs() {
    var conteneur = document.getElementById('sante-indicateurs');
    if (!conteneur) return;

    // 1. Firebase
    var fbOK = !!(window.FB && window.FB.db);
    var fbColor = fbOK ? '#16a34a' : '#dc2626';
    var fbIcon = fbOK ? '✅' : '❌';
    var fbStatut = fbOK ? 'Connecté' : 'Déconnecté';

    // 2. Stockage
    var tailleTotal = 0, nbCles = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k) continue;
      tailleTotal += _tailleOctets(localStorage.getItem(k) || '');
      nbCles++;
    }
    // Quota indicatif : 5 Mo (limite typique localStorage)
    var pourcentStockage = Math.min(100, Math.round((tailleTotal / (5 * 1024 * 1024)) * 100));
    var stockColor = pourcentStockage > 80 ? '#dc2626' : (pourcentStockage > 50 ? '#f59e0b' : '#16a34a');
    var stockIcon = pourcentStockage > 80 ? '⚠' : '✅';

    // 3. Service Worker
    var swOK = 'serviceWorker' in navigator && navigator.serviceWorker.controller != null;
    var swColor = swOK ? '#16a34a' : '#f59e0b';
    var swIcon = swOK ? '✅' : '⚠';
    var swStatut = swOK ? 'Actif (PWA)' : 'Inactif';

    // 4. Connexion réseau
    var online = navigator.onLine !== false;
    var netColor = online ? '#16a34a' : '#dc2626';
    var netIcon = online ? '✅' : '❌';
    var netStatut = online ? 'En ligne' : 'Hors ligne';
    var connType = '';
    if (navigator.connection && navigator.connection.effectiveType) {
      connType = ' · ' + navigator.connection.effectiveType.toUpperCase();
    }

    conteneur.innerHTML = '' +
      // Firebase
      '<div style="background:#fff;border:2px solid ' + fbColor + ';border-radius:12px;padding:14px 16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase">Firebase</span>' +
          '<span style="font-size:18px">' + fbIcon + '</span>' +
        '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + fbColor + ';line-height:1.1">' + fbStatut + '</div>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:4px">Base de données en temps réel</div>' +
      '</div>' +
      // Stockage
      '<div style="background:#fff;border:2px solid ' + stockColor + ';border-radius:12px;padding:14px 16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase">Stockage</span>' +
          '<span style="font-size:18px">' + stockIcon + '</span>' +
        '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + stockColor + ';line-height:1.1">' + _formatTaille(tailleTotal) + '</div>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:4px">' + pourcentStockage + '% utilisé sur ~5 Mo · ' + nbCles + ' clés</div>' +
      '</div>' +
      // Service Worker
      '<div style="background:#fff;border:2px solid ' + swColor + ';border-radius:12px;padding:14px 16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase">Service Worker</span>' +
          '<span style="font-size:18px">' + swIcon + '</span>' +
        '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + swColor + ';line-height:1.1">' + swStatut + '</div>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:4px">Mode hors ligne ' + (swOK ? 'disponible' : 'indisponible') + '</div>' +
      '</div>' +
      // Connexion
      '<div style="background:#fff;border:2px solid ' + netColor + ';border-radius:12px;padding:14px 16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span style="font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase">Connexion</span>' +
          '<span style="font-size:18px">' + netIcon + '</span>' +
        '</div>' +
        '<div style="font-size:20px;font-weight:800;color:' + netColor + ';line-height:1.1">' + netStatut + '</div>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:4px">Réseau du navigateur' + connType + '</div>' +
      '</div>';
  }

  // ═══════════════════════════════════════════════════════════════
  // Calcul du statut global
  // ═══════════════════════════════════════════════════════════════
  function _afficherStatutGlobal() {
    var statut = document.getElementById('sante-statut-global');
    var titre = document.getElementById('sante-status-titre');
    var desc = document.getElementById('sante-status-desc');
    if (!statut || !titre || !desc) return;

    var fbOK = !!(window.FB && window.FB.db);
    var online = navigator.onLine !== false;

    var tailleTotal = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k) continue;
      tailleTotal += _tailleOctets(localStorage.getItem(k) || '');
    }
    var pourcentStockage = Math.round((tailleTotal / (5 * 1024 * 1024)) * 100);

    var problemes = [];
    if (!fbOK) problemes.push('Firebase déconnecté');
    if (!online) problemes.push('Hors ligne');
    if (pourcentStockage > 80) problemes.push('Stockage saturé (' + pourcentStockage + '%)');

    if (problemes.length === 0) {
      statut.style.background = 'linear-gradient(135deg,#16a34a,#15803d)';
      statut.style.boxShadow = '0 4px 14px rgba(22,163,74,0.25)';
      titre.textContent = 'Système opérationnel';
      desc.textContent = 'Tous les services fonctionnent normalement';
    } else if (problemes.length === 1) {
      statut.style.background = 'linear-gradient(135deg,#f59e0b,#d97706)';
      statut.style.boxShadow = '0 4px 14px rgba(245,158,11,0.25)';
      titre.textContent = 'Attention';
      desc.textContent = problemes.join(' · ');
    } else {
      statut.style.background = 'linear-gradient(135deg,#dc2626,#b91c1c)';
      statut.style.boxShadow = '0 4px 14px rgba(220,38,38,0.25)';
      titre.textContent = 'Problèmes détectés';
      desc.textContent = problemes.join(' · ');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Section : Firebase
  // ═══════════════════════════════════════════════════════════════
  function _afficherFirebase() {
    var el = document.getElementById('sante-firebase-content');
    if (!el) return;

    var fbOK = !!(window.FB && window.FB.db);
    var url = '—';
    try {
      if (fbOK && window.FB.db && window.FB.db.app && window.FB.db.app.options) {
        url = window.FB.db.app.options.databaseURL || '—';
      }
    } catch(e) {}

    var pingResultat = _santePingResultat;
    var pingHtml = '';
    if (pingResultat) {
      if (pingResultat.ok) {
        pingHtml = '<div style="margin-top:8px;padding:8px 12px;background:#dcfce7;border-radius:6px;font-size:12px;color:#15803d"><strong>✓ Ping :</strong> ' + pingResultat.latence + ' ms (' + new Date(pingResultat.ts).toLocaleTimeString('fr-FR') + ')</div>';
      } else {
        pingHtml = '<div style="margin-top:8px;padding:8px 12px;background:#fee2e2;border-radius:6px;font-size:12px;color:#991b1b"><strong>✗ Ping :</strong> ' + (pingResultat.erreur || 'échec') + '</div>';
      }
    }

    el.innerHTML = '' +
      '<div style="display:flex;flex-direction:column;gap:8px;font-size:13px">' +
        '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9">' +
          '<span style="color:#6b7280">Statut :</span>' +
          '<strong style="color:' + (fbOK ? '#16a34a' : '#dc2626') + '">' + (fbOK ? '✓ Connecté' : '✗ Déconnecté') + '</strong>' +
        '</div>' +
        '<div style="padding:6px 0;border-bottom:1px solid #f1f5f9">' +
          '<div style="color:#6b7280;font-size:11px;margin-bottom:3px">URL :</div>' +
          '<div style="font-family:monospace;font-size:11px;color:#1A1A1A;word-break:break-all">' + url + '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;padding:6px 0">' +
          '<span style="color:#6b7280">Sync temps réel :</span>' +
          '<strong style="color:' + (fbOK ? '#16a34a' : '#6b7280') + '">' + (fbOK ? 'Active' : 'Inactive') + '</strong>' +
        '</div>' +
      '</div>' +
      pingHtml;
  }

  // ═══════════════════════════════════════════════════════════════
  // Section : Stockage local
  // ═══════════════════════════════════════════════════════════════
  function _afficherStockage() {
    var el = document.getElementById('sante-storage-content');
    if (!el) return;

    var nbComptes  = _compterElements('mcc_comptes');
    var nbDossiers = _compterElements('mcc_dossiers');
    var nbGsm      = _compterElements('mcc_gsm_v1');
    var nbLogs     = _compterElements('mcc_logs');

    var tailleTotal = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k) continue;
      tailleTotal += _tailleOctets(localStorage.getItem(k) || '');
    }
    var pourcent = Math.round((tailleTotal / (5 * 1024 * 1024)) * 100);
    var barColor = pourcent > 80 ? '#dc2626' : (pourcent > 50 ? '#f59e0b' : '#16a34a');

    el.innerHTML = '' +
      '<div style="margin-bottom:12px">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#1A1A1A;margin-bottom:4px">' +
          '<span style="font-weight:600">Utilisé : ' + _formatTaille(tailleTotal) + '</span>' +
          '<span style="font-weight:800;color:' + barColor + '">' + pourcent + '%</span>' +
        '</div>' +
        '<div style="height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden">' +
          '<div style="height:100%;width:' + pourcent + '%;background:' + barColor + ';transition:width .3s"></div>' +
        '</div>' +
        '<div style="font-size:10px;color:#6b7280;margin-top:3px">Limite indicative : ~5 Mo</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:12px">' +
        '<div style="background:#f8fafc;padding:8px 10px;border-radius:6px"><div style="color:#6b7280;font-size:10px">Comptes</div><div style="font-weight:700;color:#1A1A1A">' + nbComptes + '</div></div>' +
        '<div style="background:#f8fafc;padding:8px 10px;border-radius:6px"><div style="color:#6b7280;font-size:10px">Dossiers</div><div style="font-weight:700;color:#1A1A1A">' + nbDossiers + '</div></div>' +
        '<div style="background:#f8fafc;padding:8px 10px;border-radius:6px"><div style="color:#6b7280;font-size:10px">Saisies GSM</div><div style="font-weight:700;color:#1A1A1A">' + nbGsm + '</div></div>' +
        '<div style="background:#f8fafc;padding:8px 10px;border-radius:6px"><div style="color:#6b7280;font-size:10px">Logs</div><div style="font-weight:700;color:#1A1A1A">' + nbLogs + '</div></div>' +
      '</div>';
  }

  // ═══════════════════════════════════════════════════════════════
  // Top 10 clés localStorage par taille
  // ═══════════════════════════════════════════════════════════════
  function _afficherTopStorage() {
    var tbody = document.getElementById('sante-storage-top');
    if (!tbody) return;

    var entries = [];
    var tailleTotal = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k) continue;
      var v = localStorage.getItem(k) || '';
      var t = _tailleOctets(v);
      tailleTotal += t;
      entries.push({ cle: k, taille: t, items: _compterElements(k) });
    }
    entries.sort(function(a, b){ return b.taille - a.taille; });
    var top10 = entries.slice(0, 10);

    if (top10.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:20px;color:#6b7280">Aucune donnée</td></tr>';
      return;
    }

    tbody.innerHTML = top10.map(function(e, i) {
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';
      var pourcent = tailleTotal > 0 ? Math.round((e.taille / tailleTotal) * 100) : 0;
      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:8px 12px;font-family:monospace;font-size:11px;color:#1A1A1A">' + e.cle + '</td>' +
        '<td style="padding:8px 12px;text-align:right;font-weight:600;color:#1A1A1A">' + _formatTaille(e.taille) + '</td>' +
        '<td style="padding:8px 12px;text-align:right;color:#6b7280">' + e.items + '</td>' +
        '<td style="padding:8px 12px;text-align:right;color:#6b7280">' + pourcent + '%</td>' +
      '</tr>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // Section : Navigateur & appareil
  // ═══════════════════════════════════════════════════════════════
  function _afficherBrowser() {
    var el = document.getElementById('sante-browser-content');
    if (!el) return;

    var nav = _detecterNavigateur();
    var os = _detecterOS();
    var ecran = window.screen ? (screen.width + ' × ' + screen.height) : '—';
    var fenetre = window.innerWidth + ' × ' + window.innerHeight;
    var lang = navigator.language || '—';
    var dpr = window.devicePixelRatio || 1;
    var cores = navigator.hardwareConcurrency || '—';
    var memoire = (navigator.deviceMemory ? navigator.deviceMemory + ' Go' : '—');

    el.innerHTML = '' +
      '<div style="display:flex;flex-direction:column;gap:6px;font-size:12px">' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">Navigateur :</span><strong>' + nav.nom + ' ' + nav.version + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">OS :</span><strong>' + os + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">Écran :</span><strong>' + ecran + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">Fenêtre :</span><strong>' + fenetre + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">Densité pixel :</span><strong>' + dpr + 'x</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">CPU cores :</span><strong>' + cores + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">RAM (estim.) :</span><strong>' + memoire + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0"><span style="color:#6b7280">Langue :</span><strong>' + lang + '</strong></div>' +
      '</div>';
  }

  // ═══════════════════════════════════════════════════════════════
  // Section : Service Worker / PWA
  // ═══════════════════════════════════════════════════════════════
  function _afficherPWA() {
    var el = document.getElementById('sante-pwa-content');
    if (!el) return;

    var swSupporte = 'serviceWorker' in navigator;
    var swActif = swSupporte && navigator.serviceWorker.controller != null;
    var pwaInstall = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    var notif = 'Notification' in window ? (Notification.permission || 'default') : 'non supporté';

    var notifColor = notif === 'granted' ? '#16a34a' : (notif === 'denied' ? '#dc2626' : '#f59e0b');
    var swColor = swActif ? '#16a34a' : '#f59e0b';

    el.innerHTML = '' +
      '<div style="display:flex;flex-direction:column;gap:6px;font-size:12px">' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">SW supporté :</span><strong style="color:' + (swSupporte ? '#16a34a' : '#dc2626') + '">' + (swSupporte ? '✓ Oui' : '✗ Non') + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">SW actif :</span><strong style="color:' + swColor + '">' + (swActif ? '✓ Oui' : '⚠ Non') + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f1f5f9"><span style="color:#6b7280">Mode PWA :</span><strong style="color:' + (pwaInstall ? '#16a34a' : '#6b7280') + '">' + (pwaInstall ? '✓ Installée' : 'Onglet navigateur') + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:5px 0"><span style="color:#6b7280">Notifications :</span><strong style="color:' + notifColor + '">' + notif + '</strong></div>' +
      '</div>';
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTIONS
  // ═══════════════════════════════════════════════════════════════

  // Ping Firebase pour mesurer la latence
  function santeTesterFirebase() {
    if (!window.FB || !window.FB.db) {
      _santePingResultat = { ok: false, erreur: 'Firebase non initialisé', ts: Date.now() };
      _afficherFirebase();
      if (typeof toast === 'function') toast('❌ Firebase non initialisé', 'er');
      return;
    }
    var t0 = Date.now();
    try {
      // Lire un chemin léger pour tester
      var ref = window.FB.ref(window.FB.db, '.info/connected');
      if (typeof window.FB.onValue === 'function') {
        var done = false;
        var unsubscribe = window.FB.onValue(ref, function(snap) {
          if (done) return;
          done = true;
          var latence = Date.now() - t0;
          var ok = snap.val() === true;
          _santePingResultat = { ok: ok, latence: latence, ts: Date.now(), erreur: ok ? null : 'Pas connecté' };
          _afficherFirebase();
          if (typeof toast === 'function') {
            toast(ok ? ('✅ Ping Firebase : ' + latence + ' ms') : '❌ Firebase non connecté', ok ? 'ok' : 'er');
          }
          try { if (typeof unsubscribe === 'function') unsubscribe(); } catch(e) {}
        }, { onlyOnce: true });
        // Timeout 5s
        setTimeout(function() {
          if (!done) {
            done = true;
            _santePingResultat = { ok: false, erreur: 'Timeout (>5s)', ts: Date.now() };
            _afficherFirebase();
            if (typeof toast === 'function') toast('⏱ Timeout Firebase', 'er');
          }
        }, 5000);
      } else {
        // Fallback : check basique
        _santePingResultat = { ok: true, latence: Date.now() - t0, ts: Date.now() };
        _afficherFirebase();
      }
    } catch(e) {
      _santePingResultat = { ok: false, erreur: e.message || 'Erreur', ts: Date.now() };
      _afficherFirebase();
    }
  }

  // Vider le cache du Service Worker
  function santeViderCacheSW() {
    if (!('serviceWorker' in navigator) || !('caches' in window)) {
      if (typeof toast === 'function') toast('Caches API non supportée', 'er');
      return;
    }
    if (!confirm('Vider tous les caches du Service Worker ?\n\nL\'application se rechargera depuis le réseau au prochain accès.')) return;

    caches.keys().then(function(names) {
      return Promise.all(names.map(function(n) { return caches.delete(n); }));
    }).then(function() {
      if (typeof ajouterLog === 'function') ajouterLog('Cache Service Worker vidé par admin');
      if (typeof toast === 'function') toast('✅ Cache SW vidé', 'ok');
    }).catch(function(e) {
      if (typeof toast === 'function') toast('Erreur : ' + e.message, 'er');
    });
  }

  // Recharger l'app
  function santeRecharger() {
    if (!confirm('Recharger l\'application maintenant ?\n\nToute saisie non enregistrée sera perdue.')) return;
    location.reload();
  }

  // Copier diagnostic complet dans le presse-papier
  function santeAfficherConsole() {
    var nav = _detecterNavigateur();
    var os = _detecterOS();
    var fbOK = !!(window.FB && window.FB.db);
    var tailleTotal = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k) continue;
      tailleTotal += _tailleOctets(localStorage.getItem(k) || '');
    }

    var diag = '═══ DIAGNOSTIC SYSTÈME MCCB ═══\n' +
      'Date          : ' + new Date().toISOString() + '\n' +
      'Navigateur    : ' + nav.nom + ' ' + nav.version + '\n' +
      'OS            : ' + os + '\n' +
      'Écran         : ' + (window.screen ? screen.width + 'x' + screen.height : '—') + '\n' +
      'Fenêtre       : ' + window.innerWidth + 'x' + window.innerHeight + '\n' +
      'Online        : ' + (navigator.onLine ? 'Oui' : 'Non') + '\n' +
      'Firebase      : ' + (fbOK ? 'Connecté' : 'Déconnecté') + '\n' +
      'Stockage      : ' + _formatTaille(tailleTotal) + ' / ' + localStorage.length + ' clés\n' +
      'Service Worker: ' + ('serviceWorker' in navigator && navigator.serviceWorker.controller ? 'Actif' : 'Inactif') + '\n' +
      'PWA installée : ' + (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ? 'Oui' : 'Non') + '\n' +
      'Notifications : ' + ('Notification' in window ? Notification.permission : 'non supporté') + '\n' +
      'CPU cores     : ' + (navigator.hardwareConcurrency || '—') + '\n' +
      'RAM           : ' + (navigator.deviceMemory ? navigator.deviceMemory + ' Go' : '—') + '\n' +
      '═══════════════════════════════';

    console.log(diag);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(diag).then(function() {
        if (typeof toast === 'function') toast('✅ Diagnostic copié dans le presse-papier', 'ok');
      }).catch(function() {
        if (typeof toast === 'function') toast('✅ Diagnostic affiché dans la console (F12)', 'ok');
      });
    } else {
      if (typeof toast === 'function') toast('✅ Diagnostic affiché dans la console (F12)', 'ok');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Rafraîchir l'ensemble
  // ═══════════════════════════════════════════════════════════════
  function santeRafraichir() {
    _afficherStatutGlobal();
    _afficherIndicateurs();
    _afficherFirebase();
    _afficherStockage();
    _afficherTopStorage();
    _afficherBrowser();
    _afficherPWA();
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation
  // ═══════════════════════════════════════════════════════════════
  function santeCharger() {
    santeRafraichir();

    // Auto-refresh toutes les 10 secondes tant que la page est active
    if (_santeIntervalAutoRefresh) clearInterval(_santeIntervalAutoRefresh);
    _santeIntervalAutoRefresh = setInterval(function() {
      var page = document.getElementById('crcd-page-sante');
      if (!page || !page.classList.contains('active')) {
        clearInterval(_santeIntervalAutoRefresh);
        _santeIntervalAutoRefresh = null;
        return;
      }
      santeRafraichir();
    }, 10000);
  }

  // Expose globalement
  window.santeCharger = santeCharger;
  window.santeRafraichir = santeRafraichir;
  window.santeTesterFirebase = santeTesterFirebase;
  window.santeViderCacheSW = santeViderCacheSW;
  window.santeRecharger = santeRecharger;
  window.santeAfficherConsole = santeAfficherConsole;

})();
