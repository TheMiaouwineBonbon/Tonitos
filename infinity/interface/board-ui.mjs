import {warmDeck} from './mini.mjs';
import {checkpoint,report,clearRecovery} from './chronicles3.mjs';
import {appearance,ambience} from './atmosphere.mjs';
import {combatSpeed} from './tempo.mjs';
import {bindGestures} from './gestures.mjs';
import {finale} from './realms.mjs';
import {forms,playEvolution} from "./evolution-film.mjs";
import {playFusion,warmFusion} from "./fusion-film.mjs";
import {battleMotion,victorySeal} from "./duel-fx.mjs";
import {arrangeTable} from "./table.mjs";
// ============================================================================
// Spellaho : INFINITY — Interface de l'Autel de Duel Réactif
// ----------------------------------------------------------------------------
// Un seul composant propre et découplé du moteur pour TOUS les modes :
// IA, Duel Local, Multijoueur Autoritaire, Spectateur, Tutoriel, Puzzles,
// Défi Quotidien, Raid Divin et Combats d'Expédition !
// ============================================================================

import { COLOR_META, planPayment } from "../engine/mana.mjs";
import { canUnitAttack, legalAttackTargets } from "../engine/combat.mjs";
import { cardAcceptsAllyTarget, cardAcceptsEnemyTarget } from "../engine/effects.mjs";
import { ASCENSION_THRESHOLDS, getDeity } from "../engine/deities.mjs";
import { EVOLUTION_BRANCHES, canUnitEvolve, findAvailableFusions, FUSION_RECIPES } from "../engine/evolutions.mjs";
import { getAetheriaEvent } from "../engine/events.mjs";
import {
  dispatchAction,
  getLegalActions,
  oppositeSide,
  projectStateForViewer
} from "../engine/match.mjs";
import { TUTORIAL_STEPS } from "../engine/puzzles.mjs";
import { chooseAiAction } from "../ai/evaluator.mjs";
import { audio } from "./audio.mjs";
import { fx } from "./fx.mjs";
import { escapeHtml, renderCardElement, enlargeCard } from "./card-view.mjs";

export class BoardController {
  constructor(app) {
    this.app = app;
    this.state = null; // Full state in solo/local, OR projected state in online MP
    this.viewerSide = "player";
    this.isOnline = false;
    this.aiConfig = null; // { side: "opponent", difficultyId, personalityId }
    this.onMatchFinished = null;
    this.selectedAttackerUid = null;
    this.selectedSpellCard = null;
    this.aiRunning = false;
    this.finishedHandled = false;
    this.puzzleInfo = null;
    this.initOptionsForReplay = null;
    this.syncStatus = { status: "idle", detail: "" };
    this.onlineRoom = null;
    this.lastSeenEmoteTs = 0;
    this._turnClockTimer = null;
  }

  cancelTurn() {
    clearRecovery(this.app);
    document.getElementById('sky3')?.remove();
    document.querySelectorAll('.god3').forEach(n=>n.remove());
    document.body.classList.remove('eco3');
    if (this._turnClockTimer) {
      clearInterval(this._turnClockTimer);
      this._turnClockTimer = null;
    }
    this.session = Symbol();
    this.aiRunning = false;
    this.sending = false;
    this.film = null;
  }

  startLocalMatch(matchState, opts = {}) {
    this.cancelTurn();
    this.divineState = {};
    this.state = matchState;
    this.viewerSide = opts.viewerSide || "player";
    this.isOnline = false;
    this.aiConfig = opts.aiConfig || null;
    this.onMatchFinished = opts.onMatchFinished || null;
    this.resumeNode=opts.resumeNode;
    this.puzzleInfo = opts.puzzleInfo || null;
    this.initOptionsForReplay = opts.initOptionsForReplay || null;
    this.selectedAttackerUid = null;
    this.selectedSpellCard = null;
    this.aiRunning = false;
    this.finishedHandled = false;
    this.app.enterMatchChrome();
    audio.playMusic(matchState.dominantEnergy === "neutral" ? "portal" : matchState.dominantEnergy);
    this.render();
    this.maybeTriggerAiTurn();
  }

  startOnlineMatch(roomSummary, viewerSide) {
    this.cancelTurn();
    this.divineState = {};
    this.isOnline = true;
    this.onlineRoom = roomSummary;
    this.lastSeenEmoteTs = roomSummary.lastEmote?.ts || 0;
    this.initOptionsForReplay=null;
    this.onMatchFinished=null;
    this.viewerSide = roomSummary.match?.coop && viewerSide!=="spectator"?"player":viewerSide;
    this.aiConfig = null;
    this.puzzleInfo = null;
    this.selectedAttackerUid = null;
    this.selectedSpellCard = null;
    this.finishedHandled = false;
    document.body.classList.add("in-match");
    this.updateOnlineRoom(roomSummary);
    this._startOnlineClock();
  }

  _startOnlineClock() {
    if (this._turnClockTimer) clearInterval(this._turnClockTimer);
    this._turnClockTimer = setInterval(() => {
      if (!this.isOnline || !document.body.classList.contains("in-match")) return;
      const el = document.getElementById("mp-turn-clock");
      if (!el || !this.onlineRoom?.turnStartedAt) return;
      const elapsedSec = Math.max(0, Math.floor((Date.now() - this.onlineRoom.turnStartedAt) / 1000));
      const remaining = Math.max(0, 90 - elapsedSec);
      const mins = Math.floor(remaining / 60);
      const secs = String(remaining % 60).padStart(2, "0");
      el.textContent = `⏱ ${mins}:${secs}`;
      el.classList.toggle("warn", remaining <= 20 && remaining > 10);
      el.classList.toggle("urgent", remaining <= 10);
    }, 1000);
  }

