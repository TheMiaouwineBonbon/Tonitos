import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { auditCatalog, loadCatalogNode } from "../engine/catalog.mjs";
import { hasVerifiedEffect } from "../engine/effects.mjs";
import {
  DECK_SIZE,
  OFFICIAL_DECKS,
  analyzeDeck,
  buildSynergyDeckFromCenterpiece,
  decodeDeckCode,
  encodeDeckCode,
  expandDeckCards
} from "../engine/decks.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");

test("Audit exhaustif des 249 entrées du catalogue : 0 doublon, 100 % couverture moteur", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const report = auditCatalog(catalog, hasVerifiedEffect);

  assert.equal(report.counts.creatures, 112);
  assert.equal(report.counts.spells, 70);
  assert.equal(report.counts.lands, 60);
  assert.equal(report.counts.tokens, 7);
  assert.equal(report.total, 249);
  assert.equal(report.duplicateIds.length, 0, `Doublons détectés: ${report.duplicateIds.join(", ")}`);
  assert.equal(report.coveragePct, 100, `Cartes non couvertes: ${JSON.stringify(report.issues)}`);
  assert.equal(report.issues.length, 0, `Anomalies: ${JSON.stringify(report.issues)}`);
});

test("Les 20 decks officiels (10 paires bicolores + Cour d'Ulgod) sont complets et valides (60 cartes)", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  assert.equal(OFFICIAL_DECKS.length, 20);

  const colorPairs = new Set();
  for (const deck of OFFICIAL_DECKS) {
    const cards = expandDeckCards(deck, catalog);
    assert.equal(cards.length, DECK_SIZE, `Deck ${deck.id} a ${cards.length} cartes au lieu de ${DECK_SIZE}`);

    const entries = [
      ...deck.list.lands,
      ...deck.list.creatures,
      ...deck.list.spells
    ];
    const analysis = analyzeDeck(entries, catalog);
    assert.equal(analysis.valid, true, `Deck ${deck.id} invalide: ${analysis.errors.join("; ")}`);

    const pairKey = [...deck.colors].sort().join("+");
    if(deck.colors.length===2)colorPairs.add(pairKey);
  }
  assert.equal(colorPairs.size, 10, "Toutes les 10 associations bicolores doivent être présentes");
});

test("Assistant de Synergie & Import/Export code INF2", async () => {
  const catalog = await loadCatalogNode(DATA_DIR);
  const built = buildSynergyDeckFromCenterpiece("aventurier-mythique-daemon", catalog);
  assert.ok(built);
  const analysis = analyzeDeck(built.entries, catalog);
  assert.equal(analysis.valid, true, `Deck assistant invalide: ${analysis.errors.join("; ")}`);
  assert.equal(analysis.total, 60);
  assert.ok(built.explanations.length >= 2);

  const code = encodeDeckCode(built);
  assert.ok(code.startsWith("INF2-"));
  const decoded = decodeDeckCode(code);
  assert.equal(decoded.name, built.name);
  assert.equal(decoded.entries.length, built.entries.length);
});
