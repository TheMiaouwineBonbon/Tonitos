// Fonte bitmap 5 × 7 de la cinématique.
//
// Les sous-titres de Rena sont du vrai texte HTML : c'est plus lisible, ça
// reste sélectionnable par un lecteur d'écran et ça s'adapte à la taille de
// l'écran. Mais les cartons — AETHERIA, SPELLAHO, les noms de créatures —
// doivent être DANS l'image, sinon ils flottent au-dessus du pixel art avec
// leur crénelage lissé et cassent immédiatement l'illusion 16 bits.
//
// D'où cette fonte : cinq colonnes, sept lignes, une majuscule par entrée.
// Chaque glyphe est encodé ligne par ligne, `#` pour un pixel allumé.

import { PALETTE } from "./histoire-art.mjs?v=20260823-consolidation-1";

const GLYPHES = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#..##", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["####.", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  0: [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  3: ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  4: ["#..#.", "#..#.", "#..#.", "#####", "...#.", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ",": [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  ":": [".....", "..#..", ".....", ".....", ".....", "..#..", "....."],
  "…": [".....", ".....", ".....", ".....", ".....", ".....", "#.#.#"],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."]
};

// Les accents ne sont pas encodés : ils déborderaient de la boîte 5 × 7 et
// donneraient un rendu bancal. Sur un carton en capitales, les remplacer est
// l'usage typographique courant — et c'est aussi ce que faisaient les jeux
// de l'époque.
const REMPLACEMENTS = {
  À: "A", Â: "A", Ä: "A", É: "E", È: "E", Ê: "E", Ë: "E",
  Î: "I", Ï: "I", Ô: "O", Ö: "O", Ù: "U", Û: "U", Ü: "U", Ç: "C", Œ: "OE"
};

function normaliser(texte) {
  return String(texte)
    .toUpperCase()
    .split("")
    .map((c) => REMPLACEMENTS[c] ?? c)
    .join("");
}

export const LARGEUR_GLYPHE = 5;
export const HAUTEUR_GLYPHE = 7;

export function mesurerTexte(texte, { echelle = 1, espacement = 1 } = {}) {
  const lettres = normaliser(texte).length;
  if (lettres === 0) return 0;
  return (lettres * (LARGEUR_GLYPHE + espacement) - espacement) * echelle;
}

// Dessine un texte en pixels pleins. `ombre` pose une copie décalée d'un
// pixel : sans elle, un carton clair posé sur un ciel clair disparaît.
export function drawText(ctx, texte, x, y, options = {}) {
  const {
    echelle = 1, couleur = "7", espacement = 1,
    ombre = "0", alpha = 1, centre = false
  } = options;
  if (alpha <= 0) return;
  const propre = normaliser(texte);
  const largeur = mesurerTexte(texte, { echelle, espacement });
  let curseur = centre ? Math.round(x - largeur / 2) : x;
  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * alpha;
  for (const lettre of propre) {
    const glyphe = GLYPHES[lettre] || GLYPHES[" "];
    for (let ligne = 0; ligne < glyphe.length; ligne += 1) {
      for (let colonne = 0; colonne < glyphe[ligne].length; colonne += 1) {
        if (glyphe[ligne][colonne] !== "#") continue;
        const px = curseur + colonne * echelle;
        const py = y + ligne * echelle;
        if (ombre) {
          ctx.fillStyle = PALETTE[ombre] || ombre;
          ctx.fillRect(px + echelle, py + echelle, echelle, echelle);
        }
        ctx.fillStyle = PALETTE[couleur] || couleur;
        ctx.fillRect(px, py, echelle, echelle);
      }
    }
    curseur += (LARGEUR_GLYPHE + espacement) * echelle;
  }
  ctx.globalAlpha = memeAlpha;
}
