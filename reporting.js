/* ══ REPORTING (vue dédiée) ══════════════════════════════════ */
function majLabelReporting() {
  const debut = document.getElementById('rep-date-debut')?.value;
  const fin   = document.getElementById('rep-date-fin')?.value;
  const el    = document.getElementById('rep-periode-label');
  if (!el) return;
  if (debut && fin) {
    const fmtFr = v => { const p = v.split('-'); return p[2]+'/'+p[1]+'/'+p[0]; };
    el.style.display = 'block';
    el.innerHTML = debut === fin
      ? '📅 Journée du <strong>' + fmtFr(debut) + '</strong>'
      : '📅 Du <strong style="color:#FFC300">' + fmtFr(debut) + '</strong> &nbsp;→&nbsp; <strong style="color:#FFC300">' + fmtFr(fin) + '</strong>';
  } else {
    el.style.display = 'none';
  }
}

function setRepPeriode(type) {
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
  document.getElementById('rep-date-debut').value = debut;
  document.getElementById('rep-date-fin').value   = fin;
  majLabelReporting();
}

function exporterReporting(quoi) {
  const debut = document.getElementById('rep-date-debut')?.value;
  const fin   = document.getElementById('rep-date-fin')?.value;
  if (!debut || !fin) { toast('⚠ Sélectionnez une période.', 'er'); return; }
  if (debut > fin)    { toast('⚠ La date de début doit être avant la date de fin.', 'er'); return; }

  // Rapports de production — traitement direct
  if (['prod_agent','prod_global','heures_agents','rejets_acceptations','traitement_heure','aafo_username','aafo_zone','aafo_fonction'].includes(quoi)) {
    genererRapportProduction(quoi, debut, fin);
    return;
  }

  // Export Historique / GSM / Tout : appel direct avec les bonnes dates
  try {
    exporterPeriodeAvecDates(quoi, debut, fin);
  } catch (err) {
    console.error('[exporterReporting]', err);
    toast('✗ Erreur lors de l\'export : ' + err.message, 'er');
  }
}

