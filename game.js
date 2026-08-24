import {
  awardAccount,
  createAccount,
  getAccount,
  getActiveAccountId,
  getGrade,
  getLevelProgress,
  loadAccounts,
  setActiveAccountId,
  updateAccount
} from "./progression.js?v=20260824-aetheria-6";
import { sound, music } from "./audio.js?v=20260824-aetheria-6";
import {
  applyDamage,
  buffUnits,
  canPayCard,
  canTakeMainAction,
  canUnitAttack,
  describeLandProduction,
  describeManaCost,
  describePaymentPlan,
  determineWinner,
  drawFromDeck,
  findStrongestCreature,
  finiteNumber,
  controlledUnitsWithSubtype,
  hasControlledSubtype,
  keywordKey as normalizeKeyword,
  landEnergy,
  landFamilies,
  landProduces,
  makeTurnStartKey,
  manaRequirements,
  parasiteVengeanceDamage,
  partitionDeadUnits,
  payCardCost,
  resolveCreatureCombat,
  selectHighestCostCards,
  tickDelayedReturns,
  unitHasKeyword,
  untappedLandsForCard,
  validateGameState
} from "./engine-core.mjs?v=20260824-aetheria-6";
import { debugCheckpoint, debugEvent, installDebugApi } from "./game-debug.mjs?v=20260823-visual-1";
import {
  DECKS,
  DECK_LANDS,
  DECK_SIZE,
  DECK_SPELLS,
  MAX_NONLAND_COPIES,
  buildDeck,
  buildExtraCards,
  cardFitsDeckColors,
  getDeckComposition as composerDeck,
  getPlayableDeckSpec,
  isDeckPlayable
} from "./decks.mjs?v=20260824-aetheria-6";
import { cardSvg, ZONE_ART, RAYON_CARTE, G as GRILLE_CARTE } from "./carte-gabarit.mjs?v=20260820-couts-1";
import { DATA_VERSION } from "./version.mjs?v=20260824-aetheria-6";
import { createEffectDirector, effectProfileForCard } from "./effects.mjs?v=20260824-daemon-1";
import { identifiantUnique } from "./identifiant.mjs?v=20260824-aetheria-6";

const COLORS = ["Blanc", "Bleu", "Noir", "Rouge", "Vert"];
const PHASES = {
  MAIN_1: "main1",
  COMBAT: "combat",
  BLOCK: "block",
  MAIN_2: "main2",
  OVER: "over"
};
const PLAYER_ID_KEY = "spellaho-player-id";
const LEGACY_PLAYER_ID_KEY = "tonitos-player-id";
const PHONE_LANDSCAPE_MAX_WIDTH = 960;
const PHONE_LANDSCAPE_MAX_HEIGHT = 540;
const DAEMON_ID = "aventurier-mythique-daemon";
// Le code n'est plus imposé : chaque partie ouvre le salon de son choix,
// sans quoi deux tables simultanées s'écrasaient mutuellement.
// Déclarés ici parce que `state` s'en sert dès sa construction, plus bas.
const DEFAULT_ROOM_CODE = "1234";
const ROOM_CODE_PATTERN = /^\d{4}$/;
const storedPlayerId = sessionStorage.getItem(PLAYER_ID_KEY) || sessionStorage.getItem(LEGACY_PLAYER_ID_KEY) || "";
if (storedPlayerId && !sessionStorage.getItem(PLAYER_ID_KEY)) {
  sessionStorage.setItem(PLAYER_ID_KEY, storedPlayerId);
}

const state = {
  cards: [],
  lands: [],
  spells: [],
  // Jetons : creatures fabriquees par d autres cartes, jamais dans un deck.
  tokens: [],
  elements: {},
  player: null,
  enemy: null,
  selectedBlockerId: null,
  selectedAttackerId: null,
  currentTurn: "player",
  phase: PHASES.MAIN_1,
  turn: 1,
  matchId: "",
  winner: null,
  log: [],
  detailContext: null,
  activeAccountId: getActiveAccountId(),
  enemyAccountId: "",
  progressAwarded: false,
  lastProgressAwards: [],
  handoffPending: false,
  mobileView: "board",
  mode: "pve",
  playerDeckId: "blanc-vert",
  enemyDeckId: "rouge-noir",
  started: false,
  network: {
    enabled: false,
    code: DEFAULT_ROOM_CODE,
    playerId: storedPlayerId,
    slot: null,
    version: 0,
    transport: null,
    pollTimer: null,
    publishTimer: null,
    peer: null,
    connection: null,
    peerRoom: null,
    suppressPublish: false,
    pending: false,
    dirty: false,
    // Sondages ratés d'affilée, et verrou pendant une reconnexion.
    failures: 0,
    rejoining: false
  }
};

installDebugApi(() => state);
// Diagnostic du rendu des cartes, consultable depuis la console :
// SpellahoDebug.rendu(). Sert a verifier qu un simple degat ne reconstruit
// pas toutes les cartes de la table.
globalThis.SpellahoRendu = {
  stats: () => ({ ...statsRendu, enCache: cacheCarteSvg.size }),
  reinitialiser: () => { statsRendu.generes = 0; statsRendu.cacheTouche = 0; statsRendu.cacheManque = 0; statsRendu.dureeMs = 0; }
};

const pendingGameTimers = new Set();
let lastTurnStartKey = "";
let gameplayPaused = true;
const effects = createEffectDirector();

// Diagnostic léger pour vérifier qu'une quatrième partie n'accumule ni
// particules ni minuteries visuelles.
globalThis.SpellahoEffects = Object.freeze({
  stats: effects.stats,
  clear: effects.clear
});

function scheduleGameTask(callback, delay, matchId = state.matchId) {
  const timer = window.setTimeout(() => {
    pendingGameTimers.delete(timer);
    if (gameplayPaused || (matchId && state.matchId !== matchId)) return;
    // Une partie terminée ne laisse plus rien s'exécuter : `clearGameTimers()`
    // purge les minuteries déjà posées, mais un enchaînement en cours peut en
    // planifier une après coup. Ce garde ferme ce dernier interstice, sans
    // bloquer l'habillage de fin de partie, qui n'est pas du gameplay.
    if (state.phase === PHASES.OVER && !callback.horsGameplay) return;
    callback();
  }, delay);
  pendingGameTimers.add(timer);
  return timer;
}

function clearGameTimers() {
  for (const timer of pendingGameTimers) window.clearTimeout(timer);
  pendingGameTimers.clear();
}

const els = {
  orientationGate: document.querySelector("#orientation-gate"),
  orientationLock: document.querySelector("#orientation-lock"),
  orientationStatus: document.querySelector("#orientation-status"),
  playerLife: document.querySelector("#player-life"),
  enemyLife: document.querySelector("#enemy-life"),
  playerEnergy: document.querySelector("#player-energy"),
  enemyEnergy: document.querySelector("#enemy-energy"),
  playerDeck: document.querySelector("#player-deck"),
  enemyDeck: document.querySelector("#enemy-deck"),
  playerGraveyard: document.querySelector("#player-graveyard"),
  enemyGraveyard: document.querySelector("#enemy-graveyard"),
  playerExile: document.querySelector("#player-exile"),
  enemyExile: document.querySelector("#enemy-exile"),
  playerLandsCount: document.querySelector("#player-lands-count"),
  enemyLandsCount: document.querySelector("#enemy-lands-count"),
  playerName: document.querySelector("#player-name"),
  enemyName: document.querySelector("#enemy-name"),
  playerCaption: document.querySelector("#player-caption"),
  enemyCaption: document.querySelector("#enemy-caption"),
  playerHero: document.querySelector(".player-hero"),
  enemyHero: document.querySelector(".enemy-hero"),
  handCount: document.querySelector("#hand-count"),
  handTitle: document.querySelector("#hand-title"),
  turnPill: document.querySelector("#turn-pill"),
  playerHand: document.querySelector("#player-hand"),
  playerBoard: document.querySelector("#player-board"),
  enemyBoard: document.querySelector("#enemy-board"),
  effectLayer: document.querySelector("#effect-layer"),
  playerLands: document.querySelector("#player-lands"),
  enemyLands: document.querySelector("#enemy-lands"),
  enemyHand: document.querySelector("#enemy-hand"),
  gallery: document.querySelector("#card-gallery"),
  log: document.querySelector("#combat-log"),
  actionHint: document.querySelector("#action-hint"),
  newGame: document.querySelector("#new-game"),
  endTurn: document.querySelector("#end-turn"),
  attackHero: document.querySelector("#attack-hero"),
  clearLog: document.querySelector("#clear-log"),
  cardModal: document.querySelector("#card-modal"),
  cardModalCard: document.querySelector("#card-modal-card"),
  cardModalClose: document.querySelector("#card-modal-close"),
  cardModalAction: document.querySelector("#card-modal-action"),
  cardModalFamily: document.querySelector("#card-modal-family"),
  cardModalTitle: document.querySelector("#card-modal-title"),
  cardModalType: document.querySelector("#card-modal-type"),
  cardModalStats: document.querySelector("#card-modal-stats"),
  cardModalAbility: document.querySelector("#card-modal-ability"),
  cardModalFlavor: document.querySelector("#card-modal-flavor"),
  startMenu: document.querySelector("#start-menu"),
  startGame: document.querySelector("#start-game"),
  resumeGame: document.querySelector("#resume-game"),
  modeSelect: document.querySelector("#mode-select"),
  effectQuality: document.querySelector("#effect-quality"),
  reducedEffects: document.querySelector("#reduced-effects"),
  sfxVolume: document.querySelector("#sfx-volume"),
  musicVolume: document.querySelector("#music-volume"),
  playerNameInput: document.querySelector("#player-name-input"),
  enemyNameInput: document.querySelector("#enemy-name-input"),
  playerAvatarSelect: document.querySelector("#player-avatar-select"),
  enemyAvatarSelect: document.querySelector("#enemy-avatar-select"),
  playerAvatarPreview: document.querySelector("#player-avatar-preview"),
  enemyAvatarPreview: document.querySelector("#enemy-avatar-preview"),
  playerDeckSelect: document.querySelector("#player-deck-select"),
  enemyDeckSelect: document.querySelector("#enemy-deck-select"),
  roomCodeInput: document.querySelector("#room-code-input"),
  menuDeckSummary: document.querySelector("#menu-deck-summary"),
  onlineStatus: document.querySelector("#online-status"),
  onlineBanner: document.querySelector("#online-banner"),
  onlineBannerText: document.querySelector("#online-banner-text"),
  accountSelect: document.querySelector("#account-select"),
  accountCreateToggle: document.querySelector("#account-create-toggle"),
  accountSave: document.querySelector("#account-save"),
  accountCreateForm: document.querySelector("#account-create-form"),
  accountNameInput: document.querySelector("#account-name-input"),
  accountAvatarSelect: document.querySelector("#account-avatar-select"),
  accountCreateCancel: document.querySelector("#account-create-cancel"),
  accountSummary: document.querySelector("#account-summary"),
  accountGradeImage: document.querySelector("#account-grade-image"),
  enemyAccountControl: document.querySelector("#enemy-account-control"),
  enemyAccountSelect: document.querySelector("#enemy-account-select"),
  topbarAccount: document.querySelector("#topbar-account"),
  topbarGradeImage: document.querySelector("#topbar-grade-image"),
  topbarAccountName: document.querySelector("#topbar-account-name"),
  topbarAccountLevel: document.querySelector("#topbar-account-level"),
  cardCountSummary: document.querySelector("#card-count-summary"),
  deckAudit: document.querySelector("#deck-audit"),
  boardStage: document.querySelector(".board-stage"),
  pileModal: document.querySelector("#pile-modal"),
  pileModalGrid: document.querySelector("#pile-modal-grid"),
  pileModalTitle: document.querySelector("#pile-modal-title"),
  pileModalEmpty: document.querySelector("#pile-modal-empty"),
  pileModalClose: document.querySelector("#pile-modal-close"),
  cardPreview: document.querySelector("#card-preview"),
  gameOver: document.querySelector("#game-over"),
  gameOverTitle: document.querySelector("#game-over-title"),
  gameOverText: document.querySelector("#game-over-text"),
  gameOverXp: document.querySelector("#game-over-xp"),
  gameOverRematch: document.querySelector("#game-over-rematch"),
  gameOverMenu: document.querySelector("#game-over-menu"),
  gameOverNew: document.querySelector("#game-over-new"),
  turnHandoff: document.querySelector("#turn-handoff"),
  turnHandoffTitle: document.querySelector("#turn-handoff-title"),
  turnHandoffText: document.querySelector("#turn-handoff-text"),
  turnHandoffAvatar: document.querySelector("#turn-handoff-avatar"),
  turnHandoffConfirm: document.querySelector("#turn-handoff-confirm"),
  mobileViewButtons: [...document.querySelectorAll("[data-mobile-view]")]
};

const MAX_BOARD = 7;
const STARTING_LIFE = 20;
const MAX_LIFE = 30;
const STARTING_HAND = 7;
const ONLINE_POLL_MS = 1000;
// Trois sondages ratés d'affilée valent mieux qu'un seul pour distinguer une
// coupure réelle d'un simple hoquet réseau.
const ONLINE_REJOIN_AFTER_FAILURES = 3;
// Laisse au pair le temps de se réinstaller avant de retenter la liaison.
const PEER_RECONNECT_MS = 2000;
const PEERJS_MODULE_URL = "https://cdn.jsdelivr.net/npm/peerjs@1.5.5/+esm";
const PLAYMATS = {
  player: "Images/Tapis de Jeu/Tapis de jeu Joueur.png",
  enemy: "Images/Tapis de Jeu/Taps de jeu Adversaire.png",
  mobile: "Images/Tapis de Jeu/Tapis Mobile Pro.svg?v=20260817-rond-1"
};
const DEFAULT_PROFILES = {
  player: {
    name: "Joueur 1",
    avatar: "Images/Marinéhote de Elturel.png"
  },
  enemy: {
    name: "Joueur 2",
    avatar: "Images/Noxis Drathis_sans_watermark.jpg"
  }
};

init().catch(handleInitializationError);

async function init() {
  if (!els.startMenu) return;
  // Clé de version fixe : `Date.now()` forçait le retéléchargement des
  // 180 Ko du catalogue à chaque F5, y compris en 4G. Elle se bump à la
  // main quand `data/*.json` change, comme les autres clés du projet.
  const [cardsResponse, landsResponse, spellsResponse, elementsResponse, tokensResponse] =
    await Promise.all([
      fetch(`./data/cards.json?v=${DATA_VERSION}`),
      fetch(`./data/lands.json?v=${DATA_VERSION}`),
      fetch(`./data/spells.json?v=${DATA_VERSION}`),
      fetch(`./data/elements.json?v=${DATA_VERSION}`),
      // Les jetons vivent a part : jamais dans un deck, mais le moteur y lit
      // leurs statistiques au lieu de les recopier a la main.
      fetch(`./data/tokens.json?v=${DATA_VERSION}`)
    ]);
  state.cards = (await cardsResponse.json()).map((card) => ({ ...card, kind: "creature" }));
  state.lands = await landsResponse.json();
  state.spells = (await spellsResponse.json()).map((card) => ({ ...card, kind: "spell" }));
  state.elements = await elementsResponse.json();
  state.tokens = (await tokensResponse.json()).map((card) => ({ ...card, kind: "creature" }));
  preloadImages();
  applyPlaymats();
  populateDeckMenu();
  populateAvatarMenu();
  initializeAccounts();
  renderGallery();
  renderDeckAudit();
  syncSettingsControls();
  bindEvents();
  els.startGame.disabled = false;
  els.startGame.removeAttribute("aria-busy");
  els.startGame.textContent = "Lancer Spellaho";
  updatePhoneOrientation();
  openStartMenu();
  // Une partie interrompue attend peut-être : l'accueil décide quoi en
  // proposer, le moteur se contente de dire qu'elle existe.
  const reprise = partieSauvegardee();
  if (reprise) annoncer("spellaho:reprise-possible", reprise);
  // C'est le moteur qui reprend, jamais l'appelant : l'accueil ne fait que
  // le demander. Le charger lui-même en créerait une seconde instance.
  document.addEventListener("spellaho:demander-reprise", () => {
    if (!reprendrePartieSauvegardee()) annoncer("spellaho:reprise-impossible");
  });
}

function handleInitializationError(error) {
  console.error("Impossible d'initialiser Spellaho.", error);
  if (!els.startGame) return;
  els.startGame.disabled = true;
  els.startGame.removeAttribute("aria-busy");
  els.startGame.textContent = "Chargement impossible";
}

function applyPlaymats() {
  if (!els.boardStage) return;
  els.boardStage.style.setProperty("--playmat-player", cssUrl(PLAYMATS.player));
  els.boardStage.style.setProperty("--playmat-enemy", cssUrl(PLAYMATS.enemy));
  els.boardStage.style.setProperty("--playmat-mobile", cssUrl(PLAYMATS.mobile));
}

function bindEvents() {
  els.orientationLock?.addEventListener("click", requestLandscapeMode);
  els.newGame?.addEventListener("click", openStartMenu);
  els.startGame?.addEventListener("click", startGameFromMenu);
  els.resumeGame?.addEventListener("click", closeStartMenu);
  els.effectQuality?.addEventListener("change", applyVisualSettings);
  els.reducedEffects?.addEventListener("change", applyVisualSettings);
  els.sfxVolume?.addEventListener("input", applyAudioSettings);
  els.musicVolume?.addEventListener("input", applyAudioSettings);
  els.modeSelect?.addEventListener("change", updateMenuSummary);
  els.playerDeckSelect?.addEventListener("change", updateMenuSummary);
  els.enemyDeckSelect?.addEventListener("change", updateMenuSummary);
  els.playerNameInput?.addEventListener("input", updateMenuSummary);
  els.enemyNameInput?.addEventListener("input", updateMenuSummary);
  els.playerAvatarSelect?.addEventListener("change", updateMenuSummary);
  els.enemyAvatarSelect?.addEventListener("change", updateMenuSummary);
  els.roomCodeInput?.addEventListener("input", updateMenuSummary);
  els.accountSelect?.addEventListener("change", selectActiveAccount);
  els.accountCreateToggle?.addEventListener("click", toggleAccountCreation);
  els.accountCreateCancel?.addEventListener("click", closeAccountCreation);
  els.accountCreateForm?.addEventListener("submit", createAccountFromMenu);
  els.accountSave?.addEventListener("click", saveActiveAccount);
  els.enemyAccountSelect?.addEventListener("change", selectEnemyAccount);
  els.endTurn?.addEventListener("click", advancePhase);
  els.attackHero?.addEventListener("click", attackHero);
  // Le commandant qui défend est cliquable, quel que soit le camp contrôlé.
  for (const [position, hero] of [["player", els.playerHero], ["enemy", els.enemyHero]]) {
    hero?.querySelector(".mat-zone--commander")?.addEventListener("click", () => {
      // Le camp visé est celui qui occupe cette place, pas celui qui porte
      // ce nom dans l état : en ligne les deux peuvent différer.
      if (state.selectedAttackerId && getDefendingSide()?.side === sideAlaPosition(position)) attackHero();
    });
  }
  els.clearLog?.addEventListener("click", () => {
    state.log = [];
    markOnlineDirty();
    render();
  });
  els.cardModalClose?.addEventListener("click", closeCardDetail);
  els.cardModalAction?.addEventListener("click", runDetailAction);
  els.gameOverRematch?.addEventListener("click", rematch);
  els.turnHandoffConfirm?.addEventListener("click", confirmTurnHandoff);
  for (const button of els.mobileViewButtons) {
    button.addEventListener("click", () => setMobileView(button.dataset.mobileView));
  }
  els.gameOverMenu?.addEventListener("click", () => {
    if (els.gameOver) els.gameOver.hidden = true;
    openStartMenu();
  });
  // « Nouvelle partie » repasse par la sélection de decks, là où la revanche
  // rejoue la même affiche. `openStartMenu()` fait tout l'arrêt propre de la
  // partie précédente ; le hub se contente ensuite d'ouvrir la bonne vue.
  els.gameOverNew?.addEventListener("click", () => {
    if (els.gameOver) els.gameOver.hidden = true;
    openStartMenu();
    annoncer("spellaho:choisir-partie");
  });
  els.cardModal?.addEventListener("click", (event) => {
    if (event.target.matches("[data-close-card-modal]")) closeCardDetail();
  });

  for (const button of document.querySelectorAll("[data-pile]")) {
    button.addEventListener("click", () => {
      // Le bouton nomme une place sur la table ; on ouvre la pile du camp
      // qui l occupe.
      const [position, zone] = button.dataset.pile.split(":");
      openPileViewer(sideAlaPosition(position), zone);
    });
  }
  if (els.pileModalClose) els.pileModalClose.addEventListener("click", closePileViewer);
  if (els.pileModal) {
    els.pileModal.addEventListener("click", (event) => {
      if (event.target.matches("[data-close-pile-modal]")) closePileViewer();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (els.cardModal && !els.cardModal.hidden) closeCardDetail();
    else if (els.pileModal && !els.pileModal.hidden) closePileViewer();
    else if (state.started && state.phase !== PHASES.OVER) {
      if (els.startMenu?.hidden) openStartMenu();
      else closeStartMenu();
    }
  });
  window.addEventListener("resize", () => {
    hideCardPreview();
    updatePhoneOrientation();
    scheduleCardDetailFit();
    if (!state.started) return;
    // La part revenant à une créature dépend de la largeur de la rangée :
    // elle se recalcule au redimensionnement, sans redessiner le plateau.
    updateFieldMetrics(els.playerBoard, state.player.board.length);
    updateFieldMetrics(els.enemyBoard, state.enemy.board.length);
    if (dragState.pending) {
      handRenderPending = true;
      return;
    }
    renderHand();
  });
  const handleOrientationChange = () => {
    hideCardPreview();
    const shouldRefreshHand = state.started && (dragState.pending || handRenderPending);
    if (dragState.pending) resetDrag();
    updatePhoneOrientation();
    if (shouldRefreshHand) {
      handRenderPending = false;
      renderHand();
    }
    scheduleCardDetailFit();
  };
  window.addEventListener("orientationchange", handleOrientationChange);
  screen.orientation?.addEventListener?.("change", handleOrientationChange);
  window.addEventListener("scroll", hideCardPreview, true);
  window.addEventListener("pointermove", onDragPointerMove, { passive: false });
  // Une seule famille d'événements pilote souris, tactile et stylet. La flèche
  // est masquée en capture avant toute résolution ou tout clic synthétique.
  window.addEventListener("pointerup", hideAttackArrowVisual, { capture: true });
  window.addEventListener("pointercancel", hideAttackArrowVisual, { capture: true });
  window.addEventListener("pointerup", onDragPointerUp);
  window.addEventListener("pointercancel", onDragPointerCancel);
  for (const root of [els.boardStage, els.playerHand, els.enemyHand, els.cardModal]) {
    root?.addEventListener("dragstart", blockNativeCardGesture);
    root?.addEventListener("contextmenu", blockNativeCardGesture);
    root?.addEventListener("selectstart", blockNativeCardGesture);
  }
  // Un aperçu de plateau peut encore être visible quand le pointeur entre
  // dans la main (notamment après un focus clavier). On le retire avant le
  // hit-test du geste : aucune grande carte décorative ne doit masquer la
  // carte que le joueur cherche à consulter ou à jouer.
  els.playerHand?.addEventListener("pointerdown", hideCardPreview, { capture: true });
  // Perte de focus / passage en arrière-plan : le pointerup n'arrive pas
  // toujours sur mobile, donc on purge le ciblage nous-mêmes.
  window.addEventListener("blur", () => resetAttackState());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetAttackState();
  });
}

function blockNativeCardGesture(event) {
  const target = event.target;
  if (!target?.closest?.(".game-card, .land-permanent, .card-modal-card, .card-preview")) return;
  event.preventDefault();
}

function syncSettingsControls() {
  if (els.effectQuality) els.effectQuality.value = effects.quality;
  if (els.reducedEffects) els.reducedEffects.checked = effects.reduced;
  if (els.sfxVolume) els.sfxVolume.value = String(Math.round(sound.getVolume("sfx") * 100));
  if (els.musicVolume) els.musicVolume.value = String(Math.round(sound.getVolume("music") * 100));
}

function applyVisualSettings() {
  effects.setQuality(els.effectQuality?.value || "normal");
  effects.setReduced(Boolean(els.reducedEffects?.checked));
  syncSettingsControls();
}

function applyAudioSettings() {
  sound.setVolume("sfx", Number(els.sfxVolume?.value || 0) / 100);
  sound.setVolume("music", Number(els.musicVolume?.value || 0) / 100);
  music.refreshVolume();
}

function isPhoneViewport() {
  return (
    Math.min(window.innerWidth, window.innerHeight) <= PHONE_LANDSCAPE_MAX_HEIGHT &&
    Math.max(window.innerWidth, window.innerHeight) <= PHONE_LANDSCAPE_MAX_WIDTH
  );
}

function isPhoneLandscape() {
  return window.matchMedia(
    `(max-width: ${PHONE_LANDSCAPE_MAX_WIDTH}px) and ` +
    `(max-height: ${PHONE_LANDSCAPE_MAX_HEIGHT}px) and (orientation: landscape)`
  ).matches;
}

let orientationLockFailed = false;

function updatePhoneOrientation() {
  const blocked = isPhoneViewport() && window.innerHeight > window.innerWidth;
  const canLock = typeof screen.orientation?.lock === "function";
  document.body.classList.toggle("phone-portrait-blocked", blocked);
  document.body.classList.toggle("orientation-lock-unavailable", isPhoneViewport() && !canLock);
  els.orientationGate?.setAttribute("aria-hidden", String(!blocked));
  if (els.orientationLock) els.orientationLock.hidden = !canLock;
  if (els.orientationStatus) els.orientationStatus.hidden = canLock && !orientationLockFailed;
}

async function requestLandscapeMode() {
  if (!isPhoneViewport()) return;
  orientationLockFailed = false;
  try {
    if (typeof screen.orientation?.lock !== "function") {
      throw new Error("Orientation lock unavailable");
    }
    await screen.orientation.lock("landscape");
  } catch {
    orientationLockFailed = true;
    if (els.orientationStatus) {
      els.orientationStatus.hidden = false;
      els.orientationStatus.textContent = "Tourne physiquement ton téléphone vers la gauche ou la droite.";
    }
  }
  updatePhoneOrientation();
}

function populateDeckMenu() {
  const selects = [els.playerDeckSelect, els.enemyDeckSelect].filter(Boolean);
  if (selects.length === 0) return;
  for (const select of selects) {
    select.innerHTML = "";
    for (const deck of DECKS) {
      const option = document.createElement("option");
      option.value = deck.id;
      option.disabled = !isDeckPlayable(deck);
      option.textContent = `${deck.name}${option.disabled ? " - À remanier" : ""}`;
      select.append(option);
    }
  }
  if (els.playerDeckSelect) els.playerDeckSelect.value = getPlayableDeckSpec(state.playerDeckId).id;
  if (els.enemyDeckSelect) els.enemyDeckSelect.value = getPlayableDeckSpec(state.enemyDeckId).id;
  updateMenuSummary();
}

function populateAvatarMenu() {
  const avatarCards = state.cards
    .filter((card) => card.image)
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  const selects = [els.playerAvatarSelect, els.enemyAvatarSelect, els.accountAvatarSelect].filter(Boolean);
  if (selects.length === 0) return;
  for (const select of selects) {
    select.innerHTML = "";
    for (const card of avatarCards) {
      const option = document.createElement("option");
      option.value = card.image;
      option.textContent = card.name;
      select.append(option);
    }
  }

  if (els.playerAvatarSelect) els.playerAvatarSelect.value = DEFAULT_PROFILES.player.avatar;
  if (els.enemyAvatarSelect) els.enemyAvatarSelect.value = DEFAULT_PROFILES.enemy.avatar;
  if (els.accountAvatarSelect) els.accountAvatarSelect.value = DEFAULT_PROFILES.player.avatar;
  updateMenuSummary();
}

function initializeAccounts() {
  const accounts = loadAccounts();
  if (state.activeAccountId && !accounts.some((account) => account.id === state.activeAccountId)) {
    state.activeAccountId = "";
    setActiveAccountId("");
  }
  refreshAccountMenus();
  if (state.activeAccountId) applyAccountToSide("player", state.activeAccountId);
  renderAccountSummary();
  renderTopbarAccount();
  setMobileView("board");
}

function refreshAccountMenus() {
  const accounts = loadAccounts();
  if (els.accountSelect) {
    els.accountSelect.innerHTML = '<option value="">Jouer sans profil</option>';
    for (const account of accounts) {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = `${account.name} · niveau ${account.level}`;
      els.accountSelect.append(option);
    }
    els.accountSelect.value = state.activeAccountId;
  }
  if (els.enemyAccountSelect) {
    els.enemyAccountSelect.innerHTML = '<option value="">Invité local</option>';
    for (const account of accounts) {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = `${account.name} · niveau ${account.level}`;
      els.enemyAccountSelect.append(option);
    }
    els.enemyAccountSelect.value = state.enemyAccountId;
  }
}

function selectActiveAccount() {
  state.activeAccountId = els.accountSelect?.value || "";
  setActiveAccountId(state.activeAccountId);
  if (state.activeAccountId) applyAccountToSide("player", state.activeAccountId);
  renderAccountSummary();
  renderTopbarAccount();
  updateMenuSummary();
}

function selectEnemyAccount() {
  state.enemyAccountId = els.enemyAccountSelect?.value || "";
  if (state.enemyAccountId) applyAccountToSide("enemy", state.enemyAccountId);
  updateMenuSummary();
}

function applyAccountToSide(sideName, accountId) {
  const account = getAccount(accountId);
  if (!account) return;
  const nameInput = sideName === "player" ? els.playerNameInput : els.enemyNameInput;
  const avatarSelect = sideName === "player" ? els.playerAvatarSelect : els.enemyAvatarSelect;
  if (nameInput) nameInput.value = account.name;
  if (avatarSelect && [...avatarSelect.options].some((option) => option.value === account.avatar)) {
    avatarSelect.value = account.avatar;
  }
  updateAvatarPreviews();
}

function toggleAccountCreation() {
  if (!els.accountCreateForm) return;
  els.accountCreateForm.hidden = !els.accountCreateForm.hidden;
  if (!els.accountCreateForm.hidden) {
    els.accountNameInput?.focus();
    if (els.accountAvatarSelect && els.playerAvatarSelect) {
      els.accountAvatarSelect.value = els.playerAvatarSelect.value;
    }
  }
}

function closeAccountCreation() {
  if (els.accountCreateForm) els.accountCreateForm.hidden = true;
}

function createAccountFromMenu(event) {
  event.preventDefault();
  const account = createAccount({
    name: els.accountNameInput?.value,
    avatar: els.accountAvatarSelect?.value || DEFAULT_PROFILES.player.avatar
  });
  state.activeAccountId = account.id;
  refreshAccountMenus();
  applyAccountToSide("player", account.id);
  closeAccountCreation();
  els.accountCreateForm?.reset();
  if (els.accountAvatarSelect) els.accountAvatarSelect.value = DEFAULT_PROFILES.player.avatar;
  renderAccountSummary();
  renderTopbarAccount();
  updateMenuSummary();
}

function saveActiveAccount() {
  if (!state.activeAccountId) {
    toggleAccountCreation();
    return;
  }
  updateAccount(state.activeAccountId, {
    name: els.playerNameInput?.value,
    avatar: els.playerAvatarSelect?.value
  });
  refreshAccountMenus();
  renderAccountSummary();
  renderTopbarAccount();
  updateMenuSummary();
}

function renderAccountSummary() {
  if (!els.accountSummary || !els.accountGradeImage) return;
  const account = getAccount(state.activeAccountId);
  if (!account) {
    els.accountSummary.innerHTML = "<span>Profil invité · progression non enregistrée</span>";
    els.accountGradeImage.src = "./Images/Grade/Niveau Débutant.png";
    els.accountGradeImage.alt = "Grade Débutant";
    if (els.accountSave) els.accountSave.disabled = true;
    return;
  }
  const progress = getLevelProgress(account.xp);
  const grade = getGrade(account.level);
  els.accountGradeImage.src = `./${grade.image}`;
  els.accountGradeImage.alt = `Grade ${grade.name}`;
  els.accountSummary.innerHTML = `
    <div class="account-summary-line">
      <strong>${escapeHtml(grade.name)} · niveau ${account.level}</strong>
      <span>${account.wins} V · ${account.losses} D · ${account.draws} N</span>
    </div>
    <div class="xp-track" role="progressbar" aria-label="Progression d'expérience" aria-valuemin="0" aria-valuemax="${progress.nextXp || 1}" aria-valuenow="${progress.currentXp}">
      <span style="width:${progress.percent}%"></span>
    </div>
    <small>${progress.nextXp ? `${progress.currentXp} / ${progress.nextXp} XP` : "Niveau maximum"}</small>
  `;
  if (els.accountSave) els.accountSave.disabled = false;
}

function renderTopbarAccount() {
  if (!els.topbarAccount) return;
  const account = getAccount(state.activeAccountId);
  els.topbarAccount.hidden = !account;
  if (!account) return;
  const grade = getGrade(account.level);
  els.topbarGradeImage.src = `./${grade.image}`;
  els.topbarGradeImage.alt = grade.name;
  els.topbarAccountName.textContent = account.name;
  els.topbarAccountLevel.textContent = `Niveau ${account.level} · ${grade.name}`;
}

function setMobileView(view = "board") {
  state.mobileView = ["board", "cards", "rules", "log"].includes(view) ? view : "board";
  document.body.dataset.mobileView = state.mobileView;
  for (const button of els.mobileViewButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.mobileView === state.mobileView));
  }
  hideCardPreview();
}

