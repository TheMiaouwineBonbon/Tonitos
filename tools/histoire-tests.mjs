// Vérifications de la cinématique « Les légendes d'Aetheria ».
//
// Le rendu s'exécute sur un contexte 2D factice qui COMPTE les appels de
// dessin au lieu de peindre. On ne vérifie donc pas la beauté d'une image —
// aucun test ne le peut — mais tout ce qui est vérifiable sans œil :
//   • chaque scène dessine réellement quelque chose, à tous les instants ;
//   • aucune scène ne lève, y compris aux bornes (t = 0 et t = durée) ;
//   • le rendu est DÉTERMINISTE là où il doit l'être ;
//   • les répliques tiennent dans leur scène et sont lisibles ;
//   • les particules se recyclent au lieu de s'accumuler.
//
// Ce dernier point est le plus important : c'est lui qui garantit qu'une
// cinématique rejouée dix fois ne fait pas gonfler la page.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// `__dirname` n'existe pas en module ES : on le reconstruit depuis l'URL.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

import { PROLOGUE, CHAPITRES } from "../histoire-scenes.mjs";
import { ParticleField, makeRandom, drawRidge, PALETTE } from "../histoire-art.mjs";
import { STORY_ASSETS, STORY_ASSETS_ESSENTIELS } from "../histoire-assets.mjs";
import { mesurerTexte } from "../histoire-fonte.mjs";
import * as SPRITES from "../histoire-sprites.mjs";
import { HEROS_AETHERIA } from "../histoire-heros.mjs";
import { DIEUX_AETHERIA } from "../histoire-dieux.mjs";
import {
  PAUSE_LECTURE,
  VITESSE_TEXTE,
  dureeChapitreEffective,
  dureeSceneEffective,
  etatDialogue,
  texteTypewriter
} from "../histoire-timeline.mjs";
import { Camera, Monde, COUCHES, taille } from "../histoire-monde.mjs";

// --- Contexte 2D factice --------------------------------------------------
// Il enregistre ce qu'on lui demande, sans rien peindre. Suffisant pour
// affirmer qu'une scène produit une image, et assez léger pour balayer les
// quatorze scènes seconde par seconde.
function contexteFactice() {
  const journal = { rects: 0, couleurs: new Set(), alphaHorsBornes: 0 };
  return {
    journal,
    globalAlpha: 1,
    set fillStyle(v) {
      journal.couleurs.add(String(v));
      this._fill = v;
    },
    get fillStyle() {
      return this._fill;
    },
    fillRect(x, y, l, h) {
      journal.rects += 1;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(l) || !Number.isFinite(h)) {
        throw new Error(`fillRect avec une coordonnée non finie : ${x},${y},${l},${h}`);
      }
      if (this.globalAlpha < 0 || this.globalAlpha > 1 || !Number.isFinite(this.globalAlpha)) {
        journal.alphaHorsBornes += 1;
      }
    },
    clearRect() {},
    save() {},
    restore() {},
    translate() {}
  };
}

function contexteScene(par, W = 480, H = 270) {
  const sfx = [];
  return {
    contexte: {
      t: 0, k: 0, dt: 1 / 60, W, H, par, reduit: false,
      sfx: (cle) => sfx.push(cle),
      shake: () => {}
    },
    sfx
  };
}

// --- Structure ------------------------------------------------------------

test("le prologue expose quatorze scènes nommées et non vides", () => {
  assert.equal(CHAPITRES.length, 1);
  assert.equal(CHAPITRES[0], PROLOGUE);
  assert.ok(PROLOGUE.scenes.length >= 10, "un prologue de moins de dix scènes ne raconterait rien");
  const identifiants = PROLOGUE.scenes.map((scene) => scene.id);
  assert.equal(new Set(identifiants).size, identifiants.length, "deux scènes portent le même identifiant");
  for (const scene of PROLOGUE.scenes) {
    assert.equal(typeof scene.dessiner, "function", `${scene.id} ne sait pas se dessiner`);
    assert.ok(scene.duree > 0, `${scene.id} a une durée nulle`);
  }
});

test("la cinématique tient entre deux minutes trente et trois minutes trente", () => {
  const total = dureeChapitreEffective(PROLOGUE);
  assert.ok(total >= 150, `trop courte : ${total}s`);
  assert.ok(total <= 210, `trop longue : ${total}s`);
});

// --- Narration ------------------------------------------------------------

test("chaque réplique tient dans sa scène et laisse le temps d'être lue", () => {
  for (const scene of PROLOGUE.scenes) {
    let precedente = -1;
    for (const replique of scene.dialogues) {
      assert.ok(replique.at >= 0, `${scene.id} : réplique à un instant négatif`);
      assert.ok(
        replique.at < scene.duree,
        `${scene.id} : réplique à ${replique.at}s dans une scène de ${scene.duree}s`
      );
      assert.ok(
        replique.at > precedente,
        `${scene.id} : deux répliques dans le désordre (${replique.at}s après ${precedente}s)`
      );
      // La réplique doit pouvoir s'écrire ET rester affichée un instant avant
      // que la suivante — ou la fin de la scène — ne la remplace.
      const suite = scene.dialogues.find((autre) => autre.at > replique.at);
      const fin = suite ? suite.at : dureeSceneEffective(scene);
      const necessaire = replique.texte.length / VITESSE_TEXTE;
      assert.ok(
        fin - replique.at >= necessaire,
        `${scene.id} : « ${replique.texte.slice(0, 40)}… » a besoin de ${necessaire.toFixed(1)}s ` +
          `mais n'en reçoit que ${(fin - replique.at).toFixed(1)}s`
      );
      precedente = replique.at;
    }
  }
});

