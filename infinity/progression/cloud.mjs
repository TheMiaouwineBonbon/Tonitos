// ============================================================================
// Spellaho : INFINITY — Client Comptes en Ligne & Synchronisation Cloud
// ----------------------------------------------------------------------------
// Gère l'inscription (en préservant les cartes, decks et ressources actuels),
// la connexion, la synchronisation automatique multi-appareils et la protection
// anti-écrasement par révision (`409 Conflict`).
// ============================================================================

import { normalizeProfile } from "./profile.mjs";

const SESSION_STORAGE_KEY = "spellaho_infinity_cloud_session_v1";
const CUSTOM_URL_STORAGE_KEY = "spellaho_infinity_accounts_api_url";

// Worker Cloudflare déployé sur D1 (compatible GitHub Pages + localhost:4273)
export const PRODUCTION_ACCOUNTS_URL = "https://spellaho-infinity-accounts.spellaho-gigame.workers.dev";

export const MIN_ACCOUNT_PASSWORD_LEN = 12;

function sanitizeEndpointUrl(url) {
  const s = String(url || "").trim().replace(/\/+$/, "");
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:") return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    if (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    }
  } catch {
    return "";
  }
  return "";
}

export function getAccountsApiBase() {
  try {
    const queryUrl = new URLSearchParams(globalThis.location?.search || "").get("accountsApi");
    const safeQuery = sanitizeEndpointUrl(queryUrl);
    if (safeQuery) {
      globalThis.localStorage?.setItem(CUSTOM_URL_STORAGE_KEY, safeQuery);
      return safeQuery;
    }
  } catch { /* ignore */ }

  try {
    const saved = sanitizeEndpointUrl(globalThis.localStorage?.getItem(CUSTOM_URL_STORAGE_KEY));
    if (saved) return saved;
  } catch { /* ignore */ }

  const prod = sanitizeEndpointUrl(PRODUCTION_ACCOUNTS_URL);
  if (prod) return prod;

  const loc = globalThis.location;
  if (loc && (loc.hostname === "localhost" || loc.hostname === "127.0.0.1")) {
    return `${loc.origin}/api/accounts`;
  }

  return "";
}

export function isCloudConfigured() {
  return Boolean(getAccountsApiBase());
}

export function loadCloudSession() {
  try {
    const raw = globalThis.localStorage?.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || !parsed.token) return null;
    return {
      email: String(parsed.email),
      token: String(parsed.token),
      rev: Math.max(1, Number(parsed.rev || 1)),
      updatedAt: Number(parsed.updatedAt || 0),
      syncedAt: Number(parsed.syncedAt || 0),
      pendingSync: Boolean(parsed.pendingSync),
      conflict: parsed.conflict || null
    };
  } catch {
    return null;
  }
}

