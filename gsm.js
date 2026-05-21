/* ══ GSM ══════════════════════════════════════════════════════ */

const GSM_LISTES = {
  constat: ['Identité complète','Absence de photo live','Conflit d\'identité','Erreur  information personnelle','Renseignement incomplet','ID mal scanné','ID Flou','ID Surchargé','Photo live différente de celle du ID','ID non conforme','ID Abimé','ID Truqué','ID Expiré','ID Mineur','Fraude','ID tiré des téléphones','Seuil d\'identification atteint','Seuil de parrainage atteint','Absence de signature sur webcare','Seuil Journalier d\'identification atteint','Temps de traitement écoulé','Cas Education'],
  action: ['Accepté','Edité et Accepté','Numéro déjà accepté','A rejeter','Numéro déjà accepté/A rejeter'],
  statut: ['Accepté','Inchangé'],
  verbatim: ['RAS','Identité complète',
    '── MAL RENSEIGNE ──','Nom de l\'abonné mal renseigné','Prénom de l\'abonné mal renseigné','Lieu de naissance mal renseigné','Type ID mal renseigné','Type de Nationalité mal renseigné','Nom/Prénom avec accent caractère invalide','Nom/prénom du parrain mal renseigné','Nom de l\'autorité mal renseigné','Date de naissance mal renseignée','Date de naissance du parrain mal renseignée','Numéro ID mal renseigné','Date d\'émission/d\'expiration mal renseignée','Champs mal renseignés',
    '── CONFLIT ──','Conflit d\'identité','Conflit de parrainage','Conflit recto/verso','Conflit entre webcare et la pièce',
    '── TRUQUE ──','Nom/Prénom de l\'abonné incohérent au recto/verso','Lieu de naissance incohérent','Date de déclaration incoherente','Photo acte de naissance incoherente','Date emission/expiration incoherente','Date emission/année scolaire incoherente','Date de naissance incohérente au recto/verso','Numéro ID incohérent au recto/verso','Recto incohérent','Verso incohérent',
    '── SURCHARGE ──','Nom/Prénom surchargé au recto/verso','Lieu de naissance surchargé au recto/verso','Date d\'emission expiration/année academique/Scolaire surchargée','Recto/Verso surchargé','Déclaration tardive surchargée','Photo ID surchargée','Date de naissance surchargée au recto/verso','Numéro ID surchargé au recto/verso','Date d\'émission/d\'expiration surchargée',
    '── ABSENCE ──','Absence Photo live',
    '── RENSEIGNEMENT INCOMPLET ──','Pas ID sur webcare','Date d\'emission non rensegnée','Date de naissance manquante','Informations du parrain non renseignées sur webcare','Photo manquante sur l\'acte de naissance','Pas de contrat d\'abonnement','Lieu de naissance manquant','Numéro ID manquant','Informations de l\'abonné manquantes','Pas de recto sur webcare','Pas de verso sur webcare',
    '── FLOU ──','ID flou','Recto flou','Verso flou','Nom/Prenom flou au recto/verso','Date de naissance floue au recto/verso','Numéro ID flou au recto/verso','Date d\'émission/d\'expiration floue au recto/verso','Lieu de naissance flou','Photo ID flou',
    '── MINEUR/EXPIRE ──','ID mineur','ID expiré',
    '── MAL SCANNE ──','ID mal scanné','Déclaration tardive mal scannée','Recto mal scanné','Verso mal scanné',
    '── ABIME ──','Nom/Prénom de l\'abonné illisible au recto/verso','Lieu de naissance illisible','Date de naissance illisible au recto/verso','Numéro ID illisible au recto/verso','Date d\'émission/d\'expiration illisible au recto/verso','ID illisible','Recto illisible','Verso illisible',
    '── FRAUDE ──','Photo Selfie','Photo live tirée des téléphones','Photo ID posé','Plusieurs Photos avec la meme Identité','Même numéro ID sur plusieurs ID différents','Abonné utilisant plusieurs identités différentes','Année de naissance de l\'abonnée ne correspond pas à la photo sur l\'ID','Photo live mal prise/Mal scannée','Nom de l\'abonné identique à celui du parrain','Date de naissance de l\'abonné fictive','Nom/Prénom de l\'abonné fictif','Absence de pièce physique','Abonné ne maitrisant pas ses informations','AA Abonné','AA Parrain','Parrain ne connait pas l\'abonné','Abonné ne connait pas le parrain','Acte de naissance Brazzaville','Acte de naissance Hinterland','Acte de naissance Pointe-noire','ID tiré de téléphone','Absence de signature sur webcare',
    '── SEUIL ──','Seuil d\'identification atteint','Seuil de parrainage atteint','Seuil Journalier d\'identification atteint',
    '── TEMPS DE TRAITEMENT ECOULE ──','Appel non décroché','Souci de Connexion Internet','Envoi Non Progressif','Numéro Bloqué','Dysfonctionnement Interne','Téléphone Déchargé','Oubli D\'envoi','Numéro Mal Saisi','Problème D\'electricité',
    '── CAS EDUCATION ──','Absence de l\'abonné','Absence du parrainé'],
  typeId: ['Avec Parrainage','Sans Parrainage'],
  traitement: ['Home Box','Opération Banque Mondiale','Echoué'],
  raison: ['Souci de Connexion Internet','Téléphone Déchargé','Oubli D\'envoi','Problème D\'electricité','Envoi Non Progressif','Numéro Bloqué','Numéro Mal Saisi','Dysfonctionnement Interne','Absence abonné Pendant l\'Appel video','Whatsapp deconnecté','Souci de micro','Flux de numeros sur la ligne','Plantage machine','Elements déjà envoyés sur l\'une des lignes Sans Réponse','Souci de camera','Plantage whatsapp'],
  piece: ['ATTESTATION D\'IMMATRICULATION','ACTE DE NAISSANCE','COPIE D\'ACTE DE NAISSANCE','CARTE SCOLAIRE','CARTE D\'ETUDIANT','CARTE D\'ELECTEUR','CARTE DE REFUGIE','CARTE CONSULAIRE','CARTE DE COMMERCANT','CARTE PROFESSIONNELLE','CARTE DE RESIDENT','EXTRAIT DU REGISTRE DE COMMERCE','CNI','NIU P.PHYSIQUE','NIU P.MORALE','PASSEPORT CONGOLAIS','PASSEPORT ETRANGER','PERMIS DE CONDUIRE','TITRE DE VOYAGE POUR REFUGIE','ATTESTATION SUR L\'HONNEUR'],
  coach: ['Coach NGOMA','Coach TATI','Coach NKOUA','Coach BIYOUDI','Coach MAMPOUYA']
};

function sel(liste, val='') {
  return `<select onchange="majGSM(this)"><option value="">--</option>${liste.map(v=>`<option${v===val?' selected':''}>${v}</option>`).join('')}</select>`;
}

