// =====================================================================
// Spellaho - Comptes joueurs
// ---------------------------------------------------------------------
// Inscription, connexion, session. Ce module ne detient QUE les
// identifiants : l'identifiant public, l'adresse e-mail et l'empreinte du
// mot de passe. La progression — XP, niveau, grade, statistiques — reste
// la propriete de `progression.js`, et les deux se rejoignent par le meme
// `id`. Creer un compte ici cree donc aussi son profil de jeu, et s'y
// connecter le rend actif.
//
// CE QUE CE SYSTEME EST, ET CE QU'IL N'EST PAS
// --------------------------------------------
// Spellaho est un site statique : il n'a aucun serveur pour verifier une
// identite. Les comptes vivent donc dans le navigateur de l'appareil, et
// rien d'autre. Concretement :
//   - un compte cree ici ne suit pas le joueur sur un autre appareil ;
//   - quiconque a acces au navigateur a acces aux donnees ;
//   - ce n'est pas une protection, c'est une commodite.
// Le mot de passe est tout de meme derive par PBKDF2 avec un sel propre a
// chaque compte, et jamais conserve en clair : non pas pour proteger la
// partie, mais parce que les joueurs reutilisent leurs mots de passe
// ailleurs, et qu'un mot de passe lisible dans un stockage local est un
// mot de passe divulgue.
//
// L'interface le dit au joueur, en toutes lettres. Le jour ou un vrai
// serveur existera, seules `inscrire()` et `connecter()` changeront.
// =====================================================================
import { createAccount, getAccount, loadAccounts, setActiveAccountId, updateAccount } from "./progression.js?v=20260824-aetheria-6";

const STORAGE_KEY = "spellaho-comptes";
const SCHEMA_VERSION = 1;
// 210 000 iterations : la recommandation OWASP pour PBKDF2-SHA256. Le
// calcul prend une fraction de seconde, une seule fois par connexion.
const ITERATIONS = 210000;

const MIN_MOT_DE_PASSE = 8;
const MAX_IDENTIFIANT = 24;

export const ERREURS = {
  identifiantCourt: "L'identifiant doit compter au moins 3 caractères.",
  identifiantPris: "Cet identifiant est déjà utilisé sur cet appareil.",
  emailInvalide: "Cette adresse e-mail ne semble pas valide.",
  emailPris: "Un compte existe déjà avec cette adresse sur cet appareil.",
  motDePasseCourt: `Le mot de passe doit compter au moins ${MIN_MOT_DE_PASSE} caractères.`,
  confirmation: "Les deux mots de passe ne correspondent pas.",
  inconnus: "Adresse e-mail ou mot de passe incorrect.",
  indisponible: "Le stockage du navigateur est inaccessible : la navigation privée empêche de garder un compte.",
  nonSecurise: "Les comptes demandent une connexion sécurisée. Ouvre le jeu en https, ou depuis cet ordinateur — une adresse en http sur le réseau local n'y donne pas accès."
};

// --- Stockage ---------------------------------------------------------

function lire() {
  try {
    const brut = localStorage.getItem(STORAGE_KEY);
    if (!brut) return { comptes: [], sessionId: "" };
    const parse = JSON.parse(brut);
    if (!parse || parse.version !== SCHEMA_VERSION) return { comptes: [], sessionId: "" };
    return {
      comptes: Array.isArray(parse.comptes) ? parse.comptes : [],
      sessionId: typeof parse.sessionId === "string" ? parse.sessionId : ""
    };
  } catch {
    // Stockage refuse ou donnee abimee : on repart d'un etat vide plutot
    // que de laisser le menu dans un etat a moitie lu.
    return { comptes: [], sessionId: "" };
  }
}

function ecrire(donnees) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, ...donnees }));
    return true;
  } catch {
    return false;
  }
}

export function stockageDisponible() {
  try {
    const temoin = "spellaho-test";
    localStorage.setItem(temoin, "1");
    localStorage.removeItem(temoin);
    return true;
  } catch {
    return false;
  }
}

