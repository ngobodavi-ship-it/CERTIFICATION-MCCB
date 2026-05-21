/* ══ PERFORMANCES AGENT ══════════════════════════════════════ */
var perfAnnee = new Date().getFullYear();
var perfMois  = new Date().getMonth();



// ═══════════════════════════════════════════════════════════════════
// MODULE CAPTURES CRCD
// ═══════════════════════════════════════════════════════════════════
function capFiltreRapide(q) {
  capFiltreRapideActuel = q;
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

  var dd_el = document.getElementById('cap-date-debut');
  var df_el = document.getElementById('cap-date-fin');
  if (dd_el) dd_el.value = debut;
  if (df_el) df_el.value = fin;

  document.querySelectorAll('.cap-quick-btn').forEach(function(b){
    if (b.dataset.q === q) b.classList.add('cap-quick-active');
    else b.classList.remove('cap-quick-active');
  });
  capFiltrer();
}

function capFiltrer() {
  var debut = document.getElementById('cap-date-debut').value;
  var fin = document.getElementById('cap-date-fin').value;
  var tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');

  var monNom = (agentNom || '').trim().toLowerCase();
  var liste = tout.filter(function(g){
    return (g.agent_ctrl||'').trim().toLowerCase() === monNom;
  });

  if (debut) liste = liste.filter(function(g){ return (g.date_creation||'') >= debut; });
  if (fin)   liste = liste.filter(function(g){ return (g.date_creation||'') <= fin; });

  liste.sort(function(a,b){
    var d = (b.date_creation||'').localeCompare(a.date_creation||'');
    if (d !== 0) return d;
    return (b.id||'').localeCompare(a.id||'');
  });

  capDerniereListeFiltree = liste;
  capPageActuelle = 1;

  var lbl = document.getElementById('cap-periode-label');
  if (lbl) {
    if (!debut && !fin) lbl.textContent = 'Toutes les saisies';
    else if (debut === fin) lbl.textContent = 'Le ' + capFormatDate(debut);
    else lbl.textContent = 'Du ' + (debut ? capFormatDate(debut) : '…') + ' au ' + (fin ? capFormatDate(fin) : '…');
  }

  var total = liste.length;
  var elTotal = document.getElementById('cap-count-total');
  var elBadge = document.getElementById('cap-badge-count');
  if (elTotal) elTotal.textContent = total;
  if (elBadge) elBadge.textContent = total + ' saisie(s)';
  capAfficherTableau();
}

function capFormatDate(iso) {
  if (!iso) return '';
  var p = iso.split('-');
  if (p.length === 3) return p[2] + '/' + p[1] + '/' + p[0];
  return iso;
}

function capReset() {
  var dd_el = document.getElementById('cap-date-debut');
  var df_el = document.getElementById('cap-date-fin');
  var sg_el = document.getElementById('cap-search-global');
  if (dd_el) dd_el.value = '';
  if (df_el) df_el.value = '';
  if (sg_el) sg_el.value = '';
  document.querySelectorAll('#cap-table .flt-row input').forEach(function(i){ i.value = ''; });
  capFiltreRapide('aujourd_hui');
}

