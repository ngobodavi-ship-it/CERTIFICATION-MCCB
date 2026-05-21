/* ══ CHARGEMENT DOSSIERS (localStorage) ══════════════════════ */
let dernierCount = 0;

function changerDateFiltre(val) {
  if (val === 'today') val = _dateLocale();
  dateFiltre = val;
  const inp = document.getElementById('date-filtre-inp');
  if (inp) inp.value = val;
  // ═══ FIX : vider TOUTES les cartes du DOM avant de recharger ═══
  // Sans ce vidage manuel, certaines cartes pouvaient rester visibles
  // si la nouvelle liste filtrée n'était pas correctement détectée comme "changée"
  dossiers = {};
  ['l-att','l-enc'].forEach(function(id){
    var c = document.getElementById(id);
    if (c) c.innerHTML = '';
  });
  // Recharger avec le nouveau filtre — cela forcera rendreTout()
  chargerDossiers();
  // ═══ FIX : forcer un rendreTout() même si chargerDossiers ne détecte pas de changement ═══
  // (cas où on passe d'une date avec dossiers à une date sans dossiers, ou inverse)
  rendreTout();
  majStats();
  verifierAlertes();
}

function changerDateFiltreGSM(val, cible) {
  if (val === 'today') val = _dateLocale();
  dateFiltreGSM = val;
  const a = document.getElementById('gsm-date-filtre');
  if (a) a.value = val;
  if (cible === 'agent') chargerGSM();
  else chargerGSMSup();
}

function chargerDossiers() {
  // 🔥 Firebase prioritaire → fallback localStorage si hors ligne
  let liste;
  if (FB_MODE && window._cacheDossiersFB) {
    liste = window._cacheDossiersFB;
  } else {
    liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  }

  // Filtrer par date du jour sélectionné (date locale Brazzaville)
  const listeFiltree = liste.filter(d => {
    const d2 = new Date(d.created_at * 1000);
    const dt = d2.getFullYear() + '-' +
      String(d2.getMonth()+1).padStart(2,'0') + '-' +
      String(d2.getDate()).padStart(2,'0');
    return dt === dateFiltre;
  });

  const ancienIds = Object.keys(dossiers);
  let changed = false;

  // Détecter suppressions
  ancienIds.forEach(id => {
    if (!listeFiltree.find(d => d.id === id)) {
      delete dossiers[id];
      changed = true;
    }
  });

  // Détecter ajouts et modifications
  listeFiltree.forEach(d => {
    if (!dossiers[d.id]) {
      dossiers[d.id] = d;
      changed = true;
      if (ancienIds.length > 0) {
        // ✅ FIX : ne notifier QUE les utilisateurs Media Contact (agent/superviseur/admin)
        // qui sont sur la file d'attente CRCD. Les agents Acquisition ne doivent PAS recevoir
        // cette notif puisqu'ils ne traitent pas les dossiers — ils les soumettent seulement.
        if (typeof roleActif !== 'undefined' && roleActif) {
          bip(660, .2);
          toast('Nouveau dossier — ' + (d.numeros_all||[d.numero_mtn]).join(' / ') + ' (' + d.wa_agent + ')');
        }
      }
    } else {
      const ancien = JSON.stringify(dossiers[d.id]);
      const nouv   = JSON.stringify(d);
      if (ancien !== nouv) {
        dossiers[d.id] = d;
        changed = true;
      }
    }
  });

  // Re-rendre si changement détecté OU si c'est le premier chargement avec des données
  if (changed || (ancienIds.length === 0 && listeFiltree.length === 0)) rendreTout();
  else if (changed) rendreTout();
  majStats();
  verifierAlertes();
}

