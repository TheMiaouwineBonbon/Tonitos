import {recordHeritage} from "./heritage.mjs";
import {pactReward} from "../engine/pact.mjs";
// ============================================================================
// Spellaho : INFINITY — Profils, Économie (5 Ressources), Collection,
//                       Migration v1, Classement, Missions & Replays
// ============================================================================

import { createDefaultPityState, recordResourceChange } from "../engine/summoning.mjs";

const PROFILE_KEY = "spellaho_infinity_profile_v2";
const LEGACY_V1_ACCOUNTS_KEY = "spellaho-accounts-v1";
const LEGACY_V1_ACTIVE_KEY = "spellaho-active-account-v1";
const EXPEDITION_SAVE_KEY = "spellaho_infinity_expedition_save";

export const RANK_TIERS = Object.freeze([
  { id: "apprenti",   name: "Apprenti",   minMmr: 0,    icon: "../Images/Grade/Niveau Débutant.webp" },
  { id: "invocateur", name: "Invocateur", minMmr: 1000, icon: "../Images/Grade/Niveau Bronze.webp" },
  { id: "mage",       name: "Mage",       minMmr: 1200, icon: "../Images/Grade/Niveau Silver.webp" },
  { id: "archimage",  name: "Archimage",  minMmr: 1450, icon: "../Images/Grade/Niveau Or.webp" },
  { id: "gardien",    name: "Gardien",    minMmr: 1700, icon: "../Images/Grade/Niveau Platine.webp" },
  { id: "legende",    name: "Légende",    minMmr: 1950, icon: "../Images/Grade/Niveau Emeraude.webp" },
  { id: "ascendant",  name: "Ascendant",  minMmr: 2200, icon: "../Images/Grade/Niveau Diamant.webp" },
  { id: "divinite",   name: "Divinité",   minMmr: 2500, icon: "../Images/Grade/Niveau Master.webp" }
]);

export const DEFAULT_MISSIONS = Object.freeze([
  { id: "m_first_win",  category: "Permanente", title: "Premier Triomphe",       desc: "Remporter 1 duel dans n'importe quel mode.", target: 1, rewardXp: 120, rewardSceaux: 3, rewardOr: 150, rewardTitle: "Éveillé d'Aetheria", statKey: "wins" },
  { id: "m_summon3",    category: "Quotidienne",title: "Appel du Sanctuaire",    desc: "Effectuer 3 invocations dans le Sanctuaire.", target: 3, rewardXp: 140, rewardSceaux: 2, rewardOr: 100, rewardTitle: "Invocateur Primordial", statKey: "summonsTotal" },
  { id: "m_fusion",     category: "Permanente", title: "Alchimiste des Âmes",    desc: "Découvrir et invoquer 1 Fusion en combat.",  target: 1, rewardXp: 200, rewardSceaux: 3, rewardOr: 200, rewardTitle: "Tisseur de Fusions", statKey: "fusions" },
  { id: "m_evolution",  category: "Hebdomadaire",title: "Métamorphose Héroïque", desc: "Faire évoluer 2 créatures par hauts faits.", target: 2, rewardXp: 180, rewardSceaux: 2, rewardOr: 180, rewardTitle: "Guide d'Évolution", statKey: "evolutions" },
  { id: "m_ascension",  category: "Permanente", title: "Voix des Dieux",         desc: "Atteindre le Stade IV d'Ascension Divine.",  target: 1, rewardXp: 250, rewardSceaux: 5, rewardOr: 250, rewardTitle: "Héraut Divin", statKey: "ascensions" },
  { id: "m_resurrect",  category: "Hebdomadaire",title: "Maître de la Renaissance", desc: "Déclencher 3 résurrections du cimetière.", target: 3, rewardXp: 180, rewardSceaux: 2, rewardOr: 160, rewardTitle: "Nécromant d'Aetheria", statKey: "resurrections" },
  { id: "m_clutch",     category: "Secrète",    title: "Dernier Souffle",        desc: "Gagner une partie avec 5 PV ou moins.",      target: 1, rewardXp: 300, rewardSceaux: 5, rewardOr: 300, rewardTitle: "Indomptable", statKey: "clutchWins" },
  { id: "m_expedition", category: "Permanente", title: "Gardien d'Aetheria",     desc: "Terminer une Expédition roguelite.",         target: 1, rewardXp: 350, rewardSceaux: 6, rewardOr: 400, rewardTitle: "Conquérant du Voile", statKey: "expeditionClears" }
]);