test("la narration est bien celle de Rena, en français et sans texte vide", () => {
  let repliques = 0;
  for (const scene of PROLOGUE.scenes) {
    for (const replique of scene.dialogues) {
      repliques += 1;
      assert.equal(typeof replique.texte, "string");
      assert.ok(replique.texte.trim().length > 0, `${scene.id} : réplique vide`);
      assert.ok(
        replique.texte.length <= 160,
        `${scene.id} : réplique de ${replique.texte.length} caractères, trop longue pour la boîte`
      );
    }
  }
  assert.ok(repliques >= 35, `narration trop maigre : ${repliques} répliques`);
});

test("le script contient tous les pivots du récit et s'adresse au joueur", () => {
  const script = PROLOGUE.scenes.flatMap((scene) => scene.dialogues.map((d) => d.texte)).join(" ");
  for (const pivot of ["Aetheria", "dieux", "monstres", "héros", "cartes", "Spellaho", "toi"]) {
    assert.ok(script.toLocaleLowerCase("fr").includes(pivot.toLocaleLowerCase("fr")), `pivot narratif absent : ${pivot}`);
  }
  for (const nom of ["Marinéhote", "Connor", "Daemon", "Dyklanne"]) {
    assert.ok(script.includes(nom), `la figure de Spellaho « ${nom} » n'est pas nommée`);
  }
});

test("les illustrations réelles de la cinématique existent toutes", () => {
  const racine = path.dirname(fileURLToPath(new URL("../index.html", import.meta.url)));
  for (const [cle, source] of Object.entries(STORY_ASSETS)) {
    const fichier = path.join(racine, source.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(fichier), `${cle} : illustration introuvable (${source})`);
    assert.ok(fs.statSync(fichier).size > 10_000, `${cle} : illustration vide ou corrompue`);
  }
});

test("le démarrage ne bloque que sur les arts essentiels", () => {
  assert.ok(STORY_ASSETS_ESSENTIELS.includes("rena"), "Rena doit être prête à l'ouverture");
  for (const heros of HEROS_AETHERIA) {
    assert.ok(STORY_ASSETS_ESSENTIELS.includes(heros.asset), `${heros.nom} n'est pas essentiel`);
  }
  assert.ok(
    STORY_ASSETS_ESSENTIELS.length < Object.keys(STORY_ASSETS).length,
    "tous les arts bloquent encore le lancement"
  );
});

// --- Boîte de dialogue ----------------------------------------------------

function repliqueVisible(scene, tempsScene) {
  return etatDialogue(scene, tempsScene);
}

test("la boîte de Rena n'est jamais visible et vide", () => {
  // LE BUG QUE CE TEST PROTÈGE : l'avancement de la frappe partait de
  // l'instant où la boucle avait remarqué le changement de réplique. Sur un
  // saut de temps — aperçu, changement de scène, retour d'un onglet en
  // arrière-plan — cet instant valait le temps courant, l'écoulé tombait à
  // zéro, et le cadre « RENA » s'affichait sans un seul caractère.
  //
  // On balaie donc les quatorze scènes au 1/20 de seconde, y compris
  // exactement sur chaque top de réplique, là où le défaut se produisait.
  for (const scene of PROLOGUE.scenes) {
    const instants = [];
    for (let t = 0; t <= dureeSceneEffective(scene); t += 0.05) instants.push(Math.round(t * 1000) / 1000);
    // Les tops de réplique, à la milliseconde près, et juste après.
    for (const replique of scene.dialogues) {
      instants.push(replique.at, replique.at + 0.001, replique.at + 1 / 60);
    }
    for (const t of instants) {
      const visible = repliqueVisible(scene, t);
      if (visible === null) continue; // silence volontaire avant la 1re réplique
      assert.ok(
        visible.texte.length > 0,
        `${scene.id} à t=${t}s : la boîte de Rena est affichée sans texte ` +
          `(réplique ${visible.index})`
      );
    }
  }
});

test("chaque réplique est entièrement écrite avant que sa scène ne s'achève", () => {
  // Une phrase coupée en plein milieu par un changement de plan est un défaut
  // visible : la timeline ne doit jamais partir sans sa narration.
  for (const scene of PROLOGUE.scenes) {
    for (const replique of scene.dialogues) {
      const fin = replique.at + replique.texte.length / VITESSE_TEXTE;
      assert.ok(
        fin + PAUSE_LECTURE <= dureeSceneEffective(scene) || replique !== scene.dialogues.at(-1),
        `${scene.id} : « ${replique.texte.slice(0, 36)}… » finit de s'écrire à ` +
          `${fin.toFixed(1)}s alors que la scène s'arrête à ${dureeSceneEffective(scene)}s`
      );
    }
  }
});

test("la machine à écrire ne laisse jamais une contraction française isolée", () => {
  const phrase = "Dans les tavernes, on rejoua d'abord les vieilles batailles.";
  for (let caracteres = 1; caracteres < phrase.length; caracteres += 1) {
    const visible = texteTypewriter(phrase, caracteres);
    assert.notEqual(visible.at(-1), "'", `coupe disgracieuse après ${caracteres} caractères : ${visible}`);
  }
});

