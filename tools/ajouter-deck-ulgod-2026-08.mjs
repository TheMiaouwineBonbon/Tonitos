// Ajoute le mini-set Ulgod fourni par le createur sans modifier les cartes
// existantes. Le script est idempotent afin de pouvoir regenerer proprement
// les donnees et les SVG de la collection.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = "C:/Users/ANTOINE/Downloads/Deck Ulgod";
const dataDir = path.join(root, "data");
const imageDir = path.join(root, "Images");

const ROUGE = { primary: "#b34120", secondary: "#ffb45a", deep: "#2b0d08" };
const NOIR = { primary: "#7f1524", secondary: "#d54454", deep: "#12080d" };
const BICOLORE = { primary: "#8e2e27", secondary: "#d88958", deep: "#18080c" };

const assets = [
  ["Archidiable Nazar.jpeg", "Archidiable Nazar.jpg"],
  ["Diblotins joueurs.jpeg", "Diablotins joueurs.jpg"],
  ["Dragon Rouge.jpeg", "Dragon Rouge.jpg"],
  ["Démon Défenseur.jpeg", "Démon Défenseur.jpg"],
  ["Démon Executeur.jpeg", "Démon Exécuteur.jpg"],
  ["Gardien .jpeg", "Gardien de Nazar.jpg"],
  ["Rael Maître Fiélon.jpeg", "Rael Maître Fiélon.jpg"],
  ["Rires démoniaques.jpeg", "Rires démoniaques.jpg"],
  ["Sort-Amitié par dela la mort.jpeg", "Amitié par-delà la mort.jpg"],
  ["Sort-Danse Maléfique.jpeg", "Danse Maléfique.jpg"],
  ["Sort-Pacte de la succube.jpeg", "Pacte de la succube.jpg"],
  ["Sort-Parchemin du démoniste.jpeg", "Parchemin du démoniste.jpg"],
  ["Terrain Rouge-Carnaval des morts.jpeg", "Carnaval des morts.jpg"],
  ["Terrain-Noir-Tour de Nazar.jpeg", "Tour de Nazar.jpg"]
];

for (const [from, to] of assets) {
  const sourcePath = path.join(source, from);
  if (!fs.existsSync(sourcePath)) throw new Error(`Illustration manquante : ${sourcePath}`);
  fs.copyFileSync(sourcePath, path.join(imageDir, to));
}

function read(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
}

function write(name, entries) {
  fs.writeFileSync(path.join(dataDir, name), `${JSON.stringify(entries, null, 2)}\n`, "utf8");
}

function upsert(entries, card) {
  const index = entries.findIndex((entry) => entry.id === card.id);
  if (index >= 0) entries[index] = card;
  else entries.push(card);
}

const cards = read("cards.json");
const spells = read("spells.json");
const lands = read("lands.json");

