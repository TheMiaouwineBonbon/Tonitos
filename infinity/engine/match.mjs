import {drawInitialHandSmart} from "./opening.mjs";
// ============================================================================
// Spellaho : INFINITY — Moteur de Partie Pur & Autoritaire
// ----------------------------------------------------------------------------
// Zéro DOM, zéro Math.random(), 100 % déterministe.
// - Utilisé côté serveur pour valider chaque action et projeter un état
//   strictement filtré par Brouillard de Guerre (aucune fuite de main/pioche).
// - Utilisé côté client pour les modes solo, IA, puzzles, expédition et tests.
// ============================================================================

import { createRng } from "./random.mjs";
import {
  availableManaSummary,
  canPayCard,
  manaRequirements,
  planPayment
} from "./mana.mjs";
import {
  canUnitAttack,
  findStrongestUnit,
  findWeakestUnit,
  legalAttackTargets,
  resolveUnitAttack,
  unitHasKeyword
} from "./combat.mjs";
import {
  CREATURE_ETB_EFFECTS,
  SPELL_EFFECTS
} from "./effects.mjs";
import {
  ASCENSION_THRESHOLDS,
  createDeityState,
  defaultDeityForColors,
  getDeity,
  stageForPoints
} from "./deities.mjs";
import {
  FUSION_RECIPES,
  DAEMON_CHAIN,
  applyBranchEvolution,
  canUnitEvolve,
  findAvailableFusions
} from "./evolutions.mjs";
import {
  getAetheriaEvent,
  pickNextAetheriaEvent
} from "./events.mjs";
import { expandDeckCards, getOfficialDeck } from "./decks.mjs";

export const STARTING_LIFE = 20;
export const STARTING_HAND_SIZE = 7;
export const MAX_HAND_SIZE = 10;
export const MAX_BOARD_SIZE = 8;

function cloneDeep(value) {
  if(value===null || typeof value!=="object")return value;
  if(Array.isArray(value))return value.map(cloneDeep);
  const copy={...value};
  for(const key of Object.keys(copy)){
    if(typeof copy[key]==="object")copy[key]=cloneDeep(copy[key]);
  }
  return copy;
}

function nextUid(state, prefix = "c") {
  state.uidCounter = (state.uidCounter || 0) + 1;
  return `${prefix}_${state.uidCounter}`;
}

export function instantiateCard(state, def, ownerSide, opts = {}) {
  const isUnit = def.kind === "creature" || def.kind === "token";
  return {
    uid: nextUid(state, opts.isToken ? "tok" : "c"),
    id: def.id,
    name: def.name,
    subtitle: def.subtitle || "",
    family: def.family || "Incolore",
    kind: def.kind,
    type: def.type || "",
    cost: Number(def.cost || 0),
    manaCost: def.manaCost ? { ...def.manaCost } : null,
    manaProduction: def.manaProduction ? cloneDeep(def.manaProduction) : null,
    entersTapped: Boolean(def.entersTapped),
    attack: isUnit ? Number(def.attack || 0) : 0,
    baseAttack: isUnit ? Number(def.attack || 0) : 0,
    life: isUnit ? Number(def.life || 0) : 0,
    maxLife: isUnit ? Number(def.life || 0) : 0,
    baseLife: isUnit ? Number(def.life || 0) : 0,
    keywords: Array.isArray(def.keywords) ? [...def.keywords] : [],
    abilityName: def.abilityName || "",
    abilityText: def.abilityText || "",
    flavor: def.flavor || "",
    image: def.imageResolved || def.image || "",
    rarity: def.rarity || "Commune",
    faction: def.faction || "Aetheria",
    owner: ownerSide,
    isToken: Boolean(opts.isToken || def.kind === "token"),
    tapped: false,
    frozenTurns: 0,
    summoningSick: true,
    attackedThisTurn: false,
    turnsAlive: 0,
    kills: 0,
    evolved: null,
    evolvedTitle: "",
    buffs: []
  };
}

function createSideState(sideName, config, deckDefs, state, rng) {
  const deckInstances = rng.shuffle(deckDefs.map((def) => instantiateCard(state, def, sideName)));
  const deityId = config.deityId || defaultDeityForColors(config.colors || []);
  return {
    side: sideName,
    name: config.name || (sideName === "player" ? "Invocateur" : "Adversaire"),
    avatar: config.avatar || "../infinity/art27/marinehote.webp",
    deckId: config.deckId || "blanc-vert",
    deckName: config.deckName || "Deck",
    colors: [...(config.colors || [])],
    life: Number(config.startingLife || STARTING_LIFE),
    maxLife: Number(config.startingLife || STARTING_LIFE),
    deck: deckInstances,
    hand: [],
    lands: [],
    board: [],
    graveyard: [],
    exile: [],
    delayedReturns: [], // ex: Daemon résurrection après 2 tours
    deity: createDeityState(deityId),
    landsPlayedThisTurn: 0,
    creaturesPlayedThisTurn: 0,
    heroDamageTakenThisTurn: 0,
    bonusMana: 0,
    costModifierSpells: 0,
    relics: [...(config.relics || [])],
    discoveredFusions: [],
    stats: {
      damageDealt: 0,
      healed: 0,
      creaturesPlayed: 0,
      spellsCast: 0,
      kills: 0,
      resurrections: 0,
      fusions: 0,
      evolutions: 0
    }
  };
}

/**
 * Crée une nouvelle partie entièrement déterministe à partir d'une graine.
 */
import {classifyCardRarity} from './summoning.mjs';
function generateOpaqueMatchId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `inf_${globalThis.crypto.randomUUID().slice(0, 12)}`;
  }
  return `inf_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function createMatch(options, catalog) {
  const seed = options.seed ?? 20260907;
  const rng = createRng(seed);

  const pSpec = options.playerDeckSpec || getOfficialDeck(options.playerDeckId || "blanc-vert");
  const oSpec = options.opponentDeckSpec || getOfficialDeck(options.opponentDeckId || "rouge-noir");

  const pDefs = options.playerCards || expandDeckCards(pSpec, catalog);
  const oDefs = options.opponentCards || expandDeckCards(oSpec, catalog);

  const state = {
    awakeningVersion: options.awakeningVersion===1?1:2,
    matchId: options.matchId || generateOpaqueMatchId(),
    mode: options.mode || "duel", // duel | ai | local | online | puzzle | daily | raid | expedition | tutorial
    seed,
    version: 1,
    turn: 1,
    currentTurn: options.firstPlayer || "player",
    phase: "main", // main | over
    winner: null,
    winReason: "",
    uidCounter: 0,
    rngSnapshot: null,
    enableEvents: Boolean(options.enableEvents),
    aetheriaEvent: {
      upcomingId: null,
      activeId: null,
      countdown: 0
    },
    raidBoss: options.raidBoss ? cloneDeep(options.raidBoss) : null,
    turnLimit: options.turnLimit || null,
    sides: {},
    history: [],
    log: [],
    lastEvents: [],
    dominantEnergy: "neutral"
  };

  state.sides.player = createSideState("player", {
    name: options.playerName || "Invocateur",
    avatar: options.playerAvatar,
    deckId: pSpec.id || "custom",
    deckName: pSpec.name || "Deck Joueur",
    colors: pSpec.colors || [],
    deityId: options.playerDeityId || pSpec.deityId,
    startingLife: options.playerLife || STARTING_LIFE,
    relics: options.playerRelics || []
  }, pDefs, state, rng);

  state.sides.opponent = createSideState("opponent", {
    name: options.opponentName || "Adversaire",
    avatar: options.opponentAvatar,
    deckId: oSpec.id || "custom",
    deckName: oSpec.name || "Deck Adversaire",
    colors: oSpec.colors || [],
    deityId: options.opponentDeityId || oSpec.deityId,
    startingLife: options.opponentLife || STARTING_LIFE,
    relics: options.opponentRelics || []
  }, oDefs, state, rng);

  state.initiativeVersion=options.initiativeVersion??2;
  // Pioche initiale (7 cartes chacun) avec garde-fou anti-main sans terrain (mulligan auto doux)
  for (const sideName of ["player", "opponent"]) {
    const side = state.sides[sideName];
    if (options.skipInitialDraw) continue;
    const handCount = options.initialHandSize ?? STARTING_HAND_SIZE;
    drawInitialHandSmart(side, handCount, rng);
    side.canRedraw=["ai","local","duel","online"].includes(state.mode) && options.initialHandSize==null && !options.turnLimit;
  }

  if(state.initiativeVersion===2 && ['duel','local','ai','online'].includes(state.mode) &&
     options.playerLife==null && options.opponentLife==null && !options.skipInitialDraw && options.initialHandSize==null){
    const second=state.sides[oppositeSide(state.currentTurn)];
    if(second.deck.length){
      second.hand.push(second.deck.shift());
      pushLog(state,second.name+" commence en second avec une carte supplémentaire.");
    }
  }

  // Reliques d'expédition de début de partie
  applyStartRelics(state, catalog);

  // Annonce du premier événement d'Aetheria si activé
  if (state.enableEvents) {
    const nextEvt = pickNextAetheriaEvent(rng);
    state.aetheriaEvent = { upcomingId: nextEvt.id, activeId: null, countdown: 2 };
    pushLog(state, `${nextEvt.icon} Présage d'Aetheria : ${nextEvt.name} se prépare (${nextEvt.telegraph})`);
  }

  state.rngSnapshot = rng.snapshot();
  state.dominantEnergy = computeDominantEnergy(state);
  pushLog(state, `⚔️ La bataille commence ! ${state.sides[state.currentTurn].name} joue en premier.`);
  return state;
}


