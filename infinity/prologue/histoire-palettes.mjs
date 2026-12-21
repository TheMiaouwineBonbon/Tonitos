// Direction chromatique d'Aetheria.
//
// POURQUOI CE MODULE EXISTE
// -------------------------
// La palette de base de la cinématique est une gamme sombre dont les sept
// valeurs neutres sont toutes teintées de violet (#48354f, #6b5068, #9a7d8c).
// Elle convient aux scènes de nuit et de guerre — mais tout le décor en
// dérivait : la pierre du château, les montagnes, les murailles et les toits
// puisaient dans les mêmes cases. Résultat : un monde entièrement gris-violet
// où le regard ne trouvait aucune hiérarchie, et où le château se confondait
// avec la montagne derrière lui.
//
// Ici, chaque MATIÈRE a sa propre famille de teintes, et chaque MOMENT de la
// journée a sa palette. Deux principes tiennent l'ensemble :
//
//   1. SÉPARATION PAR LA TEINTE. La pierre est un gris CHAUD, les montagnes
//      lointaines un bleu-lavande FROID. Même à valeur égale, l'œil les
//      sépare. C'est ce que le gris-violet unique interdisait.
//   2. PERSPECTIVE ATMOSPHÉRIQUE. Plus un plan est loin, plus il est clair,
//      moins il est contrasté, et plus il tire vers la couleur du ciel.
//
// LE GRIS DEVIENT UN OUTIL NARRATIF. Aetheria est riche et lumineuse AVANT la
// guerre ; c'est la guerre qui désature le monde. Si tout est gris dès la
// première image, la destruction ne raconte plus rien.

// --- Familles de matières -------------------------------------------------
// Quatre valeurs par matière : lumière, base, ombre, ombre profonde.

const MATIERES_JOUR = Object.freeze({
  // Pierre de taille, gris CHAUD beige — jamais violet. C'est le changement
  // le plus important : le château cessait d'exister visuellement.
  //
  // Elle est aussi la MASSE LA PLUS CLAIRE du décor après le ciel. Séparer les
  // plans par la seule teinte ne suffisait pas : en niveaux de gris, montagnes
  // (159), château (155) et village (152) formaient une même valeur, et le
  // point focal ne se détachait plus du tout. Le château prend donc le plein
  // soleil, et tout le reste s'organise en dessous.
  pierre: ["#fbf3e0", "#e6d8bb", "#b09a80", "#7a6855"],
  // Pierre de rempart, un ton plus froid et plus sombre que le donjon : c'est
  // la ville basse, pas la demeure du seigneur.
  rempart: ["#ddd3bf", "#bcb098", "#8b8070", "#5f584c"],
  // Bois chaud, pour colombages, portes et charpentes.
  bois: ["#c98f52", "#9c6533", "#6d4522", "#432a15"],
  // Enduit et torchis des maisons.
  enduit: ["#fdf3dc", "#efdfbe", "#cdb894", "#9a8a6c"],
  // Toitures : plusieurs familles, tirées au sort par maison.
  tuile: ["#e0674a", "#b83a2c", "#8a2420", "#571414"],
  ardoise: ["#7d93b8", "#556f96", "#3a4e6d", "#243247"],
  cuivre: ["#7fd6b4", "#4aa889", "#2f7361", "#1c463c"],
  chaume: ["#e6c473", "#c39a45", "#94702c", "#5f4719"],
  // Végétation, en vrais verts saturés. La première valeur reste vive — ce
  // sont les touffes en plein soleil — mais les trois autres descendent
  // franchement : la prairie du premier plan sortait exactement à la même
  // luminance que le ciel, si bien que le plan le plus PROCHE était aussi
  // clair que le plus lointain et que la profondeur s'annulait.
  feuillage: ["#a4d858", "#4b9530", "#256323", "#123819"],
  herbe: ["#8fca55", "#458729", "#285c21", "#153916"],
  conifere: ["#5cab54", "#31783d", "#1d4d2d", "#0f2c1a"],
  // Eau : un lac de montagne, pas une flaque noire.
  eau: ["#bff2ef", "#63cbdd", "#2f8fb8", "#1a5786"],
  // Terre battue des chemins, désaturée pour ne pas voler la vedette.
  terre: ["#cbab7f", "#a98a62", "#7d6446", "#54432f"],
  // Métaux et ors.
  or: ["#ffe9a3", "#f0c654", "#c08f2a", "#7d5a15"],
  fer: ["#c3ccd8", "#8e99a8", "#5e6875", "#3a424d"],
  // Bannières du royaume : rouge profond et or. C'est l'identité d'Aetheria.
  banniere: ["#e8434a", "#b81f2f", "#84121f", "#4e0a14"],
  // Lumière de fenêtre, chaude.
  lueur: ["#fff6cf", "#ffd775", "#e0a132", "#a06714"]
});

