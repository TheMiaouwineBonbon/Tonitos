// =====================================================================
// Spellaho - Ecran d'accueil
// ---------------------------------------------------------------------
// Hub d'entree du jeu : navigation entre les sections, panneaux Decks,
// Collection, Comment jouer, Parametres et Credits, decor anime et
// transitions vers la table.
//
// Ce module ne connait rien du moteur de partie. Il dialogue avec
// `game.js` par deux evenements de document, et par le formulaire de
// lancement historique (#start-menu) qu'il pilote comme une vue parmi
// les autres :
//   - `spellaho:menu`   -> le moteur a quitte la table, on remonte au hub
//   - `spellaho:partie` -> une partie demarre, le hub s'efface et se tait
// Sans ce decouplage, le menu et le moteur finiraient par s'appeler l'un
// l'autre et aucune des deux moities ne serait testable seule.
// =====================================================================
import { chargerCatalogue, echapper, monterCollection, TEINTES, urlSvg } from "./collection.js?v=20260823-ulgod-musique-1";
import {
  DECKS,
  PLAYABLE_DECKS,
  getDeckComposition,
  isDeckPlayable
} from "./decks.mjs?v=20260823-ulgod-musique-1";
import {
  changerAvatar,
  compteConnecte,
  demanderPersistance,
  etatDuStockage,
  exporterSauvegarde,
  importerSauvegarde,
  nomDeFichierSauvegarde,
  connecter,
  deconnecter,
  inscrire,
  renommer,
  stockageDisponible
} from "./comptes.js?v=20260823-sauvegarde-2";
import { getAccount, getActiveAccountId, getGrade, getLevelProgress } from "./progression.js?v=20260823-visual-1";
import { GAME_VERSION } from "./version.mjs?v=20260823-ulgod-musique-1";
import {
  applyPrefs,
  effectiveAnimations,
  effectiveQuality,
  fullscreenAvailable,
  getPref,
  getVolume,
  isFullscreen,
  playUi,
  resetPrefs,
  setPref,
  setVolume,
  toggleFullscreen,
  VOLUME_BUSES
} from "./reglages.js?v=20260823-ulgod-musique-1";

const SECTIONS = ["hub", "play", "compte", "histoire", "decks", "collection", "rules", "settings", "credits"];

// Modes proposes par l'ecran « Nouvelle partie ». Les identifiants sont
// exactement ceux qu'attend le `select` du formulaire de lancement : le
// hub choisit, `game.js` demarre, personne ne traduit entre les deux.
// Glyphes monochromes uniquement : un emoji en presentation couleur
// (U+1F465, U+1F310…) impose sa propre palette et refuse la teinte doree
// des autres icones, ce qui faisait tache dans la rangee.
const MODES = [
  { id: "pve", icone: "⚔", nom: "Contre l'IA", detail: "Duel solo. L'adversaire joue tout seul." },
  { id: "pvp", icone: "⇄", nom: "2 joueurs · local", detail: "À deux sur le même écran, main masquée entre les tours." },
  { id: "online", icone: "≋", nom: "2 joueurs · en ligne", detail: "Chacun son appareil, réunis par un code à quatre chiffres." }
];
// Le hub est la seule section qu'on ne restaure pas : rouvrir le jeu sur
// un panneau de reglages serait deroutant. Seules les vraies destinations
// de consultation sont memorisees.
const SECTIONS_RESTAURABLES = ["histoire", "decks", "collection", "rules"];


const el = {};
let sectionCourante = "hub";
let hubVisible = false;
let catalogue = null;
let chargementCatalogue = null;

// =====================================================================
// Amorcage
// =====================================================================

function capter() {
  el.home = document.querySelector("#home");
  if (!el.home) return false;
  el.startMenu = document.querySelector("#start-menu");
  el.curtain = document.querySelector("#home-curtain");
  el.play = document.querySelector("#home-play");
  el.startGame = document.querySelector("#start-game");
  el.profile = document.querySelector("#home-profile");
  el.profileName = document.querySelector("#home-profile-name");
  el.profileLevel = document.querySelector("#home-profile-level");
  el.profileGrade = document.querySelector("#home-profile-grade");
  el.profileXp = document.querySelector("#home-profile-xp-fill");
  el.version = document.querySelector("#home-version");
  el.chapitres = document.querySelector("#home-chapitres");
  el.panels = [...document.querySelectorAll(".home-panel")];
  el.deckGrid = document.querySelector("#home-deck-grid");
  el.deckHint = document.querySelector("#home-tile-deck-hint");
  el.collectionHint = document.querySelector("#home-tile-collection-hint");
  el.collectionGrid = document.querySelector("#home-collection-grid");
  el.collectionCount = document.querySelector("#home-collection-count");
  el.collectionEmpty = document.querySelector("#home-collection-empty");
  el.collectionSearch = document.querySelector("#home-collection-search");
  el.collectionFamilies = document.querySelector("#home-collection-families");
  el.collectionKinds = document.querySelector("#home-collection-kinds");
  el.creditsStats = document.querySelector("#home-credits-stats");
  el.zoom = document.querySelector("#home-card-zoom");
  el.zoomImg = document.querySelector("#home-card-zoom-img");
  el.zoomCaption = document.querySelector("#home-card-zoom-caption");
  el.canvas = document.querySelector("#home-particles");
  el.playerDeckSelect = document.querySelector("#player-deck-select");
  el.modeSelect = document.querySelector("#mode-select");
  el.roomCodeInput = document.querySelector("#room-code-input");
  el.modes = document.querySelector("#home-modes");
  el.setupDeck = document.querySelector("#home-setup-deck");
  el.setupOnline = document.querySelector("#home-setup-online");
  el.setupStatus = document.querySelector("#home-setup-status");
  el.roomCode = document.querySelector("#home-room-code");
  el.launch = document.querySelector("#home-launch");
  el.advanced = document.querySelector("#home-advanced");
  el.reprendre = document.querySelector("#home-reprendre");
  el.reprendreDetail = document.querySelector("#home-reprendre-detail");
  return true;
}

function demarrer() {
  if (!capter()) return;
  applyPrefs();
  if (el.version) el.version.textContent = `Spellaho ${GAME_VERSION}`;
  construireDecks();
  construireModes();
  construireReglages();
  brancherCompte();
  brancherSauvegarde();
  brancherEvenements();
  rafraichirProfil();
  montrerHub({ animer: true });
  suivreChargementDuJeu();
  particules.installer(el.canvas);
}

