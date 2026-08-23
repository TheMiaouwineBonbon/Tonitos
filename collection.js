// =====================================================================
// Spellaho - Navigateur de cartes
// ---------------------------------------------------------------------
// Une seule implementation de la collection, montee dans deux endroits :
// le panneau « Collection » de l'accueil et la section « Cartes » du menu
// en partie. Sans ce module, les deux ecrans auraient chacun leur grille,
// leurs filtres et leur cache, et les corrections n'auraient jamais lieu
// qu'a un seul des deux endroits.
//
// Les vignettes affichent les SVG **deja generes** par
// `tools/generate-cards.js` (le meme gabarit `carte-gabarit.mjs` que le
// jeu) : illustration, titre, cout, element, texte, mots-cles, force et
// vie y sont deja dessines. Les redessiner au vol pour 200 cartes serait
// plus lent, et surtout ferait diverger la collection du jeu.
// =====================================================================
import { DATA_VERSION, SVG_VERSION } from "./version.mjs?v=20260823-ulgod-musique-1";

export const FAMILLES = ["Blanc", "Bleu", "Noir", "Rouge", "Vert", "Incolore", "Multicolore"];

export const TEINTES = {
  Blanc: "#f6ecd2",
  Bleu: "#57b6f0",
  Noir: "#a98cd0",
  Rouge: "#e2603c",
  Vert: "#6fc267",
  Incolore: "#b9b3a5",
  Multicolore: "#c79bf0"
};

const TYPES = [
  { id: "creature", nom: "Créatures" },
  { id: "land", nom: "Terrains" },
  { id: "spell", nom: "Sorts" },
  { id: "token", nom: "Jetons" }
];

// --- Catalogue --------------------------------------------------------
// Charge une seule fois pour toute la page, quel que soit le nombre de
// navigateurs montes : deux ecrans ne telechargent pas deux catalogues.

let catalogue = null;
let chargement = null;

export async function chargerCatalogue() {
  if (catalogue) return catalogue;
  if (chargement) return chargement;
  chargement = (async () => {
    const noms = ["cards", "lands", "spells", "tokens"];
    const reponses = await Promise.all(noms.map((nom) => fetch(`./data/${nom}.json?v=${DATA_VERSION}`)));
    if (reponses.some((reponse) => !reponse.ok)) throw new Error("Catalogue indisponible");
    const [cards, lands, spells, tokens] = await Promise.all(reponses.map((reponse) => reponse.json()));
    catalogue = { cards, lands, spells, tokens };
    return catalogue;
  })();
  try {
    return await chargement;
  } catch (erreur) {
    console.error("Spellaho : collection indisponible.", erreur);
    chargement = null;
    return null;
  }
}

// Vue a plat, triee, avec le type de chaque carte et son texte de
// recherche deja normalise : la frappe au clavier ne recalcule rien.
let cartesAplaties = null;

async function toutesLesCartes() {
  if (cartesAplaties) return cartesAplaties;
  const donnees = await chargerCatalogue();
  if (!donnees) return null;
  const groupes = [
    ["creature", donnees.cards],
    ["land", donnees.lands],
    ["spell", donnees.spells],
    ["token", donnees.tokens]
  ];
  cartesAplaties = groupes
    .flatMap(([type, liste]) => (liste || []).map((carte) => ({
      ...carte,
      typeCarte: type,
      recherche: sansAccent(`${carte.name} ${carte.subtitle || ""} ${carte.family || ""} ${carte.type || ""} ${carte.abilityText || ""}`)
    })))
    .sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base", numeric: true }));
  return cartesAplaties;
}

// Chargement paresseux des vignettes. Un seul observateur pour toute la
// page, partage par les deux navigateurs de cartes : chaque `<object>`
// ne recoit sa source qu'a l'approche de l'ecran, puis n'est plus suivi.
const observateur = "IntersectionObserver" in globalThis
  ? new IntersectionObserver((entrees, obs) => {
      for (const entree of entrees) {
        if (!entree.isIntersecting) continue;
        const noeud = entree.target;
        obs.unobserve(noeud);
        if (noeud.dataset.src && !noeud.data) noeud.data = noeud.dataset.src;
      }
    }, { rootMargin: "300px" })
  // Sans observateur, tout part d'un coup : le rendu reste correct, seul
  // le confort de chargement se perd.
  : { observe: (noeud) => { if (noeud.dataset.src) noeud.data = noeud.dataset.src; }, unobserve() {} };

