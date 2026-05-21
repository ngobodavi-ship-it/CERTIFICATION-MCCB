// ═══ IMPORT EXCEL NOTES QUALITE (admin) ═══
function importerNotesExcel() {
  var file = document.getElementById('imp-notes-file').files[0];
  if (!file) { showImpStatus('notes', 'Sélectionnez un fichier Excel', 'er'); return; }
  if (typeof XLSX === 'undefined') { showImpStatus('notes', 'Librairie XLSX non chargée', 'er'); return; }

  var moisEl  = document.getElementById('imp-notes-mois');
  var anneeEl = document.getElementById('imp-notes-annee');
  var mois  = moisEl  ? parseInt(moisEl.value)  : (new Date().getMonth() + 1);
  var annee = anneeEl ? parseInt(anneeEl.value) : (new Date().getFullYear());
  if (isNaN(mois) || mois < 1 || mois > 12) { showImpStatus('notes', 'Mois invalide', 'er'); return; }
  if (isNaN(annee) || annee < 2024 || annee > 2030) { showImpStatus('notes', 'Année invalide', 'er'); return; }

  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data = new Uint8Array(e.target.result);
      var wb = XLSX.read(data, {type:'array'});

      // ═══ Mapping des feuilles attendues → nom de campagne stocké ═══
      var campagnesMap = {
        'CAMPAGNE BO MTN':       'BO_MTN',
        'CAMPAGNE AIRTEL MONEY': 'AIRTEL_MONEY',
        'CAMPAGNE HVC COMBO':    'HVC_COMBO'
      };

      var notesExist = JSON.parse(localStorage.getItem('mcc_notes_qualite') || '[]');
      var totalAjout = 0, totalMaj = 0, totalErreurs = 0;
      var campagnesLues = [];

      Object.keys(campagnesMap).forEach(function(sheetName) {
        // Trouver la feuille (tolérer espaces/casse)
        var realSheetName = wb.SheetNames.find(function(sn){
          return sn.trim().toUpperCase() === sheetName.toUpperCase();
        });
        if (!realSheetName) return;

        var ws = wb.Sheets[realSheetName];
        var campagne = campagnesMap[sheetName];
        var isHvc = (campagne === 'HVC_COMBO');

        // Convertir en matrice (AOA) pour parcourir cellules par cellules
        var aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
        if (aoa.length < 5) return;

        // Indices de colonnes (0-indexés) :
        // Gauche (B–L) : B=1, C=2, D=3, E=4, F=5, G=6, H=7, I=8, J=9, K=10, L=11
        // Droite (N–X) : N=13, O=14, P=15, Q=16, R=17, S=18, T=19, U=20, V=21, W=22, X=23
        var cols = {
          g: {num:1, nom:2, statut:3, w1:4, w2:5, w3:6, w4:7, moy:8, quiz:9, tl:10, backup:11, com:11 /* L pour HVC */},
          d: {num:13,nom:14,statut:15,w1:16,w2:17,w3:18,w4:19,moy:20,quiz:21,tl:22,backup:23,com:23 /* X pour HVC */}
        };

        // Parcourir toutes les lignes
        for (var r = 0; r < aoa.length; r++) {
          var row = aoa[r] || [];

          ['g','d'].forEach(function(side){
            var c = cols[side];
            var nom    = String(row[c.nom]    || '').trim();
            var statut = String(row[c.statut] || '').trim();
            var num    = row[c.num];

            // Filtres : doit avoir un nom + statut qui ressemble à un statut agent
            if (!nom || nom.length < 3) return;
            if (!statut) return;
            // Rejeter lignes d'en-tête (NOM ET PRENOM, etc.)
            if (/^NOM\s*ET\s*PRENOM/i.test(nom)) return;
            if (/^Moyenne/i.test(nom)) return;
            // Le statut doit contenir CDD / PRESTATAIRE
            if (!/CDD|PRESTATAIRE/i.test(statut)) return;

            var equipe = side === 'g' ? 'Cleave' : 'Dandy';

            // Parseur de note : accepte 0..1, "1", "0.95", "Démission", "Malade", "N.E", "-"
            function parseNote(v) {
              if (v === null || v === undefined) return null;
              var s = String(v).trim();
              if (!s || s === '-' || s === '–') return null;
              // Valeurs textuelles spéciales
              if (/démission|demission/i.test(s)) return {special:'Démission'};
              if (/^malade$/i.test(s)) return {special:'Malade'};
              if (/permissionnaire/i.test(s)) return {special:'Permissionnaire'};
              if (/^N\.?E$/i.test(s)) return {special:'N.E'};
              if (/congé|conge/i.test(s))      return {special:'Congé'};
              // Numérique (gère le % aussi)
              var cleaned = s.replace('%','').replace(',','.').trim();
              var n = parseFloat(cleaned);
              if (isNaN(n)) return null;
              // Si > 1, on considère que c'est un %, on divise
              if (n > 1.01) n = n / 100;
              return {val: n};
            }

            function extract(col) {
              var p = parseNote(row[col]);
              if (!p) return {note:null, statut_w:null};
              if (p.special) return {note:null, statut_w:p.special};
              return {note:p.val, statut_w:null};
            }

            var w1 = extract(c.w1);
            var w2 = extract(c.w2);
            var w3 = extract(c.w3);
            var w4 = extract(c.w4);

            // Matricule/ID : basé sur nom normalisé (pas de matricule dans le fichier source)
            var matricule = nom.toUpperCase()
              .replace(/[^A-Z0-9 ]/g,'')
              .replace(/\s+/g,'_')
              .substring(0, 50);

            var id = matricule + '_' + annee + '_' + String(mois).padStart(2,'0') + '_' + campagne;

            var commentaire = isHvc ? String(row[c.com] || '').trim() : '';

            var note = {
              id: id,
              matricule: matricule,
              nom: nom,
              statut: statut,
              campagne: campagne,
              equipe: equipe,
              mois: mois,
              annee: annee,
              note_w1: w1.note,
              note_w2: w2.note,
              note_w3: w3.note,
              note_w4: w4.note,
              statut_w1: w1.statut_w,
              statut_w2: w2.statut_w,
              statut_w3: w3.statut_w,
              statut_w4: w4.statut_w,
              commentaire_w1: '',
              commentaire_w2: '',
              commentaire_w3: '',
              commentaire_w4: isHvc ? commentaire : '',
              tl: String(row[c.tl] || '').trim(),
              backup: String(row[c.backup] || '').trim(),
              imported_at: Date.now()
            };

            // Moyenne calculée (ignorer les valeurs null)
            var notes = [note.note_w1, note.note_w2, note.note_w3, note.note_w4].filter(function(n){ return n !== null && !isNaN(n); });
            note.moyenne = notes.length ? (notes.reduce(function(a,b){return a+b;},0) / notes.length) : null;

            var idx = notesExist.findIndex(function(n){ return n.id === note.id; });
            if (idx >= 0) { notesExist[idx] = note; totalMaj++; }
            else { notesExist.push(note); totalAjout++; }

            // 🔥 Firebase
            try { fbSet('notes_qualite/' + note.id, note).catch(function(e){console.warn(e);}); } catch(e){}
          });
        }

        campagnesLues.push(campagne);
      });

      if (campagnesLues.length === 0) {
        showImpStatus('notes', '❌ Aucune feuille reconnue. Feuilles attendues : CAMPAGNE BO MTN, CAMPAGNE AIRTEL MONEY, CAMPAGNE HVC COMBO', 'er');
        return;
      }

      localStorage.setItem('mcc_notes_qualite', JSON.stringify(notesExist));
      // Protection Firebase
      var nowTs3 = Date.now();
      localStorage.setItem('_mcc_last_notes_import', String(nowTs3));
      window._mccLastNotesImport = nowTs3;

      showImpStatus('notes',
        '✅ Import réussi — Campagnes : ' + campagnesLues.join(', ') +
        ' | ' + totalAjout + ' ajout(s), ' + totalMaj + ' mise(s) à jour' +
        ' (mois ' + mois + '/' + annee + ')', 'ok');
      try { ajouterLog('Import Notes qualité : ' + campagnesLues.join('+') + ' ' + mois + '/' + annee + ' (' + (totalAjout+totalMaj) + ' agents)'); } catch(e){}
      document.getElementById('imp-notes-file').value = '';
      chargerListeNotesAdmin();
    } catch(err) {
      console.error(err);
      showImpStatus('notes', '❌ Erreur : ' + err.message, 'er');
    }
  };
  reader.readAsArrayBuffer(file);
}

