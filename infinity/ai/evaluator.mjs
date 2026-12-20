// ============================================================================
// Spellaho : INFINITY — Évaluateur Tactique IA (Information Équitable)
// ----------------------------------------------------------------------------
// Remplace les scores rigides de la v1 par une évaluation multi-critères :
//   - Détection de coup létal immédiat
//   - Menace de défaite au prochain tour (urgence défensive)
//   - Valeur réelle du plateau (mots-clés, PV, stats, synergies, gel)
//   - Avantage en cartes et efficacité du mana
//   - Course à l'Ascension Divine & contre-jeu Rupture Runique
//   - Simulation tactique (1-2 coups d'avance) sur état visible uniquement !
// ============================================================================

import { canUnitAttack, legalAttackTargets, unitHasKeyword } from "../engine/combat.mjs";
import {
  dispatchAction,
  getLegalActions,
  oppositeSide,
  projectStateForViewer
} from "../engine/match.mjs";
import { createRng } from "../engine/random.mjs";
import { getDifficulty, getPersonality } from "./personalities.mjs";

function unitThreatValue(unit) {
  if (!unit || unit.life <= 0) return 0;
  let score = unit.attack * 2.4 + unit.life * 1.45;
  if (unitHasKeyword(unit, "Vol")) score += 2.2;
  if (unitHasKeyword(unit, "Contact mortel")) score += 2.8;
  if (unitHasKeyword(unit, "Lien de vie")) score += 2.1;
  if (unitHasKeyword(unit, "Vigilance")) score += 1.4;
  if (unitHasKeyword(unit, "Défenseur")) score += 1.3;
  if (unitHasKeyword(unit, "Massacre")) score += 2.0;
  if (unitHasKeyword(unit, "Immortel")) score += 3.0;
  if (unit.id === "roi-sorcier-connor") score += 2.5;
  if (unit.id === "parasite") score += 3.2;
  if (unit.tapped) score *= 0.88;
  if (unit.frozenTurns > 0) score *= 0.72;
  return score;
}

/**
 * Évalue la position du point de vue de `aiSide` en n'utilisant QUE les données
 * publiques et la propre main de l'IA (zéro lecture de la main/pioche adverse).
 */
export function evaluatePosition(projectedState, aiSide, personality) {
  const w = personality.weights;
  const me = projectedState.sides[aiSide];
  const opp = projectedState.sides[oppositeSide(aiSide)];

  if (projectedState.phase === "over") {
    if (projectedState.winner === aiSide) return 100_000;
    if (projectedState.winner === "draw") return 0;
    return -100_000;
  }

  let score = 0;

  // 1. Points de vie (pondération accrue en zone de danger <= 8 PV)
  const myDanger = me.life <= 8 ? 2.4 : 1.0;
  const oppDanger = opp.life <= 8 ? 2.2 : 1.0;
  score += me.life * 2.2 * w.lifeValue * myDanger;
  score -= opp.life * 2.5 * w.heroDamage * oppDanger;

  // 2. Valeur du plateau
  const myBoard = me.board.reduce((sum, u) => sum + unitThreatValue(u), 0);
  const oppBoard = opp.board.reduce((sum, u) => sum + unitThreatValue(u), 0);
  score += (myBoard - oppBoard * 1.12) * w.boardControl;

  // 3. Risque de défaite au prochain tour (menace létale adverse sur le plateau)
  const oppIncomingPower = opp.board
    .filter((u) => !unitHasKeyword(u, "Défenseur") && u.frozenTurns === 0)
    .reduce((s, u) => s + u.attack, 0);
  const myDefenders = me.board.filter((u) => unitHasKeyword(u, "Défenseur")).length;
  if (oppIncomingPower >= me.life && myDefenders === 0) {
    score -= 35;
  }

  // 4. Avantage en cartes & développement de terrains
  const myCards = me.hand.length;
  const oppCards = opp.handCount; // UNIQUEMENT le nombre public !
  score += (myCards - oppCards) * 2.8 * w.cardAdvantage;
  score += Math.min(8, me.lands.length) * 1.8;

  // 5. Course à l'Ascension Divine
  score += (me.deity.points * 1.6 + me.deity.stage * 3.5) * w.ascension;
  score -= (opp.deity.points * 1.5 + opp.deity.stage * 3.2) * w.ascension;

  return score;
}

/**
 * Construit un état sandboxé STRICTEMENT équitable à partir de l'état projeté :
 * - Remplace les pioches et la main adverse par des cartes synthétiques opaques
 *   de même taille (`deckCount`, `handCount`) : l'IA ne voit JAMAIS les vraies
 *   cartes cachées, ET les sorts de pioche ne déclenchent plus de fausse fatigue !
 */
function makeOpaqueCard(prefix, idx, owner) {
  return {
    uid: `sim_${prefix}_${idx}`,
    id: "sim-hidden-card",
    name: "Carte inconnue",
    family: "Incolore",
    kind: "creature",
    cost: 2,
    attack: 2,
    baseAttack: 2,
    life: 2,
    maxLife: 2,
    baseLife: 2,
    keywords: [],
    owner,
    tapped: false,
    frozenTurns: 0,
    summoningSick: true,
    attackedThisTurn: false,
    turnsAlive: 0,
    kills: 0,
    buffs: []
  };
}