  showEmoteBubble(emote) {
    if (!emote?.text) return;
    const isMine = emote.side === this.viewerSide;
    const host = document.querySelector(`.hero-bar.${isMine ? "south" : "north"}`);
    if (!host) return;
    host.querySelector(".emote-bubble")?.remove();
    const bubble = document.createElement("div");
    bubble.className = `emote-bubble ${isMine ? "is-south" : "is-north"}`;
    bubble.textContent = emote.text;
    host.append(bubble);
    audio.playSfx("click");
    setTimeout(() => bubble.classList.add("is-fading"), 2700);
    setTimeout(() => bubble.remove(), 3200);
  }

  updateOnlineRoom(roomSummary) {
    if (!roomSummary?.match) return;
    this.onlineRoom = roomSummary;
    const previous = this.state;
    const versionAdvanced = previous?.matchId === roomSummary.match.matchId && previous?.sides && previous.version < roomSummary.match.version;
    const incomingEvents = versionAdvanced ? (roomSummary.match.lastEvents || []) : [];

    // Déclenche battleMotion avant le re-render pour capturer les anciennes positions DOM !
    if (incomingEvents.length) {
      battleMotion(this, incomingEvents);
    }

    this.state = roomSummary.match;

    if (versionAdvanced) {
      for (const side of ['player', 'opponent']) {
        for (const x of this.state.sides[side].board) {
          if (!previous.sides[side].board.some(u => u.uid === x.uid)) appearance(this, x);
        }
      }
      if (incomingEvents.length) {
        this.playEventFeedback(incomingEvents);
      }
      for (const side of Object.values(this.state.sides)) {
        for (const unit of side.board) {
          const before = previous.sides[side.side]?.board.find(c => c.uid === unit.uid);
          if (!before && forms.includes(unit.id)) this.film = playEvolution(this.app, unit);
          else if (unit.evolved && !before?.evolved) this.film = playEvolution(this.app, unit, unit.evolved);
          if (unit.fusionOrigin && !previous.sides[side.side]?.board.some(c => c.uid === unit.uid)) {
            this.film = playFusion(this.app, unit.fusionOrigin.recipeId, unit.fusionOrigin.sources);
          }
        }
      }
    }

    // Met à jour l'état de revanche si la modale de fin de duel est ouverte
    const oppSlot = roomSummary.players?.[this.viewerSide === "opponent" ? "player" : "opponent"];
    const rematchNote = document.getElementById("mp-rematch-status");
    if (rematchNote && oppSlot?.rematchReady) {
      rematchNote.textContent = "✦ Ton adversaire propose une revanche !";
      rematchNote.style.color = "#8df5b8";
    }

    this.render();

    if (roomSummary.lastEmote?.ts && roomSummary.lastEmote.ts > this.lastSeenEmoteTs) {
      this.lastSeenEmoteTs = roomSummary.lastEmote.ts;
      this.showEmoteBubble(roomSummary.lastEmote);
    }

    if (this.state.phase === "over" && !this.finishedHandled) {
      this.finishedHandled = true;
      this.handleMatchEnd();
    }
  }

  setSyncStatus(info) {
    this.syncStatus = info;
    const badge = document.getElementById("mp-sync-badge");
    if (badge) {
      badge.textContent = info.detail || info.status;
      badge.className = `sync-indicator ${info.status === "reconnecting" ? "reconnecting" : ""}`;
    }
  }

  getViewState() {
    if (!this.state) return null;
    if (this.isOnline) return this.state;
    // En duel local 2 joueurs (sans IA), la caméra suit le joueur actif
    const activeViewer = !this.aiConfig && this.state.mode === "local"
      ? this.state.currentTurn
      : this.viewerSide;
    return projectStateForViewer(this.state, activeViewer);
  }

  async performAction(action) {
    if (!this.state || this.aiRunning || this.sending || this.state.phase==="over") return;
    if(this.aiConfig?.side===this.state.currentTurn)return;
    this.selectedAttackerUid = null;
    this.selectedSpellCard = null;

    if (this.isOnline) {
      const session=this.session;
      this.sending=true;
      try {
        const res = await this.app.net.sendAction(action);
        if(session!==this.session)return;
        if (!res.ok) {
          audio.playSfx("error");
          this.app.toast(res.error || "Action refusée par le serveur.");
        } else {
          this.playEventFeedback((res.events || []).filter(e=>!['fusion','attack_hero','combat'].includes(e.type)));
        }
      } catch (err) {
        audio.playSfx("error");
        this.app.toast(err.message || "Erreur réseau.");
      } finally {
        if(session===this.session)this.sending=false;
      }
      return;
    }

    const actorSide = this.state.currentTurn;
    const res = dispatchAction(this.state, actorSide, action, this.app.catalog);
    if (!res.ok) {
      audio.playSfx("error");
      this.app.toast(res.error);
      return;
    }

    this.state = res.state;
    this.playEventFeedback(res.events);
    this.render();

    if (this.state.phase === "over" && !this.finishedHandled) {
      this.finishedHandled = true;
      this.handleMatchEnd();
      return;
    }

    this.maybeTriggerAiTurn();
  }