function ligneGSMHtml(d, idx, total) {
  const action = d.action || '';
  let rowCls = '';
  if (action === 'Accepté' || action === 'Edité et Accepté') rowCls = 'gsm-acc';
  else if (action === 'A rejeter' || action === 'Numéro déjà accepté/A rejeter') rowCls = 'gsm-rej';

  let actionBadge = '';
  if (action === 'Accepté' || action === 'Edité et Accepté') actionBadge = `<span class="chip-acc">${action}</span>`;
  else if (action === 'A rejeter' || action === 'Numéro déjà accepté/A rejeter') actionBadge = `<span class="chip-rej">${action}</span>`;
  else if (action === 'Numéro déjà accepté') actionBadge = `<span class="chip-ina">${action}</span>`;
  else actionBadge = `<span style="color:var(--muted);font-size:11px">—</span>`;

  const caps = d.captures || [];
  const capHtml = caps.length
    ? caps.map((c, ci) => `
      <div style="position:relative;display:inline-block;margin-right:2px">
        <img src="${c}" style="width:28px;height:28px;object-fit:cover;border-radius:3px;border:1px solid var(--bd);cursor:pointer" 
          title="Cliquer pour agrandir"
          onclick="ouvrirLightbox('${d.id}',${ci})">
        ${estVerrouille ? '' : `
        <button onclick="event.stopPropagation();document.getElementById('cap-replace-${d.id}-${ci}').click()"
          style="position:absolute;top:-6px;right:-6px;background:#FFC300;border:1px solid #1A1A1A;color:#1A1A1A;width:14px;height:14px;border-radius:50%;cursor:pointer;font-size:9px;font-weight:700;padding:0;line-height:1;display:flex;align-items:center;justify-content:center"
          title="Remplacer cette capture">✎</button>
        <input type="file" id="cap-replace-${d.id}-${ci}" accept="image/*" style="display:none" onchange="remplacerCaptureInline(this,'${d.id}',${ci})">
        `}
      </div>`).join('')
    : '<span style="color:var(--muted);font-size:10px">—</span>';

  const numDecroissant = total - idx; // numéro décroissant

  // ── Verrouillage automatique des dates antérieures ──────────
  const today = _dateLocale();
  // Une ligne est verrouillée si : date antérieure OU champ verrouille=true
  // L'admin peut forcer le déverrouillage (verrouille=false explicitement)
  const estDatePassee = d.date_creation && d.date_creation < today;
  const estVerrouille = d.verrouille === true || (estDatePassee && d.verrouille !== false);
  // Seul l'admin peut déverrouiller
  const peutDeverrouiller = (roleActif === 'admin' || roleActif === 'superviseur');

  // ── Champ texte — désactivé si verrouillé ────────────────────
  const inp = (field, val, ph='') => {
    if (estVerrouille) {
      return `<span style="font-size:10px;color:var(--muted);padding:1px 3px">${val||'—'}</span>`;
    }
    return `<input type="text" value="${(val||'').replace(/"/g,'&quot;')}" placeholder="${ph}"
      data-id="${d.id}" data-field="${field}" data-ancien="${(val||'').replace(/"/g,'&quot;')}"
      oninput="clearTimeout(this._t);this._t=setTimeout(()=>{if(this.value!==this.dataset.ancien)demanderConfirmGSM(this);},600)"
      onkeydown="if(event.key==='Enter'||event.key==='Tab'){event.preventDefault();clearTimeout(this._t);if(this.value!==this.dataset.ancien){demanderConfirmGSM(this);}else{passerChampSuivant(this,this.dataset.id);}}"
      onblur="clearTimeout(this._t);if(this.value!==this.dataset.ancien)demanderConfirmGSM(this);"
      style="border:none;background:transparent;font-size:10px;width:100%;min-width:60px;outline:none;padding:1px 3px;border-radius:3px"
      onfocus="this.style.background='#fff8e1';this.style.border='1px solid var(--o)'"
      >`;
  };

  // ── SELECT — désactivé si verrouillé ─────────────────────────
  const selInline = (field, liste, val) => {
    if (estVerrouille) {
      return `<span style="font-size:10px;color:var(--muted);padding:1px 3px">${val||'—'}</span>`;
    }
    const uid = 'gsm_dl_' + d.id.replace(/[^a-z0-9]/gi,'') + '_' + field;
    const isGreen = v => ['Identité complète','RAS','Accepté','Edité et Accepté'].includes(v);
    const isRed   = v => ['A rejeter','Numéro déjà accepté/A rejeter'].includes(v);
    const color   = isGreen(val) ? '#16a34a' : isRed(val) ? '#dc2626' : val ? '#1A1A1A' : '#9ca3af';
    // datalist — options sans les séparateurs titres
    const dlOpts  = liste.filter(v => !v.startsWith('──')).map(v => `<option value="${v.replace(/"/g,'&quot;')}">`).join('');
    return `<datalist id="${uid}">${dlOpts}</datalist>
<input type="text" list="${uid}"
  data-id="${d.id}" data-field="${field}"
  data-ancien="${(val||'').replace(/"/g,'&quot;')}"
  value="${(val||'').replace(/"/g,'&quot;')}"
  placeholder="--"
  autocomplete="off"
  style="border:none;background:transparent;font-size:10px;width:100%;min-width:80px;outline:none;padding:1px 2px;cursor:pointer;color:${color};box-sizing:border-box"
  onfocus="this.style.background='#fff8e1';this.style.border='1px solid var(--o)';this.style.borderRadius='4px';this.select()"
  onblur="gsmDlBlur(this)"
  onchange="gsmDlChange(this)"
  onkeydown="gsmDlKey(event,this)"
>`;
  };

  // Fond de ligne selon verrouillage
  const rowBg = estVerrouille ? 'background:#f9fafb;' : '';

  return `<tr class="${rowCls}" data-id="${d.id}" style="${rowBg}">
    <td style="color:var(--muted);font-size:10px;text-align:center;font-weight:700">
      ${numDecroissant}
      <div style="display:flex;justify-content:center;gap:3px;margin-top:3px">
        ${estVerrouille
          ? `<div title="${peutDeverrouiller ? 'Cliquer pour déverrouiller (Admin)' : 'Ligne verrouillée — date passée'}"
              onclick="${peutDeverrouiller ? `toggleVerrouGSM('${d.id}',false)` : ''}"
              style="font-size:13px;${peutDeverrouiller ? 'cursor:pointer;' : 'cursor:default;opacity:.5;'}line-height:1"
              title="${peutDeverrouiller ? 'Déverrouiller cette ligne' : 'Ligne verrouillée'}">🔒</div>`
          : `<div title="${peutDeverrouiller && estDatePassee ? 'Verrouiller cette ligne (Admin)' : 'Copier cette ligne'}"
              onclick="${peutDeverrouiller && estDatePassee ? `toggleVerrouGSM('${d.id}',true)` : `copierLigneGSM('${d.id}')`}"
              style="cursor:pointer;font-size:12px;opacity:.6;line-height:1"
              onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='.6'">
              ${peutDeverrouiller && estDatePassee ? '🔓' : '📋'}</div>`
        }
        <div title="Copier cette ligne" onclick="copierLigneGSM('${d.id}')"
          style="cursor:pointer;font-size:12px;opacity:.6;line-height:1" 
          onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='.6'">📋</div>
        <div title="Coller ici" onclick="collerLigneGSM('${d.id}')" id="coller-${d.id}"
          style="cursor:pointer;font-size:12px;opacity:.3;line-height:1;display:none" 
          onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='.5'">📌</div>
      </div>
    </td>
    <td style="font-weight:600;font-size:11px">${d.agent_ctrl||'—'}</td>
    <td style="font-weight:700;font-size:12px">${d.numero||'—'}</td>
    <td style="font-size:11px">${d.date_creation||'—'}</td>
    <td>${inp('coach', d.coach, 'Nom coach...')}</td>
    <td>${selInline('constat', GSM_LISTES.constat, d.constat)}</td>
    <td>${selInline('piece', GSM_LISTES.piece, d.piece)}</td>
    <td>${selInline('verbatim', GSM_LISTES.verbatim, d.verbatim)}</td>
    <td>${selInline('action', GSM_LISTES.action, action)}</td>
    <td>${selInline('statut_final', GSM_LISTES.statut, d.statut_final)}</td>
    <td>${selInline('traitement', GSM_LISTES.traitement, d.traitement)}</td>
    <td>${selInline('raison', GSM_LISTES.raison, d.raison)}</td>
    <td>
      <div style="display:flex;gap:2px;flex-wrap:wrap;align-items:center">
        ${capHtml}
        <div onclick="document.getElementById('cap-inline-${d.id}').click()"
          style="width:24px;height:24px;border:1.5px dashed var(--o);border-radius:4px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;color:var(--o);flex-shrink:0"
          title="Ajouter jusqu'à 5 captures">+</div>
        <input type="file" id="cap-inline-${d.id}" accept="image/*" multiple style="display:none" onchange="uploaderCapturesInline(this,'${d.id}')">
      </div>
    </td>
  </tr>`;
}

// ── Toggle verrouillage ligne GSM (admin/superviseur uniquement) ──
async function toggleVerrouGSM(id, verrouiller) {
  if (roleActif !== 'admin' && roleActif !== 'superviseur') {
    toast('Action réservée à l\'administrateur', 'er'); return;
  }
  const champs = { verrouille: verrouiller };
  await fbPatchGSM(id, champs);
  // Mettre à jour localStorage
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const idx = liste.findIndex(g => g.id === id);
  if (idx >= 0) { liste[idx].verrouille = verrouiller; localStorage.setItem(CLE_GSM, JSON.stringify(liste)); }
  toast(verrouiller ? '🔒 Ligne verrouillée' : '🔓 Ligne déverrouillée', 'ok');
  chargerGSM(false);
}

function chargerGSM(highlightFirst) {
  // Si la nouvelle vue CRCD est présente, déléguer
  if (document.getElementById('gsm-table-crcd')) {
    if (typeof chargerGSMCRCD === 'function') return chargerGSMCRCD();
  }
  const tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  // Auto-verrouiller silencieusement les lignes de dates passées si pas encore marquées
  const todayStr = _dateLocale();
  let modifie = false;
  tout.forEach(g => {
    if (g.date_creation && g.date_creation < todayStr && g.verrouille === undefined) {
      g.verrouille = true; modifie = true;
    }
  });
  if (modifie) localStorage.setItem(CLE_GSM, JSON.stringify(tout));

  // CRCD : compteur "Traités aujourd'hui" pour l'agent courant (saisies complètes uniquement)
  try {
    const monNom = (agentNom || '').trim().toLowerCase();
    const nbAujourdhui = tout.filter(g =>
      (g.date_creation||'') === todayStr &&
      (g.agent_ctrl||'').trim().toLowerCase() === monNom &&
      (g.constat||'').trim() !== '' &&
      (g.verbatim||'').trim() !== '' &&
      (Array.isArray(g.captures) ? g.captures.length > 0 : (g.capture||'').trim() !== '')
    ).length;
    const elCt = document.getElementById('gsm-count-today');
    if (elCt) elCt.textContent = nbAujourdhui;
  } catch(e) {}

  const liste = tout.filter(d => (d.date_creation || '') === dateFiltreGSM);
  const tbody = document.getElementById('gsm-tbody');
  const empty = document.getElementById('gsm-empty');
  if (!liste.length) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    document.getElementById('gsm-count').textContent = '';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = liste.map((d, i) => ligneGSMHtml(d, i, liste.length)).join('');
  document.getElementById('gsm-count').textContent = liste.length + ' ligne(s)';
  setTimeout(() => {
    const wrap = document.querySelector('#vue-gsm .gsm-table-wrap');
    if (wrap) wrap.scrollTop = 0;
    if (highlightFirst) {
      const firstRow = tbody.querySelector('tr');
      if (firstRow) {
        firstRow.style.outline = '2px solid #FFC300';
        firstRow.style.outlineOffset = '-2px';
        setTimeout(() => { firstRow.style.outline = ''; firstRow.style.outlineOffset = ''; }, 3000);
      }
    }
  }, 50);
}

