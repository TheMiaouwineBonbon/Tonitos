// Rendu hors navigateur d'une image de la cinématique.
//
// POURQUOI CET OUTIL EXISTE
// -------------------------
// Une passe de direction artistique se juge en REGARDANT l'image. Or les
// captures du volet navigateur reviennent périmées : `requestAnimationFrame`
// est gelé tant que la page n'est pas au premier plan, et la capture rend
// souvent une frame antérieure à ce qu'on vient de dessiner. On mesurait donc
// les couleurs au pixel sans jamais voir la composition.
//
// Ici, les scènes sont dessinées par un contexte 2D minimal qui rastérise dans
// un tampon RGBA, puis le tampon est écrit en PNG. Le rendu est déterministe :
// à `scène` et `temps` égaux, on obtient exactement le même fichier.
//
// Ce que le contexte implémente : `fillRect`, `fillStyle`, `globalAlpha`,
// `save`/`restore`, `translate`/`scale`, `drawImage` (surfaces hors écran) et
// `getImageData`. C'est tout ce que le décor utilise — les scènes qui
// composent des images importées (portraits des héros) rendront leur décor
// mais laisseront le portrait vide, ce qui est sans importance ici.
//
// Usage :
//   node tools/histoire-rendu.mjs <scene> <temps> [fichier.png]
//   node tools/histoire-rendu.mjs 2 6.5 sortie/scene3.png

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

const LARGEUR = 480;
const HAUTEUR = 270;

// --- Rastériseur ----------------------------------------------------------

function analyserCouleur(valeur) {
  if (typeof valeur !== "string") return [0, 0, 0, 255];
  if (valeur[0] === "#") {
    if (valeur.length === 7) {
      return [
        parseInt(valeur.slice(1, 3), 16),
        parseInt(valeur.slice(3, 5), 16),
        parseInt(valeur.slice(5, 7), 16),
        255
      ];
    }
    if (valeur.length === 4) {
      const d = (c) => parseInt(c + c, 16);
      return [d(valeur[1]), d(valeur[2]), d(valeur[3]), 255];
    }
  }
  const rgba = valeur.match(/rgba?\(([^)]+)\)/i);
  if (rgba) {
    const p = rgba[1].split(",").map((v) => parseFloat(v.trim()));
    return [p[0] | 0, p[1] | 0, p[2] | 0, Math.round((p[3] ?? 1) * 255)];
  }
  return [0, 0, 0, 255];
}

class Surface {
  constructor(largeur, hauteur) {
    this.width = largeur;
    this.height = hauteur;
    this.data = new Uint8ClampedArray(largeur * hauteur * 4);
  }

  getContext() {
    return new Contexte(this);
  }
}

class Contexte {
  constructor(surface) {
    this.surface = surface;
    this.canvas = surface;
    this.fillStyle = "#000000";
    this.strokeStyle = "#000000";
    this.globalAlpha = 1;
    this.globalCompositeOperation = "source-over";
    this.imageSmoothingEnabled = false;
    this.font = "";
    this.textAlign = "left";
    this.lineWidth = 1;
    this.pile = [];
    this.tx = 0;
    this.ty = 0;
    this.sx = 1;
    this.sy = 1;
  }

  save() {
    this.pile.push({
      fillStyle: this.fillStyle, globalAlpha: this.globalAlpha,
      tx: this.tx, ty: this.ty, sx: this.sx, sy: this.sy,
      composition: this.globalCompositeOperation
    });
  }

  restore() {
    const e = this.pile.pop();
    if (!e) return;
    this.fillStyle = e.fillStyle;
    this.globalAlpha = e.globalAlpha;
    this.tx = e.tx; this.ty = e.ty; this.sx = e.sx; this.sy = e.sy;
    this.globalCompositeOperation = e.composition;
  }

