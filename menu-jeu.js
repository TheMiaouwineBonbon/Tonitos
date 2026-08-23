// =====================================================================
// Spellaho - Menu en partie
// ---------------------------------------------------------------------
// Le menu de pause : reprendre, options audio, liste des cartes, quitter.
// Il se superpose a la table sans jamais toucher au moteur : `game.js`
// garde la responsabilite d'arreter une partie, et ce module se contente
// de lui demander par le meme bouton que l'interface historique.
//
// Trois principes tiennent tout le fichier :
//   - un seul niveau d'overlay actif a la fois, empile explicitement,
//     pour que Echap et « Retour » ferment toujours le bon ;
//   - la table est rendue *inerte* quand le menu est ouvert, pas
//     seulement recouverte : un clic ne peut pas la traverser, et le
//     clavier ne peut pas aller s'y perdre ;
//   - l'IA et les minuteries continuent de tourner normalement. Les
//     suspendre demanderait de rejouer l'enchainement au reveil, et
//     c'est exactement le genre de reprise qui laisse des tours
//     fantomes derriere elle.
// =====================================================================
import { monterCollection, urlSvg } from "./collection.js?v=20260823-ulgod-musique-1";
import {
  fullscreenAvailable,
  getPref,
  getVolume,
  isFullscreen,
  playUi,
  setPref,
  setVolume,
  toggleFullscreen,
  VOLUME_BUSES
} from "./reglages.js?v=20260823-ulgod-musique-1";

// Niveaux empiles du menu. L'ordre compte : `Echap` et « Retour »
// depilent toujours le dernier entre.
const NIVEAUX = ["menu", "options", "cartes", "zoom", "confirmation"];

const el = {};
let pile = [];
let collection = null;
let partieEnCours = false;

// =====================================================================
// Amorcage
// =====================================================================

function capter() {
  el.racine = document.querySelector("#game-menu");
  if (!el.racine) return false;
  el.bouton = document.querySelector("#game-menu-open");
  el.shell = document.querySelector(".app-shell");
  el.vues = [...el.racine.querySelectorAll("[data-vue]")];
  el.zoom = document.querySelector("#game-menu-zoom");
  el.zoomImg = document.querySelector("#game-menu-zoom-img");
  el.zoomLegende = document.querySelector("#game-menu-zoom-caption");
  el.grille = document.querySelector("#game-menu-cards");
  el.recherche = document.querySelector("#game-menu-search");
  el.familles = document.querySelector("#game-menu-families");
  el.types = document.querySelector("#game-menu-kinds");
  el.compteur = document.querySelector("#game-menu-count");
  el.vide = document.querySelector("#game-menu-empty");
  return true;
}

function demarrer() {
  if (!capter()) return;
  construireOptions();
  brancher();
  collection = monterCollection({
    grille: el.grille,
    recherche: el.recherche,
    familles: el.familles,
    types: el.types,
    compteur: el.compteur,
    vide: el.vide,
    surClicCarte: ouvrirZoom
  });
  // Le bouton n'existe que pendant une partie : le moteur nous dit quand.
  document.addEventListener("spellaho:partie", () => setPartieEnCours(true));
  document.addEventListener("spellaho:menu", () => {
    setPartieEnCours(false);
    fermerTout();
  });
  setPartieEnCours(document.body.classList.contains("game-running"));
}

function setPartieEnCours(actif) {
  partieEnCours = Boolean(actif);
  document.body.classList.toggle("partie-en-cours", partieEnCours);
}

// =====================================================================
// Pile d'overlays
// =====================================================================

function niveauCourant() {
  return pile[pile.length - 1] || null;
}

function empiler(niveau) {
  if (!NIVEAUX.includes(niveau)) return;
  if (pile.includes(niveau)) {
    // Deja ouvert : on remonte jusqu'a lui plutot que de l'empiler deux fois.
    pile = pile.slice(0, pile.indexOf(niveau) + 1);
  } else {
    pile.push(niveau);
  }
  appliquerPile();
}

function depiler() {
  if (pile.length === 0) return;
  pile.pop();
  appliquerPile();
  playUi("ui.menuClose");
}

function fermerTout() {
  if (pile.length === 0) return;
  pile = [];
  appliquerPile();
}

