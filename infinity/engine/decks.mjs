// ============================================================================
// Spellaho : INFINITY — Les 20 decks officiels
//                       + Validateur & Assistant Stratégique de Deck
// ----------------------------------------------------------------------------
// Tous les decks verrouillés de la v1 (Jugement des Ombres, Tempête de Braise)
// sont maintenant terminés et jouables, ainsi que les 4 paires manquantes
// (Légion de l'Aube, Abysses de l'Oubli, Racines du Néant, Fureur Primordiale) !
// ============================================================================

import { defaultDeityForColors } from "./deities.mjs";
import { landProduction, manaRequirements } from "./mana.mjs";

export const DECK_SIZE = 60;
export const MIN_DECK_SIZE = 40;
export const MAX_COPIES_NONLAND = 4;
export const MAX_COPIES_LEGENDARY = 2;

export function copyLimit(card) {
  if(card.kind==="land")return card.id==="lac-bleu"?5:4;
  if(["bhaal-terrestre","aldia-terrestre","rena-terrestre","nilith-terrestre","umi-terrestre","ulgod-terrestre","epee-roi-sorcier","roi-sorcier-connor","kraken","reincarnation-divine","terreur-rena","reine-parasite","parasite","desolation"].includes(card.id)||card.rarity==="Mythique")return 1;
  if(card.isLegendary||card.rarity==="Légendaire")return MAX_COPIES_LEGENDARY;
  return card.rarity==="Rare"?3:MAX_COPIES_NONLAND;
}

