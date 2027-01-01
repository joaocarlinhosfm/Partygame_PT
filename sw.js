// ==========================================================================
// SERVICE WORKER — SERÃO EM FAMÍLIA PWA (GitHub Pages Root — v19)
// ==========================================================================
const CACHE_NAME = "serao-familia-pwa-v73";

const ASSETS_PRECACHE = [
  "./jogar.html",
  "./estilos-base.css",
  "./estilos-telas.css",
  "./app-mobile.js",
  "./motor-firebase.js",
  "./motor-core.js",
  "./motor-avatares-3d.js",
  "./motor-roda-3d.js",
  "./motor-patrao-3d.js",
  "./jogo-quem-familia.js",
  "./jogo-mentira-pegada.js",
  "./jogo-roda-sorte.js",
  "./jogo-rabisco-maluco.js",
  "./jogo-resposta-tuga.js",
  "./jogo-trivia-tuga.js",
  "./jogo-bomba-tuga.js",
  "./jogo-leilao-maluco.js",
  "./jogo-patrao-tuga.js",
  "./dados-perguntas.js",
  "./manifest.webmanifest",
  "./logo-serao.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(
        chaves
          .filter((chave) => chave !== CACHE_NAME)
          .map((chave) => caches.delete(chave))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Nunca intercetar tráfego da Firebase, Google APIs ou CDNs externos
  if (url.origin !== self.location.origin) {
    return;
  }

  const guardarNoCache = (chave, copia) => {
    caches.open(CACHE_NAME)
      .then((cache) => cache.put(chave, copia))
      .catch(() => {});
  };

  // Navegação HTML (ex.: jogar.html?sala=K7M2): Network-First com fallback para a própria página em cache
  if (req.mode === "navigate" || url.pathname.endsWith(".html")) {
    const cacheKey = url.pathname.endsWith("index.html") || url.pathname.endsWith("/")
      ? "./index.html"
      : "./jogar.html";
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) guardarNoCache(cacheKey, res.clone());
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(cacheKey, { ignoreSearch: true });
          return cached || new Response("Sem ligação à internet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        })
    );
    return;
  }

  // Módulos JS e CSS: Network-First para evitar mistura de versões entre deploys no GitHub Pages
  if (url.pathname.endsWith(".js") || url.pathname.endsWith(".css")) {
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) guardarNoCache(req, res.clone());
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { ignoreSearch: true });
          return cached || new Response("", { status: 503 });
        })
    );
    return;
  }

  // Ícones e imagens estáticas: Stale-While-Revalidate
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const fetchRede = fetch(req)
        .then((res) => {
          if (res && res.ok) guardarNoCache(req, res.clone());
          return res;
        })
        .catch(() => cached || new Response("", { status: 503 }));

      return cached || fetchRede;
    })
  );
});