function showImpStatus(kind, msg, type) {
  var el = document.getElementById('imp-' + (kind === 'notes' ? 'notes' : 'pl') + '-status');
  if (!el) return;
  el.style.display = 'block';
  el.textContent = msg;
  if (type === 'ok') {
    el.style.background = '#d1e7dd'; el.style.color = '#0f5132'; el.style.border = '1px solid #badbcc';
  } else {
    el.style.background = '#f8d7da'; el.style.color = '#842029'; el.style.border = '1px solid #f5c2c7';
  }
}

function genererTemplateNotes() {
  if (typeof XLSX === 'undefined') { toast('XLSX non chargé', 'er'); return; }
  var wb = XLSX.utils.book_new();

  // Structure attendue : 2 colonnes parallèles (Cleave / Dandy) avec groupes par statut
  function makeSheet(titreG, titreD, isHvc) {
    var headers = ['N°','NOM ET PRENOM','STATUT','Tx W1','Tx W2','Tx W3','Tx W4','Moyenne','QUIZ','TL','Backup'];
    var data = [];
    // Ligne 1 vide
    data.push([]);
    // Ligne 2 titres
    var r2 = new Array(24).fill('');
    r2[1] = titreG; r2[13] = titreD;
    data.push(r2);
    // Ligne 3 vide
    data.push([]);
    // Ligne 4 vide
    data.push([]);
    // Ligne 5 : headers
    var r5 = new Array(24).fill('');
    for (var i=0; i<headers.length; i++) { r5[1+i] = headers[i]; r5[13+i] = headers[i]; }
    data.push(r5);
    // Groupe CDD (exemples)
    var exemples = [
      ['CDD','AIDOU LYLA',1,1,1,1,'Cleave','Amour','BILAYI Harvely Reine','Dandy','Amour'],
      ['CDD','BENDO TCHICK Sethi',1,1,1,1,'Cleave','Amour','EPIELE PAUL',1,1,0.95,1,'Dandy','Amour'],
      ['An. PRESTATAIRES','AMELE MIERE Dieu-Veille',1,1,1,1,'Cleave','Odilon','ELABE Blandine',1,1,1,1,'Dandy','Odilon']
    ];
    for (var k=0; k<exemples.length; k++) {
      var ex = exemples[k];
      var row = new Array(24).fill('');
      row[1] = k+1;
      row[2] = ex[1]; row[3] = ex[0];
      row[4] = ex[2] || ''; row[5] = ex[3] || ''; row[6] = ex[4] || ''; row[7] = ex[5] || '';
      row[10] = ex[6]; row[11] = ex[7];
      data.push(row);
    }
    return XLSX.utils.aoa_to_sheet(data);
  }

  XLSX.utils.book_append_sheet(wb, makeSheet('REPARTITION DES CRCD BO MTN - EQUIPE CLEAVE','REPARTITION DES CRCD BO MTN - EQUIPE DANDY', false), 'CAMPAGNE BO MTN');
  XLSX.utils.book_append_sheet(wb, makeSheet('REPARTITION DES CRCD BO AIRTEL MONEY - EQUIPE CLEAVE','REPARTITION DES CRCD BO AIRTEL MONEY - EQUIPE DANDY', false), 'CAMPAGNE AIRTEL MONEY');
  XLSX.utils.book_append_sheet(wb, makeSheet('REPARTITION DES CRCD BO HVC COMBO - EQUIPE CLEAVE','REPARTITION DES CRCD BO HVC COMBO - EQUIPE DANDY', true), 'CAMPAGNE HVC COMBO');

  XLSX.writeFile(wb, 'modele_notes_qualite.xlsx');
}