[
  {
    id: "diablotins-joueurs",
    name: "Diablotins joueurs",
    subtitle: "Les tricheurs de la fournaise",
    family: "Rouge",
    type: "Créature - Diablotins",
    cost: 1,
    manaCost: { Rouge: 1, generic: 0 },
    attack: 1,
    life: 1,
    keywords: ["Célérité", "Démon"],
    abilityName: "Mise truquée",
    abilityText: "Quand cette carte arrive sur le champ de bataille, elle inflige 1 blessure au héros adverse.",
    flavor: "Ils ne jouent jamais leur âme. Celle des autres suffit.",
    image: "Images/Diablotins joueurs.jpg",
    palette: ROUGE,
    art: { fit: "cover", position: "50% 46%" },
    numero: "207/220"
  },
  {
    id: "gardien-nazar",
    name: "Gardien de Nazar",
    subtitle: "Sentinelle de la porte noire",
    family: "Noir",
    type: "Créature - Démon Gardien",
    cost: 2,
    manaCost: { Noir: 1, generic: 1 },
    attack: 1,
    life: 3,
    keywords: ["Défenseur", "Démon"],
    abilityName: "Garde infernale",
    abilityText: "Défenseur : cette créature protège ton commandant et ne peut pas attaquer.",
    flavor: "Nazar ne ferme jamais une porte. Il poste quelqu'un devant.",
    image: "Images/Gardien de Nazar.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 44%" },
    numero: "208/220"
  },
  {
    id: "demon-defenseur",
    name: "Démon Défenseur",
    subtitle: "Rempart des profondeurs",
    family: "Noir",
    type: "Créature - Démon Guerrier",
    cost: 2,
    manaCost: { Noir: 1, generic: 1 },
    attack: 1,
    life: 4,
    keywords: ["Défenseur", "Démon"],
    abilityName: "Mur de cornes",
    abilityText: "Défenseur : cette créature protège ton commandant et ne peut pas attaquer.",
    flavor: "La première ligne de l'enfer ne recule pas.",
    image: "Images/Démon Défenseur.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 42%" },
    numero: "209/220"
  },
  {
    id: "demon-executeur",
    name: "Démon Exécuteur",
    subtitle: "Sentence de la cour infernale",
    family: "Noir",
    type: "Créature - Démon Assassin",
    cost: 3,
    manaCost: { Noir: 2, generic: 1 },
    attack: 3,
    life: 2,
    keywords: ["Contact mortel", "Démon"],
    abilityName: "Hache du verdict",
    abilityText: "Contact mortel : toute créature blessée par l'Exécuteur est détruite.",
    flavor: "Le procès est bref. La sentence l'est davantage.",
    image: "Images/Démon Exécuteur.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 40%" },
    numero: "210/220"
  },
  {
    id: "dragon-rouge-ulgod",
    name: "Dragon Rouge",
    subtitle: "Aile de la fournaise",
    family: "Rouge",
    type: "Créature - Dragon Démon",
    cost: 3,
    manaCost: { Rouge: 2, generic: 1 },
    attack: 4,
    life: 3,
    keywords: ["Vol", "Célérité", "Démon"],
    abilityName: "Piqué incandescent",
    abilityText: "Vol et Célérité : ce Dragon peut attaquer dès son arrivée et franchit les défenseurs sans Portée.",
    flavor: "Une ombre rouge suffit à faire taire les cloches.",
    image: "Images/Dragon Rouge.jpg",
    palette: ROUGE,
    art: { fit: "cover", position: "50% 42%" },
    numero: "211/220"
  },
  {
    id: "rael-maitre-fielon",
    name: "Rael, Maître Fiélon",
    subtitle: "Intendant des pactes d'Ulgod",
    family: "Multicolore",
    colors: ["Rouge", "Noir"],
    type: "Créature légendaire - Démon Noble",
    cost: 3,
    manaCost: { Rouge: 1, Noir: 1, generic: 1 },
    attack: 3,
    life: 4,
    deckCopies: 1,
    keywords: ["Démon", "Pacte"],
    abilityName: "Maître des marchés",
    abilityText: "Quand Rael arrive, pioche une carte et tes autres Démons gagnent +1 force.",
    flavor: "Il sait exactement combien vaut une promesse. Surtout la tienne.",
    image: "Images/Rael Maître Fiélon.jpg",
    palette: BICOLORE,
    art: { fit: "cover", position: "50% 42%" },
    texteEchelle: 0.95,
    numero: "212/220"
  },
  {
    id: "archidiable-nazar",
    name: "Archidiable Nazar",
    subtitle: "Seigneur de la Tour noire",
    family: "Noir",
    type: "Créature légendaire - Archidiable",
    cost: 3,
    manaCost: { Noir: 2, generic: 1 },
    attack: 4,
    life: 4,
    deckCopies: 1,
    keywords: ["Contact mortel", "Démon"],
    abilityName: "Décret de Nazar",
    abilityText: "Quand Nazar arrive, détruis la créature adverse ayant le moins de points de vie.",
    flavor: "Dans sa tour, chaque marche mène à une dette.",
    image: "Images/Archidiable Nazar.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 45%" },
    numero: "213/220"
  }
].forEach((card) => upsert(cards, card));

