// Moteur de cinématique de Spellaho.
//
// Il ne connaît AUCUNE scène : il déroule le tableau que lui donne
// `histoire-scenes.mjs`. Ajouter un chapitre ne demande donc pas d'y toucher.
//
// Principe de fonctionnement : la cinématique est pilotée par le TEMPS, pas
// par une chaîne de `setTimeout`. Une seule horloge avance, et tout — l'image,
// la réplique affichée, la musique, les bruitages — se déduit de sa valeur.
// C'est ce qui rend « passer », « rejouer » et « quitter » sûrs : il n'y a
// qu'une variable à remettre à zéro, jamais une dizaine de minuteries à
// retrouver.
//
// Une seule boucle `requestAnimationFrame`, un seul canvas, un seul champ de
// particules recyclé. À l'arrêt, tout est relâché.

import { ParticleField, PALETTE, clearLayerCache, makeRandom } from "./histoire-art.mjs?v=20260824-aetheria-5";
import { clearSkyCache } from "./histoire-ciel.mjs?v=20260824-aetheria-5";
import { CHAPITRES } from "./histoire-scenes.mjs?v=20260824-aetheria-5";
import { prechargerHistoire, storyAssetsStats } from "./histoire-assets.mjs?v=20260824-aetheria-5";
import {
  dureeChapitreEffective,
  dureeSceneEffective,
  etatDialogue
} from "./histoire-timeline.mjs?v=20260824-aetheria-5";
import { sound, music } from "./audio.js?v=20260824-aetheria-5";

const LARGEUR = 480;
const HAUTEUR = 270;
// Durée du fondu au noir entre deux scènes. Assez court pour ne pas casser le
// rythme, assez long pour que la coupe ne soit pas sèche.
const TRANSITION = 0.55;

export class Cinematique {
  constructor(racine, options = {}) {
    this.racine = racine;
    this.chapitre = options.chapitre || CHAPITRES[0];
    this.onFin = options.onFin || (() => {});
    this.onQuitter = options.onQuitter || (() => {});

    this.canvas = racine.querySelector("[data-story-canvas]");
    this.canvas.width = LARGEUR;
    this.canvas.height = HAUTEUR;
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    // Sans cette ligne, l'agrandissement lisse les pixels et tout le travail
    // de pixel art part en flou.
    this.ctx.imageSmoothingEnabled = false;

    this.boiteDialogue = racine.querySelector("[data-story-dialogue]");
    this.texteDialogue = racine.querySelector("[data-story-line]");
    this.boutonPasser = racine.querySelector("[data-story-skip]");
    this.finPanneau = racine.querySelector("[data-story-end]");
    this.hud = racine.querySelector("[data-story-hud]");
    this.barreProgression = racine.querySelector("[data-story-progress]");
    this.compteurScene = racine.querySelector("[data-story-scene]");

    this.particules = new ParticleField(180);
    this.frame = 0;
    this.enCours = false;
    const paramsDiagnostic = new URLSearchParams(globalThis.location?.search || "");
    this.debugActif = options.debug === true || paramsDiagnostic.has("storyDebug");
    const vitesseDemandee = Number(options.vitesse ?? paramsDiagnostic.get("storySpeed") ?? 1);
    this.vitesse = [0.25, 0.5, 1].includes(vitesseDemandee) ? vitesseDemandee : 1;
    this.debugPanneau = null;

    // Réduction des animations : on respecte le réglage système, comme le
    // reste du jeu. La cinématique reste lisible, elle perd juste ses
    // secousses et ses particules.
    this.reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

    this.gererPointeur = this.gererPointeur.bind(this);
    this.gererClavier = this.gererClavier.bind(this);
    this.gererVisibilite = this.gererVisibilite.bind(this);
    this.boucle = this.boucle.bind(this);

    this.reinitialiser();

    // Point de diagnostic, dans la lignée de SpellahoDebug et SpellahoEffects :
    // il rend la cinématique observable depuis la console et depuis les
    // vérifications automatisées, sans quoi on ne pourrait affirmer ni qu'une
    // scène se dessine, ni qu'un arrêt libère réellement tout.
    globalThis.SpellahoHistoire = Object.freeze({
      stats: () => this.stats(),
      scenes: () => this.chapitre.scenes.map((scene) => scene.id),
      aller: (index) => this.allerAScene(index),
      apercu: (index, temps) => this.apercu(index, temps),
      debug: (actif = true) => this.reglerDebug(actif),
      vitesse: (facteur = 1) => this.reglerVitesse(facteur),
      arreter: () => this.arreter({ silencieux: true })
    });
  }