function chargerListeNotesAdmin() {
  var el = document.getElementById('imp-notes-liste');
  if (!el) return;
  var notes = JSON.parse(localStorage.getItem('mcc_notes_qualite') || '[]');
  if (notes.length === 0) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:#6c757d">Aucune note importée.</div>';
    return;
  }
  notes.sort(function(a,b){
    var d = (b.annee - a.annee) || (b.mois - a.mois);
    if (d !== 0) return d;
    return (a.nom || a.matricule || '').localeCompare(b.nom || b.matricule || '');
  });
  var limite = notes.slice(0, 200);
  var moisFr = ['','Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];
  var campFr = {'BO_MTN':'BO MTN','AIRTEL_MONEY':'Airtel Money','HVC_COMBO':'HVC Combo'};

  el.innerHTML = '<table style="width:100%;font-size:12px">' +
    '<thead><tr style="background:#e9ecef">' +
      '<th style="padding:6px 10px;text-align:left">Nom</th>' +
      '<th style="padding:6px 10px">Campagne</th>' +
      '<th style="padding:6px 10px">Équipe</th>' +
      '<th style="padding:6px 10px">Période</th>' +
      '<th style="padding:6px 10px">W1</th><th style="padding:6px 10px">W2</th>' +
      '<th style="padding:6px 10px">W3</th><th style="padding:6px 10px">W4</th>' +
      '<th style="padding:6px 10px">Moy.</th>' +
      '<th style="padding:6px 10px">TL</th>' +
    '</tr></thead>' +
    '<tbody>' + limite.map(function(n){
      var fmt = function(v, s){
        if (s) return '<span style="color:#dc3545;font-size:10px">'+s+'</span>';
        return (v===null||isNaN(v)||v===undefined) ? '<span style="color:#adb5bd">—</span>' : (v*100).toFixed(0)+'%';
      };
      var moy = n.moyenne;
      return '<tr style="border-top:1px solid #dee2e6">' +
        '<td style="padding:5px 10px;font-weight:600">' + (n.nom || n.matricule || '—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + (campFr[n.campagne] || n.campagne || '—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + (n.equipe || '—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + moisFr[n.mois] + ' ' + n.annee + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + fmt(n.note_w1, n.statut_w1) + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + fmt(n.note_w2, n.statut_w2) + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + fmt(n.note_w3, n.statut_w3) + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + fmt(n.note_w4, n.statut_w4) + '</td>' +
        '<td style="padding:5px 10px;text-align:center;font-weight:700;color:' + (moy == null ? '#6c757d' : moy>=0.95 ? '#198754' : moy>=0.90 ? '#d97706' : '#dc3545') + '">' + fmt(moy) + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + (n.tl || '—') + '</td>' +
      '</tr>';
    }).join('') + '</tbody></table>' +
    (notes.length > 200 ? '<div style="padding:8px;text-align:center;color:#6c757d;font-size:11px">… et ' + (notes.length - 200) + ' autres lignes (affichage limité)</div>' : '');
}


// ═══════════════════════════════════════════════════════════════════
// MODULE PLANNING (CRCD)
// ═══════════════════════════════════════════════════════════════════
var planningLundiCourant = null;

function _planningTrouverLundi(dateStr) {
  var d = new Date(dateStr);
  var day = d.getDay(); // 0=dim, 1=lun...
  var diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function _planningAddDays(iso, n) {
  var d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function planningNavSemaine(dir) {
  if (!planningLundiCourant) planningLundiCourant = _planningTrouverLundi(_dateLocale());
  planningLundiCourant = _planningAddDays(planningLundiCourant, dir * 7);
  chargerPlanning();
}

function chargerPlanning() {
  if (!planningLundiCourant) planningLundiCourant = _planningTrouverLundi(_dateLocale());
  var lundi = planningLundiCourant;
  var dimanche = _planningAddDays(lundi, 6);

  var moisFr = ['','Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  var joursFr = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];

  // Label
  var pl = lundi.split('-'), pd = dimanche.split('-');
  var lbl = document.getElementById('planning-semaine-label');
  if (lbl) {
    lbl.innerHTML = '📅 Semaine du <strong>' + pl[2] + '/' + pl[1] + '</strong> au <strong>' + pd[2] + '/' + pd[1] + '/' + pd[0] + '</strong>' +
      '<small>' + joursFr[new Date(lundi + 'T00:00:00').getDay()] + ' au ' + joursFr[new Date(dimanche + 'T00:00:00').getDay()] + '</small>';
  }

  var plans = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
  var monMatricule = (agentNom || '').trim().toLowerCase();

  var mesPlans = plans.filter(function(p){
    return (p.matricule||'').toLowerCase() === monMatricule &&
           (p.date||'') >= lundi && (p.date||'') <= dimanche;
  });

  // Stats
  var stats = { travail:0, repos:0, maladie:0, permission:0 };
  var parDate = {};
  mesPlans.forEach(function(p){
    var act = (p.activite||'').toLowerCase();
    if (!parDate[p.date]) parDate[p.date] = [];
    parDate[p.date].push(p);
    if (act.indexOf('free') !== -1 || act.indexOf('repos') !== -1 || act === 'off') stats.repos++;
    else if (act.indexOf('malad') !== -1) stats.maladie++;
    else if (act.indexOf('permiss') !== -1 || act.indexOf('congé') !== -1 || act.indexOf('conge') !== -1) stats.permission++;
    else stats.travail++;
  });

  // Affichage stats
  var statsBadge = document.getElementById('pl-stats-badge');
  var kpis = document.getElementById('planning-kpis');
  if (mesPlans.length > 0) {
    if (statsBadge) statsBadge.style.display = 'inline-flex';
    document.getElementById('pl-nb-shifts').textContent = mesPlans.length;
    if (kpis) kpis.style.display = 'grid';
    document.getElementById('pl-k-travail').textContent = stats.travail;
    document.getElementById('pl-k-repos').textContent = stats.repos;
    document.getElementById('pl-k-perm').textContent = stats.permission;
    document.getElementById('pl-k-mal').textContent = stats.maladie;
  } else {
    if (statsBadge) statsBadge.style.display = 'none';
    if (kpis) kpis.style.display = 'none';
  }

  // 7 cards de jours
  var content = document.getElementById('planning-content');
  var today = _dateLocale();
  var html = '';

  if (mesPlans.length === 0) {
    html = '<div class="card"><div class="bd" style="text-align:center;padding:40px 20px">' +
      '<div style="font-size:50px;color:#dee2e6;margin-bottom:12px">🗓</div>' +
      '<h4 style="color:#1f3a68;margin:0 0 8px">Aucun planning pour cette semaine</h4>' +
      '<p style="color:#6c757d;margin:0;font-size:13px">Les plannings seront disponibles après importation par votre superviseur.</p>' +
      '</div></div>';
  } else {
    html = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">';
    for (var i = 0; i < 7; i++) {
      var dateIso = _planningAddDays(lundi, i);
      var dow = new Date(dateIso + 'T00:00:00').getDay();
      var jourNom = joursFr[dow];
      var parts = dateIso.split('-');
      var dateFr = parts[2] + '/' + parts[1];
      var estAujourdhui = dateIso === today;
      var shifts = parDate[dateIso] || [];

      html += '<div class="card" style="margin-bottom:0' + (estAujourdhui ? ';border-color:#198754;border-width:2px' : '') + '">' +
        '<h style="padding:6px 10px;font-size:12px' + (estAujourdhui ? ';background:#d1e7dd;color:#0f5132' : '') + '">' +
        jourNom + ' ' + dateFr + (estAujourdhui ? ' ⭐' : '') +
        '</h>' +
        '<div class="bd" style="padding:8px;min-height:80px">';

      if (shifts.length === 0) {
        html += '<div style="text-align:center;color:#adb5bd;font-size:12px;padding:16px 0">—</div>';
      } else {
        shifts.forEach(function(s){
          var actBadge = _planningActiviteBadge(s.activite);
          html += '<div style="padding:6px;border-radius:5px;background:' + actBadge.bg + ';border-left:3px solid ' + actBadge.color + ';margin-bottom:6px">' +
            '<div style="font-weight:700;font-size:11px;color:' + actBadge.color + '">' + actBadge.icon + ' ' + (s.activite||'—') + '</div>' +
            '<div style="font-size:11px;color:#495057;margin-top:2px">🕒 ' + (s.heure_debut||'—') + ' — ' + (s.heure_fin||'—') + '</div>' +
            (s.lieu ? '<div style="font-size:10px;color:#6c757d;margin-top:2px">📍 ' + s.lieu + '</div>' : '') +
          '</div>';
        });
      }

      html += '</div></div>';
    }
    html += '</div>';
  }

  content.innerHTML = html;
}

function _planningActiviteBadge(activite) {
  var a = (activite||'').toLowerCase();
  if (a.indexOf('free') !== -1 || a.indexOf('repos') !== -1 || a === 'off') {
    return { color:'#198754', bg:'#d1e7dd', icon:'🟢' };
  }
  if (a.indexOf('malad') !== -1) {
    return { color:'#dc3545', bg:'#f8d7da', icon:'🔴' };
  }
  if (a.indexOf('permiss') !== -1 || a.indexOf('congé') !== -1 || a.indexOf('conge') !== -1) {
    return { color:'#f0a500', bg:'#fff3cd', icon:'🟡' };
  }
  if (a.indexOf('format') !== -1) {
    return { color:'#17a2b8', bg:'#cff4fc', icon:'📚' };
  }
  return { color:'#1f3a68', bg:'#cfe2ff', icon:'💼' };
}

// ═══ IMPORT EXCEL PLANNING (admin) ═══
function importerPlanningExcel() {
  var file = document.getElementById('imp-pl-file').files[0];
  if (!file) { showImpStatus('pl', 'Sélectionnez un fichier Excel', 'er'); return; }
  if (typeof XLSX === 'undefined') { showImpStatus('pl', 'Librairie XLSX non chargée', 'er'); return; }

  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data = new Uint8Array(e.target.result);
      var wb = XLSX.read(data, {type:'array', cellDates:true});

      // ═══ Trouver la feuille planning à importer ═══
      // Priorité : feuille dont le nom commence par "PLANNING DU" ou "PLANNING BO"
      // Si plusieurs, on prend la dernière (= semaine la plus récente)
      var candidats = wb.SheetNames.filter(function(sn){
        return /^PLANNING\s/i.test(sn.trim()) && !/LEGENDE|CRITERES|HEBDO/i.test(sn);
      });
      if (candidats.length === 0) {
        // fallback : prendre la 1ère feuille
        candidats = [wb.SheetNames[0]];
      }
      var sheetName = candidats[candidats.length - 1];  // dernière = plus récente
      var ws = wb.Sheets[sheetName];
      var aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});

      if (aoa.length < 5) { showImpStatus('pl', 'Feuille "' + sheetName + '" vide ou format invalide', 'er'); return; }

      // ═══ Trouver la ligne d'en-tête ═══
      // On cherche la ligne qui contient "Nom et prénoms" ou "NOM" en col A + "STATUT" en col B
      var headerRow = -1;
      for (var i = 0; i < Math.min(aoa.length, 10); i++) {
        var r = aoa[i] || [];
        var c0 = String(r[0] || '').trim().toLowerCase();
        var c1 = String(r[1] || '').trim().toLowerCase();
        if ((c0.indexOf('nom') >= 0) && (c1.indexOf('statut') >= 0)) {
          headerRow = i;
          break;
        }
      }
      if (headerRow < 0) { showImpStatus('pl', 'Ligne d\'en-tête introuvable (Nom et prénoms | STATUT | QUARTIER | ...)', 'er'); return; }

      // ═══ Extraire les 7 dates à partir de l'en-tête ═══
      var headerCells = aoa[headerRow] || [];
      var dates = [];  // tableau de 7 chaînes YYYY-MM-DD
      for (var j = 3; j < 3 + 7; j++) {
        var cellVal = headerCells[j];
        var dateStr = null;
        if (cellVal instanceof Date) {
          dateStr = cellVal.getFullYear() + '-' +
                    String(cellVal.getMonth()+1).padStart(2,'0') + '-' +
                    String(cellVal.getDate()).padStart(2,'0');
        } else if (typeof cellVal === 'number') {
          // Date Excel
          var d = new Date(Math.round((cellVal - 25569) * 86400 * 1000));
          dateStr = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
        } else if (typeof cellVal === 'string' && cellVal.trim()) {
          // Essayer de parser une chaîne de date
          var s = cellVal.trim();
          // Formats possibles : 2026-04-20, 20/04/2026, 20-04-2026
          var m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
          if (m) {
            dateStr = m[1] + '-' + m[2] + '-' + m[3];
          } else {
            m = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
            if (m) {
              dateStr = m[3] + '-' + String(m[2]).padStart(2,'0') + '-' + String(m[1]).padStart(2,'0');
            }
          }
        }
        dates.push(dateStr);
      }

      if (!dates[0]) { showImpStatus('pl', 'Impossible de lire les dates en ligne ' + (headerRow+1), 'er'); return; }

      // ═══ Parser chaque ligne agent ═══
      var plExist = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
      var ajout = 0, maj = 0, erreurs = 0, agentsLus = 0;

      // Fonction : parse un horaire "08h00-17h00" → {debut:"08:00", fin:"17:00"}
      function parseHoraire(val) {
        if (val === null || val === undefined) return {type:'vide'};
        var s = String(val).trim();
        if (!s) return {type:'vide'};

        // Valeurs spéciales
        if (/^FREE$/i.test(s))             return {type:'repos', libelle:'FREE'};
        if (/malade|maladie/i.test(s))     return {type:'indispo', libelle:'Maladie'};
        if (/permission/i.test(s))         return {type:'indispo', libelle:'Permissionnaire'};
        if (/congé|conge/i.test(s))        return {type:'indispo', libelle:'Congé annuel'};
        if (/démission|demission/i.test(s))return {type:'indispo', libelle:'Démission'};

        // Format horaire : "07h30-14h00", "08H00-17H00", "20h00-08h00"
        var m = s.match(/(\d{1,2})\s*[hH:]\s*(\d{2})\s*[-–]\s*(\d{1,2})\s*[hH:]\s*(\d{2})/);
        if (m) {
          var hd = String(m[1]).padStart(2,'0') + ':' + m[2];
          var hf = String(m[3]).padStart(2,'0') + ':' + m[4];
          return {type:'travail', debut:hd, fin:hf, libelle:s};
        }
        return {type:'autre', libelle:s};
      }

      // Parcourir lignes après l'en-tête
      for (var r = headerRow + 1; r < aoa.length; r++) {
        var row = aoa[r] || [];
        var nom = String(row[0] || '').trim();
        var statut = String(row[1] || '').trim();
        var quartier = String(row[2] || '').trim();

        // Stop si on atteint la zone totaux (ligne qui commence par un horaire comme "07H30-14H00" ou "Total")
        if (!nom) continue;
        if (/^\d{1,2}[hH:]\d{2}/.test(nom)) break;  // 07H30-14H00 → zone totaux
        if (/^Total/i.test(nom)) break;
        if (!statut || !/CDD|PRESTATAIRE/i.test(statut)) continue;

        agentsLus++;

        // Matricule dérivé du nom (pas de colonne matricule dans le fichier)
        var matricule = nom.toUpperCase()
          .replace(/[^A-Z0-9 ]/g,'')
          .replace(/\s+/g,'_')
          .substring(0, 50);

        // Parser les 7 jours
        for (var j = 0; j < 7; j++) {
          var dateStr = dates[j];
          if (!dateStr) continue;
          var h = parseHoraire(row[3 + j]);
          if (h.type === 'vide') continue;  // skip les cellules vides

          var plan = {
            id: matricule + '_' + dateStr,
            matricule: matricule,
            nom: nom,
            statut: statut,
            quartier: quartier,
            date: dateStr,
            type: h.type,              // 'travail' | 'repos' | 'indispo' | 'autre'
            horaire: h.libelle || '',  // "08h00-17h00" | "FREE" | "Maladie" | ...
            heure_debut: h.debut || '',
            heure_fin: h.fin || '',
            activite: (h.type === 'travail' ? 'Service' :
                       h.type === 'repos' ? 'Repos' :
                       h.type === 'indispo' ? h.libelle : ''),
            lieu: quartier,
            imported_at: Date.now()
          };

          var idx = plExist.findIndex(function(p){ return p.id === plan.id; });
          if (idx >= 0) { plExist[idx] = plan; maj++; }
          else { plExist.push(plan); ajout++; }

          // 🔥 Firebase
          try { fbSet('planning/' + plan.id, plan).catch(function(e){console.warn(e);}); } catch(e){}
        }
      }

      localStorage.setItem('mcc_planning', JSON.stringify(plExist));
      // Protection Firebase
      var nowTs4 = Date.now();
      localStorage.setItem('_mcc_last_plan_import', String(nowTs4));
      window._mccLastPlanImport = nowTs4;

      showImpStatus('pl',
        '✅ Import réussi — Feuille : "' + sheetName + '" | ' +
        agentsLus + ' agents | Période : ' + dates[0] + ' → ' + dates[6] + ' | ' +
        ajout + ' ajout(s), ' + maj + ' mise(s) à jour' +
        (erreurs ? ', ' + erreurs + ' erreur(s)' : ''), 'ok');
      try { ajouterLog('Import Planning : ' + sheetName + ' (' + agentsLus + ' agents, ' + (ajout+maj) + ' entrées)'); } catch(e){}
      document.getElementById('imp-pl-file').value = '';
      chargerListePlAdmin();
    } catch(err) {
      console.error(err);
      showImpStatus('pl', '❌ Erreur : ' + err.message, 'er');
    }
  };
  reader.readAsArrayBuffer(file);
}

function genererTemplatePlanning() {
  if (typeof XLSX === 'undefined') { toast('XLSX non chargé', 'er'); return; }
  var today = new Date();
  // Trouver le lundi de la semaine
  var day = today.getDay();
  var diff = day === 0 ? -6 : 1 - day;
  var lundi = new Date(today);
  lundi.setDate(today.getDate() + diff);
  var dates = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(lundi);
    d.setDate(lundi.getDate() + i);
    dates.push(d);
  }
  var fmtDate = function(d){ return d.getDate() + '/' + (d.getMonth()+1) + '/' + d.getFullYear(); };
  var moisFr = ['JANVIER','FEVRIER','MARS','AVRIL','MAI','JUIN','JUILLET','AOUT','SEPTEMBRE','OCTOBRE','NOVEMBRE','DECEMBRE'];
  var titre = 'PLANNING BACKOFFICE DU ' + String(lundi.getDate()).padStart(2,'0') + ' AU ' +
              String(dates[6].getDate()).padStart(2,'0') + ' ' + moisFr[lundi.getMonth()] + ' ' + lundi.getFullYear();

  var data = [
    [titre],
    ['MATINEE / SOIREE / NUIT'],
    ['', '', '', 'LUNDI','MARDI','MERCREDI','JEUDI','VENDREDI','SAMEDI','DIMANCHE'],
    ['Nom et prénoms','STATUT','QUARTIER', fmtDate(dates[0]),fmtDate(dates[1]),fmtDate(dates[2]),fmtDate(dates[3]),fmtDate(dates[4]),fmtDate(dates[5]),fmtDate(dates[6])],
    ['AIDOU LYLA','CDD','TALANGAI','08h00-17h00','08h00-17h00','08h00-17h00','08h00-17h00','08h00-17h00','FREE','FREE'],
    ['AMELE MIERE DIEU-VEILLE','PRESTATAIRES-B','TALANGAI','10h00-18h00','10h00-18h00','10h00-18h00','10h00-18h00','10h00-18h00','FREE','20h00-08h00'],
    ['BILAYI Harvely Reine','CDD','PLATEAUX','08H00-17H00','08H00-17H00','08H00-17H00','08H00-17H00','08H00-17H00','FREE','FREE'],
    ['BENDO TCHICK SETHI','CDD','OUENZE','Maladie','Maladie','Maladie','Maladie','Maladie','Maladie','Maladie'],
    ['BONGO RICHI','PRESTATAIRES-D','OUENZE','Permissionnaire','Permissionnaire','Permissionnaire','Permissionnaire','Permissionnaire','Permissionnaire','Permissionnaire'],
    ['MASSAMBA GLOIRE','CDD','MATSIMOU','Congé annuel','Congé annuel','Congé annuel','Congé annuel','Congé annuel','Congé annuel','Congé annuel'],
  ];
  var ws = XLSX.utils.aoa_to_sheet(data);
  // Largeurs de colonnes
  ws['!cols'] = [{wch:28},{wch:18},{wch:16},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14},{wch:14}];
  var wb = XLSX.utils.book_new();
  var sheetName = 'PLANNING DU ' + String(lundi.getDate()).padStart(2,'0') + ' AU ' + String(dates[6].getDate()).padStart(2,'0') + ' ' + moisFr[lundi.getMonth()].substring(0,4);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31));
  XLSX.writeFile(wb, 'modele_planning.xlsx');
}

