// ============================================================================
// Spellaho : INFINITY — Service Worker PWA (Cache versionné & Hors-ligne)
// ============================================================================

const CACHE_NAME = "spellaho-infinity-v3.1.6";
const CORE_ASSETS = ["./styles/chronicles3.css","./interface/atmosphere.mjs","./interface/chronicles3.mjs","./progression/weekly.mjs","./styles/conquest.css","./interface/conquest.mjs","./progression/conquest.mjs",
  "./",
  "./styles/realms.css","./interface/signatures.mjs","./interface/realms.mjs","./interface/origin.mjs","./progression/origin.mjs",
  "./styles/play-hub.css","./interface/strike.mjs","./index.html","./styles/heritage.css","./interface/chronicle.mjs","./interface/battlecraft.mjs","./progression/heritage.mjs",
  "./manifest.webmanifest",
  "./interface/app.mjs","./interface/sigils.mjs",
  "./interface/arena.mjs",
  "./interface/astrolabe.mjs",
  "./interface/audio.mjs",
  "./interface/board-ui.mjs", "./interface/tempo.mjs",
  "./interface/campaign-ui.mjs",
  "./interface/cinema.mjs", "./prologue/stage.mjs", "./prologue/world.mjs", "./prologue/characters.mjs", "./prologue/figure.mjs", "./prologue/rig.mjs", "./prologue/Connor.png", "./prologue/Umi.png", "./prologue/Aldia.png", "./prologue/histoire-lieux.mjs", "./prologue/histoire-art.mjs", "./prologue/histoire-fonte.mjs", "./prologue/histoire-ciel.mjs", "./prologue/histoire-palettes.mjs", "./prologue/histoire-sprites.mjs",
  "./interface/cinema-scenes.mjs",
  "./styles/cinema.css","./styles/phone.css","./interface/mini.mjs",
  "./interface/card-view.mjs",
  "./interface/carte-gabarit.mjs",
  "./interface/codex-ui.mjs",
  "./interface/deckbuilder-ui.mjs",
  "./interface/duel-fx.mjs",
  "./interface/engine-core.mjs",
  "./interface/engraving.mjs",
  "./interface/evolution-art.mjs",
  "./interface/evolution-film.mjs",
  "./interface/expedition-ui.mjs",
  "./art292/royaume-celeste.webp",
  "./art292/chevalier-froussard.webp",
  "./art292/fusion.webp",
  "./interface/fusion-film.mjs",
  "./interface/fx.mjs",
  "./interface/icons.mjs",
  "./interface/library.mjs",
  "./interface/modes-ui.mjs",
  "./interface/mythic.mjs",
  "./interface/omens.mjs",
  "./network/friends.mjs",
  "./network/peerjs.min.js",
  "./interface/replay-ui.mjs",
  "./interface/sanctuary-ui.mjs",
  "./interface/table.mjs",
  "./interface/gestures.mjs",
  "./styles/gestures.css",
  "./ai/evaluator.mjs",
  "./ai/personalities.mjs",
  "./engine/campaign.mjs",
  "./engine/catalog.mjs",
  "./engine/artwork.mjs",
  "./engine/combat.mjs",
  "./engine/decks.mjs",
  "./engine/deities.mjs",
  "./engine/effects.mjs",
  "./engine/events.mjs",
  "./engine/evolutions.mjs",
  "./engine/mana.mjs",
  "./engine/match.mjs","./engine/opening.mjs",
  "./engine/pact.mjs",
  "./engine/puzzles.mjs",
  "./engine/qrcode.mjs",
  "./engine/random.mjs",
  "./engine/summoning.mjs",
  "./network/client.mjs",
  "./progression/cloud.mjs",
  "./progression/expedition.mjs",
  "./progression/profile.mjs",
  "./styles/arena.css",
  "./styles/board.css",
  "./styles/celestial.css",
  "./styles/duel-readability.css",
  "./styles/evolution.css",
  "./styles/fusion.css",
  "./styles/library.css",
  "./styles/main.css",
  "./styles/mythic.css",
  "./styles/pact.css",
  "./styles/portals.css",
  "./styles/sanctuary.css",
  "./styles/table.css",
  "./styles/tokens.css",
  "./styles/ultimate.css",
  "../data/cards.json",
  "../data/spells.json",
  "../data/lands.json",
  "../data/tokens.json",
  "../data/elements.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache=>{
      const queue=[...new Set(CORE_ASSETS)];
      await Promise.all(Array.from({length:4},async()=>{
        while(queue.length)await cache.add(queue.shift()).catch(()=>{});
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("spellaho-infinity-") && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Ne jamais mettre en cache les appels API multijoueur !
  if (url.pathname.startsWith("/api/")) return;
  if (event.request.method !== "GET" || url.origin !== location.origin || event.request.headers.has('range')) return;
  if(url.pathname.includes('/infinity/mini/')){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      const hit=await cache.match(event.request);
      if(hit)return hit;
      const response=await fetch(event.request);
      if(response.ok)await cache.put(event.request,response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.status===200 && !["audio","video"].includes(event.request.destination)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request,{ignoreSearch:/\.(mjs|css|json)$/.test(url.pathname)}))
  );
});
