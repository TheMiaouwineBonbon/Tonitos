import {migratePath} from './engine/artwork.mjs';
// ============================================================================
// Spellaho : INFINITY — Serveur Autoritaire Multijoueur & Statique
// ----------------------------------------------------------------------------
// Résout les problèmes critiques P0 de l'audit :
//   - Validation 100 % autoritaire des règles côté serveur (jamais d'état brut client)
//   - Brouillard de Guerre strict : main adverse, pioches et graine masqués
//   - Codes d'invitation générés automatiquement (6 caractères) + jetons de session
//   - Protection hôte, contrôle de version monotone (anti-désynchronisation),
//     déduplication d'actions (reconnexions Wi-Fi/4G), spectateurs et revanche !
// ============================================================================

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { loadCatalogNode } from "./engine/catalog.mjs";
import { analyzeDeck, getOfficialDeck } from "./engine/decks.mjs";
import {
  createMatch,
  dispatchAction,
  projectStateForViewer
} from "./engine/match.mjs";
import accountsWorker from "./accounts-worker.mjs";
import { createLocalD1 } from "./cloudflare/local-d1.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
const ROOM_TTL_MS = 3 * 60 * 60 * 1000;
const PRESENCE_TIMEOUT_MS = 90 * 1000;
const EMOTE_COOLDOWN_MS = 1500;

export const ONLINE_EMOTES = Object.freeze({
  "bien-joue": "Bien joué !",
  "impressionnant": "Impressionnant !",
  "aetheria": "Pour Aetheria !",
  "strategie": "Belle stratégie…",
  "oups": "Oups !",
  "merci": "Merci, belle partie !"
});

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4"
};

