// ============================================================================
// Spellaho : INFINITY — Cinématique Pixel Art 16-Bit « Les Légendes d'Aetheria »
// ----------------------------------------------------------------------------
// 14 actes vivants, peuplés et cohérents (480 × 270 pixel-perfect) :
//   • 10 personnages officiels (6 Dieux + 4 Héros) fidèles à leurs modèles
//   • PNJs animés (4 villageois 6-frames + tavernier, clients, enfants,
//     étudiants, professeur, nobles, gardes royaux, armées, joueur de dos)
//   • Bestiaire officiel (Kraken, Tigre Zombie, Démons, Robots, Dragon Rouge)
//   • Nuages volumétriques 4-tons, palettes jour/nuit/cendre, effets météo & FX
// ============================================================================

import {
  drawCastle,
  drawVillage,
  drawCandle,
  drawTavernWall,
  drawTavernWindow,
  drawVignette
} from "./histoire-art.mjs";
import { drawSky } from "./histoire-ciel.mjs";
import { PALETTES } from "./histoire-palettes.mjs";
import {
  drawVillageScene,
  drawAcademyScene,
  drawPalaceScene,
  drawPine,
  drawBush
} from "./histoire-lieux.mjs";
import {
  DEMON,
  ROBOT,
  ORC,
  MORTVIVANT,
  CREATURE_MARINE,
  BETE_CORROMPUE
} from "./histoire-sprites.mjs";
import {
  CAST,
  GOLD,
  INK,
  ENERGY_COLS,
  ICE_CASTLE_MAT,
  castleMat,
  createPainter,
  preloadStageSprites,
  drawRenaPortraitCanvas,
  rand
} from "./world.mjs";

export { CAST, preloadStageSprites, drawRenaPortraitCanvas };

const { sin, cos, round: R, floor: F, abs, min, max, PI } = Math;

const MAT_JOUR = castleMat(PALETTES.aetheriaJour, "tuile");
const MAT_PORT = castleMat(PALETTES.aetheriaJour, "ardoise");
const MAT_CENDRE = castleMat(PALETTES.aetheriaCendre, "tuile");
const MAT_GUERRE = castleMat(PALETTES.aetheriaNuit, "tuile");