// `crypto.subtle` n'existe QUE dans un contexte sécurisé : HTTPS, ou
// `localhost`. Une page servie en clair sur une adresse de réseau local —
// `http://192.168.1.22:4173`, celle qu'on tape forcément depuis un téléphone —
// n'en est pas un, et l'objet vaut `undefined`. Sans ce test, `derive()` levait
// un TypeError et l'écran de compte se figeait sans un mot d'explication.
//
// ON NE DÉGRADE PAS LE HACHAGE. Remplacer PBKDF2 par un calcul maison écrit
// pour l'occasion donnerait un écran qui fonctionne et des mots de passe qui
// ne sont plus protégés — c'est-à-dire pire que la panne, parce que plus
// personne ne s'en apercevrait. On refuse donc l'opération, en disant
// exactement pourquoi et ce qu'il faut faire.
export function chiffrementDisponible() {
  return typeof crypto !== "undefined"
    && typeof crypto.subtle?.importKey === "function"
    && typeof crypto.subtle?.deriveBits === "function";
}

// --- Empreinte du mot de passe ---------------------------------------

function enHexa(buffer) {
  return [...new Uint8Array(buffer)].map((o) => o.toString(16).padStart(2, "0")).join("");
}

async function derive(motDePasse, selHexa) {
  const encodeur = new TextEncoder();
  const sel = Uint8Array.from(selHexa.match(/.{2}/g).map((o) => parseInt(o, 16)));
  const cle = await crypto.subtle.importKey("raw", encodeur.encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: sel, iterations: ITERATIONS, hash: "SHA-256" },
    cle,
    256
  );
  return enHexa(bits);
}

// Comparaison a duree constante : inutile face a quelqu'un qui lit deja le
// stockage, mais c'est la forme juste et elle ne coûte rien.
function memeEmpreinte(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let differences = 0;
  for (let i = 0; i < a.length; i += 1) differences |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return differences === 0;
}

// --- Validation -------------------------------------------------------

export function normaliserEmail(valeur) {
  return String(valeur || "").trim().toLowerCase();
}

