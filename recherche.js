/* ══ RECHERCHE SUPERVISEUR ════════════════════════════════════ */
function rechercherSup(q) {
  const resDiv   = document.getElementById('sup-search-results');
  const tbody    = document.getElementById('sup-search-tbody');
  const countEl  = document.getElementById('sup-search-count');
  if (!resDiv || !tbody) return;

  const r = (q || '').toLowerCase().trim();
  if (!r) {
    resDiv.style.display = 'none';
    if (countEl) countEl.textContent = '';
    return;
  }

  const STAT = {
    en_attente: '<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:#fef9c3;color:#854d0e">En attente</span>',
    en_cours:   '<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:#fff8e1;color:#b38600">En cours</span>',
    accepte:    '<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:#dcfce7;color:#166534">Accepté</span>',
    rejete:     '<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:#fee2e2;color:#991b1b">Rejeté</span>'
  };

  const tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const resultats = tous.filter(d => {
    const nums   = (d.numeros_all || [d.numero_mtn]).join(' ').toLowerCase();
    const agWA   = (d.wa_agent || '').toLowerCase();
    const agSais = (d.agent_saisie || '').toLowerCase();
    return nums.includes(r) || agWA.includes(r) || agSais.includes(r);
  }).sort((a, b) => b.created_at - a.created_at).slice(0, 50);

  if (countEl) countEl.textContent = resultats.length + ' résultat(s)';

  if (!resultats.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--muted)">Aucun résultat pour <strong>' + q + '</strong></td></tr>';
  } else {
    tbody.innerHTML = resultats.map(d => {
      const date = d.created_at ? new Date(d.created_at * 1000).toLocaleDateString('fr-FR') : '–';
      const nums = (d.numeros_all || [d.numero_mtn]).join(' / ');
      // Surligner le terme recherché
      const hl = txt => txt ? txt.replace(new RegExp('(' + r.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + ')', 'gi'), '<mark style="background:#fff8e1;padding:0 2px;border-radius:2px">$1</mark>') : '–';
      return `<tr style="border-bottom:1px solid var(--bd)" onmouseover="this.style.background='#fafafa'" onmouseout="this.style.background=''">
        <td style="padding:7px 12px;font-size:11px;color:var(--muted)">${d.id}</td>
        <td style="padding:7px 12px;font-weight:700">${hl(nums)}</td>
        <td style="padding:7px 12px">${hl(d.wa_agent || '–')}</td>
        <td style="padding:7px 12px;color:#b38600;font-weight:600">${hl(d.agent_saisie || '–')}</td>
        <td style="padding:7px 12px;font-size:11px;color:var(--muted)">${date}</td>
        <td style="padding:7px 12px">${STAT[d.statut] || d.statut}</td>
      </tr>`;
    }).join('');
  }
  resDiv.style.display = 'block';
}



function switchEffTab(tab) {
  ['jour','day','semaine'].forEach(t => {
    const vue = document.getElementById('eff-vue-'+t);
    const btn = document.getElementById('eff-tab-'+t);
    if (!vue || !btn) return;
    if (t === tab) {
      vue.style.display = 'block';
      btn.style.background = '#1A1A1A';
      btn.style.color = '#fff';
    } else {
      vue.style.display = 'none';
      btn.style.background = 'transparent';
      btn.style.color = '#6b7280';
    }
  });
  // Vue jour utilise overflow:auto
  const vJour = document.getElementById('eff-vue-jour');
  if (vJour && tab === 'jour') vJour.style.display = 'block';
}

/* ── Par jour de la semaine ─────────────────────────────────── */
function fluxRenderParJour(liste, capAgent, nbAgents) {
  const JOURS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  const today = new Date();
  const todayDow = (today.getDay() + 6) % 7; // 0=lun

  // Calculer volume total et pic par jour de semaine sur l'historique
  const totaux = Array(7).fill(0);
  const cnts   = Array(7).fill(0);
  const parHeure = Array.from({length:7}, () => Array(24).fill(0));

  const todayStr = today.toISOString().split('T')[0];
  liste.forEach(d => {
    if (!d.created_at) return;
    const dt = new Date(d.created_at * 1000);
    const ds = dt.toISOString().split('T')[0];
    if (ds >= todayStr) return; // exclure aujourd'hui (incomplet)
    const dow = (dt.getDay() + 6) % 7;
    totaux[dow] += 1;
    parHeure[dow][dt.getHours()]++;
  });

  // Compter le nombre de chaque jour de semaine dans l'historique
  const dates = new Set(liste.filter(d=>d.created_at).map(d=>new Date(d.created_at*1000).toISOString().split('T')[0]).filter(d=>d<todayStr));
  dates.forEach(ds => { const dt=new Date(ds); cnts[(dt.getDay()+6)%7]++; });

  const maxVol = Math.max(...totaux.map((t,i) => cnts[i]>0 ? t/cnts[i] : 0), 1);
  const NIV = [{s:0,l:'Léger',c:'#16a34a',bg:'#dcfce7'},{s:10,l:'Modéré',c:'#FFC300',bg:'#fff8e1'},{s:25,l:'Chargé',c:'#d97706',bg:'#fef9c3'},{s:45,l:'Intense',c:'#dc2626',bg:'#fee2e2'}];
  const getNiv = v => [...NIV].reverse().find(n=>v>=n.s)||NIV[0];
  const PROFILS = ['Journée standard','Démarrage actif','Milieu de semaine','Fin de semaine','Pic semaine','Activité modérée','Journée creuse'];

  const tb = document.getElementById('flux-tbody-day');
  if (!tb) return;

  tb.innerHTML = JOURS.map((jour, dow) => {
    const moy   = cnts[dow] > 0 ? +(totaux[dow]/cnts[dow]).toFixed(1) : 0;
    const agMin = Math.max(1, Math.ceil(moy / (capAgent * 8))); // 8h de shift
    const agOpt = Math.max(agMin, Math.ceil(moy / (capAgent * 8 * 0.8)));
    const bp    = Math.round((moy / maxVol) * 100);
    const niv   = getNiv(moy);
    const isToday = dow === todayDow;

    // Pic horaire du jour
    const heures = parHeure[dow];
    const picH   = heures.indexOf(Math.max(...heures));
    const picVal = cnts[dow]>0 ? Math.round(heures[picH]/cnts[dow]) : 0;

    // Profil automatique
    let profil = '';
    if (moy === 0)          profil = '⬜ Pas de données';
    else if (dow === 6)     profil = '🌙 Activité réduite';
    else if (dow === 5)     profil = '📉 Samedi — flux faible';
    else if (moy >= maxVol*0.85) profil = '🔥 Jour de pic';
    else if (moy >= maxVol*0.6)  profil = '⚡ Jour chargé';
    else                         profil = '✅ Journée normale';

    const bgRow = isToday ? '#fff8e1' : '';
    const borderL = isToday ? '3px solid #FFC300' : '3px solid transparent';

    return `<tr style="background:${bgRow};border-left:${borderL}">
      <td style="padding:8px 12px;font-weight:${isToday?800:600};color:${isToday?'#FFC300':'#1A1A1A'}">
        ${jour}${isToday ? ' <span style="font-size:9px;background:#FFC300;color:#1A1A1A;border-radius:5px;padding:1px 6px;margin-left:4px">● AUJOURD\'HUI</span>' : ''}
      </td>
      <td style="padding:8px 12px;text-align:center">
        <div style="display:flex;align-items:center;gap:6px;justify-content:center">
          <div style="width:60px;height:5px;background:#f0f0f0;border-radius:3px;overflow:hidden">
            <div style="height:100%;width:${bp}%;background:${niv.c};border-radius:3px"></div>
          </div>
          <strong style="color:${niv.c}">${moy>0?moy:'–'}</strong>
        </div>
      </td>
      <td style="padding:8px 12px;text-align:center;color:#6b7280">${picVal>0?picH+'h (~'+picVal+')':'–'}</td>
      <td style="padding:8px 12px;text-align:center;color:#6b7280;font-weight:600">${moy>0?agMin:'–'}</td>
      <td style="padding:8px 12px;text-align:center;font-weight:800;font-size:14px;color:#1A1A1A">${moy>0?agOpt:'–'}</td>
      <td style="padding:8px 12px">
        <span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:8px;background:${niv.bg};color:${niv.c}">${niv.l}</span>
      </td>
      <td style="padding:8px 12px;font-size:11px;color:#374151">${profil}</td>
    </tr>`;
  }).join('');
}

