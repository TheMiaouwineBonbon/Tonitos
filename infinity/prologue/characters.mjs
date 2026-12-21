// ============================================================================
// Spellaho : INFINITY — 10 Dieux & Héros (104×148) + 6 PNJs (48×72) en Pur Code
// ----------------------------------------------------------------------------
// Rendu 100 % code à la résolution native 1:1 du canvas 480×270 :
//   • Aucun pixel grossi ×2 : visages détaillés, yeux expressifs, plis d'étoffe,
//     armures gravées, mèches de cheveux ondulées, contour pixel art 1 px net.
//   • Zéro fichier image externe — 0 ms de chargement.
// ============================================================================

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

function makePixelTools(ctx) {
  const px = (x, y, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(R(x), R(y), 1, 1);
  };
  const rect = (x, y, w, h, col) => {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(R(x), R(y), R(w), R(h));
  };
  const oval = (cx, cy, rx, ry, col) => {
    if (rx <= 0 || ry <= 0) return;
    ctx.fillStyle = col;
    const h = R(ry);
    for (let dy = -h; dy <= h; dy++) {
      const k = 1 - (dy * dy) / (h * h + 0.01);
      if (k < 0) continue;
      const b = R(rx * Math.sqrt(k));
      ctx.fillRect(R(cx - b), R(cy + dy), b * 2 + 1, 1);
    }
  };
  const seg = (x0, y0, x1, y1, col, w = 1) => {
    ctx.fillStyle = col;
    const steps = Math.ceil(max(abs(x1 - x0), abs(y1 - y0))) || 1;
    const off = F(w / 2);
    for (let i = 0; i <= steps; i++) {
      ctx.fillRect(R(x0 + ((x1 - x0) * i) / steps) - off, R(y0 + ((y1 - y0) * i) / steps) - off, R(w), R(w));
    }
  };
  const limb = (x0, y0, x1, y1, r, colDark, colMid, colHi) => {
    seg(x0, y0, x1, y1, colDark, r * 2 + 1);
    if (r >= 2) seg(x0, y0, x1, y1, colMid, r * 2 - 1);
    seg(x0 - 0.7, y0 - 0.7, x1 - 0.7, y1 - 0.7, colHi, max(1, R(r * 0.7)));
  };
  const poly = (col, ...pts) => {
    const ys = pts.filter((_, i) => i % 2);
    const yMin = R(min(...ys));
    const yMax = R(max(...ys));
    ctx.fillStyle = col;
    for (let y = yMin; y <= yMax; y++) {
      const hits = [];
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        if ((pts[i + 1] > y) !== (pts[j + 1] > y)) {
          hits.push(pts[i] + ((y - pts[i + 1]) * (pts[j] - pts[i])) / (pts[j + 1] - pts[i + 1]));
        }
      }
      hits.sort((u, v) => u - v);
      for (let j = 0; j < hits.length; j += 2) {
        ctx.fillRect(R(hits[j]), y, max(1, R(hits[j + 1] - hits[j]) + 1), 1);
      }
    }
  };
  // Drapé plissé vertical 3-tons (rend les robes & capes ultra-naturelles !)
  const drape = (xTopL, xTopR, yTop, xBotL, xBotR, yBot, colDark, colMid, colHi, folds = 4) => {
    const h = max(1, R(yBot - yTop));
    for (let dy = 0; dy <= h; dy++) {
      const k = dy / h;
      const xl = xTopL + (xBotL - xTopL) * k;
      const xr = xTopR + (xBotR - xTopR) * k;
      const w = xr - xl;
      rect(xl, yTop + dy, w + 1, 1, colMid);
      rect(xl, yTop + dy, max(1, w * 0.16), 1, colDark);
      rect(xr - max(1, w * 0.14), yTop + dy, max(1, w * 0.14), 1, colDark);
      for (let f = 1; f < folds; f++) {
        const fx = xl + (w * f) / folds + sin(k * 4 + f) * 1.2;
        rect(fx, yTop + dy, 1.5, 1, colDark);
        rect(fx + 1.5, yTop + dy, 1.5, 1, colHi);
      }
    }
  };
  return { px, rect, oval, seg, limb, poly, drape };
}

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
  drawFn(makePixelTools(ctx), ctx, w, h);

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
function paintGodOrHero(id, pose, g) {
  const { px, rect, oval, seg, limb, poly, drape } = g;
  const cx = 52;
  const footY = 144;
  const bob = pose === 1 ? -1 : 0;
  const atk = pose===3 ? 1 : pose>=5 ? (pose-4)/8 : 0;
  const stride = pose === 1 ? 5 : pose === 2 ? -5 : 0;
  const sway = pose === 1 ? 0.6 : pose === 2 ? -0.6 : 0;

  // Visage RPG 16-bit détaillé (yeux à iris + reflet blanc + nez + lèvres)
  const drawFaceHD = (fx, fy, skinDark, skinMid, skinHi, eyeCol, lipCol = "#c47468", stern = false) => {
    oval(fx, fy, 7.5, 9.5, skinDark);
    oval(fx, fy - 0.5, 6.5, 8.5, skinMid);
    oval(fx - 1, fy - 1.5, 4.5, 6, skinHi);
    // Menton sculpté
    oval(fx, fy + 6.5, 3.5, 2.5, skinMid);
    // Yeux expressifs 3×2 + reflet
    for (const s of [-1, 1]) {
      const ex = fx + s * 3;
      rect(ex - 1, fy - 1, 3, 2, "#ffffff");
      rect(ex - (s < 0 ? 0 : 1), fy - 1, 2, 2, eyeCol);
      px(ex - (s < 0 ? 0 : 1), fy - 1, "#ffffff");
      // Cils / sourcils
      rect(ex - 2, fy - 2, 4, 1, "#2a1b28");
      px(ex,fy,"#251933");
      if (pose===4){rect(ex-2,fy-2,5,4,skinMid);rect(ex-2,fy,4,1,"#492339");}
      seg(ex - 2, fy - 4 + (stern && s < 0 ? 1 : 0), ex + 1, fy - 4 + (stern && s > 0 ? 1 : 0), skinDark, 1);
    }
    // Ombre nez & bouche
    px(fx, fy + 2, skinDark);
    rect(fx - 1, fy + 5, 3, 1, lipCol);
    px(fx, fy + 4, skinHi);
  };

  // Chevelure ondulée multicouche
  const wavyHair = (hx, hy, len, baseW, colDark, colMid, colHi, colSpec, curls = 0.22) => {
    for (let y = 0; y < len; y++) {
      const k = y / len;
      const spread = baseW + sin(y * curls) * 7 + k * 14;
      const wv = sin(y * 0.24 + sway) * 2.4;
      rect(hx - spread + wv, hy + y, spread * 2, 1, colDark);
      rect(hx - spread + 2.5 + wv, hy + y, spread * 2 - 5, 1, colMid);
      for (let m = -2; m <= 2; m++) {
        const mx = hx + m * (spread * 0.36) + sin(y * 0.3 + m * 1.4) * 2;
        if (y % 4 !== 0) rect(mx, hy + y, 3, 1, colHi);
        if (y % 7 === 0) rect(mx, hy + y, 1.5, 1, colSpec);
      }
    }
  };

  switch (id) {
    // ------------------------------------------------------------------------
    // 0 · ALDIA — Halo solaire, couronne à pointes, cheveux d'or, robe fendue, orbe étoilé
    // ------------------------------------------------------------------------
    case 0: {
      const hy = 29 + bob;
      // Halo solaire sacré double anneau + 8 rayons
      for (let i = 0; i < 64; i++) {
        const ang = (i * PI * 2) / 64;
        px(cx + cos(ang) * 18, hy - 2 + sin(ang) * 18, i % 4 === 0 ? "#fffce0" : "#ffd054");
        if (i % 2 === 0) px(cx + cos(ang) * 15, hy - 2 + sin(ang) * 15, "#ffe488");
      }
      for (let i = 0; i < 8; i++) {
        const ang = (i * PI) / 4;
        seg(cx + cos(ang) * 18, hy - 2 + sin(ang) * 18, cx + cos(ang) * 24, hy - 2 + sin(ang) * 24, "#ffe88c", 2);
      }
      wavyHair(cx, hy - 2, 74, 13, "#a85610", "#e69222", "#ffd85c", "#fff8c4", 0.14);

      // Rubans flottants de soie blanche et or
      drape(cx - 18, cx - 10, 74 + bob, cx - 42, cx - 26, 132, "#bdb6cf", "#f2eef8", "#ffffff", 2);
      drape(cx + 10, cx + 18, 74 + bob, cx + 26, cx + 42, 132, "#bdb6cf", "#f2eef8", "#ffffff", 2);
      seg(cx - 42, 132, cx - 26, 132, "#f0b432", 2);
      seg(cx + 26, 132, cx + 42, 132, "#f0b432", 2);

      // Jupe longue drapée blanche & or avec haute fente + jambe dorée
      drape(cx - 11, cx + 11, 68 + bob, cx - 29, cx + 29, footY - 1, "#bcb5cf", "#f7f4fc", "#ffffff", 6);
      // Jambe droite dans la fente + sandales dorées lacées
      limb(cx + 2, 86 + bob, cx + 2 + stride * 0.4, footY - 6, 4.2, "#b56948", "#ebb086", "#ffdcc0");
      for (let sy = footY - 22; sy < footY - 4; sy += 5) rect(cx - 2, sy, 8, 1.5, "#f0b430");
      rect(cx - 3, footY - 5, 10, 5, "#d48f22"); rect(cx - 2, footY - 4, 7, 2, "#ffe275");
      rect(cx - 11, footY - 5, 8, 5, "#d48f22");
      // Bordures or le long de la fente et de l'ourlet
      seg(cx - 9, 72 + bob, cx - 25, footY - 3, "#e8a828", 2);
      seg(cx + 9, 72 + bob, cx + 25, footY - 3, "#e8a828", 2);
      rect(cx - 27, footY - 3, 54, 2, "#f2bc3c");

      // Corsage blanc & ceinture-corset en or sculpté
      drape(cx - 9, cx + 9, 46 + bob, cx - 8, cx + 8, 70 + bob, "#cfc8e0", "#ffffff", "#fffdf6", 3);
      rect(cx - 8, 63 + bob, 16, 8, "#c98218");
      rect(cx - 7, 64 + bob, 14, 6, "#ffd95e");
      oval(cx, 67 + bob, 3, 3, "#fffce0");
      // Collier doré
      seg(cx - 5, 46 + bob, cx, 50 + bob, "#f0b42c", 2);
      seg(cx + 5, 46 + bob, cx, 50 + bob, "#f0b42c", 2);

      // Bras gauche gracieux + bras droit tendu portant l'ORBE SOLAIRE !
      limb(cx - 11, 50 + bob, cx - 22, 78 + bob, 2.5, "#b56948", "#ebb086", "#ffdcc0");
      const orbX = cx + 28 + atk * 6, orbY = 41 + bob - atk * 4;
      limb(cx + 11, 50 + bob, orbX - 4, orbY + 10, 2.5, "#b56948", "#ebb086", "#ffdcc0");
      oval(orbX, orbY, 7, 7, "#ffbe38");
      oval(orbX, orbY, 4.5, 4.5, "#fff7b8");
      seg(orbX - 12, orbY, orbX + 12, orbY, "#fffbe0", 1);
      seg(orbX, orbY - 12, orbX, orbY + 12, "#fffbe0", 1);

      // Cou, visage HD, frange dorée & couronne solaire à pointes
      rect(cx - 2.5, 38 + bob, 5, 9, "#e6a67c");
      drawFaceHD(cx, hy, "#b87150", "#f0b68c", "#ffdfc2", "#3b6eb0", "#c97468");
      poly("#e69222", cx - 9, hy - 8, cx + 9, hy - 8, cx + 11, hy + 4, cx + 7, hy - 2, cx - 7, hy - 2, cx - 11, hy + 4);
      poly("#d48618", cx - 9, hy - 7, cx - 11, hy - 15, cx - 4, hy - 11, cx, hy - 19, cx + 4, hy - 11, cx + 11, hy - 15, cx + 9, hy - 7);
      poly("#ffe478", cx - 7, hy - 7, cx - 9, hy - 13, cx - 3, hy - 10, cx, hy - 16, cx + 3, hy - 10, cx + 9, hy - 13, cx + 7, hy - 7);
      break;
    }

    // ------------------------------------------------------------------------
    // 1 · NILITH — Cheveux blanc-argent, yeux ROUGES, corset or & rubis, éventail ouvert
    // ------------------------------------------------------------------------
    case 1: {
      const hy = 29 + bob;
      wavyHair(cx, hy - 2, 82, 14, "#746e91", "#c4bfd8", "#eae8f7", "#ffffff", 0.16);

      // Robe fendue blanche/or avec broderies laurier & rubis
      drape(cx - 11, cx + 11, 68 + bob, cx - 27, cx + 27, footY - 1, "#bfb7cf", "#faf5f2", "#ffffff", 5);
      limb(cx + 3, 88 + bob, cx + 2 + stride * 0.4, footY - 6, 4.2, "#b87864", "#f2bfa8", "#ffe4d4");
      // Jarretière or & rubis + sandales dorées
      rect(cx - 1, 96 + bob, 8, 3, "#e0a228"); oval(cx + 3, 97 + bob, 2, 2, "#e81e3a");
      for (let sy = footY - 22; sy < footY - 5; sy += 5) rect(cx - 2, sy, 8, 1.5, "#e6a628");
      rect(cx - 3, footY - 5, 10, 5, "#d69422");
      rect(cx - 11, footY - 5, 8, 5, "#d69422");
      seg(cx - 9, 72 + bob, cx - 23, footY - 3, "#e5a62c", 2);
      seg(cx + 9, 72 + bob, cx + 23, footY - 3, "#e5a62c", 2);

      // Corset doré serti de rubis + décolleté blanc
      drape(cx - 9, cx + 9, 46 + bob, cx - 8, cx + 8, 60 + bob, "#dcd4e4", "#ffffff", "#fffdf8", 3);
      rect(cx - 8, 59 + bob, 16, 12, "#bd7814");
      rect(cx - 7, 60 + bob, 14, 10, "#ffd45e");
      oval(cx, 64 + bob, 3, 4, "#d91636"); px(cx - 1, 63 + bob, "#ff99aa");
      // Bras droit levé portant l'ÉVENTAIL OUVERT or & blanc !
      const fanX = cx - 22 - atk * 5, fanY = 42 + bob;
      limb(cx - 10, 50 + bob, fanX + 5, fanY + 10, 2.5, "#b87864", "#f2bfa8", "#ffe4d4");
      limb(cx + 10, 50 + bob, cx + 23, 73 + bob, 2.5, "#b87864", "#f2bfa8", "#ffe4d4");
      for (let i = 0; i < 13; i++) {
        const ang = -2.65 + i * 0.14;
        seg(fanX + 5, fanY + 8, fanX + 5 + cos(ang) * 22, fanY + 8 + sin(ang) * 22, i % 2 ? "#fff8e8" : "#e8a82e", 2);
      }
      seg(fanX - 14, fanY - 4, fanX + 7, fanY - 13, "#ffd866", 2);

      // Tête, YEUX ROUGES lumineux & lauriers d'or
      rect(cx - 2.5, 38 + bob, 5, 9, "#e8b6a2");
      drawFaceHD(cx, hy, "#b87864", "#f5c8b4", "#ffe8dc", "#ff1a3c", "#d6455a");
      rect(cx - 4, hy - 1, 3, 2, "#ff1a3c"); px(cx - 3, hy - 1, "#ff99aa");
      rect(cx + 2, hy - 1, 3, 2, "#ff1a3c"); px(cx + 3, hy - 1, "#ff99aa");
      poly("#e6e2f2", cx - 9, hy - 8, cx + 9, hy - 8, cx + 11, hy + 4, cx + 7, hy - 2, cx - 7, hy - 2, cx - 11, hy + 4);
      seg(cx - 9, hy - 4, cx - 13, hy - 15, "#e6a628", 3);
      seg(cx + 9, hy - 4, cx + 13, hy - 15, "#e6a628", 3);
      px(cx - 13, hy - 16, "#ffe880"); px(cx + 13, hy - 16, "#ffe880");
      break;
    }

    // ------------------------------------------------------------------------
    // 2 · RENA — Cheveux vert émeraude, yeux violets, robe vert/blanc/or, SCEPTRE À CRISTAL VIOLET
    // ------------------------------------------------------------------------
    case 2: {
      const hy = 29 + bob;
      wavyHair(cx, hy - 2, 78, 13, "#0c4226", "#1d8246", "#46cf70", "#9bf5a4", 0.15);

      // Robe doublée vert émeraude + blanc & or
      drape(cx - 13, cx + 13, 68 + bob, cx - 31, cx + 31, footY - 1, "#124d2c", "#24874b", "#52cc78", 4);
      drape(cx - 10, cx + 10, 68 + bob, cx - 23, cx + 23, footY - 2, "#c8c2d6", "#faf6ee", "#ffffff", 5);
      limb(cx + 2, 88 + bob, cx + 2 + stride * 0.4, footY - 6, 4.2, "#b57256", "#f0b898", "#ffe0c8");
      // Jambières dorées en feuilles de laurier
      seg(cx + 2, footY - 26, cx + 2, footY - 4, "#e8a828", 3);
      rect(cx - 3, footY - 5, 10, 5, "#d69422");
      rect(cx - 11, footY - 5, 8, 5, "#d69422");
      seg(cx - 9, 72 + bob, cx - 21, footY - 3, "#f0b838", 2);
      seg(cx + 9, 72 + bob, cx + 21, footY - 3, "#f0b838", 2);

      // Corsage blanc/or + gemmes améthyste & émeraude
      drape(cx - 9, cx + 9, 46 + bob, cx - 8, cx + 8, 68 + bob, "#dcd6e6", "#ffffff", "#fffdf6", 3);
      rect(cx - 8, 60 + bob, 16, 9, "#d69422");
      rect(cx - 7, 61 + bob, 14, 7, "#ffe06e");
      oval(cx, 64 + bob, 2.5, 3, "#a64dff");
      oval(cx - 5, 76 + bob, 2, 3, "#2ad66e");
      oval(cx + 5, 80 + bob, 2, 3, "#a64dff");

      // Bras & GRAND SCEPTRE D'OR à anneau laurier et cristal violet !
      const stX = cx - 24 - atk * 3;
      limb(cx - 10, 50 + bob, stX + 2, 65 + bob, 2.5, "#b57256", "#f0b898", "#ffe0c8");
      limb(cx + 10, 50 + bob, cx + 22, 76 + bob, 2.5, "#b57256", "#f0b898", "#ffe0c8");
      seg(stX, 30 + bob, stX + 3, footY - 4, "#9e6216", 3);
      seg(stX, 30 + bob, stX + 3, footY - 4, "#ffd966", 1);
      // Anneau solaire doré + cristal violet brillant
      oval(stX, 23 + bob, 9, 9, "#e6a828");
      oval(stX, 23 + bob, 6, 6, "#3a1466");
      oval(stX, 23 + bob, 4.5, 4.5, "#b85cff");
      oval(stX - 1, 21 + bob, 2, 2, "#ffffff");
      // Feuilles dorées autour du sommet du sceptre
      seg(stX + 6, 17 + bob, stX + 11, 13 + bob, "#ffd966", 2);
      seg(stX - 6, 17 + bob, stX - 10, 13 + bob, "#ffd966", 2);

      // Cou, visage HD aux YEUX VIOLETS, couronne laurier or + gemme frontale
      rect(cx - 2.5, 38 + bob, 5, 9, "#e6b092");
      drawFaceHD(cx, hy, "#b57256", "#f2bfa0", "#ffe4ce", "#9e38ff", "#d47272");
      poly("#1d8246", cx - 9, hy - 8, cx + 9, hy - 8, cx + 11, hy + 4, cx + 7, hy - 2, cx - 7, hy - 2, cx - 11, hy + 4);
      seg(cx - 9, hy - 4, cx - 13, hy - 15, "#e8a828", 3);
      seg(cx + 9, hy - 4, cx + 13, hy - 15, "#e8a828", 3);
      oval(cx, hy - 8, 2, 2.5, "#b85cff");
      break;
    }

    // ------------------------------------------------------------------------
    // 3 · BHAAL — Grand, pâle, crinière noire, robe noire déchirée brodée de lauriers d'or
    // ------------------------------------------------------------------------
    case 3: {
      const hy = 24 + bob;
      wavyHair(cx, hy - 3, 86, 15, "#08060e", "#171322", "#2e273d", "#483f5c", 0.22);

      // Robe noire longue déchiquetée + doublure ivoire + panneau brodé or
      drape(cx - 15, cx + 15, 46 + bob, cx - 34, cx + 34, footY - 1, "#0b0912", "#1c1726", "#332c42", 6);
      // Drapé ivoire déchiré
      drape(cx - 4, cx + 10, 76 + bob, cx - 2, cx + 18, footY - 6, "#968c84", "#d6ccc2", "#f2eae0", 2);
      // Panneau central noir brodé de branches de laurier dorées
      poly("#120e1c", cx - 8, 70 + bob, cx + 8, 70 + bob, cx + 11, footY - 8, cx - 9, footY - 8);
      for (let y = 76; y < 128; y += 7) {
        seg(cx, y + bob, cx - 4, y - 3 + bob, "#c89636", 1);
        seg(cx, y + bob, cx + 4, y - 3 + bob, "#e8b850", 1);
      }
      rect(cx - 14, footY - 6, 9, 6, "#241d2e");
      rect(cx + 5, footY - 6, 9, 6, "#241d2e");

      // Torse pâle en V + médaillon + ceinture soleil
      poly("#d4c8c4", cx - 6, 44 + bob, cx + 6, 44 + bob, cx, 59 + bob);
      oval(cx, 50 + bob, 2.5, 2.5, "#e6b850");
      rect(cx - 12, 66 + bob, 24, 6, "#181222");
      oval(cx, 69 + bob, 4.5, 4, "#d49c36"); px(cx, 69 + bob, "#fff2b2");

      // Épaules brodées d'or + bras pâles aux brassards dorés
      oval(cx - 13, 48 + bob, 7, 5, "#1a1524"); seg(cx - 17, 47 + bob, cx - 9, 49 + bob, "#d49c36", 2);
      oval(cx + 13, 48 + bob, 7, 5, "#1a1524"); oval(cx + 13, 47 + bob, 4, 4, "#c8922c");
      limb(cx - 15, 52 + bob, cx - 20, 86 + bob, 3, "#9c8d8e", "#d6c8c6", "#f0e6e4");
      limb(cx + 15, 52 + bob, cx + 20 + atk * 7, 86 + bob - atk * 18, 3, "#9c8d8e", "#d6c8c6", "#f0e6e4");
      rect(cx - 22, 70 + bob, 6, 10, "#b07d28");
      rect(cx + 16, 70 + bob, 6, 10, "#b07d28");

      // Visage pâle austère + couronne funéraire dorée
      rect(cx - 2.5, 34 + bob, 5, 10, "#cfc2c0");
      drawFaceHD(cx, hy, "#948486", "#d8ccc8", "#f2e8e4", "#3b2c44", "#8a686c", true);
      poly("#14101e", cx - 9, hy - 9, cx + 9, hy - 9, cx + 9, hy - 2, cx - 9, hy - 2);
      rect(cx - 9, hy - 7, 18, 2, "#c89632");
      break;
    }

    // ------------------------------------------------------------------------
    // 4 · ULGOD — Torse nu musclé, toge blanche/or, yeux de feu, flamme en main, jambières lion
    // ------------------------------------------------------------------------
    case 4: {
      const hy = 27 + bob;
      // Grand manteau blanc & or flottant au vent derrière
      drape(cx - 14, cx + 22, 54 + bob, cx - 38, cx + 40, 126, "#c2bad0", "#faf4e8", "#ffffff", 5);
      seg(cx - 38, 126, cx + 40, 124, "#e8a828", 3);
      wavyHair(cx, hy - 5, 36, 13, "#a62e10", "#e86e1c", "#ffc842", "#fff4a8", 0.24);

      // Jambes athlétiques + jambières dorées à têtes de lion
      for (const s of [-1, 1]) {
        const fx = cx + s * (12 + stride * 0.8);
        limb(cx + s * 8, 82 + bob, fx, footY - 8, 5, "#9c4b28", "#d67c4a", "#f5ad76");
        rect(fx - 6, footY - 32, 12, 24, "#9e5c14");
        rect(fx - 4, footY - 30, 8, 20, "#f2b838");
        oval(fx, footY - 24, 4, 4, "#fff09c"); // tête de lion
        rect(fx - 6, footY - 8, 13, 7, "#6e3a16");
        rect(fx - 4, footY - 6, 9, 2, "#ffd462");
      }

      // Pagne grec blanc/or à emblème solaire
      drape(cx - 13, cx + 13, 76 + bob, cx - 18, cx + 18, 110, "#cfc8dc", "#faf4ea", "#ffffff", 4);
      rect(cx - 6, 78 + bob, 12, 38, "#fffdf5");
      oval(cx, 98 + bob, 4, 4, "#f0a824");
      rect(cx - 6, 113 + bob, 12, 3, "#e8a020");

      // Torse nu musclé bronzé + toge diagonale blanche/or + broche solaire
      poly("#9c4b28", cx - 15, 44 + bob, cx + 15, 44 + bob, cx + 11, 76 + bob, cx - 11, 76 + bob);
      poly("#d87e4c", cx - 13, 46 + bob, cx + 13, 46 + bob, cx + 10, 74 + bob, cx - 10, 74 + bob);
      oval(cx - 6, 52 + bob, 6, 4.5, "#f5ad76");
      rect(cx - 7, 60 + bob, 6, 4, "#b55d34"); rect(cx - 7, 66 + bob, 6, 4, "#b55d34");
      // Toge blanche diagonale depuis l'épaule droite
      drape(cx + 4, cx + 15, 45 + bob, cx - 10, cx + 10, 75 + bob, "#cfc8dc", "#ffffff", "#fffdf6", 3);
      seg(cx + 4, 45 + bob, cx - 10, 75 + bob, "#e8a828", 2);
      oval(cx + 11, 47 + bob, 4.5, 4.5, "#ffd04d"); px(cx + 11, 47 + bob, "#fffce0");
      rect(cx - 13, 73 + bob, 26, 5, "#6b3814");
      oval(cx, 75 + bob, 5.5, 4.5, "#ffd24d");

      // Bras musclés + colonne de feu vive dans la main droite levée
      limb(cx - 17, 48 + bob, cx - 22, 82 + bob, 4, "#9c4b28", "#d87e4c", "#f5ad76");
      rect(cx - 24, 68 + bob, 7, 10, "#b8741c");
      const flX = cx + 28 + atk * 7, flY = 48 + bob - atk * 6;
      limb(cx + 17, 48 + bob, flX - 2, flY + 15, 4, "#9c4b28", "#d87e4c", "#f5ad76");
      rect(cx + 21, 60 + bob, 7, 8, "#b8741c");
      poly("#d62b16", flX - 8, flY + 10, flX, flY - 22, flX + 9, flY + 10);
      poly("#ff9824", flX - 5, flY + 8, flX, flY - 15, flX + 5, flY + 8);
      poly("#fff8bd", flX - 2, flY + 6, flX, flY - 6, flX + 2, flY + 6);

      // Tête, laurier d'or, YEUX DE FEU INCANDESCENTS
      rect(cx - 3.5, 36 + bob, 7, 9, "#d87e4c");
      drawFaceHD(cx, hy, "#9c4b28", "#df8854", "#f7b580", "#ff521a", "#a85238", true);
      seg(cx - 10, hy - 1, cx - 2, hy - 1, "#ff621c", 2); rect(cx - 5, hy - 1, 3, 2, "#fff899");
      seg(cx + 2, hy - 1, cx + 10, hy - 1, "#ff621c", 2); rect(cx + 2, hy - 1, 3, 2, "#fff899");
      seg(cx - 9, hy - 5, cx - 12, hy - 13, "#e8a828", 3);
      seg(cx + 9, hy - 5, cx + 12, hy - 13, "#e8a828", 3);
      break;
    }

    // ------------------------------------------------------------------------
    // 5 · UMI — Grand requin blanc + aileron + laurier + torse cicatrisé + toge bleu royal & or
    // ------------------------------------------------------------------------
    case 5: {
      const hy = 27 + bob;
      drape(cx - 4, cx + 26, 46 + bob, cx + 6, cx + 38, 128, "#0c2060", "#1e4ec4", "#4882f0", 4);
      seg(cx + 28, 112, cx + 35, 125, "#f0b838", 3);

      for (const s of [-1, 1]) {
        const fx = cx + s * (12 + stride * 0.8);
        limb(cx + s * 8, 84 + bob, fx, footY - 8, 5, "#3f4f6b", "#788eae", "#b8cce6");
        seg(fx - 2, 102, fx + 3, 108, "#b83a3a", 1);
        rect(fx - 6, footY - 13, 12, 8, "#c98b1e");
        rect(fx - 6, footY - 6, 13, 6, "#6b4218");
        rect(fx - 4, footY - 11, 8, 2, "#ffe06e");
      }

      drape(cx - 15, cx + 17, 74 + bob, cx - 19, cx + 22, 116, "#10287a", "#2454cc", "#4c84f0", 4);
      drape(cx - 15, cx + 8, 76 + bob, cx - 21, cx + 2, 122, "#c6c0d4", "#f5f1f8", "#ffffff", 3);
      seg(cx - 19, 118, cx + 2, 121, "#e8a828", 3);

      poly("#3f4f6b", cx - 17, 43 + bob, cx + 17, 43 + bob, cx + 13, 76 + bob, cx - 13, 76 + bob);
      poly("#788eae", cx - 15, 45 + bob, cx + 15, 45 + bob, cx + 11, 74 + bob, cx - 11, 74 + bob);
      oval(cx - 7, 52 + bob, 6.5, 4.5, "#b8cce6");
      drape(cx + 2, cx + 15, 45 + bob, cx - 9, cx + 8, 75 + bob, "#c6c0d4", "#f5f1f8", "#ffffff", 3);
      seg(cx - 10, 45 + bob, cx + 10, 45 + bob, "#f0b42c", 3);
      oval(cx, 50 + bob, 4, 4, "#ffe06e");
      rect(cx - 13, 73 + bob, 26, 5, "#122e8c");
      oval(cx - 1, 75 + bob, 4.5, 4, "#ffd24d");

      limb(cx - 19, 48 + bob, cx - 24 - atk * 6, 82 + bob - atk * 12, 4.8, "#3f4f6b", "#788eae", "#b8cce6");
      limb(cx + 19, 48 + bob, cx + 24 + atk * 7, 82 + bob - atk * 14, 4.8, "#3f4f6b", "#788eae", "#b8cce6");
      rect(cx - 26, 68 + bob, 8, 8, "#d99824");
      rect(cx + 18, 68 + bob, 8, 8, "#d99824");
      seg(cx + 16, 52 + bob, cx + 23, 58 + bob, "#c43838", 2);

      // TÊTE DE GRAND REQUIN BLANC HD (aileron, museau, dents, branchies, laurier)
      poly("#465878", cx - 4, hy - 7, cx + 15, hy - 22, cx + 13, hy - 4);
      poly("#5d7396", cx - 21, hy - 3, cx + 7, hy - 13, cx + 15, hy + 4, cx + 7, hy + 11, cx - 15, hy + 8);
      poly("#9ab0cf", cx - 19, hy - 3, cx + 6, hy - 11, cx + 11, hy, cx - 13, hy + 2);
      poly("#e6eef8", cx - 17, hy + 2, cx + 6, hy + 2, cx + 2, hy + 9, cx - 13, hy + 8);
      rect(cx - 15, hy + 2, 15, 2, "#263042");
      for (let tx = -14; tx <= -2; tx += 3) px(cx + tx, hy + 2, "#ffffff");
      // Branchies & cicatrices + œil ambre féroce
      for (let gx = 4; gx <= 10; gx += 3) seg(cx + gx, hy + 2, cx + gx + 1, hy + 7, "#3f4f6b", 1);
      oval(cx - 6, hy - 4, 2.5, 1.5, "#ffb828"); px(cx - 7, hy - 4, "#120f24");
      seg(cx - 2, hy, cx + 2, hy + 4, "#c43838", 1);
      seg(cx - 11, hy - 9, cx + 8, hy - 11, "#e8a828", 3);
      px(cx - 7, hy - 11, "#ffe880"); px(cx + 2, hy - 12, "#ffe880");
      break;
    }

    // ------------------------------------------------------------------------
    // 6 · MARINÉHOTE — Crinière rousse bouclée, bois de cerf, oreilles d'elfe, armure feuilles bronze
    // ------------------------------------------------------------------------
    case 6: {
      const hy = 29 + bob;
      wavyHair(cx, hy - 2, 72, 16, "#54140a", "#a83014", "#de5e22", "#ff9e4a", 0.28);

      drape(cx - 11, cx + 11, 68 + bob, cx - 30, cx + 30, footY - 1, "#4a2414", "#8c4d26", "#c97b3e", 5);
      limb(cx - 4, 90 + bob, cx - 5 + stride * 0.5, footY - 8, 4.2, "#7d3e24", "#c4754c", "#eb9e72");
      // Bottes hautes feuilles bronze
      rect(cx - 11, footY - 32, 11, 28, "#5c2e16");
      rect(cx - 9, footY - 30, 7, 25, "#a86232");
      seg(cx - 9, footY - 28, cx - 4, footY - 10, "#f0b454", 2);
      rect(cx + 3, footY - 18, 11, 18, "#5c2e16");
      rect(cx + 5, footY - 16, 7, 15, "#a86232");

      // Bustier bronze feuillu + épaulières feuilles
      drape(cx - 11, cx + 11, 46 + bob, cx - 8, cx + 8, 72 + bob, "#5c2e16", "#a86232", "#e8a050", 3);
      poly("#d68c44", cx - 17, 48 + bob, cx - 9, 42 + bob, cx - 9, 57 + bob);
      poly("#d68c44", cx + 17, 48 + bob, cx + 9, 42 + bob, cx + 9, 57 + bob);
      limb(cx - 13, 52 + bob, cx - 22, 84 + bob, 2.8, "#5c2e16", "#a86232", "#e09a52");
      limb(cx + 13, 52 + bob, cx + 22 + atk * 6, 84 + bob - atk * 14, 2.8, "#5c2e16", "#a86232", "#e09a52");

      rect(cx - 2.5, 38 + bob, 5, 9, "#b86842");
      drawFaceHD(cx, hy, "#7d3e24", "#c4754c", "#eb9e72", "#ffb838", "#9e4838");
      // Oreilles pointues d'elfe
      poly("#c4754c", cx - 8, hy - 1, cx - 14, hy - 3, cx - 8, hy + 2);
      poly("#c4754c", cx + 8, hy - 1, cx + 14, hy - 3, cx + 8, hy + 2);
      // Couronne ramifiée en bois de cerf
      seg(cx - 5, hy - 9, cx - 15, hy - 22, "#6e381c", 3);
      seg(cx - 11, hy - 16, cx - 7, hy - 24, "#a86232", 2);
      seg(cx + 5, hy - 9, cx + 15, hy - 22, "#6e381c", 3);
      seg(cx + 11, hy - 16, cx + 7, hy - 24, "#a86232", 2);
      break;
    }

    // ------------------------------------------------------------------------
    // 7 · CONNOR — Capuche cramoisie drapée, masque acier ciselé, 2 lions d'or, cape ample
    // ------------------------------------------------------------------------
    case 7: {
      const hy = 27 + bob;
      // Grande cape cramoisie ample doublée d'or
      drape(cx - 18, cx + 18, 44 + bob, cx - 42, cx + 42, 124, "#540a18", "#9e182c", "#d62a40", 6);
      poly("#8f5e1e", cx - 32, 108, cx - 18, 72 + bob, cx - 14, 116);
      poly("#8f5e1e", cx + 32, 108, cx + 18, 72 + bob, cx + 14, 116);

      // Jambes blindées acier sombre + genouillères or
      for (const s of [-1, 1]) {
        const fx = cx + s * (12 + stride * 0.9);
        limb(cx + s * 8, 82 + bob, fx, footY - 6, 4.8, "#1a1c28", "#42485c", "#828ca8");
        rect(fx - 4, footY - 26, 8, 20, "#5c647d");
        oval(fx, footY - 26, 3.5, 3, "#e8a828");
        rect(fx - 6, footY - 7, 13, 7, "#242836");
      }
      // Pans de robe cramoisie fendus bordés d'or
      drape(cx - 12, cx - 2, 74 + bob, cx - 30, cx - 16, 132, "#5c0c1c", "#9c162c", "#cc283e", 2);
      drape(cx + 2, cx + 12, 74 + bob, cx + 16, cx + 30, 132, "#5c0c1c", "#9c162c", "#cc283e", 2);
      seg(cx - 2, 75 + bob, cx - 16, 131, "#e8a828", 2);
      seg(cx + 2, 75 + bob, cx + 16, 131, "#e8a828", 2);

      // Plastron d'acier gravé d'or + ceinture cuir + 2 MÉDAILLONS LION D'OR
      poly("#242836", cx - 13, 44 + bob, cx + 13, 44 + bob, cx + 10, 74 + bob, cx - 10, 74 + bob);
      poly("#525a70", cx - 11, 46 + bob, cx + 11, 46 + bob, cx + 8, 72 + bob, cx - 8, 72 + bob);
      seg(cx - 8, 50 + bob, cx, 59 + bob, "#e8a828", 2);
      seg(cx + 8, 50 + bob, cx, 59 + bob, "#e8a828", 2);
      rect(cx - 11, 69 + bob, 22, 6, "#542e1a");
      rect(cx - 3, 69 + bob, 6, 6, "#f0b838");
      // Drapé d'épaules cramoisi + 2 lions dorés
      drape(cx - 20, cx + 20, 42 + bob, cx - 17, cx + 17, 54 + bob, "#7a1022", "#b81c32", "#e03048", 4);
      oval(cx - 10, 45 + bob, 4.5, 4.5, "#e6a428"); oval(cx - 10, 45 + bob, 2, 2, "#fff29c");
      oval(cx + 10, 45 + bob, 4.5, 4.5, "#e6a428"); oval(cx + 10, 45 + bob, 2, 2, "#fff29c");

      // Bras en armure acier
      limb(cx - 17, 50 + bob, cx - 24, 82 + bob, 4, "#1c202e", "#464d63", "#8894b0");
      limb(cx + 17, 50 + bob, cx + 24 + atk * 9, 82 + bob - atk * 20, 4, "#1c202e", "#464d63", "#8894b0");

      // Capuche cramoisie sculptée + MASQUE D'ACIER aux yeux ambrés
      poly("#7a1022", cx - 13, hy + 11, cx - 11, hy - 9, cx, hy - 20, cx + 11, hy - 9, cx + 13, hy + 11);
      poly("#b81c32", cx - 11, hy + 9, cx - 9, hy - 7, cx, hy - 17, cx + 9, hy - 7, cx + 11, hy + 9);
      seg(cx - 11, hy + 8, cx, hy - 17, "#e8a828", 2);
      seg(cx + 11, hy + 8, cx, hy - 17, "#e8a828", 2);
      poly("#1a1c28", cx - 8, hy - 6, cx + 8, hy - 6, cx + 6, hy + 7, cx, hy + 11, cx - 6, hy + 7);
      poly("#636c82", cx - 6, hy - 4, cx + 6, hy - 4, cx + 4, hy + 6, cx, hy + 9, cx - 4, hy + 6);
      rect(cx - 1, hy - 4, 2, 12, "#d99b26");
      rect(cx - 5, hy - 1, 3, 2, "#ffae24"); px(cx - 4, hy - 1, "#fff6b0");
      rect(cx + 2, hy - 1, 3, 2, "#ffae24"); px(cx + 3, hy - 1, "#fff6b0");
      break;
    }

    // ------------------------------------------------------------------------
    // 8 · DAEMON — Crinière orange en pointes, torse cicatrisé/tatoué, BRAS BIONIQUE BLEU, lion d'or
    // ------------------------------------------------------------------------
    case 8: {
      const hy = 27 + bob;
      drape(cx - 18, cx + 18, 76 + bob, cx - 35, cx + 35, 128, "#16111e", "#2b1d26", "#4f3428", 5);

      for (const s of [-1, 1]) {
        const fx = cx + s * (12 + stride * 0.9);
        limb(cx + s * 8, 80 + bob, fx, 114, 5.5, "#14111c", "#262130", "#3f384c");
        rect(fx - 6, 110, 12, 32, "#16131f");
        rect(fx - 4, 112, 8, 28, "#2d2838");
        rect(fx - 4, 114, 8, 2, "#e8a828");
        rect(fx - 1, 122, 3, 8, "#d49422");
        rect(fx - 6, footY - 6, 13, 6, "#120f1a");
      }

      poly("#964a28", cx - 15, 44 + bob, cx + 15, 44 + bob, cx + 11, 76 + bob, cx - 11, 76 + bob);
      poly("#d67d4a", cx - 13, 46 + bob, cx + 13, 46 + bob, cx + 10, 74 + bob, cx - 10, 74 + bob);
      oval(cx + 6, 52 + bob, 6, 4.5, "#f5ae78");
      rect(cx - 5, 60 + bob, 10, 4, "#b55d34"); rect(cx - 5, 66 + bob, 10, 4, "#b55d34");
      // Tatouage tribal spirale noir sur l'épaule & flanc droit
      oval(cx - 7, 52 + bob, 5.5, 4.5, "#1a1420");
      oval(cx - 7, 52 + bob, 2.5, 2, "#d67d4a");
      seg(cx - 9, 57 + bob, cx - 5, 72 + bob, "#1a1420", 3);
      // Cicatrices rouges en X
      seg(cx - 2, 48 + bob, cx + 9, 59 + bob, "#b83630", 2);
      seg(cx + 8, 48 + bob, cx - 2, 59 + bob, "#b83630", 2);

      rect(cx - 13, 73 + bob, 26, 7, "#4f2a16");
      oval(cx, 76 + bob, 5, 4.5, "#ffd04d"); px(cx, 76 + bob, "#fff7b8");

      // BRAS BIONIQUE NOIR & OR À GEMME SAPHIR BLEUE
      const armX = cx - 22 - atk * 9, armY = 82 + bob - atk * 22;
      oval(cx - 15, 48 + bob, 7, 5.5, "#1f1b28");
      rect(cx - 19, 45 + bob, 8, 3, "#e8a828");
      limb(cx - 17, 50 + bob, armX, armY, 4.8, "#181522", "#343144", "#d99c2a");
      oval(cx - 19 - atk * 4, 63 + bob - atk * 8, 4.5, 4.5, "#1c8aff");
      oval(cx - 19 - atk * 4, 63 + bob - atk * 8, 2, 2, "#d6f7ff");

      limb(cx + 17, 50 + bob, cx + 22, 82 + bob, 4, "#964a28", "#d67d4a", "#f5ae78");
      rect(cx + 18, 67 + bob, 8, 11, "#4a2614");
      for(let j=0;j<3;j++)rect(cx+18,68+j*4+bob,8,1,"#d2994e");
      oval(armX,armY,5,5,"#141625");
      for(let j=0;j<4;j++)rect(armX-4+j*2,armY-2,1,5,"#d99c2a");

      rect(cx - 3.5, 36 + bob, 7, 9, "#d67d4a");
      drawFaceHD(cx, hy, "#964a28", "#df8854", "#f7b580", "#3a2848", "#a85238", true);
      // Crinière orange-or en pointes
      poly("#c95414", cx - 17, hy - 4, cx - 12, hy - 17, cx, hy - 23, cx + 12, hy - 17, cx + 17, hy - 4, cx + 9, hy + 4, cx - 9, hy + 4);
      poly("#ff9e24", cx - 15, hy - 6, cx - 8, hy - 15, cx, hy - 20, cx + 9, hy - 15, cx + 14, hy - 6, cx + 7, hy - 2, cx - 7, hy - 2);
      // Les mèches latérales passent derrière les pommettes.
      for (let i=-3;i<=3;i++){
        const x=cx+i*4, dx=i*2+sway, tip=hy-17-(i%2===0?7:2);
        poly("#ab3e18",x-5,hy-6,x+dx,tip,x+5,hy-6);
        seg(x,hy-8,x+dx,tip+2,"#ffca44",2);
      }
      drawFaceHD(cx,hy,"#8a3924","#df8854","#ffd09a","#175481","#a85238",true);
      for(let i=-2;i<=2;i++){
        const x=cx+i*3;
        poly("#f1831b",x-3,hy-11,x+4,hy-11,x-2,hy-(i===0?1:5));
        seg(x,hy-10,x-1,hy-6,"#ffe470");
      }
      seg(cx-4,hy+2,cx-3,hy+4,"#b84d35");
      break;
    }

    // ------------------------------------------------------------------------
    // 9 · DYKLANNE — Nain trapu chauve, lunettes rondes d'or, barbe rousse tressée, chope mousseuse
    // ------------------------------------------------------------------------
    case 9: {
      const hy = 44 + bob;
      for (const s of [-1, 1]) {
        const fx = cx + s * (14 + stride * 0.6);
        rect(fx - 9, footY - 22, 18, 22, "#4a2514");
        rect(fx - 8, footY - 24, 16, 5, "#b5966c");
        rect(fx - 9, footY - 9, 18, 9, "#5a6070");
        rect(fx - 7, footY - 7, 9, 3, "#a8b2c8");
      }
      rect(cx - 22, 94 + bob, 44, 28, "#5c2b1e");
      drape(cx - 8, cx + 8, 94 + bob, cx - 9, cx + 9, 126, "#5c121a", "#9c1e2a", "#cf323c", 2);
      rect(cx - 8, 94 + bob, 2, 32, "#e8a828"); rect(cx + 6, 94 + bob, 2, 32, "#e8a828");

      oval(cx, 76 + bob, 24, 22, "#6e1822");
      oval(cx, 74 + bob, 21, 18, "#a6242f");
      rect(cx - 24, 88 + bob, 48, 9, "#4a2512");
      rect(cx - 8, 86 + bob, 16, 12, "#d99824");
      rect(cx - 4, 89 + bob, 8, 5, "#ffe06e");
      rect(cx - 19, 97 + bob, 9, 11, "#8a6840");
      rect(cx + 12, 96 + bob, 10, 11, "#5c3018");

      oval(cx - 22, 62 + bob, 11, 8, "#363b48"); oval(cx - 22, 60 + bob, 8, 5.5, "#747d94");
      oval(cx + 22, 62 + bob, 11, 8, "#363b48"); oval(cx + 22, 60 + bob, 8, 5.5, "#747d94");
      limb(cx - 26, 68 + bob, cx - 22, 88 + bob, 5.5, "#6e1822", "#a6242f", "#d47d54");

      // Bras levant la GROSSE CHOPE MOUSSEUSE
      const mugX = cx + 19, mugY = 46 + bob - atk * 4;
      limb(cx + 26, 68 + bob, mugX + 8, mugY + 10, 5.5, "#6e1822", "#a6242f", "#d47d54");
      rect(mugX - 8, mugY - 4, 17, 20, "#5c2e14");
      rect(mugX - 6, mugY - 2, 13, 16, "#9c5628");
      rect(mugX - 8, mugY + 2, 17, 3, "#d99a26");
      rect(mugX - 8, mugY + 11, 17, 3, "#d99a26");
      oval(mugX - 2, mugY - 6, 9, 5, "#fff6cc");
      oval(mugX - 7, mugY, 4, 8, "#ffe699");

      // Crâne CHAUVE + LUNETTES RONDES + GROSSE BARBE TRESSÉE À ANNEAUX D'OR
      oval(cx, hy - 6, 12, 10, "#a65232");
      oval(cx, hy - 8, 10, 8, "#e08e62");
      oval(cx - 2, hy - 11, 5, 3, "#ffd4b2");
      // Lunettes rondes dorées avec yeux bleus derrière
      oval(cx - 4.5, hy - 2, 4, 3.6, "#ffd04d"); oval(cx - 4.5, hy - 2, 2.5, 2.2, "#c8e6ff"); px(cx - 4.5, hy - 2, "#2a4a7a");
      oval(cx + 4.5, hy - 2, 4, 3.6, "#ffd04d"); oval(cx + 4.5, hy - 2, 2.5, 2.2, "#c8e6ff"); px(cx + 4.5, hy - 2, "#2a4a7a");
      rect(cx - 1, hy - 2, 2, 1, "#ffd04d");
      oval(cx, hy + 1, 3, 2, "#d87e54"); // gros nez de nain
      // Barbe tressée à 3 brins & anneaux dorés
      poly("#7a1f0d", cx - 15, hy + 4, cx + 15, hy + 4, cx + 11, hy + 40, cx, hy + 46, cx - 11, hy + 40);
      poly("#c94618", cx - 13, hy + 4, cx + 13, hy + 4, cx + 9, hy + 36, cx, hy + 42, cx - 9, hy + 36);
      poly("#f07c28", cx - 7, hy + 6, cx + 7, hy + 6, cx + 4, hy + 28, cx - 4, hy + 28);
      rect(cx - 11, hy + 20, 6, 4, "#ffd24d");
      rect(cx + 5, hy + 20, 6, 4, "#ffd24d");
      rect(cx - 4, hy + 30, 8, 4, "#ffd24d");
      oval(cx - 6, hy + 4, 6.5, 2.8, "#eb6b20");
      oval(cx + 6, hy + 4, 6.5, 2.8, "#eb6b20");
      break;
    }
  }
}

