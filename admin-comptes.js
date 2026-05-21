/* ══ NAVIGATION ══════════════════════════════════════════════ */
function adminNav(panel, btn) {
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.admin-nav-item').forEach(b => b.classList.remove('active'));
  var p = document.getElementById('admin-panel-' + panel);
  if (p) p.classList.add('active');
  if (btn) btn.classList.add('active');
  // Charger le panel verrouillage à l'ouverture
  if (panel === 'verrou') {
    document.getElementById('admin-verrou-date').value = _dateLocale();
    chargerVerrouGSM();
  }
  // Charger les stats du panel Maintenance à l'ouverture
  if (panel === 'maintenance') {
    maintChargerStats();
  }
}

// ═════════════════════════════════════════════════════════════════
// ══ PANEL MAINTENANCE — Zone sensible ═══════════════════════════
// ═════════════════════════════════════════════════════════════════

// Calculer et afficher les stats
function maintChargerStats() {
  try {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (!Array.isArray(gsm)) gsm = [];
    var nbSaisies = gsm.length;

    // Compter les captures
    var nbCaptures = 0;
    var tailleTotale = 0;
    gsm.forEach(function(g){
      var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
      nbCaptures += caps.length;
      caps.forEach(function(c){
        if (typeof c === 'string') tailleTotale += c.length;
      });
    });

    // Taille = approximation : chaque caractère base64 = ~0.75 octet après décodage
    var tailleMo = (tailleTotale * 0.75 / (1024 * 1024)).toFixed(2);

    // Ajouter la taille des autres données (dossiers, notes, planning)
    try {
      var dossiers = localStorage.getItem(CLE_DOSSIERS) || '';
      var notes = localStorage.getItem('mcc_notes_qualite') || '';
      var planning = localStorage.getItem('mcc_planning') || '';
      tailleMo = ((tailleTotale + dossiers.length + notes.length + planning.length) * 0.75 / (1024 * 1024)).toFixed(2);
    } catch(e){}

    var el1 = document.getElementById('maint-stat-saisies');
    var el2 = document.getElementById('maint-stat-captures');
    var el3 = document.getElementById('maint-stat-taille');
    if (el1) el1.textContent = nbSaisies;
    if (el2) el2.textContent = nbCaptures;
    if (el3) el3.textContent = tailleMo + ' Mo';
  } catch(e) {
    console.error('[maintChargerStats]', e);
  }
}

// ═══ Vider uniquement les captures (garder les saisies) ═══
function maintViderCaptures() {
  var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  if (!Array.isArray(gsm) || gsm.length === 0) {
    if (typeof toast === 'function') toast('⚠ Aucune saisie en base', 'er');
    return;
  }
  var nbCaps = 0;
  gsm.forEach(function(g){
    var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
    nbCaps += caps.length;
  });

  if (nbCaps === 0) {
    if (typeof toast === 'function') toast('⚠ Aucune capture à supprimer', 'er');
    return;
  }

  if (!confirm('⚠ ATTENTION — Confirmez la suppression de ' + nbCaps + ' capture(s) ?\n\n' +
               'Les ' + gsm.length + ' saisies Gross Add GSM seront conservées, mais toutes les images seront définitivement perdues.\n\n' +
               'Cette action est IRRÉVERSIBLE.')) return;

  // Retirer les captures de chaque ligne
  gsm.forEach(function(g){
    g.captures = [];
    delete g.capture;
    // Resync Firebase
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbSet === 'function' && g.id) {
        fbSet('gsm/' + g.id, g).catch(function(e){console.warn(e);});
      }
    } catch(e){}
  });
  localStorage.setItem(CLE_GSM, JSON.stringify(gsm));

  if (typeof ajouterLog === 'function') try { ajouterLog('🛠 MAINTENANCE : Suppression de ' + nbCaps + ' capture(s)'); } catch(e){}
  if (typeof toast === 'function') toast('✅ ' + nbCaps + ' capture(s) supprimée(s)', 'ok');
  maintChargerStats();
}

// ═══ Vider toutes les saisies GSM (+ captures) ═══
function maintViderSaisies() {
  var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  if (!Array.isArray(gsm) || gsm.length === 0) {
    if (typeof toast === 'function') toast('⚠ Aucune saisie à supprimer', 'er');
    return;
  }

  if (!confirm('⛔ ATTENTION CRITIQUE\n\n' +
               'Vous êtes sur le point de supprimer DÉFINITIVEMENT :\n' +
               '• ' + gsm.length + ' saisie(s) Gross Add GSM\n' +
               '• Toutes les captures associées\n\n' +
               'Les notes qualité, le planning, les utilisateurs et les champs dynamiques NE SERONT PAS touchés.\n\n' +
               'Cette action est IRRÉVERSIBLE. Continuer ?')) return;

  // Double confirmation
  var texte = prompt('Pour confirmer, tapez exactement : SUPPRIMER TOUT');
  if (texte !== 'SUPPRIMER TOUT') {
    if (typeof toast === 'function') toast('❌ Opération annulée', 'er');
    return;
  }

  var n = gsm.length;

  // Effacer localStorage
  localStorage.removeItem(CLE_GSM);

  // Effacer Firebase
  try {
    if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
      window.FB.remove(window.FB.ref(window.FB.db, 'gsm')).catch(function(e){console.warn(e);});
    }
  } catch(e){}

  if (typeof ajouterLog === 'function') try { ajouterLog('🛠 MAINTENANCE : Suppression de TOUTES les saisies (' + n + ')'); } catch(e){}
  if (typeof toast === 'function') toast('✅ ' + n + ' saisie(s) supprimée(s)', 'ok');
  maintChargerStats();
}

// ═════════════════════════════════════════════════════════════════
// ══ INTERFACE ADMIN "CAPTURE CRCD" (fidèle au système PHP) ══════
// ═════════════════════════════════════════════════════════════════

