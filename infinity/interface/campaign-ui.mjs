import {available,missing,playable} from '../progression/origin.mjs';
// ============================================================================
// Spellaho : INFINITY — Interface de la Campagne Narrative d'Aetheria
// ============================================================================

import {
  CAMPAIGN_CHAPTERS,
  createCampaignMatch,
  grantCampaignRewards
} from "../engine/campaign.mjs";
import { OFFICIAL_DECKS } from "../engine/decks.mjs";
import { audio } from "./audio.mjs";
import { escapeHtml } from "./card-view.mjs";

export class CampaignView {
  constructor(app) {
    this.app = app;
    this.selectedDeckId = OFFICIAL_DECKS[0].id;
  }

  openChapterDialog(chapter) {
    this.app.openModal(`
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
        <img src="${chapter.enemyPortrait}" alt="${escapeHtml(chapter.enemyName)}" style="width:72px;height:72px;border-radius:14px;object-fit:cover;border:2px solid var(--or);">
        <div>
          <div style="font-size:0.78rem;color:var(--text-muted);">Chapitre ${chapter.number} · ${escapeHtml(chapter.realm)}</div>
          <h2 style="font-family:var(--font-display);color:var(--text-gold);margin:2px 0 0;">${escapeHtml(chapter.title)}</h2>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px;margin:14px 0;">
        ${chapter.intro.map((line) => `
          <div class="panel" style="padding:12px;">
            <strong style="font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(line.speaker)}</strong>
            <p style="margin:4px 0 0;font-style:italic;color:var(--text-main);">« ${escapeHtml(line.text)} »</p>
          </div>
        `).join("")}
      </div>

      <div style="font-size:0.84rem;color:var(--text-muted);margin-bottom:14px;">
        <strong>Adversaire :</strong> ${escapeHtml(chapter.enemyName)} (${chapter.enemyLife} PV) ·
        <strong>Récompenses 1re victoire :</strong> ${chapter.rewards.or} Or, ${chapter.rewards.cristaux} Cristaux${chapter.rewards.fragments ? `, ${chapter.rewards.fragments} Fragments Divins` : ""}
      </div>

      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button class="btn" id="camp-cancel">Fermer</button>
        <button class="btn btn-primary" id="camp-fight">Engager le Combat</button>
      </div>
    `);

    document.getElementById("camp-cancel")?.addEventListener("click", () => this.app.closeModal());
    document.getElementById("camp-fight")?.addEventListener("click", () => {
      this.app.closeModal();
      const deck=available(this.app).find(d=>d.id===this.selectedDeckId)||available(this.app)[0];
      const { match } = createCampaignMatch(chapter.id, deck, deck.deityId, this.app.profile.name, this.app.catalog);
      this.app.board.startLocalMatch(match, {
        viewerSide: "player",
        aiConfig: { side: "opponent", difficultyId: chapter.difficulty, personalityId: chapter.personality },
        onMatchFinished: (endState) => {
          this.app.recordMatch(endState,'player');
          document.body.classList.remove("in-match");
          if (endState.winner === "player") {
            const rewardInfo = grantCampaignRewards(this.app.profile, chapter);
            this.app.saveCurrentProfile();
            audio.playSfx("victory");
            this.app.openModal(`
              <div style="text-align:center;">
                <h2 style="font-family:var(--font-display);color:var(--text-gold);margin-top:0;">Chapitre ${chapter.number} Accompli !</h2>
                <p style="font-style:italic;color:var(--text-main);">« ${escapeHtml(chapter.outro)} »</p>
                ${rewardInfo.firstClear ? `<p style="color:var(--accent-green);font-weight:700;">+${chapter.rewards.or} Or · +${chapter.rewards.cristaux} Cristaux${chapter.rewards.fragments ? ` · +${chapter.rewards.fragments} Fragments Divins` : ""}</p>` : ""}
                <button class="btn btn-primary" id="camp-done-ok" style="margin-top:12px;">Continuer la Campagne</button>
              </div>
            `);
            document.getElementById("camp-done-ok")?.addEventListener("click", () => {
              this.app.closeModal();
              this.app.navigate("campaign");
            });
          } else {
            this.app.toast("Défaite — ajuste ton deck et retente ce chapitre !");
            this.app.navigate("campaign");
          }
        }
      });
    });
  }

  render(container = null) {
    const main = container || document.getElementById("app-main");
    if (!main) return;

    const done = new Set(this.app.profile.campaignProgress?.completedChapters || []);
    const allDecks = available(this.app);

    main.innerHTML = `
      <div class="section-header">
        <p style="margin:0;color:var(--text-muted);">Traverse les six royaumes d'Aetheria, affronte ses champions et débloque Or et Cristaux (${done.size}/${CAMPAIGN_CHAPTERS.length} chapitres).</p>
        <div style="display:flex;align-items:center;gap:8px;">
          <label style="font-size:0.82rem;color:var(--text-muted);">Deck :</label>
          <select class="select" id="camp-deck-sel">
            ${allDecks.map((d) => `<option value="${escapeHtml(d.id)}" ${d.id === this.selectedDeckId ? "selected" : ""}>${escapeHtml(d.name)}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="portal-grid">
        ${CAMPAIGN_CHAPTERS.map((ch, idx) => {
          const isDone = done.has(ch.id);
          const unlocked = idx === 0 || done.has(CAMPAIGN_CHAPTERS[idx - 1].id);
          return `
            <article class="panel" style="display:flex;flex-direction:column;gap:10px;border-color:${isDone ? "var(--accent-green)" : unlocked ? "var(--border-gold)" : "var(--border-subtle)"};opacity:${unlocked ? "1" : "0.55"};">
              <div style="display:flex;gap:12px;align-items:center;">
                <img src="${ch.enemyPortrait}" alt="${escapeHtml(ch.enemyName)}" style="width:62px;height:62px;border-radius:12px;object-fit:cover;border:1.5px solid var(--or);">
                <div>
                  <div style="font-size:0.75rem;color:var(--text-muted);">Chapitre ${ch.number} · ${escapeHtml(ch.realm)}</div>
                  <h3 style="margin:2px 0 0;font-family:var(--font-display);color:var(--text-gold);">${escapeHtml(ch.title)}</h3>
                </div>
              </div>
              <p style="font-size:0.84rem;color:var(--text-muted);margin:0;">Adversaire : <strong>${escapeHtml(ch.enemyName)}</strong> (${ch.enemyLife} PV)</p>
              <div style="font-size:0.78rem;color:var(--text-gold);">Récompenses : ${ch.rewards.or} Or · ${ch.rewards.cristaux} Cristaux${ch.rewards.fragments ? ` · ${ch.rewards.fragments} Fragments` : ""}</div>
              <button class="btn ${isDone ? "" : "btn-primary"} btn-sm camp-open-btn" data-ch="${ch.id}" ${unlocked ? "" : "disabled"} style="margin-top:auto;">
                ${isDone ? "Rejouer le chapitre" : unlocked ? "Ouvrir le chapitre" : "Termine le chapitre précédent"}
              </button>
            </article>
          `;
        }).join("")}
      </div>
    `;

    document.getElementById("camp-deck-sel")?.addEventListener("change", (e) => { this.selectedDeckId = e.target.value; });
    document.querySelectorAll(".camp-open-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const ch = CAMPAIGN_CHAPTERS.find((c) => c.id === b.dataset.ch);
        if (ch) this.openChapterDialog(ch);
      });
    });
  }
}