export function getCharacterSprite(id, pose = 0, tintColor = null) {
  return bakePixelSprite(`char2:${id}:p${pose}`, 104, 148, (g) => paintGodOrHero(id, pose, g), INK, tintColor);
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

  const sp = getCharacterSprite(2, 0);
  if (sp) {
    ctx.drawImage(sp.canvas, 31, 5, 42, 51, 0, 0, w, h);
  }
}

// ============================================================================
// 6 BEAUX PNJs ANIMÉS EN PUR CODE HAUTE DÉFINITION (48 × 72 NATIF, 4 FRAMES)
// ============================================================================
function paintPnj(kind, pose, g) {
  const { px, rect, oval, seg, limb, poly, drape } = g;
  const cx = 24;
  const footY = 69;
  const stepA = pose === 1 ? 1 : pose === 3 ? -1 : 0;
  const bob = pose === 2 ? -1 : 0;

  const drawLegsHD = (skinCol, bootDark, bootMid, bootHi) => {
    const lx1 = cx - 3 + stepA * 6;
    const lx2 = cx + 3 - stepA * 6;
    const ly1 = footY - (pose === 1 ? 2 : 0);
    const ly2 = footY - (pose === 3 ? 2 : 0);
    limb(cx - 2, 47 + bob, lx2, ly2 - 8, 2.3, skinCol, skinCol, skinCol);
    rect(lx2 - 3, ly2 - 11, 6, 9, bootDark);
    rect(lx2 - 2, ly2 - 10, 4, 7, bootMid);
    rect(lx2 - 3, ly2 - 3, 8, 3, bootDark);

    limb(cx + 2, 47 + bob, lx1, ly1 - 8, 2.3, skinCol, skinCol, skinCol);
    rect(lx1 - 3, ly1 - 11, 6, 9, bootDark);
    rect(lx1 - 2, ly1 - 10, 4, 7, bootMid);
    rect(lx1 - 3, ly1 - 11, 6, 3, bootHi);
    rect(lx1 - 3, ly1 - 3, 9, 3, bootDark);
  };

  switch (kind) {
    // 1. VOYAGEUSE HERBORISTE À LA LANTERNE (48×72 ultra-détaillée !)
    case "voyageuse": {
      const hy = 18 + bob;
      drawLegsHD("#f0b58a", "#472716", "#7a4424", "#a6683c");

      // Bras avant + LANTERNE EN LAITON LUMINEUSE
      const lanX = cx + 10 - stepA * 3;
      const lanY = 44 + bob;
      limb(cx + 5, 30 + bob, lanX, lanY - 3, 2, "#7a4424", "#f0b58a", "#ffd8b8");
      rect(lanX - 2, lanY - 4, 4, 3, "#5c331c");
      rect(lanX - 3, lanY, 7, 9, "#784c14");
      rect(lanX - 2, lanY + 1, 5, 7, "#ffda6b");
      rect(lanX - 1, lanY + 3, 3, 3, "#fffce0");
      rect(lanX - 3, lanY - 1, 7, 2, "#d99c2a");
      rect(lanX - 3, lanY + 9, 7, 2, "#b57a1c");

      // Tunique turquoise drapée bordée d'or
      drape(cx - 7, cx + 7, 28 + bob, cx - 11, cx + 11, 50 + bob, "#105458", "#1e8c87", "#3ec2b6", 3);
      rect(cx - 11, 49 + bob, 22, 3, "#e8a828");
      rect(cx - 8, 38 + bob, 16, 3, "#5c3018");
      rect(cx + 1, 38 + bob, 3, 3, "#ffd24d");
      seg(cx - 5, 28 + bob, cx + 6, 40 + bob, "#6e3a1c", 2);

      // Fioles de potions verte & rouge + besace aux herbes
      rect(cx - 3, 42 + bob, 4, 5, "#44d658"); px(cx - 2, 43 + bob, "#d4ffe0"); rect(cx - 2, 41 + bob, 2, 1, "#c8d6e0");
      rect(cx + 3, 42 + bob, 4, 5, "#d94626"); px(cx + 4, 43 + bob, "#ffd0b8"); rect(cx + 4, 41 + bob, 2, 1, "#c8d6e0");
      oval(cx - 9, 44 + bob, 5, 4.2, "#7a4420");
      oval(cx - 9, 43 + bob, 3.5, 2.8, "#a66434");
      seg(cx - 12, 40 + bob, cx - 15, 36 + bob, "#389c3e", 2);
      seg(cx - 10, 39 + bob, cx - 12, 34 + bob, "#62cc58", 1);

      // Manche bouffante crème + bras arrière
      const armBX = cx - 8 + stepA * 3;
      oval(cx - 6, 32 + bob, 3.8, 4.5, "#efe6d0");
      limb(cx - 6, 35 + bob, armBX, 44 + bob, 1.8, "#5c331c", "#f0b58a", "#ffd8b8");

      // Visage doux 3/4 + carré roux bouffant + bandeau VERT !
      rect(cx - 1.5, 24 + bob, 4, 5, "#e6a87c");
      oval(cx + 1.5, hy, 6, 6.8, "#f0b58a");
      oval(cx + 3, hy - 0.5, 4, 4.8, "#ffd9bc");
      rect(cx + 4, hy - 1, 2, 2, "#2c2233"); px(cx + 3, hy - 1, "#ffffff");
      poly("#7a2810", cx - 9, hy + 4, cx - 8, hy - 8, cx + 2, hy - 9, cx + 8, hy - 5, cx + 7, hy - 1, cx - 2, hy + 3);
      poly("#b84518", cx - 8, hy + 2, cx - 6, hy - 6, cx + 2, hy - 8, cx + 6, hy - 4, cx + 5, hy - 1, cx - 2, hy + 2);
      rect(cx - 3, hy - 7, 6, 2, "#e8742a");
      seg(cx - 5, hy - 2, cx + 3, hy - 8, "#2f8c3a", 3);
      seg(cx - 4, hy - 3, cx + 2, hy - 7, "#6ad66e", 1);
      break;
    }

    // 2. TAVERNIER
    case "tavernier": {
      const hy = 18 + bob;
      drawLegsHD("#4a3a3a", "#362018", "#5c3824", "#784c30");
      rect(cx - 9, 28 + bob, 18, 22, "#f0e6d2");
      rect(cx - 8, 29 + bob, 16, 13, "#6e3820");
      rect(cx - 4, 29 + bob, 8, 12, "#f0e6d2");
      drape(cx - 8, cx + 8, 40 + bob, cx - 9, cx + 9, 55 + bob, "#bfb29c", "#e6d8c0", "#fff7e6", 3);
      rect(cx - 8, 40 + bob, 16, 2, "#9c6838");
      limb(cx + 8, 31 + bob, cx + 14, 38 + bob, 2.2, "#c89068", "#f0b890", "#ffd9bc");
      rect(cx + 12, 33 + bob, 6, 8, "#9c5828");
      rect(cx + 12, 31 + bob, 6, 2, "#fff6cc");
      oval(cx, hy, 6.2, 6.8, "#f0b890");
      rect(cx + 2, hy - 1, 2, 2, "#241c28"); rect(cx - 3, hy - 1, 2, 2, "#241c28");
      rect(cx - 6, hy - 7, 12, 4, "#5c3018");
      oval(cx, hy + 3, 5.5, 2, "#5c3018");
      break;
    }

    // 3. ELFE FORESTIER
    case "elfe": {
      const hy = 18 + bob;
      drawLegsHD("#2e4a38", "#3a2416", "#664026", "#8a5a38");
      drape(cx - 9, cx + 7, 27 + bob, cx - 12, cx + 10, 54 + bob, "#12422b", "#24784a", "#48b874", 4);
      rect(cx - 7, 39 + bob, 14, 3, "#8a5224"); rect(cx + 1, 39 + bob, 3, 3, GOLD);
      seg(cx + 9, 18 + bob, cx + 11, footY - 1, "#7a4a24", 2);
      oval(cx + 9, 17 + bob, 2.5, 2.5, "#72f29c");
      oval(cx + 1.5, hy, 5.5, 6.2, "#f5c8a4");
      rect(cx + 4, hy - 1, 2, 2, "#2a7a48");
      poly("#d8c272", cx - 8, hy + 4, cx - 6, hy - 8, cx + 4, hy - 8, cx + 6, hy - 3, cx - 3, hy + 3);
      poly("#f5c8a4", cx - 4, hy, cx - 9, hy - 2, cx - 4, hy + 2);
      break;
    }

    // 4. ÉTUDIANT MAGE
    case "etudiant": {
      const hy = 21 + bob;
      drawLegsHD("#241c3c", "#26182c", "#422b4d", "#5e3e6e");
      drape(cx - 8, cx + 8, 30 + bob, cx - 11, cx + 11, 57 + bob, "#1b2050", "#384294", "#5c68c4", 4);
      rect(cx - 10, 55 + bob, 20, 2, GOLD);
      rect(cx + 6, 38 + bob, 7, 9, "#7a2442");
      rect(cx + 7, 39 + bob, 5, 7, "#fff2c2");
      oval(cx + 1.5, hy, 5.2, 6, "#f2be98");
      rect(cx + 4, hy - 1, 2, 2, "#221a30");
      rect(cx - 11, hy - 4, 22, 3, "#242866");
      poly("#323a8c", cx - 8, hy - 4, cx + 8, hy - 4, cx - 2, hy - 19);
      rect(cx - 6, hy - 6, 13, 2, GOLD);
      break;
    }

    // 5. GARDE ROYAL
    case "garde": {
      const hy = 19 + bob;
      drawLegsHD("#3c4459", "#242938", "#505a75", "#8a96b5");
      rect(cx - 8, 29 + bob, 16, 22, "#5c6682");
      drape(cx - 5, cx + 5, 32 + bob, cx - 6, cx + 6, 54 + bob, "#143472", "#1f4c9e", "#3b74d6", 2);
      rect(cx - 1, 36 + bob, 3, 9, GOLD);
      oval(cx - 8, 31 + bob, 4, 3.5, "#929ebd"); oval(cx + 8, 31 + bob, 4, 3.5, "#929ebd");
      seg(cx + 11, 7 + bob, cx + 11, footY - 1, "#5c361a", 2);
      poly("#c8d4e8", cx + 11, 9 + bob, cx + 19, 14 + bob, cx + 17, 22 + bob, cx + 11, 20 + bob);
      oval(cx, hy, 6.2, 6.8, "#68738f");
      rect(cx - 3, hy - 1, 7, 3, "#1c202e");
      poly("#c92438", cx - 2, hy - 6, cx - 11, hy - 14, cx - 3, hy - 16, cx + 3, hy - 7);
      break;
    }

    // 6. NOBLE DU PALAIS
    case "noble": {
      const hy = 19 + bob;
      drawLegsHD("#38182e", "#2b1420", "#542238", "#803452");
      drape(cx - 9, cx + 9, 29 + bob, cx - 13, cx + 13, 57 + bob, "#5c0e22", "#a61c3a", "#d63252", 4);
      rect(cx - 9, 29 + bob, 18, 4, "#f7f2ea");
      rect(cx - 1, 33 + bob, 3, 23, GOLD);
      oval(cx + 1.5, hy, 5.6, 6.2, "#f5c4a2");
      rect(cx + 4, hy - 1, 2, 2, "#281c30");
      rect(cx - 6, hy - 5, 11, 4, "#5e3622");
      rect(cx - 5, hy - 9, 11, 3, "#e8a828");
      rect(cx - 5, hy - 11, 2, 2, "#ffe478"); rect(cx, hy - 11, 2, 2, "#ffe478"); rect(cx + 4, hy - 11, 2, 2, "#ffe478");
      break;
    }
  }
}

export function getPnjSprite(kind, pose = 0) {
  return bakePixelSprite(`pnj2:${kind}:p${pose}`, 48, 72, (g) => paintPnj(kind, pose, g), INK);
}