function capAfficherTableau() {
  var liste = capDerniereListeFiltree || [];
  var total = liste.length;
  var tbody = document.getElementById('cap-tbody');
  var empty = document.getElementById('cap-empty');
  var pagi = document.getElementById('cap-pagination');
  if (!tbody) return;

  if (total === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
    if (pagi)  pagi.style.display = 'none';
    return;
  }
  if (empty) empty.style.display = 'none';

  var nbPages = Math.ceil(total / capParPage);
  if (capPageActuelle > nbPages) capPageActuelle = nbPages;
  if (capPageActuelle < 1) capPageActuelle = 1;
  var iStart = (capPageActuelle - 1) * capParPage;
  var iEnd = Math.min(iStart + capParPage, total);
  var pageList = liste.slice(iStart, iEnd);

  tbody.innerHTML = pageList.map(function(g, idx){
    var numLigne = total - iStart - idx;
    var dateFr = capFormatDate(g.date_creation || '');
    var caps = Array.isArray(g.captures) ? g.captures : (g.capture ? [g.capture] : []);

    var today = _dateLocale();
    var estDatePassee = g.date_creation && g.date_creation < today;
    var estVerr = g.verrouille === true || (estDatePassee && g.verrouille !== false);

    var thumbsHtml;
    // ═══ SYSTÈME CAPTURES IDENTIQUE À GROSS-ADD GSM ═══
    // Miniatures : clic = agrandir (lightbox)
    // Petit bouton ✎ en haut-droite = remplacer (si non verrouillée)
    // + carré pointillé orange "+" (clic = ajouter jusqu'à 5 via uploaderCapturesInline)
    var capHtml = '';
    if (caps.length > 0) {
      capHtml = caps.map(function(c, ci){
        return '<div style="position:relative;display:inline-block">' +
          '<img src="' + c + '" style="width:28px;height:28px;object-fit:cover;border-radius:3px;border:1px solid var(--bd);cursor:pointer" ' +
          'title="Cliquer pour agrandir" ' +
          'onclick="ouvrirLightbox(\'' + g.id + '\',' + ci + ')">' +
          (estVerr ? '' :
            '<button onclick="event.stopPropagation();document.getElementById(\'cap-capmod-repl-' + g.id + '-' + ci + '\').click()" ' +
            'style="position:absolute;top:-6px;right:-6px;background:#FFC300;border:1px solid #1A1A1A;color:#1A1A1A;width:14px;height:14px;border-radius:50%;cursor:pointer;font-size:9px;font-weight:700;padding:0;line-height:1;display:flex;align-items:center;justify-content:center" ' +
            'title="Remplacer cette capture">✎</button>' +
            '<input type="file" id="cap-capmod-repl-' + g.id + '-' + ci + '" accept="image/*" style="display:none" onchange="remplacerCaptureInline(this,\'' + g.id + '\',' + ci + ')">'
          ) +
        '</div>';
      }).join('');
    } else {
      capHtml = '<span style="color:var(--muted);font-size:10px">—</span>';
    }

    // Le bouton + pour ajouter (visible sauf si verrouillée ou déjà 5 captures)
    var btnPlus = '';
    if (!estVerr && caps.length < 5) {
      btnPlus =
        '<div onclick="document.getElementById(\'cap-capmod-add-' + g.id + '\').click()" ' +
        'style="width:28px;height:28px;border:1.5px dashed var(--o);border-radius:4px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:14px;color:var(--o);flex-shrink:0;font-weight:700" ' +
        'title="Ajouter jusqu\'à 5 captures">+</div>' +
        '<input type="file" id="cap-capmod-add-' + g.id + '" accept="image/*" multiple style="display:none" onchange="uploaderCapturesInline(this,\'' + g.id + '\')">';
    }

    thumbsHtml = '<div style="display:flex;gap:3px;flex-wrap:wrap;align-items:center">' + capHtml + btnPlus + '</div>';

    var actHtml = g.action || '';
    if (actHtml && (actHtml === 'Accepté' || actHtml === 'Edité et Accepté')) {
      actHtml = '<span class="bdg bdg-g">' + actHtml + '</span>';
    } else if (actHtml && (actHtml === 'A rejeter' || actHtml === 'Numéro déjà accepté/A rejeter')) {
      actHtml = '<span class="bdg" style="background:#dc3545;color:#fff">' + actHtml + '</span>';
    } else if (!actHtml) {
      actHtml = '<span style="color:#adb5bd">—</span>';
    }

    var actionBtns = estVerr
      ? '<span class="bdg-lock" title="Verrouillée">🔒</span>'
      : '<button class="bt bt-w bt-sm" onclick="ouvrirPopupGSM(\'' + g.id + '\')" title="Modifier">✏</button>';

    return '<tr data-id="' + g.id + '" data-capmod="1">' +
      '<td>' + numLigne + '</td>' +
      '<td><strong>' + (g.numero || '-') + '</strong></td>' +
      '<td>' + dateFr + '</td>' +
      '<td>' + (g.coach || '-') + '</td>' +
      '<td>' + (g.constat || '-') + '</td>' +
      '<td>' + (g.piece || '-') + '</td>' +
      '<td>' + (g.verbatim || '-') + '</td>' +
      '<td>' + actHtml + '</td>' +
      '<td>' + (g.statut_final || '-') + '</td>' +
      '<td>' + (g.traitement || '-') + '</td>' +
      '<td>' + (g.type_id || '-') + '</td>' +
      '<td>' + (g.raison || '-') + '</td>' +
      '<td>' + thumbsHtml + '</td>' +
      '<td style="text-align:center">' + actionBtns + '</td>' +
    '</tr>';
  }).join('');

  if (nbPages > 1) {
    if (pagi) pagi.style.display = 'flex';
    var pl = document.getElementById('cap-pagi-label');
    if (pl) pl.textContent = 'Affichage ' + (iStart + 1) + '–' + iEnd + ' sur ' + total + ' saisies';
    var pn = document.getElementById('cap-page-num');
    if (pn) pn.textContent = capPageActuelle + '/' + nbPages;
  } else {
    if (pagi) pagi.style.display = 'none';
  }
  capFiltrerColonnes();
}