// Le bouton « Jouer » ne doit pas mentir : tant que `game.js` n'a pas fini
// de charger le catalogue, il reste éteint, comme le bouton de lancement
// du formulaire dont il reflète l'état.
function suivreChargementDuJeu() {
  if (!el.startGame || !el.play) return;
  const refleter = () => {
    const pret = !el.startGame.disabled;
    el.play.disabled = !pret;
    el.play.classList.toggle("is-loading", !pret);
    if (el.launch) el.launch.disabled = !pret;
    if (pret) marquerDeckActif();
  };
  refleter();
  new MutationObserver(refleter).observe(el.startGame, { attributes: true, attributeFilter: ["disabled"] });
}

// =====================================================================
// Navigation
// =====================================================================

function montrerHub({ animer = false } = {}) {
  if (!el.home) return;
  el.home.hidden = false;
  hubVisible = true;
  document.body.classList.add("home-open");
  // Le formulaire de lancement vit sous le hub : le rendre inerte evite
  // qu'un `Tab` aveugle n'aille se perdre dans des champs invisibles.
  verrouillerFormulaire(true);
  allerA(sectionRestaurable(), { animer, silencieux: true });
  rafraichirProfil();
  particules.reprendre();
}

function cacherHub() {
  if (!el.home) return;
  el.home.hidden = true;
  hubVisible = false;
  document.body.classList.remove("home-open");
  particules.suspendre();
}

function verrouillerFormulaire(verrouille) {
  if (!el.startMenu) return;
  el.startMenu.inert = verrouille;
  // `inert` n'est pas encore universel : la garde ARIA fait le relais pour
  // les lecteurs d'ecran des navigateurs qui l'ignorent.
  el.startMenu.setAttribute("aria-hidden", String(verrouille));
}

function sectionRestaurable() {
  const memorisee = getPref("derniereSection");
  return SECTIONS_RESTAURABLES.includes(memorisee) ? memorisee : "hub";
}

function allerA(section, { animer = true, silencieux = false } = {}) {
  if (!SECTIONS.includes(section)) section = "hub";
  sectionCourante = section;
  el.home.dataset.section = section;
  for (const panneau of el.panels) {
    const actif = panneau.dataset.panel === section;
    panneau.hidden = !actif;
    // Un panneau ferme ne doit plus etre atteignable au clavier.
    panneau.inert = !actif;
    if (actif && animer) {
      panneau.classList.remove("is-entering");
      // Forcer un reflow relance l'animation meme si la classe vient
      // d'etre retiree dans le meme lot de travail.
      void panneau.offsetWidth;
      panneau.classList.add("is-entering");
    }
  }
  setPref("derniereSection", section);
  if (!silencieux) playUi(section === "hub" ? "ui.menuClose" : "ui.panel");
  if (section === "compte") rafraichirCompte();
  if (section === "collection") ouvrirCollection();
  if (section === "credits") remplirCredits();
  if (section === "histoire") remplirHistoire();
  // Chaque panneau reprend la lecture en haut, et le premier element
  // actionnable prend le focus : la navigation clavier reste continue.
  const panneau = el.panels.find((p) => p.dataset.panel === section);
  if (panneau) {
    panneau.scrollTop = 0;
    if (!silencieux) panneau.querySelector("[data-home-back]")?.focus();
  }
  if (section === "hub" && !silencieux) el.play?.focus();
}

function brancherEvenements() {
  for (const bouton of document.querySelectorAll("[data-goto]")) {
    bouton.addEventListener("click", () => allerA(bouton.dataset.goto));
    bouton.addEventListener("pointerenter", () => playUi("ui.hover"));
  }
  for (const bouton of document.querySelectorAll("[data-home-back]")) {
    bouton.addEventListener("click", () => allerA("hub"));
  }
  el.play?.addEventListener("click", () => ouvrirPreparation());
  el.play?.addEventListener("pointerenter", () => playUi("ui.hover"));
  el.profile?.addEventListener("click", () => allerA("compte"));
  el.launch?.addEventListener("click", () => lancerLaPartie());
  el.advanced?.addEventListener("click", () => ouvrirFormulaireComplet());
  // Le mode peut aussi changer depuis le formulaire complet : l'écran de
  // préparation se resynchronise plutôt que de tenir son propre état.
  el.modeSelect?.addEventListener("change", () => rafraichirPreparation());
  el.roomCode?.addEventListener("input", () => {
    if (el.setupStatus) el.setupStatus.textContent = "";
  });

  // Echap remonte d'un cran : aperçu de carte, puis panneau, puis rien.
  document.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "Escape" || !hubVisible) return;
    if (el.zoom && !el.zoom.hidden) { fermerZoom(); return; }
    if (sectionCourante !== "hub") allerA("hub");
  });

  // Le bouton « retour » du navigateur ferme le panneau ouvert au lieu de
  // quitter la page : c'est le geste attendu sur telephone.
  window.addEventListener("popstate", () => {
    if (hubVisible && sectionCourante !== "hub") allerA("hub");
  });

  // Le moteur previent le hub, jamais l'inverse.
  document.addEventListener("spellaho:menu", () => {
    ouvrirRideau();
    montrerHub();
  });
  document.addEventListener("spellaho:partie", () => {
    cacherHub();
    verrouillerFormulaire(false);
    ouvrirRideau();
  });
  // « Nouvelle partie » depuis l'écran de fin : le moteur a déjà tout arrêté
  // et rouvert le menu, on saute directement à la sélection de decks.
  document.addEventListener("spellaho:choisir-partie", () => allerA("play"));

  // Une partie interrompue attend : on la propose au-dessus de tout le
  // reste, sans jamais la reprendre d'autorité — le joueur peut vouloir
  // en commencer une autre.
  document.addEventListener("spellaho:reprise-possible", (evenement) => {
    proposerReprise(evenement.detail || {});
  });

  // On DEMANDE la reprise au moteur, on ne l'importe pas. Un `import()`
  // avec une clé de cache différente de celle du chargement initial crée
  // une SECONDE instance de `game.js` : deux états, deux plateaux, deux
  // IA. C'est exactement ce que le dialogue par événements évite.
  el.reprendre?.addEventListener("click", () => {
    playUi("ui.launch");
    document.dispatchEvent(new CustomEvent("spellaho:demander-reprise"));
  });

  // Le moteur répond quand la sauvegarde s'avère inexploitable : on retire
  // la promesse plutôt que de laisser un bouton qui ne fait rien.
  document.addEventListener("spellaho:reprise-impossible", () => {
    if (el.reprendre) el.reprendre.hidden = true;
    playUi("ui.reject");
  });

  el.startGame?.addEventListener("click", () => {
    playUi("ui.launch");
    fermerRideau();
  });

  // Retour au hub depuis le formulaire de lancement.
  document.querySelector("#start-back-home")?.addEventListener("click", () => {
    playUi("ui.menuClose");
    montrerHub();
  });

  el.collectionSearch?.addEventListener("input", () => rendreCollection());
  el.zoom?.querySelector(".home-card-zoom-backdrop")?.addEventListener("click", fermerZoom);
}

