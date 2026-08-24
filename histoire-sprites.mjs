// Sprites de la cinématique, écrits pixel par pixel.
//
// Chaque grille est un tableau de chaînes : un caractère = un pixel, la clé
// renvoie à la palette de `histoire-art.mjs`, et `.` laisse transparent.
// C'est long à écrire, mais c'est la seule façon d'obtenir des silhouettes
// réellement lisibles à 16 pixels de haut — une forme générée
// automatiquement donne toujours une bouillie.
//
// Règle de composition tenue partout : un contour sombre (0/1), deux valeurs
// de corps, un point de lumière. C'est ce triplet qui fait « 16 bits » plutôt
// que « aplat coloré ».

import { decodeSprite } from "./histoire-art.mjs?v=20260824-aetheria-6";

const S = (lignes) => decodeSprite(lignes);

// --- Héros ----------------------------------------------------------------

export const CHEVALIER = S([
  "....yyyy....",
  "...yzzzzy...",
  "...y0yy0y...",
  "...yyyyyy...",
  "..wwyyyywww.",
  ".ewwwyywwwe.",
  ".ewwwwwwwwe.",
  "..wwwwwwww..",
  "..wxwwwwxw..",
  "..wxwwwwxw..",
  "...wwwwww...",
  "...ww..ww...",
  "...ww..ww...",
  "..www..www..",
  "..yyy..yyy.."
]);

export const MAGE = S([
  "....uuu.....",
  "...uvvvu....",
  "..uvvvvvu...",
  "....6666....",
  "....60706...",
  "....666.....",
  "..tttttttt..",
  ".tuuttttuut.",
  ".tuuuttuuut.",
  "..tuuuuuut..",
  "..ttuuuutt..",
  "...tttttt...",
  "...tt..tt...",
  "..ttt..ttt..",
  "..666..666.."
]);

export const AVENTURIER = S([
  "....bbbb....",
  "...bcccbb...",
  "...c0cc0c...",
  "...cccccc...",
  "..bbccccbb..",
  ".hbbbccbbbh.",
  ".hbbbbbbbbh.",
  "..bbbbbbbb..",
  "..bcbbbbcb..",
  "..bcbbbbcb..",
  "...bbbbbb...",
  "...ab..ba...",
  "...ab..ba...",
  "..aab..baa..",
  "..ccc..ccc.."
]);

// Personnage-joueur vu de dos dans le dernier plan. Sa silhouette reprend
// les signes très lisibles de la référence fournie — large chapeau de paille
// cerclé de rouge, cheveux noirs, veste écarlate et pantalon bleu — sans
// importer une grande image moderne dans le canvas. Le sprite reste donc
// parfaitement net à l'échelle entière et cohérent avec le reste du prologue.
export const JOUEUR_DOS = S([
  ".......dddddd.......",
  ".....ddeeeeeedd.....",
  "....deeeeeeeeeed....",
  "...dppppppppppppd...",
  ".ddeeeeeeeeeeeeeedd.",
  "ddeeeeeeeeeeeeeeeedd",
  ".dddddddddddddddddd.",
  ".....0000000000.....",
  "....000000000000....",
  "....000000000000....",
  ".....0000000000.....",
  "......0cccccc0......",
  "......0c6666c0......",
  "....pp00000000pp....",
  "...pppppppppppppp...",
  "..pppppppppppppppp..",
  ".pppppppppppppppppp.",
  ".pppp0pppppppp0pppp.",
  "..ppp0pppppppp0ppp..",
  "...pp0pppppppp0pp...",
  "....0dddddddddd0....",
  "....0deeeeeeeed0....",
  "....0llllllllll0....",
  "...0llllllllllll0...",
  "...0llll0000llll0...",
  "..0llll0....0llll0..",
  "..0llll0....0llll0..",
  ".0bbbb0......0bbbb0.",
  ".000000......000000."
]);

export const GUERRIER = S([
  "...ppppp....",
  "..pqqqqqp...",
  "..p0qqq0p...",
  "..pqqqqqp...",
  ".oppqqqppo..",
  "opppqqqpppo.",
  "opppppppppo.",
  ".ppppppppp..",
  ".pqpppppqp..",
  ".pqpppppqp..",
  "..ppppppp...",
  "..op...po...",
  "..op...po...",
  ".oop...poo..",
  ".qqq...qqq.."
]);

