// Ciel et nuages d'Aetheria.
//
// POURQUOI CE MODULE EXISTE
// -------------------------
// Les nuages étaient trois demi-cercles empilés, peints en deux valeurs, et
// le même sprite revenait quatre fois sur la même image. Ils se lisaient comme
// des formes rondes blanches posées devant un dégradé, pas comme un ciel.
//
// Ici, un nuage n'est plus un sprite : c'est une FORMATION, construite à la
// volée à partir d'une graine. Chaque formation a sa propre silhouette, son
// volume et son éclairage, et deux nuages ne peuvent pas être identiques.
//
// CONSTRUCTION D'UN NUAGE
// -----------------------
//   1. Un squelette de lobes de rayons et de hauteurs variés, jamais alignés
//      sur une base commune — c'est l'alignement qui donnait la frise.
//   2. Un champ de densité : pour chaque pixel, la somme des contributions
//      des lobes. Au-delà d'un seuil, le pixel appartient au nuage. La
//      silhouette obtenue a des cassures, des excroissances et des zones
//      plates, comme un vrai cumulus.
//   3. Quatre valeurs posées selon la LUMIÈRE : lumière franche sur le bord
//      haut-gauche, corps, ombre, ombre profonde sous le ventre.
//
// La lumière vient de la même direction que le reste de la scène (en haut à
// gauche). Un nuage éclairé par la droite dans un décor éclairé par la gauche
// se remarque immédiatement.

import { PALETTE, makeRandom, teint
} from "./histoire-art.mjs?v=20260824-aetheria-5";

// Direction du soleil, partagée avec le reste du décor.
export const SOLEIL = Object.freeze({ x: -1, y: -1 });

// --- Familles de nuages ---------------------------------------------------
// Chacune a sa propre statistique de lobes. Ce sont ces réglages, et non des
// dessins figés, qui distinguent un voile étiré d'une masse d'orage.
export const FAMILLES_NUAGE = Object.freeze({
  // Petits nuages fins, très haut dans le ciel.
  voile: { lobes: [3, 5], rayon: [3, 7], etalement: 1.9, aplatissement: 0.34, seuil: 0.9 },
  // Nuage moyen, le cas courant.
  moyen: { lobes: [5, 8], rayon: [4, 10], etalement: 1.62, aplatissement: 0.44, seuil: 0.9 },
  // Grande masse, avec du ventre.
  masse: { lobes: [7, 11], rayon: [6, 14], etalement: 1.58, aplatissement: 0.5, seuil: 0.88 },
  // Nuage étiré par le vent.
  etire: { lobes: [5, 8], rayon: [4, 9], etalement: 2.6, aplatissement: 0.3, seuil: 0.88 },
  // Fragments épars, presque déchirés.
  fragment: { lobes: [2, 3], rayon: [3, 6], etalement: 2.2, aplatissement: 0.4, seuil: 0.95 },
  // Nuage d'orage : lourd, vertical, ventre sombre.
  orage: { lobes: [7, 11], rayon: [9, 20], etalement: 1.1, aplatissement: 0.86, seuil: 0.8 }
});

