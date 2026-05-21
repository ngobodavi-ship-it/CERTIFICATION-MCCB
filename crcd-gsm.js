// ═══ COMPILATION GSM (superviseur) — mêmes fonctionnalités que "Mes GSM et captures"
// ═══ mais affiche les saisies de TOUS les agents (pas seulement l'agent connecté)
// ═══════════════════════════════════════════════════════════════════
var gsupDerniereListe = [];
var gsupFiltreRapideActuel = 'aujourd_hui';

function gsupFiltreRapide(q) {
  gsupFiltreRapideActuel = q;
  var today = new Date();
  var yyyy = today.getFullYear(), mm = today.getMonth(), dd = today.getDate();
  var debut = '', fin = '';
  var todayStr = yyyy + '-' + String(mm+1).padStart(2,'0') + '-' + String(dd).padStart(2,'0');
  if (q === 'aujourd_hui') { debut = todayStr; fin = todayStr; }
  else if (q === 'hier') {
    var hier = new Date(yyyy, mm, dd-1);
    var s = hier.getFullYear() + '-' + String(hier.getMonth()+1).padStart(2,'0') + '-' + String(hier.getDate()).padStart(2,'0');
    debut = s; fin = s;
  }
  else if (q === 'semaine') {
    var il7 = new Date(yyyy, mm, dd-6);
    debut = il7.getFullYear() + '-' + String(il7.getMonth()+1).padStart(2,'0') + '-' + String(il7.getDate()).padStart(2,'0');
    fin = todayStr;
  }
  else if (q === 'mois') { debut = yyyy + '-' + String(mm+1).padStart(2,'0') + '-01'; fin = todayStr; }
  else if (q === 'tout') { debut = ''; fin = ''; }

  var dd_el = document.getElementById('gsup-date-debut');
  var df_el = document.getElementById('gsup-date-fin');
  if (dd_el) dd_el.value = debut;
  if (df_el) df_el.value = fin;

  document.querySelectorAll('.gsup-quick-btn').forEach(function(b){
    if (b.dataset.q === q) b.classList.add('gsup-quick-active');
    else b.classList.remove('gsup-quick-active');
  });
  gsupFiltrer();
}

function gsupFiltrer() {
  var debut = document.getElementById('gsup-date-debut').value;
  var fin = document.getElementById('gsup-date-fin').value;
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');

  // Ne garder que les saisies complètes (avec au moins un contenu)
  var liste = tout.filter(function(g){
    return (g.coach||'').trim() !== '' || (g.constat||'').trim() !== '' || (g.verbatim||'').trim() !== '';
  });

  if (debut) liste = liste.filter(function(g){ return (g.date_creation||'') >= debut; });
  if (fin)   liste = liste.filter(function(g){ return (g.date_creation||'') <= fin; });

  // Trier : plus récent en haut, puis par agent
  liste.sort(function(a,b){
    var d = (b.date_creation||'').localeCompare(a.date_creation||'');
    if (d !== 0) return d;
    return (b.id||'').localeCompare(a.id||'');
  });

  gsupDerniereListe = liste;

  var lbl = document.getElementById('gsup-periode-label');
  if (lbl) {
    if (!debut && !fin) lbl.textContent = 'Toutes les saisies';
    else if (debut === fin) lbl.textContent = 'Le ' + gsupFormatDate(debut);
    else lbl.textContent = 'Du ' + (debut ? gsupFormatDate(debut) : '…') + ' au ' + (fin ? gsupFormatDate(fin) : '…');
  }

  gsupAfficherTableau();
}

function gsupFormatDate(iso) {
  if (!iso) return '';
  var p = iso.split('-');
  if (p.length === 3) return p[2] + '/' + p[1] + '/' + p[0];
  return iso;
}

function gsupAfficherTableau() {
  var tbody = document.getElementById('gsup-tbody');
  var empty = document.getElementById('gsup-empty');
  if (!tbody) return;
  var liste = gsupDerniereListe || [];
  var total = liste.length;

  if (total === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
  } else {
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = liste.map(function(g, i){
      var num = total - i;
      var parts = (g.date_creation||'').split('-');
      var dateFr = parts.length === 3 ? parts[2] + '/' + parts[1] + '/' + parts[0] : '—';
      var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);

      // Vignettes cliquables + bouton "+" pour ajouter une capture
      var capHtml = '';
      if (caps.length > 0) {
        capHtml = caps.map(function(c, ci){
          return '<img src="' + c + '" ' +
                 'onclick="ouvrirLightbox(\'' + g.id + '\',' + ci + ')" ' +
                 'style="width:28px;height:28px;object-fit:cover;border-radius:4px;border:1px solid #dee2e6;cursor:pointer;vertical-align:middle;margin-right:2px" ' +
                 'title="Capture ' + (ci+1) + ' — cliquer pour agrandir">';
        }).join('');
      } else {
        capHtml = '<span style="color:#adb5bd;font-size:11px">—</span>';
      }
      // Bouton d'ajout de capture (pointillés jaunes comme dans l'image 1)
      var capBtnAdd = '<label style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:1.5px dashed #FFC300;border-radius:4px;cursor:pointer;vertical-align:middle;margin-left:2px;color:#FFC300;font-weight:700;font-size:14px" ' +
                      'title="Ajouter une capture">+' +
                      '<input type="file" accept="image/*" multiple style="display:none" onchange="gsupAjouterCapture(this,\'' + g.id + '\')">' +
                      '</label>';

      // Colorisation de l'action
      var action = g.action || '—';
      var actionHtml = action;
      if (action && action !== '—') {
        var actLow = action.toLowerCase();
        var isAccept = actLow.indexOf('accepté') !== -1 || actLow.indexOf('accepte') !== -1;
        var isRejet = actLow.indexOf('rejet') !== -1;
        if (isAccept) actionHtml = '<span style="background:#198754;color:#fff;padding:3px 8px;border-radius:4px;font-size:10.5px;font-weight:700;display:inline-block">' + action + '</span>';
        else if (isRejet) actionHtml = '<span style="background:#dc3545;color:#fff;padding:3px 8px;border-radius:4px;font-size:10.5px;font-weight:700;display:inline-block">' + action + '</span>';
      }

      // Bouton Modifier (✏ - jaune) - disponible pour superviseur et admin
      var btnEdit = '<button onclick="ouvrirPopupGSM(\'' + g.id + '\')" ' +
                    'style="background:#FFC300;color:#1A1A1A;border:none;padding:5px 14px;border-radius:4px;font-size:13px;font-weight:800;cursor:pointer;line-height:1" ' +
                    'title="Modifier cette ligne">✏</button>';

      // Bouton Supprimer (🗑 - rouge) - disponible uniquement pour admin
      var btnDel = '';
      if (typeof roleActif !== 'undefined' && roleActif === 'admin') {
        btnDel = ' <button onclick="gsupSupprimerLigne(\'' + g.id + '\')" ' +
                 'style="background:#dc3545;color:#fff;border:none;padding:5px 10px;border-radius:4px;font-size:11px;font-weight:700;cursor:pointer;line-height:1;margin-left:3px" ' +
                 'title="Supprimer définitivement (Admin)">🗑</button>';
      }

      return '<tr data-id="' + g.id + '">' +
        '<td style="text-align:center;font-weight:700;color:#6c757d">' + num + '</td>' +
        '<td><strong>' + (g.numero||'—') + '</strong></td>' +
        '<td>' + dateFr + '</td>' +
        '<td>' + (g.coach || '—') + '</td>' +
        '<td>' + (g.constat || '—') + '</td>' +
        '<td>' + (g.piece || '—') + '</td>' +
        '<td>' + (g.verbatim || '—') + '</td>' +
        '<td>' + actionHtml + '</td>' +
        '<td>' + (g.statut_final || '—') + '</td>' +
        '<td>' + (g.traitement || '—') + '</td>' +
        '<td>' + (g.type_id || '—') + '</td>' +
        '<td>' + (g.raison || '—') + '</td>' +
        '<td style="text-align:center;white-space:nowrap">' + capHtml + capBtnAdd + '</td>' +
        '<td style="text-align:center;white-space:nowrap">' + btnEdit + btnDel + '</td>' +
      '</tr>';
    }).join('');
  }

  gsupFiltrerColonnes();
}

// ═══ Ajouter une ou plusieurs captures à une ligne GSM existante ═══
function gsupAjouterCapture(input, gsmId) {
  var files = Array.from(input.files || []);
  if (files.length === 0) return;

  var liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var idx = liste.findIndex(function(x){ return x.id === gsmId; });
  if (idx < 0) { toast('Ligne introuvable', 'er'); return; }

  var promesses = files.map(function(file){
    return new Promise(function(resolve, reject){
      var reader = new FileReader();
      reader.onload = function(e){ resolve(e.target.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  });

  Promise.all(promesses).then(function(dataUrls){
    if (!Array.isArray(liste[idx].captures)) {
      liste[idx].captures = liste[idx].capture ? [liste[idx].capture] : [];
    }
    liste[idx].captures = liste[idx].captures.concat(dataUrls);
    localStorage.setItem(CLE_GSM, JSON.stringify(liste));

    // 🔥 Firebase
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
        fbSet('gsm/' + gsmId, liste[idx]).catch(function(e){console.warn(e);});
      }
    } catch(e){}

    toast('✅ ' + dataUrls.length + ' capture(s) ajoutée(s)', 'ok');
    input.value = '';
    if (typeof gsupFiltrer === 'function') gsupFiltrer();
  }).catch(function(err){
    console.error(err);
    toast('✗ Erreur ajout capture : ' + err.message, 'er');
  });
}

// ═══ Supprimer une ligne GSM (superviseur/admin uniquement) ═══
function gsupSupprimerLigne(gsmId) {
  if (!confirm('⚠ Supprimer définitivement cette ligne GSM ?')) return;

  var liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var idx = liste.findIndex(function(x){ return x.id === gsmId; });
  if (idx < 0) { toast('Ligne introuvable', 'er'); return; }

  liste.splice(idx, 1);
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));

  // 🔥 Firebase
  try {
    if (typeof FB_MODE !== 'undefined' && FB_MODE && window.FB) {
      window.FB.remove(window.FB.ref(window.FB.db, 'gsm/' + gsmId)).catch(function(e){console.warn(e);});
    }
  } catch(e){}

  toast('🗑 Ligne supprimée', 'ok');
  if (typeof ajouterLog === 'function') try { ajouterLog('Suppression ligne GSM ' + gsmId); } catch(e){}

  if (typeof gsupFiltrer === 'function') gsupFiltrer();
}

function gsupFiltrerColonnes() {
  var tbody = document.getElementById('gsup-tbody');
  if (!tbody) return;
  var sg_el = document.getElementById('gsup-search-global');
  var globalQ = sg_el ? (sg_el.value || '').toLowerCase().trim() : '';
  var colFilters = {};
  for (var c = 1; c <= 13; c++) {
    var inp = document.getElementById('gsup-colf-' + c);
    if (inp) {
      var v = (inp.value || '');
      if (v.indexOf('\u0001') === 0) {
        var arr = v.split('\u0001').filter(function(x){ return x !== ''; });
        colFilters[c] = { type: 'multi', values: arr };
      } else {
        var vt = v.toLowerCase().trim();
        if (vt) colFilters[c] = { type: 'contient', value: vt };
      }
    }
  }

  var rows = tbody.querySelectorAll('tr');
  var nbVisibles = 0;
  rows.forEach(function(row){
    var cells = row.querySelectorAll('td');
    var visible = true;
    if (globalQ) {
      var allText = row.textContent.toLowerCase();
      if (allText.indexOf(globalQ) === -1) visible = false;
    }
    if (visible) {
      Object.keys(colFilters).forEach(function(col){
        if (!visible) return;
        var idx = parseInt(col, 10);
        if (!cells[idx]) { visible = false; return; }
        var cellTxt = (cells[idx].textContent || '').trim();
        var f = colFilters[col];
        if (f.type === 'multi') {
          var valCell = cellTxt || '(vide)';
          if (f.values.indexOf(valCell) === -1) visible = false;
        } else {
          if (cellTxt.toLowerCase().indexOf(f.value) === -1) visible = false;
        }
      });
    }
    row.style.display = visible ? '' : 'none';
    if (visible) nbVisibles++;
  });

  // Mettre à jour l'indicateur actif sur les icônes
  for (var c2 = 1; c2 <= 13; c2++) {
    var ico = document.querySelector('#gsup-table th .cap-hdr-ico[onclick*="event,' + c2 + ')"]');
    if (ico) {
      if (colFilters[c2]) ico.classList.add('cap-hdr-active');
      else ico.classList.remove('cap-hdr-active');
    }
  }

  var badge = document.getElementById('gsup-badge-count');
  if (badge) badge.textContent = nbVisibles + ' saisie(s)';
}

// Popover de filtre style Excel pour Compilation GSM
function gsupOuvrirFiltrePopover(evt, col) {
  evt.stopPropagation();
  var existant = document.getElementById('cap-popover-active');
  if (existant && existant.dataset.col == col && existant.dataset.source === 'gsup') { capFermerPopover(); return; }
  capFermerPopover();

  var ico = evt.target.closest('.cap-hdr-ico') || evt.target;
  var rect = ico.getBoundingClientRect();
  var inp = document.getElementById('gsup-colf-' + col);
  var valCour = inp ? (inp.value || '') : '';

  var titres = {1:'Agent',2:'Numéro',3:'Date',4:'Coach',5:'Constat',6:'Pièce',7:'Verbatim',8:'Action',9:'Statut',10:'Traitement',11:'Type ident.',12:'Raison',13:'Captures'};
  var titre = titres[col] || 'Filtrer';

  var tbody = document.getElementById('gsup-tbody');
  var valeursSet = {};
  if (tbody) {
    tbody.querySelectorAll('tr').forEach(function(row){
      var cells = row.querySelectorAll('td');
      if (cells[col]) {
        var v = (cells[col].textContent || '').trim();
        if (!v) v = '(vide)';
        valeursSet[v] = (valeursSet[v] || 0) + 1;
      }
    });
  }
  var valeurs = Object.keys(valeursSet).sort(function(a,b){
    if (a === '(vide)') return 1;
    if (b === '(vide)') return -1;
    return a.localeCompare(b, 'fr', {numeric:true});
  });

  var valeursSelectionnees = null;
  if (valCour && valCour.indexOf('\u0001') === 0) {
    valeursSelectionnees = valCour.split('\u0001').filter(function(v){ return v !== ''; });
  }

  var pop = document.createElement('div');
  pop.className = 'cap-popover cap-popover-excel';
  pop.id = 'cap-popover-active';
  pop.dataset.col = col;
  pop.dataset.source = 'gsup';
  pop.onclick = function(e){ e.stopPropagation(); };

  var listHtml = '';
  valeurs.forEach(function(v){
    var checked = (valeursSelectionnees === null || valeursSelectionnees.indexOf(v) !== -1);
    var nb = valeursSet[v];
    var libelle = v === '(vide)' ? '<em style="color:#adb5bd">(vide)</em>' : _capEscape(v);
    listHtml += '<label class="cap-pop-item">' +
      '<input type="checkbox" class="cap-pop-cb" data-val="' + _capEscape(v) + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="cap-pop-lbl">' + libelle + '</span>' +
      '<span class="cap-pop-count">' + nb + '</span>' +
      '</label>';
  });

  pop.innerHTML =
    '<div class="cap-popover-title">Filtrer par ' + titre + '</div>' +
    '<div class="cap-pop-search-box">' +
      '<input type="text" id="cap-pop-search" placeholder="🔍 Rechercher..." autocomplete="off">' +
    '</div>' +
    '<div class="cap-pop-actions-top">' +
      '<button type="button" onclick="capPopToutCocher(true)">☑ Tout</button>' +
      '<button type="button" onclick="capPopToutCocher(false)">☐ Rien</button>' +
    '</div>' +
    '<div class="cap-pop-list" id="cap-pop-list">' + listHtml + '</div>' +
    '<div class="cap-popover-btns">' +
      '<button class="cap-pop-clear" onclick="gsupAppliquerFiltreCol(' + col + ',true)">✕ Effacer filtre</button>' +
      '<button onclick="capFermerPopover()">Annuler</button>' +
      '<button class="cap-pop-apply" onclick="gsupAppliquerFiltreCol(' + col + ',false)">Appliquer</button>' +
    '</div>';

  document.body.appendChild(pop);

  var popW = 280;
  var popH = Math.min(380, 170 + valeurs.length * 28);
  var vw = window.innerWidth, vh = window.innerHeight, marge = 8;
  var left = rect.left;
  if (left + popW > vw - marge) left = Math.max(marge, vw - popW - marge);
  var top = rect.bottom + 4;
  if (top + popH > vh - marge) top = Math.max(marge, rect.top - popH - 4);
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  pop.style.width = popW + 'px';

  setTimeout(function(){
    var sinp = document.getElementById('cap-pop-search');
    if (sinp) {
      sinp.focus();
      sinp.oninput = function(){
        var q = this.value.toLowerCase().trim();
        document.querySelectorAll('#cap-pop-list .cap-pop-item').forEach(function(it){
          var cb = it.querySelector('.cap-pop-cb');
          var v = cb ? (cb.dataset.val || '').toLowerCase() : '';
          it.style.display = (!q || v.indexOf(q) !== -1) ? '' : 'none';
        });
      };
      sinp.onkeydown = function(e){
        if (e.key === 'Escape') { e.preventDefault(); capFermerPopover(); }
        else if (e.key === 'Enter') { e.preventDefault(); gsupAppliquerFiltreCol(col, false); }
      };
    }
  }, 20);
}