export function saveCloudSession(session) {
  try {
    if (!session) {
      globalThis.localStorage?.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    globalThis.localStorage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch { /* ignore */ }
}

function buildSanitizedProfileForCloud(profile, email) {
  const copy = structuredClone(profile);
  copy.accountType = "online";
  copy.cloudEmail = email;
  // Limite la taille des replays/historique pour rester bien sous la limite de 850 Ko
  if (Array.isArray(copy.savedReplays) && copy.savedReplays.length > 10) {
    copy.savedReplays = copy.savedReplays.slice(0, 10);
  }
  if (Array.isArray(copy.resourceHistory) && copy.resourceHistory.length > 60) {
    copy.resourceHistory = copy.resourceHistory.slice(0, 60);
  }
  return copy;
}

async function callAccountEndpoint(path, body, { token = null, baseUrl = null, fetchImpl = globalThis.fetch } = {}) {
  const apiBase = baseUrl || getAccountsApiBase();
  if (!apiBase) {
    throw new Error("Service de comptes en ligne non encore publié sur cet hébergement.");
  }
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetchImpl(`${apiBase}/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body || {})
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { status: res.status, ok: res.ok, data };
}

export async function registerOnlineAccount(email, password, currentProfile, opts = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Saisis une adresse e-mail valide.");
  }
  if (typeof password !== "string" || password.length < MIN_ACCOUNT_PASSWORD_LEN) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_ACCOUNT_PASSWORD_LEN} caractères.`);
  }

  const profilePayload = buildSanitizedProfileForCloud(currentProfile, cleanEmail);
  const { ok, data } = await callAccountEndpoint(
    "register",
    { email: cleanEmail, password, profile: profilePayload },
    opts
  );

  if (!ok) {
    throw new Error(data.error || "Impossible de créer le compte en ligne.");
  }

  const session = {
    email: data.email || cleanEmail,
    token: data.token,
    rev: Number(data.rev || 1),
    updatedAt: Number(data.updatedAt || Date.now()),
    syncedAt: Date.now(),
    pendingSync: false,
    conflict: null
  };
  saveCloudSession(session);

  const normalized = normalizeProfile({
    ...(data.profile || profilePayload),
    accountType: "online",
    cloudEmail: session.email
  });

  return { session, profile: normalized };
}

export async function loginOnlineAccount(email, password, opts = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Saisis une adresse e-mail valide.");
  }
  if (typeof password !== "string" || password.length < MIN_ACCOUNT_PASSWORD_LEN) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_ACCOUNT_PASSWORD_LEN} caractères.`);
  }

  const { ok, data } = await callAccountEndpoint(
    "login",
    { email: cleanEmail, password },
    opts
  );

  if (!ok) {
    throw new Error(data.error || "Adresse e-mail ou mot de passe incorrect.");
  }

  const session = {
    email: data.email || cleanEmail,
    token: data.token,
    rev: Number(data.rev || 1),
    updatedAt: Number(data.updatedAt || Date.now()),
    syncedAt: Date.now(),
    pendingSync: false,
    conflict: null
  };
  saveCloudSession(session);

  const normalized = normalizeProfile({
    ...(data.profile || {}),
    accountType: "online",
    cloudEmail: session.email
  });

  return { session, profile: normalized };
}

export async function pullOnlineProfile(opts = {}) {
  const session = opts.session || loadCloudSession();
  if (!session) return { status: "signed-out" };

  try {
    const { status, ok, data } = await callAccountEndpoint("pull", {}, { ...opts, token: session.token });
    if(opts.isCurrent && !opts.isCurrent())return {status:"stale"};
    if (status === 401) {
      saveCloudSession(null);
      return { status: "expired", error: data.error || "Session expirée. Reconnecte-toi." };
    }
    if (!ok) {
      return { status: "error", error: data.error || "Synchronisation impossible." };
    }

    const remoteRev = Number(data.rev || 1);
    const remoteProfile = normalizeProfile({
      ...(data.profile || {}),
      accountType: "online",
      cloudEmail: session.email
    });

    if ((session.pendingSync || opts.hasLocalChanges?.()) && remoteRev > session.rev) {
      const conflict = {
        remoteRev,
        remoteUpdatedAt: Number(data.updatedAt || Date.now()),
        remoteProfile
      };
      const updatedSession = { ...session, conflict };
      saveCloudSession(updatedSession);
      return { status: "conflict", session: updatedSession, conflict };
    }

    const updatedSession = {
      ...session,
      rev: remoteRev,
      updatedAt: Number(data.updatedAt || session.updatedAt),
      syncedAt: Date.now(),
      conflict: null
    };
    saveCloudSession(updatedSession);

    return {
      status: remoteRev > session.rev ? "updated" : "up-to-date",
      session: updatedSession,
      profile: remoteProfile,
      rev: remoteRev
    };
  } catch {
    return { status: "offline", session };
  }
}

export async function pushOnlineProfile(localProfile, opts = {}) {
  const session = opts.session || loadCloudSession();
  if (!session) return { status: "signed-out" };

  const expectedRev = Number(opts.expectedRev ?? session.rev);
  const profilePayload = buildSanitizedProfileForCloud(localProfile, session.email);

  try {
    const { status, ok, data } = await callAccountEndpoint(
      "save",
      { profile: profilePayload, rev: expectedRev },
      { ...opts, token: session.token }
    );

    if (status === 401) {
      saveCloudSession(null);
      return { status: "expired", error: data.error || "Session expirée. Reconnecte-toi." };
    }

    if (status === 409 && data.conflict) {
      const conflict = {
        remoteRev: Number(data.remoteRev || expectedRev + 1),
        remoteUpdatedAt: Number(data.remoteUpdatedAt || Date.now()),
        remoteProfile: normalizeProfile({
          ...(data.remoteProfile || {}),
          accountType: "online",
          cloudEmail: session.email
        })
      };
      const updatedSession = { ...session, pendingSync: true, conflict };
      saveCloudSession(updatedSession);
      return { status: "conflict", session: updatedSession, conflict };
    }

    if (!ok) {
      const updatedSession = { ...session, pendingSync: true };
      saveCloudSession(updatedSession);
      return { status: "error", session: updatedSession, error: data.error || "Échec de l'enregistrement en ligne." };
    }

    const updatedSession = {
      ...session,
      rev: Number(data.rev || expectedRev + 1),
      updatedAt: Number(data.updatedAt || Date.now()),
      syncedAt: Date.now(),
      pendingSync: false,
      conflict: null
    };
    saveCloudSession(updatedSession);

    return { status: "saved", session: updatedSession, rev: updatedSession.rev };
  } catch {
    const updatedSession = { ...session, pendingSync: true };
    saveCloudSession(updatedSession);
    return { status: "offline", session: updatedSession };
  }
}

export async function resolveCloudConflict(choice, localProfile, opts = {}) {
  const session = opts.session || loadCloudSession();
  if (!session || !session.conflict) {
    return { status: "no-conflict" };
  }
  const { remoteRev, remoteUpdatedAt, remoteProfile } = session.conflict;

  if (choice === "remote") {
    const nextSession = {
      ...session,
      rev: remoteRev,
      updatedAt: remoteUpdatedAt,
      syncedAt: Date.now(),
      pendingSync: false,
      conflict: null
    };
    saveCloudSession(nextSession);
    return {
      status: "loaded-remote",
      session: nextSession,
      profile: normalizeProfile({
        ...remoteProfile,
        accountType: "online",
        cloudEmail: session.email
      })
    };
  }

  // choice === "local" : pousse le profil local contre la révision distante constatée
  return pushOnlineProfile(localProfile, { ...opts, session, expectedRev: remoteRev });
}

export async function logoutOnlineAccount(opts = {}) {
  const session = opts.session || loadCloudSession();
  saveCloudSession(null);
  if (!session) return { status: "signed-out" };
  try {
    await callAccountEndpoint("logout", {}, { ...opts, token: session.token });
  } catch { /* ignore */ }
  return { status: "signed-out" };
}
