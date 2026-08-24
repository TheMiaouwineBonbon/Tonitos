// Préparation des portraits 16 bits des quatre héros pour la cinématique.
//
// Les sources font 1024 × 1536 et pèsent 2,2 Mo chacune : telles quelles, ce
// sont 9 Mo à télécharger pour une séquence de trois minutes. Elles arrivent
// en plus sur un fond noir dégradé, qui formerait un rectangle sombre dès
// qu'on les pose sur un ciel clair.
//
// Ce script fait donc trois choses, en Node pur (le projet n'ajoute aucune
// dépendance d'image) :
//
//   1. DÉTOURAGE par remplissage depuis les bords. Un simple seuil de
//      luminosité était exclu : il aurait mangé l'armure noire de Connor et
//      le pantalon sombre de Daemon. Le fond, lui, touche les quatre bords et
//      forme une seule zone connexe — on part donc du bord et on s'arrête au
//      personnage.
//   2. RECADRAGE sur la boîte opaque, pour ne pas transporter du vide.
//   3. RÉDUCTION à une hauteur cible, en conservant les proportions.
//
// Usage : node tools/preparer-heros.mjs <dossier source>

import fs from "node:fs";
import path from "node:path";
import { lirePng, ecrirePng } from "./reduire-png.js";

// Hauteur de stockage. La cinématique montre un héros à ~210 px sur son
// canvas interne de 270, et l'image est ensuite agrandie d'environ 1,75 sur
// un téléphone en paysage : 384 px couvrent ce besoin sans excès.
const HAUTEUR_CIBLE = 384;

// Tolérance du détourage, mesurée : à 62 le remplissage traversait les zones
// sombres des personnages et n'en laissait que les contours lumineux ; à 6 le
// fond n'était rempli qu'à 42 %. À 10, le fond représente ~65 % de l'image,
// ce qui correspond à la place réellement occupée par le décor.
const TOLERANCE = 10;

// Trois des quatre demandent un seuil plus serré : Connor a une armure noire
// sur fond noir, Daemon des bottes noires et Dyklanne des bottes brun foncé.
// À 10, le remplissage traversait ces zones et détachait les jambes du corps ;
// la plus grande zone connexe ne retenait alors que le buste, et le recadrage
// zoomait dessus — Daemon ne conservait que 53 % de sa hauteur.
// Le contrôle « garde X % de la hauteur » plus bas rend ce défaut visible.
const SOURCES = [
  { fichier: "Marinéhote 16-bits.png", sortie: "Marinehote" },
  { fichier: "Connor 16-bits.png", sortie: "Connor", tolerance: 5 },
  { fichier: "Daemon 16-bits.png", sortie: "Daemon", tolerance: 5 },
  { fichier: "Dyklanne 16-bits.png", sortie: "Dyklanne", tolerance: 5 }
];

// --- Détourage ------------------------------------------------------------

function distance(pixels, a, b) {
  return (
    Math.abs(pixels[a] - pixels[b]) +
    Math.abs(pixels[a + 1] - pixels[b + 1]) +
    Math.abs(pixels[a + 2] - pixels[b + 2])
  );
}

// Plus grande zone connexe de pixels NON marqués. Parcours en largeur avec
// une pile explicite : une récursion sur un million de pixels déborderait.
function plusGrandeZone(fond, largeur, hauteur) {
  const vu = new Uint8Array(fond.length);
  let meilleure = null;
  let meilleureTaille = 0;
  for (let depart = 0; depart < fond.length; depart += 1) {
    if (fond[depart] || vu[depart]) continue;
    const zone = [];
    const pile = [depart];
    vu[depart] = 1;
    while (pile.length > 0) {
      const index = pile.pop();
      zone.push(index);
      const x = index % largeur;
      const y = (index - x) / largeur;
      if (x > 0 && !fond[index - 1] && !vu[index - 1]) { vu[index - 1] = 1; pile.push(index - 1); }
      if (x < largeur - 1 && !fond[index + 1] && !vu[index + 1]) { vu[index + 1] = 1; pile.push(index + 1); }
      if (y > 0 && !fond[index - largeur] && !vu[index - largeur]) { vu[index - largeur] = 1; pile.push(index - largeur); }
      if (y < hauteur - 1 && !fond[index + largeur] && !vu[index + largeur]) { vu[index + largeur] = 1; pile.push(index + largeur); }
    }
    if (zone.length > meilleureTaille) { meilleureTaille = zone.length; meilleure = zone; }
  }
  const garde = new Uint8Array(fond.length);
  if (meilleure) for (const index of meilleure) garde[index] = 1;
  return garde;
}

