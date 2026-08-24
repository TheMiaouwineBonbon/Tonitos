// Vérification automatisée basique : démarre le serveur, teste les fichiers
// statiques, les données et les endpoints du salon multijoueur (code 1234).
// Usage : node tools/smoke-test.js
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import pathModule from "node:path";
import { surchargesNeutralisees } from "./cascade-css.mjs";

const require = createRequire(import.meta.url);
const __dirname = pathModule.dirname(fileURLToPath(import.meta.url));
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const PORT = 4188;
const base = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [path.join(__dirname, "..", "serve.js")], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "pipe"]
});

let failed = 0;
function check(name, condition, detail = "") {
  console.log(`${condition ? "  OK  " : "ECHEC "} ${name}`);
  if (!condition) {
    if (detail) console.log(`       ${detail}`);
    failed += 1;
  }
}

function waitForServer() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout démarrage serveur")), 5000);
    server.stdout.on("data", (chunk) => {
      if (String(chunk).includes("disponible")) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.stderr.on("data", (chunk) => process.stderr.write(chunk));
  });
}

const json = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});

// --- Clés de cache des imports ---------------------------------------
// Les modules sont importés avec un `?v=` écrit à la main. Si on modifie un
// module sans toucher sa clé, le navigateur d'un joueur déjà venu continue de
// servir l'ancienne copie : le jeu tourne alors avec un moteur périmé, sans
// aucun signe visible. Deux règles suffisent à l'éviter, et elles se
// vérifient sans réseau, à partir de la seule date du dernier commit.
//
// Les pages HTML comptent autant que les modules. Elles ont d'ailleurs été
// l'angle mort : `cartes.html` réclamait `cartes.js?v=20260820` alors que
// `cartes.js` avait changé deux jours plus tard. Le fichier en ligne était
// bien à jour, mais aucun navigateur déjà venu ne le retéléchargeait — donc
// la Collection continuait d'afficher les anciennes cartes. Cinq références
// étaient périmées de cette façon, sur les trois pages.
function verifierClesDeCache() {
  const { execSync } = require("child_process");
  const racine = path.join(__dirname, "..");
  // Tout fichier qui importe un module doit figurer ici. `reglages.js`
  // manquait à l'appel, et sa clé pour `audio.js` avait divergé de celle
  // de `game.js` : le navigateur chargeait deux copies du module audio,
  // donc deux SoundManager. Régler le volume dans les options ne touchait
  // pas les sons de la partie.
  const fichiers = [
    "game.js",
    "cartes.js",
    "impression.js",
    "carte-gabarit.mjs",
    "decks.mjs",
    "accueil.js",
    "menu-jeu.js",
    "collection.js",
    "reglages.js",
    "histoire.js",
    "histoire-scenes.mjs",
    "histoire-fonte.mjs",
    "histoire-sprites.mjs",
    "histoire-heros.mjs",
    "apercu-sprites.html",
    "index.html",
    "cartes.html",
    "impression.html",
    // Les pages d'outillage comptent aussi : une clé oubliée y fait relire une
    // version périmée des modules, et on juge alors un rendu qui n'est plus
    // celui du jeu.
    "tools/histoire-preview.html"
  ];
  // Couvre les imports ES (`from "./x.mjs?v=..."`) comme les attributs des
  // pages (`src=` / `href=`), et les feuilles de style autant que les scripts.
  // Le troisième groupe capture la clé ENTIÈRE, suffixe compris. Le contrôle
  // d'unicité ne comparait que la date : deux imports d'un même module écrits
  // `?v=20260824-aetheria-6` et `?v=20260824-aetheria-6` passaient sans un
  // mot, alors que le navigateur les traite comme deux URL distinctes et
  // charge bel et bien deux copies du module.
  const motif = /["'`](\.{1,2}\/[A-Za-z0-9_.-]+\.(?:m?js|css))\?v=((\d{8})[^"'`]*)["'`]/g;
  const clesParModule = new Map();

  for (const fichier of fichiers) {
    const chemin = path.join(racine, fichier);
    if (!fs.existsSync(chemin)) continue;
    const source = fs.readFileSync(chemin, "utf8");
    for (const [, reference, cle, date] of source.matchAll(motif)) {
      // Le chemin importé est relatif au FICHIER qui l'écrit, pas à la racine :
      // les pages d'outillage vivent dans `tools/` et remontent d'un cran.
      const cible = path.resolve(path.dirname(chemin), reference);
      if (!fs.existsSync(cible) || !cible.startsWith(racine)) continue;
      const module = path.relative(racine, cible).split(path.sep).join("/");
      const modifie = execSync(`git log -1 --format=%cd --date=format:%Y%m%d -- ${module}`, {
        cwd: racine
      })
        .toString()
        .trim();
      check(
        `${fichier} : la clé de cache de ${module} couvre sa dernière modification`,
        !modifie || date >= modifie,
        `clé ${date}, module modifié le ${modifie} — incrémente le \`?v=\` de ${module} dans ${fichier}`
      );
      const connues = clesParModule.get(module) || new Set();
      connues.add(cle);
      clesParModule.set(module, connues);
    }
  }

  // Deux clés différentes pour un même module font télécharger et exécuter
  // deux copies distinctes : les états divergent en silence.
  for (const [module, cles] of clesParModule) {
    check(
      `${module} est importé avec une seule clé de cache`,
      cles.size === 1,
      cles.size > 1 ? `clés trouvées : ${[...cles].join(", ")}` : ""
    );
  }
}

// --- Contexte non sécurisé -------------------------------------------------

// LE DÉFAUT QUE CE CONTRÔLE PROTÈGE. `crypto.randomUUID` n'est exposé que dans
// un contexte sécurisé : HTTPS, ou `localhost`. Une page servie en clair sur
// une adresse de réseau local — `http://192.168.1.22:4173`, celle qu'on tape
// forcément depuis un téléphone — n'en est pas un, et la méthode vaut
// `undefined`.
//
// Le jeu l'appelait une vingtaine de fois, dont dans `normalizeAccount`, qui
// tourne au tout premier écran. Sur la machine de développement, qui ouvre le
// jeu sur `localhost`, rien ne se voyait ; sur le téléphone, le jeu mourait
// avant d'afficher quoi que ce soit. Ce n'était ni iOS ni Safari : n'importe
// quel appareil atteignant le serveur par son IP tombait dessus.
function verifierContexteNonSecurise() {
  const racine = path.join(__dirname, "..");
  const fichiers = fs
    .readdirSync(racine)
    .filter((f) => /\.(m?js)$/.test(f) && f !== "serve.js");
  const fautifs = [];
  for (const fichier of fichiers) {
    const source = fs.readFileSync(path.join(racine, fichier), "utf8");
    // `identifiant.mjs` est le seul endroit autorisé à toucher `randomUUID` :
    // c'est lui qui teste la disponibilité et fournit le repli.
    if (source.includes("crypto.randomUUID") && fichier !== "identifiant.mjs") {
      fautifs.push(`${fichier} → crypto.randomUUID (passer par identifiantUnique())`);
    }
    // `crypto.subtle` reste permis — on ne remplace pas PBKDF2 par un calcul
    // maison — mais uniquement DERRIÈRE un test de disponibilité, afin que
    // l'écran explique la situation au lieu de lever un TypeError.
    if (source.includes("crypto.subtle") && !source.includes("chiffrementDisponible")) {
      fautifs.push(`${fichier} → crypto.subtle sans garde (voir chiffrementDisponible)`);
    }
  }
  check(
    "aucun module du navigateur n'appelle une API de contexte sécurisé sans garde",
    fautifs.length === 0,
    `${fautifs.join(", ")} — ces API valent \`undefined\` hors HTTPS et hors ` +
      `localhost, donc sur tout téléphone qui atteint le serveur par son ` +
      `adresse IP.`
  );

  // Le repli doit produire un vrai UUID v4, sinon les identifiants de partie et
  // de compte cessent d'être comparables d'un appareil à l'autre.
  const source = fs.readFileSync(path.join(racine, "identifiant.mjs"), "utf8");
  check(
    "identifiant.mjs prévoit un repli sans contexte sécurisé",
    source.includes("getRandomValues"),
    "le repli doit s'appuyer sur crypto.getRandomValues, qui reste disponible " +
      "hors contexte sécurisé"
  );
}