function gsupAppliquerFiltreCol(col, effacer) {
  var inp = document.getElementById('gsup-colf-' + col);
  if (inp) {
    if (effacer) {
      inp.value = '';
    } else {
      var cbs = document.querySelectorAll('#cap-pop-list .cap-pop-cb');
      var total = cbs.length;
      var selection = [];
      cbs.forEach(function(cb){ if (cb.checked) selection.push(cb.dataset.val); });
      if (selection.length === 0) {
        inp.value = '\u0001__NONE__\u0001';
      } else if (selection.length === total) {
        inp.value = '';
      } else {
        inp.value = '\u0001' + selection.join('\u0001') + '\u0001';
      }
    }
  }
  capFermerPopover();
  gsupFiltrerColonnes();
}

// Export Excel de la compilation GSM
function gsupExporterExcel() {
  try {
    var liste = gsupDerniereListe || [];
    if (!liste.length) { toast('Aucune donnée à exporter', 'er'); return; }
    var data = [
      ['Agent','Numéro','Date','Coach','Constat','Pièce','Verbatim','Action','Statut','Traitement','Type ident.','Raison','Nb captures']
    ];
    liste.forEach(function(g){
      var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
      data.push([
        g.agent_ctrl || '',
        g.numero || '',
        g.date_creation || '',
        g.coach || '',
        g.constat || '',
        g.piece || '',
        g.verbatim || '',
        g.action || '',
        g.statut_final || '',
        g.traitement || '',
        g.type_id || '',
        g.raison || '',
        caps.length
      ]);
    });
    if (typeof exporterExcel === 'function') {
      exporterExcel(data, 'Compilation_GSM', 'Compilation GSM');
      toast('Export Excel téléchargé ✓', 'ok');
    } else {
      toast("Fonction d'export indisponible", 'er');
    }
  } catch(e){ console.warn('[gsupExporterExcel]', e); toast('Erreur export', 'er'); }
}

// ═══════════════════════════════════════════════════════════════════
// ═══ IMPORT NOTES QUALITÉ (superviseur/admin)
// ═══════════════════════════════════════════════════════════════════
function impnImporter() {
  var fileEl = document.getElementById('impn-file');
  var file = fileEl.files[0];
  var mois = parseInt(document.getElementById('impn-mois').value, 10);
  var annee = parseInt(document.getElementById('impn-annee').value, 10);

  if (!file) { _impnStatus('⚠ Veuillez sélectionner un fichier Excel', 'er'); return; }
  if (!mois || !annee) { _impnStatus('⚠ Sélectionnez mois et année', 'er'); return; }

  _impnStatus('⏳ Lecture du fichier...', 'info');

  var reader = new FileReader();
  reader.onload = function(e){
    try {
      var data = new Uint8Array(e.target.result);
      var wb = XLSX.read(data, {type:'array'});

      // ═══ Feuilles attendues ═══
      var campagnesMap = {
        'CAMPAGNE BO MTN':       'BO_MTN',
        'CAMPAGNE AIRTEL MONEY': 'AIRTEL_MONEY',
        'CAMPAGNE HVC COMBO':    'HVC_COMBO'
      };

      // Charger tableau existant (format unifié : tableau d'objets plats)
      var notesExist = JSON.parse(localStorage.getItem('mcc_notes_qualite') || '[]');
      // Sécurité : si l'ancien format était un objet, on repart propre
      if (!Array.isArray(notesExist)) notesExist = [];

      var totalAjout = 0, totalMaj = 0;
      var campagnesLues = [];

      Object.keys(campagnesMap).forEach(function(expectedName){
        var realName = wb.SheetNames.find(function(sn){
          return sn.trim().toUpperCase() === expectedName.toUpperCase();
        });
        if (!realName) return;

        var ws = wb.Sheets[realName];
        var campagne = campagnesMap[expectedName];
        var aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
        if (aoa.length < 5) return;

        console.log('[impnImporter] Feuille "' + realName + '" : ' + aoa.length + ' lignes lues');

        // ═══ Détection automatique des colonnes en scannant la ligne d'en-tête ═══
        // On cherche toutes les lignes contenant "NOM ET PRENOM" ou "NOMS ET PRENOMS"
        // (peut apparaître plusieurs fois = 2 blocs parallèles)
        var blocs = [];  // liste de { nom, statut, w1, w2, w3, w4, tl, backup, com, side }
        for (var hr = 0; hr < Math.min(aoa.length, 20); hr++) {
          var headerRowData = aoa[hr] || [];
          var nomCols = [];
          for (var ci = 0; ci < headerRowData.length; ci++) {
            var rawVal = headerRowData[ci];
            // Normalisation robuste : trim + retirer sauts de ligne + espaces insécables
            var hv = String(rawVal || '')
              .replace(/\u00A0/g, ' ')   // espace insécable
              .replace(/[\r\n\t]+/g, ' ') // sauts de ligne et tabs
              .trim();
            // Matche "NOM ET PRENOM", "NOMS ET PRENOMS", "NOM ET PRÉNOM" etc.
            if (/NOM[S]?\s*ET\s*PR[EÉ]NOM[S]?/i.test(hv)) {
              nomCols.push(ci);
            }
          }
          if (nomCols.length > 0) {
            // Construire les indices relatifs depuis la colonne NOM
            nomCols.forEach(function(nomCol, bi){
              // On cherche les colonnes suivantes dans la même ligne d'en-tête
              var b = { nom: nomCol, side: bi === 0 ? 'g' : 'd' };
              // STATUT = colonne juste après NOM
              b.statut = nomCol + 1;
              // Colonnes W1–W4 : les 4 colonnes suivantes
              b.w1 = nomCol + 2;
              b.w2 = nomCol + 3;
              b.w3 = nomCol + 4;
              b.w4 = nomCol + 5;
              // Moyenne : nomCol + 6
              // QUIZ : nomCol + 7
              // TL : nomCol + 8
              b.tl = nomCol + 8;
              // Backup : nomCol + 9
              b.backup = nomCol + 9;
              // Commentaire (HVC) : nomCol + 10
              b.com = nomCol + 10;
              blocs.push(b);
            });
            // On a trouvé une ligne d'en-tête, on continue à scanner
            // car il peut y avoir plusieurs groupes (CDD, PRESTATAIRES...)
          }
        }

        if (blocs.length === 0) {
          console.warn('[impnImporter] Aucun en-tête "NOM ET PRENOM" trouvé dans "' + realName + '"');
          // Debug : afficher le contenu des 10 premières lignes pour voir ce qu'il y a
          console.warn('[impnImporter] Contenu des 10 premières lignes :');
          for (var dh = 0; dh < Math.min(10, aoa.length); dh++) {
            var dline = (aoa[dh] || []).map(function(v, i){
              var s = String(v || '').trim();
              return s ? '[' + i + ']=' + s.substring(0, 30) : null;
            }).filter(Boolean).join(' | ');
            if (dline) console.warn('  R' + (dh+1) + ': ' + dline);
          }
          return;
        }
        console.log('[impnImporter] Feuille "' + realName + '" : ' + blocs.length + ' blocs d\'en-tête détectés');

        // On ne garde que les 2 premiers blocs (gauche + droite) pour éviter les doublons
        // car les en-têtes se répètent pour chaque groupe de statut
        var blocsUniques = {};
        blocs.forEach(function(b){
          var key = b.nom;  // colonne NOM
          if (!blocsUniques[key]) blocsUniques[key] = b;
        });
        var blocsFinal = Object.values(blocsUniques);
        console.log('[impnImporter] Colonnes NOM détectées : ' + blocsFinal.map(function(b){return b.nom;}).join(', '));

        // ═══ Détecter le format : BO_MTN (1 ligne/agent) ou AM/HVC (4 lignes/agent avec Hebdo1..4) ═══
        // Regarder la 1ère ligne de données après l'en-tête : si col avant NOM contient "Hebdo" → format par hebdos
        var formatHebdo = false;
        if (blocsFinal.length > 0) {
          var firstBloc = blocsFinal[0];
          for (var rr = 0; rr < aoa.length; rr++) {
            var testVal = String((aoa[rr] || [])[firstBloc.nom - 1] || '').trim();
            if (/^Hebdo/i.test(testVal)) { formatHebdo = true; break; }
          }
        }
        console.log('[impnImporter] Format détecté pour "' + realName + '" : ' + (formatHebdo ? 'HEBDO (4 lignes/agent)' : 'BO_MTN (1 ligne/agent)'));

        var lignesVues = 0, lignesRejetees = 0;
        // Pour format HEBDO : on accumule par agent (clé = nom normalisé)
        var accumHebdo = { g: {}, d: {} };

        for (var r = 0; r < aoa.length; r++) {
          var row = aoa[r] || [];
          blocsFinal.forEach(function(c, bi){
            var side = bi === 0 ? 'g' : 'd';
            var nom    = String(row[c.nom]    || '').trim();
            var statut = String(row[c.statut] || '').trim();

            // Rejet silencieux : ligne complètement vide sur cette colonne
            if (!nom) return;
            lignesVues++;

            // Rejet des lignes d'en-tête et moyennes
            if (/^NOM[S]?\s*ET\s*PR[EÉ]NOM[S]?/i.test(nom)) { lignesRejetees++; return; }
            if (/^Moyenne/i.test(nom))            { lignesRejetees++; return; }
            if (/^N°$/i.test(nom))                { lignesRejetees++; return; }
            if (/^PERIODE$/i.test(nom))           { lignesRejetees++; return; }

            // Nom trop court → probable parasite
            if (nom.length < 3) { lignesRejetees++; return; }

            // Statut obligatoire mais plus tolérant
            if (!statut) { lignesRejetees++; return; }
            // Accepter tout statut qui contient CDD, PRESTATAIRE, CDI, STAGIAIRE, AGENT
            if (!/CDD|PRESTATAIRE|CDI|STAGIAIRE|AGENT/i.test(statut)) {
              lignesRejetees++;
              return;
            }

            var equipe = side === 'g' ? 'Cleave' : 'Dandy';

            function parseNote(v) {
              if (v === null || v === undefined) return null;
              var s = String(v).trim();
              if (!s || s === '-' || s === '–') return null;
              if (/démission|demission/i.test(s)) return {special:'Démission'};
              if (/^malade$/i.test(s))             return {special:'Malade'};
              if (/permissionnaire/i.test(s))      return {special:'Permissionnaire'};
              if (/^N\.?E$/i.test(s))              return {special:'N.E'};
              if (/congé|conge/i.test(s))          return {special:'Congé'};
              var cleaned = s.replace('%','').replace(',','.').trim();
              var n = parseFloat(cleaned);
              if (isNaN(n)) return null;
              if (n > 1.01) n = n / 100;
              return {val: Math.max(0, Math.min(1, n))};
            }
            function extract(col) {
              var p = parseNote(row[col]);
              if (!p) return {note:null, sw:null};
              if (p.special) return {note:null, sw:p.special};
              return {note:p.val, sw:null};
            }

            // ═══ Gestion format HEBDO (AM/HVC) vs BO_MTN direct ═══
            var periodeCell = c.nom >= 1 ? String(row[c.nom - 1] || '').trim() : '';
            var hebdoMatch = periodeCell.match(/Hebdo\s*([1-4])/i);

            if (formatHebdo && hebdoMatch) {
              // Cette ligne représente 1 hebdo d'un agent (dans AM/HVC)
              // Les 4 colonnes w1-w4 contiennent en fait ECC/ECA/ECCo/ENC (critères)
              var crits = [extract(c.w1), extract(c.w2), extract(c.w3), extract(c.w4)];
              var valsCrits = crits.filter(function(x){ return x.note !== null; }).map(function(x){ return x.note; });
              var moyHebdo = valsCrits.length > 0 ? (valsCrits.reduce(function(a,b){return a+b;},0) / valsCrits.length) : null;
              var swSpecial = null;
              crits.forEach(function(x){ if (x.sw && !swSpecial) swSpecial = x.sw; });

              var weekNum = parseInt(hebdoMatch[1]);
              var agKey = nom.toUpperCase().replace(/\s+/g,'_');
              if (!accumHebdo[side][agKey]) {
                accumHebdo[side][agKey] = {
                  nom: nom, statut: statut,
                  tl: String(row[c.tl] || '').trim(),
                  backup: String(row[c.backup] || '').trim(),
                  com: String(row[c.com] || '').trim(),
                  w1:{note:null,sw:null}, w2:{note:null,sw:null}, w3:{note:null,sw:null}, w4:{note:null,sw:null}
                };
              }
              var ag = accumHebdo[side][agKey];
              ag['w' + weekNum] = { note: moyHebdo, sw: swSpecial };
              var thisCom = String(row[c.com] || '').trim();
              if (thisCom) ag.com = thisCom;
              return;  // ne pas enregistrer cette ligne seule → sera traitée en fin de feuille
            }

            // Format BO_MTN : 1 ligne = 1 agent, W1-W4 dans les 4 colonnes directement
            var w1 = extract(c.w1);
            var w2 = extract(c.w2);
            var w3 = extract(c.w3);
            var w4 = extract(c.w4);

            // Matricule = nom normalisé (majuscule, underscores). C'est stable et utilisable côté agent.
            var matricule = nom.toUpperCase()
              .replace(/[^A-Z0-9 ]/g,'')
              .replace(/\s+/g,'_')
              .substring(0, 60);

            var id = matricule + '_' + annee + '_' + String(mois).padStart(2,'0') + '_' + campagne;
            var isHvc = (campagne === 'HVC_COMBO');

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
              statut_w1: w1.sw,
              statut_w2: w2.sw,
              statut_w3: w3.sw,
              statut_w4: w4.sw,
              commentaire_w1: '',
              commentaire_w2: '',
              commentaire_w3: '',
              commentaire_w4: isHvc ? String(row[c.com] || '').trim() : '',
              tl: String(row[c.tl] || '').trim(),
              backup: String(row[c.backup] || '').trim(),
              imported_at: Date.now()
            };

            // Moyenne
            var notesV = [note.note_w1, note.note_w2, note.note_w3, note.note_w4]
              .filter(function(n){ return n !== null && !isNaN(n); });
            note.moyenne = notesV.length ? (notesV.reduce(function(a,b){return a+b;},0) / notesV.length) : null;

            var idx = notesExist.findIndex(function(n){ return n.id === note.id; });
            if (idx >= 0) { notesExist[idx] = note; totalMaj++; }
            else { notesExist.push(note); totalAjout++; }

            // 🔥 Firebase
            try { fbSet('notes_qualite/' + note.id, note).catch(function(e){console.warn(e);}); } catch(e){}
          });
        }

        // ═══ Flush des agents HEBDO accumulés (format AM/HVC) ═══
        if (formatHebdo) {
          ['g','d'].forEach(function(side){
            var equipe = (side === 'g') ? 'Cleave' : 'Dandy';
            var isHvcFlush = (campagne === 'HVC_COMBO');
            Object.keys(accumHebdo[side]).forEach(function(agKey){
              var ag = accumHebdo[side][agKey];
              var matricule = ag.nom.toUpperCase().replace(/[^A-Z0-9 ]/g,'').replace(/\s+/g,'_').substring(0,60);
              var id = matricule + '_' + annee + '_' + String(mois).padStart(2,'0') + '_' + campagne;
              var note = {
                id: id, matricule: matricule, nom: ag.nom, statut: ag.statut,
                campagne: campagne, equipe: equipe, mois: mois, annee: annee,
                note_w1: ag.w1.note, note_w2: ag.w2.note, note_w3: ag.w3.note, note_w4: ag.w4.note,
                statut_w1: ag.w1.sw, statut_w2: ag.w2.sw, statut_w3: ag.w3.sw, statut_w4: ag.w4.sw,
                commentaire_w1:'', commentaire_w2:'', commentaire_w3:'',
                commentaire_w4: isHvcFlush ? ag.com : '',
                tl: ag.tl, backup: ag.backup, imported_at: Date.now()
              };
              var notesV = [note.note_w1, note.note_w2, note.note_w3, note.note_w4]
                .filter(function(n){ return n !== null && !isNaN(n); });
              note.moyenne = notesV.length ? (notesV.reduce(function(a,b){return a+b;},0) / notesV.length) : null;
              var idx = notesExist.findIndex(function(n){ return n.id === note.id; });
              if (idx >= 0) { notesExist[idx] = note; totalMaj++; }
              else { notesExist.push(note); totalAjout++; }
              try { fbSet('notes_qualite/' + note.id, note).catch(function(e){console.warn(e);}); } catch(e){}
            });
          });
          console.log('[impnImporter] Flush HEBDO : ' + (Object.keys(accumHebdo.g).length + Object.keys(accumHebdo.d).length) + ' agents pour ' + campagne);
        }

        console.log('[impnImporter] Feuille "' + realName + '" : ' + lignesVues + ' noms vus, ' + lignesRejetees + ' rejetés');
        campagnesLues.push(campagne);
      });

      if (campagnesLues.length === 0) {
        _impnStatus('✗ Aucune feuille reconnue. Attendues : CAMPAGNE BO MTN, CAMPAGNE AIRTEL MONEY, CAMPAGNE HVC COMBO', 'er');
        return;
      }

      localStorage.setItem('mcc_notes_qualite', JSON.stringify(notesExist));
      // Marquer le timestamp pour la protection contre écrasement Firebase
      var nowTs = Date.now();
      localStorage.setItem('_mcc_last_notes_import', String(nowTs));
      window._mccLastNotesImport = nowTs;

      _impnStatus('✓ Import réussi — Campagnes : ' + campagnesLues.join(', ') + ' | ' +
                  totalAjout + ' ajout(s), ' + totalMaj + ' mise(s) à jour', 'ok');
      fileEl.value = '';
      if (typeof toast === 'function') toast('Notes qualité importées ✓', 'ok');
      if (typeof ajouterLog === 'function') try { ajouterLog('Import notes qualité ' + mois + '/' + annee + ' : ' + campagnesLues.join('+') + ' (' + (totalAjout+totalMaj) + ')'); } catch(e){}
      // Afficher la liste des notes importées
      try { impnAfficherListe(); } catch(e) { console.warn('impnAfficherListe failed', e); }
    } catch(err) {
      console.error('[impnImporter]', err);
      _impnStatus('✗ Erreur lors de la lecture : ' + err.message, 'er');
    }
  };
  reader.onerror = function(){ _impnStatus('✗ Erreur de lecture du fichier', 'er'); };
  reader.readAsArrayBuffer(file);
}