  reinitialiser() {
    this.indexScene = 0;
    this.tempsScene = 0;
    this.tempsTotal = 0;
    this.dernierInstant = 0;
    this.secousse = 0;
    this.sfxJoues = new Set();
    this.musiqueCourante = null;
    this.indexReplique = -1;
    this.repliqueComplete = false;
    this.termine = false;
    this.particules.clear();
    if (this.texteDialogue) this.texteDialogue.textContent = "";
  }

  get scene() {
    return this.chapitre.scenes[this.indexScene] || null;
  }

  // --- Cycle de vie -------------------------------------------------------

  demarrer() {
    if (this.enCours) this.arreter({ silencieux: true });
    this.reinitialiser();
    this.racine.hidden = false;
    this.finPanneau.hidden = true;
    if (this.hud) this.hud.hidden = false;
    this.boutonPasser.hidden = false;
    this.boiteDialogue.hidden = true;
    this.enCours = true;
    this.dernierInstant = performance.now();

    // Les écouteurs sont posés au démarrage et retirés à l'arrêt : rejouer
    // dix fois n'en accumule jamais deux.
    this.canvas.addEventListener("pointerdown", this.gererPointeur);
    window.addEventListener("keydown", this.gererClavier);
    document.addEventListener("visibilitychange", this.gererVisibilite);

    this.appliquerMusique();
    this.frame = requestAnimationFrame(this.boucle);
  }

  // Arrêt complet : boucle, écouteurs, audio, particules, canvas. Rien ne
  // doit survivre en arrière-plan — c'est la garantie qui permet d'enchaîner
  // les lectures sans dérive.
  arreter({ silencieux = false } = {}) {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.enCours = false;
    this.canvas.removeEventListener("pointerdown", this.gererPointeur);
    window.removeEventListener("keydown", this.gererClavier);
    document.removeEventListener("visibilitychange", this.gererVisibilite);
    this.particules.clear();
    this.sfxJoues.clear();
    this.musiqueCourante = null;
    if (this.debugPanneau) this.debugPanneau.hidden = true;
    this.boiteDialogue.hidden = true;
    // Une musique d'Histoire et un bruitage long ne doivent jamais survivre
    // à Passer, Retour ou Rejouer. `play()` annule le fondu si une nouvelle
    // lecture démarre immédiatement.
    music.stop({ fondu: true });
    sound.stop();
    clearLayerCache();
    if (!silencieux) {
      // Retour au menu : les couches hors écran du décor ne servent plus.
      clearLayerCache();
      clearSkyCache();
      // On rend la main à l'ambiance du menu, sans couper net.
      music.play("menu", { force: true });
    }
  }

  detruire() {
    this.arreter({ silencieux: true });
    this.debugPanneau?.remove();
    this.debugPanneau = null;
    this.ctx.clearRect(0, 0, LARGEUR, HAUTEUR);
    clearLayerCache();
    clearSkyCache();
  }

  // --- Contrôles ----------------------------------------------------------

  gererPointeur(event) {
    event.preventDefault();
    this.avancerDialogue();
  }

