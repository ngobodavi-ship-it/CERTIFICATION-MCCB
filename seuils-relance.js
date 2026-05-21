/* ══ SEUIL ALERTE DOSSIERS ════════════════════════════════════ */

function getSeuilAlerte() {
  // Retourne le seuil en secondes
  try {
    const s = JSON.parse(localStorage.getItem('mcc_seuil_alerte') || '{"valeur":5,"unite":"minutes"}');
    return s.unite === 'heures' ? s.valeur * 3600 : s.valeur * 60;
  } catch(e) { return 300; } // fallback 5 min
}

function getSeuilAlerteLabel() {
  try {
    const s = JSON.parse(localStorage.getItem('mcc_seuil_alerte') || '{"valeur":5,"unite":"minutes"}');
    return s.valeur + ' ' + s.unite;
  } catch(e) { return '5 minutes'; }
}

function majApercuSeuil() {
  const v = document.getElementById('admin-seuil-val')?.value;
  const u = document.getElementById('admin-seuil-unite')?.value;
  const el = document.getElementById('admin-seuil-apercu-txt');
  if (!el) return;
  if (!v || isNaN(v) || +v < 1) { el.textContent = '—'; return; }
  el.textContent = 'Alerte après ' + v + ' ' + u;
}

function sauverSeuilAlerte() {
  const v = document.getElementById('admin-seuil-val')?.value;
  const u = document.getElementById('admin-seuil-unite')?.value;
  const ok = document.getElementById('admin-seuil-ok');
  if (!v || isNaN(v) || +v < 1) { toast('Entrez une valeur valide (min 1)', 'er'); return; }
  localStorage.setItem('mcc_seuil_alerte', JSON.stringify({ valeur: +v, unite: u }));
  // 🔥 Firebase
  fbSauverConfig('seuil_alerte', { valeur: +v, unite: u }).catch(e => console.warn('fbSauverConfig seuil',e));
  // Mettre à jour le banner alerte agent
  const bannerTxt = document.getElementById('alerte-txt');
  if (bannerTxt) {
    const banner = document.getElementById('alerte-banner');
    if (banner) banner.querySelector('span')?.nextSibling
  }
  // Mise à jour texte banner
  const bannerEl = document.getElementById('alerte-banner');
  if (bannerEl) {
    bannerEl.innerHTML = '⚠ <span id="alerte-txt">0</span> dossier(s) en attente depuis plus de ' + v + ' ' + u + ' ! Cliquez pour traiter.';
  }
  ajouterLog('Seuil alerte dossiers modifié : ' + v + ' ' + u);
  toast('Seuil fixé à ' + v + ' ' + u + ' ✓', 'ok');
  if (ok) { ok.style.display = 'block'; setTimeout(() => ok.style.display='none', 3000); }
  verifierAlertes();
  majSupRetard();
}

function chargerSeuilDansAdmin() {
  try {
    const s = JSON.parse(localStorage.getItem('mcc_seuil_alerte') || '{"valeur":5,"unite":"minutes"}');
    const v = document.getElementById('admin-seuil-val');
    const u = document.getElementById('admin-seuil-unite');
    if (v) v.value = s.valeur;
    if (u) u.value = s.unite;
    majApercuSeuil();
  } catch(e) {}
}