// Point de sortie unique d'une partie. Quitter par le menu en jeu, par
// « Retour à l'accueil » de l'écran de fin ou par le bouton d'arrêt passe
// toujours par ici : il n'existe qu'une seule séquence de nettoyage à
// maintenir, et donc une seule à tester.
function openStartMenu() {
  if (!els.startMenu) return;
  gameplayPaused = true;
  clearGameTimers();
  effects.clear();
  isAnimating = false;
  clearAttackPreview();
  // Un glisser en cours, une cinématique et les cartes adverses en vol
  // survivaient au retour au menu : leurs minuteries se terminaient sur
  // un plateau qui n'existait plus, et la partie suivante héritait de
  // leurs classes CSS.
  if (dragState.pending) resetDrag();
  clearCinematicEffects();
  clearEnemyFlights();
  closeCardDetail();
  closePileViewer();
  hideCardPreview();
  // Quitter la table coupe la liaison. Sans cela le sondage continuait, un
  // état distant arrivait, et `applyOnlineState` refermait le menu tout
  // seul : impossible de revenir au lancement pendant une partie en ligne.
  // L'identité est conservée pour retrouver sa place en rejoignant à nouveau.
  if (state.network.enabled) stopOnlineSync({ keepIdentity: true });
  els.startMenu.hidden = false;
  document.body.classList.add("menu-open");
  document.body.classList.remove("game-running");
  state.handoffPending = false;
  document.body.classList.remove("handoff-open");
  if (els.turnHandoff) els.turnHandoff.hidden = true;
  if (els.resumeGame) {
    els.resumeGame.hidden = !(state.started && state.phase !== PHASES.OVER && state.mode !== "online");
  }
  refreshAccountMenus();
  renderAccountSummary();
  syncSettingsControls();
  updateMenuSummary();
  // Ambiance du menu : un thème calme, tiré au hasard.
  music.play("menu");
  annoncer("spellaho:menu");
}

function closeStartMenu() {
  if (!els.startMenu) return;
  if (!state.started) return;
  if (state.mode === "online" && !state.network.enabled) return;
  els.startMenu.hidden = true;
  document.body.classList.remove("menu-open");
  document.body.classList.toggle("game-running", state.started);
  if (state.started) {
    gameplayPaused = false;
    // La partie commence : on bascule sur le lot de thèmes de duel.
    music.play("game");
    annoncer("spellaho:partie", { mode: state.mode, matchId: state.matchId });
    els.endTurn?.focus({ preventScroll: true });
    annoncer("spellaho:partie", { mode: state.mode, matchId: state.matchId });
  }
}

// Le moteur signale ses changements de scène à qui veut les entendre —
// aujourd'hui l'écran d'accueil. Il n'appelle jamais le menu directement :
// `game.js` doit rester chargeable seul, comme le font les tests.
function annoncer(type, detail = {}) {
  // Le banc de test tourne sur un DOM simulé, sans constructeur d'événement :
  // un objet littéral y suffit et suit le même chemin de distribution.
  const evenement = typeof CustomEvent === "function" ? new CustomEvent(type, { detail }) : { type, detail };
  document.dispatchEvent(evenement);
}

async function startGameFromMenu() {
  await requestLandscapeMode();
  if (els.modeSelect.value === "online") {
    await joinOnlineRoom();
    return;
  }

  stopOnlineSync();
  newGame({
    mode: els.modeSelect.value,
    playerDeckId: els.playerDeckSelect.value,
    enemyDeckId: els.enemyDeckSelect.value,
    playerProfile: profileFromMenu("player"),
    enemyProfile: profileFromMenu("enemy")
  });
}

function updateMenuSummary() {
  if (!els.modeSelect || !els.playerDeckSelect || !els.enemyDeckSelect || !els.menuDeckSummary) return;
  const playerDeck = getPlayableDeckSpec(els.playerDeckSelect.value);
  const enemyDeck = getPlayableDeckSpec(els.enemyDeckSelect.value);
  const mode = els.modeSelect.value;
  const enemyLabel = mode === "pvp" || mode === "online" ? "Joueur 2" : "Adversaire IA";
  const isOnline = mode === "online";
  const playerComposition = composerDeck(playerDeck, { cards: state.cards, lands: state.lands, spells: state.spells });
  const enemyComposition = composerDeck(enemyDeck, { cards: state.cards, lands: state.lands, spells: state.spells });
  const roomCodeControl = els.roomCodeInput?.closest("label");
  if (els.enemyAccountControl) els.enemyAccountControl.hidden = mode !== "pvp";
  if (roomCodeControl) roomCodeControl.hidden = !isOnline;
  if (els.enemyNameInput) els.enemyNameInput.disabled = isOnline;
  if (els.enemyAvatarSelect) els.enemyAvatarSelect.disabled = isOnline;
  if (els.enemyDeckSelect) els.enemyDeckSelect.disabled = isOnline;
  updateAvatarPreviews();
  els.menuDeckSummary.innerHTML = `
    <strong>Format construit Spellaho</strong>
    <span>60 cartes exactes, 24 terrains et 4 exemplaires maximum par carte non-terrain.</span>
    <span>${escapeHtml(profileFromMenu("player").name)} : ${escapeHtml(playerDeck.shortName)} · ${playerComposition.creatures} créatures · ${playerComposition.spells} sorts.</span>
    <span>${enemyLabel} : ${escapeHtml(enemyDeck.shortName)} · ${enemyComposition.creatures} créatures · ${enemyComposition.spells} sorts.</span>
    <span>${isOnline ? "Salon en ligne : choisis un code à quatre chiffres et donne-le à ton adversaire." : "Partie jouée sur cet écran."}</span>
  `;
  setOnlineStatus(isOnline ? "Vous devez entrer le même code tous les deux." : "");
}

function profileFromMenu(sideName) {
  const accountId = sideName === "player" ? state.activeAccountId : state.enemyAccountId;
  const source = sideName === "player"
    ? {
        name: els.playerNameInput?.value,
        avatar: els.playerAvatarSelect?.value
      }
    : {
        name: els.enemyNameInput?.value,
        avatar: els.enemyAvatarSelect?.value
      };
  return normalizeClientProfile(sideName, { ...source, accountId });
}

function updateAvatarPreviews() {
  if (els.playerAvatarPreview) {
    els.playerAvatarPreview.style.backgroundImage = cssUrl(profileFromMenu("player").avatar);
  }
  if (els.enemyAvatarPreview) {
    els.enemyAvatarPreview.style.backgroundImage = cssUrl(profileFromMenu("enemy").avatar);
  }
}

function normalizeClientProfile(sideName, profile = {}) {
  const fallback = DEFAULT_PROFILES[sideName];
  const account = profile.accountId ? getAccount(profile.accountId) : null;
  const level = account?.level || Math.max(1, Number(profile.level) || 1);
  const grade = getGrade(level);
  return {
    name: String(profile.name || fallback.name).trim().slice(0, 24) || fallback.name,
    avatar: profile.avatar || fallback.avatar,
    accountId: String(profile.accountId || ""),
    level,
    grade: grade.name
  };
}

function newGame(config = {}) {
  clearGameTimers();
  effects.clear();
  isAnimating = false;
  // Tous les identifiants d'instance changent : les SVG mis en cache pour la
  // partie précédente ne resserviront jamais.
  cacheCarteSvg.clear();
  reinitialiserEmpreintes();
  lastTurnStartKey = "";
  gameplayPaused = false;
  clearCinematicEffects();
  clearEnemyFlights();
  // Nouvelle partie ou retour au menu : aucun ciblage ne doit survivre.
  clearAttackPreview();
  state.mode = config.mode || state.mode || "pve";
  const playerDeckSpec = getPlayableDeckSpec(config.playerDeckId || state.playerDeckId || "blanc-vert");
  const enemyDeckSpec = getPlayableDeckSpec(config.enemyDeckId || state.enemyDeckId || "rouge-noir");
  state.playerDeckId = playerDeckSpec.id;
  state.enemyDeckId = enemyDeckSpec.id;
  if (!config.preserveNetwork && state.mode !== "online") stopOnlineSync();
  state.player = createSide("player", playerDeckSpec, config.playerProfile);
  state.enemy = createSide("enemy", enemyDeckSpec, config.enemyProfile);
  state.selectedBlockerId = null;
  state.selectedAttackerId = null;
  state.currentTurn = "player";
  state.phase = PHASES.MAIN_1;
  state.turn = 1;
  state.matchId = config.matchId || identifiantUnique();
  state.winner = null;
  state.log = [];
  state.progressAwarded = false;
  state.lastProgressAwards = [];
  state.handoffPending = false;
  state.started = true;
  closeCardDetail();
  closeStartMenu();
  setMobileView("board");

  draw(state.player, STARTING_HAND, { animate: false });
  draw(state.enemy, STARTING_HAND, { animate: false });
  beginTurn(state.player, true);
  const modeLabel = state.mode === "online" ? "2 joueurs en ligne" : state.mode === "pvp" ? "2 joueurs local" : "1 joueur contre IA";
  oublierPartieSauvegardee();
  logEvent(`Spellaho commence en mode ${modeLabel} : 20 points de vie, 7 cartes, un terrain par tour.`);
  debugEvent("GAME_START", { matchId: state.matchId, mode: state.mode });
  debugCheckpoint(state, "newGame");
  render();
}

function createSide(side, deckSpec, profile = {}) {
  return {
    side,
    deckSpec,
    profile: normalizeClientProfile(side, profile),
    life: STARTING_LIFE,
    deck: shuffle(makeDeck(side, deckSpec)),
    invocations: makeInvocations(side, deckSpec),
    hand: [],
    board: [],
    lands: [],
    graveyard: [],
    exile: [],
    landPlayed: false
  };
}

async function joinOnlineRoom() {
  const code = els.roomCodeInput.value.trim();
  if (!ROOM_CODE_PATTERN.test(code)) {
    setOnlineStatus("Code invalide : choisis quatre chiffres, et donne-les à ton adversaire.", true);
    return;
  }

  stopOnlineSync({ keepIdentity: true });
  els.startGame.disabled = true;
  setOnlineStatus(`Connexion au salon ${code}...`);

  try {
    await joinServerRoom(code);
  } catch (serverError) {
    try {
      setOnlineStatus("Serveur local indisponible. Connexion directe entre joueurs...");
      await joinPeerRoom(code);
    } catch (peerError) {
      setOnlineStatus(messageReseau(peerError, messageReseau(serverError, "Connexion impossible")), true);
    }
  } finally {
    els.startGame.disabled = false;
  }
}

async function joinServerRoom(code) {
  const profile = profileFromMenu("player");
  const response = await fetch("./api/room/join", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      code,
      playerId: state.network.playerId,
      name: profile.name,
      avatar: profile.avatar,
      deckId: els.playerDeckSelect.value
    })
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) throw new Error("API locale indisponible");
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Connexion impossible");

  state.network.enabled = true;
  state.network.transport = "server";
  state.network.code = code;
  state.network.playerId = payload.playerId;
  state.network.slot = payload.slot;
  state.network.version = payload.room.version || 0;
  state.network.pending = false;
  state.network.failures = 0;
  sessionStorage.setItem(PLAYER_ID_KEY, payload.playerId);

  // Rejoindre un salon, c'est repartir de SA table. Si le salon n'a aucune
  // partie — parce qu'il est neuf, ou parce que notre arrivée avec un autre
  // deck vient de le remettre à zéro — alors la manche qu'on gardait encore
  // en mémoire n'a plus cours. Sans cet abandon, `handleOnlineRoom` la
  // voyait « en cours », se contentait d'y recoller les deux pseudos, et le
  // nouveau choix de decks était ignoré.
  if (!payload.room?.state) {
    state.started = false;
    state.network.version = 0;
  }

  startOnlinePolling();
  handleOnlineRoom(payload.room);
}

// Identité publique de l'hôte sur le service de rendez-vous : c'est elle qui
// fait office de salon quand aucun serveur n'est joignable.
function peerHostId(code) {
  return `spellaho-${code}-host`;
}

async function joinPeerRoom(code) {
  const { default: Peer } = await import(PEERJS_MODULE_URL);
  const profile = profileFromMenu("player");
  const playerId = state.network.playerId || identifiantUnique();
  const hostId = peerHostId(code);
  const peerOptions = { debug: 0 };

  state.network.enabled = true;
  state.network.transport = "peer";
  state.network.code = code;
  state.network.playerId = playerId;
  state.network.version = 0;
  state.network.peerRoom = {
    code,
    version: 0,
    players: {},
    state: null
  };
  sessionStorage.setItem(PLAYER_ID_KEY, playerId);

  try {
    const hostPeer = new Peer(hostId, peerOptions);
    await waitForPeerOpen(hostPeer);
    state.network.peer = hostPeer;
    state.network.slot = "player";
    state.network.peerRoom.players.player = peerProfile("player", profile, els.playerDeckSelect.value, playerId);
    hostPeer.on("connection", acceptPeerGuest);
    hostPeer.on("error", handlePeerError);
    setOnlineStatus(`Salon direct ${code} créé. En attente du second joueur...`);
  } catch (error) {
    if (error.type !== "unavailable-id") throw error;
    const guestPeer = new Peer(peerOptions);
    await waitForPeerOpen(guestPeer);
    state.network.peer = guestPeer;
    state.network.slot = "enemy";
    guestPeer.on("error", handlePeerError);
    const connection = guestPeer.connect(hostId, {
      reliable: true,
      metadata: {
        playerId,
        profile,
        deckId: els.playerDeckSelect.value
      }
    });
    attachPeerConnection(connection, "guest");
    setOnlineStatus(`Connexion directe au salon ${code}...`);
  }
}

function waitForPeerOpen(peer) {
  return new Promise((resolve, reject) => {
    const onOpen = () => {
      peer.off("error", onError);
      resolve();
    };
    const onError = (error) => {
      peer.off("open", onOpen);
      try {
        peer.destroy();
      } catch {}
      reject(error);
    };
    peer.once("open", onOpen);
    peer.once("error", onError);
  });
}

function peerProfile(slot, profile, deckId, playerId) {
  return {
    id: playerId,
    slot,
    name: profile.name,
    avatar: profile.avatar,
    deckId
  };
}

function acceptPeerGuest(connection) {
  if (state.network.connection?.open) {
    connection.on("open", () => {
      connection.send({ type: "error", message: `Le salon ${state.network.code} a déjà deux joueurs.` });
      connection.close();
    });
    return;
  }
  attachPeerConnection(connection, "host");
}

function attachPeerConnection(connection, role) {
  state.network.connection = connection;
  connection.on("open", () => {
    if (role === "guest") {
      connection.send({
        type: "join",
        playerId: state.network.playerId,
        profile: profileFromMenu("player"),
        deckId: els.playerDeckSelect.value
      });
    } else {
      registerPeerGuest(connection.metadata || {});
    }
  });
  connection.on("data", handlePeerMessage);
  connection.on("close", () => {
    state.network.connection = null;
    setOnlineStatus("Le second joueur s'est déconnecté.", true);
    // Seul l'invité peut reprendre l'initiative : l'hôte, lui, se contente
    // d'accepter la prochaine connexion entrante.
    if (role === "guest") planifierReconnexionPeer();
  });
  connection.on("error", handlePeerError);
}

let reconnexionPeerTimer = null;

function planifierReconnexionPeer() {
  window.clearTimeout(reconnexionPeerTimer);
  if (!state.network.enabled || state.network.transport !== "peer") return;
  reconnexionPeerTimer = window.setTimeout(() => {
    const peer = state.network.peer;
    if (!peer || peer.destroyed || state.network.connection?.open) return;
    setOnlineStatus(`Reconnexion au salon direct ${state.network.code}...`, true);
    const connection = peer.connect(peerHostId(state.network.code), {
      reliable: true,
      metadata: {
        playerId: state.network.playerId,
        profile: profileFromMenu("player"),
        deckId: els.playerDeckSelect.value
      }
    });
    attachPeerConnection(connection, "guest");
    // Une tentative ratée ne ferme pas toujours la connexion : on replanifie
    // pour ne pas rester bloqué sur un lien mort.
    planifierReconnexionPeer();
  }, PEER_RECONNECT_MS);
}

function registerPeerGuest(message) {
  if (state.network.slot !== "player") return;
  const profile = normalizeClientProfile("enemy", message.profile || {});
  const playerId = message.playerId || identifiantUnique();
  state.network.peerRoom.players.enemy = peerProfile("enemy", profile, message.deckId || "rouge-noir", playerId);
  const room = state.network.peerRoom;
  if (state.started) {
    syncProfilesFromRoom(room);
    render();
    publishOnlineState();
    return;
  }
  startOnlineGameFromRoom(room);
}

function handlePeerMessage(message) {
  noterContactOnline();
  if (!message || typeof message !== "object") return;
  if (message.type === "error") {
    setOnlineStatus(message.message || "Connexion directe refusée", true);
    return;
  }
  if (message.type === "join") {
    registerPeerGuest(message);
    return;
  }
  if (message.type === "snapshot" && message.state && message.version > state.network.version) {
    state.network.peerRoom = message.room || state.network.peerRoom;
    applyOnlineState(message.state, message.version, state.network.peerRoom);
    setOnlineStatus(`Salon direct ${state.network.code} synchronisé. Tu contrôles ${sideDisplayName(state.network.slot)}.`);
  }
}

function handlePeerError(error) {
  setOnlineStatus(error?.message || "Connexion directe interrompue", true);
}

function startOnlinePolling() {
  surveillerLiaisonOnline();
  if (state.network.pollTimer) clearInterval(state.network.pollTimer);
  state.network.pollTimer = setInterval(pollOnlineRoom, ONLINE_POLL_MS);
}

function stopOnlineSync(options = {}) {
  window.clearInterval(veilleOnlineTimer);
  window.clearTimeout(reconnexionPeerTimer);
  if (els.onlineBanner) els.onlineBanner.hidden = true;
  if (state.network.pollTimer) clearInterval(state.network.pollTimer);
  if (state.network.publishTimer) clearTimeout(state.network.publishTimer);
  try {
    state.network.connection?.close();
    state.network.peer?.destroy();
  } catch {}
  const playerId = options.keepIdentity ? state.network.playerId : sessionStorage.getItem(PLAYER_ID_KEY) || "";
  state.network = {
    enabled: false,
    code: DEFAULT_ROOM_CODE,
    playerId,
    slot: null,
    version: 0,
    transport: null,
    pollTimer: null,
    publishTimer: null,
    peer: null,
    connection: null,
    peerRoom: null,
    suppressPublish: false,
    pending: false,
    dirty: false,
    failures: 0,
    rejoining: false
  };
}

async function pollOnlineRoom() {
  if (!state.network.enabled || state.network.transport !== "server" || state.network.rejoining) return;

  try {
    const response = await fetch(`./api/room/state?code=${encodeURIComponent(state.network.code)}&playerId=${encodeURIComponent(state.network.playerId)}`);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Synchronisation impossible");
    // Le serveur répond mais ne nous connaît plus : il a redémarré, ou notre
    // place a été rendue après un long silence. Sonder plus longtemps un
    // salon où l'on n'est plus inscrit ne mène nulle part.
    if (!payload.slot && state.network.slot) {
      await rejoindreSalonOnline("Place perdue dans le salon");
      return;
    }
    if (payload.slot) state.network.slot = payload.slot;
    state.network.failures = 0;
    handleOnlineRoom(payload.room);
  } catch (error) {
    state.network.failures = (state.network.failures || 0) + 1;
    const raison = messageReseau(error, "Synchronisation perdue");
    if (state.network.failures >= ONLINE_REJOIN_AFTER_FAILURES) {
      await rejoindreSalonOnline(raison);
      return;
    }
    setOnlineStatus(`${raison} — nouvelle tentative...`, true);
  }
}

// « Failed to fetch » et ses variantes viennent du navigateur, en anglais :
// le joueur n'a pas à les lire au milieu d'une partie.
function messageReseau(error, secours = "Liaison interrompue") {
  const brut = String(error?.message || "").trim();
  if (!brut) return secours;
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(brut)) {
    return "Serveur injoignable";
  }
  return brut;
}

// Reprise de liaison : on refait un join complet en gardant la même
// identité. Le serveur rend sa place au joueur s'il l'a encore, et lui en
// attribue une neuve s'il a redémarré entre-temps.
async function rejoindreSalonOnline(raison = "") {
  if (state.network.rejoining) return;
  state.network.rejoining = true;
  setOnlineStatus(`${raison ? `${raison} : ` : ""}reconnexion au salon ${state.network.code}...`, true);
  try {
    await joinServerRoom(state.network.code);
    state.network.failures = 0;
    setOnlineStatus(`Reconnecté au salon ${state.network.code}.`);
  } catch (error) {
    setOnlineStatus(`Reconnexion impossible : ${messageReseau(error).toLowerCase()}`, true);
  } finally {
    state.network.rejoining = false;
  }
}

function handleOnlineRoom(room) {
  noterContactOnline();
  if (!room) return;
  const hasBothPlayers = Boolean(room.players?.player && room.players?.enemy);
  const playerNames = [
    room.players?.player?.name || "Joueur 1",
    room.players?.enemy?.name || "Joueur 2"
  ];

  if (!hasBothPlayers) {
    setOnlineStatus(`${playerNames[0]} est dans le salon ${state.network.code}. En attente du second joueur...`);
    return;
  }

  setOnlineStatus(`Salon ${state.network.code} connecté : ${playerNames[0]} contre ${playerNames[1]}.`);

  // Une partie déjà en cours, mais locale : elle ne compte pas. Sans cette
  // distinction, rejoindre un salon juste après une partie contre l'IA
  // gardait l'ancienne table, se contentait d'y coller les deux pseudos, et
  // le joueur 2 attendait indéfiniment une partie qui n'était jamais servie.
  const partieEnLigneEnCours = state.started && state.mode === "online";

  // Le salon a été remis à zéro : quelqu'un d'autre a pris cette place, ou
  // un joueur est revenu avec un autre deck. La partie qu'on tient encore
  // décrit une affiche qui n'existe plus. Sans cette sortie, notre client
  // la republiait dès le sondage suivant et la nouvelle sélection de decks
  // était perdue — chacun repartait avec le deck de la manche précédente.
  const salonRemisAZero = !room.state && Number(room.version) === 0 && state.network.version > 0;
  if (partieEnLigneEnCours && salonRemisAZero) {
    debugEvent("ONLINE_ROOM_RESET", { code: state.network.code, matchId: state.matchId });
    state.started = false;
    state.network.version = 0;
    state.network.dirty = false;
    gameplayPaused = true;
    clearGameTimers();
    if (state.network.slot === "player") startOnlineGameFromRoom(room);
    else setOnlineStatus("Nouveaux decks choisis. Préparation de la partie par le joueur 1...");
    return;
  }

  // Une manche portant un autre identifiant s'impose quelle que soit sa
  // version : après une remise à zéro, le compteur du salon repart de 1
  // alors que le nôtre peut être bien plus haut, et la comparaison de
  // versions seule aurait refusé la partie toute neuve.
  const autreManche = Boolean(room.state?.matchId) && room.state.matchId !== state.matchId;
  if (room.state && (!partieEnLigneEnCours || room.version > state.network.version || autreManche)) {
    applyOnlineState(room.state, room.version, room);
    return;
  }

  if (partieEnLigneEnCours) {
    if (syncProfilesFromRoom(room)) render();
    return;
  }

  if (state.network.slot === "player") {
    startOnlineGameFromRoom(room);
  } else {
    setOnlineStatus("Les deux joueurs sont connectés. Attente de la préparation par le joueur 1...");
  }
}

function startOnlineGameFromRoom(room) {
  const playerProfile = profileFromRoom(room, "player");
  const enemyProfile = profileFromRoom(room, "enemy");
  newGame({
    mode: "online",
    playerDeckId: room.players.player.deckId || "blanc-vert",
    enemyDeckId: room.players.enemy.deckId || "rouge-noir",
    playerProfile,
    enemyProfile,
    preserveNetwork: true
  });
  logEvent(`Salon ${state.network.code} synchronisé : ${playerProfile.name} affronte ${enemyProfile.name}.`);
  publishOnlineState();
}

function profileFromRoom(room, sideName) {
  const player = room.players?.[sideName] || {};
  return normalizeClientProfile(sideName, {
    name: player.name,
    avatar: player.avatar
  });
}

function syncProfilesFromRoom(room) {
  if (!state.player || !state.enemy || !room?.players) return false;
  const nextPlayer = profileFromRoom(room, "player");
  const nextEnemy = profileFromRoom(room, "enemy");
  const changed =
    state.player.profile?.name !== nextPlayer.name ||
    state.player.profile?.avatar !== nextPlayer.avatar ||
    state.enemy.profile?.name !== nextEnemy.name ||
    state.enemy.profile?.avatar !== nextEnemy.avatar;
  state.player.profile = nextPlayer;
  state.enemy.profile = nextEnemy;
  return changed;
}

// =====================================================================
// Reprise de partie
// ---------------------------------------------------------------------
// Une partie survit desormais a la fermeture de l'onglet, au rechargement
// et au plantage. L'etat complet est ecrit apres chaque rendu — le meme
// instantane que celui publie en ligne, auquel on rend son vrai mode.
//
// L'ecriture est differee d'un tour de boucle : un tour de jeu enchaine
// plusieurs rendus, et serialiser la table a chacun couterait plus cher
// que tout le reste du rendu reuni.
// =====================================================================
const CLE_PARTIE = "spellaho-partie-en-cours";
let sauvegardeDifferee = 0;

function sauvegarderPartie() {
  if (!state.started) return;
  // Une partie en ligne vit dans son salon : la rejouer depuis un cache
  // local la desynchroniserait de l'adversaire.
  if (state.mode === "online") return;
  window.clearTimeout(sauvegardeDifferee);
  sauvegardeDifferee = window.setTimeout(() => {
    try {
      localStorage.setItem(CLE_PARTIE, JSON.stringify({
        version: 1,
        enregistreLe: Date.now(),
        etat: { ...serializeGameState(), mode: state.mode }
      }));
    } catch {
      // Quota plein ou navigation privee : la partie reste jouable, elle
      // ne sera simplement pas reprenable.
    }
  }, 400);
}

function oublierPartieSauvegardee() {
  window.clearTimeout(sauvegardeDifferee);
  try { localStorage.removeItem(CLE_PARTIE); } catch {}
}

// Instantane utilisable, ou `null`. Un etat que le validateur refuse est
// jete : mieux vaut ne rien proposer qu'une table incoherente.
export function partieSauvegardee() {
  try {
    const brut = localStorage.getItem(CLE_PARTIE);
    if (!brut) return null;
    const paquet = JSON.parse(brut);
    if (!paquet || paquet.version !== 1 || !paquet.etat?.started) return null;
    if (paquet.etat.phase === PHASES.OVER) return null;
    if (validateGameState(paquet.etat).length > 0) return null;
    return {
      enregistreLe: paquet.enregistreLe,
      tour: paquet.etat.turn,
      mode: paquet.etat.mode,
      joueur: paquet.etat.player?.profile?.name || "Joueur",
      adversaire: paquet.etat.enemy?.profile?.name || "Adversaire"
    };
  } catch {
    return null;
  }
}

// Remet la table telle qu'elle etait. Retourne `false` si la sauvegarde
// n'est plus exploitable, pour que l'appelant puisse le dire au joueur.
export function reprendrePartieSauvegardee() {
  let paquet = null;
  try {
    paquet = JSON.parse(localStorage.getItem(CLE_PARTIE) || "null");
  } catch {
    return false;
  }
  const etat = paquet?.etat;
  if (!etat || validateGameState(etat).length > 0) {
    oublierPartieSauvegardee();
    return false;
  }

  clearGameTimers();
  isAnimating = false;
  cacheCarteSvg.clear();
  reinitialiserEmpreintes();
  clearCinematicEffects();
  clearEnemyFlights();
  clearAttackPreview();
  stopOnlineSync();

  state.mode = etat.mode === "pvp" ? "pvp" : "pve";
  state.playerDeckId = etat.playerDeckId;
  state.enemyDeckId = etat.enemyDeckId;
  state.player = etat.player;
  state.enemy = etat.enemy;
  state.selectedBlockerId = null;
  state.selectedAttackerId = null;
  state.currentTurn = etat.currentTurn;
  state.phase = etat.phase;
  state.turn = etat.turn;
  state.matchId = etat.matchId;
  state.winner = etat.winner;
  state.log = Array.isArray(etat.log) ? etat.log : [];
  state.progressAwarded = false;
  state.lastProgressAwards = [];
  state.handoffPending = false;
  state.started = true;
  // Le tour repris ne doit pas rejouer son ouverture : sans cette clé, la
  // pioche et le dégagement du début de tour se déclencheraient une
  // seconde fois.
  lastTurnStartKey = makeTurnStartKey(state.matchId, state.turn, state.currentTurn);
  gameplayPaused = false;

  closeCardDetail();
  closeStartMenu();
  setMobileView("board");
  logEvent("Partie reprise là où elle s'était arrêtée.");
  debugEvent("GAME_RESUMED", { matchId: state.matchId, turn: state.turn });
  render();

  // L'IA reprend la main si le tour était le sien.
  if (state.mode === "pve" && state.currentTurn === "enemy" && state.phase !== PHASES.OVER) {
    scheduleGameTask(enemyTurn, 700);
  }
  return true;
}

function serializeGameState() {
  return {
    started: state.started,
    mode: "online",
    playerDeckId: state.playerDeckId,
    enemyDeckId: state.enemyDeckId,
    player: state.player,
    enemy: state.enemy,
    selectedBlockerId: state.selectedBlockerId,
    selectedAttackerId: state.selectedAttackerId,
    currentTurn: state.currentTurn,
    phase: state.phase,
    turn: state.turn,
    matchId: state.matchId,
    winner: state.winner,
    log: state.log,
    publishedBy: state.network.playerId,
    publishedAt: Date.now()
  };
}

function applyOnlineState(snapshot, version, room) {
  noterContactOnline();
  const snapshotErrors = validateGameState(snapshot);
  if (snapshotErrors.length > 0) {
    debugEvent("ONLINE_STATE_REJECTED", { version, errors: snapshotErrors });
    setOnlineStatus("État distant invalide ignoré. Nouvelle synchronisation en attente...", true);
    return false;
  }

  // Une partie terminée ne se rouvre pas. Un état distant plus ancien peut
  // encore décrire un héros vivant : l'appliquer le ressusciterait, et la
  // partie repartirait avec un vainqueur déjà désigné. Seule une nouvelle
  // manche, reconnaissable à son identifiant de partie, a le droit de
  // remplacer un état terminal.
  const memeManche = Boolean(snapshot.matchId) && snapshot.matchId === state.matchId;
  if (state.phase === PHASES.OVER && memeManche && snapshot.phase !== PHASES.OVER) {
    debugEvent("ONLINE_STATE_REJECTED", { version, reason: "ressusciterait une partie terminée" });
    return false;
  }

  // Le mode local fait autorité chez lui : une réponse réseau arrivée en
  // retard, après le passage à une partie contre l'IA, ne doit pas écraser
  // la table en cours.
  if (state.started && state.mode !== "online") {
    debugEvent("ONLINE_STATE_REJECTED", { version, reason: `partie locale en cours (${state.mode})` });
    return false;
  }
  const network = { ...state.network, suppressPublish: true, version, dirty: false };
  const incomingMatchId = snapshot.matchId || "";
  const remoteArrivals =
    state.started &&
    incomingMatchId === state.matchId &&
    snapshot.publishedBy !== state.network.playerId
      ? animateOnlineStateTransitions(snapshot)
      : [];
  if (incomingMatchId && incomingMatchId !== state.matchId) {
    state.progressAwarded = false;
    state.lastProgressAwards = [];
  }
  state.mode = "online";
  state.started = Boolean(snapshot.started);
  state.playerDeckId = snapshot.playerDeckId || state.playerDeckId;
  state.enemyDeckId = snapshot.enemyDeckId || state.enemyDeckId;
  state.player = snapshot.player;
  state.enemy = snapshot.enemy;
  // L'état distant fait autorité : on purge le ciblage local avant de l'appliquer.
  clearAttackPreview();
  state.selectedBlockerId = snapshot.selectedBlockerId || null;
  state.selectedAttackerId = snapshot.selectedAttackerId || null;
  state.currentTurn = snapshot.currentTurn || "player";
  state.phase = snapshot.phase || PHASES.MAIN_1;
  state.turn = snapshot.turn || 1;
  state.matchId = incomingMatchId || state.matchId || identifiantUnique();
  state.winner = snapshot.winner || null;
  state.log = Array.isArray(snapshot.log) ? snapshot.log : [];
  state.handoffPending = false;
  state.network = network;
  // L'état distant remplace entièrement les deux camps : aucune empreinte de
  // zone ni aucun verrou d'animation local ne doit lui survivre. Sans cette
  // remise à zéro, une charge d'attaque interrompue par l'arrivée d'une
  // nouvelle partie laissait `isAnimating` fermé, et le joueur ne pouvait
  // plus rien faire de toute la partie.
  reinitialiserEmpreintes();
  isAnimating = false;
  syncProfilesFromRoom(room);
  closeCardDetail();
  closeStartMenu();
  render();
  for (const unit of remoteArrivals) {
    animateSummonArrival(unit, Boolean(unit.sacrificeOnCast?.length));
  }
  state.network.suppressPublish = false;
  debugCheckpoint(state, "applyOnlineState");
  return true;
}

function animateOnlineStateTransitions(snapshot) {
  const arrivals = [];

  for (const sideName of ["player", "enemy"]) {
    const before = state[sideName];
    const after = snapshot[sideName];
    if (!before || !after) continue;

    const drawn = Math.max(0, (before.deck?.length || 0) - (after.deck?.length || 0));
    for (let i = 0; i < drawn; i += 1) {
      animateDrawCard(sideName, after.hand?.at(-(i + 1)), i * 110);
    }

    const beforeBoard = before.board || [];
    const afterBoard = after.board || [];
    const newUnits = afterBoard.filter((unit) => !beforeBoard.some((entry) => entry.uid === unit.uid));
    arrivals.push(...newUnits);

    const addedGraveyard = (after.graveyard || []).slice(before.graveyard?.length || 0);
    const addedExile = (after.exile || []).slice(before.exile?.length || 0);
    const removedUnits = beforeBoard.filter((unit) => !afterBoard.some((entry) => entry.uid === unit.uid));
    let creatureGraveyardArrivals = 0;

    for (const unit of removedUnits) {
      const evolved = newUnits.some((candidate) => candidate.sacrificeOnCast?.includes(unit.id));
      const exiled = addedExile.some((entry) => entry.id === unit.id);
      animateCardDeparture(unit, sideName, evolved ? "decompose" : exiled ? "exile" : "death");
      if (!exiled) {
        creatureGraveyardArrivals += 1;
        animateGraveyardArrival(sideName, unit, evolved ? 520 : 620);
      }
    }

    const additionalGraveyardCards = Math.max(0, addedGraveyard.length - creatureGraveyardArrivals);
    for (let i = 0; i < additionalGraveyardCards; i += 1) {
      animateGraveyardArrival(sideName, addedGraveyard.at(-(i + 1)), 180 + i * 100);
    }
  }

  return arrivals;
}

