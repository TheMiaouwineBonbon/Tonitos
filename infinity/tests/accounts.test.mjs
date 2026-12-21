// ============================================================================
// Spellaho : INFINITY — Tests Comptes en Ligne, Worker Cloudflare & Anti-Conflit
// ============================================================================

import test from "node:test";
import assert from "node:assert/strict";

import accountsWorker, { resetWorkerSchemaCache } from "../accounts-worker.mjs";
import { createLocalD1 } from "../cloudflare/local-d1.mjs";
import { createDefaultProfile } from "../progression/profile.mjs";
import {
  loginOnlineAccount,
  logoutOnlineAccount,
  pullOnlineProfile,
  pushOnlineProfile,
  registerOnlineAccount,
  resolveCloudConflict
} from "../progression/cloud.mjs";
import { createInfinityServer } from "../server.mjs";

const TEST_ORIGIN = "https://themiaouwinebonbon.github.io";

function makeWorkerFetch(DB, origin = TEST_ORIGIN) {
  return async (url, init = {}) => {
    const headers = new Headers(init.headers || {});
    if (!headers.has("Origin")) headers.set("Origin", origin);
    const req = new Request(url, {
      method: init.method || "POST",
      headers,
      body: init.body
    });
    return accountsWorker.fetch(req, { DB, ALLOWED_ORIGINS: `${TEST_ORIGIN},http://localhost:4273` });
  };
}

function makeRichProfile(name = "Antoine") {
  const p = createDefaultProfile("local", name);
  p.starterId = "blanc-vert";
  p.ownedCards = {
    "royaume-celeste": 1,
    "chevalier-froussard": 1,
    "daemon-forme-1": 1
  };
  p.customDecks = [{ id: "deck_1", name: "Mon Deck Perso", deityId: "aldia", entries: [] }];
  p.resources.or = 1250;
  p.resources.cristaux = 14;
  p.stats.wins = 7;
  return p;
}

