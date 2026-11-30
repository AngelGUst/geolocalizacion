/*!
 * sw.js — Service Worker de GeoReporte
 * App Shell precacheado (incluye ./geo-helper.js) + estrategia network-first
 * para navegación y cache-first para estáticos. Solo Promises.
 */
'use strict';

var VERSION = '1.0.1';
var CACHE_ESTATICO = 'georeporte-estatico-' + VERSION;

var APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './geo-helper.js',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (evento) {
  evento.waitUntil(
    caches.open(CACHE_ESTATICO)
      .then(function (cache) {
        return cache.addAll(APP_SHELL);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (evento) {
  evento.waitUntil(
    caches.keys()
      .then(function (claves) {
        return Promise.all(claves.map(function (clave) {
          if (clave !== CACHE_ESTATICO) {
            return caches.delete(clave);
          }
          return Promise.resolve(false);
        }));
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (evento) {
  var peticion = evento.request;

  if (peticion.method !== 'GET') {
    return;
  }

  var url = new URL(peticion.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navegación: red primero, caché como respaldo offline.
  if (peticion.mode === 'navigate') {
    evento.respondWith(
      fetch(peticion)
        .then(function (respuesta) {
          if (respuesta && respuesta.ok) {
            var copia = respuesta.clone();
            evento.waitUntil(
              caches.open(CACHE_ESTATICO).then(function (cache) {
                return cache.put(peticion, copia);
              })
            );
          }
          return respuesta;
        })
        .catch(function () {
          return caches.match(peticion).then(function (cacheada) {
            return cacheada || caches.match('./index.html');
          });
        })
    );
    return;
  }

  // Estáticos: caché primero y actualización en segundo plano.
  evento.respondWith(
    caches.match(peticion).then(function (cacheada) {
      if (cacheada) {
        // Revalidación silenciosa: la próxima carga recibe la versión nueva.
        evento.waitUntil(
          fetch(peticion)
            .then(function (respuesta) {
              if (respuesta && respuesta.status === 200 && respuesta.type === 'basic') {
                return caches.open(CACHE_ESTATICO).then(function (cache) {
                  return cache.put(peticion, respuesta.clone());
                });
              }
              return false;
            })
            .catch(function () {
              return false;
            })
        );
        return cacheada;
      }

      return fetch(peticion).then(function (respuesta) {
        if (respuesta && respuesta.status === 200 && respuesta.type === 'basic') {
          var copia = respuesta.clone();
          evento.waitUntil(
            caches.open(CACHE_ESTATICO).then(function (cache) {
              return cache.put(peticion, copia);
            })
          );
        }
        return respuesta;
      });
    })
  );
});

self.addEventListener('message', function (evento) {
  if (evento.data && evento.data.tipo === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