  translate(x, y) { this.tx += x * this.sx; this.ty += y * this.sy; }
  scale(x, y) { this.sx *= x; this.sy *= y; }
  setTransform(a, b, c, d, e, f) { this.sx = a; this.sy = d; this.tx = e; this.ty = f; }
  resetTransform() { this.sx = 1; this.sy = 1; this.tx = 0; this.ty = 0; }
  // Primitives de tracé non implémentées : le décor n'en utilise aucune, mais
  // les appeler ne doit pas interrompre le rendu.
  beginPath() {} closePath() {} moveTo() {} lineTo() {} arc() {}
  stroke() {} fill() {} clip() {} rect() {} quadraticCurveTo() {} bezierCurveTo() {}
  fillText() {} strokeText() {} createLinearGradient() {
    return { addColorStop() {} };
  }
  measureText() { return { width: 0 }; }
  clearRect(x, y, l, h) {
    const memo = this.fillStyle;
    const alpha = this.globalAlpha;
    this.fillStyle = "#000000";
    this.globalAlpha = 1;
    this.fillRect(x, y, l, h);
    this.fillStyle = memo;
    this.globalAlpha = alpha;
  }

  fillRect(x, y, l, h) {
    const [r, v, b, a] = analyserCouleur(this.fillStyle);
    const alpha = (a / 255) * Math.max(0, Math.min(1, this.globalAlpha));
    if (alpha <= 0) return;
    const x0 = Math.round(this.tx + x * this.sx);
    const y0 = Math.round(this.ty + y * this.sy);
    const x1 = Math.round(this.tx + (x + l) * this.sx);
    const y1 = Math.round(this.ty + (y + h) * this.sy);
    const gx = Math.max(0, Math.min(x0, x1));
    const gy = Math.max(0, Math.min(y0, y1));
    const dx = Math.min(this.surface.width, Math.max(x0, x1));
    const dy = Math.min(this.surface.height, Math.max(y0, y1));
    const px = this.surface.data;
    for (let py = gy; py < dy; py += 1) {
      let i = (py * this.surface.width + gx) * 4;
      for (let qx = gx; qx < dx; qx += 1, i += 4) {
        // Composition « source-over » : c'est le seul mode employé.
        px[i] = px[i] + (r - px[i]) * alpha;
        px[i + 1] = px[i + 1] + (v - px[i + 1]) * alpha;
        px[i + 2] = px[i + 2] + (b - px[i + 2]) * alpha;
        px[i + 3] = Math.max(px[i + 3], Math.round(alpha * 255));
      }
    }
  }

  drawImage(source, ...reste) {
    if (!source || !source.data || !source.width) return;
    let sx = 0; let sy = 0; let sw = source.width; let sh = source.height;
    let dx; let dy; let dw; let dh;
    if (reste.length >= 8) {
      [sx, sy, sw, sh, dx, dy, dw, dh] = reste;
    } else if (reste.length >= 4) {
      [dx, dy, dw, dh] = reste;
    } else {
      [dx, dy] = reste;
      dw = sw; dh = sh;
    }
    const alpha = Math.max(0, Math.min(1, this.globalAlpha));
    if (alpha <= 0) return;
    const px = this.surface.data;
    const ox = Math.round(this.tx + dx * this.sx);
    const oy = Math.round(this.ty + dy * this.sy);
    const el = Math.max(1, Math.round(dw * this.sx));
    const eh = Math.max(1, Math.round(dh * this.sy));
    for (let j = 0; j < eh; j += 1) {
      const py = oy + j;
      if (py < 0 || py >= this.surface.height) continue;
      const srcY = sy + Math.floor((j / eh) * sh);
      for (let i = 0; i < el; i += 1) {
        const qx = ox + i;
        if (qx < 0 || qx >= this.surface.width) continue;
        const srcX = sx + Math.floor((i / el) * sw);
        const s = (srcY * source.width + srcX) * 4;
        const a = (source.data[s + 3] / 255) * alpha;
        if (a <= 0) continue;
        const d = (py * this.surface.width + qx) * 4;
        px[d] = px[d] + (source.data[s] - px[d]) * a;
        px[d + 1] = px[d + 1] + (source.data[s + 1] - px[d + 1]) * a;
        px[d + 2] = px[d + 2] + (source.data[s + 2] - px[d + 2]) * a;
        px[d + 3] = Math.max(px[d + 3], Math.round(a * 255));
      }
    }
  }