  spawnSummonCircle(colorHex = "#ffd47a") {
    if (this.app.profile.settings.reducedMotion) return;
    const ripple = document.createElement("div");
    ripple.className = "summon-ripple";
    ripple.style.left = `${Math.round(window.innerWidth / 2)}px`;
    ripple.style.top = `${Math.round(window.innerHeight * 0.56)}px`;
    ripple.style.borderColor = colorHex;
    document.body.append(ripple);
    setTimeout(() => ripple.remove(), 700);
  }

  playEventFeedback(events = []) {
    battleMotion(this, events);
    if(!this.isOnline)for(const e of events)if(['play_creature','summon'].includes(e.type)){
      const unit=this.state.sides[e.side]?.board.find(x=>x.uid===e.unitUid);
      if(unit)appearance(this,unit);
    }
    const fusion=events.find(e=>e.type==="fusion");
    const royal=events.find(e=>e.type==='evolve'&&e.branch==='connor');
    if(royal&&!this.isOnline){
      const unit=this.state.sides[royal.side].board.find(u=>u.uid===royal.unitUid);
      if(unit)this.film=playEvolution(this.app,unit,'connor');
    }else if(fusion)this.film=playFusion(this.app,fusion.recipeId,fusion.sources);
    else if(!this.isOnline){
      for(const event of events){
        if(!['play_creature','summon','resurrect','evolve'].includes(event.type))continue;
        const unit=this.state.sides[event.side]?.board.find(c=>c.uid===event.unitUid);
        if(unit && (forms.includes(unit.id)||event.type==='evolve')){
          this.film=playEvolution(this.app,unit,event.branch);
          break;
        }
      }
    }
    for (const ev of events) {
      if (ev.type === "play_land") audio.playSfx("land");
      else if (ev.type === "play_creature" || ev.type === "summon") {
        audio.playSfx("summon");
        fx.burstCenter("light", 18);
      } else if (ev.type === "play_spell") {
        audio.playSfx("spell");
        fx.burstCenter("water", 18);
      } else if (ev.type === "attack_hero" || ev.type === "combat") {
        audio.playSfx("attack");

      } else if (ev.type === "heal") {
        audio.playSfx("heal");
        fx.burstCenter("light", 16);
      } else if (ev.type === "resurrect") {
        audio.playSfx("spell");
        fx.burstCenter("dark", 28);
      } else if (ev.type === "deity_ascension" || ev.type === "evolve") {
        audio.playSfx("ascension");
        fx.burstCenter("light", 48);
      }
    }
  }

  async maybeTriggerAiTurn() {
    if (!this.aiConfig || !this.state || this.state.phase === "over") return;
    if (this.state.currentTurn !== this.aiConfig.side || this.aiRunning) return;

    this.aiRunning = true;
    const session=this.session, config=this.aiConfig;
    const active=()=>session===this.session && this.state?.phase!=="over" &&
      this.state?.currentTurn===config.side;
    const delayMs=Math.round(520/combatSpeed(this.app.profile.settings));
    const endTurn=()=>{
      if(!active())return;
      const end=dispatchAction(this.state,config.side,{type:"END_TURN"},this.app.catalog);
      if(!end.ok)throw Error(end.error);
      this.state=end.state;
    };
    try {
      for(let i=0;active() && i<24;i++){
        if(this.film){
          const film=this.film;
          await film;
          if(!active())return;
          if(this.film===film)this.film=null;
        }
        // Give visible artwork time to decode without stalling on a failed connection.
        const pending=[...document.querySelectorAll('.battle-row img.card-art:not([hidden])')].filter(img=>{
          if(img.complete)return false;
          const rect=img.getBoundingClientRect();
          return rect.width && rect.right>0 && rect.left<innerWidth;
        });
        const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
        await Promise.all([pause(delayMs),pending.length && Promise.race([
          Promise.allSettled(pending.map(img=>img.decode())),pause(delayMs+1200)
        ])]);
        if(!active())return;
        const action=chooseAiAction(this.state,config.side,this.app.catalog,{
          difficultyId:config.difficultyId,personalityId:config.personalityId
        });
        const res=dispatchAction(this.state,config.side,action,this.app.catalog);
        if(!res.ok)break;
        this.state=res.state;
        this.playEventFeedback(res.events);
        if(!active())break;
        this.render();
      }
    } catch(error) {
      if(session!==this.session)return;
      report(error);console.error("Tour IA interrompu",error);
      this.app.toast("Action interrompue. Reprise de la partie.");
    } finally {
      if(session===this.session){
        this.aiRunning=false;
        try { endTurn(); }
        catch(error){
          console.error(error);
          this.app.toast("Tour bloqué. Relance le tour adverse.");
        }
        this.render();
        if(active()){
          const retry=document.getElementById("btn-end-turn");
          if(retry){
            retry.disabled=false;
            retry.textContent="Relancer le tour adverse";
            retry.onclick=()=>this.maybeTriggerAiTurn();
          }
        }
        if(this.state?.phase==="over"&&!this.finishedHandled){
          this.finishedHandled=true;
          this.handleMatchEnd();
        }
      }
    }
  }

