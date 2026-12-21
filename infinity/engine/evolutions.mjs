// ============================================================================
// Spellaho : INFINITY — Innovations 2 & 3 : Évolutions & Fusions Découvertes
// ----------------------------------------------------------------------------
// 1. Immortalité de Daemon (3 formes : Aventurier -> Éveillé solaire -> Ascendant).
// 2. Évolutions à embranchement pour toute créature accomplissant un haut fait
//    en partie (2 éliminations OU 3 tours de survie) :
//      - Voie Offensive  : +2/+1 et Célérité ou Massacre
//      - Voie Protectrice: +1/+3 et Vigilance ou Lien de vie
// 3. Recettes de Fusions (classiques + nouvelles recettes INFINITY) enregistrées
//    dans le Codex vivant dès leur découverte !
// ============================================================================

import { unitHasKeyword } from "./combat.mjs";

export const DAEMON_CHAIN = Object.freeze({
  "aventurier-mythique-daemon": "daemon-forme-2",
  "daemon-forme-2": "daemon-forme-3"
});

export const EVOLUTION_BRANCHES = Object.freeze({
  connor: {
    id: "connor", name: "Pleine puissance du Roi Sorcier",
    badge: "♛ Pleine puissance du Roi Sorcier",
    image: "../infinity/art27/connor-puissance.webp",
    atkBonus: 3, lifeBonus: 3,
    desc: "Automatique au début du troisième tour de son contrôleur après son arrivée ou dès que ses PV passent sous 50 % du maximum. +3/+3. Connor conserve sa croissance de +1/+1 au début de chacun de tes tours."
  },
  offensive: {
    id: "offensive",
    name: "Évolution Offensive",
    badge: "⚔️ Ascendant Furieux",
    atkBonus: 2,
    lifeBonus: 1,
    keyword: "Massacre",
    desc: "+2/+1 et gagne Massacre (le surplus de dégâts frappe le héros adverse)."
  },
  protective: {
    id: "protective",
    name: "Évolution Protectrice",
    badge: "🛡️ Gardien Éveillé",
    atkBonus: 1,
    lifeBonus: 3,
    keyword: "Lien de vie",
    desc: "+1/+3 et gagne Lien de vie (les dégâts infligés soignent ton héros)."
  }
});

/**
 * Recettes de fusions découvrables en cours de partie.
 * Chaque recette vérifie la présence des ingrédients sur le champ de bataille
 * (ou condition de survie) et permet une action FUSIONNER pour créer l'entité !
 */
