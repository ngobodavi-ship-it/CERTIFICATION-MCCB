// ═══ Handler d'exécution étendu pour les nouvelles actions ═══
// (on override/étend le handler existant en injectant une logique supplémentaire
//  avant crcdFermerModal)
(function() {
  var _origConfirmer = window.crcdMaintConfirmer;
  window.crcdMaintConfirmer = function() {
    var txt = document.getElementById('crcd-f-maint-conf').value;
    if (txt !== 'SUPPRIMER') {
      alert('❌ Vous devez taper exactement SUPPRIMER en majuscules.');
      return;
    }

    // Nouvelles actions v73
    if (_crcdMaintAction === 'comptes_agents' || _crcdMaintAction === 'comptes_sup') {
      var role = (_crcdMaintAction === 'comptes_agents') ? 'agent' : 'superviseur';
      try {
        var comptes = typeof getComptes === 'function' ? getComptes() : [];
        var nbAvant = comptes.filter(function(c){ return c.role === role; }).length;
        var restants = comptes.filter(function(c){ return c.role !== role; });
        if (typeof sauverComptes === 'function') sauverComptes(restants);
        else localStorage.setItem(CLE_COMPTES, JSON.stringify(restants));
        if (typeof ajouterLog === 'function') try { ajouterLog('🛠 MAINTENANCE : ' + nbAvant + ' ' + role + ' supprimés'); } catch(e){}
        if (typeof toast === 'function') toast('✅ ' + nbAvant + ' ' + role + ' supprimé(s)', 'ok');
      } catch(e) {
        console.error('[RESET comptes]', e);
        if (typeof toast === 'function') toast('Erreur : ' + e.message, 'er');
      }
      _crcdMaintAction = null;
      crcdFermerModal('crcd-modal-maint');
      crcdChargerMaint();
      if (role === 'agent') crcdRenderAgents(); else crcdRenderSup();
      return;
    }

    if (_crcdMaintAction === 'reset_total') {
      try {
        // 1. Supprimer tous les agents + superviseurs (garder admin)
        var comptes = typeof getComptes === 'function' ? getComptes() : [];
        var nbAvant = comptes.length;
        var restants = comptes.filter(function(c){ return c.role === 'admin'; });
        if (typeof sauverComptes === 'function') sauverComptes(restants);
        else localStorage.setItem(CLE_COMPTES, JSON.stringify(restants));
        var nbComptesSupprimes = nbAvant - restants.length;

        // 2. Supprimer toutes les saisies GSM
        var gsm = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
        var nbSaisies = Array.isArray(gsm) ? gsm.length : 0;
        localStorage.removeItem(CLE_GSM);
        try {
          if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
            window.FB.remove(window.FB.ref(window.FB.db, 'gsm')).catch(function(e){console.warn(e);});
            window.FB.remove(window.FB.ref(window.FB.db, 'comptes')).catch(function(e){console.warn(e);});
            // Pousser le nouveau comptes (admin seul) sur Firebase
            if (typeof fbSauverComptes === 'function') fbSauverComptes(restants);
          }
        } catch(e){}

        // 3. Supprimer aussi les dossiers/dispatches en cours
        try { localStorage.removeItem(CLE_DOSSIERS); } catch(e){}
        try {
          if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
            window.FB.remove(window.FB.ref(window.FB.db, 'dossiers')).catch(function(e){console.warn(e);});
          }
        } catch(e){}

        if (typeof ajouterLog === 'function') {
          try { ajouterLog('☢ RESET COMPLET : ' + nbComptesSupprimes + ' comptes + ' + nbSaisies + ' saisies'); } catch(e){}
        }
        if (typeof toast === 'function') toast('✅ Reset complet : ' + nbComptesSupprimes + ' compte(s) + ' + nbSaisies + ' saisie(s) supprimé(s)', 'ok');
      } catch(e) {
        console.error('[RESET TOTAL]', e);
        if (typeof toast === 'function') toast('Erreur : ' + e.message, 'er');
      }
      _crcdMaintAction = null;
      crcdFermerModal('crcd-modal-maint');
      crcdChargerMaint();
      crcdRenderAgents();
      crcdRenderSup();
      return;
    }

    // Actions existantes (captures / saisies) : déléguer au handler original
    if (_origConfirmer) _origConfirmer.apply(this, arguments);
  };
})();

// ═════════════════════════════════════════════════════════════════
// ═ REPORTING (pour admin dans CAPTURE CRCD)
// ═════════════════════════════════════════════════════════════════

// Helpers date
function _crcdDateISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

