/* ══ PORTAIL NAVIGATION ══ */
function ptAfficher(id) {
  ['ecran-portail','ecran-login','login-screen','app','ecran-acq'].forEach(function(s) {
    var el = document.getElementById(s);
    if (el) el.style.display = 'none';
  });
  var el = document.getElementById(id);
  if (!el) return;
  if (id === 'ecran-portail') el.style.display = 'flex';
  else if (id === 'ecran-login') el.style.display = 'flex';
  else if (id === 'ecran-acq') el.style.display = 'block';
}

function ptOuvrirMC() { ptAfficher('ecran-login'); setTimeout(function(){ var el=document.getElementById('pt-inp-nom'); if(el) el.focus(); }, 100); }

function _detecterEtRedirigerSiWebView() {
  var ua = navigator.userAgent || '';
  // Détecter UNIQUEMENT les apps qui bloquent vraiment getUserMedia
  // Chrome Android, Safari iOS et Firefox sont OK → ne pas les bloquer
  var estWhatsApp  = /WhatsApp/i.test(ua);
  var estInstagram = /Instagram/i.test(ua);
  var estFacebook  = /FBAN|FBAV|FB_IAB/i.test(ua);
  var estTelegram  = /Telegram/i.test(ua);
  // NE PAS détecter les WebViews génériques — Chrome Android contient "wv" mais fonctionne parfaitement

  if (!(estWhatsApp || estInstagram || estFacebook || estTelegram)) {
    return false; // Navigateur normal (Chrome, Firefox, Safari...) → pas de blocage
  }

  // Construire le lien pour ouvrir dans Chrome ou le navigateur natif
  var urlActuelle = window.location.href;
  var estAndroid = /Android/i.test(ua);
  var estiOS = /iPhone|iPad|iPod/i.test(ua);

  // Créer le modal de redirection
  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:9999;' +
    'display:flex;align-items:center;justify-content:center;padding:20px';

  var contenu = '';
  if (estWhatsApp) {
    contenu = '<div style="font-size:36px;text-align:center;margin-bottom:12px">📱➡️🌐</div>' +
      '<h3 style="font-size:16px;font-weight:800;color:#1A1A1A;text-align:center;margin-bottom:10px">' +
      'Ouvrir dans le navigateur</h3>' +
      '<p style="font-size:13px;color:#6b7280;text-align:center;margin-bottom:16px">' +
      'L\'appel vidéo ne fonctionne pas depuis WhatsApp.<br>' +
      'Vous devez ouvrir cette page dans <strong>Chrome</strong> ou votre navigateur.</p>';
  } else {
    contenu = '<div style="font-size:36px;text-align:center;margin-bottom:12px">🌐</div>' +
      '<h3 style="font-size:16px;font-weight:800;color:#1A1A1A;text-align:center;margin-bottom:10px">' +
      'Navigateur requis</h3>' +
      '<p style="font-size:13px;color:#6b7280;text-align:center;margin-bottom:16px">' +
      'L\'appel vidéo nécessite d\'être ouvert dans Chrome ou Safari.</p>';
  }

  var guide = '';
  if (estAndroid) {
    guide = '<div style="background:#f4f5f7;border-radius:10px;padding:14px;font-size:12px;' +
      'color:#374151;line-height:1.9;margin-bottom:16px">' +
      '<strong>Sur Android :</strong><br>' +
      '1. Appuyez sur le menu ⋮ (3 points) en haut à droite<br>' +
      '2. Sélectionnez <strong>"Ouvrir dans Chrome"</strong><br>' +
      '— OU —<br>' +
      '3. Copiez ce lien et collez-le dans Chrome</div>';
  } else if (estiOS) {
    guide = '<div style="background:#f4f5f7;border-radius:10px;padding:14px;font-size:12px;' +
      'color:#374151;line-height:1.9;margin-bottom:16px">' +
      '<strong>Sur iPhone/iPad :</strong><br>' +
      '1. Appuyez sur le bouton <strong>⋯</strong> ou <strong>Partager ↗</strong><br>' +
      '2. Sélectionnez <strong>"Ouvrir dans Safari"</strong><br>' +
      '— OU —<br>' +
      '3. Copiez ce lien et collez-le dans Safari</div>';
  }

  overlay.innerHTML = '<div style="background:#fff;border-radius:18px;padding:24px;' +
    'max-width:380px;width:100%">' + contenu + guide +
    '<button onclick="' +
      'navigator.clipboard && navigator.clipboard.writeText(\'' + urlActuelle + '\')' +
      '.then(function(){' +
        'this.textContent=\'✅ Lien copié !\';' +
        'this.style.background=\'#dcfce7\';this.style.color=\'#16a34a\';' +
      '}.bind(this))' +
      '.catch(function(){' +
        'var ta=document.createElement(\'textarea\');ta.value=\'' + urlActuelle + '\';' +
        'document.body.appendChild(ta);ta.select();document.execCommand(\'copy\');' +
        'document.body.removeChild(ta);' +
        'this.textContent=\'✅ Lien copié !\';' +
      '}.bind(this))' +
    '" style="width:100%;padding:13px;border:none;border-radius:10px;background:#FFC300;' +
    'color:#1A1A1A;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:10px">' +
    '📋 Copier le lien</button>' +
    '<p style="font-size:11px;color:#9ca3af;text-align:center;margin:0">' +
    'Collez ce lien dans Chrome ou Safari pour continuer</p>' +
    '</div>';

  document.body.appendChild(overlay);
  return true;
}