// « Jouer » n'envoie plus dans la partie d'un seul clic : il ouvre l'écran
// de préparation. Le disque central s'allume le temps de la transition,
// pour que le geste ait une conséquence visible avant le changement d'écran.
function ouvrirPreparation() {
  playUi("ui.panel");
  el.play?.classList.add("is-activating");
  el.play?.addEventListener("animationend", () => el.play.classList.remove("is-activating"), { once: true });
  allerA("play");
}

// Le formulaire complet, pour ce que l'écran de préparation ne couvre pas :
// profils, portraits, noms, adversaire local.
function ouvrirFormulaireComplet() {
  playUi("ui.menuOpen");
  cacherHub();
  verrouillerFormulaire(false);
  // Le formulaire peut avoir ete referme par le moteur : on le rouvre.
  if (el.startMenu) el.startMenu.hidden = false;
  document.body.classList.add("menu-open");
  el.startGame?.focus();
}

// =====================================================================
// Écran « Nouvelle partie »
// ---------------------------------------------------------------------
// Ce panneau ne démarre aucune partie lui-même : il renseigne le
// formulaire historique puis clique son bouton. Tout le code de
// lancement — profils, salons, decks — reste à un seul endroit.
// =====================================================================

function modeCourant() {
  const valeur = el.modeSelect?.value;
  return MODES.some((mode) => mode.id === valeur) ? valeur : "pve";
}

function construireModes() {
  if (!el.modes) return;
  el.modes.replaceChildren(...MODES.map((mode) => {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "home-mode";
    bouton.dataset.mode = mode.id;
    bouton.setAttribute("role", "radio");
    bouton.innerHTML = `
      <span class="home-mode-icon" aria-hidden="true">${mode.icone}</span>
      <strong class="home-mode-name">${echapper(mode.nom)}</strong>
      <span class="home-mode-detail">${echapper(mode.detail)}</span>
    `;
    bouton.addEventListener("click", () => choisirMode(mode.id));
    bouton.addEventListener("pointerenter", () => playUi("ui.hover"));
    return bouton;
  }));
  if (el.roomCode && el.roomCodeInput) el.roomCode.value = el.roomCodeInput.value || "1234";
  rafraichirPreparation();
}

function choisirMode(id) {
  if (el.modeSelect) {
    el.modeSelect.value = id;
    // `game.js` recalcule tout son résumé de menu sur cet événement.
    el.modeSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }
  playUi("ui.click");
  rafraichirPreparation();
}

function rafraichirPreparation() {
  const mode = modeCourant();
  for (const bouton of el.modes?.children || []) {
    const actif = bouton.dataset.mode === mode;
    bouton.setAttribute("aria-checked", String(actif));
    bouton.classList.toggle("is-selected", actif);
  }
  if (el.setupOnline) el.setupOnline.hidden = mode !== "online";
  rendreDeckDePreparation();
  if (el.setupStatus) {
    el.setupStatus.textContent = mode === "online"
      ? "Donne le code à ton adversaire : vous devez saisir le même."
      : "";
  }
}

function rendreDeckDePreparation() {
  if (!el.setupDeck) return;
  const deck = PLAYABLE_DECKS.find((d) => d.id === deckActif()) || PLAYABLE_DECKS[0];
  if (!deck) return;
  const pastilles = deck.colors
    .map((couleur) => `<span class="home-deck-color" style="--teinte:${TEINTES[couleur] || "#999"}" title="${echapper(couleur)}"></span>`)
    .join("");
  el.setupDeck.innerHTML = `
    <div class="home-setup-deck-colors" aria-hidden="true">${pastilles}</div>
    <div class="home-setup-deck-copy">
      <strong>${echapper(deck.shortName)}</strong>
      <span>${echapper(deck.colors.join(" / "))} · ${echapper(majuscule(deck.theme))}</span>
    </div>
    <button class="home-deck-view" type="button" data-changer-deck>Changer</button>
  `;
  el.setupDeck.querySelector("[data-changer-deck]").addEventListener("click", () => {
    playUi("ui.click");
    allerA("decks");
  });
}

function lancerLaPartie() {
  if (!el.startGame || el.startGame.disabled) return;
  if (modeCourant() === "online" && el.roomCode && el.roomCodeInput) {
    const code = el.roomCode.value.trim();
    if (!/^\d{4}$/.test(code)) {
      if (el.setupStatus) el.setupStatus.textContent = "Le code doit compter exactement quatre chiffres.";
      el.roomCode.focus();
      playUi("ui.reject");
      return;
    }
    el.roomCodeInput.value = code;
  }
  // Le clic sur le bouton du formulaire est le seul chemin de démarrage :
  // il porte déjà la demande de plein écran, la validation et le réseau.
  el.startGame.click();
}

// =====================================================================
// Rideau de transition
// =====================================================================

function dureeRideau() {
  return effectiveAnimations() === "aucune" ? 0 : 1;
}

function fermerRideau() {
  if (!el.curtain || !dureeRideau()) return;
  el.curtain.classList.remove("is-opening");
  el.curtain.classList.add("is-closing");
}

function ouvrirRideau() {
  if (!el.curtain) return;
  el.curtain.classList.remove("is-closing");
  if (!dureeRideau()) return;
  el.curtain.classList.add("is-opening");
  el.curtain.addEventListener("animationend", () => {
    el.curtain.classList.remove("is-opening");
  }, { once: true });
}

// =====================================================================
// Profil
// =====================================================================