function capPagePrev() {
  if (capPageActuelle > 1) { capPageActuelle--; capAfficherTableau(); }
}
function capPageNext() {
  var nbPages = Math.ceil(capDerniereListeFiltree.length / capParPage);
  if (capPageActuelle < nbPages) { capPageActuelle++; capAfficherTableau(); }
}

function capFiltrerColonnes() {
  var tbody = document.getElementById('cap-tbody');
  if (!tbody) return;
  var sg_el = document.getElementById('cap-search-global');
  var globalQ = sg_el ? (sg_el.value || '').toLowerCase().trim() : '';
  var colFilters = {};
  // Lire les inputs cachés cap-colf-* (colonnes 1 à 12)
  // Format valeur : soit vide (pas de filtre), soit chaîne simple (ancien: "contient"), soit "\x01val1\x01val2\x01" (multi-valeurs)
  for (var c = 1; c <= 12; c++) {
    var inp = document.getElementById('cap-colf-' + c);
    if (inp) {
      var v = (inp.value || '');
      if (v.indexOf('\u0001') === 0) {
        // Multi-valeurs : parser en tableau de valeurs sélectionnées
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
        var cellTxtLow = cellTxt.toLowerCase();
        var f = colFilters[col];
        if (f.type === 'multi') {
          // Pour multi : vérifier si la valeur de la cellule est DANS la liste sélectionnée
          var valCell = cellTxt || '(vide)';
          if (f.values.indexOf(valCell) === -1) visible = false;
        } else {
          // Ancien format "contient"
          if (cellTxtLow.indexOf(f.value) === -1) visible = false;
        }
      });
    }
    row.style.display = visible ? '' : 'none';
    if (visible) nbVisibles++;
  });

  // Mettre à jour l'indicateur actif sur les icônes ⏢ (colonnes 1 à 12)
  for (var c2 = 1; c2 <= 12; c2++) {
    var ico = document.querySelector('#cap-table th .cap-hdr-ico[onclick*="event,' + c2 + ')"]');
    if (ico) {
      if (colFilters[c2]) ico.classList.add('cap-hdr-active');
      else ico.classList.remove('cap-hdr-active');
    }
  }

  // Mettre à jour le badge du compteur
  var badge = document.getElementById('cap-badge-count');
  if (badge) badge.textContent = nbVisibles + ' saisie(s)';
}

