import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { createMatch, dispatchAction, instantiateCard } from "../engine/match.mjs";
import { chooseAiAction } from "../ai/evaluator.mjs";
import { AI_DIFFICULTIES, AI_PERSONALITIES } from "../ai/personalities.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

test("L'IA détecte un coup létal immédiat en priorité", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const state = createMatch({
    seed: 55,
    skipInitialDraw: true,
    firstPlayer: "opponent",
    playerLife: 4,
    opponentLife: 20
  }, catalog);

  const dragon = instantiateCard(state, catalog.get("dragon-rouge-ulgod"), "opponent");
  dragon.summoningSick = false;
  state.sides.opponent.board.push(dragon); // 4/3 Vol -> létal exact !

  const action = chooseAiAction(state, "opponent", catalog, { difficultyId: "stratege", personalityId: "ulgod" });
  assert.equal(action.type, "ATTACK");
  assert.equal(action.attackerUid, dragon.uid);
  assert.equal(action.targetUid, null);
});

test("Garantie d'information équitable : l'IA Divinité ignore totalement la main cachée du joueur", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const stateA = createMatch({ seed: 900, firstPlayer: "opponent", playerDeckId: "blanc-vert", opponentDeckId: "rouge-noir" }, catalog);
  const stateB = JSON.parse(JSON.stringify(stateA));
  // Modifie complètement la main et la pioche secrètes du joueur adverse dans stateB
  stateB.sides.player.hand = [instantiateCard(stateB, catalog.get("bhaal"), "player")];
  stateB.sides.player.deck = [];

  const actA = chooseAiAction(stateA, "opponent", catalog, { difficultyId: "divinite", personalityId: "noxis" });
  const actB = chooseAiAction(stateB, "opponent", catalog, { difficultyId: "divinite", personalityId: "noxis" });
  assert.deepEqual(actA, actB);
});

test("Simulation complète IA vs IA sur plusieurs paires de decks sans boucle infinie", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const matchups = [
    ["blanc-vert", "rouge-noir", "aldia", "bhaal"],
    ["noir-blanc", "rouge-bleu", "noxis", "umi"],
    ["blanc-rouge", "bleu-noir", "ulgod", "daemon"],
    ["noir-vert", "rouge-vert", "bhaal", "ulgod"]
  ];

  assert.equal(Object.keys(AI_DIFFICULTIES).length, 5);
  assert.equal(Object.keys(AI_PERSONALITIES).length, 6);

  for (let i = 0; i < matchups.length; i += 1) {
    const [d1, d2, p1, p2] = matchups[i];
    let state = createMatch({
      seed: 2000 + i,
      playerDeckId: d1,
      opponentDeckId: d2,
      enableEvents: i % 2 === 0
    }, catalog);

    let steps = 0;
    while (state.phase !== "over" && steps < 220) {
      const side = state.currentTurn;
      const action = chooseAiAction(state, side, catalog, {
        difficultyId: "stratege",
        personalityId: side === "player" ? p1 : p2
      });
      const res = dispatchAction(state, side, action, catalog);
      assert.equal(res.ok, true, `Action IA rejetée: ${res.error}`);
      state = res.state;
      steps += 1;
    }
    assert.ok(state.turn >= 3, `La partie ${d1} vs ${d2} doit progresser normalement`);
  }
});