// --- Rendu ----------------------------------------------------------------

test("chaque scène dessine à tous les instants, sans jamais lever", () => {
  const par = new ParticleField(180);
  for (const scene of PROLOGUE.scenes) {
    const { contexte } = contexteScene(par);
    // Un balayage par demi-seconde, bornes comprises : c'est aux bornes que
    // les fondus et les index de montage débordent.
    for (let t = 0; t <= scene.duree; t += 0.5) {
      const ctx = contexteFactice();
      contexte.t = t;
      contexte.k = Math.min(1, t / scene.duree);
      assert.doesNotThrow(
        () => scene.dessiner(ctx, contexte),
        `${scene.id} lève à t=${t}s`
      );
      assert.ok(
        ctx.journal.rects > 0,
        `${scene.id} ne dessine rien à t=${t}s`
      );
      assert.equal(
        ctx.journal.alphaHorsBornes, 0,
        `${scene.id} sort de [0,1] en opacité à t=${t}s`
      );
    }
  }
});

test("le décor est déterministe : deux rendus du même instant sont identiques", () => {
  // Les scènes qui émettent des particules utilisent Math.random ; on ne
  // compare donc que le NOMBRE d'ordres de dessin, qui doit rester stable.
  for (const scene of PROLOGUE.scenes) {
    const mesure = () => {
      const ctx = contexteFactice();
      const { contexte } = contexteScene(new ParticleField(180));
      contexte.t = 4;
      contexte.k = Math.min(1, 4 / scene.duree);
      scene.dessiner(ctx, contexte);
      return ctx.journal.rects;
    };
    const a = mesure();
    const b = mesure();
    assert.equal(a, b, `${scene.id} : rendu instable (${a} puis ${b} ordres de dessin)`);
  }
});

test("une crête de montagne couvre toute sa largeur, sans colonne oubliée", () => {
  // Une première version du déplacement du point milieu ne semait que
  // quelques colonnes : la crête sortait en pics d'un pixel. On vérifie donc
  // que les hauteurs varient réellement d'une colonne à l'autre.
  const hauteurs = [];
  const ctx = contexteFactice();
  ctx.fillRect = (x, y, l, h) => {
    if (l === 1 && h > 0) hauteurs.push({ x, h });
  };
  drawRidge(ctx, { largeur: 480, base: 200, hauteur: 40, couleur: "#fff", graine: 7 });
  assert.ok(hauteurs.length >= 480, "toutes les colonnes ne sont pas dessinées");
  const valeurs = hauteurs.slice(0, 480).map((p) => p.h);
  const distinctes = new Set(valeurs);
  assert.ok(distinctes.size > 12, `crête plate ou en pics : ${distinctes.size} hauteurs distinctes`);
  const minces = valeurs.filter((h) => h <= 1).length;
  assert.ok(minces < 40, `${minces} colonnes d'un pixel : la crête retombe en pics`);
});

test("une crête locale respecte son origine dans le monde", () => {
  const xs = [];
  const ctx = contexteFactice();
  ctx.fillRect = (x) => xs.push(x);
  drawRidge(ctx, { x0: 137, largeur: 24, base: 100, hauteur: 20, couleur: "#fff", graine: 4 });
  assert.ok(xs.length >= 24);
  assert.equal(Math.min(...xs), 137, "le relief est retombé au bord gauche de l'écran");
  assert.ok(Math.max(...xs) <= 160, "le relief déborde de sa largeur locale");
});

test("la caméra conserve ensemble les objets d'une même couche", () => {
  const camera = new Camera();
  camera.x = 73;
  const monde = new Monde(480, 270);
  monde.camera.x = camera.x;
  const a = monde.x(180, "BATIMENTS");
  const b = monde.x(260, "BATIMENTS");
  assert.equal(b - a, 80, "deux bâtiments du même sol glissent l'un par rapport à l'autre");
  assert.equal(monde.x(180, "FOND_LOINTAIN"), Math.round(180 - 73 * COUCHES.FOND_LOINTAIN));
  assert.ok(taille("dragon") > taille("humain"));
});

test("tout ce qui repose sur le sol partage exactement la même parallaxe", () => {
  // C'EST LE BUG D'ORIGINE. Dans le panorama, la mer défilait à 0,6, la forêt
  // et la cité à 0,72, et le volcan restait cloué à 0. Trois objets posés sur
  // le MÊME sol avançaient donc à trois vitesses : la forêt glissait sur le
  // terrain qui la portait, et les braises du volcan partaient sans lui.
  // Tant que ces couches gardent le même facteur, la faute est impossible.
  const solidaires = ["SOL", "BATIMENTS", "PERSONNAGES", "EFFETS_MONDE"];
  for (const couche of solidaires) {
    assert.equal(
      COUCHES[couche], 1,
      `${couche} ne défile plus à la vitesse du sol : les objets vont se désynchroniser`
    );
  }
  // Les couches d'arrière-plan doivent, elles, rester plus lentes — sinon il
  // n'y a plus de profondeur du tout.
  assert.ok(COUCHES.CIEL < COUCHES.FOND_LOINTAIN);
  assert.ok(COUCHES.FOND_LOINTAIN < COUCHES.FOND_PROCHE);
  assert.ok(COUCHES.FOND_PROCHE < COUCHES.SOL);
  assert.ok(COUCHES.PREMIER_PLAN > COUCHES.SOL);

  // Et la conversion doit être une pure translation : deux objets d'une même
  // couche gardent leur écart, quelle que soit la position de la caméra.
  const monde = new Monde(480, 270);
  for (const camera of [0, 37, -212, 1043.5]) {
    monde.camera.x = camera;
    for (const couche of solidaires) {
      assert.equal(
        monde.x(260, couche) - monde.x(180, couche), 80,
        `${couche} : l'écart entre deux objets change avec la caméra`
      );
    }
  }
});

