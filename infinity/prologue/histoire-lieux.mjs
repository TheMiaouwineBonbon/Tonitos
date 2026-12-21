// Les lieux où l'on joue à Spellaho, dans Aetheria.
//
// POURQUOI CE MODULE EXISTE
// -------------------------
// Le montage « Spellaho partout » était un écran divisé en quatre cases, avec
// un grand aplat de couleur par case et le mot TAVERNE, VILLAGE, ACADEMIE ou
// PALAIS écrit dessus. Cela ressemblait à un écran de debug, pas à une
// cinématique — et surtout : s'il faut écrire « PALAIS » pour qu'on comprenne
// que c'est un palais, c'est que le décor a échoué.
//
// Chaque lieu est donc désormais un PLAN ENTIER, construit avec une
// architecture propre. On doit reconnaître l'endroit sans lire un seul mot :
//   • le village à ses toits de chaume, son puits, sa terre battue ;
//   • l'académie à ses arcs en ogive, ses rayonnages et son astrolabe ;
//   • le palais à ses colonnes, son tapis rouge et ses lustres.
//
// Règles de matière tenues partout : la pierre a des joints et deux valeurs,
// le bois a un grain, l'or a un point de lumière. Un aplat unique lit toujours
// comme un placeholder, quelle que soit la justesse de la forme.

import { PALETTE, makeRandom, drawSprite, teint } from "./histoire-art.mjs";

// --- Outils de matière ----------------------------------------------------

// Mur de pierre appareillée. `teinte` donne la valeur moyenne ; les pierres
// claires et les joints sombres viennent par-dessus.
export function pierre(ctx, x, y, largeur, hauteur, teinte, graine, hauteurPierre = 6, mat = null) {
  const rnd = makeRandom(graine);
  // `mat` porte [lumière, base, ombre, ombre profonde]. Sans lui, on retombe
  // sur la gamme sombre historique — mais toute pierre passée par une palette
  // de scène cesse alors d'être gris-violet.
  const [clair, base, ombre] = mat || [PALETTE["4"], teint(teinte), PALETTE["2"], PALETTE["1"]];
  ctx.fillStyle = base;
  ctx.fillRect(x, y, largeur, hauteur);
  for (let ly = y; ly < y + hauteur; ly += hauteurPierre + 1) {
    const decalage = ((ly - y) / (hauteurPierre + 1)) % 2 === 0 ? 0 : 7;
    for (let lx = x - 14; lx < x + largeur; lx += 14) {
      const px = Math.max(x, lx + decalage);
      const pl = Math.min(13, x + largeur - px);
      if (pl <= 0) continue;
      if (rnd() > 0.76) {
        ctx.fillStyle = clair;
        ctx.fillRect(px, ly, pl, hauteurPierre);
      } else if (rnd() > 0.88) {
        ctx.fillStyle = ombre;
        ctx.fillRect(px, ly, pl, hauteurPierre);
      }
      ctx.fillStyle = ombre;
      const jx = lx + decalage + 13;
      if (jx > x && jx < x + largeur) ctx.fillRect(jx, ly, 1, hauteurPierre);
    }
    ctx.fillStyle = ombre;
    ctx.fillRect(x, ly + hauteurPierre, largeur, 1);
  }
}

// Planches de bois, avec grain et nœuds. Trois valeurs, jamais une seule.
export function bois(ctx, x, y, largeur, hauteur, sens = "h", graine = 3, mat = null) {
  const rnd = makeRandom(graine);
  const [clair, base, ombre] = mat || [PALETTE.c, PALETTE.b, PALETTE.a, PALETTE.a];
  ctx.fillStyle = base;
  ctx.fillRect(x, y, largeur, hauteur);
  if (sens === "h") {
    for (let ly = y; ly < y + hauteur; ly += 5) {
      ctx.fillStyle = rnd() > 0.5 ? clair : base;
      ctx.fillRect(x, ly, largeur, 4);
      ctx.fillStyle = ombre;
      ctx.fillRect(x, ly + 4, largeur, 1);
      if (rnd() > 0.8) {
        ctx.fillRect(x + Math.round(rnd() * (largeur - 3)), ly + 1, 2, 2);
      }
    }
  } else {
    for (let lx = x; lx < x + largeur; lx += 5) {
      ctx.fillStyle = rnd() > 0.5 ? clair : base;
      ctx.fillRect(lx, y, 4, hauteur);
      ctx.fillStyle = ombre;
      ctx.fillRect(lx + 4, y, 1, hauteur);
    }
  }
}

// Arc en plein cintre ou en ogive : la brique d'architecture qui distingue
// une académie d'un hangar.
export function arc(ctx, x, y, largeur, hauteur, teinte, ogive = false) {
  const r = Math.round(largeur / 2);
  ctx.fillStyle = teint(teinte);
  ctx.fillRect(x, y, largeur, hauteur);
  for (let i = 0; i < r; i += 1) {
    const l = ogive
      ? Math.round(largeur * (1 - (i / r) ** 1.6))
      : Math.round(2 * Math.sqrt(Math.max(0, r * r - (r - i) * (r - i))));
    ctx.fillRect(x + Math.round((largeur - l) / 2), y - i, l, 1);
  }
}

// Feuillage en petits amas, jamais un triangle plein.
export function feuillage(ctx, cx, cy, rayon, graine, teintes = ["g", "h", "i"]) {
  const rnd = makeRandom(graine);
  for (let i = 0; i < 26; i += 1) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * rayon;
    const x = Math.round(cx + Math.cos(a) * d);
    const y = Math.round(cy + Math.sin(a) * d * 0.78);
    ctx.fillStyle = PALETTE[teintes[Math.floor(rnd() * teintes.length)]];
    ctx.fillRect(x, y, 3 + Math.round(rnd() * 2), 3);
  }
  // Points de lumière au sommet : c'est eux qui font le volume.
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.6;
    const d = rayon * (0.4 + rnd() * 0.5);
    ctx.fillStyle = PALETTE.j;
    ctx.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.78), 2, 2);
  }
}

// --- Maisons --------------------------------------------------------------
// Six modèles, pas un seul répété. Une même boîte beige à toit triangulaire
// clonée trois fois donnait un village de maquette.

export const MODELES_MAISON = Object.freeze(["paysanne", "colombage", "pierre", "boutique", "auberge", "riche"]);

// Matière de maison par défaut, quand la scène n'en fournit pas.
const MAISON_DEFAUT = Object.freeze({
  enduit: ["#fdf3dc", "#d8c3b4", "#9a7d8c", "#6b5068"],
  pierre: ["#9a7d8c", "#6b5068", "#48354f", "#2d2038"],
  bois: ["#a9662f", "#6b3a1e", "#3a1f14", "#1a1224"],
  toit: ["#e8492f", "#a11f2b", "#4a0f1a", "#2d2038"],
  lueur: ["#fff3c4", "#ffd98a", "#e0a355", "#a9662f"],
  or: ["#ffd98a", "#e0a355", "#a9662f", "#6b3a1e"],
  fumee: "#9a7d8c",
  creux: "#0b0713"
});

