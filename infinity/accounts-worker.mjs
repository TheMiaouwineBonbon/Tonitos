// ============================================================================
// Spellaho : INFINITY — Cloudflare Worker Comptes en Ligne & Sync Cloud (D1)
// ----------------------------------------------------------------------------
// Authentification par e-mail (PBKDF2-SHA256 WebCrypto, compatible Workers
// Free Tier 10 ms CPU), sessions révocables 30 jours, protection anti-écrasement
// multi-appareils par numéro de révision monotone (`rev`) et rate-limiting IP.
// ============================================================================

export const schema = [
  "CREATE TABLE IF NOT EXISTS players (email TEXT PRIMARY KEY, salt TEXT NOT NULL, digest TEXT NOT NULL, profile TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS attempts (ip TEXT PRIMARY KEY, until INTEGER NOT NULL, n INTEGER NOT NULL)"
];

const DEFAULT_ORIGINS = [
  "https://themiaouwinebonbon.github.io",
  "http://localhost:4273",
  "http://127.0.0.1:4273"
];

const MAX_BODY_BYTES = 900_000;
const MAX_PROFILE_BYTES = 850_000;
const MIN_PASSWORD_LEN = 12;
const MAX_PASSWORD_LEN = 128;
const PBKDF2_ITERATIONS = 100_000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 15;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const encoder = new TextEncoder();

function toHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function fromHex(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

function randomHex(byteLen = 32) {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(text)));
  return toHex(new Uint8Array(digest));
}

async function derivePasswordHex(password, saltHex) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const saltBytes = fromHex(saltHex) || encoder.encode(saltHex);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: PBKDF2_ITERATIONS },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(bits));
}

