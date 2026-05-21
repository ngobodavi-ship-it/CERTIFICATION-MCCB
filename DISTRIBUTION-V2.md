# 🎯 Distribution automatique des dossiers (V2 - ANTI-TRICHE)

## ✨ Ce qui a changé en V2

| Aspect | V1 | V2 |
|---|---|---|
| Max dossiers par agent | 3 | **1 seul** |
| Quand l'agent reçoit un nouveau dossier | Quand il a < 3 dossiers | **Quand il a fini son GSM** |
| Anti-triche | Non | **OUI** |

## Comment ça marche

### Le cycle complet (les 5 étapes)
1. Agent reçoit **UN** dossier automatiquement
2. Agent appelle le client / traite le dossier
3. Agent **accepte ou rejette**
4. Agent remplit son **GSM (Gross-Add)**
5. Agent **enregistre le GSM**

→ **Dès l'étape 5, le système attribue automatiquement le dossier suivant.**

### Tant que l'étape 5 n'est pas faite : RIEN

Si l'agent :
- ✅ Accepte/rejette son dossier
- ❌ Mais ne remplit pas son GSM

Alors **le système ne lui donne PAS de nouveau dossier.** Il est bloqué.

## Champ technique : `gsm_complete`

Chaque dossier a maintenant un champ `gsm_complete` :
- À la création : pas défini (donc considéré comme `false`)
- À l'attribution : pas défini
- À l'acceptation/rejet : **`gsm_complete: false`** (anti-triche actif)
- À l'enregistrement du GSM : **`gsm_complete: true`** (déblocage)

## Logique d'éligibilité

Un agent est éligible à recevoir un nouveau dossier SI :
1. Il est connecté
2. Il n'est pas en pause
3. Il a **0 dossier "en_cours"**
4. Il a **0 dossier "accepte/rejete" avec `gsm_complete: false`**

## Pourquoi cette règle est anti-triche

**Avant** : un agent malin pouvait :
- Recevoir 3 dossiers
- Tout accepter rapidement sans qualité
- Recevoir 3 nouveaux dossiers
- Et ainsi de suite → gonfler ses chiffres avec du mauvais travail

**Maintenant** : c'est impossible. Pour avoir un nouveau dossier, il DOIT :
- Avoir terminé complètement son dossier précédent
- Y compris le GSM enregistré
- Avec les vraies données (sinon il triche sur le GSM mais ses managers peuvent le voir)

## Cas particulier : transfert/rejet sans GSM

Si un superviseur transfère un dossier à un agent, le `agent_saisie` change. Si l'ancien agent l'avait accepté sans GSM (`gsm_complete: false`), il garde son blocage actif sur ce dossier... mais comme le dossier est maintenant chez quelqu'un d'autre, le `agent_saisie` ne match plus → le blocage est levé.

⚠️ **C'est une porte dérobée potentielle.** À surveiller. Solution : si un agent traîne avec un `gsm_complete: false`, le superviseur peut transférer le dossier.

## Pour tester en local

1. Connecte-toi en agent
2. Reçois un dossier automatiquement
3. Clique "Accepter" ou "Rejeter"
4. **Ne remplis PAS le GSM**, sors de la page
5. Vérifie : tu ne reçois pas de nouveau dossier (le compteur reste bloqué)
6. Reviens dans la page GSM, remplis et enregistre
7. **Au tick suivant (2 sec), un nouveau dossier doit arriver**

## En cas de problème : déblocage manuel

Si un agent est bloqué injustement (bug, dossier orphelin), tu peux taper dans la console F12 (en admin) :

```javascript
// Voir les dossiers bloqués d'un agent
JSON.parse(localStorage.getItem('mcc_dossiers_v1') || '[]').filter(d => 
  d.agent_saisie === 'NOM_DE_AGENT' && 
  (d.statut === 'accepte' || d.statut === 'rejete') && 
  d.gsm_complete !== true
);

// Débloquer tous les dossiers de cet agent (les marquer gsm_complete:true)
JSON.parse(localStorage.getItem('mcc_dossiers_v1') || '[]')
  .filter(d => d.agent_saisie === 'NOM_DE_AGENT' && d.gsm_complete === false)
  .forEach(d => fbPatchDossier(d.id, { gsm_complete: true }));
```