function _impnParseNote(v) {
  if (v === null || v === undefined || v === '') return null;
  var s = (v + '').trim().replace(',', '.').replace('%', '');
  var n = parseFloat(s);
  if (isNaN(n)) return null;
  // Si > 1, considérer comme pourcentage (ex: 95.8 → 0.958)
  if (n > 1) n = n / 100;
  return Math.max(0, Math.min(1, n));
}

function _impnStatus(msg, type) {
  var el = document.getElementById('impn-status');
  if (!el) return;
  var colors = { ok: '#198754', er: '#dc3545', info: '#0d6efd' };
  el.textContent = msg;
  el.style.color = colors[type] || '#495057';
  el.style.fontWeight = type === 'info' ? '400' : '600';
}

// ═══════════════════════════════════════════════════════════════════
// ═══ IMPORT/GESTION PLANNING (superviseur/admin)
// ═══════════════════════════════════════════════════════════════════
var impplLundiCourant = null; // lundi de la semaine affichée

function _impplGetLundi(date) {
  var d = new Date(date);
  var jour = d.getDay(); // 0=dim, 1=lun, ...
  var diff = jour === 0 ? -6 : (1 - jour);
  d.setDate(d.getDate() + diff);
  d.setHours(0,0,0,0);
  return d;
}

function _impplIsoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function _impplFormatFr(d) {
  return String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0') + '/' + d.getFullYear();
}

function impplChangerSemaine(delta) {
  if (delta === 0) {
    // Aujourd'hui
    impplLundiCourant = _impplGetLundi(new Date());
  } else if (!impplLundiCourant) {
    impplLundiCourant = _impplGetLundi(new Date());
    impplLundiCourant.setDate(impplLundiCourant.getDate() + (delta * 7));
  } else {
    impplLundiCourant.setDate(impplLundiCourant.getDate() + (delta * 7));
  }
  impplAfficherSemaine();
}

function impplAfficherSemaine() {
  if (!impplLundiCourant) impplLundiCourant = _impplGetLundi(new Date());
  var lundi = new Date(impplLundiCourant);
  var dimanche = new Date(lundi); dimanche.setDate(dimanche.getDate() + 6);

  // En-têtes jours
  var joursFr = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
  for (var i = 0; i < 7; i++) {
    var th = document.querySelector('#imppl-table thead th.imppl-jour[data-j="' + i + '"]');
    if (th) {
      var jd = new Date(lundi); jd.setDate(jd.getDate() + i);
      th.innerHTML = joursFr[i] + '<span class="imppl-jour-date">' + String(jd.getDate()).padStart(2,'0') + '/' + String(jd.getMonth()+1).padStart(2,'0') + '</span>';
    }
  }

  // Dates affichées
  document.getElementById('imppl-date-debut').textContent = _impplFormatFr(lundi);
  document.getElementById('imppl-date-fin').textContent = _impplFormatFr(dimanche);

  // Charger planning
  var tout = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
  var debutIso = _impplIsoDate(lundi);
  var finIso = _impplIsoDate(dimanche);
  var semaine = tout.filter(function(p){
    var d = p.date || '';
    return d >= debutIso && d <= finIso;
  });

  // Grouper par agent
  var parAgent = {};
  semaine.forEach(function(p){
    var matricule = (p.matricule || '').toLowerCase();
    if (!matricule) return;
    if (!parAgent[matricule]) {
      parAgent[matricule] = { nom: p.nom || p.matricule, prenom: p.prenom || '', quartier: p.quartier || p.lieu || '', jours: {} };
    } else {
      // Conserver quartier si présent
      if (p.quartier && !parAgent[matricule].quartier) parAgent[matricule].quartier = p.quartier;
    }
    var dayIdx = Math.floor((new Date(p.date).getTime() - lundi.getTime()) / (1000 * 60 * 60 * 24));
    if (dayIdx >= 0 && dayIdx < 7) {
      parAgent[matricule].jours[dayIdx] = p;
    }
  });

  var agents = Object.keys(parAgent).sort(function(a, b){
    return (parAgent[a].nom || a).localeCompare(parAgent[b].nom || b, 'fr');
  });

  document.getElementById('imppl-nb-agents').textContent = agents.length;

  var tbody = document.getElementById('imppl-tbody');
  var empty = document.getElementById('imppl-empty');
  if (agents.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  tbody.innerHTML = agents.map(function(matricule){
    var a = parAgent[matricule];
    var nomMaj = (a.nom || matricule).toUpperCase();
    var prenom = (a.prenom || '').trim();
    var nomComplet = '<span class="imppl-agent-nom">' + nomMaj + '</span>' + (prenom ? ' <span style="color:#495057;font-size:11px">' + prenom + '</span>' : '');
    var nomPrenomHaut = prenom ? '<div class="imppl-agent-prenom">' + (a.prenom || '').toUpperCase() + '</div>' : '';

    var cells = '';
    for (var j = 0; j < 7; j++) {
      var p = a.jours[j];
      if (p) {
        var act = (p.activite || '').trim();
        var horaire = '';
        if (p.heure_debut && p.heure_fin) {
          horaire = (p.heure_debut + '').replace(':', 'h') + '-' + (p.heure_fin + '').replace(':', 'h') + '00';
          // Format plus court
          horaire = horaire.replace(/h00-/, 'h00-');
        }
        cells += '<td class="imppl-shift">' + _impplBadgeShift(act, horaire) + '</td>';
      } else {
        cells += '<td class="imppl-shift" style="color:#adb5bd">—</td>';
      }
    }

    return '<tr>' +
      '<td>' + nomPrenomHaut + nomComplet + '</td>' +
      '<td style="color:#6c757d;font-size:11px">' + (a.quartier || '') + '</td>' +
      cells + '</tr>';
  }).join('');
}

function _impplBadgeShift(act, horaire) {
  var actLow = (act || '').toLowerCase();
  if (!act) return horaire ? '<span class="imppl-badge imppl-b-work">' + horaire + '</span>' : '—';

  if (actLow === 'free' || actLow.indexOf('free') !== -1 || actLow.indexOf('repos') !== -1) return '<span class="imppl-badge imppl-b-free">Free</span>';
  if (actLow.indexOf('malad') !== -1) return '<span class="imppl-badge imppl-b-maladie">Maladie</span>';
  if (actLow.indexOf('permiss') !== -1) return '<span class="imppl-badge imppl-b-perm">Permissionnaire</span>';
  if (actLow.indexOf('formation') !== -1) return '<span class="imppl-badge imppl-b-formation">Formation</span>';
  if (actLow.indexOf('congé') !== -1 || actLow.indexOf('conge') !== -1) return '<span class="imppl-badge imppl-b-perm">Congé</span>';

  // Si c'est une plage horaire ou un shift
  if (horaire) {
    // Night (20h00-08h00 ou 22h-06h)
    if (horaire.indexOf('20h') === 0 || horaire.indexOf('22h') === 0 || horaire.indexOf('00h') === 0) {
      return '<span class="imppl-badge imppl-b-night">' + horaire + '</span>';
    }
    return '<span class="imppl-badge imppl-b-work">' + horaire + '</span>';
  }
  return '<span class="imppl-badge imppl-b-work">' + act + '</span>';
}

function impplImporter() {
  var fileEl = document.getElementById('imppl-file');
  var file = fileEl.files[0];

  if (!file) { _impplStatus('⚠ Veuillez sélectionner un fichier Excel', 'er'); return; }
  _impplStatus('⏳ Lecture du fichier...', 'info');

  var reader = new FileReader();
  reader.onload = function(e){
    try {
      var data = new Uint8Array(e.target.result);
      var wb = XLSX.read(data, {type:'array', cellDates:true});

      console.log('[impplImporter] Feuilles disponibles :', wb.SheetNames);

      // ═══ Trouver la feuille planning à importer ═══
      // Stratégie triple :
      //  1. Feuilles "PLANNING ..." (filtre strict)
      //  2. Si aucune : feuilles dont l'en-tête ressemble au format attendu (Nom | STATUT | QUARTIER | dates)
      //  3. Sinon : toutes les feuilles du classeur
      var candidats = wb.SheetNames.filter(function(sn){
        return /^PLANNING\s/i.test(sn.trim()) && !/LEGENDE|CRITERES|HEBDO/i.test(sn);
      });
      if (candidats.length === 0) {
        console.log('[impplImporter] Aucune feuille "PLANNING ..." → scan toutes les feuilles');
        candidats = wb.SheetNames.filter(function(sn){
          return !/LEGENDE|CRITERES|HEBDO/i.test(sn);
        });
      }
      console.log('[impplImporter] ' + candidats.length + ' feuilles candidates : ' + candidats.join(', '));

      // ═══ Utilitaires ═══
      // Convertit une valeur cellule (Date/nombre/string) en ISO YYYY-MM-DD
      function cellVersDate(v) {
        if (v === null || v === undefined || v === '') return null;
        if (v instanceof Date && !isNaN(v.getTime())) return v;
        if (typeof v === 'number') {
          // Date Excel sérielle
          var d = new Date(Math.round((v - 25569) * 86400 * 1000));
          if (!isNaN(d.getTime())) return d;
        }
        if (typeof v === 'string') {
          var s = v.trim();
          // Format ISO : 2026-04-20 ou 2026-04-20T...
          var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
          if (m) return new Date(parseInt(m[1]), parseInt(m[2])-1, parseInt(m[3]));
          // Format JJ/MM/AAAA ou JJ-MM-AAAA
          m = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
          if (m) {
            var j = parseInt(m[1]), mois = parseInt(m[2]), an = parseInt(m[3]);
            if (an < 100) an += 2000;
            // Heuristique : si le 1er nombre > 12, c'est le jour (JJ/MM/AAAA)
            // Si le 2e > 12, alors MM/JJ/AAAA américain (inversé)
            if (j > 12 && mois <= 12) {
              return new Date(an, mois - 1, j);
            } else if (mois > 12 && j <= 12) {
              return new Date(an, j - 1, mois);
            } else {
              // Ambigu : prendre JJ/MM (format français par défaut)
              return new Date(an, mois - 1, j);
            }
          }
          // Parse natif JS (essaye aussi formats locaux)
          var dn = new Date(s);
          if (!isNaN(dn.getTime())) return dn;
        }
        return null;
      }

      function dateVersIso(d) {
        return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
      }

      function lireDateDebut(ws) {
        var ao = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
        for (var i = 0; i < Math.min(ao.length, 15); i++) {
          var r = ao[i] || [];
          var c0 = String(r[0] || '').replace(/\u00A0/g,' ').trim().toLowerCase();
          var c1 = String(r[1] || '').replace(/\u00A0/g,' ').trim().toLowerCase();
          if (c0.indexOf('nom') >= 0 && c1.indexOf('statut') >= 0) {
            // Essayer cols D à J (indices 3 à 9) pour trouver la 1ère date
            for (var ci = 3; ci <= 9; ci++) {
              var d = cellVersDate(r[ci]);
              if (d) return d;
            }
            return null;
          }
        }
        return null;
      }

      function dateDepuisNom(sn) {
        var snUp = sn.toUpperCase().replace(/[\u00A0]/g,' ').replace(/\s+/g,' ').trim();
        var moisMap = {
          'JANVIER':0,'JANV':0,'JAN':0,
          'FEVRIER':1,'FÉVRIER':1,'FEV':1,'FÉV':1,
          'MARS':2,
          'AVRIL':3,'AVR':3,
          'MAI':4,
          'JUIN':5,
          'JUILLET':6,'JUIL':6,
          'AOUT':7,'AOÛT':7,'AOU':7,
          'SEPTEMBRE':8,'SEPT':8,'SEP':8,
          'OCTOBRE':9,'OCT':9,
          'NOVEMBRE':10,'NOV':10,
          'DECEMBRE':11,'DÉCEMBRE':11,'DEC':11,'DÉC':11
        };
        var moisNum = -1, cleTrouvee = '';
        Object.keys(moisMap).sort(function(a,b){ return b.length - a.length; }).forEach(function(key){
          if (moisNum < 0 && snUp.indexOf(key) >= 0) {
            moisNum = moisMap[key];
            cleTrouvee = key;
          }
        });
        if (moisNum < 0) return null;
        var annee = null;
        var mA = snUp.match(/\b(20[2-9]\d)\b/);
        if (mA) annee = parseInt(mA[1]);
        else {
          var mShort = snUp.match(new RegExp(cleTrouvee + '\\s*(\\d{2})\\b'));
          if (mShort) {
            var shortYear = parseInt(mShort[1]);
            if (shortYear >= 20 && shortYear <= 40) annee = 2000 + shortYear;
          }
        }
        if (!annee) annee = new Date().getFullYear();
        var mJour = snUp.match(/DU\s*(\d{1,2})\s*AU\s*\d{1,2}/);
        var jour = mJour ? parseInt(mJour[1]) : 1;
        return new Date(annee, moisNum, jour);
      }

      // ═══ Sélectionner la meilleure feuille ═══
      var sheetName = null;
      if (candidats.length === 1) {
        // Une seule candidate → on la prend
        sheetName = candidats[0];
      } else {
        // Plusieurs : choisir celle avec la date la plus récente
        var feuillesAvecDate = [];
        candidats.forEach(function(sn){
          var d = null;
          try { d = lireDateDebut(wb.Sheets[sn]); } catch(e){}
          var source = 'entête';
          if (!d || isNaN(d.getTime())) {
            d = dateDepuisNom(sn);
            source = 'nom';
          }
          if (d && !isNaN(d.getTime())) {
            feuillesAvecDate.push({ name: sn, date: d, source: source });
          }
        });
        console.log('[impplImporter] ' + feuillesAvecDate.length + ' feuille(s) avec date détectée');
        feuillesAvecDate.slice().sort(function(a,b){ return b.date - a.date; }).slice(0, 10).forEach(function(f){
          console.log('  • "' + f.name + '" → ' + f.date.toISOString().substring(0,10) + ' (via ' + f.source + ')');
        });
        if (feuillesAvecDate.length > 0) {
          feuillesAvecDate.sort(function(a, b){ return b.date - a.date; });
          sheetName = feuillesAvecDate[0].name;
        } else {
          sheetName = candidats[candidats.length - 1];
        }
      }
      console.log('[impplImporter] ✓ Feuille sélectionnée : "' + sheetName + '"');

      var ws = wb.Sheets[sheetName];
      var aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
      console.log('[impplImporter] ' + aoa.length + ' lignes lues dans "' + sheetName + '"');

      if (aoa.length < 5) { _impplStatus('✗ Feuille "' + sheetName + '" vide ou invalide', 'er'); return; }

      // Log des 6 premières lignes pour debug
      console.log('[impplImporter] Contenu des 6 premières lignes :');
      for (var di = 0; di < Math.min(6, aoa.length); di++) {
        var dline = (aoa[di] || []).slice(0, 12).map(function(v, i){
          var s = String(v || '').trim();
          return s ? '[' + i + ']=' + s.substring(0, 20) : null;
        }).filter(Boolean).join(' | ');
        console.log('  R' + (di+1) + ': ' + dline);
      }

      // ═══ Trouver la ligne d'en-tête (Nom et prénoms | STATUT | QUARTIER | dates...) ═══
      // Scan jusqu'à la ligne 15 au cas où
      var headerRow = -1;
      for (var i = 0; i < Math.min(aoa.length, 15); i++) {
        var r = aoa[i] || [];
        // Normaliser : enlever espaces insécables et accents
        var c0 = String(r[0] || '')
          .replace(/\u00A0/g, ' ')
          .replace(/[\r\n\t]+/g, ' ')
          .trim().toLowerCase();
        var c1 = String(r[1] || '')
          .replace(/\u00A0/g, ' ')
          .replace(/[\r\n\t]+/g, ' ')
          .trim().toLowerCase();
        if ((c0.indexOf('nom') >= 0) && (c1.indexOf('statut') >= 0)) {
          headerRow = i;
          console.log('[impplImporter] En-tête trouvé en ligne ' + (i+1));
          break;
        }
      }
      if (headerRow < 0) {
        _impplStatus('✗ Ligne d\'en-tête introuvable dans "' + sheetName + '" (attendu : Nom | STATUT | QUARTIER | dates). Vérifiez F12/Console.', 'er');
        return;
      }

      // ═══ Extraire les 7 dates ═══
      // D'abord essayer la ligne d'en-tête, sinon la ligne juste au-dessus (souvent aussi les dates)
      // Aussi, on regarde jusqu'à 12 colonnes de décalage au cas où les dates ne commencent pas exactement en col D
      var headerCells = aoa[headerRow] || [];
      var dates = [];

      // Scanner la ligne d'en-tête pour trouver la 1ère colonne qui contient une date
      var dateStartCol = -1;
      for (var sc = 0; sc < Math.min(headerCells.length, 15); sc++) {
        var d0 = cellVersDate(headerCells[sc]);
        if (d0) { dateStartCol = sc; break; }
      }

      // Si pas trouvé dans la ligne d'en-tête, essayer la ligne juste au-dessus (souvent dupliquée)
      if (dateStartCol < 0 && headerRow > 0) {
        var rowAbove = aoa[headerRow - 1] || [];
        for (var sc2 = 0; sc2 < Math.min(rowAbove.length, 15); sc2++) {
          var d1 = cellVersDate(rowAbove[sc2]);
          if (d1) {
            dateStartCol = sc2;
            headerCells = rowAbove;  // utiliser cette ligne
            console.log('[impplImporter] Dates trouvées en ligne ' + headerRow + ' (au-dessus de l\'en-tête)');
            break;
          }
        }
      }

      // Si TOUJOURS pas trouvé, essayer d'utiliser la date du nom de feuille comme 1er lundi
      if (dateStartCol < 0) {
        var dNom = dateDepuisNom(sheetName);
        if (dNom && !isNaN(dNom.getTime())) {
          console.log('[impplImporter] Aucune date dans l\'en-tête — fallback sur date extraite du nom : ' + dateVersIso(dNom));
          // Générer 7 dates consécutives
          dates = [];
          for (var jj = 0; jj < 7; jj++) {
            var d2 = new Date(dNom);
            d2.setDate(dNom.getDate() + jj);
            dates.push(dateVersIso(d2));
          }
          dateStartCol = 3;  // on assume col D par défaut
        }
      } else {
        // Extraire 7 dates consécutives à partir de dateStartCol
        for (var j = 0; j < 7; j++) {
          var dj = cellVersDate(headerCells[dateStartCol + j]);
          dates.push(dj ? dateVersIso(dj) : null);
        }
        // Si certaines dates manquent (cellules fusionnées...), les combler par incrément
        if (dates[0]) {
          var base = new Date(dates[0]);
          for (var k = 1; k < 7; k++) {
            if (!dates[k]) {
              var dk = new Date(base);
              dk.setDate(base.getDate() + k);
              dates[k] = dateVersIso(dk);
            }
          }
        }
      }

      console.log('[impplImporter] Dates détectées :', dates, '| colonne de départ : ' + dateStartCol);

      if (!dates[0]) {
        _impplStatus('✗ Impossible de lire les dates en ligne ' + (headerRow+1) + '. Vérifiez F12/Console.', 'er');
        return;
      }

      // Si le décalage de colonne est différent de 3 (D), on adapte le pas des jours
      var jourOffset = (dateStartCol >= 0) ? dateStartCol : 3;

      // ═══ Remplacer les entrées de la semaine importée dans localStorage ═══
      var plExist = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
      if (!Array.isArray(plExist)) plExist = [];
      var debutIso = dates[0];
      var finIso   = dates[6] || dates[0];

      // Retirer les entrées de la semaine importée (évite doublons quand on réimporte)
      plExist = plExist.filter(function(p){
        var d = p.date || '';
        return !(d >= debutIso && d <= finIso);
      });

      function parseHoraire(val) {
        if (val === null || val === undefined) return {type:'vide'};
        var s = String(val).trim();
        if (!s) return {type:'vide'};
        if (/^FREE$/i.test(s))              return {type:'repos',   libelle:'FREE'};
        if (/^malade$|maladie/i.test(s))    return {type:'indispo', libelle:'Maladie'};
        if (/permission/i.test(s))          return {type:'indispo', libelle:'Permissionnaire'};
        if (/congé|conge/i.test(s))         return {type:'indispo', libelle:'Congé annuel'};
        if (/démission|demission/i.test(s))  return {type:'indispo', libelle:'Démission'};
        var m = s.match(/(\d{1,2})\s*[hH:]\s*(\d{2})\s*[-–]\s*(\d{1,2})\s*[hH:]\s*(\d{2})/);
        if (m) {
          return {
            type:'travail',
            debut: String(m[1]).padStart(2,'0') + ':' + m[2],
            fin:   String(m[3]).padStart(2,'0') + ':' + m[4],
            libelle: s
          };
        }
        return {type:'autre', libelle:s};
      }

      var ajout = 0, agentsLus = 0;
      for (var r = headerRow + 1; r < aoa.length; r++) {
        var row = aoa[r] || [];
        var nom = String(row[0] || '').trim();
        var statut = String(row[1] || '').trim();
        var quartier = String(row[2] || '').trim();

        if (!nom) continue;
        if (/^\d{1,2}[hH:]\d{2}/.test(nom)) break;     // zone totaux ex: 07H30-14H00
        if (/^Total/i.test(nom)) break;
        if (!statut || !/CDD|PRESTATAIRE/i.test(statut)) continue;

        agentsLus++;

        // Matricule = nom normalisé majuscules + underscores
        var matricule = nom.toUpperCase()
          .replace(/[^A-Z0-9 ]/g,'')
          .replace(/\s+/g,'_')
          .substring(0, 60);

        for (var j = 0; j < 7; j++) {
          var dateStr = dates[j];
          if (!dateStr) continue;
          var h = parseHoraire(row[jourOffset + j]);
          if (h.type === 'vide') continue;

          var plan = {
            id: matricule + '_' + dateStr,
            matricule: matricule,
            nom: nom,
            statut: statut,
            quartier: quartier,
            date: dateStr,
            type: h.type,
            horaire: h.libelle || '',
            heure_debut: h.debut || '',
            heure_fin: h.fin || '',
            activite: (h.type === 'travail' ? (h.libelle || 'Service') :
                       h.type === 'repos'   ? 'Free' :
                       h.type === 'indispo' ? h.libelle : (h.libelle || '')),
            lieu: quartier,
            imported_at: Date.now()
          };

          plExist.push(plan);
          ajout++;

          // 🔥 Firebase
          try { fbSet('planning/' + plan.id, plan).catch(function(e){console.warn(e);}); } catch(e){}
        }
      }

      localStorage.setItem('mcc_planning', JSON.stringify(plExist));
      // Marquer le timestamp pour la protection contre écrasement Firebase
      var nowTs2 = Date.now();
      localStorage.setItem('_mcc_last_plan_import', String(nowTs2));
      window._mccLastPlanImport = nowTs2;

      _impplStatus('✓ Feuille "' + sheetName + '" | ' + agentsLus + ' agents, ' +
                   ajout + ' entrées | Semaine ' + dates[0] + ' → ' + dates[6], 'ok');
      fileEl.value = '';
      if (typeof toast === 'function') toast('Planning importé ✓', 'ok');
      if (typeof ajouterLog === 'function') try { ajouterLog('Import planning ' + sheetName + ' : ' + agentsLus + ' agents (' + ajout + ' entrées)'); } catch(e){}

      // Afficher automatiquement la semaine importée
      impplLundiCourant = _impplGetLundi(new Date(dates[0] + 'T00:00:00'));
      impplAfficherSemaine();
    } catch(err) {
      console.error('[impplImporter]', err);
      _impplStatus('✗ Erreur : ' + err.message, 'er');
    }
  };
  reader.onerror = function(){ _impplStatus('✗ Erreur de lecture du fichier', 'er'); };
  reader.readAsArrayBuffer(file);
}

function _impplParseDate(v) {
  if (!v) return null;
  // Format Excel numérique
  if (typeof v === 'number') {
    var d = XLSX.SSF.parse_date_code(v);
    if (d) return d.y + '-' + String(d.m).padStart(2,'0') + '-' + String(d.d).padStart(2,'0');
  }
  // Format texte
  var s = (v + '').trim();
  // YYYY-MM-DD déjà OK
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  // DD/MM/YYYY
  var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) {
    var y = m[3]; if (y.length === 2) y = '20' + y;
    return y + '-' + m[2].padStart(2,'0') + '-' + m[1].padStart(2,'0');
  }
  // Tentative parse
  var d2 = new Date(s);
  if (!isNaN(d2.getTime())) return _impplIsoDate(d2);
  return null;
}

