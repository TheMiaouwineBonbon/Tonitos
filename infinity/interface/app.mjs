import {available,missing,playable,refreshStarter} from '../progression/origin.mjs';
import {origin} from './origin.mjs';
// ============================================================================
// Spellaho : INFINITY — Contrôleur Principal Unifié (PC & Smartphone)
// ============================================================================

import { loadCatalogBrowser } from "../engine/catalog.mjs";
import { OFFICIAL_DECKS } from "../engine/decks.mjs";
import { createMatch } from "../engine/match.mjs";
import { createDailyChallenge, createTutorialMatch } from "../engine/puzzles.mjs";
import { AI_PERSONALITIES } from "../ai/personalities.mjs";
import {Friends} from '../network/friends.mjs';
import { InfinityNetworkClient } from "../network/client.mjs";
import {
  getLevelFromXp,
  getRankFromMmr,
  loadProfile,
  recordMatchOutcome,
  saveProfile
} from "../progression/profile.mjs";
import {
  isCloudConfigured,
  loadCloudSession,
  pullOnlineProfile,
  pushOnlineProfile,
  resolveCloudConflict
} from "../progression/cloud.mjs";
import { audio } from "./audio.mjs";
import { fx } from "./fx.mjs";
import { icon } from "./icons.mjs";
import { BoardController } from "./board-ui.mjs";
import { DeckbuilderView } from "./deckbuilder-ui.mjs";
import { CodexView } from "./codex-ui.mjs";
import { ExpeditionView } from "./expedition-ui.mjs";
import {hub,recover} from './chronicles3.mjs';
import { SanctuaryView } from "./sanctuary-ui.mjs";
import {conquest} from './conquest.mjs';
import { CampaignView } from "./campaign-ui.mjs";
import { ReplayView } from "./replay-ui.mjs";

import {
  openCreditsModal,
  openSettingsModal,
  renderMultiplayerScreen,
  renderPlayHubScreen,
  renderPortalScreen,
  renderProfileScreen
} from "./modes-ui.mjs";
import { escapeHtml } from "./card-view.mjs";

const SCREEN_TITLES = {
  portal: "",
  play: "Arène d'Aetheria",
  sanctuary: "Sanctuaire des Invocations",
  campaign: "Conquête d’Aetheria",
  expedition: "Expédition Roguelite",
  deckbuilder: "Mes decks",
  codex: "Collection & Codex",
  replays: "Lecteur de Replays",
  multiplayer: "Multijoueur en ligne",
  profile: "Profil d'Invocateur",
  match: "Duel sur l'Autel"
};

class InfinityApp {
  constructor() {
    this.catalog = null;
    window.addEventListener("spellaho-storage-error",()=>this.toast("Sauvegarde locale en difficulté. Exporte ton profil avant de quitter."));
    this.profile = loadProfile();
    refreshStarter(this.profile);
    this.screen = "portal";
    this.net = location.hostname.endsWith(".github.io") || location.search.includes("direct=1") ? new Friends(this) : new InfinityNetworkClient("");
    this.board = new BoardController(this);
    this.deckbuilder = new DeckbuilderView(this);
    this.codex = new CodexView(this);
    this.expedition = new ExpeditionView(this);
    this.sanctuary = new SanctuaryView(this);
    this.campaign = new CampaignView(this);
    this.replays = new ReplayView(this);
    this.cinema = null;
    this._cloudPushTimer = null;
    this.cloudStatus = loadCloudSession() ? "idle" : "signed-out";
  }

  async init() {
    fx.init();
    this.applyAccessibilitySettings();
    this.bindGlobalEvents();
    // Do not compete with catalog and first-frame requests on mobile.
    setTimeout(()=>this.registerServiceWorker(),3500);

    this.net.onStatusChange = (info) => this.board.setSyncStatus(info);
    this.net.onUpdate = (room) => {
      if (room?.match) {
        if (!document.body.classList.contains("in-match") || !this.board.isOnline || this.board.state?.matchId !== room.match.matchId) {
          this.closeModal();this.enterMatchChrome();
          this.board.startOnlineMatch(room, this.net.side);
        } else {
          this.board.updateOnlineRoom(room);
        }
      }
    };

    try {
      this.catalog = await loadCatalogBrowser("../data/", "../");

      this.saveCurrentProfile({ skipCloud: true });
      this.syncCloudOnStartup();
      if(!new URLSearchParams(location.search).has('room') && recover(this))return;
      this.maybePlayIntroSequence();
      if(this.profile.accountType==="guest")this.toast("Invité · progression limitée à cette session.");

      if (new URLSearchParams(location.search).get("room")) {
        this.navigate("multiplayer");
      } else {
        this.navigate("portal");
      }
    } catch (err) {
      const main = document.getElementById("app-main");
      if (main) {
        main.innerHTML = `<div class="panel"><h2>Erreur de chargement du catalogue</h2><p>${escapeHtml(err.message)}</p></div>`;
      }
    }
  }

