import {available,missing,playable} from '../progression/origin.mjs';
import {arena} from "./arena.mjs";
import {dial} from "./astrolabe.mjs";
// ============================================================================
// Spellaho : INFINITY — Accueil Orbital, Arène Jouer, Multijoueur, Profil & Règles
// ============================================================================

import { COLOR_META } from "../engine/mana.mjs";
import { DEITIES } from "../engine/deities.mjs";
import { OFFICIAL_DECKS } from "../engine/decks.mjs";
import {
  RAID_BOSSES,
  TACTICAL_PUZZLES,
  buildPuzzleStateFromSpec,
  createRaidMatch
} from "../engine/puzzles.mjs";
import { renderQrCodeSvg } from "../engine/qrcode.mjs";
import {bosses} from '../network/friends.mjs';
import { createMatch } from "../engine/match.mjs";
import { AI_DIFFICULTIES, AI_PERSONALITIES } from "../ai/personalities.mjs";
import {
  DEFAULT_MISSIONS,
  exportProfileJson,
  getLevelFromXp,
  getRankFromMmr,
  importProfileJson
} from "../progression/profile.mjs";
import {
  MIN_ACCOUNT_PASSWORD_LEN,
  isCloudConfigured,
  loadCloudSession,
  loginOnlineAccount,
  logoutOnlineAccount,
  pullOnlineProfile,
  registerOnlineAccount
} from "../progression/cloud.mjs";
import { loadMpSession } from "../network/client.mjs";
import { escapeHtml } from "./card-view.mjs";
import { icon } from "./icons.mjs";

function renderInviteQrBadge(urlOrCode) {
  return renderQrCodeSvg(urlOrCode, { pixelSize: 132 });
}

/**
 * Écran d'accueil plein écran fidèle à l'âme de Spellaho :
 * - À gauche : Le Portail Runique avec les 5 énergies en orbite képlérienne et le médaillon doré « Jouer »
 * - À droite : Les 4 tuiles mates bois brûlé & or (Mes decks, Collection, Expédition, Paramètres)
 * - En dessous : La pilule émeraude « Reprendre / Défi du jour » + « Comment jouer »
 */
export function renderPortalScreen(app) {
  const main = document.getElementById("app-main");
  const savedMp = loadMpSession();
  const customCount = app.profile.customDecks.length;
  const totalDecks = available(app).length;
  const hasResume = Boolean(savedMp || app.expedition?.run);

  const resumeTitle = savedMp
    ? "Reprendre le duel en ligne"
    : app.expedition?.run
      ? "Reprendre l'Expédition"
      : "Défi quotidien d'Aetheria";
  const resumeSub = savedMp
    ? `Salon ${savedMp.code} · Reconnexion sécurisée`
    : app.expedition?.run
      ? `${app.expedition.run.heroName} · Étape ${app.expedition.run.currentStage + 1}/6`
      : "Duel du jour identique pour tous · Événements actifs";

  main.innerHTML = `
    <section class="home-stage-grid" aria-label="Accueil Spellaho INFINITY">
      <!-- Colonne Gauche : Portail Orbital & Médaillon Jouer -->
      <div class="home-portal-col">
        <div class="home-portal">
          <div class="home-portal-halo" aria-hidden="true"></div>
          <div class="home-portal-ring home-portal-ring--outer" aria-hidden="true"></div>
          <div class="home-portal-ring home-portal-ring--inner" aria-hidden="true"></div>

          <div class="home-energies" aria-hidden="true">
            <span class="home-orbite" data-energy="Blanc"><i></i></span>
            <span class="home-orbite" data-energy="Bleu"><i></i></span>
            <span class="home-orbite" data-energy="Noir"><i></i></span>
            <span class="home-orbite" data-energy="Rouge"><i></i></span>
            <span class="home-orbite" data-energy="Vert"><i></i></span>
          </div>

          <button class="home-play-orb" id="home-play-btn" aria-label="Jouer à Spellaho INFINITY">
            ${dial}<span class="home-play-label">Jouer</span>
          </button>
        </div>
      </div>

      <!-- Colonne Droite : Grille 2x2 de tuiles + Pilule Émeraude -->
      <div class="home-tiles-col">
        <div class="home-tiles-grid">
          <button class="home-tile" id="tile-sanctuary">
            ${icon("spark", "ui-ico home-tile-ico")}
            <span class="home-tile-title">Sanctuaire</span>
            <span class="home-tile-sub">5 portails · ${(app.profile.summonState.wishes||0)===1?"1 vœu":`${app.profile.summonState.wishes||0} vœux`}</span>
          </button>

          <button class="home-tile" id="tile-decks">
            ${icon("decks", "ui-ico home-tile-ico")}
            <span class="home-tile-title">Mes decks</span>
            <span class="home-tile-sub">${totalDecks===1?'1 deck jouable':totalDecks+' decks jouables'} · Constructeur</span>
          </button>

          <button class="home-tile" id="tile-collection">
            ${icon("book", "ui-ico home-tile-ico")}
            <span class="home-tile-title">Collection</span>
            <span class="home-tile-sub">${app.catalog.counts.total} cartes · Grimoire &amp; Codex</span>
          </button>

          <button class="home-tile" id="tile-settings">
            ${icon("cog", "ui-ico home-tile-ico")}
            <span class="home-tile-title">Paramètres</span>
            <span class="home-tile-sub">Son, effets, accessibilité</span>
          </button>
        </div>

        <div class="home-resume-row">
          <button class="emerald-pill-btn" id="home-resume-btn">
            <span class="emerald-pill-circle">${icon(hasResume ? "resume" : "crown", "ui-ico")}</span>
            <span class="emerald-pill-copy">
              <strong>${escapeHtml(resumeTitle)}</strong>
              <small>${escapeHtml(resumeSub)}</small>
            </span>
          </button>

          <button class="game-pill" id="home-expedition-btn">
            ${icon("compass")}
            <span>Expédition</span>
          </button>

          <button class="game-pill" id="home-howto-btn">
            ${icon("rules")}
            <span>Comment jouer</span>
          </button>
        </div>
      </div>
    </section>
  `;

  document.getElementById("home-play-btn")?.addEventListener("click", () => app.navigate("play"));
  document.getElementById("tile-sanctuary")?.addEventListener("click", () => app.navigate("sanctuary"));
  document.getElementById("tile-decks")?.addEventListener("click", () => app.navigate("deckbuilder"));
  document.getElementById("tile-collection")?.addEventListener("click", () => app.navigate("codex"));
  document.getElementById("tile-settings")?.addEventListener("click", () => openSettingsModal(app));
  document.getElementById("home-expedition-btn")?.addEventListener("click", () => app.navigate("expedition"));
  document.getElementById("home-howto-btn")?.addEventListener("click", () => openHowToPlayModal(app));

  document.getElementById("home-resume-btn")?.addEventListener("click", async () => {
    if (savedMp) {
      app.navigate("multiplayer");
    } else if (app.expedition?.run) {
      app.navigate("expedition");
    } else {
      app.launchDailyChallenge();
    }
  });
}

