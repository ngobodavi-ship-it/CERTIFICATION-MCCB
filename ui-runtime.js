/* ═══════════════════════════════════════════════════════════════════
   UI RUNTIME — Mini-scripts UI auto-exécutés
   Tous les patchs d'affichage qui surveillent le DOM en continu
   (setInterval, MutationObserver, etc.)
   ═══════════════════════════════════════════════════════════════════ */

/* ─── hide-call-sections ─── */
(function() {
  function hideCallSections() {
    // Cacher la section "Rapport des appels video" et son contenu (jusqu'au prochain separateur)
    var titres = document.querySelectorAll('span');
    titres.forEach(function(t) {
      if (t.textContent && (
        t.textContent.indexOf('Rapport des appels vidéo') !== -1 ||
        t.textContent.indexOf('Enregistrements audio des appels') !== -1
      )) {
        // Cacher le parent separateur
        var sep = t.closest('div[style*="margin:24px"]');
        if (sep) {
          sep.style.display = 'none';
          // Cacher aussi le bloc suivant (le contenu)
          var next = sep.nextElementSibling;
          if (next) next.style.display = 'none';
        }
      }
    });
  }
  
  // Lancer apres chargement et a chaque navigation
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hideCallSections);
  } else {
    hideCallSections();
  }
  // Re-cacher periodiquement au cas ou
  setInterval(hideCallSections, 2000);
})();

/* ─── toggle-retard-v2 ─── */
function toggleRetardBloc() {
  var bloc = document.getElementById('sup-retard-bloc');
  if (!bloc) return;
  // Trouver le conteneur du tableau (le div avec overflow-x:auto)
  var tableContainer = bloc.querySelector('div[style*="overflow-x"]');
  var toggle = document.getElementById('sup-retard-toggle');
  if (!tableContainer || !toggle) return;
  
  // Verifier l'etat actuel
  var estPlie = tableContainer.style.display === 'none';
  
  if (estPlie) {
    // DEPLIER
    tableContainer.style.display = 'block';
    toggle.textContent = '\u25bc';
  } else {
    // PLIER  
    tableContainer.style.display = 'none';
    toggle.textContent = '\u25b6';
  }
}

/* ─── injecter-btn-transfert-retard ─── */
(function() {
  function injecterBoutonsTransfert() {
    var tbody = document.getElementById('sup-retard-tbody');
    if (!tbody) return;
    var lignes = tbody.querySelectorAll('tr');
    lignes.forEach(function(tr) {
      // Eviter de re-ajouter le bouton si deja present
      if (tr.querySelector('.btn-transfert-retard')) return;
      // Recuperer le numero MTN dans la premiere cellule
      var firstTd = tr.querySelector('td');
      if (!firstTd) return;
      var numeroMtn = firstTd.textContent.trim().replace(/\D/g, '').substring(0, 9);
      // Trouver le dossier correspondant
      var dossierId = null;
      if (typeof dossiers === 'object' && dossiers) {
        for (var k in dossiers) {
          var d = dossiers[k];
          if (d && (d.numero_mtn === numeroMtn || (d.numeros_all && d.numeros_all.indexOf(numeroMtn) !== -1))) {
            dossierId = k;
            break;
          }
        }
      }
      // Ajouter la cellule avec le bouton
      var td = document.createElement('td');
      td.style.cssText = 'padding:6px 12px;text-align:center;border-bottom:1px solid #fca5a5;background:#fff8e1';
      if (dossierId && typeof ouvrirTransfert === 'function') {
        td.innerHTML = '<button class="btn-transfert-retard" onclick="ouvrirTransfert(\''+dossierId+'\')" style="padding:5px 10px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-size:10px;font-weight:700;cursor:pointer">🔀 Transférer</button>';
      } else {
        td.innerHTML = '<span style="color:#9ca3af;font-size:10px">—</span>';
      }
      tr.appendChild(td);
    });
  }
  // Lancer regulierement (le tableau se met a jour)
  setInterval(injecterBoutonsTransfert, 1500);
  if (document.readyState !== 'loading') {
    injecterBoutonsTransfert();
  } else {
    document.addEventListener('DOMContentLoaded', injecterBoutonsTransfert);
  }
})();


