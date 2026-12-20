// ============================================================================
// Spellaho : INFINITY — Défi Quotidien, 30 Puzzles Tactiques + Éditeur,
//                       Raids Divins & Tutoriel Interactif
// ============================================================================

import { createMatch, instantiateCard } from "./match.mjs";
import { hashSeed } from "./random.mjs";
import { OFFICIAL_DECKS } from "./decks.mjs";

export function createDailyChallenge(catalog, dateStr = null) {
  const today = dateStr || new Date().toISOString().slice(0, 10);
  const seed = hashSeed(`spellaho-daily-${today}`);
  const pIdx = seed % OFFICIAL_DECKS.length;
  const oIdx = (seed >> 4) % OFFICIAL_DECKS.length;
  const playerDeck = OFFICIAL_DECKS[pIdx];
  const opponentDeck = OFFICIAL_DECKS[oIdx === pIdx ? (oIdx + 1) % OFFICIAL_DECKS.length : oIdx];

  const state = createMatch({
    matchId: `daily_${today}`,
    mode: "daily",
    seed,
    playerName: "Champion du Jour",
    opponentName: `Gardien du ${today}`,
    playerDeckSpec: playerDeck,
    opponentDeckSpec: opponentDeck,
    enableEvents: true
  }, catalog);

  return {
    date: today,
    seed,
    title: `Défi d'Aetheria — ${today}`,
    subtitle: `${playerDeck.name} vs ${opponentDeck.name} (Événements d'Aetheria actifs)`,
    state
  };
}

/**
 * Construit un état de Puzzle Tactique depuis une spécification déclarative
 * (utilisé pour les 30 puzzles officiels ET par l'Éditeur de Puzzles !).
 */
export function buildPuzzleStateFromSpec(spec, catalog) {
  const state = createMatch({
    matchId: `puzzle_${spec.id}`,
    mode: "puzzle",
    seed: hashSeed(spec.id),
    skipInitialDraw: true,
    turnLimit: spec.turnLimit || 1,
    playerName: spec.playerName || "Tacticien",
    opponentName: spec.opponentName || "Adversaire",
    playerLife: spec.playerLife ?? 6,
    opponentLife: spec.opponentLife ?? 8,
    playerDeityId: spec.playerDeityId || "ulgod",
    opponentDeityId: spec.opponentDeityId || "aldia"
  }, catalog);

  const p = state.sides.player;
  const o = state.sides.opponent;

  if (spec.playerAscension) {
    p.deity.points = spec.playerAscension;
    p.deity.stage = spec.playerAscension >= 8 ? 3 : spec.playerAscension >= 5 ? 2 : spec.playerAscension >= 2 ? 1 : 0;
  }

  for (const landId of spec.playerLands || []) {
    const def = catalog.get(landId);
    if (def) p.lands.push(instantiateCard(state, def, "player"));
  }
  for (const cardId of spec.playerHand || []) {
    const def = catalog.get(cardId);
    if (def) p.hand.push(instantiateCard(state, def, "player"));
  }
  for (const item of spec.playerBoard || []) {
    const id = typeof item === "string" ? item : item.id;
    const def = catalog.get(id);
    if (!def) continue;
    const u = instantiateCard(state, def, "player");
    u.summoningSick = false;
    if (typeof item === "object") {
      if (item.turnsAlive != null) u.turnsAlive = item.turnsAlive;
      if (item.kills != null) u.kills = item.kills;
    }
    p.board.push(u);
  }
  for (const cardId of spec.playerGraveyard || []) {
    const def = catalog.get(cardId);
    if (def) p.graveyard.push(instantiateCard(state, def, "player"));
  }
  for (const item of spec.opponentBoard || []) {
    const id = typeof item === "string" ? item : item.id;
    const def = catalog.get(id);
    if (!def) continue;
    const u = instantiateCard(state, def, "opponent");
    u.summoningSick = false;
    o.board.push(u);
  }
  return state;
}

