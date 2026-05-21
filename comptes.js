/* ══ GESTION COMPTES ══════════════════════════════════════════ */
const CLE_COMPTES = 'mcc_comptes';
const CLE_LOGS    = 'mcc_logs';
const CLE_BLOQUES = 'mcc_bloques';

// Charger les comptes depuis localStorage, avec fallback sur les codes legacy
/* ══ MODULES SUPERVISEUR ════════════════════════════════════ */
function majAffichageModules() {
  var role = document.getElementById('ac-role') ? document.getElementById('ac-role').value : '';
  var bloc = document.getElementById('ac-modules-field');
  if (bloc) bloc.style.display = role === 'superviseur' ? 'block' : 'none';
}

function appliquerModulesSup(compte) {
  var ALL = ['tab-agent','tab-sup','tab-hist','tab-gsm-sup','tab-flux','tab-reporting','tab-ecoute'];
  var actifs = (compte && compte.modules && compte.modules.length > 0) ? compte.modules : ALL;
  ALL.forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = actifs.includes(id) ? 'block' : 'none';
  });
}

function getComptes() {
  const stored = localStorage.getItem(CLE_COMPTES);
  if (stored) return JSON.parse(stored);
  // Migration depuis ancien système : créer comptes par défaut
  const comptes = [
    { id: 'c1', nom: 'Agent', role: 'agent', code: CODES.agent, actif: true },
    { id: 'c2', nom: 'Superviseur', role: 'superviseur', code: CODES.superviseur, actif: true }
  ];
  localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
  return comptes;
}

function sauverComptes(comptes) {
  localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes));
  // 🔥 Firebase
  fbSauverComptes(comptes).catch(e => console.warn('fbSauverComptes',e));
  // Sync CODES pour compatibilité login
  const sup = comptes.find(c => c.role === 'superviseur' && c.actif);
  if (sup) CODES.superviseur = sup.code;
}