  handleMatchEnd() {
    audio.playSfx(this.state.winner === this.viewerSide ? "victory" : "error");
    finale(this);

    if (typeof this.onMatchFinished === "function") {
      this.onMatchFinished(this.state);
      return;
    }

    if(this.viewerSide==="spectator"){this.app.toast("Duel terminé");return}
    const reward = this.app.recordMatch(this.state, this.viewerSide, this.initOptionsForReplay);
    const won = this.state.winner === this.viewerSide;
    const isDraw = this.state.winner === "draw";
    const missionsHtml = reward.newlyCompleted.length > 0
      ? `<div class="panel" style="margin-top:12px;border-color:var(--accent-green);">
          <strong>Missions accomplies</strong>
          ${reward.newlyCompleted.map((m) => `<div>• ${escapeHtml(m.title)} (+${m.rewardXp} XP, Titre : ${escapeHtml(m.rewardTitle)})</div>`).join("")}
        </div>`
      : "";

    this.app.openModal(`
      <div style="text-align:center;">
        <h2 style="font-family:var(--font-display);font-size:1.9rem;color:${won ? "var(--text-gold)" : isDraw ? "#9be2ff" : "#ff8e83"};margin:0 0 8px;">
          ${won ? "VICTOIRE" : isDraw ? "ÉGALITÉ" : "DÉFAITE"}
        </h2>
        <p>${escapeHtml(this.state.winReason)}</p>
        <p style="color:var(--text-gold);font-weight:700;">+${reward.xpGain} XP · +${reward.goldGain} Or${reward.crystalsGain?' · +1 Cristal':''}${reward.fragmentsGain?' · +1 Fragment':''}${reward.mmrDelta ? ` · ${reward.mmrDelta > 0 ? "+" : ""}${reward.mmrDelta} MMR` : ""}</p>
        ${reward.pact ? `<p>✦ Pacte de ${escapeHtml(reward.pact.name)} · bonus inclus (+${reward.pact.xp} XP)</p>` : ""}
        ${missionsHtml}
        ${this.isOnline ? `<p id="mp-rematch-status" style="font-size:0.84rem;color:var(--text-muted);margin:10px 0 0;"></p>` : ""}
        <div style="display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap;">
          ${this.isOnline ? `<button class="btn btn-primary" id="btn-mp-rematch">🔄 Proposer une revanche</button>` : ""}
          <button class="btn btn-cyan" id="btn-end-play">⚔️ Nouveau duel</button>
          <button class="btn" id="btn-end-portal">🌀 Portail</button>
        </div>
      </div>
    `);

    document.getElementById("btn-mp-rematch")?.addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      const res = await this.app.net.requestRematch();
      const note = document.getElementById("mp-rematch-status");
      if (res?.restarted) {
        this.app.closeModal();
        this.app.toast("Revanche lancée !");
      } else {
        if (note) note.textContent = "Demande envoyée — en attente de ton adversaire…";
        this.app.toast("Demande de revanche envoyée !");
      }
    });
    if(won) victorySeal(this.state.sides[this.viewerSide]);
    document.getElementById("btn-end-play")?.addEventListener("click", () => {
      this.app.closeModal();
      this.app.navigate("play");
    });
    document.getElementById("btn-end-portal")?.addEventListener("click", () => {
      this.app.closeModal();
      this.app.navigate("portal");
    });
  }

  openEvolutionModal(unit) {
    const off = EVOLUTION_BRANCHES.offensive;
    const pro = EVOLUTION_BRANCHES.protective;
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">🦋 Évolution de ${escapeHtml(unit.name)}</h2>
      <p>Ta créature a accompli ses hauts faits en combat ! Choisis sa voie d'évolution permanente :</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;">
        <button class="panel" id="evo-off" style="cursor:pointer;text-align:left;border-color:#ff7a59;">
          <h3 style="margin:0 0 6px;color:#ffb4a2;">${off.badge}</h3>
          <p style="margin:0;font-size:0.86rem;color:var(--text-muted);">${off.desc}</p>
        </button>
        <button class="panel" id="evo-pro" style="cursor:pointer;text-align:left;border-color:#56c9ff;">
          <h3 style="margin:0 0 6px;color:#b2e8ff;">${pro.badge}</h3>
          <p style="margin:0;font-size:0.86rem;color:var(--text-muted);">${pro.desc}</p>
        </button>
      </div>
    `);

    document.getElementById("evo-off")?.addEventListener("click", () => {
      this.app.closeModal();
      this.performAction({ type: "EVOLVE_UNIT", unitUid: unit.uid, branch: "offensive" });
    });
    document.getElementById("evo-pro")?.addEventListener("click", () => {
      this.app.closeModal();
      this.performAction({ type: "EVOLVE_UNIT", unitUid: unit.uid, branch: "protective" });
    });
  }

  openGraveyardModal(side) {
    const items = side.graveyard || [];
    this.app.openModal(`
      <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">⚰️ Cimetière de ${escapeHtml(side.name)} (${items.length})</h2>
      <div class="card-grid" id="gy-grid" style="margin-top:12px;"></div>
      <div style="margin-top:16px;text-align:right;">
        <button class="btn" id="gy-close">Fermer</button>
      </div>
    `);
    const grid = document.getElementById("gy-grid");
    if (items.length === 0) {
      grid.innerHTML = `<p style="color:var(--text-muted);">Le cimetière est vide.</p>`;
    } else {
      for (const c of items) grid.append(renderCardElement(c,{onClick:()=>enlargeCard(this.app,c)}));
    }
    document.getElementById("gy-close")?.addEventListener("click", () => this.app.closeModal());
  }

  renderDeityCard(side, isMine, myTurn) {
    const def = getDeity(side.deity.id);
    const pct = Math.min(100, Math.round((side.deity.points / ASCENSION_THRESHOLDS.ASCENSION) * 100));
    const canPower = isMine && myTurn && side.deity.stage >= 2 && !side.deity.powerUsedThisTurn && !this.aiRunning;
    const view=this.getViewState();
    const viewer=view.sides[view.viewerSide];
    const canPay=viewer&&planPayment(viewer.lands,{generic:2,colored:[],total:2},viewer.bonusMana||0);
    const reason=side.deity.ascended?"Ascension accomplie":side.deity.points<2?"Éveil adverse inférieur à 2":viewer?.deity.ruptureCooldown?"Recharge · "+viewer.deity.ruptureCooldown:!myTurn||this.aiRunning?"Attends ton tour":!canPay?"Il faut 2 mana disponibles":"";
    const canRupture=!isMine&&!reason;
    const goal=def.stages.find(stage=>stage.pts>side.deity.points);
    const remaining=goal?goal.pts-side.deity.points:0;

    return `
      <div class="deity-box" data-mine="${isMine}">
        <div class="deity-header">
          <img class="deity-portrait" src="${def.image}" alt="${escapeHtml(def.name)}">
          <div>
            <div style="font-weight:800;color:var(--text-gold);font-size:0.9rem;">${escapeHtml(def.name)}</div>
            <div style="font-size:0.72rem;color:var(--text-muted);">${isMine ? "Ta Divinité" : "Divinité adverse"} • Stade ${side.deity.stage}/4</div>
          </div>
        </div>
        <div class="ascension-track"><div class="ascension-fill" style="width:${pct}%"></div></div>
        <div class="stage-pips">
          <span class="${side.deity.stage >= 1 ? "reached" : ""}">I (2)</span>
          <span class="${side.deity.stage >= 2 ? "reached" : ""}">II (5)</span>
          <span class="${side.deity.stage >= 3 ? "reached" : ""}">III (8)</span>
          <span class="${side.deity.stage >= 4 ? "reached" : ""}">IV (12)</span>
        </div>
        <div class="next-god"><b>${side.deity.points} / 12</b> · ${goal?remaining+" pt"+(remaining>1?"s":"")+" avant "+escapeHtml(goal.name.split(" — ")[1]||goal.name):"Ascension accomplie"}</div>
        <div class="power-hint">${escapeHtml(def.stages[1].desc.replace(/^.*? : /,""))}</div>
        <details class="power-detail"><summary>Éveil et quatre stades</summary><p>${escapeHtml(def.awakeningDesc)}</p>${def.stages.map(t=>`<p><b>${t.pts} · ${escapeHtml(t.name)}</b><br>${escapeHtml(t.desc)}</p>`).join("")}</details>
        ${isMine ? `
          <button class="btn btn-sm btn-purple" id="btn-deity-power" ${canPower ? "" : "disabled"}>
            Pouvoir Divin ${side.deity.stage < 2 ? "(Stade II)" : side.deity.powerUsedThisTurn ? "(Utilisé)" : ""}
          </button>
        ` : `
          <button class="btn btn-sm" id="btn-rupture-runique" ${canRupture ? "" : "disabled"} title="Paie 2 mana pour retirer 2 pts d'Ascension à la divinité adverse">
            ${reason||"Rupture runique · 2 mana"}
          </button>
        `}
      </div>
    `;
  }

  render() {
    const view = this.getViewState();
    const main = document.getElementById("app-main");
    if (!view || !main) return;
    if(this.snapshot!==this.state&&!this.isOnline)warmDeck(this);
    checkpoint(this);

    // Applique l'énergie dominante sur l'autel vivant !
    document.body.dataset.energy = view.dominantEnergy || "neutral";

    const mySideName = view.viewerSide === "opponent" ? "opponent" : "player";
    const oppSideName = oppositeSide(mySideName);
    const isSpectator = view.viewerSide === "spectator";
    const me = view.sides[mySideName];
    const opp = view.sides[oppSideName];
    ambience(this,me);
    const myTurn = (!view.coop||view.coop.active) && !isSpectator && view.currentTurn === mySideName && view.phase !== "over" && !this.aiRunning;

    // Actions légales pour surligner cartes jouables et cibles valides
    const legal = !this.isOnline && myTurn ? getLegalActions(this.state, mySideName) : [];
    const playableUids = new Set(
      legal.filter((a) => a.type === "PLAY_LAND" || a.type === "PLAY_CARD").map((a) => a.cardUid)
    );
    // En ligne, on détermine la jouabilité directement depuis les infos publiques + propre main
    if (this.isOnline && myTurn) {
      for (const c of me.hand) {
        if (c.kind === "land" && me.landsPlayedThisTurn < 1) playableUids.add(c.uid);
        else if (c.kind !== "land" && (me.manaSummary?.total || 0) + (me.bonusMana || 0) >= c.cost) {
          playableUids.add(c.uid);
        }
      }
    }

    // Cibles légales de l'attaquant sélectionné
    let attackTargets = { hero: false, units: [] };
    if (this.selectedAttackerUid && myTurn) {
      const attacker = me.board.find((u) => u.uid === this.selectedAttackerUid);
      if (attacker) attackTargets = legalAttackTargets(attacker, opp);
    }

    // Bannière d'événement d'Aetheria
    let eventHtml = "";
    if (view.enableEvents && view.aetheriaEvent?.upcomingId) {
      const up = getAetheriaEvent(view.aetheriaEvent.upcomingId);
      if (up) {
        eventHtml = `<span class="event-banner" title="${escapeHtml(up.telegraph)}">${up.icon} ${escapeHtml(up.name)} dans ${view.aetheriaEvent.countdown} tour(s)</span>`;
      }
    }

    // Bannière Tutoriel ou Puzzle
    let helperBanner = "";
    if (view.mode === "tutorial") {
      const step = TUTORIAL_STEPS.find((s) => !s.check(this.state)) || TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1];
      helperBanner = `<div class="tutorial-banner"><div><strong>🎓 ${escapeHtml(step.title)}</strong><div>${escapeHtml(step.text)}</div></div></div>`;
    } else if (this.puzzleInfo) {
      helperBanner = `<div class="tutorial-banner"><div><strong>🧩 ${escapeHtml(this.puzzleInfo.title)}</strong> — Gagne en ${this.puzzleInfo.turnLimit} tour(s) !</div><button class="btn btn-sm" id="btn-puzzle-hint">💡 Indice</button></div>`;
    } else if (view.raidBoss) {
      helperBanner = `<div class="tutorial-banner" style="border-color:#ff6b3d;"><div><strong>👑 RAID DIVIN — Phase ${view.raidBoss.currentPhase}/3 : ${escapeHtml(view.raidBoss.name)}</strong></div><span>PV Boss : ${opp.life}/${opp.maxLife}</span></div>`;
    }

    const manaStrip = (side) => {
      const sum = side.manaSummary || { total: 0, byColor: {} };
      const pips = Object.entries(sum.byColor)
        .filter(([, n]) => n > 0)
        .map(([col, n]) => `<span class="mana-pip"><img src="${COLOR_META[col]?.icon}" alt="${col}">${n}</span>`)
        .join("");
      return `<div class="mana-strip"><span class="mana-pip" style="border-color:var(--border-gold);color:var(--text-gold);">${sum.total + (side.bonusMana || 0)} mana</span>${pips}</div>`;
    };

    const fusionBtns = myTurn && (me.availableFusions || []).length > 0
      ? me.availableFusions.map((f) =>
        `<button class="btn btn-sm btn-purple btn-fusion-trigger" data-recipe="${escapeHtml(f.recipeId)}" title="${escapeHtml(f.desc)}">🌀 FUSION : ${escapeHtml(f.name)}</button>`
      ).join("")
      : "";

    const offsets = [...main.querySelectorAll(".hand-fan,.battle-row,.lands-ribbon")].map(el=>[el.id,el.scrollLeft,el.scrollTop]);
    const scrollPositions=['my-hand','my-board','opp-board'].map(id=>[id,document.getElementById(id)?.scrollLeft||0]);
    main.innerHTML = `
      ${helperBanner}
      <div class="duel-tools">
        ${view.coop?'<strong class="pilot">'+escapeHtml(view.currentTurn==='opponent'?opp.name:view.coop.active?'Votre équipe · à vous':view.coop.pilot+' (allié)')+' joue</strong>':''}
        <button data-panel="powers">Divinités</button>
        <button data-panel="journal">Journal</button>
      </div>
      <div class="duel-shell">
        <!-- Colonne Gauche : Ascension Divine des deux camps -->
        <aside class="duel-sidebar">
          ${this.renderDeityCard(opp, false, myTurn)}
          ${this.renderDeityCard(me, true, myTurn)}
          ${this.isOnline ? `
            <div class="panel" style="padding:10px;">
              <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:4px;">Salon : <strong>${escapeHtml(this.app.net.code || "")}</strong></div>
              <div id="mp-sync-badge" class="sync-indicator">${escapeHtml(this.syncStatus.detail || "Synchronisé")}</div>
            </div>
          ` : ""}
        </aside>

        <!-- Autel Central Réactif -->
        <section class="duel-altar">
          <!-- Barre Adversaire -->
          <div class="hero-bar ${view.currentTurn === oppSideName ? "active-turn" : ""} ${attackTargets.hero ? "valid-hero-target" : ""}" id="opp-hero-bar">
            <div class="hero-identity">
              <img class="hero-avatar" src="${escapeHtml(opp.avatar)}" alt="${escapeHtml(opp.name)}">
              <div>
                <div class="hero-name">${escapeHtml(opp.name)} ${attackTargets.hero ? "🎯 CLIQUER POUR FRAPPER" : ""}</div>
                <div class="hero-sub">${escapeHtml(opp.deckName)} • Main : ${opp.handCount} • Pioche : ${opp.deckCount}</div>
              </div>
            </div>
            <div class="hero-metrics">
              ${manaStrip(opp)}
              <button class="zone-pill" id="btn-opp-gy">Tombe (${opp.graveyard.length})</button>
              <span class="hp-orb">${opp.life} PV</span>
            </div>
          </div>

          <!-- Plateau Adversaire -->
          <div class="battle-row" id="opp-board"></div>

          <!-- Barre Médiane : Tour, Événement, Fusions, Contrôles -->
          <div class="altar-midbar">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="phase-badge">T${view.turn} · ${myTurn ? "À toi" : isSpectator ? `Spectateur (${escapeHtml(view.sides[view.currentTurn].name)})` : view.coop&&view.currentTurn==="player"?"Tour de ton allié":`Tour de ${escapeHtml(opp.name)}`}</span>
              ${eventHtml}
              ${this.selectedSpellCard ? `<span class="event-banner" style="border-color:#ee6352;">Choisis une cible pour ${escapeHtml(this.selectedSpellCard.name)}</span>` : ""}
              ${myTurn?me.board.filter(canUnitEvolve).map(u=>'<button class="btn btn-sm btn-primary evo-now" data-unit="'+escapeHtml(String(u.uid))+'">✦ Évoluer · '+escapeHtml(u.name)+'</button>').join(''):''}
              ${fusionBtns}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${this.selectedAttackerUid || this.selectedSpellCard ? `<button class="btn btn-sm" id="btn-cancel-select">Annuler</button>` : ""}
              ${!isSpectator ? `<button class="btn btn-primary btn-sm" id="btn-end-turn" ${myTurn ? "" : "disabled"}>Fin de tour</button>` : ""}
              <button class="btn btn-sm btn-danger" id="btn-concede">${isSpectator ? "Quitter" : "Abandonner"}</button>
            </div>
          </div>

          <!-- Plateau Joueur -->
          <div class="battle-row" id="my-board"></div>

          <!-- Zone Joueur : Commandant, Terrains & Main -->
          <div class="player-tray">
            <div class="hero-bar ${view.currentTurn === mySideName ? "active-turn" : ""}">
              <div class="hero-identity">
                <img class="hero-avatar" src="${escapeHtml(me.avatar)}" alt="${escapeHtml(me.name)}">
                <div>
                  <div class="hero-name">${escapeHtml(me.name)}</div>
                  <div class="hero-sub">${escapeHtml(me.deckName)} • Pioche : ${me.deckCount} • Terrains : ${me.lands.length}</div>
                </div>
              </div>
              <div class="hero-metrics">
                ${manaStrip(me)}
                <button class="zone-pill" id="btn-my-gy">Tombe (${me.graveyard.length})</button>
                <span class="hp-orb">${me.life} PV</span>
              </div>
            </div>

            <div class="lands-ribbon" id="my-lands">
              ${me.lands.length === 0
                ? `<span style="font-size:0.75rem;color:var(--text-muted);">Pose un terrain pour produire du mana.</span>`
                : me.lands.map((l) => `<span class="land-chip ${l.tapped ? "tapped" : ""}" title="${escapeHtml(l.name)}"><img src="${COLOR_META[l.family]?.icon}" alt="">${escapeHtml(l.name)}</span>`).join("")}
            </div>

            <div class="hand-fan" id="my-hand"></div>
          </div>
        </section>

        <!-- Colonne Droite : Journal de Combat & Aide -->
        <aside class="combat-log-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-family:var(--font-display);color:var(--text-gold);">Journal du Duel</strong>
            <span style="font-size:0.72rem;color:var(--text-muted);">v${view.version}</span>
          </div>
          <div class="combat-log-list" id="combat-log-list">
            ${[...view.log].reverse().map((entry) => `<div class="log-entry"><strong>T${entry.turn}</strong> ${escapeHtml(entry.text)}</div>`).join("")}
          </div>
        </aside>
      </div>
    `;

    for (const button of main.querySelectorAll("[data-panel]")) {
      button.onclick = () => {
        this.panel = this.panel === button.dataset.panel ? "" : button.dataset.panel;
        this.render();
      };
      button.setAttribute("aria-expanded",String(this.panel === button.dataset.panel));
    }
    main.querySelector(".duel-shell").dataset.panel = this.panel || "";
    // Remplit le plateau adverse
    const oppBoardEl = document.getElementById("opp-board");
    if (opp.board.length === 0) {
      oppBoardEl.innerHTML = `<span class="battle-empty">Aucune créature adverse</span>`;
    } else {
      for (const unit of opp.board) {
        const isValidAtkTarget = attackTargets.units.includes(unit.uid);
        const isValidSpellTarget = Boolean(this.selectedSpellCard && cardAcceptsEnemyTarget(this.selectedSpellCard));
        oppBoardEl.append(renderCardElement(unit, {
          validTarget: isValidAtkTarget || isValidSpellTarget,
          onClick: () => {
            if (!isValidSpellTarget && !isValidAtkTarget) return enlargeCard(this.app,unit);
            if (isValidSpellTarget) {
              this.performAction({ type: "PLAY_CARD", cardUid: this.selectedSpellCard.uid, targetUid: unit.uid });
            } else if (isValidAtkTarget && this.selectedAttackerUid) {
              this.performAction({ type: "ATTACK", attackerUid: this.selectedAttackerUid, targetUid: unit.uid });
            }
          }
        }));
      }
    }

    // Remplit le plateau du joueur
    const myBoardEl = document.getElementById("my-board");
    const readyFusions = myTurn ? findAvailableFusions(me).filter(f=>me.availableFusions?.some(a=>a.recipeId===f.recipe.id)) : [];
    if (me.board.length === 0) {
      myBoardEl.innerHTML = `<span class="battle-empty">Invoque des créatures depuis ta main</span>`;
    } else {
      for (const unit of me.board) {
        const readyToAttack = myTurn && canUnitAttack(unit);
        const readyToEvolve = myTurn && canUnitEvolve(unit);
        const isValidAllyTarget = Boolean(this.selectedSpellCard && cardAcceptsAllyTarget(this.selectedSpellCard));
        myBoardEl.append(renderCardElement(unit, {
          canAttack: readyToAttack,
          selected: this.selectedAttackerUid === unit.uid,
          validTarget: isValidAllyTarget,
          evolvable: readyToEvolve,
          readyFusions: readyFusions.filter(f=>f.sacrificeUids.includes(unit.uid)).map(f=>f.recipe.name),
          onClick: () => {
            if (myTurn && isValidAllyTarget) {
              this.performAction({ type: "PLAY_CARD", cardUid: this.selectedSpellCard.uid, targetUid: unit.uid });
              return;
            }
            const evolve = readyToEvolve && this.selectedAttackerUid !== unit.uid;
            if(readyToAttack&&!evolve&&matchMedia('(pointer:coarse)').matches){
              this.selectedSpellCard=null;
              this.selectedAttackerUid=this.selectedAttackerUid===unit.uid?null:unit.uid;
              this.render();
              if(this.selectedAttackerUid)this.app.toast('Touche une cible adverse ou retouche la créature pour annuler.');
              return;
            }
            enlargeCard(this.app,unit,evolve ? "Évoluer" : readyToAttack ? (this.selectedAttackerUid === unit.uid ? "Annuler" : "Attaquer") : null,()=>{
            if (!myBoardEl.isConnected) return this.app.toast("Le plateau a changé.");
            if (evolve) {
              this.openEvolutionModal(unit);
              return;
            }
            if (readyToAttack) {
              this.selectedSpellCard = null;
              this.selectedAttackerUid = this.selectedAttackerUid === unit.uid ? null : unit.uid;
              this.render();
            }
            });
          }
        }));
      }
    }

    // Remplit la main du joueur
    const handEl = document.getElementById("my-hand");
    if (isSpectator) {
      handEl.innerHTML = `<span class="battle-empty">Mode Spectateur — Les mains privées sont protégées par le Brouillard de Guerre.</span>`;
    } else if (me.hand.length === 0) {
      handEl.innerHTML = `<span class="battle-empty">Main vide</span>`;
    } else {
      for (const card of me.hand) {
        const isPlayable = playableUids.has(card.uid);
        const playThisCard = () => {
          if (!myTurn) return;
          if (card.kind === "land") {
            if(me.landsPlayedThisTurn >= 1) return this.app.toast("Tu as déjà posé un terrain ce tour.");
            this.performAction({ type: "PLAY_LAND", cardUid: card.uid });
            return;
          }
          if (!isPlayable) {
            audio.playSfx("error");
            this.app.toast(`Mana insuffisant pour jouer ${card.name}.`);
            return;
          }
          if (cardAcceptsEnemyTarget(card) && opp.board.length > 1) {
            this.selectedAttackerUid = null;
            this.selectedSpellCard = card;
            this.render();
            return;
          }
          if (cardAcceptsAllyTarget(card) && me.board.length > 1) {
            this.selectedAttackerUid = null;
            this.selectedSpellCard = card;
            this.render();
            return;
          }
          this.performAction({ type: "PLAY_CARD", cardUid: card.uid });
        };

        const cardEl = renderCardElement(card, {
          playable: isPlayable,
          selected: this.selectedSpellCard?.uid === card.uid,
          onClick: () => enlargeCard(this.app,card,myTurn && isPlayable ? (card.kind==="land"?"Poser":"Jouer") : null,
            ()=>cardEl.isConnected ? playThisCard() : this.app.toast("La main a changé."))
        });

        cardEl.playCard = playThisCard;
        handEl.append(cardEl);
      }
    }

    // Listeners des boutons de contrôle
    document.getElementById("opp-hero-bar")?.addEventListener("click", () => {
      if (attackTargets.hero && this.selectedAttackerUid) {
        this.performAction({ type: "ATTACK", attackerUid: this.selectedAttackerUid, targetUid: null });
      }
    });
    document.getElementById("btn-end-turn")?.addEventListener("click", () => this.performAction({ type: "END_TURN" }));
    document.getElementById("btn-cancel-select")?.addEventListener("click", () => {
      this.selectedAttackerUid = null;
      this.selectedSpellCard = null;
      this.render();
    });
    document.getElementById("btn-deity-power")?.addEventListener("click", () => {this.panel="";this.performAction({type:"DEITY_POWER"})});
    document.getElementById("btn-rupture-runique")?.addEventListener("click", () => this.performAction({ type: "RUPTURE_RUNIQUE" }));
    document.getElementById("btn-my-gy")?.addEventListener("click", () => this.openGraveyardModal(me));
    document.getElementById("btn-opp-gy")?.addEventListener("click", () => this.openGraveyardModal(opp));
    document.getElementById("btn-puzzle-hint")?.addEventListener("click", () => {
      if (this.puzzleInfo) this.app.toast(`💡 ${this.puzzleInfo.hint}`);
    });
    main.querySelectorAll('.evo-now').forEach(b=>b.onclick=()=>this.openEvolutionModal(me.board.find(u=>String(u.uid)===b.dataset.unit)));
    document.querySelectorAll(".btn-fusion-trigger").forEach((btn) => {
      btn.addEventListener("pointerdown",()=>warmFusion(btn.dataset.recipe),{once:true});
      btn.addEventListener("click", ()=>{
        const recipe=FUSION_RECIPES.find(r=>r.id===btn.dataset.recipe);
        const result=recipe.resultCardId?this.app.catalog.get(recipe.resultCardId):{...recipe.customResult,kind:'creature',imageResolved:recipe.customResult.image};
        enlargeCard(this.app,result,'Confirmer la fusion',()=>this.performAction({type:'FUSE_UNITS',recipeId:recipe.id}));
      });
    });
    document.getElementById("btn-concede")?.addEventListener("click", () => {
      if (isSpectator) {
        this.app.net.disconnect();
        this.app.navigate("portal");
        return;
      }
      if (confirm("Abandonner cette partie ?")) this.performAction({ type: "CONCEDE" });
    });
    arrangeTable(main,this,me,opp);
    for(const [id,x] of scrollPositions)if(x && document.getElementById(id))document.getElementById(id).scrollLeft=x;
    bindGestures(main,this,me,opp,myTurn,playableUids);
    for (const [id,x,y] of offsets) document.getElementById(id)?.scrollTo(x,y);
  }
}
