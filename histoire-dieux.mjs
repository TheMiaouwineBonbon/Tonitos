// Identité canonique des six puissances d'Aetheria.
//
// Les noms, familles et titres viennent du catalogue Spellaho. Les six
// formes terrestres sont les sprites 16-bit fournis par le créateur. Aucun
// dieu n'est réinventé par la cinématique.

export const DIEUX_AETHERIA = Object.freeze([
  Object.freeze({
    id: "ulgod",
    nom: "ULGOD",
    titre: "DIEU DE L'ENFER",
    famille: "Rouge",
    asset: "dieuUlgod",
    source: "Ulgod Forme Terrestre 16-bits.png",
    detoure: true,
    couleurs: ["#ffed78", "#ff9a24", "#d83b18", "#5b1015"],
    effet: "fournaise",
    traits: ["cheveux de feu", "yeux incandescents", "toge blanche et or", "flamme à la main"]
  }),
  Object.freeze({
    id: "umi",
    nom: "UMI",
    titre: "DIEU DES OCEANS",
    famille: "Bleu",
    asset: "dieuUmi",
    source: "UMI Forme Terrestre 16-bits.png",
    detoure: true,
    couleurs: ["#dff7ff", "#54c8ff", "#2456b8", "#101f5a"],
    effet: "maree",
    traits: ["visage de requin", "laurier doré", "drapé bleu et blanc", "cicatrices"]
  }),
  Object.freeze({
    id: "aldia",
    nom: "ALDIA",
    titre: "DEESSE DE LUMIERE",
    famille: "Blanc",
    asset: "dieuAldia",
    source: "Aldia Forme Terrestre 16-bits.png",
    detoure: true,
    couleurs: ["#fffbe6", "#ffd76a", "#e69a2f", "#7d4a44"],
    effet: "lumiere",
    traits: ["couronne solaire", "chevelure dorée", "orbe de lumière", "robe blanche et or"]
  }),
  Object.freeze({
    id: "nilith",
    nom: "NILITH",
    titre: "DEESSE DES OMBRES",
    famille: "Noir",
    asset: "dieuNilith",
    source: "Nilith.png",
    detoure: true,
    couleurs: ["#fff8e8", "#f1c763", "#9d2534", "#130d1a"],
    effet: "eclipse",
    traits: ["chevelure argentée", "yeux rouges", "éventail doré", "robe blanche et or"]
  }),
  Object.freeze({
    id: "rena",
    nom: "RENA",
    titre: "DEESSE DE LA NATURE",
    famille: "Vert",
    asset: "dieuRena",
    source: "Rena Forme Terrestre 16-bits.png",
    detoure: true,
    couleurs: ["#f1f6c8", "#79c85b", "#287249", "#34204f"],
    effet: "floraison",
    traits: ["chevelure verte", "yeux violets", "sceptre végétal", "lauriers dorés"]
  }),
  Object.freeze({
    id: "bhaal",
    nom: "BHAAL",
    titre: "DIEU DE LA MORT",
    famille: "Noir",
    asset: "dieuBhaal",
    source: "Bhaal Forme Terrestre 16-bits.png",
    detoure: true,
    couleurs: ["#d8cfdd", "#7c668e", "#392f49", "#090b12"],
    effet: "mort",
    traits: ["longs cheveux noirs", "robe noire brodée d'or", "laurier funéraire", "médaillon solaire"]
  })
]);

export const DIEUX_PAR_ID = Object.freeze(
  Object.fromEntries(DIEUX_AETHERIA.map((dieu) => [dieu.id, dieu]))
);