function chargerListePlAdmin() {
  var el = document.getElementById('imp-pl-liste');
  if (!el) return;
  var plans = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
  if (plans.length === 0) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:#6c757d">Aucun planning importé.</div>';
    return;
  }
  plans.sort(function(a,b){
    var d = (b.date||'').localeCompare(a.date||'');
    if (d !== 0) return d;
    return (a.nom || a.matricule || '').localeCompare(b.nom || b.matricule || '');
  });
  // Limite d'affichage pour perf
  var limite = plans.slice(0, 200);

  var typeColor = function(t){
    if (t === 'travail') return '#198754';
    if (t === 'repos')   return '#0d6efd';
    if (t === 'indispo') return '#dc3545';
    return '#6c757d';
  };

  el.innerHTML = '<table style="width:100%;font-size:12px">' +
    '<thead><tr style="background:#e9ecef">' +
      '<th style="padding:6px 10px;text-align:left">Agent</th>' +
      '<th style="padding:6px 10px">Statut</th>' +
      '<th style="padding:6px 10px">Quartier</th>' +
      '<th style="padding:6px 10px">Date</th>' +
      '<th style="padding:6px 10px">Horaire</th>' +
      '<th style="padding:6px 10px">Type</th>' +
    '</tr></thead>' +
    '<tbody>' + limite.map(function(p){
      return '<tr style="border-top:1px solid #dee2e6">' +
        '<td style="padding:5px 10px;font-weight:600">' + (p.nom || p.matricule || '—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center;font-size:11px">' + (p.statut||'—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + (p.quartier || p.lieu ||'—') + '</td>' +
        '<td style="padding:5px 10px;text-align:center">' + p.date + '</td>' +
        '<td style="padding:5px 10px;text-align:center;font-weight:600">' + (p.horaire || ((p.heure_debut||'—') + ' – ' + (p.heure_fin||'—'))) + '</td>' +
        '<td style="padding:5px 10px;text-align:center"><span style="color:' + typeColor(p.type) + ';font-weight:700">' + (p.type || p.activite || '—') + '</span></td>' +
      '</tr>';
    }).join('') + '</tbody></table>' +
    (plans.length > 200 ? '<div style="padding:8px;text-align:center;color:#6c757d;font-size:11px">… et ' + (plans.length - 200) + ' autres lignes (affichage limité)</div>' : '');
}

// Charger la liste au clic sur les panels admin
(function(){
  var origAdminNav = window.adminNav;
  window.adminNav = function(panel, btn) {
    if (origAdminNav) origAdminNav(panel, btn);
    if (panel === 'imp-notes') { try { chargerListeNotesAdmin(); } catch(e){} }
    if (panel === 'imp-planning') { try { chargerListePlAdmin(); } catch(e){} }
  };
})();

// ═══ Listener Firebase pour notes + planning ═══
// NOUVELLE LOGIQUE : localStorage = SOURCE DE VÉRITÉ ABSOLUE
// Firebase sert UNIQUEMENT de backup/synchro multi-appareils
// Le localStorage N'EST JAMAIS écrasé automatiquement par Firebase
(function(){
  window._mccLastNotesImport = parseInt(localStorage.getItem('_mcc_last_notes_import') || '0');
  window._mccLastPlanImport  = parseInt(localStorage.getItem('_mcc_last_plan_import')  || '0');

  function syncNotesFromFB() {
    try {
      if (!window.FB_READY || !window.FB) {
        console.log('[sync] Firebase pas prêt, skip');
        return;
      }

      // ═══ NOTES QUALITÉ ═══
      var dbRef = window.FB.ref(window.FB.db, 'notes_qualite');
      window.FB.onValue(dbRef, function(snap){
        var val = snap.val();
        var fbCount = val ? Object.keys(val).length : 0;

        // Lire localStorage actuel
        var localArr = [];
        try {
          var localData = localStorage.getItem('mcc_notes_qualite');
          if (localData) {
            var parsed = JSON.parse(localData);
            localArr = Array.isArray(parsed) ? parsed : [];
          }
        } catch(e) { localArr = []; }
        var localCount = localArr.length;

        console.log('[syncNotesFromFB] Firebase=' + fbCount + ' notes, localStorage=' + localCount + ' notes');

        // ═══ RÈGLE D'OR : ne JAMAIS écraser le localStorage ═══
        // Si local > Firebase → pousser local vers Firebase (backup)
        // Si Firebase > local → ajouter UNIQUEMENT les nouvelles notes (fusion)
        // Si local = 0 et Firebase > 0 → copier Firebase vers local (1ère connexion)

        if (localCount === 0 && fbCount > 0) {
          // Premier chargement : copier Firebase vers local
          console.log('[syncNotesFromFB] Local vide, Firebase a ' + fbCount + ' notes → restaure vers local');
          var arr = Object.values(val);
          localStorage.setItem('mcc_notes_qualite', JSON.stringify(arr));
          if (document.getElementById('vue-notes') && document.getElementById('vue-notes').style.display !== 'none') {
            try { chargerNotesQualite(); } catch(e){}
          }
          return;
        }

        if (localCount > 0) {
          // On a des données locales : priorité absolue au local
          // Pousser les notes locales vers Firebase (au cas où manquantes)
          var fbIds = val ? Object.keys(val) : [];
          var localIds = localArr.map(function(n){ return n && n.id; }).filter(Boolean);
          var aPush = localArr.filter(function(n){ return n && n.id && fbIds.indexOf(n.id) < 0; });

          if (aPush.length > 0) {
            console.log('[syncNotesFromFB] Push ' + aPush.length + ' note(s) locale(s) vers Firebase');
            try {
              aPush.forEach(function(n){
                fbSet('notes_qualite/' + n.id, n).catch(function(e){console.warn(e);});
              });
            } catch(e){}
          }

          // Fusionner : ajouter les notes Firebase qui ne sont pas en local (sync multi-appareils)
          if (fbCount > 0) {
            var fbOnly = [];
            Object.keys(val).forEach(function(id){
              if (localIds.indexOf(id) < 0) {
                fbOnly.push(val[id]);
              }
            });
            if (fbOnly.length > 0) {
              console.log('[syncNotesFromFB] Ajout ' + fbOnly.length + ' note(s) depuis Firebase vers local');
              var merged = localArr.concat(fbOnly);
              localStorage.setItem('mcc_notes_qualite', JSON.stringify(merged));
              if (document.getElementById('vue-notes') && document.getElementById('vue-notes').style.display !== 'none') {
                try { chargerNotesQualite(); } catch(e){}
              }
            }
          }
        }
      });

      // ═══ PLANNING ═══
      var plRef = window.FB.ref(window.FB.db, 'planning');
      window.FB.onValue(plRef, function(snap){
        var val = snap.val();
        var fbCount = val ? Object.keys(val).length : 0;

        var localArr = [];
        try {
          var localData = localStorage.getItem('mcc_planning');
          if (localData) {
            var parsed = JSON.parse(localData);
            localArr = Array.isArray(parsed) ? parsed : [];
          }
        } catch(e) { localArr = []; }
        var localCount = localArr.length;

        console.log('[syncPlanningFromFB] Firebase=' + fbCount + ' entrées, localStorage=' + localCount + ' entrées');

        if (localCount === 0 && fbCount > 0) {
          console.log('[syncPlanningFromFB] Local vide, Firebase a ' + fbCount + ' entrées → restaure vers local');
          var arr = Object.values(val);
          localStorage.setItem('mcc_planning', JSON.stringify(arr));
          if (document.getElementById('vue-planning') && document.getElementById('vue-planning').style.display !== 'none') {
            try { chargerPlanning(); } catch(e){}
          }
          return;
        }

        if (localCount > 0) {
          var fbIds = val ? Object.keys(val) : [];
          var localIds = localArr.map(function(p){ return p && p.id; }).filter(Boolean);
          var aPush = localArr.filter(function(p){ return p && p.id && fbIds.indexOf(p.id) < 0; });

          if (aPush.length > 0) {
            console.log('[syncPlanningFromFB] Push ' + aPush.length + ' entrée(s) locale(s) vers Firebase');
            try {
              aPush.forEach(function(p){
                fbSet('planning/' + p.id, p).catch(function(e){console.warn(e);});
              });
            } catch(e){}
          }

          if (fbCount > 0) {
            var fbOnly = [];
            Object.keys(val).forEach(function(id){
              if (localIds.indexOf(id) < 0) {
                fbOnly.push(val[id]);
              }
            });
            if (fbOnly.length > 0) {
              console.log('[syncPlanningFromFB] Ajout ' + fbOnly.length + ' entrée(s) depuis Firebase vers local');
              var merged = localArr.concat(fbOnly);
              localStorage.setItem('mcc_planning', JSON.stringify(merged));
              if (document.getElementById('vue-planning') && document.getElementById('vue-planning').style.display !== 'none') {
                try { chargerPlanning(); } catch(e){}
              }
            }
          }
        }
      });
    } catch(e) { console.warn('syncNotesFromFB', e); }
  }
  document.addEventListener('firebase-ready', syncNotesFromFB);
  if (window.FB_READY) syncNotesFromFB();
})();


function chargerPerf() {
  const moisNoms = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

  // Période : du JOUR_DEBUT_MOIS mois courant au (JOUR_DEBUT_MOIS-1) mois suivant
  const jourFin = JOUR_DEBUT_MOIS - 1;
  const moisDebut = perfMois;
  const anneeDebut = perfAnnee;
  const moisFin = (perfMois + 1) % 12;
  const anneeFin = perfMois === 11 ? perfAnnee + 1 : perfAnnee;

  // Label principal CRCD : "📅 Mois de paie : Mai 2026"
  // Le mois de paie affiché = le mois de FIN (ex: Avril→Mai donne "Mai")
  const moisPaieLabel = moisNoms[moisFin] + ' ' + anneeFin;
  const moisPaieEl = document.getElementById('perf-mois-label');
  if (moisPaieEl) moisPaieEl.textContent = '📅 Mois de paie : ' + moisPaieLabel;

  // Plage dates : "Du 15/04/2026 au 14/05/2026"
  const dDeb = String(JOUR_DEBUT_MOIS).padStart(2,'0') + '/' + String(moisDebut+1).padStart(2,'0') + '/' + anneeDebut;
  const dFin = String(jourFin).padStart(2,'0') + '/' + String(moisFin+1).padStart(2,'0') + '/' + anneeFin;
  const rangeEl = document.getElementById('perf-mois-range');
  if (rangeEl) rangeEl.textContent = 'Du ' + dDeb + ' au ' + dFin;

  // Labels prev/next
  const prevMois = (perfMois - 1 + 12) % 12;
  const prevAnnee = perfMois === 0 ? perfAnnee - 1 : perfAnnee;
  const nextMois = (perfMois + 1) % 12;
  const nextAnnee = perfMois === 11 ? perfAnnee + 1 : perfAnnee;
  const lblPrev = document.getElementById('perf-lbl-prev');
  const lblNext = document.getElementById('perf-lbl-next');
  // Nom du mois de paie précédent / suivant
  if (lblPrev) lblPrev.textContent = moisNoms[(prevMois+1)%12] + ' ' + (prevMois === 11 ? prevAnnee+1 : prevAnnee);
  if (lblNext) lblNext.textContent = moisNoms[(nextMois+1)%12] + ' ' + (nextMois === 11 ? nextAnnee+1 : nextAnnee);

  // Mettre à jour les inputs date Du/Au sauf si déjà modifiés manuellement (perfDatesPerso)
  if (!window._perfDatesPerso) {
    const deb = anneeDebut + '-' + String(moisDebut+1).padStart(2,'0') + '-' + String(JOUR_DEBUT_MOIS).padStart(2,'0');
    const fin = anneeFin + '-' + String(moisFin+1).padStart(2,'0') + '-' + String(jourFin).padStart(2,'0');
    const ddEl = document.getElementById('perf-date-debut');
    const dfEl = document.getElementById('perf-date-fin');
    if (ddEl) ddEl.value = deb;
    if (dfEl) dfEl.value = fin;
  }

  // Générer la liste des jours
  const jours = [];
  const nbJoursMoisCourant = new Date(anneeDebut, moisDebut + 1, 0).getDate();
  for (let j = JOUR_DEBUT_MOIS; j <= nbJoursMoisCourant; j++) {
    jours.push({ j, mois: moisDebut, annee: anneeDebut });
  }
  for (let j = 1; j <= jourFin; j++) {
    jours.push({ j, mois: moisFin, annee: anneeFin });
  }

  // Compter par jour — depuis le tableau GROSS-ADD GSM
  const listeGSM = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const parCle = {};

  console.log('[Perf] agentNom=', agentNom, '| Lignes GSM totales:', listeGSM.length);
  if (listeGSM.length > 0) console.log('[Perf] Exemple ligne GSM:', listeGSM[0]);

  const monNom = (agentNom || '').trim().toLowerCase();

  listeGSM.forEach(d => {
    const agentCtrl = (d.agent_ctrl || '').trim().toLowerCase();
    if (agentCtrl !== monNom) return;
    if (!d.date_creation) return;

    // Ne compter que si constat + verbatim + au moins 1 capture sont renseignés
    const hasConstat  = (d.constat  || '').trim() !== '';
    const hasVerbatim = (d.verbatim || '').trim() !== '';
    const hasCapture  = Array.isArray(d.captures) ? d.captures.length > 0 : (d.capture || '').trim() !== '';
    if (!hasConstat || !hasVerbatim || !hasCapture) return;

    let jj, mm, aa;
    if (d.date_creation.includes('-')) {
      // Format YYYY-MM-DD
      const p = d.date_creation.split('-');
      aa = parseInt(p[0]); mm = parseInt(p[1])-1; jj = parseInt(p[2]);
    } else if (d.date_creation.includes('/')) {
      // Format jj/mm/aaaa
      const p = d.date_creation.split('/');
      jj = parseInt(p[0]); mm = parseInt(p[1])-1; aa = parseInt(p[2]);
    } else return;

    const cle = jj + '-' + mm + '-' + aa;
    parCle[cle] = (parCle[cle]||0) + 1;
  });

  const today = new Date();

  // Grouper en semaines Lun→Dim
  let semaines = [], sem = [];
  jours.forEach(({j, mois, annee}) => {
    const dow = new Date(annee, mois, j).getDay();
    if (dow === 1 && sem.length > 0) { semaines.push(sem); sem = []; }
    const cle = j + '-' + mois + '-' + annee;
    const nb = parCle[cle] || 0;
    const isToday = today.getDate()===j && today.getMonth()===mois && today.getFullYear()===annee;
    sem.push({ j, mois, annee, dow, nb, isToday });
  });
  if (sem.length > 0) semaines.push(sem);

  let totalMensuel = 0;
  let html = '';

  semaines.forEach((sem, idx) => {
    const totalSem = sem.reduce((s,d) => s+d.nb, 0);
    totalMensuel += totalSem;
    const d0 = sem[0], dl = sem[sem.length-1];
    const dateDebut = String(d0.j).padStart(2,'0') + '/' + String(d0.mois+1).padStart(2,'0');
    const dateFin   = String(dl.j).padStart(2,'0') + '/' + String(dl.mois+1).padStart(2,'0');

    html += `<div style="background:#fff;border-radius:12px;border:1px solid var(--bd);margin-bottom:12px;overflow:hidden">
      <div style="background:#f4f5f7;padding:9px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--bd)">
        <div style="font-size:12px;font-weight:700;color:#1A1A1A">Semaine ${idx+1}
          <span style="font-weight:400;color:var(--muted);margin-left:6px">${dateDebut} – ${dateFin}</span>
        </div>
        <div style="font-size:16px;font-weight:800;color:#FFC300">${totalSem}</div>
      </div>
      <div style="padding:10px 12px">
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px">
          ${['L','M','M','J','V','S','D'].map(n => `<div style="text-align:center;font-size:9px;font-weight:700;color:var(--muted);padding:2px 0">${n}</div>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">`;

    const firstDow = sem[0].dow;
    const offset = firstDow === 0 ? 6 : firstDow - 1;
    for (let k = 0; k < offset; k++) html += `<div></div>`;

    sem.forEach(({j, mois, dow, nb, isToday}) => {
      const jj  = String(j).padStart(2,'0');
      const mmm = String(mois+1).padStart(2,'0');
      const bg  = isToday ? '#FFC300' : nb > 0 ? '#fff8e1' : '#f9fafb';
      const c1  = isToday ? '#fff' : nb > 0 ? '#FFC300' : '#9ca3af';
      const brd = isToday ? '2px solid #FFC300' : nb > 0 ? '1.5px solid #FFC300' : '1px solid #e5e7eb';
      html += `<div style="border-radius:8px;border:${brd};background:${bg};padding:5px 2px;text-align:center${dow===0?';opacity:.6':''}">
        <div style="font-size:9px;color:${c1};font-weight:600">${jj}/${mmm}</div>
        <div style="font-size:12px;font-weight:800;color:${isToday?'#fff':nb>0?'#FFC300':'#d1d5db'};margin-top:1px">${nb>0?nb:'·'}</div>
      </div>`;
    });

    html += `</div></div></div>`;
  });

  document.getElementById('perf-semaines').innerHTML = html;
  document.getElementById('perf-total-mensuel').textContent = totalMensuel;

  // ═══ CRCD : alimenter KPI, Chart.js et tableau détail ═══
  try {
    const joursFr = {0:'Dimanche',1:'Lundi',2:'Mardi',3:'Mercredi',4:'Jeudi',5:'Vendredi',6:'Samedi'};
    const evolution = [];
    jours.forEach(({j, mois, annee}) => {
      const cle = j + '-' + mois + '-' + annee;
      const nb = parCle[cle] || 0;
      if (nb > 0) {
        const d = new Date(annee, mois, j);
        evolution.push({
          date_fr: String(j).padStart(2,'0') + '/' + String(mois+1).padStart(2,'0') + '/' + annee,
          date_court: String(j).padStart(2,'0') + '/' + String(mois+1).padStart(2,'0'),
          jour: joursFr[d.getDay()],
          nb: nb
        });
      }
    });

    const nbJoursActivite = evolution.length;
    const nbJoursPeriode = jours.length;
    const moyenneParJour = nbJoursActivite > 0 ? Math.round((totalMensuel / nbJoursActivite) * 10) / 10 : 0;
    const meilleurJour = evolution.reduce((max, e) => e.nb > max ? e.nb : max, 0);

    const $ = id => document.getElementById(id);
    if ($('perf-kpi-total'))    $('perf-kpi-total').textContent = totalMensuel;
    if ($('perf-kpi-jours'))    $('perf-kpi-jours').textContent = nbJoursActivite;
    if ($('perf-kpi-jours-sur'))$('perf-kpi-jours-sur').textContent = 'sur ' + nbJoursPeriode + ' jours';
    if ($('perf-kpi-moyenne'))  $('perf-kpi-moyenne').textContent = moyenneParJour;
    if ($('perf-kpi-meilleur')) $('perf-kpi-meilleur').textContent = meilleurJour;
    if ($('perf-total-header')) $('perf-total-header').textContent = totalMensuel;

    // Tableau détail
    const tbody = $('perf-tbody-detail');
    const tbEmpty = $('perf-tbody-empty');
    if (tbody) {
      if (evolution.length === 0) {
        tbody.innerHTML = '';
        if (tbEmpty) tbEmpty.style.display = 'block';
      } else {
        if (tbEmpty) tbEmpty.style.display = 'none';
        tbody.innerHTML = evolution.map(e =>
          '<tr>' +
          '<td style="padding:10px 14px;border-color:#dee2e6">' + e.date_fr + '</td>' +
          '<td style="padding:10px 14px;border-color:#dee2e6">' + e.jour + '</td>' +
          '<td style="padding:10px 14px;border-color:#dee2e6;text-align:right">' +
          '<span style="display:inline-block;background:#1f3a68;color:#fff;padding:3px 12px;border-radius:4px;font-weight:700;font-size:13px;min-width:32px;text-align:center">' + e.nb + '</span>' +
          '</td></tr>'
        ).join('');
      }
    }

    // Chart.js
    const canvas = $('perf-chart-evolution');
    const chartEmpty = $('perf-chart-empty');
    if (canvas && typeof Chart !== 'undefined') {
      if (window._perfChart) { try { window._perfChart.destroy(); } catch(e){} window._perfChart = null; }
      if (evolution.length === 0) {
        canvas.style.display = 'none';
        if (chartEmpty) chartEmpty.style.display = 'block';
      } else {
        canvas.style.display = 'block';
        if (chartEmpty) chartEmpty.style.display = 'none';
        window._perfChart = new Chart(canvas, {
          type: 'bar',
          data: {
            labels: evolution.map(e => e.date_court),
            datasets: [{ label: 'Numéros traités', data: evolution.map(e => e.nb), backgroundColor: '#198754', borderRadius: 2, barPercentage: 0.95, categoryPercentage: 0.95 }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } } },
            plugins: { legend: { position: 'top', labels: { font: { size: 12 } } } }
          }
        });
      }
    }
  } catch(e) { console.warn('[Perf CRCD]', e); }
}