export const INVENTEUR = S([
  "....xxxx....",
  "...xyyyyx...",
  "...x0yy0x...",
  "...xeyyex...",
  "..ddxyyxdd..",
  ".dxxxyyxxxd.",
  ".dxxxxxxxxd.",
  "..xxexxexx..",
  "..xxxxxxxx..",
  "..xexxxxex..",
  "...xxxxxx...",
  "...xw..wx...",
  "...xw..wx...",
  "..dxw..wxd..",
  "..yyy..yyy.."
]);

// --- Monstres -------------------------------------------------------------

export const DRAGON = S([
  ".......pp.......pp......",
  "......pqqp.....pqqp.....",
  ".....pqqqqp...pqqqqp....",
  "....pqqqqqqp.pqqqqqqp...",
  "...pqqqqqqqqpqqqqqqqqp..",
  "..pqqqqqqqqqqqqqqqqqqqp.",
  ".ppqqqqqqqqqqqqqqqqqqqpp",
  "op.pqqqqqqqqqqqqqqqqp.po",
  "o...pppqqqqqqqqqqppp...o",
  ".....ppqqqqqqqqqqpp.....",
  "...ppqqqqqqqqqqqqqqpp...",
  "..pqqqe00eqqe00eqqqqqp..",
  "..pqqqqqqqqqqqqqqqqqqp..",
  "...pqqrqqqqqqqqqqrqqp...",
  "....ppqqqqqqqqqqqqpp....",
  ".....oppqqqqqqqqppo.....",
  ".......ooppppppoo.......",
  "........o......o........"
]);

export const DEMON = S([
  "..o..........o..",
  ".oso........oso.",
  ".ost........tso.",
  "..sttt....ttts..",
  "...stttttttts...",
  "..sttqqttqqtts..",
  "..sttq00tq00ts..",
  "..stttttttttts..",
  "..sttqqqqqqtts..",
  "...sttttttts....",
  "..ttsttttttstt..",
  ".tt..stttts..tt.",
  "tt....stts....tt",
  ".......ss.......",
  "......s..s......",
  ".....ss..ss....."
]);

export const MORTVIVANT = S([
  "....yyyy....",
  "...y7777y...",
  "...y0yy0y...",
  "...y7777y...",
  "....y77y....",
  "....yyyy....",
  "..gy7777yg..",
  ".gyy7777yyg.",
  ".gy.7777.yg.",
  "..y.7..7.y..",
  "....7777....",
  "....y..y....",
  "....y..y....",
  "...gy..yg...",
  "...77..77..."
]);

export const ROBOT = S([
  "...wwwwww...",
  "..wxxxxxxw..",
  "..wxmmmmxw..",
  "..wxm00mxw..",
  "..wxmmmmxw..",
  "..wxxxxxxw..",
  ".wwwwwwwwww.",
  "wxwxxxxxxwxw",
  "wxwxxmmxxwxw",
  "wxwxxmmxxwxw",
  ".wwxxxxxxww.",
  "...wxxxxw...",
  "...wx..xw...",
  "..wwx..xww..",
  "..yyy..yyy.."
]);

export const ELEMENTAIRE = S([
  "....uuuu....",
  "...uvvvvu...",
  "..uvvzzvvu..",
  "..uvz00zvu..",
  ".uvvzzzzvvu.",
  ".uvvvvvvvvu.",
  "uvvvvvvvvvvu",
  "uvvvuuuuvvvu",
  ".uvvu..uvvu.",
  ".uvu....uvu.",
  "..uu....uu..",
  "...u....u...",
  "....u..u....",
  "....uuuu....",
  ".....uu....."
]);

export const CREATURE_MARINE = S([
  ".....nnnn.....",
  "...nnmmmmnn...",
  "..nmmmmmmmmn..",
  "..nmm0mm0mmn..",
  "..nmmmmmmmmn..",
  "..nmmnnnnmmn..",
  "...nmmmmmmn...",
  "..lnmmmmmmnl..",
  ".l.nmmmmmmn.l.",
  "l..lnmmmmnl..l",
  ".l..l.nn.l..l.",
  "..l.l....l.l..",
  "...l.l..l.l...",
  "....l.ll.l....",
  ".....l..l....."
]);

