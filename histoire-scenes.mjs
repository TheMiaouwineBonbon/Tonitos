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
  drawTavernWall, drawTavernCeiling, drawTavernFloor, drawFireplace, drawTavernBar,
  drawBarrel, drawTavernTable, drawCandle, drawTavernWindow,
  drawCastle, drawCastleWall, drawVillage,
} from "./histoire-art.mjs?v=20260824-aetheria-5";
import {
  drawVillageScene, drawAcademyScene, drawPalaceScene, drawHouse, drawTree, drawWell, bois,
  drawOak, drawPine, drawBush, drawCloud, drawTinyPerson, drawCart, drawFence,
} from "./histoire-lieux.mjs?v=20260824-aetheria-5";
import {
  ditherFill, makeRandom, spriteWidth, spriteHeight
} from "./histoire-art.mjs?v=20260824-aetheria-5";
import { drawSky } from "./histoire-ciel.mjs?v=20260824-aetheria-5";
import {
  PALETTES, ton, relief, estomper
} from "./histoire-palettes.mjs?v=20260824-aetheria-5";
import { getStoryImage } from "./histoire-assets.mjs?v=20260824-aetheria-5";
import { drawText, mesurerTexte } from "./histoire-fonte.mjs?v=20260824-aetheria-5";
import {
  MONSTRES, HEROS, CHATEAU, TAVERNE, LIVRE, DECK, CHOPE,
  DIEU_SILHOUETTE, MAIN_DIVINE, OEIL_DIVIN, FIGURANT, SOLDAT_AZUR, SOLDAT_CARMIN,
  EPEISTE_AZUR, EPEISTE_CARMIN, LANCIER_AZUR, LANCIER_CARMIN,
  PORTE_ETENDARD_AZUR, PORTE_ETENDARD_CARMIN, SOLDAT_LOURD_AZUR, SOLDAT_LOURD_CARMIN,
  MINI_CREATURE, CHEVALIER, MAGE, DRAGON, DEMON, JOUEUR_DOS,
  CLIENT_DOS, CLIENT_PROFIL, CLIENT_FACE, DYKLANNE_ASSIS, TAVERNIER, ENFANT,
  ETUDIANT_BLEU, ETUDIANT_VIOLET, PROFESSEUR,
  NOBLE_ROUGE, NOBLE_BLEU, GARDE_ROYAL
} from "./histoire-sprites.mjs?v=20260824-aetheria-5";
import { HEROS_AETHERIA, DUREE_PLAN_HEROS } from "./histoire-heros.mjs?v=20260824-aetheria-5";
import { DIEUX_AETHERIA, DIEUX_PAR_ID } from "./histoire-dieux.mjs?v=20260824-aetheria-5";
import { Monde, COUCHES } from "./histoire-monde.mjs?v=20260824-aetheria-5";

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

// --- Bestiaire d'Aetheria -------------------------------------------------
// De VRAIES cartes du jeu, choisies pour couvrir les familles du prologue et
// pour leur silhouette. Les statistiques sont celles de data/cards.json : la
// cinématique ne réinvente rien, elle montre ce qu'on trouvera dans un deck.
//
// Ces créatures ne sont pas détourées : leurs illustrations sont des scènes
// peintes entières (le Kraken engloutit un navire), pas des personnages sur
// fond neutre. Elles s'affichent donc dans une fenêtre d'illustration — ce qui
// est exactement le propos : ce sont les cartes elles-mêmes.
const BESTIAIRE = Object.freeze([
  { cle: "dragonRouge", nom: "DRAGON ROUGE", famille: "Dragon", teinte: "q", cout: 4, attaque: 4, vie: 3 },
  { cle: "nazar", nom: "ARCHIDIABLE NAZAR", famille: "Archidiable", teinte: "t", cout: 5, attaque: 4, vie: 4 },
  { cle: "kraken", nom: "KRAKEN", famille: "Terreur des mers", teinte: "m", cout: 7, attaque: 7, vie: 8 },
  { cle: "robotDivin", nom: "CREATION DIVINE", famille: "Robot antique", teinte: "y", cout: 9, attaque: 9, vie: 11 },
  { cle: "tigreZombie", nom: "TIGRE ZOMBIE", famille: "Mort-vivant", teinte: "i", cout: 3, attaque: 5, vie: 2 },
  { cle: "orcContamine", nom: "ORC CONTAMINE", famille: "Orc parasité", teinte: "h", cout: 4, attaque: 5, vie: 3 }
]);

// --- Décors réutilisés ----------------------------------------------------
// Trois scènes montrent Aetheria : elles partagent le même panorama, à des
// moments différents de son histoire.
//
// DIRECTION DE LUMIÈRE
// --------------------
// Elle vient de la GAUCHE, et tout le plan la respecte : façades ouest
// éclairées, flancs est dans l'ombre, ombres portées vers la droite au pied
// des bâtiments et des arbres. C'est ce seul choix qui donne du volume — sans
// lui, chaque bâtiment était un aplat de la même valeur et la scène semblait
// dessinée à plat.
const LUMIERE = -1;

// Compose les matières d'un bâtiment à partir d'une palette de scène.
// Chaque maison reçoit SA couverture : c'est ce qui casse la masse brune
// uniforme que formait le faubourg quand toutes les maisons partageaient le
// même toit et le même enduit.
const ENDUITS_CIVILS_JOUR = Object.freeze([
  ["#fff0c9", "#e7c78e", "#b78f63", "#795d43"],
  ["#edf1d3", "#cbd6a8", "#96a678", "#637052"],
  ["#e6eef3", "#bfd0dc", "#8ea4b5", "#5c7080"],
  ["#f3ddd0", "#d9b19b", "#aa7e6b", "#704f44"]
]);

function matBatiment(pal, toiture = "tuile", variante = 0) {
  // Le château est en pierre de taille ivoire. Les maisons civiles utilisent
  // au contraire des enduits colorés et, quand elles sont maçonnées, la pierre
  // plus sombre du rempart. Cette différence de matière empêche le faubourg de
  // se fondre dans la silhouette du palais sans ternir le panorama.
  const enduitCivil = pal.nuit
    ? pal.matieres.enduit
    : ENDUITS_CIVILS_JOUR[variante % ENDUITS_CIVILS_JOUR.length];
  return {
    enduit: enduitCivil,
    pierre: pal.matieres.rempart || pal.matieres.pierre,
    bois: pal.matieres.bois,
    toit: pal.matieres[toiture] || pal.matieres.tuile,
    lueur: pal.matieres.lueur,
    or: pal.matieres.or,
    // Une fenêtre éteinte reflète le ciel : sans cela, le village ressemblait
    // à une guirlande où chaque carreau était allumé.
    reflet: pal.ciel[pal.nuit ? 1 : 2],
    fumee: pal.nuit ? pal.matieres.enduit[2] : pal.matieres.enduit[1],
    creux: pal.nuit ? "#080c1c" : "#2a2318"
  };
}

function matChateau(pal) {
  return {
    pierre: pal.matieres.pierre,
    toit: pal.matieres.tuile,
    bois: pal.matieres.bois,
    fer: pal.matieres.fer,
    or: pal.matieres.or,
    banniere: pal.matieres.banniere,
    lueur: pal.matieres.lueur,
    creux: pal.nuit ? "#060a18" : "#241c2a"
  };
}

