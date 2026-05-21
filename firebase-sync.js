/* ══════════════════════════════════════════════════════════════════
   🔥 COUCHE FIREBASE — Remplace localStorage (multi-appareils temps réel)
   ══════════════════════════════════════════════════════════════════

   /dossiers/{id}     → dossiers MTN
   /gsm/{id}          → GROSS-ADD GSM
   /messages/{id}     → messages superviseur
   /presence/{nom}    → présence agents
   /comptes/{id}      → comptes utilisateurs
   /config/...        → codes, seuil, calendrier, listes GSM, bloques
   /logs/{id}         → journal activité
   /transferts/{id}   → transferts dossiers (nouveau)
   ══════════════════════════════════════════════════════════════════ */

let FB_MODE = false;

// ─── Helpers Firebase ────────────────────────────────────────────
async function fbSet(path, data) {
  if (!FB_MODE) return;
  try { await window.FB.set(window.FB.ref(window.FB.db, path), data); } catch(e) { console.warn('fbSet',path,e); }
}
async function fbGet(path) {
  if (!FB_MODE) return null;
  try { const s=await window.FB.get(window.FB.ref(window.FB.db,path)); return s.exists()?s.val():null; }
  catch(e) { console.warn('fbGet',path,e); return null; }
}
async function fbUpdate(path, data) {
  if (!FB_MODE) return;
  try { await window.FB.update(window.FB.ref(window.FB.db,path),data); } catch(e) { console.warn('fbUpdate',path,e); }
}
async function fbRemove(path) {
  if (!FB_MODE) return Promise.resolve();
  try { await window.FB.remove(window.FB.ref(window.FB.db,path)); } catch(e) { console.warn('fbRemove',path,e); }
}
function fbOnValue(path, cb) {
  if (!FB_MODE) return ()=>{};
  const r=window.FB.ref(window.FB.db,path);
  window.FB.onValue(r,cb);
  return ()=>window.FB.off(r);
}

// ─── Wrappers Dossiers ───────────────────────────────────────────
async function fbSauverDossier(d) {
  if (FB_MODE) await fbSet('dossiers/'+d.id, d);
  else { const l=JSON.parse(localStorage.getItem(CLE_DOSSIERS)||'[]'); const i=l.findIndex(x=>x.id===d.id); if(i>=0)l[i]=d;else l.unshift(d); _lsSafe(CLE_DOSSIERS,l); }
}
async function fbPatchDossier(id, champs) {
  if (FB_MODE) await fbUpdate('dossiers/'+id, champs);
  else { const l=JSON.parse(localStorage.getItem(CLE_DOSSIERS)||'[]'); const i=l.findIndex(x=>x.id===id); if(i>=0){Object.assign(l[i],champs);_lsSafe(CLE_DOSSIERS,l);} }
}
async function fbLireDossiers() {
  if (FB_MODE) { const v=await fbGet('dossiers'); return v?Object.values(v):[]; }
  return JSON.parse(localStorage.getItem(CLE_DOSSIERS)||'[]');
}
async function fbViderDossiers() { if(FB_MODE)await fbRemove('dossiers'); else localStorage.removeItem(CLE_DOSSIERS); }

// ─── Wrappers GSM ────────────────────────────────────────────────
async function fbSauverGSMLigne(g) {
  if (FB_MODE) await fbSet('gsm/'+g.id, g);
  else { const l=JSON.parse(localStorage.getItem(CLE_GSM)||'[]'); const i=l.findIndex(x=>x.id===g.id); if(i>=0)l[i]=g;else l.unshift(g); localStorage.setItem(CLE_GSM,JSON.stringify(l)); }
}
async function fbPatchGSM(id, champs) {
  if (FB_MODE) await fbUpdate('gsm/'+id, champs);
  else { const l=JSON.parse(localStorage.getItem(CLE_GSM)||'[]'); const i=l.findIndex(x=>x.id===id); if(i>=0){Object.assign(l[i],champs);localStorage.setItem(CLE_GSM,JSON.stringify(l));} }
}
async function fbLireGSM() {
  if (FB_MODE) { const v=await fbGet('gsm'); return v?Object.values(v).sort((a,b)=>(b.id||'').localeCompare(a.id||'')):[];}
  return JSON.parse(localStorage.getItem(CLE_GSM)||'[]');
}
async function fbViderGSM() { if(FB_MODE)await fbRemove('gsm'); else localStorage.removeItem(CLE_GSM); }