export const OFFICIAL_DECKS = Object.freeze([
{
  "id": "blanc-vert",
  "name": "Serment de la Canopée",
  "colors": [
    "Blanc",
    "Vert"
  ],
  "deityId": "aldia",
  "archetype": "Armée, soins et croissance",
  "coverCardId": "uldrid",
  "description": "Un rempart lumineux qui fait croître ses forces tout en soignant ton héros jusqu'à l'Ascension d'Aldia.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "monde-au-dessus", "copies": 3 },
      { "id": "sanctuaire-merveilleux", "copies": 3 },
      { "id": "sentier-uldrid", "copies": 4 },
      { "id": "paradis-uldrid", "copies": 3 },
      { "id": "temple-antique-naturel", "copies": 3 },
      { "id": "champ-deux-couronnes", "copies": 2 },
      { "id": "royaume-paisible", "copies": 2 }
    ],
    "creatures": [
      { "id": "chevalier-froussard", "copies": 2 },
      { "id": "guerrier-lapin", "copies": 3 },
      { "id": "petit-elementaire-forces-unies", "copies": 1 },
      { "id": "fee", "copies": 2 },
      { "id": "dyklanne", "copies": 1 },
      { "id": "protecteurs-nature", "copies": 3 },
      { "id": "marinehote", "copies": 1 },
      { "id": "centaure", "copies": 1 },
      { "id": "ours-hibou", "copies": 2 },
      { "id": "johanna", "copies": 1 },
      { "id": "trios-heros", "copies": 1 },
      { "id": "uldrid", "copies": 1 },
      { "id": "terreur-rena", "copies": 1 },
      { "id": "archer-bordeciel", "copies": 1 },
      { "id": "griffon", "copies": 1 },
      { "id": "golem-pierre", "copies": 1 }
    ],
    "spells": [
      { "id": "eclair-divin", "copies": 3 },
      { "id": "pierre-norne", "copies": 1 },
      { "id": "rencontre-agreable", "copies": 2 },
      { "id": "chute", "copies": 2 },
      { "id": "benediction-du-heros", "copies": 1 },
      { "id": "vengeance-uldrid", "copies": 1 },
      { "id": "metamorphose", "copies": 1 },
      { "id": "repos-eternel", "copies": 2 }
    ]
  }
},
{
  "id": "blanc-bleu",
  "name": "Héritage des Anciens",
  "colors": [
    "Blanc",
    "Bleu"
  ],
  "deityId": "aldia",
  "archetype": "Robots antiques, gel et savoir de Daemon",
  "coverCardId": "aventurier-mythique-daemon",
  "description": "Réseau de Robots antiques synergiques protégé par les boucliers lumineux et l'immortalité de Daemon.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "monde-au-dessus", "copies": 4 },
      { "id": "temple-antique-aube-polaire", "copies": 4 },
      { "id": "temple-antique-mers", "copies": 4 },
      { "id": "ile-marees", "copies": 4 },
      { "id": "ville-enneigee", "copies": 4 }
    ],
    "creatures": [
      { "id": "robot-antique-petit-compagnon", "copies": 4 },
      { "id": "robot-antique-chien", "copies": 4 },
      { "id": "robot-antique-argonien", "copies": 4 },
      { "id": "robot-antique-gardien", "copies": 3 },
      { "id": "robot-antique-chasseur", "copies": 1 },
      { "id": "roi-des-mers", "copies": 1 },
      { "id": "petit-elementaire-eau", "copies": 1 },
      { "id": "aventurier-mythique-daemon", "copies": 1 },
      { "id": "robot-antique-creation-divine", "copies": 1 },
      { "id": "robot-saccageur", "copies": 2 },
      { "id": "tourelle-antique", "copies": 1 }
    ],
    "spells": [
      { "id": "tir-robot", "copies": 4 },
      { "id": "bouclier-antique", "copies": 2 },
      { "id": "terrible-decouverte", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "auto-reparation", "copies": 2 },
      { "id": "trident-umi", "copies": 1 }
    ]
  }
},
{
  "id": "noir-blanc",
  "name": "Jugement des Ombres",
  "colors": [
    "Noir",
    "Blanc"
  ],
  "deityId": "nilith",
  "archetype": "Drainage, contrôle, lien de vie et réanimation",
  "coverCardId": "nilith",
  "description": "Combine la discipline protectrice de la Lumière et les pactes implacables de Nilith pour épuiser l'adversaire.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "sanctuaire-merveilleux", "copies": 4 },
      { "id": "cimetiere", "copies": 4 },
      { "id": "manoir-dracul", "copies": 4 },
      { "id": "cathedrale-unite", "copies": 4 },
      { "id": "capitale-mythalor", "copies": 2 },
      { "id": "capitale-madorr", "copies": 2 }
    ],
    "creatures": [
      { "id": "guerrier-squelette", "copies": 4 },
      { "id": "aventurier", "copies": 2 },
      { "id": "animal-bhaal", "copies": 4 },
      { "id": "mort-vivant-bouclier", "copies": 3 },
      { "id": "chevalier-errant", "copies": 2 },
      { "id": "robot-antique-petit-compagnon", "copies": 2 },
      { "id": "valerius", "copies": 2 },
      { "id": "mage-supreme-dominica", "copies": 1 },
      { "id": "aventurier-mythique-daemon", "copies": 1 },
      { "id": "nilith", "copies": 1 },
      { "id": "roi-sorcier-connor", "copies": 1 },
      { "id": "abomination", "copies": 1 }
    ],
    "spells": [
      { "id": "pacte-maudit", "copies": 2 },
      { "id": "eclair-divin", "copies": 2 },
      { "id": "assassinat", "copies": 4 },
      { "id": "benediction-du-heros", "copies": 1 },
      { "id": "intervention-aldia", "copies": 1 },
      { "id": "discussion-mortelle", "copies": 1 },
      { "id": "epee-roi-sorcier", "copies": 1 }
    ]
  }
},
{
  "id": "blanc-rouge",
  "name": "Légion de l'Aube",
  "colors": [
    "Blanc",
    "Rouge"
  ],
  "deityId": "ulgod",
  "archetype": "Offensive coordonnée, célérité et bénédictions",
  "coverCardId": "trios-heros",
  "description": "Une avant-garde fulgurante soutenue par les chants de guerre de la Lumière et les frappes ardentes.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "conseil-des-heros", "copies": 4 },
      { "id": "monde-celeste-azure", "copies": 3 },
      { "id": "volcan-rouge", "copies": 3 },
      { "id": "forge-elfique-volcanique", "copies": 4 },
      { "id": "avant-poste-desertique", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-chat-flammes", "copies": 4 },
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "chevalier-errant", "copies": 3 },
      { "id": "petit-chevalier-aligator", "copies": 2 },
      { "id": "robot-antique-petit-compagnon", "copies": 2 },
      { "id": "bebe-dragon", "copies": 3 },
      { "id": "homme-flammes", "copies": 2 },
      { "id": "comte-thaelion", "copies": 1 },
      { "id": "griffon", "copies": 1 },
      { "id": "trios-heros", "copies": 1 },
      { "id": "robot-antique-aigle", "copies": 1 },
      { "id": "archer-bordeciel", "copies": 2 },
      { "id": "porte-etendard", "copies": 2 },
      { "id": "chasseur-dragons", "copies": 1 }
    ],
    "spells": [
      { "id": "largage-ulgod", "copies": 3 },
      { "id": "danse-malefique", "copies": 2 },
      { "id": "benediction-du-heros", "copies": 1 },
      { "id": "courroux-ulgod", "copies": 1 },
      { "id": "flamme-purificatrice", "copies": 2 },
      { "id": "eclair-divin", "copies": 1 },
      { "id": "renforts-aube", "copies": 1 }
    ]
  }
},
{
  "id": "bleu-noir",
  "name": "Abysses de l'Oubli",
  "colors": [
    "Bleu",
    "Noir"
  ],
  "deityId": "nilith",
  "archetype": "Contrôle abyssal, défausse et résurrection",
  "coverCardId": "mage-supreme-claudia",
  "description": "Gèle les menaces ennemies, détruit leur main et fait ressurgir les horreurs des profondeurs.",
  "list": {
    "lands": [
      { "id": "oceania-cite-sous-marine", "copies": 4 },
      { "id": "lac-bleu", "copies": 5 },
      { "id": "ruines-sous-marine", "copies": 4 },
      { "id": "cimetiere", "copies": 4 },
      { "id": "lac-putride", "copies": 4 },
      { "id": "grotte-du-mal", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-elementaire-eau", "copies": 3 },
      { "id": "guerrier-squelette", "copies": 1 },
      { "id": "defenseur-des-mers", "copies": 3 },
      { "id": "pirates", "copies": 1 },
      { "id": "magiciens-exiles", "copies": 1 },
      { "id": "poisson-mangeur", "copies": 1 },
      { "id": "ninja-toits", "copies": 2 },
      { "id": "roi-des-mers", "copies": 1 },
      { "id": "mage-supreme-claudia", "copies": 1 },
      { "id": "mage-supreme-dominica", "copies": 1 },
      { "id": "kraken", "copies": 1 },
      { "id": "sirenes", "copies": 1 }
    ],
    "spells": [
      { "id": "pacte-maudit", "copies": 3 },
      { "id": "tornade-umi", "copies": 2 },
      { "id": "assassinat", "copies": 4 },
      { "id": "terrible-decouverte", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "trident-umi", "copies": 1 },
      { "id": "livre-claudia", "copies": 1 },
      { "id": "filet-profondeurs", "copies": 1 },
      { "id": "maree-inversee", "copies": 2 }
    ]
  }
},
{
  "id": "rouge-bleu",
  "name": "Tempête de Braise",
  "colors": [
    "Rouge",
    "Bleu"
  ],
  "deityId": "umi",
  "archetype": "Sorts en chaîne, tempo, gel et dégâts directs",
  "coverCardId": "umi",
  "description": "Un déluge de sorts qui paralyse les créatures adverses tout en alimentant une tempête de dégâts directs.",
  "list": {
    "lands": [
      { "id": "volcan-rouge", "copies": 3 },
      { "id": "riviere-toukamon", "copies": 4 },
      { "id": "tempete-bleue", "copies": 4 },
      { "id": "trone-des-mers", "copies": 4 },
      { "id": "volcan-marin", "copies": 4 },
      { "id": "port-gronnak", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-chat-flammes", "copies": 4 },
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "petit-elementaire-eau", "copies": 3 },
      { "id": "defenseur-des-mers", "copies": 2 },
      { "id": "bebe-dragon", "copies": 2 },
      { "id": "mage-supreme-claudia", "copies": 1 },
      { "id": "umi", "copies": 1 },
      { "id": "adepte-claudia", "copies": 2 },
      { "id": "umi-terrestre", "copies": 1 },
      { "id": "homme-flammes", "copies": 3 },
      { "id": "dragon-rouge-ulgod", "copies": 1 }
    ],
    "spells": [
      { "id": "terrible-decouverte", "copies": 1 },
      { "id": "courroux-ulgod", "copies": 1 },
      { "id": "largage-ulgod", "copies": 3 },
      { "id": "tornade-umi", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "trident-umi", "copies": 4 },
      { "id": "explosion-celeste", "copies": 1 },
      { "id": "maree-inversee", "copies": 1 }
    ]
  }
},
{
  "id": "bleu-vert",
  "name": "Vengeance de la Ruche",
  "colors": [
    "Bleu",
    "Vert"
  ],
  "deityId": "rena",
  "archetype": "Parasites de Rena, éclosions et marées",
  "coverCardId": "reine-parasite",
  "description": "Un essaim organique qui submerge le terrain et profite de la pioche bleue pour faire éclore Rena.",
  "list": {
    "lands": [
      { "id": "entree-ruche", "copies": 4 },
      { "id": "nid-ruche", "copies": 4 },
      { "id": "temple-antique-naturel", "copies": 4 },
      { "id": "temple-antique-mers", "copies": 4 },
      { "id": "foret-oceanique", "copies": 4 },
      { "id": "oceania-cite-sous-marine", "copies": 4 }
    ],
    "creatures": [
      { "id": "parasite-larve", "copies": 3 },
      { "id": "parasite-renard", "copies": 3 },
      { "id": "centaure", "copies": 3 },
      { "id": "zombie-parasite", "copies": 2 },
      { "id": "protecteurs-nature", "copies": 2 },
      { "id": "chevalier-parasite", "copies": 3 },
      { "id": "orc-contamine", "copies": 1 },
      { "id": "gardien-parasite", "copies": 2 },
      { "id": "hero-rena", "copies": 1 },
      { "id": "reine-parasite", "copies": 1 },
      { "id": "parasite", "copies": 1 },
      { "id": "rena", "copies": 1 },
      { "id": "golem-pierre", "copies": 1 },
      { "id": "robot-antique-mage", "copies": 1 }
    ],
    "spells": [
      { "id": "sceptre-rena", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "amour-rena", "copies": 1 },
      { "id": "tornade-umi", "copies": 1 },
      { "id": "passe-naturel", "copies": 2 },
      { "id": "terrible-decouverte", "copies": 1 },
      { "id": "sommeil-menacant", "copies": 1 },
      { "id": "bulle-revigorante", "copies": 1 }
    ]
  }
},
{
  "id": "rouge-noir",
  "name": "Pacte des Cendres",
  "colors": [
    "Rouge",
    "Noir"
  ],
  "deityId": "bhaal",
  "archetype": "Dégâts rapides, drain, destruction et Fusion Noxis-Bhaal",
  "coverCardId": "noxis",
  "description": "Pressions constantes, pactes sanglants et possibilité d'unir Noxis et Bhaal en une entité apocalyptique.",
  "list": {
    "lands": [
      { "id": "cimetiere", "copies": 4 },
      { "id": "royaume-noxis", "copies": 4 },
      { "id": "lac-ulgod", "copies": 4 },
      { "id": "volcan-rouge", "copies": 4 },
      { "id": "capitale-madorr", "copies": 2 },
      { "id": "temple-antique-desert", "copies": 2 },
      { "id": "empire-bhaal", "copies": 2 },
      { "id": "forge-du-mal", "copies": 2 }
    ],
    "creatures": [
      { "id": "animal-bhaal", "copies": 2 },
      { "id": "demon-defenseur", "copies": 2 },
      { "id": "petit-elementaire-feu", "copies": 3 },
      { "id": "petit-elementaire-obscur", "copies": 3 },
      { "id": "gardien-enflamme", "copies": 3 },
      { "id": "diablotins", "copies": 2 },
      { "id": "mort-vivant-bouclier", "copies": 2 },
      { "id": "envoye-bhaal", "copies": 1 },
      { "id": "comte-thaelion", "copies": 1 },
      { "id": "diplomate-aethran", "copies": 1 },
      { "id": "noxis", "copies": 1 },
      { "id": "bhaal", "copies": 1 },
      { "id": "archer-squelette", "copies": 2 }
    ],
    "spells": [
      { "id": "largage-ulgod", "copies": 2 },
      { "id": "rires-demoniaques", "copies": 1 },
      { "id": "pacte-maudit", "copies": 2 },
      { "id": "assassinat", "copies": 2 },
      { "id": "explosion-celeste", "copies": 2 },
      { "id": "piege-obscur", "copies": 1 },
      { "id": "flamme-purificatrice", "copies": 1 },
      { "id": "pacte-survie", "copies": 1 }
    ]
  }
},
{
  "id": "noir-vert",
  "name": "Racines du Néant",
  "colors": [
    "Noir",
    "Vert"
  ],
  "deityId": "bhaal",
  "archetype": "Décomposition, hordes et renaissance perpétuelle",
  "coverCardId": "tigre-zombie",
  "description": "Rien ne meurt vraiment : tes créatures parasitaires et morts-vivantes reviennent sans cesse du cimetière.",
  "list": {
    "lands": [
      { "id": "cimetiere", "copies": 4 },
      { "id": "lac-putride", "copies": 4 },
      { "id": "muraille-nazeroth", "copies": 4 },
      { "id": "prairie-verte", "copies": 4 },
      { "id": "premier-arbre", "copies": 4 },
      { "id": "jardin-sureleve", "copies": 2 },
      { "id": "portail-autre-monde", "copies": 2 }
    ],
    "creatures": [
      { "id": "animal-bhaal", "copies": 3 },
      { "id": "guerrier-squelette", "copies": 3 },
      { "id": "zombie-parasite", "copies": 4 },
      { "id": "zombie-villageois", "copies": 3 },
      { "id": "morts-vivants", "copies": 3 },
      { "id": "centaure", "copies": 2 },
      { "id": "tigre-zombie", "copies": 2 },
      { "id": "ours-hibou", "copies": 1 },
      { "id": "uldrid", "copies": 1 },
      { "id": "terreur-rena", "copies": 1 },
      { "id": "abomination", "copies": 1 }
    ],
    "spells": [
      { "id": "amitie-par-dela-mort", "copies": 2 },
      { "id": "rencontre-agreable", "copies": 3 },
      { "id": "bain-de-soleil", "copies": 1 },
      { "id": "assassinat", "copies": 2 },
      { "id": "retour-vie", "copies": 2 },
      { "id": "esprits-vengeurs", "copies": 2 }
    ]
  }
},
{
  "id": "rouge-vert",
  "name": "Fureur Primordiale",
  "colors": [
    "Rouge",
    "Vert"
  ],
  "deityId": "rena",
  "archetype": "Accélération, célérité et créatures colossales",
  "coverCardId": "terreur-rena",
  "description": "Enchaîne les assauts sauvages dès le tour 1 puis écrase la table sous les colosses de la nature et du feu.",
  "list": {
    "lands": [
      { "id": "volcan-rouge", "copies": 4 },
      { "id": "volcan-infinie", "copies": 4 },
      { "id": "forge-elfique-volcanique", "copies": 4 },
      { "id": "paradis-uldrid", "copies": 4 },
      { "id": "riviere-manhil", "copies": 4 },
      { "id": "montagnes-merveilleuses", "copies": 4 }
    ],
    "creatures": [
      { "id": "guerrier-lapin", "copies": 4 },
      { "id": "petit-chat-flammes", "copies": 1 },
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "parasite-renard", "copies": 1 },
      { "id": "protecteurs-nature", "copies": 2 },
      { "id": "orcs", "copies": 4 },
      { "id": "orc-contamine", "copies": 2 },
      { "id": "bebe-dragon", "copies": 2 },
      { "id": "ours-hibou", "copies": 2 },
      { "id": "uldrid", "copies": 1 },
      { "id": "robot-antique-maitre-haches", "copies": 1 },
      { "id": "robot-antique-fleau-flammes", "copies": 1 },
      { "id": "terreur-rena", "copies": 1 },
      { "id": "golem-pierre", "copies": 2 }
    ],
    "spells": [
      { "id": "danse-malefique", "copies": 1 },
      { "id": "amour-rena", "copies": 2 },
      { "id": "rencontre-agreable", "copies": 1 },
      { "id": "passe-naturel", "copies": 1 },
      { "id": "vengeance-uldrid", "copies": 2 },
      { "id": "aucune-limite", "copies": 1 },
      { "id": "couronne-ulgod", "copies": 1 },
      { "id": "damnation", "copies": 1 }
    ]
  }
},
{
  "id": "rouge-noir-ulgod",
  "name": "Cour d'Ulgod",
  "colors": [
    "Rouge",
    "Noir"
  ],
  "deityId": "ulgod",
  "archetype": "Démons, pactes et invocation du Dieu de l'Enfer",
  "coverCardId": "ulgod",
  "description": "Les légions infernales de Nazar, Rael, Amrin et Ragast convergent pour invoquer Ulgod.",
  "list": {
    "lands": [
      { "id": "carnaval-des-morts", "copies": 4 },
      { "id": "tour-de-nazar", "copies": 4 },
      { "id": "lac-ulgod", "copies": 4 },
      { "id": "village-demoniaque", "copies": 4 },
      { "id": "forge-du-mal", "copies": 4 },
      { "id": "gouffre-namor", "copies": 4 }
    ],
    "creatures": [
      { "id": "diablotins-joueurs", "copies": 4 },
      { "id": "gardien-nazar", "copies": 3 },
      { "id": "demon-defenseur", "copies": 3 },
      { "id": "demon-executeur", "copies": 3 },
      { "id": "dragon-rouge-ulgod", "copies": 2 },
      { "id": "gardien-enflamme", "copies": 2 },
      { "id": "rael-maitre-fielon", "copies": 1 },
      { "id": "archidiable-nazar", "copies": 1 },
      { "id": "amrin", "copies": 1 },
      { "id": "ragast", "copies": 1 },
      { "id": "ulgod-terrestre", "copies": 1 },
      { "id": "diablotins", "copies": 2 }
    ],
    "spells": [
      { "id": "largage-ulgod", "copies": 4 },
      { "id": "rires-demoniaques", "copies": 1 },
      { "id": "amitie-par-dela-mort", "copies": 2 },
      { "id": "danse-malefique", "copies": 1 },
      { "id": "pacte-succube", "copies": 2 },
      { "id": "parchemin-demoniste", "copies": 2 }
    ]
  }
},
{
  "id": "royaume-connor",
  "name": "Le Royaume du Roi Sorcier",
  "colors": [
    "Noir",
    "Blanc"
  ],
  "deityId": "nilith",
  "archetype": "Équipement, résurrection et escorte",
  "coverCardId": "roi-sorcier-connor",
  "description": "Équipement, résurrection et escorte.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "sanctuaire-merveilleux", "copies": 4 },
      { "id": "cimetiere", "copies": 4 },
      { "id": "manoir-dracul", "copies": 4 },
      { "id": "cathedrale-unite", "copies": 2 },
      { "id": "capitale-mythalor", "copies": 2 },
      { "id": "capitale-madorr", "copies": 4 }
    ],
    "creatures": [
      { "id": "guerrier-squelette", "copies": 4 },
      { "id": "aventurier", "copies": 2 },
      { "id": "animal-bhaal", "copies": 4 },
      { "id": "mort-vivant-bouclier", "copies": 3 },
      { "id": "chevalier-errant", "copies": 2 },
      { "id": "valerius", "copies": 2 },
      { "id": "mage-supreme-dominica", "copies": 1 },
      { "id": "aventurier-mythique-daemon", "copies": 1 },
      { "id": "nilith", "copies": 1 },
      { "id": "roi-sorcier-connor", "copies": 1 },
      { "id": "abomination", "copies": 1 },
      { "id": "gargouille-maudite", "copies": 1 },
      { "id": "robot-saccageur", "copies": 3 }
    ],
    "spells": [
      { "id": "pacte-maudit", "copies": 1 },
      { "id": "eclair-divin", "copies": 2 },
      { "id": "assassinat", "copies": 4 },
      { "id": "epee-roi-sorcier", "copies": 1 },
      { "id": "retour-vie", "copies": 1 },
      { "id": "discussion-mortelle", "copies": 1 }
    ]
  }
},
{
  "colors": [
    "Bleu"
  ],
  "deityId": "umi",
  "list": {
    "lands": [
      { "id": "oceania-cite-sous-marine", "copies": 4 },
      { "id": "ruines-sous-marine", "copies": 4 },
      { "id": "lac-bleu", "copies": 4 },
      { "id": "tempete-bleue", "copies": 4 },
      { "id": "temple-antique-mers", "copies": 3 },
      { "id": "capitale-gronnak", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-elementaire-eau", "copies": 4 },
      { "id": "pirates", "copies": 4 },
      { "id": "poisson-mangeur", "copies": 3 },
      { "id": "homme-requin", "copies": 4 },
      { "id": "tueur-requin", "copies": 2 },
      { "id": "roi-des-mers", "copies": 1 },
      { "id": "umi-terrestre", "copies": 1 },
      { "id": "umi", "copies": 1 },
      { "id": "robot-saccageur", "copies": 3 },
      { "id": "kraken", "copies": 1 },
      { "id": "petit-elementaire-forces-unies", "copies": 4 },
      { "id": "robot-antique-drone", "copies": 1 }
    ],
    "spells": [
      { "id": "colere-umi", "copies": 3 },
      { "id": "trident-umi", "copies": 4 },
      { "id": "maree-inversee", "copies": 1 }
    ]
  },
  "id": "profondeurs-umi",
  "name": "Les Profondeurs d’UMI",
  "coverCardId": "umi-terrestre",
  "archetype": "Requins, sirènes et contrôle des marées",
  "description": "Requins, sirènes et contrôle des marées."
},
{
  "id": "forge-eternelle",
  "name": "La Forge Éternelle",
  "colors": [
    "Blanc",
    "Bleu"
  ],
  "deityId": "aldia",
  "archetype": "Résonance et reconstruction",
  "coverCardId": "robot-saccageur",
  "description": "Résonance et reconstruction.",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "monde-au-dessus", "copies": 4 },
      { "id": "temple-antique-aube-polaire", "copies": 4 },
      { "id": "temple-antique-mers", "copies": 4 },
      { "id": "ile-marees", "copies": 4 },
      { "id": "ville-enneigee", "copies": 4 }
    ],
    "creatures": [
      { "id": "robot-antique-petit-compagnon", "copies": 4 },
      { "id": "robot-antique-chien", "copies": 4 },
      { "id": "robot-antique-argonien", "copies": 4 },
      { "id": "robot-antique-gardien", "copies": 3 },
      { "id": "robot-antique-chasseur", "copies": 1 },
      { "id": "aventurier-mythique-daemon", "copies": 1 },
      { "id": "robot-antique-creation-divine", "copies": 1 },
      { "id": "robot-saccageur", "copies": 3 },
      { "id": "tourelle-antique", "copies": 1 },
      { "id": "robot-antique-drone", "copies": 2 }
    ],
    "spells": [
      { "id": "tir-robot", "copies": 4 },
      { "id": "benediction-du-heros", "copies": 1 },
      { "id": "terrible-decouverte", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "auto-reparation", "copies": 2 },
      { "id": "trident-umi", "copies": 1 }
    ]
  }
},
{
  "colors": [
    "Rouge"
  ],
  "deityId": "ulgod",
  "list": {
    "lands": [
      { "id": "forge-elfique-volcanique", "copies": 4 },
      { "id": "volcan-infinie", "copies": 4 },
      { "id": "riviere-toukamon", "copies": 4 },
      { "id": "volcan-rouge", "copies": 4 },
      { "id": "temple-antique-desert", "copies": 4 },
      { "id": "avant-poste-desertique", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "diablotins", "copies": 1 },
      { "id": "gardien-enflamme", "copies": 3 },
      { "id": "homme-flammes", "copies": 1 },
      { "id": "bebe-dragon", "copies": 2 },
      { "id": "dragon-rouge-ulgod", "copies": 1 },
      { "id": "amrin", "copies": 1 },
      { "id": "ragast", "copies": 1 },
      { "id": "ulgod-terrestre", "copies": 1 },
      { "id": "chasseur-dragons", "copies": 3 },
      { "id": "robot-antique-aigle", "copies": 2 }
    ],
    "spells": [
      { "id": "largage-ulgod", "copies": 4 },
      { "id": "explosion-celeste", "copies": 1 },
      { "id": "courroux-ulgod", "copies": 4 },
      { "id": "fureur-divine", "copies": 3 },
      { "id": "couronne-ulgod", "copies": 2 },
      { "id": "malediction-ulgod", "copies": 4 }
    ]
  },
  "id": "trone-enfers",
  "name": "Le Trône des Enfers",
  "coverCardId": "ulgod-terrestre",
  "archetype": "Flammes, dragons et dégâts directs",
  "description": "Flammes, dragons et dégâts directs."
},
{
  "colors": [
    "Noir"
  ],
  "deityId": "nilith",
  "list": {
    "lands": [
      { "id": "cimetiere", "copies": 4 },
      { "id": "lac-putride", "copies": 4 },
      { "id": "manoir-dracul", "copies": 4 },
      { "id": "laboratoire-noir", "copies": 4 },
      { "id": "royaume-noxis", "copies": 4 },
      { "id": "village-demoniaque", "copies": 4 }
    ],
    "creatures": [
      { "id": "guerrier-squelette", "copies": 1 },
      { "id": "animal-bhaal", "copies": 1 },
      { "id": "mort-vivant-bouclier", "copies": 3 },
      { "id": "archer-squelette", "copies": 1 },
      { "id": "gargouille-maudite", "copies": 2 },
      { "id": "morts-vivants", "copies": 1 },
      { "id": "ninja-toits", "copies": 1 },
      { "id": "mage-supreme-dominica", "copies": 1 },
      { "id": "nilith", "copies": 1 },
      { "id": "abomination", "copies": 1 },
      { "id": "chevalier-sans-espoir", "copies": 1 },
      { "id": "nilith-terrestre", "copies": 1 }
    ],
    "spells": [
      { "id": "assassinat", "copies": 3 },
      { "id": "pacte-maudit", "copies": 2 },
      { "id": "livre-claudia", "copies": 3 },
      { "id": "piege-obscur", "copies": 4 },
      { "id": "pacte-survie", "copies": 3 },
      { "id": "retour-vie", "copies": 3 },
      { "id": "discussion-mortelle", "copies": 3 }
    ]
  },
  "id": "toile-nilith",
  "name": "La Toile de Nilith",
  "coverCardId": "nilith",
  "archetype": "Pièges, sacrifices et morts-vivants",
  "description": "Pièges, sacrifices et morts-vivants."
},
{
  "colors": [
    "Vert"
  ],
  "deityId": "rena",
  "list": {
    "lands": [
      { "id": "paradis-uldrid", "copies": 4 },
      { "id": "riviere-manhil", "copies": 4 },
      { "id": "sentier-uldrid", "copies": 4 },
      { "id": "champ-coquelicots", "copies": 4 },
      { "id": "prairie-verte", "copies": 4 },
      { "id": "entree-ruche", "copies": 4 }
    ],
    "creatures": [
      { "id": "guerrier-lapin", "copies": 1 },
      { "id": "parasite-larve", "copies": 1 },
      { "id": "parasite-renard", "copies": 1 },
      { "id": "fee", "copies": 1 },
      { "id": "centaure", "copies": 3 },
      { "id": "protecteurs-nature", "copies": 1 },
      { "id": "golem-pierre", "copies": 3 },
      { "id": "ours-hibou", "copies": 2 },
      { "id": "rena", "copies": 1 },
      { "id": "uldrid", "copies": 1 },
      { "id": "terreur-rena", "copies": 1 },
      { "id": "parasite", "copies": 1 },
      { "id": "hero-rena", "copies": 1 },
      { "id": "rena-terrestre", "copies": 1 }
    ],
    "spells": [
      { "id": "rencontre-agreable", "copies": 4 },
      { "id": "passe-naturel", "copies": 4 },
      { "id": "vengeance-uldrid", "copies": 3 },
      { "id": "bain-de-soleil", "copies": 3 },
      { "id": "sceptre-rena", "copies": 2 },
      { "id": "amour-rena", "copies": 1 }
    ]
  },
  "id": "enfants-rena",
  "name": "Les Enfants de Rena",
  "coverCardId": "rena",
  "archetype": "Croissance de la forêt et compagnons",
  "description": "Croissance de la forêt et compagnons."
},
{
  "colors": [
    "Blanc"
  ],
  "deityId": "aldia",
  "list": {
    "lands": [
      { "id": "chateau-bordeciel", "copies": 4 },
      { "id": "chateau-luxurieux", "copies": 4 },
      { "id": "monde-au-dessus", "copies": 4 },
      { "id": "monde-celeste-azure", "copies": 4 },
      { "id": "temple-antique-aube-polaire", "copies": 4 },
      { "id": "capitale-mythalor", "copies": 4 }
    ],
    "creatures": [
      { "id": "chevalier-froussard", "copies": 1 },
      { "id": "archer-bordeciel", "copies": 2 },
      { "id": "chevalier-errant", "copies": 2 },
      { "id": "porte-etendard", "copies": 3 },
      { "id": "aventurier", "copies": 1 },
      { "id": "petit-elementaire-blanc", "copies": 2 },
      { "id": "griffon", "copies": 2 },
      { "id": "johanna", "copies": 1 },
      { "id": "marinehote", "copies": 1 },
      { "id": "aldia", "copies": 1 },
      { "id": "petit-chevalier-aligator", "copies": 2 },
      { "id": "aldia-terrestre", "copies": 1 }
    ],
    "spells": [
      { "id": "eclair-divin", "copies": 2 },
      { "id": "benediction-du-heros", "copies": 2 },
      { "id": "chute", "copies": 2 },
      { "id": "renforts-aube", "copies": 3 },
      { "id": "dernier-rempart", "copies": 3 },
      { "id": "repos-eternel", "copies": 3 },
      { "id": "pitie-aldia", "copies": 2 }
    ]
  },
  "id": "ordre-aldia",
  "name": "L’Ordre d’Aldia",
  "coverCardId": "aldia",
  "archetype": "Chevaliers, soins et formation",
  "description": "Chevaliers, soins et formation."
},
{
  "id": "heritiers-bhaal",
  "name": "Les Héritiers de Bhaal",
  "colors": [
    "Rouge",
    "Noir"
  ],
  "deityId": "bhaal",
  "archetype": "Fusion de Noxis et Bhaal",
  "coverCardId": "noxis",
  "description": "Fusion de Noxis et Bhaal.",
  "list": {
    "lands": [
      { "id": "cimetiere", "copies": 4 },
      { "id": "royaume-noxis", "copies": 4 },
      { "id": "lac-ulgod", "copies": 4 },
      { "id": "volcan-rouge", "copies": 4 },
      { "id": "capitale-madorr", "copies": 2 },
      { "id": "temple-antique-desert", "copies": 2 },
      { "id": "empire-bhaal", "copies": 2 },
      { "id": "forge-du-mal", "copies": 2 }
    ],
    "creatures": [
      { "id": "animal-bhaal", "copies": 2 },
      { "id": "demon-defenseur", "copies": 2 },
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "petit-elementaire-obscur", "copies": 3 },
      { "id": "gardien-enflamme", "copies": 3 },
      { "id": "diablotins", "copies": 1 },
      { "id": "mort-vivant-bouclier", "copies": 2 },
      { "id": "envoye-bhaal", "copies": 3 },
      { "id": "noxis", "copies": 1 },
      { "id": "bhaal", "copies": 1 },
      { "id": "archer-squelette", "copies": 2 },
      { "id": "bhaal-terrestre", "copies": 1 }
    ],
    "spells": [
      { "id": "largage-ulgod", "copies": 2 },
      { "id": "pacte-maudit", "copies": 2 },
      { "id": "assassinat", "copies": 2 },
      { "id": "explosion-celeste", "copies": 2 },
      { "id": "piege-obscur", "copies": 1 },
      { "id": "pacte-survie", "copies": 2 },
      { "id": "livre-claudia", "copies": 2 }
    ]
  }
},
{
  "id": "academie-claudia",
  "name": "L’Académie de Claudia",
  "colors": [
    "Rouge",
    "Bleu"
  ],
  "deityId": "umi",
  "archetype": "Surcharge et sorts en chaîne",
  "coverCardId": "mage-supreme-claudia",
  "description": "Surcharge et sorts en chaîne.",
  "list": {
    "lands": [
      { "id": "volcan-rouge", "copies": 3 },
      { "id": "riviere-toukamon", "copies": 4 },
      { "id": "tempete-bleue", "copies": 4 },
      { "id": "trone-des-mers", "copies": 4 },
      { "id": "volcan-marin", "copies": 4 },
      { "id": "port-gronnak", "copies": 4 }
    ],
    "creatures": [
      { "id": "petit-chat-flammes", "copies": 4 },
      { "id": "petit-elementaire-feu", "copies": 2 },
      { "id": "petit-elementaire-eau", "copies": 3 },
      { "id": "defenseur-des-mers", "copies": 2 },
      { "id": "mage-supreme-claudia", "copies": 2 },
      { "id": "adepte-claudia", "copies": 4 },
      { "id": "umi-terrestre", "copies": 1 },
      { "id": "homme-flammes", "copies": 3 }
    ],
    "spells": [
      { "id": "terrible-decouverte", "copies": 2 },
      { "id": "largage-ulgod", "copies": 3 },
      { "id": "tornade-umi", "copies": 2 },
      { "id": "colere-umi", "copies": 2 },
      { "id": "trident-umi", "copies": 4 },
      { "id": "explosion-celeste", "copies": 2 },
      { "id": "maree-inversee", "copies": 1 }
    ]
  }
}
]);

