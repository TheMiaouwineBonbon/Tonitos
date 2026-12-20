// ============================================================================
// Spellaho : INFINITY — Registre Exhaustif des Effets (249/249 cartes)
// ----------------------------------------------------------------------------
// Chaque créature (112), sort (70), terrain (60) et jeton (7) est couvert par
// une règle déterministe strictement fidèle au texte imprimé.
// Aucun Math.random() : toute sélection aléatoire utilise `ctx.rng`.
// ============================================================================

import {
  controlledUnitsWithSubtype,
  findMostWoundedUnit,
  findStrongestUnit,
  findWeakestUnit,
  hasControlledSubtype,
  unitHasKeyword
} from "./combat.mjs";

function buffUnit(unit, atkDelta, lifeDelta, source = "", addKeyword = null) {
  if (!unit) return;
  unit.attack = Math.max(0, unit.attack + atkDelta);
  if (lifeDelta > 0) {
    unit.maxLife += lifeDelta;
    unit.life += lifeDelta;
  } else if (lifeDelta < 0) {
    unit.maxLife = Math.max(1, unit.maxLife + lifeDelta);
    unit.life += lifeDelta;
  }
  if (addKeyword && !unitHasKeyword(unit, addKeyword)) {
    unit.keywords.push(addKeyword);
  }
  unit.buffs = unit.buffs || [];
  if (atkDelta !== 0 || lifeDelta !== 0 || addKeyword) {
    unit.buffs.push({
      source: source || "Effet",
      atk: atkDelta,
      life: lifeDelta,
      keyword: addKeyword || null
    });
  }
}

function freezeUnit(unit, lockNextTurn = false) {
  if (!unit) return;
  unit.tapped = true;
  if (lockNextTurn) unit.frozenTurns = Math.max(unit.frozenTurns || 0, 1);
}

function chooseTargetUnit(enemyUnits, targetUid, fallbackFn) {
  if (targetUid) {
    const picked = enemyUnits.find((u) => u.uid === targetUid && u.life > 0);
    if (picked) return picked;
  }
  return fallbackFn(enemyUnits);
}

/**
 * Effets d'arrivée en jeu des créatures (ETB) — couvre explicitement toutes
 * les créatures à capacité déclenchée. Les créatures purement à mots-clés
 * (Vol, Célérité, Défenseur, Contact mortel, Vigilance, Lien de vie, Portée)
 * sont marquées dans KEYWORD_ONLY_CREATURES pour un audit à 100 %.
 */
export const KEYWORD_ONLY_CREATURES = new Set([
  "griffon",
  "valerius",
  "dyklanne",
  "golem-pierre",
  "orcs",
  "chevalier-errant",
  "poisson-mangeur",
  "ours-hibou",
  "chevalier-parasite",
  "gardien-parasite",
  "zombie-parasite", // effet à la mort géré dans onUnitDeath
  "parasite", // effet passif de riposte géré dans combat.mjs
  "aventurier-mythique-daemon", // effet Immortel géré dans evolutions.mjs / onUnitDeath
  "roi-sorcier-connor", // effet début de tour géré dans onTurnStart
  "robot-antique-aigle",
  "archer-bordeciel","gargouille-maudite","tourelle-antique","adepte-claudia","porte-etendard",
  "robot-antique-gardien",
  "centaure",
  "sirenes",
  "tueur-requin",
  "robot-saccageur",
  "creation-obscure",
  "parasite-larve",
  "robot-antique-drone",
  "archer-squelette",
  "guerrier-squelette",
  "guerrier-lapin",
  "petit-elementaire-eau",
  "petit-elementaire-feu",
  "ninja-toits",
  "horreur-fosses",
  "defenseur-des-mers",
  "mort-vivant-bouclier",
  "parasite-renard",
  "petit-chevalier-aligator",
  "petit-elementaire-obscur",
  "petit-elementaire-blanc",
  "petit-chat-flammes",
  "gardien-enflamme",
  "animal-bhaal",
  "gardien-nazar",
  "demon-defenseur",
  "demon-executeur",
  "dragon-rouge-ulgod"
]);

