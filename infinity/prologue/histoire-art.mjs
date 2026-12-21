// Boîte à outils pixel art de la cinématique.
//
// Tout est dessiné à la main sur un canvas de 480 × 270 — la résolution
// interne d'un RPG 16 bits — puis agrandi en nombres entiers avec
// `image-rendering: pixelated`. Aucun asset externe : ni image à charger, ni
// 404 possible, et la cinématique démarre sans écran d'attente.
//
// Deux familles de dessin cohabitent :
//   • les SPRITES, écrits à la main sous forme de grilles de caractères, pour
//     tout ce qui doit être reconnaissable (chevalier, dragon, démon…) ;
//   • les DÉCORS, générés par des fonctions déterministes (montagnes, forêts,
//     cités, océans) — un décor peint pixel par pixel coûterait des milliers
//     de lignes pour un résultat moins souple.
//
// Les deux partagent une palette unique : c'est elle qui fait tenir l'ensemble
// visuellement, bien plus que le niveau de détail.

// --- Palette --------------------------------------------------------------
// Volontairement courte, comme sur les machines de l'époque. Chaque famille
// existe en plusieurs valeurs pour permettre un vrai modelé sans jamais
// sortir de la gamme.
export const PALETTE = Object.freeze({
  ".": null,
  "0": "#0b0713",
  "1": "#1a1224",
  "2": "#2d2038",
  "3": "#48354f",
  "4": "#6b5068",
  "5": "#9a7d8c",
  "6": "#d8c3b4",
  "7": "#f6ecd8",
  a: "#3a1f14",
  b: "#6b3a1e",
  c: "#a9662f",
  d: "#e0a355",
  e: "#ffd98a",
  f: "#fff3c4",
  g: "#0f3a2f",
  h: "#1d6b45",
  i: "#3fa35c",
  j: "#8fd97a",
  k: "#10243f",
  l: "#1d4a7a",
  m: "#3d8cc4",
  n: "#8fd9f2",
  o: "#4a0f1a",
  p: "#a11f2b",
  q: "#e8492f",
  r: "#ff9f43",
  s: "#2a1147",
  t: "#5c2a8f",
  u: "#9b5de5",
  v: "#d9a7ff",
  w: "#3a3f4a",
  x: "#6e7787",
  y: "#b6c0cf",
  z: "#e8f0ff"
});

// Résout une couleur. Les primitives acceptent indifféremment une CLÉ de la
// gamme historique ("3", "e") ou une couleur littérale ("#c9b79a").
//
// C'est ce qui permet aux scènes d'Aetheria de passer leurs propres familles
// de matières (voir histoire-palettes.mjs) sans réécrire chaque primitive :
// la gamme ci-dessus reste la valeur par défaut pour les scènes sombres, mais
// elle ne s'impose plus à tout le décor. Auparavant, la pierre, les montagnes
// et les toits puisaient tous dans les mêmes cases gris-violet, et le monde
// entier se confondait en une seule masse.
export function teint(couleur) {
  if (typeof couleur === "string" && couleur.charCodeAt(0) === 35) return couleur;
  return PALETTE[couleur] || couleur;
}

// --- Sprites --------------------------------------------------------------
// Une grille de caractères, un caractère par pixel. `.` laisse transparent.
// Écrire les silhouettes à la main est ce qui distingue du « rectangle
// approximatif » : la lisibilité d'un sprite 16 bits tient à son contour.

export function decodeSprite(lignes) {
  const hauteur = lignes.length;
  const largeur = Math.max(...lignes.map((l) => l.length));
  return { largeur, hauteur, lignes };
}

// Dessine un sprite, avec agrandissement entier et teinte optionnelle.
// `teinte` remplace toutes les couleurs opaques : c'est ainsi qu'on obtient
// les silhouettes des armées et des dieux sans dupliquer les sprites.
export function drawSprite(ctx, sprite, x, y, options = {}) {
  const { echelle = 1, teinte = null, palette = null, alpha = 1, miroir = false } = options;
  if (alpha <= 0) return;
  const memeAlpha = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = memeAlpha * alpha;
  const { lignes, largeur } = sprite;
  for (let ligne = 0; ligne < lignes.length; ligne += 1) {
    const texte = lignes[ligne];
    for (let colonne = 0; colonne < texte.length; colonne += 1) {
      const cle = texte[colonne];
      const couleur = palette?.[cle] || PALETTE[cle];
      if (!couleur) continue;
      const cx = miroir ? largeur - 1 - colonne : colonne;
      ctx.fillStyle = teinte || couleur;
      ctx.fillRect(
        Math.round(x + cx * echelle),
        Math.round(y + ligne * echelle),
        Math.round(x + (cx + 1) * echelle) - Math.round(x + cx * echelle),
        Math.round(y + (ligne + 1) * echelle) - Math.round(y + ligne * echelle)
      );
    }
  }
  ctx.globalAlpha = memeAlpha;
}

export function spriteWidth(sprite, echelle = 1) {
  return sprite.largeur * echelle;
}

export function spriteHeight(sprite, echelle = 1) {
  return sprite.hauteur * echelle;
}

// --- Aléatoire déterministe ----------------------------------------------
// Les décors doivent être identiques d'une lecture à l'autre : une montagne
// qui change de forme à chaque « Rejouer » donnerait l'impression d'un bug.
export function makeRandom(graine) {
  let etat = graine >>> 0 || 1;
  return () => {
    etat ^= etat << 13; etat >>>= 0;
    etat ^= etat >> 17;
    etat ^= etat << 5; etat >>>= 0;
    return etat / 4294967296;
  };
}

// --- Tramage --------------------------------------------------------------
// Le dégradé lisse n'existe pas en 16 bits : on passe d'une teinte à l'autre
// par un damier. C'est le détail qui fait « machine d'époque » plutôt que
// « rectangle avec un linear-gradient ».
const TRAME = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

