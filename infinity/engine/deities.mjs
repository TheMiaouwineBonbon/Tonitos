// ============================================================================
// Spellaho : INFINITY — Innovation 1 : L'Ascension Divine
// ----------------------------------------------------------------------------
// Chaque joueur choisit une divinité protectrice d'Aetheria.
// Quatre stades d'éveil :
//   I   — Présence       (2 pts) : effet passif léger
//   II  — Influence      (5 pts) : pouvoir divin activable (1/tour)
//   III — Manifestation  (8 pts) : transformation du champ de bataille
//   IV  — Ascension     (12 pts) : invocation directe de la Divinité !
//
// Contre-jeu stratégique :
//   - Infliger >= 4 dégâts au héros adverse en un tour brise 1 pt d'Ascension.
//   - Action "Rupture Runique" (2 mana, 1 fois tous les 2 tours) : retire 2 pts
//     d'Ascension à la divinité adverse.
// ============================================================================

export const ASCENSION_THRESHOLDS = Object.freeze({
  PRESENCE: 2,
  INFLUENCE: 5,
  MANIFESTATION: 8,
  ASCENSION: 12
});

export const DEITIES = Object.freeze([
  {
    id: "aldia",
    cardId: "aldia",
    name: "Aldia",
    title: "Déesse de Lumière",
    color: "Blanc",
    image: "../Images/Dieux/Aldia.webp",
    music: "../Sons/Musiques/amour-d-aldia.mp3",
    themeKey: "light",
    awakeningDesc: "+1 à la première créature jouée du tour et +1 par créature jouée avec Défenseur ou Vigilance. Les soins apportent aussi de l’éveil.",
    stages: [
      { stage: 1, name: "Présence — Aube Bienveillante", pts: 2, desc: "Au début de ton tour, si tu contrôles au moins une créature, tu gagnes 1 PV." },
      { stage: 2, name: "Influence — Grâce Solaire", pts: 5, desc: "Pouvoir actif (1/tour) : Soigne 2 PV à ton héros et +0/+1 à ta créature la plus faible." },
      { stage: 3, name: "Manifestation — Colonnes de Lumière", pts: 8, desc: "Tes créatures invoquées arrivent avec +1/+1. Le plateau s'illumine d'or." },
      { stage: 4, name: "Ascension — Descente d'Aldia", pts: 12, desc: "Invoque Aldia, Déesse de Lumière (6/9 Vol, Lien de vie) gratuitement !" }
    ],
    lore: "Gardienne de la lumière primordiale d'Aetheria, Aldia récompense ceux qui protègent les innocents et résistent aux ténèbres."
  },
  {
    id: "bhaal",
    cardId: "bhaal",
    name: "Bhaal",
    title: "Dieu de la Mort",
    color: "Noir",
    image: "../infinity/art27/bhaal.webp",
    music: "../Sons/Musiques/danse-malefique.mp3",
    themeKey: "dark",
    awakeningDesc: "Gagne de l'éveil lorsque des créatures meurent, sont sacrifiées ou lors de pactes de sang.",
    stages: [
      { stage: 1, name: "Présence — Écho du Trépas", pts: 2, desc: "La première fois qu'une créature meurt à ton tour, le héros adverse perd 1 PV." },
      { stage: 2, name: "Influence — Moisson d'Âmes", pts: 5, desc: "Pouvoir actif (1/tour) : Perds 1 PV pour piocher 1 carte et infliger 2 dégâts au héros adverse." },
      { stage: 3, name: "Manifestation — Autel Nécrotique", pts: 8, desc: "Tes créatures gagnent +1 force à leur arrivée. Des âmes hantent le cimetière." },
      { stage: 4, name: "Ascension — Avènement de Bhaal", pts: 12, desc: "Invoque Bhaal, Dieu de la Mort (9/8 Contact mortel, Massacre) gratuitement !" }
    ],
    lore: "Seigneur du cycle funeste, Bhaal transforme chaque perte en puissance pure et scelle les pactes les plus sombres."
  },
  {
    id: "ulgod",
    cardId: "ulgod",
    name: "Ulgod",
    title: "Dieu de l'Enfer",
    color: "Rouge",
    image: "../infinity/art27/ulgod.webp",
    music: "../Sons/Musiques/danse-malefique.mp3",
    themeKey: "fire",
    awakeningDesc: "Gagne de l'éveil en infligeant des dégâts directs au héros adverse ou en attaquant.",
    stages: [
      { stage: 1, name: "Présence — Braise d'Assaut", pts: 2, desc: "Ta première créature invoquée à chaque tour gagne +1 force." },
      { stage: 2, name: "Influence — Trait Infernal", pts: 5, desc: "Pouvoir actif (1/tour) : Inflige 2 blessures à la créature adverse la plus faible, ou 2 au héros adverse si le plateau ennemi est vide." },
      { stage: 3, name: "Manifestation — Fissures Volcaniques", pts: 8, desc: "Toutes tes créatures invoquées gagnent Célérité et +1 force. La lave fissure l'autel." },
      { stage: 4, name: "Ascension — Courroux d'Ulgod", pts: 12, desc: "Invoque Ulgod, Dieu de l'Enfer (9/8 Célérité, Massacre, 5 dégâts au héros) gratuitement !" }
    ],
    lore: "Souverain des légions infernales, Ulgod méprise l'hésitation et embrase le champ de bataille pour les audacieux."
  },
  {
    id: "umi",
    cardId: "umi",
    name: "Umi",
    title: "Dieu des Océans",
    color: "Bleu",
    image: "../Images/Dieux/Umi.webp",
    music: "../Sons/Musiques/tristesse-d-umi.mp3",
    themeKey: "water",
    awakeningDesc: "+1 par sort et +1 par effet de pioche supplémentaire. La pioche normale de début de tour ne compte pas.",
    stages: [
      { stage: 1, name: "Présence — Flux des Marées", pts: 2, desc: "Quand tu joues ton 2e sort de la partie (puis tous les 2 sorts), tu pioches 1 carte." },
      { stage: 2, name: "Influence — Emprise Glaciale", pts: 5, desc: "Pouvoir actif (1/tour) : Engage (gèle) la créature adverse la plus puissante." },
      { stage: 3, name: "Manifestation — Runes Abyssales", pts: 8, desc: "Tes sorts coûtent 1 mana générique de moins. Les runes bleues illuminent la pierre." },
      { stage: 4, name: "Ascension — Ras-de-Marée d'Umi", pts: 12, desc: "Invoque Umi, Dieu des Océans (5/8 Gel, pioche 3 cartes) gratuitement !" }
    ],
    lore: "Maître des profondeurs et du savoir ancien, Umi récompense la maîtrise du rythme et l'anticipation glaciale."
  },
  {
    id: "rena",
    cardId: "rena",
    name: "Rena",
    title: "Déesse de la Nature",
    color: "Vert",
    image: "../Images/Dieux/Rena.webp",
    music: "../Sons/Musiques/balade-de-rena.mp3",
    themeKey: "earth",
    awakeningDesc: "+1 par terrain posé et +1 à la première créature jouée chaque tour. Les jetons ne comptent pas.",
    stages: [
      { stage: 1, name: "Présence — Sève Primordiale", pts: 2, desc: "Chaque terrain que tu poses rend 1 PV à ton héros." },
      { stage: 2, name: "Influence — Éclosion de la Canopée", pts: 5, desc: "Pouvoir actif (1/tour) : Invoque un Gardien de la nature 2/2 avec Portée." },
      { stage: 3, name: "Manifestation — Racines Vivantes", pts: 8, desc: "Tes créatures invoquées gagnent +0/+2 et Portée. Les racines envahissent l'autel." },
      { stage: 4, name: "Ascension — Éveil de Rena", pts: 12, desc: "Invoque Rena, Déesse de la Nature (8/10 Portée, +2/+2 aux alliés, +5 PV) gratuitement !" }
    ],
    lore: "Cœur sauvage d'Aetheria et mère de la Ruche comme de la Canopée, Rena fait triompher la vie indomptable."
  },
  {
    id: "nilith",
    cardId: "nilith",
    name: "Nilith",
    title: "Déesse des Ombres",
    color: "Noir",
    image: "../Images/Dieux/Nilith.webp",
    music: "../Sons/Musiques/mystery.mp3",
    themeKey: "dark",
    awakeningDesc: "+2 par sort. La chute des créatures ennemies, la réanimation et la défausse adverse apportent aussi de l’éveil.",
    stages: [
      { stage: 1, name: "Présence — Murmure d'Éclipse", pts: 2, desc: "Au début de ton tour, si ton cimetière contient au moins 3 cartes, l'ennemi perd 1 PV et tu gagnes 1 PV." },
      { stage: 2, name: "Influence — Voile des Ombres", pts: 5, desc: "Pouvoir actif (1/tour) : Affaiblit la créature ennemie la plus forte de -2/-0 (ou réanime si ton cimetière a une créature et l'ennemi est vide)." },
      { stage: 3, name: "Manifestation — Nuit Éternelle", pts: 8, desc: "Chaque créature adverse invoquée subit -1/-0. Un voile d'ombre recouvre le duel." },
      { stage: 4, name: "Ascension — Jugement de Nilith", pts: 12, desc: "Invoque Nilith, Déesse des Ombres (5/7 Vol, Contact mortel, détruit le plus fort ennemi) gratuitement !" }
    ],
    lore: "Souveraine du crépuscule et des secrets enfouis, Nilith retourne les forces de ses ennemis contre eux-mêmes."
  }
]);