function renderCaptures(caps) {
  if (!caps || !caps.length) return '';
  return caps.map((c) => `
    <div style="position:relative;display:inline-block">
      <img src="${c}" style="width:32px;height:32px;object-fit:cover;border-radius:4px;border:1px solid var(--bd);cursor:zoom-in" onclick="zoomImg('${c}',event)">
      <label style="position:absolute;top:-4px;right:-4px;width:15px;height:15px;border-radius:50%;background:#FFC300;color:#1A1A1A;font-size:9px;cursor:pointer;display:flex;align-items:center;justify-content:center" title="Remplacer cette capture">
        ✏
        <input type="file" accept="image/*,.pdf" onchange="remplacerCapture(this,'${c}')" style="display:none">
      </label>
    </div>`).join('');
}

function remplacerCapture(input, ancienSrc) {
  const file = input.files[0];
  if (!file) return;
  const tr = input.closest('tr');
  const dossierId = tr?.dataset.id;
  if (!dossierId) return;
  const reader = new FileReader();
  reader.onload = e => {
    const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    const idx = liste.findIndex(d => d.id === dossierId);
    if (idx === -1) return;
    const pos = (liste[idx].captures || []).indexOf(ancienSrc);
    if (pos !== -1) liste[idx].captures[pos] = e.target.result;
    localStorage.setItem(CLE_GSM, JSON.stringify(liste));
    const capDiv = document.getElementById('cap-' + dossierId);
    if (capDiv) capDiv.innerHTML = renderCaptures(liste[idx].captures);
    toast('Capture remplacée ✓', 'ok');
  };
  reader.readAsDataURL(file);
  input.value = '';
}

function ajouterCaptures(input, dossierId) {
  const files = Array.from(input.files);
  if (!files.length) return;
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const idx = liste.findIndex(d => d.id === dossierId);
  if (idx === -1) return;
  const existantes = liste[idx].captures || [];
  if (existantes.length >= 5) { toast('Maximum 5 captures atteint', 'er'); return; }
  const restantes = 5 - existantes.length;
  const aTraiter = files.slice(0, restantes);
  if (files.length > restantes) toast(`Seulement ${restantes} capture(s) ajoutée(s) — maximum 5`, 'er');
  let done = 0;
  aTraiter.forEach(file => {
    const reader = new FileReader();
    reader.onload = e => {
      liste[idx].captures = liste[idx].captures || [];
      liste[idx].captures.push(e.target.result);
      done++;
      if (done === aTraiter.length) {
        localStorage.setItem(CLE_GSM, JSON.stringify(liste));
        const capDiv = document.getElementById('cap-' + dossierId);
        if (capDiv) capDiv.innerHTML = renderCaptures(liste[idx].captures);
        toast(aTraiter.length + ' capture(s) ajoutée(s) ✓', 'ok');
      }
    };
    reader.readAsDataURL(file);
  });
  input.value = '';
}

function remplacerCaptureInline(input, id, idx) {
  if (!input.files || !input.files[0]) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const MAX = 400; let w = img.width, h = img.height;
      if (w > MAX) { h = Math.round(h*MAX/w); w = MAX; }
      if (h > MAX) { w = Math.round(w*MAX/h); h = MAX; }
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const b64 = canvas.toDataURL('image/jpeg', 0.3);
      const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
      const i = liste.findIndex(d => d.id === id);
      if (i === -1) return;
      liste[i].captures[idx] = b64;
      localStorage.setItem(CLE_GSM, JSON.stringify(liste));
      // 🔥 Firebase sync
      try { fbSauverGSMLigne(liste[i]).catch(e=>console.warn('fbSauverGSMLigne',e)); } catch(e){}
      // Rafraîchir : nouveau rendu CRCD en priorité, sinon ancien MCCB
      if (document.getElementById('gsm-table-crcd')) {
        try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
      } else {
        const trGSM = document.querySelector(`#gsm-tbody tr[data-id="${id}"]`);
        if (trGSM) trGSM.outerHTML = ligneGSMHtml(liste[i], i, liste.length);
      }
      // Rafraîchir le module Captures si ouvert
      try { if (typeof capAfficherTableau === 'function' && document.getElementById('vue-captures') && document.getElementById('vue-captures').style.display !== 'none') { capAfficherTableau(); } } catch(e){}
      toast('Capture remplacée ✓', 'ok');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
}

function supprimerCaptureInline(id, idx) {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === id);
  if (i === -1) return;
  liste[i].captures.splice(idx, 1);
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  // 🔥 Firebase sync
  try { fbSauverGSMLigne(liste[i]).catch(e=>console.warn('fbSauverGSMLigne',e)); } catch(e){}
  // Rafraîchir : nouveau rendu CRCD en priorité, sinon ancien MCCB
  if (document.getElementById('gsm-table-crcd')) {
    try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
  } else {
    const trGSM = document.querySelector(`#gsm-tbody tr[data-id="${id}"]`);
    if (trGSM) trGSM.outerHTML = ligneGSMHtml(liste[i], i, liste.length);
  }
  try { if (typeof capAfficherTableau === 'function' && document.getElementById('vue-captures') && document.getElementById('vue-captures').style.display !== 'none') { capAfficherTableau(); } } catch(e){}
  toast('Capture supprimée', 'ok');
}

function uploaderCapturesInline(input, id) {
  if (!input.files || !input.files.length) return;
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === id);
  if (i === -1) return;
  liste[i].captures = liste[i].captures || [];

  const dispo = 5 - liste[i].captures.length;
  if (dispo <= 0) { toast('Maximum 5 captures atteint', 'er'); input.value = ''; return; }

  const fichiers = Array.from(input.files).slice(0, dispo);
  if (input.files.length > dispo) toast('Seulement ' + dispo + ' capture(s) ajoutée(s) — max 5', 'er');

  function lire(index) {
    if (index >= fichiers.length) {
      localStorage.setItem(CLE_GSM, JSON.stringify(liste));
      // 🔥 Firebase sync
      try { fbSauverGSMLigne(liste[i]).catch(e=>console.warn('fbSauverGSMLigne',e)); } catch(e){}
      // Rafraîchir : nouveau rendu CRCD en priorité, sinon ancien MCCB
      if (document.getElementById('gsm-table-crcd')) {
        try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
      } else {
        const trGSM = document.querySelector(`#gsm-tbody tr[data-id="${id}"]`);
        if (trGSM) {
          const total = liste.length;
          const idx2 = liste.findIndex(d => d.id === id);
          trGSM.outerHTML = ligneGSMHtml(liste[idx2], idx2, total);
        }
      }
      // Rafraîchir le module Captures si ouvert
      try { if (typeof capAfficherTableau === 'function' && document.getElementById('vue-captures') && document.getElementById('vue-captures').style.display !== 'none') { capAfficherTableau(); } } catch(e){}
      toast(fichiers.length + ' capture(s) ajoutée(s) ✓', 'ok');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        const MAX = 400;
        let w = img.width, h = img.height;
        if (w > MAX) { h = Math.round(h*MAX/w); w = MAX; }
        if (h > MAX) { w = Math.round(w*MAX/h); h = MAX; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        liste[i].captures.push(canvas.toDataURL('image/jpeg', 0.3));
        lire(index + 1);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(fichiers[index]);
  }
  lire(0);
}

// Presse-papier GSM
var gsmPressePapier = null;

function copierLigneGSM(id) {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const d = liste.find(x => x.id === id);
  if (!d) return;

  gsmPressePapier = {
    constat: d.constat, piece: d.piece, verbatim: d.verbatim,
    action: d.action, statut_final: d.statut_final
  };

  // Afficher 📌 sur toutes les autres lignes
  document.querySelectorAll('[id^="coller-"]').forEach(el => {
    el.style.display = el.id !== 'coller-' + id ? 'block' : 'none';
  });

  // Surligner la ligne copiée
  document.querySelectorAll('tr[data-id]').forEach(tr => {
    tr.style.outline = tr.dataset.id === id ? '2px solid var(--o)' : '';
  });

  toast('📋 Ligne copiée — cliquez 📌 pour coller', 'ok');
}

function collerLigneGSM(id) {
  if (!gsmPressePapier) { toast('Rien à coller — copiez d\'abord une ligne', 'er'); return; }

  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === id);
  if (i === -1) return;

  // Coller UNIQUEMENT les 5 champs — ne pas toucher aux autres
  liste[i].constat     = gsmPressePapier.constat;
  liste[i].piece       = gsmPressePapier.piece;
  liste[i].verbatim    = gsmPressePapier.verbatim;
  liste[i].action      = gsmPressePapier.action;
  liste[i].statut_final = gsmPressePapier.statut_final;

  localStorage.setItem(CLE_GSM, JSON.stringify(liste));

  // Rafraîchir : nouveau rendu CRCD en priorité, sinon ancien MCCB
  if (document.getElementById('gsm-table-crcd')) {
    try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
  } else {
    const tr = document.querySelector(`tr[data-id="${id}"]`);
    if (tr) tr.outerHTML = ligneGSMHtml(liste[i], i, liste.length);
  }

  // Réinitialiser
  gsmPressePapier = null;
  document.querySelectorAll('[id^="coller-"]').forEach(el => el.style.display = 'none');
  document.querySelectorAll('tr[data-id]').forEach(tr => tr.style.outline = '');

  toast('📌 Collé ✓', 'ok');
}