export const ORC = S([
  "...hhhhhh...",
  "..hiiiiiih..",
  "..hi0ii0ih..",
  "..hiiiiiih..",
  "..hi7ii7ih..",
  "...hiiiih...",
  "..bhhiihhb..",
  ".bhhhiihhhb.",
  ".bhhhhhhhhb.",
  "..hihhhhih..",
  "..hihhhhih..",
  "...hhhhhh...",
  "...hb..bh...",
  "..hhb..bhh..",
  "..iii..iii.."
]);

export const BETE = S([
  "..............",
  "...cc....cc...",
  "..cbbc..cbbc..",
  ".cbbbbccbbbbc.",
  ".cbb0bbbb0bbc.",
  ".cbbbbccbbbbc.",
  ".cbbb7ee7bbbc.",
  "..cbbbbbbbbc..",
  "cccbbbbbbbbccc",
  "cbbbbbbbbbbbbc",
  ".cbbbbbbbbbbc.",
  "..cbb.cc.bbc..",
  "..ab...ab.ba..",
  "..ab...ab.ba..",
  "..cc...cc.cc.."
]);

// --- Décor et objets ------------------------------------------------------

export const CHATEAU = S([
  "..e....e....e...",
  ".333..333..333..",
  ".333..333..333..",
  ".33333333333333.",
  ".33333333333333.",
  ".34333e33e33343.",
  ".33333333333333.",
  ".33e3333333e333.",
  ".33333333333333.",
  ".3333333e333333.",
  ".333333bbb33333.",
  ".333333bab33333.",
  ".333333bab33333.",
  "33333333a333333."
]);

export const TAVERNE = S([
  "....bbbbbbbbbb....",
  "...bcccccccccccb..",
  "..bccccccccccccccb",
  ".bcccccccccccccccb",
  "bbbbbbbbbbbbbbbbbb",
  "b33e3333b33333e33b",
  "b3e73333b33333e73b",
  "b3333333b33333333b",
  "bbbbbbbbbbbbbbbbbb",
  "b3e733bbbbbb33e73b",
  "b3333bbdddbb33333b",
  "b3333bdrrrdb33333b",
  "b3333bdrrrdb33333b",
  "baaaabddbddbaaaaab"
]);

export const CHOPE = S([
  "..dddd..",
  ".d7777d.",
  ".d7777dd",
  "dcccccdd",
  "dcccccd.",
  "dcccccd.",
  ".dcccd..",
  "..ddd..."
]);

export const LIVRE = S([
  "..bbbbbbbbbb..",
  ".b6666666666b.",
  "b666666666666b",
  "b666bb66bb666b",
  "b666666666666b",
  "b66bbb66bbb66b",
  "b666666666666b",
  "b666bb66bb666b",
  "b666666666666b",
  ".b6666666666b.",
  "..bbbbbbbbbb.."
]);

export const DECK = S([
  "..dddddddd..",
  ".d11111111d.",
  "d1uuuuuuuu1d",
  "d1u1111111u1",
  "d1u1uuuuu1u1",
  "d11uuuuuuu11",
  ".d11111111d.",
  "..dddddddd.."
]);

// --- Silhouettes divines --------------------------------------------------
// Volontairement sans visage : les dieux d'Aetheria n'ont pas de design
// arrêté dans le jeu, et une silhouette raconte davantage qu'un portrait
// improvisé qui deviendrait faux plus tard.

export const DIEU_SILHOUETTE = S([
  ".......ss.......",
  "......ssss......",
  ".....ssssss.....",
  "....ss.ss.ss....",
  "...sssssssss....",
  "..sss.ssss.sss..",
  ".sssssssssssss..",
  "sssssssssssssss.",
  ".sssssssssssss..",
  "..sssssssssss...",
  "...sss...sss....",
  "..sss.....sss...",
  ".sss.......sss..",
  "sss.........sss."
]);

export const MAIN_DIVINE = S([
  "..s..s..s..s..",
  ".ss.ss.ss.ss..",
  ".ss.ss.ss.ss..",
  ".sssssssssss..",
  "ssssssssssss..",
  "sssssssssssss.",
  "sssssssssssss.",
  ".sssssssssss..",
  "..sssssssss...",
  "...sssssss....",
  "....sss.......",
  "....sss.......",
  "....sss......."
]);