// Sélection rapide d'une période prédéfinie (nomenclature identique setRepPeriode du superviseur)
function crcdRepPeriode(p) {
  var today = new Date();
  var debut, fin;
  switch(p) {
    case 'aujourdhui':
    case 'today':
      debut = new Date(today); fin = new Date(today); break;
    case 'hier':
      debut = new Date(today); debut.setDate(debut.getDate()-1);
      fin = new Date(debut); break;
    case 'semaine':
    case 'week':
      debut = new Date(today);
      var jour = debut.getDay();
      var diff = (jour === 0 ? -6 : 1 - jour);
      debut.setDate(debut.getDate() + diff);
      fin = new Date(debut); fin.setDate(fin.getDate()+6);
      break;
    case 'semaine_prec':
      debut = new Date(today);
      var jour2 = debut.getDay();
      var diff2 = (jour2 === 0 ? -6 : 1 - jour2);
      debut.setDate(debut.getDate() + diff2 - 7);
      fin = new Date(debut); fin.setDate(fin.getDate()+6);
      break;
    case 'mois':
    case 'month':
      debut = new Date(today.getFullYear(), today.getMonth(), 1);
      fin = new Date(today.getFullYear(), today.getMonth()+1, 0);
      break;
    case 'mois_prec':
      debut = new Date(today.getFullYear(), today.getMonth()-1, 1);
      fin = new Date(today.getFullYear(), today.getMonth(), 0);
      break;
    case '30j':
      fin = new Date(today);
      debut = new Date(today); debut.setDate(debut.getDate()-29);
      break;
    default:
      return;
  }
  var d1 = _crcdDateISO(debut), d2 = _crcdDateISO(fin);
  document.getElementById('crcd-rep-date-debut').value = d1;
  document.getElementById('crcd-rep-date-fin').value   = d2;
  crcdMajLabelRep();
}

// Mise à jour du label jaune de période (équivalent majLabelReporting superviseur)
function crcdMajLabelRep() {
  var d1 = document.getElementById('crcd-rep-date-debut').value;
  var d2 = document.getElementById('crcd-rep-date-fin').value;
  var lbl = document.getElementById('crcd-rep-periode-label');
  if (!lbl) return;
  if (!d1 || !d2) { lbl.style.display = 'none'; return; }
  function fmt(s){
    var p = s.split('-');
    return p.length === 3 ? p[2]+'/'+p[1]+'/'+p[0] : s;
  }
  var txt;
  if (d1 === d2) {
    txt = '📅 Journée du ' + fmt(d1);
  } else {
    txt = '📅 Du ' + fmt(d1) + ' au ' + fmt(d2);
  }
  lbl.textContent = txt;
  lbl.style.display = 'block';
}

// Exporter : délègue à la fonction existante exporterReporting() du superviseur
// Types : 'dossiers', 'gsm', 'tout', 'prod_agent', 'prod_global', 'heures_agents', 'rejets_acceptations'
function crcdRepExporter(type) {
  var d1 = document.getElementById('crcd-rep-date-debut').value;
  var d2 = document.getElementById('crcd-rep-date-fin').value;
  if (!d1 || !d2) { alert('⚠ Sélectionnez une période (du ... au ...)'); return; }
  if (d2 < d1) { alert('⚠ La date de fin doit être postérieure à la date de début'); return; }

  try {
    // Remplir les inputs de la vue reporting existante (rep-date-debut / rep-date-fin)
    var oldDeb = document.getElementById('rep-date-debut');
    var oldFin = document.getElementById('rep-date-fin');
    if (oldDeb) oldDeb.value = d1;
    if (oldFin) oldFin.value = d2;

    // Appeler la fonction d'export existante (celle du superviseur, qui gère tous les types)
    if (typeof exporterReporting === 'function') {
      exporterReporting(type);
    } else if (typeof exporterPeriodeAvecDates === 'function') {
      exporterPeriodeAvecDates(type, d1, d2);
    } else {
      alert('⚠ Fonction d\'export indisponible');
    }
  } catch(e) {
    console.error('[crcdRepExporter]', e);
    alert('❌ Erreur lors de l\'export : ' + e.message);
  }
}

// ═════════════════════════════════════════════════════════════════
// ═ ENREGISTREMENTS AUDIO (admin → Reporting → section audio)
// ═════════════════════════════════════════════════════════════════

