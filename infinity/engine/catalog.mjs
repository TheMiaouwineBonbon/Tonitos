// ============================================================================
// Spellaho : INFINITY — Catalogue unifié & Audit des 249 cartes
// ----------------------------------------------------------------------------
// Charge les 4 catalogues JSON officiels (créatures, sorts, terrains, jetons)
// et les éléments, normalise les chemins d'illustrations vers ../Images/...,
// enrichit chaque carte (rareté, faction, synergies, mots-clés) et génère
// un rapport d'audit complet sur les 249 entrées.
// ============================================================================

import { landEntersTapped, landProduction, manaRequirements, normalizedCost } from "./mana.mjs";

function addition(id, name, family, cost, type, abilityName, abilityText, attack, life, keywords = []) {
  return {id, name, family, cost, manaCost:family==='Incolore'?{generic:cost}:{[family]:1, generic:cost-1}, type, abilityName, abilityText,
    attack, life, keywords, image:`infinity/art27/${id}.webp`};
}
function variant(artId,...args) {
  return {...addition(...args),image:'infinity/art27/'+artId+'.webp'};
}
const extraCreatures = [
  addition("bhaal-terrestre","Bhaal, forme terrestre","Noir",5,"Créature légendaire - Avatar","Morsure funeste","À son arrivée, le héros adverse perd 2 PV.",5,3),
  addition("aldia-terrestre","Aldia, forme terrestre","Blanc",5,"Créature légendaire - Avatar","Aube bienveillante","À son arrivée, votre héros récupère 3 PV.",3,5),
  addition("nilith-terrestre","Nilith, forme terrestre","Noir",5,"Créature légendaire - Avatar","Chant des fils","À son arrivée, le héros adverse perd 1 PV et le vôtre récupère 1 PV.",4,4),
  addition("rena-terrestre","Rena, forme terrestre","Vert",5,"Créature légendaire - Avatar","Appel de la clairière","À son arrivée, invoque un Guerrier lapin.",3,4),
  variant('johanna','archer-bordeciel','Archer de Bordeciel','Blanc',2,'Créature - Archer','Guet','Défenseur, Portée.',1,3,['Défenseur','Portée']),
  variant('nilith','gargouille-maudite','Gargouille maudite','Noir',3,'Créature - Gardien','Sentinelle','Vol, Défenseur.',2,4,['Vol','Défenseur']),
  variant('auto-reparation','tourelle-antique','Tourelle antique','Incolore',3,'Créature - Robot antique','Interception','Défenseur, Portée.',1,5,['Défenseur','Portée']),
  variant('chevalier-errant','chasseur-dragons','Chasseur de dragons','Rouge',3,'Créature - Chasseur','Traque','À son arrivée, inflige 2 dégâts au plus puissant ennemi avec Vol.',3,2),
  variant('mage-supreme-claudia','adepte-claudia','Adepte de Claudia','Bleu',2,'Créature - Mage','Surcharge magique','Ton deuxième sort du tour inflige 2 dégâts au héros adverse.',2,2),
  variant('chevalier-errant','porte-etendard','Porte-étendard','Blanc',2,'Créature - Chevalier','Formation de combat','Dès ta troisième attaque, tes alliés gagnent +1/+0 ce tour. Une fois par tour.',2,2),
  addition("abomination","Abomination","Noir",4,"Créature - Monstre","Dévoration","Lien de vie. À son arrivée, inflige 1 dégât au héros adverse.",4,3,["Lien de vie"]),
  addition("umi-terrestre","UMI, forme terrestre","Bleu",5,"Créature légendaire - Avatar","Veille des marées","Défenseur. À son arrivée, piochez une carte.",3,6,["Défenseur"]),
  addition("ulgod-terrestre","Ulgod, forme terrestre","Rouge",5,"Créature légendaire - Avatar","Trône de braise","À son arrivée, inflige 2 dégâts au héros adverse.",5,4)
];
const extraSpells = [
  variant('bulle-revigorante','filet-profondeurs','Filet des profondeurs','Bleu',2,'Sort','Entrave','Retire le Vol à un ennemi et le gèle pour un tour.'),
  variant('chevalier-errant','dernier-rempart','Dernier rempart','Blanc',3,'Sort','Résistance','À 8 PV ou moins, invoque deux Archers de Bordeciel 1/3.'),
  variant('chute','fureur-divine','Fureur divine','Rouge',5,'Sort','Cataclysme','Inflige 3 dégâts à toutes les créatures des deux camps.'),
  variant('umi-terrestre','maree-inversee','Marée inversée','Bleu',4,'Sort','Reflux','Renvoie les deux ennemis les plus forts en main. Les jetons disparaissent.'),
  variant('discussion-mortelle','pacte-survie','Pacte de survie','Noir',2,'Sort','Tribut','Sacrifie un allié pour récupérer 4 PV et piocher une carte.'),
  variant('chevalier-errant','renforts-aube','Renforts de l’Aube','Blanc',4,'Sort','Relève','Si l’adversaire a plus de créatures, invoque deux Porte-étendards 2/2.'),
  addition("discussion-mortelle","Discussion mortel","Noir",2,"Sort","Marché funèbre","Piochez 2 cartes et perdez 1 PV."),
  addition("repos-eternel","Repos éternel","Blanc",2,"Sort","Apaisement","Votre héros récupère 4 PV."),
  addition("epee-roi-sorcier","Épée du Roi Sorcier","Blanc",3,"Artefact - Équipement","Lame royale","Une créature alliée gagne +2/+2 de façon permanente. Connor gagne +4/+4 à la place.")
];