/* ══ AUDIO ═══════════════════════════════════════════════════ */
function bip(freq=880, dur=0.2) {
  try {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.value = freq;
    g.gain.setValueAtTime(.3, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + dur);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch(e) {}
}

/* ══ RENDU CARTES ════════════════════════════════════════════ */
const MAP = { en_attente:'l-att', en_cours:'l-enc', accepte:null, rejete:null };

function carteHtml(d) {
  const age = Math.floor((Date.now()/1000 - d.created_at) / 60);
  const alerte = d.statut === 'en_attente' && age > getSeuilAlerte()/60;
  const cls = ['dos',
    d.statut==='en_attente' ? (alerte?'alrt':'att') : '',
    d.statut==='en_cours' ? 'enc' : '',
    d.statut==='accepte' ? 'ok' : '',
    d.statut==='rejete' ? 'rej' : ''
  ].filter(Boolean).join(' ');
  const stT = {
    en_attente:`<span class="tag ta">En attente</span>`,
    en_cours:`<span class="tag tc">En cours</span>`,
    accepte:`<span class="tag tok">Accepté</span>`,
    rejete:`<span class="tag tr2">Rejeté</span>`
  }[d.statut] || '';
  const ageS = age > 0 ? age+'min' : '<1min';

  // ═══ VERROUILLAGE pour AGENTS sur les cartes en file d'attente ═══
  // Numéro masqué + photos non zoomables + pas de copie/clic droit/sélection
  // Pour éviter que l'agent triche en notant les numéros avant attribution.
  const verrouAgentAttente = (d.statut === 'en_attente' && roleActif === 'agent');

  // Numéro MTN : masqué pour agent en attente, visible sinon
  const numeroAffiche = verrouAgentAttente
    ? '<span style="color:#9ca3af;font-style:italic;font-size:12px">N° masqué jusqu\'à attribution</span>'
    : (d.numeros_all||[d.numero_mtn]).join(' / ');

  // Photos : zoom désactivé pour agent en attente
  const imgR = d.photo_recto
    ? (verrouAgentAttente
        ? `<div class="iph"><img src="${d.photo_recto}" style="pointer-events:none;filter:blur(2px)" draggable="false"></div>`
        : `<div class="iph"><img src="${d.photo_recto}" onclick="zoomImg(this.src,event)"></div>`)
    : `<div class="iph">CNI</div>`;
  const imgL = d.photo_live
    ? (verrouAgentAttente
        ? `<div class="iph"><img src="${d.photo_live}" style="pointer-events:none;filter:blur(2px)" draggable="false"></div>`
        : `<div class="iph"><img src="${d.photo_live}" onclick="zoomImg(this.src,event)"></div>`)
    : `<div class="iph">Live</div>`;

  // Verrous JS sur la carte entière (copie/clic droit/sélection)
  const verrousAttr = verrouAgentAttente
    ? ` oncopy="return false" oncut="return false" oncontextmenu="return false" onselectstart="return false" ondragstart="return false" style="user-select:none;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none"`
    : '';

  return `<div class="${cls}" id="dos-${d.id}"${verrousAttr}>
    <div class="dos-top"><span class="dos-num">${numeroAffiche}</span><span class="dos-id">${d.id}</span></div>
    <div class="tags">
      <span class="tag th">${d.heure_reception}</span>
      ${alerte ? `<span class="tag talrt">⚠ ${ageS}</span>` : `<span class="tag th">${ageS}</span>`}
      ${d.agent_saisie ? `<span class="tag tag-ag">${d.agent_saisie}</span>` : ''}
      ${stT}
    </div>
    <div class="dos-imgs">${imgR}${imgL}</div>
    ${d.motif_transfert ? `<div style="background:linear-gradient(135deg,#dbeafe,#bfdbfe);border-left:4px solid #2563eb;padding:8px 10px;margin-top:8px;border-radius:6px;font-size:11px;color:#1e3a8a"><strong>📝 Motif transfert :</strong> ${d.motif_transfert}${d.transfere_par ? `<div style="font-size:10px;color:#3b82f6;margin-top:2px">Par : ${d.transfere_par}</div>` : ''}</div>` : ''}
    ${d.statut === 'en_attente'
      ? (roleActif === 'agent'
          ? '' /* AGENT : distribution 100% auto, pas de bouton manuel */
          : `<button class="btn btn-p" style="width:100%;margin-top:6px;font-size:11px;padding:6px" onclick="prendre('${d.id}')">Prendre le numéro à certifier (sup/admin)</button>`)
      : `<button class="btn" style="width:100%;margin-top:6px;font-size:12px;padding:8px;background:#FFC300;color:#1A1A1A;border:none;font-weight:700;border-radius:8px;box-shadow:0 2px 6px rgba(255,195,0,0.3);letter-spacing:0.3px;cursor:pointer" onclick="ouvrir('${d.id}')">Voir le numéro à certifier</button>`
    }
  </div>`;
}

function ajouterCarte(d, prepend) {
  // ═══ ISOLATION ENTRE AGENTS ═══
  // Un agent ne voit QUE ses propres dossiers, sauf pour les dossiers "en_attente"
  // (qui sont visibles par tous les agents mais avec numéro masqué).
  // Sup/admin voient tout.
  const masquer = roleActif === 'agent'
    && d.agent_saisie
    && d.agent_saisie !== agentNom
    && (d.statut === 'en_cours' || d.statut === 'accepte' || d.statut === 'rejete');

  const el = document.getElementById('dos-'+d.id);
  if (el) {
    // Si la carte existe mais ne doit plus être visible → la retirer
    if (masquer) { el.remove(); return; }
    el.outerHTML = carteHtml(d);
    return;
  }

  if (masquer) return;

  const c = document.getElementById(MAP[d.statut]); if(!c) return;
  const emp = c.querySelector('.empty'); if(emp) emp.remove();
  const modeAtt = d.statut === 'en_attente';
  modeAtt ? c.insertAdjacentHTML('beforeend', carteHtml(d)) : (prepend ? c.insertAdjacentHTML('afterbegin', carteHtml(d)) : c.insertAdjacentHTML('beforeend', carteHtml(d)));
}

function mettreAJour(d) {
  const el = document.getElementById('dos-'+d.id);
  if (el) {
    el.remove();
    const nc = MAP[d.statut] || null;
    if (!nc) { majBadges(); return; }

    // En cours : masquer aux autres agents
    if (d.statut === 'en_cours' && roleActif === 'agent' && d.agent_saisie !== agentNom) {
      majBadges(); return;
    }

    const c = document.getElementById(nc); if(!c) { majBadges(); return; }
    const emp = c.querySelector('.empty'); if(emp) emp.remove();
    if (d.statut === 'en_attente') {
      const cartes = Array.from(c.querySelectorAll('.dos[id]'));
      const html = carteHtml(d);
      const inserted = cartes.find(carte => {
        const id = carte.id.replace('dos-','');
        const dd = dossiers[id];
        return dd && dd.created_at > d.created_at;
      });
      if (inserted) inserted.insertAdjacentHTML('beforebegin', html);
      else c.insertAdjacentHTML('beforeend', html);
    } else {
      c.insertAdjacentHTML('afterbegin', carteHtml(d));
    }
  } else {
    ajouterCarte(d, d.statut !== 'en_attente');
  }
  majBadges();
}

function rendreTout() {
  ['l-att','l-enc'].forEach(id => document.getElementById(id).innerHTML = '');
  Object.values(dossiers).sort((a,b) => a.created_at - b.created_at).forEach(d => ajouterCarte(d, false));
  ['l-att','l-enc'].forEach(id => {
    const c = document.getElementById(id);
    if (!c.querySelector('.dos')) c.innerHTML = '<div class="empty">Aucun dossier</div>';
  });
  majBadges();
}

function majBadges() {
  ['att','enc'].forEach(k => {
    const el = document.getElementById('b-'+k);
    if(el) el.textContent = (document.getElementById('l-'+k)||{querySelectorAll:()=>({length:0})}).querySelectorAll('.dos').length;
  });
}

function majStats() {
  const liste = Object.values(dossiers);
  // Si rôle agent, filtrer uniquement ses propres dossiers
  const filtree = (roleActif === 'agent' && agentNom)
    ? liste.filter(d => d.agent_saisie === agentNom)
    : liste;
  const tot = filtree.length;
  const att = filtree.filter(d => d.statut === 'en_attente').length;
  const enc = filtree.filter(d => d.statut === 'en_cours').length;
  const ok  = filtree.filter(d => d.statut === 'accepte').length;
  const rej = filtree.filter(d => d.statut === 'rejete').length;
  document.getElementById('s-tot').textContent = tot;
  document.getElementById('s-att').textContent = att;
  document.getElementById('s-enc').textContent = enc;
  document.getElementById('s-ok').textContent  = ok;
  document.getElementById('s-rej').textContent = rej;
}

function verifierAlertes() {
  const now = Math.floor(Date.now()/1000);
  const seuil = getSeuilAlerte();
  const alertes = Object.values(dossiers).filter(d => d.statut === 'en_attente' && (now - d.created_at) > seuil);
  const banner = document.getElementById('alerte-banner');
  if (alertes.length) {
    banner.style.display = 'block';
    document.getElementById('alerte-txt').textContent = alertes.length;
  } else {
    banner.style.display = 'none';
  }
}

function allerPremierEnAttente() {
  const p = Object.values(dossiers).filter(d => d.statut === 'en_attente').sort((a,b) => a.created_at - b.created_at)[0];
  if(p) ouvrir(p.id);
}

function rechercher(q) {
  if (!q) { rendreTout(); return; }
  const r = q.toLowerCase().trim();
  ['l-att','l-enc'].forEach(id => document.getElementById(id).innerHTML = '');
  Object.values(dossiers)
    .filter(d => {
      const nums  = (d.numeros_all || [d.numero_mtn]).join(' ');
      const agent = (d.wa_agent || '').toLowerCase();
      const saisie = (d.agent_saisie || '').toLowerCase();
      const raison = (d.raison_rejet || '').toLowerCase();
      const nomClient = ((d.nom_client || '') + ' ' + (d.prenom_client || '')).toLowerCase().trim();
      return nums.includes(r) || agent.includes(r) || saisie.includes(r) || raison.includes(r) || nomClient.includes(r);
    })
    .sort((a,b) => b.created_at - a.created_at)
    .forEach(d => ajouterCarte(d, false));
  ['l-att','l-enc'].forEach(id => {
    const col = document.getElementById(id);
    if (!col.querySelector('.dos')) col.innerHTML = '<div class="empty">Aucun résultat pour <strong>' + q + '</strong></div>';
  });
  majBadges();
}

/* ══ DETAIL ══════════════════════════════════════════════════ */
function ouvrir(id) {
  actifId = id;
  const d = dossiers[id]; if(!d) return;
  document.getElementById('det-panel').classList.add('open');
  remplirDetail(d);
}

function remplirDetail(d) {
  document.getElementById('det-tit').textContent = (d.numeros_all||[d.numero_mtn]).join(' / ');
  // Numéro MTN Webcare + bouton Copier
  const numStr = (d.numeros_all||[d.numero_mtn]).join(' / ');
  document.getElementById('det-num').innerHTML = `<span style="font-weight:700">${numStr}</span>
    <button onclick="copierTexte('${numStr.replace(/'/g,"\\'")}', this)" style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;background:#f4f5f7;color:#1A1A1A;border:1px solid #e2e4e8;border-radius:10px;font-size:10px;font-weight:700;cursor:pointer;margin-left:4px">📋 Copier</button>`;
  document.getElementById('det-heure').textContent = d.heure_reception;
  // Agent Acquisition : logo WA + numéro + bouton Copier
  document.getElementById('det-agent').innerHTML = d.wa_agent
    ? `<img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" style="width:16px;height:16px;vertical-align:middle;margin-right:4px"><span style="font-weight:700">${d.wa_agent}</span>
       <button onclick="copierTexte('${d.wa_agent.replace(/'/g,"\\'")}', this)" style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;background:#f4f5f7;color:#1A1A1A;border:1px solid #e2e4e8;border-radius:10px;font-size:10px;font-weight:700;cursor:pointer;margin-left:4px">📋 Copier</button>`
    : '–';

  document.getElementById('det-recto').innerHTML = d.photo_recto
    ? `<img src="${d.photo_recto}" onclick="zoomImg(this.src,event)" alt="Recto">` : '<span>Recto CNI</span>';
  document.getElementById('det-verso').innerHTML = d.photo_verso
    ? `<img src="${d.photo_verso}" onclick="zoomImg(this.src,event)" alt="Verso">` : '<span>Verso CNI</span>';
  document.getElementById('det-live').innerHTML = d.photo_live
    ? `<img src="${d.photo_live}" onclick="zoomImg(this.src,event)" alt="Live">` : '<span>Photo live</span>';

  const acts = document.getElementById('det-acts'); acts.innerHTML = '';
  if (d.statut === 'en_attente' || d.statut === 'en_cours') {

    ['Accepter','Rejeter'].forEach((lbl, i) => {
      const b = document.createElement('button');
      b.className = 'btn ' + (i===0 ? 'btn-ok' : 'btn-rej');
      b.textContent = lbl;
      // ═══ FIX BUG : relire la version FRAÎCHE de dossiers[d.id] au moment du clic ═══
      // Sinon on utilise un snapshot figé qui ne voit pas les mises à jour de certifierPresence()
      b.onclick = function() {
        // Action directe sans verification appel video
        if (i === 0) ouvrirModalAccepter(d.id); else ouvrirModalRejeter(d.id);
      };
      acts.appendChild(b);
    });
    // Bouton transfert (superviseur/admin uniquement)
    if (roleActif === 'superviseur' || roleActif === 'admin') {
      const bt = document.createElement('button');
      bt.className = 'btn';
      bt.style.cssText = 'background:#fff8e1;color:#FFC300;border:1.5px solid #FFC300;width:100%;margin-top:6px;font-size:11px;padding:7px;font-weight:700';
      bt.innerHTML = '🔀 Transférer à un agent';
      bt.onclick = () => ouvrirTransfert();
      acts.appendChild(bt);
    }
    // Bouton appel vidéo — vérification présence terrain
    const bv = document.createElement('button');
    bv.style.display = "none"; bv.className = "btn-video-call";
    bv.id = 'btn-video-call-' + d.id;
    if (d.appel_video) {
      bv.innerHTML = '✅ Présence certifiée <span class="video-certified-badge">Certifié</span>';
      bv.style.background = '#f0fdf4'; bv.style.color = '#16a34a'; bv.style.borderColor = '#86efac';
      bv.disabled = false;
      bv.onclick = () => lancerAppelVideo(d.id);
    } else {
      bv.innerHTML = '📹 Appel vidéo terrain';
      bv.onclick = () => lancerAppelVideo(d.id);
    }
    /* APPEL VIDEO DESACTIVE */ // acts.appendChild(bv);

    // Si dossier validé sans appel vidéo : afficher un badge informatif
    if (d.valide_sans_appel) {
      const info = document.createElement('div');
      info.style.cssText = 'margin-top:6px;padding:8px 10px;background:#fef2f2;border:1px solid #fca5a5;border-radius:8px;font-size:11px;color:#991b1b;font-weight:600';
      info.innerHTML = '⚠ Validé SANS appel vidéo<br><span style="font-weight:400;font-size:10px">par : ' + (d.valide_par || 'Agent') + ' à ' + (d.valide_a || '') + '</span>';
      acts.appendChild(info);
    }
  } // fin if statut en_attente/en_cours
} // fin remplirDetail

function fermer() { actifId = null; document.getElementById('det-panel').classList.remove('open'); }

function copierTexte(txt, btn) {
  navigator.clipboard.writeText(txt).catch(function() {
    var ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
  }).finally ? navigator.clipboard.writeText(txt).finally(function(){}) : null;
  navigator.clipboard.writeText(txt).then(function() {
    var orig = btn.innerHTML;
    btn.innerHTML = '✓ Copié !';
    btn.style.background = '#dcfce7'; btn.style.color = '#16a34a'; btn.style.borderColor = '#16a34a';
    setTimeout(function() {
      btn.innerHTML = '📋 Copier';
      btn.style.background = '#f4f5f7'; btn.style.color = '#1A1A1A'; btn.style.borderColor = '#e2e4e8';
    }, 1500);
  }).catch(function() {
    var ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    btn.innerHTML = '✓ Copié !';
    setTimeout(function() { btn.innerHTML = '📋 Copier'; }, 1500);
  });
}

/* ══ ACTIONS DOSSIERS ════════════════════════════════════════ */
function sauverLocal(id, champs) {
  // 🔥 Source prioritaire : cache Firebase, sinon localStorage
  let liste;
  if (FB_MODE && window._cacheDossiersFB && window._cacheDossiersFB.length) {
    liste = window._cacheDossiersFB.slice(); // copie
  } else {
    liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
  }
  let idx = liste.findIndex(d => d.id === id);
  // Fallback : si introuvable dans le cache, tenter localStorage
  if (idx === -1) {
    const lsListe = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
    const lsIdx = lsListe.findIndex(d => d.id === id);
    if (lsIdx !== -1) {
      liste = lsListe;
      idx = lsIdx;
    } else if (dossiers[id]) {
      // Dernier recours : utiliser l'objet en mémoire
      liste.unshift(Object.assign({}, dossiers[id]));
      idx = 0;
    } else {
      console.warn('sauverLocal: dossier introuvable', id);
      toast('⚠ Dossier introuvable, rechargement...', 'er');
      if (typeof chargerDossiers === 'function') chargerDossiers();
      return;
    }
  }
  Object.assign(liste[idx], champs);
  liste.forEach(d => {
    if ((d.statut === 'accepte' || d.statut === 'rejete') && d.id !== id) {
      d.photo_recto = null; d.photo_verso = null; d.photo_live = null;
    }
  });
  try {
    localStorage.setItem(CLE_DOSSIERS, JSON.stringify(liste));
  } catch(e) {
    localStorage.setItem(CLE_DOSSIERS, JSON.stringify(liste.slice(0, 30)));
  }
  // Mettre à jour le cache Firebase aussi
  if (window._cacheDossiersFB) {
    const cacheIdx = window._cacheDossiersFB.findIndex(d => d.id === id);
    if (cacheIdx !== -1) Object.assign(window._cacheDossiersFB[cacheIdx], champs);
    else window._cacheDossiersFB.unshift(Object.assign({}, liste[idx]));
  }
  dossiers[id] = liste[idx];
  // 🔥 Firebase — patch les champs modifiés
  fbPatchDossier(id, champs).catch(e => console.warn('fbPatch',e));
}

function prendre(id) {
  if (!agentNom) { toast('Connectez-vous d\'abord !', 'er'); return; }
  // Limite : un agent peut avoir jusqu'à 3 dossiers en cours simultanément
  var MAX_DOSSIERS_EN_COURS = 3;
  var dossiersEnCours = Object.values(dossiers).filter(function(d){
    return d.statut === 'en_cours' && d.agent_saisie === agentNom && d.id !== id;
  });
  if (dossiersEnCours.length >= MAX_DOSSIERS_EN_COURS) {
    toast('⛔ Vous avez déjà ' + MAX_DOSSIERS_EN_COURS + ' dossiers en cours. Terminez-en au moins un avant d\'en prendre un nouveau !', 'er');
    return;
  }
  sauverLocal(id, { statut: 'en_cours', agent_saisie: agentNom, heure_prise: new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}) });
  mettreAJour(dossiers[id]);
  ouvrir(id);
  toast('Dossier pris en charge ! (' + (dossiersEnCours.length + 1) + '/' + MAX_DOSSIERS_EN_COURS + ' en cours)', 'ok');
  bip(880, .15);
}

