import {starterFloor} from '../progression/origin.mjs';
// ============================================================================
// Spellaho : INFINITY — Moteur du Sanctuaire des Invocations, Raretés & Forge
// ----------------------------------------------------------------------------
// Pur, déterministe, testable à grande échelle (100 000+ simulations) et 100 %
// gratuit. Respecte toutes les règles des sections 6, 7, 8 et 9 :
//   - 5 ressources officielles avec descriptions
//   - 7 raretés de jeu (45 / 28 / 16 / 7 / 3 / 0.8 / 0.2 %) + finition INFINITY
//   - Garanties hiérarchiques (10 Rare+, 20 Épique+, 40 Légendaire+, 80 Mythique+,
//     150 Divine) : une rareté supérieure réinitialise aussi les paliers inférieurs
//   - 7 catégories de portails (Quotidien, Classique x1/x10, 5 Élémentaires,
//     Champions, Divin, INFINITY)
//   - Doublons excédentaires convertis en Poussière d'Éther + Fabrication directe
//   - Attribution atomique & idempotente (aucune perte / duplication sur coupure)
// ============================================================================

import { createRng } from "./random.mjs";

export const RESOURCES_META = Object.freeze({
  or: {
    id: "or",
    name: "Or d'Aetheria",
    short: "Or",
    color: "#ffd47a",
    desc: "Monnaie courante obtenue en combats, campagne et missions. Sert aux échanges et achats ordinaires."
  },
  sceaux: {
    id: "sceaux",
    name: "Sceaux d'Invocation",
    short: "Sceaux",
    color: "#6fc8ff",
    desc: "Sceaux anciens gravés pour ouvrir les portails classiques, élémentaires et de champions."
  },
  cristaux: {
    id: "cristaux",
    name: "Cristaux d'Infini",
    short: "Cristaux",
    color: "#d49eff",
    desc: "Éclats cosmiques issus des succès et événements. Débloquent le portail INFINITY et les finitions cosmétiques."
  },
  poussiere: {
    id: "poussiere",
    name: "Poussière d'Éther",
    short: "Éther",
    color: "#8de8b5",
    desc: "Essence issue de la conversion des exemplaires excédentaires. Permet de fabriquer directement n'importe quelle carte."
  },
  fragments: {
    id: "fragments",
    name: "Fragments Divins",
    short: "Fragments",
    color: "#fff2c2",
    desc: "Reliques sacrées remportées face aux Boss, Raids et chapitres finaux. Ouvrent le Portail Divin et forgent les Divinités."
  }
});

export const RARITIES = Object.freeze([
  { id: "commune",     rank: 0, label: "Commune",     color: "#bfc7d4", prob: 0.45,  craftCost: 40,   dustValue: 10,   maxKeep: 4, anim: "Apparition simple" },
  { id: "peu-commune", rank: 1, label: "Peu commune", color: "#5cd685", prob: 0.28,  craftCost: 80,   dustValue: 20,   maxKeep: 4, anim: "Particules légères" },
  { id: "rare",        rank: 2, label: "Rare",        color: "#52b6ff", prob: 0.16,  craftCost: 200,  dustValue: 50,   maxKeep: 4, anim: "Onde magique" },
  { id: "epique",      rank: 3, label: "Épique",      color: "#b47aff", prob: 0.07,  craftCost: 500,  dustValue: 125,  maxKeep: 4, anim: "Éclairs arcaniques" },
  { id: "legendaire",  rank: 4, label: "Légendaire",  color: "#ffd059", prob: 0.03,  craftCost: 1200, dustValue: 300,  maxKeep: 2, anim: "Explosion lumineuse" },
  { id: "mythique",    rank: 5, label: "Mythique",    color: "#ff5768", prob: 0.008, craftCost: 2400, dustValue: 600,  maxKeep: 2, anim: "Fracture dimensionnelle" },
  { id: "divine",      rank: 6, label: "Divine",      color: "#fff5d1", prob: 0.002, craftCost: 4800, dustValue: 1200, maxKeep: 1, anim: "Descente céleste" }
]);

export const RARITY_BY_ID = Object.freeze(Object.fromEntries(RARITIES.map((r) => [r.id, r])));