// Une maison du faubourg.
//
// `mat` porte les matières (voir histoire-palettes.mjs) ; `toiture` choisit la
// famille de la couverture. La version précédente prenait toutes ses couleurs
// dans la gamme sombre : murs beige-gris, toits rouge sourd, pierre mauve.
// Alignées, six maisons se lisaient comme une seule masse brune. Ici chaque
// maison peut porter son propre enduit et sa propre couverture — tuile,
// ardoise, cuivre ou chaume — et le faubourg retrouve de la variété.
export function drawHouse(ctx, options) {
  const {
    x, base, modele = "paysanne", largeur = 40, temps = 0, graine = 5,
    mat: matiere = null, lumiere = -1
  } = options;
  const mat = matiere || MAISON_DEFAUT;
  const rnd = makeRandom(graine);
  const l = largeur;
  const hMur = modele === "riche" || modele === "auberge" ? 40 : 28;
  const y = base - hMur;

  // Corps du bâtiment, selon le matériau.
  if (modele === "pierre" || modele === "riche") {
    pierre(ctx, x, y, l, hMur, mat.pierre[1], graine, 5, mat.pierre);
  } else {
    ctx.fillStyle = mat.enduit[1];
    ctx.fillRect(x, y, l, hMur);
    // Modelé : le pignon au vent prend la lumière, l'autre reste dans l'ombre.
    ctx.fillStyle = mat.enduit[0];
    ctx.fillRect(lumiere < 0 ? x : x + l - 3, y, 3, hMur);
    ctx.fillStyle = mat.enduit[2];
    ctx.fillRect(lumiere < 0 ? x + l - 3 : x, y, 3, hMur);
    // Torchis : petites variations, sinon c'est un aplat.
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = mat.enduit[rnd() > 0.5 ? 0 : 2];
      ctx.fillRect(x + Math.round(rnd() * (l - 3)), y + Math.round(rnd() * (hMur - 2)), 3, 1);
    }
  }

  // Colombages : c'est ce quadrillage sombre qui fait « maison médiévale ».
  if (modele === "colombage" || modele === "auberge" || modele === "boutique") {
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(x, y, 3, hMur);
    ctx.fillRect(x + l - 3, y, 3, hMur);
    ctx.fillRect(x, y + Math.round(hMur * 0.46), l, 3);
    ctx.fillRect(x + Math.round(l / 2) - 1, y, 3, hMur);
    // Croix de Saint-André dans un panneau
    const croixH = Math.round(hMur * 0.4);
    const croixL = Math.max(2, Math.floor(l / 2) - 10);
    for (let i = 0; i < croixH; i += 1) {
      const dx = Math.round(i / Math.max(1, croixH - 1) * (croixL - 2));
      ctx.fillRect(x + 5 + dx, y + Math.round(hMur * 0.52) + i, 2, 1);
      ctx.fillRect(x + 5 + croixL - 2 - dx, y + Math.round(hMur * 0.52) + i, 2, 1);
    }
    // Arête éclairée du colombage : le bois n'est pas une silhouette plate.
    ctx.fillStyle = mat.bois[1];
    ctx.fillRect(lumiere < 0 ? x : x + l - 1, y, 1, hMur);
  }

  // Toit à pignon. L'ancien calcul partait de la gouttière et terminait sur
  // une ligne d'un pixel : à cette échelle, le pignon ressemblait à un cône
  // tronqué et ses marches changeaient brutalement de largeur. On construit
  // maintenant la silhouette depuis un vrai faîtage, avec deux pentes
  // continues et une rive épaisse qui raccorde clairement le toit au mur.
  const toitH = modele === "riche" ? Math.round(l * 0.54) : Math.round(l * 0.44);
  const debord = modele === "paysanne" || modele === "auberge" ? 6 : 3;
  const centreToit = x + Math.round(l / 2);
  const demiBase = Math.round(l / 2) + debord;
  const sommetToit = y - toitH + 1;
  for (let ligne = 0; ligne < toitH; ligne += 1) {
    const progression = (ligne + 1) / toitH;
    const demi = Math.max(3, Math.round(demiBase * progression));
    const tx = centreToit - demi;
    const ty = sommetToit + ligne;
    const larg = demi * 2 + (l % 2);
    ctx.fillStyle = ligne < 2 ? mat.toit[0] : ligne % 4 === 0 ? mat.toit[2] : mat.toit[1];
    ctx.fillRect(tx, ty, larg, 1);
    // Le versant exposé reçoit un reflet étroit ; l'autre conserve une rive
    // sombre continue. Ces deux arêtes suffisent à donner le volume sans
    // transformer chaque rangée en zébrure.
    if (ligne > 1) {
      const reflet = Math.max(1, Math.round(demi * 0.24));
      ctx.fillStyle = mat.toit[0];
      ctx.fillRect(lumiere < 0 ? tx : tx + larg - reflet, ty, reflet, 1);
      ctx.fillStyle = mat.toit[3];
      ctx.fillRect(lumiere < 0 ? tx + larg - 1 : tx, ty, 1, 1);
    }
  }
  // Faîtage et gouttière ferment la silhouette : aucun sommet flottant ni
  // pente interrompue ne subsiste, même sur les petites maisons du fond.
  ctx.fillStyle = mat.toit[0];
  ctx.fillRect(centreToit - 3, sommetToit - 1, 7, 2);
  ctx.fillStyle = mat.toit[3];
  ctx.fillRect(x - debord, y, l + debord * 2, 2);
  ctx.fillStyle = mat.toit[1];
  ctx.fillRect(x - debord + 2, y, l + debord * 2 - 4, 1);

  // Cheminée et sa fumée : la souche traverse réellement un versant. Elle ne
  // flotte plus au-dessus du faîtage sous la forme d'un bloc gris uniforme.
  if (modele !== "boutique") {
    const chCentre = x + Math.round(l * (0.66 + rnd() * 0.08));
    const chL = modele === "riche" ? 7 : 6;
    const distancePente = Math.abs(chCentre - centreToit);
    const surfaceToit = sommetToit + Math.round((distancePente / demiBase) * (toitH - 2));
    const chH = 7 + Math.round(rnd() * 3);
    const chX = chCentre - Math.round(chL / 2);
    const chTop = surfaceToit - chH;
    const chBas = surfaceToit + 3;
    // Contour, lumière latérale, joints et bouche sombre : quatre valeurs
    // rendent la cheminée lisible sans la grossir.
    ctx.fillStyle = mat.pierre[3];
    ctx.fillRect(chX - 1, chTop, chL + 2, chBas - chTop);
    ctx.fillStyle = mat.pierre[1];
    ctx.fillRect(chX, chTop + 1, chL, chBas - chTop - 1);
    ctx.fillStyle = mat.pierre[0];
    ctx.fillRect(lumiere < 0 ? chX : chX + chL - 2, chTop + 1, 2, chBas - chTop - 2);
    ctx.fillStyle = mat.pierre[2];
    ctx.fillRect(lumiere < 0 ? chX + chL - 2 : chX, chTop + 1, 2, chBas - chTop - 1);
    for (let joint = chTop + 5; joint < chBas - 1; joint += 4) {
      ctx.fillStyle = mat.pierre[2];
      ctx.fillRect(chX + 1, joint, chL - 2, 1);
    }
    // Chapeau débordant et conduit noir.
    ctx.fillStyle = mat.pierre[3];
    ctx.fillRect(chX - 2, chTop - 2, chL + 4, 2);
    ctx.fillStyle = mat.pierre[0];
    ctx.fillRect(chX - 1, chTop - 3, chL + 2, 1);
    ctx.fillStyle = mat.creux;
    ctx.fillRect(chX + 1, chTop - 2, chL - 2, 1);
    // Solin posé sur la pente : deux petites ailes sombres rattachent la souche
    // aux tuiles au lieu de laisser apparaître un rectangle vertical collé.
    ctx.fillStyle = mat.toit[3];
    ctx.fillRect(chX - 2, surfaceToit + 1, chL + 4, 2);
    ctx.fillStyle = mat.toit[0];
    ctx.fillRect(lumiere < 0 ? chX - 2 : chX + chL, surfaceToit, 3, 1);
    // Fumée. Les bouffées montaient en file, à écartement fixe et sans se
    // dissiper : elles traçaient une colonne rectiligne au-dessus de chaque
    // maison, plus lisible comme un artefact que comme de la fumée. Elles
    // s'écartent maintenant en dérivant, grossissent en montant, et disparaissent
    // avant d'avoir parcouru la moitié de cette hauteur.
    const chapeau = chTop - 4;
    for (let i = 0; i < 5; i += 1) {
      const age = ((temps * 0.34 + i / 5 + graine * 0.07) % 1);
      const monte = age * 22;
      const derive = Math.sin(temps * 0.9 + i * 1.7 + graine) * age * 7;
      const taille = 2 + Math.round(age * 3);
      ctx.globalAlpha = 0.34 * (1 - age) * (1 - age);
      ctx.fillStyle = mat.fumee;
      ctx.fillRect(
        chX + 2 + Math.round(derive) - Math.round(taille / 2),
        Math.round(chapeau - monte), taille, taille
      );
    }
    ctx.globalAlpha = 1;
  }

  // Ouvertures. Volets de bois, embrasure, meneau et un reflet : un carré
  // jaune posé à plat se lisait comme un autocollant. Certaines fenêtres ne
  // sont pas allumées et reflètent le ciel — le village n'est pas une guirlande.
  const fenetre = (fx, fy, fl, fh, allumee) => {
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(fx - 1, fy - 1, fl + 2, fh + 2);
    ctx.fillStyle = allumee ? mat.lueur[1] : mat.reflet || mat.enduit[2];
    ctx.fillRect(fx, fy, fl, fh);
    ctx.fillStyle = allumee ? mat.lueur[0] : mat.enduit[0];
    ctx.fillRect(fx, fy, Math.max(1, Math.round(fl / 3)), 1);
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(fx + Math.round(fl / 2), fy, 1, fh);
    ctx.fillRect(fx, fy + Math.round(fh / 2), fl, 1);
  };
  const allumage = (n) => Math.sin(temps * 0.9 + graine * 1.7 + n * 2.3) > -0.55;
  fenetre(x + 5, y + 8, 7, 7, allumage(0));
  if (l > 34) fenetre(x + l - 13, y + 8, 7, 7, allumage(1));

  // Porte, à hauteur d'homme : c'est elle qui donne l'échelle de la maison.
  const porteL = 9;
  const porteH = 16;
  const px = x + (modele === "boutique" ? 4 : hMur === 28 ? l - 12 : Math.round(l * 0.52));
  ctx.fillStyle = mat.bois[3];
  ctx.fillRect(px - 1, base - porteH - 1, porteL + 2, porteH + 1);
  bois(ctx, px, base - porteH, porteL, porteH, "v", graine + 3, mat.bois);
  ctx.fillStyle = mat.or[1];
  ctx.fillRect(px + porteL - 3, base - porteH + 8, 2, 2);

  // Marche continue sous la porte, au contact du terrain.
  ctx.fillStyle = mat.pierre[0];
  ctx.fillRect(px - 1, base - 1, porteL + 2, 2);
  ctx.fillStyle = mat.pierre[2];
  ctx.fillRect(px - 2, base + 1, porteL + 4, 1);

  // Détails propres au modèle.
  if (modele === "boutique") {
    // Auvent rayé et étal
    for (let i = 0; i < l - 18; i += 4) {
      ctx.fillStyle = i % 8 === 0 ? mat.toit[1] : mat.enduit[0];
      ctx.fillRect(x + 16 + i, y + hMur - 10, Math.min(4, l - 18 - i), 5);
    }
    ctx.fillStyle = mat.bois[1];
    ctx.fillRect(x + 15, base - 9, l - 17, 3);
    // Marchandises : quatre taches de couleur franche, l'un des rares endroits
    // où la saturation est la bienvenue.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = [PALETTE.q, PALETTE.i, mat.lueur[1], mat.toit[0]][i];
      ctx.fillRect(x + 18 + i * 6, base - 12, 4, 3);
    }
  }
  if (modele === "auberge") {
    // Enseigne suspendue à une VRAIE potence. L'ancienne version posait le
    // bras deux pixels à droite du mur, faisait osciller la planche mais pas
    // sa tige, et décalait le panneau de quatre pixels sous son point
    // d'accroche : à l'écran, le panneau flottait à côté de la maison sans
    // rien la relier. On construit donc la ferrure comme un vrai objet —
    // platine boulonnée dans le poteau d'angle, bras scellé DANS la façade,
    // jambe de force en diagonale, puis deux anneaux qui portent la planche.
    const murD = x + l;
    const brasY = y + 6;
    const brasL = 14;
    // Platine : elle mord sur le colombage, donc la ferrure part du mur.
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(murD - 4, brasY - 2, 4, 9);
    ctx.fillStyle = mat.or[1];
    ctx.fillRect(murD - 3, brasY - 1, 1, 1);
    ctx.fillRect(murD - 3, brasY + 5, 1, 1);
    // Bras horizontal, en deux valeurs pour lui donner une épaisseur.
    ctx.fillStyle = mat.bois[1];
    ctx.fillRect(murD - 3, brasY, brasL + 3, 2);
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(murD - 3, brasY + 2, brasL + 3, 1);
    // Jambe de force : c'est elle qui explique que le bras tienne. Elle reste
    // courte et la planche pend plus bas, sans quoi le panneau la recouvre et
    // la ferrure redevient le bloc brun illisible d'avant.
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = mat.bois[2];
      ctx.fillRect(murD - 1 + i, brasY + 3 + i, 2, 1);
    }
    // Un seul balancement pour toute la suspension : anneaux, planche et
    // lanterne partagent le décalage, sinon l'ensemble se disloque.
    const balance = Math.round(Math.sin(temps * 1.8) * 1);
    const pivot = murD + brasL - 7;
    const panneauL = 13;
    const panneauH = 10;
    const pxE = pivot - Math.round(panneauL / 2) + balance;
    const pyE = brasY + 10;
    // Deux anneaux relient réellement le bras à la planche.
    ctx.fillStyle = mat.or[1];
    ctx.fillRect(pivot - 4 + balance, brasY + 3, 1, 7);
    ctx.fillRect(pivot + 4 + balance, brasY + 3, 1, 7);
    // Planche : cadre de bois, fond doré, et une chope peinte — un symbole
    // se lit toujours mieux qu'un aplat.
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(pxE - 1, pyE - 1, panneauL + 2, panneauH + 2);
    ctx.fillStyle = mat.or[1];
    ctx.fillRect(pxE, pyE, panneauL, panneauH);
    ctx.fillStyle = mat.or[0];
    ctx.fillRect(pxE, pyE, panneauL, 1);
    ctx.fillStyle = mat.bois[1];
    ctx.fillRect(pxE + 3, pyE + 3, 5, 5);
    ctx.fillRect(pxE + 8, pyE + 4, 2, 3);
    ctx.fillStyle = mat.or[0];
    ctx.fillRect(pxE + 3, pyE + 2, 5, 1);
    // Lanterne pendue SOUS la planche : au bout du bras, la maison voisine
    // du faubourg — dessinée après — la recouvrait entièrement.
    const vacille = Math.sin(temps * 6.1 + graine) * 0.5 + 0.5;
    const lanX = pivot - 1 + balance;
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(lanX + 1, pyE + panneauH + 1, 1, 2);
    ctx.fillRect(lanX, pyE + panneauH + 3, 3, 1);
    ctx.fillStyle = mat.lueur[vacille > 0.5 ? 0 : 1];
    ctx.fillRect(lanX, pyE + panneauH + 4, 3, 3);
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(lanX, pyE + panneauH + 7, 3, 1);
  }
  if (modele === "riche") {
    // Balcon de pierre et rambarde
    ctx.fillStyle = mat.pierre[0];
    ctx.fillRect(x + 4, y + 18, l - 8, 3);
    for (let bx = x + 6; bx < x + l - 6; bx += 4) {
      ctx.fillStyle = mat.pierre[1];
      ctx.fillRect(bx, y + 12, 2, 6);
    }
    // Bannière aux couleurs du royaume, sur la façade.
    ctx.fillStyle = mat.toit[1];
    ctx.fillRect(x + Math.round(l * 0.14), y + 22, 5, 12);
    ctx.fillStyle = mat.or[1];
    ctx.fillRect(x + Math.round(l * 0.14) + 2, y + 25, 1, 6);
  }
}

