# Spellaho · INFINITY 2.5 — Aperçu Héritage

Voir [le bilan et les limites](docs/BILAN-2.5.md). Le guide historique de la 2.0 suit.

# SPELLAHO : INFINITY — L'Ascension d'Aetheria (v2.0)

**Studio** : GIGAME  
**Univers** : Aetheria  
**Plateformes** : Smartphone (prioritaire, PWA installable), PC, Tablette, Navigateur  
**Architecture** : Vanilla ES Modules (HTML5 / CSS3 / JS) + Serveur autoritaire Node.js (>= 20) sans étape de compilation obligatoire.

## Lancement rapide

- **Windows (recommandé)** : double-clique sur le raccourci **Spellaho - Infinity** créé sur ton Bureau (lance automatiquement le serveur local si nécessaire et ouvre le jeu).
- **Ligne de commande** :
  ```bash
  node infinity/server.mjs
  ```
  Puis ouvre `http://localhost:4273/` (ou `http://<IP-LOCALE>:4273/` depuis un smartphone sur le même Wi-Fi).
- **Suite de tests complète** :
  ```bash
  node --test infinity/tests/*.test.mjs
  node infinity/tests/campaign-b-balance.mjs 20
  ```

## Architecture unifiée

L'architecture **INFINITY** vit dans `infinity/` sans détruire ni altérer ta v1 (`index.html`, `game.js`, `serve.js`, `data/`, `Images/`, `Sons/`), tout en partageant l'ensemble des 227 cartes officielles, illustrations et musiques.

- `engine/` : moteur de règles pur déterministe (`match.mjs`, `mana.mjs`, `combat.mjs`, `effects.mjs`, `deities.mjs`, `evolutions.mjs`, `events.mjs`, `decks.mjs`, `summoning.mjs`, `campaign.mjs`, `puzzles.mjs`, `qrcode.mjs`, `random.mjs`, `catalog.mjs`).
- `ai/` : IA tactique équitable 5 niveaux × 6 personnalités (`evaluator.mjs`, `personalities.mjs`).
- `network/` & `server.mjs` : serveur autoritaire, Brouillard de Guerre strict, salons 6 caractères, vrai QR code ISO, déduplication & reconnexion.
- `progression/` : profils, migration v1, 5 ressources, collection, missions, classements, expédition roguelite persistée.
- `interface/` & `styles/` : direction artistique Spellaho (nuit chaude, or ancien, bois brûlé, portail orbital, tapis de jeu, gestes tactiles, barre inférieure smartphone, Sanctuaire, Forge d'Éther, Campagne, Replays).
- `docs/` : rapports complets d'audit, règles officielles, guide du joueur et feuille de route.