const PUZZLE_SPECS = [
  // 1 à 10 : Initié & Aventurier
  {
    id: "puzzle-percee-celeste", title: "1. La Percée Céleste", difficulty: "Initié", turnLimit: 1,
    hint: "Un Défenseur au sol ne bloque pas le Vol ! Utilise Courroux d'Ulgod (3 dégâts) et attaque avec ton Dragon Rouge (4 dégâts).",
    opponentName: "Mur de Bordeciel", playerLife: 6, opponentLife: 7,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "cimetiere"],
    playerBoard: ["dragon-rouge-ulgod"], playerHand: ["courroux-ulgod", "diablotins"],
    opponentBoard: ["chevalier-froussard"]
  },
  {
    id: "puzzle-fusion-apocalypse", title: "2. L'Union Interdite", difficulty: "Stratège", turnLimit: 1,
    hint: "Noxis et Bhaal sont prêts : déclenche la Fusion Noxis-Bhaal pour détruire tous les Défenseurs et frapper à 15 !",
    opponentName: "Bastion de Lumière", playerLife: 5, opponentLife: 20, playerDeityId: "bhaal",
    playerBoard: ["noxis", "bhaal"], opponentBoard: ["gardien-parasite", "robot-antique-gardien"]
  },
  {
    id: "puzzle-ascension-foudroyante", title: "3. L'Ascension Foudroyante", difficulty: "Archimage", turnLimit: 1,
    hint: "Ulgod est à 11/12 points d'Ascension. Lance Courroux d'Ulgod pour l'éveiller au Stade IV et attaquer aussitôt !",
    opponentName: "Citadelle d'Umi", playerLife: 4, opponentLife: 16, playerDeityId: "ulgod", playerAscension: 11,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerHand: ["courroux-ulgod"], opponentBoard: ["pirates"]
  },
  {
    id: "puzzle-assassinat-du-gardien", title: "4. Briser la Garde", difficulty: "Initié", turnLimit: 1,
    hint: "Détruis le Défenseur ennemi avec Assassinat pour ouvrir le chemin à tes deux attaquants.",
    playerLife: 8, opponentLife: 8,
    playerLands: ["cimetiere", "cimetiere", "cimetiere"],
    playerBoard: ["orcs", "orcs"], playerHand: ["assassinat"], opponentBoard: ["mort-vivant-bouclier"]
  },
  {
    id: "puzzle-evolution-decisive", title: "5. L'Évolution Décisive", difficulty: "Aventurier", turnLimit: 1,
    hint: "Ton Chevalier a survécu 3 tours : clique dessus pour son Évolution Offensive (+2/+1 Massacre) et franchis le seuil létal !",
    playerLife: 5, opponentLife: 4,
    playerBoard: [{ id: "chevalier-errant", turnsAlive: 3 }], playerHand: [], opponentBoard: []
  },
  {
    id: "puzzle-drain-obscur", title: "6. Le Double Drain", difficulty: "Initié", turnLimit: 1,
    hint: "Enchaîne Piège Obscur et Pacte Succube (4 dégâts) puis achève avec ton Diablotin.",
    playerLife: 2, opponentLife: 6,
    playerLands: ["cimetiere", "cimetiere", "cimetiere", "cimetiere"],
    playerBoard: ["diablotins"], playerHand: ["piege-obscur", "pacte-succube"], opponentBoard: []
  },
  {
    id: "puzzle-metamorphose-salvatrice", title: "7. Le Mouton de Bordeciel", difficulty: "Aventurier", turnLimit: 1,
    hint: "Métamorphose le Gardien ennemi en Mouton 1/1 (qui n'a plus Défenseur !) et frappe directement le héros.",
    playerLife: 4, opponentLife: 6,
    playerLands: ["chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel"],
    playerBoard: ["amrin"], playerHand: ["metamorphose"], opponentBoard: ["gardien-parasite"]
  },
  {
    id: "puzzle-celerite-infernale", title: "8. Assaut Éclair", difficulty: "Initié", turnLimit: 1,
    hint: "Invoque tes créatures avec Célérité : elles peuvent frapper dès leur arrivée !",
    playerLife: 5, opponentLife: 6,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: [], playerHand: ["orcs", "petit-chat-flammes"], opponentBoard: []
  },
  {
    id: "puzzle-contact-mortel", title: "9. La Piqûre Fatale", difficulty: "Aventurier", turnLimit: 1,
    hint: "Utilise Animal de Bhaal (Contact mortel) pour éliminer le colosse Défenseur, puis attaque avec Ulgod.",
    playerLife: 3, opponentLife: 9,
    playerBoard: ["animal-bhaal", "ulgod"], playerHand: [], opponentBoard: ["gardien-parasite"]
  },
  {
    id: "puzzle-danse-guerre", title: "10. Danse Maléfique", difficulty: "Initié", turnLimit: 1,
    hint: "Lance Danse Maléfique (+1 force à tous tes alliés) avant d'attaquer avec tes trois créatures.",
    playerLife: 5, opponentLife: 7,
    playerLands: ["volcan-rouge", "volcan-rouge"],
    playerBoard: ["diablotins-joueurs", "guerrier-lapin", "parasite-renard"],
    playerHand: ["danse-malefique"], opponentBoard: []
  },
  // 11 à 20 : Stratège
  {
    id: "puzzle-reanimation-titan", title: "11. Retour du Titan", difficulty: "Stratège", turnLimit: 1,
    hint: "Ulgod repose dans ton cimetière ! Ramène-le avec Retour à la Vie pour son Célérité (9 dégâts).",
    playerLife: 4, opponentLife: 9,
    playerLands: ["cimetiere", "cimetiere", "cimetiere", "cimetiere"],
    playerGraveyard: ["ulgod"], playerHand: ["retour-vie"], opponentBoard: []
  },
  {
    id: "puzzle-trident-abysses", title: "12. Le Trident d'Umi", difficulty: "Stratège", turnLimit: 1,
    hint: "Le Trident d'Umi balaie les Défenseurs (3 dégâts) et inflige 2 au héros adverse avant l'attaque de ton Léviathan.",
    playerLife: 5, opponentLife: 7,
    playerLands: ["oceania-cite-sous-marine", "oceania-cite-sous-marine", "oceania-cite-sous-marine", "oceania-cite-sous-marine"],
    playerBoard: ["homme-requin"], playerHand: ["trident-umi"], opponentBoard: ["gardien-enflamme"]
  },
  {
    id: "puzzle-tir-robot", title: "13. Artillerie Antique", difficulty: "Stratège", turnLimit: 1,
    hint: "Pose d'abord un Robot antique pour activer Tir Robot (3 dégâts au Défenseur + 1 au héros), puis frappe avec Robot Saccageur !",
    playerLife: 6, opponentLife: 6,
    playerLands: ["chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel"],
    playerBoard: ["robot-saccageur"], playerHand: ["robot-antique-petit-compagnon", "tir-robot"], opponentBoard: ["gardien-nazar"]
  },
  {
    id: "puzzle-couronne-ulgod", title: "14. La Couronne de Sang", difficulty: "Stratège", turnLimit: 1,
    hint: "Couronne d'Ulgod donne +1 force à toutes tes unités ET inflige 2 dégâts au héros adverse.",
    playerLife: 5, opponentLife: 8,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: ["bebe-dragon", "bebe-dragon"], playerHand: ["couronne-ulgod"], opponentBoard: []
  },
  {
    id: "puzzle-fusion-dragon-orages", title: "15. Le Dragon des Orages", difficulty: "Stratège", turnLimit: 1,
    hint: "Fusionne Bébé Dragon et Petit Élémentaire d'Eau pour invoquer le Dragon des Orages (8/7 Vol, Célérité) !",
    playerLife: 4, opponentLife: 8,
    playerBoard: ["bebe-dragon", "petit-elementaire-eau"], playerHand: [], opponentBoard: ["chevalier-froussard"]
  },
  {
    id: "puzzle-aucune-limite", title: "16. Aucune Limite", difficulty: "Stratège", turnLimit: 1,
    hint: "Renforce tes deux créatures (+2 force chacune) avec Aucune Limite avant l'assaut final.",
    playerLife: 5, opponentLife: 10,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: ["homme-flammes", "homme-flammes"], playerHand: ["aucune-limite"], opponentBoard: []
  },
  {
    id: "puzzle-chute-exil", title: "17. L'Exil de Lumière", difficulty: "Stratège", turnLimit: 1,
    hint: "Utilise Chute pour exiler le Défenseur adverse, puis attaque directement avec Création Obscure (8 dégâts).",
    playerLife: 3, opponentLife: 8,
    playerLands: ["chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel"],
    playerBoard: ["creation-obscure"], playerHand: ["chute"], opponentBoard: ["robot-antique-gardien"]
  },
  {
    id: "puzzle-benediction-trios", title: "18. L'Union des Héros", difficulty: "Stratège", turnLimit: 1,
    hint: "Pose Trios des Héros (+1/+1 aux alliés) puis Bénédiction du Héros (+1/+1) pour gonfler tes attaquants prêts.",
    playerLife: 6, opponentLife: 10,
    playerLands: ["chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel"],
    playerBoard: ["chevalier-errant", "griffon"], playerHand: ["trios-heros", "benediction-du-heros"], opponentBoard: []
  },
  {
    id: "puzzle-heritage-heros", title: "19. Héritage Éternel", difficulty: "Stratège", turnLimit: 1,
    hint: "Johanna et Dyklanne ont survécu 2 tours : fusionne-les en Héritage des Héros (+2/+2 à tes autres créatures) pour passer le létal !",
    playerLife: 4, opponentLife: 6,
    playerBoard: [{ id: "johanna", turnsAlive: 2 }, { id: "dyklanne", turnsAlive: 2 }, "orcs"],
    playerHand: [], opponentBoard: []
  },
  {
    id: "puzzle-esprits-vengeurs", title: "20. Esprits Vengeurs", difficulty: "Stratège", turnLimit: 1,
    hint: "Esprits Vengeurs élimine le Défenseur (2 dégâts) et draine 2 PV au héros avant la frappe de Valérius.",
    playerLife: 2, opponentLife: 6,
    playerLands: ["cimetiere", "cimetiere", "cimetiere", "cimetiere"],
    playerBoard: ["valerius"], playerHand: ["esprits-vengeurs"], opponentBoard: ["animal-bhaal"]
  },
  // 21 à 30 : Archimage & Divinité
  {
    id: "puzzle-apocalypse-umi", title: "21. L'Apocalypse d'UMI", difficulty: "Archimage", turnLimit: 1,
    hint: "Le Roi des mers a survécu 3 tours : déclenche sa Fusion/Évolution en Apocalypse d'UMI (5 dégâts + 13/14 Vol Célérité) !",
    playerLife: 3, opponentLife: 18,
    playerBoard: [{ id: "roi-des-mers", turnsAlive: 3 }], playerHand: [], opponentBoard: ["chevalier-froussard"]
  },
  {
    id: "puzzle-ego-hommes", title: "22. L'Ego des Hommes", difficulty: "Archimage", turnLimit: 1,
    hint: "Ego des Hommes détruit le Défenseur ET inflige 1 dégât par autre créature ennemie restante (3 dégâts) !",
    playerLife: 3, opponentLife: 7,
    playerLands: ["cimetiere", "cimetiere", "cimetiere", "cimetiere"],
    playerBoard: ["orcs"], playerHand: ["ego-des-hommes"],
    opponentBoard: ["gardien-parasite", "parasite-larve", "parasite-larve", "parasite-larve"]
  },
  {
    id: "puzzle-pouvoir-ulgod", title: "23. Trait d'Ulgod", difficulty: "Archimage", turnLimit: 1,
    hint: "Ta divinité Ulgod est au Stade II : utilise ton Pouvoir Divin gratuit pour achever le Défenseur 1/2 puis attaque !",
    playerLife: 4, opponentLife: 7, playerDeityId: "ulgod", playerAscension: 6,
    playerBoard: ["noxis"], playerHand: [], opponentBoard: ["gardien-nazar"]
  },
  {
    id: "puzzle-portail-antique", title: "24. Le Portail Antique", difficulty: "Archimage", turnLimit: 1,
    hint: "Portail Antique donne +2/+2 à toutes tes créatures déjà en jeu : 3 petits attaquants deviennent une tempête létale !",
    playerLife: 5, opponentLife: 11,
    playerLands: ["chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel", "chateau-bordeciel"],
    playerBoard: ["guerrier-lapin", "petit-chat-flammes", "parasite-renard"],
    playerHand: ["portail-antique"], opponentBoard: []
  },
  {
    id: "puzzle-vengeance-uldrid", title: "25. La Vengeance d'Uldrid", difficulty: "Archimage", turnLimit: 1,
    hint: "Vengeance d'Uldrid détruit le Défenseur 2/3 et donne +1 force à tes créatures prêtes.",
    playerLife: 4, opponentLife: 7,
    playerLands: ["paradis-uldrid", "paradis-uldrid", "paradis-uldrid", "paradis-uldrid"],
    playerBoard: ["ours-hibou", "parasite-renard"], playerHand: ["vengeance-uldrid"], opponentBoard: ["gardien-enflamme"]
  },
  {
    id: "puzzle-synergie-thaelion", title: "26. Complot d'Aethran", difficulty: "Archimage", turnLimit: 1,
    hint: "Pose Diplomate Aethran (1 dégât) PUIS Comte Thaelion (2 dégâts bonus + 3 Célérité) = 6 dégâts en un tour !",
    playerLife: 3, opponentLife: 6,
    playerLands: ["cimetiere", "cimetiere", "cimetiere", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: [], playerHand: ["diplomate-aethran", "comte-thaelion"], opponentBoard: []
  },
  {
    id: "puzzle-ascension-bhaal", title: "27. Moisson de Bhaal", difficulty: "Divinité", turnLimit: 1,
    hint: "Bhaal est à 11/12 : utilise son Pouvoir Divin (Moisson d'Âmes : -1 PV perso, +2 dégâts, +1 Ascension) pour invoquer Bhaal et détruire le Défenseur !",
    playerLife: 4, opponentLife: 11, playerDeityId: "bhaal", playerAscension: 11,
    playerBoard: ["ragast"], playerHand: [], opponentBoard: ["gardien-parasite"]
  },
  {
    id: "puzzle-massacre-surplus", title: "28. Le Surplus du Massacre", difficulty: "Divinité", turnLimit: 1,
    hint: "Fais évoluer Ragast (Voie Offensive : +2/+1 Massacre -> 8/5) et écrase le Défenseur 1/3 : les 5 dégâts en surplus achèvent le héros !",
    playerLife: 2, opponentLife: 5,
    playerBoard: [{ id: "ragast", kills: 2 }], playerHand: [], opponentBoard: ["gardien-nazar"]
  },
  {
    id: "puzzle-double-fusion-relique", title: "29. L'Éveil du Réseau", difficulty: "Divinité", turnLimit: 1,
    hint: "Pose Danse Maléfique et utilise Aucune Limite sur tes créatures volantes pour survoler les deux Défenseurs terrestres !",
    playerLife: 3, opponentLife: 13,
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: ["dragon-rouge-ulgod", "robot-antique-aigle"],
    playerHand: ["danse-malefique", "aucune-limite"],
    opponentBoard: ["mort-vivant-bouclier", "demon-defenseur"]
  },
  {
    id: "puzzle-symphonie-infinie", title: "30. Symphonie de l'Infini", difficulty: "Divinité", turnLimit: 1,
    hint: "Évolue ton attaquant (+2/+1), lance Rires Démoniaques (3 dégâts), puis déclenche la Fusion Noxis-Bhaal pour un total dévastateur de 25+ dégâts !",
    playerLife: 1, opponentLife: 23, playerDeityId: "bhaal",
    playerLands: ["volcan-rouge", "volcan-rouge", "volcan-rouge"],
    playerBoard: ["noxis", "bhaal"],
    playerHand: ["rires-demoniaques"],
    opponentBoard: ["gardien-parasite", "chevalier-froussard"]
  }
];