function rafraichirProfil() {
  if (!el.profileName) return;
  const compte = getAccount(getActiveAccountId());
  if (!compte) {
    el.profileName.textContent = "Invité";
    el.profileLevel.textContent = "Crée un profil pour gagner de l'XP";
    el.profileXp.style.width = "0%";
    el.profileGrade.src = `./${encodeURI(getGrade(1).image)}`;
    return;
  }
  const progression = getLevelProgress(compte.xp);
  const grade = getGrade(progression.level);
  el.profileName.textContent = compte.name;
  el.profileLevel.textContent = `Niveau ${progression.level} · ${grade.name}`;
  el.profileXp.style.width = `${progression.percent}%`;
  el.profileGrade.src = `./${encodeURI(grade.image)}`;
  el.profileGrade.alt = grade.name;
}

// =====================================================================
// Panneau « Mon compte »
// ---------------------------------------------------------------------
// Deux vues dans le même panneau : invité (connexion / inscription) et
// connecté (identité, statistiques, déconnexion). `comptes.js` détient la
// logique ; ici on ne fait que la présenter et rendre compte des erreurs.
// =====================================================================

function capterCompte() {
  el.compte = {
    invite: document.querySelector("#compte-invite"),
    connecte: document.querySelector("#compte-connecte"),
    sousTitre: document.querySelector("#home-compte-sous-titre"),
    ongletConnexion: document.querySelector("#compte-onglet-connexion"),
    ongletInscription: document.querySelector("#compte-onglet-inscription"),
    formConnexion: document.querySelector("#compte-form-connexion"),
    formInscription: document.querySelector("#compte-form-inscription"),
    erreurConnexion: document.querySelector("#compte-connexion-erreur"),
    erreurInscription: document.querySelector("#compte-inscription-erreur"),
    nom: document.querySelector("#compte-nom"),
    email: document.querySelector("#compte-email"),
    niveau: document.querySelector("#compte-niveau"),
    xp: document.querySelector("#compte-xp"),
    grade: document.querySelector("#compte-grade"),
    stats: document.querySelector("#compte-stats"),
    renommer: document.querySelector("#compte-renommer"),
    erreurRenommer: document.querySelector("#compte-renommer-erreur")
  };
}

function afficherErreur(noeud, message) {
  if (!noeud) return;
  noeud.textContent = message || "";
  noeud.hidden = !message;
}

function choisirOnglet(onglet) {
  const c = el.compte;
  if (!c?.ongletConnexion) return;
  const connexion = onglet !== "inscription";
  c.ongletConnexion.setAttribute("aria-selected", String(connexion));
  c.ongletInscription.setAttribute("aria-selected", String(!connexion));
  c.formConnexion.hidden = !connexion;
  c.formInscription.hidden = connexion;
  afficherErreur(c.erreurConnexion, "");
  afficherErreur(c.erreurInscription, "");
  playUi("ui.click");
}

// Le bouton d'un formulaire annonce son travail : une dérivation PBKDF2
// prend une fraction de seconde, assez pour qu'un clic sans retour donne
// l'impression que rien ne s'est passé.
async function pendantEnvoi(bouton, libelle, action) {
  if (!bouton) return action();
  const initial = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = libelle;
  try {
    return await action();
  } finally {
    bouton.disabled = false;
    bouton.textContent = initial;
  }
}

function rafraichirCompte() {
  capterCompte();
  const c = el.compte;
  if (!c?.invite) return;

  const session = compteConnecte();
  c.invite.hidden = Boolean(session);
  c.connecte.hidden = !session;

  if (!session) {
    if (c.sousTitre) {
      c.sousTitre.textContent = stockageDisponible()
        ? "Crée ton compte pour conserver ton XP, ton niveau et tes statistiques."
        : "Navigation privée : aucun compte ne peut être conservé sur cet appareil.";
    }
    return;
  }

  const profil = session.profil;
  const progression = getLevelProgress(profil.xp);
  const grade = getGrade(progression.level);
  if (c.sousTitre) c.sousTitre.textContent = "Ta progression est conservée sur cet appareil.";
  c.nom.textContent = profil.name;
  c.email.textContent = session.email;
  c.niveau.textContent = `Niveau ${progression.level} · ${grade.name}`;
  c.xp.style.width = `${progression.percent}%`;
  c.grade.src = `./${encodeURI(grade.image)}`;
  c.grade.alt = grade.name;
  if (c.renommer) c.renommer.value = profil.name;

  c.stats.innerHTML = [
    ["Parties", profil.matches],
    ["Victoires", profil.wins],
    ["Défaites", profil.losses],
    ["Égalités", profil.draws]
  ].map(([nom, valeur]) => `<div><dt>${nom}</dt><dd>${valeur}</dd></div>`).join("");
}

function brancherCompte() {
  capterCompte();
  const c = el.compte;
  if (!c?.formConnexion) return;

  c.ongletConnexion?.addEventListener("click", () => choisirOnglet("connexion"));
  c.ongletInscription?.addEventListener("click", () => choisirOnglet("inscription"));

  c.formConnexion.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    afficherErreur(c.erreurConnexion, "");
    const bouton = c.formConnexion.querySelector("[type=submit]");
    const resultat = await pendantEnvoi(bouton, "Connexion…", () => connecter({
      email: document.querySelector("#compte-connexion-email").value,
      motDePasse: document.querySelector("#compte-connexion-mdp").value
    }));
    if (!resultat.ok) {
      afficherErreur(c.erreurConnexion, resultat.erreur);
      playUi("ui.reject");
      return;
    }
    document.querySelector("#compte-connexion-mdp").value = "";
    playUi("ui.panel");
    apresChangementDeCompte();
  });

  c.formInscription.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    afficherErreur(c.erreurInscription, "");
    const bouton = c.formInscription.querySelector("[type=submit]");
    const resultat = await pendantEnvoi(bouton, "Création…", () => inscrire({
      identifiant: document.querySelector("#compte-inscription-id").value,
      email: document.querySelector("#compte-inscription-email").value,
      motDePasse: document.querySelector("#compte-inscription-mdp").value,
      confirmation: document.querySelector("#compte-inscription-mdp2").value,
      // Le portrait retenu dans le formulaire de lancement sert de départ.
      avatar: document.querySelector("#player-avatar-select")?.value || ""
    }));
    if (!resultat.ok) {
      afficherErreur(c.erreurInscription, resultat.erreur);
      document.querySelector(`#compte-inscription-${{
        identifiant: "id", email: "email", motDePasse: "mdp", confirmation: "mdp2"
      }[resultat.champ] || "id"}`)?.focus();
      playUi("ui.reject");
      return;
    }
    for (const champ of ["mdp", "mdp2"]) document.querySelector(`#compte-inscription-${champ}`).value = "";
    playUi("ui.panel");
    apresChangementDeCompte();
  });

  document.querySelector("#compte-deconnexion")?.addEventListener("click", () => {
    deconnecter();
    playUi("ui.menuClose");
    choisirOnglet("connexion");
    apresChangementDeCompte();
  });

  document.querySelector("#compte-renommer-valider")?.addEventListener("click", () => {
    const resultat = renommer(c.renommer.value);
    afficherErreur(c.erreurRenommer, resultat.ok ? "" : resultat.erreur);
    if (!resultat.ok) { playUi("ui.reject"); return; }
    playUi("ui.click");
    apresChangementDeCompte();
  });

  document.querySelector("#compte-sans-inscription")?.addEventListener("click", () => {
    playUi("ui.click");
    allerA("play");
  });

  document.querySelector("#home-compte-ouvrir")?.addEventListener("click", () => allerA("compte"));
}