export const FUSION_RECIPES = Object.freeze([
  {
    id: "fusion-noxis-bhaal",
    name: "Noxis Bhaal, Fusion complète",
    resultCardId: "noxis-bhaal-fusion",
    ingredients: ["noxis", "bhaal"],
    minTurns: 0,
    desc: "Sacrifie Noxis Drathis et Dieu de la mort Bhaal pour invoquer leur Fusion 15/15 apocalyptique.",
    lore: "Lorsque l'Avatar et le Dieu de la Mort unissent leurs essences, Aetheria tremble."
  },
  {
    id: "fusion-heritage-heros",
    name: "Héritage des héros",
    resultCardId: "heritage-heros",
    ingredients: ["johanna", "dyklanne"],
    minTurns: 2,
    desc: "Johanna Bordeciel et Dyklanne (présents 2 tours) s'unissent pour invoquer l'Héritage des héros 10/10.",
    lore: "L'union des sceaux de Johanna et du courage de Dyklanne forge une légende éternelle."
  },
  {
    id: "fusion-apocalypse-umi",
    name: "Apocalypse d'UMI",
    resultCardId: "apocalypse-umi",
    ingredients: ["roi-des-mers"],
    minTurns: 3,
    desc: "Le Roi des mers ayant survécu 3 tours évolue en l'Apocalypse d'UMI 13/14.",
    lore: "Quand le souverain des flots atteint la pleine résonance abyssale, les cieux se noient."
  },
  {
    id: "fusion-gardien-eveille",
    name: "Gardien Éveillé d'Aetheria",
      flavor: "Sous le plastron, deux cœurs battent à l’unisson.",
    customResult: {
      id: "fusion-gardien-eveille",
      name: "Gardien Éveillé d'Aetheria",
      flavor: "Sous le plastron, deux cœurs battent à l’unisson.",
      subtitle: "Fusion Chevalier & Armure Antique",
      family: "Blanc",
      type: "Créature légendaire - Fusion Gardien",
      cost: 0,
      attack: 6,
      life: 9,
      keywords: ["Vigilance", "Défenseur", "Portée", "Lien de vie"],
      abilityText: "Fusion : À son arrivée, tu gagnes 4 PV et tes autres créatures gagnent +1/+1.",
      image: "../infinity/art27/fusion-gardien-eveille.webp"
    },
    ingredientsByGroup: [
      ["chevalier-errant", "chevalier-froussard", "dyklanne", "aventurier"],
      ["robot-antique-gardien", "robot-antique-chien", "robot-antique-petit-compagnon"]
    ],
    minTurns: 0,
    desc: "Fusionne un Chevalier de Lumière et un Robot antique pour forger le Gardien Éveillé 6/9.",
    lore: "L'acier des Anciens épouse la volonté d'un chevalier pour devenir un rempart invincible."
  },
  {
    id: "fusion-dragon-orages",
    name: "Dragon des Orages",
      flavor: "Le tonnerre arrive toujours après ses ailes.",
    customResult: {
      id: "fusion-dragon-orages",
      name: "Dragon des Orages",
      flavor: "Le tonnerre arrive toujours après ses ailes.",
      subtitle: "Fusion Flamme & Tempête",
      family: "Multicolore",
      type: "Créature légendaire - Fusion Dragon",
      cost: 0,
      attack: 8,
      life: 7,
      keywords: ["Vol", "Célérité", "Gel"],
      abilityText: "Fusion : À son arrivée, inflige 2 dégâts à toutes les créatures adverses et les gèle.",
      image: "../infinity/art27/fusion-dragon-orages.webp"
    },
    ingredientsByGroup: [
      ["bebe-dragon", "dragon-rouge-ulgod", "homme-flammes"],
      ["petit-elementaire-eau", "roi-des-mers", "homme-requin", "mage-supreme-claudia", "pirates"]
    ],
    minTurns: 0,
    desc: "Fusionne une créature de Flamme/Dragon et une créature d'Eau/Tempête en Dragon des Orages 8/7.",
    lore: "Quand le feu d'Ulgod rencontre la foudre des marées d'Umi naît le maître des cieux."
  },
  {
    id: "fusion-ruche-souveraine",
    name: "Ruche Souveraine",
      flavor: "Mille bouches prononcent le même ordre.",
    customResult: {
      id: "fusion-ruche-souveraine",
      name: "Ruche Souveraine",
      flavor: "Mille bouches prononcent le même ordre.",
      subtitle: "Fusion Essaim & Reine",
      family: "Vert",
      type: "Créature légendaire - Fusion Parasite",
      cost: 0,
      attack: 9,
      life: 11,
      keywords: ["Parasite", "Défenseur", "Portée"],
      abilityText: "Fusion : À son arrivée, crée deux Parasite Larve 1/1 et donne +2/+2 à tous tes Parasites.",
      image: "../infinity/art27/fusion-ruche-souveraine.webp"
    },
    ingredientsByGroup: [
      ["reine-parasite", "hero-rena", "gardien-parasite"],
      ["parasite-larve", "parasite-renard", "zombie-parasite"]
    ],
    minTurns: 0,
    desc: "Fusionne une figure majeure de la Ruche avec un Parasite pour éveiller la Ruche Souveraine 9/11.",
    lore: "L'essaim tout entier ne bat plus que d'un seul cœur biologique colossal."
  },
  {
    id: "fusion-relique-eveillee",
    name: "Relique Éveillée des Anciens",
      flavor: "Le premier rouage tourna après mille ans de silence.",
    customResult: {
      id: "fusion-relique-eveillee",
      name: "Relique Éveillée des Anciens",
      flavor: "Le premier rouage tourna après mille ans de silence.",
      subtitle: "Fusion Réseau Antique",
      family: "Incolore",
      type: "Créature légendaire - Fusion Robot antique",
      cost: 0,
      attack: 7,
      life: 9,
      keywords: ["Robot antique", "Vigilance", "Massacre"],
      abilityText: "Fusion : À son arrivée, pioche 2 cartes et répare tous tes Robots antiques.",
      image: "../infinity/art27/fusion-relique-eveillee.webp"
    },
    ingredientsByGroup: [
      ["robot-antique-drone", "robot-antique-petit-compagnon", "robot-antique-chien"],
      ["robot-antique-chasseur", "robot-antique-mage", "robot-antique-argonien", "robot-saccageur"]
    ],
    minTurns: 0,
    desc: "Fusionne deux Robots antiques complémentaires pour éveiller la Relique des Anciens 7/9.",
    lore: "Les circuits oubliés d'Aetheria se recombinent en un colosse conscient."
  }
]);