// Montagnes : trois profondeurs, chacune plus claire et plus bleue que la
// précédente. C'est ce dégradé — et non la taille — qui crée la distance.
// Chaque plan occupe sa propre PLAGE DE VALEURS, sans recouvrement : les cimes
// lointaines sont pâles et voilées, la chaîne intermédiaire nettement plus
// sombre, les collines proches franchement vertes. Les trois se lisaient
// auparavant à la même luminance, ce qui écrasait toute profondeur dès qu'on
// regardait l'image en niveaux de gris.
const RELIEFS_JOUR = Object.freeze({
  proche: ["#6f9558", "#4d7141", "#355130", "#233823"],
  moyen: ["#7d92b0", "#5a7091", "#3f5271", "#2a3a53"],
  // Les cimes du fond sont VOILÉES : à vingt kilomètres, l'air lui-même est
  // lumineux et la montagne s'y dissout presque. Elles étaient encore assez
  // sombres pour retomber sur la valeur du château (173 contre 167) : les deux
  // masses fusionnaient dès qu'on retirait la couleur, alors même que l'une
  // est bleue et l'autre crème. La teinte seule ne suffit pas à séparer.
  loin: ["#e2e8f4", "#cfd8ea", "#bcc7de", "#a7b5d0"],
  neige: ["#ffffff", "#eaf2ff", "#c3d3ec", "#9db0d0"]
});

// Ciel : du zénith à l'horizon. Cinq arrêts, pour un dégradé qui respire.
const CIELS = Object.freeze({
  jour: ["#2f6fc4", "#4f97dd", "#79bde9", "#a9dcef", "#dff3e8"],
  midi: ["#1f63c0", "#3d8ada", "#6fb4e8", "#a3d8f0", "#d9f0ef"],
  couchant: ["#2a3f83", "#6b4d9e", "#c2648a", "#f0975f", "#ffd98a"],
  nuit: ["#070c26", "#0e1740", "#1b2a5e", "#2c4177", "#456196"],
  // Ciel d encre et de suie, barre d une lueur d incendie sur l horizon.
  cendre: ["#2b2724", "#413a35", "#5e544c", "#7d6d5e", "#a8785a"]
});

// --- Palette nocturne -----------------------------------------------------
// LA NUIT N'EST PAS UN FILTRE VIOLET. Chaque matière garde SA teinte, tirée
// vers le bleu et assombrie : la pierre reste de la pierre, les toits restent
// rouges, le bois reste brun. Seules les fenêtres se réchauffent — c'est ce
// contraste chaud/froid qui fait la beauté d'une nuit.
const MATIERES_NUIT = Object.freeze({
  // Le château reste la masse la plus claire : c'est lui que la lune éclaire.
  pierre: ["#a9afc8", "#848ba8", "#5b6284", "#383e5c"],
  rempart: ["#8d95af", "#6b7392", "#4b5274", "#2e3452"],
  bois: ["#6b5a52", "#4d4038", "#332a26", "#1e1917"],
  enduit: ["#b6bdd4", "#8f97b3", "#666d8c", "#434967"],
  tuile: ["#8e3a3c", "#6b2429", "#4a161c", "#2b0d12"],
  ardoise: ["#4a5f85", "#374a6b", "#26344e", "#182136"],
  cuivre: ["#3d8478", "#2b5f58", "#1d413d", "#122827"],
  chaume: ["#8a7551", "#65553a", "#453a28", "#2a2318"],
  // La prairie nocturne est le plan le plus SOMBRE de l'image : elle est au
  // premier plan, donc hors de la lumière rasante de la lune. À sa valeur
  // précédente elle retombait sur celle des reliefs du fond, et les deux plans
  // fusionnaient dès qu'on retirait la couleur.
  feuillage: ["#356047", "#234334", "#152a23", "#0b1814"],
  herbe: ["#2f5a45", "#1f4132", "#142b22", "#0b1814"],
  conifere: ["#284e3e", "#19372c", "#10241d", "#081310"],
  eau: ["#5a8fb8", "#3a6b96", "#254a6e", "#152e47"],
  terre: ["#6b5f52", "#4d443b", "#332e28", "#1e1b17"],
  or: ["#c9b87f", "#9c8a5e", "#6d5f3f", "#443b27"],
  fer: ["#7c88a0", "#5b6580", "#3f475c", "#282e3d"],
  banniere: ["#8e2f3c", "#6b1f2c", "#49141e", "#2b0b12"],
  // Les fenêtres, elles, deviennent PLUS chaudes et plus vives : ce sont les
  // seuls points chauds de la nuit, et c'est ce qui la rend belle.
  lueur: ["#fffbe6", "#ffd97a", "#f0a63a", "#c07018"]
});