export const FACTION_RULES = [
  { name: "Ordre de Lumière", test: (c) => /aldia|bordeciel|elturel|chevalier|johanna|dyklanne|héro/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Blanc" },
  { name: "Abysses d'Umi", test: (c) => /umi|mer|océan|kraken|requin|sirène|abysse|marée|claudia/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Bleu" },
  { name: "Culte de Bhaal & Nilith", test: (c) => /bhaal|nilith|noxis|squelette|zombie|mort|ombre|néant|dominica/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Noir" },
  { name: "Légions d'Ulgod", test: (c) => /ulgod|démon|diablotin|nazar|ragast|amrin|dragon|flamme|volcan|braise/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Rouge" },
  { name: "Ruche & Canopée de Rena", test: (c) => /rena|parasite|uldrid|nature|forêt|centaure|fée|hibou|ruche/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Vert" },
  { name: "Vestiges Antiques", test: (c) => /robot|antique|daemon|portail|pierre|générateur|bouclier/i.test(`${c.name} ${c.type} ${c.abilityText}`) || c.family === "Incolore" }
];

export function resolveAssetPath(path, basePrefix = "../") {
  if (!path) return `${basePrefix}Images/Tapis de Jeu/Carte Dos.webp`;
  if (/^(https?:|data:|\/|\.\.\/)/.test(path)) return path;
  return `${basePrefix}${path}`;
}

export function inferRarity(card, kind) {
  if (card.rarity) return card.rarity;
  if (kind === "token") return "Jeton";
  const type = String(card.type || "");
  if (/divin|dieu|déesse|fusion|évolution|forme ultime/i.test(type) || card.specialSummon) return "Mythique";
  if (/légendaire/i.test(type) || Number(card.deckCopies) === 1) return "Légendaire";
  if (kind === "land") {
    const prod = landProduction(card);
    if (prod.colors.length >= 3) return "Légendaire";
    if (prod.colors.length === 2 || prod.amount >= 2) return "Rare";
    return "Commune";
  }
  const cost = normalizedCost(card);
  if (cost >= 5 || /artefact/i.test(type)) return "Rare";
  if (cost >= 3) return "Inhabituelle";
  return "Commune";
}

export function inferFaction(card) {
  if (card.faction) return card.faction;
  for (const rule of FACTION_RULES) {
    if (rule.test(card)) return rule.name;
  }
  return "Aetheria";
}

export function normalizeKeyword(kw) {
  return String(kw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

import {artPath,newArtFocus} from './artwork.mjs';
// Dimensions source et position verticale du dessin dans le cadre (%).
const framing = new Map();
for (const [largeur, hauteur, anchors] of [
  [1448,1086, {
    "marinehote": 15,
    "johanna": 22,
    "noxis": 5,
    "nilith": 31,
    "magiciens-exiles": 12,
    "ulgod": 0,
    "bhaal": 5,
    "retour-vie": 4,
    "laboratoire-noir": 6
  }],
  [900,675, {
    "familliers": 93,
    "trios-heros": 15,
    "aldia": 14,
    "umi": 5,
    "zombie-villageois": 0,
    "rena": 14,
    "heritage-heros": 15,
    "sceptre-rena": 2,
    "confiance-aldia": 0,
    "chateau-luxurieux": 0,
    "lac-bleu": 18,
    "manoir-dracul": 8,
    "volcan-infinie": 2,
    "familier-aile": 93
  }],
  [900,672, {
    "griffon": 2,
    "amrin": 3,
    "uldrid": 8,
    "golem-pierre": 10,
    "roi-des-mers": 12,
    "ragast": 12,
    "ours-hibou": 5,
    "malediction-ulgod": 12,
    "benediction-du-heros": 20,
    "reincarnation-divine": 5,
    "damnation": 0,
    "couronne-ulgod": 0,
    "esprits-vengeurs": 10,
    "forge-elfique-volcanique": 14
  }],
  [900,678, {
    "dyklanne": 7
  }],
  [1402,1122, {
    "morts-vivants": 0,
    "protecteurs-nature": 10,
    "zombie-ressuscite": 0,
    "gardien-nature": 10
  }],
  [1672,941, {
    "roi-sorcier-connor": 4,
    "chevalier-errant": 12,
    "aventurier": 12,
    "zombie-parasite": 6,
    "robot-antique-mage": 15,
    "robot-antique-khajiit": 0,
    "comte-thaelion": 9,
    "diplomate-aethran": 6,
    "sirenes": 3,
    "tueur-requin": 1,
    "robot-saccageur": 7,
    "guerrier-lapin": 0,
    "ninja-toits": 17,
    "gardien-enflamme": 12,
    "animal-bhaal": 14,
    "pacte-maudit": 14,
    "eclair-divin": 78,
    "don-des-dieux": 21,
    "ultime-vengeur": 5,
    "largage-ulgod": 80,
    "metamorphose": 5,
    "danse-malefique": 0,
    "muraille-nazeroth": 5
  }],
  [900,720, {
    "pirates": 12,
    "protection-umi": 10
  }],
  [900,637, {
    "chevalier-froussard": 0
  }],
  [900,503, {
    "apocalypse-umi": 10,
    "terreur-rena": 8,
    "daemon-forme-2": 10
  }],
  [900,507, {
    "envoye-bhaal": 15,
    "homme-requin": 15,
    "hero-rena": 5,
    "robot-antique-gardien": 0,
    "centaure": 0,
    "guerrier-squelette": 3,
    "horreur-fosses": 0,
    "defenseur-des-mers": 8,
    "mort-vivant-bouclier": 4,
    "demon-defenseur": 10,
    "demon-executeur": 3,
    "rael-maitre-fielon": 0,
    "archidiable-nazar": 5,
    "aucune-limite": 18,
    "intervention-aldia": 15,
    "amitie-par-dela-mort": 20,
    "pacte-succube": 0,
    "temple-antique-desert": 16,
    "temple-antique-naturel": 12,
    "temple-antique-aube-polaire": 5,
    "jardin-sureleve": 5,
    "squelette-ulgod": 5,
    "daemon-forme-3": 15
  }],
  [1536,1024, {
    "orc-contamine": 0
  }],
  [2688,1512, {
    "aventurier-mythique-daemon": 5
  }],
  [900,600, {
    "robot-antique-maitre-haches": 14,
    "la-verite": 0,
    "entree-ruche": 0
  }],
  [1364,768, {
    "robot-antique-chasseur": 0,
    "mage-supreme-claudia": 7,
    "abomination": 10,
    "discussion-mortelle": 15,
    "epee-roi-sorcier": 22
  }],
  [900,506, {
    "gardien-nazar": 5,
    "parchemin-demoniste": 4
  }],
  [1365,768, {
    "umi-terrestre": 10,
    "repos-eternel": 4
  }],
]) {
  for (const [id,y] of Object.entries(anchors)) {
    framing.set(id,{dimensions:{largeur,hauteur}, y});
  }
}

export function cardFraming(card) {
  if(['nid-ruche','reine-parasite'].includes(card.id))return {dimensions:{largeur:1264,hauteur:843},position:'50% 45%'};
  if(['gardien-parasite','parasite-renard'].includes(card.id))return {dimensions:{largeur:1364,hauteur:768},position:newArtFocus.get(card.id)+'% 50%'};
  if(newArtFocus.has(card.id)){
    const [largeur,hauteur]=card.id==='chevalier-froussard'?[1491,1055]:card.id==='trios-heros'?[1448,1086]:card.id==='fureur-divine'?[1774,887]:card.id==='royaume-paisible'?[1671,941]:[1672,941];
    return {dimensions:{largeur,hauteur},position:newArtFocus.get(card.id)+'% 50%'};
  }
  if (card.image?.endsWith('/connor-puissance.webp')) return {position:'50% 0%'};
  if(card.id==="bhaal-terrestre")return {position:"50% 5%"};
  if(card.id==="aldia")return {position:"35% 0%"};
  const crop = framing.get(card.id==="aldia-terrestre"?"aldia":card.id);
  if (!crop) return card.art;
  const x = card.art?.position?.split(' ')[0] || '50%';
  return {...card.art, dimensions:crop.dimensions, position:x+' '+crop.y+'%'};
}
const citations = {
  "bhaal-terrestre": "À son premier pas, la terre se souvint de ses crocs.",
  "aldia-terrestre": "Sa main sentait le pain chaud et la pluie.",
  "nilith-terrestre": "Une corde vibre ici. Un cœur s’arrête ailleurs.",
  "rena-terrestre": "Au son de son sifflet, les terriers se vident.",
  "archer-bordeciel": "Le temps d’une bouffée, le vent a tourné.",
  "gargouille-maudite": "Elle garde la porte depuis qu’on a muré l’entrée.",
  "tourelle-antique": "Le royaume est tombé. La consigne tient toujours.",
  "chasseur-dragons": "Le plus dur, c’est de le faire descendre.",
  "adepte-claudia": "Claudia m’a dit de surveiller mon ombre. Elle ment.",
  "porte-etendard": "Quand ma voix lâchera, suivez les couleurs.",
  "abomination": "Il lui reste assez d’humain pour dire merci.",
  "umi-terrestre": "Même à terre, il entend les secrets des noyés.",
  "ulgod-terrestre": "Il posa sa coupe. La montagne cracha le feu.",
  "filet-profondeurs": "Les mailles gardent le froid des abysses.",
  "dernier-rempart": "Il reste deux flèches. Choisis bien la tienne.",
  "fureur-divine": "Sous le même ciel, les deux armées prièrent trop tard.",
  "maree-inversee": "Ce soir, c’est la mer qui rend ses prises.",
  "pacte-survie": "Il signa de son nom et paya du mien.",
  "renforts-aube": "Deux bannières se levèrent avant le soleil.",
  "discussion-mortelle": "Tu te souviens du bon vieux temps où on respirait ?",
  "repos-eternel": "Les oiseaux ont fait leur nid entre ses côtes.",
  "epee-roi-sorcier": "Dans la main de Connor, la lame se souvient du trône."
};

export function normalizeEntry(raw, kind, basePrefix = "../") {
  if(!raw.flavor?.trim() && citations[raw.id]) raw={...raw,flavor:citations[raw.id]};
  if(artPath(raw.id))raw={...raw,image:artPath(raw.id)};
  if(raw.id==="trios-heros")raw={...raw,name:"Trio des héros"};
  if(raw.id==="aldia")raw={...raw,name:"Aldia, forme divine",image:"infinity/art27/aldia-divine.webp"};
  const divine = {bhaal:"Bhaal",umi:"UMI",ulgod:"Ulgod",nilith:"Nilith",rena:"Rena"}[raw.id];
  if(divine) raw={...raw,name:divine+", forme divine"};
  const bonus = {
    "roi-sorcier-connor":"Pleine puissance au troisième tour allié suivant ou sous 50 % des PV.",
    "robot-antique-gardien":"Résonance : +0/+2 avec 3 robots.",
    "robot-antique-chasseur":"Résonance : +1/+0 avec 3 robots.",
    "robot-antique-mage":"Avec 3 robots, ton premier artefact du tour coûte 1 de moins.",
    "demon-executeur":"À la première mort alliée de chaque tour, gagne +1/+0."
  }[raw.id];
  if(bonus)raw={...raw,abilityText:raw.abilityText+" "+bonus};
  const art = cardFraming(raw);
  if (art) raw = {...raw,art};
  const keywords = Array.isArray(raw.keywords) ? [...raw.keywords] : [];
  const keywordSet = keywords.map(normalizeKeyword);
  const req = kind === "land" ? { colored: [], generic: 0, total: 0 } : manaRequirements(raw);

  return {
    ...raw,
    kind, // "creature" | "spell" | "land" | "token"
    cost: kind === "land" ? 0 : normalizedCost(raw),
    manaReq: req,
    attack: kind === "creature" || kind === "token" ? Number(raw.attack || 0) : 0,
    life: kind === "creature" || kind === "token" ? Number(raw.life || 0) : 0,
    keywords,
    keywordKeys: keywordSet,
    rarity: inferRarity(raw, kind),
    faction: inferFaction(raw),
    imageResolved: resolveAssetPath(raw.image, basePrefix),
    entersTapped: kind === "land" ? landEntersTapped(raw) : false,
    production: kind === "land" ? landProduction(raw) : null,
    isLegendary: /légendaire/i.test(String(raw.type || "")),
    isDivine: /dieu|déesse|divin|fusion|évolution/i.test(String(raw.type || "")),
    isSpecialSummon: ["noxis-bhaal-fusion", "heritage-heros", "apocalypse-umi"].includes(raw.id)
  };
}

export function buildCatalog({ cards = [], spells = [], lands = [], tokens = [], elements = {} }, basePrefix = "../") {
  const creaturesList = [...cards,...extraCreatures].map((c) => normalizeEntry(c, "creature", basePrefix));
  const spellsList = [...spells,...extraSpells].map((s) => normalizeEntry(s, "spell", basePrefix));
  const landsList = lands.map((l) => normalizeEntry(l, "land", basePrefix));
  const tokensList = tokens.map((t) => normalizeEntry(t, "token", basePrefix));

  const all = [...creaturesList, ...spellsList, ...landsList, ...tokensList];
  const byId = new Map();
  const duplicateIds = [];

  for (const entry of all) {
    if (byId.has(entry.id)) {
      duplicateIds.push(entry.id);
    }
    byId.set(entry.id, entry);
  }

  return {
    creatures: creaturesList,
    spells: spellsList,
    lands: landsList,
    tokens: tokensList,
    elements,
    all,
    byId,
    duplicateIds,
    counts: {
      creatures: creaturesList.length,
      spells: spellsList.length,
      lands: landsList.length,
      tokens: tokensList.length,
      total: all.length
    },
    get(id) {
      return byId.get(id) || null;
    }
  };
}

export async function loadCatalogBrowser(baseUrl = "../data/", imagePrefix = "../") {
  const [cards, spells, lands, tokens, elements] = await Promise.all([
    fetch(`${baseUrl}cards.json`).then((r) => r.json()),
    fetch(`${baseUrl}spells.json`).then((r) => r.json()),
    fetch(`${baseUrl}lands.json`).then((r) => r.json()),
    fetch(`${baseUrl}tokens.json`).then((r) => r.json()),
    fetch(`${baseUrl}elements.json`).then((r) => r.json())
  ]);
  return buildCatalog({ cards, spells, lands, tokens, elements }, imagePrefix);
}

export async function loadCatalogNode(dataDirUrl) {
  const fs = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const path = await import("node:path");
  const dir = dataDirUrl instanceof URL ? fileURLToPath(dataDirUrl) : String(dataDirUrl);
  const read = (file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  return buildCatalog({
    cards: read("cards.json"),
    spells: read("spells.json"),
    lands: read("lands.json"),
    tokens: read("tokens.json"),
    elements: read("elements.json")
  }, "../");
}

/**
 * Audit exhaustif de toutes les cartes du catalogue :
 * identifiants uniques, textes cohérents, effets couverts, statistiques,
 * cohérence des coûts et détection d'anomalies.
 */
export function auditCatalog(catalog, effectCoverageFn = null) {
  const issues = [];
  const entries = [];
  const imageCounts = new Map();

  for (const card of catalog.all) {
    if (card.image) {
      imageCounts.set(card.image, (imageCounts.get(card.image) || 0) + 1);
    }

    const cardIssues = [];
    if (!card.id) cardIssues.push("Identifiant manquant");
    if (!card.name) cardIssues.push("Nom manquant");
    if (!card.image) cardIssues.push("Illustration manquante");
    if (card.kind === "creature" && card.life <= 0) cardIssues.push("PV créature <= 0");
    if (card.kind === "land" && (!card.production || card.production.colors.length === 0)) {
      cardIssues.push("Terrain sans production de mana");
    }

    const effectVerified = typeof effectCoverageFn === "function" ? Boolean(effectCoverageFn(card)) : true;
    if (!effectVerified) {
      cardIssues.push("Effet non relié au moteur");
    }

    if (cardIssues.length > 0) {
      issues.push({ id: card.id, name: card.name, kind: card.kind, problems: cardIssues });
    }

    entries.push({
      id: card.id,
      name: card.name,
      kind: card.kind,
      family: card.family,
      faction: card.faction,
      rarity: card.rarity,
      cost: card.cost,
      attack: card.attack,
      life: card.life,
      keywords: card.keywords,
      effectVerified,
      issues: cardIssues
    });
  }

  const sharedImages = [...imageCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([image, count]) => ({ image, count }));

  return {
    total: catalog.all.length,
    counts: catalog.counts,
    duplicateIds: catalog.duplicateIds,
    verifiedCount: entries.filter((e) => e.effectVerified).length,
    coveragePct: Math.round((entries.filter((e) => e.effectVerified).length / Math.max(1, catalog.all.length)) * 100),
    issues,
    sharedImages,
    entries
  };
}
