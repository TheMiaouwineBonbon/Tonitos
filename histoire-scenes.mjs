// Scènes du prologue « Les légendes d'Aetheria ».
//
// Chaque scène est une donnée, pas du code dispersé : une durée, une ambiance
// musicale, des répliques horodatées et UNE fonction de dessin. Le moteur
// (`histoire.js`) ne connaît rien du contenu ; il déroule cette liste. Ajouter
// un chapitre 2 revient donc à exporter un second tableau, sans toucher au
// moteur.
//
// La fonction de dessin reçoit un contexte `s` :
//   s.t     temps écoulé dans la scène, en secondes
//   s.k     avancement 0 → 1 dans la scène
//   s.dt    temps depuis la frame précédente
//   s.W/s.H dimensions internes (480 × 270)
//   s.par   champ de particules partagé
//   s.sfx   déclenche un bruitage, une seule fois par scène et par clé
//   s.shake demande une secousse de caméra
//
// Tout est déterministe : à `t` égal, l'image est identique. C'est ce qui
// permet de passer une scène, de rejouer, et de tester sans surprise.

import {
  PALETTE, drawSkyGradient, drawRidge, drawForest, drawCity, drawSea,
  drawGround, drawSprite, drawLightning, drawCardFrame, drawSpellahoCard, drawVignette,
  ditherFill, makeRandom, spriteWidth, spriteHeight
} from "./histoire-art.mjs?v=20260824-histoire-6";
import { getStoryImage } from "./histoire-assets.mjs?v=20260824-histoire-6";
import { drawText, mesurerTexte } from "./histoire-fonte.mjs?v=20260824-histoire-6";
import {
  MONSTRES, HEROS, CHATEAU, TAVERNE, LIVRE, DECK, CHOPE,
  DIEU_SILHOUETTE, MAIN_DIVINE, OEIL_DIVIN, FIGURANT, SOLDAT,
  MINI_CREATURE, CHEVALIER, MAGE, DRAGON, DEMON, JOUEUR_DOS
} from "./histoire-sprites.mjs?v=20260824-histoire-6";
import { HEROS_AETHERIA, DUREE_PLAN_HEROS } from "./histoire-heros.mjs?v=20260824-histoire-6";
import { Monde, COUCHES } from "./histoire-monde.mjs?v=20260824-histoire-6";

// --- Petites fonctions de rythme -----------------------------------------
// Un fondu qui commence à `debut` et dure `duree`, borné à [0, 1].
const monte = (t, debut, duree) => Math.max(0, Math.min(1, (t - debut) / duree));
const descend = (t, debut, duree) => 1 - monte(t, debut, duree);
// Adoucit un fondu linéaire : les entrées brutales sautent aux yeux.
const doux = (x) => x * x * (3 - 2 * x);
// Apparition puis disparition, pour les cartons et les flashs.
const pulse = (t, debut, montee, tenue, descente) =>
  Math.min(monte(t, debut, montee), descend(t, debut + montee + tenue, descente));

// Aléatoire animé mais reproductible. La graine dépend de l'image courante :
// à temps égal, un aperçu, un replay et un test produisent exactement les
// mêmes braises, impacts et poussières.
const hasardAnime = (s, sel = 0) =>
  makeRandom((((Math.floor(s.t * 60) + 1) * 2654435761) ^ (sel * 2246822519)) >>> 0);

// Les portraits 16 bits sont l'affichage normal. Ce repli code-natif garde
// toutefois chaque plan jouable si un fichier est indisponible, lent à
// décoder ou bloqué par le navigateur : une image manquante ne doit jamais
// produire un écran vide au milieu du prologue.
const REPLIS_HEROS = Object.freeze({
  marinehote: MAGE,
  connor: CHEVALIER,
  daemon: HEROS[2].sprite,
  dyklanne: HEROS[3].sprite
});

function geometriePortraitHero(heros, cx, solY, hauteur, decalageY = 0) {
  const image = getStoryImage(heros.asset);
  const hauteurCible = Math.max(1, Math.round(hauteur * heros.echelle));
  if (image?.width && image?.height) {
    const largeur = Math.max(1, Math.round((image.width / image.height) * hauteurCible));
    return {
      image, sprite: null, echelle: 1,
      x: Math.round(cx - largeur / 2), y: Math.round(solY - hauteurCible + decalageY),
      largeur, hauteur: hauteurCible
    };
  }
  const sprite = REPLIS_HEROS[heros.id] || HEROS[0].sprite;
  const echelle = Math.max(2, Math.round(hauteurCible / sprite.hauteur));
  const largeur = spriteWidth(sprite, echelle);
  const hauteurReelle = spriteHeight(sprite, echelle);
  return {
    image: null, sprite, echelle,
    x: Math.round(cx - largeur / 2), y: Math.round(solY - hauteurReelle + decalageY),
    largeur, hauteur: hauteurReelle
  };
}

function dessinerPortraitHero(ctx, portrait, alpha = 1) {
  if (portrait.image) {
    const avant = ctx.globalAlpha;
    ctx.globalAlpha = avant * alpha;
    ctx.drawImage(
      portrait.image, portrait.x, portrait.y,
      portrait.largeur, portrait.hauteur
    );
    ctx.globalAlpha = avant;
    return;
  }
  drawSprite(ctx, portrait.sprite, portrait.x, portrait.y, {
    echelle: portrait.echelle,
    alpha
  });
}

// --- Décors réutilisés ----------------------------------------------------
// Trois scènes montrent Aetheria : elles partagent le même panorama, à des
// moments différents de son histoire. Le redessiner trois fois donnerait
// trois mondes différents.
function panoramaAetheria(ctx, s, options = {}) {
  const { camera = 0, corruption = 0, cielSombre = 0, temps = 0 } = options;
  const { W, H } = s;
  const solY = Math.round(H * 0.78);
  const monde = new Monde(W, H);
  monde.reinitialiser(solY);
  monde.camera.x = camera;

  // Ciel : du bleu clair au pourpre orageux, selon la corruption.
  const cielClair = ["#1d4a7a", "#3d8cc4", "#8fd9f2", "#ffd98a"];
  const cielGris = ["#0b0713", "#2d2038", "#48354f", "#a11f2b"];
  const teintes = cielClair.map((c, i) => (cielSombre > 0.5 ? cielGris[i] : c));
  drawSkyGradient(ctx, W, solY, teintes);

  // Montagnes lointaines : elles défilent le plus lentement (parallaxe).
  drawRidge(ctx, {
    largeur: W, base: Math.round(H * 0.56), hauteur: 42,
    couleur: cielSombre > 0.5 ? PALETTE["2"] : PALETTE["3"],
    couleurCrete: PALETTE["4"], graine: 1337,
    decalage: Math.round(camera * COUCHES.FOND_LOINTAIN), neige: 0.62
  });
  drawRidge(ctx, {
    largeur: W, base: Math.round(H * 0.66), hauteur: 30,
    couleur: cielSombre > 0.5 ? PALETTE["1"] : PALETTE["2"],
    graine: 4242, decalage: Math.round(camera * COUCHES.FOND_PROCHE)
  });

  // Océan à gauche, terres à droite : le monde a une géographie lisible.
  const coteMonde = Math.round(W * 0.3);
  const mer = monde.x(coteMonde, "SOL");
  drawSea(ctx, { x0: 0, x1: Math.max(0, mer), y0: Math.round(H * 0.66), y1: solY, temps });

  drawGround(ctx, {
    x0: Math.max(0, mer), x1: W, y: Math.round(H * 0.66),
    hauteur: solY - Math.round(H * 0.66),
    couleur: corruption > 0.5 ? PALETTE.s : PALETTE.g,
    couleurArete: corruption > 0.5 ? PALETTE.t : PALETTE.h
  });

  // Forêt, cité et château : la couche « rapide » de la parallaxe.
  const foretX0 = monde.x(coteMonde + 10, "BATIMENTS");
  const foretX1 = monde.x(W - 120, "BATIMENTS");
  drawForest(ctx, {
    x0: foretX0, x1: foretX1, base: solY - 2,
    densite: 0.62, graine: 909,
    teintes: corruption > 0.5 ? ["s", "t", "3"] : ["g", "h", "i"]
  });
  drawCity(ctx, {
    x0: monde.x(W - 150, "BATIMENTS"), x1: monde.x(W - 60, "BATIMENTS"), base: solY - 2,
    graine: 77, temps, teinte: corruption > 0.5 ? "2" : "3",
    teinteToit: corruption > 0.5 ? "s" : "o",
    lumiere: corruption > 0.5 ? "u" : "e"
  });
  drawSprite(ctx, CHATEAU, monde.x(W - 58, "BATIMENTS"), solY - spriteHeight(CHATEAU, 3) - 2, { echelle: 3 });

  // Volcan à droite : il fume, et il crache quand le monde se corrompt.
  const vx = monde.x(W - 20, "BATIMENTS");
  drawRidge(ctx, {
    largeur: 60, base: solY - 2, hauteur: 34, couleur: PALETTE.a,
    couleurCrete: PALETTE.o, graine: 55, decalage: 0, x0: vx - 30
  });
  const rndVolcan = hasardAnime(s, 55);
  if (corruption > 0.3 && rndVolcan() < 0.35) {
    s.par.emit({
      x: vx - 30 + rndVolcan() * 20, y: solY - 34,
      vx: (rndVolcan() - 0.5) * 14, vy: -16 - rndVolcan() * 22,
      gravite: 26, duree: 1.6, couleur: rndVolcan() > 0.5 ? "q" : "r", taille: 1
    });
  }

  // Sol de premier plan
  drawGround(ctx, {
    x0: 0, x1: W, y: solY, hauteur: H - solY,
    couleur: corruption > 0.5 ? PALETTE["1"] : PALETTE.a,
    couleurArete: corruption > 0.5 ? PALETTE.s : PALETTE.b
  });
}