// --- Palette de cendre ----------------------------------------------------
// AETHERIA APRÈS LA GUERRE. Le monde corrompu était obtenu en repeignant le
// sol en violet saturé pendant que les toits restaient rouge vif : le violet
// ne se lisait pas comme une blessure, mais comme un filtre posé au hasard —
// et il volait au récit la seule couleur qui devait rester réservée aux
// tensions divines.
//
// Ici, le monde est BRÛLÉ. Chaque matière garde son identité mais perd sa
// saturation : l'herbe est morte, la pierre est enfumée, les toits ne sont
// plus qu'un souvenir de rouge. Une seule famille reste vive, la braise —
// c'est ce qui achève de dire que le feu est passé.
//
// C'est la charnière du script couleur : Aetheria était magnifique, la guerre
// l'a éteinte, et la taverne de Spellaho lui rendra sa chaleur. Sans cette
// étape terne, ni la beauté d'avant ni le réconfort d'après ne racontent quoi
// que ce soit.
const MATIERES_CENDRE = Object.freeze({
  pierre: ["#8e8781", "#6b645f", "#484340", "#2b2725"],
  rempart: ["#7d766f", "#5c5651", "#3d3936", "#242120"],
  bois: ["#6b5647", "#4a3b31", "#2e251f", "#1a1512"],
  enduit: ["#a89e93", "#847a70", "#5d554e", "#3a342f"],
  // Les toits gardent un souvenir de rouge : on doit reconnaître le village
  // d'avant sous la suie, sinon la ruine ne fait rien perdre.
  tuile: ["#8a5a4d", "#6b3f36", "#472924", "#2a1815"],
  ardoise: ["#6d7078", "#4f525a", "#35373d", "#1f2124"],
  cuivre: ["#5f7268", "#44534c", "#2d3733", "#1a201d"],
  chaume: ["#8a7c62", "#645a47", "#443d30", "#28241d"],
  feuillage: ["#6b6a4e", "#4d4c39", "#333226", "#1d1c16"],
  herbe: ["#7a7357", "#585340", "#3b382c", "#22201a"],
  conifere: ["#5c6350", "#42473a", "#2c2f27", "#191b16"],
  eau: ["#8e9aa0", "#66727a", "#454e55", "#2a3035"],
  terre: ["#8a7f70", "#655d52", "#453f37", "#282420"],
  or: ["#a89474", "#7d6d55", "#554a3a", "#332d24"],
  fer: ["#8e9298", "#666a70", "#45484d", "#28292c"],
  banniere: ["#8a4038", "#642c27", "#421d19", "#26100e"],
  // LA BRAISE. Seule famille encore saturée : foyers qui couvent, éclats de
  // magie retombés, incendies au loin. C'est le seul point chaud du plan.
  lueur: ["#ffd07a", "#f08a2c", "#b4501a", "#6b2a0e"]
});

