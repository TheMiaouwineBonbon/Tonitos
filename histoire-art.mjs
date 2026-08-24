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
  const { echelle = 1, teinte = null, alpha = 1, miroir = false } = options;
  if (alpha <= 0) return;
  const memeAlpha = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = memeAlpha * alpha;
  const { lignes, largeur } = sprite;
  for (let ligne = 0; ligne < lignes.length; ligne += 1) {
    const texte = lignes[ligne];
    for (let colonne = 0; colonne < texte.length; colonne += 1) {
      const couleur = PALETTE[texte[colonne]];
      if (!couleur) continue;
      const cx = miroir ? largeur - 1 - colonne : colonne;
      ctx.fillStyle = teinte || couleur;
      ctx.fillRect(
        Math.round(x + cx * echelle),
        Math.round(y + ligne * echelle),
        echelle,
        echelle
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
function peindreCiel(ctx, largeur, hauteur, teintes) {
  const paliers = teintes.length - 1;
  const bande = hauteur / paliers;
  for (let i = 0; i < paliers; i += 1) {
    const haut = Math.floor(i * bande);
    const bas = Math.floor((i + 1) * bande);
    const h = Math.max(1, bas - haut);
    for (let y = 0; y < h; y += 1) {
      ditherFill(ctx, 0, haut + y, largeur, 1, teintes[i], teintes[i + 1], y / h);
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
    graine = 1, rugosite = 0.55, decalage = 0, neige = 0, x0 = 0
  } = options;
  const rnd = makeRandom(graine);
  // Déplacement du point milieu sur une grille en puissance de deux : chaque
  // passe divise l'intervalle par deux ET l'amplitude par `rugosite`, si bien
  // que TOUS les points finissent renseignés. Une première version ne semait
  // que quelques colonnes et laissait le reste à zéro : la crête sortait en
  // pics d'un pixel au lieu d'une ligne de montagnes.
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
  // Recadrage sur [0, hauteur] : le déplacement peut sortir des bornes, et
  // une crête tronquée par le haut de l'écran se voit tout de suite.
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
  for (let x = 0; x < largeur; x += 1) {
    // Le défilement (parallaxe) boucle sur la grille, pas sur la largeur de
    // l'écran : sinon la crête sauterait au moment du raccord.
    const source = (((x + decalage) % taille) + taille) % taille;
    const h = Math.max(1, Math.round(points[source]));
    const sommet = base - h;
    ctx.fillStyle = couleur;
    ctx.fillRect(x0 + x, sommet, 1, base - sommet);
    if (couleurCrete) {
      ctx.fillStyle = couleurCrete;
      ctx.fillRect(x0 + x, sommet, 1, 1);
    }
    // Neige : seulement au-dessus d'une altitude, avec une limite irrégulière.
    if (neige > 0 && h > hauteur * neige) {
      const epaisseur = Math.round((h - hauteur * neige) * 0.5);
      ctx.fillStyle = PALETTE["7"];
      ctx.fillRect(x0 + x, sommet, 1, Math.max(1, epaisseur));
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
  const { x0, x1, base, graine = 11, temps = 0, teinte = "3", teinteToit = "o", lumiere = "e" } = options;
  const rnd = makeRandom(graine);
  let x = x0;
  while (x < x1) {
    const l = 6 + Math.floor(rnd() * 9);
    const h = 10 + Math.floor(rnd() * 26);
    ctx.fillStyle = PALETTE[teinte];
    ctx.fillRect(x, base - h, l, h);
    ctx.fillStyle = PALETTE[teinteToit];
    for (let i = 0; i < Math.floor(l / 2); i += 1) {
      ctx.fillRect(x + i, base - h - Math.floor(l / 2) + i, l - i * 2, 1);
    }
    // Fenêtres : le scintillement vient d'un décalage de phase par fenêtre.
    for (let fy = base - h + 3; fy < base - 3; fy += 5) {
      for (let fx = x + 2; fx < x + l - 2; fx += 4) {
        const phase = (fx * 13 + fy * 7) % 100;
        const vif = Math.sin(temps * 1.4 + phase) > -0.3;
        ctx.fillStyle = vif ? PALETTE[lumiere] : PALETTE["2"];
        ctx.fillRect(fx, fy, 2, 2);
      }
    }
    x += l + 1 + Math.floor(rnd() * 3);
  }
}

// Océan : des lignes d'écume qui défilent, jamais une surface plate.
export function drawSea(ctx, options) {
  const { x0, x1, y0, y1, temps = 0, graine = 3 } = options;
  const hauteur = Math.max(1, y1 - y0);
  for (let y = 0; y < hauteur; y += 1) {
    // Plus on descend, plus l'eau s'éclaircit : c'est ce qui donne la
    // perspective sans dessiner un seul reflet.
    ditherFill(ctx, x0, y0 + y, x1 - x0, 1, PALETTE.k, PALETTE.l, y / hauteur);
  }
  const rnd = makeRandom(graine);
  for (let i = 0; i < 26; i += 1) {
    const base = rnd();
    const y = y0 + Math.floor(base * hauteur);
    const derive = Math.sin(temps * 0.8 + base * 30) * 12;
    const largeurZone = Math.max(1, x1 - x0);
    const x = x0 + (((Math.floor(base * largeurZone + derive) % largeurZone) + largeurZone) % largeurZone);
    const l = 3 + Math.floor(rnd() * 7);
    ctx.fillStyle = base > 0.72 ? PALETTE.n : PALETTE.m;
    ctx.fillRect(x, y, l, 1);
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
  ctx.fillStyle = PALETTE[couleur];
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
  ctx.fillStyle = PALETTE[fond];
  ctx.fillRect(x, y, largeur, hauteur);
  ctx.fillStyle = PALETTE[teinte];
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
  ctx.fillStyle = PALETTE[teinte];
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
  const bord = PALETTE[teinte] || teinte;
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