// Nouvelle fonction qui prend les dates en paramètres (plus de dépendance aux anciens champs DOM)
function exporterPeriodeAvecDates(quoi, debut, fin) {
  if (!debut || !fin) { toast('⚠ Période invalide', 'er'); return; }

  const dDebut = new Date(debut + 'T00:00:00');
  const dFin   = new Date(fin   + 'T23:59:59');

  // Filtrer dossiers
  const toutsDossiers = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const dossiersFiltres = toutsDossiers.filter(d => {
    if (!d.created_at) return false;
    const dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin;
  });

  // Filtrer GSM
  const tousGSM = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const gsmFiltres = tousGSM.filter(d => {
    if (!d.date_creation) return false;
    const dt = new Date(d.date_creation + 'T00:00:00');
    return dt >= dDebut && dt <= dFin;
  });

  console.log('[exporterReporting] Période : ' + debut + ' → ' + fin);
  console.log('[exporterReporting] Dossiers filtrés : ' + dossiersFiltres.length + ' / ' + toutsDossiers.length);
  console.log('[exporterReporting] GSM filtrés : ' + gsmFiltres.length + ' / ' + tousGSM.length);

  const wb = XLSX.utils.book_new();
  const periode = debut + ' au ' + fin;

  // Feuille Dossiers MTN
  if (quoi === 'dossiers' || quoi === 'tout') {
    if (dossiersFiltres.length === 0) {
      if (quoi === 'dossiers') {
        toast('⚠ Aucun dossier MTN sur cette période (' + periode + ')', 'er');
        return;
      }
    } else {
      const data = [
        ['ID','Numéro MTN','Tous numéros','Agent WA','Date','Heure Réception','Heure Clôture','Statut','Agent de saisie','Processing Time','CRM','Appel vidéo'],
        ...dossiersFiltres.map(d => {
          let pt = '—';
          if (d.created_at && d.closed_at) {
            const s = d.closed_at - d.created_at;
            pt = s < 60 ? s + 's' : Math.floor(s/60) + 'min ' + (s%60) + 's';
          }
          return [
            d.id || '',
            d.numero_mtn || '',
            (d.numeros_all || [d.numero_mtn || '']).join(' / '),
            d.wa_agent || '',
            d.created_at ? new Date(d.created_at * 1000).toLocaleDateString('fr-FR') : '',
            d.heure_reception || '',
            d.heure_cloture || '',
            d.statut || '',
            d.agent_saisie || '',
            pt,
            d.resultat_crm || '',
            d.appel_video ? 'Oui' : 'Non'
          ];
        })
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      if (typeof styleHeaderSheet === 'function') styleHeaderSheet(ws, data[0].length);
      XLSX.utils.book_append_sheet(wb, ws, 'Dossiers MTN');
    }
  }

  // Feuille GROSS-ADD GSM
  if (quoi === 'gsm' || quoi === 'tout') {
    if (gsmFiltres.length === 0) {
      if (quoi === 'gsm') {
        toast('⚠ Aucune ligne GSM sur cette période (' + periode + ')', 'er');
        return;
      }
    } else {
      const data = [
        ['Agent','Numéro','Date','Coach Mobile','Constat Webcare','Type Pièce','Verbatim','Action Prise GSM','Statut Final','Traitement','Type ID','Raison Retard','Nb Captures'],
        ...gsmFiltres.map(d => [
          d.agent_ctrl || '', d.numero || '', d.date_creation || '',
          d.coach || '', d.constat || '', d.piece || '', d.verbatim || '',
          d.action || '', d.statut_final || '', d.traitement || '',
          d.type_id || '', d.raison || '', (d.captures || []).length
        ])
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      if (typeof styleHeaderSheet === 'function') styleHeaderSheet(ws, data[0].length);
      XLSX.utils.book_append_sheet(wb, ws, 'GROSS-ADD GSM');
    }
  }

  // Aucun onglet créé = aucune donnée
  if (!wb.SheetNames.length) {
    toast('⚠ Aucune donnée à exporter sur cette période (' + periode + ')', 'er');
    return;
  }

  // Feuille résumé (toujours ajoutée pour "tout")
  if (quoi === 'tout' || wb.SheetNames.length > 0) {
    const nbAcc = dossiersFiltres.filter(d => d.statut === 'accepte').length;
    const nbRej = dossiersFiltres.filter(d => d.statut === 'rejete').length;
    const nbGsmAcc = gsmFiltres.filter(d => d.action === 'Accepté' || d.action === 'Edité et Accepté').length;
    const resume = [
      ["RAPPORT D'ACTIVITÉ — " + periode],
      [''],
      ['DOSSIERS MTN', ''],
      ['Total dossiers', dossiersFiltres.length],
      ['Acceptés', nbAcc],
      ['Rejetés', nbRej],
      ['Taux acceptation', dossiersFiltres.length ? Math.round(nbAcc/dossiersFiltres.length*100) + '%' : '—'],
      [''],
      ['GROSS-ADD GSM', ''],
      ['Total lignes GSM', gsmFiltres.length],
      ['Acceptés GSM', nbGsmAcc],
      ['Taux acceptation GSM', gsmFiltres.length ? Math.round(nbGsmAcc/gsmFiltres.length*100) + '%' : '—']
    ];
    const wsR = XLSX.utils.aoa_to_sheet(resume);
    wsR['!cols'] = [{wch:30}, {wch:15}];
    XLSX.utils.book_append_sheet(wb, wsR, 'Résumé');
    // Mettre résumé en premier
    wb.SheetNames = ['Résumé', ...wb.SheetNames.filter(s => s !== 'Résumé')];
  }

  // Nom de fichier selon le type
  let filename;
  if (quoi === 'dossiers') filename = 'HISTORIQUE_' + debut + '_au_' + fin + '.xlsx';
  else if (quoi === 'gsm') filename = 'COMPILATION_GSM_' + debut + '_au_' + fin + '.xlsx';
  else filename = 'RAPPORT_COMPLET_' + debut + '_au_' + fin + '.xlsx';

  XLSX.writeFile(wb, filename);

  const nb = dossiersFiltres.length + gsmFiltres.length;
  toast('✅ Export réussi — ' + nb + ' ligne(s) exportée(s)', 'ok');
  try { ajouterLog('Export ' + quoi + ' : ' + nb + ' lignes sur ' + periode); } catch(e){}
}

// ── Générateur des rapports de production ─────────────────────
function genererRapportAAFOUsername(debut, fin) {
  var dDebut = new Date(debut + "T00:00:00");
  var dFin = new Date(fin + "T23:59:59");
  var tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var liste = tous.filter(function(d){
    if (!d.created_at) return false;
    var dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin && d.username_agent;
  });
  if (liste.length === 0) {
    toast("Aucun dossier avec username dans la periode", "er");
    return;
  }
  var par = {};
  liste.forEach(function(d){
    var k = d.username_agent;
    if (!par[k]) par[k] = { username: k, fonction: d.fonction_agent || "-", zone: d.zone_agent || "-", recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, en_attente: 0, waits: [], procs: [] };
    par[k].recus++;
    if (d.statut === "accepte") par[k].acceptes++;
    else if (d.statut === "rejete") par[k].rejetes++;
    else if (d.statut === "en_cours") par[k].en_cours++;
    else if (d.statut === "en_attente") par[k].en_attente++;
    // Calcul waiting/processing
    try {
      if (d.created_at && d.heure_prise) {
        var dC = new Date(d.created_at * 1000);
        var pp = d.heure_prise.split(":");
        var ww = (parseInt(pp[0],10)*60 + parseInt(pp[1],10)) - (dC.getHours()*60 + dC.getMinutes());
        if (ww >= 0 && ww < 1440) par[k].waits.push(ww);
      }
      if (d.heure_reception && d.heure_cloture) {
        var pr = d.heure_reception.split(":"), pc = d.heure_cloture.split(":");
        var pp2 = Math.abs((parseInt(pc[0],10)*60+parseInt(pc[1],10)) - (parseInt(pr[0],10)*60+parseInt(pr[1],10)));
        if (pp2 >= 0 && pp2 < 1440) par[k].procs.push(pp2);
      }
    } catch(e){}
  });
  function _moy(a){ if(!a||!a.length) return "-"; var s=a.reduce(function(x,y){return x+y;},0); return Math.round(s/a.length) + " min"; }
  var rows = Object.values(par).sort(function(a,b){ return b.recus - a.recus; });
  var wb = XLSX.utils.book_new();
  var data = [["Username","Fonction","Zone","Recus","Acceptes","Rejetes","En cours","En attente","Attente moy.","Traitement moy.","Taux acceptation"]];
  rows.forEach(function(r){
    var traites = r.acceptes + r.rejetes;
    var taux = traites > 0 ? Math.round(r.acceptes/traites*100) + "%" : "-";
    data.push([r.username, r.fonction, r.zone, r.recus, r.acceptes, r.rejetes, r.en_cours, r.en_attente, _moy(r.waits), _moy(r.procs), taux]);
  });
  var ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [{wch:18},{wch:18},{wch:16},{wch:8},{wch:10},{wch:8},{wch:9},{wch:11},{wch:14},{wch:16},{wch:14}];
  XLSX.utils.book_append_sheet(wb, ws, "Par Username");
  XLSX.writeFile(wb, "aafo_par_username_" + debut + "_au_" + fin + ".xlsx");
  toast("Rapport exporte (" + rows.length + " agents)", "ok");
}

function genererRapportAAFOZone(debut, fin) {
  var dDebut = new Date(debut + "T00:00:00");
  var dFin = new Date(fin + "T23:59:59");
  var tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var liste = tous.filter(function(d){
    if (!d.created_at) return false;
    var dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin && d.zone_agent;
  });
  if (liste.length === 0) {
    toast("Aucun dossier avec zone dans la periode", "er");
    return;
  }
  var par = {};
  liste.forEach(function(d){
    var k = d.zone_agent;
    if (!par[k]) par[k] = { zone: k, agents: new Set(), recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, en_attente: 0, waits: [], procs: [] };
    par[k].recus++;
    if (d.username_agent) par[k].agents.add(d.username_agent);
    if (d.statut === "accepte") par[k].acceptes++;
    else if (d.statut === "rejete") par[k].rejetes++;
    else if (d.statut === "en_cours") par[k].en_cours++;
    else if (d.statut === "en_attente") par[k].en_attente++;
    try {
      if (d.created_at && d.heure_prise) {
        var dC = new Date(d.created_at * 1000);
        var pp = d.heure_prise.split(":");
        var ww = (parseInt(pp[0],10)*60 + parseInt(pp[1],10)) - (dC.getHours()*60 + dC.getMinutes());
        if (ww >= 0 && ww < 1440) par[k].waits.push(ww);
      }
      if (d.heure_reception && d.heure_cloture) {
        var pr = d.heure_reception.split(":"), pc = d.heure_cloture.split(":");
        var pp2 = Math.abs((parseInt(pc[0],10)*60+parseInt(pc[1],10)) - (parseInt(pr[0],10)*60+parseInt(pr[1],10)));
        if (pp2 >= 0 && pp2 < 1440) par[k].procs.push(pp2);
      }
    } catch(e){}
  });
  function _moyZ(a){ if(!a||!a.length) return "-"; var s=a.reduce(function(x,y){return x+y;},0); return Math.round(s/a.length) + " min"; }
  var rows = Object.values(par).sort(function(a,b){ return b.recus - a.recus; });
  var wb = XLSX.utils.book_new();
  var data = [["Zone","Nb agents","Recus","Acceptes","Rejetes","En cours","En attente","Attente moy.","Traitement moy.","Taux acceptation"]];
  rows.forEach(function(r){
    var traites = r.acceptes + r.rejetes;
    var taux = traites > 0 ? Math.round(r.acceptes/traites*100) + "%" : "-";
    data.push([r.zone, r.agents.size, r.recus, r.acceptes, r.rejetes, r.en_cours, r.en_attente, _moyZ(r.waits), _moyZ(r.procs), taux]);
  });
  var ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [{wch:18},{wch:10},{wch:8},{wch:10},{wch:8},{wch:9},{wch:11},{wch:14},{wch:16},{wch:14}];
  XLSX.utils.book_append_sheet(wb, ws, "Par Zone");
  XLSX.writeFile(wb, "aafo_par_zone_" + debut + "_au_" + fin + ".xlsx");
  toast("Rapport exporte (" + rows.length + " zones)", "ok");
}

function genererRapportAAFOFonction(debut, fin) {
  var dDebut = new Date(debut + "T00:00:00");
  var dFin = new Date(fin + "T23:59:59");
  var tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var liste = tous.filter(function(d){
    if (!d.created_at) return false;
    var dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin && d.fonction_agent;
  });
  if (liste.length === 0) {
    toast("Aucun dossier avec fonction dans la periode", "er");
    return;
  }
  var par = {};
  liste.forEach(function(d){
    var k = d.fonction_agent;
    if (!par[k]) par[k] = { fonction: k, agents: new Set(), recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, en_attente: 0, waits: [], procs: [] };
    par[k].recus++;
    if (d.username_agent) par[k].agents.add(d.username_agent);
    if (d.statut === "accepte") par[k].acceptes++;
    else if (d.statut === "rejete") par[k].rejetes++;
    else if (d.statut === "en_cours") par[k].en_cours++;
    else if (d.statut === "en_attente") par[k].en_attente++;
    try {
      if (d.created_at && d.heure_prise) {
        var dC = new Date(d.created_at * 1000);
        var pp = d.heure_prise.split(":");
        var ww = (parseInt(pp[0],10)*60 + parseInt(pp[1],10)) - (dC.getHours()*60 + dC.getMinutes());
        if (ww >= 0 && ww < 1440) par[k].waits.push(ww);
      }
      if (d.heure_reception && d.heure_cloture) {
        var pr = d.heure_reception.split(":"), pc = d.heure_cloture.split(":");
        var pp2 = Math.abs((parseInt(pc[0],10)*60+parseInt(pc[1],10)) - (parseInt(pr[0],10)*60+parseInt(pr[1],10)));
        if (pp2 >= 0 && pp2 < 1440) par[k].procs.push(pp2);
      }
    } catch(e){}
  });
  function _moyF(a){ if(!a||!a.length) return "-"; var s=a.reduce(function(x,y){return x+y;},0); return Math.round(s/a.length) + " min"; }
  var rows = Object.values(par).sort(function(a,b){ return b.recus - a.recus; });
  var wb = XLSX.utils.book_new();
  var data = [["Fonction","Nb agents","Recus","Acceptes","Rejetes","En cours","En attente","Attente moy.","Traitement moy.","Taux acceptation"]];
  rows.forEach(function(r){
    var traites = r.acceptes + r.rejetes;
    var taux = traites > 0 ? Math.round(r.acceptes/traites*100) + "%" : "-";
    data.push([r.fonction, r.agents.size, r.recus, r.acceptes, r.rejetes, r.en_cours, r.en_attente, _moyF(r.waits), _moyF(r.procs), taux]);
  });
  var ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [{wch:20},{wch:10},{wch:8},{wch:10},{wch:8},{wch:9},{wch:11},{wch:14},{wch:16},{wch:14}];
  XLSX.utils.book_append_sheet(wb, ws, "Par Fonction");
  XLSX.writeFile(wb, "aafo_par_fonction_" + debut + "_au_" + fin + ".xlsx");
  toast("Rapport exporte (" + rows.length + " fonctions)", "ok");
}

function genererRapportTraitementHeure(debut, fin) {
  var dDebut = new Date(debut + "T00:00:00");
  var dFin = new Date(fin + "T23:59:59");
  var tousDossiers = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var dossiersFiltres = tousDossiers.filter(function(d){
    if (d.created_at === undefined || d.created_at === null) return false;
    var dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin;
  });
  if (dossiersFiltres.length === 0) {
    toast("Aucun dossier dans la periode selectionnee", "er");
    return;
  }
  var parDateHeure = {};
  dossiersFiltres.forEach(function(d){
    var dt = new Date(d.created_at * 1000);
    var date = dt.toISOString().slice(0,10);
    var heure = String(dt.getHours()).padStart(2,"0") + "h";
    var key = date + "|" + heure;
    if (parDateHeure[key] === undefined) parDateHeure[key] = { date: date, heure: heure, recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, en_attente: 0 };
    parDateHeure[key].recus++;
    if (d.statut === "accepte") parDateHeure[key].acceptes++;
    else if (d.statut === "rejete") parDateHeure[key].rejetes++;
    else if (d.statut === "en_cours") parDateHeure[key].en_cours++;
    else if (d.statut === "en_attente") parDateHeure[key].en_attente++;
  });
  var rows = Object.values(parDateHeure).sort(function(a,b){
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.heure.localeCompare(b.heure);
  });
  var wb = XLSX.utils.book_new();
  var data = [["Date","Heure","Recus","Acceptes","Rejetes","En cours","En attente","Taux acceptation"]];
  rows.forEach(function(r){
    var traites = r.acceptes + r.rejetes;
    var taux = traites > 0 ? Math.round(r.acceptes/traites*100) + "%" : "-";
    data.push([r.date, r.heure, r.recus, r.acceptes, r.rejetes, r.en_cours, r.en_attente, taux]);
  });
  var ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [{wch:12},{wch:8},{wch:8},{wch:10},{wch:8},{wch:9},{wch:11},{wch:14}];
  XLSX.utils.book_append_sheet(wb, ws, "Traitement par heure");
  XLSX.writeFile(wb, "traitement_par_heure_" + debut + "_au_" + fin + ".xlsx");
  toast("Rapport exporte (" + rows.length + " lignes)", "ok");
}

function genererRapportProduction(type, debut, fin) {
  if (type === "traitement_heure") {
    genererRapportTraitementHeure(debut, fin);
    return;
  }
  if (type === "aafo_username") {
    genererRapportAAFOUsername(debut, fin);
    return;
  }
  if (type === "aafo_zone") {
    genererRapportAAFOZone(debut, fin);
    return;
  }
  if (type === "aafo_fonction") {
    genererRapportAAFOFonction(debut, fin);
    return;
  }
  const dDebut = new Date(debut + 'T00:00:00');
  const dFin   = new Date(fin   + 'T23:59:59');

  const toutsDossiers = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const dossiers_p = toutsDossiers.filter(d => {
    const dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin;
  });

  const logs = JSON.parse(localStorage.getItem(CLE_LOGS) || '[]').filter(l => {
    const dt = new Date(l.ts);
    return dt >= dDebut && dt <= dFin;
  });

  const wb = XLSX.utils.book_new();
  const periode = debut + ' au ' + fin;

  // ── RAPPORT 1 : Production par agent ────────────────────────
  if (type === 'prod_agent') {
    const parAgent = {};
    dossiers_p.forEach(d => {
      const a = d.agent_saisie || '(non assigné)';
      if (!parAgent[a]) parAgent[a] = { total:0, acceptes:0, rejetes:0, en_cours:0, en_attente:0, appels_video:0, temps_total:0, nb_temps:0 };
      parAgent[a].total++;
      if (d.statut === 'accepte')    parAgent[a].acceptes++;
      if (d.statut === 'rejete')     parAgent[a].rejetes++;
      if (d.statut === 'en_cours')   parAgent[a].en_cours++;
      if (d.statut === 'en_attente') parAgent[a].en_attente++;
      if (d.appel_video) parAgent[a].appels_video++;
      if (d.created_at && d.closed_at) {
        parAgent[a].temps_total += (d.closed_at - d.created_at);
        parAgent[a].nb_temps++;
      }
    });

    const rows = [['Agent','Total dossiers','Acceptés','Rejetés','En cours','En attente','Appels vidéo','Taux acceptation','Taux rejet','Temps moyen traitement']];
    Object.entries(parAgent).sort((a,b) => b[1].total - a[1].total).forEach(([nom, s]) => {
      const txAcc = s.total ? Math.round(s.acceptes / s.total * 100) + '%' : '0%';
      const txRej = s.total ? Math.round(s.rejetes  / s.total * 100) + '%' : '0%';
      const tMoy  = s.nb_temps ? formatDuree(s.temps_total / s.nb_temps * 1000) : '—';
      rows.push([nom, s.total, s.acceptes, s.rejetes, s.en_cours, s.en_attente, s.appels_video, txAcc, txRej, tMoy]);
    });

    // Ligne totaux
    const tot = { total:0, acc:0, rej:0, ec:0, ea:0, av:0 };
    Object.values(parAgent).forEach(s => { tot.total+=s.total; tot.acc+=s.acceptes; tot.rej+=s.rejetes; tot.ec+=s.en_cours; tot.ea+=s.en_attente; tot.av+=s.appels_video; });
    rows.push(['TOTAL', tot.total, tot.acc, tot.rej, tot.ec, tot.ea, tot.av,
      tot.total ? Math.round(tot.acc/tot.total*100)+'%' : '0%',
      tot.total ? Math.round(tot.rej/tot.total*100)+'%' : '0%', '—']);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    styleHeaderSheet(ws, rows[0].length);
    XLSX.utils.book_append_sheet(wb, ws, 'Production par agent');
    XLSX.writeFile(wb, 'rapport_production_agent_' + debut + '_' + fin + '.xlsx');
    toast('✅ Rapport production par agent exporté', 'ok');
    return;
  }

  // ── RAPPORT 2 : Production globale ──────────────────────────
  if (type === 'prod_global') {
    // KPIs globaux
    const total   = dossiers_p.length;
    const acc     = dossiers_p.filter(d => d.statut === 'accepte').length;
    const rej     = dossiers_p.filter(d => d.statut === 'rejete').length;
    const ec      = dossiers_p.filter(d => d.statut === 'en_cours').length;
    const ea      = dossiers_p.filter(d => d.statut === 'en_attente').length;
    const av      = dossiers_p.filter(d => d.appel_video).length;
    const tpsMoy  = (() => {
      const vals = dossiers_p.filter(d => d.created_at && d.closed_at).map(d => d.closed_at - d.created_at);
      return vals.length ? formatDuree(vals.reduce((a,b)=>a+b,0)/vals.length*1000) : '—';
    })();

    const wsKpi = XLSX.utils.aoa_to_sheet([
      ['Indicateur','Valeur'],
      ['Période', periode],
      ['Total dossiers', total],
      ['Acceptés', acc],
      ['Rejetés', rej],
      ['En cours', ec],
      ['En attente', ea],
      ['Appels vidéo', av],
      ['Taux acceptation', total ? Math.round(acc/total*100)+'%' : '0%'],
      ['Taux rejet', total ? Math.round(rej/total*100)+'%' : '0%'],
      ['Temps moyen traitement', tpsMoy],
    ]);
    styleHeaderSheet(wsKpi, 2);
    XLSX.utils.book_append_sheet(wb, wsKpi, 'KPIs globaux');

    // Production par jour
    const parJour = {};
    dossiers_p.forEach(d => {
      const j = new Date(d.created_at*1000).toLocaleDateString('fr-FR');
      if (!parJour[j]) parJour[j] = { total:0, acc:0, rej:0 };
      parJour[j].total++;
      if (d.statut==='accepte') parJour[j].acc++;
      if (d.statut==='rejete')  parJour[j].rej++;
    });
    const rowsJour = [['Date','Total','Acceptés','Rejetés','Taux acceptation']];
    Object.entries(parJour).forEach(([j, s]) => {
      rowsJour.push([j, s.total, s.acc, s.rej, s.total ? Math.round(s.acc/s.total*100)+'%' : '0%']);
    });
    const wsJour = XLSX.utils.aoa_to_sheet(rowsJour);
    styleHeaderSheet(wsJour, 5);
    XLSX.utils.book_append_sheet(wb, wsJour, 'Production par jour');

    // Production par heure
    const parHeure = {};
    for(let h=0;h<24;h++) parHeure[h] = { total:0, acc:0, rej:0 };
    dossiers_p.forEach(d => {
      const h = new Date(d.created_at*1000).getHours();
      parHeure[h].total++;
      if (d.statut==='accepte') parHeure[h].acc++;
      if (d.statut==='rejete')  parHeure[h].rej++;
    });
    const rowsH = [['Heure','Total','Acceptés','Rejetés']];
    for(let h=0;h<24;h++) rowsH.push([h+'h00', parHeure[h].total, parHeure[h].acc, parHeure[h].rej]);
    const wsH = XLSX.utils.aoa_to_sheet(rowsH);
    styleHeaderSheet(wsH, 4);
    XLSX.utils.book_append_sheet(wb, wsH, 'Production par heure');

    XLSX.writeFile(wb, 'rapport_production_globale_' + debut + '_' + fin + '.xlsx');
    toast('✅ Rapport production globale exporté', 'ok');
    return;
  }

  // ── RAPPORT 3 : Heures agents (connexion/déconnexion/pauses) ─
  if (type === 'heures_agents') {
    // Extraire depuis les logs
    const parAgent = {};
    logs.forEach(l => {
      if (!l.msg) return;
      const msg = l.msg;
      const dt  = new Date(l.ts);
      const heure = dt.toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'});
      const date  = dt.toLocaleDateString('fr-FR');

      // Connexion
      const mConn = msg.match(/^(.+?) (?:connecté|s'est connecté|connected)/i);
      if (mConn) {
        const a = mConn[1].trim();
        if (!parAgent[a]) parAgent[a] = { connexions:[], deconnexions:[], pauses:[], nb_pauses:0, duree_pauses:0 };
        parAgent[a].connexions.push(date + ' ' + heure);
      }
      // Déconnexion
      const mDec = msg.match(/^(.+?) (?:déconnecté|s'est déconnecté|disconnected)/i);
      if (mDec) {
        const a = mDec[1].trim();
        if (!parAgent[a]) parAgent[a] = { connexions:[], deconnexions:[], pauses:[], nb_pauses:0, duree_pauses:0 };
        parAgent[a].deconnexions.push(date + ' ' + heure);
      }
      // Pause
      const mPause = msg.match(/^(.+?) a pris une pause/i);
      if (mPause) {
        const a = mPause[1].trim();
        if (!parAgent[a]) parAgent[a] = { connexions:[], deconnexions:[], pauses:[], nb_pauses:0, duree_pauses:0 };
        parAgent[a].nb_pauses++;
        parAgent[a].pauses.push({ debut: date + ' ' + heure, fin: '', duree: '' });
      }
      // Reprise
      const mReprise = msg.match(/^(.+?) a repris après (.+)/i);
      if (mReprise) {
        const a = mReprise[1].trim();
        const dur = mReprise[2].trim();
        if (parAgent[a] && parAgent[a].pauses.length) {
          const last = parAgent[a].pauses[parAgent[a].pauses.length - 1];
          last.fin   = date + ' ' + heure;
          last.duree = dur;
        }
      }
    });

    // Feuille résumé par agent
    const rowsResume = [['Agent','Nb connexions','1ère connexion','Dernière connexion','Nb déconnexions','Nb pauses']];
    Object.entries(parAgent).forEach(([nom, s]) => {
      rowsResume.push([
        nom,
        s.connexions.length,
        s.connexions[0] || '—',
        s.connexions[s.connexions.length-1] || '—',
        s.deconnexions.length,
        s.nb_pauses
      ]);
    });
    if (!rowsResume.length || rowsResume.length === 1) rowsResume.push(['Aucune donnée de connexion trouvée','','','','','']);
    const wsResume = XLSX.utils.aoa_to_sheet(rowsResume);
    styleHeaderSheet(wsResume, 6);
    XLSX.utils.book_append_sheet(wb, wsResume, 'Résumé agents');

    // Feuille détail pauses
    const rowsPauses = [['Agent','N° pause','Début pause','Fin pause','Durée']];
    Object.entries(parAgent).forEach(([nom, s]) => {
      s.pauses.forEach((p, i) => {
        rowsPauses.push([nom, i+1, p.debut, p.fin || '(en cours)', p.duree || '—']);
      });
    });
    if (rowsPauses.length === 1) rowsPauses.push(['Aucune pause enregistrée','','','','']);
    const wsPauses = XLSX.utils.aoa_to_sheet(rowsPauses);
    styleHeaderSheet(wsPauses, 5);
    XLSX.utils.book_append_sheet(wb, wsPauses, 'Détail pauses');

    // Feuille log complet
    const rowsLog = [['Date','Heure','Événement']];
    logs.forEach(l => {
      const dt = new Date(l.ts);
      rowsLog.push([dt.toLocaleDateString('fr-FR'), dt.toLocaleTimeString('fr-FR'), l.msg]);
    });
    const wsLog = XLSX.utils.aoa_to_sheet(rowsLog);
    styleHeaderSheet(wsLog, 3);
    XLSX.utils.book_append_sheet(wb, wsLog, 'Log activité');

    XLSX.writeFile(wb, 'rapport_heures_agents_' + debut + '_' + fin + '.xlsx');
    toast('✅ Rapport heures agents exporté', 'ok');
    return;
  }

  // ── RAPPORT 4 : Rejets & Acceptations par agent ──────────────
  if (type === 'rejets_acceptations') {
    const parAgent = {};
    dossiers_p.forEach(d => {
      const a = d.agent_saisie || '(non assigné)';
      if (!parAgent[a]) parAgent[a] = { acceptes:0, rejetes:0, raisons:{} };
      if (d.statut === 'accepte') parAgent[a].acceptes++;
      if (d.statut === 'rejete') {
        parAgent[a].rejetes++;
        const r = d.raison_rejet || d.resultat_crm || 'Non spécifiée';
        parAgent[a].raisons[r] = (parAgent[a].raisons[r] || 0) + 1;
      }
    });

    // Feuille résumé
    const rowsResume = [['Agent','Acceptés','Rejetés','Total','Taux acceptation','Taux rejet']];
    Object.entries(parAgent).sort((a,b) => (b[1].acceptes+b[1].rejetes) - (a[1].acceptes+a[1].rejetes)).forEach(([nom, s]) => {
      const tot = s.acceptes + s.rejetes;
      rowsResume.push([nom, s.acceptes, s.rejetes, tot,
        tot ? Math.round(s.acceptes/tot*100)+'%' : '0%',
        tot ? Math.round(s.rejetes/tot*100)+'%'  : '0%']);
    });
    const wsResume = XLSX.utils.aoa_to_sheet(rowsResume);
    styleHeaderSheet(wsResume, 6);
    XLSX.utils.book_append_sheet(wb, wsResume, 'Résumé');

    // Feuille raisons de rejet
    const toutesRaisons = {};
    dossiers_p.filter(d => d.statut==='rejete').forEach(d => {
      const r = d.raison_rejet || d.resultat_crm || 'Non spécifiée';
      toutesRaisons[r] = (toutesRaisons[r] || 0) + 1;
    });
    const rowsRaisons = [['Raison de rejet','Nombre','%']];
    const totRej = dossiers_p.filter(d=>d.statut==='rejete').length;
    Object.entries(toutesRaisons).sort((a,b)=>b[1]-a[1]).forEach(([r,n]) => {
      rowsRaisons.push([r, n, totRej ? Math.round(n/totRej*100)+'%' : '0%']);
    });
    if (rowsRaisons.length === 1) rowsRaisons.push(['Aucun rejet sur la période','0','0%']);
    const wsRaisons = XLSX.utils.aoa_to_sheet(rowsRaisons);
    styleHeaderSheet(wsRaisons, 3);
    XLSX.utils.book_append_sheet(wb, wsRaisons, 'Raisons de rejet');

    // Feuille détail rejets par agent
    const rowsDetail = [['Agent','Raison de rejet','Nombre']];
    Object.entries(parAgent).forEach(([nom, s]) => {
      Object.entries(s.raisons).sort((a,b)=>b[1]-a[1]).forEach(([r,n]) => {
        rowsDetail.push([nom, r, n]);
      });
    });
    if (rowsDetail.length === 1) rowsDetail.push(['Aucun rejet','—','0']);
    const wsDetail = XLSX.utils.aoa_to_sheet(rowsDetail);
    styleHeaderSheet(wsDetail, 3);
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Rejets par agent');

    XLSX.writeFile(wb, 'rapport_rejets_acceptations_' + debut + '_' + fin + '.xlsx');
    toast('✅ Rapport rejets & acceptations exporté', 'ok');
    return;
  }
}

function exporterPeriode(quoi) {
  const debut = document.getElementById('exp-date-debut').value;
  const fin   = document.getElementById('exp-date-fin').value;
  const info  = document.getElementById('exp-info');

  if (!debut || !fin) { info.textContent = '⚠ Sélectionnez une période.'; info.style.color='#dc2626'; return; }
  if (debut > fin)    { info.textContent = '⚠ La date de début doit être avant la date de fin.'; info.style.color='#dc2626'; return; }

  const dDebut = new Date(debut + 'T00:00:00');
  const dFin   = new Date(fin   + 'T23:59:59');

  // Filtrer dossiers
  const toutsDossiers = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  const dossiersFiltres = toutsDossiers.filter(d => {
    const dt = new Date(d.created_at * 1000);
    return dt >= dDebut && dt <= dFin;
  });

  // Filtrer GSM
  const tousGSM = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  const gsmFiltres = tousGSM.filter(d => {
    if (!d.date_creation) return false;
    const dt = new Date(d.date_creation + 'T00:00:00');
    return dt >= dDebut && dt <= dFin;
  });

  const wb = XLSX.utils.book_new();
  const periode = debut + ' au ' + fin;

  if (quoi === 'dossiers' || quoi === 'tout') {
    if (!dossiersFiltres.length) { info.textContent = '⚠ Aucun dossier sur cette période.'; info.style.color='#d97706'; if (quoi==='dossiers') return; }
    else {
      const data = [
        ['ID','Numéro MTN','Tous numéros','Agent WA','Date','Heure Réception','Heure Clôture','Statut','Agent de saisie','Processing Time','CRM','Appel vidéo'],
        ...dossiersFiltres.map(d => {
          let pt = '—';
          if (d.created_at && d.closed_at) {
            const s = d.closed_at - d.created_at;
            pt = s < 60 ? s+'s' : Math.floor(s/60)+'min '+(s%60)+'s';
          }
          return [
            d.id,
            d.numero_mtn,
            (d.numeros_all||[d.numero_mtn]).join(' / '),
            d.wa_agent||'',
            new Date(d.created_at*1000).toLocaleDateString('fr-FR'),
            d.heure_reception||'',
            d.heure_cloture||'',
            d.statut,
            d.agent_saisie||'',
            pt,
            d.resultat_crm||'',
            d.appel_video?'Oui':'Non'
          ];
        })
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      styleHeaderSheet(ws, data[0].length);
      XLSX.utils.book_append_sheet(wb, ws, 'Dossiers MTN');
    }
  }

  if (quoi === 'gsm' || quoi === 'tout') {
    if (!gsmFiltres.length) { info.textContent = '⚠ Aucune ligne GSM sur cette période.'; info.style.color='#d97706'; if (quoi==='gsm') return; }
    else {
      const data = [
        ['Agent','Numéro','Date','Coach Mobile','Constat Webcare','Type Pièce','Verbatim','Action Prise GSM','Statut Final','Traitement','Type ID','Raison Retard','Nb Captures'],
        ...gsmFiltres.map(d => [d.agent_ctrl,d.numero,d.date_creation,d.coach,d.constat,d.piece,d.verbatim,d.action,d.statut_final,d.traitement,d.type_id,d.raison,(d.captures||[]).length])
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      styleHeaderSheet(ws, data[0].length);
      XLSX.utils.book_append_sheet(wb, ws, 'GROSS-ADD GSM');
    }
  }

  if (!wb.SheetNames.length) { info.textContent = '⚠ Aucune donnée à exporter sur cette période.'; info.style.color='#d97706'; return; }

  // Feuille résumé
  const nbAcc = dossiersFiltres.filter(d=>d.statut==='accepte').length;
  const nbRej = dossiersFiltres.filter(d=>d.statut==='rejete').length;
  const nbGsmAcc = gsmFiltres.filter(d=>d.action==='Accepté'||d.action==='Edité et Accepté').length;
  const resume = [
    ['RAPPORT D\'ACTIVITÉ — ' + periode],
    [''],
    ['DOSSIERS MTN',''],
    ['Total dossiers', dossiersFiltres.length],
    ['Acceptés', nbAcc],
    ['Rejetés', nbRej],
    ['Taux acceptation', dossiersFiltres.length ? Math.round(nbAcc/dossiersFiltres.length*100)+'%' : '—'],
    [''],
    ['GROSS-ADD GSM',''],
    ['Total lignes GSM', gsmFiltres.length],
    ['Acceptés GSM', nbGsmAcc],
    ['Taux acceptation GSM', gsmFiltres.length ? Math.round(nbGsmAcc/gsmFiltres.length*100)+'%' : '—'],
  ];
  const wsR = XLSX.utils.aoa_to_sheet(resume);
  wsR['!cols'] = [{wch:30},{wch:15}];
  XLSX.utils.book_append_sheet(wb, wsR, 'Résumé');
  // Mettre résumé en premier
  wb.SheetNames = ['Résumé', ...wb.SheetNames.filter(s => s !== 'Résumé')];

  XLSX.writeFile(wb, 'RAPPORT_' + debut + '_au_' + fin + '.xlsx');
  const nb = dossiersFiltres.length + gsmFiltres.length;
  info.textContent = '✓ ' + nb + ' ligne(s) exportée(s) — ' + periode;
  info.style.color = '#16a34a';
  ajouterLog('Export Excel période ' + periode + ' (' + quoi + ')');
}

function exporterGSMSup() {
  const liste = JSON.parse(localStorage.getItem(CLE_GSM) || '[]');
  if (!liste.length) { toast('Aucune donnée à exporter','er'); return; }

  const wb = XLSX.utils.book_new();

  // Feuille 1 : Toutes les lignes
  const data1 = [
    ['Agent','Numéro','Date','Coach Mobile','Constat Webcare','Type Pièce','Verbatim','Action Prise GSM','Statut Final','Traitement','Type ID','Raison Retard','Nb Captures'],
    ...liste.map(d => [d.agent_ctrl,d.numero,d.date_creation,d.coach,d.constat,d.piece,d.verbatim,d.action,d.statut_final,d.traitement,d.type_id,d.raison,(d.captures||[]).length])
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(data1);
  styleHeaderSheet(ws1, data1[0].length);
  XLSX.utils.book_append_sheet(wb, ws1, 'Toutes les lignes');

  // Feuille 2 : Performance par agent
  const parAgent = {};
  liste.forEach(d => {
    const a = d.agent_ctrl || '—';
    if (!parAgent[a]) parAgent[a] = {total:0,acc:0,rej:0,deja:0};
    parAgent[a].total++;
    if (d.action==='Accepté'||d.action==='Edité et Accepté') parAgent[a].acc++;
    else if (d.action==='A rejeter'||d.action==='Numéro déjà accepté/A rejeter') parAgent[a].rej++;
    else if (d.action==='Numéro déjà accepté') parAgent[a].deja++;
  });
  const data2 = [
    ['Agent','Total','Acceptés','A rejeter','Déjà acceptés','Taux acceptation'],
    ...Object.entries(parAgent).map(([nom,s]) => [nom, s.total, s.acc, s.rej, s.deja, s.total ? Math.round(s.acc/s.total*100)+'%' : '0%'])
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(data2);
  styleHeaderSheet(ws2, data2[0].length);
  XLSX.utils.book_append_sheet(wb, ws2, 'Performance agents');

  XLSX.writeFile(wb, 'RAPPORT_GSM_' + new Date().toISOString().split('T')[0] + '.xlsx');
  toast('Rapport Excel téléchargé ✓', 'ok');
}

