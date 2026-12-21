import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { dispatchAction } from "../engine/match.mjs";
import { TACTICAL_PUZZLES, createDailyChallenge, createRaidMatch } from "../engine/puzzles.mjs";
import {
  addCardToExpeditionDeck,
  createExpeditionCombatMatch,
  createExpeditionRun,
  generateCardRewardChoices,
  grantRandomRelic
} from "../progression/expedition.mjs";
import {
  createDefaultProfile,
  exportProfileJson,
  getLevelFromXp,
  getRankFromMmr,
  importProfileJson,
  recordMatchOutcome
} from "../progression/profile.mjs";
import { getOfficialDeck } from "../engine/decks.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

test("Défi Quotidien déterministe pour une date donnée", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const d1 = createDailyChallenge(catalog, "2026-12-17");
  const d2 = createDailyChallenge(catalog, "2026-12-17");
  assert.equal(d1.seed, d2.seed);
  assert.deepEqual(
    d1.state.sides.player.hand.map((c) => c.id),
    d2.state.sides.player.hand.map((c) => c.id)
  );
});

test("Les 3 Puzzles Tactiques sont tous résolubles en 1 tour", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);

  // Puzzle 1 : Courroux d'Ulgod (3 dmg) + Dragon Rouge volant (4 dmg) = 7 dmg létal !
  let s1 = TACTICAL_PUZZLES[0].setup(catalog);
  const courroux = s1.sides.player.hand.find((c) => c.id === "courroux-ulgod");
  const dragon = s1.sides.player.board.find((u) => u.id === "dragon-rouge-ulgod");
  s1 = dispatchAction(s1, "player", { type: "PLAY_CARD", cardUid: courroux.uid }, catalog).state;
  s1 = dispatchAction(s1, "player", { type: "ATTACK", attackerUid: dragon.uid, targetUid: null }, catalog).state;
  assert.equal(s1.winner, "player");

  // Puzzle 2 : Fusion Noxis-Bhaal (rase les 2 Défenseurs + 5 dmg) + attaque 15/15 Célérité = 20 dmg létal !
  let s2 = TACTICAL_PUZZLES[1].setup(catalog);
  s2 = dispatchAction(s2, "player", { type: "FUSE_UNITS", recipeId: "fusion-noxis-bhaal" }, catalog).state;
  const fused = s2.sides.player.board.find((u) => u.id === "noxis-bhaal-fusion");
  s2 = dispatchAction(s2, "player", { type: "ATTACK", attackerUid: fused.uid, targetUid: null }, catalog).state;
  assert.equal(s2.winner, "player");

  // Puzzle 3 : Courroux (3) -> Ascension Ulgod (+5) -> Attaque Ulgod 9/8 Célérité (9) = 17 dmg (>16) !
  let s3 = TACTICAL_PUZZLES[2].setup(catalog);
  const c3 = s3.sides.player.hand.find((c) => c.id === "courroux-ulgod");
  s3 = dispatchAction(s3, "player", { type: "PLAY_CARD", cardUid: c3.uid }, catalog).state;
  const ulgod = s3.sides.player.board.find((u) => u.id === "ulgod");
  assert.ok(ulgod);
  s3 = dispatchAction(s3, "player", { type: "ATTACK", attackerUid: ulgod.uid, targetUid: null }, catalog).state;
  assert.equal(s3.winner, "player");
});

test("Expédition Roguelite, Raid Boss & Export/Import Profil", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const run = createExpeditionRun("hero-daemon", 4242);
  assert.equal(run.stages.length, 6);
  const choices = generateCardRewardChoices(run, catalog, 3);
  assert.equal(choices.length, 3);
  addCardToExpeditionDeck(run, choices[0].id);
  const relic = grantRandomRelic(run);
  assert.ok(relic);

  const combat = createExpeditionCombatMatch(run, run.stages[0].nodes[0], catalog);
  assert.equal(combat.mode, "expedition");

  const raid = createRaidMatch("raid-ulgod", getOfficialDeck("blanc-vert"), "aldia", catalog, 123);
  assert.equal(raid.sides.opponent.life, 36);
  assert.equal(raid.raidBoss.currentPhase, 1);

  const profile = createDefaultProfile("local", "Antoine");
  const s1 = TACTICAL_PUZZLES[1].setup(catalog);
  const s1f = dispatchAction(s1, "player", { type: "FUSE_UNITS", recipeId: "fusion-noxis-bhaal" }, catalog).state;
  const fused = s1f.sides.player.board.find((u) => u.id === "noxis-bhaal-fusion");
  const ended = dispatchAction(s1f, "player", { type: "ATTACK", attackerUid: fused.uid, targetUid: null }, catalog).state;

  const outcome = recordMatchOutcome(profile, ended, "player");
  assert.ok(outcome.xpGain > 0);
  assert.ok(profile.discoveredFusions.includes("fusion-noxis-bhaal"));
  assert.ok(getLevelFromXp(profile.xp).level >= 1);
  assert.ok(getRankFromMmr(profile.mmr).label.length > 0);

  const json = exportProfileJson(profile);
  const restored = importProfileJson(json);
  assert.equal(restored.name, "Antoine");
  assert.equal(restored.stats.wins, 1);
});