/* ── Par semaine (5 dernières semaines) ─────────────────────── */
function fluxRenderParSemaine(liste, capAgent, nbAgents) {
  // Calculer le lundi de la semaine courante
  const today   = new Date();
  const dowToday = (today.getDay() + 6) % 7; // 0=lun
  const lundiCourant = new Date(today);
  lundiCourant.setDate(today.getDate() - dowToday);
  lundiCourant.setHours(0,0,0,0);

  const semaines = [];
  for (let s = 0; s < 5; s++) {
    const lundi  = new Date(lundiCourant);
    lundi.setDate(lundiCourant.getDate() - s * 7);
    const dimanche = new Date(lundi);
    dimanche.setDate(lundi.getDate() + 6);
    semaines.push({ lundi, dimanche, isCurrent: s === 0 });
  }

  // Calculer le volume par semaine
  const data = semaines.map(({lundi, dimanche, isCurrent}) => {
    const lundiStr   = lundi.toISOString().split('T')[0];
    const dimStr     = dimanche.toISOString().split('T')[0];
    const dossiersSem = liste.filter(d => {
      if (!d.created_at) return false;
      const ds = new Date(d.created_at*1000).toISOString().split('T')[0];
      return ds >= lundiStr && ds <= dimStr;
    });

    // Volume par jour dans la semaine
    const parJour = {};
    dossiersSem.forEach(d => {
      const ds = new Date(d.created_at*1000).toISOString().split('T')[0];
      parJour[ds] = (parJour[ds]||0) + 1;
    });
    const vols = Object.values(parJour);
    const total  = dossiersSem.length;
    const nbJours = Object.keys(parJour).length || 1;
    const moyJour = +(total / nbJours).toFixed(1);
    const picJour = vols.length ? Math.max(...vols) : 0;

    // Agents
    const agMin = Math.max(1, Math.ceil(moyJour / (capAgent * 8)));
    const agOpt = Math.max(agMin, Math.ceil(moyJour / (capAgent * 8 * 0.8)));

    // Label semaine
    const fmt = d => (d.getDate()+'/'+(d.getMonth()+1));
    const label = isCurrent ? 'Semaine actuelle' : 'S-'+(semaines.indexOf(semaines.find(s=>s.lundi===lundi)));
    const periode = fmt(lundi)+' – '+fmt(dimanche);

    return { label, periode, total, moyJour, picJour, agMin, agOpt, isCurrent, lundi, nbJours };
  });

  // Calcul tendance vs semaine précédente
  const tb = document.getElementById('flux-tbody-semaine');
  if (!tb) return;

  const NIV = [{s:0,l:'Faible',c:'#16a34a',bg:'#dcfce7'},{s:50,l:'Normale',c:'#FFC300',bg:'#fff8e1'},{s:150,l:'Chargée',c:'#d97706',bg:'#fef9c3'},{s:300,l:'Intense',c:'#dc2626',bg:'#fee2e2'}];
  const getNiv = v => [...NIV].reverse().find(n=>v>=n.s)||NIV[0];

  tb.innerHTML = data.map((sem, idx) => {
    const prev = data[idx+1];
    const vsS1 = prev && prev.total > 0
      ? Math.round(((sem.total - prev.total) / prev.total) * 100)
      : null;
    const vsIco  = vsS1===null ? '–' : vsS1>10 ? '📈 +'+vsS1+'%' : vsS1<-10 ? '📉 '+vsS1+'%' : '→ stable';
    const vsCol  = vsS1===null ? '#6b7280' : vsS1>10 ? '#dc2626' : vsS1<-10 ? '#16a34a' : '#6b7280';
    const niv    = getNiv(sem.total);
    const bgRow  = sem.isCurrent ? '#fff8e1' : idx%2===0 ? '#fafafa' : '#fff';
    const borderL = sem.isCurrent ? '3px solid #FFC300' : '3px solid transparent';

    // Recommandation textuelle
    let reco = '';
    if (sem.total === 0)              reco = 'Pas de données pour cette semaine';
    else if (vsS1 !== null && vsS1 > 20)  reco = 'Flux en forte hausse — renforcer l\'équipe';
    else if (vsS1 !== null && vsS1 < -20) reco = 'Flux en baisse — possible rotation/formation';
    else if (sem.agOpt > nbAgents)    reco = 'Prévoir '+( sem.agOpt-nbAgents)+' agent(s) supplémentaire(s)';
    else if (sem.agOpt < nbAgents-2)  reco = 'Effectif surdimensionné — optimiser les plannings';
    else                              reco = 'Effectif adapté — maintenir la configuration';

    const sLabel = idx === 0 ? 'Semaine actuelle ●' : idx === 1 ? 'Semaine S-1' : 'Semaine S-'+idx;

    return `<tr style="background:${bgRow};border-left:${borderL}">
      <td style="padding:8px 12px;font-weight:${sem.isCurrent?800:600};color:${sem.isCurrent?'#FFC300':'#1A1A1A'}">
        <div style="font-weight:700">${sLabel}</div>
        <div style="font-size:10px;color:var(--muted);margin-top:2px">${sem.periode}</div>
      </td>
      <td style="padding:8px 12px;text-align:center">
        <strong style="font-size:15px;color:${niv.c}">${sem.total}</strong>
        <div style="font-size:9px;color:var(--muted)">${sem.nbJours}j actifs</div>
      </td>
      <td style="padding:8px 12px;text-align:center;font-weight:600;color:#1A1A1A">${sem.moyJour>0?sem.moyJour:'–'}</td>
      <td style="padding:8px 12px;text-align:center">
        <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:8px;background:${niv.bg};color:${niv.c}">${sem.picJour>0?sem.picJour:'–'}</span>
      </td>
      <td style="padding:8px 12px;text-align:center;color:#6b7280;font-weight:600">${sem.total>0?sem.agMin:'–'}</td>
      <td style="padding:8px 12px;text-align:center;font-weight:800;font-size:14px;color:#1A1A1A">${sem.total>0?sem.agOpt:'–'}</td>
      <td style="padding:8px 12px;text-align:center;font-weight:700;color:${vsCol}">${vsIco}</td>
      <td style="padding:8px 12px;font-size:11px;color:#374151">${reco}</td>
    </tr>`;
  }).join('');

  // Résumé semaine courante
  const cur = data[0];
  const resume = document.getElementById('flux-semaine-resume');
  const resumeTxt = document.getElementById('flux-semaine-resume-txt');
  if (resume && resumeTxt && cur.total > 0) {
    const prev = data[1];
    const trend = prev && prev.total > 0 ? Math.round(((cur.total-prev.total)/prev.total)*100) : null;
    const trendTxt = trend===null ? '' : trend>0 ? ` (↑ +${trend}% vs semaine précédente)` : trend<0 ? ` (↓ ${trend}% vs semaine précédente)` : ' (stable vs semaine précédente)';
    resumeTxt.innerHTML = `
      <span style="display:inline-block;margin-right:16px">📦 <strong>${cur.total}</strong> dossiers traités${trendTxt}</span><br>
      <span style="display:inline-block;margin-right:16px;margin-top:4px">📅 Moyenne : <strong>${cur.moyJour}/jour</strong> sur ${cur.nbJours} jour(s)</span>
      <span style="display:inline-block;margin-right:16px">🔝 Pic journalier : <strong>${cur.picJour}</strong></span><br>
      <span style="display:inline-block;margin-top:4px">👥 Effectif recommandé : <strong>${cur.agMin} min</strong> — <strong>${cur.agOpt} optimal</strong> pour cette semaine</span>
    `;
    resume.style.display = 'block';
  } else if (resume) {
    resume.style.display = 'none';
  }
}

let chartFluxHisto = null;
let fluxPeriodeJours = 7;