async function crcdAudioRafraichir() {
  var statsEl = document.getElementById('crcd-audio-stats');
  var listeEl = document.getElementById('crcd-audio-liste');
  if (!statsEl || !listeEl) return;
  statsEl.innerHTML = '⏳ Chargement…';
  listeEl.innerHTML = '';

  var enregs = [];

  // 1. Firebase
  try {
    if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbGet === 'function') {
      var fbData = await fbGet('audio_records');
      if (fbData && typeof fbData === 'object') {
        Object.values(fbData).forEach(function(e){ if (e && e.id) enregs.push(e); });
      }
    }
  } catch(e) { console.warn('[AUDIO] Lecture Firebase KO:', e); }

  // 2. localStorage (fallback)
  try {
    var locals = JSON.parse(localStorage.getItem('mcc_audio_records') || '[]');
    if (Array.isArray(locals)) {
      locals.forEach(function(e){
        // Ajouter seulement si pas déjà présent depuis Firebase
        if (e && e.id && !enregs.find(function(x){ return x.id === e.id; })) {
          enregs.push(e);
        }
      });
    }
  } catch(e){}

  // Tri récent d'abord
  enregs.sort(function(a, b){ return (b.ts || 0) - (a.ts || 0); });

  // Stats
  var tot = enregs.length;
  var dureeTot = enregs.reduce(function(s, e){ return s + (e.duree_sec || 0); }, 0);
  var tailleTot = enregs.reduce(function(s, e){ return s + (e.taille_bytes || 0); }, 0);
  var mnSec = function(s){
    var m = Math.floor(s/60), ss = s%60;
    return m + 'min ' + String(ss).padStart(2,'0') + 's';
  };
  statsEl.innerHTML = '<strong>' + tot + '</strong> enregistrement(s) · Durée totale : <strong>' +
    mnSec(dureeTot) + '</strong> · Taille : <strong>' + (tailleTot / (1024*1024)).toFixed(2) + ' Mo</strong>';

  if (tot === 0) {
    listeEl.innerHTML = '<div style="padding:24px;text-align:center;color:#9ca3af;font-size:13px">Aucun enregistrement pour le moment.<br><small>Les audio des appels vidéo apparaîtront ici après les premiers appels.</small></div>';
    return;
  }

  listeEl.innerHTML = enregs.map(function(e){
    var dateFr = e.date || '—';
    if (e.date) {
      var p = e.date.split('-');
      if (p.length === 3) dateFr = p[2] + '/' + p[1] + '/' + p[0];
    }
    var duree = mnSec(e.duree_sec || 0);
    var taille = ((e.taille_bytes || 0) / (1024*1024)).toFixed(2) + ' Mo';
    var dossier = e.dossier_id ? ('Dossier #' + String(e.dossier_id).substring(0,8)) : '—';
    var filename = 'audio_' + (e.date || '') + '_' + (e.heure || '').replace(':','') +
                   '_' + (e.agent_terrain || 'terrain').replace(/\s/g,'') + '.webm';
    return '<div style="border-bottom:1px solid #f3f4f6;padding:12px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
      '<div style="flex:1;min-width:200px">' +
        '<div style="font-size:13px;font-weight:700;color:#1f2937">' +
          '🎙 ' + dateFr + ' à ' + (e.heure || '—') + ' · ' + duree +
        '</div>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:3px">' +
          '<strong>MC :</strong> ' + (e.agent_mc || '—') + ' ↔ <strong>Terrain :</strong> ' + (e.agent_terrain || '—') +
          ' · ' + taille + ' · ' + dossier +
        '</div>' +
      '</div>' +
      '<audio controls preload="none" style="height:30px;max-width:260px">' +
        '<source src="' + e.audio_data + '" type="' + (e.mime || 'audio/webm') + '">' +
      '</audio>' +
      '<a href="' + e.audio_data + '" download="' + filename + '" class="crcd-btn crcd-btn-outline-primary crcd-btn-sm" title="Télécharger">⬇</a>' +
      '<button class="crcd-btn crcd-btn-outline-danger crcd-btn-sm" onclick="crcdAudioSupprimer(\'' + e.id + '\')" title="Supprimer">🗑</button>' +
    '</div>';
  }).join('');
}

async function crcdAudioSupprimer(id) {
  if (!confirm('⚠ Supprimer définitivement cet enregistrement audio ?')) return;
  try {
    if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbRemove === 'function') {
      try { await fbRemove('audio_records/' + id); } catch(e){}
    }
    var locals = JSON.parse(localStorage.getItem('mcc_audio_records') || '[]');
    locals = locals.filter(function(e){ return e.id !== id; });
    localStorage.setItem('mcc_audio_records', JSON.stringify(locals));
    if (typeof ajouterLog === 'function') try { ajouterLog('🎙 Audio supprimé : ' + id); } catch(e){}
    if (typeof toast === 'function') toast('✅ Enregistrement supprimé', 'ok');
    crcdAudioRafraichir();
  } catch(e) {
    console.error(e);
    if (typeof toast === 'function') toast('❌ Erreur : ' + e.message, 'er');
  }
}

// ═════════════════════════════════════════════════════════════════
// ═ RAPPORT DES APPELS VIDÉO (superviseur + admin KYC BO)
// ═ Même logique, appelé avec prefix='sup' ou 'admkyc'
// ═════════════════════════════════════════════════════════════════

async function _rapportAppelsCharger() {
  var appels = [];

  // 1. Firebase
  try {
    if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbGet === 'function') {
      var fbData = await fbGet('appels_historique');
      if (fbData && typeof fbData === 'object') {
        Object.values(fbData).forEach(function(a){ if (a && a.id) appels.push(a); });
      }
    }
  } catch(e){ console.warn('[RAPPORT APPELS] FB:', e); }

  // 2. localStorage (merge)
  try {
    var locals = JSON.parse(localStorage.getItem('mcc_appels_historique') || '[]');
    if (Array.isArray(locals)) {
      locals.forEach(function(a){
        if (a && a.id && !appels.find(function(x){ return x.id === a.id; })) {
          appels.push(a);
        }
      });
    }
  } catch(e){}

  return appels;
}