export const OEIL_DIVIN = S([
  "....zzzzzz....",
  "..zzffffffzz..",
  ".zffffffffffz.",
  "zffffeeeeffffz",
  "zfffe0000efffz",
  "zffe000000effz",
  "zfffe0000efffz",
  "zffffeeeeffffz",
  ".zffffffffffz.",
  "..zzffffffzz..",
  "....zzzzzz...."
]);

// --- Sprites de foule -----------------------------------------------------
// Silhouettes de 6 pixels de haut : c'est la taille juste pour peupler une
// taverne ou une armée sans coûter un sprite complet par figurant.

export const FIGURANT = S([
  ".00.",
  ".00.",
  "0000",
  "0000",
  "0000",
  "0..0"
]);

// Combattants d'armée vus de trois quarts. Les anciennes silhouettes étaient
// entièrement recolorées en aplat puis agrandies trois fois : casque, torse et
// jambes fusionnaient en un gros bonhomme rectangulaire. Ces deux variantes
// gardent leurs matériaux — acier, peau, tunique, cuir, or — et séparent
// clairement bouclier, visage, lance et appuis.
export const SOLDAT_AZUR = S([
  "...........x.",
  ".....www...x.",
  "....wyyw...x.",
  "....w660...x.",
  ".....00....x.",
  "..www0kl0..x.",
  ".wxyw0kll0.x.",
  ".wxyw0kll0xx.",
  ".wxyw0kll0.x.",
  "..www0kdd0.x.",
  ".....0dd0..x.",
  "....0k..k0.x.",
  "....0k..k0.x.",
  "...00....00x.",
  "..000...000.."
]);

export const SOLDAT_CARMIN = S([
  "...........x.",
  ".....www...x.",
  "....wyyw...x.",
  "....w660...x.",
  ".....00....x.",
  "..www0op0..x.",
  ".wxyw0opp0.x.",
  ".wxyw0opp0xx.",
  ".wxyw0opp0.x.",
  "..www0odd0.x.",
  ".....0dd0..x.",
  "....0o..o0.x.",
  "....0o..o0.x.",
  "...00....00x.",
  "..000...000.."
]);

// Les rangs de la Guerre des Cieux ne sont pas des clones. Ces silhouettes
// partagent la même hauteur que les soldats ci-dessus, mais leur arme et leur
// posture restent identifiables même à l'échelle 1 : épée levée, longue
// pique, ou étendard. Les variantes azur et carmin conservent chacune leurs
// couleurs, sans passer par une teinte uniforme qui écraserait les détails.
export const EPEISTE_AZUR = S([
  "..x..........",
  "...x..www....",
  "....xwyyw....",
  ".....w660....",
  "......00.....",
  "..www0kl0.x..",
  ".wxyw0kll0x..",
  ".wxyw0kll0x..",
  ".wxyw0kld0x..",
  "..www0kdd0x..",
  ".....0dd0....",
  "....0k..k0...",
  "...0k....k0..",
  "...00....00..",
  "..000....000."
]);

export const EPEISTE_CARMIN = S([
  "..x..........",
  "...x..www....",
  "....xwyyw....",
  ".....w660....",
  "......00.....",
  "..www0op0.x..",
  ".wxyw0opp0x..",
  ".wxyw0opp0x..",
  ".wxyw0opd0x..",
  "..www0odd0x..",
  ".....0dd0....",
  "....0o..o0...",
  "...0o....o0..",
  "...00....00..",
  "..000....000."
]);

export const LANCIER_AZUR = S([
  "x............",
  "x.....www....",
  "x....wyyw....",
  "x....w660....",
  "x.....00.....",
  "x...00kl0....",
  "x..0x0kll0...",
  "x..0x0kll0...",
  "x..0x0kld0...",
  "x...00kdd0...",
  "x.....0dd0...",
  "x....0k..k0..",
  "x...0k....k0.",
  "x...00....00.",
  "...000....000"
]);

export const LANCIER_CARMIN = S([
  "x............",
  "x.....www....",
  "x....wyyw....",
  "x....w660....",
  "x.....00.....",
  "x...00op0....",
  "x..0x0opp0...",
  "x..0x0opp0...",
  "x..0x0opd0...",
  "x...00odd0...",
  "x.....0dd0...",
  "x....0o..o0..",
  "x...0o....o0.",
  "x...00....00.",
  "...000....000"
]);

