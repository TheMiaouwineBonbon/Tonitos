// Clés de cache partagées. `game.js`, `accueil.js` et `cartes.js` lisent le
// même catalogue : sans une version commune, chacun en téléchargeait sa
// propre copie et le navigateur gardait trois exemplaires du même fichier.
// À bumper à chaque modification de `data/*.json` ou de `Images/Cartes`.
export const DATA_VERSION = "20260823-ulgod-musique-1";
export const SVG_VERSION = "20260823-ulgod-musique-1";

// Version affichée au joueur, en bas de l'écran d'accueil.
export const GAME_VERSION = "1.0";