export function openHowToPlayModal(app) {
  app.openModal(`
    <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Comment jouer à Spellaho : INFINITY</h2>
    <div style="display:grid;gap:10px;font-size:0.9rem;">
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--text-gold);">1. Mana &amp; Terrains</strong>
        <p style="margin:4px 0 0;color:var(--text-muted);">Pose un terrain par tour depuis ta main pour générer du mana dans les 5 énergies d'Aetheria (Lumière, Eau, Ténèbres, Feu, Nature).</p>
      </div>
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--text-gold);">2. Combat &amp; Mots-clés</strong>
        <p>Glisse une carte depuis ta main sur ta rangée ou sur une cible éclairée. Pour attaquer, glisse une créature prête vers un ennemi ou son héros. Relâche hors cible pour annuler. Survole une carte pour la lire ou maintiens le doigt dessus.</p>
        <p style="margin:4px 0 0;color:var(--text-muted);">Les <strong>Défenseurs</strong> protègent ton héros. Les créatures avec <strong>Vol</strong> les survolent (sauf <strong>Portée</strong>). <strong>Contact mortel</strong> détruit toute cible blessée ; <strong>Lien de vie</strong> te soigne ; <strong>Célérité</strong> attaque immédiatement.</p>
      </div>
      <div class="panel" style="padding:12px;">
        <strong style="color:var(--text-gold);">3. Ascension Divine, Évolutions &amp; Fusions</strong>
        <p style="margin:4px 0 0;color:var(--text-muted);">Accomplis les conditions de ta Divinité protectrice (Stades I à IV) pour débloquer son pouvoir puis l'invoquer gratuitement. Perturbe celle de l'adversaire par <strong>Rupture Runique</strong>. Fais évoluer tes créatures après 2 éliminations ou 3 tours de survie, et découvre les Fusions secrètes !</p>
      </div>
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
      <button class="btn btn-primary" id="howto-tuto">Lancer le Tutoriel guidé</button>
      <button class="btn" id="howto-close">Fermer</button>
    </div>
  `);
  document.getElementById("howto-tuto")?.addEventListener("click", () => {
    app.closeModal();
    app.launchTutorial();
  });
  document.getElementById("howto-close")?.addEventListener("click", () => app.closeModal());
}

export function openCreditsModal(app) {
  app.openModal(`
    <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Crédits — Spellaho : INFINITY</h2>
    <p style="color:var(--text-muted);">Univers d'Aetheria, conception originale, illustrations et musiques : <strong>GIGAME · Spellaho</strong>.</p>
    <p style="font-size:0.86rem;color:var(--text-muted);">Version INFINITY 2.0 : moteur pur déterministe (249/249 cartes auditées), serveur autoritaire avec Brouillard de Guerre, IA tactique équitable à 5 niveaux, Ascension Divine, Évolutions, Fusions, Expédition Roguelite et Constructeur de decks.</p>
    <div style="text-align:right;margin-top:16px;">
      <button class="btn btn-primary" id="cred-close">Fermer</button>
    </div>
  `);
  document.getElementById("cred-close")?.addEventListener("click", () => app.closeModal());
}

