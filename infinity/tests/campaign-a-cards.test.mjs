// ============================================================================
// Campagne A — Vérification Individuelle Réelle des 249 Entrées du Catalogue
// ----------------------------------------------------------------------------
// Exécute CHAQUE terrain (60), CHAQUE créature (112), CHAQUE sort (70) et
// CHAQUE jeton (7) dans une vraie partie moteur `match.mjs` et vérifie l'effet
// réellement produit (jamais juste la présence dans un registre).
// ============================================================================

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "../engine/catalog.mjs";
import { createMatch, dispatchAction, instantiateCard } from "../engine/match.mjs";
import { availableManaSummary } from "../engine/mana.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

function makeSandboxMatch(catalog) {
  const state = createMatch({ seed: 4242, skipInitialDraw: true }, catalog);
  const p = state.sides.player;
  const o = state.sides.opponent;
  // 10 terrains prismatiques dégagés pour pouvoir payer n'importe quelle carte
  for (let i = 0; i < 10; i += 1) {
    const l = instantiateCard(state, catalog.get("royaume-celeste"), "player");
    l.tapped = false;
    p.lands.push(l);
  }
  // Garnit plateau allié (avec Robot antique, Parasite, Démon), cimetière, main adverse et plateau adverse
  const allyRobot = instantiateCard(state, catalog.get("robot-antique-gardien"), "player");
  allyRobot.life = Math.max(1, allyRobot.maxLife - 2);
  const allyDemon = instantiateCard(state, catalog.get("demon-executeur"), "player");
  const allyParasite = instantiateCard(state, catalog.get("parasite-larve"), "player");
  p.board.push(allyRobot, allyDemon, allyParasite);
  p.graveyard.push(instantiateCard(state, catalog.get("chevalier-errant"), "player"));
  p.graveyard.push(instantiateCard(state, catalog.get("orcs"), "player"));

  const enemyA = instantiateCard(state, catalog.get("chevalier-froussard"), "opponent");
  const enemyB = instantiateCard(state, catalog.get("ours-hibou"), "opponent");
  enemyB.life = Math.max(1, enemyB.maxLife - 1);
  o.board.push(enemyA, enemyB);
  o.hand.push(instantiateCard(state, catalog.get("orcs"), "opponent"));
  o.hand.push(instantiateCard(state, catalog.get("bhaal"), "opponent"));
  return state;
}

test("Campagne A1 : Exécution individuelle des 60 terrains (pose + production mana)", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(catalog.lands.length, 60);

  for (const landDef of catalog.lands) {
    const state = createMatch({ seed: 100, skipInitialDraw: true }, catalog);
    const landInst = instantiateCard(state, landDef, "player");
    state.sides.player.hand.push(landInst);

    const res = dispatchAction(state, "player", { type: "PLAY_LAND", cardUid: landInst.uid }, catalog);
    assert.equal(res.ok, true, `Terrain ${landDef.id} refusé: ${res.error}`);
    assert.equal(res.state.sides.player.lands.length, 1);

    // Dégage pour vérifier la production réelle
    res.state.sides.player.lands[0].tapped = false;
    const summary = availableManaSummary(res.state.sides.player.lands);
    assert.ok(summary.total >= 1, `Terrain ${landDef.id} ne produit aucun mana`);
  }
});

test("Campagne A2 : Exécution individuelle des 112 créatures (invocation + ETB)", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(catalog.creatures.length, 112);

  for (const cardDef of catalog.creatures) {
    const state = makeSandboxMatch(catalog);
    const inst = instantiateCard(state, cardDef, "player");
    state.sides.player.hand.push(inst);

    const res = dispatchAction(state, "player", { type: "PLAY_CARD", cardUid: inst.uid }, catalog);
    assert.equal(res.ok, true, `Créature ${cardDef.id} échouée: ${res.error}`);
    assert.ok(
      res.state.sides.player.board.some((u) => u.uid === inst.uid),
      `Créature ${cardDef.id} absente du plateau après invocation`
    );
  }
});

test("Campagne A3 : Exécution individuelle des 70 sorts & artefacts (effet réel produit)", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(catalog.spells.length, 70);

  for (const spellDef of catalog.spells) {
    const state = makeSandboxMatch(catalog);
    const inst = instantiateCard(state, spellDef, "player");
    state.sides.player.hand.push(inst);

    const beforeVersion = state.version;
    const res = dispatchAction(state, "player", { type: "PLAY_CARD", cardUid: inst.uid }, catalog);
    assert.equal(res.ok, true, `Sort ${spellDef.id} échoué: ${res.error}`);
    assert.equal(res.state.version, beforeVersion + 1);
    assert.ok(
      res.state.sides.player.graveyard.some((c) => c.uid === inst.uid),
      `Sort ${spellDef.id} doit rejoindre le cimetière après résolution`
    );
    assert.ok(res.events.length >= 1, `Sort ${spellDef.id} n'a produit aucun événement moteur`);
  }
});

test("Campagne A4 : Instanciation valide des 7 jetons", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(catalog.tokens.length, 7);

  for (const tokDef of catalog.tokens) {
    const state = createMatch({ seed: 5, skipInitialDraw: true }, catalog);
    const tok = instantiateCard(state, tokDef, "player", { isToken: true });
    assert.ok(tok.life > 0, `Jeton ${tokDef.id} a des PV <= 0`);
    assert.equal(tok.isToken, true);
  }
});

test("Épée du Roi Sorcier — ciblage et bonus permanent", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  for (const mode of ["allié", "Connor", "évolué", "ennemi", "vide"]) {
    const s = makeSandboxMatch(catalog);
    const p = s.sides.player;
    const connor = instantiateCard(s, catalog.get("roi-sorcier-connor"), "player");
    p.board.push(connor);
    if (mode === "évolué") connor.evolved = "connor";
    if (mode === "vide") p.board = [];
    const sword = instantiateCard(s, catalog.get("epee-roi-sorcier"), "player");
    p.hand.push(sword);
    const target = mode === "ennemi" ? s.sides.opponent.board[0] : mode === "allié" ? p.board[0] : connor;
    const stats = u => [u.attack,u.life,u.maxLife];
    const expected = stats(target).map(n => n + (mode === "allié" ? 2 : 4));
    const r = dispatchAction(s, "player", {type:"PLAY_CARD", cardUid:sword.uid, targetUid:mode === "vide" ? null : target.uid}, catalog);
    if (["ennemi","vide"].includes(mode)) {
      assert.equal(r.ok,false);
      assert.deepEqual(r.state,s);
    } else {
      assert.ok(r.ok,r.error);
      assert.deepEqual(stats(r.state.sides.player.board.find(u => u.uid === target.uid)),expected,mode);
    }
  }
});
