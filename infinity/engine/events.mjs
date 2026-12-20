// ============================================================================
// Spellaho : INFINITY — Innovation 4 : Les Événements d'Aetheria
// ----------------------------------------------------------------------------
// Activables en mode Chaos d'Aetheria, Entraînement et Expédition.
// Chaque événement est ANNONCÉ 1 tour à l'avance pour permettre aux joueurs
// d'adapter leur stratégie avant sa résolution !
// ============================================================================

export const AETHERIA_EVENTS = Object.freeze([
  {
    id: "eclipse",
    name: "Éclipse d'Aetheria",
    icon: "🌑",
    theme: "dark",
    telegraph: "Au prochain tour, l'Éclipse draine 2 PV aux deux héros et affaiblit les créatures (-1 force).",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        ctx.damageHero(side, 2, "Éclipse d'Aetheria");
        for (const u of side.board) {
          if (u.life > 0) u.attack = Math.max(0, u.attack - 1);
        }
      }
    }
  },
  {
    id: "pluie-meteores",
    name: "Pluie de Météores",
    icon: "☄️",
    theme: "fire",
    telegraph: "Au prochain tour, des météores infligent 2 blessures à TOUTES les créatures sur le plateau.",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        for (const u of state.sides[sideName].board) {
          if (u.life > 0) {
            u.life -= 2;
            ctx.emit("damage_unit", { targetUid: u.uid, amount: 2, source: "Pluie de Météores" });
          }
        }
      }
    }
  },
  {
    id: "tempete-mana",
    name: "Tempête de Mana",
    icon: "⚡",
    theme: "water",
    telegraph: "Au prochain tour, les deux joueurs reçoivent +2 mana générique bonus et piochent 1 carte.",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        side.bonusMana += 2;
        ctx.drawCards(side, 1, "Tempête de Mana");
      }
    }
  },
  {
    id: "reveil-anciens",
    name: "Réveil des Anciens",
    icon: "⚙️",
    theme: "neutral",
    telegraph: "Au prochain tour, chaque joueur reçoit un Robot antique drone 1/1 et +1/+1 sur ses créatures.",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        ctx.summonCardAsToken(side, "robot-antique-drone", "Réveil des Anciens");
        for (const u of side.board) {
          if (u.life > 0) {
            u.attack += 1;
            u.maxLife += 1;
            u.life += 1;
          }
        }
      }
    }
  },
  {
    id: "benediction-divine",
    name: "Bénédiction Divine",
    icon: "✨",
    theme: "light",
    telegraph: "Au prochain tour, les deux joueurs gagnent +3 PV et +2 points d'Ascension Divine.",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        ctx.healHero(side, 3, "Bénédiction Divine");
        ctx.addAscension(side, 2, "Bénédiction Divine");
      }
    }
  },
  {
    id: "invasion-demoniaque",
    name: "Invasion Démoniaque",
    icon: "🔥",
    theme: "fire",
    telegraph: "Au prochain tour, deux Squelettes d'Ulgod 1/1 surgissent dans chaque camp.",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        ctx.summonToken(side, "squelette-ulgod", "Invasion Démoniaque");
        ctx.summonToken(side, "squelette-ulgod", "Invasion Démoniaque");
      }
    }
  },
  {
    id: "fracture-temporelle",
    name: "Fracture Temporelle",
    icon: "⏳",
    theme: "water",
    telegraph: "Au prochain tour, toutes les créatures engagées se dégagent immédiatement et perdent leur mal d'invocation.",
    resolve(state) {
      for (const sideName of ["player", "opponent"]) {
        for (const u of state.sides[sideName].board) {
          u.tapped = false;
          u.frozenTurns = 0;
          u.summoningSick = false;
          u.attackedThisTurn = false;
        }
      }
    }
  },
  {
    id: "ouverture-neant",
    name: "Ouverture du Néant",
    icon: "🌀",
    theme: "dark",
    telegraph: "Au prochain tour, chaque joueur réanime une créature aléatoire de son cimetière (ou pioche 1 carte si vide).",
    resolve(state, ctx) {
      for (const sideName of ["player", "opponent"]) {
        const side = state.sides[sideName];
        const hasCreature = side.graveyard.some((c) => c.kind === "creature");
        if (hasCreature) {
          ctx.resurrectFromGraveyard(side, { count: 1, mode: "random", source: "Ouverture du Néant" });
        } else {
          ctx.drawCards(side, 1, "Ouverture du Néant");
        }
      }
    }
  }
]);

export function getAetheriaEvent(id) {
  return AETHERIA_EVENTS.find((e) => e.id === id) || null;
}

export function pickNextAetheriaEvent(rng, excludeId = null) {
  const pool = AETHERIA_EVENTS.filter((e) => e.id !== excludeId);
  return rng.pick(pool) || AETHERIA_EVENTS[0];
}
