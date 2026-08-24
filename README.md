# Spellaho

Prototype de jeu de cartes fantasy (HTML/CSS/JS vanilla) inspiré des duels tactiques
type Magic / Hearthstone. Aucun framework, aucune dépendance : juste Node pour le
petit serveur statique et l'API du salon multijoueur.

**Jouer en ligne :** https://themiaouwinebonbon.github.io/Tonitos/

## Contenu

- `index.html` : écran d'accueil, sélection de partie et plateau jouable.
- `styles.css` : direction artistique, tapis de jeu, zones, effets et cartes.
- `accueil.js` / `accueil.css` : hub d'entrée du jeu (Jouer, Decks, Collection,
  Comment jouer, Paramètres, Crédits), décor animé et transitions.
- `menu-jeu.js` / `menu-jeu.css` : menu de pause en partie (Reprendre, Options,
  Liste des cartes, Quitter).
- `plateau-mobile.css` : relief et signaux du plateau sur téléphone — nappes des
  tapis, camp actif qui respire, ligne de front, orbes teintées, créature prête
  à frapper. Rien n'y est ajouté au flux : les effets vivent en pseudo-éléments
  et en ombres, donc aucune cible tactile ne bouge.
- `histoire.js` / `histoire.css` : onglet **Histoire** et moteur de la
  cinématique. Le moteur ne connaît aucune scène : il déroule le tableau que
  lui donne `histoire-scenes.mjs`, piloté par une seule horloge et une seule
  boucle `requestAnimationFrame`. C'est ce qui rend « passer », « rejouer » et
  « quitter » sûrs — il n'y a qu'une variable à remettre à zéro.
- `histoire-scenes.mjs` : les quatorze scènes du prologue *Les légendes
  d'Aetheria* et le texte de Rena. Une scène est une donnée : durée, ambiance
  musicale, répliques horodatées, fonction de dessin. Ajouter un chapitre 2 se
  fait ici, sans toucher au moteur.
- `histoire-art.mjs` : palette 16 bits, tramage, décors procéduraux
  (montagnes, forêts, cités, océans), particules recyclées et cache des
  couches statiques. Le ciel tramé coûte 129 600 rectangles : il est peint une
  fois hors écran puis recopié, faute de quoi la cinématique plafonnait à une
  douzaine d'images par seconde.
- `histoire-sprites.mjs` : les sprites, écrits pixel par pixel. Héros,
  monstres, décors, silhouettes divines et personnage-joueur.
- `histoire-heros.mjs` : identité, échelle, ambiance et effet signature de
  Marinéhote, Connor, Daemon et Dyklanne ; leurs portraits 16 bits détourés
  sont préparés par `tools/preparer-heros.mjs`.
- `histoire-monde.mjs` : coordonnées monde, caméra, couches de parallaxe et
  échelle commune. Deux objets d'un même plan ne peuvent plus se désynchroniser
  pendant un travelling.
- `histoire-assets.mjs` : préchargement différé des portraits et illustrations
  de cartes utilisés par le prologue ; rien n'est chargé avant l'ouverture
  d'Histoire.
- `histoire-fonte.mjs` : fonte bitmap 5 × 7 pour les cartons dans l'image
  (AETHERIA, SPELLAHO, noms de créatures). Les sous-titres, eux, restent du
  texte HTML : lisibles sans le son et restitués par un lecteur d'écran.
- `collection.js` : navigateur de cartes partagé par l'accueil et le menu en
  partie — grille, filtres, recherche et aperçu plein écran.
- `comptes.js` : inscription, connexion et session. Détient les identifiants
  (identifiant public, e-mail, empreinte du mot de passe) et se raccorde à
  `progression.js` par le même `id`.
- `reglages.js` : préférences persistées (volumes, animations, qualité, plein
  écran, deck retenu, dernière section visitée).