test("aucune scène ne recalcule la caméra à la main", () => {
  // Le décalage doit passer par `monde.x(...)`, jamais par une multiplication
  // écrite sur place : c'est en recopiant « camera * 0.72 » d'un appel à
  // l'autre qu'on avait obtenu trois vitesses différentes.
  const source = fs.readFileSync(path.join(__dirname, "..", "histoire-scenes.mjs"), "utf8");
  const fautes = [...source.matchAll(/camera\s*\*\s*[\d.]+/g)].map((trouve) => trouve[0]);
  assert.deepEqual(
    fautes, [],
    `parallaxe recalculée à la main : ${fautes.join(", ")} — passer par monde.x()`
  );
});

// --- Sprites --------------------------------------------------------------

test("tous les sprites sont rectangulaires", () => {
  for (const [nom, valeur] of Object.entries(SPRITES)) {
    if (!valeur || !Array.isArray(valeur.lignes)) continue;
    const largeurs = new Set(valeur.lignes.map((ligne) => ligne.length));
    assert.equal(
      largeurs.size, 1,
      `${nom} : lignes de longueurs différentes (${[...largeurs].join("/")}), le dessin serait décalé`
    );
  }
});

test("les montages de monstres et de héros sont complets", () => {
  assert.ok(SPRITES.MONSTRES.length >= 8, "moins de huit familles de monstres");
  assert.ok(SPRITES.HEROS.length >= 5, "moins de cinq archétypes de héros");
  for (const entree of [...SPRITES.MONSTRES, ...SPRITES.HEROS]) {
    assert.ok(entree.sprite?.lignes?.length > 0, `${entree.nom} n'a pas de sprite`);
    assert.ok(entree.nom.length > 0);
    assert.ok(entree.echelle >= 1);
  }
});

test("les quatre héros sont décrits, reliés à leur carte et à l'échelle", () => {
  assert.equal(HEROS_AETHERIA.length, 4);
  assert.deepEqual(
    HEROS_AETHERIA.map((heros) => heros.id),
    ["marinehote", "connor", "daemon", "dyklanne"]
  );
  for (const heros of HEROS_AETHERIA) {
    // Les héros ne sont plus des sprites écrits à la main mais de véritables
    // portraits 16 bits, préparés par tools/preparer-heros.mjs.
    assert.ok(heros.asset?.startsWith("hero"), `${heros.nom} n'a pas de portrait`);
    assert.ok(heros.carte, `${heros.nom} n'est lié à aucune carte réelle`);
    assert.ok(heros.traits.length >= 3, `${heros.nom} n'a pas assez de traits distinctifs`);
    assert.ok(heros.ciel?.length === 4, `${heros.nom} n'a pas d'ambiance de plan`);
    assert.ok(heros.replique?.length > 0, `${heros.nom} n'a pas de réplique`);
    assert.ok(heros.echelle > 0 && heros.echelle <= 1.1, `${heros.nom} : échelle hors bornes`);
  }
  // Dyklanne est un NAIN. Les quatre portraits sortent du préparateur à la
  // même hauteur : sans facteur propre, il mesurerait 1,80 m comme les autres.
  const dyklanne = HEROS_AETHERIA.find((heros) => heros.id === "dyklanne");
  const humains = HEROS_AETHERIA.filter((heros) => heros.id !== "dyklanne");
  for (const humain of humains) {
    assert.ok(
      dyklanne.echelle < humain.echelle * 0.9,
      `Dyklanne (${dyklanne.echelle}) doit rester nettement plus bas que ${humain.nom} (${humain.echelle})`
    );
  }
});

test("les six dieux utilisent chacun leur sprite 16-bit officiel", () => {
  assert.deepEqual(
    DIEUX_AETHERIA.map((dieu) => dieu.id),
    ["ulgod", "umi", "aldia", "nilith", "rena", "bhaal"]
  );
  assert.equal(new Set(DIEUX_AETHERIA.map((dieu) => dieu.asset)).size, 6);
  assert.equal(new Set(DIEUX_AETHERIA.map((dieu) => dieu.source)).size, 6);
  for (const dieu of DIEUX_AETHERIA) {
    assert.ok(STORY_ASSETS[dieu.asset], `${dieu.nom} n'a pas d'asset déclaré`);
    assert.ok(STORY_ASSETS_ESSENTIELS.includes(dieu.asset), `${dieu.nom} peut apparaître après son halo`);
    assert.ok(dieu.traits.length >= 4, `${dieu.nom} n'a pas assez de signes distinctifs`);
    assert.match(dieu.source, /(?:16-bits\.png|Nilith\.png)$/i);
  }
});