export function getDeity(id) {
  return DEITIES.find((d) => d.id === id) || DEITIES[0];
}

export function defaultDeityForColors(colors = []) {
  if (colors.includes("Blanc") && colors.includes("Vert")) return "aldia";
  if (colors.includes("Rouge") && colors.includes("Noir")) return "ulgod";
  if (colors.includes("Bleu") && colors.includes("Vert")) return "rena";
  if (colors.includes("Noir") && colors.includes("Blanc")) return "nilith";
  if (colors.includes("Rouge") && colors.includes("Bleu")) return "umi";
  if (colors.includes("Blanc") && colors.includes("Bleu")) return "aldia";
  if (colors.includes("Bleu") && colors.includes("Noir")) return "nilith";
  if (colors.includes("Noir") && colors.includes("Vert")) return "bhaal";
  if (colors.includes("Rouge") && colors.includes("Vert")) return "rena";
  if (colors.includes("Blanc") && colors.includes("Rouge")) return "ulgod";
  const first = colors[0];
  const match = DEITIES.find((d) => d.color === first);
  return match ? match.id : "aldia";
}

export function stageForPoints(points) {
  if (points >= ASCENSION_THRESHOLDS.ASCENSION) return 4;
  if (points >= ASCENSION_THRESHOLDS.MANIFESTATION) return 3;
  if (points >= ASCENSION_THRESHOLDS.INFLUENCE) return 2;
  if (points >= ASCENSION_THRESHOLDS.PRESENCE) return 1;
  return 0;
}

export function createDeityState(deityId) {
  const def = getDeity(deityId);
  return {
    id: def.id,
    points: 0,
    stage: 0,
    ascended: false,
    powerUsedThisTurn: false,
    ruptureCooldown: 0,
    presenceTriggeredThisTurn: false,
    spellsCastCount: 0
  };
}