function ptOuvrirAcq() {
  // ⚠️ Détecter les navigateurs intégrés (WhatsApp, Instagram...) qui bloquent la caméra
  if (_detecterEtRedirigerSiWebView()) return;

  ['ecran-portail','ecran-login','login-screen','app'].forEach(function(s){
    var el=document.getElementById(s); if(el) el.style.display='none';
  });
  document.getElementById('ecran-acq').style.display = 'block';
  // Sauvegarder la session agent terrain
  localStorage.setItem('mcc_acq_session', JSON.stringify({ ts: Date.now() }));
  // Rafraîchir toutes les minutes
  if (!window._acqSessionInterval) {
    window._acqSessionInterval = setInterval(function() {
      if (document.getElementById('ecran-acq').style.display !== 'none') {
        localStorage.setItem('mcc_acq_session', JSON.stringify({ ts: Date.now() }));
      }
    }, 60 * 1000);
  }

  // ✅ Demander les permissions caméra/micro dès l'ouverture
  // pour éviter le blocage au moment de l'appel entrant
  setTimeout(function() {
    if (typeof demanderPermissionsVideo === 'function') {
      demanderPermissionsVideo().then(function(ok) {
        if (!ok) {
          // Afficher une bannière discrète d'avertissement
          var banner = document.getElementById('banner-perm');
          if (!banner) {
            banner = document.createElement('div');
            banner.id = 'banner-perm';
            banner.style.cssText = 'background:#fff8e1;border-bottom:2px solid #FFC300;' +
              'padding:10px 16px;font-size:12px;color:#92400e;display:flex;' +
              'align-items:center;gap:8px;cursor:pointer';
            banner.innerHTML = '⚠ <strong>Autorisation requise</strong> — ' +
              'Appuyez ici pour autoriser caméra et micro (nécessaire pour les appels vidéo)';
            banner.onclick = function() {
              demanderPermissionsVideo().then(function(r){
                if(r) banner.remove();
              });
            };
            var acqTop = document.querySelector('.acq-topbar');
            if (acqTop && acqTop.nextSibling) {
              acqTop.parentNode.insertBefore(banner, acqTop.nextSibling);
            }
          }
        }
      });
    }
  }, 500);
  setTimeout(function() {
    chargerAgent();
    var waAgent = localStorage.getItem(CLE_AGENT);
    if (waAgent) {
      // Re-établir la surveillance avec les données actuelles
      majSurveillanceAgentTerrain(null);
      var liste = JSON.parse(localStorage.getItem(CLE_DOSSIERS) || '[]');
      var att = liste.filter(function(d){ return d.wa_agent===waAgent && (d.statut==='en_attente'||d.statut==='en_cours'); });
      if (att.length > 0) {
        document.getElementById('formulaire').style.display = 'none';
        document.getElementById('success').style.display = 'block';
        var n = document.getElementById('notif-statut');
        n.className='notif-wait'; n.style.display='block';
        document.getElementById('notif-icon').textContent='⏳';
        document.getElementById('notif-title').textContent='En attente de traitement...';
        document.getElementById('notif-sub').textContent=att.length+' dossier(s) en cours.';
      }
    }
    document.getElementById('vue-soumettre').style.display='block';
    document.getElementById('vue-dashboard').style.display='none';
  }, 50);
}