// ─── Wrappers Messages ───────────────────────────────────────────
async function fbSauverMessage(m) {
  if (FB_MODE) await fbSet('messages/'+m.id, m);
  else { const msgs=JSON.parse(localStorage.getItem(CLE_MSG)||'[]'); msgs.unshift(m); if(msgs.length>50)msgs.splice(50); localStorage.setItem(CLE_MSG,JSON.stringify(msgs)); localStorage.setItem('mcc_msg_nouveau',JSON.stringify(m)); }
}
async function fbLireMessages() {
  if (FB_MODE) { const v=await fbGet('messages'); return v?Object.values(v).sort((a,b)=>(b.id||0)-(a.id||0)).slice(0,50):[]; }
  return JSON.parse(localStorage.getItem(CLE_MSG)||'[]');
}
async function fbViderMessages() { if(FB_MODE)await fbRemove('messages'); else { localStorage.removeItem(CLE_MSG); localStorage.removeItem('mcc_msg_nouveau'); } }

// ─── Wrappers Présence ───────────────────────────────────────────
async function fbSetPresence(nom, data) {
  const key = nom.replace(/\s/g,'_');
  if (FB_MODE) await fbSet('presence/'+key, data);
  else { const t=JSON.parse(localStorage.getItem(CLE_PRESENCE)||'{}'); t[nom]=data; localStorage.setItem(CLE_PRESENCE,JSON.stringify(t)); }
}
async function fbDelPresence(nom) {
  const key = nom.replace(/\s/g,'_');
  if (FB_MODE) await fbRemove('presence/'+key);
  else { const t=JSON.parse(localStorage.getItem(CLE_PRESENCE)||'{}'); delete t[nom]; localStorage.setItem(CLE_PRESENCE,JSON.stringify(t)); }
}

// ─── Wrappers Comptes ────────────────────────────────────────────
async function fbSauverComptes(comptes) {
  if (FB_MODE) { const obj={}; comptes.forEach(c=>obj[c.id]=c); await fbSet('comptes',obj); }
  else localStorage.setItem(CLE_COMPTES,JSON.stringify(comptes));
}
async function fbLireComptes() {
  if (FB_MODE) { const v=await fbGet('comptes'); return v?Object.values(v):[]; }
  return JSON.parse(localStorage.getItem(CLE_COMPTES)||'[]');
}

// ─── Wrappers Config ─────────────────────────────────────────────
async function fbSauverConfig(key, val) {
  if (FB_MODE) await fbSet('config/'+key, val);
  else localStorage.setItem('mcc_'+key, typeof val==='object'?JSON.stringify(val):String(val));
}
async function fbLireConfig(key, def=null) {
  if (FB_MODE) { const v=await fbGet('config/'+key); return v!==null?v:def; }
  const raw=localStorage.getItem('mcc_'+key); if(raw===null)return def;
  try{return JSON.parse(raw);}catch(e){return raw;}
}

// ─── Logs ────────────────────────────────────────────────────────
async function fbAjouterLog(msg) {
  const now=new Date();
  const log={date:now.toLocaleDateString('fr-FR'),time:now.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}),msg};
  if (FB_MODE) await fbSet('logs/L'+Date.now()+'_'+Math.random().toString(36).slice(2,5), log);
  else { const logs=JSON.parse(localStorage.getItem(CLE_LOGS)||'[]'); logs.unshift(log); if(logs.length>200)logs.splice(200); localStorage.setItem(CLE_LOGS,JSON.stringify(logs)); }
}
async function fbLireLogs() {
  if (FB_MODE) { const v=await fbGet('logs'); return v?Object.values(v).sort((a,b)=>(b.time||'').localeCompare(a.time||'')).slice(0,100):[]; }
  return JSON.parse(localStorage.getItem(CLE_LOGS)||'[]');
}

// ─── Transferts (nouvelle fonctionnalité) ───────────────────────
async function fbSauverTransfert(t) {
  if (FB_MODE) await fbSet('transferts/'+t.id, t);
  else { const l=JSON.parse(localStorage.getItem('mcc_transferts')||'[]'); l.unshift(t); localStorage.setItem('mcc_transferts',JSON.stringify(l)); }
}

// ─── localStorage safe ───────────────────────────────────────────
function _lsSafe(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); }
  catch(e) { if(key===CLE_DOSSIERS){const min=val.filter(d=>d.statut==='en_attente'||d.statut==='en_cours'); try{localStorage.setItem(key,JSON.stringify(min));}catch(e2){}} }
}