export function createDefaultProfile(mode = "local", name = "Invocateur") {
  return {
    schemaVersion: 3,
    accountType: mode, // guest | local | online
    migratedFromV1: false,
    name,
    title: "Apprenti du Portail",
    avatar: "../infinity/art27/marinehote.webp",
    cardBack: "../Images/Tapis de Jeu/Carte Dos.webp",
    favoriteDeity: "aldia",
    xp: 0,
    mmr: 950,
    resources: {
      or: 500,
      sceaux: 15,        // Permet dès le lancement une Multi x10 + 5 simples pour découvrir le Sanctuaire !
      cristaux: 6,       // Permet 2 essais sur le Portail INFINITY
      poussiere: 300,    // Permet de tester la Forge d'Éther immédiatement
      fragments: 5       // Permet 1 Invocation Divine découverte
    },
    resourceHistory: [
      { date: new Date().toISOString(), resourceId: "sceaux", delta: 15, reason: "Dotation de bienvenue d'Aetheria" }
    ],
    ownedCards: {},      // cardId -> count (exemplaires acquis)
    cardFinishes: {},    // cardId -> ["brillante", "doree", "infinity", ...]
    protectedCards: [],
    summonState: {
      pity: createDefaultPityState(),
      lastDailyDate: null,
      processedClaims: {}
    },
    campaignProgress: {
      completedChapters: []
    },
    energyXp: { Blanc: 0, Bleu: 0, Noir: 0, Rouge: 0, Vert: 0 },
    deckMastery: {},
    cardUsageStats: {},
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      currentStreak: 0,
      bestStreak: 0,
      fusions: 0,
      evolutions: 0,
      ascensions: 0,
      resurrections: 0,
      clutchWins: 0,
      expeditionClears: 0,
      summonsTotal: 0,
      puzzlesSolved: []
    },
    favorites: [],
    customDecks: [],
    customPuzzles: [],
    discoveredFusions: [],
    unlockedTitles: ["Apprenti du Portail"],
    claimedMissions: [],
    matchHistory: [],
    savedReplays: [],
    settings: {
      masterVolume: 0.8,
      musicVolume: 0.35,
      sfxVolume: 0.65,
      ambienceVolume: 0.4,
      muted: false,
      colorblind: false,
      highContrast: false,
      reducedMotion: false,
      reducedFlash: false,
      animSpeed: 1,
      fontScale: 1,
      graphicsQuality: "auto", // eco | standard | high | ultra | auto
      vibration: true,
      skipIntro: false,
      confirmIrreversible: true
    }
  };
}


/**
 * Migre automatiquement un ancien profil Spellaho v1 (`spellaho-accounts-v1`)
 * sans rien effacer de la sauvegarde v1 originale !
 */
export function migrateLegacyV1Profile(profile) {
  if (!profile || profile.migratedFromV1) return false;
  try {
    const raw = globalThis.localStorage?.getItem(LEGACY_V1_ACCOUNTS_KEY);
    if (!raw) return false;
    const accounts = JSON.parse(raw);
    if (!Array.isArray(accounts) || accounts.length === 0) return false;
    const activeId = globalThis.localStorage?.getItem(LEGACY_V1_ACTIVE_KEY);
    const v1 = accounts.find((a) => a.id === activeId) || accounts[0];
    if (!v1) return false;

    if (profile.name === "Invocateur" && v1.name) profile.name = v1.name;
    profile.xp = Math.max(profile.xp, Number(v1.xp || 0));
    profile.stats.wins = Math.max(profile.stats.wins, Number(v1.wins || 0));
    profile.stats.losses = Math.max(profile.stats.losses, Number(v1.losses || 0));
    profile.stats.gamesPlayed = Math.max(profile.stats.gamesPlayed, Number(v1.matches || 0));
    profile.resources.sceaux += 5;
    profile.resources.or += 300;
    recordResourceChange(profile, "sceaux", 5, "Bonus de fidélité — Migration profil Spellaho v1");
    profile.migratedFromV1 = true;
    saveProfile(profile);
    return true;
  } catch {
    return false;
  }
}

export function getLevelFromXp(xp) {
  const n = Math.max(0, Number(xp || 0));
  const level = Math.floor(Math.sqrt(n / 80)) + 1;
  const currentFloor = (level - 1) * (level - 1) * 80;
  const nextFloor = level * level * 80;
  return {
    level,
    xp: n,
    progressPct: Math.min(100, Math.round(((n - currentFloor) / Math.max(1, nextFloor - currentFloor)) * 100)),
    nextLevelXp: nextFloor
  };
}

export function getRankFromMmr(mmr) {
  const value = Math.max(0, Number(mmr || 0));
  let tier = RANK_TIERS[0];
  let tierIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (value >= RANK_TIERS[i].minMmr) {
      tier = RANK_TIERS[i];
      tierIdx = i;
    }
  }
  const nextTier = RANK_TIERS[tierIdx + 1];
  let division = "";
  if (nextTier && tier.id !== "ascendant" && tier.id !== "divinite") {
    const span = nextTier.minMmr - tier.minMmr;
    const rel = (value - tier.minMmr) / Math.max(1, span);
    division = rel >= 0.66 ? " I" : rel >= 0.33 ? " II" : " III";
  }
  return { ...tier, mmr: value, label: `${tier.name}${division}` };
}