var modalDossierId = null;

function ouvrirModalAccepter(id) {
  modalDossierId = id;
  document.getElementById('modal-accepter').style.display = 'flex';
}

function ouvrirModalRejeter(id) {
  modalDossierId = id;
  document.getElementById('modal-raison-txt').value = '';
  document.getElementById('modal-rejeter').style.display = 'flex';
  setTimeout(() => document.getElementById('modal-raison-txt').focus(), 100);
}

function confirmerAccepter() {
  document.getElementById('modal-accepter').style.display = 'none';
  cloturer(modalDossierId, 'accepte');
  modalDossierId = null;
}

function confirmerRejeter() {
  const raison = document.getElementById('modal-raison-txt').value.trim();
  if (!raison) { document.getElementById('modal-raison-txt').style.borderColor='var(--r)'; document.getElementById('modal-raison-txt').focus(); return; }
  document.getElementById('modal-rejeter').style.display = 'none';
  // Sauvegarder la raison dans le dossier
  sauverLocal(modalDossierId, { raison_rejet: raison });
  cloturer(modalDossierId, 'rejete');
  modalDossierId = null;
}

// ═══════════════════════════════════════════════════════════════════
// ═══ POPUP DANGER : Validation sans appel vidéo
// ═══════════════════════════════════════════════════════════════════
var _dangerActionEnCours = null; // 'accepter' ou 'rejeter'

