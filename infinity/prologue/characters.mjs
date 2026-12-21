import {models} from "./rig.mjs";
import {figure} from "./figure.mjs";
const { sin, cos, round: R, floor: F, abs, min, max, PI } = Math;

export const GOLD = "#ffd476";
export const INK = "#120f24";

export const CAST = Object.freeze([
  { id: 0, name: "ALDIA",      sub: "DEESSE DE LUMIERE",   magic: "#ffe066", glow: "#ffdd66", scale: 1.0,  fx: "aldia",      focus: { x: 0.80, y: 0.28 } },
  { id: 1, name: "NILITH",     sub: "DEESSE DES OMBRES",   magic: "#e64a6a", glow: "#d85888", scale: 1.0,  fx: "nilith",     focus: { x: 0.23, y: 0.25 } },
  { id: 2, name: "RENA",       sub: "DEESSE DE LA NATURE", magic: "#62f2a6", glow: "#9b66ff", scale: 1.0,  fx: "rena",       focus: { x: 0.17, y: 0.15 } },
  { id: 3, name: "BHAAL",      sub: "DIEU DE LA MORT",     magic: "#b87cff", glow: "#8c4ee6", scale: 1.04, fx: "bhaal",      focus: { x: 0.50, y: 0.36 } },
  { id: 4, name: "ULGOD",      sub: "DIEU DE L'ENFER",     magic: "#ff6629", glow: "#ff7a2e", scale: 1.03, fx: "ulgod",      focus: { x: 0.84, y: 0.27 } },
  { id: 5, name: "UMI",        sub: "DIEU DES OCEANS",     magic: "#4de2ff", glow: "#38c8ff", scale: 1.04, fx: "umi",        focus: { x: 0.22, y: 0.44 } },
  { id: 6, name: "MARINEHOTE", sub: "D'ELTUREL",           magic: "#72ef98", glow: "#ffb44c", scale: 0.98, fx: "marinehote", focus: { x: 0.50, y: 0.14 } },
  { id: 7, name: "CONNOR",     sub: "ROI SORCIER",         magic: "#ff3b54", glow: "#ff4d5a", scale: 1.04, fx: "connor",     focus: { x: 0.50, y: 0.14 } },
  { id: 8, name: "DAEMON",     sub: "AVENTURIER MYTHIQUE", magic: "#3fa8ff", glow: "#ffaa38", scale: 1.0,  fx: "daemon",     focus: { x: 0.26, y: 0.35 } },
  { id: 9, name: "DYKLANNE",   sub: "DE MIRTHODIL",        magic: "#ffc754", glow: "#ffaa3b", scale: 0.84, fx: "dyklanne",   focus: { x: 0.67, y: 0.25 } }
]);

const spriteCache = new Map();

function bakePixelSprite(key, w, h, drawFn, outlineCol = INK, tintColor = null) {
  const fullKey = `${key}:${w}x${h}:${tintColor || "raw"}`;
  const hit = spriteCache.get(fullKey);
  if (hit) return hit;
  if (typeof document === "undefined") return null;

  const cvs = document.createElement("canvas");
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const solid = new Uint8Array(w * h);

  let tr = 255, tg = 255, tb = 255;
  if (tintColor && tintColor.startsWith("#") && tintColor.length >= 7) {
    tr = parseInt(tintColor.slice(1, 3), 16);
    tg = parseInt(tintColor.slice(3, 5), 16);
    tb = parseInt(tintColor.slice(5, 7), 16);
  }

  for (let p = 0; p < w * h; p++) {
    const o = p * 4;
    if (d[o + 3] >= 100) {
      solid[p] = 1;
      d[o + 3] = 255;
      if (tintColor) {
        d[o] = tr; d[o + 1] = tg; d[o + 2] = tb;
      }
    } else {
      d[o + 3] = 0;
    }
  }

  if (outlineCol && !tintColor) {
    const or = parseInt(outlineCol.slice(1, 3), 16);
    const og = parseInt(outlineCol.slice(3, 5), 16);
    const ob = parseInt(outlineCol.slice(5, 7), 16);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (solid[idx]) continue;
        if (solid[idx - 1] || solid[idx + 1] || solid[idx - w] || solid[idx + w]) {
          const o = idx * 4;
          d[o] = or; d[o + 1] = og; d[o + 2] = ob; d[o + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (spriteCache.size > 260) spriteCache.delete(spriteCache.keys().next().value);
  const res = { canvas: cvs, w, h };
  spriteCache.set(fullKey, res);
  return res;
}

// ============================================================================
// LES 10 DIEUX & HÉROS — HAUTE DÉFINITION PIXEL ART 1:1 (104 × 148)
// ============================================================================
export function getCharacterSprite(id, pose = 0, tintColor = null) {
  return bakePixelSprite("cast:"+id+":"+pose,220,296,c=>figure(c,id,pose),INK,tintColor);
}

export function drawRenaPortraitCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.imageSmoothingEnabled = false;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#1c1236");
  bg.addColorStop(0.55, "#193b38");
  bg.addColorStop(1, "#0e081a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const rad = ctx.createRadialGradient(w * 0.5, h * 0.4, 2, w * 0.5, h * 0.4, w * 0.52);
  rad.addColorStop(0, "rgba(155, 102, 255, 0.48)");
  rad.addColorStop(1, "rgba(155, 102, 255, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  if(models[2]){ctx.drawImage(models[2].canvas,58,0,86,104,0,0,w,h);return}
  const sp = getCharacterSprite(2, 0);
  if (sp) {
    ctx.drawImage(sp.canvas, 68, 0, 84, 102, 0, 0, w, h);
  }
}

// ============================================================================
// 6 BEAUX PNJs ANIMÉS EN PUR CODE HAUTE DÉFINITION (48 × 72 NATIF, 4 FRAMES)
// ============================================================================

export function getPnjSprite(kind,pose=0){
 const id=10+["voyageuse","elfe","garde","etudiant","tavernier","noble","revenant"].indexOf(kind);
 return getCharacterSprite(id,pose===1?13:pose===3?14:pose===4?4:0);
}