function detourer(image, tolerance = TOLERANCE) {
  const { largeur, hauteur, pixels } = image;
  const fond = new Uint8Array(largeur * hauteur);
  const pile = [];

  // Amorce : tous les pixels du bord. Le fond est connexe et les touche
  // tous ; le personnage, lui, garde une marge sur les quatre côtés.
  const empiler = (x, y) => {
    if (x < 0 || y < 0 || x >= largeur || y >= hauteur) return;
    const index = y * largeur + x;
    if (fond[index]) return;
    fond[index] = 1;
    pile.push(index);
  };
  for (let x = 0; x < largeur; x += 1) {
    empiler(x, 0);
    empiler(x, hauteur - 1);
  }
  for (let y = 0; y < hauteur; y += 1) {
    empiler(0, y);
    empiler(largeur - 1, y);
  }

  // Propagation : on avance tant que la couleur reste proche de celle du
  // voisin d'où l'on vient. On compare de proche en proche, et non à une
  // couleur de référence unique, pour suivre le dégradé du fond.
  while (pile.length > 0) {
    const index = pile.pop();
    const x = index % largeur;
    const y = (index - x) / largeur;
    const source = index * 4;
    const voisins = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [vx, vy] of voisins) {
      if (vx < 0 || vy < 0 || vx >= largeur || vy >= hauteur) continue;
      const vIndex = vy * largeur + vx;
      if (fond[vIndex]) continue;
      if (distance(pixels, source, vIndex * 4) > tolerance) continue;
      fond[vIndex] = 1;
      pile.push(vIndex);
    }
  }

  // Le remplissage laisse des mouchetures : des pixels de décor un peu trop
  // contrastés, isolés dans les coins, qu'il n'a pas pu atteindre. Elles
  // suffisaient à faire échouer le recadrage, qui retombait sur l'image
  // entière. On ne conserve donc que la plus grande zone connexe non remplie —
  // le personnage — et tout le reste rejoint le fond.
  const sujet = plusGrandeZone(fond, largeur, hauteur);
  for (let i = 0; i < fond.length; i += 1) {
    if (!sujet[i]) pixels[i * 4 + 3] = 0;
    fond[i] = sujet[i] ? 0 : 1;
  }

  // Adoucissement d'un pixel sur le contour : sans lui, le détourage laisse
  // un liseré dur qui trahit le découpage sur les fonds clairs.
  const copie = Buffer.from(pixels);
  for (let y = 1; y < hauteur - 1; y += 1) {
    for (let x = 1; x < largeur - 1; x += 1) {
      const index = y * largeur + x;
      if (fond[index]) continue;
      let voisinsFond = 0;
      if (fond[index - 1]) voisinsFond += 1;
      if (fond[index + 1]) voisinsFond += 1;
      if (fond[index - largeur]) voisinsFond += 1;
      if (fond[index + largeur]) voisinsFond += 1;
      if (voisinsFond > 0) {
        copie[index * 4 + 3] = Math.round(pixels[index * 4 + 3] * (1 - voisinsFond * 0.18));
      }
    }
  }
  return { largeur, hauteur, pixels: copie };
}

// --- Recadrage ------------------------------------------------------------

function recadrer(image, marge = 2) {
  const { largeur, hauteur, pixels } = image;
  let minX = largeur;
  let minY = hauteur;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      if (pixels[(y * largeur + x) * 4 + 3] < 12) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return image;
  minX = Math.max(0, minX - marge);
  minY = Math.max(0, minY - marge);
  maxX = Math.min(largeur - 1, maxX + marge);
  maxY = Math.min(hauteur - 1, maxY + marge);
  const l = maxX - minX + 1;
  const h = maxY - minY + 1;
  const sortie = Buffer.alloc(l * h * 4);
  for (let y = 0; y < h; y += 1) {
    pixels.copy(sortie, y * l * 4, ((minY + y) * largeur + minX) * 4, ((minY + y) * largeur + maxX + 1) * 4);
  }
  return { largeur: l, hauteur: h, pixels: sortie };
}

