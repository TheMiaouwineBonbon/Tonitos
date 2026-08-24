// Deux règles CSS qui portent le MÊME sélecteur ont la même spécificité : c'est
// donc leur ordre dans le fichier qui tranche, et une media query n'y change
// rien. Une surcharge responsive placée AVANT une règle globale qui redéclare
// la même propriété ne s'applique donc jamais — elle est morte, mais rien ne le
// signale : ni erreur, ni avertissement, ni différence visible. On en avait 22
// accumulées au fil des passes, héritées d'une époque où le téléphone passait
// par des paliers en max-width.
//
// Ce module les retrouve, pour que le smoke test refuse leur retour.

// Un raccourci couvre ses composantes : sans cette table, `padding-top`
// paraîtrait vivant alors qu'un `padding` placé plus bas l'écrase.
const FAMILLES = Object.freeze({
  padding: ["padding-top", "padding-right", "padding-bottom", "padding-left", "padding-block", "padding-inline"],
  margin: ["margin-top", "margin-right", "margin-bottom", "margin-left", "margin-block", "margin-inline"],
  gap: ["row-gap", "column-gap"],
  inset: ["top", "right", "bottom", "left"],
  "border-radius": [
    "border-top-left-radius", "border-top-right-radius",
    "border-bottom-right-radius", "border-bottom-left-radius"
  ],
  background: ["background-color", "background-image", "background-position", "background-size", "background-repeat"],
  font: ["font-size", "font-family", "font-weight", "font-style", "line-height"],
  border: ["border-width", "border-style", "border-color"],
  flex: ["flex-grow", "flex-shrink", "flex-basis"]
});

function couvre(plusBas, plusHaut) {
  if (plusBas === plusHaut) return true;
  return Boolean(FAMILLES[plusBas]?.includes(plusHaut));
}

// Découpe la feuille en règles, en retenant la media query qui les contient.
// Les commentaires et les chaînes sont sautés, mais les numéros de ligne
// restent ceux du fichier d'origine.
function decouper(source) {
  const regles = [];
  const pile = [];
  let i = 0;
  let debut = 0;
  while (i < source.length) {
    if (source.startsWith("/*", i)) {
      const fin = source.indexOf("*/", i + 2);
      i = fin === -1 ? source.length : fin + 2;
      continue;
    }
    const c = source[i];
    if (c === '"' || c === "'") {
      const quote = c;
      i += 1;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\") i += 1;
        i += 1;
      }
      i += 1;
      continue;
    }
    if (c === "{") {
      const tete = source.slice(debut, i).replace(/\/\*[\s\S]*?\*\//g, "").trim().replace(/\s+/g, " ");
      if (tete.startsWith("@")) {
        pile.push(tete);
        i += 1;
        debut = i;
        continue;
      }
      let profondeur = 1;
      let j = i + 1;
      while (j < source.length && profondeur > 0) {
        if (source.startsWith("/*", j)) {
          const fin = source.indexOf("*/", j + 2);
          j = fin === -1 ? source.length : fin + 2;
          continue;
        }
        if (source[j] === "{") profondeur += 1;
        else if (source[j] === "}") profondeur -= 1;
        j += 1;
      }
      regles.push({
        selecteur: tete,
        media: pile[pile.length - 1] || "",
        proprietes: proprietes(source.slice(i + 1, j - 1)),
        ligne: source.slice(0, i).split("\n").length
      });
      i = j;
      debut = i;
      continue;
    }
    if (c === "}") {
      pile.pop();
      i += 1;
      debut = i;
      continue;
    }
    if (c === ";") {
      i += 1;
      debut = i;
      continue;
    }
    i += 1;
  }
  // Les étapes de keyframes ne sont pas des sélecteurs : elles portent le même
  // nom d'une animation à l'autre sans jamais se concurrencer.
  return regles.filter((regle) => !/^(from|to|[\d.]+%)/.test(regle.selecteur));
}

function proprietes(corps) {
  const noms = [];
  for (const declaration of corps.replace(/\/\*[\s\S]*?\*\//g, "").split(";")) {
    const separateur = declaration.indexOf(":");
    if (separateur < 1) continue;
    const nom = declaration.slice(0, separateur).trim();
    if (/^[a-z-]+$/i.test(nom) && !nom.startsWith("--")) noms.push(nom);
  }
  return noms;
}

export function surchargesNeutralisees(source) {
  const regles = decouper(source);
  const trouvees = [];
  for (let a = 0; a < regles.length; a += 1) {
    const haut = regles[a];
    if (!haut.media) continue;
    for (const nom of haut.proprietes) {
      for (let b = a + 1; b < regles.length; b += 1) {
        const bas = regles[b];
        if (bas.media || bas.selecteur !== haut.selecteur) continue;
        if (bas.proprietes.some((plusBas) => couvre(plusBas, nom))) {
          trouvees.push({
            ligne: haut.ligne,
            media: haut.media,
            selecteur: haut.selecteur,
            propriete: nom,
            ecraseeLigne: bas.ligne
          });
          break;
        }
      }
    }
  }
  return trouvees;
}