export const TACTICAL_PUZZLES = Object.freeze(
  PUZZLE_SPECS.map((spec) => ({
    ...spec,
    setup(catalog) {
      return buildPuzzleStateFromSpec(spec, catalog);
    }
  }))
);

export const RAID_BOSSES = Object.freeze([
  {
    id: "raid-ulgod",
    name: "Ulgod, Souverain du Brasier",
    title: "Boss de Raid — 3 Phases",
    deityId: "ulgod",
    deckId: "rouge-noir-ulgod",
    life: 36,
    avatar: "../infinity/art27/ulgod.webp",
    phase2Token: "squelette-ulgod",
    desc: "Affronte Ulgod (36 PV). À 65% PV il invoque sa garde squelettique ; à 30% PV son onde infernale renforce toute son armée.",
    rewardXp: 350
  },
  {
    id: "raid-rena",
    name: "Rena, Reine de la Ruche Primordiale",
    title: "Boss de Raid — 3 Phases",
    deityId: "rena",
    deckId: "bleu-vert",
    life: 40,
    avatar: "../Images/Dieux/Rena.webp",
    phase2Token: "gardien-nature",
    desc: "Rena (40 PV) submerge le terrain de Parasites et de Gardiens naturels. Survivez à ses éclosions successives.",
    rewardXp: 400
  },
  {
    id: "raid-bhaal",
    name: "Bhaal, Seigneur de l'Abîme",
    title: "Boss de Raid — 3 Phases",
    deityId: "bhaal",
    deckId: "rouge-noir",
    life: 38,
    avatar: "../infinity/art27/bhaal.webp",
    phase2Token: "zombie-ressuscite",
    desc: "Bhaal (38 PV) profite de chaque mort pour accélérer son Ascension et ranimer ses avatars.",
    rewardXp: 420
  }
]);