  registerServiceWorker() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  maybePlayIntroSequence() {
    if (this.profile.settings.skipIntro || this.profile.settings.reducedMotion) return;
    try {
      if (sessionStorage.getItem("spellaho_intro_seen") === "1") return;
      sessionStorage.setItem("spellaho_intro_seen", "1");
    } catch { /* ignore */ }

    const splash = document.createElement("div");
    splash.className = "intro-splash";
    splash.innerHTML = `
      <div class="intro-studio">G I G A M E</div>
      <div class="intro-energies-row">
        <img src="../Images/Types/Lumieres.webp" alt="">
        <img src="../Images/Types/Eau.webp" alt="">
        <img src="../Images/Types/Tenebres.webp" alt="">
        <img src="../Images/Types/Feu.webp" alt="">
        <img src="../Images/Types/Plantes.webp" alt="">
      </div>
      <img class="intro-logo" src="../Images/Logo Jeu/Spellaho.webp" alt="Spellaho">
      <div class="intro-infinity-tag">I N F I N I T Y</div>
      <div class="intro-skip-hint">Toucher pour passer</div>
    `;
    const dismiss = () => {
      splash.classList.add("is-leaving");
      setTimeout(() => splash.remove(), 380);
    };
    splash.addEventListener("click", dismiss);
    document.body.append(splash);
    setTimeout(dismiss, 1850);
  }