function markOnlineDirty() {
  if (!state.network.enabled || state.network.suppressPublish || !state.started) return;
  if (!isLocalOnlineController()) return;
  state.network.dirty = true;
}

function scheduleOnlinePublish(force = false) {
  if (!state.network.enabled || state.network.suppressPublish || !state.started) return;
  if (!force && !isLocalOnlineController()) return;
  if (state.network.publishTimer) clearTimeout(state.network.publishTimer);
  state.network.publishTimer = setTimeout(publishOnlineState, 140);
}

async function publishOnlineState() {
  if (!state.network.enabled || state.network.suppressPublish || !state.started) return;
  if (state.network.transport === "peer") {
    const connection = state.network.connection;
    if (!connection?.open) {
      state.network.dirty = true;
      setOnlineStatus("Connexion directe en attente...", true);
      return;
    }
    state.network.version += 1;
    const snapshot = serializeGameState();
    state.network.peerRoom.version = state.network.version;
    state.network.peerRoom.state = snapshot;
    connection.send({
      type: "snapshot",
      version: state.network.version,
      state: snapshot,
      room: state.network.peerRoom
    });
    setOnlineStatus(`Salon direct ${state.network.code} synchronisé. Tu contrôles ${sideDisplayName(state.network.slot)}.`);
    return;
  }
  if (state.network.pending) {
    state.network.dirty = true;
    return;
  }
  state.network.pending = true;

  try {
    const response = await fetch("./api/room/state", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code: state.network.code,
        playerId: state.network.playerId,
        version: state.network.version,
        state: serializeGameState()
      })
    });
    const payload = await response.json();
    if (response.status === 409 && payload.room?.state) {
      applyOnlineState(payload.room.state, payload.room.version, payload.room);
      setOnlineStatus("Une action plus récente a été conservée.", true);
      return;
    }
    // Le serveur a oublié notre inscription : republier n'aboutira jamais
    // tant qu'on n'a pas repris une place dans le salon.
    if (response.status === 403) {
      await rejoindreSalonOnline("Place perdue dans le salon");
      return;
    }
    if (!response.ok) throw new Error(payload.error || "Publication impossible");
    state.network.version = payload.version || state.network.version;
    setOnlineStatus(`Salon ${state.network.code} synchronisé. Tu contrôles ${sideDisplayName(state.network.slot)}.`);
  } catch (error) {
    setOnlineStatus(messageReseau(error, "Publication impossible"), true);
  } finally {
    state.network.pending = false;
    if (state.network.dirty) {
      state.network.dirty = false;
      scheduleOnlinePublish(true);
    }
  }
}

function setOnlineStatus(message, isError = false) {
  if (els.onlineStatus) {
    els.onlineStatus.textContent = message || "";
    els.onlineStatus.hidden = !message;
    els.onlineStatus.classList.toggle("is-error", Boolean(isError));
  }
  // Le message du menu disparaît avec lui : on le redonne en partie, sans
  // quoi une déconnexion de l'adversaire passe totalement inaperçue.
  updateOnlineBanner(message, isError);
}

// Bandeau réseau de la partie. Il ne s'affiche qu'en ligne, et se replie
// tout seul quand la liaison est saine pour ne pas encombrer le plateau.
let onlineBannerTimer = null;

function updateOnlineBanner(message, isError = false) {
  const banner = els.onlineBanner;
  if (!banner) return;
  const enLigne = state.mode === "online" && state.started;
  if (!enLigne || !message) {
    banner.hidden = true;
    return;
  }
  els.onlineBannerText.textContent = message;
  banner.hidden = false;
  banner.classList.toggle("is-error", Boolean(isError));
  window.clearTimeout(onlineBannerTimer);
  // Une erreur reste affichée ; une information s'efface après lecture.
  if (!isError) onlineBannerTimer = window.setTimeout(() => { banner.hidden = true; }, 4000);
}

// Silence prolongé du camp adverse : en direct comme en salon, aucun
// signal ne distinguait « il réfléchit » de « il a fermé son onglet ».
const ONLINE_SILENCE_MS = 8000;
let dernierContactOnline = 0;
let veilleOnlineTimer = null;

function noterContactOnline() {
  dernierContactOnline = Date.now();
}

function surveillerLiaisonOnline() {
  window.clearInterval(veilleOnlineTimer);
  if (state.mode !== "online") return;
  noterContactOnline();
  veilleOnlineTimer = window.setInterval(() => {
    if (state.mode !== "online" || !state.started) return;
    const silence = Date.now() - dernierContactOnline;
    if (silence > ONLINE_SILENCE_MS) {
      updateOnlineBanner(
        `Aucune nouvelle de ${sideDisplayName(state.network.slot === "player" ? "enemy" : "player")} depuis ${Math.round(silence / 1000)} s.`,
        true
      );
    }
  }, 2000);
}

function isLocalOnlineController() {
  if (state.mode !== "online") return true;
  if (!state.network.slot) return false;
  return state.network.slot === state.currentTurn;
}

// =====================================================================
// Orientation de la table
// ---------------------------------------------------------------------
// Le camp que ce navigateur contrôle occupe TOUJOURS le bas de l'écran,
// et l'autre le haut. En solo et en local, le camp du bas est `player`.
// En ligne, le salon attribue les places : le joueur qui reçoit le slot
// `enemy` se voyait jusqu'ici en haut, avec les cartes de son adversaire
// en bas — chacun jouait la table de l'autre.
//
// L'état de partie, lui, ne change jamais : `player` et `enemy` gardent
// leur sens pour les règles et pour le réseau. Seule la traduction vers
// les nœuds de l'écran connaît la perspective, et elle est ici.
// =====================================================================

function sideDuBas() {
  return state.mode === "online" && state.network.slot === "enemy" ? "enemy" : "player";
}

function sideDuHaut() {
  return sideDuBas() === "player" ? "enemy" : "player";
}

// Position à l'écran d'un camp logique : « player » = en bas, « enemy » =
// en haut. C'est le seul traducteur ; tous les sélecteurs DOM nommés par
// camp passent par lui.
function positionDe(sideName) {
  return sideName === sideDuBas() ? "player" : "enemy";
}

// Réciproque : quel camp logique occupe cette position à l'écran. Sert aux
// commandes de l'interface, qui désignent un emplacement, pas un camp.
function sideAlaPosition(position) {
  return position === "player" ? sideDuBas() : sideDuHaut();
}

// La composition vient de decks.mjs, partagee avec la page d impression :
// game.js n ajoute que l identifiant d instance propre a la partie.
function makeDeck(side, deckSpec) {
  const deck = buildDeck(deckSpec, { cards: state.cards, lands: state.lands, spells: state.spells });
  return deck.map((card, index) => withUid(card, side, index));
}

function makeInvocations(side, deckSpec) {
  const cards = buildExtraCards(deckSpec, { cards: state.cards, lands: state.lands, spells: state.spells });
  return cards.map((card, index) => ({
    card: withUid(card, `${side}-invocation`, index),
    granted: false
  }));
}

function withUid(card, side, copy) {
  return {
    ...card,
    uid: `${side}-${card.id}-${copy}-${identifiantUnique()}`
  };
}

function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function beginTurn(side, firstTurn = false) {
  if (!side || state.phase === PHASES.OVER) return false;
  const turnKey = makeTurnStartKey(state.matchId, state.turn, side.side);
  if (turnKey === lastTurnStartKey) {
    debugEvent("TURN_START_REJECTED", { reason: "duplicate", turnKey });
    return false;
  }
  lastTurnStartKey = turnKey;
  state.currentTurn = side.side;
  state.phase = PHASES.MAIN_1;
  side.landPlayed = false;
  debugEvent("TURN_START", { side: side.side, turn: state.turn, firstTurn });
  advanceSurvivalCounters(side);
  untapPermanents(side);
  advanceDelayedReturns(side);

  if (!firstTurn) draw(side, 1);

  if (state.phase === PHASES.OVER) return false;

  logEvent(`${sideDisplayName(side.side)} commence son tour. Phase principale : pose un terrain ou lance une carte.`);
  if (state.mode !== "pvp" && isHumanSide(side.side)) {
    sound.play("turn.start");
    effects.play("turn", {
      text: side.side === "player" ? "VOTRE TOUR" : `TOUR DE ${sideDisplayName(side.side).toUpperCase()}`,
      element: side.side === "player" ? "light" : "dark",
      ...turnAnnouncementArtwork(side)
    });
  }
  debugCheckpoint(state, "beginTurn");
  return true;
}

function advanceSurvivalCounters(side) {
  for (const creature of side.board) {
    creature.survivedTurns = Math.max(0, Number(creature.survivedTurns) || 0) + 1;
    if (creature.id === "roi-sorcier-connor") {
      buffUnits([creature], 1, 1);
      pushVisualEffect("buff", side.side, "Connor +1/+1");
      logEvent(`La foi grandissante renforce ${creature.name} : +1/+1.`);
      debugEvent("BUFF", { source: creature.id, target: creature.uid, attack: 1, life: 1, permanent: true });
    }
  }
}

function advanceDelayedReturns(side) {
  const ready = tickDelayedReturns(side.graveyard);
  for (const buried of ready) {
    if (side.board.length >= MAX_BOARD) {
      if (!buried.returnBlockedNotified) {
        buried.returnBlockedNotified = true;
        logEvent(`${buried.name} a terminé son errance, mais attend une place sur le champ de bataille.`);
      }
      continue;
    }

    const index = side.graveyard.findIndex((entry) => entry.uid === buried.uid);
    if (index < 0) continue;
    side.graveyard.splice(index, 1);
    const returningDaemon = isDaemonCard(buried);
    const source = returningDaemon
      ? state.cards.find((entry) => entry.id === DAEMON_ID) || buried
      : state.cards.find((entry) => entry.id === buried.id) || buried;
    const previousDaemonForm = Math.max(1, Number(buried.daemonFormLevel) || 1);
    const nextDaemonForm = returningDaemon
      ? Math.min(daemonFormCount(source), previousDaemonForm + 1)
      : 1;
    const daemonEvolved = returningDaemon && nextDaemonForm > previousDaemonForm;
    const unit = createUnit(
      returningDaemon ? { ...source, daemonFormLevel: nextDaemonForm } : source,
      side.side
    );
    side.board.push(unit);
    triggerOnPlay(unit, side);

    if (returningDaemon) {
      const opponent = getOpponent(side);
      const damage = Math.max(0, Math.trunc(Number(source.returnDamage) || 1));
      const targets = opponent.board.map((target) => ({
        target,
        node: boardCardNode(target.uid, opponent.side)
      }));
      for (const { target, node } of targets) {
        const result = damageCreature(target, damage, unit.id);
        if (result.status === "applied") {
          effects.play("damage", { target: node, element: "water", text: `-${result.applied}` });
        }
      }
      if (targets.length > 0) {
        logEvent(`${unit.name} inflige ${damage} blessure à chaque créature adverse.`);
      }
      debugEvent("EFFECT_TRIGGERED", {
        source: unit.id,
        trigger: "daemonReturnDamage",
        controller: side.side,
        targets: targets.map(({ target }) => target.uid),
        damage
      });
    }

    cleanupBoards();
    pushVisualEffect("summon", side.side, returningDaemon ? `Forme ${unit.daemonFormLevel}` : "Retour éternel");
    logEvent(
      returningDaemon
        ? daemonEvolved
          ? `${unit.name} revient après deux tours sous sa forme ${unit.daemonFormLevel} avec +1/+1.`
          : `${unit.name} revient après deux tours sous sa forme ultime.`
        : `${unit.name} revient de sa malédiction.`
    );
    debugEvent("EFFECT_TRIGGERED", { source: unit.id, trigger: "delayedReturn", controller: side.side });
    scheduleGameTask(() => animateSummonArrival(unit, false), 80);
  }
}

function untapPermanents(side) {
  for (const land of side.lands) {
    land.tapped = false;
  }

  for (const creature of side.board) {
    if (creature.stunTurns > 0) {
      creature.stunTurns -= 1;
      creature.tapped = true;
    } else {
      creature.tapped = false;
    }
    creature.attacking = false;
    creature.hasAttacked = false;
    creature.blocking = null;
    creature.blockedBy = null;
  }
}

function draw(side, amount, options = {}) {
  // La perte de vie de la fatigue passe par le point de mutation unique :
  // mourir de bibliothèque vide ferme la partie comme n'importe quel coup.
  const events = drawFromDeck(side, amount, {
    onFatigue: (degats) => changeLife(side, -degats, "fatigue")
  });
  let drawIndex = 0;
  for (const event of events) {
    if (event.type === "fatigue") {
      logEvent(`${sideDisplayName(side.side)} n'a plus de cartes en bibliothèque et perd 1 point de vie.`);
      debugEvent("DAMAGE", { source: "fatigue", target: side.side, amount: event.damage });
      continue;
    }
    if (options.animate !== false) animateDrawCard(side.side, event.card, drawIndex * 110);
    debugEvent("DRAW", { side: side.side, cardId: event.card.id, uid: event.card.uid });
    drawIndex += 1;
  }
  checkVictory();
  return events;
}

function playCardFromHand(side, uid) {
  if (isAnimating || !canActInMain(side)) return;
  if (state.mode === "online" && state.network.slot !== side.side) return;
  const cardIndex = side.hand.findIndex((card) => card.uid === uid);
  if (cardIndex < 0) return;

  const card = side.hand[cardIndex];
  if (isLand(card)) {
    playLand(side, cardIndex);
    return;
  }

  if (isSpell(card)) {
    playSpell(side, cardIndex);
    return;
  }

  playCreature(side, cardIndex);
}

function playLand(side, cardIndex) {
  if (isAnimating || !canActInMain(side)) return false;
  const land = side.hand[cardIndex];
  if (!land || !isLand(land)) return false;
  if (side.landPlayed) {
    logEvent(`${sideDisplayName(side.side)} a déjà joué un terrain ce tour-ci.`);
    render();
    return false;
  }

  markOnlineDirty();
  sound.play("card.place");
  if (side.side === "enemy") animateEnemyPlay(els.enemyLands, land);
  side.hand.splice(cardIndex, 1);
  side.lands.push({
    ...land,
    // Les terrains puissants arrivent engagés : ils ne produisent qu'au tour
    // suivant, sans quoi une capitale à 2 mana ferait sauter une étape de
    // développement dès le tour où on la pose.
    tapped: Boolean(land.entersTapped),
    enteredTurn: state.turn
  });
  side.landPlayed = true;
  logEvent(
    land.entersTapped
      ? `${sideDisplayName(side.side)} pose ${land.name}, qui s'éveillera au prochain tour.`
      : `${sideDisplayName(side.side)} pose ${land.name}.`
  );
  debugEvent("CARD_PLAYED", { side: side.side, cardId: land.id, uid: land.uid, kind: "land" });
  debugCheckpoint(state, "playLand");
  render();
  const landNode = (side.side === "player" ? els.playerLands : els.enemyLands)
    ?.querySelector(`.land-permanent[data-uid="${cssAttr(land.uid)}"]`);
  effects.play("land", {
    target: landNode,
    element: land.family,
    text: land.entersTapped ? "En sommeil" : `+${landEnergy(land)} mana`
  });
  return true;
}

function playCreature(side, cardIndex) {
  if (isAnimating || !canActInMain(side)) return false;
  const card = side.hand[cardIndex];
  if (!card || !isCreature(card)) return false;
  if (!isDivineUnlocked(side, card)) {
    logEvent(`${card.name} reste verrouillé : sa condition d'invocation divine n'est pas remplie.`);
    render();
    return false;
  }

  if (!canFitCreatureOnBoard(side, card)) {
    logEvent("Le champ de bataille est plein.");
    render();
    return false;
  }

  if (!canPay(side, card)) {
    rejectCardAction(card.uid, manaPaymentError(side, card, ` pour lancer ${card.name}`));
    render();
    return false;
  }

  markOnlineDirty();
  if (!payMana(side, card)) return false;
  sound.play("creature.summon");
  if (side.side === "enemy") animateEnemyPlay(els.enemyBoard, card);
  side.hand.splice(cardIndex, 1);
  sacrificeInvocationMaterials(side, card);
  const unit = createUnit(card, side.side);
  side.board.push(unit);
  logEvent(`${sideDisplayName(side.side)} lance ${unit.name}.`);
  debugEvent("CARD_PLAYED", { side: side.side, cardId: card.id, uid: unit.uid, kind: "creature" });
  triggerOnPlay(unit, side);
  cleanupBoards();
  checkVictory();
  render();
  animateSummonArrival(unit, Boolean(card.sacrificeOnCast?.length));
  debugCheckpoint(state, "playCreature");
  return true;
}

function invocationMaterialUnits(side, card) {
  const available = [...side.board];
  const units = [];
  for (const id of card.sacrificeOnCast || []) {
    const index = available.findIndex((unit) => unit.id === id && unit.currentLife > 0);
    if (index < 0) return [];
    units.push(available[index]);
    available.splice(index, 1);
  }
  return units;
}

function canFitCreatureOnBoard(side, card) {
  const materials = invocationMaterialUnits(side, card);
  const required = card.sacrificeOnCast?.length || 0;
  const removed = materials.length === required ? materials.length : 0;
  return side.board.length - removed < MAX_BOARD;
}

function sacrificeInvocationMaterials(side, card) {
  if (!card.sacrificeOnCast?.length) return;
  const materials = invocationMaterialUnits(side, card);
  if (materials.length !== card.sacrificeOnCast.length) return;
  for (const unit of materials) {
    unit.invocationSacrifice = true;
    animateCardDeparture(unit, side.side, "decompose");
    unit.currentLife = 0;
  }
  const subject = materials.map((unit) => unit.name).join(" et ");
  logEvent(
    `${subject} ${materials.length > 1 ? "sont sacrifiés" : "est sacrifié"} pour invoquer ${card.name}.`
  );
  cleanupBoards();
}

function playSpell(side, cardIndex) {
  if (isAnimating || !canActInMain(side)) return false;
  const card = side.hand[cardIndex];
  if (!card || !isSpell(card)) return false;
  if (!canPay(side, card)) {
    rejectCardAction(card.uid, manaPaymentError(side, card, ` pour lancer ${card.name}`));
    render();
    return false;
  }

  markOnlineDirty();
  if (!payMana(side, card)) return false;
  sound.play("spell.cast");
  if (side.side === "enemy") animateEnemyPlay(els.enemyBoard, card);
  const visualBefore = captureBoardVisualState();
  side.hand.splice(cardIndex, 1);
  side.graveyard.push({ ...card, uid: `${side.side}-grave-${card.id}-${identifiantUnique()}` });
  animateGraveyardArrival(side.side, card, 180);
  logEvent(`${sideDisplayName(side.side)} lance ${card.name}.`);
  debugEvent("CARD_PLAYED", { side: side.side, cardId: card.id, uid: card.uid, kind: "spell" });
  applySpellEffect(card, side);
  cleanupBoards();
  checkVictory();
  render();
  animateSpellResolution(card, side, visualBefore);
  debugCheckpoint(state, "playSpell");
  return true;
}

// Style Hearthstone : pendant tout ton tour tu peux poser des cartes.
function canActInMain(side) {
  return !gameplayPaused && Boolean(side) && canTakeMainAction(state, side.side);
}

// Tous les terrains dégagés sont mobilisables : la couleur ne contraint plus
// que la part plafonnée du coût, pas son total.
function untappedLandsFor(side) {
  return untappedLandsForCard(side);
}

function canPay(side, card) {
  if (isLand(card)) return canActInMain(side) && !side.landPlayed;
  return canPayCard(side, card);
}

function payMana(side, card) {
  const untappedBefore = new Set(side.lands.filter((land) => !land.tapped).map((land) => land.uid));
  const paid = payCardCost(side, card);
  if (!paid) return false;
  const spent = side.lands.filter((land) => untappedBefore.has(land.uid) && land.tapped).map((land) => land.uid);
  scheduleGameTask(() => {
    const row = side.side === "player" ? els.playerLands : els.enemyLands;
    for (const uid of spent.slice(0, 6)) {
      const node = row?.querySelector(`.land-permanent[data-uid="${cssAttr(uid)}"]`);
      effects.play("mana-spend", { target: node, element: card.family });
    }
    effects.play("mana-spend", {
      target: commanderNode(side.side)?.querySelector(".energy-orb"),
      element: card.family,
      text: spent.length ? `-${spent.length}` : "Mana"
    });
  }, 0);
  return true;
}

// Ce qui manque pour payer. Depuis le plafond de mana coloré, une carte peut
// buter soit sur le total de mana, soit sur la seule part de couleur : on
// retient le blocage le plus fort. Le compte porte sur l'énergie produite,
// pas sur le nombre de terrains, depuis que les capitales en rendent deux.
function manaShortfall(side, card) {
  const requirements = manaRequirements(card);
  if (!requirements) return 0;
  const untapped = untappedLandsFor(side, card);
  const energie = (filtre) => untapped.filter(filtre).reduce((total, land) => total + landEnergy(land), 0);
  let manque = requirements.total - energie(() => true);
  for (const [family, amount] of requirements.colored) {
    manque = Math.max(manque, amount - energie((land) => landProduces(land, family)));
  }
  return Math.max(0, manque);
}

// Le message énonce la règle complète — « il faut 2 vert + 3 libres » — pour
// que le joueur voie que le reste du coût accepte n'importe quel terrain.
function manaPaymentError(side, card, suffix = "") {
  const requirements = manaRequirements(card);
  if (!requirements) return `Mana insuffisant${suffix}.`;
  // Le message parle en mana, jamais en terrains : un seul terrain peut en
  // rendre deux, et un terrain polyvalent n'en rend qu'un sur deux couleurs.
  const parts = requirements.colored.map(
    ([family, amount]) => `${amount} mana${amount > 1 ? "s" : ""} ${family.toLowerCase()}${amount > 1 ? "s" : ""}`
  );
  if (requirements.generic > 0) {
    parts.push(`${requirements.generic} mana${requirements.generic > 1 ? "s" : ""} de n'importe quelle couleur`);
  }
  if (parts.length === 0) return `Mana insuffisant${suffix}.`;
  return `Mana insuffisant${suffix} : il faut ${parts.join(" + ")}.`;
}

function daemonFormCount(card) {
  return Math.max(1, Array.isArray(card?.daemonForms) ? card.daemonForms.length : 1);
}

function isDaemonCard(card) {
  return card?.id === DAEMON_ID || card?.daemonBaseId === DAEMON_ID;
}

function hasDelayedReturn(card) {
  const delay = card?.returnDelayTurns;
  return delay !== null && delay !== undefined && delay !== "" && Number.isFinite(Number(delay));
}

function applyDaemonForm(unit, card) {
  const forms = Array.isArray(card.daemonForms) ? card.daemonForms : [];
  const level = Math.min(
    Math.max(1, forms.length),
    Math.max(1, Math.trunc(Number(card.daemonFormLevel) || 1))
  );
  const formReference = forms[level - 1] || {};
  const tokenForm = level > 1
    ? state.tokens.find((token) => token.id === formReference.tokenId)
    : null;
  const form = { ...formReference, ...(tokenForm || {}) };
  const bonus = level - 1;
  const baseAttack = finiteNumber(card.attack);
  const baseLife = finiteNumber(card.life);

  unit.id = form.id || unit.id;
  unit.daemonBaseId = DAEMON_ID;
  unit.daemonFormLevel = level;
  unit.name = form.name || unit.name;
  unit.subtitle = form.subtitle || unit.subtitle;
  unit.abilityName = form.abilityName || unit.abilityName;
  unit.abilityText = form.abilityText || unit.abilityText;
  unit.flavor = form.flavor || form.phrase || unit.flavor;
  unit.image = form.image || unit.image;
  unit.video = form.video || "";
  unit.art = form.art || unit.art;
  unit.type = form.type || unit.type;
  unit.keywords = form.keywords || unit.keywords;
  unit.palette = form.palette || unit.palette;
  unit.cost = level > 1 ? 0 : unit.cost;
  unit.manaCost = level > 1 ? { generic: 0 } : unit.manaCost;
  unit.token = level > 1;
  unit.returnDelayTurns = level >= daemonFormCount(card) ? null : unit.returnDelayTurns;
  unit.attack = finiteNumber(form.attack, baseAttack + bonus);
  unit.life = finiteNumber(form.life, baseLife + bonus);
  unit.maxLife = unit.life;
  unit.currentLife = unit.life;
  return unit;
}

function createUnit(card, owner) {
  const unit = {
    ...card,
    owner,
    uid: `${owner}-unit-${card.id}-${identifiantUnique()}`,
    maxLife: card.life,
    currentLife: card.life,
    survivedTurns: 0,
    returnInTurns: null,
    returnBlockedNotified: false,
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: false
  };
  return isDaemonCard(card) ? applyDaemonForm(unit, card) : unit;
}

// Fabrique commune aux jetons : leur fiche vit dans data/tokens.json, comme
// n'importe quelle carte, et le moteur la lit au lieu de la recopier. Le
// repli conserve le comportement si le fichier manque.
function creerJeton(id, owner, repli) {
  const modele = state.tokens.find((carte) => carte.id === id);
  if (modele) return { ...createUnit(modele, owner), token: true };
  return repli();
}

function createToken(owner) {
  return creerJeton("familier-aile", owner, () => createTokenRepli(owner));
}