function _impplStatus(msg, type) {
  var el = document.getElementById('imppl-status');
  if (!el) return;
  var colors = { ok: '#198754', er: '#dc3545', info: '#0d6efd' };
  el.textContent = msg;
  el.style.color = colors[type] || '#495057';
  el.style.fontWeight = type === 'info' ? '400' : '600';
}

// ═══ Nettoyage automatique des anciennes entrées invalides du planning ═══
// Supprime les entrées sans date valide (format YYYY-MM-DD) ou sans matricule.
// Exécuté une seule fois par session, au chargement.
(function _impplNettoyerAuto(){
  try {
    var plans = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
    if (!Array.isArray(plans)) return;
    var before = plans.length;
    var clean = plans.filter(function(p){
      if (!p || typeof p !== 'object') return false;
      if (!p.matricule) return false;
      if (!p.date || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return false;
      return true;
    });
    if (clean.length !== before) {
      localStorage.setItem('mcc_planning', JSON.stringify(clean));
      console.log('[planning] Nettoyage auto : ' + (before - clean.length) + ' entrées invalides supprimées');
    }
  } catch(e) { console.warn('[planning] nettoyage auto échoué', e); }
})();

// Fonction manuelle : bouton admin "tout effacer"
function impplReinitialiser() {
  if (!confirm('⚠ Effacer TOUTES les entrées de planning ?\n\nCeci supprime aussi les données Firebase.')) return;
  try {
    localStorage.removeItem('mcc_planning');
    if (window.FB_READY && window.FB) {
      window.FB.remove(window.FB.ref(window.FB.db, 'planning')).catch(function(e){console.warn(e);});
    }
    _impplStatus('✓ Toutes les entrées de planning ont été effacées', 'ok');
    if (typeof toast === 'function') toast('Planning réinitialisé ✓', 'ok');
    if (typeof impplAfficherSemaine === 'function') impplAfficherSemaine();
  } catch(e) {
    _impplStatus('✗ Erreur : ' + e.message, 'er');
  }
}

function impnReinitialiser() {
  if (!confirm('⚠ Effacer TOUTES les notes qualité ?\n\nCeci supprime aussi les données Firebase.')) return;
  try {
    localStorage.removeItem('mcc_notes_qualite');
    if (window.FB_READY && window.FB) {
      window.FB.remove(window.FB.ref(window.FB.db, 'notes_qualite')).catch(function(e){console.warn(e);});
    }
    _impnStatus('✓ Toutes les notes qualité ont été effacées', 'ok');
    if (typeof toast === 'function') toast('Notes réinitialisées ✓', 'ok');
  } catch(e) {
    _impnStatus('✗ Erreur : ' + e.message, 'er');
  }
}

function impnAfficherListe() {
  var zone = document.getElementById('impn-liste-zone');
  if (!zone) return;
  var raw = localStorage.getItem('mcc_notes_qualite') || '[]';
  var notes;
  try { notes = JSON.parse(raw); } catch(e) { notes = []; }
  if (!Array.isArray(notes)) {
    // Ancien format objet → essayer de l'aplatir
    var flat = [];
    Object.keys(notes || {}).forEach(function(cle){
      Object.keys(notes[cle] || {}).forEach(function(matr){
        var n = notes[cle][matr];
        flat.push({ matricule: matr, nom: n.nom, _legacy: true, _cle: cle });
      });
    });
    notes = flat;
  }

  zone.style.display = 'block';

  if (notes.length === 0) {
    zone.innerHTML = '<div style="padding:20px;text-align:center;color:#6c757d">📭 Aucune note dans localStorage.<br><small>Vérifiez la console (F12) pour les logs d\'import.</small></div>';
    return;
  }

  // Trier par année/mois décroissants puis nom
  notes.sort(function(a,b){
    var d = (b.annee||0) - (a.annee||0) || (b.mois||0) - (a.mois||0);
    if (d !== 0) return d;
    return (a.nom || a.matricule || '').localeCompare(b.nom || b.matricule || '', 'fr');
  });

  var moisFr = ['','Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
  var campFr = {'BO_MTN':'BO MTN','AIRTEL_MONEY':'Airtel Money','HVC_COMBO':'HVC Combo'};

  var fmt = function(v, s){
    if (s) return '<span style="color:#dc3545;font-size:10px;font-weight:600">' + s + '</span>';
    if (v === null || v === undefined || isNaN(v)) return '<span style="color:#adb5bd">—</span>';
    return (v*100).toFixed(1) + '%';
  };

  var limite = notes.slice(0, 300);
  var html = '<div style="padding:10px;background:#f8f9fa;border-bottom:1px solid #dee2e6;font-size:12px;font-weight:600;color:#495057">📊 ' + notes.length + ' note(s) en base' + (notes.length > 300 ? ' (300 premières affichées)' : '') + '</div>';
  html += '<table style="width:100%;font-size:11px;border-collapse:collapse">';
  html += '<thead style="position:sticky;top:0;background:#e9ecef;z-index:2"><tr>' +
    '<th style="padding:6px 8px;text-align:left">Nom</th>' +
    '<th style="padding:6px 8px">Statut</th>' +
    '<th style="padding:6px 8px">Campagne</th>' +
    '<th style="padding:6px 8px">Équipe</th>' +
    '<th style="padding:6px 8px">Période</th>' +
    '<th style="padding:6px 8px">W1</th><th style="padding:6px 8px">W2</th>' +
    '<th style="padding:6px 8px">W3</th><th style="padding:6px 8px">W4</th>' +
    '<th style="padding:6px 8px">Moy.</th>' +
    '<th style="padding:6px 8px">TL</th>' +
    '</tr></thead><tbody>';

  html += limite.map(function(n){
    var moy = n.moyenne;
    if (moy === undefined) {
      var v = [n.note_w1, n.note_w2, n.note_w3, n.note_w4].filter(function(x){return x!==null && !isNaN(x);});
      moy = v.length ? v.reduce(function(a,b){return a+b;},0)/v.length : null;
    }
    var moyColor = (moy == null) ? '#6c757d' : (moy >= 0.95 ? '#198754' : moy >= 0.90 ? '#d97706' : '#dc3545');
    return '<tr style="border-top:1px solid #dee2e6">' +
      '<td style="padding:5px 8px;font-weight:600">' + (n.nom || n.matricule || '—') + '</td>' +
      '<td style="padding:5px 8px;text-align:center;font-size:10px">' + (n.statut || '—') + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + (campFr[n.campagne] || n.campagne || '—') + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + (n.equipe || '—') + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + (n.mois ? (moisFr[n.mois] + ' ' + n.annee) : '—') + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + fmt(n.note_w1, n.statut_w1) + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + fmt(n.note_w2, n.statut_w2) + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + fmt(n.note_w3, n.statut_w3) + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + fmt(n.note_w4, n.statut_w4) + '</td>' +
      '<td style="padding:5px 8px;text-align:center;font-weight:700;color:' + moyColor + '">' + fmt(moy) + '</td>' +
      '<td style="padding:5px 8px;text-align:center">' + (n.tl || '—') + '</td>' +
      '</tr>';
  }).join('');

  html += '</tbody></table>';
  zone.innerHTML = html;
}


function ouvrirLightbox(gsmId, index) {
  // Chercher d'abord dans la liste filtrée de la page Captures,
  // puis dans localStorage (pour que ça marche depuis TOUTES les vues : agent, superviseur, captures)
  var g = null;
  try {
    var liste = capDerniereListeFiltree || [];
    g = liste.find(function(x){ return x.id === gsmId; });
  } catch(e){}
  if (!g) {
    // Fallback : chercher dans localStorage
    try {
      var tousGSM = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
      g = tousGSM.find(function(x){ return x.id === gsmId; });
    } catch(e){}
  }
  if (!g) { console.warn('[ouvrirLightbox] Ligne introuvable :', gsmId); return; }
  var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
  if (caps.length === 0) { console.warn('[ouvrirLightbox] Pas de captures pour', gsmId); return; }
  capLightboxImages = caps.map(function(c, i){ return { src: c, num: (i+1), numero: g.numero, date: g.date_creation }; });
  capLightboxIndex = index || 0;
  _afficherLightbox();
  var lbEl = document.getElementById('cap-lightbox');
  if (lbEl) lbEl.style.display = 'flex';
}

function fermerLightbox(evt) {
  if (evt && evt.target && (evt.target.tagName === 'IMG' || (evt.target.tagName === 'BUTTON' && evt.target.id && evt.target.id.indexOf('lb-') === 0))) return;
  document.getElementById('cap-lightbox').style.display = 'none';
}

function lightboxNav(dir) {
  capLightboxIndex += dir;
  if (capLightboxIndex < 0) capLightboxIndex = capLightboxImages.length - 1;
  if (capLightboxIndex >= capLightboxImages.length) capLightboxIndex = 0;
  _afficherLightbox();
}

function _afficherLightbox() {
  var img = capLightboxImages[capLightboxIndex];
  if (!img) return;
  var imgEl = document.getElementById('cap-lightbox-img');
  var infoEl = document.getElementById('cap-lightbox-info');
  if (imgEl) imgEl.src = img.src;
  if (infoEl) infoEl.textContent = 'Capture ' + img.num + '/' + capLightboxImages.length + ' — N° ' + (img.numero || '?') + ' — ' + capFormatDate(img.date || '');
  var prev = document.getElementById('lb-prev');
  var next = document.getElementById('lb-next');
  var mult = capLightboxImages.length > 1;
  if (prev) prev.style.display = mult ? '' : 'none';
  if (next) next.style.display = mult ? '' : 'none';
}

document.addEventListener('keydown', function(e){
  var lb = document.getElementById('cap-lightbox');
  if (!lb || lb.style.display === 'none') return;
  if (e.key === 'ArrowLeft')  lightboxNav(-1);
  if (e.key === 'ArrowRight') lightboxNav(1);
  if (e.key === 'Escape')     lb.style.display = 'none';
});




// ═══════════════════════════════════════════════════════════════════
// GROSS-ADD GSM CRCD — Formulaire + Tableau des saisies du jour
// ═══════════════════════════════════════════════════════════════════

// Stockage temporaire des captures du formulaire (avant enregistrement)
var _gsmFormCaptures = [];



// ═════════════════════════════════════════════════════════════════════
// COMBOBOX avec recherche pour les selects GSM du formulaire
// ═════════════════════════════════════════════════════════════════════
(function(){
  var _cbxOpen = null; // combobox ouvert (id)

  // Construire le combobox autour d'un <select> existant
  window._cbxInit = function(selectId, placeholder) {
    var sel = document.getElementById(selectId);
    if (!sel) return;
    // Ne pas ré-initialiser
    if (sel.dataset.cbxInit === '1') { _cbxRefresh(selectId); return; }
    sel.dataset.cbxInit = '1';

    // Wrapper
    var wrap = document.createElement('div');
    wrap.className = 'cbx-wrap';
    wrap.id = 'cbx-wrap-' + selectId;

    // Bouton qui remplace visuellement le select
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cbx-btn';
    btn.id = 'cbx-btn-' + selectId;
    btn.innerHTML = '<span class="cbx-val cbx-placeholder">' + _cbxEscape(placeholder || '—') + '</span><span class="cbx-arrow">▼</span>';
    btn.onclick = function(e){ e.preventDefault(); e.stopPropagation(); _cbxToggle(selectId, placeholder); };

    // Insérer wrapper avant le select
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(btn);
    wrap.appendChild(sel);
    // Cacher le select natif
    sel.classList.add('cbx-hidden-select');

    // Quand le select change par programmation, mettre à jour le bouton
    sel.addEventListener('change', function(){ _cbxRefreshBtn(selectId, placeholder); });

    _cbxRefreshBtn(selectId, placeholder);
  };

  // Mettre à jour visuellement le bouton d'un combobox (après changement de valeur du select)
  function _cbxRefreshBtn(selectId, placeholder) {
    var sel = document.getElementById(selectId);
    var btn = document.getElementById('cbx-btn-' + selectId);
    if (!sel || !btn) return;
    var val = sel.value;
    var span = btn.querySelector('.cbx-val');
    if (val) {
      span.textContent = val;
      span.classList.remove('cbx-placeholder');
    } else {
      span.textContent = placeholder || '—';
      span.classList.add('cbx-placeholder');
    }
  }

  // Rafraîchir les options (si le select a été rempli après initialisation)
  window._cbxRefresh = function(selectId) {
    var drop = document.getElementById('cbx-drop-' + selectId);
    if (drop) {
      // Si dropdown ouvert, on le régénère
      _cbxReconstruireListe(selectId, '');
    }
    _cbxRefreshBtn(selectId, _cbxGetPlaceholder(selectId));
  };

  function _cbxGetPlaceholder(selectId) {
    var sel = document.getElementById(selectId);
    if (!sel || !sel.options.length) return '—';
    // Le 1er option est le placeholder (value vide)
    return sel.options[0].text || '—';
  }

  function _cbxToggle(selectId, placeholder) {
    if (_cbxOpen === selectId) { _cbxClose(); return; }
    _cbxClose();
    _cbxOuvrir(selectId, placeholder);
  }

  function _cbxOuvrir(selectId, placeholder) {
    var wrap = document.getElementById('cbx-wrap-' + selectId);
    var btn = document.getElementById('cbx-btn-' + selectId);
    if (!wrap || !btn) return;

    btn.classList.add('cbx-open');

    var drop = document.createElement('div');
    drop.className = 'cbx-drop';
    drop.id = 'cbx-drop-' + selectId;
    drop.onclick = function(e){ e.stopPropagation(); };

    drop.innerHTML =
      '<div class="cbx-search-box">' +
        '<input type="text" class="cbx-search-inp" id="cbx-srch-' + selectId + '" placeholder="Rechercher..." autocomplete="off">' +
      '</div>' +
      '<div class="cbx-list" id="cbx-list-' + selectId + '"></div>';

    // Attacher au <body> pour échapper aux overflow:hidden des parents (sticky, tableau, etc.)
    document.body.appendChild(drop);

    // Calculer la position par rapport au bouton (position:fixed)
    _cbxPositionner(drop, btn);

    _cbxReconstruireListe(selectId, '');

    var inp = document.getElementById('cbx-srch-' + selectId);
    inp.oninput = function(){ _cbxReconstruireListe(selectId, this.value); };
    inp.onkeydown = function(e){ _cbxKeydown(e, selectId); };
    setTimeout(function(){ inp.focus(); }, 20);

    _cbxOpen = selectId;

    // Scroll vers l'option sélectionnée si présente
    setTimeout(function(){
      var list = document.getElementById('cbx-list-' + selectId);
      if (!list) return;
      var sel = list.querySelector('.cbx-selected');
      if (sel) sel.scrollIntoView({block:'nearest'});
    }, 30);

    // Re-positionner si la fenêtre est scrollée ou redimensionnée
    _cbxRepoHandler = function(){
      var d = document.getElementById('cbx-drop-' + selectId);
      var b = document.getElementById('cbx-btn-' + selectId);
      if (d && b) _cbxPositionner(d, b);
    };
    window.addEventListener('scroll', _cbxRepoHandler, true);
    window.addEventListener('resize', _cbxRepoHandler);
  }

  var _cbxRepoHandler = null;

  function _cbxPositionner(drop, btn) {
    var rect = btn.getBoundingClientRect();
    var dropWidth = 260; // doit correspondre au CSS
    var dropMaxHeight = 320;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var marge = 8;

    // Position horizontale : aligner à gauche du bouton, mais si ça déborde, caler à droite
    var left = rect.left;
    if (left + dropWidth > vw - marge) {
      left = Math.max(marge, vw - dropWidth - marge);
    }

    // Position verticale : en dessous si possible, sinon au dessus
    var spaceBelow = vh - rect.bottom;
    var spaceAbove = rect.top;
    var top;
    if (spaceBelow >= dropMaxHeight + marge || spaceBelow >= spaceAbove) {
      top = rect.bottom + 2;
    } else {
      // Au-dessus du bouton
      top = Math.max(marge, rect.top - dropMaxHeight - 2);
    }

    drop.style.left = left + 'px';
    drop.style.top = top + 'px';
  }

  function _cbxClose() {
    if (!_cbxOpen) return;
    var btn = document.getElementById('cbx-btn-' + _cbxOpen);
    var drop = document.getElementById('cbx-drop-' + _cbxOpen);
    if (btn) btn.classList.remove('cbx-open');
    if (drop) drop.parentNode.removeChild(drop);
    // Détacher les listeners de repositionnement
    if (_cbxRepoHandler) {
      window.removeEventListener('scroll', _cbxRepoHandler, true);
      window.removeEventListener('resize', _cbxRepoHandler);
      _cbxRepoHandler = null;
    }
    _cbxOpen = null;
  }

  function _cbxReconstruireListe(selectId, terme) {
    var sel = document.getElementById(selectId);
    var list = document.getElementById('cbx-list-' + selectId);
    if (!sel || !list) return;
    var valCour = sel.value;
    var t = (terme || '').toLowerCase().trim();

    // Récupérer toutes les options (sauf placeholder vide)
    var opts = Array.from(sel.options).filter(function(o){ return o.value !== ''; });
    // Filtrer selon le terme
    var matches = opts.filter(function(o){
      if (!t) return true;
      return (o.value || '').toLowerCase().indexOf(t) !== -1;
    });

    var html = '';
    // Ajouter option "Effacer" si une valeur est sélectionnée et pas de recherche active
    if (valCour && !t) {
      html += '<div class="cbx-item cbx-item-clear" data-val="">✕ Effacer la sélection</div>';
    }

    if (matches.length === 0) {
      html += '<div class="cbx-empty">Aucun résultat pour "' + _cbxEscape(terme) + '"</div>';
    } else {
      html += matches.map(function(o){
        var cls = 'cbx-item';
        if (o.value === valCour) cls += ' cbx-selected';
        return '<div class="' + cls + '" data-val="' + _cbxEscape(o.value) + '">' + _cbxHighlight(o.value, t) + '</div>';
      }).join('');
    }
    list.innerHTML = html;

    // Attacher les clics
    list.querySelectorAll('.cbx-item').forEach(function(el){
      el.onclick = function(){
        _cbxChoisir(selectId, el.dataset.val);
      };
    });
  }

  function _cbxHighlight(texte, terme) {
    if (!terme) return _cbxEscape(texte);
    var t = terme.toLowerCase();
    var idx = texte.toLowerCase().indexOf(t);
    if (idx === -1) return _cbxEscape(texte);
    return _cbxEscape(texte.substr(0, idx)) +
      '<strong style="background:#fff3cd;color:#000;padding:0 1px;border-radius:2px">' + _cbxEscape(texte.substr(idx, terme.length)) + '</strong>' +
      _cbxEscape(texte.substr(idx + terme.length));
  }

  function _cbxChoisir(selectId, valeur) {
    var sel = document.getElementById(selectId);
    if (!sel) return;
    sel.value = valeur;
    _cbxRefreshBtn(selectId, _cbxGetPlaceholder(selectId));
    _cbxClose();
    // Déclencher l'événement change pour que le code existant réagisse
    try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch(e){}
  }

  function _cbxKeydown(e, selectId) {
    var list = document.getElementById('cbx-list-' + selectId);
    if (!list) return;
    var items = list.querySelectorAll('.cbx-item');
    if (!items.length) { if (e.key === 'Escape') _cbxClose(); return; }

    var hi = list.querySelector('.cbx-hi');
    var curIdx = Array.from(items).indexOf(hi);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (hi) hi.classList.remove('cbx-hi');
      var next = items[Math.min(curIdx + 1, items.length - 1)] || items[0];
      next.classList.add('cbx-hi');
      next.scrollIntoView({block:'nearest'});
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hi) hi.classList.remove('cbx-hi');
      var prev = items[Math.max(curIdx - 1, 0)] || items[items.length - 1];
      prev.classList.add('cbx-hi');
      prev.scrollIntoView({block:'nearest'});
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var target = hi || items[0];
      if (target) _cbxChoisir(selectId, target.dataset.val);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      _cbxClose();
    }
  }

  function _cbxEscape(s) {
    if (s == null) return '';
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // Fermer le dropdown si clic ailleurs
  document.addEventListener('click', function(e){
    if (!_cbxOpen) return;
    var wrap = document.getElementById('cbx-wrap-' + _cbxOpen);
    var drop = document.getElementById('cbx-drop-' + _cbxOpen);
    var dansWrap = wrap && wrap.contains(e.target);
    var dansDrop = drop && drop.contains(e.target);
    if (!dansWrap && !dansDrop) _cbxClose();
  });

  // Fermer si touche Échap n'importe où
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && _cbxOpen) _cbxClose();
  });

  // Initialiser tous les combobox du formulaire GSM quand les listes sont chargées
  window._cbxInitFormulaireGSM = function() {
    var champs = [
      ['f-constat',    'Constat'],
      ['f-piece',      'Pièce'],
      ['f-verbatim',   'Verbatim'],
      ['f-action',     'Action'],
      ['gf-statut',    'Statut'],
      ['f-traitement', 'Traitement'],
      ['f-typeid',     'Type'],
      ['f-raison',     'Raison']
    ];
    champs.forEach(function(c){ _cbxInit(c[0], c[1]); });
  };
})();