// Récupère la période courante en fonction du panneau (sup / admkyc)
function _rapportAppelsPeriode(prefix) {
  var d1, d2;
  if (prefix === 'admkyc') {
    d1 = (document.getElementById('crcd-rep-date-debut') || {}).value || '';
    d2 = (document.getElementById('crcd-rep-date-fin')   || {}).value || '';
  } else {
    d1 = (document.getElementById('rep-date-debut') || {}).value || '';
    d2 = (document.getElementById('rep-date-fin')   || {}).value || '';
  }
  return { debut: d1, fin: d2 };
}

async function rapportAppelsRafraichir(prefix) {
  var contenuId = prefix + '-rapport-appels-contenu';
  var contenu = document.getElementById(contenuId);
  if (!contenu) return;

  contenu.innerHTML = '<div style="padding:20px;text-align:center;color:#6b7280;font-size:12px">⏳ Chargement du rapport…</div>';

  var periode = _rapportAppelsPeriode(prefix);
  var appels = await _rapportAppelsCharger();

  // Filtrer par période (si définie)
  if (periode.debut) {
    appels = appels.filter(function(a){ return (a.date || '') >= periode.debut; });
  }
  if (periode.fin) {
    appels = appels.filter(function(a){ return (a.date || '') <= periode.fin; });
  }

  if (appels.length === 0) {
    contenu.innerHTML = '<div style="padding:30px;text-align:center;color:#9ca3af;font-size:12px">📭 Aucun appel sur cette période.' +
      (periode.debut ? '<br><small>Période : ' + periode.debut + ' → ' + periode.fin + '</small>' : '') +
      '</div>';
    return;
  }

  // Calculs
  var total      = appels.length;
  var repondus   = appels.filter(function(a){ return a.statut === 'repondu'; });
  var rejetes    = appels.filter(function(a){ return a.statut === 'rejete'; }).length;
  var manques    = appels.filter(function(a){ return a.statut === 'manque'; }).length;
  var abandonnes = appels.filter(function(a){ return a.statut === 'abandonne' || a.statut === 'en_cours'; }).length;
  var nbRepondus = repondus.length;

  var tauxReponse = total > 0 ? Math.round((nbRepondus / total) * 100) : 0;
  var tauxRejet   = total > 0 ? Math.round((rejetes / total) * 100) : 0;

  var dureeTot = repondus.reduce(function(s, a){ return s + (a.duree_sec || 0); }, 0);
  var dureeMoy = nbRepondus > 0 ? Math.round(dureeTot / nbRepondus) : 0;

  var fmtDuree = function(sec){
    if (!sec) return '0s';
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    if (h > 0) return h + 'h ' + m + 'min';
    if (m > 0) return m + 'min ' + String(s).padStart(2,'0') + 's';
    return s + 's';
  };

  // Répartition par agent MC
  var parMc = {};
  appels.forEach(function(a){
    var k = a.agent_mc || '(inconnu)';
    if (!parMc[k]) parMc[k] = { total: 0, repondus: 0, rejetes: 0, manques: 0, abandonnes: 0, duree: 0 };
    parMc[k].total++;
    if (a.statut === 'repondu')   { parMc[k].repondus++; parMc[k].duree += (a.duree_sec || 0); }
    if (a.statut === 'rejete')    parMc[k].rejetes++;
    if (a.statut === 'manque')    parMc[k].manques++;
    if (a.statut === 'abandonne' || a.statut === 'en_cours') parMc[k].abandonnes++;
  });

  var lignesMc = Object.keys(parMc).sort(function(a,b){ return parMc[b].total - parMc[a].total; });

  // Rendu
  var html =
    '<!-- Cartes stats -->' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px">' +
      _rapportCarte('📞', 'Total appels',  total,         '#1A1A1A', '#fffbeb') +
      _rapportCarte('✅', 'Répondus',      nbRepondus + ' (' + tauxReponse + '%)', '#065f46', '#f0fdf4') +
      _rapportCarte('❌', 'Rejetés',       rejetes + ' (' + tauxRejet + '%)',      '#991b1b', '#fef2f2') +
      _rapportCarte('📵', 'Manqués',       manques,       '#9a3412', '#fff7ed') +
      _rapportCarte('🚫', 'Abandonnés',    abandonnes,    '#92400e', '#fffbeb') +
      _rapportCarte('⏱', 'Durée moyenne', fmtDuree(dureeMoy), '#1e40af', '#eff6ff') +
      _rapportCarte('🕐', 'Durée totale',  fmtDuree(dureeTot), '#4c1d95', '#f5f3ff') +
    '</div>';

  // Répartition par agent MC
  if (lignesMc.length > 0) {
    html += '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:10px">' +
      '<div style="padding:10px 14px;background:#f9fafb;border-bottom:1px solid #e5e7eb;font-size:12px;font-weight:700;color:#374151">👥 Répartition par agent MC</div>' +
      '<div style="max-height:300px;overflow-y:auto">' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
        '<thead><tr style="background:#f9fafb;color:#6b7280;font-size:10px;text-transform:uppercase;letter-spacing:.3px">' +
          '<th style="text-align:left;padding:8px 12px;border-bottom:1px solid #e5e7eb">Agent MC</th>' +
          '<th style="text-align:center;padding:8px 6px;border-bottom:1px solid #e5e7eb">Total</th>' +
          '<th style="text-align:center;padding:8px 6px;border-bottom:1px solid #e5e7eb">✅</th>' +
          '<th style="text-align:center;padding:8px 6px;border-bottom:1px solid #e5e7eb">❌</th>' +
          '<th style="text-align:center;padding:8px 6px;border-bottom:1px solid #e5e7eb">📵</th>' +
          '<th style="text-align:center;padding:8px 6px;border-bottom:1px solid #e5e7eb">Taux</th>' +
          '<th style="text-align:center;padding:8px 12px;border-bottom:1px solid #e5e7eb">Durée ⌀</th>' +
        '</tr></thead><tbody>';

    lignesMc.forEach(function(nom){
      var s = parMc[nom];
      var taux = s.total > 0 ? Math.round((s.repondus / s.total) * 100) : 0;
      var dureeM = s.repondus > 0 ? Math.round(s.duree / s.repondus) : 0;
      var tauxCouleur = taux >= 75 ? '#10b981' : (taux >= 50 ? '#f59e0b' : '#dc2626');
      html +=
        '<tr style="border-bottom:1px solid #f3f4f6">' +
          '<td style="padding:8px 12px;font-weight:600;color:#1A1A1A">' + nom + '</td>' +
          '<td style="text-align:center;padding:8px 6px;font-weight:700">' + s.total + '</td>' +
          '<td style="text-align:center;padding:8px 6px;color:#065f46;font-weight:600">' + s.repondus + '</td>' +
          '<td style="text-align:center;padding:8px 6px;color:#991b1b;font-weight:600">' + s.rejetes + '</td>' +
          '<td style="text-align:center;padding:8px 6px;color:#9a3412;font-weight:600">' + s.manques + '</td>' +
          '<td style="text-align:center;padding:8px 6px;font-weight:700;color:' + tauxCouleur + '">' + taux + '%</td>' +
          '<td style="text-align:center;padding:8px 12px;color:#6b7280">' + fmtDuree(dureeM) + '</td>' +
        '</tr>';
    });

    html += '</tbody></table></div></div>';
  }

  // Liste détaillée des appels (max 100 récents)
  appels.sort(function(a, b){ return (b.ts_debut || 0) - (a.ts_debut || 0); });
  var apercu = appels.slice(0, 100);

  html += '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">' +
    '<div style="padding:10px 14px;background:#f9fafb;border-bottom:1px solid #e5e7eb;font-size:12px;font-weight:700;color:#374151">' +
      '📋 Détail des ' + Math.min(100, appels.length) + ' derniers appels' +
      (appels.length > 100 ? ' (sur ' + appels.length + ' au total)' : '') +
    '</div>' +
    '<div style="max-height:400px;overflow-y:auto">' +
    '<table style="width:100%;border-collapse:collapse;font-size:11px">' +
      '<thead><tr style="background:#f9fafb;color:#6b7280;font-size:10px;text-transform:uppercase;letter-spacing:.3px;position:sticky;top:0">' +
        '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb">Date</th>' +
        '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb">Heure</th>' +
        '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb">MC</th>' +
        '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb">Terrain</th>' +
        '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb">N° MTN</th>' +
        '<th style="text-align:center;padding:8px 10px;border-bottom:1px solid #e5e7eb">Statut</th>' +
        '<th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e5e7eb">Durée</th>' +
      '</tr></thead><tbody>';

  var statutLabel = {
    'repondu':    { label: '✅ Répondu',    color: '#065f46', bg: '#f0fdf4' },
    'rejete':     { label: '❌ Rejeté',     color: '#991b1b', bg: '#fef2f2' },
    'manque':     { label: '📵 Manqué',     color: '#9a3412', bg: '#fff7ed' },
    'abandonne':  { label: '🚫 Abandonné',  color: '#92400e', bg: '#fffbeb' },
    'en_cours':   { label: '⏳ En cours',    color: '#1e40af', bg: '#eff6ff' }
  };

  apercu.forEach(function(a){
    var sl = statutLabel[a.statut] || { label: a.statut || '?', color: '#6b7280', bg: '#f3f4f6' };
    var dateFr = a.date || '—';
    if (a.date) {
      var p = a.date.split('-');
      if (p.length === 3) dateFr = p[2] + '/' + p[1] + '/' + p[0];
    }
    html += '<tr style="border-bottom:1px solid #f3f4f6">' +
      '<td style="padding:6px 10px">' + dateFr + '</td>' +
      '<td style="padding:6px 10px">' + (a.heure || '—') + '</td>' +
      '<td style="padding:6px 10px;font-weight:600">' + (a.agent_mc || '—') + '</td>' +
      '<td style="padding:6px 10px">' + (a.agent_terrain || '—') + '</td>' +
      '<td style="padding:6px 10px;font-family:monospace;font-size:10px">' + (a.numero_mtn || '—') + '</td>' +
      '<td style="text-align:center;padding:6px 10px"><span style="display:inline-block;padding:2px 8px;border-radius:9px;font-size:10px;font-weight:700;background:' + sl.bg + ';color:' + sl.color + '">' + sl.label + '</span></td>' +
      '<td style="text-align:right;padding:6px 10px;color:#6b7280">' + fmtDuree(a.duree_sec || 0) + '</td>' +
    '</tr>';
  });

  html += '</tbody></table></div></div>';

  contenu.innerHTML = html;
}