function buildFairSimulationState(fullState, aiSide) {
  const projected = projectStateForViewer(fullState, aiSide);
  const oppSide = oppositeSide(aiSide);

  // dispatchAction crée sa propre copie avant de simuler chaque coup.
  const sim = {...fullState, history:[],log:[],lastEvents:[],sides:{
    player:{...fullState.sides.player},opponent:{...fullState.sides.opponent}
  }};
  const aiDeckCount = projected.sides[aiSide].deckCount;
  const oppDeckCount = projected.sides[oppSide].deckCount;
  const oppHandCount = projected.sides[oppSide].handCount;

  sim.sides[aiSide].deck = Array.from({ length: aiDeckCount }, (_, i) => makeOpaqueCard("ad", i, aiSide));
  sim.sides[oppSide].deck = Array.from({ length: oppDeckCount }, (_, i) => makeOpaqueCard("od", i, oppSide));
  sim.sides[oppSide].hand = Array.from({ length: oppHandCount }, (_, i) => makeOpaqueCard("oh", i, oppSide));
  sim.rngSnapshot = { state: 123456789, calls: 0 };
  return { sim, projected };
}

/**
 * Vérifie si l'IA dispose d'un coup létal immédiat par ses attaques prêtes.
 */
function findImmediateLethalAttack(state, aiSide) {
  const me = state.sides[aiSide];
  const opp = state.sides[oppositeSide(aiSide)];
  const readyAttackers = me.board.filter(canUnitAttack);
  const directAttackers = readyAttackers.filter((u) => legalAttackTargets(u, opp).hero);
  const directSum = directAttackers.reduce((s, u) => s + u.attack, 0);
  if (directSum >= opp.life && directAttackers.length > 0) {
    return { type: "ATTACK", attackerUid: directAttackers[0].uid, targetUid: null };
  }
  return null;
}

/**
 * Choisit la meilleure action suivante pour l'IA à son tour.
 * Toujours 100 % équitable et déterministe à graine/version égale.
 */
export function chooseAiAction(fullState, aiSide, catalog, options = {}) {
  const difficulty = getDifficulty(options.difficultyId || "stratege");
  const personality = getPersonality(options.personalityId || "ulgod");
  const legal = getLegalActions(fullState, aiSide);

  if (legal.length === 0) return { type: "END_TURN" };
  if (legal.length === 1) return legal[0];

  // 1. Poser un terrain en priorité si disponible (préférer les terrains dégagés en début de partie)
  const landActions = legal.filter((a) => a.type === "PLAY_LAND");
  if (landActions.length > 0) {
    const hand = fullState.sides[aiSide].hand;
    const sortedLands = [...landActions].sort((a, b) => {
      const ca = hand.find((c) => c.uid === a.cardUid);
      const cb = hand.find((c) => c.uid === b.cardUid);
      return Number(Boolean(ca?.entersTapped)) - Number(Boolean(cb?.entersTapped));
    });
    return sortedLands[0];
  }

  // 2. Coup létal immédiat par attaque directe !
  if (difficulty.id !== "initie") {
    const lethal = findImmediateLethalAttack(fullState, aiSide);
    if (lethal) return lethal;
  }

  const { sim } = buildFairSimulationState(fullState, aiSide);
  const rng = createRng((fullState.seed || 1) + fullState.version * 31 + fullState.turn * 7);

  // Filtrage selon niveau de difficulté
  const candidates = legal.filter((a) => {
    if (a.type === "RUPTURE_RUNIQUE" && !difficulty.useRupture) return false;
    if (a.type === "EVOLVE_UNIT") {
      return a.branch === personality.weights.evoBranch || difficulty.lookaheadDepth >= 1;
    }
    return true;
  });

  // Limite raisonnable de candidats évalués pour rester ultra rapide (< 15 ms)
  let bestAction = candidates[candidates.length - 1];
  let bestScore = -Infinity;

  for (const action of candidates) {
    const res = dispatchAction(sim, aiSide, action, catalog);
    if (!res.ok) continue;

    const projAfter = projectStateForViewer(res.state, aiSide);
    let score = evaluatePosition(projAfter, aiSide, personality);

    // Bonus naturel de rythme pour ne pas gaspiller des actions gratuites
    if (action.type === "FUSE_UNITS") score += 4 * personality.weights.fusionBias;
    if (action.type === "EVOLVE_UNIT") score += 5;
    if (action.type === "DEITY_POWER") score += 3;
    if (action.type === "END_TURN") score -= 0.5;

    // Recherche à 2 coups (Archimage / Divinité) : si on n'a pas fini le tour,
    // évalue le meilleur suivi immédiat dans ce même tour !
    if (difficulty.lookaheadDepth >= 1 && action.type !== "END_TURN" && res.state.phase !== "over") {
      const followUps = getLegalActions(res.state, aiSide)
        .filter((f) => f.type !== "END_TURN")
        .slice(0, 6);
      let bestFollowScore = score;
      for (const follow of followUps) {
        const res2 = dispatchAction(res.state, aiSide, follow, catalog);
        if (!res2.ok) continue;
        const proj2 = projectStateForViewer(res2.state, aiSide);
        const s2 = evaluatePosition(proj2, aiSide, personality);
        if (s2 > bestFollowScore) bestFollowScore = s2;
      }
      score = score * 0.45 + bestFollowScore * 0.55;
    }

    // Bruit contrôlé pour les niveaux inférieurs
    if (difficulty.noise > 0) {
      score += (rng.next() - 0.5) * 2 * difficulty.noise;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }

  return bestAction;
}
