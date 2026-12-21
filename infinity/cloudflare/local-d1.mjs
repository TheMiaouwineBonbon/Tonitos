// ============================================================================
// Spellaho : INFINITY — Adaptateur D1 local (tests & serveur de dev Node.js)
// ----------------------------------------------------------------------------
// Implémente le sous-ensemble exact de l'API Cloudflare D1 utilisé par
// `infinity/accounts-worker.mjs`, en mémoire ou persisté dans un fichier JSON.
// ============================================================================

import fs from "node:fs";
import path from "node:path";

export function createLocalD1({ filePath = null } = {}) {
  const store = {
    players: new Map(),
    sessions: new Map(),
    attempts: new Map()
  };

  if (filePath && fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      for (const [k, v] of Object.entries(parsed.players || {})) store.players.set(k, v);
      for (const [k, v] of Object.entries(parsed.sessions || {})) store.sessions.set(k, v);
      for (const [k, v] of Object.entries(parsed.attempts || {})) store.attempts.set(k, v);
    } catch {
      // Démarre proprement si le fichier local est corrompu
    }
  }

  function flush() {
    if (!filePath) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const payload = {
        players: Object.fromEntries(store.players),
        sessions: Object.fromEntries(store.sessions),
        attempts: Object.fromEntries(store.attempts)
      };
      fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
    } catch {
      // Ignore les erreurs d'écriture disque non critiques
    }
  }

  function execute(sql, args) {
    const q = sql.replace(/\s+/g, " ").trim();

    if (/^CREATE TABLE IF NOT EXISTS/i.test(q)) {
      return { meta: { changes: 0 }, first: null };
    }

    if (/^DELETE FROM attempts WHERE until < \?$/i.test(q)) {
      const [now] = args;
      let changes = 0;
      for (const [ip, row] of store.attempts) {
        if (row.until < now) {
          store.attempts.delete(ip);
          changes += 1;
        }
      }
      if (changes) flush();
      return { meta: { changes }, first: null };
    }

    if (/^INSERT INTO attempts \(ip, until, n\) VALUES \(\?, \?, 1\) ON CONFLICT\(ip\) DO UPDATE SET n = n \+ 1 RETURNING n$/i.test(q)) {
      const [ip, until] = args;
      const existing = store.attempts.get(ip);
      const next = existing ? { ip, until: existing.until, n: existing.n + 1 } : { ip, until, n: 1 };
      store.attempts.set(ip, next);
      flush();
      return { meta: { changes: 1 }, first: { n: next.n } };
    }

    if (/^SELECT email, salt, digest, profile, rev, updated_at FROM players WHERE email = \?$/i.test(q)) {
      const [email] = args;
      const row = store.players.get(email) || null;
      return { meta: { changes: 0 }, first: row ? { ...row } : null };
    }

    if (/^SELECT email, profile, rev, updated_at FROM players WHERE email = \?$/i.test(q)) {
      const [email] = args;
      const row = store.players.get(email) || null;
      return {
        meta: { changes: 0 },
        first: row ? { email: row.email, profile: row.profile, rev: row.rev, updated_at: row.updated_at } : null
      };
    }

    if (/^SELECT profile, rev, updated_at FROM players WHERE email = \?$/i.test(q)) {
      const [email] = args;
      const row = store.players.get(email) || null;
      return {
        meta: { changes: 0 },
        first: row ? { profile: row.profile, rev: row.rev, updated_at: row.updated_at } : null
      };
    }

    if (/^INSERT OR IGNORE INTO players \(email, salt, digest, profile, rev, updated_at\) VALUES \(\?, \?, \?, \?, 1, \?\)$/i.test(q)) {
      const [email, salt, digest, profile, updated_at] = args;
      if (store.players.has(email)) {
        return { meta: { changes: 0 }, first: null };
      }
      store.players.set(email, { email, salt, digest, profile, rev: 1, updated_at });
      flush();
      return { meta: { changes: 1 }, first: null };
    }

    if (/^DELETE FROM sessions WHERE expires < \?$/i.test(q)) {
      const [now] = args;
      let changes = 0;
      for (const [key, row] of store.sessions) {
        if (row.expires < now) {
          store.sessions.delete(key);
          changes += 1;
        }
      }
      if (changes) flush();
      return { meta: { changes }, first: null };
    }

    if (/^INSERT INTO sessions \(key, email, expires\) VALUES \(\?, \?, \?\)$/i.test(q)) {
      const [key, email, expires] = args;
      store.sessions.set(key, { key, email, expires });
      flush();
      return { meta: { changes: 1 }, first: null };
    }

    if (/^SELECT email FROM sessions WHERE key = \? AND expires > \?$/i.test(q)) {
      const [key, now] = args;
      const row = store.sessions.get(key);
      return {
        meta: { changes: 0 },
        first: row && row.expires > now ? { email: row.email } : null
      };
    }

    if (/^DELETE FROM sessions WHERE key = \?$/i.test(q)) {
      const [key] = args;
      const deleted = store.sessions.delete(key);
      if (deleted) flush();
      return { meta: { changes: deleted ? 1 : 0 }, first: null };
    }

    if (/^UPDATE sessions SET expires = \? WHERE key = \?$/i.test(q)) {
      const [expires, key] = args;
      const row = store.sessions.get(key);
      if (!row) return { meta: { changes: 0 }, first: null };
      row.expires = expires;
      flush();
      return { meta: { changes: 1 }, first: null };
    }

    if (/^UPDATE players SET profile = \?, rev = rev \+ 1, updated_at = \? WHERE email = \? AND rev = \? RETURNING rev, updated_at$/i.test(q)) {
      const [profile, updated_at, email, expectedRev] = args;
      const row = store.players.get(email);
      if (!row || row.rev !== expectedRev) {
        return { meta: { changes: 0 }, first: null };
      }
      row.profile = profile;
      row.rev += 1;
      row.updated_at = updated_at;
      flush();
      return { meta: { changes: 1 }, first: { rev: row.rev, updated_at: row.updated_at } };
    }

    throw new Error(`Requête SQL non gérée par local-d1 : ${q}`);
  }

  return {
    prepare(sql) {
      let bound = [];
      const stmt = {
        bind(...args) {
          bound = args;
          return stmt;
        },
        async run() {
          const res = execute(sql, bound);
          return { success: true, meta: res.meta };
        },
        async first() {
          const res = execute(sql, bound);
          return res.first;
        }
      };
      return stmt;
    },
    _store: store
  };
}
