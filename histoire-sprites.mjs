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

import { decodeSprite } from "./histoire-art.mjs?v=20260824-histoire-5";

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
  "..bccccccccccccc b",
  ".bcccccccccccccccb",
  "bbbbbbbbbbbbbbbbbb",
  "b33e3333b33333e33b",
  "b3e73333b33333e73b",
  "b3333333b3333333 b",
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

// Soldat d'armée, vu de profil. Il n'est JAMAIS dessiné avec ses couleurs :
// les scènes de bataille le teintent en aplat. Toute la lisibilité tient donc
// au vide autour de la forme — casque détaché des épaules, jambes écartées,
// lance qui dépasse. Une version plus compacte donnait, une fois teintée, un
// rectangle sombre où l'on ne distinguait aucune figure.
export const SOLDAT = S([
  "...00..0",
  "..0000.0",
  "...00..0",
  ".000000.",
  "00000000",
  "00000000",
  ".000000.",
  "..0..0..",
  "..0..0..",
  ".00..00."
]);

// Petite créature invoquée sur la table de taverne : la carte qui prend vie.
export const MINI_CREATURE = S([
  "..uu..",
  ".uvvu.",
  "uv00vu",
  "uvvvvu",
  ".uvvu.",
  "..uu.."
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