function _gsmFormInitSelects() {
  // Remplir les selects du formulaire avec les listes dynamiques
  var mapSelects = {
    'f-constat': ['constat', 'Constat'],
    'f-piece':    ['piece', 'Pièce'],
    'f-verbatim': ['verbatim', 'Verbatim'],
    'f-action':   ['action', 'Action'],
    'gf-statut': ['statut', 'Statut'],
    'f-traitement':['traitement', 'Traitement'],
    'f-typeid':   ['typeId', 'Type'],
    'f-raison':   ['raison', 'Raison']
  };
  Object.keys(mapSelects).forEach(function(id){
    var sel = document.getElementById(id);
    if (!sel) return;
    var info = mapSelects[id];
    var listeKey = info[0], placeholder = info[1];
    var valeurActuelle = sel.value;
    var liste = (typeof GSM_LISTES !== 'undefined' && GSM_LISTES[listeKey]) ? GSM_LISTES[listeKey] : [];
    sel.innerHTML = '<option value="">' + placeholder + '</option>' +
      liste.filter(function(v){ return !v.startsWith('──'); }).map(function(v){
        return '<option value="' + v.replace(/"/g,'&quot;') + '"' + (v === valeurActuelle ? ' selected' : '') + '>' + v + '</option>';
      }).join('');
  });
  // Mettre à jour l'indicateur "obligatoire" du statut en fonction de l'action courante
  _gsmFormMajStatutRequis();
  // Initialiser/rafraîchir les combobox avec recherche
  try {
    if (typeof _cbxInitFormulaireGSM === 'function') _cbxInitFormulaireGSM();
    ['f-constat','f-piece','f-verbatim','f-action','gf-statut','f-traitement','f-typeid','f-raison'].forEach(function(id){
      if (typeof _cbxRefresh === 'function') _cbxRefresh(id);
    });
  } catch(e){ console.warn('[cbx init]', e); }
}

// Masquer/afficher l'astérisque "*" du STATUT selon l'action choisie
// (le statut n'est pas obligatoire si l'action est un rejet)
function _gsmFormMajStatutRequis() {
  try {
    var action = (document.getElementById('f-action') || {}).value || '';
    var estRejet = action === 'A rejeter' || action === 'Numéro déjà accepté/A rejeter';
    var req = document.getElementById('gf-statut-req');
    if (req) req.style.display = estRejet ? 'none' : 'inline';
    // Pour un petit indice visuel supplémentaire : griser légèrement le select quand non-requis
    var sel = document.getElementById('gf-statut');
    if (sel) {
      if (estRejet) {
        sel.style.background = '#f8f9fa';
        sel.title = 'Statut optionnel (action de rejet)';
      } else {
        sel.style.background = '';
        sel.title = '';
      }
    }
  } catch(e){}
}

function _gsmFormResetFormulaire() {
  document.getElementById('f-numero').value = '';
  document.getElementById('f-coach').value = '';
  ['f-constat','f-piece','f-verbatim','f-action','gf-statut','f-traitement','f-typeid','f-raison'].forEach(function(id){
    var sel = document.getElementById(id); if (sel) sel.value = '';
    // Rafraîchir le combobox custom associé pour qu'il affiche vide
    try { if (typeof _cbxRefresh === 'function') _cbxRefresh(id); } catch(e){}
  });
  document.getElementById('f-captures').value = '';
  _gsmFormCaptures = [];
  _gsmFormMajLabelCaptures();
  _gsmFormMajStatutRequis();
}

function _gsmFormMajLabelCaptures() {
  var lbl = document.getElementById('f-captures-label');
  if (!lbl) return;
  if (_gsmFormCaptures.length === 0) {
    lbl.textContent = 'Sélect. fichi...';
    lbl.style.background = '#fff';
    lbl.style.color = '#495057';
    lbl.style.borderColor = '#ced4da';
  } else {
    lbl.textContent = '📷 ' + _gsmFormCaptures.length + ' capture' + (_gsmFormCaptures.length > 1 ? 's' : '');
    lbl.style.background = '#17a2b8';
    lbl.style.color = '#fff';
    lbl.style.borderColor = '#17a2b8';
  }
}

function gsmFormCapturesChange(input) {
  if (!input.files || input.files.length === 0) return;
  var dispo = 5 - _gsmFormCaptures.length;
  if (dispo <= 0) {
    toast('Maximum 5 captures déjà atteint', 'er');
    input.value = '';
    return;
  }
  var fichiers = Array.from(input.files).slice(0, dispo);
  if (input.files.length > dispo) toast('Seulement ' + dispo + ' capture(s) ajoutée(s) — max 5', 'er');

  function lire(index) {
    if (index >= fichiers.length) {
      _gsmFormMajLabelCaptures();
      input.value = '';
      return;
    }
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement('canvas');
        var MAX = 400, w = img.width, h = img.height;
        if (w > MAX) { h = Math.round(h*MAX/w); w = MAX; }
        if (h > MAX) { w = Math.round(w*MAX/h); h = MAX; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        _gsmFormCaptures.push(canvas.toDataURL('image/jpeg', 0.3));
        lire(index + 1);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(fichiers[index]);
  }
  lire(0);
}

// ═══════════════════════════════════════════════════════════════════
// ═══ BROUILLONS (sauvegarde locale d'une saisie incomplète)
// ═══════════════════════════════════════════════════════════════════
var CLE_BROUILLONS_GSM = 'mccb_brouillons_gsm';

function _getBrouillons() {
  try { return JSON.parse(localStorage.getItem(CLE_BROUILLONS_GSM) || '[]'); }
  catch(e) { return []; }
}

function _setBrouillons(liste) {
  try { localStorage.setItem(CLE_BROUILLONS_GSM, JSON.stringify(liste)); } catch(e) {}
}

// Sauvegarder le formulaire en cours dans les brouillons
function mettreEnBrouillon() {
  var numero = (document.getElementById('f-numero').value || '').trim();
  var coach = (document.getElementById('f-coach').value || '').trim();
  var constat = document.getElementById('f-constat').value;
  var piece = document.getElementById('f-piece').value;
  var verbatim = document.getElementById('f-verbatim').value;
  var action = document.getElementById('f-action').value;
  var statut = document.getElementById('gf-statut').value;
  var traitement = document.getElementById('f-traitement').value;
  var typeid = document.getElementById('f-typeid').value;
  var raison = document.getElementById('f-raison').value;

  // Vérifier qu'au moins un champ contient quelque chose
  if (!numero && !coach && !constat && !piece && !verbatim && !action && !statut && !traitement && !typeid && !raison) {
    if (typeof toast === 'function') toast('Le formulaire est vide — rien à mettre en brouillon', 'er');
    return;
  }

  var brouillons = _getBrouillons();
  var nouveau = {
    id: 'B' + Date.now(),
    numero: numero,
    coach: coach,
    constat: constat,
    piece: piece,
    verbatim: verbatim,
    action: action,
    statut_final: statut,
    traitement: traitement,
    type_id: typeid,
    raison: raison,
    captures: (typeof _gsmFormCaptures !== 'undefined' && Array.isArray(_gsmFormCaptures)) ? _gsmFormCaptures.slice() : [],
    date_creation: (typeof _dateLocale === 'function') ? _dateLocale() : new Date().toISOString().slice(0,10)
  };
  brouillons.unshift(nouveau);
  _setBrouillons(brouillons);

  // Vider le formulaire
  if (typeof _gsmFormResetFormulaire === 'function') _gsmFormResetFormulaire();

  // Rafraîchir l'affichage
  afficherBrouillons();

  if (typeof toast === 'function') toast('📝 Brouillon enregistré (' + brouillons.length + ' au total)', 'ok');
}

// Afficher les brouillons sous forme de petites pastilles cliquables
function afficherBrouillons() {
  var brouillons = _getBrouillons();
  var zone = document.getElementById('brouillons-zone');
  var liste = document.getElementById('brouillons-liste');
  var compteur = document.getElementById('brouillons-count');
  if (!zone || !liste || !compteur) return;

  if (brouillons.length === 0) {
    zone.style.display = 'none';
    return;
  }

  zone.style.display = 'block';
  compteur.textContent = brouillons.length;

  liste.innerHTML = brouillons.map(function(b){
    var label = b.numero || (b.coach ? '« ' + b.coach + ' »' : '(sans numéro)');
    return '<span style="display:inline-flex;align-items:center;gap:0;background:#fff;border:1px solid #ffc107;border-radius:14px;font-size:12px;font-weight:600;color:#856404;overflow:hidden">' +
      '<button onclick="reprendreBrouillon(\'' + b.id + '\')" title="Reprendre ce brouillon" ' +
        'style="padding:4px 10px;border:none;background:transparent;color:#856404;font-size:12px;font-weight:600;cursor:pointer">' +
        '📝 ' + label +
      '</button>' +
      '<button onclick="supprimerBrouillon(\'' + b.id + '\')" title="Supprimer ce brouillon" ' +
        'style="padding:4px 8px;border:none;border-left:1px solid #ffc107;background:transparent;color:#dc3545;font-size:12px;font-weight:700;cursor:pointer">✕</button>' +
    '</span>';
  }).join('');
}

// Reprendre un brouillon : charger ses valeurs dans le formulaire et le supprimer
function reprendreBrouillon(id) {
  var brouillons = _getBrouillons();
  var idx = brouillons.findIndex(function(b){ return b.id === id; });
  if (idx === -1) return;
  var b = brouillons[idx];

  // Remplir le formulaire avec toutes les valeurs
  document.getElementById('f-numero').value = b.numero || '';
  document.getElementById('f-coach').value = b.coach || '';
  document.getElementById('f-constat').value = b.constat || '';
  document.getElementById('f-piece').value = b.piece || '';
  document.getElementById('f-verbatim').value = b.verbatim || '';
  document.getElementById('f-action').value = b.action || '';
  document.getElementById('gf-statut').value = b.statut_final || '';
  document.getElementById('f-traitement').value = b.traitement || '';
  document.getElementById('f-typeid').value = b.type_id || '';
  document.getElementById('f-raison').value = b.raison || '';

  // Restaurer les captures
  if (typeof _gsmFormCaptures !== 'undefined') {
    _gsmFormCaptures = Array.isArray(b.captures) ? b.captures.slice() : [];
    if (typeof _gsmFormMajLabelCaptures === 'function') _gsmFormMajLabelCaptures();
  }

  // Mettre à jour l'indicateur d'obligation du statut selon l'action
  if (typeof _gsmFormMajStatutRequis === 'function') _gsmFormMajStatutRequis();

  // Rafraîchir les combobox custom
  try {
    ['f-constat','f-piece','f-verbatim','f-action','gf-statut','f-traitement','f-typeid','f-raison'].forEach(function(selId){
      if (typeof _cbxRefresh === 'function') _cbxRefresh(selId);
    });
  } catch(e){ console.warn('[brouillon: refresh combobox]', e); }

  // Retirer le brouillon de la liste
  brouillons.splice(idx, 1);
  _setBrouillons(brouillons);
  afficherBrouillons();

  // Focus sur le numéro si vide, sinon sur coach
  var fNum = document.getElementById('f-numero');
  if (fNum && !fNum.value) fNum.focus();

  if (typeof toast === 'function') toast('📝 Brouillon repris — complétez et enregistrez', 'ok');
}

// Supprimer un brouillon (sans le charger)
function supprimerBrouillon(id) {
  var brouillons = _getBrouillons();
  var idx = brouillons.findIndex(function(b){ return b.id === id; });
  if (idx === -1) return;
  brouillons.splice(idx, 1);
  _setBrouillons(brouillons);
  afficherBrouillons();
  if (typeof toast === 'function') toast('Brouillon supprimé', 'ok');
}

// Afficher les brouillons au chargement de la page
document.addEventListener('DOMContentLoaded', function(){
  setTimeout(afficherBrouillons, 500);
});

function sauverSaisieGSMForm() {
  // ═══ Validation CRCD stricte ═══
  var numero = document.getElementById('f-numero').value.trim();
  var coach = document.getElementById('f-coach').value.trim();
  var constat = document.getElementById('f-constat').value;
  var piece = document.getElementById('f-piece').value;
  var verbatim = document.getElementById('f-verbatim').value;
  var action = document.getElementById('f-action').value;
  var statut = document.getElementById('gf-statut').value;
  var traitement = document.getElementById('f-traitement').value;
  var typeid = document.getElementById('f-typeid').value;
  var raison = document.getElementById('f-raison').value;

  if (!/^[0-9]{9}$/.test(numero)) { toast('Numéro GSM invalide : 9 chiffres exactement', 'er'); document.getElementById('f-numero').focus(); return; }
  if (!coach)    { toast('Le coach est obligatoire', 'er'); document.getElementById('f-coach').focus(); return; }
  if (!constat)  { toast('Le constat est obligatoire', 'er'); document.getElementById('f-constat').focus(); return; }
  if (!piece)    { toast('La pièce est obligatoire', 'er'); document.getElementById('f-piece').focus(); return; }
  if (!verbatim) { toast('Le verbatim est obligatoire', 'er'); document.getElementById('f-verbatim').focus(); return; }
  if (!action)   { toast("L'action est obligatoire", 'er'); document.getElementById('f-action').focus(); return; }
  // Le statut n'est PAS obligatoire quand l'action est un rejet
  var actionEstRejet = action === 'A rejeter' || action === 'Numéro déjà accepté/A rejeter';
  if (!statut && !actionEstRejet) { toast('Le statut est obligatoire', 'er'); document.getElementById('gf-statut').focus(); return; }
  if (!typeid)   { toast("Le type d'identification est obligatoire", 'er'); document.getElementById('f-typeid').focus(); return; }
  // Captures désormais optionnelles dans le formulaire Nouvelle saisie GSM

  // Créer la nouvelle ligne GSM
  var today = _dateLocale();
  var nouvelleLigne = {
    id:             'G' + Date.now(),
    agent_ctrl:     agentNom || '',
    numero:         numero,
    date_creation:  today,
    nom:            '',
    coach:          coach,
    constat:        constat,
    piece:          piece,
    verbatim:       verbatim,
    action:         action,
    statut_final:   statut,
    traitement:     traitement,
    type_id:        typeid,
    raison:         raison,
    captures:       _gsmFormCaptures.slice(),
    capture:        ''
  };

  var liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  liste.unshift(nouvelleLigne);
  try {
    localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  } catch(e) {
    toast('Stockage plein — réduisez le nombre de captures', 'er');
    return;
  }
  // 🔥 Firebase
  try { fbSauverGSMLigne(nouvelleLigne).catch(function(e){ console.warn('fbSauverGSMLigne', e); }); } catch(e){}

  // ═══════════════════════════════════════════════════════════════════
  // ⛔ ANTI-TRICHE : marquer le dossier lié comme "gsm_complete: true"
  // pour débloquer la réception du dossier suivant via distribution auto
  // ═══════════════════════════════════════════════════════════════════
  try {
    var numClean = String(numero).replace(/\D/g, '').slice(-9);
    if (typeof dossiers === 'object' && dossiers && numClean.length === 9) {
      for (var dk in dossiers) {
        var dd = dossiers[dk];
        if (!dd || dd.agent_saisie !== agentNom) continue;
        if (dd.gsm_complete === true) continue; // déjà marqué
        if (dd.statut !== 'accepte' && dd.statut !== 'rejete') continue;
        // Matcher par numéro MTN principal ou tous les numéros liés
        var mtnPrincipal = String(dd.numero_mtn || '').replace(/\D/g, '').slice(-9);
        var allNums = (dd.numeros_all || []).map(function(n){ return String(n).replace(/\D/g, '').slice(-9); });
        if (mtnPrincipal === numClean || allNums.indexOf(numClean) >= 0) {
          console.log('[ANTI-TRICHE] ✅ GSM rempli pour dossier ' + dk + ' → déblocage distribution');
          dd.gsm_complete = true;
          if (typeof fbPatchDossier === 'function') {
            fbPatchDossier(dk, { gsm_complete: true }).catch(function(e){ console.warn('fbPatchDossier gsm_complete', e); });
          }
          break; // un seul dossier à marquer
        }
      }
    }
  } catch(eAntiTriche) {
    console.warn('[ANTI-TRICHE] Erreur marquage gsm_complete:', eAntiTriche);
  }

  // Réinitialiser le formulaire
  _gsmFormResetFormulaire();

  // Rafraîchir le tableau + compteur
  chargerGSMCRCD();

  // 🔄 Rafraîchir aussi le Tableau de bord (même s'il n'est pas affiché) pour que les KPI soient à jour
  try { if (typeof chargerDashboardCRCD === 'function') chargerDashboardCRCD(); } catch(e){}

  toast('✓ Saisie enregistrée', 'ok');
  try { bip(880, .15); } catch(e){}

  // ⏳ Vérifier si une pause différée est en attente
  // (le délai laisse le temps au flag gsm_complete d'être mis à jour)
  setTimeout(function() {
    if (typeof window.verifierPauseDifferee === 'function') {
      window.verifierPauseDifferee();
    }
  }, 500);
}

// ═══════════════════════════════════════════════════════════════════
// ═══ COULEURS DE LIGNES (stockage local, par utilisateur)
// ═══════════════════════════════════════════════════════════════════
var CLE_COULEURS_LIGNES = 'mccb_couleurs_lignes';

// 6 couleurs douces prédéfinies (fond + bordure pour bonne lisibilité)
var COULEURS_LIGNES = [
  { nom: 'Rouge',    bg: '#fee2e2', label: '🔴' },
  { nom: 'Orange',   bg: '#ffedd5', label: '🟠' },
  { nom: 'Jaune',    bg: '#fef9c3', label: '🟡' },
  { nom: 'Vert',     bg: '#dcfce7', label: '🟢' },
  { nom: 'Bleu',     bg: '#dbeafe', label: '🔵' },
  { nom: 'Violet',   bg: '#ede9fe', label: '🟣' }
];

function _getCouleursLignes() {
  try { return JSON.parse(localStorage.getItem(CLE_COULEURS_LIGNES) || '{}'); }
  catch(e) { return {}; }
}

function _setCouleurLigne(id, couleur) {
  var map = _getCouleursLignes();
  if (couleur) map[id] = couleur;
  else delete map[id];
  try { localStorage.setItem(CLE_COULEURS_LIGNES, JSON.stringify(map)); } catch(e) {}
}

// Ouvre la palette à côté du bouton cliqué
function ouvrirPaletteCouleur(gsmId, btnEl) {
  // Fermer une éventuelle palette déjà ouverte
  var existante = document.getElementById('palette-couleur-popup');
  if (existante) existante.remove();

  var couleurActuelle = _getCouleursLignes()[gsmId] || '';

  var pop = document.createElement('div');
  pop.id = 'palette-couleur-popup';
  pop.style.cssText = 'position:fixed;background:#fff;border:1px solid #e2e4e8;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.15);padding:10px;z-index:9999;display:flex;gap:6px;align-items:center';

  // Construire les boutons couleurs
  var html = '';
  COULEURS_LIGNES.forEach(function(c){
    var sel = (couleurActuelle === c.bg) ? 'box-shadow:0 0 0 2px #1A1A1A;' : '';
    html += '<button data-couleur="' + c.bg + '" title="' + c.nom + '" ' +
      'style="width:26px;height:26px;border-radius:50%;border:1.5px solid #d1d5db;background:' + c.bg + ';cursor:pointer;padding:0;' + sel + '"></button>';
  });
  // Bouton effacer
  html += '<button data-couleur="" title="Effacer la couleur" ' +
    'style="width:26px;height:26px;border-radius:50%;border:1.5px solid #d1d5db;background:#fff;cursor:pointer;padding:0;font-size:14px;line-height:1;color:#6b7280">✕</button>';

  pop.innerHTML = html;
  document.body.appendChild(pop);

  // Positionner près du bouton
  var rect = btnEl.getBoundingClientRect();
  var top = rect.bottom + 6;
  var left = rect.left;
  // Empêcher de sortir à droite
  var maxLeft = window.innerWidth - pop.offsetWidth - 10;
  if (left > maxLeft) left = maxLeft;
  pop.style.top = top + 'px';
  pop.style.left = left + 'px';

  // Gestion clic sur une couleur
  pop.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(ev){
      ev.stopPropagation();
      var couleur = b.dataset.couleur;
      _setCouleurLigne(gsmId, couleur);
      pop.remove();
      // Rafraîchir le tableau pour appliquer la couleur
      if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD();
    });
  });

  // Fermer si clic ailleurs
  setTimeout(function(){
    document.addEventListener('click', function fermer(e){
      if (!pop.contains(e.target)) {
        pop.remove();
        document.removeEventListener('click', fermer);
      }
    });
  }, 0);
}