// Puits de village : deux montants, un toit, une margelle, un seau.
export function drawWell(ctx, x, base, temps = 0) {
  pierre(ctx, x, base - 12, 22, 12, "4", 33, 4);
  ctx.fillStyle = PALETTE["0"];
  ctx.fillRect(x + 4, base - 12, 14, 4);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x + 2, base - 34, 3, 22);
  ctx.fillRect(x + 17, base - 34, 3, 22);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i < 2 ? PALETTE.c : PALETTE.b;
    ctx.fillRect(x - 2 + i, base - 36 - i, 26 - i * 2, 1);
  }
  // Corde et seau, qui oscillent doucement.
  const balance = Math.round(Math.sin(temps * 1.4) * 1);
  ctx.fillStyle = PALETTE["6"];
  ctx.fillRect(x + 10 + balance, base - 32, 1, 12);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x + 8 + balance, base - 20, 5, 5);
}

// Arbre : tronc noueux et feuillage en amas.
export function drawTree(ctx, x, base, hauteur = 42, graine = 9) {
  const rnd = makeRandom(graine);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x, base - hauteur * 0.55, 5, hauteur * 0.55);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x + 1, base - hauteur * 0.55, 2, hauteur * 0.55);
  // Deux branches
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x - 4, base - hauteur * 0.5, 5, 2);
  ctx.fillRect(x + 4, base - hauteur * 0.58, 5, 2);
  feuillage(ctx, x + 2, base - hauteur * 0.72, hauteur * 0.34, graine + rnd() * 10);
}