[
  {
    id: "rires-demoniaques",
    kind: "spell",
    name: "Rires démoniaques",
    subtitle: "La cour applaudit le désastre",
    family: "Rouge",
    type: "Rituel - Sort offensif",
    cost: 3,
    manaCost: { Rouge: 2, generic: 1 },
    effect: "dealHero3",
    slot: "offense",
    keywords: ["Démon", "Feu"],
    abilityName: "Éclat de cruauté",
    abilityText: "Inflige 3 blessures au héros adverse.",
    flavor: "Le rire commence toujours avant que la victime comprenne.",
    image: "Images/Rires démoniaques.jpg",
    palette: ROUGE,
    art: { fit: "cover", position: "50% 44%" },
    numero: "214/220"
  },
  {
    id: "amitie-par-dela-mort",
    kind: "spell",
    name: "Amitié par-delà la mort",
    subtitle: "Un serment que la tombe refuse",
    family: "Noir",
    type: "Rituel - Réanimation",
    cost: 2,
    manaCost: { Noir: 1, generic: 1 },
    effect: "reanimateRandom",
    slot: "defense",
    keywords: ["Réanimation", "Pacte"],
    abilityName: "Retour du compagnon",
    abilityText: "Ramène une créature au hasard de ton cimetière sur le champ de bataille.",
    flavor: "Certains amis reviennent parce qu'on les appelle. D'autres parce qu'on leur doit encore quelque chose.",
    image: "Images/Amitié par-delà la mort.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 45%" },
    texteEchelle: 0.93,
    numero: "215/220"
  },
  {
    id: "danse-malefique",
    kind: "spell",
    name: "Danse Maléfique",
    subtitle: "Le rythme des armes levées",
    family: "Rouge",
    type: "Enchantement - Amélioration",
    cost: 2,
    manaCost: { Rouge: 1, generic: 1 },
    effect: "buffTeamAttack1",
    slot: "upgrade",
    keywords: ["Démon", "Horde"],
    abilityName: "Cadence infernale",
    abilityText: "Tes créatures gagnent définitivement +1 force.",
    flavor: "À la troisième mesure, même les morts frappent du pied.",
    image: "Images/Danse Maléfique.jpg",
    palette: ROUGE,
    art: { fit: "cover", position: "50% 44%" },
    numero: "216/220"
  },
  {
    id: "pacte-succube",
    kind: "spell",
    name: "Pacte de la succube",
    subtitle: "Un baiser contre une victoire",
    family: "Noir",
    type: "Rituel - Sort de drain",
    cost: 2,
    manaCost: { Noir: 2, generic: 0 },
    effect: "drainHero2",
    slot: "offense",
    keywords: ["Drain", "Pacte"],
    abilityName: "Étreinte vorace",
    abilityText: "Inflige 2 blessures au héros adverse et te rend 2 points de vie.",
    flavor: "Le prix est écrit en tout petits caractères, juste sous le sourire.",
    image: "Images/Pacte de la succube.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 43%" },
    numero: "217/220"
  },
  {
    id: "parchemin-demoniste",
    kind: "spell",
    name: "Parchemin du démoniste",
    subtitle: "Savoir scellé dans la peau",
    family: "Noir",
    type: "Rituel - Pioche interdite",
    cost: 2,
    manaCost: { Noir: 1, generic: 1 },
    effect: "drawTwo",
    slot: "draw",
    keywords: ["Pioche", "Démon"],
    abilityName: "Lecture interdite",
    abilityText: "Pioche deux cartes.",
    flavor: "Les marges préviennent de ne pas lire la dernière ligne.",
    image: "Images/Parchemin du démoniste.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 45%" },
    numero: "218/220"
  }
].forEach((card) => upsert(spells, card));

[
  {
    id: "carnaval-des-morts",
    kind: "land",
    name: "Carnaval des morts",
    subtitle: "La fête ne s'arrête jamais",
    family: "Rouge",
    type: "Terrain - Cité infernale",
    manaProduction: { mode: "choice", colors: ["Rouge"], amount: 1 },
    cost: 0,
    keywords: ["Terrain", "Mana rouge"],
    abilityName: "Source rouge",
    abilityText: "Joue un seul terrain par tour. Ce terrain produit 1 mana rouge.",
    flavor: "Ici, les cloches sonnent chaque fois qu'une âme perd son chemin.",
    image: "Images/Carnaval des morts.jpg",
    palette: ROUGE,
    art: { fit: "cover", position: "50% 46%" },
    numero: "219/220"
  },
  {
    id: "tour-de-nazar",
    kind: "land",
    name: "Tour de Nazar",
    subtitle: "Le sommet surveille les enfers",
    family: "Noir",
    type: "Terrain - Forteresse",
    manaProduction: { mode: "choice", colors: ["Noir"], amount: 1 },
    cost: 0,
    keywords: ["Terrain", "Mana noir"],
    abilityName: "Source noire",
    abilityText: "Joue un seul terrain par tour. Ce terrain produit 1 mana noir.",
    flavor: "Une fenêtre s'allume avant chaque condamnation.",
    image: "Images/Tour de Nazar.jpg",
    palette: NOIR,
    art: { fit: "cover", position: "50% 44%" },
    numero: "220/220"
  }
].forEach((card) => upsert(lands, card));

write("cards.json", cards);
write("spells.json", spells);
write("lands.json", lands);

console.log("Mini-set Ulgod ajouté : 7 créatures, 5 sorts et 2 terrains.");