- `version.mjs` : clés de cache partagées et numéro de version affiché.
- `game.js` : moteur de partie (IA solo, 2 joueurs local, 2 joueurs en ligne).
- `progression.js` : profils locaux, XP, niveaux, statistiques et grades.
- `serve.js` : serveur HTTP statique + API du salon en mémoire (code `1234`).
- `data/cards.json` : créatures et champions (numérotées `NNN/168` comme sur les cartes physiques).
- `data/lands.json` : terrains par couleur.
- `data/spells.json` : sorts, artefacts et améliorations.
- `tools/generate-cards.js` : génération des cartes SVG imprimables.
- `tools/smoke-test.js` : vérification automatisée (serveur + API salon + données).
- `tools/numeroter-cartes.mjs` : (re)numérote la collection après tout ajout de cartes.
- `impression.html` : planches A4 prêtes à imprimer, cartes 63 × 88 mm.
- `Images/Cartes` : cartes SVG générées à partir des illustrations d'origine.

## Écran d'accueil

Ouvrir Spellaho mène à un hub, pas à un formulaire. Au centre, un portail
runique autour duquel circulent les cinq énergies porte le bouton **Jouer** ;
les sections secondaires l'entourent.

Le disque central ne porte qu'un mot. Toute décoration ajoutée autour — glyphe,
sous-titre d'état — donnait trois niveaux de lecture pour un seul geste : le
mode et le deck se choisissent à l'écran suivant, où ils ont la place d'être
lus. Même principe en haut à gauche : le logo seul, la version en bas d'écran.

- **Jouer** : ouvre l'écran **Nouvelle partie**, jamais une partie directement.
  On y choisit le mode (contre l'IA, deux joueurs en local, deux joueurs en
  ligne), on y voit le deck retenu avec ses couleurs, et le code de salon
  n'apparaît que pour le mode en ligne. « Profils, portraits et noms… » ouvre
  l'ancien formulaire complet pour le reste. Cet écran ne démarre rien
  lui-même : il renseigne le formulaire et clique son bouton, de sorte que le
  code de lancement d'une partie reste à un seul endroit.
- **Mes decks** : les six decks construits, avec leurs couleurs, leur thème et
  leur composition. Le deck actif porte un badge ; « Voir les cartes » ouvre la
  collection filtrée sur ses deux couleurs.
- **Collection** : les 200+ cartes, avec recherche, filtres par énergie et par
  type, et aperçu plein écran. Les vignettes se chargent paresseusement.
- **Comment jouer** : les règles en six étapes et la liste des mots-clés.
- **Paramètres** : volumes (général, musique, effets), sons d'interface,
  animations, qualité graphique et plein écran. Tout est conservé localement.
- **Crédits** : origine du jeu et volume de contenu.

`accueil.js` ne connaît pas le moteur : `game.js` annonce ses changements de
scène par deux événements de document (`spellaho:menu`, `spellaho:partie`) et
le hub y réagit. Chacun des deux modules reste chargeable seul, ce dont les
tests dépendent.

Les réglages sont écrits sur `<html>` (`data-animations`, `data-qualite`) et le
CSS s'y conforme : en qualité basse, plus aucun flou ni ombre douce ; en
animations réduites, le décor s'immobilise et seuls les retours d'interaction
subsistent. Le réglage système « réduire les animations » est respecté sans
réglage manuel. Le décor animé de l'accueil est **arrêté** dès que le hub
disparaît : il ne consomme rien pendant une partie.

## Menu en partie

Un bouton **☰ Menu** occupe le coin haut droit pendant toute la partie. Il a
remplacé « Nouvelle partie » et « Cartes SVG » : les deux vivent désormais
dedans. Sur téléphone, où la barre du haut disparaît, il devient une pastille
flottante de 44 px calée au-dessus du tapis, mesurée pour ne recouvrir aucune
zone de jeu (bibliothèque, cimetière, exil, commandant, main, plateau).

Le menu s'ouvre en overlay : la table reste visible derrière, assombrie et
floutée, pour qu'on sache qu'on y revient. Il propose **Reprendre**,
**Options**, **Liste des cartes** et **Quitter la partie**.