function createTokenRepli(owner) {
  const source = state.cards.find((card) => card.id === "marinehote");
  const familiarImage = "Images/Familliers.png";
  return {
    id: "familier-aile",
    kind: "creature",
    uid: `${owner}-token-${identifiantUnique()}`,
    owner,
    name: "Familier ailé",
    subtitle: "Invocation loyale",
    family: "Aube",
    type: "Creature - Familier",
    cost: 0,
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Vol"],
    abilityName: "Ailes gardiennes",
    abilityText: "Cette créature ne peut être bloquée que par une créature avec le vol ou la portée.",
    flavor: "",
    image: familiarImage,
    palette: source.palette,
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

function createZombie(owner) {
  return creerJeton("zombie-ressuscite", owner, () => createZombieRepli(owner));
}

function createZombieRepli(owner) {
  const source = state.cards.find((card) => card.id === "morts-vivants");
  return {
    id: "zombie-ressuscite",
    kind: "creature",
    uid: `${owner}-zombie-${identifiantUnique()}`,
    owner,
    name: "Zombie ressuscité",
    subtitle: "Serviteur de tombe",
    family: "Noir",
    type: "Créature - Zombie",
    cost: 0,
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Horde"],
    abilityName: "Chair relevée",
    abilityText: "Jeton créé par Morts vivants.",
    flavor: "",
    image: "Images/Morts vivants.PNG",
    palette: source.palette,
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

function createUlgodSkeleton(owner) {
  return creerJeton("squelette-ulgod", owner, () => createUlgodSkeletonRepli(owner));
}

function createUlgodSkeletonRepli(owner) {
  const source = state.spells.find((card) => card.id === "largage-ulgod");
  return {
    id: "squelette-ulgod",
    kind: "creature",
    uid: `${owner}-ulgod-skeleton-${identifiantUnique()}`,
    owner,
    name: "Squelette d'Ulgod",
    subtitle: "Renfort tombé des enfers",
    family: "Rouge",
    type: "Créature - Squelette",
    cost: 0,
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Horde"],
    abilityName: "Légion larguée",
    abilityText: "Jeton créé par Largage d'Ulgod.",
    flavor: "",
    // Le jeton portait l'illustration du SORT qui l'invoque : sur le champ
    // de bataille, deux squelettes affichaient donc l'image du largage.
    // Ils ont maintenant la leur.
    image: "Images/Squelette.png",
    palette: source?.palette || {
      primary: "#b34120",
      secondary: "#ffb45a",
      deep: "#2b0d08"
    },
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

function createGuardian(owner) {
  return creerJeton("gardien-nature", owner, () => createGuardianRepli(owner));
}

function createSheep(owner) {
  return creerJeton("mouton-jeton", owner, () => ({
    id: "mouton-jeton",
    kind: "creature",
    uid: `${owner}-sheep-${identifiantUnique()}`,
    owner,
    name: "Mouton",
    subtitle: "Une menace devenue laine",
    family: "Incolore",
    type: "Jeton - Mouton",
    cost: 0,
    manaCost: { generic: 0 },
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Jeton"],
    abilityName: "Bêlement confus",
    abilityText: "Créé par Métamorphose.",
    flavor: "",
    image: "Images/Mouton.png",
    palette: { primary: "#7b776c", secondary: "#f4e7c5", deep: "#24211d" },
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  }));
}

function createGuardianRepli(owner) {
  const source = state.cards.find((card) => card.id === "protecteurs-nature");
  return {
    id: "gardien-nature",
    kind: "creature",
    uid: `${owner}-guardian-${identifiantUnique()}`,
    owner,
    name: "Gardien de la nature",
    subtitle: "Renfort appelé",
    family: "Vert",
    type: "Créature - Gardien",
    cost: 0,
    attack: 2,
    life: 2,
    maxLife: 2,
    currentLife: 2,
    keywords: ["Portée"],
    abilityName: "Garde vivante",
    abilityText: "Jeton créé par Appel de la meute.",
    flavor: "",
    image: "Images/Protécteurs de la nature.PNG",
    palette: source.palette,
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

// Le Générateur antique fait sortir la VRAIE carte « Robot antique drone »,
// avec son illustration et son numéro de collection. Le jeton recopié ici
// portait l'image du Générateur lui-même : sur le champ de bataille, deux
// drones affichaient donc la machine qui les avait produits.
// `token: true` marque seulement qu'ils ne viennent pas de la main.
function createAncientDrone(owner) {
  const source = state.cards.find((card) => card.id === "robot-antique-drone");
  if (source) return { ...createUnit(source, owner), token: true };

  // Repli si le catalogue n'est pas chargé : la chaîne doit produire quand même.
  return {
    id: "robot-antique-drone",
    kind: "creature",
    uid: `${owner}-ancient-drone-${identifiantUnique()}`,
    owner,
    name: "Robot antique drone",
    subtitle: "Éclaireur du réseau oublié",
    family: "Incolore",
    type: "Créature - Robot antique",
    cost: 1,
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Robot antique"],
    abilityName: "Signal du réseau",
    abilityText: "Robot antique : les autres Robots antiques le reconnaissent.",
    flavor: "",
    image: "Images/Robot antique drone.png",
    palette: { primary: "#6c7683", secondary: "#c3d0dc", deep: "#141a20" },
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

// La ruche fait éclore la VRAIE carte « Parasite Larve », avec son
// illustration, son texte et son numéro de collection. Elle était autrefois
// recopiée à la main ici, sous un autre nom et avec l'image du Parasite
// adulte : la carte existe désormais, c'est elle qui fait foi.
// `token: true` marque seulement qu'elle n'est pas venue de la main.
function createParasiteLarva(owner) {
  const source = state.cards.find((card) => card.id === "parasite-larve");
  if (source) return { ...createUnit(source, owner), token: true };

  // Repli si le catalogue n'a pas été chargé : la ruche doit pondre quand même.
  return {
    id: "parasite-larve",
    kind: "creature",
    uid: `${owner}-parasite-larva-${identifiantUnique()}`,
    owner,
    name: "Parasite Larve",
    subtitle: "Progéniture de la ruche",
    family: "Vert",
    type: "Créature - Parasite",
    cost: 1,
    attack: 1,
    life: 1,
    maxLife: 1,
    currentLife: 1,
    keywords: ["Parasite"],
    abilityName: "Sang de la colonie",
    abilityText: "Parasite : la ruche la compte parmi les siens.",
    flavor: "",
    image: "Images/Parasite Larve.png",
    palette: { primary: "#4e6a35", secondary: "#c1d77d", deep: "#0f170b" },
    tapped: false,
    stunTurns: 0,
    createdTurn: state.turn,
    attacking: false,
    blocking: null,
    blockedBy: null,
    token: true
  };
}

function captureBoardVisualState() {
  const snapshot = new Map();
  for (const side of [state.player, state.enemy]) {
    for (const unit of side?.board || []) {
      snapshot.set(unit.uid, {
        side: side.side,
        attack: finiteNumber(unit.attack),
        life: finiteNumber(unit.currentLife),
        maxLife: finiteNumber(unit.maxLife),
        stunTurns: finiteNumber(unit.stunTurns),
        family: unit.family
      });
    }
  }
  return snapshot;
}

// Traduit les mutations réelles du moteur en feedback visuel. Cette passe
// compare l'état avant/après : un nouveau sort profite donc automatiquement
// des dégâts, soins, buffs, gels et invocations sans ajouter un bloc
// d'animation spécifique dans sa règle.
function animateSpellResolution(card, side, before = new Map()) {
  const profile = effectProfileForCard(card);
  const opponent = getOpponent(side);
  const changedTargets = [];

  for (const currentSide of [state.player, state.enemy]) {
    for (const unit of currentSide.board) {
      const previous = before.get(unit.uid);
      const node = boardCardNode(unit.uid, currentSide.side);
      if (!previous) {
        effects.play(profile.kind === "resurrect" ? "resurrect" : "summon", {
          target: node,
          element: unit.family,
          text: profile.kind === "resurrect" ? "Réanimation" : "Invocation"
        });
        changedTargets.push(node);
        continue;
      }

      const attackDelta = finiteNumber(unit.attack) - previous.attack;
      const maxLifeDelta = finiteNumber(unit.maxLife) - previous.maxLife;
      const lifeDelta = finiteNumber(unit.currentLife) - previous.life;
      if (attackDelta !== 0 || maxLifeDelta !== 0) {
        const signAttack = attackDelta > 0 ? `+${attackDelta}` : String(attackDelta);
        const signLife = maxLifeDelta > 0 ? `+${maxLifeDelta}` : String(maxLifeDelta);
        const label = attackDelta !== 0 && maxLifeDelta !== 0
          ? `${signAttack}/${signLife}`
          : attackDelta !== 0
            ? `${signAttack} ATQ`
            : `${signLife} VIE`;
        effects.play(attackDelta < 0 || maxLifeDelta < 0 ? "debuff" : "buff", {
          target: node,
          element: card.family,
          text: label
        });
        changedTargets.push(node);
      } else if (lifeDelta < 0) {
        const damage = Math.abs(lifeDelta);
        effects.play("damage", {
          target: node,
          element: card.family,
          text: String(lifeDelta),
          important: damage >= 6,
          intensity: Math.min(1.8, 0.65 + damage / 10)
        });
        changedTargets.push(node);
      } else if (lifeDelta > 0) {
        effects.play("heal", { target: node, element: unit.family, text: `+${lifeDelta}` });
        changedTargets.push(node);
      }
      if (finiteNumber(unit.stunTurns) > previous.stunTurns) {
        effects.play("freeze", { target: node, element: "water", text: "Gel" });
        changedTargets.push(node);
      }
    }
  }

  const alliedBoard = side.side === "player" ? els.playerBoard : els.enemyBoard;
  const enemyBoard = opponent.side === "player" ? els.playerBoard : els.enemyBoard;
  const target = changedTargets.find(Boolean)
    || (profile.target === "ally" ? alliedBoard : profile.target === "enemy" ? enemyBoard : els.boardStage);
  const source = commanderNode(side.side)?.querySelector(".energy-orb") || commanderNode(side.side);
  const important = finiteNumber(card.cost) >= 7 || /divin|apocalypse|damnation|desolation/i.test(`${card.type} ${card.name}`);

  if (profile.kind === "draw") {
    effects.play("spell", {
      source,
      target: matZone(side.side, "library") || target,
      element: profile.element,
      important
    });
  } else if (profile.kind === "projectile" || profile.kind === "spell") {
    effects.play(profile.kind, { source, target, element: profile.element, important });
  } else if (changedTargets.length === 0) {
    effects.play(profile.kind, { target, element: profile.element, important });
  }
}

function applySpellEffect(card, side) {
  const opponent = getOpponent(side);
  debugEvent("EFFECT_TRIGGERED", { source: card.id, effect: card.effect, controller: side.side });

  if (card.effect === "dealHero3") {
    changeLife(opponent, -(3), "dealHero3");
    logEvent(`${card.name} inflige 3 blessures au héros adverse.`);
  }

  if (card.effect === "dealAllEnemies2") {
    for (const target of opponent.board) damageCreature(target, 2, card.id);
    logEvent(`${card.name} inflige 2 blessures à toutes les créatures adverses.`);
  }

  if (card.effect === "dealAllEnemies3") {
    for (const target of opponent.board) damageCreature(target, 3, card.id);
    logEvent(`${card.name} inflige 3 blessures à toutes les créatures adverses.`);
  }

  // Quatre lancers, ni plus ni moins - le premier pile n'interrompt rien.
  // Chaque face ajoute 2 blessures, sur les creatures ADVERSES seulement.
  // Esperance : deux faces, donc 4 blessures, avec 6 % de coup blanc et
  // 6 % de balayage a 8.
  if (card.effect === "impactStellaire") {
    const LANCERS = 4;
    let faces = 0;
    for (let jet = 0; jet < LANCERS; jet += 1) {
      if (Math.random() < 0.5) faces += 1;
    }

    const degats = faces * 2;
    animerPieceStellaire(faces, LANCERS);
    if (degats > 0) {
      for (const target of [...opponent.board]) damageCreature(target, degats, card.id);
      pushVisualEffect("hit", opponent.side, `-${degats}`);
    }
    debugEvent("EFFECT_TRIGGERED", { source: card.id, effect: "impactStellaire", faces, degats });
    logEvent(
      faces === 0
        ? `${card.name} : quatre piles, le ciel reste silencieux.`
        : `${card.name} : ${faces} face(s) sur ${LANCERS}, ${degats} blessures à toutes les créatures adverses.`
    );
  }

  if (card.effect === "tridentUmi") {
    for (const target of opponent.board) damageCreature(target, 3, card.id);
    changeLife(opponent, -(2), "tridentUmi");
    pushVisualEffect("hit", opponent.side, "-2");
    logEvent(`${card.name} inflige 3 blessures à toutes les créatures adverses et 2 au commandant adverse.`);
  }

  // Fléau symétrique : il emporte aussi les créatures de celui qui le lance.
  if (card.effect === "desolation") {
    const emportees = side.board.length + opponent.board.length;
    for (const unit of [...side.board, ...opponent.board]) unit.currentLife = 0;
    pushVisualEffect("hit", opponent.side, "Ruine");
    logEvent(
      emportees > 0
        ? `${card.name} ne laisse rien debout : ${emportees} créature(s) détruite(s), des deux camps.`
        : `${card.name} balaie un champ de bataille déjà vide.`
    );
  }

  if (card.effect === "livreClaudia") {
    draw(side, 3);
    changeLife(side, -(2), "livreClaudia");
    pushVisualEffect("hit", side.side, "-2");
    logEvent(`${card.name} livre trois pages de savoir et réclame 2 points de vie.`);
  }

  if (card.effect === "buffTeamAttack1") {
    for (const ally of side.board) ally.attack += 1;
    logEvent(`${card.name} donne +1 force aux créatures alliées.`);
  }

  if (card.effect === "drainHero2") {
    changeLife(opponent, -(2), "drainHero2");
    changeLife(side, 2, "drainHero2");
    logEvent(`${card.name} draine 2 points de vie.`);
  }

  if (card.effect === "destroyStrongest") {
    const target = strongestCreature(opponent.board);
    if (target) {
      target.currentLife = 0;
      logEvent(`${card.name} détruit ${target.name}.`);
    }
  }

  if (card.effect === "metamorphoseSheep") {
    const target = strongestCreature(opponent.board);
    const index = target ? opponent.board.findIndex((unit) => unit.uid === target.uid) : -1;
    if (target && index >= 0) {
      animateCardDeparture(target, opponent.side, "decompose");
      const sheep = createSheep(opponent.side);
      opponent.board.splice(index, 1, sheep);
      if (state.selectedAttackerId === target.uid || state.selectedBlockerId === target.uid) {
        resetAttackState();
      }
      pushVisualEffect("summon", opponent.side, "Mouton 1/1");
      debugEvent("EFFECT_TRIGGERED", {
        source: card.id,
        effect: "metamorphoseSheep",
        target: target.id,
        replacement: sheep.id
      });
      logEvent(`${card.name} transforme ${target.name} en Mouton 1/1.`);
    } else {
      logEvent(`${card.name} ne trouve aucune créature à transformer.`);
    }
  }

  if (card.effect === "hubrisFall") {
    const creatures = opponent.board.length;
    const target = strongestCreature(opponent.board);
    if (target) target.currentLife = 0;
    changeLife(opponent, -(creatures), "hubrisFall");
    if (creatures > 0) pushVisualEffect("hit", opponent.side, `-${creatures}`);
    logEvent(
      target
        ? `${card.name} détruit ${target.name} et inflige ${creatures} blessure(s) au héros adverse.`
        : `${card.name} ne trouve aucun orgueil à abattre.`
    );
  }

  if (card.effect === "createTwoZombies") {
    let created = 0;
    while (created < 2 && side.board.length < MAX_BOARD) {
      side.board.push(createZombie(side.side));
      created += 1;
    }
    if (created > 0) logEvent(`${card.name} crée ${created} Zombie(s) 1/1.`);
  }

  if (card.effect === "createTwoSkeletons") {
    let created = 0;
    while (created < 2 && side.board.length < MAX_BOARD) {
      side.board.push(createUlgodSkeleton(side.side));
      created += 1;
    }
    if (created > 0) {
      pushVisualEffect("summon", side.side, `${created} squelette${created > 1 ? "s" : ""}`);
      logEvent(`${card.name} crée ${created} Squelette(s) d'Ulgod 1/1.`);
    }
  }

  if (card.effect === "freezeStrongest") {
    const target = strongestCreature(opponent.board);
    freezeCreature(target);
    if (target) logEvent(`${card.name} engage ${target.name}.`);
  }

  if (card.effect === "drawTwo") {
    draw(side, 2);
    logEvent(`${card.name} fait piocher deux cartes.`);
  }

  if (card.effect === "drawThree") {
    draw(side, 3);
    logEvent(`${card.name} fait piocher trois cartes.`);
  }

  if (card.effect === "timelessRivalry") {
    const ally = strongestCreature(side.board);
    const enemy = strongestCreature(opponent.board);
    if (!ally || !enemy) {
      logEvent(`${card.name} ne trouve pas deux rivaux à opposer.`);
    } else {
      resolveCreatureCombat(ally, enemy);
      pushVisualEffect("hit", side.side, "Duel");
      pushVisualEffect("hit", opponent.side, "Duel");
      const survivors = [ally, enemy].filter((unit) => unit.currentLife > 0);
      buffTeam(survivors, 2, 2);
      logEvent(
        `${ally.name} et ${enemy.name} s'affrontent${survivors.length > 0 ? "; chaque survivant gagne +2/+2" : " et tombent ensemble"}.`
      );
    }
  }

  if (card.effect === "unbearableTruth") {
    const discarded = selectHighestCostCards(opponent.hand, 2);

    for (const [index, discardedCard] of discarded.entries()) {
      const handIndex = opponent.hand.findIndex((entry) => entry.uid === discardedCard.uid);
      if (handIndex < 0) continue;
      const [removed] = opponent.hand.splice(handIndex, 1);
      opponent.graveyard.push({
        ...removed,
        uid: `${opponent.side}-grave-${removed.id}-${identifiantUnique()}`
      });
      animateGraveyardArrival(opponent.side, removed, 220 + index * 120);
    }

    changeLife(opponent, -(2), "unbearableTruth");
    pushVisualEffect("hit", opponent.side, "-2");
    logEvent(
      discarded.length > 0
        ? `${card.name} révèle l'insoutenable : ${discarded.map((entry) => entry.name).join(" et ")} sont défaussées, puis le héros adverse perd 2 points de vie.`
        : `${card.name} ne trouve aucune pensée à briser, mais inflige 2 blessures au héros adverse.`
    );
  }

  if (card.effect === "cursedPact") {
    changeLife(side, -(1), "cursedPact");
    pushVisualEffect("hit", side.side, "-1");
    draw(side, 2);
    logEvent(`${card.name} réclame 1 point de vie et fait piocher deux cartes.`);
  }

  if (card.effect === "freezeTwo") {
    const targets = [...opponent.board].filter((unit) => !unit.tapped).sort((a, b) => b.attack - a.attack).slice(0, 2);
    for (const target of targets) freezeCreature(target);
    if (targets.length > 0) logEvent(`${card.name} engage ${targets.length} créature(s) adverse(s).`);
  }

  if (card.effect === "gainLife4") {
    changeLife(side, 4, "gainLife4");
    logEvent(`${card.name} rend 4 points de vie.`);
  }

  if (card.effect === "restHero") {
    changeLife(side, 3, "restHero");
    draw(side, 1);
    pushVisualEffect("buff", side.side, "Repos");
    logEvent(`${card.name} rend 3 points de vie et fait piocher une carte.`);
  }

  if (card.effect === "destroyTappedOrWeakest") {
    const target =
      [...opponent.board].filter((unit) => unit.tapped).sort((a, b) => b.attack - a.attack)[0] ||
      [...opponent.board].sort((a, b) => a.currentLife - b.currentLife || a.attack - b.attack)[0];
    if (target) {
      target.exiled = true;
      target.currentLife = 0;
      logEvent(`${card.name} exile ${target.name}.`);
    }
  }

  if (card.effect === "createGuardian" && side.board.length < MAX_BOARD) {
    side.board.push(createGuardian(side.side));
    logEvent(`${card.name} crée un Gardien 2/2 avec portée.`);
  }

  if (card.effect === "createAncientDrones") {
    const VOULUS = 3;
    let created = 0;
    while (created < VOULUS && side.board.length < MAX_BOARD) {
      side.board.push(createAncientDrone(side.side));
      created += 1;
    }
    if (created > 0) {
      pushVisualEffect("summon", side.side, `${created} drone${created > 1 ? "s" : ""}`);
      logEvent(`${card.name} crée ${created} Drone${created > 1 ? "s" : ""} antique${created > 1 ? "s" : ""} 1/1.`);
    }
  }

  if (card.effect === "ancientRobotShot") {
    if (!hasControlledSubtype(side, "Robot antique")) {
      logEvent(`${card.name} ne trouve aucun Robot antique pour synchroniser le tir.`);
    } else {
      const target = strongestCreature(opponent.board);
      if (target) damageCreature(target, 3, card.id);
      // Les deux instructions sont indépendantes : l'absence de créature ne
      // doit jamais annuler le point de dégât destiné au commandant.
      changeLife(opponent, -(1), "ancientRobotShot");
      pushVisualEffect("hit", opponent.side, target ? "Tir antique" : "-1");
      logEvent(
        target
          ? `${card.name} inflige 3 blessures à ${target.name} et 1 au héros adverse.`
          : `${card.name} inflige 1 blessure au héros adverse.`
      );
    }
  }

  if (card.effect === "ancientRobotShield") {
    const target = strongestCreature(
      side.board.filter(
        (unit) => hasKeyword(unit, "Robot antique") || unit.id === "aventurier-mythique-daemon"
      )
    );
    if (target) {
      buffTeam([target], 0, 2);
      if (!hasKeyword(target, "Vigilance")) {
        target.keywords = [...(target.keywords || []), "Vigilance"];
      }
      pushVisualEffect("buff", side.side, "+0/+2");
      logEvent(`${card.name} donne +0/+2 et Vigilance à ${target.name}.`);
    } else {
      logEvent(`${card.name} ne trouve ni Robot antique ni Daemon à protéger.`);
    }
  }

  // Réparation de l'archétype : elle ne touche QUE les Robots antiques -
  // ni les alliés de chair, ni Daemon, que le Bouclier antique protège lui.
  // C'est cette condition qui la paye à 2 manas, là où un soin d'équipe sans
  // condition en coûte 4.
  if (card.effect === "ancientRobotRepair") {
    const machines = ancientRobotAllies(side);
    const abimees = machines.filter((unit) => unit.currentLife < unit.maxLife);
    for (const unit of abimees) unit.currentLife = unit.maxLife;

    if (machines.length === 0) {
      logEvent(`${card.name} ne trouve aucune machine à remettre en état.`);
    } else if (abimees.length === 0) {
      logEvent(`${card.name} balaie le réseau : aucune machine n'est endommagée.`);
    } else {
      pushVisualEffect("buff", side.side, "Réparation");
      logEvent(`${card.name} remet ${abimees.length} machine(s) en état de marche.`);
    }
  }

  if (card.effect === "buffTeam1") {
    buffTeam(side.board, 1, 1);
    logEvent(`${card.name} donne +1/+1 aux créatures alliées.`);
  }

  // Résonnance : le renfort touche tout ce qui est DÉJÀ posé, pas ce qui
  // arrivera ensuite - c'est ce qui en fait une carte de milieu de partie.
  if (card.effect === "resonnance") {
    buffTeam(side.board, 2, 2);
    if (side.board.length > 0) {
      pushVisualEffect("buff", side.side, "+2/+2");
      logEvent(`${card.name} fait résonner ${side.board.length} carte(s) alliée(s) : +2/+2 définitifs.`);
    } else {
      logEvent(`${card.name} résonne dans le vide : aucune carte posée.`);
    }
  }

  if (card.effect === "limitlessAssault") {
    const targets = [...side.board]
      .sort((a, b) => b.attack - a.attack || b.currentLife - a.currentLife)
      .slice(0, 2);
    for (const target of targets) target.attack += 2;
    if (targets.length > 0) {
      pushVisualEffect("buff", side.side, "+2 force");
      logEvent(`${card.name} donne +2 force à ${targets.map((target) => target.name).join(" et ")}.`);
    }
  }

  if (card.effect === "drawOneGainOne") {
    draw(side, 1);
    if (state.phase === PHASES.OVER) return;
    changeLife(side, 1, "drawOneGainOne");
    logEvent(`${card.name} fait piocher une carte et rend 1 point de vie.`);
  }

  if (card.effect === "restoreTeam") {
    let healed = 0;
    for (const ally of side.board) {
      if (ally.currentLife < ally.maxLife) {
        ally.currentLife = ally.maxLife;
        healed += 1;
      }
    }
    pushVisualEffect("buff", side.side, "Soin");
    logEvent(`${card.name} soigne ${healed} créature(s).`);
  }

  if (card.effect === "healMostWounded") {
    const target = mostWoundedCreature(side.board);
    if (target) {
      const rendus = target.maxLife - target.currentLife;
      target.currentLife = target.maxLife;
      pushVisualEffect("buff", side.side, `+${rendus}`);
      logEvent(`${card.name} remet ${target.name} sur pied (${rendus} point(s) de vie rendus).`);
    } else {
      logEvent(`${card.name} ne trouve aucune blessure à refermer.`);
    }
  }

  // La régénération noire soigne tout le camp, mais le commandant en paye le
  // prix : c'est ce qui la distingue de « restoreTeam », deux fois plus chère.
  if (card.effect === "evilRegeneration") {
    let healed = 0;
    for (const ally of side.board) {
      if (ally.currentLife < ally.maxLife) {
        ally.currentLife = ally.maxLife;
        healed += 1;
      }
    }
    changeLife(side, -(1), "evilRegeneration");
    pushVisualEffect("hit", side.side, "-1");
    logEvent(`${card.name} referme ${healed} blessure(s) et prélève 1 point de vie à son invocateur.`);
  }

  // Défenseur + soin complet : la créature choisie devient le mur du camp.
  if (card.effect === "purifyingFlame") {
    const target = mostWoundedCreature(side.board) || strongestCreature(side.board);
    if (target) {
      target.currentLife = target.maxLife;
      if (!hasKeyword(target, "Défenseur")) {
        target.keywords = [...(Array.isArray(target.keywords) ? target.keywords : []), "Défenseur"];
      }
      pushVisualEffect("buff", side.side, "Défenseur");
      logEvent(`${card.name} régénère ${target.name} et lui donne Défenseur.`);
    } else {
      logEvent(`${card.name} brûle sans personne à purifier.`);
    }
  }

  if (card.effect === "toughTeam") {
    buffTeam(side.board, 0, 2);
    pushVisualEffect("buff", side.side, "+0/+2");
    logEvent(`${card.name} donne +0/+2 aux créatures alliées.`);
  }

  if (card.effect === "damageHero2") {
    changeLife(opponent, -(2), "damageHero2");
    pushVisualEffect("hit", opponent.side, "-2");
    logEvent(`${card.name} inflige 2 blessures au héros adverse.`);
  }

  if (card.effect === "weakenAllEnemies") {
    for (const target of opponent.board) {
      target.attack = Math.max(0, target.attack - 1);
    }
    if (opponent.board.length > 0) {
      pushVisualEffect("freeze", opponent.side, "-1 force");
      logEvent(`${card.name} affaiblit ${opponent.board.length} créature(s) adverse(s).`);
    }
  }

  if (card.effect === "freezeAll") {
    for (const target of opponent.board) freezeCreature(target);
    if (opponent.board.length > 0) {
      pushVisualEffect("freeze", opponent.side, "Gel");
      logEvent(`${card.name} engage toutes les créatures adverses.`);
    }
  }

  if (card.effect === "abyssThreat") {
    for (const target of opponent.board) {
      freezeCreature(target);
      target.attack = Math.max(0, target.attack - 1);
    }
    if (opponent.board.length > 0) {
      pushVisualEffect("freeze", opponent.side, "Terreur");
      logEvent(`${card.name} engage et affaiblit toutes les créatures adverses.`);
    }
  }

  if (card.effect === "naturalMemory") {
    draw(side, 2);
    if (state.phase === PHASES.OVER) return;
    changeLife(side, 2, "naturalMemory");
    pushVisualEffect("buff", side.side, "+2 vie");
    logEvent(`${card.name} fait piocher deux cartes et rend 2 points de vie.`);
  }

  if (card.effect === "crownUlgod") {
    for (const ally of side.board) ally.attack += 1;
    changeLife(opponent, -(2), "crownUlgod");
    pushVisualEffect("buff", side.side, "+1 force");
    pushVisualEffect("hit", opponent.side, "-2");
    logEvent(`${card.name} renforce tes créatures et inflige 2 blessures au héros adverse.`);
  }

  if (card.effect === "bhaalVessel") {
    changeLife(side, -(2), "bhaalVessel");
    const returned = reanimateBestCreatures(side, 1);
    pushVisualEffect("hit", side.side, "-2");
    if (returned.length > 0) {
      pushVisualEffect("summon", side.side, "Réanimation");
      logEvent(`${card.name} réclame 2 points de vie et ramène ${returned[0].name}.`);
    } else {
      logEvent(`${card.name} réclame 2 points de vie, mais le cimetière ne répond pas.`);
    }
  }

  if (card.effect === "vengefulSpirits") {
    for (const target of opponent.board) damageCreature(target, 2, card.id);
    changeLife(opponent, -(2), "vengefulSpirits");
    changeLife(side, 2, "vengefulSpirits");
    pushVisualEffect("hit", opponent.side, "-2");
    pushVisualEffect("buff", side.side, "+2 vie");
    logEvent(`${card.name} frappe toutes les créatures adverses et draine 2 points de vie.`);
  }

  if (card.effect === "vengeanceUldrid") {
    for (const ally of side.board) ally.attack += 1;
    const target = strongestCreature(opponent.board);
    if (target) damageCreature(target, 3, card.id);
    pushVisualEffect("buff", side.side, "+1 force");
    if (target) pushVisualEffect("hit", opponent.side, "-3");
    logEvent(
      target
        ? `${card.name} renforce les créatures alliées et inflige 3 blessures à ${target.name}.`
        : `${card.name} donne +1 force aux créatures alliées.`
    );
  }

  if (card.effect === "reanimate" || card.effect === "reanimateTwo" || card.effect === "reanimateRandom") {
    const amount = card.effect === "reanimateTwo" ? 2 : 1;
    const choisir = card.effect === "reanimateRandom" ? creatureAuHasard : plusGrosseCreature;
    const returned = reanimateBestCreatures(side, amount, choisir);
    if (returned.length === 0) {
      const reason = side.board.length >= MAX_BOARD ? "le champ de bataille est plein" : "aucune créature n'attend au cimetière";
      logEvent(`${card.name} échoue : ${reason}.`);
      return;
    }
    pushVisualEffect("summon", side.side, "Réanimation");
    logEvent(`${card.name} ramène ${returned.map((unit) => unit.name).join(" et ")} d'entre les morts.`);
  }
}

// `choisir` désigne la créature à ramener parmi celles du cimetière. Par
// défaut la plus chère ; les sorts bon marché passent un tirage au hasard,
// c'est ce qui justifie leur coût réduit.
function reanimateBestCreatures(side, amount, choisir = plusGrosseCreature) {
  const returned = [];
  while (returned.length < amount && side.board.length < MAX_BOARD) {
    const buried = (side.graveyard || []).filter((entry) => entry.kind === "creature");
    if (buried.length === 0) break;
    const best = choisir(buried);
    if (!best) break;
    const index = side.graveyard.indexOf(best);
    if (index >= 0) side.graveyard.splice(index, 1);
    const source = state.cards.find((entry) => entry.id === best.id) || best;
    const unit = createUnit(source, side.side);
    side.board.push(unit);
    returned.push(unit);
    triggerOnPlay(unit, side);
  }
  return returned;
}

function plusGrosseCreature(buried) {
  return [...buried].sort(
    (a, b) => (b.cost || 0) - (a.cost || 0) || (b.attack || 0) - (a.attack || 0)
  )[0];
}

function creatureAuHasard(buried) {
  return buried[Math.floor(Math.random() * buried.length)];
}

function triggerOnPlay(unit, side) {
  const opponent = side.side === "player" ? state.enemy : state.player;
  debugEvent("EFFECT_TRIGGERED", { source: unit.id, trigger: "onPlay", controller: side.side });

  if (unit.id === "marinehote" && side.board.length < MAX_BOARD) {
    side.board.push(createToken(side.side));
    logEvent("Marinéhote crée un Familier ailé 1/1 avec le vol.");
  }

  if (unit.id === "petit-elementaire-forces-unies") {
    changeLife(side, 1, "petit-elementaire-forces-unies");
    pushVisualEffect("buff", side.side, "+1 vie");
    logEvent(`${unit.name} rend 1 point de vie à ${sideDisplayName(side.side)}.`);
  }

  if (unit.id === "familliers") {
    changeLife(side, 2, "familliers");
    logEvent(`Les Familiers d'Elturel font gagner 2 points de vie à ${sideDisplayName(side.side)}.`);
  }

  if (unit.id === "bebe-dragon") {
    changeLife(opponent, -(1), "bebe-dragon");
    logEvent("Bébé Dragon souffle une étincelle et inflige 1 blessure au héros adverse.");
  }

  if (unit.id === "johanna") {
    const target = [...opponent.board].sort((a, b) => b.attack - a.attack)[0];
    if (target) {
      target.tapped = true;
      target.stunTurns = 1;
      logEvent(`Johanna engage ${target.name}, qui ne se dégagera pas au prochain tour.`);
    }
  }

  if (unit.id === "terreur-mers-iguis") {
    const targets = opponent.board
      .filter((enemy) => !enemy.tapped)
      .sort((a, b) => b.attack - a.attack)
      .slice(0, 2);
    for (const target of targets) {
      target.tapped = true;
      target.stunTurns = Math.max(target.stunTurns, 1);
    }
    if (targets.length > 0) {
      logEvent(`Terreur des mers Iguis engloutit ${targets.length} créature(s) dans la marée.`);
    }
  }

  if (unit.id === "amrin") {
    const target = [...opponent.board].sort((a, b) => a.currentLife - b.currentLife || a.attack - b.attack)[0];
    if (target) {
      target.currentLife = 0;
      logEvent(`Amrin réclame un tribut : ${target.name} est détruit.`);
    }
  }

  if (unit.id === "chevalier-sans-espoir") {
    changeLife(opponent, -(1), "chevalier-sans-espoir");
    changeLife(side, 1, "chevalier-sans-espoir");
    logEvent(`${unit.name} draine 1 point de vie au héros adverse.`);
  }

  if (unit.id === "nilith") {
    const target = [...opponent.board].sort((a, b) => b.attack - a.attack || b.currentLife - a.currentLife)[0];
    if (target) {
      target.currentLife = 0;
      logEvent(`Nilith enveloppe ${target.name} dans le Néant.`);
    }
  }

  if (unit.id === "diablotins") {
    changeLife(opponent, -(1), "diablotins");
    logEvent("Les Diablotins lancent leurs petites flammes et infligent 1 blessure au héros adverse.");
  }

  if (unit.id === "diablotins-joueurs") {
    changeLife(opponent, -(1), "diablotins-joueurs");
    pushVisualEffect("hit", opponent.side, "-1");
    logEvent("Les Diablotins joueurs truquent la partie et infligent 1 blessure au héros adverse.");
  }

  if (unit.id === "rael-maitre-fielon") {
    const demons = side.board.filter(
      (ally) => ally.uid !== unit.uid && /démon|diablotin/i.test(String(ally.type || ""))
    );
    for (const demon of demons) demon.attack += 1;
    draw(side, 1);
    if (demons.length > 0) pushVisualEffect("buff", side.side, "Démons +1 force");
    logEvent(
      `Rael fait piocher une carte et donne +1 force à ${demons.length} autre(s) Démon(s).`
    );
  }

  if (unit.id === "archidiable-nazar") {
    const target = [...opponent.board].sort(
      (a, b) => a.currentLife - b.currentLife || a.attack - b.attack
    )[0];
    if (target) {
      target.currentLife = 0;
      pushVisualEffect("hit", opponent.side, "Décret");
      logEvent(`Le décret de Nazar détruit ${target.name}.`);
    } else {
      logEvent("Nazar arrive, mais aucun ennemi ne se présente devant sa cour.");
    }
  }

  if (unit.id === "magiciens-exiles") {
    draw(side, 1);
    logEvent(`${unit.name} exhume un savoir interdit : ${sideDisplayName(side.side)} pioche une carte.`);
  }

  if (unit.id === "morts-vivants" && side.board.length < MAX_BOARD) {
    side.board.push(createZombie(side.side));
    logEvent("Les Morts vivants relèvent un Zombie 1/1.");
  }

  if (unit.id === "roi-des-mers") {
    const target = [...opponent.board].sort((a, b) => b.attack - a.attack || b.currentLife - a.currentLife)[0];
    if (target) {
      target.tapped = true;
      target.stunTurns = Math.max(target.stunTurns, 1);
      logEvent(`Le Roi des mers submerge ${target.name}, qui ne se dégagera pas au prochain tour.`);
    }
  }

  if (unit.id === "ragast") {
    const targets = opponent.board.filter((enemy) => enemy.currentLife < enemy.maxLife);
    for (const target of targets) {
      damageCreature(target, 2, unit.id);
    }
    if (targets.length > 0) {
      logEvent(`Ragast ravive les plaies et inflige 2 blessures à ${targets.length} créature(s) blessée(s).`);
    }
  }

  if (unit.id === "trios-heros") {
    const allies = side.board.filter((ally) => ally.uid !== unit.uid);
    buffTeam(allies, 1, 1);
    if (allies.length > 0) {
      logEvent("Le Trios des Héros donne +1/+1 aux autres créatures alliées.");
    }
  }

  if (unit.id === "aldia") {
    changeLife(side, 6, "aldia");
    const allies = side.board.filter((ally) => ally.uid !== unit.uid);
    buffTeam(allies, 1, 1);
    pushVisualEffect("buff", side.side, "Aurore");
    logEvent("Aldia rend 6 points de vie et donne +1/+1 aux autres créatures.");
  }

  if (unit.id === "fee") {
    draw(side, 1);
    logEvent(`La Fée rapporte un secret de la forêt : ${sideDisplayName(side.side)} pioche une carte.`);
  }

  if (unit.id === "protecteurs-nature") {
    const allies = side.board.filter((ally) => ally.uid !== unit.uid);
    buffTeam(allies, 0, 1);
    if (allies.length > 0) logEvent("Les Protécteurs de la nature donnent +0/+1 aux autres créatures alliées.");
  }

  if (unit.id === "kraken") {
    for (const target of opponent.board) freezeCreature(target);
    if (opponent.board.length > 0) logEvent("Le Kraken engage toutes les créatures adverses.");
  }

  if (unit.id === "pirates") {
    draw(side, 1);
    if (state.phase === PHASES.OVER) return;
    changeLife(side, -(1), "pirates");
    logEvent("Les Pirates pillent une carte, puis leur audace coûte 1 point de vie.");
  }

  if (unit.id === "umi") {
    draw(side, 3);
    logEvent("Umi fait piocher trois cartes.");
  }

  if (unit.id === "ulgod") {
    changeLife(opponent, -(5), "ulgod");
    pushVisualEffect("hit", opponent.side, "-5");
    logEvent("Ulgod inflige 5 blessures au héros adverse.");
  }

  if (unit.id === "zombie-villageois") {
    changeLife(opponent, -(1), "zombie-villageois");
    logEvent("Le Zombie villageois griffe le héros adverse pour 1 point de vie.");
  }

  if (unit.id === "uldrid") {
    const land = pullLandFromDeck(side, "Vert");
    if (land) {
      land.tapped = true;
      land.enteredTurn = state.turn;
      side.lands.push(land);
      logEvent(`Uldrid enracine ${land.name} depuis le deck de ${sideDisplayName(side.side)}, engagé.`);
    }
  }

  if (unit.id === "noxis") {
    const before = opponent.board.length;
    for (const enemy of opponent.board) {
      damageCreature(enemy, 2, unit.id);
    }
    cleanupBoards();
    const deaths = before - opponent.board.length;
    if (deaths > 0) {
      logEvent(`Noxis inflige 2 blessures partout et grandit avec ${deaths} mort(s).`);
    } else {
      logEvent("Noxis inflige 2 blessures aux créatures adverses.");
    }
  }

  if (unit.id === "rena") {
    const allies = side.board.filter((ally) => ally.uid !== unit.uid);
    buffTeam(allies, 2, 2);
    changeLife(side, 5, "rena");
    pushVisualEffect("buff", side.side, "+2/+2");
    logEvent(`Rena éveille la canopée : +2/+2 aux autres créatures et 5 points de vie pour ${sideDisplayName(side.side)}.`);
  }

  if (unit.id === "bhaal") {
    const target = strongestCreature(opponent.board);
    if (target) {
      target.currentLife = 0;
      logEvent(`Bhaal fauche ${target.name}.`);
    }
    changeLife(opponent, -(3), "bhaal");
    pushVisualEffect("hit", opponent.side, "-3");
    logEvent("Bhaal inflige 3 blessures au héros adverse.");
  }

  if (unit.id === "noxis-bhaal-fusion") {
    const destroyed = opponent.board.length;
    for (const enemy of opponent.board) enemy.currentLife = 0;
    changeLife(opponent, -(5), "noxis-bhaal-fusion");
    pushVisualEffect("hit", opponent.side, "-5");
    pushVisualEffect("summon", side.side, "Apothéose");
    logEvent(
      `${unit.name} détruit ${destroyed} créature(s) adverse(s) et inflige 5 blessures au héros adverse.`
    );
  }

  if (unit.id === "heritage-heros") {
    const allies = side.board.filter((ally) => ally.uid !== unit.uid);
    buffTeam(allies, 2, 2);
    changeLife(side, 6, "heritage-heros");
    pushVisualEffect("buff", side.side, "Héritage");
    logEvent(
      `${unit.name} rend 6 points de vie et donne +2/+2 à ${allies.length} autre(s) créature(s) alliée(s).`
    );
  }

  if (unit.id === "apocalypse-umi") {
    for (const target of opponent.board) freezeCreature(target);
    changeLife(opponent, -(5), "apocalypse-umi");
    pushVisualEffect("freeze", opponent.side, "Déluge");
    pushVisualEffect("hit", opponent.side, "-5");
    logEvent(
      `${unit.name} engage ${opponent.board.length} créature(s) adverse(s) et inflige 5 blessures au héros adverse.`
    );
  }

  if (unit.id === "chevalier-froussard") {
    changeLife(side, 2, "chevalier-froussard");
    logEvent(`Le Chevalier Froussard se met à l'abri : ${sideDisplayName(side.side)} gagne 2 points de vie.`);
  }

  if (unit.id === "tigre-zombie") {
    for (const enemy of opponent.board) damageCreature(enemy, 1, unit.id);
    if (opponent.board.length > 0) {
      pushVisualEffect("hit", opponent.side, "-1");
      logEvent(`Le Tigre Zombie griffe ${opponent.board.length} créature(s) adverse(s).`);
    }
  }

  if (unit.id === "homme-flammes") {
    const target = [...opponent.board].sort((a, b) => a.currentLife - b.currentLife || a.attack - b.attack)[0];
    if (target) {
      damageCreature(target, 2, unit.id);
      pushVisualEffect("hit", opponent.side, "-2");
      logEvent(`L'Homme des flammes brûle ${target.name} pour 2 blessures.`);
    }
  }

  if (unit.id === "aventurier") {
    changeLife(side, 2, "aventurier");
    pushVisualEffect("buff", side.side, "+2 vie");
    logEvent(`L'Aventurier apporte des soins : ${sideDisplayName(side.side)} gagne 2 points de vie.`);
  }

  // L'Envoyé affaiblit ce qui se tient DÉJÀ en face. Le moteur ne connaît
  // pas d'aura permanente : toutes les capacités du jeu se déclenchent à un
  // instant précis, celle-ci à l'arrivée. Les créatures adverses posées
  // ensuite ne sont donc pas touchées.
  if (unit.id === "envoye-bhaal") {
    const cibles = [...opponent.board];
    if (cibles.length === 0) {
      logEvent("L'Envoyé de Bhaal ne trouve personne à affaiblir.");
    } else {
      buffTeam(cibles, -1, -1);
      // Une force négative n'a pas de sens à l'affichage, et le combat la
      // ramènerait de toute façon à zéro.
      for (const cible of cibles) cible.attack = Math.max(0, cible.attack);
      pushVisualEffect("freeze", opponent.side, "-1/-1");
      logEvent(`L'Envoyé de Bhaal réduit ${cibles.length} créature(s) adverse(s) de 1 force et 1 point de vie.`);
    }
  }

  if (unit.id === "homme-requin") {
    const target = strongestCreature(opponent.board);
    if (target) {
      freezeCreature(target);
      pushVisualEffect("freeze", opponent.side, "Chasse");
      logEvent(`L'Homme Requin traque ${target.name}, qui ne se dégagera pas au prochain tour.`);
    }
  }

  if (unit.id === "hero-rena") {
    const parasites = side.board.filter((ally) => ally.uid !== unit.uid && hasKeyword(ally, "Parasite"));
    buffTeam(parasites, 1, 1);
    if (parasites.length > 0) {
      pushVisualEffect("buff", side.side, "Ruche +1/+1");
      logEvent(`Le Héro de Rena renforce ${parasites.length} créature(s) Parasite de +1/+1.`);
    }
  }

  if (unit.id === "orc-contamine") {
    const target = [...opponent.board].sort((a, b) => a.currentLife - b.currentLife || a.attack - b.attack)[0];
    if (target) {
      damageCreature(target, 1, unit.id);
      pushVisualEffect("hit", opponent.side, "-1");
      logEvent(`L'Orc contaminé percute ${target.name} pour 1 blessure.`);
    }
  }

  if (unit.id === "reine-parasite") {
    let larvae = 0;
    while (side.board.length < MAX_BOARD && larvae < 2) {
      side.board.push(createParasiteLarva(side.side));
      larvae += 1;
    }
    if (larvae > 0) {
      pushVisualEffect("summon", side.side, `${larvae} larve${larvae > 1 ? "s" : ""}`);
      logEvent(`La Reine Parasite fait éclore ${larvae} Parasite${larvae > 1 ? "s" : ""} Larve${larvae > 1 ? "s" : ""} 1/1.`);
    }
  }

  if (unit.id === "terreur-rena") {
    for (const enemy of opponent.board) damageCreature(enemy, 3, unit.id);
    if (opponent.board.length > 0) {
      pushVisualEffect("hit", opponent.side, "-3");
      logEvent(`La Terreur de Rena inflige 3 blessures à ${opponent.board.length} créature(s) adverse(s).`);
    }
  }

  if (unit.id === "robot-antique-mage") {
    const allies = ancientRobotAllies(side, unit.uid);
    if (allies.length > 0) {
      draw(side, 1);
      logEvent(`${unit.name} consulte la mémoire de ${allies[0].name} : une carte est piochée.`);
    }
  }

  if (unit.id === "robot-antique-maitre-haches") {
    const allies = ancientRobotAllies(side, unit.uid);
    for (const ally of allies) ally.attack += 1;
    if (allies.length > 0) {
      pushVisualEffect("buff", side.side, "Robots +1 force");
      logEvent(`${unit.name} donne +1 force à ${allies.length} autre(s) Robot(s) antique(s).`);
    }
  }

  if (unit.id === "robot-antique-creation-divine") {
    const allies = ancientRobotAllies(side, unit.uid);
    buffTeam(allies, 1, 1);
    changeLife(side, 3, "robot-antique-creation-divine");
    pushVisualEffect("buff", side.side, "Commandement divin");
    logEvent(`${unit.name} renforce ${allies.length} autre(s) Robot(s) antique(s) et rend 3 points de vie.`);
  }

  if (unit.id === "robot-antique-chien") {
    const allies = ancientRobotAllies(side, unit.uid);
    if (allies.length > 0) {
      changeLife(side, 2, "robot-antique-chien");
      pushVisualEffect("buff", side.side, "+2 vie");
      logEvent(`${unit.name} reconnaît un ancien allié et rend 2 points de vie.`);
    }
  }

  if (unit.id === "robot-antique-fleau-flammes") {
    for (const enemy of opponent.board) damageCreature(enemy, 2, unit.id);
    if (opponent.board.length > 0) {
      pushVisualEffect("hit", opponent.side, "-2");
      logEvent(`${unit.name} inflige 2 blessures à ${opponent.board.length} créature(s) adverse(s).`);
    }
  }

  if (unit.id === "robot-antique-chasseur") {
    const target = strongestCreature(opponent.board);
    if (target) {
      freezeCreature(target);
      pushVisualEffect("freeze", opponent.side, "Traque glacée");
      logEvent(`${unit.name} verrouille ${target.name}, qui ne se dégagera pas au prochain tour.`);
    }
  }

  if (unit.id === "robot-antique-petit-compagnon") {
    const target = strongestCreature(ancientRobotAllies(side, unit.uid));
    if (target) {
      buffTeam([target], 0, 1);
      changeLife(side, 1, "robot-antique-petit-compagnon");
      pushVisualEffect("buff", side.side, "+0/+1");
      logEvent(`${unit.name} encourage ${target.name}, qui gagne +0/+1, et rend 1 point de vie.`);
    }
  }

  if (unit.id === "robot-antique-argonien") {
    const allies = ancientRobotAllies(side, unit.uid);
    const target = strongestCreature(opponent.board);
    if (allies.length > 0 && target) {
      freezeCreature(target);
      pushVisualEffect("freeze", opponent.side, "Marée calculée");
      logEvent(`${unit.name} engage ${target.name} grâce aux calculs de son réseau antique.`);
    }
  }

  if (unit.id === "robot-antique-khajiit") {
    const allies = ancientRobotAllies(side, unit.uid);
    buffTeam(allies, 0, 1);
    if (allies.length > 0) {
      pushVisualEffect("buff", side.side, "Robots +0/+1");
      logEvent(`${unit.name} donne +0/+1 à ${allies.length} autre(s) Robot(s) antique(s).`);
    }
  }

  if (unit.id === "mage-supreme-claudia") {
    draw(side, 2);
    logEvent(`${unit.name} ouvre les archives célestes : deux cartes sont piochées.`);
  }

  if (unit.id === "mage-supreme-dominica") {
    changeLife(opponent, -(2), "mage-supreme-dominica");
    changeLife(side, 2, "mage-supreme-dominica");
    pushVisualEffect("hit", opponent.side, "-2");
    pushVisualEffect("buff", side.side, "+2 vie");
    logEvent(`${unit.name} draine 2 points de vie au héros adverse.`);
  }

  if (unit.id === "comte-thaelion") {
    const alliedAethran = side.board.some(
      (ally) => ally.uid !== unit.uid && ally.id === "diplomate-aethran" && ally.currentLife > 0
    );
    if (alliedAethran) {
      changeLife(opponent, -(2), "comte-thaelion");
      pushVisualEffect("hit", opponent.side, "-2");
      logEvent(`${unit.name} honore le pacte d'Aethran et inflige 2 blessures au héros adverse.`);
    }
  }

  if (unit.id === "diplomate-aethran") {
    changeLife(opponent, -(1), "diplomate-aethran");
    pushVisualEffect("hit", opponent.side, "-1");
    const alliedThaelion = side.board.some(
      (ally) => ally.uid !== unit.uid && ally.id === "comte-thaelion" && ally.currentLife > 0
    );
    if (alliedThaelion) {
      const [discarded] = selectHighestCostCards(opponent.hand, 1);
      const handIndex = discarded
        ? opponent.hand.findIndex((entry) => entry.uid === discarded.uid)
        : -1;
      if (handIndex >= 0) {
        const [removed] = opponent.hand.splice(handIndex, 1);
        opponent.graveyard.push({
          ...removed,
          uid: `${opponent.side}-grave-${removed.id}-${identifiantUnique()}`
        });
        animateGraveyardArrival(opponent.side, removed, 220);
        logEvent(`${unit.name} coûte 1 point de vie au héros adverse et lui fait défausser ${removed.name}.`);
      } else {
        logEvent(`${unit.name} coûte 1 point de vie au héros adverse, mais sa main est vide.`);
      }
    } else {
      logEvent(`${unit.name} soutire 1 point de vie au héros adverse.`);
    }
  }

  checkVictory();
}

function ancientRobotAllies(side, excludedUid = null) {
  return controlledUnitsWithSubtype(side, "Robot antique", excludedUid);
}

function pullLandFromDeck(side, preferredFamily) {
  let index = side.deck.findIndex((card) => isLand(card) && card.family === preferredFamily);
  if (index < 0) index = side.deck.findIndex((card) => isLand(card));
  if (index < 0) return null;
  const [land] = side.deck.splice(index, 1);
  return land;
}

// Combat façon Hearthstone : pas de phase de combat séparée ni de bloqueurs.
// Pendant ton tour tu poses tes cartes et tu attaques librement : tu cliques une
// créature prête (surbrillance verte) puis sa cible (créature adverse ou commandant).
function advancePhase() {
  if (gameplayPaused || isAnimating || state.phase === PHASES.OVER || !isCurrentSideHuman()) return;
  endCurrentTurn();
}

// Une créature « Défenseur » agit comme une Provocation : elle doit être frappée
// en premier. Le vol permet de l'ignorer.
function hasTaunt(unit) {
  return hasKeyword(unit, "Défenseur");
}

function tauntGuards(side) {
  return side.board.filter((unit) => hasTaunt(unit) && unit.currentLife > 0);
}

function canTargetUnit(attacker, target, defendingSide) {
  if (!target || target.currentLife <= 0) return false;
  const guards = tauntGuards(defendingSide);
  if (guards.length === 0 || hasKeyword(attacker, "Vol")) return true;
  return guards.includes(target);
}

function canTargetHero(attacker, defendingSide) {
  const guards = tauntGuards(defendingSide);
  return guards.length === 0 || hasKeyword(attacker, "Vol");
}

function selectAttacker(uid) {
  if (gameplayPaused || isAnimating || state.phase === PHASES.OVER || !isCurrentSideHuman()) return;
  const attacker = getCurrentSide().board.find((unit) => unit.uid === uid);
  if (!attacker) return;

  if (!canAttack(attacker)) {
    const reason = attacker.tapped || attacker.stunTurns > 0
      ? "a déjà agi ou est engagée."
      : hasTaunt(attacker)
        ? "a Défenseur : elle protège mais n'attaque pas."
        : "a le mal d'invocation 💤 : elle pourra attaquer au prochain tour.";
    logEvent(`${attacker.name} ${reason}`);
    render();
    return;
  }

  markOnlineDirty();
  const wasSelected = state.selectedAttackerId === uid;
  state.selectedAttackerId = wasSelected ? null : uid;
  debugEvent("TARGET_SELECTED", { attacker: wasSelected ? null : uid, kind: "attacker" });
  sound.play(wasSelected ? "card.deselect" : "card.select");
  render();
}

function attackUnit(targetUid) {
  // Toute sortie anticipée doit purger le ciblage, sinon la flèche et la
  // surbrillance survivent à une attaque qui n'a jamais eu lieu.
  if (gameplayPaused || isAnimating || state.phase === PHASES.OVER || !isCurrentSideHuman() || !state.selectedAttackerId) {
    resetAttackState();
    return;
  }
  const attackingSide = getCurrentSide();
  const defendingSide = getDefendingSide();
  const attacker = attackingSide.board.find((unit) => unit.uid === state.selectedAttackerId);
  const target = defendingSide.board.find((unit) => unit.uid === targetUid);
  if (!attacker || !target) {
    resetAttackState();
    return;
  }

  if (!canAttack(attacker)) {
    debugEvent("ATTACK_REJECTED", { reason: "attacker-not-ready", attacker: attacker.uid });
    resetAttackState();
    return;
  }

  if (!canTargetUnit(attacker, target, defendingSide)) {
    logEvent(`${target.name} est protégé : frappe d'abord une créature avec Défenseur.`);
    resetAttackState();
    return;
  }

  markOnlineDirty();
  const attackerNode = boardCardNode(attacker.uid, attackingSide.side);
  const targetRect = boardCardNode(target.uid, defendingSide.side)?.getBoundingClientRect();
  // La visee tactile doit disparaitre des que l'attaque est acceptee, sans
  // attendre la fin de l'animation de charge.
  clearAttackPreview();
  playLunge(attackerNode, targetRect, () => {
    resolveSingleAttack(attacker, target, attackingSide, defendingSide);
  });
}

function attackHero() {
  // Mêmes garanties de purge que attackUnit : aucune sortie sans nettoyage.
  if (gameplayPaused || isAnimating || state.phase === PHASES.OVER || !isCurrentSideHuman() || !state.selectedAttackerId) {
    resetAttackState();
    return;
  }
  const attackingSide = getCurrentSide();
  const defendingSide = getDefendingSide();
  const attacker = attackingSide.board.find((unit) => unit.uid === state.selectedAttackerId);
  if (!attacker) {
    resetAttackState();
    return;
  }

  if (!canAttack(attacker)) {
    debugEvent("ATTACK_REJECTED", { reason: "attacker-not-ready", attacker: attacker.uid });
    resetAttackState();
    return;
  }

  if (!canTargetHero(attacker, defendingSide)) {
    logEvent(`${sideDisplayName(defendingSide.side)} est protégé par une créature avec Défenseur.`);
    resetAttackState();
    return;
  }

  markOnlineDirty();
  const attackerNode = boardCardNode(attacker.uid, attackingSide.side);
  const targetRect = commanderNode(defendingSide.side)?.getBoundingClientRect();
  clearAttackPreview();
  playLunge(attackerNode, targetRect, () => {
    resolveSingleAttack(attacker, null, attackingSide, defendingSide);
  });
}

// --- Animations de combat (charge de l'attaquant + secousse d'impact) ---
let isAnimating = false;

function boardCardNode(uid, sideName) {
  const container = positionDe(sideName) === "player" ? els.playerBoard : els.enemyBoard;
  return container?.querySelector(`.game-card[data-uid="${cssAttr(uid)}"]`) || null;
}

function commanderNode(sideName) {
  return document.querySelector(`.${positionDe(sideName)}-mat .mat-zone--commander`);
}

function playLunge(attackerNode, targetRect, done) {
  if (!attackerNode || !targetRect) { done(); return; }
  const matchId = state.matchId;
  const a = attackerNode.getBoundingClientRect();
  const dx = targetRect.left + targetRect.width / 2 - (a.left + a.width / 2);
  const dy = targetRect.top + targetRect.height / 2 - (a.top + a.height / 2);
  isAnimating = true;
  attackerNode.style.setProperty("--lunge-x", `${Math.round(dx * 0.6)}px`);
  attackerNode.style.setProperty("--lunge-y", `${Math.round(dy * 0.6)}px`);
  attackerNode.classList.add("is-lunging");
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    // Le verrou d'animation se relâche dans tous les cas : le laisser fermé
    // parce que la partie a changé entre-temps bloquerait durablement toute
    // action du joueur, y compris dans la partie suivante.
    isAnimating = false;
    if (gameplayPaused || state.matchId !== matchId) return;
    done();
  };
  attackerNode.addEventListener("animationend", finish, { once: true });
  scheduleGameTask(finish, 380, matchId);
}

function flashImpact(target, element = "neutral", important = false) {
  sound.play("attack.impact");
  effects.play("impact", { target, element, important });
  const mat = target?.closest?.(".mat-side");
  if (!mat) return;
  mat.classList.remove("is-hit-shake");
  void mat.offsetWidth;
  mat.classList.add("is-hit-shake");
  scheduleGameTask(() => mat.classList.remove("is-hit-shake"), 360, state.matchId);
}

// Résolution immédiate d'une attaque : l'attaquant frappe, la cible riposte.
function resolveSingleAttack(attacker, target, attackingSide, defendingSide) {
  if (
    state.phase === PHASES.OVER ||
    state.currentTurn !== attackingSide.side ||
    !attackingSide.board.some((unit) => unit.uid === attacker?.uid) ||
    !canAttack(attacker) ||
    (target && !defendingSide.board.some((unit) => unit.uid === target.uid)) ||
    (target && !canTargetUnit(attacker, target, defendingSide)) ||
    (!target && !canTargetHero(attacker, defendingSide))
  ) {
    debugEvent("ATTACK_REJECTED", { reason: "stale-resolution", attacker: attacker?.uid, target: target?.uid });
    resetAttackState();
    return false;
  }
  if (!hasKeyword(attacker, "Vigilance")) attacker.tapped = true;
  attacker.hasAttacked = true;
  // Attaque résolue : le ciblage disparaît avant même l'application des dégâts.
  clearAttackPreview();
  state.selectedAttackerId = null;
  let combatFeedback = null;

  if (!target) {
    const damage = Math.max(0, finiteNumber(attacker.attack));
    const commander = commanderNode(defendingSide.side);
    changeLife(defendingSide, -(damage), "resolveSingleAttack");
    gainLifeFromDamage(attacker, attackingSide, damage);
    flashImpact(commander, attacker.family, damage >= 6);
    logEvent(`${attacker.name} frappe ${sideDisplayName(defendingSide.side)} pour ${damage} blessure(s).`);
    debugEvent("DAMAGE", { source: attacker.uid, target: defendingSide.side, amount: damage });
  } else {
    const combat = resolveCreatureCombat(attacker, target);
    combatFeedback = {
      targetUid: target.uid,
      targetDamage: combat.attackDamage,
      attackerUid: attacker.uid,
      attackerDamage: combat.retaliationDamage
    };
    gainLifeFromDamage(attacker, attackingSide, combat.attackDamage);
    gainLifeFromDamage(target, defendingSide, combat.retaliationDamage);
    const targetNode = boardCardNode(target.uid, defendingSide.side);
    const attackerNode = boardCardNode(attacker.uid, attackingSide.side);
    flashImpact(targetNode, attacker.family, combat.attackDamage >= 6);
    effects.play("damage", {
      target: targetNode,
      element: attacker.family,
      text: `-${combat.attackDamage}`,
      important: combat.attackDamage >= 6,
      intensity: Math.min(1.8, 0.65 + combat.attackDamage / 10)
    });
    if (combat.retaliationDamage > 0) {
      effects.play("damage", {
        target: attackerNode,
        element: target.family,
        text: `-${combat.retaliationDamage}`,
        important: combat.retaliationDamage >= 6,
        intensity: Math.min(1.8, 0.65 + combat.retaliationDamage / 10)
      });
    }
    logEvent(`${attacker.name} attaque ${target.name} : ${combat.attackDamage} contre ${combat.retaliationDamage}.`);
    debugEvent("DAMAGE", { source: attacker.uid, target: target.uid, amount: combat.attackDamage });
    debugEvent("DAMAGE", { source: target.uid, target: attacker.uid, amount: combat.retaliationDamage });
  }

  debugEvent("ATTACK", { attacker: attacker.uid, target: target?.uid || defendingSide.side });

  triggerParasiteVengeance(attacker, defendingSide);
  cleanupBoards();
  checkVictory();
  render();
  // Le changement de points de vie recrée le SVG de la carte. On rejoue la
  // réaction physique sur le nouveau nœud, sinon la secousse disparaîtrait
  // avec l'ancien DOM au moment précis où la nouvelle statistique s'affiche.
  if (combatFeedback) {
    if (target.currentLife > 0) {
      effects.pulse(
        boardCardNode(combatFeedback.targetUid, defendingSide.side),
        "impact",
        combatFeedback.targetDamage >= 6
      );
    }
    if (attacker.currentLife > 0 && combatFeedback.attackerDamage > 0) {
      effects.pulse(
        boardCardNode(combatFeedback.attackerUid, attackingSide.side),
        "impact",
        combatFeedback.attackerDamage >= 6
      );
    }
  }
  debugCheckpoint(state, "resolveSingleAttack");
  return true;
}

function triggerParasiteVengeance(attacker, defendingSide) {
  if (!attacker || attacker.currentLife <= 0) return;
  const damage = parasiteVengeanceDamage(defendingSide.board);
  if (damage <= 0) return;

  damageCreature(attacker, damage, "parasite");
  pushVisualEffect("hit", attacker.owner, `-${damage}`);
  logEvent(`La vengeance de Rena frappe ${attacker.name} pour ${damage} blessures.`);
  debugEvent("EFFECT_TRIGGERED", { source: "parasite", target: attacker.uid, damage });
}

function endCurrentTurn() {
  if (gameplayPaused || state.phase === PHASES.OVER || state.handoffPending) return false;
  markOnlineDirty();
  const endingSide = state.currentTurn;
  const nextSide = getDefendingSide();
  sound.play("turn.end");
  clearCombatFlags();
  if (state.currentTurn === "enemy") state.turn += 1;
  debugEvent("TURN_END", { side: endingSide, turn: state.turn });

  if (state.mode === "pve" && nextSide.side === "enemy") {
    state.currentTurn = "enemy";
    state.phase = PHASES.MAIN_1;
    render();
    scheduleGameTask(enemyTurn, 450);
    return true;
  }

  const started = beginTurn(nextSide);
  if (started && state.mode === "pvp" && state.phase !== PHASES.OVER) showTurnHandoff(nextSide);
  render();
  return started;
}

function showTurnHandoff(nextSide) {
  state.handoffPending = true;
  document.body.classList.add("handoff-open");
  if (!els.turnHandoff) return;
  els.turnHandoff.hidden = false;
  els.turnHandoffTitle.textContent = `À ${sideDisplayName(nextSide.side)}`;
  els.turnHandoffText.textContent = `Passe l'écran à ${sideDisplayName(nextSide.side)}, puis commence le tour quand la main est cachée.`;
  const artwork = turnAnnouncementArtwork(nextSide);
  els.turnHandoffAvatar.style.setProperty("--handoff-art", cssUrl(artwork.image));
  applyArtworkFraming(els.turnHandoffAvatar, "handoff", artwork);
  setTimeout(() => els.turnHandoffConfirm?.focus(), 0);
}

function confirmTurnHandoff() {
  state.handoffPending = false;
  document.body.classList.remove("handoff-open");
  if (els.turnHandoff) els.turnHandoff.hidden = true;
  render();
  sound.play("turn.start");
  effects.play("turn", {
    text: "VOTRE TOUR",
    element: state.currentTurn === "player" ? "light" : "dark",
    ...turnAnnouncementArtwork(getCurrentSide())
  });
}

function enemyTurn() {
  if (gameplayPaused || state.mode !== "pve" || state.currentTurn !== "enemy" || state.phase === PHASES.OVER) return;
  if (!beginTurn(state.enemy) || state.phase === PHASES.OVER) {
    render();
    return;
  }
  enemyPlayMainPhase();
  render();
  if (state.phase !== PHASES.OVER) scheduleGameTask(enemyAttackStep, 350);
}

// L'IA attaque une créature à la fois, avec animation, puis enchaîne — comme
// un vrai tour Hearthstone. Échanges favorables privilégiés, provocations gérées.
function enemyAttackStep() {
  if (gameplayPaused || state.mode !== "pve" || state.currentTurn !== "enemy" || state.phase === PHASES.OVER) {
    render();
    return;
  }
  const me = state.enemy;
  const foe = state.player;
  const attacker = me.board.find((unit) => canAttack(unit));
  if (!attacker) {
    finishEnemyTurn();
    return;
  }

  const guards = tauntGuards(foe);
  const ignoresTaunt = hasKeyword(attacker, "Vol");
  const targets = guards.length > 0 && !ignoresTaunt ? guards : foe.board;
  const kills = (t) => attacker.attack >= t.currentLife || hasKeyword(attacker, "Contact mortel");
  const survives = (t) => t.attack < attacker.currentLife && !hasKeyword(t, "Contact mortel");
  const lethalTrade = targets.find((t) => kills(t) && survives(t)) || targets.find(kills);
  const canHitHero = guards.length === 0 || ignoresTaunt;

  let target;
  if (canHitHero && attacker.attack >= foe.life) target = null;
  else if (lethalTrade) target = lethalTrade;
  else if (canHitHero) target = null;
  else target = [...targets].sort((a, b) => a.currentLife - b.currentLife)[0] || null;

  // Rien à frapper (bloqué par une provocation sans cible atteignable).
  if (target === null && !canHitHero) {
    finishEnemyTurn();
    return;
  }

  state.selectedAttackerId = attacker.uid;
  render();
  const attackerNode = boardCardNode(attacker.uid, "enemy");
  const targetRect = (target ? boardCardNode(target.uid, "player") : commanderNode("player"))?.getBoundingClientRect();
  playLunge(attackerNode, targetRect, () => {
    const resolved = resolveSingleAttack(attacker, target, me, foe);
    if (state.phase === PHASES.OVER) return;
    // Une attaque devenue caduque pendant la charge (attaquant retiré du
    // plateau, cible disparue) renvoyait `false` sans rien replanifier :
    // le tour de l'IA restait alors ouvert pour toujours.
    if (resolved) scheduleGameTask(enemyAttackStep, 280);
    else scheduleGameTask(finishEnemyTurn, 60);
  });
}

function enemyPlayMainPhase() {
  if (state.phase === PHASES.OVER || state.currentTurn !== "enemy") return;
  enemyPlayLand();
  if (state.phase === PHASES.OVER) return;
  enemyPlaySpells();
}

function enemyPlayLand() {
  if (state.enemy.landPlayed) return;
  const neededFamilies = state.enemy.hand
    .filter((card) => !isLand(card))
    .sort((a, b) => b.cost - a.cost)
    .map((card) => card.family);
  let index = state.enemy.hand.findIndex((card) => isLand(card) && neededFamilies.includes(card.family));
  if (index < 0) index = state.enemy.hand.findIndex((card) => isLand(card));
  if (index >= 0) {
    playLand(state.enemy, index);
  }
}

function enemyPlaySpells() {
  let played = true;
  let guard = 0;
  while (played && state.phase !== PHASES.OVER && state.currentTurn === "enemy" && guard < 80) {
    guard += 1;
    played = false;
    const affordable = state.enemy.hand
      .filter(
        (card) =>
          !isLand(card) &&
          canPay(state.enemy, card) &&
          (isSpell(card)
            ? isSpellWorthCasting(card, state.enemy, state.player)
            : canFitCreatureOnBoard(state.enemy, card) && isDivineUnlocked(state.enemy, card))
      )
      .sort((a, b) => scoreAiPlay(b) - scoreAiPlay(a))[0];

    if (affordable) {
      const index = state.enemy.hand.findIndex((card) => card.uid === affordable.uid);
      played = isSpell(affordable)
        ? playSpell(state.enemy, index)
        : playCreature(state.enemy, index);
    }
  }
  if (guard >= 80) debugEvent("AI_LOOP_GUARD", { hand: state.enemy.hand.length });
}

// Évite que l'IA gaspille un sort sans aucune cible ni effet utile.
function isSpellWorthCasting(card, side, opponent) {
  switch (card.effect) {
    case "dealAllEnemies2":
    case "dealAllEnemies3":
    case "impactStellaire":
    case "weakenAllEnemies":
    case "freezeAll":
    case "abyssThreat":
      return opponent.board.length > 0;
    case "freezeStrongest":
    case "freezeTwo":
      return opponent.board.some((unit) => !unit.tapped);
    case "destroyStrongest":
    case "metamorphoseSheep":
    case "destroyTappedOrWeakest":
    case "hubrisFall":
      return opponent.board.length > 0;
    case "tridentUmi":
      // Utile même sans créature en face : il touche aussi le commandant.
      return true;
    // Fléau symétrique : ne vaut le coup que si l'adversaire y perd plus.
    case "desolation":
      return opponent.board.length > side.board.length;
    case "livreClaudia":
      return side.deck.length > 0 && side.life > 2;
    case "timelessRivalry":
      return side.board.length > 0 && opponent.board.length > 0;
    case "unbearableTruth":
      return opponent.hand.length > 0 || opponent.life > 0;
    case "cursedPact":
      return side.deck.length > 0 && side.life > 1;
    case "restoreTeam":
    case "healMostWounded":
      return side.board.some((unit) => unit.currentLife < unit.maxLife);
    // Coûte 1 point de vie : à ne lancer que s'il y a vraiment à soigner.
    case "evilRegeneration":
      return side.life > 1 && side.board.some((unit) => unit.currentLife < unit.maxLife);
    case "purifyingFlame":
      return side.board.length > 0;
    case "buffTeam1":
    case "buffTeamAttack1":
    case "resonnance":
    case "toughTeam":
    case "vengeanceUldrid":
    case "crownUlgod":
    case "limitlessAssault":
      return side.board.length > 0;
    case "createTwoZombies":
    case "createTwoSkeletons":
    case "createGuardian":
    case "createAncientDrones":
      return side.board.length < MAX_BOARD;
    case "ancientRobotShot":
      return ancientRobotAllies(side).length > 0;
    case "ancientRobotShield":
      return side.board.some(
        (unit) => hasKeyword(unit, "Robot antique") || unit.id === "aventurier-mythique-daemon"
      );
    // Inutile de réparer ce qui est intact : l'IA attend un robot blessé.
    case "ancientRobotRepair":
      return ancientRobotAllies(side).some((unit) => unit.currentLife < unit.maxLife);
    case "reanimate":
    case "reanimateTwo":
    case "reanimateRandom":
    case "bhaalVessel":
      return (
        side.board.length < MAX_BOARD &&
        (side.graveyard || []).some((entry) => entry.kind === "creature")
      );
    case "naturalMemory":
      return side.deck.length > 0 || side.life < MAX_LIFE;
    case "drawTwo":
    case "drawThree":
      return side.deck.length > 0;
    case "vengefulSpirits":
      return opponent.board.length > 0 || opponent.life > 0;
    case "gainLife4":
      return side.life <= MAX_LIFE - 4;
    case "restHero":
      return side.life < MAX_LIFE || side.deck.length > 0;
    default:
      return true;
  }
}

function scoreAiPlay(card) {
  if (card.id === "noxis-bhaal-fusion") return 1000;
  if (card.id === "apocalypse-umi") return 900;
  if (card.id === "heritage-heros") return 800;
  return card.cost * 10 + (card.attack || 0) + (isSpell(card) ? 8 : 0);
}

function finishEnemyTurn() {
  if (state.mode !== "pve" || state.currentTurn !== "enemy" || state.phase === PHASES.OVER) return;
  endCurrentTurn();
}

function gainLifeFromDamage(unit, side, amount) {
  if (amount <= 0 || !hasKeyword(unit, "Lien de vie")) return;
  const gagne = changeLife(side, amount, `lien de vie ${unit.id}`);
  if (gagne <= 0) return;
  debugEvent("HEAL", { source: unit.uid, target: side.side, amount: gagne });
  logEvent(`${sideDisplayName(side.side)} gagne ${gagne} point${gagne > 1 ? "s" : ""} de vie grâce à ${unit.name}.`);
}

function canAttack(unit) {
  return canUnitAttack(unit, state.turn);
}

function getSide(sideName) {
  return sideName === "player" ? state.player : state.enemy;
}

function getOpponent(side) {
  return side.side === "player" ? state.enemy : state.player;
}

function getCurrentSide() {
  return getSide(state.currentTurn);
}

function getDefendingSide() {
  return getOpponent(getCurrentSide());
}

function isHumanSide(sideName) {
  if (state.mode === "online") return state.network.slot === sideName;
  return state.mode === "pvp" || sideName === "player";
}

function isCurrentSideHuman() {
  return !state.handoffPending && isHumanSide(state.currentTurn);
}

function isDefendingSideHuman() {
  return isHumanSide(getDefendingSide().side);
}

function strongestCreature(board) {
  return findStrongestCreature(board);
}

function damageCreature(target, amount, source = "effet") {
  const result = applyDamage(target, amount, { source });
  if (result.status === "applied") {
    debugEvent("DAMAGE", { source, target: target.uid || target.id, amount: result.applied, lethal: result.lethal });
  } else if (result.status === "immune") {
    logEvent(`${target.name} est immunisé aux dégâts de ${source}.`);
    debugEvent("DAMAGE_PREVENTED", { source, target: target.uid || target.id, reason: "immune" });
  }
  return result;
}

// Cible des soins : celle qui a perdu le plus de points de vie. À blessure
// égale, la plus grosse, parce que c'est elle qu'on veut garder debout.
function mostWoundedCreature(board) {
  return (
    [...board]
      .filter((unit) => unit.currentLife < unit.maxLife)
      .sort(
        (a, b) =>
          b.maxLife - b.currentLife - (a.maxLife - a.currentLife) ||
          b.maxLife - a.maxLife ||
          b.attack - a.attack
      )[0] || null
  );
}

function freezeCreature(unit) {
  if (!unit) return;
  unit.tapped = true;
  unit.stunTurns = Math.max(unit.stunTurns, 1);
}

function buffTeam(units, attack, life) {
  buffUnits(units, attack, life);
  if (units.length > 0) {
    debugEvent("BUFF", { targets: units.map((unit) => unit.uid), attack, life, permanent: true });
  }
}

function cleanupBoards() {
  const allBefore = [...state.player.board, ...state.enemy.board];

  for (const side of [state.player, state.enemy]) {
    const { living, dead } = partitionDeadUnits(side.board);
    if (dead.length > 0) sound.play("creature.death");
    side.board = living;
    for (const unit of dead) {
      const destination = unit.exiled ? side.exile : side.graveyard;
      const daemonDeath = isDaemonCard(unit) && !unit.exiled;
      effects.play(daemonDeath ? "daemon-death" : "death", {
        target: boardCardNode(unit.uid, side.side),
        element: daemonDeath ? "water" : unit.family,
        important: daemonDeath || finiteNumber(unit.cost) >= 7
      });
      if (!unit.invocationSacrifice) {
        animateCardDeparture(unit, side.side, unit.exiled ? "exile" : daemonDeath ? "daemon-death" : "death");
      }
      if (!unit.exiled) {
        animateGraveyardArrival(side.side, unit, unit.invocationSacrifice ? 520 : 620);
      }
      destination.push({
        ...unit,
        invocationSacrifice: false,
        returnInTurns: !unit.exiled && hasDelayedReturn(unit)
          ? Math.max(1, Math.trunc(Number(unit.returnDelayTurns)))
          : null,
        returnBlockedNotified: false,
        attacking: false,
        blocking: null,
        blockedBy: null,
        tapped: false,
        uid: `${side.side}-${unit.exiled ? "exile" : "grave"}-${unit.id}-${identifiantUnique()}`
      });
      pushVisualEffect(unit.exiled ? "exile" : "death", side.side, unit.exiled ? "Exil" : "Cimetière");
      logEvent(`${unit.name} va ${unit.exiled ? "en exil" : "au cimetière"}.`);
      if (!unit.exiled && hasDelayedReturn(unit)) {
        logEvent(`${unit.name} reviendra après ${Math.max(1, Math.trunc(Number(unit.returnDelayTurns)))} de ses tours.`);
      }
      debugEvent("DEATH", { side: side.side, cardId: unit.id, uid: unit.uid, exiled: Boolean(unit.exiled) });
      debugEvent(unit.exiled ? "CARD_TO_EXILE" : "CARD_TO_GRAVEYARD", { side: side.side, cardId: unit.id });

      if (unit.id === "zombie-parasite" && !unit.exiled && side.board.length < MAX_BOARD) {
        side.board.push(createParasiteLarva(side.side));
        pushVisualEffect("summon", side.side, "Éclosion");
        logEvent("Le Zombie parasité éclot et laisse une Parasite Larve 1/1.");
      }
    }
  }

  // L'attaquant sélectionné a pu mourir ou quitter le plateau : le ciblage suit.
  if (
    state.selectedAttackerId &&
    ![...state.player.board, ...state.enemy.board].some((unit) => unit.uid === state.selectedAttackerId)
  ) {
    resetAttackState({ rerender: false });
  }

  const deaths = allBefore.filter((unit) => unit.currentLife <= 0).length;
  if (deaths > 0) {
    for (const noxis of [...state.player.board, ...state.enemy.board].filter((unit) => unit.id === "noxis")) {
      noxis.attack += deaths;
    }
  }
}

function clearCombatFlags() {
  // Un changement de tour doit toujours effacer un ciblage en cours.
  clearAttackPreview();
  state.selectedBlockerId = null;
  state.selectedAttackerId = null;
  for (const unit of [...state.player.board, ...state.enemy.board]) {
    unit.attacking = false;
    unit.blocking = null;
    unit.blockedBy = null;
  }
}

function hasKeyword(unit, keyword) {
  return unitHasKeyword(unit, keyword);
}

function keywordKey(keyword) {
  return normalizeKeyword(keyword);
}

function isLand(card) {
  return card.kind === "land";
}

function isSpell(card) {
  return card.kind === "spell";
}

function isCreature(card) {
  return card.kind === "creature";
}

/* ---------------------------------------------------------------------- */
/* Invocations divines : certains dieux ne peuvent être lancés que si une  */
/* condition de légende est remplie. La condition est décrite dans les     */
/* données (champ `divine`) sous forme de clauses combinées en OU.         */
/*   board    : toutes ces cartes doivent être sur ton champ de bataille   */
/*   boardAny : au moins une de ces cartes sur ton champ de bataille       */
/*   cast     : ces sorts doivent avoir été lancés (doublons = N copies)   */
/*   died     : au moins une de ces créatures doit être morte              */
/*   survived : ces créatures doivent être en jeu depuis N tours du joueur */
/* ---------------------------------------------------------------------- */
function fallenCards(side) {
  return [...(side.graveyard || []), ...(side.exile || [])];
}

function divineClauseMet(side, clause) {
  const board = side.board || [];
  const fallen = fallenCards(side);

  if (clause.board && !clause.board.every((id) => board.some((unit) => unit.id === id))) return false;
  if (clause.boardAny && !clause.boardAny.some((id) => board.some((unit) => unit.id === id))) return false;

  if (clause.cast) {
    const needed = new Map();
    for (const id of clause.cast) needed.set(id, (needed.get(id) || 0) + 1);
    for (const [id, count] of needed) {
      const done = fallen.filter((card) => card.id === id && card.kind === "spell").length;
      if (done < count) return false;
    }
  }

  if (clause.died && !clause.died.some((id) => fallen.some((card) => card.id === id && card.kind === "creature"))) {
    return false;
  }

  if (clause.survived) {
    for (const requirement of clause.survived) {
      const ready = board.some(
        (unit) =>
          unit.id === requirement.id &&
          unit.currentLife > 0 &&
          (Number(unit.survivedTurns) || 0) >= requirement.turns
      );
      if (!ready) return false;
    }
  }
  return true;
}

function isDivineUnlocked(side, card) {
  if (!card?.divine?.any?.length) return true;
  return card.divine.any.some((clause) => divineClauseMet(side, clause));
}

function grantUnlockedInvocations(side) {
  side.invocations ||= [];
  for (const invocation of side.invocations) {
    if (invocation.granted || !isDivineUnlocked(side, invocation.card)) continue;
    invocation.granted = true;
    side.hand.push(invocation.card);
    logEvent(`${invocation.card.name} rejoint la main de ${sideDisplayName(side.side)} depuis la réserve divine.`);
    debugEvent("DIVINE_INVOCATION_UNLOCKED", { side: side.side, cardId: invocation.card.id });
    markOnlineDirty();
  }
}

// Détail lisible de la condition, pour la fiche de carte.
function describeDivineClause(side, clause) {
  const board = side.board || [];
  const fallen = fallenCards(side);
  const parts = [];
  const label = (id) =>
    state.cards.find((c) => c.id === id)?.name || state.spells.find((c) => c.id === id)?.name || id;

  for (const id of clause.board || []) {
    parts.push({ text: label(id), done: board.some((u) => u.id === id) });
  }
  if (clause.boardAny?.length) {
    parts.push({
      text: clause.boardAny.map(label).join(" ou "),
      done: clause.boardAny.some((id) => board.some((u) => u.id === id))
    });
  }
  if (clause.cast?.length) {
    const needed = new Map();
    for (const id of clause.cast) needed.set(id, (needed.get(id) || 0) + 1);
    for (const [id, count] of needed) {
      const done = fallen.filter((c) => c.id === id && c.kind === "spell").length;
      parts.push({
        text: count > 1 ? `${label(id)} ×${count} lancé(s) (${Math.min(done, count)}/${count})` : `${label(id)} lancé`,
        done: done >= count
      });
    }
  }
  if (clause.died?.length) {
    parts.push({
      text: `${clause.died.map(label).join(" ou ")} tombé au combat`,
      done: clause.died.some((id) => fallen.some((c) => c.id === id && c.kind === "creature"))
    });
  }
  for (const requirement of clause.survived || []) {
    const unit = board
      .filter((entry) => entry.id === requirement.id && entry.currentLife > 0)
      .sort((a, b) => (Number(b.survivedTurns) || 0) - (Number(a.survivedTurns) || 0))[0];
    const progress = Math.min(Number(unit?.survivedTurns) || 0, requirement.turns);
    parts.push({
      text: `${label(requirement.id)} en jeu depuis ${progress}/${requirement.turns} tours`,
      done: progress >= requirement.turns
    });
  }
  return parts;
}

// --- Point de passage unique des points de vie ------------------------
// Dégâts, soins, drain, lien de vie, fatigue : toute variation de PV passe
// par ici. La fonction borne la valeur, journalise sa source, puis constate
// la mort dans la foulée.
//
// Auparavant chaque effet écrivait `side.life` de son côté et comptait sur
// l'appelant pour penser à `checkVictory()`. Il suffisait qu'un chemin
// l'oublie pour que la partie continue avec un héros à 0 : le premier soin
// venu le ramenait alors au-dessus de zéro, et le joueur devenait immortel.
// Un point de passage unique retire la question du « qui doit y penser ».
//
// Renvoie la variation réellement appliquée — 0 si la partie est déjà finie.
function changeLife(side, delta, source = "inconnu") {
  if (!side) return 0;
  // Un état terminal est définitif : plus aucune écriture n'est acceptée,
  // pas même un soin déjà engagé par un effet en cours de résolution.
  if (state.phase === PHASES.OVER) {
    debugEvent("LIFE_REJECTED", { side: side.side, delta, source, reason: "partie terminée" });
    return 0;
  }
  const avant = finiteNumber(side.life);
  const vise = avant + finiteNumber(delta);
  // Les soins plafonnent à MAX_LIFE ; les dégâts n'ont pas de plancher, le
  // dépassement distinguant une mort nette d'une mort de justesse.
  const apres = delta > 0 ? Math.min(MAX_LIFE, vise) : vise;
  if (apres === avant) return 0;
  side.life = apres;
  const applied = apres - avant;
  debugEvent("LIFE", { side: side.side, from: avant, to: apres, delta: applied, source });
  if (state.started) {
    effects.play(applied > 0 ? "heal" : "damage", {
      target: commanderNode(side.side),
      element: applied > 0 ? "light" : "fire",
      text: `${applied > 0 ? "+" : ""}${applied}`,
      important: Math.abs(applied) >= 6
    });
  }
  checkVictory();
  return applied;
}

// Idempotente : une fois le vainqueur désigné, tout appel suivant sort
// immédiatement. Ni double écran, ni double récompense, ni changement de
// vainqueur.
function checkVictory() {
  if (state.phase === PHASES.OVER || !state.player || !state.enemy) return;
  const winner = determineWinner(state.player, state.enemy);
  if (!winner) return;

  state.phase = PHASES.OVER;
  state.winner = winner;
  clearGameTimers();
  isAnimating = false;
  sound.play("hero.death");
  const soundWinner = state.winner;
  // Habillage sonore, pas du gameplay : il doit franchir le verrou de fin.
  const jingleFin = () => sound.play(soundWinner === "player" ? "game.victory" : "game.defeat");
  jingleFin.horsGameplay = true;
  scheduleGameTask(jingleFin, 320);
  if (state.winner === "draw") {
    logEvent("Les deux héros tombent en même temps : égalité !");
  } else {
    const loser = state.winner === "player" ? "enemy" : "player";
    logEvent(`${sideDisplayName(loser)} tombe à 0 point de vie. ${sideDisplayName(state.winner)} remporte la partie !`);
  }
  debugEvent("GAME_OVER", { winner: state.winner, turn: state.turn });
  debugCheckpoint(state, "checkVictory");
  awardMatchProgress();
  const localSide = state.mode === "online" ? state.network.slot : state.mode === "pve" ? "player" : state.winner;
  const outcome = state.winner === "draw" ? "defeat" : state.winner === localSide ? "victory" : "defeat";
  effects.play(outcome, {
    target: state.winner === "draw" ? els.boardStage : commanderNode(state.winner),
    text: state.winner === "draw" ? "ÉGALITÉ" : outcome === "victory" ? "VICTOIRE" : "DÉFAITE"
  });
}

function awardMatchProgress() {
  if (state.progressAwarded || state.phase !== PHASES.OVER) return;
  state.progressAwarded = true;
  state.lastProgressAwards = [];

  const entries = [];
  if (state.mode === "online") {
    if (state.activeAccountId && state.network.slot) {
      entries.push({ accountId: state.activeAccountId, side: state.network.slot });
    }
  } else {
    if (state.activeAccountId) entries.push({ accountId: state.activeAccountId, side: "player" });
    if (state.mode === "pvp" && state.enemyAccountId && state.enemyAccountId !== state.activeAccountId) {
      entries.push({ accountId: state.enemyAccountId, side: "enemy" });
    }
  }

  for (const entry of entries) {
    const result = state.winner === "draw" ? "draw" : state.winner === entry.side ? "win" : "loss";
    const award = awardAccount(entry.accountId, result, state.matchId);
    if (award) state.lastProgressAwards.push({ ...award, side: entry.side });
  }
  refreshAccountMenus();
  renderAccountSummary();
  renderTopbarAccount();
}

function render() {
  if (!state.started) return;
  state.player.profile = normalizeClientProfile("player", state.player.profile);
  state.enemy.profile = normalizeClientProfile("enemy", state.enemy.profile);
  state.player.graveyard ||= [];
  state.enemy.graveyard ||= [];
  state.player.exile ||= [];
  state.enemy.exile ||= [];
  grantUnlockedInvocations(state.player);
  grantUnlockedInvocations(state.enemy);
  const handSide = getVisibleHandSide();
  // `bas` est le camp que ce navigateur contrôle, `haut` celui d'en face.
  // Les nœuds `els.player*` sont ceux du bas de l'écran et `els.enemy*`
  // ceux du haut : ils désignent une place, jamais un camp.
  const bas = getSide(sideDuBas());
  const haut = getSide(sideDuHaut());
  els.playerName.textContent = sideDisplayName(bas.side);
  els.enemyName.textContent = sideDisplayName(haut.side);
  els.playerCaption.textContent = `${bas.deckSpec.shortName} - ${bas.deckSpec.theme}.`;
  els.enemyCaption.textContent = `${haut.deckSpec.shortName} - ${haut.deckSpec.theme}.`;
  els.playerHero.style.setProperty("--hero-avatar", cssUrl(bas.profile?.avatar));
  els.enemyHero.style.setProperty("--hero-avatar", cssUrl(haut.profile?.avatar));
  els.playerLife.textContent = Math.max(0, bas.life);
  els.enemyLife.textContent = Math.max(0, haut.life);
  els.playerEnergy.textContent = describeManaPool(bas);
  els.enemyEnergy.textContent = describeManaPool(haut);
  els.playerDeck.textContent = bas.deck.length;
  els.enemyDeck.textContent = haut.deck.length;
  els.playerGraveyard.textContent = bas.graveyard.length;
  els.enemyGraveyard.textContent = haut.graveyard.length;
  els.playerExile.textContent = bas.exile.length;
  els.enemyExile.textContent = haut.exile.length;
  renderPilePreviews();
  els.playerLandsCount.textContent = bas.lands.length;
  els.enemyLandsCount.textContent = haut.lands.length;
  els.handTitle.textContent = `Main - ${sideDisplayName(handSide.side)}`;
  els.handCount.textContent = `${handSide.hand.length} carte${handSide.hand.length > 1 ? "s" : ""}`;
  const nextTurnLabel = phaseLabel();
  if (els.turnPill.textContent !== nextTurnLabel) {
    els.turnPill.textContent = nextTurnLabel;
    els.turnPill.classList.remove("is-turn-change");
    void els.turnPill.offsetWidth;
    els.turnPill.classList.add("is-turn-change");
  }
  els.actionHint.textContent = getActionHint();

  const playerCommander = commanderNode("player");
  const enemyCommander = commanderNode("enemy");
  playerCommander?.classList.toggle("is-active-turn", state.currentTurn === "player" && state.phase !== PHASES.OVER);
  enemyCommander?.classList.toggle("is-active-turn", state.currentTurn === "enemy" && state.phase !== PHASES.OVER);

  updateButtons();
  renderHand();
  // Chaque conteneur reçoit le camp qui occupe sa place à l'écran, et
  // continue de recevoir le nom logique de ce camp : le glisser-déposer et
  // le ciblage raisonnent en `player`/`enemy`, jamais en haut/bas.
  renderLands(els.playerLands, bas.lands, bas.side);
  renderLands(els.enemyLands, haut.lands, haut.side);
  renderEnemyHand();
  renderBoard(els.playerBoard, bas.board, bas.side);
  renderBoard(els.enemyBoard, haut.board, haut.side);
  renderLog();
  updateGameOver();
  sauvegarderPartie();
  if (state.network.dirty) {
    state.network.dirty = false;
    scheduleOnlinePublish(true);
  }
}

function renderPilePreviews() {
  for (const zone of document.querySelectorAll("[data-pile]")) {
    // `data-pile` est écrit dans le HTML : il nomme une PLACE sur la table
    // (« player » = tapis du bas), pas un camp de la partie.
    const [position, pileName] = zone.dataset.pile.split(":");
    const pile = state[sideAlaPosition(position)]?.[pileName] || [];
    const card = pile.at(-1);
    const preview = zone.querySelector(".pile-card-mini");
    const art = preview?.querySelector(".pile-card-mini-art");
    if (!preview || !art) continue;
    zone.classList.toggle("has-cards", pile.length > 0);
    preview.hidden = !card;
    art.style.setProperty("--pile-card-art", card ? cssUrl(card.image) : "none");
  }
}

function updateGameOver() {
  if (!els.gameOver) return;
  const over = state.started && state.phase === PHASES.OVER;
  els.gameOver.hidden = !over;
  if (!over) return;
  // Plus rien a reprendre : la sauvegarde ne doit pas survivre a la fin.
  oublierPartieSauvegardee();
  awardMatchProgress();

  const localSlot = state.mode === "online" ? state.network.slot : state.mode === "pve" ? "player" : null;
  let title;
  let text;
  if (state.winner === "draw" || !state.winner) {
    title = "Égalité";
    text = "Les deux héros tombent en même temps.";
  } else {
    const winnerName = sideDisplayName(state.winner);
    const loserName = sideDisplayName(state.winner === "player" ? "enemy" : "player");
    if (localSlot) {
      title = state.winner === localSlot ? "Victoire !" : "Défaite...";
    } else {
      title = `Victoire de ${winnerName}`;
    }
    text = `${winnerName} triomphe de ${loserName} au tour ${state.turn}.`;
  }
  els.gameOverTitle.textContent = title;
  els.gameOverText.textContent = text;
  if (els.gameOverXp) {
    if (state.lastProgressAwards.length === 0) {
      els.gameOverXp.innerHTML = '<p class="game-over-guest">Crée un profil pour enregistrer ton XP et ton grade.</p>';
    } else {
      els.gameOverXp.innerHTML = state.lastProgressAwards
        .map((award) => {
          const resultLabel = award.result === "win" ? "Victoire" : award.result === "loss" ? "Défaite" : "Égalité";
          const levelNotice = award.leveledUp ? `<strong>Niveau ${award.account.level} atteint</strong>` : "";
          const gradeNotice = award.gradeChanged ? `<strong>Nouveau grade : ${escapeHtml(award.grade.name)}</strong>` : "";
          return `
            <article class="game-over-xp-row">
              <img src="./${escapeHtml(award.grade.image)}" alt="${escapeHtml(award.grade.name)}" />
              <div>
                <span>${escapeHtml(award.account.name)} · ${resultLabel}</span>
                <strong>+${award.xpEarned} XP</strong>
                ${levelNotice}${gradeNotice}
              </div>
            </article>
          `;
        })
        .join("");
    }
  }
}

function rematch() {
  if (!state.started) return;
  const config = {
    mode: state.mode,
    playerDeckId: state.playerDeckId,
    enemyDeckId: state.enemyDeckId,
    playerProfile: state.player?.profile,
    enemyProfile: state.enemy?.profile,
    preserveNetwork: state.mode === "online"
  };
  if (state.mode === "online" && !state.network.enabled) {
    openStartMenu();
    return;
  }
  newGame(config);
  logEvent("Revanche lancée !");
  if (state.mode === "online") publishOnlineState();
  render();
}

function updateButtons() {
  // Une carte adverse encore en vol signifie que l'action précédente n'est
  // pas terminée à l'écran : rendre la main au joueur maintenant lui ferait
  // jouer par-dessus une animation qu'il n'a pas fini de lire.
  const foePlaying = enemyFlights.size > 0;
  const playing = state.phase !== PHASES.OVER && isCurrentSideHuman() && !foePlaying;
  const waitingForOpponent = state.phase !== PHASES.OVER && !playing;
  els.endTurn.disabled = !playing;
  els.endTurn.classList.toggle("is-opponent-turn", waitingForOpponent);
  els.endTurn.textContent = waitingForOpponent ? "Tour adverse" : "Fin du tour";

  // Le bouton rouge frappe directement le commandant avec l'attaquant choisi.
  const attacker = state.selectedAttackerId
    ? getCurrentSide().board.find((unit) => unit.uid === state.selectedAttackerId)
    : null;
  const heroReachable = Boolean(attacker && canTargetHero(attacker, getDefendingSide()));
  document.body.classList.toggle("targeting", Boolean(attacker) && playing && heroReachable);
  els.attackHero.disabled = !playing || !heroReachable;
  els.attackHero.textContent = attacker
    ? heroReachable
      ? `Frapper le commandant 🗡`
      : "Commandant protégé"
    : "Choisis une créature";
}

function renderHand() {
  const side = getVisibleHandSide();
  const mobileLandscape = isPhoneLandscape();
  const measuredHandWidth = els.playerHand.clientWidth || window.innerWidth;
  // Même principe que pour le champ de bataille : une main identique n'est
  // pas redessinée. La jouabilité et le verrou divin sont dans l'empreinte
  // car ils décident des classes appliquées.
  const empreinte = [
    side.side, state.handoffPending, mobileLandscape, measuredHandWidth, window.innerHeight,
    ...side.hand.map((card) => [
      card.uid, isPlayableFromHand(side, card),
      card.divine ? isDivineUnlocked(side, card) : ""
    ].join(":"))
  ].join("|");
  if (zoneInchangee(els.playerHand, empreinte)) return;

  const fragment = document.createDocumentFragment();
  if (state.handoffPending || side.hand.length === 0) {
    fragment.append(emptySlot(state.handoffPending ? "Main masquée" : "Main vide"));
    els.playerHand.innerHTML = "";
    els.playerHand.append(fragment);
    marquerZone(els.playerHand, empreinte);
    return;
  }

  const handCenter = (side.hand.length - 1) / 2;
  const handWidth = mobileLandscape
    ? Math.max(220, measuredHandWidth)
    : Math.max(320, measuredHandWidth);
  // Cette largeur doit rester strictement alignée avec la largeur CSS réelle.
  // L'ancienne valeur fixe de 176 px calculait un chevauchement beaucoup trop
  // fort alors que les cartes mesuraient 117–138 px : le centre d'une carte
  // pouvait alors appartenir à la hitbox de sa voisine et ouvrir la mauvaise
  // fiche. Les mains très fournies défilent plutôt que de rendre leurs cartes
  // impossibles à sélectionner.
  const cardWidth = mobileLandscape
    ? Math.max(68, Math.min(80, window.innerHeight * 0.183))
    : Math.max(117, Math.min(138, window.innerWidth * 0.0902));
  const maximumSpan = mobileLandscape ? handWidth * 0.92 : handWidth - 48;
  const naturalSpan = cardWidth * side.hand.length;
  const overlap = side.hand.length > 1
    ? Math.max(-cardWidth * 0.45, Math.min(0, (maximumSpan - naturalSpan) / (side.hand.length - 1)))
    : 0;
  const maximumRotation = mobileLandscape
    ? Math.min(3, 1.2 + side.hand.length * 0.25)
    : Math.min(8, 2.5 + side.hand.length * 0.65);
  const maximumDrop = mobileLandscape ? 2 : Math.min(9, 4 + side.hand.length * 0.45);
  for (const [index, card] of side.hand.entries()) {
    const node = renderCard(card, { mode: "hand" });
    const offset = index - handCenter;
    const normalizedOffset = handCenter === 0 ? 0 : offset / handCenter;
    node.style.setProperty("--hand-card-width", `${cardWidth}px`);
    node.style.setProperty("--hand-rotation", `${normalizedOffset * maximumRotation}deg`);
    node.style.setProperty("--hand-drop", `${Math.pow(Math.abs(normalizedOffset), 1.65) * maximumDrop}px`);
    node.style.setProperty("--hand-layer", `${50 + Math.round(handCenter - Math.abs(offset))}`);
    node.style.setProperty("--hand-overlap", `${overlap}px`);
    // Surbrillance des cartes réellement jouables maintenant.
    if (isPlayableFromHand(side, card)) node.classList.add("is-playable");
    else node.classList.add("is-unplayable");
    // Dieu dont l'invocation n'est pas encore débloquée.
    if (card.divine && !isDivineUnlocked(side, card)) {
      node.classList.add("is-divine-locked");
      node.dataset.divineDifficulty = String(card.divine.difficulty || 1);
    }
    const control = node.querySelector(".card-content");
    control.addEventListener("click", () => openCardDetail(card, { zone: "hand", side: side.side }));
    if (side.side === state.currentTurn && isCurrentSideHuman()) attachPlayDrag(node, card, side);
    fragment.append(node);
  }
  els.playerHand.innerHTML = "";
  els.playerHand.append(fragment);
  marquerZone(els.playerHand, empreinte);
}

function isPlayableFromHand(side, card) {
  if (!canActInMain(side)) return false;
  if (isLand(card)) return !side.landPlayed;
  if (isSpell(card)) return canPay(side, card);
  if (!isDivineUnlocked(side, card)) return false;
  return canFitCreatureOnBoard(side, card) && canPay(side, card);
}

// Main adverse : uniquement des dos de cartes. Le joueur voit qu'une main
// existe et combien elle compte, jamais son contenu. Le compte est plafonné
// pour que l'éventail reste lisible sur un écran de téléphone.
function renderEnemyHand() {
  if (!els.enemyHand) return;
  // L'éventail de dos appartient au camp affiché en haut, pas au camp
  // nommé `enemy` : en ligne, ce sont deux choses différentes.
  const foe = getSide(sideDuHaut());
  const total = foe?.hand?.length || 0;
  const affichees = Math.min(total, 7);
  // On ne compte que les dos : le badge de surplus ne doit pas fausser
  // la comparaison, sinon l'éventail se reconstruit à chaque rendu.
  const existantes = els.enemyHand.querySelectorAll(".enemy-hand-card").length;
  if (existantes === affichees) return; // évite de reconstruire à chaque rendu

  els.enemyHand.innerHTML = "";
  const centre = (affichees - 1) / 2;
  for (let i = 0; i < affichees; i += 1) {
    const dos = document.createElement("span");
    dos.className = "enemy-hand-card";
    const offset = centre === 0 ? 0 : (i - centre) / centre;
    dos.style.setProperty("--foe-card-rotation", `${offset * 7}deg`);
    dos.style.setProperty("--foe-card-drop", `${Math.pow(Math.abs(offset), 1.7) * 5}px`);
    dos.style.setProperty("--foe-card-index", String(i));
    els.enemyHand.append(dos);
  }
  els.enemyHand.dataset.count = String(total);
  // Au-delà du plafond d'affichage, un badge dit combien de cartes ne sont
  // pas représentées : le joueur ne doit pas croire qu'il en reste sept.
  if (total > affichees) {
    const surplus = document.createElement("span");
    surplus.className = "enemy-hand-overflow";
    surplus.textContent = `+${total - affichees}`;
    els.enemyHand.append(surplus);
  }

  // Le dernier dos arrivé s'installe brièvement : la main adverse réagit
  // visiblement à la pioche au lieu de changer silencieusement de taille.
  if (affichees > existantes && !prefersReducedEffects()) {
    const arrivee = els.enemyHand.lastElementChild;
    arrivee?.classList.add("is-arriving");
    window.setTimeout(() => arrivee?.classList.remove("is-arriving"), 420);
  }
}

// L'adversaire joue : le dos de carte quitte sa main, traverse le plateau
// et se pose. Sans cela la carte apparaît d'un coup, ce qui empêche de
// comprendre ce qui vient de se passer.
function animateEnemyPlay(destination, card = null, delay = 0) {
  if (!els.enemyHand || prefersReducedEffects()) return;
  const source = els.enemyHand.lastElementChild;
  const cible = validEffectRect(destination) || validEffectRect(els.enemyBoard);
  const depart = validEffectRect(source) || validEffectRect(els.enemyHand);
  if (!cible || !depart || !els.effectLayer) return;

  // Le dos quitte VRAIMENT l'éventail : sans cela la carte serait visible
  // à deux endroits pendant tout son vol, ce qui casse l'illusion.
  source?.remove();

  const vol = document.createElement("span");
  vol.className = "enemy-hand-card is-flying";
  vol.style.left = `${depart.left}px`;
  vol.style.top = `${depart.top}px`;
  vol.style.width = `${depart.width}px`;
  vol.style.height = `${depart.height}px`;
  vol.style.setProperty("--foe-fly-x", `${cible.left + cible.width / 2 - depart.left - depart.width / 2}px`);
  vol.style.setProperty("--foe-fly-y", `${cible.top + cible.height / 2 - depart.top - depart.height / 2}px`);
  vol.style.animationDelay = `${delay}ms`;
  // Deux faces : le dos reste visible jusqu'au retournement, près de la
  // destination. La face n'est jamais révélée au départ.
  const dos = document.createElement("span");
  dos.className = "foe-side foe-side--back";
  const face = document.createElement("span");
  face.className = "foe-side foe-side--front";
  if (card?.image) face.style.setProperty("--foe-art", cssUrl(card.image));
  vol.append(dos, face);
  els.effectLayer.append(vol);
  enemyFlights.add(vol);
  window.setTimeout(() => {
    vol.remove();
    enemyFlights.delete(vol);
    // Le contrôle ne revient qu'une fois la dernière carte posée.
    if (enemyFlights.size === 0 && state.started) updateButtons();
  }, 560 + delay);
}

// Toute carte adverse encore en vol, pour pouvoir les purger sur reset.
const enemyFlights = new Set();

function clearEnemyFlights() {
  for (const vol of enemyFlights) vol.remove();
  enemyFlights.clear();
}

function renderLands(container, lands, sideName) {
  const empreinte = lands.map((land) => `${land.uid || land.id}:${land.tapped}`).join("|");
  if (zoneInchangee(container, empreinte)) return;

  // Le fragment se construit AVANT d'effacer : une carte qui refuse de se
  // dessiner ne laisse plus la zone vide, et l'empreinte n'est posée qu'une
  // fois le contenu réellement en place.
  const fragment = document.createDocumentFragment();
  if (lands.length === 0) {
    fragment.append(emptySlot("Aucun terrain"));
  } else {
    for (const land of lands) {
      const node = renderLandPermanent(land);
      if (land.tapped) node.classList.add("is-tapped");
      node.addEventListener("click", () => openCardDetail(land, { zone: `${sideName}-lands` }));
      fragment.append(node);
    }
  }
  container.innerHTML = "";
  container.append(fragment);
  marquerZone(container, empreinte);
}

// Chaque carte represente environ 11 Ko de SVG et 119 noeuds : la
// reconstruire alors que rien n a change coute ~0,44 ms par carte sur un PC,
// plusieurs fois plus sur telephone. Une empreinte du contenu deja affiche
// evite de redessiner une zone identique. L empreinte doit contenir TOUT ce
// que la fonction de dessin lit, sinon l ecran se fige sur une valeur
// perimee : elle est donc construite a partir des memes calculs.
function zoneInchangee(container, empreinte) {
  if (!container) return false;
  return container.dataset.empreinte === empreinte;
}

// Posée seulement une fois le dessin terminé. Marquer la zone dès la lecture
// revenait à retenir un échec : si le dessin levait, la zone restait vide ET
// réputée à jour, donc plus jamais redessinée de la partie.
function marquerZone(container, empreinte) {
  if (container?.dataset) container.dataset.empreinte = empreinte;
}

// Changement de partie ou etat recu du reseau : on oublie les empreintes,
// sinon une zone au contenu par hasard identique resterait non redessinee.
function reinitialiserEmpreintes() {
  for (const container of [els.playerHand, els.playerBoard, els.enemyBoard, els.playerLands, els.enemyLands]) {
    if (container?.dataset) delete container.dataset.empreinte;
  }
}

// Largeur qui revient à une créature une fois les écarts retirés. Le CSS s'en
// sert pour plafonner la HAUTEUR de la carte, jamais sa largeur : le format
// reste alors exact, alors qu'une largeur contrainte à hauteur figée rendait
// les cartes filiformes dès six créatures.
// L'écart, lui, reste au CSS : il doit couvrir deux fois le débord latéral du
// corps de la créature (--unit-overhang), et le déduire ici de la largeur
// qu'il contribue lui-même à fixer serait circulaire.
// La rangée est positionnée en absolu par ses bords : sa largeur ne dépend pas
// de son contenu, donc la mesure peut précéder le remplacement sans forcer de
// calcul de mise en page supplémentaire.
function updateFieldMetrics(container, count) {
  if (!container) return;
  const style = window.getComputedStyle(container);
  const px = (value) => Number.parseFloat(value) || 0;
  const inner = container.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
  const gap = px(style.columnGap);
  const units = Math.max(1, count);
  const share = (inner - (units - 1) * gap) / units;
  container.style.setProperty("--field-card-share", `${Math.max(0, share)}px`);
}

function renderBoard(container, board, sideName) {
  // Repères communs à toutes les cartes de la zone : ils décident des
  // surbrillances, donc ils font partie de l'empreinte.
  const monTour = isCurrentSideHuman() && state.currentTurn === sideName && state.phase !== PHASES.OVER;
  const selected = state.selectedAttackerId
    ? getCurrentSide().board.find((entry) => entry.uid === state.selectedAttackerId)
    : null;
  const empreinte = [
    sideName, monTour, state.turn, state.phase, state.selectedAttackerId, state.selectedBlockerId,
    ...board.map((unit) => [
      unit.uid, unit.attack, unit.currentLife, unit.maxLife, unit.tapped, unit.stunTurns,
      unit.attacking, Boolean(unit.blocking), unit.survivedTurns, (unit.keywords || []).join("+"),
      canAttack(unit),
      selected && sideName !== state.currentTurn && isCurrentSideHuman()
        ? canTargetUnit(selected, unit, getDefendingSide())
        : ""
    ].join(":"))
  ].join("|");
  if (zoneInchangee(container, empreinte)) return;

  // Les nœuds sont volontairement recréés pour que leur SVG reflète les
  // statistiques courantes. On conserve néanmoins leur position précédente :
  // une petite animation FLIP rend les invocations, morts et réordonnancements
  // lisibles sans ajouter une seconde représentation du plateau.
  const previousRects = new Map(
    [...container.querySelectorAll(".game-card[data-uid]")].map((node) => [
      node.dataset.uid,
      node.getBoundingClientRect()
    ])
  );
  updateFieldMetrics(container, board.length);
  const fragment = document.createDocumentFragment();
  if (board.length === 0) {
    fragment.append(emptySlot(sideName === "player" ? "Ton champ de bataille" : "Champ adverse"));
  }
  for (const unit of board) {
    const node = renderCard(unit, { mode: "board", side: sideName });
    node.dataset.uid = unit.uid;
    const survivalGoal = survivalGoalForUnit(unit);
    if (survivalGoal > 0) {
      const timer = document.createElement("span");
      const progress = Math.min(Number(unit.survivedTurns) || 0, survivalGoal);
      timer.className = `evolution-timer${progress >= survivalGoal ? " is-ready" : ""}`;
      timer.textContent = `⏳ ${progress}/${survivalGoal}`;
      timer.title = progress >= survivalGoal ? "Évolution débloquée" : "Tours survécus";
      node.append(timer);
    }
    if (unit.attacking) node.classList.add("is-attacking");
    if (unit.blocking) node.classList.add("is-blocking");
    if (unit.tapped) node.classList.add("is-exhausted");
    if (unit.stunTurns > 0) node.classList.add("is-frozen");
    if (unit.uid === state.selectedBlockerId) node.classList.add("is-selected");

    // Repères de combat Hearthstone : créatures prêtes, attaquant sélectionné,
    // cibles légales et provocations adverses. `monTour` et `selected` sont
    // calculés une seule fois plus haut, avec l'empreinte de la zone.
    if (monTour && canAttack(unit)) node.classList.add("can-attack");
    if (unit.uid === state.selectedAttackerId) node.classList.add("is-attacking");

    if (selected && sideName !== state.currentTurn && isCurrentSideHuman()) {
      if (canTargetUnit(selected, unit, getDefendingSide())) node.classList.add("is-target");
      else node.classList.add("is-protected");
    }

    const summoningSick =
      sideName === state.currentTurn &&
      !unit.tapped &&
      unit.stunTurns === 0 &&
      unit.createdTurn >= state.turn &&
      !hasKeyword(unit, "Célérité") &&
      !hasTaunt(unit);
    if (summoningSick) node.classList.add("is-summoning-sick");
    if (hasTaunt(unit)) node.classList.add("is-defender");
    decorateBattlefieldUnit(node, unit, { summoningSick });

    const control = node.querySelector(".card-content");
    control.addEventListener("click", () => handleBoardCardClick(unit, sideName));
    // Tap/clic et appui long restent des consultations. Un vrai déplacement
    // au-delà du seuil est le seul geste qui bascule vers le drag d'attaque.
    attachLongPressPreview(control, unit, { zone: "board", side: sideName });
    if (monTour && canAttack(unit)) attachAttackDrag(node, unit);
    fragment.append(node);
  }
  // Échange atomique : le plateau n'est effacé qu'une fois toutes ses
  // créatures dessinées, et l'empreinte ne vaut que pour ce contenu-là.
  container.innerHTML = "";
  container.dataset.unitCount = String(board.length);
  container.dataset.density = board.length >= 6 ? "crowded" : board.length >= 4 ? "compact" : "open";

  container.append(fragment);
  marquerZone(container, empreinte);
  animateBoardReflow(container, previousRects);
}

const DEFAULT_ART_FRAMING = Object.freeze({
  battlefield: Object.freeze({ x: 50, y: 40, scale: 1 }),
  turn: Object.freeze({ x: 50, y: 42, scale: 1 })
});

// Les illustrations sources restent communes à la main, à la fiche détaillée
// et au terrain. Seules les surfaces compactes lisent ces exceptions : le
// cadrage complet historique n'est donc jamais altéré. Les valeurs x/y sont
// des positions en pourcentage et scale conserve toujours le ratio de l'art.
const CARD_ART_FRAMING = Object.freeze({
  familliers: Object.freeze({
    battlefield: Object.freeze({ x: 5, y: 100, scale: 1.45 }),
    turn: Object.freeze({ x: 5, y: 100, scale: 1.45 })
  }),
  johanna: Object.freeze({
    battlefield: Object.freeze({ x: 35, y: 40, scale: 1 }),
    turn: Object.freeze({ x: 35, y: 40, scale: 1 })
  }),
  "chevalier-froussard": Object.freeze({
    battlefield: Object.freeze({ x: 14, y: 46, scale: 1 }),
    turn: Object.freeze({ x: 14, y: 46, scale: 1 })
  }),
  "apocalypse-umi": Object.freeze({
    battlefield: Object.freeze({ x: 18, y: 44, scale: 1 }),
    turn: Object.freeze({ x: 18, y: 44, scale: 1 })
  }),
  "reine-parasite": Object.freeze({
    battlefield: Object.freeze({ x: 50, y: 78, scale: 1.16 }),
    turn: Object.freeze({ x: 50, y: 68, scale: 1.08 })
  }),
  "robot-antique-petit-compagnon": Object.freeze({
    battlefield: Object.freeze({ x: 10, y: 50, scale: 1 }),
    turn: Object.freeze({ x: 10, y: 50, scale: 1 })
  }),
  "robot-antique-argonien": Object.freeze({
    battlefield: Object.freeze({ x: 0, y: 52, scale: 1 }),
    turn: Object.freeze({ x: 0, y: 52, scale: 1 })
  }),
  "robot-antique-khajiit": Object.freeze({
    battlefield: Object.freeze({ x: 18, y: 52, scale: 0.96 }),
    turn: Object.freeze({ x: 18, y: 52, scale: 1 })
  }),
  "comte-thaelion": Object.freeze({
    battlefield: Object.freeze({ x: 0, y: 43, scale: 1 }),
    turn: Object.freeze({ x: 0, y: 43, scale: 1 })
  }),
  "mage-supreme-claudia": Object.freeze({
    battlefield: Object.freeze({ x: 25, y: 40, scale: 1 }),
    turn: Object.freeze({ x: 25, y: 40, scale: 1 })
  }),
  "diplomate-aethran": Object.freeze({
    battlefield: Object.freeze({ x: 75, y: 40, scale: 1 }),
    turn: Object.freeze({ x: 75, y: 40, scale: 1 })
  }),
  sirenes: Object.freeze({ battlefield: Object.freeze({ x: 50, y: 48, scale: 0.9 }) }),
  "robot-antique-drone": Object.freeze({
    battlefield: Object.freeze({ x: 2, y: 48, scale: 1 }),
    turn: Object.freeze({ x: 2, y: 48, scale: 1 })
  }),
  "ninja-toits": Object.freeze({
    battlefield: Object.freeze({ x: 10, y: 55, scale: 0.96 }),
    turn: Object.freeze({ x: 10, y: 55, scale: 1 })
  }),
  "animal-bhaal": Object.freeze({
    battlefield: Object.freeze({ x: 50, y: 48, scale: 0.76 }),
    turn: Object.freeze({ x: 50, y: 48, scale: 0.92 })
  }),
  "dragon-rouge-ulgod": Object.freeze({
    battlefield: Object.freeze({ x: 12, y: 48, scale: 0.9 }),
    turn: Object.freeze({ x: 12, y: 48, scale: 0.96 })
  }),
  "petit-elementaire-obscur": Object.freeze({
    battlefield: Object.freeze({ x: 0, y: 40, scale: 1 }),
    turn: Object.freeze({ x: 0, y: 40, scale: 1 })
  }),
  "gardien-enflamme": Object.freeze({
    battlefield: Object.freeze({ x: 35, y: 40, scale: 1 }),
    turn: Object.freeze({ x: 35, y: 40, scale: 1 })
  })
});

function artworkFraming(cardId, surface) {
  return CARD_ART_FRAMING[cardId]?.[surface] || DEFAULT_ART_FRAMING[surface];
}

function applyArtworkFraming(node, prefix, framing) {
  if (!node || !framing) return;
  node.style.setProperty(`--${prefix}-art-x`, `${framing.x}%`);
  node.style.setProperty(`--${prefix}-art-y`, `${framing.y}%`);
  node.style.setProperty(`--${prefix}-art-scale`, String(framing.scale));
}

function turnAnnouncementArtwork(side) {
  const image = side?.profile?.avatar || DEFAULT_PROFILES.player.avatar;
  const cardId = state.cards.find((card) => card.image === image)?.id;
  return { image, ...artworkFraming(cardId, "turn") };
}

const BATTLEFIELD_KEYWORD_ICONS = Object.freeze([
  Object.freeze({ keyword: "Défenseur", glyph: "◆", label: "Défenseur — doit être ciblé en premier" }),
  Object.freeze({ keyword: "Vigilance", glyph: "◉", label: "Vigilance — attaque sans s'engager" }),
  Object.freeze({ keyword: "Vol", glyph: "✦", label: "Vol" }),
  Object.freeze({ keyword: "Contact mortel", glyph: "☠", label: "Contact mortel" }),
  Object.freeze({ keyword: "Lien de vie", glyph: "♥", label: "Lien de vie" }),
  Object.freeze({ keyword: "Célérité", glyph: "➤", label: "Célérité" }),
  Object.freeze({ keyword: "Immortel", glyph: "∞", label: "Immortel" })
]);

// Sur le champ de bataille la carte devient une unité : portrait dominant,
// nom court et statistiques externes, bien plus lisibles que le petit texte
// du SVG. Le bouton et son aria-label restent l'unique hitbox interactive.
function decorateBattlefieldUnit(article, unit, { summoningSick = false } = {}) {
  const life = finiteNumber(unit.currentLife ?? unit.life);
  const maxLife = Math.max(1, finiteNumber(unit.maxLife ?? unit.life));
  const attack = finiteNumber(unit.attack);
  const lifeRatio = life / maxLife;

  article.classList.toggle("is-wounded", life < maxLife);
  article.classList.toggle("is-critical", life > 0 && lifeRatio <= 0.34);
  article.classList.toggle("is-legendary", /l[ée]gendaire/i.test(unit.type || ""));
  article.classList.toggle("has-lifelink", hasKeyword(unit, "Lien de vie"));
  article.classList.toggle("is-airborne", hasKeyword(unit, "Vol"));

  const control = article.querySelector(".card-content");
  control?.setAttribute(
    "aria-label",
    `${unit.name}, ${attack} attaque, ${life} vie${summoningSick ? ", en attente d'invocation" : ""}`
  );

  const presence = document.createElement("div");
  presence.className = "unit-presence";
  presence.setAttribute("aria-hidden", "true");

  const portrait = document.createElement("div");
  portrait.className = "unit-portrait";
  if (unit.image) portrait.style.setProperty("--unit-art", cssUrl(unit.image));
  applyArtworkFraming(portrait, "unit", artworkFraming(unit.id, "battlefield"));
  presence.append(portrait);

  // Pas de bandeau de nom sur le terrain : à cette taille il ne tenait pas
  // entre les deux médaillons et se faisait tronquer à trois lettres. La
  // créature se reconnaît à son illustration, et l'aperçu donne le nom en
  // entier. Le nom reste porté par le libellé accessible du bouton.
  const attackOrb = document.createElement("span");
  attackOrb.className = "unit-stat unit-stat--attack";
  attackOrb.textContent = String(attack);
  attackOrb.title = "Attaque";
  presence.append(attackOrb);

  const lifeOrb = document.createElement("span");
  lifeOrb.className = "unit-stat unit-stat--life";
  lifeOrb.textContent = String(life);
  lifeOrb.title = `Vie : ${life}/${maxLife}`;
  presence.append(lifeOrb);

  const statuses = document.createElement("span");
  statuses.className = "unit-statuses";
  for (const status of BATTLEFIELD_KEYWORD_ICONS) {
    if (!hasKeyword(unit, status.keyword)) continue;
    const icon = document.createElement("i");
    icon.className = `unit-status unit-status--${keywordKey(status.keyword).replace(/\s+/g, "-")}`;
    icon.textContent = status.glyph;
    icon.title = status.label;
    statuses.append(icon);
  }
  if (finiteNumber(unit.stunTurns) > 0) {
    const frozen = document.createElement("i");
    frozen.className = "unit-status unit-status--gel";
    frozen.textContent = "❄";
    frozen.title = "Gelée";
    statuses.append(frozen);
  } else if (summoningSick) {
    const waiting = document.createElement("i");
    waiting.className = "unit-status unit-status--invocation";
    waiting.textContent = "◷";
    waiting.title = "Mal d'invocation";
    statuses.append(waiting);
  }
  if (statuses.children.length > 0) presence.append(statuses);
  article.append(presence);
}

function animateBoardReflow(container, previousRects) {
  if (previousRects.size === 0 || prefersReducedEffects() || !globalThis.requestAnimationFrame) return;
  requestAnimationFrame(() => {
    for (const node of container.querySelectorAll(".game-card[data-uid]")) {
      const previous = previousRects.get(node.dataset.uid);
      if (!previous) continue;
      const next = node.getBoundingClientRect();
      const dx = previous.left - next.left;
      const dy = previous.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      node.style.setProperty("--flip-x", `${dx}px`);
      node.style.setProperty("--flip-y", `${dy}px`);
      node.classList.add("is-repositioning");
      const cleanup = () => node.classList.remove("is-repositioning");
      node.addEventListener("animationend", cleanup, { once: true });
      scheduleGameTask(cleanup, 360, state.matchId);
    }
  });
}

function survivalGoalForUnit(unit) {
  let goal = 0;
  for (const card of state.cards) {
    for (const clause of card.divine?.any || []) {
      for (const requirement of clause.survived || []) {
        if (requirement.id === unit.id) goal = Math.max(goal, Number(requirement.turns) || 0);
      }
    }
  }
  return goal;
}

// Intention de plateau : un clic/tap sans déplacement inspecte toujours une
// carte alliée, y compris l'attaquant sélectionné. Sur tactile uniquement, une
// cible adverse légale peut encore être frappée d'un tap après sélection ; sur
// PC, l'attaque reste un drag ou une action explicite dans la fiche.
const APPUI_LONG_MS = 500;
const DRAG_THRESHOLD_PX = 8;
// Un appui long est suivi d'un clic synthétique : ce drapeau le neutralise,
// une seule fois, pour que la consultation ne se transforme pas en action.
let apercuAppuiLong = false;

function attachLongPressPreview(node, card, context) {
  let timer = 0;
  let depart = null;
  const annuler = () => {
    window.clearTimeout(timer);
    timer = 0;
    depart = null;
  };
  node.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    apercuAppuiLong = false;
    depart = { x: event.clientX, y: event.clientY };
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      // Le geste devient une consultation : plus aucune sélection ne suit.
      apercuAppuiLong = true;
      resetDrag();
      navigator.vibrate?.(12);
      openCardDetail(card, context);
    }, APPUI_LONG_MS);
  });
  node.addEventListener("pointermove", (event) => {
    if (!depart || !timer) return;
    if (Math.hypot(event.clientX - depart.x, event.clientY - depart.y) > DRAG_THRESHOLD_PX) annuler();
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
    node.addEventListener(type, annuler);
  }
}

function handleBoardCardClick(unit, sideName) {
  // L'appui long vient d'ouvrir la fiche : le clic synthétique qui suit ne
  // doit pas enchaîner sur une sélection.
  if (apercuAppuiLong) {
    apercuAppuiLong = false;
    return;
  }
  const myTurn = isCurrentSideHuman() && state.phase !== PHASES.OVER;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!finePointer && myTurn && sideName !== state.currentTurn && state.selectedAttackerId) {
    attackUnit(unit.uid);
    return;
  }

  openCardDetail(unit, { zone: "board", side: sideName });
}

/* ===================================================================== */
/* Glisser-déposer (souris/tactile) façon Hearthstone.                    */
/*  - Carte de la main -> lâchée sur le champ de bataille = on la joue.    */
/*  - Créature prête -> lâchée sur une cible = attaque avec flèche visée.  */
/* Le clic reste actif : un simple clic (sans déplacement) ouvre la fiche. */
/* ===================================================================== */
const dragState = {
  pending: false,
  active: false,
  mode: null, // "play" | "attack"
  node: null,
  card: null,
  side: null,
  uid: null,
  startX: 0,
  startY: 0,
  pointerId: null,
  pointerType: "",
  ghost: null,
  suppressClick: false
};
let handRenderPending = false;

// Raison courte et actionnable d'un refus, affichée au joueur.
function unplayableReason(side, card) {
  if (!canActInMain(side)) return "Ce n'est pas le moment de jouer cette carte.";
  if (isLand(card)) return "Tu as déjà posé un terrain ce tour.";
  if (card.divine && !isDivineUnlocked(side, card)) {
    return `${card.name} exige encore ses conditions d'invocation.`;
  }
  if (!canPay(side, card)) {
    return manaPaymentError(side, card);
  }
  if (!isSpell(card) && !canFitCreatureOnBoard(side, card)) return "Ton terrain est déjà plein.";
  return "Cette carte ne peut pas être jouée maintenant.";
}

function attachPlayDrag(node, card, side) {
  node.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.pointerType === "mouse" && event.buttons !== 1) return;
    if (!isPlayableFromHand(side, card)) {
      // Une carte injouable ne doit pas rester muette. Le refus n'apparaît
      // qu'au premier vrai geste de jeu : un simple tap continue d'ouvrir
      // la fiche sans déclencher d'alerte.
      const startX = event.clientX;
      const startY = event.clientY;
      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", cleanup);
        window.removeEventListener("pointercancel", cleanup);
      };
      const onMove = (move) => {
        if (Math.hypot(move.clientX - startX, move.clientY - startY) < DRAG_THRESHOLD_PX) return;
        cleanup();
        rejectCardAction(node, unplayableReason(side, card));
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", cleanup);
      window.addEventListener("pointercancel", cleanup);
      return;
    }
    beginDragCandidate(event, { mode: "play", node, card, side });
  });
}

function attachAttackDrag(node, unit) {
  node.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (els.cardModal && !els.cardModal.hidden) return;
    if (!(isCurrentSideHuman() && state.phase !== PHASES.OVER && canAttack(unit))) return;
    beginDragCandidate(event, { mode: "attack", node, uid: unit.uid });
  });
}