export const FINISHES = Object.freeze({
  classique:    { id: "classique",    label: "Classique",    color: "#d9c6a3" },
  brillante:    { id: "brillante",    label: "Brillante",    color: "#8ce0ff" },
  holographique:{ id: "holographique",label: "Holographique",color: "#cfa0ff" },
  doree:        { id: "doree",        label: "Dorée",        color: "#ffd47a" },
  infinity:     { id: "infinity",     label: "INFINITY",     color: "#ff9ef5" }
});

export const PITY_LIMITS = Object.freeze({
  rare: 10,
  epique: 20,
  legendaire: 40,
  mythique: 80,
  divine: 150
});

export const PORTALS = Object.freeze([
  {
    id: "quotidien",
    name: "Invocation Quotidienne",
    subtitle: "Offrande gratuite d'Aetheria — 1 par jour",
    theme: "gold",
    resource: "free_daily",
    costSingle: 0,
    costMulti: null,
    eligibleDivine: true,
    filter: () => true
  },
  {
    id: "classique",
    name: "Grimoire d'Aetheria",
    subtitle: "Catalogue complet · Toutes les énergies",
    theme: "gold",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: () => true
  },
  {
    id: "elem-blanc",
    name: "Sanctuaire de la Lumière",
    subtitle: "Portail Élémentaire — Blanc & Incolore",
    theme: "light",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: (c) => c.family === "Blanc" || c.family === "Incolore"
  },
  {
    id: "elem-bleu",
    name: "Archives de l'Éternité",
    subtitle: "Portail Élémentaire — Bleu & Incolore",
    theme: "water",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: (c) => c.family === "Bleu" || c.family === "Incolore"
  },
  {
    id: "elem-noir",
    name: "Abîme des Âmes",
    subtitle: "Portail Élémentaire — Noir & Incolore",
    theme: "dark",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: (c) => c.family === "Noir" || c.family === "Incolore"
  },
  {
    id: "elem-rouge",
    name: "Forge du Chaos",
    subtitle: "Portail Élémentaire — Rouge & Incolore",
    theme: "fire",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: (c) => c.family === "Rouge" || c.family === "Incolore"
  },
  {
    id: "elem-vert",
    name: "Cœur Primordial",
    subtitle: "Portail Élémentaire — Vert & Incolore",
    theme: "earth",
    resource: "sceaux",
    costSingle: 1,
    costMulti: 10,
    eligibleDivine: true,
    filter: (c) => c.family === "Vert" || c.family === "Incolore"
  },
  {
    id: "champions",
    name: "Portail des Champions",
    subtitle: "Créatures majeures, héros et légendes d'Aetheria",
    theme: "purple",
    resource: "sceaux",
    costSingle: 2,
    costMulti: 18,
    eligibleDivine: true,
    filter: (c) => c.kind === "creature"
  },
  {
    id: "divin",
    name: "Autel des Divinités",
    subtitle: "Invocation sacrée — Taux élevé Légendaire, Mythique & Divine",
    theme: "divine",
    resource: "fragments",
    costSingle: 5,
    costMulti: null,
    eligibleDivine: true,
    customProbs: { rare: 0.35, epique: 0.35, legendaire: 0.18, mythique: 0.08, divine: 0.04 },
    filter: (c) => c.kind !== "land"
  },
  {
    id: "infinity",
    name: "Portail INFINITY",
    subtitle: "Finitions cosmiques irisées, dorées et holographiques (cosmétique)",
    theme: "infinity",
    resource: "cristaux",
    costSingle: 3,
    costMulti: null,
    eligibleDivine: true,
    guaranteedCosmetic: true,
    filter: (c) => c.kind !== "land"
  }
]);

export function getPortal(id) {
  return PORTALS.find((p) => p.id === id) || PORTALS[1];
}

/**
 * Classifie chaque carte du catalogue dans les 7 raretés officielles INFINITY
 * de manière cohérente avec son identité narrative et stratégique.
 */