// --- Le village -----------------------------------------------------------
export function drawVillageScene(ctx, options) {
  const { W, H, temps = 0, solY, ciel = null } = options;
  const sol = solY ?? Math.round(H * 0.7);

  // Ciel de fin de journée. Sans lui, la scène s'ouvrait sur un fond noir et
  // le village semblait flotter dans le vide.
  if (ciel) ciel(ctx, sol);

  // Collines au loin, en deux valeurs : la profondeur avant tout.
  ctx.fillStyle = PALETTE.g;
  for (let x = 0; x < W; x += 1) {
    const h = 18 + Math.sin(x * 0.017) * 9 + Math.sin(x * 0.041) * 5;
    ctx.fillRect(x, sol - 34 - h, 1, h + 34);
  }
  ctx.fillStyle = PALETTE.h;
  for (let x = 0; x < W; x += 1) {
    const h = 12 + Math.sin(x * 0.023 + 2) * 7;
    ctx.fillRect(x, sol - 18 - h, 1, h + 18);
  }

  // Rangée de maisons, toutes différentes.
  const modeles = ["paysanne", "colombage", "boutique", "auberge", "pierre"];
  const positions = [10, 78, 152, 232, 320];
  for (let i = 0; i < positions.length; i += 1) {
    drawHouse(ctx, {
      x: positions[i], base: sol - 4, modele: modeles[i],
      largeur: 38 + (i % 3) * 8, temps, graine: 5 + i * 13
    });
  }
  drawTree(ctx, 404, sol - 2, 46, 21);
  drawTree(ctx, 436, sol + 2, 36, 27);

  // Chemin de terre battue, aux bords irréguliers.
  const rnd = makeRandom(404);
  for (let y = sol; y < H; y += 1) {
    const k = (y - sol) / (H - sol);
    const demi = Math.round(26 + k * 96);
    const cx = Math.round(W * 0.46 + k * 12);
    const bord = Math.round(rnd() * 3);
    ctx.fillStyle = PALETTE.c;
    ctx.fillRect(cx - demi - bord, y, demi * 2 + bord * 2, 1);
    if (y % 5 === 0) {
      ctx.fillStyle = PALETTE.b;
      ctx.fillRect(cx - demi, y, demi * 2, 1);
    }
  }
  // Herbe de part et d'autre du chemin
  ctx.fillStyle = PALETTE.h;
  ctx.fillRect(0, sol, W, H - sol);
  for (let y = sol; y < H; y += 1) {
    const k = (y - sol) / (H - sol);
    const demi = Math.round(26 + k * 96);
    const cx = Math.round(W * 0.46 + k * 12);
    ctx.fillStyle = PALETTE.c;
    ctx.fillRect(cx - demi, y, demi * 2, 1);
    if (y % 6 === 0) {
      ctx.fillStyle = PALETTE.b;
      ctx.fillRect(cx - demi + Math.round(rnd() * 6), y, demi * 2 - 8, 1);
    }
  }
  // Touffes d'herbe et cailloux au bord
  for (let i = 0; i < 40; i += 1) {
    const x = Math.round(rnd() * W);
    const y = sol + Math.round(rnd() * (H - sol));
    const k = (y - sol) / (H - sol);
    const demi = Math.round(26 + k * 96);
    const cx = Math.round(W * 0.46 + k * 12);
    if (x > cx - demi && x < cx + demi) continue;
    if (rnd() > 0.7) {
      ctx.fillStyle = PALETTE["4"];
      ctx.fillRect(x, y, 3, 2);
    } else {
      ctx.fillStyle = PALETTE.i;
      ctx.fillRect(x, y - 3, 1, 3);
      ctx.fillRect(x + 1, y - 2, 1, 2);
    }
  }
  drawWell(ctx, Math.round(W * 0.14), sol + 26, temps);
}