function beginDragCandidate(event, spec) {
  if (els.cardModal && !els.cardModal.hidden) return;
  if (dragState.pending) resetDrag();
  dragState.pending = true;
  dragState.active = false;
  dragState.mode = spec.mode;
  dragState.node = spec.node;
  dragState.card = spec.card || null;
  dragState.side = spec.side || null;
  dragState.uid = spec.uid || null;
  dragState.startX = event.clientX;
  dragState.startY = event.clientY;
  dragState.pointerId = event.pointerId;
  dragState.pointerType = event.pointerType || "";
  dragState.suppressClick = false;
  // La capture de pointeur n'est PAS posée ici. Capturer dès le pointerdown
  // redirige le clic suivant vers la carte entière au lieu du bouton
  // `.card-content` qui le porte : sur toute carte jouable — donc équipée du
  // glisser — le simple clic n'ouvrait plus l'aperçu agrandi. Elle est posée
  // à l'activation du glisser, dans `activateDrag`, quand elle sert vraiment.
}

// Capture posée au moment où le glisser démarre réellement : à partir de là
// tous les événements de ce pointeur reviennent à la carte, même si le doigt
// sort de son cadre.
function capturerPointeur() {
  if (!dragState.node?.setPointerCapture || dragState.pointerId === null) return;
  try {
    dragState.node.setPointerCapture(dragState.pointerId);
  } catch {}
}

