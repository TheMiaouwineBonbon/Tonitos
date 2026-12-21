# AUDIT DES CARTES — SPELLAHO : INFINITY (227 / 227)

Exécuté automatiquement par `infinity/tests/catalog-audit.test.mjs` et `infinity/tests/campaign-a-cards.test.mjs`.

## Synthèse vérifiée

| Catalogue | Entrées | Doublons ID | Exécutées en partie réelle | Couverture moteur |
|---|---:|---:|---:|---:|
| Créatures & Champions (`cards.json`) | 99 | 0 | 99 / 99 | **100 %** |
| Sorts, Artefacts & Enchantements (`spells.json`) | 61 | 0 | 61 / 61 | **100 %** |
| Terrains (`lands.json`) | 60 | 0 | 60 / 60 | **100 %** |
| Jetons (`tokens.json`) | 7 | 0 | 7 / 7 | **100 %** |
| **Total** | **227** | **0** | **227 / 227** | **100 %** |

## Vérifications effectuées sur chaque carte

- **Terrains (60)** : pose légale depuis la main (`PLAY_LAND`), respect de l'état `entersTapped` pour les terrains doubles/bicolores/prismatiques, et vérification que `availableManaSummary` produit au moins 1 mana une fois dégagé.
- **Créatures (99)** : paiement de mana, entrée sur le plateau, déclenchement réel de toutes les capacités d'arrivée (`CREATURE_ETB_EFFECTS`), effets à la mort (`Zombie Parasite`, `Daemon` 3 formes), effets début de tour (`Roi Sorcier Connor`) et passifs (`Parasite` riposte).
- **Sorts & Artefacts (61)** : résolution complète (`SPELL_EFFECTS`), passage au cimetière, émission d'événements moteur concrets (`damage_unit`, `damage_hero`, `heal`, `draw`, `freeze`, `destroy`, `exile`, `resurrect`, `transform`, `coinflip`, `buff_board`, `debuff_board`, `summon`).
- **Jetons (7)** : instanciation propre avec `isToken: true` et disparition propre hors du cimetière à leur destruction.
- **Ressources visuelles** : 0 référence cassée dans `infinity/` après correction des chemins `Noxis Drathis_sans_watermark.webp`, `Dragon Rouge.webp` et `Robot antique gardien.webp`.
