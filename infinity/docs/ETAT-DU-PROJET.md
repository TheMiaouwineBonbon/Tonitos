# ÉTAT DU PROJET — SPELLAHO : INFINITY

Date de contrôle : 2026-12-17  
Version : **2.0.0**  
Sauvegarde préalable de sécurité : `artifacts/backup-infinity-20261217-175810/`

## Tableau de conformité (Checklist Section 28)

| Critère | État | Preuve / Remarque honnête |
|---|---|---|
| Base v1 et 569 fichiers locaux préservés | ✅ Validé | Aucun fichier v1 supprimé ni écrasé ; INFINITY isolé dans `infinity/` |
| Direction artistique smartphone & portail orbital | ✅ Validé | Nuit chaude, or ancien, bois brûlé, 5 énergies képlériennes, barre mobile |
| Navigation & retour accueil depuis tous les écrans | ✅ Validé | Chrome flottant unifié + barre inférieure mobile |
| 227/227 cartes vérifiées individuellement en partie | ✅ Validé | Campagne A : 60 terrains, 99 créatures, 61 sorts, 7 jetons exécutés |
| 11 decks fonctionnels (10 paires bicolores + Ulgod) | ✅ Validé | 1 100 duels simulés (Campagne B) sans crash ni boucle infinie |
| Sanctuaire des Invocations, garanties & Forge d'Éther | ✅ Validé | 100 000 invocations simulées (Campagne C), pity 10/20/40/80/150 |
| IA équitable 5 niveaux × 6 personnalités | ✅ Validé | Campagne D : zéro lecture de main/pioche adverse, pioche corrigée |
| Multijoueur autoritaire, Brouillard de Guerre & Vrai QR | ✅ Validé | Campagne E : 10/10 convergence, vrai QR ISO/IEC 18004, `matchId` opaque |
| Campagne 6 chapitres, Expédition, 30 Puzzles + Éditeur | ✅ Validé | Testés dans Campagne G et jouables dans l'UI |
| Lecteur de Replays avec reprise en entraînement | ✅ Validé | Lecture/pause/vitesse/scrubber/export-import/reprise IA |
| PWA + Raccourci Bureau Windows `Spellaho - Infinity` | ✅ Validé | `manifest.webmanifest`, `sw.js`, `.ico` officiel et `.lnk` créés |

## Limites techniques honnêtes à connaître

1. **Comptes en ligne distants** : les profils locaux (avec export/import JSON et migration v1) et invités sont 100 % opérationnels. La synchronisation cloud multi-appareils nécessitera un hébergement backend persistant (base de données + authentification serveur) lors de la mise en ligne publique.
2. **Coopération Raid 2 joueurs temps réel** : les Raids Divins 3 phases sont pleinement jouables en solo ; le mode coopératif 2 joueurs en ligne sur un même boss est prévu dans la feuille de route (`ROADMAP.md` v2.1).
3. **Équilibrage des decks** : la Campagne B (1 100 duels) a mesuré un avantage net des decks agressifs/brûlure (`Tempête de Braise` 70.5 %, `Fureur Primordiale` 69.5 %) sur les decks contrôle lents (`Jugement des Ombres` 27 %). Voir `AUDIT-EQUILIBRAGE.md` pour le plan d'ajustement ciblé.
4. **Tests multi-appareils physiques** : vérifié sur Chromium desktop et viewport mobile simulé (`390×844`). Un essai sur iPhone/Android physiques sur Wi-Fi local est recommandé avant déploiement public.