- **Blocage des interactions** : `.app-shell` devient `inert` tant qu'une vue
  est ouverte. Aucun clic ne traverse, aucune carte ne part, aucune attaque ne
  se déclenche, et `Tab` ne va pas se perdre dans la table.
- **L'IA et les minuteries continuent** de tourner normalement. Les suspendre
  obligerait à rejouer l'enchaînement au réveil — précisément le genre de
  reprise qui laisse des tours fantômes derrière elle.
- **Options** : les trois volumes (général, musique, effets) avec un bouton de
  coupure qui restitue le niveau précédent, les sons d'interface, les
  animations, la qualité graphique et le plein écran. Ce sont les mêmes
  réglages qu'à l'accueil, lus et écrits par `reglages.js` : changer le volume
  en partie le change partout.
- **Liste des cartes** : la collection complète, avec recherche et filtres par
  énergie et par type. Clic sur une carte pour l'agrandir.
- **Quitter** demande confirmation, puis passe par le bouton d'arrêt de partie
  du moteur. Il n'existe qu'un seul chemin de sortie de partie dans tout le
  jeu, donc un seul nettoyage à maintenir et à tester.

**Hiérarchie des overlays** : `menu → options / cartes → aperçu de carte →
confirmation`. `Échap` et « Retour » dépilent toujours le niveau du dessus,
un seul cran à la fois ; `Échap` sur la table ouvre le menu, sauf si une
fiche de carte, une visionneuse de pile, l'écran de fin ou le passage de main
attend déjà une réponse.

## Modes de jeu

Depuis la vue **Jouer** de l'accueil (nom du jeu : **Spellaho**) :

- **1 joueur contre IA** : tu joues le côté joueur, l'IA joue l'adversaire.
- **2 joueurs local** : les deux camps se jouent sur le même écran et la main
  affichée suit automatiquement le joueur actif.
- **2 joueurs en ligne** : les deux joueurs saisissent le **code 1234**. Le serveur
  local garde le salon en mémoire et l'état se synchronise par polling (~1 s). Sur
  un hébergement statique comme GitHub Pages, Spellaho bascule automatiquement sur
  une connexion directe WebRTC entre les deux joueurs. Chacun ne contrôle que son
  côté ; les actions du camp adverse sont verrouillées. Le statut d'attente, de
  connexion et de synchronisation est affiché en clair.

Chaque joueur choisit son **nom**, son **portrait/avatar** (affiché dans la zone
Commandant du tapis, sans activer les règles Commander) et son **deck** bicolore.

## Comptes

L'accueil ouvre un écran **Mon compte** : inscription (identifiant, e-mail, mot
de passe) ou connexion. Il a remplacé la section « profil » de l'ancien
formulaire de lancement.

**Ce que ce système est, et ce qu'il n'est pas.** Spellaho est un site statique :
il n'a aucun serveur pour vérifier une identité. Les comptes vivent donc dans le
navigateur de l'appareil, et nulle part ailleurs — un compte ne suit pas le
joueur sur un autre téléphone, et quiconque utilise l'appareil y a accès. Ce
n'est pas une protection, c'est une commodité, et l'écran le dit au joueur en
toutes lettres.

Le mot de passe est tout de même dérivé par **PBKDF2-SHA256, 210 000 itérations,
avec un sel propre à chaque compte**, et n'est jamais conservé en clair. Non pas
pour protéger la partie, mais parce que les joueurs réutilisent leurs mots de
passe ailleurs : un mot de passe lisible dans un stockage local est un mot de
passe divulgué. La connexion fait le même travail que le compte existe ou non,
et rend le même message — annoncer « cette adresse est inconnue » reviendrait à
confirmer qui possède un compte sur l'appareil.

Le jour où un vrai serveur existera, seules `inscrire()` et `connecter()`
changeront : le reste du jeu ne connaît que l'`id` du compte actif.

## Profils et progression

Spellaho peut conserver plusieurs profils sur le même appareil. Les données restent
dans le navigateur afin de rester compatibles avec GitHub Pages : il ne s'agit pas
d'un compte distant protégé par mot de passe.

