// Règles temporelles partagées par le moteur et les tests de l'Histoire.
//
// La scène ne peut pas couper sa dernière phrase : sa durée réelle comprend
// le temps de frappe ET un court temps de lecture. La machine à écrire évite
// aussi d'afficher un mot tronqué après un espace (notamment le disgracieux
// « d' » qui apparaissait seul dans la scène de la taverne).

export const VITESSE_TEXTE = 58;
export const PAUSE_LECTURE = 1.15;

export function texteTypewriter(texte, caracteres) {
  const source = String(texte || "");
  if (!source) return "";
  const longueur = Math.max(1, Math.min(source.length, Math.floor(caracteres)));
  if (longueur >= source.length) return source;

  const tranche = source.slice(0, longueur);
  const prochain = source.charAt(longueur);
  // Une coupe au milieu du premier mot reste préférable à une boîte vide.
  // Dès qu'un mot entier existe, on attend la fin du suivant pour le révéler.
  if (prochain && !/\s/.test(prochain)) {
    const dernierEspace = Math.max(tranche.lastIndexOf(" "), tranche.lastIndexOf("\n"));
    if (dernierEspace > 0) return tranche.slice(0, dernierEspace).trimEnd();
  }
  const rogne = tranche.trimEnd();
  // UNE BOÎTE AFFICHÉE N'EST JAMAIS VIDE. `trimEnd` rend la chaîne vide quand
  // la tranche ne contient que de l'espace — ce qui arrive dès qu'une réplique
  // commence par une espace ou une tabulation. Aucune réplique n'est dans ce
  // cas aujourd'hui, mais la faute serait invisible à l'écriture et
  // ressortirait sous la forme déjà vue trois fois : le cadre « RENA » ouvert
  // sur du vide. On rend donc le premier caractère non blanc plutôt que rien.
  if (rogne) return rogne;
  const premier = source.search(/\S/);
  return premier < 0 ? source.slice(0, longueur) : source.slice(premier, premier + 1);
}

export function etatDialogue(scene, tempsScene, forceComplete = false) {
  let index = -1;
  for (let i = 0; i < (scene?.dialogues?.length || 0); i += 1) {
    if (tempsScene >= scene.dialogues[i].at) index = i;
    else break;
  }
  if (index < 0) return null;

  const replique = scene.dialogues[index];
  const caracteres = forceComplete
    ? replique.texte.length
    : Math.max(1, Math.floor((tempsScene - replique.at) * VITESSE_TEXTE));
  const complete = caracteres >= replique.texte.length;
  return {
    index,
    replique,
    caracteres: Math.min(caracteres, replique.texte.length),
    complete,
    texte: complete ? replique.texte : texteTypewriter(replique.texte, caracteres)
  };
}

export function dureeSceneEffective(scene) {
  const derniere = scene?.dialogues?.at?.(-1);
  if (!derniere) return Math.max(0, scene?.duree || 0);
  const finNarration = derniere.at + derniere.texte.length / VITESSE_TEXTE + PAUSE_LECTURE;
  return Math.max(scene.duree, finNarration);
}

export function dureeChapitreEffective(chapitre) {
  return chapitre.scenes.reduce((total, scene) => total + dureeSceneEffective(scene), 0);
}