function onDragPointerMove(event) {
  if (!dragState.pending || event.pointerId !== dragState.pointerId) return;
  if (event.cancelable) event.preventDefault();
  if (!dragState.active) {
    const moved = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
    if (moved < DRAG_THRESHOLD_PX) return;
    activateDrag(event);
  }
  updateDrag(event);
}

function activateDrag(event) {
  dragState.active = true;
  dragState.suppressClick = true;
  capturerPointeur();
  document.body.classList.add("is-dragging");
  ensureDragLayer();

  if (dragState.mode === "play") {
    const rect = dragState.node.getBoundingClientRect();
    const ghost = dragState.node.cloneNode(true);
    ghost.classList.add("drag-ghost");
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    dragLayerEl.append(ghost);
    dragState.ghost = ghost;
    dragState.node.classList.add("is-drag-source");
    playDropField()?.classList.add("is-drop-ready");
    navigator.vibrate?.(12);
  } else {
    setDragArrowVisible(true);
    dragState.node.classList.add("is-drag-attacking");
  }
}

function updateDrag(event) {
  if (dragState.mode === "play") {
    if (dragState.ghost) {
      dragState.ghost.style.left = `${event.clientX}px`;
      dragState.ghost.style.top = `${event.clientY}px`;
    }
    const overField = isOverPlayField(event.clientX, event.clientY);
    playDropField()?.classList.toggle("is-drop-target", overField);
  } else {
    const rect = dragState.node.getBoundingClientRect();
    drawAimArrow(rect.left + rect.width / 2, rect.top + rect.height / 2, event.clientX, event.clientY);
    highlightAttackTarget(event.clientX, event.clientY);
  }
}

