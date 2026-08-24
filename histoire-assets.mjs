// Illustrations réellement issues de Spellaho utilisées par la cinématique.
//
// Elles ne sont chargées qu'au moment où le joueur ouvre le prologue. Le jeu
// et l'accueil ne paient donc ni leur poids ni leur décodage. Les scènes
// gardent un repli en sprites : une image indisponible ne peut jamais rendre
// la cinématique noire ou empêcher son lancement.

export const STORY_ASSETS = Object.freeze({
  rena: "./Images/Rena Déesse de la nature.PNG",
  marinehote: "./Images/Marinéhote de Elturel.png",
  johanna: "./Images/Johanna Bordeciel.png",
  claudia: "./Images/Mage suprême Claudia.jpg"
});

const images = new Map();
let chargement = null;

function chargerImage(cle, source) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = async () => {
      try {
        await image.decode?.();
      } catch {
        // `load` suffit : certains Safari refusent decode() sur une image
        // déjà décodée, sans que l'image soit inutilisable.
      }
      images.set(cle, image);
      resolve({ cle, chargee: true });
    };
    image.onerror = () => resolve({ cle, chargee: false });
    image.src = source;
  });
}

export function prechargerHistoire() {
  if (chargement) return chargement;
  if (typeof Image === "undefined") {
    chargement = Promise.resolve([]);
    return chargement;
  }
  chargement = Promise.all(
    Object.entries(STORY_ASSETS).map(([cle, source]) => chargerImage(cle, source))
  );
  return chargement;
}

export function getStoryImage(cle) {
  return images.get(cle) || null;
}

export function storyAssetsStats() {
  return {
    demandes: Object.keys(STORY_ASSETS).length,
    chargees: images.size,
    cles: [...images.keys()]
  };
}