// Fumée de cheminée / brume : un voile tramé qui monte lentement.
function brume(ctx, s, y, hauteur, force = 0.35) {
  const rnd = makeRandom(17);
  for (let i = 0; i < 14; i += 1) {
    const base = rnd();
    const bx = ((base * s.W + s.t * (6 + base * 8)) % (s.W + 60)) - 30;
    const by = y + rnd() * hauteur;
    ctx.globalAlpha = force * (0.4 + rnd() * 0.6);
    ctx.fillStyle = PALETTE["5"];
    ctx.fillRect(Math.round(bx), Math.round(by), 18 + Math.round(rnd() * 26), 2);
  }
  ctx.globalAlpha = 1;
}

function imageCouverte(ctx, image, x, y, largeur, hauteur, alpha = 1) {
  if (!image?.complete || image.naturalWidth <= 0 || typeof ctx.drawImage !== "function") return false;
  const source = image.naturalWidth / image.naturalHeight;
  const cible = largeur / hauteur;
  let sx = 0; let sy = 0; let sw = image.naturalWidth; let sh = image.naturalHeight;
  if (source > cible) {
    sw = image.naturalHeight * cible;
    sx = (image.naturalWidth - sw) / 2;
  } else {
    sh = image.naturalWidth / cible;
    sy = (image.naturalHeight - sh) / 2;
  }
  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * alpha;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, largeur, hauteur);
  ctx.globalAlpha = memeAlpha;
  return true;
}

// --- Les scènes -----------------------------------------------------------