export const PORTE_ETENDARD_AZUR = S([
  "x.kkkkk......",
  "x.kklnnkk....",
  "x.kkknkk.....",
  "x.kkkk.......",
  "x.....www....",
  "x....wyyw....",
  "x....w660....",
  "x.....00.....",
  "x...00kl0....",
  "x..0x0kll0...",
  "x..0x0kdd0...",
  "x....0d..d0..",
  "x...0k....k0.",
  "x...00....00.",
  "...000....000"
]);

export const PORTE_ETENDARD_CARMIN = S([
  "x.ooooo......",
  "x.oorrroo....",
  "x.oorroo.....",
  "x.oooo.......",
  "x.....www....",
  "x....wyyw....",
  "x....w660....",
  "x.....00.....",
  "x...00op0....",
  "x..0x0opp0...",
  "x..0x0odd0...",
  "x....0d..d0..",
  "x...0o....o0.",
  "x...00....00.",
  "...000....000"
]);

export const SOLDAT_LOURD_AZUR = S([
  "....wwwww....",
  "...wxyyyxw...",
  "...wy666yw...",
  "....w000w....",
  ".wwww0kl0www.",
  "wxyyw0kllwxyw",
  "wxyyw0kllwxyw",
  "wxyyw0kddwxyw",
  ".wwww0kdd0www",
  "....00dd00...",
  "...0kk00kk0..",
  "..0kk0..0kk0.",
  "..0k0....0k0.",
  "..00......00.",
  ".000......000"
]);

export const SOLDAT_LOURD_CARMIN = S([
  "....wwwww....",
  "...wxyyyxw...",
  "...wy666yw...",
  "....w000w....",
  ".wwww0op0www.",
  "wxyyw0oppwxyw",
  "wxyyw0oppwxyw",
  "wxyyw0oddwxyw",
  ".wwww0odd0www",
  "....00dd00...",
  "...0oo00oo0..",
  "..0oo0..0oo0.",
  "..0o0....0o0.",
  "..00......00.",
  ".000......000"
]);

// Petite créature invoquée sur la table de taverne : la carte qui prend vie.
// La première version était un disque violet de six pixels, donc un blob sans
// silhouette. Ce diablotin possède maintenant cornes, oreilles, deux yeux,
// museau, pattes et queue ; ses quatre valeurs brunes restent lisibles sur le
// tapis vert même à l'échelle 2.
export const MINI_CREATURE = S([
  "a.........a..",
  "0a.......a0..",
  ".0acccccca0..",
  "..0cddddc0.a.",
  ".0c0e66e0c0a0",
  "0acccddccca0.",
  ".0cc0cc0cc0..",
  "..0cccccc0...",
  "..0b0..0b0...",
  ".00b0..0b00.."
]);

// --- Clients de taverne ---------------------------------------------------
// De VRAIS sprites assis. Prendre un personnage debout et le cacher derrière
// une table donne toujours la même impression : des gens plantés dans le
// meuble. Ici les cuisses sont horizontales, les mollets tombent, le buste
// est posé dessus et les avant-bras reposent sur le plateau.
//
// Ils sont vus de trois quarts dos ou de profil selon leur place autour de la
// table, et mesurent 26 px assis pour 46 px debout — un humain assis perd
// environ le tiers de sa hauteur.

// Joueur assis de dos, au premier plan. C'est lui qu'on voit poser sa carte.
export const CLIENT_DOS = S([
  "....000000....",
  "...0cccccc0...",
  "..0ccddddcc0..",
  "..0cddddddc0..",
  "..0ccddddcc0..",
  "...0cccccc0...",
  "....000000....",
  "...00pppp00...",
  "..0ppqppqpp0..",
  ".0pppppppppp0.",
  "0pp0pppppp0pp0",
  "0660pppppp0660",
  "0660ppddpp0660",
  ".000pppppp000.",
  "...0pp00pp0...",
  "...0pp00pp0...",
  "..0000..0000..",
  "..0aa0..0aa0.."
]);