// ── GSM datalist : recherche + menu déroulant ─────────────────
function gsmDlBlur(inp) {
  inp.style.background = 'transparent';
  inp.style.border = 'none';
  inp.style.borderRadius = '0';
  var isGreen = ['Identité complète','RAS','Accepté','Edité et Accepté'].includes(inp.value);
  var isRed   = ['A rejeter','Numéro déjà accepté/A rejeter'].includes(inp.value);
  inp.style.color = isGreen ? '#16a34a' : isRed ? '#dc2626' : inp.value ? '#1A1A1A' : '#9ca3af';
  // Appeler AVANT de mettre à jour dataset.ancien pour que le popup voie l'ancienne valeur
  if (inp.value !== inp.dataset.ancien) {
    demanderConfirmGSM(inp);
  }
}

function gsmDlChange(inp) {
  var isGreen = ['Identité complète','RAS','Accepté','Edité et Accepté'].includes(inp.value);
  var isRed   = ['A rejeter','Numéro déjà accepté/A rejeter'].includes(inp.value);
  inp.style.color = isGreen ? '#16a34a' : isRed ? '#dc2626' : '#1A1A1A';
  // Appeler AVANT de mettre à jour dataset.ancien
  if (inp.value !== inp.dataset.ancien) {
    demanderConfirmGSM(inp);
    setTimeout(function(){ passerChampSuivant(inp, inp.dataset.id); }, 80);
  }
}

function gsmDlKey(event, inp) {
  if (event.key === 'Tab' || event.key === 'Enter') {
    event.preventDefault();
    if (inp.value !== inp.dataset.ancien) {
      inp.dataset.ancien = inp.value;
      demanderConfirmGSM(inp);
    }
    passerChampSuivant(inp, inp.dataset.id);
  }
  if (event.key === 'Escape') {
    inp.value = inp.dataset.ancien || '';
    inp.blur();
  }
}

function passerChampSuivant(el, id) {
  const ordre = ['coach','constat','piece','verbatim','action','statut_final','traitement','raison'];
  const field = el.dataset.field;
  const idx = ordre.indexOf(field);
  const tr = document.querySelector(`tr[data-id="${id}"]`);
  if (!tr) return;

  if (idx >= 0 && idx < ordre.length - 1) {
    // Champ suivant dans la même ligne
    const champSuivant = ordre[idx + 1];
    const next = tr.querySelector(`[data-field="${champSuivant}"]`);
    if (next) {
      next.focus();
      if (next.tagName === 'SELECT') {
        // Ouvrir le select sur mobile
        setTimeout(() => { try { next.showPicker && next.showPicker(); } catch(e) {} }, 50);
      }
      return;
    }
  }

  // Dernier champ de la ligne → passer à la première cellule de la ligne suivante
  if (idx === ordre.length - 1) {
    const nextTr = tr.nextElementSibling;
    if (nextTr) {
      const firstField = nextTr.querySelector(`[data-field="coach"]`);
      if (firstField) { firstField.focus(); }
    }
  }
}

// Élément en attente de confirmation
let _gsmConfirmEl = null;
let _gsmConfirmAncienVal = null;

// Labels lisibles des champs
const GSM_FIELD_LABELS = {
  coach:'Coach Mobile', constat:'Constat Webcare', piece:'Type de Pièce',
  verbatim:'Verbatim', action:'Action Prise', statut_final:'Statut Final',
  traitement:'Traitement', raison:'Raison du Retard'
};

function demanderConfirmGSM(el) {
  const id    = el.dataset.id;
  const field = el.dataset.field;
  const nouvel = el.value;
  const ancien = el.dataset.ancien || '';

  // Champs qui peuvent être vidés directement sans popup
  const champsVideables = ['statut_final', 'traitement', 'raison'];

  // Pas de popup si la valeur n'a pas changé
  if (nouvel === ancien) { el.blur(); return; }

  // Si nouvelle valeur vide :
  if (!nouvel) {
    if (champsVideables.includes(field)) {
      majGSMInline(el);
      el.dataset.ancien = '';
      el.blur();
      return;
    } else {
      el.value = ancien;
      el.blur();
      return;
    }
  }

  // ── PREMIÈRE SAISIE (champ était vide) → sauvegarder directement, pas de popup ──
  if (ancien === '') {
    majGSMInline(el);
    el.dataset.ancien = nouvel;
    el.blur();
    return;
  }

  _gsmConfirmEl = el;
  _gsmConfirmAncienVal = ancien;

  // Récupérer le numéro du dossier pour l'affichage
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const dos = liste.find(d => d.id === id);
  const num = dos ? (dos.numero || id) : id;

  // Remplir le modal
  const label = GSM_FIELD_LABELS[field] || field;
  document.getElementById('gsm-confirm-champ-label').textContent = 'Champ : ' + label;
  document.getElementById('gsm-confirm-ancien').textContent  = ancien || '(vide)';
  document.getElementById('gsm-confirm-nouveau').textContent = nouvel;
  document.getElementById('gsm-confirm-num').textContent     = 'Dossier N° ' + num;

  // Colorer la nouvelle valeur
  const isGreen = ['Identité complète','RAS','Accepté','Edité et Accepté','Inchangé'].includes(nouvel);
  const isRed   = ['A rejeter','Numéro déjà accepté/A rejeter'].includes(nouvel);
  document.getElementById('gsm-confirm-nouveau').style.color = isGreen ? '#16a34a' : isRed ? '#dc2626' : '#1A1A1A';

  // Afficher le modal
  const modal = document.getElementById('modal-gsm-confirm');
  modal.style.display = 'flex';

  // Focus sur le bouton Confirmer pour Enter rapide
  setTimeout(() => modal.querySelector('button:last-child').focus(), 50);
}

function confirmerGSMChange() {
  // Vérifier si la ligne est verrouillée avant de confirmer
  const elConfirm = document.getElementById('gsm-confirm-input') || document.querySelector('[data-id][data-field]');
  if (window._gsmConfirmEl) {
    const id = window._gsmConfirmEl.dataset.id;
    const listeC = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    const ligneC = listeC.find(g => g.id === id);
    if (ligneC) {
      const todayC = _dateLocale();
      const estVerrC = ligneC.verrouille === true || (ligneC.date_creation < todayC && ligneC.verrouille !== false);
      if (estVerrC && roleActif !== 'admin' && roleActif !== 'superviseur') {
        toast('🔒 Ligne verrouillée — impossible de modifier', 'er');
        annulerGSMChange(); return;
      }
    }
  }
  const modal = document.getElementById('modal-gsm-confirm');
  modal.style.display = 'none';
  if (!_gsmConfirmEl) return;

  // Sauvegarder la nouvelle valeur
  majGSMInline(_gsmConfirmEl);
  // Mettre à jour data-ancien pour les prochaines modifications
  _gsmConfirmEl.dataset.ancien = _gsmConfirmEl.value;
  passerChampSuivant(_gsmConfirmEl, _gsmConfirmEl.dataset.id);

  toast('Modification enregistrée ✓', 'ok');
  _gsmConfirmEl = null;
  _gsmConfirmAncienVal = null;
}

function annulerGSMChange() {
  const modal = document.getElementById('modal-gsm-confirm');
  modal.style.display = 'none';
  if (!_gsmConfirmEl) return;

  // Remettre l'ancienne valeur
  _gsmConfirmEl.value = _gsmConfirmAncienVal || '';
  _gsmConfirmEl.blur();
  _gsmConfirmEl = null;
  _gsmConfirmAncienVal = null;
}

// Fermer avec Échap
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    const modal = document.getElementById('modal-gsm-confirm');
    if (modal && modal.style.display === 'flex') annulerGSMChange();
  }
});