function applyStartRelics(state, catalog) {
  for (const sideName of ["player", "opponent"]) {
    const side = state.sides[sideName];
    for (const relicId of side.relics || []) {
      if (relicId === "coeur-aldia") {
        side.life += 5;
        side.maxLife += 5;
      } else if (relicId === "prisme-aetheria") {
        const landDef = catalog.get("royaume-celeste");
        if (landDef) {
          const inst = instantiateCard(state, landDef, sideName);
          inst.tapped = false;
          side.lands.push(inst);
        }
      } else if (relicId === "grimoire-claudia") {
        const c = side.deck.shift();
        if (c) side.hand.push(c);
      } else if (relicId === "sceau-ascension") {
        side.deity.points += 3;
        side.deity.stage = stageForPoints(side.deity.points);
      }
    }
  }
}

function pushLog(state, text) {
  state.log.push({ turn: state.turn, text });
  if (state.log.length > 300) state.log.shift();
}

export function oppositeSide(sideName) {
  return sideName === "player" ? "opponent" : "player";
}

export function computeDominantEnergy(state) {
  const counts = { light: 0, water: 0, dark: 0, fire: 0, earth: 0 };
  const map = { Blanc: "light", Bleu: "water", Noir: "dark", Rouge: "fire", Vert: "earth" };

  for (const sideName of ["player", "opponent"]) {
    const side = state.sides[sideName];
    // Une divinité en stade III ou IV impose son aura sur l'autel !
    if (side.deity.stage >= 3) {
      const d = getDeity(side.deity.id);
      if (d?.themeKey && counts[d.themeKey] !== undefined) {
        counts[d.themeKey] += side.deity.stage >= 4 ? 10 : 5;
      }
    }
    for (const u of side.board) {
      const k = map[u.family];
      if (k) counts[k] += 2;
    }
    for (const l of side.lands) {
      const k = map[l.family];
      if (k) counts[k] += 1;
    }
  }

  let best = "neutral";
  let bestVal = 2;
  for (const [key, val] of Object.entries(counts)) {
    if (val > bestVal) {
      bestVal = val;
      best = key;
    }
  }
  return best;
}

/**
 * Calcule le modificateur de coût applicable à une carte (ex: Manifestation d'Umi).
 */
export function getCardCostModifier(side, card) {
  let genericDelta = 0;
  if (/artefact/i.test(card.type) && !side.artifactPlayed && side.board.some(u=>u.id==="robot-antique-mage") && networkActive(side)) genericDelta--;
  if (card.kind === "spell") {
    if (side.deity.id === "umi" && side.deity.stage >= 3) {
      genericDelta -= 1;
    }
    genericDelta += side.costModifierSpells || 0;
  }
  if (side.relics?.includes("anneau-celerite") && card.kind === "creature" && card.cost >= 4) {
    genericDelta -= 1;
  }
  return { genericDelta };
}