// ═══ Affichage du tableau "Mes saisies d'aujourd'hui" (CRCD) ═══
function chargerGSMCRCD() {
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var today = _dateLocale();
  var monNom = (agentNom || '').trim().toLowerCase();

  // Auto-verrouiller les dates passées
  var modifie = false;
  tout.forEach(function(g){
    if (g.date_creation && g.date_creation < today && g.verrouille === undefined) {
      g.verrouille = true; modifie = true;
    }
  });
  if (modifie) localStorage.setItem(CLE_GSM, JSON.stringify(tout));

  // Filtrer par agent + date aujourd'hui
  var liste = tout.filter(function(g){
    return (g.date_creation||'') === today && (g.agent_ctrl||'').trim().toLowerCase() === monNom;
  });

  // Trier par id décroissant (plus récent en haut)
  liste.sort(function(a,b){ return (b.id||'').localeCompare(a.id||''); });

  // Compteur "Traités aujourd'hui" (saisies complètes uniquement)
  var nbComplets = liste.filter(function(g){
    return (g.constat||'').trim() !== '' && (g.verbatim||'').trim() !== '' &&
      (Array.isArray(g.captures) ? g.captures.length > 0 : (g.capture||'').trim() !== '');
  }).length;
  var elCt = document.getElementById('gsm-count-today');
  if (elCt) elCt.textContent = nbComplets;

  // ═══ Ne garder que les saisies complètes dans le tableau d'affichage ═══
  // (les lignes vides — anciennes ou issues d'un traitement file d'attente sans finalisation — sont ignorées)
  liste = liste.filter(function(g){
    return (g.coach||'').trim() !== '' || (g.constat||'').trim() !== '' || (g.verbatim||'').trim() !== '';
  });

  // Remplir le tableau
  var tbody = document.getElementById('gsm-tbody');
  var empty = document.getElementById('gsm-empty');
  if (!tbody) return;

  if (liste.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  var total = liste.length;
  // ═══ Limiter l'affichage aux 10 saisies les plus récentes ═══
  var MAX_LIGNES_AFFICHEES = 10;
  var listeAffichee = liste.slice(0, MAX_LIGNES_AFFICHEES);
  // Récupérer les couleurs sauvegardées (une seule fois pour toutes les lignes)
  var couleurs = _getCouleursLignes();
  tbody.innerHTML = listeAffichee.map(function(g, i){
    var num = total - i;
    var dateFr = _capFormatDateSafe(g.date_creation || '');
    var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
    var estDatePassee = g.date_creation && g.date_creation < today;
    var estVerr = g.verrouille === true || (estDatePassee && g.verrouille !== false);

    // Badge captures
    var capBadge = caps.length > 0
      ? '<button class="cap-badge" onclick="ouvrirCapturesGSM(\'' + g.id + '\')" title="Voir les captures">📷 ' + caps.length + '</button>'
      : '<span class="cap-badge-none">—</span>';

    // Bouton palette de couleur (toujours disponible, même si verrouillée)
    var btnPalette = '<button class="act-btn act-btn-color" onclick="ouvrirPaletteCouleur(\'' + g.id + '\', this)" title="Colorer la ligne">🎨</button>';

    // Boutons d'action
    var actions;
    if (estVerr) {
      actions = '<button class="act-btn act-btn-copy" onclick="copierLigneVersFormulaire(\'' + g.id + '\')" title="Copier">📋</button>' +
                btnPalette +
                '<button class="act-btn act-btn-lock" disabled title="🔒 Verrouillée">🔒</button>';
    } else {
      actions = '<button class="act-btn act-btn-copy" onclick="copierLigneVersFormulaire(\'' + g.id + '\')" title="Copier dans le formulaire">📋</button>' +
                btnPalette +
                '<button class="act-btn act-btn-edit" onclick="ouvrirPopupGSM(\'' + g.id + '\')" title="Modifier">✏</button>';
    }

    // Couleur de fond personnalisée
    var couleurFond = couleurs[g.id] || '';
    var styleTr = couleurFond ? ' style="background-color:' + couleurFond + '"' : '';

    return '<tr data-id="' + g.id + '"' + styleTr + '>' +
      '<td style="text-align:center;font-weight:700;color:#6c757d">' + num + '</td>' +
      '<td><strong>' + (g.numero||'-') + '</strong></td>' +
      '<td>' + dateFr + '</td>' +
      '<td>' + (g.coach||'-') + '</td>' +
      '<td>' + (g.constat||'-') + '</td>' +
      '<td>' + (g.piece||'-') + '</td>' +
      '<td>' + (g.verbatim||'-') + '</td>' +
      '<td>' + (g.action||'-') + '</td>' +
      '<td>' + (g.statut_final||'-') + '</td>' +
      '<td>' + (g.traitement||'-') + '</td>' +
      '<td>' + (g.type_id||'-') + '</td>' +
      '<td>' + (g.raison||'-') + '</td>' +
      '<td style="text-align:center">' + capBadge + '</td>' +
      '<td style="text-align:center;white-space:nowrap">' + actions + '</td>' +
    '</tr>';
  }).join('');

  // ═══ Indicateur "X sur Y affichés" sous le tableau ═══
  var infoEl = document.getElementById('gsm-count-info');
  if (infoEl) {
    if (total > MAX_LIGNES_AFFICHEES) {
      var cachees = total - MAX_LIGNES_AFFICHEES;
      infoEl.innerHTML = '📌 <strong>' + MAX_LIGNES_AFFICHEES + '</strong> plus récentes affichées sur <strong>' + total + '</strong> saisies (' + cachees + ' masquée' + (cachees > 1 ? 's' : '') + ') →';
      infoEl.style.display = 'inline';
    } else if (total > 0) {
      infoEl.innerHTML = '<strong>' + total + '</strong> saisie' + (total > 1 ? 's' : '') + ' aujourd\'hui';
      infoEl.style.display = 'inline';
    } else {
      infoEl.style.display = 'none';
    }
  }

  // Appliquer les filtres si existants
  filtrerGSMColonnes();
  filtrerGSM();
}

function _capFormatDateSafe(iso) {
  if (!iso) return '-';
  var p = iso.split('-');
  if (p.length === 3) return p[2] + '/' + p[1] + '/' + p[0];
  return iso;
}

function filtrerGSM() {
  var inp = document.getElementById('gsm-search');
  var q = inp ? (inp.value || '').toLowerCase().trim() : '';
  var tbody = document.getElementById('gsm-tbody');
  if (!tbody) return;
  var rows = tbody.querySelectorAll('tr');
  rows.forEach(function(row){
    if (!q) { row.dataset.hiddenGlobal = ''; }
    else {
      // Concaténer le texte de toutes les cellules (sauf la dernière = boutons d'action)
      var cells = row.querySelectorAll('td');
      var txt = '';
      for (var i = 0; i < cells.length - 1; i++) {
        txt += ' ' + (cells[i].textContent || '');
      }
      txt = txt.toLowerCase();
      row.dataset.hiddenGlobal = (txt.indexOf(q) === -1) ? '1' : '';
    }
    _gsmMajVisibilite(row);
  });
  _gsmMajCompteurFiltres();
}

function filtrerGSMColonnes() {
  var tbody = document.getElementById('gsm-tbody');
  if (!tbody) return;
  // Récupérer tous les filtres actifs (data-col → valeur en minuscules)
  var colFilters = {};
  var inputs = document.querySelectorAll('#gsm-table-crcd .flt-row input');
  inputs.forEach(function(inp){
    var col = inp.dataset.col;
    var v = (inp.value || '').toLowerCase().trim();
    if (col && v) colFilters[col] = v;
  });

  var rows = tbody.querySelectorAll('tr');
  rows.forEach(function(row){
    var cells = row.querySelectorAll('td');
    var hidden = false;
    Object.keys(colFilters).forEach(function(col){
      if (hidden) return;
      var idx = parseInt(col, 10);
      if (isNaN(idx) || !cells[idx]) { hidden = true; return; }
      var txt = (cells[idx].textContent || '').toLowerCase();
      if (txt.indexOf(colFilters[col]) === -1) hidden = true;
    });
    row.dataset.hiddenCol = hidden ? '1' : '';
    _gsmMajVisibilite(row);
  });
  _gsmMajCompteurFiltres();
}

function _gsmMajVisibilite(row) {
  var masque = row.dataset.hiddenGlobal === '1' || row.dataset.hiddenCol === '1';
  row.style.display = masque ? 'none' : '';
}

// Afficher un compteur "X / Y lignes" selon les filtres actifs
function _gsmMajCompteurFiltres() {
  var tbody = document.getElementById('gsm-tbody');
  if (!tbody) return;
  var rows = tbody.querySelectorAll('tr');
  var visibles = 0, total = rows.length;
  rows.forEach(function(r){ if (r.style.display !== 'none') visibles++; });
  var info = document.getElementById('gsm-count-info');
  if (info && info.dataset.baseMsg) { /* noop */ }
  // Badge filtres actifs
  var badge = document.getElementById('gsm-filter-badge');
  var actifs = _gsmNbFiltresActifs();
  if (badge) {
    if (actifs > 0) {
      badge.style.display = 'inline-flex';
      badge.innerHTML = '🔍 ' + visibles + ' / ' + total + ' ligne' + (total > 1 ? 's' : '') +
        ' <button onclick="reinitFiltresGSM()" style="margin-left:6px;background:rgba(255,255,255,.25);color:#fff;border:none;border-radius:3px;padding:1px 6px;cursor:pointer;font-size:10px">✕ Réinitialiser</button>';
    } else {
      badge.style.display = 'none';
    }
  }
}

function _gsmNbFiltresActifs() {
  var n = 0;
  var globalInp = document.getElementById('gsm-search');
  if (globalInp && globalInp.value.trim() !== '') n++;
  document.querySelectorAll('#gsm-table-crcd .flt-row input').forEach(function(i){
    if (i.value.trim() !== '') n++;
  });
  return n;
}

// Réinitialiser tous les filtres
function reinitFiltresGSM() {
  var globalInp = document.getElementById('gsm-search');
  if (globalInp) globalInp.value = '';
  document.querySelectorAll('#gsm-table-crcd .flt-row input').forEach(function(i){ i.value = ''; });
  filtrerGSM();
  filtrerGSMColonnes();
}

// ═══ Copier une ligne existante dans le formulaire ═══
// On NE TOUCHE PAS au numéro actuel (qui vient généralement d'être accepté depuis la file d'attente)
// On copie tous les autres champs depuis la ligne cliquée
function copierLigneVersFormulaire(id) {
  var liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var g = liste.find(function(x){ return x.id === id; });
  if (!g) return;

  // Copier tous les champs SAUF le numéro et le coach (qui restent ce qu'ils sont dans le formulaire)
  document.getElementById('f-constat').value = g.constat || '';
  document.getElementById('f-piece').value = g.piece || '';
  document.getElementById('f-verbatim').value = g.verbatim || '';
  document.getElementById('f-action').value = g.action || '';
  document.getElementById('gf-statut').value = g.statut_final || '';
  document.getElementById('f-traitement').value = g.traitement || '';
  document.getElementById('f-typeid').value = g.type_id || '';
  document.getElementById('f-raison').value = g.raison || '';

  // Vider les captures (une nouvelle saisie = nouvelles captures)
  _gsmFormCaptures = [];
  _gsmFormMajLabelCaptures();

  // Mettre à jour l'indicateur d'obligation du statut selon l'action copiée
  if (typeof _gsmFormMajStatutRequis === 'function') _gsmFormMajStatutRequis();

  // IMPORTANT : Rafraîchir les combobox custom pour qu'ils affichent
  // visuellement les valeurs qu'on vient de mettre dans les selects natifs
  try {
    ['f-constat','f-piece','f-verbatim','f-action','gf-statut','f-traitement','f-typeid','f-raison'].forEach(function(selId){
      if (typeof _cbxRefresh === 'function') _cbxRefresh(selId);
    });
  } catch(e){ console.warn('[copie: refresh combobox]', e); }

  // Focus sur le numéro uniquement s'il est vide, sinon sur coach si vide, sinon sur captures
  var fNum = document.getElementById('f-numero');
  var fCoach = document.getElementById('f-coach');
  if (fNum && !fNum.value) {
    fNum.focus();
  } else if (fCoach && !fCoach.value) {
    fCoach.focus();
  }

  toast('📋 Ligne copiée — vérifiez les champs et enregistrez', 'ok');

  // Scroll vers le haut pour voir le formulaire
  var vue = document.getElementById('vue-gsm');
  if (vue) vue.scrollTop = 0;
}

// ═══ Lightbox pour afficher les captures d'une saisie ═══
function ouvrirCapturesGSM(id) {
  var liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  var g = liste.find(function(x){ return x.id === id; });
  if (!g) return;
  var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);
  if (caps.length === 0) { toast('Aucune capture', 'er'); return; }

  capLightboxImages = caps.map(function(c, i){ return { src: c, num: (i+1), numero: g.numero, date: g.date_creation }; });
  capLightboxIndex = 0;
  if (typeof _afficherLightbox === 'function') _afficherLightbox();
  var lb = document.getElementById('cap-lightbox');
  if (lb) lb.style.display = 'flex';
}




