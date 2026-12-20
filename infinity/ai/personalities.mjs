// ============================================================================
// Spellaho : INFINITY — 5 Difficultés & 6 Personnalités Stratégiques d'IA
// ----------------------------------------------------------------------------
// Même en difficulté Divinité, l'IA joue uniquement avec les informations
// visibles par un joueur normal (jamais de triche sur la main ou la pioche).
// ============================================================================

export const AI_DIFFICULTIES = Object.freeze({
  initie: {
    id: "initie",
    name: "Initié",
    icon: "🌱",
    desc: "Idéal pour apprendre : décisions simples et erreurs occasionnelles.",
    noise: 9,
    lookaheadDepth: 0,
    useRupture: false,
    useOptimalTrades: false
  },
  aventurier: {
    id: "aventurier",
    name: "Aventurier",
    icon: "⚔️",
    desc: "Utilise correctement ses terrains, capacités et pouvoirs divins.",
    noise: 4,
    lookaheadDepth: 0,
    useRupture: false,
    useOptimalTrades: true
  },
  stratege: {
    id: "stratege",
    name: "Stratège",
    icon: "🧠",
    desc: "Évalue les échanges de créatures, les synergies et les coups létaux.",
    noise: 1.5,
    lookaheadDepth: 1,
    useRupture: true,
    useOptimalTrades: true
  },
  archimage: {
    id: "archimage",
    name: "Archimage",
    icon: "🔮",
    desc: "Simule des séquences d'actions complètes pour maximiser la valeur du tour.",
    noise: 0.4,
    lookaheadDepth: 2,
    useRupture: true,
    useOptimalTrades: true
  },
  divinite: {
    id: "divinite",
    name: "Divinité",
    icon: "👑",
    desc: "Recherche tactique avancée, gestion fine de l'Ascension et zéro erreur — sans jamais tricher.",
    noise: 0,
    lookaheadDepth: 2,
    useRupture: true,
    useOptimalTrades: true
  }
});

export const AI_PERSONALITIES = Object.freeze({
  ulgod: {
    id: "ulgod",
    name: "Ulgod",
    title: "Seigneur du Brasier",
    avatar: "../infinity/art27/ulgod.webp",
    defaultDeckId: "rouge-noir-ulgod",
    defaultDeityId: "ulgod",
    style: "Pression agressive, contrôle des échanges et finition fulgurante.",
    weights: { heroDamage: 1.45, boardControl: 1.05, lifeValue: 0.75, cardAdvantage: 0.9, ascension: 1.15, fusionBias: 1.0, evoBranch: "offensive" }
  },
  bhaal: {
    id: "bhaal",
    name: "Bhaal",
    title: "Moissonneur d'Âmes",
    avatar: "../infinity/art27/bhaal.webp",
    defaultDeckId: "rouge-noir",
    defaultDeityId: "bhaal",
    style: "Sacrifices calculés, destruction ciblée et réanimation.",
    weights: { heroDamage: 1.15, boardControl: 1.3, lifeValue: 0.85, cardAdvantage: 1.1, ascension: 1.25, fusionBias: 1.3, evoBranch: "offensive" }
  },
  daemon: {
    id: "daemon",
    name: "Daemon",
    title: "Aventurier Immortel",
    avatar: "../infinity/art27/aventurier-mythique-daemon.webp",
    defaultDeckId: "blanc-bleu",
    defaultDeityId: "aldia",
    style: "Synergies antiques, endurance et évolutions successives.",
    weights: { heroDamage: 0.95, boardControl: 1.25, lifeValue: 1.2, cardAdvantage: 1.15, ascension: 1.05, fusionBias: 1.25, evoBranch: "protective" }
  },
  umi: {
    id: "umi",
    name: "UMI",
    title: "Architecte des Marées",
    avatar: "../Images/Dieux/Umi.webp",
    defaultDeckId: "rouge-bleu",
    defaultDeityId: "umi",
    style: "Gel tactique, pioche massive et préparation de sorts dévastateurs.",
    weights: { heroDamage: 1.0, boardControl: 1.2, lifeValue: 1.05, cardAdvantage: 1.45, ascension: 1.3, fusionBias: 1.1, evoBranch: "protective" }
  },
  aldia: {
    id: "aldia",
    name: "Aldia",
    title: "Gardienne de Lumière",
    avatar: "../Images/Dieux/Aldia.webp",
    defaultDeckId: "blanc-vert",
    defaultDeityId: "aldia",
    style: "Protection des alliés, soins continus et punition des agressions.",
    weights: { heroDamage: 0.9, boardControl: 1.3, lifeValue: 1.45, cardAdvantage: 1.0, ascension: 1.25, fusionBias: 1.05, evoBranch: "protective" }
  },
  noxis: {
    id: "noxis",
    name: "Noxis",
    title: "Tisseur de Fusions",
    avatar: "../Images/Noxis Drathis_sans_watermark.webp",
    defaultDeckId: "noir-blanc",
    defaultDeityId: "nilith",
    style: "Combinaisons, affaiblissement de la main adverse et fusions décisives.",
    weights: { heroDamage: 1.1, boardControl: 1.25, lifeValue: 1.0, cardAdvantage: 1.2, ascension: 1.2, fusionBias: 1.5, evoBranch: "offensive" }
  }
});

export function getDifficulty(id) {
  return AI_DIFFICULTIES[id] || AI_DIFFICULTIES.stratege;
}

export function getPersonality(id) {
  return AI_PERSONALITIES[id] || AI_PERSONALITIES.ulgod;
}
