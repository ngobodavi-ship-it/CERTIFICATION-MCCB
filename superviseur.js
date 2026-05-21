/* ══ SUPERVISEUR (depuis localStorage) ═══════════════════════ */
function chargerListeTransfert() {
  const el = document.getElementById('sup-transfert-liste');
  if (!el) return;

  // Dossiers en attente + en cours
  const liste = Object.values(dossiers).filter(d =>
    d.statut === 'en_attente' || d.statut === 'en_cours'
  ).sort((a,b) => a.created_at - b.created_at);

  if (!liste.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:12px;text-align:center;padding:12px">Aucun dossier en attente ou en cours</div>';
    return;
  }

  el.innerHTML = liste.map(d => {
    const nums = (d.numeros_all||[d.numero_mtn]||[]).join(', ') || '—';
    const isEnCours = d.statut === 'en_cours';
    const agentEnCours = d.agent_saisie ? `<span style="font-size:10px;color:#6b7280">Pris par : <strong>${d.agent_saisie}</strong></span>` : '';
    const statutBadge = isEnCours
      ? `<span style="padding:2px 8px;border-radius:8px;font-size:10px;font-weight:700;background:#fff8e1;color:#b38600">En cours</span>`
      : `<span style="padding:2px 8px;border-radius:8px;font-size:10px;font-weight:700;background:#fef3c7;color:#d97706">En attente</span>`;

    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-radius:8px;background:#f9fafb;border:1px solid var(--bd);margin-bottom:6px;gap:8px">
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;font-weight:700;color:#1A1A1A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📱 ${nums}</div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:3px">${statutBadge} ${agentEnCours}</div>
      </div>
      <button onclick="ouvrirTransfert('${d.id}')"
        style="flex-shrink:0;padding:6px 12px;border:none;border-radius:7px;background:#1A1A1A;color:#FFC300;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">
        🔀 Transférer
      </button>
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════════════
// 📅 GESTION DE LA PÉRIODE (Aujourd'hui / Hier / 7j / Ce mois)
// ═══════════════════════════════════════════════════════════════════
window._supPeriodeActive = window._supPeriodeActive || 'aujourdhui';

// Filtrer les dossiers selon la période sélectionnée
function _supFiltrerParPeriode(liste) {
  var periode = window._supPeriodeActive || 'aujourdhui';
  var now = new Date();
  var debut, fin;

  if (periode === 'aujourdhui') {
    debut = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    fin   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  } else if (periode === 'hier') {
    var hier = new Date(now);
    hier.setDate(hier.getDate() - 1);
    debut = new Date(hier.getFullYear(), hier.getMonth(), hier.getDate(), 0, 0, 0);
    fin   = new Date(hier.getFullYear(), hier.getMonth(), hier.getDate(), 23, 59, 59);
  } else if (periode === 'semaine') {
    var debutSem = new Date(now);
    debutSem.setDate(debutSem.getDate() - 6);
    debut = new Date(debutSem.getFullYear(), debutSem.getMonth(), debutSem.getDate(), 0, 0, 0);
    fin   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  } else if (periode === 'mois') {
    debut = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    fin   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  } else {
    return liste; // pas de filtre
  }

  var debutTs = debut.getTime() / 1000;
  var finTs   = fin.getTime() / 1000;
  return liste.filter(function(d) {
    if (!d.created_at) return false;
    return d.created_at >= debutTs && d.created_at <= finTs;
  });
}

// Changer de période (appelé par les boutons)
function supChangerPeriode(periode, btn) {
  window._supPeriodeActive = periode;
  // Mettre à jour l'apparence des boutons
  var btns = document.querySelectorAll('.sup-periode-btn');
  btns.forEach(function(b) {
    b.style.background = '#fff';
    b.style.color = '#1f3a68';
  });
  if (btn) {
    btn.style.background = '#1f3a68';
    btn.style.color = '#fff';
  }
  // Mettre à jour le label
  var labels = {
    'aujourdhui': "Affichage : aujourd'hui",
    'hier': "Affichage : hier",
    'semaine': "Affichage : 7 derniers jours",
    'mois': "Affichage : ce mois"
  };
  var lblEl = document.getElementById('sup-periode-label');
  if (lblEl) lblEl.textContent = labels[periode] || '';
  // Recharger les KPI
  if (typeof chargerSuperviseur === 'function') {
    chargerSuperviseur();
  }
}

// Expose globalement
window.supChangerPeriode = supChangerPeriode;

function chargerSuperviseur() {
  // 🛡 Appliquer les habilitations du superviseur (masquage des modules non autorisés)
  if (typeof appliquerHabilitationsSup === 'function') {
    appliquerHabilitationsSup();
  }
  majSupRetard();
  // 📅 Filtrer les dossiers selon la période sélectionnée
  const liste = _supFiltrerParPeriode(Object.values(dossiers));
  const tot = liste.length;
  const ok  = liste.filter(d => d.statut === 'accepte').length;
  const rej = liste.filter(d => d.statut === 'rejete').length;

  document.getElementById('k-tot').textContent = tot;
  document.getElementById('k-ok').textContent  = ok;
  document.getElementById('k-rej').textContent = rej;

  // Temps moyen
  const traites = liste.filter(d => d.heure_cloture && d.heure_reception);
  let tpsMoyen = '–';
  if (traites.length) {
    const tps = traites.map(d => {
      const parse = h => { const [hh,mm] = h.split(':'); return parseInt(hh)*60+parseInt(mm); };
      return Math.abs(parse(d.heure_cloture) - parse(d.heure_reception));
    });
    tpsMoyen = Math.round(tps.reduce((a,b)=>a+b,0)/tps.length);
  }
  document.getElementById('k-tps').textContent = tpsMoyen;

  // ═══ WAITING TIME : temps moyen d'attente en file (de création à prise en charge) ═══
  // Mesuré entre d.created_at (timestamp UNIX en secondes) et d.heure_prise (HH:MM)
  // On calcule en utilisant les minutes depuis minuit pour rester cohérent
  const waitingDossiers = liste.filter(d => d.heure_prise && d.created_at);
  let waitingMoyen = '–';
  if (waitingDossiers.length) {
    const waits = waitingDossiers.map(d => {
      // Heure de création depuis le timestamp UNIX
      const dateCreated = new Date(d.created_at * 1000);
      const hCreated = dateCreated.getHours() * 60 + dateCreated.getMinutes();
      // Heure de prise (format HH:MM)
      const [hh, mm] = d.heure_prise.split(':');
      const hPrise = parseInt(hh) * 60 + parseInt(mm);
      let diff = hPrise - hCreated;
      // Sécurité : si dépassement de minuit ou problème de timestamp
      if (diff < 0) diff = 0;
      if (diff > 1440) diff = 1440; // max 24h
      return diff;
    });
    waitingMoyen = Math.round(waits.reduce((a,b)=>a+b,0)/waits.length);
  }
  var kWait = document.getElementById('k-waiting');
  if (kWait) kWait.textContent = waitingMoyen;

  // Performance horaire : dossiers traités / nb heures travaillées aujourd'hui
  const perfH = document.getElementById('k-perf-h');
  if (perfH) {
    const traitesDuJour = liste.filter(d =>
      (d.statut === 'accepte' || d.statut === 'rejete') &&
      d.heure_reception && d.heure_cloture
    );
    if (traitesDuJour.length && tpsMoyen !== '–') {
      // Dossiers/heure = 60 / temps moyen en minutes
      const perfHoraire = tpsMoyen > 0 ? (60 / tpsMoyen).toFixed(1) : '–';
      perfH.textContent = perfHoraire;
    } else {
      perfH.textContent = '–';
    }
  }

  // Tableau agents — V30 : Taux remplacé par ⏱ Attente + ⚙ Traitement
  const parAgent = {};
  liste.forEach(d => {
    const a = d.agent_saisie || '—';
    if (!parAgent[a]) parAgent[a] = { total:0, acceptes:0, rejetes:0, waits:[], procs:[] };
    parAgent[a].total++;
    if (d.statut === 'accepte') parAgent[a].acceptes++;
    if (d.statut === 'rejete')  parAgent[a].rejetes++;
    // Calcul waiting time : created_at → heure_prise
    try {
      if (d.created_at && d.heure_prise) {
        var dC = new Date(d.created_at * 1000);
        var minC = dC.getHours() * 60 + dC.getMinutes();
        var pp = d.heure_prise.split(':');
        var minP = parseInt(pp[0], 10) * 60 + parseInt(pp[1], 10);
        var ww = minP - minC;
        if (ww >= 0 && ww < 1440) parAgent[a].waits.push(ww);
      }
    } catch(e){}
    // Calcul processing time : heure_reception → heure_cloture
    try {
      if (d.heure_reception && d.heure_cloture) {
        var pr = d.heure_reception.split(':');
        var pc = d.heure_cloture.split(':');
        var minR = parseInt(pr[0], 10) * 60 + parseInt(pr[1], 10);
        var minClo = parseInt(pc[0], 10) * 60 + parseInt(pc[1], 10);
        var pp2 = Math.abs(minClo - minR);
        if (pp2 >= 0 && pp2 < 1440) parAgent[a].procs.push(pp2);
      }
    } catch(e){}
  });
  // Helpers d'affichage
  function _fmtMoyAg(arr) {
    if (!arr || arr.length === 0) return '—';
    var s = arr.reduce(function(x,y){ return x+y; }, 0);
    var m = Math.round(s / arr.length);
    if (m < 60) return m + ' min';
    return Math.floor(m/60) + 'h ' + (m%60) + 'min';
  }
  function _colorWaitAg(moy) {
    if (moy === null || isNaN(moy)) return '#9ca3af';
    if (moy < 2) return '#16a34a';
    if (moy < 5) return '#6b7280';
    if (moy < 10) return '#f59e0b';
    return '#dc2626';
  }
  document.getElementById('tbl-agents').innerHTML = Object.entries(parAgent).map(([nom,s]) => {
    const enCours = s.total - s.acceptes - s.rejetes;
    var pres = {};
    try { pres = JSON.parse(localStorage.getItem(CLE_PRESENCE)||"{}"); } catch(e){}
    var p = pres[nom];
    var actif = p && p.lastActive && ((Date.now() - p.lastActive)/60000 < 5);
    var statutBadge = actif
      ? '<span style="background:#dcfce7;color:#16a34a;padding:3px 9px;border-radius:10px;font-size:11px;font-weight:700">🟢 Actif</span>'
      : '<span style="background:#fee2e2;color:#dc2626;padding:3px 9px;border-radius:10px;font-size:11px;font-weight:700">🔴 Inactif</span>';
    var moyW = s.waits.length > 0 ? Math.round(s.waits.reduce(function(a,b){return a+b;},0) / s.waits.length) : null;
    var colW = _colorWaitAg(moyW);
    return `<tr><td><strong>${nom}</strong></td><td>${s.total}</td>
      <td style="color:#16a34a;font-weight:700">${s.acceptes}</td>
      <td style="color:#dc2626;font-weight:700">${s.rejetes}</td>
      <td style="color:#d97706;font-weight:700">${enCours}</td>
      <td style="color:${colW};font-weight:700">${_fmtMoyAg(s.waits)}</td>
      <td style="color:#0d6efd;font-weight:700">${_fmtMoyAg(s.procs)}</td>
      <td>${statutBadge}</td></tr>`;
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:16px">Aucune donnée</td></tr>';

  // Graphiques
  const heuresRecus    = Array(24).fill(0);
  const heuresAcceptes = Array(24).fill(0);
  const heuresRejetes  = Array(24).fill(0);
  const heuresAttente  = Array(24).fill(0);
  liste.forEach(d => {
    const h = new Date(d.created_at*1000).getHours();
    heuresRecus[h]++;
    if (d.statut === 'accepte')     heuresAcceptes[h]++;
    else if (d.statut === 'rejete') heuresRejetes[h]++;
    else if (d.statut === 'en_attente') heuresAttente[h]++;
  });
  const labels = Array.from({length:15},(_,i) => (i+6)+'h');
  if (chartH) chartH.destroy();
  chartH = new Chart(document.getElementById('chart-heure'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Reçus',      data: heuresRecus.slice(6,21),    backgroundColor: '#FFC300', borderRadius: 3 },
        { label: 'Acceptés',   data: heuresAcceptes.slice(6,21), backgroundColor: '#16a34a', borderRadius: 3 },
        { label: 'Rejetés',    data: heuresRejetes.slice(6,21),  backgroundColor: '#dc2626', borderRadius: 3 },
        { label: 'En attente', data: heuresAttente.slice(6,21),  backgroundColor: '#d97706', borderRadius: 3 }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true, position: 'bottom', labels: { font: { size: 11 }, boxWidth: 12, padding: 10 } }
      },
      scales: {
        x: { ticks: { font: { size: 10 } } },
        y: { beginAtZero: true, ticks: { stepSize: 1 } }
      }
    }
  });
  if (chartP) chartP.destroy();
  chartP = new Chart(document.getElementById('chart-pie'), {
    type:'doughnut',
    data:{labels:['Acceptés','Rejetés','En cours','En attente'],datasets:[{data:[ok,rej,liste.filter(d=>d.statut==='en_cours').length,liste.filter(d=>d.statut==='en_attente').length],backgroundColor:['#16a34a','#dc2626','#FFC300','#d97706'],borderWidth:2}]},
    options:{responsive:true,plugins:{legend:{position:'bottom',labels:{font:{size:11}}}}}
  });

  // Historique messages envoyés
  const msgs = JSON.parse(localStorage.getItem(CLE_MSG) || '[]');
  const msgHist = document.getElementById('msg-hist-list');
  if (!msgHist) return; // Élément absent du DOM dans certaines vues — on sort proprement
  if (msgs.length) {
    msgHist.innerHTML = msgs.slice(0, 20).map(m => `
      <div class="msg-hist-item ${m.type}">
        <div style="font-size:18px">${m.relance ? '📩' : (m.type==='urgent'?'🚨':'📢')}</div>
        <div style="flex:1">
          ${m.relance ? `<div style="font-size:10px;font-weight:700;color:#b38600;margin-bottom:3px">📱 Relance — N° ${m.dossier_num}</div>` : ''}
          <div style="font-size:12px;font-weight:600;color:#1A1A1A">${m.texte}</div>
          <div style="font-size:10px;color:var(--muted);margin-top:2px">${m.date} à ${m.heure}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
          ${m.relance ? '<span style="font-size:9px;padding:2px 7px;border-radius:8px;background:#fff8e1;color:#b38600;font-weight:700;white-space:nowrap">RELANCE</span>' : ''}
          <span style="font-size:10px;padding:2px 8px;border-radius:8px;background:${m.type==='urgent'?'#fee2e2':'#fff8e1'};color:${m.type==='urgent'?'#dc2626':'#d97706'};font-weight:700">${m.type==='urgent'?'URGENT':'Normal'}</span>
        </div>
      </div>`).join('');
  } else {
    msgHist.innerHTML = '<div style="color:var(--muted);font-size:12px;text-align:center;padding:12px">Aucun message envoyé</div>';
  }

  // Charger aussi le tableau GROSS-ADD GSM
}

/* ══ HISTORIQUE ══════════════════════════════════════════════ */
function calcProcessingTime(d) {
  // Si on a les timestamps Unix c'est le plus précis
  if (d.created_at && d.closed_at) {
    const sec = d.closed_at - d.created_at;
    if (sec < 60) return { txt: sec + 's', cls: 'c-g' };
    const min = Math.floor(sec / 60);
    const s   = sec % 60;
    const cls = min < 5 ? 'c-g' : min < 15 ? 'c-am' : 'c-r';
    return { txt: min + 'min ' + (s > 0 ? s + 's' : ''), cls };
  }
  // Sinon on parse les heures texte
  if (d.heure_reception && d.heure_cloture) {
    const parse = h => { const [hh,mm] = h.split(':'); return parseInt(hh)*60 + parseInt(mm); };
    const diff = parse(d.heure_cloture) - parse(d.heure_reception);
    if (diff < 0) return { txt: '–', cls: '' };
    const cls = diff < 5 ? 'c-g' : diff < 15 ? 'c-am' : 'c-r';
    return { txt: diff + ' min', cls };
  }
  return { txt: '–', cls: '' };
}

function rechercherHist() {
  const q       = (document.getElementById('f-q')?.value||'').toLowerCase();
  const statut  = document.getElementById('f-statut')?.value||'';
  const agent   = (document.getElementById('f-agent')?.value||'').toLowerCase();
  const dDebut  = document.getElementById('f-date-debut')?.value;
  const dFin    = document.getElementById('f-date-fin')?.value;

  const STAT = {
    en_attente:`<span class="chip c-am">En attente</span>`,
    en_cours:`<span class="chip c-b">En cours</span>`,
    accepte:`<span class="chip c-g">Accepté</span>`,
    rejete:`<span class="chip c-r">Rejeté</span>`
  };

  // Charger TOUS les dossiers pour l'historique (pas filtré par dateFiltre)
  const tousLsDossiers = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');

  const rows = tousLsDossiers
    .filter(d => {
      if (q) {
        const nums   = (d.numeros_all||[d.numero_mtn]).join(' ').toLowerCase();
        const agWA   = (d.wa_agent||'').toLowerCase();
        const agSais = (d.agent_saisie||'').toLowerCase();
        if (!nums.includes(q) && !agWA.includes(q) && !agSais.includes(q)) return false;
      }
      if (statut && d.statut !== statut) return false;
      if (agent && !(d.wa_agent||'').toLowerCase().includes(agent) && !(d.agent_saisie||'').toLowerCase().includes(agent)) return false;
      if (dDebut) {
        const d2=new Date(d.created_at*1000); const dt=d2.getFullYear()+'-'+String(d2.getMonth()+1).padStart(2,'0')+'-'+String(d2.getDate()).padStart(2,'0');
        if (dt < dDebut) return false;
      }
      if (dFin) {
        const d2=new Date(d.created_at*1000); const dt=d2.getFullYear()+'-'+String(d2.getMonth()+1).padStart(2,'0')+'-'+String(d2.getDate()).padStart(2,'0');
        if (dt > dFin) return false;
      }
      return true;
    })
    .sort((a,b) => b.created_at - a.created_at);

  document.getElementById('hist-body').innerHTML = rows.length ? rows.map(d => {
    const imgR = d.photo_recto ? `<img class="thumb" src="${d.photo_recto}" onclick="zoomImg(this.src,event)" title="Recto CNI">` : '<span class="thumb-ph">R</span>';
    const imgV = d.photo_verso ? `<img class="thumb" src="${d.photo_verso}" onclick="zoomImg(this.src,event)" title="Verso CNI">` : '<span class="thumb-ph">V</span>';
    const imgL = d.photo_live  ? `<img class="thumb" src="${d.photo_live}"  onclick="zoomImg(this.src,event)" title="Photo live">` : '<span class="thumb-ph">L</span>';
    const pt   = calcProcessingTime(d);
    const ptHtml = pt.txt !== '–'
      ? `<span class="chip ${pt.cls}" style="font-weight:700">⏱ ${pt.txt}</span>`
      : `<span style="color:#9ca3af">–</span>`;
    // Chercher le coach dans les lignes GSM correspondantes
    const listeGSM = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
    const numsMTN = (d.numeros_all || [d.numero_mtn]).map(n => (n||'').trim());
    const ligneGSM = listeGSM.find(g =>
      numsMTN.some(n => n && (g.numero||'').trim() === n) &&
      (g.agent_ctrl||'').trim() === (d.agent_saisie||'').trim()
    );
    const coachMobile = (ligneGSM && ligneGSM.coach) ? ligneGSM.coach : '—';

    return `<tr>
      <td><strong>${d.id}</strong></td>
      <td><strong>${(d.numeros_all||[d.numero_mtn]).join(' / ')}</strong></td>
      <td>${d.heure_reception}</td>
      <td>${d.heure_cloture || '<span style="color:#9ca3af">En cours</span>'}</td>
      <td><strong style="color:#b38600">${coachMobile}</strong></td>
      <td>${d.wa_agent||'—'}</td>
      <td>${d.agent_saisie ? `<strong style="color:#b38600">${d.agent_saisie}</strong>` : '<span style="color:#9ca3af">—</span>'}</td>
      <td>${STAT[d.statut]||d.statut}</td>
      <td>${ptHtml}</td>
      <td style="display:flex;gap:3px;align-items:center">${imgR}${imgV}${imgL}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:24px">Aucun résultat</td></tr>';
}

function resetFiltresHist() {
  document.getElementById('f-q').value = '';
  document.getElementById('f-statut').value = '';
  document.getElementById('f-agent').value = '';
  document.getElementById('f-date-debut').value = '';
  document.getElementById('f-date-fin').value = '';
  rechercherHist();
}

/* ══ UTILITAIRES ══════════════════════════════════════════════ */
function zoomImg(src, e) {
  e.stopPropagation();
  document.getElementById('lb-img').src = src;
  document.getElementById('lb').classList.add('open');
}
function fermerLB() { document.getElementById('lb').classList.remove('open'); }

function toast(msg, type='') {
  const el = document.createElement('div');
  el.className = 'toast ' + (type==='ok'?'ok':type==='er'?'er':'');
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function viderDossiersWrapper() {
  ouvrirAdminConfirm('vider_traites');
}
function viderDossiers() {
  const liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const filtres = liste.filter(d => d.statut === 'en_attente' || d.statut === 'en_cours');
  // Aussi retirer les photos des dossiers traités pour libérer de la place
  localStorage.setItem(CLE_DOSSIERS, JSON.stringify(filtres));
  dossiers = {};
  filtres.forEach(d => dossiers[d.id] = d);
  rendreTout();
  majStats();
  toast('Dossiers traités supprimés ✓', 'ok');
}