let blocked=false;
function storageWarning(){globalThis.dispatchEvent?.(new Event("spellaho-storage-error"))}
export function loadProfile() {
  try {
    const raw = globalThis.localStorage?.getItem(PROFILE_KEY);
    if (!raw) {
      const fresh = createDefaultProfile("local", "Invocateur");
      migrateLegacyV1Profile(fresh);
      return fresh;
    }
    let parsed;
    try{parsed=JSON.parse(raw)}catch{parsed=JSON.parse(globalThis.localStorage.getItem(PROFILE_KEY+".previous")); if(!parsed)throw Error();queueMicrotask(storageWarning)}
    const base = createDefaultProfile(parsed.accountType || "local", parsed.name || "Invocateur");
    const merged = {
      ...base,
      ...parsed,
      resources: { ...base.resources, ...(parsed.resources || {}) },
      summonState: {
        ...base.summonState,
        ...(parsed.summonState || {}),
        pity: { ...base.summonState.pity, ...(parsed.summonState?.pity || {}) }
      },
      campaignProgress: { ...base.campaignProgress, ...(parsed.campaignProgress || {}) },
      energyXp: { ...base.energyXp, ...(parsed.energyXp || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) }
    };
    migrateLegacyV1Profile(merged);
    return merged;
  } catch {
    blocked=true;queueMicrotask(storageWarning);
    return createDefaultProfile("local", "Invocateur");
  }
}

export function saveProfile(profile) {
  if (!profile || profile.accountType === "guest") return;
  try {
    if(blocked)throw Error("Profil illisible");
    const db=globalThis.localStorage;
    if(!db)return false;
    const next=JSON.stringify(profile),prior=db.getItem(PROFILE_KEY);
    if(prior===next)return true;
    if(prior)try{JSON.parse(prior);db.setItem(PROFILE_KEY+".previous",prior)}catch{}
    try{db.setItem(PROFILE_KEY,next)}catch(e){
      if(e.name!=="QuotaExceededError")throw e;
      db.removeItem(PROFILE_KEY+".previous");db.setItem(PROFILE_KEY,next);
    }
    return true;
  } catch {storageWarning();return false}
}

export function saveExpeditionRun(run) {
  try {
    if (!run) globalThis.localStorage?.removeItem(EXPEDITION_SAVE_KEY);
    else globalThis.localStorage?.setItem(EXPEDITION_SAVE_KEY, JSON.stringify(run));
  } catch { /* ignore */ }
}