// --- L'académie -----------------------------------------------------------
export function drawAcademyScene(ctx, options) {
  const { W, H, temps = 0 } = options;
  const sol = Math.round(H * 0.69);
  const pierreAcademie = ["#746788", "#4f4564", "#302940", "#171425"];
  pierre(ctx, 0, 0, W, sol, "3", 808, 7, pierreAcademie);

  // Trois baies ouvertes sur un vrai ciel nocturne. Reflets, étoiles et
  // halos remplacent les grands rectangles bleus opaques.
  for (let i = 0; i < 3; i += 1) {
    const fx = 36 + i * 169;
    const fy = 38;
    const fw = 58;
    const fh = 100;
    arc(ctx, fx - 4, fy + 10, fw + 8, fh, "2", true);
    for (let y = fy; y < fy + fh; y += 1) {
      const k = (y - fy) / fh;
      ctx.fillStyle = k < 0.45 ? "#18345d" : k < 0.75 ? "#25659a" : "#55a8ca";
      ctx.fillRect(fx, y, fw, 1);
    }
    // Nuages et étoiles dehors.
    ctx.fillStyle = "#d9edff";
    for (let n = 0; n < 8; n += 1) {
      const sx = fx + 5 + ((n * 17 + i * 9) % (fw - 10));
      const sy = fy + 8 + ((n * 13 + i * 5) % 46);
      ctx.fillRect(sx, sy, n % 3 === 0 ? 2 : 1, 1);
    }
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = "#c7f5ff";
    ctx.fillRect(fx + 4, fy + 69 + i * 4, fw - 8, 3);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#241d35";
    ctx.fillRect(fx + Math.round(fw / 2) - 1, fy, 3, fh);
    for (let y = fy + 22; y < fy + fh; y += 25) ctx.fillRect(fx, y, fw, 2);
    ctx.fillStyle = "#9cdcf2";
    ctx.fillRect(fx + 3, fy + 3, 2, fh - 6);
  }

  // Deux bibliothèques épaisses et asymétriques, avec fioles, parchemins et
  // cristaux parmi les livres.
  const rnd = makeRandom(99);
  for (const [bx, bw, etages] of [[112, 58, 5], [318, 66, 5]]) {
    bois(ctx, bx, 48, bw, sol - 50, "v", bx, ["#a66a36", "#70401f", "#412116", "#1e1010"]);
    for (let etage = 0; etage < etages; etage += 1) {
      const ey = 57 + etage * 24;
      ctx.fillStyle = "#291511";
      ctx.fillRect(bx + 3, ey + 17, bw - 6, 3);
      for (let lx = bx + 5; lx < bx + bw - 5; lx += 5) {
        const couleurs = ["#b34358", "#5e58b6", "#2f8c82", "#c68a35", "#315d9d"];
        const hLivre = 9 + Math.round(rnd() * 8);
        ctx.fillStyle = couleurs[Math.floor(rnd() * couleurs.length)];
        ctx.fillRect(lx, ey + 16 - hLivre, 4, hLivre);
        ctx.fillStyle = "#efc768";
        ctx.fillRect(lx, ey + 16 - hLivre + 2, 4, 1);
      }
    }
    // Cristal au sommet de chaque meuble.
    ctx.fillStyle = bx < W / 2 ? "#72e8ff" : "#c77aff";
    ctx.fillRect(bx + Math.round(bw / 2) - 2, 39, 5, 8);
    ctx.fillStyle = "#f5fbff";
    ctx.fillRect(bx + Math.round(bw / 2) - 1, 40, 1, 4);
  }

  // Dalles irrégulières et grand tapis d'étude. L'ancienne fuite composée de
  // dizaines de lignes convergentes ressemblait à une grille de debug.
  ctx.fillStyle = "#383146";
  ctx.fillRect(0, sol, W, H - sol);
  const hauteurs = [7, 9, 12, 15, 20, 27];
  let dalleY = sol;
  for (let rang = 0; dalleY < H; rang += 1) {
    const dh = hauteurs[Math.min(rang, hauteurs.length - 1)];
    const largeurDalle = 36 + rang * 13;
    for (let x = -(rang % 2) * Math.round(largeurDalle / 2); x < W; x += largeurDalle) {
      ctx.fillStyle = (x / largeurDalle + rang) % 3 === 0 ? "#594c67" : rang % 2 ? "#4c415a" : "#62546f";
      ctx.fillRect(x + 1, dalleY + 1, largeurDalle - 2, dh - 2);
      ctx.fillStyle = "#766582";
      ctx.fillRect(x + 3, dalleY + 2, Math.max(4, largeurDalle - 8), 1);
    }
    ctx.fillStyle = "#272132";
    ctx.fillRect(0, dalleY, W, 1);
    dalleY += dh;
  }
  // Tapis bleu nuit en perspective, brodé de constellations dorées.
  for (let y = sol + 3; y < H; y += 1) {
    const k = (y - sol) / (H - sol);
    const demi = Math.round(34 + k * 72);
    ctx.fillStyle = y % 8 === 0 ? "#202c58" : "#182347";
    ctx.fillRect(Math.round(W / 2 - demi), y, demi * 2, 1);
    ctx.fillStyle = "#cba64d";
    ctx.fillRect(Math.round(W / 2 - demi), y, 2, 1);
    ctx.fillRect(Math.round(W / 2 + demi - 2), y, 2, 1);
    if (y % 19 === 0) {
      ctx.fillRect(Math.round(W / 2 - (y % 31)), y, 2, 2);
      ctx.fillRect(Math.round(W / 2 + (y % 27)), y, 2, 2);
    }
  }

  // Planétaire magique justifié : globe central, trois orbites et particules
  // qui éclairent une carte ouverte sur le pupitre.
  const ax = Math.round(W * 0.5);
  const ay = 66;
  ctx.fillStyle = "#2b2137";
  ctx.fillRect(ax, 0, 1, 35);
  const oscille = temps * 0.55;
  ctx.fillStyle = "#8df2ff";
  ctx.fillRect(ax - 3, ay - 3, 7, 7);
  ctx.fillStyle = "#e9feff";
  ctx.fillRect(ax - 1, ay - 2, 2, 2);
  for (let i = 0; i < 3; i += 1) {
    const r = 12 + i * 7;
    for (let a = 0; a < Math.PI * 2; a += 0.16) {
      ctx.fillStyle = i === 1 ? "#d7a8ff" : "#e5bf58";
      ctx.fillRect(Math.round(ax + Math.cos(a + oscille * (i + 1)) * r), Math.round(ay + Math.sin(a + oscille) * r * (0.28 + i * 0.12)), 1, 1);
    }
  }

  // Laboratoire identifiable : deux consoles de fioles, un cristal sur
  // socle, des parchemins et de vrais livres ouverts en lévitation.
  for (const [px, py, couleur] of [[184, 127, "#59d9ff"], [296, 132, "#b96eff"], [404, 118, "#69d49a"]]) {
    ctx.fillStyle = "#2a1a30";
    ctx.fillRect(px - 7, py + 7, 17, 4);
    ctx.fillStyle = "#8e6538";
    ctx.fillRect(px - 5, py + 4, 13, 3);
    ctx.fillStyle = "#11101b";
    ctx.fillRect(px - 2, py - 1, 7, 8);
    ctx.fillStyle = couleur;
    ctx.fillRect(px, py + 1, 3, 5);
    ctx.fillStyle = "#f4f3ff";
    ctx.fillRect(px + 1, py + 1, 1, 2);
  }
  for (let i = 0; i < 3; i += 1) {
    const ly = 102 + i * 22 + Math.round(Math.sin(temps * 1.35 + i) * 3);
    const lx = 199 + (i % 2) * 76;
    // Reliure, deux pages et pli central : ce n'est plus un trait flottant.
    ctx.fillStyle = "#2a1838";
    ctx.fillRect(lx - 1, ly - 1, 20, 9);
    ctx.fillStyle = "#efe0ae";
    ctx.fillRect(lx, ly, 8, 6);
    ctx.fillRect(lx + 10, ly, 8, 6);
    ctx.fillStyle = "#b89a65";
    ctx.fillRect(lx + 8, ly + 1, 2, 6);
    ctx.fillRect(lx + 2, ly + 2, 5, 1);
    ctx.fillRect(lx + 11, ly + 2, 5, 1);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = i % 2 ? "#c886ff" : "#78e9ff";
    ctx.fillRect(lx + 3, ly + 9, 13, 1);
    ctx.globalAlpha = 1;
  }
  // Glyphes d'étude autour du planétaire : croissant, étoile et rune.
  ctx.fillStyle = "#f0cd68";
  ctx.fillRect(ax - 48, ay + 18, 7, 2);
  ctx.fillRect(ax - 46, ay + 15, 2, 8);
  ctx.fillRect(ax + 43, ay - 19, 2, 9);
  ctx.fillRect(ax + 40, ay - 16, 8, 2);
  ctx.fillStyle = "#9deaff";
  ctx.fillRect(ax + 36, ay + 27, 7, 1);
  ctx.fillRect(ax + 39, ay + 24, 1, 7);
}