// ─── Afficher / Cacher l'interface CRCD ───────────────────────────
function crcdAfficher() {
  var appEl  = document.getElementById('app');
  var crcdEl = document.getElementById('crcd-app');
  if (!crcdEl) return;
  if (appEl) appEl.style.display = 'none';
  crcdEl.style.display = 'flex';

  // Nom affiché dans le header
  var u = typeof agentNom !== 'undefined' && agentNom ? agentNom : 'Administrateur';
  var nameEl = document.getElementById('crcd-user-name');
  if (nameEl) nameEl.textContent = u;

  // Restaurer l'état de la sidebar (mémorisé dans localStorage)
  try {
    if (localStorage.getItem('crcd_sidebar_collapsed') === '1') {
      crcdEl.classList.add('sidebar-collapsed');
    }
  } catch(e){}

  // Page par défaut : Tableau de bord
  var firstNav = document.querySelector('.crcd-nav-item.active') || document.querySelector('.crcd-nav-item');
  crcdNav('dashboard', firstNav);
}

function crcdCacher() {
  var crcdEl = document.getElementById('crcd-app');
  var appEl  = document.getElementById('app');
  if (crcdEl) crcdEl.style.display = 'none';
  if (appEl)  appEl.style.display  = 'flex';
}

// ─── Toggle sidebar (burger) ──────────────────────────────────────
function crcdToggleSidebar() {
  var app = document.getElementById('crcd-app');
  var sidebar = document.getElementById('crcd-admin-sidebar');
  if (!app) return;
  if (window.innerWidth <= 768) {
    // Mobile : faire glisser la sidebar depuis la gauche
    app.classList.toggle('sidebar-open');
  } else {
    // Desktop : plier/déplier la sidebar
    var estPlie = app.classList.toggle('sidebar-collapsed');
    // Synchroniser la classe directement sur la sidebar
    if (sidebar) {
      if (estPlie) sidebar.classList.add('collapsed');
      else sidebar.classList.remove('collapsed');
    }
    try { localStorage.setItem('crcd_sidebar_collapsed', estPlie ? '1' : '0'); } catch(e){}
  }
}

// ─── Restaurer l'état plié/déplié de la sidebar au chargement ─────
(function restaurerEtatSidebar(){
  try {
    var etat = localStorage.getItem('crcd_sidebar_collapsed');
    if (etat === '1') {
      document.addEventListener('DOMContentLoaded', function(){
        var app = document.getElementById('crcd-app');
        var sidebar = document.getElementById('crcd-admin-sidebar');
        if (app && window.innerWidth > 768) {
          app.classList.add('sidebar-collapsed');
          if (sidebar) sidebar.classList.add('collapsed');
        }
      });
    }
  } catch(e){}
})();

// ─── Navigation entre pages ───────────────────────────────────────
function crcdNav(page, btn) {
  document.querySelectorAll('.crcd-page').forEach(function(p){ p.classList.remove('active'); });
  document.querySelectorAll('.crcd-nav-item').forEach(function(b){ b.classList.remove('active'); });

  var cible = document.getElementById('crcd-page-' + page);
  if (cible) cible.classList.add('active');
  if (btn) btn.classList.add('active');
  else {
    var auto = document.querySelector('[data-crcd-page="' + page + '"]');
    if (auto) auto.classList.add('active');
  }

  // Charger les données spécifiques
  if (page === 'dashboard')    { crcdChargerDashboard(); }
  if (page === 'saisies')      { crcdRenderSaisies(); }
  if (page === 'recherche')    { if (typeof rechCapCharger === 'function') rechCapCharger(); }
  if (page === 'agents')       { crcdRenderAgents(); }
  if (page === 'superviseurs') { crcdRenderSup(); }
  if (page === 'admins')       { if (typeof adminsCharger === 'function') adminsCharger(); }
  if (page === 'habilitations'){ if (typeof habilitationsCharger === 'function') habilitationsCharger(); }
  if (page === 'securite')     { if (typeof secCharger === 'function') secCharger(); }
  if (page === 'presence')     { if (typeof crcdPresenceRafraichir === 'function') crcdPresenceRafraichir(); }
  if (page === 'sante')        { if (typeof santeCharger === 'function') santeCharger(); }
  if (page === 'logs')         { if (typeof logsCharger === 'function') logsCharger(); }
  if (page === 'sauvegardes')  { if (typeof sauvegardesCharger === 'function') sauvegardesCharger(); }
  if (page === 'parametres')   { if (typeof parametresCharger === 'function') parametresCharger(); }
  if (page === 'champs')       { crcdChampsCharger(); }
  if (page === 'maintenance')  { crcdChargerMaint(); }
  if (page === 'reporting') {
    // Si les champs sont vides, initialiser par défaut sur aujourd'hui
    var d1 = document.getElementById('crcd-rep-date-debut');
    var d2 = document.getElementById('crcd-rep-date-fin');
    if (d1 && !d1.value && d2 && !d2.value) { crcdRepPeriode('aujourdhui'); }
    else { crcdMajLabelRep(); }
    // Charger les enregistrements audio
    if (typeof crcdAudioRafraichir === 'function') {
      setTimeout(crcdAudioRafraichir, 100);
    }
  }

  // Fermer la sidebar mobile
  var app = document.getElementById('crcd-app');
  if (app && window.innerWidth <= 768) app.classList.remove('sidebar-open');
}

// ─── Fermer une modal ─────────────────────────────────────────────
function crcdFermerModal(id) {
  var m = document.getElementById(id);
  if (m) m.classList.remove('show');
}

