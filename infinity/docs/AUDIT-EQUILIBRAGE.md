# AUDIT D'ÉQUILIBRAGE — CAMPAGNE B (1 100 DUELS RÉELS)

Source des données : exécution réelle de `node infinity/tests/campaign-b-balance.mjs 20` enregistrée dans `infinity/tests/balance-results.json`.

## Paramètres de la campagne

- **Decks évalués** : 11 decks officiels (les 10 associations bicolores + *Cour d'Ulgod*)
- **Oppositions testées** : 55 paires distinctes × 20 parties (premier joueur alterné 10/10) = **1 100 parties**
- **Durée totale** : `136,08 s` (~52,7 actions/partie, moyenne `7,4` tours)
- **Avantage premier joueur** : `54,7 %` (J1) contre `45,3 %` (J2) · Égalités : `0 %`

## Classement mesuré des 11 decks

| Rang | Deck | Couleurs | Victoires | Défaites | Taux de victoire | Tours moy. |
|---:|---|---|---:|---:|---:|---:|
| 1 | Tempête de Braise | Rouge / Bleu | 141 | 59 | **70,5 %** | 7,5 |
| 2 | Fureur Primordiale | Rouge / Vert | 139 | 61 | **69,5 %** | 6,4 |
| 3 | Vengeance de la Ruche | Bleu / Vert | 137 | 63 | **68,5 %** | 6,6 |
| 4 | Pacte des Cendres | Rouge / Noir | 111 | 89 | **55,5 %** | 7,8 |
| 5 | Racines du Néant | Noir / Vert | 110 | 90 | **55,0 %** | 7,4 |
| 6 | Cour d'Ulgod | Rouge / Noir | 105 | 95 | **52,5 %** | 7,2 |
| 7 | Légion de l'Aube | Blanc / Rouge | 94 | 106 | **47,0 %** | 6,9 |
| 8 | Serment de la Canopée | Blanc / Vert | 83 | 117 | **41,5 %** | 8,0 |
| 9 | Héritage des Anciens | Blanc / Bleu | 65 | 135 | **32,5 %** | 7,7 |
| 10 | Abysses de l'Oubli | Bleu / Noir | 61 | 139 | **30,5 %** | 7,7 |
| 11 | Jugement des Ombres | Noir / Blanc | 54 | 146 | **27,0 %** | 8,3 |

## Diagnostic honnête & recommandations v2.1

1. **Écart aggro vs contrôle** : les decks rapides à dégâts directs / Célérité / essaim (*Tempête de Braise*, *Fureur Primordiale*, *Vengeance de la Ruche*) dominent autour de 68–70 %, car ils clôturent vers le tour 6–7 avant que les decks contrôle (*Jugement des Ombres*, *Abysses de l'Oubli*, *Héritage des Anciens*) ne rentabilisent leurs cartes à 4–6 mana.
2. **Pistes d'ajustement ciblées** :
   - Remplacer 2 terrains entrant engagés dans *Jugement des Ombres* et *Héritage des Anciens* par des terrains basiques dégagés pour accélérer leurs tours 1–3.
   - Ajouter 2 cartes de soin/gestion précoce (`repos-heros`, `chevalier-froussard`) dans *Jugement des Ombres* et réduire d'1 exemplaire les dégâts directs bruts dans *Tempête de Braise*.
   - Donner +1 carte ou +1 mana temporaire au second joueur (pièce d'Aetheria) si l'on souhaite ramener l'avantage J1 de `54,7 %` vers `50 %`.