// La trame est ancrée sur les coordonnées ABSOLUES du canvas, jamais sur la
// position dans le rectangle : un ciel peint ligne par ligne relisait sinon
// toujours la même rangée de la matrice, et le dégradé sortait en colonnes
// verticales au lieu d'un damier.
export function ditherFill(ctx, x, y, largeur, hauteur, couleurA, couleurB, melange) {
  const seuil = Math.max(0, Math.min(1, melange)) * 16;
  for (let dy = 0; dy < hauteur; dy += 1) {
    const rangee = TRAME[(y + dy) & 3];
    for (let dx = 0; dx < largeur; dx += 1) {
      ctx.fillStyle = rangee[(x + dx) & 3] < seuil ? couleurB : couleurA;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}

// --- Couches statiques mises en cache -------------------------------------
// Le tramage se paie cher : un ciel de 480 × 270 demande 129 600 `fillRect`,
// et le recalculer à chaque image plafonnait la cinématique à une douzaine
// d'images par seconde. Or ces couches ne dépendent que de leur taille et de
// leurs teintes — jamais du temps. On les peint donc UNE fois sur une surface
// hors écran, puis on se contente de les recopier.
//
// En dehors d'un navigateur (les tests tournent sous Node), aucune surface
// n'est disponible : on retombe alors sur le dessin direct, si bien que les
// vérifications exercent bien le vrai code de tramage.
const COUCHES = new Map();
const COUCHES_MAX = 24;

function creerSurface(largeur, hauteur) {
  try {
    if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(largeur, hauteur);
    if (typeof document !== "undefined" && document.createElement) {
      const surface = document.createElement("canvas");
      surface.width = largeur;
      surface.height = hauteur;
      return surface;
    }
  } catch {
    return null;
  }
  return null;
}

function couchePeinte(cle, largeur, hauteur, peindre) {
  const connue = COUCHES.get(cle);
  if (connue) return connue;
  const surface = creerSurface(largeur, hauteur);
  if (!surface) return null;
  const pinceau = surface.getContext("2d");
  if (!pinceau) return null;
  peindre(pinceau);
  // Le nombre de clés distinctes est petit et fixe (quelques ciels, quelques
  // vignettes). Le plafond n'est là que pour interdire toute dérive.
  if (COUCHES.size >= COUCHES_MAX) COUCHES.delete(COUCHES.keys().next().value);
  COUCHES.set(cle, surface);
  return surface;
}

// Ouvert aux scènes : un décor entièrement fixe (un parchemin, un fond de
// taverne) se déclare ici une fois et se recopie ensuite.
export function coucheStatique(cle, largeur, hauteur, peindre) {
  return couchePeinte(cle, largeur, hauteur, peindre);
}

// Libère les couches : appelé à l'arrêt de la cinématique, pour ne rien
// laisser en mémoire une fois qu'on est revenu au menu.
export function clearLayerCache() {
  COUCHES.clear();
}

// Ciel tramé : une bande par palier, du haut vers le bas.
// Mélange linéaire de deux couleurs hexadécimales.
function melanger(a, b, k) {
  const lire = (c) => [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16)
  ];
  const [r1, v1, b1] = lire(a);
  const [r2, v2, b2] = lire(b);
  const composante = (x, y) => Math.round(x + (y - x) * k).toString(16).padStart(2, "0");
  return "#" + composante(r1, r2) + composante(v1, v2) + composante(b1, b2);
}

// Ciel en BANDES PLATES quantifiées, avec tramage UNIQUEMENT à la jointure
// entre deux bandes.
//
// La version précédente tramait toute la surface, du haut de l'écran jusqu'à
// l'horizon : le damier finissait par se lire comme une texture de grillage
// posée sur chaque scène, et non comme un dégradé. Un vrai ciel 16 bits est
// fait de larges aplats francs, et le tramage n'intervient que sur quelques
// lignes, là où deux teintes se rejoignent.
function peindreCiel(ctx, largeur, hauteur, teintes) {
  // Dégradé 16-bit propre. La trame couvrait auparavant CHAQUE ligne du ciel :
  // le motif de damier devenait plus présent que les nuages. Quinze valeurs
  // suffisent à produire une montée douce ; le dithering ne sert plus que de
  // couture sur une bande très étroite entre deux valeurs.
  const NIVEAUX = 15;
  const segments = teintes.length - 1;
  const couleurs = [];
  for (let i = 0; i < NIVEAUX; i += 1) {
    const position = (i / (NIVEAUX - 1)) * segments;
    const index = Math.min(segments - 1, Math.floor(position));
    couleurs.push(melanger(teintes[index], teintes[index + 1], position - index));
  }

  for (let y = 0; y < hauteur; y += 1) {
    // Courbe légèrement accélérée vers le bas : le ciel s'éclaircit plus vite
    // près de l'horizon que près du zénith, comme dans la réalité.
    const k = Math.pow(y / Math.max(1, hauteur - 1), 0.82) * (NIVEAUX - 1);
    const bas = Math.min(NIVEAUX - 2, Math.floor(k));
    const fraction = k - bas;
    if (fraction > 0.42 && fraction < 0.58) {
      ditherFill(ctx, 0, y, largeur, 1, couleurs[bas], couleurs[bas + 1], (fraction - 0.42) / 0.16);
    } else {
      ctx.fillStyle = fraction < 0.5 ? couleurs[bas] : couleurs[bas + 1];
      ctx.fillRect(0, y, largeur, 1);
    }
  }
}


export function drawSkyGradient(ctx, largeur, hauteur, teintes) {
  const couche = couchePeinte(
    `ciel:${largeur}x${hauteur}:${teintes.join("|")}`,
    largeur, hauteur,
    (pinceau) => peindreCiel(pinceau, largeur, hauteur, teintes)
  );
  if (couche) ctx.drawImage(couche, 0, 0);
  else peindreCiel(ctx, largeur, hauteur, teintes);
}

// --- Décors ---------------------------------------------------------------

// Chaîne de montagnes : déplacement du point milieu, puis quantification sur
// la grille de pixels. Le résultat garde des arêtes nettes, jamais lissées.
export function drawRidge(ctx, options) {
  const {
    largeur, base, hauteur, couleur, couleurCrete = null,
    couleurOmbre = null, couleurNeige = null,
    graine = 1, rugosite = 0.55, decalage = 0, neige = 0, x0 = 0,
    lumiere = -1, escarpement = 1
  } = options;
  const rnd = makeRandom(graine);
  // Déplacement du point milieu sur une grille en puissance de deux : chaque
  // passe divise l'intervalle par deux ET l'amplitude, si bien que TOUS les
  // points finissent renseignés. Une première version ne semait que quelques
  // colonnes et laissait le reste à zéro : la crête sortait en pics d'un pixel
  // au lieu d'une ligne de montagnes.
  let taille = 1;
  while (taille < largeur) taille *= 2;
  const points = new Float32Array(taille + 1);
  points[0] = rnd() * hauteur;
  points[taille] = rnd() * hauteur;
  let amplitude = hauteur;
  for (let pas = taille; pas > 1; pas = pas / 2) {
    const demi = pas / 2;
    for (let i = demi; i < taille; i += pas) {
      const moyenne = (points[i - demi] + points[i + demi]) / 2;
      points[i] = moyenne + (rnd() - 0.5) * amplitude * rugosite;
    }
    amplitude *= 0.62;
  }
  // Recadrage sur [0, hauteur] : le déplacement peut sortir des bornes, et une
  // crête tronquée par le haut de l'écran se voit tout de suite.
  let mini = Infinity;
  let maxi = -Infinity;
  for (let i = 0; i <= taille; i += 1) {
    if (points[i] < mini) mini = points[i];
    if (points[i] > maxi) maxi = points[i];
  }
  const etendue = Math.max(0.001, maxi - mini);
  for (let i = 0; i <= taille; i += 1) {
    points[i] = ((points[i] - mini) / etendue) * hauteur;
  }
  // MASSIFS. Le déplacement seul donne un bruit d'amplitude régulière : une
  // frise de bosses toutes semblables, qui se lisait comme une longue bande
  // horizontale. On module donc l'altitude par une houle lente (trois sinus de
  // périodes incommensurables) : la chaîne alterne alors de vrais massifs et
  // de vraies vallées, et certains sommets dominent nettement les autres.
  //
  // La houle module l'altitude AU-DESSUS D'UN PLANCHER, elle ne la multiplie
  // pas : une multiplication écrasait les creux jusqu'à un pixel de haut, et
  // la chaîne se brisait en colonnes isolées au lieu de descendre en vallées.
  // Le plancher garantit qu'aucune colonne ne passe sous un cinquième de la
  // hauteur nominale, quel que soit le tirage.
  const PLANCHER = 0.14;
  const phase = (graine % 97) * 0.37;
  for (let i = 0; i <= taille; i += 1) {
    const u = (i / taille) * Math.PI * 2;
    const houle =
      Math.sin(u * 1 + phase) * 0.5 +
      Math.sin(u * 2.7 + phase * 1.9) * 0.3 +
      Math.sin(u * 5.3 + phase * 0.6) * 0.2;
    // `escarpement` redresse la distribution des altitudes : au-dessus de 1,
    // les hauteurs moyennes redescendent et seuls quelques points restent
    // hauts. On obtient des PICS qui dominent des cols, au lieu du moutonnement
    // d'amplitude uniforme qui se lisait comme une bande horizontale.
    const n = Math.pow(points[i] / hauteur, escarpement);
    const facteur = 0.4 + (houle * 0.5 + 0.5) * 0.9;
    points[i] = Math.min(
      hauteur,
      hauteur * PLANCHER + hauteur * n * facteur * (1 - PLANCHER)
    );
  }

  const rndNeige = makeRandom((graine ^ 0x9e3779b9) >>> 0);
  const teinteOmbre = couleurOmbre ? teint(couleurOmbre) : null;
  const [neigeClaire, neigeOmbre] = couleurNeige
    ? [teint(couleurNeige[0]), teint(couleurNeige[1] || couleurNeige[0])]
    : [PALETTE["7"], PALETTE["6"]];
  const teinteBase = teint(couleur);

  // Hauteur d'une colonne, après bouclage — le défilement (parallaxe) boucle
  // sur la grille et non sur la largeur de l'écran, sinon la crête sauterait
  // au raccord.
  const altitude = (x) => {
    const source = (((x + decalage) % taille) + taille) % taille;
    return Math.max(1, Math.round(points[source]));
  };

  for (let x = 0; x < largeur; x += 1) {
    const h = altitude(x);
    const sommet = base - h;
    ctx.fillStyle = teinteBase;
    ctx.fillRect(x0 + x, sommet, 1, base - sommet);

    // VERSANTS. La pente locale décide de l'éclairage : un versant qui descend
    // du côté du soleil le reçoit, l'autre reste dans l'ombre. C'est ce qui
    // donne du volume à une masse qui, autrement, restait un aplat découpé.
    if (teinteOmbre) {
      const pente = altitude(x + 2) - altitude(x - 2);
      // pente > 0 : le terrain monte vers la droite, donc sa face gauche est
      // exposée. Avec une lumière venue de la gauche (lumiere = -1), c'est
      // l'inverse qui tombe dans l'ombre.
      if (pente * lumiere > 1) {
        const profondeur = Math.min(h - 1, 2 + Math.round(Math.abs(pente) * 0.7));
        ctx.fillStyle = teinteOmbre;
        ctx.fillRect(x0 + x, sommet, 1, profondeur);
      }
      // Grandes facettes rocheuses : une montagne n'est pas seulement une
      // silhouette remplie. Deux fréquences lentes ouvrent des vallées et des
      // plans d'ombre qui descendent sous les crêtes sans former de rayures.
      const facette = Math.sin((x + graine * 0.7) * 0.047) + Math.sin((x - graine) * 0.019) * 0.58;
      if (h > hauteur * 0.48 && facette > 0.72) {
        const debutFacette = sommet + Math.round(h * (0.18 + Math.abs(Math.sin(x * 0.031)) * 0.12));
        const hauteurFacette = Math.max(2, Math.round(h * 0.34 * Math.min(1, facette - 0.38)));
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = teinteOmbre;
        ctx.fillRect(x0 + x, debutFacette, 1, hauteurFacette);
        ctx.globalAlpha = 1;
      }
    }
    if (couleurCrete) {
      ctx.fillStyle = teint(couleurCrete);
      ctx.fillRect(x0 + x, sommet, 1, 1);
    }

    // NEIGE. Elle ne coiffe que les SOMMETS, jamais toute la crête.
    //
    // Les hauteurs sont normalisées : avec un seuil bas, la plupart des
    // colonnes le dépassaient et la « neige » devenait une bande crème
    // continue le long de tout le relief — un liseré qui avait tout l'air d'un
    // défaut de masque entre deux couches. Le seuil est donc calé haut, et sa
    // limite ondule pour épouser le relief. La neige descend en outre dans les
    // creux voisins des sommets, et porte son ombre bleutée du côté opposé au
    // soleil : c'est une vraie couverture, plus un contour.
    if (neige > 0) {
      const seuil = hauteur * (0.62 + neige * 0.34) + (rndNeige() - 0.5) * hauteur * 0.14;
      if (h > seuil) {
        const epaisseur = Math.round((h - seuil) * 0.75);
        if (epaisseur >= 1) {
          ctx.fillStyle = neigeClaire;
          ctx.fillRect(x0 + x, sommet, 1, epaisseur);
          // Ombre de la neige : bleutée, du côté opposé au soleil.
          const pente = altitude(x + 2) - altitude(x - 2);
          if (pente * lumiere > 0) {
            ctx.fillStyle = neigeOmbre;
            ctx.fillRect(x0 + x, sommet, 1, Math.max(1, Math.round(epaisseur * 0.5)));
          }
          // Frange irrégulière : la limite des neiges n'est pas une courbe.
          ctx.fillStyle = neigeOmbre;
          ctx.fillRect(x0 + x, sommet + epaisseur, 1, rndNeige() > 0.5 ? 2 : 1);
          // Crevasses bleues ponctuelles : elles descendent dans quelques
          // vallées et empêchent la calotte de se lire comme un simple liseré.
          if (epaisseur > 3 && (x + graine) % 17 === 0) {
            ctx.fillRect(x0 + x, sommet + 1, 1, epaisseur + 3);
            if (epaisseur > 5) ctx.fillRect(x0 + x + 1, sommet + epaisseur, 1, 3);
          }
        }
      }
    }
  }
}

// Forêt : des conifères de tailles variées, alignés sur la grille.
export function drawForest(ctx, options) {
  const { x0, x1, base, densite = 0.5, graine = 7, teintes = ["g", "h", "i"], echelle = 1 } = options;
  const rnd = makeRandom(graine);
  for (let x = x0; x < x1; x += Math.max(2, Math.round(3 * echelle))) {
    if (rnd() > densite) continue;
    const h = Math.round((5 + rnd() * 7) * echelle);
    const l = Math.max(2, Math.round(h * 0.55));
    const teinte = PALETTE[teintes[Math.floor(rnd() * teintes.length)]];
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(x + Math.floor(l / 2), base - 2, 1, 2);
    for (let etage = 0; etage < 3; etage += 1) {
      const larg = Math.max(1, l - etage * Math.round(l / 4));
      const hy = base - 2 - Math.round((h * (etage + 1)) / 3);
      ctx.fillStyle = teinte;
      ctx.fillRect(x + Math.floor((l - larg) / 2), hy, larg, Math.max(1, Math.round(h / 3)));
    }
  }
}

// Cité : des tours et des toits, avec des fenêtres qui s'allument.
export function drawCity(ctx, options) {
  const {
    x0, x1, base, graine = 11, temps = 0,
    teinte = "3", teinteToit = "o", lumiere = "e", toiture = "pente"
  } = options;
  const rnd = makeRandom(graine);
  let x = x0;
  while (x < x1) {
    const l = 6 + Math.floor(rnd() * 9);
    const h = 10 + Math.floor(rnd() * 26);
    ctx.fillStyle = teint(teinte);
    ctx.fillRect(x, base - h, l, h);
    ctx.fillStyle = teint(teinteToit);
    if (toiture === "ruine") {
      // Une ville bombardée n'aligne pas une frise de triangles parfaits.
      // Corniches rompues, cheminées et pans manquants gardent la silhouette
      // lisible comme de l'architecture, sans ressembler à des pyramides.
      ctx.fillRect(x - 1, base - h - 2, l + 2, 2);
      if (rnd() > 0.42) ctx.fillRect(x + 1, base - h - 5, 2, 3);
      if (rnd() > 0.64) ctx.fillRect(x + l - 3, base - h - 4, 2, 2);
      ctx.fillStyle = teint(teinte);
      if (rnd() > 0.55) ctx.fillRect(x + Math.floor(l / 2), base - h - 2, 3, 2);
    } else {
      for (let i = 0; i < Math.floor(l / 2); i += 1) {
        ctx.fillRect(x + i, base - h - Math.floor(l / 2) + i, l - i * 2, 1);
      }
    }
    // Fenêtres : le scintillement vient d'un décalage de phase par fenêtre.
    for (let fy = base - h + 3; fy < base - 3; fy += 5) {
      for (let fx = x + 2; fx < x + l - 2; fx += 4) {
        const phase = (fx * 13 + fy * 7) % 100;
        const vif = Math.sin(temps * 1.4 + phase) > -0.3;
        ctx.fillStyle = vif ? teint(lumiere) : PALETTE["2"];
        ctx.fillRect(fx, fy, 2, 2);
      }
    }
    x += l + 1 + Math.floor(rnd() * 3);
  }
}

// Océan : des lignes d'écume qui défilent, jamais une surface plate.
export function drawSea(ctx, options) {
  const {
    x0, x1, y0, y1, temps = 0, graine = 3,
    fond = PALETTE.k, surface = PALETTE.l,
    ecume = PALETTE.n, reflet = PALETTE.m
  } = options;
  const hauteur = Math.max(1, y1 - y0);
  // Le fond est la valeur SOMBRE, la surface la valeur claire : l'eau
  // s'éclaircit en venant vers nous. Ces deux valeurs viennent désormais de la
  // palette de scène — le lac n'est donc plus condamné au bleu nuit qui le
  // faisait passer pour une zone noire découpée dans le décor.
  for (let y = 0; y < hauteur; y += 1) {
    ditherFill(
      ctx, x0, y0 + y, x1 - x0, 1,
      teint(fond), teint(surface), Math.pow(y / hauteur, 0.72)
    );
  }
  const rnd = makeRandom(graine);
  // Vaguelettes : deux valeurs et une dérive lente, pour que l'eau vive.
  for (let i = 0; i < 44; i += 1) {
    const base = rnd();
    const y = y0 + Math.floor(base * hauteur);
    const derive = Math.sin(temps * 0.8 + base * 30) * 12;
    const largeurZone = Math.max(1, x1 - x0);
    const x = x0 + (((Math.floor(base * largeurZone + derive) % largeurZone) + largeurZone) % largeurZone);
    const l = 3 + Math.floor(rnd() * 7);
    ctx.fillStyle = teint(base > 0.72 ? ecume : reflet);
    ctx.fillRect(x, y, l, 1);
    // Ombre juste sous la crête : c'est elle qui donne du relief à la vague.
    if (base > 0.5) {
      ctx.fillStyle = teint(fond);
      ctx.fillRect(x + 1, y + 1, Math.max(1, l - 2), 1);
    }
  }
  // Traînée de lumière : une colonne de reflets alignés sous la source, comme
  // le chemin que trace le soleil — ou la lune — sur un lac.
  const colonne = x0 + Math.round((x1 - x0) * 0.34);
  for (let y = 0; y < hauteur; y += 2) {
    if (rnd() > 0.42) continue;
    const l = 1 + Math.round((y / hauteur) * 5);
    ctx.fillStyle = teint(ecume);
    ctx.fillRect(
      colonne + Math.round(Math.sin(temps * 0.6 + y * 0.4) * 3) - Math.round(l / 2),
      y0 + y, l, 1
    );
  }
}

// Sol de pierre ou de terre, avec un liseré irrégulier sur l'arête.
export function drawGround(ctx, options) {
  const { x0, x1, y, hauteur, couleur, couleurArete = null, graine = 5 } = options;
  ctx.fillStyle = couleur;
  ctx.fillRect(x0, y, x1 - x0, hauteur);
  if (couleurArete) {
    const rnd = makeRandom(graine);
    for (let x = x0; x < x1; x += 1) {
      ctx.fillStyle = couleurArete;
      ctx.fillRect(x, y - (rnd() > 0.82 ? 1 : 0), 1, 1);
    }
  }
}

// --- Particules -----------------------------------------------------------
// Un seul système, réutilisé pour la pluie, la neige, les braises, la
// poussière et la magie. Les particules mortes sont recyclées en place : la
// cinématique n'alloue donc rien après son démarrage.
export class ParticleField {
  constructor(max = 160) {
    this.max = max;
    this.items = [];
    for (let i = 0; i < max; i += 1) {
      this.items.push({
        vie: 0, x: 0, y: 0, vx: 0, vy: 0, gravite: 0,
        duree: 1, couleur: "7", taille: 1, fondu: true, enroule: null
      });
    }
    this.curseur = 0;
  }

  emit(spec) {
    // On écrase la plus ancienne : jamais de tableau qui grandit.
    const p = this.items[this.curseur];
    this.curseur = (this.curseur + 1) % this.max;
    p.x = spec.x; p.y = spec.y;
    p.vx = spec.vx || 0; p.vy = spec.vy || 0;
    p.gravite = spec.gravite || 0;
    p.duree = spec.duree || 1;
    p.vie = p.duree;
    p.couleur = spec.couleur || "7";
    p.taille = spec.taille || 1;
    p.fondu = spec.fondu !== false;
    p.enroule = spec.enroule || null;
  }

  update(dt) {
    for (const p of this.items) {
      if (p.vie <= 0) continue;
      p.vie -= dt;
      p.vy += p.gravite * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Pluie et neige tournent en boucle plutôt que de mourir : le champ
      // reste plein sans réémission continue.
      if (p.enroule) {
        if (p.y > p.enroule.bas) { p.y = p.enroule.haut; p.vie = p.duree; }
        if (p.x > p.enroule.droite) p.x = p.enroule.gauche;
        if (p.x < p.enroule.gauche) p.x = p.enroule.droite;
      }
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      if (p.vie <= 0) continue;
      const a = p.fondu ? Math.min(1, p.vie / p.duree) : 1;
      // En dessous, le pixel scintille sans rien apporter à la lecture.
      if (a < 0.25) continue;
      ctx.fillStyle = PALETTE[p.couleur] || p.couleur;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.taille, p.taille);
    }
  }

  clear() {
    for (const p of this.items) p.vie = 0;
  }

  get actives() {
    return this.items.reduce((n, p) => n + (p.vie > 0 ? 1 : 0), 0);
  }
}