  getImageData(x, y, l, h) {
    const out = new Uint8ClampedArray(l * h * 4);
    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < l; i += 1) {
        const s = ((y + j) * this.surface.width + (x + i)) * 4;
        const d = (j * l + i) * 4;
        out[d] = this.surface.data[s];
        out[d + 1] = this.surface.data[s + 1];
        out[d + 2] = this.surface.data[s + 2];
        out[d + 3] = this.surface.data[s + 3];
      }
    }
    return { data: out, width: l, height: h };
  }

  putImageData() {}
}

// Les modules de décor demandent des surfaces hors écran pour leurs caches.
// On leur en fournit de vraies : sans cela, les nuages et le ciel repasseraient
// par leur chemin de repli et le rendu ne testerait pas le vrai code.
function installerSurfaces() {
  globalThis.OffscreenCanvas = class {
    constructor(l, h) {
      const s = new Surface(l, h);
      this.width = l;
      this.height = h;
      this.data = s.data;
      this._surface = s;
    }

    getContext() { return this._surface.getContext(); }
  };
  globalThis.document = globalThis.document || {
    createElement: (nom) => {
      if (nom !== "canvas") return {};
      return new globalThis.OffscreenCanvas(1, 1);
    },
    hidden: false
  };
}

// --- Écriture PNG ---------------------------------------------------------

const TABLE_CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = TABLE_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function morceau(type, corps) {
  const taille = Buffer.alloc(4);
  taille.writeUInt32BE(corps.length);
  const etiquette = Buffer.from(type, "ascii");
  const controle = Buffer.alloc(4);
  controle.writeUInt32BE(crc32(Buffer.concat([etiquette, corps])));
  return Buffer.concat([taille, etiquette, corps, controle]);
}

export function ecrirePNG(chemin, largeur, hauteur, pixels) {
  const brut = Buffer.alloc(hauteur * (largeur * 4 + 1));
  for (let y = 0; y < hauteur; y += 1) {
    brut[y * (largeur * 4 + 1)] = 0;
    for (let x = 0; x < largeur * 4; x += 1) {
      brut[y * (largeur * 4 + 1) + 1 + x] = pixels[y * largeur * 4 + x];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau("IHDR", ihdr),
    morceau("IDAT", zlib.deflateSync(brut, { level: 9 })),
    morceau("IEND", Buffer.alloc(0))
  ]);
  fs.mkdirSync(path.dirname(chemin), { recursive: true });
  fs.writeFileSync(chemin, png);
  return png.length;
}

// --- Rendu d'une scène ----------------------------------------------------

export async function rendreScene(index, temps, options = {}) {
  installerSurfaces();
  const { PROLOGUE } = await import(
    pathToFileURL(path.resolve("histoire-scenes.mjs")).href
  );
  const { ParticleField } = await import(
    pathToFileURL(path.resolve("histoire-art.mjs")).href
  );
  const scene = PROLOGUE.scenes[index];
  if (!scene) throw new Error(`scène ${index} inexistante`);

  const surface = new Surface(options.largeur || LARGEUR, options.hauteur || HAUTEUR);
  const ctx = surface.getContext();
  const particules = new ParticleField(160);
  const s = {
    t: temps,
    k: Math.max(0, Math.min(1, temps / scene.duree)),
    dt: 1 / 60,
    W: surface.width,
    H: surface.height,
    par: particules,
    sfx: () => {},
    shake: () => {}
  };
  // Deux passes : la première amorce les champs de particules et les caches,
  // la seconde produit l'image observée. Sans elle, la première image d'une
  // scène est toujours plus pauvre que ce que le joueur verra.
  scene.dessiner(ctx, s);
  particules.majuscule?.(1 / 60);
  scene.dessiner(ctx, s);
  particules.dessiner?.(ctx);
  return { surface, scene };
}

const estPrincipal = process.argv[1]
  && pathToFileURL(process.argv[1]).href === import.meta.url;

if (estPrincipal) {
  const index = Number(process.argv[2] ?? 2);
  const temps = Number(process.argv[3] ?? 6);
  const sortie = process.argv[4] || `rendu/scene-${index + 1}-${temps}s.png`;
  const { surface, scene } = await rendreScene(index, temps);
  const octets = ecrirePNG(sortie, surface.width, surface.height, surface.data);
  console.log(`${scene.id} à ${temps}s → ${sortie} (${octets} octets)`);
}