function buildContext(state, actorSideName, catalog, rng, events) {
  const actor = state.sides[actorSideName];
  const enemy = state.sides[oppositeSide(actorSideName)];

  const emit = (type, payload = {}) => {
    events.push({ type, ...payload });
    const hero=state.sides[payload.side]?.name;
    if(type==='heal'||type==='damage_hero')pushLog(state,(payload.source||'Effet')+' · '+hero+' '+(type==='heal'?'+':'−')+payload.amount+' PV');
    if(type==='death')pushLog(state,'† '+payload.name+' tombe au combat.');
    if(type==='summon')pushLog(state,hero+' invoque '+payload.name+'.');
  };

  const addAscension = (side, amount, reason = "") => {
    if (amount <= 0 || side.deity.ascended) return;
    const prevStage = side.deity.stage;
    side.deity.points = Math.min(ASCENSION_THRESHOLDS.ASCENSION, side.deity.points + amount);
    side.deity.stage = stageForPoints(side.deity.points);
    emit("ascension_gain", { side: side.side, deityId: side.deity.id, amount, points: side.deity.points, stage: side.deity.stage, reason });

    if (side.deity.stage > prevStage) {
      const def = getDeity(side.deity.id);
      const stageDef = def.stages[side.deity.stage - 1];
      emit("deity_stage_up", { side: side.side, deityId: def.id, stage: side.deity.stage, stageName: stageDef?.name });
      pushLog(state, `🌟 ${side.name} atteint le Stade ${side.deity.stage} avec ${def.name} : ${stageDef?.name} !`);

      // Stade IV — Ascension : Invocation directe de la Divinité !
      if (side.deity.stage >= 4 && !side.deity.ascended) {
        side.deity.ascended = true;
        const deityCard = catalog.get(def.cardId);
        if (deityCard && side.board.length < MAX_BOARD_SIZE) {
          const unit = instantiateCard(state, deityCard, side.side);
          unit.summoningSick = !unitHasKeyword(unit, "Célérité");
          side.board.push(unit);
          emit("deity_ascension", { side: side.side, deityId: def.id, unitUid: unit.uid, name: unit.name });
          pushLog(state, `⚡ ASCENSION DIVINE ! ${unit.name} descend sur le champ de bataille pour ${side.name} !`);
          const etb = CREATURE_ETB_EFFECTS[unit.id];
          if (etb) {
            const subCtx = buildContext(state, side.side, catalog, rng, events);
            etb(subCtx, unit, null);
          }
        }
      }
    }
  };

  const damageHero = (targetSide, amount, source = "") => {
    const dmg = Math.max(0, Math.trunc(Number(amount || 0)));
    if (dmg <= 0) return;
    targetSide.life -= dmg;
    targetSide.heroDamageTakenThisTurn += dmg;
    const attackerSide = state.sides[oppositeSide(targetSide.side)];
    if (attackerSide.side !== targetSide.side) {
      attackerSide.stats.damageDealt += dmg;
    }
    emit("damage_hero", { side: targetSide.side, amount: dmg, source });

    // Éveil Ulgod quand on inflige des dégâts directs au héros adverse
    if (targetSide.side !== actor.side && actor.deity.id === "ulgod") {
      addAscension(actor, dmg >= 3 ? 2 : 1, source);
    }
    // Éveil Bhaal sur pacte (auto-dégât)
    if (targetSide.side === actor.side && actor.deity.id === "bhaal") {
      addAscension(actor, 1, source);
    }
    // Contre-jeu Ascension : >= 4 dégâts infligés au héros en un tour brise 1 pt d'Ascension adverse
    if (targetSide.heroDamageTakenThisTurn >= 4 && targetSide.deity.points > 0 && !targetSide.deity.ascended) {
      targetSide.deity.points = Math.max(0, targetSide.deity.points - 1);
      targetSide.deity.stage = stageForPoints(targetSide.deity.points);
      targetSide.heroDamageTakenThisTurn -= 4;
      emit("ascension_disrupt", { side: targetSide.side, amount: 1, source: "Pression héroïque" });
      pushLog(state, `💥 L'assaut brise 1 pt d'Ascension de ${targetSide.name} !`);
    }
  };

  const healHero = (targetSide, amount, source = "") => {
    const heal = Math.max(0, Math.trunc(Number(amount || 0)));
    if (heal <= 0) return;
    targetSide.life += heal;
    targetSide.stats.healed += heal;
    emit("heal", { side: targetSide.side, amount: heal, source });
    if (targetSide.deity.id === "aldia") {
      addAscension(targetSide, heal >= 3 ? 2 : 1, source);
    }
  };

  const drawCards = (targetSide, amount, source = "") => {
    const count = Math.max(0, Math.trunc(Number(amount || 0)));
    for (let i = 0; i < count; i += 1) {
      const card = targetSide.deck.shift();
      if (card) {
        if (targetSide.hand.length < MAX_HAND_SIZE) {
          targetSide.hand.push(card);
          emit("draw", { side: targetSide.side, source });
        } else {
          targetSide.graveyard.push(card);
          emit("overdraw", { side: targetSide.side, cardName: card.name });
        }
      } else {
        targetSide.life -= 1;
        emit("fatigue", { side: targetSide.side, damage: 1 });
        pushLog(state, `⚠️ Bibliothèque vide : ${targetSide.name} subit 1 dégât de fatigue.`);
      }
    }
    if (count > 0 && targetSide.deity.id === "umi" && (state.awakeningVersion===1 || source!=="Début de tour")) {
      addAscension(targetSide, 1, source || "Pioche");
    }
  };

  const summonToken = (targetSide, tokenId, source = "") => {
    if (targetSide.board.length >= MAX_BOARD_SIZE) return null;
    const def = catalog.get(tokenId);
    if (!def) return null;
    const unit = instantiateCard(state, def, targetSide.side, { isToken: true });
    applyDeityManifestationOnSummon(state, targetSide, unit);
    targetSide.board.push(unit);
    emit("summon", { side: targetSide.side, unitUid: unit.uid, name: unit.name, source, isToken: true });
    if(state.awakeningVersion===1 && targetSide.deity.id==="rena")addAscension(targetSide,1,source);
    return unit;
  };

  function definitionOf(unit) {
    const def=catalog.get(unit.id);
    if(def)return def;
    const fusion=FUSION_RECIPES.find(r=>r.customResult?.id===unit.id)?.customResult;
    return fusion ? {...fusion,kind:'creature',imageResolved:fusion.image} : {...unit,attack:unit.baseAttack,life:unit.baseLife};
  }
  const summonCardAsToken = (targetSide, cardId, source = "") => {
    if (targetSide.board.length >= MAX_BOARD_SIZE) return null;
    const def = catalog.get(cardId);
    if (!def) return null;
    const unit = instantiateCard(state, def, targetSide.side, { isToken: true });
    applyDeityManifestationOnSummon(state, targetSide, unit);
    targetSide.board.push(unit);
    emit("summon", { side: targetSide.side, unitUid: unit.uid, name: unit.name, source, isToken: true });
    if(state.awakeningVersion===1 && targetSide.deity.id==="rena")addAscension(targetSide,1,source);
    return unit;
  };

  const resurrectFromGraveyard = (targetSide, { count = 1, mode = "strongest", source = "" }) => {
    for (let i = 0; i < count; i += 1) {
      if (targetSide.board.length >= MAX_BOARD_SIZE) break;
      const creatures = targetSide.graveyard.filter((c) => c.kind === "creature");
      if (creatures.length === 0) break;
      let chosen;
      if (mode === "random") {
        chosen = rng.pick(creatures);
      } else {
        chosen = [...creatures].sort((a, b) => b.baseAttack - a.baseAttack || b.cost - a.cost)[0];
      }
      const idx = targetSide.graveyard.findIndex((c) => c.uid === chosen.uid);
      if (idx < 0) break;
      const [card] = targetSide.graveyard.splice(idx, 1);
      // Réinitialisation propre des caractéristiques à la résurrection
      card.attack = card.baseAttack;
      card.maxLife = card.baseLife;
      card.life = card.baseLife;
      card.tapped = false;
      card.frozenTurns = 0;
      card.summoningSick = !unitHasKeyword(card, "Célérité");
      card.attackedThisTurn = false;
      card.buffs = [];
      card.resonance=false;card.formation=false;card.harvested=false;
      card.keywords=[...(definitionOf(card).keywords||[])];
      if (card.id === "roi-sorcier-connor") {
        const original = catalog.get(card.id);
        card.turnsAlive = 0;
        card.evolved = null;
        card.evolvedTitle = "";
        card.name = original.name;
        card.image = card.imageResolved = original.imageResolved;
      }
      applyDeityManifestationOnSummon(state, targetSide, card);
      targetSide.board.push(card);
      targetSide.stats.resurrections += 1;
      emit("resurrect", { side: targetSide.side, unitUid: card.uid, name: card.name, source });
      pushLog(state, `⚰️ ${card.name} revient du cimetière pour ${targetSide.name} (${source}).`);
      if (targetSide.deity.id === "nilith" || targetSide.deity.id === "bhaal") {
        addAscension(targetSide, 2, source);
      }
    }
  };

  const discardHighestCost = (targetSide, count, source = "") => {
    for (let i = 0; i < count; i += 1) {
      if (targetSide.hand.length === 0) break;
      const sorted = [...targetSide.hand].sort((a, b) => b.cost - a.cost || a.uid.localeCompare(b.uid));
      const chosen = sorted[0];
      const idx = targetSide.hand.findIndex((c) => c.uid === chosen.uid);
      if (idx >= 0) {
        const [removed] = targetSide.hand.splice(idx, 1);
        targetSide.graveyard.push(removed);
        emit("discard", { side: targetSide.side, cardName: removed.name, source });
        pushLog(state, `💨 ${targetSide.name} défausse ${removed.name} (${source}).`);
      }
    }
    if (actor.deity.id === "nilith") addAscension(actor, 1, source);
  };

  const exileUnit = (targetSide, unitUid, source = "") => {
    const idx = targetSide.board.findIndex((u) => u.uid === unitUid);
    if (idx < 0) return;
    const [unit] = targetSide.board.splice(idx, 1);
    if (!unit.isToken) targetSide.exile.push(unit);
    emit("exile", { side: targetSide.side, unitUid: unit.uid, name: unit.name, source });
    pushLog(state, `✨ ${unit.name} est exilé(e) (${source}).`);
  };

  const transformUnitToToken = (targetSide, unitUid, tokenId, source = "") => {
    const idx = targetSide.board.findIndex((u) => u.uid === unitUid);
    if (idx < 0) return;
    const def = catalog.get(tokenId);
    if (!def) return;
    const old = targetSide.board[idx];
    const token = instantiateCard(state, def, targetSide.side, { isToken: true });
    token.summoningSick = false;
    targetSide.board[idx] = token;
    emit("transform", { side: targetSide.side, oldName: old.name, newName: token.name, unitUid: token.uid, source });
    pushLog(state, `🐑 ${old.name} est métamorphosé(e) en ${token.name} (${source}) !`);
  };

  return {
    state,
    actor,
    enemy,
    catalog,
    rng,
    emit,
    addAscension,
    damageHero,
    healHero,
    drawCards,
    summonToken,
    summonCardAsToken,
    resurrectFromGraveyard,
    discardHighestCost,
    exileUnit,
    returnToHand(side,t){const fresh=instantiateCard(state,definitionOf(t),side.side);(side.hand.length<MAX_HAND_SIZE?side.hand:side.graveyard).push(fresh);},
    transformUnitToToken
  };
}