function afficherComptes() {
  const comptes = getComptes();
  const el = document.getElementById('admin-comptes-liste');
  if (!comptes.length) { el.innerHTML = '<div style="color:var(--muted);font-size:12px;text-align:center;padding:12px">Aucun compte créé</div>'; return; }
  el.innerHTML = comptes.map(c => {
    const roleLabel = c.role === 'agent' ? '👤 Agent' : '👁 Superviseur';
    const roleBg    = c.role === 'agent' ? 'rgba(255,195,0,.12)' : 'rgba(255,195,0,.12)';
    const roleCol   = c.role === 'agent' ? '#FFC300' : '#FFC300';
    const statutBg  = c.actif ? '#dcfce7' : '#f3f4f6';
    const statutCol = c.actif ? '#16a34a' : '#6b7280';
    const statutTxt = c.actif ? '✅ Actif' : '⛔ Désactivé';
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;background:#fff;border:1px solid var(--bd);margin-bottom:7px">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:#1A1A1A">${c.nom}</div>
        <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap">
          <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:10px;background:${roleBg};color:${roleCol}">${roleLabel}</span>
          <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:10px;background:${statutBg};color:${statutCol}">${statutTxt}</span>
          ${c.contrat ? `<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:10px;background:#fff8e1;color:#b38600;border:1px solid #FFC300">${c.contrat}</span>` : ''}
          <span style="font-size:10px;color:var(--muted);padding:2px 6px">Code : ${'•'.repeat(c.code.length)}</span>
          ${(c.role==='superviseur'&&c.modules&&c.modules.length>0) ? c.modules.map(m => { const lb={'tab-agent':'File att.','tab-sup':'Sup.','tab-hist':'Historique','tab-gsm-sup':'Compilation','tab-flux':'Flux','tab-reporting':'Reporting','tab-ecoute':'Écoute'}; return '<span style="font-size:9px;font-weight:700;padding:2px 7px;border-radius:8px;background:#fff8e1;color:#FFC300;border:1px solid #FFC300">'+( lb[m]||m)+'</span>'; }).join('') : ''}
        </div>
      </div>
      <div style="display:flex;gap:5px;flex-shrink:0">
        <button onclick="editerCompte('${c.id}')" style="padding:5px 10px;border:1px solid var(--bd);border-radius:6px;background:#fff;font-size:11px;font-weight:700;cursor:pointer;color:#1A1A1A">✏ Modifier</button>
        <button onclick="toggleCompte('${c.id}')" style="padding:5px 10px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:${c.actif?'#fef9c3':'#dcfce7'};color:${c.actif?'#854d0e':'#166534'}">${c.actif?'⛔ Désactiver':'✅ Activer'}</button>
        <button onclick="ouvrirAdminConfirm('compte','${c.id}','${c.nom}')" style="padding:5px 10px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:#fee2e2;color:#dc2626">🗑</button>
      </div>
    </div>`;
  }).join('');
}

function sauverCompte() {
  const nom     = document.getElementById('ac-nom').value.trim();
  const role    = document.getElementById('ac-role').value;
  const contrat = document.getElementById('ac-contrat').value;
  const modIds  = ['mod-agent','mod-sup','mod-hist','mod-gsm-sup','mod-flux','mod-reporting','mod-ecoute'];
  const modules = role === 'superviseur' ? modIds.filter(id => document.getElementById(id) && document.getElementById(id).checked).map(id => document.getElementById(id).value) : null;
  const code    = document.getElementById('ac-code').value.trim();
  const code2   = document.getElementById('ac-code2').value.trim();
  const editId  = document.getElementById('ac-edit-id').value;
  const err     = document.getElementById('ac-error');
  err.style.display = 'none';

  if (!nom)     { err.textContent = 'Entrez un identifiant.'; err.style.display='block'; return; }
  if (!contrat) { err.textContent = 'Sélectionnez un type de contrat.'; err.style.display='block'; return; }
  if (!editId && !code) { err.textContent = "Entrez un code d'accès."; err.style.display='block'; return; }
  if (code && code !== code2) { err.textContent = 'Les codes ne correspondent pas.'; err.style.display='block'; return; }
  if (code && code.length < 3) { err.textContent = 'Code trop court (min 3 caractères).'; err.style.display='block'; return; }

  const comptes = getComptes();

  if (editId) {
    const i = comptes.findIndex(c => c.id === editId);
    if (i === -1) return;
    comptes[i].nom     = nom;
    comptes[i].role    = role;
    comptes[i].contrat = contrat;
    comptes[i].modules = modules;
    if (code) comptes[i].code = code;
    ajouterLog('Compte modifié : ' + nom + ' (' + role + ')');
    toast('Compte "' + nom + '" modifié ✓', 'ok');
  } else {
    const nouveau = { id: 'c' + Date.now(), nom, role, contrat, code, actif: true, modules: modules };
    comptes.push(nouveau);
    // Si admin : mettre à jour le code admin
    if (role === 'admin') {
      CODES.admin = code;
      localStorage.setItem('mcc_codes', JSON.stringify(CODES));
    }
    ajouterLog('Compte créé : ' + nom + ' (' + role + ')');
    toast('Compte "' + nom + '" créé ✓', 'ok');
  }

  sauverComptes(comptes);
  annulerFormCompte();
  afficherComptes();
  // Mettre à jour CODES pour le login agent (prend le 1er agent actif)
  syncCodesDepuisComptes();
}

function editerCompte(id) {
  const comptes = getComptes();
  const c = comptes.find(x => x.id === id);
  if (!c) return;
  document.getElementById('ac-nom').value      = c.nom;
  document.getElementById('ac-role').value     = c.role;
  document.getElementById('ac-contrat').value  = c.contrat || '';
  document.getElementById('ac-code').value     = '';
  document.getElementById('ac-code2').value    = '';
  document.getElementById('ac-edit-id').value  = c.id;
  document.getElementById('admin-form-titre').textContent = '✏ Modifier le compte : ' + c.nom;
  document.getElementById('ac-error').style.display = 'none';
  majAffichageModules();
  if (c.role === 'superviseur') {
    const modsActifs = (c.modules && c.modules.length > 0) ? c.modules : ['tab-agent','tab-sup','tab-hist','tab-gsm-sup','tab-flux','tab-reporting','tab-ecoute'];
    const cbMap = {'tab-agent':'mod-agent','tab-sup':'mod-sup','tab-hist':'mod-hist','tab-gsm-sup':'mod-gsm-sup','tab-flux':'mod-flux','tab-reporting':'mod-reporting','tab-ecoute':'mod-ecoute'};
    Object.entries(cbMap).forEach(([tab, cbId]) => { const cb = document.getElementById(cbId); if (cb) cb.checked = modsActifs.includes(tab); });
  }
  document.getElementById('admin-compte-form').scrollIntoView({behavior:'smooth'});
}

function annulerFormCompte() {
  document.getElementById('ac-nom').value      = '';
  document.getElementById('ac-role').value     = 'agent';
  document.getElementById('ac-contrat').value  = '';
  document.getElementById('ac-code').value     = '';
  document.getElementById('ac-code2').value    = '';
  document.getElementById('ac-edit-id').value  = '';
  document.getElementById('admin-form-titre').textContent = '➕ Créer un compte';
  document.getElementById('ac-error').style.display = 'none';
  ['mod-agent','mod-sup','mod-hist','mod-gsm-sup','mod-flux','mod-reporting'].forEach(function(id){ var cb=document.getElementById(id); if(cb) cb.checked=true; });
  majAffichageModules();
}

function toggleCompte(id) {
  const comptes = getComptes();
  const i = comptes.findIndex(c => c.id === id);
  if (i === -1) return;
  comptes[i].actif = !comptes[i].actif;
  const etat = comptes[i].actif ? 'activé' : 'désactivé';
  ajouterLog('Compte ' + etat + ' : ' + comptes[i].nom);
  toast('Compte "' + comptes[i].nom + '" ' + etat + ' ✓', comptes[i].actif ? 'ok' : 'er');
  sauverComptes(comptes);
  syncCodesDepuisComptes();
  afficherComptes();
}

function supprimerCompte(id) {
  const comptes = getComptes();
  const c = comptes.find(x => x.id === id);
  if (!c) return;
  const nouveaux = comptes.filter(x => x.id !== id);
  sauverComptes(nouveaux);
  syncCodesDepuisComptes();
  ajouterLog('Compte supprimé : ' + c.nom);
  toast('Compte "' + c.nom + '" supprimé', 'er');
  afficherComptes();
}

function syncCodesDepuisComptes() {
  // Le login vérifie CODES[role] — on sync depuis les comptes actifs
  const comptes = getComptes().filter(c => c.actif);
  // Pour agent : accepter n'importe quel code d'un compte agent actif
  // On stocke tous les codes agents actifs dans CODES._agents
  CODES._agents = comptes.filter(c => c.role === 'agent').map(c => ({ nom: c.nom, code: c.code }));
  const sup = comptes.find(c => c.role === 'superviseur');
  if (sup) CODES.superviseur = sup.code;
}

function sauverCodeAdmin() {
  const nv  = document.getElementById('admin-code-admin-new').value.trim();
  const nv2 = document.getElementById('admin-code-admin-new2').value.trim();
  if (!nv) { toast('Entrez un nouveau code', 'er'); return; }
  if (nv !== nv2) { toast('Les codes ne correspondent pas', 'er'); return; }
  if (nv.length < 3) { toast('Code trop court (min 3 caractères)', 'er'); return; }
  CODES.admin = nv;
  const stored = JSON.parse(localStorage.getItem('mcc_codes') || '{}');
  stored.admin = nv;
  localStorage.setItem('mcc_codes', JSON.stringify(stored));
  // 🔥 Firebase
  fbSauverConfig('codes', CODES).catch(e => console.warn('fbSauverConfig codes',e));
  document.getElementById('admin-code-admin-new').value  = '';
  document.getElementById('admin-code-admin-new2').value = '';
  ajouterLog('Code admin modifié');
  toast('Code admin mis à jour ✓', 'ok');
}

// ═══ Code de déverrouillage (appel vidéo impossible) ═══
function afficherCodeDeverrouillage() {
  var el = document.getElementById('admin-code-deverrouillage-actuel');
  if (!el) return;
  var visible = el.dataset.visible === '1';
  if (visible) {
    el.textContent = '••••';
    el.dataset.visible = '0';
  } else {
    el.textContent = CODES.deverrouillage || '4587';
    el.dataset.visible = '1';
    // Re-masquer automatiquement après 10 secondes pour la sécurité
    setTimeout(function(){
      if (el.dataset.visible === '1') {
        el.textContent = '••••';
        el.dataset.visible = '0';
      }
    }, 10000);
  }
}

function sauverCodeDeverrouillage() {
  var nv  = document.getElementById('admin-code-dev-new').value.trim();
  var nv2 = document.getElementById('admin-code-dev-new2').value.trim();
  if (!nv) { toast('Entrez un nouveau code', 'er'); return; }
  if (nv !== nv2) { toast('Les codes ne correspondent pas', 'er'); return; }
  if (nv.length < 3) { toast('Code trop court (min 3 caractères)', 'er'); return; }
  CODES.deverrouillage = nv;
  var stored = JSON.parse(localStorage.getItem('mcc_codes') || '{}');
  stored.deverrouillage = nv;
  localStorage.setItem('mcc_codes', JSON.stringify(stored));
  // 🔥 Firebase (synchroniser le code sur tous les postes)
  if (typeof fbSauverConfig === 'function') {
    fbSauverConfig('codes', CODES).catch(function(e){ console.warn('fbSauverConfig codes',e); });
  }
  document.getElementById('admin-code-dev-new').value  = '';
  document.getElementById('admin-code-dev-new2').value = '';
  // Réinitialiser l'affichage masqué
  var el = document.getElementById('admin-code-deverrouillage-actuel');
  if (el) { el.textContent = '••••'; el.dataset.visible = '0'; }
  ajouterLog('Code de déverrouillage modifié');
  toast('🔓 Code de déverrouillage mis à jour ✓', 'ok');
}

function majApercuCal(jour) {
  const moisNoms = ['Janv','Févr','Mars','Avr','Mai','Juin','Juil','Août','Sept','Oct','Nov','Déc'];
  const now = new Date();
  const m1 = moisNoms[now.getMonth()];
  const m2 = moisNoms[(now.getMonth()+1)%12];
  const fin = jour - 1 || 'dernier';
  const el = document.getElementById('admin-cal-apercu');
  if (el) el.textContent = jour + ' ' + m1 + ' → ' + fin + ' ' + m2;
}

function sauverRegleCal() {
  const val = parseInt(document.getElementById('admin-jour-debut').value);
  if (!val || val < 1 || val > 28) { toast('Entrez un jour entre 1 et 28', 'er'); return; }
  JOUR_DEBUT_MOIS = val;
  localStorage.setItem('mcc_jour_debut_mois', val);
  // 🔥 Firebase
  fbSauverConfig('jour_debut_mois', val).catch(e => console.warn('fbSauverConfig cal',e));
  ajouterLog('Règle calendrier modifiée : début le ' + val + ' du mois');
  toast('Règle calendrier sauvegardée ✓ — Début le ' + val + ' du mois', 'ok');
  majApercuCal(val);
}

function ajouterLog(msg) {
  const logs = JSON.parse(localStorage.getItem(CLE_LOGS) || '[]');
  const now = new Date();
  const log = { msg, time: now.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit', second:'2-digit'}), date: now.toLocaleDateString('fr-FR') };
  logs.unshift(log);
  if (logs.length > 200) logs.splice(200);
  localStorage.setItem(CLE_LOGS, JSON.stringify(logs));
  // 🔥 Firebase
  fbAjouterLog(msg).catch(e => console.warn('fbAjouterLog',e));
}

function chargerAdmin() {
  // Comptes
  afficherComptes();
  annulerFormCompte();

  // Règle calendrier
  const inp = document.getElementById('admin-jour-debut');
  inp.value = JOUR_DEBUT_MOIS;
  inp.oninput = function() { majApercuCal(parseInt(this.value)||15); };
  majApercuCal(JOUR_DEBUT_MOIS);

  // Stockage
  if (FB_MODE) {
    document.getElementById('admin-storage-info').innerHTML = '<span style="color:#16a34a;font-weight:700">🔥 Firebase Realtime Database — Stockage cloud illimité</span>';
  } else {
    let total = 0;
    for (let k in localStorage) { if (localStorage.hasOwnProperty(k)) total += (localStorage[k].length * 2); }
    const kb = Math.round(total / 1024);
    const pct = Math.round(kb / 5120 * 100);
    document.getElementById('admin-storage-info').innerHTML = `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden"><div style="width:${Math.min(pct,100)}%;height:100%;background:${pct>80?'#dc2626':pct>60?'#d97706':'#16a34a'};border-radius:4px"></div></div><span style="font-weight:700;color:${pct>80?'#dc2626':pct>60?'#d97706':'#16a34a'}">${kb} KB / 5120 KB (${pct}%) — Mode local</span></div>`;
  }

  // Logs
  const logsEl = document.getElementById('admin-logs');
  if (FB_MODE) {
    fbLireLogs().then(logs => {
      logsEl.innerHTML = logs.length
        ? logs.map(l => `<div class="log-item"><span class="log-time">${l.date} ${l.time}</span><span class="log-msg">${l.msg}</span></div>`).join('')
        : '<div style="color:var(--muted);font-size:12px;text-align:center;padding:12px">Aucun log</div>';
    });
  } else {
    const logs = JSON.parse(localStorage.getItem(CLE_LOGS) || '[]');
    logsEl.innerHTML = logs.length
      ? logs.map(l => `<div class="log-item"><span class="log-time">${l.date} ${l.time}</span><span class="log-msg">${l.msg}</span></div>`).join('')
      : '<div style="color:var(--muted);font-size:12px;text-align:center;padding:12px">Aucun log</div>';
  }
}

function bloquerAgentNom(nom) {
  const bloques = JSON.parse(localStorage.getItem(CLE_BLOQUES) || '[]');
  if (!bloques.includes(nom)) { bloques.push(nom); localStorage.setItem(CLE_BLOQUES, JSON.stringify(bloques)); fbSauverConfig('bloques', bloques).catch(()=>{}); }
  ajouterLog('Agent bloqué : ' + nom);
  toast(nom + ' bloqué', 'er');
  chargerAdmin();
}

function debloquerAgent(nom) {
  let bloques = JSON.parse(localStorage.getItem(CLE_BLOQUES) || '[]');
  bloques = bloques.filter(b => b !== nom);
  localStorage.setItem(CLE_BLOQUES, JSON.stringify(bloques));
  fbSauverConfig('bloques', bloques).catch(()=>{});
  ajouterLog('Agent débloqué : ' + nom);
  toast(nom + ' débloqué ✓', 'ok');
  chargerAdmin();
}

function debloquerTous() {
  localStorage.removeItem(CLE_BLOQUES);
  ajouterLog('Tous les agents débloqués par Admin');
  toast('Tous les agents débloqués ✓', 'ok');
  chargerAdmin();
}

// Listes GSM modifiables par admin
let listeAdminCourante = null;
let listeAdminNom = null;

function chargerListeAdmin() {
  const key = document.getElementById('admin-gsm-liste').value;
  if (!key) return;
  listeAdminNom = key;
  listeAdminCourante = [...GSM_LISTES[key]];
  afficherListeAdmin();
}

function afficherListeAdmin() {
  const container = document.getElementById('admin-liste-items');
  if (!listeAdminCourante) { container.innerHTML = ''; return; }
  var n = listeAdminCourante.length;
  // En-tête avec compteur
  var html = '<div style="padding:6px 8px;background:#f1f5f9;border-radius:6px;margin-bottom:8px;font-size:11px;color:#475569;font-weight:600;display:flex;justify-content:space-between;align-items:center">' +
    '<span>📋 ' + n + ' élément' + (n > 1 ? 's' : '') + ' dans cette liste</span>' +
    '<span style="font-size:10px;color:#94a3b8;font-weight:500">↑↓ pour réorganiser</span>' +
    '</div>';
  // Items avec boutons monter/descendre
  html += listeAdminCourante.map((item, i) => {
    var safeItem = String(item).replace(/'/g,"\\'").replace(/"/g, '&quot;');
    var estSeparateur = String(item).startsWith('──');
    var bgItem = estSeparateur ? '#fef3c7' : '#fff';
    var disabledUp = (i === 0) ? 'disabled style="opacity:.3;cursor:not-allowed"' : '';
    var disabledDown = (i === n - 1) ? 'disabled style="opacity:.3;cursor:not-allowed"' : '';
    return '<div style="display:flex;align-items:center;gap:4px;padding:5px 6px;border-bottom:1px solid var(--bd);background:' + bgItem + '">' +
      '<span style="font-size:10px;color:#94a3b8;width:24px;font-weight:600;text-align:center">' + (i + 1) + '</span>' +
      '<button onclick="deplacerItemListe(' + i + ', -1)" ' + disabledUp + ' title="Monter" ' +
        'style="padding:3px 6px;border:1px solid var(--bd);border-radius:4px;background:#fff;font-size:11px;cursor:pointer;color:#475569">↑</button>' +
      '<button onclick="deplacerItemListe(' + i + ', 1)" ' + disabledDown + ' title="Descendre" ' +
        'style="padding:3px 6px;border:1px solid var(--bd);border-radius:4px;background:#fff;font-size:11px;cursor:pointer;color:#475569">↓</button>' +
      '<input type="text" value="' + String(item).replace(/"/g,'&quot;') + '" onchange="listeAdminCourante[' + i + ']=this.value" ' +
        'style="flex:1;padding:4px 8px;border:1px solid var(--bd);border-radius:5px;font-size:12px;outline:none' +
        (estSeparateur ? ';font-weight:700;color:#92400e' : '') + '">' +
      '<button onclick="confirmerSupprimerItemListe(' + i + ', \'' + safeItem + '\')" title="Supprimer" ' +
        'style="padding:3px 8px;border:none;border-radius:5px;background:#fee2e2;color:#dc2626;font-size:11px;font-weight:700;cursor:pointer">✕</button>' +
    '</div>';
  }).join('');
  container.innerHTML = html;
}

// Déplacer un élément vers le haut (delta=-1) ou le bas (delta=+1)
function deplacerItemListe(index, delta) {
  if (!listeAdminCourante) return;
  var nouvelIndex = index + delta;
  if (nouvelIndex < 0 || nouvelIndex >= listeAdminCourante.length) return;
  var temp = listeAdminCourante[index];
  listeAdminCourante[index] = listeAdminCourante[nouvelIndex];
  listeAdminCourante[nouvelIndex] = temp;
  afficherListeAdmin();
}

// Restaurer les valeurs par défaut de la liste actuelle
function restaurerListeDefaut() {
  if (!listeAdminNom) { toast('Choisissez d\'abord une liste', 'er'); return; }
  if (!window.GSM_LISTES_DEFAUT || !window.GSM_LISTES_DEFAUT[listeAdminNom]) {
    toast('Valeurs par défaut indisponibles', 'er'); return;
  }
  var nomListe = document.getElementById('admin-gsm-liste');
  var labelListe = nomListe ? (nomListe.options[nomListe.selectedIndex]?.text || '') : '';
  var modal = document.getElementById('modal-admin-confirm');
  var btn   = document.getElementById('admin-confirm-btn');
  document.getElementById('admin-confirm-ico').textContent = '↺';
  document.getElementById('admin-confirm-titre').textContent = 'Restaurer les valeurs par défaut';
  document.getElementById('admin-confirm-sous-titre').textContent = 'Liste : ' + labelListe;
  document.getElementById('admin-confirm-msg').innerHTML =
    'Toutes les modifications de cette liste seront <strong>perdues</strong>.<br>' +
    'La liste sera remise à son contenu d\'origine.<br><br>' +
    '<span style="font-size:11px;color:#d97706">⚠ Pensez à cliquer sur <strong>Sauvegarder</strong> après la restauration pour appliquer.</span>';
  btn.textContent = '↺ Oui, restaurer';
  btn.style.background = '#0ea5e9';
  _adminConfirmAction = function() {
    listeAdminCourante = JSON.parse(JSON.stringify(window.GSM_LISTES_DEFAUT[listeAdminNom]));
    afficherListeAdmin();
    toast('Valeurs par défaut chargées (cliquez Sauvegarder pour appliquer)', 'ok');
  };
  modal.style.display = 'flex';
  btn.onclick = function() { fermerAdminConfirm(); if (_adminConfirmAction) { _adminConfirmAction(); _adminConfirmAction = null; } };
  setTimeout(function() { btn.focus(); }, 50);
}

function confirmerSupprimerItemListe(i, valeur) {
  const nomListe = document.getElementById('admin-gsm-liste');
  const labelListe = nomListe ? (nomListe.options[nomListe.selectedIndex]?.text || '') : '';
  const modal = document.getElementById('modal-admin-confirm');
  const btn   = document.getElementById('admin-confirm-btn');
  document.getElementById('admin-confirm-ico').textContent = '✕';
  document.getElementById('admin-confirm-titre').textContent = "Supprimer l'élément";
  document.getElementById('admin-confirm-sous-titre').textContent = 'Liste : ' + labelListe;
  document.getElementById('admin-confirm-msg').innerHTML =
    'Supprimer <strong>« ' + valeur + ' »</strong> de la liste ?<br><br>' +
    '<span style="font-size:11px;color:#d97706">⚠ Pensez à cliquer sur <strong>Sauvegarder</strong> après la suppression.</span>';
  btn.textContent = '✕ Oui, supprimer';
  btn.style.background = '#dc2626';
  _adminConfirmAction = () => supprimerItemListe(i);
  modal.style.display = 'flex';
  btn.onclick = () => { fermerAdminConfirm(); if (_adminConfirmAction) { _adminConfirmAction(); _adminConfirmAction = null; } };
  setTimeout(() => btn.focus(), 50);
}

function supprimerItemListe(i) {
  listeAdminCourante.splice(i, 1);
  afficherListeAdmin();
}

function ajouterElementListe() {
  const val = document.getElementById('admin-new-item').value.trim();
  if (!val || !listeAdminCourante) { toast('Choisissez d\'abord une liste et entrez un élément', 'er'); return; }
  if (!listeAdminCourante.includes(val)) {
    listeAdminCourante.push(val);
    afficherListeAdmin();
    document.getElementById('admin-new-item').value = '';
    toast('Élément ajouté ✓', 'ok');
  } else { toast('Cet élément existe déjà', 'er'); }
}

function sauverListe() {
  if (!listeAdminNom || !listeAdminCourante) { toast('Aucune liste sélectionnée', 'er'); return; }
  listeAdminCourante = listeAdminCourante.map(v => (v||'').trim()).filter(v => v.length > 0);
  if (listeAdminCourante.length === 0) { toast('La liste ne peut pas être vide', 'er'); return; }
  GSM_LISTES[listeAdminNom] = [...listeAdminCourante];
  const listes = JSON.parse(localStorage.getItem('mcc_gsm_listes') || '{}');
  listes[listeAdminNom] = listeAdminCourante;
  localStorage.setItem('mcc_gsm_listes', JSON.stringify(listes));
  fbSauverConfig('gsm_listes', listes).catch(e => console.warn('fbSauverConfig gsm_listes',e));
  ajouterLog('Liste GSM modifiée : ' + listeAdminNom + ' (' + listeAdminCourante.length + ' éléments)');
  toast('Liste "' + listeAdminNom + '" sauvegardée ✓ (' + listeAdminCourante.length + ' éléments)', 'ok');
  // Rafraîchir le formulaire CRCD ouvert si présent (pour que les nouvelles options apparaissent)
  try {
    if (typeof _gsmFormInitSelects === 'function') _gsmFormInitSelects();
    if (typeof window._cbxInitFormulaireGSM === 'function') window._cbxInitFormulaireGSM();
  } catch(e) { console.warn('[Admin listes] rafraîchissement formulaire échoué', e); }
  const ok = document.getElementById('admin-liste-ok');
  if (ok) { ok.style.display = 'block'; setTimeout(()=>ok.style.display='none', 3000); }
  afficherListeAdmin();
}

function adminViderDossiers() {
  localStorage.removeItem(CLE_DOSSIERS);
  dossiers = {}; rendreTout(); majStats();
  // 🔥 Firebase
  fbViderDossiers().catch(e => console.warn('fbViderDossiers',e));
  ajouterLog('Tous les dossiers supprimés par Admin');
  toast('Dossiers supprimés ✓', 'ok');
  chargerAdmin();
}

function adminViderGSM() {
  localStorage.removeItem(CLE_GSM);
  // 🔥 Firebase
  fbViderGSM().catch(e => console.warn('fbViderGSM',e));
  ajouterLog('Tableau GSM supprimé par Admin');
  toast('Tableau GSM supprimé ✓', 'ok');
  chargerAdmin();
}

function adminViderMessages() {
  localStorage.removeItem(CLE_MSG);
  localStorage.removeItem('mcc_msg_nouveau');
  // 🔥 Firebase
  fbViderMessages().catch(e => console.warn('fbViderMessages',e));
  ajouterLog('Messages supprimés par Admin');
  toast('Messages supprimés ✓', 'ok');
  chargerAdmin();
}

function styleHeaderSheet(ws, ncols) {
  // Mettre les en-têtes en gras via commentaire (SheetJS basic)
  if (!ws['!cols']) ws['!cols'] = [];
  for (let i = 0; i < ncols; i++) {
    ws['!cols'][i] = { wch: 20 };
  }
}

function exporterExcel(data, nomFichier, nomFeuille) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  styleHeaderSheet(ws, data[0].length);
  XLSX.utils.book_append_sheet(wb, ws, nomFeuille);
  XLSX.writeFile(wb, nomFichier + '_' + new Date().toISOString().split('T')[0] + '.xlsx');
}

function adminExportTout() {
  const doss = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const gsm  = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const logs = JSON.parse(localStorage.getItem(CLE_LOGS) || '[]');

  const wb = XLSX.utils.book_new();

  // Feuille 1 : Dossiers
  const d1 = [
    ['ID','Numéro MTN','Agent WA','Date','Heure Réception','Heure Clôture','Statut','Agent Saisie','CRM','Appel Vidéo','Note'],
    ...doss.map(d => [d.id,d.numero_mtn,d.wa_agent,d.date,d.heure_reception,d.heure_cloture||'',d.statut,d.agent_saisie||'',d.resultat_crm||'',d.appel_video?'Oui':'Non',d.note||''])
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(d1);
  styleHeaderSheet(ws1, d1[0].length);
  XLSX.utils.book_append_sheet(wb, ws1, 'Dossiers');

  // Feuille 2 : GROSS-ADD GSM
  const d2 = [
    ['Agent','Numéro','Date','Coach Mobile','Constat','Type Pièce','Verbatim','Action GSM','Statut Final','Traitement','Type ID','Raison Retard','Nb Captures'],
    ...gsm.map(d => [d.agent_ctrl,d.numero,d.date_creation,d.coach,d.constat,d.piece,d.verbatim,d.action,d.statut_final,d.traitement,d.type_id,d.raison,(d.captures||[]).length])
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(d2);
  styleHeaderSheet(ws2, d2[0].length);
  XLSX.utils.book_append_sheet(wb, ws2, 'GROSS-ADD GSM');

  // Feuille 3 : Logs activité
  const d3 = [
    ['Date','Heure','Action'],
    ...logs.map(l => [l.date, l.time, l.msg])
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(d3);
  styleHeaderSheet(ws3, 3);
  XLSX.utils.book_append_sheet(wb, ws3, 'Logs activité');

  XLSX.writeFile(wb, 'EXPORT_COMPLET_' + new Date().toISOString().split('T')[0] + '.xlsx');
  ajouterLog('Export complet Excel effectué par Admin');
  toast('Export Excel complet téléchargé ✓', 'ok');
}

// Charger les listes GSM personnalisées au démarrage
(function() {
  // Sauvegarder une copie figée des valeurs par défaut (pour bouton "Restaurer")
  window.GSM_LISTES_DEFAUT = JSON.parse(JSON.stringify(GSM_LISTES));
  const listes = JSON.parse(localStorage.getItem('mcc_gsm_listes') || '{}');
  Object.keys(listes).forEach(k => { if (GSM_LISTES[k]) GSM_LISTES[k] = listes[k]; });
})();

// Indiquer connexion locale active
document.getElementById('ws-dot').classList.remove('off');