function rechercherPerfDate(valeur) {
  if (!valeur) { effacerRecherchePerf(); return; }
  // valeur = "2026-03-23" (format input date)
  const parts = valeur.split('-');
  const aa = parseInt(parts[0]), mm = parseInt(parts[1])-1, jj = parseInt(parts[2]);

  let nb = 0;
  const listeGSMDate = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const monNomDate = (agentNom || '').trim().toLowerCase();
  listeGSMDate.forEach(d => {
    const agentCtrl = (d.agent_ctrl || '').trim().toLowerCase();
    if (agentCtrl !== monNomDate) return;
    if (!d.date_creation) return;
    // Ne compter que si constat + verbatim + au moins 1 capture sont renseignés
    const hasConstat  = (d.constat  || '').trim() !== '';
    const hasVerbatim = (d.verbatim || '').trim() !== '';
    const hasCapture  = Array.isArray(d.captures) ? d.captures.length > 0 : (d.capture || '').trim() !== '';
    if (!hasConstat || !hasVerbatim || !hasCapture) return;
    let jour, mois, annee;
    if (d.date_creation.includes('-')) {
      const p = d.date_creation.split('-');
      annee = parseInt(p[0]); mois = parseInt(p[1])-1; jour = parseInt(p[2]);
    } else if (d.date_creation.includes('/')) {
      const p = d.date_creation.split('/');
      jour = parseInt(p[0]); mois = parseInt(p[1])-1; annee = parseInt(p[2]);
    } else return;
    if (jour === jj && mois === mm && annee === aa) nb++;
  });

  const jours = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];
  const moisNoms = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  const nomJour = jours[new Date(aa, mm, jj).getDay()];

  document.getElementById('perf-date-result-label').textContent = nomJour + ' ' + jj + ' ' + moisNoms[mm] + ' ' + aa;
  document.getElementById('perf-date-result-nb').textContent = nb;
  document.getElementById('perf-date-result').style.display = 'block';
}