function majGSMInline(el) {
  const id    = el.dataset.id;
  const field = el.dataset.field;
  const val   = el.value;
  if (!id || !field) return;
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === id);
  if (i === -1) return;
  liste[i][field] = val;
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  // 🔥 Firebase
  fbPatchGSM(id, { [field]: val }).catch(e => console.warn('fbPatchGSM',e));
  // Couleur de la ligne selon l'action
  const action = liste[i].action || '';
  const tr = document.querySelector(`tr[data-id="${id}"]`);
  if (tr) {
    if (action === 'Accepté' || action === 'Edité et Accepté') tr.className = 'gsm-acc';
    else if (action === 'A rejeter' || action === 'Numéro déjà accepté/A rejeter') tr.className = 'gsm-rej';
    else tr.className = '';
  }
  // Couleur du select selon la valeur choisie
  if (el.tagName === 'SELECT') {
    const isGreen = (val === 'Identité complète' || val === 'RAS' || val === 'Accepté' || val === 'Edité et Accepté' || val === 'Inchangé');
    const isRed   = (val === 'A rejeter' || val === 'Numéro déjà accepté/A rejeter');
    el.style.color = isGreen ? '#16a34a' : isRed ? '#dc2626' : val ? '#1A1A1A' : '#9ca3af';
    el.style.fontWeight = (isGreen || isRed) ? '700' : '400';
  }
  el.style.background = 'transparent';
  el.style.border = 'none';
}

let popupGSMId = null;

function ouvrirPopupGSM(id) {
  popupGSMId = id;
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const d = liste.find(x => x.id === id);
  if (!d) return;

  // Remplir les selects si pas encore fait
  const remplirSel = (selId, liste, val) => {
    const el = document.getElementById(selId);
    if (el.options.length <= 1) {
      liste.forEach(v => {
        const o = document.createElement('option');
        const isTitre = v.startsWith('──');
        o.value = isTitre ? '' : v;
        o.textContent = v;
        if (isTitre) { o.disabled = true; o.style.fontWeight = '700'; o.style.background = '#f0f0f0'; o.style.color = '#1A1A1A'; }
        el.appendChild(o);
      });
    }
    el.value = val || '';
  };
  remplirSel('pop-constat',  GSM_LISTES.constat,    d.constat);
  remplirSel('pop-piece',    GSM_LISTES.piece,       d.piece);
  remplirSel('pop-verbatim', GSM_LISTES.verbatim,    d.verbatim);
  remplirSel('pop-action',   GSM_LISTES.action,      d.action);
  remplirSel('pop-statut',   GSM_LISTES.statut,      d.statut_final);
  remplirSel('pop-traitement',GSM_LISTES.traitement, d.traitement);
  remplirSel('pop-type-id',  GSM_LISTES.typeId,      d.type_id);
  remplirSel('pop-raison',   GSM_LISTES.raison,      d.raison);

  document.getElementById('pop-coach').value = d.coach || '';
  document.getElementById('gsm-popup-num').textContent = 'Numéro : ' + d.numero + '  —  Agent : ' + d.agent_ctrl;

  // Remplir les champs numéro et date (en lecture seule, pour rester cohérent avec le formulaire en haut)
  var popNum = document.getElementById('pop-numero');
  if (popNum) popNum.value = d.numero || '';
  var popDate = document.getElementById('pop-date');
  if (popDate) popDate.value = d.date_creation || '';

  // Initialiser les 5 slots de captures
  initCaptures(d.captures || []);

  const overlay = document.getElementById('gsm-popup-overlay');
  overlay.style.display = 'flex';
}

function fermerPopupGSM() {
  document.getElementById('gsm-popup-overlay').style.display = 'none';
  popupGSMId = null;
}


/* ══ CAPTURES POPUP ══════════════════════════════════════════ */
// captures[n] = base64 de la capture n (1 à 5)
var capturesTemp = {};

function compresserImage(dataUrl, callback) {
  var img = new Image();
  img.onload = function() {
    var canvas = document.createElement('canvas');
    var MAX = 600;
    var w = img.width, h = img.height;
    if (w > MAX) { h = Math.round(h * MAX / w); w = MAX; }
    if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; }
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    callback(canvas.toDataURL('image/jpeg', 0.5));
  };
  img.src = dataUrl;
}

function chargerCapture(n) {
  var input = document.getElementById('cap-file-' + n);
  if (!input || !input.files || !input.files[0]) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    compresserImage(e.target.result, function(b64) {
      capturesTemp[n] = b64;
      var box = document.getElementById('cap-box-' + n);
      box.innerHTML = '<img src="' + b64 + '" onclick="event.stopPropagation();zoomImg(capturesTemp[' + n + '],event)">';
      box.className = 'cap-box has';
      box.innerHTML += '<input type="file" id="cap-file-' + n + '" accept="image/*" style="display:none" onchange="chargerCapture(' + n + ')">';
      toast('Capture ' + n + ' chargée ✓', 'ok');
    });
  };
  reader.readAsDataURL(input.files[0]);
}

function chargerCapturesMultiple(input) {
  if (!input.files || !input.files.length) return;
  var fichiers = Array.from(input.files).slice(0, 5);

  function lire(index) {
    if (index >= fichiers.length) {
      input.value = '';
      toast(fichiers.length + ' capture(s) chargée(s) ✓', 'ok');
      return;
    }
    var n = index + 1;
    var reader = new FileReader();
    reader.onload = function(e) {
      compresserImage(e.target.result, function(b64) {
        capturesTemp[n] = b64;
        var box = document.getElementById('cap-box-' + n);
        if (box) {
          box.innerHTML = '<img src="' + b64 + '" onclick="event.stopPropagation();zoomImg(capturesTemp[' + n + '],event)">';
          box.className = 'cap-box has';
          box.innerHTML += '<input type="file" id="cap-file-' + n + '" accept="image/*" style="display:none" onchange="chargerCapture(' + n + ')">';
        }
        lire(index + 1);
      });
    };
    reader.onerror = function() { lire(index + 1); };
    reader.readAsDataURL(fichiers[index]);
  }
  lire(0);
}

function initCaptures(captures) {
  // Réinitialiser les 5 boxes
  capturesTemp = {};
  for (var n = 1; n <= 5; n++) {
    var box = document.getElementById('cap-box-' + n);
    if (!box) continue;
    var b64 = captures && captures[n-1];
    if (b64) {
      capturesTemp[n] = b64;
      box.innerHTML = '<img src="' + b64 + '" onclick="event.stopPropagation();zoomImg(capturesTemp[' + n + '],event)">';
      box.innerHTML += '<input type="file" id="cap-file-' + n + '" accept="image/*" style="display:none" onchange="chargerCapture(' + n + ')">';
      box.className = 'cap-box has';
    } else {
      box.innerHTML = '📎<input type="file" id="cap-file-' + n + '" accept="image/*" style="display:none" onchange="chargerCapture(' + n + ')">';
      box.className = 'cap-box';
    }
  }
}

function getCapturesSauvegardees() {
  // Retourner tableau des captures non nulles dans l'ordre
  var result = [];
  for (var n = 1; n <= 5; n++) {
    if (capturesTemp[n]) result.push(capturesTemp[n]);
  }
  return result;
}

function sauverPopupGSM() {
  if (!popupGSMId) { toast('Erreur: popup non initialisé', 'er'); return; }
  const listeCheck = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const ligneCheck = listeCheck.find(g => g.id === popupGSMId);
  if (ligneCheck) {
    const todayChk = _dateLocale();
    const estVerr = ligneCheck.verrouille === true || (ligneCheck.date_creation < todayChk && ligneCheck.verrouille !== false);
    if (estVerr && roleActif !== 'admin' && roleActif !== 'superviseur') {
      toast('🔒 Cette ligne est verrouillée — date passée', 'er'); return;
    }
  }

  // ═══ Validation CRCD stricte (tous les champs marqués * doivent être remplis) ═══
  const _coach = document.getElementById('pop-coach').value.trim();
  const _constat = document.getElementById('pop-constat').value;
  const _piece = document.getElementById('pop-piece').value;
  const _verbatim = document.getElementById('pop-verbatim').value;
  const _action = document.getElementById('pop-action').value;
  const _statut = document.getElementById('pop-statut').value;
  const _typeId = document.getElementById('pop-type-id').value;
  const _caps = getCapturesSauvegardees();

  if (!_coach)    { toast('Le coach mobile est obligatoire', 'er'); document.getElementById('pop-coach').focus(); return; }
  if (!_constat)  { toast('Le constat est obligatoire', 'er'); document.getElementById('pop-constat').focus(); return; }
  if (!_piece)    { toast('La pièce est obligatoire', 'er'); document.getElementById('pop-piece').focus(); return; }
  if (!_verbatim) { toast('Le verbatim est obligatoire', 'er'); document.getElementById('pop-verbatim').focus(); return; }
  if (!_action)   { toast("L'action est obligatoire", 'er'); document.getElementById('pop-action').focus(); return; }
  if (!_statut)   { toast('Le statut final est obligatoire', 'er'); document.getElementById('pop-statut').focus(); return; }
  if (!_typeId)   { toast("Le type d'identification est obligatoire", 'er'); document.getElementById('pop-type-id').focus(); return; }
  // Captures désormais optionnelles dans le popup d'édition GSM

  // ═══ POPUP DE CONFIRMATION avant enregistrement ═══
  const _resumeConf = `
    <div style="font-size:13px;color:#374151;line-height:1.6">
      <div style="background:#f4f5f7;padding:10px 12px;border-radius:8px;margin-bottom:10px">
        <div style="font-weight:700;color:#1A1A1A;margin-bottom:4px">📋 Récapitulatif de la saisie :</div>
        <div><b>Coach :</b> ${_coach}</div>
        <div><b>Constat :</b> ${_constat}</div>
        <div><b>Pièce :</b> ${_piece}</div>
        <div><b>Action :</b> ${_action}</div>
        <div><b>Statut :</b> ${_statut}</div>
      </div>
      <div style="color:#6b7280;font-size:12px">Voulez-vous vraiment enregistrer cette modification ?<br>Cette action sera définitivement sauvegardée.</div>
    </div>
  `;
  _confirmerEnregistrementGSM(_resumeConf, function() {
    // ═══ CALLBACK : exécuté seulement si l'utilisateur a confirmé ═══
    _doSauverPopupGSM_apresConfirm(_coach, _constat, _piece, _verbatim, _action, _statut, _typeId, _caps);
  });
}

