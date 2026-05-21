/* ═══════════════════════════════════════════════════════════════════
   MODULE : RECHERCHE CAPTURES (page admin "Recherche captures")
   ═══════════════════════════════════════════════════════════════════
   Permet de filtrer et rechercher dans toutes les saisies GSM :
   - Filtres : agent, date, statut, présence de captures
   - Recherche textuelle multi-champs (numéro, constat, action, verbatim...)
   - Tableau de résultats avec vignettes captures cliquables
   - Export CSV
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  const CLE_GSM_RECH = 'mcc_gsm_v1';

  // ═══════════════════════════════════════════════════════════════
  // Initialise les options du filtre "Agent" avec la liste des agents
  // ═══════════════════════════════════════════════════════════════
  function _peuplerAgents() {
    var sel = document.getElementById('rech-cap-agent');
    if (!sel) return;

    var gsm = JSON.parse(localStorage.getItem(CLE_GSM_RECH) || '[]');
    var agentsSet = {};
    gsm.forEach(function(g) {
      if (g && g.agent_ctrl) agentsSet[g.agent_ctrl] = true;
    });
    var agents = Object.keys(agentsSet).sort();

    // Conserver la valeur sélectionnée
    var current = sel.value;
    sel.innerHTML = '<option value="">Tous les agents</option>' +
      agents.map(function(a) { return '<option value="' + a + '">' + a + '</option>'; }).join('');
    sel.value = current;
  }

  // ═══════════════════════════════════════════════════════════════
  // Récupère les filtres actuels depuis le DOM
  // ═══════════════════════════════════════════════════════════════
  function _getFiltres() {
    return {
      texte:        ((document.getElementById('rech-cap-texte') || {}).value || '').toLowerCase().trim(),
      agent:        ((document.getElementById('rech-cap-agent') || {}).value || '').trim(),
      dateDebut:    ((document.getElementById('rech-cap-date-debut') || {}).value || '').trim(),
      dateFin:      ((document.getElementById('rech-cap-date-fin') || {}).value || '').trim(),
      statut:       ((document.getElementById('rech-cap-statut') || {}).value || '').trim(),
      avecCaptures: ((document.getElementById('rech-cap-avec-captures') || {}).value || '').trim()
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // Compte les captures d'une ligne GSM (compatibilité ancien format)
  // ═══════════════════════════════════════════════════════════════
  function _compterCaptures(g) {
    if (Array.isArray(g.captures)) return g.captures.length;
    if (g.capture && String(g.capture).trim() !== '') return 1;
    return 0;
  }

  // ═══════════════════════════════════════════════════════════════
  // Retourne le tableau des captures (peu importe l'ancien/nouveau format)
  // ═══════════════════════════════════════════════════════════════
  function _getCapturesArray(g) {
    if (Array.isArray(g.captures)) return g.captures;
    if (g.capture && String(g.capture).trim() !== '') return [g.capture];
    return [];
  }

  // ═══════════════════════════════════════════════════════════════
  // Applique les filtres et affiche les résultats
  // ═══════════════════════════════════════════════════════════════
  function rechCapAppliquer() {
    var f = _getFiltres();
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM_RECH) || '[]');
    if (!Array.isArray(gsm)) gsm = [];

    // Convertir date format JJ/MM/AAAA (g.date_creation) en AAAA-MM-JJ pour comparaison
    function _dateGsmVersIso(s) {
      if (!s) return '';
      var m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) return m[3] + '-' + String(m[2]).padStart(2,'0') + '-' + String(m[1]).padStart(2,'0');
      // déjà ISO ?
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      return s;
    }

    var liste = gsm.filter(function(g) {
      if (!g) return false;

      // Filtre agent
      if (f.agent && (g.agent_ctrl || '') !== f.agent) return false;

      // Filtre date
      var dIso = _dateGsmVersIso(g.date_creation);
      if (f.dateDebut && dIso < f.dateDebut) return false;
      if (f.dateFin && dIso > f.dateFin) return false;

      // Filtre statut
      if (f.statut && (g.statut_final || '') !== f.statut) return false;

      // Filtre captures
      var nbCaps = _compterCaptures(g);
      if (f.avecCaptures === 'oui' && nbCaps === 0) return false;
      if (f.avecCaptures === 'non' && nbCaps > 0) return false;

      // Filtre texte (recherche multi-champs)
      if (f.texte) {
        var corpus = ((g.numero || '') + ' ' +
                     (g.agent_ctrl || '') + ' ' +
                     (g.constat || '') + ' ' +
                     (g.action || '') + ' ' +
                     (g.verbatim || '') + ' ' +
                     (g.coach || '') + ' ' +
                     (g.piece || '') + ' ' +
                     (g.raison || '') + ' ' +
                     (g.traitement || '')).toLowerCase();
        if (corpus.indexOf(f.texte) < 0) return false;
      }

      return true;
    });

    // Tri par date décroissante puis par id décroissant
    liste.sort(function(a, b) {
      var dA = _dateGsmVersIso(a.date_creation) || '';
      var dB = _dateGsmVersIso(b.date_creation) || '';
      if (dA !== dB) return dB.localeCompare(dA);
      return (b.id || '').localeCompare(a.id || '');
    });

    // Stocker en mémoire pour l'export CSV
    window._rechCapResultats = liste;

    // Compteur
    var elCt = document.getElementById('rech-cap-count');
    if (elCt) elCt.textContent = liste.length;

    var tbody = document.getElementById('rech-cap-tbody');
    if (!tbody) return;

    if (liste.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">Aucun résultat trouvé avec ces filtres</td></tr>';
      return;
    }

    // Limite d'affichage : 200 lignes max (perf)
    var limite = liste.slice(0, 200);

    tbody.innerHTML = limite.map(function(g, i) {
      var caps = _getCapturesArray(g);
      var nbCaps = caps.length;
      var statut = g.statut_final || '';
      var couleurStatut = statut === 'Accepté' ? '#16a34a' : (statut === 'Rejeté' ? '#dc2626' : '#6b7280');

      // Vignettes (max 3 affichées, + indicateur si plus)
      var vignettesHtml = '';
      if (nbCaps > 0) {
        vignettesHtml = '<div style="display:flex;gap:3px;justify-content:center;align-items:center">' +
          caps.slice(0, 3).map(function(c, idx) {
            return '<img src="' + c + '" style="width:32px;height:32px;object-fit:cover;border-radius:4px;cursor:pointer;border:1px solid #e5e7eb" onclick="rechCapZoom(\'' + g.id + '\',' + idx + ')" title="Cliquez pour zoomer">';
          }).join('') +
          (nbCaps > 3 ? '<span style="font-size:10px;font-weight:700;color:#6b7280;margin-left:3px">+' + (nbCaps - 3) + '</span>' : '') +
        '</div>';
      } else {
        vignettesHtml = '<span style="color:#9ca3af;font-size:10px;font-style:italic">aucune</span>';
      }

      // Tronquer le constat
      var constatCourt = (g.constat || '').length > 60 ? (g.constat || '').substring(0, 60) + '…' : (g.constat || '');

      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';
      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:8px 12px;color:#6b7280;white-space:nowrap">' + (g.date_creation || '—') + '</td>' +
        '<td style="padding:8px 12px;font-weight:600;color:#1A1A1A">' + (g.agent_ctrl || '—') + '</td>' +
        '<td style="padding:8px 12px;font-family:monospace;font-weight:600;color:#1A1A1A">' + (g.numero || '—') + '</td>' +
        '<td style="padding:8px 12px"><span style="display:inline-block;padding:2px 8px;border-radius:10px;background:' + couleurStatut + ';color:#fff;font-size:10px;font-weight:700">' + (statut || '—') + '</span></td>' +
        '<td style="padding:8px 12px;color:#1A1A1A">' + (g.action || '—') + '</td>' +
        '<td style="padding:8px 12px;color:#374151;font-size:11px" title="' + (g.constat || '').replace(/"/g, '&quot;') + '">' + (constatCourt || '—') + '</td>' +
        '<td style="padding:8px 12px;text-align:center">' + vignettesHtml + '</td>' +
      '</tr>';
    }).join('');

    if (liste.length > 200) {
      tbody.innerHTML += '<tr><td colspan="7" style="text-align:center;padding:14px;color:#6b7280;font-size:12px;background:#fffbeb;border-top:2px solid #f59e0b">⚠ Affichage limité aux 200 premiers résultats (sur ' + liste.length + ' au total). Affinez vos filtres pour voir plus.</td></tr>';
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Zoom sur une capture
  // ═══════════════════════════════════════════════════════════════
  function rechCapZoom(gsmId, captureIdx) {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM_RECH) || '[]');
    var g = null;
    for (var i = 0; i < gsm.length; i++) {
      if (gsm[i] && gsm[i].id === gsmId) { g = gsm[i]; break; }
    }
    if (!g) return;
    var caps = _getCapturesArray(g);
    if (!caps[captureIdx]) return;

    // Utiliser la fonction zoomImg si elle existe, sinon créer un modal simple
    if (typeof zoomImg === 'function') {
      zoomImg(caps[captureIdx], { stopPropagation: function(){} });
      return;
    }

    // Modal simple
    var modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.9);z-index:99999;display:flex;align-items:center;justify-content:center;cursor:zoom-out';
    modal.onclick = function() { modal.remove(); };
    modal.innerHTML = '<img src="' + caps[captureIdx] + '" style="max-width:95%;max-height:95%;object-fit:contain">';
    document.body.appendChild(modal);
  }

  // ═══════════════════════════════════════════════════════════════
  // Réinitialiser tous les filtres
  // ═══════════════════════════════════════════════════════════════
  function rechCapReinitialiser() {
    ['rech-cap-texte', 'rech-cap-agent', 'rech-cap-date-debut',
     'rech-cap-date-fin', 'rech-cap-statut', 'rech-cap-avec-captures'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.value = '';
    });
    rechCapAppliquer();
  }

  // ═══════════════════════════════════════════════════════════════
  // Exporter les résultats en CSV
  // ═══════════════════════════════════════════════════════════════
  function rechCapExporter() {
    var liste = window._rechCapResultats || [];
    if (!liste.length) {
      if (typeof toast === 'function') toast('Aucun résultat à exporter', 'er');
      return;
    }

    // En-têtes CSV
    var headers = ['Date', 'Agent', 'Numéro', 'Statut', 'Action', 'Coach', 'Constat', 'Pièce',
                   'Verbatim', 'Traitement', 'Type ident.', 'Raison', 'Nb captures'];

    // Fonction d'échappement CSV (pour gérer virgules, sauts de ligne, guillemets)
    function csvEscape(v) {
      var s = String(v == null ? '' : v);
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    var rows = liste.map(function(g) {
      return [
        g.date_creation, g.agent_ctrl, g.numero, g.statut_final, g.action,
        g.coach, g.constat, g.piece, g.verbatim, g.traitement, g.type_id,
        g.raison, _compterCaptures(g)
      ].map(csvEscape).join(',');
    });

    var csv = headers.join(',') + '\n' + rows.join('\n');

    // BOM UTF-8 pour Excel
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'recherche_captures_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);

    if (typeof toast === 'function') toast('✅ ' + liste.length + ' ligne(s) exportée(s)', 'ok');
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation : appelée par crcdNav('recherche')
  // ═══════════════════════════════════════════════════════════════
  function rechCapCharger() {
    _peuplerAgents();
    rechCapAppliquer();
  }

  // Exposer globalement
  window.rechCapAppliquer = rechCapAppliquer;
  window.rechCapReinitialiser = rechCapReinitialiser;
  window.rechCapExporter = rechCapExporter;
  window.rechCapZoom = rechCapZoom;
  window.rechCapCharger = rechCapCharger;

})();