function ouvrirModalDangerSansAppel(id, action) {
  modalDossierId = id;
  _dangerActionEnCours = action;
  var modal = document.getElementById('modal-danger-sans-appel');
  if (!modal) return;
  // Adapter le texte selon l'action
  var actionLabel = (action === 'accepter') ? 'ACCEPTER' : 'REJETER';
  var actionColor = (action === 'accepter') ? '#16a34a' : '#dc2626';
  // ═══ FIX GRAMMATICAL : élision française "de" → "d'" devant voyelle ═══
  // ACCEPTER commence par A (voyelle) → "d'ACCEPTER"
  // REJETER commence par R (consonne) → "de REJETER"
  var actionPrefix = (action === 'accepter') ? "d'" : 'de ';
  var prefEl = document.getElementById('danger-action-prefix');
  if (prefEl) prefEl.textContent = actionPrefix;
  document.getElementById('danger-action-label').textContent = actionLabel;
  document.getElementById('danger-action-label').style.color = actionColor;
  // ═══ FIX : Adapter aussi le texte du bouton de confirmation selon l'action ═══
  var btnConf = document.getElementById('danger-confirmer-btn');
  if (btnConf) {
    if (action === 'accepter') {
      btnConf.innerHTML = '✓ Accepter quand même';
      btnConf.style.background = 'linear-gradient(135deg,#16a34a,#15803d)';
      btnConf.style.boxShadow = '0 6px 16px rgba(22,163,74,.4)';
    } else {
      btnConf.innerHTML = '⚠ Rejeter quand même';
      btnConf.style.background = 'linear-gradient(135deg,#dc2626,#991b1b)';
      btnConf.style.boxShadow = '0 6px 16px rgba(220,38,38,.4)';
    }
  }
  // Pré-remplir le nom de l'agent
  var nomEl = document.getElementById('danger-agent-nom');
  if (nomEl) nomEl.textContent = agentNom || 'Agent';
  // Reset checkbox
  var chk = document.getElementById('danger-checkbox');
  if (chk) chk.checked = false;
  var btn = document.getElementById('danger-confirmer-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.4'; btn.style.cursor = 'not-allowed'; }
  modal.style.display = 'flex';
}