// --- Le palais ------------------------------------------------------------
export function drawPalaceScene(ctx, options) {
  const { W, H, temps = 0 } = options;
  const sol = Math.round(H * 0.71);
  // Marbre crème en quatre valeurs et panneaux bleu royal : les matières ne
  // se confondent plus dans un mur beige uniforme.
  for (let y = 0; y < sol; y += 1) {
    const k = y / sol;
    ctx.fillStyle = k < 0.28 ? "#f6ead8" : k < 0.65 ? "#dfcdbd" : "#c4aeb0";
    ctx.fillRect(0, y, W, 1);
  }
  for (const x of [15, 99, W - 144, W - 60]) {
    // Tapisseries étroites, plissées et fendues en pointe. L'emblème est une
    // couronne solaire brodée, pas une simple croix dans un rectangle.
    for (let y = 50; y < 125; y += 1) {
      const pointe = y > 112 ? Math.round((y - 112) * 0.55) : 0;
      const largeur = Math.max(16, 43 - pointe * 2);
      const bx = x + Math.round((43 - largeur) / 2);
      ctx.fillStyle = y % 8 < 3 ? "#294e8d" : "#1e3b70";
      ctx.fillRect(bx, y, largeur, 1);
      ctx.fillStyle = "#3d68aa";
      ctx.fillRect(bx + 5, y, 3, 1);
      ctx.fillStyle = "#162d57";
      ctx.fillRect(bx + largeur - 7, y, 3, 1);
    }
    ctx.fillStyle = "#efc65d";
    ctx.fillRect(x - 2, 46, 47, 5);
    ctx.fillRect(x + 19, 69, 4, 26);
    ctx.fillRect(x + 12, 78, 18, 4);
    ctx.fillRect(x + 15, 72, 4, 8);
    ctx.fillRect(x + 24, 72, 4, 8);
    ctx.fillRect(x + 8, 82, 7, 5);
    ctx.fillRect(x + 28, 82, 7, 5);
    ctx.fillStyle = "#fff0a5";
    ctx.fillRect(x + 20, 72, 2, 18);
  }

  // Alcôve royale profonde : rideaux, dais, marches et véritable trône ont
  // remplacé le rectangle jaune. L'emblème au-dessus est un vitrail sculpté,
  // pas un cercle plein.
  const centre = Math.round(W / 2);
  ctx.fillStyle = "#6f594f";
  ctx.fillRect(centre - 69, 30, 138, 139);
  for (let y = 30; y < 61; y += 1) {
    const l = Math.round(138 * (1 - (y - 30) / 42));
    ctx.fillStyle = y % 4 === 0 ? "#9d8068" : "#7c6255";
    ctx.fillRect(centre - Math.round(l / 2), y, l, 1);
  }
  ctx.fillStyle = "#211a2b";
  ctx.fillRect(centre - 57, 56, 114, 111);
  // Rideaux rouges plissés.
  for (let x = centre - 57; x <= centre + 47; x += 8) {
    const cote = x < centre ? x - (centre - 57) : centre + 47 - x;
    if (Math.abs(x - centre) < 25) continue;
    ctx.fillStyle = (x / 8) % 2 === 0 ? "#8d1e32" : "#5e1428";
    ctx.fillRect(x, 58, 9, 101 - Math.round(Math.abs(cote) * 0.12));
    ctx.fillStyle = "#c44545";
    ctx.fillRect(x, 58, 2, 74);
  }
  ctx.fillStyle = "#e0ad45";
  ctx.fillRect(centre - 62, 52, 124, 6);
  ctx.fillStyle = "#ffe093";
  ctx.fillRect(centre - 58, 52, 116, 2);

  // Blason en écu : couronne, champ bleu/rouge et étoile royale. L'ancien
  // disque bicolore barré d'une croix avait l'allure d'un placeholder UI.
  const vy = 27;
  ctx.fillStyle = "#e7bd51";
  ctx.fillRect(centre - 16, vy - 4, 32, 4);
  ctx.fillRect(centre - 13, vy - 8, 5, 5);
  ctx.fillRect(centre - 2, vy - 10, 5, 7);
  ctx.fillRect(centre + 9, vy - 8, 5, 5);
  for (let y = 0; y < 29; y += 1) {
    const retrait = y < 18 ? 0 : Math.round((y - 18) * 1.15);
    const largeur = 32 - retrait * 2;
    const x = centre - Math.round(largeur / 2);
    ctx.fillStyle = "#e7bd51";
    ctx.fillRect(x - 2, vy + y, largeur + 4, 1);
    ctx.fillStyle = y < 14 ? "#315c9b" : "#8d2943";
    ctx.fillRect(x, vy + y, largeur, 1);
  }
  ctx.fillStyle = "#fff1b0";
  ctx.fillRect(centre - 1, vy + 5, 3, 17);
  ctx.fillRect(centre - 7, vy + 11, 15, 3);
  ctx.fillRect(centre - 4, vy + 8, 9, 9);

  // Trône à échelle humaine : dossier ajouré, ailes sculptées, accoudoirs,
  // coussin et quatre appuis. Il domine par sa finition, pas par sa taille.
  ctx.fillStyle = "#8a5a24";
  ctx.fillRect(centre - 18, 105, 36, 49);
  ctx.fillStyle = "#e7bd51";
  ctx.fillRect(centre - 21, 101, 42, 5);
  ctx.fillRect(centre - 23, 132, 9, 18);
  ctx.fillRect(centre + 14, 132, 9, 18);
  ctx.fillRect(centre - 20, 149, 40, 6);
  ctx.fillStyle = "#f4d776";
  ctx.fillRect(centre - 15, 108, 3, 37);
  ctx.fillRect(centre + 12, 108, 3, 37);
  ctx.fillRect(centre - 23, 100, 6, 10);
  ctx.fillRect(centre + 17, 100, 6, 10);
  ctx.fillStyle = "#8e2440";
  ctx.fillRect(centre - 11, 111, 22, 31);
  ctx.fillStyle = "#c44854";
  ctx.fillRect(centre - 8, 114, 3, 24);
  ctx.fillStyle = "#492033";
  ctx.fillRect(centre - 16, 154, 6, 11);
  ctx.fillRect(centre + 10, 154, 6, 11);
  for (let marche = 0; marche < 3; marche += 1) {
    ctx.fillStyle = marche % 2 ? "#c9b6b0" : "#e6d8cc";
    ctx.fillRect(centre - 43 - marche * 11, 169 + marche * 7, 86 + marche * 22, 7);
    ctx.fillStyle = "#9d817f";
    ctx.fillRect(centre - 43 - marche * 11, 175 + marche * 7, 86 + marche * 22, 1);
  }

  // Reliefs, console et mobilier asymétriques donnent une histoire à la
  // salle au-delà de son axe cérémoniel.
  ctx.fillStyle = "#8c6b50";
  ctx.fillRect(56, 140, 42, 6);
  ctx.fillRect(60, 146, 4, 25);
  ctx.fillRect(90, 146, 4, 25);
  ctx.fillStyle = "#d6ad50";
  ctx.fillRect(65, 132, 7, 8);
  ctx.fillRect(81, 128, 6, 12);
  ctx.fillStyle = "#9a2841";
  ctx.fillRect(W - 113, 139, 37, 26);
  ctx.fillStyle = "#e3b951";
  ctx.fillRect(W - 116, 136, 43, 5);

  // Colonnes de premier plan, avec chapiteaux sculptés et ombres portées.
  for (const cx of [34, 132, W - 158, W - 60]) {
    const l = 22;
    ctx.fillStyle = "#b49ca2";
    ctx.fillRect(cx + 3, 0, l, sol);
    ctx.fillStyle = "#f4eadc";
    ctx.fillRect(cx + 4, 0, 5, sol);
    ctx.fillStyle = "#d8c6bd";
    ctx.fillRect(cx + 12, 0, 4, sol);
    ctx.fillStyle = "#9e868f";
    ctx.fillRect(cx + l - 3, 0, 3, sol);
    ctx.fillStyle = "#d6a640";
    ctx.fillRect(cx - 5, 14, l + 13, 8);
    ctx.fillRect(cx - 5, sol - 12, l + 13, 12);
    ctx.fillStyle = "#f0cf72";
    ctx.fillRect(cx - 2, 14, l + 7, 2);
  }

  // Marbre poli et tapis royal en fuite.
  for (let y = sol; y < H; y += 1) {
    const k = (y - sol) / (H - sol);
    ctx.fillStyle = y % 12 < 2 ? "#f0e4dc" : k < 0.5 ? "#cbb9bb" : "#ae969f";
    ctx.fillRect(0, y, W, 1);
    const demi = Math.round(24 + k * 72);
    ctx.fillStyle = "#68142a";
    ctx.fillRect(centre - demi, y, demi * 2, 1);
    ctx.fillStyle = "#d4a742";
    ctx.fillRect(centre - demi, y, 2, 1);
    ctx.fillRect(centre + demi - 2, y, 2, 1);
  }

  // Statues et gardes sculptés dans les alcôves latérales.
  for (const sx of [82, W - 94]) {
    ctx.fillStyle = "#7b6570";
    ctx.fillRect(sx - 10, 128, 22, 42);
    ctx.fillStyle = "#e1d5cb";
    ctx.fillRect(sx - 5, 116, 12, 12);
    ctx.fillRect(sx - 7, 128, 16, 28);
    ctx.fillStyle = "#b5a3a2";
    ctx.fillRect(sx - 9, 156, 20, 13);
  }

  // Lustres à flammes chaudes : métal, chaîne et lumière vacillante.
  for (const lx of [Math.round(W * 0.27), Math.round(W * 0.73)]) {
    ctx.fillStyle = "#5a3b27";
    ctx.fillRect(lx, 0, 1, 22);
    ctx.fillStyle = "#d3a43f";
    ctx.fillRect(lx - 13, 22, 27, 3);
    for (let i = 0; i < 5; i += 1) {
      const bx = lx - 10 + i * 5;
      ctx.fillStyle = "#b17a2f";
      ctx.fillRect(bx, 25, 2, 4);
      ctx.fillStyle = Math.sin(temps * 8 + i + lx) > -0.4 ? "#fff0a2" : "#e59636";
      ctx.fillRect(bx, 21, 2, 4);
    }
  }
}