function applyDeityManifestationOnSummon(state, side, unit) {
  const enemy = state.sides[oppositeSide(side.side)];

  // Stade I Ulgod : première créature invoquée du tour gagne +1 force
  if (side.deity.id === "ulgod" && side.deity.stage >= 1 && side.creaturesPlayedThisTurn === 0) {
    unit.attack += 1;
    unit.buffs.push({ source: "Présence d'Ulgod", atk: 1, life: 0 });
  }
  // Stade III Manifestations
  if (side.deity.stage >= 3) {
    if (side.deity.id === "aldia") {
      unit.attack += 1;
      unit.maxLife += 1;
      unit.life += 1;
      unit.buffs.push({ source: "Manifestation d'Aldia", atk: 1, life: 1 });
    } else if (side.deity.id === "bhaal") {
      unit.attack += 1;
      unit.buffs.push({ source: "Autel de Bhaal", atk: 1, life: 0 });
    } else if (side.deity.id === "ulgod") {
      unit.attack += 1;
      if (!unitHasKeyword(unit, "Célérité")) unit.keywords.push("Célérité");
      unit.summoningSick = false;
      unit.buffs.push({ source: "Fissures d'Ulgod", atk: 1, life: 0, keyword: "Célérité" });
    } else if (side.deity.id === "rena") {
      unit.maxLife += 2;
      unit.life += 2;
      if (!unitHasKeyword(unit, "Portée")) unit.keywords.push("Portée");
      unit.buffs.push({ source: "Racines de Rena", atk: 0, life: 2, keyword: "Portée" });
    }
  }
  // Stade III Nilith adverse : affaiblit -1 force chaque créature invoquée
  if (enemy.deity.id === "nilith" && enemy.deity.stage >= 3) {
    unit.attack = Math.max(0, unit.attack - 1);
    unit.buffs.push({ source: "Nuit de Nilith", atk: -1, life: 0 });
  }
}

/**
 * Nettoie les créatures mortes des deux plateaux, déclenche les effets à la mort
 * (Zombie Parasite, Immortalité de Daemon, Ascension de Bhaal/Nilith) et vérifie
 * les conditions de victoire (y compris mort simultanée).
 */
function awakenConnor(state, side, unit, ctx) {
  if (unit.id !== "roi-sorcier-connor" || unit.evolved || unit.life <= 0) return;
  if ((unit.turnsAlive || 0) < 3 && unit.life * 2 >= unit.maxLife) return;
  const branch = applyBranchEvolution(unit, "connor");
  side.stats.evolutions += 1;
  ctx.addAscension(side, 1, branch.name);
  ctx.emit("evolve", {side:side.side, unitUid:unit.uid, name:unit.name, branch:branch.id});
  pushLog(state, "♛ Connor atteint sa pleine puissance (+3/+3).");
}

function networkActive(side) {
  return side.board.filter(u=>u.life>0 && (u.id.startsWith("robot-")||u.id==="tourelle-antique")).length>=3;
}

function cleanupAndCheckState(state, ctx) {
  let loopGuard = 0;
  while (loopGuard < 6) {
    loopGuard += 1;
    let anyDied = false;

    for (const sideName of ["player", "opponent"]) {
      const side = state.sides[sideName];
      const other = state.sides[oppositeSide(sideName)];
      const active=networkActive(side);
      for(const u of side.board){
        if(!["robot-antique-gardien","robot-antique-chasseur"].includes(u.id)||!!u.resonance===active)continue;
        u.resonance=active;
        const delta=active?1:-1;
        if(u.id==="robot-antique-chasseur")u.attack+=delta;
        else {u.maxLife+=2*delta;u.life+=2*delta;}
      }
      const dead = [];
      const alive = [];

      for (const unit of side.board) {
        awakenConnor(state, side, unit, ctx);
        if (unit.life <= 0) dead.push(unit);
        else alive.push(unit);
      }

      if (dead.length === 0) continue;
      for(const u of alive)if(u.id==="demon-executeur"&&!u.harvested){u.attack++;u.harvested=true;}
      anyDied = true;
      side.board = alive;

      for (const unit of dead) {
        side.stats.losses=(side.stats.losses||0)+1;
        ctx.emit("death", { side: sideName, unitUid: unit.uid, name: unit.name });

        // Les jetons disparaissent sans encombrer le cimetière (sauf Daemon forme 2 qui évolue)
        if (!unit.isToken) {
          side.graveyard.push(unit);
        }

        // Comptage kills
        other.stats.kills += 1;

        // Déclencheur de mort : Zombie Parasite -> éclot une Parasite Larve 1/1
        if (unit.id === "zombie-parasite") {
          ctx.summonCardAsToken(side, "parasite-larve", "Éclosion du Zombie Parasite");
        }

        // Déclencheur de mort : Immortalité de Daemon (3 formes)
        const nextDaemonForm = DAEMON_CHAIN[unit.id];
        if (nextDaemonForm) {
          side.delayedReturns.push({
            cardId: nextDaemonForm,
            turnsLeft: 2,
            source: unit.name
          });
          pushLog(state, `♾️ ${unit.name} s'effondre... Sa forme suivante renaîtra dans 2 tours !`);
        }

        // Éveil Bhaal (toute mort) & Stade I Bhaal
        for (const s of [side, other]) {
          if (s.deity.id === "bhaal") {
            ctx.addAscension(s, 1, `Mort de ${unit.name}`);
            if (s.deity.stage >= 1 && !s.deity.presenceTriggeredThisTurn && state.currentTurn === s.side) {
              s.deity.presenceTriggeredThisTurn = true;
              const opp = state.sides[oppositeSide(s.side)];
              opp.life -= 1;
              ctx.emit("damage_hero", { side: opp.side, amount: 1, source: "Écho de Bhaal" });
            }
          }
        }
        // Éveil Nilith quand une créature ennemie meurt
        if (other.deity.id === "nilith") {
          ctx.addAscension(other, 1, `Chute de ${unit.name}`);
        }
      }
    }

    if (!anyDied) break;
  }

  // Raid Boss : vérification des phases du Boss
  if (state.raidBoss && state.sides.opponent.life > 0) {
    checkRaidBossPhases(state, ctx);
  }

  // Vérification des conditions de victoire
  const pDead = state.sides.player.life <= 0;
  const oDead = state.sides.opponent.life <= 0;

  if (pDead && oDead) {
    state.phase = "over";
    state.winner = "draw";
    state.winReason = "Les deux commandants tombent simultanément !";
    ctx.emit("game_over", { winner: "draw", reason: state.winReason });
  } else if (oDead) {
    state.phase = "over";
    state.winner = "player";
    state.winReason = `${state.sides.player.name} triomphe !`;
    ctx.emit("game_over", { winner: "player", reason: state.winReason });
  } else if (pDead) {
    state.phase = "over";
    state.winner = "opponent";
    state.winReason = `${state.sides.opponent.name} remporte le duel !`;
    ctx.emit("game_over", { winner: "opponent", reason: state.winReason });
  }

  state.dominantEnergy = computeDominantEnergy(state);
}

function checkRaidBossPhases(state, ctx) {
  const boss = state.raidBoss;
  const opp = state.sides.opponent;
  const hpRatio = opp.life / Math.max(1, opp.maxLife);

  if (boss.currentPhase === 1 && hpRatio <= 0.65) {
    boss.currentPhase = 2;
    if(boss.avatarId)ctx.summonToken(opp,boss.avatarId,boss.name);
    pushLog(state, `🔥 PHASE 2 DU RAID : ${boss.name} déchaîne sa colère !`);
    ctx.emit("boss_phase", { phase: 2, name: boss.name });
    ctx.summonToken(opp, boss.phase2Token || "squelette-ulgod", boss.name);
    ctx.summonToken(opp, boss.phase2Token || "squelette-ulgod", boss.name);
    ctx.addAscension(opp, 3, "Phase 2 du Raid");
  } else if (boss.currentPhase === 2 && hpRatio <= 0.30) {
    boss.currentPhase = 3;
    pushLog(state, `⚡ PHASE FINALE DU RAID : ${boss.name} entre en transcendance !`);
    ctx.emit("boss_phase", { phase: 3, name: boss.name });
    for (const u of opp.board) {
      u.attack += 2;
      u.maxLife += 2;
      u.life += 2;
    }
    ctx.damageHero(state.sides.player, 2, `Onde ultime de ${boss.name}`);
  }
}

/**
 * Point d'entrée unique de mutation de l'état : valide et exécute une action.
 * Toujours appelé côté serveur en multijoueur autoritaire.
 */
