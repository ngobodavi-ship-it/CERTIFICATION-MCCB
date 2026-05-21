# Portail MCCB — Structure refactorisée

## 📁 Arborescence

```
portail-mccb/
├── index.html              ← squelette HTML (~3450 lignes au lieu de 23 370)
├── manifest.json           ← (à conserver depuis l'ancienne version)
├── service-worker.js       ← (à conserver depuis l'ancienne version)
├── capacitor-bridge.js     ← (à conserver depuis l'ancienne version)
├── icon-192.png, icon-512.png
│
├── css/
│   └── styles.css          ← Tous les styles (1880 lignes)
│
└── js/
    ├── config/
    │   └── firebase.js     ← Config Firebase + initialisation FCM (module ES)
    │
    ├── core/
    │   ├── firebase-sync.js  ← Sync localStorage ↔ Firebase, listeners
    │   └── state.js          ← Config + état global
    │
    ├── modules/
    │   ├── portail.js              ← Navigation portail, choix MC/Acquisition
    │   ├── session.js              ← Session, inactivité, double-login
    │   ├── login.js                ← Login agents/superviseurs/admin
    │   ├── admin-comptes.js        ← CRCD : maintenance, comptes, champs
    │   ├── admin-actions.js        ← Actions admin (reset, suppressions)
    │   ├── dossiers.js             ← Chargement/rendu/actions dossiers
    │   ├── superviseur.js          ← Vue superviseur + historique
    │   ├── gsm.js                  ← Saisies GSM, captures, filtres, exports
    │   ├── reporting.js            ← Reporting (vue dédiée)
    │   ├── messagerie.js           ← Messagerie superviseur ↔ agent
    │   ├── performances.js         ← Performances agent
    │   ├── crcd-gsm.js             ← Compilation GSM superviseur, brouillons
    │   ├── import-excel.js         ← Import notes qualité + planning
    │   ├── comptes.js              ← Gestion comptes & modules superviseur
    │   ├── pause.js                ← Système de pause agents
    │   ├── seuils-relance.js       ← Seuils alerte + message relance
    │   ├── transfert.js            ← Transfert dossier entre agents
    │   ├── recherche.js            ← Recherche superviseur
    │   ├── appels.js               ← Sonneries + appels MC
    │   ├── ui-runtime.js           ← Mini-scripts UI auto-exécutés
    │   └── service-worker-register.js  ← Enregistrement SW + détection MAJ
    │
    └── data/
        └── agents-import.js  ← Import auto des 73 agents + admin CGOUANY
```

## ⚡ Ordre de chargement (dans index.html)

L'ordre dans `index.html` est **important** :

1. `<head>` charge le **CSS** et **Firebase** (en module ES)
2. `<body>` contient tous les écrans HTML
3. À la fin du body, les scripts JS sont chargés dans cet ordre :
   - **core/** (firebase-sync, state)
   - **modules/** (un par un)
   - **bootstrap.bundle.min.js** (depuis CDN)
   - **service-worker-register.js**
   - **capacitor-bridge.js**
   - **data/agents-import.js** (en dernier)

## 🐛 Bug corrigé pendant le découpage

Dans le code original ligne 23366, un commentaire `//` mal placé cassait la syntaxe d'un `forEach` :

```javascript
// AVANT (cassait l'exécution du bloc) :
[800,2500,5000,8000].forEach(function(d){setTimeout(function(){if(typeof window._ecouterAppelsEntrants==="function"){// window._ecouterAppelsEntrants(); /* DESACTIVE */console.log(...)}},d);});
//                                                                                                                  ^^^ Le // commente la fermeture }},d);});
```

J'ai commenté toute la ligne proprement (le code était de toute façon marqué `DESACTIVE`).

## ✅ Vérifications faites

- ✅ Tous les 24 fichiers JS passent `node --check` (syntaxe valide)
- ✅ Le HTML contient une seule paire `<body>` / `</body>`
- ✅ Total des lignes : 23 424 (vs 23 370 originales — différence = en-têtes de commentaires)
- ✅ Aucune ligne de code utile n'a été perdue

## ⚠️ Points d'attention pour le déploiement

**RIEN n'a été testé en navigateur.** La structure est saine syntaxiquement, mais avant de déployer en production :

1. **Tester en local** : ouvrir `index.html` (via un petit serveur HTTP, pas en file://) sur votre machine
2. **Tester un parcours complet** :
   - Login agent
   - Login superviseur  
   - Login admin
   - Saisie d'un dossier
   - Saisie GSM
   - Export Excel
   - Messagerie
3. **Vérifier la console** : aucune erreur ReferenceError (fonction non trouvée) ne doit apparaître
4. **Déployer en sous-dossier** GitHub Pages d'abord (ex: `/test/`), valider, puis basculer en racine
5. **Garder l'ancien `index.html`** renommé en `index-old.html` pendant au moins 1 semaine pour rollback rapide

## 🔁 Comment revenir en arrière (rollback)

Si quelque chose plante en prod, retour à l'ancienne version :
```bash
# Sur le repo GitHub
git revert HEAD       # annule le commit du nouveau code
git push              # déploie automatiquement l'ancienne version
```

Ou plus simplement, renommer dans le repo :
```bash
mv index.html index-new.html
mv index-old.html index.html
git commit -am "Rollback temporaire"
git push
```
