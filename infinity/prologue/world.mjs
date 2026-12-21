// ============================================================================
// Spellaho : INFINITY — Monde, Acteurs 16-Bit & Effets Visuels (100 % Code)
// ----------------------------------------------------------------------------
// Zéro fichier image : tous les Dieux, Héros, PNJs, monstres, cartes et décors
// sont générés en pixel art pur 480×270 avec rendu net et animations fluides.
// ============================================================================

import {
  drawSprite,
  drawTavernWall,
  drawTavernFloor,
  drawTavernWindow,
  drawTavernBar,
  drawFireplace
} from "./histoire-art.mjs";
import { drawText } from "./histoire-fonte.mjs";
import { PALETTES } from "./histoire-palettes.mjs";
import {
  CAST,
  GOLD,
  INK,
  getCharacterSprite,
  getPnjSprite,
  drawRenaPortraitCanvas
} from "./characters.mjs";

export { CAST, GOLD, INK, drawRenaPortraitCanvas };

const { sin, cos, round: R, floor: F, abs, min, max, PI } = Math;

export const ENERGY_COLS = Object.freeze(["#fff2b2", "#52d6ff", "#cc7dff", "#ff6654", "#5ce89b"]);

// 100 % code : aucun chargement image bloquant !
import {loadModels,models,drawRig} from "./rig.mjs";
export function preloadStageSprites() {
  return loadModels();
}

export const rand = (i) => abs(sin(i * 42.77 + 5.13) * 4394.17) % 1;

export function castleMat(pal = PALETTES.aetheriaJour, roofKey = "tuile") {
  const m = pal.matieres;
  return {
    pierre: m.pierre,
    toit: m[roofKey] || m.tuile,
    bois: m.bois,
    fer: m.fer,
    or: m.or,
    banniere: m.banniere,
    lueur: m.lueur,
    creux: pal.cendre ? "#1a1516" : pal.nuit ? "#0a0d22" : "#1f1826"
  };
}

export const ICE_CASTLE_MAT = Object.freeze({
  pierre: ["#f2f8ff", "#c7dcf2", "#7fa0c8", "#48638a"],
  toit: ["#98c0eb", "#5582ba", "#335484", "#1b3054"],
  bois: ["#7c6452", "#524136", "#332822", "#1c1512"],
  fer: ["#dce6f2", "#9eb0c8", "#657791", "#3a465c"],
  or: ["#fff2b8", "#e8c460", "#b3872e", "#6e4e16"],
  banniere: ["#66d9ff", "#2c92d4", "#195a96", "#0d3059"],
  lueur: ["#fff9d6", "#ffda78", "#e89d34", "#9e5c14"],
  creux: "#101b33"
});