export function loadExpeditionRun() {
  try {
    const raw = globalThis.localStorage?.getItem(EXPEDITION_SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function exportProfileJson(profile) {
  return JSON.stringify(profile, null, 2);
}

export function importProfileJson(jsonText) {
  const parsed = JSON.parse(String(jsonText || ""));
  if (!parsed || typeof parsed !== "object" || !parsed.stats) {
    throw new Error("Fichier de sauvegarde Spellaho INFINITY invalide.");
  }
  const base = createDefaultProfile("local", parsed.name || "Invocateur");
  const merged = {
    ...base,
    ...parsed,
    accountType: "local",
    resources: { ...base.resources, ...(parsed.resources || {}) },
    summonState: {
      ...base.summonState,
      ...(parsed.summonState || {}),
      pity: { ...base.summonState.pity, ...(parsed.summonState?.pity || {}) }
    },
    campaignProgress: { ...base.campaignProgress, ...(parsed.campaignProgress || {}) },
    energyXp: { ...base.energyXp, ...(parsed.energyXp || {}) },
    stats: { ...base.stats, ...(parsed.stats || {}) },
    settings: { ...base.settings, ...(parsed.settings || {}) }
  };
  saveProfile(merged);
  return merged;
}

/**
 * Enregistre la fin d'une partie, attribue XP, MMR, Or, Sceaux, Fragments,
 * sauvegarde le Replay déterministe et vérifie les Missions !
 */
export function recordMatchOutcome(profile, matchState, playerSide = "player", initOptionsForReplay = null, persist=true) {
  if(matchState.matchId && profile.matchHistory.some(m=>m.matchId===matchState.matchId)){
    return {xpGain:0,goldGain:0,sealsGain:0,fragmentsGain:0,mmrDelta:0,newlyCompleted:[],duplicate:true};
  }
  const side = matchState.sides[playerSide];
  const opp = matchState.sides[playerSide === "player" ? "opponent" : "player"];
  const won = matchState.winner === playerSide;

  recordHeritage(profile,side,won);
  profile.stats.gamesPlayed += 1;
  if (won) {
    profile.stats.wins += 1;
    profile.stats.currentStreak += 1;
    profile.stats.bestStreak = Math.max(profile.stats.bestStreak, profile.stats.currentStreak);
    if (side.life > 0 && side.life <= 5) profile.stats.clutchWins += 1;
  } else {
    profile.stats.losses += 1;
    profile.stats.currentStreak = 0;
  }

  profile.stats.fusions += side.stats?.fusions || 0;
  profile.stats.evolutions += side.stats?.evolutions || 0;
  profile.stats.resurrections += side.stats?.resurrections || 0;
  if (side.deity?.ascended) profile.stats.ascensions += 1;

  for (const fId of side.discoveredFusions || []) {
    if (!profile.discoveredFusions.includes(fId)) profile.discoveredFusions.push(fId);
  }

  const pact = won ? pactReward(profile,side) : null;
  const xpGain = (pact?.xp || 0) + (won ? 110 : 45) + Math.min(60, matchState.turn * 6) + (side.stats?.fusions || 0) * 35;
  const goldGain = won ? 85 : 30;
  const sealsGain = won ? (pact ? 3 : 1) : 0;
  const fragmentsGain = won && matchState.mode === "raid" ? 3 : 0;

  profile.xp += xpGain;
  profile.resources.or += goldGain;
  recordResourceChange(profile, "or", goldGain, `${won ? "Victoire" : "Participation"} (${matchState.mode})`);
  if (sealsGain > 0) {
    profile.resources.sceaux += sealsGain;
    recordResourceChange(profile, "sceaux", sealsGain, `Victoire en ${matchState.mode}`);
  }
  if (fragmentsGain > 0) {
    profile.resources.fragments += fragmentsGain;
    recordResourceChange(profile, "fragments", fragmentsGain, "Triomphe en Raid Divin");
  }

  for (const color of side.colors || []) {
    if (profile.energyXp[color] !== undefined) {
      profile.energyXp[color] += Math.round(xpGain / Math.max(1, side.colors.length));
    }
  }

  const deckKey = side.deckId || "custom";
  profile.deckMastery[deckKey] = (profile.deckMastery[deckKey] || 0) + (won ? 25 : 10);

  let mmrDelta = 0;
  if (["ai", "online", "duel", "daily", "raid"].includes(matchState.mode)) {
    mmrDelta = won ? 28 : -16;
    profile.mmr = Math.max(500, profile.mmr + mmrDelta);
  }

  profile.matchHistory.unshift({
    matchId:matchState.matchId,
    date: new Date().toISOString(),
    mode: matchState.mode,
    deckName: side.deckName,
    opponentName: opp.name,
    won,
    turns: matchState.turn,
    xpGain,
    goldGain,
    sealsGain,
    mmrDelta
  });
  if (profile.matchHistory.length > 30) profile.matchHistory.pop();

  // Archive le replay déterministe (pour les modes locaux où la graine est connue)
  if (initOptionsForReplay && Array.isArray(matchState.history) && matchState.history.length > 0) {
    profile.savedReplays = profile.savedReplays || [];
    profile.savedReplays.unshift({
      id: `rep_${Date.now()}`,
      engineVersion: "2.7.0",
      date: new Date().toISOString(),
      title: `${side.deckName} vs ${opp.name}`,
      mode: matchState.mode,
      won,
      turns: matchState.turn,
      actionsCount: matchState.history.length,
      initOptions: {...initOptionsForReplay,initiativeVersion:matchState.initiativeVersion??1, awakeningVersion:matchState.awakeningVersion??1},
      history: matchState.history
    });
    if (profile.savedReplays.length > 15) profile.savedReplays.pop();
  }

  const newlyCompleted = checkAndClaimMissions(profile);
  if(persist)saveProfile(profile);
  return { pact, xpGain, goldGain, sealsGain, fragmentsGain, mmrDelta, newlyCompleted };
}

export function checkAndClaimMissions(profile) {
  const newlyCompleted = [];
  for (const m of DEFAULT_MISSIONS) {
    if (profile.claimedMissions.includes(m.id)) continue;
    const progress = Number(profile.stats[m.statKey] || 0);
    if (progress >= m.target) {
      profile.claimedMissions.push(m.id);
      profile.xp += m.rewardXp;
      if (m.rewardSceaux) {
        profile.resources.sceaux += m.rewardSceaux;
        recordResourceChange(profile, "sceaux", m.rewardSceaux, `Mission : ${m.title}`);
      }
      if (m.rewardOr) {
        profile.resources.or += m.rewardOr;
        recordResourceChange(profile, "or", m.rewardOr, `Mission : ${m.title}`);
      }
      if (m.rewardTitle && !profile.unlockedTitles.includes(m.rewardTitle)) {
        profile.unlockedTitles.push(m.rewardTitle);
      }
      newlyCompleted.push(m);
    }
  }
  return newlyCompleted;
}