// Teintes de nuage, par ambiance. Quatre valeurs :
//   lumiere  la crête tournée vers le soleil
//   corps    le cœur de la masse
//   ombre    le flanc
//   ventre   le dessous
//
// CE QUI A CHANGÉ, ET POURQUOI
// ----------------------------
// Ces quatre valeurs étaient des clés de la gamme sombre, et l'ambiance
// employée en plein jour piochait dans les ocres : crème, beige, orange,
// brun-orange. Résultat : de grosses masses beiges cernées d'un liseré orange,
// qui accrochaient l'œil bien plus que le château et ressemblaient à des
// morceaux de pain flottant devant le décor.
//
// De jour, un nuage est blanc et son ombre est BLEUE — c'est le ciel qui
// l'éclaire par en dessous, pas un couchant. L'écart entre la crête et le
// ventre reste faible : un ventre trop sombre cerne le nuage et le détache du
// ciel comme un autocollant. Le volume vient de l'ORDRE des valeurs, pas de
// leur écart.
export const TEINTES_NUAGE = Object.freeze({
  // Plein jour : blanc chaud en crête, blanc cassé au cœur, lavande clair en
  // ombre. Rien d'orange nulle part.
  jour: {
    lumiere: "#fffdf6", corps: "#eef4fb", ombre: "#cbd9ef", ventre: "#a8bcdd"
  },
  // Milieu de journée, ciel franc : les nuages sont plus lumineux encore.
  midi: {
    lumiere: "#ffffff", corps: "#f4f8fd", ombre: "#d6e2f4", ventre: "#b6c9e6"
  },
  // Fin d'après-midi : le soleil rase, la crête se dore, mais le ventre reste
  // bleu. C'est ce contraste chaud/froid qui fait la lumière du soir.
  ambre: {
    lumiere: "#fff3d4", corps: "#f2ecec", ombre: "#cdc3dd", ventre: "#a3a6cc"
  },
  // Couchant franc : là, l'or et le rose sont légitimes.
  couchant: {
    lumiere: "#ffe2a8", corps: "#f2b184", ombre: "#c1748f", ventre: "#8b5580"
  },
  // NUIT. Pas les mêmes nuages assombris : une palette propre, bleu nuit et
  // violet froid, avec un highlight LUNAIRE — argenté, jamais jaune. Le ventre
  // rejoint presque la couleur du ciel, si bien que les nuages s'intègrent au
  // ciel au lieu de flotter devant.
  nuit: {
    lumiere: "#9fb2e0", corps: "#5a6ba6", ombre: "#3a4576", ventre: "#28305a"
  },
  // Nuit d'avant la tempête divine : le violet s'installe, mais graduellement.
  presage: {
    lumiere: "#a898d4", corps: "#6f5f9e", ombre: "#463a6b", ventre: "#2d2547"
  },
  orage: {
    lumiere: "#6b7391", corps: "#464d68", ombre: "#2c3049", ventre: "#191c2e"
  },
  cendre: {
    lumiere: "#9a8d84", corps: "#6d6259", ombre: "#453e38", ventre: "#282320"
  }
});

// Construit le squelette d'une formation : des lobes de tailles variées,
// posés à des hauteurs différentes.
function squelette(famille, largeur, graine) {
  const spec = FAMILLES_NUAGE[famille] || FAMILLES_NUAGE.moyen;
  const rnd = makeRandom(graine);
  const nombre = spec.lobes[0] + Math.floor(rnd() * (spec.lobes[1] - spec.lobes[0] + 1));
  const lobes = [];
  for (let i = 0; i < nombre; i += 1) {
    const t = nombre === 1 ? 0.5 : i / (nombre - 1);
    // Rayon : les lobes du centre sont plus gros que ceux des extrémités, ce
    // qui donne une masse au lieu d'un chapelet régulier.
    const centrage = 1 - Math.abs(t - 0.5) * 1.5;
    const rayon = spec.rayon[0] + (spec.rayon[1] - spec.rayon[0]) * Math.max(0.15, centrage) * (0.6 + rnd() * 0.7);
    lobes.push({
      // Décalage horizontal irrégulier : sans lui, les lobes s'alignent.
      x: (t - 0.5) * largeur * (spec.etalement / 2) + (rnd() - 0.5) * rayon * 1.4,
      // Hauteur variable : c'est elle qui casse la base plate.
      y: (rnd() - 0.35) * rayon * spec.aplatissement * 1.6,
      r: rayon
    });
  }
  return { lobes, spec };
}