// ═══ POPUP DE CONFIRMATION RÉUTILISABLE ═══
function _confirmerEnregistrementGSM(messageHtml, onConfirm) {
  // Supprime ancien popup si existant
  var oldPop = document.getElementById('confirm-enr-gsm-popup');
  if (oldPop) oldPop.remove();

  var pop = document.createElement('div');
  pop.id = 'confirm-enr-gsm-popup';
  pop.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;animation:confirmFadeIn .2s ease';
  pop.innerHTML = `
    <div style="background:#fff;border-radius:14px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,0.4);overflow:hidden;animation:confirmSlideUp .25s ease">
      <div style="background:linear-gradient(135deg,#198754,#157347);padding:16px 20px;color:#fff;font-weight:700;font-size:15px;display:flex;align-items:center;gap:10px">
        <span style="font-size:20px">⚠️</span>
        <span>Confirmer l'enregistrement</span>
      </div>
      <div style="padding:18px 20px">
        ${messageHtml}
      </div>
      <div style="padding:14px 20px;background:#f9fafb;border-top:1px solid #e5e7eb;display:flex;gap:10px;justify-content:flex-end">
        <button id="confirm-enr-cancel" style="padding:9px 18px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#374151;font-size:13px;font-weight:600;cursor:pointer">Annuler</button>
        <button id="confirm-enr-ok" style="padding:9px 22px;border:none;border-radius:8px;background:#198754;color:#fff;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(25,135,84,0.35)">✓ Confirmer & enregistrer</button>
      </div>
    </div>
  `;
  document.body.appendChild(pop);

  // Animations CSS si pas déjà présentes
  if (!document.getElementById('confirm-enr-anim')) {
    var styAnim = document.createElement('style');
    styAnim.id = 'confirm-enr-anim';
    styAnim.textContent = '@keyframes confirmFadeIn{from{opacity:0}to{opacity:1}}@keyframes confirmSlideUp{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}';
    document.head.appendChild(styAnim);
  }

  var fermer = function() { pop.remove(); };
  document.getElementById('confirm-enr-cancel').onclick = fermer;
  document.getElementById('confirm-enr-ok').onclick = function() {
    fermer();
    if (typeof onConfirm === 'function') onConfirm();
  };
  // Fermer en cliquant sur le fond noir
  pop.onclick = function(e) { if (e.target === pop) fermer(); };
  // Fermer avec Escape
  var escListener = function(e) { if (e.key === 'Escape') { fermer(); document.removeEventListener('keydown', escListener); } };
  document.addEventListener('keydown', escListener);
}

// ═══ ENREGISTREMENT EFFECTIF (après confirmation utilisateur) ═══
function _doSauverPopupGSM_apresConfirm(_coach, _constat, _piece, _verbatim, _action, _statut, _typeId, _caps) {
  if (!popupGSMId) { toast('Erreur: popup non initialisé', 'er'); return; }

  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === popupGSMId);
  if (i === -1) { toast('Erreur: dossier introuvable', 'er'); return; }
  liste[i].coach        = _coach;
  liste[i].constat      = _constat;
  liste[i].piece        = _piece;
  liste[i].verbatim     = _verbatim;
  liste[i].action       = _action;
  liste[i].statut_final = _statut;
  liste[i].traitement   = document.getElementById('pop-traitement').value;
  liste[i].type_id      = _typeId;
  liste[i].raison       = document.getElementById('pop-raison').value;
  liste[i].captures     = _caps;

  try {
    localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  } catch(e) {
    toast('Stockage plein — réduisez le nombre de captures', 'er');
    return;
  }
  // 🔥 Firebase
  if (i >= 0) fbSauverGSMLigne(liste[i]).catch(e => console.warn('fbSauverGSMLigne popup',e));

  document.getElementById('gsm-popup-overlay').style.display = 'none';
  popupGSMId = null;

  // ═══ Si on est dans la nouvelle vue CRCD (tableau gsm-table-crcd),
  //     on délègue au rendu CRCD et on ne repeint PAS à l'ancienne manière ═══
  if (document.getElementById('gsm-table-crcd')) {
    try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
    try { if (typeof chargerDashboardCRCD === 'function') chargerDashboardCRCD(); } catch(e){}
  } else {
    // Ancien rendu MCCB (fallback uniquement si pas de vue CRCD)
    const tbody = document.getElementById('gsm-tbody');
    const empty = document.getElementById('gsm-empty');
    const listeMaj = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (listeMaj.length) {
      empty.style.display = 'none';
      tbody.innerHTML = listeMaj.map((d, idx) => ligneGSMHtml(d, idx, listeMaj.length)).join('');
      const countEl = document.getElementById('gsm-count');
      if (countEl) countEl.textContent = listeMaj.length + ' ligne(s)';
    }
    try { if (typeof chargerGSM === 'function') chargerGSM(); } catch(e){}
  }
  toast('Dossier GSM enregistré ✓', 'ok');
  bip(880, .15);
}

// === ANCIEN BLOC SUPPRIMÉ — désormais dans _doSauverPopupGSM_apresConfirm ===
function _ancienSauverPopupGSM_supprime() {
  if (false) { // bloc gardé pour référence mais jamais exécuté
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const i = liste.findIndex(d => d.id === popupGSMId);
  if (i === -1) { toast('Erreur: dossier introuvable', 'er'); return; }
  liste[i].coach        = _coach;
  liste[i].constat      = _constat;
  liste[i].piece        = _piece;
  liste[i].verbatim     = _verbatim;
  liste[i].action       = _action;
  liste[i].statut_final = _statut;
  liste[i].traitement   = document.getElementById('pop-traitement').value;
  liste[i].type_id      = _typeId;
  liste[i].raison       = document.getElementById('pop-raison').value;
  liste[i].captures     = _caps;

  try {
    localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  } catch(e) {
    toast('Stockage plein — réduisez le nombre de captures', 'er');
    return;
  }
  // 🔥 Firebase
  if (i >= 0) fbSauverGSMLigne(liste[i]).catch(e => console.warn('fbSauverGSMLigne popup',e));

  document.getElementById('gsm-popup-overlay').style.display = 'none';
  popupGSMId = null;

  // ═══ Si on est dans la nouvelle vue CRCD (tableau gsm-table-crcd),
  //     on délègue au rendu CRCD et on ne repeint PAS à l'ancienne manière ═══
  if (document.getElementById('gsm-table-crcd')) {
    try { if (typeof chargerGSMCRCD === 'function') chargerGSMCRCD(); } catch(e){}
    try { if (typeof chargerDashboardCRCD === 'function') chargerDashboardCRCD(); } catch(e){}
  } else {
    // Ancien rendu MCCB (fallback uniquement si pas de vue CRCD)
    const tbody = document.getElementById('gsm-tbody');
    const empty = document.getElementById('gsm-empty');
    const listeMaj = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    if (listeMaj.length) {
      empty.style.display = 'none';
      tbody.innerHTML = listeMaj.map((d, idx) => ligneGSMHtml(d, idx, listeMaj.length)).join('');
      const countEl = document.getElementById('gsm-count');
      if (countEl) countEl.textContent = listeMaj.length + ' ligne(s)';
    }
    try { if (typeof chargerGSM === 'function') chargerGSM(); } catch(e){}
  }
  toast('Dossier GSM enregistré ✓', 'ok');
  bip(880, .15);
  }
}

