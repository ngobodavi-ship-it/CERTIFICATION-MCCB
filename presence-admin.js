/* ═══════════════════════════════════════════════════════════════════
   MODULE : PRÉSENCE ADMIN (page "Agents en ligne")
   ═══════════════════════════════════════════════════════════════════
   Affiche en temps réel la liste des agents connectés avec :
   - 4 cartes statistiques (en ligne / pause / alertes / total)
   - Alertes pour les pauses dépassant 1 heure
   - Liste détaillée de chaque agent avec son statut
   - Auto-rafraîchissement toutes les 3 secondes
   ═══════════════════════════════════════════════════════════════════ */

(function() {

  const CLE_PRESENCE_ADMIN = 'mcc_presence';
  const PRESENCE_TTL_ADMIN = 8000;          // 8s sans heartbeat → considéré offline
  const PAUSE_MAX_MS_ADMIN = 60 * 60 * 1000; // 1h max de pause
  const REFRESH_INTERVAL = 3000;             // 3 secondes

  let _intervalRefresh = null;

  // ═══════════════════════════════════════════════════════════════
  // Formatte une durée en millisecondes en "Xh Xmin" ou "Xmin"
  // ═══════════════════════════════════════════════════════════════
  function _formatDuree(ms) {
    if (!ms || ms < 0) return '—';
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'min';
    if (m > 0) return m + 'min ' + String(s).padStart(2, '0') + 's';
    return s + 's';
  }

  // ═══════════════════════════════════════════════════════════════
  // Charge tous les agents actifs et met à jour l'écran
  // ═══════════════════════════════════════════════════════════════
  function crcdPresenceRafraichir() {
    // Ne rafraîchit que si la page est visible
    var page = document.getElementById('crcd-page-presence');
    if (!page || !page.classList.contains('active')) return;

    const tous = JSON.parse(localStorage.getItem(CLE_PRESENCE_ADMIN) || '{}');
    const now = Date.now();

    // Filtrer agents actifs (heartbeat récent)
    const actifs = Object.values(tous).filter(function(a) {
      return a && a.ts && (now - a.ts) < PRESENCE_TTL_ADMIN;
    });

    const enLigne = actifs.filter(function(a) { return a.statut === 'online'; });
    const enPause = actifs.filter(function(a) { return a.statut === 'pause'; });
    const alertes = enPause.filter(function(a) {
      return a.pauseDebut && (now - a.pauseDebut) > PAUSE_MAX_MS_ADMIN;
    });

    // ═══ Mise à jour des 4 cartes statistiques ═══
    var el;
    el = document.getElementById('presence-stat-online');
    if (el) el.textContent = enLigne.length;
    el = document.getElementById('presence-stat-pause');
    if (el) el.textContent = enPause.length;
    el = document.getElementById('presence-stat-alertes');
    if (el) el.textContent = alertes.length;
    el = document.getElementById('presence-stat-total');
    if (el) el.textContent = actifs.length;

    // ═══ Affichage des alertes (pauses dépassées) ═══
    var alertesEl = document.getElementById('presence-alertes-list');
    if (alertesEl) {
      if (alertes.length) {
        alertesEl.innerHTML = alertes.map(function(a) {
          var duree = _formatDuree(now - a.pauseDebut);
          return '<div style="background:#fee2e2;border:2px solid #dc2626;border-radius:10px;padding:14px;margin-bottom:8px;display:flex;align-items:center;gap:12px;animation:pausePulse 1.5s infinite">' +
            '<span style="font-size:28px">⚠️</span>' +
            '<div style="flex:1">' +
              '<div style="font-weight:800;font-size:14px;color:#991b1b">' + a.nom + ' — Pause dépassée !</div>' +
              '<div style="font-size:12px;color:#b91c1c;margin-top:2px">En pause depuis <strong>' + duree + '</strong> (limite : 1h)</div>' +
            '</div>' +
          '</div>';
        }).join('');
      } else {
        alertesEl.innerHTML = '';
      }
    }

    // ═══ Liste détaillée des agents ═══
    var liste = document.getElementById('crcd-presence-liste');
    if (!liste) return;

    if (!actifs.length) {
      liste.innerHTML = '<div style="text-align:center;padding:40px 20px;color:#6b7280"><div style="font-size:48px;margin-bottom:10px">😴</div><div style="font-size:14px;font-weight:600">Aucun agent connecté pour le moment</div><div style="font-size:11px;margin-top:4px">Les agents apparaîtront ici dès qu\'ils se connecteront</div></div>';
      return;
    }

    // Trier : alertes d'abord, puis pauses, puis en ligne
    actifs.sort(function(a, b) {
      var aIsAlert = a.statut === 'pause' && a.pauseDebut && (now - a.pauseDebut) > PAUSE_MAX_MS_ADMIN ? 0 : 1;
      var bIsAlert = b.statut === 'pause' && b.pauseDebut && (now - b.pauseDebut) > PAUSE_MAX_MS_ADMIN ? 0 : 1;
      if (aIsAlert !== bIsAlert) return aIsAlert - bIsAlert;
      var aPause = a.statut === 'pause' ? 0 : 1;
      var bPause = b.statut === 'pause' ? 0 : 1;
      if (aPause !== bPause) return aPause - bPause;
      return (a.nom || '').localeCompare(b.nom || '');
    });

    liste.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px">' +
      actifs.map(function(a) {
        var isPause = a.statut === 'pause';
        var dureePause = isPause && a.pauseDebut ? _formatDuree(now - a.pauseDebut) : '';
        var depasse = isPause && a.pauseDebut && (now - a.pauseDebut) > PAUSE_MAX_MS_ADMIN;

        var couleurFond = depasse ? '#fee2e2' : (isPause ? '#fef3c7' : '#f0fdf4');
        var couleurBord = depasse ? '#dc2626' : (isPause ? '#f59e0b' : '#16a34a');
        var icone = depasse ? '🚨' : (isPause ? '☕' : '🟢');
        var statutTxt = depasse ? 'PAUSE DÉPASSÉE' : (isPause ? 'En pause' : 'En ligne');
        var couleurStatut = depasse ? '#991b1b' : (isPause ? '#92400e' : '#15803d');

        // Calcul depuis quand connecté (basé sur ts)
        var depuisConnect = a.ts ? _formatDuree(now - a.ts) : '';

        return '<div style="background:' + couleurFond + ';border:2px solid ' + couleurBord + ';border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:6px' + (depasse ? ';animation:pausePulse 1.5s infinite' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<div style="font-weight:800;font-size:14px;color:#1A1A1A">' + icone + ' ' + (a.nom || '?') + '</div>' +
            '<span style="font-size:10px;font-weight:800;padding:3px 8px;border-radius:10px;background:' + couleurBord + ';color:#fff;letter-spacing:0.3px">' + statutTxt + '</span>' +
          '</div>' +
          (isPause
            ? '<div style="font-size:12px;color:' + couleurStatut + ';font-weight:600">Pause depuis : <strong>' + dureePause + '</strong></div>'
            : '<div style="font-size:11px;color:#15803d;font-weight:500">Heartbeat OK · il y a ' + _formatDuree(now - a.ts) + '</div>'
          ) +
        '</div>';
      }).join('') +
    '</div>';
  }

  // Expose globalement
  window.crcdPresenceRafraichir = crcdPresenceRafraichir;

  // ═══════════════════════════════════════════════════════════════
  // Hook dans crcdNav : démarrer / arrêter le polling automatique
  // ═══════════════════════════════════════════════════════════════
  // On surveille les changements de page CRCD
  setInterval(function() {
    var page = document.getElementById('crcd-page-presence');
    if (page && page.classList.contains('active')) {
      if (!_intervalRefresh) {
        crcdPresenceRafraichir();
        _intervalRefresh = setInterval(crcdPresenceRafraichir, REFRESH_INTERVAL);
        console.log('[PRESENCE-ADMIN] Polling démarré');
      }
    } else {
      if (_intervalRefresh) {
        clearInterval(_intervalRefresh);
        _intervalRefresh = null;
        console.log('[PRESENCE-ADMIN] Polling arrêté');
      }
    }
  }, 500);

})();