/* ─── js-actif-final (marquer le dossier en cours) ─── */
(function(){function marquer(){document.querySelectorAll(".bloc-dossier-actif").forEach(function(e){e.classList.remove("bloc-dossier-actif")});if(typeof actifId==="undefined"||!actifId)return;var b=document.querySelectorAll("button[onclick]");b.forEach(function(x){var o=x.getAttribute("onclick")||"";if(o.indexOf("ouvrir('"+actifId+"')")!==-1){var c=x.closest("div");if(c&&c.children.length<2)c=c.parentElement;if(c&&c.children.length<3){var p=c.parentElement;if(p&&p.tagName==="DIV")c=p}if(c)c.classList.add("bloc-dossier-actif")}})}setInterval(marquer,500);if(document.readyState!=="loading"){marquer()}else{document.addEventListener("DOMContentLoaded",marquer)}})();

/* ─── js-modal-blocage (popup STOP pour transfert) ─── */
window.afficherBlocage=function(titre,dossiers,action){var m=document.getElementById("modal-blocage");if(!m)return;document.getElementById("modal-blocage-titre").textContent=titre;document.getElementById("modal-blocage-message").innerHTML="Vous avez <strong style=\"color:#dc2626;font-size:18px\">"+dossiers.length+"</strong> dossier(s) en cours qui doivent etre traite(s) avant de "+action+" :";var h=dossiers.map(function(d){return "<div style=\"padding:4px 0;border-bottom:1px solid #fee2e2\"><span style=\"color:#dc2626\">></span> Dossier <strong>"+(d.numero_mtn||d.id)+"</strong></div>"}).join("");document.getElementById("modal-blocage-liste").innerHTML=h;m.style.display="flex"};

/* ─── js-demande-aide-v2 (agent demande de l'aide, sup écoute) ─── */
// AGENT : envoyer une demande d aide via le systeme de messages existant
function demanderAide() {
  if (typeof roleActif === 'undefined' || roleActif !== 'agent') {
    return;
  }
  if (!confirm("Demander de l aide au superviseur ?\n\nLe superviseur recevra une notification immediatement.")) {
    return;
  }
  
  var nomAgent = typeof agentNom !== 'undefined' ? agentNom : 'Agent';
  var dossierInfo = '';
  if (typeof actifId !== 'undefined' && actifId && typeof dossiers !== 'undefined' && dossiers[actifId]) {
    dossierInfo = ' (Dossier : ' + (dossiers[actifId].numero_mtn || actifId) + ')';
  }
  
  var msg = {
    id: Date.now(),
    texte: nomAgent + ' a besoin d\'aide urgent svp' + dossierInfo,
    type: 'urgent',
    heure: new Date().toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'}),
    date: new Date().toLocaleDateString('fr-FR'),
    from: 'agent_aide',
    agent: nomAgent
  };
  
  // Envoyer via Firebase dans /demandes_aide (separe des messages superviseur)
  if (typeof fbSet === 'function') {
    fbSet('demandes_aide/' + msg.id, msg).then(function() {
      if (typeof toast === 'function') toast('Demande d aide envoyee', 'ok');
    }).catch(function() {
      alert('Erreur. Reessayez.');
    });
  } else {
    alert('Service indisponible.');
  }
}