function appliquerPile() {
  const ouvert = pile.length > 0;
  el.racine.hidden = !ouvert;
  document.body.classList.toggle("game-menu-open", ouvert);
  // La table devient inerte : plus aucun clic, plus aucun `Tab`. C'est ce
  // qui garantit qu'aucune carte ne part et qu'aucune attaque ne se
  // declenche pendant que le menu est ouvert.
  if (el.shell) el.shell.inert = ouvert;

  const courant = niveauCourant();
  for (const vue of el.vues) {
    const actif = vue.dataset.vue === courant;
    vue.hidden = !actif;
    vue.inert = !actif;
  }
  if (el.zoom) {
    el.zoom.hidden = courant !== "zoom";
    // La source est liberee quand l'apercu se ferme : une carte plein
    // ecran reste sinon decodee en memoire pour rien.
    if (courant !== "zoom") el.zoomImg?.removeAttribute("data");
  }
  if (ouvert) {
    const vue = el.vues.find((v) => v.dataset.vue === courant);
    vue?.querySelector("button, input, [tabindex]")?.focus();
  } else {
    el.bouton?.focus();
  }
}

// =====================================================================
// Actions
// =====================================================================

function ouvrirMenu() {
  if (!partieEnCours) return;
  // Les fenetres du moteur se referment d'abord : deux systemes de
  // fenetres empiles l'un sur l'autre laisseraient une fiche de carte
  // orpheline derriere le menu, et « Echap » ne saurait plus laquelle
  // fermer. On passe par leurs propres boutons, pas par leur code.
  for (const selecteur of ["#card-modal-close", "#pile-modal-close"]) {
    const bouton = document.querySelector(selecteur);
    if (bouton && bouton.closest("[hidden]") === null) bouton.click();
  }
  playUi("ui.menuOpen");
  empiler("menu");
}

function reprendre() {
  playUi("ui.menuClose");
  fermerTout();
}

async function ouvrirCartes() {
  playUi("ui.panel");
  empiler("cartes");
  // Le premier passage construit la grille ; les suivants la reaffichent
  // telle quelle, filtres compris.
  await collection?.ouvrir();
}

function ouvrirZoom(carte) {
  if (!el.zoom || !el.zoomImg) return;
  // Même URL que la vignette : le SVG est déjà dans le cache du
  // navigateur, l'agrandissement est instantané et ne retélécharge rien.
  el.zoomImg.data = urlSvg(carte);
  el.zoomImg.setAttribute("aria-label", carte.name);
  el.zoomLegende.textContent = [carte.name, carte.subtitle].filter(Boolean).join(" — ");
  playUi("ui.panel");
  empiler("zoom");
}

function demanderSortie() {
  playUi("ui.panel");
  empiler("confirmation");
}

// Le bouton « Quitter » de la confirmation porte l'id `#new-game` : c'est
// le bouton d'arret de partie du moteur, auquel `game.js` a deja branche
// `openStartMenu()`. Il purge les minuteries, coupe le reseau, remet le
// gameplay en pause et rouvre l'accueil, puis emet `spellaho:menu` — que
// ce module ecoute pour refermer son overlay. Aucun nettoyage n'est
// duplique ici, et il n'existe qu'un seul chemin de sortie de partie.

// =====================================================================
// Options
// =====================================================================

const ETIQUETTES_VOLUME = { master: "Volume général", music: "Musique", sfx: "Effets sonores" };