// Client assis de profil, tourné vers la gauche. Le bras avant tient une chope.
export const CLIENT_PROFIL = S([
  "....0000......",
  "...0cccc0.....",
  "..0cc66c00....",
  "..0c60760c0...",
  "..0c6666c0....",
  "...0c66c0.....",
  "....0000......",
  "...00hhhh00...",
  "..0hihhhhih0..",
  ".0h6hhhhhh6h0.",
  ".0h6hhhhhh6h0.",
  "..0hhhhhhhh0..",
  "...0hhhhhh0...",
  "...0hhddhh0...",
  "...0hh00hh0...",
  "..00aa00aa00..",
  "..0aaa00aaa0..",
  ".............."
]);

// Client de face. Les scènes utilisaient partout le profil à un seul œil,
// même quand le personnage regardait la caméra : à distance, toute la salle
// semblait peuplée de cyclopes. Ce modèle frontal conserve deux yeux, un nez,
// deux oreilles et des appuis assis bien séparés.
export const CLIENT_FACE = S([
  "....000000....",
  "...0cccccc0...",
  "..0cc6666cc0..",
  ".0c66066066c0.",
  ".0c66676666c0.",
  "..0c666666c0..",
  "...0cccccc0...",
  "....000000....",
  "..00hhhhhh00..",
  ".0h6hihih6h0..",
  "0h6hhhhhhhh6h0",
  ".0hhhhhhhhhh0.",
  "..0hhhddhhh0..",
  "...0hh00hh0...",
  "..00hh00hh00..",
  "..0aaa00aaa0..",
  "..0000..0000..",
  ".............."
]);

// Dyklanne assis à sa table. Un sprite de même résolution que les autres PNJ
// remplace le grand portrait détaillé collé dans l'angle de la taverne.
export const DYKLANNE_ASSIS = S([
  "..00yyyy00..",
  ".0yyddddyy0.",
  "0yddddddddy0",
  "0d0e6006e0d0",
  "0dyy6666yyd0",
  ".0d6dddd6d0.",
  "..0dddddd0..",
  ".00dcdccd00.",
  "0c6cccccc6c0",
  "0ccccddddcc0",
  ".0cccddccc0.",
  "..0cc00cc0..",
  ".00bb00bb00.",
  ".0bbb00bbb0."
]);

// Tavernier debout derrière son comptoir, torchon sur l'épaule.
export const TAVERNIER = S([
  "....000000....",
  "...0cccccc0...",
  "..0c666666c0..",
  "..0c606660c0..",
  "..0c666666c0..",
  "...0c666c0....",
  "...0cccccc0...",
  "....000000....",
  "..00oooooo00..",
  ".0o6oo77oo6o0.",
  ".0o6o7777o6o0.",
  "..0o777777o0..",
  "..0o777777o0..",
  "..0o77dd77o0..",
  "...0o0..0o0...",
  "...0b0..0b0...",
  "..00b0..0b00..",
  "..000....000.."
]);

// Apprentis de l'académie. Même unité anatomique que les clients de la
// taverne, mais silhouettes et vêtements propres : robe courte, cape,
// ceinture, bras et jambes restent séparés à l'échelle 2.
export const ETUDIANT_BLEU = S([
  "....0000....",
  "...0bbbb0...",
  "..0bb66bb0..",
  "..0b6060b0..",
  "..0b6666b0..",
  "...0b66b0...",
  "....0000....",
  "...00mm00...",
  "..0mnddnm0..",
  ".0m6mmmm6m0.",
  ".0m6mmmm6m0.",
  "..0mmmmmm0..",
  "..0mmddmm0..",
  "...0m00m0...",
  "...0m00m0...",
  "..00m..m00..",
  "..0bb..bb0..",
  "..000..000.."
]);

export const ETUDIANT_VIOLET = S([
  "....0000....",
  "...0tttt0...",
  "..0tt66tt0..",
  "..0t6060t0..",
  "..0t6666t0..",
  "...0t66t0...",
  "....0000....",
  "...00uu00...",
  "..0uvddvu0..",
  ".0u6uuuu6u0.",
  ".0u6uuuu6u0.",
  "..0uuuuuu0..",
  "..0uudduu0..",
  "...0u00u0...",
  "...0u00u0...",
  "..00u..u00..",
  "..0tt..tt0..",
  "..000..000.."
]);