// --- Végétation d'Aetheria ------------------------------------------------
// Trois silhouettes d'arbre au lieu d'une seule répétée. La version
// précédente empilait des amas de feuillage sur un tronc droit, ce qui, à
// cette échelle, donnait une forme évasée par le haut — une silhouette de
// palmier plutôt que d'arbre feuillu.

// Chêne : tronc épais, houppier large et bas, deux valeurs de feuillage.
export function drawOak(ctx, x, base, hauteur = 44, graine = 9, lumiere = -1) {
  const rnd = makeRandom(graine);
  const tronc = Math.max(3, Math.round(hauteur * 0.1));
  const hTronc = Math.round(hauteur * 0.38);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x - Math.round(tronc / 2), base - hTronc, tronc, hTronc);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x - Math.round(tronc / 2) + (lumiere < 0 ? 0 : tronc - 1), base - hTronc, 1, hTronc);
  // Racines
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x - tronc, base - 2, tronc * 2, 2);

  // Houppier : trois amas qui se chevauchent, plus large que haut.
  const cy = base - hauteur * 0.68;
  const r = hauteur * 0.34;
  for (const [dx, dy, ech] of [[-r * 0.55, 0.1 * r, 0.85], [r * 0.55, 0.14 * r, 0.8], [0, -0.22 * r, 1]]) {
    for (let i = 0; i < 30; i += 1) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * r * ech;
      const px = Math.round(x + dx + Math.cos(a) * d);
      const py = Math.round(cy + dy + Math.sin(a) * d * 0.7);
      // Le côté éclairé reçoit la valeur claire, l'autre la sombre.
      const cote = (px - x) * lumiere > 0;
      ctx.fillStyle = PALETTE[cote ? (rnd() > 0.6 ? "i" : "h") : (rnd() > 0.7 ? "h" : "g")];
      ctx.fillRect(px, py, 3, 3);
    }
  }
  // Quelques feuilles en lumière franche au sommet du côté éclairé.
  for (let i = 0; i < 7; i += 1) {
    ctx.fillStyle = PALETTE.j;
    ctx.fillRect(
      Math.round(x + lumiere * r * (0.3 + rnd() * 0.5)),
      Math.round(cy - r * (0.2 + rnd() * 0.5)), 2, 2
    );
  }
}

// Conifère : silhouette conique, pour les bosquets de montagne.
export function drawPine(ctx, x, base, hauteur = 38, graine = 4, lumiere = -1) {
  const rnd = makeRandom(graine);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x - 1, base - Math.round(hauteur * 0.2), 3, Math.round(hauteur * 0.2));
  const etages = 4;
  for (let e = 0; e < etages; e += 1) {
    const k = e / etages;
    const larg = Math.round(hauteur * 0.38 * (1 - k * 0.72));
    const y = Math.round(base - hauteur * (0.2 + k * 0.78));
    const h = Math.round(hauteur * 0.24);
    for (let i = 0; i < h; i += 1) {
      const l = Math.round(larg * (1 - i / h));
      ctx.fillStyle = PALETTE[rnd() > 0.55 ? "h" : "g"];
      ctx.fillRect(x - l, y - i, l * 2, 1);
      ctx.fillStyle = PALETTE.i;
      ctx.fillRect(x + lumiere * l, y - i, 1, 1);
    }
  }
}

// Buisson : masse basse, pour meubler les bords de route.
//
// L'ancienne version jetait vingt-deux rectangles de 3×2 sur un disque au
// hasard : de loin, cela donnait une tache verte sans silhouette, posée sur
// l'herbe sans y toucher. On le construit maintenant comme un volume —
// trois lobes qui se recouvrent, découpés COLONNE PAR COLONNE. Chaque
// colonne connaît son sommet, donc le buisson a une ligne de faîte
// irrégulière, un flanc éclairé, un dessous dans l'ombre et un pied posé au
// sol. C'est ce que fait déjà `drawOak` juste au-dessus, et c'est pour cela
// que le chêne se lit alors que le buisson ne se lisait pas.
// `teintes` accepte quatre couleurs (ombre, corps, éclairé, lumière) pour
// que le buisson appartienne à la famille de verts du décor où il pousse :
// les clés fixes de la gamme historique juraient au milieu des palettes
// d'Aetheria, plus froides.
export function drawBush(ctx, x, base, taille = 10, graine = 6, lumiere = -1, teintes = null) {
  const rnd = makeRandom(graine);
  const VERTS = teintes || [PALETTE.g, PALETTE.h, PALETTE.i, PALETTE.j];
  const demi = Math.max(4, Math.round(taille));
  const haut = Math.max(4, Math.round(taille * 0.92));
  // Trois lobes de tailles différentes : le grand au centre, deux plus bas
  // sur les côtés. Leurs demi-largeurs varient avec la graine, sinon tous
  // les buissons d'un même décor seraient jumeaux.
  const lobes = [
    { dx: -demi * (0.5 + rnd() * 0.14), rx: demi * 0.52, ry: haut * (0.62 + rnd() * 0.16) },
    { dx: demi * (0.06 - rnd() * 0.12), rx: demi * 0.66, ry: haut },
    { dx: demi * (0.48 + rnd() * 0.16), rx: demi * 0.46, ry: haut * (0.55 + rnd() * 0.18) }
  ];
  const sommet = (dx) => {
    let h = 0;
    for (const lobe of lobes) {
      const d = (dx - lobe.dx) / lobe.rx;
      if (Math.abs(d) >= 1) continue;
      h = Math.max(h, lobe.ry * Math.sqrt(1 - d * d));
    }
    return h;
  };
  // Petites dents de feuillage sur le contour : une courbe parfaitement
  // lisse ferait un champignon, pas un branchage.
  const dent = (dx) => (Math.abs(dx) % 3 === 0 ? 1 : 0) + (rnd() > 0.78 ? 1 : 0);

  for (let dx = -demi; dx <= demi; dx += 1) {
    const h = Math.round(sommet(dx));
    if (h < 1) continue;
    const hauteurColonne = h + dent(dx);
    const px = Math.round(x + dx);
    // Le flanc tourné vers le soleil s'éclaire, l'autre reste sombre : c'est
    // ce dégradé horizontal qui donne le volume à une masse de feuilles.
    const expose = (dx / demi) * lumiere;
    for (let i = 0; i < hauteurColonne; i += 1) {
      const k = i / hauteurColonne;
      let teinte = 1;
      if (k < 0.2) teinte = 0;                        // dessous, à l'ombre
      else if (expose > 0.1 && k > 0.45) teinte = 2;  // flanc au soleil
      if (k > 0.82 && expose > -0.25) teinte = 2;     // crête éclairée
      if (k > 0.9 && expose > 0.25) teinte = 3;       // sommet en pleine lumière
      ctx.fillStyle = VERTS[teinte];
      ctx.fillRect(px, base - i, 1, 1);
    }
    // Contour supérieur sombre d'un pixel : il détache le buisson du fond,
    // exactement comme le liseré des sprites.
    ctx.fillStyle = VERTS[0];
    ctx.fillRect(px, base - hauteurColonne, 1, 1);
  }

  // Quelques feuilles franchement claires du côté du soleil, et deux baies :
  // ce sont ces accents qui font lire « végétal » et non « masse verte ».
  for (let i = 0; i < 5; i += 1) {
    const dx = Math.round((0.15 + rnd() * 0.7) * demi * lumiere);
    const h = sommet(dx);
    if (h < 2) continue;
    const py = Math.round(base - h * (0.45 + rnd() * 0.45));
    ctx.fillStyle = VERTS[rnd() > 0.55 ? 3 : 2];
    ctx.fillRect(Math.round(x + dx), py, 2, 1);
  }
  for (let i = 0; i < 2; i += 1) {
    const dx = Math.round((rnd() - 0.5) * demi * 1.2);
    const h = sommet(dx);
    if (h < 3) continue;
    ctx.fillStyle = PALETTE.q;
    ctx.fillRect(Math.round(x + dx), Math.round(base - h * (0.3 + rnd() * 0.4)), 1, 1);
  }

  // Pied du buisson : une ombre courte au sol, du côté opposé à la lumière.
  // Sans elle, la masse reste posée « devant » l'herbe au lieu d'y pousser.
  const avant = ctx.globalAlpha;
  ctx.globalAlpha = avant * 0.34;
  ctx.fillStyle = VERTS[0];
  ctx.fillRect(Math.round(x - demi * 0.9 - lumiere * 2), base + 1, Math.round(demi * 1.8), 1);
  ctx.globalAlpha = avant;
}

