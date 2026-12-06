/* Indecol · service worker
   - Red primero: si hay internet siempre se descarga la versión más nueva del sitio (así la app
     se actualiza sola cuando se sube algo a GitHub); sin internet se usa la última copia guardada.
   - Los ZIP de datos (decenas de MB) no se guardan en el dispositivo. */
const VERSION = "indecol-v2";
const INICIAL = ["./", "./index.html", "./manifest.webmanifest", "./assets/pwa/icono-192.png"];

self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(VERSION).then(c => c.addAll(INICIAL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", evento => {
  evento.waitUntil(
    caches.keys().then(claves => Promise.all(claves.filter(c => c !== VERSION).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", evento => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);
  if (url.origin !== location.origin) return;               // fuentes, mapas, Power BI: los maneja el navegador
  if (/\.zip$/i.test(url.pathname) || pedido.headers.has("range")) return;  // descargas y video por rangos
  // red primero, pero con tope de 4 s: si la señal es mala se muestra la copia guardada y la app no se queda esperando
  const red = fetch(pedido).then(respuesta => {
    if (respuesta.ok) { const copia = respuesta.clone(); caches.open(VERSION).then(c => c.put(pedido, copia)); }
    return respuesta;
  });
  const copia = () => caches.match(pedido).then(r => r || (pedido.mode === "navigate" ? caches.match("./index.html") : undefined));
  const espera = new Promise(resolver => setTimeout(() => copia().then(resolver), 4000));
  evento.respondWith(
    Promise.race([red.catch(() => copia().then(r => r || Promise.reject())), espera]).then(r => r || red)
  );
});