export function getOfficialDeck(id) {
  return OFFICIAL_DECKS.find((d) => d.id === id) || OFFICIAL_DECKS[0];
}

/**
 * Expands a deck specification ({ list: { lands, creatures, spells } } OR { entries: [{id, copies}] })
 * into an array of catalog card definitions.
 */
export function expandDeckCards(deckSpec, catalog) {
  const result = [];
  const entries = deckSpec.entries
    ? deckSpec.entries
    : [
        ...(deckSpec.list?.lands || []),
        ...(deckSpec.list?.creatures || []),
        ...(deckSpec.list?.spells || [])
      ];

  for (const item of entries) {
    const card = catalog.get(item.id);
    if (!card) {
      throw new Error(`Carte inconnue dans le deck "${deckSpec.name || deckSpec.id}": ${item.id}`);
    }
    const copies = Math.max(1, Number(item.copies || 1));
    for (let i = 0; i < copies; i += 1) {
      result.push(card);
    }
  }
  return result;
}

/**
 * Analyse et valide un deck (officiel ou personnalisé) :
 * taille, limites d'exemplaires, courbe de mana, répartition couleurs/types,
 * conseils stratégiques intelligents.
 */
export function analyzeDeck(entries, catalog) {
  const counts = new Map();
  let total = 0;
  let lands = 0;
  let creatures = 0;
  let spells = 0;
  const curve = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, "6+": 0 };
  const colorPips = { Blanc: 0, Bleu: 0, Noir: 0, Rouge: 0, Vert: 0 };
  const landSources = { Blanc: 0, Bleu: 0, Noir: 0, Rouge: 0, Vert: 0 };
  const errors = [];
  const advice = [];

  for (const { id, copies } of entries) {
    const n = Math.max(0, Math.trunc(Number(copies || 0)));
    if (n === 0) continue;
    const card = catalog.get(id);
    if (!card) {
      errors.push(`Carte introuvable : ${id}`);
      continue;
    }
    if (card.kind === "token" || card.isSpecialSummon) {
      errors.push(`"${card.name}" ne peut pas être incluse directement dans le deck principal.`);
      continue;
    }

    const prev = counts.get(id) || 0;
    const next = prev + n;
    counts.set(id, next);

    if (next > copyLimit(card)) {
      errors.push(`"${card.name}" dépasse la limite de ${copyLimit(card)} exemplaires (${next}).`);
    }

    total += n;
    if (card.kind === "land") {
      lands += n;
      const prod = landProduction(card);
      for (const c of prod.colors) landSources[c] += n * (prod.mode === "all" ? 1 : prod.amount);
    } else if (card.kind === "creature") {
      creatures += n;
    } else if (card.kind === "spell") {
      spells += n;
    }

    if (card.kind !== "land") {
      const req = manaRequirements(card);
      const bucket = req.total >= 6 ? "6+" : req.total;
      curve[bucket] += n;
      for (const [color, amount] of req.colored) {
        colorPips[color] += amount * n;
      }
    }
  }

  if (total < MIN_DECK_SIZE) {
    errors.push(`Le deck contient ${total} cartes (minimum ${MIN_DECK_SIZE}, recommandé ${DECK_SIZE}).`);
  }
  if (total > DECK_SIZE) {
    errors.push(`Le deck dépasse ${DECK_SIZE} cartes (${total}).`);
  }

  // Conseils tactiques basés sur les règles (Assistant Deckbuilder)
  const nonLands = creatures + spells;
  const earlyPlays = curve[1] + curve[2];
  const heavyPlays = curve[5] + curve["6+"];
  const idealLandRatio = total > 0 ? Math.round(total * 0.4) : 24;

  if (lands < Math.floor(total * 0.33)) {
    advice.push(`Tu n'as que ${lands} terrains : vise autour de ${idealLandRatio} pour éviter les blocages de mana.`);
  } else if (lands > Math.ceil(total * 0.48)) {
    advice.push(`Tu as ${lands} terrains : tu risques de piocher trop de terrains en fin de partie.`);
  }
  if (nonLands > 0 && earlyPlays < 8) {
    advice.push("Peu de cartes à 1-2 mana : tu risques de manquer d'actions durant les trois premiers tours.");
  }
  if (heavyPlays >= 10) {
    advice.push(`Ton deck contient ${heavyPlays} cartes très coûteuses (5+ mana). Pense à ajouter de la pioche ou de l'accélération.`);
  }
  if (creatures < Math.floor(nonLands * 0.4)) {
    advice.push("Peu de créatures : ajoute des Défenseurs ou des invocateurs de jetons pour tenir le plateau.");
  }
  for (const color of Object.keys(colorPips)) {
    if (colorPips[color] > 0 && landSources[color] < Math.min(12,Math.max(4,Math.ceil(colorPips[color]/3)))) {
      advice.push(`Tes cartes demandent du mana ${color}, mais tu n'as que ${landSources[color]} sources ${color} !`);
    }
  }

  const activeColors = Object.entries(colorPips)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c);

  return {
    valid: errors.length === 0,
    total,
    lands,
    creatures,
    spells,
    curve,
    colorPips,
    landSources,
    activeColors,
    recommendedDeity: defaultDeityForColors(activeColors),
    errors,
    advice
  };
}

