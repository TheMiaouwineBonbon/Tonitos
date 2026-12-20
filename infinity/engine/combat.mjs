// ============================================================================
// Spellaho : INFINITY — Moteur de Combat & Glossaire des Mots-Clés
// ----------------------------------------------------------------------------
// Pur, déterministe, gère Vol, Portée, Défenseur, Célérité, Vigilance,
// Contact mortel, Lien de vie, Gel, Immortel, Parasite (riposte), et
// décompte des actes de bataille pour les Évolutions.
// ============================================================================

import { normalizeKeyword } from "./catalog.mjs";

export const KEYWORDS_GLOSSARY = Object.freeze({
  vol: {
    name: "Vol",
    icon: "🪽",
    short: "Franchit les Défenseurs terrestres.",
    detail: "Les créatures avec le Vol ne peuvent être bloquées que par des Défenseurs ayant Vol ou Portée."
  },
  portee: {
    name: "Portée",
    icon: "🏹",
    short: "Intercepte les créatures avec Vol.",
    detail: "Si cette créature est Défenseur ou cible d'interception, elle bloque aussi les attaquants dotés du Vol."
  },
  defenseur: {
    name: "Défenseur",
    icon: "🛡️",
    short: "Ne peut pas attaquer ; protège le héros.",
    detail: "Les attaquants ennemis doivent abattre les Défenseurs valides avant de pouvoir frapper ton héros ou tes autres unités."
  },
  celerite: {
    name: "Célérité",
    icon: "⚡",
    short: "Attaque dès son tour d'arrivée.",
    detail: "Ignore le mal d'invocation et peut attaquer immédiatement."
  },
  vigilance: {
    name: "Vigilance",
    icon: "👁️",
    short: "Attaque sans s'engager.",
    detail: "Peut attaquer une fois par tour tout en restant dégagée et prête à défendre."
  },
  "contact mortel": {
    name: "Contact mortel",
    icon: "☠️",
    short: "Toute créature blessée est détruite.",
    detail: "N'importe quel montant de blessures infligé en combat à une créature suffit à la détruire immédiatement."
  },
  "lien de vie": {
    name: "Lien de vie",
    icon: "❤️‍🔥",
    short: "Soigne ton héros des dégâts infligés.",
    detail: "Chaque point de dégât infligé par cette créature rend autant de points de vie à son contrôleur."
  },
  gel: {
    name: "Gel",
    icon: "❄️",
    short: "Engage et immobilise un ennemi.",
    detail: "Les effets de Gel engagent les créatures ennemies et les empêchent de se dégager au prochain tour."
  },
  immortel: {
    name: "Immortel",
    icon: "♾️",
    short: "Renaît du cimetière sous une forme supérieure.",
    detail: "Quand Daemon tombe au combat, il revient après 2 de tes tours sous sa forme suivante (+1/+1 et onde de choc)."
  },
  parasite: {
    name: "Parasite",
    icon: "🪲",
    short: "Synergie de la Ruche de Rena.",
    detail: "Compte comme membre de la Ruche pour les renforts et éclosions de Rena."
  },
  "robot antique": {
    name: "Robot antique",
    icon: "⚙️",
    short: "Synergie du Réseau Antique.",
    detail: "Active les protocoles, boucliers, réparations et tirs d'artillerie des autres Robots antiques."
  },
  demon: {
    name: "Démon",
    icon: "🔥",
    short: "Synergie de la Cour d'Ulgod.",
    detail: "Bénéficie des pactes infernaux et des bonus de Rael et Ulgod."
  },
  massacre: {
    name: "Massacre",
    icon: "⚔️",
    short: "L'excédent de dégâts frappe le héros adverse.",
    detail: "En combat INFINITY, lorsqu'une créature avec Massacre détruit une cible, le surplus de force frappe le héros adverse."
  }
});

