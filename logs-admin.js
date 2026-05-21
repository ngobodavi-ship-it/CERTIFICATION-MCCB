/* ═══════════════════════════════════════════════════════════════════
   MODULE : LOGS D'ACTIVITÉ (page admin "Logs d'activité")
   ═══════════════════════════════════════════════════════════════════
   Affiche et filtre l'historique des actions enregistrées via
   ajouterLog() partout dans l'application (connexions, pauses,
   actions admin, modifications dossiers, etc.)

   Format des logs : { msg, time, date }
   Stockage : localStorage clé 'mcc_logs' (max 200 entrées)
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  const CLE_LOGS_ADMIN = 'mcc_logs';

  // ═══════════════════════════════════════════════════════════════
  // Catégoriser automatiquement un log selon son contenu
  // ═══════════════════════════════════════════════════════════════
  function _categoriser(msg) {
    var m = (msg || '').toLowerCase();
    if (m.indexOf('connecté') >= 0 || m.indexOf('déconnecté') >= 0 ||
        m.indexOf('connect') >= 0 || m.indexOf('déconnect') >= 0 ||
        m.indexOf('login') >= 0 || m.indexOf('logout') >= 0) return 'connexion';
    if (m.indexOf('pause') >= 0 || m.indexOf('repris') >= 0) return 'pause';
    if (m.indexOf('dossier') >= 0 || m.indexOf('accept') >= 0 || m.indexOf('rejet') >= 0 ||
        m.indexOf('transf') >= 0) return 'dossier';
    if (m.indexOf('compte') >= 0 || m.indexOf('bloqu') >= 0 || m.indexOf('agent ajout') >= 0 ||
        m.indexOf('superviseur') >= 0) return 'compte';
    if (m.indexOf('admin') >= 0 || m.indexOf('config') >= 0 || m.indexOf('seuil') >= 0 ||
        m.indexOf('liste') >= 0 || m.indexOf('debloqu') >= 0) return 'admin';
    return 'autre';
  }

  // Convertit "JJ/MM/AAAA" en "AAAA-MM-JJ"
  function _dateFrVersIso(s) {
    if (!s) return '';
    var m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
    return s;
  }

  // ═══════════════════════════════════════════════════════════════
  // Charger tous les logs depuis localStorage
  // ═══════════════════════════════════════════════════════════════
  function _chargerLogs() {
    try {
      var logs = JSON.parse(localStorage.getItem(CLE_LOGS_ADMIN) || '[]');
      if (!Array.isArray(logs)) return [];
      return logs;
    } catch(e) {
      return [];
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Compter les pauses dans tous les logs
  // ═══════════════════════════════════════════════════════════════
  function _compterPauses(logs) {
    return logs.filter(function(l) {
      var m = (l.msg || '').toLowerCase();
      return m.indexOf('pause') >= 0 || m.indexOf('repris') >= 0;
    }).length;
  }

  // ═══════════════════════════════════════════════════════════════
  // Compter les logs d'aujourd'hui
  // ═══════════════════════════════════════════════════════════════
  function _compterAujourdhui(logs) {
    var today = new Date().toLocaleDateString('fr-FR');
    return logs.filter(function(l) { return l.date === today; }).length;
  }

  // ═══════════════════════════════════════════════════════════════
  // Appliquer les filtres et afficher
  // ═══════════════════════════════════════════════════════════════
  function logsAppliquer() {
    var logs = _chargerLogs();

    var fSearch = ((document.getElementById('logs-search') || {}).value || '').toLowerCase().trim();
    var fDate   = ((document.getElementById('logs-date') || {}).value || '').trim();
    var fCat    = ((document.getElementById('logs-categorie') || {}).value || '').trim();

    var today = new Date().toLocaleDateString('fr-FR');
    var hier  = new Date(Date.now() - 24*60*60*1000).toLocaleDateString('fr-FR');
    var sept  = new Date(Date.now() - 7*24*60*60*1000);

    var liste = logs.filter(function(l) {
      // Recherche texte
      if (fSearch && (l.msg || '').toLowerCase().indexOf(fSearch) < 0) return false;

      // Date
      if (fDate === 'today' && l.date !== today) return false;
      if (fDate === 'hier' && l.date !== hier) return false;
      if (fDate === '7j') {
        var iso = _dateFrVersIso(l.date);
        if (iso) {
          var dLog = new Date(iso);
          if (dLog < sept) return false;
        }
      }

      // Catégorie
      if (fCat && _categoriser(l.msg) !== fCat) return false;

      return true;
    });

    // Stocker pour export CSV
    window._logsResultats = liste;

    // Mise à jour stats
    var el;
    el = document.getElementById('logs-stat-total');       if (el) el.textContent = logs.length;
    el = document.getElementById('logs-stat-aujourdhui');  if (el) el.textContent = _compterAujourdhui(logs);
    el = document.getElementById('logs-stat-pauses');      if (el) el.textContent = _compterPauses(logs);
    el = document.getElementById('logs-stat-filtres');     if (el) el.textContent = liste.length;

    var tbody = document.getElementById('logs-tbody');
    if (!tbody) return;

    if (liste.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">Aucun log trouvé avec ces filtres</td></tr>';
      return;
    }

    // Couleurs par catégorie
    var couleursCat = {
      'connexion': { bg: '#dbeafe', txt: '#1e40af', label: '🔐 Connexion' },
      'pause':     { bg: '#fef3c7', txt: '#92400e', label: '☕ Pause' },
      'dossier':   { bg: '#dcfce7', txt: '#15803d', label: '📁 Dossier' },
      'compte':    { bg: '#e0e7ff', txt: '#3730a3', label: '👤 Compte' },
      'admin':     { bg: '#fce7f3', txt: '#9f1239', label: '⚙ Admin' },
      'autre':     { bg: '#f3f4f6', txt: '#374151', label: '📝 Autre' }
    };

    tbody.innerHTML = liste.map(function(l, i) {
      var cat = _categoriser(l.msg);
      var c = couleursCat[cat] || couleursCat.autre;
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';

      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:8px 12px;color:#6b7280;white-space:nowrap;font-size:11px">' + (l.date || '—') + '</td>' +
        '<td style="padding:8px 12px;color:#6b7280;white-space:nowrap;font-family:monospace;font-size:11px">' + (l.time || '—') + '</td>' +
        '<td style="padding:8px 12px"><span style="display:inline-block;padding:2px 8px;border-radius:10px;background:' + c.bg + ';color:' + c.txt + ';font-size:10px;font-weight:700;white-space:nowrap">' + c.label + '</span></td>' +
        '<td style="padding:8px 12px;color:#1A1A1A;font-size:12px">' + (l.msg || '—') + '</td>' +
      '</tr>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // Réinitialiser les filtres
  // ═══════════════════════════════════════════════════════════════
  function logsReinitialiser() {
    ['logs-search', 'logs-date', 'logs-categorie'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.value = '';
    });
    logsAppliquer();
  }

  // ═══════════════════════════════════════════════════════════════
  // Rafraîchir manuellement
  // ═══════════════════════════════════════════════════════════════
  function logsRafraichir() {
    logsAppliquer();
    if (typeof toast === 'function') toast('Logs rafraîchis', 'ok');
  }

  // ═══════════════════════════════════════════════════════════════
  // Exporter en CSV
  // ═══════════════════════════════════════════════════════════════
  function logsExporterCSV() {
    var liste = window._logsResultats || _chargerLogs();
    if (!liste.length) {
      if (typeof toast === 'function') toast('Aucun log à exporter', 'er');
      return;
    }

    function csvEscape(v) {
      var s = String(v == null ? '' : v);
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    var headers = ['Date', 'Heure', 'Catégorie', 'Action'];
    var rows = liste.map(function(l) {
      return [l.date, l.time, _categoriser(l.msg), l.msg].map(csvEscape).join(',');
    });
    var csv = headers.join(',') + '\n' + rows.join('\n');

    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'logs_activite_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);

    if (typeof toast === 'function') toast('✅ ' + liste.length + ' log(s) exporté(s)', 'ok');
  }

  // ═══════════════════════════════════════════════════════════════
  // Vider tous les logs (avec confirmation)
  // ═══════════════════════════════════════════════════════════════
  function logsViderTout() {
    var logs = _chargerLogs();
    if (!logs.length) {
      if (typeof toast === 'function') toast('Aucun log à supprimer', 'ok');
      return;
    }
    if (!confirm('⚠️ Vider TOUS les logs ?\n\n' + logs.length + ' entrée(s) seront supprimées définitivement.\n\nCette action est irréversible.')) return;

    try {
      localStorage.removeItem(CLE_LOGS_ADMIN);
      // Re-créer un log de cette action
      if (typeof ajouterLog === 'function') {
        ajouterLog('Tous les logs ont été vidés par l\'administrateur');
      }
      logsAppliquer();
      if (typeof toast === 'function') toast('🗑 Logs vidés', 'ok');
    } catch(e) {
      if (typeof toast === 'function') toast('Erreur : ' + e.message, 'er');
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation : appelée par crcdNav('logs')
  // ═══════════════════════════════════════════════════════════════
  function logsCharger() {
    logsAppliquer();
  }

  // Exposer globalement
  window.logsAppliquer = logsAppliquer;
  window.logsReinitialiser = logsReinitialiser;
  window.logsRafraichir = logsRafraichir;
  window.logsExporterCSV = logsExporterCSV;
  window.logsViderTout = logsViderTout;
  window.logsCharger = logsCharger;

})();
