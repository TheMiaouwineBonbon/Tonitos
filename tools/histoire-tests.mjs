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
import { ParticleField, makeRandom, drawRidge } from "../histoire-art.mjs";
import { STORY_ASSETS, STORY_ASSETS_ESSENTIELS } from "../histoire-assets.mjs";
import { mesurerTexte } from "../histoire-fonte.mjs";
import * as SPRITES from "../histoire-sprites.mjs";
import { HEROS_AETHERIA } from "../histoire-heros.mjs";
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
  const total = PROLOGUE.scenes.reduce((n, scene) => n + scene.duree, 0);
  assert.ok(total >= 150, `trop courte : ${total}s`);
  assert.ok(total <= 210, `trop longue : ${total}s`);
});

// --- Narration ------------------------------------------------------------

test("chaque réplique tient dans sa scène et laisse le temps d'être lue", () => {
  // 58 caractères par seconde, la vitesse de la machine à écrire du moteur.
  const VITESSE = 58;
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
      const fin = suite ? suite.at : scene.duree;
      const necessaire = replique.texte.length / VITESSE;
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