export function unitHasKeyword(unit, keyword) {
  if (!unit) return false;
  const wanted = normalizeKeyword(keyword);
  const kws = Array.isArray(unit.keywords) ? unit.keywords : [];
  if (kws.some((k) => normalizeKeyword(k) === wanted)) return true;
  if (wanted === "robot antique" && /robot antique/i.test(`${unit.name || ""} ${unit.type || ""}`)) return true;
  if (wanted === "parasite" && /parasite/i.test(`${unit.name || ""} ${unit.type || ""}`)) return true;
  if (wanted === "demon" && /démon|demon|diablotin|archidiable|fielon|fiélon/i.test(`${unit.name || ""} ${unit.type || ""}`)) return true;
  return false;
}

export function hasControlledSubtype(side, subtype, excludeUid = null) {
  return (side?.board || []).some((u) => u.uid !== excludeUid && unitHasKeyword(u, subtype));
}

export function controlledUnitsWithSubtype(side, subtype, excludeUid = null) {
  return (side?.board || []).filter((u) => u.uid !== excludeUid && unitHasKeyword(u, subtype));
}

export function canUnitAttack(unit) {
  if (!unit || unit.life <= 0) return false;
  if (unit.tapped) return false;
  if (unit.attackedThisTurn) return false;
  if (unit.attack <= 0) return false;
  if (unitHasKeyword(unit, "Défenseur")) return false;
  if (unit.summoningSick && !unitHasKeyword(unit, "Célérité")) return false;
  return true;
}

/**
 * Retourne les cibles légales d'attaque pour un attaquant :
 * - Si l'adversaire contrôle des Défenseurs capables d'intercepter l'attaquant
 *   (tous les Défenseurs contre une unité au sol ; uniquement les Défenseurs
 *   avec Vol ou Portée contre une unité avec Vol), SEULS ces Défenseurs sont
 *   ciblables.
 * - Sinon, le héros adverse ET toutes les créatures adverses sont ciblables.
 */
export function legalAttackTargets(attacker, enemySide) {
  if (!canUnitAttack(attacker) || !enemySide) {
    return { hero: false, units: [] };
  }
  const enemyUnits = (enemySide.board || []).filter((u) => u.life > 0);
  const isFlying = unitHasKeyword(attacker, "Vol");

  const blockers = enemyUnits.filter((u) => {
    if (!unitHasKeyword(u, "Défenseur")) return false;
    if (isFlying) return unitHasKeyword(u, "Vol") || unitHasKeyword(u, "Portée");
    return true;
  });

  if (blockers.length > 0) {
    return {
      hero: false,
      units: blockers.map((u) => u.uid),
      forcedByDefenders: true
    };
  }

  return {
    hero: true,
    units: enemyUnits.map((u) => u.uid),
    forcedByDefenders: false
  };
}

export function parasiteRecoilDamage(defenderSide) {
  return (defenderSide?.board || []).filter((u) => u.id === "parasite" && u.life > 0).length * 2;
}

/**
 * Résout une attaque d'une créature contre le héros adverse ou une créature adverse.
 * Retourne un résumé structuré des dégâts, soins (Lien de vie), surplus (Massacre),
 * riposte Parasite et morts pour mise à jour d'état & animations.
 */