function onDragPointerUp(event) {
  hideAttackArrowVisual();
  if (!dragState.pending || event.pointerId !== dragState.pointerId) return;
  const wasActive = dragState.active;
  const suppressClick = dragState.suppressClick;
  if (wasActive) {
    if (dragState.mode === "play") finishPlayDrag(event);
    else finishAttackDrag(event);
  }
  resetDrag();
  flushPendingHandRender();
  if (suppressClick) {
    // Empêche le clic « fiche » de suivre un vrai glisser.
    const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 0);
  }
}

function onDragPointerCancel(event) {
  hideAttackArrowVisual();
  if (!dragState.pending || event.pointerId !== dragState.pointerId) return;
  resetDrag();
  flushPendingHandRender();
}

function finishPlayDrag(event) {
  if (isOverPlayField(event.clientX, event.clientY) && dragState.card && dragState.side) {
    navigator.vibrate?.(22);
    playCardFromHand(dragState.side, dragState.card.uid);
  }
}

function finishAttackDrag(event) {
  const target = attackTargetAt(event.clientX, event.clientY);
  const attackerUid = dragState.uid;
  // Relâchement hors d'une cible valide : on annule tout le ciblage.
  if (!target) {
    resetAttackState();
    return;
  }
  state.selectedAttackerId = attackerUid;
  if (target.type === "hero") attackHero();
  else attackUnit(target.uid);
}

function resetDrag() {
  if (dragState.node?.hasPointerCapture?.(dragState.pointerId)) {
    try {
      dragState.node.releasePointerCapture(dragState.pointerId);
    } catch {}
  }
  if (dragState.ghost) dragState.ghost.remove();
  dragState.node?.classList.remove("is-drag-source", "is-drag-attacking");
  document.body.classList.remove("is-dragging");
  els.playerBoard?.closest(".mat-zone--field")?.classList.remove("is-drop-target");
  els.playerBoard?.closest(".mat-zone--field")?.classList.remove("is-drop-ready");
  els.enemyBoard?.closest(".mat-zone--field")?.classList.remove("is-drop-target");
  els.enemyBoard?.closest(".mat-zone--field")?.classList.remove("is-drop-ready");
  clearAttackTargetHighlight();
  setDragArrowVisible(false);
  dragState.pending = false;
  dragState.active = false;
  dragState.mode = null;
  dragState.node = null;
  dragState.card = null;
  dragState.side = null;
  dragState.uid = null;
  dragState.pointerId = null;
  dragState.pointerType = "";
  dragState.ghost = null;
  dragState.suppressClick = false;
  discardDragLayer();
}

// Nettoyage purement visuel du ciblage : flèche, surbrillances, capture de
// pointeur. Ne touche pas à l'état logique, donc appelable pendant un rendu.
// Refus d'action : le joueur doit comprendre POURQUOI rien ne se passe.
// Secousse courte sur la carte concernée + teinte d'erreur + son, plutôt
// qu'un échec silencieux ou une boîte de dialogue bloquante.
// `cible` accepte le nœud directement (cas du glisser, où on l'a déjà) ou
// un uid (cas des refus levés depuis le moteur). Les cartes en main ne
// portent pas de data-uid, d'où la recherche par uid qui échouait seule.
function rejectCardAction(cible, message) {
  const node = cible instanceof Element
    ? cible
    : els.playerHand?.querySelector(`.game-card[data-uid="${cssAttr(cible)}"]`);
  if (node && !prefersReducedEffects()) {
    node.classList.remove("is-rejected");
    void node.offsetWidth;
    node.classList.add("is-rejected");
    window.setTimeout(() => node.classList.remove("is-rejected"), 420);
  }
  sound.play("ui.reject");
  navigator.vibrate?.(18);
  if (message) logEvent(message);
}

function clearAttackPreview() {
  setDragArrowVisible(false);
  clearAttackTargetHighlight();
  resetDrag();
}

// Point d'entrée unique pour annuler un ciblage, quelle qu'en soit la raison.
// Tout chemin qui interrompt une attaque doit passer par ici.
function resetAttackState({ rerender = true } = {}) {
  clearAttackPreview();
  if (!state.selectedAttackerId) return;
  state.selectedAttackerId = null;
  for (const unit of [...(state.player?.board || []), ...(state.enemy?.board || [])]) {
    unit.attacking = false;
  }
  if (rerender) render();
}

function flushPendingHandRender() {
  if (!handRenderPending || dragState.pending || !state.started) return;
  handRenderPending = false;
  renderHand();
}

function playDropField() {
  const board = dragState.side?.side === "enemy" ? els.enemyBoard : els.playerBoard;
  return board?.closest(".mat-zone--field") || board || null;
}

function isOverPlayField(x, y) {
  const field = playDropField();
  if (!field) return false;
  const r = field.getBoundingClientRect();
  const pad = 30;
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

// Cible d'attaque sous le pointeur : créature adverse valide ou commandant.
function attackTargetAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  const attacker = getCurrentSide().board.find((u) => u.uid === dragState.uid);
  if (!attacker) return null;
  const defender = getDefendingSide();
  const defendingBoard = defender.side === "player" ? els.playerBoard : els.enemyBoard;
  const defendingCommander = commanderNode(defender.side);

  const enemyCard = el.closest("#enemy-board .game-card, #player-board .game-card");
  if (enemyCard && defendingBoard?.contains(enemyCard)) {
    const unit = defender.board.find((u) => u.uid === enemyCard.dataset.uid);
    if (unit && canTargetUnit(attacker, unit, defender)) return { type: "unit", uid: unit.uid };
    return null;
  }
  if (defendingCommander?.contains(el) && canTargetHero(attacker, defender)) {
    return { type: "hero" };
  }
  return null;
}

function highlightAttackTarget(x, y) {
  clearAttackTargetHighlight();
  const target = attackTargetAt(x, y);
  dragArrowEl?.classList.toggle("is-valid-target", Boolean(target));
  if (!target) return;
  if (target.type === "hero") {
    commanderNode(getDefendingSide().side)?.classList.add("is-drop-target");
  } else {
    const board = getDefendingSide().side === "player" ? els.playerBoard : els.enemyBoard;
    const node = board?.querySelector(`.game-card[data-uid="${cssAttr(target.uid)}"]`);
    node?.classList.add("is-drop-hit");
  }
}

function clearAttackTargetHighlight() {
  dragArrowEl?.classList.remove("is-valid-target");
  commanderNode("player")?.classList.remove("is-drop-target");
  commanderNode("enemy")?.classList.remove("is-drop-target");
  for (const n of document.querySelectorAll(".game-card.is-drop-hit")) n.classList.remove("is-drop-hit");
}

function cssAttr(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}

/* --- Calque de glisser : fantôme de carte + flèche de visée --- */
let dragLayerEl = null;
let dragArrowEl = null;

function setDragArrowVisible(visible) {
  if (!dragArrowEl) return;
  dragArrowEl.hidden = !visible;
  dragArrowEl.classList.toggle("is-visible", visible);
  if (!visible) {
    dragArrowEl.classList.remove("is-valid-target");
    for (const path of dragArrowEl.querySelectorAll(".drag-arrow-line, .drag-arrow-glow")) {
      path.removeAttribute("d");
    }
  }
}

function hideAttackArrowVisual() {
  setDragArrowVisible(false);
}

function discardDragLayer() {
  dragLayerEl?.remove();
  dragLayerEl = null;
  dragArrowEl = null;
}

function ensureDragLayer() {
  if (dragLayerEl) return;
  dragLayerEl = document.createElement("div");
  dragLayerEl.className = "drag-layer";
  dragArrowEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  dragArrowEl.setAttribute("class", "drag-arrow");
  dragArrowEl.hidden = true;
  dragArrowEl.innerHTML = `
    <defs>
      <marker id="aim-head" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
        <path d="M0,0 L6,3 L0,6 Z" fill="#ff5a4d" />
      </marker>
    </defs>
    <path class="drag-arrow-glow" />
    <path class="drag-arrow-line" marker-end="url(#aim-head)" />`;
  dragLayerEl.append(dragArrowEl);
  document.body.append(dragLayerEl);
}

function drawAimArrow(x1, y1, x2, y2) {
  if (!dragArrowEl) return;
  const midX = (x1 + x2) / 2;
  const midY = Math.min(y1, y2) - Math.abs(x2 - x1) * 0.12 - 30;
  const route = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;
  for (const path of dragArrowEl.querySelectorAll(".drag-arrow-line, .drag-arrow-glow")) {
    path.setAttribute("d", route);
  }
}

// La galerie complète est passée dans cartes.html : on ne rend plus ici
// qu'un décompte. Construire 128 cartes et autant d'illustrations dans le
// panneau latéral coûtait cher pour un contenu qui doublonnait la page
// Collection. Le bloc est conservé, mais réduit à son résumé.
function renderGallery() {
  if (els.gallery) els.gallery.innerHTML = "";
  if (els.cardCountSummary) {
    els.cardCountSummary.textContent = `${state.cards.length} créatures · ${state.lands.length} terrains · ${state.spells.length} sorts`;
  }
}

const AUDIT_MIN_CREATURES = 6;
const AUDIT_MIN_SPELLS = 4;
const FAMILY_DOT = {
  Blanc: "#f4e3b6",
  Bleu: "#69d0f2",
  Noir: "#b389c9",
  Rouge: "#ff8a5a",
  Vert: "#a9d778"
};

function computeColorBalance() {
  return COLORS.map((color) => {
    const creatures = state.cards.filter((card) => card.family === color).length;
    const spells = state.spells.filter((card) => card.family === color).length;
    const lands = state.lands.filter((card) => card.family === color).length;
    return {
      color,
      creatures,
      spells,
      lands,
      missingCreatures: Math.max(0, AUDIT_MIN_CREATURES - creatures),
      missingSpells: Math.max(0, AUDIT_MIN_SPELLS - spells)
    };
  });
}

function renderDeckAudit() {
  if (!els.deckAudit) return;
  const balance = computeColorBalance();
  const neutralSpells = state.spells.filter((card) => card.family === "Incolore").length;

  const rows = balance
    .map((row) => {
      const gaps = [];
      if (row.missingCreatures > 0) gaps.push(`${row.missingCreatures} créature(s)`);
      if (row.missingSpells > 0) gaps.push(`${row.missingSpells} sort(s)`);
      const verdict = gaps.length
        ? `<span class="audit-need">manque ${gaps.join(" + ")}</span>`
        : `<span class="audit-ok">équilibré</span>`;
      return `
        <div class="audit-row">
          <span class="audit-dot" style="--dot:${FAMILY_DOT[row.color]}"></span>
          <span class="audit-color">${escapeHtml(row.color)}</span>
          <span class="audit-counts">${row.creatures} cr. · ${row.spells} sr. · ${row.lands} terr.</span>
          ${verdict}
        </div>
      `;
    })
    .join("");

  els.deckAudit.innerHTML = `
    <p class="audit-head">Base mono-couleur visée : au moins ${AUDIT_MIN_CREATURES} créatures et ${AUDIT_MIN_SPELLS} sorts uniques par couleur (terrains comptés à part).</p>
    ${rows}
    <p class="audit-foot">Sorts incolores polyvalents jouables dans tous les decks : ${neutralSpells}.</p>
  `;
}

// Le cadre d'illustration doit toujours être rempli. Le champ `art.position`
// permet de conserver le sujet principal lors du recadrage.
function artImgStyle(card) {
  const art = card.art;
  if (!art?.position) return "";
  return ` style="object-position:${art.position}"`;
}

// Medaillon d'element : l'icone remplace le nom de couleur ecrit en toutes
// lettres, illisible sur telephone. Le libelle reste accessible aux
// lecteurs d'ecran, et une famille sans icone - Multicolore - garde son
// texte.
function elementRibbon(card) {
  const element = state.elements?.[card.family];
  if (!element?.icone) {
    return `<span class="family-ribbon">${escapeHtml(element?.nom || card.family)}</span>`;
  }
  return `<span class="family-ribbon family-ribbon--element" title="${escapeHtml(element.nom)}">` +
    `<img src="${encodeURI(element.icone)}" alt="${escapeHtml(element.nom)}" loading="lazy" decoding="async" />` +
    `</span>`;
}

// Resolution des illustrations depuis la racine du site : le generateur,
// lui, ecrit des chemins relatifs au dossier Images/Cartes.
const imageDepuisRacine = (chemin) => `./${encodeURI(chemin)}`;

// Le SVG d une carte n est reconstruit que si son apparence change. La
// cle porte l identite de l instance et tout ce que le gabarit dessine :
// deux exemplaires d une meme carte ne peuvent pas partager un SVG, leurs
// identifiants internes entreraient en collision.
const cacheCarteSvg = new Map();
// Un SVG de carte pese environ 21 Ko en memoire. La cle contient l uid ET
// les statistiques du moment : chaque blessure, chaque bonus et chaque
// nouvelle creature ajoutent une entree. Sans plafond le cache grossissait
// indefiniment pendant toute la session, jusqu a plusieurs dizaines de Mo
// sur telephone. On garde donc une fenetre glissante des dernieres cartes
// dessinees, largement suffisante pour un plateau complet.
const CACHE_CARTE_MAX = 240;

function memoriserCarteSvg(cle, svg) {
  cacheCarteSvg.set(cle, svg);
  while (cacheCarteSvg.size > CACHE_CARTE_MAX) {
    const plusAncienne = cacheCarteSvg.keys().next().value;
    cacheCarteSvg.delete(plusAncienne);
  }
  return svg;
}