// --- Cache de formations --------------------------------------------------
// Le champ de densité coûte cher : une exponentielle par lobe et par pixel.
// Recalculé à chaque image pour une quinzaine de nuages, il faisait passer le
// rendu de 2,7 à 28 ms — bien au-delà du budget de 16,7 ms d'une image à
// 60 im/s.
//
// Or une formation est ENTIÈREMENT déterminée par sa graine, sa famille, sa
// largeur et son ambiance : elle ne change jamais. On la peint donc une seule
// fois sur une surface hors écran, puis on se contente de la recopier. Seule
// sa POSITION varie d'une image à l'autre.
const CACHE_NUAGES = new Map();
const CACHE_NUAGES_MAX = 96;

function surfaceHorsEcran(largeur, hauteur) {
  try {
    if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(largeur, hauteur);
    if (typeof document !== "undefined" && document.createElement) {
      const c = document.createElement("canvas");
      c.width = largeur;
      c.height = hauteur;
      return c;
    }
  } catch {
    return null;
  }
  return null;
}

// Dessine une formation nuageuse, en la mettant en cache. `alpha` sert aux
// nuages très lointains.
export function drawCloudFormation(ctx, options) {
  const {
    x: posX, y: posY, largeur: larg = 60, famille: fam = "moyen",
    graine: gr = 1, teintes: tt = TEINTES_NUAGE.jour, alpha: al = 1
  } = options;
  const cle = `${fam}:${gr}:${Math.round(larg)}:${tt.lumiere}${tt.corps}${tt.ombre}${tt.ventre}`;
  let vignette = CACHE_NUAGES.get(cle);
  if (vignette === undefined) {
    vignette = peindreFormation(fam, larg, gr, tt);
    if (CACHE_NUAGES.size >= CACHE_NUAGES_MAX) {
      CACHE_NUAGES.delete(CACHE_NUAGES.keys().next().value);
    }
    CACHE_NUAGES.set(cle, vignette);
  }
  if (vignette && typeof ctx.drawImage === "function") {
    const memeAlpha = ctx.globalAlpha;
    ctx.globalAlpha = memeAlpha * al;
    ctx.drawImage(vignette.surface, Math.round(posX + vignette.dx), Math.round(posY + vignette.dy));
    ctx.globalAlpha = memeAlpha;
    return;
  }
  // Pas de surface disponible (tests sous Node) : on peint directement.
  peindreFormationDirect(ctx, options);
}

// Peint une formation sur une surface hors écran, et renvoie son décalage.
function peindreFormation(famille, largeur, graine, teintes) {
  const mesure = boiteFormation(famille, largeur, graine);
  if (!mesure) return null;
  const surface = surfaceHorsEcran(mesure.largeur, mesure.hauteur);
  if (!surface) return null;
  const pinceau = surface.getContext("2d");
  if (!pinceau) return null;
  peindreFormationDirect(pinceau, {
    x: -mesure.minX, y: -mesure.minY,
    largeur, famille, graine, teintes, alpha: 1
  });
  return { surface, dx: mesure.minX, dy: mesure.minY };
}

function boiteFormation(famille, largeur, graine) {
  const { lobes } = squelette(famille, largeur, graine);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const lobe of lobes) {
    minX = Math.min(minX, lobe.x - lobe.r * 1.2);
    maxX = Math.max(maxX, lobe.x + lobe.r * 1.2);
    minY = Math.min(minY, lobe.y - lobe.r * 1.2);
    maxY = Math.max(maxY, lobe.y + lobe.r * 1.2);
  }
  if (!Number.isFinite(minX)) return null;
  minX = Math.floor(minX) - 1;
  minY = Math.floor(minY) - 1;
  return {
    minX, minY,
    largeur: Math.max(1, Math.ceil(maxX) - minX + 2),
    hauteur: Math.max(1, Math.ceil(maxY) - minY + 2)
  };
}