export const CREATURE_ETB_EFFECTS = {
  "chasseur-dragons"(ctx,unit) {
    const t=findStrongestUnit(ctx.enemy.board.filter(u=>unitHasKeyword(u,"Vol")));
    if(t){t.life-=2;ctx.emit("damage_unit",{targetUid:t.uid,amount:2,source:unit.name});}
  },
  "abomination"(ctx, unit) { ctx.damageHero(ctx.enemy, 1, unit.name); },
  "bhaal-terrestre"(ctx,u){ctx.damageHero(ctx.enemy,2,u.name);},
  "aldia-terrestre"(ctx,u){ctx.healHero(ctx.actor,3,u.name);},
  "nilith-terrestre"(ctx,u){ctx.damageHero(ctx.enemy,1,u.name);ctx.healHero(ctx.actor,1,u.name);},
  "rena-terrestre"(ctx,u){ctx.summonCardAsToken(ctx.actor,"guerrier-lapin",u.name);},
  "umi-terrestre"(ctx, unit) { ctx.drawCards(ctx.actor, 1, unit.name); },
  "ulgod-terrestre"(ctx, unit) { ctx.damageHero(ctx.enemy, 2, unit.name); },
  marinehote(ctx, unit) {
    ctx.summonToken(ctx.actor, "familier-aile", unit.name);
  },
  familliers(ctx, unit) {
    ctx.healHero(ctx.actor, 2, unit.name);
  },
  johanna(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      freezeUnit(target, true);
      ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: unit.name, locked: true });
    }
  },
  "terreur-mers-iguis"(ctx, unit) {
    const targets = [...ctx.enemy.board]
      .filter((u) => u.life > 0)
      .sort((a, b) => b.attack - a.attack || b.life - a.life)
      .slice(0, 2);
    for (const t of targets) {
      freezeUnit(t, false);
      ctx.emit("freeze", { targetUid: t.uid, targetName: t.name, source: unit.name });
    }
  },
  noxis(ctx, unit) {
    let kills = 0;
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life <= 0) continue;
      enemyUnit.life -= 2;
      ctx.emit("damage_unit", { targetUid: enemyUnit.uid, amount: 2, source: unit.name });
      if (enemyUnit.life <= 0) kills += 1;
    }
    if (kills > 0) {
      buffUnit(unit, kills, 0, "Massacre de Noxis");
      ctx.emit("buff", { targetUid: unit.uid, atk: kills, life: 0, source: unit.name });
    }
  },
  amrin(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, (u) => findWeakestUnit(u, false));
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: unit.name });
    }
  },
  "bebe-dragon"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
  },
  uldrid(ctx, unit) {
    const landIdx = ctx.actor.deck.findIndex((c) => c.kind === "land");
    if (landIdx >= 0) {
      const [land] = ctx.actor.deck.splice(landIdx, 1);
      land.tapped = true;
      ctx.actor.lands.push(land);
      ctx.emit("ramp", { side: ctx.actor.side, landName: land.name, source: unit.name });
    }
  },
  "chevalier-sans-espoir"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
    ctx.healHero(ctx.actor, 1, unit.name);
  },
  nilith(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: unit.name });
    }
  },
  diablotins(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
  },
  "diablotins-joueurs"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
  },
  "magiciens-exiles"(ctx, unit) {
    ctx.drawCards(ctx.actor, 1, unit.name);
  },
  "morts-vivants"(ctx, unit) {
    ctx.summonToken(ctx.actor, "zombie-ressuscite", unit.name);
  },
  "roi-des-mers"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      freezeUnit(target, false);
      ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: unit.name });
    }
  },
  ragast(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0 && enemyUnit.life < enemyUnit.maxLife) {
        enemyUnit.life -= 2;
        ctx.emit("damage_unit", { targetUid: enemyUnit.uid, amount: 2, source: unit.name });
      }
    }
  },
  "trios-heros"(ctx, unit) {
    for (const ally of ctx.actor.board) {
      if (ally.uid !== unit.uid && ally.life > 0) {
        buffUnit(ally, 1, 1, unit.name);
      }
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 1, source: unit.name });
  },
  aldia(ctx, unit) {
    ctx.healHero(ctx.actor, 6, unit.name);
    for (const ally of ctx.actor.board) {
      if (ally.uid !== unit.uid && ally.life > 0) {
        buffUnit(ally, 1, 1, unit.name);
      }
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 1, source: unit.name });
  },
  fee(ctx, unit) {
    ctx.drawCards(ctx.actor, 1, unit.name);
  },
  "protecteurs-nature"(ctx, unit) {
    for (const ally of ctx.actor.board) {
      if (ally.uid !== unit.uid && ally.life > 0) {
        buffUnit(ally, 0, 1, unit.name);
      }
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 0, life: 1, source: unit.name });
  },
  kraken(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) freezeUnit(enemyUnit, false);
    }
    ctx.emit("freeze_board", { side: ctx.enemy.side, source: unit.name });
  },
  pirates(ctx, unit) {
    ctx.drawCards(ctx.actor, 1, unit.name);
    ctx.damageHero(ctx.actor, 1, unit.name);
  },
  umi(ctx, unit) {
    ctx.drawCards(ctx.actor, 3, unit.name);
  },
  ulgod(ctx, unit) {
    ctx.damageHero(ctx.enemy, 5, unit.name);
  },
  "zombie-villageois"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
  },
  rena(ctx, unit) {
    ctx.healHero(ctx.actor, 5, unit.name);
    for (const ally of ctx.actor.board) {
      if (ally.uid !== unit.uid && ally.life > 0) {
        buffUnit(ally, 2, 2, unit.name);
      }
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 2, life: 2, source: unit.name });
  },
  bhaal(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: unit.name });
    }
    ctx.damageHero(ctx.enemy, 3, unit.name);
  },
  "chevalier-froussard"(ctx, unit) {
    ctx.healHero(ctx.actor, 2, unit.name);
  },
  "tigre-zombie"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) {
        enemyUnit.life -= 1;
        ctx.emit("damage_unit", { targetUid: enemyUnit.uid, amount: 1, source: unit.name });
      }
    }
  },
  "homme-flammes"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, (u) => findWeakestUnit(u, false));
    if (target) {
      target.life -= 2;
      ctx.emit("damage_unit", { targetUid: target.uid, amount: 2, source: unit.name });
    }
  },
  "noxis-bhaal-fusion"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) {
        enemyUnit.life = 0;
        ctx.emit("destroy", { targetUid: enemyUnit.uid, targetName: enemyUnit.name, source: unit.name });
      }
    }
    ctx.damageHero(ctx.enemy, 5, unit.name);
  },
  "heritage-heros"(ctx, unit) {
    ctx.healHero(ctx.actor, 6, unit.name);
    for (const ally of ctx.actor.board) {
      if (ally.uid !== unit.uid && ally.life > 0) {
        buffUnit(ally, 2, 2, unit.name);
      }
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 2, life: 2, source: unit.name });
  },
  "apocalypse-umi"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) freezeUnit(enemyUnit, true);
    }
    ctx.emit("freeze_board", { side: ctx.enemy.side, source: unit.name, locked: true });
    ctx.damageHero(ctx.enemy, 5, unit.name);
  },
  aventurier(ctx, unit) {
    ctx.healHero(ctx.actor, 2, unit.name);
  },
  "envoye-bhaal"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) {
        buffUnit(enemyUnit, -1, -1, unit.name);
      }
    }
    ctx.emit("debuff_board", { side: ctx.enemy.side, atk: -1, life: -1, source: unit.name });
  },
  "homme-requin"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      freezeUnit(target, true);
      ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: unit.name, locked: true });
    }
  },
  "hero-rena"(ctx, unit) {
    for (const ally of controlledUnitsWithSubtype(ctx.actor, "Parasite", unit.uid)) {
      buffUnit(ally, 1, 1, unit.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 1, source: unit.name });
  },
  "orc-contamine"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, (u) => findWeakestUnit(u, false));
    if (target) {
      target.life -= 1;
      ctx.emit("damage_unit", { targetUid: target.uid, amount: 1, source: unit.name });
    }
  },
  "reine-parasite"(ctx, unit) {
    ctx.summonCardAsToken(ctx.actor, "parasite-larve", unit.name);
    ctx.summonCardAsToken(ctx.actor, "parasite-larve", unit.name);
  },
  "terreur-rena"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) {
        enemyUnit.life -= 3;
        ctx.emit("damage_unit", { targetUid: enemyUnit.uid, amount: 3, source: unit.name });
      }
    }
  },
  "robot-antique-mage"(ctx, unit) {
    if (hasControlledSubtype(ctx.actor, "Robot antique", unit.uid)) {
      ctx.drawCards(ctx.actor, 1, unit.name);
    }
  },
  "robot-antique-maitre-haches"(ctx, unit) {
    for (const ally of controlledUnitsWithSubtype(ctx.actor, "Robot antique", unit.uid)) {
      buffUnit(ally, 1, 0, unit.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 0, source: unit.name });
  },
  "robot-antique-creation-divine"(ctx, unit) {
    for (const ally of controlledUnitsWithSubtype(ctx.actor, "Robot antique", unit.uid)) {
      buffUnit(ally, 1, 1, unit.name);
    }
    ctx.healHero(ctx.actor, 3, unit.name);
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 1, source: unit.name });
  },
  "robot-antique-chien"(ctx, unit) {
    if (hasControlledSubtype(ctx.actor, "Robot antique", unit.uid)) {
      ctx.healHero(ctx.actor, 2, unit.name);
    }
  },
  "robot-antique-fleau-flammes"(ctx, unit) {
    for (const enemyUnit of ctx.enemy.board) {
      if (enemyUnit.life > 0) {
        enemyUnit.life -= 2;
        ctx.emit("damage_unit", { targetUid: enemyUnit.uid, amount: 2, source: unit.name });
      }
    }
  },
  "robot-antique-chasseur"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      freezeUnit(target, true);
      ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: unit.name, locked: true });
    }
  },
  "robot-antique-petit-compagnon"(ctx, unit) {
    const otherRobots = controlledUnitsWithSubtype(ctx.actor, "Robot antique", unit.uid);
    if (otherRobots.length > 0) {
      const target = findStrongestUnit(otherRobots);
      buffUnit(target, 0, 1, unit.name);
      ctx.healHero(ctx.actor, 1, unit.name);
      ctx.emit("buff", { targetUid: target.uid, atk: 0, life: 1, source: unit.name });
    }
  },
  "robot-antique-argonien"(ctx, unit, targetUid) {
    if (hasControlledSubtype(ctx.actor, "Robot antique", unit.uid)) {
      const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
      if (target) {
        freezeUnit(target, false);
        ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: unit.name });
      }
    }
  },
  "robot-antique-khajiit"(ctx, unit) {
    for (const ally of controlledUnitsWithSubtype(ctx.actor, "Robot antique", unit.uid)) {
      buffUnit(ally, 0, 1, unit.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 0, life: 1, source: unit.name });
  },
  "mage-supreme-claudia"(ctx, unit) {
    ctx.drawCards(ctx.actor, 2, unit.name);
  },
  "mage-supreme-dominica"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 2, unit.name);
    ctx.healHero(ctx.actor, 2, unit.name);
  },
  "comte-thaelion"(ctx, unit) {
    if (ctx.actor.board.some((u) => u.id === "diplomate-aethran" && u.life > 0)) {
      ctx.damageHero(ctx.enemy, 2, unit.name);
    }
  },
  "diplomate-aethran"(ctx, unit) {
    ctx.damageHero(ctx.enemy, 1, unit.name);
    if (ctx.actor.board.some((u) => u.id === "comte-thaelion" && u.life > 0)) {
      ctx.discardHighestCost(ctx.enemy, 1, unit.name);
    }
  },
  "petit-elementaire-forces-unies"(ctx, unit) {
    ctx.healHero(ctx.actor, 1, unit.name);
  },
  "rael-maitre-fielon"(ctx, unit) {
    ctx.drawCards(ctx.actor, 1, unit.name);
    for (const ally of controlledUnitsWithSubtype(ctx.actor, "Démon", unit.uid)) {
      buffUnit(ally, 1, 0, unit.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 0, source: unit.name });
  },
  "archidiable-nazar"(ctx, unit, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, (u) => findWeakestUnit(u, true));
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: unit.name });
    }
  }
};