export function resolveUnitAttack(attacker, targetUnit, attackerSide, defenderSide) {
  const events = [];
  const atkPower = Math.max(0, Number(attacker.attack || 0));
  const hasLifelink = unitHasKeyword(attacker, "Lien de vie");
  const hasDeathtouch = unitHasKeyword(attacker, "Contact mortel");
  const hasMassacre = unitHasKeyword(attacker, "Massacre");
  const hasVigilance = unitHasKeyword(attacker, "Vigilance");

  attacker.attackedThisTurn = true;
  if (!hasVigilance) attacker.tapped = true;

  let heroDamageDealt = 0;
  let attackerHeal = 0;
  let defenderHeal = 0;
  let killedEnemyUnit = false;

  if (!targetUnit) {
    // Attaque directe sur le héros adverse
    defenderSide.life -= atkPower;
    heroDamageDealt += atkPower;
    events.push({
      type: "attack_hero",
      attackerUid: attacker.uid,
      attackerName: attacker.name,
      damage: atkPower,
      targetSide: defenderSide.side
    });
    if (hasLifelink && atkPower > 0) {
      attackerSide.life += atkPower;
      attackerHeal += atkPower;
      events.push({ type: "heal", side: attackerSide.side, amount: atkPower, source: attacker.name });
    }
  } else {
    // Combat créature contre créature (dégâts simultanés)
    const defPower = Math.max(0, Number(targetUnit.attack || 0));
    const defLifelink = unitHasKeyword(targetUnit, "Lien de vie");
    const defDeathtouch = unitHasKeyword(targetUnit, "Contact mortel");
    const targetHpBefore = targetUnit.life;

    const excessDamage = hasMassacre && atkPower > targetHpBefore ? atkPower - targetHpBefore : 0;

    targetUnit.life -= atkPower;
    if (hasDeathtouch && atkPower > 0 && targetUnit.life > 0) {
      targetUnit.life = 0;
    }

    attacker.life -= defPower;
    if (defDeathtouch && defPower > 0 && attacker.life > 0) {
      attacker.life = 0;
    }

    events.push({
      type: "combat",
      attackerUid: attacker.uid,
      attackerName: attacker.name,
      defenderUid: targetUnit.uid,
      defenderName: targetUnit.name,
      damageToDefender: atkPower,
      damageToAttacker: defPower
    });

    if (hasLifelink && atkPower > 0) {
      attackerSide.life += atkPower;
      attackerHeal += atkPower;
      events.push({ type: "heal", side: attackerSide.side, amount: atkPower, source: attacker.name });
    }
    if (defLifelink && defPower > 0) {
      defenderSide.life += defPower;
      defenderHeal += defPower;
      events.push({ type: "heal", side: defenderSide.side, amount: defPower, source: targetUnit.name });
    }

    if (targetUnit.life <= 0) {
      killedEnemyUnit = true;
      attacker.kills = (attacker.kills || 0) + 1;
      if (excessDamage > 0) {
        defenderSide.life -= excessDamage;
        heroDamageDealt += excessDamage;
        events.push({
          type: "trample",
          attackerUid: attacker.uid,
          attackerName: attacker.name,
          damage: excessDamage,
          targetSide: defenderSide.side
        });
      }
    }
  }

  // Effet passif de la carte "Parasite" (7 mana, 9/10) : chaque attaquant subit 2 blessures après combat
  const recoil = parasiteRecoilDamage(defenderSide);
  if (recoil > 0 && attacker.life > 0) {
    attacker.life -= recoil;
    events.push({
      type: "recoil",
      targetUid: attacker.uid,
      targetName: attacker.name,
      damage: recoil,
      source: "Parasite"
    });
  }

  return {
    events,
    heroDamageDealt,
    attackerHeal,
    defenderHeal,
    killedEnemyUnit
  };
}

export function findStrongestUnit(units, predicate = null) {
  const list = (units || []).filter((u) => u.life > 0 && (!predicate || predicate(u)));
  if (list.length === 0) return null;
  return [...list].sort(
    (a, b) =>
      b.attack - a.attack ||
      b.life - a.life ||
      (b.cost || 0) - (a.cost || 0) ||
      String(a.uid).localeCompare(String(b.uid))
  )[0];
}

export function findWeakestUnit(units, byLifeOnly = false) {
  const list = (units || []).filter((u) => u.life > 0);
  if (list.length === 0) return null;
  return [...list].sort((a, b) => {
    if (byLifeOnly) {
      return a.life - b.life || a.attack - b.attack || String(a.uid).localeCompare(String(b.uid));
    }
    return a.attack - b.attack || a.life - b.life || String(a.uid).localeCompare(String(b.uid));
  })[0];
}

export function findMostWoundedUnit(units) {
  const list = (units || []).filter((u) => u.life > 0 && u.life < u.maxLife);
  if (list.length === 0) return null;
  return [...list].sort(
    (a, b) =>
      (b.maxLife - b.life) - (a.maxLife - a.life) ||
      b.attack - a.attack ||
      String(a.uid).localeCompare(String(b.uid))
  )[0];
}