// SUPERVISEUR : ecouter les demandes d aide et les afficher avec la meme popup que les messages
(function() {
  var dejaVues = new Set();
  
  // Charger les demandes deja vues depuis localStorage (persiste apres F5)
  function chargerDejaVues() {
    try {
      var arr = JSON.parse(localStorage.getItem('mcc_aide_vues') || '[]');
      arr.forEach(function(id){ dejaVues.add(id); });
    } catch(e){}
  }
  chargerDejaVues();

  function ecouter() {
    if (typeof fbOnValue !== 'function') return;
    if (typeof roleActif === 'undefined' || (roleActif !== 'sup' && roleActif !== 'superviseur' && roleActif !== 'admin')) return;
    if (window._aideEcouteActive) return;
    window._aideEcouteActive = true;
    
    fbOnValue('demandes_aide', function(snap) {
      if (!snap || !snap.exists()) return;
      var all = snap.val();
      Object.keys(all).forEach(function(id) {
        if (dejaVues.has(id)) return;
        var d = all[id];
        if (!d) return;
        dejaVues.add(id);
        // Sauvegarder dans localStorage pour persistance
        try {
          var arr = JSON.parse(localStorage.getItem('mcc_aide_vues') || '[]');
          if (arr.indexOf(id) === -1) {
            arr.push(id);
            // Garder seulement les 200 dernieres pour ne pas saturer
            if (arr.length > 200) arr = arr.slice(-200);
            localStorage.setItem('mcc_aide_vues', JSON.stringify(arr));
          }
        } catch(e){}
        // Reutiliser la popup de notification existante !
        if (typeof afficherNotifMessage === 'function') {
          afficherNotifMessage(d);
        }
      });
    });
  }
  
  // Tenter d activer l ecoute regulierement
  setInterval(ecouter, 2000);
})();

/* ─── js-show-btn-aide ─── */
(function(){function surv(){var b=document.getElementById("btn-aide");if(!b)return;if(typeof roleActif!=="undefined"&&roleActif==="agent"){b.style.display="flex"}else{b.style.display="none"}}setInterval(surv,500);if(document.readyState!=="loading"){surv()}else{document.addEventListener("DOMContentLoaded",surv)}})();

/* ─── js-filtrer-transfert ─── */
function filtrerListeTransfert(){var i=document.getElementById("sup-transfert-recherche");if(!i)return;var q=i.value.trim().toLowerCase();var l=document.getElementById("sup-transfert-liste");if(!l)return;var items=l.children;for(var k=0;k<items.length;k++){var txt=items[k].textContent.toLowerCase();items[k].style.display=(!q||txt.indexOf(q)!==-1)?"":"none"}}

/* ─── js-filtrer-perf-agent ─── */
function remplirSelectEnCours(){var fec=document.getElementById("perf-filtre-encours");var t=document.getElementById("tbl-agents");if(!fec||!t)return;var rows=t.querySelectorAll("tr");var values=new Set();for(var k=0;k<rows.length;k++){var cells=rows[k].querySelectorAll("td");if(cells.length>=5){var ec=parseInt(cells[4].textContent.trim());if(!isNaN(ec))values.add(ec)}}var current=fec.value;var sorted=Array.from(values).sort(function(a,b){return a-b});fec.innerHTML="<option value=\"\">Filtrer En cours...</option>"+sorted.map(function(v){return "<option value=\""+v+"\""+(String(v)===current?" selected":"")+">"+v+" dossier(s)</option>"}).join("")}function filtrerPerfAgents(){var i=document.getElementById("perf-agent-recherche");var fec=document.getElementById("perf-filtre-encours");if(!i)return;var q=i.value.trim().toLowerCase();var nFiltre=fec&&fec.value.trim()!==""?parseInt(fec.value):null;var t=document.getElementById("tbl-agents");if(!t)return;var rows=t.querySelectorAll("tr");for(var k=0;k<rows.length;k++){var txt=rows[k].textContent.toLowerCase();var matchQ=(!q||txt.indexOf(q)!==-1);var matchEC=true;if(nFiltre!==null){var cells=rows[k].querySelectorAll("td");if(cells.length>=5){var enCours=parseInt(cells[4].textContent.trim())||0;matchEC=enCours===nFiltre}}rows[k].style.display=(matchQ&&matchEC)?"":"none"}}setInterval(function(){var fec=document.getElementById("perf-filtre-encours");if(fec&&document.activeElement!==fec)remplirSelectEnCours()},2000);

/* ─── js-tableau-aafo ─── */
window._vueAAFO = "username";

function basculerVueAAFO(vue) {
  window._vueAAFO = vue;
  // Mettre a jour les boutons
  var btns = { username: { el: "btn-aafo-username", color: "#7c3aed" }, zone: { el: "btn-aafo-zone", color: "#16a34a" }, fonction: { el: "btn-aafo-fonction", color: "#db2777" } };
  Object.keys(btns).forEach(function(k){
    var b = document.getElementById(btns[k].el);
    if (!b) return;
    if (k === vue) {
      b.style.background = btns[k].color;
      b.style.color = "#fff";
    } else {
      b.style.background = "#fff";
      b.style.color = btns[k].color;
    }
  });
  chargerTableauAAFO();
}