// --- Réduction ------------------------------------------------------------
// Moyenne des pixels sources couverts, pondérée par l'alpha : sans cette
// pondération, les pixels transparents tirent la couleur du contour vers le
// noir et le personnage se retrouve cerné de sale.

function redimensionner(image, largeurCible, hauteurCible) {
  const { largeur, hauteur, pixels } = image;
  const sortie = Buffer.alloc(largeurCible * hauteurCible * 4);
  for (let y = 0; y < hauteurCible; y += 1) {
    const y0 = Math.floor((y * hauteur) / hauteurCible);
    const y1 = Math.max(y0 + 1, Math.ceil(((y + 1) * hauteur) / hauteurCible));
    for (let x = 0; x < largeurCible; x += 1) {
      const x0 = Math.floor((x * largeur) / largeurCible);
      const x1 = Math.max(x0 + 1, Math.ceil(((x + 1) * largeur) / largeurCible));
      let r = 0; let v = 0; let b = 0; let a = 0; let n = 0;
      for (let sy = y0; sy < Math.min(hauteur, y1); sy += 1) {
        for (let sx = x0; sx < Math.min(largeur, x1); sx += 1) {
          const i = (sy * largeur + sx) * 4;
          const alpha = pixels[i + 3] / 255;
          r += pixels[i] * alpha;
          v += pixels[i + 1] * alpha;
          b += pixels[i + 2] * alpha;
          a += pixels[i + 3];
          n += 1;
        }
      }
      const o = (y * largeurCible + x) * 4;
      if (n === 0) continue;
      const alphaMoyen = a / n;
      const facteur = alphaMoyen > 0 ? 255 / alphaMoyen : 0;
      sortie[o] = Math.min(255, Math.round((r / n) * facteur));
      sortie[o + 1] = Math.min(255, Math.round((v / n) * facteur));
      sortie[o + 2] = Math.min(255, Math.round((b / n) * facteur));
      sortie[o + 3] = Math.round(alphaMoyen);
    }
  }
  return { largeur: largeurCible, hauteur: hauteurCible, pixels: sortie };
}

// --- Programme ------------------------------------------------------------

const dossierSource = process.argv[2];
if (!dossierSource) {
  console.error("Usage : node tools/preparer-heros.mjs <dossier source>");
  process.exit(1);
}

const destination = path.join(process.cwd(), "Images", "Heros");
fs.mkdirSync(destination, { recursive: true });

for (const { fichier, sortie, tolerance } of SOURCES) {
  const chemin = path.join(dossierSource, fichier);
  if (!fs.existsSync(chemin)) {
    console.error(`ABSENT ${chemin}`);
    continue;
  }
  const brut = lirePng(chemin);
  const detoure = detourer(brut, tolerance ?? TOLERANCE);
  const recadre = recadrer(detoure);
  const largeurCible = Math.max(1, Math.round((recadre.largeur * HAUTEUR_CIBLE) / recadre.hauteur));
  const reduit = redimensionner(recadre, largeurCible, HAUTEUR_CIBLE);
  const cible = path.join(destination, `${sortie}.png`);
  ecrirePng(cible, reduit);
  const apres = fs.statSync(cible).size;
  // Part de la hauteur d'origine réellement conservée. Un personnage entier en
  // occupe plus de 85 % ; en dessous, le détourage lui a mangé les pieds et le
  // recadrage a zoomé sur ce qui restait — c'est exactement ce qui est arrivé
  // à Daemon et Dyklanne avec un seuil trop permissif.
  const partHauteur = (recadre.hauteur / brut.hauteur) * 100;
  const alerte = partHauteur < 85 ? "  ⚠ SUJET TRONQUÉ" : "";
  console.log(
    `${sortie.padEnd(11)} garde ${partHauteur.toFixed(0)}% de la hauteur` +
      `  ->  ${reduit.largeur}x${reduit.hauteur}, ${(apres / 1024).toFixed(0)} Ko${alerte}`
  );
}