export function paint(c, a, t) {
  const P = createPainter(c, t);
  const {
    box, oval, line, glow, poly, label, sigil,
    skyBands, stars, mountainRange, waterSurface,
    pixelBolt, shockwave, sailboat, lighthouse, torchBrazier,
    drawCodePnj, drawNpc, drawModel,
    drawSpellahoCard, drawCleanTavern, drawTableForeground, drawPixelDragon
  } = P;

  c.save();
  c.imageSmoothingEnabled = false;

  // Massifs en plans successifs. Les branches restent ancrées au tronc.
  function oak(x,y,h,seed,dead=false){
    const s=h/100, trunk=dead?"#1f1629":"#352437";
    const p=(u,v)=>[x+R(u*s),y-R(v*s)];
    const wind=sin(t*1.6+seed)*2;
    poly(trunk,...p(-12,0),...p(-5,12),...p(-3,62),...p(3,60),...p(5,11),...p(13,0));
    line(...p(-3,7),...p(-2,51),dead?"#523145":"#805042",2);
    for(let i=0;i<11;i++){
      const side=i%2?1:-1, dx=side*(11+rand(i+seed)*26),dy=47+i*3.8;
      line(...p(0,dy-24),...p(dx*.68,dy-12),trunk,max(1,R(4*s)));
      line(...p(dx*.68,dy-12),...p(dx,dy+5),trunk,2);
      line(...p(dx*.68,dy-12),...p(dx*.44,dy+1),trunk);
      if(dead)continue;
      const [u,v]=p(dx+wind,dy);
      oval(u,v,22*s,14*s,"#0a3036");
      oval(u,v-4*s,19*s,11*s,"#125045");
      for(let j=0;j<12;j++){
        let xx=u+(rand(seed+i*14+j)-.5)*35*s, yy=v-(5+rand(i+j)*10)*s;
        oval(xx,yy,5*s,3*s,j%3?"#26704d":"#449553");
        box(xx,yy-3,3,1,j%2?"#b5cd70":"#73b65c");
      }
    }
  }
  function gildedTitle(x,y,text,sub,color){
    const grad=c.createLinearGradient(x-110,0,x+110,0);
    for(const [k,v] of [[0,"00"],[.2,"cb"],[.5,"fe"],[.8,"cb"],[1,"00"]])grad.addColorStop(k,"#100e23"+v);
    box(x-110,y-17,220,68,grad);
    for(const d of [-1,1]){
      for(let j=0;j<86;j++)box(x+d*(6+j),y+18,1,1,j%5===0?color:GOLD);
      line(x+d*5,y+18,x,y+14,GOLD);line(x+d*5,y+18,x,y+22,GOLD);
    }
    box(x-1,y+17,3,3,color);label(text,x,y-4,2,"#fff4d2");label(sub,x,y+28,1,color);
  }
  function atmosphere(){
    const warm=[0,1,9,10].includes(a);
    const mood=warm?"#ffbb67":a===4||a===6?"#fe6447":"#798fff";
    const g=c.createLinearGradient(0,0,0,270);
    g.addColorStop(0,mood+"12");g.addColorStop(.52,"#180c3100");g.addColorStop(1,"#070b26bb");
    box(0,0,480,270,g);
    if([1,2,4,5,6,7,8].includes(a)){
      for(let i=0;i<17;i++){
        const x=(rand(i)*680+t*(2+i%4))%680-100;
        oval(x,194+rand(i+11)*40,42+i*2,4+i%6,mood+"09");
      }
    }
    // Herbes, fleurs et pierres proches en contre-jour
    if([1,2,4,5,6,7].includes(a)&&!(a===7&&t>8.2)){
      for(let d of [-1,1])for(let i=0;i<99;i++){
        const x=240+d*(242-i), y=221+R(i*.36)+rand(i)*10;
        const green=a===1||a===2||a===7;
        box(x,y,1,271-y,green?"#091f2c":"#180f23");
        line(x,y+3,x+d*4+sin(i+t*2)*2,y-rand(i+5)*17,green?"#103935":"#311c32");
        if(i%7===0)box(x,y-5,2,2,green?"#ffcf70":"#e36a47");
      }
    }
    if([0,8,9,12].includes(a)){
      for(const d of [-1,1]){
        const x=240+d*226;
        box(x-9,0,18,270,"#100d20");
        for(let i=0;i<4;i++)box(x-8+i*4,0,1,270,i%2?"#48273a":"#2d1f37");
        for(const y of [15,25,218,224]){
          box(x-13,y,26,5,"#1d1223");box(x-12,y,24,1,"#976344");
        }
        for(let j=0;j<42;j++)box(x-d*(9+j),0,1,R(29*(1-j/42)**2),"#100d20");
      }
    }
  }
  switch (a) {
    // ========================================================================
    // ACTE I (0) — LE GRIMOIRE : Sanctuaire illuminé, Rena & grimoire vivant
    // ========================================================================
    case 0: {
      drawTavernWall(c, { x0: 0, x1: 480, y0: 0, solY: 178, teintePierre: "2" });
      // Deux hautes fenêtres nocturnes encadrées de rideaux pourpres
      drawTavernWindow(c, 34, 22, 56, 88);
      drawTavernWindow(c, 390, 22, 56, 88);
      for (const rx of [24, 88, 380, 444]) {
        box(rx, 20, 12, 92, "#3f142e");
        box(rx + 2, 20, 3, 92, "#692248");
        box(rx, 20, 12, 2, GOLD);
      }
      // Étagères de grimoires anciens entre les fenêtres et le centre
      for (const bx of [112, 326]) {
        box(bx, 58, 42, 118, "#29141b");
        box(bx + 2, 60, 38, 114, "#3d1e24");
        for (let row = 0; row < 4; row++) {
          const sy = 68 + row * 24;
          box(bx + 2, sy + 15, 38, 3, "#6b3a22");
          for (let k = 0; k < 7; k++) {
            const cols = ["#8c283d", "#3c4b8f", "#276e5a", "#a36c2a", "#5c3382"];
            const bh = 10 + ((k * 3 + row) % 5);
            box(bx + 4 + k * 5, sy + 15 - bh, 4, bh, cols[(k + row) % cols.length]);
            box(bx + 4 + k * 5, sy + 17 - bh, 4, 1, GOLD);
          }
        }
      }
      box(0, 0, 480, 11, "#180c24");
      box(0, 0, 480, 180, "#12082266");

      // Halo cosmique & sigil runique derrière Rena
      glow(240, 112, 124, "#8f4de666");
      sigil(240, 108, 66, "#ffd98066", 0.2);

      // Rena (modèle officiel fidèle) derrière la table du Grimoire
      drawModel(2, 240, 218, 183, { dir: 1, shadow: false, aura: false, floatAmp: 1.8 });

      // Table du sanctuaire + candélabres + grimoire ouvert au premier plan
      drawTableForeground(176);
      drawCandle(c, 72, 188, t, 2);
      glow(72, 158, 46, "#ffa33280");
      drawCandle(c, 408, 188, t, 2);
      glow(408, 158, 46, "#ffa33280");

      // Grimoire relié cuir & or qui tourne ses pages enchantées
      const bx = 240, by = 172;
      box(bx - 76, by + 33, 152, 8, "#2a1218");
      box(bx - 74, by + 31, 148, 5, "#6b2b28");
      box(bx - 74, by + 31, 148, 1, GOLD);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 68; j++) {
          const lift = 6 * sin((PI * j) / 68);
          const px = bx + side * j;
          const py = by - lift;
          box(px, py, 1, 34, "#c98648");
          box(px, py, 1, 30, "#fff0c4");
          if (j > 8 && j < 60 && j % 3 === 0) {
            for (let row = 1; row <= 4; row++) box(px, py + row * 5 + 2, 1, 1, "#9a6c48");
          }
        }
      }
      const pageW = 64 * cos(t * 1.45);
      const pAbs = abs(pageW);
      if (pAbs > 2) {
        const sgn = pageW >= 0 ? 1 : -1;
        for (let j = 0; j < pAbs; j++) {
          const lift = 9 * sin((PI * j) / pAbs);
          box(bx + sgn * j, by - lift, 1, 30, "#fff8e0");
        }
      }
      glow(240, 174, 68, "#ffd97480");
      for (let i = 0; i < 28; i++) {
        const age = (t * 0.45 + rand(i * 3)) % 1;
        box(240 + sin(t * 1.6 + i * 2) * (16 + age * 52), 178 - age * 118, 2, 2, ENERGY_COLS[i % 5]);
      }
      break;
    }

    // ========================================================================
    // ACTE II (1) — AETHERIA : Royaume ensoleillé, château doré & village vivant
    // ========================================================================
    case 1: {
      skyBands(PALETTES.aetheriaJour.ciel, 198);
      glow(372, 62, 92, "#fff3b888");
      oval(372, 62, 21, 21, "#fffbe0");
      // Nuages volumétriques 4-tons (histoire-ciel.mjs)
      drawSky(c, { largeur: 480, hauteur: 170, camera: t * 8, temps: t, ambiance: "jour", trouee: 240, densite: 0.72 });

      // 3 chaînes de montagnes avec perspective atmosphérique (palettes officielles)
      mountainRange(162, 38, "#cfd8ea", "#b0bfd8", "#ffffff", 1.2, t * 1.0);
      mountainRange(178, 30, "#6882a6", "#465e82", "#eef5ff", 4.7, t * 2.0);
      mountainRange(194, 22, "#4b7542", "#30522e", null, 8.1, t * 3.4);

      // Prairie ensoleillée + fleurs + rivière miroitante au premier plan
      box(0, 188, 480, 32, "#357533");
      box(0, 191, 480, 4, "#6eb54a");
      waterSurface(214, 270, ["#40a4d4", "#2a82b8", "#1d6096", "#144270"], 372, "#a8eeff");

      // Château d'Aetheria en pierre calcaire chaude (PALETTES.aetheriaJour) FIXE sur sa colline
      oval(240, 196, 134, 14, "#40803a");
      drawCastle(c, { x: 140, base: 194, mat: MAT_JOUR, temps: t, ruine: 0 });
      drawVillage(c, { x0: -10, x1: 146, base: 204, temps: t, graine: 31 });
      drawVillage(c, { x0: 334, x1: 492, base: 204, temps: t, graine: 77 });

      // Voilier paisible glissant sur la rivière
      sailboat(((t * 14 + 340) % 540) - 30, 232, 0.9, -1);

      // PNJs pur code se promenant paisiblement sur la berge d'Aetheria
      drawCodePnj("voyageuse", ((t * 16 + 44) % 165) + 18, 213, 38, { dir: 1, mode: "walk", speed: 6.5 });
      drawCodePnj("elfe", 376 + sin(t * 0.55) * 28, 213, 38, { dir: cos(t * 0.55) >= 0 ? 1 : -1, mode: "walk", speed: 6.0, phase: 2 });

      // Volée d'oiseaux dans le ciel
      for (let i = 0; i < 8; i++) {
        const bx = ((t * 19 + i * 42) % 520) - 20;
        const by = 62 + (i % 3) * 12 + sin(t * 2 + i) * 3;
        const wing = R(sin(t * 9 + i) * 2);
        line(bx - 4, by + wing, bx, by, "#243554", 1);
        line(bx, by, bx + 4, by + wing, "#243554", 1);
      }

      // Titre monumental AETHERIA à t > 1.8 s
      if (t > 1.8) {
        const aTitle = min(1, (t - 1.8) / 1.1);
        c.save();
        c.globalAlpha = aTitle;
        glow(240, 48, 126, "#14102875");
        label("AETHERIA", 240, 29, 4, "#fff8dc");
        box(134, 59, 212, 2, GOLD);
        box(130, 58, 4, 4, GOLD);
        box(346, 58, 4, 4, GOLD);
        label("LES LEGENDES D'AETHERIA", 240, 67, 1, "#ffe6a6");
        c.restore();
      }
      break;
    }

    // ========================================================================
    // ACTE III (2) — LES ROYAUMES : Port animé, Citadelle de Glace, Forêt vivante
    // ========================================================================
    case 2: {
      if (t < 5.5) {
        // Biome 1 : Cités côtières de Gronnak (phare, voiliers, quai & villageois)
        skyBands(PALETTES.aetheriaJour.ciel, 168);
        glow(84, 50, 74, "#fff4c088");
        oval(84, 50, 18, 18, "#fffbe0");
        drawSky(c, { largeur: 480, hauteur: 150, camera: t * 10, temps: t, ambiance: "midi", densite: 0.65 });
        mountainRange(162, 26, "#9ab2cf", "#768eb0", null, 3.1, t * 1.8);

        waterSurface(164, 270, ["#399ec9", "#247cb0", "#185a8c", "#113e69"], 84, "#a6eeff");

        // Falaise portuaire, cité & phare
        poly("#998874", 224, 186, 252, 152, 480, 148, 480, 212, 236, 212);
        poly("#695b4e", 224, 186, 252, 152, 282, 184, 256, 210);
        drawCastle(c, { x: 280, base: 158, echelle: 0.86, mat: MAT_PORT, temps: t });
        drawVillage(c, { x0: 254, x1: 478, base: 180, temps: t, graine: 55 });
        lighthouse(248, 160);

        // Quai en bois + voyageuse & elfe pur code marchant sur le port
        box(188, 186, 134, 6, "#7a4a2a");
        box(188, 186, 134, 2, "#b57a4c");
        for (let px = 194; px <= 314; px += 20) box(px, 192, 4, 18, "#4a2816");
        drawCodePnj("voyageuse", 232 + sin(t * 0.85) * 32, 187, 40, {
          dir: cos(t * 0.85) >= 0 ? 1 : -1,
          mode: "walk",
          speed: 6.8,
          lanternGlow: true
        });
        drawCodePnj("garde", 302, 187, 42, { dir: -1, mode: "idle", phase: 1 });

        // 3 voiliers naviguant dans la baie
        sailboat(56 + t * 8, 194, 0.85, 1);
        sailboat(154 - t * 6, 214, 1.05, -1);
        sailboat(348 + t * 5, 236, 1.2, 1);

        // Mouettes
        for (let i = 0; i < 6; i++) {
          const mx = ((t * 22 + i * 74) % 520) - 20;
          const my = 46 + (i % 3) * 15 + sin(t * 3 + i) * 3;
          const w = R(sin(t * 10 + i) * 2);
          line(mx - 4, my + w, mx, my, "#f2f8ff", 1);
          line(mx, my, mx + 4, my + w, "#f2f8ff", 1);
        }
      } else if (t < 10.5) {
        // Biome 2 : Forteresse dans les neiges + gardes patrouillant
        const lt = t - 5.5;
        skyBands(["#182a4d", "#34527e", "#6d92ba", "#c8dff2"], 178);
        drawSky(c, { largeur: 480, hauteur: 140, camera: lt * 12, temps: t, ambiance: "jour", densite: 0.55 });
        mountainRange(166, 56, "#8fa8c9", "#5f789c", "#ffffff", 2.4, lt * 1.4);
        mountainRange(184, 34, "#5d769b", "#3e557a", "#eef6ff", 6.2, lt * 2.8);

        // Plateau enneigé & sentier glacé
        box(0, 178, 480, 92, "#dcebf7");
        box(0, 178, 480, 4, "#ffffff");
        for (let y = 192; y < 270; y += 11) box(0, y, 480, 3, "#bdd3e8");
        drawCastle(c, { x: 144, base: 184, echelle: 0.94, mat: ICE_CASTLE_MAT, temps: t });

        // Gardes royaux pur code + voyageuse avançant dans la neige lanterne allumée
        drawCodePnj("garde", 184, 200, 42, { dir: 1, mode: "idle", phase: 0 });
        drawCodePnj("garde", 296, 200, 42, { dir: -1, mode: "idle", phase: 2 });
        drawCodePnj("voyageuse", 142 + lt * 22, 214, 46, { dir: 1, mode: "walk", speed: 6.5, lanternGlow: true });

        for (let i = 0; i < 10; i++) {
          const px = i * 54 - 12;
          if (px > 136 && px < 332) continue;
          drawPine(c, px, 206 + (i % 3) * 10, 56 + (i % 3) * 14, i + 10);
          oval(px, 160 + (i % 3) * 6, 8, 3, "#ffffff");
        }
        // Flocons 2 profondeurs
        for (let i = 0; i < 155; i++) {
          const sx = (rand(i * 5) * 480 + sin(t * 1.9 + i) * 12 + 480) % 480;
          const sy = (rand(i * 9) * 270 + t * (28 + (i % 3) * 15)) % 270;
          box(sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 ? "#ffffff" : "#cce8ff");
        }
      } else {
        // Biome 3 : Forêts mystérieuses et route des serments (caravane 6-frames!)
        const lt = t - 10.5;
        skyBands(["#112e38", "#1e5654", "#468d6a", "#bce2a0"], 172);
        for (let i = 0; i < 5; i++) {
          c.save();
          c.globalAlpha = 0.14;
          poly("#fff5ba", 30 + i * 95, 0, 72 + i * 95, 0, 134 + i * 95, 215, 86 + i * 95, 215);
          c.restore();
        }
        mountainRange(172, 24, "#245440", "#173b2e", null, 9.3, lt * 2);
        box(0, 170, 480, 100, "#1c4a33");
        // Route de terre sinueuse bordée de pierres
        for (let y = 172; y < 270; y++) {
          const k = (y - 172) / 98;
          const cx = 240 + sin(k * 2.5) * 14;
          const half = R(18 + k * 84);
          box(cx - half, y, half * 2, 1, y % 5 === 0 ? "#8a5c3c" : "#aa784e");
        }
        for (let i = 0; i < 8; i++) {
          const tx = i < 4 ? 14 + i * 44 : 298 + (i - 4) * 46;
          oak(tx, 198 + (i % 2) * 14, 74 + (i % 3) * 18, i + 20);
          drawBush(c, tx + 14, 206 + (i % 2) * 10, 9, i + 7);
        }
        // Voyageuse et elfe forestier pur code marchant sur la route
        drawCodePnj("elfe", 214 + lt * 20, 216, 48, { dir: 1, mode: "walk", speed: 6.6, phase: 2 });
        drawCodePnj("voyageuse", 174 + lt * 20, 218, 50, { dir: 1, mode: "walk", speed: 7.0, lanternGlow: true });

        for (let i = 0; i < 34; i++) {
          const lx = rand(i * 3) * 480 + sin(t * 1.4 + i) * 8;
          const ly = 60 + rand(i * 7) * 160 + cos(t * 1.8 + i) * 6;
          box(lx, ly, 2, 2, i % 3 === 0 ? "#8cffba" : "#fff39c");
        }
      }
      break;
    }

    // ========================================================================
    // ACTE IV (3) — LES SIX PUISSANCES : Grand Temple Céleste & 6 Dieux
    // ========================================================================
    case 3: {
      const storm = t >= 12.0;
      skyBands(
        storm ? ["#0a0416", "#2c0d3d", "#63193b", "#a33138"] : ["#080a22", "#1a1c4d", "#3c2b72", "#7c5496"],
        270
      );
      stars(170, 190, storm ? 0.45 : 0.95);
      drawSky(c, { largeur: 480, hauteur: 170, camera: t * 8, temps: t, ambiance: storm ? "orage" : "nuit", densite: 0.7 });

      // Colonnade de marbre céleste à l'arrière-plan
      for (const cx of [38, 96, 366, 424]) {
        box(cx, 54, 16, 152, storm ? "#352242" : "#443a66");
        box(cx + 2, 54, 4, 152, storm ? "#563868" : "#70629c");
        box(cx - 4, 50, 24, 6, storm ? "#6e4670" : "#9c8ec4");
        box(cx - 4, 198, 24, 6, storm ? "#4d3154" : "#6b5f94");
      }

      // Grand autel céleste en marbre & or
      oval(240, 214, 194, 24, "#201538");
      oval(240, 210, 184, 19, "#4d3f6b");
      oval(240, 207, 172, 15, "#776599");
      sigil(240, 207, 88, storm ? "#ff5e6c99" : "#ffd98077", storm ? 0.58 : 0.24);

      const pair = min(2, F(t / 6)) * 2;
      const localT = t - pair * 3;
      const appear = min(1, localT / 0.8);

      for (const side of [-1, 1]) {
        const id = pair + (side === 1 ? 1 : 0);
        const gx = 240 + side * (114 - (1 - appear) * 28);
        drawModel(id, gx, 210, 156, {
          dir: id===5?1:-side,
          aura: true,
          floatAmp: 3.4,
          hit: storm ? 0.24 + 0.16 * sin(t * 4) : 0
        });
        box(gx - 58, 16, 116, 26, "#0c071bd4");
        box(gx - 58, 16, 116, 1, CAST[id].magic);
        box(gx - 58, 41, 116, 1, GOLD);
        label(CAST[id].name, gx, 21, 2, GOLD);
        label(CAST[id].sub, gx, 33, 1, "#d8cde8");
      }

      if (storm) {
        glow(240, 118, 60 + 20 * sin(t * 8), "#ff624866");
        if (sin(t * 11) > 0.12) {
          pixelBolt(148, 118, 332, 118, "#ffd97a", 31);
          pixelBolt(240, 22, 240, 194, "#ff5e7e", 53);
        }
      }
      break;
    }

    // ========================================================================
    // ACTE V (4) — LA GUERRE DES DIEUX : Cataclysme + armées + villageois en fuite
    // ========================================================================
    case 4: {
      skyBands(["#0c0416", "#420e2a", "#922330", "#ea6e2c"], 196);
      drawSky(c, { largeur: 480, hauteur: 140, camera: t * 14, temps: t, ambiance: "orage", densite: 0.7 });
      // Éclipse solaire ardente
      glow(240, 62, 74, "#ff683099");
      oval(240, 62, 24, 24, "#ffda78");
      oval(240, 62, 20, 20, "#0e0516");

      mountainRange(194, 28, "#2b1024", "#170714", null, 5.2, 0);
      drawCastle(c, { x: 150, base: 196, echelle: 0.9, mat: MAT_GUERRE, temps: t, ruine: 0.65 });
      box(0, 194, 480, 76, "#180b1a");

      const phase = t < 9.4 ? 0 : t < 12.6 ? 1 : 2;
      const pairIds = phase === 0 ? [4, 5] : phase === 1 ? [0, 1] : [2, 3];
      const pulse = Math.pow(max(0, sin(t * 3.6)), 3);
      const centerX = 240 + 22 * sin(t * 2.2);

      if (phase === 0) {
        // Brasier d'Ulgod + lave à gauche
        for (let i = 0; i < 46; i++) {
          const fx = rand(i * 3) * 222;
          const fh = 18 + rand(i * 7) * 48;
          const fy = 198 - ((t * 60 + i * 19) % fh);
          poly("#c92d1e", fx - 7, 202, fx + sin(t * 6 + i) * 3, fy, fx + 7, 202);
          poly("#ff9d28", fx - 4, 202, fx + sin(t * 6 + i) * 2, fy + 6, fx + 4, 202);
        }
        // Tsunami géant d'Umi jusqu'en bas
        const surge = min(1, t * 0.72) * (0.85 + 0.15 * sin(t * 2.6));
        for (let x = 0; x < 480; x++) {
          const k = max(0,(x-170)/310);
          const crest = 222 - surge * (110 * sin(k * PI * 0.86)) + sin(x * 0.08 + t * 5) * 4;
          box(x, crest, 1, 270 - crest, "#15548a");
          box(x, crest, 1, 4, "#e6ffff");
          box(x, crest + 4, 1, 9, "#4ad2f5");
          box(x, crest + 13, 1, 12, "#2285bd");
          for(let j=0;j<5;j++){
            const ripple=crest+10+j*14+sin(x*.057+t*3+j)*6;
            box(x,ripple,1,3,j%2?"#1f679d":"#48d2e999");
          }
          if(x%4===0)box(x,crest-2-rand(x)*8,2,2,"#bffaff");
          if(x<205)box(x,crest+rand(x)*38,2,2,"#ffaf58");
        }
        // La voyageuse fuyant le cataclysme divin sur la berge
        drawCodePnj("voyageuse", ((t * 36 + 34) % 205), 216, 40, { dir: 1, mode: "walk", speed: 10.5, lanternGlow: true });
        drawCodePnj("elfe", ((t * 34 + 98) % 205), 217, 40, { dir: 1, mode: "walk", speed: 10.5, phase: 2 });
      } else if (phase === 1) {
        // Piliers de lumière d'Aldia vs lames d'ombre de Nilith
        for (let i = 0; i < 3; i++) {
          c.save();
          c.globalAlpha = 0.2;
          box(24 + i * 56, 0, 26, 204, "#fff2a8");
          c.restore();
        }
        glow(120, 125, 114, "#ffe47855");
        glow(360, 125, 114, "#d4336655");
      } else {
        // Forêt jaillissante de Rena vs vague mortelle de Bhaal
        const rot = min(440, max(0, (t - 13.6) * 140));
        for (let i = 0; i < 8; i++) {
          const tx = 24 + i * 60;
          const grow = min(1, max(0, (t - 12.6) * 1.4 - i * 0.07));
          if (grow <= 0.05) continue;
          const dead = tx > 480 - rot;
          const hTree = R(grow * 98);
          oak(tx,204,hTree,i+34,dead);
        }
      }

      for (const side of [-1, 1]) {
        const id = pairIds[side === -1 ? 0 : 1];
        const gx = 240 + side * (134 - pulse * 14);
        drawModel(id, gx, 198, 124, {
          dir: id===5?1:-side,
          aura: true,
          floatAmp: 3,
          hit: 0.35 + 0.45 * pulse,
          flash: pulse > 0.72 ? 0.55 : 0
        });
        label(CAST[id].name, gx, 18, 2, CAST[id].magic);

        const beamStart = gx - side * 26;
        for (let j = 0; j < 46; j++) {
          const f = ((j / 46) + t * 1.55) % 1;
          const bx = beamStart + (centerX - beamStart) * f;
          const by = 114 + sin(f * 12 + t * 8) * 7 + (rand(j) - 0.5) * 8;
          box(bx, by, 5, 4, CAST[id].magic);
          box(bx + 1, by + 1, 2, 2, "#ffffff");
        }
      }

      glow(centerX, 114, 38 + pulse * 52, "#fff4c2cc");
      shockwave(centerX, 114, 16 + ((t * 60) % 52), GOLD, 0.55);
      sigil(centerX, 114, 15 + pulse * 18, GOLD, 0.95);
      if (pulse > 0.42) pixelBolt(centerX - 52, 114, centerX + 52, 114, GOLD, 41);
      break;
    }

    // ========================================================================
    // ACTE VI (5) — LES CENDRES : Ruines calcinées (palette Cendre), failles & survivants
    // ========================================================================
    case 5: {
      skyBands(PALETTES.aetheriaCendre.ciel, 188);
      drawSky(c, { largeur: 480, hauteur: 155, camera: t * 5, temps: t, ambiance: "cendre", densite: 0.8 });
      mountainRange(186, 36, "#51504f", "#383736", "#aaa49e", 3.8, 0);

      // Château véritablement calciné en palette Cendre
      drawCastle(c, { x: 146, base: 188, echelle: 0.95, mat: MAT_CENDRE, temps: t, ruine: 0.92 });
      drawVillage(c, { x0: -10, x1: 142, base: 196, temps: t, graine: 19 });
      drawVillage(c, { x0: 342, x1: 492, base: 196, temps: t, graine: 63 });
      box(0, 110, 480, 88, "#1e181855");

      // Panaches de fumée noire
      for (let i = 0; i < 6; i++) {
        const sx = 54 + i * 74;
        for (let k = 0; k < 6; k++) {
          const age = (t * 0.24 + k / 6 + i * 0.15) % 1;
          c.save();
          c.globalAlpha = (1 - age) * 0.34;
          oval(sx + sin(t + k + i) * (6 + age * 14), 178 - age * 88, 6 + age * 15, 4 + age * 8, "#2b2525");
          c.restore();
        }
      }

      // Sol calciné + fissures de magie divine incrustées dans la roche
      box(0, 194, 480, 76, "#221e21");
      box(0, 194, 480, 3, "#453b3a");
      const cracks = [
        [68, 200, 116, 224, 152, 262, "#c86cff"],
        [236, 198, 214, 228, 250, 265, "#ff7d38"],
        [365, 200, 400, 226, 372, 264, "#52d6ff"]
      ];
      for (const [x1, y1, x2, y2, x3, y3, col] of cracks) {
        const pulse = 0.65 + 0.35 * sin(t * 2.5 + x1);
        glow(x2, y2, 28 * pulse, col + "55");
        line(x1, y1, x2, y2, col, 2);
        line(x2, y2, x3, y3, col, 2);
        line(x1, y1, x2, y2, "#fff5e0", 1);
      }

      // La voyageuse avançant prudemment dans les cendres, lanterne allumée
      drawCodePnj("voyageuse", 86 + t * 8, 212, 46, { dir: 1, mode: "walk", speed: 4.8, lanternGlow: true });

      // Pluie de cendres et braises
      for (let i = 0; i < 72; i++) {
        const ax = (rand(i * 3) * 480 + t * 9 + sin(t + i) * 6) % 480;
        const ay = (rand(i * 7) * 270 + t * 18) % 270;
        box(ax, ay, i % 5 === 0 ? 2 : 1, 2, i % 6 === 0 ? "#ff8838" : "#afa6a0");
      }
      break;
    }

    // ========================================================================
    // ACTE VII (6) — LE BESTIAIRE : Kraken, Tigre Zombie, Démons & Dragon Rouge
    // ========================================================================
    case 6: {
      skyBands(["#090412", "#260b2c", "#5e1532", "#a8332c"], 194);
      glow(364, 68, 78, "#ff483844");
      oval(364, 68, 20, 20, "#ff9970");
      mountainRange(194, 42, "#241126", "#130816", null, 7.1, t * 2);
      drawCastle(c, { x: 40, base: 196, echelle: 0.72, mat: MAT_CENDRE, temps: t, ruine: 0.85 });
      box(0, 194, 480, 76, "#170c1b");
      box(0, 194, 480, 2, "#4a2038");

      if (t < 4.7) {
        // Failles violettes d'où surgissent les créatures 16-bit 100 % détourées !
        const rise = min(1, t / 1.4);
        const rifts = [
          [76, "#38c8ff"],
          [164, "#ff5c42"],
          [246, "#c466ff"],
          [330, "#ffd476"],
          [408, "#ff4872"]
        ];
        for (const [rx, col] of rifts) {
          glow(rx, 184, 42, col + "55");
          oval(rx, 198, 22 * rise, 5, col);
          oval(rx, 198, 14 * rise, 3, "#120820");
        }
        drawNpc(CREATURE_MARINE, 76, 206 + (1 - rise) * 32, { scale: 2.3, phase: 0 });
        drawNpc(ORC, 164, 208 + (1 - rise) * 28, { scale: 2.2, step: 0.7, phase: 1 });
        drawNpc(DEMON, 246, 204 + (1 - rise) * 34, { scale: 2.7, phase: 2 });
        drawNpc(ROBOT, 330, 206 + (1 - rise) * 28, { scale: 2.4, mirror: true, phase: 3 });
        drawNpc(BETE_CORROMPUE, 408, 208 + (1 - rise) * 30, { scale: 2.3, mirror: true, step: 0.6, phase: 4 });

        if (sin(t * 9) > 0.35) pixelBolt(246, 18, 246, 182, "#cc7dff", 61);
      } else {
        // Grand Dragon Rouge 16-bit crachant son feu au-dessus des ruines
        const dt = t - 4.7;
        drawPixelDragon(340-dt*11,102+sin(t*2.1)*7);
        const fire=min(1,max(0,(dt-1.6)*.65));
        if(fire){
          glow(95,163,82,"#ff6d2455");
          for(let i=0;i<44;i++){
            const x=46+rand(i)*100,age=(i*.382+t*.82)%1,y=186-age*64*fire;
            box(x+sin(i+t*2)*4,y,2,4,age<.5?"#ff922e":"#ffe39a");
            oval(x+sin(i+t*3)*2,181-age*23*fire,4*(1-age),7*(1-age),age<.48?"#ffc04a":"#fb4a1f");
          }
        }
      }

      for (let i = 0; i < 60; i++) {
        const ex = (rand(i * 4) * 480 + sin(t * 2 + i) * 8 + 480) % 480;
        const ey = 270 - ((i * 29 + t * 34) % 270);
        box(ex, ey, 2, 2, i % 2 ? "#ff6838" : GOLD);
      }
      break;
    }

    // ========================================================================
    // ACTE VIII (7) — LES QUATRE HÉROS : 5 tableaux vivants + PNJs dédiés
    // ========================================================================
    case 7: {
      const heroId = t < 3.8 ? null : t < 8.2 ? 6 : t < 12.6 ? 7 : t < 16.9 ? 8 : 9;

      if (heroId === null) {
        skyBands(PALETTES.aetheriaCouchant.ciel, 188);
        drawSky(c, { largeur: 480, hauteur: 150, camera: t * 10, temps: t, ambiance: "couchant", densite: 0.6 });
        glow(240, 174, 148, "#ffd07a88");
        mountainRange(186, 30, "#4c3c6b", "#31264c", null, 2.3, 0);
        box(0, 188, 480, 82, "#241c33");
        box(0, 188, 480, 4, "#594868");
        for (let i = 0; i < 4; i++) {
          drawModel(6 + i, 96 + i * 94 + min(18, t * 5), 206, 88, { dir: 1, step: 0.78, aura: false });
        }
      } else if (heroId === 6) {
        // MARINÉHOTE : Clairière enchantée + elfes émerveillés + fleurs éclosant
        const lt = t - 3.8;
        skyBands(["#0e2b2b", "#1c5446", "#3b8c60", "#9ee09c"], 184);
        for (let i = 0; i < 5; i++) {
          c.save();
          c.globalAlpha = 0.16;
          poly("#fff5ba", 24 + i * 98, 0, 68 + i * 98, 0, 132 + i * 98, 215, 82 + i * 98, 215);
          c.restore();
        }
        box(0, 182, 480, 88, "#153d2e");
        box(0, 182, 480, 4, "#3b8a54");
        for (let i = 0; i < 6; i++) oak(22 + i * 92, 198, 86 + (i % 2) * 20, i + 40);
        // La voyageuse & un elfe pur code contemplant la magie de Marinéhote
        drawCodePnj("elfe", 68, 206, 48, { dir: 1, mode: "idle", phase: 2 });
        drawCodePnj("voyageuse", 118, 208, 52, { dir: 1, mode: "idle", lanternGlow: true, emote: "spark" });
        for (let i = 0; i < 12; i++) {
          const fx = 16 + i * 41;
          const hFl = R(min(1, lt / 1.8) * (24 + (i % 3) * 14));
          line(fx, 240, fx, 240 - hFl, "#58c468", 2);
          oval(fx, 240 - hFl, 4, 4, i % 2 ? "#ff9488" : "#ffe078");
          box(fx - 1, 239 - hFl, 2, 2, "#fff8d8");
        }
        for (let i = 0; i < 48; i++) {
          box(rand(i * 5) * 480 + sin(t * 1.6 + i) * 8, 48 + rand(i * 9) * 170 + cos(t * 2 + i) * 5, 2, 2, "#fff799");
        }
      } else if (heroId === 7) {
        // CONNOR : Salle du Trône assombrie + Gardes Royaux + bannières pourpres
        drawPalaceScene(c, { W: 480, H: 270, temps: t });
        box(0, 0, 480, 270, "#14092890");
        for (const bx of [36, 418]) {
          for (let i = 0; i < 118; i++) box(bx + sin(i * 0.06 + t * 2.2) * 3, i, 24, 1, "#8c1732");
          box(bx + 10, 26, 4, 48, GOLD);
          sigil(bx + 12, 54, 9, GOLD, 0.4);
        }
        drawCodePnj("garde", 98, 208, 54, { dir: 1, mode: "idle", emote: "!" });
        drawCodePnj("garde", 174, 204, 50, { dir: 1, mode: "idle", phase: 2 });
      } else if (heroId === 8) {
        // DAEMON : Cimetière lunaire + morts-vivants + éclairs sur le bras bionique
        skyBands(["#07091c", "#131838", "#232a54", "#3c4374"], 186);
        stars(95, 140, 0.85);
        glow(128, 56, 62, "#b8d6ff55");
        oval(128, 56, 20, 20, "#eef6ff");
        mountainRange(186, 24, "#1a1f3c", "#11152b", null, 6.4, 0);
        box(0, 184, 480, 86, "#141626");
        box(0, 184, 480, 3, "#363c5e");
        for (let x = 8; x < 480; x += 14) {
          box(x, 158, 2, 28, "#0e0f1c");
          box(x - 1, 156, 4, 2, "#2a304a");
        }
        box(0, 166, 480, 2, "#0e0f1c");
        for (let i = 0; i < 11; i++) {
          const gx = 18 + i * 44 + (i % 2) * 6;
          const gh = 22 + (i % 3) * 8;
          const gy = 204 - gh + (i % 2) * 8;
          box(gx, gy, 14, gh + 18, "#292d44");
          oval(gx + 7, gy, 7, 5, "#292d44");
          box(gx + 6, gy + 5, 2, 9, "#606a8a");
          box(gx + 3, gy + 8, 8, 2, "#606a8a");
          const sy = gy - ((i * 27 + t * 26) % 74);
          glow(gx + 7, sy, 8, "#62d4ff55");
          box(gx + 6, sy, 2, 3, "#d6f7ff");
        }
        // Silhouettes de morts-vivants défiées par Daemon + éclair du ciel
        drawNpc(MORTVIVANT, 82, 208, { scale: 1.7, step: 0.6, phase: 0 });
        drawNpc(MORTVIVANT, 158, 212, { scale: 1.8, step: 0.5, phase: 2 });
        if (sin(t * 7) > 0.55) pixelBolt(312, 0, 316, 118, "#52d6ff", 29);
      } else if (heroId === 9) {
        // DYKLANNE : Taverne chaleureuse + tavernier derrière le bar + voyageuse !
        drawCleanTavern({
          showBar: true,
          showFireplace: true,
          behindBar: () => drawCodePnj("tavernier", 216, 162, 50, { dir: 1, mode: "idle" })
        });
        drawCodePnj("voyageuse", 148, 208, 58, { dir: 1, mode: "idle", lanternGlow: true, emote: "spark" });
        for (let i = 0; i < 20; i++) {
          box(400 + sin(i + t * 2) * 18, 160 - ((i * 13 + t * 24) % 74), 2, 2, GOLD);
        }
      }

      if (heroId !== null) {
        const meta = CAST[heroId];
        glow(338, 128, 112, meta.glow + "55");
        drawModel(heroId, 345, 222, 194, {
          dir: heroId >= 8 ? 1 : -1,
          aura: false,
          hit: heroId === 7 || heroId === 8 ? max(0, sin(t * 3.4) * 0.45) : 0
        });
        gildedTitle(127,90,meta.name,meta.sub,meta.magic);
      }
      break;
    }

    // ========================================================================
    // ACTE IX (8) — NAISSANCE DES LÉGENDES : Duel Connor vs Daemon → 4 Cartes
    // ========================================================================
    case 8: {
      skyBands(["#0c0b24", "#241d4a", "#4e3368", "#8a5274"], 190);
      stars(115, 130, 0.85);
      drawSky(c, { largeur: 480, hauteur: 130, camera: t * 6, temps: t, ambiance: "nuit", densite: 0.45 });
      mountainRange(190, 28, "#33264c", "#1f1733", null, 4.4, 0);

      // Colonnes antiques sculptées + braseros enflammés
      for (const [px, ph, brazier] of [[24, 114, false], [88, 86, true], [374, 86, true], [438, 114, false]]) {
        const topY = 192 - ph;
        box(px, topY, 18, ph, "#362d4d");
        box(px + 2, topY, 4, ph, "#594c73");
        box(px + 9, topY, 2, ph, "#473c60");
        box(px + 15, topY, 3, ph, "#231c35");
        for (let y = topY + 14; y < 188; y += 16) {
          box(px, y, 18, 1, "#211a33");
          box(px + 2, y + 1, 6, 1, "#665882");
        }
        box(px - 4, topY, 26, 5, "#675a84");
        box(px - 3, topY, 24, 1, "#8c7da8");
        box(px - 4, 187, 26, 5, "#4c4066");
        if (brazier) torchBrazier(px + 9, topY - 4, true);
      }

      // Dalles d'arène en perspective
      box(0, 190, 480, 80, "#1d162a");
      box(0, 190, 480, 3, "#5a4a72");
      for (let row = 0; row < 6; row++) {
        const y = 196 + row * 12;
        box(0, y, 480, 1, "#2f2442");
        const stepW = 36 + row * 10;
        for (let x = (row % 2) * 18; x < 480; x += stepW) box(x, y, 1, 12, "#2a203b");
      }

      // Chorégraphie de duel intense (approche + 3 assauts + ondes de choc)
      const approach = min(1, t / 2.4);
      const cycle = max(0, t - 2.4) % 3.0;
      const beat = (p, w) => max(0, 1 - abs(cycle - p) / w);
      const atkConnor = approach < 1 ? 0 : beat(0.8, 0.44);
      const atkDaemon = approach < 1 ? 0 : beat(2.0, 0.44);
      const running = approach < 1 ? 1 : 0;

      const xL = 54 + approach * 118 + atkConnor * 24 - atkDaemon * 10;
      const xR = 426 - approach * 118 - atkDaemon * 24 + atkConnor * 10;
      const clash = approach < 1 ? 0 : max(beat(0.8, 0.18), beat(2.0, 0.18));

      drawModel(7, xL, 206, 126, {
        dir: 1,
        step: running,
        hit: max(atkConnor, atkDaemon * 0.45),
        dodge: atkDaemon * 0.35,
        flash: clash * 0.32
      });
      drawModel(8, xR, 206, 126, {
        dir: 1,
        step: running,
        hit: max(atkDaemon, atkConnor * 0.45),
        dodge: atkConnor * 0.35,
        flash: clash * 0.32
      });

      if (clash > 0.05) {
        const cx = (xL + xR) * 0.5 + 13*atkConnor - 19*atkDaemon;
        glow(cx, 134, 74 * clash, "#fff4ccdd");
        shockwave(cx, 134, (1 - clash) * 58 + 18, "#ff6654", clash);
        shockwave(cx, 134, (1 - clash) * 40 + 12, "#52d6ff", clash);
        sigil(cx, 134, 24 * clash, GOLD, 1.6);
        for (let i = 0; i < 22; i++) {
          const ang = (i * PI * 2) / 22 + t;
          const len = (24 + (i % 4) * 14) * clash;
          line(cx, 134, cx + cos(ang) * len, 134 + sin(ang) * len, i % 2 ? "#ff4d64" : "#52d6ff", 2);
        }
      }

      if (t > 9.0) {
        const k = min(1, (t - 9.0) / 1.8);
        c.save();
        c.globalAlpha = k;
        box(0, 0, 480, 270, "#0c081ed6");
        sigil(240, 120, 92, "#ffd47644", 0.25);
        for (let j = 0; j < 4; j++) {
          const slide = max(0, 1 - (t - (9.3 + j * 0.35)) * 1.4);
          const cy = 114 + slide * slide * 130 + sin(t * 2.2 + j) * 4;
          drawSpellahoCard(84 + j * 104, cy, 6 + j, 1.18, true);
        }
        c.restore();
      }
      break;
    }

    // ========================================================================
    // ACTE X (9) — LA TAVERNE : Ambiance chaleureuse, foule, Dyklanne vs Connor
    // ========================================================================
    case 9: {
      drawCleanTavern({
        showBar: true,
        showFireplace: true,
        behindBar: () => drawCodePnj("tavernier", 204, 160, 48, { dir: 1, mode: "idle" })
      });
      // La voyageuse & l'elfe observent la partie de Spellaho entre Dyklanne et Connor !
      drawCodePnj("voyageuse", 232, 186, 58, { dir: -1, mode: "idle", lanternGlow: true, emote: "card" });
      drawCodePnj("elfe", 280, 186, 56, { dir: -1, mode: "idle", phase: 2, emote: "!" });

      // Dyklanne & Connor face à face autour de la table
      drawModel(9, 108, 212, 128, { dir: 1, shadow: false, aura: false });
      drawModel(7, 362, 212, 134, { dir: -1, shadow: false, aura: false });

      drawTableForeground(176);
      drawCandle(c, 36, 188, t, 2);
      glow(36, 160, 42, "#ffa33280");
      drawCandle(c, 444, 188, t, 2);
      glow(444, 160, 42, "#ffa33280");

      // 4 cartes Spellaho qui glissent tour à tour sur la table avec étincelles
      const playedIds = [4, 5, 0, 2];
      for (let i = 0; i < 4; i++) {
        const f = min(1, max(0, (t - 1.2 - i * 0.75) / 0.85));
        if (f <= 0) continue;
        const ease = 1 - Math.pow(1 - f, 3);
        const targetX = 148 + i * 62;
        const startX = i % 2 === 0 ? 44 : 446;
        const cx = startX + (targetX - startX) * ease;
        const cy = 192 - sin(ease * PI) * 28;
        drawSpellahoCard(cx, cy, playedIds[i], 0.56, true);
        if (f > 0.88 && f < 1) {
          glow(targetX, 192, 22, CAST[playedIds[i]].magic + "99");
        }
      }

      if (t > 13.5) {
        const aName = min(1, (t - 13.5) / 0.8);
        c.save();
        c.globalAlpha = aName;
        box(126, 36, 228, 44, "#0d081ce0");
        box(126, 36, 228, 2, GOLD);
        box(126, 78, 228, 2, GOLD);
        label("SPELLAHO", 240, 48, 3, "#ffe494");
        c.restore();
      }
      break;
    }

    // ========================================================================
    // ACTE XI (10) — DES VILLAGES AUX PALAIS : 4 lieux remplis de PNJs !
    // ========================================================================
    case 10: {
      if (t < 4.1) {
        // 1. La Taverne
        drawCleanTavern({
          showBar: true,
          showFireplace: true,
          behindBar: () => drawCodePnj("tavernier", 216, 160, 48, { dir: 1, mode: "idle" })
        });
        drawCodePnj("voyageuse", 242, 186, 56, { dir: 1, mode: "idle", lanternGlow: true, emote: "card" });
        drawModel(9, 128, 212, 122, { dir: 1, shadow: false, aura: false });
        drawModel(6, 344, 212, 128, { dir: -1, shadow: false, aura: false });
        drawTableForeground(176);
        for (let j = 0; j < 3; j++) drawSpellahoCard(196 + j * 44, 186 + sin(t * 2.5 + j) * 2, j + 4, 0.48);
      } else if (t < 7.9) {
        // 2. Le Village : voyageuse & elfe sur la place ensoleillée
        const lt = t - 4.1;
        drawVillageScene(c, {
          W: 480,
          H: 270,
          temps: t,
          ciel: (ctx, sol) => {
            skyBands(PALETTES.aetheriaJour.ciel, sol + 4);
            drawSky(ctx, { largeur: 480, hauteur: sol, camera: lt * 8, temps: t, ambiance: "jour", densite: 0.65 });
          }
        });
        box(204, 200, 68, 14, "#6b3c22");
        box(204, 200, 68, 2, "#a86c3e");
        drawCodePnj("voyageuse", 118 + lt * 26, 218, 52, { dir: 1, mode: "walk", speed: 6.8, emote: "card" });
        drawCodePnj("elfe", 304, 214, 50, { dir: -1, mode: "idle", phase: 2, emote: "spark" });
        for (let j = 0; j < 3; j++) drawSpellahoCard(198 + j * 40, 152 + sin(t * 3 + j) * 3, j + 6, 0.46);
      } else if (t < 11.8) {
        // 3. L'Académie : étudiants mages & voyageuse autour des cartes
        const lt = t - 7.9;
        drawAcademyScene(c, { W: 480, H: 270, temps: t });
        drawCodePnj("etudiant", 156, 216, 54, { dir: 1, mode: "idle", emote: "card" });
        drawCodePnj("etudiant", 322, 216, 54, { dir: -1, mode: "idle", phase: 2, emote: "!" });
        drawCodePnj("voyageuse", 76 + lt * 16, 216, 52, { dir: 1, mode: "walk", speed: 6.2, lanternGlow: true });
        for (let j = 0; j < 3; j++) drawSpellahoCard(192 + j * 48, 148 + sin(t * 3 + j) * 3, j, 0.48);
      } else {
        // 4. Le Palais Royal : Gardes Royaux & Nobles en duel devant le trône !
        drawPalaceScene(c, { W: 480, H: 270, temps: t });
        drawCodePnj("garde", 76, 204, 54, { dir: 1, mode: "idle" });
        drawCodePnj("garde", 404, 204, 54, { dir: -1, mode: "idle", phase: 2 });
        drawCodePnj("noble", 158, 218, 56, { dir: 1, mode: "idle", emote: "card" });
        drawCodePnj("noble", 322, 218, 56, { dir: -1, mode: "idle", phase: 3, emote: "!" });
        for (let j = 0; j < 3; j++) drawSpellahoCard(192 + j * 48, 152 + sin(t * 3 + j) * 3, j + 3, 0.48);
      }
      break;
    }

    // ========================================================================
    // ACTE XII (11) — LA MÉMOIRE DES CARTES : Archives astrales holographiques
    // ========================================================================
    case 11: {
      skyBands(["#070414", "#180d36", "#2c1754", "#120926"], 270);
      stars(190, 260, 0.92);
      glow(240, 120, 142, "#8c4ee666");
      sigil(240, 120, 98 + 4 * sin(t), "#ffd47688", 0.24);
      sigil(240, 120, 64, "#9a66ff66", -0.35);

      const baseIdx = F(t / 3.8) % CAST.length;
      for (const offset of [-1, 1, 0]) {
        const cid = (baseIdx + offset + CAST.length) % CAST.length;
        const cx = 240 + offset * 124;
        const cy = 118 + sin(t * 2.2 + offset * 1.4) * 6 + (offset === 0 ? -6 : 6);
        drawSpellahoCard(cx, cy, cid, offset === 0 ? 1.42 : 1.08, true);
      }
      break;
    }

    // ========================================================================
    // ACTE XIII (12) — L'APPEL : Le Joueur face à la table + 5 énergies en orbite
    // ========================================================================
    case 12: {
      skyBands(["#070412", "#170c2e", "#2d164a", "#120922"], 190);
      stars(130, 160, 0.85);
      drawTableForeground(182);
      drawCandle(c, 66, 192, t, 2);
      glow(66, 164, 46, "#ffa33280");
      drawCandle(c, 414, 192, t, 2);
      glow(414, 164, 46, "#ffa33280");

      // Cercle runique & carte de Rena lévitant vers le joueur
      glow(240, 110, 124, "#c27dff66");
      sigil(240, 110, 78 + sin(t * 2) * 4, GOLD, 0.36);
      const zoom = min(1.48, 0.85 + t * 0.052);
      drawSpellahoCard(240, 108 + sin(t * 2.4) * 5, 2, zoom, true);

      // 5 orbes des énergies en orbite qui se resserrent vers le centre
      const tighten = min(1, max(0, (t - 9.0) / 3.2));
      const rx = 116 - tighten * 38;
      const ry = 76 - tighten * 24;
      for (let i = 0; i < 5; i++) {
        const ang = t * (0.9 + tighten * 0.95) + (i * PI * 2) / 5;
        const ox = 240 + cos(ang) * rx;
        const oy = 110 + sin(ang) * ry;
        glow(ox, oy, 18, ENERGY_COLS[i] + "88");
        oval(ox, oy, 5, 5, ENERGY_COLS[i]);
        box(ox - 1, oy - 1, 2, 2, "#ffffff");
      }

      // La voyageuse pur code s'approchant face à la table lumineuse au moment de l'appel
      if (t > 4.6) {
        const jAlpha = min(1, (t - 4.6) / 1.4);
        drawCodePnj("voyageuse", 118, 224, 72, { dir: 1, mode: "idle", lanternGlow: true, alpha: jAlpha });
      }
      break;
    }

    // ========================================================================
    // ACTE XIV (13) — SPELLAHO : INFINITY — Grand Finale Cosmique sur Aetheria
    // ========================================================================
    case 13: {
      skyBands(["#060312", "#170b33", "#361860", "#1a0c36"], 270);
      stars(220, 220, 0.95);
      // Silhouette lointaine du château d'Aetheria bien dégagée sous le médaillon
      mountainRange(242, 20, "#160d2c", "#0e081f", null, 2.2, 0);
      drawCastle(c, { x: 180, base: 244, echelle: 0.6, mat: MAT_GUERRE, temps: t, ruine: 0 });
      box(0, 242, 480, 28, "#090514");

      glow(240, 96, 154, "#9a54f077");
      glow(240, 96, 88, "#ffd47655");
      sigil(240, 96, 94 + 4 * sin(t * 1.4), "#ffd47699", 0.28);
      sigil(240, 96, 66, "#52d6ff77", -0.42);

      // 5 énergies en orbite + éclairs prismatiques multicolores
      for (let i = 0; i < 5; i++) {
        const ang = t * 0.82 + (i * PI * 2) / 5;
        const ox = 240 + cos(ang) * 148;
        const oy = 96 + sin(ang) * 68;
        glow(ox, oy, 18, ENERGY_COLS[i] + "99");
        oval(ox, oy, 4, 4, ENERGY_COLS[i]);
        box(ox - 1, oy - 1, 2, 2, "#ffffff");
      }
      if (sin(t * 7) > 0.68) {
        pixelBolt(92, 96, 152, 96, ENERGY_COLS[F(t * 5) % 5], 71);
        pixelBolt(388, 96, 328, 96, ENERGY_COLS[(F(t * 5) + 2) % 5], 83);
      }

      const aLogo = min(1, max(0, (t - 0.5) / 1.0));
      c.save();
      c.globalAlpha = aLogo;
      box(78, 44, 324, 94, "#0c071bd0");
      box(78, 44, 324, 2, GOLD);
      box(78, 136, 324, 2, GOLD);
      box(78, 44, 2, 94, GOLD);
      box(400, 44, 2, 94, GOLD);
      for (const [cx, cy] of [[78, 44], [396, 44], [78, 132], [396, 132]]) {
        box(cx, cy, 6, 6, GOLD);
        box(cx + 2, cy + 2, 2, 2, "#fff8d6");
      }
      label("SPELLAHO", 240, 56, 4, "#ffe494");
      if (t > 1.7) label("I N F I N I T Y", 240, 94, 2, "#a8e6ff");
      if (t > 2.7) {
        box(128, 115, 224, 1, "#ffd47688");
        label("LES LEGENDES D'AETHERIA", 240, 122, 1, "#f2e2c8");
      }
      if (t > 3.7) label("G I G A M E", 240, 145, 1, "#ffd476bb");
      c.restore();
      break;
    }
  }

  atmosphere();
  // Une fondue brève adoucit les changements de lieu au milieu d'un acte.
  const cuts={2:[5.5,10.5],3:[6,12],4:[9.4,12.6],6:[4.7],7:[3.8,8.2,12.6,16.9],10:[4.1,7.9,11.8]};
  for(const cut of cuts[a]||[]){
    const q=abs(t-cut)/.32;
    if(q<1){
      c.save();c.globalAlpha=(1-q*q)**2;box(0,0,480,270,"#100e20");c.restore();
    }
  }
  // Particules atmosphériques subtiles
  const isWarm = a === 4 || a === 5 || a === 6;
  for (let i = 0; i < 36; i++) {
    const px = (rand(i * 5) * 480 + sin(t + i) * 7 + 480) % 480;
    const py = 270 - ((i * 43 + t * (8 + (i % 7))) % 270);
    box(px, py, 1, 2, isWarm ? "#ff984888" : "#ffeca966");
  }

  drawVignette(c, 480, 270, 0.42);
  c.restore();
}