// ═══════════════════════════════════════════════════════════════════
// MODULE NOTES QUALITE (CRCD)
// ═══════════════════════════════════════════════════════════════════
var notesMoisCourant = new Date().getMonth() + 1; // 1-12
var notesAnneeCourante = new Date().getFullYear();

function notesNavMois(dir) {
  notesMoisCourant += dir;
  if (notesMoisCourant < 1) { notesMoisCourant = 12; notesAnneeCourante--; }
  if (notesMoisCourant > 12) { notesMoisCourant = 1; notesAnneeCourante++; }
  chargerNotesQualite();
}



// ═══════════════════════════════════════════════════════════════════
// TABLEAU DE BORD AGENT (CRCD fidèle)
// ═══════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════
// SIDEBAR CRCD — synchronisation avec les onglets existants
// ═══════════════════════════════════════════════════════════════════
function toggleSidebar() {
  var sb = document.getElementById('crcd-sidebar');
  if (sb) {
    sb.classList.toggle('collapsed');
    // Mémoriser la préférence
    try { localStorage.setItem('mcc_sidebar_collapsed', sb.classList.contains('collapsed') ? '1' : '0'); } catch(e){}
  }
}

// Restaurer la préférence de sidebar au chargement
(function(){
  try {
    var pref = localStorage.getItem('mcc_sidebar_collapsed');
    document.addEventListener('DOMContentLoaded', function(){
      var sb = document.getElementById('crcd-sidebar');
      if (sb && pref === '1') sb.classList.add('collapsed');
    });
  } catch(e){}
})();