function chargerTableauAAFO() {
  var vue = window._vueAAFO || "username";
  var thead = document.getElementById("aafo-thead");
  var tbody = document.getElementById("tbl-aafo");
  if (!thead || !tbody) return;
  var recherche = (document.getElementById("aafo-recherche")?.value || "").trim().toLowerCase();

  // Recuperer les dossiers du JOUR
  var aujourdhui = new Date().toLocaleDateString("fr-FR");
  var tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var liste = tous.filter(function(d){
    return d.date === aujourdhui;
  });

  // ═══ HELPER : calculer waiting + processing pour un dossier ═══
  function _calculerTemps(d) {
    var w = null, p = null;
    try {
      // Waiting : created_at → heure_prise (en minutes)
      if (d.created_at && d.heure_prise) {
        var dCreated = new Date(d.created_at * 1000);
        var minCreated = dCreated.getHours() * 60 + dCreated.getMinutes();
        var pp = d.heure_prise.split(":");
        var minPrise = parseInt(pp[0], 10) * 60 + parseInt(pp[1], 10);
        var ww = minPrise - minCreated;
        if (ww >= 0 && ww < 1440) w = ww;
      }
      // Processing : heure_reception → heure_cloture
      if (d.heure_reception && d.heure_cloture) {
        var pr = d.heure_reception.split(":");
        var pc = d.heure_cloture.split(":");
        var minR = parseInt(pr[0], 10) * 60 + parseInt(pr[1], 10);
        var minC = parseInt(pc[0], 10) * 60 + parseInt(pc[1], 10);
        var pp2 = Math.abs(minC - minR);
        if (pp2 >= 0 && pp2 < 1440) p = pp2;
      }
    } catch(e){}
    return { w: w, p: p };
  }

  // ═══ HELPER : formater une moyenne en minutes ═══
  function _fmtMoy(arr) {
    if (!arr || arr.length === 0) return "—";
    var sum = arr.reduce(function(a,b){ return a+b; }, 0);
    var moy = Math.round(sum / arr.length);
    if (moy < 60) return moy + " min";
    return Math.floor(moy/60) + "h " + (moy%60) + "min";
  }

  // ═══ HELPER : couleur du waiting time ═══
  function _colorWait(moy) {
    if (moy === null || isNaN(moy)) return "#9ca3af";
    if (moy < 2) return "#16a34a";
    if (moy < 5) return "#6b7280";
    if (moy < 10) return "#f59e0b";
    return "#dc2626";
  }

  if (vue === "username") {
    thead.innerHTML = "<tr><th>Username</th><th>Fonction</th><th>Zone</th><th>Recus</th><th>Acceptes</th><th>Rejetes</th><th>En cours</th><th>⏱ Attente</th><th>⚙ Traitement</th><th>Taux</th></tr>";
    var par = {};
    liste.forEach(function(d){
      var k = d.username_agent || "(sans username)";
      if (!par[k]) par[k] = { username: k, fonction: d.fonction_agent || "-", zone: d.zone_agent || "-", recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, waits: [], procs: [] };
      par[k].recus++;
      if (d.statut === "accepte") par[k].acceptes++;
      else if (d.statut === "rejete") par[k].rejetes++;
      else if (d.statut === "en_cours") par[k].en_cours++;
      var t = _calculerTemps(d);
      if (t.w !== null) par[k].waits.push(t.w);
      if (t.p !== null) par[k].procs.push(t.p);
    });
    var rows = Object.values(par).filter(function(r){
      if (!recherche) return true;
      return (r.username + " " + r.fonction + " " + r.zone).toLowerCase().indexOf(recherche) !== -1;
    }).sort(function(a,b){ return b.recus - a.recus; });
    tbody.innerHTML = rows.map(function(r){
      var traites = r.acceptes + r.rejetes;
      var taux = traites > 0 ? Math.round(r.acceptes/traites*100) : 0;
      var col = taux >= 80 ? "#16a34a" : taux >= 60 ? "#d97706" : "#dc2626";
      var moyW = r.waits.length > 0 ? Math.round(r.waits.reduce(function(a,b){return a+b;},0) / r.waits.length) : null;
      var colW = _colorWait(moyW);
      return "<tr><td><strong>" + r.username + "</strong></td><td>" + r.fonction + "</td><td>" + r.zone + "</td><td>" + r.recus + "</td><td style=\"color:#16a34a;font-weight:700\">" + r.acceptes + "</td><td style=\"color:#dc2626;font-weight:700\">" + r.rejetes + "</td><td style=\"color:#d97706;font-weight:700\">" + r.en_cours + "</td><td style=\"color:" + colW + ";font-weight:700\">" + _fmtMoy(r.waits) + "</td><td style=\"color:#0d6efd;font-weight:700\">" + _fmtMoy(r.procs) + "</td><td><span style=\"color:" + col + ";font-weight:700\">" + (traites > 0 ? taux + "%" : "-") + "</span></td></tr>";
    }).join("") || "<tr><td colspan=\"10\" style=\"text-align:center;color:var(--muted);padding:16px\">Aucune donnée aujourd hui</td></tr>";
  }
  else if (vue === "zone") {
    thead.innerHTML = "<tr><th>Zone</th><th>Nb agents</th><th>Recus</th><th>Acceptes</th><th>Rejetes</th><th>En cours</th><th>⏱ Attente</th><th>⚙ Traitement</th><th>Taux</th></tr>";
    var par = {};
    liste.forEach(function(d){
      var k = d.zone_agent || "(sans zone)";
      if (!par[k]) par[k] = { zone: k, agents: new Set(), recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, waits: [], procs: [] };
      par[k].recus++;
      if (d.username_agent) par[k].agents.add(d.username_agent);
      if (d.statut === "accepte") par[k].acceptes++;
      else if (d.statut === "rejete") par[k].rejetes++;
      else if (d.statut === "en_cours") par[k].en_cours++;
      var t = _calculerTemps(d);
      if (t.w !== null) par[k].waits.push(t.w);
      if (t.p !== null) par[k].procs.push(t.p);
    });
    var rows = Object.values(par).filter(function(r){
      if (!recherche) return true;
      return r.zone.toLowerCase().indexOf(recherche) !== -1;
    }).sort(function(a,b){ return b.recus - a.recus; });
    tbody.innerHTML = rows.map(function(r){
      var traites = r.acceptes + r.rejetes;
      var taux = traites > 0 ? Math.round(r.acceptes/traites*100) : 0;
      var col = taux >= 80 ? "#16a34a" : taux >= 60 ? "#d97706" : "#dc2626";
      var moyW = r.waits.length > 0 ? Math.round(r.waits.reduce(function(a,b){return a+b;},0) / r.waits.length) : null;
      var colW = _colorWait(moyW);
      return "<tr><td><strong>" + r.zone + "</strong></td><td>" + r.agents.size + "</td><td>" + r.recus + "</td><td style=\"color:#16a34a;font-weight:700\">" + r.acceptes + "</td><td style=\"color:#dc2626;font-weight:700\">" + r.rejetes + "</td><td style=\"color:#d97706;font-weight:700\">" + r.en_cours + "</td><td style=\"color:" + colW + ";font-weight:700\">" + _fmtMoy(r.waits) + "</td><td style=\"color:#0d6efd;font-weight:700\">" + _fmtMoy(r.procs) + "</td><td><span style=\"color:" + col + ";font-weight:700\">" + (traites > 0 ? taux + "%" : "-") + "</span></td></tr>";
    }).join("") || "<tr><td colspan=\"9\" style=\"text-align:center;color:var(--muted);padding:16px\">Aucune donnée aujourd hui</td></tr>";
  }
  else if (vue === "fonction") {
    thead.innerHTML = "<tr><th>Fonction</th><th>Nb agents</th><th>Recus</th><th>Acceptes</th><th>Rejetes</th><th>En cours</th><th>⏱ Attente</th><th>⚙ Traitement</th><th>Taux</th></tr>";
    var par = {};
    liste.forEach(function(d){
      var k = d.fonction_agent || "(sans fonction)";
      if (!par[k]) par[k] = { fonction: k, agents: new Set(), recus: 0, acceptes: 0, rejetes: 0, en_cours: 0, waits: [], procs: [] };
      par[k].recus++;
      if (d.username_agent) par[k].agents.add(d.username_agent);
      if (d.statut === "accepte") par[k].acceptes++;
      else if (d.statut === "rejete") par[k].rejetes++;
      else if (d.statut === "en_cours") par[k].en_cours++;
      var t = _calculerTemps(d);
      if (t.w !== null) par[k].waits.push(t.w);
      if (t.p !== null) par[k].procs.push(t.p);
    });
    var rows = Object.values(par).filter(function(r){
      if (!recherche) return true;
      return r.fonction.toLowerCase().indexOf(recherche) !== -1;
    }).sort(function(a,b){ return b.recus - a.recus; });
    tbody.innerHTML = rows.map(function(r){
      var traites = r.acceptes + r.rejetes;
      var taux = traites > 0 ? Math.round(r.acceptes/traites*100) : 0;
      var col = taux >= 80 ? "#16a34a" : taux >= 60 ? "#d97706" : "#dc2626";
      var moyW = r.waits.length > 0 ? Math.round(r.waits.reduce(function(a,b){return a+b;},0) / r.waits.length) : null;
      var colW = _colorWait(moyW);
      return "<tr><td><strong>" + r.fonction + "</strong></td><td>" + r.agents.size + "</td><td>" + r.recus + "</td><td style=\"color:#16a34a;font-weight:700\">" + r.acceptes + "</td><td style=\"color:#dc2626;font-weight:700\">" + r.rejetes + "</td><td style=\"color:#d97706;font-weight:700\">" + r.en_cours + "</td><td style=\"color:" + colW + ";font-weight:700\">" + _fmtMoy(r.waits) + "</td><td style=\"color:#0d6efd;font-weight:700\">" + _fmtMoy(r.procs) + "</td><td><span style=\"color:" + col + ";font-weight:700\">" + (traites > 0 ? taux + "%" : "-") + "</span></td></tr>";
    }).join("") || "<tr><td colspan=\"9\" style=\"text-align:center;color:var(--muted);padding:16px\">Aucune donnée aujourd hui</td></tr>";
  }
}