// --- Effets ---------------------------------------------------------------

// Éclair : une ligne brisée qui se subdivise. Déterministe pour une graine
// donnée, afin que la foudre tombe toujours au même endroit.
export function drawLightning(ctx, x, y0, y1, graine, couleur = "z") {
  const rnd = makeRandom(graine);
  let x0 = x;
  let y = y0;
  ctx.fillStyle = teint(couleur);
  while (y < y1) {
    const pas = 3 + Math.floor(rnd() * 5);
    const dx = Math.round((rnd() - 0.5) * 9);
    for (let i = 0; i < pas && y + i < y1; i += 1) {
      const px = x0 + Math.round((dx * i) / pas);
      ctx.fillRect(px, y + i, 1, 1);
      if (rnd() > 0.7) ctx.fillRect(px + 1, y + i, 1, 1);
    }
    x0 += dx;
    y += pas;
  }
}

// Cadre de carte Spellaho, en pixel : sert à la scène où les légendes
// deviennent des cartes. Les proportions reprennent celles du jeu (2/3).
export function drawCardFrame(ctx, x, y, largeur, hauteur, options = {}) {
  const { teinte = "d", fond = "1", alpha = 1 } = options;
  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * alpha;
  ctx.fillStyle = teint(fond);
  ctx.fillRect(x, y, largeur, hauteur);
  ctx.fillStyle = teint(teinte);
  ctx.fillRect(x, y, largeur, 1);
  ctx.fillRect(x, y + hauteur - 1, largeur, 1);
  ctx.fillRect(x, y, 1, hauteur);
  ctx.fillRect(x + largeur - 1, y, 1, hauteur);
  // Coins biseautés : le cadre cesse d'être un simple rectangle.
  ctx.fillStyle = PALETTE["0"];
  const coins = [
    [x, y], [x + largeur - 1, y],
    [x, y + hauteur - 1], [x + largeur - 1, y + hauteur - 1]
  ];
  for (const [cx, cy] of coins) ctx.fillRect(cx, cy, 1, 1);
  // Fenêtre d'illustration
  const hautArt = Math.round(hauteur * 0.56);
  ctx.fillStyle = PALETTE["2"];
  ctx.fillRect(x + 2, y + 2, largeur - 4, hautArt);
  ctx.fillStyle = teint(teinte);
  ctx.fillRect(x + 2, y + 2 + hautArt, largeur - 4, 1);
  // Lignes de texte suggérées
  ctx.fillStyle = PALETTE["4"];
  for (let i = 0; i < 3; i += 1) {
    const ly = y + 5 + hautArt + i * 3;
    if (ly < y + hauteur - 3) ctx.fillRect(x + 4, ly, Math.max(2, largeur - 8 - i * 2), 1);
  }
  ctx.globalAlpha = memeAlpha;
}