// Volontairement permissif : le but est d'attraper la faute de frappe
// evidente, pas de rejeter une adresse valide mais inhabituelle.
export function emailValide(valeur) {
  const email = normaliserEmail(valeur);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

// --- Lecture ----------------------------------------------------------

export function compteConnecte() {
  const { comptes, sessionId } = lire();
  if (!sessionId) return null;
  const identite = comptes.find((c) => c.id === sessionId);
  if (!identite) return null;
  // La progression fait foi pour le nom affiche : le joueur peut l'avoir
  // change ailleurs, et deux sources de verite finiraient par diverger.
  const profil = getAccount(identite.id);
  return profil ? { ...identite, profil } : null;
}

export function nombreDeComptes() {
  return lire().comptes.length;
}

// --- Actions ----------------------------------------------------------

export async function inscrire({ identifiant, email, motDePasse, confirmation, avatar = "" }) {
  if (!stockageDisponible()) return { ok: false, erreur: ERREURS.indisponible };

  const nom = String(identifiant || "").trim().slice(0, MAX_IDENTIFIANT);
  const adresse = normaliserEmail(email);

  if (nom.length < 3) return { ok: false, erreur: ERREURS.identifiantCourt, champ: "identifiant" };
  if (!emailValide(adresse)) return { ok: false, erreur: ERREURS.emailInvalide, champ: "email" };
  if (String(motDePasse || "").length < MIN_MOT_DE_PASSE) {
    return { ok: false, erreur: ERREURS.motDePasseCourt, champ: "motDePasse" };
  }
  if (motDePasse !== confirmation) return { ok: false, erreur: ERREURS.confirmation, champ: "confirmation" };

  const { comptes, sessionId } = lire();
  if (comptes.some((c) => normaliserEmail(c.email) === adresse)) {
    return { ok: false, erreur: ERREURS.emailPris, champ: "email" };
  }
  if (comptes.some((c) => c.identifiant.toLowerCase() === nom.toLowerCase())) {
    return { ok: false, erreur: ERREURS.identifiantPris, champ: "identifiant" };
  }

  if (!chiffrementDisponible()) return { ok: false, erreur: ERREURS.nonSecurise };

  const sel = enHexa(crypto.getRandomValues(new Uint8Array(16)));
  const empreinte = await derive(motDePasse, sel);

  // Le profil de jeu est cree en premier : c'est lui qui porte l'`id`, et
  // l'identite s'y raccroche. L'inverse laisserait une identite orpheline
  // si la creation du profil echouait.
  const profil = createAccount({ name: nom, avatar });
  const identite = {
    id: profil.id,
    identifiant: nom,
    email: adresse,
    sel,
    empreinte,
    creeLe: Date.now()
  };

  if (!ecrire({ comptes: [...comptes, identite], sessionId: profil.id })) {
    return { ok: false, erreur: ERREURS.indisponible };
  }
  setActiveAccountId(profil.id);
  return { ok: true, compte: { ...identite, profil } };
}

export async function connecter({ email, motDePasse }) {
  if (!stockageDisponible()) return { ok: false, erreur: ERREURS.indisponible };
  if (!chiffrementDisponible()) return { ok: false, erreur: ERREURS.nonSecurise };

  const adresse = normaliserEmail(email);
  const { comptes } = lire();
  const identite = comptes.find((c) => normaliserEmail(c.email) === adresse);

  // Même message et même travail que le compte existe ou non : annoncer
  // « cette adresse est inconnue » revient à confirmer qui possède un
  // compte sur cet appareil.
  const sel = identite?.sel || enHexa(new Uint8Array(16));
  const empreinte = await derive(String(motDePasse || ""), sel);
  if (!identite || !memeEmpreinte(empreinte, identite.empreinte)) {
    return { ok: false, erreur: ERREURS.inconnus, champ: "motDePasse" };
  }

  if (!ecrire({ comptes, sessionId: identite.id })) {
    return { ok: false, erreur: ERREURS.indisponible };
  }
  setActiveAccountId(identite.id);
  return { ok: true, compte: { ...identite, profil: getAccount(identite.id) } };
}

export function deconnecter() {
  const { comptes } = lire();
  ecrire({ comptes, sessionId: "" });
  setActiveAccountId("");
}

// Renomme le joueur. Le nom vit dans la progression ; l'identite garde le
// sien en miroir pour que la liste des comptes reste lisible.
export function renommer(nouveauNom) {
  const connecte = compteConnecte();
  if (!connecte) return { ok: false, erreur: "Aucun compte connecté." };
  const nom = String(nouveauNom || "").trim().slice(0, MAX_IDENTIFIANT);
  if (nom.length < 3) return { ok: false, erreur: ERREURS.identifiantCourt };

  const { comptes, sessionId } = lire();
  if (comptes.some((c) => c.id !== connecte.id && c.identifiant.toLowerCase() === nom.toLowerCase())) {
    return { ok: false, erreur: ERREURS.identifiantPris };
  }
  ecrire({
    comptes: comptes.map((c) => (c.id === connecte.id ? { ...c, identifiant: nom } : c)),
    sessionId
  });
  updateAccount(connecte.id, { name: nom });
  return { ok: true };
}

export function changerAvatar(avatar) {
  const connecte = compteConnecte();
  if (!connecte) return false;
  updateAccount(connecte.id, { avatar: String(avatar || "") });
  return true;
}

// Comptes deja crees sur cet appareil, pour proposer une reconnexion
// rapide sans faire ressaisir l'adresse.
export function comptesConnus() {
  const { comptes } = lire();
  const profils = loadAccounts();
  return comptes.map((c) => ({
    id: c.id,
    identifiant: c.identifiant,
    email: c.email,
    niveau: profils.find((p) => p.id === c.id)?.level || 1
  }));
}

// =====================================================================
// Durabilite des donnees
// ---------------------------------------------------------------------
// Un stockage local n'est pas eternel. Les navigateurs l'evincent quand
// l'espace manque, et Safari va plus loin : il efface les donnees d'un
// site non installe apres sept jours sans visite. Un joueur pouvait donc
// perdre compte et progression sans avoir rien fait.
//
// Deux reponses, complementaires :
//   - demander le stockage PERSISTANT, qui met le site a l'abri de
//     l'eviction automatique ;
//   - permettre d'emporter ses donnees dans un fichier, seule facon de
//     changer d'appareil ou de revenir apres un effacement.
// =====================================================================

// Les cles que Spellaho possede. Toute nouvelle cle doit figurer ici,
// sinon elle sortira du perimetre de la sauvegarde sans que rien ne le
// signale.
const CLES_SPELLAHO = [
  "spellaho-comptes",
  "spellaho-active-account-v1",
  "spellaho-accounts-v1",
  "spellaho-reglages",
  "spellaho-audio-prefs",
  "spellaho-partie-en-cours"
];

// Le navigateur n'accorde la persistance qu'a un site qu'il juge digne
// d'interet — installe sur l'ecran d'accueil, visite regulierement, ou
// apres accord explicite. Un refus n'est pas une erreur : les donnees
// restent, simplement evincables si l'espace vient a manquer.
export async function demanderPersistance() {
  if (!navigator.storage?.persist) return { possible: false, accorde: false };
  try {
    const dejaAccorde = await navigator.storage.persisted?.();
    if (dejaAccorde) return { possible: true, accorde: true };
    return { possible: true, accorde: await navigator.storage.persist() };
  } catch {
    return { possible: false, accorde: false };
  }
}

export async function etatDuStockage() {
  const etat = { persistant: false, utiliseMo: null, disponibleMo: null };
  try {
    etat.persistant = Boolean(await navigator.storage?.persisted?.());
    const estimation = await navigator.storage?.estimate?.();
    if (estimation) {
      etat.utiliseMo = Math.round((estimation.usage || 0) / 1048576 * 10) / 10;
      etat.disponibleMo = Math.round((estimation.quota || 0) / 1048576);
    }
  } catch {
    // API absente : on rend l'etat par defaut plutot que d'echouer.
  }
  return etat;
}

// --- Emporter ses donnees ---------------------------------------------

export function exporterSauvegarde() {
  const donnees = {};
  for (const cle of CLES_SPELLAHO) {
    const valeur = localStorage.getItem(cle);
    if (valeur !== null) donnees[cle] = valeur;
  }
  return {
    format: "spellaho-sauvegarde",
    version: 1,
    exporteLe: new Date().toISOString(),
    donnees
  };
}

// Le fichier porte la date : un joueur qui en garde plusieurs doit
// pouvoir reconnaitre le plus recent sans l'ouvrir.
export function nomDeFichierSauvegarde() {
  const [date] = new Date().toISOString().split("T");
  const compte = compteConnecte();
  const qui = compte ? compte.identifiant.replace(/[^\w-]+/g, "-") : "invite";
  return `spellaho-${qui}-${date}.json`;
}

export function importerSauvegarde(contenu) {
  let paquet = null;
  try {
    paquet = typeof contenu === "string" ? JSON.parse(contenu) : contenu;
  } catch {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde Spellaho." };
  }
  if (!paquet || paquet.format !== "spellaho-sauvegarde" || !paquet.donnees) {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde Spellaho." };
  }
  if (paquet.version !== 1) {
    return { ok: false, erreur: "Cette sauvegarde vient d'une version plus récente du jeu." };
  }

  // On ne prend que les cles connues : un fichier trafique ne doit pas
  // pouvoir ecrire n'importe quoi dans le stockage du site.
  const retenues = Object.entries(paquet.donnees)
    .filter(([cle, valeur]) => CLES_SPELLAHO.includes(cle) && typeof valeur === "string");
  if (retenues.length === 0) {
    return { ok: false, erreur: "Cette sauvegarde ne contient aucune donnée exploitable." };
  }

  try {
    for (const [cle, valeur] of retenues) localStorage.setItem(cle, valeur);
  } catch {
    return { ok: false, erreur: ERREURS.indisponible };
  }
  return { ok: true, cles: retenues.length };
}