// Un changement de compte se répercute partout : la carte de profil du
// hub, le nom porté sur le tapis, et le formulaire de lancement qui reste
// la source du nom joué.
function apresChangementDeCompte() {
  const session = compteConnecte();
  const nom = session?.profil?.name || "";
  const champNom = document.querySelector("#player-name-input");
  if (champNom && nom) {
    champNom.value = nom;
    champNom.dispatchEvent(new Event("input", { bubbles: true }));
  }
  // Le portrait choisi au compte suit le joueur sur le tapis.
  const avatar = session?.profil?.avatar;
  const selectAvatar = document.querySelector("#player-avatar-select");
  if (avatar && selectAvatar && [...selectAvatar.options].some((o) => o.value === avatar)) {
    selectAvatar.value = avatar;
    selectAvatar.dispatchEvent(new Event("change", { bubbles: true }));
  }
  rafraichirCompte();
  rafraichirProfil();
}

// =====================================================================
// Panneau « Mes decks »
// =====================================================================

function deckActif() {
  // Le `select` du formulaire reste la source de verite du deck joue :
  // le hub l'affiche et le modifie, il ne tient pas un second etat.
  const selected = el.playerDeckSelect?.value;
  if (isDeckPlayable(selected)) return selected;
  const memorise = getPref("deckJoueur");
  return isDeckPlayable(memorise) ? memorise : PLAYABLE_DECKS[0]?.id || "";
}

function construireDecks() {
  if (!el.deckGrid) return;
  if (el.deckHint) {
    const verrouilles = DECKS.length - PLAYABLE_DECKS.length;
    el.deckHint.textContent = `${PLAYABLE_DECKS.length} decks jouables · ${verrouilles} à remanier`;
  }
  el.deckGrid.replaceChildren(...DECKS.map(carteDeDeck));
  // Un deck memorise a la session precedente est reapplique au formulaire
  // des que celui-ci existe.
  const memorise = getPref("deckJoueur");
  if (memorise && el.playerDeckSelect) {
    const existe = isDeckPlayable(memorise)
      && [...el.playerDeckSelect.options].some((option) => option.value === memorise && !option.disabled);
    if (existe) el.playerDeckSelect.value = memorise;
  }
  marquerDeckActif();
}

function carteDeDeck(deck) {
  const article = document.createElement("article");
  article.className = "home-deck";
  const jouable = isDeckPlayable(deck);
  article.classList.toggle("is-locked", !jouable);
  article.dataset.deck = deck.id;
  article.style.setProperty("--deck-a", teinteSombre(deck.colors[0]));

  const pastilles = deck.colors
    .map((couleur) => `<span class="home-deck-color" style="--teinte:${TEINTES[couleur] || "#999"}" title="${couleur}"></span>`)
    .join("");

  article.innerHTML = `
    <div class="home-deck-colors" aria-hidden="true">${pastilles}</div>
    <p class="home-deck-pair">${echapper(deck.colors.join(" / "))}</p>
    <h3>${echapper(deck.shortName)}</h3>
    <p class="home-deck-theme">${echapper(majuscule(deck.theme))}</p>
    ${jouable ? "" : '<span class="home-deck-lock">À remanier</span>'}
    <ul class="home-deck-stats" data-stats></ul>
    <div class="home-deck-actions">
      <button class="home-deck-pick" type="button" data-pick ${jouable ? "" : "disabled"}>${jouable ? "Sélectionner" : "Deck verrouillé"}</button>
      <button class="home-deck-view" type="button" data-view>Voir les cartes</button>
    </div>
  `;

  // La composition demande le catalogue : elle arrive donc en differe,
  // sans retarder l'affichage de la liste.
  chargerCatalogue().then((donnees) => {
    if (!donnees) return;
    const composition = getDeckComposition(deck, donnees);
    article.querySelector("[data-stats]").innerHTML = [
      ["Terrains", composition.lands],
      ["Créatures", composition.creatures],
      ["Sorts", composition.spells]
    ].map(([nom, valeur]) => `<li>${nom} <strong>${valeur}</strong></li>`).join("");
  }).catch(() => {});

  if (jouable) article.querySelector("[data-pick]").addEventListener("click", () => choisirDeck(deck.id));
  article.querySelector("[data-view]").addEventListener("click", async () => {
    playUi("ui.click");
    // La collection filtrée sur les deux couleurs du deck : le joueur voit
    // de quoi il dispose sans quitter l'accueil. Les filtres appartiennent
    // au navigateur de cartes, qui doit d'abord être construit — sinon
    // l'appel porterait dans le vide et le panneau s'ouvrirait tel quel.
    await ouvrirCollection();
    collection?.appliquerFiltres({ familles: deck.colors });
    allerA("collection");
  });
  return article;
}

function choisirDeck(id) {
  if (!isDeckPlayable(id)) return;
  if (el.playerDeckSelect) {
    el.playerDeckSelect.value = id;
    // `game.js` recalcule son resume de menu sur cet evenement : sans lui,
    // le formulaire afficherait encore l'ancien deck.
    el.playerDeckSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }
  setPref("deckJoueur", id);
  playUi("ui.click");
  marquerDeckActif();
}