  bindGlobalEvents() {
    document.getElementById("btn-credits")?.addEventListener("click", () => openCreditsModal(this));

    const backdrop = document.getElementById("modal-backdrop");
    backdrop?.addEventListener("click", (e) => {
      if (e.target === backdrop) this.closeModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) this.closeModal();
    });
    window.addEventListener("online", () => {
      const s = loadCloudSession();
      if (s?.pendingSync && !s.conflict) this.flushCloudPush();
    });
  }

  applyAccessibilitySettings() {
    const s = this.profile.settings;
    document.body.classList.toggle("high-contrast", Boolean(s.highContrast));
    document.body.classList.toggle("reduced-motion", Boolean(s.reducedMotion));
    document.body.classList.toggle("cb-mode", Boolean(s.colorblind));
    document.documentElement.style.setProperty("--font-scale", String(s.fontScale || 1));
    document.documentElement.style.setProperty("--anim-speed", String(s.animSpeed || 1));
    document.body.classList.toggle("soft-light",Boolean(s.softLight));
    fx.setReduced(s.reducedMotion || s.graphicsQuality === "eco");
    audio.configure({
      musicVolume: (s.musicVolume ?? 0.35) * (s.masterVolume ?? 0.8),
      sfxVolume: (s.sfxVolume ?? 0.65) * (s.masterVolume ?? 0.8),
      muted: s.muted
    });
  }

  renderMobileTabbar() {
    const bar = document.getElementById("mobile-tabbar");
    if (!bar) return;
    const tabs = [
      { id: "portal", label: "Accueil", ico: "crown" },
      { id: "codex", label: "Collection", ico: "spark" },
      { id: "sanctuary", label: "Invocation", ico: "compass" },
      { id: "deckbuilder", label: "Decks", ico: "decks" },
      { id: "profile", label: "Moi", ico: "shield" }
    ];
    bar.innerHTML = tabs.map((t) => `
      <button class="mobile-tab-btn ${this.screen === t.id ? "active" : ""}" data-mtab="${t.id}">
        ${icon(t.ico)}
        <span>${t.label}</span>
      </button>
    `).join("");
    bar.querySelectorAll("[data-mtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.playSfx("click");
        this.navigate(btn.dataset.mtab);
      });
    });
  }

  renderChrome() {
    const left = document.getElementById("chrome-left");
    const center = document.getElementById("chrome-center");
    const right = document.getElementById("chrome-right");
    if (!left || !center || !right) return;

    const lvl = getLevelFromXp(this.profile.xp);
    const rank = getRankFromMmr(this.profile.mmr);
    const muted = Boolean(this.profile.settings.muted);
    const inMatch = document.body.classList.contains("in-match");

    this.renderMobileTabbar();

    if (this.screen === "portal" && !inMatch) {
      left.innerHTML = `
        <button class="brand-logo-btn" id="chrome-logo-btn" aria-label="Spellaho INFINITY">
          <img src="../Images/Logo Jeu/Spellaho.webp" alt="Spellaho" class="brand-logo-img">
        </button>
        <button class="game-pill" id="chrome-histoire-btn">
          ${icon("book")}
          <span>Conquête</span>
        </button>
        <button class="game-pill" id="chrome-cinema-btn" title="Cinématique pixel art — Les Légendes d'Aetheria">
          ${icon("spark")}
          <span>Cinématique</span>
        </button>
      `;
      center.innerHTML = "";
      hub(this);
      right.innerHTML = `
        <button class="game-pill" id="chrome-seals-pill" title="Ouvrir les invocations" style="padding:7px 13px;font-size:0.84rem;">
          <span class="res-dot" style="background:#6fc8ff;"></span>
          <span>${this.profile.resources.cristaux} Cristaux</span>
        </button>
        <button class="profile-badge-btn" id="chrome-profile-btn">
          <img class="profile-badge-emblem" src="${escapeHtml(rank.icon)}" alt="${escapeHtml(rank.label)}">
          <span class="profile-badge-copy">
            <strong>${escapeHtml(this.profile.name)}</strong>
            <small>Niv. ${lvl.level} · ${escapeHtml(rank.label)} · ${this.profile.xp} XP</small>
            <span class="profile-xp-bar"><i style="width:${lvl.progressPct}%"></i></span>
          </span>
        </button>
      `;

      document.getElementById("chrome-histoire-btn")?.addEventListener("click", () => this.navigate("campaign"));
      document.getElementById("chrome-cinema-btn")?.addEventListener("click", () => this.openCinema(0));
      document.getElementById("chrome-seals-pill")?.addEventListener("click", () => this.navigate("sanctuary"));
      document.getElementById("chrome-profile-btn")?.addEventListener("click", () => this.navigate("profile"));
      return;
    }

    if (inMatch) {
      left.innerHTML = `
        <button class="game-pill" id="chrome-match-back">
          ${icon("back")}
          <span>Accueil</span>
        </button>
      `;
      center.innerHTML = `<span class="screen-heading" style="font-size:1.02rem;">Spellaho : INFINITY</span>`;
      right.innerHTML = `
        <button class="icon-circle-btn" id="chrome-mute-btn" title="Son">${icon(muted ? "soundOff" : "soundOn")}</button>
        <button class="icon-circle-btn" id="chrome-settings-btn" title="Paramètres">${icon("cog")}</button>
      `;
      document.getElementById("chrome-match-back")?.addEventListener("click", () => {
        if (!confirm("Quitter le duel et revenir à l’accueil ?")) return;
        if (this.board.isOnline) this.net.disconnect();
        this.navigate("portal");
      });
      document.getElementById("chrome-mute-btn")?.addEventListener("click", () => {
        this.profile.settings.muted = audio.toggleMute();
        this.saveCurrentProfile();
        this.renderChrome();
      });
      document.getElementById("chrome-settings-btn")?.addEventListener("click", () => openSettingsModal(this));
      return;
    }

    left.innerHTML = `
      <button class="game-pill" id="chrome-back-btn">
        ${icon("back")}
        <span>Retour</span>
      </button>
    `;
    center.innerHTML = `<h1 class="screen-heading">${escapeHtml(SCREEN_TITLES[this.screen] || "Spellaho : INFINITY")}</h1>`;
    right.innerHTML = `
      <button class="icon-circle-btn" id="chrome-mute-btn" title="Son">${icon(muted ? "soundOff" : "soundOn")}</button>
      <button class="profile-badge-btn" id="chrome-profile-btn" style="min-width:185px;padding:6px 14px 6px 8px;">
        <img class="profile-badge-emblem" src="${escapeHtml(rank.icon)}" alt="" style="width:32px;height:32px;">
        <span class="profile-badge-copy">
          <strong>${escapeHtml(this.profile.name)}</strong>
          <small>Niv. ${lvl.level} · ${escapeHtml(rank.label)}</small>
        </span>
      </button>
    `;

    document.getElementById("chrome-back-btn")?.addEventListener("click", () => {
      audio.playSfx("click");
      this.replays.stopPlayback();
      this.navigate("portal");
    });
    document.getElementById("chrome-profile-btn")?.addEventListener("click", () => this.navigate("profile"));
    document.getElementById("chrome-mute-btn")?.addEventListener("click", () => {
      this.profile.settings.muted = audio.toggleMute();
      this.saveCurrentProfile();
      this.renderChrome();
    });
  }

  enterMatchChrome() {
    document.body.classList.add("in-match");
    document.body.dataset.screen = "match";
    this.renderChrome();
  }

  commitRewards(candidate){
    if(candidate.accountType!=="guest" && !saveProfile(candidate)){
      this.toast("Enregistrement impossible. Opération annulée, solde inchangé.");
      return false;
    }
    Object.assign(this.profile,candidate);
    this.renderChrome();
    this.scheduleCloudPush();
    return true;
  }

  saveCurrentProfile({ skipCloud = false } = {}) {
    saveProfile(this.profile);
    this.renderChrome();
    if (!skipCloud) this.scheduleCloudPush();
  }

  recordMatch(matchState, side, initOptionsForReplay = null) {
    const res = recordMatchOutcome(this.profile, matchState, side, initOptionsForReplay);
    this.renderChrome();
    this.scheduleCloudPush();
    return res;
  }

  applyCloudProfile(nextProfile) {
    this.profile = nextProfile;
    refreshStarter(this.profile);
    saveProfile(this.profile);
    this.applyAccessibilitySettings();
    this.renderChrome();
  }

  scheduleCloudPush() {
    if (!isCloudConfigured() || this.profile.accountType === "guest") return;
    const session = loadCloudSession();
    if (!session || session.conflict) return;
    clearTimeout(this._cloudPushTimer);
    this._cloudPushTimer = setTimeout(() => this.flushCloudPush(), 900);
  }

  async flushCloudPush() {
    if (!isCloudConfigured() || this.profile.accountType === "guest") return null;
    const session = loadCloudSession();
    if (!session || session.conflict) return null;
    this.cloudStatus = "syncing";
    const res = await pushOnlineProfile(this.profile);
    if (res.status === "saved") {
      this.cloudStatus = "synced";
    } else if (res.status === "conflict") {
      this.cloudStatus = "conflict";
      if (!document.body.classList.contains("in-match")) {
        this.openCloudConflictModal(res.conflict);
      } else {
        this.toast("Sauvegarde plus récente détectée sur un autre appareil (à résoudre dans Profil).");
      }
    } else if (res.status === "expired") {
      this.cloudStatus = "signed-out";
      this.toast(res.error || "Session en ligne expirée. Reconnecte-toi dans Profil.");
    } else if (res.status === "offline") {
      this.cloudStatus = "offline";
    }
    if (this.screen === "profile" && !document.body.classList.contains("in-match")) {
      renderProfileScreen(this);
    }
    return res;
  }

  async syncCloudOnStartup() {
    if (!isCloudConfigured()) return;
    const session = loadCloudSession();
    if (!session) return;
    if (session.conflict) {
      this.cloudStatus = "conflict";
      return;
    }
    this.cloudStatus = "syncing";
    if (session.pendingSync) {
      await this.flushCloudPush();
      return;
    }
    const initial=JSON.stringify(this.profile);
    const res = await pullOnlineProfile({
      isCurrent:()=>loadCloudSession()?.token===session.token && loadCloudSession()?.rev===session.rev,
      hasLocalChanges:()=>document.body.classList.contains('in-match') || JSON.stringify(this.profile)!==initial
    });
    if(res.status==="stale")return;
    if (res.status === "updated" && res.profile) {
      this.cloudStatus = "synced";
      this.applyCloudProfile(res.profile);
      this.toast(`Profil synchronisé (${session.email} · rév. ${res.rev}).`);
      if (!document.body.classList.contains('in-match')) this.navigate(this.screen);
    } else if (res.status === "up-to-date") {
      this.cloudStatus = "synced";
    } else if (res.status === "conflict") {
      this.cloudStatus = "conflict";
      if(!document.body.classList.contains('in-match'))this.openCloudConflictModal(res.conflict);
      else this.toast("Sauvegardes différentes. Ouvre ton profil après la partie.");
    } else if (res.status === "expired") {
      this.cloudStatus = "signed-out";
      this.toast("Session en ligne expirée. Reconnecte-toi dans Profil.");
    } else if (res.status === "offline") {
      this.cloudStatus = "offline";
    }
    if (this.screen === "profile" && !document.body.classList.contains("in-match")) renderProfileScreen(this);
  }

  openCloudConflictModal(conflict) {
    if (!conflict?.remoteProfile) return;
    const localP = this.profile;
    const remoteP = conflict.remoteProfile;
    const localCards = Object.keys(localP.ownedCards || {}).length;
    const remoteCards = Object.keys(remoteP.ownedCards || {}).length;
    const localDecks = (localP.customDecks || []).length;
    const remoteDecks = (remoteP.customDecks || []).length;
    const remoteDate = conflict.remoteUpdatedAt
      ? new Date(conflict.remoteUpdatedAt).toLocaleString("fr-FR")
      : "récemment";

    this.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Sauvegarde plus récente détectée</h2>
      <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.45;">
        Un autre appareil a enregistré une version plus récente de ton compte (révision <strong>#${conflict.remoteRev}</strong>, ${escapeHtml(remoteDate)}).
        Pour éviter toute perte de cartes ou de decks, choisis la version à conserver :
      </p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:14px 0;">
        <div style="padding:12px;border-radius:10px;background:rgba(255,212,122,0.08);border:1px solid rgba(255,212,122,0.45);">
          <div style="font-family:var(--font-display);color:var(--text-gold);font-weight:700;margin-bottom:6px;">Sauvegarde en ligne (#${conflict.remoteRev})</div>
          <div style="font-size:0.82rem;line-height:1.5;">
            <div><strong>${escapeHtml(remoteP.name || "Invocateur")}</strong> · Niv. ${getLevelFromXp(remoteP.xp).level}</div>
            <div>${remoteCards} cartes · ${remoteDecks} deck(s) perso</div>
            <div>${remoteP.resources?.or || 0} Or · ${remoteP.resources?.cristaux || 0} Cristaux</div>
            <div>${remoteP.stats?.wins || 0}V / ${remoteP.stats?.losses || 0}D</div>
          </div>
        </div>
        <div style="padding:12px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);">
          <div style="font-family:var(--font-display);color:#fff2d6;font-weight:700;margin-bottom:6px;">Cet appareil</div>
          <div style="font-size:0.82rem;line-height:1.5;">
            <div><strong>${escapeHtml(localP.name || "Invocateur")}</strong> · Niv. ${getLevelFromXp(localP.xp).level}</div>
            <div>${localCards} cartes · ${localDecks} deck(s) perso</div>
            <div>${localP.resources?.or || 0} Or · ${localP.resources?.cristaux || 0} Cristaux</div>
            <div>${localP.stats?.wins || 0}V / ${localP.stats?.losses || 0}D</div>
          </div>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:14px;">
        <button class="btn" id="cloud-keep-local">Garder cet appareil (remplacer en ligne)</button>
        <button class="btn btn-primary" id="cloud-load-remote">Charger la sauvegarde en ligne</button>
      </div>
    `);

    document.getElementById("cloud-load-remote")?.addEventListener("click", async () => {
      const res = await resolveCloudConflict("remote", this.profile);
      if (res.status === "loaded-remote" && res.profile) {
        this.cloudStatus = "synced";
        this.applyCloudProfile(res.profile);
        this.closeModal();
        this.toast(`Sauvegarde en ligne (#${res.session.rev}) restaurée.`);
        this.navigate(this.screen);
      }
    });

    document.getElementById("cloud-keep-local")?.addEventListener("click", async () => {
      const res = await resolveCloudConflict("local", this.profile);
      if (res.status === "saved") {
        this.cloudStatus = "synced";
        this.closeModal();
        this.toast(`Version locale envoyée en ligne (rév. #${res.rev}).`);
        if (this.screen === "profile" && !document.body.classList.contains("in-match")) renderProfileScreen(this);
      } else if (res.status === "conflict") {
        this.openCloudConflictModal(res.conflict);
      } else {
        this.toast(res.error || "Impossible d'envoyer la sauvegarde.");
      }
    });
  }

  async openCinema(startSceneIndex = 0) {
    try {
      const {CinemaPlayer}=await import('./cinema.mjs');
      this.cinema ??= new CinemaPlayer(this);
      if(!document.body.classList.contains('in-match'))await this.cinema.open(startSceneIndex);
    } catch {return this.toast("Cinématique indisponible. Vérifie ta connexion.")}

  }

  navigate(screen) {
    this.board?.cancelTurn();
    this.board?.stopGestures?.();
    window.scrollTo(0,0);
    document.getElementById("card-inspector")?.classList.add("hidden");
    this.screen = screen;
    document.body.classList.remove("in-match");
    document.body.dataset.screen = screen;
    document.body.dataset.energy = "neutral";
    this.renderChrome();

    if(!this.profile.starterId && screen!=="profile")return origin(this,screen);
    switch (screen) {
      case "portal":      renderPortalScreen(this); break;
      case "play":        renderPlayHubScreen(this); break;
      case "sanctuary":   this.sanctuary.render(); break;
      case "campaign": conquest(this,this.questTab||'route');this.questTab=null;break;
      case "expedition":  this.expedition.render(); break;
      case "deckbuilder": this.deckbuilder.render(); break;
      case "codex":       this.codex.render(); break;
      case "replays":     this.replays.render(); break;
      case "multiplayer": renderMultiplayerScreen(this); break;
      case "profile":     renderProfileScreen(this); break;
      default:            renderPortalScreen(this);
    }
  }

  launchQuickAiMatch({
    playerDeckSpec = available(this)[0],
    playerDeityId = null,
    personalityId = "ulgod",
    difficultyId = "stratege",
    enableEvents = false
  } = {}) {
    if(!playable(this,playerDeckSpec))return this.toast("Cartes manquantes dans ta collection.");
    const pers = AI_PERSONALITIES[personalityId] || AI_PERSONALITIES.ulgod;
    const oppDeck = OFFICIAL_DECKS.find((d) => d.id === pers.defaultDeckId) || OFFICIAL_DECKS[1];
    const initOpts = {
      mode: "ai",
      seed: Date.now(),
      playerName: this.profile.name,
      playerAvatar: this.profile.avatar,
      playerDeckSpec,
      playerDeityId: playerDeityId || playerDeckSpec.deityId,
      opponentName: `${pers.name} (${difficultyId})`,
      opponentAvatar: pers.avatar,
      opponentDeckSpec: oppDeck,
      opponentDeityId: pers.defaultDeityId,
      enableEvents
    };
    const match = createMatch(initOpts, this.catalog);
    this.board.startLocalMatch(match, {
      viewerSide: "player",
      aiConfig: { side: "opponent", difficultyId, personalityId },
      initOptionsForReplay: initOpts
    });
  }

  launchDailyChallenge() {
    const daily = createDailyChallenge(this.catalog);
    this.toast(`${daily.title} — ${daily.subtitle}`);
    this.board.startLocalMatch(daily.state, {
      viewerSide: "player",
      aiConfig: { side: "opponent", difficultyId: "stratege", personalityId: "umi" }
    });
  }

  launchTutorial() {
    const tuto = createTutorialMatch(this.catalog);
    this.board.startLocalMatch(tuto, {
      viewerSide: "player",
      aiConfig: { side: "opponent", difficultyId: "initie", personalityId: "ulgod" }
    });
  }

  openModal(html) {
    const backdrop = document.getElementById("modal-backdrop");
    const box = document.getElementById("modal-box");
    if (!backdrop || !box) return;
    if(backdrop.classList.contains("hidden")) this.beforeModal = document.activeElement;
    document.getElementById("card-inspector")?.classList.add("hidden");
    box.innerHTML = html;
    box.scrollTop = 0;
    box.tabIndex = -1;
    backdrop.classList.remove("hidden");
    box.focus({preventScroll:true});
  }

  closeModal() {
    const layer=document.getElementById("modal-backdrop");
    if (!layer || layer.classList.contains("hidden")) return;
    layer.classList.add("hidden");
    this.beforeModal?.focus({preventScroll:true});
  }

  toast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    container.append(node);
    setTimeout(() => node.remove(), 3400);
  }
}

const app = new InfinityApp();
window.__SPELLAHO_INFINITY__ = app;
app.init();
