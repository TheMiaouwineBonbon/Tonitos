import test from "node:test";
import assert from "node:assert/strict";
import { EFFECT_QUALITY, createEffectDirector, effectProfileForCard, normalizeElementFamily } from "../effects.mjs";

test("chaque famille reçoit une identité élémentaire déterministe", () => {
  assert.equal(normalizeElementFamily("Rouge"), "fire");
  assert.equal(normalizeElementFamily("Bleu"), "water");
  assert.equal(normalizeElementFamily("Vert"), "earth");
  assert.equal(normalizeElementFamily("Blanc"), "light");
  assert.equal(normalizeElementFamily("Noir"), "dark");
  assert.equal(normalizeElementFamily("Blanc/Rouge"), "multi");
  assert.equal(normalizeElementFamily("fire"), "fire");
  assert.equal(normalizeElementFamily(normalizeElementFamily("Bleu")), "water");
  assert.equal(normalizeElementFamily("Incolore"), "neutral");
});

test("les sorts choisissent un profil visuel cohérent depuis leurs données", () => {
  assert.deepEqual(effectProfileForCard({ family: "Blanc", effect: "gainLife4" }), {
    kind: "heal", element: "light", target: "ally"
  });
  assert.deepEqual(effectProfileForCard({ family: "Bleu", effect: "freezeAll" }), {
    kind: "freeze", element: "water", target: "enemy"
  });
  assert.deepEqual(effectProfileForCard({ family: "Noir", effect: "destroyStrongest" }), {
    kind: "projectile", element: "dark", target: "enemy"
  });
});

test("la qualité borne strictement la densité et le coût du canvas", () => {
  assert.ok(EFFECT_QUALITY.low.maxParticles < EFFECT_QUALITY.normal.maxParticles);
  assert.ok(EFFECT_QUALITY.normal.maxParticles < EFFECT_QUALITY.high.maxParticles);
  assert.ok(EFFECT_QUALITY.low.dpr <= EFFECT_QUALITY.normal.dpr);
  assert.ok(EFFECT_QUALITY.normal.dpr <= EFFECT_QUALITY.high.dpr);
});

test("la régie expose une réaction réutilisable après un nouveau rendu DOM", () => {
  const director = createEffectDirector({ quality: "low" });
  assert.equal(typeof director.pulse, "function");
  director.clear();
});