function ajouterLigneGSM() {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const today = _dateLocale();
  liste.push({ id: 'G'+Date.now(), agent_ctrl: agentNom, numero:'', date_creation: today, nom:'', coach:'', constat:'', piece:'', verbatim:'', action:'', statut_final:'', traitement:'', type_id:'', raison:'', capture:'' });
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  chargerGSM();
  // Scroller en bas
  const wrap = document.querySelector('.gsm-table-wrap');
  if (wrap) wrap.scrollTop = wrap.scrollHeight;
}

function majGSM(el) {
  const tr = el.closest('tr');
  const id = tr.dataset.id;
  const field = el.dataset.field || el.closest('td').dataset.field;
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const idx = liste.findIndex(d => d.id === id);
  if (idx === -1) return;
  liste[idx][field] = el.value;
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  // Mettre à jour la couleur de la ligne selon l'action
  const action = liste[idx].action;
  tr.className = (action==='Accepté'||action==='Edité et Accepté') ? 'gsm-acc' : (action==='A rejeter'||action==='Numéro déjà accepté/A rejeter') ? 'gsm-rej' : '';
}

function supprimerGSMWrapper(id) {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const d = liste.find(x => x.id === id);
  const num = d ? (d.numero || id) : id;
  const modal = document.getElementById('modal-admin-confirm');
  const btn   = document.getElementById('admin-confirm-btn');
  document.getElementById('admin-confirm-ico').textContent = '🗑';
  document.getElementById('admin-confirm-titre').textContent = 'Supprimer la ligne GSM';
  document.getElementById('admin-confirm-sous-titre').textContent = 'Cette action est irréversible';
  document.getElementById('admin-confirm-msg').innerHTML = 'Supprimer la ligne GSM du numéro <strong>' + num + '</strong> ?';
  btn.textContent = '🗑 Oui, supprimer';
  btn.style.background = '#dc2626';
  _adminConfirmAction = () => supprimerGSM(id);
  modal.style.display = 'flex';
  btn.onclick = () => { fermerAdminConfirm(); if (_adminConfirmAction) { _adminConfirmAction(); _adminConfirmAction = null; } };
  setTimeout(() => btn.focus(), 50);
}
function supprimerGSM(id) {
  let liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  liste = liste.filter(d => d.id !== id);
  localStorage.setItem(CLE_GSM, JSON.stringify(liste));
  // 🔥 Firebase
  fbRemove('gsm/'+id).catch(e => console.warn('fbRemove GSM',e));
  chargerGSM();
}

/* ══ FILTRES GSM ════════════════════════════════════════════ */
var gsmFiltreActifs = {};

function ouvrirFiltreGSM(champ, th) {
  // Fermer si déjà ouvert sur ce champ
  const existing = document.getElementById('gsm-filtre-drop');
  if (existing) {
    const isOpen = existing.style.display !== 'none' && existing.dataset.champ === champ;
    existing.style.display = 'none';
    if (isOpen) return;
  }

  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const valeurs = ['(Tous)', ...new Set(liste.map(d => d[champ]||'').filter(Boolean))].sort();

  const rect = th.getBoundingClientRect();
  const drop = document.getElementById('gsm-filtre-drop');
  drop.dataset.champ = champ;
  drop.style.display = 'block';
  drop.style.left = rect.left + 'px';
  drop.style.top = (rect.bottom + 1) + 'px';

  drop.querySelector('#gsm-filtre-liste').innerHTML = valeurs.map(v => {
    const actif = v === '(Tous)' ? !gsmFiltreActifs[champ] : gsmFiltreActifs[champ] === v;
    return `<div onclick="selFiltreGSM('${champ}','${v.replace(/'/g,"\'")}')"
      style="padding:7px 12px;cursor:pointer;font-size:11px;background:${actif?'#fff8e1':''};color:${actif?'var(--o)':'#1A1A1A'};font-weight:${actif?'700':'400'}"
      onmouseover="this.style.background='#fff8e1'" onmouseout="this.style.background='${actif?'#fff8e1':''}'">
      ${actif?'✓ ':''}${v}
    </div>`;
  }).join('');

  setTimeout(() => document.addEventListener('click', closeFiltreOutside, {once:true}), 50);
}

function closeFiltreOutside(e) {
  const drop = document.getElementById('gsm-filtre-drop');
  if (drop && !drop.contains(e.target)) drop.style.display = 'none';
}