function fluxGetHistorique() {
  return JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
}
function fluxVolParHeure(liste, dateStr) {
  const h = Array(24).fill(0);
  liste.forEach(d => {
    if (!d.created_at) return;
    const dt = new Date(d.created_at * 1000);
    if (dt.toISOString().split('T')[0] === dateStr) h[dt.getHours()]++;
  });
  return h;
}
function fluxMoyenneH(liste, nbJours) {
  const today = _dateLocale();
  const dates = [...new Set(
    liste.map(d => d.created_at ? new Date(d.created_at*1000).toISOString().split('T')[0] : null)
         .filter(d => d && d < today)
  )].sort().slice(-nbJours);
  const somme = Array(24).fill(0), cnt = Array(24).fill(0);
  dates.forEach(date => {
    fluxVolParHeure(liste, date).forEach((v, h) => { somme[h] += v; cnt[h]++; });
  });
  return { moyennes: somme.map((s,h) => cnt[h] ? +(s/cnt[h]).toFixed(2) : 0), nbJours: dates.length };
}
function fluxTendance(liste, nbJours) {
  const today = _dateLocale();
  const dates = [...new Set(
    liste.map(d => d.created_at ? new Date(d.created_at*1000).toISOString().split('T')[0] : null)
         .filter(d => d && d < today)
  )].sort().slice(-nbJours);
  if (dates.length < 3) return { pente:0, pct:0 };
  const vols = dates.map(date => fluxVolParHeure(liste, date).reduce((s,v)=>s+v,0));
  const n = vols.length, meanX=(n-1)/2, meanY=vols.reduce((s,v)=>s+v,0)/n;
  let num=0, den=0;
  vols.forEach((y,x) => { num+=(x-meanX)*(y-meanY); den+=(x-meanX)**2; });
  const pente = den ? num/den : 0;
  return { pente:+pente.toFixed(2), pct: meanY>0 ? Math.round((pente/meanY)*100) : 0 };
}
function fluxAgentsActifs() {
  try {
    const p = JSON.parse(localStorage.getItem('mcc_presence') || '{}');
    const now = Date.now(), cut = 45000;
    return Object.values(p).filter(a => a.statut==='online' && (now-(a.ts||0))<cut).length;
  } catch(e) { return 0; }
}
function fluxCapAgent(liste) {
  const t = liste.filter(d => d.created_at && d.closed_at && d.closed_at > d.created_at);
  if (!t.length) return 10;
  const moy = t.reduce((s,d) => s+(d.closed_at-d.created_at), 0) / t.length;
  return Math.min(Math.max(Math.round(3600/moy), 3), 30);
}
function fluxPrev(moyH, tendance, h) {
  const base = moyH[h] || 0;
  const f = 1 + Math.max(-0.5, Math.min(1, tendance.pct/100));
  return Math.max(0, Math.round(base * f));
}
function fluxConfiance(nbJ) {
  if (nbJ>=14) return {label:'Élevée ✓', c:'#16a34a', bg:'#dcfce7'};
  if (nbJ>=7)  return {label:'Bonne',    c:'#FFC300', bg:'#fff8e1'};
  if (nbJ>=3)  return {label:'Faible',   c:'#d97706', bg:'#fef9c3'};
  return              {label:'Insuffisante', c:'#dc2626', bg:'#fee2e2'};
}
function setFluxPeriode(n) {
  fluxPeriodeJours = n;
  ['7','14','30'].forEach(v => {
    const b = document.getElementById('fbtn-'+v);
    if (b) { b.style.background = v==n?'#1A1A1A':'#fff'; b.style.color = v==n?'#fff':'#6b7280'; }
  });
  chargerFlux();
}
function chargerFlux() {
  const now = new Date(), todayStr = now.toISOString().split('T')[0], hNow = now.getHours();
  const liste = fluxGetHistorique();
  const upd = document.getElementById('flux-last-update');
  if (upd) upd.textContent = 'Mise à jour : ' + now.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});

  const auj = liste.filter(d => d.created_at && new Date(d.created_at*1000).toISOString().split('T')[0]===todayStr);
  const enAttente = auj.filter(d=>d.statut==='en_attente').length;
  const enCours   = auj.filter(d=>d.statut==='en_cours').length;
  const il1h = Date.now()/1000 - 3600;
  const fluxH = liste.filter(d=>d.created_at && d.created_at>il1h).length;
  const nbAgents = Math.max(fluxAgentsActifs(),1);
  const capAgent = fluxCapAgent(liste);
  const capTotale = nbAgents * capAgent;
  const charge = enAttente + enCours;
  const satPct = capTotale>0 ? Math.round((charge/capTotale)*100) : 0;

  const se = id => document.getElementById(id);
  if(se('fkpi-entrant'))  se('fkpi-entrant').textContent  = fluxH;
  if(se('fkpi-cours'))    se('fkpi-cours').textContent    = enCours;
  if(se('fkpi-attente'))  se('fkpi-attente').textContent  = enAttente;
  if(se('fkpi-capacite')) se('fkpi-capacite').textContent = capTotale;
  if(se('fkpi-saturation')) se('fkpi-saturation').textContent = satPct+'%';
  if(se('flux-agents-actifs')) se('flux-agents-actifs').textContent = nbAgents+' agent'+(nbAgents>1?'s':'')+' actif'+(nbAgents>1?'s':'');

  const satCard = se('fkpi-sat-card'), satEl = se('fkpi-saturation');
  if (satCard && satEl) {
    const [sc,sb,sbo] = satPct>=90?['#dc2626','#fff8e1','#dc2626']:satPct>=70?['#d97706','#fff8e1','#d97706']:['#16a34a','#f0fdf4','#16a34a'];
    satEl.style.color=sc; satCard.style.borderTop='3px solid '+sbo; satCard.style.background=sb;
  }

  const alerteEl = se('flux-alerte');
  const agentsNec = Math.max(1, Math.ceil(charge/Math.max(capAgent,1)));
  if(se('flux-agents-rec')) se('flux-agents-rec').textContent = Math.max(agentsNec,nbAgents);
  if (alerteEl) {
    if (satPct>=90||enAttente>15) {
      alerteEl.style.cssText='display:flex;background:#fef2f2;border:1.5px solid #fca5a5;border-radius:10px;padding:13px 16px;margin-bottom:14px;align-items:center;gap:12px';
      if(se('flux-alerte-ico')) se('flux-alerte-ico').textContent='🚨';
      if(se('flux-alerte-titre')) se('flux-alerte-titre').innerHTML='<span style="color:#dc2626">Saturation critique — Renfort immédiat</span>';
      if(se('flux-alerte-msg')) se('flux-alerte-msg').textContent="File d'attente : "+enAttente+" dossiers. Saturation à "+satPct+"%. Mobilisez au moins "+Math.max(agentsNec,nbAgents)+" agents.";
    } else if (satPct>=65||enAttente>8) {
      alerteEl.style.cssText='display:flex;background:#fff8e1;border:1.5px solid #FFC300;border-radius:10px;padding:13px 16px;margin-bottom:14px;align-items:center;gap:12px';
      if(se('flux-alerte-ico')) se('flux-alerte-ico').textContent='⚠️';
      if(se('flux-alerte-titre')) se('flux-alerte-titre').innerHTML='<span style="color:#d97706">Flux tendu — Surveiller</span>';
      if(se('flux-alerte-msg')) se('flux-alerte-msg').textContent='Saturation à '+satPct+'%. Si la cadence continue, prévoir un agent supplémentaire.';
    } else {
      alerteEl.style.display='none';
    }
  }

  const {moyennes:moyH, nbJours:nbJ} = fluxMoyenneH(liste, fluxPeriodeJours);
  const tendance = fluxTendance(liste, fluxPeriodeJours);
  const conf = fluxConfiance(nbJ);
  if(se('flux-base-hist')) se('flux-base-hist').textContent = nbJ+"j d'historique";
  if(se('flux-confiance-badge')) { se('flux-confiance-badge').textContent='Confiance : '+conf.label; se('flux-confiance-badge').style.background=conf.bg; se('flux-confiance-badge').style.color=conf.c; }

  const NIVEAUX=[{s:0,l:'Faible',c:'#16a34a',bg:'#dcfce7'},{s:5,l:'Modéré',c:'#FFC300',bg:'#fff8e1'},{s:12,l:'Élevé',c:'#d97706',bg:'#fef9c3'},{s:20,l:'Critique',c:'#dc2626',bg:'#fee2e2'}];
  const getNiv = v => [...NIVEAUX].reverse().find(n=>v>=n.s)||NIVEAUX[0];

  const prev4hEl = se('flux-prev4h');
  if (prev4hEl) {
    let h4='';
    for(let i=1;i<=4;i++){
      const h=(hNow+i)%24, p=fluxPrev(moyH,tendance,h), hist=Math.round(moyH[h]);
      const niv=getNiv(p), agMin=Math.max(1,Math.ceil(p/Math.max(capAgent,1)));
      const diff=hist>0?Math.round(((p-hist)/hist)*100):0;
      const dt=diff>10?'↑ +'+diff+'%':diff<-10?'↓ '+diff+'%':'→ stable';
      const dc=diff>10?'#dc2626':diff<-10?'#16a34a':'#9ca3af';
      h4+=`<div style="border:1.5px solid ${niv.c};border-radius:10px;padding:10px 6px;text-align:center;background:${niv.bg}">
        <div style="font-size:12px;font-weight:700;color:#1A1A1A;margin-bottom:5px">${h}h00</div>
        <div style="font-size:26px;font-weight:900;color:${niv.c};line-height:1">${p}</div>
        <div style="font-size:9px;color:var(--muted);margin-top:2px">dossiers</div>
        <div style="font-size:9px;font-weight:700;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.07);color:${niv.c};margin-top:5px">${niv.l}</div>
        <div style="font-size:10px;font-weight:600;color:${dc};margin-top:3px">${dt}</div>
        <div style="font-size:9px;color:#6b7280;margin-top:4px;border-top:1px solid rgba(0,0,0,.08);padding-top:4px">👤 ${agMin} min</div>
      </div>`;
    }
    prev4hEl.innerHTML=h4;
  }

  let picH=8,picV=0;
  for(let h=6;h<=21;h++){const v=fluxPrev(moyH,tendance,h);if(v>picV){picV=v;picH=h;}}
  if(se('flux-pic-heure')) se('flux-pic-heure').textContent=picH+'h – '+(picH+1)+'h';
  if(se('flux-pic-vol'))   se('flux-pic-vol').textContent='~'+picV+' dossiers attendus';

  const dejaVus=auj.length;
  const restantPrev=Array.from({length:Math.max(0,21-hNow-1)},(_,i)=>fluxPrev(moyH,tendance,hNow+1+i)).reduce((s,v)=>s+v,0);
  if(se('flux-fin-jour')) se('flux-fin-jour').textContent='~'+(dejaVus+restantPrev)+' dossiers';
  if(se('flux-fin-sub'))  se('flux-fin-sub').textContent=dejaVus+' reçus + ~'+restantPrev+' prévus';

  const insightsEl=se('flux-insights');
  if(insightsEl){
    const ins=[];
    const tPct=tendance.pct;
    if(Math.abs(tPct)>=5){
      const ico=tPct>0?'📈':'📉',col=tPct>20?'#dc2626':tPct>0?'#d97706':'#16a34a';
      ins.push({ico,col,txt:'Tendance <strong>'+(tPct>0?'+':'')+tPct+'%</strong> sur '+nbJ+' jours.'});
    }
    let creuxH=8,creuxV=Infinity;
    for(let h=8;h<=18;h++){const v=Math.round(moyH[h]);if(v<creuxV){creuxV=v;creuxH=h;}}
    ins.push({ico:'💤',col:'#6b7280',txt:'Creux à <strong>'+creuxH+'h</strong> (~'+creuxV+' dossiers). Idéal pour pauses.'});
    const cov=Math.round((nbAgents/Math.max(1,Math.ceil(picV/capAgent)))*100);
    if(cov<80) ins.push({ico:'⚡',col:'#dc2626',txt:'Couverture <strong>'+cov+'%</strong> au pic — '+(Math.ceil(picV/capAgent)-nbAgents)+' agent(s) manquant(s).'});
    else       ins.push({ico:'✅',col:'#16a34a',txt:'Couverture <strong>'+cov+'%</strong> au pic prévu de '+picH+'h.'});
    insightsEl.innerHTML=ins.map(i=>`<div style="display:flex;align-items:flex-start;gap:8px;padding:7px 10px;border-radius:7px;background:rgba(0,0,0,.03)"><span style="font-size:14px;flex-shrink:0">${i.ico}</span><span style="font-size:11px;color:#1A1A1A;line-height:1.5">${i.txt}</span></div>`).join('');
  }

  // Courbe historique
  const labels=[],dataR=[],dataMoy=[],dataPrev=[];
  const moyTot=Math.round(moyH.reduce((s,v)=>s+v,0));
  for(let i=fluxPeriodeJours-1;i>=0;i--){
    const d=new Date();d.setDate(d.getDate()-i);
    const ds=d.toISOString().split('T')[0];
    labels.push(d.getDate()+'/'+(d.getMonth()+1));
    dataR.push(fluxVolParHeure(liste,ds).reduce((s,v)=>s+v,0));
    dataMoy.push(moyTot);
    dataPrev.push(null);
  }
  const dem=new Date();dem.setDate(dem.getDate()+1);
  const prevDem=Array.from({length:16},(_,i)=>fluxPrev(moyH,tendance,6+i)).reduce((s,v)=>s+v,0);
  labels.push(dem.getDate()+'/'+(dem.getMonth()+1)+' ★');
  dataR.push(null);dataMoy.push(null);dataPrev.push(prevDem);

  if(chartFluxHisto) chartFluxHisto.destroy();
  const ctx=document.getElementById('chart-flux-histo');
  if(ctx){
    chartFluxHisto=new Chart(ctx,{
      type:'line',
      data:{labels,datasets:[
        {label:'Volume réel',data:dataR,borderColor:'#FFC300',backgroundColor:'rgba(255,195,0,.12)',borderWidth:2.5,pointRadius:4,pointBackgroundColor:'#FFC300',fill:true,tension:0.35,spanGaps:true},
        {label:'Moyenne',data:dataMoy,borderColor:'#FFC300',borderWidth:1.5,borderDash:[5,4],pointRadius:0,fill:false,tension:0,spanGaps:true},
        {label:'Prévision J+1',data:dataPrev,borderColor:'#FFC300',backgroundColor:'rgba(255,195,0,.15)',borderWidth:2,pointRadius:6,pointBackgroundColor:'#FFC300',fill:false,tension:0,spanGaps:true}
      ]},
      options:{responsive:true,plugins:{legend:{position:'bottom',labels:{font:{size:11},boxWidth:12,padding:10}},tooltip:{mode:'index',intersect:false}},scales:{x:{ticks:{font:{size:10}}},y:{beginAtZero:true,ticks:{font:{size:10}}}}}
    });
  }

  // Heatmap
  const jours=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
  const tranches=[6,8,10,12,14,16,18,20];
  const today=new Date().toISOString().split('T')[0];
  const mat=Array.from({length:7},()=>Array(tranches.length).fill(0));
  const cntM=Array.from({length:7},()=>Array(tranches.length).fill(0));
  liste.forEach(d=>{
    if(!d.created_at)return;
    const dt=new Date(d.created_at*1000),ds=dt.toISOString().split('T')[0];
    if(ds>=today)return;
    const dow=(dt.getDay()+6)%7,h=dt.getHours();
    const ti=tranches.findIndex((t,i)=>h>=t&&(i===tranches.length-1||h<tranches[i+1]));
    if(ti>=0){mat[dow][ti]++;cntM[dow][ti]++;}
  });
  let maxV=1;mat.forEach(r=>r.forEach(v=>{if(v>maxV)maxV=v;}));
  const heatEl=se('flux-heatmap');
  if(heatEl){
    let hh=`<div style="display:inline-block;min-width:100%">`;
    hh+=`<div style="display:flex"><div style="width:36px"></div>`;
    tranches.forEach(t=>{hh+=`<div style="width:54px;text-align:center;font-size:10px;font-weight:700;color:var(--muted);padding-bottom:4px">${t}h</div>`;});
    hh+=`</div>`;
    mat.forEach((row,di)=>{
      hh+=`<div style="display:flex;align-items:center"><div style="width:36px;font-size:10px;font-weight:700;color:#1A1A1A">${jours[di]}</div>`;
      row.forEach((v,ti)=>{
        const norm=v/maxV,alpha=0.08+norm*0.85,bg=`rgba(255,195,0,${alpha.toFixed(2)})`,tc=norm>0.6?'#fff':'#1A1A1A';
        const val=nbJ>0?Math.round(v/nbJ):0;
        hh+=`<div style="width:54px;height:30px;background:${bg};border:1px solid rgba(255,255,255,.5);display:flex;align-items:center;justify-content:center;font-weight:700;color:${tc};font-size:11px;border-radius:2px" title="${jours[di]} ${tranches[ti]}h : ~${val}/j">${val||'·'}</div>`;
      });
      hh+=`</div>`;
    });
    hh+=`</div>`;
    heatEl.innerHTML=hh;
  }

  // Tableau effectif journée (tranches 2h)
  const tranchesEff=[[6,8],[8,10],[10,12],[12,14],[14,16],[16,18],[18,20],[20,22]];
  const maxF=Math.max(...tranchesEff.map(([a,b])=>Array.from({length:b-a},(_,i)=>fluxPrev(moyH,tendance,a+i)).reduce((s,v)=>s+v,0)),1);
  const tbEff=se('flux-tbody-effectif');
  if(tbEff){
    tbEff.innerHTML=tranchesEff.map(([debut,fin])=>{
      const fp=Array.from({length:fin-debut},(_,i)=>fluxPrev(moyH,tendance,debut+i)).reduce((s,v)=>s+v,0);
      const agMin=Math.max(1,Math.ceil(fp/(capAgent*(fin-debut))));
      const agOpt=Math.max(agMin,Math.ceil(fp/(capAgent*(fin-debut)*0.8)));
      const bp=Math.round((fp/maxF)*100);
      const NIV=[{s:0,l:'Faible',c:'#16a34a',bg:'#dcfce7'},{s:8,l:'Modéré',c:'#FFC300',bg:'#fff8e1'},{s:20,l:'Élevé',c:'#d97706',bg:'#fef9c3'},{s:35,l:'Critique',c:'#dc2626',bg:'#fee2e2'}];
      const niv=[...NIV].reverse().find(n=>fp>=n.s)||NIV[0];
      const isCur=hNow>=debut&&hNow<fin;
      const cov=nbAgents>=agOpt?{ico:'✅',txt:'Couvert',c:'#16a34a'}:nbAgents>=agMin?{ico:'⚠️',txt:'Limite',c:'#d97706'}:{ico:'🚨',txt:'Insuffisant',c:'#dc2626'};
      const act=nbAgents<agMin?'Mobiliser '+(agMin-nbAgents)+' agent(s) supplémentaire(s)':nbAgents<agOpt?'Surveiller — renfort en standby':nbAgents>agOpt+2?'Effectif excédentaire — former/repos':'Maintenir la configuration';
      return `<tr style="background:${isCur?'#fff8e1':''};border-left:${isCur?'3px solid #FFC300':'3px solid transparent'}">
        <td style="padding:8px 12px;font-weight:${isCur?800:500};color:${isCur?'#FFC300':'#1A1A1A'}">${debut}h–${fin}h ${isCur?'<span style="font-size:9px;background:#FFC300;color:#1A1A1A;border-radius:5px;padding:1px 6px;margin-left:4px">● EN COURS</span>':''}</td>
        <td style="padding:8px 12px;text-align:center;font-weight:700">${fp}</td>
        <td style="padding:8px 12px;text-align:center;color:#6b7280">${agMin}</td>
        <td style="padding:8px 12px;text-align:center;font-weight:800;font-size:14px">${agOpt}</td>
        <td style="padding:8px 12px"><div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:6px;background:#f0f0f0;border-radius:3px;overflow:hidden"><div style="height:100%;width:${bp}%;background:${niv.c};border-radius:3px"></div></div><span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:8px;background:${niv.bg};color:${niv.c};white-space:nowrap">${niv.l}</span></div></td>
        <td style="padding:8px 12px;text-align:center"><span style="font-size:11px;font-weight:700;color:${cov.c}">${cov.ico} ${cov.txt}</span></td>
        <td style="padding:8px 12px;font-size:11px;color:#374151">${act}</td>
      </tr>`;
    }).join('');
  }

  // Tableau par jour de la semaine
  fluxRenderParJour(liste, capAgent, nbAgents);

  // Tableau par semaine
  fluxRenderParSemaine(liste, capAgent, nbAgents);
}