test("tous les duels divins partagent le rendu de bataille sans cartes", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "histoire-scenes.mjs"), "utf8");
  const debut = source.indexOf('id: "guerre"');
  const fin = source.indexOf('id: "consequences"', debut);
  const bataille = source.slice(debut, fin);
  assert.ok(debut >= 0 && fin > debut, "la scène de bataille est introuvable");
  assert.match(bataille, /dessinerConfrontationDivine/);
  assert.doesNotMatch(bataille, /drawSpellahoCard|drawCardFrame|getStoryImage|imageCouverte/,
    "une carte ou une vignette illustrée est revenue sur le champ de bataille");
  for (const dieu of ["ulgod", "umi", "aldia", "nilith", "rena", "bhaal"]) {
    assert.match(source, new RegExp(`(?:gauche|droite): "${dieu}"`), `${dieu} n'est rattaché à aucun duel`);
  }
  for (const variante of ["EPEISTE", "LANCIER", "PORTE_ETENDARD"]) {
    assert.ok(Object.keys(SPRITES).some((nom) => nom.startsWith(variante)), `${variante} absent des armées`);
  }
});

test("chaque portrait de héros est déclaré dans les assets et présent sur disque", () => {
  for (const heros of HEROS_AETHERIA) {
    const chemin = STORY_ASSETS[heros.asset];
    assert.ok(chemin, `${heros.nom} : ${heros.asset} absent de STORY_ASSETS`);
    const surDisque = path.join(__dirname, "..", chemin.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(surDisque), `${heros.nom} : fichier introuvable — ${chemin}`);
  }
});

test("le joueur de la dernière scène garde ses signes reconnaissables", () => {
  assert.ok(SPRITES.JOUEUR_DOS.lignes.some((ligne) => ligne.includes("p")), "le joueur n'a pas sa veste rouge");
  assert.ok(SPRITES.JOUEUR_DOS.lignes.some((ligne) => ligne.includes("e")), "le joueur n'a pas son chapeau clair");
  assert.ok(SPRITES.JOUEUR_DOS.lignes.some((ligne) => ligne.includes("l")), "le joueur n'a pas son pantalon bleu");
});

test("les cartons de titre tiennent dans la largeur de l'image", () => {
  // 480 pixels de large : un titre plus long déborderait des deux côtés.
  assert.ok(mesurerTexte("AETHERIA", { echelle: 4, espacement: 2 }) < 460);
  assert.ok(mesurerTexte("SPELLAHO", { echelle: 5, espacement: 2 }) < 460);
  assert.ok(mesurerTexte("LES LEGENDES D'AETHERIA", { echelle: 1, espacement: 2 }) < 460);
  assert.ok(mesurerTexte("A TOI D'ECRIRE LA SUITE", { echelle: 1, espacement: 2 }) < 460);
  for (const bete of SPRITES.MONSTRES) {
    assert.ok(
      mesurerTexte(bete.nom, { echelle: 2, espacement: 2 }) < 460,
      `le nom « ${bete.nom} » déborde de l'image`
    );
  }
});

// --- Particules -----------------------------------------------------------

test("le champ de particules recycle au lieu de grandir", () => {
  const par = new ParticleField(64);
  for (let i = 0; i < 5000; i += 1) {
    par.emit({ x: 0, y: 0, vx: 1, vy: 1, duree: 10 });
  }
  assert.equal(par.items.length, 64, "le tableau de particules a grandi");
  assert.ok(par.actives <= 64);
  par.clear();
  assert.equal(par.actives, 0, "clear() laisse des particules vivantes");
});

test("une cinématique entière ne fait pas déborder le champ de particules", () => {
  // On rejoue le prologue trois fois de suite, comme un joueur qui insiste.
  const par = new ParticleField(180);
  for (let lecture = 0; lecture < 3; lecture += 1) {
    for (const scene of PROLOGUE.scenes) {
      const { contexte } = contexteScene(par);
      // Un échantillon toutes les 100 ms : on vérifie que le champ ne grandit
      // pas, pas la fluidité — inutile de simuler chaque image.
      for (let t = 0; t < scene.duree; t += 0.25) {
        const ctx = contexteFactice();
        contexte.t = t;
        contexte.dt = 0.25;
        scene.dessiner(ctx, contexte);
        par.update(0.25);
      }
    }
    par.clear();
  }
  assert.equal(par.items.length, 180, "le champ a grandi au fil des lectures");
  assert.equal(par.actives, 0);
});

test("l'aléatoire des décors est reproductible", () => {
  const a = makeRandom(1234);
  const b = makeRandom(1234);
  for (let i = 0; i < 50; i += 1) {
    assert.equal(a(), b(), "deux tirages de même graine divergent : le décor changerait à chaque lecture");
  }
});

// --- Colorimétrie d'Aetheria ----------------------------------------------
//
// Ces vérifications rendent de VRAIES images, hors navigateur, et mesurent
// leurs pixels (voir tools/histoire-rendu.mjs). Les autres tests comptent les
// appels de dessin ; ceux-ci regardent le résultat.
//
// CE QU'ILS PROTÈGENT. Tout le décor tirait ses couleurs d'une gamme unique
// dont les sept valeurs neutres sont teintées de violet. Montagnes, château,
// remparts, toitures et ciel nocturne en sortaient donc tous, et l'image se
// lisait comme une seule masse gris-violet : aucune hiérarchie, aucun point
// focal, aucune profondeur. Trois garde-fous, dans l'ordre où l'œil les
// remarque : la richesse chromatique, la hiérarchie de VALEURS, et le fait que
// la nuit reste une nuit et non un filtre violet posé sur le jour.