// Carte Spellaho complète pour les gros plans de la cinématique. Elle reprend
// la hiérarchie réelle du jeu : coût en haut, portrait, cartouche de nom,
// texte de règle suggéré et orbes de combat. `art` est optionnel afin que les
// tests Node et un éventuel échec de décodage gardent un rendu intégral.
export function drawSpellahoCard(ctx, x, y, largeur, hauteur, options = {}) {
  const {
    teinte = "d", art = null, nom = "LEGENDE", cout = 3,
    attaque = 4, vie = 4, alpha = 1, sprite = null
  } = options;
  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * Math.max(0, Math.min(1, alpha));
  const bord = teint(teinte);
  const marge = Math.max(2, Math.round(largeur * 0.055));
  const artH = Math.round(hauteur * 0.54);

  // Ombre, double cadre et angles biseautés.
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x + 2, y + 3, largeur, hauteur);
  ctx.fillStyle = PALETTE["0"];
  ctx.fillRect(x, y, largeur, hauteur);
  ctx.fillStyle = bord;
  ctx.fillRect(x + 1, y + 1, largeur - 2, hauteur - 2);
  ctx.fillStyle = PALETTE["1"];
  ctx.fillRect(x + marge, y + marge, largeur - marge * 2, hauteur - marge * 2);
  for (const [cx, cy] of [[x, y], [x + largeur - 2, y], [x, y + hauteur - 2], [x + largeur - 2, y + hauteur - 2]]) {
    ctx.fillStyle = PALETTE["0"];
    ctx.fillRect(cx, cy, 2, 2);
  }

  // Fenêtre d'illustration. `cover` conserve le sujet sans déformer l'image.
  const ax = x + marge + 1;
  const ay = y + marge + 1;
  const aw = largeur - marge * 2 - 2;
  const ah = Math.max(8, artH - marge - 1);
  ctx.fillStyle = PALETTE["2"];
  ctx.fillRect(ax, ay, aw, ah);
  if (art?.complete && art.naturalWidth > 0 && typeof ctx.drawImage === "function") {
    const ratioSource = art.naturalWidth / art.naturalHeight;
    const ratioCible = aw / ah;
    let sx = 0; let sy = 0; let sw = art.naturalWidth; let sh = art.naturalHeight;
    if (ratioSource > ratioCible) {
      sw = art.naturalHeight * ratioCible;
      sx = (art.naturalWidth - sw) / 2;
    } else {
      sh = art.naturalWidth / ratioCible;
      sy = (art.naturalHeight - sh) / 2;
    }
    ctx.drawImage(art, sx, sy, sw, sh, ax, ay, aw, ah);
  } else if (sprite) {
    const ech = Math.max(1, Math.floor(Math.min(aw / sprite.largeur, ah / sprite.hauteur)));
    drawSprite(ctx, sprite,
      Math.round(ax + aw / 2 - spriteWidth(sprite, ech) / 2),
      Math.round(ay + ah / 2 - spriteHeight(sprite, ech) / 2),
      { echelle: ech, teinte: bord });
  }

  // Cartouche et règle suggérée.
  const nomY = y + artH;
  ctx.fillStyle = bord;
  ctx.fillRect(x + marge, nomY, largeur - marge * 2, Math.max(3, Math.round(hauteur * 0.075)));
  ctx.fillStyle = PALETTE["0"];
  const longueurNom = Math.max(5, Math.min(largeur - marge * 2 - 5, Math.round(String(nom).length * largeur * 0.027)));
  ctx.fillRect(x + marge + 3, nomY + 1, longueurNom, 1);
  ctx.fillStyle = PALETTE["4"];
  const regleY = nomY + Math.max(5, Math.round(hauteur * 0.11));
  for (let i = 0; i < 3; i += 1) {
    const ly = regleY + i * Math.max(2, Math.round(hauteur * 0.045));
    if (ly >= y + hauteur - 7) break;
    ctx.fillRect(x + marge + 2, ly, Math.max(4, largeur - marge * 2 - 5 - i * 3), 1);
  }

  // Gemme de coût et statistiques, lisibles même sur une petite carte.
  const orb = Math.max(4, Math.round(largeur * 0.19));
  ctx.fillStyle = PALETTE["0"];
  ctx.fillRect(x - 1, y - 1, orb + 2, orb + 2);
  ctx.fillStyle = bord;
  ctx.fillRect(x, y, orb, orb);
  ctx.fillStyle = PALETTE["7"];
  ctx.fillRect(x + Math.floor(orb / 2), y + Math.floor(orb / 2), 1, 1);
  const statY = y + hauteur - orb + 1;
  ctx.fillStyle = PALETTE.q;
  ctx.fillRect(x + 1, statY, orb, orb - 1);
  ctx.fillStyle = PALETTE.p;
  ctx.fillRect(x + largeur - orb - 1, statY, orb, orb - 1);
  // Les valeurs sont suggérées par un nombre de pixels, à cette échelle les
  // chiffres vectoriels seraient moins cohérents que la carte elle-même.
  ctx.fillStyle = PALETTE["7"];
  ctx.fillRect(x + 2, statY + 2, Math.max(1, Math.min(orb - 3, attaque)), 1);
  ctx.fillRect(x + largeur - orb, statY + 2, Math.max(1, Math.min(orb - 3, vie)), 1);
  ctx.fillRect(x + 2, y + 2, Math.max(1, Math.min(orb - 3, cout)), 1);
  ctx.globalAlpha = memeAlpha;
}

// Vignette : resserre le regard vers le centre sans coûter un filtre CSS.
//
// Elle est calculée par bandes horizontales et non pixel par pixel : le
// dégradé n'a pas besoin d'être plus fin que ça, et une double boucle sur
// 480 × 270 à chaque frame coûtait bien plus cher que ce qu'elle apportait.
// Le seuil de coupure a disparu : il traçait une ellipse nette à l'endroit où
// la vignette commençait, et l'image avait l'air éclairée au projecteur.
function peindreVignette(ctx, largeur, hauteur, force) {
  const memeAlpha = ctx.globalAlpha;
  const centreY = hauteur / 2;
  const centreX = largeur / 2;
  for (let y = 0; y < hauteur; y += 1) {
    const dy = (y - centreY) / centreY;
    // Largeur de la zone claire à cette hauteur : au-delà, on assombrit
    // progressivement depuis les deux bords.
    for (const cote of [-1, 1]) {
      for (let bande = 0; bande < 10; bande += 1) {
        const k = bande / 10;
        const dx = 1 - k * 0.62;
        const d = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 1.5);
        const intensite = d * d * d * force * 0.32;
        if (intensite <= 0.004) continue;
        const l = Math.ceil(centreX * 0.062);
        const x = cote < 0
          ? Math.round(bande * l)
          : Math.round(largeur - (bande + 1) * l);
        ctx.globalAlpha = memeAlpha * intensite;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(x, y, l, 1);
      }
    }
    // Assombrissement propre au haut et au bas de l'image.
    const vertical = Math.max(0, Math.abs(dy) - 0.45) / 0.55;
    if (vertical > 0.01) {
      ctx.globalAlpha = memeAlpha * vertical * vertical * force * 0.7;
      ctx.fillStyle = PALETTE["0"];
      ctx.fillRect(0, y, largeur, 1);
    }
  }
  ctx.globalAlpha = memeAlpha;
}

// Enveloppe de mise en cache de la vignette : elle ne dépend que de la
// taille de l'image et de sa force, jamais du temps. La recalculer à chaque
// image revenait à repeindre plusieurs milliers de rectangles pour un
// résultat rigoureusement identique.
export function drawVignette(ctx, largeur, hauteur, force = 0.5) {
  const couche = couchePeinte(
    `vignette:${largeur}x${hauteur}:${force}`,
    largeur, hauteur,
    (pinceau) => peindreVignette(pinceau, largeur, hauteur, force)
  );
  if (couche) ctx.drawImage(couche, 0, 0);
  else peindreVignette(ctx, largeur, hauteur, force);
}

// --- Architecture de taverne ----------------------------------------------
// Une taverne n'est pas « un fond marron avec des tables ». Le joueur doit
// comprendre où sont les murs, où est le sol, où est le comptoir et où l'on
// circule. Ces fonctions construisent donc une VRAIE pièce, en perspective
// frontale : mur du fond, poutres, lambris, plancher fuyant, puis le mobilier.
//
// L'unité est l'humain de HUMAIN pixels (voir histoire-monde.mjs) : une porte
// fait presque deux fois sa taille, une table lui arrive à la taille, un
// tonneau aux hanches. Plus rien n'est dimensionné à l'œil.

// Mur de pierre et de bois, avec poutres apparentes et lambris.
export function drawTavernWall(ctx, options) {
  const { x0, x1, y0, solY, teintePierre = "3", teinteBois = "b" } = options;
  const largeur = x1 - x0;

  // Pierre du haut : appareil irrégulier, joints plus sombres.
  const rnd = makeRandom(4242);
  for (let y = y0; y < solY; y += 7) {
    const decalage = ((y - y0) / 7) % 2 === 0 ? 0 : 9;
    for (let x = x0 - 18; x < x1; x += 18) {
      const teinte = rnd() > 0.72 ? "4" : teintePierre;
      ctx.fillStyle = teint(teinte);
      ctx.fillRect(x + decalage, y, 17, 6);
      // Joint clair sous chaque pierre : c'est lui qui fait « appareil »
      // plutôt que « rectangle gris ».
      ctx.fillStyle = PALETTE["2"];
      ctx.fillRect(x + decalage, y + 6, 17, 1);
      ctx.fillRect(x + decalage + 17, y, 1, 7);
    }
  }

  // Lambris de bois sur le tiers bas du mur, avec sa plinthe.
  const lambris = Math.round(solY - (solY - y0) * 0.34);
  for (let x = x0; x < x1; x += 6) {
    ctx.fillStyle = PALETTE[(x / 6) % 2 === 0 ? teinteBois : "a"];
    ctx.fillRect(x, lambris, 5, solY - lambris);
  }
  ctx.fillStyle = PALETTE.c;
  ctx.fillRect(x0, lambris - 2, largeur, 3);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x0, solY - 4, largeur, 4);

  // Poutres verticales : elles rythment le mur et donnent l'échelle.
  for (let x = x0 + 30; x < x1; x += 74) {
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(x, y0, 7, solY - y0);
    ctx.fillStyle = PALETTE.b;
    ctx.fillRect(x, y0, 2, solY - y0);
  }
}