// ── Alias pour compatibilité ──────────────────────────────────
function ajouterItemListe() { if (typeof ajouterElementListe === 'function') ajouterElementListe(); }

// ── Guide permission caméra selon OS ──────────────────────────
function _afficherAidePermission() {
  var ua = navigator.userAgent || '';
  var isAndroid = /Android/i.test(ua);
  var isIOS = /iPhone|iPad|iPod/i.test(ua);
  var guideAndroid = "1. Appuyez sur le cadenas dans la barre d'adresse\n2. Appuyez sur Autorisations\n3. Activez Camera et Microphone\n4. Rechargez la page.";
  var guideIOS = "1. Allez dans Reglages Safari ou Chrome\n2. Activez Camera et Microphone\n3. Revenez sur la page.";
  var guidePc = "1. Cliquez sur le cadenas dans la barre d'adresse\n2. Autorisez la camera et le microphone\n3. Rechargez la page.";
  var guide = isAndroid ? guideAndroid : isIOS ? guideIOS : guidePc;
  var ex = document.getElementById('modal-perm-aide');
  if (ex) ex.remove();
  var m = document.createElement('div');
  m.id = 'modal-perm-aide';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px';
  var btnFermer = document.createElement('button');
  btnFermer.textContent = "J'ai compris";
  btnFermer.style.cssText = 'width:100%;padding:12px;border:none;border-radius:10px;background:#FFC300;color:#1A1A1A;font-size:14px;font-weight:700;cursor:pointer';
  btnFermer.onclick = function() { document.getElementById('modal-perm-aide').remove(); };
  var inner = document.createElement('div');
  inner.style.cssText = 'background:#fff;border-radius:16px;padding:24px;max-width:360px;width:100%';
  inner.innerHTML = '<div style="font-size:36px;text-align:center;margin-bottom:12px">&#x1F512;</div>'
    + '<h3 style="font-size:16px;font-weight:800;color:#1A1A1A;text-align:center;margin-bottom:8px">Permission refusee</h3>'
    + '<p style="font-size:13px;color:#6b7280;text-align:center;margin-bottom:16px">Autorisez la camera et le microphone dans votre navigateur.</p>'
    + '<div style="background:#f4f5f7;border-radius:10px;padding:14px;font-size:12px;color:#374151;line-height:1.9;white-space:pre-line;margin-bottom:16px">' + guide + '</div>';
  inner.appendChild(btnFermer);
  m.appendChild(inner);
  document.body.appendChild(m);
}

// ═══════════════════════════════════════════════════════════════════
//  📹 SYSTÈME APPEL VIDÉO WEBRTC — Media Contact Congo
//  Signaling via Firebase Realtime Database
//  Chemin: videoCall/{dossierId}/offer|answer|callerICE|calleeICE|statut
// ═══════════════════════════════════════════════════════════════════

// ══ CONFIGURATION TURN — Metered.ca (portail-mcc) ══
const METERED_USERNAME   = 'de85d337d72d406bd39a803c';
const METERED_CREDENTIAL = '0o0e1CsXgZpKI0GD';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
      urls: 'turn:global.relay.metered.ca:80',
      username: METERED_USERNAME,
      credential: METERED_CREDENTIAL
    },
    {
      urls: 'turn:global.relay.metered.ca:80?transport=tcp',
      username: METERED_USERNAME,
      credential: METERED_CREDENTIAL
    },
    {
      urls: 'turn:global.relay.metered.ca:443',
      username: METERED_USERNAME,
      credential: METERED_CREDENTIAL
    },
    {
      urls: 'turns:global.relay.metered.ca:443?transport=tcp',
      username: METERED_USERNAME,
      credential: METERED_CREDENTIAL
    }
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
  iceTransportPolicy: 'all'
};

let _rtcPeer            = null;
let _rtcLocalStream     = null;
let _rtcDossierId       = null;
let _rtcRole            = null;  // 'caller' = MC, 'callee' = terrain
let _rtcSignalPath      = null;
let _rtcTimerInterval   = null;
let _rtcTimerSec        = 0;

// ══ CONTRAINTES VIDÉO OPTIMISÉES POUR MATÉRIEL MODESTE ══
// 720p @ 15fps si possible, fallback 480p, minimum 320p
// Réduit drastiquement la charge CPU (idéal pour Core 2 Duo, i3 anciens)
// ══ COMPROMIS UNIVERSEL : marche sur TOUT (Core 2, vieux smartphones, connexions 3G/4G) ══
// 480p par défaut (assez net), monte à 720p sur bonnes machines, descend à 320p sur très vieilles
// 20fps cible : assez fluide pour la voix/visage, supporté par 100% du matériel depuis 2008
const VIDEO_HD_CONSTRAINTS = {
  width:     { ideal: 640,  max: 1280, min: 320 },
  height:    { ideal: 480,  max: 720,  min: 240 },
  frameRate: { ideal: 20,   max: 24,   min: 12  }
};