function luminance(r, v, b) {
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

function mesurerZone(surface, [x0, y0, x1, y1]) {
  let lum = 0;
  let r = 0;
  let v = 0;
  let b = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * surface.width + x) * 4;
      r += surface.data[i];
      v += surface.data[i + 1];
      b += surface.data[i + 2];
      lum += luminance(surface.data[i], surface.data[i + 1], surface.data[i + 2]);
      n += 1;
    }
  }
  return { lum: lum / n, r: r / n, v: v / n, b: b / n };
}

// Part de pixels quasi neutres : c'est la mesure directe du « tout est gris ».
function partNeutre(surface) {
  let neutres = 0;
  let total = 0;
  for (let i = 0; i < surface.data.length; i += 4) {
    const r = surface.data[i];
    const v = surface.data[i + 1];
    const b = surface.data[i + 2];
    const max = Math.max(r, v, b);
    const min = Math.min(r, v, b);
    if (max > 0 && (max - min) / max < 0.16) neutres += 1;
    total += 1;
  }
  return neutres / total;
}

// Les zones suivent la COMPOSITION de chaque plan, et la caméra n'y est pas la
// même : la scène des dieux regarde la cité depuis 190 unités plus loin. Si la
// composition bouge, ces rectangles doivent bouger avec elle — le message
// d'échec le rappelle.
const PLANS = Object.freeze({
  jour: {
    scene: 2,
    temps: 6.5,
    zones: {
      ciel: [0, 6, 480, 44],
      montagnes: [10, 86, 120, 116],
      chateau: [300, 70, 440, 150],
      village: [30, 132, 190, 168],
      prairie: [40, 205, 440, 245]
    }
  },
  nuit: {
    scene: 3,
    temps: 7,
    zones: {
      ciel: [300, 6, 480, 44],
      montagnes: [300, 96, 470, 130],
      chateau: [110, 80, 250, 160],
      village: [10, 130, 80, 168],
      prairie: [40, 205, 440, 245]
    }
  }
});

test("Aetheria de jour n'est pas un monde gris", async () => {
  const { rendreScene } = await import("./histoire-rendu.mjs");
  const { surface } = await rendreScene(PLANS.jour.scene, PLANS.jour.temps);
  const neutre = partNeutre(surface);
  assert.ok(
    neutre < 0.16,
    `${(neutre * 100).toFixed(1)} % de l'image est quasi neutre : Aetheria ` +
      `redevient une ville grise. Le monde doit être beau AVANT que les dieux ` +
      `ne le détruisent, sans quoi la désaturation de la guerre ne raconte rien.`
  );
});

test("les plans se distinguent en niveaux de gris", async () => {
  // LE TEST DE VALEUR. Une image dont on retire la couleur doit encore laisser
  // lire ciel, montagnes, château, village et premier plan. Séparer les plans
  // par la seule TEINTE ne suffit pas : à luminance égale, ils refusionnent dès
  // qu'on plisse les yeux, sur un petit écran ou pour un daltonien.
  //
  // Le seuil est volontairement modeste (8 niveaux sur 255) : il ne réclame pas
  // un contraste spectaculaire, seulement qu'aucun couple de plans voisins ne
  // retombe sur la même valeur, comme c'était le cas avec 159 / 155 / 152 pour
  // montagnes / château / village.
  const ECART_MINIMAL = 8;
  const { rendreScene } = await import("./histoire-rendu.mjs");
  for (const [nom, plan] of Object.entries(PLANS)) {
    const { surface } = await rendreScene(plan.scene, plan.temps);
    const valeurs = {};
    for (const [zone, boite] of Object.entries(plan.zones)) {
      valeurs[zone] = mesurerZone(surface, boite).lum;
    }
    const noms = Object.keys(valeurs);
    for (let i = 0; i < noms.length; i += 1) {
      for (let j = i + 1; j < noms.length; j += 1) {
        const ecart = Math.abs(valeurs[noms[i]] - valeurs[noms[j]]);
        assert.ok(
          ecart >= ECART_MINIMAL,
          `${nom} : « ${noms[i]} » (${valeurs[noms[i]].toFixed(1)}) et ` +
            `« ${noms[j]} » (${valeurs[noms[j]].toFixed(1)}) ont la même valeur ` +
            `(écart ${ecart.toFixed(1)}). En niveaux de gris, ces deux plans ` +
            `fusionnent. Si la composition a bougé, corrige aussi les zones de ` +
            `PLANS dans ce fichier.`
        );
      }
    }
  }
});

test("le château est la masse la plus claire du décor", async () => {
  // Le point focal doit se détacher de tout ce qui n'est pas le ciel. Le ciel
  // est exclu : il est lumineux par nature et ne concurrence aucun volume.
  const { rendreScene } = await import("./histoire-rendu.mjs");
  const { surface } = await rendreScene(PLANS.nuit.scene, PLANS.nuit.temps);
  const zones = PLANS.nuit.zones;
  const chateau = mesurerZone(surface, zones.chateau).lum;
  for (const zone of ["montagnes", "village", "prairie"]) {
    const autre = mesurerZone(surface, zones[zone]).lum;
    assert.ok(
      chateau > autre,
      `de nuit, « ${zone} » (${autre.toFixed(1)}) est plus clair que le château ` +
        `(${chateau.toFixed(1)}) : le regard n'a plus de point focal.`
    );
  }
});