function marquerDeckActif() {
  const actif = deckActif();
  for (const article of el.deckGrid?.children || []) {
    const jouable = isDeckPlayable(article.dataset.deck);
    const estActif = jouable && article.dataset.deck === actif;
    article.classList.toggle("is-selected", estActif);
    const bouton = article.querySelector("[data-pick]");
    if (bouton) {
      bouton.disabled = !jouable || estActif;
      bouton.textContent = !jouable ? "Deck verrouillé" : estActif ? "Deck sélectionné" : "Sélectionner";
    }
    let badge = article.querySelector(".home-deck-badge");
    if (estActif && !badge) {
      badge = document.createElement("span");
      badge.className = "home-deck-badge";
      badge.textContent = "Actif";
      article.append(badge);
    } else if (!estActif && badge) {
      badge.remove();
    }
  }
  // L'écran de préparation affiche le même deck : il suit sans état propre.
  rendreDeckDePreparation();
}

// =====================================================================
// Panneau « Collection »
// =====================================================================

// Le navigateur de cartes vit dans `collection.js` et sert aussi au menu
// en partie. L'accueil ne fait que le monter sur ses propres noeuds et
// lui passer ce qu'il doit faire au clic d'une carte.
let collection = null;

function preparerCollection() {
  if (collection) return collection;
  collection = monterCollection({
    grille: el.collectionGrid,
    recherche: el.collectionSearch,
    familles: el.collectionFamilies,
    types: el.collectionKinds,
    compteur: el.collectionCount,
    vide: el.collectionEmpty,
    surClicCarte: ouvrirZoom
  });
  return collection;
}

async function ouvrirCollection() {
  const navigateur = preparerCollection();
  const prete = await navigateur.ouvrir();
  if (prete && el.collectionHint) el.collectionHint.textContent = `${navigateur.total} cartes`;
}

function ouvrirZoom(carte) {
  if (!el.zoom) return;
  el.zoomImg.data = urlSvg(carte);
  el.zoomImg.setAttribute("aria-label", carte.name);
  el.zoomCaption.textContent = [carte.name, carte.subtitle].filter(Boolean).join(" — ");
  el.zoom.hidden = false;
  playUi("ui.panel");
}

function fermerZoom() {
  if (!el.zoom) return;
  el.zoom.hidden = true;
  // La source est liberee : une carte affichee reste sinon en memoire
  // decodee alors qu'elle n'est plus visible.
  el.zoomImg.removeAttribute("data");
}

// =====================================================================
// Panneau « Credits »
// =====================================================================

async function remplirCredits() {
  if (!el.creditsStats) return;
  const donnees = await chargerCatalogue();
  if (!donnees) {
    el.creditsStats.textContent = "Catalogue indisponible.";
    return;
  }
  el.creditsStats.textContent =
    `${donnees.cards.length} créatures, ${donnees.spells.length} sorts, ` +
    `${donnees.lands.length} terrains et ${donnees.tokens.length} jetons, ` +
    `répartis en ${DECKS.length} decks construits.`;
}

// =====================================================================
// Panneau « Parametres »
// =====================================================================

const CHOIX_ANIMATIONS = [
  { valeur: "completes", nom: "Complètes" },
  { valeur: "reduites", nom: "Réduites" },
  { valeur: "aucune", nom: "Aucune" }
];

const CHOIX_QUALITE = [
  { valeur: "auto", nom: "Auto" },
  { valeur: "haute", nom: "Haute" },
  { valeur: "basse", nom: "Basse" }
];

function construireReglages() {
  for (const bus of VOLUME_BUSES) {
    const curseur = document.querySelector(`#set-vol-${bus}`);
    const sortie = document.querySelector(`#set-vol-${bus}-out`);
    if (!curseur) continue;
    curseur.value = String(getVolume(bus));
    if (sortie) sortie.textContent = `${curseur.value} %`;
    curseur.addEventListener("input", () => {
      setVolume(bus, curseur.value);
      if (sortie) sortie.textContent = `${curseur.value} %`;
    });
    // Un retour sonore au relachement seulement : pendant le glissement,
    // un bip par pixel serait insupportable.
    curseur.addEventListener("change", () => playUi("ui.click"));
  }

  const sonsUi = document.querySelector("#set-ui-sounds");
  if (sonsUi) {
    sonsUi.checked = getPref("sonsInterface");
    sonsUi.addEventListener("change", () => setPref("sonsInterface", sonsUi.checked));
  }

  segment("#set-animations", CHOIX_ANIMATIONS, "animations", "#set-anim-note", () =>
    effectiveAnimations() === getPref("animations")
      ? "Le décor et les transitions suivent ce réglage."
      : `Le système demande des animations réduites : réglage appliqué « ${effectiveAnimations()} ».`
  );

  segment("#set-quality", CHOIX_QUALITE, "qualite", "#set-quality-note", () =>
    getPref("qualite") === "auto"
      ? `Détection automatique : qualité ${effectiveQuality()} sur cet appareil.`
      : "Réglage forcé, quelle que soit la machine."
  );

  const pleinEcran = document.querySelector("#set-fullscreen");
  const notePleinEcran = document.querySelector("#set-fullscreen-note");
  if (pleinEcran) {
    const refleter = () => {
      const dispo = fullscreenAvailable();
      pleinEcran.disabled = !dispo;
      pleinEcran.textContent = isFullscreen() ? "Quitter le plein écran" : "Passer en plein écran";
      if (notePleinEcran) {
        notePleinEcran.textContent = dispo
          ? "Recommandé sur téléphone pour gagner la hauteur de la barre d'adresse."
          : "Ce navigateur ne propose pas le plein écran (iPhone notamment).";
      }
    };
    refleter();
    pleinEcran.addEventListener("click", async () => {
      playUi("ui.click");
      await toggleFullscreen();
      refleter();
    });
    document.addEventListener("fullscreenchange", refleter);
  }

  document.querySelector("#set-reset")?.addEventListener("click", () => {
    resetPrefs();
    playUi("ui.click");
    // Les commandes sont reconstruites pour refleter les valeurs par defaut.
    construireReglages();
  });
}

// Groupe de boutons exclusifs relie a une preference.
function segment(selecteur, choix, cle, selecteurNote, texteNote) {
  const hote = document.querySelector(selecteur);
  if (!hote) return;
  const note = selecteurNote ? document.querySelector(selecteurNote) : null;
  const refleter = () => {
    for (const bouton of hote.children) {
      bouton.setAttribute("aria-pressed", String(bouton.dataset.valeur === getPref(cle)));
    }
    if (note && texteNote) note.textContent = texteNote();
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
      // Le decor obeit immediatement au nouveau reglage.
      particules.reconfigurer();
    });
    return bouton;
  }));
  refleter();
}