// --- Ciel -----------------------------------------------------------------

// Nuage pixel art : des amas arrondis avec un dessous plat et un liseré clair
// au sommet. Un nuage tramé se lit comme du bruit ; celui-ci a une forme.
export function drawCloud(ctx, x, y, largeur, graine = 2, teinte = "6", ombre = "5") {
  const rnd = makeRandom(graine);
  const couleurNuage = teint(teinte);
  const couleurOmbre = teint(ombre);
  const bosses = 3 + Math.floor(rnd() * 3);
  const hauteur = Math.round(largeur * 0.34);
  // Corps : plusieurs disques alignés sur une base commune.
  for (let i = 0; i < bosses; i += 1) {
    const bx = Math.round(x + (i / (bosses - 1 || 1)) * (largeur - hauteur));
    const r = Math.round(hauteur * (0.5 + rnd() * 0.5));
    for (let dy = 0; dy < r; dy += 1) {
      const l = Math.round(2 * Math.sqrt(Math.max(0, r * r - (r - dy) * (r - dy))));
      ctx.fillStyle = couleurOmbre;
      ctx.fillRect(bx + Math.round(r - l / 2), y + hauteur - r + dy, l, 1);
    }
  }
  // Dessous plat
  ctx.fillStyle = couleurOmbre;
  ctx.fillRect(x, y + hauteur - 2, largeur, 2);
  // Sommet éclairé : c'est ce liseré qui donne le volume.
  for (let i = 0; i < bosses; i += 1) {
    const bx = Math.round(x + (i / (bosses - 1 || 1)) * (largeur - hauteur));
    const r = Math.round(hauteur * (0.5 + rnd() * 0.5));
    for (let dy = 0; dy < Math.round(r * 0.45); dy += 1) {
      const l = Math.round(2 * Math.sqrt(Math.max(0, r * r - (r - dy) * (r - dy))));
      ctx.fillStyle = couleurNuage;
      ctx.fillRect(bx + Math.round(r - l / 2), y + hauteur - r + dy, l, 1);
    }
  }
}

// --- Vie ------------------------------------------------------------------
// De minuscules silhouettes suffisent à rendre une cité habitée. Six pixels
// de haut, deux valeurs, une tache de couleur pour le vêtement.

export function drawTinyPerson(ctx, x, base, teinte = "p", temps = 0, phase = 0, marche = 0, echelle = 1) {
  const pas = marche > 0 ? Math.round(Math.sin(temps * 6 + phase)) : 0;
  const rect = (dx, dy, w, h, couleur) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(Math.round(x + dx * echelle), Math.round(base + dy * echelle), Math.max(1, Math.round(w * echelle)), Math.max(1, Math.round(h * echelle)));
  };
  const cheveux = ["#3a2418", "#805032", "#25212a", "#b38a52"][Math.abs(Math.round(phase * 7)) % 4];
  rect(1 - pas, -4, 2, 4, "#353443");
  rect(4 + pas, -4, 2, 4, "#292534");
  rect(-pas, -1, 3, 1, "#1a151c");
  rect(4 + pas, -1, 3, 1, "#1a151c");
  rect(1, -9, 5, 6, teint(teinte));
  rect(0, -8, 1, 4, teint(teinte));
  rect(6, -8, 1, 4, teint(teinte));
  rect(0, -4, 1, 1, "#e8b98c");
  rect(6, -4, 1, 1, "#e8b98c");
  rect(1, -4, 5, 1, "#4a3524");
  rect(3, -4, 1, 1, "#dbbc71");
  rect(2, -13, 3, 4, "#e8b98c");
  rect(2, -13, 3, 1, cheveux);
  rect(1, -12, 1, 2, cheveux);
  rect(2, -11, 1, 1, "#32232a");
  rect(4, -11, 1, 1, "#32232a");
  rect(3, -10, 1, 1, "#cb9974");
}

// Charrette tirée : elle traverse lentement la route et donne l'échelle.
export function drawCart(ctx, x, base, temps = 0) {
  // Cheval
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x, base - 9, 11, 5);
  ctx.fillRect(x + 9, base - 12, 4, 4);
  ctx.fillRect(x + 1, base - 4, 2, 4);
  ctx.fillRect(x + 8, base - 4, 2, 4);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x, base - 9, 11, 1);
  // Timon et caisse
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x - 4, base - 7, 5, 1);
  ctx.fillRect(x - 18, base - 11, 15, 7);
  ctx.fillStyle = PALETTE.c;
  ctx.fillRect(x - 18, base - 11, 15, 1);
  // Roues, dont les rayons tournent
  const angle = temps * 3;
  for (const rx of [x - 15, x - 6]) {
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(rx - 3, base - 7, 7, 7);
    ctx.fillStyle = PALETTE.b;
    ctx.fillRect(rx - 2, base - 6, 5, 5);
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(rx + Math.round(Math.cos(angle) * 2), base - 4 + Math.round(Math.sin(angle) * 2), 1, 1);
  }
}

// Clôture de bois : elle borde la route et casse l'horizontale du sol.
export function drawFence(ctx, x0, x1, base, temps = 0) {
  ctx.fillStyle = PALETTE.a;
  for (let x = x0; x < x1; x += 9) {
    const h = 9 + (x % 3);
    ctx.fillRect(x, base - h, 2, h);
  }
  ctx.fillRect(x0, base - 8, x1 - x0, 2);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x0, base - 8, x1 - x0, 1);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x0, base - 4, x1 - x0, 2);
}