function majSupRetard() {
  const bloc = document.getElementById('sup-retard-bloc');
  const tbody = document.getElementById('sup-retard-tbody');
  const count = document.getElementById('sup-retard-count');
  const sous  = document.getElementById('sup-retard-sous-titre');
  if (!bloc || !tbody) return;

  const seuilSec = getSeuilAlerte();
  const label    = getSeuilAlerteLabel();
  const now      = Math.floor(Date.now() / 1000);
  const liste    = JSON.parse(localStorage.getItem('mcc_dossiers') || '[]');

  const retards  = liste.filter(d => d.statut === 'en_attente' && (now - d.created_at) > seuilSec)
                        .sort((a,b) => a.created_at - b.created_at);

  if (sous) sous.textContent = 'Seuil fixé par l\'Admin : ' + label;

  if (!retards.length) {
    bloc.style.display = 'none';
    return;
  }

  bloc.style.display = 'block';
  if (count) count.textContent = retards.length;

  const today = _dateLocale();
  tbody.innerHTML = retards.map(d => {
    const ecouleSec = now - d.created_at;
    const ecouleMin = Math.floor(ecouleSec / 60);
    const depasseSec = ecouleSec - seuilSec;
    const depasseMin = Math.floor(depasseSec / 60);
    const ecouleStr = ecouleMin >= 60
      ? Math.floor(ecouleMin/60) + 'h' + (ecouleMin%60 > 0 ? (ecouleMin%60)+'min' : '')
      : ecouleMin + ' min';
    const depasseStr = depasseMin >= 60
      ? '+' + Math.floor(depasseMin/60) + 'h' + (depasseMin%60 > 0 ? (depasseMin%60)+'min' : '')
      : '+' + depasseMin + ' min';
    const gravite = depasseSec > seuilSec ? '#dc2626' : '#dc2626';
    // Calcul du jour relatif
    const d2x=new Date(d.created_at*1000); const dateD=d2x.getFullYear()+'-'+String(d2x.getMonth()+1).padStart(2,'0')+'-'+String(d2x.getDate()).padStart(2,'0');
    const jourDiff = Math.floor((new Date(today) - new Date(dateD)) / 86400000);
    const dateBadge = jourDiff === 0 ? ''
      : jourDiff === 1 ? '<span style="background:#fef9c3;color:#854d0e;font-size:10px;font-weight:800;padding:1px 6px;border-radius:8px;margin-left:4px">J-1</span>'
      : `<span style="background:#fee2e2;color:#991b1b;font-size:10px;font-weight:800;padding:1px 6px;border-radius:8px;margin-left:4px">J-${jourDiff}</span>`;
    const rowBg = jourDiff > 0 ? 'background:#fff8e1' : '';
    return `<tr style="border-bottom:1px solid #fef2f2;${rowBg}">
      <td style="padding:7px 12px;font-weight:700;color:#1A1A1A">${(d.numeros_all||[d.numero_mtn]).join(' / ')}</td>
      <td style="padding:7px 12px;color:#374151">${d.agent_wa || '—'}</td>
      <td style="padding:7px 12px;color:#374151;white-space:nowrap">${dateD}${dateBadge}</td>
      <td style="padding:7px 12px;color:#374151">${d.heure_reception || '—'}</td>
      <td style="padding:7px 12px;font-weight:700;color:#dc2626">${ecouleStr}</td>
      <td style="padding:7px 12px"><span style="background:#fee2e2;color:${gravite};font-weight:800;padding:2px 8px;border-radius:10px;font-size:11px">${depasseStr}</span></td>
    </tr>`;
  }).join('');
}


/* ══ MESSAGE DE RELANCE DOSSIER ══════════════════════════════ */
let _relanceDossierId = null;
let _relanceType = 'normal';

function ouvrirRelance(id) {
  const liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const d = liste.find(x => x.id === id);
  if (!d) return;
  _relanceDossierId = id;
  _relanceType = 'normal';

  const numeros = (d.numeros_all || [d.numero_mtn]).join(' / ');
  const agent   = d.wa_agent || '—';
  const heure   = d.heure_reception || '—';

  document.getElementById('relance-sous-titre').textContent = 'Numéro : ' + numeros;
  document.getElementById('relance-contexte').innerHTML =
    '<strong>Dossier en attente de retour</strong><br>' +
    '📱 ' + numeros + ' &nbsp;|&nbsp; 👤 Agent : ' + agent + ' &nbsp;|&nbsp; 🕐 ' + heure;

  // Message pré-rempli
  const textarea = document.getElementById('relance-textarea');
  textarea.value = 'Bonjour, je suis toujours en attente de votre retour.';

  setRelanceType('normal');
  document.getElementById('modal-relance').style.display = 'flex';
  setTimeout(() => textarea.focus(), 80);
}

