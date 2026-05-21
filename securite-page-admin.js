/* ═══════════════════════════════════════════════════════════════════
   MODULE : PAGE ADMIN "Sécurité & Sessions"
   ═══════════════════════════════════════════════════════════════════
   Interface admin pour gérer :
   - Configuration timeout d'inactivité
   - Sessions actives (avec déconnexion forcée)
   - Comptes bloqués bruteforce (avec déblocage manuel)
   - Historique des sessions (avec export CSV)
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  function _formatDuree(ms) {
    if (!ms || ms < 0) return '—';
    var s = Math.floor(ms / 1000);
    if (s < 60) return s + ' s';
    var m = Math.floor(s / 60);
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60);
    return h + 'h ' + (m % 60) + 'min';
  }

  function _formatDate(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'});
  }

  function _labelRaison(r) {
    if (!r || r === 'manuel') return '<span style="color:#16a34a">✓ Manuel</span>';
    if (r === 'timeout_inactivite') return '<span style="color:#f59e0b">⏱ Inactivité</span>';
    if (r === 'force_logout') return '<span style="color:#dc2626">🔌 Forcé admin</span>';
    return r;
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER : Sessions actives
  // ═══════════════════════════════════════════════════════════════
  function _renderActives() {
    var tbody = document.getElementById('sec-actives-tbody');
    if (!tbody) return;
    var sessions = (typeof secGetSessions === 'function') ? secGetSessions() : [];
    var actives = sessions.filter(function(s){ return !s.fin; });

    var el = document.getElementById('sec-stat-actives');
    if (el) el.textContent = actives.length;

    if (actives.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">Aucune session active</td></tr>';
      return;
    }

    // Tri du plus récent au plus ancien
    actives.sort(function(a,b){ return b.debut - a.debut; });

    tbody.innerHTML = actives.map(function(s, i) {
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';
      var matEsc = String(s.matricule || '').replace(/'/g, "\\'");
      var dureeActuelle = Date.now() - s.debut;
      var couleurRole = s.role === 'admin' ? '#1d4ed8' : (s.role === 'superviseur' ? '#7c3aed' : '#16a34a');

      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:10px 12px;font-weight:700;color:#1A1A1A">' + (s.matricule || '—') + '</td>' +
        '<td style="padding:10px 12px"><span style="display:inline-block;padding:3px 10px;border-radius:10px;background:' + couleurRole + ';color:#fff;font-size:10px;font-weight:700">' + (s.role || '—') + '</span></td>' +
        '<td style="padding:10px 12px;color:#6b7280">' + _formatDate(s.debut) + '</td>' +
        '<td style="padding:10px 12px;color:#1A1A1A;font-weight:600">' + _formatDuree(dureeActuelle) + '</td>' +
        '<td style="padding:10px 12px;color:#6b7280;font-size:11px">' + (s.nav || '?') + ' · ' + (s.os || '?') + '</td>' +
        '<td style="padding:10px 12px;text-align:right">' +
          '<button onclick="secForcerDeco(\'' + matEsc + '\')" style="padding:6px 12px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer">🔌 Éjecter</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER : Comptes bloqués (bruteforce)
  // ═══════════════════════════════════════════════════════════════
  function _renderBloques() {
    var tbody = document.getElementById('sec-bloques-tbody');
    if (!tbody) return;
    var tent = (typeof secGetTentatives === 'function') ? secGetTentatives() : {};
    var matricules = Object.keys(tent);

    // Filtrer ceux actuellement bloqués OU avec tentatives récentes
    var liste = matricules.map(function(mat) {
      var e = tent[mat];
      var bloque = e.blockedUntil && Date.now() < e.blockedUntil;
      return {
        matricule: mat,
        count: e.count,
        lastFail: e.lastFail,
        blockedUntil: e.blockedUntil,
        bloque: bloque,
        minutesRestantes: bloque ? Math.ceil((e.blockedUntil - Date.now()) / 60000) : 0
      };
    });

    var nbBloques = liste.filter(function(l){ return l.bloque; }).length;
    var el = document.getElementById('sec-stat-bloques');
    if (el) el.textContent = nbBloques;

    if (liste.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">Aucun compte avec tentatives échouées</td></tr>';
      return;
    }

    // Tri : bloqués en premier
    liste.sort(function(a,b){
      if (a.bloque !== b.bloque) return a.bloque ? -1 : 1;
      return (b.lastFail || 0) - (a.lastFail || 0);
    });

    tbody.innerHTML = liste.map(function(l, i) {
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';
      var matEsc = String(l.matricule).replace(/'/g, "\\'");
      var statutHtml = l.bloque
        ? '<span style="display:inline-block;padding:3px 10px;border-radius:10px;background:#dc2626;color:#fff;font-size:10px;font-weight:700">🔒 BLOQUÉ ' + l.minutesRestantes + ' min</span>'
        : '<span style="display:inline-block;padding:3px 10px;border-radius:10px;background:#f59e0b;color:#fff;font-size:10px;font-weight:700">⚠ Tentatives récentes</span>';

      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:10px 12px;font-weight:700;color:#1A1A1A">' + l.matricule + '</td>' +
        '<td style="padding:10px 12px;color:#1A1A1A;font-weight:600">' + l.count + ' / 7</td>' +
        '<td style="padding:10px 12px;color:#6b7280">' + _formatDate(l.lastFail) + '</td>' +
        '<td style="padding:10px 12px">' + statutHtml + '</td>' +
        '<td style="padding:10px 12px;text-align:right">' +
          '<button onclick="secDebloquerManuel(\'' + matEsc + '\')" style="padding:6px 12px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer">🔓 Débloquer</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER : Historique des sessions
  // ═══════════════════════════════════════════════════════════════
  function _renderHistorique() {
    var tbody = document.getElementById('sec-historique-tbody');
    if (!tbody) return;
    var sessions = (typeof secGetSessions === 'function') ? secGetSessions() : [];

    var elTotal = document.getElementById('sec-stat-total');
    if (elTotal) elTotal.textContent = sessions.length;

    var searchEl = document.getElementById('sec-search');
    var q = searchEl ? (searchEl.value || '').toLowerCase().trim() : '';

    var liste = q ? sessions.filter(function(s){
      return String(s.matricule || '').toLowerCase().indexOf(q) >= 0
          || String(s.role || '').toLowerCase().indexOf(q) >= 0
          || String(s.raison_fin || '').toLowerCase().indexOf(q) >= 0;
    }) : sessions;

    // Tri descendant (plus récent en premier)
    liste = liste.slice().sort(function(a,b){ return b.debut - a.debut; });

    if (liste.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">' +
        (q ? 'Aucun résultat' : 'Aucune session enregistrée') +
        '</td></tr>';
      return;
    }

    // Limite à 200 affichées
    var top = liste.slice(0, 200);

    tbody.innerHTML = top.map(function(s, i) {
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';
      var duree = s.fin ? (s.fin - s.debut) : (Date.now() - s.debut);
      var couleurRole = s.role === 'admin' ? '#1d4ed8' : (s.role === 'superviseur' ? '#7c3aed' : '#16a34a');
      var statusActive = !s.fin ? '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#16a34a;margin-right:4px;animation:pulse 1.5s infinite"></span>' : '';

      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:8px 12px;font-weight:600;color:#1A1A1A">' + statusActive + (s.matricule || '—') + '</td>' +
        '<td style="padding:8px 12px"><span style="display:inline-block;padding:2px 8px;border-radius:10px;background:' + couleurRole + ';color:#fff;font-size:10px;font-weight:700">' + (s.role || '—') + '</span></td>' +
        '<td style="padding:8px 12px;color:#6b7280;font-size:11px">' + _formatDate(s.debut) + '</td>' +
        '<td style="padding:8px 12px;color:#6b7280;font-size:11px">' + (s.fin ? _formatDate(s.fin) : '<em style="color:#16a34a">En cours</em>') + '</td>' +
        '<td style="padding:8px 12px;color:#1A1A1A;font-weight:600">' + _formatDuree(duree) + '</td>' +
        '<td style="padding:8px 12px;color:#6b7280;font-size:11px">' + (s.nav || '?') + '</td>' +
        '<td style="padding:8px 12px;font-size:11px">' + _labelRaison(s.raison_fin) + '</td>' +
      '</tr>';
    }).join('');

    if (liste.length > 200) {
      tbody.innerHTML += '<tr><td colspan="7" style="text-align:center;padding:10px;color:#6b7280;font-size:11px;background:#fffbeb">Affichage limité à 200 sessions (sur ' + liste.length + '). Affinez avec la recherche.</td></tr>';
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // CONFIGURATION TIMEOUT
  // ═══════════════════════════════════════════════════════════════
  function _chargerTimeout() {
    var cle = (window.SEC_CONFIG && window.SEC_CONFIG.CLE_TIMEOUT_MINUTES) || 'mcc_timeout_inactivite_min';
    var defaut = (window.SEC_CONFIG && window.SEC_CONFIG.TIMEOUT_DEFAUT_MIN) || 60;
    var val = parseInt(localStorage.getItem(cle) || String(defaut), 10);
    if (isNaN(val) || val < 5 || val > 480) val = defaut;
    var inp = document.getElementById('sec-timeout-min');
    if (inp) inp.value = val;
    var el = document.getElementById('sec-stat-timeout');
    if (el) el.textContent = val;
  }

  function secSauverTimeout() {
    var inp = document.getElementById('sec-timeout-min');
    if (!inp) return;
    var v = parseInt(inp.value, 10);
    if (isNaN(v) || v < 5 || v > 480) {
      if (typeof toast === 'function') toast('Timeout invalide (entre 5 et 480 minutes)', 'er');
      return;
    }
    var cle = (window.SEC_CONFIG && window.SEC_CONFIG.CLE_TIMEOUT_MINUTES) || 'mcc_timeout_inactivite_min';
    localStorage.setItem(cle, String(v));
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('timeout_inactivite_min', v).catch(function(e){ console.warn(e); });
    }
    if (typeof ajouterLog === 'function') ajouterLog('⏱ Timeout inactivité modifié : ' + v + ' min');
    if (typeof toast === 'function') toast('✅ Timeout enregistré : ' + v + ' min', 'ok');
    var msg = document.getElementById('sec-timeout-msg');
    if (msg) {
      msg.textContent = '✓ Enregistré';
      setTimeout(function(){ msg.textContent = ''; }, 3000);
    }
    var el = document.getElementById('sec-stat-timeout');
    if (el) el.textContent = v;
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTIONS UTILISATEUR
  // ═══════════════════════════════════════════════════════════════
  function secForcerDeco(matricule) {
    if (!matricule) return;
    if (!confirm('🔌 Forcer la déconnexion de ' + matricule + ' ?\n\n' +
                 'L\'utilisateur sera déconnecté dans les 30 secondes maximum.\n' +
                 'Cette action est enregistrée dans les logs.')) return;
    if (typeof secForcerDeconnexion === 'function') {
      secForcerDeconnexion(matricule);
    }
    setTimeout(secRender, 500);
  }

  function secDebloquerManuel(matricule) {
    if (!matricule) return;
    if (!confirm('🔓 Débloquer le compte ' + matricule + ' ?\n\n' +
                 'Le compteur de tentatives sera remis à zéro.')) return;
    if (typeof secDebloquerBruteforce === 'function') {
      secDebloquerBruteforce(matricule);
    }
    secRender();
  }

  // ═══════════════════════════════════════════════════════════════
  // EXPORT CSV
  // ═══════════════════════════════════════════════════════════════
  function secExporterCSV() {
    var sessions = (typeof secGetSessions === 'function') ? secGetSessions() : [];
    if (!sessions.length) {
      if (typeof toast === 'function') toast('Aucune session à exporter', 'er');
      return;
    }
    function csvEscape(v) {
      var s = String(v == null ? '' : v);
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }
    var headers = ['Matricule','Role','Debut','Fin','Duree (min)','Navigateur','OS','Raison fin'];
    var rows = sessions.map(function(s) {
      var duree = s.fin ? Math.round((s.fin - s.debut) / 60000) : 0;
      return [s.matricule, s.role, _formatDate(s.debut), s.fin ? _formatDate(s.fin) : 'En cours',
              duree, s.nav, s.os, s.raison_fin].map(csvEscape).join(',');
    });
    var csv = headers.join(',') + '\n' + rows.join('\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'sessions_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
    if (typeof toast === 'function') toast('✅ ' + sessions.length + ' session(s) exportée(s)', 'ok');
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER PRINCIPAL
  // ═══════════════════════════════════════════════════════════════
  function secRender() {
    _renderActives();
    _renderBloques();
    _renderHistorique();
  }

  function secRafraichir() {
    secRender();
    if (typeof toast === 'function') toast('↻ Données rafraîchies', 'ok');
  }

  function secCharger() {
    _chargerTimeout();
    secRender();
  }

  // Expose globalement
  window.secCharger = secCharger;
  window.secRender = secRender;
  window.secRafraichir = secRafraichir;
  window.secSauverTimeout = secSauverTimeout;
  window.secForcerDeco = secForcerDeco;
  window.secDebloquerManuel = secDebloquerManuel;
  window.secExporterCSV = secExporterCSV;

})();