- Victoire : **100 XP** · égalité : **60 XP** · défaite : **35 XP**.
- Grades : Débutant, Bronze, Silver, Or, Platine, Diamant, Émeraude et Master.
- Le menu affiche le niveau, la barre d'XP et les statistiques du profil actif.
- En mode local, chaque joueur peut choisir son propre profil ; la main est masquée
  entre les tours jusqu'à ce que le joueur suivant confirme qu'il a l'écran.

## Contrôles (glisser-déposer)

- **Jouer une carte** : glisse-la de ta main vers le **champ de bataille** (il
  s'illumine en vert). Un simple clic ouvre toujours la fiche détaillée.
- **Attaquer** : glisse une de tes créatures prêtes (⚔) vers sa cible — une
  créature adverse ou le **commandant**. Une flèche de visée rouge suit le
  curseur et la cible valide s'illumine. Le clic (créature puis cible) reste
  disponible en alternative.
- Chaque attaque déclenche une **charge de l'attaquant** et une **secousse
  d'impact** ; l'IA attaque de la même manière, une créature à la fois.

## Cadrage des illustrations

Certaines illustrations larges (16:9) étaient cernées de bandes noires dans le
cadre 4:3. Un champ optionnel `art` par carte (`{ "fit": "cover", "position":
"50% 32%" }` dans `data/cards.json`) permet de remplir le cadre en gardant le
sujet bien centré, sans toucher aux autres cartes.

## Règles de combat (style Hearthstone)

- **Plus de phase de combat ni de bloqueurs.** Pendant tout ton tour tu poses tes
  cartes et tu attaques librement, dans l'ordre que tu veux, puis « Fin du tour ».
- **Attaquer** : clique une de tes créatures prêtes (surbrillance verte ⚔), puis
  clique sa cible — une créature adverse ou directement le **commandant**. La
  résolution est immédiate : l'attaquant frappe, la cible riposte.
- Une créature ne peut attaquer qu'une fois par tour. **Vigilance** lui évite de
  s'engager après l'attaque, mais ne lui accorde pas d'attaque supplémentaire.
- **Mal d'invocation 💤** : une créature ne peut pas attaquer le tour où elle arrive,
  sauf avec **Célérité**.
- **Défenseur 🛡 = Provocation** : ces créatures ne peuvent pas attaquer, mais elles
  doivent être frappées en premier — elles protègent le commandant et le reste du
  plateau. Le **Vol** permet de les ignorer.
- Les cartes **jouables** de ta main sont mises en surbrillance dorée.
- Mots-clés gérés : Vol, Vigilance, Célérité, Défenseur (Provocation), Contact
  mortel, Lien de vie. (Portée reste décorative depuis la suppression du blocage.)
- La vie est **plafonnée à 30**. Piocher sans bibliothèque coûte 1 point de vie par
  carte manquante, et peut faire perdre la partie.
- Un **écran de fin de partie** annonce le vainqueur et propose une revanche
  immédiate (mêmes decks et profils, y compris en ligne).
- L'IA ne lance plus de sorts sans cible utile et choisit ses attaques en privilégiant
  les échanges favorables ou les dégâts létaux.

## Effets visuels de cartes

- Sur le champ de bataille, une créature utilise une présence compacte dédiée :
  portrait dominant, attaque/vie externes, états, mots-clés essentiels et
  réarrangement fluide. Sa fiche complète reste disponible au clic ou au tap.
- L'éventail d'une main nombreuse borne son recouvrement à 45 % de la largeur
  réelle des cartes : chaque centre reste cliquable, y compris celui de
  Dyklanne, et l'aperçu agrandi ne peut jamais intercepter le pointeur.
- Les sorts, soins, dégâts, renforcements, gels, morts et invocations ont une
  signature visuelle liée à leur élément (feu, eau, nature, lumière, ténèbres ou
  mélange multicolore), avec l'impact placé sur la cible réellement modifiée.
- Le menu propose trois niveaux de qualité (`Faible`, `Normal`, `Élevé`), une
  option de réduction des effets et des volumes séparés pour les sons et la
  musique. Ces préférences restent enregistrées sur l'appareil.
- Les particules utilisent un canvas partagé, une seule boucle d'animation et
  des budgets stricts par niveau de qualité ; tous les effets sont supprimés à
  la pause, à la revanche et lors d'une nouvelle partie.
- La pioche fait voyager un dos de carte de la bibliothèque vers la main sans
  révéler les cartes adverses.
- Les composants d'une invocation légendaire se désagrègent avant de rejoindre
  le cimetière.
- Une créature détruite s'assombrit, se fragmente et est aspirée vers son
  cimetière.
- Chaque arrivée au cimetière ouvre brièvement un vortex ; un cimetière occupé
  conserve ensuite une aura animée discrète.
- Le réglage système « réduire les animations » raccourcit automatiquement ces
  effets.

Les cinq zones interactives suivent les cadres imprimés des tapis : Bibliothèque,
Cimetière, Champ de bataille, Exil et Commandant. Le survol affiche une copie complète
de la carte dans un calque indépendant, sans découpe par la main ou le panneau latéral ;
sur mobile, le clic ouvre la fiche complète dans une fenêtre adaptée à l'écran.
Le recto fourni sert de cadre commun aux cartes, le dos apparaît dans les bibliothèques,
et la carte supérieure est visible directement dans les zones Cimetière et Exil.
Sur téléphone en paysage, les deux tapis, les commandes et la main tiennent dans
le même écran sans défilement. Les vues Cartes, Règles et Journal restent accessibles
depuis la barre inférieure.

## Mana coloré

Un coût se compte en **mana**, pas en terrains : un terrain peut en rendre un ou
deux, et un terrain polyvalent n'en rend qu'un, d'une seule couleur au choix.

Chaque carte exige **au plus 2 mana de sa propre couleur** ; le reste du coût est
**générique** et se paie avec n'importe quel terrain. Une créature verte à 5 se
lance donc avec 2 verts et 3 mana quelconques. Les cartes **Incolores** (Pierre de
Norne) n'exigent aucune couleur.

Le coût est écrit une seule fois, dans `data/cards.json` et `data/spells.json`
(champ `manaCost`), puis relu tel quel par le moteur de paiement, par le dessin de
la carte et par sa fiche : l'affichage ne peut pas diverger de la règle appliquée.

### Lire une carte

- **Coût** : les jetons en haut à gauche. Un jeton coloré = 1 mana de cette
  couleur, obligatoire. Le jeton gris chiffré = ce nombre de mana de n'importe
  quelle couleur. Exemple : ⚪ ⚪ ① = 2 blancs + 1 libre.
- **Production d'un terrain** : les mêmes jetons, avec un séparateur qui change
  tout.
  - `⚪` : produit 1 mana blanc.
  - `⚪ / 🔵` : produit **1 seul** mana, blanc **ou** bleu, au choix.
  - `⚪ + ⚪` : produit **réellement 2** mana blancs (les capitales).
  - Un prisme : produit 1 mana de la couleur de ton choix parmi celles listées
    dans le texte de la carte (Royaume Céleste).

La fiche détaillée écrit la même chose en toutes lettres, et annonce depuis la
main quels terrains seront engagés.

### Paiement automatique

Le moteur choisit lui-même les terrains à engager, selon un ordre fixe : il sert
d'abord les couleurs obligatoires, en préférant les terrains mono-couleur, garde
les terrains polyvalents disponibles aussi longtemps que possible, paie ensuite la
part générique, et n'engage jamais plus de terrains que nécessaire.

La zone Commandant affiche le mana **par couleur** (ex. `2B 2V` = 2 blancs et
2 verts disponibles), et le journal précise ce qui manque : « Mana insuffisant
pour lancer Golem de pierre : il faut 2 manas verts + 3 manas de n'importe quelle
couleur. »

## Invocations divines

Les cinq **dieux** et les **invocations légendaires** ne peuvent pas être lancés librement : il faut d'abord accomplir
une condition de légende sur ta propre moitié de table. Tant qu'elle n'est pas
remplie, la carte reste **verrouillée 🔱🔒** dans ta main (elle ne s'allume pas et
le clic ne la joue pas). Sa fiche affiche la condition et coche ✔ chaque étape
accomplie en direct. **Plus la condition est dure, plus le dieu est puissant.**

| Dieu | Difficulté | Condition | Puissance |
| ---- | :--------: | --------- | :-------: |
| **Umi Dieu des océans** | ★☆☆☆☆ | Roi des mers **ou** Terreur des mers Iguis est tombé au combat | 5/8 · pioche 3 |
| **Dieu de la mort Bhaal** | ★★☆☆☆ | Noxis Drathis **ou** Valerius Dracul en jeu, **et** Retour à la vie déjà lancé | 9/8 · détruit la plus puissante + 3 au héros |
| **Aldia déesse de lumière** | ★★★☆☆ | Dyklanne + Marinéhote + Johanna réunies, **ou** Trios des Héros après Confiance d'Aldia | 6/9 · +6 vie et +1/+1 aux alliés |
| **Ulgod Dieu de l'enfer** | ★★★★☆ | Amrin **et** Ragast réunis sur ton champ de bataille | 9/8 · 5 blessures au héros |
| **Rena Déesse de la nature** | ★★★★★ | Deux Sceptres de Rena lancés **et** Uldrid le sage arbre en jeu | 8/10 · +2/+2 aux alliés et +5 vie |
| **Noxis Bhaal, Fusion complète** | ★★★★★ | Noxis Drathis **et** Dieu de la mort Bhaal en jeu ; les deux sont sacrifiés | 15/15 · détruit toutes les créatures adverses, 5 au héros, célérité |
| **Héritage des héros** | ★★★★☆ | Johanna et Dyklanne survivent ensemble pendant 3 tours ; les deux sont sacrifiés | 10/10 · +6 vie et +2/+2 aux autres alliés |
| **Apocalypse d'UMI** | ★★★★★ | Le Roi des mers survit pendant 5 tours, puis il est sacrifié pour évoluer | 13/14 · engage toute l'armée adverse et inflige 5 au héros |

Les conditions sont décrites dans `data/cards.json` (champ `divine`) et évaluées
génériquement : `board` (toutes ces cartes en jeu), `boardAny` (au moins une),
`cast` (sorts déjà lancés, doublons = N copies), `died` (créature tombée) et
`survived` (créature restée en jeu pendant N tours de son propriétaire).
Ajouter une nouvelle invocation ne demande donc aucun code, seulement des données.
L'IA est soumise aux mêmes conditions.

## Format construit Spellaho

- Deck construit : **60 cartes exactes**.
- Répartition actuelle : **24 terrains**, **22 créatures** et **14 sorts**.
- Maximum **4 exemplaires** d'une carte non-terrain ; terrains de base illimités.
- Decks bicolores disponibles : Blanc/Vert, Rouge/Noir, Bleu/Vert, Noir/Blanc, Rouge/Bleu.

## Couleurs / nature des cartes

Correspondances respectées dans les données, les palettes et la construction des decks :

- Fée → **Vert** · Golem de pierre → **Vert** · Uldrid, Protecteurs de la nature → **Vert**
- Magicien exilé, Valerius Dracul (vampire, pacte avec la mort), Nilith et Fusion complète → **Noir**
- Roi des mers, Kraken, Umi → **Bleu**
- Dyklanne de Mirthodil, Johanna Bordeciel, Aldia → **Blanc**
- Premier Roi de l'enfer Amrin, Ulgod, Ragast → **Rouge**

## Analyse d'équilibre par couleur

Hypothèse retenue : pour une base **mono-couleur** jouable (max 4 copies), il faut au
moins **6 créatures uniques** et **4 sorts uniques** par couleur. Les terrains sont
comptés séparément. Cette analyse est aussi affichée en direct dans le panneau
« Équilibre cartes » du jeu.

| Couleur | Créatures uniques | Sorts uniques | Terrains uniques | Manque pour la base mono-couleur |
| ------- | :---------------: | :-----------: | :--------------: | -------------------------------- |
| Blanc   | 17                | 5             | 8                | Base atteinte                    |
| Bleu    | 14                | 9             | 8                | Base atteinte                    |
| Noir    | 15                | 10            | 9                | Base atteinte                    |
| Rouge   | 11                | 6             | 6                | Base atteinte                    |
| Vert    | 20                | 5             | 11               | Base atteinte                    |

Sorts incolores polyvalents (jouables dans tous les decks) : **2** (Pierre de Norne et Générateur antique).

Les cinq bases mono-couleur atteignent désormais les quotas : **aucune carte ne
manque** pour cette base de construction. Les 39 sorts disposent tous de leur propre
illustration.

Les decks bicolores restent tous à 60 cartes et respectent la limite de quatre copies :

| Deck | Terrains | Créatures | Sorts dédiés |
| ---- | :------: | :-------: | :-----------: |
| Blanc / Vert | 24 | 22 | 14 |
| Rouge / Noir | 24 | 22 | 14 |
| Bleu / Vert | 24 | 22 | 14 |
| Noir / Blanc | 24 | 22 | 14 |
| Rouge / Bleu | 24 | 22 | 14 |

## Lancer le jeu

Depuis ce dossier :

```powershell
node .\serve.js
```

Puis ouvre l'adresse affichée (par défaut `http://localhost:4173`). Pour tester le mode
en ligne, ouvre deux onglets ou navigateurs, choisis « 2 joueurs en ligne » des deux
côtés et saisis le code `1234`. Chaque onglet possède sa propre identité de joueur.

## Régénérer les cartes SVG

```powershell
node .\tools\generate-cards.js
```

Les SVG utilisent les illustrations du dossier `Images` par référence afin d'éviter
de dupliquer plusieurs centaines de mégaoctets dans le dépôt et sur l'hébergement.

## Vérification automatisée

```powershell
node .\tools\smoke-test.js
```

Démarre le serveur sur un port de test et vérifie les fichiers statiques, les couleurs
des cartes, la répartition des sorts et le cycle complet du salon `1234` (connexion des
deux joueurs, synchronisation de l'état, rejets des codes invalides et du 3e joueur).

```powershell
node .\tools\game-tests.mjs
```

Fait tourner le vrai `game.js` dans le DOM minimal de `tools/dom-stub.mjs` et joue de
vraies parties par les mêmes chemins que l'interface : règles du tour, mana, combat,
mots-clés, fatigue, revanche, chemin tactile, fuzz de clics illégaux et absence
d'erreur console.

```powershell
node .\tools\stress-test.mjs 1000
```

Test de charge : joue le nombre de parties demandé (200 par défaut) avec l'horloge
compressée 250 fois, et signale ce que les scénarios ciblés ne peuvent pas voir — une
partie qui n'avance plus, un état que les règles rendent impossible, une exception, une
erreur console ou une dérive mémoire. Ajouter `--expose-gc` rend la mesure mémoire
fiable. Les simulations ne remplacent pas le test visuel du vrai client : elles ne
voient ni le rendu, ni le tactile, ni le réseau.

### Contrôle d'intégrité de l'état

`validateGameState()` (dans `engine-core.mjs`) énumère les situations que les règles
rendent impossibles : héros mort alors que la partie continue, partie finie sans
vainqueur, phase ou joueur actif inconnus, vie au-dessus du plafond, identifiant de
carte présent dans deux zones, statistique non numérique, force négative, plus de
terrains engagés que possédés, attaquant sélectionné absent du plateau.

En mode debug, ces erreurs sont signalées dans la console. Le mode debug s'active avec
`?debug` dans l'URL ou `SpellahoDebug.enable()` ; `SpellahoDebug.validate()` contrôle
l'état à tout moment, `SpellahoDebug.events` liste les derniers événements et
`SpellahoRendu.stats()` mesure l'efficacité du cache de rendu des cartes. En usage
normal, la console reste vide.
