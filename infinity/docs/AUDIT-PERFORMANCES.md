# AUDIT DES PERFORMANCES — CAMPAGNE G & MESURES RÉELLES

Toutes les mesures ci-dessous proviennent des exécutions réelles sur cette machine (Node.js >= 20 + Chromium).

## Mesures mesurées

| Métrique | Résultat mesuré | Cible | Statut |
|---|---:|---:|---|
| Suite complète 27 tests automatisés (A, C, D, E, G) | `3,45 s` | < 10 s | ✅ Validé |
| Simulation 100 000 invocations (Campagne C) | `29,18 ms` (~0,29 µs/tirage) | < 500 ms | ✅ Validé |
| Campagne B : 1 100 duels complets IA vs IA | `136,08 s` (~123 ms/duel, ~2,3 ms/action) | < 25 ms/action | ✅ Validé |
| Campagne G : 25 parties consécutives (endurance) | `3,27 s` (~131 ms/partie) | Sans fuite / blocage | ✅ Validé |
| Campagne E : 10/10 convergence multijoueur HTTP | `2,95 s` | 10/10 | ✅ Validé |
| Requêtes réseau en erreur (Navigateur PC & Mobile) | `0` erreur / `0` 404 | 0 | ✅ Validé |
| Erreurs console JS (Navigateur PC & Mobile) | `0` erreur | 0 | ✅ Validé |

## Optimisations appliquées

- **Animations GPU uniquement** (`transform` et `opacity`), respect strict de `prefers-reduced-motion` et du réglage interne *Réduire les animations*.
- **Service Worker PWA** (`infinity/sw.js`) avec mise en cache versionnée des feuilles de style, catalogues JSON et pages cœur, tout en excluant `/api/*`.
- **Qualité graphique réglable** (`eco` coupe les particules canvas ; `standard`/`high`/`ultra`/`auto`).
- **Correction smartphone `390×844`** : contrainte stricte `minmax(0, 1fr)` et `max-width: 100vw` appliquée après détection d'un débordement visuel à `544px` lors du premier passage de Campagne F.