/**
 * Assistant intelligent de création de deck (100% basé sur les règles locales) :
 * À partir d'une carte centrale, propose un deck complet de 60 cartes cohérent
 * et explique les synergies retenues.
 */
export function buildSynergyDeckFromCenterpiece(centerCardId, catalog) {
  const center = catalog.get(centerCardId);
  if (!center) return null;

  const isRobot = /robot antique|daemon/i.test(`${center.name} ${center.type} ${(center.keywords || []).join(" ")}`);
  const isParasite = /parasite|rena/i.test(`${center.name} ${center.type} ${(center.keywords || []).join(" ")}`);
  const isDemon = /démon|ulgod|bhaal|nazar|amrin|ragast|noxis/i.test(`${center.name} ${center.type} ${(center.keywords || []).join(" ")}`);
  const isHeal = /soin|gagne.*vie|lien de vie|aldia/i.test(`${center.abilityText} ${(center.keywords || []).join(" ")}`);
  const isFreeze = /gel|engage|umi/i.test(`${center.abilityText} ${(center.keywords || []).join(" ")}`);

  const primaryColor = ["Blanc", "Bleu", "Noir", "Rouge", "Vert"].includes(center.family)
    ? center.family
    : isRobot ? "Blanc" : "Noir";

  const secondaryMap = {
    Blanc: isRobot ? "Bleu" : isHeal ? "Vert" : "Noir",
    Bleu: isFreeze ? "Rouge" : "Blanc",
    Noir: isDemon ? "Rouge" : "Vert",
    Rouge: isDemon ? "Noir" : "Vert",
    Vert: isParasite ? "Bleu" : "Blanc"
  };
  const colors = [primaryColor, secondaryMap[primaryColor]];
  const explanations = [];

  const fitsColors = (c) => c.family === "Incolore" || colors.includes(c.family);

  const scoreSynergy = (c) => {
    let score = 0;
    if (c.id === center.id) return 999;
    if (isRobot && /robot antique/i.test(`${c.name} ${c.abilityText} ${(c.keywords || []).join(" ")}`)) score += 45;
    if (isParasite && /parasite|rena/i.test(`${c.name} ${c.abilityText} ${(c.keywords || []).join(" ")}`)) score += 45;
    if (isDemon && /démon|ulgod|bhaal|diablotin|squelette|sacrifice|cimetière/i.test(`${c.name} ${c.abilityText} ${(c.keywords || []).join(" ")}`)) score += 40;
    if (isHeal && /soin|lien de vie|vie|défenseur|protect/i.test(`${c.abilityText} ${(c.keywords || []).join(" ")}`)) score += 30;
    if (isFreeze && /gel|engage|pioche/i.test(`${c.abilityText} ${(c.keywords || []).join(" ")}`)) score += 30;
    if (c.cost >= 1 && c.cost <= 3) score += 15;
    if (c.family === primaryColor) score += 8;
    return score;
  };

  if (isRobot) explanations.push(`Synergie Réseau Antique détectée autour de ${center.name} : ajout de Robots antiques, Bouclier antique et Auto-réparation.`);
  else if (isParasite) explanations.push(`Synergie Ruche détectée autour de ${center.name} : priorité aux Parasites, éclosions et pioche.`);
  else if (isDemon) explanations.push(`Synergie Infernale / Pacte détectée autour de ${center.name} : combinaison de Démons, destruction et réanimation.`);
  else explanations.push(`Deck bicolore ${colors.join(" / ")} équilibré autour de ${center.name} avec une courbe solide aux tours 1 à 4.`);

  const entries = [];
  const add = (id, copies) => {
    const existing = entries.find((e) => e.id === id);
    if (existing) existing.copies += copies;
    else entries.push({ id, copies });
  };

  // 1. Centerpiece
  if (center.kind !== "land" && !center.isSpecialSummon && center.kind !== "token") {
    add(center.id, copyLimit(center));
  }

  // 2. Creatures up to 22
  let creatureCount = entries.reduce((s, e) => s + (catalog.get(e.id)?.kind === "creature" ? e.copies : 0), 0);
  const creaturePool = catalog.creatures
    .filter((c) => !c.isSpecialSummon && c.id !== center.id && fitsColors(c))
    .sort((a, b) => scoreSynergy(b) - scoreSynergy(a) || a.cost - b.cost);

  for (const c of creaturePool) {
    if (creatureCount >= 22) break;
    const cap = c.isLegendary ? 1 : c.cost <= 3 ? 3 : 2;
    const take = Math.min(copyLimit(c), cap, 22 - creatureCount);
    add(c.id, take);
    creatureCount += take;
  }

  // 3. Spells up to 14
  let spellCount = entries.reduce((s, e) => s + (catalog.get(e.id)?.kind === "spell" ? e.copies : 0), 0);
  const spellPool = catalog.spells
    .filter((s) => s.id !== center.id && fitsColors(s))
    .sort((a, b) => scoreSynergy(b) - scoreSynergy(a) || a.cost - b.cost);

  for (const s of spellPool) {
    if (spellCount >= 14) break;
    const take = Math.min(copyLimit(s), 3, 14 - spellCount);
    add(s.id, take);
    spellCount += take;
  }

  // 4. Lands up to 60 total (24 lands)
  const landsNeeded = DECK_SIZE - (creatureCount + spellCount);
  const dualLands = catalog.lands.filter((l) => {
    const prod = landProduction(l);
    return prod.colors.length === 2 && prod.colors.every((c) => colors.includes(c));
  });
  const primaryLands = catalog.lands.filter((l) => {
    const prod = landProduction(l);
    return prod.colors.length === 1 && prod.colors[0] === colors[0] && !l.entersTapped;
  });
  const secondaryLands = catalog.lands.filter((l) => {
    const prod = landProduction(l);
    return prod.colors.length === 1 && prod.colors[0] === colors[1] && !l.entersTapped;
  });

  let landCount = 0;
  for (const dl of dualLands.slice(0, 2)) {
    const take = Math.min(2, landsNeeded - landCount);
    if (take > 0) { add(dl.id, take); landCount += take; }
  }
  const half = Math.ceil((landsNeeded - landCount) / 2);
  let pCount = 0;
  for (const pl of primaryLands) {
    if (pCount >= half || landCount >= landsNeeded) break;
    const take = Math.min(4, half - pCount, landsNeeded - landCount);
    add(pl.id, take);
    pCount += take;
    landCount += take;
  }
  for (const sl of secondaryLands) {
    if (landCount >= landsNeeded) break;
    const take = Math.min(4, landsNeeded - landCount);
    add(sl.id, take);
    landCount += take;
  }

  explanations.push(`Répartition recommandée : ${landCount} terrains (${colors[0]}/${colors[1]}), ${creatureCount} créatures et ${spellCount} sorts.`);

  return {
    name: `Autour de ${center.name}`,
    colors,
    deityId: defaultDeityForColors(colors),
    coverCardId: center.id,
    entries,
    explanations
  };
}