// ══ CONTRAINTES AUDIO OPTIMISÉES (mono, 16 kHz suffisant pour la voix) ══
// Audio mono 16 kHz allège le décodage Opus tout en restant clair pour la voix
const AUDIO_HQ_CONSTRAINTS = {
  echoCancellation: true,       // Supprime l'écho (indispensable)
  noiseSuppression: true,       // Supprime le bruit de fond
  autoGainControl:  true,       // Uniformise le volume
  sampleRate:       { ideal: 16000 },   // 16 kHz (qualité voix nette)
  sampleSize:       { ideal: 16 },      // 16 bits par échantillon
  channelCount:     { ideal: 1 },       // Mono (suffisant pour la voix, divise la charge)
  latency:          { ideal: 0.02 }     // Latence basse (20ms)
};

// ══ MODIFIER LE SDP POUR OPUS OPTIMISÉ MATÉRIEL MODESTE ══
// Mono + 16kHz + bitrate 24kbps + fec + dtx (largement suffisant pour la voix)
function _sdpOpusHauteQualite(sdp) {
  if (!sdp) return sdp;
  try {
    var lines = sdp.split('\r\n');
    var opusPayload = null;

    // 1. Trouver le payload type d'Opus
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
      if (m) { opusPayload = m[1]; break; }
    }
    if (!opusPayload) return sdp; // Opus pas trouvé, laisser tel quel

    // 2. Trouver ou créer la ligne a=fmtp pour Opus
    var fmtpFound = false;
    for (var j = 0; j < lines.length; j++) {
      if (lines[j].indexOf('a=fmtp:' + opusPayload + ' ') === 0) {
        // Remplacer par paramètres voix mono optimisés
        lines[j] = 'a=fmtp:' + opusPayload +
          ' minptime=20;useinbandfec=1;stereo=0;sprop-stereo=0;' +
          'maxaveragebitrate=24000;maxplaybackrate=16000;' +
          'cbr=0;usedtx=1';
        fmtpFound = true;
        break;
      }
    }
    // Si pas de fmtp existant, ajouter après a=rtpmap
    if (!fmtpFound) {
      for (var k = 0; k < lines.length; k++) {
        if (lines[k].indexOf('a=rtpmap:' + opusPayload + ' opus') === 0) {
          lines.splice(k + 1, 0, 'a=fmtp:' + opusPayload +
            ' minptime=20;useinbandfec=1;stereo=0;sprop-stereo=0;' +
            'maxaveragebitrate=24000;maxplaybackrate=16000;' +
            'cbr=0;usedtx=1');
          break;
        }
      }
    }

    // 3. Limiter le bitrate total audio via b=AS (24 kbps suffit pour voix mono)
    for (var l = 0; l < lines.length; l++) {
      if (lines[l].indexOf('m=audio') === 0) {
        // Supprimer les b= existants
        var next = l + 1;
        while (next < lines.length && lines[next].indexOf('b=') === 0) {
          lines.splice(next, 1);
        }
        // Trouver la position après c= pour insérer b=AS
        var insertAt = l + 1;
        while (insertAt < lines.length &&
               (lines[insertAt].indexOf('c=') === 0 ||
                lines[insertAt].indexOf('i=') === 0)) {
          insertAt++;
        }
        lines.splice(insertAt, 0, 'b=AS:32');
        lines.splice(insertAt + 1, 0, 'b=TIAS:32000');
        break;
      }
    }

    console.log('✓ SDP Opus optimisé voix : mono 24kbps 16kHz + FEC + DTX');
    return lines.join('\r\n');
  } catch(e) {
    console.warn('Modification SDP Opus échouée:', e.message);
    return sdp;
  }
}

// ══ OPTIMISATION BITRATE + CODEC POUR QUALITÉ MAXIMALE ══
// Appelée après création de la RTCPeerConnection pour optimiser pour matériel modeste
async function _optimiserQualiteVideo(peer) {
  if (!peer) return;
  try {
    var senders = peer.getSenders();
    for (var i = 0; i < senders.length; i++) {
      var sender = senders[i];
      if (!sender.track) continue;

      if (sender.track.kind === 'video') {
        var params = sender.getParameters();
        if (!params.encodings) params.encodings = [{}];
        // Bitrate équilibré : 700 kbps (image propre en 480p, supportable par tous réseaux 4G)
        // Suffisant pour image nette sans saturer Core 2 ni vieux smartphones
        params.encodings[0].maxBitrate = 700000;    // 700 kbps
        params.encodings[0].maxFramerate = 20;      // 20 fps (équilibre fluidité/CPU)
        // Priorité haute pour la vidéo
        params.encodings[0].priority = 'high';
        params.encodings[0].networkPriority = 'high';
        // Scale resolution down (1 = pas de downscale)
        params.encodings[0].scaleResolutionDownBy = 1;
        // degradationPreference : 'maintain-framerate' = privilégier la fluidité
        // (au lieu de 'maintain-resolution' qui sacrifie le fps pour garder la qualité)
        params.degradationPreference = 'maintain-framerate';
        await sender.setParameters(params);
        console.log('✓ Bitrate vidéo : 700 kbps 480p 20fps (compromis universel)');
      } else if (sender.track.kind === 'audio') {
        var aParams = sender.getParameters();
        if (!aParams.encodings) aParams.encodings = [{}];
        // Audio mono voix : 32 kbps (largement suffisant pour la voix claire)
        aParams.encodings[0].maxBitrate = 32000;
        aParams.encodings[0].priority = 'high';
        aParams.encodings[0].networkPriority = 'high';
        await sender.setParameters(aParams);
        console.log('✓ Bitrate audio : 32 kbps mono voix (optimisé CPU)');
      }
    }
  } catch(e) {
    console.warn('Optimisation qualité échouée (non critique):', e.message);
  }
}

// ══ PRÉFÉRER CODEC H264/VP8 (plus légers que VP9 pour CPU modestes) ══
// H264 a souvent une accélération matérielle, VP8 est très peu coûteux en logiciel
// VP9 est mis en dernier car il consomme 3-4x plus de CPU pour le décodage
function _prefererCodecVP9(peer) {
  if (!peer || !RTCRtpSender.getCapabilities) return;
  try {
    var caps = RTCRtpSender.getCapabilities('video');
    if (!caps || !caps.codecs) return;
    // Ordre de préférence : H264 > VP8 > VP9 (optimisé matériel modeste)
    var prefer = ['video/H264', 'video/VP8', 'video/VP9'];
    var sorted = [];
    prefer.forEach(function(mime) {
      caps.codecs.forEach(function(c) {
        if ((c.mimeType || '').toLowerCase() === mime.toLowerCase()) sorted.push(c);
      });
    });
    // Ajouter les autres codecs à la fin
    caps.codecs.forEach(function(c) {
      if (sorted.indexOf(c) === -1) sorted.push(c);
    });
    var transceivers = peer.getTransceivers();
    transceivers.forEach(function(t) {
      if (t.sender && t.sender.track && t.sender.track.kind === 'video') {
        try { t.setCodecPreferences(sorted); } catch(e){}
      }
    });
    console.log('✓ Codec H264/VP8 prioritaire (optimisé CPU)');
  } catch(e) {
    console.warn('Préférence codec échouée (non critique):', e.message);
  }
}
let _rtcSignalListeners = [];
let _rtcMicOn           = true;
let _rtcCamOn           = true;
let _rtcIceQueue        = [];    // File d'attente ICE avant setRemoteDescription
let _rtcRemoteReady     = false; // true dès que setRemoteDescription est appelé

// ── Afficher un stream vidéo — fiable sur tous navigateurs ────
function _forcerLectureVideo(videoEl, stream) {
  if (!videoEl || !stream) return;
  // Arrêter l'ancien stream proprement
  if (videoEl.srcObject && videoEl.srcObject !== stream) {
    try { videoEl.srcObject.getTracks().forEach(function(t){ t.stop(); }); } catch(e){}
  }
  videoEl.srcObject = stream;
  videoEl.setAttribute('playsinline', '');
  videoEl.setAttribute('webkit-playsinline', '');
  videoEl.muted = (videoEl.id === 'vid-local'); // local = muet, remote = son activé
  // ═══ IMPORTANT : forcer le volume au max pour s'assurer qu'on entende l'autre ═══
  if (videoEl.id === 'vid-remote') {
    videoEl.volume = 1.0;
  }
  videoEl.style.display = 'block';
  videoEl.style.opacity  = '1';

  function tentativePlay() {
    var p = videoEl.play();
    if (!p) return; // navigateurs anciens
    p.then(function() {
      console.log('▶ Vidéo lancée:', videoEl.id);
    }).catch(function(err) {
      console.warn('⚠ play() bloqué:', videoEl.id, err.name);
      // ═══ IMPORTANT : ne JAMAIS muter le remote en fallback (on perdrait le son de l'appel) ═══
      // Pour le local (qui est déjà muted), on ne fait rien de plus
      // Pour le remote, on attend l'interaction utilisateur
      if (videoEl.id === 'vid-local') {
        // local : on retente avec muted (normalement il l'est déjà)
        videoEl.muted = true;
        videoEl.play().catch(function(){});
        return;
      }
      // Remote : attendre interaction utilisateur (clic/touche) pour débloquer
      var resume = function() {
        // S'ASSURER qu'il est bien démuté avant de play
        videoEl.muted = false;
        videoEl.play().catch(function(){});
        document.removeEventListener('click', resume);
        document.removeEventListener('touchstart', resume);
      };
      document.addEventListener('click', resume, { once: true });
      document.addEventListener('touchstart', resume, { once: true });
    });
  }

  // Attendre que le stream soit chargé
  if (videoEl.readyState >= 2) {
    tentativePlay();
  } else {
    videoEl.onloadedmetadata = function() { tentativePlay(); };
    // Fallback : lancer quand les données arrivent
    videoEl.onloadeddata = function() { tentativePlay(); };
    // Retries multiples — le flux TURN peut arriver avec du délai
    setTimeout(function() { if (videoEl.paused) tentativePlay(); }, 500);
    setTimeout(function() { if (videoEl.paused) tentativePlay(); }, 1500);
    setTimeout(function() { if (videoEl.paused) tentativePlay(); }, 3000);
    setTimeout(function() { if (videoEl.paused) tentativePlay(); }, 6000);
  }
}

// ── Utilitaire : appliquer les ICE en attente ──────────────────
async function _viderIceQueue() {
  if (!_rtcPeer || !_rtcRemoteReady) return;
  while (_rtcIceQueue.length > 0) {
    var c = _rtcIceQueue.shift();
    try { await _rtcPeer.addIceCandidate(new RTCIceCandidate(c)); } catch(e){}
  }
}