function _rapportCarte(icon, label, val, color, bg) {
  return '<div style="background:' + bg + ';border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px">' +
    '<div style="font-size:16px;margin-bottom:2px">' + icon + '</div>' +
    '<div style="font-size:9px;color:#6b7280;font-weight:700;text-transform:uppercase;letter-spacing:.3px">' + label + '</div>' +
    '<div style="font-size:16px;font-weight:800;color:' + color + ';margin-top:2px">' + val + '</div>' +
  '</div>';
}

async function rapportAppelsExporter(prefix) {
  var periode = _rapportAppelsPeriode(prefix);
  var appels = await _rapportAppelsCharger();
  if (periode.debut) appels = appels.filter(function(a){ return (a.date || '') >= periode.debut; });
  if (periode.fin)   appels = appels.filter(function(a){ return (a.date || '') <= periode.fin; });

  if (appels.length === 0) {
    alert('⚠ Aucun appel à exporter sur cette période');
    return;
  }

  try {
    // Feuille 1 : liste détaillée
    var detail = appels.map(function(a){
      return {
        'Date':         a.date || '',
        'Heure':        a.heure || '',
        'Agent MC':     a.agent_mc || '',
        'Agent Terrain':a.agent_terrain || '',
        'Numéro MTN':   a.numero_mtn || '',
        'Dossier':      a.dossier_id || '',
        'Statut':       a.statut || '',
        'Durée (sec)':  a.duree_sec || 0,
        'Durée':        (a.duree_sec || 0) > 0 ? Math.floor(a.duree_sec/60) + 'min ' + String(a.duree_sec%60).padStart(2,'0') + 's' : '—'
      };
    });

    // Feuille 2 : synthèse par agent MC
    var parMc = {};
    appels.forEach(function(a){
      var k = a.agent_mc || '(inconnu)';
      if (!parMc[k]) parMc[k] = { total: 0, repondus: 0, rejetes: 0, manques: 0, abandonnes: 0, duree: 0 };
      parMc[k].total++;
      if (a.statut === 'repondu') { parMc[k].repondus++; parMc[k].duree += (a.duree_sec || 0); }
      if (a.statut === 'rejete')    parMc[k].rejetes++;
      if (a.statut === 'manque')    parMc[k].manques++;
      if (a.statut === 'abandonne' || a.statut === 'en_cours') parMc[k].abandonnes++;
    });
    var synthese = Object.keys(parMc).map(function(nom){
      var s = parMc[nom];
      var taux = s.total > 0 ? Math.round((s.repondus / s.total) * 100) : 0;
      var dM = s.repondus > 0 ? Math.round(s.duree / s.repondus) : 0;
      return {
        'Agent MC':         nom,
        'Total':            s.total,
        'Répondus':         s.repondus,
        'Rejetés':          s.rejetes,
        'Manqués':          s.manques,
        'Abandonnés':       s.abandonnes,
        'Taux réponse %':   taux,
        'Durée totale (s)': s.duree,
        'Durée moyenne (s)': dM
      };
    });
    synthese.sort(function(a,b){ return b['Total'] - a['Total']; });

    if (typeof XLSX === 'undefined') { alert('⚠ Module Excel non chargé'); return; }
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(synthese), 'Synthèse par MC');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detail),   'Détail appels');
    var nom = 'rapport_appels_' + new Date().toISOString().substring(0,10) + '.xlsx';
    XLSX.writeFile(wb, nom);
    if (typeof toast === 'function') toast('✅ Rapport exporté', 'ok');
    if (typeof ajouterLog === 'function') try { ajouterLog('📞 Export rapport appels : ' + appels.length + ' appels'); } catch(e){}
  } catch(e) {
    console.error(e);
    alert('❌ Erreur export : ' + e.message);
  }
}