// Plafond à poutres, vu en légère contre-plongée.
export function drawTavernCeiling(ctx, options) {
  const { x0, x1, y0, hauteur } = options;
  ctx.fillStyle = PALETTE["1"];
  ctx.fillRect(x0, y0, x1 - x0, hauteur);
  // Poutres transversales, plus serrées vers le haut : c'est ce resserrement
  // qui donne la profondeur sans dessiner de fuyantes.
  let y = y0 + hauteur;
  let pas = 9;
  while (y > y0) {
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(x0, Math.round(y), x1 - x0, 4);
    ctx.fillStyle = PALETTE.b;
    ctx.fillRect(x0, Math.round(y), x1 - x0, 1);
    y -= pas;
    pas *= 0.82;
  }
}

// Plancher en perspective : les lames se resserrent vers le mur du fond.
export function drawTavernFloor(ctx, options) {
  const { x0, x1, solY, bas, centre } = options;
  const profondeur = Math.max(1, bas - solY);
  for (let y = 0; y < profondeur; y += 1) {
    const k = y / profondeur;
    ctx.fillStyle = k < 0.08 ? PALETTE.a : PALETTE.b;
    ctx.fillRect(x0, solY + y, x1 - x0, 1);
    // Éclaircissement progressif vers le premier plan.
    if (k > 0.3 && y % 3 === 0) {
      ctx.globalAlpha = (k - 0.3) * 0.22;
      ctx.fillStyle = PALETTE.c;
      ctx.fillRect(x0, solY + y, x1 - x0, 1);
      ctx.globalAlpha = 1;
    }
  }
  // Joints des lames, en éventail depuis le point de fuite.
  ctx.fillStyle = PALETTE.a;
  for (let i = -7; i <= 7; i += 1) {
    for (let y = 0; y < profondeur; y += 1) {
      const k = y / profondeur;
      const x = centre + i * 26 * (0.25 + k * 1.5);
      if (x < x0 || x > x1) continue;
      ctx.fillRect(Math.round(x), solY + y, 1, 1);
    }
  }
}

// Cheminée : manteau de pierre, foyer en arche, flammes animées.
export function drawFireplace(ctx, options) {
  const { x, solY, largeur = 58, temps = 0 } = options;
  const hauteur = 66;
  const y0 = solY - hauteur;
  ctx.fillStyle = PALETTE["3"];
  ctx.fillRect(x, y0, largeur, hauteur);
  ctx.fillStyle = PALETTE["4"];
  ctx.fillRect(x - 4, y0, largeur + 8, 7);
  ctx.fillStyle = PALETTE["2"];
  ctx.fillRect(x - 4, y0 + 7, largeur + 8, 2);

  const foyerL = Math.round(largeur * 0.62);
  const foyerX = x + Math.round((largeur - foyerL) / 2);
  const foyerY = y0 + 20;
  ctx.fillStyle = PALETTE["0"];
  ctx.fillRect(foyerX, foyerY, foyerL, solY - foyerY);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(foyerX + i, foyerY - 6 + i, foyerL - i * 2, 1);
  }
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(foyerX + 4, solY - 8, foyerL - 8, 5);

  // Trois langues de flamme, à phases décalées : une seule ferait clignotant.
  for (let i = 0; i < 3; i += 1) {
    const h = 12 + Math.sin(temps * 7 + i * 2.1) * 5 + Math.sin(temps * 13 + i) * 2;
    const fx = foyerX + 6 + i * Math.round((foyerL - 14) / 3);
    ctx.fillStyle = PALETTE.q;
    ctx.fillRect(fx, Math.round(solY - 8 - h), 7, Math.round(h));
    ctx.fillStyle = PALETTE.r;
    ctx.fillRect(fx + 1, Math.round(solY - 8 - h * 0.7), 5, Math.round(h * 0.7));
    ctx.fillStyle = PALETTE.e;
    ctx.fillRect(fx + 2, Math.round(solY - 8 - h * 0.35), 3, Math.round(h * 0.35));
  }
}

// Comptoir : plateau, façade à panneaux, étagère à bouteilles derrière.
export function drawTavernBar(ctx, options) {
  const { x0, x1, solY, temps = 0 } = options;
  // 26 px : un humain de 46 px s'y accoude à hauteur de taille.
  const hauteurComptoir = 26;
  const y = solY - hauteurComptoir;

  const etagere = y - 30;
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x0, etagere, x1 - x0, 3);
  ctx.fillRect(x0, etagere - 16, x1 - x0, 3);
  const rnd = makeRandom(77);
  for (let bx = x0 + 4; bx < x1 - 6; bx += 8) {
    for (const base of [etagere, etagere - 16]) {
      if (rnd() > 0.75) continue;
      const h = 7 + Math.round(rnd() * 4);
      const teinte = ["h", "l", "o", "c", "t"][Math.floor(rnd() * 5)];
      ctx.fillStyle = teint(teinte);
      ctx.fillRect(bx, base - h, 4, h);
      ctx.fillStyle = PALETTE["6"];
      ctx.fillRect(bx + 1, base - h - 2, 2, 2);
    }
  }

  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x0, y, x1 - x0, hauteurComptoir);
  for (let px = x0 + 5; px < x1 - 8; px += 22) {
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(px, y + 6, 16, hauteurComptoir - 12);
    ctx.fillStyle = PALETTE.b;
    ctx.fillRect(px + 1, y + 7, 14, hauteurComptoir - 14);
  }
  // Plateau débordant, plus clair : c'est lui qui lit comme un comptoir.
  ctx.fillStyle = PALETTE.c;
  ctx.fillRect(x0 - 3, y - 4, x1 - x0 + 6, 5);
  ctx.fillStyle = PALETTE.d;
  ctx.fillRect(x0 - 3, y - 4, x1 - x0 + 6, 1);

  const cx = x0 + 14;
  ctx.fillStyle = PALETTE.c;
  ctx.fillRect(cx, y - 12, 7, 8);
  ctx.fillStyle = PALETTE["7"];
  ctx.fillRect(cx, y - 13, 7, 2);
  ctx.globalAlpha = 0.3 + Math.sin(temps * 3) * 0.1;
  ctx.fillStyle = PALETTE["5"];
  ctx.fillRect(cx + 2, y - 20, 2, 6);
  ctx.globalAlpha = 1;
}

// Tonneau debout, cerclé de fer.
export function drawBarrel(ctx, x, solY, echelle = 1) {
  const l = Math.round(18 * echelle);
  const h = Math.round(24 * echelle);
  const y = solY - h;
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x, y, l, h);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x + 1, y + 1, l - 2, h - 2);
  ctx.fillStyle = PALETTE.a;
  for (let i = 1; i < 4; i += 1) ctx.fillRect(x + Math.round((l * i) / 4), y + 1, 1, h - 2);
  ctx.fillStyle = PALETTE.x;
  ctx.fillRect(x, y + Math.round(h * 0.22), l, 2);
  ctx.fillRect(x, y + Math.round(h * 0.68), l, 2);
}

// Table et son plateau. Hauteur calée sur la taille d'un humain.
export function drawTavernTable(ctx, options) {
  const { x, solY, largeur = 46, echelle = 1 } = options;
  const l = Math.round(largeur * echelle);
  const hauteur = Math.round(20 * echelle);
  const y = solY - hauteur;
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x + 4, y + 4, 3, hauteur - 4);
  ctx.fillRect(x + l - 7, y + 4, 3, hauteur - 4);
  ctx.fillStyle = PALETTE.b;
  ctx.fillRect(x + Math.round(l / 2) - 2, y + 4, 4, hauteur - 4);
  ctx.fillRect(x, y, l, 5);
  ctx.fillStyle = PALETTE.c;
  ctx.fillRect(x, y, l, 2);
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x, y + 5, l, 1);
}

// Chandelle posée : le point lumineux qui anime une table.
export function drawCandle(ctx, x, y, temps = 0, echelle = 1) {
  const h = Math.round(7 * echelle);
  ctx.fillStyle = PALETTE["6"];
  ctx.fillRect(x, y - h, Math.max(1, 2 * echelle), h);
  const vacille = Math.round(Math.sin(temps * 9 + x) * 0.5);
  ctx.fillStyle = PALETTE.e;
  ctx.fillRect(x, y - h - 3 + vacille, Math.max(1, 2 * echelle), 3);
  ctx.fillStyle = PALETTE.f;
  ctx.fillRect(x, y - h - 2 + vacille, 1, 1);
}

// Fenêtre à meneaux, avec la nuit derrière.
export function drawTavernWindow(ctx, x, y, largeur = 26, hauteur = 30) {
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x - 3, y - 3, largeur + 6, hauteur + 6);
  ctx.fillStyle = PALETTE.k;
  ctx.fillRect(x, y, largeur, hauteur);
  ctx.fillStyle = PALETTE.l;
  ctx.fillRect(x, y + Math.round(hauteur * 0.6), largeur, Math.round(hauteur * 0.4));
  ctx.fillStyle = PALETTE.a;
  ctx.fillRect(x + Math.round(largeur / 2) - 1, y, 2, hauteur);
  ctx.fillRect(x, y + Math.round(hauteur / 2) - 1, largeur, 2);
}

// --- Architecture de château ----------------------------------------------
// Un château n'est pas « deux rectangles et un triangle ». Celui-ci est
// assemblé à partir de pièces d'architecture réelles — courtine, tours,
// créneaux, meurtrières, porte en arche, herse, donjon — dont chacune est
// dimensionnée par rapport à l'humain de HUMAIN pixels : une porte fait deux
// fois sa taille, un créneau lui arrive à l'épaule.
//
// Les fonctions sont séparées pour qu'une forteresse militaire (austère,
// massive, sans bannières) puisse réutiliser les mêmes pierres qu'un château
// noble sans devenir le même bâtiment.