// ── Terminer l'appel — fonctionne des deux côtés ───────────────
// ═════════════════════════════════════════════════════════════════
// ═ ENREGISTREMENT AUDIO DES APPELS VIDÉO (MC uniquement)
// ═ Mixe la voix MC (_rtcLocalStream) + la voix terrain (_remoteStreamMC)
// ═ en un seul fichier .webm, uploadé sur Firebase à la fin de l'appel
// ═════════════════════════════════════════════════════════════════
var _audioRec = {
  recorder: null,
  chunks: [],
  audioCtx: null,
  destination: null,
  startTs: 0,
  dossierId: null,
  agentNomRec: null
};

function _audioRecStart(localStream, remoteStream, dossierId, agentNomTerrain) {
  try {
    // Vérifier support MediaRecorder
    if (typeof MediaRecorder === 'undefined') {
      console.warn('[AUDIO REC] MediaRecorder non supporté');
      return false;
    }

    // Stream mixé via Web Audio API
    _audioRec.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    _audioRec.destination = _audioRec.audioCtx.createMediaStreamDestination();

    // ═══ IMPORTANT : cloner les streams pour NE PAS intercepter l'audio du <video> ═══
    // Sans clone, certains navigateurs (Safari/iOS) redirigent tout l'audio vers l'AudioContext
    // et on n'entend plus rien dans l'élément vidéo remote.
    function _cloneAudio(stream) {
      if (!stream) return null;
      try {
        var cloneStream = new MediaStream();
        stream.getAudioTracks().forEach(function(t){
          try { cloneStream.addTrack(t.clone()); } catch(e) {
            // Si clone échoue, on tombe en arrière sur le track original
            cloneStream.addTrack(t);
          }
        });
        return cloneStream.getAudioTracks().length > 0 ? cloneStream : null;
      } catch(e) { return null; }
    }

    var localAudioClone  = _cloneAudio(localStream);
    var remoteAudioClone = _cloneAudio(remoteStream);

    // Connecter le stream local (voix MC) — version clonée
    if (localAudioClone) {
      try {
        var srcLocal = _audioRec.audioCtx.createMediaStreamSource(localAudioClone);
        srcLocal.connect(_audioRec.destination);
        console.log('[AUDIO REC] ✅ Voix MC connectée (clone)');
      } catch(e) { console.warn('[AUDIO REC] Erreur source locale:', e); }
    }

    // Connecter le stream distant (voix terrain) — version clonée
    if (remoteAudioClone) {
      try {
        var srcRemote = _audioRec.audioCtx.createMediaStreamSource(remoteAudioClone);
        srcRemote.connect(_audioRec.destination);
        console.log('[AUDIO REC] ✅ Voix terrain connectée (clone)');
      } catch(e) { console.warn('[AUDIO REC] Erreur source remote:', e); }
    }

    // Sélectionner le meilleur codec dispo
    var mimeType = '';
    var candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    for (var i = 0; i < candidates.length; i++) {
      if (MediaRecorder.isTypeSupported(candidates[i])) {
        mimeType = candidates[i]; break;
      }
    }

    var options = mimeType ? { mimeType: mimeType, audioBitsPerSecond: 32000 } : {};
    _audioRec.recorder = new MediaRecorder(_audioRec.destination.stream, options);
    _audioRec.chunks = [];
    _audioRec.startTs = Date.now();
    _audioRec.dossierId = dossierId || null;
    _audioRec.agentNomRec = agentNomTerrain || '';

    _audioRec.recorder.ondataavailable = function(ev) {
      if (ev.data && ev.data.size > 0) _audioRec.chunks.push(ev.data);
    };

    _audioRec.recorder.onerror = function(ev) {
      console.error('[AUDIO REC] Erreur MediaRecorder:', ev);
    };

    // timeslice 1 seconde pour éviter de tout perdre si crash
    _audioRec.recorder.start(1000);
    console.log('[AUDIO REC] 🔴 Enregistrement démarré (' + (mimeType || 'default') + ')');

    // ═══ Si l'AudioContext est suspendu (autoplay policy), le reprendre ═══
    try {
      if (_audioRec.audioCtx && _audioRec.audioCtx.state === 'suspended') {
        _audioRec.audioCtx.resume().catch(function(){});
      }
    } catch(e){}

    return true;
  } catch(e) {
    console.error('[AUDIO REC] Impossible de démarrer:', e);
    return false;
  }
}

async function _audioRecStop() {
  if (!_audioRec.recorder || _audioRec.recorder.state === 'inactive') {
    console.log('[AUDIO REC] Rien à arrêter');
    return;
  }

  try {
    // Attendre que le recorder finisse de traiter les chunks
    await new Promise(function(resolve) {
      _audioRec.recorder.onstop = resolve;
      try { _audioRec.recorder.stop(); } catch(e) { resolve(); }
    });

    var dureeSec = Math.round((Date.now() - _audioRec.startTs) / 1000);
    if (_audioRec.chunks.length === 0 || dureeSec < 2) {
      console.warn('[AUDIO REC] Aucun audio utile (' + dureeSec + 's)');
      _audioRecReset();
      return;
    }

    // Créer le blob final
    var mimeType = _audioRec.recorder.mimeType || 'audio/webm';
    var blob = new Blob(_audioRec.chunks, { type: mimeType });
    var tailleMo = (blob.size / (1024*1024)).toFixed(2);
    console.log('[AUDIO REC] ⏹ Enregistrement terminé : ' + dureeSec + 's, ' + tailleMo + ' Mo');

    // Convertir en base64
    var base64 = await new Promise(function(resolve, reject) {
      var reader = new FileReader();
      reader.onload = function() { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    // Métadonnées
    var now = new Date();
    var dateIso = now.toISOString().substring(0,10);
    var heureStr = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    var enreg = {
      id: 'rec_' + now.getTime() + '_' + Math.random().toString(36).substring(2,7),
      date: dateIso,
      heure: heureStr,
      dossier_id: _audioRec.dossierId || null,
      agent_mc: (typeof agentNom !== 'undefined' && agentNom) ? agentNom : '',
      agent_terrain: _audioRec.agentNomRec || '',
      duree_sec: dureeSec,
      mime: mimeType,
      taille_bytes: blob.size,
      audio_data: base64, // data URL complet
      ts: now.getTime()
    };

    // Upload Firebase (si disponible) + fallback localStorage
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbSet === 'function') {
        await fbSet('audio_records/' + enreg.id, enreg);
        console.log('[AUDIO REC] ☁ Uploadé sur Firebase :', enreg.id);
      } else {
        throw new Error('Firebase indispo');
      }
    } catch(e) {
      console.warn('[AUDIO REC] Firebase KO, sauvegarde locale :', e);
      try {
        var locals = JSON.parse(localStorage.getItem('mcc_audio_records') || '[]');
        locals.push(enreg);
        localStorage.setItem('mcc_audio_records', JSON.stringify(locals));
        console.log('[AUDIO REC] 💾 Sauvegardé localement');
      } catch(e2) {
        console.error('[AUDIO REC] Stockage local échoué (quota ?) :', e2);
      }
    }

    if (typeof ajouterLog === 'function') {
      try { ajouterLog('🎙 Audio appel vidéo enregistré : ' + dureeSec + 's (' + tailleMo + ' Mo)'); } catch(e){}
    }
  } catch(e) {
    console.error('[AUDIO REC] Erreur stop/upload:', e);
  } finally {
    _audioRecReset();
  }
}

function _audioRecReset() {
  try { if (_audioRec.audioCtx && _audioRec.audioCtx.state !== 'closed') _audioRec.audioCtx.close(); } catch(e){}
  _audioRec.recorder = null;
  _audioRec.chunks = [];
  _audioRec.audioCtx = null;
  _audioRec.destination = null;
  _audioRec.startTs = 0;
  _audioRec.dossierId = null;
  _audioRec.agentNomRec = null;
}

// ═════════════════════════════════════════════════════════════════
// ═ JOURNAL DES APPELS VIDÉO (Call Log)
// ═ Enregistre chaque appel : début, réponse, durée, statut final
// ═ Path Firebase : appels_historique/{id}
// ═ Fallback localStorage : mcc_appels_historique
// ═ Utilisé par le "Rapport appels" (superviseur + admin KYC BO)
// ═════════════════════════════════════════════════════════════════

var _callLog = { currentId: null };

function _callLogGenId() {
  return 'call_' + Date.now() + '_' + Math.random().toString(36).substring(2,7);
}

function _callLogLocalPush(entree) {
  try {
    var arr = JSON.parse(localStorage.getItem('mcc_appels_historique') || '[]');
    // Upsert par id
    var idx = arr.findIndex(function(x){ return x.id === entree.id; });
    if (idx >= 0) arr[idx] = entree; else arr.push(entree);
    // Garder les 500 derniers
    if (arr.length > 500) arr = arr.slice(-500);
    localStorage.setItem('mcc_appels_historique', JSON.stringify(arr));
  } catch(e){}
}

function _callLogLocalUpdate(id, patch) {
  try {
    var arr = JSON.parse(localStorage.getItem('mcc_appels_historique') || '[]');
    var idx = arr.findIndex(function(x){ return x.id === id; });
    if (idx >= 0) {
      Object.assign(arr[idx], patch);
      localStorage.setItem('mcc_appels_historique', JSON.stringify(arr));
      return arr[idx];
    }
  } catch(e){}
  return null;
}

// Appelé quand MC lance un appel
async function _callLogStart(dossierId, agentTerrain, numeroMtn) {
  try {
    var id = _callLogGenId();
    _callLog.currentId = id;
    var now = new Date();
    var entree = {
      id: id,
      dossier_id: dossierId || '',
      agent_mc: (typeof agentNom !== 'undefined' && agentNom) ? agentNom : '',
      agent_terrain: agentTerrain || '',
      numero_mtn: numeroMtn || '',
      statut: 'en_cours',
      date: now.toISOString().substring(0,10),
      heure: String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0'),
      ts_debut: now.getTime(),
      ts_fin: null,
      duree_sec: 0
    };
    _callLogLocalPush(entree);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbSet === 'function') {
        await fbSet('appels_historique/' + id, entree);
      }
    } catch(e){}
    console.log('[CALL LOG] 📞 Appel démarré :', id);
    return id;
  } catch(e) {
    console.warn('[CALL LOG] start KO:', e);
    return null;
  }
}