// ─── Listeners temps réel ────────────────────────────────────────
function fbInitListeners() {
  if (!FB_MODE) return;

  // Dossiers → temps réel
  fbOnValue('dossiers', snap => {
    const val = snap.val();
    const liste = val ? Object.values(val) : [];
    // 🔥 Cache Firebase prioritaire pour chargerDossiers() — toujours à jour, en mémoire
    window._cacheDossiersFB = liste;
    // ✅ FIX : sauvegarde localStorage avec fallback robuste si quota dépassé
    // (les photos base64 peuvent rapidement faire dépasser les ~5Mo du localStorage).
    // Sans ce fallback, l'écriture échouait silencieusement et les dossiers restaient
    // bloqués sur leur ancien statut au prochain chargement de la page.
    try {
      localStorage.setItem(CLE_DOSSIERS, JSON.stringify(liste));
    } catch(e) {
      // 1ère tentative : sauvegarder sans les photos (gros consommateur d'espace)
      try {
        const sansPhotos = liste.map(function(d) {
          var copie = Object.assign({}, d);
          copie.photo_recto = null;
          copie.photo_verso = null;
          copie.photo_live = null;
          return copie;
        });
        localStorage.setItem(CLE_DOSSIERS, JSON.stringify(sansPhotos));
      } catch(e2) {
        // 2ème tentative : limiter aux 30 plus récents sans photos
        try {
          const limit = liste.slice(0, 30).map(function(d) {
            var copie = Object.assign({}, d);
            copie.photo_recto = null; copie.photo_verso = null; copie.photo_live = null;
            return copie;
          });
          localStorage.setItem(CLE_DOSSIERS, JSON.stringify(limit));
        } catch(e3) { console.warn('localStorage saturé, cache mémoire utilisé seul'); }
      }
    }
    if (typeof chargerDossiers === 'function') chargerDossiers();
    if (typeof majSupRetard === 'function') majSupRetard();
    // 🔔 Mettre à jour la surveillance des agents terrain en temps réel
    if (typeof majSurveillanceAgentTerrain === 'function') majSurveillanceAgentTerrain(liste);
    // ✅ Restaurer la notification (utile au tout premier chargement Firebase
    // après reload, quand le cache n'était pas encore disponible).
    if (typeof restaurerNotificationDossierEnCours === 'function') {
      restaurerNotificationDossierEnCours();
    }
    // ✅ Rafraîchir aussi le dashboard de l'agent acquisition
    try {
      var vDash = document.getElementById('vue-dashboard');
      if (vDash && vDash.style.display !== 'none' && typeof chargerDashboard === 'function') {
        chargerDashboard();
      }
    } catch(e) {}
  });

  // GSM → temps réel
  fbOnValue('gsm', snap => {
    const val = snap.val();
    const liste = val ? Object.values(val).sort((a,b)=>(b.id||'').localeCompare(a.id||'')) : [];
    try { localStorage.setItem(CLE_GSM, JSON.stringify(liste)); } catch(e){}
    const vGSM = document.getElementById('vue-gsm');
    const vGSMSup = document.getElementById('vue-gsm-sup');
    if (vGSM && vGSM.style.display!=='none' && typeof chargerGSM==='function') chargerGSM();
    if (vGSMSup && vGSMSup.style.display!=='none' && typeof chargerGSMSup==='function') chargerGSMSup();
  });

  // Messages → agents (FIX : afficher la notification ET le badge)
  fbOnValue('messages', snap => {
    const val = snap.val();
    const msgs = val ? Object.values(val).sort((a,b)=>(b.id||0)-(a.id||0)).slice(0,50) : [];
    try { localStorage.setItem(CLE_MSG, JSON.stringify(msgs)); } catch(e){}
    if (msgs.length && typeof msgDernierLu!=='undefined') {
      const dernierMsg = msgs[0];
      if (dernierMsg && dernierMsg.id > msgDernierLu) {
        msgDernierLu = dernierMsg.id;
        try { localStorage.setItem('mcc_msg_lu', dernierMsg.id); } catch(e){}
        // Afficher la NOTIFICATION visible en bas a droite
        if (typeof afficherNotifMessage === 'function' && (typeof roleActif==='undefined' || roleActif === 'agent')) {
          afficherNotifMessage(dernierMsg);
        }
        // Afficher aussi le badge sur le bouton Message
        if (typeof afficherBadgeMsg === 'function') afficherBadgeMsg(msgs);
      }
    }
  });

  // Présence → superviseur
  fbOnValue('presence', snap => {
    const val = snap.val() || {};
    const presenceObj = {};
    Object.values(val).forEach(a => { if(a.nom) presenceObj[a.nom]=a; });
    try { localStorage.setItem(CLE_PRESENCE, JSON.stringify(presenceObj)); } catch(e){}
    const vSup = document.getElementById('vue-sup');
    if (vSup && vSup.style.display!=='none' && typeof chargerPresence==='function') chargerPresence();
  });

  // Comptes
  fbOnValue('comptes', snap => {
    const val = snap.val();
    const comptes = val ? Object.values(val) : [];
    try { localStorage.setItem(CLE_COMPTES, JSON.stringify(comptes)); } catch(e){}
  });

  // Config codes
  fbOnValue('config/codes', snap => {
    const val = snap.val();
    if (val && typeof CODES!=='undefined') Object.assign(CODES, val);
  });

  // Indicateurs UI
  const dot = document.getElementById('ws-dot');
  if (dot) { dot.style.background='#22c55e'; dot.classList.remove('off'); }
  const modeEl = document.querySelector('.mode-local');
  if (modeEl) { modeEl.textContent='🔥 Firebase'; modeEl.style.background='#f97316'; }
}