// Synchroniser la visibilité et l'état actif entre tab-* (anciens) et sb-* (sidebar)
function _syncSidebar() {
  try {
    var mapping = [
      ['tab-agent','sb-agent'], ['tab-acq-dashboard','sb-dashboard'], ['tab-gsm','sb-gsm'],
      ['tab-captures','sb-captures'], ['tab-perf','sb-perf'], ['tab-notes','sb-notes'],
      ['tab-planning','sb-planning'], ['tab-sup','sb-sup'], ['tab-hist','sb-hist'],
      ['tab-gsm-sup','sb-gsm-sup'], ['tab-flux','sb-flux'], ['tab-reporting','sb-reporting'],
      ['tab-ecoute','sb-ecoute'],
      ['tab-imp-notes','sb-imp-notes'], ['tab-imp-planning','sb-imp-planning'],
      ['tab-admin','sb-admin']
    ];
    mapping.forEach(function(pair){
      var t = document.getElementById(pair[0]);
      var s = document.getElementById(pair[1]);
      if (!t || !s) return;
      // Visibilité
      s.style.display = (t.style.display === 'none') ? 'none' : 'flex';
      // État actif
      if (t.classList.contains('active')) s.classList.add('active');
      else s.classList.remove('active');
    });
  } catch(e){}
}
document.addEventListener('DOMContentLoaded', function(){ setInterval(_syncSidebar, 250); });


function chargerDashboardCRCD() {
  var today = _dateLocale();
  var monNom = (agentNom || '').trim().toLowerCase();
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');

  // Filtrer mes saisies (uniquement celles avec agent_ctrl correspondant et saisie complète)
  var mesSaisies = tout.filter(function(g){
    return (g.agent_ctrl||'').trim().toLowerCase() === monNom &&
      (g.constat||'').trim() !== '' &&
      (g.verbatim||'').trim() !== '';
  });

  // ═══ KPI 1 : Total saisies ═══
  document.getElementById('db-total').textContent = mesSaisies.length;

  // ═══ KPI 2 : Aujourd'hui ═══
  var nbToday = mesSaisies.filter(function(g){ return (g.date_creation||'') === today; }).length;
  document.getElementById('db-today').textContent = nbToday;

  // ═══ KPI 3 : 7 derniers jours ═══
  var d7 = new Date();
  d7.setDate(d7.getDate() - 6);
  var d7iso = d7.getFullYear() + '-' + String(d7.getMonth()+1).padStart(2,'0') + '-' + String(d7.getDate()).padStart(2,'0');
  var nb7 = mesSaisies.filter(function(g){ return (g.date_creation||'') >= d7iso; }).length;
  document.getElementById('db-week').textContent = nb7;

  // ═══ KPI 4 : Mois de paie (15 du mois courant → 14 du mois suivant) ═══
  var moisFr = ['','Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  var now = new Date();
  var jourDeb = (typeof JOUR_DEBUT_MOIS !== 'undefined') ? JOUR_DEBUT_MOIS : 15;

  // Si on est avant le 15 : mois de paie = mois courant (démarré le 15 du mois précédent)
  // Si on est après le 15 : mois de paie = mois suivant (démarré le 15 du mois courant)
  var moisPaie, anneePaie, debutIso, finIso;
  if (now.getDate() < jourDeb) {
    // Mois de paie = MOIS COURANT (ex: le 10 avril → mois de paie avril, du 15 mars au 14 avril)
    moisPaie = now.getMonth(); // 0-11 (mois en cours = mois de paie)
    anneePaie = now.getFullYear();
    // Début = 15 du mois précédent
    var moisDeb = moisPaie - 1;
    var anneeDeb = anneePaie;
    if (moisDeb < 0) { moisDeb = 11; anneeDeb--; }
    debutIso = anneeDeb + '-' + String(moisDeb+1).padStart(2,'0') + '-' + String(jourDeb).padStart(2,'0');
    finIso = anneePaie + '-' + String(moisPaie+1).padStart(2,'0') + '-' + String(jourDeb-1).padStart(2,'0');
  } else {
    // Mois de paie = MOIS SUIVANT (ex: le 20 avril → mois de paie mai, du 15 avril au 14 mai)
    moisPaie = now.getMonth() + 1;
    anneePaie = now.getFullYear();
    if (moisPaie > 11) { moisPaie = 0; anneePaie++; }
    debutIso = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(jourDeb).padStart(2,'0');
    finIso = anneePaie + '-' + String(moisPaie+1).padStart(2,'0') + '-' + String(jourDeb-1).padStart(2,'0');
  }

  var nbPaie = mesSaisies.filter(function(g){
    var d = g.date_creation||'';
    return d >= debutIso && d <= finIso;
  }).length;
  document.getElementById('db-paie').textContent = nbPaie;
  document.getElementById('db-paie-label').textContent = moisFr[moisPaie+1] + ' ' + anneePaie;

  // ═══ PLANNINGS (aujourd'hui + demain) ═══
  var tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  var tomoIso = tomorrow.getFullYear() + '-' + String(tomorrow.getMonth()+1).padStart(2,'0') + '-' + String(tomorrow.getDate()).padStart(2,'0');
  var joursFr = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'];

  var todayParts = today.split('-');
  var tomoParts = tomoIso.split('-');
  document.getElementById('db-plan-today-date').textContent = '(' + todayParts[2] + '/' + todayParts[1] + '/' + todayParts[0] + ')';
  document.getElementById('db-plan-tomo-date').textContent = '(' + joursFr[tomorrow.getDay()] + ' ' + tomoParts[2] + '/' + tomoParts[1] + '/' + tomoParts[0] + ')';

  var plans = JSON.parse(localStorage.getItem('mcc_planning') || '[]');
  var mesPlans = plans.filter(function(p){ return (p.matricule||'').toLowerCase() === monNom; });

  // Renderizer un shift en ligne de tableau
  function renderPlanLigne(p) {
    var horaire = '—';
    if (p.heure_debut && p.heure_fin) horaire = p.heure_debut + ' - ' + p.heure_fin;
    else if (p.heure_debut) horaire = 'dès ' + p.heure_debut;

    // Badge activité selon type
    var act = (p.activite || '').toLowerCase();
    var badgeColor = '#1f3a68', badgeIcon = '💼';
    if (act.indexOf('free') !== -1 || act.indexOf('repos') !== -1 || act === 'off') { badgeColor = '#198754'; badgeIcon = '🟢'; }
    else if (act.indexOf('malad') !== -1) { badgeColor = '#dc3545'; badgeIcon = '🔴'; }
    else if (act.indexOf('permiss') !== -1 || act.indexOf('congé') !== -1 || act.indexOf('conge') !== -1) { badgeColor = '#f0a500'; badgeIcon = '🟡'; }
    else if (act.indexOf('format') !== -1) { badgeColor = '#17a2b8'; badgeIcon = '📚'; }
    else if (act) { badgeColor = '#198754'; badgeIcon = '✅'; }

    var badge = p.activite
      ? '<span style="display:inline-block;background:' + badgeColor + ';color:#fff;padding:3px 10px;border-radius:4px;font-size:11px;font-weight:700">' + badgeIcon + ' ' + p.activite + '</span>'
      : '<span style="color:#adb5bd">—</span>';

    return '<tr>' +
      '<td style="padding:10px 14px;border-color:#dee2e6;font-weight:600">' + horaire + '</td>' +
      '<td style="padding:10px 14px;border-color:#dee2e6">' + badge + '</td>' +
      '<td style="padding:10px 14px;border-color:#dee2e6">' + (p.lieu || '<span style="color:#adb5bd">—</span>') + '</td>' +
    '</tr>';
  }

  // Remplir planning aujourd'hui
  var plansToday = mesPlans.filter(function(p){ return (p.date||'') === today; });
  var tbodyToday = document.getElementById('db-plan-today-tbody');
  if (plansToday.length === 0) {
    tbodyToday.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#adb5bd;padding:20px;font-size:12px">Aucun planning</td></tr>';
  } else {
    plansToday.sort(function(a,b){ return (a.heure_debut||'').localeCompare(b.heure_debut||''); });
    tbodyToday.innerHTML = plansToday.map(renderPlanLigne).join('');
  }

  // Remplir planning demain
  var plansTomo = mesPlans.filter(function(p){ return (p.date||'') === tomoIso; });
  var tbodyTomo = document.getElementById('db-plan-tomo-tbody');
  if (plansTomo.length === 0) {
    tbodyTomo.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#adb5bd;padding:20px;font-size:12px">Aucun planning</td></tr>';
  } else {
    plansTomo.sort(function(a,b){ return (a.heure_debut||'').localeCompare(b.heure_debut||''); });
    tbodyTomo.innerHTML = plansTomo.map(renderPlanLigne).join('');
  }

  // ═══ MES 5 DERNIÈRES SAISIES ═══
  var dernieres = mesSaisies.slice().sort(function(a,b){
    var d = (b.date_creation||'').localeCompare(a.date_creation||'');
    if (d !== 0) return d;
    return (b.id||'').localeCompare(a.id||'');
  }).slice(0, 5);

  var tbodyLast = document.getElementById('db-last-tbody');
  if (dernieres.length === 0) {
    tbodyLast.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#adb5bd;padding:20px;font-size:12px">Aucune saisie pour le moment</td></tr>';
  } else {
    tbodyLast.innerHTML = dernieres.map(function(g){
      var parts = (g.date_creation||'').split('-');
      var dateFr = parts.length === 3 ? parts[2] + '/' + parts[1] + '/' + parts[0] : '—';

      // Statut final
      var statut = g.statut_final || '';
      var statutHtml;
      if (!statut) {
        statutHtml = '<span style="color:#adb5bd">—</span>';
      } else if (statut === 'Accepté') {
        statutHtml = '<span style="color:#198754;font-weight:600">' + statut + '</span>';
      } else {
        statutHtml = statut;
      }

      return '<tr>' +
        '<td style="padding:10px 14px;border-color:#dee2e6;font-weight:700">' + (g.numero||'—') + '</td>' +
        '<td style="padding:10px 14px;border-color:#dee2e6">' + dateFr + '</td>' +
        '<td style="padding:10px 14px;border-color:#dee2e6">' + (g.constat||'—') + '</td>' +
        '<td style="padding:10px 14px;border-color:#dee2e6">' + statutHtml + '</td>' +
      '</tr>';
    }).join('');
  }
}

// ═══ Auto-refresh du Tableau de bord CRCD toutes les 3 secondes quand il est visible ═══
(function(){
  var _dbRefreshInterval = null;
  function _dbAutoRefresh() {
    var vue = document.getElementById('vue-acq-dashboard');
    if (!vue) return;
    if (vue.style.display !== 'none' && vue.offsetParent !== null) {
      try { chargerDashboardCRCD(); } catch(e){}
    }
  }
  // Lancer le cycle après chargement
  document.addEventListener('DOMContentLoaded', function(){
    if (_dbRefreshInterval) clearInterval(_dbRefreshInterval);
    _dbRefreshInterval = setInterval(_dbAutoRefresh, 3000);
  });
  // Rafraîchir aussi quand un autre onglet modifie le localStorage (Firebase sync cross-tab)
  window.addEventListener('storage', function(e){
    if (e.key === 'mcc_gsm_lignes' || e.key === 'mcc_planning') {
      _dbAutoRefresh();
    }
  });
})();


function chargerNotesQualite() {
  var moisFr = ['','Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  var lbl = document.getElementById('notes-mois-label');
  if (lbl) lbl.textContent = '📊 ' + moisFr[notesMoisCourant] + ' ' + notesAnneeCourante;

  // Récupérer les notes depuis localStorage / Firebase
  var notes = JSON.parse(localStorage.getItem('mcc_notes_qualite') || '[]');
  var monMatricule = (agentNom || '').trim();

  var note = notes.find(function(n){
    return (n.matricule||'').toLowerCase() === monMatricule.toLowerCase() &&
           parseInt(n.mois) === notesMoisCourant &&
           parseInt(n.annee) === notesAnneeCourante;
  });

  var content = document.getElementById('notes-content');
  var moyBadge = document.getElementById('notes-moy-badge');

  if (!note) {
    if (moyBadge) moyBadge.style.display = 'none';
    content.innerHTML = '<div class="card"><div class="bd" style="text-align:center;padding:40px 20px">' +
      '<div style="font-size:50px;color:#dee2e6;margin-bottom:12px">⭐</div>' +
      '<h4 style="color:#1f3a68;margin:0 0 8px">Aucune note pour ' + moisFr[notesMoisCourant] + ' ' + notesAnneeCourante + '</h4>' +
      '<p style="color:#6c757d;margin:0;font-size:13px">Les notes seront disponibles après importation par votre superviseur.</p>' +
      '</div></div>';
    return;
  }

  // Calculer moyenne
  var vals = [];
  [1,2,3,4].forEach(function(w){
    var v = parseFloat(note['note_w' + w]);
    if (!isNaN(v)) vals.push(v);
  });
  var moyenne = vals.length > 0 ? (vals.reduce(function(a,b){return a+b;},0) / vals.length) : null;

  // Afficher moyenne dans le badge
  if (moyBadge) {
    moyBadge.style.display = 'inline-flex';
    document.getElementById('notes-moy-val').textContent = notesFormatPct(moyenne);
  }

  // Construire le HTML du tableau
  var html = '<div class="card">' +
    '<h>📋 Détail des semaines</h>' +
    '<div style="overflow-x:auto">' +
    '<table class="tb" style="text-align:center">' +
    '<thead><tr>' +
    '<th>Semaine 1</th><th>Semaine 2</th><th>Semaine 3</th><th>Semaine 4</th>' +
    '<th style="background:#1f3a68!important;border-color:#172e50!important">MOYENNE</th>' +
    '</tr></thead>' +
    '<tbody><tr>';

  for (var w = 1; w <= 4; w++) {
    var valeur = parseFloat(note['note_w' + w]);
    var comment = note['commentaire_w' + w] || '';
    html += '<td style="padding:18px">';
    if (!isNaN(valeur)) {
      var bg = notesColor(valeur);
      var lbl = notesLabel(valeur);
      html += '<div style="display:inline-block;padding:10px 20px;background:' + bg + ';color:#fff;border-radius:6px;font-weight:700;font-size:18px">' + notesFormatPct(valeur) + '</div>';
      html += '<div style="margin-top:6px;font-size:11px;color:' + bg + ';font-weight:700">' + lbl + '</div>';
      if (comment) html += '<div style="margin-top:4px;font-size:10px;color:#6c757d;font-style:italic">' + comment + '</div>';
    } else if (comment) {
      html += '<div style="display:inline-block;padding:10px 20px;background:#6c757d;color:#fff;border-radius:6px;font-weight:600">' + comment + '</div>';
    } else {
      html += '<span style="color:#adb5bd;font-size:20px">—</span>';
    }
    html += '</td>';
  }

  // Cellule moyenne
  var moyBg = notesColor(moyenne);
  html += '<td style="padding:18px;background:' + moyBg + ';color:#fff;font-weight:800;font-size:22px">';
  html += notesFormatPct(moyenne);
  if (moyenne !== null) {
    html += '<div style="font-size:11px;opacity:.9;margin-top:4px;font-weight:600">' + notesLabel(moyenne) + '</div>';
  }
  html += '</td>';

  html += '</tr></tbody></table></div></div>';

  // TL + Backup
  if (note.tl || note.backup) {
    html += '<div class="card"><div class="bd" style="display:flex;gap:20px;flex-wrap:wrap">';
    if (note.tl) html += '<div><strong style="color:#1f3a68">👔 Team Leader :</strong> ' + note.tl + '</div>';
    if (note.backup) html += '<div><strong style="color:#1f3a68">🔄 Backup :</strong> ' + note.backup + '</div>';
    html += '</div></div>';
  }

  content.innerHTML = html;
}

function notesColor(v) {
  if (v === null || isNaN(v)) return '#6c757d';
  return v >= 1 ? '#198754' : '#dc3545';
}
function notesLabel(v) {
  if (v === null || isNaN(v)) return 'Non noté';
  return v >= 1 ? '✅ Objectif atteint' : '⚠️ À améliorer';
}
function notesFormatPct(v) {
  if (v === null || isNaN(v)) return '—';
  return (v * 100).toFixed(2) + '%';
}