// Panorama d'Aetheria : la vue qui doit donner envie d'y vivre.
//
// DIRECTION CHROMATIQUE
// ---------------------
// Tout le décor tirait ses couleurs d'une gamme unique dont les sept valeurs
// neutres étaient teintées de violet. Montagnes, château, remparts, toitures et
// ciel nocturne sortaient donc du même gris-violet, et l'image entière se
// lisait comme une seule masse froide : aucun point focal, aucune profondeur.
//
// Ici, la scène choisit une PALETTE (histoire-palettes.mjs) et chaque plan y
// puise sa propre matière. La séparation se fait par la TEINTE autant que par
// la valeur : la pierre est un gris chaud, les reliefs lointains un bleu
// lavande froid, la végétation de vrais verts. Et la nuit n'est pas un filtre
// violet posé sur le jour — c'est une seconde palette où chaque matière garde
// sa couleur locale, refroidie, pendant que les fenêtres se réchauffent.
function panoramaAetheria(ctx, s, options = {}) {
  const { camera = 0, corruption = 0, cielSombre = 0, temps = 0 } = options;
  const { W, H } = s;
  // 0,64 : la boîte de dialogue couvre le quart bas de l'image, et le village
  // comme le château y disparaissaient pendant que Rena parle.
  const solY = Math.round(H * 0.64);
  const monde = new Monde(W, H);
  monde.reinitialiser(solY);
  monde.camera.x = camera;

  const nuit = cielSombre > 0.5;
  // AETHERIA BRÛLÉE passe par la MÊME mécanique que le jour et la nuit, avec
  // sa propre palette. Le monde corrompu était auparavant obtenu en dérivant
  // vers l'ancienne gamme sombre à trente-six endroits — un violet saturé posé
  // sur le sol pendant que les toits restaient rouge vif. Cela se lisait comme
  // un filtre, pas comme une ruine, et le violet cessait d'être réservé aux
  // tensions divines. Ici, chaque matière garde son identité mais perd sa
  // saturation, et seule la braise reste vive.
  const pal = corruption > 0.5
    ? PALETTES.aetheriaCendre
    : nuit ? PALETTES.aetheriaNuit : PALETTES.aetheriaJour;
  const mCastle = matChateau(pal);

  // ANCRE DE LA CITÉ. Toute la ville et sa forteresse vivaient à droite de
  // `W`, et le château — 184 px de large — débordait du bord droit du cadre
  // pendant tout le plan : on n'en voyait jamais que la moitié gauche. Cette
  // ancre décale l'ensemble d'un demi-château vers la gauche, si bien que
  // l'ouvrage tient entier dans l'image du début à la fin du travelling, et
  // que le regard trouve enfin un point focal complet.
  const CITE = -168;
  const ECHELLE_CHATEAU = 1.02;
  const xCite = (u) => monde.x(u + CITE, "BATIMENTS");
  const cite = (u) => u + CITE;

  // === CIEL ==============================================================
  // Le ciel vient de la palette, y compris après la guerre : il gardait un
  // dégradé violet écrit sur place, seul reste de l'ancienne gamme dans ce plan.
  drawSkyGradient(ctx, W, solY, pal.ciel);

  // NUIT : la lune, les étoiles et les six signatures divines. La scène « Six
  // puissances veillaient sur un seul monde » ne peut pas se contenter d'un
  // ciel assombri — c'est ici que les dieux commencent à marquer le monde.
  if (nuit && corruption <= 0.5) {
    const rndEtoiles = makeRandom(2027);
    for (let i = 0; i < 120; i += 1) {
      const ex = Math.round(rndEtoiles() * W);
      const ey = Math.round(rndEtoiles() * solY * 0.82);
      // Scintillement : chaque étoile a sa propre période, jamais un clignotant
      // synchrone. Les plus basses sont plus pâles (épaisseur d'atmosphère).
      const brillance = Math.sin(temps * (1.1 + rndEtoiles() * 2.4) + i) * 0.5 + 0.5;
      const hauteur = 1 - ey / (solY * 0.82);
      if (brillance * hauteur < 0.22) continue;
      ctx.fillStyle = brillance > 0.78 ? "#ffffff" : brillance > 0.5 ? "#cfe0ff" : "#8fa3d6";
      ctx.fillRect(ex, ey, 1, 1);
      // Quelques étoiles plus vives portent une croisée de diffraction.
      if (brillance > 0.93 && rndEtoiles() > 0.7) {
        ctx.fillStyle = "#9fb8ee";
        ctx.fillRect(ex - 1, ey, 3, 1);
        ctx.fillRect(ex, ey - 1, 1, 3);
      }
    }
    // Lune gibbeuse, haut à gauche — d'où vient la lumière de toute la scène.
    const lx = Math.round(W * 0.16);
    const ly = Math.round(solY * 0.22);
    for (let dy = -11; dy <= 11; dy += 1) {
      for (let dx = -11; dx <= 11; dx += 1) {
        if (dx * dx + dy * dy > 121) continue;
        // Terminateur : le croissant d'ombre est décalé vers la droite.
        const eclaire = (dx + 3) * (dx + 3) + dy * dy > 46;
        ctx.fillStyle = eclaire
          ? (dx * dx + dy * dy > 96 ? "#c9d8f5" : "#f2f6ff")
          : "#a3b4d8";
        ctx.fillRect(lx + dx, ly + dy, 1, 1);
      }
    }
    // Mers lunaires : trois taches, sinon le disque est un cercle plat.
    ctx.fillStyle = "#cdd9ef";
    ctx.fillRect(lx - 3, ly - 4, 4, 3);
    ctx.fillRect(lx + 1, ly + 2, 5, 4);
    ctx.fillRect(lx - 5, ly + 3, 3, 2);
    // Halo : une vraie couronne circulaire qui s'éteint vers l'extérieur. Deux
    // segments horizontaux posés au-dessus et au-dessous donnaient une boîte
    // grise autour du disque, pas une lueur.
    for (let r = 12; r < 22; r += 1) {
      ctx.globalAlpha = 0.1 * (1 - (r - 12) / 10);
      ctx.fillStyle = "#a8bce8";
      for (let a = 0; a < 64; a += 1) {
        const t = (a / 64) * Math.PI * 2;
        ctx.fillRect(lx + Math.round(Math.cos(t) * r), ly + Math.round(Math.sin(t) * r), 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    // LES SIX PUISSANCES. Six voiles d'aurore, chacun de la couleur de son
    // élément : c'est la couleur qui les nomme, pas une silhouette. Le langage
    // chromatique du jeu commence ici, très en amont de leur apparition.
    const SIGNATURES = [
      "#ff7a3c", "#4fd8e8", "#5fc45a", "#ffd96b", "#a86ff0", "#f26a9a"
    ];
    for (let i = 0; i < SIGNATURES.length; i += 1) {
      const phase = temps * 0.22 + i * 1.05;
      const cx = Math.round(W * (0.1 + i * 0.16) + Math.sin(phase) * 18);
      const cy = Math.round(solY * (0.14 + (i % 3) * 0.09));
      const pulsation = Math.sin(temps * 0.6 + i * 1.7) * 0.5 + 0.5;
      ctx.globalAlpha = 0.05 + pulsation * 0.09;
      ctx.fillStyle = SIGNATURES[i];
      for (let j = 0; j < 16; j += 1) {
        const l = Math.round(26 - Math.abs(j - 8) * 2.4);
        if (l <= 0) continue;
        ctx.fillRect(cx - Math.round(l / 2), cy + j - 8, l, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  // Trois couches de nuages, de profondeurs et de vitesses différentes. Elles
  // partagent la caméra et le temps de scène du reste du monde : elles ne
  // peuvent donc pas rester une frame en arrière.
  // La trouée au-dessus du château évite qu'une masse nuageuse ne vienne
  // écraser la lisibilité du point focal.
  drawSky(ctx, {
    largeur: W, hauteur: solY, camera, temps,
    ambiance: corruption > 0.5 ? "orage" : nuit ? "nuit" : "jour",
    trouee: xCite(W - 40 + 92),
    densite: nuit ? 0.6 : 1
  });
  // Deux petites volées, à des altitudes et vitesses différentes. Le battement
  // change d'un pixel : assez pour donner de la vie, jamais assez pour attirer
  // le regard loin du château.
  if (!nuit && corruption <= 0.5) {
    for (let groupe = 0; groupe < 2; groupe += 1) {
      const derive = ((temps * (3.5 + groupe) + groupe * 173) % (W + 80)) - 40;
      const altitude = 43 + groupe * 25;
      for (let i = 0; i < 4 + groupe; i += 1) {
        const bx = Math.round(derive + i * 7 + Math.sin(i * 2.1) * 3);
        const by = altitude + Math.round(Math.sin(temps * 2.6 + i * 1.7 + groupe) * 2);
        ctx.fillStyle = groupe === 0 ? "#31496c" : "#26394f";
        const ailesHautes = Math.sin(temps * 5.4 + i) > 0;
        ctx.fillRect(bx, by, 1, 1);
        ctx.fillRect(bx - 1, by + (ailesHautes ? -1 : 1), 1, 1);
        ctx.fillRect(bx + 1, by + (ailesHautes ? -1 : 1), 1, 1);
      }
    }
  }

  // === RELIEF : TROIS PLANS ==============================================
  // La distance se lit à la TEINTE et au CONTRASTE, pas à la taille : le plan
  // du fond est presque de la couleur du ciel, le plan proche est vert et
  // franc. Auparavant les trois chaînes partageaient le même violet, à une
  // valeur près, et la profondeur s'effondrait.
  const sombre = corruption > 0.5;
  // Les hautes cimes, très loin : ce sont elles qui doivent DOMINER l'image.
  // Elles montent bien plus haut qu'avant et leur silhouette est escarpée, là
  // où les trois chaînes empilées se lisaient comme trois bandes horizontales.
  drawRidge(ctx, {
    largeur: W, base: Math.round(H * 0.415), hauteur: 74,
    couleur: relief(pal, "loin", 1),
    couleurOmbre: relief(pal, "loin", 2),
    couleurNeige: [relief(pal, "neige", 0), relief(pal, "neige", 2)],
    graine: 1337, decalage: Math.round(camera * COUCHES.CIEL),
    neige: 0.62, rugosite: 0.82, escarpement: 1.9, lumiere: LUMIERE
  });
  drawRidge(ctx, {
    largeur: W, base: Math.round(H * 0.485), hauteur: 52,
    couleur: relief(pal, "moyen", 1),
    couleurOmbre: relief(pal, "moyen", 2),
    couleurNeige: [relief(pal, "neige", 1), relief(pal, "neige", 3)],
    graine: 4242, decalage: Math.round(camera * COUCHES.FOND_LOINTAIN),
    neige: 0.34, rugosite: 0.86, escarpement: 1.7, lumiere: LUMIERE
  });
  // Collines boisées, au contact du village : vertes, donc franchement
  // séparées des bleus du fond.
  drawRidge(ctx, {
    largeur: W, base: Math.round(H * 0.552), hauteur: 30,
    couleur: relief(pal, "proche", 1),
    couleurOmbre: relief(pal, "proche", 2),
    couleurCrete: relief(pal, "proche", 0),
    graine: 909, decalage: Math.round(camera * COUCHES.FOND_PROCHE),
    rugosite: 0.7, escarpement: 1.25, lumiere: LUMIERE
  });
  // Bosquets de conifères sur les collines proches : ils cassent la ligne.
  for (let i = 0; i < 9; i += 1) {
    const xMonde = -60 + i * 78;
    const x = monde.x(xMonde, "FOND_PROCHE");
    if (x < -20 || x > W + 20) continue;
    drawPine(ctx, x, Math.round(H * 0.545) + 2, 16 + (i % 3) * 5, 40 + i, LUMIERE);
  }

  // === LAC ET TERRES =====================================================
  const coteMonde = Math.round(W * 0.24);
  const mer = monde.x(coteMonde, "SOL");
  drawSea(ctx, {
    x0: 0, x1: Math.max(0, mer), y0: Math.round(H * 0.545), y1: solY, temps,
    fond: ton(pal, "eau", 3), surface: ton(pal, "eau", 1),
    ecume: ton(pal, "eau", 0), reflet: ton(pal, "eau", 2)
  });
  // Rive : une bande de galets clairs entre l'eau et l'herbe. Sans elle, le lac
  // se terminait sur une arête nette qui le faisait ressembler à un aplat.
  if (mer > 0) {
    const rndRive = makeRandom(717);
    for (let x = 0; x < Math.min(W, mer); x += 1) {
      const h = 1 + Math.round(rndRive() * 2);
      ctx.fillStyle = ton(pal, "terre", 0);
      ctx.fillRect(x, solY - h, 1, h);
    }
  }
  drawGround(ctx, {
    x0: Math.max(0, mer), x1: W, y: Math.round(H * 0.545),
    hauteur: solY - Math.round(H * 0.545),
    couleur: ton(pal, "herbe", 2),
    couleurArete: ton(pal, "herbe", 1)
  });

  // === LA CITÉ ===========================================================
  // Trois profondeurs : une rangée de toits en fond, le rempart bas de la ville
  // basse, puis le faubourg. C'est ce chevauchement qui suggère une ville bien
  // plus vaste que les bâtiments réellement dessinés.
  const rndVille = makeRandom(4711);
  const TOITS_FOND = ["tuile", "ardoise", "cuivre", "chaume"];
  for (let i = 0; i < 18; i += 1) {
    const xMonde = W - 292 + i * 21;
    const x = xCite(xMonde);
    if (x < -30 || x > W + 30) continue;
    const h = 14 + Math.round(rndVille() * 12);
    const l = 16 + Math.round(rndVille() * 8);
    const famille = TOITS_FOND[Math.floor(rndVille() * TOITS_FOND.length)];
    // Perspective atmosphérique : la rangée du fond est estompée vers la brume,
    // sinon elle concurrençait le premier rang à contraste égal.
    ctx.fillStyle = estomper(ton(pal, "enduit", 2), pal, 0.42);
    ctx.fillRect(x, solY - 14 - h, l, h);
    const toit = estomper(ton(pal, famille, 1), pal, 0.38);
    const faite = estomper(ton(pal, famille, 0), pal, 0.38);
    const toitH = Math.max(6, Math.round(l * 0.46));
    const centre = x + Math.round(l / 2);
    const sommet = solY - 14 - h - toitH;
    for (let j = 0; j < toitH; j += 1) {
      const demi = Math.max(2, Math.round((l / 2 + 2) * ((j + 1) / toitH)));
      ctx.fillStyle = j < 2 ? faite : j % 4 === 0 ? faite : toit;
      ctx.fillRect(centre - demi, sommet + j, demi * 2 + 1, 1);
    }
    // Quelques cheminées du lointain suffisent à prolonger la ville derrière
    // le faubourg. Leur pied disparaît dans le toit, jamais au-dessus.
    if (i % 3 === 1) {
      const chX = centre + Math.round(l * 0.18);
      const chY = sommet + Math.round(toitH * 0.56);
      ctx.fillStyle = estomper(ton(pal, "pierre", 1), pal, 0.4);
      ctx.fillRect(chX, chY - 7, 3, 9);
      ctx.fillStyle = estomper(ton(pal, "pierre", 0), pal, 0.4);
      ctx.fillRect(chX - 1, chY - 8, 5, 1);
    }
  }
  // Rempart bas de la ville basse, devant la seconde rangée.
  const rempartX0 = xCite(W - 268);
  const rempartX1 = xCite(W - 40);
  if (rempartX1 > 0 && rempartX0 < W) {
    drawCastleWall(ctx, {
      x0: Math.max(-20, rempartX0), x1: Math.min(W + 20, rempartX1),
      base: solY - 8, hauteur: 18,
      mat: { ...mCastle, pierre: pal.matieres.rempart },
      graine: 63, porte: null, temps, lumiere: LUMIERE
    });
  }

  // Faubourg : six maisons de modèles, de tailles ET de couvertures différentes.
  // Les toitures alternent tuile, ardoise, cuivre et chaume : quatre familles de
  // couleurs franches là où il n'y avait qu'un rouge sourd répété six fois.
  const BOURG = [
    { modele: "auberge", largeur: 42, toiture: "tuile", recul: 0 },
    { modele: "paysanne", largeur: 30, toiture: "chaume", recul: 5 },
    { modele: "colombage", largeur: 36, toiture: "ardoise", recul: -2 },
    { modele: "boutique", largeur: 34, toiture: "tuile", recul: 4 },
    { modele: "pierre", largeur: 32, toiture: "cuivre", recul: -1 },
    { modele: "riche", largeur: 40, toiture: "ardoise", recul: 3 }
  ];
  // Le faubourg s'arrête AVANT l'enceinte. La dernière maison chevauchait la
  // tour gauche et semblait appartenir au château ; une bande de prairie
  // sépare maintenant clairement habitat civil et fortification.
  const DEBUT_BOURG = W - 286;
  const PAS_BOURG = 38;
  // === OMBRES PORTÉES ====================================================
  // Chaque volume pose son ombre au sol, du côté opposé au soleil. Sans elles,
  // le château et les maisons semblaient DÉCOUPÉS et posés sur la prairie : ce
  // sont les ombres qui les font reposer sur le terrain.
  if (!sombre) {
    const ombre = (x, largeur, longueur) => {
      for (let i = 0; i < longueur; i += 1) {
        // L'ombre s'amincit et s'éclaircit en s'éloignant du pied du mur.
        const k = i / longueur;
        const l = Math.round(largeur * (1 - k * 0.35));
        ctx.globalAlpha = 0.42 * (1 - k * 0.7);
        ctx.fillStyle = ton(pal, "herbe", 3);
        ctx.fillRect(Math.round(x - LUMIERE * (i * 1.4)), solY - 2 + i, l, 1);
      }
      ctx.globalAlpha = 1;
    };
    ombre(xCite(W - 40), Math.round(200 * ECHELLE_CHATEAU), 9);
    for (let i = 0; i < BOURG.length; i += 1) {
      ombre(xCite(DEBUT_BOURG + i * PAS_BOURG), BOURG[i].largeur, 4);
    }
  }

  for (let i = 0; i < BOURG.length; i += 1) {
    const xMonde = DEBUT_BOURG + i * PAS_BOURG;
    if (!monde.visible(cite(xMonde), 44, "BATIMENTS")) continue;
    drawHouse(ctx, {
      // Le recul décale chaque maison en profondeur : alignées au cordeau,
      // elles se lisaient comme une palissade et non comme un faubourg.
      x: xCite(xMonde), base: solY - 2 - BOURG[i].recul,
      modele: BOURG[i].modele, largeur: BOURG[i].largeur,
      mat: matBatiment(pal, BOURG[i].toiture, i),
      temps, graine: 41 + i * 17, lumiere: LUMIERE
    });
  }
  // Une dernière maison partiellement hors cadre, à droite du château, fait
  // comprendre que la cité continue au-delà de la composition. Elle est
  // dessinée avant la forteresse et reste donc naturellement en retrait.
  // Même respiration à droite : la maison continue d'indiquer que la ville se
  // prolonge hors champ, mais elle ne touche plus la tour d'angle.
  const quartierDroit = xCite(W + 181);
  if (quartierDroit < W + 16) {
    drawHouse(ctx, {
      x: quartierDroit, base: solY - 5, modele: "auberge", largeur: 38,
      mat: matBatiment(pal, "tuile", 2),
      temps, graine: 149, lumiere: LUMIERE
    });
  }

  // === LA FORTERESSE =====================================================
  // Point focal du plan. Sa pierre est un gris CHAUD : c'est ce qui la détache
  // enfin des reliefs bleus derrière elle.
  drawCastle(ctx, {
    x: xCite(W - 40), base: solY - 2, echelle: ECHELLE_CHATEAU,
    mat: mCastle, temps,
    banniere: sombre ? null : "p",
    ruine: sombre ? 0.7 : 0, lumiere: LUMIERE
  });

  // Végétation : chênes et buissons, plusieurs silhouettes, jamais un modèle
  // unique répété.
  const ARBRES = [
    [W - 276, 46, 21, "chene"], [W - 262, 30, 27, "buisson"],
    [W - 120, 40, 33, "chene"], [W - 96, 22, 39, "buisson"],
    [W - 300, 36, 45, "chene"]
  ];
  for (const [xMonde, hauteur, graine, type] of ARBRES) {
    if (!monde.visible(cite(xMonde), 24, "BATIMENTS")) continue;
    const x = xCite(xMonde);
    // L'axe de la porte reste entièrement dégagé. Une ancienne touffe finissait
    // exactement devant la herse et recréait visuellement un obstacle, bien
    // que la masse brune historique ait déjà été supprimée.
    const porteVegetation = xCite(W - 40 + Math.round(ECHELLE_CHATEAU * 200 / 2));
    if (Math.abs(x - porteVegetation) < 42) continue;
    if (type === "chene") drawOak(ctx, x, solY - 2, hauteur, graine, LUMIERE);
    else drawBush(ctx, x, solY - 2, hauteur * 0.34, graine, LUMIERE);
  }

  // Volcan lointain, à l'extrême droite.
  // Volcan lointain, à l'extrême droite. Sa silhouette suivait la palette de
  // guerre en toute circonstance : de nuit, elle sortait en rouge sang au bord
  // du cadre et attirait l'œil plus que le château. Elle se fond maintenant
  // dans le relief de son ambiance, et ne reprend ses braises qu'en corruption.
  // Le volcan appartient à l'horizon extrême. Placé presque sur l'abscisse
  // de la porte et dessiné après le château, son relief vert montait devant
  // la herse comme une butte qui bouchait l'entrée.
  const vx = xCite(W + 220);
  drawRidge(ctx, {
    largeur: 60, base: solY - 2, hauteur: 34,
    couleur: sombre || corruption > 0.3 ? PALETTE.a : relief(pal, "proche", 2),
    couleurCrete: sombre || corruption > 0.3 ? PALETTE.o : relief(pal, "proche", 3),
    graine: 55, decalage: 0, x0: vx - 30, escarpement: 1.6
  });
  const rndVolcan = hasardAnime(s, 55);
  if (corruption > 0.3 && rndVolcan() < 0.35) {
    s.par.emit({
      x: vx - 30 + rndVolcan() * 20, y: solY - 34,
      vx: (rndVolcan() - 0.5) * 14, vy: -16 - rndVolcan() * 22,
      gravite: 26, duree: 1.6, couleur: rndVolcan() > 0.5 ? "q" : "r", taille: 1
    });
  }

  // === MERVEILLEUX =======================================================
  // Aetheria est un monde façonné par les dieux : la première image doit déjà
  // le laisser deviner. Trois indices, discrets, jamais explicatifs.
  if (!sombre) {
    // 1. Un arbre-sanctuaire luminescent, à l'écart du village.
    const sx = xCite(W - 322);
    if (sx > -30 && sx < W + 30) {
      drawOak(ctx, sx, solY - 2, 40, 77, LUMIERE);
      const rndLuc = makeRandom(4242);
      for (let i = 0; i < 14; i += 1) {
        const a = temps * (0.4 + rndLuc() * 0.5) + rndLuc() * 6.28;
        const d = 6 + rndLuc() * 16;
        ctx.fillStyle = i % 3 === 0 ? "#bff7d6" : "#7fe8c4";
        ctx.globalAlpha = 0.5 + Math.sin(temps * 2 + i) * 0.4;
        ctx.fillRect(
          Math.round(sx + Math.cos(a) * d),
          Math.round(solY - 30 + Math.sin(a * 1.3) * d * 0.6), 1, 1
        );
      }
      ctx.globalAlpha = 1;
    }
    // 2. Des cristaux d'æther affleurent au pied des collines, très loin.
    const rndCristal = makeRandom(1901);
    for (let i = 0; i < 5; i += 1) {
      const cx = monde.x(-120 + i * 150 + rndCristal() * 40, "FOND_PROCHE");
      if (cx < -10 || cx > W + 10) continue;
      const h = 6 + Math.round(rndCristal() * 7);
      const pulse = Math.sin(temps * 1.4 + i * 2.1) * 0.5 + 0.5;
      for (let j = 0; j < h; j += 1) {
        const l = Math.max(1, Math.round((1 - j / h) * 3));
        ctx.fillStyle = j < h * 0.4 ? "#c6a7ff" : "#8a5fe0";
        ctx.fillRect(cx - Math.round(l / 2), Math.round(H * 0.545) - j, l, 1);
      }
      ctx.globalAlpha = 0.35 + pulse * 0.4;
      ctx.fillStyle = "#e0ccff";
      ctx.fillRect(cx, Math.round(H * 0.545) - h - 1, 1, 2);
      ctx.globalAlpha = 1;
    }
    // 3. Une lanterne flottante dérive au-dessus de la route, sans support.
    const lanX = xCite(W - 210 + Math.sin(temps * 0.35) * 30);
    const lanY = solY - 34 + Math.round(Math.sin(temps * 0.9) * 4);
    if (lanX > -8 && lanX < W + 8) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = ton(pal, "lueur", 1);
      ctx.fillRect(lanX - 3, lanY - 3, 7, 7);
      ctx.globalAlpha = 1;
      ctx.fillStyle = ton(pal, "or", 2);
      ctx.fillRect(lanX - 2, lanY - 2, 5, 5);
      ctx.fillStyle = ton(pal, "lueur", nuit ? 0 : 1);
      ctx.fillRect(lanX - 1, lanY - 1, 3, 3);
    }
  }

  // === SOL DE PREMIER PLAN ===============================================
  // Une prairie, pas un aplat : quatre valeurs de vert du plus chaud au soleil
  // au plus froid dans l'ombre, des touffes, des fleurs et des pierres.
  const rndSol = makeRandom(8081);
  for (let y = solY; y < H; y += 1) {
    const k = (y - solY) / (H - solY);
    // Base continue, puis assombrissement progressif vers la caméra. Les
    // quatre bandes franches donnaient à la prairie l'aspect d'un dégradé en
    // rectangles superposés.
    ctx.fillStyle = ton(pal, "herbe", 1);
    ctx.fillRect(0, y, W, 1);
    if (!sombre) {
      ctx.globalAlpha = 0.08 + k * 0.3;
      ctx.fillStyle = ton(pal, "herbe", k > 0.62 ? 3 : 2);
      ctx.fillRect(0, y, W, 1);
      ctx.globalAlpha = 1;
    }
  }
  // ONDULATIONS DU TERRAIN. Les anciennes nappes sinusoïdales dessinaient de
  // grands polygones verts aux bords nets. Chaque ombre est désormais une
  // empreinte discontinue, modulée par deux bruits lents et trouée de pixels
  // d'herbe : elle suit un relief plausible plutôt qu'une forme géométrique.
  if (!sombre) {
    const rndRelief = makeRandom(6207);
    const reliefs = [
      { cx: 74, y: 0.17, rx: 63, ep: 12, ton: 2 },
      { cx: 225, y: 0.38, rx: 86, ep: 17, ton: 0 },
      { cx: 395, y: 0.24, rx: 74, ep: 14, ton: 2 },
      { cx: 92, y: 0.72, rx: 94, ep: 23, ton: 3 },
      { cx: 352, y: 0.69, rx: 108, ep: 25, ton: 3 }
    ];
    for (let r = 0; r < reliefs.length; r += 1) {
      const forme = reliefs[r];
      for (let dx = -forme.rx; dx <= forme.rx; dx += 1) {
        const x = Math.round(forme.cx + dx - monde.x(0, "SOL") * (0.08 + r * 0.01));
        if (x < 0 || x >= W) continue;
        const u = dx / forme.rx;
        const bruit = Math.sin((dx + r * 31) * 0.19) * 2 + Math.sin((dx - r * 17) * 0.071) * 3;
        const epaisseur = Math.max(0, Math.round((1 - u * u) * forme.ep + bruit));
        if (epaisseur < 2 || (Math.abs(dx + r * 9) % 17 === 0 && rndRelief() > 0.35)) continue;
        const haut = solY + Math.round((H - solY) * forme.y) - Math.round(epaisseur * 0.18);
        ctx.globalAlpha = forme.ton === 3 ? 0.66 : 0.48;
        ctx.fillStyle = ton(pal, "herbe", forme.ton);
        ctx.fillRect(x, haut, 1, epaisseur);
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = ton(pal, "herbe", forme.ton === 0 ? 0 : 1);
        ctx.fillRect(x, haut, 1, 1);
        ctx.globalAlpha = 1;
      }
    }
  }
  // HAIE DE LISIÈRE. Sans elle, la ligne d'horizon du sol coupait l'image d'un
  // trait net d'un bord à l'autre, juste sous le village.
  if (!sombre) {
    const rndHaie = makeRandom(5150);
    for (let x = -6; x < W + 6; x += 4) {
      const h = 3 + Math.round(rndHaie() * 5);
      ctx.fillStyle = ton(pal, "feuillage", rndHaie() > 0.6 ? 1 : 2);
      ctx.fillRect(x, solY - h + 1, 4 + Math.round(rndHaie() * 3), h);
      if (rndHaie() > 0.7) {
        ctx.fillStyle = ton(pal, "feuillage", 0);
        ctx.fillRect(x + 1, solY - h + 1, 2, 1);
      }
    }
  }
  // Taches d'herbe plus claire, réparties sans régularité visible.
  for (let i = 0; i < 110; i += 1) {
    const x = Math.round(rndSol() * W);
    const y = solY + Math.round(rndSol() * (H - solY));
    const k = (y - solY) / (H - solY);
    ctx.fillStyle = sombre
      ? PALETTE.t
      : ton(pal, rndSol() > 0.65 ? "feuillage" : "herbe", rndSol() > 0.5 ? 0 : 1);
    ctx.fillRect(x, y, 2 + Math.round(k * 4), 1 + Math.round(k * 2));
  }
  // FLEURS. Quelques pixels suffisent à casser la grande surface verte — et
  // c'est le détail qui fait basculer la prairie du côté du merveilleux.
  if (!sombre) {
    const FLEURS = pal.nuit
      ? ["#7fa8ff", "#b79cff", "#8fe8d0", "#dfe8ff"]
      : ["#ffe36b", "#7fb4ff", "#fff6e0", "#d68fff", "#ff9fc4"];
    for (let i = 0; i < 70; i += 1) {
      const x = Math.round(rndSol() * W);
      const y = solY + Math.round(Math.pow(rndSol(), 0.7) * (H - solY));
      const k = (y - solY) / (H - solY);
      const taille = 1 + Math.round(k * 1.6);
      ctx.fillStyle = FLEURS[Math.floor(rndSol() * FLEURS.length)];
      ctx.fillRect(x, y, taille, taille);
      // Tige, seulement au premier plan où elle est lisible.
      if (k > 0.5) {
        ctx.fillStyle = ton(pal, "herbe", 3);
        ctx.fillRect(x, y + taille, 1, 2);
      }
    }
  }

  // === LA ROUTE ==========================================================
  // Elle serpente et ses bords sont irréguliers : une bande droite se lisait
  // comme un triangle posé sur le décor. Sa terre est DÉSATURÉE — en pleine
  // saturation, elle happait le regard bien avant le château.
  const porteMonde = W - 40 + Math.round(ECHELLE_CHATEAU * 200 / 2);
  const rndRoute = makeRandom(303);
  for (let y = solY; y < H; y += 1) {
    const k = (y - solY) / (H - solY);
    // Le sinus donne le serpentement, l'exposant la perspective.
    const meandre = Math.sin(k * 2.3) * 26 * k;
    const cx = Math.round(
      xCite(porteMonde) +
      (W * 0.42 - xCite(porteMonde)) * (k ** 1.4) + meandre
    );
    const demi = Math.round(3 + (k ** 1.5) * 88);
    const bordGauche = Math.round(rndRoute() * 3);
    const bordDroit = Math.round(rndRoute() * 3);
    ctx.fillStyle = ton(pal, "terre", 1);
    ctx.fillRect(cx - demi - bordGauche, y, demi * 2 + bordGauche + bordDroit, 1);
    // Ourlet d'herbe qui empiète : la route n'a pas de bord net.
    if (!sombre && rndRoute() > 0.55) {
      ctx.fillStyle = ton(pal, "herbe", 2);
      ctx.fillRect(cx - demi - bordGauche, y, 1 + Math.round(k * 2), 1);
      ctx.fillRect(cx + demi + bordDroit - 1, y, 1 + Math.round(k * 2), 1);
    }
    // Ornières : deux traces plus sombres creusées par les charrettes.
    if (k > 0.25) {
      ctx.fillStyle = ton(pal, "terre", 2);
      ctx.fillRect(cx - Math.round(demi * 0.55), y, Math.max(1, Math.round(demi * 0.12)), 1);
      ctx.fillRect(cx + Math.round(demi * 0.43), y, Math.max(1, Math.round(demi * 0.12)), 1);
    }
    // Herbe centrale là où les roues ne passent pas, discontinue pour ne pas
    // tracer une troisième ornière parfaite jusqu'au château.
    if (!sombre && k > 0.5 && (y + 3) % 11 === 0 && rndRoute() > 0.32) {
      const largeurHerbe = 1 + Math.round(k * 2);
      const decalageHerbe = Math.round((rndRoute() - 0.5) * demi * 0.16);
      ctx.fillStyle = ton(pal, "herbe", rndRoute() > 0.7 ? 1 : 2);
      ctx.fillRect(cx + decalageHerbe - Math.round(largeurHerbe / 2), y - 1, largeurHerbe, 2);
    }
    // Pierres du revêtement, éclairées par la gauche.
    if (rndRoute() > 0.86) {
      const px = cx - demi + Math.round(rndRoute() * demi * 2);
      ctx.fillStyle = ton(pal, "terre", 0);
      ctx.fillRect(px, y, 2 + Math.round(k * 2), 1);
      ctx.fillStyle = ton(pal, "terre", 2);
      ctx.fillRect(px + 1, y + 1, 1 + Math.round(k * 2), 1);
    }
  }

  // Les derniers mètres deviennent un véritable pont pavé avant la herse.
  // Autrefois, la route s'arrêtait dans une masse de terre brune plaquée sur
  // la porte ; ce raccord minéral donne maintenant une séquence lisible :
  // chemin de terre -> pierres -> arche -> ombre intérieure.
  const porteEcran = xCite(porteMonde);
  const hauteurPont = 18;
  for (let dy = 0; dy < hauteurPont; dy += 1) {
    const y = solY + dy;
    const demi = 6 + Math.floor(dy * 0.84);
    ctx.fillStyle = ton(pal, "pierre", dy % 3 === 0 ? 1 : 2);
    ctx.fillRect(porteEcran - demi, y, demi * 2 + 1, 1);
    if (dy % 4 === 1) {
      ctx.fillStyle = ton(pal, "pierre", 3);
      const joint = Math.max(1, Math.floor(demi * 0.42));
      ctx.fillRect(porteEcran - joint, y, 1, 1);
      ctx.fillRect(porteEcran + joint, y, 1, 1);
    }
  }
  // Deux parapets bas cadrent l'accès sans masquer la porte.
  for (let dy = 2; dy < hauteurPont; dy += 3) {
    const demi = 5 + Math.floor(dy * 0.72);
    ctx.fillStyle = ton(pal, "pierre", 0);
    ctx.fillRect(porteEcran - demi - 2, solY + dy - 1, 3, 2);
    ctx.fillRect(porteEcran + demi, solY + dy - 1, 3, 2);
    ctx.fillStyle = ton(pal, "pierre", 2);
    ctx.fillRect(porteEcran - demi - 1, solY + dy + 1, 2, 1);
    ctx.fillRect(porteEcran + demi + 1, solY + dy + 1, 2, 1);
  }

  // === VIE ===============================================================
  // Quelques silhouettes suffisent : sans elles, la cité paraissait abandonnée
  // alors que rien dans la narration ne le justifie. Elles portent de vraies
  // couleurs — tunique, cheveux, peau — et non une silhouette noire.
  if (!sombre) {
    // Deux gardes encadrent l'arche. Une lance et un bouclier lisibles à cette
    // distance leur donnent un rôle, au lieu de deux simples taches de couleur.
    for (const [cote, phase] of [[-1, 0], [1, 1.4]]) {
      const gardeX = xCite(porteMonde + cote * 24);
      if (gardeX > -10 && gardeX < W + 10) {
        drawTinyPerson(ctx, gardeX, solY - 1, cote < 0 ? "q" : "o", temps, phase, 0, 1.35);
        ctx.fillStyle = ton(pal, "or", 1);
        ctx.fillRect(gardeX + (cote < 0 ? -2 : 5), solY - 15, 1, 14);
        ctx.fillStyle = ton(pal, "banniere", 1);
        ctx.fillRect(gardeX + (cote < 0 ? 2 : -1), solY - 9, 3, 5);
        ctx.fillStyle = ton(pal, "or", 0);
        ctx.fillRect(gardeX + (cote < 0 ? 3 : 0), solY - 7, 1, 2);
      }
    }
    // Villageois sur la route. Ceux du premier plan sont plus grands : à taille
    // égale, ils disparaissaient complètement dans l'herbe.
    const marcheurs = [
      [porteMonde - 90, "p", 1.2, 1], [porteMonde - 130, "l", 3.4, 1],
      [porteMonde - 170, "i", 5.1, 1.4], [porteMonde - 60, "d", 2.2, 1]
    ];
    for (const [xMonde, teinte, phase, echelle] of marcheurs) {
      const x = xCite(xMonde + Math.sin(temps * 0.4 + phase) * 8);
      if (x > -10 && x < W + 10) {
        drawTinyPerson(ctx, x, solY + 3 + Math.round((echelle - 1) * 10), teinte, temps, phase, 1, echelle);
      }
    }
    const cartX = xCite(porteMonde - 60);
    if (cartX > -30 && cartX < W + 30) {
      drawCart(ctx, cartX, solY + 9, temps);
      // Marchand et caisses : les accessoires forment désormais une petite
      // livraison au château, plutôt qu'un mobilier posé au hasard.
      drawTinyPerson(ctx, cartX - 25, solY + 7, "c", temps, 2.8, 0, 1.3);
      ctx.fillStyle = ton(pal, "bois", 1);
      ctx.fillRect(cartX - 32, solY + 3, 6, 5);
      ctx.fillStyle = ton(pal, "bois", 0);
      ctx.fillRect(cartX - 32, solY + 3, 6, 1);
      ctx.fillStyle = ton(pal, "bois", 2);
      ctx.fillRect(cartX - 29, solY + 3, 1, 5);
    }
  }

  // Clôtures le long de la route : elles bornent le chemin et cassent
  // l'horizontale du sol.
  const clotureY = solY + Math.round((H - solY) * 0.3);
  drawFence(ctx, xCite(W - 372), xCite(W - 284), clotureY, temps);

  // === PREMIER PLAN ======================================================
  // Herbes hautes et pierres qui passent DEVANT la caméra, sur la couche la
  // plus rapide : c'est ce qui supprime l'impression de couches horizontales
  // empilées. Le contraste y est maximal — c'est le plan le plus proche.
  monde.entrer("PREMIER_PLAN");
  const rndAvant = makeRandom(1212);
  for (let i = 0; i < 60; i += 1) {
    const xMonde = rndAvant() * (W * 2.2) - W * 0.6;
    const x = monde.x(xMonde, "PREMIER_PLAN");
    if (x < -10 || x > W + 10) continue;
    const y = H - Math.round(rndAvant() * (H - solY) * 0.5);
    const h = 6 + Math.round(rndAvant() * 12);
    // Touffe : trois brins de hauteurs différentes, deux valeurs.
    ctx.fillStyle = ton(pal, "herbe", 3);
    ctx.fillRect(x, y - h, 1, h);
    ctx.fillRect(x + 2, y - h + 3, 1, h - 3);
    ctx.fillStyle = ton(pal, "herbe", 1);
    ctx.fillRect(x + 1, y - h - 2, 1, h + 2);
  }
  // Quelques pierres, avec leur face éclairée et leur ombre portée.
  for (let i = 0; i < 7; i += 1) {
    const xMonde = rndAvant() * (W * 2) - W * 0.5;
    const x = monde.x(xMonde, "PREMIER_PLAN");
    if (x < -14 || x > W + 14) continue;
    const y = H - Math.round(rndAvant() * (H - solY) * 0.4);
    const l = 6 + Math.round(rndAvant() * 8);
    ctx.fillStyle = ton(pal, "herbe", 3);
    ctx.fillRect(x - LUMIERE * 2, y - 1, l, 2);
    ctx.fillStyle = ton(pal, "pierre", 2);
    ctx.fillRect(x, y - Math.round(l * 0.5), l, Math.round(l * 0.5));
    ctx.fillStyle = ton(pal, "pierre", 0);
    ctx.fillRect(x, y - Math.round(l * 0.5), Math.round(l * 0.4), 2);
  }
  // CADRE DE PREMIER PLAN. Deux masses de feuillage aux angles bas, presque en
  // silhouette : elles ferment la composition et donnent instantanément l'ordre
  // des plans. Sans elles, l'image commençait à la ligne d'horizon et le
  // spectateur flottait au-dessus d'une prairie vide.
  if (!sombre) {
    const rndCadre = makeRandom(3141);
    for (const [ancreX, sens] of [[-14, 1], [W + 14, -1]]) {
      const bx = monde.x(ancreX, "PREMIER_PLAN");
      for (let i = 0; i < 210; i += 1) {
        const a = rndCadre() * Math.PI * 2;
        const d = Math.pow(rndCadre(), 0.55) * 62;
        const px = Math.round(bx + Math.cos(a) * d * 0.9);
        const py = Math.round(H + 8 + Math.sin(a) * d * 0.72);
        if (py > H || py < solY + 6) continue;
        if (sens > 0 ? px > bx + 70 : px < bx - 70) continue;
        // Trois valeurs très sombres : à ce plan, le feuillage compte comme
        // une silhouette, pas comme un détail à lire.
        const v = rndCadre();
        ctx.fillStyle = ton(pal, "feuillage", v > 0.78 ? 1 : v > 0.3 ? 3 : 2);
        ctx.fillRect(px, py, 3, 3);
      }
      // Quelques feuilles accrochent la lumière sur le bord tourné vers elle.
      for (let i = 0; i < 16; i += 1) {
        ctx.fillStyle = ton(pal, "feuillage", 0);
        ctx.fillRect(
          Math.round(bx + sens * (18 + rndCadre() * 34)),
          Math.round(H - 6 - rndCadre() * 46), 2, 2
        );
      }
    }
  }

  // LUCIOLES, la nuit seulement : le dernier signe que ce monde n'est pas
  // ordinaire, et un point chaud de plus dans une image froide.
  if (nuit && !sombre) {
    const rndLuciole = makeRandom(6363);
    for (let i = 0; i < 22; i += 1) {
      const base = rndLuciole();
      const x = Math.round(((base * W * 1.6 + Math.sin(temps * 0.5 + i) * 20) % W + W) % W);
      const y = solY + Math.round(base * (H - solY) * 0.9 + Math.sin(temps * 0.8 + i * 2) * 6);
      const eclat = Math.sin(temps * 2.3 + i * 1.9) * 0.5 + 0.5;
      if (eclat < 0.35) continue;
      ctx.globalAlpha = eclat;
      ctx.fillStyle = eclat > 0.8 ? "#fff6b8" : "#c8e07a";
      ctx.fillRect(x, y, 1, 1);
      ctx.globalAlpha = 1;
    }
  }
  monde.entrer("SOL");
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

// Cadrage « couvrant » : l'illustration remplit la fenêtre sans jamais être
// déformée. `focus` place le point d'intérêt sur l'axe recadré (0 = bord
// gauche ou haut, 0,5 = centre, 1 = bord opposé) ; le faire dériver très
// lentement suffit à donner du mouvement à une image fixe.
function imageCouverte(ctx, image, x, y, largeur, hauteur, alpha = 1, focus = 0.5) {
  if (!image?.complete || image.naturalWidth <= 0 || typeof ctx.drawImage !== "function") return false;
  const source = image.naturalWidth / image.naturalHeight;
  const cible = largeur / hauteur;
  const cadre = Math.max(0, Math.min(1, focus));
  let sx = 0; let sy = 0; let sw = image.naturalWidth; let sh = image.naturalHeight;
  if (source > cible) {
    sw = image.naturalHeight * cible;
    sx = (image.naturalWidth - sw) * cadre;
  } else {
    sh = image.naturalWidth / cible;
    sy = (image.naturalHeight - sh) * cadre;
  }
  const memeAlpha = ctx.globalAlpha;
  ctx.globalAlpha = memeAlpha * alpha;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, largeur, hauteur);
  ctx.globalAlpha = memeAlpha;
  return true;
}

// --- Présences divines ----------------------------------------------------
// Les dieux sont de vrais portraits 16-bit transparents. L'animation ne
// déforme jamais leur design : un flottement d'un pixel, une respiration de
// lumière et des particules propres à leur identité suffisent à les intégrer
// au monde sans les transformer en PNG immobiles.
function auraDivine(ctx, dieu, cx, cy, largeur, hauteur, temps, alpha = 1) {
  const [clair, moyen, fort, profond] = dieu.couleurs;
  const pulsation = 0.72 + Math.sin(temps * 2.1 + dieu.nom.length) * 0.16;
  ctx.globalAlpha = alpha * 0.16 * pulsation;
  ctx.fillStyle = fort;
  ctx.fillRect(Math.round(cx - largeur * 0.46), Math.round(cy - hauteur * 0.42), Math.round(largeur * 0.92), Math.round(hauteur * 0.84));
  ctx.globalAlpha = 1;

  if (dieu.effet === "fournaise") {
    for (let i = 0; i < 18; i += 1) {
      const x = cx - largeur * 0.48 + ((i * 29 + temps * 17) % largeur);
      const y = cy + hauteur * 0.44 - ((i * 19 + temps * 24) % (hauteur * 0.8));
      ctx.globalAlpha = alpha * (0.35 + (i % 3) * 0.18);
      ctx.fillStyle = i % 3 === 0 ? clair : i % 3 === 1 ? moyen : fort;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 3 + (i % 4));
    }
  } else if (dieu.effet === "maree") {
    for (let i = 0; i < 7; i += 1) {
      const y = cy + hauteur * 0.22 + i * 5;
      ctx.globalAlpha = alpha * (0.24 + i * 0.04);
      ctx.fillStyle = i % 2 ? moyen : clair;
      for (let x = -largeur * 0.6; x < largeur * 0.6; x += 5) {
        ctx.fillRect(Math.round(cx + x), Math.round(y + Math.sin(x * 0.11 + temps * 2.2 + i) * 2), 4, 1);
      }
    }
  } else if (dieu.effet === "lumiere") {
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + temps * 0.08;
      const x = cx + Math.cos(a) * largeur * 0.55;
      const y = cy - hauteur * 0.1 + Math.sin(a) * hauteur * 0.42;
      ctx.globalAlpha = alpha * 0.54;
      ctx.fillStyle = i % 3 === 0 ? clair : moyen;
      ctx.fillRect(Math.round(x), Math.round(y), i % 3 === 0 ? 3 : 1, i % 3 === 0 ? 3 : 1);
    }
  } else if (dieu.effet === "eclipse") {
    const r = Math.round(Math.min(largeur, hauteur) * 0.34);
    for (let y = -r; y <= r; y += 2) {
      const l = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = y % 4 === 0 ? moyen : profond;
      ctx.fillRect(Math.round(cx - l), Math.round(cy - hauteur * 0.16 + y), l * 2, 2);
    }
    ctx.globalAlpha = alpha * 0.82;
    ctx.fillStyle = fort;
    ctx.fillRect(Math.round(cx - r * 0.75), Math.round(cy - hauteur * 0.2), Math.max(2, Math.round(r * 0.18)), 2);
  } else if (dieu.effet === "floraison") {
    for (let i = 0; i < 22; i += 1) {
      const a = i * 2.399 + temps * 0.16;
      const r = 12 + (i % 7) * 7;
      ctx.globalAlpha = alpha * 0.56;
      ctx.fillStyle = i % 4 === 0 ? clair : i % 3 === 0 ? moyen : fort;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + hauteur * 0.16 + Math.sin(a) * r * 0.55), 2 + (i % 2), 2);
    }
  } else {
    for (let i = 0; i < 16; i += 1) {
      const x = cx - largeur * 0.48 + ((i * 31 + temps * 7) % largeur);
      const y = cy + hauteur * 0.4 - ((i * 23 + temps * 10) % (hauteur * 0.72));
      ctx.globalAlpha = alpha * (0.24 + (i % 4) * 0.1);
      ctx.fillStyle = i % 5 === 0 ? moyen : profond;
      ctx.fillRect(Math.round(x), Math.round(y), 2 + (i % 3), 5 + (i % 5));
    }
  }
  ctx.globalAlpha = 1;
}

function dessinerDieu(ctx, dieu, cx, solY, hauteur, temps, alpha = 1, options = {}) {
  if (alpha <= 0) return false;
  const image = getStoryImage(dieu.asset);
  const flotte = options.fixe ? 0 : Math.round(Math.sin(temps * 1.45 + dieu.nom.length) * 2);
  const largeurAura = Math.round(hauteur * 0.72);
  auraDivine(ctx, dieu, cx, solY - hauteur * 0.48, largeurAura, hauteur, temps, alpha);
  if (!image?.complete || image.naturalWidth <= 0 || typeof ctx.drawImage !== "function") {
    drawSprite(ctx, DIEU_SILHOUETTE,
      Math.round(cx - spriteWidth(DIEU_SILHOUETTE, 4) / 2),
      Math.round(solY - spriteHeight(DIEU_SILHOUETTE, 4) + flotte), {
        echelle: 4, teinte: dieu.couleurs[1], alpha
      });
    return false;
  }
  const largeur = Math.max(1, Math.round((image.naturalWidth / image.naturalHeight) * hauteur));
  const avant = ctx.globalAlpha;
  ctx.globalAlpha = avant * alpha;
  ctx.drawImage(image, Math.round(cx - largeur / 2), Math.round(solY - hauteur + flotte), largeur, hauteur);
  ctx.globalAlpha = avant;
  return true;
}

function nommerDieu(ctx, dieu, cx, y, alpha = 1, options = {}) {
  const compact = options.compact === true;
  // Fonte 5×7 : le nom en échelle 2 occupe quatorze pixels de haut, auxquels
  // s'ajoute son ombre d'un pixel. Un titre placé à +13 partageait donc sa
  // première ligne avec la dernière ligne du nom. Trois pixels de respiration
  // séparent désormais réellement les deux blocs.
  const hauteurNom = 7 * (compact ? 1 : 2);
  const espace = compact ? 2 : 4;
  drawText(ctx, dieu.nom, cx, y, {
    echelle: compact ? 1 : 2,
    couleur: "7", ombre: "0", centre: true, espacement: compact ? 1 : 2, alpha
  });
  drawText(ctx, dieu.titre, cx, y + hauteurNom + espace, {
    echelle: 1, couleur: "6", ombre: "0", centre: true, espacement: 1, alpha: alpha * 0.9
  });
}


// Décor de la taverne, extrait pour être réutilisé par le montage
// « Spellaho partout ». Une seconde version simplifiée y aurait donné une
// taverne au rabais à côté de la vraie, dans la même minute de cinématique.
// Renvoie les repères de la pièce, pour que l'appelant y pose son mobilier.
function decorTaverne(ctx, s, options = {}) {
  const { W, H } = s;
  const { compact = false } = options;
  // Toute la pièce tient dans les 74 % hauts de l'image : la boîte de
  // dialogue occupe le reste, et la table Spellaho y disparaissait.
  const plafond = Math.round(H * 0.13);
  const solY = Math.round(H * (compact ? 0.48 : 0.46));
  const bas = H;
  const centre = Math.round(W / 2);

  drawTavernCeiling(ctx, { x0: 0, x1: W, y0: 0, hauteur: plafond });
  drawTavernWall(ctx, { x0: 0, x1: W, y0: plafond, solY });
  drawTavernFloor(ctx, { x0: 0, x1: W, solY, bas, centre });

  // Fenêtre à gauche, cheminée à droite : les deux sources de lumière.
  drawTavernWindow(ctx, 22, plafond + 10, 28, 26);
  drawFireplace(ctx, { x: W - 88, solY, largeur: 56, temps: s.t });

  // Lanternes, enseigne peinte et bouquets d'herbes cassent l'uniformité du
  // mur brun et distribuent trois vraies sources chaudes dans la pièce.
  for (const lx of [55, 241, 350]) {
    ctx.fillStyle = "#3a1c16";
    ctx.fillRect(lx, plafond + 2, 2, 13);
    ctx.fillStyle = "#d18b36";
    ctx.fillRect(lx - 4, plafond + 14, 10, 3);
    ctx.fillStyle = "#ffd77a";
    ctx.fillRect(lx - 2, plafond + 17, 6, 7);
    ctx.fillStyle = "#8d3d25";
    ctx.fillRect(lx - 4, plafond + 24, 10, 2);
  }
  ctx.fillStyle = "#5b2b1c";
  ctx.fillRect(178, plafond + 10, 55, 25);
  ctx.fillStyle = "#c78942";
  ctx.fillRect(181, plafond + 13, 49, 19);
  ctx.fillStyle = "#321922";
  ctx.fillRect(187, plafond + 18, 37, 3);
  ctx.fillRect(193, plafond + 24, 25, 3);

  // Comptoir au fond à gauche : le tavernier est dessiné AVANT le meuble,
  // qui masque naturellement ses jambes. Il ne flotte plus devant le bar.
  drawSprite(ctx, TAVERNIER, 111, solY - spriteHeight(TAVERNIER, 3), { echelle: 3 });
  drawTavernBar(ctx, { x0: 69, x1: 173, solY, temps: s.t });

  // Tonneaux contre le mur : ils remplissent l'angle et donnent l'échelle.
  drawBarrel(ctx, W - 30, solY + 10, 1);
  drawBarrel(ctx, W - 13, solY + 5, 0.8);

  // Deux tables secondaires, à des profondeurs différentes : c'est le
  // remplissage qui fait « salle fréquentée » plutôt que « salle vide ».
  drawSprite(ctx, CLIENT_PROFIL, 174, solY + 28 - spriteHeight(CLIENT_PROFIL, 2), { echelle: 2 });
  drawSprite(ctx, CLIENT_PROFIL, 223, solY + 28 - spriteHeight(CLIENT_PROFIL, 2), { echelle: 2, miroir: true });
  drawTavernTable(ctx, { x: 187, solY: solY + 28, largeur: 55, echelle: 1 });
  drawCandle(ctx, 210, solY + 20 - 14, s.t, 1);

  drawSprite(ctx, CLIENT_FACE, 297, solY + 22 - spriteHeight(CLIENT_FACE, 2), { echelle: 2 });
  drawTavernTable(ctx, { x: 310, solY: solY + 22, largeur: 42, echelle: 0.82 });

  // Dyklanne, nain roux officiel avec lunettes, barbe tressée et chope : un
  // visage immédiatement mémorable remplace l'ancien figurant anonyme.
  ellipsePixel(ctx, 42, solY + 25, 13, 2, "#26150f", 0.46);
  drawSprite(ctx, DYKLANNE_ASSIS, 30,
    solY + 24 - spriteHeight(DYKLANNE_ASSIS, 2), { echelle: 2 });
  drawTavernTable(ctx, { x: 45, solY: solY + 24, largeur: 42, echelle: 0.78 });

  // Braises de la cheminée. Elles appartiennent au MONDE : elles montent
  // depuis le foyer, jamais depuis le centre de l'écran.
  const rnd = hasardAnime(s, 720);
  if (rnd() < 0.45) {
    s.par.emit({
      x: W - 88 + 18 + rnd() * 20, y: solY - 12,
      vx: (rnd() - 0.5) * 8, vy: -16 - rnd() * 14,
      gravite: 3, duree: 1.6, couleur: rnd() > 0.5 ? "r" : "e"
    });
  }

  // Lueur générale : la pièce est éclairée au feu, pas au néon.
  const feu = 0.72 + Math.sin(s.t * 6) * 0.08 + Math.sin(s.t * 2.7) * 0.05;
  ctx.globalAlpha = 0.18 * feu;
  ctx.fillStyle = PALETTE.d;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  return { plafond, solY, bas, centre };
}

// Petit jeu de cartes posé sur une table, vu de face. Même à cette taille,
// elles doivent rappeler des cartes Spellaho : dos violet à liseré doré,
// créatures retournées face visible, et non trois rectangles de couleur.
function miniCartesPosees(ctx, cx, y, temps = 0) {
  const carte = (x, teinte, face) => {
    ctx.fillStyle = PALETTE["0"];
    ctx.fillRect(x - 1, y - 15, 12, 16);
    ctx.fillStyle = PALETTE[teinte];
    ctx.fillRect(x, y - 14, 10, 14);
    if (face) {
      // Face visible : fenêtre d'illustration puis bandeau de nom.
      ctx.fillStyle = PALETTE["2"];
      ctx.fillRect(x + 1, y - 13, 8, 7);
      ctx.fillStyle = PALETTE["6"];
      ctx.fillRect(x + 1, y - 5, 8, 2);
    } else {
      // Dos Spellaho : liseré doré et losange central.
      ctx.fillStyle = PALETTE.d;
      ctx.fillRect(x + 1, y - 13, 8, 12);
      ctx.fillStyle = PALETTE.t;
      ctx.fillRect(x + 2, y - 12, 6, 10);
      ctx.fillStyle = PALETTE.v;
      ctx.fillRect(x + 4, y - 9, 2, 4);
    }
  };
  // Deux decks face cachée, trois créatures en jeu.
  carte(cx - 46, "t", false);
  carte(cx + 36, "t", false);
  carte(cx - 20, "q", true);
  carte(cx - 5, "i", true);
  carte(cx + 10, "m", true);
  // Une carte que l'on vient de poser, qui vibre encore un peu.
  const vibre = Math.round(Math.sin(temps * 9) * 1);
  ctx.fillStyle = PALETTE.e;
  ctx.fillRect(cx + 24, y - 14 + vibre, 10, 14);
  ctx.fillStyle = PALETTE["2"];
  ctx.fillRect(cx + 25, y - 13 + vibre, 8, 7);
}

// Partie complète de Spellaho dans la taverne. Cette même composition est
// utilisée dans la scène 10 ET au début de la scène 11 : table, joueurs et
// cartes appartiennent ainsi au même plan et quittent l'écran ensemble.
function dessinerPartieTaverne(ctx, s, options = {}) {
  const { W, H } = s;
  const { transition = 0 } = options;
  const centre = Math.round(W / 2);
  const tableHaut = Math.round(H * 0.55);
  const tableBas = Math.round(H * 0.8);
  const demiHaut = 70;
  const demiBas = 120;

  // Joueur d'en face, assis. À l'échelle 2, sa tête ne dévore plus son corps
  // et il partage enfin la même unité que les clients du fond.
  drawSprite(ctx, CLIENT_FACE,
    centre - Math.round(spriteWidth(CLIENT_FACE, 2) / 2),
    tableHaut - spriteHeight(CLIENT_FACE, 2) + 10,
    { echelle: 2 });

  for (let y = tableHaut; y <= tableBas; y += 1) {
    const k = (y - tableHaut) / (tableBas - tableHaut);
    const demi = Math.round(demiHaut + (demiBas - demiHaut) * k);
    ctx.fillStyle = y === tableHaut ? "#c9823d" : y % 7 === 0 ? "#6f371d" : "#8f4e27";
    ctx.fillRect(centre - demi, y, demi * 2, 1);
  }
  ctx.fillStyle = "#3b1c16";
  ctx.fillRect(centre - demiBas, tableBas, demiBas * 2, 4);

  const tapisHaut = tableHaut + 7;
  const tapisBas = tableBas - 8;
  for (let y = tapisHaut; y <= tapisBas; y += 1) {
    const k = (y - tableHaut) / (tableBas - tableHaut);
    const demi = Math.round((demiHaut + (demiBas - demiHaut) * k) * 0.7);
    ctx.fillStyle = y === tapisHaut ? "#2c805f" : "#12513f";
    ctx.fillRect(centre - demi, y, demi * 2, 1);
  }

  // Cartes à taille plausible : 7–10 px de large pour un adulte d'environ
  // 32 px assis. Les dos gardent le violet, le double filet et le cœur doré.
  const carte = (dx, ligne, teinte = "t", dos = false) => {
    const k = (ligne - tableHaut) / (tableBas - tableHaut);
    const l = Math.round(7 + k * 3);
    const h = Math.round(l * 1.42);
    const x = Math.round(centre + dx * (0.82 + k * 0.25) - l / 2);
    ctx.fillStyle = "#09070d";
    ctx.fillRect(x - 1, ligne - 1, l + 2, h + 2);
    ctx.fillStyle = dos ? "#6d3fb0" : PALETTE[teinte];
    ctx.fillRect(x, ligne, l, h);
    if (dos) {
      ctx.fillStyle = "#d8a541";
      ctx.fillRect(x + 1, ligne + 1, l - 2, 1);
      ctx.fillRect(x + 1, ligne + h - 2, l - 2, 1);
      ctx.fillRect(x + Math.floor(l / 2), ligne + Math.floor(h / 2), 1, 2);
    } else {
      ctx.fillStyle = "#242033";
      ctx.fillRect(x + 1, ligne + 1, Math.max(1, l - 2), Math.round(h * 0.48));
      ctx.fillStyle = "#efe1bf";
      ctx.fillRect(x + 1, ligne + h - 3, Math.max(1, l - 2), 1);
    }
  };
  for (let i = 0; i < 3; i += 1) carte(-91, tableHaut + 21 - i, "t", true);
  for (let i = 0; i < 3; i += 1) carte(91, tableHaut + 21 - i, "t", true);
  carte(-34, tableHaut + 12, "q");
  carte(-10, tableHaut + 12, "i");
  carte(35, tableHaut + 12, "u");
  drawCandle(ctx, centre + 66, tableHaut + 18, s.t, 1.5);

  // Joueur au premier plan entièrement contenu dans la zone d'image. Il ne
  // reste plus une tête coupée derrière la boîte de dialogue.
  drawSprite(ctx, CLIENT_DOS,
    centre - Math.round(spriteWidth(CLIENT_DOS, 3) / 2),
    tableBas - spriteHeight(CLIENT_DOS, 3) + 5, { echelle: 3 });
  drawSprite(ctx, ENFANT, centre + 92, tableHaut + 19, { echelle: 2 });

  const pose = monte(s.t, 12.2, 0.9);
  if (pose > 0 && transition <= 0) {
    const chute = Math.round((1 - doux(pose)) * 28);
    // La carte atterrit dans la moitié haute du tapis. Elle tombait autrefois
    // sur la tête du joueur de dos et transformait celle-ci en « grosse main »
    // anatomiquement impossible.
    carte(12, tableHaut + 11 - chute, "e");
    if (pose >= 1) s.sfx("card.place");
  }
  const invocation = monte(s.t, 13.4, 0.7);
  if (invocation > 0 && transition <= 0) {
    const ix = centre + 14;
    const iy = tableHaut + 12 - Math.round(doux(invocation) * 8);
    const eclat = pulse(s.t, 13.4, 0.14, 0.06, 0.4);
    if (eclat > 0) {
      ctx.globalAlpha = eclat * 0.62;
      ctx.fillStyle = PALETTE.v;
      ctx.fillRect(ix - 13, iy - 11, 32, 28);
      ctx.globalAlpha = 1;
      s.sfx("creature.summon");
    }
    const echelleCreature = 2;
    const baseCreature = tableHaut + 8 - Math.round(Math.sin(s.t * 5));
    drawSprite(ctx, MINI_CREATURE,
      Math.round(ix - spriteWidth(MINI_CREATURE, echelleCreature) / 2),
      Math.round(baseCreature - spriteHeight(MINI_CREATURE, echelleCreature)), {
      echelle: echelleCreature, alpha: doux(invocation)
    });
  }

  // Transition « la carte quitte la taverne » : tout le plan reste visible,
  // puis UNE vraie carte s'approche de la caméra et sert de raccord. Aucun
  // élément de premier plan n'est nettoyé prématurément.
  if (transition > 2.35) {
    const zoom = doux(monte(transition, 2.35, 1.0));
    const l = Math.round(12 + zoom * 82);
    const h = Math.round(18 + zoom * 123);
    ctx.globalAlpha = zoom * 0.32;
    ctx.fillStyle = PALETTE.v;
    ctx.fillRect(Math.round(centre - l / 2 - 7), Math.round(tableHaut + 18 - h / 2 - 7), l + 14, h + 14);
    ctx.globalAlpha = 1;
    drawSpellahoCard(ctx, Math.round(centre - l / 2), Math.round(tableHaut + 18 - h / 2), l, h, {
      teinte: "e", art: getStoryImage("marinehote"), nom: "MARINEHOTE", cout: 3, attaque: 1, vie: 5,
      alpha: zoom
    });
  }

  return { centre, tableHaut, tableBas };
}

// --- Modèle de confrontation divine -------------------------------------
//
// Les duels utilisent tous cette même grammaire visuelle : deux territoires
// opposés, une cité prise au milieu, trois profondeurs d'armée, deux attaques
// qui partent réellement des dieux, puis un seul point de collision. Le
// contenu change avec les protagonistes ; la mise en scène, elle, reste
// cohérente et peut être réutilisée dans les chapitres suivants.

const DUELS_DIVINS = Object.freeze([
  Object.freeze({ gauche: "ulgod", droite: "umi", monde: "feu-eau" }),
  Object.freeze({ gauche: "aldia", droite: "nilith", monde: "lumiere-ombre" }),
  Object.freeze({ gauche: "rena", droite: "bhaal", monde: "vie-mort" })
]);

const ARMEE_AZUR = Object.freeze([
  SOLDAT_AZUR, EPEISTE_AZUR, LANCIER_AZUR, PORTE_ETENDARD_AZUR, SOLDAT_LOURD_AZUR
]);
const ARMEE_CARMIN = Object.freeze([
  SOLDAT_CARMIN, EPEISTE_CARMIN, LANCIER_CARMIN, PORTE_ETENDARD_CARMIN, SOLDAT_LOURD_CARMIN
]);

const POUVOIRS_DIVINS = Object.freeze({
  fournaise: ["#fff2a1", "#ff9d28", "#c92f18", "#4a0b12"],
  maree: ["#e7fbff", "#58d3ff", "#176ca8", "#071e48"],
  lumiere: ["#fffde8", "#ffd96b", "#d98b30", "#5d3a45"],
  eclipse: ["#f1e8ff", "#a66ae4", "#4b1f74", "#130a20"],
  floraison: ["#e8f7bb", "#76ce5f", "#228052", "#14372b"],
  mort: ["#e1d8e7", "#8a6aa1", "#3a2b4e", "#090812"]
});

function palettesArmees(duel) {
  if (duel.monde === "lumiere-ombre") {
    return {
      gauche: { o: "#5e4117", p: "#d9a538", q: "#ffe587" },
      droite: { k: "#160d20", l: "#563078", m: "#a06bdd", n: "#dfc5ff" }
    };
  }
  if (duel.monde === "vie-mort") {
    return {
      gauche: { o: "#143c2b", p: "#2e8750", q: "#80cf62" },
      droite: { k: "#17131d", l: "#4b3f56", m: "#7f6b91", n: "#c3b8cc" }
    };
  }
  return { gauche: null, droite: null };
}

function ellipsePixel(ctx, cx, cy, rx, ry, couleur, alpha = 1) {
  const avant = ctx.globalAlpha;
  ctx.globalAlpha = avant * alpha;
  ctx.fillStyle = couleur;
  for (let y = -ry; y <= ry; y += 2) {
    const largeur = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
    ctx.fillRect(Math.round(cx - largeur), Math.round(cy + y), largeur * 2, 2);
  }
  ctx.globalAlpha = avant;
}

function melangerCouleurs(a, b, valeur) {
  const t = Math.max(0, Math.min(1, valeur));
  const lire = (hex, i) => Number.parseInt(hex.slice(i, i + 2), 16);
  const canal = (i) => Math.round(lire(a, i) + (lire(b, i) - lire(a, i)) * t)
    .toString(16).padStart(2, "0");
  return `#${canal(1)}${canal(3)}${canal(5)}`;
}

function masseAtmospherique(ctx, x, y, largeur, hauteur, couleurs, graine, alpha = 1) {
  const rnd = makeRandom(graine);
  // Des lobes qui se chevauchent donnent une masse de fumée ou d'orage ; la
  // silhouette n'est plus une pile de grands rectangles flottants.
  for (let i = 0; i < 13; i += 1) {
    const px = x + largeur * (0.06 + rnd() * 0.88);
    const py = y + hauteur * (0.18 + rnd() * 0.63);
    const rx = Math.max(8, Math.round(largeur * (0.08 + rnd() * 0.13)));
    const ry = Math.max(3, Math.round(hauteur * (0.13 + rnd() * 0.22)));
    ellipsePixel(ctx, px, py, rx, ry, couleurs[i % couleurs.length], alpha * (0.38 + rnd() * 0.38));
    if (i % 3 === 0) {
      ellipsePixel(ctx, px - rx * 0.15, py + ry * 0.48, rx * 0.82, Math.max(2, ry * 0.34),
        couleurs[(i + 1) % couleurs.length], alpha * 0.36);
    }
  }
}

function cielDeConfrontation(ctx, s, duel, local) {
  const { W } = s;
  const horizon = 159;
  const premier = duel.monde === "feu-eau";
  const gamme = premier ? {
    gaucheHaut: "#170b14", gaucheBas: "#8f2e22",
    centreHaut: "#1b1726", centreBas: "#65505b",
    droiteHaut: "#061427", droiteBas: "#17577b"
  } : duel.monde === "lumiere-ombre" ? {
    gaucheHaut: "#3e303d", gaucheBas: "#b68c49",
    centreHaut: "#2b2735", centreBas: "#685a67",
    droiteHaut: "#080711", droiteBas: "#322345"
  } : {
    gaucheHaut: "#0c2119", gaucheBas: "#446c39",
    centreHaut: "#252633", centreBas: "#5b555f",
    droiteHaut: "#0d0c13", droiteBas: "#37333e"
  };

  // Un seul ciel, peint en petites bandes souples. Le centre est une vraie
  // troisième gamme (violet/gris vapeur) et non le bord de deux rectangles.
  for (let y = 0; y < horizon; y += 3) {
    const v = y / horizon;
    const chaud = melangerCouleurs(gamme.gaucheHaut, gamme.gaucheBas, v);
    const neutre = melangerCouleurs(gamme.centreHaut, gamme.centreBas, v);
    const froid = melangerCouleurs(gamme.droiteHaut, gamme.droiteBas, v);
    const derive = Math.sin(y * 0.09 + local * 0.18) * 21 + Math.sin(y * 0.027) * 14;
    for (let x = 0; x < W; x += 4) {
      const position = (x + derive - 76) / (W - 152);
      const couleur = position < 0.5
        ? melangerCouleurs(chaud, neutre, doux(Math.max(0, position * 2)))
        : melangerCouleurs(neutre, froid, doux(Math.min(1, (position - 0.5) * 2)));
      ctx.fillStyle = couleur;
      ctx.fillRect(x, y, 5, 3);
    }
  }

  masseAtmospherique(ctx, -28 + Math.sin(local * 0.35) * 6, 15, 272, 67,
    premier ? ["#24121a", "#462027", "#713025", "#9b3c27"] : ["#292431", "#57474e"], 401, 0.76);
  masseAtmospherique(ctx, 214 - Math.sin(local * 0.28) * 5, 10, 294, 73,
    premier ? ["#0a1d31", "#15354b", "#275b72", "#4a6773"] : ["#10101a", "#282736", "#464052"], 991, 0.78);
  masseAtmospherique(ctx, 174, 52, 139, 48,
    ["#34303c", "#504955", "#777079", "#a2a0a5"], 1201, 0.54);

  // Petites couches lointaines entre les masses principales : le ciel garde
  // ainsi trois profondeurs et ne se réduit pas à quelques gros ovales.
  for (let i = 0; i < 19; i += 1) {
    const x = ((i * 61 + Math.round(local * (2 + i % 3))) % (W + 48)) - 24;
    const y = 18 + (i * 23) % 112;
    const centre = x > 170 && x < 310;
    ctx.globalAlpha = centre ? 0.18 : 0.12 + (i % 4) * 0.035;
    ctx.fillStyle = centre ? "#b3afb3" : x < W / 2 ? "#6c3a38" : "#37657a";
    ctx.fillRect(x, y, 9 + (i % 6) * 5, 1 + (i % 3 === 0 ? 1 : 0));
  }
  ctx.globalAlpha = 1;

  // Pluie oblique côté Umi ; cendres et braises côté Ulgod.
  const rnd = makeRandom(720 + Math.floor(local * 12));
  for (let i = 0; i < 42; i += 1) {
    if (premier && i < 22) {
      const x = 255 + rnd() * 225;
      const y = 14 + rnd() * 132;
      ctx.globalAlpha = 0.25 + rnd() * 0.35;
      ctx.fillStyle = i % 3 ? "#79ccee" : "#d7f6ff";
      ctx.fillRect(Math.round(x), Math.round(y), 1, 4 + (i % 4));
    } else {
      const x = 8 + rnd() * 220;
      const y = 38 + rnd() * 110;
      ctx.globalAlpha = 0.32 + rnd() * 0.46;
      ctx.fillStyle = i % 3 ? "#f06828" : "#ffc956";
      ctx.fillRect(Math.round(x), Math.round(y), 1 + (i % 2), 1 + (i % 3));
    }
  }
  ctx.globalAlpha = 1;
}

function citePriseAuPiege(ctx, s, duel, local) {
  const { W } = s;
  drawRidge(ctx, { largeur: W, base: 119, hauteur: 24, couleur: "#111522", graine: 616, decalage: 0 });
  drawRidge(ctx, { largeur: W, base: 142, hauteur: 18, couleur: "#282734", graine: 991, decalage: 0 });
  drawCity(ctx, {
    x0: 3, x1: W - 3, base: 160, graine: 31,
    temps: local, teinte: "#47434e", teinteToit: "#705963", lumiere: "#ffd477", toiture: "ruine"
  });

  // Deux clochers asymétriques et des toits étagés donnent une vraie ligne
  // de cité derrière la forteresse, avec des hauteurs identifiables.
  for (const [x, y, l, h] of [[72, 113, 25, 47], [374, 105, 31, 55], [416, 124, 22, 36]]) {
    ctx.fillStyle = "#4e4b57";
    ctx.fillRect(x, y, l, h);
    ctx.fillStyle = "#78636a";
    for (let etage = 0; etage < 4; etage += 1) {
      const retrait = etage * 3;
      ctx.fillRect(x + retrait, y - 4 - etage * 3, l - retrait * 2, 3);
    }
    ctx.fillStyle = "#211d27";
    ctx.fillRect(x + Math.round(l * 0.42), y + 8, 5, 13);
    ctx.fillStyle = "#e8b85f";
    ctx.fillRect(x + Math.round(l * 0.48), y + 10, 2, 7);
  }

  // Cœur fortifié : pierre lisible, appareils de maçonnerie, portes en arc,
  // tours de tailles différentes et un beffroi central. Rien ne flotte : les
  // volumes descendent tous jusqu'à la muraille ou au sol.
  ctx.fillStyle = "#56535e";
  ctx.fillRect(118, 130, 244, 31);
  ctx.fillStyle = "#77717c";
  for (let y = 134; y < 158; y += 7) {
    ctx.fillRect(118, y, 244, 1);
    for (let x = 122 + ((y / 7) % 2) * 7; x < 358; x += 15) ctx.fillRect(x, y - 5, 1, 5);
  }
  ctx.fillStyle = "#77717b";
  for (let x = 118; x < 362; x += 18) ctx.fillRect(x, 126 - ((x / 18) % 4 === 0 ? 3 : 0), 12, 5);

  const tour = (x, y, largeur, hauteur, haute = false) => {
    ctx.fillStyle = haute ? "#504d59" : "#5d5964";
    ctx.fillRect(x, y, largeur, hauteur);
    ctx.fillStyle = "#837d86";
    ctx.fillRect(x - 2, y - 4, largeur + 4, 5);
    for (let bx = x; bx < x + largeur; bx += 9) ctx.fillRect(bx, y - 8 - ((bx / 9) % 3 === 0 ? 2 : 0), 6, 5);
    ctx.fillStyle = "#262330";
    ctx.fillRect(x + Math.round(largeur * 0.38), y + 12, Math.max(4, Math.round(largeur * 0.22)), hauteur - 12);
    ctx.fillStyle = "#9d9297";
    ctx.fillRect(x + 4, y + 7, largeur - 8, 1);
  };
  tour(143, 104, 31, 57);
  tour(300, 109, 27, 52);
  tour(211, 88, 56, 73, true);

  // Beffroi et porte : silhouette fantasy avec un toit étagé unique, pas une
  // répétition de triangles semblables sur toute la ville.
  ctx.fillStyle = "#3a3542";
  ctx.fillRect(222, 74, 34, 15);
  ctx.fillRect(226, 69, 26, 5);
  ctx.fillRect(231, 64, 16, 5);
  ctx.fillStyle = "#17141e";
  ctx.fillRect(235, 78, 8, 16);
  ctx.fillStyle = "#d2a852";
  ctx.fillRect(238, 80, 2, 9);
  ctx.fillStyle = "#17151d";
  for (let y = 137; y < 161; y += 2) {
    const demi = 5 + Math.floor((y - 137) * 0.34);
    ctx.fillRect(240 - demi, y, demi * 2, 2);
  }

  // La même cité subit deux catastrophes différentes, adaptées aux dieux
  // du duel. Les dommages ne sont donc pas copiés en rouge/bleu sur les
  // confrontations lumière/ombre ou vie/mort.
  if (duel.monde === "feu-eau") {
    for (const [x, y] of [[27, 145], [71, 137], [129, 145], [157, 122]]) {
      const flamme = Math.round(Math.sin(local * 8 + x) * 2);
      ctx.fillStyle = "#bb3320";
      ctx.fillRect(x - 2, y + flamme, 7, 8);
      ctx.fillStyle = "#ff9d2f";
      ctx.fillRect(x, y - 3 + flamme, 4, 8);
      ctx.fillStyle = "#ffe081";
      ctx.fillRect(x + 1, y - 5 + flamme, 2, 5);
    }
    masseAtmospherique(ctx, 30, 88, 151, 49, ["#282128", "#403036", "#5c3b39"], 440, 0.52);
    // Eau montante : grandes masses sombres, quelques reflets courts et
    // façades qui disparaissent partiellement sous la crue.
    ctx.globalAlpha = 0.72;
    for (let y = 146; y < 162; y += 2) {
      const debut = 306 + Math.round(Math.sin(y * 0.59 + local) * 10);
      ctx.fillStyle = y % 4 ? "#245f7a" : "#1b4c68";
      ctx.fillRect(debut, y, W - debut, 2);
    }
    ctx.fillStyle = "#a4e7ef";
    for (let x = 319; x < W; x += 23) ctx.fillRect(x, 151 + (x % 7), 6 + x % 8, 1);
    ctx.globalAlpha = 1;
  } else {
    const gauche = DIEUX_PAR_ID[duel.gauche];
    const droite = DIEUX_PAR_ID[duel.droite];
    for (let i = 0; i < 17; i += 1) {
      const x = 18 + (i * 29) % (W - 36);
      const y = 116 + (i * 17) % 42;
      const estGauche = x < W / 2;
      const couleur = (estGauche ? gauche : droite)?.couleurs?.[i % 3] || "#9b7bb7";
      ctx.globalAlpha = 0.28 + (i % 4) * 0.1;
      ctx.fillStyle = couleur;
      if (duel.monde === "vie-mort" && estGauche) {
        ctx.fillRect(x, y - 7, 2, 9);
        ctx.fillRect(x - 3, y - 4, 7, 2);
      } else {
        ctx.fillRect(x, y, 2 + i % 4, 4 + i % 7);
      }
    }
    ctx.globalAlpha = 1;
  }

  for (let i = 0; i < 6; i += 1) {
    const cote = i < 3 ? -1 : 1;
    const x = 223 + i * 7 + cote * doux(monte(local, 1.9, 1.2)) * (4 + i % 3);
    drawTinyPerson(ctx, Math.round(x), 158, i % 2 ? "5" : "6", local, i, cote, 0.72);
  }
}

function terrainDeConfrontation(ctx, s, duel, local, surfaceY) {
  const { W, H } = s;
  const premier = duel.monde === "feu-eau";
  // Sous-couche commune : il s'agit d'un seul territoire, avant d'être
  // rongé depuis ses bords par deux puissances opposées.
  ctx.fillStyle = duel.monde === "vie-mort" ? "#25232a" : "#28242a";
  ctx.fillRect(0, surfaceY, W, H - surfaceY);
  ctx.fillStyle = "#413942";
  ctx.fillRect(0, surfaceY, W, 3);

  if (premier) {
    const rnd = makeRandom(310);
    // Un socle de roche commun traverse TOUT le cadre. Les deux puissances
    // le contaminent ensuite par plaques : jamais deux moitiés autonomes.
    ctx.fillStyle = "#302b2e";
    ctx.fillRect(0, surfaceY + 2, W, H - surfaceY);
    for (let i = 0; i < 39; i += 1) {
      const x = 8 + rnd() * (W - 16);
      const y = surfaceY + 5 + rnd() * (H - surfaceY - 7);
      const teinte = x < 180
        ? (i % 4 === 0 ? "#5a281e" : i % 3 === 0 ? "#3d201e" : "#24191c")
        : x > 318
          ? (i % 4 === 0 ? "#344552" : i % 3 === 0 ? "#283842" : "#252b31")
          : (i % 3 === 0 ? "#4b3b38" : i % 2 ? "#383238" : "#2c2b31");
      ellipsePixel(ctx, x, y, 9 + rnd() * 21, 2 + rnd() * 6, teinte, 0.68);
    }

    // Terre brûlée en îlots irréguliers, du bord gauche jusqu'à la zone
    // humide centrale. Les valeurs brunes gardent les soldats lisibles.
    for (let i = 0; i < 24; i += 1) {
      const x = 5 + rnd() * 296;
      const y = surfaceY + 7 + rnd() * (H - surfaceY - 9);
      const alpha = 0.34 + Math.max(0, 1 - x / 320) * 0.42;
      ellipsePixel(ctx, x, y, 11 + rnd() * 28, 3 + rnd() * 7,
        i % 4 === 0 ? "#6b2b1f" : i % 3 === 0 ? "#4b221e" : "#2e191b", alpha);
    }
    // Fissures ramifiées, sans grille uniforme.
    for (let i = 0; i < 15; i += 1) {
      let x = 8 + rnd() * 244;
      let y = surfaceY + 8 + rnd() * (H - surfaceY - 18);
      const segments = 3 + (i % 4);
      for (let k = 0; k < segments; k += 1) {
        ctx.fillStyle = k === 0 ? "#ffd35d" : i % 2 ? "#e84e22" : "#8e261c";
        ctx.fillRect(Math.round(x), Math.round(y), 3 + (k % 3), 1 + (k % 2));
        x += 2 + rnd() * 6;
        y += (rnd() - 0.5) * 7;
      }
    }

    // La marée épouse une diagonale en perspective, puis se fragmente en
    // flaques et bras d'eau. Les reflets sont courts et localisés : aucune
    // nappe de longues scanlines cyan.
    for (let y = surfaceY + 1; y < H; y += 2) {
      const profondeur = (y - surfaceY) / (H - surfaceY);
      const rive = Math.round(354 - profondeur * 116 + Math.sin(y * 0.27 + local * 0.45) * 17
        + Math.sin(y * 0.083) * 13);
      ctx.fillStyle = profondeur > 0.68 ? "#174760" : profondeur > 0.3 ? "#153c54" : "#102e43";
      ctx.fillRect(rive, y, W - rive, 2);
    }
    for (let i = 0; i < 24; i += 1) {
      const x = 205 + rnd() * 269;
      const y = surfaceY + 5 + rnd() * (H - surfaceY - 10);
      const rayon = 7 + (i % 5) * 5;
      ellipsePixel(ctx, x, y, rayon, 2 + (i % 3), i % 3 ? "#1d5872" : "#287793", 0.5);
      ctx.fillStyle = i % 4 === 0 ? "#c9f3f8" : i % 3 === 0 ? "#73cbdc" : "#3b91aa";
      ctx.fillRect(Math.round(x - rayon * 0.45), Math.round(y - 1), 5 + (i % 9), 1);
    }
    // Roches chaudes qui percent la marée et flaques qui gagnent la terre :
    // cette intrication est la zone de réaction feu/eau.
    for (let i = 0; i < 18; i += 1) {
      const x = 182 + rnd() * 151;
      const y = surfaceY + 8 + rnd() * (H - surfaceY - 13);
      if (i % 2 === 0) {
        ellipsePixel(ctx, x, y, 6 + i % 5, 2 + i % 3, "#56312b", 0.78);
        ctx.fillStyle = "#b8502e";
        ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 4 + i % 4, 1);
      } else {
        ellipsePixel(ctx, x, y, 8 + i % 7, 2 + i % 3, "#22647a", 0.64);
        ctx.fillStyle = "#8bd4df";
        ctx.fillRect(Math.round(x - 3), Math.round(y - 1), 5 + i % 5, 1);
      }
    }
  } else {
    // Même logique de territoire partagé pour les autres duels : des plaques
    // de lumière et d'ombre, ou de végétation et de cendre, s'interpénètrent
    // au centre au lieu de repeindre deux rectangles opposés.
    const lumiereOmbre = duel.monde === "lumiere-ombre";
    const couleursG = lumiereOmbre
      ? ["#816538", "#a98245", "#d2b067"]
      : ["#1c4931", "#2d6540", "#4d8250"];
    const couleursD = lumiereOmbre
      ? ["#171222", "#281a34", "#432552"]
      : ["#1a181f", "#2b2830", "#403844"];
    for (let i = 0; i < 42; i += 1) {
      const x = 9 + (i * 67) % (W - 18);
      const y = surfaceY + 7 + (i * 19) % Math.max(1, H - surfaceY - 13);
      const zoneCentre = x > 168 && x < 314;
      const prendGauche = zoneCentre ? i % 2 === 0 : x < W / 2;
      const gamme = prendGauche ? couleursG : couleursD;
      ellipsePixel(ctx, x, y, 10 + (i % 5) * 5, 2 + (i % 4), gamme[i % gamme.length], 0.44 + (i % 3) * 0.08);
      if (lumiereOmbre && i % 5 === 0) {
        ctx.fillStyle = prendGauche ? "#ffe394" : "#8b58b4";
        ctx.fillRect(x - 2, y - 3, 5 + i % 6, 1);
      }
      if (!lumiereOmbre && prendGauche && i % 4 === 0) {
        ctx.fillStyle = "#6faa59";
        ctx.fillRect(x, y - 8, 2, 9);
        ctx.fillRect(x - 3, y - 5, 7, 2);
      }
    }
  }

  // Brouillard bas permanent dans une large zone centrale : il mélange les
  // matières sans les cacher et prépare visuellement le futur jet de vapeur.
  const couleurBrume = premier ? "#b8c1c5" : "#877e8b";
  for (let i = 0; i < 9; i += 1) {
    const x = 192 + i * 13 + Math.sin(local * 0.7 + i) * 7;
    const y = surfaceY + 4 + (i % 4) * 7;
    ellipsePixel(ctx, x, y, 16 + (i % 3) * 6, 3 + (i % 4), couleurBrume, 0.08 + (i % 3) * 0.035);
  }
}

function armeeDeConfrontation(ctx, s, duel, local, surfaceY, plan = "arriere") {
  const { W, H } = s;
  const impact = doux(monte(local, 2.58, 0.3)) * descend(local, 4.55, 0.62);
  const avance = doux(monte(local, 0.2, 1.7)) * 13;
  const palettes = palettesArmees(duel);
  const formations = plan === "avant" ? [
    { camp: "gauche", positions: [-10, 92], y: H + 17, echelle: 3, alpha: 0.98, phase: 4, roles: [4, 3] },
    { camp: "droite", positions: [365, 463], y: H + 19, echelle: 3, alpha: 0.98, phase: 8, roles: [3, 4] }
  ] : [
    { camp: "gauche", positions: [5, 31, 59, 91, 126, 162, 199], y: surfaceY + 13, echelle: 1, alpha: 0.62, phase: 1, roles: [3, 2, 2, 1, 2, 3, 2] },
    { camp: "droite", positions: [279, 311, 344, 379, 416, 449], y: surfaceY + 17, echelle: 1, alpha: 0.64, phase: 7, roles: [2, 3, 2, 1, 2, 3] },
    { camp: "gauche", positions: [8, 54, 111, 166], y: surfaceY + 54, echelle: 2, alpha: 0.94, phase: 2, roles: [4, 0, 1, 4] },
    { camp: "droite", positions: [293, 347, 406, 452], y: surfaceY + 60, echelle: 2, alpha: 0.95, phase: 9, roles: [4, 1, 0, 4] }
  ];

  const grandeBanniere = (x, ySol, estGauche, alpha, phase) => {
    const vent = Math.round(Math.sin(local * 5.2 + phase) * 2);
    const dieu = DIEUX_PAR_ID[estGauche ? duel.gauche : duel.droite];
    const bord = dieu?.couleurs?.[0] || (estGauche ? "#ffd35d" : "#d9f8ff");
    const fond = dieu?.couleurs?.[2] || (estGauche ? "#9b241d" : "#195b91");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#2a2224";
    ctx.fillRect(Math.round(x), Math.round(ySol - 62), 2, 63);
    ctx.fillStyle = "#d3ad61";
    ctx.fillRect(Math.round(x - 1), Math.round(ySol - 64), 4, 3);
    for (let row = 0; row < 23; row += 2) {
      const retrait = Math.floor(row / 8);
      const largeur = 18 - retrait + Math.round(Math.sin(local * 4 + row * 0.7) * 2);
      ctx.fillStyle = row < 3 || row > 19 ? bord : fond;
      ctx.fillRect(Math.round(x + 2 + vent + retrait), Math.round(ySol - 58 + row), Math.max(8, largeur), 2);
    }
    // Soleil infernal ou vague marine, lisible même en silhouette.
    ctx.fillStyle = bord;
    if (estGauche) {
      ctx.fillRect(Math.round(x + 9 + vent), Math.round(ySol - 49), 5, 5);
      ctx.fillRect(Math.round(x + 7 + vent), Math.round(ySol - 47), 9, 1);
    } else {
      ctx.fillRect(Math.round(x + 7 + vent), Math.round(ySol - 48), 10, 2);
      ctx.fillRect(Math.round(x + 10 + vent), Math.round(ySol - 51), 6, 2);
    }
    ctx.globalAlpha = 1;
  };

  for (let f = 0; f < formations.length; f += 1) {
    const formation = formations[f];
    const estGauche = formation.camp === "gauche";
    const variantes = estGauche ? ARMEE_CARMIN : ARMEE_AZUR;
    const palette = estGauche ? palettes.gauche : palettes.droite;
    for (let i = 0; i < formation.positions.length; i += 1) {
      const variation = formation.roles?.[i] ?? ((i * 2 + formation.phase) % variantes.length);
      const soldat = variantes[variation];
      const profondeur = formation.echelle;
      const recul = impact * (estGauche ? -(4 + i % 4) : 4 + i % 4) * profondeur;
      const baisser = impact * ((variation === 0 || variation === 4) ? 4 : 1);
      const banniere = variation === 3 ? Math.sin(local * 5 + i) * 2 : 0;
      const marche = Math.sin(local * 3.2 + i * 1.7 + formation.phase) * (plan === "avant" ? 1.2 : 0.7);
      const x = formation.positions[i] + (estGauche ? avance : -avance) + recul + banniere;
      const ySol = formation.y + ((i * 3 + formation.phase) % 7) - 3 + baisser + marche;
      if (variation === 3 && profondeur >= 2) {
        grandeBanniere(x + (estGauche ? 7 : 14), ySol, estGauche, formation.alpha, i + formation.phase);
      }
      ellipsePixel(ctx, x + spriteWidth(soldat, profondeur) * 0.5, ySol + 1,
        5 + profondeur * 4, Math.max(1, profondeur), estGauche ? "#150c0d" : "#07141c", formation.alpha * 0.46);
      drawSprite(ctx, soldat, Math.round(x), Math.round(ySol - spriteHeight(soldat, profondeur)), {
        echelle: profondeur, alpha: formation.alpha, miroir: !estGauche, palette
      });
    }
  }

  if (plan === "avant") {
    // Débris et armes coupés par le bord : le spectateur est au milieu du
    // champ de bataille, pas face à une scène de théâtre vide.
    ctx.globalAlpha = 0.84;
    ctx.fillStyle = "#191217";
    ellipsePixel(ctx, 52, H - 6, 27, 7, "#191217", 0.92);
    ellipsePixel(ctx, W - 49, H - 5, 31, 8, "#10202a", 0.9);
    ctx.fillStyle = "#7c6f68";
    ctx.fillRect(34, H - 34, 2, 30);
    ctx.fillRect(W - 72, H - 39, 2, 35);
    ctx.fillStyle = "#d44b27";
    ctx.fillRect(54, H - 13, 6, 2);
    ctx.fillRect(68, H - 20, 4, 2);
    ctx.fillStyle = "#73c8dc";
    ctx.fillRect(W - 95, H - 16, 12, 1);
    ctx.fillRect(W - 46, H - 25, 9, 1);
    ctx.globalAlpha = 1;
  }
}

function rubanDePouvoir(ctx, options) {
  const {
    x0, y0, x1, y1, progression, couleurs, hauteurArc = 0,
    epaisseur = 8, temps = 0, sens = 1, alpha = 1
  } = options;
  if (progression <= 0) return;
  const avant = ctx.globalAlpha;
  const pas = 6;
  const morceaux = Math.max(1, Math.ceil(((Math.abs(x1 - x0)) / pas) * progression));
  const total = Math.max(1, Math.ceil(Math.abs(x1 - x0) / pas));
  for (let i = 0; i < morceaux; i += 1) {
    const k = Math.min(1, i / total);
    const x = x0 + (x1 - x0) * k;
    const houle = Math.sin(k * Math.PI) * hauteurArc;
    const tremble = Math.sin(temps * 12 + i * 1.7) * (2 + k * 2.4)
      + Math.sin(temps * 5 - i * 2.13) * 2;
    const y = y0 + (y1 - y0) * k - houle * sens + tremble;
    const battement = Math.abs(Math.sin(i * 1.83 + temps * 9));
    const e = Math.max(3, Math.round(epaisseur * (0.35 + battement * 0.72 + Math.sin(k * Math.PI) * 0.22)));
    ellipsePixel(ctx, x, y, e + 2, Math.max(2, e * 0.52), couleurs[2], alpha * (0.5 + battement * 0.18));
    ellipsePixel(ctx, x - 1, y, Math.max(2, e * 0.72), Math.max(1, e * 0.32), couleurs[1], alpha * 0.82);
    ctx.globalAlpha = avant * alpha * (0.7 + battement * 0.25);
    ctx.fillStyle = couleurs[0];
    ctx.fillRect(Math.round(x - e * 0.32), Math.round(y - 1), Math.max(2, Math.round(e * 0.7)), 2);
    // Éclats secondaires et petites branches : l'énergie semble arrachée au
    // flux, pas enfermée dans un tuyau régulier.
    if (i % 2 === 0) {
      const cote = i % 4 === 0 ? -1 : 1;
      ctx.fillStyle = couleurs[i % couleurs.length];
      ctx.fillRect(Math.round(x - 2), Math.round(y + cote * (e * 0.7 + 3)), 2 + i % 4, 2 + i % 5);
    }
    if (i % 3 === 0) {
      ctx.fillStyle = couleurs[0];
      ctx.fillRect(Math.round(x + (i % 5) - 3), Math.round(y - 10 - i % 7), 2, 2);
    }
  }
  ctx.globalAlpha = avant;
}

function torrentDeFeu(ctx, progression, temps, alpha = 1, origine = { x: 124, y: 93 }) {
  if (progression <= 0 || alpha <= 0) return;
  const total = 28;
  const morceaux = Math.max(1, Math.ceil(total * progression));
  for (let i = 0; i < morceaux; i += 1) {
    const k = i / total;
    const x = origine.x + (236 - origine.x) * k;
    const chaos = Math.sin(i * 2.31 + temps * 11) * 3 + Math.sin(i * 0.73 - temps * 7) * 2;
    const y = origine.y + (103 - origine.y) * k - Math.sin(k * Math.PI) * 25 + chaos;
    const battement = Math.abs(Math.sin(i * 1.67 + temps * 9));
    const ventre = 3 + (1 - k) * 3 + battement * 5 + (i % 5 === 0 ? 3 : 0);
    ellipsePixel(ctx, x - 1, y + 2, ventre + 3, Math.max(2, ventre * 0.58), "#871d18", alpha * 0.66);
    ellipsePixel(ctx, x, y, ventre, Math.max(2, ventre * 0.42), "#f0641f", alpha * 0.9);
    ctx.globalAlpha = alpha * (0.76 + battement * 0.2);
    ctx.fillStyle = i % 4 === 0 ? "#ffffff" : "#ffe678";
    ctx.fillRect(Math.round(x - ventre * 0.4), Math.round(y - 1), Math.max(2, Math.round(ventre * 0.82)), 2);
    ctx.globalAlpha = 1;
    // Langues latérales orientées différemment à chaque segment : elles
    // brisent la lecture de tube et font varier la silhouette en permanence.
    if (i % 2 === 0) {
      const sens = i % 4 === 0 ? -1 : 1;
      ctx.globalAlpha = alpha * 0.72;
      ctx.fillStyle = i % 2 ? "#f2481f" : "#ffb332";
      ctx.fillRect(Math.round(x - 1), Math.round(y + sens * (ventre * 0.45 + 1)), 2 + i % 3, 3 + i % 6);
      ctx.fillRect(Math.round(x - 5), Math.round(y + sens * (ventre * 0.7 + 4)), 4, 2);
      ctx.globalAlpha = 1;
    }
    if (i % 4 === 0) {
      ellipsePixel(ctx, x - 8, y - 12 - i % 7, 4 + i % 4, 2, "#2c2024", alpha * 0.34);
      ctx.fillStyle = i % 8 ? "#ff8d2c" : "#ffe272";
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillRect(Math.round(x - 7), Math.round(y + 9 + i % 6), 1 + i % 3, 1 + i % 2);
      ctx.globalAlpha = 1;
    }
  }
  // Masse de départ collée à la paume : le VFX ne flotte plus devant Ulgod.
  ellipsePixel(ctx, origine.x, origine.y, 10, 7, "#c9341b", alpha * 0.72);
  ellipsePixel(ctx, origine.x + 1, origine.y - 1, 6, 4, "#ffb52d", alpha * 0.9);
  ctx.fillStyle = "#fff2a1";
  ctx.globalAlpha = alpha;
  ctx.fillRect(Math.round(origine.x - 1), Math.round(origine.y - 2), 5, 3);
  ctx.globalAlpha = 1;
}

function torrentDeau(ctx, progression, temps, alpha = 1, origine = { x: 355, y: 103 }) {
  if (progression <= 0 || alpha <= 0) return;
  const total = 27;
  const morceaux = Math.max(1, Math.ceil(total * progression));
  for (let i = 0; i < morceaux; i += 1) {
    const k = i / total;
    const x = origine.x + (244 - origine.x) * k;
    const torsion = Math.sin(i * 1.39 + temps * 7.8) * (2 + (1 - k) * 2);
    const y = origine.y + (102 - origine.y) * k + Math.sin(k * Math.PI) * 19 + torsion;
    const houle = Math.abs(Math.sin(i * 1.18 - temps * 8.2));
    const masse = 4 + (1 - k) * 7 + houle * 4;
    ellipsePixel(ctx, x + 1, y + 2, masse + 3, Math.max(3, masse * 0.64), "#124e80", alpha * 0.76);
    ellipsePixel(ctx, x, y, masse, Math.max(2, masse * 0.48), "#2ba3d0", alpha * 0.94);
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = i % 3 === 0 ? "#ffffff" : "#b9f3ff";
    ctx.fillRect(Math.round(x - masse * 0.55), Math.round(y - masse * 0.34), Math.max(3, Math.round(masse * 0.8)), 2);
    ctx.globalAlpha = 1;
    // Crêtes d'écume et gouttes détachées : la matière doit rester liquide.
    if (i % 2 === 1) {
      ctx.globalAlpha = alpha * 0.86;
      ctx.fillStyle = i % 2 ? "#a9eff7" : "#ffffff";
      ctx.fillRect(Math.round(x - 5), Math.round(y - masse * 0.56 - 2), 4 + i % 7, 2);
      ctx.globalAlpha = 1;
    }
    if (i % 3 === 0) {
      ellipsePixel(ctx, x + 5 + i % 7, y - 12 - i % 6, 2 + i % 2, 2, "#87e1f2", alpha * 0.78);
      ellipsePixel(ctx, x - 7, y + 9 + i % 8, 1 + i % 2, 2, "#d9fbff", alpha * 0.68);
    }
  }
  // Petite spirale de rassemblement directement dans le geste d'Umi.
  for (let i = 0; i < 13; i += 1) {
    const a = i * 0.72 + temps * 3.1;
    const r = 3 + i * 0.62;
    ellipsePixel(ctx, origine.x + Math.cos(a) * r, origine.y + Math.sin(a) * r * 0.55,
      2 + i % 2, 1 + i % 2, i % 3 ? "#7fdff1" : "#e6fbff", alpha * (0.42 + i * 0.025));
  }
}

function collisionVapeur(ctx, s, local, duel) {
  const { W } = s;
  const flash = pulse(local, 2.57, 0.035, 0.045, 0.11);
  const choc = pulse(local, 2.57, 0.12, 0.34, 1.18);
  const gonfle = doux(monte(local, 2.57, 0.55)) * descend(local, 4.45, 0.78);
  if (flash <= 0 && choc <= 0 && gonfle <= 0) return 0;
  const rnd = makeRandom(808 + Math.floor(local * 30));
  const cx = W / 2;

  // Flash de quelques frames seulement. Le noyau est une déchirure verticale
  // dentelée, jamais une grosse boule blanche placeholder.
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.78;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 5, 88, 3, 27);
    ctx.fillRect(cx + 2, 94, 4, 17);
    ctx.fillRect(cx - 11, 99, 7, 4);
    ctx.fillRect(cx + 6, 103, 9, 3);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 11; i += 1) {
    const x = cx - 12 + ((i * 7) % 27) + Math.sin(local * 19 + i) * 3;
    const y = 94 + ((i * 11) % 23) - choc * (i % 4) * 4;
    ctx.globalAlpha = choc * (0.42 + (i % 3) * 0.16);
    ctx.fillStyle = i % 4 === 0 ? "#fffde9" : i % 2 ? "#ffd08a" : "#bff3fb";
    ctx.fillRect(Math.round(x), Math.round(y), 2 + i % 5, 3 + (i * 3) % 7);
  }
  ctx.globalAlpha = 1;

  // Colonnes de vapeur de tailles et directions différentes. Les lobes
  // montent, se croisent et s'effilochent au lieu de former un cercle.
  for (let i = 0; i < 22; i += 1) {
    const largeur = 4 + (i % 5) * 3 + gonfle * (4 + i % 4);
    const montee = gonfle * (19 + (i % 8) * 9);
    const x = cx + (i - 10.5) * 4 + Math.sin(local * 3.3 + i * 1.7) * (3 + gonfle * 7);
    const y = 106 - montee + (i % 5) * 6;
    const teinte = i % 5 === 0 ? "#edfaff" : i % 3 === 0 ? "#a8cbd1" : "#c8d4d4";
    ellipsePixel(ctx, x, y, largeur, 3 + (i % 4) * 2 + gonfle * (5 + i % 3), teinte,
      (0.1 + gonfle * 0.4 + choc * 0.15) * (0.62 + (i % 3) * 0.14));
  }

  // Souffle latéral, morceaux de pierre, eau et braises projetés.
  const portee = Math.round((choc * 0.58 + gonfle) * 118);
  for (let i = 0; i < 26; i += 1) {
    const cote = i % 2 ? -1 : 1;
    const distance = 12 + ((i * 13) % Math.max(14, portee || 14));
    const y = 100 + ((i * 7) % 19) - 9 + Math.sin(local * 7 + i) * 3;
    ctx.globalAlpha = Math.max(choc, gonfle) * (0.38 + (i % 4) * 0.12);
    ctx.fillStyle = cote < 0
      ? (i % 4 ? "#ff7f29" : "#ffe17b")
      : (i % 4 ? "#55bad8" : "#d8faff");
    if (cote < 0 && i % 3 === 0) {
      ctx.fillRect(Math.round(cx + cote * distance), Math.round(y - 5), 2, 5 + i % 6);
    } else {
      ellipsePixel(ctx, cx + cote * distance, y, 1 + i % 3, 1 + i % 2, ctx.fillStyle, Math.max(choc, gonfle));
    }
  }
  ctx.globalAlpha = 1;

  // Onde de choc brisée, et réaction immédiate du sol en dessous.
  ctx.fillStyle = "#f1f6f7";
  for (let i = 0; i < 8; i += 1) {
    const distance = Math.round((18 + i * 12) * gonfle);
    ctx.globalAlpha = gonfle * (0.58 - i * 0.045);
    ctx.fillRect(Math.round(cx - distance - 8), 104 + (i % 3) * 3, 8, 1 + (i % 2));
    ctx.fillRect(Math.round(cx + distance), 103 + ((i + 1) % 3) * 3, 8, 1 + (i % 2));
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 9; i += 1) {
    const cote = i % 2 ? -1 : 1;
    const x = cx + cote * (4 + i * 3) * gonfle;
    ctx.fillStyle = cote < 0 ? "#d94b25" : "#8ddceb";
    ctx.fillRect(Math.round(x), 159 + (i % 3) * 2, 2 + i % 3, 7 + i % 4);
  }
  ctx.globalAlpha = 1;
  return Math.max(flash, choc, gonfle);
}