const RELIEFS_CENDRE = Object.freeze({
  proche: ["#5e5c48", "#454436", "#2e2d25", "#1b1a15"],
  moyen: ["#6e6c6a", "#51504f", "#383736", "#232222"],
  loin: ["#9a948e", "#847e79", "#6e6964", "#5a5551"],
  // La neige a viré au gris : la cendre est retombée dessus.
  neige: ["#cfc9c2", "#aaa49e", "#84807b", "#605d59"]
});

// Même hiérarchie qu'au jour, transposée : les reliefs restent SOUS le château
// en valeur, sans quoi la nuit se refermait en une seule masse indistincte.
const RELIEFS_NUIT = Object.freeze({
  proche: ["#294040", "#1d3033", "#142226", "#0c1519"],
  moyen: ["#333f60", "#242f4a", "#192237", "#111726"],
  loin: ["#495577", "#394463", "#2c354e", "#222940"],
  neige: ["#d6e2ff", "#adbfe6", "#8496c4", "#63739e"]
});

// --- Palettes de scène ----------------------------------------------------
// C'est le seul objet que les scènes manipulent. Elles ne piochent plus dans
// une gamme unique : elles demandent « la pierre de cette ambiance ».

function palette(matieres, reliefs, ciel, options = {}) {
  return Object.freeze({
    matieres,
    reliefs,
    ciel,
    // Voile atmosphérique : couleur vers laquelle tendent les plans lointains.
    brume: options.brume || ciel[3],
    // Teinte de la lumière ambiante, appliquée très légèrement.
    ambiance: options.ambiance || null,
    nuit: Boolean(options.nuit),
    cendre: Boolean(options.cendre),
    // Un ton d'accent, réservé aux bannières et à la magie.
    accent: options.accent || matieres.banniere[0]
  });
}

export const PALETTES = Object.freeze({
  // Aetheria paisible : c'est l'image qu'on doit regretter quand la guerre
  // arrivera. Elle est donc la plus riche et la plus lumineuse du prologue.
  aetheriaJour: palette(MATIERES_JOUR, RELIEFS_JOUR, CIELS.jour, {
    brume: "#a9dcef"
  }),
  aetheriaCouchant: palette(MATIERES_JOUR, RELIEFS_JOUR, CIELS.couchant, {
    brume: "#c2648a", ambiance: "#ffb066"
  }),
  // La nuit garde les couleurs locales : ce n'est pas un filtre.
  aetheriaNuit: palette(MATIERES_NUIT, RELIEFS_NUIT, CIELS.nuit, {
    brume: "#2c4177", nuit: true
  }),
  // Aetheria brulee. Voir MATIERES_CENDRE : le monde perd sa saturation, pas
  // ses couleurs locales, et seule la braise reste vive.
  aetheriaCendre: palette(MATIERES_CENDRE, RELIEFS_CENDRE, CIELS.cendre, {
    brume: "#7d6d5e", cendre: true, accent: "#f08a2c"
  })
});

// Accès à une matière. `niveau` : 0 lumière, 1 base, 2 ombre, 3 ombre profonde.
export function ton(pal, matiere, niveau = 1) {
  const famille = pal.matieres[matiere] || pal.matieres.pierre;
  return famille[Math.max(0, Math.min(3, niveau))];
}

export function relief(pal, plan, niveau = 1) {
  const famille = pal.reliefs[plan] || pal.reliefs.moyen;
  return famille[Math.max(0, Math.min(3, niveau))];
}

// Mélange une couleur vers la brume, selon l'éloignement (0 = proche, 1 = au
// fond). C'est l'outil de la perspective atmosphérique.
export function estomper(couleur, pal, distance) {
  const k = Math.max(0, Math.min(1, distance));
  if (k <= 0) return couleur;
  const lire = (c) => [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16)
  ];
  const [r1, v1, b1] = lire(couleur);
  const [r2, v2, b2] = lire(pal.brume);
  const c = (x, y) => Math.round(x + (y - x) * k).toString(16).padStart(2, "0");
  return "#" + c(r1, r2) + c(v1, v2) + c(b1, b2);
}

// Familles de toitures disponibles, pour varier un village d'une maison à
// l'autre sans les tirer toutes dans la même teinte.
export const TOITURES = Object.freeze(["tuile", "ardoise", "cuivre", "chaume"]);