export function renderPlayHubScreen(app) {
  const main = document.getElementById("app-main");
  const allPlayerDecks = [
    ...app.profile.customDecks.map((d) => ({ ...d, isCustom: true })),
    ...OFFICIAL_DECKS
  ].filter(d=>playable(app,d));

  arena(main,allPlayerDecks,app);
  const readSelectedDeck = () => {
    const val = document.getElementById("play-p-deck").value;
    if (val.startsWith("custom:")) {
      return app.profile.customDecks.find((d) => d.id === val.slice(7)) || allPlayerDecks[0];
    }
    return OFFICIAL_DECKS.find((d) => d.id === val) || allPlayerDecks[0];
  };

  document.getElementById("btn-goto-mp")?.addEventListener("click", () => app.navigate("multiplayer"));
  document.getElementById("btn-goto-campaign")?.addEventListener("click", () => app.navigate("campaign"));
  document.getElementById("btn-goto-expedition")?.addEventListener("click", () => app.navigate("expedition"));
  document.getElementById("btn-goto-replays")?.addEventListener("click", () => app.navigate("replays"));
  document.getElementById("btn-puzzle-editor")?.addEventListener("click", () => openPuzzleEditorModal(app));

  document.getElementById("btn-launch-ai")?.addEventListener("click", () => {
    const deck = readSelectedDeck();
    const deityId = document.getElementById("play-p-deity").value;
    const persId = document.getElementById("play-ai-pers").value;
    const diffId = document.getElementById("play-ai-diff").value;
    const enableEvents = document.getElementById("play-events-chk").checked;
    app.launchQuickAiMatch({ playerDeckSpec: deck, playerDeityId: deityId, personalityId: persId, difficultyId: diffId, enableEvents });
  });

  document.getElementById("btn-launch-local")?.addEventListener("click", () => {
    const deck = readSelectedDeck();
    const deityId = document.getElementById("play-p-deity").value;
    const enableEvents = document.getElementById("play-events-chk").checked;
    const oppDeck = allPlayerDecks.find(d=>d.id!==deck.id)||deck;
    const match = createMatch({
      mode: "local",
      seed: Date.now(),
      playerName: app.profile.name,
      playerDeckSpec: deck,
      playerDeityId: deityId,
      opponentName: "Joueur 2",
      opponentDeckSpec: oppDeck,
      opponentDeityId: oppDeck.deityId,
      enableEvents
    }, app.catalog);
    app.board.startLocalMatch(match, { viewerSide: "player", aiConfig: null });
  });

  document.getElementById("btn-hub-daily")?.addEventListener("click", () => app.launchDailyChallenge());
  document.getElementById("btn-hub-tuto")?.addEventListener("click", () => app.launchTutorial());

  document.querySelectorAll(".btn-puzzle-go").forEach((b) => {
    b.addEventListener("click", () => {
      const pz = TACTICAL_PUZZLES.find((p) => p.id === b.dataset.pz);
      if (!pz) return;
      const state = pz.setup(app.catalog);
      app.board.startLocalMatch(state, {
        viewerSide: "player",
        aiConfig: { side: "opponent", difficultyId: "initie", personalityId: "aldia" },
        puzzleInfo: pz
      });
    });
  });

  document.querySelectorAll(".btn-raid-go").forEach((b) => {
    b.addEventListener("click", () => {
      const deck = readSelectedDeck();
      const deityId = document.getElementById("play-p-deity").value;
      const match = createRaidMatch(b.dataset.raid, deck, deityId, app.catalog);
      app.board.startLocalMatch(match, {
        viewerSide: "player",
        aiConfig: { side: "opponent", difficultyId: "archimage", personalityId: "ulgod" }
      });
    });
  });
}

