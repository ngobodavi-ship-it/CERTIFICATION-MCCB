(function() {
  if (!('serviceWorker' in navigator)) return;

  // ═══ Variables globales pour la gestion de mise à jour ═══
  var _swRegistration = null;
  var _updateBannerShown = false;

  // ═══ Affiche le bandeau "Nouvelle version disponible" ═══
  // Reste FIGÉ à l'écran jusqu'à ce que l'utilisateur clique "Mettre à jour"
  function _afficherBandeauMaj() {
    if (_updateBannerShown) return;
    _updateBannerShown = true;

    var banner = document.createElement('div');
    banner.id = 'mccb-update-banner';
    banner.style.cssText = ''
      + 'position:fixed;top:0;left:0;right:0;z-index:99999;'
      + 'background:linear-gradient(135deg,#16a34a,#15803d);'
      + 'color:#fff;padding:14px 16px;'
      + 'box-shadow:0 4px 16px rgba(22,163,74,0.4);'
      + 'font-family:-apple-system,Segoe UI,Roboto,sans-serif;'
      + 'font-size:14px;font-weight:600;'
      + 'display:flex;align-items:center;gap:12px;'
      + 'animation:mccbSlideDown 0.4s ease-out;'
      + 'border-bottom:3px solid #15803d';
    banner.innerHTML = ''
      + '<div style="font-size:24px;animation:mccbSpin 2s linear infinite">🔄</div>'
      + '<div style="flex:1;line-height:1.4">'
      + '  <div style="font-weight:800;margin-bottom:2px">Nouvelle version disponible !</div>'
      + '  <div style="font-size:12px;opacity:0.95;font-weight:500">Cliquez sur \"Mettre à jour\" pour bénéficier des am\u00e9liorations.</div>'
      + '</div>'
      + '<button id="mccb-btn-update" style="background:#fff;color:#16a34a;border:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.2);letter-spacing:0.3px;flex-shrink:0">Mettre \u00e0 jour</button>';

    if (!document.getElementById('mccb-update-anim')) {
      var sty = document.createElement('style');
      sty.id = 'mccb-update-anim';
      sty.textContent = ''
        + '@keyframes mccbSlideDown{from{transform:translateY(-100%);opacity:0}to{transform:translateY(0);opacity:1}}'
        + '@keyframes mccbSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}';
      document.head.appendChild(sty);
    }
    document.body.appendChild(banner);

    // ═══ Bouton "Mettre à jour" : SEULE FAÇON de fermer le bandeau ═══
    document.getElementById('mccb-btn-update').onclick = function() {
      var btn = this;
      btn.innerHTML = '⏳ Mise \u00e0 jour...';
      btn.disabled = true;
      btn.style.opacity = '0.7';

      // Demander au Service Worker en attente de prendre le contrôle
      if (_swRegistration && _swRegistration.waiting) {
        _swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      // Recharger la page après 500ms pour laisser le SW s'activer
      setTimeout(function() {
        window.location.reload();
      }, 500);
    };

    // ═══ PROTECTION : empêcher la suppression accidentelle du bandeau ═══
    // Re-vérifier toutes les 2 secondes que le bandeau est toujours là
    var protectionTimer = setInterval(function() {
      if (!document.getElementById('mccb-update-banner')) {
        // Si le bandeau a disparu pour une raison quelconque, le remettre
        clearInterval(protectionTimer);
        _updateBannerShown = false;
        if (_swRegistration && _swRegistration.waiting) {
          _afficherBandeauMaj();
        }
      }
    }, 2000);
  }

  // ═══ Vérifier régulièrement si une nouvelle version est disponible ═══
  function _verifierMaj(reg) {
    if (!reg) return;
    reg.update().catch(function(){});
  }

  // ═══ Enregistrement initial du Service Worker ═══
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('sw.js')
      .then(function(reg) {
        _swRegistration = reg;
        console.log('[PWA] Service Worker enregistré');

        // ═══ NOUVEAU : Envoyer le numéro WhatsApp de l'agent au SW ═══
        // Pour que le SW puisse surveiller les appels Firebase pour CET agent
        function _envoyerWaAgentAuSW() {
          var waAgent = localStorage.getItem('mcc_wa_agent');
          if (waAgent && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
              type: 'SET_WA_AGENT',
              waAgent: waAgent
            });
            console.log('[PWA] WaAgent envoyé au SW:', waAgent);
          }
        }
        // Envoyer immédiatement si déjà connecté
        setTimeout(_envoyerWaAgentAuSW, 1000);
        // Et chaque fois que la page revient au premier plan (au cas où)
        document.addEventListener('visibilitychange', function() {
          if (document.visibilityState === 'visible') _envoyerWaAgentAuSW();
        });
        // Exposer la fonction globalement pour la rappeler après login
        window._envoyerWaAgentAuSW = _envoyerWaAgentAuSW;

        // ═══ NOUVEAU : Demander permission de notification ═══
        if ('Notification' in window && Notification.permission === 'default') {
          // Attendre 2s pour ne pas brusquer l'utilisateur dès l'ouverture
          setTimeout(function() {
            // Demander seulement si l'agent est en train d'utiliser l'app
            if (document.visibilityState === 'visible') {
              Notification.requestPermission().then(function(p) {
                console.log('[PWA] Permission notification:', p);
              }).catch(function(){});
            }
          }, 2000);
        }

        // ═══ NOUVEAU : Écouter les messages du SW (clic sur notification) ═══
        navigator.serviceWorker.addEventListener('message', function(evt) {
          if (!evt.data) return;
          if (evt.data.type === 'NOTIFICATION_CLICK') {
            console.log('[PWA] Clic notification reçu:', evt.data);
            // Si l'agent a cliqué "Décrocher" depuis la notif → accepter automatiquement
            if (evt.data.action === 'decrocher' && evt.data.appelId) {
              // Trigger l'acceptation de l'appel après chargement complet
              setTimeout(function() {
                if (typeof decrocherAppel === 'function') {
                  try { decrocherAppel(); } catch(e){}
                }
              }, 1500);
            }
          }
        });

        // ═══ Détection : nouvelle version trouvée pendant l'utilisation ═══
        reg.addEventListener('updatefound', function() {
          var newWorker = reg.installing;
          if (!newWorker) return;
          console.log('[PWA] Nouvelle version en cours d\'installation...');
          newWorker.addEventListener('statechange', function() {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[PWA] ✅ Nouvelle version prête — affichage bandeau');
              _afficherBandeauMaj();
            }
          });
        });

        // ═══ Vérifier toutes les 5 minutes si une nouvelle version est dispo ═══
        setInterval(function() { _verifierMaj(reg); }, 5 * 60 * 1000);
        document.addEventListener('visibilitychange', function() {
          if (document.visibilityState === 'visible') _verifierMaj(reg);
        });
      })
      .catch(function(err) {
        console.warn('[PWA] Échec enregistrement SW:', err);
      });

    // ═══ Si le SW prend le contrôle (après un SKIP_WAITING), recharger ═══
    var refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', function() {
      if (refreshing) return;
      refreshing = true;
      // pas de reload ici car déjà fait par le bouton — évite double reload
    });
  });

  // ═══ Fonction admin : forcer une vérification immédiate de mise à jour ═══
  // Accessible via console : window.mccbCheckUpdate()
  window.mccbCheckUpdate = function() {
    if (_swRegistration) {
      _verifierMaj(_swRegistration);
      console.log('[PWA] Vérification de mise à jour forcée');
      return 'Vérification en cours...';
    }
    return 'Service Worker non enregistré';
  };
})();