function ptRetourPortail() {
  localStorage.removeItem('mcc_acq_session'); // Effacer session terrain
  if (typeof roleActif !== 'undefined' && roleActif) seDeconnecter();
  else ptAfficher('ecran-portail');
}

function ptSeConnecter() {
  var nom  = document.getElementById('pt-inp-nom').value.trim();
  var code = document.getElementById('pt-inp-code').value.trim();
  var err  = document.getElementById('pt-login-err');
  err.style.display = 'none';
  if (!nom)  { err.textContent='Entrez votre prénom.'; err.style.display='block'; return; }
  if (!code) { err.textContent='Entrez votre mot de passe.'; err.style.display='block'; return; }

  var comptes = typeof getComptes==='function' ? getComptes() : [];
  var nomUpper = (nom || '').toUpperCase().trim();
  // ═══ DETECTION AUTO : chercher le compte par matricule + mot de passe ═══
  var compteTrouve = comptes.find(function(cc){
    if (!cc.actif || cc.code !== code) return false;
    var matU = (cc.matricule || '').toUpperCase().trim();
    var nomU = (cc.nom || '').toUpperCase().trim();
    var prnU = (cc.prenom || '').toUpperCase().trim();
    return matU === nomUpper || nomU === nomUpper || prnU === nomUpper;
  });
  var role = compteTrouve ? compteTrouve.role : null;
  if (!role) {
    err.textContent='Identifiant ou mot de passe incorrect.';
    err.style.display='block';
    var b=document.querySelector('.lbox');
    if(b){b.style.animation='shake .4s ease';setTimeout(function(){b.style.animation='';},400);}
    return;
  }
  if (role==='agent') {
    var bl=JSON.parse(localStorage.getItem('mcc_bloques')||'[]');
    if(bl.includes(nom)){err.textContent='Ce compte est bloqué.';err.style.display='block';return;}
  }

  // Masquer login, afficher app MC
  document.getElementById('ecran-login').style.display='none';
  document.getElementById('login-screen').style.display='none';
  document.getElementById('app').style.display='flex';
  // ═══ Toujours cacher l'interface KYC BO admin par défaut (sera ré-activée si admin) ═══
  var _crcdResetEl = document.getElementById('crcd-app');
  if (_crcdResetEl) _crcdResetEl.style.display = 'none';
  // ═══ RESET GLOBAL : cacher TOUS les onglets (chaque rôle réactivera les siens) ═══
  ['tab-agent','tab-sup','tab-hist','tab-gsm','tab-gsm-sup','tab-admin',
   'tab-perf','tab-flux','tab-reporting','tab-ecoute','tab-captures','tab-notes','tab-planning',
   'tab-acq-dashboard','tab-imp-notes','tab-imp-planning'].forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  // ═══ RESET du badge-role (classes sup/admin héritées d'une session précédente) ═══
  var _badgeResetPt = document.getElementById('badge-role');
  if (_badgeResetPt) {
    _badgeResetPt.className = 'badge-role';
    _badgeResetPt.style.background = '';
    _badgeResetPt.style.color = '';
  }

  // Appliquer le rôle
  loginTab  = role;
  roleActif = role;
  agentNom  = nom;
  ajouterLog(nom+' connecté ('+role+')');
  // Adapter le label "Total" selon le rôle
  const totLabel = document.getElementById('s-tot-label');
  if (totLabel) totLabel.textContent = (role === 'agent') ? 'Mes dossiers' : 'Total';

  if (role==='admin') {
    // ═══ AFFICHER IMMÉDIATEMENT CAPTURE CRCD ═══
    try {
      console.log('[CRCD] ptSeConnecter admin - affichage CAPTURE CRCD');
      var crcdEl = document.getElementById('crcd-app');
      var appEl  = document.getElementById('app');
      if (crcdEl) {
        if (appEl) appEl.style.display = 'none';
        crcdEl.style.display = 'flex';
      }
    } catch(e) { console.error('[CRCD]', e); }

    try {
      var badge = document.getElementById('badge-role');
      if (badge) {
        badge.textContent='Admin';
        badge.style.background='rgba(255,195,0,.25)';
        badge.style.color='#FFC300';
      }
      ['tab-admin','tab-agent','tab-sup','tab-hist','tab-gsm-sup','tab-flux','tab-reporting','tab-imp-notes','tab-imp-planning'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='block';});
      var tg=document.getElementById('tab-gsm');if(tg)tg.style.display='none';
      var bm=document.getElementById('btn-msg');if(bm)bm.style.display='block';var bma=document.getElementById('btn-msg-aafo');if(bma)bma.style.display='block';
      var bv=document.getElementById('btn-vider');if(bv)bv.style.display='block';
    } catch(e){}
    sauverSession();
    demarrerSuiviInactivite();
    if (typeof crcdAfficher === 'function') {
      try { crcdAfficher(); } catch(e) { console.error('[CRCD]', e); }
    }
  } else if (role==='superviseur') {
    document.getElementById('badge-role').textContent=nom;
    document.getElementById('badge-role').classList.add('sup');
    ['tab-agent','tab-sup','tab-hist','tab-gsm-sup','tab-flux','tab-reporting','tab-ecoute','tab-imp-notes','tab-imp-planning'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='block';});
    var tg=document.getElementById('tab-gsm');if(tg)tg.style.display='none';
    document.getElementById('btn-msg').style.display='block';var bma2=document.getElementById('btn-msg-aafo');if(bma2)bma2.style.display='block';
    document.getElementById('stats-bar').style.display='flex';
    var cSup2 = (typeof getComptes==='function' ? getComptes() : []).find(function(x){ return x.role==='superviseur'&&x.actif&&x.nom===nom; });
    appliquerModulesSup(cSup2);
    sauverSession();
    demarrerSuiviInactivite();
    afficherVue('agent');
  } else {
    document.getElementById('badge-role').textContent=nom;
    ['tab-agent','tab-perf','tab-gsm'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='block';});
    ['tab-sup','tab-hist','tab-gsm-sup','tab-admin','tab-flux'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='none';});
    document.getElementById('stats-bar').style.display='flex';
    document.getElementById('btn-pause').style.display='flex'; var btnAide = document.getElementById('btn-aide'); if(btnAide) btnAide.style.display='flex';
    afficherVue('agent');
    ecouterMessages();
    enregistrerPresence('online');
    demarrerHeartbeat();
  }
  try{audioCtx=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}
  dateFiltre=_dateLocale();
  dateFiltreGSM=dateFiltre;
  var di=document.getElementById('date-filtre-inp');if(di)di.value=dateFiltre;
  var ga=document.getElementById('gsm-date-filtre');if(ga)ga.value=dateFiltreGSM;
  var gsd=document.getElementById('gsm-sup-date-debut');if(gsd)gsd.value=dateFiltreGSM;
  var gsf=document.getElementById('gsm-sup-date-fin');if(gsf)gsf.value=dateFiltreGSM;
  dateFiltreGSMDebut=dateFiltreGSM; dateFiltreGSMFin=dateFiltreGSM;
  document.getElementById('pt-inp-nom').value='';
  document.getElementById('pt-inp-code').value='';
  chargerDossiers();
  setInterval(chargerDossiers,2000);
}



