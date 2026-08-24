// Illustrations réellement issues de Spellaho utilisées par la cinématique.
//
// Elles ne sont chargées qu'au moment où le joueur ouvre le prologue. Le jeu
// et l'accueil ne paient donc ni leur poids ni leur décodage. Les scènes
// gardent un repli en sprites : une image indisponible ne peut jamais rendre
// la cinématique noire ou empêcher son lancement.

// Les quatre héros ont leur propre jeu de portraits 16 bits, détourés et
// réduits par `tools/preparer-heros.mjs` : 8,7 Mo d'illustrations d'origine
// deviennent 670 Ko utilisables, sur fond transparent. Ce sont eux que la
// cinématique affiche — pas les illustrations de carte, qui portent leur
// décor et ne se posent nulle part.
// Les illustrations de carte, elles, servent aux vignettes de la scène de
// transformation : c'est le moment où l'on montre la VRAIE carte du jeu.
export const STORY_ASSETS = Object.freeze({
  // Portraits jouables, détourés
  heroMarinehote: "./Images/Heros/Marinehote.png",
  heroConnor: "./Images/Heros/Connor.png",
  heroDaemon: "./Images/Heros/Daemon.png",
  heroDyklanne: "./Images/Heros/Dyklanne.png",
  // Illustrations de carte, pour les vignettes
  rena: "./Images/Rena Déesse de la nature.PNG",
  marinehote: "./Images/Marinéhote de Elturel.png",
  connor: "./Images/Roi Sorcier Connor.png",
  daemon: "./Images/Aventurier Mythique Daemon.JPEG",
  dyklanne: "./Images/Dyklanne de Mirthodil_sans_watermark.jpg",
  claudia: "./Images/Mage suprême Claudia.jpg",
  johanna: "./Images/Johanna Bordeciel.png"
});

// Seuls les arts vus dès l'ouverture ou indispensables au grand plan des
// héros bloquent « Commencer ». Les illustrations de cartes, utilisées plus
// d'une minute après, partent ensuite en arrière-plan ; un réseau lent garde
// de toute façon les sprites de repli.
export const STORY_ASSETS_ESSENTIELS = Object.freeze([
  "rena",
  "heroMarinehote",
  "heroConnor",
  "heroDaemon",
  "heroDyklanne"
]);

const images = new Map();
let chargementEssentiel = null;
let chargementComplet = null;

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
    // Une source relative doit suivre CE module, pas l'URL du document. Sans
    // cela, un aperçu ouvert depuis /tools/ cherchait /tools/Images/... et un
    // déploiement sous une route imbriquée perdait silencieusement ses arts.
    image.src = new URL(source, import.meta.url).href;
  });
}

function chargerToutEnArrierePlan() {
  if (chargementComplet) return chargementComplet;
  const restantes = Object.entries(STORY_ASSETS)
    .filter(([cle]) => !images.has(cle));
  chargementComplet = Promise.all(
    restantes.map(([cle, source]) => chargerImage(cle, source))
  );
  return chargementComplet;
}

export function prechargerHistoire({ complet = false } = {}) {
  if (typeof Image === "undefined") {
    return Promise.resolve([]);
  }
  if (complet) return chargerToutEnArrierePlan();
  if (!chargementEssentiel) {
    chargementEssentiel = Promise.all(
      STORY_ASSETS_ESSENTIELS.map((cle) => chargerImage(cle, STORY_ASSETS[cle]))
    ).then((resultats) => {
      // Ne pas await : l'écran de chargement disparaît dès que l'essentiel
      // est prêt, tandis que les vraies cartes arrivent en tâche de fond.
      chargerToutEnArrierePlan();
      return resultats;
    });
  }
  return chargementEssentiel;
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