// Ouvrir un popover de filtre au clic sur l'icône ▽ d'une colonne
function capOuvrirFiltrePopover(evt, col) {
  evt.stopPropagation();
  // Si déjà ouvert sur la MÊME colonne → fermer (toggle)
  var existant = document.getElementById('cap-popover-active');
  if (existant && existant.dataset.col == col) { capFermerPopover(); return; }
  capFermerPopover();

  var ico = evt.target.closest('.cap-hdr-ico') || evt.target;
  var rect = ico.getBoundingClientRect();
  var inp = document.getElementById('cap-colf-' + col);
  var valCour = inp ? (inp.value || '') : '';

  // Titre selon la colonne
  var titres = {1:'Numéro',2:'Date',3:'Coach',4:'Constat',5:'Pièce',6:'Verbatim',7:'Action',8:'Statut',9:'Traitement',10:'Type ident.',11:'Raison',12:'Captures'};
  var titre = titres[col] || 'Filtrer';

  // Récupérer toutes les valeurs uniques présentes dans cette colonne, au sein du tableau
  var tbody = document.getElementById('cap-tbody');
  var valeursSet = {};
  if (tbody) {
    var rows = tbody.querySelectorAll('tr');
    rows.forEach(function(row){
      var cells = row.querySelectorAll('td');
      if (cells[col]) {
        var v = (cells[col].textContent || '').trim();
        if (!v) v = '(vide)';
        valeursSet[v] = (valeursSet[v] || 0) + 1;
      }
    });
  }
  var valeurs = Object.keys(valeursSet).sort(function(a,b){
    // Trier intelligemment : "(vide)" à la fin, puis alphabétiquement
    if (a === '(vide)') return 1;
    if (b === '(vide)') return -1;
    return a.localeCompare(b, 'fr', {numeric:true});
  });

  // Parser les valeurs actuellement sélectionnées (si le filtre actuel est au format multi : "||val1||val2||")
  var valeursSelectionnees = null; // null = toutes sélectionnées (aucun filtre)
  if (valCour && valCour.indexOf('\u0001') === 0) {
    // Format multi-valeurs : \x01val1\x01val2\x01
    valeursSelectionnees = valCour.split('\u0001').filter(function(v){ return v !== ''; });
  } else if (valCour) {
    // Ancien format "contient" — on l'applique comme filtre de recherche initial
    valeursSelectionnees = null;
  }

  // Construction du popover
  var pop = document.createElement('div');
  pop.className = 'cap-popover cap-popover-excel';
  pop.id = 'cap-popover-active';
  pop.dataset.col = col;
  pop.onclick = function(e){ e.stopPropagation(); };

  var listHtml = '';
  valeurs.forEach(function(v, i){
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
      '<button class="cap-pop-clear" onclick="capAppliquerFiltreCol(' + col + ',true)">✕ Effacer filtre</button>' +
      '<button onclick="capFermerPopover()">Annuler</button>' +
      '<button class="cap-pop-apply" onclick="capAppliquerFiltreCol(' + col + ',false)">Appliquer</button>' +
    '</div>';

  document.body.appendChild(pop);

  // Positionner le popover (taille variable selon le nombre de valeurs)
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

  // Branch le champ de recherche sur la liste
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
        else if (e.key === 'Enter') { e.preventDefault(); capAppliquerFiltreCol(col, false); }
      };
    }
  }, 20);
}

// Coche ou décoche toutes les cases (visibles) du popover
function capPopToutCocher(cocher) {
  document.querySelectorAll('#cap-pop-list .cap-pop-item').forEach(function(it){
    if (it.style.display === 'none') return;
    var cb = it.querySelector('.cap-pop-cb');
    if (cb) cb.checked = !!cocher;
  });
}

function capAppliquerFiltreCol(col, effacer) {
  var inp = document.getElementById('cap-colf-' + col);
  if (inp) {
    if (effacer) {
      inp.value = '';
    } else {
      // Récupérer les valeurs cochées
      var cbs = document.querySelectorAll('#cap-pop-list .cap-pop-cb');
      var total = cbs.length;
      var selection = [];
      cbs.forEach(function(cb){ if (cb.checked) selection.push(cb.dataset.val); });
      // Si tout coché ou rien de coché différent, on considère "pas de filtre"
      if (selection.length === 0) {
        // Rien coché → aucune ligne ne passera (masquer tout)
        inp.value = '\u0001__NONE__\u0001';
      } else if (selection.length === total) {
        // Tout coché → pas de filtre
        inp.value = '';
      } else {
        // Sélection partielle → stocker au format "\x01val1\x01val2\x01"
        inp.value = '\u0001' + selection.join('\u0001') + '\u0001';
      }
    }
  }
  capFermerPopover();
  capFiltrerColonnes();
}

function capFermerPopover() {
  var p = document.getElementById('cap-popover-active');
  if (p && p.parentNode) p.parentNode.removeChild(p);
}

function _capEscape(s) {
  if (s == null) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Fermer popover si clic ailleurs
document.addEventListener('click', function(e){
  var pop = document.getElementById('cap-popover-active');
  if (!pop) return;
  if (!pop.contains(e.target) && !e.target.closest('.cap-hdr-ico')) {
    capFermerPopover();
  }
});

// ═══════════════════════════════════════════════════════════════════
