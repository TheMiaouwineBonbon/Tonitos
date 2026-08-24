// Espace monde, caméra et couches de la cinématique.
//
// POURQUOI CE MODULE EXISTE
// -------------------------
// Chaque scène déplaçait ses éléments à la main pour simuler un travelling :
//
//     drawForest({ x0: mer + 10 - camera * 0.72 })
//     drawCity({   x0: W - 150 - camera * 0.72 })
//     const mer = W * 0.3 - camera * 0.6            // ← 0,6 et non 0,72
//     drawRidge({ largeur: 60, decalage: 0 })       // ← ne bougeait pas du tout
//
// Trois objets posés sur le MÊME sol défilaient donc à trois vitesses : la
// forêt glissait sur le terrain qui la portait, et le volcan restait cloué au
// bord de l'écran pendant que ses braises, elles, suivaient la caméra. C'est
// exactement le « retard » visible à l'écran : ce n'était pas un problème de
// temps, mais de coordonnées recalculées séparément à chaque appel.
//
// LE PRINCIPE RETENU
// ------------------
// Un objet du monde ne connaît plus l'écran. Il a une position MONDE, fixe.
// La caméra a une position, et c'est le rendu — lui seul — qui convertit :
//
//     xEcran = xMonde - camera.x * parallaxe(couche)
//
// Deux objets d'une même couche partagent forcément la même parallaxe : ils ne
// peuvent plus se désynchroniser, quoi qu'il arrive à la caméra.
//
// L'écran, lui, garde ses propres coordonnées : sous-titres, bouton Passer,
// flashs plein écran. Ceux-là ne doivent JAMAIS suivre la caméra.

// --- Couches --------------------------------------------------------------
// De l'arrière vers l'avant. La valeur est le facteur de parallaxe : 1 = le
// plan du sol, sur lequel marchent les personnages.
//
// L'ordre de ce tableau EST l'ordre de dessin. Il n'y a donc plus de z-index
// à arbitrer scène par scène : on dessine couche par couche, dans l'ordre.
export const COUCHES = Object.freeze({
  CIEL: 0.04,
  FOND_LOINTAIN: 0.18,
  FOND_PROCHE: 0.42,
  SOL: 1,
  BATIMENTS: 1,
  PERSONNAGES: 1,
  EFFETS_MONDE: 1,
  PREMIER_PLAN: 1.18
});

export const ORDRE_COUCHES = Object.freeze([
  "CIEL",
  "FOND_LOINTAIN",
  "FOND_PROCHE",
  "SOL",
  "BATIMENTS",
  "PERSONNAGES",
  "EFFETS_MONDE",
  "PREMIER_PLAN"
]);

// --- Caméra ---------------------------------------------------------------

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
  }

  reinitialiser() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
  }

  // Position écran d'une abscisse monde, pour une parallaxe donnée.
  // L'arrondi est fait ICI et nulle part ailleurs : arrondir deux fois, à des
  // endroits différents, faisait vibrer les objets d'un pixel entre eux.
  versEcranX(xMonde, parallaxe = 1) {
    return Math.round(xMonde - this.x * parallaxe);
  }

  versEcranY(yMonde, parallaxe = 1) {
    return Math.round(yMonde - this.y * parallaxe);
  }
}

// --- Monde ----------------------------------------------------------------
// Passé à chaque scène. C'est le SEUL moyen d'obtenir une position écran :
// une scène qui calculerait « - camera * 0.7 » à la main réintroduirait
// aussitôt le bug qu'on vient de corriger.
export class Monde {
  constructor(largeur, hauteur) {
    this.W = largeur;
    this.H = hauteur;
    this.camera = new Camera();
    // Niveau du sol, en coordonnées monde. Les personnages s'y ancrent par
    // les PIEDS : c'est ce qui garantit qu'ils ne flottent pas et qu'ils
    // partagent tous la même ligne d'horizon.
    this.solY = Math.round(hauteur * 0.78);
    this.couche = "SOL";
  }