function effacerRecherchePerf() {
  document.getElementById('perf-date-input').value = '';
  document.getElementById('perf-date-result').style.display = 'none';
}

function perfNavMois(dir) {
  perfMois += dir;
  if (perfMois < 0) { perfMois = 11; perfAnnee--; }
  if (perfMois > 11) { perfMois = 0; perfAnnee++; }
  window._perfDatesPerso = false; // reset pour que chargerPerf remette les bonnes dates
  chargerPerf();
}

// Filtrer les performances sur une plage de dates personnalisée
function perfFiltrerDates() {
  var deb = document.getElementById('perf-date-debut').value;
  var fin = document.getElementById('perf-date-fin').value;
  if (!deb || !fin) { toast('Veuillez sélectionner une date de début et de fin', 'er'); return; }
  if (deb > fin) { toast('La date de début doit être antérieure à la date de fin', 'er'); return; }
  window._perfDatesPerso = true;
  chargerPerfParDates(deb, fin);
}

// Recharger le mois en cours (réinitialise les dates sur le mois de paie courant)
function perfMoisEnCours() {
  perfAnnee = new Date().getFullYear();
  perfMois  = new Date().getMonth();
  // Si on est avant le 15, reculer d'un mois (mois de paie = mois précédent → mois courant)
  var today = new Date();
  if (today.getDate() < JOUR_DEBUT_MOIS) {
    perfMois -= 1;
    if (perfMois < 0) { perfMois = 11; perfAnnee--; }
  }
  window._perfDatesPerso = false;
  chargerPerf();
}