// Auto-refresh toutes les 3 secondes
setInterval(function(){
  var t = document.getElementById("tbl-aafo");
  if (t && t.offsetParent !== null) chargerTableauAAFO();
}, 3000);

// Premier chargement
setTimeout(chargerTableauAAFO, 1000);

/* ─── js-top-rejets (top 10 motifs de rejet, auto-refresh 3s) ─── */
function chargerTop10Rejets() {
  var tblMotifs = document.getElementById("tbl-top-motifs");
  var tblUsers = document.getElementById("tbl-top-usernames-rejets");
  if (!tblMotifs || !tblUsers) return;

  var aujourdhui = new Date().toLocaleDateString("fr-FR");
  var tous = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || "[]");
  var rejetes = tous.filter(function(d){
    return d.date === aujourdhui && d.statut === "rejete";
  });

  // ── TOP 10 MOTIFS ──
  var parMotif = {};
  rejetes.forEach(function(d){
    var motif = (d.raison_rejet || "Non specifie").trim() || "Non specifie";
    parMotif[motif] = (parMotif[motif] || 0) + 1;
  });
  var motifsRows = Object.entries(parMotif).sort(function(a,b){return b[1]-a[1]}).slice(0,10);
  if (motifsRows.length === 0) {
    tblMotifs.innerHTML = "<tr><td colspan=\"3\" style=\"text-align:center;color:var(--muted);padding:16px\">Aucun rejet aujourd hui</td></tr>";
  } else {
    tblMotifs.innerHTML = motifsRows.map(function(r, i){
      var rang = i + 1;
      var medaille = rang === 1 ? "🥇" : rang === 2 ? "🥈" : rang === 3 ? "🥉" : rang;
      return "<tr><td style=\"font-weight:700;text-align:center\">" + medaille + "</td><td>" + r[0] + "</td><td style=\"text-align:right;color:#dc2626;font-weight:700\">" + r[1] + "</td></tr>";
    }).join("");
  }

  // ── TOP 10 USERNAMES AVEC PLUS DE REJETS ──
  var parUser = {};
  rejetes.forEach(function(d){
    var k = d.username_agent || "(sans username)";
    if (!parUser[k]) parUser[k] = { username: k, zone: d.zone_agent || "-", rejets: 0 };
    parUser[k].rejets++;
  });
  var usersRows = Object.values(parUser).sort(function(a,b){return b.rejets-a.rejets}).slice(0,10);
  if (usersRows.length === 0) {
    tblUsers.innerHTML = "<tr><td colspan=\"4\" style=\"text-align:center;color:var(--muted);padding:16px\">Aucun rejet aujourd hui</td></tr>";
  } else {
    tblUsers.innerHTML = usersRows.map(function(r, i){
      var rang = i + 1;
      var medaille = rang === 1 ? "🥇" : rang === 2 ? "🥈" : rang === 3 ? "🥉" : rang;
      return "<tr><td style=\"font-weight:700;text-align:center\">" + medaille + "</td><td><strong>" + r.username + "</strong></td><td>" + r.zone + "</td><td style=\"text-align:right;color:#dc2626;font-weight:700\">" + r.rejets + "</td></tr>";
    }).join("");
  }
}