function timingSafeHexEqual(aHex, bHex) {
  const a = fromHex(aHex);
  const b = fromHex(bHex);
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function resolveAllowedOrigins(env = {}) {
  if (env.LOCAL) {
    return String(env.LOCAL).split(",").map((s) => s.trim()).filter(Boolean);
  }
  if (env.ALLOWED_ORIGINS) {
    return String(env.ALLOWED_ORIGINS).split(",").map((s) => s.trim()).filter(Boolean);
  }
  return DEFAULT_ORIGINS;
}

function extractBearerToken(req) {
  const raw = String(req.headers.get("Authorization") || "").trim();
  if (!raw) return "";
  return raw.replace(/^Bearer\s+/i, "").trim();
}

function validateProfilePayload(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return false;
  if (!profile.resources || typeof profile.resources !== "object") return false;
  if (!profile.stats || typeof profile.stats !== "object") return false;
  return true;
}

let schemaReady = false;
async function ensureSchema(DB) {
  if (schemaReady) return;
  for (const stmt of schema) {
    await DB.prepare(stmt).run();
  }
  schemaReady = true;
}

export function resetWorkerSchemaCache() {
  schemaReady = false;
}

export default {
  async fetch(req, env = {}) {
    const { DB } = env;
    const url = new URL(req.url);
    const op = url.pathname.replace(/\/+$/, "").split("/").pop() || "";
    const origin = req.headers.get("Origin");
    const allowedOrigins = resolveAllowedOrigins(env);

    // Health check GET (permet de diagnostiquer le Worker sans CORS bloquant)
    if (req.method === "GET" && op === "health") {
      const healthHeaders = { "Cache-Control": "no-store" };
      if (origin && allowedOrigins.includes(origin)) {
        healthHeaders["Access-Control-Allow-Origin"] = origin;
        healthHeaders["Vary"] = "Origin";
      }
      return Response.json(
        { ok: true, service: "spellaho-infinity-accounts", version: "3.0.4" },
        { status: 200, headers: healthHeaders }
      );
    }

    if (!origin || !allowedOrigins.includes(origin)) {
      return Response.json(
        { error: "Origine non autorisée." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    };
    const reply = (status, data = {}) => Response.json(data, { status, headers });

    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (req.method !== "POST") {
      return reply(405, { error: "Méthode non autorisée." });
    }

    const contentType = String(req.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("application/json")) {
      return reply(415, { error: "Type de contenu JSON requis." });
    }

    if (!DB) {
      return reply(503, { error: "Base de données des comptes indisponible." });
    }

    const sql = (q, ...args) => DB.prepare(q).bind(...args);
    const now = Date.now();

    try {
      await ensureSchema(DB);

      const contentLength = Number(req.headers.get("content-length") || 0);
      if (contentLength > MAX_BODY_BYTES) {
        return reply(413, { error: "Sauvegarde trop volumineuse." });
      }

      const rawText = await req.text();
      if (encoder.encode(rawText).byteLength > MAX_BODY_BYTES) {
        return reply(413, { error: "Sauvegarde trop volumineuse." });
      }

      let body = {};
      try {
        body = rawText ? JSON.parse(rawText) : {};
      } catch {
        return reply(400, { error: "Corps JSON invalide." });
      }

      // --- INSCRIPTION & CONNEXION ---
      if (op === "register" || op === "login") {
        const email = String(body.email || "").trim().toLowerCase();
        const pwd = body.password;

        if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
          return reply(400, { error: "Adresse e-mail invalide." });
        }
        if (typeof pwd !== "string" || pwd.length < MIN_PASSWORD_LEN || pwd.length > MAX_PASSWORD_LEN) {
          return reply(400, {
            error: `Le mot de passe doit contenir entre ${MIN_PASSWORD_LEN} et ${MAX_PASSWORD_LEN} caractères.`
          });
        }

        let serializedProfile = "";
        if (op === "register") {
          if (!validateProfilePayload(body.profile)) {
            return reply(400, { error: "Profil local invalide pour l'inscription." });
          }
          serializedProfile = JSON.stringify(body.profile);
          if (encoder.encode(serializedProfile).byteLength > MAX_PROFILE_BYTES) {
            return reply(413, { error: "Profil trop volumineux (limite 850 Ko)." });
          }
        }

        const ip = await sha256Hex(req.headers.get("cf-connecting-ip") || "local");
        await sql("DELETE FROM attempts WHERE until < ?", now).run();
        const attempt = await sql(
          "INSERT INTO attempts (ip, until, n) VALUES (?, ?, 1) ON CONFLICT(ip) DO UPDATE SET n = n + 1 RETURNING n",
          ip,
          now + RATE_WINDOW_MS
        ).first();

        if ((attempt?.n || 0) > RATE_MAX_ATTEMPTS) {
          return reply(429, { error: "Trop de tentatives. Réessaie dans quelques minutes." });
        }

        const user = await sql("SELECT email, salt, digest, profile, rev, updated_at FROM players WHERE email = ?", email).first();
        const salt = user?.salt || randomHex(16);
        const derivedHex = await derivePasswordHex(pwd, salt);

        if (op === "register") {
          if (user) {
            return reply(409, { error: "Un compte existe déjà avec cette adresse e-mail." });
          }
          const insert = await sql(
            "INSERT OR IGNORE INTO players (email, salt, digest, profile, rev, updated_at) VALUES (?, ?, ?, ?, 1, ?)",
            email,
            salt,
            derivedHex,
            serializedProfile,
            now
          ).run();
          if (!insert?.meta?.changes) {
            return reply(409, { error: "Un compte existe déjà avec cette adresse e-mail." });
          }
        } else {
          if (!user || !timingSafeHexEqual(derivedHex, user.digest)) {
            return reply(401, { error: "Adresse e-mail ou mot de passe incorrect." });
          }
        }

        const token = randomHex(32);
        const tokenHash = await sha256Hex(token);
        await sql("DELETE FROM sessions WHERE expires < ?", now).run();
        await sql(
          "INSERT INTO sessions (key, email, expires) VALUES (?, ?, ?)",
          tokenHash,
          email,
          now + SESSION_TTL_MS
        ).run();

        const returnedProfile = op === "login" ? JSON.parse(user.profile) : body.profile;
        const returnedRev = op === "login" ? Number(user.rev || 1) : 1;
        const returnedUpdatedAt = op === "login" ? Number(user.updated_at || now) : now;

        return reply(200, {
          ok: true,
          token,
          email,
          rev: returnedRev,
          updatedAt: returnedUpdatedAt,
          profile: returnedProfile
        });
      }

      // --- ROUTES AUTHENTIFIÉES (pull / save / logout) ---
      const token = extractBearerToken(req);
      if (!token) {
        return reply(401, { error: "Session absente ou expirée. Reconnecte-toi." });
      }
      const tokenHash = await sha256Hex(token);
      const session = await sql(
        "SELECT email FROM sessions WHERE key = ? AND expires > ?",
        tokenHash,
        now
      ).first();

      if (!session) {
        return reply(401, { error: "Session expirée. Reconnecte-toi." });
      }

      if (op === "logout") {
        await sql("DELETE FROM sessions WHERE key = ?", tokenHash).run();
        return reply(200, { ok: true });
      }

      // Prolonge la session glissante
      await sql("UPDATE sessions SET expires = ? WHERE key = ?", now + SESSION_TTL_MS, tokenHash).run();

      if (op === "pull") {
        const player = await sql(
          "SELECT email, profile, rev, updated_at FROM players WHERE email = ?",
          session.email
        ).first();
        if (!player) {
          return reply(404, { error: "Compte introuvable." });
        }
        return reply(200, {
          ok: true,
          email: player.email,
          rev: Number(player.rev || 1),
          updatedAt: Number(player.updated_at || 0),
          profile: JSON.parse(player.profile)
        });
      }

      if (op === "save") {
        if (!validateProfilePayload(body.profile)) {
          return reply(400, { error: "Profil invalide." });
        }
        const serializedProfile = JSON.stringify(body.profile);
        if (encoder.encode(serializedProfile).byteLength > MAX_PROFILE_BYTES) {
          return reply(413, { error: "Profil trop volumineux (limite 850 Ko)." });
        }

        const expectedRev = Number(body.rev);
        if (!Number.isInteger(expectedRev) || expectedRev < 1) {
          return reply(400, { error: "Numéro de révision invalide." });
        }

        const saved = await sql(
          "UPDATE players SET profile = ?, rev = rev + 1, updated_at = ? WHERE email = ? AND rev = ? RETURNING rev, updated_at",
          serializedProfile,
          now,
          session.email,
          expectedRev
        ).first();

        if (saved) {
          return reply(200, {
            ok: true,
            rev: Number(saved.rev),
            updatedAt: Number(saved.updated_at || now)
          });
        }

        // Conflit détecté : un autre appareil a enregistré une révision plus récente !
        const latest = await sql(
          "SELECT profile, rev, updated_at FROM players WHERE email = ?",
          session.email
        ).first();

        if (!latest) {
          return reply(404, { error: "Compte introuvable." });
        }

        return reply(409, {
          error: "Une sauvegarde plus récente existe sur un autre appareil.",
          conflict: true,
          remoteRev: Number(latest.rev || 1),
          remoteUpdatedAt: Number(latest.updated_at || 0),
          remoteProfile: JSON.parse(latest.profile)
        });
      }

      return reply(404, { error: "Endpoint inconnu." });
    } catch {
      return reply(500, { error: "Erreur interne du service de comptes." });
    }
  }
};
