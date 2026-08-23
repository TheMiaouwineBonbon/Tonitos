// =====================================================================
// Spellaho - Test de charge
// ---------------------------------------------------------------------
// `tools/game-tests.mjs` verifie des comportements precis sur une dizaine
// de parties ; il ne dit rien de ce qui n'arrive qu'une fois sur mille.
// Ce banc-ci joue le meme moteur, par les memes chemins d'interface, mais
// en volume et avec une horloge fortement compressee. Il cherche ce que
// les scenarios cibles ne peuvent pas trouver :
//   - une partie qui n'avance plus (boucle, blocage, IA muette) ;
//   - un etat que les regles rendent impossible ;
//   - une exception ou une erreur console ;
//   - une derive de memoire sur des centaines de parties enchainees.
//
//   node .\tools\stress-test.mjs             (200 parties)
//   node .\tools\stress-test.mjs 1000        (1000 parties)
//
// Les simulations ne remplacent pas le test visuel du vrai client : elles
// ne voient ni le rendu, ni le tactile, ni le reseau.
// =====================================================================
import { installerDom, attendre, horloge } from "./dom-stub.mjs";

// 0.004 = 250x plus rapide que le temps reel. En dessous, les minuteries
// du jeu et les attentes du banc se croisent et produisent de faux
// blocages : la valeur est un compromis mesure, pas un reglage arbitraire.
installerDom({ timeScale: 0.004, instantAnimation: true });

const PARTIES = Math.max(1, Number(process.argv[2]) || 200);
// Un tour de jeu consomme plusieurs passages de boucle ; 260 laisse la
// place a une partie qui va jusqu'a la mort par fatigue.
const TOURS_MAX = 260;

const erreursConsole = [];
const consoleErreurOrigine = console.error;
console.error = (...args) => {
  erreursConsole.push(args.map(String).join(" "));
  consoleErreurOrigine(...args);
};

process.on("unhandledRejection", (raison) => {
  erreursConsole.push(`Promesse rejetee: ${raison}`);
});

await import("../game.js");
await attendre(300);

const debug = globalThis.SpellahoDebug;
const jeu = () => debug.state;

const els = {
  startGame: document.querySelector("#start-game"),
  modeSelect: document.querySelector("#mode-select"),
  playerDeck: document.querySelector("#player-deck-select"),
  enemyDeck: document.querySelector("#enemy-deck-select"),
  endTurn: document.querySelector("#end-turn"),
  attackHero: document.querySelector("#attack-hero"),
  hand: document.querySelector("#player-hand"),
  playerBoard: document.querySelector("#player-board"),
  enemyBoard: document.querySelector("#enemy-board"),
  cardModalAction: document.querySelector("#card-modal-action"),
  turnHandoffConfirm: document.querySelector("#turn-handoff-confirm")
};

const clic = (noeud) => (noeud && !noeud.disabled ? noeud.dispatchEvent({ type: "click" }) : false);
const carteDeMain = (uid) => els.hand.querySelector(`.game-card[data-uid="${uid}"]`);

// Attente d'une condition plutôt que d'une durée : l'IA enchaîne ses coups
// par une suite de minuteries dont on ne connaît pas le nombre à l'avance.
// Renvoie `false` si la condition n'arrive jamais, ce qui vaut blocage.
async function attendreQue(predicat, limiteMs = 4000) {
  const debut = Date.now();
  while (!predicat()) {
    if (Date.now() - debut > limiteMs) return false;
    await attendre(4);
  }
  return true;
}

function jouerParFiche(uid) {
  const noeud = carteDeMain(uid);
  if (!noeud) return false;
  clic(noeud.querySelector(".card-content"));
  if (els.cardModalAction.disabled) return false;
  clic(els.cardModalAction);
  return true;
}

function jouerToutCeQuiEstPossible(limite = 12) {
  for (let passe = 0; passe < limite; passe += 1) {
    const jouable = [...jeu().player.hand]
      .find((carte) => carteDeMain(carte.uid)?.classList.contains("is-playable"));
    if (!jouable) return;
    const avant = jeu().player.hand.length;
    jouerParFiche(jouable.uid);
    // La main n'a pas bougé : la carte a été refusée, insister boucherait
    // la boucle sur la même carte jusqu'à la limite.
    if (jeu().player.hand.length === avant) return;
  }
}

function selectionnerAttaquant(uid) {
  const noeud = els.playerBoard.querySelector(`.game-card[data-uid="${uid}"]`);
  if (!noeud) return false;
  clic(noeud.querySelector(".card-content"));
  if (els.cardModalAction.disabled) return false;
  clic(els.cardModalAction);
  return true;
}

async function attaquerCreature(uid) {
  const noeud = els.enemyBoard.querySelector(`.game-card[data-uid="${uid}"]`);
  if (!noeud) return false;
  clic(noeud.querySelector(".card-content"));
  if (els.cardModalAction.disabled) return false;
  clic(els.cardModalAction);
  await attendre(4);
  return true;
}

// --- Deroulement ------------------------------------------------------

const DECKS = ["blanc-vert", "rouge-noir", "bleu-vert", "noir-blanc", "rouge-bleu", "blanc-bleu"];

const bilan = {
  terminees: 0,
  bloquees: 0,
  etatsInvalides: [],
  exceptions: [],
  tours: [],
  vainqueurs: { player: 0, enemy: 0, draw: 0 }
};