export function keepLimit(card){
  if(card.kind==="land")return card.id==="lac-bleu"?5:4;
  return RARITY_BY_ID[classifyCardRarity(card)].maxKeep;
}
export function classifyCardRarity(card) {
  if (!card) return "commune";
  if (["aldia", "bhaal", "ulgod", "umi", "rena", "nilith"].includes(card.id)) return "divine";
  if (
    ["noxis", "aventurier-mythique-daemon", "robot-antique-creation-divine", "terreur-rena",
      "kraken", "reine-parasite", "parasite", "desolation", "reincarnation-divine"].includes(card.id)
  ) return "mythique";
  if (card.isLegendary || /légendaire/i.test(String(card.type || ""))) return "legendaire";
  if (card.kind === "spell" && (card.cost >= 4 || /artefact/i.test(String(card.type || "")))) return "epique";
  if (card.kind === "creature" && card.cost >= 5) return "epique";
  if (card.kind === "land") {
    if ((card.production?.colors?.length || 0) >= 3) return "legendaire";
    if ((card.production?.colors?.length || 0) === 2 || (card.production?.amount || 1) >= 2) return "rare";
    return "commune";
  }
  if (card.cost >= 4) return "rare";
  if (card.cost === 3) return "peu-commune";
  return "commune";
}

export function createDefaultPityState() {
  return {
    rare: 0,
    epique: 0,
    legendaire: 0,
    mythique: 0,
    divine: 0,
    totalPulls: 0
  };
}

/**
 * Tire une rareté selon les probabilités du portail et les compteurs de garantie.
 * Applique strictement la règle hiérarchique : obtenir une rareté supérieure
 * remet également à zéro tous les compteurs inférieurs.
 */
export function rollRarityWithPity(pity, portal, rng, { forceMinRarity = null } = {}) {
  pity.rare += 1;
  pity.epique += 1;
  pity.legendaire += 1;
  pity.mythique += 1;
  if (portal.eligibleDivine) pity.divine += 1;
  pity.totalPulls += 1;

  let chosen = null;

  // Vérification des plafonds de garantie du plus haut vers le plus bas
  if (portal.eligibleDivine && pity.divine >= PITY_LIMITS.divine) chosen = "divine";
  else if (pity.mythique >= PITY_LIMITS.mythique) chosen = "mythique";
  else if (pity.legendaire >= PITY_LIMITS.legendaire) chosen = "legendaire";
  else if (pity.epique >= PITY_LIMITS.epique) chosen = "epique";
  else if (pity.rare >= PITY_LIMITS.rare) chosen = "rare";
  else {
    const r = rng.next();
    let acc = 0;
    if (portal.customProbs) {
      for (const [rid, p] of Object.entries(portal.customProbs)) {
        acc += p;
        if (r < acc) { chosen = rid; break; }
      }
      if (!chosen) chosen = "rare";
    } else {
      for (const rar of RARITIES) {
        acc += rar.prob;
        if (r < acc) { chosen = rar.id; break; }
      }
      if (!chosen) chosen = "commune";
    }
  }

  if (forceMinRarity && RARITY_BY_ID[chosen].rank < RARITY_BY_ID[forceMinRarity].rank) {
    chosen = forceMinRarity;
  }

  // Réinitialisation hiérarchique des garanties satisfaites
  const rank = RARITY_BY_ID[chosen].rank;
  if (rank >= RARITY_BY_ID.rare.rank) pity.rare = 0;
  if (rank >= RARITY_BY_ID.epique.rank) pity.epique = 0;
  if (rank >= RARITY_BY_ID.legendaire.rank) pity.legendaire = 0;
  if (rank >= RARITY_BY_ID.mythique.rank) pity.mythique = 0;
  if (rank >= RARITY_BY_ID.divine.rank) pity.divine = 0;

  return chosen;
}

/**
 * Construit le pool de cartes tirables d'un portail (exclut toujours les jetons,
 * les fusions spéciales).
 */
export function getEligiblePool(catalog, portal) {
  return catalog.all.filter((c) => {
    if (c.kind === "token" || c.isSpecialSummon) return false;
    return portal.filter(c);
  });
}

function pickCardForRarity(pool, rarityId, rng) {
  const exact = pool.filter((c) => classifyCardRarity(c) === rarityId);
  if (exact.length > 0) return rng.pick(exact);
  // Un palier absent est promu au niveau disponible immédiatement supérieur.
  for(const tier of RARITIES.slice(RARITY_BY_ID[rarityId].rank+1)){
    const higher=pool.filter(c=>classifyCardRarity(c)===tier.id);
    if(higher.length)return rng.pick(higher);
  }
  throw Error("Portail incomplet : aucune carte admissible pour "+rarityId);
}

