// Identifiants uniques, utilisables partout — y compris hors contexte sécurisé.
//
// POURQUOI CE MODULE EXISTE
// -------------------------
// Le jeu appelait `crypto.randomUUID()` à une vingtaine d'endroits : création
// de compte, ouverture de partie, identifiant de chaque carte piochée, de
// chaque jeton, de chaque créature envoyée au cimetière.
//
// Or `crypto.randomUUID` n'est exposé QUE dans un contexte sécurisé. Le
// navigateur en considère deux : HTTPS, et `localhost`. Une page servie en
// clair sur une adresse de réseau local — `http://192.168.1.22:4173`, celle
// qu'on tape forcément depuis un téléphone — n'en est pas un : la méthode
// vaut simplement `undefined`, et le premier appel lève
// « crypto.randomUUID is not a function ».
//
// Le défaut était donc invisible sur la machine de développement, qui ouvre le
// jeu sur `localhost`, et systématique sur le téléphone, qui ne le peut pas.
// Il ne tenait ni à iOS ni à Safari : n'importe quel appareil atteignant le
// serveur par son adresse IP tombait dessus, dès le premier écran.
//
// `crypto.getRandomValues`, lui, n'est PAS réservé aux contextes sécurisés.
// Le repli reste donc cryptographiquement solide ; il ne perd que la commodité
// du format tout fait.

// Table hexadécimale pré-calculée : deux caractères par octet, sans passer par
// `toString(16)` et son remplissage à chaque appel.
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

// Renvoie un identifiant au format UUID v4.
export function identifiantUnique() {
  // Chemin normal : HTTPS ou localhost.
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  // Repli hors contexte sécurisé. `getRandomValues` reste disponible.
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const octets = new Uint8Array(16);
    crypto.getRandomValues(octets);
    // Marqueurs de version et de variante, comme le veut la RFC 4122 : version
    // 4 sur le quatrième octet fort, variante 10xx sur le neuvième.
    octets[6] = (octets[6] & 0x0f) | 0x40;
    octets[8] = (octets[8] & 0x3f) | 0x80;
    const h = HEX;
    return (
      h[octets[0]] + h[octets[1]] + h[octets[2]] + h[octets[3]] + "-" +
      h[octets[4]] + h[octets[5]] + "-" +
      h[octets[6]] + h[octets[7]] + "-" +
      h[octets[8]] + h[octets[9]] + "-" +
      h[octets[10]] + h[octets[11]] + h[octets[12]] + h[octets[13]] + h[octets[14]] + h[octets[15]]
    );
  }

  // Dernier recours : aucun générateur n'est exposé. On ne prétend pas à
  // l'unicité cryptographique, seulement à ne pas collisionner dans une partie.
  // Un compteur garantit l'unicité même si deux appels tombent sur la même
  // milliseconde, ce que `Math.random` seul ne suffit pas à écarter.
  compteurDeSecours += 1;
  const alea = Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  const temps = Date.now().toString(16).padStart(12, "0").slice(-12);
  return (
    temps.slice(0, 8) + "-" + temps.slice(8, 12) + "-4" +
    alea.slice(0, 3) + "-a" + alea.slice(3, 6) + "-" +
    alea.slice(6, 12) + HEX[compteurDeSecours & 0xff] + HEX[(compteurDeSecours >> 8) & 0xff]
  );
}

let compteurDeSecours = 0;
