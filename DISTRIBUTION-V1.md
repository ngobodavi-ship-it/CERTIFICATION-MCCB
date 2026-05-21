# 🎯 Distribution automatique des dossiers (V1)

## Comment ça marche

### Pour l'AGENT (ce qu'il vit)
1. Il se connecte
2. **Il ne fait RIEN d'autre.** Les dossiers arrivent tout seuls.
3. Il a maximum 3 dossiers en cours en même temps
4. Quand il en termine un (accepte ou rejette), un autre arrive automatiquement (s'il y en a en file)
5. Il entend un petit bip + voit un message "📥 Nouveau dossier attribué"

### Pour le SUPERVISEUR / ADMIN
- Il garde l'ancien bouton "Prendre le numéro à certifier (sup/admin)"
- Utile pour les cas exceptionnels : formation, debug, déblocage

## Règles techniques

| Règle | Valeur |
|---|---|
| Limite max dossiers/agent | 3 (strict) |
| Fréquence du distributeur | toutes les 2 secondes |
| Délai pondéré par dossier en cours | 300ms |
| Jitter aléatoire (anti-collision) | 0-200ms |
| Algorithme | Least occupied (le moins chargé sert en premier) |
| Protection conflits | Transaction Firebase (verrou atomique) |

## Exemple concret

**9h00** — File = 8 dossiers. 3 agents connectés :
- Loemba (0 dossier en cours)
- Lyla (1 dossier en cours)
- Miere (2 dossiers en cours)
- Otta (en pause → exclu)

**Tick 1 (2 secondes plus tard) :**
- Loemba attend 0-200ms, Lyla attend 300-500ms, Miere attend 600-800ms
- Loemba est servi en premier → prend le dossier le plus ancien
- Au tick suivant, idem pour Lyla et Miere

**Au bout de 30 secondes** :
- Loemba a 3 dossiers (plein)
- Lyla a 3 dossiers (plein)
- Miere a 3 dossiers (plein)
- File restante : -1 dossier (8 - 3×3 = -1, donc tous distribués + 1 a aussi été pris)

**Loemba termine un dossier à 9h05** :
- 2 secondes plus tard, il reçoit automatiquement le dossier suivant
- Il repasse à 3 dossiers

**Personne ne peut tricher** : c'est le système qui décide, pas l'humain.

## Anti-triche garanti

- ❌ Un agent ne peut PAS cliquer pour prendre un dossier
- ❌ Un agent ne peut PAS dépasser 3 dossiers
- ❌ Deux agents ne peuvent PAS prendre le même dossier (verrou Firebase)
- ✅ Distribution équitable basée sur la charge
- ✅ Les pauses sont respectées (agent en pause exclu)

## Ce qu'il faudra surveiller la première semaine

1. **Combien de dossiers "en_cours" restent bloqués chez un agent absent ?**
   → Si trop fréquent, on ajoutera un timeout en V2
   
2. **Combien de temps en moyenne un dossier reste "en_cours" ?**
   → Pour calibrer le futur timeout
   
3. **Plaintes d'agents type "j'ai pas reçu de dossier" ?**
   → Vérifier qu'ils ne sont pas en pause involontairement

4. **Performance Firebase**
   → Surveiller la console Firebase pour les pics d'écriture

## En cas de problème

**"Un agent ne reçoit pas de dossiers"** :
- Vérifier qu'il est connecté (Firebase /presence)
- Vérifier qu'il n'est pas en pause
- Vérifier qu'il n'a pas déjà 3 dossiers
- Vérifier la console (F12) pour erreurs Firebase

**"Plusieurs dossiers semblent disparaître"** :
- Vérifier dans Firebase Console → /dossiers
- Les dossiers ont peut-être tous été pris (regarder statut)

**"Je veux revenir au mode manuel"** :
- Dans `index.html`, supprimer la ligne `<script src="js/modules/distribution.js"></script>`
- Dans `dossiers.js`, restaurer le bouton "Prendre" pour les agents
- Voir backup git
