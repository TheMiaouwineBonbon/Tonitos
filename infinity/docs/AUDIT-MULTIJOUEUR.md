# AUDIT MULTIJOUEUR & SÉCURITÉ — CAMPAGNE E

Vérifié par `infinity/tests/server.test.mjs` et `infinity/tests/campaign-g-endurance.test.mjs`.

## Architecture autoritaire

- **Serveur arbitre unique** (`infinity/server.mjs`) : les clients transmettent uniquement `{ action, expectedVersion, clientActionId }`. Aucun état brut envoyé par un client n'est jamais accepté.
- **Brouillard de Guerre strict** (`projectStateForViewer`) :
  - Un joueur reçoit uniquement sa propre main (`hand`), jamais celle de son adversaire (`hand: []`, `handCount: N`).
  - L'ordre des pioches n'est jamais envoyé (`deck` omis, seul `deckCount` est public).
  - Les spectateurs ne voient aucune des deux mains.
  - `rngSnapshot` n'est jamais transmis et `matchId` est désormais un identifiant opaque (`mp_<CODE>_<hex>`) ne divulguant plus la graine aléatoire.
- **Salons sécurisés** : code aléatoire à 6 caractères (`[A-Z0-9]{6}`), jetons cryptographiques `sessionToken` 192 bits par participant, réinitialisation réservée à l'hôte (`403` sinon), revanche sans recréer le salon, spectateurs configurables.
- **Vrai QR Code ISO/IEC 18004** (`infinity/engine/qrcode.mjs`) : mode Byte UTF-8, Reed-Solomon niveau M, motifs 7×7, motifs d'alignement, évaluation des 8 masques et zone calme blanche — scannable par smartphone (`37×37`, 437 modules vérifiés dans le navigateur).
- **Résilience réseau** (`infinity/network/client.mjs`) :
  - Conservation du même `clientActionId` lors des tentatives de renvoi après coupure réseau.
  - Déduplication idempotente côté serveur.
  - Conflits de version (`409 VERSION_CONFLICT`) renvoyant immédiatement l'état officiel pour resynchronisation.
  - **Campagne de convergence : 10 / 10 réussites** avec perturbations réseau simulées.