// Recharger les perfs avec des dates quelconques (pour le filtre perso)
function chargerPerfParDates(debut, fin) {
  const jours = [];
  var dDeb = new Date(debut + 'T00:00:00');
  var dFin = new Date(fin + 'T00:00:00');
  for (var d = new Date(dDeb); d <= dFin; d.setDate(d.getDate() + 1)) {
    jours.push({ j: d.getDate(), mois: d.getMonth(), annee: d.getFullYear() });
  }

  const tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const monNom = (agentNom || '').trim().toLowerCase();

  const parCle = {};
  tout.forEach(function(g){
    if ((g.agent_ctrl||'').trim().toLowerCase() !== monNom) return;
    if (!g.date_creation) return;
    // Saisie complète uniquement
    const complete = (g.constat||'').trim() !== '' && (g.verbatim||'').trim() !== '' &&
      (Array.isArray(g.captures) ? g.captures.length > 0 : (g.capture||'').trim() !== '');
    if (!complete) return;
    const parts = g.date_creation.split('-');
    if (parts.length !== 3) return;
    const cle = parseInt(parts[2]) + '-' + (parseInt(parts[1])-1) + '-' + parseInt(parts[0]);
    parCle[cle] = (parCle[cle] || 0) + 1;
  });

  // Total
  var totalMensuel = 0;
  jours.forEach(function(obj){
    var k = obj.j + '-' + obj.mois + '-' + obj.annee;
    totalMensuel += (parCle[k] || 0);
  });

  // Evolution (jours avec activité)
  var joursFr = {0:'Dimanche',1:'Lundi',2:'Mardi',3:'Mercredi',4:'Jeudi',5:'Vendredi',6:'Samedi'};
  var evolution = [];
  jours.forEach(function(o){
    var cle = o.j + '-' + o.mois + '-' + o.annee;
    var nb = parCle[cle] || 0;
    if (nb > 0) {
      var d2 = new Date(o.annee, o.mois, o.j);
      evolution.push({
        date_fr: String(o.j).padStart(2,'0') + '/' + String(o.mois+1).padStart(2,'0') + '/' + o.annee,
        date_court: String(o.j).padStart(2,'0') + '/' + String(o.mois+1).padStart(2,'0'),
        jour: joursFr[d2.getDay()],
        nb: nb
      });
    }
  });

  const nbJoursActivite = evolution.length;
  const nbJoursPeriode = jours.length;
  const moyenneParJour = nbJoursActivite > 0 ? Math.round((totalMensuel / nbJoursActivite) * 10) / 10 : 0;
  const meilleurJour = evolution.reduce(function(max, e){ return e.nb > max ? e.nb : max; }, 0);

  // Mettre à jour les KPI
  var $ = function(id){ return document.getElementById(id); };
  if ($('perf-kpi-total'))     $('perf-kpi-total').textContent = totalMensuel;
  if ($('perf-kpi-jours'))     $('perf-kpi-jours').textContent = nbJoursActivite;
  if ($('perf-kpi-jours-sur')) $('perf-kpi-jours-sur').textContent = 'sur ' + nbJoursPeriode + ' jours';
  if ($('perf-kpi-moyenne'))   $('perf-kpi-moyenne').textContent = moyenneParJour;
  if ($('perf-kpi-meilleur'))  $('perf-kpi-meilleur').textContent = meilleurJour;

  // Tableau détail format CRCD (badge bleu à droite)
  var tbody = $('perf-tbody-detail');
  var tbEmpty = $('perf-tbody-empty');
  if (tbody) {
    if (evolution.length === 0) {
      tbody.innerHTML = '';
      if (tbEmpty) tbEmpty.style.display = 'block';
    } else {
      if (tbEmpty) tbEmpty.style.display = 'none';
      tbody.innerHTML = evolution.map(function(e){
        return '<tr>' +
          '<td style="padding:10px 14px;border-color:#dee2e6">' + e.date_fr + '</td>' +
          '<td style="padding:10px 14px;border-color:#dee2e6">' + e.jour + '</td>' +
          '<td style="padding:10px 14px;border-color:#dee2e6;text-align:right">' +
          '<span style="display:inline-block;background:#1f3a68;color:#fff;padding:3px 12px;border-radius:4px;font-weight:700;font-size:13px;min-width:32px;text-align:center">' + e.nb + '</span>' +
          '</td>' +
        '</tr>';
      }).join('');
    }
  }

  // Chart.js
  var canvas = $('perf-chart-evolution');
  var chartEmpty = $('perf-chart-empty');
  if (canvas && typeof Chart !== 'undefined') {
    if (window._perfChart) { try { window._perfChart.destroy(); } catch(e){} window._perfChart = null; }
    if (evolution.length === 0) {
      canvas.style.display = 'none';
      if (chartEmpty) chartEmpty.style.display = 'block';
    } else {
      canvas.style.display = 'block';
      if (chartEmpty) chartEmpty.style.display = 'none';
      window._perfChart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: evolution.map(function(e){ return e.date_court; }),
          datasets: [{ label: 'Numéros traités', data: evolution.map(function(e){ return e.nb; }), backgroundColor: '#198754', borderRadius: 2, barPercentage: 0.95, categoryPercentage: 0.95 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } } },
          plugins: { legend: { position: 'top', labels: { font: { size: 12 } } } }
        }
      });
    }
  }
}

function togglePerfCal() {}
function afficherPerfCal() {}
function perfCalNav(dir) { perfNavMois(dir); }
function selPerfJour() {}