export function fusionGroups(recipe) {
  return recipe.ingredientsByGroup ?? recipe.ingredients.map(id=>[id]);
}

export function recipesFor(id) {
  return FUSION_RECIPES.filter(recipe=>fusionGroups(recipe).some(group=>group.includes(id)));
}

export function canUnitEvolve(unit) {
  if (!unit || unit.id === "roi-sorcier-connor" || unit.life <= 0 || unit.evolved) return false;
  if (unit.isToken && !/daemon/i.test(unit.id)) return false;
  return (unit.kills || 0) >= 2 || (unit.turnsAlive || 0) >= 3;
}

export function applyBranchEvolution(unit, branchId) {
  const branch = EVOLUTION_BRANCHES[branchId] || EVOLUTION_BRANCHES.offensive;
  if (branch.id === "connor") {
    if (unit.id !== "roi-sorcier-connor") return null;
    unit.name = branch.name;
    unit.image = unit.imageResolved = branch.image;
  }
  unit.evolved = branch.id;
  unit.evolvedTitle = branch.badge;
  unit.attack += branch.atkBonus;
  unit.maxLife += branch.lifeBonus;
  unit.life += branch.lifeBonus;
  if (branch.keyword && !unitHasKeyword(unit, branch.keyword)) {
    unit.keywords.push(branch.keyword);
  }
  unit.buffs = unit.buffs || [];
  unit.buffs.push({
    source: branch.name,
    atk: branch.atkBonus,
    life: branch.lifeBonus,
    ...(branch.keyword ? {keyword: branch.keyword} : {})
  });
  return branch;
}

/**
 * Détecte toutes les fusions actuellement réalisables sur le plateau d'un joueur.
 */
export function findAvailableFusions(side) {
  const board = (side?.board || []).filter((u) => u.life > 0);
  const available = [];

  for (const recipe of FUSION_RECIPES) {
    if (recipe.ingredients) {
      const matched = [];
      let ok = true;
      for (const reqId of recipe.ingredients) {
        const unit = board.find(
          (u) => u.id === reqId && !matched.includes(u.uid) && (u.turnsAlive || 0) >= (recipe.minTurns || 0)
        );
        if (!unit) {
          ok = false;
          break;
        }
        matched.push(unit.uid);
      }
      if (ok) {
        available.push({ recipe, sacrificeUids: matched });
      }
    } else if (recipe.ingredientsByGroup) {
      const matched = [];
      let ok = true;
      for (const group of recipe.ingredientsByGroup) {
        const unit = board.find(
          (u) => group.includes(u.id) && !matched.includes(u.uid) && (u.turnsAlive || 0) >= (recipe.minTurns || 0)
        );
        if (!unit) {
          ok = false;
          break;
        }
        matched.push(unit.uid);
      }
      if (ok) {
        available.push({ recipe, sacrificeUids: matched });
      }
    }
  }

  return available;
}