// --- Vignettes de créatures ------------------------------------------------
// Les monstres ne sont PAS détourés : leurs illustrations sont des scènes
// peintes entières (le Kraken engloutit un navire, l'Orc surgit d'une forêt),
// pas des personnages sur fond neutre. Un détourage n'aurait aucun sens. La
// cinématique les montre donc dans une fenêtre d'illustration, comme sur une
// carte — ce qui est précisément le propos : ce sont les vraies créatures du
// jeu.
// Seule la réduction est nécessaire : à elles huit, les sources pèsent 7,9 Mo,
// dont 2,4 pour le seul Kraken.
const LARGEUR_VIGNETTE = 320;

// Seules les sources PNG passent ici : le décodeur du projet est du zlib pur
// et ne sait pas lire un JPEG. Ce n'est pas gênant — les deux poids lourds
// sont justement des PNG (Kraken 2,4 Mo, Tigre Zombie 2,9 Mo, soit 5,3 des
// 7,9 Mo du lot). Les JPEG restants pèsent 240 à 850 Ko et servent tels quels.
const CREATURES = [
  { fichier: "Kraken.PNG", sortie: "Kraken" },
  { fichier: "Tigre Zombie.png", sortie: "Tigre Zombie" }
];

const dossierCreatures = path.join(process.cwd(), "Images", "Histoire");
fs.mkdirSync(dossierCreatures, { recursive: true });

console.log("");
for (const { fichier, sortie } of CREATURES) {
  const chemin = path.join(process.cwd(), "Images", fichier);
  if (!fs.existsSync(chemin)) {
    console.error(`ABSENT ${chemin}`);
    continue;
  }
  if (!/.png$/i.test(fichier)) {
    console.log(`${sortie.padEnd(30)} JPEG, utilisé tel quel`);
    continue;
  }
  const brut = lirePng(chemin);
  const hauteurCible = Math.max(1, Math.round((brut.hauteur * LARGEUR_VIGNETTE) / brut.largeur));
  const reduit = redimensionner(brut, LARGEUR_VIGNETTE, hauteurCible);
  const cible = path.join(dossierCreatures, `${sortie}.png`);
  ecrirePng(cible, reduit);
  const avant = fs.statSync(chemin).size;
  const apres = fs.statSync(cible).size;
  console.log(
    `${sortie.padEnd(30)} ${brut.largeur}x${brut.hauteur} -> ${reduit.largeur}x${reduit.hauteur}` +
      `  ${(avant / 1024).toFixed(0)} Ko -> ${(apres / 1024).toFixed(0)} Ko`
  );
}

// --- Dieux d'Aetheria -----------------------------------------------------
// Les six formes terrestres ont été fournies comme PNG transparents en
// très haute définition. Elles sont déjà en pixel art : on ne les détoure pas
// et on ne les redessine surtout pas. On retire uniquement le vide transparent
// autour du personnage puis on prépare une version légère pour le canvas.
//
const DIEUX_TERRESTRES = [
  { fichier: "Ulgod Forme Terrestre 16-bits.png", sortie: "Ulgod" },
  { fichier: "Aldia Forme Terrestre 16-bits.png", sortie: "Aldia" },
  { fichier: "Rena Forme Terrestre 16-bits.png", sortie: "Rena" },
  { fichier: "UMI Forme Terrestre 16-bits.png", sortie: "Umi" },
  { fichier: "Bhaal Forme Terrestre 16-bits.png", sortie: "Bhaal" },
  { fichier: "Nilith.png", sortie: "Nilith" }
];

const destinationDieux = path.join(process.cwd(), "Images", "Dieux");
fs.mkdirSync(destinationDieux, { recursive: true });

console.log("");
for (const { fichier, sortie } of DIEUX_TERRESTRES) {
  const chemin = path.join(dossierSource, fichier);
  if (!fs.existsSync(chemin)) {
    console.error(`ABSENT ${chemin}`);
    continue;
  }
  const brut = lirePng(chemin);
  const recadre = recadrer(brut, 4);
  const hauteurCible = 320;
  const largeurCible = Math.max(1, Math.round((recadre.largeur * hauteurCible) / recadre.hauteur));
  const reduit = redimensionner(recadre, largeurCible, hauteurCible);
  const cible = path.join(destinationDieux, `${sortie}.png`);
  ecrirePng(cible, reduit);
  console.log(
    `${sortie.padEnd(11)} ${brut.largeur}x${brut.hauteur} -> ${reduit.largeur}x${reduit.hauteur}` +
      `  ${(fs.statSync(cible).size / 1024).toFixed(0)} Ko`
  );
}
