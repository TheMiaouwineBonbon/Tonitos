// ============================================================================
// Spellaho : INFINITY — Innovation 5 : Expédition Roguelite d'Aetheria
// ----------------------------------------------------------------------------
// Le joueur choisit un Héros d'Aetheria (petit deck de départ + relique),
// progresse sur une carte ramifiée (Combats, Élites, Marchands, Sanctuaires,
// Événements narratifs, Boss de région -> Affrontement Divin), améliore son
// deck entre les rencontres et collectionne des Reliques permanentes !
// ============================================================================

import { createRng } from "../engine/random.mjs";
import { createMatch } from "../engine/match.mjs";

export const EXPEDITION_HEROES = Object.freeze([
  {
    id: "hero-daemon",
    name: "Daemon, l'Errant Antique",
    title: "Lumière & Savoir",
    avatar: "../infinity/art27/aventurier-mythique-daemon.webp",
    colors: ["Blanc", "Bleu"],
    deityId: "aldia",
    startingRelic: "grimoire-claudia",
    startingLife: 22,
    desc: "Démarre avec le Grimoire de Claudia (+1 carte en main initiale) et une escouade de Robots antiques.",
    starterDeck: [
      { id: "chateau-bordeciel", copies: 4 },
      { id: "temple-antique-mers", copies: 4 },
      { id: "ville-enneigee", copies: 2 },
      { id: "robot-antique-petit-compagnon", copies: 2 },
      { id: "robot-antique-chien", copies: 2 },
      { id: "robot-antique-argonien", copies: 2 },
      { id: "chevalier-froussard", copies: 2 },
      { id: "aventurier-mythique-daemon", copies: 1 },
      { id: "tir-robot", copies: 2 },
      { id: "bouclier-antique", copies: 2 },
      { id: "terrible-decouverte", copies: 1 }
    ]
  },
  {
    id: "hero-noxis",
    name: "Noxis, Émissaire des Cendres",
    title: "Feu & Ténèbres",
    avatar: "../Images/Noxis Drathis_sans_watermark.webp",
    colors: ["Rouge", "Noir"],
    deityId: "bhaal",
    startingRelic: "sceau-ascension",
    startingLife: 20,
    desc: "Démarre avec le Sceau d'Ascension (+3 pts d'éveil divin) et des pactes destructeurs.",
    starterDeck: [
      { id: "volcan-rouge", copies: 4 },
      { id: "cimetiere", copies: 4 },
      { id: "forge-du-mal", copies: 2 },
      { id: "animal-bhaal", copies: 2 },
      { id: "diablotins", copies: 2 },
      { id: "gardien-enflamme", copies: 2 },
      { id: "bebe-dragon", copies: 2 },
      { id: "envoye-bhaal", copies: 1 },
      { id: "largage-ulgod", copies: 2 },
      { id: "piege-obscur", copies: 2 },
      { id: "assassinat", copies: 1 }
    ]
  },
  {
    id: "hero-rena",
    name: "Héro de Rena, Voix de la Ruche",
    title: "Nature & Marées",
    avatar: "../Images/Héro de Rena.webp",
    colors: ["Vert", "Bleu"],
    deityId: "rena",
    startingRelic: "coeur-aldia",
    startingLife: 24,
    desc: "Démarre avec le Cœur d'Aldia (+5 PV max) et l'essaim évolutif de la Ruche.",
    starterDeck: [
      { id: "entree-ruche", copies: 4 },
      { id: "oceania-cite-sous-marine", copies: 4 },
      { id: "foret-oceanique", copies: 2 },
      { id: "parasite-larve", copies: 2 },
      { id: "parasite-renard", copies: 2 },
      { id: "zombie-parasite", copies: 2 },
      { id: "chevalier-parasite", copies: 2 },
      { id: "hero-rena", copies: 1 },
      { id: "sceptre-rena", copies: 2 },
      { id: "amour-rena", copies: 2 },
      { id: "passe-naturel", copies: 1 }
    ]
  }
]);

export const EXPEDITION_RELICS = Object.freeze({
  "coeur-aldia": { id: "coeur-aldia", name: "Cœur d'Aldia", icon: "💛", desc: "+5 PV au début de chaque combat." },
  "prisme-aetheria": { id: "prisme-aetheria", name: "Prisme d'Aetheria", icon: "🌈", desc: "Commence chaque combat avec un Royaume Céleste dégagé." },
  "grimoire-claudia": { id: "grimoire-claudia", name: "Grimoire de Claudia", icon: "📖", desc: "Pioche 1 carte supplémentaire en main de départ." },
  "sceau-ascension": { id: "sceau-ascension", name: "Sceau d'Ascension", icon: "🌟", desc: "Commence chaque combat avec +3 points d'Ascension Divine." },
  "anneau-celerite": { id: "anneau-celerite", name: "Anneau des Anciens", icon: "💍", desc: "Tes créatures de coût 4 ou plus coûtent 1 mana générique de moins." }
});

export const NARRATIVE_EVENTS = Object.freeze([
  {
    id: "autel-oublie",
    title: "L'Autel Oublié d'Aetheria",
    desc: "Une stèle runique pulse d'une énergie instable au cœur des ruines.",
    choices: [
      { id: "pray", label: "Offrir une prière (+6 PV de campagne & +15 Or)", effect: "heal_gold" },
      { id: "absorb", label: "Absorber la relique (-4 PV, mais gagne une Relique aléatoire !)", effect: "blood_relic" }
    ]
  },
  {
    id: "marchand-ombres",
    title: "Le Colporteur des Ombres",
    desc: "Un voyageur encapuchonné propose un pacte mystérieux contre une carte rare.",
    choices: [
      { id: "trade", label: "Payer 25 Or pour obtenir une carte légendaire", effect: "buy_legend" },
      { id: "pass", label: "Refuser prudemment (+3 PV de repos)", effect: "rest_small" }
    ]
  }
]);