export function dispatchAction(inputState, actorSideName, action, catalog) {
  if (!inputState || !action || typeof action.type !== "string") {
    return { ok: false, error: "Action invalide.", state: inputState, events: [] };
  }

  const state = cloneDeep(inputState);
  const events = [];

  if (action.type === "CONCEDE") {
    if (state.phase === "over") {
      return { ok: false, error: "La partie est déjà terminée.", state: inputState, events: [] };
    }
    state.phase = "over";
    state.winner = oppositeSide(actorSideName);
    state.winReason = `${state.sides[actorSideName].name} abandonne la partie.`;
    state.version += 1;
    state.history.push({ version: state.version, side: actorSideName, action });
    events.push({ type: "game_over", winner: state.winner, reason: state.winReason });
    pushLog(state, `🏳️ ${state.winReason}`);
    state.lastEvents = events;
    return { ok: true, state, events, version: state.version };
  }

  if (state.phase === "over") {
    return { ok: false, error: "La partie est terminée.", state: inputState, events: [] };
  }
  if (state.currentTurn !== actorSideName) {
    return { ok: false, error: "Ce n'est pas votre tour.", state: inputState, events: [] };
  }

  const rng = createRng(state.seed);
  if (state.rngSnapshot) rng.restore(state.rngSnapshot);
  const ctx = buildContext(state, actorSideName, catalog, rng, events);
  const actor = ctx.actor;
  const enemy = ctx.enemy;

  switch (action.type) {
    case "REDRAW": {
      const ids=action.cardUids;
      if(!actor.canRedraw || !Array.isArray(ids) || !ids.length || ids.length>actor.hand.length ||
          ids.length>actor.deck.length || new Set(ids).size!==ids.length ||
          !ids.every(id=>actor.hand.some(c=>c.uid===id))){
        return {ok:false,error:"Échange de départ indisponible.",state:inputState,events:[]};
      }
      const removed=actor.hand.filter(c=>ids.includes(c.uid));
      actor.hand=actor.hand.map(c=>ids.includes(c.uid)?actor.deck.shift():c);
      actor.deck=rng.shuffle([...actor.deck,...removed]);
      ctx.emit("redraw",{side:actorSideName,count:ids.length});
      pushLog(state,actor.name+" échange "+ids.length+" carte(s).");
      break;
    }
    case "PLAY_LAND": {
      if (actor.landsPlayedThisTurn >= 1) {
        return { ok: false, error: "Vous avez déjà posé un terrain ce tour.", state: inputState, events: [] };
      }
      const idx = actor.hand.findIndex((c) => c.uid === action.cardUid && c.kind === "land");
      if (idx < 0) {
        return { ok: false, error: "Terrain introuvable dans votre main.", state: inputState, events: [] };
      }
      const [land] = actor.hand.splice(idx, 1);
      land.tapped = Boolean(land.entersTapped);
      actor.lands.push(land);
      (actor.stats.landIds??=[]).push(land.id);
      actor.landsPlayedThisTurn += 1;
      ctx.emit("play_land", { side: actorSideName, landUid: land.uid, name: land.name, tapped: land.tapped });
      pushLog(state, `🏔️ ${actor.name} pose ${land.name}${land.tapped ? " (engagé)" : ""}.`);

      // Éveil Rena + Stade I Rena (soigne 1 PV par terrain)
      if (actor.deity.id === "rena") {
        ctx.addAscension(actor, 1, land.name);
        if (actor.deity.stage >= 1) {
          ctx.healHero(actor, 1, "Sève de Rena");
        }
      }
      break;
    }

    case "PLAY_CARD": {
      const idx = actor.hand.findIndex((c) => c.uid === action.cardUid && c.kind !== "land");
      if (idx < 0) {
        return { ok: false, error: "Carte introuvable dans votre main.", state: inputState, events: [] };
      }
      const card = actor.hand[idx];
      if (["epee-roi-sorcier","pacte-survie"].includes(card.id) && !actor.board.some(u => u.life > 0 && (!action.targetUid || action.targetUid === u.uid)))
        return {ok:false, error:"Choisis une créature alliée.", state:inputState, events:[]};
      if (card.kind === "creature" && actor.board.length >= MAX_BOARD_SIZE) {
        return { ok: false, error: "Votre champ de bataille est plein (8 créatures max).", state: inputState, events: [] };
      }
      const mods = getCardCostModifier(actor, card);
      const req = manaRequirements(card, mods);
      const payment = planPayment(actor.lands, req, actor.bonusMana);
      if (!payment) {
        return { ok: false, error: `Mana insuffisant pour jouer ${card.name}.`, state: inputState, events: [] };
      }

      // Valide la cible si explicitement fournie
      if (action.targetUid) {
        const exists = enemy.board.some((u) => u.uid === action.targetUid) ||
          actor.board.some((u) => u.uid === action.targetUid);
        if (!exists) {
          return { ok: false, error: "Cible invalide ou déjà détruite.", state: inputState, events: [] };
        }
      }

      // Engage les terrains sélectionnés et consomme le bonus mana
      for (const uid of payment.landUids) {
        const land = actor.lands.find((l) => l.uid === uid);
        if (land) land.tapped = true;
      }
      actor.bonusMana = Math.max(0, actor.bonusMana - payment.bonusUsed);

      // Retire de la main
      actor.hand.splice(idx, 1);
      (actor.stats.playedIds??=[]).push(card.id);

      if (card.kind === "creature") {
        card.tapped = false;
        card.summoningSick = !unitHasKeyword(card, "Célérité");
        card.attackedThisTurn = false;
        card.turnsAlive = 0;
        applyDeityManifestationOnSummon(state, actor, card);
        const slot = actor.board.findIndex(u => u.uid === action.beforeUid);
        if (slot < 0) actor.board.push(card);
        else actor.board.splice(slot, 0, card);
        actor.creaturesPlayedThisTurn += 1;
        actor.stats.creaturesPlayed += 1;
        if(classifyCardRarity(catalog.get(card.id)||card)!=='commune')actor.stats.nonCommon=true;
        ctx.emit("play_creature", { side: actorSideName, unitUid: card.uid, name: card.name, family: card.family });
        pushLog(state, `🛡️ ${actor.name} invoque ${card.name} (${card.attack}/${card.life}).`);

        // Éveil Divin sur créature
        if (actor.deity.id === "rena" && (state.awakeningVersion===1 || actor.creaturesPlayedThisTurn===1)) ctx.addAscension(actor, 1, card.name);
        if (actor.deity.id === "aldia") {
          const protector=unitHasKeyword(card,"Défenseur")||unitHasKeyword(card,"Vigilance");
          const blessing=Number(protector)+Number(state.awakeningVersion===2 && actor.creaturesPlayedThisTurn===1);
          if(blessing)ctx.addAscension(actor,blessing,card.name);
        }

        const etb = CREATURE_ETB_EFFECTS[card.id];
        if (etb) etb(ctx, card, action.targetUid || null);
      } else {
        // Sort / Artefact / Enchantement
        actor.graveyard.push(card);
        actor.stats.spellsCast += 1;
        if(/artefact/i.test(card.type))actor.artifactPlayed=true;
        actor.spellsThisTurn=(actor.spellsThisTurn||0)+1;
        if(actor.spellsThisTurn===2)for(const u of actor.board)if(u.id==="adepte-claudia")ctx.damageHero(enemy,2,u.name);
        actor.deity.spellsCastCount += 1;
        ctx.emit("play_spell", { side: actorSideName, cardId: card.id, name: card.name, family: card.family });
        pushLog(state, `✨ ${actor.name} lance ${card.name}.`);

        // Éveil Umi + Stade I Umi (pioche 1 tous les 2 sorts)
        if (actor.deity.id === "umi") {
          ctx.addAscension(actor, state.awakeningVersion===1?2:1, card.name);
          if (actor.deity.stage >= 1 && actor.deity.spellsCastCount % 2 === 0) {
            ctx.drawCards(actor, 1, "Flux d'Umi");
          }
        }

        if(state.awakeningVersion===2 && actor.deity.id==="nilith")ctx.addAscension(actor,2,card.name);
        const spellFn = SPELL_EFFECTS[card.id];
        if (spellFn) spellFn(ctx, card, action.targetUid || null);
      }
      break;
    }

    case "ATTACK": {
      const attacker = actor.board.find((u) => u.uid === action.attackerUid);
      if (!attacker || !canUnitAttack(attacker)) {
        return { ok: false, error: "Cette créature ne peut pas attaquer actuellement.", state: inputState, events: [] };
      }
      const legal = legalAttackTargets(attacker, enemy);
      let targetUnit = null;

      if (action.targetUid) {
        if (!legal.units.includes(action.targetUid)) {
          return {
            ok: false,
            error: legal.forcedByDefenders
              ? "Vous devez d'abord attaquer un Défenseur adverse."
              : "Cible d'attaque invalide.",
            state: inputState,
            events: []
          };
        }
        targetUnit = enemy.board.find((u) => u.uid === action.targetUid);
      } else if (!legal.hero) {
        return { ok: false, error: "Un Défenseur protège le héros adverse.", state: inputState, events: [] };
      }

      actor.strikes=(actor.strikes||0)+1;
      if(actor.strikes===3 && actor.board.some(u=>u.id==="porte-etendard")){
        for(const u of actor.board){u.attack++;u.formation=true;}
        pushLog(state,"Formation de combat • +1 en attaque jusqu’à la fin du tour.");
      }
      const res = resolveUnitAttack(attacker, targetUnit, actor, enemy);
      events.push(...res.events);

      if (targetUnit) {
        pushLog(state, `⚔️ ${attacker.name} attaque ${targetUnit.name} !`);
      } else {
        pushLog(state, `⚔️ ${attacker.name} frappe ${enemy.name} pour ${attacker.attack} dégâts !`);
      }

      if (res.heroDamageDealt > 0) {
        actor.stats.damageDealt += res.heroDamageDealt;
        enemy.heroDamageTakenThisTurn += res.heroDamageDealt;
        if (actor.deity.id === "ulgod") {
          ctx.addAscension(actor, res.heroDamageDealt >= 4 ? 2 : 1, attacker.name);
        }
        // Contre-jeu Ascension sur pression héroïque
        if (enemy.heroDamageTakenThisTurn >= 4 && enemy.deity.points > 0 && !enemy.deity.ascended) {
          enemy.deity.points = Math.max(0, enemy.deity.points - 1);
          enemy.deity.stage = stageForPoints(enemy.deity.points);
          enemy.heroDamageTakenThisTurn -= 4;
          ctx.emit("ascension_disrupt", { side: enemy.side, amount: 1, source: attacker.name });
          pushLog(state, `💥 L'attaque de ${attacker.name} brise 1 pt d'Ascension de ${enemy.name} !`);
        }
      }
      if (res.attackerHeal > 0) {
        actor.stats.healed += res.attackerHeal;
        if (actor.deity.id === "aldia") ctx.addAscension(actor, 1, "Lien de vie");
      }
      break;
    }

    case "DEITY_POWER": {
      if (actor.deity.stage < 2) {
        return { ok: false, error: "Atteignez le Stade II (Influence) pour utiliser le pouvoir divin.", state: inputState, events: [] };
      }
      if (actor.deity.powerUsedThisTurn) {
        return { ok: false, error: "Pouvoir divin déjà utilisé ce tour.", state: inputState, events: [] };
      }
      actor.deity.powerUsedThisTurn = true;
      const def = getDeity(actor.deity.id);
      ctx.emit("deity_power", { side: actorSideName, deityId: def.id, name: def.name });

      switch (def.id) {
        case "aldia": {
          ctx.healHero(actor, 2, "Grâce d'Aldia");
          const weakest = findWeakestUnit(actor.board, true);
          if (weakest) {
            weakest.maxLife += 1;
            weakest.life += 1;
            weakest.buffs.push({ source: "Grâce d'Aldia", atk: 0, life: 1 });
          }
          pushLog(state, `☀️ ${actor.name} active la Grâce d'Aldia (+2 PV).`);
          break;
        }
        case "bhaal": {
          ctx.damageHero(actor, 1, "Moisson de Bhaal");
          ctx.drawCards(actor, 1, "Moisson de Bhaal");
          ctx.damageHero(enemy, 2, "Moisson de Bhaal");
          pushLog(state, `💀 ${actor.name} active la Moisson de Bhaal (pioche 1, inflige 2 dégâts).`);
          break;
        }
        case "ulgod": {
          const target = findWeakestUnit(enemy.board, true);
          if (target) {
            target.life -= 2;
            ctx.emit("damage_unit", { targetUid: target.uid, amount: 2, source: "Trait d'Ulgod" });
            pushLog(state, `🔥 Trait d'Ulgod frappe ${target.name} pour 2 dégâts !`);
          } else {
            ctx.damageHero(enemy, 2, "Trait d'Ulgod");
            pushLog(state, `🔥 Trait d'Ulgod brûle ${enemy.name} pour 2 dégâts !`);
          }
          break;
        }
        case "umi": {
          const target = findStrongestUnit(enemy.board);
          if (target) {
            target.tapped = true;
            target.frozenTurns = Math.max(target.frozenTurns || 0, 1);
            ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: "Emprise d'Umi", locked: true });
            pushLog(state, `❄️ Emprise d'Umi gèle ${target.name} !`);
          } else {
            ctx.drawCards(actor, 1, "Emprise d'Umi");
            pushLog(state, `❄️ Emprise d'Umi fait piocher 1 carte à ${actor.name}.`);
          }
          break;
        }
        case "rena": {
          ctx.summonToken(actor, "gardien-nature", "Éclosion de Rena");
          pushLog(state, `🌿 Éclosion de Rena invoque un Gardien de la nature 2/2 !`);
          break;
        }
        case "nilith": {
          const target = findStrongestUnit(enemy.board);
          if (target) {
            target.attack = Math.max(0, target.attack - 2);
            target.buffs.push({ source: "Voile de Nilith", atk: -2, life: 0 });
            pushLog(state, `🌑 Voile de Nilith affaiblit ${target.name} (-2 force).`);
          } else if (actor.graveyard.some((c) => c.kind === "creature")) {
            ctx.resurrectFromGraveyard(actor, { count: 1, mode: "random", source: "Voile de Nilith" });
          } else {
            ctx.damageHero(enemy, 1, "Voile de Nilith");
          }
          break;
        }
      }
      break;
    }

    case "RUPTURE_RUNIQUE": {
      if (actor.deity.ruptureCooldown > 0) {
        return { ok: false, error: `Rupture Runique en recharge (${actor.deity.ruptureCooldown} tour).`, state: inputState, events: [] };
      }
      if (enemy.deity.points <= 0 || enemy.deity.ascended) {
        return { ok: false, error: "Impossible de perturber l'Ascension adverse actuellement.", state: inputState, events: [] };
      }
      const req = { colored: [], generic: 2, total: 2 };
      const payment = planPayment(actor.lands, req, actor.bonusMana);
      if (!payment) {
        return { ok: false, error: "Il faut 2 mana pour lancer une Rupture Runique.", state: inputState, events: [] };
      }
      for (const uid of payment.landUids) {
        const l = actor.lands.find((x) => x.uid === uid);
        if (l) l.tapped = true;
      }
      actor.bonusMana = Math.max(0, actor.bonusMana - payment.bonusUsed);
      actor.deity.ruptureCooldown = 2;
      enemy.deity.points = Math.max(0, enemy.deity.points - 2);
      enemy.deity.stage = stageForPoints(enemy.deity.points);
      ctx.emit("ascension_disrupt", { side: enemy.side, amount: 2, source: "Rupture Runique" });
      pushLog(state, `🔮 ${actor.name} déclenche une Rupture Runique : -2 Ascension sur ${enemy.name} !`);
      break;
    }

    case "EVOLVE_UNIT": {
      const unit = actor.board.find((u) => u.uid === action.unitUid);
      if (action.branch === "connor" || !unit || !canUnitEvolve(unit)) {
        return { ok: false, error: "Cette créature n'est pas encore prête à évoluer.", state: inputState, events: [] };
      }
      const branch = applyBranchEvolution(unit, action.branch === "protective" ? "protective" : "offensive");
      actor.stats.evolutions += 1;
      ctx.addAscension(actor, 1, `Évolution de ${unit.name}`);
      ctx.emit("evolve", { side: actorSideName, unitUid: unit.uid, name: unit.name, branch: branch.id });
      pushLog(state, `🦋 ${unit.name} accomplit son ${branch.name} (${branch.badge}) !`);
      break;
    }

    case "FUSE_UNITS": {
      const available = findAvailableFusions(actor);
      const match = available.find((f) => f.recipe.id === action.recipeId);
      if (!match) {
        return { ok: false, error: "Les conditions de cette Fusion ne sont pas réunies.", state: inputState, events: [] };
      }
      const sources = match.sacrificeUids.map(uid=>actor.board.find(u=>u.uid===uid)?.id).filter(Boolean);
      // Sacrifie les ingrédients
      for (const uid of match.sacrificeUids) {
        const idx = actor.board.findIndex((u) => u.uid === uid);
        if (idx >= 0) {
          const [sac] = actor.board.splice(idx, 1);
          if (!sac.isToken) actor.graveyard.push(sac);
        }
      }
      const recipe = match.recipe;
      let resultDef;
      if (recipe.resultCardId) {
        resultDef = catalog.get(recipe.resultCardId);
      } else {
        resultDef = {
          ...recipe.customResult,
          kind: "creature",
          imageResolved: recipe.customResult.image
        };
      }
      const fused = instantiateCard(state, resultDef, actorSideName);
      fused.summoningSick = !unitHasKeyword(fused, "Célérité");
      fused.fusionOrigin = {recipeId:recipe.id,sources};
      actor.board.push(fused);
      actor.stats.fusions += 1;
      if (!actor.discoveredFusions.includes(recipe.id)) {
        actor.discoveredFusions.push(recipe.id);
      }
      ctx.addAscension(actor, 2, `Fusion ${fused.name}`);
      ctx.emit("fusion", { sources, ingredients: [...match.sacrificeUids], side: actorSideName, recipeId: recipe.id, unitUid: fused.uid, name: fused.name });
      pushLog(state, `🌀 FUSION DÉCOUVERTE ! ${actor.name} invoque ${fused.name} (${fused.attack}/${fused.life}) !`);

      // Effet d'arrivée de la fusion
      if (recipe.resultCardId && CREATURE_ETB_EFFECTS[recipe.resultCardId]) {
        CREATURE_ETB_EFFECTS[recipe.resultCardId](ctx, fused, null);
      } else if (recipe.id === "fusion-gardien-eveille") {
        ctx.healHero(actor, 4, fused.name);
        for (const ally of actor.board) {
          if (ally.uid !== fused.uid) { ally.attack += 1; ally.maxLife += 1; ally.life += 1; }
        }
      } else if (recipe.id === "fusion-dragon-orages") {
        for (const e of enemy.board) { e.life -= 2; e.tapped = true; e.frozenTurns = 1; }
      } else if (recipe.id === "fusion-ruche-souveraine") {
        ctx.summonCardAsToken(actor, "parasite-larve", fused.name);
        ctx.summonCardAsToken(actor, "parasite-larve", fused.name);
        for (const ally of actor.board) {
          if (ally.uid !== fused.uid && unitHasKeyword(ally, "Parasite")) {
            ally.attack += 2; ally.maxLife += 2; ally.life += 2;
          }
        }
      } else if (recipe.id === "fusion-relique-eveillee") {
        ctx.drawCards(actor, 2, fused.name);
        for (const ally of actor.board) {
          if (unitHasKeyword(ally, "Robot antique")) ally.life = ally.maxLife;
        }
      }
      break;
    }

    case "END_TURN": {
      // Vérifie survie d'Amrin + Ragast -> Ulgod rejoint la main !
      const hasAmrin = actor.board.some((u) => u.id === "amrin" && u.life > 0);
      const hasRagast = actor.board.some((u) => u.id === "ragast" && u.life > 0);
      const alreadyHasUlgod = actor.hand.some((c) => c.id === "ulgod") || actor.board.some((u) => u.id === "ulgod");
      if (hasAmrin && hasRagast && !alreadyHasUlgod && actor.hand.length < MAX_HAND_SIZE) {
        const ulgodDef = catalog.get("ulgod");
        if (ulgodDef) {
          actor.hand.push(instantiateCard(state, ulgodDef, actorSideName));
          pushLog(state, `🔥 Amrin et Ragast appellent Ulgod dans la main de ${actor.name} !`);
        }
      }

      for(const u of actor.board)if(u.formation){u.attack--;u.formation=false;}
      for(const s of Object.values(state.sides))for(const u of s.board)u.harvested=false;
      // Transition au joueur suivant
      const nextSideName = oppositeSide(actorSideName);
      state.currentTurn = nextSideName;
      if (nextSideName === "player") {
        state.turn += 1;
      }

      // Limite de tours (Puzzles Tactiques)
      if (state.turnLimit && state.turn > state.turnLimit && state.sides.opponent.life > 0) {
        state.phase = "over";
        state.winner = "opponent";
        state.winReason = `Limite de ${state.turnLimit} tour(s) dépassée dans le puzzle.`;
        ctx.emit("game_over", { winner: "opponent", reason: state.winReason });
        break;
      }

      const nextSide = state.sides[nextSideName];
      const nextCtx = buildContext(state, nextSideName, catalog, rng, events);
      startTurnForSide(state, nextSide, nextCtx, catalog, rng);
      break;
    }

    default:
      return { ok: false, error: `Type d'action inconnu : ${action.type}`, state: inputState, events: [] };
  }

  actor.canRedraw=false;
  cleanupAndCheckState(state, ctx);
  state.rngSnapshot = rng.snapshot();
  state.version += 1;
  state.history.push({ version: state.version, side: actorSideName, action });
  state.lastEvents = events;

  return { ok: true, state, events, version: state.version };
}