// Les classes posées sur `<body>` sont des ÉTATS ; les classes de CSS sont
// des COMPOSANTS. Quand les deux portent le même nom, le body hérite du
// style du composant. C'est arrivé avec `game-menu-open`, à la fois état du
// body et classe du bouton d'ouverture : le body prenait `display:
// inline-flex`, cessait de faire la largeur de l'écran et découvrait une
// bande vide sur la droite. Rien dans le rendu ne signale une telle
// collision — ni erreur, ni débordement — d'où cette vérification.
function verifierClassesDuBody() {
  const racine = path.join(__dirname, "..");
  const sources = fs.readdirSync(racine).filter((f) => /\.(m?js)$/.test(f));
  const feuilles = fs.readdirSync(racine).filter((f) => /\.css$/.test(f));

  // Classes que le JS ajoute au body, quelle que soit la forme d'appel.
  const classesEtat = new Set();
  const motifs = [
    /document\.body\.classList\.(?:add|toggle|remove)\(\s*["'`]([\w-]+)["'`]/g,
    /body\.classList\.(?:add|toggle|remove)\(\s*["'`]([\w-]+)["'`]/g
  ];
  for (const fichier of sources) {
    const source = fs.readFileSync(path.join(racine, fichier), "utf8");
    for (const motif of motifs) {
      for (const [, classe] of source.matchAll(motif)) classesEtat.add(classe);
    }
  }

  for (const classe of classesEtat) {
    const coupables = [];
    for (const feuille of feuilles) {
      const css = fs.readFileSync(path.join(racine, feuille), "utf8");
      // Un sélecteur `.classe` en tête de règle, sans `body` devant :
      // il vise un composant, et le body le récupère au passage.
      const motif = new RegExp(`(^|[,{}]\\s*)\\.${classe}(?![\\w-])[^{,]*\\{`, "gm");
      for (const trouve of css.matchAll(motif)) {
        const avant = css.slice(Math.max(0, trouve.index - 6), trouve.index);
        if (/body\s*$/.test(avant)) continue;
        coupables.push(`${feuille} : ${trouve[0].trim().slice(0, 40)}`);
      }
    }
    check(
      `la classe d'état "${classe}" du body ne stylise aucun composant`,
      coupables.length === 0,
      coupables.length ? `${coupables[0]} — le body hérite de ce style, renomme l'un des deux` : ""
    );
  }
}

// Sur téléphone en paysage, la scène de l'accueil passe en deux colonnes. Les
// trois blocs qu'elle contient — portail, tuiles, bandeau « Reprendre la
// partie » — doivent y nommer LEUR case. Avec un placement automatique, le
// résultat dépendait du nombre de blocs visibles : dès qu'une partie était en
// cours, le bandeau prenait la ligne 1 de la colonne 2 et renvoyait les tuiles
// sous le portail, laissant la moitié droite de l'écran vide. L'accueil
// semblait donc casser une fois sur deux. Rien dans la console ne le signale :
// d'où cette vérification statique.
function verifierPlacementAccueilPaysage() {
  const css = fs.readFileSync(path.join(__dirname, "..", "accueil.css"), "utf8");
  const debut = css.indexOf("@media (max-height: 560px) and (orientation: landscape)");
  check(
    "l'accueil possède une mise en page dédiée au paysage",
    debut !== -1,
    "media query (max-height: 560px) and (orientation: landscape) introuvable"
  );
  if (debut === -1) return;

  for (const selecteur of [".home-portal", ".home-menu", ".home-reprendre"]) {
    // Une règle qui nomme À LA FOIS la colonne et la ligne suffit : sans les
    // deux, l'ordre du DOM et le nombre de blocs visibles décident du résultat.
    // Extraction sans expression régulière : le sélecteur, son accolade
    // ouvrante, puis le corps jusqu'à la fermante.
    const corps = [];
    for (let i = css.indexOf(selecteur); i !== -1; i = css.indexOf(selecteur, i + 1)) {
      const suite = css.slice(i + selecteur.length);
      const ouvrante = suite.search(/\S/);
      if (suite[ouvrante] !== "{") continue;
      const fermante = suite.indexOf("}");
      if (fermante !== -1) corps.push(suite.slice(ouvrante + 1, fermante));
    }
    const place = corps.some(
      (regle) => /grid-column\s*:/.test(regle) && /grid-row\s*:/.test(regle)
    );
    check(
      selecteur + " nomme sa colonne ET sa ligne pour l'accueil en paysage",
      place,
      "placement automatique : l'ordre des blocs dépendrait de ceux qui sont affichés"
    );
  }

  // Les anneaux et orbites sortent de la boîte du portail : la mise en page
  // doit leur réserver la place, sinon le bord de l'écran les rogne.
  check(
    "le portail réserve le débord de ses orbites (--portal-bleed)",
    /--portal-bleed\s*:/.test(css) && /margin-inline\s*:\s*var\(--portal-bleed\)/.test(css),
    "sans réservation, le bord de l'écran rogne les anneaux du portail"
  );

  // Zone sûre iOS : en paysage la caméra mord sur un bord, et change de côté
  // selon le sens de rotation. Le plateau la respecte déjà ; l'accueil aussi.
  check(
    "l'accueil respecte la zone sûre de l'écran (encoche iPhone)",
    /--home-safe-left\s*:\s*env\(safe-area-inset-left/.test(css) &&
      /var\(--home-safe-left\)/.test(css) &&
      /var\(--home-safe-right\)/.test(css),
    "le bouton Jouer passerait sous la caméra sur iPhone en paysage"
  );
}

// Une surcharge responsive placée AVANT une règle globale qui redéclare la même
// propriété, avec le même sélecteur, ne s'applique jamais : la media query
// n'ajoute aucune spécificité, donc c'est l'ordre du fichier qui tranche. Rien
// ne le signale — ni erreur, ni avertissement — et on en avait accumulé 22 au
// fil des passes. Elles sont supprimées ; cette vérification refuse leur retour.
function verifierCascadeResponsive() {
  const racine = path.join(__dirname, "..");
  const feuilles = fs.readdirSync(racine).filter((nom) => nom.endsWith(".css"));
  for (const feuille of feuilles) {
    const mortes = surchargesNeutralisees(fs.readFileSync(path.join(racine, feuille), "utf8"));
    const premiere = mortes[0];
    check(
      `${feuille} : aucune surcharge responsive neutralisée par une règle globale`,
      mortes.length === 0,
      premiere
        ? `${mortes.length} trouvée(s), dont ligne ${premiere.ligne} « ${premiere.media} » ` +
          `${premiere.selecteur} { ${premiere.propriete} }, écrasée ligne ${premiere.ecraseeLigne}`
        : ""
    );
  }
}

// Le garde anti-version périmée d'`index.html` compare le `meta` de la page
// à `version.json`. Si les deux divergent, il déclenche un rechargement à
// chaque visite — exactement la boucle qu'il est censé éviter. Les deux
// valeurs doivent donc bouger ensemble, et suivre les clés des modules.
function verifierVersionPubliee() {
  const racine = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(racine, "index.html"), "utf8");
  const cheminJson = path.join(racine, "version.json");

  const meta = html.match(/<meta\s+name="spellaho-build"\s+content="([^"]+)"/);
  check("index.html déclare sa version (meta spellaho-build)", Boolean(meta));
  check("version.json existe", fs.existsSync(cheminJson));
  if (!meta || !fs.existsSync(cheminJson)) return;

  let publiee = null;
  try {
    publiee = JSON.parse(fs.readFileSync(cheminJson, "utf8")).build;
  } catch (erreur) {
    check("version.json est un JSON valide", false, erreur.message);
    return;
  }

  check(
    "version.json annonce la même version qu'index.html",
    publiee === meta[1],
    `version.json = ${publiee}, index.html = ${meta[1]} — le garde rechargerait la page en boucle`
  );

  // Chaque module garde la clé de sa propre dernière modification — c'est
  // la convention du projet, et deux sessions peuvent les bumper
  // séparément. Ce qui doit tenir, c'est que la version publiée bouge dès
  // qu'`index.html` bouge : sinon un navigateur qui garde l'ancienne page
  // en cache ne serait jamais détecté par le garde.
  const { execSync } = require("child_process");
  const modifie = execSync("git log -1 --format=%cd --date=format:%Y%m%d -- index.html", { cwd: racine })
    .toString()
    .trim();
  const dateVersion = (meta[1].match(/^(\d{8})/) || [])[1];
  check(
    "la version publiée couvre la dernière modification d'index.html",
    Boolean(dateVersion) && (!modifie || dateVersion >= modifie),
    `version ${meta[1]}, index.html modifié le ${modifie} — incrémente le meta spellaho-build et version.json`
  );
}

// Le prologue est chargé en différé : une faute dans son nom de module ou
// un bouton retiré du HTML ne casse pas l'accueil, seulement le premier clic
// sur Histoire. Ces gardes vérifient donc l'intégration statique complète.
function verifierIntegrationHistoire() {
  const racine = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(racine, "index.html"), "utf8");
  const accueil = fs.readFileSync(path.join(racine, "accueil.js"), "utf8");
  const moteur = fs.readFileSync(path.join(racine, "histoire.js"), "utf8");
  const scenes = fs.readFileSync(path.join(racine, "histoire-scenes.mjs"), "utf8");
  const assets = fs.readFileSync(path.join(racine, "histoire-assets.mjs"), "utf8");

  check(
    "Histoire possède un accès, un écran de chapitre et un canvas 16:9",
    html.includes('data-goto="histoire"') &&
      html.includes('data-panel="histoire"') &&
      html.includes('data-story-canvas') &&
      html.includes('width="480" height="270"')
  );
  check(
    "la fin de l'Histoire propose Jouer, Rejouer et Retour",
    html.includes("data-story-play") &&
      html.includes("data-story-replay") &&
      html.includes("data-story-back") &&
      accueil.includes("ouvrirPreparation();")
  );
  check(
    "Passer et Retour libèrent animation, événements, audio et particules",
    moteur.includes("cancelAnimationFrame") &&
      moteur.includes('removeEventListener("pointerdown"') &&
      moteur.includes('removeEventListener("keydown"') &&
      moteur.includes("music.stop({ fondu: true })") &&
      moteur.includes("sound.stop()") &&
      moteur.includes("this.particules.clear()")
  );
  check(
    "les scènes utilisent les héros Spellaho, le monde commun et le joueur 16-bit",
    scenes.includes("HEROS_AETHERIA") &&
      scenes.includes("new Monde(W, H)") &&
      scenes.includes("JOUEUR_DOS")
  );
  check(
    "les illustrations Histoire sont résolues depuis leur module, même sous une route imbriquée",
    assets.includes("new URL(source, import.meta.url).href")
  );
}

async function main() {
  verifierClesDeCache();
  verifierVersionPubliee();
  verifierContexteNonSecurise();
  verifierClassesDuBody();
  verifierPlacementAccueilPaysage();
  verifierCascadeResponsive();
  verifierIntegrationHistoire();
  await waitForServer();

  let res = await fetch(`${base}/`);
  const html = await res.text();
  check("GET / -> 200", res.status === 200);
  check("index.html contient Spellaho", html.includes("Spellaho") && !html.includes(">Tonitos<"));
  for (const fichier of [
    "histoire.js",
    "histoire-scenes.mjs",
    "histoire-art.mjs",
    "histoire-assets.mjs",
    "histoire-fonte.mjs",
    "histoire-sprites.mjs",
    "histoire-heros.mjs",
    "histoire-monde.mjs",
    "histoire.css",
    "tools/histoire-preview.html"
  ]) {
    res = await fetch(`${base}/${fichier}`);
    check(`GET /${fichier} -> 200`, res.status === 200);
  }
  res = await fetch(`${base}/cartes.html`);
  const collectionHtml = await res.text();
  check("GET /cartes.html -> 200", res.status === 200);
  res = await fetch(`${base}/cartes.js`);
  const collectionSource = await res.text();
  check("GET /cartes.js -> 200", res.status === 200);
  res = await fetch(`${base}/cartes.css`);
  const collectionStyles = await res.text();
  check("GET /cartes.css -> 200", res.status === 200);
  check(
    "Collection PC avec recherche, catégories, couleurs et tri",
    collectionHtml.includes('id="card-search"') &&
      collectionHtml.includes('data-category="creature"') &&
      collectionHtml.includes('data-family="Incolore"') &&
      collectionHtml.includes('id="card-sort"')
  );
  check(
    "Galerie SVG en grille premium sans anciens panneaux",
    collectionStyles.includes("repeat(auto-fill, minmax(260px, 1fr))") &&
      collectionStyles.includes("translateY(-6px) scale(1.02)") &&
      !collectionHtml.includes("print-card")
  );
  check(
    "Aperçu de carte fiable, isolé et protégé contre les SVG manquants",
    collectionHtml.includes('id="collection-modal"') &&
      collectionHtml.includes('id="modal-card-image"') &&
      collectionHtml.includes('id="modal-download"') &&
      collectionSource.includes('document.createElement("object")') &&
      collectionSource.includes("image.data = resolvedUrl") &&
      collectionSource.includes("loadCardSvg") &&
      collectionSource.includes("resolveSvgUrl") &&
      collectionSource.includes("cacheBustedUrl") &&
      collectionSource.includes("showCardImageFallback") &&
      collectionSource.includes("showModalImageFallback") &&
      collectionSource.includes('setAttribute("inert", "")') &&
      collectionSource.includes('event.key === "Escape"') &&
      collectionSource.includes("trapModalFocus")
  );
  check(
    "Filtres dynamiques et état sans résultat implémentés",
    collectionSource.includes("filteredCards") &&
      collectionSource.includes("resetFilters") &&
      collectionHtml.includes('id="collection-empty"')
  );
  const cardGeneratorSource = fs.readFileSync(path.join(__dirname, "generate-cards.js"), "utf8");
  const gabaritSource = fs.readFileSync(path.join(__dirname, "..", "carte-gabarit.mjs"), "utf8");
  check(
    "Les cartes de collection gardent un titre neutre",
    !cardGeneratorSource.includes('id="titleGlow"') &&
      !cardGeneratorSource.includes('stroke="#e7b94f" stroke-width="3"') &&
      collectionSource.includes("SVG_ASSET_VERSION")
  );
  check(
    "index.html référence les cinq zones des tapis",
    ["mat-side", "mat-zone--library", "mat-zone--graveyard", "mat-zone--field", "mat-zone--exile", "mat-zone--commander"]
      .every((className) => html.includes(className))
  );
  check("Les piles visibles sont présentes sur le tapis", html.includes("library-card-back") && html.includes("pile-card-mini"));
  check(
    "Les nouveaux recto et verso de carte existent",
    ["Images/Tapis de Jeu/Devant de carte.jpg", "Images/Tapis de Jeu/Carte Dos.png"]
      .every((file) => fs.existsSync(path.join(__dirname, "..", file)))
  );
  check(
    "Logo et fumée Spellaho présents",
    ["Images/Logo Jeu/Spellaho.png", "Images/Effets/Fumee magique.png"]
      .every((file) => fs.existsSync(path.join(__dirname, "..", file)))
  );
  check(
    "Les 8 grades illustrés existent",
    ["Débutant", "Bronze", "Silver", "Or", "Platine", "Diamant", "Emeraude", "Master"]
      .every((grade) => fs.existsSync(path.join(__dirname, "..", `Images/Grade/Niveau ${grade}.png`)))
  );
  check(
    "Le menu contient les profils et l'écran d'XP",
    html.includes('id="account-select"') && html.includes('id="game-over-xp"') && html.includes('id="turn-handoff"')
  );
  check(
    "Le menu pause propose reprise, qualité visuelle et volumes",
    html.includes('id="resume-game"') &&
      html.includes('id="effect-quality"') &&
      html.includes('id="reduced-effects"') &&
      html.includes('id="sfx-volume"') &&
      html.includes('id="music-volume"')
  );
  check(
    "Le téléphone portrait affiche l'écran de rotation",
    html.includes('id="orientation-gate"') &&
      html.includes('id="orientation-lock"') &&
      html.includes('id="orientation-status"')
  );
  res = await fetch(`${base}/game.js`);
  const gameSource = await res.text();
  check("GET /game.js -> 200", res.status === 200);
  res = await fetch(`${base}/engine-core.mjs`);
  const engineSource = await res.text();
  check("GET /engine-core.mjs -> 200", res.status === 200);
  res = await fetch(`${base}/effects.mjs`);
  const effectsSource = await res.text();
  check("GET /effects.mjs -> 200", res.status === 200);
  check(
    "Régie d'effets bornée avec qualité et identités élémentaires",
    effectsSource.includes("EFFECT_QUALITY") &&
      effectsSource.includes("maxParticles") &&
      effectsSource.includes("normalizeElementFamily") &&
      effectsSource.includes("effectProfileForCard")
  );
  res = await fetch(`${base}/decks.mjs`);
  const decksSource = await res.text();
  check("GET /decks.mjs -> 200", res.status === 200);
  res = await fetch(`${base}/styles.css`);
  const cardTitleStyles = await res.text();
  check(
    "Liseré doré de 3 px réservé aux cartes jouables",
    cardTitleStyles.includes(".hand-row .game-card.is-playable .card-title-lockup .card-name") &&
      cardTitleStyles.includes("-webkit-text-stroke: 3px #e7b94f") &&
      cardTitleStyles.includes("paint-order: stroke fill") &&
      !cardTitleStyles.includes(".card-title-lockup::after")
  );
  res = await fetch(`${base}/polish.css`);
  const daemonPolishStyles = await res.text();
  check(
    "La mort de Daemon combine explosion bleue et fumée ascendante",
    effectsSource.includes('name === "daemon-death"') &&
      effectsSource.includes("fx-daemon-smoke-cloud") &&
      daemonPolishStyles.includes("spellaho-daemon-blue-explosion") &&
      daemonPolishStyles.includes("spellaho-daemon-smoke-rise") &&
      cardTitleStyles.includes("daemon-card-blue-death")
  );
  check(
    "Le lancement reste verrouillé jusqu'à la fin du chargement",
    html.includes('id="start-game"') &&
      html.includes('disabled aria-busy="true"') &&
      gameSource.includes('els.startGame.disabled = false') &&
      gameSource.includes('handleInitializationError')
  );
  check("Identité réseau Spellaho propre à chaque onglet", gameSource.includes('PLAYER_ID_KEY = "spellaho-player-id"'));
  check("Secours WebRTC pour GitHub Pages", gameSource.includes("joinPeerRoom") && gameSource.includes("peerjs@1.5.5"));
  check("Aperçu du cimetière et de l'exil mis à jour", gameSource.includes("renderPilePreviews"));
  check(
    "Main en éventail calculée selon le nombre de cartes et la largeur disponible",
    gameSource.includes("--hand-rotation") &&
      gameSource.includes("--hand-overlap") &&
      gameSource.includes("--hand-card-width") &&
      gameSource.includes("maximumSpan")
  );
  check(
    "Glisser tactile capturé jusqu'au terrain du joueur actif",
    gameSource.includes("setPointerCapture") &&
      gameSource.includes("pointerId") &&
      gameSource.includes("playDropField") &&
      gameSource.includes("onDragPointerCancel")
  );
  check("Terrains permanents avec leur illustration", gameSource.includes("--land-art") && gameSource.includes("land-permanent-art"));
  // Types illustres : chaque famille de carte doit avoir son element, et
  // chaque element son icone reellement presente sur le disque.
  const elements = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "elements.json"), "utf8"));
  check(
    "Chaque famille de carte possede un element illustre",
    (() => {
      const familles = new Set(["cards.json", "spells.json", "lands.json"]
        .flatMap((f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8")))
        .map((c) => c.family));
      const sansElement = [...familles].filter((f) => !elements[f]);
      const iconesManquantes = Object.values(elements)
        .filter((e) => e.icone && !fs.existsSync(path.join(__dirname, "..", e.icone)));
      return sansElement.length === 0 && iconesManquantes.length === 0;
    })()
  );
  check(
    "Le medaillon d'element remplace le nom de couleur ecrit",
    gameSource.includes("function elementRibbon(") &&
      gameSource.includes("family-ribbon--element") &&
      gameSource.includes("state.elements")
  );
  // Charge en dernier a dessein : place avant polish.css, le theme donnait
  // un titre creme sur un bandeau creme, soit 1,13:1 de contraste.
  check(
    "Le modele de carte est charge apres styles.css et polish.css",
    (() => {
      const ordre = ["styles.css", "polish.css", "carte-modele.css"].map((f) => html.indexOf(f));
      return ordre.every((i) => i > 0) && ordre[0] < ordre[1] && ordre[1] < ordre[2];
    })()
  );
  // Le rendu des cartes a sa propre batterie : identifiants uniques,
  // statistiques dynamiques, cache. Un seul point d entree pour tout lancer.
  check(
    "Les tests de rendu des cartes passent",
    (() => {
      try {
        require("child_process").execFileSync(process.execPath, ["--test", path.join(__dirname, "test-rendu-cartes.mjs")], { stdio: "pipe" });
        return true;
      } catch (error) {
        const sortie = String(error.stdout || "");
        for (const ligne of sortie.split(String.fromCharCode(10))) {
          if (ligne.includes("not ok")) console.log("       " + ligne.trim());
        }
        return false;
      }
    })()
  );
  // La grille des cartes est verifiee par son propre outil : symetrie,
  // absence de chevauchement, et surtout aucun texte tronque - un defaut
  // invisible en revue mais fatal sur une carte destinee a l impression.
  check(
    "La grille des cartes reste conforme",
    (() => {
      try {
        require("child_process").execFileSync(process.execPath, [path.join(__dirname, "verifier-grille.js")], { stdio: "pipe" });
        return true;
      } catch (error) {
        const sortie = String(error.stdout || "");
        for (const ligne of sortie.split(String.fromCharCode(10))) {
          if (ligne.startsWith("ECHEC")) console.log("       " + ligne);
        }
        return false;
      }
    })()
  );
  check(
    "Les illustrations remplissent leur cadre par defaut",
    gabaritSource.includes('preserveAspectRatio: ajustement === "contain" ? "xMidYMid meet" : "xMidYMid slice"') &&
      gabaritSource.includes('preserveAspectRatio="${art.preserveAspectRatio}"') &&
      gameSource.includes("article.dataset.artFit")
  );
  check(
    "Vigilance reste limitée à une attaque par tour",
    gameSource.includes("canUnitAttack(unit, state.turn)") && engineSource.includes("!unit.hasAttacked")
  );
  // Le mono-couleur strict rendait injouable tout ce qui coûte plus de 3 :
  // la moitié des tours se passait sans poser une seule carte.
  check(
    "Seule une part plafonnée du coût exige la couleur de la carte",
    engineSource.includes("export const MAX_COLORED_PIPS = 2;") &&
      engineSource.includes("Math.min(MAX_COLORED_PIPS, total)") &&
      gameSource.includes("manaRequirements")
  );
  check("Les invocations divines verrouillées sont refusées par le moteur", gameSource.includes("!isDivineUnlocked(side, card)"));
  check(
    "La Fusion sacrifie réellement Noxis et Bhaal",
    gameSource.includes("sacrificeInvocationMaterials") &&
      gameSource.includes('unit.id === "noxis-bhaal-fusion"') &&
      gameSource.includes("canFitCreatureOnBoard")
  );
  check(
    "Les évolutions suivent les tours réellement survécus",
    gameSource.includes("advanceSurvivalCounters") &&
      gameSource.includes("survivedTurns") &&
      gameSource.includes("survivalGoalForUnit")
  );
  check(
    "Les effets d'Héritage et d'Apocalypse sont implémentés",
    gameSource.includes('unit.id === "heritage-heros"') &&
      gameSource.includes('unit.id === "apocalypse-umi"')
  );
  check(
    "Effets cinématiques branchés aux événements de cartes",
    gameSource.includes("animateDrawCard") &&
      gameSource.includes("animateCardDeparture") &&
      gameSource.includes("animateGraveyardArrival") &&
      gameSource.includes("animateSummonArrival")
  );
  check(
    "Les effets sont reconstruits chez le joueur en ligne distant",
    gameSource.includes("animateOnlineStateTransitions") &&
      gameSource.includes("snapshot.publishedBy !== state.network.playerId")
  );
  check("Le passage de tour local masque la main", gameSource.includes("showTurnHandoff") && gameSource.includes("Main masquée"));
  check("Les résultats accordent l'XP une seule fois", gameSource.includes("progressAwarded") && gameSource.includes("awardMatchProgress"));
  check("Les parties ont un identifiant de récompense", gameSource.includes("matchId"));
  const reanimateSource = gameSource.slice(
    gameSource.indexOf("function reanimateBestCreatures"),
    gameSource.indexOf("function triggerOnPlay")
  );
  check("Les capacités d'arrivée se déclenchent après réanimation", reanimateSource.includes("triggerOnPlay(unit, side)"));

  res = await fetch(`${base}/styles.css`);
  const styles = await res.text();
  check(
    "Illustrations sans bandes noires et stables au survol",
    styles.includes("object-fit: cover") &&
      styles.includes(".game-card:hover .card-art img") &&
      styles.includes(".card-art-video::-webkit-media-controls")
  );
  check("Plateau responsive sur une colonne", styles.includes("@media (max-width: 1100px)") && styles.includes("grid-template-columns: minmax(0, 1fr)"));
  check("Fumée magique animée autour de l'arène", styles.includes("spellaho-smoke-drift-a") && styles.includes("Fumee%20magique.png"));
  check(
    "Animations de pioche, décomposition, mort et cimetière présentes",
    styles.includes("card-draw-flight") &&
      styles.includes("invocation-card-decompose") &&
      styles.includes("card-death-to-grave") &&
      styles.includes("graveyard-vortex-open") &&
      styles.includes("graveyard-ambient")
  );
  check(
    "Téléphone paysage sans scroll avec une arène continue",
      styles.includes("(orientation: landscape)") &&
      styles.includes('body[data-mobile-view="board"] .enemy-mat') &&
      styles.includes('body[data-mobile-view="board"] .player-mat') &&
      styles.includes("var(--playmat-player) center / 100% 100% no-repeat") &&
      styles.includes("var(--playmat-enemy) center / 100% 100% no-repeat") &&
      styles.includes("mask-image: linear-gradient")
  );
  check(
    "Deux camps superposés dans le même plateau mobile",
    styles.includes("grid-template-rows: repeat(2, minmax(0, 1fr))") &&
      styles.includes("--phone-hand-height") &&
      styles.includes("--phone-board-card-width")
  );
  check(
    "Finition mobile premium pour decks, compteurs et navigation",
    styles.includes("premium-deck-float") &&
      styles.includes("premium-smoke-breathe") &&
      styles.includes("Plaques de compteurs") &&
      styles.includes("Navigation inférieure premium")
  );
  res = await fetch(`${base}/polish.css`);
  const polishStyles = await res.text();
  const mobilePlaymatPath = path.join(__dirname, "..", "Images/Tapis de Jeu/Tapis Mobile Pro.svg");
  const mobilePlaymatSource = fs.existsSync(mobilePlaymatPath)
    ? fs.readFileSync(mobilePlaymatPath, "utf8")
    : "";
  const phoneLandscapeMedia =
    "@media (max-width: 960px) and (max-height: 540px) and (orientation: landscape)";
  const phoneLandscapeMediaCount = styles.split(phoneLandscapeMedia).length - 1;
  check(
    "Les éléments hidden restent réellement masqués malgré les styles de composant",
    polishStyles.includes("[hidden]") && polishStyles.includes("display: none !important;")
  );
  check(
    "Seuil téléphone paysage cohérent entre JavaScript et CSS",
    gameSource.includes("const PHONE_LANDSCAPE_MAX_WIDTH = 960;") &&
      gameSource.includes("const PHONE_LANDSCAPE_MAX_HEIGHT = 540;") &&
      phoneLandscapeMediaCount === 3 &&
      polishStyles.includes(phoneLandscapeMedia)
  );
  check(
    "Hiérarchie visuelle et tour actif renforcés",
    polishStyles.includes("polish-active-hero") &&
      polishStyles.includes("polish-end-turn-glow") &&
      polishStyles.includes(".zone-sign") &&
      gameSource.includes('classList.toggle("is-active-turn"') &&
      gameSource.includes('classList.add("is-turn-change")')
  );
  check(
    "Finition premium limitée au téléphone paysage",
    html.includes("polish.css") &&
      polishStyles.includes(phoneLandscapeMedia) &&
      polishStyles.includes('body.game-running[data-mobile-view="board"] .board-stage') &&
      polishStyles.includes(".zone-sign {") &&
      polishStyles.includes("display: none;") &&
      polishStyles.includes('body.game-running[data-mobile-view="board"] .zone-sign')
  );
  check(
    "Tapis smartphone vectoriel et navigation masquée en partie",
    mobilePlaymatSource.includes('viewBox="0 0 1600 740"') &&
      mobilePlaymatSource.includes('preserveAspectRatio="none"') &&
      mobilePlaymatSource.includes('id="tablettes"') &&
      mobilePlaymatSource.includes('id="terrains"') &&
      mobilePlaymatSource.includes('id="piles"') &&
      mobilePlaymatSource.includes('id="main"') &&
      mobilePlaymatSource.includes('id="ligne-centrale"') &&
      mobilePlaymatSource.includes('id="sceau"') &&
      !mobilePlaymatSource.includes('id="end-turn-well"') &&
      gameSource.includes('mobile: "Images/Tapis de Jeu/Tapis Mobile Pro.svg?v=20260817-rond-1"') &&
      gameSource.includes('"--playmat-mobile"') &&
      polishStyles.includes("var(--playmat-mobile)") &&
      polishStyles.includes('body.game-running[data-mobile-view="board"] .mobile-nav') &&
      polishStyles.includes("display: none;")
  );
  check(
    "Tapis dessiné en miroir exact des deux camps",
    // Les emplacements peints doivent tomber en face des éléments du DOM.
    // Aucun cercle peint autour des portraits : le tapis étant étiré,
    // il les transformait en ellipses (jusqu'à 18 % d'aplatissement en
    // 16:9) autour d'un médaillon resté rond. Le cadre est en CSS.
    !mobilePlaymatSource.includes('id="portails"') &&
      polishStyles.includes("border-radius: 50%;") &&
      // Piles : même colonne à droite pour les deux camps.
      (mobilePlaymatSource.match(/x="1405"/g) || []).length >= 4 &&
      // Le cimetière adverse ne doit pas revenir dans le coin haut gauche.
      !mobilePlaymatSource.includes('x="48" y="41"') &&
      // Aucun socle peint sous le bouton : il déborderait sous lui.
      !mobilePlaymatSource.includes('id="socle-fin-tour"') &&
      // Le tapis se replie avec le contenu, sinon l'encoche les désaligne.
      polishStyles.includes("background-origin: content-box;")
  );
  check(
    "Cartes mobiles déplaçables au doigt",
    styles.includes("touch-action: none") &&
      styles.includes(".game-card.is-drag-source") &&
      styles.includes(".mat-zone--field.is-drop-ready")
  );
  check(
    "Redimensionnement différé pendant un glisser",
    gameSource.includes("if (dragState.pending) {") &&
      gameSource.includes("handRenderPending = true;") &&
      gameSource.includes("flushPendingHandRender();")
  );
  check(
    "Titres mobiles extrêmes visibles sur trois lignes",
    polishStyles.includes(".very-long-card-title .card-name") &&
      polishStyles.includes("-webkit-line-clamp: 3;") &&
      // 30 % : 3 lignes de 7px tiennent aussi sous 410px de hauteur de viewport.
      polishStyles.includes("height: 30%;")
  );
  check(
    "Main iPhone séparée du terrain et alignée sur le tapis",
    gameSource.includes("Math.max(68, Math.min(80, window.innerHeight * 0.183))") &&
      gameSource.includes("Math.max(220, measuredHandWidth)") &&
      gameSource.includes("handWidth * 0.92") &&
      polishStyles.includes("left: var(--lane-field-left);") &&
      polishStyles.includes("width: var(--lane-field-width);") &&
      polishStyles.includes("width: min(68%, 480px);") &&
      polishStyles.includes("--phone-board-card-height") &&
      polishStyles.includes("--phone-hand-row-height") &&
      polishStyles.includes("height: calc(var(--hand-card-width, 64px) * 1.3952);") &&
      polishStyles.includes("transform: translateY(-4px) rotate(0deg) scale(1.025);")
  );
  check(
    "Bande centrale structurée sur la même grille que les terrains",
    /grid-template-columns:\s*var\(--centerband-button-width\)/.test(polishStyles) &&
      polishStyles.includes("grid-column: 1;") &&
      polishStyles.includes("grid-column: 2;") &&
      polishStyles.includes("grid-column: 3;") &&
      polishStyles.includes("width: var(--lane-field-width);")
  );
  check(
    "Fiche mobile bornée et texte de carte ajusté sans troncature",
    polishStyles.includes("width: 100dvw;") &&
      polishStyles.includes("height: 100dvh;") &&
      polishStyles.includes("overflow-y: auto;") &&
      polishStyles.includes("--detail-ability-font-size") &&
      polishStyles.includes("-webkit-line-clamp: unset;") &&
      gameSource.includes("function fitCardDetailText()") &&
      gameSource.includes("textBox.scrollHeight > textBox.clientHeight") &&
      gameSource.includes('content.dataset.textFits = String(')
  );
  check(
    "Zone sûre iPhone comptée une seule fois",
    polishStyles.includes("padding-bottom: env(safe-area-inset-bottom);") &&
      !polishStyles.includes("bottom: max(4px, env(safe-area-inset-bottom));")
  );
  check(
    "Serviteurs mobiles lisibles sans badges surdimensionnés",
    polishStyles.includes("--phone-board-card-width: clamp(50px, 7.2dvw, 68px);") &&
      polishStyles.includes("--phone-board-card-height: clamp(60px, 8.2dvw, 82px);") &&
      polishStyles.includes("bottom: 21px;") &&
      polishStyles.includes("width: clamp(16px, 4.2dvh, 19px);")
  );
  check(
    "Piles, cimetières et héros alignés sur le tapis mobile",
    polishStyles.includes(".enemy-mat .mat-zone--graveyard") &&
      polishStyles.includes(".enemy-mat .mat-zone--library") &&
      polishStyles.includes(".player-mat .mat-zone--graveyard") &&
      polishStyles.includes(".player-mat .mat-zone--library") &&
      // Grille symétrique : une seule définition de colonne sert les deux
      // camps, et aucune coordonnée propre à un camp ne doit réapparaître.
      polishStyles.includes("--lane-hero-left:") &&
      polishStyles.includes("left: var(--lane-hero-left);") &&
      !polishStyles.includes("left: 43.5%;") &&
      polishStyles.includes("content: \"CIMETIERE\";") &&
      polishStyles.includes("grid-template-columns: 8px 1fr;")
  );
  check(
    "Main adverse en dos de cartes, jamais sa face",
    html.includes('id="enemy-hand"') &&
      gameSource.includes("function renderEnemyHand") &&
      // Le rendu ne lit que la longueur de la main, jamais son contenu.
      gameSource.includes("foe?.hand?.length") &&
      !/enemyHand[\s\S]{0,400}card\.image/.test(gameSource) &&
      polishStyles.includes(".enemy-hand-card") &&
      polishStyles.includes(".enemy-hand-overflow")
  );
  check(
    "La carte adverse quitte la main avant de voler",
    // Sans ce retrait, la carte reste visible dans l'éventail pendant tout
    // son déplacement et se retrouve affichée à deux endroits.
    gameSource.includes("source?.remove();") &&
      gameSource.includes("function animateEnemyPlay") &&
      // Elle rejoint la zone qui correspond à son type.
      gameSource.includes("animateEnemyPlay(els.enemyLands, land)") &&
      gameSource.includes("animateEnemyPlay(els.enemyBoard, card)")
  );
  check(
    "Révélation à l'arrivée et non au départ",
    polishStyles.includes("foe-side--back") &&
      polishStyles.includes("foe-side--front") &&
      polishStyles.includes("backface-visibility: hidden;") &&
      // Le retournement est placé tard dans la trajectoire.
      /80%[\s\S]{0,120}rotateY\(90deg\)/.test(polishStyles)
  );
  check(
    "Aucune carte volante ne survit à une nouvelle partie",
    gameSource.includes("const enemyFlights = new Set()") &&
      gameSource.includes("function clearEnemyFlights") &&
      // Fenetre elargie : newGame purge aussi le cache SVG et les empreintes
      // de zone, ce qui repousse l appel plus bas dans la fonction.
      /function newGame[\s\S]{0,600}clearEnemyFlights\(\)/.test(gameSource)
  );
  check(
    "Le contrôle ne revient pas pendant une animation adverse",
    gameSource.includes("const foePlaying = enemyFlights.size > 0;") &&
      gameSource.includes("isCurrentSideHuman() && !foePlaying") &&
      gameSource.includes("if (enemyFlights.size === 0 && state.started) updateButtons();")
  );
  check(
    "Compteur de pile synchronisé sur la pioche",
    gameSource.includes('compteur.classList.add("is-counting")') &&
      polishStyles.includes("pile-count-tick")
  );
  check(
    "Zone de terrains : cartes au format carte et recouvrement borné",
    polishStyles.includes("aspect-ratio: 5 / 7;") &&
      polishStyles.includes("--land-overlap") &&
      // Les paliers évitent le débordement jusqu'à cinq terrains.
      polishStyles.includes(":has(.land-permanent:nth-child(5))") &&
      !polishStyles.includes("max-width: 18px;")
  );
  check(
    "Symétrie stricte des deux camps par ancrage miroir",
    // Le camp adverse s'ancre par bottom, le joueur par top, avec les
    // mêmes variables : la symétrie ne peut plus diverger.
    ["--row-field-gap", "--row-land-gap", "--row-hero-gap", "--row-grave-gap", "--row-library-gap"]
      .every((v) => polishStyles.includes(`${v}:`)) &&
      polishStyles.includes("bottom: var(--row-field-gap);") &&
      polishStyles.includes("top: var(--row-field-gap);") &&
      polishStyles.includes("bottom: var(--row-hero-gap);") &&
      polishStyles.includes("top: var(--row-hero-gap);") &&
      polishStyles.includes("width: var(--lane-field-width);")
  );
  check(
    "Zones de sécurité iOS symétriques sur le plateau",
    // En paysage l'encoche n'est que d'un côté : on applique la même marge
    // des deux côtés, sinon le plateau se décale et la symétrie casse.
    polishStyles.includes("--safe-x: max(env(safe-area-inset-left), env(safe-area-inset-right));") &&
      polishStyles.includes("padding-inline: var(--safe-x);") &&
      // La main est hors de .board-stage : elle doit refaire le même calcul.
      polishStyles.includes("left: calc(var(--safe-x) + (100% - 2 * var(--safe-x)) * 0.18);") &&
      polishStyles.includes("right: calc(var(--safe-x) + (100% - 2 * var(--safe-x)) * 0.18);")
  );
  check(
    "Bouton de tour compact avec états complets",
    gameSource.includes('classList.toggle("is-opponent-turn", waitingForOpponent)') &&
      polishStyles.includes("width: var(--centerband-button-width);") &&
      polishStyles.includes(".primary-button:hover:not(:disabled)") &&
      polishStyles.includes(".primary-button:active:not(:disabled)") &&
      polishStyles.includes(".primary-button.is-opponent-turn")
  );
  check(
    "Contour thématique de 3px autour des cartes",
    styles.includes("outline: 3px solid var(--family-accent") &&
      styles.includes("outline-offset: -3px;")
  );
  check(
    "Verrouillage paysage sans plein écran forcé",
    gameSource.includes("requestLandscapeMode") &&
      gameSource.includes("updatePhoneOrientation") &&
      gameSource.includes("phone-portrait-blocked") &&
      gameSource.includes("orientationLockFailed") &&
      !gameSource.includes("requestFullscreen")
  );

  res = await fetch(`${base}/progression.js`);
  const progressionSource = await res.text();
  check("GET /progression.js -> 200", res.status === 200);
  check("Progression avec XP, niveaux et grades", progressionSource.includes("XP_REWARDS") && progressionSource.includes("getLevelProgress"));
  check("Une partie ne peut attribuer l'XP qu'une fois", progressionSource.includes("rewardedMatches"));

  // --- Musiques ---
  res = await fetch(`${base}/audio.js`);
  const audioSource2 = await res.text();
  const pistesDeclarees = [...audioSource2.matchAll(/\{ id: "([a-z0-9-]+)", nom: "[^"]+", scenes:/g)].map((m) => m[1]);
  check(
    "Toutes les pistes déclarées existent sur le disque",
    pistesDeclarees.length >= 20 &&
      pistesDeclarees.every((id) => fs.existsSync(path.join(__dirname, "..", "Sons/Musiques", `${id}.mp3`)))
  );
  check(
    "Chaque scène possède au moins une piste",
    /scenes: \["menu"/.test(audioSource2) && /scenes: \["game"\]/.test(audioSource2)
  );
  check(
    "Musique lue en streaming et branchée sur menu et partie",
    // Un <audio> streame ; decodeAudioData chargerait tout le morceau en
    // mémoire décompressée, soit dix fois sa taille sur disque.
    audioSource2.includes("class MusicPlayer") &&
      audioSource2.includes("new Audio()") &&
      !/decodeAudioData[\s\S]{0,200}MUSIC_TRACKS/.test(audioSource2) &&
      gameSource.includes('music.play("menu")') &&
      gameSource.includes('music.play("game")')
  );
  const pisteTest = pistesDeclarees[0];
  res = await fetch(`${base}/Sons/Musiques/${pisteTest}.mp3`, { method: "HEAD" });
  check(
    "Le serveur sert les MP3 avec le bon type",
    res.status === 200 && res.headers.get("content-type") === "audio/mpeg"
  );

  // --- Flèche d'attaque : purge centralisée ---
  check(
    "Réinitialisation centrale du ciblage d'attaque",
    gameSource.includes("function resetAttackState(") &&
      gameSource.includes("function clearAttackPreview(") &&
      gameSource.includes('window.addEventListener("blur"') &&
      gameSource.includes('document.addEventListener("visibilitychange"')
  );
  // Les gardes de attackUnit/attackHero doivent purger le ciblage au lieu de
  // sortir sèchement : c'est la cause d'origine de la flèche persistante.
  const attackSource = gameSource.slice(
    gameSource.indexOf("function attackUnit("),
    gameSource.indexOf("// --- Animations de combat")
  );
  check(
    "Aucune sortie d'attaque ne laisse un ciblage actif",
    attackSource.length > 0 &&
      !/!state\.selectedAttackerId\) return;/.test(attackSource) &&
      (attackSource.match(/resetAttackState\(\)/g) || []).length >= 5
  );
  check(
    "La flèche mobile est détruite après l'attaque",
    gameSource.includes("function setDragArrowVisible(visible)") &&
      gameSource.includes("function discardDragLayer()") &&
      gameSource.includes('window.addEventListener("pointerup", hideAttackArrowVisual') &&
      !gameSource.includes('window.addEventListener("touchend", hideAttackArrowVisual') &&
      gameSource.includes('classList.remove("is-drag-source", "is-drag-attacking")') &&
      gameSource.includes('removeAttribute("d")') &&
      (attackSource.match(/clearAttackPreview\(\);\s*playLunge/g) || []).length === 2 &&
      cardTitleStyles.includes(".drag-arrow.is-visible:not([hidden])")
  );
  check(
    "Le tap/clic ouvre la fiche d'une créature prête",
    gameSource.includes('window.matchMedia("(hover: hover) and (pointer: fine)").matches') &&
      gameSource.includes('openCardDetail(unit, { zone: "board", side: sideName });') &&
      gameSource.includes("const DRAG_THRESHOLD_PX = 8;") &&
      gameSource.includes("function blockNativeCardGesture(event)")
  );
  check(
    "Les cartes de jeu neutralisent sélection, menu contextuel et drag natif",
    polishStyles.includes("-webkit-touch-callout: none;") &&
      polishStyles.includes("-webkit-user-drag: none;") &&
      polishStyles.includes("user-select: none;") &&
      polishStyles.includes("touch-action: none;") &&
      gameSource.includes('root?.addEventListener("dragstart", blockNativeCardGesture)') &&
      gameSource.includes('root?.addEventListener("contextmenu", blockNativeCardGesture)') &&
      gameSource.includes('root?.addEventListener("selectstart", blockNativeCardGesture)')
  );
  check(
    "Pipeline de dégâts central et Canon synchronisé partiellement résoluble",
    engineSource.includes("export function applyDamage(") &&
      engineSource.includes('status: "immune"') &&
      engineSource.includes("export function findStrongestCreature(") &&
      engineSource.includes("export function hasControlledSubtype(") &&
      gameSource.includes('damageCreature(target, 3, card.id)') &&
      gameSource.includes('changeLife(opponent, -(1), "ancientRobotShot")')
  );
  check(
    "Les actions de carte sont refusées par le moteur hors tour",
    (gameSource.match(/if \(isAnimating \|\| !canActInMain\(side\)\) return false;/g) || []).length >= 3
  );
  check(
    "Une pioche fatale arrête immédiatement le tour de l'IA",
    gameSource.includes("!beginTurn(state.enemy) || state.phase === PHASES.OVER")
  );
  check(
    "Les minuteurs de jeu sont liés à la partie active",
    gameSource.includes("pendingGameTimers") && gameSource.includes("state.matchId !== matchId")
  );
  check(
    "Le menu de nouvelle partie suspend le moteur",
    gameSource.includes("gameplayPaused = true") && gameSource.includes("clearGameTimers();")
  );
  check(
    "La fin de tour est publiée au second joueur",
    /function endCurrentTurn\(\) \{[\s\S]{0,240}markOnlineDirty\(\)/.test(gameSource)
  );
  check(
    "Un soin ne ressuscite pas un héros mort de fatigue",
    (gameSource.match(/draw\(side, [12]\);\s+if \(state.phase === PHASES.OVER\) return;/g) || []).length >= 3
  );
  check(
    "Le glisser du joueur 2 cible le camp qui défend réellement",
    gameSource.includes('defender.side === "player" ? els.playerBoard : els.enemyBoard') &&
      gameSource.includes("commanderNode(defender.side)")
  );

  // --- Moteur sonore ---
  res = await fetch(`${base}/audio.js`);
  const audioSource = await res.text();
  check("GET /audio.js -> 200", res.status === 200);
  check(
    "Moteur sonore avec bus séparés, limite de voix et variations",
    audioSource.includes("class SoundManager") &&
      audioSource.includes("MAX_VOICES") &&
      audioSource.includes("MAX_VOICES_PER_SOUND") &&
      audioSource.includes("music") &&
      audioSource.includes("sfx") &&
      audioSource.includes("preload(") &&
      /import \{ sound(, music)? \} from "\.\/audio\.js/.test(gameSource)
  );
  check(
    "Sons branchés sur les actions clés",
    ["card.draw", "card.place", "creature.summon", "spell.cast", "attack.impact", "turn.end", "game.victory"]
      .every((id) => gameSource.includes(`"${id}"`) || audioSource.includes(`"${id}"`))
  );

  // --- Système de drop ---
  const drop = await import("../drop.js");
  const readData = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", file), "utf8"));
  const cardsForDrop = readData("cards.json");
  const landsForDrop = readData("lands.json");
  const weightTotal = Object.values(drop.DROP_CONFIG.weights).reduce((sum, w) => sum + w, 0);
  check("Somme des probabilités de drop = exactement 100 %", weightTotal === drop.RARITY_SCALE);
  check("Configuration de drop unique et valide", drop.assertWeightsValid() === true);
  // Les poids seuls ne garantissent rien : un seau trop petit pour son poids
  // rend ses cartes plus faciles a obtenir que celles du rang inferieur.
  // C'est arrive avec 3 legendaires face a 19 epiques.
  check(
    "Une carte est d'autant plus rare que son rang est eleve",
    (() => {
      const pool = [...cardsForDrop, ...landsForDrop, ...readData("spells.json")];
      try {
        return drop.assertRarityHierarchy(pool) === true;
      } catch (error) {
        console.log(`       ${error.message}`);
        return false;
      }
    })()
  );
  check(
    "Tirage reproductible et rareté avant carte",
    (() => {
      const pool = [...cardsForDrop, ...landsForDrop];
      const a = drop.createDropSystem(pool, { seed: 42, resolve: drop.inferRarity });
      const b = drop.createDropSystem(pool, { seed: 42, resolve: drop.inferRarity });
      const first = a.draw();
      const second = b.draw();
      return Boolean(first) && first.card.id === second.card.id && first.rarity === second.rarity;
    })()
  );
  check(
    "Aucune rareté vide ne rend une carte inatteignable",
    (() => {
      const table = drop.buildLootTable(cardsForDrop, drop.inferRarity);
      const rng = drop.createRng(7);
      for (let i = 0; i < 500; i += 1) {
        if (!drop.drawCard(table, rng, null, drop.DROP_CONFIG)) return false;
      }
      return true;
    })()
  );

  res = await fetch(`${base}/data/cards.json`);
  const cards = await res.json();
  check("cards.json = 99 créatures", Array.isArray(cards) && cards.length === 99);
  const connor = cards.find((c) => c.id === "roi-sorcier-connor");
  check(
    "Roi Sorcier Connor = Blanc 1/2 à croissance",
    connor?.family === "Blanc" &&
      connor.attack === 1 &&
      connor.life === 2 &&
      connor.video === "Images/Vidéos/roi-sorcier-connor.mp4" &&
      gameSource.includes('creature.id === "roi-sorcier-connor"') &&
      gameSource.includes("buffUnits([creature], 1, 1)")
  );
  check(
    "Les vidéos de carte se lancent sans commandes visibles",
    ["roi-sorcier-connor", "fee", "kraken", "rena", "noxis-bhaal-fusion", "aventurier-mythique-daemon"].every(
      (id) => cards.find((card) => card.id === id)?.video
    ) &&
      gameSource.includes("playCardDetailVideo") &&
      gameSource.includes('video.className = "card-art-video"') &&
      gameSource.includes("video.controls = false") &&
      gameSource.includes("video.muted = false") &&
      gameSource.includes("video.volume = 1") &&
      gameSource.includes("video.disablePictureInPicture = true")
  );
  res = await fetch(`${base}/${connor.video}`, { method: "HEAD" });
  check("Le serveur local sert les MP4 avec le bon type", res.status === 200 && res.headers.get("content-type") === "video/mp4");
  check("Golem de pierre = Vert", cards.find((c) => c.id === "golem-pierre")?.family === "Vert");
  check("Amrin = Rouge", cards.find((c) => c.id === "amrin")?.family === "Rouge");
  check("Roi des mers = Bleu", cards.find((c) => c.id === "roi-des-mers")?.family === "Bleu");
  check("Magicien exilé = Noir", cards.find((c) => c.id === "magiciens-exiles")?.family === "Noir");
  check("Fée = Vert", cards.find((c) => c.id === "fee")?.family === "Vert");
  check("Ours-hibou = Vert", cards.find((c) => c.id === "ours-hibou")?.family === "Vert");
  check("Valerius = Noir", cards.find((c) => c.id === "valerius")?.family === "Noir");
  check(
    "Thaelion et Aethran = légendaires de coût 3 avec synergie prise en charge",
    cards.find((card) => card.id === "comte-thaelion")?.family === "Rouge" &&
      cards.find((card) => card.id === "comte-thaelion")?.cost === 3 &&
      cards.find((card) => card.id === "diplomate-aethran")?.family === "Noir" &&
      cards.find((card) => card.id === "diplomate-aethran")?.cost === 3 &&
      gameSource.includes('unit.id === "comte-thaelion"') &&
      gameSource.includes('unit.id === "diplomate-aethran"')
  );
  const daemon = cards.find((card) => card.id === "aventurier-mythique-daemon");
  check(
    "Daemon évolue deux fois et revient après 2 tours avec une onde à 1 dégât",
    daemon?.family === "Blanc" &&
      daemon.cost === 3 &&
      daemon.attack === 3 &&
      daemon.life === 4 &&
      daemon.returnDelayTurns === 2 &&
      daemon.returnDamage === 1 &&
      daemon.daemonForms?.length === 3 &&
      daemon.daemonForms.every((form) => form.name && form.phrase && form.image) &&
      daemon.daemonForms[1].image === "Images/Daemon 2eme Forme.jpeg" &&
      daemon.daemonForms[2].image === "Images/Daemon 3eme forme.jpeg" &&
      daemon.video === "Images/Vidéos/aventurier-mythique-daemon.mp4" &&
      gameSource.includes("advanceDelayedReturns") &&
      gameSource.includes("tickDelayedReturns") &&
      gameSource.includes('"daemon-death"') &&
      gameSource.includes("isDaemonCard")
  );
  check(
    "Les 25 nouvelles créatures respectent leur identité",
    [
      ["aventurier", "Blanc"],
      ["envoye-bhaal", "Noir"],
      ["homme-requin", "Bleu"],
      ["hero-rena", "Vert"],
      ["chevalier-parasite", "Vert"],
      ["gardien-parasite", "Vert"],
      ["orc-contamine", "Vert"],
      ["zombie-parasite", "Vert"],
      ["reine-parasite", "Vert"],
      ["parasite", "Vert"],
      ["terreur-rena", "Vert"],
      ["robot-antique-aigle", "Rouge"],
      ["robot-antique-mage", "Vert"],
      ["robot-antique-maitre-haches", "Vert"],
      ["robot-antique-creation-divine", "Blanc"],
      ["robot-antique-chien", "Blanc"],
      ["robot-antique-gardien", "Blanc"],
      ["robot-antique-fleau-flammes", "Rouge"],
      ["robot-antique-chasseur", "Bleu"],
      ["robot-antique-petit-compagnon", "Blanc"],
      ["robot-antique-argonien", "Bleu"],
      ["robot-antique-khajiit", "Vert"],
      ["mage-supreme-claudia", "Bleu"],
      ["mage-supreme-dominica", "Noir"],
      ["petit-elementaire-forces-unies", "Incolore"]
    ].every(([id, family]) => cards.find((card) => card.id === id)?.family === family)
  );
  check(
    "Les Robots antiques possèdent une synergie de tribu jouable",
    [
      "robot-antique-mage",
      "robot-antique-maitre-haches",
      "robot-antique-creation-divine",
      "robot-antique-chien",
      "robot-antique-petit-compagnon",
      "robot-antique-argonien",
      "robot-antique-khajiit"
    ].every(
      (id) => gameSource.includes(`unit.id === "${id}"`)
    ) &&
      gameSource.includes("ancientRobotAllies") &&
      gameSource.includes("createAncientDrone")
  );
  check(
    "Claudia et Dominica déclenchent leurs pouvoirs de mage suprême",
    cards.find((card) => card.id === "mage-supreme-claudia")?.deckCopies === 1 &&
      cards.find((card) => card.id === "mage-supreme-dominica")?.deckCopies === 1 &&
      gameSource.includes('unit.id === "mage-supreme-claudia"') &&
      gameSource.includes('unit.id === "mage-supreme-dominica"')
  );
  const parasite = cards.find((card) => card.id === "parasite");
  check(
    "Le Parasite incarne la vengeance de Rena",
    parasite?.abilityName === "Vengeance de Rena" &&
      parasite?.keywords?.includes("Parasite") &&
      gameSource.includes("triggerParasiteVengeance") &&
      gameSource.includes("parasiteVengeanceDamage") &&
      engineSource.includes('unit?.id === "parasite"')
  );
  check(
    "La ruche crée et renforce ses larves",
    gameSource.includes("createParasiteLarva") &&
      gameSource.includes('unit.id === "reine-parasite"') &&
      gameSource.includes('unit.id === "zombie-parasite"') &&
      gameSource.includes('unit.id === "hero-rena"')
  );
  const fusion = cards.find((c) => c.id === "noxis-bhaal-fusion");
  check(
    "Fusion complète = carte la plus forte",
    fusion?.family === "Noir" &&
      fusion.attack === 15 &&
      fusion.life === 15 &&
      cards.filter((card) => card.id !== fusion.id).every((card) => card.attack < fusion.attack && card.life < fusion.life)
  );
  check(
    "Fusion complète exige et sacrifie Noxis + Bhaal",
    fusion?.divine?.any?.some((clause) => clause.board?.includes("noxis") && clause.board?.includes("bhaal")) &&
      fusion?.sacrificeOnCast?.join(",") === "noxis,bhaal" &&
      fusion.deckCopies === 1
  );
  const heritage = cards.find((c) => c.id === "heritage-heros");
  check(
    "Héritage exige Johanna + Dyklanne pendant 3 tours",
    heritage?.family === "Blanc" &&
      heritage?.sacrificeOnCast?.join(",") === "johanna,dyklanne" &&
      heritage?.divine?.any?.some(
        (clause) =>
          clause.survived?.some((item) => item.id === "johanna" && item.turns === 3) &&
          clause.survived?.some((item) => item.id === "dyklanne" && item.turns === 3)
      ) &&
      heritage.deckCopies === 1
  );
  const apocalypse = cards.find((c) => c.id === "apocalypse-umi");
  check(
    "Apocalypse fait évoluer le Roi des mers après 5 tours",
    apocalypse?.family === "Bleu" &&
      apocalypse?.sacrificeOnCast?.join(",") === "roi-des-mers" &&
      apocalypse?.divine?.any?.some(
        (clause) => clause.survived?.some((item) => item.id === "roi-des-mers" && item.turns === 5)
      ) &&
      apocalypse.deckCopies === 1
  );

  res = await fetch(`${base}/data/spells.json`);
  const spells = await res.json();
  check("61 sorts avec illustrations autonomes", spells.length === 61);
  check(
    "Aucun sort ne réutilise une image de créature ou de terrain",
    spells.every((spell) => !cards.some((c) => c.image === spell.image))
  );
  check("Colère d'Umi = Bleu", spells.find((s) => s.id === "colere-umi")?.family === "Bleu");
  check("Malédiction d'Ulgod = Rouge", spells.find((s) => s.id === "malediction-ulgod")?.family === "Rouge");
  check("Pitié d'Aldia = Blanc", spells.find((s) => s.id === "pitie-aldia")?.family === "Blanc");
  check("Bénédiction du Héros = Blanc", spells.find((s) => s.id === "benediction-du-heros")?.family === "Blanc");
  check("Vengeance d'Uldrid = Vert", spells.find((s) => s.id === "vengeance-uldrid")?.family === "Vert");
  check("Abysses = Bleu", spells.find((s) => s.id === "abysses")?.family === "Bleu");
  check("Amour de Rena = Vert", spells.find((s) => s.id === "amour-rena")?.family === "Vert");
  check("Repos du héros = Blanc", spells.find((s) => s.id === "repos-heros")?.family === "Blanc");
  check("Réincarnation divine = Noir", spells.find((s) => s.id === "reincarnation-divine")?.family === "Noir");
  check("Damnation = Rouge", spells.find((s) => s.id === "damnation")?.family === "Rouge");
  check("Menace des abysses = Bleu", spells.find((s) => s.id === "menace-abysses")?.family === "Bleu");
  check("Passé naturel = Vert", spells.find((s) => s.id === "passe-naturel")?.family === "Vert");
  check("Couronne d'Ulgod = Rouge", spells.find((s) => s.id === "couronne-ulgod")?.family === "Rouge");
  check("Ancien corps de Bhaal = Noir", spells.find((s) => s.id === "ancien-corps-bhaal")?.family === "Noir");
  check("Esprits vengeurs = Noir", spells.find((s) => s.id === "esprits-vengeurs")?.family === "Noir");
  check("Égo des hommes = Noir", spells.find((s) => s.id === "ego-des-hommes")?.family === "Noir");
  check("Aucune limite = Rouge", spells.find((s) => s.id === "aucune-limite")?.family === "Rouge");
  check("Sommeil menaçant = Bleu", spells.find((s) => s.id === "sommeil-menacant")?.family === "Bleu");
  check("Terrible découverte = Bleu", spells.find((s) => s.id === "terrible-decouverte")?.family === "Bleu");
  const metamorphose = spells.find((spell) => spell.id === "metamorphose");
  check(
    "Métamorphose transforme une créature en Mouton pour 2 blancs et 1 générique",
    metamorphose?.family === "Blanc" &&
      metamorphose?.cost === 3 &&
      metamorphose?.manaCost?.Blanc === 2 &&
      metamorphose?.manaCost?.generic === 1 &&
      metamorphose?.effect === "metamorphoseSheep" &&
      gameSource.includes('card.effect === "metamorphoseSheep"')
  );
  check(
    "Générateur antique = artefact incolore créateur de Robots",
    spells.find((spell) => spell.id === "generateur-antique")?.family === "Incolore" &&
      spells.find((spell) => spell.id === "generateur-antique")?.effect === "createAncientDrones"
  );
  check(
    "Tir de robot = artillerie incolore à 2 manas",
    spells.find((spell) => spell.id === "tir-robot")?.family === "Incolore" &&
      spells.find((spell) => spell.id === "tir-robot")?.cost === 2 &&
      spells.find((spell) => spell.id === "tir-robot")?.effect === "ancientRobotShot"
  );
  check(
    "Bouclier antique = protection incolore à 2 manas",
    spells.find((spell) => spell.id === "bouclier-antique")?.family === "Incolore" &&
      spells.find((spell) => spell.id === "bouclier-antique")?.cost === 2 &&
      spells.find((spell) => spell.id === "bouclier-antique")?.effect === "ancientRobotShield"
  );
  check(
    "Conseil des sages = sort bleu de pioche",
    spells.find((spell) => spell.id === "conseil-des-sages")?.family === "Bleu" &&
      spells.find((spell) => spell.id === "conseil-des-sages")?.effect === "drawThree"
  );
  check(
    "Rivalité au-delà du temps = sort unique Blanc/Noir avec paiement multicolore",
    spells.find((spell) => spell.id === "rivalite-au-dela-du-temps")?.family === "Multicolore" &&
      spells.find((spell) => spell.id === "rivalite-au-dela-du-temps")?.colors?.join(",") === "Blanc,Noir" &&
      spells.find((spell) => spell.id === "rivalite-au-dela-du-temps")?.manaCost?.Blanc === 1 &&
      spells.find((spell) => spell.id === "rivalite-au-dela-du-temps")?.manaCost?.Noir === 1 &&
      spells.find((spell) => spell.id === "rivalite-au-dela-du-temps")?.deckCopies === 1
  );
  check(
    "La vérité = rituel noir de défausse réellement pris en charge",
    spells.find((spell) => spell.id === "la-verite")?.family === "Noir" &&
      spells.find((spell) => spell.id === "la-verite")?.cost === 4 &&
      spells.find((spell) => spell.id === "la-verite")?.effect === "unbearableTruth"
  );
  check(
    "Assassinat et Pacte maudit = sorts noirs de coût maximal 3",
    spells.find((spell) => spell.id === "assassinat")?.family === "Noir" &&
      spells.find((spell) => spell.id === "assassinat")?.cost === 3 &&
      spells.find((spell) => spell.id === "assassinat")?.effect === "destroyStrongest" &&
      spells.find((spell) => spell.id === "pacte-maudit")?.family === "Noir" &&
      spells.find((spell) => spell.id === "pacte-maudit")?.cost === 2 &&
      spells.find((spell) => spell.id === "pacte-maudit")?.effect === "cursedPact"
  );
  const gardienEnflamme = cards.find((card) => card.id === "gardien-enflamme");
  const animalBhaal = cards.find((card) => card.id === "animal-bhaal");
  const largageUlgod = spells.find((spell) => spell.id === "largage-ulgod");
  check(
    "Les nouvelles cartes Rouge/Noir respectent leurs coûts de mana",
    gardienEnflamme?.family === "Rouge" &&
      gardienEnflamme?.cost === 2 &&
      gardienEnflamme?.manaCost?.Rouge === 1 &&
      gardienEnflamme?.manaCost?.generic === 1 &&
      animalBhaal?.family === "Noir" &&
      animalBhaal?.cost === 1 &&
      animalBhaal?.manaCost?.Noir === 1 &&
      animalBhaal?.manaCost?.generic === 0 &&
      largageUlgod?.family === "Rouge" &&
      largageUlgod?.cost === 2 &&
      largageUlgod?.manaCost?.Rouge === 1 &&
      largageUlgod?.manaCost?.generic === 1 &&
      largageUlgod?.effect === "createTwoSkeletons"
  );

  const implementedEffects = new Set([
    ...gameSource.matchAll(/card\.effect === "([^"]+)"/g),
    ...gameSource.matchAll(/case "([^"]+)":/g)
  ].map((match) => match[1]));
  check("Tous les effets de sorts sont pris en charge par le moteur", spells.every((spell) => implementedEffects.has(spell.effect)));

  res = await fetch(`${base}/data/lands.json`);
  const lands = await res.json();
  check("lands.json = 60 terrains", lands.length === 60);
  check(
    "Entrée et Nid de la ruche = terrains verts",
    ["entree-ruche", "nid-ruche"].every((id) => lands.find((land) => land.id === id)?.family === "Vert")
  );
  check(
    "Les quatre temples antiques respectent leur couleur",
    [
      ["temple-antique-desert", "Rouge"],
      ["temple-antique-naturel", "Vert"],
      ["temple-antique-mers", "Bleu"],
      ["temple-antique-aube-polaire", "Blanc"]
    ].every(([id, family]) => lands.find((land) => land.id === id)?.family === family)
  );

  // Le sous-type d'un terrain decrit le LIEU, pas la couleur de mana. Avant
  // correction, tout terrain blanc etait une « Plaine » et tout terrain noir
  // un « Marais » : « Manoir Dracul » etait un marais et « Le monde d'au
  // dessus », cite celeste flottante, une plaine.
  const sousType = (land) => String(land.type || "").split(" - ").slice(1).join(" - ").trim();
  const parCouleur = new Map();
  for (const land of lands) {
    const couleur = land.manaProduction?.colors?.join("/") || land.family;
    if (!parCouleur.has(couleur)) parCouleur.set(couleur, new Set());
    parCouleur.get(couleur).add(sousType(land));
  }
  const couleursUniformes = [...parCouleur.entries()]
    .filter(([, types]) => types.size === 1)
    .filter(([couleur]) => lands.filter((l) => (l.manaProduction?.colors?.join("/") || l.family) === couleur).length > 2)
    .map(([couleur, types]) => `${couleur} -> ${[...types][0]}`);
  check(
    "Aucun sous-type de terrain n'est deduit de la couleur de mana",
    couleursUniformes.length === 0,
    couleursUniformes.join(", ")
  );

  // Le sous-type doit correspondre au lieu que le nom annonce.
  // Le nom francais porte son lieu en tete : « Forge Elfique Volcanique »
  // est une forge, pas un volcan. On s arrete donc au premier motif reconnu,
  // et la liste suit cet ordre de priorite.
  const MOTS_LIEU = [
    [/temple antique/i, "Temple antique"], [/capitale/i, "Capitale"],
    [/^ch[âa]teau/i, "Château"], [/^manoir/i, "Manoir"], [/^laboratoire/i, "Laboratoire"],
    [/^forge/i, "Forge"], [/^lac\b/i, "Lac"], [/^rivi[èe]re/i, "Rivière"],
    [/^cimeti[èe]re/i, "Cimetière"], [/^village/i, "Village"], [/^sentier/i, "Sentier"],
    [/^champ\b/i, "Champ"], [/^prairie/i, "Prairie"], [/^ruines/i, "Ruines"],
    [/ruche/i, "Ruche"], [/volcan/i, "Volcan"]
  ];
  const incoherences = [];
  for (const land of lands) {
    const regle = MOTS_LIEU.find(([motif]) => motif.test(land.name));
    if (regle && sousType(land) !== regle[1]) {
      incoherences.push(`${land.name} : « ${sousType(land)} » au lieu de « ${regle[1]} »`);
    }
  }
  check("Le sous-type de chaque terrain correspond au lieu de son nom", incoherences.length === 0, incoherences.slice(0, 4).join(" | "));

  // Un terrain ne coute rien : ni la donnee ni la carte ne doivent afficher
  // un chiffre de cout.
  check("Aucun terrain n'a de coût non nul", lands.every((land) => Number(land.cost || 0) === 0));

  // Les jetons ont leur propre fichier et leur propre numerotation, mais ils
  // sont imprimes comme les autres : leur SVG doit exister lui aussi.
  const tokens = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "tokens.json"), "utf8"));
  const mouton = tokens.find((token) => token.id === "mouton-jeton");
  const daemonForme2 = tokens.find((token) => token.id === "daemon-forme-2");
  const daemonForme3 = tokens.find((token) => token.id === "daemon-forme-3");
  check(
    "Le Mouton et les deux formes de Daemon sont des jetons séparés des decks",
    tokens.length === 7 &&
      mouton?.token === true &&
      mouton?.attack === 1 &&
      mouton?.life === 1 &&
      mouton?.image === "Images/Mouton.png" &&
      daemonForme2?.token === true &&
      daemonForme2?.cost === 0 &&
      daemonForme2?.attack === 4 &&
      daemonForme2?.life === 5 &&
      daemonForme3?.token === true &&
      daemonForme3?.cost === 0 &&
      daemonForme3?.attack === 5 &&
      daemonForme3?.life === 6 &&
      daemonForme3?.abilityText.includes("ne revient plus")
  );
  const allCards = [...cards, ...lands, ...spells, ...tokens];
  const svgFileName = (name) => `${name}.svg`.replace(/[<>:"/\\|?*]/g, "-");
  const generatedSvgFiles = fs.readdirSync(path.join(__dirname, "..", "Images", "Cartes"))
    .filter((file) => file.toLowerCase().endsWith(".svg"));
  check(
    `Les ${allCards.length} cartes possèdent exactement un SVG généré`,
    generatedSvgFiles.length === allCards.length &&
      allCards.every((card) => generatedSvgFiles.includes(svgFileName(card.name)))
  );
  check("Toutes les illustrations existent", allCards.every((card) => fs.existsSync(path.join(__dirname, "..", card.image))));
  check(
    "Les six cartes Parasite utilisent leurs nouvelles illustrations",
    [
      [cards, "gardien-parasite", "Images/Gardien parasite.jpg"],
      [cards, "reine-parasite", "Images/Reine Parasite.jpg"],
      [cards, "zombie-parasite", "Images/Zombie parasité.jpg"],
      [cards, "parasite-renard", "Images/Parasite Renard.jpg"],
      [cards, "orc-contamine", "Images/Orc contaminé.jpg"],
      [lands, "nid-ruche", "Images/Nid de la ruche.jpg"]
    ].every(([pool, id, image]) => pool.find((card) => card.id === id)?.image === image)
  );
  check(
    "Toutes les vidéos de carte existent en MP4",
    cards.filter((card) => card.video).every(
      (card) => card.video.endsWith(".mp4") && fs.existsSync(path.join(__dirname, "..", card.video))
    )
  );
  check("Tous les identifiants de cartes sont uniques", new Set(allCards.map((card) => card.id)).size === allCards.length);

  // Une seule definition des decks : le jeu et la page d impression lisent
  // decks.mjs. Redeclarer DECKS ailleurs ferait diverger les deux listes.
  check(
    "Les decks ne sont definis qu'une fois, dans decks.mjs",
    decksSource.includes("export const DECKS = [") && !gameSource.includes("const DECKS = [")
  );

  const deckColors = [
    ["Blanc", "Vert"],
    ["Rouge", "Noir"],
    ["Rouge", "Noir"],
    ["Bleu", "Vert"],
    ["Noir", "Blanc"],
    ["Rouge", "Bleu"],
    ["Blanc", "Bleu"]
  ];
  check(
    "Les paires de couleurs des decks correspondent au menu",
    // Le test doit suivre DECKS : une paire ajoutée au jeu sans être
    // vérifiée ici passerait inaperçue jusqu'à un deck injouable.
    deckColors.length === (decksSource.match(/^\s{4}colors: \[/gm) || []).length
  );
  check("Les 7 decks restent à 60 cartes avec 4 copies non-terrain maximum", deckColors.every((colors) => {
    const creaturePool = cards.filter((card) => colors.includes(card.family));
    const spellPool = spells.filter((card) => {
      if (card.family === "Incolore") return true;
      const identity = Array.isArray(card.colors) && card.colors.length > 0 ? card.colors : [card.family];
      return identity.every((family) => colors.includes(family));
    });
    const spellCount = Math.min(14, spellPool.length * 4);
    const creatureCount = 60 - 24 - spellCount;
    return spellCount >= 8 && spellPool.length * 4 >= spellCount && creaturePool.length * 4 >= creatureCount;
  }));

  const deckModule = await import(pathToFileURL(path.join(__dirname, "..", "decks.mjs")).href);
  const whiteGreenSpec = deckModule.getDeckSpec("blanc-vert");
  const whiteGreenCards = deckModule.buildDeck(whiteGreenSpec, { cards, spells, lands });
  const landIds = new Set(lands.map((card) => card.id));
  const spellIds = new Set(spells.map((card) => card.id));
  const whiteGreenDeck = {
    lands: whiteGreenCards.filter((card) => landIds.has(card.id)),
    creatures: whiteGreenCards.filter((card) => !landIds.has(card.id) && !spellIds.has(card.id)),
    spells: whiteGreenCards.filter((card) => spellIds.has(card.id))
  };
  const whiteGreenNonlands = [...whiteGreenDeck.creatures, ...whiteGreenDeck.spells];
  const whiteGreenCopies = whiteGreenNonlands.reduce((counts, card) => {
    counts.set(card.id, (counts.get(card.id) || 0) + 1);
    return counts;
  }, new Map());
  check(
    "Le deck Blanc/Vert definitif contient exactement 24 terrains, 22 creatures et 14 sorts",
    whiteGreenDeck.lands.length === 24 &&
      whiteGreenDeck.creatures.length === 22 &&
      whiteGreenDeck.spells.length === 14
  );
  check(
    "Métamorphose et le Petit élémentaire remplacent Générateur et Drone dans le deck Blanc/Vert",
    whiteGreenCopies.get("metamorphose") === 1 &&
      whiteGreenCopies.get("petit-elementaire-forces-unies") === 1 &&
      !whiteGreenCopies.has("generateur-antique") &&
      !whiteGreenCopies.has("robot-antique-drone")
  );
  check(
    "Le deck Blanc/Vert definitif respecte couleurs, unicite legendaire et quatre copies",
    whiteGreenNonlands.every((card) => deckModule.cardFitsDeckColors(card, whiteGreenSpec.colors)) &&
      [...whiteGreenCopies.entries()].every(([id, copies]) => {
        const card = whiteGreenNonlands.find((entry) => entry.id === id);
        return copies <= (deckModule.isLegendaryCard(card) ? 1 : 4);
      })
  );

  const whiteBlueSpec = deckModule.getDeckSpec("blanc-bleu");
  const whiteBlueCards = deckModule.buildDeck(whiteBlueSpec, { cards, spells, lands });
  const whiteBlueDeck = {
    lands: whiteBlueCards.filter((card) => landIds.has(card.id)),
    creatures: whiteBlueCards.filter((card) => !landIds.has(card.id) && !spellIds.has(card.id)),
    spells: whiteBlueCards.filter((card) => spellIds.has(card.id))
  };
  const whiteBlueNonlands = [...whiteBlueDeck.creatures, ...whiteBlueDeck.spells];
  const whiteBlueCopies = whiteBlueNonlands.reduce((counts, card) => {
    counts.set(card.id, (counts.get(card.id) || 0) + 1);
    return counts;
  }, new Map());
  check(
    "Le deck Robots antiques de Daemon contient exactement 24 terrains, 22 creatures et 14 sorts",
    whiteBlueDeck.lands.length === 24 &&
      whiteBlueDeck.creatures.length === 22 &&
      whiteBlueDeck.spells.length === 14
  );
  check(
    "Daemon est l'unique creature non-robot du deck Blanc/Bleu",
    whiteBlueCopies.get("aventurier-mythique-daemon") === 1 &&
      whiteBlueDeck.creatures.every(
        (card) => card.id === "aventurier-mythique-daemon" || card.keywords?.includes("Robot antique")
      )
  );
  check(
    "Le deck Robots antiques respecte couleurs, legendaires et quatre copies",
    whiteBlueNonlands.every((card) => deckModule.cardFitsDeckColors(card, whiteBlueSpec.colors)) &&
      [...whiteBlueCopies.entries()].every(([id, copies]) => {
        const card = whiteBlueNonlands.find((entry) => entry.id === id);
        return copies <= (deckModule.isLegendaryCard(card) ? 1 : 4);
      }) &&
      whiteBlueCopies.get("tir-robot") === 4 &&
      whiteBlueCopies.get("bouclier-antique") === 4
  );

  const redBlackSpec = deckModule.getDeckSpec("rouge-noir");
  const redBlackCards = deckModule.buildDeck(redBlackSpec, { cards, spells, lands });
  const redBlackExtraCards = deckModule.buildExtraCards(redBlackSpec, { cards, spells, lands });
  const redBlackDeck = {
    lands: redBlackCards.filter((card) => landIds.has(card.id)),
    creatures: redBlackCards.filter((card) => !landIds.has(card.id) && !spellIds.has(card.id)),
    spells: redBlackCards.filter((card) => spellIds.has(card.id))
  };
  const redBlackNonlands = [...redBlackDeck.creatures, ...redBlackDeck.spells];
  const redBlackCopies = redBlackNonlands.reduce((counts, card) => {
    counts.set(card.id, (counts.get(card.id) || 0) + 1);
    return counts;
  }, new Map());
  check(
    "Le deck Rouge/Noir definitif contient exactement 24 terrains, 22 creatures et 14 sorts",
    redBlackDeck.lands.length === 24 &&
      redBlackDeck.creatures.length === 22 &&
      redBlackDeck.spells.length === 14
  );
  check(
    "Le deck Rouge/Noir definitif respecte couleurs, unicite legendaire et quatre copies",
    redBlackNonlands.every((card) => deckModule.cardFitsDeckColors(card, redBlackSpec.colors)) &&
      [...redBlackCopies.entries()].every(([id, copies]) => {
        const card = redBlackNonlands.find((entry) => entry.id === id);
        return copies <= (deckModule.isLegendaryCard(card) ? 1 : 4);
      }) &&
      redBlackCopies.get("animal-bhaal") === 4 &&
      redBlackCopies.get("largage-ulgod") === 4 &&
      redBlackCopies.get("envoye-bhaal") === 1 &&
      redBlackCopies.get("bhaal") === 1
  );
  check(
    "Noxis Bhaal reste une invocation divine hors des 60 cartes",
    redBlackCards.length === 60 &&
      !redBlackCards.some((card) => card.id === "noxis-bhaal-fusion") &&
      redBlackExtraCards.length === 1 &&
      redBlackExtraCards[0].id === "noxis-bhaal-fusion"
  );

  await fetch(`${base}/api/room/reset`, json({ code: "1234" }));

  res = await fetch(`${base}/api/room/join`, json({ code: "1234", name: "Alice", deckId: "blanc-vert" }));
  const p1 = await res.json();
  check("Salon 1234 : join joueur 1 -> slot player", res.status === 200 && p1.slot === "player");

  res = await fetch(`${base}/api/room/join`, json({ code: "1234", name: "Bob", deckId: "rouge-noir" }));
  const p2 = await res.json();
  check("Salon 1234 : join joueur 2 -> slot enemy", res.status === 200 && p2.slot === "enemy");

  res = await fetch(`${base}/api/room/state?code=1234&playerId=${encodeURIComponent(p2.playerId)}`);
  const st = await res.json();
  check("Les deux joueurs sont dans le salon", Boolean(st.room.players.player && st.room.players.enemy));

  res = await fetch(`${base}/api/room/state`, json({ code: "1234", playerId: p1.playerId, version: 0, state: { started: true, turn: 1, marker: "sync-ok" } }));
  const pub = await res.json();
  check("Publication de l'état -> version 1", res.status === 200 && pub.version === 1);

  res = await fetch(`${base}/api/room/state?code=1234&playerId=${encodeURIComponent(p2.playerId)}`);
  const st2 = await res.json();
  check("Le joueur 2 reçoit l'état synchronisé", st2.room.state?.marker === "sync-ok" && st2.room.version === 1);

  res = await fetch(`${base}/api/room/state`, json({ code: "1234", playerId: p2.playerId, version: 0, state: { marker: "obsolete" } }));
  const stale = await res.json();
  check(
    "Un état réseau obsolète ne peut pas écraser la partie",
    res.status === 409 && stale.room?.state?.marker === "sync-ok" && stale.room?.version === 1
  );

  // Tout code à quatre chiffres est désormais un salon distinct : seul un
  // format incorrect est rejeté.
  for (const mauvais of ["", "12", "12345", "abcd", "12a4"]) {
    res = await fetch(`${base}/api/room/join`, json({ code: mauvais }));
    check(`Code mal formé "${mauvais}" -> 403`, res.status === 403);
  }

  res = await fetch(`${base}/api/room/join`, json({ code: "1234", name: "Intrus" }));
  check("Troisième joueur refusé dans un salon plein -> 409", res.status === 409);

  // Deux salons distincts ne doivent pas se voir : c'est tout l'intérêt du
  // code libre, deux parties simultanées s'écrasaient auparavant.
  res = await fetch(`${base}/api/room/join`, json({ code: "0000", name: "Chloé", deckId: "bleu-vert" }));
  const autre = await res.json();
  check("Un autre code ouvre un salon vide -> slot player", res.status === 200 && autre.slot === "player");

  res = await fetch(`${base}/api/room/state?code=0000&playerId=${encodeURIComponent(autre.playerId)}`);
  const autreEtat = await res.json();
  check(
    "Le salon 0000 est cloisonné du salon 1234",
    autreEtat.room.state === null && !autreEtat.room.players.enemy && autreEtat.room.version === 0
  );

  // Reconnexion : revenir avec le même playerId rend la place d'origine.
  res = await fetch(`${base}/api/room/join`, json({ code: "1234", playerId: p1.playerId, name: "Alice", deckId: "blanc-vert" }));
  const retour = await res.json();
  check(
    "Un joueur qui revient avec son identité retrouve son slot",
    res.status === 200 && retour.slot === "player" && retour.playerId === p1.playerId
  );

  await fetch(`${base}/api/room/reset`, json({ code: "0000" }));

  console.log(failed === 0 ? "\n=> TOUS LES TESTS PASSENT" : `\n=> ${failed} TEST(S) EN ECHEC`);
}

main()
  .catch((error) => {
    console.error(error);
    failed += 1;
  })
  .finally(() => {
    server.kill();
    process.exit(failed ? 1 : 0);
  });
