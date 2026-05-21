/* ═══════════════════════════════════════════════════════════════════
   MODULE : HABILITATIONS SUPERVISEUR (page admin)
   ═══════════════════════════════════════════════════════════════════
   Permet à l'admin de gérer finement les modules accessibles à chaque
   superviseur (11 modules configurables).

   Stockage : localStorage 'mcc_habilitations_sup'
   Format   : { matricule: { module1: true/false, module2: true/false, ... } }
   Sync     : Firebase /habilitations_sup/{matricule}
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  const CLE_HABIL = 'mcc_habilitations_sup';

  // ═══════════════════════════════════════════════════════════════
  // Définition des 13 modules superviseur configurables
  // ═══════════════════════════════════════════════════════════════
  const MODULES_SUP = [
    { id: 'alerte_retard',     icone: '🚨', titre: 'Bloc alerte retard',         desc: 'Dossiers dépassant le seuil + transfert d\'urgence' },
    { id: 'presence_agents',   icone: '👥', titre: 'Présence agents',            desc: 'Voir qui est en ligne / en pause' },
    { id: 'kpi_principaux',    icone: '📊', titre: 'KPI principaux',             desc: '6 cartes (Total, Acceptés, Rejetés, Attente, Tps moyen, Perf)' },
    { id: 'transfert_dossiers', icone: '🔀', titre: 'Transfert dossiers',         desc: 'Transférer un dossier vers un autre agent' },
    { id: 'recherche_sup',     icone: '🔍', titre: 'Recherche superviseur',      desc: 'Rechercher dans tous les dossiers' },
    { id: 'top_motifs',        icone: '📋', titre: 'TOP motifs de rejet',        desc: 'Statistiques des motifs de rejet' },
    { id: 'top_usernames',     icone: '👤', titre: 'TOP usernames',              desc: 'Statistiques par username (acquisition)' },
    { id: 'reporting_gsm',     icone: '📊', titre: 'Reporting / Compilation GSM', desc: 'Rapports détaillés des saisies GSM' },
    { id: 'rapports_prod',     icone: '📈', titre: 'Rapports de production',     desc: 'Par agent / global / horaire' },
    { id: 'rapports_acquisi',  icone: '🌍', titre: 'Rapports Acquisition',       desc: 'Par username / zone / fonction' },
    { id: 'messagerie',        icone: '💬', titre: 'Messagerie',                 desc: 'Envoyer des messages aux agents' },
    { id: 'import_notes',      icone: '⭐', titre: 'Import Notes qualité',       desc: 'Importer les notes qualité (responsable qualité)' },
    { id: 'gestion_planning',  icone: '🗓', titre: 'Gestion du planning',        desc: 'Gérer le planning des agents (planificateur)' }
  ];

  // Habilitations par défaut : tout activé (rétro-compatibilité avec sup existants)
  function _habilitationsParDefaut() {
    var def = {};
    MODULES_SUP.forEach(function(m){ def[m.id] = true; });
    return def;
  }

  // ═══════════════════════════════════════════════════════════════
  // Lecture / écriture stockage
  // ═══════════════════════════════════════════════════════════════
  function _lireHabilitations() {
    try {
      var h = JSON.parse(localStorage.getItem(CLE_HABIL) || '{}');
      return (h && typeof h === 'object') ? h : {};
    } catch(e) { return {}; }
  }

  function _ecrireHabilitations(h) {
    localStorage.setItem(CLE_HABIL, JSON.stringify(h));
    // 🔥 Sync Firebase
    if (typeof fbSauverConfig === 'function') {
      fbSauverConfig('habilitations_sup', h).catch(function(e){ console.warn('fb habilitations', e); });
    }
  }

  // Récupérer les habilitations d'un superviseur (avec fallback par défaut)
  function getHabilitationsSup(matricule) {
    if (!matricule) return _habilitationsParDefaut();
    var h = _lireHabilitations();
    if (!h[matricule]) return _habilitationsParDefaut();
    // S'assurer que tous les modules sont présents (rétro-compat)
    var result = _habilitationsParDefaut();
    MODULES_SUP.forEach(function(m){
      if (h[matricule].hasOwnProperty(m.id)) result[m.id] = !!h[matricule][m.id];
    });
    return result;
  }

  // Vérifier si un module spécifique est actif
  function moduleEstActif(matricule, moduleId) {
    var h = getHabilitationsSup(matricule);
    return h[moduleId] !== false; // True par défaut
  }

  // Modifier une habilitation
  function _setHabilitation(matricule, moduleId, valeur) {
    var h = _lireHabilitations();
    if (!h[matricule]) h[matricule] = _habilitationsParDefaut();
    h[matricule][moduleId] = !!valeur;
    _ecrireHabilitations(h);
  }

  // ═══════════════════════════════════════════════════════════════
  // Récupérer la liste des superviseurs depuis les comptes
  // ═══════════════════════════════════════════════════════════════
  function _getSuperviseurs() {
    try {
      var comptes = JSON.parse(localStorage.getItem('mcc_comptes') || '[]');
      if (!Array.isArray(comptes)) return [];
      return comptes.filter(function(c){ return c.role === 'superviseur'; })
        .sort(function(a,b){
          return (a.nom_famille || a.nom || '').localeCompare(b.nom_famille || b.nom || '', 'fr');
        });
    } catch(e) { return []; }
  }

  // ═══════════════════════════════════════════════════════════════
  // Mise à jour des stats
  // ═══════════════════════════════════════════════════════════════
  function _majStats(superviseurs) {
    var nbTotal = superviseurs.length;
    var nbComplet = 0, nbPartiel = 0;

    superviseurs.forEach(function(sup) {
      var h = getHabilitationsSup(sup.matricule);
      var tousActifs = MODULES_SUP.every(function(m){ return h[m.id] === true; });
      if (tousActifs) nbComplet++;
      else nbPartiel++;
    });

    var el;
    el = document.getElementById('habil-stat-total');   if (el) el.textContent = nbTotal;
    el = document.getElementById('habil-stat-complet'); if (el) el.textContent = nbComplet;
    el = document.getElementById('habil-stat-partiel'); if (el) el.textContent = nbPartiel;
  }

  // ═══════════════════════════════════════════════════════════════
  // Render principal
  // ═══════════════════════════════════════════════════════════════
  function habilRender() {
    var conteneur = document.getElementById('habil-liste');
    if (!conteneur) return;

    var sups = _getSuperviseurs();

    // Filtre recherche
    var searchEl = document.getElementById('habil-search');
    var q = searchEl ? (searchEl.value || '').toLowerCase().trim() : '';
    var sups_filtres = q ? sups.filter(function(s){
      return (s.nom_famille || s.nom || '').toLowerCase().indexOf(q) >= 0
          || (s.prenom || '').toLowerCase().indexOf(q) >= 0
          || (s.matricule || '').toLowerCase().indexOf(q) >= 0;
    }) : sups;

    _majStats(sups);

    if (sups_filtres.length === 0) {
      conteneur.innerHTML = '<div style="background:#fff;border-radius:12px;padding:30px;text-align:center;color:#6b7280;font-size:13px;border:1px solid #e5e7eb">' +
        (q ? 'Aucun superviseur trouvé pour "' + q + '"' : 'Aucun superviseur enregistré') +
        '</div>';
      return;
    }

    conteneur.innerHTML = sups_filtres.map(function(sup) {
      var matricule = sup.matricule || '';
      var matriculeEsc = matricule.replace(/'/g, "\\'");
      var nomComplet = (sup.nom_famille || sup.nom || '') + ' ' + (sup.prenom || '');
      var h = getHabilitationsSup(matricule);
      var nbActifs = MODULES_SUP.filter(function(m){ return h[m.id]; }).length;
      var tousActifs = nbActifs === MODULES_SUP.length;
      var pourcent = Math.round((nbActifs / MODULES_SUP.length) * 100);
      var couleurBar = tousActifs ? '#16a34a' : (nbActifs >= 6 ? '#f59e0b' : '#dc2626');

      // En-tête de la carte
      var html = '<div style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.05)">';

      // Bandeau supérieur (info sup + bouton toggle)
      html += '<div style="display:flex;align-items:center;gap:14px;padding:14px 18px;background:linear-gradient(135deg,#f8fafc,#f1f5f9);border-bottom:1px solid #e5e7eb">' +
        '<div style="width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#1f3a68,#15294a);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0">' +
          (sup.prenom ? sup.prenom.charAt(0).toUpperCase() : '?') + (sup.nom_famille ? sup.nom_famille.charAt(0).toUpperCase() : (sup.nom ? sup.nom.charAt(0).toUpperCase() : '?')) +
        '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font-weight:800;color:#1A1A1A;font-size:14px;margin-bottom:2px">' + nomComplet.trim() + '</div>' +
          '<div style="font-size:11px;color:#6b7280">Matricule : <strong style="color:#1d4ed8;font-family:monospace">' + matricule + '</strong> · ' + (sup.email || 'pas d\'email') + '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">' +
          '<div style="font-size:12px;font-weight:700;color:' + couleurBar + '">' + nbActifs + ' / ' + MODULES_SUP.length + ' modules</div>' +
          '<div style="width:120px;height:6px;background:#e5e7eb;border-radius:3px;overflow:hidden">' +
            '<div style="height:100%;width:' + pourcent + '%;background:' + couleurBar + ';transition:width .3s"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

      // Boutons d'action rapide
      html += '<div style="padding:10px 18px;border-bottom:1px solid #f1f5f9;background:#fff;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button onclick="habilToggleTous(\'' + matriculeEsc + '\', true)" style="padding:6px 12px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer">✅ Tout activer</button>' +
        '<button onclick="habilToggleTous(\'' + matriculeEsc + '\', false)" style="padding:6px 12px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer">❌ Tout désactiver</button>' +
        '<button onclick="habilReset(\'' + matriculeEsc + '\')" style="padding:6px 12px;background:#fff;color:#1A1A1A;border:1px solid #e5e7eb;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer">↺ Réinitialiser</button>' +
      '</div>';

      // Grille des 11 modules
      html += '<div style="padding:14px 18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px">';

      MODULES_SUP.forEach(function(mod) {
        var actif = h[mod.id] === true;
        html += '<label style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:' + (actif ? '#f0fdf4' : '#fef2f2') + ';border:1px solid ' + (actif ? '#bbf7d0' : '#fecaca') + ';border-radius:8px;cursor:pointer;transition:all .2s">' +
          '<input type="checkbox" ' + (actif ? 'checked' : '') + ' onchange="habilToggleModule(\'' + matriculeEsc + '\', \'' + mod.id + '\', this.checked)" style="margin-top:2px;width:18px;height:18px;cursor:pointer;flex-shrink:0">' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font-weight:700;color:#1A1A1A;font-size:12px;margin-bottom:2px">' + mod.icone + ' ' + mod.titre + '</div>' +
            '<div style="font-size:11px;color:#6b7280;line-height:1.4">' + mod.desc + '</div>' +
          '</div>' +
        '</label>';
      });

      html += '</div>';
      html += '</div>';
      return html;
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // Actions utilisateur
  // ═══════════════════════════════════════════════════════════════
  function habilToggleModule(matricule, moduleId, valeur) {
    _setHabilitation(matricule, moduleId, valeur);
    if (typeof ajouterLog === 'function') {
      ajouterLog('🛡 Habilitation ' + (valeur ? 'activée' : 'désactivée') + ' : ' + matricule + ' → ' + moduleId);
    }
    if (typeof toast === 'function') {
      var mod = MODULES_SUP.find(function(m){ return m.id === moduleId; });
      var libelle = mod ? mod.titre : moduleId;
      toast((valeur ? '✅ ' : '❌ ') + libelle + ' pour ' + matricule, valeur ? 'ok' : 'er');
    }
    habilRender();
  }

  function habilToggleTous(matricule, valeur) {
    var h = _lireHabilitations();
    if (!h[matricule]) h[matricule] = _habilitationsParDefaut();
    MODULES_SUP.forEach(function(m){ h[matricule][m.id] = !!valeur; });
    _ecrireHabilitations(h);
    if (typeof ajouterLog === 'function') {
      ajouterLog('🛡 ' + (valeur ? 'Tous modules activés' : 'Tous modules désactivés') + ' pour ' + matricule);
    }
    if (typeof toast === 'function') toast((valeur ? '✅ Tous activés' : '❌ Tous désactivés') + ' pour ' + matricule, 'ok');
    habilRender();
  }

  function habilReset(matricule) {
    if (!confirm('Réinitialiser les habilitations de ' + matricule + ' ?\n\nTous les modules seront ACTIVÉS (valeurs par défaut).')) return;
    var h = _lireHabilitations();
    delete h[matricule]; // Suppression = retour aux défauts (tout activé)
    _ecrireHabilitations(h);
    if (typeof ajouterLog === 'function') ajouterLog('🛡 Habilitations réinitialisées pour ' + matricule);
    if (typeof toast === 'function') toast('↺ Réinitialisé', 'ok');
    habilRender();
  }

  function habilAppliquerPreset(preset) {
    var sups = _getSuperviseurs();
    if (!sups.length) {
      if (typeof toast === 'function') toast('Aucun superviseur', 'er');
      return;
    }
    var libelle = preset === 'complet' ? 'TOUS LES MODULES' : 'MODULES ESSENTIELS UNIQUEMENT';
    if (!confirm('Appliquer "' + libelle + '" à TOUS les ' + sups.length + ' superviseurs ?\n\nCela écrasera leurs habilitations actuelles.')) return;

    var h = _lireHabilitations();
    sups.forEach(function(sup) {
      var matricule = sup.matricule;
      if (!matricule) return;
      h[matricule] = {};
      MODULES_SUP.forEach(function(m) {
        if (preset === 'complet') {
          h[matricule][m.id] = true;
        } else {
          // Préset "minimum" : seuls les modules essentiels
          var essentiels = ['kpi_principaux', 'presence_agents', 'alerte_retard'];
          h[matricule][m.id] = essentiels.indexOf(m.id) >= 0;
        }
      });
    });
    _ecrireHabilitations(h);
    if (typeof ajouterLog === 'function') ajouterLog('🛡 Préréglage "' + preset + '" appliqué à tous les superviseurs');
    if (typeof toast === 'function') toast('✅ Préréglage appliqué', 'ok');
    habilRender();
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation
  // ═══════════════════════════════════════════════════════════════
  function habilitationsCharger() {
    habilRender();
  }

  // ═══════════════════════════════════════════════════════════════
  // CÔTÉ SUPERVISEUR : appliquer les habilitations à l'écran
  // Cette fonction est appelée au chargement de la vue sup
  // et à chaque changement détecté
  // ═══════════════════════════════════════════════════════════════
  function appliquerHabilitationsSup() {
    // Ne s'applique QUE si on est un superviseur (pas admin)
    if (typeof roleActif === 'undefined' || roleActif !== 'superviseur') return;
    if (typeof agentNom === 'undefined' || !agentNom) return;

    var h = getHabilitationsSup(agentNom);

    // Mapping des modules aux éléments DOM
    var mapping = {
      'alerte_retard':      ['#sup-retard-bloc'],
      'presence_agents':    ['#presence-card', '#pause-alertes'],
      'kpi_principaux':     ['#vue-sup > .grid-4'],
      'transfert_dossiers': ['#vue-sup .card:has(#sup-transfert-liste)'],
      'recherche_sup':      ['#vue-sup #sup-recherche-bloc, #vue-sup #recherche-sup-bloc'],
      'top_motifs':         ['#vue-sup #top-motifs-bloc, #vue-sup #sup-top-motifs'],
      'top_usernames':      ['#vue-sup #top-usernames-bloc, #vue-sup #sup-top-usernames'],
      'reporting_gsm':      ['#vue-reporting, #vue-gsm-sup'],
      'rapports_prod':      ['#sup-rap-bloc-prod, #rapports-production-bloc'],
      'rapports_acquisi':   ['#sup-rap-bloc-acquisition, #rapports-acquisition-bloc'],
      'messagerie':         ['#sup-messagerie, .messagerie-superviseur'],
      // 🆕 Nouveaux modules : onglets dans la barre du portail
      'import_notes':       ['#tab-imp-notes'],
      'gestion_planning':   ['#tab-imp-planning']
    };

    Object.keys(mapping).forEach(function(modId) {
      var actif = h[modId] !== false; // par défaut activé
      var selectors = mapping[modId];
      selectors.forEach(function(sel) {
        try {
          document.querySelectorAll(sel).forEach(function(el) {
            if (!actif) {
              el.style.display = 'none';
              el.setAttribute('data-habil-bloque', modId);
            } else {
              if (el.getAttribute('data-habil-bloque') === modId) {
                el.style.display = '';
                el.removeAttribute('data-habil-bloque');
              }
            }
          });
        } catch(e) {
          // Sélecteur invalide → ignore
        }
      });
    });

    // Bloc spécial : messagerie (peut être un overlay)
    var msgBtns = document.querySelectorAll('[onclick*="ouvrirMessagerie"], [onclick*="afficherMessagerie"]');
    msgBtns.forEach(function(btn) {
      if (h.messagerie === false) {
        btn.style.display = 'none';
        btn.setAttribute('data-habil-bloque', 'messagerie');
      } else if (btn.getAttribute('data-habil-bloque') === 'messagerie') {
        btn.style.display = '';
        btn.removeAttribute('data-habil-bloque');
      }
    });
  }

  // Polling toutes les 5 secondes pour appliquer les changements en temps réel
  // (sans avoir besoin de listener Firebase compliqué)
  setInterval(function() {
    if (typeof roleActif !== 'undefined' && roleActif === 'superviseur') {
      appliquerHabilitationsSup();
    }
  }, 5000);

  // Expose globalement
  window.habilitationsCharger = habilitationsCharger;
  window.habilRender = habilRender;
  window.habilToggleModule = habilToggleModule;
  window.habilToggleTous = habilToggleTous;
  window.habilReset = habilReset;
  window.habilAppliquerPreset = habilAppliquerPreset;
  window.getHabilitationsSup = getHabilitationsSup;
  window.moduleEstActifSup = moduleEstActif;
  window.appliquerHabilitationsSup = appliquerHabilitationsSup;
  window.MODULES_SUP = MODULES_SUP;

})();
