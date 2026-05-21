/* ══ MODAL CONFIRMATION ADMIN ════════════════════════════════ */
let _adminConfirmAction = null;

/* ══ TRANSFERT DOSSIER ═══════════════════════════════════════ */
var _agentsTransfertTous = [];

function ouvrirTransfert(dossierId) {
  const id = dossierId || actifId;
  if (!id) return;
  actifId = id;
  const d = dossiers[id]; if (!d) return;

  // Agents connectés en ligne (présence active)
  const now = Date.now();
  const presence = JSON.parse(localStorage.getItem(CLE_PRESENCE) || '{}');
  const connectes = Object.values(presence)
    .filter(a => (now - a.ts) < PRESENCE_TTL && a.statut === 'online')
    .map(a => a.nom);

  // Fallback : tous les agents actifs si aucun connecté
  const comptes = typeof getComptes === 'function' ? getComptes() : [];
  const tousAgents = comptes.filter(c => c.role === 'agent' && c.actif).map(c => c.nom);
  _agentsTransfertTous = connectes.length > 0 ? connectes : tousAgents;

  document.getElementById('transfert-search').value = '';
  document.getElementById('transfert-agent-select').value = '';
  filtrerAgentsTransfert('');

  const nums = (d.numeros_all || [d.numero_mtn]).join(' / ');
  document.getElementById('transfert-sous-titre').textContent = 'Dossier : ' + nums;
  document.getElementById('transfert-motif').value = '';
  document.getElementById('modal-transfert').style.display = 'flex';
}

function filtrerAgentsTransfert(q) {
  const liste = _agentsTransfertTous.filter(n => n.toLowerCase().includes((q||'').toLowerCase()));
  const el = document.getElementById('transfert-agents-list');
  const selected = document.getElementById('transfert-agent-select').value;
  if (!liste.length) {
    el.innerHTML = '<div style="padding:12px;text-align:center;font-size:12px;color:var(--muted)">Aucun agent en ligne</div>';
    return;
  }
  el.innerHTML = liste.map(nom => {
    const isSel = nom === selected;
    return `<div onclick="selectionnerAgentTransfert('${nom}')"
      style="padding:9px 14px;cursor:pointer;font-size:13px;font-weight:${isSel?'700':'500'};
      color:${isSel?'#1A1A1A':'#374151'};background:${isSel?'#FFC300':'transparent'};
      border-bottom:1px solid var(--bd);display:flex;align-items:center;gap:8px">
      <span style="width:8px;height:8px;border-radius:50%;background:#16a34a;flex-shrink:0;box-shadow:0 0 0 2px rgba(22,163,74,.2)"></span>
      ${nom}
      ${isSel ? '<span style="margin-left:auto;font-size:12px">✓</span>' : ''}
    </div>`;
  }).join('');
}

function selectionnerAgentTransfert(nom) {
  document.getElementById('transfert-agent-select').value = nom;
  filtrerAgentsTransfert(document.getElementById('transfert-search').value);
}

function fermerTransfert() {
  document.getElementById('modal-transfert').style.display = 'none';
}

function confirmerTransfert() {
  const agent = document.getElementById('transfert-agent-select').value.trim();
  const motif = document.getElementById('transfert-motif').value.trim();
  if (!agent) { toast('Choisissez un agent destinataire', 'er'); return; }
  const d = dossiers[actifId]; if (!d) return;
  const anciensAgent = d.agent_saisie || '';
  // Mettre directement EN COURS chez l'agent destinataire
  sauverLocal(actifId, {
    statut: 'en_cours',
    agent_saisie: agent,
    heure_prise: new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }),
    motif_transfert: motif || '',
    transfere_par: anciensAgent || 'Superviseur',
    note: (d.note ? d.note + ' | ' : '') + 'Transfert vers ' + agent + (motif ? ' : ' + motif : '') + ' (' + new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }) + ')'
  });
  fermerTransfert();
  ajouterLog('Dossier ' + actifId + ' transféré de ' + (anciensAgent || '—') + ' vers ' + agent + (motif ? ' — ' + motif : ''));
  toast('Dossier transféré à ' + agent + ' ✓', 'ok');
  chargerDossiers();
  // Rafraîchir la liste de transfert superviseur
  setTimeout(chargerListeTransfert, 300);
}