export function createPainter(c, t) {
  const box = (x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(R(x), R(y), R(w), R(h));
  };

  function oval(x, y, w, h, col) {
    if (w <= 0 || h <= 0) return;
    c.fillStyle = col;
    const rh = R(h);
    for (let i = -rh; i <= rh; i++) {
      const k = 1 - (i * i) / (rh * rh + 0.001);
      if (k < 0) continue;
      const b = R(w * Math.sqrt(k));
      c.fillRect(R(x - b), R(y + i), b * 2 + 1, 1);
    }
  }

  function line(x, y, X, Y, col, w = 1) {
    c.fillStyle = col;
    const n = Math.ceil(max(abs(X - x), abs(Y - y))) || 1;
    for (let i = 0; i <= n; i++) {
      c.fillRect(R(x + ((X - x) * i) / n), R(y + ((Y - y) * i) / n), R(w), R(w));
    }
  }

  function glow(x, y, r, col) {
    if (r <= 1) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(R(x - r), R(y - r), R(2 * r), R(2 * r));
  }

  function poly(col, ...p) {
    const ys = p.filter((_, i) => i % 2);
    const yMin = R(min(...ys));
    const yMax = R(max(...ys));
    c.fillStyle = col;
    for (let y = yMin; y < yMax; y++) {
      const hits = [];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[i + 1] > y) !== (p[j + 1] > y)) {
          hits.push(p[i] + ((y - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1]));
        }
      }
      hits.sort((u, v) => u - v);
      for (let j = 0; j < hits.length; j += 2) {
        c.fillRect(R(hits[j]), y, R(hits[j + 1] - hits[j]) + 1, 1);
      }
    }
  }

  const label = (s, x, y, e = 2, col = GOLD) =>
    drawText(c, s, R(x), R(y), { centre: true, echelle: e, couleur: col });

  function sigil(x, y, r, col, speed = 0.28) {
    c.fillStyle = col;
    for (let j = 0; j < 72; j++) {
      const v = (j * PI) / 36 + t * speed;
      c.fillRect(R(x + r * cos(v)), R(y + r * sin(v)), j % 6 ? 1 : 2, 1);
    }
    for (let j = 0; j < 6; j++) {
      const v = (j * PI) / 3 + t * speed;
      line(x + r * cos(v), y + r * sin(v), x + r * cos(v + 2.094), y + r * sin(v + 2.094), col, 1);
    }
  }

  function skyBands(stops, yEnd = 200) {
    const n = 22;
    const hBand = Math.ceil(yEnd / n);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const pos = k * (stops.length - 1);
      const idx = min(stops.length - 2, F(pos));
      const frac = pos - idx;
      const aCol = stops[idx];
      const bCol = stops[idx + 1];
      const r1 = parseInt(aCol.slice(1, 3), 16), g1 = parseInt(aCol.slice(3, 5), 16), b1 = parseInt(aCol.slice(5, 7), 16);
      const r2 = parseInt(bCol.slice(1, 3), 16), g2 = parseInt(bCol.slice(3, 5), 16), b2 = parseInt(bCol.slice(5, 7), 16);
      const hex = (u, v) => R(u + (v - u) * frac).toString(16).padStart(2, "0");
      box(0, i * hBand, 480, hBand + 1, "#" + hex(r1, r2) + hex(g1, g2) + hex(b1, b2));
    }
  }

  function stars(count = 140, yMax = 140, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    for (let i = 1; i <= count; i++) {
      const sx = rand(i * 1.7) * 480;
      const sy = rand(i * 3.1) * yMax;
      const tw = sin(i * 2.3 + t * 2.6);
      box(sx, sy, tw > 0.72 ? 2 : 1, 1, tw > 0.45 ? "#fff4c8" : "#c8dcff");
    }
    c.restore();
  }

  function mountainRange(yBase, amp, colBody, colShade, colSnow, seed, scroll = 0) {
    for (let x = 0; x < 480; x++) {
      const wx = x + scroll;
      const ridge =
        sin(wx * 0.017 + seed) * amp * 0.52 +
        sin(wx * 0.043 + seed * 1.9) * amp * 0.3 +
        cos(wx * 0.097 + seed * 0.7) * amp * 0.14;
      const top = R(yBase - amp * 0.5 - ridge);
      box(x, top, 1, 270 - top, colBody);
      const nextRidge =
        sin((wx + 3) * 0.017 + seed) * amp * 0.52 +
        sin((wx + 3) * 0.043 + seed * 1.9) * amp * 0.3 +
        cos((wx + 3) * 0.097 + seed * 0.7) * amp * 0.14;
      if (nextRidge < ridge - 0.5 && colShade) {
        box(x, top + 2, 1, min(32, R((ridge - nextRidge) * 14)), colShade);
      }
      if (colSnow && top < yBase - amp * 0.62) {
        const snowDepth = R((yBase - amp * 0.62 - top) * 0.9) + 2;
        box(x, top, 1, snowDepth, colSnow);
      }
    }
  }

  function waterSurface(yTop, yBottom, colors, sunX = null, shimmerCol = "#9ce8ff") {
    const h = max(1, yBottom - yTop);
    for (let y = yTop; y < yBottom; y++) {
      const k = (y - yTop) / h;
      const idx = min(colors.length - 1, F(k * colors.length));
      box(0, y, 480, 1, colors[idx]);
    }
    for (let x = 0; x < 480; x += 6) {
      const wave = sin(x * 0.07 + t * 3.4) > 0.1 ? 1 : 0;
      box(x, yTop + wave, 4, 1, shimmerCol);
    }
    for (let i = 0; i < 95; i++) {
      const rx = (rand(i * 4.3) * 480 + sin(t * 2.1 + i) * 5 + 480) % 480;
      const ry = yTop + 3 + rand(i * 7.9) * (h - 5);
      const len = 3 + (i % 11);
      const isSun = sunX !== null && abs(rx - sunX) < 28 + ((ry - yTop) / h) * 32;
      box(rx, ry, len, 1, isSun ? "#fff4bd" : shimmerCol);
    }
  }

  function pixelBolt(x0, y0, x1, y1, col, seed = 1) {
    const segs = 7;
    let px = x0, py = y0;
    for (let i = 1; i <= segs; i++) {
      const k = i / segs;
      const jitter = i === segs ? 0 : (rand(seed + i * 7 + F(t * 14)) - 0.5) * 26;
      const nx = x0 + (x1 - x0) * k + jitter;
      const ny = y0 + (y1 - y0) * k + jitter * 0.45;
      line(px, py, nx, ny, col, 2);
      line(px, py, nx, ny, "#ffffff", 1);
      px = nx;
      py = ny;
    }
  }

  function shockwave(cx, cy, r, col, alpha = 0.8) {
    if (r < 3 || alpha <= 0.02) return;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = col;
    const steps = max(24, R(r * 1.6));
    for (let i = 0; i < steps; i++) {
      const ang = (i * PI * 2) / steps;
      c.fillRect(R(cx + cos(ang) * r), R(cy + sin(ang) * r * 0.72), 2, 2);
    }
    c.restore();
  }

  function sailboat(bx, by, scale = 1, dir = 1) {
    const bob = sin(t * 2.6 + bx * 0.05) * 1.4;
    const y = R(by + bob);
    c.save();
    c.translate(R(bx), y);
    c.scale(dir * scale, scale);
    c.save();
    c.globalAlpha = 0.35;
    box(-14, 5, 28, 3, "#0d2848");
    c.restore();
    poly("#3a1e14", -16, 0, 18, 0, 12, 6, -11, 6);
    poly("#6e3c22", -14, 1, 16, 1, 11, 5, -10, 5);
    box(-13, 1, 27, 1, GOLD);
    box(-1, -24, 2, 25, "#3a1e14");
    poly("#fff4dc", 1, -22, 14, -12, 12, -3, 1, -4);
    poly("#dfd1b8", 1, -12, 12, -3, 1, -4);
    poly("#d63a3e", 1, -24, 9, -22, 1, -20);
    c.restore();
  }

  function lighthouse(lx, yBase) {
    poly("#5c524b", lx - 18, yBase + 6, lx - 12, yBase - 6, lx + 14, yBase - 6, lx + 20, yBase + 6);
    for (let i = 0; i < 42; i++) {
      const half = R(7 - i * 0.07);
      const band = F(i / 8) % 2;
      box(lx - half, yBase - 6 - i, half * 2, 1, band ? "#efe7d6" : "#b8362e");
      box(lx + half - 2, yBase - 6 - i, 2, 1, band ? "#b8b0a4" : "#78201e");
    }
    const topY = yBase - 52;
    box(lx - 7, topY + 4, 14, 2, "#2f2730");
    box(lx - 4, topY - 3, 8, 7, "#fff4b0");
    poly("#3d2a2d", lx - 6, topY - 3, lx, topY - 10, lx + 6, topY - 3);
    const sweep = sin(t * 1.4);
    const beamX = lx + sweep * 120;
    c.save();
    c.globalAlpha = 0.22;
    poly("#fff6bd", lx, topY, beamX - 18, topY - 26, beamX + 26, topY + 20);
    c.restore();
    glow(lx, topY, 22, "#fff2a688");
  }

  function torchBrazier(bx, by, big = false) {
    const w = big ? 9 : 6;
    poly("#251b32", bx - w, by, bx + w, by, bx + w * 0.6, by + 5, bx - w * 0.6, by + 5);
    box(bx - w + 1, by, w * 2 - 2, 1, "#7c6b94");
    glow(bx, by - 7, big ? 34 : 24, "#ff923866");
    for (let f = 0; f < 3; f++) {
      const fh = (big ? 9 : 6) + sin(t * 9.5 + f * 2.1 + bx) * 3;
      box(bx - 4 + f * 3, by - fh, 3, fh, f === 1 ? "#fff4b8" : "#ff7e28");
    }
  }

  function drawEmote(ex, ey, emote, phase) {
    if (!emote || sin(t * 2.8 + phase) <= -0.1) return;
    box(ex - 5, ey - 5, 10, 9, "#fff6df");
    box(ex - 5, ey - 5, 10, 1, INK);
    box(ex - 5, ey + 3, 10, 1, INK);
    box(ex - 5, ey - 5, 1, 9, INK);
    box(ex + 4, ey - 5, 1, 9, INK);
    box(ex - 1, ey + 4, 2, 2, "#fff6df");
    if (emote === "card") {
      box(ex - 2, ey - 3, 4, 5, GOLD);
      box(ex - 1, ey - 2, 2, 3, "#4e2a8c");
    } else if (emote === "!") {
      box(ex - 1, ey - 3, 2, 3, "#d6293e");
      box(ex - 1, ey + 1, 2, 1, "#d6293e");
    } else if (emote === "spark") {
      box(ex - 1, ey - 3, 2, 5, "#ffb428");
      box(ex - 2, ey - 1, 4, 1, "#ffb428");
    }
  }

  // --------------------------------------------------------------------------
  // BEAUX PNJs ANIMÉS EN PUR CODE (voyageuse, tavernier, elfe, etudiant, garde, noble)
  // --------------------------------------------------------------------------
  function drawCodePnj(kind, x, yFoot, heightPx = 46, opts = {}) {
    const {
      dir = 1,
      mode = "walk",
      speed = 6.5,
      phase = 0,
      lanternGlow = false,
      emote = null,
      alpha = 1
    } = opts;

    const seq = [1, 2, 3, 2];
    const pose = mode === "walk" ? seq[F(t * speed + phase) % 4] : (t+phase)%3.8<.12?4:0;
    const sp = getPnjSprite(kind, pose);
    if (!sp) return;

    const scale = heightPx / sp.h;
    const dw = R(sp.w * scale);
    const dh = R(sp.h * scale);
    const bob = mode === "walk" ? 0 : R(sin(t * 2.4 + phase) * 0.7);
    const rx = R(x);
    const ry = R(yFoot);

    c.save();
    c.globalAlpha = 0.46 * alpha;
    oval(rx, ry - 1, max(6, R(dw * 0.34)), max(2, R(dh * 0.05)), INK);
    c.restore();

    if (lanternGlow && kind === "voyageuse") {
      const lx = rx + dir * dw * 0.28;
      const ly = ry - dh * 0.34 + bob;
      const pulse = 1 + 0.14 * sin(t * 6.5 + phase);
      c.save();
      c.globalAlpha = alpha;
      glow(lx, ly, dh * 0.46 * pulse, "#ffb84d77");
      c.restore();
    }

    c.save();
    c.globalAlpha = alpha;
    c.translate(rx, ry + bob);
    c.scale(dir >= 0 ? 1 : -1, 1);
    c.imageSmoothingEnabled=true;
    c.drawImage(sp.canvas, R(-dw / 2), -dh, dw, dh);
    c.restore();

    if (emote) drawEmote(rx, R(ry - dh + bob - 8), emote, phase);
  }

  // Sprites monstres 16-bit pure code (Acte VII / VIII)
  function drawNpc(sprite, x, yFoot, opts = {}) {
    const { scale = 1, mirror = false, phase = 0, step = 0, emote = null, alpha = 1 } = opts;
    if (!sprite) return;
    const sw = sprite.largeur * scale;
    const sh = sprite.hauteur * scale;
    const hop = step > 0 ? abs(sin(t * 9 + phase)) * 2.5 * step : sin(t * 2.4 + phase) * 0.7;

    c.save();
    c.globalAlpha = 0.45 * alpha;
    oval(R(x), R(yFoot), max(5, R(sw * 0.34)), max(2, R(scale * 1.6)), INK);
    c.restore();

    drawSprite(c, sprite, R(x - sw / 2), R(yFoot - sh - hop), { echelle: scale, miroir: mirror, alpha });
    if (emote) drawEmote(R(x), R(yFoot - sh - hop - 9), emote, phase);
  }

  // --------------------------------------------------------------------------
  // LES 10 DIEUX & HÉROS EN PUR CODE PIXEL ART + ANIMATIONS & FX SIGNATURE
  // --------------------------------------------------------------------------
  function drawModel(id, x, yFoot, heightPx, opts = {}) {
    const {
      dir = 1,
      step = 0,
      hit = 0,
      dodge = 0,
      shadow = true,
      aura = id < 6,
      floatAmp = 0,
      flash = 0
    } = opts;

    const meta = CAST[id];
    const h = R(heightPx * meta.scale);
    const pose = hit > 0.06 ? 4+max(1,R(hit*8)) : step>0.2 ? [0,13,0,14][F(t*12+id)%4] :
      (t+id*.53)%3.7 < .115 ? 4 : [0,1,0,2][F(t*2.7+id)%4];
    const sp = models[id] || getCharacterSprite(id, pose);
    if (!sp) return;

    const scale = h / 148;
    const dw = R(sp.w * h/sp.h);
    const dh = R(h);
    const u = t * 3.1 + id * 1.7;

    const walkHop = step > 0 ? abs(sin(t * 11 + id)) * 4.5 * step : 0;
    const floatY = floatAmp > 0 ? sin(t * 2.2 + id) * floatAmp : 0;
    const lungeX = (id===8?-dir:dir) * (hit * 14 - dodge * 9);
    const tilt = (id===8?-dir:dir) * (hit * 0.14 - dodge * 0.11 + step * 0.05 * sin(t * 11 + id));
    const drawX = R(x + lungeX);
    const drawY = R(yFoot - walkHop + floatY);

    if (shadow) {
      const shW = max(12, R(dw * 0.36 * (1 - floatAmp * 0.02)));
      c.save();
      c.globalAlpha = 0.52;
      oval(drawX, yFoot - 1, shW, max(2, R(shW * 0.17)), INK);
      c.restore();
    }

    if (aura) {
      glow(drawX, drawY - dh * 0.52, dh * 0.56, meta.glow + "55");
      if (id < 6) sigil(drawX, drawY - dh * 0.54, dh * 0.34, meta.magic + "aa", id % 2 ? 0.32 : -0.28);
    }

    if (step > 0.25) {
      for (let i = 0; i < 3; i++) {
        const age = (t * 4 + i * 0.33 + id) % 1;
        c.save();
        c.globalAlpha = (1 - age) * 0.65;
        oval(drawX - dir * (6 + age * 18), yFoot - 2 - age * 7, 3 + age * 3, 2, "#c8b8a8");
        c.restore();
      }
    }

    if (hit > 0.32) {
      const ghost = models[id] || getCharacterSprite(id, pose, meta.magic);
      if (ghost) {
        for (let gIdx = 2; gIdx >= 1; gIdx--) {
          c.save();
          c.globalAlpha = 0.24 / gIdx;
          c.translate(drawX - dir * gIdx * 8 * hit, drawY);
          c.scale(dir, 1);
          c.drawImage(ghost.canvas, R(-dw / 2), -dh, dw, dh);
          c.restore();
        }
      }
    }

    c.save();
    c.translate(drawX, drawY);
    c.rotate(tilt);
    c.scale(dir * (1 + hit * 0.05), 1 - hit * 0.04);
    c.imageSmoothingEnabled=true;
    const grip=models[id]?drawRig(c,sp,id,t,dw,dh,hit,step):null;
    if(!grip)c.drawImage(sp.canvas,R(-dw/2),-dh,dw,dh);

    if (flash > 0.08) {
      const wSp = models[id]?null:getCharacterSprite(id, pose, "#ffffff");
      if (wSp) {
        c.globalAlpha = min(0.75, flash);
        c.drawImage(wSp.canvas, R(-dw / 2), -dh, dw, dh);
      }
    }

    if(id===7){
      // L'épée suit le poing cuirassé, y compris pendant la fente.
      const extension=pose>=5?(pose-4)/8:0;
      const x=grip?.x??(24+9*extension)*scale, y=grip?.y??((82-20*extension+(pose===1?-1:0))*scale-dh);
      const angle=-1.24+hit*.99+sin(u)*.065, dx=cos(angle),dy=sin(angle);
      const blade=(r,b)=>[x+scale*(dx*r-dy*b),y+scale*(dy*r+dx*b)];
      const edge=(r,b,s,d,col,w)=>line(...blade(r,b),...blade(s,d),col,w);
      edge(-9,0,9,0,"#321728",3);
      edge(7,-2,56,0,"#401a37",5);
      edge(7,0,57,0,"#b53c5c",3);
      edge(8,-1,58,0,"#ffdbb0",1);
      edge(7,-8,7,8,GOLD,2);
      oval(x,y,4,4,"#242036");box(x-3,y-2,6,2,"#8897ae");
      glow(...blade(40,0),12+hit*15,"#ff573955");
    }
    drawSignatureFx(meta, dw, dh, hit, u,grip);
    c.restore();
  }

  function drawSignatureFx(meta, sw, sh, hit, u,grip) {
    const fx = grip?grip.x:meta.fx==="daemon"?(-22-hit*9)*sw/104:(meta.focus.x - 0.5) * sw;
    const fy = grip?grip.y:meta.fx==="daemon"?-sh+(82-hit*22)*sh/148:-sh + meta.focus.y * sh;

    switch (meta.fx) {
      case "ulgod": {
        glow(fx, fy - 4, sw * 0.28, "#ff8b2c88");
        for (let i = 0; i < 7; i++) {
          const age = (t * 4.6 + i * 0.14) % 1;
          box(fx + sin(u * 2 + i * 1.9) * 4, fy - age * (sh * 0.2), 2, 2, age < 0.4 ? "#fff6c2" : age < 0.75 ? "#ff9b28" : "#e63b1c");
        }
        break;
      }
      case "umi": {
        for (let i = 0; i < 7; i++) {
          const ang = t * 2.8 + i * 0.9;
          box(cos(ang) * sw * 0.46, -sh * 0.48 + sin(ang) * sh * 0.2, 2, 2, i % 2 ? "#c2f6ff" : "#3bc4ff");
        }
        break;
      }
      case "aldia": {
        const pulse = 1 + 0.35 * sin(t * 5);
        glow(fx, fy, sw * 0.26 * pulse, "#ffe88099");
        for (let i = 0; i < 6; i++) {
          const ang = t * 1.6 + i * 1.05;
          box(cos(ang) * sw * 0.44, -sh * 0.55 + sin(ang * 1.3) * sh * 0.28, 2, 2, "#fff3b8");
        }
        break;
      }
      case "nilith": {
        for (let i = 0; i < 6; i++) {
          const age = (t * 1.8 + i * 0.17) % 1;
          box(fx + sin(u + i * 2) * 11, fy + age * 24 - 8, 2, 1, i % 2 ? GOLD : "#ff4d7a");
        }
        break;
      }
      case "rena": {
        const pulse = 1 + 0.3 * sin(t * 4.5);
        glow(fx, fy, sw * 0.24 * pulse, "#c97affaa");
        for (let i = 0; i < 6; i++) {
          const age = (t * 1.4 + i * 0.17) % 1;
          box(fx + sin(u + i * 1.6) * 12, fy + age * sh * 0.45, 2, 2, i % 2 ? "#6ef5a8" : "#d9a2ff");
        }
        break;
      }
      case "bhaal": {
        for (let i = 0; i < 8; i++) {
          const age = (t * 1.6 + i * 0.125) % 1;
          box((rand(i * 5) - 0.5) * sw * 0.72 + sin(u + i) * 3, -sh * 0.1 - age * sh * 0.78, 2, 3, i % 2 ? "#8b52d4" : "#d6b8ff");
        }
        break;
      }
      case "marinehote": {
        for (let i = 0; i < 8; i++) {
          const ang = t * 1.9 + i * 0.8;
          box(cos(ang) * sw * 0.48, -sh * 0.58 + sin(ang * 1.4) * sh * 0.32, 2, 2, i % 2 ? "#8cff9c" : "#ffe985");
        }
        break;
      }
      case "daemon": {
        const pulse = 1 + 0.35 * sin(t * 6);
        glow(fx, fy, sw * 0.22 * pulse, "#38b6ffaa");
        if (hit > 0.15 || sin(t * 5) > 0.42) {
          pixelBolt(fx, fy, fx - sw * (0.18 + hit*.46), fy - sh * 0.12, "#52d6ff", 17);
        }
        break;
      }
      case "dyklanne": {
        for (let i = 0; i < 5; i++) {
          const age = (t * 2.2 + i * 0.2) % 1;
          box(fx + sin(u + i * 2) * 4, fy - 4 - age * 12, 2, 2, i % 2 ? "#fff6cc" : GOLD);
        }
        break;
      }
    }
  }

  // Carte Spellaho 100 % pur code, rognée proprement + reflet holographique
  function drawSpellahoCard(x, y, id, scale = 1, shimmer = true) {
    const meta = CAST[id];
    const cw = 64, ch = 90;
    c.save();
    c.translate(R(x), R(y));
    c.scale(scale, scale);

    c.save();
    c.globalAlpha = 0.55;
    box(-cw / 2 + 3, -ch / 2 + 4, cw, ch, INK);
    c.restore();

    box(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, INK);
    box(-cw / 2, -ch / 2, cw, ch, GOLD);
    box(-cw / 2 + 2, -ch / 2 + 2, cw - 4, ch - 4, "#1a112a");

    c.save();
    c.beginPath();
    c.rect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 20);
    c.clip();

    const bg = c.createLinearGradient(0, -ch / 2, 0, ch / 2 - 14);
    bg.addColorStop(0, "#140d26");
    bg.addColorStop(0.55, meta.glow + "66");
    bg.addColorStop(1, "#0d081a");
    box(-cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 20, bg);
    glow(0, -10, 30, meta.magic + "66");

    const sp = models[id] || getCharacterSprite(id, 0);
    if (sp) {
      const s = 76 / sp.h;
      const dw = R(sp.w * s);
      const dh = R(sp.h * s);
      c.imageSmoothingEnabled=true;
      c.drawImage(sp.canvas, R(-dw / 2), -ch / 2 + 4, dw, dh);
    }

    if (shimmer) {
      const scan = ((t * 36 + id * 29) % 160) - 80;
      c.save();
      c.globalAlpha = 0.22;
      poly("#fff8dd", scan - 12, -ch / 2, scan - 2, -ch / 2, scan - 30, ch / 2, scan - 40, ch / 2);
      c.restore();
    }
    c.restore();

    box(-cw / 2 + 2, ch / 2 - 16, cw - 4, 14, "#120c22");
    box(-cw / 2 + 2, ch / 2 - 16, cw - 4, 1, GOLD);
    box(-cw / 2 + 1, -ch / 2 + 1, 3, 3, meta.magic);
    box(cw / 2 - 4, -ch / 2 + 1, 3, 3, meta.magic);
    label(meta.name.slice(0, 10), 0, ch / 2 - 11, 1, "#fff2cc");
    c.restore();
  }

  function drawCleanTavern(opts = {}) {
    const { showBar = true, showFireplace = true, behindBar = null } = opts;
    drawTavernWall(c, { x0: 0, x1: 480, y0: 0, solY: 174 });
    drawTavernWindow(c, 34, 24, 52, 72);
    if (!showBar) drawTavernWindow(c, 186, 24, 52, 72);
    if (showFireplace) drawFireplace(c, { x: 368, solY: 174, largeur: 66, temps: t });
    else drawTavernWindow(c, 384, 24, 52, 72);

    if (showBar && typeof behindBar === "function") behindBar();
    if (showBar) drawTavernBar(c, { x0: 112, x1: 326, solY: 174, temps: t });
    drawTavernFloor(c, { x0: 0, x1: 480, solY: 174, bas: 270, centre: 240 });

    box(0, 0, 480, 11, "#24131d");
    box(0, 10, 480, 2, "#59302a");
    for (const lx of [146, 314]) {
      box(lx, 10, 1, 16, "#1b0e18");
      box(lx - 4, 26, 9, 10, "#3b232a");
      box(lx - 2, 28, 5, 6, "#ffda78");
      glow(lx, 31, 30, "#ffaa3855");
    }

    box(0, 0, 480, 270, "#14091c44");
    if (showFireplace) glow(400, 152, 105, "#ff7a1c85");
  }

  function drawTableForeground(yTop = 178) {
    box(0, yTop - 3, 480, 3, "#2a151c");
    box(0, yTop, 480, 4, "#a86139");
    box(0, yTop + 4, 480, 2, "#cf8b4e");
    for (let i = 0; i < 6; i++) {
      box(0, yTop + 6 + i * 16, 480, 15, i % 2 ? "#46232f" : "#3e1e29");
      box(0, yTop + 6 + i * 16, 480, 1, "#6b3838");
    }
  }

  function drawPixelDragon(dx, dy) {
    const flap = sin(t * 4.2);
    const wingY = R(-38 * flap);

    for (let i = 0; i < 76; i++) {
      const tx = dx + 26 + i * 1.15;
      const ty = dy + 8 + sin(i * 0.1 + t * 4) * (4 + i * 0.12) + i * 0.14;
      const thick = max(2, R(12 - i * 0.13));
      box(tx, ty, 3, thick, "#2b0d1e");
      box(tx, ty + 1, 2, max(1, thick - 2), "#8c1e2e");
      if (i % 7 === 0 && i < 60) box(tx, ty - 2, 2, 2, "#e88a3c");
    }
    poly("#421226", dx + 14, dy - 4, dx + 36, dy - 38 + wingY * 0.7, dx + 64, dy - 26 + wingY * 0.85, dx + 42, dy + 4);
    line(dx + 14, dy - 4, dx + 36, dy - 38 + wingY * 0.7, "#1e0916", 2);

    oval(dx + 14, dy + 2, 25, 13, "#2b0d1e");
    oval(dx + 14, dy + 1, 23, 11, "#9e2330");
    oval(dx + 10, dy + 5, 16, 5, "#d88a42");
    for (let i = 0; i < 4; i++) box(dx + i * 6, dy + 4, 4, 2, "#ffd07a");

    // Serres repliées et écailles de la queue
    for(let i=0;i<2;i++){
      const x=dx+5+i*19, y=dy+14+sin(t*4+i)*3;
      line(x,dy+5,x-6,y,"#401226",6);
      line(x-4,y,x+7,y+6,"#691d31",4);
      for(let j=0;j<3;j++)line(x+6+j*2,y+5,x+4+j*2,y+10,"#edb372");
    }
    for(let j=0;j<10;j++){
      const n=j*5, x=dx+26+n*1.15,y=dy+8+sin(n*.1+t*4)*(4+n*.12)+n*.14;
      poly("#dc6432",x,y,x+4,y-8+j*.5,x+6,y+1);
    }
    const tipX = dx + 56;
    const tipY = dy - 44 + wingY;
    poly("#6e1a2e", dx + 6, dy - 2, dx + 26, dy - 48 + wingY, tipX, tipY, dx + 70, dy - 16 + wingY * 0.7, dx + 34, dy + 6);
    poly("#9c2738", dx + 12, dy - 4, dx + 27, dy - 38 + wingY * 0.9, dx + 50, dy - 30 + wingY * 0.92, dx + 30, dy + 2);
    line(dx + 6, dy - 2, dx + 26, dy - 48 + wingY, "#260b19", 3);
    line(dx + 26, dy - 48 + wingY, tipX, tipY, "#260b19", 2);
    line(dx + 26, dy - 47 + wingY, dx + 52, dy - 20 + wingY * 0.75, "#d87c42", 1);

    const jointX=dx+26, jointY=dy-48+wingY;
    for(let j=0;j<5;j++){
      let x=dx+34+j*10, y=dy+10-j*5+wingY*j*.15;
      poly(j%2?"#7c1830":"#b23336",jointX,jointY,x-9,y-7,x,y);
      line(jointX,jointY,x,y,"#3d1324",2);
      line(jointX+1,jointY,x+1,y-4,"#e8864c");
      line(x,y,x+3,y+3,"#ffe1a3");
    }
    line(jointX,jointY,jointX-2,jointY-6,"#fdb67b",2);
    poly("#2b0d1e", dx - 24, dy - 10, dx - 4, dy - 19, dx + 11, dy - 6, dx + 6, dy + 8, dx - 17, dy + 6);
    poly("#a82432", dx - 22, dy - 9, dx - 5, dy - 17, dx + 9, dy - 5, dx + 4, dy + 6, dx - 15, dy + 4);
    line(dx - 4, dy - 17, dx + 13, dy - 28, "#240c18", 3);
    line(dx - 3, dy - 17, dx + 12, dy - 27, "#e8c488", 1);
    line(dx - 9, dy - 14, dx + 4, dy - 24, "#240c18", 2);
    box(dx - 14, dy - 9, 5, 3, GOLD);
    box(dx - 13, dy - 9, 1, 3, INK);

    const jaw = max(0, sin(t * 2.2)) * 4;
    line(dx - 24, dy + 2 + jaw, dx - 6, dy + 2, "#2b0d1e", 3);
    for (let i = 0; i < 4; i++) box(dx - 22 + i * 3, dy - 1, 1, 3, "#fff4d2");

    const reach = R((dx-112)*max(0,sin(t*2.2)));
    if (reach > 10) {
      glow(dx - 26, dy + 2, 28, "#ff993388");
      glow(dx - 24 - reach * 0.7, dy + reach * 0.45, 58, "#ff6a2244");
      for (let j = 0; j < reach; j += 2) {
        const k = j / reach;
        const fx = dx - 25 - j;
        const fy = dy + 3 + j*(168-dy)/(dx-112) + sin(t*14+j*.16)*(1+k*4);
        const rad = 3 + k * (19+9*sin(j*2.7+t*16));
        box(fx, fy - rad * 0.5, 4, rad, "#d6301c");
        box(fx + 1, fy - rad * 0.34, 3, rad * 0.68, "#ff9926");
        if (k < 0.72) box(fx + 1, fy - rad * 0.18, 2, rad * 0.36, "#fff5bd");
      }
    }
  }

  return {
    box, oval, line, glow, poly, label, sigil,
    skyBands, stars, mountainRange, waterSurface,
    pixelBolt, shockwave, sailboat, lighthouse, torchBrazier,
    drawCodePnj, drawNpc, drawModel,
    drawSpellahoCard, drawCleanTavern, drawTableForeground, drawPixelDragon
  };
}