// Appelé quand le terrain décroche (connexion établie)
async function _callLogAnswered() {
  if (!_callLog.currentId) return;
  try {
    var patch = { statut: 'repondu', ts_repondu: Date.now() };
    _callLogLocalUpdate(_callLog.currentId, patch);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbUpdate === 'function') {
        await fbUpdate('appels_historique/' + _callLog.currentId, patch);
      }
    } catch(e){}
    console.log('[CALL LOG] ✅ Appel décroché :', _callLog.currentId);
  } catch(e){ console.warn('[CALL LOG] answered KO:', e); }
}

// Appelé à la fin de l'appel
async function _callLogEnd() {
  if (!_callLog.currentId) return;
  try {
    var arr = JSON.parse(localStorage.getItem('mcc_appels_historique') || '[]');
    var entree = arr.find(function(x){ return x.id === _callLog.currentId; });
    var now = Date.now();
    var patch = { ts_fin: now };

    if (entree) {
      // Si jamais décroché, statut = abandonne (MC a raccroché avant)
      if (entree.statut === 'en_cours') {
        patch.statut = 'abandonne';
        patch.duree_sec = 0;
      } else if (entree.statut === 'repondu') {
        var debut = entree.ts_repondu || entree.ts_debut;
        patch.duree_sec = Math.round((now - debut) / 1000);
      }
    }

    _callLogLocalUpdate(_callLog.currentId, patch);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbUpdate === 'function') {
        await fbUpdate('appels_historique/' + _callLog.currentId, patch);
      }
    } catch(e){}
    console.log('[CALL LOG] ⏹ Appel terminé :', _callLog.currentId, '→', patch);
  } catch(e){ console.warn('[CALL LOG] end KO:', e); }
  _callLog.currentId = null;
}

// Appelé quand le terrain refuse (côté terrain)
async function _callLogRejected(appelSignalId) {
  // On ne connaît pas directement l'id du journal côté terrain.
  // Le MC le marquera comme "rejete" en voyant statut=refuse sur le signal.
  // Cette fonction est appelée côté MC quand le signal passe à refuse.
  if (!_callLog.currentId) return;
  try {
    var patch = { statut: 'rejete', ts_fin: Date.now(), duree_sec: 0 };
    _callLogLocalUpdate(_callLog.currentId, patch);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbUpdate === 'function') {
        await fbUpdate('appels_historique/' + _callLog.currentId, patch);
      }
    } catch(e){}
    console.log('[CALL LOG] ❌ Appel rejeté :', _callLog.currentId);
  } catch(e){}
  _callLog.currentId = null;
}

// Appelé si le terrain n'a pas décroché après timeout
async function _callLogMissed() {
  if (!_callLog.currentId) return;
  try {
    var arr = JSON.parse(localStorage.getItem('mcc_appels_historique') || '[]');
    var entree = arr.find(function(x){ return x.id === _callLog.currentId; });
    if (entree && entree.statut !== 'en_cours') return; // déjà traité
    var patch = { statut: 'manque', ts_fin: Date.now(), duree_sec: 0 };
    _callLogLocalUpdate(_callLog.currentId, patch);
    try {
      if (typeof FB_MODE !== 'undefined' && FB_MODE && typeof fbUpdate === 'function') {
        await fbUpdate('appels_historique/' + _callLog.currentId, patch);
      }
    } catch(e){}
    console.log('[CALL LOG] 📵 Appel manqué :', _callLog.currentId);
  } catch(e){}
  _callLog.currentId = null;
}

async function terminerAppel(notifyFirebase) {
  if (notifyFirebase === undefined) notifyFirebase = true;

  // ═══ Arrêter la sonnerie si elle joue encore (agent MC raccroche avant que terrain réponde) ═══
  if (typeof _arreterSonnerieAppel === 'function') _arreterSonnerieAppel();

  // ═══ ARRÊTER ET UPLOADER L'ENREGISTREMENT AUDIO (MC uniquement) ═══
  // ATTENTION : on lance ces tâches EN ARRIÈRE-PLAN sans bloquer la fermeture
  // de l'appel. Si MediaRecorder ou Firebase prennent trop de temps, le bouton
  // raccrocher restait bloqué (bug critique).
  if (_rtcRole === 'caller') {
    // Lancer en parallèle, ne PAS attendre — sinon raccrocher peut bloquer
    Promise.resolve().then(function(){
      return _audioRecStop().catch(function(e){ console.warn('[AUDIO REC] arrêt KO:', e); });
    });
    Promise.resolve().then(function(){
      return _callLogEnd().catch(function(e){ console.warn('[CALL LOG] end KO:', e); });
    });
  }

  // Notifier l'autre côté
  if (notifyFirebase && _rtcSignalPath) {
    try { fbUpdate(_rtcSignalPath, { statut: 'termine' }).catch(function(){}); } catch(e){}
    var path = _rtcSignalPath;
    setTimeout(function() { fbRemove(path).catch(function(){}); }, 5000);
  }
  // Arrêter les tracks caméra/micro
  if (_rtcLocalStream) {
    _rtcLocalStream.getTracks().forEach(function(t) { t.stop(); });
    _rtcLocalStream = null;
  }
  // Fermer la connexion WebRTC
  if (_rtcPeer) { _rtcPeer.close(); _rtcPeer = null; }
  // Nettoyer les listeners Firebase
  _rtcSignalListeners.forEach(function(fn) { try { fn(); } catch(e){} });
  _rtcSignalListeners = [];
  // Arrêter le timer
  if (_rtcTimerInterval) { clearInterval(_rtcTimerInterval); _rtcTimerInterval = null; }
  _rtcTimerSec = 0;
  // Vider la queue ICE
  _rtcIceQueue = []; _rtcRemoteReady = false;
  // Réinitialiser les éléments vidéo
  ['vid-local', 'vid-remote'].forEach(function(id) {
    var v = document.getElementById(id);
    if (v) { v.srcObject = null; v.style.display = 'none'; }
  });
  document.getElementById('vid-noconn-local').style.display = 'flex';
  document.getElementById('vid-noconn-remote').style.display = 'flex';
  document.getElementById('vid-timer').style.display = 'none';
  document.getElementById('vid-timer-val').textContent = '00:00';
  // Fermer le modal
  document.getElementById('modal-video').classList.remove('open');
  // Restaurer le bouton appel vidéo dans le panel dossier
  if (_rtcDossierId) {
    var btnV = document.getElementById('btn-video-call-' + _rtcDossierId);
    if (btnV) {
      var d = dossiers && dossiers[_rtcDossierId];
      if (d && d.appel_video) {
        btnV.innerHTML = '✅ Présence certifiée <span class="video-certified-badge">Certifié</span>';
        btnV.style.cssText = 'background:#f0fdf4;color:#16a34a;border-color:#86efac';
      } else {
        btnV.style.display = 'none'; // APPEL VIDEO DESACTIVE
        btnV.className = 'btn-video-call';
        btnV.style.cssText = '';
      }
    }
  }
  _rtcDossierId = null;
  _rtcSignalPath = null;
  _rtcRole = null;
  _rtcMicOn = true; _rtcCamOn = true;
  _currentFacingMode = 'user';
  // Cacher le bouton switch et remettre son état initial
  var btnSw = document.getElementById('vid-btn-switch');
  if (btnSw) {
    btnSw.style.display = 'none';
    btnSw.classList.remove('arriere');
    var icon = document.getElementById('vid-btn-switch-icon');
    var txt  = document.getElementById('vid-btn-switch-txt');
    if (icon) icon.textContent = '🔄';
    if (txt)  txt.textContent  = 'Montrer le client';
  }
}

// ── Refuser l'appel (agent terrain) ───────────────────────────
async function refuserAppel() {
  // Arrêter la sonnerie/vibration immédiatement
  _arreterSonAppel();
  document.getElementById('notif-appel-video').style.display = 'none';
  if (_rtcSignalPath) {
    try { await fbUpdate(_rtcSignalPath, { statut: 'refuse' }); } catch(e){}
  }
  _rtcSignalPath = null; _rtcDossierId = null;
}

// ── Certifier la présence (agent MC) ──────────────────────────
async function certifierPresence() {
  // Conservé pour compatibilité Firebase côté terrain
  if (!_rtcSignalPath || !_rtcDossierId) return;
  try {
    await fbUpdate(_rtcSignalPath, { certifie: true });
    await fbUpdate('dossiers/' + _rtcDossierId, {
      appel_video: true,
      video_certifie_par: agentNom,
      video_certifie_at: Math.floor(Date.now() / 1000)
    });
    sauverLocal(_rtcDossierId, { appel_video: true, video_certifie_par: agentNom });
  } catch(e) { console.warn('certifierPresence:', e.message); }
}

// ── Capture d'écran pendant l'appel (Agent MC uniquement) ─────
async function capturerEcranAppel() {
  var remoteVid = document.getElementById('vid-remote');
  if (!remoteVid || !remoteVid.srcObject) {
    toast('Aucune vidéo à capturer', 'er'); return;
  }

  try {
    // Flash visuel sur le bouton
    var btn = document.getElementById('vid-btn-cert');
    btn.classList.add('flash');
    setTimeout(function() { btn.classList.remove('flash'); }, 200);

    // Créer un canvas à la résolution de la vidéo distante
    var canvas = document.createElement('canvas');
    var vw = remoteVid.videoWidth  || 1280;
    var vh = remoteVid.videoHeight || 720;
    canvas.width  = vw;
    canvas.height = vh;
    var ctx = canvas.getContext('2d');
    ctx.drawImage(remoteVid, 0, 0, vw, vh);

    // Ajouter un watermark horodaté
    var now = new Date();
    var stamp = now.toLocaleDateString('fr-FR') + ' ' + now.toLocaleTimeString('fr-FR');
    var label = 'MCC — Dossier ' + (_rtcDossierId || '') + ' — ' + stamp;
    ctx.font = 'bold ' + Math.round(vw * 0.018) + 'px Arial';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, vh - Math.round(vw * 0.04), vw, Math.round(vw * 0.04));
    ctx.fillStyle = '#FFC300';
    ctx.textAlign = 'left';
    ctx.fillText(label, 10, vh - Math.round(vw * 0.01));

    // Télécharger l'image
    var dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    var a = document.createElement('a');
    var ts = now.getFullYear() + '' +
      String(now.getMonth()+1).padStart(2,'0') +
      String(now.getDate()).padStart(2,'0') + '_' +
      String(now.getHours()).padStart(2,'0') +
      String(now.getMinutes()).padStart(2,'0') +
      String(now.getSeconds()).padStart(2,'0');
    a.download = 'capture_appel_' + (_rtcDossierId || 'mcc') + '_' + ts + '.jpg';
    a.href = dataUrl;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Sauvegarder dans Firebase comme preuve d'appel
    if (_rtcDossierId && _rtcSignalPath) {
      await certifierPresence(); // marquer appel_video: true
      await fbPatchDossier(_rtcDossierId, {
        capture_appel: dataUrl.substring(0, 200), // référence courte
        capture_at: Math.floor(Date.now() / 1000),
        capture_par: agentNom
      });
    }

    toast('📸 Capture enregistrée !', 'ok');
  } catch(e) {
    console.error('Capture erreur:', e);
    toast('Erreur capture : ' + e.message, 'er');
  }
}