// ─── Initialisation Firebase ────────────────────────────────────
let _fbInitDone = false;
async function _fbInit() {
  if (_fbInitDone) return; // Protection double-init
  if (!window.FB) return;  // Firebase SDK pas encore chargé
  _fbInitDone = true;
  FB_MODE = true;
  console.log('🔥 Firebase connecté — temps réel activé');
  try {
    const codes = await fbLireConfig('codes');
    if (codes && typeof CODES!=='undefined') Object.assign(CODES, codes);
    const j = await fbLireConfig('jour_debut_mois', 15);
    if (typeof JOUR_DEBUT_MOIS!=='undefined') JOUR_DEBUT_MOIS = parseInt(j);
    const gsmL = await fbLireConfig('gsm_listes');
    if (gsmL && typeof GSM_LISTES!=='undefined') Object.keys(gsmL).forEach(k=>{ if(GSM_LISTES[k])GSM_LISTES[k]=gsmL[k]; });
  } catch(e) { console.warn('Config Firebase:', e); }
  fbInitListeners();
}

document.addEventListener('firebase-ready', _fbInit);
// Fallback critique : si window.FB est déjà prêt quand ce script s'exécute
// (cas où le module Firebase se charge avant ce script)
if (window.FB_READY) _fbInit();

// ─── Migration localStorage → Firebase ──────────────────────────
async function migrerVersFirebase() {
  if (!FB_MODE) { toast('Firebase non connecté', 'er'); return; }
  const btn = document.getElementById('btn-migrer-fb');
  if (btn) { btn.disabled=true; btn.textContent='⏳ Migration...'; }
  toast('Migration en cours...', '');
  try {
    const doss = JSON.parse(localStorage.getItem(CLE_DOSSIERS)||'[]');
    for (const d of doss) await fbSauverDossier(d);
    const gsm = JSON.parse(localStorage.getItem(CLE_GSM)||'[]');
    for (const g of gsm) await fbSauverGSMLigne(g);
    const msgs = JSON.parse(localStorage.getItem(CLE_MSG)||'[]');
    for (const m of msgs) await fbSauverMessage(m);
    const comptes = JSON.parse(localStorage.getItem(CLE_COMPTES)||'[]');
    if (comptes.length) await fbSauverComptes(comptes);
    await fbSauverConfig('codes', Object.assign({}, typeof CODES!=='undefined'?CODES:{}, JSON.parse(localStorage.getItem('mcc_codes')||'{}')));
    const seuil = JSON.parse(localStorage.getItem('mcc_seuil_alerte')||'null');
    if (seuil) await fbSauverConfig('seuil_alerte', seuil);
    const j = localStorage.getItem('mcc_jour_debut_mois');
    if (j) await fbSauverConfig('jour_debut_mois', parseInt(j));
    const gsmListes = JSON.parse(localStorage.getItem('mcc_gsm_listes')||'{}');
    if (Object.keys(gsmListes).length) await fbSauverConfig('gsm_listes', gsmListes);
    const bloques = JSON.parse(localStorage.getItem(CLE_BLOQUES||'mcc_bloques')||'[]');
    if (bloques.length) await fbSauverConfig('bloques', bloques);
    ajouterLog('Migration localStorage → Firebase effectuée');
    toast('✅ Migration terminée ! '+doss.length+' dossiers, '+gsm.length+' GSM migrés.', 'ok');
    if (btn) btn.textContent='✅ Terminé';
  } catch(e) {
    toast('Erreur migration: '+e.message, 'er');
    if (btn) { btn.disabled=false; btn.textContent='🔥 Migrer vers Firebase'; }
  }
}

