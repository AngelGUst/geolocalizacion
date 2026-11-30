/*!
 * geo-helper.js — Módulo reutilizable de geolocalización
 * PWA · Tema 6.3 · JavaScript Vanilla (sin librerías, asincronía con Promises)
 *
 * Expone:
 *   obtenerUbicacionActual(opciones)      -> Promise<UbicacionNormalizada>
 *   consultarEstadoPermisoGeo()           -> Promise<'granted'|'denied'|'prompt'>
 *   vigilarEstadoPermisoGeo(callback)     -> Promise<function detener()>
 *   normalizarUbicacionManual(zona)       -> UbicacionNormalizada
 *   clasificarPrecision(metros)           -> { nivel, etiqueta, descripcion }
 *   distanciaEntreCoordenadas(a, b)       -> metros (Haversine)
 *   formatearDistancia(metros)            -> '850 m' | '12,4 km'
 *   traducirErrorGeolocalizacion(error)   -> string
 *
 * Las funciones también quedan disponibles en window.GeoHelper y como
 * funciones globales, para que cualquier pantalla las consuma con una línea.
 */
(function (global) {
  'use strict';

  var UMBRAL_PRECISION_ALTA = 30;   // < 30 m  -> GPS de alta precisión
  var UMBRAL_PRECISION_MEDIA = 150; // 30–150 m -> Wi-Fi / celda; > 150 m -> IP
  var RADIO_TIERRA_METROS = 6371000;

  var OPCIONES_POR_DEFECTO = {
    enableHighAccuracy: true,
    timeout: 8000,
    maximumAge: 30000
  };

  var CODIGOS_ERROR = {
    1: 'PERMISSION_DENIED',
    2: 'POSITION_UNAVAILABLE',
    3: 'TIMEOUT'
  };

  /* ------------------------------------------------------------------ */
  /* Errores                                                             */
  /* ------------------------------------------------------------------ */

  function traducirErrorGeolocalizacion(error) {
    var codigo = error && typeof error.code === 'number' ? error.code : null;

    switch (codigo) {
      case 1: // error.PERMISSION_DENIED
        return 'Permiso de ubicación denegado. Puedes ingresar tu zona manualmente.';
      case 2: // error.POSITION_UNAVAILABLE
        return 'No fue posible determinar tu ubicación (señal GPS o Wi-Fi no disponible).';
      case 3: // error.TIMEOUT
        return 'Se agotó el tiempo de espera intentando obtener las coordenadas.';
      default:
        return 'Ocurrió un error inesperado al consultar la ubicación.';
    }
  }

  function crearErrorGeo(mensaje, tipo, codigo, mensajeNativo) {
    var fallo = new Error(mensaje);
    fallo.name = 'GeoError';
    fallo.tipo = tipo || 'DESCONOCIDO';
    fallo.codigo = typeof codigo === 'number' ? codigo : null;
    fallo.mensajeNativo = mensajeNativo || '';
    return fallo;
  }

  function errorDesdeApi(error) {
    var codigo = error && typeof error.code === 'number' ? error.code : null;
    return crearErrorGeo(
      traducirErrorGeolocalizacion(error),
      CODIGOS_ERROR[codigo] || 'DESCONOCIDO',
      codigo,
      error && error.message ? error.message : ''
    );
  }

  /* ------------------------------------------------------------------ */
  /* Clasificación de precisión                                          */
  /* ------------------------------------------------------------------ */

  function clasificarPrecision(metros) {
    var valor = Number(metros);

    if (metros === null || metros === undefined || !isFinite(valor) || valor < 0) {
      return {
        nivel: 'desconocida',
        etiqueta: 'Sin medición',
        descripcion: 'No hay un valor de accuracy para esta ubicación.'
      };
    }

    if (valor < UMBRAL_PRECISION_ALTA) {
      return {
        nivel: 'alta',
        etiqueta: 'Precisión GPS Alta',
        descripcion: 'Margen menor a 30 m. El dispositivo usó GPS/GNSS o una red Wi-Fi bien mapeada: sirve para señalar un punto exacto.'
      };
    }

    if (valor <= UMBRAL_PRECISION_MEDIA) {
      return {
        nivel: 'media',
        etiqueta: 'Ubicación Aproximada (Wi-Fi / IP)',
        descripcion: 'Margen de 30 a 150 m. Probable triangulación Wi-Fi o red celular: útil para ubicar una zona, no una dirección exacta.'
      };
    }

    return {
      nivel: 'baja',
      etiqueta: 'Ubicación Aproximada (Wi-Fi / IP)',
      descripcion: 'Margen mayor a 150 m. Probablemente solo dirección IP o Wi-Fi sin mapeo: úsala como referencia de zona, nunca como punto exacto.'
    };
  }

  /* ------------------------------------------------------------------ */
  /* Normalización                                                       */
  /* ------------------------------------------------------------------ */

  function normalizarUbicacion(posicion, origen) {
    var coords = posicion && posicion.coords;

    if (!coords ||
        typeof coords.latitude !== 'number' || !isFinite(coords.latitude) ||
        typeof coords.longitude !== 'number' || !isFinite(coords.longitude)) {
      throw crearErrorGeo(
        'El navegador devolvió coordenadas inválidas. Intenta de nuevo o usa una zona manual.',
        'POSITION_UNAVAILABLE',
        2
      );
    }

    var precisionExacta = typeof coords.accuracy === 'number' && isFinite(coords.accuracy)
      ? coords.accuracy
      : null;
    var precisionMetros = precisionExacta === null ? null : Math.round(precisionExacta);

    return {
      latitud: coords.latitude,
      longitud: coords.longitude,
      precisionMetros: precisionMetros,
      precisionExacta: precisionExacta,
      calidad: clasificarPrecision(precisionMetros),
      timestamp: typeof posicion.timestamp === 'number' ? posicion.timestamp : Date.now(),
      altitud: typeof coords.altitude === 'number' && isFinite(coords.altitude)
        ? Math.round(coords.altitude * 10) / 10
        : null,
      rumbo: typeof coords.heading === 'number' && isFinite(coords.heading)
        ? Math.round(coords.heading)
        : null,
      velocidad: typeof coords.speed === 'number' && isFinite(coords.speed)
        ? Math.round(coords.speed * 100) / 100
        : null,
      origen: origen || 'gps',
      etiqueta: null,
      detalle: ''
    };
  }

  function normalizarUbicacionManual(zona) {
    var datos = zona || {};
    var tieneCoordenadas =
      typeof datos.latitud === 'number' && isFinite(datos.latitud) &&
      typeof datos.longitud === 'number' && isFinite(datos.longitud);

    return {
      latitud: tieneCoordenadas ? datos.latitud : null,
      longitud: tieneCoordenadas ? datos.longitud : null,
      precisionMetros: null,
      precisionExacta: null,
      calidad: {
        nivel: 'manual',
        etiqueta: 'Zona de referencia manual',
        descripcion: 'Elegiste una zona manual. No hay medición GPS, por lo que no existe un margen de error en metros.'
      },
      timestamp: Date.now(),
      altitud: null,
      rumbo: null,
      velocidad: null,
      origen: 'manual',
      etiqueta: datos.etiqueta || datos.nombre || 'Zona manual',
      detalle: datos.detalle || ''
    };
  }

  /* ------------------------------------------------------------------ */
  /* API principal                                                       */
  /* ------------------------------------------------------------------ */

  function obtenerUbicacionActual(opcionesPersonalizadas) {
    var opciones = Object.assign({}, OPCIONES_POR_DEFECTO, opcionesPersonalizadas || {});

    return new Promise(function (resolve, reject) {
      if (!('geolocation' in global.navigator) || !global.navigator.geolocation) {
        reject(crearErrorGeo(
          'Este navegador no soporta la API de Geolocalización.',
          'NO_SOPORTADO'
        ));
        return;
      }

      if (global.isSecureContext === false || (global.location && global.location.protocol === 'file:')) {
        reject(crearErrorGeo(
          'La geolocalización requiere un contexto seguro. Abre la app con HTTPS o en localhost.',
          'CONTEXTO_INSEGURO'
        ));
        return;
      }

      try {
        global.navigator.geolocation.getCurrentPosition(
          function (posicion) {
            var ubicacion;
            try {
              ubicacion = normalizarUbicacion(posicion, 'gps');
            } catch (fallo) {
              reject(fallo);
              return;
            }
            resolve(ubicacion);
          },
          function (error) {
            reject(errorDesdeApi(error));
          },
          opciones
        );
      } catch (fallo) {
        reject(crearErrorGeo(
          'No fue posible iniciar la solicitud de ubicación en este navegador.',
          'DESCONOCIDO',
          null,
          fallo && fallo.message ? fallo.message : ''
        ));
      }
    });
  }

  function consultarEstadoPermisoGeo() {
    if (!('permissions' in global.navigator) ||
        !global.navigator.permissions ||
        typeof global.navigator.permissions.query !== 'function') {
      return Promise.resolve('prompt');
    }

    try {
      return global.navigator.permissions
        .query({ name: 'geolocation' })
        .then(function (resultado) {
          return resultado && resultado.state ? resultado.state : 'prompt';
        })
        .catch(function () {
          // Safari y algunos WebViews no permiten consultar 'geolocation'.
          return 'prompt';
        });
    } catch (fallo) {
      return Promise.resolve('prompt');
    }
  }

  function vigilarEstadoPermisoGeo(alCambiar) {
    if (!('permissions' in global.navigator) ||
        !global.navigator.permissions ||
        typeof global.navigator.permissions.query !== 'function') {
      return Promise.resolve(function () {});
    }

    var consulta;
    try {
      consulta = global.navigator.permissions.query({ name: 'geolocation' });
    } catch (fallo) {
      return Promise.resolve(function () {});
    }

    return consulta
      .then(function (estado) {
        function manejarCambio() {
          if (typeof alCambiar === 'function') {
            alCambiar(estado.state);
          }
        }

        if (typeof estado.addEventListener === 'function') {
          estado.addEventListener('change', manejarCambio);
          return function detener() {
            estado.removeEventListener('change', manejarCambio);
          };
        }

        estado.onchange = manejarCambio;
        return function detener() {
          estado.onchange = null;
        };
      })
      .catch(function () {
        return function () {};
      });
  }

  /* ------------------------------------------------------------------ */
  /* Utilidades geográficas                                              */
  /* ------------------------------------------------------------------ */

  function aRadianes(grados) {
    return grados * Math.PI / 180;
  }

  function distanciaEntreCoordenadas(origen, destino) {
    if (!origen || !destino) {
      return null;
    }

    var lat1 = Number(origen.latitud);
    var lon1 = Number(origen.longitud);
    var lat2 = Number(destino.latitud);
    var lon2 = Number(destino.longitud);

    if (![lat1, lon1, lat2, lon2].every(function (valor) { return isFinite(valor); })) {
      return null;
    }

    var dLat = aRadianes(lat2 - lat1);
    var dLon = aRadianes(lon2 - lon1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(aRadianes(lat1)) * Math.cos(aRadianes(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return RADIO_TIERRA_METROS * c;
  }

  function formatearDistancia(metros) {
    var valor = Number(metros);

    if (metros === null || metros === undefined || !isFinite(valor)) {
      return '—';
    }

    if (valor < 1000) {
      return Math.round(valor) + ' m';
    }

    if (valor < 10000) {
      return (valor / 1000).toFixed(1).replace('.', ',') + ' km';
    }

    return Math.round(valor / 1000) + ' km';
  }

  /* ------------------------------------------------------------------ */
  /* Exposición                                                          */
  /* ------------------------------------------------------------------ */

  var api = {
    obtenerUbicacionActual: obtenerUbicacionActual,
    consultarEstadoPermisoGeo: consultarEstadoPermisoGeo,
    vigilarEstadoPermisoGeo: vigilarEstadoPermisoGeo,
    normalizarUbicacionManual: normalizarUbicacionManual,
    clasificarPrecision: clasificarPrecision,
    distanciaEntreCoordenadas: distanciaEntreCoordenadas,
    formatearDistancia: formatearDistancia,
    traducirErrorGeolocalizacion: traducirErrorGeolocalizacion,
    UMBRAL_PRECISION_ALTA: UMBRAL_PRECISION_ALTA,
    UMBRAL_PRECISION_MEDIA: UMBRAL_PRECISION_MEDIA,
    version: '1.0.0'
  };

  global.GeoHelper = api;

  // Compatibilidad directa con el enunciado: obtenerUbicacionActual().then(...)
  global.obtenerUbicacionActual = obtenerUbicacionActual;
  global.consultarEstadoPermisoGeo = consultarEstadoPermisoGeo;
  global.vigilarEstadoPermisoGeo = vigilarEstadoPermisoGeo;
})(window);