function startTurnForSide(state, side, ctx, catalog, rng) {
  side.landsPlayedThisTurn = 0;
  side.creaturesPlayedThisTurn = 0;
  side.artifactPlayed=false;side.strikes=0;side.spellsThisTurn=0;
  side.heroDamageTakenThisTurn = 0;
  side.bonusMana = 0;
  side.deity.powerUsedThisTurn = false;
  side.deity.presenceTriggeredThisTurn = false;
  if (side.deity.ruptureCooldown > 0) side.deity.ruptureCooldown -= 1;

  // Dégage tous les terrains
  for (const land of side.lands) {
    land.tapped = false;
  }

  // Dégage les créatures (sauf gelées) et incrémente turnsAlive + croissance Connor
  for (const unit of side.board) {
    unit.summoningSick = false;
    unit.attackedThisTurn = false;
    unit.turnsAlive = (unit.turnsAlive || 0) + 1;

    if (unit.frozenTurns > 0) {
      unit.frozenTurns -= 1;
      unit.tapped = true;
    } else {
      unit.tapped = false;
    }

    awakenConnor(state, side, unit, ctx);
    if (unit.id === "roi-sorcier-connor") {
      unit.attack += 1;
      unit.maxLife += 1;
      unit.life += 1;
      unit.buffs.push({ source: "Croissance de Connor", atk: 1, life: 1 });
      pushLog(state, `📈 Roi Sorcier Connor grandit (+1/+1 -> ${unit.attack}/${unit.life}).`);
    }
  }

  // Résurrections différées (Immortalité de Daemon)
  const stillWaiting = [];
  for (const delayed of side.delayedReturns || []) {
    delayed.turnsLeft -= 1;
    if (delayed.turnsLeft <= 0) {
      const def = catalog.get(delayed.cardId);
      if (def && side.board.length < MAX_BOARD_SIZE) {
        const reborn = instantiateCard(state, def, side.side, { isToken: true });
        reborn.summoningSick = false;
        side.board.push(reborn);
        ctx.emit("resurrect", { side: side.side, unitUid: reborn.uid, name: reborn.name, source: "Immortalité de Daemon" });
        pushLog(state, `♾️ ${reborn.name} renaît et inflige 1 blessure à chaque créature adverse !`);
        const opp = state.sides[oppositeSide(side.side)];
        for (const e of opp.board) {
          if (e.life > 0) e.life -= 1;
        }
      }
    } else {
      stillWaiting.push(delayed);
    }
  }
  side.delayedReturns = stillWaiting;

  // Stade I Présence d'Aldia & Nilith en début de tour
  if (side.deity.id === "aldia" && side.deity.stage >= 1 && side.board.length > 0) {
    ctx.healHero(side, 1, "Présence d'Aldia");
  }
  if (side.deity.id === "nilith" && side.deity.stage >= 1 && side.graveyard.length >= 3) {
    ctx.damageHero(ctx.enemy, 1, "Murmure de Nilith");
    ctx.healHero(side, 1, "Murmure de Nilith");
  }

  // Pioche de début de tour
  ctx.drawCards(side, 1, "Début de tour");
  ctx.emit("turn_start", { side: side.side, turn: state.turn });
  pushLog(state, `🔄 Tour ${state.turn} — À ${side.name} de jouer.`);

  // Événements d'Aetheria (résolution puis annonce du suivant au début du tour du joueur)
  if (state.enableEvents && side.side === "player" && state.turn > 1) {
    state.aetheriaEvent.countdown -= 1;
    if (state.aetheriaEvent.countdown <= 0 && state.aetheriaEvent.upcomingId) {
      const evt = getAetheriaEvent(state.aetheriaEvent.upcomingId);
      if (evt) {
        state.aetheriaEvent.activeId = evt.id;
        pushLog(state, `${evt.icon} ÉVÉNEMENT D'AETHERIA : ${evt.name} !`);
        ctx.emit("aetheria_event", { id: evt.id, name: evt.name, icon: evt.icon });
        evt.resolve(state, ctx);
        const nextEvt = pickNextAetheriaEvent(rng, evt.id);
        state.aetheriaEvent.upcomingId = nextEvt.id;
        state.aetheriaEvent.countdown = 3;
        pushLog(state, `${nextEvt.icon} Prochain présage (dans 3 tours) : ${nextEvt.name}`);
      }
    }
  }
}

