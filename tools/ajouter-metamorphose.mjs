// =====================================================================
// Spellaho - Metamorphose et Petit elementaire, Forces Unies
// ---------------------------------------------------------------------
// Ajoute les deux cartes jouables. Le Mouton reste dans data/tokens.json :
// il est cree par Metamorphose et ne doit jamais entrer dans un deck.
//
// Rejouable : les cartes sont mises a jour si elles existent deja.
//   node .\tools\ajouter-metamorphose.mjs
// =====================================================================
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chemin = (nom) => path.join(RACINE, "data", nom);
const lire = async (nom) => JSON.parse(await readFile(chemin(nom), "utf8"));

async function mesurer(relatif) {
  const octets = await readFile(path.join(RACINE, relatif));
  if (octets[0] === 0x89 && octets[1] === 0x50) {
    return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
  }

  let curseur = 2;
  while (curseur + 9 < octets.length) {
    if (octets[curseur] !== 0xff) {
      curseur += 1;
      continue;
    }
    const marqueur = octets[curseur + 1];
    if (marqueur >= 0xc0 && marqueur <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marqueur)) {
      return {
        hauteur: octets.readUInt16BE(curseur + 5),
        largeur: octets.readUInt16BE(curseur + 7)
      };
    }
    curseur += 2 + octets.readUInt16BE(curseur + 2);
  }
  throw new Error(`dimensions introuvables : ${relatif}`);
}

const creatureImage = "Images/Petit élémentaire, Forces Unies.png";
const spellImage = "Images/Sort - Métamorphose.jpeg";

const creature = {
  id: "petit-elementaire-forces-unies",
  kind: "creature",
  name: "Petit élémentaire, Forces Unies",
  subtitle: "Les quatre souffles en un seul coeur",
  family: "Incolore",
  type: "Créature - Élémentaire",
  cost: 1,
  manaCost: { generic: 1 },
  attack: 1,
  life: 2,
  keywords: ["Élémentaire", "Harmonie"],
  abilityName: "Étreinte des éléments",
  abilityText: "Quand cette carte arrive sur le champ de bataille, tu gagnes 1 point de vie.",
  flavor: "Le feu, l'eau, la terre et l'ombre ont enfin cessé de se disputer.",
  image: creatureImage,
  palette: { primary: "#64748b", secondary: "#f5d76e", deep: "#15202b" },
  art: { fit: "cover", position: "50% 50%", dimensions: await mesurer(creatureImage) }
};

const spell = {
  id: "metamorphose",
  kind: "spell",
  name: "Métamorphose",
  subtitle: "Une menace, beaucoup de laine",
  family: "Blanc",
  type: "Rituel - Transformation",
  cost: 3,
  manaCost: { Blanc: 2, generic: 1 },
  effect: "metamorphoseSheep",
  slot: "defense",
  keywords: ["Transformation", "Contrôle"],
  abilityName: "Malédiction laineuse",
  abilityText: "Transforme la créature adverse la plus puissante en Mouton 1/1.",
  flavor: "Le rugissement s'arrêta net. Il ne resta qu'un bêlement indigné.",
  image: spellImage,
  palette: { primary: "#c78135", secondary: "#f7df8b", deep: "#2a160d" },
  art: { fit: "cover", position: "50% 48%", dimensions: await mesurer(spellImage) }
};

const cards = await lire("cards.json");
const spells = await lire("spells.json");
const lands = await lire("lands.json");

function fusionner(existantes, ajout) {
  const index = existantes.findIndex((carte) => carte.id === ajout.id);
  if (index < 0) return [...existantes, ajout];
  return existantes.map((carte, position) =>
    position === index ? { ...ajout, numero: carte.numero } : carte
  );
}

for (const ajout of [creature, spell]) {
  const homonyme = [...cards, ...spells, ...lands].find(
    (carte) => carte.name === ajout.name && carte.id !== ajout.id
  );
  if (homonyme) throw new Error(`nom déjà porté par ${homonyme.id} : ${ajout.name}`);
}

const nouvellesCreatures = fusionner(cards, creature);
const nouveauxSorts = fusionner(spells, spell);
await writeFile(chemin("cards.json"), `${JSON.stringify(nouvellesCreatures, null, 2)}\n`, "utf8");
await writeFile(chemin("spells.json"), `${JSON.stringify(nouveauxSorts, null, 2)}\n`, "utf8");

console.log(`créatures ${cards.length} -> ${nouvellesCreatures.length}`);
console.log(`sorts ${spells.length} -> ${nouveauxSorts.length}`);