// ── Changer de caméra (avant ↔ arrière) ───────────────────────
var _currentFacingMode = 'user'; // 'user' = avant, 'environment' = arrière

async function switchCamera() {
  if (!_rtcPeer || !_rtcLocalStream) return;
  _currentFacingMode = (_currentFacingMode === 'user') ? 'environment' : 'user';
  var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  try {
    // Arrêter les tracks vidéo actuels
    _rtcLocalStream.getVideoTracks().forEach(function(t) { t.stop(); });

    // Ouvrir la nouvelle caméra
    var newStream = await navigator.mediaDevices.getUserMedia({
      video: isIOS ? { facingMode: _currentFacingMode } : Object.assign(
        { facingMode: { exact: _currentFacingMode } },
        VIDEO_HD_CONSTRAINTS
      ),
      audio: false
    });

    var newVideoTrack = newStream.getVideoTracks()[0];

    // Remplacer le track dans la connexion WebRTC
    var sender = _rtcPeer.getSenders().find(function(s) {
      return s.track && s.track.kind === 'video';
    });
    if (sender) await sender.replaceTrack(newVideoTrack);

    // Remplacer dans le stream local
    _rtcLocalStream.getVideoTracks().forEach(function(t) { _rtcLocalStream.removeTrack(t); });
    _rtcLocalStream.addTrack(newVideoTrack);

    // Rafraîchir la vidéo locale
    _forcerLectureVideo(document.getElementById('vid-local'), _rtcLocalStream);

    // Mettre à jour l'icône + texte + style du bouton
    _updateBtnSwitchLabel();
    toast(_currentFacingMode === 'user' ? 'Caméra avant activée' : 'Caméra arrière — montrez le client', 'ok');
  } catch(e) {
    // Fallback sans exact si facingMode exact échoue
    try {
      var fallbackStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: _currentFacingMode }, audio: false
      });
      var fallbackTrack = fallbackStream.getVideoTracks()[0];
      var senderFb = _rtcPeer.getSenders().find(function(s) { return s.track && s.track.kind === 'video'; });
      if (senderFb) await senderFb.replaceTrack(fallbackTrack);
      _rtcLocalStream.getVideoTracks().forEach(function(t) { _rtcLocalStream.removeTrack(t); });
      _rtcLocalStream.addTrack(fallbackTrack);
      _forcerLectureVideo(document.getElementById('vid-local'), _rtcLocalStream);
      _updateBtnSwitchLabel();
      toast(_currentFacingMode === 'user' ? 'Caméra avant' : 'Caméra arrière — montrez le client', 'ok');
    } catch(e2) {
      // Revenir à l'ancienne
      _currentFacingMode = (_currentFacingMode === 'user') ? 'environment' : 'user';
      toast('Impossible de changer de caméra', 'er');
    }
  }
}

// Helper : mettre à jour le bouton switch (icône + texte + style)
function _updateBtnSwitchLabel() {
  var btn  = document.getElementById('vid-btn-switch');
  var icon = document.getElementById('vid-btn-switch-icon');
  var txt  = document.getElementById('vid-btn-switch-txt');
  if (!btn) return;
  if (_currentFacingMode === 'user') {
    // Actuellement en caméra avant → proposer de basculer vers arrière (montrer le client)
    if (icon) icon.textContent = '🔄';
    if (txt)  txt.textContent  = 'Montrer le client';
    btn.setAttribute('data-label', 'Montrer client');
    btn.classList.remove('arriere');
  } else {
    // Actuellement en caméra arrière → proposer de revenir à l'avant
    if (icon) icon.textContent = '🤳';
    if (txt)  txt.textContent  = 'Me montrer';
    btn.setAttribute('data-label', 'Me montrer');
    btn.classList.add('arriere');
  }
}

// ── Contrôles micro et caméra ──────────────────────────────────
function toggleMic() {
  if (!_rtcLocalStream) return;
  _rtcMicOn = !_rtcMicOn;
  _rtcLocalStream.getAudioTracks().forEach(function(t) { t.enabled = _rtcMicOn; });
  var btn = document.getElementById('vid-btn-mic');
  btn.textContent = _rtcMicOn ? '🎤' : '🔇';
  btn.className = 'vid-btn vid-btn-mic' + (_rtcMicOn ? '' : ' off');
}
function toggleCam() {
  if (!_rtcLocalStream) return;
  _rtcCamOn = !_rtcCamOn;
  _rtcLocalStream.getVideoTracks().forEach(function(t) { t.enabled = _rtcCamOn; });
  var btn = document.getElementById('vid-btn-cam');
  btn.textContent = _rtcCamOn ? '📷' : '🚫';
  btn.className = 'vid-btn vid-btn-cam' + (_rtcCamOn ? '' : ' off');
}

// ── Picture-in-Picture (PiP natif) ────────────────────────────
// Permet à l'agent de garder la vidéo visible PAR-DESSUS toutes les autres
// applications (autres onglets, bureau, autres logiciels), même quand il quitte
// l'application. La vidéo flotte au-dessus de tout dans une mini-fenêtre.
async function toggleVideoPiP() {
  var video = document.getElementById('vid-remote');
  var btn = document.getElementById('vid-btn-pip');

  if (!video) {
    toast('Vidéo introuvable', 'er');
    return;
  }

  // Vérifier que le navigateur supporte le PiP
  if (!document.pictureInPictureEnabled && !video.webkitSupportsPresentationMode) {
    toast('Picture-in-Picture non supporté par ce navigateur', 'er');
    return;
  }

  // Vérifier qu'il y a bien un flux vidéo actif
  if (!video.srcObject || video.readyState < 2) {
    toast('Attendez que la vidéo soit connectée', 'er');
    return;
  }

  try {
    if (document.pictureInPictureElement) {
      // Déjà en mode PiP : revenir à la normale
      await document.exitPictureInPicture();
      btn.classList.remove('active');
    } else {
      // Activer le PiP : la fenêtre vidéo flotte par-dessus toutes les apps
      await video.requestPictureInPicture();
      btn.classList.add('active');
      toast('Vidéo flottante active — visible partout', 'ok');
    }
  } catch (err) {
    console.warn('PiP error:', err);
    toast('Impossible d\'activer le mode flottant : ' + err.message, 'er');
  }
}

// Mettre à jour le bouton PiP quand l'utilisateur ferme la mini-fenêtre
document.addEventListener('leavepictureinpicture', function() {
  var btn = document.getElementById('vid-btn-pip');
  if (btn) btn.classList.remove('active');
});
document.addEventListener('enterpictureinpicture', function() {
  var btn = document.getElementById('vid-btn-pip');
  if (btn) btn.classList.add('active');
});

// ── Timer durée d'appel ────────────────────────────────────────
function _demarrerTimerAppel() {
  _rtcTimerSec = 0;
  document.getElementById('vid-timer').style.display = 'block';
  if (_rtcTimerInterval) clearInterval(_rtcTimerInterval);
  _rtcTimerInterval = setInterval(function() {
    _rtcTimerSec++;
    var m = String(Math.floor(_rtcTimerSec / 60)).padStart(2, '0');
    var s = String(_rtcTimerSec % 60).padStart(2, '0');
    document.getElementById('vid-timer-val').textContent = m + ':' + s;
  }, 1000);

  // ═══ ENREGISTREMENT AUDIO AUTO (côté MC seulement) ═══
  // On démarre une seule fois, si on est caller (MC) et pas déjà en cours
  if (_rtcRole === 'caller' && !_audioRec.recorder) {
    // ═══ CALL LOG : le terrain a décroché ═══
    try { _callLogAnswered(); } catch(e){}

    // Différer de 2 secondes pour laisser le navigateur établir l'audio remote proprement
    // (sur certains navigateurs, le clone de track avant que play() ait réussi casse le son)
    setTimeout(function() {
      try {
        // Récupérer le stream distant depuis la vidéo
        var remoteVid = document.getElementById('vid-remote');
        var remoteStream = (remoteVid && remoteVid.srcObject) ? remoteVid.srcObject : null;
        // Si pas de remoteStream encore, on abandonne (plutôt que de risquer de casser l'audio)
        if (!remoteStream || remoteStream.getAudioTracks().length === 0) {
          console.warn('[AUDIO REC] Pas de stream remote disponible, enregistrement annulé');
          return;
        }
        // Vérifier qu'on n'a pas déjà raccroché entre-temps
        if (!_rtcPeer || _rtcRole !== 'caller') return;

        // Nom de l'agent terrain (dérivé du dossier si dispo)
        var nomTerrain = '';
        try {
          if (_rtcDossierId && typeof dossiers !== 'undefined' && dossiers[_rtcDossierId]) {
            nomTerrain = dossiers[_rtcDossierId].agent || '';
          }
        } catch(e){}

        // Vérifier que le son fonctionne AVANT de démarrer l'enregistrement
        // Si le remote est muté ou pause, on annule l'enregistrement pour préserver le son
        if (remoteVid.paused || remoteVid.muted || remoteVid.volume === 0) {
          console.warn('[AUDIO REC] Vidéo remote pas prête (paused/muted/volume=0), retry dans 2s');
          // Retry une fois
          setTimeout(function() {
            if (!_rtcPeer || _rtcRole !== 'caller') return;
            if (remoteVid.paused || remoteVid.muted || remoteVid.volume === 0) {
              console.warn('[AUDIO REC] Toujours pas prête, abandon de l\'enregistrement (priorité au son)');
              return;
            }
            _audioRecStart(_rtcLocalStream, remoteVid.srcObject, _rtcDossierId, nomTerrain);
          }, 2000);
          return;
        }

        _audioRecStart(_rtcLocalStream, remoteStream, _rtcDossierId, nomTerrain);
      } catch(e) {
        console.warn('[AUDIO REC] Démarrage différé KO:', e);
      }
    }, 2000);
  }
}

// ═══════════════════════════════════════════════════════════════════