function controlerEtat(etiquette) {
  const erreurs = debug.validate();
  if (erreurs.length > 0 && bilan.etatsInvalides.length < 12) {
    bilan.etatsInvalides.push(`${etiquette} : ${erreurs.join(" / ")}`);
  }
}

async function jouerUnePartie(index) {
  els.modeSelect.value = "pve";
  els.playerDeck.value = DECKS[index % DECKS.length];
  els.enemyDeck.value = DECKS[(index + 3) % DECKS.length];
  clic(els.startGame);
  await attendreQue(() => jeu().started && jeu().phase !== "over", 2000);

  let garde = 0;
  while (jeu().phase !== "over" && garde < TOURS_MAX) {
    garde += 1;
    if (jeu().currentTurn === "player") {
      jouerToutCeQuiEstPossible();
      for (const unite of [...jeu().player.board]) {
        if (jeu().phase === "over") break;
        if (!selectionnerAttaquant(unite.uid)) continue;
        if (!els.attackHero.disabled) {
          clic(els.attackHero);
          await attendre(4);
          continue;
        }
        const cible = jeu().enemy.board.find((u) => u.currentLife > 0);
        if (cible) await attaquerCreature(cible.uid);
        else break;
      }
      controlerEtat(`partie ${index}, tour ${jeu().turn}`);
      clic(els.endTurn);
    }
    // `attendre()` compte en millisecondes réelles, alors que les minuteries
    // du moteur sont compressées 250 fois : une pause fixe de 400 ms coûtait
    // donc 400 ms de banc pour 1,6 ms de jeu. On attend l'événement lui-même,
    // par pas courts, et une partie passe de 4,5 s à quelques dizaines de ms.
    if (!(await attendreQue(() => jeu().currentTurn === "player" || jeu().phase === "over"))) {
      break;
    }
  }

  if (jeu().phase === "over") {
    bilan.terminees += 1;
    bilan.vainqueurs[jeu().winner] = (bilan.vainqueurs[jeu().winner] || 0) + 1;
  } else {
    bilan.bloquees += 1;
    if (bilan.exceptions.length < 6) {
      bilan.exceptions.push(
        `partie ${index} bloquee au tour ${jeu().turn} (${els.playerDeck.value} vs ${els.enemyDeck.value})`
      );
    }
  }
  bilan.tours.push(jeu().turn);
  controlerEtat(`partie ${index}, fin`);
}

// --- Execution --------------------------------------------------------

console.log(`Spellaho — test de charge : ${PARTIES} parties contre l'IA.\n`);
const depart = Date.now();
const memoireDepart = process.memoryUsage().heapUsed;
const jalons = Math.max(1, Math.floor(PARTIES / 10));

for (let index = 0; index < PARTIES; index += 1) {
  try {
    await jouerUnePartie(index);
  } catch (erreur) {
    bilan.exceptions.push(`partie ${index} : ${erreur?.message || erreur}`);
    if (bilan.exceptions.length > 20) break;
  }
  if ((index + 1) % jalons === 0) {
    const secondes = ((Date.now() - depart) / 1000).toFixed(0);
    console.log(`  ${index + 1}/${PARTIES} parties — ${secondes}s`);
  }
}

// Le ramasse-miettes n'est expose qu'avec --expose-gc ; sans lui la mesure
// reste indicative, on l'annonce comme telle.
if (typeof globalThis.gc === "function") globalThis.gc();
const memoireFin = process.memoryUsage().heapUsed;
const deriveMo = (memoireFin - memoireDepart) / 1024 / 1024;

const toursMoyens = bilan.tours.length
  ? (bilan.tours.reduce((total, t) => total + t, 0) / bilan.tours.length).toFixed(1)
  : 0;

console.log("\n=== Bilan ===");
console.log(`  Parties terminées      : ${bilan.terminees}/${PARTIES}`);
console.log(`  Parties bloquées       : ${bilan.bloquees}`);
console.log(`  Tours moyens           : ${toursMoyens}`);
console.log(`  Vainqueurs             : joueur ${bilan.vainqueurs.player || 0} · IA ${bilan.vainqueurs.enemy || 0} · nul ${bilan.vainqueurs.draw || 0}`);
console.log(`  États impossibles      : ${bilan.etatsInvalides.length}`);
console.log(`  Exceptions             : ${bilan.exceptions.length}`);
console.log(`  Erreurs console        : ${erreursConsole.length}`);
console.log(`  Dérive mémoire         : ${deriveMo.toFixed(1)} Mo${typeof globalThis.gc === "function" ? "" : " (indicatif, sans --expose-gc)"}`);
console.log(`  Durée                  : ${((Date.now() - depart) / 1000).toFixed(0)}s`);

for (const ligne of bilan.etatsInvalides.slice(0, 6)) console.log(`   ! ${ligne}`);
for (const ligne of bilan.exceptions.slice(0, 6)) console.log(`   ! ${ligne}`);
for (const ligne of erreursConsole.slice(0, 6)) console.log(`   ! console : ${ligne}`);

const echec =
  bilan.bloquees > 0 ||
  bilan.etatsInvalides.length > 0 ||
  bilan.exceptions.length > 0 ||
  erreursConsole.length > 0;

console.log(echec ? "\n=> TEST DE CHARGE EN ÉCHEC" : "\n=> TEST DE CHARGE RÉUSSI");
process.exit(echec ? 1 : 0);
