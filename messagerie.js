/* ══ MESSAGERIE ══════════════════════════════════════════════ */
function ouvrirMessagerie() {
  document.getElementById('msg-overlay').classList.add('open');
  document.getElementById('msg-textarea').value = '';
  document.getElementById('msg-textarea').focus();
}

function fermerMessagerie() {
  document.getElementById('msg-overlay').classList.remove('open');
}

function setMsgType(type) {
  msgType = type;
  document.getElementById('btn-type-normal').className = 'msg-type-btn' + (type==='normal' ? ' sel-normal' : '');
  document.getElementById('btn-type-urgent').className = 'msg-type-btn' + (type==='urgent' ? ' sel-urgent' : '');
  document.getElementById('btn-send-msg').className = 'btn-msg-send' + (type==='urgent' ? ' urgent' : '');
}

function envoyerMessage() {
  const texte = document.getElementById('msg-textarea').value.trim();
  if (!texte) { toast('Écrivez un message d\'abord', 'er'); return; }
  const msgs = JSON.parse(localStorage.getItem(CLE_MSG) || '[]');
  const msg = {
    id: Date.now(),
    texte,
    type: msgType,
    heure: new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }),
    date: new Date().toLocaleDateString('fr-FR')
  };
  msgs.unshift(msg);
  // Garder max 50 messages
  if (msgs.length > 50) msgs.splice(50);
  localStorage.setItem(CLE_MSG, JSON.stringify(msgs));
  localStorage.setItem('mcc_msg_nouveau', JSON.stringify(msg));
  // FIREBASE : envoyer aussi vers Firebase pour que tous les agents recoivent
  fbSet('messages/' + msg.id, msg);
  fermerMessagerie();
  toast('Message envoyé à tous les agents !', 'ok');
  bip(880, .15);
}

// Agents : polling pour recevoir les messages
function ecouterMessages() {
  // FIREBASE : ecouter les nouveaux messages en temps reel
  if (typeof fbOnValue === 'function') {
    fbOnValue('messages', function(snap) {
      if (!snap || !snap.exists()) return;
      var allMsgs = snap.val();
      var idsRecents = Object.keys(allMsgs).map(Number).sort(function(a,b){return b-a});
      if (idsRecents.length === 0) return;
      var dernier = allMsgs[idsRecents[0]];
      if (dernier.id > msgDernierLu) {
        msgDernierLu = dernier.id;
        localStorage.setItem('mcc_msg_lu', dernier.id);
        afficherNotifMessage(dernier);
      }
    });
  }
  // Garder aussi le polling localStorage en backup
  setInterval(function() {
    var msgStr = localStorage.getItem('mcc_msg_nouveau');
    if (!msgStr) return;
    var msg = JSON.parse(msgStr);
    if (msg.id > msgDernierLu) {
      msgDernierLu = msg.id;
      localStorage.setItem('mcc_msg_lu', msg.id);
      afficherNotifMessage(msg);
    }
  }, 1000);
}

function afficherNotifMessage(msg) {
  const box = document.getElementById('notif-msg-box');
  box.className = 'notif-msg-box ' + msg.type;
  document.getElementById('notif-msg-ico').textContent = msg.type === 'urgent' ? '🚨' : '📢';
  document.getElementById('notif-msg-content').textContent = msg.texte;
  document.getElementById('notif-msg').style.display = 'block';
  // Son
  if (msg.type === 'urgent') {
    bip(880,.15); setTimeout(()=>bip(880,.15),200); setTimeout(()=>bip(1100,.3),400);
  } else {
    bip(660, .2);
  }
  // L'agent ferme lui-meme avec la croix (pas d'auto-fermeture)
}

function fermerNotifMsg() {
  document.getElementById('notif-msg').style.display = 'none';
}