function attaqueDeConfrontation(ctx, s, duel, local, gauche, droite, origines = null) {
  const { W } = s;
  const progressionG = doux(monte(local, 0.9, 1.72));
  const progressionD = doux(monte(local, 1.13, 1.48));
  const extinction = descend(local, 3.72, 0.72);
  const centreY = 103;
  const pouvoirGauche = POUVOIRS_DIVINS[gauche.effet] || gauche.couleurs;
  const pouvoirDroite = POUVOIRS_DIVINS[droite.effet] || droite.couleurs;
  if (duel.monde === "feu-eau") {
    if (local > 0.86) s.sfx("histoire.feu");
    if (local > 1.08) s.sfx("histoire.vague");
    torrentDeFeu(ctx, progressionG, local, extinction, origines?.gauche);
    torrentDeau(ctx, progressionD, local + 0.7, extinction, origines?.droite);
  } else {
    rubanDePouvoir(ctx, {
      x0: origines?.gauche?.x ?? 125, y0: origines?.gauche?.y ?? 93, x1: W / 2 - 5, y1: centreY,
      progression: progressionG, couleurs: pouvoirGauche,
      hauteurArc: 19, epaisseur: 9,
      temps: local, sens: 1, alpha: extinction
    });
    rubanDePouvoir(ctx, {
      x0: origines?.droite?.x ?? W - 126, y0: origines?.droite?.y ?? 103, x1: W / 2 + 5, y1: centreY,
      progression: progressionD, couleurs: pouvoirDroite,
      hauteurArc: 23, epaisseur: 9,
      temps: local + 0.7, sens: -1, alpha: extinction
    });
  }

  // Le pic d'impact est court, mais la vapeur et l'onde de choc restent
  // assez longtemps pour que le cerveau lise la cause puis la conséquence.
  if (duel.monde === "feu-eau") return collisionVapeur(ctx, s, local, duel);
  const impact = pulse(local, 2.57, 0.12, 0.25, 1.18);
  const retombe = doux(monte(local, 2.58, 0.42)) * descend(local, 4.45, 0.7);
  if (impact <= 0 && retombe <= 0) return 0;
  const rnd = makeRandom(808 + Math.floor(local * 36));
  for (let i = 0; i < 54; i += 1) {
    const rayon = 5 + Math.max(impact, retombe * 0.72) * (10 + rnd() * 54);
    const a = rnd() * Math.PI * 2;
    const x = W / 2 + Math.cos(a) * rayon;
    const y = centreY + Math.sin(a) * rayon * 0.62 - retombe * (i % 7) * 4;
    ctx.globalAlpha = Math.max(impact, retombe * 0.65) * (0.25 + rnd() * 0.66);
    ctx.fillStyle = i % 7 === 0 ? "#ffffff" : i % 4 === 0 ? "#cfb7ff" : i % 3 === 0 ? "#ffcf68" : "#9eeeff";
    ctx.fillRect(Math.round(x), Math.round(y), 2 + (i % 4), 2 + (i % 5));
  }
  // Onde brisée : des segments décalés remplacent la barre horizontale.
  const onde = Math.round(impact * 102);
  for (let i = 0; i < 11; i += 1) {
    const cote = i % 2 ? -1 : 1;
    const distance = 8 + (i * 13) % Math.max(12, onde || 12);
    ctx.globalAlpha = impact * (0.62 - i * 0.035);
    ctx.fillStyle = i % 3 ? "#f4f4ff" : "#9c7de0";
    ctx.fillRect(Math.round(W / 2 + cote * distance), centreY - 2 + (i % 4) * 4, 5 + i % 7, 1 + i % 2);
  }
  ctx.globalAlpha = 1;
  return Math.max(impact, retombe);
}