// ═══════════════════════════════════════════════════════════════════
// MODULE ÉCOUTE QUALITÉ LIVE : SUPPRIMÉ (fonctionnalité retirée)
// ═══════════════════════════════════════════════════════════════════
function ecouteRafraichir() { /* fonction retirée */ }
function ecouteLiveStop() { /* fonction retirée */ }

// ── Charger les lignes GSM dans le panel verrouillage ──────────
function chargerVerrouGSM() {
  var dateFiltree = document.getElementById('admin-verrou-date').value;
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var liste = dateFiltree
    ? tout.filter(function(g) { return g.date_creation === dateFiltree; })
    : tout;

  // Trier par date décroissante
  liste.sort(function(a, b) { return (b.date_creation||'').localeCompare(a.date_creation||''); });

  var tbody = document.getElementById('admin-verrou-tbody');
  var empty = document.getElementById('admin-verrou-empty');
  var countEl = document.getElementById('admin-verrou-count');
  var table = document.getElementById('admin-verrou-table');

  if (!liste.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    table.style.display = 'none';
    countEl.textContent = '';
    return;
  }

  empty.style.display = 'none';
  table.style.display = 'table';

  var todayStr = _dateLocale();
  var nbVerr = 0; var nbLibre = 0;

  tbody.innerHTML = liste.map(function(g) {
    var estDatePassee = g.date_creation && g.date_creation < todayStr;
    var estVerr = g.verrouille === true || (estDatePassee && g.verrouille !== false);
    if (estVerr) nbVerr++; else nbLibre++;

    var statutHtml = estVerr
      ? '<span style="display:inline-flex;align-items:center;gap:4px;background:#fee2e2;color:#dc2626;padding:2px 8px;border-radius:10px;font-size:10px;font-weight:700">🔒 Verrouillé</span>'
      : '<span style="display:inline-flex;align-items:center;gap:4px;background:#dcfce7;color:#16a34a;padding:2px 8px;border-radius:10px;font-size:10px;font-weight:700">🔓 Libre</span>';

    var btnHtml = estVerr
      ? '<button onclick="adminToggleVerrou(\'' + g.id + '\',false)" style="padding:4px 12px;border:none;border-radius:6px;background:#dcfce7;color:#16a34a;font-size:11px;font-weight:700;cursor:pointer">🔓 Déverrouiller</button>'
      : '<button onclick="adminToggleVerrou(\'' + g.id + '\',true)" style="padding:4px 12px;border:none;border-radius:6px;background:#fee2e2;color:#dc2626;font-size:11px;font-weight:700;cursor:pointer">🔒 Verrouiller</button>';

    return '<tr style="border-bottom:1px solid var(--bd)">'
      + '<td style="padding:8px 10px">' + statutHtml + '</td>'
      + '<td style="padding:8px 10px;font-size:11px;font-weight:600">' + (g.agent_ctrl||'—') + '</td>'
      + '<td style="padding:8px 10px;font-size:12px;font-weight:700">' + (g.numero||'—') + '</td>'
      + '<td style="padding:8px 10px;font-size:11px">' + (g.date_creation||'—') + '</td>'
      + '<td style="padding:8px 10px;font-size:11px">' + (g.action||'<span style="color:var(--muted)">—</span>') + '</td>'
      + '<td style="padding:8px 10px;text-align:center">' + btnHtml + '</td>'
      + '</tr>';
  }).join('');

  countEl.textContent = liste.length + ' ligne(s) — ' + nbVerr + ' verrouillée(s), ' + nbLibre + ' libre(s)';
}