export function createRaidMatch(raidId, playerDeckSpec, playerDeityId, catalog, seed = Date.now()) {
  const boss = RAID_BOSSES.find((b) => b.id === raidId) || RAID_BOSSES[0];
  return createMatch({
    mode: "raid",
    seed,
    playerName: "Chasseur de Divinité",
    opponentName: boss.name,
    opponentAvatar: boss.avatar,
    playerDeckSpec,
    playerDeityId,
    opponentDeckId: boss.deckId,
    opponentDeityId: boss.deityId,
    playerLife: 24,
    opponentLife: boss.life,
    enableEvents: true,
    raidBoss: {
      id: boss.id,
      name: boss.name,
      currentPhase: 1,
      phase2Token: boss.phase2Token
    }
  }, catalog);
}

export const TUTORIAL_STEPS = Object.freeze([
  {
    id: "land",
    title: "Étape 1/5 — Poser un Terrain",
    text: "Touche un terrain au bord doré pour produire du mana. Tu peux en poser un par tour.",
    check: (state) => state.sides.player.lands.length >= 1
  },
  {
    id: "summon",
    title: "Étape 2/5 — Invoquer une Créature",
    text: "Touche la créature au bord doré pour l’invoquer. Maintiens le doigt sur sa carte pour la lire.",
    check: (state) => state.sides.player.board.length >= 1
  },
  {
    id: "end_turn",
    title: "Étape 3/5 — Terminer ton Tour",
    text: "Tes créatures sans Célérité se préparent ce tour-ci. Appuie sur « Fin de tour » pour laisser l'adversaire jouer.",
    check: (state) => state.turn >= 2
  },
  {
    id: "attack",
    title: "Étape 4/5 — Lancer une Attaque",
    text: "Tour 2 : touche une créature prête (halo émeraude) puis touche le héros adverse ou une créature ennemie.",
    check: (state) => state.sides.player.stats.damageDealt > 0 || state.sides.player.stats.kills > 0
  },
  {
    id: "ascension",
    title: "Étape 5/5 — Ascension Divine",
    text: "Observe ta Divinité protectrice : chaque action alignée l'éveille jusqu'au Stade IV. Remporte ce duel pour obtenir tes premiers Sceaux.",
    check: (state) => state.phase === "over" && state.winner === "player"
  }
]);

export function createTutorialMatch(catalog) {
  return createMatch({
    mode: "tutorial",
    // Chaque terrain initial permet de jouer la deuxième carte au premier tour.
    seed: 2114,
    playerName: "Apprenti d'Aetheria",
    opponentName: "Automate d'Entraînement",
    playerDeckId: "blanc-vert",
    opponentDeckId: "rouge-noir",
    playerDeityId: "aldia",
    opponentDeityId: "ulgod",
    playerLife: 20,
    opponentLife: 12
  }, catalog);
}