function fermerRelance() {
  document.getElementById('modal-relance').style.display = 'none';
  _relanceDossierId = null;
}

function setRelanceType(type) {
  _relanceType = type;
  const btnN = document.getElementById('relance-btn-normal');
  const btnU = document.getElementById('relance-btn-urgent');
  const btnS = document.getElementById('relance-btn-send');
  if (type === 'normal') {
    btnN.style.cssText = 'flex:1;padding:7px;border:1.5px solid var(--o);border-radius:7px;background:#fff8e1;color:var(--o);font-size:11px;font-weight:700;cursor:pointer';
    btnU.style.cssText = 'flex:1;padding:7px;border:1.5px solid var(--bd);border-radius:7px;background:#fff;color:#6b7280;font-size:11px;font-weight:700;cursor:pointer';
    btnS.style.background = 'var(--o)';
  } else {
    btnU.style.cssText = 'flex:1;padding:7px;border:1.5px solid #dc2626;border-radius:7px;background:#fee2e2;color:#dc2626;font-size:11px;font-weight:700;cursor:pointer';
    btnN.style.cssText = 'flex:1;padding:7px;border:1.5px solid var(--bd);border-radius:7px;background:#fff;color:#6b7280;font-size:11px;font-weight:700;cursor:pointer';
    btnS.style.background = '#dc2626';
  }
}

function envoyerRelance() {
  const texte = document.getElementById('relance-textarea').value.trim();
  if (!texte) { toast('Écrivez un message de relance', 'er'); return; }
  if (!_relanceDossierId) return;

  // Récupérer infos dossier
  const liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const d = liste.find(x => x.id === _relanceDossierId);
  const numeros = d ? (d.numeros_all || [d.numero_mtn]).join(' / ') : _relanceDossierId;

  // ★ Stocker le message sur le dossier lui-même pour affichage côté agent
  const heureMaintenant = new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
  if (typeof sauverLocal === 'function') {
    sauverLocal(_relanceDossierId, {
      note_relance: texte,
      heure_relance: heureMaintenant,
      type_relance: _relanceType
    });
  }

  // Sauvegarder dans CLE_MSG avec tag dossier
  const msgs = JSON.parse(localStorage.getItem(CLE_MSG) || '[]');
  const msg = {
    id: Date.now(),
    texte,
    type: _relanceType,
    heure: heureMaintenant,
    date: new Date().toLocaleDateString('fr-FR'),
    dossier_id: _relanceDossierId,
    dossier_num: numeros,
    relance: true
  };
  msgs.unshift(msg);
  if (msgs.length > 50) msgs.splice(50);
  localStorage.setItem(CLE_MSG, JSON.stringify(msgs));
  localStorage.setItem('mcc_msg_nouveau', JSON.stringify(msg));
  // 🔥 Firebase
  fbSauverMessage(msg).catch(e => console.warn('fbSauverMessage',e));

  fermerRelance();
  toast('Relance envoyée pour le N° ' + numeros + ' ✓', 'ok');
  if (_relanceType === 'urgent') {
    bip(880,.15); setTimeout(()=>bip(880,.15),200); setTimeout(()=>bip(1100,.3),400);
  } else {
    bip(660, .2);
  }
  // Rafraîchir le dashboard Acquisition pour afficher le message
  if (typeof chargerDashboard === 'function' &&
      document.getElementById('vue-dashboard') &&
      document.getElementById('vue-dashboard').style.display !== 'none') {
    chargerDashboard();
  }
  // Rafraîchir historique superviseur si ouvert
  if (typeof chargerSuperviseur === 'function' &&
      document.getElementById('vue-sup') &&
      document.getElementById('vue-sup').style.display !== 'none') {
    chargerSuperviseur();
  }
}