// ── Verrouiller / déverrouiller une ligne depuis le panel admin ─
async function adminToggleVerrou(id, verrouiller) {
  await toggleVerrouGSM(id, verrouiller);
  chargerVerrouGSM(); // Rafraîchir le tableau
}

// ── Verrouiller / déverrouiller toutes les lignes filtrées ──────
async function adminVerrouTout(verrouiller) {
  var dateFiltree = document.getElementById('admin-verrou-date').value;
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var liste = dateFiltree
    ? tout.filter(function(g) { return g.date_creation === dateFiltree; })
    : tout;

  if (!liste.length) { toast('Aucune ligne à traiter', 'er'); return; }

  var nbTotal = liste.length;
  // Mettre à jour localStorage
  liste.forEach(function(g) { g.verrouille = verrouiller; });
  var updatedIds = liste.map(function(g) { return g.id; });
  tout.forEach(function(g) { if (updatedIds.includes(g.id)) g.verrouille = verrouiller; });
  localStorage.setItem(CLE_GSM, JSON.stringify(tout));

  // Mettre à jour Firebase
  var promises = liste.map(function(g) {
    return fbPatchGSM(g.id, { verrouille: verrouiller }).catch(function(){});
  });
  await Promise.all(promises);

  toast((verrouiller ? '🔒 ' : '🔓 ') + nbTotal + ' ligne(s) ' + (verrouiller ? 'verrouillées' : 'déverrouillées'), 'ok');
  chargerVerrouGSM();
}


// ── Module Captures : variables globales ──
var capFiltreRapideActuel = 'aujourd_hui';
var capPageActuelle = 1;
var capParPage = 50;
var capDerniereListeFiltree = [];
var capLightboxImages = [];
var capLightboxIndex = 0;

// Synchroniser la visibilité de tab-captures avec tab-perf
function _syncTabCaptures() {
  try {
    var tp = document.getElementById('tab-perf');
    var tc = document.getElementById('tab-captures');
    var tn = document.getElementById('tab-notes');
    var tpl = document.getElementById('tab-planning');
    var tdb = document.getElementById('tab-acq-dashboard');
    if (tp && tc) tc.style.display = tp.style.display;
    if (tp && tn) tn.style.display = tp.style.display;
    if (tp && tpl) tpl.style.display = tp.style.display;
    if (tp && tdb) tdb.style.display = tp.style.display;
  } catch(e){}
}
document.addEventListener('DOMContentLoaded', function(){
  setInterval(_syncTabCaptures, 300);
});