function dessinerConfrontationDivine(ctx, s, duel, local) {
  const { W } = s;
  const gauche = DIEUX_PAR_ID[duel.gauche];
  const droite = DIEUX_PAR_ID[duel.droite];
  const surfaceY = 158;
  const premier = duel.monde === "feu-eau";
  const xGauche = premier ? 88 : 92;
  const xDroite = premier ? W - 88 : W - 92;
  const piedGauche = premier ? 187 : 183;
  const piedDroite = premier ? 180 : 183;
  const hauteurGauche = 128;
  const hauteurDroite = premier ? 120 : 128;
  const apparition = doux(monte(local, 0.04, 0.42));
  const depart = doux(descend(local, 4.82, 0.42));
  const presence = Math.min(apparition, depart);

  cielDeConfrontation(ctx, s, duel, local);
  citePriseAuPiege(ctx, s, duel, local);
  terrainDeConfrontation(ctx, s, duel, local, surfaceY);
  armeeDeConfrontation(ctx, s, duel, local, surfaceY, "arriere");

  // Ombres de contact fragmentées : elles ancrent les pieds sans recréer les
  // deux socles rectangulaires de la version précédente.
  ellipsePixel(ctx, xGauche - 4, piedGauche + 1, 21, 2, "#08070b", presence * 0.54);
  ellipsePixel(ctx, xGauche + 13, piedGauche, 13, 1, "#08070b", presence * 0.36);
  ellipsePixel(ctx, xDroite + 2, piedDroite + 1, 22, 2, "#07131d", presence * 0.52);
  ellipsePixel(ctx, xDroite - 15, piedDroite, 12, 1, "#07131d", presence * 0.34);

  if (premier) {
    // Le feu lèche les bottes d'Ulgod ; les vagues et reflets entourent celles
    // d'Umi. Ces détails passent devant l'ombre mais derrière le sprite.
    for (let i = 0; i < 9; i += 1) {
      const flamme = Math.round(Math.sin(local * 7 + i * 1.3) * 2);
      ctx.globalAlpha = presence * (0.3 + (i % 3) * 0.16);
      ctx.fillStyle = i % 3 === 0 ? "#ffe06e" : i % 2 ? "#ff8d27" : "#bc2f1c";
      ctx.fillRect(xGauche - 29 + i * 7, piedGauche - 4 - (i % 4) * 2 + flamme, 2 + i % 3, 4 + i % 5);
      ctx.fillStyle = i % 2 ? "#6dd5e8" : "#d6f9ff";
      ctx.fillRect(xDroite - 31 + i * 8, piedDroite + (i % 3) * 3, 7 + i % 5, 1);
    }
    ctx.globalAlpha = 1;
  } else {
    // Même poids au sol pour les autres puissances : fissures, pousses ou
    // éclats de magie naissent réellement au contact de leurs pas.
    for (let i = 0; i < 9; i += 1) {
      const gaucheX = xGauche - 29 + i * 7;
      const droiteX = xDroite - 29 + i * 7;
      ctx.globalAlpha = presence * (0.24 + (i % 3) * 0.12);
      ctx.fillStyle = gauche.couleurs[1];
      ctx.fillRect(Math.round(gaucheX), piedGauche + (i % 3) * 2, 5 + i % 4, 1);
      ctx.fillStyle = droite.couleurs[1];
      ctx.fillRect(Math.round(droiteX), piedDroite + ((i + 1) % 3) * 2, 5 + (i + 2) % 4, 1);
      if (duel.monde === "vie-mort" && i % 3 === 0) {
        ctx.fillStyle = gauche.couleurs[0];
        ctx.fillRect(Math.round(gaucheX + 2), piedGauche - 5, 1, 6);
        ctx.fillStyle = droite.couleurs[2];
        ctx.fillRect(Math.round(droiteX + 2), piedDroite - 4, 1, 5);
      }
    }
    ctx.globalAlpha = 1;
  }

  const preparation = doux(monte(local, 0.35, 0.75));
  const reculG = Math.round(doux(monte(local, 0.9, 0.9)) * 2 - doux(monte(local, 2.6, 0.2)) * 4);
  const reculD = Math.round(doux(monte(local, 1.1, 0.8)) * -2 + doux(monte(local, 2.6, 0.2)) * 4);
  dessinerDieu(ctx, gauche, xGauche + reculG, piedGauche, hauteurGauche, local * 0.72, presence * 0.96);
  dessinerDieu(ctx, droite, xDroite + reculD, piedDroite, hauteurDroite, local * 0.72 + 0.7, presence * 0.96);

  // Éclat localisé aux mains pendant la préparation : l'origine du pouvoir
  // reste compréhensible avant même que le projectile ne parte.
  ellipsePixel(ctx, 124, 93, 8 + Math.round(preparation * 7), 5 + Math.round(preparation * 5),
    gauche.couleurs[1], preparation * presence * 0.52);
  ellipsePixel(ctx, W - 125, 103, 8 + Math.round(preparation * 7), 5 + Math.round(preparation * 5),
    droite.couleurs[1], preparation * presence * 0.48);

  const impact = attaqueDeConfrontation(ctx, s, duel, local, gauche, droite, {
    gauche: { x: xGauche + reculG + 36, y: 93 },
    droite: { x: xDroite + reculD - 37, y: 103 }
  });
  if (impact > 0.08) {
    // Éclairage de retour organique : des halos chevauchés, jamais deux
    // rectangles qui reconstitueraient un split-screen.
    ellipsePixel(ctx, W / 2, 105, 82, 47, "#ffffff", impact * 0.1);
    ellipsePixel(ctx, W / 2 - 64, 112, 74, 39, gauche.couleurs[1], impact * 0.1);
    ellipsePixel(ctx, W / 2 + 66, 111, 76, 41, droite.couleurs[1], impact * 0.11);
    // Quelques reflets sur armures et maçonnerie suffisent à relier les plans.
    ctx.globalAlpha = impact * 0.72;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i < 6 ? gauche.couleurs[0] : droite.couleurs[0];
      const x = i < 6 ? 28 + i * 31 : W - 28 - (i - 6) * 31;
      ctx.fillRect(Math.round(x), 174 + (i % 4) * 12, 2, 3);
    }
    ctx.globalAlpha = 1;
    // Cross-light : chaque dieu reçoit quelques pixels de la puissance
    // opposée sur son bord tourné vers l'impact. Les sprites officiels ne
    // sont pas modifiés ; cette lumière contextuelle les ancre dans le plan.
    const eclatGauche = droite.couleurs?.[0] || "#d8faff";
    const eclatDroite = gauche.couleurs?.[0] || "#ffe17b";
    ctx.globalAlpha = Math.min(0.72, impact * 0.64);
    for (let i = 0; i < 9; i += 1) {
      ctx.fillStyle = eclatGauche;
      ctx.fillRect(Math.round(xGauche + reculG + 29 + (i % 3) * 3), 73 + i * 10, 1 + i % 2, 3 + i % 3);
      ctx.fillStyle = eclatDroite;
      ctx.fillRect(Math.round(xDroite + reculD - 34 - (i % 3) * 3), 72 + i * 10, 1 + (i + 1) % 2, 3 + (i + 1) % 3);
    }
    ctx.globalAlpha = 1;
    if (impact > 0.82) {
      s.sfx("histoire.impact");
      s.shake(3.8);
    }
  }

  // Deux ou trois silhouettes proches passent devant le bas du plan et
  // cassent définitivement l'effet de « rangée sur une ligne ».
  armeeDeConfrontation(ctx, s, duel, local, surfaceY, "avant");

  // Les noms ne servent que d'introduction. Ils disparaissent avant que la
  // silhouette et l'attaque aient à partager la même zone visuelle.
  const etiquette = pulse(local, 0.04, 0.2, 0.58, 0.34) * presence;
  nommerDieu(ctx, gauche, 78, 6, etiquette, { compact: true });
  nommerDieu(ctx, droite, W - 78, 6, etiquette, { compact: true });

  drawVignette(ctx, W, s.H, 0.48);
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
      duree: 18,
      musique: "histoire-guerre",
      dialogues: [
        { at: 0.8, texte: "Six puissances veillaient sur un seul monde." },
        { at: 7.4, texte: "Chacune avait un visage, un royaume et une idée très personnelle de l'éternité." },
        { at: 14.5, texte: "Aucune ne savait partager. Alors leurs regards devinrent des menaces." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Le monde reste visible sous les apparitions : les dieux sont des
        // présences gigantesques au-dessus d'Aetheria, jamais de petits NPC.
        panoramaAetheria(ctx, s, { camera: 190, cielSombre: 1, temps: s.t });
        ctx.globalAlpha = 0.36;
        ctx.fillStyle = "#080712";
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;

        const DUREE_PORTRAIT = 2.25;
        const debutFinal = DUREE_PORTRAIT * DIEUX_AETHERIA.length;
        if (s.t < debutFinal) {
          const index = Math.min(DIEUX_AETHERIA.length - 1, Math.floor(s.t / DUREE_PORTRAIT));
          const local = s.t - index * DUREE_PORTRAIT;
          const dieu = DIEUX_AETHERIA[index];
          const entree = doux(monte(local, 0.08, 0.38));
          const sortie = doux(descend(local, DUREE_PORTRAIT - 0.42, 0.36));
          const presence = Math.min(entree, sortie);

          // Bande de ciel propre à la puissance présentée. Les deux bords
          // restent sombres pour transformer le portrait en plan de cinéma.
          for (let y = 18; y < H - 26; y += 1) {
            const k = (y - 18) / (H - 44);
            ctx.globalAlpha = presence * (0.18 + k * 0.18);
            ctx.fillStyle = dieu.couleurs[Math.min(3, Math.floor(k * 4))];
            ctx.fillRect(38, y, W - 76, 1);
          }
          ctx.globalAlpha = 1;
          dessinerDieu(ctx, dieu, W / 2, H - 18, 205, s.t, presence);
          nommerDieu(ctx, dieu, W / 2, 20, presence);
          if (local < 0.12) s.sfx(`histoire.dieu.${dieu.id}`);
        } else {
          // Plan final : les six puissances entourent le même horizon. Chaque
          // silhouette reste une réduction de SON sprite, et non un halo.
          const apparition = doux(monte(s.t, debutFinal, 1.15));
          const tension = doux(monte(s.t, 16.2, 3.1));
          const positions = [40, 120, 198, 282, 360, 440];
          for (let i = 0; i < DIEUX_AETHERIA.length; i += 1) {
            const dieu = DIEUX_AETHERIA[i];
            const retard = i * 0.08;
            const alpha = apparition * doux(monte(s.t, debutFinal + retard, 0.65));
            const sol = 205 + Math.abs(i - 2.5) * 4;
            dessinerDieu(ctx, dieu, positions[i], sol, 112, s.t + i, alpha, { fixe: false });
            // Un filet de couleur part de chaque dieu vers le monde central.
            const departX = positions[i] < W / 2 ? positions[i] + 16 : positions[i] - 16;
            const cibleX = W / 2;
            const pas = cibleX > departX ? 4 : -4;
            ctx.globalAlpha = alpha * (0.28 + tension * 0.34);
            ctx.fillStyle = dieu.couleurs[1];
            for (let x = departX; pas > 0 ? x < cibleX : x > cibleX; x += pas) {
              const k = Math.abs((x - departX) / (cibleX - departX || 1));
              ctx.fillRect(Math.round(x), Math.round(178 - Math.sin(k * Math.PI) * 22), 2, 1);
            }
            ctx.globalAlpha = 1;
          }
          // Aetheria au centre : océan sphérique, continents irréguliers,
          // atmosphère et lignes d'æther. Trois rectangles verts sur un disque
          // bleu donnaient l'impression d'une icône temporaire au milieu des
          // portraits officiels.
          const r = 26;
          const globeX = Math.round(W / 2);
          const globeY = 173;
          ctx.globalAlpha = apparition * 0.18;
          ctx.fillStyle = "#7fd9ff";
          ctx.fillRect(globeX - r - 4, globeY - r - 4, r * 2 + 8, r * 2 + 8);
          ctx.globalAlpha = 1;
          for (let dy = -r; dy <= r; dy += 1) {
            const l = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
            const gy = globeY + dy;
            ctx.fillStyle = dy < -7 ? "#70bfe8" : dy < 11 ? "#3b83be" : "#214f79";
            ctx.fillRect(globeX - l, gy, l * 2, 1);
            ctx.fillStyle = "#9ee3f1";
            ctx.fillRect(globeX - l, gy, Math.max(1, Math.round(l * 0.18)), 1);
            ctx.fillStyle = "#173b63";
            ctx.fillRect(globeX + l - Math.max(1, Math.round(l * 0.22)), gy, Math.max(1, Math.round(l * 0.22)), 1);
          }
          const CONTINENTS = [
            [-15, -13, 8], [-14, -12, 12], [-13, -11, 15], [-12, -10, 15],
            [-11, -9, 13], [-10, -8, 11], [-9, -7, 9], [-8, -6, 8],
            [-7, -5, 7], [-6, -4, 5], [-5, -3, 4],
            [-2, 5, 7], [-1, 3, 12], [0, 2, 15], [1, 1, 17], [2, 2, 16],
            [3, 4, 13], [4, 6, 10], [5, 8, 7], [6, 10, 5],
            [10, -12, 7], [11, -11, 9], [12, -10, 10], [13, -8, 8], [14, -6, 6]
          ];
          for (const [dy, dx, larg] of CONTINENTS) {
            ctx.fillStyle = dy % 3 === 0 ? "#78b552" : dy > 8 ? "#3e7437" : "#589742";
            ctx.fillRect(globeX + dx, globeY + dy, larg, 1);
            if ((dy + dx) % 5 === 0) {
              ctx.fillStyle = "#a8cc68";
              ctx.fillRect(globeX + dx, globeY + dy, Math.max(1, Math.round(larg * 0.32)), 1);
            }
          }
          // Méridiens magiques très fins, courbés par la sphère.
          ctx.globalAlpha = 0.24 + tension * 0.22;
          ctx.fillStyle = "#c6f1ff";
          for (let dy = -20; dy <= 20; dy += 5) {
            const l = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
            ctx.fillRect(globeX - l + 2, globeY + dy, Math.max(1, l * 2 - 4), 1);
          }
          for (let dy = -r + 3; dy < r - 2; dy += 1) {
            const courbe = Math.round(Math.sin((dy / r) * Math.PI) * 5);
            ctx.fillRect(globeX + courbe, globeY + dy, 1, 1);
          }
          ctx.globalAlpha = 1;
          // Liseré atmosphérique, incomplet pour rester organique.
          for (let a = 0; a < 48; a += 1) {
            if (a % 7 === 0) continue;
            const angle = (a / 48) * Math.PI * 2;
            ctx.fillStyle = a < 25 ? "#c9f5ff" : "#4a87b8";
            ctx.fillRect(globeX + Math.round(Math.cos(angle) * (r + 1)), globeY + Math.round(Math.sin(angle) * (r + 1)), 1, 1);
          }
          if (tension > 0.72) {
            drawLightning(ctx, W / 2, 18, 146, 4402, tension > 0.9 ? "v" : "z");
            s.sfx("histoire.presage");
          }
        }
        drawVignette(ctx, W, H, 0.5);
      }
    },

    // ---------------------------------------------------------------------
    {
      id: "guerre",
      duree: 16,
      dialogues: [
        { at: 0.5, texte: "Ulgod embrasa les terres. Umi lui répondit en soulevant les mers." },
        { at: 3.25, texte: "Les dieux appelaient cela une guerre. Les mortels, eux, appelaient cela survivre." },
        { at: 6.7, texte: "La lumière affronta l'ombre, puis la vie elle-même défia la mort." },
        { at: 10.6, texte: "D'autres dieux suivirent. Le monde entier devint leur champ de bataille." }
      ],
      dessiner(ctx, s) {
        const acte = Math.min(2, Math.floor(s.t / 5.34));
        const local = s.t - acte * 5.34;
        dessinerConfrontationDivine(ctx, s, DUELS_DIVINS[acte], local);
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
        { at: 11.5, texte: "Certains engloutirent des royaumes. On les collectionne aujourd'hui. Drôle de progrès." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(0, 0, W, H);
        drawSkyGradient(ctx, W, H, ["#0b0713", "#1a1224", "#2a1147", "#4a0f1a"]);

        // Montage de six créatures RÉELLES du jeu. Chacune apparaît dans sa
        // fenêtre d'illustration, avec son nom, sa famille et ses vraies
        // statistiques : le joueur voit ce qu'il retrouvera dans un deck, pas
        // un archétype dessiné pour l'occasion.
        const CADENCE = 2.1;
        const DEBUT = 2.4;
        const index = Math.floor((s.t - DEBUT) / CADENCE);
        if (index < 0 || index >= BESTIAIRE.length) {
          drawVignette(ctx, W, H, 0.62);
          return;
        }
        const local = (s.t - DEBUT) % CADENCE;
        const bete = BESTIAIRE[index];
        const entree = doux(monte(local, 0, 0.32));
        const sortie = descend(local, CADENCE - 0.34, 0.34);
        const alpha = Math.min(entree, sortie);

        // Flash d'apparition, teinté par la créature : elle surgit de la
        // lumière au lieu de se fondre poliment.
        if (local < 0.16) {
          ctx.globalAlpha = 1 - local / 0.16;
          ctx.fillStyle = PALETTE[bete.teinte];
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 1;
          s.sfx("histoire.revelation." + index);
          if (index % 2 === 0) s.shake(2.4);
        }

        // La fenêtre d'illustration. Elle respire légèrement pendant le plan :
        // un cadre parfaitement immobile fait diaporama.
        const respire = 1 + Math.sin(s.t * 1.6) * 0.012;
        const cadreL = Math.round(W * 0.56 * respire);
        const cadreH = Math.round(H * 0.5 * respire);
        const cx = Math.round(W / 2 - cadreL / 2);
        const cy = Math.round(H * 0.4 - cadreH / 2);

        // Halo derrière le cadre, pour le décoller du fond.
        ctx.globalAlpha = alpha * 0.3;
        ctx.fillStyle = PALETTE[bete.teinte];
        ctx.fillRect(cx - 10, cy - 8, cadreL + 20, cadreH + 16);
        ctx.globalAlpha = 1;

        const art = getStoryImage(bete.cle);
        ctx.globalAlpha = alpha;
        // Cadrage « couvrant » : l'illustration remplit la fenêtre sans jamais
        // être déformée, et on la fait dériver lentement pour donner du
        // mouvement à une image fixe.
        const derive = Math.sin(s.t * 0.5 + index) * 0.04;
        if (!imageCouverte(ctx, art, cx, cy, cadreL, cadreH, alpha, 0.5 + derive)) {
          ctx.fillStyle = PALETTE["2"];
          ctx.fillRect(cx, cy, cadreL, cadreH);
        }
        // Double liseré, comme sur les cartes du jeu.
        ctx.globalAlpha = alpha;
        ctx.fillStyle = PALETTE[bete.teinte];
        ctx.fillRect(cx - 2, cy - 2, cadreL + 4, 2);
        ctx.fillRect(cx - 2, cy + cadreH, cadreL + 4, 2);
        ctx.fillRect(cx - 2, cy - 2, 2, cadreH + 4);
        ctx.fillRect(cx + cadreL, cy - 2, 2, cadreH + 4);
        ctx.globalAlpha = 1;

        // Cartouche : nom, famille et statistiques réelles.
        const yTexte = cy + cadreH + 12;
        ctx.globalAlpha = alpha * 0.8;
        ctx.fillStyle = PALETTE["0"];
        ctx.fillRect(cx - 2, yTexte - 6, cadreL + 4, 30);
        ctx.globalAlpha = 1;
        drawText(ctx, bete.nom, W / 2, yTexte, {
          echelle: 2, couleur: bete.teinte, ombre: "0", centre: true, espacement: 2, alpha
        });
        drawText(ctx, bete.famille.toLocaleUpperCase("fr"), W / 2, yTexte + 15, {
          echelle: 1, couleur: "6", ombre: "0", centre: true, espacement: 2, alpha: alpha * 0.85
        });

        // Orbes de combat, en haut à droite du cadre : la créature EST une
        // carte, et ses chiffres sont ceux de data/cards.json.
        const orbe = (valeur, ox, teinte) => {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = PALETTE["0"];
          ctx.fillRect(ox - 1, cy - 11, 18, 14);
          ctx.fillStyle = PALETTE[teinte];
          ctx.fillRect(ox, cy - 10, 16, 12);
          ctx.globalAlpha = 1;
          drawText(ctx, String(valeur), ox + 8, cy - 8, {
            echelle: 1, couleur: "0", ombre: null, centre: true, alpha
          });
        };
        orbe(bete.attaque, cx + cadreL - 40, "q");
        orbe(bete.vie, cx + cadreL - 18, "i");
        orbe(bete.cout, cx + 2, "e");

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
        { at: 15.2, texte: "Ce jeu prit un nom : Spellaho." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // Composition définitive : mobilier et personnages partagent une
        // échelle humaine unique, les cartes tiennent dans une main et le
        // joueur du premier plan reste entièrement dans l'image.
        const repere = decorTaverne(ctx, s);
        dessinerPartieTaverne(ctx, s);
        brume(ctx, s, repere.plafond, 24, 0.16);
        drawVignette(ctx, W, H, 0.58);
      }
    },
    // ---------------------------------------------------------------------
    {
      id: "partout",
      duree: 16,
      dialogues: [
        { at: 0.5, texte: "Bientôt, Spellaho quitta les tavernes." },
        { at: 4.2, texte: "On y joua dans les villages…" },
        { at: 8, texte: "…dans les académies, au lieu d'étudier." },
        { at: 11.8, texte: "Même les palais s'y mirent. Les couronnes détestent perdre, comme tout le monde." }
      ],
      dessiner(ctx, s) {
        const { W, H } = s;
        // QUATRE PLANS SUCCESSIFS, et non plus quatre cases côte à côte.
        // L'écran divisé en quadrants avec le mot TAVERNE, VILLAGE, ACADEMIE
        // ou PALAIS écrit dessus ressemblait à un écran de debug — et surtout,
        // s'il faut écrire le nom du lieu pour qu'on le reconnaisse, c'est que
        // le décor a échoué. Ici chaque lieu occupe tout le cadre, avec sa
        // propre architecture : on l'identifie sans lire un mot.
        const PLAN = 3.9;
        const index = Math.max(0, Math.min(3, Math.floor(s.t / PLAN)));
        const local = s.t - index * PLAN;
        // Fondu au noir entre les plans : la coupe est franche mais pas sèche.
        const ouverture = doux(monte(local, 0, 0.4));
        const fermeture = doux(descend(local, PLAN - 0.4, 0.4));
        const presence = Math.min(ouverture, fermeture);

        // Léger travelling latéral propre à chaque plan : une image totalement
        // fixe pendant quatre secondes fait diaporama.
        const derive = Math.round((local / PLAN - 0.5) * 16);
        ctx.save();
        ctx.translate(index % 2 === 0 ? -derive : derive, 0);

        if (index === 0) {
          // TAVERNE — on réutilise le décor principal, resserré : pas de
          // seconde version au rabais. La table, les joueurs et les cartes
          // restent jusqu'au raccord par la carte en gros plan.
          decorTaverne(ctx, s, { compact: true });
          dessinerPartieTaverne(ctx, s, { transition: local });
        } else if (index === 1) {
          drawVillageScene(ctx, {
            W, H, temps: s.t, solY: Math.round(H * 0.52),
            ciel: (c, sol) => drawSkyGradient(c, W, sol, ["#2a1147", "#4a0f1a", "#a9662f", "#ffd98a"])
          });
          // Deux enfants jouent à même le sol, sur une caisse retournée. Leur
          // partie doit rester au-dessus de la boîte de dialogue, sinon on ne
          // voit jamais ce qu'ils font.
          const bx = Math.round(W * 0.5);
          const by = Math.round(H * 0.7);
          ctx.fillStyle = PALETTE.b;
          ctx.fillRect(bx - 26, by - 12, 52, 12);
          ctx.fillStyle = PALETTE.c;
          ctx.fillRect(bx - 26, by - 12, 52, 2);
          drawSprite(ctx, ENFANT, bx - 52, by - 12, { echelle: 3 });
          drawSprite(ctx, ENFANT, bx + 26, by - 12, { echelle: 3, miroir: true });
          miniCartesPosees(ctx, bx, by - 14, s.t);
        } else if (index === 2) {
          drawAcademyScene(ctx, { W, H, temps: s.t });
          // Deux vrais apprentis jouent derrière un pupitre. Le professeur
          // se retourne : l'étudiant violet cache alors une carte sous son
          // livre, ce qui matérialise la chute comique de Rena.
          const px = Math.round(W * 0.5);
          const py = Math.round(H * 0.75);
          const profX = Math.round(W - 54 - doux(monte(local, 0.7, 2.1)) * 37);
          ellipsePixel(ctx, profX + 18, py + 1, 13, 2, "#171322", 0.48);
          drawSprite(ctx, PROFESSEUR, profX, py - spriteHeight(PROFESSEUR, 3), { echelle: 3, miroir: true });
          // Apprentis d'abord, pupitre ensuite : leurs jambes et leurs chaises
          // sont réellement masquées par le meuble, comme des joueurs assis.
          drawSprite(ctx, ETUDIANT_BLEU, px - 76, py - 31 - spriteHeight(ETUDIANT_BLEU, 3) + 20, { echelle: 3 });
          drawSprite(ctx, ETUDIANT_VIOLET, px + 39, py - 31 - spriteHeight(ETUDIANT_VIOLET, 3) + 20, { echelle: 3, miroir: true });
          bois(ctx, px - 72, py - 31, 144, 10, "h", 6, ["#ad7540", "#774522", "#422416", "#1c1010"]);
          ctx.fillStyle = "#382035";
          ctx.fillRect(px - 64, py - 21, 7, 22);
          ctx.fillRect(px + 57, py - 21, 7, 22);
          ctx.fillStyle = "#53324d";
          ctx.fillRect(px - 80, py - 12, 12, 8);
          ctx.fillRect(px + 68, py - 12, 12, 8);
          miniCartesPosees(ctx, px, py - 33, s.t);
          if (local > 2.3) {
            const cache = doux(monte(local, 2.3, 0.5));
            ctx.fillStyle = "#efe3b2";
            ctx.fillRect(Math.round(px + 11 + cache * 29), py - 41, 15, 5);
            ctx.fillStyle = "#7650a3";
            ctx.fillRect(Math.round(px + 14 + cache * 29), py - 40, 9, 2);
          }
        } else {
          drawPalaceScene(ctx, { W, H, temps: s.t });
          // Partie discrète au pied du trône : nobles richement habillés et
          // gardes royaux distincts des étudiants de l'académie.
          const px = Math.round(W * 0.5 + 16);
          const py = Math.round(H * 0.76);
          for (const x of [88, W - 126]) ellipsePixel(ctx, x + 17, py, 13, 2, "#5f5260", 0.42);
          drawSprite(ctx, GARDE_ROYAL, 88, py - spriteHeight(GARDE_ROYAL, 3), { echelle: 3 });
          drawSprite(ctx, GARDE_ROYAL, W - 126, py - spriteHeight(GARDE_ROYAL, 3), { echelle: 3, miroir: true });
          drawSprite(ctx, NOBLE_ROUGE, px - 100, py - 34 - spriteHeight(NOBLE_ROUGE, 3) + 22, { echelle: 3 });
          drawSprite(ctx, NOBLE_BLEU, px + 58, py - 34 - spriteHeight(NOBLE_BLEU, 3) + 22, { echelle: 3, miroir: true });
          // Vraie table à cartes avec chant, pieds, decks et chaises.
          ctx.fillStyle = "#e2b64f";
          ctx.fillRect(px - 59, py - 35, 118, 5);
          ctx.fillStyle = "#773c25";
          ctx.fillRect(px - 55, py - 30, 110, 8);
          ctx.fillRect(px - 49, py - 22, 6, 23);
          ctx.fillRect(px + 43, py - 22, 6, 23);
          ctx.fillStyle = "#9f2940";
          ctx.fillRect(px - 80, py - 14, 14, 10);
          ctx.fillRect(px + 67, py - 14, 14, 10);
          miniCartesPosees(ctx, px, py - 36, s.t);
          // Deux spectateurs brisent le miroir parfait de la cour.
          drawSprite(ctx, NOBLE_BLEU, 33, py - spriteHeight(NOBLE_BLEU, 2), { echelle: 2 });
          drawSprite(ctx, NOBLE_ROUGE, W - 54, py - spriteHeight(NOBLE_ROUGE, 2), { echelle: 2, miroir: true });
        }
        ctx.restore();

        // Voile de transition, en espace ÉCRAN : il ne suit pas le travelling.
        if (presence < 1) {
          ctx.globalAlpha = 1 - presence;
          ctx.fillStyle = PALETTE["0"];
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 1;
        }
        if (local < 0.12) s.sfx("histoire.page." + index);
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
        // Nouvelle composition : une chambre d'archives nocturne, une table
        // étroite éclairée à la bougie et une ancienne carte Spellaho. Aucun
        // corps ou visage n'est coupé au bord du cadre.
        drawSkyGradient(ctx, W, H, ["#080711", "#111021", "#1f1930", "#2d2338"]);

        // Mur de pierre et grande fenêtre ogivale au fond.
        for (let y = 18; y < 176; y += 9) {
          for (let x = (y / 9) % 2 ? -14 : 0; x < W; x += 28) {
            ctx.fillStyle = (x + y) % 3 === 0 ? "#332a42" : "#292238";
            ctx.fillRect(x, y, 26, 8);
            ctx.fillStyle = "#171322";
            ctx.fillRect(x, y + 8, 26, 1);
          }
        }
        const fenX = Math.round(W / 2 - 43);
        const fenY = 32;
        for (let y = 0; y < 92; y += 1) {
          const retrait = y < 28 ? Math.round((28 - y) * 1.38) : 0;
          ctx.fillStyle = y < 48 ? "#18264a" : "#29486e";
          ctx.fillRect(fenX + retrait, fenY + y, 86 - retrait * 2, 1);
        }
        // Châssis continu : montant central jusqu'à l'appui, trois traverses
        // réellement raccordées et jambages latéraux. L'ancienne version
        // laissait le montant flotter un pixel avant le bas de la fenêtre.
        ctx.fillStyle = "#12101d";
        ctx.fillRect(fenX - 3, fenY + 28, 3, 65);
        ctx.fillRect(fenX + 86, fenY + 28, 3, 65);
        for (let y = fenY + 30; y < fenY + 92; y += 28) ctx.fillRect(fenX - 1, y, 88, 3);
        ctx.fillRect(W / 2 - 2, fenY + 7, 4, 88);
        ctx.fillRect(fenX - 4, fenY + 92, 94, 4);
        ctx.fillStyle = "#e9e7d5";
        ctx.fillRect(W / 2 + 21, fenY + 19, 8, 8);
        ctx.fillStyle = "#aeb9ce";
        ctx.fillRect(W / 2 + 25, fenY + 19, 4, 8);

        // Rayonnages vraiment asymétriques : meuble haut à gauche, cabinet
        // plus court à droite, lacunes, rouleaux et reliures inclinées.
        for (const [bx, by, bw, bh, niveaux, seed] of [[15, 38, 132, 139, 6, 41], [W - 125, 59, 109, 118, 5, 73]]) {
          bois(ctx, bx, by, bw, bh, "v", seed, ["#8d5930", "#60351f", "#321a14", "#180d0c"]);
          const rnd = makeRandom(seed);
          for (let etage = 0; etage < niveaux; etage += 1) {
            const sy = by + 7 + etage * Math.floor((bh - 9) / niveaux);
            ctx.fillStyle = "#24120f";
            ctx.fillRect(bx + 4, sy + 15, bw - 8, 3);
            let x = bx + 7;
            while (x < bx + bw - 9) {
              const largeurLivre = 3 + Math.floor(rnd() * 4);
              const hLivre = 7 + Math.round(rnd() * 10);
              const couleurs = ["#6b2740", "#3d4d78", "#5d6533", "#78502f", "#4c315f"];
              if (rnd() > 0.13) {
                ctx.fillStyle = couleurs[Math.floor(rnd() * couleurs.length)];
                ctx.fillRect(x, sy + 15 - hLivre, largeurLivre, hLivre);
                if (rnd() > 0.35) {
                  ctx.fillStyle = "#b78b45";
                  ctx.fillRect(x, sy + 17 - hLivre, largeurLivre, 1);
                }
              }
              x += largeurLivre + 1 + Math.floor(rnd() * 2);
            }
            if (etage === niveaux - 2) {
              ctx.fillStyle = "#d3b477";
              ctx.fillRect(bx + bw - 30, sy + 9, 18, 5);
              ctx.fillStyle = "#8f6a3e";
              ctx.fillRect(bx + bw - 27, sy + 10, 12, 1);
            }
          }
        }

        // Table d'archives à taille humaine : plateau, deux blocs de tiroirs,
        // niche centrale, parchemins et outils de scribe.
        const tableY = 184;
        ctx.fillStyle = "#2c1513";
        ctx.fillRect(62, tableY + 11, W - 124, 42);
        ctx.fillStyle = "#704020";
        ctx.fillRect(54, tableY, W - 108, 12);
        ctx.fillStyle = "#bc7a42";
        ctx.fillRect(58, tableY, W - 116, 3);
        for (const tx of [72, 110, W - 148, W - 110]) {
          ctx.fillStyle = "#53301f";
          ctx.fillRect(tx, tableY + 17, 30, 14);
          ctx.fillStyle = "#a56738";
          ctx.fillRect(tx + 3, tableY + 20, 24, 1);
          ctx.fillStyle = "#d3a95e";
          ctx.fillRect(tx + 14, tableY + 24, 3, 2);
        }
        ctx.fillStyle = "#160e12";
        ctx.fillRect(153, tableY + 14, W - 306, 39);
        // Encrier, plume, livre et rouleau.
        ctx.fillStyle = "#11101c";
        ctx.fillRect(151, tableY - 8, 10, 9);
        ctx.fillStyle = "#7e62a3";
        ctx.fillRect(154, tableY - 6, 4, 4);
        ctx.fillStyle = "#e7d4a5";
        for (let i = 0; i < 11; i += 1) ctx.fillRect(161 + i, tableY - 16 - i, 2, 2);
        ctx.fillStyle = "#d9c291";
        ctx.fillRect(W - 132, tableY - 8, 57, 8);
        ctx.fillStyle = "#9b774e";
        ctx.fillRect(W - 123, tableY - 6, 39, 1);

        // Bougie et lumière locale chaude.
        drawCandle(ctx, 105, tableY - 2, s.t, 2);
        const feu = 0.72 + Math.sin(s.t * 7) * 0.1;
        for (let r = 70; r > 4; r -= 5) {
          ctx.globalAlpha = Math.max(0, (1 - r / 70) * 0.018 * feu);
          ctx.fillStyle = "#ffbd58";
          ctx.fillRect(105 - r, tableY - 62 - Math.round(r * 0.25), r * 2, Math.round(r * 0.8));
        }
        ctx.globalAlpha = 1;

        // L'ancienne carte est plus petite et son design Spellaho tient dans
        // son propre cadre : aucun carré violet ne dépasse comme une UI.
        const reveil = doux(monte(s.t, 1.1, 3.2));
        const pulseCarte = 0.62 + Math.sin(s.t * 3.4) * 0.16;
        const levitation = doux(monte(s.t, 7.2, 2.0));
        const carteL = 28;
        const carteH = 42;
        const carteX = Math.round(W / 2 - carteL / 2);
        const carteY = Math.round(tableY - carteH + 4 - levitation * 5 - Math.sin(s.t * 2.2) * levitation);
        for (let i = 0; i < 11; i += 1) {
          const a = i * 2.399 + s.t * 0.22;
          const r = 25 + (i % 4) * 4;
          ctx.globalAlpha = reveil * pulseCarte * (0.18 + (i % 3) * 0.1);
          ctx.fillStyle = i % 3 === 0 ? "#dcb8ff" : i % 2 ? "#8f54cf" : "#56307c";
          ctx.fillRect(Math.round(W / 2 + Math.cos(a) * r), Math.round(carteY + carteH / 2 + Math.sin(a) * r * 0.7), 2, 2);
        }
        ctx.globalAlpha = 0.17 * reveil * pulseCarte;
        ellipsePixel(ctx, W / 2, carteY + carteH / 2, 25, 30, "#9b5de5", 1);
        ctx.globalAlpha = 0.26 * levitation;
        ellipsePixel(ctx, W / 2, tableY + 2, 20 - levitation * 3, 4, "#6d3d8f", 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#100b17";
        ctx.fillRect(carteX - 2, carteY - 2, carteL + 4, carteH + 4);
        ctx.fillStyle = "#d6a44a";
        ctx.fillRect(carteX, carteY, carteL, carteH);
        ctx.fillStyle = "#4a226d";
        ctx.fillRect(carteX + 2, carteY + 2, carteL - 4, carteH - 4);
        const artRena = getStoryImage("rena");
        if (artRena?.complete && artRena.naturalWidth > 0 && typeof ctx.drawImage === "function") {
          const avant = ctx.globalAlpha;
          ctx.globalAlpha = avant * (0.52 + reveil * 0.48);
          ctx.drawImage(artRena, carteX + 4, carteY + 4, carteL - 8, 17);
          ctx.globalAlpha = avant;
        }
        ctx.fillStyle = "#160f21";
        ctx.fillRect(carteX + 4, carteY + 23, carteL - 8, 10);
        drawText(ctx, "RENA", carteX + carteL / 2, carteY + 25, {
          echelle: 1, couleur: "7", centre: true, espacement: 0, alpha: 0.55 + reveil * 0.45
        });
        ctx.fillStyle = "#d85b46";
        ctx.fillRect(carteX + 3, carteY + 36, 6, 4);
        ctx.fillStyle = "#72b969";
        ctx.fillRect(carteX + carteL - 9, carteY + 36, 6, 4);
        ctx.fillStyle = "#fff1c9";
        ctx.fillRect(carteX + 5, carteY + 38, 2, 1);
        ctx.fillRect(carteX + carteL - 7, carteY + 38, 2, 1);

        const embrasement = doux(monte(s.t, 10.2, 2.2));
        if (embrasement > 0) {
          const rnd = hasardAnime(s, 902);
          for (let i = 0; i < 22; i += 1) {
            const a = (i / 22) * Math.PI * 2 + s.t * 0.3;
            const r = 18 + embrasement * (22 + (i % 5) * 4);
            ctx.globalAlpha = embrasement * 0.68;
            ctx.fillStyle = i % 3 === 0 ? "#ffffff" : i % 2 ? PALETTE.v : PALETTE.u;
            ctx.fillRect(Math.round(W / 2 + Math.cos(a) * r), Math.round(carteY + 30 + Math.sin(a) * r * 0.6), 2, 2);
          }
          ctx.globalAlpha = 1;
          if (rnd() < 0.22) s.par.emit({
            x: W / 2 + (rnd() - 0.5) * 30, y: carteY + 50,
            vx: (rnd() - 0.5) * 12, vy: -10 - rnd() * 13,
            duree: 1.1, couleur: rnd() > 0.5 ? "u" : "v"
          });
        }
        drawVignette(ctx, W, H, 0.68);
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