export const PROLOGUE = Object.freeze({
  id: "prologue",
  titre: "Prologue — Les légendes d'Aetheria",
  resume: "Comment les guerres des dieux sont devenues un jeu de cartes.",
  scenes: [
    // ---------------------------------------------------------------------
    {
      id: "ouverture",
      duree: 11,
      musique: "histoire-mystere",
      dialogues: [
        { at: 1.4, texte: "Approche. Aetheria préfère raconter ses secrets à ceux qui savent écouter." },
        { at: 6.2, texte: "Regarde bien : avant les cartes, il y eut un monde." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);

        // Rena est présente dès la première seconde, mais comme une
        // narratrice près du feu, pas comme un portrait de galerie. L'image
        // réelle de sa carte est réduite et masquée par l'ombre ; le repli
        // dessine une silhouette de mage si elle n'a pas été décodée.
        const rena = doux(monte(s.t, 0.25, 1.8));
        const artRena = getStoryImage("rena");
        if (rena > 0) {
          const ok = imageCouverte(ctx, artRena, Math.round(W * 0.58), 0, Math.round(W * 0.42), H, rena * 0.5);
          if (!ok) {
            drawSprite(ctx, MAGE, Math.round(W * 0.72), 34, {
              echelle: 8, teinte: PALETTE.s, alpha: rena * 0.62
            });
          }
          // Ombre verticale qui rend la présence plus mystérieuse et laisse
          // respirer le foyer au centre.
          for (let x = Math.round(W * 0.56); x < W; x += 1) {
            const k = (x - W * 0.56) / (W * 0.44);
            ctx.globalAlpha = 0.24 + k * 0.34;
            ctx.fillStyle = PALETTE["0"];
            ctx.fillRect(x, 0, 1, H);
          }
          ctx.globalAlpha = 1;
        }

        // Une braise s'allume dans le noir, puis éclaire un livre ouvert.
        const eveil = doux(monte(s.t, 1.2, 2.4));
        const cx = W / 2;
        const cy = H * 0.62;
        const rayon = 8 + eveil * 46 + Math.sin(s.t * 3) * 1.5;
        for (let r = Math.round(rayon); r > 0; r -= 2) {
          // `Math.round` peut dépasser le rayon : sans ce plancher, la
          // première passe demandait une opacité négative.
          ctx.globalAlpha = Math.max(0, eveil * 0.06 * (1 - r / rayon));
          ctx.fillStyle = PALETTE.r;
          ctx.fillRect(Math.round(cx - r), Math.round(cy - r * 0.6), r * 2, Math.round(r * 1.2));
        }
        ctx.globalAlpha = 1;

        if (s.t > 1.4) s.sfx("histoire.feu");
        // Braises : elles montent du foyer, sans jamais s'accumuler.
        const rnd = hasardAnime(s, 101);
        if (eveil > 0.2 && rnd() < 0.5) {
          s.par.emit({
            x: cx - 14 + rnd() * 28, y: cy,
            vx: (rnd() - 0.5) * 10, vy: -14 - rnd() * 16,
            gravite: 4, duree: 1.9, couleur: rnd() > 0.4 ? "r" : "q"
          });
        }

        const livre = doux(monte(s.t, 3.6, 2));
        if (livre > 0) {
          if (s.t > 3.8) s.sfx("histoire.page");
          drawSprite(ctx, LIVRE, Math.round(cx - spriteWidth(LIVRE, 3) / 2),
            Math.round(cy - 6), { echelle: 3, alpha: livre });
        }
        // Une lueur bleue très brève quitte le livre : la première promesse
        // visuelle des cartes et de la magie d'Aetheria.
        const signe = pulse(s.t, 7.1, 0.5, 1.3, 1.2);
        if (signe > 0) {
          ctx.globalAlpha = signe * 0.7;
          ctx.fillStyle = PALETTE.n;
          for (let i = 0; i < 5; i += 1) {
            ctx.fillRect(Math.round(cx - 24 + i * 12), Math.round(cy - 20 - Math.sin(s.t * 2 + i) * 6), 2, 2);
          }
          ctx.globalAlpha = 1;
        }
        drawVignette(ctx, W, H, 0.75);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "titre",
      duree: 12,
      dialogues: [
        { at: 0.8, texte: "Aetheria. Ancienne, splendide… et dangereusement convoitée." },
        { at: 6.2, texte: "Les dieux l'aimaient tant qu'ils ont failli la détruire." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Le titre ne flotte plus sur une carte immobile : Aetheria vit déjà
        // derrière lui. Le travelling très lent donne de la profondeur sans
        // voler la lecture du nom.
        const lever = doux(monte(s.t, 0, 3.4));
        panoramaAetheria(ctx, s, { camera: s.t * 2.2, temps: s.t });
        ctx.globalAlpha = 0.24 * (1 - lever);
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;

        // Nuages hauts et oiseaux : trois plans mobiles, donc une vraie
        // ouverture de film plutôt qu'une illustration posée.
        const rnd = makeRandom(2024);
        for (let i = 0; i < 11; i += 1) {
          const nx = ((rnd() * (W + 90) + s.t * (3 + i % 3)) % (W + 90)) - 45;
          const ny = 18 + rnd() * 54;
          ctx.globalAlpha = 0.12 + rnd() * 0.12;
          ctx.fillStyle = PALETTE["7"];
          ctx.fillRect(Math.round(nx), Math.round(ny), 22 + Math.round(rnd() * 30), 2);
        }
        ctx.globalAlpha = 1;

        // Le titre s'inscrit, lettre après lettre. L'origine est calculée sur
        // le titre ENTIER : centrer la portion déjà écrite la ferait glisser
        // vers la gauche à chaque nouvelle lettre.
        const titre = "AETHERIA";
        const revele = Math.floor(monte(s.t, 2.2, 2.1) * titre.length);
        if (revele > 0) {
          const largeurTitre = mesurerTexte(titre, { echelle: 4, espacement: 2 });
          // Bande d'ombre tramée : elle soude le titre au panorama et le
          // garde lisible sur le ciel clair.
          ctx.globalAlpha = 0.48 * monte(s.t, 1.8, 1);
          ctx.fillStyle = PALETTE["0"];
          ctx.fillRect(0, Math.round(H * 0.19), W, 55);
          ctx.globalAlpha = 1;
          drawText(ctx, titre.slice(0, revele), Math.round(W / 2 - largeurTitre / 2), Math.round(H * 0.25), {
            echelle: 4, couleur: "e", ombre: "a", espacement: 2
          });
        }
        const sousTitre = doux(monte(s.t, 5.1, 1.4));
        if (sousTitre > 0) {
          // Filet d'encre de part et d'autre du sous-titre : c'est lui qui
          // pose le mot comme un cartouche, et non comme une ligne perdue.
          const l = mesurerTexte("LES LEGENDES", { echelle: 1, espacement: 3 });
          const y = Math.round(H * 0.42);
          ctx.globalAlpha = sousTitre * 0.7;
          ctx.fillStyle = PALETTE.b;
          ctx.fillRect(Math.round(W / 2 - l / 2 - 26), y + 3, 18, 1);
          ctx.fillRect(Math.round(W / 2 + l / 2 + 8), y + 3, 18, 1);
          ctx.globalAlpha = 1;
          drawText(ctx, "LES LEGENDES", W / 2, y, {
            echelle: 1, couleur: "a", ombre: null, centre: true, espacement: 3, alpha: sousTitre
          });
        }
        drawVignette(ctx, W, H, 0.42);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "royaumes",
      duree: 16,
      musique: "histoire-rena",
      dialogues: [
        { at: 0.8, texte: "Ses peuples élevaient des cités sur les côtes, des forteresses dans les neiges." },
        { at: 6, texte: "Les forêts gardaient leurs mystères ; les routes, leurs serments." },
        { at: 11.2, texte: "Sous le regard des dieux, tout semblait éternel. C'était optimiste." }
      ],
      dessiner(ctx, s) {
        // Travelling lent de la gauche vers la droite : la caméra découvre
        // le monde au rythme de la narration.
        const camera = doux(Math.min(1, s.t / 17)) * 190;
        panoramaAetheria(ctx, s, { camera, temps: s.t });
        // Quelques oiseaux : le monde est vivant, pas une carte postale.
        for (let i = 0; i < 5; i += 1) {
          const bx = ((s.t * 16 + i * 90) % (s.W + 40)) - 20;
          const by = 40 + i * 7 + Math.sin(s.t * 2 + i) * 3;
          ctx.fillStyle = PALETTE["2"];
          ctx.fillRect(Math.round(bx), Math.round(by), 2, 1);
          ctx.fillRect(Math.round(bx + 2), Math.round(by - 1), 2, 1);
        }
        drawVignette(ctx, s.W, s.H, 0.42);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "dieux",
      duree: 15,
      musique: "histoire-guerre",
      dialogues: [
        { at: 0.8, texte: "Six puissances veillaient sur un seul monde." },
        { at: 5, texte: "Aucune ne savait partager." },
        { at: 9.2, texte: "Quand l'éternité manque de sagesse, elle compense souvent par le tonnerre." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        const assombri = doux(monte(s.t, 0.5, 3));
        panoramaAetheria(ctx, s, { camera: 190, cielSombre: assombri, temps: s.t });

        // Silhouettes divines immenses dans les nuages : elles débordent du
        // cadre pour paraître réellement supérieures au monde en dessous.
        const dieux = doux(monte(s.t, 1.5, 3.5));
        for (let i = 0; i < 5; i += 1) {
          const x = -24 + i * 118;
          const flotte = Math.sin(s.t * 0.6 + i * 2) * 4;
          drawSprite(ctx, DIEU_SILHOUETTE, x, 12 + flotte, {
            echelle: 5, teinte: PALETTE.s, alpha: dieux * (i === 2 ? 0.72 : 0.5)
          });
        }

        // Deux mains referment visuellement le monde : les habitants sont
        // littéralement pris entre des puissances qui se le disputent.
        const mains = doux(monte(s.t, 4.4, 2.2));
        drawSprite(ctx, MAIN_DIVINE, -8 - (1 - mains) * 38, 84, {
          echelle: 5, teinte: PALETTE.t, alpha: mains * 0.58
        });
        drawSprite(ctx, MAIN_DIVINE, W - 54 + (1 - mains) * 38, 84, {
          echelle: 5, teinte: PALETTE.o, alpha: mains * 0.58, miroir: true
        });

        // Un œil s'ouvre au centre : le regard des dieux sur le monde.
        const oeil = pulse(s.t, 5.5, 1.4, 2.2, 1.6);
        if (oeil > 0) {
          drawSprite(ctx, OEIL_DIVIN, Math.round(W / 2 - spriteWidth(OEIL_DIVIN, 3) / 2), 30, {
            echelle: 3, alpha: oeil
          });
          if (s.t > 5.8) s.sfx("histoire.presage");
        }

        // Les six énergies élémentaires prennent position, puis convergent.
        const elements = ["q", "m", "i", "f", "u", "y"];
        const sortie = doux(monte(s.t, 6.8, 2));
        const conflit = doux(monte(s.t, 9.8, 3.2));
        const rnd = hasardAnime(s, 303);
        for (let i = 0; i < elements.length; i += 1) {
          const angle = (i / elements.length) * Math.PI * 2 + s.t * 0.35;
          const rayon = (74 - conflit * 46) * sortie;
          const x = W / 2 + Math.cos(angle) * rayon;
          const y = H * 0.34 + Math.sin(angle) * rayon * 0.5;
          const taille = 3 + Math.round(conflit * 3);
          ctx.globalAlpha = sortie;
          ctx.fillStyle = PALETTE[elements[i]];
          ctx.fillRect(Math.round(x - taille / 2), Math.round(y - taille / 2), taille, taille);
          ctx.globalAlpha = sortie * 0.4;
          ctx.fillRect(Math.round(x - taille), Math.round(y - taille), taille * 2, taille * 2);
          ctx.globalAlpha = 1;
          if (conflit > 0.2 && rnd() < 0.25) {
            s.par.emit({
              x, y, vx: (rnd() - 0.5) * 30, vy: (rnd() - 0.5) * 30,
              duree: 0.8, couleur: elements[i]
            });
          }
        }
        // Au moment où les énergies se touchent, le ciel claque.
        if (conflit > 0.94) {
          ctx.globalAlpha = (conflit - 0.94) * 8;
          ctx.fillStyle = PALETTE["7"];
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 1;
          s.sfx("histoire.impact");
          s.shake(3);
        }
        drawVignette(ctx, W, H, 0.5);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "guerre",
      duree: 16,
      dialogues: [
        { at: 0.6, texte: "Les chroniques parlent de la Guerre des Cieux." },
        { at: 5.4, texte: "J'y vois surtout des royaumes pris entre des colères immortelles." },
        { at: 10.6, texte: "Les dieux frappaient. Aetheria payait." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // 0,64 et non 0,80 : la boîte de dialogue couvre le quart bas de
        // l'image, et les armées y disparaissaient pendant que Rena parle.
        const solY = Math.round(H * 0.64);
        drawSkyGradient(ctx, W, solY, ["#0b0713", "#2d2038", "#4a0f1a", "#a11f2b"]);
        drawRidge(ctx, {
          largeur: W, base: Math.round(H * 0.5), hauteur: 30,
          couleur: PALETTE["1"], graine: 616, decalage: 0
        });
        drawCity(ctx, {
          x0: 20, x1: 150, base: solY, graine: 31,
          temps: s.t, teinte: "1", teinteToit: "o", lumiere: "q"
        });
        drawGround(ctx, { x0: 0, x1: W, y: solY, hauteur: H - solY, couleur: PALETTE["1"], couleurArete: PALETTE.o });

        // Deux armées de silhouettes qui avancent l'une vers l'autre.
        const avance = doux(Math.min(1, s.t / 12));
        // Deux rangs seulement, plus grands et espacés : à vingt-deux
        // silhouettes serrées, les armées formaient une bouillie noire où
        // l'on ne distinguait plus une seule figure.
        for (let i = 0; i < 9; i += 1) {
          const rang = i % 2;
          const y = solY - 2 - rang * 7;
          const echelle = rang === 0 ? 3 : 2;
          const pas = rang === 0 ? 26 : 24;
          const balancement = Math.sin(s.t * 5 + i * 1.7) * 1;
          const gx = 6 + i * pas + avance * 46 + balancement;
          const dx = W - 22 - i * pas - avance * 46 - balancement;
          drawSprite(ctx, SOLDAT, Math.round(gx), Math.round(y - spriteHeight(SOLDAT, echelle)), {
            echelle, teinte: PALETTE["0"], alpha: 0.95
          });
          drawSprite(ctx, SOLDAT, Math.round(dx), Math.round(y - spriteHeight(SOLDAT, echelle)), {
            echelle, teinte: PALETTE.o, alpha: 0.95, miroir: true
          });
        }

        // Un dragon traverse le ciel de la bataille.
        const dragonX = -80 + ((s.t * 46) % (W + 160));
        drawSprite(ctx, DRAGON, Math.round(dragonX), Math.round(40 + Math.sin(s.t * 1.4) * 8), {
          echelle: 2, teinte: PALETTE["0"], alpha: 0.85
        });

        // Sorts et explosions : rythmés, pas continus, sinon l'œil décroche.
        const battement = Math.floor(s.t * 1.4);
        const phase = (s.t * 1.4) % 1;
        const rnd = makeRandom(battement * 91 + 7);
        const rndAnime = hasardAnime(s, 404);
        if (phase < 0.34) {
          const ex = 40 + rnd() * (W - 80);
          const ey = solY - 20 - rnd() * 40;
          const force = 1 - phase / 0.34;
          ctx.globalAlpha = force;
          ctx.fillStyle = PALETTE[rnd() > 0.5 ? "r" : "v"];
          const r = Math.round(6 + (1 - force) * 26);
          ctx.fillRect(Math.round(ex - r), Math.round(ey - r / 2), r * 2, r);
          ctx.globalAlpha = 1;
          if (phase < 0.06) {
            s.shake(2.5);
            for (let i = 0; i < 6; i += 1) {
              s.par.emit({
                x: ex, y: ey, vx: (rndAnime() - 0.5) * 90, vy: -rndAnime() * 70,
                gravite: 120, duree: 0.9, couleur: rnd() > 0.5 ? "r" : "q"
              });
            }
          }
        }
        // Foudre divine, moins fréquente : c'est le rappel que les dieux
        // frappent encore depuis le ciel.
        if (Math.floor(s.t * 0.6) % 3 === 0 && (s.t * 0.6) % 1 < 0.1) {
          drawLightning(ctx, Math.round(W * 0.3 + ((s.t * 37) % 200)), 0, solY - 20, battement + 3, "v");
          s.sfx("histoire.foudre");
        }

        // Dernier acte du montage : une main divine traverse les nuages et
        // frappe derrière les armées. Le changement d'échelle évite que la
        // scène se résume à seize secondes de soldats avançant en boucle.
        const jugement = doux(monte(s.t, 10.2, 2.2));
        if (jugement > 0) {
          drawSprite(ctx, MAIN_DIVINE, Math.round(W * 0.66), Math.round(-68 + jugement * 54), {
            echelle: 6, teinte: PALETTE.v, alpha: jugement * 0.72
          });
          const impact = pulse(s.t, 12.1, 0.12, 0.08, 0.9);
          if (impact > 0) {
            drawLightning(ctx, Math.round(W * 0.72), 0, solY + 10, 919, "z");
            ctx.globalAlpha = impact * 0.68;
            ctx.fillStyle = PALETTE["7"];
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            s.sfx("histoire.impact");
            s.shake(4);
          }
        }
        drawVignette(ctx, W, H, 0.6);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "consequences",
      duree: 14,
      musique: "histoire-sombre",
      dialogues: [
        { at: 0.7, texte: "Leur magie entra dans la pierre, l'océan… et la chair." },
        { at: 5.2, texte: "Elle tordit les frontières, éveilla des ruines, changea les vivants." },
        { at: 10, texte: "Après cela, le monde ne retrouva jamais tout à fait sa forme." }
      ],
      dessiner(ctx, s) {
        const contamination = doux(monte(s.t, 1, 7));
        panoramaAetheria(ctx, s, {
          camera: 120, corruption: contamination, cielSombre: 0.8, temps: s.t
        });
        const { W, H } = s;
        const solY = Math.round(H * 0.78);

        // La terre se fissure : une faille s'ouvre et s'élargit.
        const faille = doux(monte(s.t, 3, 5));
        if (faille > 0) {
          const rnd = hasardAnime(s, 505);
          const cx = Math.round(W * 0.42);
          for (let y = 0; y < (H - solY) * faille * 2 && solY + y < H; y += 1) {
            const l = Math.max(1, Math.round(faille * 9 - y * 0.3));
            ctx.fillStyle = y < 3 ? PALETTE.u : PALETTE.s;
            ctx.fillRect(cx - Math.round(l / 2) + Math.round(Math.sin(y * 0.7) * 2), solY + y, l, 1);
          }
          if (rnd() < 0.4) {
            s.par.emit({
              x: cx + (rnd() - 0.5) * 14, y: solY,
              vx: (rnd() - 0.5) * 12, vy: -20 - rnd() * 24,
              gravite: 30, duree: 1.4, couleur: rnd() > 0.5 ? "u" : "v"
            });
          }
          if (s.t > 3.2) s.sfx("histoire.fissure");
        }

        // Une bête ordinaire touchée par la magie devient un monstre.
        const mue = monte(s.t, 7.5, 3.5);
        if (mue > 0) {
          const bx = Math.round(W * 0.68);
          const by = solY - spriteHeight(MONSTRES[7].sprite, 3);
          const eclat = pulse(s.t, 9.6, 0.18, 0.1, 0.5);
          drawSprite(ctx, MONSTRES[7].sprite, bx, by, {
            echelle: 3, teinte: mue > 0.62 ? PALETTE.t : null, alpha: 1
          });
          if (eclat > 0) {
            ctx.globalAlpha = eclat;
            ctx.fillStyle = PALETTE.v;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            s.sfx("histoire.mutation");
          }
        }
        drawVignette(ctx, W, H, 0.58);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "monstres",
      duree: 15,
      dialogues: [
        { at: 0.5, texte: "Des malédictions apprirent à marcher." },
        { at: 4.3, texte: "Des dragons, des démons, des terreurs sans nom." },
        { at: 10.2, texte: "Certains engloutirent des royaumes. On les collectionne aujourd'hui. Drôle de progrès." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);
        drawSkyGradient(ctx, W, H, ["#0b0713", "#1a1224", "#2a1147", "#4a0f1a"]);

        // Montage : huit menaces, chacune avec un geste propre. La cadence
        // reste vive mais laisse le temps de lire une silhouette et son nom.
        const CADENCE = 1.42;
        const DEBUT = 2.9;
        const index = Math.floor((s.t - DEBUT) / CADENCE);
        if (index >= 0 && index < MONSTRES.length) {
          const local = (s.t - DEBUT) % CADENCE;
          const bete = MONSTRES[index];
          const entree = doux(monte(local, 0, 0.28));
          const sortie = descend(local, CADENCE - 0.3, 0.3);
          const alpha = Math.min(entree, sortie);
          const ech = bete.echelle;
          const x = Math.round(W / 2 - spriteWidth(bete.sprite, ech) / 2);
          const y = Math.round(H * 0.46 - spriteHeight(bete.sprite, ech) / 2);

          // Flash d'apparition : la silhouette surgit de la lumière.
          if (local < 0.16) {
            ctx.globalAlpha = 1 - local / 0.16;
            ctx.fillStyle = PALETTE[bete.teinte];
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            s.sfx("histoire.revelation." + index);
          }
          // Halo derrière la créature, pour la décoller du fond.
          ctx.globalAlpha = alpha * 0.35;
          ctx.fillStyle = PALETTE[bete.teinte];
          ctx.fillRect(x - 10, y - 8, spriteWidth(bete.sprite, ech) + 20, spriteHeight(bete.sprite, ech) + 16);
          ctx.globalAlpha = 1;

          drawSprite(ctx, bete.sprite, x, y + Math.sin(s.t * 4) * 2, { echelle: ech, alpha });

          // Micro-actions distinctes : souffle du dragon, portail du démon,
          // réveil du mort, rayon du robot, orbites élémentaires, vague,
          // coup d'orc et charge de la bête. Aucun simple diaporama.
          const action = pulse(local, 0.38, 0.18, 0.32, 0.32) * alpha;
          ctx.globalAlpha = action;
          if (index === 0) {
            ctx.fillStyle = PALETTE.r;
            const souffle = Math.round(24 * action);
            for (let i = 0; i < souffle; i += 2) ctx.fillRect(x + spriteWidth(bete.sprite, ech) - 2 + i, y + 25 - Math.floor(i / 5), 3, 2);
          } else if (index === 1) {
            ctx.fillStyle = PALETTE.u;
            for (let r = 6; r < 28 * action; r += 5) {
              ctx.fillRect(Math.round(W / 2 - r), Math.round(H * 0.46 - r / 2), r * 2, 1);
              ctx.fillRect(Math.round(W / 2 - r), Math.round(H * 0.46 + r / 2), r * 2, 1);
            }
          } else if (index === 2) {
            ctx.fillStyle = PALETTE.y;
            for (let i = 0; i < 7; i += 1) ctx.fillRect(x - 18 + i * 15, Math.round(H * 0.61 - action * (5 + i % 3)), 8, 2);
          } else if (index === 3) {
            ctx.fillStyle = PALETTE.n;
            ctx.fillRect(Math.round(W / 2 + 12), Math.round(H * 0.43), Math.round(88 * action), 3);
            ctx.fillStyle = PALETTE.z;
            ctx.fillRect(Math.round(W / 2 + 12), Math.round(H * 0.43 + 1), Math.round(88 * action), 1);
          } else if (index === 4) {
            const couleurs = ["m", "u", "r"];
            for (let i = 0; i < 3; i += 1) {
              const angle = s.t * 5 + i * Math.PI * 2 / 3;
              ctx.fillStyle = PALETTE[couleurs[i]];
              ctx.fillRect(Math.round(W / 2 + Math.cos(angle) * 42), Math.round(H * 0.43 + Math.sin(angle) * 20), 4, 4);
            }
          } else if (index === 5) {
            ctx.fillStyle = PALETTE.n;
            for (let i = 0; i < 5; i += 1) ctx.fillRect(44 + i * 78, Math.round(H * 0.59 + Math.sin(s.t * 5 + i) * 5), 56, 2);
          } else if (index === 6) {
            ctx.fillStyle = PALETTE.e;
            for (let i = 0; i < 24 * action; i += 1) ctx.fillRect(Math.round(W / 2 + 18 + i), Math.round(H * 0.36 + i * 0.8), 2, 2);
          } else {
            ctx.fillStyle = PALETTE.c;
            for (let i = 0; i < 9; i += 1) ctx.fillRect(x - 28 - i * 5, Math.round(H * 0.58 + (i % 3) * 3), 3, 2);
          }
          ctx.globalAlpha = 1;
          drawText(ctx, bete.nom, W / 2, Math.round(H * 0.76), {
            echelle: 2, couleur: bete.teinte, ombre: "0", centre: true, alpha, espacement: 2
          });
        }
        drawVignette(ctx, W, H, 0.62);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "heros",
      duree: 21,
      musique: "histoire-final",
      dialogues: [
        { at: 0.6, texte: "Mais Aetheria sait répondre à l'abîme." },
        { at: 3.4, texte: "Marinéhote appela la vie." },
        { at: 8, texte: "Connor défia les trônes." },
        { at: 12.6, texte: "Daemon refusa la mort." },
        { at: 17, texte: "Et Dyklanne… leva sa chope. Chacun sa manière de sauver un monde." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // UN PLAN PAR HÉROS. Les quatre alignés en rangée ne racontaient rien
        // et réduisaient chacun à une vignette de 40 px ; ici chaque héros
        // occupe l'écran, avec son ciel, son effet et son nom.
        const INTRO = 2.2;
        const PLAN = DUREE_PLAN_HEROS;
        const index = Math.max(0, Math.min(HEROS_AETHERIA.length - 1, Math.floor((s.t - INTRO) / PLAN)));
        const heros = HEROS_AETHERIA[index];
        const local = s.t - INTRO - index * PLAN;
        // Fondu d'entrée et de sortie DU PLAN, pas du héros : décor et
        // personnage apparaissent et disparaissent ensemble.
        const ouverture = doux(monte(local, 0, 0.55));
        const fermeture = doux(descend(local, PLAN - 0.5, 0.5));
        const presence = s.t < INTRO ? doux(monte(s.t, 1.2, 1)) : Math.min(ouverture, fermeture);

        const solY = Math.round(H * 0.82);
        drawSkyGradient(ctx, W, solY, heros.ciel);
        drawRidge(ctx, {
          largeur: W, base: solY, hauteur: 26, couleur: PALETTE["1"],
          graine: 808 + index * 31, decalage: 0
        });
        drawGround(ctx, {
          x0: 0, x1: W, y: solY, hauteur: H - solY,
          couleur: PALETTE["0"], couleurArete: PALETTE[heros.aura]
        });

        // Colonne de lumière derrière le héros : elle le décolle du fond et
        // donne son ambiance au plan.
        const cx = Math.round(W * 0.5);
        ctx.globalAlpha = presence * 0.2;
        ctx.fillStyle = PALETTE[heros.aura];
        ctx.fillRect(cx - 54, 0, 108, solY);
        ctx.globalAlpha = presence * 0.12;
        ctx.fillRect(cx - 84, 0, 168, solY);
        ctx.globalAlpha = 1;

        // Le portrait. Hauteur commune de référence, corrigée par l'échelle
        // propre au personnage : Dyklanne est un nain, il est plus bas.
        const hauteurBase = Math.round(H * 0.74);
        {
          // Entrée : il monte de quelques pixels en se révélant. Le décalage
          // s'applique au DESSIN, pas à sa position au sol.
          const monteeEntree = Math.round((1 - ouverture) * 14);
          const portrait = geometriePortraitHero(heros, cx, solY, hauteurBase, monteeEntree);
          const { x, y, largeur: l, hauteur: h } = portrait;
          // Ombre au sol, attachée au personnage : elle suit sa largeur et
          // son échelle, donc elle ne peut pas se désolidariser.
          ctx.globalAlpha = presence * 0.5;
          ctx.fillStyle = PALETTE["0"];
          ctx.fillRect(cx - Math.round(l * 0.3), solY - 2, Math.round(l * 0.6), 4);
          ctx.globalAlpha = 1;
          dessinerPortraitHero(ctx, portrait, presence);

          if (local < 0.2 && s.t > INTRO) s.sfx(heros.sfx + "." + index);

          // Effet signature, émis depuis le CORPS du héros et non du centre
          // de l'écran : chacun raconte ce que fait sa carte.
          const rnd = hasardAnime(s, 400 + index);
          if (presence > 0.6 && rnd() < 0.6) {
            if (heros.signature === "vie") {
              // Marinéhote invoque : des motes de lumière montent vers sa main.
              s.par.emit({
                x: cx + (rnd() - 0.5) * l * 0.8, y: solY - 6,
                vx: (rnd() - 0.5) * 10, vy: -26 - rnd() * 26,
                duree: 1.5, couleur: rnd() > 0.5 ? "e" : "f"
              });
            } else if (heros.signature === "trone") {
              // Connor lévite : la poussière tombe de sa cape.
              s.par.emit({
                x: cx + (rnd() - 0.5) * l, y: y + h * 0.5 + rnd() * h * 0.4,
                vx: (rnd() - 0.5) * 8, vy: 12 + rnd() * 18,
                duree: 1.2, couleur: rnd() > 0.5 ? "p" : "d"
              });
            } else if (heros.signature === "foudre") {
              // Daemon : des étincelles bleues jaillissent de son gantelet.
              s.par.emit({
                x: x + l * 0.24, y: y + h * 0.56,
                vx: (rnd() - 0.5) * 60, vy: (rnd() - 0.5) * 50,
                gravite: 40, duree: 0.7, couleur: rnd() > 0.5 ? "m" : "n"
              });
            } else {
              // Dyklanne : la mousse déborde de la chope.
              s.par.emit({
                x: x + l * 0.7, y: y + h * 0.22,
                vx: (rnd() - 0.5) * 12, vy: 16 + rnd() * 14,
                gravite: 30, duree: 0.9, couleur: rnd() > 0.6 ? "7" : "6"
              });
            }
          }
        }

        // Cartouche du nom, en bas à gauche : il ne recouvre jamais le visage.
        if (s.t > INTRO) {
          const nomAlpha = Math.min(doux(monte(local, 0.5, 0.4)), fermeture);
          const yNom = Math.round(H * 0.1);
          ctx.globalAlpha = nomAlpha * 0.72;
          ctx.fillStyle = PALETTE["0"];
          ctx.fillRect(0, yNom - 4, Math.round(W * 0.42), 24);
          ctx.fillStyle = PALETTE[heros.aura];
          ctx.fillRect(0, yNom - 4, 3, 24);
          ctx.globalAlpha = 1;
          drawText(ctx, heros.nom, 12, yNom, {
            echelle: 2, couleur: heros.aura, ombre: "0", espacement: 1, alpha: nomAlpha
          });
          drawText(ctx, heros.titre, 13, yNom + 15, {
            echelle: 1, couleur: "6", ombre: "0", espacement: 1, alpha: nomAlpha * 0.9
          });
        }
        drawVignette(ctx, W, H, 0.5);
      }
    },
    // ---------------------------------------------------------------------
    {
      id: "legendes",
      duree: 17,
      musique: "histoire-rena",
      dialogues: [
        { at: 0.6, texte: "Les siècles ont émoussé les batailles, jamais leur souvenir." },
        { at: 5.2, texte: "Les monstres devinrent des récits." },
        { at: 8.7, texte: "Les héros, des légendes." },
        { at: 12, texte: "Puis quelqu'un eut l'idée brillante de leur donner un cadre." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        drawSkyGradient(ctx, W, H, ["#0b0713", "#1a1224", "#2a1147", "#1a1224"]);

        // Trois transformations successives. Chacune suit le même geste : le
        // héros se fige, un éclat le traverse, il se réduit vers sa place, et
        // le cadre de sa VRAIE carte se referme autour de lui. C'est le moment
        // charnière du prologue — celui qui relie ce qu'on vient de voir à ce
        // qu'on jouera.
        const sujets = [
          { heros: HEROS_AETHERIA[0], at: 4.2, cout: 3, attaque: 1, vie: 5 },
          { heros: HEROS_AETHERIA[1], at: 7.8, cout: 3, attaque: 1, vie: 2 },
          { heros: HEROS_AETHERIA[2], at: 11.4, cout: 3, attaque: 3, vie: 4 }
        ];
        const CARTE_L = 58;
        const CARTE_H = 87;
        const HAUTEUR_HEROS = Math.round(H * 0.62);

        for (let i = 0; i < sujets.length; i += 1) {
          const sujet = sujets[i];
          const heros = sujet.heros;
          const local = s.t - sujet.at;
          if (local < -0.6) continue;
          const cible = { x: W / 2 - CARTE_L / 2 + (i - 1) * 76, y: H * 0.46 - CARTE_H / 2 };

          const fige = monte(local, 0, 0.5);        // le héros s'immobilise
          const eclat = pulse(local, 0.5, 0.12, 0.06, 0.3);
          const reduction = doux(monte(local, 0.68, 0.8));
          const cadre = doux(monte(local, 1.2, 0.6));

          if (reduction < 1) {
            // Le portrait rétrécit et glisse vers l'emplacement de sa carte.
            // Une seule interpolation pilote la taille ET la position : ils ne
            // peuvent donc pas se désynchroniser en cours de route.
            const hauteurAnimee = HAUTEUR_HEROS * (1 - reduction * 0.72);
            const portrait = geometriePortraitHero(heros, W / 2, H * 0.78, hauteurAnimee);
            const departX = portrait.x;
            const departY = portrait.y;
            portrait.x = Math.round(departX + (cible.x + CARTE_L / 2 - portrait.largeur / 2 - departX) * reduction);
            portrait.y = Math.round(departY + (cible.y + 6 - departY) * reduction);
            // Au moment où il se fige, il blanchit : la légende se pétrifie
            // avant de devenir une image.
            dessinerPortraitHero(ctx, portrait);
            if (fige > 0.7 && reduction < 0.25) {
              ctx.globalAlpha = (fige - 0.7) * 1.6 * (1 - reduction * 4);
              ctx.fillStyle = PALETTE["7"];
              ctx.fillRect(portrait.x, portrait.y, portrait.largeur, portrait.hauteur);
              ctx.globalAlpha = 1;
            }
          }
          if (eclat > 0) {
            ctx.globalAlpha = eclat;
            ctx.fillStyle = PALETTE["7"];
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
            s.sfx("histoire.legende." + i);
          }
          if (cadre > 0) {
            drawSpellahoCard(ctx, Math.round(cible.x), Math.round(cible.y), CARTE_L, CARTE_H, {
              teinte: heros.aura,
              alpha: cadre,
              art: getStoryImage(heros.carte === "roi-sorcier-connor" ? "connor" : heros.id),
              nom: heros.nom.toLocaleUpperCase("fr"),
              cout: sujet.cout,
              attaque: sujet.attaque,
              vie: sujet.vie
            });
            const rnd = hasardAnime(s, 610 + i);
            if (cadre > 0.9 && rnd() < 0.2) {
              s.par.emit({
                x: cible.x + rnd() * CARTE_L, y: cible.y + rnd() * CARTE_H,
                vx: (rnd() - 0.5) * 12, vy: -8 - rnd() * 12,
                duree: 1.1, couleur: heros.aura
              });
            }
          }
        }
        drawVignette(ctx, W, H, 0.55);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "taverne",
      duree: 17,
      musique: "histoire-taverne",
      dialogues: [
        { at: 0.7, texte: "Dans les tavernes, on rejoua d'abord les vieilles batailles." },
        { at: 5.3, texte: "Pour se souvenir. Pour apprendre. Et, soyons honnêtes, pour gagner." },
        { at: 10.4, texte: "Les cartes trouvèrent leurs règles, leurs couleurs, leurs maîtres." },
        { at: 14, texte: "Ce jeu prit un nom : Spellaho." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Intérieur chaud : murs de bois, cheminée, tables.
        ctx.fillStyle = PALETTE.a;
        ctx.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 6) {
          ctx.fillStyle = y % 12 === 0 ? PALETTE.b : PALETTE.a;
          ctx.fillRect(0, y, W, 5);
        }
        // Cheminée à gauche : c'est elle qui éclaire toute la scène.
        const feu = 0.75 + Math.sin(s.t * 7) * 0.12 + Math.sin(s.t * 3.3) * 0.08;
        const fx = 46;
        const fy = Math.round(H * 0.52);
        ctx.fillStyle = PALETTE["3"];
        ctx.fillRect(fx - 24, fy - 34, 52, 62);
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(fx - 18, fy - 22, 40, 44);
        for (let r = 22; r > 0; r -= 3) {
          ctx.globalAlpha = feu * 0.1;
          ctx.fillStyle = r > 12 ? PALETTE.r : PALETTE.e;
          ctx.fillRect(fx - r + 2, fy + 14 - r, r * 2 - 4, r);
        }
        ctx.globalAlpha = 1;
        s.sfx("histoire.feu");
        const rnd = hasardAnime(s, 707);
        if (rnd() < 0.4) {
          s.par.emit({
            x: fx + (rnd() - 0.5) * 22, y: fy + 12,
            vx: (rnd() - 0.5) * 8, vy: -18 - rnd() * 14,
            gravite: 3, duree: 1.5, couleur: rnd() > 0.5 ? "r" : "e"
          });
        }
        // Lueur générale de la pièce
        ctx.globalAlpha = 0.12 * feu;
        ctx.fillStyle = PALETTE.d;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;

        drawSprite(ctx, TAVERNE, W - 130, 18, { echelle: 2, alpha: 0.5 });

        // La table de jeu, au centre : deux joueurs, des spectateurs.
        const tx = Math.round(W * 0.56);
        const ty = Math.round(H * 0.72);
        ctx.fillStyle = PALETTE.b;
        ctx.fillRect(tx - 62, ty, 124, 8);
        ctx.fillStyle = PALETTE.c;
        ctx.fillRect(tx - 62, ty, 124, 2);
        ctx.fillStyle = PALETTE.a;
        ctx.fillRect(tx - 54, ty + 8, 5, 16);
        ctx.fillRect(tx + 49, ty + 8, 5, 16);

        drawSprite(ctx, FIGURANT, tx - 78, ty - 26, { echelle: 4, teinte: PALETTE["1"] });
        drawSprite(ctx, FIGURANT, tx + 62, ty - 26, { echelle: 4, teinte: PALETTE["1"], miroir: true });
        for (let i = 0; i < 3; i += 1) {
          const bob = Math.sin(s.t * 1.6 + i * 2) * 1.5;
          drawSprite(ctx, FIGURANT, tx - 40 + i * 42, Math.round(ty - 44 + bob), {
            echelle: 3, teinte: PALETTE["2"]
          });
        }
        drawSprite(ctx, CHOPE, tx - 20, ty - 12, { echelle: 2 });

        // Une carte est posée sur la table, puis une petite créature en sort.
        const pose = monte(s.t, 11.5, 0.9);
        if (pose > 0) {
          const px = tx + 6;
          const py = ty - 4 - (1 - doux(pose)) * 30;
          drawSpellahoCard(ctx, Math.round(px), Math.round(py), 18, 27, {
            teinte: "u", art: getStoryImage("claudia"), nom: "CLAUDIA", sprite: MAGE
          });
          if (pose >= 1) s.sfx("card.place");
        }
        const riposte = monte(s.t, 13.2, 0.65);
        if (riposte > 0) {
          drawSpellahoCard(ctx, Math.round(tx - 28), Math.round(ty - 6 - doux(riposte) * 9), 18, 27, {
            teinte: "e", art: getStoryImage("johanna"), nom: "JOHANNA", sprite: CHEVALIER,
            alpha: doux(riposte)
          });
        }
        const invocation = monte(s.t, 12.8, 0.6);
        if (invocation > 0) {
          const ix = tx + 8;
          const iy = ty - 22 - doux(invocation) * 6;
          const eclat = pulse(s.t, 12.8, 0.14, 0.05, 0.4);
          if (eclat > 0) {
            ctx.globalAlpha = eclat * 0.8;
            ctx.fillStyle = PALETTE.v;
            ctx.fillRect(ix - 14, iy - 14, 40, 40);
            ctx.globalAlpha = 1;
            s.sfx("creature.summon");
          }
          drawSprite(ctx, MINI_CREATURE, Math.round(ix), Math.round(iy + Math.sin(s.t * 5) * 1.5), {
            echelle: 2, alpha: doux(invocation)
          });
        }
        // À l'annonce du nom, les spectateurs lèvent leur chope. Ce petit
        // mouvement clôt la scène sur une chaleur collective.
        const toast = pulse(s.t, 14, 0.35, 1.5, 0.8);
        if (toast > 0) {
          for (let i = 0; i < 3; i += 1) {
            drawSprite(ctx, CHOPE, tx - 42 + i * 42, Math.round(ty - 54 - toast * 8), {
              echelle: 1, alpha: toast
            });
          }
        }
        brume(ctx, s, 10, 40, 0.2);
        drawVignette(ctx, W, H, 0.55);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "partout",
      duree: 14,
      dialogues: [
        { at: 0.6, texte: "Bientôt, Spellaho quitta les tavernes." },
        { at: 4, texte: "On y joua dans les villages, les académies et les casernes." },
        { at: 8.2, texte: "Même les palais s'y mirent. Les couronnes détestent perdre, comme tout le monde." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Quatre vignettes qui se remplissent l'une après l'autre : un
        // montage, sans jamais couper brutalement.
        const LIEUX = [
          { nom: "TAVERNE", fond: "a", accent: "r", teinte: "b" },
          { nom: "VILLAGE", fond: "g", accent: "j", teinte: "h" },
          { nom: "ACADEMIE", fond: "s", accent: "v", teinte: "t" },
          { nom: "PALAIS", fond: "k", accent: "e", teinte: "l" }
        ];
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);
        const lw = Math.floor(W / 2);
        const lh = Math.floor(H / 2);
        for (let i = 0; i < LIEUX.length; i += 1) {
          const lieu = LIEUX[i];
          const entree = doux(monte(s.t, 0.6 + i * 2.6, 0.7));
          if (entree <= 0) continue;
          const x = (i % 2) * lw;
          const y = Math.floor(i / 2) * lh;
          ctx.globalAlpha = entree;
          ctx.fillStyle = PALETTE[lieu.fond];
          ctx.fillRect(x, y, lw - 1, lh - 1);
          // Chaque lieu a maintenant sa propre silhouette architecturale :
          // bois de taverne, village boisé, tours d'académie, palais fortifié.
          if (i === 0) {
            drawSprite(ctx, TAVERNE, x + 8, y + 20, { echelle: 2, alpha: entree * 0.48 });
          } else if (i === 1) {
            drawForest(ctx, { x0: x + 6, x1: x + lw - 6, base: y + lh - 27, densite: 0.7, graine: 81, teintes: ["g", "h", "i"] });
          } else if (i === 2) {
            drawCity(ctx, { x0: x + 8, x1: x + lw - 8, base: y + lh - 26, graine: 122, temps: s.t, teinte: "2", teinteToit: "t", lumiere: "v" });
          } else {
            drawSprite(ctx, CHATEAU, x + Math.round(lw / 2) - 24, y + 28, { echelle: 3, alpha: entree * 0.62 });
          }
          // Des joueurs autour d'une table, point commun de tout Aetheria.
          ctx.fillStyle = PALETTE[lieu.teinte];
          ctx.fillRect(x + 6, y + lh - 26, lw - 13, 20);
          ctx.fillStyle = PALETTE.b;
          ctx.fillRect(x + 26, y + lh - 34, lw - 53, 5);
          for (let j = 0; j < 2; j += 1) {
            drawSprite(ctx, FIGURANT, x + 16 + j * (lw - 46), y + lh - 50, {
              echelle: 3, teinte: PALETTE["0"], miroir: j === 1
            });
          }
          // La carte posée scintille : c'est le point commun de tous ces lieux.
          const clin = 0.5 + Math.sin(s.t * 5 + i) * 0.5;
          ctx.globalAlpha = entree * (0.4 + clin * 0.6);
          drawSpellahoCard(ctx, x + Math.floor(lw / 2) - 4, y + lh - 38, 8, 12, {
            teinte: lieu.accent, alpha: entree * (0.55 + clin * 0.45),
            sprite: i % 2 ? MAGE : CHEVALIER
          });
          ctx.globalAlpha = entree;
          drawText(ctx, lieu.nom, x + lw / 2, y + 10, {
            echelle: 1, couleur: lieu.accent, ombre: "0", centre: true, espacement: 2
          });
          ctx.globalAlpha = 1;
        }
        drawVignette(ctx, W, H, 0.5);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "memoire",
      duree: 12,
      musique: "histoire-rena",
      dialogues: [
        { at: 0.6, texte: "Chaque carte garde une trace de ce qui fut." },
        { at: 4.5, texte: "Un exploit. Une faute. Parfois une menace qui n'attend qu'une main." },
        { at: 8.5, texte: "Joue-la sans mémoire, et tu ne verras que ses chiffres." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        drawSkyGradient(ctx, W, H, ["#0b0713", "#1a1224", "#2d2038", "#1a1224"]);
        const CARTES = [
          { teinte: "e", at: 0.8, art: "marinehote", nom: "MARINEHOTE", cout: 5, attaque: 4, vie: 6 },
          { sprite: MAGE, teinte: "u", at: 4.5, art: "claudia", nom: "CLAUDIA", cout: 6, attaque: 4, vie: 5 },
          { sprite: MAGE, teinte: "i", at: 8.2, art: "rena", nom: "RENA", cout: 8, attaque: 8, vie: 8 }
        ];
        for (let i = 0; i < CARTES.length; i += 1) {
          const carte = CARTES[i];
          const local = s.t - carte.at;
          if (local < 0) continue;
          // Chaque carte entre au centre, puis glisse vers sa place.
          const entree = doux(monte(local, 0, 0.55));
          const rangement = doux(monte(local, 1.6, 1));
          const l = Math.round(46 - rangement * 14);
          const h = Math.round(69 - rangement * 21);
          const cx = W / 2 + rangement * ((i - 1) * 62);
          const cy = H * 0.48 + rangement * 6;
          const x = Math.round(cx - l / 2);
          const y = Math.round(cy - h / 2);
          ctx.globalAlpha = entree;
          // Halo : la carte « inquiétante » du troisième temps pulse.
          const menace = i === 2 ? 0.5 + Math.sin(s.t * 6) * 0.5 : 0.35;
          ctx.globalAlpha = entree * menace * 0.5;
          ctx.fillStyle = PALETTE[carte.teinte];
          ctx.fillRect(x - 6, y - 6, l + 12, h + 12);
          ctx.globalAlpha = entree;
          drawSpellahoCard(ctx, x, y, l, h, {
            teinte: carte.teinte,
            alpha: entree,
            art: getStoryImage(carte.art),
            nom: carte.nom,
            cout: carte.cout,
            attaque: carte.attaque,
            vie: carte.vie,
            sprite: carte.sprite
          });
          ctx.globalAlpha = 1;
          if (local < 0.14) s.sfx("card.appear");
        }
        drawVignette(ctx, W, H, 0.55);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "joueur",
      duree: 14,
      musique: "histoire-final",
      dialogues: [
        { at: 0.7, texte: "Mais une légende n'appartient jamais tout à fait au passé." },
        { at: 4.8, texte: "Elle attend une table, un deck… et quelqu'un prêt à choisir." },
        { at: 9.2, texte: "Cette fois, ce quelqu'un, c'est toi." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Vue de dos, par-dessus l'épaule : le joueur, c'est toi.
        ctx.fillStyle = PALETTE["1"];
        ctx.fillRect(0, 0, W, H);
        const feu = 0.6 + Math.sin(s.t * 6) * 0.1;
        ctx.globalAlpha = 0.16 * feu;
        ctx.fillStyle = PALETTE.d;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;

        // Table en perspective simple : un trapèze de bois.
        const ty = Math.round(H * 0.6);
        for (let y = ty; y < H; y += 1) {
          const k = (y - ty) / (H - ty);
          const marge = Math.round(70 * (1 - k));
          ctx.fillStyle = k < 0.06 ? PALETTE.c : PALETTE.b;
          ctx.fillRect(marge, y, W - marge * 2, 1);
        }
        // Le joueur n'est plus une masse noire générique : la référence
        // fournie devient un véritable sprite 16-bit vu de dos. Son chapeau
        // de paille et sa veste rouge restent reconnaissables sans détourner
        // le regard du deck posé devant lui.
        const respiration = Math.round(Math.sin(s.t * 2.4));
        const joueurEchelle = 2;
        const joueurX = Math.round(W / 2 - spriteWidth(JOUEUR_DOS, joueurEchelle) / 2);
        const joueurY = H - spriteHeight(JOUEUR_DOS, joueurEchelle) + 7 + respiration;
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(joueurX - 8, H - 9, spriteWidth(JOUEUR_DOS, joueurEchelle) + 16, 9);
        ctx.globalAlpha = 1;
        drawSprite(ctx, JOUEUR_DOS, joueurX, joueurY, { echelle: joueurEchelle });

        // Le deck posé sur la table.
        const deckX = Math.round(W / 2 - spriteWidth(DECK, 3) / 2);
        const deckY = Math.round(H * 0.66);
        drawSprite(ctx, DECK, deckX, deckY, { echelle: 3 });

        // Une main entre dans le champ et pioche la première carte.
        const geste = doux(monte(s.t, 9, 1.2));
        if (geste > 0) {
          const mx = Math.round(W / 2 + 40 - geste * 34);
          const my = Math.round(H - 40 - geste * 18);
          ctx.fillStyle = PALETTE["6"];
          ctx.fillRect(mx, my, 14, 10);
          ctx.fillStyle = PALETTE["5"];
          ctx.fillRect(mx, my + 10, 14, 6);
          if (geste > 0.96) s.sfx("card.draw");
        }
        const pioche = doux(monte(s.t, 10.2, 1.4));
        if (pioche > 0) {
          // Gros plan : la carte monte vers le joueur en grandissant.
          const l = Math.round(22 + pioche * 40);
          const h = Math.round(33 + pioche * 60);
          const x = Math.round(W / 2 - l / 2);
          const y = Math.round(deckY - pioche * 46);
          ctx.globalAlpha = pioche * 0.4;
          ctx.fillStyle = PALETTE.u;
          ctx.fillRect(x - 8, y - 8, l + 16, h + 16);
          ctx.globalAlpha = 1;
          drawSpellahoCard(ctx, x, y, l, h, {
            teinte: "e", art: getStoryImage("marinehote"), nom: "MARINEHOTE",
            cout: 3, attaque: 1, vie: 5
          });
          const rnd = hasardAnime(s, 901);
          if (rnd() < 0.3) {
            s.par.emit({
              x: x + rnd() * l, y: y + h,
              vx: (rnd() - 0.5) * 16, vy: -14 - rnd() * 16,
              duree: 1.2, couleur: rnd() > 0.5 ? "e" : "v"
            });
          }
        }
        drawVignette(ctx, W, H, 0.6);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "logo",
      duree: 11,
      dialogues: [
        { at: 4, texte: "Aetheria t'a confié ses légendes. À toi d'en mériter une." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);

        // Le logo se compose depuis une poussière magique qui converge.
        const rassemblement = doux(monte(s.t, 0.6, 2.2));
        const rnd = hasardAnime(s, 999);
        if (rassemblement < 1 && rnd() < 0.9) {
          const angle = rnd() * Math.PI * 2;
          const dist = 120 + rnd() * 90;
          s.par.emit({
            x: W / 2 + Math.cos(angle) * dist,
            y: H * 0.44 + Math.sin(angle) * dist * 0.6,
            vx: -Math.cos(angle) * dist * 0.85,
            vy: -Math.sin(angle) * dist * 0.5,
            duree: 1.1, couleur: ["e", "u", "m", "i", "q"][Math.floor(rnd() * 5)]
          });
        }

        // Six dos de cartes dessinent un cercle avant de se ranger derrière
        // le titre : toutes les familles convergent vers Spellaho.
        const familles = ["e", "u", "m", "i", "q", "v"];
        for (let i = 0; i < familles.length; i += 1) {
          const angle = i * Math.PI / 3 + s.t * 0.16;
          const range = doux(monte(s.t, 2.2, 2.2));
          const rayon = 88 - range * 48;
          const cx = W / 2 + Math.cos(angle) * rayon;
          const cy = H * 0.44 + Math.sin(angle) * rayon * 0.48;
          drawCardFrame(ctx, Math.round(cx - 7), Math.round(cy - 10), 14, 21, {
            teinte: familles[i], fond: "1", alpha: 0.36 + range * 0.42
          });
        }

        const logo = doux(monte(s.t, 2.4, 1.4));
        if (logo > 0) {
          if (s.t > 2.5) s.sfx("histoire.logo");
          // Lueur derrière le titre
          ctx.globalAlpha = logo * (0.2 + Math.sin(s.t * 2.2) * 0.06);
          ctx.fillStyle = PALETTE.d;
          ctx.fillRect(0, Math.round(H * 0.34), W, 46);
          ctx.globalAlpha = 1;
          drawText(ctx, "SPELLAHO", W / 2, Math.round(H * 0.36), {
            echelle: 5, couleur: "e", ombre: "o", centre: true, espacement: 2, alpha: logo
          });
        }
        const phrase = doux(monte(s.t, 4.2, 1.6));
        if (phrase > 0) {
          drawText(ctx, "LES LEGENDES D'AETHERIA", W / 2, Math.round(H * 0.6), {
            echelle: 1, couleur: "6", ombre: "0", centre: true, espacement: 2, alpha: phrase
          });
          drawText(ctx, "A TOI D'ECRIRE LA SUITE", W / 2, Math.round(H * 0.68), {
            echelle: 1, couleur: "6", ombre: "0", centre: true, espacement: 2, alpha: phrase
          });
        }
        drawVignette(ctx, W, H, 0.5);
      }
    }
  ]
});

// Un seul chapitre pour l'instant, mais l'écran Histoire lit CE tableau :
// ajouter un chapitre 2 se fera ici, sans toucher au moteur ni à l'écran.
export const CHAPITRES = Object.freeze([PROLOGUE]);