test("la nuit n'est pas un filtre violet posé sur le jour", async () => {
  // Une nuit obtenue en teintant l'image entière en violet perd les couleurs
  // LOCALES : les toits cessent d'être rouges, l'herbe cesse d'être verte, et
  // tout converge vers la même teinte. On vérifie donc que chaque matière garde
  // sa dominante, refroidie mais reconnaissable — et que les fenêtres, elles,
  // restent CHAUDES : c'est ce contraste chaud/froid qui fait une belle nuit.
  const { rendreScene } = await import("./histoire-rendu.mjs");
  const { surface } = await rendreScene(PLANS.nuit.scene, PLANS.nuit.temps);

  const prairie = mesurerZone(surface, PLANS.nuit.zones.prairie);
  assert.ok(
    prairie.v > prairie.r && prairie.v > prairie.b,
    `l'herbe nocturne n'est plus verte (r=${prairie.r.toFixed(0)}, ` +
      `v=${prairie.v.toFixed(0)}, b=${prairie.b.toFixed(0)}) : la nuit a été ` +
      `obtenue en recolorant le monde au lieu de lui donner ses vraies ` +
      `couleurs nocturnes.`
  );

  const ciel = mesurerZone(surface, PLANS.nuit.zones.ciel);
  assert.ok(
    ciel.b > ciel.r + 12,
    `le ciel nocturne n'est pas bleu (r=${ciel.r.toFixed(0)}, ` +
      `b=${ciel.b.toFixed(0)}) : une nuit vire au violet dès que le rouge ` +
      `rattrape le bleu.`
  );

  // Au moins un point franchement chaud doit exister : une fenêtre, une torche.
  let chaud = 0;
  for (let i = 0; i < surface.data.length; i += 4) {
    const r = surface.data[i];
    const v = surface.data[i + 1];
    const b = surface.data[i + 2];
    if (r > 170 && r > b + 60 && v > b) chaud += 1;
  }
  assert.ok(
    chaud > 40,
    `seulement ${chaud} pixels chauds dans toute la nuit : sans fenêtres ni ` +
      `torches, il ne reste aucun contraste chaud/froid et la scène s'éteint.`
  );
});

test("une réplique ne s'affiche jamais entière avant de s'écrire", () => {
  // LE DÉFAUT QUE CE TEST PROTÈGE. `etatDialogue` accepte un drapeau
  // « forcer la réplique complète » — c'est lui qui sert quand le joueur
  // clique pour accélérer. Le moteur le lisait AVANT d'avoir constaté le
  // changement de réplique : le drapeau appartenait donc encore à la réplique
  // PRÉCÉDENTE, qui venait de se terminer. Résultat, chaque nouvelle réplique
  // s'affichait en entier pendant une image, puis retombait à un caractère et
  // se remettait à s'écrire — une trentaine de clignotements sur le prologue.
  //
  // Les autres vérifications appelaient `etatDialogue` sans drapeau et ne
  // pouvaient donc pas voir le défaut : celle-ci REJOUE l'enchaînement réel du
  // moteur, drapeau compris, image par image.
  let clignotements = 0;
  const exemples = [];
  for (const scene of PROLOGUE.scenes) {
    let indexReplique = -1;
    let repliqueComplete = false;
    for (let image = 0; image * (1 / 60) <= dureeSceneEffective(scene); image += 1) {
      const t = image / 60;
      const etat = etatDialogue(scene, t, false);
      const index = etat?.index ?? -1;
      const changement = index !== indexReplique;
      if (changement) {
        indexReplique = index;
        repliqueComplete = false;
      }
      if (index < 0) continue;
      if (etat.complete) repliqueComplete = true;
      const visible = repliqueComplete ? etat.replique.texte : etat.texte;
      // Une réplique qui apparaît d'un bloc à l'image même de son entrée n'a
      // pas eu le temps de s'écrire.
      if (changement && visible.length === etat.replique.texte.length && visible.length > 4) {
        clignotements += 1;
        if (exemples.length < 3) exemples.push(`${scene.id} à ${t.toFixed(2)}s`);
      }
    }
  }
  assert.equal(
    clignotements, 0,
    `${clignotements} réplique(s) s'affichent en entier dès leur première image ` +
      `(${exemples.join(", ")}) : la machine à écrire est court-circuitée par le ` +
      `drapeau de la réplique précédente.`
  );

  // La boucle ci-dessus REJOUE l'enchaînement du moteur ; elle ne l'observe
  // pas. Elle cesserait donc de protéger quoi que ce soit si le moteur, lui,
  // reprenait l'ordre fautif. On vérifie donc aussi la source : l'état du
  // dialogue doit être demandé sans forçage, le drapeau n'étant applicable
  // qu'une fois l'index de réplique remis à jour.
  const moteur = fs.readFileSync(path.join(__dirname, "..", "histoire.js"), "utf8");
  assert.match(
    moteur, /etatDialogue\(scene, this\.tempsScene, false\)/,
    "histoire.js doit appeler etatDialogue sans forçage : le drapeau lu trop " +
      "tôt appartient encore à la réplique précédente"
  );
  assert.doesNotMatch(
    moteur, /etatDialogue\([^)]*this\.repliqueComplete/,
    "histoire.js repasse `this.repliqueComplete` à etatDialogue avant d'avoir " +
      "constaté le changement de réplique : le clignotement va revenir"
  );
});