function afficherVue(vue, highlightFirst) {
  // 🛡 SÉCURITÉ : vérifier les habilitations du superviseur pour les vues restreintes
  if (typeof roleActif !== 'undefined' && roleActif === 'superviseur' &&
      typeof agentNom !== 'undefined' && agentNom &&
      typeof moduleEstActifSup === 'function') {
    var moduleRequis = null;
    if (vue === 'imp-notes')    moduleRequis = 'import_notes';
    if (vue === 'imp-planning') moduleRequis = 'gestion_planning';
    if (moduleRequis && !moduleEstActifSup(agentNom, moduleRequis)) {
      if (typeof toast === 'function') toast('🛡 Accès non autorisé à ce module', 'er');
      return;
    }
  }

  // Si on quitte la vue écoute, couper tout ce qui traîne
  if (typeof ecouteQuitter === 'function' && vue !== 'ecoute') {
    try { ecouteQuitter(); } catch(e){}
  }
  ['agent','sup','hist','gsm','gsm-sup','admin','perf','flux','reporting','ecoute','captures','notes','planning','acq-dashboard','imp-notes','imp-planning'].forEach(v => {
    const el = document.getElementById('vue-'+v);
    if (el) el.style.display = 'none';
    const t = document.getElementById('tab-'+v); if(t) t.classList.remove('active');
  });
  const cible = document.getElementById('vue-'+vue);
  if (cible) {
    if (vue === 'agent') cible.style.display = 'flex';
    else if (vue === 'admin') cible.style.display = 'flex';
    else cible.style.display = 'block';
  }
  const t = document.getElementById('tab-'+vue); if(t) t.classList.add('active');

  const statsBar = document.getElementById('stats-bar');
  const alerteBanner = document.getElementById('alerte-banner');
  const statsbarSearch = document.getElementById('statsbar-search');
  if (vue === 'agent') {
    if (statsBar) statsBar.style.display = 'flex';
    if (statsbarSearch) statsbarSearch.style.display = 'flex';
  } else {
    if (statsBar) statsBar.style.display = 'none';
    if (alerteBanner) alerteBanner.style.display = 'none';
    if (statsbarSearch) statsbarSearch.style.display = 'none';
    // Réinitialiser la recherche quand on quitte la file d'attente
    const si = document.getElementById('statsbar-search-inp');
    if (si) { si.value = ''; }
    rechercher('');
  }

  if (vue === 'sup') {
    chargerSuperviseur(); chargerPresence(); chargerListeTransfert();
    const today = _dateLocale();
    const dd = document.getElementById('exp-date-debut');
    const df = document.getElementById('exp-date-fin');
    if (dd && !dd.value) dd.value = today;
    if (df && !df.value) df.value = today;
    majLabelPeriode();
  }
  if (vue === 'hist') rechercherHist();
  if (vue === 'gsm') {
    if (cible) { cible.style.height = ''; cible.style.flex = ''; cible.style.display = 'block'; }
    _gsmFormInitSelects();
    // Date figée sur aujourd'hui
    var fd = document.getElementById('f-date'); if (fd) fd.value = _dateLocale();
    chargerGSMCRCD();
  }
  if (vue === 'gsm-sup') {
    // Nouveau système Compilation GSM (basé sur Mes GSM et captures mais pour tous les agents)
    if (typeof gsupFiltreRapide === 'function') gsupFiltreRapide(gsupFiltreRapideActuel || 'aujourd_hui');
  }
  if (vue === 'imp-notes') {
    // Initialiser mois/année sur date courante
    var now = new Date();
    var sm = document.getElementById('impn-mois'); if (sm && !sm.dataset.init) { sm.value = now.getMonth()+1; sm.dataset.init = '1'; }
    var sa = document.getElementById('impn-annee'); if (sa && !sa.dataset.init) { sa.value = now.getFullYear(); sa.dataset.init = '1'; }
  }
  if (vue === 'imp-planning') {
    if (typeof impplAfficherSemaine === 'function') impplAfficherSemaine();
  }
  if (vue === 'admin') chargerAdmin();
  if (vue === 'ecoute') {
    if (typeof ecouteRafraichir === 'function') ecouteRafraichir();
  }
  if (vue === 'perf') chargerPerf();
  if (vue === 'acq-dashboard') { chargerDashboardCRCD(); }
  if (vue === 'captures') { capFiltreRapide(capFiltreRapideActuel || 'aujourd_hui'); }
  if (vue === 'notes') { chargerNotesQualite(); }
  if (vue === 'planning') { chargerPlanning(); }
  if (vue === 'flux') chargerFlux();
  if (vue === 'reporting') {
    const today = _dateLocale();
    const rd = document.getElementById('rep-date-debut');
    const rf = document.getElementById('rep-date-fin');
    if (rd && !rd.value) rd.value = today;
    if (rf && !rf.value) rf.value = today;
    majLabelReporting();
  }
}