function ouvrirAdminConfirm(type, id, nom) {
  const modal = document.getElementById('modal-admin-confirm');
  const btn   = document.getElementById('admin-confirm-btn');
  const titre = document.getElementById('admin-confirm-titre');
  const sous  = document.getElementById('admin-confirm-sous-titre');
  const msg   = document.getElementById('admin-confirm-msg');
  const ico   = document.getElementById('admin-confirm-ico');

  if (type === 'dossiers') {
    ico.textContent = '🗑';
    titre.textContent = 'Vider tous les dossiers';
    sous.textContent = 'Action irréversible — toutes les données seront perdues';
    msg.innerHTML = 'Vous êtes sur le point de <strong>supprimer définitivement tous les dossiers MTN</strong> (en attente, en cours, traités).<br><br>Cette action ne peut pas être annulée.';
    btn.textContent = '🗑 Oui, tout supprimer';
    btn.style.background = '#dc2626';
    _adminConfirmAction = () => adminViderDossiers();
  } else if (type === 'gsm') {
    ico.textContent = '📊';
    titre.textContent = 'Vider le tableau GSM';
    sous.textContent = 'Action irréversible — toutes les lignes GROSS-ADD seront perdues';
    msg.innerHTML = 'Vous êtes sur le point de <strong>supprimer définitivement toutes les lignes du tableau GROSS-ADD GSM</strong>.<br><br>Cette action ne peut pas être annulée.';
    btn.textContent = '🗑 Oui, vider le GSM';
    btn.style.background = '#dc2626';
    _adminConfirmAction = () => adminViderGSM();
  } else if (type === 'messages') {
    ico.textContent = '✉️';
    titre.textContent = 'Vider les messages';
    sous.textContent = 'Tous les messages envoyés aux agents seront supprimés';
    msg.innerHTML = 'Vous êtes sur le point de <strong>supprimer tous les messages</strong> envoyés par les superviseurs aux agents.';
    btn.textContent = '🗑 Oui, vider';
    btn.style.background = '#d97706';
    _adminConfirmAction = () => adminViderMessages();
  } else if (type === 'vider_traites') {
    ico.textContent = '🗑';
    titre.textContent = 'Vider les dossiers traités';
    sous.textContent = 'Les dossiers en attente et en cours seront conservés';
    msg.innerHTML = 'Vous êtes sur le point de <strong>supprimer tous les dossiers traités</strong> (acceptés et rejetés) pour libérer de l\'espace.<br><br>Les dossiers en attente et en cours ne seront pas affectés.';
    btn.textContent = '🗑 Oui, vider';
    btn.style.background = '#d97706';
    _adminConfirmAction = () => viderDossiers();
  } else if (type === 'compte') {
    ico.textContent = '👤';
    titre.textContent = 'Supprimer le compte';
    sous.textContent = 'Le compte sera définitivement supprimé';
    msg.innerHTML = 'Vous êtes sur le point de <strong>supprimer le compte « ' + (nom||id) + ' »</strong>.<br><br>Cet utilisateur ne pourra plus se connecter.';
    btn.textContent = '🗑 Oui, supprimer';
    btn.style.background = '#dc2626';
    _adminConfirmAction = () => supprimerCompte(id);
  }

  modal.style.display = 'flex';
  btn.onclick = () => {
    fermerAdminConfirm();
    if (_adminConfirmAction) { _adminConfirmAction(); _adminConfirmAction = null; }
  };
  setTimeout(() => btn.focus(), 50);
}

function fermerAdminConfirm() {
  document.getElementById('modal-admin-confirm').style.display = 'none';
  _adminConfirmAction = null;
}

// Fermer avec Échap
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    const m = document.getElementById('modal-admin-confirm');
    if (m && m.style.display === 'flex') fermerAdminConfirm();
  }
});