function peindreFormationDirect(ctx, options) {
  const {
    x, y, largeur = 60, famille = "moyen", graine = 1,
    teintes = TEINTES_NUAGE.jour, alpha = 1
  } = options;
  const { lobes, spec } = squelette(famille, largeur, graine);

  // Boîte englobante du champ de densité.
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const lobe of lobes) {
    minX = Math.min(minX, lobe.x - lobe.r * 1.2);
    maxX = Math.max(maxX, lobe.x + lobe.r * 1.2);
    minY = Math.min(minY, lobe.y - lobe.r * 1.2);
    maxY = Math.max(maxY, lobe.y + lobe.r * 1.2);
  }
  if (!Number.isFinite(minX)) return;

  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * alpha;

  // Champ de densité : la somme des lobes décide de l'appartenance au nuage.
  // Une simple réunion de disques donnerait un contour en festons réguliers ;
  // la somme crée des jonctions molles et des bords irréguliers.
  const densite = (px, py) => {
    let total = 0;
    for (const lobe of lobes) {
      const dx = (px - lobe.x) / lobe.r;
      // Le nuage est aplati verticalement : un disque parfait fait ballon.
      const dy = (py - lobe.y) / (lobe.r * spec.aplatissement * 1.6);
      const d2 = dx * dx + dy * dy;
      if (d2 < 4) total += Math.exp(-d2 * 1.1);
    }
    return total;
  };

  for (let py = Math.floor(minY); py <= Math.ceil(maxY); py += 1) {
    for (let px = Math.floor(minX); px <= Math.ceil(maxX); px += 1) {
      const d = densite(px, py);
      if (d < spec.seuil) continue;
      // Densité du voisin situé du côté du soleil : s'il est hors du nuage,
      // on est sur le bord éclairé. C'est ce test qui pose la lumière sans
      // avoir à calculer une normale.
      const versSoleil = densite(px + SOLEIL.x * 1.6, py + SOLEIL.y * 1.6);
      const versOmbre = densite(px - SOLEIL.x * 1.6, py - SOLEIL.y * 1.6);
      let teinte;
      if (versSoleil < spec.seuil) teinte = teintes.lumiere;        // crête éclairée
      else if (versOmbre < spec.seuil * 0.92) teinte = teintes.ventre; // dessous
      else if (d > spec.seuil * 1.55) teinte = teintes.corps;        // cœur
      else teinte = teintes.ombre;                                   // flanc
      ctx.fillStyle = teint(teinte);
      ctx.fillRect(Math.round(x + px), Math.round(y + py), 1, 1);
    }
  }
  ctx.globalAlpha = memeAlpha;
}

// --- Couches de nuages ----------------------------------------------------
// Trois profondeurs, chacune avec sa vitesse. Les nuages ne sont PAS répartis
// régulièrement : ils vont par groupes, séparés par de larges zones de ciel
// ouvert. Une répartition uniforme donnait une frise décorative.
//
// `trouee` indique l'abscisse monde d'un point focal (le château) : aucune
// masse n'y est placée, pour ne pas écraser la lisibilité du sujet.

const COUCHES_NUAGE = Object.freeze([
  { nom: "loin", parallaxe: 0.02, derive: 0.5, alpha: 0.55, echelle: 0.6 },
  { nom: "milieu", parallaxe: 0.05, derive: 1.1, alpha: 0.85, echelle: 1 },
  { nom: "proche", parallaxe: 0.1, derive: 2.1, alpha: 1, echelle: 1.15 }
]);