/**
 * Projection sécurisée (Brouillard de Guerre) pour un observateur donné.
 * Résout définitivement le problème P0 #2.3 :
 * - Aucune main adverse transmise
 * - Aucun ordre de pioche transmis (même le sien !)
 * - Aucun rngSnapshot transmis
 */
export function projectStateForViewer(state, viewerSide = "player") {
  const isSpectator = viewerSide !== "player" && viewerSide !== "opponent";

  const projectSide = (sideName) => {
    const s = state.sides[sideName];
    const canSeeHand = !isSpectator && viewerSide === sideName;
    return {
      side: s.side,
      name: s.name,
      avatar: s.avatar,
      deckId: s.deckId,
      deckName: s.deckName,
      colors: [...s.colors],
      life: s.life,
      maxLife: s.maxLife,
      deckCount: s.deck.length,
      handCount: s.hand.length,
      canRedraw:canSeeHand && !!s.canRedraw && state.currentTurn===sideName && state.phase==="main",
      hand: canSeeHand ? cloneDeep(s.hand) : [],
      lands: cloneDeep(s.lands),
      manaSummary: availableManaSummary(s.lands),
      board: cloneDeep(s.board),
      graveyard: cloneDeep(s.graveyard),
      exileCount: s.exile.length,
      delayedReturns: cloneDeep(s.delayedReturns),
      deity: cloneDeep(s.deity),
      landsPlayedThisTurn: s.landsPlayedThisTurn,
      bonusMana: s.bonusMana,
      relics: [...(s.relics || [])],
      discoveredFusions: [...(s.discoveredFusions || [])],
      availableFusions: canSeeHand ? findAvailableFusions(s).map((f) => ({
        recipeId: f.recipe.id,
        name: f.recipe.name,
        desc: f.recipe.desc
      })) : [],
      stats: cloneDeep(s.stats)
    };
  };

  return {
    matchId: state.matchId,
    mode: state.mode,
    version: state.version,
    turn: state.turn,
    currentTurn: state.currentTurn,
    phase: state.phase,
    winner: state.winner,
    winReason: state.winReason,
    viewerSide,
    enableEvents: state.enableEvents,
    aetheriaEvent: cloneDeep(state.aetheriaEvent),
    raidBoss: state.raidBoss ? cloneDeep(state.raidBoss) : null,
    turnLimit: state.turnLimit,
    dominantEnergy: state.dominantEnergy,
    sides: {
      player: projectSide("player"),
      opponent: projectSide("opponent")
    },
    log: cloneDeep(state.log),
    lastEvents: cloneDeep(state.lastEvents)
  };
}