export async function renderMultiplayerScreen(app) {
  const main = document.getElementById("app-main");
  const serverOk = await app.net.checkServerAvailable();
  if(app.screen!=="multiplayer"||document.body.classList.contains("in-match"))return;
  const saved = app.net.direct?app.net.saved():loadMpSession();

  const mpDeckOptions = (selectedId = "") => {
    const official = OFFICIAL_DECKS.filter((d) => playable(app, d)).map((d) => ({ id: d.id, name: d.name }));
    const custom = (app.profile.customDecks || []).filter((d) => playable(app, d)).map((d) => ({ id: `custom:${d.id}`, name: `★ ${d.name}` }));
    return [...custom, ...official]
      .map((d) => `<option value="${escapeHtml(d.id)}" ${d.id === selectedId ? "selected" : ""}>${escapeHtml(d.name)}</option>`)
      .join("");
  };
  const resolveMpDeckChoice = (val) => {
    if (String(val || "").startsWith("custom:")) {
      const cid = val.slice(7);
      const found = (app.profile.customDecks || []).find((d) => d.id === cid);
      if (found) return { deckId: found.id, customDeck: found };
    }
    return { deckId: val, customDeck: null };
  };

  main.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px;">
      <p style="margin:0;color:var(--text-muted);">${app.net.direct?"Entre amis · Partage le lien ou le code. L’hôte doit garder cet onglet ouvert. Une connexion directe peut révéler ton adresse IP à ton ami.":"Serveur local · Codes d’invitation et spectateurs"}</p>
      <span class="sync-indicator ${serverOk ? "" : "reconnecting"}">
        ${serverOk ? (app.net.direct?"Connexion directe":"Serveur INFINITY en ligne") : "Serveur local non détecté (node infinity/server.mjs)"}
      </span>
    </div>

    ${saved ? `
      <div class="panel" style="margin-bottom:16px;border-color:var(--or-clair);display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div><strong>Partie interrompue détectée :</strong> Salon <code>${escapeHtml(saved.code)}</code> (${escapeHtml(saved.side)})</div>
        <button class="btn btn-primary btn-sm" id="mp-resume-btn">Reprendre la partie</button>
      </div>
    ` : ""}

    <div class="portal-grid">
      <section class="panel">
        <h3 style="margin:0 0 12px;font-family:var(--font-display);color:var(--text-gold);">Créer un Salon Privé</h3>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <select class="select" id="mp-create-deck">
            ${mpDeckOptions()}
          </select>
          <select class="select" id="mp-create-deity">
            ${DEITIES.map((d) => `<option value="${d.id}">${escapeHtml(d.name)} (${d.color})</option>`).join("")}
          </select>
          <label style="font-size:0.84rem;color:var(--text-muted);"><input type="checkbox" id="mp-spec-chk" checked> Autoriser les spectateurs</label>
          <label style="font-size:0.84rem;color:var(--text-muted);"><input type="checkbox" id="mp-evt-chk"> Activer les Événements d'Aetheria</label>
           ${app.net.direct?'<label>Mode de jeu<select class="select" id="coop-boss"><option value="">Duel</option>'+Object.entries(bosses).map(([k,v])=>'<option value="'+k+'">Raid à deux · '+v+'</option>').join('')+'</select></label><small>En raid, vous partagez les deux decks, 32 PV et la divinité de l’hôte. Vous jouez chacun votre tour face au boss de 44 PV. Si la connexion coupe, l’hôte reprend le salon en premier.</small>':''}
          <button class="btn btn-primary" id="mp-create-btn" ${serverOk ? "" : "disabled"}>Créer un salon</button>
        </div>
        <div id="mp-waiting-box" style="margin-top:14px;"></div>
      </section>

      <section class="panel">
        <h3 style="margin:0 0 12px;font-family:var(--font-display);color:var(--text-gold);">Rejoindre un Salon</h3>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <input class="input" id="mp-join-code" placeholder="Code à 6 caractères (ex: A7K9M2)" maxlength="6" style="text-transform:uppercase;letter-spacing:0.15em;font-weight:700;">
          <select class="select" id="mp-join-deck">
            ${mpDeckOptions("rouge-noir")}
          </select>
          <select class="select" id="mp-join-deity">
            ${DEITIES.map((d) => `<option value="${d.id}" ${d.id === "ulgod" ? "selected" : ""}>${escapeHtml(d.name)} (${d.color})</option>`).join("")}
          </select>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-primary" id="mp-join-btn" style="flex:1;" ${serverOk ? "" : "disabled"}>Rejoindre le salon</button>
            <button class="btn" id="mp-spec-btn" ${serverOk ? "" : "disabled"}>Spectateur</button>
          </div>
        </div>
      </section>
    </div>
  `;

  const urlCode = new URLSearchParams(location.search).get("room");
  if (urlCode) {
    const inp = document.getElementById("mp-join-code");
    if (inp) inp.value = urlCode.toUpperCase();
  }

  document.getElementById("mp-resume-btn")?.addEventListener("click", async () => {
    const resumed = await app.net.resumeSavedSession().catch(e=>{app.toast(e.message);return null});
    if(app.net.direct)return;
    if (resumed?.room?.match) {
      app.board.startOnlineMatch(resumed.room, resumed.side);
    } else {
      app.toast("Le salon a expiré.");
      renderMultiplayerScreen(app);
    }
  });

  document.getElementById("mp-create-btn")?.addEventListener("click", async () => {
    try {
      const deckChoice = resolveMpDeckChoice(document.getElementById("mp-create-deck").value);
      const data = await app.net.createRoom({
        boss:document.getElementById("coop-boss")?.value,
        name: app.profile.name,
        avatar: app.profile.avatar,
        deckId: deckChoice.deckId,
        customDeck: deckChoice.customDeck,
        deityId: document.getElementById("mp-create-deity").value,
        allowSpectators: document.getElementById("mp-spec-chk").checked,
        enableEvents: document.getElementById("mp-evt-chk").checked
      });
      const inviteUrl = `${location.origin}${location.pathname}?room=${data.code}`;
      const waitBox = document.getElementById("mp-waiting-box");
      waitBox.innerHTML = `
        <div class="panel" style="border-color:var(--or-clair);display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
          ${renderInviteQrBadge(inviteUrl)}
          <div>
            <div style="font-size:0.78rem;color:var(--text-muted);">Code d'invitation unique</div>
            <div style="font-family:var(--font-display);font-size:1.7rem;font-weight:700;letter-spacing:0.18em;color:var(--text-gold);">${data.code}</div>
            <button class="btn btn-sm" id="mp-copy-invite" style="margin-top:6px;">Copier le lien d'invitation</button>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:6px;">${app.net.boss?'Raid contre '+bosses[app.net.boss]+' · En attente de ton allié…':'En attente d’un adversaire…'} La partie démarre automatiquement.</div>
          </div>
        </div>
      `;
      document.getElementById("mp-copy-invite")?.addEventListener("click", () => {
        navigator.clipboard?.writeText(inviteUrl).catch(() => {});
        app.toast("Lien d'invitation copié.");
      });
    } catch (err) {
      app.toast(err.message);
    }
  });

  const doJoin = async (role) => {
    try {
      const code = document.getElementById("mp-join-code").value.trim().toUpperCase();
      const deckChoice = resolveMpDeckChoice(document.getElementById("mp-join-deck").value);
      const data = await app.net.joinRoom(code, {
        name: app.profile.name,
        avatar: app.profile.avatar,
        deckId: deckChoice.deckId,
        customDeck: deckChoice.customDeck,
        deityId: document.getElementById("mp-join-deity").value,
        role
      });
      if(app.net.direct)return;
      if (data.room?.match) {
        app.board.startOnlineMatch(data.room, data.side);
      } else {
        app.toast(`Connecté au salon ${data.code}.`);
      }
    } catch (err) {
      app.toast(err.message);
    }
  };

  document.getElementById("mp-join-btn")?.addEventListener("click", () => doJoin("player"));
  document.getElementById("mp-spec-btn")?.addEventListener("click", () => doJoin("spectator"));
}

export function renderProfileScreen(app) {
  const main = document.getElementById("app-main");
  const p = app.profile;
  const lvl = getLevelFromXp(p.xp);
  const rank = getRankFromMmr(p.mmr);
  const winRate = p.stats.gamesPlayed > 0 ? Math.round((p.stats.wins / p.stats.gamesPlayed) * 100) : 0;
  const cloudSession = loadCloudSession();
  const cloudReady = isCloudConfigured();
  const ownedCount = Object.keys(p.ownedCards || {}).length;
  const customDecksCount = (p.customDecks || []).length;

  let cloudStatusLabel = "Hors ligne";
  let cloudStatusColor = "var(--text-muted)";
  if (cloudSession) {
    if (cloudSession.conflict) {
      cloudStatusLabel = `Conflit détecté (rév. en ligne #${cloudSession.conflict.remoteRev})`;
      cloudStatusColor = "#ff9b7a";
    } else if (cloudSession.pendingSync) {
      cloudStatusLabel = `En attente de synchronisation · rév. #${cloudSession.rev}`;
      cloudStatusColor = "#ffd47a";
    } else {
      const syncedStr = cloudSession.syncedAt ? new Date(cloudSession.syncedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
      cloudStatusLabel = `Synchronisé · rév. #${cloudSession.rev}${syncedStr ? ` (${syncedStr})` : ""}`;
      cloudStatusColor = "#7ce8a5";
    }
  }

  main.innerHTML = `
    <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <button class="btn btn-sm" id="prof-ledger">Journal</button>
      <button class="btn btn-sm" id="prof-export">Exporter Sauvegarde JSON</button>
      <button class="btn btn-sm" id="prof-import">Restaurer Sauvegarde</button>
    </div>

    <section class="panel" id="prof-cloud-panel" style="margin-bottom:18px;border-color:rgba(214,175,117,0.55);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-family:var(--font-display);color:var(--text-gold);">Compte en ligne &amp; Synchronisation</h3>
          <div style="font-size:0.8rem;color:${cloudStatusColor};margin-top:2px;" id="cloud-status-line">
            ${cloudSession
              ? `${escapeHtml(cloudSession.email)} · ${escapeHtml(cloudStatusLabel)}`
              : cloudReady
                ? "Profil local uniquement — crée un compte pour sauvegarder et jouer sur plusieurs appareils."
                : "Service cloud en attente de publication Cloudflare — la sauvegarde locale et l'export JSON restent disponibles."}
          </div>
        </div>
        ${cloudSession ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${cloudSession.conflict ? `<button class="btn btn-primary btn-sm" id="cloud-resolve-btn">Résoudre le conflit</button>` : ""}
            <button class="btn btn-sm" id="cloud-sync-btn">Synchroniser</button>
            <button class="btn btn-sm" id="cloud-logout-btn">Déconnexion</button>
          </div>
        ` : ""}
      </div>

      ${!cloudSession ? `
        <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-primary" type="button" id="cloud-tab-register" aria-pressed="true">Créer un compte</button>
          <button class="btn btn-sm" type="button" id="cloud-tab-login" aria-pressed="false">Se connecter</button>
        </div>
        <form id="cloud-auth-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;align-items:end;">
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.8rem;color:var(--text-muted);">
            Adresse e-mail
            <input class="input" id="cloud-email" type="email" autocomplete="email" placeholder="invocateur@exemple.fr" required ${cloudReady ? "" : "disabled"}>
          </label>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.8rem;color:var(--text-muted);">
            Mot de passe (${MIN_ACCOUNT_PASSWORD_LEN}+ caractères)
            <input class="input" id="cloud-password" type="password" autocomplete="new-password" minlength="${MIN_ACCOUNT_PASSWORD_LEN}" maxlength="128" placeholder="12 caractères minimum" required ${cloudReady ? "" : "disabled"}>
          </label>
          <button class="btn btn-primary" type="submit" id="cloud-submit-btn" style="min-height:42px;" ${cloudReady ? "" : "disabled"}>Créer mon compte</button>
        </form>
        <div id="cloud-hint" style="font-size:0.78rem;color:var(--text-muted);margin-top:8px;">
          Tes <strong>${ownedCount}</strong> cartes, <strong>${customDecksCount}</strong> deck(s) perso et tes ressources actuels sont automatiquement conservés lors de l'inscription.
        </div>
        <div id="cloud-feedback" role="status" style="font-size:0.82rem;margin-top:6px;min-height:1.1em;color:#ffd47a;"></div>
      ` : `
        <div style="font-size:0.78rem;color:var(--text-muted);">
          Protection anti-écrasement active : si un autre appareil enregistre une version plus récente, tu pourras choisir quelle sauvegarde conserver avant tout remplacement.
        </div>
      `}
    </section>

    <div class="portal-grid" style="margin-bottom:18px;">
      <div class="panel">
        <div style="display:flex;gap:12px;align-items:center;">
          <img src="${escapeHtml(p.avatar)}" alt="Avatar" style="width:62px;height:62px;border-radius:50%;object-fit:cover;border:2px solid var(--or);">
          <div style="flex:1;">
            <input class="input" id="prof-name-input" value="${escapeHtml(p.name)}" style="font-family:var(--font-display);font-weight:700;width:100%;">
            <div style="font-size:0.8rem;color:var(--text-gold);margin-top:4px;">${escapeHtml(p.title)}</div>
          </div>
        </div>
        <div style="margin-top:14px;font-size:0.84rem;">
          Niveau <strong>${lvl.level}</strong> · ${p.xp} XP (${lvl.progressPct}% vers Niv. ${lvl.level + 1})
          <div class="ascension-track" style="margin-top:5px;"><div class="ascension-fill" style="width:${lvl.progressPct}%;"></div></div>
        </div>
      </div>

      <div class="panel" style="display:flex;align-items:center;gap:14px;">
        <img src="${rank.icon}" alt="${escapeHtml(rank.label)}" style="width:68px;height:68px;object-fit:contain;">
        <div>
          <div style="font-size:0.78rem;color:var(--text-muted);">Rang Compétitif</div>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:700;color:var(--text-gold);">${escapeHtml(rank.label)}</div>
          <div style="font-size:0.82rem;color:var(--text-muted);">${rank.mmr} MMR · ${p.stats.wins}V / ${p.stats.losses}D (${winRate}%) · Série : ${p.stats.bestStreak}</div>
        </div>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px;font-family:var(--font-display);color:var(--text-gold);">Maîtrise par Énergie</h3>
        ${Object.entries(p.energyXp).map(([col, xp]) => `
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;margin:4px 0;">
            <span style="display:inline-flex;align-items:center;gap:6px;"><img src="${COLOR_META[col]?.icon}" alt="" style="width:16px;height:16px;"> ${col}</span>
            <strong>${xp} XP</strong>
          </div>
        `).join("")}
      </div>
    </div>

    <div class="panel">
      <h3 style="margin:0 0 12px;font-family:var(--font-display);color:var(--text-gold);">Missions &amp; Titres Déblocables</h3>
      <div class="portal-grid">
        ${DEFAULT_MISSIONS.map((m) => {
          const cur = Number(p.stats[m.statKey] || 0);
          const done = p.claimedMissions.includes(m.id);
          return `
            <div style="padding:12px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid ${done ? "var(--accent-green)" : "var(--border-subtle)"};">
              <div style="display:flex;justify-content:space-between;font-family:var(--font-display);font-weight:700;">
                <span>${escapeHtml(m.title)}</span>
                <span style="color:${done ? "var(--accent-green)" : "var(--text-gold)"};">${done ? "Accompli" : `${Math.min(cur, m.target)}/${m.target}`}</span>
              </div>
              <div style="font-size:0.8rem;color:var(--text-muted);margin:5px 0;">${escapeHtml(m.desc)}</div>
              <div style="font-size:0.75rem;color:var(--text-gold);">+${m.rewardXp} XP · Titre « ${escapeHtml(m.rewardTitle)} »</div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  document.getElementById("prof-name-input")?.addEventListener("change", (e) => {
    p.name = e.target.value.trim().slice(0, 24) || "Invocateur";
    app.saveCurrentProfile();
    app.renderChrome();
    app.toast("Pseudo mis à jour.");
  });

  // --- COMPTE EN LIGNE & SYNC CLOUD ---
  if (!cloudSession) {
    let authMode = "register";
    const tabReg = document.getElementById("cloud-tab-register");
    const tabLog = document.getElementById("cloud-tab-login");
    const pwdInput = document.getElementById("cloud-password");
    const submitBtn = document.getElementById("cloud-submit-btn");
    const hint = document.getElementById("cloud-hint");
    const feedback = document.getElementById("cloud-feedback");

    const setMode = (mode) => {
      authMode = mode;
      tabReg?.classList.toggle("btn-primary", mode === "register");
      tabLog?.classList.toggle("btn-primary", mode === "login");
      tabReg?.setAttribute("aria-pressed", String(mode === "register"));
      tabLog?.setAttribute("aria-pressed", String(mode === "login"));
      if (pwdInput) pwdInput.autocomplete = mode === "register" ? "new-password" : "current-password";
      if (submitBtn) submitBtn.textContent = mode === "register" ? "Créer mon compte" : "Me connecter";
      if (hint) {
        hint.innerHTML = mode === "register"
          ? `Tes <strong>${ownedCount}</strong> cartes, <strong>${customDecksCount}</strong> deck(s) perso et tes ressources actuels sont automatiquement conservés lors de l'inscription.`
          : "La connexion restaure la sauvegarde en ligne associée à cette adresse e-mail sur cet appareil.";
      }
      if (feedback) feedback.textContent = "";
    };

    tabReg?.addEventListener("click", () => setMode("register"));
    tabLog?.addEventListener("click", () => setMode("login"));

    document.getElementById("cloud-auth-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("cloud-email")?.value || "";
      const password = pwdInput?.value || "";
      if (submitBtn) submitBtn.disabled = true;
      if (feedback) {
        feedback.style.color = "#ffd47a";
        feedback.textContent = authMode === "register" ? "Création du compte et sauvegarde en cours…" : "Connexion en cours…";
      }
      try {
        if (authMode === "register") {
          const { profile: syncedProfile } = await registerOnlineAccount(email, password, app.profile);
          app.cloudStatus = "synced";
          app.applyCloudProfile(syncedProfile);
          app.toast("Compte créé ! Tes cartes, decks et ressources ont été sauvegardés.");
        } else {
          const { profile: cloudProfile } = await loginOnlineAccount(email, password);
          app.cloudStatus = "synced";
          app.applyCloudProfile(cloudProfile);
          app.toast("Connexion réussie — profil restauré depuis le cloud.");
        }
        renderProfileScreen(app);
      } catch (err) {
        if (feedback) {
          feedback.style.color = "#ff9b7a";
          feedback.textContent = err?.message || "Impossible de joindre le service de comptes.";
        }
      } finally {
        if (submitBtn && cloudReady) submitBtn.disabled = false;
      }
    });
  } else {
    document.getElementById("cloud-resolve-btn")?.addEventListener("click", () => {
      const s = loadCloudSession();
      if (s?.conflict) app.openCloudConflictModal(s.conflict);
    });

    document.getElementById("cloud-sync-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const s = loadCloudSession();
        if (s?.conflict) {
          app.openCloudConflictModal(s.conflict);
          return;
        }
        const pushRes = await app.flushCloudPush();
        if (pushRes?.status === "saved") {
          app.toast(`Sauvegarde synchronisée (rév. #${pushRes.rev}).`);
        } else if (pushRes?.status === "offline") {
          const pullRes = await pullOnlineProfile();
          if (pullRes.status === "offline") app.toast("Réseau indisponible — synchronisation en attente.");
        }
      } finally {
        btn.disabled = false;
        renderProfileScreen(app);
      }
    });

    document.getElementById("cloud-logout-btn")?.addEventListener("click", async () => {
      await logoutOnlineAccount();
      app.cloudStatus = "signed-out";
      app.profile.accountType = "local";
      delete app.profile.cloudEmail;
      app.saveCurrentProfile({ skipCloud: true });
      app.toast("Déconnecté. Ta progression locale reste intacte sur cet appareil.");
      renderProfileScreen(app);
    });
  }

  document.getElementById("prof-ledger").onclick=()=>{
    app.openModal('<div class="hand-heading"><strong>Journal de l’invocateur</strong><button class="btn" id="ledger-close">Fermer</button></div><h3>Derniers duels</h3><div class="profile-ledger" id="duels"></div><h3>Ressources</h3><div class="profile-ledger" id="wallet"></div>');
    for(const [id,rows,format] of [
      ['duels',p.matchHistory,r=>(r.won?'Victoire':'Fin de duel')+' · '+r.deckName+' / '+r.opponentName+' · '+r.turns+' tours · +'+r.xpGain+' XP'],
      ['wallet',p.resourceHistory,r=>r.reason+' · '+(r.delta>0?'+':'')+r.delta+' '+r.resourceId]
    ]){
      const host=document.getElementById(id);
      if(!rows?.length)host.textContent='Aucune entrée enregistrée.';
      for(const row of rows||[]){const node=document.createElement('p');node.textContent=new Date(row.date).toLocaleDateString('fr')+' · '+format(row);host.append(node)}
    }
    document.getElementById('ledger-close').onclick=()=>app.closeModal();
  };
  document.getElementById("prof-export")?.addEventListener("click", () => {
    const json = exportProfileJson(p);
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `spellaho-infinity-profil-${p.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}.json`;
    a.click();
    app.toast("Sauvegarde téléchargée.");
  });

  document.getElementById("prof-import")?.addEventListener("click", () => {
    app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Restaurer un Profil JSON</h2>
      <textarea class="input" id="prof-imp-txt" placeholder="Colle ici le contenu de ton fichier .json…" style="width:100%;height:140px;"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="btn btn-primary" id="prof-imp-ok">Restaurer</button>
        <button class="btn" id="prof-imp-cancel">Annuler</button>
      </div>
    `);
    document.getElementById("prof-imp-ok")?.addEventListener("click", () => {
      try {
        app.profile = importProfileJson(document.getElementById("prof-imp-txt").value);
        app.applyAccessibilitySettings();
        app.renderChrome();
        app.closeModal();
        app.toast("Profil restauré avec succès.");
        renderProfileScreen(app);
      } catch (err) {
        app.toast(err.message);
      }
    });
    document.getElementById("prof-imp-cancel")?.addEventListener("click", () => app.closeModal());
  });
}

export function openSettingsModal(app) {
  const s = app.profile.settings;
  app.openModal(`
    <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Paramètres — Son, Effets &amp; Accessibilité</h2>
    <div style="display:flex;flex-direction:column;gap:13px;">
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Volume de la musique</span>
        <input type="range" id="set-music" min="0" max="1" step="0.05" value="${s.musicVolume}">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Volume des effets sonores</span>
        <input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${s.sfxVolume}">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Taille du texte (${Math.round(s.fontScale * 100)} %)</span>
        <input type="range" id="set-font" min="0.9" max="1.25" step="0.05" value="${s.fontScale}">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Rythme de combat · base 60 % (réglage ${s.animSpeed}×)</span>
        <input type="range" id="set-speed" min="0.5" max="2" step="0.25" value="${s.animSpeed}">
      </label>
      <label><input type="checkbox" id="set-hc" ${s.highContrast ? "checked" : ""}> Contraste renforcé</label>
      <label><input type="checkbox" id="set-rm" ${s.reducedMotion ? "checked" : ""}> Réduire les animations et particules</label>
      <label>Graphismes <select id="set-eco">${Object.entries({auto:"Automatique",eco:"Bas",standard:"Moyen",high:"Élevé"}).map(([v,n])=>`<option value="${v}" ${s.graphicsQuality===v?'selected':''}>${n}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="install-game">Installer sur l’écran d’accueil</button>
      <label><input type="checkbox" id="set-soft" ${s.softLight?"checked":""}> Atténuer les éclats et les secousses</label>
      <button class="btn" type="button" id="set-offline">Conserver les illustrations des cartes hors ligne</button>
      <small role="status" id="offline-state">Téléchargement facultatif sur cet appareil · Wi-Fi conseillé.</small>
      <label><input type="checkbox" id="set-cb" ${s.colorblind ? "checked" : ""}> Mode daltonisme (symboles d'énergie renforcés)</label>
    </div>
    <div style="text-align:right;margin-top:18px;">
      <button class="btn btn-primary" id="set-save">Enregistrer</button>
    </div>
  `);

  document.getElementById("set-offline").onclick=async e=>{
    const button=e.currentTarget, status=document.getElementById("offline-state");
    button.disabled=true;
    try{
      const names=await caches.keys();
      const key=names.find(n=>n.startsWith("spellaho-infinity-"));
      if(!key){status.textContent="Cache indisponible. Recharge le jeu sur localhost ou HTTPS.";return}
      const cache=await caches.open(key);
      const urls=[...new Set(app.catalog.all.map(c=>c.imageResolved).filter(Boolean))];
      let count=0,failed=0;
      const queue=urls.slice();
      await Promise.all(Array.from({length:4},async()=>{
        while(queue.length && button.isConnected){
          const url=queue.pop();
          try{if(!await cache.match(url))await cache.add(url);count++}catch{failed++}
          status.textContent=count+" / "+urls.length+" illustrations disponibles · "+failed+" échecs";
        }
      }));
    }catch{status.textContent="Stockage hors ligne indisponible sur cet appareil."}
    finally{button.disabled=false}
  };
  document.getElementById('install-game')?.addEventListener('click',async()=>{
    if(matchMedia('(display-mode:standalone)').matches||navigator.standalone)return app.toast('Application déjà installée.')
    if(!installEvent)return app.toast('Menu du navigateur ou Partager → Ajouter à l’écran d’accueil.')
    const prompt=installEvent;installEvent=null;await prompt.prompt()
  })
  document.getElementById("set-save")?.addEventListener("click", () => {
    s.musicVolume = Number(document.getElementById("set-music").value);
    s.sfxVolume = Number(document.getElementById("set-sfx").value);
    s.graphicsQuality=document.getElementById("set-eco").value;
    s.softLight=document.getElementById("set-soft").checked;
    s.fontScale = Number(document.getElementById("set-font").value);
    s.animSpeed = Number(document.getElementById("set-speed").value);
    s.highContrast = document.getElementById("set-hc").checked;
    s.reducedMotion = document.getElementById("set-rm").checked;
    s.colorblind = document.getElementById("set-cb").checked;
    app.applyAccessibilitySettings();
    app.saveCurrentProfile();
    app.closeModal();
    app.toast("Préférences enregistrées.");
  });
}

export function openPuzzleEditorModal(app) {
  const creatures = app.catalog.creatures.filter((c) => !c.isSpecialSummon).slice(0, 45);
  const spells = app.catalog.spells.slice(0, 45);
  app.openModal(`
    <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Éditeur de Puzzle Tactique</h2>
    <p style="font-size:0.86rem;color:var(--text-muted);">Crée ton propre défi en 1 tour et teste-le immédiatement sur l'autel.</p>
    <div style="display:grid;gap:10px;margin:12px 0;">
      <input class="input" id="pze-title" value="Mon Défi Tactique" placeholder="Titre du puzzle">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <label style="font-size:0.8rem;">PV Adversaire <input class="input" id="pze-ohp" type="number" min="1" max="30" value="7" style="width:100%;"></label>
        <label style="font-size:0.8rem;">Terrains disponibles <input class="input" id="pze-lands" type="number" min="0" max="10" value="4" style="width:100%;"></label>
      </div>
      <label style="font-size:0.8rem;">Créature alliée sur le plateau
        <select class="select" id="pze-ally" style="width:100%;">
          ${creatures.map((c) => `<option value="${c.id}">${escapeHtml(c.name)} (${c.attack}/${c.life})</option>`).join("")}
        </select>
      </label>
      <label style="font-size:0.8rem;">Sort en main
        <select class="select" id="pze-spell" style="width:100%;">
          ${spells.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (coût ${s.cost})</option>`).join("")}
        </select>
      </label>
      <label style="font-size:0.8rem;">Défenseur adverse
        <select class="select" id="pze-enemy" style="width:100%;">
          <option value="">Aucun</option>
          ${creatures.map((c) => `<option value="${c.id}" ${c.id === "chevalier-froussard" ? "selected" : ""}>${escapeHtml(c.name)} (${c.attack}/${c.life})</option>`).join("")}
        </select>
      </label>
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end;">
      <button class="btn" id="pze-cancel">Annuler</button>
      <button class="btn btn-primary" id="pze-test">Tester le Puzzle</button>
    </div>
  `);
  document.getElementById("pze-cancel")?.addEventListener("click", () => app.closeModal());
  document.getElementById("pze-test")?.addEventListener("click", () => {
    const landCount = Math.max(0, Math.min(10, Number(document.getElementById("pze-lands").value || 4)));
    const spec = {
      id: `custom_${Date.now()}`,
      title: document.getElementById("pze-title").value.trim() || "Puzzle Perso",
      difficulty: "Personnalisé",
      turnLimit: 1,
      hint: "Puzzle créé dans l'éditeur INFINITY.",
      playerLife: 6,
      opponentLife: Math.max(1, Number(document.getElementById("pze-ohp").value || 7)),
      playerLands: Array.from({ length: landCount }, () => "royaume-celeste"),
      playerBoard: [document.getElementById("pze-ally").value],
      playerHand: [document.getElementById("pze-spell").value],
      opponentBoard: document.getElementById("pze-enemy").value ? [document.getElementById("pze-enemy").value] : []
    };
    app.profile.customPuzzles = app.profile.customPuzzles || [];
    app.profile.customPuzzles.push(spec);
    app.saveCurrentProfile();
    app.closeModal();
    const state = buildPuzzleStateFromSpec(spec, app.catalog);
    app.board.startLocalMatch(state, {
      viewerSide: "player",
      aiConfig: { side: "opponent", difficultyId: "initie", personalityId: "aldia" },
      puzzleInfo: spec
    });
  });
}

let installEvent
if(typeof window!=='undefined')window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event})
