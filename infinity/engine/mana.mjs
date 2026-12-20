// ============================================================================
// Spellaho : INFINITY — Moteur de Mana et Ressources
// ----------------------------------------------------------------------------
// Pur, sans effet de bord. Gère les coûts multicolores, le mana générique,
// les réductions/augmentations de coût, les cartes gratuites et les terrains
// mono/bi/penta-couleurs ou à production multiple.
// ============================================================================

export const MANA_COLORS = Object.freeze(["Blanc", "Bleu", "Noir", "Rouge", "Vert"]);
export const MAX_COLORED_PIPS = 2;

export const COLOR_META = Object.freeze({
  Blanc: {
    id: "Blanc",
    name: "Lumière",
    symbol: "☀",
    shape: "circle",
    hex: "#f3d991",
    border: "#c8a44d",
    ink: "#2d220a",
    icon: "../Images/Types/Lumieres.webp",
    identity: "Ordre, protection, soins et armées disciplinées"
  },
  Bleu: {
    id: "Bleu",
    name: "Eau",
    symbol: "💧",
    shape: "diamond",
    hex: "#3b95dc",
    border: "#90d8ff",
    ink: "#eef9ff",
    icon: "../Images/Types/Eau.webp",
    identity: "Savoir, contrôle, gel et anticipation tactique"
  },
  Noir: {
    id: "Noir",
    name: "Ténèbres",
    symbol: "☠",
    shape: "hex",
    hex: "#584276",
    border: "#b498e6",
    ink: "#f6efff",
    icon: "../Images/Types/Tenebres.webp",
    identity: "Sacrifice, résurrection, drain et pactes interdits"
  },
  Rouge: {
    id: "Rouge",
    name: "Feu",
    symbol: "🔥",
    shape: "triangle",
    hex: "#cf4228",
    border: "#ffa878",
    ink: "#fff2eb",
    icon: "../Images/Types/Feu.webp",
    identity: "Chaos, célérité, foudre et assauts explosifs"
  },
  Vert: {
    id: "Vert",
    name: "Nature",
    symbol: "🌿",
    shape: "square",
    hex: "#3f964b",
    border: "#a5e07c",
    ink: "#f1fce9",
    icon: "../Images/Types/Plantes.webp",
    identity: "Croissance, accélération, essaims et colosses"
  },
  Incolore: {
    id: "Incolore",
    name: "Incolore",
    symbol: "◇",
    shape: "ring",
    hex: "#9b968a",
    border: "#dfdacd",
    ink: "#1e1c17",
    icon: "../Images/Types/Incolore.webp",
    identity: "Artefacts, automates antiques et reliques universelles"
  },
  Multicolore: {
    id: "Multicolore",
    name: "Prisme",
    symbol: "✦",
    shape: "star",
    hex: "#8b56c9",
    border: "#e3b8ff",
    ink: "#fbf5ff",
    icon: "../Images/Types/Multicolore.webp",
    identity: "Harmonie des énergies et pouvoirs mythiques"
  }
});

