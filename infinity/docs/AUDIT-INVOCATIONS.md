# AUDIT DU SANCTUAIRE DES INVOCATIONS — CAMPAGNE C (100 000 TIRAGES)

Exécuté automatiquement par `infinity/tests/campaign-c-summoning.test.mjs` et mesuré sur 100 000 tirages déterministes (graine `20261217`) en `29,18 ms`.

## Distribution empirique sur 100 000 invocations (Portail Classique)

| Rareté | Taux de base | Obtentions mesurées | Taux effectif (avec Pity) | Plafond Pity | Écart max mesuré |
|---|---:|---:|---:|---:|---:|
| Commune | 45,0 % | 43 177 | 43,18 % | — | — |
| Peu commune | 28,0 % | 26 925 | 26,93 % | — | — |
| Rare | 16,0 % | 16 546 | 16,55 % | 10 | **9** (✅ < 10) |
| Épique | 7,0 % | 7 740 | 7,74 % | 20 | **19** (✅ < 20) |
| Légendaire | 3,0 % | 3 536 | 3,54 % | 40 | **39** (✅ < 40) |
| Mythique | 0,8 % | 1 300 | 1,30 % | 80 | **79** (✅ < 80) |
| Divine | 0,2 % | 776 | 0,78 % | 150 | **149** (✅ < 150) |
| **Total** | **100,0 %** | **100 000** | **100,00 %** | — | **0 violation** |

## Contrôles fonctionnels validés

- **Multi-invocation ×10** : 20/20 lots testés contiennent au moins 1 carte Rare ou supérieure.
- **Doublons & Poussière d'Éther** : conversion automatique des exemplaires excédentaires au-delà du plafond jouable (4 communes/rares/épiques, 2 légendaires/mythiques, 1 divine) selon le barème exact (10 / 20 / 50 / 125 / 300 / 600 / 1 200).
- **Fabrication directe (Forge d'Éther)** : testée et validée selon le barème 40 / 80 / 200 / 500 / 1 200 / 2 400 / 4 800, avec protection des cartes verrouillées.
- **Idempotence & anti-duplication** : rejouer un `claimId` existant renvoie le tirage mémorisé sans dépenser de Sceaux supplémentaires ni dupliquer les récompenses.
- **Équité** : 100 % gratuit, zéro paiement réel, finitions cosmétiques (Brillante, Holographique, Dorée, INFINITY) séparées sans avantage en combat.