function rollCosmeticFinish(portal, rng) {
  if (portal.guaranteedCosmetic) {
    const r = rng.next();
    if (r < 0.22) return "infinity";
    if (r < 0.50) return "doree";
    if (r < 0.78) return "holographique";
    return "brillante";
  }
  const r = rng.next();
  if (r < 0.015) return "infinity";
  if (r < 0.05) return "doree";
  if (r < 0.12) return "brillante";
  return "classique";
}

/**
 * Exécute une invocation (x1 ou x10) de manière ATOMIQUE et IDEMPOTENTE :
 * - Vérifie les ressources / cooldown quotidien
 * - Déduit le coût AVANT l'animation
 * - Attribue les cartes, convertit les doublons excédentaires en Poussière d'Éther
 * - Enregistre le claimId pour empêcher toute duplication en cas de rafraîchissement
 */
export function performSummon(profile, catalog, {
  portalId = "classique",
  count = 1,
  seed = Date.now(),
  claimId = null,
  todayStr = new Date().toISOString().slice(0, 10)
} = {}) {
  const portal = getPortal(portalId);
  const pullsCount = count === 10 && portal.costMulti != null ? 10 : 1;

  // Idempotence : si ce claimId a déjà été traité, renvoie le résultat enregistré sans retirer de ressource
  if (claimId && profile.summonState?.processedClaims?.[claimId]) {
    return {
      ok: true,
      deduplicated: true,
      results: profile.summonState.processedClaims[claimId]
    };
  }

  // Vérification du coût
  if (portal.resource === "free_daily") {
    if (profile.summonState.lastDailyDate === todayStr) {
      return { ok: false, error: "Ton Invocation Quotidienne gratuite a déjà été réclamée aujourd'hui." };
    }
  } else {
    const cost = pullsCount === 10 ? portal.costMulti : portal.costSingle;
    const balance = Number(profile.resources?.[portal.resource] || 0);
    if (balance < cost) {
      const resName = RESOURCES_META[portal.resource]?.name || portal.resource;
      return { ok: false, error: `Ressources insuffisantes : ${cost} ${resName} requis (tu en possèdes ${balance}).` };
    }
    profile.resources[portal.resource] -= cost;
    recordResourceChange(profile, portal.resource, -cost, `Invocation (${portal.name} ×${pullsCount})`);
  }

  if (portal.resource === "free_daily") {
    profile.summonState.lastDailyDate = todayStr;
  }

  const pool = getEligiblePool(catalog, portal);
  const rng = createRng(seed);
  const results = [];
  let hasRareOrBetter = false;
  let totalDustGained = 0;

  for (let i = 0; i < pullsCount; i += 1) {
    const isLastOfMulti = pullsCount === 10 && i === 9 && !hasRareOrBetter;
    const rolled = rollRarityWithPity(profile.summonState.pity, portal, rng, {
      forceMinRarity: isLastOfMulti ? "rare" : null
    });


    const card = pickCardForRarity(pool, rolled, rng);
    const rarityId=classifyCardRarity(card);
    if(rarityId==="divine")profile.summonState.pity.divine=0;
    if(RARITY_BY_ID[rarityId].rank>=2)hasRareOrBetter=true;
    const actualRarity = RARITY_BY_ID[rarityId];
    const finish = rollCosmeticFinish(portal, rng);

    const prevCount = Number(profile.ownedCards[card.id] || 0);
    const isNew = prevCount === 0;
    let convertedDust = 0;

    if (prevCount < keepLimit(card)) {
      profile.ownedCards[card.id] = prevCount + 1;
    } else {
      convertedDust = actualRarity.dustValue;
      totalDustGained += convertedDust;
      profile.resources.poussiere += convertedDust;
    }

    // Enregistre la finition cosmétique si non classique
    if (finish !== "classique") {
      profile.cardFinishes[card.id] = profile.cardFinishes[card.id] || [];
      if (!profile.cardFinishes[card.id].includes(finish)) {
        profile.cardFinishes[card.id].push(finish);
      }
    }

    results.push({
      cardId: card.id,
      name: card.name,
      family: card.family,
      kind: card.kind,
      rarityId,
      rarityLabel: actualRarity.label,
      rarityColor: actualRarity.color,
      finish,
      isNew,
      convertedDust,
      newCount: profile.ownedCards[card.id]
    });
  }

  if (totalDustGained > 0) {
    recordResourceChange(profile, "poussiere", totalDustGained, "Conversion de doublons excédentaires");
  }

  profile.stats.summonsTotal = (profile.stats.summonsTotal || 0) + pullsCount;
  if (claimId) {
    profile.summonState.processedClaims = profile.summonState.processedClaims || {};
    profile.summonState.processedClaims[claimId] = results;
    const keys = Object.keys(profile.summonState.processedClaims);
    if (keys.length > 40) delete profile.summonState.processedClaims[keys[0]];
  }

  return {
    ok: true,
    deduplicated: false,
    portalId: portal.id,
    pullsCount,
    totalDustGained,
    results,
    pity: { ...profile.summonState.pity }
  };
}