export const PROFESSEUR = S([
  "....0yy0....",
  "...0yyyy0...",
  "..0y6666y0..",
  "..0y6060y0..",
  "..0y6666y0..",
  "...0y66y0...",
  "....0000....",
  "..00tttt00..",
  ".0tuv77vut0.",
  "0t6uuuuuu6t0",
  "0t6tuuuutu60",
  ".0ttuuuutt0.",
  "..0tteett0..",
  "..0tt00tt0..",
  "..0tt00tt0..",
  ".00tt..tt00.",
  ".0yy0..0yy0.",
  ".000....000."
]);

// Nobles du palais : cols hauts, manches dorées et couleurs royales. Ils ne
// réemploient donc plus les blobs verts de l'académie.
export const NOBLE_ROUGE = S([
  "....0dd0....",
  "...0dddd0...",
  "..0dd66dd0..",
  "..0d6060d0..",
  "..0d6666d0..",
  "...0d66d0...",
  "....0ee0....",
  "..00oooo00..",
  ".0oedooedo0.",
  "0o6oooooo6o0",
  "0e6ooeeoo6e0",
  ".0oooooooo0.",
  "..0ooddoo0..",
  "..0oo00oo0..",
  "..0oo00oo0..",
  ".00oo..oo00.",
  ".0dd0..0dd0.",
  ".000....000."
]);

export const NOBLE_BLEU = S([
  "....0ee0....",
  "...0eeee0...",
  "..0ee66ee0..",
  "..0e6060e0..",
  "..0e6666e0..",
  "...0e66e0...",
  "....0ee0....",
  "..00llll00..",
  ".0leddddel0.",
  "0l6llllll6l0",
  "0e6lleell6e0",
  ".0llllllll0.",
  "..0llddll0..",
  "..0ll00ll0..",
  "..0ll00ll0..",
  ".00ll..ll00.",
  ".0ee0..0ee0.",
  ".000....000."
]);

export const GARDE_ROYAL = S([
  "....0ee0....",
  "...0eyye0...",
  "..0ey77ye0..",
  "..0e7070e0..",
  "..0e7777e0..",
  "...0e77e0...",
  "....0000....",
  "..00llll00..",
  ".0lxlyylxl0.",
  "0l6llllll6l0",
  "0ldlllllldl0",
  ".0llllllll0.",
  "..0llddll0..",
  "..0ll00ll0..",
  "..0ll00ll0..",
  ".00ll..ll00.",
  ".0xx0..0xx0.",
  ".000....000."
]);

// Enfant qui regarde la partie, debout à côté de la table.
export const ENFANT = S([
  "..0000..",
  ".0cccc0.",
  "0c6666c0",
  "0c6060c0",
  "0c6666c0",
  ".0c66c0.",
  ".0iiii0.",
  "0iiiiii0",
  "0i0ii0i0",
  "0iiiiii0",
  "06600660",
  "06600660",
  ".0i00i0.",
  ".0i00i0.",
  ".00..00."
]);


// --- Regroupements --------------------------------------------------------
// La cinématique les parcourt : l'ordre est celui de l'apparition à l'écran.

export const MONSTRES = Object.freeze([
  { sprite: DRAGON, nom: "Dragon", teinte: "p", echelle: 2 },
  { sprite: DEMON, nom: "Démon", teinte: "t", echelle: 3 },
  { sprite: MORTVIVANT, nom: "Mort-vivant", teinte: "5", echelle: 3 },
  { sprite: ROBOT, nom: "Robot antique", teinte: "x", echelle: 3 },
  { sprite: ELEMENTAIRE, nom: "Élémentaire", teinte: "u", echelle: 3 },
  { sprite: CREATURE_MARINE, nom: "Terreur des mers", teinte: "m", echelle: 3 },
  { sprite: ORC, nom: "Orc", teinte: "h", echelle: 3 },
  { sprite: BETE, nom: "Bête", teinte: "c", echelle: 3 }
]);

export const HEROS = Object.freeze([
  { sprite: CHEVALIER, nom: "Chevalier", echelle: 3 },
  { sprite: MAGE, nom: "Mage", echelle: 3 },
  { sprite: AVENTURIER, nom: "Aventurier", echelle: 3 },
  { sprite: GUERRIER, nom: "Guerrier", echelle: 3 },
  { sprite: INVENTEUR, nom: "Inventeur", echelle: 3 }
]);