/**
 * Crée une nouvelle campagne Roguelite avec une carte d'Aetheria en 6 étapes.
 */
export function createExpeditionRun(heroId, seed = Date.now()) {
  const hero = EXPEDITION_HEROES.find((h) => h.id === heroId) || EXPEDITION_HEROES[0];
  const rng = createRng(seed);

  const stages = [
    {
      index: 0,
      region: "Plaines de Bordeciel",
      nodes: [
        { id: "n0_0", type: "combat", label: "Patrouille Frontalière", icon: "⚔️", enemyDeck: "blanc-rouge", enemyLife: 14, rewardGold: 25, completed: false }
      ]
    },
    {
      index: 1,
      region: "Bois de la Canopée",
      nodes: [
        { id: "n1_0", type: "combat", label: "Éclaireurs de la Ruche", icon: "⚔️", enemyDeck: "bleu-vert", enemyLife: 16, rewardGold: 30, completed: false },
        { id: "n1_1", type: "event", label: "Ruines Runiques", icon: "❓", eventId: rng.pick(NARRATIVE_EVENTS).id, completed: false }
      ]
    },
    {
      index: 2,
      region: "Carrefour d'Aethran",
      nodes: [
        { id: "n2_0", type: "merchant", label: "Marchand d'Aethran", icon: "🪙", completed: false },
        { id: "n2_1", type: "elite", label: "Élite : Garde d'Ulgod", icon: "💀", enemyDeck: "rouge-noir-ulgod", enemyLife: 20, rewardGold: 55, grantsRelic: true, completed: false },
        { id: "n2_2", type: "sanctuary", label: "Sanctuaire d'Aldia", icon: "⛪", completed: false }
      ]
    },
    {
      index: 3,
      region: "Abysses de Gronnak",
      nodes: [
        { id: "n3_0", type: "combat", label: "Légion des Profondeurs", icon: "⚔️", enemyDeck: "bleu-noir", enemyLife: 19, rewardGold: 40, completed: false },
        { id: "n3_1", type: "event", label: "Sanctuaire Oublié", icon: "❓", eventId: rng.pick(NARRATIVE_EVENTS).id, completed: false }
      ]
    },
    {
      index: 4,
      region: "Citadelle des Cendres",
      nodes: [
        { id: "n4_0", type: "sanctuary", label: "Autel de Repos", icon: "⛪", completed: false },
        { id: "n4_1", type: "merchant", label: "Reliquaire Secret", icon: "🪙", completed: false }
      ]
    },
    {
      index: 5,
      region: "Sommet Divin d'Aetheria",
      nodes: [
        { id: "n5_0", type: "boss", label: "Boss Divin : Cour de Bhaal & Ulgod", icon: "👑", enemyDeck: "rouge-noir", enemyLife: 28, rewardGold: 100, completed: false }
      ]
    }
  ];

  return {
    id: `exp_${seed}`,
    seed,
    heroId: hero.id,
    heroName: hero.name,
    colors: [...hero.colors],
    deityId: hero.deityId,
    life: hero.startingLife,
    maxLife: hero.startingLife,
    gold: 40,
    relics: [hero.startingRelic],
    deckEntries: hero.starterDeck.map((e) => ({ ...e })),
    currentStage: 0,
    status: "active", // active | victory | defeat
    pendingReward: null,
    stages
  };
}

export function generateCardRewardChoices(run, catalog, count = 3) {
  const rng = createRng(run.seed + run.currentStage * 97 + run.deckEntries.length * 13);
  const pool = [...catalog.creatures, ...catalog.spells].filter(
    (c) => !c.isSpecialSummon && (c.family === "Incolore" || run.colors.includes(c.family))
  );
  const shuffled = rng.shuffle(pool);
  return shuffled.slice(0, count);
}

export function addCardToExpeditionDeck(run, cardId) {
  const existing = run.deckEntries.find((e) => e.id === cardId);
  if (existing) existing.copies += 1;
  else run.deckEntries.push({ id: cardId, copies: 1 });
}

export function grantRandomRelic(run) {
  const allIds = Object.keys(EXPEDITION_RELICS);
  const unowned = allIds.filter((id) => !run.relics.includes(id));
  if (unowned.length === 0) return null;
  const rng = createRng(run.seed + run.relics.length * 53);
  const picked = rng.pick(unowned);
  run.relics.push(picked);
  return EXPEDITION_RELICS[picked];
}

export function createExpeditionCombatMatch(run, node, catalog) {
  const isBoss = node.type === "boss";
  return createMatch({
    matchId: `${run.id}_${node.id}`,
    mode: "expedition",
    seed: run.seed + run.currentStage * 1009,
    playerName: run.heroName,
    playerDeckSpec: {
      id: run.heroId,
      name: `Deck Expédition (${run.heroName})`,
      colors: run.colors,
      deityId: run.deityId,
      entries: run.deckEntries
    },
    playerDeityId: run.deityId,
    playerLife: run.life,
    playerRelics: run.relics,
    opponentName: node.label,
    opponentDeckId: node.enemyDeck || "rouge-noir",
    opponentLife: node.enemyLife || 18,
    enableEvents: isBoss || node.type === "elite",
    raidBoss: isBoss ? { id: "exp-boss", name: node.label, currentPhase: 1, phase2Token: "squelette-ulgod" } : null
  }, catalog);
}