// =====================================================================
// Decor anime : braises et poussieres
// ---------------------------------------------------------------------
// Un seul canvas, une seule boucle, arretee des que le hub n'est plus
// visible ou que l'onglet passe en arriere-plan : le decor de l'accueil
// ne doit jamais coûter un seul pourcent de processeur pendant la partie.
// =====================================================================

const particules = (() => {
  let canvas = null;
  let ctx = null;
  let lot = [];
  let frame = 0;
  let dernierTemps = 0;
  let largeur = 0;
  let hauteur = 0;
  let densite = 0;

  function densiteVoulue() {
    if (effectiveAnimations() === "aucune") return 0;
    if (!canvas) return 0;
    const surface = largeur * hauteur;
    // Une braise pour environ 26 000 pixels, plafonnee : au-dela l'oeil ne
    // distingue plus rien et le remplissage devient le poste le plus cher.
    const base = Math.min(70, Math.round(surface / 26000));
    if (effectiveQuality() === "basse") return Math.round(base * 0.35);
    if (effectiveAnimations() === "reduites") return Math.round(base * 0.5);
    return base;
  }

  function creer() {
    return {
      x: Math.random() * largeur,
      y: hauteur + Math.random() * hauteur * 0.4,
      r: 0.7 + Math.random() * 1.9,
      vy: 8 + Math.random() * 22,
      vx: (Math.random() - 0.5) * 10,
      vie: 0,
      duree: 6 + Math.random() * 7,
      teinte: Math.random() < 0.24 ? "255, 226, 165" : "255, 168, 72"
    };
  }

  function dimensionner() {
    if (!canvas) return;
    // Le canvas reste en resolution CSS : monter au ratio de l'ecran
    // multiplierait par quatre le remplissage pour un gain invisible sur
    // des taches floues de deux pixels.
    largeur = canvas.clientWidth;
    hauteur = canvas.clientHeight;
    canvas.width = largeur;
    canvas.height = hauteur;
    reconfigurer();
  }

  function reconfigurer() {
    densite = densiteVoulue();
    if (lot.length > densite) lot.length = densite;
    while (lot.length < densite) lot.push(creer());
    if (densite === 0 && ctx) ctx.clearRect(0, 0, largeur, hauteur);
  }

  function boucle(temps) {
    frame = 0;
    if (!ctx || densite === 0) return;
    const dt = Math.min(0.05, (temps - dernierTemps) / 1000 || 0.016);
    dernierTemps = temps;
    ctx.clearRect(0, 0, largeur, hauteur);
    for (const p of lot) {
      p.vie += dt;
      p.y -= p.vy * dt;
      p.x += p.vx * dt;
      if (p.vie > p.duree || p.y < -20) {
        Object.assign(p, creer(), { y: hauteur + 10 });
        continue;
      }
      // Apparition et extinction en douceur, sans variable supplementaire.
      const k = Math.sin((p.vie / p.duree) * Math.PI);
      ctx.fillStyle = `rgba(${p.teinte}, ${(0.42 * k).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    frame = requestAnimationFrame(boucle);
  }

  function reprendre() {
    if (!ctx || frame || document.hidden) return;
    reconfigurer();
    if (densite === 0) return;
    dernierTemps = performance.now();
    frame = requestAnimationFrame(boucle);
  }

  function suspendre() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  return {
    installer(noeud) {
      canvas = noeud;
      if (!canvas) return;
      ctx = canvas.getContext("2d", { alpha: true });
      dimensionner();
      // Le redimensionnement est rare et deja amorti par le navigateur ;
      // un ResizeObserver suit aussi les changements d'orientation.
      new ResizeObserver(dimensionner).observe(canvas);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) suspendre();
        else if (hubVisible) reprendre();
      });
      reprendre();
    },
    reprendre,
    suspendre,
    reconfigurer() {
      reconfigurer();
      if (hubVisible) reprendre();
    }
  };
})();

// =====================================================================
// Utilitaires
// =====================================================================



function majuscule(valeur) {
  const texte = String(valeur ?? "");
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

// Fond de carte de deck : la couleur de l'energie, assombrie.
function teinteSombre(couleur) {
  const teinte = TEINTES[couleur] || "#3b2416";
  return `color-mix(in srgb, ${teinte} 26%, #150d07)`;
}

// =====================================================================
// Demarrage
// ---------------------------------------------------------------------
// Volontairement en fin de fichier : `demarrer()` lit des constantes
// declarees plus haut ET plus bas (les choix de reglages, le decor).
// Lance depuis le haut du module, il tombait dans leur zone morte
// temporelle et l'accueil restait invisible.
// =====================================================================
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", demarrer, { once: true });
} else {
  demarrer();
}

// =====================================================================
// Reprise d'une partie interrompue
// ---------------------------------------------------------------------
// Le moteur annonce qu'une table sauvegardée existe ; l'accueil la
// présente. La décision reste au joueur : reprendre efface le choix d'en
// lancer une neuve, et l'inverse est vrai aussi.
// =====================================================================
function proposerReprise(details) {
  if (!el.reprendre) return;
  el.reprendre.hidden = false;
  if (!el.reprendreDetail) return;
  const modes = { pve: "contre l'IA", pvp: "à deux en local" };
  const quand = decrireAnciennete(details.enregistreLe);
  el.reprendreDetail.textContent =
    `Tour ${details.tour} ${modes[details.mode] || ""} · ${quand}`.replace(/\s+/g, " ").trim();
}

// « il y a 3 minutes » plutôt qu'une date : ce qui compte au joueur, c'est
// de reconnaître SA partie, pas de lire une horloge.
function decrireAnciennete(horodatage) {
  const ecart = Date.now() - Number(horodatage || 0);
  if (!Number.isFinite(ecart) || ecart < 0) return "";
  const minutes = Math.round(ecart / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.round(heures / 24);
  return jours <= 1 ? "hier" : `il y a ${jours} jours`;
}

// =====================================================================
// Sauvegarde : durabilité et transfert
// ---------------------------------------------------------------------
// Un stockage local n'est pas éternel — Safari efface les données d'un
// site non installé après sept jours sans visite. On demande donc la
// persistance, et on donne au joueur le moyen d'emporter ses données.
// =====================================================================
function brancherSauvegarde() {
  const message = document.querySelector("#compte-sauvegarde-message");
  const etat = document.querySelector("#compte-stockage-etat");
  const fichier = document.querySelector("#compte-fichier");

  const dire = (texte, probleme = false) => {
    if (!message) return;
    message.textContent = texte;
    message.hidden = !texte;
    message.classList.toggle("est-confirmation", !probleme);
  };

  const decrireStockage = async () => {
    if (!etat) return;
    const infos = await etatDuStockage();
    etat.textContent = infos.persistant
      ? "Tes données sont protégées de l'effacement automatique par le navigateur."
      : "Le navigateur peut effacer ces données s'il manque de place, ou après une longue absence. Ajoute Spellaho à ton écran d'accueil pour les protéger, et garde une sauvegarde.";
  };

  document.querySelector("#compte-exporter")?.addEventListener("click", () => {
    playUi("ui.click");
    const paquet = exporterSauvegarde();
    const lien = document.createElement("a");
    const url = URL.createObjectURL(new Blob([JSON.stringify(paquet, null, 2)], { type: "application/json" }));
    lien.href = url;
    lien.download = nomDeFichierSauvegarde();
    lien.click();
    // L'URL est révoquée après le clic, sinon le blob reste en mémoire
    // aussi longtemps que la page vit.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    dire("Sauvegarde téléchargée. Garde-la : c'est elle qui te rendra ton compte si ce navigateur est effacé.");
  });

  document.querySelector("#compte-importer")?.addEventListener("click", () => {
    playUi("ui.click");
    fichier?.click();
  });

  fichier?.addEventListener("change", async () => {
    const choisi = fichier.files?.[0];
    if (!choisi) return;
    const resultat = importerSauvegarde(await choisi.text());
    // Le champ est vidé pour que réimporter le même fichier redéclenche
    // bien l'événement.
    fichier.value = "";
    if (!resultat.ok) {
      dire(resultat.erreur, true);
      playUi("ui.reject");
      return;
    }
    dire("Sauvegarde restaurée. La page se recharge pour l'appliquer…");
    playUi("ui.panel");
    // Les modules ont déjà lu le stockage : seul un rechargement remet
    // tout le jeu en accord avec les données restaurées.
    setTimeout(() => location.reload(), 1200);
  });

  decrireStockage();
  // La persistance se demande au premier geste réel du joueur : un
  // navigateur refuse la requête faite au chargement, sans interaction.
  document.querySelector("#home-play")?.addEventListener("click", async function unefois() {
    document.querySelector("#home-play").removeEventListener("click", unefois);
    await demanderPersistance();
    decrireStockage();
  });
}

// =====================================================================
// Histoire
// ---------------------------------------------------------------------
// Le panneau liste les chapitres ; la cinématique vit dans son propre
// calque plein écran. Le moteur n'est chargé qu'au premier lancement :
// tant que le joueur n'ouvre pas l'Histoire, il ne télécharge ni le
// moteur, ni les scènes, ni les sprites.
// =====================================================================

let cinematique = null;
let chargementCinematique = null;

async function chargerCinematique() {
  if (cinematique) return cinematique;
  if (!chargementCinematique) {
    chargementCinematique = (async () => {
      const { Cinematique, CHAPITRES, prechargerHistoire } = await import("./histoire.js?v=20260824-histoire-2");
      await prechargerHistoire();
      const racine = document.querySelector("#story");
      const moteur = new Cinematique(racine, {
        chapitre: CHAPITRES[0],
        onQuitter: () => fermerCinematique()
      });
      // Les boutons de fin sont branchés une seule fois, à la construction :
      // rejouer dix fois n'accumule donc aucun écouteur.
      racine.querySelector("[data-story-skip]").addEventListener("click", () => moteur.passer());
      racine.querySelector("[data-story-replay]").addEventListener("click", () => {
        playUi("ui.click");
        moteur.demarrer();
      });
      racine.querySelector("[data-story-back]").addEventListener("click", () => {
        playUi("ui.menuClose");
        fermerCinematique();
      });
      racine.querySelector("[data-story-play]").addEventListener("click", () => {
        playUi("ui.launch");
        fermerCinematique();
        ouvrirPreparation();
      });
      cinematique = moteur;
      return moteur;
    })();
  }
  return chargementCinematique;
}

async function lancerCinematique() {
  const racine = document.querySelector("#story");
  if (!racine) return;
  racine.hidden = false;
  racine.dataset.etat = "chargement";
  const moteur = await chargerCinematique();
  racine.dataset.etat = "lecture";
  document.body.classList.add("story-open");
  moteur.demarrer();
}

function fermerCinematique() {
  const racine = document.querySelector("#story");
  cinematique?.arreter();
  if (racine) {
    racine.hidden = true;
    delete racine.dataset.etat;
  }
  document.body.classList.remove("story-open");
  // On revient à l'écran Histoire, pas au hub : le joueur vient d'en sortir.
  allerA("histoire", { silencieux: true });
}

// Les chapitres sont rendus à partir des données du moteur, jamais écrits en
// dur : ajouter un chapitre 2 le fera apparaître ici sans toucher à l'écran.
async function remplirHistoire() {
  if (!el.chapitres || el.chapitres.dataset.pret === "1") return;
  const { CHAPITRES, dureeChapitre } = await import("./histoire.js?v=20260824-histoire-2");
  el.chapitres.textContent = "";
  for (const chapitre of CHAPITRES) {
    const duree = Math.round(dureeChapitre(chapitre) / 60 * 10) / 10;
    const carte = document.createElement("article");
    carte.className = "home-chapitre";
    const titre = document.createElement("h3");
    titre.textContent = chapitre.titre;
    const resume = document.createElement("p");
    resume.textContent = chapitre.resume;
    const meta = document.createElement("p");
    meta.className = "home-chapitre-meta";
    meta.textContent = `${chapitre.scenes.length} scènes · environ ${String(duree).replace(".", ",")} min`;
    const action = document.createElement("button");
    action.className = "home-chapitre-action";
    action.type = "button";
    action.textContent = "Commencer";
    action.addEventListener("click", () => {
      playUi("ui.launch");
      lancerCinematique();
    });
    carte.append(titre, resume, meta, action);
    el.chapitres.append(carte);
  }
  el.chapitres.dataset.pret = "1";
}