test("le cadre de la cinématique garde son format 16/9", () => {
  // LE DÉFAUT QUE CE TEST PROTÈGE. Une règle destinée au téléphone en paysage
  // — « le format prioritaire du jeu » — forçait le cadre à occuper exactement
  // la fenêtre : `width: 100vw` et `height: 100dvh`. Sur un écran de
  // 844 × 390, soit 2,16/1, la scène 16/9 sortait 22 % trop large. Le château
  // était déformé, et surtout les pixels devenaient rectangulaires, ce qui
  // annule `image-rendering: crisp-edges` et donne une trame irrégulière.
  //
  // Rien dans le code ne signale une telle déformation : elle ne se voit qu'en
  // mesurant le rapport du canvas affiché. D'où cette vérification.
  const css = fs.readFileSync(path.join(__dirname, "..", "histoire.css"), "utf8");
  // Corps de chaque bloc `.story-frame { ... }`, où qu'il soit déclaré.
  const blocs = [...css.matchAll(/\.story-frame\s*\{([^}]*)\}/g)].map((t) => t[1]);
  assert.ok(blocs.length > 0, ".story-frame n'est plus déclaré");
  for (const bloc of blocs) {
    const largeurPleine = /width\s*:\s*100(?:vw|%|dvw)\s*;/.test(bloc);
    const hauteurPleine = /height\s*:\s*100(?:vh|dvh|%)\s*;/.test(bloc);
    assert.ok(
      !(largeurPleine && hauteurPleine),
      "un bloc .story-frame impose à la fois toute la largeur et toute la " +
        "hauteur de la fenêtre : le canvas 480 × 270 est alors étiré sur les " +
        "écrans qui ne sont pas en 16/9, et les pixels cessent d'être carrés. " +
        "Passer par min(100vw, 100dvh * 16 / 9) et laisser .story centrer."
    );
  }
});

test("aucun sprite n'emploie de caractère hors palette", () => {
  // LE DÉFAUT QUE CE TEST PROTÈGE. `drawSprite` ignore silencieusement toute
  // clé absente de la palette : `if (!couleur) continue`. Une coquille — une
  // ESPACE tapée à la place d'un `c` ou d'un `3` — ne lève rien, ne s'affiche
  // nulle part dans la console, et laisse simplement un pixel manquant au
  // milieu du dessin. C'était le cas de deux sprites : le toit et le mur de
  // TAVERNE étaient percés d'un trou d'un pixel chacun.
  //
  // Le test « sprites rectangulaires » ne pouvait pas le voir : une espace
  // compte dans la longueur de la ligne, donc la grille restait bien
  // rectangulaire.
  const autorises = new Set(Object.keys(PALETTE));
  const fautes = [];
  for (const [nom, sprite] of Object.entries(SPRITES)) {
    if (!sprite?.lignes) continue;
    const inconnus = new Set();
    for (const ligne of sprite.lignes) {
      for (const caractere of ligne) {
        if (!autorises.has(caractere)) inconnus.add(caractere);
      }
    }
    if (inconnus.size) {
      fautes.push(`${nom} : ${[...inconnus].map((c) => JSON.stringify(c)).join(", ")}`);
    }
  }
  assert.deepEqual(
    fautes, [],
    `caractères hors palette (le pixel est sauté sans erreur) — ${fautes.join(" | ")}`
  );
});

test("aucune scène ne pose une couleur invalide", () => {
  // LE DÉFAUT QUE CE TEST PROTÈGE. `ctx.fillStyle = undefined` n'est pas une
  // erreur en canvas : l'affectation est simplement IGNORÉE, et le dessin
  // sort avec la dernière couleur posée. C'est arrivé sur toute la cité
  // assiégée de la scène de guerre : `citePriseAuPiege` passait des
  // littéraux hexadécimaux à `drawCity`, qui faisait encore `PALETTE[teinte]`
  // — soit `undefined` pour « #47434e ». Quarante-six mille affectations
  // muettes par passe, et une ville peinte dans la couleur d'autre chose.
  //
  // La règle est donc : toute couleur reçue d'un appelant passe par `teint()`.
  const invalides = new Map();
  const sonde = {
    globalAlpha: 1, _fill: "#000",
    set fillStyle(v) {
      const s = String(v);
      if (!/^#[0-9a-f]{3,8}$/i.test(s) && !/^rgba?\(/i.test(s) && s !== "transparent") {
        invalides.set(s, (invalides.get(s) || 0) + 1);
      }
      this._fill = v;
    },
    get fillStyle() { return this._fill; },
    fillRect() {}, drawImage() {}, clearRect() {}, save() {}, restore() {},
    translate() {}, scale() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, arc() {}, stroke() {}, fill() {}, clip() {}, rect() {},
    fillText() {}, strokeText() {}, setTransform() {}, resetTransform() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 0 }),
    getImageData: (x, y, l, h) => ({ data: new Uint8ClampedArray(l * h * 4), width: l, height: h }),
    putImageData() {}
  };
  const par = new ParticleField(180);
  for (const scene of PROLOGUE.scenes) {
    for (let t = 0; t <= dureeSceneEffective(scene); t += 0.25) {
      scene.dessiner(sonde, {
        t, k: Math.min(1, t / scene.duree), dt: 1 / 60, W: 480, H: 270,
        par, reduit: false, sfx: () => {}, shake: () => {}
      });
    }
  }
  assert.deepEqual(
    [...invalides.keys()], [],
    `couleurs que le canvas refusera silencieusement : ${
      [...invalides].map(([c, n]) => `${JSON.stringify(c)} ×${n}`).join(", ")
    } — passer la couleur par teint()`
  );
});