  gererClavier(event) {
    if (!this.enCours && !this.termine) return;
    if (event.key === "Escape") {
      event.preventDefault();
      this.quitter();
      return;
    }
    if (this.termine) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      this.avancerDialogue();
    }
  }

  // Un onglet mis en arrière-plan ne doit pas rattraper trois minutes d'un
  // coup au retour : on met simplement l'horloge en pause.
  gererVisibilite() {
    if (document.hidden) {
      if (this.frame) cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else if (this.enCours && !this.frame) {
      this.dernierInstant = performance.now();
      this.frame = requestAnimationFrame(this.boucle);
    }
  }

  // Un clic pendant la frappe affiche la réplique entière ; le suivant
  // rejoint la prochaine. La scène continue de jouer : on accélère Rena sans
  // amputer les images qui donnent du sens à son texte.
  avancerDialogue() {
    if (!this.repliqueComplete) {
      this.repliqueComplete = true;
      return;
    }
    // Un second geste rejoint la réplique suivante sans couper la scène : le
    // joueur accélère la narration, mais conserve le mouvement qui l'accompagne.
    const suivante = this.scene?.dialogues?.[this.indexReplique + 1];
    if (suivante) {
      this.tempsScene = Math.max(this.tempsScene, suivante.at);
      this.indexReplique = -1;
    }
  }

  passer() {
    sound.play("ui.click");
    this.arreter({ silencieux: true });
    this.afficherFin();
  }

  quitter() {
    this.arreter();
    this.onQuitter();
  }

  afficherFin() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.canvas.removeEventListener("pointerdown", this.gererPointeur);
    window.removeEventListener("keydown", this.gererClavier);
    document.removeEventListener("visibilitychange", this.gererVisibilite);
    this.particules.clear();
    this.sfxJoues.clear();
    music.stop({ fondu: true });
    sound.stop();
    this.termine = true;
    this.enCours = false;
    this.boutonPasser.hidden = true;
    this.boiteDialogue.hidden = true;
    if (this.hud) this.hud.hidden = true;
    this.finPanneau.hidden = false;
    // Le focus part sur le premier bouton : la navigation clavier continue.
    this.finPanneau.querySelector("button")?.focus();
    this.onFin();
  }

  // --- Musique et bruitages ----------------------------------------------

  // Chaque scène peut demander une ambiance. On ne relance que si elle change,
  // sinon la piste redémarrerait à chaque frame.
  appliquerMusique() {
    const voulue = this.scene?.musique;
    if (!voulue || voulue === this.musiqueCourante) return;
    this.musiqueCourante = voulue;
    music.play(voulue, { force: true });
  }

  // Un bruitage ne se déclenche qu'une fois par scène et par clé : la
  // fonction de dessin peut l'appeler à chaque frame sans précaution.
  jouerSfx(cle) {
    if (this.sfxJoues.has(cle)) return;
    this.sfxJoues.add(cle);
    // `sound.play` renvoie false sur un nom inconnu, sans lever : les clés
    // « famille.index » retombent donc naturellement sur la famille, et une
    // scène peut varier ses appels sans qu'on ait à déclarer chaque variante.
    if (!sound.play(cle)) sound.play(cle.replace(/\.\d+$/, ""));
  }

  demanderSecousse(force) {
    if (this.reduit) return;
    this.secousse = Math.max(this.secousse, force);
  }

  // --- Boucle -------------------------------------------------------------

  boucle(instant) {
    if (!this.enCours) return;
    // Le delta est borné : après une pause système, un bond de plusieurs
    // secondes ferait sauter des répliques entières.
    const dtReel = Math.min(0.05, (instant - this.dernierInstant) / 1000);
    const dt = dtReel * this.vitesse;
    this.dernierInstant = instant;

    this.tempsScene += dt;
    this.tempsTotal += dt;

    const scene = this.scene;
    if (!scene) {
      this.afficherFin();
      return;
    }

    // Fin de scène : on passe à la suivante, ou on termine.
    const dureeScene = dureeSceneEffective(scene);
    if (this.tempsScene >= dureeScene) {
      this.indexScene += 1;
      this.tempsScene = 0;
      this.sfxJoues.clear();
      this.indexReplique = -1;
      this.repliqueComplete = false;
      if (this.indexScene >= this.chapitre.scenes.length) {
        this.afficherFin();
        return;
      }
      this.appliquerMusique();
    }

    this.dessiner(dt);
    this.majDialogue();
    this.majProgression();
    this.majDebug();

    this.frame = requestAnimationFrame(this.boucle);
  }

  dessiner(dt) {
    const ctx = this.ctx;
    const scene = this.scene;

    ctx.save();
    // Secousse de caméra : elle s'amortit toute seule, et se traduit par une
    // translation entière — un décalage fractionnaire flouterait les pixels.
    if (this.secousse > 0.05) {
      const rnd = makeRandom((((Math.floor(this.tempsScene * 60) + 1) * 2654435761) ^ this.indexScene) >>> 0);
      const dx = Math.round((rnd() - 0.5) * this.secousse * 2);
      const dy = Math.round((rnd() - 0.5) * this.secousse * 2);
      ctx.translate(dx, dy);
      this.secousse *= 0.86;
    } else {
      this.secousse = 0;
    }

    // Le fond est toujours repeint : pas de traînée d'une frame à l'autre.
    ctx.fillStyle = PALETTE["0"];
    ctx.fillRect(-8, -8, LARGEUR + 16, HAUTEUR + 16);

    const contexte = {
      t: this.tempsScene,
      k: Math.min(1, this.tempsScene / dureeSceneEffective(scene)),
      dt,
      W: LARGEUR,
      H: HAUTEUR,
      par: this.particules,
      reduit: this.reduit,
      sfx: (cle) => this.jouerSfx(cle),
      shake: (force) => this.demanderSecousse(force)
    };

    scene.dessiner(ctx, contexte);

    if (!this.reduit) {
      this.particules.update(dt);
      this.particules.draw(ctx);
    }

    ctx.restore();

    // Fondu d'entrée et de sortie de scène, par-dessus tout le reste.
    const entree = Math.min(1, this.tempsScene / TRANSITION);
    const sortie = Math.min(1, (dureeSceneEffective(scene) - this.tempsScene) / TRANSITION);
    const voile = 1 - Math.min(entree, sortie);
    if (voile > 0.01) {
      ctx.globalAlpha = voile;
      ctx.fillStyle = PALETTE["0"];
      ctx.fillRect(0, 0, LARGEUR, HAUTEUR);
      ctx.globalAlpha = 1;
    }
  }

  // --- Sous-titres --------------------------------------------------------
  // Le texte est du DOM, pas du canvas : il reste net à toute taille d'écran,
  // sélectionnable par un lecteur d'écran, et lisible sans le son.
  majDialogue() {
    const scene = this.scene;
    if (!scene) return;

    // L'état est demandé SANS forçage : `repliqueComplete` appartient encore à
    // la réplique précédente tant que le changement d'index n'a pas été
    // constaté. Le lui passer ici affichait la nouvelle réplique ENTIÈRE
    // pendant une image — puis elle rétrécissait à un caractère et se remettait
    // à s'écrire. Le clignotement se produisait à chaque changement de
    // réplique, une trentaine de fois sur l'ensemble du prologue.
    const etat = etatDialogue(scene, this.tempsScene, false);
    const index = etat?.index ?? -1;

    if (index !== this.indexReplique) {
      this.indexReplique = index;
      this.repliqueComplete = false;
      if (index >= 0) sound.play("histoire.voix");
    }

    if (index < 0) {
      this.boiteDialogue.hidden = true;
      return;
    }

    const replique = etat.replique;
    // L'AVANCEMENT DE LA FRAPPE SE DÉDUIT DU TEMPS DE SCÈNE, et de rien
    // d'autre. Il partait auparavant de l'instant où la boucle avait
    // *remarqué* que la réplique changeait : sur un saut de temps — aperçu,
    // reprise après un onglet en arrière-plan, changement de scène — cet
    // instant valait le temps courant, l'écoulé tombait à zéro, et la boîte
    // s'affichait VIDE sous le nom de Rena. C'est le défaut qu'on voyait sur
    // presque toutes les captures.
    if (etat.complete) this.repliqueComplete = true;

    this.boiteDialogue.hidden = false;
    // Le forçage — clic ou Entrée pour accélérer — ne s'applique qu'une fois
    // l'index à jour, donc jamais à la réplique précédente.
    const visible = this.repliqueComplete ? replique.texte : etat.texte;
    // On n'écrit que si le texte a changé : sinon on repeint le DOM soixante
    // fois par seconde pour rien.
    if (this.texteDialogue.textContent !== visible) {
      this.texteDialogue.textContent = visible;
    }
    this.boiteDialogue.dataset.complet = String(this.repliqueComplete);
  }

  majProgression() {
    const avant = this.chapitre.scenes
      .slice(0, this.indexScene)
      .reduce((total, scene) => total + dureeSceneEffective(scene), 0);
    const total = dureeChapitre(this.chapitre);
    const progression = total > 0 ? Math.min(1, (avant + this.tempsScene) / total) : 0;
    if (this.barreProgression) {
      this.barreProgression.style.transform = `scaleX(${progression})`;
    }
    if (this.compteurScene) {
      this.compteurScene.textContent = `${this.indexScene + 1} / ${this.chapitre.scenes.length}`;
    }
  }

  // Rend UNE image, à une scène et un instant donnés, sans lancer la boucle.
  // Les scènes étant déterministes, c'est exactement ce que le joueur verrait
  // à cet instant. Indispensable pour vérifier les quatorze scènes : attendre
  // trois minutes et demie à chaque contrôle ne serait pas tenable, et la
  // boucle se met en pause dès que l'onglet passe en arrière-plan.
  apercu(index, temps = 0) {
    const cible = Math.max(0, Math.min(this.chapitre.scenes.length - 1, index));
    this.indexScene = cible;
    this.tempsScene = Math.max(0, temps);
    this.particules.clear();
    this.dessiner(1 / 60);
    this.majDialogue();
    this.majProgression();
    this.majDebug();
    return { scene: this.scene?.id || null, temps: this.tempsScene };
  }

  // Saut direct à une scène. Sert au diagnostic et aux vérifications
  // automatisées : contrôler les quatorze scènes en attendant trois minutes
  // et demie ne serait pas tenable.
  allerAScene(index) {
    const cible = Math.max(0, Math.min(this.chapitre.scenes.length - 1, index));
    this.indexScene = cible;
    this.tempsScene = 0;
    this.sfxJoues.clear();
    this.indexReplique = -1;
    this.repliqueComplete = false;
    this.particules.clear();
    this.appliquerMusique();
    return this.scene?.id || null;
  }

  // --- Mode storyDebug ---------------------------------------------------
  // Ce panneau n'existe que sur demande (`?storyDebug=1` ou console). Il est
  // volontairement en DOM et non dans le canvas : aucune capture normale ne
  // peut donc embarquer accidentellement un cadre de débogage dans le monde.
  reglerDebug(actif = true) {
    this.debugActif = Boolean(actif);
    this.majDebug();
    return this.debugActif;
  }

  reglerVitesse(facteur = 1) {
    const valeur = Number(facteur);
    if (![0.25, 0.5, 1].includes(valeur)) return this.vitesse;
    this.vitesse = valeur;
    this.majDebug();
    return this.vitesse;
  }

  majDebug() {
    if (!this.debugActif) {
      if (this.debugPanneau) this.debugPanneau.hidden = true;
      return;
    }
    if (!this.debugPanneau) {
      const panneau = document.createElement("pre");
      panneau.dataset.storyDebug = "";
      panneau.setAttribute("aria-hidden", "true");
      Object.assign(panneau.style, {
        position: "absolute", left: "10px", top: "52px", zIndex: "9",
        margin: "0", padding: "7px 9px", pointerEvents: "none",
        color: "#e8f0ff", background: "rgba(7,4,11,.86)",
        border: "1px solid #9b5de5", font: "11px/1.35 monospace",
        whiteSpace: "pre"
      });
      this.racine.appendChild(panneau);
      this.debugPanneau = panneau;
    }
    this.debugPanneau.hidden = false;
    this.debugPanneau.textContent = [
      `scene       ${this.indexScene + 1}/${this.chapitre.scenes.length} ${this.scene?.id || "—"}`,
      `sceneTime   ${this.tempsScene.toFixed(3)} s`,
      `clock       1 RAF · x${this.vitesse}`,
      "camera      pilotée par la scène / Monde",
      "space       WORLD → SCREEN",
      "layers      CIEL · LOINTAIN · PROCHE · SOL · PERSONNAGES · EFFETS · HUD",
      `bounds      [0,0]–[${LARGEUR},${HAUTEUR}]`
    ].join("\n");
  }

  // --- Diagnostic ---------------------------------------------------------
  // Lu par les tests : permet d'affirmer qu'aucune boucle, minuterie ni
  // particule ne survit à un arrêt.
  stats() {
    return {
      enCours: this.enCours,
      termine: this.termine,
      scene: this.scene?.id || null,
      indexScene: this.indexScene,
      tempsScene: Math.round(this.tempsScene * 100) / 100,
      tempsTotal: Math.round(this.tempsTotal * 10) / 10,
      indexReplique: this.indexReplique,
      texteDialogue: this.texteDialogue?.textContent || "",
      repliqueComplete: this.repliqueComplete,
      vitesse: this.vitesse,
      debug: this.debugActif,
      frame: this.frame,
      particules: this.particules.actives,
      assets: storyAssetsStats()
    };
  }
}

export function dureeChapitre(chapitre = CHAPITRES[0]) {
  return dureeChapitreEffective(chapitre);
}

export { CHAPITRES };
export { prechargerHistoire };