function selFiltreGSM(champ, val) {
  if (val === '(Tous)') delete gsmFiltreActifs[champ];
  else gsmFiltreActifs[champ] = val;
  document.getElementById('gsm-filtre-drop').style.display = 'none';
  // Colorer les th filtrés
  document.querySelectorAll('#gsm-table thead th').forEach(th => {
    const m = (th.getAttribute('onclick')||'').match(/ouvrirFiltreGSM\('(\w+)'/);
    if (m) th.style.background = gsmFiltreActifs[m[1]] ? '#FFC300' : '';
  });
  filtrerGSM();
}

function filtrerGSM() {
  const q = document.getElementById('gsm-search').value.toLowerCase();
  const tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  let liste = tout.filter(d => (d.date_creation || '') === dateFiltreGSM);
  const total = liste.length;

  if (q) liste = liste.filter(d =>
    (d.numero||'').includes(q) ||
    (d.agent_ctrl||'').toLowerCase().includes(q) ||
    (d.coach||'').toLowerCase().includes(q) ||
    (d.constat||'').toLowerCase().includes(q) ||
    (d.verbatim||'').toLowerCase().includes(q)
  );

  Object.entries(gsmFiltreActifs).forEach(([champ, valeurs]) => {
    if (valeurs && valeurs.length > 0) {
      liste = liste.filter(d => valeurs.includes(d[champ] || ''));
    }
  });

  const tbody = document.getElementById('gsm-tbody');
  const empty = document.getElementById('gsm-empty');
  if (!liste.length) { tbody.innerHTML=''; empty.style.display='block'; }
  else { empty.style.display='none'; tbody.innerHTML = liste.map((d,i) => ligneGSMHtml(d,i,total)).join(''); }
  document.getElementById('gsm-count').textContent = liste.length + ' / ' + total + ' ligne(s)';
}

function exporterGSM() {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  if (!liste.length) { toast('Aucune donnée à exporter','er'); return; }
  const data = [
    ['Agent Controleur','Numéro','Date de Création','Coach Mobile','Constat Webcare','Type de Pièce','Verbatim','Action Prise GSM','Statut Final GSM','Traitement','Type d\'Identification','Raison du Retard','Nb Captures'],
    ...liste.map(d => [d.agent_ctrl,d.numero,d.date_creation,d.coach,d.constat,d.piece,d.verbatim,d.action,d.statut_final,d.traitement,d.type_id,d.raison,(d.captures||[]).length])
  ];
  exporterExcel(data, 'GROSS_ADD_GSM', 'GROSS-ADD GSM');
  toast('Export Excel téléchargé ✓', 'ok');
}


/* ══ PÉRIODE COMPILATION GSM SUPERVISEUR ══════════════════════ */
function changerPeriodeGSMSup() {
  dateFiltreGSMDebut = document.getElementById('gsm-sup-date-debut')?.value || '';
  dateFiltreGSMFin   = document.getElementById('gsm-sup-date-fin')?.value   || '';
  chargerGSMSup();
  filtrerGSMSup();
}

function setPeriodeGSMSup(type) {
  const today = _dateLocale();
  if (type === 'today') {
    dateFiltreGSMDebut = today;
    dateFiltreGSMFin   = today;
    dateFiltreGSM      = today;
    const d = document.getElementById('gsm-sup-date-debut');
    const f = document.getElementById('gsm-sup-date-fin');
    if (d) d.value = today;
    if (f) f.value = today;
  }
  chargerGSMSup();
  filtrerGSMSup();
}

function resetPeriodeGSMSup() {
  dateFiltreGSMDebut = '';
  dateFiltreGSMFin   = '';
  const d = document.getElementById('gsm-sup-date-debut');
  const f = document.getElementById('gsm-sup-date-fin');
  if (d) d.value = '';
  if (f) f.value = '';
  chargerGSMSup();
  filtrerGSMSup();
}

/* ── Superviseur GSM ── */
var gsmSupFiltreActifs = {};

function chargerGSMSup() {
  // REDIRECTION : cette fonction a été remplacée par le nouveau système CRCD (Compilation GSM)
  // Si la nouvelle vue est présente, déléguer au nouveau système
  if (document.getElementById('gsup-table')) {
    if (typeof gsupFiltrer === 'function') gsupFiltrer();
    return;
  }
  // Ancien code ci-dessous : désactivé car la vue a changé
  return;
  // eslint-disable-next-line no-unreachable
  const tout  = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  // Filtrer par plage de dates (si définie) ou par date unique
  const liste = tout.filter(d => {
    const dc = d.date_creation || '';
    if (dateFiltreGSMDebut && dateFiltreGSMFin) return dc >= dateFiltreGSMDebut && dc <= dateFiltreGSMFin;
    if (dateFiltreGSMDebut) return dc >= dateFiltreGSMDebut;
    if (dateFiltreGSMFin)   return dc <= dateFiltreGSMFin;
    return dc === dateFiltreGSM; // fallback date unique
  });
  const tot   = liste.length;
  const acc   = liste.filter(d => d.action==='Accepté' || d.action==='Edité et Accepté').length;
  const rej   = liste.filter(d => d.action==='A rejeter' || d.action==='Numéro déjà accepté/A rejeter').length;
  const deja  = liste.filter(d => d.action==='Numéro déjà accepté').length;
  const taux  = tot ? Math.round(acc/tot*100) + '%' : '—';
  const caps  = liste.reduce((s, d) => s + (d.captures||[]).length, 0);

  document.getElementById('gk-tot').textContent  = tot;
  document.getElementById('gk-acc').textContent  = acc;
  document.getElementById('gk-rej').textContent  = rej;
  document.getElementById('gk-deja').textContent = deja;
  document.getElementById('gk-taux').textContent = taux;
  document.getElementById('gk-caps').textContent = caps;

  const tbody = document.getElementById('gsm-sup-tbody2');
  const empty = document.getElementById('gsm-sup-empty2');
  if (!liste.length) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  tbody.innerHTML = liste.map((d, i) => ligneGSMHtml(d, i, liste.length)).join('');
}

function filtrerGSMSup() {
  const qEl   = document.getElementById('gsm-sup-search');
  const q     = qEl ? qEl.value.toLowerCase().trim() : '';
  const tout  = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  let liste = tout.filter(d => {
    const dc = d.date_creation || '';
    if (dateFiltreGSMDebut && dateFiltreGSMFin) return dc >= dateFiltreGSMDebut && dc <= dateFiltreGSMFin;
    if (dateFiltreGSMDebut) return dc >= dateFiltreGSMDebut;
    if (dateFiltreGSMFin)   return dc <= dateFiltreGSMFin;
    return dc === dateFiltreGSM;
  });
  const total = liste.length;
  if (q) liste = liste.filter(d =>
    (d.numero||'').includes(q) ||
    (d.agent_ctrl||'').toLowerCase().includes(q) ||
    (d.coach||'').toLowerCase().includes(q) ||
    (d.constat||'').toLowerCase().includes(q) ||
    (d.verbatim||'').toLowerCase().includes(q)
  );
  Object.entries(gsmSupFiltreActifs).forEach(([champ, val]) => {
    if (val) liste = liste.filter(d => (d[champ]||'') === val);
  });
  const tbody = document.getElementById('gsm-sup-tbody2');
  const empty = document.getElementById('gsm-sup-empty2');
  const countEl = document.getElementById('gsm-sup-count');
  if (!liste.length) { tbody.innerHTML=''; empty.style.display='block'; }
  else { empty.style.display='none'; tbody.innerHTML = liste.map((d,i) => ligneGSMHtml(d,i,total)).join(''); }
  if (countEl) countEl.textContent = liste.length + ' / ' + total + ' ligne(s)';
}

function ouvrirFiltreGSMSup(champ, th) {
  const existing = document.getElementById('gsm-sup-filtre-drop');
  if (existing) {
    const isOpen = existing.style.display !== 'none' && existing.dataset.champ === champ;
    existing.style.display = 'none';
    if (isOpen) return;
  }
  const tout = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const liste = tout.filter(d => {
    const dc = d.date_creation || '';
    if (dateFiltreGSMDebut && dateFiltreGSMFin) return dc >= dateFiltreGSMDebut && dc <= dateFiltreGSMFin;
    if (dateFiltreGSMDebut) return dc >= dateFiltreGSMDebut;
    if (dateFiltreGSMFin)   return dc <= dateFiltreGSMFin;
    return dc === dateFiltreGSM;
  });
  const valeurs = ['(Tous)', ...new Set(liste.map(d => d[champ]||'').filter(Boolean))].sort();
  const rect = th.getBoundingClientRect();
  const drop = document.getElementById('gsm-sup-filtre-drop');
  drop.dataset.champ = champ;
  drop.style.display = 'block';
  drop.style.left = rect.left + 'px';
  drop.style.top = (rect.bottom + 1) + 'px';
  drop.querySelector('#gsm-sup-filtre-liste').innerHTML = valeurs.map(v => {
    const actif = v === '(Tous)' ? !gsmSupFiltreActifs[champ] : gsmSupFiltreActifs[champ] === v;
    return `<div onclick="selFiltreGSMSup('${champ}','${v.replace(/'/g,"\\'")}')"
      style="padding:7px 12px;cursor:pointer;font-size:11px;background:${actif?'#fff8e1':''};color:${actif?'var(--o)':'#1A1A1A'};font-weight:${actif?'700':'400'}"
      onmouseover="this.style.background='#fff8e1'" onmouseout="this.style.background='${actif?'#fff8e1':''}'">${actif?'✓ ':''}${v}</div>`;
  }).join('');
  setTimeout(() => document.addEventListener('click', function h(e) {
    if (!drop.contains(e.target)) drop.style.display = 'none';
    document.removeEventListener('click', h);
  }), 50);
}

function selFiltreGSMSup(champ, val) {
  if (val === '(Tous)') delete gsmSupFiltreActifs[champ];
  else gsmSupFiltreActifs[champ] = val;
  document.getElementById('gsm-sup-filtre-drop').style.display = 'none';
  document.querySelectorAll('#gsm-sup-table2 thead th').forEach(th => {
    const m = (th.getAttribute('onclick')||'').match(/ouvrirFiltreGSMSup\('(\w+)'/);
    if (m) th.style.background = gsmSupFiltreActifs[m[1]] ? '#FFC300' : '';
  });
  filtrerGSMSup();
}

function ouvrirFiltreGSMSup(champ, th) {
  const existing = document.getElementById('gsm-sup-filtre-drop');
  if (existing) {
    const isOpen = existing.style.display !== 'none' && existing.dataset.champ === champ;
    existing.style.display = 'none';
    if (isOpen) return;
  }
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const valeurs = ['(Tous)', ...new Set(liste.map(d => d[champ]||'').filter(Boolean))].sort();
  const rect = th.getBoundingClientRect();
  const drop = document.getElementById('gsm-sup-filtre-drop');
  drop.dataset.champ = champ;
  drop.style.display = 'block';
  drop.style.left = rect.left + 'px';
  drop.style.top = (rect.bottom + 1) + 'px';
  drop.querySelector('#gsm-sup-filtre-liste').innerHTML = valeurs.map(v => {
    const actif = v === '(Tous)' ? !gsmSupFiltreActifs[champ] : gsmSupFiltreActifs[champ] === v;
    return `<div onclick="selFiltreGSMSup('${champ}','${v.replace(/'/g,"\\'")}')"
      style="padding:7px 12px;cursor:pointer;font-size:11px;background:${actif?'#fff8e1':''};color:${actif?'var(--o)':'#1A1A1A'};font-weight:${actif?'700':'400'}"
      onmouseover="this.style.background='#fff8e1'" onmouseout="this.style.background='${actif?'#fff8e1':''}'">${actif?'✓ ':''}${v}</div>`;
  }).join('');
  setTimeout(() => document.addEventListener('click', function h(e) {
    if (!drop.contains(e.target)) drop.style.display = 'none';
    document.removeEventListener('click', h);
  }), 50);
}

/* ══ EXPORT PAR PÉRIODE ══════════════════════════════════════ */
function majLabelPeriode() {
  const debut = document.getElementById('exp-date-debut')?.value;
  const fin   = document.getElementById('exp-date-fin')?.value;
  const el    = document.getElementById('exp-periode-label');
  const txt   = document.getElementById('exp-periode-txt');
  if (!el) return;
  if (debut && fin) {
    const fmtFr = v => { const p = v.split('-'); return p[2]+'/'+p[1]+'/'+p[0]; };
    el.style.display = 'block';
    const label = debut === fin
      ? 'Journée du <strong>' + fmtFr(debut) + '</strong>'
      : 'Du <strong style="color:#FFC300">' + fmtFr(debut) + '</strong> &nbsp;→&nbsp; <strong style="color:#FFC300">' + fmtFr(fin) + '</strong>';
    if (txt) txt.innerHTML = label;
    else el.innerHTML = '📅 ' + label;
  } else {
    el.style.display = 'none';
  }
}

function setPeriode(type) {
  const today = new Date();
  const fmt = d => d.toISOString().split('T')[0];
  let debut, fin;
  if (type === 'today') {
    debut = fin = fmt(today);
  } else if (type === 'week') {
    const dow = today.getDay() === 0 ? 6 : today.getDay() - 1;
    const lundi = new Date(today); lundi.setDate(today.getDate() - dow);
    const dimanche = new Date(lundi); dimanche.setDate(lundi.getDate() + 6);
    debut = fmt(lundi); fin = fmt(dimanche);
  } else if (type === 'month') {
    debut = fmt(new Date(today.getFullYear(), today.getMonth(), 1));
    fin   = fmt(new Date(today.getFullYear(), today.getMonth() + 1, 0));
  }
  document.getElementById('exp-date-debut').value = debut;
  document.getElementById('exp-date-fin').value   = fin;
  majLabelPeriode();
}