// Appareil de pierre, avec joints et pierres plus claires dispersées.
// Appareil de pierre. `mat` est une famille de quatre valeurs
// [lumière, base, ombre, ombre profonde] — voir histoire-palettes.mjs.
//
// La version précédente prenait UNE clé de la gamme sombre et complétait avec
// les cases voisines, toutes gris-violet : le château sortait exactement de la
// même teinte que les montagnes derrière lui et disparaissait dedans. Ici, la
// matière apporte ses quatre valeurs, et la pierre peut être un gris CHAUD
// pendant que le relief reste bleu froid.
function pierreAppareil(ctx, x, y, largeur, hauteur, mat, graine, lumiere = -1) {
  const [clair, base, ombre, profond] = mat;
  const rnd = makeRandom(graine);
  ctx.fillStyle = base;
  ctx.fillRect(x, y, largeur, hauteur);

  // Assises irrégulières : hauteur, largeur et teinte varient. Les joints ne
  // retombent jamais selon un quadrillage de douze pixels répété sur toute la
  // façade, ce qui supprimait l'impression de texture copiée.
  let ly = y;
  let rang = 0;
  while (ly < y + hauteur) {
    const hBloc = Math.min(4 + ((rang + graine) % 3), y + hauteur - ly);
    let lx = x - Math.round(rnd() * 10);
    while (lx < x + largeur) {
      const lBloc = 7 + Math.round(rnd() * 9);
      const bx = Math.max(x, lx);
      const fin = Math.min(x + largeur, lx + lBloc);
      if (fin > bx && rnd() > 0.68) {
        ctx.fillStyle = rnd() > 0.72 ? clair : rnd() > 0.32 ? base : ombre;
        ctx.fillRect(bx, ly, fin - bx, Math.max(1, hBloc - 1));
      }
      ctx.fillStyle = profond;
      if (fin > x && fin < x + largeur) ctx.fillRect(fin, ly, 1, Math.max(1, hBloc - 1));
      // Une fissure ponctuelle, courte et jamais alignée avec celle du rang
      // voisin. Elle use la forteresse sans la transformer en ruine.
      if (fin - bx > 7 && rnd() > 0.93) {
        const fx = bx + 3 + Math.round(rnd() * (fin - bx - 5));
        ctx.fillRect(fx, ly + 1, 1, Math.min(3, hBloc - 1));
        if (hBloc > 3) ctx.fillRect(fx + (rnd() > 0.5 ? 1 : -1), ly + 3, 1, 1);
      }
      lx += lBloc;
    }
    ctx.fillStyle = ombre;
    ctx.fillRect(x, ly + hBloc - 1, largeur, 1);
    ly += hBloc;
    rang += 1;
  }

  // Modelé du volume par-dessus l'appareil : façade éclairée à gauche, ombre
  // froide à droite, et assombrissement au pied des corniches.
  const bord = Math.max(2, Math.round(largeur * 0.13));
  ctx.globalAlpha = 0.46;
  ctx.fillStyle = clair;
  ctx.fillRect(lumiere < 0 ? x : x + largeur - bord, y, bord, hauteur);
  ctx.fillStyle = ombre;
  ctx.fillRect(lumiere < 0 ? x + largeur - bord : x, y, bord, hauteur);
  ctx.globalAlpha = 1;
}

function creneaux(ctx, x, y, largeur, mat, pas = 9, hauteur = 6) {
  const [clair, base, ombre] = mat;
  for (let cx = x; cx < x + largeur; cx += pas) {
    const l = Math.min(Math.round(pas * 0.6), x + largeur - cx);
    if (l <= 0) continue;
    ctx.fillStyle = base;
    ctx.fillRect(cx, y - hauteur, l, hauteur);
    ctx.fillStyle = clair;
    ctx.fillRect(cx, y - hauteur, l, 1);
    ctx.fillStyle = ombre;
    ctx.fillRect(cx + l - 1, y - hauteur, 1, hauteur);
  }
}

// Palette de château par défaut, quand la scène n'en fournit pas. Elle reste
// dans la gamme sombre : les scènes de guerre et de ruine s'en servent.
const CHATEAU_DEFAUT = Object.freeze({
  pierre: ["#6b5068", "#48354f", "#2d2038", "#1a1224"],
  toit: ["#a11f2b", "#4a0f1a", "#2d2038", "#1a1224"],
  bois: ["#6b3a1e", "#3a1f14", "#1a1224", "#0b0713"],
  fer: ["#b6c0cf", "#6e7787", "#3a3f4a", "#1a1224"],
  or: ["#ffd98a", "#e0a355", "#a9662f", "#6b3a1e"],
  banniere: ["#e8492f", "#a11f2b", "#4a0f1a", "#0b0713"],
  lueur: ["#fff3c4", "#ffd98a", "#e0a355", "#a9662f"],
  creux: "#0b0713"
});

// Fabrique une matière de château à partir d'une simple clé de teinte, pour
// les appels historiques qui n'ont pas de palette de scène.
function chateauDepuisTeinte(teinte) {
  if (!teinte) return CHATEAU_DEFAUT;
  return {
    ...CHATEAU_DEFAUT,
    pierre: [PALETTE["4"], teint(teinte), PALETTE["2"], PALETTE["1"]]
  };
}

// Bannière du royaume. Un simple rectangle rouge sur un mât ne raconte rien :
// celle-ci a une queue d'aronde, un chevron d'or, une ombre et un highlight,
// et elle ondule sur toute sa longueur plutôt qu'en bloc.
function banniereRoyaume(ctx, x, y, mat, or, temps, echelle = 1) {
  const l = Math.max(8, Math.round(12 * echelle));
  const h = Math.max(5, Math.round(8 * echelle));
  for (let i = 0; i < l; i += 1) {
    // Ondulation progressive : le bord libre bouge plus que la hampe.
    const k = i / l;
    const dy = Math.round(Math.sin(temps * 3.2 - k * 3.4) * 1.6 * k);
    // Queue d'aronde : l'étoffe se creuse en V sur son bord libre.
    const creux = k > 0.66 ? Math.round((k - 0.66) * 3 * h * 0.45) : 0;
    const hUtile = h - creux * 2;
    if (hUtile <= 0) continue;
    ctx.fillStyle = mat[1];
    ctx.fillRect(x + i, y + dy + creux, 1, hUtile);
    ctx.fillStyle = mat[0];
    ctx.fillRect(x + i, y + dy + creux, 1, 1);
    ctx.fillStyle = mat[2];
    ctx.fillRect(x + i, y + dy + h - creux - 1, 1, 1);
    // Chevron d'or : l'emblème du royaume, lisible même à cette taille.
    const ch = Math.round(Math.abs(k - 0.42) * h * 1.6);
    if (k > 0.14 && k < 0.7 && ch < hUtile - 1) {
      ctx.fillStyle = or[1];
      ctx.fillRect(x + i, y + dy + creux + 1 + ch, 1, Math.max(1, Math.round(h * 0.22)));
    }
  }
}

// Torche murale : la flamme vacille sur deux sinus de périodes incommensurables
// (jamais le même dessin deux fois), et pose un halo chaud sur la pierre.
// Quelques points chauds transforment complètement une masse minérale.
function torche(ctx, x, base, mat, temps, phase = 0) {
  // Halo retenu sur la pierre : assez large pour que la source existe, assez
  // faible pour ne pas devenir un disque lumineux moderne.
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = mat.lueur[2];
  ctx.fillRect(x - 5, base - 15, 11, 12);
  ctx.globalAlpha = 0.22;
  ctx.fillRect(x - 3, base - 13, 7, 9);
  ctx.globalAlpha = 1;
  ctx.fillStyle = mat.bois[1];
  ctx.fillRect(x - 1, base - 7, 3, 2);
  ctx.fillRect(x, base - 6, 1, 6);
  const vacille = Math.sin(temps * 7.3 + phase) * 0.5 + Math.sin(temps * 11.7 + phase) * 0.5;
  const h = 4 + Math.round(vacille);
  ctx.fillStyle = mat.lueur[2];
  ctx.fillRect(x - 1, base - 6 - h, 3, h);
  ctx.fillStyle = mat.lueur[1];
  ctx.fillRect(x, base - 6 - h + 1, 1, Math.max(1, h - 1));
  ctx.fillStyle = mat.lueur[0];
  ctx.fillRect(x, base - 5 - h, 1, 1);
}

// Fenêtre éclairée : contour de pierre, embrasure sombre, puis la lueur. Une
// tache jaune posée à plat se lit comme un autocollant ; l'encadrement lui
// donne une épaisseur de mur.
function fenetreEclairee(ctx, x, y, l, h, mat, intensite = 1) {
  ctx.fillStyle = mat.pierre[3];
  ctx.fillRect(x - 1, y - 1, l + 2, h + 2);
  ctx.fillStyle = mat.creux;
  ctx.fillRect(x, y, l, h);
  if (intensite <= 0) return;
  ctx.fillStyle = mat.lueur[intensite > 0.6 ? 1 : 2];
  ctx.fillRect(x + 1, y + 1, Math.max(1, l - 2), Math.max(1, h - 2));
  // Reflet du carreau, en haut à gauche.
  ctx.fillStyle = mat.lueur[0];
  ctx.fillRect(x + 1, y + 1, 1, 1);
}

export function drawCastleTower(ctx, options) {
  const {
    x, base, largeur = 26, hauteur = 90, mat: matiere = null, teinte = null,
    graine = 11, banniere = null, temps = 0, lumiere = -1
  } = options;
  const mat = matiere || chateauDepuisTeinte(teinte);
  const y = base - hauteur;
  pierreAppareil(ctx, x, y, largeur, hauteur, mat.pierre, graine, lumiere);

  // Bandeau mouluré et chemin de ronde
  ctx.fillStyle = mat.pierre[0];
  ctx.fillRect(x - 3, y + 10, largeur + 6, 3);
  ctx.fillStyle = mat.pierre[2];
  ctx.fillRect(x - 3, y + 13, largeur + 6, 1);
  creneaux(ctx, x - 3, y + 10, largeur + 6, mat.pierre, 8, 7);

  // Meurtrières, dans une embrasure de pierre.
  for (let my = y + 26; my < base - 12; my += 22) {
    ctx.fillStyle = mat.creux;
    ctx.fillRect(x + Math.round(largeur * 0.32), my, 2, 7);
    ctx.fillRect(x + Math.round(largeur * 0.62), my + 11, 2, 7);
  }

  // Toit conique continu : un faîtage de cinq pixels, deux pentes régulières
  // et une gouttière. L'ancien calcul finissait en marches très inégales.
  const toitH = Math.round(largeur * 0.82);
  const centre = x + Math.round(largeur / 2);
  const sommet = y + 3 - toitH;
  for (let ligne = 0; ligne < toitH; ligne += 1) {
    const demi = Math.max(2, Math.round(((largeur + 6) / 2) * ((ligne + 1) / toitH)));
    const gx = centre - demi;
    const lToit = demi * 2 + (largeur % 2);
    const gy = sommet + ligne;
    ctx.fillStyle = ligne % 5 === 0 ? mat.toit[2] : mat.toit[1];
    ctx.fillRect(gx, gy, lToit, 1);
    const reflet = Math.max(1, Math.round(demi * 0.34));
    ctx.fillStyle = mat.toit[0];
    ctx.fillRect(lumiere < 0 ? gx : gx + lToit - reflet, gy, reflet, 1);
    ctx.fillStyle = mat.toit[2];
    ctx.fillRect(lumiere < 0 ? gx + lToit - 1 : gx, gy, 1, 1);
  }
  ctx.fillStyle = mat.toit[2];
  ctx.fillRect(x - 3, y + 2, largeur + 6, 2);
  // Épi de faîtage doré
  ctx.fillStyle = mat.or[1];
  ctx.fillRect(centre, sommet - 3, 1, 4);

  if (banniere) {
    const bx = x + Math.round(largeur / 2);
    const by = sommet;
    ctx.fillStyle = mat.bois[2];
    ctx.fillRect(bx, by - 14, 1, 16);
    // Une clé de teinte explicite reste honorée, pour les scènes de guerre.
    const etoffe = typeof banniere === "string" && banniere !== "p"
      ? [teint(banniere), teint(banniere), mat.banniere[2], mat.banniere[3]]
      : mat.banniere;
    banniereRoyaume(ctx, bx + 1, by - 13, etoffe, mat.or, temps, largeur / 26);
  }
}

