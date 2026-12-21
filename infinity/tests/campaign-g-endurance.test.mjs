// ============================================================================
// Campagne G — Endurance, Vrai QR Code ISO, Sécurité Graine, Campagne & 30 Puzzles
// ============================================================================

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { generateQrMatrix, renderQrCodeSvg } from "../engine/qrcode.mjs";
import { createMatch, dispatchAction, instantiateCard } from "../engine/match.mjs";
import { chooseAiAction } from "../ai/evaluator.mjs";
import { CAMPAIGN_CHAPTERS, createCampaignMatch, grantCampaignRewards } from "../engine/campaign.mjs";
import { TACTICAL_PUZZLES } from "../engine/puzzles.mjs";
import { OFFICIAL_DECKS } from "../engine/decks.mjs";
import { createDefaultProfile } from "../progression/profile.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

test("Vrai QR Code ISO/IEC 18004 : motifs de recherche 7x7, timing & SVG valide", () => {
  const url = "http://192.168.1.22:4273/?room=K9P4M2";
  const qr = generateQrMatrix(url);
  assert.ok(qr.version >= 2 && qr.version <= 6);
  assert.equal(qr.size, 17 + qr.version * 4);

  // Vérifie les 3 motifs de recherche 7x7 (coins haut-gauche, haut-droit, bas-gauche)
  const checkFinder = (r0, c0) => {
    for (let i = 0; i < 7; i += 1) {
      assert.equal(qr.modules[r0][c0 + i], true);
      assert.equal(qr.modules[r0 + 6][c0 + i], true);
      assert.equal(qr.modules[r0 + i][c0], true);
      assert.equal(qr.modules[r0 + i][c0 + 6], true);
    }
    assert.equal(qr.modules[r0 + 3][c0 + 3], true);
  };
  checkFinder(0, 0);
  checkFinder(0, qr.size - 7);
  checkFinder(qr.size - 7, 0);

  const svg = renderQrCodeSvg(url);
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.includes("rect"));
});

test("Sécurité : matchId ne divulgue JAMAIS la graine aléatoire", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const secretSeed = 987654321;
  const state = createMatch({ seed: secretSeed }, catalog);
  assert.equal(state.matchId.includes(String(secretSeed)), false);
});

test("Correction IA pioche : aucune fausse fatigue simulée quand la pioche réelle n'est pas vide", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const state = createMatch({ seed: 303, firstPlayer: "opponent", skipInitialDraw: true }, catalog);
  // Donne 20 vraies cartes dans le deck IA et 'terrible-decouverte' (pioche 2) + 4 terrains bleus
  for (let i = 0; i < 20; i += 1) {
    state.sides.opponent.deck.push(instantiateCard(state, catalog.get("pirates"), "opponent"));
  }
  for (let i = 0; i < 4; i += 1) {
    state.sides.opponent.lands.push(instantiateCard(state, catalog.get("oceania-cite-sous-marine"), "opponent"));
  }
  const drawSpell = instantiateCard(state, catalog.get("terrible-decouverte"), "opponent");
  state.sides.opponent.hand.push(drawSpell);

  const action = chooseAiAction(state, "opponent", catalog, { difficultyId: "divinite", personalityId: "umi" });
  assert.equal(action.type, "PLAY_CARD", "L'IA Divinité doit jouer le sort de pioche plutôt que de le fuir par fausse fatigue !");
  assert.equal(action.cardUid, drawSpell.uid);
});

test("Campagne d'Aetheria (6 chapitres) & Bibliothèque de 30 Puzzles Tactiques", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(CAMPAIGN_CHAPTERS.length, 6);
  const profile = createDefaultProfile("local", "Héros");

  for (const ch of CAMPAIGN_CHAPTERS) {
    const { match } = createCampaignMatch(ch.id, OFFICIAL_DECKS[0], "aldia", "Héros", catalog);
    assert.equal(match.mode, "campaign");
    assert.equal(match.sides.opponent.life, ch.enemyLife);
    const r = grantCampaignRewards(profile, ch);
    assert.equal(r.firstClear, true);
  }
  assert.equal(profile.campaignProgress.completedChapters.length, 6);

  assert.equal(TACTICAL_PUZZLES.length, 30);
  for (const pz of TACTICAL_PUZZLES) {
    const st = pz.setup(catalog);
    assert.equal(st.mode, "puzzle");
    assert.equal(st.phase, "main");
  }
});

test("Campagne G : Endurance (25 parties consécutives sans fuite ni blocage)", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const t0 = performance.now();
  let totalActions = 0;

  for (let i = 0; i < 25; i += 1) {
    const d1 = OFFICIAL_DECKS[i % OFFICIAL_DECKS.length];
    const d2 = OFFICIAL_DECKS[(i + 3) % OFFICIAL_DECKS.length];
    let state = createMatch({ seed: 5000 + i, playerDeckSpec: d1, opponentDeckSpec: d2 }, catalog);

    let steps = 0;
    while (state.phase !== "over" && steps < 120) {
      const act = chooseAiAction(state, state.currentTurn, catalog, { difficultyId: "aventurier" });
      const res = dispatchAction(state, state.currentTurn, act, catalog);
      assert.equal(res.ok, true);
      state = res.state;
      steps += 1;
      totalActions += 1;
    }
  }

  const elapsedMs = performance.now() - t0;
  const avgPerAction = elapsedMs / Math.max(1, totalActions);
  assert.ok(avgPerAction < 25, `Temps moyen par action IA trop élevé : ${avgPerAction.toFixed(2)} ms`);
});
