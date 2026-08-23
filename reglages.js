// =====================================================================
// Spellaho - Preferences du joueur
// ---------------------------------------------------------------------
// Source unique des reglages persistes : volumes, animations, qualite
// graphique, deck retenu et derniere section visitee. Le module lit et
// ecrit le stockage local, applique les reglages au document et previent
// les abonnes ; personne d'autre ne touche a la cle de stockage.
//
// Les volumes restent la propriete d'`audio.js`, qui possede deja sa
// propre persistance et ses bus. On ne les recopie pas ici : on les lit
// et on les ecrit a travers son API, sans quoi deux sources de verite
// finiraient par diverger.
// =====================================================================
import { music, sound } from "./audio.js?v=20260823-ulgod-musique-1";

const STORAGE_KEY = "spellaho-reglages";
// Toute rupture de format incremente ce numero. Une sauvegarde d'une autre
// version est ignoree plutot que reinterpretee de travers : le joueur
// retrouve les valeurs par defaut au lieu d'un menu a moitie casse.
const SCHEMA_VERSION = 1;

export const ANIMATION_LEVELS = ["completes", "reduites", "aucune"];
export const QUALITY_LEVELS = ["auto", "haute", "basse"];

const DEFAULTS = Object.freeze({
  animations: "completes",
  qualite: "auto",
  sonsInterface: true,
  deckJoueur: "",
  derniereSection: "hub"
});

const listeners = new Set();
let prefs = { ...DEFAULTS };

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.version !== SCHEMA_VERSION) return null;
    return parsed.valeurs && typeof parsed.valeurs === "object" ? parsed.valeurs : null;
  } catch {
    // Navigation privee, quota plein, JSON abime : on repart des defauts.
    return null;
  }
}

function writeStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, valeurs: prefs }));
  } catch {
    // La partie doit rester jouable meme sans persistance.
  }
}

// Chaque champ est ramene dans son domaine : une sauvegarde bricolee a la
// main ne doit pas pouvoir injecter une valeur que le reste du code ne
// sait pas traiter.
function sanitize(source = {}) {
  return {
    animations: ANIMATION_LEVELS.includes(source.animations) ? source.animations : DEFAULTS.animations,
    qualite: QUALITY_LEVELS.includes(source.qualite) ? source.qualite : DEFAULTS.qualite,
    sonsInterface: typeof source.sonsInterface === "boolean" ? source.sonsInterface : DEFAULTS.sonsInterface,
    deckJoueur: typeof source.deckJoueur === "string" ? source.deckJoueur.slice(0, 40) : DEFAULTS.deckJoueur,
    derniereSection: typeof source.derniereSection === "string" ? source.derniereSection.slice(0, 24) : DEFAULTS.derniereSection
  };
}

// --- Volumes ----------------------------------------------------------
// Exposes en pourcentage pour les curseurs du menu ; `audio.js` travaille
// en 0..1 et se charge seul de les retenir.

export const VOLUME_BUSES = ["master", "music", "sfx"];

export function getVolume(bus) {
  return Math.round(sound.getVolume(bus) * 100);
}

export function setVolume(bus, pourcent) {
  if (!VOLUME_BUSES.includes(bus)) return;
  const valeur = Math.min(100, Math.max(0, Math.round(Number(pourcent) || 0)));
  sound.setVolume(bus, valeur / 100);
  // Le lecteur musical calcule son gain a partir des bus : sans ce rappel,
  // la piste en cours garderait l'ancien volume jusqu'au morceau suivant.
  music.refreshVolume();
  notify();
}

// --- Reglages ---------------------------------------------------------

export function getPrefs() {
  return { ...prefs };
}

export function getPref(cle) {
  return prefs[cle];
}

export function setPref(cle, valeur) {
  if (!(cle in DEFAULTS)) return;
  const suivant = sanitize({ ...prefs, [cle]: valeur });
  if (suivant[cle] === prefs[cle]) return;
  prefs = suivant;
  writeStorage();
  applyPrefs();
  notify();
}

export function resetPrefs() {
  prefs = { ...DEFAULTS };
  writeStorage();
  applyPrefs();
  notify();
}

export function onPrefsChange(callback) {
  if (typeof callback !== "function") return () => {};
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notify() {
  const instantane = getPrefs();
  for (const callback of listeners) {
    try { callback(instantane); } catch (error) { console.error("Reglages : abonne en erreur.", error); }
  }
}

// --- Application au document -----------------------------------------

// Le systeme d'exploitation a le dernier mot quand le joueur n'a rien
// choisi : « reduire les animations » est une preference d'accessibilite,
// pas un detail cosmetique.
export function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// Niveau d'animation reellement applique, systeme compris.
export function effectiveAnimations() {
  if (prefs.animations === "aucune") return "aucune";
  if (prefersReducedMotion()) return "reduites";
  return prefs.animations;
}

// Un telephone ou une machine peu dotee ne doit pas payer les effets
// coûteux du mode « haute ». `auto` tranche a partir du materiel declare.
export function effectiveQuality() {
  if (prefs.qualite !== "auto") return prefs.qualite;
  const petitEcran = Math.min(window.innerWidth, window.innerHeight) <= 600;
  const peuDeCoeurs = (navigator.hardwareConcurrency || 8) <= 4;
  const peuDeMemoire = (navigator.deviceMemory || 8) <= 4;
  return petitEcran || peuDeCoeurs || peuDeMemoire ? "basse" : "haute";
}

export function applyPrefs() {
  const racine = document.documentElement;
  racine.dataset.animations = effectiveAnimations();
  racine.dataset.qualite = effectiveQuality();
}

// --- Plein ecran ------------------------------------------------------
// Non persiste : les navigateurs refusent d'y entrer sans geste utilisateur,
// une preference sauvegardee ne pourrait donc pas etre restauree au chargement.

export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.());
      return false;
    }
    const cible = document.documentElement;
    await (cible.requestFullscreen?.() ?? cible.webkitRequestFullscreen?.());
    return true;
  } catch {
    // iOS Safari sur iPhone ne propose pas l'API : l'appelant l'annonce.
    return isFullscreen();
  }
}

export function fullscreenAvailable() {
  const cible = document.documentElement;
  return typeof (cible.requestFullscreen || cible.webkitRequestFullscreen) === "function";
}

// --- Sons d'interface -------------------------------------------------
// Passage oblige des bruitages du menu : une seule garde a maintenir quand
// le joueur coupe les sons d'interface sans couper le reste.

export function playUi(nom) {
  if (!prefs.sonsInterface) return;
  sound.play(nom);
}

// --- Amorcage ---------------------------------------------------------

prefs = sanitize(readStorage() || {});
applyPrefs();

// Le systeme peut changer d'avis en cours de session (mode economie
// d'energie, reglage d'accessibilite bascule).
try {
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
    applyPrefs();
    notify();
  });
} catch {
  // Navigateur sans addEventListener sur MediaQueryList : sans consequence.
}