function construireOptions() {
  for (const bus of VOLUME_BUSES) {
    const curseur = document.querySelector(`#gm-vol-${bus}`);
    const sortie = document.querySelector(`#gm-vol-${bus}-out`);
    const coupe = document.querySelector(`#gm-mute-${bus}`);
    if (!curseur) continue;
    // Volume retenu avant une coupure, pour que le bouton la rende.
    let avantCoupure = getVolume(bus) || 60;

    const refleter = () => {
      const valeur = getVolume(bus);
      curseur.value = String(valeur);
      if (sortie) sortie.textContent = `${valeur} %`;
      if (coupe) {
        const muet = valeur === 0;
        coupe.setAttribute("aria-pressed", String(muet));
        coupe.textContent = muet ? "Activer" : "Couper";
        coupe.setAttribute("aria-label", `${muet ? "Activer" : "Couper"} : ${ETIQUETTES_VOLUME[bus] || bus}`);
      }
    };

    curseur.addEventListener("input", () => {
      setVolume(bus, curseur.value);
      if (Number(curseur.value) > 0) avantCoupure = Number(curseur.value);
      refleter();
    });
    // Un bip par pixel pendant le glissement serait insupportable :
    // le retour sonore attend le relachement.
    curseur.addEventListener("change", () => playUi("ui.click"));
    coupe?.addEventListener("click", () => {
      const valeur = getVolume(bus);
      if (valeur > 0) avantCoupure = valeur;
      setVolume(bus, valeur > 0 ? 0 : avantCoupure);
      playUi("ui.click");
      refleter();
    });
    refleter();
  }

  const sonsUi = document.querySelector("#gm-ui-sounds");
  if (sonsUi) {
    sonsUi.checked = getPref("sonsInterface");
    sonsUi.addEventListener("change", () => setPref("sonsInterface", sonsUi.checked));
  }

  segment("#gm-animations", [
    { valeur: "completes", nom: "Complètes" },
    { valeur: "reduites", nom: "Réduites" },
    { valeur: "aucune", nom: "Aucune" }
  ], "animations");

  segment("#gm-qualite", [
    { valeur: "auto", nom: "Auto" },
    { valeur: "haute", nom: "Haute" },
    { valeur: "basse", nom: "Basse" }
  ], "qualite");

  const pleinEcran = document.querySelector("#gm-fullscreen");
  if (pleinEcran) {
    const refleter = () => {
      pleinEcran.disabled = !fullscreenAvailable();
      pleinEcran.textContent = isFullscreen() ? "Quitter le plein écran" : "Plein écran";
    };
    refleter();
    pleinEcran.addEventListener("click", async () => {
      playUi("ui.click");
      await toggleFullscreen();
      refleter();
    });
    document.addEventListener("fullscreenchange", refleter);
  }
}

function segment(selecteur, choix, cle) {
  const hote = document.querySelector(selecteur);
  if (!hote) return;
  const refleter = () => {
    for (const bouton of hote.children) {
      bouton.setAttribute("aria-pressed", String(bouton.dataset.valeur === getPref(cle)));
    }
  };
  hote.replaceChildren(...choix.map(({ valeur, nom }) => {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.dataset.valeur = valeur;
    bouton.textContent = nom;
    bouton.addEventListener("click", () => {
      setPref(cle, valeur);
      playUi("ui.click");
      refleter();
    });
    return bouton;
  }));
  refleter();
}

// =====================================================================
// Branchements
// =====================================================================

function brancher() {
  el.bouton?.addEventListener("click", ouvrirMenu);

  for (const bouton of el.racine.querySelectorAll("[data-action]")) {
    bouton.addEventListener("click", () => {
      switch (bouton.dataset.action) {
        case "reprendre": reprendre(); break;
        case "options": playUi("ui.panel"); empiler("options"); break;
        case "cartes": ouvrirCartes(); break;
        case "quitter": demanderSortie(); break;
        case "retour": depiler(); break;
        default: break;
      }
    });
    bouton.addEventListener("pointerenter", () => playUi("ui.hover"));
  }

  // Le fond ne referme que le niveau du dessus, jamais tout le menu :
  // un clic à côté d'un aperçu de carte doit revenir à la liste, pas
  // renvoyer brutalement à la partie.
  for (const fond of el.racine.querySelectorAll("[data-fermer-niveau]")) {
    fond.addEventListener("click", depiler);
  }

  // Échap en capture : le menu est le niveau le plus haut de la page, il
  // doit décider avant les gestionnaires de `game.js` (fiche de carte,
  // visionneuse de pile), sinon les deux se marcheraient dessus.
  window.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "Escape") return;
    if (pile.length > 0) {
      evenement.stopPropagation();
      evenement.preventDefault();
      depiler();
      return;
    }
    if (!partieEnCours || !peutOuvrirAuClavier()) return;
    evenement.stopPropagation();
    evenement.preventDefault();
    ouvrirMenu();
  }, { capture: true });
}

// Échap n'ouvre le menu que si aucune autre fenêtre du jeu n'attend une
// réponse : sinon il volerait la fermeture de la fiche de carte, de la
// visionneuse de pile, du passage de main ou de l'écran de fin.
function peutOuvrirAuClavier() {
  return ["#card-modal", "#pile-modal", "#game-over", "#turn-handoff", "#start-menu", "#home"]
    .every((selecteur) => document.querySelector(selecteur)?.hidden !== false);
}

// =====================================================================
// Demarrage — en fin de fichier, apres toutes les declarations.
// =====================================================================
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", demarrer, { once: true });
} else {
  demarrer();
}