// Courtine : le mur d'enceinte, son chemin de ronde et sa porte.
export function drawCastleWall(ctx, options) {
  const {
    x0, x1, base, hauteur = 54, mat: matiere = null, teinte = null, graine = 21,
    porte = null, temps = 0, lumiere = -1
  } = options;
  const mat = matiere || chateauDepuisTeinte(teinte);
  const y = base - hauteur;
  // Le corps commence SOUS les créneaux. Quand la pierre était peinte depuis
  // `y`, les intervalles entre merlons restaient remplis et le sommet formait
  // une barre parfaitement plate.
  const corpsY = y + 6;
  pierreAppareil(ctx, x0, corpsY, x1 - x0, hauteur - 6, mat.pierre, graine, lumiere);
  ctx.fillStyle = mat.pierre[0];
  ctx.fillRect(x0, corpsY, x1 - x0, 2);
  ctx.fillStyle = mat.pierre[2];
  ctx.fillRect(x0, corpsY + 2, x1 - x0, 1);
  creneaux(ctx, x0, corpsY, x1 - x0, mat.pierre, 9, 6);

  ctx.fillStyle = mat.creux;
  for (let mx = x0 + 14; mx < x1 - 8; mx += 26) ctx.fillRect(mx, y + 20, 2, 8);

  // Porte : c'est le détail qui décidait de la lisibilité du château. Un
  // rectangle noir se lisait comme un trou découpé dans le décor. On empile
  // donc, du fond vers l'avant : l'arche de pierre, l'épaisseur du mur en
  // deux retraits, le passage voûté, la herse, puis les torches.
  if (porte !== null) {
    const l = 26;
    const h = 34;
    const px = porte - Math.round(l / 2);
    const py = base - h;

    // Encadrement : un arc appareillé, plus clair que le mur.
    ctx.fillStyle = mat.pierre[0];
    ctx.fillRect(px - 4, py - 6, l + 8, h + 6);
    ctx.fillStyle = mat.pierre[2];
    ctx.fillRect(px - 4, py - 6, 1, h + 6);
    ctx.fillRect(px + l + 3, py - 6, 1, h + 6);
    // Claveaux de l'arc
    for (let i = 0; i < l + 8; i += 4) {
      ctx.fillStyle = mat.pierre[i % 8 === 0 ? 1 : 0];
      ctx.fillRect(px - 4 + i, py - 6, 2, 3);
    }

    // Épaisseur du mur : deux retraits successifs, de plus en plus sombres.
    // C'est ce dégradé — et non le noir — qui donne la profondeur.
    ctx.fillStyle = mat.pierre[2];
    ctx.fillRect(px, py, l, h);
    for (let i = 0; i < 7; i += 1) ctx.fillRect(px + i, py - 5 + i, l - i * 2, 1);
    ctx.fillStyle = mat.pierre[3];
    ctx.fillRect(px + 2, py + 2, l - 4, h - 2);
    for (let i = 0; i < 6; i += 1) ctx.fillRect(px + 2 + i, py - 2 + i, l - 4 - i * 2, 1);
    // Passage voûté en trois profondeurs. Le grand rectangle noir est remplacé
    // par des joues de pierre froides, une seconde arche en retrait puis une
    // cour chaude au fond. La route continue réellement derrière la herse.
    ctx.fillStyle = mat.pierre[3];
    ctx.fillRect(px + 5, py + 6, l - 10, h - 6);
    ctx.fillStyle = mat.creux;
    ctx.fillRect(px + 8, py + 9, l - 16, h - 9);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i < 2 ? mat.pierre[2] : mat.pierre[3];
      ctx.fillRect(px + 6 + i, py + 6 + i, l - 12 - i * 2, 1);
    }
    // Lueur et sol convergent vers la cour intérieure.
    ctx.fillStyle = mat.lueur[3];
    ctx.fillRect(px + Math.round(l / 2) - 4, base - 10, 8, 10);
    ctx.fillStyle = mat.lueur[1];
    ctx.fillRect(px + Math.round(l / 2) - 2, base - 10, 4, 3);
    for (let i = 0; i < 7; i += 1) {
      const demi = 2 + Math.round(i * 0.55);
      ctx.fillStyle = i % 2 ? mat.pierre[1] : mat.pierre[0];
      ctx.fillRect(px + Math.round(l / 2) - demi, base - 7 + i, demi * 2 + 1, 1);
    }

    // Herse, devant le passage.
    ctx.fillStyle = mat.fer[1];
    for (let gx = px + 4; gx < px + l - 3; gx += 5) ctx.fillRect(gx, py + 2, 1, 15);
    for (let gy = py + 4; gy < py + 17; gy += 5) ctx.fillRect(px + 3, gy, l - 6, 1);
    ctx.fillStyle = mat.fer[0];
    for (let gx = px + 4; gx < px + l - 3; gx += 5) ctx.fillRect(gx, py + 2, 1, 1);

    // Torches de part et d'autre : les deux seules sources chaudes du mur.
    torche(ctx, px - 7, base - 12, mat, temps, 0);
    torche(ctx, px + l + 6, base - 12, mat, temps, 1.7);
  }
}

// Donjon central : le corps principal, plus haut et plus large que le reste.
export function drawCastleKeep(ctx, options) {
  const {
    x, base, largeur = 58, hauteur = 118, mat: matiere = null, teinte = null,
    graine = 31, temps = 0, lumiere = -1
  } = options;
  const mat = matiere || chateauDepuisTeinte(teinte);
  const y = base - hauteur;
  // Un vrai parapet ajouré remplace la ligne supérieure cubique. Le corps
  // commence sept pixels plus bas, de sorte que le ciel reste visible entre
  // les merlons et que la silhouette du donjon accroche la lumière.
  const corpsY = y + 7;
  pierreAppareil(ctx, x, corpsY, largeur, hauteur - 7, mat.pierre, graine, lumiere);
  creneaux(ctx, x - 2, corpsY, largeur + 4, mat.pierre, 9, 7);
  // Deux échauguettes asymétriques donnent une seconde profondeur au sommet.
  for (const [tx, th] of [[x - 3, 13], [x + largeur - 5, 10]]) {
    ctx.fillStyle = mat.pierre[2];
    ctx.fillRect(tx - 1, corpsY - th + 5, 8, th - 5);
    ctx.fillStyle = mat.pierre[1];
    ctx.fillRect(tx, corpsY - th + 5, 6, th - 5);
    creneaux(ctx, tx - 1, corpsY - th + 5, 8, mat.pierre, 4, 4);
    ctx.fillStyle = mat.creux;
    ctx.fillRect(tx + 3, corpsY - 3, 1, 4);
  }
  ctx.fillStyle = mat.pierre[0];
  ctx.fillRect(x - 4, corpsY + 8, largeur + 8, 3);
  ctx.fillStyle = mat.pierre[2];
  ctx.fillRect(x - 4, corpsY + 11, largeur + 8, 2);

  // Relief royal sous la corniche : soleil à quatre rayons et bannière
  // verticale. Le donjon appartient désormais à un royaume identifiable.
  const blasonX = x + Math.round(largeur / 2);
  ctx.fillStyle = mat.or[2];
  ctx.fillRect(blasonX - 3, corpsY + 16, 7, 1);
  ctx.fillRect(blasonX, corpsY + 13, 1, 7);
  ctx.fillStyle = mat.or[0];
  ctx.fillRect(blasonX - 1, corpsY + 15, 3, 3);
  ctx.fillStyle = mat.banniere[1];
  ctx.fillRect(x + largeur - 11, corpsY + 18, 6, 15);
  ctx.fillStyle = mat.or[1];
  ctx.fillRect(x + largeur - 9, corpsY + 21, 2, 8);

  // Grande baie : une verrière à lancettes, l'accent de couleur du donjon.
  const baieL = 12;
  const baieX = x + Math.round((largeur - baieL) / 2);
  ctx.fillStyle = mat.pierre[3];
  ctx.fillRect(baieX - 1, corpsY + 27, baieL + 2, 27);
  ctx.fillStyle = mat.creux;
  ctx.fillRect(baieX, corpsY + 33, baieL, 20);
  for (let i = 0; i < 6; i += 1) ctx.fillRect(baieX + i, corpsY + 28 + i, baieL - i * 2, 1);
  // Vitrail : des lancettes séparées par leurs meneaux, deux couleurs.
  for (let i = 0; i < baieL - 4; i += 1) {
    ctx.fillStyle = i % 4 === 3
      ? mat.pierre[3]
      : (i < (baieL - 4) / 2 ? mat.lueur[1] : mat.or[1]);
    ctx.fillRect(baieX + 2 + i, corpsY + 35, 1, 16);
  }
  ctx.fillStyle = mat.lueur[0];
  ctx.fillRect(baieX + Math.round(baieL / 2) - 1, corpsY + 37, 2, 5);

  // Fenêtres des étages : leur intensité varie lentement, jamais en phase.
  for (let fy = corpsY + 63; fy < base - 16; fy += 24) {
    for (const fx of [x + 10, x + largeur - 16]) {
      const allumee = Math.sin(temps * 1.3 + fx * 0.7 + fy * 0.3) > -0.4;
      fenetreEclairee(ctx, fx, fy, 6, 10, mat, allumee ? 1 : 0.4);
    }
  }
}

