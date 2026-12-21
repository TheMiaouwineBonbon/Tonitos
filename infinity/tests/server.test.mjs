import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createInfinityServer } from "../server.mjs";
import { chooseAiAction } from "../ai/evaluator.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");

async function jsonFetch(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json();
  return { status: res.status, data };
}

test("Serveur autoritaire : salons sécurisés, Brouillard de Guerre, anti-conflit et revanche", async () => {
  const { server } = await createInfinityServer({ rootDir: ROOT_DIR });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Création de salon -> code 6 caractères aléatoire + token secret
    const c1 = await jsonFetch(`${base}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Alice", deckId: "blanc-vert", deityId: "aldia", allowSpectators: true })
    });
    assert.equal(c1.status, 201);
    assert.match(c1.data.code, /^[A-Z0-9]{6}$/);
    const code = c1.data.code;
    const tokenA = c1.data.sessionToken;

    // 2. Joueur 2 rejoint -> la partie démarre autoritairement côté serveur
    const c2 = await jsonFetch(`${base}/api/rooms/${code}/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Bob", deckId: "rouge-noir", deityId: "ulgod" })
    });
    assert.equal(c2.status, 200);
    const tokenB = c2.data.sessionToken;
    assert.equal(c2.data.room.status, "playing");

    // 3. Spectateur rejoint -> ne voit AUCUNE main privée !
    const sp = await jsonFetch(`${base}/api/rooms/${code}/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Spec", role: "spectator" })
    });
    assert.equal(sp.status, 200);
    assert.equal(sp.data.room.match.sides.player.hand.length, 0);
    assert.equal(sp.data.room.match.sides.opponent.hand.length, 0);

    // 4. Vérifie le Brouillard de Guerre pour Alice et Bob
    const stateA = await jsonFetch(`${base}/api/rooms/${code}/state`, {
      headers: { "x-session-token": tokenA }
    });
    assert.equal(stateA.data.room.match.sides.player.hand.length, 7);
    assert.equal(stateA.data.room.match.sides.opponent.hand.length, 0);
    assert.equal(stateA.data.room.match.sides.opponent.handCount, 8);

    // 5. Bob ne peut PAS réinitialiser le salon (réservé à l'hôte Alice !)
    const badReset = await jsonFetch(`${base}/api/rooms/${code}/reset`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenB },
      body: JSON.stringify({})
    });
    assert.equal(badReset.status, 403);

    // 6. Bob ne peut PAS agir hors de son tour
    const badTurn = await jsonFetch(`${base}/api/rooms/${code}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenB },
      body: JSON.stringify({ expectedVersion: 1, action: { type: "END_TURN" } })
    });
    assert.equal(badTurn.status, 400);

    // 7. Alice envoie une action avec déduplication idempotente
    const act1 = await jsonFetch(`${base}/api/rooms/${code}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({ expectedVersion: 1, clientActionId: "id_unique_1", action: { type: "END_TURN" } })
    });
    assert.equal(act1.status, 200);
    assert.equal(act1.data.version, 2);

    // Rejeu réseau du même paquet (Wi-Fi/4G) -> dédupliqué sans erreur !
    const dup = await jsonFetch(`${base}/api/rooms/${code}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({ expectedVersion: 1, clientActionId: "id_unique_1", action: { type: "END_TURN" } })
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.data.deduplicated, true);

    // 8. Action obsolète (version 1 alors que serveur est en v2) -> 409 VERSION_CONFLICT + état resync !
    const stale = await jsonFetch(`${base}/api/rooms/${code}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenB },
      body: JSON.stringify({ expectedVersion: 1, clientActionId: "stale_act", action: { type: "END_TURN" } })
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.data.code, "VERSION_CONFLICT");
    assert.equal(stale.data.room.matchVersion, 2);

    // 8b. Émotes tactiques autorisées + cooldown + rejet émote inconnue
    const badEmote = await jsonFetch(`${base}/api/rooms/${code}/emote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({ emoteId: "xss-inconnue" })
    });
    assert.equal(badEmote.status, 400);

    const okEmote = await jsonFetch(`${base}/api/rooms/${code}/emote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({ emoteId: "bien-joue" })
    });
    assert.equal(okEmote.status, 200);
    assert.equal(okEmote.data.emote.text, "Bien joué !");
    assert.equal(okEmote.data.room.lastEmote.side, "player");
    assert.ok(Number.isFinite(okEmote.data.room.turnStartedAt));

    const spamEmote = await jsonFetch(`${base}/api/rooms/${code}/emote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({ emoteId: "oups" })
    });
    assert.equal(spamEmote.status, 429);

    // 9. Revanche sans recréer le salon
    await jsonFetch(`${base}/api/rooms/${code}/rematch`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenA },
      body: JSON.stringify({})
    });
    const remB = await jsonFetch(`${base}/api/rooms/${code}/rematch`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-session-token": tokenB },
      body: JSON.stringify({})
    });
    assert.equal(remB.status, 200);
    assert.equal(remB.data.restarted, true);
    assert.equal(remB.data.room.matchVersion, 1);
  } finally {
    server.close();
  }
});

