/* ═══════════════════════════════════════════════════════════════════
   MODULE : SAUVEGARDES (page admin "Sauvegardes")
   ═══════════════════════════════════════════════════════════════════
   Export/import JSON de toutes les données localStorage de l'app.
   - Export sélectif (cases à cocher) ou complet
   - Import avec aperçu avant écrasement
   - Historique des sauvegardes de la session
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  // Mapping catégorie → liste de clés localStorage
  const GROUPES_CLES = {
    comptes:  ['mcc_comptes', 'mcc_bloques', 'mcc_codes'],
    dossiers: ['mcc_dossiers'],
    gsm:      ['mcc_gsm_v1', 'mcc_gsm_listes', 'mccb_brouillons_gsm', 'mccb_couleurs_lignes'],
    logs:     ['mcc_logs'],
    config:   ['mcc_seuil_alerte', 'mcc_jour_debut_mois', 'mcc_planning',
               'mcc_notes_qualite', 'mcc_aide_vues', 'mcc_sidebar_collapsed']
  };

  // État local pour l'import
  let _pendingImportData = null;

  // Historique des sauvegardes (en mémoire, pour la session courante)
  let _historiqueSauvegardes = [];

  // ═══════════════════════════════════════════════════════════════
  // Récupérer la taille d'une chaîne en octets (UTF-8)
  // ═══════════════════════════════════════════════════════════════
  function _tailleOctets(s) {
    try { return new Blob([s]).size; }
    catch(e) { return s.length; }
  }
  function _formatTaille(o) {
    if (o < 1024) return o + ' o';
    if (o < 1024*1024) return (o/1024).toFixed(1) + ' Ko';
    return (o/(1024*1024)).toFixed(2) + ' Mo';
  }

  // ═══════════════════════════════════════════════════════════════
  // Compter les éléments dans une clé localStorage
  // ═══════════════════════════════════════════════════════════════
  function _compterElements(cle) {
    try {
      var v = localStorage.getItem(cle);
      if (!v) return 0;
      var parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return parsed.length;
      if (typeof parsed === 'object' && parsed !== null) return Object.keys(parsed).length;
      return 1;
    } catch(e) { return 0; }
  }

  // ═══════════════════════════════════════════════════════════════
  // Calculer la taille totale d'un groupe
  // ═══════════════════════════════════════════════════════════════
  function _tailleGroupe(cles) {
    var total = 0;
    cles.forEach(function(c) {
      var v = localStorage.getItem(c) || '';
      total += _tailleOctets(v);
    });
    return total;
  }

  // ═══════════════════════════════════════════════════════════════
  // Mettre à jour les cartes de statistiques
  // ═══════════════════════════════════════════════════════════════
  function _majStats() {
    var conteneur = document.getElementById('sauv-stats-cards');
    if (!conteneur) return;

    var nbComptes  = _compterElements('mcc_comptes');
    var nbDossiers = _compterElements('mcc_dossiers');
    var nbGsm      = _compterElements('mcc_gsm_v1');
    var nbLogs     = _compterElements('mcc_logs');

    // Taille totale localStorage
    var tailleTotale = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      tailleTotale += _tailleOctets(localStorage.getItem(k) || '');
    }

    conteneur.innerHTML = '' +
      '<div style="background:linear-gradient(135deg,#1f3a68,#15294a);color:#fff;padding:18px;border-radius:12px;box-shadow:0 2px 10px rgba(31,58,104,0.2)">' +
        '<div style="font-size:11px;font-weight:600;opacity:0.9;text-transform:uppercase;letter-spacing:0.5px">Comptes</div>' +
        '<div style="font-size:34px;font-weight:800;line-height:1.1;margin-top:6px">' + nbComptes + '</div>' +
        '<div style="font-size:11px;opacity:0.85;margin-top:2px">Agents, sup, admins</div>' +
      '</div>' +
      '<div style="background:linear-gradient(135deg,#16a34a,#15803d);color:#fff;padding:18px;border-radius:12px;box-shadow:0 2px 10px rgba(22,163,74,0.2)">' +
        '<div style="font-size:11px;font-weight:600;opacity:0.9;text-transform:uppercase;letter-spacing:0.5px">Dossiers</div>' +
        '<div style="font-size:34px;font-weight:800;line-height:1.1;margin-top:6px">' + nbDossiers + '</div>' +
        '<div style="font-size:11px;opacity:0.85;margin-top:2px">Total certifications</div>' +
      '</div>' +
      '<div style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;padding:18px;border-radius:12px;box-shadow:0 2px 10px rgba(245,158,11,0.2)">' +
        '<div style="font-size:11px;font-weight:600;opacity:0.9;text-transform:uppercase;letter-spacing:0.5px">Saisies GSM</div>' +
        '<div style="font-size:34px;font-weight:800;line-height:1.1;margin-top:6px">' + nbGsm + '</div>' +
        '<div style="font-size:11px;opacity:0.85;margin-top:2px">Saisies enregistrées</div>' +
      '</div>' +
      '<div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);color:#fff;padding:18px;border-radius:12px;box-shadow:0 2px 10px rgba(124,58,237,0.2)">' +
        '<div style="font-size:11px;font-weight:600;opacity:0.9;text-transform:uppercase;letter-spacing:0.5px">Taille totale</div>' +
        '<div style="font-size:34px;font-weight:800;line-height:1.1;margin-top:6px">' + _formatTaille(tailleTotale) + '</div>' +
        '<div style="font-size:11px;opacity:0.85;margin-top:2px">' + nbLogs + ' logs · stockage local</div>' +
      '</div>';
  }

  // ═══════════════════════════════════════════════════════════════
  // Construire l'objet de sauvegarde selon les options
  // ═══════════════════════════════════════════════════════════════
  function _construireSauvegarde() {
    var cbTout = (document.getElementById('sauv-cb-tout') || {}).checked;
    var data = {};
    var clesIncluses = [];

    if (cbTout) {
      // Exporter TOUTES les clés localStorage
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        try {
          data[k] = localStorage.getItem(k);
          clesIncluses.push(k);
        } catch(e) {}
      }
    } else {
      // Exporter selon les cases cochées
      var groupes = ['comptes', 'dossiers', 'gsm', 'logs', 'config'];
      groupes.forEach(function(g) {
        var cb = document.getElementById('sauv-cb-' + g);
        if (cb && cb.checked) {
          (GROUPES_CLES[g] || []).forEach(function(k) {
            var v = localStorage.getItem(k);
            if (v !== null) {
              data[k] = v;
              clesIncluses.push(k);
            }
          });
        }
      });
    }

    return {
      meta: {
        version: '1.0',
        format: 'mccb-backup',
        date_export: new Date().toISOString(),
        exporte_par: (typeof agentNom !== 'undefined' && agentNom) ? agentNom : 'admin',
        nb_cles: clesIncluses.length,
        cles_incluses: clesIncluses
      },
      donnees: data
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // Exporter (télécharger fichier JSON)
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesExporter() {
    var sauvegarde = _construireSauvegarde();
    if (sauvegarde.meta.nb_cles === 0) {
      if (typeof toast === 'function') toast('Aucune donnée sélectionnée à exporter', 'er');
      return;
    }

    var json = JSON.stringify(sauvegarde, null, 2);
    var taille = _tailleOctets(json);

    var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var horodatage = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    var nomFichier = 'mccb_backup_' + horodatage + '.json';
    var a = document.createElement('a');
    a.href = url;
    a.download = nomFichier;
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);

    // Historique
    _historiqueSauvegardes.unshift({
      date: new Date(),
      fichier: nomFichier,
      cles: sauvegarde.meta.nb_cles,
      taille: taille
    });
    if (_historiqueSauvegardes.length > 10) _historiqueSauvegardes.length = 10;
    _majHistorique();

    if (typeof ajouterLog === 'function') {
      ajouterLog('Sauvegarde exportée par admin (' + sauvegarde.meta.nb_cles + ' clés, ' + _formatTaille(taille) + ')');
    }

    if (typeof toast === 'function') {
      toast('✅ Sauvegarde exportée : ' + _formatTaille(taille), 'ok');
    }

    // Mettre à jour la date de dernière sauvegarde
    var elDate = document.getElementById('sauv-derniere-date');
    if (elDate) elDate.textContent = 'Dernière sauvegarde : ' + new Date().toLocaleTimeString('fr-FR');
  }

  // ═══════════════════════════════════════════════════════════════
  // Tout exporter (raccourci : coche toutes les cases puis exporte)
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesExporterTout() {
    var cb = document.getElementById('sauv-cb-tout');
    if (cb) cb.checked = true;
    sauvegardesExporter();
  }

  // ═══════════════════════════════════════════════════════════════
  // Prévisualiser un fichier choisi pour import
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesPrevisualiser(input) {
    if (!input || !input.files || !input.files.length) return;
    var file = input.files[0];
    var reader = new FileReader();
    reader.onload = function(ev) {
      try {
        var data = JSON.parse(ev.target.result);
        // Validation basique
        if (!data || typeof data !== 'object' || !data.donnees) {
          throw new Error('Format invalide : pas de propriété "donnees"');
        }

        _pendingImportData = data;

        // Afficher l'aperçu
        var content = document.getElementById('sauv-preview-content');
        var preview = document.getElementById('sauv-preview');
        if (content && preview) {
          var meta = data.meta || {};
          var cles = Object.keys(data.donnees);
          var html = '' +
            '<div><strong>Fichier :</strong> ' + (file.name || '') + ' (' + _formatTaille(file.size) + ')</div>' +
            '<div><strong>Date export :</strong> ' + (meta.date_export ? new Date(meta.date_export).toLocaleString('fr-FR') : '—') + '</div>' +
            '<div><strong>Exporté par :</strong> ' + (meta.exporte_par || '—') + '</div>' +
            '<div><strong>Nombre de clés :</strong> ' + cles.length + '</div>' +
            '<div style="margin-top:8px"><strong>Clés incluses :</strong><br>' +
              cles.map(function(c) {
                var v = data.donnees[c];
                var nb = 0;
                try {
                  var p = JSON.parse(v);
                  if (Array.isArray(p)) nb = p.length;
                  else if (typeof p === 'object' && p !== null) nb = Object.keys(p).length;
                  else nb = 1;
                } catch(e) {}
                return '<code style="background:#fff;padding:2px 6px;border-radius:3px;margin:2px;display:inline-block;font-size:11px">' + c + ' (' + nb + ')</code>';
              }).join(' ') +
            '</div>';
          content.innerHTML = html;
          preview.style.display = 'block';
        }
      } catch(err) {
        _pendingImportData = null;
        var preview = document.getElementById('sauv-preview');
        if (preview) preview.style.display = 'none';
        if (typeof toast === 'function') toast('❌ Fichier invalide : ' + err.message, 'er');
      }
    };
    reader.onerror = function() {
      if (typeof toast === 'function') toast('❌ Impossible de lire le fichier', 'er');
    };
    reader.readAsText(file);
  }

  // ═══════════════════════════════════════════════════════════════
  // Confirmer et importer
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesImporter() {
    if (!_pendingImportData || !_pendingImportData.donnees) {
      if (typeof toast === 'function') toast('Aucune sauvegarde à importer', 'er');
      return;
    }

    var cles = Object.keys(_pendingImportData.donnees);
    if (!confirm('⚠️ DERNIÈRE CONFIRMATION ⚠️\n\nVous allez écraser ' + cles.length + ' clé(s) de données.\n\nCette action est IRRÉVERSIBLE.\n\nVoulez-vous vraiment continuer ?')) {
      return;
    }

    var ok = 0, erreurs = 0;
    cles.forEach(function(k) {
      try {
        localStorage.setItem(k, _pendingImportData.donnees[k]);
        ok++;
      } catch(e) {
        console.warn('Erreur import clé', k, e);
        erreurs++;
      }
    });

    if (typeof ajouterLog === 'function') {
      ajouterLog('Sauvegarde importée par admin : ' + ok + ' clé(s) restaurée(s)');
    }

    if (typeof toast === 'function') {
      toast('✅ Import terminé : ' + ok + ' clé(s) restaurée(s)' + (erreurs ? ', ' + erreurs + ' erreur(s)' : ''), 'ok');
    }

    sauvegardesAnnulerImport();
    _majStats();

    // Inviter à recharger
    setTimeout(function() {
      if (confirm('Import réussi !\n\nIl est recommandé de recharger la page pour que tous les changements soient appliqués.\n\nRecharger maintenant ?')) {
        location.reload();
      }
    }, 500);
  }

  // ═══════════════════════════════════════════════════════════════
  // Annuler l'import en cours
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesAnnulerImport() {
    _pendingImportData = null;
    var preview = document.getElementById('sauv-preview');
    if (preview) preview.style.display = 'none';
    var inp = document.getElementById('sauv-import-file');
    if (inp) inp.value = '';
  }

  // ═══════════════════════════════════════════════════════════════
  // Mise à jour de l'historique de session
  // ═══════════════════════════════════════════════════════════════
  function _majHistorique() {
    var conteneur = document.getElementById('sauv-historique-liste');
    if (!conteneur) return;

    if (!_historiqueSauvegardes.length) {
      conteneur.innerHTML = '<div style="color:#6b7280;font-size:12px">Aucune sauvegarde réalisée dans cette session</div>';
      return;
    }

    conteneur.innerHTML = _historiqueSauvegardes.map(function(h) {
      return '<div style="padding:8px 12px;background:#f8fafc;border-radius:6px;margin-bottom:6px;display:flex;align-items:center;gap:12px;font-size:12px">' +
        '<span style="font-size:18px">💾</span>' +
        '<div style="flex:1">' +
          '<div style="font-weight:600;color:#1A1A1A">' + h.fichier + '</div>' +
          '<div style="font-size:11px;color:#6b7280;margin-top:2px">' + h.cles + ' clé(s) · ' + _formatTaille(h.taille) + ' · ' + h.date.toLocaleTimeString('fr-FR') + '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation (appelée par crcdNav('sauvegardes'))
  // ═══════════════════════════════════════════════════════════════
  function sauvegardesCharger() {
    _majStats();
    _majHistorique();
  }

  // Expose globalement
  window.sauvegardesExporter = sauvegardesExporter;
  window.sauvegardesExporterTout = sauvegardesExporterTout;
  window.sauvegardesPrevisualiser = sauvegardesPrevisualiser;
  window.sauvegardesImporter = sauvegardesImporter;
  window.sauvegardesAnnulerImport = sauvegardesAnnulerImport;
  window.sauvegardesCharger = sauvegardesCharger;

})();