export function finiteInt(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function normalizedCost(card) {
  return Math.max(0, finiteInt(card?.cost, 0));
}

/**
 * Calcule le coût exact d'une carte après modificateurs (réductions/augmentations).
 * @param {object} card
 * @param {{ genericDelta?: number, minTotal?: number }} [modifiers]
 */
export function manaRequirements(card, modifiers = null) {
  if (!card) return { colored: [], generic: 0, total: 0 };

  let colored = [];
  let generic = 0;

  if (card.manaCost && typeof card.manaCost === "object") {
    colored = MANA_COLORS
      .map((color) => [color, Math.max(0, finiteInt(card.manaCost[color], 0))])
      .filter(([, amount]) => amount > 0);
    const coloredTotal = colored.reduce((sum, [, amount]) => sum + amount, 0);
    const declaredGeneric = Math.max(0, finiteInt(card.manaCost.generic, 0));
    generic = Math.max(declaredGeneric, normalizedCost(card) - coloredTotal);
  } else {
    const total = normalizedCost(card);
    if (!card.family || !MANA_COLORS.includes(card.family)) {
      generic = total;
    } else {
      const pips = Math.min(MAX_COLORED_PIPS, total);
      if (pips > 0) colored = [[card.family, pips]];
      generic = total - pips;
    }
  }

  const genericDelta = finiteInt(modifiers?.genericDelta, 0);
  if (genericDelta !== 0) {
    generic = Math.max(0, generic + genericDelta);
  }

  const coloredTotal = colored.reduce((sum, [, amount]) => sum + amount, 0);
  let total = coloredTotal + generic;
  if (modifiers?.minTotal != null) {
    const minTotal = Math.max(0, finiteInt(modifiers.minTotal, 0));
    if (total < minTotal) {
      generic += minTotal - total;
      total = minTotal;
    }
  }

  return { colored, generic, total };
}

export function landProduction(land) {
  const declared = land?.manaProduction;
  if (declared && typeof declared === "object") {
    const colors = (Array.isArray(declared.colors) ? declared.colors : []).filter((c) =>
      MANA_COLORS.includes(c)
    );
    if (colors.length > 0) {
      const mode = declared.mode === "all" ? "all" : "choice";
      const amount = mode === "all" ? colors.length : Math.max(1, finiteInt(declared.amount, 1));
      return { mode, colors, amount };
    }
  }

  const inherited = Array.isArray(land?.families) && land.families.length > 0
    ? land.families
    : land?.family
      ? [land.family]
      : [];
  const colors = inherited.filter((c) => MANA_COLORS.includes(c));
  return { mode: "choice", colors, amount: Math.max(1, finiteInt(land?.energy, 1)) };
}

export function landProduces(land, color) {
  return landProduction(land).colors.includes(color);
}

export function landEnergy(land) {
  const prod = landProduction(land);
  return prod.mode === "all" ? prod.colors.length : prod.amount;
}

export function landEntersTapped(land) {
  if (!land) return false;
  if (land.entersTapped === true) return true;
  const prod = landProduction(land);
  if (prod.amount > 1 || prod.colors.length > 1) return true;
  const text = String(land.abilityText || "").toLowerCase();
  return /arrive engag/.test(text);
}

function landFlexibility(land) {
  const prod = landProduction(land);
  return prod.colors.length * 10 + landEnergy(land);
}

/**
 * Calcule la réserve de mana potentiellement disponible (par couleur + total).
 */
export function availableManaSummary(lands) {
  const untapped = (Array.isArray(lands) ? lands : []).filter((l) => !l?.tapped);
  const byColor = { Blanc: 0, Bleu: 0, Noir: 0, Rouge: 0, Vert: 0 };
  let total = 0;

  for (const land of untapped) {
    const prod = landProduction(land);
    const amount = landEnergy(land);
    total += amount;
    if (prod.mode === "all") {
      for (const color of prod.colors) byColor[color] += 1;
    } else {
      for (const color of prod.colors) byColor[color] += prod.amount;
    }
  }

  return { total, byColor, untappedCount: untapped.length };
}

/**
 * Trouve un plan de paiement optimal (en engageant d'abord les terrains les
 * moins polyvalents afin de conserver les terrains bicolores/doubles ouverts).
 * Retourne null si le coût ne peut pas être payé.
 */
export function planPayment(lands, requirements, bonusMana = 0) {
  if (!requirements || requirements.total <= 0) {
    return { landUids: [], bonusUsed: 0, totalProduced: 0 };
  }

  const untapped = (Array.isArray(lands) ? lands : [])
    .filter((l) => !l?.tapped)
    .sort((a, b) => landFlexibility(a) - landFlexibility(b));

  const coloredNeeds = {};
  for (const [color, amount] of requirements.colored) {
    if (amount > 0) coloredNeeds[color] = amount;
  }
  const genericNeed = Math.max(0, requirements.generic - Math.max(0, bonusMana));
  const bonusUsed = Math.min(requirements.generic, Math.max(0, bonusMana));

  // Backtracking borné sur les terrains triés par souplesse croissante :
  // garantit de toujours trouver une solution si elle existe (même avec
  // terrains bicolores + coûts multicolores), en privilégiant les terrains simples.
  const n = untapped.length;
  const chosen = [];
  let bestSolution = null;

  function totalRemainingColor(needs) {
    let s = 0;
    for (const c of MANA_COLORS) s += needs[c] || 0;
    return s;
  }

  // Pré-calcul du mana max restant pour élagage rapide
  const suffixEnergy = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) {
    suffixEnergy[i] = suffixEnergy[i + 1] + landEnergy(untapped[i]);
  }

  function dfs(index, needs, remainingGeneric, producedOverflow, flexScore) {
    if (bestSolution && flexScore >= bestSolution.flexScore) return;

    const remColor = totalRemainingColor(needs);
    const effectiveGeneric = Math.max(0, remainingGeneric - producedOverflow);
    const totalRem = remColor + effectiveGeneric;

    if (totalRem === 0) {
      bestSolution = {
        landUids: chosen.map((l) => l.uid),
        bonusUsed,
        totalProduced: chosen.reduce((s, l) => s + landEnergy(l), 0) + bonusUsed,
        flexScore
      };
      return;
    }

    if (index >= n || suffixEnergy[index] < totalRem) return;

    const land = untapped[index];
    const prod = landProduction(land);
    const energy = landEnergy(land);

    // Option 1 : utiliser ce terrain
    if (prod.mode === "all") {
      const nextNeeds = { ...needs };
      let overflow = producedOverflow;
      for (const c of prod.colors) {
        if ((nextNeeds[c] || 0) > 0) nextNeeds[c] -= 1;
        else overflow += 1;
      }
      chosen.push(land);
      dfs(index + 1, nextNeeds, remainingGeneric, overflow, flexScore + landFlexibility(land));
      chosen.pop();
    } else {
      // Essayer d'affecter le terrain à chaque couleur utile qu'il peut produire
      const usefulColors = prod.colors.filter((c) => (needs[c] || 0) > 0);
      if (usefulColors.length > 0) {
        for (const c of usefulColors) {
          const nextNeeds = { ...needs };
          const usedForColor = Math.min(nextNeeds[c], prod.amount);
          nextNeeds[c] -= usedForColor;
          const overflow = producedOverflow + (prod.amount - usedForColor);
          chosen.push(land);
          dfs(index + 1, nextNeeds, remainingGeneric, overflow, flexScore + landFlexibility(land));
          chosen.pop();
        }
      }
      // Ou l'utiliser uniquement pour du mana générique (si besoin)
      if (effectiveGeneric > 0) {
        chosen.push(land);
        dfs(index + 1, needs, remainingGeneric, producedOverflow + energy, flexScore + landFlexibility(land));
        chosen.pop();
      }
    }

    // Option 2 : ne pas utiliser ce terrain
    dfs(index + 1, needs, remainingGeneric, producedOverflow, flexScore);
  }

  dfs(0, coloredNeeds, genericNeed, 0, 0);
  if (!bestSolution) return null;
  return {
    landUids: bestSolution.landUids,
    bonusUsed: bestSolution.bonusUsed,
    totalProduced: bestSolution.totalProduced
  };
}

export function canPayCard(lands, card, modifiers = null, bonusMana = 0) {
  const req = manaRequirements(card, modifiers);
  return planPayment(lands, req, bonusMana) !== null;
}

export function describeManaCost(card, modifiers = null) {
  const req = manaRequirements(card, modifiers);
  if (req.total === 0) return "Gratuit (0 mana)";
  const parts = req.colored.map(([color, amount]) => `${amount} ${color}`);
  if (req.generic > 0) parts.push(`${req.generic} générique`);
  return `${req.total} mana (${parts.join(" + ")})`;
}

export function describeLandProduction(land) {
  const prod = landProduction(land);
  if (prod.colors.length === 0) return "Aucun mana.";
  if (prod.mode === "all") {
    return `Produit ${prod.colors.map((c) => `1 ${c}`).join(" et ")}.`;
  }
  if (prod.colors.length === 1) {
    return `Produit ${prod.amount} mana ${prod.colors[0]}.`;
  }
  return `Produit ${prod.amount} mana au choix (${prod.colors.join(" / ")}).`;
}