function generateRoomCode(existingRooms) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i += 1) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existingRooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function generateSessionToken() {
  return crypto.randomBytes(24).toString("hex");
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 512_000) {
        reject(new Error("Requête trop volumineuse"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sanitizeName(value, fallback = "Invocateur") {
  const s = String(value || "").trim().slice(0, 24);
  return s || fallback;
}

function resolveDeckSpec(deckId, customDeck, catalog) {
  if (customDeck && Array.isArray(customDeck.entries) && customDeck.entries.length > 0) {
    const analysis = analyzeDeck(customDeck.entries, catalog);
    if (analysis.valid) {
      return {
        id: customDeck.id || "custom",
        name: sanitizeName(customDeck.name, "Deck Personnalisé"),
        colors: analysis.activeColors,
        deityId: customDeck.deityId || analysis.recommendedDeity,
        entries: customDeck.entries
      };
    }
  }
  return getOfficialDeck(deckId || "blanc-vert");
}

function readRawBody(req, maxBytes = 920_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error("Requête trop volumineuse"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export async function createInfinityServer({
  rootDir = PROJECT_ROOT,
  catalog = null,
  accountsDbPath = null
} = {}) {
  const loadedCatalog = catalog || await loadCatalogNode(path.join(rootDir, "data"));
  const rooms = new Map();
  const accountsDb = createLocalD1({ filePath: accountsDbPath });

  function purgeExpiredRooms() {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (now - room.updatedAt > ROOM_TTL_MS) {
        rooms.delete(code);
      }
    }
  }

  function roomSummary(room, viewerToken = null) {
    const now = Date.now();
    const makeSlotView = (slot) => {
      if (!slot) return null;
      return {
        side: slot.side,
        name: slot.name,
        avatar: slot.avatar,
        deckId: slot.deckSpec.id,
        deckName: slot.deckSpec.name,
        deityId: slot.deityId,
        isHost: slot.side === "player",
        online: now - slot.lastSeen <= PRESENCE_TIMEOUT_MS,
        rematchReady: Boolean(slot.rematchReady)
      };
    };

    let viewerRole = "none";
    if (viewerToken) {
      if (room.slots.player?.token === viewerToken) viewerRole = "player";
      else if (room.slots.opponent?.token === viewerToken) viewerRole = "opponent";
      else if (room.spectators.has(viewerToken)) viewerRole = "spectator";
    }

    return {
      code: room.code,
      status: room.status, // waiting | playing | finished
      allowSpectators: room.allowSpectators,
      enableEvents: room.enableEvents,
      spectatorCount: room.spectators.size,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      turnStartedAt: room.turnStartedAt || room.updatedAt,
      lastEmote: room.lastEmote || null,
      viewerRole,
      matchVersion: room.match ? room.match.version : 0,
      players: {
        player: makeSlotView(room.slots.player),
        opponent: makeSlotView(room.slots.opponent)
      },
      match: room.match && viewerRole !== "none"
        ? projectStateForViewer(room.match, viewerRole)
        : null
    };
  }

  function startMatchInRoom(room) {
    const p1 = room.slots.player;
    const p2 = room.slots.opponent;
    if (!p1 || !p2) return false;
    const seed = crypto.randomInt(100_000, 999_999_999);
    const opaqueMatchId = `mp_${room.code}_${crypto.randomBytes(5).toString("hex")}`;
    room.match = createMatch({
      matchId: opaqueMatchId,
      mode: "online",
      seed,
      playerName: p1.name,
      playerAvatar: p1.avatar,
      playerDeckSpec: p1.deckSpec,
      playerDeityId: p1.deityId,
      opponentName: p2.name,
      opponentAvatar: p2.avatar,
      opponentDeckSpec: p2.deckSpec,
      opponentDeityId: p2.deityId,
      enableEvents: room.enableEvents
    }, loadedCatalog);
    room.status = "playing";
    room.processedActionIds.clear();
    room.turnStartedAt = Date.now();
    room.lastEmote = null;
    p1.rematchReady = false;
    p2.rematchReady = false;
    room.updatedAt = Date.now();
    return true;
  }

  function serveStatic(req, res, pathname) {
    let relPath = migratePath(decodeURIComponent(pathname));
    if (relPath === "/" || relPath === "/infinity" || relPath === "/infinity/") {
      relPath = "/infinity/index.html";
    } else if (!relPath.startsWith("/Images/") && !relPath.startsWith("/Sons/") && !relPath.startsWith("/data/") && !relPath.startsWith("/infinity/") && !relPath.startsWith("/histoire")) {
      // Permet de charger /styles/..., /engine/..., /interface/... depuis /infinity/
      relPath = `/infinity${relPath}`;
    }

    const fullPath = path.resolve(rootDir, "." + relPath);
    if (!fullPath.startsWith(rootDir)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        "content-type": MIME_TYPES[ext] || "application/octet-stream",
        "cache-control": ext === ".webp" || ext === ".mp3" ? "public, max-age=3600" : "no-cache"
      });
      fs.createReadStream(fullPath).pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      purgeExpiredRooms();
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const pathname = url.pathname;
      const method = req.method || "GET";

      // --- API HEALTH ---
      if (method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
          ok: true,
          name: "Spellaho : INFINITY",
          version: "3.0.4",
          catalogCount: loadedCatalog.counts.total,
          activeRooms: rooms.size
        });
      }

      // --- API COMPTES EN LIGNE (délègue au Worker Cloudflare accounts-worker.mjs) ---
      if (pathname.startsWith("/api/accounts/")) {
        const host = req.headers.host || "localhost:4273";
        const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
        const allowedList = [
          "https://themiaouwinebonbon.github.io",
          "http://localhost:4273",
          "http://127.0.0.1:4273"
        ];
        if (isLocalHost) allowedList.push(`http://${host}`);

        const webHeaders = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (v !== undefined) webHeaders.set(k, Array.isArray(v) ? v.join(", ") : String(v));
        }
        if (!webHeaders.has("cf-connecting-ip")) {
          webHeaders.set("cf-connecting-ip", req.socket?.remoteAddress || "127.0.0.1");
        }

        let rawBody = undefined;
        if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
          try {
            rawBody = await readRawBody(req, 920_000);
          } catch (err) {
            if (err?.status === 413) {
              return sendJson(res, 413, { error: "Sauvegarde trop volumineuse." });
            }
            throw err;
          }
        }

        const webReq = new Request(`http://${host}${pathname}`, {
          method,
          headers: webHeaders,
          body: rawBody
        });
        const workerRes = await accountsWorker.fetch(webReq, {
          DB: accountsDb,
          ALLOWED_ORIGINS: allowedList.join(",")
        });
        const resHeaders = {};
        workerRes.headers.forEach((v, k) => {
          resHeaders[k] = v;
        });
        res.writeHead(workerRes.status, resHeaders);
        res.end(Buffer.from(await workerRes.arrayBuffer()));
        return;
      }

      // --- CRÉATION D'UN SALON SÉCURISÉ ---
      if (method === "POST" && pathname === "/api/rooms") {
        const body = await readJsonBody(req);
        const code = generateRoomCode(rooms);
        const token = generateSessionToken();
        const deckSpec = resolveDeckSpec(body.deckId, body.customDeck, loadedCatalog);
        const now = Date.now();

        const room = {
          code,
          status: "waiting",
          allowSpectators: body.allowSpectators !== false,
          enableEvents: Boolean(body.enableEvents),
          createdAt: now,
          updatedAt: now,
          slots: {
            player: {
              side: "player",
              token,
              name: sanitizeName(body.name, "Hôte"),
              avatar: String(body.avatar || "../Images/Marinéhote de Elturel.webp"),
              deckSpec,
              deityId: body.deityId || deckSpec.deityId || "aldia",
              lastSeen: now,
              rematchReady: false
            },
            opponent: null
          },
          spectators: new Map(),
          match: null,
          turnStartedAt: now,
          lastEmote: null,
          emoteCooldowns: new Map(),
          processedActionIds: new Map()
        };
        rooms.set(code, room);

        return sendJson(res, 201, {
          ok: true,
          code,
          side: "player",
          sessionToken: token,
          room: roomSummary(room, token)
        });
      }

      // --- ROUTES PAR CODE DE SALON ---
      const roomMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{6})(?:\/([a-z-]+))?$/);
      if (roomMatch) {
        const code = roomMatch[1].toUpperCase();
        const subRoute = roomMatch[2] || "";
        if (!ROOM_CODE_RE.test(code)) {
          return sendJson(res, 400, { ok: false, error: "Format de code de salon invalide (6 caractères)." });
        }
        const room = rooms.get(code);
        if (!room) {
          return sendJson(res, 404, { ok: false, error: `Salon ${code} introuvable ou expiré.` });
        }

        const authHeader = String(req.headers["x-session-token"] || url.searchParams.get("token") || "");

        // JOIN SALON (Joueur 2 ou Spectateur)
        if (method === "POST" && subRoute === "join") {
          const body = await readJsonBody(req);
          const wantSpectator = body.role === "spectator";
          const now = Date.now();

          if (wantSpectator) {
            if (!room.allowSpectators) {
              return sendJson(res, 403, { ok: false, error: "Les spectateurs ne sont pas autorisés dans ce salon." });
            }
            const token = generateSessionToken();
            room.spectators.set(token, { name: sanitizeName(body.name, "Spectateur"), lastSeen: now });
            room.updatedAt = now;
            return sendJson(res, 200, {
              ok: true,
              code,
              side: "spectator",
              sessionToken: token,
              room: roomSummary(room, token)
            });
          }

          if (room.slots.opponent) {
            // Vérifie si le slot adverse est expiré (joueur parti)
            if (now - room.slots.opponent.lastSeen > PRESENCE_TIMEOUT_MS && room.status === "waiting") {
              room.slots.opponent = null;
            } else {
              return sendJson(res, 409, { ok: false, error: "Ce salon est complet. Rejoins en spectateur ou crée un nouveau salon." });
            }
          }

          const token = generateSessionToken();
          const deckSpec = resolveDeckSpec(body.deckId, body.customDeck, loadedCatalog);
          room.slots.opponent = {
            side: "opponent",
            token,
            name: sanitizeName(body.name, "Challenger"),
            avatar: String(body.avatar || "../Images/Noxis Drathis_sans_watermark.webp"),
            deckSpec,
            deityId: body.deityId || deckSpec.deityId || "ulgod",
            lastSeen: now,
            rematchReady: false
          };

          // Démarre automatiquement la partie dès que les deux joueurs sont présents !
          startMatchInRoom(room);

          return sendJson(res, 200, {
            ok: true,
            code,
            side: "opponent",
            sessionToken: token,
            room: roomSummary(room, token)
          });
        }

        // ÉTAT PROJETÉ (BROUILLARD DE GUERRE STRICT)
        if (method === "GET" && (subRoute === "" || subRoute === "state")) {
          if (!authHeader) {
            return sendJson(res, 401, { ok: false, error: "Jeton de session requis." });
          }
          const now = Date.now();
          if (room.slots.player?.token === authHeader) room.slots.player.lastSeen = now;
          else if (room.slots.opponent?.token === authHeader) room.slots.opponent.lastSeen = now;
          else if (room.spectators.has(authHeader)) room.spectators.get(authHeader).lastSeen = now;
          else {
            return sendJson(res, 403, { ok: false, error: "Jeton de session non reconnu pour ce salon." });
          }

          return sendJson(res, 200, {
            ok: true,
            room: roomSummary(room, authHeader)
          });
        }

        // EXÉCUTION D'ACTION AUTORITAIRE
        if (method === "POST" && subRoute === "action") {
          const body = await readJsonBody(req);
          const token = authHeader || String(body.sessionToken || "");
          let actorSide = null;
          if (room.slots.player?.token === token) actorSide = "player";
          else if (room.slots.opponent?.token === token) actorSide = "opponent";

          if (!actorSide) {
            return sendJson(res, 403, { ok: false, error: "Seuls les joueurs du salon peuvent agir." });
          }
          if (!room.match) {
            return sendJson(res, 409, { ok: false, error: "La partie n'a pas encore commencé." });
          }

          room.slots[actorSide].lastSeen = Date.now();

          // Déduplication idempotente (résiste aux renvois réseau Wi-Fi/mobile)
          const clientActionId = body.clientActionId ? String(body.clientActionId) : null;
          if (clientActionId && room.processedActionIds.has(clientActionId)) {
            return sendJson(res, 200, {
              ok: true,
              deduplicated: true,
              room: roomSummary(room, token)
            });
          }

          // Garde de version monotone : empêche qu'une action obsolète écrase un état récent
          const expectedVersion = Number(body.expectedVersion);
          if (Number.isFinite(expectedVersion) && expectedVersion !== room.match.version) {
            return sendJson(res, 409, {
              ok: false,
              code: "VERSION_CONFLICT",
              error: `Désynchronisation détectée (client v${expectedVersion} != serveur v${room.match.version}). Resynchronisation envoyée.`,
              room: roomSummary(room, token)
            });
          }

          const prevTurn = room.match.currentTurn;
          const result = dispatchAction(room.match, actorSide, body.action, loadedCatalog);
          if (!result.ok) {
            return sendJson(res, 400, {
              ok: false,
              error: result.error,
              room: roomSummary(room, token)
            });
          }

          room.match = result.state;
          room.updatedAt = Date.now();
          if (room.match.currentTurn !== prevTurn) {
            room.turnStartedAt = room.updatedAt;
          }
          if (room.match.phase === "over") {
            room.status = "finished";
          }
          if (clientActionId) {
            room.processedActionIds.set(clientActionId, room.match.version);
            if (room.processedActionIds.size > 200) {
              const firstKey = room.processedActionIds.keys().next().value;
              room.processedActionIds.delete(firstKey);
            }
          }

          return sendJson(res, 200, {
            ok: true,
            version: room.match.version,
            events: result.events,
            room: roomSummary(room, token)
          });
        }

        // ÉMOTE TACTIQUE EN DIRECT
        if (method === "POST" && subRoute === "emote") {
          const body = await readJsonBody(req);
          const token = authHeader || String(body.sessionToken || "");
          let actorSide = null;
          if (room.slots.player?.token === token) actorSide = "player";
          else if (room.slots.opponent?.token === token) actorSide = "opponent";
          if (!actorSide) {
            return sendJson(res, 403, { ok: false, error: "Seuls les joueurs du salon peuvent envoyer une émote." });
          }
          const emoteId = String(body.emoteId || "").trim();
          const text = ONLINE_EMOTES[emoteId];
          if (!text) {
            return sendJson(res, 400, { ok: false, error: "Émote inconnue." });
          }
          const now = Date.now();
          const lastTs = room.emoteCooldowns.get(actorSide) || 0;
          if (now - lastTs < EMOTE_COOLDOWN_MS) {
            return sendJson(res, 429, { ok: false, error: "Patiente un instant avant la prochaine émote." });
          }
          room.emoteCooldowns.set(actorSide, now);
          room.slots[actorSide].lastSeen = now;
          room.lastEmote = { id: emoteId, side: actorSide, name: room.slots[actorSide].name, text, ts: now };
          room.updatedAt = now;
          return sendJson(res, 200, { ok: true, emote: room.lastEmote, room: roomSummary(room, token) });
        }

        // REVANCHE SANS RECRÉER LE SALON
        if (method === "POST" && subRoute === "rematch") {
          const body = await readJsonBody(req);
          const token = authHeader || String(body.sessionToken || "");
          let actorSide = null;
          if (room.slots.player?.token === token) actorSide = "player";
          else if (room.slots.opponent?.token === token) actorSide = "opponent";
          if (!actorSide) {
            return sendJson(res, 403, { ok: false, error: "Jeton invalide pour demander une revanche." });
          }
          room.slots[actorSide].rematchReady = true;
          room.slots[actorSide].lastSeen = Date.now();

          if (room.slots.player?.rematchReady && room.slots.opponent?.rematchReady) {
            startMatchInRoom(room);
          }

          return sendJson(res, 200, {
            ok: true,
            restarted: room.status === "playing",
            room: roomSummary(room, token)
          });
        }

        // RÉINITIALISATION RÉSERVÉE À L'HÔTE UNIQUEMENT
        if (method === "POST" && subRoute === "reset") {
          const body = await readJsonBody(req);
          const token = authHeader || String(body.sessionToken || "");
          if (room.slots.player?.token !== token) {
            return sendJson(res, 403, { ok: false, error: "Seul l'hôte du salon peut réinitialiser la partie." });
          }
          if (room.slots.player && room.slots.opponent) {
            startMatchInRoom(room);
          } else {
            room.match = null;
            room.status = "waiting";
          }
          return sendJson(res, 200, { ok: true, room: roomSummary(room, token) });
        }

        return sendJson(res, 404, { ok: false, error: "Route de salon inconnue." });
      }

      // --- FICHIERS STATIQUES ---
      serveStatic(req, res, pathname);
    } catch (error) {
      sendJson(res, 500, { ok: false, error: error?.message || "Erreur interne serveur." });
    }
  });

  return { server, rooms, catalog: loadedCatalog };
}

// Lancement direct en CLI (`node infinity/server.mjs`)
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || process.argv[2] || 4273);
  const { server } = await createInfinityServer({
    accountsDbPath: path.join(__dirname, ".local-accounts-db.json")
  });
  server.listen(port, () => {
    console.log(`⚡ Spellaho : INFINITY actif sur http://localhost:${port}/`);
  });
}