/**
 * Effets de TOUS les 61 sorts, artefacts et enchantements.
 */
export const SPELL_EFFECTS = {
  "filet-profondeurs"(ctx,card,uid){
    const t=chooseTargetUnit(ctx.enemy.board,uid,findStrongestUnit);
    if(t){t.keywords=t.keywords.filter(k=>k.toLowerCase()!=="vol");freezeUnit(t,true);
      ctx.emit("freeze",{targetUid:t.uid,source:card.name});}
  },
  "dernier-rempart"(ctx,card){
    if(ctx.actor.life<=8)for(let i=0;i<2;i++)ctx.summonCardAsToken(ctx.actor,"archer-bordeciel",card.name);
  },
  "renforts-aube"(ctx,card){
    if(ctx.actor.board.length<ctx.enemy.board.length)for(let i=0;i<2;i++)ctx.summonCardAsToken(ctx.actor,"porte-etendard",card.name);
  },
  "fureur-divine"(ctx,card){
    for(const t of [...ctx.actor.board,...ctx.enemy.board]){
      t.life-=3;ctx.emit("damage_unit",{targetUid:t.uid,amount:3,source:card.name});
    }
  },
  "maree-inversee"(ctx,card){
    for(let i=0;i<2;i++){
      const t=findStrongestUnit(ctx.enemy.board);
      if(!t)break;
      ctx.enemy.board.splice(ctx.enemy.board.indexOf(t),1);
      if(!t.isToken)ctx.returnToHand(ctx.enemy,t);
      ctx.emit("bounce",{targetUid:t.uid,source:card.name});
    }
  },
  "pacte-survie"(ctx,card,uid){
    const t=uid?ctx.actor.board.find(u=>u.uid===uid):[...ctx.actor.board].sort((a,b)=>a.attack-b.attack)[0];
    if(t){t.life=0;ctx.healHero(ctx.actor,4,card.name);ctx.drawCards(ctx.actor,1,card.name);}
  },
  "discussion-mortelle"(ctx, card) {
    ctx.drawCards(ctx.actor, 2, card.name);
    ctx.damageHero(ctx.actor, 1, card.name);
  },
  "repos-eternel"(ctx, card) { ctx.healHero(ctx.actor, 4, card.name); },
  "epee-roi-sorcier"(ctx, card, targetUid) {
    const allies = ctx.actor.board.filter(u => u.life > 0);
    const target = targetUid ? allies.find(u => u.uid === targetUid)
      : allies.find(u => u.id === "roi-sorcier-connor") || findStrongestUnit(allies);
    if (!target) return;
    const n = target.id === "roi-sorcier-connor" ? 4 : 2;
    buffUnit(target, n, n, card.name);
    ctx.emit("buff", {targetUid:target.uid, atk:n, life:n, source:card.name});
  },
  "colere-umi"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        u.life -= 2;
        ctx.emit("damage_unit", { targetUid: u.uid, amount: 2, source: card.name });
      }
    }
  },
  "malediction-ulgod"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        u.life -= 2;
        ctx.emit("damage_unit", { targetUid: u.uid, amount: 2, source: card.name });
      }
    }
  },
  "pitie-aldia"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) u.life = u.maxLife;
    }
    ctx.emit("heal_board", { side: ctx.actor.side, source: card.name });
  },
  "benediction-du-heros"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 1, 1, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 1, source: card.name });
  },
  "vengeance-uldrid"(ctx, card, targetUid) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 1, 0, card.name);
    }
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life -= 3;
      ctx.emit("damage_unit", { targetUid: target.uid, amount: 3, source: card.name });
    }
  },
  "pierre-norne"(ctx, card) {
    ctx.drawCards(ctx.actor, 1, card.name);
    ctx.healHero(ctx.actor, 1, card.name);
  },
  "sceptre-rena"(ctx, card) {
    ctx.summonToken(ctx.actor, "gardien-nature", card.name);
  },
  "confiance-aldia"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 0, 2, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 0, life: 2, source: card.name });
  },
  "protection-umi"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) freezeUnit(u, false);
    }
    ctx.emit("freeze_board", { side: ctx.enemy.side, source: card.name });
  },
  "courroux-ulgod"(ctx, card) {
    ctx.damageHero(ctx.enemy, 3, card.name);
  },
  "retour-vie"(ctx, card) {
    ctx.resurrectFromGraveyard(ctx.actor, { count: 1, mode: "strongest", source: card.name });
  },
  abysses(ctx, card) {
    const targets = [...ctx.enemy.board]
      .filter((u) => u.life > 0)
      .sort((a, b) => b.attack - a.attack || b.life - a.life)
      .slice(0, 2);
    for (const t of targets) {
      freezeUnit(t, true);
      ctx.emit("freeze", { targetUid: t.uid, targetName: t.name, source: card.name, locked: true });
    }
  },
  "amour-rena"(ctx, card) {
    ctx.healHero(ctx.actor, 4, card.name);
  },
  "repos-heros"(ctx, card) {
    ctx.healHero(ctx.actor, 3, card.name);
    ctx.drawCards(ctx.actor, 1, card.name);
  },
  "reincarnation-divine"(ctx, card) {
    ctx.resurrectFromGraveyard(ctx.actor, { count: 2, mode: "strongest", source: card.name });
  },
  damnation(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        u.life -= 3;
        ctx.emit("damage_unit", { targetUid: u.uid, amount: 3, source: card.name });
      }
    }
  },
  "menace-abysses"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        freezeUnit(u, false);
        buffUnit(u, -1, 0, card.name);
      }
    }
    ctx.emit("freeze_board", { side: ctx.enemy.side, source: card.name });
  },
  "passe-naturel"(ctx, card) {
    ctx.drawCards(ctx.actor, 2, card.name);
    ctx.healHero(ctx.actor, 2, card.name);
  },
  "couronne-ulgod"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 1, 0, card.name);
    }
    ctx.damageHero(ctx.enemy, 2, card.name);
  },
  "ancien-corps-bhaal"(ctx, card) {
    ctx.damageHero(ctx.actor, 2, card.name);
    ctx.resurrectFromGraveyard(ctx.actor, { count: 1, mode: "strongest", source: card.name });
  },
  "esprits-vengeurs"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        u.life -= 2;
        ctx.emit("damage_unit", { targetUid: u.uid, amount: 2, source: card.name });
      }
    }
    ctx.damageHero(ctx.enemy, 2, card.name);
    ctx.healHero(ctx.actor, 2, card.name);
  },
  "ego-des-hommes"(ctx, card, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: card.name });
    }
    const remainingCount = ctx.enemy.board.filter((u) => u.life > 0).length;
    if (remainingCount > 0) {
      ctx.damageHero(ctx.enemy, remainingCount, card.name);
    }
  },
  "aucune-limite"(ctx, card) {
    const targets = [...ctx.actor.board]
      .filter((u) => u.life > 0)
      .sort((a, b) => b.attack - a.attack || b.life - a.life)
      .slice(0, 2);
    for (const t of targets) {
      buffUnit(t, 2, 0, card.name);
      ctx.emit("buff", { targetUid: t.uid, atk: 2, life: 0, source: card.name });
    }
  },
  "sommeil-menacant"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) freezeUnit(u, false);
    }
    ctx.emit("freeze_board", { side: ctx.enemy.side, source: card.name });
  },
  "terrible-decouverte"(ctx, card) {
    ctx.drawCards(ctx.actor, 2, card.name);
  },
  "generateur-antique"(ctx, card) {
    for (let i = 0; i < 3; i += 1) {
      ctx.summonCardAsToken(ctx.actor, "robot-antique-drone", card.name);
    }
  },
  "conseil-des-sages"(ctx, card) {
    ctx.drawCards(ctx.actor, 3, card.name);
  },
  "rivalite-au-dela-du-temps"(ctx, card) {
    const myBest = findStrongestUnit(ctx.actor.board);
    const enemyBest = findStrongestUnit(ctx.enemy.board);
    if (!myBest || !enemyBest) return;
    const myAtk = myBest.attack;
    const enAtk = enemyBest.attack;
    enemyBest.life -= myAtk;
    if (unitHasKeyword(myBest, "Contact mortel") && myAtk > 0) enemyBest.life = 0;
    myBest.life -= enAtk;
    if (unitHasKeyword(enemyBest, "Contact mortel") && enAtk > 0) myBest.life = 0;
    if (myBest.life > 0) buffUnit(myBest, 2, 2, card.name);
    if (enemyBest.life > 0) buffUnit(enemyBest, 2, 2, card.name);
    ctx.emit("duel", { allyUid: myBest.uid, enemyUid: enemyBest.uid, source: card.name });
  },
  "la-verite"(ctx, card) {
    ctx.discardHighestCost(ctx.enemy, 2, card.name);
    ctx.damageHero(ctx.enemy, 2, card.name);
  },
  assassinat(ctx, card, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life = 0;
      ctx.emit("destroy", { targetUid: target.uid, targetName: target.name, source: card.name });
    }
  },
  "pacte-maudit"(ctx, card) {
    ctx.damageHero(ctx.actor, 1, card.name);
    ctx.drawCards(ctx.actor, 2, card.name);
  },
  "trident-umi"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) {
        u.life -= 3;
        ctx.emit("damage_unit", { targetUid: u.uid, amount: 3, source: card.name });
      }
    }
    ctx.damageHero(ctx.enemy, 2, card.name);
  },
  desolation(ctx, card) {
    for (const u of [...ctx.actor.board, ...ctx.enemy.board]) {
      if (u.life > 0) u.life = 0;
    }
    ctx.emit("board_wipe", { source: card.name });
  },
  "livre-claudia"(ctx, card) {
    ctx.drawCards(ctx.actor, 3, card.name);
    ctx.damageHero(ctx.actor, 2, card.name);
  },
  "rencontre-agreable"(ctx, card) {
    ctx.healHero(ctx.actor, 3, card.name);
    ctx.drawCards(ctx.actor, 1, card.name);
  },
  "eclair-divin"(ctx, card, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      freezeUnit(target, true);
      ctx.emit("freeze", { targetUid: target.uid, targetName: target.name, source: card.name, locked: true });
    }
  },
  "tornade-umi"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) buffUnit(u, -1, 0, card.name);
    }
    ctx.emit("debuff_board", { side: ctx.enemy.side, atk: -1, life: 0, source: card.name });
  },
  "piege-obscur"(ctx, card) {
    ctx.damageHero(ctx.enemy, 2, card.name);
    ctx.healHero(ctx.actor, 2, card.name);
  },
  "explosion-celeste"(ctx, card) {
    let heads = 0;
    for (let i = 0; i < 4; i += 1) {
      if (ctx.rng.flipCoin()) heads += 1;
    }
    const totalDmg = heads * 2;
    ctx.emit("coinflip", { flips: 4, heads, damage: totalDmg, source: card.name });
    if (totalDmg > 0) {
      for (const u of ctx.enemy.board) {
        if (u.life > 0) {
          u.life -= totalDmg;
          ctx.emit("damage_unit", { targetUid: u.uid, amount: totalDmg, source: card.name });
        }
      }
    }
  },
  chute(ctx, card, targetUid) {
    const tappedEnemies = ctx.enemy.board.filter((u) => u.life > 0 && u.tapped);
    const fallback = tappedEnemies.length > 0
      ? findStrongestUnit(tappedEnemies)
      : findWeakestUnit(ctx.enemy.board, false);
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, () => fallback);
    if (target) {
      ctx.exileUnit(ctx.enemy, target.uid, card.name);
    }
  },
  "portail-antique"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 2, 2, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 2, life: 2, source: card.name });
  },
  "pierre-cupidite"(ctx, card) {
    ctx.drawCards(ctx.actor, 3, card.name);
    ctx.damageHero(ctx.actor, 2, card.name);
  },
  "don-des-dieux"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 1, 0, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 0, source: card.name });
  },
  "intervention-aldia"(ctx, card) {
    for (const u of ctx.enemy.board) {
      if (u.life > 0) buffUnit(u, -1, 0, card.name);
    }
    ctx.emit("debuff_board", { side: ctx.enemy.side, atk: -1, life: 0, source: card.name });
  },
  "seconde-chance"(ctx, card) {
    ctx.resurrectFromGraveyard(ctx.actor, { count: 1, mode: "random", source: card.name });
  },
  "bulle-revigorante"(ctx, card, targetUid) {
    const target = targetUid
      ? ctx.actor.board.find((u) => u.uid === targetUid && u.life > 0)
      : findMostWoundedUnit(ctx.actor.board) || findStrongestUnit(ctx.actor.board);
    if (target) {
      target.life = target.maxLife;
      ctx.emit("heal_unit", { targetUid: target.uid, targetName: target.name, source: card.name });
    }
  },
  "jamais-abandonner"(ctx, card) {
    ctx.resurrectFromGraveyard(ctx.actor, { count: 1, mode: "random", source: card.name });
  },
  "regeneration-du-mal"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) u.life = u.maxLife;
    }
    ctx.damageHero(ctx.actor, 1, card.name);
    ctx.emit("heal_board", { side: ctx.actor.side, source: card.name });
  },
  "flamme-purificatrice"(ctx, card, targetUid) {
    const target = targetUid
      ? ctx.actor.board.find((u) => u.uid === targetUid && u.life > 0)
      : findMostWoundedUnit(ctx.actor.board) || findStrongestUnit(ctx.actor.board);
    if (target) {
      target.life = target.maxLife;
      buffUnit(target, 0, 0, card.name, "Défenseur");
      ctx.emit("buff", { targetUid: target.uid, atk: 0, life: 0, keyword: "Défenseur", source: card.name });
    }
  },
  "bain-de-soleil"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 0, 2, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 0, life: 2, source: card.name });
  },
  "ultime-vengeur"(ctx, card, targetUid) {
    const target = targetUid
      ? ctx.actor.board.find((u) => u.uid === targetUid && u.life > 0)
      : findMostWoundedUnit(ctx.actor.board) || findStrongestUnit(ctx.actor.board);
    if (target) {
      target.life = target.maxLife;
      buffUnit(target, 0, 0, card.name, "Défenseur");
      ctx.emit("buff", { targetUid: target.uid, atk: 0, life: 0, keyword: "Défenseur", source: card.name });
    }
  },
  "largage-ulgod"(ctx, card) {
    ctx.summonToken(ctx.actor, "squelette-ulgod", card.name);
    ctx.summonToken(ctx.actor, "squelette-ulgod", card.name);
  },
  "tir-robot"(ctx, card, targetUid) {
    if (!hasControlledSubtype(ctx.actor, "Robot antique")) return;
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      target.life -= 3;
      ctx.emit("damage_unit", { targetUid: target.uid, amount: 3, source: card.name });
    }
    ctx.damageHero(ctx.enemy, 1, card.name);
  },
  "bouclier-antique"(ctx, card, targetUid) {
    const candidates = ctx.actor.board.filter(
      (u) => u.life > 0 && (unitHasKeyword(u, "Robot antique") || /daemon/i.test(u.id))
    );
    const target = targetUid
      ? candidates.find((u) => u.uid === targetUid)
      : findStrongestUnit(candidates);
    if (target) {
      buffUnit(target, 0, 2, card.name, "Vigilance");
      ctx.emit("buff", { targetUid: target.uid, atk: 0, life: 2, keyword: "Vigilance", source: card.name });
    }
  },
  "auto-reparation"(ctx, card) {
    for (const u of controlledUnitsWithSubtype(ctx.actor, "Robot antique")) {
      u.life = u.maxLife;
    }
    ctx.emit("heal_board", { side: ctx.actor.side, source: card.name });
  },
  metamorphose(ctx, card, targetUid) {
    const target = chooseTargetUnit(ctx.enemy.board, targetUid, findStrongestUnit);
    if (target) {
      ctx.transformUnitToToken(ctx.enemy, target.uid, "mouton-jeton", card.name);
    }
  },
  "rires-demoniaques"(ctx, card) {
    ctx.damageHero(ctx.enemy, 3, card.name);
  },
  "amitie-par-dela-mort"(ctx, card) {
    ctx.resurrectFromGraveyard(ctx.actor, { count: 1, mode: "random", source: card.name });
  },
  "danse-malefique"(ctx, card) {
    for (const u of ctx.actor.board) {
      if (u.life > 0) buffUnit(u, 1, 0, card.name);
    }
    ctx.emit("buff_board", { side: ctx.actor.side, atk: 1, life: 0, source: card.name });
  },
  "pacte-succube"(ctx, card) {
    ctx.damageHero(ctx.enemy, 2, card.name);
    ctx.healHero(ctx.actor, 2, card.name);
  },
  "parchemin-demoniste"(ctx, card) {
    ctx.drawCards(ctx.actor, 2, card.name);
  }
};

export function hasVerifiedEffect(card) {
  if (!card) return false;
  if (card.kind === "land") return Boolean(card.production && card.production.colors.length > 0);
  if (card.kind === "token") return true;
  if (card.kind === "spell") return Object.hasOwn(SPELL_EFFECTS, card.id);
  if (card.kind === "creature") {
    return Object.hasOwn(CREATURE_ETB_EFFECTS, card.id) || KEYWORD_ONLY_CREATURES.has(card.id);
  }
  return false;
}

export function cardAcceptsEnemyTarget(card) {
  return [
    "johanna", "amrin", "nilith", "roi-des-mers", "bhaal", "homme-flammes",
    "homme-requin", "orc-contamine", "robot-antique-chasseur", "robot-antique-argonien",
    "archidiable-nazar", "vengeance-uldrid", "ego-des-hommes", "assassinat",
    "filet-profondeurs", "eclair-divin", "chute", "tir-robot", "metamorphose"
  ].includes(card?.id);
}

export function cardAcceptsAllyTarget(card) {
  return ["pacte-survie", "epee-roi-sorcier", "bulle-revigorante", "flamme-purificatrice", "ultime-vengeur", "bouclier-antique"].includes(card?.id);
}
