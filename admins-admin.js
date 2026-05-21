/* ═══════════════════════════════════════════════════════════════════
   MODULE : GESTION ADMINISTRATEURS (page admin "Gestion administrateurs")
   ═══════════════════════════════════════════════════════════════════
   CRUD complet des comptes administrateurs :
   - Liste avec recherche
   - Création (modal)
   - Modification
   - Activation/désactivation
   - Suppression (avec confirmation)
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  const CLE_COMPTES_ADM = 'mcc_comptes';

  // ═══════════════════════════════════════════════════════════════
  // Helpers comptes (utilise getComptes/sauverComptes existants si dispo)
  // ═══════════════════════════════════════════════════════════════
  function _getTousComptes() {
    if (typeof getComptes === 'function') return getComptes();
    try {
      var c = JSON.parse(localStorage.getItem(CLE_COMPTES_ADM) || '[]');
      return Array.isArray(c) ? c : [];
    } catch(e) { return []; }
  }

  function _sauverTousComptes(comptes) {
    if (typeof sauverComptes === 'function') {
      sauverComptes(comptes);
      return;
    }
    localStorage.setItem(CLE_COMPTES_ADM, JSON.stringify(comptes));
    // 🔥 Firebase si dispo
    if (typeof fbSauverComptes === 'function') {
      fbSauverComptes(comptes).catch(function(e){ console.warn('fbSauverComptes', e); });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Génération auto du matricule (initiale prénom + NOM)
  // ═══════════════════════════════════════════════════════════════
  function _genererMatricule(nom, prenom, idSelf) {
    if (!nom || !prenom) return '';
    function sansAccents(s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    var nomUp = sansAccents(nom).toUpperCase().replace(/[^A-Z0-9]/g, '');
    var prenomClean = sansAccents(prenom).replace(/[^A-Za-z]/g, '');
    var initiale = prenomClean.charAt(0).toUpperCase();
    if (!initiale || !nomUp) return '';
    var base = initiale + nomUp;

    var comptes = _getTousComptes();
    var dejaUtilises = comptes
      .filter(function(c){ return c.id !== idSelf; })
      .map(function(c){ return (c.matricule || '').toUpperCase(); })
      .filter(Boolean);

    if (dejaUtilises.indexOf(base) < 0) return base;
    var n = 2;
    while (dejaUtilises.indexOf(base + n) >= 0) n++;
    return base + n;
  }

  // ═══════════════════════════════════════════════════════════════
  // Render de la liste des admins
  // ═══════════════════════════════════════════════════════════════
  function crcdRenderAdmins() {
    var comptes = _getTousComptes();
    var admins = comptes.filter(function(c){ return c.role === 'admin'; });

    // Tri alphabétique
    admins.sort(function(a, b){
      return (a.nom_famille || a.nom || '').localeCompare(b.nom_famille || b.nom || '', 'fr');
    });

    // Stats
    var actifs = admins.filter(function(c){ return c.actif !== false; }).length;
    var inactifs = admins.length - actifs;
    var el;
    el = document.getElementById('admins-stat-total');    if (el) el.textContent = admins.length;
    el = document.getElementById('admins-stat-actifs');   if (el) el.textContent = actifs;
    el = document.getElementById('admins-stat-inactifs'); if (el) el.textContent = inactifs;

    // Filtre recherche
    var searchEl = document.getElementById('crcd-search-admins');
    var q = searchEl ? (searchEl.value || '').toLowerCase().trim() : '';
    if (q) {
      admins = admins.filter(function(c){
        return (c.nom_famille || c.nom || '').toLowerCase().indexOf(q) >= 0
            || (c.prenom || '').toLowerCase().indexOf(q) >= 0
            || (c.matricule || '').toLowerCase().indexOf(q) >= 0
            || (c.email || '').toLowerCase().indexOf(q) >= 0;
      });
    }

    var countEl = document.getElementById('crcd-admins-count');
    if (countEl) countEl.textContent = admins.length;

    var tbody = document.getElementById('crcd-admins-tbody');
    if (!tbody) return;

    if (admins.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:#6b7280;font-size:13px">' +
        (q ? 'Aucun administrateur trouvé avec ces critères' : 'Aucun administrateur enregistré') +
        '</td></tr>';
      return;
    }

    tbody.innerHTML = admins.map(function(c, i) {
      var actif = c.actif !== false;
      var couleurStatut = actif ? '#16a34a' : '#6b7280';
      var labelStatut = actif ? 'Actif' : 'Inactif';
      var rowBg = i % 2 === 0 ? '#fff' : '#fafafa';

      // Échapper l'ID pour éviter les problèmes dans onclick
      var idEsc = String(c.id || '').replace(/'/g, "\\'");

      return '<tr style="background:' + rowBg + ';border-bottom:1px solid #f1f5f9">' +
        '<td style="padding:10px 12px;font-weight:700;color:#1d4ed8">' + (c.matricule || '<span style="color:#dc2626">(manquant)</span>') + '</td>' +
        '<td style="padding:10px 12px;color:#1A1A1A">' + (c.nom_famille || c.nom || '—') + '</td>' +
        '<td style="padding:10px 12px;color:#1A1A1A">' + (c.prenom || '<span style="color:#9ca3af">—</span>') + '</td>' +
        '<td style="padding:10px 12px;color:#374151;font-size:12px">' + (c.email || '<span style="color:#9ca3af">—</span>') + '</td>' +
        '<td style="padding:10px 12px"><span style="display:inline-block;padding:3px 10px;border-radius:10px;background:' + couleurStatut + ';color:#fff;font-size:10px;font-weight:700">' + labelStatut + '</span></td>' +
        '<td style="padding:10px 12px;text-align:right;white-space:nowrap">' +
          '<button onclick="crcdAdminEditer(\'' + idEsc + '\')" style="padding:5px 10px;background:#fff;color:#1d4ed8;border:1px solid #1d4ed8;border-radius:5px;font-size:11px;font-weight:700;cursor:pointer;margin-right:4px" title="Modifier">✏ Modifier</button>' +
          '<button onclick="crcdAdminSupprimer(\'' + idEsc + '\')" style="padding:5px 10px;background:#fff;color:#dc2626;border:1px solid #dc2626;border-radius:5px;font-size:11px;font-weight:700;cursor:pointer" title="Supprimer">🗑</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  }

  // ═══════════════════════════════════════════════════════════════
  // Ouvrir modal en mode CRÉATION
  // ═══════════════════════════════════════════════════════════════
  function crcdAdminOuvrirNouveau() {
    var modal = document.getElementById('crcd-modal-admin');
    if (!modal) return;
    modal.dataset.id = '';
    document.getElementById('crcd-modal-admin-title').textContent = '＋ Nouvel administrateur';
    document.getElementById('admin-f-nom').value = '';
    document.getElementById('admin-f-prenom').value = '';
    document.getElementById('admin-f-matricule').value = '';
    document.getElementById('admin-f-email').value = '';
    document.getElementById('admin-f-pwd').value = '';
    document.getElementById('admin-f-actif').checked = true;
    var lbl = document.getElementById('admin-f-pwd-label');
    if (lbl) lbl.innerHTML = 'Mot de passe * <small style="font-weight:400;color:#6b7280">(min. 6 caractères)</small>';
    modal.style.display = 'flex';

    // Auto-générer le matricule quand on tape le nom/prénom
    var iNom = document.getElementById('admin-f-nom');
    var iPrenom = document.getElementById('admin-f-prenom');
    var iMat = document.getElementById('admin-f-matricule');
    function autoMat() {
      var m = _genererMatricule(iNom.value, iPrenom.value, null);
      if (m && !iMat.value) iMat.value = m;
    }
    iNom.oninput = autoMat;
    iPrenom.oninput = autoMat;
  }

  // ═══════════════════════════════════════════════════════════════
  // Ouvrir modal en mode ÉDITION
  // ═══════════════════════════════════════════════════════════════
  function crcdAdminEditer(id) {
    var comptes = _getTousComptes();
    var compte = null;
    for (var i = 0; i < comptes.length; i++) {
      if (String(comptes[i].id) === String(id)) { compte = comptes[i]; break; }
    }
    if (!compte) {
      if (typeof toast === 'function') toast('Administrateur introuvable', 'er');
      return;
    }
    var modal = document.getElementById('crcd-modal-admin');
    if (!modal) return;
    modal.dataset.id = String(compte.id);
    document.getElementById('crcd-modal-admin-title').textContent = '✏ Modifier l\'administrateur';
    document.getElementById('admin-f-nom').value = compte.nom_famille || compte.nom || '';
    document.getElementById('admin-f-prenom').value = compte.prenom || '';
    document.getElementById('admin-f-matricule').value = compte.matricule || '';
    document.getElementById('admin-f-email').value = compte.email || '';
    document.getElementById('admin-f-pwd').value = '';
    document.getElementById('admin-f-actif').checked = compte.actif !== false;
    var lbl = document.getElementById('admin-f-pwd-label');
    if (lbl) lbl.innerHTML = 'Nouveau mot de passe <small style="font-weight:400;color:#6b7280">(laisser vide pour ne pas changer)</small>';
    modal.style.display = 'flex';
  }

  // ═══════════════════════════════════════════════════════════════
  // Fermer la modal
  // ═══════════════════════════════════════════════════════════════
  function crcdAdminFermerModal() {
    var modal = document.getElementById('crcd-modal-admin');
    if (modal) modal.style.display = 'none';
  }

  // ═══════════════════════════════════════════════════════════════
  // Enregistrer (création ou modification)
  // ═══════════════════════════════════════════════════════════════
  function crcdAdminEnregistrer() {
    var modal = document.getElementById('crcd-modal-admin');
    var id = modal ? modal.dataset.id : '';
    var isEdit = !!id;

    var nom = (document.getElementById('admin-f-nom') || {}).value || '';
    var prenom = (document.getElementById('admin-f-prenom') || {}).value || '';
    var matricule = ((document.getElementById('admin-f-matricule') || {}).value || '').toUpperCase().trim();
    var email = ((document.getElementById('admin-f-email') || {}).value || '').trim();
    var pwd = (document.getElementById('admin-f-pwd') || {}).value || '';
    var actif = (document.getElementById('admin-f-actif') || {}).checked;

    nom = nom.trim();
    prenom = prenom.trim();

    // Validations
    if (!nom) { if (typeof toast === 'function') toast('Le nom est obligatoire', 'er'); return; }
    if (!prenom) { if (typeof toast === 'function') toast('Le prénom est obligatoire', 'er'); return; }
    if (!matricule) { if (typeof toast === 'function') toast('Le matricule est obligatoire', 'er'); return; }
    if (!isEdit && (!pwd || pwd.length < 6)) {
      if (typeof toast === 'function') toast('Le mot de passe doit faire au moins 6 caractères', 'er');
      return;
    }
    if (isEdit && pwd && pwd.length < 6) {
      if (typeof toast === 'function') toast('Le nouveau mot de passe doit faire au moins 6 caractères', 'er');
      return;
    }

    var comptes = _getTousComptes();

    // Vérif unicité matricule
    var conflit = comptes.find(function(c) {
      return String(c.id) !== String(id) && (c.matricule || '').toUpperCase() === matricule;
    });
    if (conflit) {
      if (typeof toast === 'function') toast('Matricule déjà utilisé par : ' + (conflit.nom_famille || conflit.nom || conflit.matricule), 'er');
      return;
    }

    if (isEdit) {
      // Mise à jour
      for (var i = 0; i < comptes.length; i++) {
        if (String(comptes[i].id) === String(id)) {
          comptes[i].nom_famille = nom;
          comptes[i].nom = nom;
          comptes[i].prenom = prenom;
          comptes[i].matricule = matricule;
          comptes[i].email = email;
          comptes[i].actif = actif;
          if (pwd) comptes[i].code = pwd;
          break;
        }
      }
      _sauverTousComptes(comptes);
      if (typeof ajouterLog === 'function') ajouterLog('Administrateur modifié : ' + matricule);
      if (typeof toast === 'function') toast('✅ Administrateur modifié', 'ok');
    } else {
      // Création
      var newId = 'admin_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      comptes.push({
        id: newId,
        role: 'admin',
        nom_famille: nom,
        nom: nom,
        prenom: prenom,
        matricule: matricule,
        email: email,
        code: pwd,
        actif: actif,
        cree_le: Date.now()
      });
      _sauverTousComptes(comptes);
      if (typeof ajouterLog === 'function') ajouterLog('Nouvel administrateur créé : ' + matricule + ' (' + nom + ' ' + prenom + ')');
      if (typeof toast === 'function') toast('✅ Administrateur créé : ' + matricule, 'ok');
    }

    crcdAdminFermerModal();
    crcdRenderAdmins();
  }

  // ═══════════════════════════════════════════════════════════════
  // Supprimer un administrateur
  // ═══════════════════════════════════════════════════════════════
  function crcdAdminSupprimer(id) {
    var comptes = _getTousComptes();
    var compte = null;
    for (var i = 0; i < comptes.length; i++) {
      if (String(comptes[i].id) === String(id)) { compte = comptes[i]; break; }
    }
    if (!compte) return;

    // Empêcher de supprimer le dernier admin actif
    var autresAdminsActifs = comptes.filter(function(c){
      return c.role === 'admin' && String(c.id) !== String(id) && c.actif !== false;
    });
    if (autresAdminsActifs.length === 0) {
      if (typeof toast === 'function') toast('⚠ Impossible : c\'est le dernier administrateur actif', 'er');
      return;
    }

    if (!confirm('⚠️ Supprimer définitivement l\'administrateur ?\n\n' +
                 'Matricule : ' + compte.matricule + '\n' +
                 'Nom : ' + (compte.nom_famille || compte.nom) + ' ' + (compte.prenom || '') + '\n\n' +
                 'Cette action est IRRÉVERSIBLE.')) return;

    comptes = comptes.filter(function(c){ return String(c.id) !== String(id); });
    _sauverTousComptes(comptes);
    if (typeof ajouterLog === 'function') ajouterLog('Administrateur supprimé : ' + compte.matricule);
    if (typeof toast === 'function') toast('🗑 Administrateur supprimé', 'ok');
    crcdRenderAdmins();
  }

  // ═══════════════════════════════════════════════════════════════
  // Initialisation
  // ═══════════════════════════════════════════════════════════════
  function adminsCharger() {
    crcdRenderAdmins();
  }

  // Expose globalement
  window.crcdRenderAdmins = crcdRenderAdmins;
  window.crcdAdminOuvrirNouveau = crcdAdminOuvrirNouveau;
  window.crcdAdminEditer = crcdAdminEditer;
  window.crcdAdminFermerModal = crcdAdminFermerModal;
  window.crcdAdminEnregistrer = crcdAdminEnregistrer;
  window.crcdAdminSupprimer = crcdAdminSupprimer;
  window.adminsCharger = adminsCharger;

})();