// Meme convention de nom que la page Cartes et que le generateur.
export function urlSvg(carte) {
  const fichier = `${carte.name}.svg`.replace(/[<>:"/\\|?*]/g, "-");
  return `./Images/Cartes/${encodeURIComponent(fichier)}?v=${SVG_VERSION}`;
}

// --- Montage ----------------------------------------------------------

/**
 * Monte un navigateur de cartes dans les noeuds fournis.
 * Chaque instance a ses propres filtres : ouvrir la collection depuis le
 * menu en partie ne doit pas changer ce que l'accueil affichait.
 */
export function monterCollection({ grille, recherche, familles, types, compteur, vide, surClicCarte }) {
  if (!grille) return null;

  const filtres = { familles: new Set(), types: new Set() };
  let cartes = [];
  let prete = false;

  function construireFiltres() {
    if (familles) {
      const presentes = new Set(cartes.map((carte) => carte.family).filter(Boolean));
      familles.replaceChildren(
        ...FAMILLES.filter((famille) => presentes.has(famille))
          .map((famille) => puce(famille, famille, TEINTES[famille], filtres.familles))
      );
    }
    if (types) {
      types.replaceChildren(...TYPES.map((type) => puce(type.nom, type.id, null, filtres.types)));
    }
  }

  function puce(libelle, valeur, teinte, ensemble) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "home-chip";
    bouton.dataset.valeur = valeur;
    bouton.setAttribute("aria-pressed", "false");
    bouton.innerHTML = teinte
      ? `<span class="home-chip-dot" style="--teinte:${teinte}"></span>${echapper(libelle)}`
      : echapper(libelle);
    bouton.addEventListener("click", () => {
      if (ensemble.has(valeur)) ensemble.delete(valeur);
      else ensemble.add(valeur);
      rendre();
    });
    return bouton;
  }

  function filtrees() {
    const requete = sansAccent((recherche?.value || "").trim());
    return cartes.filter((carte) => {
      if (filtres.familles.size > 0 && !filtres.familles.has(carte.family)) return false;
      if (filtres.types.size > 0 && !filtres.types.has(carte.typeCarte)) return false;
      if (requete && !carte.recherche.includes(requete)) return false;
      return true;
    });
  }

  function vignette(carte) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "home-card";
    // `<object>` et non `<img>` : les SVG generes referencent leur
    // illustration, leurs medaillons et leur icone d'element par chemin
    // relatif. Un SVG charge dans un `<img>` est rendu en mode isole et
    // le navigateur y bloque toute ressource externe — on n'obtenait que
    // le cadre, sans dessin. La page Cartes utilise deja `<object>` pour
    // cette raison ; c'est le seul moyen d'afficher la vraie carte.
    const objet = document.createElement("object");
    objet.type = "image/svg+xml";
    objet.tabIndex = -1;
    objet.setAttribute("role", "img");
    objet.setAttribute("aria-label", `Carte ${carte.name}`);
    // La source n'est posee qu'a l'approche de l'ecran : 200 documents SVG
    // charges d'un coup bloqueraient l'ouverture de la collection.
    // L'observation, elle, attend l'insertion dans le document — voir
    // `rendre()`.
    objet.dataset.src = urlSvg(carte);
    const nom = document.createElement("span");
    nom.className = "home-card-name";
    nom.textContent = carte.name;
    bouton.append(objet, nom);
    bouton.addEventListener("click", () => surClicCarte?.(carte));
    return bouton;
  }

  function rendre() {
    if (!prete) return;
    for (const bouton of familles?.children || []) {
      bouton.setAttribute("aria-pressed", String(filtres.familles.has(bouton.dataset.valeur)));
    }
    for (const bouton of types?.children || []) {
      bouton.setAttribute("aria-pressed", String(filtres.types.has(bouton.dataset.valeur)));
    }
    const liste = filtrees();
    grille.replaceChildren(...liste.map(vignette));
    // L'observation vient APRES l'insertion : un `IntersectionObserver` ne
    // rapporte rien sur un noeud encore detache du document, et aucune
    // vignette ne recevait sa source — la grille restait vide.
    for (const objet of grille.querySelectorAll("object[data-src]")) observateur.observe(objet);
    if (vide) vide.hidden = liste.length > 0;
    if (compteur) {
      compteur.textContent = liste.length === cartes.length
        ? `${cartes.length} cartes dans la collection.`
        : `${liste.length} carte${liste.length > 1 ? "s" : ""} sur ${cartes.length}.`;
    }
  }

  recherche?.addEventListener("input", rendre);

  return {
    // Appele a chaque ouverture ; ne reconstruit qu'au premier passage.
    async ouvrir() {
      if (prete) return true;
      const liste = await toutesLesCartes();
      if (!liste) {
        if (compteur) compteur.textContent = "Collection indisponible hors ligne.";
        return false;
      }
      cartes = liste;
      construireFiltres();
      prete = true;
      rendre();
      return true;
    },
    rendre,
    get total() {
      return cartes.length;
    },
    // Positionne les filtres depuis l'exterieur (bouton « Voir les cartes »
    // d'un deck) sans que l'appelant touche a l'etat interne.
    appliquerFiltres({ familles: f = [], types: t = [] } = {}) {
      filtres.familles = new Set(f);
      filtres.types = new Set(t);
      if (recherche) recherche.value = "";
      rendre();
    }
  };
}

// --- Utilitaires partages ---------------------------------------------

export function echapper(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caractere]);
}

export function sansAccent(valeur) {
  return String(valeur ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