// Château complet : le donjon en retrait, deux tours d'angle, la courtine et
// sa porte devant. L'ORDRE DE DESSIN fait la profondeur.
export function drawCastle(ctx, options) {
  const {
    x, base, echelle = 1, mat: matiere = null, teinte = null, temps = 0,
    banniere = "p", ruine = 0, lumiere = -1
  } = options;
  const L = Math.round(200 * echelle);
  // UNE RUINE GARDE SA MATIÈRE. La version précédente remplaçait la pierre par
  // la rampe gris-violet de la gamme historique dès que `ruine` dépassait la
  // moitié — ce qui écrasait la palette fournie par la scène. Le château brûlé
  // d'Aetheria ressortait donc violet au lieu d'être noirci, et la palette de
  // cendre n'avait aucun effet sur lui. On garde donc la matière reçue : c'est
  // à la palette de dire ce qu'est une pierre calcinée, pas à cette fonction.
  const mat = matiere
    || chateauDepuisTeinte(teinte)
    || CHATEAU_DEFAUT;

  const toitInterieur = (gauche, baseToit, largeur, hauteurToit, graineToit = 1) => {
    const centre = gauche + Math.round(largeur / 2);
    for (let ligne = 0; ligne < hauteurToit; ligne += 1) {
      const demi = Math.max(2, Math.round((largeur / 2 + 2) * ((ligne + 1) / hauteurToit)));
      const ty = baseToit - hauteurToit + ligne;
      ctx.fillStyle = ligne % 4 === 0 ? mat.toit[2] : mat.toit[1];
      ctx.fillRect(centre - demi, ty, demi * 2 + 1, 1);
      ctx.fillStyle = mat.toit[0];
      ctx.fillRect(centre - demi, ty, Math.max(1, Math.round(demi * 0.28)), 1);
    }
    ctx.fillStyle = mat.toit[2];
    ctx.fillRect(gauche - 2, baseToit, largeur + 4, 2);
    // Trois éclats de tuile discrets empêchent les couvertures internes de
    // redevenir des triangles rouges uniformes.
    const rr = makeRandom(graineToit);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = mat.toit[0];
      ctx.fillRect(gauche + 3 + Math.round(rr() * (largeur - 7)), baseToit - 3 - Math.round(rr() * 5), 2, 1);
    }
  };

  // Grande salle et chapelle en arrière-plan. Elles dépassent à des hauteurs
  // différentes et brisent la symétrie sans concurrencer le donjon.
  const salleX = x + Math.round(24 * echelle);
  const salleL = Math.round(68 * echelle);
  const salleBase = base - Math.round(26 * echelle);
  pierreAppareil(ctx, salleX, salleBase - Math.round(34 * echelle), salleL, Math.round(34 * echelle), mat.pierre, 81, lumiere);
  toitInterieur(salleX, salleBase - Math.round(32 * echelle), salleL, Math.round(18 * echelle), 81);
  fenetreEclairee(ctx, salleX + Math.round(12 * echelle), salleBase - Math.round(24 * echelle), 5, 9, mat, 0.55);
  fenetreEclairee(ctx, salleX + Math.round(45 * echelle), salleBase - Math.round(25 * echelle), 5, 9, mat, 0.35);
  // Cheminée de la grande salle, implantée dans la pente.
  const chemX = salleX + Math.round(47 * echelle);
  const chemY = salleBase - Math.round(48 * echelle);
  ctx.fillStyle = mat.pierre[3];
  ctx.fillRect(chemX - 1, chemY + 4, 7, 13);
  ctx.fillStyle = mat.pierre[1];
  ctx.fillRect(chemX, chemY + 5, 5, 12);
  ctx.fillStyle = mat.pierre[0];
  ctx.fillRect(chemX - 2, chemY + 2, 9, 2);
  ctx.fillStyle = mat.creux;
  ctx.fillRect(chemX + 1, chemY + 2, 3, 1);
  if (ruine <= 0.5) {
    for (let i = 0; i < 3; i += 1) {
      const age = (temps * 0.18 + i / 3) % 1;
      ctx.globalAlpha = 0.2 * (1 - age);
      ctx.fillStyle = mat.pierre[2];
      ctx.fillRect(chemX + 2 + Math.round(Math.sin(temps + i) * age * 6), chemY - 1 - Math.round(age * 16), 2 + Math.round(age * 2), 2);
    }
    ctx.globalAlpha = 1;
  }

  const chapelleX = x + L - Math.round(61 * echelle);
  const chapelleL = Math.round(23 * echelle);
  const chapelleBase = base - Math.round(29 * echelle);
  pierreAppareil(ctx, chapelleX, chapelleBase - Math.round(51 * echelle), chapelleL, Math.round(51 * echelle), mat.pierre, 87, lumiere);
  toitInterieur(chapelleX - 2, chapelleBase - Math.round(49 * echelle), chapelleL + 4, Math.round(18 * echelle), 87);
  ctx.fillStyle = mat.creux;
  ctx.fillRect(chapelleX + Math.round(chapelleL / 2) - 2, chapelleBase - Math.round(39 * echelle), 5, 14);
  ctx.fillStyle = mat.lueur[1];
  ctx.fillRect(chapelleX + Math.round(chapelleL / 2), chapelleBase - Math.round(36 * echelle), 1, 8);

  // Cour intérieure et second rang de fortifications. Ces volumes en retrait
  // empêchent le château de se réduire à une façade composée de trois tours.
  drawCastleWall(ctx, {
    x0: x + Math.round(17 * echelle), x1: x + L - Math.round(17 * echelle),
    base: base - Math.round(24 * echelle), hauteur: Math.round(42 * echelle),
    mat, graine: 73, porte: null, temps, lumiere
  });
  drawCastleTower(ctx, {
    x: x + Math.round(42 * echelle), base: base - Math.round(19 * echelle),
    largeur: Math.round(20 * echelle), hauteur: Math.round(78 * echelle),
    mat, graine: 61, banniere: null, temps, lumiere
  });
  drawCastleTower(ctx, {
    x: x + L - Math.round(63 * echelle), base: base - Math.round(17 * echelle),
    largeur: Math.round(21 * echelle), hauteur: Math.round(72 * echelle),
    mat, graine: 67, banniere: null, temps, lumiere
  });

  drawCastleKeep(ctx, {
    x: x + Math.round(L * 0.34), base: base - Math.round(10 * echelle),
    largeur: Math.round(58 * echelle), hauteur: Math.round(118 * echelle),
    mat, graine: 31, temps, lumiere
  });

  // Deux couvertures de dépendances restent visibles entre le donjon et la
  // courtine. Elles sont dessinées AVANT le mur extérieur : leur base est donc
  // naturellement masquée et elles ne semblent plus collées sur la façade.
  toitInterieur(
    x + Math.round(50 * echelle), base - Math.round(48 * echelle),
    Math.round(34 * echelle), Math.round(12 * echelle), 91
  );
  toitInterieur(
    x + Math.round(118 * echelle), base - Math.round(46 * echelle),
    Math.round(30 * echelle), Math.round(11 * echelle), 93
  );
  drawCastleTower(ctx, {
    x: x + Math.round(6 * echelle), base,
    largeur: Math.round(26 * echelle), hauteur: Math.round(92 * echelle),
    mat, graine: 11, banniere: ruine > 0.5 ? null : banniere, temps, lumiere
  });
  drawCastleTower(ctx, {
    x: x + L - Math.round(32 * echelle), base,
    largeur: Math.round(26 * echelle), hauteur: Math.round(92 * echelle),
    mat, graine: 17, banniere: ruine > 0.5 ? null : banniere, temps, lumiere
  });
  drawCastleWall(ctx, {
    x0: x + Math.round(30 * echelle), x1: x + L - Math.round(30 * echelle),
    base, hauteur: Math.round(54 * echelle),
    mat, graine: 21, porte: x + Math.round(L / 2), temps, lumiere
  });

  // Brèches : des pans de mur effondrés, avec l'épaisseur de la maçonnerie
  // visible sur leur lèvre. Un simple rectangle noir se lisait comme un trou
  // découpé dans l'image plutôt que comme un mur ouvert.
  if (ruine > 0) {
    const rnd = makeRandom(555);
    for (let i = 0; i < Math.round(ruine * 7); i += 1) {
      const bx = x + Math.round(rnd() * L);
      const by = base - Math.round(rnd() * 70 * echelle);
      const bl = Math.round(6 + rnd() * 10);
      const bh = Math.round(4 + rnd() * 8);
      ctx.fillStyle = mat.creux;
      ctx.fillRect(bx, by, bl, bh);
      // Lèvre éclairée en haut, pierre à nu sur le côté au vent.
      ctx.fillStyle = mat.pierre[3];
      ctx.fillRect(bx, by, bl, 1);
      ctx.fillStyle = mat.pierre[2];
      ctx.fillRect(lumiere < 0 ? bx : bx + bl - 1, by, 1, bh);
    }
  }
}

// Village : plusieurs maisons, une route, des clôtures, un puits.
export function drawVillage(ctx, options) {
  const { x0, x1, base, graine = 91, temps = 0 } = options;
  const rnd = makeRandom(graine);
  let x = x0;
  while (x < x1 - 20) {
    const l = 18 + Math.round(rnd() * 12);
    const h = 20 + Math.round(rnd() * 12);
    const y = base - h;
    // Murs de torchis et colombages
    ctx.fillStyle = PALETTE["6"];
    ctx.fillRect(x, y, l, h);
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(x, y, 2, h);
    ctx.fillRect(x + l - 2, y, 2, h);
    ctx.fillRect(x, y + Math.round(h * 0.5), l, 2);
    // Toit de chaume, débordant
    const toitH = Math.round(l * 0.5);
    for (let i = 0; i < toitH; i += 1) {
      const larg = Math.round(l * (1 - i / toitH)) + 6;
      ctx.fillStyle = i < 2 ? PALETTE.c : PALETTE.b;
      ctx.fillRect(x + Math.round((l - larg) / 2), y - i, larg, 1);
    }
    // Porte et fenêtre allumée
    ctx.fillStyle = PALETTE.a;
    ctx.fillRect(x + Math.round(l / 2) - 3, base - 10, 6, 10);
    ctx.fillStyle = Math.sin(temps * 1.1 + x) > -0.3 ? PALETTE.e : PALETTE["2"];
    ctx.fillRect(x + 4, y + 6, 4, 4);
    x += l + 6 + Math.round(rnd() * 10);
  }
  // Clôture le long de la route
  ctx.fillStyle = PALETTE.a;
  for (let fx = x0; fx < x1; fx += 7) {
    ctx.fillRect(fx, base + 2, 1, 6);
  }
  ctx.fillRect(x0, base + 4, x1 - x0, 1);
}
