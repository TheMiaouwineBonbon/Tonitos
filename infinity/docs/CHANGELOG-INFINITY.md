# CHANGELOG — SPELLAHO : INFINITY

## v2.0.0 — L'Ascension d'Aetheria (2026-12-17)

### Ajouts majeurs
- **Moteur de jeu pur & déterministe** (`engine/`) : PRNG Mulberry32, historique d'actions complet, relecture exacte, couverture réelle 227/227 cartes.
- **Sanctuaire des Invocations & Forge d'Éther** (`engine/summoning.mjs`, `interface/sanctuary-ui.mjs`) : 5 ressources (Or, Sceaux, Cristaux, Poussière d'Éther, Fragments Divins), 7 raretés + finition INFINITY cosmétique, 10 portails (Quotidien, Classique ×1/×10, 5 Élémentaires, Champions, Divin, INFINITY), garanties hiérarchiques (10/20/40/80/150), conversion doublons & fabrication directe.
- **Ascension Divine** (`engine/deities.mjs`) : 6 Divinités (Aldia, Bhaal, Ulgod, Umi, Rena, Nilith) sur 4 stades + contre-jeu Rupture Runique.
- **Évolutions & Fusions** (`engine/evolutions.mjs`) : évolutions à embranchement (Offensive / Protectrice), immortalité de Daemon, 7 recettes de Fusions enregistrées dans le Codex.
- **Les 11 Decks Officiels** : les 10 associations bicolores complètes + Cour d'Ulgod + Constructeur de decks + Assistant de Synergie + Import/Export `INF2-...`.
- **Campagne d'Aetheria (6 chapitres)**, **Expédition Roguelite persistée**, **30 Puzzles Tactiques + Éditeur**, **Raids Divins (3 phases)**, **Défi Quotidien**, **Tutoriel 5 étapes** et **Lecteur de Replays** avec reprise en entraînement.
- **Serveur autoritaire sécurisé** : Brouillard de Guerre strict, vrai QR Code ISO/IEC 18004 (`engine/qrcode.mjs`), `matchId` opaque sans fuite de graine, déduplication idempotente sur coupure réseau, spectateurs et revanche.
- **Interface unifiée PC & Smartphone** : portail orbital doré, 4 tuiles mates bois brûlé & or, cinématique de lancement passable, barre inférieure smartphone, gestes tactiles (glisser / appui long), PWA (`manifest.webmanifest` + `sw.js`) et lanceur Windows Bureau (`Spellaho - Infinity`).

### Corrections critiques effectuées
- Remplacement du QR code décoratif par un véritable encodeur QR Code ISO niveau M scannable.
- Suppression de toute fuite de graine dans `matchId` (client et serveur).
- Correction des simulations de l'IA utilisant auparavant des pioches artificiellement vides (élimination de la fausse fatigue sur les sorts de pioche).
- Conservation de `clientActionId` lors des tentatives de reprise réseau.
- Migration automatique et non destructive des profils v1 (`spellaho-accounts-v1`).
- Correction des 3 chemins d'illustrations cassés (`Noxis Drathis_sans_watermark.webp`, `Dragon Rouge.webp`, `Robot antique gardien.webp`).