function fermerModalDangerSansAppel() {
  var modal = document.getElementById('modal-danger-sans-appel');
  if (modal) modal.style.display = 'none';
  _dangerActionEnCours = null;
  modalDossierId = null;
}

function dangerToggleCheckbox() {
  var chk = document.getElementById('danger-checkbox');
  var btn = document.getElementById('danger-confirmer-btn');
  if (chk && btn) {
    if (chk.checked) {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
    } else {
      btn.disabled = true;
      btn.style.opacity = '0.4';
      btn.style.cursor = 'not-allowed';
    }
  }
}

function confirmerDangerSansAppel() {
  if (!modalDossierId || !_dangerActionEnCours) return;
  var chk = document.getElementById('danger-checkbox');
  if (!chk || !chk.checked) return;
  var heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  // Marquer le dossier comme validé sans appel vidéo (traçabilité)
  sauverLocal(modalDossierId, {
    valide_sans_appel: true,
    valide_par: agentNom || 'Agent',
    valide_a: heure
  });
  // Log audit
  if (typeof ajouterLog === 'function') {
    ajouterLog('⚠ Dossier ' + modalDossierId + ' validé SANS appel vidéo par ' + (agentNom || 'Agent') + ' (action : ' + _dangerActionEnCours + ')');
  }
  var actionACallback = _dangerActionEnCours;
  var idACallback = modalDossierId;
  fermerModalDangerSansAppel();
  // Ouvrir la modal de confirmation finale (Accepter ou Rejeter)
  setTimeout(function(){
    if (actionACallback === 'accepter') {
      ouvrirModalAccepter(idACallback);
    } else {
      ouvrirModalRejeter(idACallback);
    }
  }, 200);
}