/**
 * Énumère toutes les actions légales pour un camp (utilisé par l'UI et l'IA).
 */
export function getLegalActions(state, sideName) {
  if (!state || state.phase === "over" || state.currentTurn !== sideName) return [];
  const actor = state.sides[sideName];
  const enemy = state.sides[oppositeSide(sideName)];
  const actions = [];

  // 1. Terrains
  if (actor.landsPlayedThisTurn < 1) {
    for (const card of actor.hand) {
      if (card.kind === "land") {
        actions.push({ type: "PLAY_LAND", cardUid: card.uid, cardId: card.id });
      }
    }
  }

  // 2. Cartes jouables
  for (const card of actor.hand) {
    if (card.kind === "land") continue;
    if (["epee-roi-sorcier","pacte-survie"].includes(card.id) && !actor.board.length) continue;
    if (card.kind === "creature" && actor.board.length >= MAX_BOARD_SIZE) continue;
    const mods = getCardCostModifier(actor, card);
    if(card.id==="dernier-rempart"&&actor.life>8 || card.id==="renforts-aube"&&actor.board.length>=enemy.board.length || ["maree-inversee","filet-profondeurs"].includes(card.id)&&!enemy.board.length)continue;
    if (canPayCard(actor.lands, card, mods, actor.bonusMana)) {
      actions.push({ type: "PLAY_CARD", cardUid: card.uid, cardId: card.id, kind: card.kind });
    }
  }

  // 3. Fusions disponibles
  for (const fusion of findAvailableFusions(actor)) {
    actions.push({ type: "FUSE_UNITS", recipeId: fusion.recipe.id });
  }

  // 4. Évolutions prêtes
  for (const unit of actor.board) {
    if (canUnitEvolve(unit)) {
      actions.push({ type: "EVOLVE_UNIT", unitUid: unit.uid, branch: "offensive" });
      actions.push({ type: "EVOLVE_UNIT", unitUid: unit.uid, branch: "protective" });
    }
  }

  // 5. Pouvoir Divin (Stade II+)
  if (actor.deity.stage >= 2 && !actor.deity.powerUsedThisTurn) {
    actions.push({ type: "DEITY_POWER" });
  }

  // 6. Rupture Runique (contre-jeu Ascension)
  if (
    actor.deity.ruptureCooldown === 0 &&
    enemy.deity.points >= 2 &&
    !enemy.deity.ascended &&
    planPayment(actor.lands, { colored: [], generic: 2, total: 2 }, actor.bonusMana)
  ) {
    actions.push({ type: "RUPTURE_RUNIQUE" });
  }

  // 7. Attaques
  for (const unit of actor.board) {
    if (!canUnitAttack(unit)) continue;
    const targets = legalAttackTargets(unit, enemy);
    if (targets.hero) {
      actions.push({ type: "ATTACK", attackerUid: unit.uid, targetUid: null });
    }
    for (const targetUid of targets.units) {
      actions.push({ type: "ATTACK", attackerUid: unit.uid, targetUid });
    }
  }

  // 8. Fin de tour
  actions.push({ type: "END_TURN" });
  return actions;
}

/**
 * Rejoue intégralement une partie depuis sa graine initiale et son historique
 * d'actions — preuve de déterminisme absolu.
 */
export function replayMatch(initOptions, history, catalog) {
  let state = createMatch(initOptions, catalog);
  for (const entry of history) {
    const res = dispatchAction(state, entry.side, entry.action, catalog);
    if (!res.ok) {
      throw new Error(`Replay échoué à la version ${entry.version} (${entry.action?.type}): ${res.error}`);
    }
    state = res.state;
  }
  return state;
}