// Compteurs de diagnostic, lisibles via SpellahoRendu.stats().
const statsRendu = { generes: 0, cacheTouche: 0, cacheManque: 0, dureeMs: 0 };

// Un identifiant de document valide, stable pour une meme carte.
function prefixeSvg(card) {
  const brut = String(card.uid || card.id || "carte");
  return "sp" + brut.replace(/[^a-zA-Z0-9]/g, "").slice(-16);
}

function carteSvgPourLeJeu(card) {
  const vie = card.currentLife === undefined ? card.life : card.currentLife;
  const cle = [
    card.uid || card.id,
    card.kind,
    card.cost,
    card.attack,
    vie,
    card.maxLife,
    // Le cout et la production dessines font partie de l apparence : deux
    // cartes de meme cout total mais de couleurs differentes ne partagent
    // pas le meme SVG.
    JSON.stringify(card.manaCost || null),
    JSON.stringify(card.manaProduction || null),
    (card.keywords || []).join(",")
  ].join("|");
  const enCache = cacheCarteSvg.get(cle);
  if (enCache) {
    statsRendu.cacheTouche += 1;
    // Reinsertion : la carte redevient la plus recente, donc la derniere
    // evincee. Sans cela le plafond jetterait les cartes encore en jeu.
    cacheCarteSvg.delete(cle);
    cacheCarteSvg.set(cle, enCache);
    return enCache;
  }
  statsRendu.cacheManque += 1;
  const depart = performance.now();
  const svg = cardSvg(
    { ...card, life: vie },
    { elements: state.elements, image: imageDepuisRacine, prefixe: prefixeSvg(card) }
  );
  statsRendu.dureeMs += performance.now() - depart;
  statsRendu.generes += 1;
  return memoriserCarteSvg(cle, svg);
}

function renderCard(card, options = {}) {
  const article = document.createElement("article");
  article.className = options.mode === "gallery" ? "gallery-card" : "game-card";
  if (card.name.length > 16) article.classList.add("long-card-title");
  if (card.name.length > 22) article.classList.add("very-long-card-title");
  article.dataset.cardId = card.id;
  // L'identifiant d'instance sert au refus visuel d'une carte de main :
  // sans lui, `rejectCardAction` ne retrouvait jamais la carte à secouer.
  if (card.uid) article.dataset.uid = card.uid;
  article.dataset.cardKind = card.kind;
  article.dataset.cardFamily = card.family;
  article.setAttribute("draggable", "false");
  // Le CSS s'en sert pour remplir le cadre par defaut, et ne contenir
  // l'illustration que sur les cartes qui le demandent.
  article.dataset.artFit = card.art?.fit || card.art?.svgFit || "cover";
  if (options.mode === "board") article.classList.add("compact");
  if (options.mode === "detail") article.classList.add("detail-card");
  if (isLand(card)) article.classList.add("land-card");
  if (isSpell(card)) article.classList.add("spell-card");
  article.style.setProperty("--tone", card.palette.primary);
  article.style.setProperty("--tone-2", card.palette.secondary);
  article.style.setProperty("--tone-deep", card.palette.deep);
  // Le clip CSS doit epouser le cadre dessine par le gabarit.
  article.style.setProperty("--rayon-carte", RAYON_CARTE.x + "% / " + RAYON_CARTE.y + "%");
  // Le conteneur adopte le format exact du gabarit : sinon le SVG se centre
  // dans une boite au mauvais ratio et laisse des bandes vides.
  article.style.setProperty("--ratio-carte", GRILLE_CARTE.W + " / " + GRILLE_CARTE.H);

  const interactive = options.mode !== "detail";
  const wrapper = document.createElement(interactive ? "button" : "div");
  if (wrapper.tagName === "BUTTON") {
    wrapper.type = "button";
    wrapper.setAttribute("aria-label", card.name);
  }
  if (options.mode === "gallery") {
    wrapper.setAttribute("aria-label", `Voir ${card.name}`);
  }
  wrapper.className = "card-content";
  wrapper.setAttribute("draggable", "false");

  const topBadge = isLand(card) ? "1" : card.cost;
  const lifeText = card.currentLife === undefined ? card.life : card.currentLife;
  const loading = options.mode === "hand" || options.mode === "detail" ? "eager" : "lazy";
  const statBlock = isLand(card)
    ? `<span class="stat-badge mana-stat">M</span>`
    : isSpell(card)
      ? `<span class="stat-badge spell-stat">S</span>`
      : `<span class="stat-badge attack-stat">${card.attack}</span><span class="stat-badge life-stat">${lifeText}</span>`;

  // Le corps de la carte est dessine par le gabarit partage avec la page
  // Collection : meme rendu des deux cotes. Les valeurs passees sont
  // celles du moment, pour qu une creature buffee ou blessee affiche ses
  // vraies statistiques la ou le fichier SVG fige celles de sa fiche.
  wrapper.innerHTML = carteSvgPourLeJeu(card);
  article.append(wrapper);
  if (interactive && options.mode !== "hand") bindCardPreview(article, card);
  return article;
}

function bindCardPreview(article, card) {
  if (!els.cardPreview || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const show = () => showCardPreview(card, article);
  article.addEventListener("mouseenter", show);
  article.addEventListener("mouseleave", hideCardPreview);
  article.addEventListener("focusin", show);
  article.addEventListener("focusout", hideCardPreview);
}

function showCardPreview(card, anchor) {
  if (!els.cardPreview || !anchor) return;
  els.cardPreview.replaceChildren(renderCard(card, { mode: "detail" }));
  els.cardPreview.hidden = false;
  els.cardPreview.setAttribute("aria-hidden", "false");

  const anchorRect = anchor.getBoundingClientRect();
  const previewRect = els.cardPreview.getBoundingClientRect();
  const gutter = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Horizontal : à droite de la carte si possible, sinon à gauche.
  let left = anchorRect.right + gutter;
  if (left + previewRect.width > vw - gutter) {
    left = anchorRect.left - previewRect.width - gutter;
  }
  // Si aucun des deux côtés ne tient (carte large / petit écran), on centre
  // horizontalement sur la carte.
  if (left < gutter) {
    left = anchorRect.left + anchorRect.width / 2 - previewRect.width / 2;
  }
  left = Math.max(gutter, Math.min(left, vw - previewRect.width - gutter));

  // Vertical : on aligne le centre de l'aperçu sur celui de la carte, borné à
  // l'écran. L'aperçu reste ainsi collé à la carte plutôt que de sauter au centre.
  let top = anchorRect.top + anchorRect.height / 2 - previewRect.height / 2;
  top = Math.max(gutter, Math.min(top, vh - previewRect.height - gutter));

  els.cardPreview.style.left = `${left}px`;
  els.cardPreview.style.top = `${top}px`;
}

function hideCardPreview() {
  if (!els.cardPreview) return;
  els.cardPreview.hidden = true;
  els.cardPreview.setAttribute("aria-hidden", "true");
  els.cardPreview.replaceChildren();
}

function renderLandPermanent(land) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = "land-permanent";
  node.dataset.uid = land.uid || land.id;
  node.setAttribute("aria-label", `Voir ${land.name}`);
  node.style.setProperty("--tone", land.palette.primary);
  node.style.setProperty("--tone-2", land.palette.secondary);
  node.style.setProperty("--tone-deep", land.palette.deep);
  node.style.setProperty("--land-art", cssUrl(land.image));
  node.innerHTML = `
    <span class="land-permanent-art" aria-hidden="true"></span>
    <span class="land-gem"></span>
    <span class="land-name">${escapeHtml(land.name)}</span>
  `;
  return node;
}

// Panneau « Invocation divine » dans la fiche : condition + progression.
function renderDivinePanel(card, context) {
  let panel = document.querySelector("#divine-panel");
  if (!card.divine) {
    if (panel) panel.hidden = true;
    return;
  }
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "divine-panel";
    panel.className = "divine-panel";
    els.cardModalFlavor.after(panel);
  }
  panel.hidden = false;

  const side = state.started ? getSide(context?.side || getVisibleHandSide().side) : null;
  const unlocked = side ? isDivineUnlocked(side, card) : false;
  const stars = "★".repeat(card.divine.difficulty || 1) + "☆".repeat(5 - (card.divine.difficulty || 1));

  const clauses = (card.divine.any || [])
    .map((clause, index) => {
      const parts = side ? describeDivineClause(side, clause) : [];
      const items = parts
        .map((part) => `<li class="${part.done ? "is-done" : "is-todo"}">${part.done ? "✔" : "✖"} ${escapeHtml(part.text)}</li>`)
        .join("");
      const label = (card.divine.any.length > 1 ? `Voie ${index + 1}` : "Condition");
      return `<div class="divine-clause"><strong>${label}</strong><ul>${items}</ul></div>`;
    })
    .join('<p class="divine-or">— ou —</p>');

  panel.innerHTML = `
    <p class="divine-head">
      <span class="divine-title">🔱 Invocation divine</span>
      <span class="divine-stars" title="Difficulté">${stars}</span>
      <span class="divine-state ${unlocked ? "is-unlocked" : "is-locked"}">${unlocked ? "Débloquée" : "Verrouillée"}</span>
    </p>
    <p class="divine-text">${escapeHtml(card.divine.text || "")}</p>
    ${side ? clauses : ""}
  `;
}

function openCardDetail(card, context) {
  if (!els.cardModal) return;
  // Une inspection annule uniquement le geste en cours (flèche/capture), pas
  // l'attaquant déjà sélectionné : fermer la fiche reprend donc le ciblage.
  clearAttackPreview();
  sound.play("ui.menuOpen");
  hideCardPreview();
  state.detailContext = { card, context };

  els.cardModalCard.innerHTML = "";
  const detailCard = renderCard(card, { mode: "detail" });
  els.cardModalCard.append(detailCard);
  playCardDetailVideo(card, detailCard);
  els.cardModalFamily.textContent = `${card.family} - ${isLand(card) ? "Terrain" : isSpell(card) ? "Sort" : "Créature"}`;
  els.cardModalTitle.textContent = card.name;
  els.cardModalType.textContent = card.type;
  // Depuis la main, la fiche annonce aussi quels terrains seront engagés :
  // c'est la réponse à « pourquoi cette carte est-elle jouable, et avec quoi ».
  const engagement = context?.zone === "hand" && !isLand(card)
    ? describePaymentPlan(getSide(context.side), card)
    : "";
  els.cardModalStats.textContent = `${describeCardStats(card)}${engagement ? ` ${engagement}` : ""}`;
  els.cardModalAbility.textContent = `${card.abilityName} - ${card.abilityText}`;
  els.cardModalFlavor.textContent = card.flavor || "";
  els.cardModalFlavor.hidden = !card.flavor;
  renderDivinePanel(card, context);

  const action = getDetailAction(card, context);
  els.cardModalAction.textContent = action.label;
  els.cardModalAction.disabled = !action.enabled;

  els.cardModal.hidden = false;
  els.cardModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  scheduleCardDetailFit();
  setTimeout(() => els.cardModalClose?.focus(), 0);
}

let cardDetailFitFrame = 0;

function scheduleCardDetailFit() {
  if (!els.cardModal || els.cardModal.hidden) return;
  cancelAnimationFrame(cardDetailFitFrame);
  cardDetailFitFrame = requestAnimationFrame(fitCardDetailText);
}

// La carte conserve son ratio et son cadre. Sur les écrans bas, seules les
// tailles typographiques internes sont ajustées, selon le débordement réel.
// Cela évite les corrections propres à chaque modèle de téléphone.
function fitCardDetailText() {
  cardDetailFitFrame = 0;
  if (!els.cardModal || els.cardModal.hidden) return;

  const content = els.cardModalCard?.querySelector(".card-content");
  const titleBox = content?.querySelector(".card-title-lockup");
  const title = content?.querySelector(".card-name");
  const textBox = content?.querySelector(".card-scroll");
  if (!content || !titleBox || !title || !textBox) return;

  content.style.removeProperty("--detail-title-font-size");
  content.style.removeProperty("--detail-ability-font-size");
  content.style.removeProperty("--detail-tag-font-size");

  const cardWidth = content.getBoundingClientRect().width;
  let titleSize = Math.min(16, Math.max(8, cardWidth * 0.062));
  let abilitySize = Math.min(12, Math.max(7, cardWidth * 0.041));
  let tagSize = Math.min(9, Math.max(6, cardWidth * 0.031));

  const applySizes = () => {
    content.style.setProperty("--detail-title-font-size", `${titleSize.toFixed(2)}px`);
    content.style.setProperty("--detail-ability-font-size", `${abilitySize.toFixed(2)}px`);
    content.style.setProperty("--detail-tag-font-size", `${tagSize.toFixed(2)}px`);
  };

  applySizes();
  while (title.scrollHeight > titleBox.clientHeight + 0.5 && titleSize > 7) {
    titleSize -= 0.4;
    applySizes();
  }

  let attempts = 0;
  while (textBox.scrollHeight > textBox.clientHeight + 0.5 && attempts < 18) {
    abilitySize = Math.max(5.8, abilitySize - 0.35);
    tagSize = Math.max(5.2, tagSize - 0.2);
    applySizes();
    attempts += 1;
  }

  content.dataset.textFits = String(
    title.scrollHeight <= titleBox.clientHeight + 0.5 &&
    textBox.scrollHeight <= textBox.clientHeight + 0.5
  );
}

function playCardDetailVideo(card, detailCard) {
  if (!card.video || !detailCard) return;
  // L illustration est desormais dessinee dans le SVG : la video se pose
  // par-dessus, a l emprise exacte que le gabarit lui reserve.
  const art = detailCard.querySelector(".card-content");
  if (!art) return;

  const video = document.createElement("video");
  video.className = "card-art-video";
  video.style.position = "absolute";
  video.style.left = ZONE_ART.gauche + "%";
  video.style.top = ZONE_ART.haut + "%";
  video.style.width = ZONE_ART.largeur + "%";
  video.style.height = ZONE_ART.hauteur + "%";
  video.style.right = "auto";
  video.style.bottom = "auto";
  video.style.objectFit = "cover";
  video.style.borderRadius = "1.5%";
  video.src = encodeURI(card.video);
  video.poster = encodeURI(card.image);
  video.preload = "metadata";
  video.playsInline = true;
  video.controls = false;
  video.muted = false;
  video.volume = 1;
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.draggable = false;
  video.tabIndex = -1;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.setAttribute("disablepictureinpicture", "");
  video.setAttribute("disableremoteplayback", "");
  video.setAttribute("aria-hidden", "true");
  video.addEventListener("ended", () => {
    video.classList.add("is-finished");
  }, { once: true });
  video.addEventListener("error", () => {
    detailCard.classList.remove("has-card-video");
    video.remove();
  }, { once: true });

  detailCard.classList.add("has-card-video");
  art.append(video);

  const playback = video.play();
  playback?.catch(() => {
    video.muted = true;
    video.play().catch(() => {});
  });
}

function closeCardDetail() {
  state.detailContext = null;
  if (!els.cardModal) return;
  cancelAnimationFrame(cardDetailFitFrame);
  cardDetailFitFrame = 0;
  if (!els.cardModal.hidden) sound.play("ui.menuClose");
  els.cardModal.hidden = true;
  els.cardModal.setAttribute("aria-hidden", "true");
  els.cardModalCard.innerHTML = "";
  if (!els.pileModal || els.pileModal.hidden) document.body.classList.remove("modal-open");
}

function openPileViewer(sideName, zone) {
  if (!els.pileModal || !state.started) return;
  const side = getSide(sideName);
  if (!side) return;
  const cards = zone === "exile" ? side.exile || [] : side.graveyard || [];
  els.pileModalTitle.textContent = `${zone === "exile" ? "Exil / Annexe" : "Cimetière"} — ${sideDisplayName(sideName)}`;
  els.pileModalGrid.innerHTML = "";
  els.pileModalEmpty.hidden = cards.length > 0;
  const fragment = document.createDocumentFragment();
  for (const card of cards) {
    const node = renderCard(card, { mode: "gallery" });
    if (card.returnInTurns !== null && card.returnInTurns !== undefined && Number.isFinite(Number(card.returnInTurns))) {
      const timer = document.createElement("span");
      timer.className = "delayed-return-timer";
      timer.textContent = Number(card.returnInTurns) > 0
        ? `Retour dans ${card.returnInTurns} tour${Number(card.returnInTurns) > 1 ? "s" : ""}`
        : "Retour prêt";
      node.append(timer);
    }
    const control = node.querySelector(".card-content");
    control.addEventListener("click", () => openCardDetail(card, { zone: "pile" }));
    fragment.append(node);
  }
  els.pileModalGrid.append(fragment);
  els.pileModal.hidden = false;
  document.body.classList.add("modal-open");
}

function closePileViewer() {
  if (!els.pileModal) return;
  els.pileModal.hidden = true;
  els.pileModalGrid.innerHTML = "";
  if (els.cardModal.hidden) document.body.classList.remove("modal-open");
}

function runDetailAction() {
  if (!state.detailContext) return;
  const { card, context } = state.detailContext;
  const action = getDetailAction(card, context);
  if (!action.enabled || !action.run) return;

  closeCardDetail();
  action.run();
}

function getDetailAction(card, context) {
  const idle = { label: "Lecture seulement", enabled: false, run: null };
  if (!context) return idle;

  if (context.zone === "hand") {
    const side = getSide(context.side);
    const handCard = side.hand.find((candidate) => candidate.uid === card.uid);
    if (!handCard) return { label: "Carte déjà jouée", enabled: false, run: null };
    return {
      label: isLand(handCard) ? "Poser ce terrain" : "Lancer cette carte",
      enabled: isPlayableFromHand(side, handCard),
      run: () => playCardFromHand(side, handCard.uid)
    };
  }

  if (context.zone === "board") {
    const side = getSide(context.side);
    const unit = side.board.find((candidate) => candidate.uid === card.uid);
    if (!unit) return { label: "Carte absente du plateau", enabled: false, run: null };

    // Ton côté : choisir la créature comme attaquante.
    if (state.currentTurn === side.side && isCurrentSideHuman() && state.phase !== PHASES.OVER) {
      const selected = state.selectedAttackerId === unit.uid;
      return {
        label: selected ? "Annuler l'attaque" : "Attaquer avec cette créature",
        enabled: selected || canAttack(unit),
        run: () => selectAttacker(unit.uid)
      };
    }

    // Côté adverse : cible d'un attaquant déjà sélectionné.
    if (state.selectedAttackerId && isCurrentSideHuman() && state.phase !== PHASES.OVER) {
      const attacker = getCurrentSide().board.find((candidate) => candidate.uid === state.selectedAttackerId);
      const reachable = Boolean(attacker && canTargetUnit(attacker, unit, getDefendingSide()));
      return {
        label: reachable ? "Frapper cette créature" : "Protégée par une Provocation",
        enabled: reachable,
        run: () => attackUnit(unit.uid)
      };
    }
  }

  return idle;
}

function describeCardStats(card) {
  // Terrains et cartes payantes décrivent le mana avec les mêmes phrases que
  // le moteur : `describeLandProduction` et `describeManaCost` sont les
  // seules à formuler la règle, ici comme dans le rendu des cartes.
  if (isLand(card)) {
    const arrivee = card.entersTapped ? " Arrive engagé : il ne produit qu'au tour suivant." : "";
    return `Terrain. ${describeLandProduction(card)}${arrivee}`;
  }

  if (isSpell(card)) {
    return `${describeManaCost(card)} ${card.type}.`;
  }

  const lifeText = card.currentLife === undefined ? card.life : `${card.currentLife}/${card.maxLife}`;
  return `${describeManaCost(card)} Force ${card.attack} - Vie ${lifeText}.`;
}

function availableMana(side) {
  return side.lands.filter((land) => !land.tapped).reduce((total, land) => total + landEnergy(land), 0);
}

// Mana disponible détaillé par couleur, ex. « 2V 1B » : indispensable depuis
// que chaque carte exige des terrains de sa propre couleur.
const MANA_INITIALS = { Blanc: "B", Bleu: "U", Noir: "N", Rouge: "R", Vert: "V" };

// Un terrain polyvalent est compté à part — « 1BU » — parce qu'il ne rend
// qu'un mana au choix : l'afficher dans les deux couleurs ferait croire à
// deux mana disponibles.
function manaLabel(land) {
  return landFamilies(land).map((family) => MANA_INITIALS[family] || family[0]).join("");
}

function describeManaPool(side) {
  const free = side.lands.filter((land) => !land.tapped);
  if (side.lands.length === 0) return "0";
  const counts = new Map();
  for (const land of free) {
    const key = manaLabel(land);
    counts.set(key, (counts.get(key) || 0) + landEnergy(land));
  }
  if (counts.size === 0) return `0/${side.lands.length}`;
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, n]) => `${n}${label}`)
    .join(" ");
}

function phaseLabel() {
  if (state.phase === PHASES.OVER) return "Partie terminée";
  if (state.currentTurn === "enemy" && state.mode === "pve") return `Tour ${state.turn} · Tour adverse`;
  return `Tour ${state.turn} · ${sideDisplayName(state.currentTurn)}`;
}

function getActionHint() {
  if (state.phase === PHASES.OVER) return "La partie est terminée. Lance une nouvelle partie.";
  if (state.handoffPending) return "La main reste masquée jusqu'au début du prochain tour.";
  if (state.mode === "online" && !isLocalOnlineController()) {
    return `${sideDisplayName(state.currentTurn)} joue sur son écran.`;
  }
  if (!isCurrentSideHuman()) return "L'adversaire joue son tour.";

  const me = getCurrentSide();
  const foe = getDefendingSide();
  const attacker = state.selectedAttackerId
    ? me.board.find((unit) => unit.uid === state.selectedAttackerId)
    : null;

  if (attacker) {
    const guards = tauntGuards(foe);
    if (guards.length > 0 && !hasKeyword(attacker, "Vol")) {
      return `${attacker.name} est prête : frappe une créature avec Défenseur 🛡 (elles protègent le commandant).`;
    }
    return `${attacker.name} est prête : clique une créature adverse ou le commandant pour frapper.`;
  }

  const ready = me.board.filter((unit) => canAttack(unit));
  const playable = me.hand.filter((card) => isPlayableFromHand(me, card)).length;
  if (ready.length > 0) {
    return `Clique une créature en surbrillance verte ⚔ (${ready.length} prête${ready.length > 1 ? "s" : ""}) pour attaquer, puis sa cible.`;
  }
  if (playable > 0) {
    return `${playable} carte(s) jouable(s) en surbrillance dans ta main. Pose un terrain, puis lance tes cartes.`;
  }
  return "Rien de jouable : clique « Fin du tour ».";
}

function renderLog() {
  // Le journal a ete retire du panneau lateral : sans garde, chaque rendu
  // leverait une erreur et interromprait la partie.
  if (!els.log) return;
  els.log.innerHTML = "";
  const entries = state.log.slice(-14).reverse();
  for (const entry of entries) {
    const li = document.createElement("li");
    li.textContent = entry;
    els.log.append(li);
  }
}

function emptySlot(text) {
  const div = document.createElement("div");
  div.className = "empty-slot";
  div.textContent = text;
  return div;
}

function logEvent(message) {
  state.log.push(message);
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

function pushVisualEffect(type, sideName, text) {
  const side = getSide(sideName);
  const target = type === "summon" || type === "buff"
    ? (sideName === "player" ? els.playerBoard : els.enemyBoard)
    : commanderNode(sideName) || document.querySelector(`.${sideName}-mat`);
  const mapped = type === "hit" ? "damage"
    : type === "freeze" ? "freeze"
      : type === "summon" ? "summon"
        : type === "buff" ? "buff"
          : type === "death" || type === "exile" ? "death"
            : "spell";
  effects.play(mapped, {
    target,
    source: commanderNode(sideName)?.querySelector(".energy-orb"),
    element: side?.deckSpec?.colors?.join("/") || "neutral",
    text,
    textKind: type === "hit" ? "damage" : type
  });
}

function prefersReducedEffects() {
  return effects.isReduced();
}

function ensureCinematicFxLayer() {
  let layer = document.querySelector("#cinematic-fx-layer");
  if (layer) return layer;
  layer = document.createElement("div");
  layer.id = "cinematic-fx-layer";
  layer.className = "cinematic-fx-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  return layer;
}

// La piece d'Impact stellaire. Elle tourne, puis s'arrete sur le resultat
// deja tire par le moteur : l'animation RACONTE le tirage, elle ne le
// decide pas - sinon l'image et les degats pourraient se contredire.
function animerPieceStellaire(faces, lancers) {
  if (!state.started || prefersReducedEffects()) return;

  const piece = document.createElement("div");
  piece.className = "piece-stellaire";
  // Un tour complet par lancer : la piece tourne le temps des quatre jets.
  piece.style.setProperty("--piece-tours", String(lancers));
  piece.style.setProperty("--piece-duree", `${900 + lancers * 120}ms`);

  const verdict = document.createElement("span");
  verdict.className = "piece-stellaire-verdict";
  verdict.textContent = `${faces}/${lancers}`;
  piece.append(verdict);

  const legende = document.createElement("small");
  legende.className = "piece-stellaire-legende";
  legende.textContent = faces === 0 ? "aucune face" : `face${faces > 1 ? "s" : ""}`;
  piece.append(legende);

  ensureCinematicFxLayer().append(piece);
  window.setTimeout(() => piece.remove(), 2000 + lancers * 120);
}

function clearCinematicEffects() {
  effects.clear();
  document.querySelector("#cinematic-fx-layer")?.replaceChildren();
  for (const zone of document.querySelectorAll(".is-drawing-card, .is-graveyard-active")) {
    zone.classList.remove("is-drawing-card", "is-graveyard-active");
  }
}

function matZone(sideName, zoneName) {
  return document.querySelector(`.${positionDe(sideName)}-mat .mat-zone--${zoneName}`);
}

function validEffectRect(node) {
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

function animateDrawCard(sideName, card, delay = 0) {
  // Le son de pioche reste joue meme si les effets visuels sont reduits.
  if (state.started) window.setTimeout(() => sound.play("card.draw"), delay);
  if (!state.started || prefersReducedEffects()) return;
  const library = matZone(sideName, "library");
  const source = validEffectRect(library);
  if (!source) return;

  const visibleHand = getVisibleHandSide()?.side === sideName;
  // La main adverse existe désormais à l'écran : la carte piochée la
  // rejoint réellement, au lieu de se perdre vers le portrait.
  const foeHand = sideName === "enemy" && els.enemyHand?.children.length ? els.enemyHand : null;
  const fallbackTarget = foeHand
    || matZone(sideName, "commander")
    || document.querySelector(`.${sideName}-mat`);
  const target = validEffectRect(visibleHand ? els.playerHand : fallbackTarget);
  if (!target) return;

  const width = Math.max(34, Math.min(68, source.width * 0.42));
  const height = width * 1.46;
  const fromX = source.left + source.width / 2 - width / 2;
  const fromY = source.top + source.height * 0.42 - height / 2;
  const toX = target.left + target.width / 2 - width / 2;
  const toY = visibleHand
    ? target.top + Math.min(28, target.height * 0.22)
    : foeHand
      ? target.top + target.height / 2 - height / 2
      : target.top + target.height * 0.3 - height / 2;

  const flight = document.createElement("div");
  flight.className = `draw-card-flight ${sideName}`;
  flight.title = card?.name || "Carte piochée";
  flight.style.width = `${width}px`;
  flight.style.height = `${height}px`;
  flight.style.setProperty("--draw-from-x", `${fromX}px`);
  flight.style.setProperty("--draw-from-y", `${fromY}px`);
  flight.style.setProperty("--draw-to-x", `${toX}px`);
  flight.style.setProperty("--draw-to-y", `${toY}px`);
  flight.style.setProperty("--draw-delay", `${delay}ms`);
  ensureCinematicFxLayer().append(flight);

  window.setTimeout(() => {
    library.classList.remove("is-drawing-card");
    void library.offsetWidth;
    library.classList.add("is-drawing-card");
  }, delay);
  window.setTimeout(() => library.classList.remove("is-drawing-card"), delay + 780);
  window.setTimeout(() => flight.remove(), delay + 1050);

  // Le compteur du deck réagit au moment où la carte le quitte réellement,
  // et non au prochain rendu : sans cela le chiffre baisse avant que la
  // carte n'ait bougé, ou longtemps après qu'elle soit arrivée.
  const compteur = library.querySelector(".mat-zone-count");
  if (compteur) {
    window.setTimeout(() => {
      compteur.classList.remove("is-counting");
      void compteur.offsetWidth;
      compteur.classList.add("is-counting");
    }, delay + 120);
    window.setTimeout(() => compteur.classList.remove("is-counting"), delay + 560);
  }
}

function animateCardDeparture(unit, sideName, mode) {
  if (prefersReducedEffects()) return;
  const sourceNode = boardCardNode(unit.uid, sideName);
  const source = validEffectRect(sourceNode);
  if (!source) return;

  const destinationName = mode === "exile" ? "exile" : "graveyard";
  const destination = validEffectRect(matZone(sideName, destinationName));
  const dx = destination ? destination.left + destination.width / 2 - (source.left + source.width / 2) : 0;
  const dy = destination ? destination.top + destination.height / 2 - (source.top + source.height / 2) : 0;
  const copy = sourceNode.cloneNode(true);
  copy.className = `cinematic-card-copy compact is-${mode}`;
  copy.removeAttribute("data-uid");
  copy.querySelector(".evolution-timer")?.remove();
  copy.style.left = `${source.left}px`;
  copy.style.top = `${source.top}px`;
  copy.style.width = `${source.width}px`;
  copy.style.height = `${source.height}px`;
  copy.style.setProperty("--departure-x", `${dx}px`);
  copy.style.setProperty("--departure-y", `${dy}px`);
  ensureCinematicFxLayer().append(copy);

  spawnCardParticles(source, mode, unit.palette?.secondary);
  window.setTimeout(() => copy.remove(), mode === "decompose" || mode === "daemon-death" ? 1150 : 1000);
}

function spawnCardParticles(rect, mode, color) {
  const layer = ensureCinematicFxLayer();
  const quality = document.body.dataset.effectQuality || "normal";
  const baseCount = quality === "low" ? 6 : quality === "high" ? 18 : 11;
  const count = mode === "decompose"
    ? Math.round(baseCount * 1.45)
    : mode === "daemon-death"
      ? Math.round(baseCount * 1.8)
      : baseCount;
  const tone = mode === "daemon-death" ? "#55d9ff" : color || (mode === "death" ? "#a697c4" : "#f2d17a");

  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.19;
    const distance = Math.max(rect.width, rect.height) * (0.28 + (i % 5) * 0.075);
    const particle = document.createElement("i");
    particle.className = `card-fx-particle is-${mode}`;
    particle.style.left = `${rect.left + rect.width * (0.25 + ((i * 37) % 50) / 100)}px`;
    particle.style.top = `${rect.top + rect.height * (0.2 + ((i * 23) % 60) / 100)}px`;
    particle.style.setProperty("--particle-x", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty(
      "--particle-y",
      `${Math.sin(angle) * distance - (mode === "decompose" ? 30 : mode === "daemon-death" ? 58 : 0)}px`
    );
    particle.style.setProperty("--particle-delay", `${(i % 6) * 28}ms`);
    particle.style.setProperty("--particle-tone", tone);
    layer.append(particle);
    window.setTimeout(() => particle.remove(), 1250);
  }
}

function animateGraveyardArrival(sideName, card, delay = 0) {
  if (prefersReducedEffects()) return;
  window.setTimeout(() => {
    const graveyard = matZone(sideName, "graveyard");
    const rect = validEffectRect(graveyard);
    if (!rect) return;

    graveyard.classList.remove("is-graveyard-active");
    void graveyard.offsetWidth;
    graveyard.classList.add("is-graveyard-active");

    const vortex = document.createElement("div");
    vortex.className = `graveyard-vortex ${sideName}`;
    vortex.title = `${card?.name || "Une carte"} rejoint le cimetière`;
    vortex.style.left = `${rect.left + rect.width / 2}px`;
    vortex.style.top = `${rect.top + rect.height / 2}px`;
    vortex.style.width = `${Math.max(54, rect.width * 0.78)}px`;
    vortex.style.height = `${Math.max(54, rect.height * 0.58)}px`;
    ensureCinematicFxLayer().append(vortex);

    window.setTimeout(() => graveyard.classList.remove("is-graveyard-active"), 900);
    window.setTimeout(() => vortex.remove(), 1050);
  }, delay);
}

function animateSummonArrival(unit, isInvocation) {
  if (prefersReducedEffects()) return;
  window.requestAnimationFrame(() => {
    const node = boardCardNode(unit.uid, unit.owner);
    if (!node) return;
    node.classList.add(isInvocation ? "is-divine-arrival" : "is-summon-arrival");
    effects.play("summon", {
      target: node,
      element: unit.family,
      important: isInvocation || finiteNumber(unit.cost) >= 7,
      text: isInvocation ? "INVOCATION DIVINE" : "Invocation"
    });
    window.setTimeout(
      () => node.classList.remove("is-divine-arrival", "is-summon-arrival"),
      isInvocation ? 1250 : 750
    );
  });
}

function preloadImages() {
  const urls = new Set([
    PLAYMATS.player,
    PLAYMATS.enemy,
    PLAYMATS.mobile,
    DEFAULT_PROFILES.player.avatar,
    DEFAULT_PROFILES.enemy.avatar,
    "Images/Tapis de Jeu/Carte Dos.png",
    "Images/Tapis de Jeu/Devant de carte.jpg",
    "Images/Logo Jeu/Spellaho.png"
  ]);
  for (const url of urls) {
    const img = new Image();
    img.src = encodeURI(url);
  }
}

function getVisibleHandSide() {
  if (state.mode === "online") return getSide(state.network.slot || "player");
  if (state.mode === "pvp") return getCurrentSide();
  return state.player;
}

function sideDisplayName(sideName) {
  const side = sideName === "player" ? state.player : state.enemy;
  if (side?.profile?.name) return side.profile.name;
  if (state.mode === "online") return sideName === "player" ? "Joueur 1" : "Joueur 2";
  if (state.mode === "pvp") return sideName === "player" ? "Joueur 1" : "Joueur 2";
  return sideName === "player" ? "Joueur" : "Adversaire";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function cssUrl(value) {
  return `url("${encodeURI(String(value || "").replaceAll('"', "").replaceAll("\\", "/"))}")`;
}