function cloturer(id, statut) {
  // ✅ FIX : garde explicite — on ne clôture qu'avec un statut valide explicite
  if (statut !== 'accepte' && statut !== 'rejete') {
    console.warn('[CLOTURER] Statut invalide refusé :', statut);
    return;
  }
  console.log('[CLOTURER] Dossier', id, '→', statut, 'par', agentNom);
  // Si le dossier est encore en attente, le prendre d'abord automatiquement
  if (dossiers[id] && dossiers[id].statut === 'en_attente') {
    sauverLocal(id, { statut: 'en_cours', agent_saisie: agentNom, heure_prise: new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}) });
  }
  const heureCloture = new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  const closedAt = Math.floor(Date.now() / 1000);
  sauverLocal(id, {
    statut,
    heure_cloture: heureCloture,
    closed_at: closedAt,
    gsm_complete: false, // ⛔ ANTI-TRICHE : tant que false, l'agent ne reçoit pas de nouveau dossier
  });
  mettreAJour(dossiers[id]);
  fermer();
  bip(statut === 'accepte' ? 880 : 440, .3);

  // Créer la ligne GSM
  const d = dossiers[id];
  const today = _dateLocale();
  const numeroComplet = (d.numeros_all||[d.numero_mtn]).join(' / ');
  // Extraire le premier numéro propre (9 chiffres) pour le formulaire
  const premierNumeroBrut = (d.numeros_all && d.numeros_all[0]) || d.numero_mtn || '';
  const premierNumero = String(premierNumeroBrut).replace(/\D/g, '').slice(-9);

  // NOTE : On ne crée plus de ligne GSM vide ici. La ligne sera créée quand
  // l'agent cliquera "Enregistrer la saisie" dans le formulaire CRCD.
  // Ça évite d'avoir des lignes vides polluer le tableau "Mes saisies".

  // Rediriger vers GROSS-ADD GSM
  afficherVue('gsm', true);

  // ═══ Pré-remplir automatiquement le formulaire ═══
  // Le numéro qui vient d'être accepté/rejeté apparaît dans le champ NUMÉRO
  setTimeout(function(){
    try {
      var fNum = document.getElementById('f-numero');
      if (fNum && premierNumero.length === 9) {
        fNum.value = premierNumero;
        // Petite animation de mise en avant
        fNum.style.background = '#fff8e1';
        fNum.style.borderColor = '#198754';
        fNum.focus();
        setTimeout(function(){ fNum.style.background = ''; fNum.style.borderColor = ''; }, 2500);
      }
      // Pré-sélectionner l'action selon accepter/rejeter
      var fAction = document.getElementById('f-action');
      if (fAction) {
        var cible = statut === 'accepte' ? 'Accepté' : 'A rejeter';
        // Vérifier que la valeur existe dans la liste
        var opts = Array.from(fAction.options).map(function(o){ return o.value; });
        if (opts.indexOf(cible) !== -1) fAction.value = cible;
      }
      // Pré-remplir le statut par défaut
      if (statut === 'rejete') {
        var fStatut = document.getElementById('gf-statut');
        if (fStatut) {
          var optsS = Array.from(fStatut.options).map(function(o){ return o.value; });
          if (optsS.indexOf('Inchangé') !== -1) fStatut.value = 'Inchangé';
        }
      } else if (statut === 'accepte') {
        var fStatut = document.getElementById('gf-statut');
        if (fStatut) {
          var optsS = Array.from(fStatut.options).map(function(o){ return o.value; });
          if (optsS.indexOf('Accepté') !== -1) fStatut.value = 'Accepté';
        }
      }
      // Mettre à jour l'indicateur d'obligation du statut (selon l'action pré-remplie)
      if (typeof _gsmFormMajStatutRequis === 'function') _gsmFormMajStatutRequis();
      // Rafraîchir les combobox custom (f-action, gf-statut) pour qu'ils affichent les valeurs
      try {
        ['f-constat','f-piece','f-verbatim','f-action','gf-statut','f-traitement','f-typeid','f-raison'].forEach(function(selId){
          if (typeof _cbxRefresh === 'function') _cbxRefresh(selId);
        });
      } catch(e){}
    } catch(e) { console.warn('[pré-remplissage GSM]', e); }
  }, 150);

  toast('Dossier ' + (statut === 'accepte' ? 'accepté ✓' : 'rejeté') + ' — Complétez la saisie GSM', statut === 'accepte' ? 'ok' : 'er');
}

function sauver(champ, val) {
  if (!actifId) return;
  sauverLocal(actifId, { [champ]: val });
}