test("Campagne de Convergence 10/10 avec perturbations (actions obsolètes & doublons)", async () => {
  const { server, catalog, rooms } = await createInfinityServer({ rootDir: ROOT_DIR });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    let passed = 0;
    for (let run = 0; run < 10; run += 1) {
      const c1 = await jsonFetch(`${base}/api/rooms`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `J1_${run}`, deckId: "blanc-vert" })
      });
      const code = c1.data.code;
      const t1 = c1.data.sessionToken;
      const c2 = await jsonFetch(`${base}/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: `J2_${run}`, deckId: "rouge-noir" })
      });
      const t2 = c2.data.sessionToken;

      let v1 = 1;
      let v2 = 1;

      for (let step = 0; step < 12; step += 1) {
        const room = rooms.get(code);
        if (!room.match || room.match.phase === "over") break;
        const turn = room.match.currentTurn;
        const token = turn === "player" ? t1 : t2;
        const action = chooseAiAction(room.match, turn, catalog, { difficultyId: "aventurier" });
        const clientVersion = turn === "player" ? v1 : v2;

        // Injecte volontairement un conflit de version si désynchronisé, puis resynchronise
        let res = await jsonFetch(`${base}/api/rooms/${code}/action`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-session-token": token },
          body: JSON.stringify({ expectedVersion: clientVersion, clientActionId: `r${run}_s${step}`, action })
        });
        if (res.status === 409) {
          const syncedV = res.data.room.matchVersion;
          res = await jsonFetch(`${base}/api/rooms/${code}/action`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-session-token": token },
            body: JSON.stringify({ expectedVersion: syncedV, clientActionId: `r${run}_s${step}_retry`, action })
          });
        }
        assert.equal(res.status, 200);
        if (turn === "player") v1 = res.data.room.matchVersion;
        else v2 = res.data.room.matchVersion;
      }

      // Les deux clients interrogent l'état final et DOIVENT converger exactement !
      const finalA = await jsonFetch(`${base}/api/rooms/${code}/state`, { headers: { "x-session-token": t1 } });
      const finalB = await jsonFetch(`${base}/api/rooms/${code}/state`, { headers: { "x-session-token": t2 } });
      assert.equal(finalA.data.room.matchVersion, finalB.data.room.matchVersion);
      assert.equal(finalA.data.room.match.sides.player.life, finalB.data.room.match.sides.player.life);
      assert.equal(finalA.data.room.match.sides.opponent.life, finalB.data.room.match.sides.opponent.life);
      passed += 1;
    }
    assert.equal(passed, 10, "La campagne de convergence doit atteindre 10/10 réussites");
  } finally {
    server.close();
  }
});