test("Accounts Worker : inscription conserve cartes/decks, login restaure et rejet doublon 409", async () => {
  resetWorkerSchemaCache();
  const db = createLocalD1();
  const fetchImpl = makeWorkerFetch(db);
  const localProfile = makeRichProfile("Antoine");

  const reg = await registerOnlineAccount("Antoine@Example.FR", "MonSuperMotDePasse2026!", localProfile, {
    baseUrl: "https://accounts.test",
    fetchImpl
  });

  assert.equal(reg.session.email, "antoine@example.fr");
  assert.equal(reg.session.rev, 1);
  assert.equal(reg.profile.starterId, "blanc-vert");
  assert.equal(reg.profile.ownedCards["daemon-forme-1"], 1);
  assert.equal(reg.profile.customDecks.length, 1);
  assert.equal(reg.profile.resources.or, 1250);

  // Doublon d'e-mail interdit (409)
  await assert.rejects(
    () => registerOnlineAccount("antoine@example.fr", "AutreMotDePasseLong2026!", localProfile, {
      baseUrl: "https://accounts.test",
      fetchImpl
    }),
    /existe déjà/i
  );

  // Mauvais mot de passe rejeté (401)
  await assert.rejects(
    () => loginOnlineAccount("antoine@example.fr", "MauvaisMotDePasse2026!", {
      baseUrl: "https://accounts.test",
      fetchImpl
    }),
    /incorrect/i
  );

  // Connexion depuis un second appareil restaure exactement les cartes & decks
  const login = await loginOnlineAccount("antoine@example.fr", "MonSuperMotDePasse2026!", {
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(login.session.rev, 1);
  assert.equal(login.profile.ownedCards["chevalier-froussard"], 1);
  assert.equal(login.profile.customDecks[0].name, "Mon Deck Perso");
  assert.equal(login.profile.stats.wins, 7);
});

test("Accounts Worker : protection anti-écrasement multi-appareils (409 Conflict + résolution)", async () => {
  resetWorkerSchemaCache();
  const db = createLocalD1();
  const fetchImpl = makeWorkerFetch(db);
  const initial = makeRichProfile("JoueurA");

  // Appareil A crée le compte (rev 1)
  const devA = await registerOnlineAccount("sync@aetheria.gg", "MotDePasseUltraSur#99", initial, {
    baseUrl: "https://accounts.test",
    fetchImpl
  });

  // Appareil B se connecte (rev 1)
  const devB = await loginOnlineAccount("sync@aetheria.gg", "MotDePasseUltraSur#99", {
    baseUrl: "https://accounts.test",
    fetchImpl
  });

  // Appareil B gagne une partie et sauvegarde -> passe en rev 2
  const profileB = structuredClone(devB.profile);
  profileB.stats.wins = 12;
  profileB.resources.or = 2500;
  profileB.ownedCards["aldia-divinite"] = 1;

  const saveB = await pushOnlineProfile(profileB, {
    session: devB.session,
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(saveB.status, "saved");
  assert.equal(saveB.rev, 2);

  // Appareil A (toujours en rev 1 !) tente de sauvegarder une ancienne version -> 409 Conflict !
  const staleA = structuredClone(devA.profile);
  staleA.resources.or = 999;

  const saveA = await pushOnlineProfile(staleA, {
    session: devA.session,
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(saveA.status, "conflict");
  assert.equal(saveA.conflict.remoteRev, 2);
  assert.equal(saveA.conflict.remoteProfile.resources.or, 2500);
  assert.equal(saveA.conflict.remoteProfile.ownedCards["aldia-divinite"], 1);

  // Résolution 1 : Appareil A choisit la sauvegarde en ligne (plus récente)
  const resRemote = await resolveCloudConflict("remote", staleA, {
    session: saveA.session,
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(resRemote.status, "loaded-remote");
  assert.equal(resRemote.session.rev, 2);
  assert.equal(resRemote.profile.resources.or, 2500);

  // Résolution 2 : Si Appareil A décide explicitement d'écraser en partant de remoteRev=2 -> rev 3
  const resLocal = await resolveCloudConflict("local", staleA, {
    session: saveA.session,
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(resLocal.status, "saved");
  assert.equal(resLocal.rev, 3);

  // Pull depuis Appareil B récupère bien rev 3
  const pullB = await pullOnlineProfile({
    session: saveB.session,
    baseUrl: "https://accounts.test",
    fetchImpl
  });
  assert.equal(pullB.status, "updated");
  assert.equal(pullB.rev, 3);
  assert.equal(pullB.profile.resources.or, 999);
});

test("Accounts Worker : déconnexion révoque la session, CORS strict et rate-limit 429", async () => {
  resetWorkerSchemaCache();
  const db = createLocalD1();
  const fetchImpl = makeWorkerFetch(db);

  const reg = await registerOnlineAccount("secu@aetheria.gg", "PhraseSecreteSolide2026", makeRichProfile(), {
    baseUrl: "https://accounts.test",
    fetchImpl
  });

  // Déconnexion révoque immédiatement le token
  await logoutOnlineAccount({ session: reg.session, baseUrl: "https://accounts.test", fetchImpl });
  const afterLogout = await pullOnlineProfile({ session: reg.session, baseUrl: "https://accounts.test", fetchImpl });
  assert.equal(afterLogout.status, "expired");

  // Origine non autorisée rejetée en 403
  const badOriginRes = await accountsWorker.fetch(
    new Request("https://accounts.test/login", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "secu@aetheria.gg", password: "PhraseSecreteSolide2026" })
    }),
    { DB: db, ALLOWED_ORIGINS: TEST_ORIGIN }
  );
  assert.equal(badOriginRes.status, 403);

  // Rate limiting après 15 tentatives depuis la même IP
  let lastStatus = 0;
  for (let i = 0; i < 16; i += 1) {
    const res = await accountsWorker.fetch(
      new Request("https://accounts.test/login", {
        method: "POST",
        headers: {
          Origin: TEST_ORIGIN,
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.42"
        },
        body: JSON.stringify({ email: "secu@aetheria.gg", password: "MauvaisPasswordLong!" })
      }),
      { DB: db, ALLOWED_ORIGINS: TEST_ORIGIN }
    );
    lastStatus = res.status;
  }
  assert.equal(lastStatus, 429);
});

test("Serveur local INFINITY expose /api/accounts/* via accounts-worker.mjs", async () => {
  resetWorkerSchemaCache();
  const { server } = await createInfinityServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${origin}/api/accounts/health`);
    assert.equal(health.status, 200);
    const healthJson = await health.json();
    assert.equal(healthJson.ok, true);

    const regRes = await fetch(`${origin}/api/accounts/register`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "local@test.fr",
        password: "LocalTestPassword2026!",
        profile: makeRichProfile("LocalTest")
      })
    });
    assert.equal(regRes.status, 200);
    const regData = await regRes.json();
    assert.equal(regData.rev, 1);
    assert.ok(regData.token);

    const pullRes = await fetch(`${origin}/api/accounts/pull`, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Authorization: `Bearer ${regData.token}`
      },
      body: "{}"
    });
    assert.equal(pullRes.status, 200);
    const pullData = await pullRes.json();
    assert.equal(pullData.profile.name, "LocalTest");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Une réponse tardive ne remplace ni une session différente ni une partie en cours',async()=>{
  const opts={
    session:{token:'test',email:'test@example.invalid',rev:1},
    baseUrl:'https://accounts.test',
    fetchImpl:async()=>Response.json({profile:createDefaultProfile(),rev:2})
  };
  assert.equal((await pullOnlineProfile({...opts,isCurrent:()=>false})).status,'stale');
  assert.equal((await pullOnlineProfile({...opts,hasLocalChanges:()=>true})).status,'conflict');
});
