# 🎯 Distribution V5 - SYSTÈME COMPLET

## ✨ Toutes les règles

### Auto-distribution (le système distribue)
- L'agent reçoit **1 seul dossier** automatiquement
- Toutes les 2 secondes, le système vérifie s'il peut lui en donner un
- Conditions : connecté + pas en pause + 0 dossier actif

### Appel manuel (l'agent demande)
- Bouton 🟡 "Appeler un dossier" en bas à droite
- **Visible UNIQUEMENT** quand l'agent a déjà 1 dossier en cours
- **Utilisable 1 SEULE FOIS** par cycle
- Donne 1 dossier supplémentaire → l'agent en a 2

### Anti-triche GSM
- Quand l'agent accepte/rejette → le dossier devient `gsm_complete: false`
- Tant que ce flag est `false` → l'agent ne reçoit RIEN
- Quand l'agent enregistre son GSM → le flag passe à `true` → débloqué
- **Impossible de "battre" le système en cliquant rapidement**

### Popup fraude
Si l'agent clique le bouton manuel une 2e fois :
```
🚫 Appel manuel refusé
Vous avez déjà utilisé votre appel manuel.
Terminez vos dossiers en cours.
[J'ai compris]
```
+ bip d'alerte grave (220 Hz)

### Reset du compteur
Le flag "appel manuel utilisé" se reset automatiquement quand l'agent retombe à **0 dossier actif** (en cours OU clôturé sans GSM).

### Déblocage admin/superviseur
Si un agent est bloqué légitimement (bug, problème technique), le superviseur ou l'admin peut taper dans la console F12 :
```javascript
debloquerAgent('NOM_AGENT')
```
Cela marque tous les dossiers `gsm_complete: false` de cet agent comme `true` → débloque la réception de nouveaux dossiers.

## 📊 Tableau des états

| Situation agent | Bouton manuel | Auto-distribution |
|---|---|---|
| 0 dossier | Caché | ✅ Active |
| 1 dossier en cours, manuel non utilisé | ✅ Cliquable (doré) | ❌ Stop |
| 1 dossier en cours, manuel utilisé | ⛔ Grisé (clic = popup fraude) | ❌ Stop |
| 2 dossiers en cours | ⛔ Grisé | ❌ Stop |
| 1 dossier accepté sans GSM | Caché (anti-triche) | ❌ Stop |
| En pause | Caché | ❌ Stop |

## 🧪 Test à faire en local

### Test 1 : Auto distribution simple
1. Se connecter en agent
2. Vérifier : un dossier arrive automatiquement
3. Accepter + remplir GSM + enregistrer
4. Vérifier : un autre dossier arrive automatiquement

### Test 2 : Anti-triche
1. Recevoir un dossier auto
2. Accepter
3. **NE PAS remplir le GSM**
4. Vérifier : aucun nouveau dossier ne vient
5. Le bouton manuel doit être grisé avec message "Terminez votre GSM"

### Test 3 : Appel manuel autorisé
1. Recevoir un dossier auto
2. Cliquer "Appeler un dossier"
3. Vérifier : 2e dossier reçu
4. Vérifier : le bouton devient grisé

### Test 4 : Popup fraude
1. Avoir 2 dossiers (1 auto + 1 manuel)
2. Cliquer encore sur "Appeler un dossier"
3. Vérifier : popup rouge "🚫 Appel manuel refusé"

### Test 5 : Reset du compteur
1. Terminer les 2 dossiers (accepter/rejeter + GSM pour chacun)
2. Attendre 2 sec : un nouveau dossier auto arrive
3. Vérifier : le bouton manuel redevient cliquable (doré)

### Test 6 : Déblocage admin
1. Se connecter en admin
2. Console F12 → `debloquerAgent('LABORO')`
3. Confirmation popup → ✅
4. Toast "X dossiers débloqués pour LABORO"

## 🚀 Déploiement

Les changements concernent UNIQUEMENT :
- `js/modules/distribution.js` (nouveau gros fichier)
- `js/modules/dossiers.js` (ajout `gsm_complete: false` à la clôture)
- `js/modules/crcd-gsm.js` (ajout `gsm_complete: true` à l'enregistrement GSM)

Pas besoin de toucher au HTML ni au CSS, le bouton est injecté automatiquement par JS.
