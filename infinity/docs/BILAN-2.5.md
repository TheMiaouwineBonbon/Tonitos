# Spellaho · INFINITY 2.5 — Aperçu Héritage

18 décembre 2026 · Version locale de travail. Les jalons 2.1 à 2.5 sont partiellement réalisés. La publication 3.0 reste à préparer.

## Essayer la version

Le projet actif est dans Desktop/Jeu/infinity. Le lanceur habituel utilise localhost sur le port 4273. Une ancienne instance de serveur peut conserver les règles précédentes en mémoire. Éviter de la fermer pendant un duel. Utiliser le même navigateur et la même adresse pour retrouver la progression locale.

- Dans Collection, ouvrir Héritage pour les quêtes, la maîtrise et les présages enregistrés. La galerie reprend le meilleur résultat des 40 dernières opérations conservées par le moteur. Elle ne dépense aucune ressource.
- Ouvrir Divinités pour revoir chaque ascension. Les cinq transformations et les sept fusions se trouvent dans Fusions & Évolutions.
- Sélectionner un attaquant en duel pour voir les PV prévus. La projection simule le combat direct, y compris contact mortel et recul. Les effets ultérieurs de mort, de retour ou de résurrection ne sont pas inclus.
- Dans Mes decks, les modifications alimentent un historique de 30 états en session. Le brouillon est local. Dupliquer crée une copie à enregistrer.
- Dans le Sanctuaire, choisir un portail puis Garanties. Les taux décrivent le prochain tirage simple, hors finition cosmétique.
- Dans Paramètres, les illustrations standard peuvent être conservées sur l’appareil. Les musiques et originaux haute définition des films ne sont pas garantis hors ligne.

## Sauvegarde et restauration

La copie Spellaho-avant-2.1-20261218-154115 contient infinity, Images, Sons, data et les fichiers racine copiés avant les travaux. Les 1 277 fichiers copiés ont été comparés par empreinte. Les profils du navigateur, les dépendances node_modules, les conversations et les fichiers externes ne font pas partie de cette copie. L’export du profil dans le jeu reste distinct. Pour essayer l’ancienne version sans remplacer les fichiers actifs, utiliser une copie du dossier de sauvegarde et démarrer son serveur sur un autre port. Cette adresse aura son propre stockage local.

## Équilibrage

IA Aventurier contre IA Aventurier · 55 paires · 200 parties par paire · 2 000 apparitions par deck · départ alterné. Ancien échantillon de 1 100 parties et nouvel échantillon de 11 000 parties avec des graines différentes. Les écarts ne prouvent pas à eux seuls un effet causal. Sept listes modifiées. Les scores ne sont pas des taux de victoire humains.

| Deck | Ancien % | Actuel % | V | D | N |
|---|---:|---:|---:|---:|---:|
| Vengeance de la Ruche | 68.5 | 68.5 | 1370 | 630 | 0 |
| Fureur Primordiale | 69.5 | 66.6 | 1332 | 668 | 0 |
| Tempête de Braise | 70.5 | 65.6 | 1312 | 688 | 0 |
| Pacte des Cendres | 55.5 | 58.8 | 1175 | 824 | 1 |
| Racines du Néant | 55 | 53.3 | 1066 | 934 | 0 |
| Cour d'Ulgod | 52.5 | 51.8 | 1037 | 963 | 0 |
| Légion de l'Aube | 47 | 48.1 | 962 | 1038 | 0 |
| Serment de la Canopée | 41.5 | 38.1 | 763 | 1232 | 5 |
| Abysses de l'Oubli | 30.5 | 38 | 761 | 1238 | 1 |
| Héritage des Anciens | 32.5 | 31.3 | 625 | 1373 | 2 |
| Jugement des Ombres | 27 | 29.5 | 591 | 1406 | 3 |

Premier joueur · 55.1 %. Durée moyenne · 7.4 tours. Seulement 3 decks sur 11 dans la cible de 45 à 55 %. Le prochain essai devra comparer les deux versions sur les mêmes graines, isoler la contribution des divinités et examiner séparément les statistiques par confrontation.

## Vérifications et travaux restants

| Jalon | Modifications livrées | À poursuivre |
|---|---|---|
| 2.1 | Sauvegarde précédente et alerte, validation des dépenses du Sanctuaire, rareté rouge corrigée, campagne parallèle, cache et tests supplémentaires | Équilibrage, cas extrêmes de restauration, versions de replay et essais physiques |
| 2.2 | Cadres de combat, portraits, zones, terrains et compteurs | Validation artistique des 227 entrées, six nouveaux détourages HD, icônes et harmonisation complète |
| 2.3 | Prévision, trajectoire, éclats selon énergie, impacts et réduction des effets | Attaques par créature, animation des statuts, glisser-déposer complet et mixage audio |
| 2.4 | Conflit des domaines, ascensions consultables, motifs animés des 12 transformations et fusions, probabilités du prochain tirage | Scènes narratives exclusives par paire, production HD, voix, musiques et variantes de présage |
| 2.5 | Quêtes, récompenses, historique, maîtrise, filtres, galerie, journal, statistiques de decks et brouillons | Niveaux 10 à 50, illustrations alternatives, narration, assistant complet, progression et économie à tester à long terme |

Les récompenses ajoutées et le seuil du cadre doré sont des choix de conception à tester. Les compteurs de maîtrise démarrent avec cette version pour les cartes jouées hors terrains lors de duels terminés. La maîtrise ne modifie pas les statistiques de combat.

33 tests Node réussis. Essais Edge sur un profil temporaire, écran mobile simulé. Le plateau illustré est une mise en situation de test. La disponibilité des boutons et le chargement des effets ont été contrôlés, sans mesure de fréquence d’images sur téléphone. Les versions 2.6, 2.7 et 3.0 ne font pas partie de cette livraison.
