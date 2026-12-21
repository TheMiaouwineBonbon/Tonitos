// ============================================================================
// Spellaho : INFINITY — Client Réseau Résilient (Resynchronisation & Reprise)
// ----------------------------------------------------------------------------
// - Verrou d'action pendant la synchronisation (bloque les doubles-clics)
// - Garde de version monotone (jamais d'écrasement par une ancienne version)
// - Persistance de session (reprendre la partie après fermeture accidentelle)
// - Indicateur de qualité de synchronisation + diagnostic clair en cas de perte
// ============================================================================

const SESSION_KEY = "spellaho_infinity_mp_session";

function randomActionId() {
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function saveMpSession(session) {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch { /* ignore */ }
}

export function loadMpSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export class InfinityNetworkClient {
  constructor(baseUrl = "") {
    this.baseUrl = baseUrl;
    this.code = null;
    this.side = null;
    this.sessionToken = null;
    this.lastVersion = 0;
    this.lastRoomSig = "";
    this.latencyMs = null;
    this.syncing = false;
    this.status = "idle"; // idle | connected | syncing | reconnecting | error
    this.pollTimer = null;
    this.pollIntervalMs = 1000;
    this.consecutiveErrors = 0;
    this.pendingAction = null; // { action, clientActionId } conservé pendant les retries réseau
    this.onUpdate = null;
    this.onStatusChange = null;
  }

  _roomSignature(room) {
    if (!room) return "";
    const p1 = room.players?.player;
    const p2 = room.players?.opponent;
    return [
      room.matchVersion || 0,
      room.status || "",
      room.lastEmote?.ts || 0,
      Number(Boolean(p1?.online)),
      Number(Boolean(p2?.online)),
      Number(Boolean(p1?.rematchReady)),
      Number(Boolean(p2?.rematchReady)),
      room.spectatorCount || 0
    ].join("|");
  }

  _desiredPollMs(room) {
    if (!room || room.status === "waiting") return 700;
    const curTurn = room.match?.currentTurn;
    if (curTurn && this.side && curTurn !== this.side) return 650;
    return 1400;
  }

  _adjustPolling(room) {
    const nextMs = this._desiredPollMs(room);
    if (this.pollTimer && nextMs !== this.pollIntervalMs) {
      this.startPolling(nextMs);
    }
  }

  setStatus(status, detail = "") {
    this.status = status;
    this.onStatusChange?.({ status, detail, version: this.lastVersion, latencyMs: this.latencyMs });
  }

  async checkServerAvailable() {
    try {
      const res = await fetch(`${this.baseUrl}/api/health`, { cache: "no-store" });
      return res.ok;
    } catch {
      return false;
    }
  }

  async createRoom(payload) {
    const res = await fetch(`${this.baseUrl}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Impossible de créer le salon.");
    this.bindSession(data.code, data.side, data.sessionToken, data.room);
    return data;
  }

  async joinRoom(code, payload) {
    const clean = String(code || "").trim().toUpperCase();
    const res = await fetch(`${this.baseUrl}/api/rooms/${encodeURIComponent(clean)}/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Impossible de rejoindre le salon.");
    this.bindSession(data.code, data.side, data.sessionToken, data.room);
    return data;
  }

  async resumeSavedSession() {
    const saved = loadMpSession();
    if (!saved?.code || !saved?.sessionToken) return null;
    this.code = saved.code;
    this.side = saved.side;
    this.sessionToken = saved.sessionToken;
    this.lastVersion = 0;
    this.lastRoomSig = "";
    try {
      const room = await this.fetchState();
      this.startPolling(this._desiredPollMs(room));
      return { code: this.code, side: this.side, room };
    } catch {
      saveMpSession(null);
      this.disconnect();
      return null;
    }
  }

  bindSession(code, side, token, room) {
    this.code = code;
    this.side = side;
    this.sessionToken = token;
    this.lastVersion = room?.matchVersion || 0;
    this.lastRoomSig = this._roomSignature(room);
    saveMpSession({ code, side, sessionToken: token });
    this.setStatus("connected", `Salon ${code}`);
    this.onUpdate?.(room);
    this.startPolling(this._desiredPollMs(room));
  }

  startPolling(intervalMs = 800) {
    this.stopPolling();
    this.pollIntervalMs = intervalMs;
    this.pollTimer = setInterval(() => {
      if (!this.syncing) this.fetchState().catch(() => {});
    }, intervalMs);
  }

  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  disconnect() {
    this.stopPolling();
    this.code = null;
    this.side = null;
    this.sessionToken = null;
    this.lastVersion = 0;
    this.lastRoomSig = "";
    this.latencyMs = null;
    saveMpSession(null);
    this.setStatus("idle", "");
  }

  async fetchState() {
    if (!this.code || !this.sessionToken) return null;
    const t0 = performance.now();
    try {
      const res = await fetch(`${this.baseUrl}/api/rooms/${this.code}/state`, {
        headers: { "x-session-token": this.sessionToken },
        cache: "no-store"
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Erreur de synchronisation.");
      this.latencyMs = Math.max(1, Math.round(performance.now() - t0));
      this.consecutiveErrors = 0;
      const incomingVersion = data.room?.matchVersion || 0;
      const sig = this._roomSignature(data.room);
      // Garde de version monotone : ne jamais écraser un état plus récent
      if (incomingVersion >= this.lastVersion) {
        const changed = incomingVersion > this.lastVersion || sig !== this.lastRoomSig;
        this.lastVersion = incomingVersion;
        this.lastRoomSig = sig;
        this.setStatus("connected", `En ligne · ${this.latencyMs} ms · v${this.lastVersion}`);
        if (changed) this.onUpdate?.(data.room);
        this._adjustPolling(data.room);
      }
      return data.room;
    } catch (err) {
      this.consecutiveErrors += 1;
      this.setStatus(
        "reconnecting",
        `Connexion instable (tentative ${this.consecutiveErrors}) — vérifie ton Wi-Fi ou réseau mobile.`
      );
      throw err;
    }
  }

  async sendEmote(emoteId) {
    if (!this.code || !this.sessionToken) return { ok: false };
    try {
      const res = await fetch(`${this.baseUrl}/api/rooms/${this.code}/emote`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-session-token": this.sessionToken
        },
        body: JSON.stringify({ emoteId })
      });
      const data = await res.json();
      if (data.room) {
        this.lastRoomSig = this._roomSignature(data.room);
        this.onUpdate?.(data.room);
      }
      return data;
    } catch {
      return { ok: false };
    }
  }

  async sendAction(action, { maxRetries = 2 } = {}) {
    if (!this.code || !this.sessionToken) throw new Error("Non connecté à un salon.");
    if (this.syncing) throw new Error("Resynchronisation en cours, patiente un instant.");

    this.syncing = true;
    this.setStatus("syncing", "Validation serveur...");

    // Conserve le MÊME clientActionId si on retente une action interrompue par coupure réseau
    const sameAction = this.pendingAction && JSON.stringify(this.pendingAction.action) === JSON.stringify(action);
    const clientActionId = sameAction ? this.pendingAction.clientActionId : randomActionId();
    this.pendingAction = { action, clientActionId };

    let lastErr = null;
    try {
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        const t0 = performance.now();
        try {
          const res = await fetch(`${this.baseUrl}/api/rooms/${this.code}/action`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-session-token": this.sessionToken
            },
            body: JSON.stringify({
              action,
              expectedVersion: this.lastVersion,
              clientActionId
            })
          });
          const data = await res.json();
          this.latencyMs = Math.max(1, Math.round(performance.now() - t0));

          // Conflit de version : le serveur renvoie l'état officiel pour resync immédiate
          if (res.status === 409 && data.room) {
            this.pendingAction = null;
            this.lastVersion = data.room.matchVersion || this.lastVersion;
            this.lastRoomSig = this._roomSignature(data.room);
            this.setStatus("connected", `Resynchronisé · ${this.latencyMs} ms · v${this.lastVersion}`);
            this.onUpdate?.(data.room);
            this._adjustPolling(data.room);
            return { ok: false, conflict: true, error: data.error, room: data.room };
          }

          if (!res.ok || !data.ok) {
            this.pendingAction = null;
            this.setStatus("connected", data.error || "Action refusée");
            return { ok: false, error: data.error, room: data.room };
          }

          this.pendingAction = null;
          this.lastVersion = data.room?.matchVersion || this.lastVersion;
          this.lastRoomSig = this._roomSignature(data.room);
          this.setStatus("connected", `En ligne · ${this.latencyMs} ms · v${this.lastVersion}`);
          this.onUpdate?.(data.room);
          this._adjustPolling(data.room);
          return { ok: true, deduplicated: Boolean(data.deduplicated), room: data.room, events: data.events || [] };
        } catch (err) {
          lastErr = err;
          if (attempt < maxRetries) {
            this.setStatus("reconnecting", `Coupure réseau — nouvelle tentative (${attempt + 1}/${maxRetries}) avec même identifiant d'action...`);
            await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          }
        }
      }
      this.setStatus("reconnecting", "Action conservée en attente — réessaie dès retour du réseau.");
      throw lastErr;
    } finally {
      this.syncing = false;
    }
  }

  async requestRematch() {
    const res = await fetch(`${this.baseUrl}/api/rooms/${this.code}/rematch`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-session-token": this.sessionToken
      },
      body: JSON.stringify({})
    });
    const data = await res.json();
    if (data.room) {
      this.lastVersion = data.room.matchVersion || 0;
      this.lastRoomSig = this._roomSignature(data.room);
      this.onUpdate?.(data.room);
    }
    return data;
  }
}