  reinitialiser(solY = Math.round(this.H * 0.78)) {
    this.camera.reinitialiser();
    this.solY = solY;
    this.couche = "SOL";
  }

  // Ouvre une couche : tout ce qui est dessiné ensuite partage sa parallaxe.
  entrer(nom) {
    this.couche = nom;
    return COUCHES[nom] ?? 1;
  }

  get parallaxe() {
    return COUCHES[this.couche] ?? 1;
  }

  // Conversion monde → écran, sur la couche courante.
  x(xMonde, couche = this.couche) {
    return this.camera.versEcranX(xMonde, COUCHES[couche] ?? 1);
  }

  y(yMonde, couche = this.couche) {
    return this.camera.versEcranY(yMonde, (COUCHES[couche] ?? 1) * 0.35);
  }

  // Un objet est-il dans le champ ? Sert à ne pas dessiner ce qu'on ne voit
  // pas : sur un travelling, la moitié du décor est hors écran.
  visible(xMonde, largeur = 0, couche = this.couche) {
    const x = this.x(xMonde, couche);
    return x + largeur >= -8 && x <= this.W + 8;
  }
}

// --- Échelle --------------------------------------------------------------
// Un système d'échelle commun, pour que rien ne soit plus dimensionné « à
// l'œil ». L'unité est l'humain adulte debout ; tout le reste s'exprime par
// rapport à lui. Une porte plus basse qu'un personnage se voit immédiatement.
export const HUMAIN = 46; // pixels logiques, sur une image de 270 de haut

export const ECHELLE = Object.freeze({
  humain: 1,
  nain: 0.72,          // Dyklanne : trapu, nettement plus bas
  enfant: 0.62,
  porte: 1.85,
  table: 0.46,
  banc: 0.3,
  tonneau: 0.62,
  cheval: 1.05,
  maison: 3.4,
  tour: 8.5,
  donjon: 11,
  dragon: 3.2,
  geant: 2.4
});

// Hauteur en pixels d'un élément, à partir de l'échelle commune.
export function taille(type) {
  return Math.round(HUMAIN * (ECHELLE[type] ?? 1));
}

// Facteur d'agrandissement ENTIER d'un sprite pour atteindre une hauteur
// cible. Les scales fractionnaires rendent le pixel art flou : on préfère
// approcher la taille voulue avec un entier, quitte à ajuster le sprite.
export function echelleEntiere(sprite, hauteurVoulue) {
  return Math.max(1, Math.round(hauteurVoulue / sprite.hauteur));
}

// --- Acteur ---------------------------------------------------------------
// Un personnage du monde : position monde, sprite, ombre. Le tout se déplace
// d'un bloc, parce que c'est UN objet. Une arme ou une ombre qui vivait dans
// ses propres coordonnées globales finissait toujours par décrocher.
export class Acteur {
  constructor(spec) {
    this.sprite = spec.sprite;
    this.x = spec.x || 0;              // monde, au CENTRE du personnage
    this.y = spec.y || 0;              // monde, aux PIEDS
    this.echelle = spec.echelle || 3;
    this.couche = spec.couche || "PERSONNAGES";
    this.miroir = Boolean(spec.miroir);
    this.teinte = spec.teinte || null;
    this.alpha = spec.alpha ?? 1;
    this.ombre = spec.ombre !== false;
    // Décalage vertical d'animation (respiration, saut). Il s'ajoute au
    // rendu, jamais à la position monde : le personnage reste ancré au sol.
    this.bond = 0;
  }

  get largeurEcran() {
    return this.sprite.largeur * this.echelle;
  }

  get hauteurEcran() {
    return this.sprite.hauteur * this.echelle;
  }

  // Coin haut-gauche à l'écran. L'ancrage est centre / pieds : c'est ce qui
  // permet de poser un personnage « à x=120 sur le sol » sans calculer sa
  // hauteur à chaque fois.
  ecran(monde) {
    return {
      x: monde.x(this.x, this.couche) - Math.round(this.largeurEcran / 2),
      y: Math.round(this.y - this.hauteurEcran + this.bond)
    };
  }
}
