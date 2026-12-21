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

import { decodeSprite } from "./histoire-art.mjs";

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
  "..................",
  "..................",
  "......bcccbb......",
  ".....bbbbbbbb.....",
  ".....bb7666bb.....",
  ".....bb0660bb.....",
  ".....6776d6bb.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....bc666cbb.....",
  "...bbbddcccbbbb...",
  "...cbbddcccbbcb...",
  "...cbbddcccbbcb...",
  "...cbbddcccbbcb...",
  "...cbbddcccbbcb...",
  "...cbbddcccbbbb...",
  "...bbbddcccbbbb...",
  "...66aaaddaaa66...",
  "...66aaaddaaa66...",
  ".....bbbbbbbb.....",
  ".....cbb..cbb.....",
  ".....cbb..cbb.....",
  ".....cbb..cbb.....",
  ".....cbb..cbb.....",
  ".....cbb..cbb.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Combattants d'armée vus de trois quarts. Les anciennes silhouettes étaient
// entièrement recolorées en aplat puis agrandies trois fois : casque, torse et
// jambes fusionnaient en un gros bonhomme rectangulaire. Ces deux variantes
// gardent leurs matériaux — acier, peau, tunique, cuir, or — et séparent
// clairement bouclier, visage, lance et appuis.
export const SOLDAT_AZUR = S([
  "..................",
  "......yzzyyy......",
  ".....xyzzyyyx.....",
  ".....xxzzxxxx.....",
  ".....xxxxxxxx.....",
  ".....xx0y000x.....",
  ".....xx76d6xx.....",
  ".....xx66d6xx.....",
  "......66bbb6......",
  ".......666........",
  ".....kl666lkk.....",
  "...kkknnlllkkkk...",
  ".wwwwwnnlllkklk...",
  ".wyxxwnnlllkklk...",
  ".wyxxwnnlllkklk...",
  ".wylxwnnlllkklk...",
  ".wylxwnnlllkkkk...",
  ".wylxwnnlllkkkk...",
  ".wxxxwaaddaaa66...",
  ".wwwwwaaddaaa66...",
  ".....kkkkkkkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const SOLDAT_CARMIN = S([
  "..................",
  "......yzzyyy......",
  ".....xyzzyyyx.....",
  ".....xxzzxxxx.....",
  ".....xxxxxxxx.....",
  ".....xx0y000x.....",
  ".....xx76d6xx.....",
  ".....xx66d6xx.....",
  "......66bbb6......",
  ".......666........",
  ".....op666poo.....",
  "...ooorrpppoooo...",
  ".wwwwwrrpppoopo...",
  ".wyxxwrrpppoopo...",
  ".wyxxwrrpppoopo...",
  ".wypxwrrpppoopo...",
  ".wypxwrrpppoooo...",
  ".wypxwrrpppoooo...",
  ".wxxxwaaddaaa66...",
  ".wwwwwaaddaaa66...",
  ".....oooooooo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Les rangs de la Guerre des Cieux ne sont pas des clones. Ces silhouettes
// partagent la même hauteur que les soldats ci-dessus, mais leur arme et leur
// posture restent identifiables même à l'échelle 1 : épée levée, longue
// pique, ou étendard. Les variantes azur et carmin conservent chacune leurs
// couleurs, sans passer par une teinte uniforme qui écraserait les détails.
export const EPEISTE_AZUR = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....kl666lkk..x..",
  "...kkknnlllkkkkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkkl66..",
  "...lkknnlllkkk66..",
  "...kkknnlllkkkkx..",
  "...66aaaddaaa66x..",
  "...66aaaddaaa66x..",
  ".....kkkkkkkk..x..",
  ".....lkk..lkk..x..",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const EPEISTE_CARMIN = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....op666poo..x..",
  "...ooorrpppoooox..",
  "...poorrpppoopox..",
  "...poorrpppoopox..",
  "...poorrpppoopox..",
  "...poorrpppoop66..",
  "...poorrpppooo66..",
  "...ooorrpppoooox..",
  "...66aaaddaaa66x..",
  "...66aaaddaaa66x..",
  ".....oooooooo..x..",
  ".....poo..poo..x..",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const LANCIER_AZUR = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....kl666lkk..x..",
  "...kkknnlllkkkkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkklkx..",
  "...lkknnlllkkl66..",
  "...lkknnlllkkk66..",
  "...kkknnlllkkkkx..",
  "...66aaaddaaa66x..",
  "...66aaaddaaa66x..",
  ".....kkkkkkkk..x..",
  ".....lkk..lkk..x..",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const LANCIER_CARMIN = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....op666poo..x..",
  "...ooorrpppoooox..",
  "...poorrpppoopox..",
  "...poorrpppoopox..",
  "...poorrpppoopox..",
  "...poorrpppoop66..",
  "...poorrpppooo66..",
  "...ooorrpppoooox..",
  "...66aaaddaaa66x..",
  "...66aaaddaaa66x..",
  ".....oooooooo..x..",
  ".....poo..poo..x..",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const PORTE_ETENDARD_AZUR = S([
  ".c................",
  ".cnnnnnnnnnn......",
  ".ckkkkkkkkkkx.....",
  ".ckkkdddkkkkx.....",
  ".ckkkdddkkkkx.....",
  ".ckkkdddkkkkx.....",
  ".ckkkkkkkkkkx.....",
  ".ckkkkkkkkkkx.....",
  ".c....66bbb6......",
  ".c.....666........",
  ".c...kl666lkk.....",
  ".c.kkknnlllkkkk...",
  ".c.lkknnlllkklk...",
  ".c.lkknnlllkklk...",
  ".c.lkknnlllkklk...",
  ".c.lkknnlllkklk...",
  ".c.66knnlllkkkk...",
  ".c.66knnlllkkkk...",
  ".c.66aaaddaaa66...",
  ".c.66aaaddaaa66...",
  ".c...kkkkkkkk.....",
  ".c...lkk..lkk.....",
  ".c...lkk..lkk.....",
  ".c...lkk..lkk.....",
  ".c...lkk..lkk.....",
  ".c...lkk..lkk.....",
  ".c..ccca..ccca....",
  ".c..aaaa..aaaa....",
  ".c..aaaa..aaaa...."
]);

export const PORTE_ETENDARD_CARMIN = S([
  ".c................",
  ".crrrrrrrrrr......",
  ".coooooooooox.....",
  ".cooodddoooox.....",
  ".cooodddoooox.....",
  ".cooodddoooox.....",
  ".coooooooooox.....",
  ".coooooooooox.....",
  ".c....66bbb6......",
  ".c.....666........",
  ".c...op666poo.....",
  ".c.ooorrpppoooo...",
  ".c.poorrpppoopo...",
  ".c.poorrpppoopo...",
  ".c.poorrpppoopo...",
  ".c.poorrpppoopo...",
  ".c.66orrpppoooo...",
  ".c.66orrpppoooo...",
  ".c.66aaaddaaa66...",
  ".c.66aaaddaaa66...",
  ".c...oooooooo.....",
  ".c...poo..poo.....",
  ".c...poo..poo.....",
  ".c...poo..poo.....",
  ".c...poo..poo.....",
  ".c...poo..poo.....",
  ".c..ccca..ccca....",
  ".c..aaaa..aaaa....",
  ".c..aaaa..aaaa...."
]);

export const SOLDAT_LOURD_AZUR = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....kl666lkk..x..",
  "...kkknnlllkkkkx..",
  ".wwwwwnnlllkklkx..",
  ".wyxxwnnlllkklkx..",
  ".wyxxwnnlllkklkx..",
  ".wylxwnnlllkkl66..",
  ".wylxwnnlllkkk66..",
  ".wylxwnnlllkkkkx..",
  ".wxxxwaaddaaa66x..",
  ".wwwwwaaddaaa66x..",
  ".....kkkkkkkk..x..",
  ".....lkk..lkk..x..",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const SOLDAT_LOURD_CARMIN = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....op666poo..x..",
  "...ooorrpppoooox..",
  ".wwwwwrrpppoopox..",
  ".wyxxwrrpppoopox..",
  ".wyxxwrrpppoopox..",
  ".wypxwrrpppoop66..",
  ".wypxwrrpppooo66..",
  ".wypxwrrpppoooox..",
  ".wxxxwaaddaaa66x..",
  ".wwwwwaaddaaa66x..",
  ".....oooooooo..x..",
  ".....poo..poo..x..",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  ".....poo..poo.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Petite créature invoquée sur la table de taverne : la carte qui prend vie.
// La première version était un disque violet de six pixels, donc un blob sans
// silhouette. Ce diablotin possède maintenant cornes, oreilles, deux yeux,
// museau, pattes et queue ; ses quatre valeurs brunes restent lisibles sur le
// tapis vert même à l'échelle 2.
export const MINI_CREATURE = S([
  "0.........0",
  ".0.......0.",
  "..0ccccc0..",
  ".0cdddddc0.",
  "0c0e666e0c0",
  "0cccd0dccc0",
  ".0ccccccc0.",
  "..0b0.0b0..",
  ".00b...b00."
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
  "..................",
  "..................",
  "......cccccc......",
  ".....cccccccc.....",
  ".....cccccccc.....",
  ".....cccccccc.....",
  ".....6ccccccc.....",
  ".....6cccccc6.....",
  "......cccccc......",
  ".......cccc.......",
  ".....op666poo.....",
  "...oooqqpppoooo...",
  "...pooqqpppoopo...",
  "...pooqqpppoopo...",
  "...pooqqpppoopo...",
  "...pooqqpppoopo...",
  "...poaaaddaaaoo...",
  "...ooaaaddaaaoo...",
  "...6pppppooooo6...",
  "...6ppppp.oooo6...",
  "....ppppp.oooo....",
  "....oooo..poo.....",
  "....oooa..ccca....",
  "....oooa..aaaa....",
  "....oooa..aaaa...."
]);

// Client assis de profil, tourné vers la gauche. Le bras avant tient une chope.
export const CLIENT_PROFIL = S([
  "..................",
  "..................",
  "......acccaa......",
  ".....aaaaaaaa.....",
  ".....aaa666aa.....",
  ".....aaa660aa.....",
  ".....6aa6d6a6.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....lm666mll.....",
  "...lllnnmmmllll...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mlaaaddaaall...",
  "...llaaaddaaall...",
  "...6mmmmmlllll6...",
  "...6mmmmm.llll6...",
  "....mmmmm.llll....",
  "....llll..mll.....",
  "....llla..ccca....",
  "....llla..aaaa....",
  "....llla..aaaa...."
]);

// Client de face. Les scènes utilisaient partout le profil à un seul œil,
// même quand le personnage regardait la caméra : à distance, toute la salle
// semblait peuplée de cyclopes. Ce modèle frontal conserve deux yeux, un nez,
// deux oreilles et des appuis assis bien séparés.
export const CLIENT_FACE = S([
  "..................",
  "..................",
  "......bcccbb......",
  ".....bbbbbbbb.....",
  ".....bb7666bb.....",
  ".....bb0660bb.....",
  ".....6776d6bb.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....gh666hgg.....",
  "...gggiihhhgggg...",
  "...hggiihhhgghg...",
  "...hggiihhhgghg...",
  "...hggiihhhgghg...",
  "...hggiihhhgghg...",
  "...hgaaaddaaagg...",
  "...ggaaaddaaagg...",
  "...6hhhhhggggg6...",
  "...6hhhhh.gggg6...",
  "....hhhhh.gggg....",
  "....gggg..hgg.....",
  "....ggga..ccca....",
  "....ggga..aaaa....",
  "....ggga..aaaa...."
]);

// Dyklanne de Mirthodil, assis au comptoir.
//
// L'ancien sprite reprenait la grille des clients humains et peignait le
// visage en gris-bleu : à l'écran, il ne restait qu'une masse brune à deux
// gros yeux clairs, que l'on prenait pour un animal. Celui-ci suit sa carte —
// nain trapu, crâne chauve avec sa couronne de cheveux roux, large barbe
// rousse et tunique bordeaux. Deux lignes de moins que les humains : à
// échelle égale, il doit être PLUS COURT qu'eux, sinon rien ne le distingue.
export const DYKLANNE_ASSIS = S([
  "..................",
  "......bbbbbb......",
  ".....b666666b.....",
  ".....b677766b.....",
  "....bc666666cb....",
  "....bc606606cb....",
  "....bc666666cb....",
  "....bcc6776ccb....",
  "...bccccccccccb...",
  "...bccdccccdccb...",
  "....bccccccccb....",
  "...oppppppppppo...",
  "..oaapppppppppao..",
  "..op6pppppppp6po..",
  "..oppaaaaaaaappo..",
  "..opppppddpppppo..",
  "..oppppppppppppo..",
  "...ooppppppppoo...",
  "....oopp..ppoo....",
  "....oopp..ppoo....",
  "....bbaa..aabb....",
  "....baaa..aaab...."
]);

// Tavernier debout derrière son comptoir, torchon sur l'épaule.
export const TAVERNIER = S([
  "..................",
  "..................",
  "......bcccbb......",
  ".....bbbbbbbb.....",
  ".....bb7666bb.....",
  ".....bb0660bb.....",
  ".....6776d6bb.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....ao666oaa.....",
  "...aaap7777aaaa...",
  "...oaap7777aaoa...",
  "...oaap7777aaoa...",
  "...oaa776666aoa...",
  "...oaa776666aoa...",
  "...oaa776666aaa...",
  "...aaa776666aaa...",
  "...66a776666a66...",
  "...66a776666a66...",
  ".....a666666a.....",
  ".....oaa..oaa.....",
  ".....oaa..oaa.....",
  ".....oaa..oaa.....",
  ".....oaa..oaa.....",
  ".....oaa..oaa.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Apprentis de l'académie. Même unité anatomique que les clients de la
// taverne, mais silhouettes et vêtements propres : robe courte, cape,
// ceinture, bras et jambes restent séparés à l'échelle 2.
export const ETUDIANT_BLEU = S([
  "..................",
  "..................",
  "......bcccbb......",
  ".....bbbbbbbb.....",
  ".....bb7666bb.....",
  ".....bb0660bb.....",
  ".....6776d6bb.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....lm666mll.....",
  "...lllnnmmmllll...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mllnnmmmllml...",
  "...mllnnmmmllll...",
  "...lllnnmmmllll...",
  "...66aaaddaaa66...",
  "...66aaaddaaa66...",
  "....lmmllmmlll....",
  "....lmmllmmlll....",
  "....lmmllmmlll....",
  "....lmmllmmlll....",
  "....lmmllmmlll....",
  "....dddddddddd....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const ETUDIANT_VIOLET = S([
  "..................",
  "..................",
  "......acccaa......",
  ".....aaaaaaaa.....",
  ".....aa7666aa.....",
  ".....aa0660aa.....",
  ".....6776d6aa.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....tu666utt.....",
  "...tttvvuuutttt...",
  "...uttvvuuuttut...",
  "...uttvvuuuttut...",
  "...uttvvuuuttut...",
  "...uttvvuuuttut...",
  "...uttvvuuutttt...",
  "...tttvvuuutttt...",
  "...66aaaddaaa66...",
  "...66aaaddaaa66...",
  "....tuuttuuttt....",
  "....tuuttuuttt....",
  "....tuuttuuttt....",
  "....tuuttuuttt....",
  "....tuuttuuttt....",
  "....dddddddddd....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const PROFESSEUR = S([
  "..................",
  "..................",
  "......ycccyy......",
  ".....yyyyyyyy.....",
  ".....yy7666yy.....",
  ".....yy0660yy.....",
  ".....6776d6yy.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....kl666lkk.....",
  "...kkkmmlllkkkk...",
  "...lkkmmlllkklk...",
  "...lkkmmlllkklk...",
  "...lkkmmlllkklk...",
  "...lkkmmlllkklk...",
  "...lkkmmlllkkkk...",
  "...kkkmmlllkkkk...",
  "...66aaaddaaa66...",
  "...66aaaddaaa66...",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....dddddddddd....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Nobles du palais : cols hauts, manches dorées et couleurs royales. Ils ne
// réemploient donc plus les blobs verts de l'académie.
export const NOBLE_ROUGE = S([
  ".....e..e...e.....",
  ".....eddeddde.....",
  ".....dddqqddd.....",
  ".....cccccccc.....",
  ".....cc7666cc.....",
  ".....cc0660cc.....",
  ".....6776d6cc.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....dp666pod.....",
  "...oodqqpppodoo...",
  "...podqqpppodpo...",
  "...podqqpppodpo...",
  "...podqqpppodpo...",
  "...podqqpppodpo...",
  "...podqqpppodoo...",
  "...oodqqpppodoo...",
  "...66daaddaad66...",
  "...66aaaddaaa66...",
  "....oppooppooo....",
  "....oppooppooo....",
  "....oppooppooo....",
  "....oppooppooo....",
  "....oppooppooo....",
  "....dddddddddd....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const NOBLE_BLEU = S([
  ".....e..e...e.....",
  ".....eddeddde.....",
  ".....dddqqddd.....",
  ".....dddddddd.....",
  ".....dd7666dd.....",
  ".....dd0660dd.....",
  ".....6776d6dd.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....dl666lkd.....",
  "...kkdmmlllkdkk...",
  "...lkdmmlllkdlk...",
  "...lkdmmlllkdlk...",
  "...lkdmmlllkdlk...",
  "...lkdmmlllkdlk...",
  "...lkdmmlllkdkk...",
  "...kkdmmlllkdkk...",
  "...66daaddaad66...",
  "...66aaaddaaa66...",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....kllkkllkkk....",
  "....dddddddddd....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

export const GARDE_ROYAL = S([
  "..................",
  "......yzzyyy...y..",
  ".....xyzzyyyx..y..",
  ".....xxzzxxxx..y..",
  ".....xxxxxxxx..y..",
  ".....xx0y000x..y..",
  ".....xx76d6xx..y..",
  ".....xx66d6xx..x..",
  "......66bbb6..ddd.",
  ".......666.....x..",
  ".....kl666lkk..x..",
  "...kkkmmlllkkkkx..",
  ".wwwwwmmlllkklkx..",
  ".wyxxwmmlllkklkx..",
  ".wyxxwmmlllkklkx..",
  ".wylxwmmlllkkl66..",
  ".wylxwmmlllkkk66..",
  ".wylxwmmlllkkkkx..",
  ".wxxxwaaddaaa66x..",
  ".wwwwwaaddaaa66x..",
  ".....kkkkkkkk..x..",
  ".....lkk..lkk..x..",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  ".....lkk..lkk.....",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
]);

// Enfant qui regarde la partie, debout à côté de la table.
export const ENFANT = S([
  "..................",
  "..................",
  "......cccccc......",
  ".....cccccccc.....",
  ".....cc7666cc.....",
  ".....cc0660cc.....",
  ".....6776d6cc.....",
  ".....6666d666.....",
  "......66bbb6......",
  ".......666........",
  ".....hi666ihh.....",
  "...hhhjjiiihhhh...",
  "...ihhjjiiihhih...",
  "...ihaaaddaaaih...",
  "...ihaaaddaaaih...",
  "...ihhhhhhhhhih...",
  "...ihhhh..ihhhh...",
  "...hhhhh..ihhhh...",
  "...66ihh..ihh66...",
  "...66ihh..ihh66...",
  "....ccca..ccca....",
  "....aaaa..aaaa....",
  "....aaaa..aaaa...."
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

// Ce que devient la BÊTE quand la magie des dieux entre dans la chair.
// Même grille que `BETE`, ligne pour ligne : c'est cette correspondance
// exacte qui permet à la scène 6 de faire monter la corruption du sol vers
// la tête, rangée par rangée, au lieu de remplacer un sprite par un autre.
// Les oreilles deviennent des cornes, les yeux s'allument, une crête d'æther
// court le long du dos et les griffes rougeoient.
export const BETE_CORROMPUE = S([
  "..rr......rr..",
  "..ss......ss..",
  "..sstt..ttss..",
  ".sttttsstttts.",
  ".sttqttttqtts.",
  ".sttttsstttts.",
  ".sttt7qq7ttts.",
  "..sttttttttts.",
  "sssttttttttsss",
  "sttuttuuttutts",
  ".sttttuutttts.",
  "..stt.ss.tts..",
  "..st...st.ts..",
  "..st...st.ts..",
  "..qq...qq.qq.."
]);

export const HEROS = Object.freeze([
  { sprite: CHEVALIER, nom: "Chevalier", echelle: 3 },
  { sprite: MAGE, nom: "Mage", echelle: 3 },
  { sprite: AVENTURIER, nom: "Aventurier", echelle: 3 },
  { sprite: GUERRIER, nom: "Guerrier", echelle: 3 },
  { sprite: INVENTEUR, nom: "Inventeur", echelle: 3 }
]);

// Dyklanne porte sa chope à ses lèvres. Seul le côté droit change : bras
// levé, chope d'étain devant la barbe, mousse au sommet. Tout le reste est
// rigoureusement identique à la pose assise, sinon l'alternance des deux
// images ferait trembler le personnage entier à chaque gorgée.
export const DYKLANNE_BOIT = S([
  "..................",
  "......bbbbbb......",
  ".....b666666b.....",
  ".....b677766b.....",
  "....bc666666cb....",
  "....bc606606cb....",
  "....bc666666cb....",
  "....bcc677xffxx...",
  "....bcccccxyyxx...",
  "....bccdccxyzxx...",
  "....bccccxyyxx....",
  "...opppppppp66o...",
  "..oaapppppppppao..",
  "..op6ppppppppppo..",
  "..oppaaaaaaaappo..",
  "..opppppddpppppo..",
  "..oppppppppppppo..",
  "...ooppppppppoo...",
  "....oopp..ppoo....",
  "....oopp..ppoo....",
  "....bbaa..aabb....",
  "....baaa..aaab...."
]);