// ═════════════════════════════════════════════════════════════════
// ═ TABLEAU DE BORD
// ═════════════════════════════════════════════════════════════════
function crcdChargerDashboard() {
  try {
    var comptes = typeof getComptes === 'function' ? getComptes() : [];
    var nbAgents = comptes.filter(function(c){ return c.role === 'agent'; }).length;
    var nbAgentsActifs = comptes.filter(function(c){ return c.role === 'agent' && c.actif !== false; }).length;
    var nbSup = comptes.filter(function(c){ return c.role === 'superviseur' && c.actif !== false; }).length;

    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (!Array.isArray(gsm)) gsm = [];
    var total = gsm.length;

    var today = _dateLocale ? _dateLocale() : new Date().toISOString().substring(0,10);
    var d7 = new Date(); d7.setDate(d7.getDate() - 7);
    var iso7 = d7.getFullYear() + '-' + String(d7.getMonth()+1).padStart(2,'0') + '-' + String(d7.getDate()).padStart(2,'0');
    var d30 = new Date(); d30.setDate(d30.getDate() - 30);
    var iso30 = d30.getFullYear() + '-' + String(d30.getMonth()+1).padStart(2,'0') + '-' + String(d30.getDate()).padStart(2,'0');

    var nbJour = gsm.filter(function(g){ return g.date_creation === today; }).length;
    var nbSem  = gsm.filter(function(g){ return g.date_creation && g.date_creation >= iso7; }).length;

    // Mois en cours
    var moisTxt = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    var now = new Date();
    var moisIso = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0');
    var nbMois = gsm.filter(function(g){ return g.date_creation && g.date_creation.substring(0,7) === moisIso; }).length;
    var moisLabel = moisTxt[now.getMonth()] + ' ' + now.getFullYear();

    document.getElementById('crcd-s-total').textContent   = total;
    document.getElementById('crcd-s-jour').textContent    = nbJour;
    document.getElementById('crcd-s-semaine').textContent = nbSem;
    document.getElementById('crcd-s-mois').textContent    = nbMois;
    var ml = document.getElementById('crcd-s-mois-label'); if (ml) ml.textContent = moisLabel;

    document.getElementById('crcd-s-agents-ratio').textContent = nbAgentsActifs + ' / ' + nbAgents;
    document.getElementById('crcd-s-sup').textContent = nbSup;
    var moy = (nbMois > 0 && nbAgentsActifs > 0) ? (nbMois / nbAgentsActifs).toFixed(1) : '0';
    document.getElementById('crcd-s-moy').textContent = moy;

    // TOP 10 agents du mois
    var parAgent = {};
    gsm.filter(function(g){ return g.date_creation && g.date_creation.substring(0,7) === moisIso; })
       .forEach(function(g){
          var a = g.agent_ctrl || '(inconnu)';
          parAgent[a] = (parAgent[a] || 0) + 1;
       });
    var top = Object.entries(parAgent).sort(function(a,b){ return b[1] - a[1]; }).slice(0,10);
    var topEl = document.getElementById('crcd-top10');
    if (topEl) {
      if (top.length === 0) {
        topEl.innerHTML = '<div style="padding:22px;color:#6c757d">Aucune saisie ce mois</div>';
      } else {
        topEl.innerHTML = '<table class="crcd-table"><thead><tr><th>#</th><th>Agent</th><th class="text-end">Saisies</th></tr></thead><tbody>' +
          top.map(function(t, i){
            return '<tr><td>' + (i+1) + '</td><td>' + t[0] + '</td><td class="text-end"><span class="crcd-badge-sm bg-primary">' + t[1] + '</span></td></tr>';
          }).join('') + '</tbody></table>';
      }
    }

    // Chart évolution 30j
    var evoMap = {};
    gsm.filter(function(g){ return g.date_creation && g.date_creation >= iso30; })
       .forEach(function(g){ evoMap[g.date_creation] = (evoMap[g.date_creation] || 0) + 1; });
    var evoDates = Object.keys(evoMap).sort();
    var evoLabels = evoDates.map(function(d){ return d.substring(8,10) + '/' + d.substring(5,7); });
    var evoVals = evoDates.map(function(d){ return evoMap[d]; });

    var canvas = document.getElementById('crcd-chart-evo');
    if (canvas && typeof Chart !== 'undefined') {
      if (window._crcdChartEvo) window._crcdChartEvo.destroy();
      window._crcdChartEvo = new Chart(canvas, {
        type: 'line',
        data: {
          labels: evoLabels,
          datasets: [{
            label: 'Saisies', data: evoVals,
            borderColor: '#1f3a68', backgroundColor: 'rgba(31,58,104,0.2)',
            fill: true, tension: 0.3, borderWidth: 2, pointRadius: 3
          }]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
      });
    }
  } catch(e) { console.error('[crcdChargerDashboard]', e); }
}

// ═════════════════════════════════════════════════════════════════
// ═ TOUTES LES SAISIES
// ═════════════════════════════════════════════════════════════════
function crcdRenderSaisies() {
  try {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (!Array.isArray(gsm)) gsm = [];

    var q  = (document.getElementById('crcd-saisies-search') || {}).value || '';
    var d1 = (document.getElementById('crcd-saisies-date-debut') || {}).value || '';
    var d2 = (document.getElementById('crcd-saisies-date-fin')   || {}).value || '';
    q = q.toLowerCase().trim();

    var liste = gsm.filter(function(g){
      if (d1 && (g.date_creation || '') < d1) return false;
      if (d2 && (g.date_creation || '') > d2) return false;
      if (q) {
        var s = ((g.agent_ctrl||'') + ' ' + (g.numero||'') + ' ' + (g.constat||'') + ' ' + (g.action||'')).toLowerCase();
        if (s.indexOf(q) < 0) return false;
      }
      return true;
    });

    // Tri récentes d'abord
    liste.sort(function(a,b){ return (b.date_creation||'').localeCompare(a.date_creation||''); });

    document.getElementById('crcd-saisies-count').textContent = liste.length;

    var tbody = document.getElementById('crcd-saisies-tbody');
    if (!tbody) return;
    if (liste.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center" style="color:#6c757d;padding:28px">Aucune saisie trouvée</td></tr>';
      return;
    }
    tbody.innerHTML = liste.slice(0, 200).map(function(g, i){
      var dateFr = '—';
      if (g.date_creation) {
        var p = g.date_creation.split('-');
        if (p.length === 3) dateFr = p[2] + '/' + p[1] + '/' + p[0];
      }
      var caps = Array.isArray(g.captures) ? g.captures.length : (g.capture ? 1 : 0);
      return '<tr>' +
        '<td>' + (i+1) + '</td>' +
        '<td><strong>' + (g.agent_ctrl || '—') + '</strong></td>' +
        '<td>' + (g.numero || '—') + '</td>' +
        '<td>' + dateFr + '</td>' +
        '<td>' + (g.constat || '—') + '</td>' +
        '<td>' + (g.action || '—') + '</td>' +
        '<td>' + (g.statut_final || '—') + '</td>' +
        '<td class="text-center">' + (caps > 0 ? '<span class="crcd-badge-sm bg-info">🖼 ' + caps + '</span>' : '<span style="color:#adb5bd">—</span>') + '</td>' +
      '</tr>';
    }).join('');
    if (liste.length > 200) {
      tbody.innerHTML += '<tr><td colspan="8" class="text-center" style="color:#6c757d;padding:16px;background:#f8f9fa">Affichage limité aux 200 premières saisies. Utilisez les filtres pour affiner.</td></tr>';
    }
  } catch(e){ console.error(e); }
}

// ═════════════════════════════════════════════════════════════════
// ═ GESTION AGENTS & SUPERVISEURS
// ═════════════════════════════════════════════════════════════════
function crcdRenderAgents() { crcdRenderComptes('agent'); }
function crcdRenderSup()    { crcdRenderComptes('superviseur'); }

function crcdGenererMatricule(nom, prenom, idSelf, dejaUtilises) {
  if (!nom || !prenom) return '';
  function sansAccents(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  var nomUp = sansAccents(nom).toUpperCase().replace(/[^A-Z0-9]/g, '');
  var prenomClean = sansAccents(prenom).replace(/[^A-Za-z]/g, '');
  var initiale = prenomClean.charAt(0).toUpperCase();
  if (!initiale || !nomUp) return '';
  var base = initiale + nomUp;

  if (!dejaUtilises) {
    var comptes = typeof getComptes === 'function' ? getComptes() : [];
    dejaUtilises = comptes
      .filter(function(c){ return c.id !== idSelf; })
      .map(function(c){ return (c.matricule || '').toUpperCase(); })
      .filter(Boolean);
  }
  if (dejaUtilises.indexOf(base) < 0) return base;
  var n = 2;
  while (dejaUtilises.indexOf(base + n) >= 0) n++;
  return base + n;
}

function crcdRegenererMatricules(role) {
  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var cible = comptes.filter(function(c){ return c.role === role; });
  if (cible.length === 0) { if (typeof toast === 'function') toast('Aucun ' + role + ' à traiter', 'er'); return; }
  var sansInfo = cible.filter(function(c){ return !(c.nom_famille || c.nom) || !c.prenom; });
  if (sansInfo.length > 0) {
    alert('⚠ Impossible : ' + sansInfo.length + ' compte(s) sans Nom/Prénom séparés.\nModifiez-les d\'abord.');
    return;
  }
  if (!confirm('Regénérer les matricules de ' + cible.length + ' ' + (role === 'agent' ? 'agent(s)' : 'superviseur(s)') + ' ?')) return;

  var dejaMat = comptes.filter(function(c){ return c.role !== role; })
    .map(function(c){ return (c.matricule || '').toUpperCase(); }).filter(Boolean);
  cible.sort(function(a, b){ return (a.nom_famille || a.nom || '').localeCompare(b.nom_famille || b.nom || '', 'fr'); });
  var nbOk = 0;
  cible.forEach(function(c){
    var m = crcdGenererMatricule(c.nom_famille || c.nom, c.prenom, c.id, dejaMat);
    if (m) { c.matricule = m; dejaMat.push(m); nbOk++; }
  });
  if (typeof sauverComptes === 'function') sauverComptes(comptes);
  else localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
  if (typeof ajouterLog === 'function') try { ajouterLog('🔄 Regénération matricules : ' + nbOk + ' ' + role); } catch(e){}
  if (typeof toast === 'function') toast('✅ ' + nbOk + ' matricule(s) regénéré(s)', 'ok');
  if (role === 'agent') crcdRenderAgents(); else crcdRenderSup();
}

function crcdRenderComptes(role) {
  try {
    var comptes = typeof getComptes === 'function' ? getComptes() : [];
    var filtres = comptes.filter(function(c){ return c.role === role; });
    filtres.sort(function(a, b){ return (a.nom_famille || a.nom || '').localeCompare(b.nom_famille || b.nom || '', 'fr'); });

    var searchEl = document.getElementById(role === 'agent' ? 'crcd-search-agents' : 'crcd-search-sup');
    var q = searchEl ? (searchEl.value || '').toLowerCase().trim() : '';
    if (q) {
      filtres = filtres.filter(function(c){
        return (c.nom_famille || c.nom || '').toLowerCase().indexOf(q) >= 0
            || (c.prenom || '').toLowerCase().indexOf(q) >= 0
            || (c.matricule || '').toLowerCase().indexOf(q) >= 0
            || (c.email || '').toLowerCase().indexOf(q) >= 0;
      });
    }

    var countEl = document.getElementById(role === 'agent' ? 'crcd-agents-count' : 'crcd-sup-count');
    if (countEl) countEl.textContent = filtres.length;

    var tbody = document.getElementById(role === 'agent' ? 'crcd-agents-tbody' : 'crcd-sup-tbody');
    if (!tbody) return;
    if (filtres.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center" style="color:#6c757d;padding:28px">Aucun ' + (role === 'agent' ? 'agent' : 'superviseur') + '.</td></tr>';
      return;
    }

    tbody.innerHTML = filtres.map(function(c){
      var matricule = c.matricule || '<span style="color:#dc3545">(manquant)</span>';
      var prenom   = c.prenom || '<span style="color:#adb5bd">—</span>';
      var nom      = c.nom_famille || c.nom || '—';
      var email    = c.email || '<span style="color:#adb5bd">—</span>';
      var actif    = c.actif !== false;
      return '<tr>' +
        '<td><strong>' + matricule + '</strong></td>' +
        '<td>' + nom + '</td>' +
        '<td>' + prenom + '</td>' +
        '<td>' + email + '</td>' +
        '<td><span class="crcd-badge-sm ' + (actif ? 'bg-success' : 'bg-secondary') + '">' + (actif ? 'actif' : 'inactif') + '</span></td>' +
        '<td class="text-end" style="white-space:nowrap">' +
          '<button class="crcd-btn crcd-btn-outline-primary crcd-btn-sm" onclick="crcdEditerCompte(\'' + c.id + '\')" title="Modifier">✏</button> ' +
          '<button class="crcd-btn crcd-btn-outline-danger crcd-btn-sm" onclick="crcdSupprimerCompte(\'' + c.id + '\')" title="Supprimer">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  } catch(e){ console.error('[crcdRenderComptes]', e); }
}

// ─── MODAL Créer / Éditer un compte ──────────────────────────────
function crcdOuvrirCompte(role) { crcdOuvrirModalCompte(null, role); }
function crcdEditerCompte(id)   { crcdOuvrirModalCompte(id, null); }

function crcdOuvrirModalCompte(id, forceRole) {
  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var compte  = id ? comptes.find(function(c){ return c.id === id; }) : null;
  var role    = compte ? compte.role : (forceRole || 'agent');
  var isEdit  = !!compte;

  var modal = document.getElementById('crcd-modal-compte');
  modal.dataset.id = id || '';
  modal.dataset.role = role;

  document.getElementById('crcd-modal-title').textContent =
    (isEdit ? '✏ Modifier ' : '＋ Créer ') + (role === 'agent' ? 'un agent' : 'un superviseur');

  document.getElementById('crcd-f-matricule').value = compte ? (compte.matricule || '') : '';
  document.getElementById('crcd-f-nom').value       = compte ? (compte.nom_famille || compte.nom || '') : '';
  document.getElementById('crcd-f-prenom').value    = compte ? (compte.prenom || '') : '';
  document.getElementById('crcd-f-email').value     = compte ? (compte.email || '') : '';
  document.getElementById('crcd-f-pwd').value       = '';

  // Label du mot de passe (édition = facultatif)
  var lbl = document.getElementById('crcd-f-pwd-label');
  if (lbl) lbl.innerHTML = isEdit
    ? 'Nouveau mot de passe <small>(laisser vide pour ne pas changer)</small>'
    : 'Mot de passe * <small>(min. 6 caractères)</small>';

  // Statut uniquement en édition
  var sg = document.getElementById('crcd-f-statut-group');
  if (sg) sg.style.display = isEdit ? 'block' : 'none';
  if (isEdit) document.getElementById('crcd-f-statut').value = (compte.actif === false) ? 'inactif' : 'actif';

  modal.classList.add('show');
  setTimeout(function(){ document.getElementById('crcd-f-nom').focus(); }, 50);
}

// Mise à jour auto du matricule pendant la saisie du formulaire
function crcdFormMajMat() {
  var modal = document.getElementById('crcd-modal-compte');
  var idSelf = (modal && modal.dataset.id) || null;
  var nom    = document.getElementById('crcd-f-nom').value.trim();
  var prenom = document.getElementById('crcd-f-prenom').value.trim();
  var matEl  = document.getElementById('crcd-f-matricule');
  if (!nom || !prenom) { matEl.value = ''; return; }
  matEl.value = crcdGenererMatricule(nom, prenom, idSelf);
}

function crcdEnregistrerCompte() {
  var modal = document.getElementById('crcd-modal-compte');
  var id   = modal.dataset.id || '';
  var role = modal.dataset.role || 'agent';

  var nom       = document.getElementById('crcd-f-nom').value.trim().toUpperCase();
  var prenom    = document.getElementById('crcd-f-prenom').value.trim();
  var matricule = document.getElementById('crcd-f-matricule').value.trim().toUpperCase();
  var email     = document.getElementById('crcd-f-email').value.trim();
  var pwd       = document.getElementById('crcd-f-pwd').value.trim();
  var statut    = (document.getElementById('crcd-f-statut') || {}).value || 'actif';

  if (!nom)    { alert('⚠ Nom obligatoire'); return; }
  if (!prenom) { alert('⚠ Prénom obligatoire'); return; }
  if (!matricule) { alert('⚠ Matricule non généré'); return; }
  if (!id && !pwd) { alert('⚠ Mot de passe obligatoire'); return; }
  if (pwd && pwd.length < 6) { alert('⚠ Le mot de passe doit faire au moins 6 caractères'); return; }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert('⚠ Format email invalide'); return; }

  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var matExist = comptes.find(function(c){ return (c.matricule || '').toUpperCase() === matricule && c.id !== id; });
  if (matExist) { alert('⚠ Ce matricule est déjà utilisé'); return; }

  if (id) {
    var idx = comptes.findIndex(function(c){ return c.id === id; });
    if (idx < 0) { alert('Compte introuvable'); return; }
    comptes[idx].nom_famille = nom;
    comptes[idx].prenom      = prenom;
    comptes[idx].matricule   = matricule;
    comptes[idx].email       = email;
    comptes[idx].actif       = (statut === 'actif');
    comptes[idx].nom         = matricule; // compatibilité login
    if (pwd) comptes[idx].code = pwd;
    if (typeof toast === 'function') toast('✅ Compte modifié', 'ok');
    if (typeof ajouterLog === 'function') try { ajouterLog('Modif compte ' + matricule); } catch(e){}
  } else {
    comptes.push({
      id: 'c' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      role: role,
      nom: matricule,
      nom_famille: nom,
      prenom: prenom,
      matricule: matricule,
      email: email,
      code: pwd,
      actif: true,
      cree_le: Date.now()
    });
    if (typeof toast === 'function') toast('✅ ' + (role === 'agent' ? 'Agent' : 'Superviseur') + ' créé', 'ok');
    if (typeof ajouterLog === 'function') try { ajouterLog('Création ' + role + ' : ' + matricule); } catch(e){}
  }

  if (typeof sauverComptes === 'function') sauverComptes(comptes);
  else localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
  crcdFermerModal('crcd-modal-compte');
  if (role === 'agent') crcdRenderAgents(); else crcdRenderSup();
}

function crcdSupprimerCompte(id) {
  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var compte  = comptes.find(function(c){ return c.id === id; });
  if (!compte) return;
  var nom = (compte.prenom || '') + ' ' + (compte.nom_famille || compte.nom || '');
  if (!confirm('⚠ Supprimer définitivement :\n\n' + nom.trim() + ' (' + (compte.matricule || '') + ') ?\n\nCette action est IRRÉVERSIBLE.')) return;
  try {
    var idx = comptes.findIndex(function(c){ return c.id === id; });
    if (idx < 0) return;
    var role = comptes[idx].role;
    comptes.splice(idx, 1);
    if (typeof sauverComptes === 'function') sauverComptes(comptes);
    else localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
    if (typeof ajouterLog === 'function') try { ajouterLog('Suppression ' + (compte.matricule || id)); } catch(e){}
    if (typeof toast === 'function') toast('✅ Compte supprimé', 'ok');
    if (role === 'agent') crcdRenderAgents(); else crcdRenderSup();
  } catch(e){ console.error(e); }
}

// ═════════════════════════════════════════════════════════════════
// ═ CHAMPS DYNAMIQUES (8 tables : constat, action, statut, ...)
// ═════════════════════════════════════════════════════════════════
var CRCD_CHAMPS = {
  constat:    { label:'Constats',            cle:'mcc_ref_constat' },
  action:     { label:'Actions',             cle:'mcc_ref_action' },
  statut:     { label:'Statuts',             cle:'mcc_ref_statut' },
  raison:     { label:'Raisons',             cle:'mcc_ref_raison' },
  piece:      { label:'Pièces',              cle:'mcc_ref_piece' },
  verbatim:   { label:'Verbatim',            cle:'mcc_ref_verbatim' },
  traitement: { label:'Traitements',         cle:'mcc_ref_traitement' },
  type_id:    { label:'Type Identification', cle:'mcc_ref_type_id' }
};
var CRCD_CHAMPS_ACTIVE = 'constat';

function crcdChampsLire(key) {
  try {
    var raw = localStorage.getItem(CRCD_CHAMPS[key].cle);
    if (!raw) {
      // Initialiser depuis GSM_LISTES global si possible
      if (typeof GSM_LISTES !== 'undefined' && GSM_LISTES[key]) {
        var items = GSM_LISTES[key]
          .filter(function(v){ return !v.startsWith('──'); })
          .map(function(v, i){ return { id:'r'+Date.now()+'_'+i, libelle:v, actif:true }; });
        localStorage.setItem(CRCD_CHAMPS[key].cle, JSON.stringify(items));
        return items;
      }
      return [];
    }
    var arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch(e){ return []; }
}

function crcdChampsEcrire(key, items) {
  localStorage.setItem(CRCD_CHAMPS[key].cle, JSON.stringify(items));
}

function crcdChampsCharger() {
  var tabs = document.getElementById('crcd-champs-tabs');
  if (!tabs) return;
  tabs.innerHTML = Object.keys(CRCD_CHAMPS).map(function(key){
    var items = crcdChampsLire(key);
    var actif = (key === CRCD_CHAMPS_ACTIVE) ? 'active' : '';
    return '<button class="crcd-tab ' + actif + '" onclick="crcdChampsSelect(\'' + key + '\')">'
      + CRCD_CHAMPS[key].label + ' <span class="crcd-badge-sm bg-secondary">' + items.length + '</span></button>';
  }).join('');
  crcdChampsRenderTable();
}

function crcdChampsSelect(key) {
  CRCD_CHAMPS_ACTIVE = key;
  crcdChampsCharger();
}

function crcdChampsRenderTable() {
  var key = CRCD_CHAMPS_ACTIVE;
  var items = crcdChampsLire(key);
  document.getElementById('crcd-champs-title').textContent = CRCD_CHAMPS[key].label;
  var tbody = document.getElementById('crcd-champs-tbody');
  if (items.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center" style="color:#6c757d;padding:28px">Aucune valeur</td></tr>';
    return;
  }
  tbody.innerHTML = items.map(function(it, i){
    var actif = it.actif !== false;
    return '<tr>' +
      '<td>' + (i+1) + '</td>' +
      '<td>' + (it.libelle || '') + '</td>' +
      '<td><span class="crcd-badge-sm ' + (actif ? 'bg-success' : 'bg-secondary') + '">' + (actif ? 'Actif' : 'Inactif') + '</span></td>' +
      '<td class="text-end" style="white-space:nowrap">' +
        '<button class="crcd-btn crcd-btn-outline-primary crcd-btn-sm" onclick="crcdChampsEditer(\'' + it.id + '\')" title="Modifier">✏</button> ' +
        '<button class="crcd-btn crcd-btn-outline-' + (actif ? 'warning' : 'success') + ' crcd-btn-sm" onclick="crcdChampsToggle(\'' + it.id + '\')" title="' + (actif ? 'Désactiver' : 'Activer') + '">' + (actif ? '🚫' : '👁') + '</button> ' +
        '<button class="crcd-btn crcd-btn-outline-danger crcd-btn-sm" onclick="crcdChampsSupprimer(\'' + it.id + '\')" title="Supprimer">🗑</button>' +
      '</td>' +
    '</tr>';
  }).join('');
}

function crcdChampsOuvrirAjout() {
  var m = document.getElementById('crcd-modal-champ');
  m.dataset.mode = 'create';
  m.dataset.id = '';
  document.getElementById('crcd-modal-champ-title').textContent = '＋ Ajouter dans « ' + CRCD_CHAMPS[CRCD_CHAMPS_ACTIVE].label + ' »';
  document.getElementById('crcd-f-champ-libelle').value = '';
  document.getElementById('crcd-f-champ-actif-grp').style.display = 'none';
  m.classList.add('show');
  setTimeout(function(){ document.getElementById('crcd-f-champ-libelle').focus(); }, 50);
}

function crcdChampsEditer(id) {
  var items = crcdChampsLire(CRCD_CHAMPS_ACTIVE);
  var it = items.find(function(x){ return x.id === id; });
  if (!it) return;
  var m = document.getElementById('crcd-modal-champ');
  m.dataset.mode = 'edit';
  m.dataset.id = id;
  document.getElementById('crcd-modal-champ-title').textContent = '✏ Modifier la valeur';
  document.getElementById('crcd-f-champ-libelle').value = it.libelle || '';
  document.getElementById('crcd-f-champ-actif-grp').style.display = 'flex';
  document.getElementById('crcd-f-champ-actif').checked = (it.actif !== false);
  m.classList.add('show');
}

function crcdChampsEnregistrer() {
  var m = document.getElementById('crcd-modal-champ');
  var libelle = document.getElementById('crcd-f-champ-libelle').value.trim();
  if (!libelle) { alert('⚠ Libellé obligatoire'); return; }
  var items = crcdChampsLire(CRCD_CHAMPS_ACTIVE);
  if (m.dataset.mode === 'create') {
    items.push({ id:'r'+Date.now()+Math.random().toString(36).substring(2,6), libelle:libelle, actif:true });
  } else {
    var idx = items.findIndex(function(x){ return x.id === m.dataset.id; });
    if (idx >= 0) {
      items[idx].libelle = libelle;
      items[idx].actif = document.getElementById('crcd-f-champ-actif').checked;
    }
  }
  crcdChampsEcrire(CRCD_CHAMPS_ACTIVE, items);
  if (typeof toast === 'function') toast('✅ Enregistré', 'ok');
  if (typeof ajouterLog === 'function') try { ajouterLog('Champ ' + CRCD_CHAMPS_ACTIVE + ' : ' + libelle); } catch(e){}
  crcdFermerModal('crcd-modal-champ');
  crcdChampsCharger();
}

function crcdChampsToggle(id) {
  var items = crcdChampsLire(CRCD_CHAMPS_ACTIVE);
  var idx = items.findIndex(function(x){ return x.id === id; });
  if (idx >= 0) {
    items[idx].actif = !(items[idx].actif !== false);
    crcdChampsEcrire(CRCD_CHAMPS_ACTIVE, items);
    if (typeof toast === 'function') toast('✅ Statut modifié', 'ok');
    crcdChampsRenderTable();
  }
}

function crcdChampsSupprimer(id) {
  var items = crcdChampsLire(CRCD_CHAMPS_ACTIVE);
  var it = items.find(function(x){ return x.id === id; });
  if (!it) return;
  if (!confirm('⚠ Supprimer définitivement « ' + it.libelle + ' » ?\n\nCette action est irréversible.')) return;
  items = items.filter(function(x){ return x.id !== id; });
  crcdChampsEcrire(CRCD_CHAMPS_ACTIVE, items);
  if (typeof toast === 'function') toast('✅ Supprimé', 'ok');
  crcdChampsCharger();
}

// ═════════════════════════════════════════════════════════════════
// ═ MAINTENANCE
// ═════════════════════════════════════════════════════════════════
function crcdChargerMaint() {
  try {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (!Array.isArray(gsm)) gsm = [];
    var nbSaisies = gsm.length;
    var nbCaps = 0, tailleTot = 0;
    gsm.forEach(function(g){
      var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
      nbCaps += caps.length;
      caps.forEach(function(c){ if (typeof c === 'string') tailleTot += c.length; });
    });
    var tailleMo = (tailleTot * 0.75 / (1024*1024)).toFixed(2);

    document.getElementById('crcd-maint-saisies').textContent  = nbSaisies;
    document.getElementById('crcd-maint-captures').textContent = nbCaps;
    document.getElementById('crcd-maint-taille').textContent   = tailleMo + ' Mo';

    // Compteurs agents/superviseurs pour les boutons de vidage
    var comptes = typeof getComptes === 'function' ? getComptes() : [];
    var nbAgents = comptes.filter(function(c){ return c.role === 'agent'; }).length;
    var nbSup    = comptes.filter(function(c){ return c.role === 'superviseur'; }).length;
    var ea = document.getElementById('crcd-maint-nb-agents'); if (ea) ea.textContent = nbAgents;
    var es = document.getElementById('crcd-maint-nb-sup');    if (es) es.textContent = nbSup;
  } catch(e){ console.error(e); }
}

var _crcdMaintAction = null;

function crcdMaintViderCaptures() {
  var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var nbCaps = 0;
  gsm.forEach(function(g){
    var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
    nbCaps += caps.length;
  });
  if (nbCaps === 0) { if (typeof toast === 'function') toast('Aucune capture à supprimer', 'er'); return; }
  _crcdMaintAction = 'captures';
  var m = document.getElementById('crcd-modal-maint');
  var h = document.getElementById('crcd-modal-maint-header');
  h.className = 'crcd-modal-header bg-warning';
  document.getElementById('crcd-modal-maint-title').innerHTML = '⚠ Confirmer : vider les captures';
  document.getElementById('crcd-modal-maint-msg').innerHTML = 'Vous allez supprimer <strong>' + nbCaps + '</strong> capture(s).<br>Les saisies seront conservées.';
  document.getElementById('crcd-f-maint-conf').value = '';
  document.getElementById('crcd-f-maint-btn').textContent = '🗑 Vider les captures';
  m.classList.add('show');
}

function crcdMaintViderSaisies() {
  var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  if (!Array.isArray(gsm) || gsm.length === 0) { if (typeof toast === 'function') toast('Aucune saisie à supprimer', 'er'); return; }
  _crcdMaintAction = 'saisies';
  var m = document.getElementById('crcd-modal-maint');
  var h = document.getElementById('crcd-modal-maint-header');
  h.className = 'crcd-modal-header bg-danger';
  document.getElementById('crcd-modal-maint-title').innerHTML = '💥 Confirmer : vider toutes les saisies';
  document.getElementById('crcd-modal-maint-msg').innerHTML = '<strong>⚠ ACTION IRRÉVERSIBLE</strong><br>Vous allez supprimer <strong>' + gsm.length + '</strong> saisie(s) et toutes les captures associées.';
  document.getElementById('crcd-f-maint-conf').value = '';
  document.getElementById('crcd-f-maint-btn').textContent = '⛔ Tout vider';
  m.classList.add('show');
}

function crcdMaintConfirmer() {
  var txt = document.getElementById('crcd-f-maint-conf').value;
  if (txt !== 'SUPPRIMER') {
    alert('❌ Vous devez taper exactement SUPPRIMER en majuscules.');
    return;
  }
  if (_crcdMaintAction === 'captures') {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    var nbCaps = 0;
    gsm.forEach(function(g){
      var c = Array.isArray(g.captures) ? g.captures.length : (g.capture ? 1 : 0);
      nbCaps += c;
      g.captures = [];
      delete g.capture;
      try {
        if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbSet === 'function' && g.id) {
          fbSet('gsm/' + g.id, g).catch(function(e){console.warn(e);});
        }
      } catch(e){}
    });
    localStorage.setItem(CLE_GSM, JSON.stringify(gsm));
    if (typeof ajouterLog === 'function') try { ajouterLog('🛠 MAINTENANCE : ' + nbCaps + ' captures supprimées'); } catch(e){}
    if (typeof toast === 'function') toast('✅ ' + nbCaps + ' capture(s) supprimée(s)', 'ok');
  } else if (_crcdMaintAction === 'saisies') {
    var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    var n = gsm.length;
    localStorage.removeItem(CLE_GSM);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
        window.FB.remove(window.FB.ref(window.FB.db, 'gsm')).catch(function(e){console.warn(e);});
      }
    } catch(e){}
    if (typeof ajouterLog === 'function') try { ajouterLog('🛠 MAINTENANCE : ' + n + ' saisies supprimées'); } catch(e){}
    if (typeof toast === 'function') toast('✅ ' + n + ' saisie(s) supprimée(s)', 'ok');
  }
  _crcdMaintAction = null;
  crcdFermerModal('crcd-modal-maint');
  crcdChargerMaint();
}

// ═══ Vider tous les comptes d'un rôle (agent ou superviseur) ═══
function crcdMaintViderComptes(role) {
  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var nb = comptes.filter(function(c){ return c.role === role; }).length;
  if (nb === 0) {
    if (typeof toast === 'function') toast('Aucun ' + role + ' à supprimer', 'er');
    return;
  }
  var libelle = (role === 'agent') ? 'agent(s)' : 'superviseur(s)';
  _crcdMaintAction = (role === 'agent') ? 'comptes_agents' : 'comptes_sup';
  var m = document.getElementById('crcd-modal-maint');
  var h = document.getElementById('crcd-modal-maint-header');
  h.className = 'crcd-modal-header bg-danger';
  document.getElementById('crcd-modal-maint-title').innerHTML =
    (role === 'agent' ? '👥' : '👤') + ' Confirmer : vider tous les ' + libelle;
  document.getElementById('crcd-modal-maint-msg').innerHTML =
    '<strong>⚠ ACTION IRRÉVERSIBLE</strong><br>Vous allez supprimer <strong>' + nb + '</strong> compte(s) ' + libelle + '.';
  document.getElementById('crcd-f-maint-conf').value = '';
  document.getElementById('crcd-f-maint-btn').textContent = '🗑 Vider les ' + libelle;
  m.classList.add('show');
}

// ═══ RESET COMPLET (agents + superviseurs + saisies + captures) ═══
function crcdMaintResetTotal() {
  var comptes = typeof getComptes === 'function' ? getComptes() : [];
  var nbA = comptes.filter(function(c){ return c.role === 'agent'; }).length;
  var nbS = comptes.filter(function(c){ return c.role === 'superviseur'; }).length;
  var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var nbG = Array.isArray(gsm) ? gsm.length : 0;

  _crcdMaintAction = 'reset_total';
  var m = document.getElementById('crcd-modal-maint');
  var h = document.getElementById('crcd-modal-maint-header');
  h.className = 'crcd-modal-header bg-danger';
  h.style.background = 'linear-gradient(90deg,#7f1d1d,#dc3545)';
  document.getElementById('crcd-modal-maint-title').innerHTML = '☢ Confirmer : RESET COMPLET';
  document.getElementById('crcd-modal-maint-msg').innerHTML =
    '<strong>⚠ ACTION ULTIME & IRRÉVERSIBLE</strong><br>' +
    'Vous allez supprimer en une seule fois :' +
    '<ul style="margin:8px 0 0 18px">' +
    '<li><strong>' + nbA + '</strong> compte(s) agent(s)</li>' +
    '<li><strong>' + nbS + '</strong> compte(s) superviseur(s)</li>' +
    '<li><strong>' + nbG + '</strong> saisie(s) Gross Add GSM</li>' +
    '<li>Toutes les captures associées</li>' +
    '</ul>';
  document.getElementById('crcd-f-maint-conf').value = '';
  document.getElementById('crcd-f-maint-btn').textContent = '☢ RESET COMPLET';
  m.classList.add('show');
}