/**
 * Fabrique directement une carte avec de la Poussière d'Éther (ou Fragments Divins pour Divine).
 */
export function craftCard(profile, catalog, cardId) {
  const card = catalog.get(cardId);
  if (!card || card.kind === "token" || card.isSpecialSummon) {
    return { ok: false, error: "Cette carte ne peut pas être fabriquée directement." };
  }
  const rarityId = classifyCardRarity(card);
  const rarity = RARITY_BY_ID[rarityId];
  const owned = Number(profile.ownedCards[card.id] || 0);
  if(profile.starterId&&!owned)return {ok:false,error:"Invoque cette carte avant de fabriquer des copies."};
  if (owned >= keepLimit(card)) {
    return { ok: false, error: `Tu possèdes déjà le maximum jouable (${keepLimit(card)}) de ${card.name}.` };
  }
  const cost = rarity.craftCost;
  if ((profile.resources.poussiere || 0) < cost) {
    return { ok: false, error: `Il te faut ${cost} Poussière d'Éther pour fabriquer ${card.name} (tu en as ${profile.resources.poussiere || 0}).` };
  }
  profile.resources.poussiere -= cost;
  profile.ownedCards[card.id] = owned + 1;
  recordResourceChange(profile, "poussiere", -cost, `Fabrication : ${card.name}`);
  return { ok: true, card, rarity, cost, newCount: profile.ownedCards[card.id] };
}

/**
 * Désenchante un exemplaire excédentaire ou non protégé en Poussière d'Éther.
 */
export function disenchantCard(profile, catalog, cardId) {
  const card = catalog.get(cardId);
  if (!card) return { ok: false, error: "Carte introuvable." };
  if (profile.protectedCards?.includes(cardId)) {
    return { ok: false, error: `${card.name} est protégée contre la conversion.` };
  }
  const owned = Number(profile.ownedCards[cardId] || 0);
  if(owned && owned<=starterFloor(profile,cardId))return {ok:false,error:'Exemplaire réservé à ton deck de départ.'};
  if (owned <= 0) return { ok: false, error: "Aucun exemplaire à convertir." };
  const rarity = RARITY_BY_ID[classifyCardRarity(card)];
  profile.ownedCards[cardId] = owned - 1;
  profile.resources.poussiere += rarity.dustValue;
  recordResourceChange(profile, "poussiere", rarity.dustValue, `Conversion : ${card.name}`);
  return { ok: true, dustGained: rarity.dustValue, newCount: profile.ownedCards[cardId] };
}

export function recordResourceChange(profile, resourceId, delta, reason) {
  profile.resourceHistory = profile.resourceHistory || [];
  profile.resourceHistory.unshift({
    date: new Date().toISOString(),
    resourceId,
    delta,
    reason
  });
  if (profile.resourceHistory.length > 60) profile.resourceHistory.pop();
}

export function nextPullRates(catalog,portal,pity){
  const pool=getEligiblePool(catalog,portal);
  const tiers=Object.fromEntries(RARITIES.map(r=>[r.id,0]));
  const probabilities=portal.customProbs?Object.values(portal.customProbs):RARITIES.map(r=>r.prob);
  let lower=0;
  for(const probability of probabilities){
    const sample=lower+probability/2;
    const rolled=rollRarityWithPity({...pity},portal,{next:()=>sample});
    const card=pickCardForRarity(pool,rolled,{pick:arr=>arr[0]});
    tiers[classifyCardRarity(card)]+=probability;
    lower+=probability;
  }
  const counts={};
  for(const card of pool){const id=classifyCardRarity(card);counts[id]=(counts[id]||0)+1}
  return {tiers,entries:pool.map(card=>{
    const id=classifyCardRarity(card);
    return {card,probability:tiers[id]/counts[id]};
  }).sort((a,b)=>a.card.name.localeCompare(b.card.name,"fr"))};
}