// Auto-refresh toutes les 3 secondes
setInterval(function(){
  var t = document.getElementById("tbl-top-motifs");
  if (t && t.offsetParent !== null) chargerTop10Rejets();
}, 3000);

setTimeout(chargerTop10Rejets, 1200);

/* ─── js-reparer-comptes (utilitaire admin de réparation) ─── */
window.reparerComptesImportes = function() {
  if (!confirm("Cette action va SUPPRIMER tous les comptes importes automatiquement (id commencant par agent_) et les RECREER proprement avec role=agent. Continuer ?")) return;
  
  // 1. Charger les comptes actuels
  var comptes = [];
  try { comptes = JSON.parse(localStorage.getItem(CLE_COMPTES) || "[]"); } catch(e){}
  
  // 2. Identifier et supprimer les comptes importes
  var aSupprimer = comptes.filter(function(c){
    return c.id && c.id.indexOf("agent_") === 0;
  });
  console.log("Comptes a supprimer:", aSupprimer.length);
  aSupprimer.forEach(function(c){
    console.log("  - ID:", c.id, "| role:", c.role, "| matricule:", c.matricule);
    // Supprimer de Firebase
    if (typeof fbSet === "function") {
      try { fbSet("comptes/" + c.id, null); } catch(e){}
    }
  });
  
  // 3. Garder seulement les comptes non-importes
  var comptesPropres = comptes.filter(function(c){
    return !c.id || c.id.indexOf("agent_") !== 0;
  });
  localStorage.setItem(CLE_COMPTES, JSON.stringify(comptesPropres));
  
  // 4. Reset le marqueur pour relancer l import
  localStorage.removeItem("mcc_agents_imports_v1");
  
  alert("Nettoyage termine !\n\nSupprimes: " + aSupprimer.length + "\nRestants: " + comptesPropres.length + "\n\nRafraichis la page (F5) pour reimporter proprement.");
};
console.log("[REPARATION] Pour lancer la reparation, tape: reparerComptesImportes()");

/* ─── auto-redirection depuis lien WhatsApp ─── */
window.addEventListener('DOMContentLoaded', function() {
  if (window.location.search.indexOf('call=') > -1) {
    console.log('[WHATSAPP-LINK] Détection appel entrant via WhatsApp');
    setTimeout(function() {
      // 1. Ouvrir Agent Acquisition
      if (typeof ptAfficher === 'function') {
        ptAfficher('ecran-acq');
      }
      // 2. Démarrer l'écoute des appels (avec le numéro stocké) — DÉSACTIVÉ (bug original : commentaire // mal placé)
      // [800,2500,5000,8000].forEach(function(d){setTimeout(function(){if(typeof window._ecouterAppelsEntrants==="function"){ window._ecouterAppelsEntrants(); console.log("[WHATSAPP-LINK] Ecoute @"+d+"ms");}},d);});
    }, 800);
  }
});