// Formations d'une couche, tirées une fois pour toutes d'une graine : le ciel
// est donc identique d'une lecture à l'autre.
function formations(couche, largeurMonde, graine) {
  const rnd = makeRandom(graine);
  const liste = [];
  // Groupes de 1 à 3 nuages, séparés par de grandes respirations.
  let x = -80;
  while (x < largeurMonde) {
    const taille = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < taille; i += 1) {
      // Sept silhouettes possibles, réparties par profondeur. Les grosses
      // masses sont devenues MINORITAIRES : elles occupaient la moitié de la
      // couche proche, et le ciel finissait bouché d'un bord à l'autre. La
      // composition a besoin de respirer autant que de nuages.
      const tirage = rnd();
      const famille = couche.nom === "loin"
        ? (tirage > 0.55 ? "voile" : tirage > 0.2 ? "fragment" : "etire")
        : couche.nom === "milieu"
          ? (tirage > 0.6 ? "moyen" : tirage > 0.28 ? "etire" : "fragment")
          // La couche proche n'emploie plus de « masse » presque circulaire :
          // ses gros nuages étaient lus comme des œufs blancs. Plusieurs
          // formations moyennes étirées donnent un volume plus crédible.
          : (tirage > 0.58 ? "moyen" : tirage > 0.18 ? "etire" : "fragment");
      liste.push({
        x: x + i * (28 + rnd() * 38),
        // Altitudes franchement différentes : c'est ce qui supprime la ligne.
        // Le plancher à 14 px laisse le bandeau « Archives d'Aetheria »
        // lisible : les nuages passaient dessous et le noyaient.
        y: 14 + rnd() * (couche.nom === "loin" ? 30 : couche.nom === "milieu" ? 48 : 62),
        // Tailles nettement plus contrastées d'un nuage à l'autre, et un
        // plafond abaissé : sur 480 px de large, une formation de 175 px
        // mangeait plus du tiers du ciel à elle seule.
        largeur: (26 + Math.pow(rnd(), 1.6) * 72) * couche.echelle,
        famille,
        graine: Math.floor(rnd() * 100000)
      });
    }
    // Respiration : de larges pans de ciel vide entre deux groupes.
    x += 96 + rnd() * 168;
  }
  return liste;
}

const CACHE_FORMATIONS = new Map();

// Dessine les trois couches de nuages.
//
// SYNCHRONISATION : la dérive est une fonction de `temps` (le temps de scène)
// et la parallaxe une fonction de `camera`. Les nuages partagent donc
// exactement l'horloge et la caméra du reste du monde — ils ne peuvent pas
// rester une frame en arrière.
export function drawSky(ctx, options) {
  const {
    largeur, hauteur, camera = 0, temps = 0,
    ambiance = "jour", trouee = null, densite = 1
  } = options;
  const teintes = TEINTES_NUAGE[ambiance] || TEINTES_NUAGE.jour;
  const largeurMonde = largeur * 3;

  for (const couche of COUCHES_NUAGE) {
    const cle = `${couche.nom}:${largeurMonde}:${ambiance}`;
    if (!CACHE_FORMATIONS.has(cle)) {
      CACHE_FORMATIONS.set(cle, formations(couche, largeurMonde, 7331 + couche.nom.length * 97));
    }
    for (const nuage of CACHE_FORMATIONS.get(cle)) {
      // Position écran : parallaxe de la caméra + dérive propre au vent.
      let x = nuage.x - camera * couche.parallaxe - temps * couche.derive;
      // Bouclage sur la largeur du monde, pour un ciel sans fin.
      x = ((x % largeurMonde) + largeurMonde) % largeurMonde - largeur;
      if (x + nuage.largeur < -30 || x > largeur + 30) continue;
      // Trouée au-dessus du point focal : on n'écrase pas le sujet.
      if (trouee !== null && Math.abs(x + nuage.largeur / 2 - trouee) < 60 && nuage.famille === "masse") continue;
      if (densite < 1 && (nuage.graine % 100) / 100 > densite) continue;
      drawCloudFormation(ctx, {
        x, y: nuage.y, largeur: nuage.largeur,
        famille: nuage.famille, graine: nuage.graine,
        teintes, alpha: couche.alpha
      });
    }
  }
}

// Libère les caches : appelé à l'arrêt de la cinématique, pour ne rien laisser
// en mémoire une fois revenu au menu.
export function clearSkyCache() {
  CACHE_FORMATIONS.clear();
  CACHE_NUAGES.clear();
}
