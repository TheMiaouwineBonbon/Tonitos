// Les quatre héros d'Aetheria.
//
// Ce module ne dessine plus : il DÉCRIT. Les portraits sont désormais de
// véritables illustrations 16 bits, préparées par `tools/preparer-heros.mjs`
// (détourage, recadrage, réduction), et chargées comme assets.
//
// POURQUOI PAS DES SPRITES ÉCRITS À LA MAIN
// -----------------------------------------
// Une première version dessinait les quatre héros pixel par pixel, à 48 px de
// haut. Le résultat était honnête sur la silhouette et raté sur l'essentiel :
// on ne reconnaissait ni les lunettes rondes de Dyklanne, ni le masque
// d'acier de Connor, ni les tatouages de Daemon. À cette résolution, il n'y a
// pas la place. Les portraits fournis conservent tout cela, et restent
// cohérents entre eux — même palette, même traitement, même cadrage.
//
// Chaque entrée garde le lien vers sa CARTE : c'est ce qui permet à la scène
// de transformation de montrer la vraie carte du jeu derrière le héros qu'on
// vient de voir bouger.
//
// ÉCHELLE
// -------
// Les quatre portraits sortent tous du préparateur à la même hauteur de
// 384 px : c'est commode pour les charger, mais faux à l'écran. Dyklanne est
// un NAIN — affiché à la même taille que les autres, il mesurait 1,80 m comme
// eux. Chaque héros porte donc son propre facteur, et la scène ne
// dimensionne plus rien « à l'œil ».

// --- Mise en scène --------------------------------------------------------
// Chaque héros a son moment, pas une place dans une rangée. La `signature`
// nomme l'effet qui l'accompagne ; la scène la lit pour savoir quoi émettre.

export const HEROS_AETHERIA = Object.freeze([
  {
    id: "marinehote",
    // Elfe adulte. 0,9 et non 1 : sa robe évasée et sa chevelure lui donnent
    // une emprise beaucoup plus large que les autres, et à taille égale elle
    // écrasait la composition.
    echelle: 0.9,
    asset: "heroMarinehote",
    carte: "marinehote",
    nom: "Marinéhote",
    titre: "de Elturel",
    // Traits de l'illustration d'origine que le portrait conserve.
    traits: [
      "chevelure rousse bouclée immense",
      "robe d'écailles dorées",
      "oreilles pointues d'elfe",
      "diadème de feuilles"
    ],
    // Teintes de son moment. Elles viennent de sa carte (or et ambre).
    ciel: ["#1a1224", "#4a2a10", "#a9662f", "#ffd98a"],
    aura: "e",
    signature: "vie",
    replique: "Marinéhote appela la vie.",
    // Sa carte crée un Familier ailé : c'est ce que raconte son plan.
    sfx: "creature.summon"
  },
  {
    id: "connor",
    // Légèrement au-dessus : il lévite et domine, c'est son propos.
    echelle: 1.04,
    asset: "heroConnor",
    carte: "roi-sorcier-connor",
    nom: "Connor",
    titre: "Roi Sorcier",
    traits: [
      "cape cramoisie doublée d'or",
      "capuche et masque d'acier",
      "armure d'argent à runes dorées",
      "médaillons de lion aux épaules"
    ],
    ciel: ["#0b0713", "#2a1147", "#4a0f1a", "#a11f2b"],
    aura: "p",
    signature: "trone",
    replique: "Connor défia les trônes.",
    sfx: "histoire.presage"
  },
  {
    id: "daemon",
    echelle: 1,
    asset: "heroDaemon",
    carte: "aventurier-mythique-daemon",
    nom: "Daemon",
    titre: "Aventurier Mythique",
    traits: [
      "torse nu couvert de tatouages runiques",
      "crinière blonde en pointes",
      "bras-gantelet d'or à gemme bleue",
      "ceinture à tête de lion"
    ],
    ciel: ["#0b0713", "#10243f", "#1d4a7a", "#3d8cc4"],
    aura: "m",
    signature: "foudre",
    replique: "Daemon refusa la mort.",
    sfx: "histoire.mutation"
  },
  {
    id: "dyklanne",
    // Nain : ~1,30 m pour 1,80 m d'humain (voir ECHELLE.nain).
    echelle: 0.72,
    asset: "heroDyklanne",
    carte: "dyklanne",
    nom: "Dyklanne",
    titre: "de Mirthodil",
    traits: [
      "nain trapu, crâne chauve",
      "barbe rousse tressée à anneaux",
      "lunettes rondes cerclées d'or",
      "chope de bière levée"
    ],
    ciel: ["#1a1224", "#3a1f14", "#a9662f", "#ffd98a"],
    aura: "d",
    signature: "taverne",
    replique: "Et Dyklanne… leva sa chope.",
    sfx: "histoire.feu"
  }
]);

// Durée du plan de chaque héros, en secondes. La scène en déduit sa longueur
// totale : changer cette valeur suffit à réajuster tout le mouvement.
export const DUREE_PLAN_HEROS = 4.6;

export function heroParId(id) {
  return HEROS_AETHERIA.find((heros) => heros.id === id) || null;
}