export function encodeDeckCode(deck) {
  const payload = {
    v: 2,
    n: String(deck.name || "Deck INFINITY").slice(0, 40),
    d: deck.deityId || "aldia",
    c: deck.coverCardId || "",
    e: (deck.entries || []).map((x) => [x.id, x.copies])
  };
  const json = JSON.stringify(payload);
  if (typeof btoa === "function") {
    return "INF2-" + btoa(unescape(encodeURIComponent(json)));
  }
  return "INF2-" + Buffer.from(json, "utf8").toString("base64");
}

export function decodeDeckCode(code) {
  const clean = String(code || "").trim();
  if (!clean.startsWith("INF2-")) throw new Error("Code de deck invalide (préfixe INF2- attendu).");
  const raw = clean.slice(5);
  const json = typeof atob === "function"
    ? decodeURIComponent(escape(atob(raw)))
    : Buffer.from(raw, "base64").toString("utf8");
  const parsed = JSON.parse(json);
  if (!Array.isArray(parsed.e)) throw new Error("Liste de cartes manquante dans le code.");
  return {
    name: String(parsed.n || "Deck importé"),
    deityId: String(parsed.d || "aldia"),
    coverCardId: String(parsed.c || ""),
    entries: parsed.e.map(([id, copies]) => ({ id: String(id), copies: Number(copies) }))
  };
}
